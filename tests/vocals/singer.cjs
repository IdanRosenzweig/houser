'use strict';

// the recorded singer in the whole engine: vocal_song() in vocals.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {plans,presets,configuration,make_score,composition_bars,stages,stage_names,studio_set,studio_sets,studio_choices,fresh_seed,plan_set,next_track,vocal_theme,vocal_key,vocal_cuts,recording_map,recording_marks,studio_bank,make_bank,create_houser,voice_controls,with_vocals}=require('#core');
const full=(name,seed=21,more={})=>({...configuration(name),seed,stages:stages(stage_names),...more});
const map=recording_map(), marks=recording_marks();

function sing(config,bars,act=()=>{}) {
  const events=[], beats=[];
  let step=0;

  const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent,take});
  },()=>{},info=>{
    if (!info.beat) {
      beats.push(structuredClone(info));
    }
  });

  for(;step<bars*16;step++) { act(step,score); score.play_step(); }
  const voice=events.filter(e=>e.bus===8).map(e=>({...e,start:e.at+e.lag*config.bpm/15,end:e.at+e.lag*config.bpm/15+e.gate}));
  return {events,beats,lines:voice.filter(e=>!e.take.chop),cuts:voice.filter(e=>e.take.chop)};
}

// the share of sixteenths of some bars in which a line or a cut sounds.
function presence({lines,cuts},bars) {
  let on=0;

  for(const b of bars) {
    for(let q=b*16;q<b*16+16;q++) {
      if ([...lines,...cuts].some(e=>e.start<q+1 && e.end>q)) {
        on++;
      }
    }
  }

  return on/bars.length/16;
}

const inside=(beats,...names)=>beats.map((b,i)=>names.includes(b.section)?i:-1).filter(i=>i>=0);

test('one singer, one hook, one line at a time',()=>{
  for(const name of Object.keys(presets)) {
    for(const seed of [21,71,8123]) {
      const config=full(name,seed), {lines,cuts}=sing(config,96), set=studio_set(vocal_key(config));
      assert(lines.length>4,name);
      for(const e of [...lines,...cuts]) assert(set.family.includes(e.take.id),name+' borrowed '+e.take.id);

      lines.forEach((e,i)=>{
        if (i) {
          assert(e.start>=lines[i-1].end-.01,name+' seed '+seed+' sings over itself at bar '+(e.bar+1));
        }
      });

      const count={};
      for(const e of lines) count[e.name]=(count[e.name]||0)+1;
      const calls=new Set(set.call.map(id=>map[id].words)), hook=[...calls].reduce((sum,words)=>sum+(count[words]||0),0);

      for(const words in count) {
        if (config.delivery==='Hook') {
          assert(calls.has(words) || count[words]<=hook,name+' repeats "'+words+'" more than its hook');
        }
      }
    }
  }
});

test('a full hook delivery answers itself, sings verses and leaves the band its turns',()=>{
  for(const name of ['Deep House','Piano House','Garage','Pop House']) {
    let hook=0, words=0, runs=0;

    for(const seed of [21,71,8123,60]) {
      const take=sing(full(name,seed,{delivery:'Hook'}),96);
      hook+=presence(take,inside(take.beats,'Hook','Drop','Lift'))/4;
      words+=new Set(take.lines.map(e=>e.name)).size/4;
      const bars=Array.from({length:96},(_,b)=>presence(take,[b]));

      for(let b=1,n=0;b<96;b++) {
        n=bars[b]<.1?n+1:0;

        if (n===2) {
          runs++;
        }
      }
    }

    assert(hook>.36 && hook<.95,name+' sings in '+Math.round(100*hook)+'% of its hooks and drops');
    assert(words>=4,name+' has '+words+' different lines');
    assert(runs>=4,name+' never rests');
  }
});

test('Sparse sings less than Hook, and Chops cuts more',()=>{
  const sum={};

  for(const delivery of ['Sparse','Hook','Chops']) {
    const all=sum[delivery]={lines:0,cuts:0};

    for(const name of ['Deep House','Afro House','Tropical House']) {
      for(const seed of [21,71,121,171]) {
        const {lines,cuts}=sing(full(name,seed,{delivery}),96);
        all.lines+=lines.length;
        all.cuts+=cuts.length;
      }
    }
  }

  assert(sum.Sparse.lines<.7*sum.Hook.lines && sum.Sparse.cuts<.2*sum.Hook.cuts);
  assert(sum.Chops.lines<1.1*sum.Hook.lines && sum.Chops.cuts>1.3*sum.Hook.cuts);
});

test('the build hands the voice to the drop, on the downbeat or in the gap before it',()=>{
  let landed=0, gapped=0, drops=0;

  for(const name of Object.keys(presets)) {
    if (presets[name].delivery!=='Sparse') {
      for(const seed of [2,21,60,71]) {
        const {beats,lines,cuts}=sing(full(name,seed),144);

        beats.forEach((info,b)=>{
          if (info.section!=='Drop' || beats[b-1]?.section!=='Build' || b+4>beats.length) {
            return;
          }

          // where the hook is sung over the silence on its own, it starts again on the drop.
          if (plans[name].alone) {
            assert(lines.some(e=>e.start<b*16-3 && e.end>b*16-4),name+' is silent before the drop');
            assert(lines.some(e=>e.bar===b),name+' does not open the drop');
            return;
          }

          drops++;
          const before=lines.filter(e=>e.start<b*16 && e.start>=b*16-48).at(-1);

          if (before) {
            const last=before.start+marks[before.take.id][0]-b*16;

            if (Math.abs(last)<.02) {
              landed++;

            } else if (last>-6 && last<0 && before.end<=b*16+6) {
              gapped++;
              assert(lines.some(e=>e.bar===b),name+' ends its build in the gap with no hook to open the drop');
            }
          }

          // no syllable is stuttered on the way in.
          assert(!cuts.some(e=>e.bar>=b-4 && e.bar<b && e.take.thin),name);
          // and the hook is sung inside the first eight bars, or into them: a hook of more than two bars starts that far before its last word lands.
          const own=new Set(vocal_theme(vocal_key(full(name,seed)),info.groove).call);
          assert(lines.some(e=>own.has(e.take.id) && e.end>b*16 && e.bar<b+8),name+' seed '+seed+' drop without its hook');
        });
      }
    }
  }

  assert(landed+gapped>=.9*drops,landed+' landed and '+gapped+' gapped of '+drops);
  assert(landed>0 && gapped>0);
});

test('cut syllables start on real syllables and are tuned to the chord',()=>{
  let tuned=0;

  for(const [name,least] of [['Tech House',30],['Piano House',10]]) {
    for(let seed=21,seen=0;seen<least || seed<25;seed++) {
      assert(seed<60,name+' has next to no cuts');
      const config=full(name,seed), {cuts,beats}=sing(config,96);
      seen+=cuts.length;

      for(const e of cuts) {
        const at=vocal_cuts(e.take.id).find(([start])=>start===e.take.chop[0]);
        assert(at,name+' cut inside a syllable');
        assert(Math.abs(e.take.chop[1])<=5 && e.gate>0 && e.gate<=7);

        if (e.take.chop[1] && at[2]) {
          const pitch=Math.round(at[2]+e.take.shift)+e.take.chop[1];
          assert(beats[e.bar].notes.some(n=>(n-pitch)%12===0),name+' cut off the chord at bar '+(e.bar+1));
          tuned++;
        }
      }
    }
  }

  assert(tuned>12);
});

test('the display shows what is sung, in every section, with a cue and a hold',()=>{
  for(const [name,act] of [['Piano House'],['Tech House'],['Deep House',(step,score)=>{
    if (step===200) {
      score.control({hold:true});
    }

    if (step===330) {
      score.control({vocal_cue:true});
    }

    if (step===700) {
      score.control({hold:false,jump:'Build'});
    }
  }]]) {
    const config=full(name,71), {events,beats}=sing(config,96,act);
    let first=0;

    for(let b=1;b<=96;b++) {
      if (b===96 || beats[b].bar===1) {
        if (b-first===8) {
          const plan=composition_bars(configuration(),beats[b-1]);
          const played=Array.from({length:8},(_,k)=>events.filter(e=>e.bar===first+k).map(({bar,at,take,...e})=>e));
          assert.equal(JSON.stringify(plan.map(x=>x.events.map(({take,...e})=>e))),JSON.stringify(played),name+' bar '+(first+1));
        }

        first=b;
      }
    }
  }
});

test('the voice stays up in the breakdown and in the gap, at any block size',()=>{
  const rate=16000, config=full('Piano House',21), bank={...make_bank(rate,studio_bank(config))}, bar=rate*240/config.bpm;

  const take=(mask,sizes)=>{
    const engine=create_houser(rate,config,()=>{},bank), frames=Math.round(48*bar), L=new Float32Array(frames), R=new Float32Array(frames);
    engine.control({mask});
    for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
    return L;
  };

  const voice=take(256,[128]), other=take(256,[37,128,900]);
  assert(voice.every(Number.isFinite));
  assert(voice.every((v,i)=>v===other[i]),'block size');
  const {beats,lines}=sing(config,48), drop=beats.findIndex(b=>b.section==='Drop');
  const level=e=>{ let p=0; const from=Math.round(e.start*bar/16), to=Math.round(e.end*bar/16); for(let i=from;i<to;i++) p+=voice[i]**2; return 10*Math.log10(p/(to-from)); };
  const hook=studio_set(vocal_key(config)).call, same=lines.filter(e=>hook.includes(e.take.id) && e.end<48*16);
  const in_break=same.filter(e=>['Break','Build'].includes(beats[e.bar].section)).map(level), in_hook=same.filter(e=>['Groove','Hook','Drop'].includes(beats[e.bar].section)).map(level);
  assert(Math.max(...in_break)>Math.max(...in_hook)-6,'the singer goes down with the band: '+Math.max(...in_break).toFixed(1)+' and '+Math.max(...in_hook).toFixed(1));
  let gap=0;
  for(let i=Math.round((drop-.2)*bar);i<Math.round((drop-.02)*bar);i++) gap=Math.max(gap,Math.abs(voice[i]));
  assert(gap>.01,'the line into the drop is muted in the gap');
});

test('a style goes through all its hooks before one returns, by hand and in Auto',()=>{
  for(const name of Object.keys(presets)) {
    const choices=studio_choices(full(name)).length, heard=[];
    assert(choices>=19,name+' has '+choices+' hooks');

    for(let i=0,seed=5;i<Math.min(choices,40);i++) {
      seed=fresh_seed(full(name),heard,seed+i);
      const {id}=studio_set(full(name,seed));
      assert(!heard.includes(id),name+' repeats '+id+' after '+(heard.indexOf(id)+1));
      heard.unshift(id);
    }
  }

  for(const mode of ['All-Nighter','Beach','Party']) {
    for(const seed of [3,71]) {
      let s=vocal_key(full('Tropical House',seed)), plan=plan_set(s,{},{interval:90,mode});
      const heard=[], singers=new Set();

      for(let i=0;i<20;i++) {
        const set=studio_set(s);
        heard.push(set.id);
        singers.add(set.singer.name);
        s=vocal_key({...next_track(s,plan),stages:s.stages});
        plan=plan_set(s,plan);
      }

      assert.equal(new Set(heard).size,20,mode+' repeats a hook');
      assert(singers.size>=5 && singers.has('Mandy Jones'),mode+' keeps to '+[...singers]);
    }
  }
});

test('a long track brings a second song from the same singer, in the same key',()=>{
  let changed=0;

  for(const name of Object.keys(presets)) {
    for(const seed of [2,21,71]) {
      const config=vocal_key(full(name,seed)), one=vocal_theme(config,1), two=vocal_theme(config,2);
      assert.equal(one.id,config.session_id||studio_set(config).id);
      assert.equal(vocal_theme(config,3).id,one.id);
      assert.equal(two.singer.name,one.singer.name);
      assert.equal(two.shift,0);
      for(const id of two.call) assert(one.family.includes(id),'the engine has not loaded '+id);

      if (two.id!==one.id) {
        changed++;
      }
    }
  }

  assert(changed>20);
});

test('every clip names its singer and the terms',()=>{
  const {recording_singers}=require('#core'), singers=recording_singers(), free=new Set(['Mandy Jones','ESARA']);

  for(const id in map) {
    const who=singers[id.split('-')[0]];
    assert(who?.name && who.work && /^https:/.test(who.url),id);
    assert.equal(who.licence,free.has(who.name)?'CC0 1.0':who.name==='Tom McKenzie'?'CC BY 4.0':'CC BY 3.0',id);
  }

  assert.equal(Object.keys(map).length,291);
  for(const set of studio_sets(full('Tropical House'))) assert(set.call.length && set.answer.length && set.verse.length>=2,set.id);
});

test('clips polished ahead by the page sound exactly as the engine would make them',()=>{
  const {create_houser:make,polish_voice}=require('#core'), rate=16000, config=full('Piano House',5);
  const clips=studio_bank(config), ready=Object.fromEntries(Object.entries(clips).map(([id,{left}])=>[id,{polished:polish_voice(left,marks[id][1])}]));

  const take=recordings=>{
    const engine=make(rate,config,()=>{},make_bank(rate,recordings)), n=Math.round(40*rate*240/config.bpm), L=new Float32Array(n), R=new Float32Array(n);
    engine.render(L,R);
    return L;
  };

  const a=take(clips), b=take(ready);
  assert(a.every((v,i)=>v===b[i]) && a.some(v=>Math.abs(v)>.1));
});

// ---- the Vocals box: how the singer is arranged, as a person can set it.
const voiced=(name,seed,voice,more={})=>full(name,seed,{...more,...(voice?{voice}:null)});
const strip=take=>take.events.filter(e=>e.bus!==8).map(e=>[e.at,e.name,e.bus,e.level,e.note]);

test('the singer controls default to the arranger\'s own choices and reject anything else',()=>{
  const plain={rest:[],lines:'All',double:true,harmony:true,second:true,journey:true,cuts:100,echo:100,singer:''};
  assert.deepEqual(voice_controls(),plain);
  assert.deepEqual(voice_controls({voice:{rest:'Drop',lines:'Loud',double:0,cuts:151,echo:-1,more:1}}),{...plain,double:true});
  assert.deepEqual(voice_controls({voice:{rest:['Drop','Chorus','Groove'],lines:'Hook',double:false,harmony:false,second:false,journey:false,cuts:0,echo:200,singer:'Rafa'}}),{rest:['Groove','Drop'],lines:'Hook',double:false,harmony:false,second:false,journey:false,cuts:0,echo:200,singer:'Rafa'});

  // saying nothing, or saying only the defaults, plays the same notes.
  for(const name of ['Deep House','Tech House']) {
    const a=sing(full(name,25),64).events, b=sing(voiced(name,25,{}),64).events, c=sing(voiced(name,25,plain),64).events;
    assert.deepEqual(b,a);
    assert.deepEqual(c,a);
  }

  // the arrangement follows its owner to another style, whether or not they chose the hook too.
  assert.deepEqual(with_vocals(configuration('Garage'),{voice:{echo:150}}).voice,{echo:150});
  assert.deepEqual(with_vocals(configuration('Garage'),{voice:{echo:150},voice_edited:true,vocal:'Studio',delivery:'Hook'}).voice,{echo:150});
  assert(!('voice' in with_vocals({...configuration('Garage'),voice:{echo:150}})));
});

test('the singer sits out the parts of a track that are switched off, and only those',()=>{
  const parts={Groove:['Groove','Dub'],Hook:['Hook','Response'],Break:['Break'],Build:['Build'],Drop:['Drop','Lift']};

  for(const name of ['Deep House','Piano House','Tech House']) {
    const all=sing(full(name,25),112), heard=section=>all.lines.concat(all.cuts).some(e=>all.beats[e.bar].section===section);

    for(const [part,sections] of Object.entries(parts)) {
      if (!sections.some(heard)) {
        continue;
      }

      const take=sing(voiced(name,25,{rest:[part]}),112), voice=take.lines.concat(take.cuts);
      for(const e of voice) assert(!sections.includes(take.beats[e.bar].section),name+' sings in a '+take.beats[e.bar].section+' at bar '+(e.bar+1)+' with '+part+' off');
      assert(voice.length,name+' is silent with only '+part+' off');
      // the form of the track is the same: only the voice left.
      assert.deepEqual(take.beats.map(b=>b.section),all.beats.map(b=>b.section));
    }

    const none=sing(voiced(name,25,{rest:Object.keys(parts)}),112);
    assert.equal(none.lines.length+none.cuts.length,0,name);
  }
});

test('Hook only sings the hook and leaves its replies and verses to the band',()=>{
  for(const name of ['Deep House','Piano House','Garage','Pop House']) {
    for(const seed of [21,71]) {
      const config=voiced(name,seed,{lines:'Hook',second:false}), set=studio_set(vocal_key(config));
      // by recording: a hook may come back as its last words alone.
      const calls=new Set(set.call);
      const take=sing(config,112), all=sing(voiced(name,seed,{second:false}),112);
      assert(take.lines.length>3,name);
      for(const e of take.lines) assert(calls.has(e.take.id),name+' seed '+seed+' sings "'+e.name+'" at bar '+(e.bar+1));
      assert(all.lines.some(e=>!calls.has(e.take.id)),name+' has no replies to leave out');
      assert(take.lines.length<all.lines.length,name);
    }
  }
});

test('doubling, harmonies and the second hook each switch off alone',()=>{
  let partners=0, doubled=0, joined=0;

  // a spoken hook takes no harmony.
  for(const name of ['Deep House','Piano House','Garage','Pop House']) {
    const all=sing(full(name,21),112), count=(take,flag)=>take.lines.filter(e=>e.take[flag]).length;
    doubled+=count(all,'double');
    joined+=count(all,'harmony');
    const single=sing(voiced(name,21,{double:false}),112);
    assert.equal(count(single,'double'),0,name);
    assert.equal(single.lines.length,all.lines.length);
    assert.equal(count(single,'harmony'),count(all,'harmony'));
    const dry=sing(voiced(name,21,{harmony:false}),112);
    assert.equal(count(dry,'harmony'),0,name);
    assert.equal(count(dry,'double'),count(all,'double'));
    // the band plays the same notes whatever is layered on the voice.
    assert.deepEqual(strip(single),strip(all));
    assert.deepEqual(strip(dry),strip(all));
    const config=vocal_key(full(name,21)), family=new Set(studio_set(config).family);

    if (vocal_theme(config,2).id===studio_set(config).id) {
      continue;
    }

    partners++;
    assert.equal(vocal_theme(vocal_key(voiced(name,21,{second:false})),2).id,studio_set(config).id);
    const one=sing(voiced(name,21,{second:false}),112);
    for(const e of one.lines.concat(one.cuts)) assert(family.has(e.take.id),name+' brings another hook at bar '+(e.bar+1));
  }

  assert(partners>0,'no style had a second hook to switch off');
  assert(doubled>8 && joined>8,doubled+' doubles and '+joined+' harmonies to switch off');
  assert.equal(sing(voiced('Deep House',21,{harmony:false}),112).lines.filter(e=>e.take.harmony).length,0);
});

test('the cut syllables and the echo follow their sliders, and nothing else moves',()=>{
  for(const name of ['Deep House','Acid House','Bass House']) {
    const all=sing(full(name,25),96);
    assert(all.cuts.length>4,name+' has '+all.cuts.length+' cuts');
    const none=sing(voiced(name,25,{cuts:0}),96), half=sing(voiced(name,25,{cuts:50}),96), loud=sing(voiced(name,25,{cuts:150}),96);
    assert.equal(none.cuts.length,0,name);
    assert.deepEqual(none.lines,all.lines);
    assert.equal(half.cuts.length,all.cuts.length);
    half.cuts.forEach((e,i)=>assert(Math.abs(e.level-all.cuts[i].level/2)<1e-9));
    loud.cuts.forEach((e,i)=>assert(Math.abs(e.level-all.cuts[i].level*1.5)<1e-9));
    assert.deepEqual(half.lines,all.lines);
    const dry=sing(voiced(name,25,{echo:0}),96), wet=sing(voiced(name,25,{echo:200}),96);
    const voice=take=>take.events.filter(e=>e.bus===8);
    assert(voice(all).some(e=>e.accent>.5),name);
    assert(voice(dry).every(e=>e.accent===0),name+' still echoes');
    voice(wet).forEach((e,i)=>assert(Math.abs(e.accent-Math.min(1.25,2*voice(all)[i].accent))<1e-9,name));
    // only the send moved: the same lines at the same levels.
    assert.deepEqual(voice(dry).map(e=>[e.at,e.name,e.level,e.gate]),voice(all).map(e=>[e.at,e.name,e.level,e.gate]));
    assert.deepEqual(strip(dry),strip(all));
  }
});
