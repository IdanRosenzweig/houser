'use strict';

function makeSpace(rate,plate=false,bare=false) {
  // A dark, tempo-locked cross-feedback delay feeds four damped room
  // reflections through two all-pass diffusers. Keep the low end out of both.
  const size=Math.ceil(rate*0.5), left=new Float32Array(size),right=new Float32Array(size);
  const times=[0.00583,0.00941,0.02969,0.03713,0.04397,0.05309];
  const lines=times.map(t=>new Float32Array(Math.floor(rate*t)|1));
  const index=new Int32Array(6), damp=new Float64Array(4);
  let cursor=0, distance=0, old=0;
  // A double held in a closure variable is boxed again on every write. Keep
  // the per-sample filter and oscillator state in one typed array instead:
  // delay crossfade, two taps, three one-pole filters, the stereo rotation
  // (sine, cosine) and the high-pass on the keys. run() works on locals.
  const state=Float64Array.of(1,0,0,0,0,0,0,1,0);
  const lp=1-Math.exp(-2*Math.PI*(plate?5900:4200)/rate);
  // Separate the dry syllable from the vocal reflections. The longer,
  // brighter decay blooms in the rests without washing out the drum bus.
  const pre=plate?new Float32Array(Math.round(rate*.031)):null;
  let predelay=0;
  const hp=1-Math.exp(-2*Math.PI*248/rate);
  function time(steps) {
    const value=Math.round(steps*3);
    if(distance===value) return;
    old=distance||value;
    distance=value;
    state[0]=0;
  }
  function diffuse(i,x) {
    const line=lines[i], j=index[i];
    const out=line[j]-0.62*x;
    line[j]=x+0.62*out;
    index[i]=j+1===line.length?0:j+1;
    return out;
  }
  const out=[0,0];
  // Add a moving stereo image to the harmonic bed. Two interpolated early
  // reflections are subtracted from each other, then sent to opposite sides.
  // They cancel on mono playback. No kick or bass enters the delay line.
  const early=new Float32Array(Math.ceil(rate*0.026));
  const rotation=2*Math.PI*0.347/rate, c=Math.cos(rotation), s=Math.sin(rotation);
  let head=0;
  function reflection(seconds) {
    let position=head-rate*seconds;
    if(position<0) position+=early.length;
    const k=position|0;
    return early[k]+(position-k)*(early[k+1===early.length?0:k+1]-early[k]);
  }
  function run(delay,reverb,echo,space,keys) {
    let blend=state[0],tapL=state[1],tapR=state[2],mid=state[3],lo=state[4],dull=state[5];
    let sin=state[6],cos=state[7],fundamental=state[8];
    const t=(cursor+size-distance)%size;
    let l=left[t],r=right[t];
    if(blend<1) {
      const i=(cursor+size-old)%size;
      l=l*blend+left[i]*(1-blend);
      r=r*blend+right[i]*(1-blend);
      blend+=20/rate;
    }
    tapL+=(l-tapL)*lp;
    tapR+=(r-tapR)*lp;
    mid+=(delay-mid)*hp;
    left[cursor]=(delay-mid)*echo*0.82+tapR*(0.28+echo*0.37);
    right[cursor]=tapL*(0.44+echo*0.41);
    if(++cursor>=size) cursor=0;

    if(bare) {
      // The "space" stage has its own reverbs. Only the delay and the early
      // reflections remain here.
      fundamental+=hp*(keys-fundamental);
      early[head]=keys-fundamental;
      const side=0.23*(reflection(0.012+0.0017*sin)-reflection(0.020+0.0013*cos));
      if(++head===early.length) head=0;
      const nextSin=sin*c+cos*s;
      cos=cos*c-sin*s;
      sin=nextSin;
      out[0]=tapL+side;
      out[1]=tapR-side;
      state[0]=blend;state[1]=tapL;state[2]=tapR;state[3]=mid;
      state[6]=sin;state[7]=cos;state[8]=fundamental;
      return;
    }
    if(plate) {
      const dry=reverb;
      reverb=pre[predelay];
      pre[predelay]=dry;
      if(++predelay===pre.length) predelay=0;
    }
    lo+=(reverb-lo)*hp;
    dull+=lp*(reverb-lo-dull);
    const input=diffuse(1,diffuse(0,space*(dull+0.21*(tapL+tapR))));
    let sum=0;
    for(let i=0;i<4;i++) {
      damp[i]+=lp*(lines[i+2][index[i+2]]-damp[i]);
      sum+=damp[i];
    }
    const feedback=plate ? .765+space*.115 : .47+space*.37;
    for(let i=0;i<4;i++) {
      const k=i+2, j=index[k];
      lines[k][j]=(i%2?input:-input)+(0.5*sum-damp[i])*feedback;
      index[k]=j+1===lines[k].length?0:j+1;
    }
    fundamental+=hp*(keys-fundamental);
    early[head]=keys-fundamental;
    const side=0.23*(reflection(0.012+0.0017*sin)-reflection(0.020+0.0013*cos));
    if(++head===early.length) head=0;
    const nextSin=sin*c+cos*s;
    cos=cos*c-sin*s;
    sin=nextSin;
    out[0]=tapL+0.48*(damp[0]+damp[1]-damp[2])+side;
    out[1]=tapR+0.48*(damp[3]+damp[2]-damp[1])-side;
    state[0]=blend;state[1]=tapL;state[2]=tapR;state[3]=mid;state[4]=lo;state[5]=dull;
    state[6]=sin;state[7]=cos;state[8]=fundamental;
  }
  function clear() {
    left.fill(0); right.fill(0);
    for(const line of lines) line.fill(0);
    damp.fill(0);
    early.fill(0);pre?.fill(0);
    state.fill(0,1,6);
    state[8]=0;
  }
  return {run,out,time,clear};
}

// With the same seed, all music decisions, sample playback and effect changes
// happen at the same sample regardless of how a host partitions its callbacks.
// The output chain of the "master" stage: a glue compressor, the gain that
// sets a style's loudness, a soft clipper and a look-ahead limiter. It works
// in place on a run of samples and keeps its state in one typed array, so the
// loop touches only locals. The audio leaves `latency` frames late.
// Stage 5 ("space"): the room. Eight delay lines feed each other through a
// Hadamard matrix, so the echo density builds fast and no single line rings.
// Left and right are read from different lines, which leaves the two sides
// unrelated. The input loses its bass and its extreme top before it enters.
function makeRoom(rate) {
  const lines=[29.7,37.1,41.1,43.7,47.9,53.3,59.3,61.7].map(ms=>new Float32Array(Math.round(rate*ms/1000)|1));
  const spread=[4.7,7.3,11.3].map(ms=>new Float32Array(Math.round(rate*ms/1000)|1));
  const at=new Int32Array(11), damp=new Float64Array(8), gain=new Float64Array(8), state=new Float64Array(2);
  const wait=new Float32Array(Math.round(rate*.014)|1);
  let hold=0, seconds=0;
  const low=1-Math.exp(-2*Math.PI*260/rate), top=1-Math.exp(-2*Math.PI*6200/rate);
  const dull=1-Math.exp(-2*Math.PI*4800/rate);
  const out=[0,0];
  // Time for the tail to fall 60 dB.
  function decay(time) {
    if(time===seconds) return;
    seconds=time;
    for(let i=0;i<8;i++) gain[i]=10**(-3*lines[i].length/(rate*time));
  }
  decay(1.2);
  function run(x) {
    state[0]+=low*(x-state[0]);
    state[1]+=top*(x-state[0]-state[1]);
    let input=wait[hold];
    wait[hold]=state[1];
    if(++hold===wait.length) hold=0;
    for(let k=0;k<3;k++) {
      const line=spread[k], j=at[8+k], y=line[j]-.6*input;
      line[j]=input+.6*y;
      at[8+k]=j+1===line.length?0:j+1;
      input=y;
    }
    let a=damp[0]+=dull*(lines[0][at[0]]-damp[0]), b=damp[1]+=dull*(lines[1][at[1]]-damp[1]);
    let c=damp[2]+=dull*(lines[2][at[2]]-damp[2]), d=damp[3]+=dull*(lines[3][at[3]]-damp[3]);
    let e=damp[4]+=dull*(lines[4][at[4]]-damp[4]), f=damp[5]+=dull*(lines[5][at[5]]-damp[5]);
    let g=damp[6]+=dull*(lines[6][at[6]]-damp[6]), h=damp[7]+=dull*(lines[7][at[7]]-damp[7]);
    out[0]=.5*(a-c+e-g);
    out[1]=.5*(b-d+f-h);
    // Hadamard mix in three passes of sums and differences.
    let t=a+b; b=a-b; a=t; t=c+d; d=c-d; c=t; t=e+f; f=e-f; e=t; t=g+h; h=g-h; g=t;
    t=a+c; c=a-c; a=t; t=b+d; d=b-d; b=t; t=e+g; g=e-g; e=t; t=f+h; h=f-h; f=t;
    t=a+e; e=a-e; a=t; t=b+f; f=b-f; b=t; t=c+g; g=c-g; c=t; t=d+h; h=d-h; d=t;
    const k=.35355339;
    lines[0][at[0]]=input+gain[0]*k*a; lines[1][at[1]]=-input+gain[1]*k*b;
    lines[2][at[2]]=input+gain[2]*k*c; lines[3][at[3]]=-input+gain[3]*k*d;
    lines[4][at[4]]=input+gain[4]*k*e; lines[5][at[5]]=-input+gain[5]*k*f;
    lines[6][at[6]]=input+gain[6]*k*g; lines[7][at[7]]=-input+gain[7]*k*h;
    for(let i=0;i<8;i++) if(++at[i]===lines[i].length) at[i]=0;
  }
  function clear() {
    for(const line of lines) line.fill(0);
    for(const line of spread) line.fill(0);
    wait.fill(0); damp.fill(0); state.fill(0);
  }
  return {run,out,decay,clear};
}

// The plate for vocals and breakdowns, after Dattorro's 1997 figure-of-eight
// tank: four input diffusers, then two halves that feed each other, each a
// diffuser, a long delay, a damping filter, a second diffuser and a second
// delay. The published tap positions give two unrelated outputs. The amount
// fed back sets the length: 0.5 is under two seconds, 0.72 is almost four.
function makePlate(rate) {
  const scale=rate/29761, size=n=>Math.max(2,Math.round(n*scale));
  const sizes=[142,107,379,277,672,4453,1800,3720,908,4217,2656,3163].map(size);
  const lines=sizes.map(n=>new Float32Array(n)), at=new Int32Array(12);
  const state=new Float64Array(6);
  const wait=new Float32Array(Math.round(rate*.024)|1);
  let hold=0;
  const low=1-Math.exp(-2*Math.PI*300/rate), top=1-Math.exp(-2*Math.PI*7500/rate);
  const dull=1-Math.exp(-2*Math.PI*5200/rate);
  const out=[0,0];
  const tap=(k,n)=>{ let j=at[k]-size(n); if(j<0) j+=sizes[k]; return lines[k][j]; };
  // All-pass on line k. Returns its output and advances the line.
  function pass(k,x,g) {
    const line=lines[k], j=at[k], y=line[j]-g*x;
    line[j]=x+g*y;
    at[k]=j+1===sizes[k]?0:j+1;
    return y;
  }
  function put(k,x) {
    const j=at[k], y=lines[k][j];
    lines[k][j]=x;
    at[k]=j+1===sizes[k]?0:j+1;
    return y;
  }
  function run(x,decay) {
    state[0]+=low*(x-state[0]);
    state[1]+=top*(x-state[0]-state[1]);
    let input=wait[hold];
    wait[hold]=state[1];
    if(++hold===wait.length) hold=0;
    input=pass(3,pass(2,pass(1,pass(0,input,.75),.75),.625),.625);
    // Read the taps before the lines move on.
    out[0]=.6*(tap(9,266)+tap(9,2974)-tap(10,1913)+tap(11,1996)-tap(5,1990)-tap(6,187)-tap(7,1066));
    out[1]=.6*(tap(5,353)+tap(5,3627)-tap(6,1228)+tap(7,2673)-tap(9,2111)-tap(10,335)-tap(11,121));
    const fromRight=lines[11][at[11]], fromLeft=lines[7][at[7]];
    let y=put(5,pass(4,input+decay*fromRight,-.7));
    y=state[2]+=dull*(y-state[2]);
    put(7,pass(6,y*decay,.5));
    y=put(9,pass(8,input+decay*fromLeft,-.7));
    y=state[3]+=dull*(y-state[3]);
    put(11,pass(10,y*decay,.5));
  }
  function clear() {
    for(const line of lines) line.fill(0);
    wait.fill(0); state.fill(0);
  }
  return {run,out,clear};
}

// A second delay for throws: a quarter-note ping-pong that only hears what
// is thrown at it, and loses top with every repeat.
function makeThrow(rate) {
  const size=Math.ceil(rate*1.2), left=new Float32Array(size), right=new Float32Array(size);
  const state=new Float64Array(4);
  let cursor=0, distance=0;
  const low=1-Math.exp(-2*Math.PI*380/rate), top=1-Math.exp(-2*Math.PI*3300/rate);
  const out=[0,0];
  function time(steps) {
    const value=Math.min(size-1,Math.round(steps*4));
    if(value===distance) return;
    distance=value;
    left.fill(0); right.fill(0);
  }
  function run(x) {
    const j=cursor-distance<0?cursor-distance+size:cursor-distance;
    state[0]+=low*(x-state[0]);
    const l=state[1]+=top*(left[j]-state[1]), r=state[2]+=top*(right[j]-state[2]);
    left[cursor]=x-state[0]+.5*r;
    right[cursor]=.62*l;
    if(++cursor===size) cursor=0;
    out[0]=l; out[1]=r;
  }
  function clear() { left.fill(0); right.fill(0); state.fill(0); }
  return {run,out,time,clear};
}

// The "sound" stage's chorus for chords and pads, after the Juno's: one
// short delay per side swept by a slow triangle, the two sides in opposite
// directions, with the top rolled off as a bucket-brigade line would.
function makeChorus(rate) {
  const size=1<<Math.ceil(Math.log2(rate*.012)), wrap=size-1, line=new Float32Array(size);
  const state=Float64Array.of(0,0,0,.25);
  const step=.513/rate, centre=rate*.0035, swing=rate*.00185, lp=1-Math.exp(-2*Math.PI*8500/rate);
  let head=0;
  const out=[0,0];
  function run(x) {
    let phase=state[3]+step;
    if(phase>=1) phase-=1;
    state[3]=phase;
    const sweep=4*Math.abs(phase-.5)-1;
    line[head]=x;
    let at=head-centre-swing*sweep+size, k=at|0, frac=at-k;
    let tap=line[k&wrap]+frac*(line[(k+1)&wrap]-line[k&wrap]);
    out[0]=state[0]+=lp*(tap-state[0]);
    at=head-centre+swing*sweep+size; k=at|0; frac=at-k;
    tap=line[k&wrap]+frac*(line[(k+1)&wrap]-line[k&wrap]);
    out[1]=state[1]+=lp*(tap-state[1]);
    head=(head+1)&wrap;
  }
  return {run,out};
}

function makeMaster(rate,hard=false) {
  const ahead=Math.round(rate*.003), latency=ahead+6, hold=Math.round(rate*.010), reach=latency+hold;
  let size=1;
  while(size<reach+2) size<<=1;
  const slots=size-1, values=new Float64Array(size), stamps=new Float64Array(size);
  const delayL=new Float64Array(latency), delayR=new Float64Array(latency), box=new Float64Array(ahead).fill(1);
  const coef=(ms,steps=1)=>1-Math.exp(-steps/(rate*ms/1000));
  const level=coef(10), fastUp=coef(30,8), fastDown=coef(100,8), slowUp=coef(300,8), slowDown=coef(1000,8);
  const ease=coef(.25), recover=coef(80), settle=coef(40);
  // Thresholds are fixed. The mix arrives at about the same level in every
  // style, and a louder fader should push the chain harder, as on a desk.
  // The knee clipper leaves flat tops, which peak a little higher between
  // samples than the detector below estimates, so its ceiling sits 0.2 dB
  // lower to keep the true peak under -1 dBTP.
  const threshold=-12.5, knee=6, bend=2.5, ceiling=10**(-(hard?1.4:1.2)/20);
  // True-peak detector: the three points between two samples, each from a
  // 12-tap windowed sinc. It only runs when a sample is within 3 dB of the
  // ceiling, which is where a peak between samples can cross it.
  const taps=new Float64Array(36), near=.7*ceiling;
  for(let phase=1;phase<4;phase++) for(let k=0;k<12;k++) {
    const x=k-5-phase/4, window=.5+.5*Math.cos(Math.PI*x/6.5);
    taps[(phase-1)*12+k]=Math.sin(Math.PI*x)/(Math.PI*x)*window;
  }
  const pastL=new Float64Array(16), pastR=new Float64Array(16);
  // With the space stage the clipper has a knee instead. Below 3 dB under
  // the ceiling nothing changes; above, the curve bends towards a top 3 dB
  // over it. Peaks of a millisecond or two, which is what chords, claps and
  // the kick's click are, lose their tops here, and the limiter after it is
  // left with at most about 3 dB. Without this it took up to 8 dB off the
  // whole mix for a tenth of a second at a time. While either of two
  // neighbouring samples is past the knee the output is the curve's mean
  // between them, which keeps the fold-back down and cannot pass the top.
  const kneeAt=.7*ceiling, room=1.41*ceiling-kneeAt;
  const area=x=>{
    const a=x<0?-x:x;
    if(a<=kneeAt) return .5*a*a;
    const d=a-kneeAt, z=d/room;
    return .5*kneeAt*kneeAt+kneeAt*d+room*room*(z+Math.log1p(Math.exp(-2*z))-Math.LN2);
  };
  const clip=(x,before)=>{
    const span=x-before;
    if(span>1e-7 || span<-1e-7) return (area(x)-area(before))/span;
    const a=x<0?-x:x;
    if(a<=kneeAt) return x;
    const y=kneeAt+room*Math.tanh((a-kneeAt)/room);
    return x<0?-y:y;
  };
  // n, head, tail, sum of box, limiter gain, mean square, fast, slow, glue
  // gain and its target, drive, then per channel the clipper's last input
  // and its root.
  const state=Float64Array.of(0,0,0,ahead,1,0,0,0,1,1,1, 0,1, 0,1);
  let deepest=1, squeezed=0, counted=0;
  function run(left,right,from,to,drive) {
    let n=state[0], head=state[1], tail=state[2], sum=state[3], g=state[4], square=state[5];
    let fast=state[6], slow=state[7], glue=state[8], glueTo=state[9], push=state[10];
    let au=state[11], aq=state[12], bu=state[13], bq=state[14];
    let low=deepest;
    for(let i=from;i<to;i++,n++) {
      let l=left[i], r=right[i];
      // Glue: 2:1 on the 10 ms level of the louder channel, 30 ms attack, and
      // two releases so that a long loud passage lets go more slowly.
      const top=Math.max(Math.abs(l),Math.abs(r));
      square+=level*(top*top-square);
      if((n&7)===0) {
        const over=10*Math.log10(square+1e-12)-threshold;
        const want=2*over>knee ? over*.5 : 2*over>-knee ? .5*(over+knee/2)**2/(2*knee) : 0;
        fast+=(want>fast?fastUp:fastDown)*(want-fast);
        slow+=(want>slow?slowUp:slowDown)*(want-slow);
        const down=Math.max(fast,slow);
        glueTo=10**(-down/20);
        squeezed+=down; counted++;
      }
      glue+=ease*(glueTo-glue);
      push+=settle*(drive-push);
      // Soft clip, x/sqrt(1+x*x). Only the part the curve removes is
      // anti-aliased, so quiet material passes through sample for sample.
      if(hard) {
        let u=l*glue*push;
        l=u<=kneeAt && u>=-kneeAt && au<=kneeAt && au>=-kneeAt ? u : clip(u,au); au=u;
        u=r*glue*push;
        r=u<=kneeAt && u>=-kneeAt && bu<=kneeAt && bu>=-kneeAt ? u : clip(u,bu); bu=u;
      } else {
      let u=l*glue*push/bend, q=Math.sqrt(1+u*u);
      l=bend*(u+(u+au)*(1/(q+aq)-.5)); au=u; aq=q;
      u=r*glue*push/bend; q=Math.sqrt(1+u*u);
      r=bend*(u+(u+bu)*(1/(q+bq)-.5)); bu=u; bq=q;
      }
      // Limiter. pastL[(n-k)&15] is the sample k frames back. The points
      // estimated lie between the samples five and six frames back.
      const now=n&15;
      pastL[now]=l; pastR[now]=r;
      let peak=Math.max(Math.abs(l),Math.abs(r));
      for(let side=0;side<2;side++) {
        const past=side?pastR:pastL;
        if(Math.abs(past[(n-5)&15])<near && Math.abs(past[(n-6)&15])<near) continue;
        for(let phase=0;phase<36;phase+=12) {
          let y=0;
          for(let k=0;k<12;k++) y+=taps[phase+k]*past[(n-k)&15];
          if(y<0) y=-y;
          if(y>peak) peak=y;
        }
      }
      const need=peak>ceiling?ceiling/peak:1;
      // Lowest gain needed over the look-ahead and the hold, by a queue that
      // only ever keeps candidates for a future minimum.
      while(tail!==head && values[(tail-1)&slots]>=need) tail--;
      values[tail&slots]=need; stamps[tail&slots]=n; tail++;
      if(stamps[head&slots]<=n-reach) head++;
      const floor=values[head&slots], at=n%ahead;
      sum+=floor-box[at]; box[at]=floor;
      const smooth=Math.min(1,sum/ahead);
      g=smooth<g?smooth:g+recover*(smooth-g);
      if(g<low) low=g;
      const slot=n%latency;
      left[i]=delayL[slot]*g; right[i]=delayR[slot]*g;
      delayL[slot]=l; delayR[slot]=r;
    }
    state[0]=n; state[1]=head; state[2]=tail; state[3]=sum; state[4]=g; state[5]=square;
    state[6]=fast; state[7]=slow; state[8]=glue; state[9]=glueTo; state[10]=push;
    state[11]=au; state[12]=aq; state[13]=bu; state[14]=bq;
    deepest=low;
  }
  // Deepest limiting and mean glue reduction in dB since the last call.
  function reduction() {
    const out={limiter:20*Math.log10(1/deepest),glue:counted?squeezed/counted:0};
    deepest=1; squeezed=counted=0;
    return out;
  }
  return {run,latency,reduction,start(drive) { state[10]=drive; }};
}

// The "vocoder" stage. The voice is split into 16 bands from 160 Hz to
// 7.5 kHz, and the level in each sets the level of the same band of a chord
// of saw waves, so the chord speaks the words. Above 5 kHz the voice's own
// consonants are let through, or the words blur.
function makeVocoder(rate,waves) {
  const bands=16, coef=new Float64Array(bands*3), state=new Float64Array(bands*9);
  for(let k=0;k<bands;k++) {
    const hz=160*(7500/160)**(k/(bands-1)), w=2*Math.PI*Math.min(hz,rate*.45)/rate, alpha=Math.sin(w)/(2*5.5), norm=1/(1+alpha);
    coef[3*k]=alpha*norm; coef[3*k+1]=-2*Math.cos(w)*norm; coef[3*k+2]=(1-alpha)*norm;
  }
  const up=1-Math.exp(-1/(rate*.004)), down=1-Math.exp(-1/(rate*.03)), air=1-Math.exp(-2*Math.PI*Math.min(5000,rate*.4)/rate);
  const tables=waves.saw, phase=new Float64Array(8), step=new Float64Array(8), data=Array(8).fill(tables[0].data);
  let voices=0, low=0;
  // The chord, brought into the octave and a half where words stay clear,
  // each note as two saws eight cents apart.
  function chord(notes) {
    voices=0;
    for(const note of notes.slice(0,4)) {
      let key=note;
      while(key>67) key-=12;
      while(key<48) key+=12;
      for(const cents of [-4,4]) {
        const hz=440*2**((key-69+cents/100)/12), top=.465*rate/hz;
        let i=tables.length-1;
        while(i>0 && tables[i].h>top) i--;
        data[voices]=tables[i].data;
        step[voices++]=hz*2048/rate;
      }
    }
  }
  function run(x) {
    let carrier=0;
    for(let v=0;v<voices;v++) {
      const p=phase[v], i=p|0, w=data[v];
      carrier+=w[i]+(p-i)*(w[i+1]-w[i]);
      phase[v]=p+step[v]>=2048?p+step[v]-2048:p+step[v];
    }
    carrier*=voices?1.6/Math.sqrt(voices):0;
    let out=0;
    for(let k=0,c=0,s=0;k<bands;k++,c+=3,s+=9) {
      // Band-pass the voice, follow its level, band-pass the chord.
      const b=coef[c], a1=coef[c+1], a2=coef[c+2];
      const m=b*(x-state[s+1])-a1*state[s+2]-a2*state[s+3];
      state[s+1]=state[s]; state[s]=x; state[s+3]=state[s+2]; state[s+2]=m;
      const level=m<0?-m:m;
      state[s+8]+=(level>state[s+8]?up:down)*(level-state[s+8]);
      const y=b*(carrier-state[s+5])-a1*state[s+6]-a2*state[s+7];
      state[s+5]=state[s+4]; state[s+4]=carrier; state[s+7]=state[s+6]; state[s+6]=y;
      out+=y*state[s+8];
    }
    low+=air*(x-low);
    return 2.1*out+.7*(x-low);
  }
  return {run,chord};
}

// The engine turns the control panel's music into sound. `host` may seat
// modes at the panel (modes.js). The engine itself knows none.
function createEngine(rate, initial, report, bank, host=panel=>panel) {
  // Time on the score, for engines that play one set together (jam.js).
  // `tick` counts the sixteenths played since the engine began. A command can
  // be given the tick it lands on, and engines that began with the same
  // config and were given the same commands on the same ticks play the same
  // notes. `kept` is the log of those commands, when one is asked for, and
  // `due` the stamped ones still to come. `seek` is set while the engine
  // catches up with a set that is already playing, `slew` is how many frames
  // it still has to move to stand level with the others, and `quiet` is on
  // while steps are taken without a sound.
  let tick=0, kept=null, due=[], order=0, stamped=0, seek=null, slew=0, leap=0, quiet=false, heard=null;
  const asked=initial, copy=value=>JSON.parse(JSON.stringify(value)); // a worklet has no structuredClone
  initial=vocalKey(initial);
  const names=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
  const singer=makeSinger(rate,bank,initial.stages?.vocals!==false), voice=singer.out;
  const {run,hit,clear,busL:L,busR:R,stats}=makeVoices(rate,bank,initial.stages?.sound!==false,initial.stages?.acoustic!==false);
  // Stage 5 of fable_plan.md. With the switch on, the room and the vocal
  // reverb are replaced by makeRoom and makePlate, returns duck under the
  // kick, throws go to a second delay, the duck on the instruments is deep in
  // the bass and light above it, and the channels are rebalanced.
  const S=initial.stages?.space!==false;
  // Stage 7: band-pass centred on 2 kHz, two octaves wide, for the dip the
  // instruments make under the voice.
  const V=initial.stages?.vocals!==false;
  const dip=(()=>{
    const w=2*Math.PI*2000/rate, a=Math.sin(w)/(2*.67), norm=1/(1+a);
    return [a*norm,-2*Math.cos(w)*norm,(1-a)*norm];
  })();
  const dipState=new Float64Array(8);
  // The "clear" stage: two band-passes whose output is added to or taken from
  // the keys and the bass, so a change of style can glide.
  const clean=S && initial.stages?.clear!==false;
  const bandpass=(hz,q)=>{ const w=2*Math.PI*hz/rate, a=Math.sin(w)/(2*q), norm=1/(1+a); return [a*norm,-2*Math.cos(w)*norm,(1-a)*norm]; };
  const boxy=bandpass(310,.75), body=bandpass(105,.8), clearState=new Float64Array(12);
  const cleared=(config,k)=>10**((clearing[config.base]?.[k]||0)/20)-1;
  let boxGain=cleared(initial,0), bodyGain=cleared(initial,1);
  const fx=makeSpace(rate,false,S), plate=makeSpace(rate,true,S);
  const hall=S?makeRoom(rate):null, tank=S?makePlate(rate):null, far=S?makeThrow(rate):null;
  // Channel trims in dB: kick, clap, hats, perc, bass, chords, lead, pad.
  // One row for every style, so that the same fader means the same thing in
  // all of them. What sets a style apart is its mixer (presets.js).
  const balance=[-2.5,2,2,6,-3,-1.5,3,3];
  let breakTrim=2.4, breakSend=0, breakTarget=0, plateDecay=.5, plateTarget=.5, lowL=0, lowR=0;
  const split=1-Math.exp(-2*Math.PI*200/rate);
  // Stage 2 of fable_plan.md. With the switch on, clap, hats and percussion
  // pass a bus compressor, the kick joins them in a soft clipper, the side
  // channel loses its bass, and makeMaster replaces the peak catcher.
  const master=initial.stages?.master!==false?makeMaster(rate,initial.stages?.space!==false):null;
  const chorus=initial.stages?.sound!==false?makeChorus(rate):null;
  const drive=config=>10**((config.drive??loudness[config.base]?.[1]??0)/20);
  master?.start(drive(initial));
  let current=initial, stepFrames, next=0, frame=0, lastKick=-rate, duck=1;
  const mix=new Float64Array(9), target=new Float64Array(9);
  let mask=511, filter=0, dial=0, volumeL=0,volumeR=0;
  let echo=initial.echo/100,space=initial.space/100,tone=initial.tone/100,pump=initial.pump/100;
  let width=initial.width/100;
  const smooth=1-Math.exp(-1/(rate*0.009)), attack=1-Math.exp(-1/(rate*0.0016));
  const cutTime=Math.round(rate*0.0025);
  let cut=0,cutL=0,cutR=0,lastL=0,lastR=0;
  const meters=new Float32Array(9);
  function gains() {
    for(let k=0;k<9;k++) target[k]=(mask & (1<<k))?(current.mix[names[k]]??0)/100:0;
    if(S) {
      // Under the output chain the whole balance sits 1.5 dB higher, so the
      // glue compressor meets the level it was set for.
      for(let k=0;k<8;k++) target[k]*=10**((balance[k]+(master?1.5:0))/20);
      // A breakdown is made of the channels that were raised.
      breakTrim=V?1.6:3.6;
    }
  }
  let tempo;
  function clockTempo(bpm) {
    if(tempo===bpm) return;
    tempo=bpm;
    stepFrames=rate*15/bpm;
    if(initial.loopBars) {
      const steps=initial.loopBars*16;
      stepFrames=Math.round(stepFrames*steps)/steps;
    }
    fx.time(stepFrames);plate.time(stepFrames);
    far?.time(stepFrames);
  }
  // The form stage's Auto DJ blend: the track that is ending plays on for 16
  // bars under the new one. Its lead, pad and voice stop at once, its chords
  // fade over the first eight bars, its kick and bass stop when the new
  // track's enter at bar nine, and its other drums fade over the last eight.
  let outgoing=null, catching=false;
  // With the "flow" stage its bass fades before the new one takes over.
  const Z=['flow','signature','song','harmony','form','drop'].every(name=>initial.stages?.[name]!==false);
  // The "vocoder" stage: the answering lines of a recorded vocal, and all of
  // a synthesised one, are spoken by the bar's chord.
  const vocoder=initial.stages?.vocoder!==false?makeVocoder(rate,bank.waves):null;
  let robot=0, robotTarget=0;
  // The "patches" stage: which new sound stands in for an old one, by style.
  const P=initial.stages?.patches!==false;
  const repatch=(name,bus,profile)=>bus===4 ?
    (name==='Organ' ? 'M1' : name==='Sub' && profile==='Tech' ? 'Reese' :
     name==='Rubber' && profile==='Tech' || name==='Pick' && profile==='Piano' ? 'FM' : name) :
    bus===5 || bus===6 ? (name==='Tines' ? 'Rhodes' : name==='Saw' || name==='Stab' && profile==='Tech' ? 'Unison' : name) : name;
  function leave(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false) {
    if(catching || quiet || bus>5 || initial.audition) return;
    const k=(256-outgoing.left)/16;
    if(k>=8 && (bus===0 || bus>=4)) return;
    if(bus===0) lastKick=frame;
    if(P) name=repatch(name,bus,outgoing.profile);
    hit(name,bus,level*(bus===5 ? .8*(1-k/8) : bus===4 ? (Z?1-.09*Math.max(0,k-4):k<6?1:1-.2*(k-6)) : k<8 ? 1 : 1-(k-8)/8),pan,note,gate,lag,accent,slide,stepFrames);
  }
  function apply(config,fresh,old) {
    if(fresh && !old) clear(false);
    if(fresh) outgoing=null;
    if(old) {
      const past=makeScore(old.start.config,leave,()=>{},()=>{},old);
      catching=true;
      for(let i=0;i<old.step;i++) past.playStep();
      catching=false;
      outgoing={score:past,left:256,profile:old.start.config.profile};
    }
    if(fresh || config.vocal==='Off' || current.vocal!==config.vocal ||
       current.sessionId!==config.sessionId) singer.clear(true);
    current=config;
    clockTempo(config.bpm);
    gains();
  }
  apply(initial,false);
  mix.set(target);
  function instrument(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take) {
    if(quiet) return;
    if(bus===8) return singer.hit(name,level,note,gate,lag,accent,stepFrames,current,take);
    if(bus===0) lastKick=frame;
    if(initial.audition) return; // Voice-only preview retains the sidechain clock.
    // In a blend the new track's drums come up over its first eight bars.
    if(outgoing && bus<4 && outgoing.left>128) level*=.5+.5*(256-outgoing.left)/128;
    if(P) name=repatch(name,bus,current.profile);
    hit(name,bus,level,pan,note,gate,lag,accent,slide,stepFrames);
  }
  let colour=1, colourTarget=1, throwLevel=1, throwTarget=1, chordL=0, chordR=0;
  const drift=1-Math.exp(-1/(rate*0.087));
  let fading=false;
  let breath=1,breathTarget=1,tension=0,tensionTarget=0,spread=1,spreadTarget=1;
  // The "drop" stage: the level of the build, and a high-pass on the keys
  // that climbs under it. sweep is that filter's coefficient, 0 when out.
  let voiceKeep=1, exposed=0, exposedTarget=0;
  // near: the level of the singer of a track that is being mixed in.
  let near=1, nearTarget=1;
  let lift=1,liftTarget=1,sweep=0,sweepL=0,sweepR=0;
  const score=host(makeScore(initial,instrument,apply,info=>{
    // Leave transients alone on the drum bus. Darken the music through a
    // breakdown, restore its upper partials into the drop, and let sparse
    // stabs ring into the spaces left by the missing lead during a dub.
    const u=(info.bar-1)*4+info.beat;
    // Glide tempo on beat boundaries through the outgoing percussion.
    // The last beat already runs at the incoming tempo, including the delay.
    clockTempo(info.bpm);
    const build=info.section==='Build' && !info.mixing;
    tensionTarget=build?Math.max(0,(u-16)/15):0;
    // With the "drop" stage on, the score reports a longer gap before some
    // drops, an opening phrase whose keys start dark, and peaks that have
    // earned a slightly wider image than the sections before them.
    const stage=info.stage;
    // How strong the drops are set, 0 to 1. Only the "drop" stage reports it.
    const power=stage?.power??0;
    // With the "flow" stage the echoes of the build fade in that beat.
    fading=!!stage?.flow;
    breathTarget=build && (u===31 || stage?.gap===8 && u>=30) ? (stage?.flow?.2*(1-.7*power):.082*(1-.75*power)) : 1;
    if(info.section==='Drop' && !u) {
      breath=1;tension=0;colour=1;
    }
    spreadTarget=stage?.wide ? 1.12 : 1;
    // The last bar of the break eases down 4 dB and the build climbs back
    // from there, so each bar arrives louder than the last without the
    // build outweighing the drop it leads to. The drop returns at once. A set's
    // opening phrase is ridden up 2.5 dB the way a DJ brings a record in.
    const climbing=stage && !info.mixing && (build || info.section==='Break' && u>=12 && !stage.long);
    // With the singer mixed beside the band (see voiceKeep) these can be
    // gentler: what a drop adds is its drums and bass, not a jump in level.
    const dip=V && S ? .55 : 1;
    let trim=climbing ? dip*(u<16 ? -(u-11) : -4+4*(u-16)/15) : stage?.opening ? -2.5*(1-u/32) : 0;
    // The output chain holds a drop's peaks down and leaves a quiet passage
    // alone, which would bring the two closer. Quiet sections go in lower,
    // and the build makes up most of that on its way to the drop.
    if(master && !info.mixing) {
      trim-=info.section==='Break' ? 2.6*dip : build ? dip*(2.6-2.1*(u-16)/15) : stage?.opening ? 1.5 : 0;
    }
    // The space stage lowers kick and bass and raises the music, which a
    // breakdown is made of. Give the difference back to the drop.
    if(S && !info.mixing) trim-=info.section==='Break' ? breakTrim : build ? breakTrim*(1-(u-16)/15) : stage?.opening ? .8 : 0;
    // The form stage's energy curve: a little level follows it.
    // A limited mix has no room above the hook, so a stronger drop is made by
    // holding everything before it back. The drop itself stays at the top.
    if(stage?.energy!==undefined) trim+=stage.mixin || stage.opening ? 1.5*(stage.energy-.55) :
      Math.max(-4,.675-(1.5+8.5*power)*(1-stage.energy));
    // Eased in over the bar before the build, so that the build only climbs.
    // With the "signature" stage the music goes on through the change, so the
    // build starts just under the breakdown and not from silence.
    if(climbing) trim-=5*dip*power*Math.min(1,(u-11)/5)*(stage.full===undefined?1:.7-.45*stage.full);
    if(stage?.full!==undefined && build) trim+=4*stage.full*(1-(u-16)/15)-1.1*(u-16)/15;
    // A track that is coming in keeps the level of the blend and settles into
    // its own as its parts arrive.
    if(stage?.entry!==undefined) trim+=(-.375-trim)*(1-stage.entry);
    if(stage?.landing) trim+=1.4*power;
    liftTarget=10**(trim/20);
    exposedTarget=(build || info.section==='Break') && !info.mixing ? 1 : 0;
    if(vocoder) {
      if(info.notes?.length) vocoder.chord(info.notes);
      robotTarget=current.vocal!=='Studio' ? 1 : info.section==='Dub' ? .85 : info.section!=='Response' ? 0 :
        !V || ['Tech','Acid'].includes(current.profile) ? .85 : 0;
    }
    sweep=stage && build ? 1-Math.exp(-2*Math.PI*70*1.09**(u-16)/rate) : 0;
    if(liftTarget===1 || stage?.opening && !u) lift=liftTarget;
    if(!sweep) sweepL=sweepR=0;
    const hz=info.section==='Break' ? stage?.full!==undefined?3400*(stage.long?.975:.93)**u:3400*0.87**u :
      info.section==='Build' ? stage?.full!==undefined?1070*1.17**(u-16):420*1.25**(u-16) :
      stage?.entry!==undefined ? 700*2**(4.6*stage.entry) :
      stage?.opening ? 520*1.115**u : 0;
    colourTarget=hz?1-Math.exp(-2*Math.PI*hz/rate):1;
    nearTarget=stage?.entry!==undefined ? 10**(-.7*Math.max(0,1-stage.entry/.6)) : 1;
    if(stage?.entry===0) { colour=colourTarget;near=nearTarget; }
    throwTarget=info.section==='Dub'?1.8:info.section==='Break'?1.3:1;
    // A breakdown opens into the plate and its tail grows to almost four
    // seconds; the build pulls it back so the drop lands dry.
    breakTarget=info.section==='Break'?.4:info.section==='Dub'?.25:build?.4*(1-(u-16)/15):0;
    plateTarget=info.section==='Break'?.74:info.section==='Dub'?.62:.52;
    if(kept) heard=info;
    if(quiet) return;
    report(master ? {...info,tick,elapsed:frame/rate,latency:master.latency/rate,meters:Array.from(meters),...stats(),...master.reduction()} :
      {...info,tick,elapsed:frame/rate,meters:Array.from(meters),...stats()});
    meters.fill(0);
  }));

  const chunk=16384, maxChunks=Math.floor(256*1024*1024/(chunk*6));
  let pcm=null, offset=0, chunks=0, skip=0;
  function flush(done) {
    const data=pcm.subarray(0,offset);
    pcm=done?null:new Uint8Array(chunk*6);
    offset=0;
    report({pcm:data,done,limit:chunks===maxChunks});
  }
  function write(value) {
    const n=Math.round(value*8388608);
    pcm[offset++]=n;
    pcm[offset++]=n>>8;
    pcm[offset++]=n>>16;
  }
  // The commands that make the music, without the ones that belong to this
  // machine alone: its recorder and its own recordings.
  function keep(m) {
    const {take,sample,record,jam,...music}=m, names=Object.keys(music), before=kept.at(-1);
    if(!names.length || names.join()==='mask' && music.mask===mask && tick) return;
    // A fader on the move sends many commands between two steps.
    if(names.join()==='live' && before?.tick===tick && Object.keys(before.m).join()==='live') Object.assign(before.m.live,copy(music.live));
    else kept.push({tick,m:copy(music)});
  }
  // Playing together. The answers go out as {jam:...}.
  //   keep                    keep the log from here, the first step
  //   log                     answer {log:{config,entries}}: the set so far
  //   stamp {m,lead,...}      land m `lead` steps from now, and answer
  //                           {op:{n,tick,m,...}} for the others
  //   op {n,tick,m}           land m on that tick. {late} if it has passed
  //   join {entries}          begin silent, with the log of the set
  //   anchor {tick,at}        that tick sounds at `at`, in seconds from the
  //                           first frame. Catch up with it, then play and
  //                           answer {seated:{config,...}}
  //   shift                   seconds to move by, later when positive
  function together(m) {
    if(m.keep) kept??=[];
    if(m.join) {
      kept=copy(m.join.entries);
      due=m.join.entries.map((entry,n)=>({...entry,n}));
      seek={};
    }
    if(m.log) {
      const entries=[...kept].map((entry,i)=>[entry,i]).sort(([a,i],[b,j])=>a.tick-b.tick || i-j).map(([entry])=>entry);
      report({jam:{log:copy({config:asked,entries})}});
    }
    if(m.stamp) {
      const {lead,...op}=m.stamp;
      stamped=op.tick=Math.max(tick+Math.max(1,lead),stamped);
      op.n=++order;
      due.push(op);
      kept.push({tick:op.tick,m:copy(op.m)});
      report({jam:{op:copy(op)}});
    }
    if(m.op) {
      if(!seek && m.op.tick<tick) report({jam:{late:m.op.tick,tick}});
      else { due.push(m.op);kept?.push({tick:m.op.tick,m:copy(m.op.m)}); }
    }
    if(m.anchor && seek) Object.assign(seek,{tick:m.anchor.tick,at:m.anchor.at*rate});
    if(m.shift) {
      const by=m.shift*rate;
      if(Math.abs(by)<rate*.15) slew=by;
      else leap=by;
    }
  }
  function step() {
    while(due.length && due[0].tick<=tick) act(due.shift().m,true);
    score.playStep();
    if(outgoing) { outgoing.score.playStep(); if(--outgoing.left<=0) outgoing=null; }
    tick++;
  }
  // Take the steps of the set up to now without a sound, a slice at a time so
  // that the audio thread is never held up. True when it is level.
  function catchUp(n) {
    if(seek.at===undefined) return false;
    quiet=true;
    let left=64;
    for(;left && (tick<seek.tick || !seek.placed || next<frame+n);left--) {
      if(tick>=seek.tick && !seek.placed) { next=seek.at;seek.placed=true;continue; }
      step();
      if(seek.placed) next+=stepFrames;
    }
    quiet=false;
    if(!left) return false;
    seek=null;
    gains();mix.set(target);dial=filter;
    const now=score.state();
    report({jam:{seated:{config:now.pending||now.config,revision:now.pendingId??now.revision,hold:now.hold,mask,filter:Math.round(filter*100),dj:heard?.dj||null}}});
    return true;
  }
  function control(m) {
    if(m.jam) together(m.jam);
    if(kept) keep(m);
    act(m);
  }
  function act(m,onTime=false) {
    if('take' in m) bank.take=m.take;
    if(m.sample) {
      // Existing tails keep their original buffers. Switch on the next hit.
      bank.samples??={};
      bank.samples[m.sample.id]=m.sample.shot;
    }
    // A recording starts with the sample the score is playing now, so the
    // frames still inside the limiter's delay are not written.
    if(m.record && !pcm) { chunks=0; pcm=new Uint8Array(chunk*6); skip=master?master.latency:0; }
    if(m.record===false && pcm) flush(true);
    if(m.mask!==undefined) mask=m.mask;
    if(m.filter!==undefined) filter=m.filter/100;
    if(score.control(m)) {
      clear(true);singer.clear();room=0;
      fx.clear();plate.clear();
      hall?.clear();tank?.clear();far?.clear();
      breakSend=0; lowL=lowR=0;
      // A stamped command lands on a step, which is due where it was.
      if(!onTime) next=frame;
      cutL=master?beforeL:lastL; cutR=master?beforeR:lastR; cut=cutTime;
      duck=1; lastKick=-rate;
      volumeL=volumeR=0;
      chordL=chordR=0;
      near=nearTarget=colour=throwLevel=breath=breathTarget=spread=spreadTarget=lift=liftTarget=1;
      sweep=sweepL=sweepR=0;
      tension=tensionTarget=0;
      peakGain=1;
    }
    if(m.mask!==undefined || m.live?.mix) gains();
    // At startup there is no preceding sound to crossfade from. Fading out
    // muted channels here would print the first kick into isolated parts.
    if(frame===0) { mix.set(target); dial=filter; }
  }
  // The kick fader sets the sidechain level even for isolated exports.
  // The audible channel mask must not change the timing of the bass envelope.
  let peakGain=1, detector=current.mix.kick/100;
  const release=1-Math.exp(-1/(rate*0.044));
  let pole=0,wet=0,room=0;
  // Drum bus: 2:1 from -22 dBFS with a 6 dB knee, 20 ms attack and 100 ms
  // release. The detector holds the peak of every eight frames.
  const busUp=1-Math.exp(-8/(rate*.020)), busDown=1-Math.exp(-8/(rate*.100)), busEase=1-Math.exp(-1/(rate*.00025));
  // The space stage sends the kick in lower and asks more loudness of the
  // chain, so the clipper sits lower to keep taking the kick's peak itself.
  const crush=S?.82:1.15;
  let busPeak=0,busDrop=0,busGain=1,busTo=1,crushL=0,crushR=0,crushQL=1,crushQR=1;
  // Chords and lead open with a peak a millisecond or two long, the first
  // swing of every note at once, up to 10 dB above the level the output
  // limiter holds. Left to the limiter, each one ducks the whole mix for a
  // tenth of a second. With the space stage they are clipped here instead, on
  // their own bus: nothing changes below the knee, and above it the curve
  // bends towards a top just over the limiter's ceiling. While either of two
  // neighbouring samples is past the knee, the output is the curve's mean
  // between them, from its integral, which keeps the fold-back down and can
  // never pass the top. Below the knee samples pass untouched.
  const keyClip=!!master && S;
  let keyTop=1, keyKnee=1, keyRoom=1, keyL=0, keyR=0;
  const keyArea=x=>{
    const a=x<0?-x:x;
    if(a<=keyKnee) return .5*a*a;
    const d=a-keyKnee, z=d/keyRoom;
    return .5*keyKnee*keyKnee+keyKnee*d+keyRoom*keyRoom*(z+Math.log1p(Math.exp(-2*z))-Math.LN2);
  };
  // What to add to the sample x, given the one before it.
  const keyCut=(x,before)=>{
    const span=x-before;
    if(span>1e-7 || span<-1e-7) return (keyArea(x)-keyArea(before))/span-x;
    const a=x<0?-x:x;
    if(a<=keyKnee) return 0;
    const y=keyKnee+keyRoom*Math.tanh((a-keyKnee)/keyRoom);
    return (x<0?-y:y)-x;
  };
  // Fourth-order high-pass on the side channel at 120 Hz: two identical
  // Butterworth sections. Bass stays in the middle on every system.
  const sideCut=(()=>{
    const w=2*Math.PI*120/rate, c=Math.cos(w), a=Math.sin(w)/Math.SQRT2, d=1/(1+a);
    return [(1+c)/2*d,-(1+c)*d,-2*c*d,(1-a)*d];
  })();
  const sideState=new Float64Array(4);
  let beforeL=0,beforeR=0;
  const returnTime=1-Math.exp(-1/(rate*.115));
  // Run the samples between two score steps. The score, the beat report and
  // control messages only change state between segments, so every smoothed
  // value can live in a local here and be stored once at the end. Doubles in
  // closure variables are boxed again on each write, which cost about a
  // third of the mixer's time when this loop updated them per sample.
  function segment(left,right,from,to) {
    const wantEcho=current.echo/100, wantSpace=current.space/100, wantTone=current.tone/100;
    const wantPump=current.pump/100, wantWidth=current.width/100, kick=current.mix.kick/100;
    let e=echo, sp=space, tn=tone, pm=pump, wd=width, dl=dial, det=detector, dk=duck, rm=room;
    let col=colour, thr=throwLevel, cL=chordL, cR=chordR, tens=tension, br=breath, sprd=spread;
    let lf=lift, sL=sweepL, sR=sweepR;
    const sw=sweep;
    let vL=volumeL, vR=volumeR, pg=peakGain, po=pole, we=wet, f=frame;
    let bPk=busPeak, bDrop=busDrop, bG=busGain, bTo=busTo, kL=crushL, kR=crushR, qL=crushQL, qR=crushQR;
    let s1=sideState[0], s2=sideState[1], s3=sideState[2], s4=sideState[3];
    let lwL=lowL, lwR=lowR;
    let d1L=dipState[0], d2L=dipState[1], e1L=dipState[2], e2L=dipState[3], d1R=dipState[4], d2R=dipState[5], e1R=dipState[6], e2R=dipState[7];
    const [h0,h1,ha1,ha2]=sideCut;
    let pkL=keyL, pkR=keyR;
    if(keyClip) {
      // The top follows the output gain, so the clipped peak arrives about
      // 1 dB over the limiter's ceiling whatever the style's loudness.
      keyTop=1.12*.851/drive(current); keyKnee=.5*keyTop; keyRoom=keyTop-keyKnee;
    }
    const knee=keyKnee;
    const boxTo=clean?cleared(current,0):0, bodyTo=clean?cleared(current,1):0, C=clearState;
    for(let i=from;i<to;i++,f++) {
      e+=smooth*(wantEcho-e);
      sp+=smooth*(wantSpace-sp);
      tn+=smooth*(wantTone-tn);
      pm+=smooth*(wantPump-pm);
      wd+=smooth*(wantWidth-wd);
      dl+=smooth*(filter-dl);
      const age=(f-lastKick)/rate;
      const depth=Math.min(0.96,pm*1.32);
      const recovery=Math.min(1,age/(0.085+pm*0.167));
      const want=1-depth*(1-recovery*recovery*(3-2*recovery))*det;
      det+=smooth*(kick-det);
      dk+=(want-dk)*attack;
      run(tn);
      singer.run();
      mix[8]+=smooth*(target[8]-mix[8]);
      const voiceGain=mix[8]*(V?.82+.18*dk:.91+.09*dk);
      let voL=voice.left, voR=voice.right;
      if(vocoder) {
        robot+=smooth*(robotTarget-robot);
        if(robot>.001) {
          const spoken=vocoder.run(.5*(voL+voR));
          voL+=robot*(spoken-voL); voR+=robot*(spoken-voR);
        }
      }
      if(near!==nearTarget) near=Math.abs(nearTarget-near)<1e-4?nearTarget:near+drift*(nearTarget-near);
      if(near!==1) { voL*=near;voR*=near; }
      const vl=voL*voiceGain, vr=voR*voiceGain;
      meters[8]=Math.max(meters[8],Math.abs(vl),Math.abs(vr));
      // Open a pocket for the words, then let the riff answer. Muting the
      // voice restores the complete instrumental, including its dynamics.
      const spaceForVoice=voice.active?Math.min(1,mix[8]*1.35):0;
      rm+=(spaceForVoice-rm)*(spaceForVoice>rm?smooth:returnTime);
      const sung=(vl+vr)*.5;
      let l=vl,r=vr;
      for(let j=0;j<8;j++) {
        mix[j]+=smooth*(target[j]-mix[j]);
        const gain=S ? mix[j]*(j<4?1:j===4?dk:0.74+0.26*dk) : mix[j]*(j<4?1:j===4?dk:0.60+0.40*dk);
        const pocket=V?(j===6?1-.36*rm:j===5?1-.10*rm:j===7?1-.06*rm:1):j===6?1-.81*rm:j===5?1-.30*rm:j===7?1-.18*rm:1;
        L[j]*=gain*pocket;
        R[j]*=gain*pocket;
        l+=L[j]; r+=R[j];
        const peak=Math.max(Math.abs(L[j]),Math.abs(R[j]));
        if(peak>meters[j]) meters[j]=peak;
      }
      if(master) {
        const dL=L[1]+L[2]+L[3], dR=R[1]+R[2]+R[3];
        const top=Math.max(Math.abs(dL),Math.abs(dR));
        if(top>bPk) bPk=top;
        if((f&7)===0) {
          const over=20*Math.log10(bPk+1e-9)+22;
          const want=over>3 ? over*.5 : over>-3 ? (over+3)*(over+3)/24 : 0;
          bDrop+=(want>bDrop?busUp:busDown)*(want-bDrop);
          bTo=10**(-bDrop/20);
          bPk=0;
        }
        bG+=busEase*(bTo-bG);
        // Kick and drum bus share a soft clipper that takes about 1.5 dB off
        // the kick's peak. Only the removed part is anti-aliased.
        const inL=L[0]+dL*bG, inR=R[0]+dR*bG;
        let u=inL/crush, q=Math.sqrt(1+u*u);
        l+=crush*(u+(u+kL)*(1/(q+qL)-.5))-L[0]-dL; kL=u; qL=q;
        u=inR/crush; q=Math.sqrt(1+u*u);
        r+=crush*(u+(u+kR)*(1/(q+qR)-.5))-R[0]-dR; kR=u; qR=q;
      }
      col+=drift*(colourTarget-col);
      thr+=drift*(throwTarget-thr);
      if(chorus) {
        // Chords and pads share the chorus. Each side keeps most of its dry
        // signal and gains the swept copy, so the pair still sums in mono.
        chorus.run((L[5]+R[5])*.5+(L[7]+R[7])*.5);
        const bed=L[5]+L[7], bedR=R[5]+R[7];
        L[7]*=.84; R[7]*=.84;
        L[5]=.84*L[5]+.5*chorus.out[0]; R[5]=.84*R[5]+.5*chorus.out[1];
        l+=L[5]+L[7]-bed; r+=R[5]+R[7]-bedR;
      }
      let keysL=L[5]+L[6]+L[7], keysR=R[5]+R[6]+R[7];
      if(keyClip) {
        if(keysL>knee || keysL<-knee || pkL>knee || pkL<-knee) { const y=keyCut(keysL,pkL); pkL=keysL; keysL+=y; l+=y; }
        else pkL=keysL;
        if(keysR>knee || keysR<-knee || pkR>knee || pkR<-knee) { const y=keyCut(keysR,pkR); pkR=keysR; keysR+=y; r+=y; }
        else pkR=keysR;
      }
      cL+=col*(keysL-cL); cR+=col*(keysR-cR);
      l+=cL-keysL; r+=cR-keysR;
      if(sw) {
        sL+=sw*(cL-sL); sR+=sw*(cR-sR);
        l-=sL; r-=sR;
      }
      if(clean) {
        boxGain+=drift*(boxTo-boxGain); bodyGain+=drift*(bodyTo-bodyGain);
        const yL=boxy[0]*(cL-C[1])-boxy[1]*C[2]-boxy[2]*C[3], yR=boxy[0]*(cR-C[5])-boxy[1]*C[6]-boxy[2]*C[7];
        C[1]=C[0]; C[0]=cL; C[3]=C[2]; C[2]=yL; C[5]=C[4]; C[4]=cR; C[7]=C[6]; C[6]=yR;
        const low=(L[4]+R[4])*.5, y=body[0]*(low-C[9])-body[1]*C[10]-body[2]*C[11];
        C[9]=C[8]; C[8]=low; C[11]=C[10]; C[10]=y;
        l+=boxGain*yL+bodyGain*y; r+=boxGain*yR+bodyGain*y;
      }
      if(V) {
        // Under the voice the instruments give up 1 to 4 kHz, where the words
        // are, and keep most of their level everywhere else.
        const inL=cL, inR=cR;
        const bL=dip[0]*(inL-d2L)-dip[1]*e1L-dip[2]*e2L, bR=dip[0]*(inR-d2R)-dip[1]*e1R-dip[2]*e2R;
        d2L=d1L; d1L=inL; e2L=e1L; e1L=bL; d2R=d1R; d1R=inR; e2R=e1R; e1R=bR;
        l-=.64*rm*bL; r-=.64*rm*bR;
      }
      const lead=(L[6]+R[6])*0.5, chords=(L[5]+R[5])*0.5;
      if(S) {
        // Below 200 Hz the instruments duck as deep as the bass does.
        lwL+=split*(keysL-lwL); lwR+=split*(keysR-lwR);
        const deeper=1-dk/(0.74+0.26*dk);
        l-=lwL*deeper; r-=lwR*deeper;
        const send=lead*0.72+chords*0.57+0.34*(L[7]+R[7])+0.16*(L[1]+R[1])+0.13*(L[3]+R[3])+0.04*(L[2]+R[2]);
        const tails=fx.out[0]+fx.out[1];
        if((f&63)===0) {
          hall.decay(.6+1.1*sp);
          breakSend+=.02*(breakTarget-breakSend);
          plateDecay+=.02*(plateTarget-plateDecay);
        }
        fx.run(lead+chords*0.47+0.073*(L[3]+R[3]),0,e,sp,chords+(L[7]+R[7])*0.5+0.26*lead);
        far.run((thr-1)*(lead+chords*0.47)*(.35+e));
        hall.run(sp*(send+0.21*tails));
        plate.run(sung*voice.send*1.76,0,e,sp,sung*.67*voice.room);
        tank.run(sp*(sung*1.05*voice.room+breakSend*send)+.2*(plate.out[0]+plate.out[1]),plateDecay);
        // Every return steps back for the kick, about 3 to 5 dB.
        const under=.55+.45*dk, wetVoice=1-.32*rm;
        l+=fx.out[0]+plate.out[0]*wetVoice+under*(far.out[0]+.7*hall.out[0]+1.25*tank.out[0]*wetVoice);
        r+=fx.out[1]+plate.out[1]*wetVoice+under*(far.out[1]+.7*hall.out[1]+1.25*tank.out[1]*wetVoice);
      } else {
      fx.run(thr*(lead+chords*0.47)+0.073*(L[3]+R[3]),
        lead*0.72+chords*0.57+
        0.34*(L[7]+R[7])+0.16*(L[1]+R[1])+0.13*(L[3]+R[3])+0.04*(L[2]+R[2]),
        e,sp,chords+(L[7]+R[7])*0.5+0.26*lead);
      // Duck the vocal return under the next word. The dry centre stays
      // intact in mono while the short modulated reflections add width.
      plate.run(sung*voice.send*1.76,sung*.92*voice.room,e,sp,sung*.67*voice.room);
      const wetVoice=1-.32*rm;
      l+=fx.out[0]+plate.out[0]*wetVoice;
      r+=fx.out[1]+plate.out[1]*wetVoice;
      }
      // Narrow the build as the hits get faster. Pull the effects down
      // with the band for one beat so the first kick has a clean attack.
      tens+=drift*(tensionTarget-tens);
      br+=(fading?drift:smooth)*(breathTarget-br);
      sprd+=drift*(spreadTarget-sprd);
      lf+=drift*(liftTarget-lf);
      const level=br*lf;
      if(V) {
        // The singer does not go down with the band in a breakdown, nor stop
        // in the gap before a drop: there the voice and its echo are all
        // that is left.
        if((f&63)===0) {
          exposed+=.02*(exposedTarget-exposed);
          voiceKeep=level+exposed*(Math.max(level,lf**.3)-level);
        }
        const keep=voiceKeep/Math.max(.001,level)-1, wet=1-.32*rm;
        l+=keep*(vl+plate.out[0]*wet); r+=keep*(vr+plate.out[1]*wet);
      }
      const mid=(l+r)*.5*level;
      // With the space stage a narrow style keeps at least 0.6 of the side
      // signal, unless the Width control is turned most of the way down.
      let side=(l-r)*(S && wd<.6?Math.min(.6,wd*1.5):wd)*level*(1-.68*tens)*sprd;
      if(master) {
        let y=h0*side+s1;
        s1=h1*side-ha1*y+s2; s2=h0*side-ha2*y;
        side=h0*y+s3;
        s3=h1*y-ha1*side+s4; s4=h0*y-ha2*side;
      }
      l=mid+side; r=mid-side;

      // Bipolar DJ filter. Unity has an exact bypass. Fade the filter into
      // circuit near the detent to keep the centre free of phase or bass loss.
      if((f&15)===0) {
        const hz=dl<0?18000*0.009**(-dl):25*164**dl;
        po=1-Math.exp(-2*Math.PI*hz/rate);
        we=Math.min(1,Math.abs(dl)*10);
      }
      vL+=po*(l-vL);
      vR+=po*(r-vR);
      if(we) {
        l-=we*(dl<0?l-vL:vL);
        r-=we*(dl<0?r-vR:vR);
      }
      if(master) {
        // The restart crossfade happens before the limiter's delay.
        if(cut) {
          const a=cut--/cutTime;
          l+=a*(cutL-l); r+=a*(cutR-r);
        }
        left[i]=l; right[i]=r;
        continue;
      }
      // Catch tall transients with a shared envelope and a final soft knee.
      const peak=Math.max(Math.abs(l),Math.abs(r));
      const wanted=peak>0.87?0.87/peak:1;
      pg=Math.min(wanted,pg+(1-pg)*release);
      const x=peak*pg;
      const gain=x<=0.74 ? pg : (0.74+0.18*Math.tanh((x-0.74)/0.18))/peak;
      l*=gain; r*=gain;
      if(cut) {
        const a=cut--/cutTime;
        l+=a*(cutL-l); r+=a*(cutR-r);
      }
      left[i]=l; right[i]=r;
      if(pcm) {
        write(left[i]); write(right[i]);
        if(offset===pcm.length) flush(++chunks===maxChunks);
      }
    }
    echo=e; space=sp; tone=tn; pump=pm; width=wd; dial=dl; detector=det; duck=dk; room=rm;
    colour=col; throwLevel=thr; chordL=cL; chordR=cR; tension=tens; breath=br; spread=sprd;
    lift=lf; sweepL=sL; sweepR=sR; lowL=lwL; lowR=lwR;
    dipState[0]=d1L; dipState[1]=d2L; dipState[2]=e1L; dipState[3]=e2L; dipState[4]=d1R; dipState[5]=d2R; dipState[6]=e1R; dipState[7]=e2R;
    volumeL=vL; volumeR=vR; peakGain=pg; pole=po; wet=we; frame=f;
    if(!master || to<=from) return;
    busPeak=bPk; busDrop=bDrop; busGain=bG; busTo=bTo; crushL=kL; crushR=kR; crushQL=qL; crushQR=qR;
    sideState[0]=s1; sideState[1]=s2; sideState[2]=s3; sideState[3]=s4;
    keyL=pkL; keyR=pkR;
    beforeL=left[to-1]; beforeR=right[to-1];
    master.run(left,right,from,to,drive(current));
    for(let i=from;i<to && pcm;i++) {
      if(skip) { skip--; continue; }
      write(left[i]); write(right[i]);
      if(offset===pcm.length) flush(++chunks===maxChunks);
    }
  }
  function render(left,right) {
    const n=left.length;
    // A large move waits for the next block, between two steps.
    if(leap && !seek) {
      if(leap>0) next+=leap;
      else { seek={tick,at:next+leap};clear(false);singer.clear();mix.fill(0); }
      leap=slew=0;
    }
    if(seek && !catchUp(n)) { left.fill(0);right.fill(0);frame+=n;return; }
    for(let i=0;i<n;) {
      if(frame>=Math.round(next)) {
        step();
        // Moved by up to 0.4% of a step at a time, which nobody can hear.
        const by=slew && Math.max(-stepFrames*.004,Math.min(stepFrames*.004,slew));
        slew-=by;
        next+=stepFrames+by;
      }
      const until=Math.min(n,i+Math.max(1,Math.round(next)-frame));
      segment(left,right,i,until);
      i=until;
    }
    lastL=left[n-1];
    lastR=right[n-1];
  }
  return {render,control,stats,latency:master?master.latency:0};
}

// Houser as it plays, live and offline: the engine with the modes seated at
// its control panel.
function createHouser(rate, initial, report, bank) {
  return createEngine(rate,initial,report,bank,withModes);
}

function installProcessor() {
  class HouserProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      this.waiting=false;
      // opening: commands for the first step, such as Auto's plan. Sent as
      // a message they would arrive after the engine had begun to play.
      const {config,bank,opening}=options.processorOptions;
      this.engine=createHouser(sampleRate,config,data=>{
        if(data.pcm) return this.port.postMessage(data,[data.pcm.buffer]);
        if(data.jam) return this.port.postMessage(data);
        // Where the engine's first frame stands on the clock of the audio.
        data.origin=this.origin;
        if(this.waiting && !data.restored) return;
        this.waiting=true;
        this.port.postMessage(data);
      },bank);
      this.port.onmessage=event=>{
        if(event.data.ack) this.waiting=false;
        else this.engine.control(event.data);
      };
      if(opening) this.engine.control(opening);
    }
    process(inputs,outputs) {
      if(this.origin===undefined) {
        this.origin=currentTime;
        this.port.postMessage({jam:{origin:currentTime,latency:this.engine.latency/sampleRate}});
      }
      this.engine.render(outputs[0][0],outputs[0][1]);
      return true;
    }
  }
  registerProcessor('houser',HouserProcessor);
}
function processorSource() {
  return djSource()+[recordingMap,recordingSingers,recordingMarks,recordingPitch,studioSets,casting,castFit,studioChoices,wholeBank,studioPick,studioDraw,keySteps,freshSeed,studioSet,vocalKey,studioPlayer,voiceWords,hookBook,vocalRole,studioLine,vocalPlan,vocalData,vocalJourney,hookTail,vocalCuts,vocalAccents,recordScript,vocalScript,voiceControls,vocalTheme,vocalSong,polishVoice,voiceHarmony,voiceHarmonist,makeSinger,drumPattern,songDice,songPush,songTraits,songTaste,trackBeat,playedBeat,songLines,songFit,writeSong,writeDrop,writeOver,makeScore,autoMode,aiMode,withModes,makeVoices,makeSpace,makeRoom,makePlate,makeThrow,makeChorus,makeMaster,makeVocoder,createEngine,createHouser].map(fn=>fn.toString()).join('\n')+
    '\n('+installProcessor.toString()+')()';
}
// variants: also build the extra takes of hats, claps, shaker and congas that
// the groove rotates through. A caller that plays without the "groove" stage
// can pass false to save the build time; the shared sounds are the same.
function makeBank(rate,recordings=studioBank(),variants=true,acoustic=instrumentBank(rate)) { return {recordings,waves:makeWaves(),drums:makeDrums(rate,variants),acoustic}; }
function makeWave(parts, bytes, rate) {
  const header = new DataView(new ArrayBuffer(44));
  function tag(at, text) {
    for (let i=0; i<text.length; i++) header.setUint8(at+i, text.charCodeAt(i));
  }
  tag(0,'RIFF');
  header.setUint32(4,36+bytes,true);
  tag(8,'WAVEfmt ');
  header.setUint32(16,16,true);
  header.setUint16(20,1,true);
  header.setUint16(22,2,true);
  header.setUint32(24,rate,true);
  header.setUint32(28,rate*6,true);
  header.setUint16(32,6,true);
  header.setUint16(34,24,true);
  tag(36,'data');
  header.setUint32(40,bytes,true);
  return new Blob([header,...parts], {type:'audio/wav'});
}

// Bounce runs in a dedicated worker, independent of the real-time set. The
// recording path is shared so the waveform is quantized exactly once.
function renderFile({rate,bars,config,mask,filter,recordings,acoustic,samples,take,duration,dj,trackBars},progress=()=>{}) {
  if(duration!==undefined && !(duration>=5 && duration<=300)) throw new RangeError('Choose 5–300 seconds.');
  const total=Math.round(duration===undefined?bars*rate*240/config.bpm:duration*rate);
  const parts=[];
  const engine=createHouser(rate,config,packet=>{if(packet.pcm) parts.push(packet.pcm);},{...makeBank(rate,recordings,config.stages?.groove!==false,acoustic),samples,take});
  const L=new Float32Array(8192),R=new Float32Array(8192);
  // trackBars: how long the track is meant to run, when a person set one.
  // A set brings its own.
  const set=duration?dj:null;
  engine.control({mask,filter,record:true,dj:set,...(trackBars && !set && {trackBars})});
  let reported=-1;
  for(let start=0;start<total;start+=8192) {
    const n=Math.min(8192,total-start);
    engine.render(L.subarray(0,n),R.subarray(0,n));
    const pct=Math.floor((start+n)/total*100);
    if(pct!==reported) {reported=pct;progress(pct);}
  }
  // Play out what the limiter's delay still holds, so the file is `total` long.
  if(engine.latency) engine.render(L.subarray(0,engine.latency),R.subarray(0,engine.latency));
  engine.control({record:false});
  // A short edge taper suppresses the splice click when the last note rings.
  // Timed edits can end mid-beat. Ease out over the final two beats.
  const tail=Math.min(total,Math.round((duration?120/config.bpm:0.012)*rate));
  let offset=total;
  for(let k=parts.length-1;k>=0 && total-offset<tail;k--) {
    const data=parts[k];offset-=data.length/6;
    for(let i=Math.max(0,total-tail-offset);i<data.length/6;i++) {
      const t=(total-offset-i-1)/tail;
      const amount=duration?t*t*(3-2*t):t;
      for(const c of [0,3]) {
        const j=i*6+c;
        const v=(data[j]|data[j+1]<<8|data[j+2]<<16)<<8>>8;
        const a=Math.round(v*amount);
        data[j]=a;data[j+1]=a>>8;data[j+2]=a>>16;
      }
    }
  }
  return makeWave(parts,total*6,rate);
}
