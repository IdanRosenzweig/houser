'use strict';

// the "cuts" stage: syllables cut from the hook are a rare accent.
// they never repeat fast, before a drop or anywhere else, and never hammer one syllable.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,make_score,stages,stage_names,vocal_key,studio_set}=require('#core');
const full=(name,seed,on=stage_names,more={})=>vocal_key({...configuration(name),seed,stages:stages(on),...more});

function play(config,bars=96) {
  const events=[], sections=[];
  let at=0;

  const score=make_score(config,(name,bus,level,pan,note,gate,lag,accent,slide,take)=>events.push({at,name,bus,level,pan,note,gate,lag,accent,slide,take}),()=>{},beat=>{
    if (!beat.beat) {
      sections.push(beat.section);
    }
  });

  for(;at<bars*16;at++) score.play_step();
  const cuts=events.filter(e=>e.bus===8 && e.take?.chop && !e.take.back && !(e.take.harmony));
  return {events,sections,cuts,lines:events.filter(e=>e.bus===8 && e.take && !e.take.chop)};
}

test('cut syllables stay a rare accent in every style and phrasing',()=>{
  for(const name of Object.keys(presets)) {
    for(const delivery of ['Hook','Chops']) {
      let bars=0, held=0, total=0;

      for(const seed of [3,21,71,508]) {
        const {cuts}=play(full(name,seed,stage_names,{delivery})), by=new Map();
        for(const e of cuts) by.set(e.at>>4,[...(by.get(e.at>>4)||[]),e]);

        for(const [bar,list] of by) {
          const label=name+' '+delivery+' '+seed+' bar '+(bar+1);
          assert(list.length<=3,label+' has '+list.length+' cuts');
        }

        cuts.forEach((e,i)=>{
          const last=cuts[i-1];

          if (!last) {
            return;
          }

          assert(e.at-last.at>=3,name+' '+seed+' cuts '+(e.at-last.at)+' steps apart at bar '+((e.at>>4)+1));
          assert(e.at-last.at>16 || e.take.id!==last.take.id || e.take.chop[0]!==last.take.chop[0],name+' '+seed+' repeats a syllable at bar '+((e.at>>4)+1));
        });

        bars+=96;
        held+=by.size;
        total+=cuts.length;
      }

      assert(held/bars<=.12,name+' '+delivery+' cuts in '+Math.round(100*held/bars)+'% of its bars');
      assert(total>0,name+' '+delivery+' lost its cuts');
    }
  }
});

test('the singer still sings whole lines, no less than before',()=>{
  const sung=on=>{
    const share={};

    for(const name of Object.keys(presets)) {
      let n=0;
      for(const seed of [3,21,71,508]) n+=new Set(play(full(name,seed,on)).lines.map(e=>e.at>>4)).size;
      share[name]=n;
    }

    return share;
  };

  const now=sung(stage_names), before=sung(stage_names.filter(stage=>stage!=='cuts'));
  for(const name in now) assert(now[name]>=before[name]*.9,name+': '+before[name]+' bars with a line before, '+now[name]+' now');
});
