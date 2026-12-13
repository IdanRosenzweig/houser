'use strict';
// Research only. Runs the score without audio and measures structure,
// staging, repetition and note vocabulary. Nothing in the player imports it.
//   node fable_2_research/scripts/baseline-score.cjs > fable_2_research/data/baseline-score.json
const path=require('node:path');
const {presets,configuration,makeScore,channels}=require(path.join(__dirname,'../../tools/core.cjs'));
const BARS=128, SEEDS=Array.from({length:48},(_,i)=>i);
const kicks={Soft:47,Classic:51,Hard:53,Jack:55};
const names=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

function capture(name,seed) {
  const s={...configuration(name),seed}, events=[], beats=[];
  let at=0;
  const score=makeScore(s,(n,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>
    events.push({at,name:n,bus,level,note,gate,lag}),()=>{},b=>beats.push({...b,at}));
  for(;at<BARS*16;at++) score.playStep();
  return {s,events,beats};
}
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const out={bars:BARS,seeds:SEEDS.length,presets:{}};

for(const name of Object.keys(presets)) {
  const acc={kicklessBars:[],firstDropSec:[],dropsPer128:[],barsPerIdea:[],entry:{},hookBuses:[],dropBuses:[],
    newInDrop:{},leadDistinct2bar:[],bassIntervals:{},bassDistinctBars:[],hatLevels:new Set(),
    fillsOutsideBuild:[],vocalBarShare:[],sectionBars:{},stabVelocitySpread:[]};
  channels.forEach(c=>acc.entry[c]=[]);
  let bpm;
  for(const seed of SEEDS) {
    const {s,events,beats}=capture(name,seed);
    bpm=s.bpm;
    const barSec=240/s.bpm;
    const bars=Array.from({length:BARS},(_,b)=>({b,section:beats[b*4]?.section,groove:beats[b*4]?.groove,
      bassRoot:beats[b*4]?.bass,ev:events.filter(e=>e.at>>4===b)}));
    // Section lengths (consecutive bars with the same label).
    let run=null;
    for(const bar of bars) {
      if(run && run.section===bar.section) run.n++;
      else { if(run) (acc.sectionBars[run.section]??=[]).push(run.n); run={section:bar.section,n:1}; }
    }
    (acc.sectionBars[run.section]??=[]).push(run.n);
    // Longest stretch without a kick.
    let longest=0,cur=0;
    for(const bar of bars) { if(bar.ev.some(e=>e.bus===0)) cur=0; else longest=Math.max(longest,++cur); }
    acc.kicklessBars.push(longest);
    const dropBars=bars.filter((bar,i)=>bar.section==='Drop' && bars[i-1]?.section!=='Drop');
    acc.dropsPer128.push(dropBars.length);
    if(dropBars.length) acc.firstDropSec.push(dropBars[0].b*barSec);
    // Length of each complete musical idea (a groove followed by another one).
    const lengths={};
    for(const bar of bars) lengths[bar.groove]=(lengths[bar.groove]||0)+1;
    const order=[...new Set(bars.map(b=>b.groove))];
    for(const g of order.slice(0,-1)) acc.barsPerIdea.push(lengths[g]);
    channels.forEach((c,k)=>{
      const first=bars.find(bar=>bar.ev.some(e=>e.bus===k));
      acc.entry[c].push(first?first.b+1:null);
    });
    // Compare the first Hook and first Drop: which buses play at all, per bar.
    const span=label=>{ const i=bars.findIndex(b=>b.section===label); if(i<0) return [];
      const r=[]; for(let j=i;j<bars.length && bars[j].section===label;j++) r.push(bars[j]); return r; };
    const hook=span('Hook'), drop=span('Drop');
    const active=group=>channels.map((c,k)=>group.filter(b=>b.ev.some(e=>e.bus===k)).length/Math.max(1,group.length));
    if(hook.length && drop.length) {
      const h=active(hook), d=active(drop);
      acc.hookBuses.push(h.filter(x=>x>0).length);
      acc.dropBuses.push(d.filter(x=>x>0).length);
      channels.forEach((c,k)=>{ if(d[k]>0 && h[k]===0) acc.newInDrop[c]=(acc.newInDrop[c]||0)+1; });
    }
    // Lead: distinct 2-bar windows (position+pitch) inside each full 8-bar phrase.
    for(let p=0;p+8<=BARS;p+=8) {
      const wins=new Set();
      for(let w=0;w<4;w++) {
        const notes=events.filter(e=>e.bus===6 && e.at>=(p+2*w)*16 && e.at<(p+2*w+2)*16)
          .map(e=>(e.at%32)+':'+e.note).join(',');
        if(notes) wins.add(notes);
      }
      if(wins.size) acc.leadDistinct2bar.push(wins.size);
      // Share of lead onsets in windows 2-4 that repeat window 1 exactly (offset, pitch).
      const win=w=>events.filter(e=>e.bus===6 && e.at>=(p+2*w)*16 && e.at<(p+2*w+2)*16).map(e=>(e.at%32)+':'+e.note);
      const first=new Set(win(0));
      if(first.size) for(let w=1;w<4;w++) for(const n of win(w)) { acc.leadRepeat=(acc.leadRepeat||[0,0]); acc.leadRepeat[1]++; if(first.has(n)) acc.leadRepeat[0]++; }
      // Bass: distinct one-bar rhythm+interval patterns in the phrase.
      const bb=new Set();
      for(let b=p;b<p+8;b++) {
        const pat=bars[b].ev.filter(e=>e.bus===4).map(e=>(e.at%16)+':'+((e.note-bars[b].bassRoot+120)%12)).join(',');
        if(pat) bb.add(pat);
      }
      if(bb.size) acc.bassDistinctBars.push(bb.size);
    }
    for(const bar of bars) for(const e of bar.ev) {
      if(e.bus===4) { const iv=(e.note-bar.bassRoot+120)%12; acc.bassIntervals[iv]=(acc.bassIntervals[iv]||0)+1; }
      if(e.bus===2 && (e.name==='Closed'||e.name==='Open')) acc.hatLevels.add(e.level.toFixed(3));
    }
    acc.fillsOutsideBuild.push(bars.filter(b=>b.section!=='Build' && b.ev.filter(e=>e.name==='Snare' && e.at%16>=10).length>=3).length);
    acc.vocalBarShare.push(bars.filter(b=>b.ev.some(e=>e.bus===8)).length/BARS);
    // Chord stab: spread of per-note level within one stab (0 = all equal).
    const stabs={};
    for(const e of events) if(e.bus===5) (stabs[e.at]??=[]).push(e.level);
    for(const lv of Object.values(stabs)) if(lv.length>1) acc.stabVelocitySpread.push(Math.max(...lv)-Math.min(...lv));
    for(const lv of Object.values(stabs)) if(lv.length>2) { acc.stabEqual=(acc.stabEqual||[0,0]); acc.stabEqual[1]++; if(Math.max(...lv)-Math.min(...lv)<1e-9) acc.stabEqual[0]++; }
  }
  const s=presets[name];
  const sixteenth=15/s.bpm*1000;
  const kickHz=kicks[s.kit], kickMidi=12*Math.log2(kickHz/440)+69;
  const pcDist=(a,b)=>{ const d=((a-b)%12+12)%12; return Math.min(d,12-d); };
  const tonicCents=Math.round(100*Math.min(...[-24,-12,0,12,24].map(o=>Math.abs(kickMidi-(s.tonic+o+36)))));
  const fifthCents=Math.round(100*Math.min(...[-24,-12,0,12,24].map(o=>Math.abs(kickMidi-(s.tonic+7+o+36)))));
  const totalBass=Object.values(acc.bassIntervals).reduce((a,b)=>a+b,0);
  out.presets[name]={
    bpm:s.bpm,key:names[s.tonic]+' '+s.scale,kit:s.kit,arrangement:s.arrangement,
    swingMs:s.swing,swingPercent:+(100*(sixteenth+s.swing)/(2*sixteenth)).toFixed(1),
    kick:{hz:kickHz,nearestNote:names[Math.round(kickMidi)%12],centsFromTonic:tonicCents,centsFromFifth:fifthCents},
    sectionBars:Object.fromEntries(Object.entries(acc.sectionBars).map(([k,v])=>[k,+mean(v).toFixed(1)])),
    longestKicklessBars:Math.max(...acc.kicklessBars),
    longestKicklessSec:+(Math.max(...acc.kicklessBars)*240/s.bpm).toFixed(1),
    firstDropSec:+mean(acc.firstDropSec).toFixed(1),
    dropsPer128Bars:+mean(acc.dropsPer128).toFixed(2),
    barsPerMusicalIdea:+mean(acc.barsPerIdea).toFixed(1),
    entryBarMedian:Object.fromEntries(Object.entries(acc.entry).map(([k,v])=>{const f=v.filter(x=>x!==null).sort((a,b)=>a-b);return [k,f.length?f[f.length>>1]:null];})),
    hookActiveBuses:+mean(acc.hookBuses).toFixed(2),dropActiveBuses:+mean(acc.dropBuses).toFixed(2),
    busesNewInDrop:acc.newInDrop,
    leadDistinct2barPer8:+mean(acc.leadDistinct2bar).toFixed(2),
    leadOnsetsRepeatingFirst2Bars:acc.leadRepeat?+(100*acc.leadRepeat[0]/acc.leadRepeat[1]).toFixed(1):null,
    stabsWithEqualNoteLevelsPct:acc.stabEqual?+(100*acc.stabEqual[0]/acc.stabEqual[1]).toFixed(1):null,
    bassDistinctBarsPer8:+mean(acc.bassDistinctBars).toFixed(2),
    bassIntervalShare:Object.fromEntries(Object.entries(acc.bassIntervals).sort((a,b)=>b[1]-a[1])
      .map(([k,v])=>[k,+(100*v/totalBass).toFixed(1)])),
    distinctHatLevels:acc.hatLevels.size,
    rollBarsOutsideBuildPer128:+mean(acc.fillsOutsideBuild).toFixed(2),
    vocalBarShare:+mean(acc.vocalBarShare).toFixed(2),
    stabNoteLevelSpreadMax:+Math.max(...acc.stabVelocitySpread,0).toFixed(4)
  };
  process.stderr.write(name+'\n');
}
console.log(JSON.stringify(out,null,1));
