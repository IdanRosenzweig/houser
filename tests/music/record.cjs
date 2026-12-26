'use strict';

// the "record" stage: every style is built as a track of its own kind, by its plan in presets.js: how it opens, where it drops, which parts leave, and what the singer does.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {plans,recording_map,recording_pitch,presets,configuration,make_score,stages,stage_names,vocal_key,studio_set,dj_preset,set_bars,with_modes}=require('#core');
const without=stage_names.filter(name=>name!=='record'), seeds=[1,3,9,14,21,40,71,508];
const full=(seed,more={},on=stage_names,name='Garage')=>vocal_key({...configuration(name),seed,stages:stages(on),...more});

function play(config,bars=88,command=null) {
  const events=[], beats=[];
  let at=0;
  const score=make_score(config,(name,bus,level,pan,note,gate,lag,accent,slide,take)=>events.push({at,bar:at>>4,name,bus,level,note,gate,take}),()=>{},beat=>beats.push(beat));

  if (command) {
    score.control(command);
  }

  for(;at<bars*16;at++) score.play_step();
  const sections=beats.filter(beat=>!beat.beat).map(beat=>beat.section);

  return {
    events,
    beats,
    sections,
    on:(bar,bus,name=/./)=>events.filter(e=>e.bar===bar && e.bus===bus && name.test(e.name)),
    lines:events.filter(e=>e.bus===8 && e.take && !e.take.chop)
  };
}

const names=Object.keys(presets);
const runs=sections=>sections.map((name,bar)=>name==='Drop' && sections[bar-1]!=='Drop'?bar:-1).filter(bar=>bar>=0);

test('a loop of two chords carries the hook as well as the longer progressions did',()=>{
  const map=recording_map(), pitch=recording_pitch();

  const fit=on=>{
    let good=0, all=0;

    for(const name of names) {
      if (plans[name].loop) {
        for(let i=0;i<16;i++) {
          const config=full(i*7919+13,{},on,name), call=studio_set(config).call, {lines,beats}=play(config,40);

          for(const e of lines) {
            if (call.includes(e.take.id)) {
              for(let t=0,track=pitch[e.take.id]||'';2*t<track.length;t++) {
                const v=parseInt(track.substr(2*t,2),16);

                if (!v) {
                  continue;
                }

                const beat=beats[Math.min(beats.length-1,Math.floor((e.at+t*map[e.take.id].bpm/1500)/4))];
                const pc=((Math.round(30+v/4+e.take.shift)%12)+12)%12;
                all++;

                if (beat.root%12===pc || beat.notes.some(n=>n%12===pc)) {
                  good++;
                }
              }
            }
          }
        }
      }
    }

    return good/all;
  };

  const before=fit(without), after=fit(stage_names);
  assert(after>before-.02,'hook notes in the chord: '+before.toFixed(3)+' before, '+after.toFixed(3)+' now');
});

test('a track of any length keeps its first drop whole and is never left in a breakdown',()=>{
  const from=full(5,{},stage_names,'Garage');

  for(const name of names) {
    for(const mixed of [false,true]) {
      for(const seconds of [30,60,90,120,150,180]) {
        for(const seed of [1,9]) {
          const config=full(seed,{},stage_names,name), bars=set_bars(config.bpm,seconds), label=name+' '+(mixed?'mixed in, ':'')+seconds+' s, seed '+seed;
          const beats=[];
          const score=make_score(structuredClone(mixed?from:config),()=>{},()=>{},beat=>beats.push(beat));

          if (mixed) {
            for(let i=0;i<16*16;i++) score.play_step();
            score.control({change:{config,id:9,restart:true,mix:true,track_bars:bars}});
            beats.length=0;

          } else {
            score.control({track_bars:bars});
          }

          for(let i=0;i<bars*16;i++) score.play_step();
          const sections=beats.filter(beat=>!beat.beat).map(beat=>beat.section), drops=runs(sections);

          if (seconds===30) {
            assert.equal(drops.length,0,label);
            continue;
          }

          assert(drops.length && drops[0]+8<=bars,label+' drops at '+drops);
          assert(drops.at(-1)+8<=bars,label+' is left in its drop');
          assert(!['Break','Build'].includes(sections[bars-1]),label+' ends in a '+sections[bars-1]);

          if (mixed) {
            assert(!['Break','Build','Drop'].includes(sections[8]),label);
          }
        }
      }
    }
  }
});

test('the drop settings still decide, and so does the phrasing',()=>{
  assert.equal(play(full(21,{drop_every:'None'})).sections.includes('Drop'),false);
  const long=play(full(21,{drop_build:16,drop_bars:32})).sections, at=long.indexOf('Drop');
  assert(at>=24 && long.slice(at-16,at).every(name=>['Break','Build'].includes(name)));
  assert(!['Break','Build'].includes(long[at-17]));
  assert(long.slice(at,at+32).every(name=>name==='Drop'));
  assert.notDeepEqual(play(full(21,{delivery:'Sparse'})).lines.map(e=>e.at),play(full(21)).lines.map(e=>e.at));
  // without the recorded singer the riff has the drop to itself.
  const {sections,events}=play(full(21,{vocal:'Off'},stage_names,'Party')), drop=sections.indexOf('Drop');
  assert(events.some(e=>e.bus===6 && e.bar>=drop && e.bar<drop+8));
});

// which parts play in each bar, as a drummer would count them.
const parts={kick:[0,/Kick/],clap:[1,/Clap/],hats:[2,/Open|Closed/],bass:[4,/./],stab:[5,/./],lead:[6,/./]};
const layers=({on},bars)=>Object.values(parts).flatMap(([bus,name])=>Array.from({length:bars},(_,b)=>on(b,bus,name).length?1:0));

test('every style has a plan that can be played',()=>{
  assert.deepEqual(Object.keys(plans).sort(),Object.keys(presets).sort());
  const known=['Groove','Hook','Response','Dub','Break','Drop','Lift'];

  for(const [name,plan] of Object.entries(plans)) {
    assert(plan.forms.length>=3,name);

    for(const order of [...plan.forms.map(form=>form.order),plan.again]) {
      assert.equal(order[0],'Groove',name);
      assert(order.every(section=>known.includes(section)),name);
      assert(order.includes('Drop'),name);

      order.forEach((section,i)=>{
        if (section==='Drop') {
          assert(['Break','Drop'].includes(order[i-1]),name+' drops without a breakdown');
        }
      });

      order.forEach((section,i)=>{
        if (section==='Break') {
          assert(['Break','Drop'].includes(order[i+1]),name+' breaks down for nothing');
        }
      });
    }

    for(const form of plan.forms) assert(form.open.every(gone=>/^[kchpbsdl]*$/.test(gone)),name);
    for(const scripts of Object.values(plan.say)) assert(scripts.length===2 && scripts.every(line=>/^[HRVTSact.]{8}$/.test(line)),name+' '+scripts);
  }
});

test('each style drops in its own time',()=>{
  const first=(name,seed)=>runs(play(full(seed,{},stage_names,name),72).sections)[0]+1;
  const at=Object.fromEntries(Object.keys(presets).map(name=>[name,seeds.map(seed=>first(name,seed))]));
  for(const name of names) assert(at[name].every(bar=>[17,25,33,41].includes(bar)),name+' '+at[name]);
  for(const name of ['Garage','Tech House','Hard Beach','Hard Party']) assert(Math.max(...at[name])<=25,name+' '+at[name]);
  for(const name of ['Deep House','Afro House','Acid House','Relaxing Beach','Relaxing Party']) assert(Math.min(...at[name])>=33,name+' '+at[name]);
});

test('no two styles are built alike',()=>{
  // bars in which one style has a part playing and the other does not.
  const grid={};
  for(const name of Object.keys(presets)) grid[name]=[1,3,9].map(seed=>layers(play(full(seed,{},stage_names,name),64),64));

  for(const [i,a] of names.entries()) {
    for(const b of names.slice(i+1)) {
      // their closest pair of tracks, over any of the three.
      const apart=Math.min(...grid[a].flatMap(x=>grid[b].map(y=>x.filter((v,k)=>v!==y[k]).length/x.length)));
      assert(apart>.06,a+' and '+b+' differ in '+(100*apart).toFixed(0)+'% of their bars');
    }
  }
});

test('a style that loops keeps its loop, and the names move on',()=>{
  for(const name of names) {
    const same=[];

    for(const seed of [1,3,9,21,71,447,33,58]) {
      const {sections,on}=play(full(seed,{},stage_names,name),64), from=runs(sections)[0], tune=b=>[4,5].flatMap(bus=>on(b,bus).map(e=>[e.at%16,bus,e.note].join()));

      for(let b=from+2;b<from+7;b++) {
        const now=tune(b), then=new Set(tune(b-2));

        if (now.length) {
          same.push(now.filter(x=>then.has(x)).length/now.length);
        }
      }
    }

    const share=same.reduce((a,b)=>a+b,0)/same.length;

    if (plans[name].loop) {
      assert(share>.7,name+' repeats '+share.toFixed(2));
    }
  }
});

test('the riff is hinted at, the silence is kept, and the kick is never lost for long',()=>{
  for(const name of names) {
    for(const seed of [1,9,71]) {
      const {sections,events,on}=play(full(seed,{},stage_names,name),96), label=name+' '+seed;

      for(const drop of runs(sections)) {
        assert(!events.some(e=>e.bar===drop-1 && e.at%16>=12 && e.bus!==8),label+' plays in the silence');
        assert(on(drop,0).length && on(drop,4).length,label+' lands without its low end');
      }

      // out of a breakdown, and after the opening, the kick rests for half a phrase at most.
      let gone=0;

      sections.forEach((section,b)=>{
        gone=b>=8 && section!=='Break' && section!=='Build' && !on(b,0).length?gone+1:0;
        assert(gone<=4,label+' has no kick at bar '+(b+1));
      });
    }
  }
});

test('mixed in, every style comes up under the other track',()=>{
  for(const mode of ['Journey','Party','Beach','Underground','Vocal']) {
    for(const seed of [25,71]) {
      const events=[], beats=[];
      let at=0;
      const score=with_modes(make_score({...dj_preset({seed},'Deep House',mode),seed,stages:stages(stage_names)},(name,bus,level)=>events.push({bar:at>>4,bus,level}),()=>{},beat=>beats.push(structuredClone(beat))));
      score.control({dj:{interval:60,mode}});
      for(;at<56*16;at++) score.play_step();
      const start=beats.findIndex(beat=>beat.stage?.mixin)/4, label=mode+' '+seed;
      assert(start>0,label);
      // the level of a note, whatever the number of notes in the bar.
      const sum=(bus,bar,n)=>{ const own=events.filter(e=>e.bus===bus && e.bar>=bar && e.bar<bar+n); return own.reduce((a,e)=>a+e.level,0)/(own.length||1); };

      for(const bus of [4,5]) {
        const early=sum(bus,start+8,2), late=sum(bus,start+14,2);

        if (early && late) {
          assert(early<late,label+' bus '+bus+' starts at '+early+' and grows to '+late);
        }
      }
    }
  }
});

test('an arrangement picked by hand brings the shared form back, and so does the switch',()=>{
  for(const name of names) {
    const picked=['Drift','Drops','Dub'].find(value=>value!==presets[name].arrangement);
    const order=(more,on)=>play(full(21,more,on,name),64).sections.join();
    assert.equal(order({arrangement:picked}),order({arrangement:picked},without),name);
    assert.notEqual(order({}),order({},without),name);
  }
});

test('any length of track works in every style, and half a minute still has the hook in it',()=>{
  for(const name of names) {
    for(const seed of [1,3,9,21,71,447,33,58]) {
      const config=full(seed,{},stage_names,name), hook=new Set(studio_set(config).call);

      for(const seconds of [30,60,90,120,150,180]) {
        const bars=set_bars(config.bpm,seconds), {sections,lines}=play(config,bars,{track_bars:bars}), label=name+' '+seed+' '+seconds;
        assert.equal(sections.includes('Drop'),seconds>30,label);
        assert(!['Break','Build'].includes(sections.at(-1)),label+' ends in a breakdown');
        assert(lines.some(e=>hook.has(e.take.id)),label+' never sings its hook');
      }
    }
  }
});
