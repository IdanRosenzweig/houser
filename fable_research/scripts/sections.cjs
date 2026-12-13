'use strict';
// Section-by-section scorecard for every factory preset.
// node fable_research/scripts/sections.cjs > fable_research/data/sections.csv
const {core,render,dB,mean,f,spectrum,thirdOctaves,slope,loudness,rate}=require('./lib.cjs');
const seeds=[21,71,8123,5], bars=72;
const names=Object.keys(core.presets);
const avg=(rows,key)=>dB(mean(rows.map(key)));
console.log('preset,seed,section,occurrence,bars,rms,sub60,b60_150,b150_500,b500_2k,b2k_6k,b6k_up,width,crest');
const summary=[];
for(const name of names) for(const seed of seeds) {
  const r=render(name,seed,bars,{keep:true});
  // Group consecutive bars of one section.
  const groups=[];
  for(const row of r.rows) {
    const g=groups.at(-1);
    if(g && g.section===row.section && row.phraseBar!==1) g.rows.push(row);
    else groups.push({section:row.section,rows:[row]});
  }
  const seen={};
  for(const g of groups) {
    const n=seen[g.section]=(seen[g.section]||0)+1;
    const rms=avg(g.rows,x=>x.power), peak=Math.max(...g.rows.map(x=>x.peak));
    g.rms=rms;g.bands=g.rows[0].bands.map((_,k)=>avg(g.rows,x=>x.bandPower[k]));
    g.width=dB(mean(g.rows.map(x=>x.side)))-dB(mean(g.rows.map(x=>x.mid)));
    console.log([name,seed,g.section,n,g.rows.length,f(rms),...g.bands.map(x=>f(x)),f(g.width),f(peak-rms)].join(','));
  }
  const first=s=>groups.find(g=>g.section===s);
  const groove=first('Groove'),hook=first('Hook'),brk=first('Break'),build=first('Build'),drop=first('Drop');
  const before=groups[groups.indexOf(brk)-1];
  // Tilt and loudness over the first drop phrase and over the whole render.
  const d0=drop.rows[0].bar-1, mono=new Float64Array(8*r.barFrames);
  for(let i=0;i<mono.length;i++) mono[i]=(r.left[d0*r.barFrames+i]+r.right[d0*r.barFrames+i])/2;
  const bands=thirdOctaves(spectrum(mono));
  const lufs=loudness(r.left,r.right);
  const dropL=loudness(r.left.subarray(d0*r.barFrames,(d0+8)*r.barFrames),r.right.subarray(d0*r.barFrames,(d0+8)*r.barFrames));
  summary.push({name,seed,bpm:r.config.bpm,dropBar:d0+1,
    dropVsGroove:drop.rms-groove.rms,dropVsBefore:drop.rms-before.rms,
    dropHiVsBefore:dB(mean(drop.rows.map(x=>x.bandPower[4]+x.bandPower[5])))-dB(mean(before.rows.map(x=>x.bandPower[4]+x.bandPower[5]))),
    dropWidthVsBefore:drop.width-before.width,
    breakVsBefore:brk.rms-before.rms,
    buildRise:build.rows.at(-1).rms-brk.rows[0].rms,
    buildLastVsDrop:build.rows.at(-1).rms-drop.rms,
    hi:drop.bands[5]-drop.bands[1],sub:drop.bands[0]-drop.bands[1],width:drop.width,
    tilt:slope(bands,100,10000),I:lufs.I,LRA:lufs.LRA,TP:lufs.TP,dropI:dropL.I,crest:Math.max(...drop.rows.map(x=>x.peak))-drop.rms});
}
const out=process.stderr;
out.write('\npreset,seed,bpm,firstDropBar,drop-groove dB,drop-preBreak dB,drop-preBreak >2k dB,drop-preBreak width dB,break-preBreak dB,build last-first dB,build last-drop dB,>6k minus 60-150 dB,<60 minus 60-150 dB,drop side/mid dB,drop tilt dB/oct (pink=0),integrated LUFS,LRA,dBTP,drop LUFS,drop crest dB\n');
for(const s of summary) out.write([s.name,s.seed,s.bpm,s.dropBar,f(s.dropVsGroove),f(s.dropVsBefore),f(s.dropHiVsBefore),f(s.dropWidthVsBefore),
  f(s.breakVsBefore),f(s.buildRise),f(s.buildLastVsDrop),f(s.hi),f(s.sub),f(s.width),f(s.tilt,2),f(s.I),f(s.LRA),f(s.TP),f(s.dropI),f(s.crest)].join(',')+'\n');
