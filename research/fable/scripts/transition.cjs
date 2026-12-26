'use strict';

// what an Auto DJ track change sounds like in numbers: per-bar level and band energy through the hand-over, with event counts for bass, chords and lead. node research/fable/scripts/transition.cjs
const {core,rate,get_bank,splitter,dB,f}=require('./lib.cjs');
const config={...core.configuration('Deep House'),seed:25};
const info=[],events=[];
let bar_index=-1;

const engine=core.create_houser(rate,config,m=>{
  if (m.section&&m.beat===0) {
    bar_index++;
    info.push({section:m.section,bpm:m.bpm,mixing:!!m.dj?.mixing,name:m.score_state?.config?.base,left:m.dj?.beats_left});
  }
},get_bank());

engine.control({dj:{interval:72,mode:'Journey'}});
console.log('bar,track,section,mixing,bpm,RMS dBFS,<60 Hz,60-150,150-500,0.5-2k,2-6k,>6k,side/mid');
const split=splitter([60,150,500,2000,6000]);
let bars=0;

while(bars<62) {
  const n=Math.round(rate*240/(info.at(-1)?.bpm||config.bpm)),L=new Float32Array(n),R=L.slice();
  engine.render(L,R);
  let s=0,mid=0,side=0;
  const band=new Float64Array(6);
  for(let i=0;i<n;i++) {const m=(L[i]+R[i])/2,d=(L[i]-R[i])/2;s+=(L[i]*L[i]+R[i]*R[i])/2;mid+=m*m;side+=d*d;const o=split(m);for(let k=0;k<6;k++) band[k]+=o[k]*o[k];}
  const i=info[bars]||{};

  if (bars>=32 && bars<46) {
    console.log([bars+1,i.name,i.section,i.mixing?'yes':'',f(i.bpm),f(dB(s/n)),...Array.from(band,x=>f(dB(x/n))),f(dB(side)-dB(mid))].join(','));
  }

  bars++;
}
