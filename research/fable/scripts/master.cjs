'use strict';

// how hard does the output stage work?
// render once normally and once with the peak control removed (in memory only) and compare sample by sample. node research/fable/scripts/master.cjs
const fs=require('node:fs'),path=require('node:path');
const {core,rate,read_source,dB,f,get_bank,loudness}=require('./lib.cjs');
const names=['presets','dj','recordings','studio','vocals','takes','score','drums','synth','engine'];
let src=names.map(n=>read_source(n+'.js')).join('\n');
const a='const wanted=peak>0.87?0.87/peak:1;', b='const gain=x<=0.74 ? peak_gain : (0.74+0.18*Math.tanh((x-0.74)/0.18))/peak;';

if (!src.includes(a)||!src.includes(b)) {
  throw new Error('engine.js output stage has changed; update this probe');
}

src=src.replace(a,'const wanted=1;').replace(b,'const gain=1;');
const open=Function(src+'\nreturn create_houser;')();
console.log('preset,seed,pre-limiter peak dBFS,post peak dBFS,max reduction dB,median reduction on kick beats dB,% of samples reduced >0.5 dB,% reduced >3 dB,LUFS with stage,LUFS without stage');

for(const name of Object.keys(core.presets)) {
  const seed=71,config={...core.configuration(name),seed};
  const bars=24,n=Math.round(bars*rate*240/config.bpm);
  const out=[];

  for(const make of [core.create_houser,open]) {
    const e=make(rate,config,()=>{},get_bank());
    const L=new Float32Array(n),R=L.slice();
    e.render(L,R);
    out.push([L,R]);
  }

  const [[L,R],[pl,pr]]=out;
  let pre=0,post=0,max_gr=0,half=0,three=0,count=0;
  const beat=Math.round(rate*60/config.bpm),per_beat=[];
  let cur=0;

  for(let i=0;i<n;i++) {
    const p=Math.max(Math.abs(pl[i]),Math.abs(pr[i])),q=Math.max(Math.abs(L[i]),Math.abs(R[i]));
    pre=Math.max(pre,p);
    post=Math.max(post,q);

    if (p>0.05) {
      const gr=20*Math.log10(p/Math.max(q,1e-9));
      count++;

      if (gr>.5) {
        half++;
      }

      if (gr>3) {
        three++;
      }

      if (gr>max_gr) {
        max_gr=gr;
      }

      if (gr>cur) {
        cur=gr;
      }
    }

    if (i%beat===beat-1) {
      per_beat.push(cur);
      cur=0;
    }
  }

  per_beat.sort((x,y)=>x-y);
  const l1=loudness(L,R),l2=loudness(pl,pr);
  console.log([name,seed,f(20*Math.log10(pre)),f(20*Math.log10(post)),f(max_gr),f(per_beat[per_beat.length>>1]),f(100*half/count),f(100*three/count),f(l1.I),f(l2.I)].join(','));
}
