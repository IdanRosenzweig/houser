'use strict';

// offline only. compile a private copy of the two live functions with one controllable oscillator start and a pre-limiter peak meter.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {capture}=require('#music_study');
const {make_score,make_singer,create_houser,make_bank}=require('#core');
const {read_source:source}=require('#paths');

function inject(src,from,to) {
  assert.equal(src.split(from).length,2,'Check the instrumentation against '+from);
  return src.replace(from,to);
}

const synth=inject(source('synth.js'),'v.y=v.z=0;',`
  v.y=v.z=0;
  if(bus===4 && trial.rotate) {
    assert(r1===1 && r2===1);
    const cycles=freq*trial.rotate/1000;
    v.x=v.y=v.z=2048*(Math.ceil(cycles)-cycles);
  }`);

const gate=inject(source('engine.js'),'hit(name,bus,level,pan,note,gate,lag,accent,slide,step_frames);',`
  if(bus===4 && trial.start===frame) {
    assert(frame===last_kick && !lag && !slide && note===trial.note);
    assert(name==='Sub'||name==='Velvet');
    trial.count++;
    lag=trial.delay/1000;
    trial.rotate=trial.phase;
  }
  hit(name,bus,level,pan,note,gate,lag,accent,slide,step_frames);
  trial.rotate=0;`);

const engine=inject(gate,'const wanted=peak>0.87?',`
  if(frame>=trial.start) {
    trial.pre=Math.max(trial.pre,peak);
    if(peak>0.87) trial.over++;
  }
  const wanted=peak>0.87?`);

const trial={};
const run=Function('make_score','make_singer','assert','trial',synth+'\n'+engine+'\nreturn create_houser;')(make_score,make_singer,assert,trial);
const rate=48000,bank=make_bank(rate);
const db_power=x=>10*Math.log10(x);
const db_amp=x=>20*Math.log10(x);

// two-pole 110 Hz Butterworth low-pass, streaming from the beginning of the song.
function measure(l,r,start) {
  const t=Math.tan(Math.PI*110/rate),a=1/(1+Math.SQRT2*t+t*t);
  const b=t*t*a,c=2*(t*t-1)*a,d=(1-Math.SQRT2*t+t*t)*a;
  let p=0,q=0,head=0,beat=0,peak=0;

  for(let i=0;i<l.length;i++) {
    const x=(l[i]+r[i])*.5,y=b*x+p;
    p=2*b*x-c*y+q;
    q=b*x-d*y;

    if (i<start) {
      continue;
    }

    if (i-start<.160*rate) {
      head+=y*y;
    }

    beat+=y*y;
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
  }

  assert([head,beat,peak,trial.pre].every(x=>Number.isFinite(x) && x>0));
  return {head:db_power(head),beat:db_power(beat),peak:db_amp(peak),pre:db_amp(trial.pre),over:trial.over};
}

function render(s,event,delay,phase,verify=false) {
  const frame=i=>Math.round(i*rate*15/s.bpm);
  const length=frame(event.at+4);
  Object.assign(trial,{note:event.note,start:frame(event.at),count:0,delay,phase,pre:0,over:0,rotate:0});

  function audio(factory) {
    const player=factory(rate,s,()=>{},bank);
    const l=new Float32Array(length),r=l.slice();
    player.render(l,r);
    assert.equal(player.stats().dropped,0);
    return [l,r];
  }

  const [l,r]=audio(run);
  assert.equal(trial.count,1);

  if (verify) {
    const [a,b]=audio(create_houser);
    assert(l.every((v,i)=>v===a[i] && r[i]===b[i]),'Zero intervention changed the stock output');
  }

  return measure(l,r,trial.start);
}

function summary(rows,arm) {
  const diff=metric=>rows.map(row=>row[arm][metric]-row.stock[metric]).sort((a,b)=>a-b);
  const med=xs=>(xs[(xs.length-1)>>1]+xs[xs.length>>1])/2;
  const head=diff('head'),beat=diff('beat');

  return {
    n:rows.length,
    up:head.filter(n=>n>0).length,
    delta160ms:[head[0],med(head),head.at(-1)],
    delta_beat:med(beat),
    max_delta_peak:diff('peak').at(-1),
    loudest_peak:Math.max(...rows.map(row=>row[arm].peak)),
    max_delta_pre_limiter:diff('pre').at(-1),
    over_threshold:rows.filter(row=>row[arm].over>0).length
  };
}

const results={};

for(const name of ['Relaxing Beach','Relaxing Party']) {
  const groups={};

  for(let seed=96;seed<160;seed++) {
    const {events,s}=capture(name,seed,8);
    const kicks=new Set(events.filter(e=>e.name==='SoftKick').map(e=>e.at));
    const first=new Map();

    for(const e of events) {
      if (e.bus===4 && !e.lag && !e.slide && kicks.has(e.at) && [29,31,33,34,36].includes(e.note) && !first.has(e.note)) {
        first.set(e.note,e);
      }
    }

    for(const [note,event] of first) {
      const rows=groups[note]??=[];
      const stock=render(s,event,0,0,!rows.length);
      const delay4=render(s,event,4,0);
      const row={stock,delay4};

      if (note===31) {
        row.phase4=render(s,event,0,4);
        row.phase2=render(s,event,0,2);
      }

      rows.push(row);
    }
  }

  results[name]={};

  for(const [note,rows] of Object.entries(groups)) {
    const arms=Object.keys(rows[0]).filter(a=>a!=='stock');
    results[name][note]={stock_over_threshold:rows.filter(r=>r.stock.over>0).length,...Object.fromEntries(arms.map(arm=>[arm,summary(rows,arm)]))};
  }
}

console.log(JSON.stringify(results,(_,v)=>typeof v==='number'?+v.toFixed(3):v,2));
