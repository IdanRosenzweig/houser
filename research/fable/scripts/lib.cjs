'use strict';

// research helpers.
// read-only with respect to the engine: everything here loads the shipped sources through tools/core.cjs or as text, and nothing in the player imports this directory.
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const {read_source}=require('#paths');
const core=require('#core');
const rate=48000;
let bank;
const get_bank=()=>bank??=core.make_bank(rate);

// second-order Butterworth section.
function biquad(hz,kind) {
  const w=2*Math.PI*hz/rate,c=Math.cos(w),a=Math.sin(w)/Math.SQRT2,d=1/(1+a);
  const b0=d*(1+(kind==='high'?c:-c))/2,b1=(kind==='high'?-2:2)*b0,a1=-2*c*d,a2=(1-a)*d;
  let u=0,v=0;
  return x=>{const o=b0*x+u;u=b1*x-a1*o+v;v=b0*x-a2*o;return o;};
}

// split a mono signal into bands at the given edges with 4th-order low-passes taken in series; band k is the difference of successive low-passed copies.
function splitter(edges) {
  const lp=edges.map(h=>[biquad(h,'low'),biquad(h,'low')]);
  const out=new Float64Array(edges.length+1);

  return x=>{
    let prev=0;
    for(let k=0;k<edges.length;k++) {const y=lp[k][1](lp[k][0](x));out[k]=y-prev;prev=y;}
    out[edges.length]=x-prev;
    return out;
  };
}

const dB=x=>10*Math.log10(x+1e-20);

// render `bars` bars. returns per-bar stats and, optionally, the audio. opts.mask selects mixer channels (bit k = channel k). opts.keep returns audio.
function render(name,seed,bars,opts={}) {
  const config={...core.configuration(name),seed,...opts.override};
  const bar_frames=Math.round(rate*240/config.bpm);
  const info=[];

  const engine=core.create_houser(rate,config,m=>{
    if (m.section&&m.beat===0) {
      info.push({section:m.section,groove:m.groove,bar:m.bar});
    }
  },get_bank());

  if (opts.mask!==undefined) {
    engine.control({mask:opts.mask});
  }

  const edges=[60,150,500,2000,6000];
  const split=splitter(edges);
  const L=new Float32Array(bar_frames),R=L.slice();
  const rows=[], keep_l=opts.keep?new Float32Array(bar_frames*bars):null, keep_r=opts.keep?new Float32Array(bar_frames*bars):null;

  for(let b=0;b<bars;b++) {
    engine.render(L,R);

    if (opts.keep) {
      keep_l.set(L,b*bar_frames);
      keep_r.set(R,b*bar_frames);
    }

    let s=0,pk=0,mid=0,side=0;
    const band=new Float64Array(edges.length+1);

    for(let i=0;i<bar_frames;i++) {
      const m=(L[i]+R[i])/2,d=(L[i]-R[i])/2;
      s+=(L[i]*L[i]+R[i]*R[i])/2;
      mid+=m*m;
      side+=d*d;
      const a=Math.max(Math.abs(L[i]),Math.abs(R[i]));

      if (a>pk) {
        pk=a;
      }

      const o=split(m);
      for(let k=0;k<band.length;k++) band[k]+=o[k]*o[k];
    }

    rows.push({
      ...info[b],
      phrase_bar:info[b]?.bar,
      bar:b+1,
      rms:dB(s/bar_frames),
      peak:2*dB(pk),
      bands:Array.from(band,x=>dB(x/bar_frames)),
      width:dB(side/bar_frames)-dB(mid/bar_frames),
      power:s/bar_frames,
      band_power:Array.from(band,x=>x/bar_frames),
      mid:mid/bar_frames,
      side:side/bar_frames
    });
  }

  return {config,rows,bar_frames,left:keep_l,right:keep_r,stats:engine.stats(),edges};
}

// capture the score's note events without rendering audio.
function capture(name,seed,bars,mode) {
  const s=mode?core.dj_preset({seed},name,mode):{...core.configuration(name),seed};
  const events=[],beats=[];
  let at=0;

  const score=core.make_score(s,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at,name,bus,level,pan,note,gate,lag,accent,slide,take});
  },()=>{},b=>beats.push(b));

  for(;at<bars*16;at++) score.play_step();
  return {s,events,beats};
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
    const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);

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

// welch power spectrum of a mono signal, Hann window, 50% overlap.
function spectrum(x,size=16384,sr=rate) {
  const win=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));
  const acc=new Float64Array(size/2+1);
  let n=0;
  const re=new Float64Array(size),im=new Float64Array(size);

  for(let start=0;start+size<=x.length;start+=size/2,n++) {
    for(let i=0;i<size;i++) {re[i]=x[start+i]*win[i];im[i]=0;}
    fft(re,im);
    for(let k=0;k<=size/2;k++) acc[k]+=re[k]*re[k]+im[k]*im[k];
  }

  for(let k=0;k<acc.length;k++) acc[k]/=Math.max(1,n);
  return {power:acc,hz:k=>k*sr/size,size};
}

// third-octave band levels in dB (relative), centres from lo to hi.
function third_octaves(spec,lo=31.5,hi=16000) {
  const out=[];

  for(let fc=lo;fc<=hi*1.01;fc*=2**(1/3)) {
    const a=fc/2**(1/6),b=fc*2**(1/6);
    let sum=0;
    for(let k=Math.ceil(a*spec.size/rate);k<=Math.floor(b*spec.size/rate) && k<spec.power.length;k++) sum+=spec.power[k];
    out.push({hz:fc,db:dB(sum)});
  }

  return out;
}

// least-squares slope in dB per octave of third-octave band levels. pink noise gives 0, white noise +3; subtract 3 for a density (per-Hz) slope.
function slope(bands,lo,hi) {
  const pts=bands.filter(b=>b.hz>=lo&&b.hz<=hi).map(b=>[Math.log2(b.hz),b.db]);
  const n=pts.length,mx=pts.reduce((s,p)=>s+p[0],0)/n,my=pts.reduce((s,p)=>s+p[1],0)/n;
  return pts.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/pts.reduce((s,p)=>s+(p[0]-mx)**2,0);
}

// EBU R128 through FFmpeg: integrated, range, true peak, short-term maximum.
function loudness(left,right,sr=rate) {
  const data=Buffer.allocUnsafe(left.length*8);
  for(let i=0;i<left.length;i++) {data.writeFloatLE(left[i],i*8);data.writeFloatLE(right[i],i*8+4);}
  const run=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(sr),'-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=info','-f','null','-'],{input:data,encoding:'utf8',maxBuffer:1<<28});

  if (run.status!==0) {
    throw new Error(run.stderr||run.error);
  }

  const short=[...run.stderr.matchAll(/S:\s*(-?[0-9.]+)/g)].map(m=>+m[1]).filter(Number.isFinite);
  const sum=run.stderr.split('Summary:').pop();
  return {I:+sum.match(/I:\s*(-?[0-9.]+) LUFS/)[1],LRA:+sum.match(/LRA:\s*(-?[0-9.]+) LU/)[1],TP:+sum.match(/Peak:\s*(-?[0-9.]+)/)[1],Smax:Math.max(...short)};
}

const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const median=xs=>{const s=[...xs].sort((a,b)=>a-b);return (s[(s.length-1)>>1]+s[s.length>>1])/2;};
const f=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—';
module.exports={core,rate,read_source,get_bank,biquad,splitter,dB,render,capture,fft,spectrum,third_octaves,slope,loudness,mean,median,f};
