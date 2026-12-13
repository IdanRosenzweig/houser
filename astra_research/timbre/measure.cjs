'use strict';
// Run from any directory. Save stdout as results.json to reproduce the table.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {capture,acid}=require('../../tools/music-study.cjs');
const {articulation}=require('./acid.cjs');
const rate=48000;
const src=fs.readFileSync(path.join(__dirname,'../../synth.js'),'utf8');
const make=code=>Function(code+'\nreturn {makeVoices,makeWaves}')();
const stock=make(src);
const bank={drums:{},waves:stock.makeWaves()};

// In the stock synth, one accent parameter moves both the upper oscillator
// and the filter envelope. For one control only, split those inputs in memory.
const hit='function hit(name,bus,level,pan,note,gate,lag,accent,slide,stepFrames)';
const colour=':l2*accent;';
assert(src.includes(hit) && src.includes(colour));
const split=make(src.replace(hit,hit.slice(0,-1)+',attackColour)').replace(colour,':l2*attackColour;'));

function render(s,notes,original) {
  const instrument=(original?split:stock).makeVoices(rate,bank);
  const stepFrames=15*rate/s.bpm, pcm=new Float64Array(Math.round(128*stepFrames));
  const tone=s.tone/100;
  let i=0;
  for(let frame=0;frame<pcm.length;frame++) {
    while(i<notes.length && frame===Math.round(notes[i].at*stepFrames)) {
      const e=notes[i];
      instrument.hit(e.name,e.bus,e.level,e.pan,e.note,e.gate,e.lag,e.accent,
        e.slide,stepFrames,original?.[i].accent);
      i++;
    }
    instrument.run(tone);
    pcm[frame]=instrument.busL[4];
  }
  assert.equal(i,notes.length);
  assert.equal(instrument.stats().dropped,0);
  return pcm;
}

// Two-pole Butterworth probes. Ratios use band energy, not peak amplitude.
function probe(hz,high=false) {
  const k=Math.tan(Math.PI*hz/rate),a=1/(1+Math.SQRT2*k+k*k);
  const b=(high?1:k*k)*a,c=2*(k*k-1)*a,d=(1-Math.SQRT2*k+k*k)*a;
  let u=0,v=0;
  return x=>{
    const y=b*x+u;
    u=(high?-2:2)*b*x-c*y+v;
    v=b*x-d*y;
    return y;
  };
}
const db=p=>10*Math.log10(p);
function measure(pcm) {
  const low=probe(150),high=probe(1500,true),split=pcm.length/4;
  let bottom=0,power=0,peak=0,startH=0,startL=0,endH=0,endL=0;
  for(let i=0;i<pcm.length;i++) {
    const x=pcm[i],l=low(x)**2,h=high(x)**2;
    if(i<Math.round(split)) {startL+=l;startH+=h;}
    if(i>=Math.round(3*split)) {endL+=l;endH+=h;}
    peak=Math.max(Math.abs(x),peak);
    bottom+=l;power+=x*x;
  }
  const result={tilt:db(endH/endL)-db(startH/startL),low:db(bottom/pcm.length),
    rms:db(power/pcm.length),peak:db(peak*peak)};
  assert(Object.values(result).every(Number.isFinite));
  return result;
}
const bass=events=>events.filter(e=>e.bus===4);
function compare(mode,seed) {
  const sheet=capture('Acid House',seed,8,mode);
  const base=bass(sheet.events),old=bass(acid(sheet)),trial=bass(articulation(sheet));
  const levelOnly=base.map((e,i)=>({...e,level:old[i].level}));
  const accentOnly=base.map((e,i)=>({...e,accent:old[i].accent}));
  const x=render(sheet.s,base);
  assert.deepEqual(x,render(sheet.s,base,base),'split changes unmodified audio');
  assert.deepEqual(trial.map((e,i)=>({...e,accent:base[i].accent})),base);
  const run=(events,split)=>measure(render(sheet.s,events,split?base:null));
  return {stock:measure(x),gainOnly:run(levelOnly),accentOnly:run(accentOnly),
    envelopeOnly:run(accentOnly,true),combined:run(old),phrase:run(trial)};
}
function summarize(rows) {
  const round=x=>+x.toFixed(3);
  function median(xs) {
    const a=[...xs].sort((x,y)=>x-y);
    return round((a[(a.length-1)>>1]+a[a.length>>1])/2);
  }
  const stats={};
  for(const key in rows[0]) {
    const values=k=>rows.map(row=>row[key][k]);
    const changes=k=>rows.map(row=>row[key][k]-row.stock[k]);
    const slopes=changes('tilt');
    stats[key]={
      medianTilt:median(values('tilt')),medianTiltChange:median(slopes),
      medianLowChange:median(changes('low')),medianRmsChange:median(changes('rms')),
      maxPeakIncrease:round(Math.max(...changes('peak'))),
      positiveTiltCount:values('tilt').filter(v=>v>0).length,
      maxAbsLowChange:round(Math.max(...changes('low').map(Math.abs)))
    };
  }
  return stats;
}
const result={preset:'Acid House',rate,bars:8,firstSeed:96,lastSeed:111,modes:{}};
for(const mode of ['Journey','Underground','Party']) {
  const rows=Array.from({length:16},(_,i)=>compare(mode,96+i));
  result.modes[mode]=summarize(rows);
}
console.log(JSON.stringify(result,null,2));
