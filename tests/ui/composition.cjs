'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,drum_pattern,make_score,composition_bars}=require('#core');

// collect what actually reaches the voice callback, preserving every hit (including the separate strummed voices on the same chord).
function player(initial) {
  let step=0, bars=[], beats=[];

  const score=make_score(structuredClone(initial),(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
    bars.at(-1).events.push({step,name,bus,level,note,gate,lag,slide,pan,accent});
  },()=>{},info=>{
    beats.push(info);

    if (!info.beat) {
      const {section,bar,root,bass,degree,notes,bpm,lead}=info;
      bars.push({section,bar,root,bass,degree,notes,bpm,lead,events:[]});
      step=0;
    }
  });

  function phrase(cue=()=>{}) {
    bars=[];
    beats=[];

    for(let i=0;i<128;i++) {
      cue(i,score.control);
      score.play_step();
      step++;
    }

    assert.equal(bars.length,8);
    assert.equal(beats.length,32);
    return {bars,beats};
  }

  return {phrase,control:score.control};
}

test('opening and live plans equal the hits played in every preset and section',()=>{
  const sections=new Set();

  for(const name of Object.keys(presets)) {
    const config={...configuration(name),seed:23};
    const live=player(config);
    const opening=composition_bars(config);
    const seen=new Set();
    let forecast;

    for(let i=0;i<9;i++) {
      const {bars,beats}=live.phrase();

      if (i) {
        assert.equal(beats[0].section,forecast,'Upcoming section in '+name);
      }

      if (beats[0].section==='Break') {
        assert.equal(beats[0].next_section,'Build');
        assert.equal(beats[16].section,'Build');
      }

      forecast=beats.at(-1).next_section;
      bars.forEach(bar=>sections.add(bar.section));

      if (!i) {
        assert.deepEqual(opening,bars);
      }

      const {id}=beats[0].score_state;
      assert(!seen.has(id));
      seen.add(id);
      assert(beats.every(b=>b.score_state.id===id));
      // simulate the worklet's structured clone, with deliberately different UI settings to catch accidental regeneration from a stale config.
      const snapshot=structuredClone(beats[19]);
      const before=structuredClone(snapshot);
      const plan=composition_bars(configuration(),snapshot);
      assert.deepEqual(plan,bars,name+' / '+snapshot.section);
      plan[0].notes[0]=0;
      assert.deepEqual(snapshot,before,'Preview mutated live state');
    }
  }

  for(const section of ['Break','Build','Drop','Dub','Hook','Response','Lift']) assert(sections.has(section));
});

test('mid-phrase edits preserve earlier hits, with no cue applied before its boundary',()=>{
  const config={...configuration('Garage'),seed:7};
  const grid=drum_pattern(config.profile);
  grid[0][8]=0;
  const live=player(config);
  const opening=composition_bars(config);

  const {bars,beats}=live.phrase((i,send)=>{
    if (i===1) {
      send({live:{mix:{...config.mix,bass:0},tone:17}});
    }

    if (i===9) {
      send({live:{grid}});
    }

    if (i===14) {
      send({fill:true});
    }

    if (i===19) {
      for(let swing=1;swing<=40;swing++) send({live:{swing}});
      send({live:{energy:95}});
    }

    if (i===23) {
      send({change:{id:1,config:{...config,bpm:134,instrument:'Brass',variants:{lead:2,bass:1,chords:1}}}});
    }

    if (i===49) {
      send({fill:true});
    }

    if (i===63) {
      send({hold:true});
    }

    if (i===93) {
      send({move:true});
    }
  });

  assert.deepEqual(composition_bars(config,beats[0]),opening,'A prior snapshot changed after an edit');
  assert.equal(beats[1].score_state.id,beats[0].score_state.id);
  assert.equal(beats[1].score_state.config.mix.bass,0);
  assert.equal(beats[5].score_state.config.swing,40);
  assert.equal(beats[5].score_state.edits.length,3);
  assert.equal(beats[7].bpm,config.bpm);
  assert.equal(beats[8].bpm,134);
  assert.deepEqual(composition_bars(config,structuredClone(beats.at(-1))),bars);
  const next=live.phrase();
  assert.equal(next.beats[0].score_state.edits.length,0);
  assert.deepEqual(composition_bars(config,next.beats[0]),next.bars);
});

test('manual breaks, drops, hard cuts, held phrases and recall use the actual groove',()=>{
  const config={...configuration('Acid House'),seed:76};
  const live=player(config);

  for(const message of [{jump:'Break'},{jump:'Drop'},{hard_next:true},{hold:true},{back:true,id:2}]) {
    live.control(message);
    const {bars,beats}=live.phrase();
    for(const i of [0,17,31]) assert.deepEqual(composition_bars(config,beats[i]),bars);
  }
});
