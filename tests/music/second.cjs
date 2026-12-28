'use strict';

// the "second" stage: when a song drops again, the drop has grown. the "blend" stage: a track is mixed into one whose key it fits.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {plans,presets,configuration,make_score,stages,stage_names,vocal_key,studio_set,studio_sets,dj_preset,dj_modes,dj_names,plan_set,fresh_seed,key_steps,ai_config,ai_track}=require('#core');
const names=Object.keys(presets), without=stage_names.filter(name=>name!=='second');
const full=(name,seed,on=stage_names,more={})=>vocal_key({...configuration(name),seed,stages:stages(on),...more});

function play(config,bars=104) {
  const events=[], sections=[];
  let at=0;

  const score=make_score(config,(name,bus,level,pan,note,gate,lag,accent,slide,take)=>events.push({bar:at>>4,step:at%16,name,bus,level,note,gate,take}),()=>{},beat=>{
    if (!beat.beat) {
      sections.push(beat.section);
    }
  });

  for(;at<bars*16;at++) score.play_step();
  const drops=sections.map((name,bar)=>name==='Drop' && sections[bar-1]!=='Drop'?bar:-1).filter(bar=>bar>=0 && bar+8<=bars);
  return {events,sections,drops};
}

const songs=names.flatMap(name=>[3,21].map(seed=>({name,seed,now:play(full(name,seed)),old:play(full(name,seed,without))})));

test('the second drop keeps the first one whole and adds to it, in every style',()=>{
  for(const {name,seed,now} of songs) {
    const label=name+' '+seed;
    assert(now.drops.length>1,label);
    const [a,b]=now.drops, ids=from=>now.events.filter(e=>e.bar>=from && e.bar<from+8 && e.bus<8);
    const key=(e,from)=>[e.bar-from,e.step,e.bus,e.note].join(), first=ids(a), second=ids(b), has=new Set(second.map(e=>key(e,b)));
    const tune=first.filter(e=>e.bus>3), kept=tune.filter(e=>has.has(key(e,a))).length/tune.length;
    assert(kept>.88,label+' keeps '+kept.toFixed(2));
    assert(second.length>first.length*1.05,label+' '+first.length+' then '+second.length);
    assert(second.length<first.length*1.6,label+' '+first.length+' then '+second.length);
  }
});

test('nothing changes before the second drop, and the singer sings the same',()=>{
  for(const {name,seed,now,old} of songs) {
    const until=events=>events.filter(e=>e.bar<now.drops[1]), voice=events=>events.filter(e=>e.bus===8);
    assert.deepEqual(until(now.events),until(old.events),name+' '+seed);
    assert.deepEqual(voice(now.events),voice(old.events),name+' '+seed);
    assert.deepEqual(now.sections,old.sections,name+' '+seed);
  }
});

test('the silence before the second drop is still one beat',()=>{
  for(const {name,seed,now} of songs) {
    const band=now.events.filter(e=>e.bar===now.drops[1]-1 && e.step>=12 && e.bus!==8);
    assert.equal(band.length,0,name+' '+seed+' '+band.map(e=>e.name));
  }
});

test('what is added stays in the key and off the notes the chord cannot take',()=>{
  const scales={Major:[0,2,4,5,7,9,11],Minor:[0,2,3,5,7,8,10],Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10],Phrygian:[0,1,3,5,7,8,10]};
  let out=0, all=0;

  for(const {name,seed,now,old} of songs) {
    const config=full(name,seed), before=new Set(old.events.map(e=>[e.bar,e.step,e.bus,e.name,e.note].join()));

    for(const e of now.events) {
      if (e.note && e.bus>=5 && e.bus<8 && !before.has([e.bar,e.step,e.bus,e.name,e.note].join())) {
        all++;

        if (!scales[config.scale].includes(((e.note-config.tonic)%12+12)%12)) {
          out++;
        }

        assert(e.note>=48 && e.note<=93,name+' '+e.name+' '+e.note);
      }
    }
  }

  // borrowed chords are part of some progressions.
  assert(all>1000 && out/all<.08,out+' of '+all);
});

test('every style says how its drop grows, and not all in the same way',()=>{
  const ways=['over','strings','rise','drums','bass'];
  for(const name of names) assert(plans[name].grow.length && plans[name].grow.every(way=>ways.includes(way)),name);
  assert(new Set(names.map(name=>[...plans[name].grow].sort().join())).size>=7);
});

test('key_steps counts round the circle of fifths, relative keys included',()=>{
  const key=(tonic,scale)=>({tonic,scale});
  assert.equal(key_steps(key(0,'Major'),key(9,'Minor')),0);
  assert.equal(key_steps(key(0,'Major'),key(2,'Dorian')),0);
  assert.equal(key_steps(key(0,'Major'),key(7,'Mixolydian')),0);
  assert.equal(key_steps(key(0,'Major'),key(4,'Phrygian')),0);
  assert.equal(key_steps(key(9,'Minor'),key(4,'Minor')),1);
  assert.equal(key_steps(key(5,'Minor'),key(0,'Minor')),1);
  assert.equal(key_steps(key(0,'Major'),key(6,'Major')),6);
});

// as the app runs it: new tracks have every part of the engine.
function tour(mode,seed,on,tracks=24) {
  const dress=config=>vocal_key({...config,stages:stages(on)});
  let now=dress({...dj_preset({seed},dj_names(mode)[0],mode),seed}), plan=plan_set(now,{},{interval:90,mode});
  const steps=[], hooks=[studio_set(now).id];

  for(let i=0;i<tracks;i++) {
    const to={...dj_preset(now,plan.queue[0],mode),stages:stages(on)};
    to.seed=fresh_seed(to,plan.sung||[],(now.seed*31+i*7919+1)>>>0,now);
    const next=dress(to);
    steps.push(key_steps(now,next));
    now=next;
    plan=plan_set(now,plan);
    hooks.push(studio_set(now).id);
  }

  return {steps,hooks};
}

test('tracks mixed one into the next are in related keys, and no hook comes back soon',()=>{
  const share=on=>{
    const all=Object.keys(dj_modes).flatMap(mode=>[3,71].flatMap(seed=>tour(mode,seed,on).steps));
    return {near:all.filter(x=>x<2).length/all.length,far:all.filter(x=>x>2).length/all.length};
  };

  const now=share(stage_names), before=share(stage_names.filter(name=>name!=='blend'));
  assert(now.near>.65,'related: '+now.near.toFixed(2));
  assert(now.far<.08,'far apart: '+now.far.toFixed(2));
  assert(before.near<.4,'related without it: '+before.near.toFixed(2));

  for(const mode of Object.keys(dj_modes)) {
    const {hooks}=tour(mode,25,stage_names);
    hooks.forEach((id,i)=>assert(!hooks.slice(Math.max(0,i-16),i).includes(id),mode+' '+id));
  }
});

test('a hook a person pinned stays, whatever the key before it',()=>{
  const from=full('Deep House',3), pinned={...configuration('Pop House'),stages:stages(stage_names),session_id:'putit'};
  assert.equal(fresh_seed(pinned,[],77,from),77);
  assert.equal(ai_config(ai_track({style:'Pop House',hook:'putit'}),{seed:5,from}).session_id,'putit');
});
