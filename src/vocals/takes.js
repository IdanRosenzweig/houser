'use strict';

// the level and the peak of every five milliseconds.
function measure_blocks(rate,length,R,L) {
  const block=Math.round(.005*rate), n=Math.ceil(length/block);
  const rms=new Float64Array(n),peak=new Float64Array(n);

  for(let i=0;i<length;i++) {
    const j=Math.floor(i/block);
    const v=R?Math.max(Math.abs(L[i]),Math.abs(R[i])):Math.abs(L[i]);
    rms[j]+=v*v;
    peak[j]=Math.max(peak[j],v);
  }

  for(let i=0;i<n;i++) rms[i]=Math.sqrt(rms[i]/block);
  return {block,n,rms,peak};
}

function level_gains(sorted,floor,loud,n,peak,block,rate) {
  // match the body of the voice, not just the strongest plosive. each pair of neighbouring gain points protects the whole block between them.
  const body=sorted.filter(v=>v>Math.max(floor,loud*.1));
  const normal=.21/body[Math.floor(.72*body.length)], gains=new Float64Array(n+1);
  gains.fill(normal);

  for(let i=0;i<n;i++) {
    const bound=.93/peak[i];
    gains[i]=Math.min(gains[i],bound);
    gains[i+1]=Math.min(gains[i+1],bound);
  }

  const release=1-Math.exp(-block/(.085*rate));

  for(let i=1;i<=n;i++) {
    gains[i]=Math.min(gains[i],gains[i-1]+release*(normal-gains[i-1]));
  }

  // anticipate peaks by two blocks without introducing audible latency.
  for(let i=0;i<n-1;i++) gains[i]=Math.min(gains[i],(gains[i]+gains[i+1]+gains[i+2])/3);
  return {gains};
}

function find_syllable(frames,start,block,rms,loud) {
  // find a valley immediately before a strong late syllable. a sustained single note has no clear onset in its second half, so use its last third.
  let cut=Math.round(frames*.64), best=0;
  const lower=Math.ceil((start+frames*.5)/block), upper=Math.floor((start+frames)/block);

  for(let i=lower;i<=upper-15;i++) {
    const before=(rms[i-2]+rms[i-1]+rms[i])/3;
    let after=0;
    for(let j=1;j<=12;j++) after+=rms[i+j]/12;

    if (after<loud*.14 || before>after*.54) {
      continue;
    }

    const score=(after-before)*(1+(i-lower)/(upper-lower));

    if (score>best) {
      best=score;
      cut=Math.max(lower,i-2)*block-start;
    }
  }

  return {cut};
}

// process the original take once per destination rate, outside the audio callback. no pitch change, time stretch, or mixing the two channels down.
function prepare_take(buffer) {
  const rate=buffer.sampleRate, count=buffer.numberOfChannels;

  if (count!==1 && count!==2) {
    throw new Error('Choose a mono or stereo vocal.');
  }

  const length=buffer.getChannelData(0).length;

  if (length>10*rate) {
    throw new Error('Choose a recording up to 10 seconds long.');
  }

  if (length<.06*rate) {
    throw new Error('Record a longer word or phrase.');
  }

  // second-order Butterworth high-pass at 65 Hz. prime the delay line so a constant microphone offset does not turn into a transient at frame zero.
  const k=Math.tan(Math.PI*65/rate), a=1/(1+Math.SQRT2*k+k*k);
  const b=2*(1-k*k)*a, c=(1-Math.SQRT2*k+k*k)*a;

  function filter(input) {
    const out=new Float32Array(length);
    let x1=input[0],x2=x1,y1=0,y2=0;

    for(let i=0;i<length;i++) {
      const x=input[i], y=(x-2*x1+x2)*a+b*y1-c*y2;
      out[i]=y;
      x2=x1;
      x1=x;
      y2=y1;
      y1=y;
    }

    return out;
  }

  const L=filter(buffer.getChannelData(0)),R=count===2?filter(buffer.getChannelData(1)):null;
  const {block,n,rms,peak}=measure_blocks(rate,length,R,L);
  const sorted=rms.slice().sort(), loud=sorted[n-1];

  if (!(loud>1e-5 && Number.isFinite(loud))) {
    throw new Error('No usable voice in this recording.');
  }

  // adapt the trim threshold to the noise floor. keep a little pre-roll for quiet consonants, and leave the gaps *inside* the phrase intact.
  const floor=Math.min(loud*.075,Math.max(loud*.01,2.5*sorted[Math.floor(n*.1)]));
  let first=0,last=n-1;
  while(rms[first]<floor) first++;
  while(rms[last]<floor) last--;
  const limit=3*rate, end=Math.min(length,(last+1)*block);
  const active=end-first*block;

  if (active<.05*rate) {
    throw new Error('Record a longer word or phrase.');
  }

  // a filtered final consonant can ring for a few milliseconds after a three-second phrase. the actual returned buffer is strictly bounded.
  if (active>limit+4*block) {
    throw new Error('Keep the vocal phrase to 3 seconds or less.');
  }

  const pre_roll=Math.min(5*block,Math.max(0,limit-active));
  const start=Math.max(0,first*block-pre_roll);
  const frames=Math.min(length-start,limit,end+7*block-start);

  const {gains}=level_gains(sorted,floor,loud,n,peak,block,rate);
  const left=new Float32Array(frames), right=R?new Float32Array(frames):null;

  for(let i=0;i<frames;i++) {
    const pos=start+i,j=Math.floor(pos/block);
    const edge=Math.min(1,i/(rate*.002),(frames-1-i)/(rate*.009));
    const gain=(gains[j]+(gains[j+1]-gains[j])*(pos/block-j))*edge*edge*(3-2*edge);
    left[i]=L[pos]*gain;

    if (right) {
      right[i]=R[pos]*gain;
    }
  }

  const {cut}=find_syllable(frames,start,block,rms,loud);

  return {left,right,cut,duration:frames/rate};
}

function take_library() {
  let current=null, revision=0;

  async function decode(item,rate) {
    if (!item.cache.has(rate)) {
      const ctx=new OfflineAudioContext(2,1,rate);
      const decoded=ctx.decodeAudioData(item.bytes.slice(0)).then(prepare_take);
      item.cache.set(rate,decoded);
      try {return await decoded;}catch(error) {item.cache.delete(rate);throw error;}
    }

    return item.cache.get(rate);
  }

  async function load(file,rate) {
    const request=++revision;

    if (file.size>16*1024*1024) {
      throw new Error('Choose a vocal file up to 16 MiB.');
    }

    const item={bytes:await file.arrayBuffer(),cache:new Map()};
    const take=await decode(item,rate);

    if (request!==revision) {
      throw new Error('Vocal selection changed.');
    }

    current=item;
    return take;
  }

  return {load,bank:async rate=>current?decode(current,rate):null,remove(){revision++;current=null;}};
}
