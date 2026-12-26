'use strict';

// the recorded vocal bank and how the arranger uses it. node research/fable/scripts/vocals.cjs
const {core,capture,dB,mean,median,f,fft}=require('./lib.cjs');
const map=core.recording_map(),bank=core.studio_bank(),sr=44100;
const rows=[];

for(const [id,clip] of Object.entries(bank)) {
  const x=clip.left;
  let pk=0,s=0;
  for(const v of x) {pk=Math.max(pk,Math.abs(v));s+=v*v;}
  // active level: mean square over 20 ms frames within 30 dB of the loudest.
  const w=882,frames=[];
  for(let i=0;i+w<=x.length;i+=w) {let e=0;for(let j=i;j<i+w;j++) e+=x[j]*x[j];frames.push(e/w);}
  const mx=Math.max(...frames),act=frames.filter(e=>e>mx*.001),sorted=[...frames].sort((a,b)=>a-b);
  const n=1<<16,re=new Float64Array(n),im=new Float64Array(n);
  re.set(x.subarray(0,Math.min(n,x.length)));
  fft(re,im);
  let tot=0,sib=0,low=0,air=0,pres=0;

  for(let k=1;k<n/2;k++) {
    const p=re[k]*re[k]+im[k]*im[k],hz=k*sr/n;
    tot+=p;

    if (hz>=5000&&hz<10000) {
      sib+=p;
    }

    if (hz<120) {
      low+=p;
    }

    if (hz>=10000) {
      air+=p;
    }

    if (hz>=2000&&hz<5000) {
      pres+=p;
    }
  }

  const act_sorted=[...act].sort((a,b)=>a-b);

  rows.push({
    id,
    words:map[id].words,
    sec:x.length/sr,
    peak:2*dB(pk),
    active:dB(mean(act)),
    crest:2*dB(pk)-dB(mean(act)),
    range:dB(act_sorted[Math.floor(act_sorted.length*.95)])-dB(act_sorted[Math.floor(act_sorted.length*.1)]),
    floor:dB(sorted[Math.floor(sorted.length*.05)]),
    sib:dB(sib/tot),
    low:dB(low/tot),
    air:dB(air/tot),
    pres:dB(pres/tot)
  });
}

const col=k=>rows.map(r=>r[k]),q=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.floor(p*(xs.length-1))];
console.log('metric,min,10th pct,median,90th pct,max');

for(const [k,label] of [
  ['sec','clip length s'],['peak','peak dBFS'],['active','active RMS dBFS'],['crest','crest dB'],['range','10th-95th pct level range within a clip dB'],
  ['floor','quietest 5% of frames dBFS'],['low','share below 120 Hz dB'],['pres','share 2-5 kHz dB'],['sib','share 5-10 kHz dB'],['air','share above 10 kHz dB']
]) {
  const xs=col(k);
  console.log([label,f(Math.min(...xs)),f(q(xs,.1)),f(median(xs)),f(q(xs,.9)),f(Math.max(...xs))].join(','));
}

console.log('clips,'+rows.length+',distinct lyrics,'+new Set(rows.map(r=>r.words.toLowerCase())).size);

// usage across the first 72 bars of each factory preset, seeds 0-23.
console.log('\npreset,set chosen most,sets seen,median shift st,vocal onsets per 8 bars: Groove,Hook,Lift,Response,Dub,Break,Build,Drop,median steps from drop downbeat to first vocal,% of drops with a vocal ending within the last bar before the downbeat,distinct clips per 72 bars,distinct lyrics per 72 bars,% of bars with singing');

for(const name of Object.keys(core.presets)) {
  const per={},phr={},sets={},shifts=[],firsts=[],clips=[],lyrics=[],cover=[];
  let pre=0,drops=0;

  for(let seed=0;seed<24;seed++) {
    const {s,events,beats}=capture(name,seed,72);
    const set=core.studio_set(s);
    sets[set.title]=(sets[set.title]||0)+1;
    shifts.push(Math.abs(set.shift));
    const v=events.filter(e=>e.bus===8);
    clips.push(new Set(v.map(e=>e.take?.id)).size);
    lyrics.push(new Set(v.map(e=>e.name)).size);
    const sung=new Set();
    for(const e of v) {const sec=beats[e.at>>2].section;per[sec]=(per[sec]||0)+1;for(let t=e.at;t<e.at+e.gate;t+=1) sung.add(Math.floor(t/16));}
    cover.push(100*sung.size/72);
    for(let b=0;b<72;b++) {const sec=beats[b*4].section;phr[sec]=(phr[sec]||0)+1/8;}

    for(let b=1;b<72;b++) {
      if (beats[b*4].section==='Drop'&&beats[b*4-4].section!=='Drop') {
        drops++;
        const at=b*16,next=v.find(e=>e.at>=at);

        if (next) {
          firsts.push(next.at-at);
        }

        if (v.some(e=>{const end=e.at+e.gate;return end>at-16&&end<=at+1;})) {
          pre++;
        }
      }
    }
  }

  const top=Object.entries(sets).sort((a,b)=>b[1]-a[1])[0];

  console.log([
    name,top[0]+' ('+top[1]+'/24)',Object.keys(sets).length,f(median(shifts),0),
    ...['Groove','Hook','Lift','Response','Dub','Break','Build','Drop'].map(k=>phr[k]?f((per[k]||0)/phr[k],2):'—'),
    f(median(firsts),0),f(100*pre/drops,0),f(median(clips),0),f(median(lyrics),0),f(mean(cover),0)
  ].join(','));
}
