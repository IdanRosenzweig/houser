'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,stages,stageNames,planSet,setBars,djPreset,makeScore,makeMidi,withModes,playModes,
  createEngine,createHouser,makeBank,processorSource}=require('../tools/core.cjs');

// The control panel is the score and the engine around it. A mode operates
// the panel and makes no sound. These tests hold that line.

const settings=(name,seed,on)=>({...configuration(name),seed,stages:stages(on)});

// Play a score for some bars. With a plan, Auto operates the panel and every
// command that reaches the panel is written down. With `replay`, those
// commands are sent by hand to a panel that has no mode at it.
function run(config,bars,{plan,replay=[]}={}) {
  const hits=[], beats=[], log=[];
  let step=0;
  const panel=makeScore(structuredClone(config),(...hit)=>hits.push([step,...hit.slice(0,9)]),()=>{},info=>beats.push(info));
  let live=panel;
  if(plan) {
    const watched={...panel,control(m) { log.push({step,m:structuredClone(m)}); return panel.control(m); }};
    live=withModes(watched);
    live.control({dj:plan});
  }
  for(;step<bars*16;step++) {
    for(const entry of replay) if(entry.step===step) panel.control(structuredClone(entry.m));
    live.playStep();
  }
  return {hits,beats:beats.map(({dj,...rest})=>rest),readout:beats.map(info=>info.dj),log};
}

test('there are three modes',()=>{
  assert.deepEqual(playModes,['Manual','Auto','AI']);
});

test('the panel alone does not know about sets: a plan sent to it changes nothing',()=>{
  const config=settings('Deep House',25,stageNames);
  const plan=planSet(config,{},{interval:60,mode:'Journey'});
  const alone=run(config,56), sent=run(config,56,{replay:[{step:0,m:{dj:plan}},{step:32,m:{djSkip:true}}]});
  assert.deepEqual(sent.hits,alone.hits);
  assert(sent.readout.every(dj=>dj===null));
  assert(alone.beats.every(info=>info.groove<3 && !info.restored));
});

for(const [label,on] of [['the full engine',stageNames],['the earlier sound',[]]]) {
  test('everything Auto plays can be played by hand: its commands replayed in Manual give the same music, '+label,()=>{
    for(const [name,seed,mode] of [['Deep House',25,'Journey'],['Party',9,'Party'],['Beach',40,'Beach'],
      ['Deep House',12,'After Hours'],['Afro House',5,'Tribal'],['Garage',33,'Jackin']]) {
      const config={...djPreset({seed},name,mode),stages:stages(on)};
      const plan=planSet(config,{},{interval:60,mode});
      const auto=run(config,120,{plan});
      // Auto reached the music only through panel commands a person can send.
      const kinds=new Set(auto.log.flatMap(entry=>Object.keys(entry.m)));
      assert.deepEqual([...kinds].sort(),['ahead','change','dj','trackBars'],name);
      const changes=auto.log.filter(entry=>entry.m.change);
      assert(changes.length>=2,name+' changed track '+changes.length+' times');
      for(const {m,step} of changes) {
        assert.equal(step%16,0,'a change lands on a bar line');
        assert.deepEqual(Object.keys(m.change).sort(),['config','echo','id','mix','restart','trackBars']);
      }
      assert(auto.readout.every(dj=>dj && dj.mode===mode));
      // The same commands, sent to a panel with no mode at it.
      const manual=run(config,120,{replay:auto.log});
      assert.deepEqual(manual.hits,auto.hits,name+' notes');
      assert.deepEqual(manual.beats,auto.beats,name+' beats');
      assert(manual.readout.every(dj=>dj===null));
      // And without them the music is a different one.
      assert.notDeepEqual(run(config,120).hits,auto.hits);
    }
  });
}

test('a style chosen by hand can cut in or be mixed in under the one playing',()=>{
  const config=settings('Deep House',31,stageNames), next=settings('Hard Beach',31,stageNames);
  const arrive=change=>{
    const beats=[];
    const panel=makeScore(structuredClone(config),()=>{},()=>{},info=>beats.push(info));
    for(let step=0;step<24*16;step++) {
      if(step===20*16-8) panel.control({change:{config:structuredClone(next),restart:true,id:1,...change}});
      panel.playStep();
    }
    return beats.find(info=>info.revision===1);
  };
  const cut=arrive({}), mixed=arrive({mix:true}), echoed=arrive({mix:true,echo:true});
  // A cut starts the new style on its hook. A mix starts it from its first
  // bar, under the track that was playing.
  assert.equal(cut.section,'Hook');
  assert(!cut.stage.mixin);
  assert.equal(mixed.section,'Groove');
  assert.equal(mixed.groove,1);
  assert.equal(mixed.bar,1);
  assert.equal(mixed.stage.mixin,true);
  assert.equal(mixed.stage.from,'Deep House');
  // The person who asked knows what they asked for. A mode asks to be told.
  assert.equal(mixed.restored,null);
  assert.equal(echoed.restored.base,'Hard Beach');
});

test('a person can tell the panel how long a track will run, as Auto does',()=>{
  // The first bar of the first drop, with every part of the engine on.
  const drop=(config,commands={})=>{
    const beats=[];
    const panel=makeScore(structuredClone(config),()=>{},()=>{},info=>beats.push(info));
    panel.control(commands);
    for(let step=0;step<80*16;step++) panel.playStep();
    return beats.filter(info=>info.beat===0).findIndex(info=>info.section==='Drop')+1;
  };
  for(const name of Object.keys(presets)) {
    const config=settings(name,31,stageNames);
    const open=drop(config), at=seconds=>drop(config,{trackBars:setBars(config.bpm,seconds)});
    // Left open, a track drops where its style does (tests/record.cjs). With
    // less time it drops there or sooner, and half a minute has no room for one.
    assert(open>=17 && open<=41,name+' drops at '+open);
    for(const early of [drop(config,{trackBars:40}),at(60)]) assert([17,25].includes(early) && early<=open,name+' drops at '+early);
    assert.equal(setBars(config.bpm,60),32,name);
    assert(at(30)===0 || at(30)>16,name+' drops at '+at(30)+' in a track of 16 bars');
    for(const seconds of [90,120,150,180]) assert(at(seconds)>=17 && at(seconds)<=open && at(seconds)+15<=setBars(config.bpm,seconds),name+' at '+seconds+' drops at '+at(seconds));
    // The length counts from the track's first step and not after it.
    const beats=[];
    const late=makeScore(structuredClone(config),()=>{},()=>{},info=>beats.push(info));
    for(let step=0;step<80*16;step++) { if(step===16) late.control({trackBars:40}); late.playStep(); }
    assert.equal(beats.filter(info=>info.beat===0).findIndex(info=>info.section==='Drop')+1,open,name);
  }
  // Mixed in by hand, a style is told its length in the same command.
  const config=settings('Deep House',31,stageNames), next=settings('Acid House',31,stageNames);
  const arrive=change=>{
    const beats=[];
    const panel=makeScore(structuredClone(config),()=>{},()=>{},info=>beats.push(info));
    for(let step=0;step<100*16;step++) {
      if(step===20*16-8) panel.control({change:{config:structuredClone(next),restart:true,id:1,mix:true,...change}});
      panel.playStep();
    }
    const bars=beats.filter(info=>info.beat===0 && info.revision===1);
    return bars.findIndex(info=>info.section==='Drop')+1;
  };
  assert(arrive({trackBars:setBars(next.bpm,60)})<arrive({}));
  // The MIDI of a performance follows the same length.
  const midi=trackBars=>Buffer.from(makeMidi({config,bars:48,trackBars})).toString('base64');
  assert.notEqual(midi(40),midi());
  // The page offers the lengths Auto's paces have, and sends them in bars.
  const fs=require('node:fs'), path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const field=read('index.html').match(/<select id="trackLength"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...field.matchAll(/value="(\d+)"/g)].map(match=>+match[1]),[0,30,60,90,120,150,180]);
  const pace=read('index.html').match(/<select id="djInterval"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...pace.matchAll(/value="(\d+)"/g)].map(match=>+match[1]),[30,60,90,120,150,180]);
  assert.match(read('panel.js'),/setBars\(config\.bpm,length\)/);
});

test('the engine knows no mode: modes are seated at it from outside',()=>{
  const rate=8000, bank=makeBank(rate);
  const config=settings('Garage',12,stageNames);
  const play=make=>{
    const reports=[];
    const engine=make(rate,structuredClone(config),info=>reports.push(info),bank);
    engine.control({dj:planSet(config,{},{interval:60,mode:'Journey'})});
    const frames=Math.round(4*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
    engine.render(L,R);
    return {reports,L};
  };
  const bare=play(createEngine), seated=play(createHouser);
  assert(bare.reports.length>8);
  assert(bare.reports.every(info=>info.dj===null));
  assert(seated.reports.every(info=>info.dj?.mode==='Journey'));
  // The worklet and the export worker are built from this text.
  const source=processorSource();
  for(const name of ['function autoMode(','function aiMode(','function withModes(','function createEngine(','function createHouser(']) assert(source.includes(name),name);
  // Nothing in the score or the engine plans a set.
  const fs=require('node:fs'), path=require('node:path');
  for(const file of ['score.js','engine.js']) {
    const text=fs.readFileSync(path.join(__dirname,'..',file),'utf8').replace(/djSource\(\)/g,'');
    assert(!/planSet|nextTrack|djPreset|setBars|djModes|barsLeft/.test(text),file);
  }
});

test('the page is organised the same way: a panel module, a modes module and a player',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const code=file=>read(file).split('\n').filter(line=>!line.trim().startsWith('//')).join('\n');
  const scripts=[...read('index.html').matchAll(/<script defer src="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(scripts.slice(-5),['ai-view.js','voice-editor.js','panel.js','mode-view.js','player.js']);
  const panel=code('panel.js'), view=code('mode-view.js'), player=code('player.js'), voice=code('voice-editor.js'), desk=code('ai-view.js');
  // The mode on the page reaches the panel only through what the panel
  // offers a mode: it reads the parameters, moves them, and takes a seat.
  const reached=new Set([...view.matchAll(/\bpanel\.(\w+)/g)].map(match=>match[1]));
  assert.deepEqual([...reached].sort(),['cues','hooks','move','resolved','seat','setLength','settings','taste','tastes']);
  assert(!/panel\.settings(\.\w+|\[[^\]]+\])\s*=[^=]/.test(view) && !view.includes('Object.assign(panel.settings'));
  assert(!/\blive:|\bchange:|\bmask:|\bfilter:/.test(view),'a mode sends its own commands and the ones move() hands it');
  // The AI's part of the page is held to the same line, and reaches less:
  // it reads the panel, moves it, and sends the engine its set list.
  const touched=new Set([...desk.matchAll(/\bpanel\.(\w+)/g)].map(match=>match[1]));
  assert.deepEqual([...touched].sort(),['cues','hooks','move','settings','taste']);
  assert(!/panel\.settings(\.\w+|\[[^\]]+\])\s*=[^=]/.test(desk) && !desk.includes('Object.assign(panel.settings'));
  assert(!/\blive:|\bchange:|\bmask:|\bfilter:|\bhold:|\bjump:/.test(desk));
  assert.deepEqual([...new Set([...desk.matchAll(/send\(\{(\w+)/g)].map(match=>match[1]))].sort(),['ai','djSkip']);
  // A model's words are shown as text and never as markup.
  assert(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|\beval\(|new Function/.test(desk));
  // The key is read from its own field, kept in the browser's storage and sent in a header by ai.js.
  assert.match(read('index.html'),/<input id="aiKey" type="password" autocomplete="off"/);
  assert(!/console\.\w+\(/.test(desk) && !/console\.\w+\(/.test(code('ai.js')));
  // The panel does not know which mode is at it, or how a set is planned.
  assert(!/\bmodes\.|planSet|djNames|djModes|nextTrack/.test(panel));
  assert.match(panel,/function seat\(mode\)/);
  // Every control a person uses takes the panel over through the same call.
  assert(panel.split('touch()').length>10);
  assert.match(voice,/function vocalEditor\(panel\)/);
  assert(voice.includes('panel.touch()') && !/\bmodes\./.test(voice));
  // The player holds no parameters, has no controls for them and plans no set.
  assert(!/planSet|setBars|djPreset|nextTrack|configuration\(|withVocals/.test(player));
  for(const id of ['mixer','macros','grid','modes','djModes','variations','arriveMix']) assert(!player.includes("$('"+id+"')"),id);
  // Commands to the engine leave the page in one place.
  for(const [file,text] of [['panel.js',panel],['mode-view.js',view],['voice-editor.js',voice],['ai-view.js',desk]]) assert(!/session\??\.control\(/.test(text),file);
  assert.equal(player.split('session.control(').length,2);
});
