'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,choices,drop_choices,channels,keys,stages,stage_names,track_lengths,set_bars,studio_sets,studio_set,make_score,with_modes,plan_set,configuration,ai_providers,ai_connection,ai_missing,ai_request,ai_models_request,ai_model_names,ai_reply,ai_guide,ai_question,ai_json,ai_track,ai_decision,ai_config,ai_line,ai_conductor,processor_source}=require('#core');

// the AI DJ is three things, each tested here without a network: what a model is told and may answer (ai.js), the conductor that keeps its set list, and the mode beside the engine that plays the list (modes.js).
// the model in these tests is a script.

const answer=(tracks,rest={})=>JSON.stringify({say:'Here we go.',plan:'Phase one.',tracks,...rest});
const full=track=>({...ai_config(track,{seed:7}),stages:stages(stage_names)});

const entry=(id,raw,seed=id)=>{
  const track=ai_track(raw), config={...ai_config(track,{seed}),stages:stages(stage_names)};
  return {id,config,bars:set_bars(config.bpm,track.seconds)};
};

test('the guide names every style and every choice on the panel, so it cannot fall behind them',()=>{
  const guide=ai_guide();
  for(const name of Object.keys(presets)) assert(guide.includes('  '+name+': '+presets[name].bpm+' BPM'),name);
  for(const list of Object.values({...choices,...drop_choices})) for(const option of list) assert(guide.includes(option),option);
  for(const name of [...channels,...keys,...track_lengths.map(String)]) assert(guide.includes(name),name);
  for(const set of studio_sets({})) assert(guide.includes(set.id+' "'+set.title+'"'),set.id);
  assert(studio_sets({}).length>=58);
});

test('an answer is read however the model wraps it',()=>{
  const plain='{"say":"a","tracks":[{"style":"Tropical House"}]}';

  for(const text of [
    plain,'```json\n'+plain+'\n```','Sure, here is the plan:\n'+plain+'\nEnjoy!',
    '<think>The listener wants {calm} music.</think>\n'+plain,'```\n'+plain+'\n```'
  ]) {
    assert.deepEqual(ai_decision(text).tracks.map(track=>track.style),['Tropical House'],text);
  }

  // a lone track is a list of one.
  assert.equal(ai_decision('{"style":"garage","seconds":60}').tracks[0].style,'Garage');
  assert.throws(()=>ai_json('I would play something calm.'),/no JSON object/);
  assert.throws(()=>ai_json('{"tracks":[{"style":}]}'),/does not parse/);
  assert.throws(()=>ai_decision('{"say":"hello"}'),/no "tracks"/);
  assert.throws(()=>ai_decision('{"tracks":[{"style":"Trance"}]}'),/no style "Trance"/);
});

test('a track is checked: names are matched, numbers are kept in range and mistakes are left out',()=>{
  const problems=[];

  const track=ai_track({
    style:'bass  house',
    seconds:200,
    tempo:'160',
    energy:-5,
    swing:55,
    key:'Bb',
    scale:'dorian',
    kit:'Loud',
    bass:'acid',
    bass_rhythm:'tresillo',
    drops:'rare',
    drop_style:'half time',
    drop_length:8,
    build_length:'16',
    levels:{kick:0,voice:120,cowbell:50},
    hook:'Put It On Me',
    phrasing:'sparse',
    voice_rests:['drop','Chorus'],
    voice_lines:'hook',
    why:'  peak   time  '
  },problems);

  assert.equal(track.style,'Bass House');
  assert.equal(track.seconds,180);

  assert.deepEqual(track.set,{
    bpm:145,
    energy:0,
    swing:40,
    scale:'Dorian',
    low:'Acid',
    bass_pattern:'Tresillo',
    drop_every:'Rare',
    drop_style:'Half-time',
    drop_bars:'8',
    drop_build:'16',
    tonic:10,
    delivery:'Sparse'
  });

  assert.deepEqual(track.levels,{kick:0,voice:100});
  assert.equal(track.hook,'putit');
  assert.deepEqual(track.voice,{rest:['Drop'],lines:'Hook'});
  assert.equal(track.why,'peak time');
  assert.deepEqual(problems,['kit has no "Loud"']);
  // what the model is shown of its own track is what was understood.
  assert.equal(track.asked.kit,undefined);
  assert.equal(track.asked.key,'B♭');
  assert.equal(ai_track({style:'Tropical House'}).seconds,90);
  // a model that answers with a place gets the style that used to have its name.
  assert.equal(ai_track({style:'beach'}).style,'Tropical House');
  assert.equal(ai_track({style:'Tropical House',seconds:44}).seconds,30);

  for(const [name,tonic] of [['C',0],['c#',1],['Db',1],['E♭',3],['F sharp',6],['A flat minor',8],['B',11],['Cb',11]]) {
    assert.equal(ai_track({style:'Tropical House',key:name}).set.tonic,tonic,name);
  }

  assert.equal(ai_track({style:'Tropical House',vocals:'off',hook:'putit'}).hook,undefined);
  assert.equal(ai_track(null),null);
});

test('a track becomes the config a person would make: the style, with what the model set',()=>{
  const plain=ai_config(ai_track({style:'Tech House'}),{seed:3});
  const preset=configuration('Tech House');

  for(const key of Object.keys(preset)) {
    if (!['seed','stages','mix'].includes(key)) {
      assert.deepEqual(plain[key],preset[key],key);
    }
  }

  assert.deepEqual(plain.mix,preset.mix);
  assert.equal(plain.dj_mode,'AI');
  assert.equal(plain.manual_seed,false);
  assert.equal(plain.mode,'Tech House');
  const set=ai_config(ai_track({style:'Tech House',tempo:124,drops:'None',levels:{kick:0},vocals:'off',energy:30}),{seed:3});
  assert.equal(set.bpm,124);
  assert.equal(set.drop_every,'None');
  assert.equal(set.energy,30);
  assert.equal(set.mix.kick,0);
  assert.equal(set.mix.bass,preset.mix.bass);
  assert.equal(set.vocal,'Off');
  // the preset itself is not touched.
  assert.notEqual(presets['Tech House'].mix.kick,0);
  // a named hook is the one sung, and a track that names none avoids the hooks heard lately.
  const pinned={...ai_config(ai_track({style:'Tech House',hook:'putit'}),{seed:3}),stages:stages(stage_names)};
  assert.equal(studio_set(pinned).id,'putit');
  const sung=[];

  for(let i=0;i<12;i++) {
    const config={...ai_config(ai_track({style:'Pop House'}),{seed:1000+i,sung}),stages:stages(stage_names)};
    const fresh=ai_config({...ai_track({style:'Pop House'}),set:{}},{seed:1000+i,sung});
    assert.equal(config.seed,fresh.seed);
    sung.unshift(studio_set({...config,seed:config.seed}).id);
  }

  assert.equal(ai_line(ai_track({style:'Tech House',seconds:60}),set),'Tech House · 124 BPM · 60 s · drops none · no vocals');
});

test('every track a model can ask for plays',()=>{
  const fields={
    scale:choices.scale,
    kit:choices.kit,
    bass:choices.low,
    bass_rhythm:choices.bass_pattern,
    chords:choices.keysound,
    harmony:choices.harmony,
    lead:choices.instrument,
    melody:choices.melody,
    arrangement:choices.arrangement,
    drops:drop_choices.drop_every,
    drop_style:drop_choices.drop_style,
    drop_length:drop_choices.drop_bars,
    build_length:drop_choices.drop_build
  };

  let n=0;

  for(const style of Object.keys(presets)) {
    const raw={
      style,
      seconds:track_lengths[n%track_lengths.length],
      tempo:100+(n*7)%46,
      key:keys[n%12],
      energy:(n*37)%101,
      swing:(n*11)%41,
      vocals:n%3===0?'off':'on',
      phrasing:['Hook','Sparse','Chops'][n%3],
      voice_rests:n%2?['Drop','Build']:[],
      levels:n%4===0?{kick:0,pad:0}:{}
    };

    for(const [id,list] of Object.entries(fields)) raw[id]=list[(n+id.length)%list.length];
    const config=full(ai_track(raw));
    const score=make_score(config,()=>{},()=>{},()=>{});
    score.control({track_bars:set_bars(config.bpm,raw.seconds)});
    for(let step=0;step<48*16;step++) score.play_step();
    n++;
  }

  assert.equal(n,Object.keys(presets).length);
});

test('a question goes out in the format of the connection, and the key travels only in a header',()=>{
  const claude=ai_connection({provider:'Claude',key:'sk-test'});
  assert.equal(claude.endpoint,'https://api.anthropic.com');
  assert.equal(claude.model,'claude-opus-5-6');
  const sent=ai_request(claude,'SYSTEM','USER');
  assert.equal(sent.url,'https://api.anthropic.com/v1/messages');
  assert.equal(sent.headers['x-api-key'],'sk-test');
  assert.equal(sent.headers['anthropic-dangerous-direct-browser-access'],'true');
  assert(sent.headers['anthropic-version']);
  assert.deepEqual(sent.body.messages,[{role:'user',content:'USER'}]);
  assert.equal(sent.body.system,'SYSTEM');
  assert(sent.body.max_tokens>=4000);
  // nothing a current Claude model refuses.
  for(const key of ['temperature','top_p','top_k','thinking','tool_choice']) assert(!(key in sent.body),key);
  assert(!sent.url.includes('sk-test') && !JSON.stringify(sent.body).includes('sk-test'));
  // the second try of a refused request is the bare one.
  const bare=ai_request(claude,'SYSTEM','USER',true);
  assert.deepEqual(Object.keys(bare.body).sort(),['max_tokens','messages','model','system']);
  assert(!('anthropic-beta' in bare.headers));
  assert.equal(ai_request({...claude,endpoint:'https://proxy.example/v1/'},'S','U').url,'https://proxy.example/v1/messages');

  const local=ai_connection({provider:'Ollama',model:'some-model',key:'ignored'});
  assert.equal(local.key,'');
  const chat=ai_request(local,'SYSTEM','USER');
  assert.equal(chat.url,'http://localhost:11434/v1/chat/completions');
  assert(!('authorization' in chat.headers));
  assert.deepEqual(chat.body,{model:'some-model',stream:false,messages:[{role:'system',content:'SYSTEM'},{role:'user',content:'USER'}]});
  const other=ai_connection({provider:'Other',endpoint:' https://models.example/api/v1/ ',model:'m',key:'k'});
  assert.equal(ai_request(other,'S','U').url,'https://models.example/api/v1/chat/completions');
  assert.equal(ai_request(other,'S','U').headers.authorization,'Bearer k');
  assert.equal(ai_models_request(other).url,'https://models.example/api/v1/models');
  assert.equal(ai_models_request(claude).url,'https://api.anthropic.com/v1/models');
  assert.deepEqual(ai_model_names({data:[{id:'a'},{id:'b'},{}]}),['a','b']);
  assert.deepEqual(ai_model_names('nonsense'),[]);

  assert.equal(ai_missing(claude),'');
  assert.match(ai_missing(ai_connection({provider:'Claude'})),/API key/);
  assert.match(ai_missing(ai_connection({provider:'Ollama'})),/name of the model/);
  assert.match(ai_missing(ai_connection({provider:'Other',model:'m'})),/address/);
  assert.match(ai_missing({...other,endpoint:'javascript:alert(1)'}),/address/);
  assert.equal(ai_connection({provider:'Nobody'}).provider,'Claude');
  assert.deepEqual(Object.keys(ai_providers),['Claude','Ollama','LM Studio','Other']);
});

test('an answer is read in the format of the connection, and a failure says what to do',()=>{
  const claude=ai_connection({provider:'Claude',key:'k'}), local=ai_connection({provider:'Ollama',model:'m'});
  assert.equal(ai_reply(claude,200,{stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:'{"a":'},{type:'text',text:'1}'}]}),'{"a":1}');
  assert.throws(()=>ai_reply(claude,200,{stop_reason:'refusal',content:[]}),/declined/);
  assert.throws(()=>ai_reply(claude,200,{stop_reason:'max_tokens',content:[{type:'thinking',thinking:''}]}),/ran out of room/);
  assert.throws(()=>ai_reply(claude,401,{type:'error',error:{type:'authentication_error',message:'invalid x-api-key'}}),/401: invalid x-api-key Check the API key/);
  assert.equal(ai_reply(local,200,{choices:[{message:{role:'assistant',content:'hello'}}]}),'hello');
  assert.equal(ai_reply(local,200,{choices:[{message:{content:[{type:'text',text:'he'},{type:'text',text:'llo'}]}}]}),'hello');
  assert.throws(()=>ai_reply(local,200,{choices:[{message:{content:''}}]}),/no answer/);
  assert.throws(()=>ai_reply(local,404,{error:'model "m" not found'}),/404: model "m" not found Check the address and the name/);
  assert.throws(()=>ai_reply(local,500,'<html>Bad gateway</html>'),/error 500/);
});

// -- the mode beside the engine ---------------------------------------------
function run(config,bars,messages,{replay=[]}={}) {
  const hits=[], beats=[], log=[];
  let step=0;
  const panel=make_score(structuredClone(config),(...hit)=>hits.push([step,...hit.slice(0,9)]),()=>{},info=>beats.push({step,...info}));
  const watched={...panel,control(m) { log.push({step,m:structuredClone(m)}); return panel.control(m); }};
  const live=messages?with_modes(watched):panel;

  for(;step<bars*16;step++) {
    for(const entry of replay) {
      if (entry.step===step) {
        panel.control(structuredClone(entry.m));
      }
    }

    for(const [at,m] of messages||[]) {
      if (at===step) {
        live.control(structuredClone(m));
      }
    }

    live.play_step();
  }

  return {hits,beats,log,changes:log.filter(entry=>entry.m.change),readout:beats.map(info=>info.dj)};
}

test('the AI mode plays a set list: each track for its bars, mixed into the next on a bar line',()=>{
  const opening=entry(1,{style:'Deep House',seconds:30});
  const queue=[entry(2,{style:'Bass House',seconds:30,drops:'None'}),entry(3,{style:'Tropical House',seconds:60,vocals:'off'})];
  const played=run(opening.config,100,[[0,{ai:{queue,current:1,bars:opening.bars}}]]);
  assert.equal(opening.bars,16);
  assert.deepEqual(played.changes.map(entry=>entry.step/16),[16,32]);
  assert.deepEqual(played.changes.map(entry=>entry.m.change.config.base),['Bass House','Tropical House']);

  for(const {m} of played.changes) {
    assert.deepEqual(Object.keys(m.change).sort(),['config','echo','id','mix','restart','track_bars']);
    assert(m.change.mix && m.change.restart && m.change.echo);
  }

  assert.equal(played.changes[0].m.change.track_bars,queue[0].bars);
  // what the model set is what plays.
  assert.equal(played.changes[0].m.change.config.drop_every,'None');
  assert.equal(played.changes[1].m.change.config.vocal,'Off');
  // the mode reached the music through panel commands alone, and the page hears which track is on.
  assert.deepEqual([...new Set(played.log.flatMap(entry=>Object.keys(entry.m)))].sort(),['ahead','ai','change','track_bars']);
  const at=bar=>played.readout[bar*4];
  assert.deepEqual([at(0).current,at(15).current,at(16).current,at(32).current],[1,1,2,3]);
  assert.deepEqual(at(0).queue,['Bass House','Tropical House']);
  assert.deepEqual(at(16).ids,[3]);
  assert.equal(at(0).beats_left,64);
  assert.equal(at(15).beats_left,4);
  assert(played.readout.every(dj=>dj.ai===true));
  // the new track comes in under the one that was playing.
  const arrival=played.beats.find(info=>info.step===16*16);
  assert.equal(arrival.stage.mixin,true);
  assert.equal(arrival.stage.from,'Deep House');
  assert.equal(arrival.restored.base,'Bass House');
  // replayed by hand at a panel with no mode at it, the commands give the same music.
  const manual=run(opening.config,100,null,{replay:played.log});
  assert.deepEqual(manual.hits,played.hits);
  assert(manual.readout.every(dj=>dj===null));
  assert.notDeepEqual(run(opening.config,100).hits,played.hits);
});

test('with nothing on the list the track runs on, and a late answer comes in four bars after it arrives',()=>{
  const opening=entry(1,{style:'Garage',seconds:30});
  const late=entry(2,{style:'Acid House',seconds:30});
  const played=run(opening.config,60,[[0,{ai:{queue:[],current:1,bars:opening.bars}}],[23*16+5,{ai:{queue:[late]}}]]);
  assert.deepEqual(played.changes.map(entry=>entry.step/16),[28]);
  const at=bar=>played.readout[bar*4];
  assert.equal(at(15).waiting,false);
  assert.equal(at(17).waiting,true);
  assert.equal(at(17).beats_left,0);
  assert.equal(at(24).waiting,false);
  assert.equal(at(28).current,2);
  // a track the model did not choose gives way the same way: at once, over four bars.
  const foreign=run(opening.config,40,[[0,{ai:{queue:[]}}],[6*16,{ai:{queue:[late]}}]]);
  assert.deepEqual(foreign.changes.map(entry=>entry.step/16),[10]);
  assert.equal(foreign.readout[0].current,null);
  // and one that is never answered plays on as it would by hand.
  const alone=run(opening.config,60,[[0,{ai:{queue:[]}}]]);
  assert.equal(alone.changes.length,0);
  assert.deepEqual(alone.hits,run(opening.config,60).hits);
});

test('a new list replaces the old one, can cut in at once, and never plays a track twice',()=>{
  const opening=entry(1,{style:'Deep House',seconds:120});
  const first=[entry(2,{style:'Tropical House'}),entry(3,{style:'Pop House'})];
  const second=[entry(4,{style:'Tech House',seconds:30}),entry(5,{style:'Acid House',seconds:30})];
  // the listener changes the brief at bar 10, and the model answers "now".
  const cut=run(opening.config,60,[[0,{ai:{queue:first,current:1,bars:opening.bars}}],[10*16+3,{ai:{queue:second,now:true}}]]);
  assert.deepEqual(cut.changes.map(entry=>[entry.step/16,entry.m.change.config.base]),[[15,'Tech House'],[31,'Acid House']]);
  // without "now" the playing track keeps its length.
  const kept=run(opening.config,80,[[0,{ai:{queue:first,current:1,bars:opening.bars}}],[10*16+3,{ai:{queue:second}}]]);
  assert.deepEqual(kept.changes.map(entry=>[entry.step/16,entry.m.change.config.base]),[[opening.bars,'Tech House']]);
  // a list that was sent before the page heard track 2 begin still has it. it is skipped.
  const stale=run(entry(1,{style:'Deep House',seconds:30}).config,60,[[0,{ai:{queue:first.map(track=>({...track,bars:16})),current:1,bars:16}}],[16*16+2,{ai:{queue:[...first,...second].map(track=>({...track,bars:16}))}}]]);
  assert.deepEqual(stale.changes.map(entry=>entry.m.change.config.base),['Tropical House','Pop House','Tech House']);
  // mix next brings the next track in over four bars.
  const skipped=run(opening.config,40,[[0,{ai:{queue:first,current:1,bars:opening.bars}}],[8*16,{dj_skip:true}]]);
  assert.equal(skipped.changes[0].step/16,12);
  // the model leaves: the track plays on, alone.
  const left=run(opening.config,80,[[0,{ai:{queue:first,current:1,bars:opening.bars}}],[5*16,{ai:null}]]);
  assert.equal(left.changes.length,0);
  assert(left.readout.slice(6*4).every(dj=>dj===null));
});

test('Auto and the AI do not share the panel: the one that is sent last operates it',()=>{
  const opening=entry(1,{style:'Deep House',seconds:30});
  const queue=[entry(2,{style:'Tropical House',seconds:30})];
  const plan=plan_set(opening.config,{},{interval:30,mode:'Party'});
  const played=run(opening.config,40,[[0,{ai:{queue,current:1,bars:16}}],[4*16,{dj:plan}]]);
  assert(played.readout.slice(5*4).every(dj=>dj.mode==='Party' && !dj.ai));
  assert(played.changes.length>=1 && played.changes.every(entry=>entry.m.change.config.dj_mode==='Party'));
  // the worklet and the export worker are built with the mode in them.
  assert(processor_source().includes('function ai_mode('));
});

// -- the conductor -----------------------------------------------------------
// a scripted model: each call takes the next answer. a function answers from the question, an Error is thrown as a failed request.
function scripted(answers) {
  const calls=[];
  let pending=Promise.resolve();

  const ask=(system,user,signal)=>{
    calls.push({system,user,signal});
    const next=answers.shift();

    const made=new Promise((resolve,reject)=>setImmediate(()=>{
      if (signal.aborted) {
        return reject(Object.assign(new Error('aborted'),{name:'AbortError'}));
      }

      if (next instanceof Error) {
        reject(next);

      } else {
        resolve(typeof next==='function'?next(user):next??answer([{style:'Deep House'},{style:'Tropical House'}]));
      }
    }));

    pending=made.catch(()=>{});
    return made;
  };

  return {ask,calls,settle:async()=>{ for(let i=0;i<6;i++) { await pending; await new Promise(resolve=>setImmediate(resolve)); } }};
}

function conduct(answers) {
  const model=scripted(answers), log=[], sent=[];
  let now=0;

  const conductor=ai_conductor({
    ask:model.ask,
    clock:()=>now,
    build:(track,ahead)=>({config:{...ai_config(track,{seed:log.length+sent.length+1,sung:ahead}),stages:stages(stage_names)},bars:16}),
    changed:detail=>sent.push({...detail,ids:conductor.state.upcoming.map(track=>track.id)}),
    tell:(kind,text)=>log.push([kind,text])
  });

  return {conductor,model,log,sent,pass:ms=>{ now+=ms; }};
}

test('the conductor asks for the opening tracks, then for more as the list runs short',async()=>{
  const {conductor,model,log,sent,pass}=conduct([
    answer([{style:'Bass House',seconds:60,why:'start hard'},{style:'Tech House'}]),
    answer([{style:'Garage'},{style:'Tropical House'}],{plan:'Cooling down now.'})
  ]);

  conductor.need();
  conductor.need();
  await model.settle();
  assert.equal(model.calls.length,1,'one question at a time');
  assert.equal(model.calls[0].system,ai_guide());
  assert.match(model.calls[0].user,/Listener's brief: none/);
  assert.match(model.calls[0].user,/Choose the tracks that open the set/);
  assert.deepEqual(conductor.state.upcoming.map(track=>track.style),['Bass House','Tech House']);
  assert.deepEqual(sent,[{now:false,ids:[1,2]}]);
  assert.deepEqual(log,[['ai','Here we go.']]);
  conductor.need();
  assert.equal(model.calls.length,1,'two tracks ahead is enough');
  // the engine begins track 1. one is left, so the conductor asks for more.
  assert.equal(conductor.started(1),true);
  assert.equal(conductor.started(99),false);
  assert.deepEqual(log.at(-1),['track','Bass House · 128 BPM · 60 s. start hard']);
  pass(40000);
  conductor.hear({seconds:20});
  conductor.need();
  await model.settle();
  assert.equal(model.calls.length,2);
  const question=model.calls[1].user;
  assert.match(question,/Your notes from last time: Phase one\./);
  assert.match(question,/Playing now: \{"style":"Bass House","seconds":60,"why":"start hard"/);
  assert.match(question,/about 20 seconds before its planned end/);
  assert.match(question,/Queued after it: \{"style":"Tech House".*They stay/);
  assert.match(question,/Choose the tracks that follow/);
  assert.deepEqual(conductor.state.upcoming.map(track=>track.style),['Tech House','Garage','Tropical House']);
  assert.equal(conductor.state.notes,'Cooling down now.');
  // the next track begins, and the one before it is history, with how long it ran.
  conductor.started(2);
  assert.deepEqual(conductor.state.played.map(track=>[track.style,track.ran]),[['Bass House',40]]);
  assert.equal(conductor.state.playing.style,'Tech House');
});

test('the listener\'s brief reaches the model, replaces the list and can cut in at once',async()=>{
  const {conductor,model,sent,log}=conduct([
    answer([{style:'Deep House'},{style:'Garage'}]),
    question=>answer([{style:'Melodic House',drops:'None'},{style:'Tropical House',drops:'Rare'}],{now:true,say:'Cooling it down.'})
  ]);

  conductor.need();
  await model.settle();
  conductor.started(1);
  conductor.say('  a calm beach hour, without many drops ');
  await model.settle();
  assert.equal(conductor.state.brief,'a calm beach hour, without many drops');
  assert.match(model.calls[1].user,/Listener's brief: "a calm beach hour, without many drops"/);
  assert.match(model.calls[1].user,/Queued after it: .*"Garage".*Your answer replaces them/);
  assert.match(model.calls[1].user,/The listener has just changed the brief/);
  assert.deepEqual(conductor.state.upcoming.map(track=>[track.style,track.config.drop_every]),[['Melodic House','None'],['Tropical House','Rare']]);
  assert.deepEqual(sent.at(-1),{now:true,ids:[3,4]});
  assert.deepEqual(log.filter(([kind])=>kind!=='track'),[['ai','Here we go.'],['you','a calm beach hour, without many drops'],['ai','Cooling it down.']]);
  // a second brief while the first is still being answered: the first answer is dropped.
  const twice=conduct([answer([{style:'Pop House'}]),answer([{style:'Acid House'},{style:'Tech House'}])]);
  twice.conductor.say('party');
  twice.conductor.say('acid');
  await twice.model.settle();
  assert.equal(twice.model.calls[0].signal.aborted,true);
  assert.deepEqual(twice.conductor.state.upcoming.map(track=>track.style),['Acid House','Tech House']);
  assert.equal(twice.sent.length,1);
});

test('an answer that cannot be played is sent back once with what was wrong',async()=>{
  const {conductor,model,log}=conduct(['I think some trance would be nice.',answer([{style:'Pop House'},{style:'Garage'}])]);
  conductor.need();
  await model.settle();
  assert.equal(model.calls.length,2);
  assert.match(model.calls[1].user,/Your last reply could not be used: there is no JSON object in it\. It began "I think some trance/);
  assert.deepEqual(conductor.state.upcoming.map(track=>track.style),['Pop House','Garage']);
  assert.equal(conductor.state.error,'');
  // twice wrong is a failure the listener is told about.
  const bad=conduct(['{"tracks":[{"style":"Trance"}]}','{"tracks":[]}']);
  bad.conductor.need();
  await bad.model.settle();
  assert.equal(bad.model.calls.length,2);
  assert.match(bad.conductor.state.error,/did not answer in a form Houser can play: it has no "tracks"/);
  assert.deepEqual(bad.log.at(-1),['error',bad.conductor.state.error]);
});

test('a model that cannot be reached is asked again after a pause, three times at most',async()=>{
  const down=()=>new Error('Could not reach localhost:11434.');
  const {conductor,model,log,pass}=conduct([down(),down(),down(),down()]);
  conductor.need();
  await model.settle();
  assert.equal(conductor.state.error,'Could not reach localhost:11434.');
  assert.equal(conductor.state.busy,false);
  // once a beat the page says the list is short. nothing is sent for 15 seconds.
  for(let i=0;i<50;i++) conductor.need();
  await model.settle();
  assert.equal(model.calls.length,1);
  for(let i=0;i<2;i++) { pass(16000); conductor.need(); await model.settle(); }
  assert.equal(model.calls.length,3);
  assert.equal(conductor.state.stalled,true);
  pass(600000);
  conductor.need();
  await model.settle();
  assert.equal(model.calls.length,3,'it waits for the listener');
  assert.equal(log.filter(([kind])=>kind==='error').length,3);
  conductor.retry();
  await model.settle();
  assert.equal(model.calls.length,4);
  // a brief that failed is still owed its answer, with tracks lined up or not.
  const owed=conduct([answer([{style:'Pop House'},{style:'Garage'},{style:'Tropical House'}]),down(),answer([{style:'Tech House'},{style:'Acid House'}])]);
  owed.conductor.need();
  await owed.model.settle();
  owed.conductor.started(1);
  owed.conductor.say('harder');
  await owed.model.settle();
  assert.deepEqual(owed.conductor.state.upcoming.map(track=>track.style),['Garage','Tropical House'],'the list stays while the model is away');
  owed.conductor.retry();
  await owed.model.settle();
  assert.match(owed.model.calls[2].user,/Listener's brief: "harder"[\s\S]*The listener has just changed the brief/);
  assert.deepEqual(owed.conductor.state.upcoming.map(track=>track.style),['Tech House','Acid House']);
  // a track that began while its list was being replaced is still the one playing.
  const raced=conduct([answer([{style:'Pop House'},{style:'Garage'}]),answer([{style:'Tropical House'},{style:'Deep House'}])]);
  raced.conductor.need();
  await raced.model.settle();
  raced.conductor.started(1);
  raced.conductor.say('calmer');
  await raced.model.settle();
  assert.equal(raced.conductor.started(2),true);
  assert.equal(raced.conductor.state.playing.style,'Garage');
  assert.deepEqual(raced.conductor.state.upcoming.map(track=>track.style),['Tropical House','Deep House']);
});

test('stopping keeps the list, and leaving ends the question that was out',async()=>{
  const {conductor,model}=conduct([answer([{style:'Pop House'},{style:'Garage'},{style:'Tropical House'}]),answer([{style:'Deep House'}])]);
  conductor.need();
  await model.settle();
  conductor.started(1);
  conductor.paused();
  assert.equal(conductor.state.playing,null);
  assert.deepEqual(conductor.state.played.map(track=>track.style),['Pop House']);
  assert.deepEqual(conductor.state.upcoming.map(track=>track.style),['Garage','Tropical House']);
  conductor.started(2);
  conductor.need();
  assert.equal(conductor.state.busy,true);
  conductor.leave();
  await model.settle();
  assert.equal(model.calls[1].signal.aborted,true);
  assert.deepEqual(conductor.state,{brief:'',notes:'',upcoming:[],played:[],playing:null,busy:false,error:'',stalled:false});
});

test('a question tells the model where the set stands',()=>{
  const track=(style,extra={})=>({...ai_track({style,...extra}),ran:95});
  const opening=ai_question({reason:'start',foreign:'Deep House, 122 BPM'});
  assert.match(opening,/Nothing of yours has played yet/);
  assert.match(opening,/a track you did not choose \(Deep House, 122 BPM\)/);
  assert.match(ai_question({reason:'start'}),/Nothing is playing\. Your first track opens the set/);
  const played=Array.from({length:15},(_,i)=>track(Object.keys(presets)[i%12]));
  const later=ai_question({brief:'hard party, then the beach',notes:'Party phase, two more.',played,playing:track('Bass House'),left:-3,reason:'more'});
  assert.match(later,/Played so far, oldest first \(15 tracks, about 24 min\)/);
  assert.equal(later.split('\n').filter(line=>/^\d+\. \{/.test(line)).length,12);
  assert.match(later,/^4\. /m);
  assert.match(later,/^15\. /m);
  assert.match(later,/It has passed its planned end and runs on until your next track/);
  // a hook Houser picked is named, so the model knows what was sung.
  const heard=ai_question({played:[{...track('Pop House'),heard:{style:'Pop House',seconds:90,hook_sung:'Take Me Higher'}}]});
  assert.match(heard,/"hook_sung":"Take Me Higher"/);
});
