'use strict';
// The "singers" stage: nine singers beside Mandy Jones, matched to the styles,
// who take turns.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,makeScore,stages,stageNames,vocalKey,studioSets,studioSet,studioChoices,voiceControls,
  casting,castFit,studioDraw,planSet,nextTrack,recordingMap,recordingPitch,recordingMarks}=require('../tools/core.cjs');
const names=Object.keys(presets), without=stageNames.filter(name=>name!=='singers'), map=recordingMap();
const full=(name,seed,on=stageNames,more={})=>({...configuration(name),seed,...more,stages:stages(on)});
function play(s,bars=112) {
  const events=[];
  let at=0;
  const score=makeScore(structuredClone(s),(...e)=>events.push([at,...e]),()=>{},()=>{});
  for(;at<bars*16;at++) score.playStep();
  return events;
}
const guests=studioSets(full('Beach',1)).filter(set=>set.guest);

test('every style can draw several singers, and only Mandy Jones without the stage',()=>{
  for(const name of names) {
    const all=new Set(studioChoices(full(name,1)).map(set=>set.singer.name));
    assert(all.size>=4 && all.has('Mandy Jones'),name+': '+[...all]);
    assert.deepEqual([...new Set(studioChoices(full(name,1,without)).map(set=>set.singer.name))],['Mandy Jones'],name);
  }
  assert.equal(new Set(guests.map(set=>set.singer.name)).size,9);
});

test('each style has its own cast, and nobody sings unasked where they do not fit',()=>{
  const cast=casting();
  assert.deepEqual(Object.keys(cast).sort(),names.slice().sort());
  assert.equal(new Set(names.map(name=>JSON.stringify(cast[name]))).size,names.length,'no two styles share a cast');
  for(const name of names) {
    const s=full(name,1), open=studioChoices(s), has=new Set(open.map(set=>set.group));
    for(const set of open) assert(castFit(s,set)>0,name+' '+set.id);
    for(const group in cast[name]) if(group!=='hers') {
      assert(has.has(group),name+' has no hook for '+group);
      // Too far from its own tempo a voice sounds rushed or dragged.
      for(const id in map) if(id.replace(/-\d+$/,'')===group) {
        const stretch=presets[name].bpm/map[id].bpm;
        assert(stretch>.77 && stretch<1.42,name+' '+id+' '+stretch.toFixed(2));
      }
    }
  }
});

test('the better a voice suits a style, the more often it is drawn',()=>{
  const cast=casting();
  for(const name of names) {
    const s=full(name,1), open=studioChoices(s), count={}, total=Object.values(cast[name]).reduce((a,b)=>a+b);
    for(let i=0;i<6000;i++) { const set=studioDraw(s,open,Math.imul(i,2654435761)>>>0), who=set.guest?set.group:'hers'; count[who]=(count[who]||0)+1; }
    for(const who in cast[name]) assert(Math.abs(count[who]/6000-cast[name][who]/total)<.035,name+' '+who+' '+count[who]);
  }
});

test('a hook of hers plays the same with the other singers in the house',()=>{
  names.forEach((name,i)=>{
    const own=studioChoices(full(name,1,without)), sessionId=own[i%own.length].id;
    assert.deepEqual(play(full(name,71+i,stageNames,{sessionId}),64),play(full(name,71+i,without,{sessionId}),64),name);
  });
});

test('the new singers hold notes of the key their set is written in',()=>{
  const pitch=recordingPitch(), minor=[0,2,3,5,7,8,10];
  for(const group of new Set(guests.map(set=>set.group))) {
    // studioSets gives the shift into the key asked for: the root follows.
    const root=((0-guests.find(set=>set.group===group).shift)%12+12)%12+studioRoot();
    let held=0, fits=0;
    for(const id in map) if(id.replace(/-\d+$/,'')===group) {
      const track=[];
      for(let i=0;i<pitch[id].length;i+=2) { const v=parseInt(pitch[id].substr(i,2),16); track.push(v?30+v/4:0); }
      for(let i=0;i+8<=track.length;i++) {
        const part=track.slice(i,i+8);
        if(!part.every(Boolean) || Math.max(...part)-Math.min(...part)>.5) continue;
        held++;
        if(minor.includes(((Math.round(part.reduce((a,b)=>a+b)/8)-root)%12+12)%12)) fits++;
      }
    }
    assert(held>100 && fits/held>.8,group+' '+(100*fits/held).toFixed(0)+'% of '+held);
  }
});
function studioRoot() { const {tonic,scale}=full('Beach',1); return tonic+(['Major','Mixolydian'].includes(scale)?9:0); }

test('a sung line leaves room, and no new hook sings more than Mandy Jones does',()=>{
  const share=s=>{
    let on=0, end=0;
    for(const [at,,bus,,,,gate,lag=0] of play(s)) if(bus===8) {
      const from=at+lag*s.bpm/15, to=from+gate;
      on+=Math.max(0,to-Math.max(from,end)); end=Math.max(end,to);
    }
    return on/(112*16);
  };
  for(const name of names) {
    const open=studioChoices(full(name,1)).filter(set=>set.guest);
    for(const set of open) assert(share(vocalKey(full(name,5,stageNames,{sessionId:set.id})))<.54,name+' '+set.id);
  }
});

test('the marked last word lies inside its clip',()=>{
  const marks=recordingMarks();
  for(const id in map) assert(marks[id][0]>=0 && marks[id][0]<=map[id].steps-1,id);
});

test('in Auto the singers take turns, with no hook twice in 24 tracks',()=>{
  for(const mode of ['Journey','Sunset','Party','Beach']) {
    let s=vocalKey(full('Beach',3)), plan=planSet(s,{},{interval:90,mode});
    const hooks=[], who=[];
    for(let i=0;i<24;i++) {
      const set=studioSet(s);
      hooks.push(set.id); who.push(set.singer.name);
      s=vocalKey({...nextTrack(s,plan),stages:s.stages});
      plan=planSet(s,plan);
    }
    assert.equal(new Set(hooks).size,24,mode);
    const others=who.filter(name=>name!=='Mandy Jones').length;
    assert(others>=8 && others<=18,mode+': '+others+' tracks by the others');
    assert(new Set(who).size>=5,mode);
    assert(!who.some((name,i)=>i>2 && who.slice(i-3,i).every(other=>other===name)),mode+': four in a row by '+who);
  }
});

test('a singer chosen by name sings everything, in every style',()=>{
  for(const singer of ['Mandy Jones',...new Set(guests.map(set=>set.singer.name))]) for(const name of names) for(const seed of [3,8,21]) {
    const s=full(name,seed,stageNames,{voice:{singer}});
    assert.equal(studioSet(s).singer.name,singer,name);
    assert.equal(studioSet(vocalKey(s)).singer.name,singer,name);
  }
  assert.equal(voiceControls({voice:{singer:'Nobody'}}).singer,'');
  assert.equal(voiceControls({}).singer,'');
});
