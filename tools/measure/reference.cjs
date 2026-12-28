'use strict';

// measures a finished track and a Houser style the same way, side by side: loudness, tone, punch, width, pumping, groove and arrangement.
//
//   node tools/measure/reference.cjs track.mp3 [more.wav ...] [--style "Pop House"] [--seeds 9,21,71] [--bars 104] [--json]
//
// the files are decoded with ffmpeg in memory.
// nothing of them is kept, sent anywhere or built into Houser.
// it finds the tempo and the downbeat itself, so it wants dance music with a steady kick between 110 and 140 BPM.
const {spawnSync}=require('node:child_process'), path=require('node:path');
const {core,rate,dB,mean,median,settings,render,k_weight,loudness_of,ebur128,spectrum,band}=require('#meter');

function decode(file) {
  const run=spawnSync('ffmpeg',['-v','error','-i',file,'-map','0:a:0','-ac','2','-ar',String(rate),'-f','f32le','-'],{maxBuffer:1<<30});

  if (run.status) {
    throw new Error(file+': '+run.stderr);
  }

  const all=new Float32Array(run.stdout.buffer,run.stdout.byteOffset,run.stdout.length>>2), n=all.length>>1;
  const L=new Float32Array(n), R=new Float32Array(n);
  for(let i=0;i<n;i++) { L[i]=all[2*i];R[i]=all[2*i+1]; }
  return {L,R};
}

// second-order filters, run twice for 24 dB an octave.
function filter(x,kind,hz) {
  const w=2*Math.PI*hz/rate, a=Math.sin(w)/Math.SQRT2, c=Math.cos(w), high=kind==='high';
  const b1=high?-(1+c):1-c, b0=high?(1+c)/2:(1-c)/2, a0=1+a, a1=-2*c, a2=1-a;
  let y=x;

  for(let pass=0;pass<2;pass++) {
    const out=new Float32Array(y.length);
    let x1=0,x2=0,y1=0,y2=0;

    for(let i=0;i<y.length;i++) {
      const v=(b0*y[i]+b1*x1+b0*x2-a1*y1-a2*y2)/a0;
      x2=x1;
      x1=y[i];
      y2=y1;
      y1=v;
      out[i]=v;
    }

    y=out;
  }

  return y;
}

const between=(x,lo,hi)=>filter(filter(x,'high',lo),'low',hi);

// power of a signal in slices of `hop` samples.
function envelope(x,hop) {
  const out=new Float64Array(Math.floor(x.length/hop));
  for(let k=0;k<out.length;k++) { let s=0; for(let i=k*hop;i<(k+1)*hop;i++) s+=x[i]*x[i]; out[k]=s/hop; }
  return out;
}

const hop=96; // 2 ms
const rise=env=>env.map((v,i)=>i<4?0:Math.max(0,Math.sqrt(v)-Math.sqrt(env[i-4])));

// tempo and the first downbeat, from the kick, the clap and where the arrangement changes.
function align(mono) {
  const kick=rise(envelope(filter(mono,'low',110),hop)), clap=rise(envelope(between(mono,1200,6000),hop));
  const comb=(on,period,phase)=>{ let s=0,n=0; for(let t=phase;t<on.length-1;t+=period) { const i=Math.floor(t),f=t-i; s+=on[i]*(1-f)+on[i+1]*f; n++; } return s/n; };
  const wide=new Float64Array(kick.length); // forgiving to a hundredth of a second
  for(let i=5;i<kick.length-5;i++) for(let k=-5;k<=5;k++) wide[i]+=kick[i+k]*(1-Math.abs(k)/6);
  let best=[-1];

  const search=(lo,hi,step)=>{
    for(let bpm=lo;bpm<=hi;bpm+=step) {
      const period=60/bpm*rate/hop;

      for(let p=0;p<period;p+=2) {
        const v=comb(wide,period,p);

        if (v>best[0]) {
          best=[v,bpm,p];
        }
      }
    }
  };

  search(110,140,.05);
  search(best[1]-.05,best[1]+.05,.005);
  const bpm=Math.round(best[1]*100)/100, beat=60/bpm*rate/hop;
  // the backbeat says which beats are even, the big changes which bar is first.
  const strength=[0,1].map(o=>comb(clap,beat*2,best[2]+o*beat)), odd=strength[1]>strength[0]?0:1;
  const loud=envelope(mono,hop), first=best[2]+odd*beat;
  let pick=[-1];

  for(const shift of [0,2]) {
    const bars=[];
    for(let t=first+shift*beat;t+beat*4<=loud.length;t+=beat*4) bars.push(dB(mean([...loud.subarray(Math.floor(t),Math.floor(t+beat*4))])));
    const change=bars.map((v,i)=>i?Math.min(12,Math.abs(v-bars[i-1])):0).sort((a,b)=>b-a).slice(0,6).reduce((a,b)=>a+b,0);

    if (change>pick[0]) {
      pick=[change,first+shift*beat];
    }
  }

  let start=pick[1];
  while(start>=beat*4) start-=beat*4;
  return {bpm,start:start*hop,bar:beat*4*hop};
}

function study(L,R,grid) {
  const n=L.length, mono=new Float32Array(n), side=new Float32Array(n);
  for(let i=0;i<n;i++) { mono[i]=(L[i]+R[i])/2;side[i]=(L[i]-R[i])/2; }
  const {bpm,start,bar}=grid||align(mono), count=Math.floor((n-start)/bar), at=b=>Math.max(0,Math.round(start+b*bar));
  const kl=k_weight(L), kr=k_weight(R), whole=ebur128(L,R);
  const loud=Array.from({length:count},(_,b)=>loudness_of(kl,kr,at(b),at(b+1)));
  const low=filter(mono,'low',110), lows=Array.from({length:count},(_,b)=>dB(mean([...envelope(low.subarray(at(b),at(b+1)),480)])));
  // full bars: the loud ones that have their low end.
  const top=[...loud].sort((a,b)=>b-a)[Math.floor(count*.1)], bass=[...lows].sort((a,b)=>b-a)[Math.floor(count*.1)];
  const full=loud.map((v,b)=>v>top-3 && lows[b]>bass-4?b:-1).filter(b=>b>=0);
  // tone: third octaves of the full bars, against their own total.
  const centres=[31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500];
  const tone=new Float64Array(centres.length), wide=new Float64Array(centres.length);

  for(const b of full) {
    const m=spectrum(L,R,at(b),at(b+1)), s=spectrum(L,R,at(b),at(b+1),true);
    centres.forEach((hz,i)=>{ const lo=hz*2**(-1/6),hi=hz*2**(1/6); tone[i]+=band(m,lo,hi);wide[i]+=band(s,lo,hi); });
  }

  const total=tone.reduce((a,b)=>a+b,0);
  // punch: peak against average in each band, and how hard a bar's middle band ducks under the kick.
  const bands={sub:[25,90],low:[90,250],mid:[250,2000],high:[2000,6000],air:[6000,14000]}, crest={}, fold={}, width={};

  for(const [name,[lo,hi]] of Object.entries(bands)) {
    const x=between(mono,lo,hi), y=between(side,lo,hi), env=envelope(x,hop);
    crest[name]=median(full.map(b=>{ let p=0,s=0; for(let i=at(b);i<at(b+1);i++) { p=Math.max(p,Math.abs(x[i]));s+=x[i]*x[i]; } return 20*Math.log10(p)-dB(s/(at(b+1)-at(b))); }));
    let m=0,s=0;
    for(const b of full) for(let i=at(b);i<at(b+1);i++) { m+=x[i]*x[i];s+=y[i]*y[i]; }
    width[name]=dB(s/m);
    // one average beat in 64 slices, and onsets on a grid of 96 to the bar.
    const beat=new Float64Array(64), on=rise(env), steps=new Float64Array(96);
    for(const b of full) for(let i=0;i<256;i++) { const k=Math.floor((start+(b+i/256)*bar)/hop); beat[i%64]+=env[Math.max(0,Math.min(env.length-1,k))]; }
    for(const b of full) { const from=Math.max(0,Math.floor((start+b*bar)/hop)), to=Math.floor((start+(b+1)*bar)/hop); for(let k=from;k<to;k++) { const pos=((k*hop-start)/bar-b)*96; steps[((Math.round(pos)%96)+96)%96]+=on[k]||0; } }
    fold[name]={beat:Array.from(beat,v=>dB(v/full.length/4)),steps:Array.from(steps,v=>v/full.length)};
  }

  const peak=full.map(b=>{ let p=0,s=0; for(let i=at(b);i<at(b+1);i++) { p=Math.max(p,Math.abs(L[i]),Math.abs(R[i]));s+=(L[i]*L[i]+R[i]*R[i])/2; } return 20*Math.log10(p)-dB(s/(at(b+1)-at(b))); });

  return {
    bpm,
    count,
    whole,
    loud,
    lows,
    full,
    centres,
    tone:Array.from(tone,v=>dB(v/total)),
    width:{...width,all:dB(wide.reduce((a,b)=>a+b,0)/total)},
    crest:{...crest,all:median(peak)},
    fold,
    full_loud:mean(full.map(b=>loud[b]))
  };
}

module.exports={decode,align,study,filter,between,envelope,rise,hop};

if (require.main!==module) {
  return;
}

const args=process.argv.slice(2), option=(name,fallback)=>{
  const i=args.indexOf('--'+name);

  if (i<0) {
    return fallback;
  }

  return args.splice(i,2)[1];
};

const style=option('style','Pop House'), seeds=option('seeds','9,21,71').split(',').map(Number), bars=+option('bars',104);
const json=args.includes('--json'), files=args.filter(a=>!a.startsWith('--'));
const rows=files.map(file=>({name:path.basename(file).replace(/\.\w+$/,'').slice(0,22),...(({L,R})=>study(L,R))(decode(file))}));

for(const seed of style==='none'?[]:seeds) {
  const config=settings(style,seed,core.stage_names), take=render(config,bars);
  rows.push({name:style.slice(0,12)+' '+seed,...study(take.L,take.R,{bpm:config.bpm,start:take.at(0),bar:take.at(1)-take.at(0)})});
}

if (json) {
  console.log(JSON.stringify(rows));
  return;
}

const line=(label,f)=>console.log(label.padEnd(20)+rows.map(r=>String(f(r)).padStart(24)).join(''));
const fix=(v,d=1)=>v.toFixed(d);
line('',r=>r.name);
line('tempo',r=>fix(r.bpm,2));
line('bars',r=>r.count+' ('+r.full.length+' full)');
line('loudness LUFS',r=>r.whole.lufs);
line('loudest 3 s',r=>r.whole.short_max);
line('full bars LUFS',r=>fix(r.full_loud));
line('true peak dBTP',r=>r.whole.true_peak);
for(const k of ['all','sub','low','mid','high','air']) line('crest '+k+' dB',r=>fix(r.crest[k]));
for(const k of ['all','sub','low','mid','high','air']) line('side/mid '+k+' dB',r=>fix(r.width[k]));
console.log('tone, dB of the whole in each third octave');
rows[0].centres.forEach((hz,i)=>line('  '+hz+' Hz',r=>fix(r.tone[i])));
