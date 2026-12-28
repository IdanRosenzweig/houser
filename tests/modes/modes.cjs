'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,stages,stage_names,plan_set,set_bars,dj_preset,make_score,make_midi,with_modes,play_modes,create_engine,create_houser,make_bank,processor_source}=require('#core');

// the control panel is the score and the engine around it. a mode operates the panel and makes no sound. these tests hold that line.

const settings=(name,seed,on)=>({...configuration(name),seed,stages:stages(on)});

// play a score for some bars.
// with a plan, Auto operates the panel and every command that reaches the panel is written down.
// with `replay`, those commands are sent by hand to a panel that has no mode at it.
function run(config,bars,{plan,replay=[]}={}) {
  const hits=[], beats=[], log=[];
  let step=0;
  const panel=make_score(structuredClone(config),(...hit)=>hits.push([step,...hit.slice(0,9)]),()=>{},info=>beats.push(info));
  let live=panel;

  if (plan) {
    const watched={...panel,control(m) { log.push({step,m:structuredClone(m)}); return panel.control(m); }};
    live=with_modes(watched);
    live.control({dj:plan});
  }

  for(;step<bars*16;step++) {
    for(const entry of replay) {
      if (entry.step===step) {
        panel.control(structuredClone(entry.m));
      }
    }

    live.play_step();
  }

  return {hits,beats:beats.map(({dj,...rest})=>rest),readout:beats.map(info=>info.dj),log};
}

test('there are three modes',()=>{
  assert.deepEqual(play_modes,['Manual','Auto','AI']);
});

test('the panel alone does not know about sets: a plan sent to it changes nothing',()=>{
  const config=settings('Deep House',25,stage_names);
  const plan=plan_set(config,{},{interval:60,mode:'All-Nighter'});
  const alone=run(config,56), sent=run(config,56,{replay:[{step:0,m:{dj:plan}},{step:32,m:{dj_skip:true}}]});
  assert.deepEqual(sent.hits,alone.hits);
  assert(sent.readout.every(dj=>dj===null));
  assert(alone.beats.every(info=>info.groove<3 && !info.restored));
});

for(const [label,on] of [['the full engine',stage_names],['the earlier sound',[]]]) {
  test('everything Auto plays can be played by hand: its commands replayed in Manual give the same music, '+label,()=>{
    for(const [name,seed,mode] of [
      ['Deep House',25,'All-Nighter'],['Pop House',9,'Party'],['Tropical House',40,'Beach'],
      ['Deep House',12,'After Hours'],['Afro House',5,'Carnival'],['Garage',33,'Block Party']
    ]) {
      const config={...dj_preset({seed},name,mode),stages:stages(on)};
      const plan=plan_set(config,{},{interval:60,mode});
      const auto=run(config,120,{plan});
      // Auto reached the music only through panel commands a person can send.
      const kinds=new Set(auto.log.flatMap(entry=>Object.keys(entry.m)));
      assert.deepEqual([...kinds].sort(),['ahead','change','dj','track_bars'],name);
      const changes=auto.log.filter(entry=>entry.m.change);
      assert(changes.length>=2,name+' changed track '+changes.length+' times');

      for(const {m,step} of changes) {
        assert.equal(step%16,0,'a change lands on a bar line');
        assert.deepEqual(Object.keys(m.change).sort(),['config','echo','id','mix','restart','track_bars']);
      }

      assert(auto.readout.every(dj=>dj && dj.mode===mode));
      // the same commands, sent to a panel with no mode at it.
      const manual=run(config,120,{replay:auto.log});
      assert.deepEqual(manual.hits,auto.hits,name+' notes');
      assert.deepEqual(manual.beats,auto.beats,name+' beats');
      assert(manual.readout.every(dj=>dj===null));
      // and without them the music is a different one.
      assert.notDeepEqual(run(config,120).hits,auto.hits);
    }
  });
}

test('a style chosen by hand can cut in or be mixed in under the one playing',()=>{
  const config=settings('Deep House',31,stage_names), next=settings('Latin House',31,stage_names);

  const arrive=change=>{
    const beats=[];
    const panel=make_score(structuredClone(config),()=>{},()=>{},info=>beats.push(info));

    for(let step=0;step<24*16;step++) {
      if (step===20*16-8) {
        panel.control({change:{config:structuredClone(next),restart:true,id:1,...change}});
      }

      panel.play_step();
    }

    return beats.find(info=>info.revision===1);
  };

  const cut=arrive({}), mixed=arrive({mix:true}), echoed=arrive({mix:true,echo:true});
  // a cut starts the new style on its hook. a mix starts it from its first bar, under the track that was playing.
  assert.equal(cut.section,'Hook');
  assert(!cut.stage.mixin);
  assert.equal(mixed.section,'Groove');
  assert.equal(mixed.groove,1);
  assert.equal(mixed.bar,1);
  assert.equal(mixed.stage.mixin,true);
  assert.equal(mixed.stage.from,'Deep House');
  // the person who asked knows what they asked for. a mode asks to be told.
  assert.equal(mixed.restored,null);
  assert.equal(echoed.restored.base,'Latin House');
});

test('a person can tell the panel how long a track will run, as Auto does',()=>{
  // the first bar of the first drop, with every part of the engine on.
  const drop=(config,commands={})=>{
    const beats=[];
    const panel=make_score(structuredClone(config),()=>{},()=>{},info=>beats.push(info));
    panel.control(commands);
    for(let step=0;step<80*16;step++) panel.play_step();
    return beats.filter(info=>info.beat===0).findIndex(info=>info.section==='Drop')+1;
  };

  for(const name of Object.keys(presets)) {
    const config=settings(name,31,stage_names);
    const open=drop(config), at=seconds=>drop(config,{track_bars:set_bars(config.bpm,seconds)});
    // left open, a track drops where its style does (tests/record.cjs). with less time it drops there or sooner, and half a minute has no room for one.
    assert(open>=17 && open<=41,name+' drops at '+open);
    for(const early of [drop(config,{track_bars:40}),at(60)]) assert([17,25].includes(early) && early<=open,name+' drops at '+early);
    assert.equal(set_bars(config.bpm,60),32,name);
    assert(at(30)===0 || at(30)>16,name+' drops at '+at(30)+' in a track of 16 bars');
    for(const seconds of [90,120,150,180]) assert(at(seconds)>=17 && at(seconds)<=open && at(seconds)+15<=set_bars(config.bpm,seconds),name+' at '+seconds+' drops at '+at(seconds));
    // the length counts from the track's first step and not after it.
    const beats=[];
    const late=make_score(structuredClone(config),()=>{},()=>{},info=>beats.push(info));

    for(let step=0;step<80*16;step++) {
      if (step===16) {
        late.control({track_bars:40});
      }

      late.play_step();
    }

    assert.equal(beats.filter(info=>info.beat===0).findIndex(info=>info.section==='Drop')+1,open,name);
  }

  // mixed in by hand, a style is told its length in the same command.
  const config=settings('Deep House',31,stage_names), next=settings('Acid House',31,stage_names);

  const arrive=change=>{
    const beats=[];
    const panel=make_score(structuredClone(config),()=>{},()=>{},info=>beats.push(info));

    for(let step=0;step<100*16;step++) {
      if (step===20*16-8) {
        panel.control({change:{config:structuredClone(next),restart:true,id:1,mix:true,...change}});
      }

      panel.play_step();
    }

    const bars=beats.filter(info=>info.beat===0 && info.revision===1);
    return bars.findIndex(info=>info.section==='Drop')+1;
  };

  assert(arrive({track_bars:set_bars(next.bpm,60)})<arrive({}));
  // the MIDI of a performance follows the same length.
  const midi=track_bars=>Buffer.from(make_midi({config,bars:48,track_bars})).toString('base64');
  assert.notEqual(midi(40),midi());
  // the page offers the lengths Auto's paces have, and sends them in bars.
  const {read_source:read}=require('#paths');
  const field=read('index.html').match(/<select id="track_length"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...field.matchAll(/value="(\d+)"/g)].map(match=>+match[1]),[0,30,60,90,120,150,180]);
  const pace=read('index.html').match(/<select id="dj_interval"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...pace.matchAll(/value="(\d+)"/g)].map(match=>+match[1]),[30,60,90,120,150,180]);
  assert.match(read('panel.js'),/set_bars\(config\.bpm,length\)/);
});

test('the engine knows no mode: modes are seated at it from outside',()=>{
  const rate=8000, bank=make_bank(rate);
  const config=settings('Garage',12,stage_names);

  const play=make=>{
    const reports=[];
    const engine=make(rate,structuredClone(config),info=>reports.push(info),bank);
    engine.control({dj:plan_set(config,{},{interval:60,mode:'All-Nighter'})});
    const frames=Math.round(4*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
    engine.render(L,R);
    return {reports,L};
  };

  const bare=play(create_engine), seated=play(create_houser);
  assert(bare.reports.length>8);
  assert(bare.reports.every(info=>info.dj===null));
  assert(seated.reports.every(info=>info.dj?.mode==='All-Nighter'));
  // the worklet and the export worker are built from this text.
  const source=processor_source();
  for(const name of ['function auto_mode(','function ai_mode(','function with_modes(','function create_engine(','function create_houser(']) assert(source.includes(name),name);
  // nothing in the score or the engine plans a set.
  const {read_source}=require('#paths');

  for(const file of ['score.js','engine.js']) {
    const text=read_source(file).replace(/dj_source\(\)/g,'');
    assert(!/plan_set|next_track|dj_preset|set_bars|dj_modes|bars_left/.test(text),file);
  }
});

test('the page is organised the same way: a panel module, a modes module and a player',()=>{
  const {read_source:read}=require('#paths');
  const code=file=>read(file).split('\n').filter(line=>!line.trim().startsWith('//')).join('\n');
  const scripts=[...read('index.html').matchAll(/<script defer src="\w+\/([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(scripts.slice(-5),['ai_view.js','voice_editor.js','panel.js','mode_view.js','player.js']);
  const panel=code('panel.js'), view=code('mode_view.js'), player=code('player.js'), voice=code('voice_editor.js'), desk=code('ai_view.js');
  // the mode on the page reaches the panel only through what the panel offers a mode: it reads the parameters, moves them, and takes a seat.
  const reached=new Set([...view.matchAll(/\bpanel\.(\w+)/g)].map(match=>match[1]));
  assert.deepEqual([...reached].sort(),['cues','hooks','move','resolved','seat','set_length','settings','taste','tastes']);
  assert(!/panel\.settings(\.\w+|\[[^\]]+\])\s*=[^=]/.test(view) && !view.includes('Object.assign(panel.settings'));
  assert(!/\blive:|\bchange:|\bmask:|\bfilter:/.test(view),'a mode sends its own commands and the ones move() hands it');
  // the AI's part of the page is held to the same line, and reaches less: it reads the panel, moves it, and sends the engine its set list.
  const touched=new Set([...desk.matchAll(/\bpanel\.(\w+)/g)].map(match=>match[1]));
  assert.deepEqual([...touched].sort(),['cues','hooks','move','settings','taste']);
  assert(!/panel\.settings(\.\w+|\[[^\]]+\])\s*=[^=]/.test(desk) && !desk.includes('Object.assign(panel.settings'));
  assert(!/\blive:|\bchange:|\bmask:|\bfilter:|\bhold:|\bjump:/.test(desk));
  assert.deepEqual([...new Set([...desk.matchAll(/send\(\{(\w+)/g)].map(match=>match[1]))].sort(),['ai','dj_skip']);
  // a model's words are shown as text and never as markup.
  assert(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|\beval\(|new Function/.test(desk));
  // the key is read from its own field, kept in the browser's storage and sent in a header by ai.js.
  assert.match(read('index.html'),/<input id="ai_key" type="password" autocomplete="off"/);
  assert(!/console\.\w+\(/.test(desk) && !/console\.\w+\(/.test(code('ai.js')));
  // the panel does not know which mode is at it, or how a set is planned.
  assert(!/\bmodes\.|plan_set|dj_names|dj_modes|next_track/.test(panel));
  assert.match(panel,/function seat\(mode\)/);
  // every control a person uses takes the panel over through the same call.
  assert(panel.split('touch()').length>10);
  assert.match(voice,/function vocal_editor\(panel\)/);
  assert(voice.includes('panel.touch()') && !/\bmodes\./.test(voice));
  // the player holds no parameters, has no controls for them and plans no set.
  assert(!/plan_set|set_bars|dj_preset|next_track|configuration\(|with_vocals/.test(player));
  for(const id of ['mixer','macros','grid','modes','dj_modes','variations','arrive_mix']) assert(!player.includes("$('"+id+"')"),id);
  // commands to the engine leave the page in one place.
  for(const [file,text] of [['panel.js',panel],['mode_view.js',view],['voice_editor.js',voice],['ai_view.js',desk]]) assert(!/session\??\.control\(/.test(text),file);
  assert.equal(player.split('session.control(').length,2);
});
