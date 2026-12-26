'use strict';

// measure any audio file with the same yardstick as the engine probes, so a released record can sit beside a Houser render.
//   node research/fable/scripts/reference.cjs track.wav [more files]
// needs FFmpeg. reads the whole file, reports the loudest 15 s as "peak section".
const {spawnSync}=require('node:child_process');
const {rate,splitter,dB,f,spectrum,third_octaves,slope,loudness}=require('./lib.cjs');
const files=process.argv.slice(2);

if (!files.length) {
  console.error('give one or more audio files.');
  process.exit(1);
}

console.log('file,seconds,integrated LUFS,LRA LU,true peak dBTP,short-term max LUFS,peak-to-loudness dB,peak section: RMS dBFS,crest dB,<60 Hz re 60-150 dB,>6 kHz re 60-150 dB,side/mid dB,L/R correlation,per-Hz slope 100 Hz-4 kHz dB/oct,4-16 kHz dB/oct,63 Hz re 1 kHz third-octave dB,8 kHz re 1 kHz dB');

for(const file of files) {
  const run=spawnSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-ac','2','-ar',String(rate),'pipe:1'],{maxBuffer:1<<30});

  if (run.status!==0) {
    console.error(String(run.stderr));
    continue;
  }

  const n=run.stdout.length/8,L=new Float32Array(n),R=new Float32Array(n);
  for(let i=0;i<n;i++) {L[i]=run.stdout.readFloatLE(i*8);R[i]=run.stdout.readFloatLE(i*8+4);}
  const lu=loudness(L,R);
  // loudest 15 s window, 1 s hop
  const sec=Math.floor(n/rate),e=new Float64Array(sec);
  for(let s=0;s<sec;s++) {let a=0;for(let i=s*rate;i<(s+1)*rate;i++) a+=L[i]*L[i]+R[i]*R[i];e[s]=a;}
  let best=0,best_e=-1;
  const w=Math.min(15,sec);

  for(let s=0;s+w<=sec;s++) {
    let a=0;
    for(let k=0;k<w;k++) a+=e[s+k];

    if (a>best_e) {
      best_e=a;
      best=s;
    }
  }

  const a=best*rate,b=(best+w)*rate,split=splitter([60,150,500,2000,6000]),band=new Float64Array(6);
  let s=0,pk=0,mid=0,side=0,xy=0,xx=0,yy=0;
  const mono=new Float64Array(b-a);

  for(let i=a;i<b;i++) {
    const m=(L[i]+R[i])/2,d=(L[i]-R[i])/2;
    mono[i-a]=m;
    s+=(L[i]*L[i]+R[i]*R[i])/2;
    pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));
    mid+=m*m;
    side+=d*d;
    xy+=L[i]*R[i];
    xx+=L[i]*L[i];
    yy+=R[i]*R[i];
    const o=split(m);
    for(let k=0;k<6;k++) band[k]+=o[k]*o[k];
  }

  const t=third_octaves(spectrum(mono)),at=hz=>t.reduce((p,c)=>Math.abs(Math.log2(c.hz/hz))<Math.abs(Math.log2(p.hz/hz))?c:p).db;
  const rms=dB(s/(b-a));

  console.log([
    file.split('/').pop(),sec,f(lu.I),f(lu.LRA),f(lu.TP),f(lu.Smax),f(lu.TP-lu.I),f(rms),f(2*dB(pk)-rms),f(dB(band[0])-dB(band[1])),f(dB(band[5])-dB(band[1])),
    f(dB(side)-dB(mid)),f(xy/Math.sqrt(xx*yy),2),f(slope(t,100,4000)-3,2),f(slope(t,4000,16000)-3,2),f(at(63)-at(1000)),f(at(8000)-at(1000))
  ].join(','));
}
