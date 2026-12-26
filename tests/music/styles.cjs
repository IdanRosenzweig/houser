'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,channels,configuration,make_score,composition_bars,dj_modes,stages,stage_names,make_bank,studio_bank,create_houser}=require('#core');
const full=(name,seed=21,more={})=>({...configuration(name),seed,stages:stages(stage_names),...more});

function play(config,bars,act=()=>{}) {
  const events=[], beats=[];
  let step=0;

  const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
    events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
  },()=>{},info=>{
    if (!info.beat) {
      beats.push(structuredClone(info));
    }
  });

  for(;step<bars*16;step++) { act(step,score); score.play_step(); }
  return {events,beats};
}

test('every style has its own mixer and its own sound',()=>{
  const names=Object.keys(presets), dB=v=>v?Math.max(-24,20*Math.log10(v/100)):-24;

  for(const name of names) {
    assert.deepEqual(Object.keys(presets[name].mix),channels,name);
    assert(Object.values(presets[name].mix).every(v=>Number.isInteger(v) && v>=0 && v<=100),name);
    assert(presets[name].mix.kick && presets[name].mix.bass && presets[name].mix.voice,name+' lacks a part every style needs');
  }

  for(const a of names) {
    for(const b of names) {
      if (a<b) {
        // how far apart two mixers are, in dB over the parts, kick taken out.
        const apart=channels.slice(1).map(c=>(dB(presets[a].mix[c])-dB(presets[a].mix.kick))-(dB(presets[b].mix[c])-dB(presets[b].mix.kick)));
        const far=Math.sqrt(apart.reduce((s,x)=>s+x*x,0)/apart.length);
        assert(far>2.5,a+' and '+b+' mixers are '+far.toFixed(1)+' dB apart');
        const sound=['energy','space','echo','pump','tone','width'].reduce((s,k)=>s+Math.abs(presets[a][k]-presets[b][k]),0)/6;
        assert(sound>5,a+' and '+b+' sound settings are '+sound.toFixed(1)+' apart');
      }
    }
  }
});

test('a style leaves out the parts its genre does without',()=>{
  const off=name=>channels.filter(c=>!presets[name].mix[c]);
  assert.deepEqual(off('Acid House'),['chords','lead','pad']);
  for(const name of ['Tech House','Garage','Hard Beach']) assert.deepEqual(off(name),['lead','pad'],name);
  assert.deepEqual(off('Hard Party'),['chords','pad']);
  assert.deepEqual(off('Piano House'),['lead']);
  assert.deepEqual(off('Party'),['pad']);
});

test('a breakdown is always carried by a part that can be heard',()=>{
  for(const name of Object.keys(presets)) {
    for(const seed of [21,71]) {
      const config=full(name,seed), {events,beats}=play(config,64);

      for(const [bar,info] of beats.entries()) {
        if (['Break','Build'].includes(info.section)) {
          const heard=events.filter(e=>e.bar<=bar && e.bar>=bar-1 && e.bus!==8 && e.level>0 && config.mix[channels[e.bus]]>0);
          assert(heard.length>0,name+' seed '+seed+' is silent at bar '+(bar+1));
        }
      }
    }
  }
});

test('the kind of drop left on Auto suits the parts that are on',()=>{
  for(const name of Object.keys(presets)) {
    for(const seed of [3,21,71]) {
      const config=full(name,seed), {beats}=play(config,144);

      for(const info of beats) {
        const style=info.stage?.drop?.style;

        if (style==='Anthem' || style==='Stutter') {
          assert(config.mix.chords>=40,name+' '+style+' without chords');
        }

        if (style==='Drums') {
          assert(config.mix.perc>=40,name+' '+style+' without percussion');
        }
      }
    }
  }
});

test('turning a part on or off while it plays keeps the note display true',()=>{
  const config=full('Garage'), {events,beats}=play(config,48,(step,score)=>{
    if (step===21*16+5) {
      score.control({live:{mix:{...config.mix,chords:0}}});
    }

    if (step===34*16+9) {
      score.control({live:{mix:{...config.mix,pad:60}}});
    }
  });

  for(let i=0;i<6;i++) {
    const plan=composition_bars(configuration(),beats[i*8+7]);
    const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,...e})=>e));
    assert.deepEqual(plan.map(b=>b.events.map(({take,...e})=>e)),played,'phrase '+(i+1));
  }
});

test('an Auto set that names a lead or chords for a style turns that part on',()=>{
  for(const [mode,{tracks}] of Object.entries(dj_modes)) {
    for(const [name,own] of Object.entries(tracks||{})) {
      const mix={...presets[name].mix,...own.mix};

      if (own.instrument) {
        assert(mix.lead>0,mode+': '+name+' names a lead nobody hears');
      }

      if (own.keysound) {
        assert(mix.chords>0,mode+': '+name+' names chords nobody hears');
      }
    }
  }
});

test('in the whole engine every build climbs and every drop stands clear of it',()=>{
  const rate=16000, waves=make_bank(rate);

  for(const name of ['Garage','Tech House','Acid House','Relaxing Beach','Party']) {
    const config=full(name), sections=[], size=Math.round(rate*240/config.bpm), L=new Float32Array(size*60), R=new Float32Array(size*60);

    const engine=create_houser(rate,config,m=>{
      if (m.section && m.beat===0) {
        sections.push(m.section);
      }
    },{...waves,recordings:make_bank(rate,studio_bank(config)).recordings});

    // the band alone: a long sung line can fill a build from its first bar.
    engine.control({mask:255});
    for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));
    const power=(a,b)=>{ let p=0; for(let i=Math.round(a*size);i<Math.round(b*size);i++) p+=L[i]**2+R[i]**2; return p/(b-a); };
    const loud=b=>Math.max(power(b,b+.5),power(b+.5,b+1)), drop=sections.indexOf('Drop');
    assert(loud(drop-1)>1.8*loud(drop-4),name+' build does not climb');
    assert(power(drop,drop+.25)>3*power(drop-.25,drop),name+' has no gap before the downbeat');
    assert(power(drop,drop+8)>1.6*power(drop-8,drop),name+' drop is no louder than its breakdown');
  }
});
