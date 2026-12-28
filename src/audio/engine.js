'use strict';

function make_space(rate,plate=false,bare=false) {
  // a dark, tempo-locked cross-feedback delay feeds four damped room reflections through two all-pass diffusers. keep the low end out of both.
  const size=Math.ceil(rate*0.5), left=new Float32Array(size),right=new Float32Array(size);
  const times=[0.00583,0.00941,0.02969,0.03713,0.04397,0.05309];
  const lines=times.map(t=>new Float32Array(Math.floor(rate*t)|1));
  const index=new Int32Array(6), damp=new Float64Array(4);
  let cursor=0, distance=0, old=0;
  // a double held in a closure variable is boxed again on every write.
  // keep the per-sample filter and oscillator state in one typed array instead: delay crossfade, two taps, three one-pole filters, the stereo rotation (sine, cosine) and the high-pass on the keys. run() works on locals.
  const state=Float64Array.of(1,0,0,0,0,0,0,1,0);
  const lp=1-Math.exp(-2*Math.PI*(plate?5900:4200)/rate);
  // separate the dry syllable from the vocal reflections. the longer, brighter decay blooms in the rests without washing out the drum bus.
  const pre=plate?new Float32Array(Math.round(rate*.031)):null;
  let predelay=0;
  const hp=1-Math.exp(-2*Math.PI*248/rate);

  function time(steps) {
    const value=Math.round(steps*3);

    if (distance===value) {
      return;
    }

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
  // add a moving stereo image to the harmonic bed.
  // two interpolated early reflections are subtracted from each other, then sent to opposite sides.
  // they cancel on mono playback.
  // no kick or bass enters the delay line.
  const early=new Float32Array(Math.ceil(rate*0.026));
  const rotation=2*Math.PI*0.347/rate, c=Math.cos(rotation), s=Math.sin(rotation);
  let head=0;

  function reflection(seconds) {
    let position=head-rate*seconds;

    if (position<0) {
      position+=early.length;
    }

    const k=position|0;
    return early[k]+(position-k)*(early[k+1===early.length?0:k+1]-early[k]);
  }

  function run(delay,reverb,echo,space,keys) {
    let blend=state[0],tap_l=state[1],tap_r=state[2],mid=state[3],lo=state[4],dull=state[5];
    let sin=state[6],cos=state[7],fundamental=state[8];
    const t=(cursor+size-distance)%size;
    let l=left[t],r=right[t];

    if (blend<1) {
      const i=(cursor+size-old)%size;
      l=l*blend+left[i]*(1-blend);
      r=r*blend+right[i]*(1-blend);
      blend+=20/rate;
    }

    tap_l+=(l-tap_l)*lp;
    tap_r+=(r-tap_r)*lp;
    mid+=(delay-mid)*hp;
    left[cursor]=(delay-mid)*echo*0.82+tap_r*(0.28+echo*0.37);
    right[cursor]=tap_l*(0.44+echo*0.41);

    if (++cursor>=size) {
      cursor=0;
    }

    if (bare) {
      // the "space" stage has its own reverbs. only the delay and the early reflections remain here.
      fundamental+=hp*(keys-fundamental);
      early[head]=keys-fundamental;
      const side=0.23*(reflection(0.012+0.0017*sin)-reflection(0.020+0.0013*cos));

      if (++head===early.length) {
        head=0;
      }

      const next_sin=sin*c+cos*s;
      cos=cos*c-sin*s;
      sin=next_sin;
      out[0]=tap_l+side;
      out[1]=tap_r-side;
      state[0]=blend;
      state[1]=tap_l;
      state[2]=tap_r;
      state[3]=mid;
      state[6]=sin;
      state[7]=cos;
      state[8]=fundamental;
      return;
    }

    if (plate) {
      const dry=reverb;
      reverb=pre[predelay];
      pre[predelay]=dry;

      if (++predelay===pre.length) {
        predelay=0;
      }
    }

    lo+=(reverb-lo)*hp;
    dull+=lp*(reverb-lo-dull);
    const input=diffuse(1,diffuse(0,space*(dull+0.21*(tap_l+tap_r))));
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

    if (++head===early.length) {
      head=0;
    }

    const next_sin=sin*c+cos*s;
    cos=cos*c-sin*s;
    sin=next_sin;
    out[0]=tap_l+0.48*(damp[0]+damp[1]-damp[2])+side;
    out[1]=tap_r+0.48*(damp[3]+damp[2]-damp[1])-side;
    state[0]=blend;
    state[1]=tap_l;
    state[2]=tap_r;
    state[3]=mid;
    state[4]=lo;
    state[5]=dull;
    state[6]=sin;
    state[7]=cos;
    state[8]=fundamental;
  }

  function clear() {
    left.fill(0);
    right.fill(0);
    for(const line of lines) line.fill(0);
    damp.fill(0);
    early.fill(0);
    pre?.fill(0);
    state.fill(0,1,6);
    state[8]=0;
  }

  return {run,out,time,clear};
}

// with the same seed, all music decisions, sample playback and effect changes happen at the same sample regardless of how a host partitions its callbacks.
// the output chain of the "master" stage: a glue compressor, the gain that sets a style's loudness, a soft clipper and a look-ahead limiter.
// it works in place on a run of samples and keeps its state in one typed array, so the loop touches only locals.
// the audio leaves `latency` frames late.
// stage 5 ("space"): the room.
// eight delay lines feed each other through a Hadamard matrix, so the echo density builds fast and no single line rings.
// left and right are read from different lines, which leaves the two sides unrelated.
// the input loses its bass and its extreme top before it enters.
function make_room(rate) {
  const lines=[29.7,37.1,41.1,43.7,47.9,53.3,59.3,61.7].map(ms=>new Float32Array(Math.round(rate*ms/1000)|1));
  const spread=[4.7,7.3,11.3].map(ms=>new Float32Array(Math.round(rate*ms/1000)|1));
  const at=new Int32Array(11), damp=new Float64Array(8), gain=new Float64Array(8), state=new Float64Array(2);
  const wait=new Float32Array(Math.round(rate*.014)|1);
  let hold=0, seconds=0;
  const low=1-Math.exp(-2*Math.PI*260/rate), top=1-Math.exp(-2*Math.PI*6200/rate);
  const dull=1-Math.exp(-2*Math.PI*4800/rate);
  const out=[0,0];

  // time for the tail to fall 60 dB.
  function decay(time) {
    if (time===seconds) {
      return;
    }

    seconds=time;
    for(let i=0;i<8;i++) gain[i]=10**(-3*lines[i].length/(rate*time));
  }

  decay(1.2);

  function run(x) {
    state[0]+=low*(x-state[0]);
    state[1]+=top*(x-state[0]-state[1]);
    let input=wait[hold];
    wait[hold]=state[1];

    if (++hold===wait.length) {
      hold=0;
    }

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
    let t=a+b;
    b=a-b;
    a=t;
    t=c+d;
    d=c-d;
    c=t;
    t=e+f;
    f=e-f;
    e=t;
    t=g+h;
    h=g-h;
    g=t;
    t=a+c;
    c=a-c;
    a=t;
    t=b+d;
    d=b-d;
    b=t;
    t=e+g;
    g=e-g;
    e=t;
    t=f+h;
    h=f-h;
    f=t;
    t=a+e;
    e=a-e;
    a=t;
    t=b+f;
    f=b-f;
    b=t;
    t=c+g;
    g=c-g;
    c=t;
    t=d+h;
    h=d-h;
    d=t;
    const k=.35355339;
    lines[0][at[0]]=input+gain[0]*k*a;
    lines[1][at[1]]=-input+gain[1]*k*b;
    lines[2][at[2]]=input+gain[2]*k*c;
    lines[3][at[3]]=-input+gain[3]*k*d;
    lines[4][at[4]]=input+gain[4]*k*e;
    lines[5][at[5]]=-input+gain[5]*k*f;
    lines[6][at[6]]=input+gain[6]*k*g;
    lines[7][at[7]]=-input+gain[7]*k*h;

    for(let i=0;i<8;i++) {
      if (++at[i]===lines[i].length) {
        at[i]=0;
      }
    }
  }

  function clear() {
    for(const line of lines) line.fill(0);
    for(const line of spread) line.fill(0);
    wait.fill(0);
    damp.fill(0);
    state.fill(0);
  }

  return {run,out,decay,clear};
}

// the plate for vocals and breakdowns, after Dattorro's 1997 figure-of-eight tank: four input diffusers, then two halves that feed each other, each a diffuser, a long delay, a damping filter, a second diffuser and a second delay.
// the published tap positions give two unrelated outputs.
// the amount fed back sets the length: 0.5 is under two seconds, 0.72 is almost four.
function make_plate(rate) {
  const scale=rate/29761, size=n=>Math.max(2,Math.round(n*scale));
  const sizes=[142,107,379,277,672,4453,1800,3720,908,4217,2656,3163].map(size);
  const lines=sizes.map(n=>new Float32Array(n)), at=new Int32Array(12);
  const state=new Float64Array(6);
  const wait=new Float32Array(Math.round(rate*.024)|1);
  let hold=0;
  const low=1-Math.exp(-2*Math.PI*300/rate), top=1-Math.exp(-2*Math.PI*7500/rate);
  const dull=1-Math.exp(-2*Math.PI*5200/rate);
  const out=[0,0];

  const tap=(k,n)=>{
    let j=at[k]-size(n);

    if (j<0) {
      j+=sizes[k];
    }

    return lines[k][j];
  };

  // all-pass on line k. returns its output and advances the line.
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

    if (++hold===wait.length) {
      hold=0;
    }

    input=pass(3,pass(2,pass(1,pass(0,input,.75),.75),.625),.625);
    // read the taps before the lines move on.
    out[0]=.6*(tap(9,266)+tap(9,2974)-tap(10,1913)+tap(11,1996)-tap(5,1990)-tap(6,187)-tap(7,1066));
    out[1]=.6*(tap(5,353)+tap(5,3627)-tap(6,1228)+tap(7,2673)-tap(9,2111)-tap(10,335)-tap(11,121));
    const from_right=lines[11][at[11]], from_left=lines[7][at[7]];
    let y=put(5,pass(4,input+decay*from_right,-.7));
    y=state[2]+=dull*(y-state[2]);
    put(7,pass(6,y*decay,.5));
    y=put(9,pass(8,input+decay*from_left,-.7));
    y=state[3]+=dull*(y-state[3]);
    put(11,pass(10,y*decay,.5));
  }

  function clear() {
    for(const line of lines) line.fill(0);
    wait.fill(0);
    state.fill(0);
  }

  return {run,out,clear};
}

// a second delay for throws: a quarter-note ping-pong that only hears what is thrown at it, and loses top with every repeat.
function make_throw(rate) {
  const size=Math.ceil(rate*1.2), left=new Float32Array(size), right=new Float32Array(size);
  const state=new Float64Array(4);
  let cursor=0, distance=0;
  const low=1-Math.exp(-2*Math.PI*380/rate), top=1-Math.exp(-2*Math.PI*3300/rate);
  const out=[0,0];

  function time(steps) {
    const value=Math.min(size-1,Math.round(steps*4));

    if (value===distance) {
      return;
    }

    distance=value;
    left.fill(0);
    right.fill(0);
  }

  function run(x) {
    const j=cursor-distance<0?cursor-distance+size:cursor-distance;
    state[0]+=low*(x-state[0]);
    const l=state[1]+=top*(left[j]-state[1]), r=state[2]+=top*(right[j]-state[2]);
    left[cursor]=x-state[0]+.5*r;
    right[cursor]=.62*l;

    if (++cursor===size) {
      cursor=0;
    }

    out[0]=l;
    out[1]=r;
  }

  function clear() { left.fill(0); right.fill(0); state.fill(0); }
  return {run,out,time,clear};
}

// the "sound" stage's chorus for chords and pads, after the Juno's: one short delay per side swept by a slow triangle, the two sides in opposite directions, with the top rolled off as a bucket-brigade line would.
function make_chorus(rate) {
  const size=1<<Math.ceil(Math.log2(rate*.012)), wrap=size-1, line=new Float32Array(size);
  const state=Float64Array.of(0,0,0,.25);
  const step=.513/rate, centre=rate*.0035, swing=rate*.00185, lp=1-Math.exp(-2*Math.PI*8500/rate);
  let head=0;
  const out=[0,0];

  function run(x) {
    let phase=state[3]+step;

    if (phase>=1) {
      phase-=1;
    }

    state[3]=phase;
    const sweep=4*Math.abs(phase-.5)-1;
    line[head]=x;
    let at=head-centre-swing*sweep+size, k=at|0, frac=at-k;
    let tap=line[k&wrap]+frac*(line[(k+1)&wrap]-line[k&wrap]);
    out[0]=state[0]+=lp*(tap-state[0]);
    at=head-centre+swing*sweep+size;
    k=at|0;
    frac=at-k;
    tap=line[k&wrap]+frac*(line[(k+1)&wrap]-line[k&wrap]);
    out[1]=state[1]+=lp*(tap-state[1]);
    head=(head+1)&wrap;
  }

  return {run,out};
}

function make_master(rate,hard=false) {
  const ahead=Math.round(rate*.003), latency=ahead+6, hold=Math.round(rate*.010), reach=latency+hold;
  let size=1;
  while(size<reach+2) size<<=1;
  const slots=size-1, values=new Float64Array(size), stamps=new Float64Array(size);
  const delay_l=new Float64Array(latency), delay_r=new Float64Array(latency), box=new Float64Array(ahead).fill(1);
  const coef=(ms,steps=1)=>1-Math.exp(-steps/(rate*ms/1000));
  const level=coef(10), fast_up=coef(30,8), fast_down=coef(100,8), slow_up=coef(300,8), slow_down=coef(1000,8);
  const ease=coef(.25), recover=coef(80), settle=coef(40);
  // thresholds are fixed.
  // the mix arrives at about the same level in every style, and a louder fader should push the chain harder, as on a desk.
  // the knee clipper leaves flat tops, which peak a little higher between samples than the detector below estimates, so its ceiling sits 0.2 dB lower to keep the true peak under -1 dBTP.
  const threshold=-12.5, knee=6, bend=2.5, ceiling=10**(-(hard?1.4:1.2)/20);
  // true-peak detector: the three points between two samples, each from a 12-tap windowed sinc.
  // it only runs when a sample is within 3 dB of the ceiling, which is where a peak between samples can cross it.
  const taps=new Float64Array(36), near=.7*ceiling;

  for(let phase=1;phase<4;phase++) {
    for(let k=0;k<12;k++) {
      const x=k-5-phase/4, window=.5+.5*Math.cos(Math.PI*x/6.5);
      taps[(phase-1)*12+k]=Math.sin(Math.PI*x)/(Math.PI*x)*window;
    }
  }

  const past_l=new Float64Array(16), past_r=new Float64Array(16);
  // with the space stage the clipper has a knee instead.
  // below 3 dB under the ceiling nothing changes; above, the curve bends towards a top 3 dB over it.
  // peaks of a millisecond or two, which is what chords, claps and the kick's click are, lose their tops here, and the limiter after it is left with at most about 3 dB.
  // without this it took up to 8 dB off the whole mix for a tenth of a second at a time.
  // while either of two neighbouring samples is past the knee the output is the curve's mean between them, which keeps the fold-back down and cannot pass the top.
  const knee_at=.7*ceiling, room=1.41*ceiling-knee_at;

  const area=x=>{
    const a=x<0?-x:x;

    if (a<=knee_at) {
      return .5*a*a;
    }

    const d=a-knee_at, z=d/room;
    return .5*knee_at*knee_at+knee_at*d+room*room*(z+Math.log1p(Math.exp(-2*z))-Math.LN2);
  };

  const clip=(x,before)=>{
    const span=x-before;

    if (span>1e-7 || span<-1e-7) {
      return (area(x)-area(before))/span;
    }

    const a=x<0?-x:x;

    if (a<=knee_at) {
      return x;
    }

    const y=knee_at+room*Math.tanh((a-knee_at)/room);
    return x<0?-y:y;
  };

  // n, head, tail, sum of box, limiter gain, mean square, fast, slow, glue gain and its target, drive, then per channel the clipper's last input and its root.
  const state=Float64Array.of(0,0,0,ahead,1,0,0,0,1,1,1, 0,1, 0,1);
  let deepest=1, squeezed=0, counted=0;

  function run(left,right,from,to,drive) {
    let n=state[0], head=state[1], tail=state[2], sum=state[3], g=state[4], square=state[5];
    let fast=state[6], slow=state[7], glue=state[8], glue_to=state[9], push=state[10];
    let au=state[11], aq=state[12], bu=state[13], bq=state[14];
    let low=deepest;

    for(let i=from;i<to;i++,n++) {
      let l=left[i], r=right[i];
      // glue: 2:1 on the 10 ms level of the louder channel, 30 ms attack, and two releases so that a long loud passage lets go more slowly.
      const top=Math.max(Math.abs(l),Math.abs(r));
      square+=level*(top*top-square);

      if ((n&7)===0) {
        const over=10*Math.log10(square+1e-12)-threshold;
        const want=2*over>knee ? over*.5 : 2*over>-knee ? .5*(over+knee/2)**2/(2*knee) : 0;
        fast+=(want>fast?fast_up:fast_down)*(want-fast);
        slow+=(want>slow?slow_up:slow_down)*(want-slow);
        const down=Math.max(fast,slow);
        glue_to=10**(-down/20);
        squeezed+=down;
        counted++;
      }

      glue+=ease*(glue_to-glue);
      push+=settle*(drive-push);

      // soft clip, x/sqrt(1+x*x). only the part the curve removes is anti-aliased, so quiet material passes through sample for sample.
      if (hard) {
        let u=l*glue*push;
        l=u<=knee_at && u>=-knee_at && au<=knee_at && au>=-knee_at ? u : clip(u,au);
        au=u;
        u=r*glue*push;
        r=u<=knee_at && u>=-knee_at && bu<=knee_at && bu>=-knee_at ? u : clip(u,bu);
        bu=u;

      } else {
        let u=l*glue*push/bend, q=Math.sqrt(1+u*u);
        l=bend*(u+(u+au)*(1/(q+aq)-.5));
        au=u;
        aq=q;
        u=r*glue*push/bend;
        q=Math.sqrt(1+u*u);
        r=bend*(u+(u+bu)*(1/(q+bq)-.5));
        bu=u;
        bq=q;
      }

      // limiter. past_l[(n-k)&15] is the sample k frames back. the points estimated lie between the samples five and six frames back.
      const now=n&15;
      past_l[now]=l;
      past_r[now]=r;
      let peak=Math.max(Math.abs(l),Math.abs(r));

      for(let side=0;side<2;side++) {
        const past=side?past_r:past_l;

        if (Math.abs(past[(n-5)&15])<near && Math.abs(past[(n-6)&15])<near) {
          continue;
        }

        for(let phase=0;phase<36;phase+=12) {
          let y=0;
          for(let k=0;k<12;k++) y+=taps[phase+k]*past[(n-k)&15];

          if (y<0) {
            y=-y;
          }

          if (y>peak) {
            peak=y;
          }
        }
      }

      const need=peak>ceiling?ceiling/peak:1;
      // lowest gain needed over the look-ahead and the hold, by a queue that only ever keeps candidates for a future minimum.
      while(tail!==head && values[(tail-1)&slots]>=need) tail--;
      values[tail&slots]=need;
      stamps[tail&slots]=n;
      tail++;

      if (stamps[head&slots]<=n-reach) {
        head++;
      }

      const floor=values[head&slots], at=n%ahead;
      sum+=floor-box[at];
      box[at]=floor;
      const smooth=Math.min(1,sum/ahead);
      g=smooth<g?smooth:g+recover*(smooth-g);

      if (g<low) {
        low=g;
      }

      const slot=n%latency;
      left[i]=delay_l[slot]*g;
      right[i]=delay_r[slot]*g;
      delay_l[slot]=l;
      delay_r[slot]=r;
    }

    state[0]=n;
    state[1]=head;
    state[2]=tail;
    state[3]=sum;
    state[4]=g;
    state[5]=square;
    state[6]=fast;
    state[7]=slow;
    state[8]=glue;
    state[9]=glue_to;
    state[10]=push;
    state[11]=au;
    state[12]=aq;
    state[13]=bu;
    state[14]=bq;
    deepest=low;
  }

  // deepest limiting and mean glue reduction in dB since the last call.
  function reduction() {
    const out={limiter:20*Math.log10(1/deepest),glue:counted?squeezed/counted:0};
    deepest=1;
    squeezed=counted=0;
    return out;
  }

  return {run,latency,reduction,start(drive) { state[10]=drive; }};
}

// the "vocoder" stage.
// the voice is split into 16 bands from 160 Hz to 7.5 kHz, and the level in each sets the level of the same band of a chord of saw waves, so the chord speaks the words.
// above 5 kHz the voice's own consonants are let through, or the words blur.
function make_vocoder(rate,waves) {
  const bands=16, coef=new Float64Array(bands*3), state=new Float64Array(bands*9);

  for(let k=0;k<bands;k++) {
    const hz=160*(7500/160)**(k/(bands-1)), w=2*Math.PI*Math.min(hz,rate*.45)/rate, alpha=Math.sin(w)/(2*5.5), norm=1/(1+alpha);
    coef[3*k]=alpha*norm;
    coef[3*k+1]=-2*Math.cos(w)*norm;
    coef[3*k+2]=(1-alpha)*norm;
  }

  const up=1-Math.exp(-1/(rate*.004)), down=1-Math.exp(-1/(rate*.03)), air=1-Math.exp(-2*Math.PI*Math.min(5000,rate*.4)/rate);
  const tables=waves.saw, phase=new Float64Array(8), step=new Float64Array(8), data=Array(8).fill(tables[0].data);
  let voices=0, low=0;

  // the chord, brought into the octave and a half where words stay clear, each note as two saws eight cents apart.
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
      // band-pass the voice, follow its level, band-pass the chord.
      const b=coef[c], a1=coef[c+1], a2=coef[c+2];
      const m=b*(x-state[s+1])-a1*state[s+2]-a2*state[s+3];
      state[s+1]=state[s];
      state[s]=x;
      state[s+3]=state[s+2];
      state[s+2]=m;
      const level=m<0?-m:m;
      state[s+8]+=(level>state[s+8]?up:down)*(level-state[s+8]);
      const y=b*(carrier-state[s+5])-a1*state[s+6]-a2*state[s+7];
      state[s+5]=state[s+4];
      state[s+4]=carrier;
      state[s+7]=state[s+6];
      state[s+6]=y;
      out+=y*state[s+8];
    }

    low+=air*(x-low);
    return 2.1*out+.7*(x-low);
  }

  return {run,chord};
}

// the engine turns the control panel's music into sound. `host` may seat modes at the panel (modes.js). the engine itself knows none.
function create_engine(rate, initial, report, bank, host=panel=>panel) {
  // time on the score, for engines that play one set together (jam.js).
  // `tick` counts the sixteenths played since the engine began.
  // a command can be given the tick it lands on, and engines that began with the same config and were given the same commands on the same ticks play the same notes.
  // `kept` is the log of those commands, when one is asked for, and `due` the stamped ones still to come.
  // `seek` is set while the engine catches up with a set that is already playing, `slew` is how many frames it still has to move to stand level with the others, and `quiet` is on while steps are taken without a sound.
  let tick=0, kept=null, due=[], order=0, stamped=0, seek=null, slew=0, leap=0, quiet=false, heard=null;
  const asked=initial, copy=value=>JSON.parse(JSON.stringify(value)); // a worklet has no structuredClone
  initial=vocal_key(initial);
  const names=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
  const singer=make_singer(rate,bank,initial.stages?.vocals!==false), voice=singer.out;
  const {run,hit,clear,bus_l:L,bus_r:R,stats}=make_voices(rate,bank,initial.stages?.sound!==false,initial.stages?.acoustic!==false);
  // stage 5 of fable_plan.md.
  // with the switch on, the room and the vocal reverb are replaced by make_room and make_plate, returns duck under the kick, throws go to a second delay, the duck on the instruments is deep in the bass and light above it, and the channels are rebalanced.
  const S=initial.stages?.space!==false;
  // stage 7: band-pass centred on 2 kHz, two octaves wide, for the dip the instruments make under the voice.
  const V=initial.stages?.vocals!==false;

  const dip=(()=>{
    const w=2*Math.PI*2000/rate, a=Math.sin(w)/(2*.67), norm=1/(1+a);
    return [a*norm,-2*Math.cos(w)*norm,(1-a)*norm];
  })();

  const dip_state=new Float64Array(8);
  // the "clear" stage: two band-passes whose output is added to or taken from the keys and the bass, so a change of style can glide.
  const clean=S && initial.stages?.clear!==false;
  const bandpass=(hz,q)=>{ const w=2*Math.PI*hz/rate, a=Math.sin(w)/(2*q), norm=1/(1+a); return [a*norm,-2*Math.cos(w)*norm,(1-a)*norm]; };
  const boxy=bandpass(310,.75), body=bandpass(105,.8), clear_state=new Float64Array(12);
  const cleared=(config,k)=>10**((clearing[config.base]?.[k]||0)/20)-1;
  let box_gain=cleared(initial,0), body_gain=cleared(initial,1);
  const fx=make_space(rate,false,S), plate=make_space(rate,true,S);
  const hall=S?make_room(rate):null, tank=S?make_plate(rate):null, far=S?make_throw(rate):null;
  // channel trims in dB: kick, clap, hats, perc, bass, chords, lead, pad.
  // one row for every style, so that the same fader means the same thing in all of them.
  // what sets a style apart is its mixer (presets.js).
  const balance=[-2.5,2,2,6,-3,-1.5,3,3];
  let break_trim=2.4, break_send=0, break_target=0, plate_decay=.5, plate_target=.5, low_l=0, low_r=0;
  const split=1-Math.exp(-2*Math.PI*200/rate);
  // stage 2 of fable_plan.md.
  // with the switch on, clap, hats and percussion pass a bus compressor, the kick joins them in a soft clipper, the side channel loses its bass, and make_master replaces the peak catcher.
  const master=initial.stages?.master!==false?make_master(rate,initial.stages?.space!==false):null;
  const chorus=initial.stages?.sound!==false?make_chorus(rate):null;
  const drive=config=>10**((config.drive??loudness[config.base]?.[1]??0)/20);
  master?.start(drive(initial));
  let current=initial, step_frames, next=0, frame=0, last_kick=-rate, duck=1;
  const mix=new Float64Array(9), target=new Float64Array(9);
  let mask=511, filter=0, dial=0, volume_l=0,volume_r=0;
  let echo=initial.echo/100,space=initial.space/100,tone=initial.tone/100,pump=initial.pump/100;
  let width=initial.width/100;
  const smooth=1-Math.exp(-1/(rate*0.009)), attack=1-Math.exp(-1/(rate*0.0016));
  const cut_time=Math.round(rate*0.0025);
  let cut=0,cut_l=0,cut_r=0,last_l=0,last_r=0;
  const meters=new Float32Array(9);

  function gains() {
    for(let k=0;k<9;k++) target[k]=(mask & (1<<k))?(current.mix[names[k]]??0)/100:0;

    if (S) {
      // under the output chain the whole balance sits 1.5 dB higher, so the glue compressor meets the level it was set for.
      for(let k=0;k<8;k++) target[k]*=10**((balance[k]+(master?1.5:0))/20);
      // a breakdown is made of the channels that were raised.
      break_trim=V?1.6:3.6;
    }
  }

  let tempo;

  function clock_tempo(bpm) {
    if (tempo===bpm) {
      return;
    }

    tempo=bpm;
    step_frames=rate*15/bpm;

    if (initial.loop_bars) {
      const steps=initial.loop_bars*16;
      step_frames=Math.round(step_frames*steps)/steps;
    }

    fx.time(step_frames);
    plate.time(step_frames);
    far?.time(step_frames);
  }

  // the form stage's Auto DJ blend: the track that is ending plays on for 16 bars under the new one.
  // its lead, pad and voice stop at once, its chords fade over the first eight bars, its kick and bass stop when the new track's enter at bar nine, and its other drums fade over the last eight.
  let outgoing=null, catching=false;
  // with the "flow" stage its bass fades before the new one takes over.
  const Z=['flow','signature','song','harmony','form','drop'].every(name=>initial.stages?.[name]!==false);
  // the "vocoder" stage: the answering lines of a recorded vocal, and all of a synthesised one, are spoken by the bar's chord.
  const vocoder=initial.stages?.vocoder!==false?make_vocoder(rate,bank.waves):null;
  let robot=0, robot_target=0;
  // the "patches" stage: which new sound stands in for an old one, by style.
  const P=initial.stages?.patches!==false;
  const repatch=(name,bus,profile)=>bus===4 ?(name==='Organ' ? 'M1' : name==='Sub' && profile==='Tech' ? 'Reese' :name==='Rubber' && profile==='Tech' || name==='Pick' && profile==='Piano' ? 'FM' : name) :bus===5 || bus===6 ? (name==='Tines' ? 'Rhodes' : name==='Saw' || name==='Stab' && profile==='Tech' ? 'Unison' : name) : name;

  function leave(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false) {
    if (catching || quiet || bus>5 || initial.audition) {
      return;
    }

    const k=(256-outgoing.left)/16;

    if (k>=8 && (bus===0 || bus>=4)) {
      return;
    }

    if (bus===0) {
      last_kick=frame;
    }

    if (P) {
      name=repatch(name,bus,outgoing.profile);
    }

    hit(name,bus,level*(bus===5 ? .8*(1-k/8) : bus===4 ? (Z?1-.09*Math.max(0,k-4):k<6?1:1-.2*(k-6)) : k<8 ? 1 : 1-(k-8)/8),pan,note,gate,lag,accent,slide,step_frames);
  }

  function apply(config,fresh,old) {
    if (fresh && !old) {
      clear(false);
    }

    if (fresh) {
      outgoing=null;
    }

    if (old) {
      const past=make_score(old.start.config,leave,()=>{},()=>{},old);
      catching=true;
      for(let i=0;i<old.step;i++) past.play_step();
      catching=false;
      outgoing={score:past,left:256,profile:old.start.config.profile};
    }

    if (fresh || config.vocal==='Off' || current.vocal!==config.vocal || current.session_id!==config.session_id) {
      singer.clear(true);
    }

    current=config;
    clock_tempo(config.bpm);
    gains();
  }

  apply(initial,false);
  mix.set(target);

  function instrument(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take) {
    if (quiet) {
      return;
    }

    if (bus===8) {
      return singer.hit(name,level,note,gate,lag,accent,step_frames,current,take);
    }

    if (bus===0) {
      last_kick=frame;
    }

    if (initial.audition) {
      return; // voice-only preview retains the sidechain clock.
    }

    // in a blend the new track's drums come up over its first eight bars.
    if (outgoing && bus<4 && outgoing.left>128) {
      level*=.5+.5*(256-outgoing.left)/128;
    }

    if (P) {
      name=repatch(name,bus,current.profile);
    }

    hit(name,bus,level,pan,note,gate,lag,accent,slide,step_frames);
  }

  let colour=1, colour_target=1, throw_level=1, throw_target=1, chord_l=0, chord_r=0;
  const drift=1-Math.exp(-1/(rate*0.087));
  let fading=false;
  let breath=1,breath_target=1,tension=0,tension_target=0,spread=1,spread_target=1;
  // the "drop" stage: the level of the build, and a high-pass on the keys that climbs under it. sweep is that filter's coefficient, 0 when out.
  let voice_keep=1, exposed=0, exposed_target=0;
  // near: the level of the singer of a track that is being mixed in.
  let near=1, near_target=1;
  let lift=1,lift_target=1,sweep=0,sweep_l=0,sweep_r=0;

  const score=host(make_score(initial,instrument,apply,info=>{
    // leave transients alone on the drum bus.
    // darken the music through a breakdown, restore its upper partials into the drop, and let sparse stabs ring into the spaces left by the missing lead during a dub.
    const u=(info.bar-1)*4+info.beat;
    // glide tempo on beat boundaries through the outgoing percussion. the last beat already runs at the incoming tempo, including the delay.
    clock_tempo(info.bpm);
    const build=info.section==='Build' && !info.mixing;
    tension_target=build?Math.max(0,(u-16)/15):0;
    // with the "drop" stage on, the score reports a longer gap before some drops, an opening phrase whose keys start dark, and peaks that have earned a slightly wider image than the sections before them.
    const stage=info.stage;
    // how strong the drops are set, 0 to 1. only the "drop" stage reports it.
    const power=stage?.power??0;
    // with the "flow" stage the echoes of the build fade in that beat.
    fading=!!stage?.flow;
    breath_target=build && (u===31 || stage?.gap===8 && u>=30) ? (stage?.flow?.2*(1-.7*power):.082*(1-.75*power)) : 1;

    if (info.section==='Drop' && !u) {
      breath=1;
      tension=0;
      colour=1;
    }

    spread_target=stage?.wide ? 1.12 : 1;
    // the last bar of the break eases down 4 dB and the build climbs back from there, so each bar arrives louder than the last without the build outweighing the drop it leads to.
    // the drop returns at once.
    // a set's opening phrase is ridden up 2.5 dB the way a DJ brings a record in.
    const climbing=stage && !info.mixing && (build || info.section==='Break' && u>=12 && !stage.long);
    // with the singer mixed beside the band (see voice_keep) these can be gentler: what a drop adds is its drums and bass, not a jump in level.
    const dip=V && S ? .55 : 1;
    let trim=climbing ? dip*(u<16 ? -(u-11) : -4+4*(u-16)/15) : stage?.opening ? -2.5*(1-u/32) : 0;

    // the output chain holds a drop's peaks down and leaves a quiet passage alone, which would bring the two closer.
    // quiet sections go in lower, and the build makes up most of that on its way to the drop.
    if (master && !info.mixing) {
      trim-=info.section==='Break' ? 2.6*dip : build ? dip*(2.6-2.1*(u-16)/15) : stage?.opening ? 1.5 : 0;
    }

    // the space stage lowers kick and bass and raises the music, which a breakdown is made of. give the difference back to the drop.
    if (S && !info.mixing) {
      trim-=info.section==='Break' ? break_trim : build ? break_trim*(1-(u-16)/15) : stage?.opening ? .8 : 0;
    }

    // the form stage's energy curve: a little level follows it.
    // a limited mix has no room above the hook, so a stronger drop is made by holding everything before it back.
    // the drop itself stays at the top.
    if (stage?.energy!==undefined) {
      trim+=stage.mixin || stage.opening ? 1.5*(stage.energy-.55) :Math.max(-4,.675-(1.5+8.5*power)*(1-stage.energy));
    }

    // eased in over the bar before the build, so that the build only climbs.
    // with the "signature" stage the music goes on through the change, so the build starts just under the breakdown and not from silence.
    if (climbing) {
      trim-=5*dip*power*Math.min(1,(u-11)/5)*(stage.full===undefined?1:.7-.45*stage.full);
    }

    if (stage?.full!==undefined && build) {
      trim+=4*stage.full*(1-(u-16)/15)-1.1*(u-16)/15;
    }

    // a track that is coming in keeps the level of the blend and settles into its own as its parts arrive.
    if (stage?.entry!==undefined) {
      trim+=(-.375-trim)*(1-stage.entry);
    }

    if (stage?.landing) {
      trim+=1.4*power;
    }

    lift_target=10**(trim/20);
    exposed_target=(build || info.section==='Break') && !info.mixing ? 1 : 0;

    if (vocoder) {
      if (info.notes?.length) {
        vocoder.chord(info.notes);
      }

      robot_target=current.vocal!=='Studio' ? 1 : info.section==='Dub' ? .85 : info.section!=='Response' ? 0 :!V || ['Tech','Acid','Bass'].includes(current.profile) ? .85 : 0;
    }

    sweep=stage && build ? 1-Math.exp(-2*Math.PI*70*1.09**(u-16)/rate) : 0;

    if (lift_target===1 || stage?.opening && !u) {
      lift=lift_target;
    }

    if (!sweep) {
      sweep_l=sweep_r=0;
    }

    const hz=info.section==='Break' ? stage?.full!==undefined?3400*(stage.long?.975:.93)**u:3400*0.87**u :info.section==='Build' ? stage?.full!==undefined?1070*1.17**(u-16):420*1.25**(u-16) :stage?.entry!==undefined ? 700*2**(4.6*stage.entry) :stage?.opening ? 520*1.115**u :stage?.filter!==undefined ? 340*2**(5.2*stage.filter) : 0;
    colour_target=hz?1-Math.exp(-2*Math.PI*hz/rate):1;
    near_target=stage?.entry!==undefined ? 10**(-.7*Math.max(0,1-stage.entry/.6)) : 1;

    if (stage?.entry===0) {
      colour=colour_target;
      near=near_target;
    }

    throw_target=info.section==='Dub'?1.8:info.section==='Break'?1.3:1;
    // a breakdown opens into the plate and its tail grows to almost four seconds; the build pulls it back so the drop lands dry.
    break_target=info.section==='Break'?.4:info.section==='Dub'?.25:build?.4*(1-(u-16)/15):0;
    plate_target=info.section==='Break'?.74:info.section==='Dub'?.62:.52;

    if (kept) {
      heard=info;
    }

    if (quiet) {
      return;
    }

    report(master ? {...info,tick,elapsed:frame/rate,latency:master.latency/rate,meters:Array.from(meters),...stats(),...master.reduction()} :{...info,tick,elapsed:frame/rate,meters:Array.from(meters),...stats()});
    meters.fill(0);
  }));

  const chunk=16384, max_chunks=Math.floor(256*1024*1024/(chunk*6));
  let pcm=null, offset=0, chunks=0, skip=0;

  function flush(done) {
    const data=pcm.subarray(0,offset);
    pcm=done?null:new Uint8Array(chunk*6);
    offset=0;
    report({pcm:data,done,limit:chunks===max_chunks});
  }

  function write(value) {
    const n=Math.round(value*8388608);
    pcm[offset++]=n;
    pcm[offset++]=n>>8;
    pcm[offset++]=n>>16;
  }

  // the commands that make the music, without the ones that belong to this machine alone: its recorder and its own recordings.
  function keep(m) {
    const {take,sample,record,jam,...music}=m, names=Object.keys(music), before=kept.at(-1);

    if (!names.length || names.join()==='mask' && music.mask===mask && tick) {
      return;
    }

    // a fader on the move sends many commands between two steps.
    if (names.join()==='live' && before?.tick===tick && Object.keys(before.m).join()==='live') {
      Object.assign(before.m.live,copy(music.live));

    } else {
      kept.push({tick,m:copy(music)});
    }
  }

  // playing together. the answers go out as {jam:...}.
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
    if (m.keep) {
      kept??=[];
    }

    if (m.join) {
      kept=copy(m.join.entries);
      due=m.join.entries.map((entry,n)=>({...entry,n}));
      seek={};
    }

    if (m.log) {
      const entries=[...kept].map((entry,i)=>[entry,i]).sort(([a,i],[b,j])=>a.tick-b.tick || i-j).map(([entry])=>entry);
      report({jam:{log:copy({config:asked,entries})}});
    }

    if (m.stamp) {
      const {lead,...op}=m.stamp;
      stamped=op.tick=Math.max(tick+Math.max(1,lead),stamped);
      op.n=++order;
      due.push(op);
      kept.push({tick:op.tick,m:copy(op.m)});
      report({jam:{op:copy(op)}});
    }

    if (m.op) {
      if (!seek && m.op.tick<tick) {
        report({jam:{late:m.op.tick,tick}});

      } else {
        due.push(m.op);
        kept?.push({tick:m.op.tick,m:copy(m.op.m)});
      }
    }

    if (m.anchor && seek) {
      Object.assign(seek,{tick:m.anchor.tick,at:m.anchor.at*rate});
    }

    if (m.shift) {
      const by=m.shift*rate;

      if (Math.abs(by)<rate*.15) {
        slew=by;

      } else {
        leap=by;
      }
    }
  }

  function step() {
    while(due.length && due[0].tick<=tick) act(due.shift().m,true);
    score.play_step();

    if (outgoing) {
      outgoing.score.play_step();

      if (--outgoing.left<=0) {
        outgoing=null;
      }
    }

    tick++;
  }

  // take the steps of the set up to now without a sound, a slice at a time so that the audio thread is never held up. true when it is level.
  function catch_up(n) {
    if (seek.at===undefined) {
      return false;
    }

    quiet=true;
    let left=64;

    for(;left && (tick<seek.tick || !seek.placed || next<frame+n);left--) {
      if (tick>=seek.tick && !seek.placed) {
        next=seek.at;
        seek.placed=true;
        continue;
      }

      step();

      if (seek.placed) {
        next+=step_frames;
      }
    }

    quiet=false;

    if (!left) {
      return false;
    }

    seek=null;
    gains();
    mix.set(target);
    dial=filter;
    const now=score.state();
    report({jam:{seated:{config:now.pending||now.config,revision:now.pending_id??now.revision,hold:now.hold,mask,filter:Math.round(filter*100),dj:heard?.dj||null}}});
    return true;
  }

  function control(m) {
    // voices that came after the music had begun. they are this machine's own business, so a jam does not hear of them.
    if (m.recordings) {
      Object.assign(bank.recordings,m.recordings);
      return;
    }

    if (m.jam) {
      together(m.jam);
    }

    if (kept) {
      keep(m);
    }

    act(m);
  }

  function act(m,on_time=false) {
    if ('take' in m) {
      bank.take=m.take;
    }

    if (m.sample) {
      // existing tails keep their original buffers. switch on the next hit.
      bank.samples??={};
      bank.samples[m.sample.id]=m.sample.shot;
    }

    // a recording starts with the sample the score is playing now, so the frames still inside the limiter's delay are not written.
    if (m.record && !pcm) {
      chunks=0;
      pcm=new Uint8Array(chunk*6);
      skip=master?master.latency:0;
    }

    if (m.record===false && pcm) {
      flush(true);
    }

    if (m.mask!==undefined) {
      mask=m.mask;
    }

    if (m.filter!==undefined) {
      filter=m.filter/100;
    }

    if (score.control(m)) {
      clear(true);
      singer.clear();
      room=0;
      fx.clear();
      plate.clear();
      hall?.clear();
      tank?.clear();
      far?.clear();
      break_send=0;
      low_l=low_r=0;

      // a stamped command lands on a step, which is due where it was.
      if (!on_time) {
        next=frame;
      }

      cut_l=master?before_l:last_l;
      cut_r=master?before_r:last_r;
      cut=cut_time;
      duck=1;
      last_kick=-rate;
      volume_l=volume_r=0;
      chord_l=chord_r=0;
      near=near_target=colour=throw_level=breath=breath_target=spread=spread_target=lift=lift_target=1;
      sweep=sweep_l=sweep_r=0;
      tension=tension_target=0;
      peak_gain=1;
    }

    if (m.mask!==undefined || m.live?.mix) {
      gains();
    }

    // at startup there is no preceding sound to crossfade from. fading out muted channels here would print the first kick into isolated parts.
    if (frame===0) {
      mix.set(target);
      dial=filter;
    }
  }

  // the kick fader sets the sidechain level even for isolated exports. the audible channel mask must not change the timing of the bass envelope.
  let peak_gain=1, detector=current.mix.kick/100;
  const release=1-Math.exp(-1/(rate*0.044));
  let pole=0,wet=0,room=0;
  // drum bus: 2:1 from -22 dBFS with a 6 dB knee, 20 ms attack and 100 ms release. the detector holds the peak of every eight frames.
  const bus_up=1-Math.exp(-8/(rate*.020)), bus_down=1-Math.exp(-8/(rate*.100)), bus_ease=1-Math.exp(-1/(rate*.00025));
  // the space stage sends the kick in lower and asks more loudness of the chain, so the clipper sits lower to keep taking the kick's peak itself.
  const crush=S?.82:1.15;
  let bus_peak=0,bus_drop=0,bus_gain=1,bus_to=1,crush_l=0,crush_r=0,crush_ql=1,crush_qr=1;
  // chords and lead open with a peak a millisecond or two long, the first swing of every note at once, up to 10 dB above the level the output limiter holds.
  // left to the limiter, each one ducks the whole mix for a tenth of a second.
  // with the space stage they are clipped here instead, on their own bus: nothing changes below the knee, and above it the curve bends towards a top just over the limiter's ceiling.
  // while either of two neighbouring samples is past the knee, the output is the curve's mean between them, from its integral, which keeps the fold-back down and can never pass the top.
  // below the knee samples pass untouched.
  const key_clip=!!master && S;
  let key_top=1, key_knee=1, key_room=1, key_l=0, key_r=0;

  const key_area=x=>{
    const a=x<0?-x:x;

    if (a<=key_knee) {
      return .5*a*a;
    }

    const d=a-key_knee, z=d/key_room;
    return .5*key_knee*key_knee+key_knee*d+key_room*key_room*(z+Math.log1p(Math.exp(-2*z))-Math.LN2);
  };

  // what to add to the sample x, given the one before it.
  const key_cut=(x,before)=>{
    const span=x-before;

    if (span>1e-7 || span<-1e-7) {
      return (key_area(x)-key_area(before))/span-x;
    }

    const a=x<0?-x:x;

    if (a<=key_knee) {
      return 0;
    }

    const y=key_knee+key_room*Math.tanh((a-key_knee)/key_room);
    return (x<0?-y:y)-x;
  };

  // fourth-order high-pass on the side channel at 120 Hz: two identical Butterworth sections. bass stays in the middle on every system.
  const side_cut=(()=>{
    const w=2*Math.PI*120/rate, c=Math.cos(w), a=Math.sin(w)/Math.SQRT2, d=1/(1+a);
    return [(1+c)/2*d,-(1+c)*d,-2*c*d,(1-a)*d];
  })();

  const side_state=new Float64Array(4);
  let before_l=0,before_r=0;
  const return_time=1-Math.exp(-1/(rate*.115));

  // run the samples between two score steps.
  // the score, the beat report and control messages only change state between segments, so every smoothed value can live in a local here and be stored once at the end.
  // doubles in closure variables are boxed again on each write, which cost about a third of the mixer's time when this loop updated them per sample.
  function segment(left,right,from,to) {
    const want_echo=current.echo/100, want_space=current.space/100, want_tone=current.tone/100;
    const want_pump=current.pump/100, want_width=current.width/100, kick=current.mix.kick/100;
    let e=echo, sp=space, tn=tone, pm=pump, wd=width, dl=dial, det=detector, dk=duck, rm=room;
    let col=colour, thr=throw_level, c_l=chord_l, cR=chord_r, tens=tension, br=breath, sprd=spread;
    let lf=lift, s_l=sweep_l, s_r=sweep_r;
    const sw=sweep;
    let v_l=volume_l, v_r=volume_r, pg=peak_gain, po=pole, we=wet, f=frame;
    let b_pk=bus_peak, b_drop=bus_drop, b_g=bus_gain, b_to=bus_to, k_l=crush_l, k_r=crush_r, q_l=crush_ql, q_r=crush_qr;
    let s1=side_state[0], s2=side_state[1], s3=side_state[2], s4=side_state[3];
    let lw_l=low_l, lw_r=low_r;
    let d1_l=dip_state[0], d2_l=dip_state[1], e1_l=dip_state[2], e2_l=dip_state[3], d1_r=dip_state[4], d2_r=dip_state[5], e1_r=dip_state[6], e2_r=dip_state[7];
    const [h0,h1,ha1,ha2]=side_cut;
    let pk_l=key_l, pk_r=key_r;

    if (key_clip) {
      // the top follows the output gain, so the clipped peak arrives about 1 dB over the limiter's ceiling whatever the style's loudness.
      key_top=1.12*.851/drive(current);
      key_knee=.5*key_top;
      key_room=key_top-key_knee;
    }

    const knee=key_knee;
    const box_to=clean?cleared(current,0):0, body_to=clean?cleared(current,1):0, C=clear_state;

    for(let i=from;i<to;i++,f++) {
      e+=smooth*(want_echo-e);
      sp+=smooth*(want_space-sp);
      tn+=smooth*(want_tone-tn);
      pm+=smooth*(want_pump-pm);
      wd+=smooth*(want_width-wd);
      dl+=smooth*(filter-dl);
      const age=(f-last_kick)/rate;
      const depth=Math.min(0.96,pm*1.32);
      const recovery=Math.min(1,age/(0.085+pm*0.167));
      const want=1-depth*(1-recovery*recovery*(3-2*recovery))*det;
      det+=smooth*(kick-det);
      dk+=(want-dk)*attack;
      run(tn);
      singer.run();
      mix[8]+=smooth*(target[8]-mix[8]);
      const voice_gain=mix[8]*(V?.82+.18*dk:.91+.09*dk);
      let vo_l=voice.left, vo_r=voice.right;

      if (vocoder) {
        robot+=smooth*(robot_target-robot);

        if (robot>.001) {
          const spoken=vocoder.run(.5*(vo_l+vo_r));
          vo_l+=robot*(spoken-vo_l);
          vo_r+=robot*(spoken-vo_r);
        }
      }

      if (near!==near_target) {
        near=Math.abs(near_target-near)<1e-4?near_target:near+drift*(near_target-near);
      }

      if (near!==1) {
        vo_l*=near;
        vo_r*=near;
      }

      const vl=vo_l*voice_gain, vr=vo_r*voice_gain;
      meters[8]=Math.max(meters[8],Math.abs(vl),Math.abs(vr));
      // open a pocket for the words, then let the riff answer. muting the voice restores the complete instrumental, including its dynamics.
      const space_for_voice=voice.active?Math.min(1,mix[8]*1.35):0;
      rm+=(space_for_voice-rm)*(space_for_voice>rm?smooth:return_time);
      const sung=(vl+vr)*.5;
      let l=vl,r=vr;

      for(let j=0;j<8;j++) {
        mix[j]+=smooth*(target[j]-mix[j]);
        const gain=S ? mix[j]*(j<4?1:j===4?dk:0.74+0.26*dk) : mix[j]*(j<4?1:j===4?dk:0.60+0.40*dk);
        const pocket=V?(j===6?1-.36*rm:j===5?1-.10*rm:j===7?1-.06*rm:1):j===6?1-.81*rm:j===5?1-.30*rm:j===7?1-.18*rm:1;
        L[j]*=gain*pocket;
        R[j]*=gain*pocket;
        l+=L[j];
        r+=R[j];
        const peak=Math.max(Math.abs(L[j]),Math.abs(R[j]));

        if (peak>meters[j]) {
          meters[j]=peak;
        }
      }

      if (master) {
        const d_l=L[1]+L[2]+L[3], d_r=R[1]+R[2]+R[3];
        const top=Math.max(Math.abs(d_l),Math.abs(d_r));

        if (top>b_pk) {
          b_pk=top;
        }

        if ((f&7)===0) {
          const over=20*Math.log10(b_pk+1e-9)+22;
          const want=over>3 ? over*.5 : over>-3 ? (over+3)*(over+3)/24 : 0;
          b_drop+=(want>b_drop?bus_up:bus_down)*(want-b_drop);
          b_to=10**(-b_drop/20);
          b_pk=0;
        }

        b_g+=bus_ease*(b_to-b_g);
        // kick and drum bus share a soft clipper that takes about 1.5 dB off the kick's peak. only the removed part is anti-aliased.
        const in_l=L[0]+d_l*b_g, in_r=R[0]+d_r*b_g;
        let u=in_l/crush, q=Math.sqrt(1+u*u);
        l+=crush*(u+(u+k_l)*(1/(q+q_l)-.5))-L[0]-d_l;
        k_l=u;
        q_l=q;
        u=in_r/crush;
        q=Math.sqrt(1+u*u);
        r+=crush*(u+(u+k_r)*(1/(q+q_r)-.5))-R[0]-d_r;
        k_r=u;
        q_r=q;
      }

      col+=drift*(colour_target-col);
      thr+=drift*(throw_target-thr);

      if (chorus) {
        // chords and pads share the chorus. each side keeps most of its dry signal and gains the swept copy, so the pair still sums in mono.
        chorus.run((L[5]+R[5])*.5+(L[7]+R[7])*.5);
        const bed=L[5]+L[7], bed_r=R[5]+R[7];
        L[7]*=.84;
        R[7]*=.84;
        L[5]=.84*L[5]+.5*chorus.out[0];
        R[5]=.84*R[5]+.5*chorus.out[1];
        l+=L[5]+L[7]-bed;
        r+=R[5]+R[7]-bed_r;
      }

      let keys_l=L[5]+L[6]+L[7], keys_r=R[5]+R[6]+R[7];

      if (key_clip) {
        if (keys_l>knee || keys_l<-knee || pk_l>knee || pk_l<-knee) {
          const y=key_cut(keys_l,pk_l);
          pk_l=keys_l;
          keys_l+=y;
          l+=y;

        } else {
          pk_l=keys_l;
        }

        if (keys_r>knee || keys_r<-knee || pk_r>knee || pk_r<-knee) {
          const y=key_cut(keys_r,pk_r);
          pk_r=keys_r;
          keys_r+=y;
          r+=y;

        } else {
          pk_r=keys_r;
        }
      }

      c_l+=col*(keys_l-c_l);
      cR+=col*(keys_r-cR);
      l+=c_l-keys_l;
      r+=cR-keys_r;

      if (sw) {
        s_l+=sw*(c_l-s_l);
        s_r+=sw*(cR-s_r);
        l-=s_l;
        r-=s_r;
      }

      if (clean) {
        box_gain+=drift*(box_to-box_gain);
        body_gain+=drift*(body_to-body_gain);
        const y_l=boxy[0]*(c_l-C[1])-boxy[1]*C[2]-boxy[2]*C[3], y_r=boxy[0]*(cR-C[5])-boxy[1]*C[6]-boxy[2]*C[7];
        C[1]=C[0];
        C[0]=c_l;
        C[3]=C[2];
        C[2]=y_l;
        C[5]=C[4];
        C[4]=cR;
        C[7]=C[6];
        C[6]=y_r;
        const low=(L[4]+R[4])*.5, y=body[0]*(low-C[9])-body[1]*C[10]-body[2]*C[11];
        C[9]=C[8];
        C[8]=low;
        C[11]=C[10];
        C[10]=y;
        l+=box_gain*y_l+body_gain*y;
        r+=box_gain*y_r+body_gain*y;
      }

      if (V) {
        // under the voice the instruments give up 1 to 4 kHz, where the words are, and keep most of their level everywhere else.
        const in_l=c_l, in_r=cR;
        const b_l=dip[0]*(in_l-d2_l)-dip[1]*e1_l-dip[2]*e2_l, b_r=dip[0]*(in_r-d2_r)-dip[1]*e1_r-dip[2]*e2_r;
        d2_l=d1_l;
        d1_l=in_l;
        e2_l=e1_l;
        e1_l=b_l;
        d2_r=d1_r;
        d1_r=in_r;
        e2_r=e1_r;
        e1_r=b_r;
        l-=.64*rm*b_l;
        r-=.64*rm*b_r;
      }

      const lead=(L[6]+R[6])*0.5, chords=(L[5]+R[5])*0.5;

      if (S) {
        // below 200 Hz the instruments duck as deep as the bass does.
        lw_l+=split*(keys_l-lw_l);
        lw_r+=split*(keys_r-lw_r);
        const deeper=1-dk/(0.74+0.26*dk);
        l-=lw_l*deeper;
        r-=lw_r*deeper;
        const send=lead*0.72+chords*0.57+0.34*(L[7]+R[7])+0.16*(L[1]+R[1])+0.13*(L[3]+R[3])+0.04*(L[2]+R[2]);
        const tails=fx.out[0]+fx.out[1];

        if ((f&63)===0) {
          hall.decay(.6+1.1*sp);
          break_send+=.02*(break_target-break_send);
          plate_decay+=.02*(plate_target-plate_decay);
        }

        fx.run(lead+chords*0.47+0.073*(L[3]+R[3]),0,e,sp,chords+(L[7]+R[7])*0.5+0.26*lead);
        far.run((thr-1)*(lead+chords*0.47)*(.35+e));
        hall.run(sp*(send+0.21*tails));
        plate.run(sung*voice.send*1.76,0,e,sp,sung*.67*voice.room);
        tank.run(sp*(sung*1.05*voice.room+break_send*send)+.2*(plate.out[0]+plate.out[1]),plate_decay);
        // every return steps back for the kick, about 3 to 5 dB.
        const under=.55+.45*dk, wet_voice=1-.32*rm;
        l+=fx.out[0]+plate.out[0]*wet_voice+under*(far.out[0]+.7*hall.out[0]+1.25*tank.out[0]*wet_voice);
        r+=fx.out[1]+plate.out[1]*wet_voice+under*(far.out[1]+.7*hall.out[1]+1.25*tank.out[1]*wet_voice);

      } else {
        fx.run(thr*(lead+chords*0.47)+0.073*(L[3]+R[3]),lead*0.72+chords*0.57+0.34*(L[7]+R[7])+0.16*(L[1]+R[1])+0.13*(L[3]+R[3])+0.04*(L[2]+R[2]),e,sp,chords+(L[7]+R[7])*0.5+0.26*lead);
        // duck the vocal return under the next word. the dry centre stays intact in mono while the short modulated reflections add width.
        plate.run(sung*voice.send*1.76,sung*.92*voice.room,e,sp,sung*.67*voice.room);
        const wet_voice=1-.32*rm;
        l+=fx.out[0]+plate.out[0]*wet_voice;
        r+=fx.out[1]+plate.out[1]*wet_voice;
      }

      // narrow the build as the hits get faster. pull the effects down with the band for one beat so the first kick has a clean attack.
      tens+=drift*(tension_target-tens);
      br+=(fading?drift:smooth)*(breath_target-br);
      sprd+=drift*(spread_target-sprd);
      lf+=drift*(lift_target-lf);
      const level=br*lf;

      if (V) {
        // the singer does not go down with the band in a breakdown, nor stop in the gap before a drop: there the voice and its echo are all that is left.
        if ((f&63)===0) {
          exposed+=.02*(exposed_target-exposed);
          voice_keep=level+exposed*(Math.max(level,lf**.3)-level);
        }

        const keep=voice_keep/Math.max(.001,level)-1, wet=1-.32*rm;
        l+=keep*(vl+plate.out[0]*wet);
        r+=keep*(vr+plate.out[1]*wet);
      }

      const mid=(l+r)*.5*level;
      // with the space stage a narrow style keeps at least 0.6 of the side signal, unless the Width control is turned most of the way down.
      let side=(l-r)*(S && wd<.6?Math.min(.6,wd*1.5):wd)*level*(1-.68*tens)*sprd;

      if (master) {
        let y=h0*side+s1;
        s1=h1*side-ha1*y+s2;
        s2=h0*side-ha2*y;
        side=h0*y+s3;
        s3=h1*y-ha1*side+s4;
        s4=h0*y-ha2*side;
      }

      l=mid+side;
      r=mid-side;

      // bipolar DJ filter. unity has an exact bypass. fade the filter into circuit near the detent to keep the centre free of phase or bass loss.
      if ((f&15)===0) {
        const hz=dl<0?18000*0.009**(-dl):25*164**dl;
        po=1-Math.exp(-2*Math.PI*hz/rate);
        we=Math.min(1,Math.abs(dl)*10);
      }

      v_l+=po*(l-v_l);
      v_r+=po*(r-v_r);

      if (we) {
        l-=we*(dl<0?l-v_l:v_l);
        r-=we*(dl<0?r-v_r:v_r);
      }

      if (master) {
        // the restart crossfade happens before the limiter's delay.
        if (cut) {
          const a=cut--/cut_time;
          l+=a*(cut_l-l);
          r+=a*(cut_r-r);
        }

        left[i]=l;
        right[i]=r;
        continue;
      }

      // catch tall transients with a shared envelope and a final soft knee.
      const peak=Math.max(Math.abs(l),Math.abs(r));
      const wanted=peak>0.87?0.87/peak:1;
      pg=Math.min(wanted,pg+(1-pg)*release);
      const x=peak*pg;
      const gain=x<=0.74 ? pg : (0.74+0.18*Math.tanh((x-0.74)/0.18))/peak;
      l*=gain;
      r*=gain;

      if (cut) {
        const a=cut--/cut_time;
        l+=a*(cut_l-l);
        r+=a*(cut_r-r);
      }

      left[i]=l;
      right[i]=r;

      if (pcm) {
        write(left[i]);
        write(right[i]);

        if (offset===pcm.length) {
          flush(++chunks===max_chunks);
        }
      }
    }

    echo=e;
    space=sp;
    tone=tn;
    pump=pm;
    width=wd;
    dial=dl;
    detector=det;
    duck=dk;
    room=rm;
    colour=col;
    throw_level=thr;
    chord_l=c_l;
    chord_r=cR;
    tension=tens;
    breath=br;
    spread=sprd;
    lift=lf;
    sweep_l=s_l;
    sweep_r=s_r;
    low_l=lw_l;
    low_r=lw_r;
    dip_state[0]=d1_l;
    dip_state[1]=d2_l;
    dip_state[2]=e1_l;
    dip_state[3]=e2_l;
    dip_state[4]=d1_r;
    dip_state[5]=d2_r;
    dip_state[6]=e1_r;
    dip_state[7]=e2_r;
    volume_l=v_l;
    volume_r=v_r;
    peak_gain=pg;
    pole=po;
    wet=we;
    frame=f;

    if (!master || to<=from) {
      return;
    }

    bus_peak=b_pk;
    bus_drop=b_drop;
    bus_gain=b_g;
    bus_to=b_to;
    crush_l=k_l;
    crush_r=k_r;
    crush_ql=q_l;
    crush_qr=q_r;
    side_state[0]=s1;
    side_state[1]=s2;
    side_state[2]=s3;
    side_state[3]=s4;
    key_l=pk_l;
    key_r=pk_r;
    before_l=left[to-1];
    before_r=right[to-1];
    master.run(left,right,from,to,drive(current));

    for(let i=from;i<to && pcm;i++) {
      if (skip) {
        skip--;
        continue;
      }

      write(left[i]);
      write(right[i]);

      if (offset===pcm.length) {
        flush(++chunks===max_chunks);
      }
    }
  }

  function render(left,right) {
    const n=left.length;

    // a large move waits for the next block, between two steps.
    if (leap && !seek) {
      if (leap>0) {
        next+=leap;

      } else {
        seek={tick,at:next+leap};
        clear(false);
        singer.clear();
        mix.fill(0);
      }

      leap=slew=0;
    }

    if (seek && !catch_up(n)) {
      left.fill(0);
      right.fill(0);
      frame+=n;
      return;
    }

    for(let i=0;i<n;) {
      if (frame>=Math.round(next)) {
        step();
        // moved by up to 0.4% of a step at a time, which nobody can hear.
        const by=slew && Math.max(-step_frames*.004,Math.min(step_frames*.004,slew));
        slew-=by;
        next+=step_frames+by;
      }

      const until=Math.min(n,i+Math.max(1,Math.round(next)-frame));
      segment(left,right,i,until);
      i=until;
    }

    last_l=left[n-1];
    last_r=right[n-1];
  }

  return {render,control,stats,latency:master?master.latency:0};
}

// houser as it plays, live and offline: the engine with the modes seated at its control panel.
function create_houser(rate, initial, report, bank) {
  return create_engine(rate,initial,report,bank,with_modes);
}

function install_processor() {
  class HouserProcessor extends AudioWorkletProcessor {constructor(options) {
    super();
    this.waiting=false;
    // opening: commands for the first step, such as Auto's plan. sent as a message they would arrive after the engine had begun to play.
    const {config,bank,opening}=options.processorOptions;

    this.engine=create_houser(sampleRate,config,data=>{
      if (data.pcm) {
        return this.port.postMessage(data,[data.pcm.buffer]);
      }

      if (data.jam) {
        return this.port.postMessage(data);
      }

      // where the engine's first frame stands on the clock of the audio.
      data.origin=this.origin;

      if (this.waiting && !data.restored) {
        return;
      }

      this.waiting=true;
      this.port.postMessage(data);
    },bank);

    this.port.onmessage=event=>{
      if (event.data.ack) {
        this.waiting=false;

      } else {
        this.engine.control(event.data);
      }
    };

    if (opening) {
      this.engine.control(opening);
    }
  }process(inputs,outputs) {
    if (this.origin===undefined) {
      this.origin=currentTime;
      this.port.postMessage({jam:{origin:currentTime,latency:this.engine.latency/sampleRate}});
    }

    this.engine.render(outputs[0][0],outputs[0][1]);
    return true;
  }}

  registerProcessor('houser',HouserProcessor);
}

function processor_source() {
  return dj_source()+[recording_map,recording_singers,recording_marks,recording_pitch,studio_sets,casting,family_kin,suits_family,cast_fit,studio_choices,whole_bank,studio_pick,studio_draw,key_steps,fresh_seed,voice_ready,ready_voice,studio_set,vocal_key,studio_player,voice_words,hook_book,vocal_role,studio_line,vocal_plan,vocal_data,vocal_journey,hook_tail,vocal_cuts,vocal_accents,record_script,vocal_script,voice_controls,vocal_theme,vocal_song,polish_voice,voice_harmony,voice_harmonist,make_singer,drum_pattern,song_dice,song_push,song_traits,song_taste,track_beat,played_beat,song_lines,song_fit,write_song,write_drop,write_over,make_score,auto_mode,ai_mode,with_modes,make_voices,make_space,make_room,make_plate,make_throw,make_chorus,make_master,make_vocoder,create_engine,create_houser].map(fn=>fn.toString()).join('\n')+'\n('+install_processor.toString()+')()';
}

// variants: also build the extra takes of hats, claps, shaker and congas that the groove rotates through.
// a caller that plays without the "groove" stage can pass false to save the build time; the shared sounds are the same.
function make_bank(rate,recordings=studio_bank(),variants=true,acoustic=instrument_bank(rate)) { return {recordings,waves:make_waves(),drums:make_drums(rate,variants),acoustic}; }

function make_wave(parts, bytes, rate) {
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

// bounce runs in a dedicated worker, independent of the real-time set. the recording path is shared so the waveform is quantized exactly once.
function render_file({rate,bars,config,mask,filter,recordings,acoustic,samples,take,duration,dj,track_bars},progress=()=>{}) {
  if (duration!==undefined && !(duration>=5 && duration<=300)) {
    throw new RangeError('Choose 5–300 seconds.');
  }

  const total=Math.round(duration===undefined?bars*rate*240/config.bpm:duration*rate);
  const parts=[];

  const engine=create_houser(rate,config,packet=>{
    if (packet.pcm) {
      parts.push(packet.pcm);
    }
  },{...make_bank(rate,recordings,config.stages?.groove!==false,acoustic),samples,take});

  const L=new Float32Array(8192),R=new Float32Array(8192);
  // track_bars: how long the track is meant to run, when a person set one. a set brings its own.
  const set=duration?dj:null;
  engine.control({mask,filter,record:true,dj:set,...(track_bars && !set && {track_bars})});
  let reported=-1;

  for(let start=0;start<total;start+=8192) {
    const n=Math.min(8192,total-start);
    engine.render(L.subarray(0,n),R.subarray(0,n));
    const pct=Math.floor((start+n)/total*100);

    if (pct!==reported) {
      reported=pct;
      progress(pct);
    }
  }

  // play out what the limiter's delay still holds, so the file is `total` long.
  if (engine.latency) {
    engine.render(L.subarray(0,engine.latency),R.subarray(0,engine.latency));
  }

  engine.control({record:false});
  // a short edge taper suppresses the splice click when the last note rings. timed edits can end mid-beat. ease out over the final two beats.
  const tail=Math.min(total,Math.round((duration?120/config.bpm:0.012)*rate));
  let offset=total;

  for(let k=parts.length-1;k>=0 && total-offset<tail;k--) {
    const data=parts[k];
    offset-=data.length/6;

    for(let i=Math.max(0,total-tail-offset);i<data.length/6;i++) {
      const t=(total-offset-i-1)/tail;
      const amount=duration?t*t*(3-2*t):t;

      for(const c of [0,3]) {
        const j=i*6+c;
        const v=(data[j]|data[j+1]<<8|data[j+2]<<16)<<8>>8;
        const a=Math.round(v*amount);
        data[j]=a;
        data[j+1]=a>>8;
        data[j+2]=a>>16;
      }
    }
  }

  return make_wave(parts,total*6,rate);
}
