'use strict';
// Research helpers. Read-only with respect to the engine: everything here
// loads the shipped sources through tools/core.cjs or as text, and nothing in
// the player imports this directory.
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..','..');
const core=require(path.join(root,'tools','core.cjs'));
const rate=48000;
let bank;
const getBank=()=>bank??=core.makeBank(rate);

// Second-order Butterworth section.
function biquad(hz,kind) {
  const w=2*Math.PI*hz/rate,c=Math.cos(w),a=Math.sin(w)/Math.SQRT2,d=1/(1+a);
  const b0=d*(1+(kind==='high'?c:-c))/2,b1=(kind==='high'?-2:2)*b0,a1=-2*c*d,a2=(1-a)*d;
  let u=0,v=0;
  return x=>{const o=b0*x+u;u=b1*x-a1*o+v;v=b0*x-a2*o;return o;};
}
// Split a mono signal into bands at the given edges with 4th-order low-passes
// taken in series; band k is the difference of successive low-passed copies.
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

// Render `bars` bars. Returns per-bar stats and, optionally, the audio.
// opts.mask selects mixer channels (bit k = channel k). opts.keep returns audio.
function render(name,seed,bars,opts={}) {
  const config={...core.configuration(name),seed,...opts.override};
  const barFrames=Math.round(rate*240/config.bpm);
  const info=[];
  const engine=core.createHouser(rate,config,m=>{if(m.section&&m.beat===0) info.push({section:m.section,groove:m.groove,bar:m.bar});},getBank());
  if(opts.mask!==undefined) engine.control({mask:opts.mask});
  const edges=[60,150,500,2000,6000];
  const split=splitter(edges);
  const L=new Float32Array(barFrames),R=L.slice();
  const rows=[], keepL=opts.keep?new Float32Array(barFrames*bars):null, keepR=opts.keep?new Float32Array(barFrames*bars):null;
  for(let b=0;b<bars;b++) {
    engine.render(L,R);
    if(opts.keep) {keepL.set(L,b*barFrames);keepR.set(R,b*barFrames);}
    let s=0,pk=0,mid=0,side=0;const band=new Float64Array(edges.length+1);
    for(let i=0;i<barFrames;i++) {
      const m=(L[i]+R[i])/2,d=(L[i]-R[i])/2;
      s+=(L[i]*L[i]+R[i]*R[i])/2;mid+=m*m;side+=d*d;
      const a=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(a>pk) pk=a;
      const o=split(m);for(let k=0;k<band.length;k++) band[k]+=o[k]*o[k];
    }
    rows.push({...info[b],phraseBar:info[b]?.bar,bar:b+1,rms:dB(s/barFrames),peak:2*dB(pk),bands:Array.from(band,x=>dB(x/barFrames)),
      width:dB(side/barFrames)-dB(mid/barFrames),power:s/barFrames,bandPower:Array.from(band,x=>x/barFrames),mid:mid/barFrames,side:side/barFrames});
  }
  return {config,rows,barFrames,left:keepL,right:keepR,stats:engine.stats(),edges};
}

// Capture the score's note events without rendering audio.
function capture(name,seed,bars,mode) {
  const s=mode?core.djPreset({seed},name,mode):{...core.configuration(name),seed};
  const events=[],beats=[];let at=0;
  const score=core.makeScore(s,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at,name,bus,level,pan,note,gate,lag,accent,slide,take});
  },()=>{},b=>beats.push(b));
  for(;at<bars*16;at++) score.playStep();
  return {s,events,beats};
}

function fft(re,im) {
  const n=re.length;
  for(let i=1,j=0;i<n;i++) {let bit=n>>1;for(;j&bit;bit>>=1) j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
  for(let len=2;len<=n;len<<=1) {
    const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);
    for(let i=0;i<n;i+=len) {
      let cr=1,ci=0;
      for(let k=0;k<len/2;k++) {
        const a=i+k,b=a+len/2,xr=re[b]*cr-im[b]*ci,xi=re[b]*ci+im[b]*cr;
        re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi;
        const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;
      }
    }
  }
}
// Welch power spectrum of a mono signal, Hann window, 50% overlap.
function spectrum(x,size=16384,sr=rate) {
  const win=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));
  const acc=new Float64Array(size/2+1);let n=0;
  const re=new Float64Array(size),im=new Float64Array(size);
  for(let start=0;start+size<=x.length;start+=size/2,n++) {
    for(let i=0;i<size;i++){re[i]=x[start+i]*win[i];im[i]=0;}
    fft(re,im);
    for(let k=0;k<=size/2;k++) acc[k]+=re[k]*re[k]+im[k]*im[k];
  }
  for(let k=0;k<acc.length;k++) acc[k]/=Math.max(1,n);
  return {power:acc,hz:k=>k*sr/size,size};
}
// Third-octave band levels in dB (relative), centres from lo to hi.
function thirdOctaves(spec,lo=31.5,hi=16000) {
  const out=[];
  for(let fc=lo;fc<=hi*1.01;fc*=2**(1/3)) {
    const a=fc/2**(1/6),b=fc*2**(1/6);let sum=0;
    for(let k=Math.ceil(a*spec.size/rate);k<=Math.floor(b*spec.size/rate) && k<spec.power.length;k++) sum+=spec.power[k];
    out.push({hz:fc,db:dB(sum)});
  }
  return out;
}
// Least-squares slope in dB per octave of third-octave band levels.
// Pink noise gives 0, white noise +3; subtract 3 for a density (per-Hz) slope.
function slope(bands,lo,hi) {
  const pts=bands.filter(b=>b.hz>=lo&&b.hz<=hi).map(b=>[Math.log2(b.hz),b.db]);
  const n=pts.length,mx=pts.reduce((s,p)=>s+p[0],0)/n,my=pts.reduce((s,p)=>s+p[1],0)/n;
  return pts.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/pts.reduce((s,p)=>s+(p[0]-mx)**2,0);
}
// EBU R128 through FFmpeg: integrated, range, true peak, short-term maximum.
function loudness(left,right,sr=rate) {
  const data=Buffer.allocUnsafe(left.length*8);
  for(let i=0;i<left.length;i++){data.writeFloatLE(left[i],i*8);data.writeFloatLE(right[i],i*8+4);}
  const run=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(sr),'-ac','2','-i','pipe:0',
    '-af','ebur128=peak=true:framelog=info','-f','null','-'],{input:data,encoding:'utf8',maxBuffer:1<<28});
  if(run.status!==0) throw new Error(run.stderr||run.error);
  const short=[...run.stderr.matchAll(/S:\s*(-?[0-9.]+)/g)].map(m=>+m[1]).filter(Number.isFinite);
  const sum=run.stderr.split('Summary:').pop();
  return {I:+sum.match(/I:\s*(-?[0-9.]+) LUFS/)[1],LRA:+sum.match(/LRA:\s*(-?[0-9.]+) LU/)[1],
    TP:+sum.match(/Peak:\s*(-?[0-9.]+)/)[1],Smax:Math.max(...short)};
}
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const median=xs=>{const s=[...xs].sort((a,b)=>a-b);return (s[(s.length-1)>>1]+s[s.length>>1])/2;};
const f=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—';
module.exports={core,rate,root,getBank,biquad,splitter,dB,render,capture,fft,spectrum,thirdOctaves,slope,loudness,mean,median,f};
