'use strict';

// section-by-section scorecard for every factory preset. node research/fable/scripts/sections.cjs > research/fable/data/sections.csv
const {core,render,dB,mean,f,spectrum,third_octaves,slope,loudness,rate}=require('./lib.cjs');
const seeds=[21,71,8123,5], bars=72;
const names=Object.keys(core.presets);
const avg=(rows,key)=>dB(mean(rows.map(key)));
console.log('preset,seed,section,occurrence,bars,rms,sub60,b60_150,b150_500,b500_2k,b2k_6k,b6k_up,width,crest');
const summary=[];

for(const name of names) {
  for(const seed of seeds) {
    const r=render(name,seed,bars,{keep:true});
    // group consecutive bars of one section.
    const groups=[];

    for(const row of r.rows) {
      const g=groups.at(-1);

      if (g && g.section===row.section && row.phrase_bar!==1) {
        g.rows.push(row);

      } else {
        groups.push({section:row.section,rows:[row]});
      }
    }

    const seen={};

    for(const g of groups) {
      const n=seen[g.section]=(seen[g.section]||0)+1;
      const rms=avg(g.rows,x=>x.power), peak=Math.max(...g.rows.map(x=>x.peak));
      g.rms=rms;
      g.bands=g.rows[0].bands.map((_,k)=>avg(g.rows,x=>x.band_power[k]));
      g.width=dB(mean(g.rows.map(x=>x.side)))-dB(mean(g.rows.map(x=>x.mid)));
      console.log([name,seed,g.section,n,g.rows.length,f(rms),...g.bands.map(x=>f(x)),f(g.width),f(peak-rms)].join(','));
    }

    const first=s=>groups.find(g=>g.section===s);
    const groove=first('Groove'),hook=first('Hook'),brk=first('Break'),build=first('Build'),drop=first('Drop');
    const before=groups[groups.indexOf(brk)-1];
    // tilt and loudness over the first drop phrase and over the whole render.
    const d0=drop.rows[0].bar-1, mono=new Float64Array(8*r.bar_frames);
    for(let i=0;i<mono.length;i++) mono[i]=(r.left[d0*r.bar_frames+i]+r.right[d0*r.bar_frames+i])/2;
    const bands=third_octaves(spectrum(mono));
    const lufs=loudness(r.left,r.right);
    const drop_l=loudness(r.left.subarray(d0*r.bar_frames,(d0+8)*r.bar_frames),r.right.subarray(d0*r.bar_frames,(d0+8)*r.bar_frames));

    summary.push({
      name,
      seed,
      bpm:r.config.bpm,
      drop_bar:d0+1,
      drop_vs_groove:drop.rms-groove.rms,
      drop_vs_before:drop.rms-before.rms,
      drop_hi_vs_before:dB(mean(drop.rows.map(x=>x.band_power[4]+x.band_power[5])))-dB(mean(before.rows.map(x=>x.band_power[4]+x.band_power[5]))),
      drop_width_vs_before:drop.width-before.width,
      break_vs_before:brk.rms-before.rms,
      build_rise:build.rows.at(-1).rms-brk.rows[0].rms,
      build_last_vs_drop:build.rows.at(-1).rms-drop.rms,
      hi:drop.bands[5]-drop.bands[1],
      sub:drop.bands[0]-drop.bands[1],
      width:drop.width,
      tilt:slope(bands,100,10000),
      I:lufs.I,
      LRA:lufs.LRA,
      TP:lufs.TP,
      drop_i:drop_l.I,
      crest:Math.max(...drop.rows.map(x=>x.peak))-drop.rms
    });
  }
}

const out=process.stderr;
out.write('\npreset,seed,bpm,first_drop_bar,drop-groove dB,drop-preBreak dB,drop-preBreak >2k dB,drop-preBreak width dB,break-preBreak dB,build last-first dB,build last-drop dB,>6k minus 60-150 dB,<60 minus 60-150 dB,drop side/mid dB,drop tilt dB/oct (pink=0),integrated LUFS,LRA,dBTP,drop LUFS,drop crest dB\n');

for(const s of summary) out.write([
  s.name,s.seed,s.bpm,s.drop_bar,f(s.drop_vs_groove),f(s.drop_vs_before),f(s.drop_hi_vs_before),f(s.drop_width_vs_before),
  f(s.break_vs_before),f(s.build_rise),f(s.build_last_vs_drop),f(s.hi),f(s.sub),f(s.width),f(s.tilt,2),f(s.I),f(s.LRA),f(s.TP),f(s.drop_i),f(s.crest)
].join(',')+'\n');
