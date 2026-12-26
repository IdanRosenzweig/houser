'use strict';

// shared measurement helpers for tools/measure/scorecard.cjs and tools/measure/panel.cjs.
// everything renders through the shipped engine; nothing here is loaded by the player.
const {spawnSync}=require('node:child_process');
const core=require('#core');
const rate=48000;
let bank;
const get_bank=()=>bank??=core.make_bank(rate,undefined,true);

const dB=power=>10*Math.log10(power+1e-20);
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;

function median(xs) {
  const s=xs.filter(Number.isFinite).sort((a,b)=>a-b);
  return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:NaN;
}

// a preset config with a seed and, optionally, upgrade stages switched on.
function settings(name,seed,on=[]) {
  const config={...core.configuration(name),seed};
  config.stages=core.stages(on);
  return config;
}

// render whole bars in Manual mode. returns the audio, one record per bar with its section, and the time spent per 128-frame block.
function render(config,bars,{mask,block=128}={}) {
  const bar_frames=rate*240/config.bpm, frames=Math.round(bars*bar_frames);
  const info=[], chain={limiter:0,glue:0,beats:0};

  const engine=core.create_houser(rate,config,m=>{
    if (m.section && m.beat===0) {
      info.push({section:m.section,phrase_bar:m.bar,groove:m.groove});
    }

    // the "master" stage reports its gain reduction once a beat.
    if (m.limiter!==undefined) {
      chain.limiter=Math.max(chain.limiter,m.limiter);
      chain.glue+=m.glue;
      chain.beats++;
    }
  },get_bank());

  if (mask!==undefined) {
    engine.control({mask});
  }

  const L=new Float32Array(frames),R=new Float32Array(frames);
  const start=process.hrtime.bigint();

  for(let at=0;at<frames;at+=block) {
    const end=Math.min(frames,at+block);
    engine.render(L.subarray(at,end),R.subarray(at,end));
  }

  const ms=Number(process.hrtime.bigint()-start)/1e6;

  return {
    config,
    L,
    R,
    frames,
    bars:info.slice(0,bars),
    at:bar=>Math.round(bar*bar_frames),
    stats:engine.stats(),
    ms_per_block:ms/(frames/128),
    chain:chain.beats?{limiter:chain.limiter,glue:chain.glue/chain.beats}:null
  };
}

// the score's note events without audio.
function capture(config,bars) {
  const events=[],beats=[];
  let at=0;

  const score=core.make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push(take?{at,name,bus,level,pan,note,gate,lag,accent,take}:{at,name,bus,level,pan,note,gate,lag,accent});
  },()=>{},beat=>beats.push(beat));

  for(;at<bars*16;at++) score.play_step();
  return {events,beats};
}

// ITU-R BS.1770 K-weighting at 48 kHz.
function k_weight(x) {
  let y=x;

  for(const [b0,b1,b2,a1,a2] of [[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585],[1,-2,1,-1.99004745483398,0.99007225036621]]) {
    const out=new Float32Array(y.length);
    let x1=0,x2=0,y1=0,y2=0;

    for(let i=0;i<y.length;i++) {
      const v=b0*y[i]+b1*x1+b2*x2-a1*y1-a2*y2;
      x2=x1;
      x1=y[i];
      y2=y1;
      y1=v;
      out[i]=v;
    }

    y=out;
  }

  return y;
}

// ungated loudness of a span of K-weighted audio, in LUFS.
function loudness_of(kl,kr,from,to) {
  let sum=0;
  for(let i=from;i<to;i++) sum+=kl[i]*kl[i]+kr[i]*kr[i];
  return -0.691+dB(sum/Math.max(1,to-from));
}

// EBU R128 through FFmpeg: integrated, range, true peak, short-term maximum.
function ebur128(L,R,from=0,to=L.length) {
  const n=to-from, data=Buffer.allocUnsafe(n*8);
  for(let i=0;i<n;i++) { data.writeFloatLE(L[from+i],i*8); data.writeFloatLE(R[from+i],i*8+4); }
  const run=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=info','-f','null','-'],{input:data,encoding:'utf8',maxBuffer:1<<28});

  if (run.error) {
    throw run.error;
  }

  if (run.status!==0) {
    throw new Error(run.stderr);
  }

  const short=[...run.stderr.matchAll(/S:\s*(-?[0-9.]+)/g)].map(m=>+m[1]).filter(Number.isFinite);
  const summary=run.stderr.split('Summary:').pop();
  const number=pattern=>+summary.match(pattern)[1];

  return {
    lufs:number(/I:\s*(-?[0-9.]+) LUFS/),
    range:number(/LRA:\s*(-?[0-9.]+) LU/),
    true_peak:number(/Peak:\s*(-?[0-9.]+)/),
    short_max:short.length?Math.max(...short):NaN
  };
}

function fft(re,im) {
  const n=re.length;

  for(let i=1,j=0;i<n;i++) {
    let bit=n>>1;
    for(;j&bit;bit>>=1) j^=bit;
    j^=bit;

    if (i<j) {
      [re[i],re[j]]=[re[j],re[i]];
      [im[i],im[j]]=[im[j],im[i]];
    }
  }

  for(let len=2;len<=n;len<<=1) {
    const angle=-2*Math.PI/len, wr=Math.cos(angle), wi=Math.sin(angle);

    for(let i=0;i<n;i+=len) {
      let cr=1,ci=0;

      for(let k=0;k<len/2;k++) {
        const a=i+k,b=a+len/2,xr=re[b]*cr-im[b]*ci,xi=re[b]*ci+im[b]*cr;
        re[b]=re[a]-xr;
        im[b]=im[a]-xi;
        re[a]+=xr;
        im[a]+=xi;
        const t=cr*wr-ci*wi;
        ci=cr*wi+ci*wr;
        cr=t;
      }
    }
  }
}

// welch power spectrum of the mid (or side) signal over a span.
const size=8192, hann=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));

function spectrum(L,R,from,to,side=false) {
  const power=new Float64Array(size/2+1), re=new Float64Array(size), im=new Float64Array(size);
  let count=0;

  for(let start=from;start+size<=to;start+=size/2,count++) {
    for(let i=0;i<size;i++) {
      re[i]=(side?L[start+i]-R[start+i]:L[start+i]+R[start+i])*.5*hann[i];
      im[i]=0;
    }

    fft(re,im);
    for(let k=0;k<power.length;k++) power[k]+=re[k]*re[k]+im[k]*im[k];
  }

  for(let k=0;k<power.length;k++) power[k]/=Math.max(1,count);
  return power;
}

// power between two frequencies, and third-octave levels in dB.
function band(power,lo,hi) {
  let sum=0;
  for(let k=Math.max(1,Math.ceil(lo*size/rate));k<power.length && k*rate/size<hi;k++) sum+=power[k];
  return sum;
}

function third_octaves(power,lo=31.5,hi=16000) {
  const out=[];
  for(let hz=lo;hz<=hi*1.01;hz*=2**(1/3)) out.push({hz,db:dB(band(power,hz/2**(1/6),hz*2**(1/6)))});
  return out;
}

// plain statistics of a span: level, peak, width and the change in mono.
function span(L,R,from,to) {
  let sum=0,mid=0,side=0,peak=0;

  for(let i=from;i<to;i++) {
    const l=L[i],r=R[i],m=(l+r)*.5,s=(l-r)*.5;
    sum+=(l*l+r*r)*.5;
    mid+=m*m;
    side+=s*s;
    peak=Math.max(peak,Math.abs(l),Math.abs(r));
  }

  const n=Math.max(1,to-from);
  return {rms:dB(sum/n),peak:2*dB(peak),width:dB(side/n)-dB(mid/n),mono:dB(mid/n)-dB(sum/n)};
}

module.exports={core,rate,get_bank,dB,mean,median,settings,render,capture,k_weight,loudness_of,ebur128,spectrum,band,third_octaves,span};
