'use strict';

// impulse response of the two reverbs in engine.js (room and vocal plate). node research/fable/scripts/space.cjs
const fs=require('node:fs'),path=require('node:path');
const {rate,read_source,dB,f,spectrum}=require('./lib.cjs');
const make_space=Function(read_source('engine.js')+'\nreturn make_space;')();

function ir(plate,space,echo,seconds=4,input='reverb') {
  const fx=make_space(rate,plate);
  fx.time(rate*15/124);
  const n=Math.round(seconds*rate),L=new Float64Array(n),R=new Float64Array(n);

  for(let i=0;i<n;i++) {
    const x=i===0?1:0;
    fx.run(input==='delay'?x:0,input==='reverb'?x:0,echo,space,0);
    L[i]=fx.out[0];
    R[i]=fx.out[1];
  }

  return [L,R];
}

// schroeder backward integration; T30 extrapolated to 60 dB, and early decay time.
function decay(h) {
  const n=h.length,e=new Float64Array(n);
  let acc=0;
  for(let i=n-1;i>=0;i--) {acc+=h[i]*h[i];e[i]=acc;}
  const at=db=>{const t=e[0]*10**(db/10);let i=0;while(i<n&&e[i]>t)i++;return i/rate;};
  return {T30:2*(at(-35)-at(-5)),EDT:6*at(-10),total:dB(e[0])};
}

// normalised echo density (Abel & Huang 2006): fraction of samples outside one standard deviation in a 20 ms window, divided by the Gaussian expectation.
function density(h,at) {
  const w=Math.round(.02*rate),s=Math.round(at*rate);
  let sum=0;
  for(let i=s;i<s+w;i++) sum+=h[i]*h[i];
  const sd=Math.sqrt(sum/w);

  if (sd<1e-9) {
    return NaN;
  }

  let out=0;

  for(let i=s;i<s+w;i++) {
    if (Math.abs(h[i])>sd) {
      out++;
    }
  }

  return out/w/0.3173;
}

function mixing_time(h) {
  let seen=false;

  for(let t=0;t<2;t+=.002) {
    const d=density(h,t);

    if (Number.isNaN(d)) {
      if (seen) {
        return null;
      }

      continue;
    }

    seen=true;

    if (d>=0.9) {
      return t;
    }
  }

  return null;
}

// count spectral peaks of the tail between 300 Hz and 3 kHz: a proxy for how many resonances carry the decay (few, strong peaks ring as a pitch).
function peaks(h) {
  const x=h.subarray(Math.round(.08*rate),Math.round(.08*rate)+65536);
  const pad=new Float64Array(65536);
  pad.set(x);
  const sp=spectrum(pad,65536);
  let count=0,lo=Math.round(300*65536/rate),hi=Math.round(3000*65536/rate);
  const p=sp.power;
  let mx=0;
  for(let k=lo;k<hi;k++) mx=Math.max(mx,p[k]);

  for(let k=lo+1;k<hi-1;k++) {
    if (p[k]>p[k-1]&&p[k]>p[k+1]&&p[k]>mx*0.01) {
      count++;
    }
  }

  return count;
}

console.log('unit,space setting,T30 s,EDT s,echo density at 50 ms,at 100 ms,at 200 ms,at 400 ms,time to dense (>=0.9) ms,peaks within 20 dB of max 0.3-3 kHz,first reflection ms,L/R correlation');

for(const plate of [false,true]) {
  for(const space of [.21,.33,.42,.55,1]) {
    const [L,R]=ir(plate,space,.36);
    const d=decay(L),mt=mixing_time(L);
    let first=0;
    while(first<L.length&&Math.abs(L[first])<1e-6) first++;
    let xy=0,xx=0,yy=0;
    for(let i=0;i<L.length;i++) {xy+=L[i]*R[i];xx+=L[i]*L[i];yy+=R[i]*R[i];}
    console.log([plate?'vocal plate':'room',space,f(d.T30,2),f(d.EDT,2),...[.05,.1,.2,.4].map(t=>f(density(L,t),2)),mt===null?'never':f(mt*1000,0),peaks(L),f(first/rate*1000,1),f(xy/Math.sqrt(xx*yy),2)].join(','));
  }
}

// the delay line on its own: repeat spacing and decay per repeat.
{
  const [L,R]=ir(false,.42,.36,3,'delay');
  const step=Math.round(rate*15/124)*3, taps=[];
  for(let k=1;k<=6;k++) {let m=0;for(let i=k*step-200;i<k*step+200;i++) m=Math.max(m,Math.abs(L[i]),Math.abs(R[i]));taps.push(f(2*dB(m)/1,1));}
  console.log('\ndelay repeats at dotted eighths (peak dB, echo=0.36):',taps.join(' '));
}
