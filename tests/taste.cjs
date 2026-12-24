'use strict';
// Like and Dislike (taste.js): votes become leans, and the writer follows them.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,stages,stageNames,vocalKey,makeScore,trackBeat,compositionBars,songScales,tasteCheck,tasteVotes,tasteTraits,tasteUsual,tasteVote,
  tasteFor,tasteMap,tasteKey,planSet,djPreset,nextTrack,jamConfig,jamCommand,jamAllow}=require('../tools/core.cjs');
const full=(name,seed,more={})=>vocalKey({...configuration(name),seed,stages:stages(stageNames),...more});
function play(config,bars=1,cue=()=>{}) {
  const events=[], ideas=[];
  let at=0;
  const score=makeScore(structuredClone(config),(name,bus,level,pan,note,gate)=>events.push([at,name,bus,level,note,gate]),()=>{},
    beat=>{ if(ideas.at(-1)!==beat.loopIdea) ideas.push(beat.loopIdea); });
  for(;at<bars*16;at++) { cue(at,score.control);score.playStep(); }
  return {events,ideas};
}
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
// Someone who likes a groove when `trait` is above (or below) the usual.
function listener(name,trait,way,count) {
  const usual=tasteUsual(full(name,1));
  let votes=[];
  for(let i=0;i<count;i++) {
    const config=full(name,i*104729+5,{taste:tasteFor(votes,name)}), idea=play(config).ideas[0];
    const vote=tasteVote(config,idea,true,usual);
    votes=[{...vote,up:way*vote.traits[trait]>0},...votes];
  }
  return votes;
}

test('new tracks follow the votes, in the notes and in the beat',()=>{
  // The rules favour steps already, so there is less room to add some.
  for(const [name,trait,way,least] of [['Deep House','riffSteps',1,.2],['Beach','bassNotes',-1,.5],['Party','hats',1,.5],['Garage','hats',-1,.5]]) {
    const taste=tasteFor(listener(name,trait,way,15),name);
    assert(taste[trait]*way>.2,name+' '+trait+' '+taste[trait]);
    const level=more=>mean(Array.from({length:40},(_,i)=>{
      const config=full(name,900001+i*7919,more);
      return tasteTraits(config,play(config).ideas[0])[trait];
    }))/songScales[trait];
    assert((level({taste})-level())*way>least,name+' '+trait);
  }
});

test('one vote is a hint, and votes in another style count for less',()=>{
  const votes=listener('Deep House','riffSteps',1,12), size=taste=>Object.values(taste||{}).reduce((sum,x)=>sum+Math.abs(x),0);
  assert.equal(tasteFor([],'Deep House'),undefined);
  assert(size(tasteFor(votes.slice(0,1),'Deep House'))<size(tasteFor(votes,'Deep House')));
  assert(size(tasteFor(votes.slice(0,3),'Party'))<size(tasteFor(votes.slice(0,3),'Deep House')));
  const map=tasteMap(votes);
  assert.deepEqual(Object.keys(map).sort(),Object.keys(presets).sort());
  assert.deepEqual(map.Party,tasteFor(votes,'Party'));
});

test('a tasted track is still one track per seed, and still house',()=>{
  const taste={hats:1,kicks:1,perc:-1,ghosts:1,riffSteps:1,bassNotes:-1,riffQuote:-1};
  for(const name of Object.keys(presets)) {
    const config=full(name,31,{taste});
    assert.deepEqual(play(config,16),play(config,16),name);
    const {rows,answer}=trackBeat(config);
    if(config.profile!=='Garage') for(const bar of [rows,answer]) for(const q of [0,4,8,12]) assert(bar[0][q]>0,name+' kick '+q);
    assert.equal(compositionBars(config).length,8);
    const beats=new Set(Array.from({length:16},(_,i)=>JSON.stringify(trackBeat(full(name,i*7919+13,{taste})))));
    assert(beats.size>=8,name+' beats '+beats.size);
  }
});

test('a vote leaves the playing groove alone and reaches the next one',()=>{
  const config=full('Deep House',21), taste={riffSteps:1,bassNotes:-1,stabNotes:1,riffHigh:-1};
  const vote=(at,control)=>{ if(at===40) control({taste}); }, next=(at,control)=>{ if(at===128) control({hardNext:true}); };
  const plain=play(config,16,next), voted=play(config,16,(at,control)=>{vote(at,control);next(at,control);});
  const before=events=>events.filter(event=>event[0]<128);
  assert.deepEqual(before(voted.events),before(plain.events));
  assert.deepEqual(voted.ideas[0],plain.ideas[0]);
  assert.notDeepEqual(voted.ideas.at(-1).stab,plain.ideas.at(-1).stab);
});

test('what you made yourself is not counted',()=>{
  const row=Array.from('3000300030003003',Number), config=full('Tech House',33), idea=play(config).ideas[0];
  assert(Object.keys(songScales).every(name=>Number.isFinite(tasteTraits(config,idea)[name])));
  const drawn=tasteTraits({...config,grid:[row,null,null,null],variants:{bass:1,chords:0,lead:2}},{...idea,written:false});
  assert(!('kicks' in drawn) && 'hats' in drawn && !('bassNotes' in drawn) && !('riffSteps' in drawn) && 'stabNotes' in drawn);
});

test('Auto writes the tracks to come with the votes and leaves this one as it is',()=>{
  const taste={Beach:{hats:.5},Party:{hats:-.5}}, own={perc:.3};
  const config={...configuration('Deep House'),seed:71,taste:own};
  assert.deepEqual(djPreset(config).taste,own);
  let plan=planSet(config,{},{interval:60,mode:'Journey',taste}), now=config;
  for(let i=0;i<8;i++) {
    now=nextTrack(now,plan);
    assert.deepEqual(now.taste,taste[now.base],now.base);
    plan=planSet(now,plan);
    assert.deepEqual(plan.taste,taste);
  }
});

test('only a sound taste is taken from storage or from a jam',()=>{
  for(const bad of [null,5,'x',{},{hats:'1'},{hats:2},{other:.5},{hats:NaN}]) assert.equal(tasteCheck(bad),undefined);
  assert.deepEqual(tasteCheck({hats:.5,other:1,perc:-4}),{hats:.5});
  const config={...configuration('Beach'),seed:5,taste:{hats:.5,evil:1}};
  assert.deepEqual(jamConfig(config).taste,{hats:.5});
  assert.deepEqual(jamCommand({taste:{hats:.5,evil:1}}),{taste:{hats:.5}});
  assert.deepEqual(jamCommand({taste:null}),{taste:null});
  assert.deepEqual(jamCommand({dj:{mode:'Beach',interval:60,taste:{Beach:{hats:.5},Nope:{hats:1}}}}).dj.taste,{Beach:{hats:.5}});
  assert.deepEqual(jamAllow('Listen',{taste:{hats:.5}}),{m:{},denied:[]});
  const vote={key:'k',base:'Beach',up:true,traits:{hats:1}};
  assert.deepEqual(tasteVotes([vote,null,{...vote,base:'Nope'},{...vote,up:1}]),[vote]);
  assert.deepEqual(tasteVotes('x'),[]);
  // The list shows when a vote was given. A bad time costs the time, not the vote.
  assert.deepEqual(tasteVotes([{...vote,at:1e12},{...vote,at:'x'},{...vote,at:9e15}]),[{...vote,at:1e12},vote,vote]);
});

test('the same groove has the same key and another has another',()=>{
  const a=full('Party',5), b=full('Party',6), one=play(a).ideas[0], two=play(b).ideas[0];
  assert.equal(tasteKey(a,one),tasteKey(structuredClone(a),structuredClone(one)));
  assert.notEqual(tasteKey(a,one),tasteKey(b,two));
});
