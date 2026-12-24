'use strict';
// The drop controls: style, strength, length, build-up and how often.
const test=require('node:test'), assert=require('node:assert/strict');
const {configuration,presets,trackBeat,stages,stageNames,dropChoices,dropStyles,makeScore,compositionBars,createHouser,makeBank}=require('../tools/core.cjs');
const settings=(name,seed,values={})=>({...configuration(name),seed,stages:stages(stageNames),...values});
function play(config,bars,cues={}) {
  const events=[], beats=[];
  let step=0;
  const score=makeScore(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent,take});
  },()=>{},info=>beats.push(structuredClone(info)));
  for(;step<bars*16;step++) {
    if(cues[step]) score.control(cues[step]);
    score.playStep();
  }
  const bar=b=>beats[b*4], starts=[];
  for(let b=0;b<bars;b++) if(bar(b).section==='Drop' && (!b || bar(b-1).section!=='Drop')) starts.push(b);
  const length=from=>{ let b=from; while(b<bars && bar(b).section==='Drop') b++; return b-from; };
  return {events,beats,bar,starts,length,in:(from,n,keep=()=>true)=>events.filter(e=>e.bar>=from && e.bar<from+n && keep(e))};
}
const kinds=dropChoices.dropStyle.filter(name=>name!=='Auto');

test('every kind of drop is described and plays its own notes in every style',()=>{
  assert.deepEqual(Object.keys(dropStyles),dropChoices.dropStyle);
  for(const name in presets) {
    const seen=new Map();
    for(const dropStyle of kinds) {
      const {starts,in:hits,bar}=play(settings(name,31,{dropStyle}),64), at=starts[0];
      assert(at>0,name+' '+dropStyle);
      assert.equal(bar(at).stage.drop.style,dropStyle);
      const tune=JSON.stringify(hits(at,4,e=>e.bus<8).map(e=>[e.bar-at,e.step,e.name,e.note]));
      assert(!seen.has(tune),name+': '+dropStyle+' is '+seen.get(tune));
      seen.set(tune,dropStyle);
      // Whatever the kind, it lands with a kick, a bass note and an impact.
      for(const keep of [e=>/Kick$/.test(e.name),e=>e.bus===4,e=>e.name==='Impact',e=>e.name==='Boom'])
        assert(hits(at,1,e=>e.step===0 && keep(e)).length,name+' '+dropStyle+' lands without '+keep);
    }
  }
});

test('each kind of drop does what its description says',()=>{
  for(const name of ['Deep House','Garage','Piano House','Hard Party']) {
    const take=dropStyle=>{ const p=play(settings(name,31,{dropStyle}),64); return {...p,at:p.starts[0]}; };
    const kicks=e=>/Kick$/.test(e.name), chords=e=>e.bus===5, lead=e=>e.bus===6;
    let d=take('Classic');
    assert(!d.in(d.at,1,chords).length && !d.in(d.at,2,lead).length,name+' Classic');
    d=take('Slam');
    assert(d.in(d.at,1,e=>chords(e) && e.step===0).length>=3,name+' Slam');
    // The riff is on the lead, or on the chords where the lead is turned off.
    const tune=presets[name].mix.lead>=15?lead:chords;
    assert(new Set(d.in(d.at,2,tune).map(e=>e.bar+':'+e.step)).size>=4,name+' Slam has no riff');
    d=take('Anthem');
    assert(d.in(d.at,1,e=>chords(e) && e.gate>5).length>=8,name+' Anthem');
    d=take('Bassline');
    assert(!d.in(d.at,4,lead).length && d.in(d.at,2,e=>e.bus===4).length>=11,name+' Bassline');
    d=take('Rolling');
    assert.equal(d.in(d.at+1,1,e=>e.bus===4).length,12,name+' Rolling');
    d=take('Stutter');
    assert(new Set(d.in(d.at,1,chords).map(e=>e.step)).size>=11,name+' Stutter');
    d=take('Half-time');
    assert.deepEqual(d.in(d.at+1,1,kicks).map(e=>e.step),[0,10],name+' Half-time');
    assert.deepEqual(d.in(d.at+1,1,e=>/Clap$/.test(e.name)).map(e=>e.step),[8],name+' Half-time');
    // Then the beat of the track is back, whatever its kick is.
    const beat=trackBeat(settings(name,31)).rows;
    assert.deepEqual(d.in(d.at+4,1,kicks).map(e=>e.step),beat[0].flatMap((v,i)=>v?[i]:[]),name+' Half-time stays slow');
    assert.deepEqual([4,12],d.in(d.at+4,1,e=>/Clap$/.test(e.name)).map(e=>e.step).filter(q=>q%4===0),name+' Half-time stays slow');
    d=take('Drums');
    assert(!d.in(d.at+1,3,e=>chords(e)||lead(e)).length && d.in(d.at+1,1,e=>/Conga$/.test(e.name)).length>=3,name+' Drums');
    d=take('Fake-out');
    assert(!d.in(d.at,1,e=>e.step>=4 && e.step!==12 && e.bus<8).length,name+' Fake-out is not silent');
    assert(d.in(d.at+1,1,e=>e.name==='Boom').length && d.in(d.at+1,1,chords).length,name+' Fake-out');
  }
});

test('length, build-up and how often shape the form',()=>{
  for(const name in presets) {
    for(const dropBars of ['4','8','16','32']) {
      const p=play(settings(name,31,{dropBars}),128);
      assert.equal(p.length(p.starts[0]),+dropBars,name+' length '+dropBars);
    }
    for(const dropBuild of ['8','16','24']) {
      const p=play(settings(name,31,{dropBuild}),160), at=p.starts[0];
      let b=at; while(['Break','Build'].includes(p.bar(b-1).section)) b--;
      assert.equal(at-b,+dropBuild,name+' build-up '+dropBuild);
    }
    const count=dropEvery=>play(settings(name,31,{dropEvery}),320).starts.length;
    const n=dropChoices.dropEvery.map(count);
    assert.equal(n[0],0,name);
    for(let k=1;k<n.length;k++) assert(n[k]>n[k-1],name+' '+n);
  }
});

test('the countdown names the next drop and the bar it lands on',()=>{
  for(const values of [{},{dropEvery:'Rare'},{dropEvery:'Constant',dropBars:'4'},{dropBars:'32',dropBuild:'24'}]) for(const name of ['Garage','Beach']) {
    const p=play(settings(name,8,values),200), last=p.starts.at(-1);
    for(let b=0;b<last;b++) {
      const next=p.bar(b).stage.drop;
      if(p.bar(b).section==='Drop') continue;
      const at=p.starts.find(x=>x>b);
      assert.equal(b+next.in,at,name+' '+JSON.stringify(values)+' bar '+b);
      assert.equal(next.style,p.bar(at).stage.drop.style);
    }
  }
  assert.equal(play(settings('Garage',8,{dropEvery:'None'}),8).bar(3).stage.drop,null);
});

test('a drop can be cued with or without a build-up, in any form',()=>{
  for(const dropEvery of dropChoices.dropEvery) for(const name of ['Deep House','Tech House']) {
    let p=play(settings(name,5,{dropEvery}),60,{[5*16+3]:{jump:'Drop'}});
    assert.equal(p.starts[0],6,name+' '+dropEvery);
    assert(p.length(6)>=8 && p.length(6)<=16);
    p=play(settings(name,5,{dropEvery}),60,{[5*16+3]:{jump:'Build'}});
    assert.equal(p.bar(6).section,'Break');
    assert.equal(p.bar(10).section,'Build');
    assert.equal(p.starts[0],14,name+' '+dropEvery);
  }
});

test('the controls work while it plays, and the note display follows them',()=>{
  const cues={[20*16+5]:{live:{dropEvery:'Often',dropBars:'8'}},[41*16+2]:{live:{dropStyle:'Stutter',dropPower:100}},
    [70*16+9]:{live:{dropEvery:'None'}},[90*16]:{live:{dropEvery:'Constant',dropBars:'32',dropStyle:'Rolling'}}};
  for(const name of ['Garage','Piano House','Relaxing Beach']) {
    const p=play(settings(name,23),160,cues);
    for(let i=0;i<20;i++) {
      const plan=compositionBars(configuration(),p.beats[i*32+31]).map(b=>b.events);
      const played=Array.from({length:8},(_,b)=>p.events.filter(e=>e.bar===i*8+b).map(({bar,take,...e})=>e));
      // The last step of a phrase is played after its final report.
      assert.equal(JSON.stringify(plan),JSON.stringify(played),name+' phrase '+(i+1));
    }
    assert(p.starts.some(b=>b>=98),name+' found no drop after they were turned back on');
  }
});

test('strength sets how far a drop stands above what comes before it',()=>{
  const rate=16000, bank=makeBank(rate);
  for(const name of ['Deep House','Garage','Hard Party']) {
    const lift=dropPower=>{
      const config=settings(name,21,{dropPower,dropStyle:'Slam'}), sections=[], bars=play(config,72).starts[0]+6;
      const engine=createHouser(rate,config,m=>{ if(m.section && m.beat===0) sections.push(m.section); },bank);
      const n=Math.round(rate*240/config.bpm), L=new Float32Array(n*bars), R=new Float32Array(L.length);
      for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));
      const level=(from,to)=>{ let sum=0; for(let i=Math.round(from*n);i<Math.round(to*n);i++) sum+=L[i]*L[i]+R[i]*R[i]; return 10*Math.log10(sum/(to-from)); };
      const d=sections.indexOf('Drop'), h=sections.indexOf('Break')-4;
      return {hook:level(d,d+4)-level(h,h+4),build:level(d,d+1)-level(d-1,d-.25)};
    };
    const [none,some,full]=[0,50,100].map(lift);
    assert(some.hook>none.hook+.2 && full.hook>some.hook+.2,name+' '+JSON.stringify([none,some,full]));
    // Measured up to the silence, which is one beat long at any strength.
    assert(full.build>none.build+1,name+' build '+none.build+' '+full.build);
  }
});
