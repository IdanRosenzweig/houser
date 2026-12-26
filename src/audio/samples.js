'use strict';

// the browser decodes the original file at the actual destination rate. keep one linked gain for stereo, with a centered low end for the kick.
function prepare_shot(buffer,mono=false) {
  const rate=buffer.sampleRate;

  if (buffer.duration>4.001 || buffer.numberOfChannels>2) {
    throw new Error('Choose a mono or stereo hit up to four seconds long.');
  }

  const L=buffer.getChannelData(0);
  const R=buffer.numberOfChannels===2?buffer.getChannelData(1):L;
  const stereo=!mono && L!==R;
  const level=i=>stereo?Math.max(Math.abs(L[i]),Math.abs(R[i])):Math.abs((L[i]+R[i])*0.5);
  let peak=0;
  for(let i=0;i<L.length;i++) peak=Math.max(peak,level(i));

  if (!(peak>0.00001 && Number.isFinite(peak))) {
    throw new Error('No usable signal in this hit.');
  }

  let start=0;
  while(level(start)<peak*0.001) start++;
  start=Math.max(0,start-Math.round(rate*0.00025));
  const length=L.length-start;

  if (length<rate*0.002) {
    throw new Error('This hit is too short.');
  }

  const left=new Float32Array(length),right=stereo?new Float32Array(length):null;

  for(let i=0;i<length;i++) {
    // protect both boundaries even for a crop made away from a zero crossing.
    const ramp=Math.min(1,i/(rate*0.00015),(length-i-1)/(rate*0.005));
    const gain=0.95/peak*ramp*ramp*(3-2*ramp);
    left[i]=(stereo?L[start+i]:(L[start+i]+R[start+i])*0.5)*gain;

    if (right) {
      right[i]=R[start+i]*gain;
    }
  }

  return {left,right};
}

// the recorded piano and hand percussion of the "acoustic" stage, unpacked and brought to the engine's rate once, away from the audio thread.
// the packed audio of the instruments, once its file in src/clips is here.
function instrument_pcm() { return instrument_pcm.all; }

function add_instrument_clips(clips) { instrument_pcm.all=clips; }

function instrument_bank(rate) {
  const cache=instrument_bank.cache??={};

  if (cache[rate]) {
    return cache[rate];
  }

  const map=instrument_map(), pcm=instrument_pcm(), bank={piano:[],drums:{}};
  // band-limited: a windowed sinc, read from a table with 256 points to a zero.
  const step=44100/rate, band=Math.min(1,1/step)*.97, zeros=14, reach=zeros/band;

  const table=Float64Array.from({length:zeros*256+2},(_,i)=>{
    const t=i/256, w=Math.cos(Math.PI/2*Math.min(1,t/zeros))**2;
    return (t?Math.sin(Math.PI*t)/(Math.PI*t):1)*w*band;
  });

  for(const [id,{note,gain}] of Object.entries(map)) {
    const x=unpack_voice(pcm[id]), out=new Float32Array(Math.floor((x.length-1)/step)+1);

    for(let i=0;i<out.length;i++) {
      const at=i*step, to=Math.min(x.length-1,Math.floor(at+reach));
      let sum=0;

      for(let j=Math.max(0,Math.ceil(at-reach));j<=to;j++) {
        const t=Math.abs(at-j)*band*256, k=t|0;
        sum+=x[j]*(table[k]+(t-k)*(table[k+1]-table[k]));
      }

      out[i]=sum*gain;
    }

    if (note) {
      bank.piano.push({note,data:out});

    } else {
      bank.drums[id]=out;
    }
  }

  return cache[rate]=bank;
}

function sample_library() {
  const items=new Map();

  async function decode(item,rate) {
    if (!item.cache.has(rate)) {
      const ctx=new OfflineAudioContext(2,1,rate);
      const buffer=await ctx.decodeAudioData(item.bytes.slice(0));
      item.cache.set(rate,prepare_shot(buffer,item.id==='Kick'));
    }

    return item.cache.get(rate);
  }

  async function load(id,file,rate) {
    if (file.size>8*1024*1024) {
      throw new Error('Choose a drum hit smaller than 8 MiB.');
    }

    const item={id,name:file.name,bytes:await file.arrayBuffer(),cache:new Map()};
    const shot=await decode(item,rate);
    items.set(id,item);
    return shot;
  }

  async function bank(rate) {
    const pairs=await Promise.all(Array.from(items,async ([id,item])=>[id,await decode(item,rate)]));
    return Object.fromEntries(pairs);
  }

  return {load,bank,remove:id=>items.delete(id)};
}
