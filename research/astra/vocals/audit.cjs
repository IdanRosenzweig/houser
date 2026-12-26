'use strict';

// run "node research/astra/vocals/audit.cjs > .../results.json".
const {capture,replies}=require('#music_study');
const {make_bank,make_singer}=require('#core');
const {landmarks,hook,vocals,time}=require('./vocals.cjs');
const fs=require('node:fs'), path=require('node:path');
const assert=require('node:assert/strict');
const rate=48000;
const styles=['Deep House','Piano House','Afro House','Garage','Acid House','Tech House'];
const conditions=['stock','selective','replies'];
const audio_seeds=[96,108,118,159];
const bank=make_bank(rate);

// tap the lead immediately after fader, kick ducking and vocal ducking. the normal effects and master processing still run but follow this tap.
const {read_source:read}=require('#paths');
const engine=read('engine.js'), anchor='const lead=(L[6]+R[6])';
assert.equal(engine.split(anchor).length,2,'Check the location of the analysis tap');
const make_engine=Function('make_singer','make_score','tap',[read('synth.js'),engine.replace(anchor,'tap(frame,L[6],R[6]);'+anchor),'return create_houser;'].join('\n'));

function audio(sheet,events,clips) {
  const first=Math.round(rate*128*15/sheet.s.bpm), total=Math.round(rate*256*15/sheet.s.bpm);
  const active=new Uint8Array(total);

  for(const c of clips) {
    for(let i=0;i<c.env.length;i++) {
      if (c.env[i]>=10**(-24/20)) {
        active.fill(1,Math.round(rate*(c.start+i*.01)),Math.round(rate*Math.min(c.end,c.start+(i+1)*.01)));
      }
    }
  }

  let all=0,during=0;

  function tap(i,l,r) {
    if (i<first) {
      return;
    }

    const q=l*l+r*r;
    all+=q;

    if (active[i]) {
      during+=q;
    }
  }

  function replay(s,hit,apply,beat) {
    let step=0,index=0;

    function play_step() {
      if (step%4===0) {
        beat(sheet.beats[step>>2]);
      }

      while(events[index]?.at===step) {
        const e=events[index++];
        hit(e.name,e.bus,e.level,e.pan,e.note,e.gate,e.lag,e.accent,e.slide,e.take);
      }

      step++;
    }

    return {play_step,control:()=>false};
  }

  const gen=make_engine(make_singer,replay,tap)(rate,sheet.s,()=>{},bank);
  gen.render(new Float32Array(total),new Float32Array(total));
  assert.equal(gen.stats().dropped,0);
  assert(Number.isFinite(all) && all>0);
  return {all,during};
}

function evaluate(style,seed) {
  const sheet=capture(style,seed,16), clips=landmarks(sheet), edges=clips.flatMap(c=>c.edges);
  const {s}=sheet;
  const active=(c,t,threshold)=>t>=c.start && t<c.end && c.env[Math.floor((t-c.start)*100)]>=10**(threshold/20);
  const original=JSON.stringify(sheet.events);
  const sets=[sheet.events,vocals(sheet),replies(sheet)];
  const attacks=sets.map(events=>events.filter(e=>e.bus===6 && hook(sheet,e)).map(e=>time(s,e)));
  const count=(ts,pred)=>ts.filter(pred).length;
  const gated=t=>clips.some(c=>t>=c.start && t<c.end);
  const near=t=>edges.some(x=>t>=x-.09 && t<x+.1);
  const during=threshold=>t=>clips.some(c=>active(c,t,threshold));
  const [stock,trial]=attacks;
  assert.deepEqual(sets[0].filter(e=>e.bus!==6),sets[1].filter(e=>e.bus!==6));
  assert.equal(count(trial,near),0);
  assert(sets[1].every((e,i)=>!i || e.at>=sets[1][i-1].at));
  assert.equal(JSON.stringify(sheet.events),original);

  const row={
    hooks:1,
    clips:clips.length,
    edges:edges.length,
    stock:stock.length,
    clips_with_lead:count(clips,c=>stock.some(t=>t>=c.start && t<c.end)),
    clips_with_lead_over_activity:count(clips,c=>stock.some(t=>active(c,t,-24))),
    gated:count(stock,gated),
    active30:count(stock,during(-30)),
    active24:count(stock,during(-24)),
    active18:count(stock,during(-18)),
    outside_gate_near_rise:count(stock,t=>near(t)&&!gated(t)),
    close:count(stock,near),
    kept:trial.length,
    selective_gated:count(trial,gated),
    replies:attacks[2].length,
    replies_gated:count(attacks[2],gated),
    replies_close:count(attacks[2],near),
    expected_close_if_random:count(stock,near)*trial.length/stock.length
  };

  if (audio_seeds.includes(seed)) {
    const power=sets.map(events=>audio(sheet,events,clips));
    row.power=Object.fromEntries(conditions.map((k,i)=>[k,power[i]]));
  }

  return row;
}

const sum=(obj,row)=>{for(const [key,v] of Object.entries(row)) obj[key]=(obj[key]||0)+v;};
const round=x=>Number(x.toFixed(2));
const by_style={},total={},renders=[];

for(const style of styles) {
  const bucket=by_style[style]={};

  for(let seed=96;seed<160;seed++) {
    const {power,...row}=evaluate(style,seed);
    sum(bucket,row);
    sum(total,row);

    if (power) {
      renders.push({style,seed,power});
    }
  }

  bucket.expected_close_if_random=round(bucket.expected_close_if_random);
}

total.expected_close_if_random=round(total.expected_close_if_random);

const db=(value,ref)=>{
  if (!ref) {
    return value?'silent reference':'both silent';
  }

  return value?round(10*Math.log10(value/ref)):'silent trial';
};

const pooled={};
for(const name of conditions) for(const {power} of renders) sum(pooled[name]??={},power[name]);

function difference(power) {
  return Object.fromEntries(conditions.slice(1).map(name=>[name,{
    during_db:db(power[name].during,power.stock.during),
    rest_db:db(power[name].all-power[name].during,power.stock.all-power.stock.during),
    hook_db:db(power[name].all,power.stock.all)
  }]));
}

console.log(JSON.stringify({
  seeds:[96,159],
  total,
  by_style,
  audio:{audio_seeds,pooled:difference(pooled),per_hook:renders.map(({style,seed,power})=>({style,seed,...difference(power)}))}
},null,2));
