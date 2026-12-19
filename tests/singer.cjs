'use strict';
// The recorded singer in the whole engine: vocalSong() in vocals.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,makeScore,compositionBars,stages,stageNames,studioSet,studioSets,studioChoices,freshSeed,planSet,nextTrack,vocalTheme,vocalKey,vocalCuts,recordingMap,recordingMarks,
  studioBank,makeBank,createHouser}=require('../tools/core.cjs');
const full=(name,seed=21,more={})=>({...configuration(name),seed,stages:stages(stageNames),...more});
const map=recordingMap(), marks=recordingMarks();
function sing(config,bars,act=()=>{}) {
  const events=[], beats=[];
  let step=0;
  const score=makeScore(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent,take});
  },()=>{},info=>{ if(!info.beat) beats.push(structuredClone(info)); });
  for(;step<bars*16;step++) { act(step,score); score.playStep(); }
  const voice=events.filter(e=>e.bus===8).map(e=>({...e,start:e.at+e.lag*config.bpm/15,end:e.at+e.lag*config.bpm/15+e.gate}));
  return {events,beats,lines:voice.filter(e=>!e.take.chop),cuts:voice.filter(e=>e.take.chop)};
}
// The share of sixteenths of some bars in which a line or a cut sounds.
function presence({lines,cuts},bars) {
  let on=0;
  for(const b of bars) for(let q=b*16;q<b*16+16;q++) if([...lines,...cuts].some(e=>e.start<q+1 && e.end>q)) on++;
  return on/bars.length/16;
}
const inside=(beats,...names)=>beats.map((b,i)=>names.includes(b.section)?i:-1).filter(i=>i>=0);

test('one singer, one hook, one line at a time',()=>{
  for(const name of Object.keys(presets)) for(const seed of [21,71,8123]) {
    const config=full(name,seed), {lines,cuts}=sing(config,96), set=studioSet(vocalKey(config));
    assert(lines.length>4,name);
    for(const e of [...lines,...cuts]) assert(set.family.includes(e.take.id),name+' borrowed '+e.take.id);
    lines.forEach((e,i)=>{ if(i) assert(e.start>=lines[i-1].end-.01,name+' seed '+seed+' sings over itself at bar '+(e.bar+1)); });
    const count={};
    for(const e of lines) count[e.name]=(count[e.name]||0)+1;
    const calls=new Set(set.call.map(id=>map[id].words)), hook=[...calls].reduce((sum,words)=>sum+(count[words]||0),0);
    for(const words in count) if(config.delivery==='Hook') assert(calls.has(words) || count[words]<=hook,name+' repeats "'+words+'" more than its hook');
  }
});

test('a full hook delivery answers itself, sings verses and leaves the band its turns',()=>{
  for(const name of ['Deep House','Piano House','Garage','Party']) {
    let hook=0, words=0, runs=0;
    for(const seed of [21,71,8123,60]) {
      const take=sing(full(name,seed,{delivery:'Hook'}),96);
      hook+=presence(take,inside(take.beats,'Hook','Drop','Lift'))/4;
      words+=new Set(take.lines.map(e=>e.name)).size/4;
      const bars=Array.from({length:96},(_,b)=>presence(take,[b]));
      for(let b=1,n=0;b<96;b++) { n=bars[b]<.1?n+1:0; if(n===2) runs++; }
    }
    assert(hook>.45 && hook<.95,name+' sings in '+Math.round(100*hook)+'% of its hooks and drops');
    assert(words>=4,name+' has '+words+' different lines');
    assert(runs>=4,name+' never rests');
  }
});

test('Sparse sings less than Hook, and Chops cuts more and sings fewer lines',()=>{
  const sum={};
  for(const delivery of ['Sparse','Hook','Chops']) {
    const all=sum[delivery]={lines:0,cuts:0};
    for(const name of ['Deep House','Tech House','Beach']) for(const seed of [21,71]) {
      const {lines,cuts}=sing(full(name,seed,{delivery}),96);
      all.lines+=lines.length; all.cuts+=cuts.length;
    }
  }
  assert(sum.Sparse.lines<.6*sum.Hook.lines && sum.Sparse.cuts<.2*sum.Hook.cuts);
  assert(sum.Chops.lines<sum.Hook.lines && sum.Chops.cuts>1.3*sum.Hook.cuts);
});

test('the build hands the voice to the drop, on the downbeat or in the gap before it',()=>{
  let landed=0, gapped=0, drops=0;
  for(const name of ['Deep House','Piano House','Garage','Tech House','Beach','Party','Hard Party']) for(const seed of [2,21,60,71]) {
    const {beats,lines,cuts}=sing(full(name,seed),144);
    beats.forEach((info,b)=>{
      if(info.section!=='Drop' || beats[b-1]?.section!=='Build' || b+4>beats.length) return;
      drops++;
      const before=lines.filter(e=>e.start<b*16 && e.start>=b*16-48).at(-1);
      if(before) {
        const last=before.start+marks[before.take.id][0]-b*16;
        if(Math.abs(last)<.02) landed++;
        else if(last>-6 && last<0 && before.end<=b*16+6) {
          gapped++;
          assert(lines.some(e=>e.bar===b),name+' ends its build in the gap with no hook to open the drop');
        }
      }
      // The cuts speed up towards it.
      const build=k=>cuts.filter(e=>e.bar===b-4+k && e.take.thin).length;
      assert(build(1)>=build(0),name);
      // And the hook is sung inside the first eight bars.
      const own=new Set(vocalTheme(vocalKey(full(name,seed)),info.groove).call);
      assert(lines.some(e=>own.has(e.take.id) && e.bar>=b-1 && e.bar<b+8),name+' seed '+seed+' drop without its hook');
    });
  }
  assert(landed+gapped>=.9*drops,landed+' landed and '+gapped+' gapped of '+drops);
  assert(landed>0 && gapped>0);
});

test('cut syllables start on real syllables and are tuned to the chord',()=>{
  let tuned=0;
  for(const name of ['Tech House','Piano House']) {
    const config=full(name,21), {cuts,beats}=sing(config,96);
    assert(cuts.length>30);
    for(const e of cuts) {
      const at=vocalCuts(e.take.id).find(([start])=>start===e.take.chop[0]);
      assert(at,name+' cut inside a syllable');
      assert(Math.abs(e.take.chop[1])<=5 && e.gate>0 && e.gate<=7);
      if(e.take.chop[1] && at[2]) {
        const pitch=Math.round(at[2]+e.take.shift)+e.take.chop[1];
        assert(beats[e.bar].notes.some(n=>(n-pitch)%12===0),name+' cut off the chord at bar '+(e.bar+1));
        tuned++;
      }
    }
  }
  assert(tuned>20);
});

test('the display shows what is sung, in every section, with a cue and a hold',()=>{
  for(const [name,act] of [['Piano House'],['Tech House'],['Deep House',(step,score)=>{
    if(step===200) score.control({hold:true});
    if(step===330) score.control({vocalCue:true});
    if(step===700) score.control({hold:false,jump:'Build'});
  }]]) {
    const config=full(name,71), {events,beats}=sing(config,96,act);
    let first=0;
    for(let b=1;b<=96;b++) if(b===96 || beats[b].bar===1) {
      if(b-first===8) {
        const plan=compositionBars(configuration(),beats[b-1]);
        const played=Array.from({length:8},(_,k)=>events.filter(e=>e.bar===first+k).map(({bar,at,take,...e})=>e));
        assert.equal(JSON.stringify(plan.map(x=>x.events.map(({take,...e})=>e))),JSON.stringify(played),name+' bar '+(first+1));
      }
      first=b;
    }
  }
});

test('the voice stays up in the breakdown and in the gap, at any block size',()=>{
  const rate=16000, config=full('Piano House',21), bank={...makeBank(rate,studioBank(config))}, bar=rate*240/config.bpm;
  const take=(mask,sizes)=>{
    const engine=createHouser(rate,config,()=>{},bank), frames=Math.round(48*bar), L=new Float32Array(frames), R=new Float32Array(frames);
    engine.control({mask});
    for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
    return L;
  };
  const voice=take(256,[128]), other=take(256,[37,128,900]);
  assert(voice.every(Number.isFinite));
  assert(voice.every((v,i)=>v===other[i]),'block size');
  const {beats,lines}=sing(config,48), drop=beats.findIndex(b=>b.section==='Drop');
  const level=e=>{ let p=0; const from=Math.round(e.start*bar/16), to=Math.round(e.end*bar/16); for(let i=from;i<to;i++) p+=voice[i]**2; return 10*Math.log10(p/(to-from)); };
  const hook=studioSet(vocalKey(config)).call, same=lines.filter(e=>hook.includes(e.take.id) && e.end<48*16);
  const inBreak=same.filter(e=>beats[e.bar].section==='Break').map(level), inHook=same.filter(e=>beats[e.bar].section==='Hook').map(level);
  assert(Math.max(...inBreak)>Math.max(...inHook)-6,'the singer goes down with the band: '+Math.max(...inBreak).toFixed(1)+' and '+Math.max(...inHook).toFixed(1));
  let gap=0;
  for(let i=Math.round((drop-.2)*bar);i<Math.round((drop-.02)*bar);i++) gap=Math.max(gap,Math.abs(voice[i]));
  assert(gap>.01,'the line into the drop is muted in the gap');
});

test('a style goes through all its hooks before one returns, by hand and in Auto',()=>{
  for(const name of Object.keys(presets)) {
    const choices=studioChoices(full(name)).length, heard=[];
    assert(choices>=20,name+' has '+choices+' hooks');
    for(let i=0,seed=5;i<Math.min(choices,40);i++) {
      seed=freshSeed(full(name),heard,seed+i);
      const {id}=studioSet(full(name,seed));
      assert(!heard.includes(id),name+' repeats '+id+' after '+(heard.indexOf(id)+1));
      heard.unshift(id);
    }
  }
  for(const mode of ['Journey','Beach','Party']) for(const seed of [3,71]) {
    let s=vocalKey(full('Beach',seed)), plan=planSet(s,{},{interval:90,mode});
    const heard=[], singers=new Set();
    for(let i=0;i<20;i++) {
      const set=studioSet(s);
      heard.push(set.id); singers.add(set.singer.name);
      s=vocalKey({...nextTrack(s,plan),stages:s.stages});
      plan=planSet(s,plan);
    }
    assert.equal(new Set(heard).size,20,mode+' repeats a hook');
    assert(singers.size>=4,mode+' has '+singers.size+' singers');
  }
});

test('a long track brings a second song from the same singer, in the same key',()=>{
  let changed=0;
  for(const name of Object.keys(presets)) for(const seed of [2,21,71]) {
    const config=vocalKey(full(name,seed)), one=vocalTheme(config,1), two=vocalTheme(config,2);
    assert.equal(one.id,config.sessionId||studioSet(config).id);
    assert.equal(vocalTheme(config,3).id,one.id);
    assert.equal(two.singer.name,one.singer.name);
    assert.equal(two.shift,0);
    for(const id of two.call) assert(one.family.includes(id),'the engine has not loaded '+id);
    if(two.id!==one.id) changed++;
  }
  assert(changed>20);
});

test('every clip names its singer, and those who ask for a credit can be given one',()=>{
  const {recordingSingers}=require('../tools/core.cjs'), singers=recordingSingers();
  for(const id in map) {
    const who=singers[id.split('-')[0]];
    assert(who?.name && who.work && /^https:/.test(who.url) && /^CC(0| BY)/.test(who.licence),id);
  }
  assert(new Set(studioSets(full('Beach')).map(set=>set.singer.name)).size>=7);
  for(const set of studioSets(full('Beach'))) assert(set.call.length && set.answer.length && set.verse.length>=2,set.id);
});

test('clips polished ahead by the page sound exactly as the engine would make them',()=>{
  const {createHouser:make,polishVoice}=require('../tools/core.cjs'), rate=16000, config=full('Piano House',5);
  const clips=studioBank(config), ready=Object.fromEntries(Object.entries(clips).map(([id,{left}])=>[id,{polished:polishVoice(left,marks[id][1])}]));
  const take=recordings=>{
    const engine=make(rate,config,()=>{},makeBank(rate,recordings)), n=Math.round(40*rate*240/config.bpm), L=new Float32Array(n), R=new Float32Array(n);
    engine.render(L,R);
    return L;
  };
  const a=take(clips), b=take(ready);
  assert(a.every((v,i)=>v===b[i]) && a.some(v=>Math.abs(v)>.1));
});
