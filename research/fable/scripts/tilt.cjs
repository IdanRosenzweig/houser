'use strict';

// long-term spectrum of the first drop phrase, as a per-Hz slope comparable with Pestana et al. 2013 (about -5 dB/octave from 100 Hz to 4 kHz for chart singles), plus third-octave levels for plotting. node research/fable/scripts/tilt.cjs
const {core,render,spectrum,third_octaves,slope,f}=require('./lib.cjs');
const rows=[];
console.log('preset,seed,per-Hz slope 100 Hz-4 kHz dB/oct,per-Hz slope 4-16 kHz dB/oct,per-Hz slope 100 Hz-10 kHz dB/oct,level at 63 Hz re 1 kHz third-octave dB,level at 8 kHz re 1 kHz dB,level at 12.5 kHz re 1 kHz dB');

for(const name of Object.keys(core.presets)) {
  for(const seed of [71,5]) {
    const r=render(name,seed,48,{keep:true}),d0=r.rows.findIndex(x=>x.section==='Drop');
    const mono=new Float64Array(8*r.bar_frames);
    for(let i=0;i<mono.length;i++) mono[i]=(r.left[d0*r.bar_frames+i]+r.right[d0*r.bar_frames+i])/2;
    const b=third_octaves(spectrum(mono)),at=hz=>b.reduce((a,c)=>Math.abs(Math.log2(c.hz/hz))<Math.abs(Math.log2(a.hz/hz))?c:a).db;
    console.log([name,seed,f(slope(b,100,4000)-3,2),f(slope(b,4000,16000)-3,2),f(slope(b,100,10000)-3,2),f(at(63)-at(1000)),f(at(8000)-at(1000)),f(at(12500)-at(1000))].join(','));

    if (seed===71) {
      rows.push([name,...b.map(x=>f(x.db-at(1000)))]);
    }

    if (!rows.hz) {
      rows.hz=b.map(x=>f(x.hz,0));
    }
  }
}

console.log('\nthird-octave levels re 1 kHz (seed 71)\nHz,'+rows.hz.join(','));
for(const r of rows) console.log(r.join(','));
