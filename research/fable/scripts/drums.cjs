'use strict';

// spectral and temporal facts about the synthesized one-shots, and how each kit's kick pitch relates to the key of the presets that use it. node research/fable/scripts/drums.cjs
const {core,rate,dB,f,spectrum,get_bank,biquad}=require('./lib.cjs');
const drums=get_bank().drums;
console.log('hit,length ms,time to -20 dB ms,spectral centroid Hz,85% rolloff Hz,% energy above 8 kHz,% energy below 120 Hz,peak above 1 kHz re full peak dB');

for(const [name,data] of Object.entries(drums)) {
  const pad=new Float64Array(1<<17);
  pad.set(data.subarray(0,Math.min(data.length,1<<17)));
  const re=pad.slice(),im=new Float64Array(pad.length);
  require('./lib.cjs').fft(re,im);
  let tot=0,cen=0,hi=0,lo=0;
  const P=[];

  for(let k=1;k<pad.length/2;k++) {
    const p=re[k]*re[k]+im[k]*im[k],hz=k*rate/pad.length;
    P.push(p);
    tot+=p;
    cen+=p*hz;

    if (hz>8000) {
      hi+=p;
    }

    if (hz<120) {
      lo+=p;
    }
  }

  let acc=0,roll=0;

  for(let k=0;k<P.length;k++) {
    acc+=P[k];

    if (acc>=.85*tot) {
      roll=(k+1)*rate/pad.length;
      break;
    }
  }

  // envelope: last time the 5 ms RMS is within 20 dB of its maximum
  const w=Math.round(.005*rate);
  let mx=0,last=0;
  const env=[];
  for(let s=0;s+w<=data.length;s+=w>>1) {let e=0;for(let i=s;i<s+w;i++) e+=data[i]*data[i];env.push(e/w);mx=Math.max(mx,e/w);}

  env.forEach((e,i)=>{
    if (e>mx*.01) {
      last=i;
    }
  });

  const h1=biquad(1000,'high'),h2=biquad(1000,'high');
  let ph=0,pf=0;
  for(const x of data) {ph=Math.max(ph,Math.abs(h2(h1(x))));pf=Math.max(pf,Math.abs(x));}
  console.log([name,f(data.length/rate*1000,0),f(last*(w>>1)/rate*1000,0),f(cen/tot,0),f(roll,0),f(100*hi/tot,1),f(100*lo/tot,1),f(20*Math.log10(ph/pf))].join(','));
}

// kick pitch over time from zero crossings of a 150 Hz low-passed copy.
console.log('\nkick,Hz at 10-40 ms,Hz at 60-140 ms,Hz at 150-300 ms');
const pitch={};

for(const kit of ['Soft','Classic','Hard','Jack']) {
  const d=drums[kit+'Kick'],lp=biquad(150,'low'),lp2=biquad(150,'low'),y=Float64Array.from(d,x=>lp2(lp(x)));

  const hz=(a,b)=>{
    let c=0,first=-1,last_z=-1;

    for(let i=Math.round(a*rate)+1;i<Math.round(b*rate);i++) {
      if (y[i-1]<=0&&y[i]>0) {
        if (first<0) {
          first=i;

        } else {
          c++;
        }

        last_z=i;
      }
    }

    return c?c*rate/(last_z-first):NaN;
  };

  pitch[kit]=hz(.15,.3);
  console.log([kit+'Kick',f(hz(.01,.04)),f(hz(.06,.14)),f(pitch[kit])].join(','));
}

console.log('\npreset,kit,kick tail Hz,key,nearest tonic-triad note,offset cents,nearest scale note,offset cents,bass root on I Hz');
const keys=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const scales={Minor:[0,2,3,5,7,8,10],Major:[0,2,4,5,7,9,11],Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10],Phrygian:[0,1,3,5,7,8,10]};

for(const [name,p] of Object.entries(core.presets)) {
  const k=pitch[p.kit],midi=69+12*Math.log2(k/440);

  const near=set=>{
    let best;

    for(const d of set) {
      for(let o=-1;o<=1;o++) {
        const m=Math.round(midi/12)*12+((p.tonic+d)%12)+12*o-12*(Math.round(midi/12)*12%12?0:0);

        for(const cand of [m-12,m,m+12]) {
          const c=100*(midi-cand);

          if (!best||Math.abs(c)<Math.abs(best.c)) {
            best={c,pc:((cand%12)+12)%12};
          }
        }
      }
    }

    return best;
  };

  const sc=scales[p.scale],triad=near([sc[0],sc[2],sc[4]]),scale=near(sc);
  const root_midi=29+((p.tonic-29)%12+12)%12;
  console.log([name,p.kit,f(k),keys[p.tonic]+' '+p.scale,keys[triad.pc],f(triad.c,0),keys[scale.pc],f(scale.c,0),f(440*2**((root_midi-69)/12))].join(','));
}
