'use strict';

// solo each mixer channel through the shipped engine and measure its share of the first drop phrase.
// sidechain timing is unchanged by soloing. node research/fable/scripts/stems.cjs
const {core,render,dB,mean,f,spectrum,rate}=require('./lib.cjs');
const picks=[['Deep House',71],['Piano House',71],['Tech House',71],['Afro House',71],['Garage',71],['Hard Party',71]];
console.log('preset,channel,RMS dBFS (drop phrase),re kick dB,peak dBFS,side/mid dB,centroid Hz,% of stem energy above 6 kHz');

for(const [name,seed] of picks) {
  const full=render(name,seed,48);
  const d0=full.rows.findIndex(r=>r.section==='Drop');
  let kick=null;

  for(let k=0;k<9;k++) {
    const r=render(name,seed,d0+8,{mask:1<<k,keep:true});
    const rows=r.rows.slice(d0,d0+8);
    const rms=dB(mean(rows.map(x=>x.power)));

    if (k===0) {
      kick=rms;
    }

    const mono=new Float64Array(8*r.bar_frames);
    for(let i=0;i<mono.length;i++) mono[i]=(r.left[d0*r.bar_frames+i]+r.right[d0*r.bar_frames+i])/2;
    const sp=spectrum(mono);
    let tot=0,cen=0,hi=0;

    for(let b=1;b<sp.power.length;b++) {
      const hz=sp.hz(b);
      tot+=sp.power[b];
      cen+=sp.power[b]*hz;

      if (hz>6000) {
        hi+=sp.power[b];
      }
    }

    const side=mean(rows.map(x=>x.side)),mid=mean(rows.map(x=>x.mid));
    console.log([name,core.channels[k],f(rms),f(rms-kick),f(Math.max(...rows.map(x=>x.peak))),mid>1e-12?f(dB(side)-dB(mid)):'—',tot>1e-12?f(cen/tot,0):'—',tot>1e-12?f(100*hi/tot,1):'—'].join(','));
  }
}
