'use strict';

// like and Dislike (taste.js): votes become leans, and the writer follows them.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,stages,stage_names,vocal_key,make_score,track_beat,composition_bars,song_scales,taste_check,taste_votes,taste_traits,taste_usual,taste_vote,taste_for,taste_map,taste_key,plan_set,dj_preset,next_track,jam_config,jam_command,jam_allow}=require('#core');
const full=(name,seed,more={})=>vocal_key({...configuration(name),seed,stages:stages(stage_names),...more});

function play(config,bars=1,cue=()=>{}) {
  const events=[], ideas=[];
  let at=0;

  const score=make_score(structuredClone(config),(name,bus,level,pan,note,gate)=>events.push([at,name,bus,level,note,gate]),()=>{},beat=>{
    if (ideas.at(-1)!==beat.loop_idea) {
      ideas.push(beat.loop_idea);
    }
  });

  for(;at<bars*16;at++) { cue(at,score.control);score.play_step(); }
  return {events,ideas};
}

const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;

// someone who likes a groove when `trait` is above (or below) the usual.
function listener(name,trait,way,count) {
  const usual=taste_usual(full(name,1));
  let votes=[];

  for(let i=0;i<count;i++) {
    const config=full(name,i*104729+5,{taste:taste_for(votes,name)}), idea=play(config).ideas[0];
    const vote=taste_vote(config,idea,true,usual);
    votes=[{...vote,up:way*vote.traits[trait]>0},...votes];
  }

  return votes;
}

test('new tracks follow the votes, in the notes and in the beat',()=>{
  // the rules favour steps already, so there is less room to add some.
  for(const [name,trait,way,least] of [['Deep House','riff_steps',1,.2],['Tropical House','bass_notes',-1,.5],['Pop House','hats',1,.5],['Garage','hats',-1,.5]]) {
    const taste=taste_for(listener(name,trait,way,15),name);
    assert(taste[trait]*way>.2,name+' '+trait+' '+taste[trait]);

    const level=more=>mean(Array.from({length:40},(_,i)=>{
      const config=full(name,900001+i*7919,more);
      return taste_traits(config,play(config).ideas[0])[trait];
    }))/song_scales[trait];

    assert((level({taste})-level())*way>least,name+' '+trait);
  }
});

test('one vote is a hint, and votes in another style count for less',()=>{
  const votes=listener('Deep House','riff_steps',1,12), size=taste=>Object.values(taste||{}).reduce((sum,x)=>sum+Math.abs(x),0);
  assert.equal(taste_for([],'Deep House'),undefined);
  assert(size(taste_for(votes.slice(0,1),'Deep House'))<size(taste_for(votes,'Deep House')));
  assert(size(taste_for(votes.slice(0,3),'Pop House'))<size(taste_for(votes.slice(0,3),'Deep House')));
  const map=taste_map(votes);
  assert.deepEqual(Object.keys(map).sort(),Object.keys(presets).sort());
  assert.deepEqual(map['Pop House'],taste_for(votes,'Pop House'));
});

test('a tasted track is still one track per seed, and still house',()=>{
  const taste={hats:1,kicks:1,perc:-1,ghosts:1,riff_steps:1,bass_notes:-1,riff_quote:-1};

  for(const name of Object.keys(presets)) {
    const config=full(name,31,{taste});
    assert.deepEqual(play(config,16),play(config,16),name);
    const {rows,answer}=track_beat(config);

    if (config.profile!=='Garage') {
      for(const bar of [rows,answer]) for(const q of [0,4,8,12]) assert(bar[0][q]>0,name+' kick '+q);
    }

    assert.equal(composition_bars(config).length,8);
    const beats=new Set(Array.from({length:16},(_,i)=>JSON.stringify(track_beat(full(name,i*7919+13,{taste})))));
    assert(beats.size>=8,name+' beats '+beats.size);
  }
});

test('a vote leaves the playing groove alone and reaches the next one',()=>{
  const config=full('Deep House',21), taste={riff_steps:1,bass_notes:-1,stab_notes:1,riff_high:-1};

  const vote=(at,control)=>{
    if (at===40) {
      control({taste});
    }
  }, next=(at,control)=>{
    if (at===128) {
      control({hard_next:true});
    }
  };

  const plain=play(config,16,next), voted=play(config,16,(at,control)=>{vote(at,control);next(at,control);});
  const before=events=>events.filter(event=>event[0]<128);
  assert.deepEqual(before(voted.events),before(plain.events));
  assert.deepEqual(voted.ideas[0],plain.ideas[0]);
  assert.notDeepEqual(voted.ideas.at(-1).stab,plain.ideas.at(-1).stab);
});

test('what you made yourself is not counted',()=>{
  const row=Array.from('3000300030003003',Number), config=full('Tech House',33), idea=play(config).ideas[0];
  assert(Object.keys(song_scales).every(name=>Number.isFinite(taste_traits(config,idea)[name])));
  const drawn=taste_traits({...config,grid:[row,null,null,null],variants:{bass:1,chords:0,lead:2}},{...idea,written:false});
  assert(!('kicks' in drawn) && 'hats' in drawn && !('bass_notes' in drawn) && !('riff_steps' in drawn) && 'stab_notes' in drawn);
});

test('Auto writes the tracks to come with the votes and leaves this one as it is',()=>{
  const taste={'Tropical House':{hats:.5},'Pop House':{hats:-.5}}, own={perc:.3};
  const config={...configuration('Deep House'),seed:71,taste:own};
  assert.deepEqual(dj_preset(config).taste,own);
  let plan=plan_set(config,{},{interval:60,mode:'All-Nighter',taste}), now=config;

  for(let i=0;i<8;i++) {
    now=next_track(now,plan);
    assert.deepEqual(now.taste,taste[now.base],now.base);
    plan=plan_set(now,plan);
    assert.deepEqual(plan.taste,taste);
  }
});

test('only a sound taste is taken from storage or from a jam',()=>{
  for(const bad of [null,5,'x',{},{hats:'1'},{hats:2},{other:.5},{hats:NaN}]) assert.equal(taste_check(bad),undefined);
  assert.deepEqual(taste_check({hats:.5,other:1,perc:-4}),{hats:.5});
  const config={...configuration('Tropical House'),seed:5,taste:{hats:.5,evil:1}};
  assert.deepEqual(jam_config(config).taste,{hats:.5});
  assert.deepEqual(jam_command({taste:{hats:.5,evil:1}}),{taste:{hats:.5}});
  assert.deepEqual(jam_command({taste:null}),{taste:null});
  assert.deepEqual(jam_command({dj:{mode:'Beach',interval:60,taste:{'Tropical House':{hats:.5},Nope:{hats:1}}}}).dj.taste,{'Tropical House':{hats:.5}});
  assert.deepEqual(jam_allow('Listen',{taste:{hats:.5}}),{m:{},denied:[]});
  const vote={key:'k',base:'Tropical House',up:true,traits:{hats:1}};
  // a vote from when the style was called Beach.
  assert.deepEqual(taste_votes([{...vote,key:'["Beach",[1]]',base:'Beach'}]),[{...vote,key:'["Tropical House",[1]]'}]);
  assert.deepEqual(taste_votes([vote,null,{...vote,base:'Nope'},{...vote,up:1}]),[vote]);
  assert.deepEqual(taste_votes('x'),[]);
  // the list shows when a vote was given. a bad time costs the time, not the vote.
  assert.deepEqual(taste_votes([{...vote,at:1e12},{...vote,at:'x'},{...vote,at:9e15}]),[{...vote,at:1e12},vote,vote]);
});

test('the same groove has the same key and another has another',()=>{
  const a=full('Pop House',5), b=full('Pop House',6), one=play(a).ideas[0], two=play(b).ideas[0];
  assert.equal(taste_key(a,one),taste_key(structuredClone(a),structuredClone(one)));
  assert.notEqual(taste_key(a,one),taste_key(b,two));
});
