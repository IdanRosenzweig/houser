'use strict';

// voices that are still on their way (voice_ready and ready_voice in studio.js): a new song sings with one that is here.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,create_houser,make_bank,studio_set,studio_sets,studio_choices,voice_ready,ready_voice,vocal_key,fresh_seed,plan_set,stage_names,recording_map,clip_group}=require('#core');

const stages=Object.fromEntries(stage_names.map(name=>[name,true]));
const groups=[...new Set(Object.keys(recording_map()).map(clip_group))];

test('every song sings from one group of clips',()=>{
  for(const base of Object.keys(presets)) {
    for(const set of studio_sets({...configuration(base),stages})) {
      assert(set.family.every(id=>clip_group(id)===set.group),set.id);
    }
  }
});

test('a song whose voice is here is left alone, and any other gets one that is',()=>{
  for(const base of Object.keys(presets)) {
    for(let seed=1;seed<60;seed++) {
      const s={...configuration(base),stages,seed:seed*7919}, ready=[groups[seed%groups.length],groups[(seed*5+3)%groups.length]];
      const own=studio_set(s), sung=ready_voice(s,ready);
      assert.equal(ready_voice(s,null),s);
      assert.equal(ready_voice(s,[]),s,'with no voice there is nothing to change to');

      if (ready.includes(own.group)) {
        assert.equal(sung,s);
        continue;
      }

      const now=studio_set(vocal_key(sung));
      assert(ready.includes(now.group));

      if (studio_choices(s).some(set=>ready.includes(set.group))) {
        assert(studio_choices(s).some(set=>set.id===now.id),'one that suits the style where there is one');
      }
    }
  }
});

test('a new seed means a voice that is here, and with all of them the choice is what it was',()=>{
  for(const base of Object.keys(presets)) {
    const s={...configuration(base),stages}, open=studio_choices(s), ready=[open[3%open.length].group];
    for(let seed=1;seed<30;seed++) assert(voice_ready({...s,seed:fresh_seed(s,[],seed*977,undefined,ready)},ready));
    assert.equal(fresh_seed(s,['holiday'],5,undefined,groups),fresh_seed(s,['holiday'],5));
  }
});

test('Auto goes on with the voices it has, and takes the others in as they arrive',()=>{
  const rate=8000, bank=make_bank(rate), all=bank.recordings, silent=new Set();
  bank.recordings=Object.fromEntries(Object.entries(all).filter(([id])=>clip_group(id)==='ab_124'));

  // ask for a clip that is not here and it is noted.
  bank.recordings=new Proxy(bank.recordings,{get(have,id) {
    if (typeof id==='string' && !have[id]) {
      silent.add(id);
    }

    return have[id];
  }});

  const heard=[], config={...configuration('Pop House'),stages,seed:4,session_id:studio_sets({...configuration('Pop House'),stages}).find(set=>set.group==='ab_124').id};

  const engine=create_houser(rate,config,m=>{
    if (m.restored) {
      heard.push(m.restored);
    }
  },bank);

  engine.control({ready:['ab_124'],dj:plan_set(config,{},{mode:'Party',interval:30})});
  const l=new Float32Array(1024), r=new Float32Array(1024), run=seconds=>{ for(let i=0;i<seconds*rate/1024;i++) engine.render(l,r); };
  run(110);
  assert(heard.length>=2,'the set went on');
  assert(heard.every(song=>studio_set(song).group==='ab_124'));
  assert.deepEqual([...silent],[]);
  // an engine that begins with clips prepares them, as the page does for those that come later.
  create_houser(rate,config,()=>{},{...bank,recordings:all});
  engine.control({recordings:all});
  engine.control({ready:null});
  const before=heard.length;
  run(150);
  assert(heard.slice(before).some(song=>studio_set(song).group!=='ab_124'),'the others are heard once they are here');
});

test('a change that names a voice still on its way lands with another, and the page is told',()=>{
  const rate=8000, reports=[], s={...configuration('Tropical House'),stages,seed:3}, sets=studio_sets(s);
  const engine=create_houser(rate,{...s,session_id:sets.find(set=>set.group==='seas').id},m=>reports.push(m),make_bank(rate));
  engine.control({ready:['seas']});
  engine.control({change:{config:{...s,session_id:sets.find(set=>set.group==='wena').id},id:7,restart:true}});
  const l=new Float32Array(1024), r=new Float32Array(1024);
  for(let i=0;i<40;i++) engine.render(l,r);
  const told=reports.find(m=>m.restored);
  assert.equal(told.revision,7);
  assert.equal(studio_set(told.restored).group,'seas');
  assert.equal(told.voices_ready,1);
});
