'use strict';

// the "flow" stage: the build plays in full up to one beat of silence before the drop, and a track that is mixed in brings its music up instead of starting all of it on one beat.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {plans,presets,configuration,stages,stage_names,vocal_key,dj_preset,make_score,make_bank,create_houser,composition_bars,with_modes}=require('#core');
const names=Object.keys(presets), without=stage_names.filter(name=>name!=='flow');

function play(config,bars,cue) {
  const events=[], beats=[];
  let at=0;
  const score=with_modes(make_score(structuredClone(config),(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>events.push({bar:at>>4,step:at%16,name,bus,level,note,gate,lag,slide,pan,accent,take}),()=>{},beat=>beats.push(structuredClone(beat))));

  if (cue) {
    score.control(cue);
  }

  for(;at<bars*16;at++) score.play_step();
  return {events,beats,bars:beats.filter(b=>!b.beat)};
}

const full=(name,seed,on=stage_names)=>vocal_key({...configuration(name),seed,stages:stages(on)});
const set=(mode,seed,on=stage_names)=>({...dj_preset({seed},'Deep House',mode),seed,stages:stages(on)});

test('the build plays until one beat before the drop, and then only the singer may sound',()=>{
  for(const name of names) {
    for(const seed of [21,71,8123]) {
      const {events,bars}=play(full(name,seed),72), drop=bars.findIndex(b=>b.section==='Drop'), label=name+' '+seed;
      assert(drop>0,label);
      for(let q=0;q<3;q++) assert(events.some(e=>e.bar===drop-1 && e.step>>2===q && e.bus!==8),label+' is silent in beat '+(q+1));
      assert(!events.some(e=>e.bar===drop-1 && e.step>=12 && e.bus!==8),label+' plays in the silence');
      assert(!events.some(e=>e.bar===drop-1 && e.bus===0),label+' kick before the drop');
      assert(events.some(e=>e.bar===drop && !e.step && e.bus===0),label+' no kick on the drop');
    }
  }
});

test('no style picks a drop that stops the music, and the player still can',()=>{
  for(const name of names) {
    for(const seed of [1,2,3,4,5,6]) {
      const {beats}=play(full(name,seed),1);
      assert.notEqual(beats[0].stage.drop?.style,'Fake-out',name);
    }
  }

  assert.equal(play({...full('Tech House',3),drop_style:'Fake-out'},1).beats[0].stage.drop.style,'Fake-out');
});

test('the band holds its level, falls silent for one beat, and the drop lands',()=>{
  const rate=16000, bank=make_bank(rate);

  for(const name of ['Deep House','Tropical House','Piano House','Garage','Acid House','Bass House','Disco House']) {
    const last=on=>{
      const config=full(name,71,on), drop=play(config,72).bars.findIndex(b=>b.section==='Drop'), beat=rate*60/config.bpm;
      const engine=create_houser(rate,config,()=>{},bank), L=new Float32Array(Math.round(beat*(drop*4+4))), R=new Float32Array(L.length);
      engine.control({mask:255}); // the band without the singer.
      for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));
      const level=(from,to)=>{ let sum=0; for(let i=Math.round(from*beat);i<Math.round(to*beat);i++) sum+=L[i]**2+R[i]**2; return 10*Math.log10(sum/(to-from)/beat+1e-12); };
      const d=drop*4;
      return {hold:level(d-4,d-2)-level(d-2,d-1),fall:level(d-2,d-1)-level(d-.5,d),land:level(d,d+1)-level(d-.5,d)};
    };

    const now=last(stage_names), label=name+' '+JSON.stringify(now);
    assert(now.hold<4,label+' stops too early');
    assert(now.fall>12,label+' has no silence');
    assert(now.land>12,label+' does not land');
  }
});

test('a track that is mixed in brings its parts up over eight bars',()=>{
  for(const mode of ['All-Nighter','Party','Beach','Club']) {
    for(const seed of [25,71]) {
      const cue={dj:{interval:60,mode}}, label=mode+' '+seed;
      // side by side in the shared forms. tests/music/record.cjs has the styles' own.
      const now=play(set(mode,seed,stage_names.filter(name=>name!=='record')),56,cue), old=play(set(mode,seed,without.filter(name=>name!=='record')),56,cue);
      const start=now.beats.findIndex(b=>b.stage?.mixin)/4, on=start+8;
      assert(start>0 && now.bars[on].stage.entry===0,label);

      const share=(bus,bar)=>{
        const sum=p=>p.events.filter(e=>e.bus===bus && e.bar===bar).reduce((a,e)=>a+e.level,0);
        return sum(old)?sum(now)/sum(old):null;
      };

      for(const bus of [4,5,6]) {
        const first=share(bus,on), later=share(bus,on+8);

        if (first!==null) {
          assert(first<.75,label+' bus '+bus+' starts at '+first);
        }

        if (later!==null) {
          assert(Math.abs(later-1)<1e-9,label+' bus '+bus+' ends at '+later);
        }
      }

      assert.equal(now.bars[on+8].stage.entry,undefined,label);
      // the singer keeps her lines. the engine brings up their level.
      const sung=p=>p.events.filter(e=>e.bus===8 && e.bar>=on && e.bar<on+8).map(e=>[e.bar,e.step,e.name,e.level]);
      assert.deepEqual(sung(now),sung(old),label);
    }
  }
});

test('a cut, or the first track of a set, starts at full level',()=>{
  const {bars}=play(full('Pop House',21),24);
  assert(bars.every(b=>b.stage.entry===undefined));
  const {beats}=play(set('Pop House',21),20,{dj:{interval:60,mode:'Party'}});
  assert(beats.every(b=>b.stage.entry===undefined));
});

test('the note display draws the entrance that plays',()=>{
  const {events,beats}=play(set('All-Nighter',25),48,{dj:{interval:60,mode:'All-Nighter'}});
  const at=beats.findIndex(b=>b.stage?.entry===0)/4;
  assert(at>0 && at%8===0);
  const drawn=composition_bars(configuration(),beats[at*4+4]).map(b=>b.events.filter(e=>e.bus<8).map(e=>[e.step,e.name,e.note,e.level]));
  assert.deepEqual(drawn,Array.from({length:8},(_,b)=>events.filter(e=>e.bar===at+b && e.bus<8).map(e=>[e.step,e.name,e.note,e.level])));
});
