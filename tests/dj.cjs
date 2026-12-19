'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {trackLengths,configuration,presets,choices,djModes,planSet,setBars,djNames,djPreset,nextTrack,studioSet,makeScore,withModes,compositionBars,
  makeBank,createHouser,createEngine}=require('../tools/core.cjs');

const config=(name='Deep House')=>({...configuration(name),seed:71});

// Drive the same sixteenth-note clock as the engine, without any UI timers.
// Keep the live hits so a queue preview can be checked against the actual mix.
function deck(s,plan) {
  let events,beats,vocals;
  // The control panel's score with the modes seated at it, as the engine has it.
  const score=withModes(makeScore(structuredClone(s),(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({step,name,bus,level,pan,note,gate,lag,accent,slide});
    if(bus===8) vocals.push(take?.id);
  },()=>{},info=>beats.push(info)));
  let step;
  if(plan) score.control({dj:plan});
  function bar() {
    events=[];beats=[];vocals=[];
    for(step=0;step<16;step++) score.playStep();
    assert.equal(beats.length,4);
    const info=beats[0];
    return {info,beats,events,vocals,sound:info.scoreState.config};
  }
  return {bar,control:score.control};
}

test('Auto DJ is opt-in and style durations land on the whole phrase nearest each of the six paces',()=>{
  for(const name of Object.keys(presets)) {
    const s=config(name);
    assert.equal(planSet(s).interval,0);
    for(const interval of trackLengths) {
      const bars=setBars(s.bpm,interval);
      const seconds=bars*240/s.bpm;
      assert(bars>=16 && bars<=104 && bars%8===0,name);
      // The nearest whole phrase: at most half of one away, which is under 9 seconds.
      assert(Math.abs(seconds-interval)<=960/s.bpm+1e-9,name+' at '+interval+' runs '+seconds);
    }
  }
  const fixed=deck(config());
  for(let i=0;i<145;i++) {
    const {info,sound}=fixed.bar();
    assert(!info.dj);
    assert.equal(sound.base,'Deep House');
    assert.equal(sound.seed,71);
  }
});

test('arming from Custom restores the opening preset without overwriting the manual mix or queue',()=>{
  for(const name of Object.keys(presets)) {
    const original=config(name);
    const custom={...original,mode:'Custom',bpm:105,energy:1,swing:0,tone:0,
      mix:Object.fromEntries(Object.keys(original.mix).map(k=>[k,0])),
      variants:{bass:1,chords:1,lead:1},grid:Array.from({length:4},()=>Array(16).fill(0))};
    const saved=structuredClone(custom);
    const plan=planSet(custom,{},{interval:90});
    const opening=djPreset(custom);
    assert.deepEqual(opening,original);
    assert.deepEqual(custom,saved);
    assert.notEqual(opening.mix,presets[name].mix);
    const live=deck(custom);
    live.bar();
    live.control({dj:plan,change:{config:opening,id:1,restart:false}});
    const {info,sound}=live.bar();
    assert.deepEqual(sound,original);
    assert.deepEqual(info.dj.queue,plan.queue);
    assert.equal(info.dj.beatsLeft,4*setBars(original.bpm,90));
    assert.equal(info.revision,1);
  }
});

test('Auto DJ restores the recorded singer after vocal edits on a named style',()=>{
  for(const name of Object.keys(presets)) {
    const original=config(name);
    const plan=planSet(original,{},{interval:90});
    for(const voice of [
      {vocal:'Off',savedVocal:'Synth'},
      {vocal:'Synth',hook:'stay with me',timbre:'Low'},
      {vocal:'Take',takePitch:3,takeSteps:18,cutSteps:5},
      {vocal:'Studio',sessionId:studioSet(original).id}
    ]) {
      const edited={...original,...voice,delivery:original.delivery==='Sparse'?'Hook':'Sparse'};
      const opening=djPreset(edited);
      assert.deepEqual(opening,original);
      const next=nextTrack(edited,plan);
      assert.deepEqual(next,{...configuration(plan.queue[0]),seed:next.seed});

      // Match the live player. Apply the reset to the playing groove and
      // inspect the actual sample trigger, even when vocals had been off.
      const live=deck(edited);
      live.bar();
      live.control({dj:plan,change:{config:opening,id:1,restart:false}});
      live.control({vocalCue:true});
      const {sound,vocals}=live.bar();
      assert.deepEqual(sound,original);
      assert(vocals.some(id=>studioSet(original).call.includes(id)),name+' after '+voice.vocal);
    }
  }
});

test('each incoming style uses its own faders even if the outgoing track had manual levels',()=>{
  const s={...config(),mode:'Custom',vocal:'Off',manualSeed:true};
  for(const id in s.mix) s.mix[id]=0;
  const plan=planSet(s,{},{interval:60,next:'Hard Party'});
  const live=deck(s,plan);
  for(const name of plan.queue) {
    live.control({djSkip:true});
    for(let bar=0;bar<4;bar++) live.bar();
    const {sound,info}=live.bar();
    assert.equal(sound.mode,name);
    assert.deepEqual(sound.mix,presets[name].mix);
    assert.deepEqual(info.restored.mix,sound.mix);
    assert.equal(sound.vocal,'Studio');
    assert.equal(sound.manualSeed,true);
  }
});

test('Mix next on the same beat as an Auto DJ restore survives a tempo and key reset',()=>{
  const custom={...config(),mode:'Custom',bpm:109,tonic:2};
  const live=deck(custom), plan=planSet(custom,{},{interval:90,next:'Hard Party'});
  live.bar();
  live.control({dj:plan,change:{config:djPreset(custom),id:1,restart:false}});
  live.control({djSkip:true});
  for(let i=0;i<4;i++) assert(live.bar().info.dj.mixing);
  const next=live.bar();
  assert.equal(next.sound.mode,'Hard Party');
  assert.deepEqual(next.sound.mix,presets['Hard Party'].mix);
});

test('the advertised styles arrive on time with fresh seeds and distinct recorded hooks',()=>{
  function run() {
    const s=djPreset({...config(),vocal:'Off'});
    const plan=planSet(s,{},{interval:60});
    const live=deck(s,plan);
    const order=[];
    let expected=plan.queue, now=s.base, previousHook;
    for(let track=0;track<7;track++) {
      const bars=setBars(presets[now].bpm,plan.interval);
      let next,hook;
      const heard=[];
      for(let i=0;i<bars;i++) {
        const {info,beats,sound,vocals}=live.bar();
        assert.equal(sound.base,now);
        assert.equal(sound.vocal,'Studio');
        assert.equal(sound.sessionId,'');
        assert.equal(sound.delivery,presets[now].delivery);
        heard.push(...vocals);
        if(!i) {
          hook=studioSet(sound);
          assert.notEqual(hook.id,previousHook,now+' repeated the previous hook');
          previousHook=hook.id;
          assert.deepEqual(info.dj.queue.slice(0,expected.length),expected);
          assert.equal(new Set([now,...info.dj.queue]).size,4);
          next=info.dj.queue;
          order.push([now,sound.seed]);
        }
        for(const beat of beats) {
          assert.equal(beat.dj.beatsLeft,(bars-i)*4-beat.beat);
          assert.equal(beat.dj.mixing,i>=bars-4);
          assert.deepEqual(beat.dj.queue,next);
        }
      }
      assert(heard.some(id=>hook.call.includes(id)),now+' missing its recorded hook');
      assert(heard.every(id=>hook.ids.includes(id)),now+' triggered a different singer set');
      [now,...expected]=next;
    }
    assert.equal(new Set(order.map(([,seed])=>seed)).size,order.length);
    return order;
  }
  assert.deepEqual(run(),run());
});

test('each DJ mode plays complete tours within its own tempo and energy range',()=>{
  const ranges={Journey:[112,132],Party:[128,134],Beach:[112,118],Sunset:[119,125],Underground:[124,130],
    'After Hours':[118,123],Tribal:[120,126],Jackin:[123,128]};
  assert.deepEqual(Object.keys(ranges).sort(),Object.keys(djModes).sort());
  assert.deepEqual([...djNames('Journey')].sort(),Object.keys(presets).sort());
  for(const [mode,[low,high]] of Object.entries(ranges)) for(const seed of [0,21,71]) {
    const names=djNames(mode);
    const custom={...config(),mode:'Custom',seed,bpm:105,energy:1,vocal:'Off',mix:{kick:0}};
    let s=djPreset(custom,custom.base,mode), plan=planSet(s,{},{mode,interval:90});
    for(let tour=0;tour<3;tour++) {
      const heard=[];
      for(let i=0;i<names.length;i++) {
        assert.equal(plan.mode,mode);
        assert.equal(s.vocal,'Studio');
        assert(s.mix.kick>0);
        assert(s.bpm>=low && s.bpm<=high,mode+' / '+s.base+' at '+s.bpm);
        if(mode==='Party') assert(s.energy>=82 && s.kit==='Hard' && s.arrangement==='Drops');
        if(mode==='Beach') assert(s.energy<=49 && s.kit==='Soft' && s.arrangement==='Drift');
        assert.equal(new Set([s.base,...plan.queue]).size,4);
        assert(plan.queue.every(name=>names.includes(name)));
        heard.push(s.base);
        s=nextTrack(s,plan);
        assert.equal(s.base,plan.queue[0]);
        plan=planSet(s,plan);
      }
      assert.deepEqual(heard.sort(),[...names].sort(),mode+' seed '+seed+' tour '+(tour+1));
    }
  }
});

test('every Auto set is explained, stays in its stated range and is made of panel settings',()=>{
  const sliders={energy:100,swing:40,tone:100,pump:100,space:100,echo:100,width:100,dropPower:100};
  const sounds=new Set();
  for(const [mode,set] of Object.entries(djModes)) {
    // A short label for the button and a sentence or two for the page.
    assert.match(set.description,/ · \d+–\d+ BPM$/,mode);
    assert(set.about.length>60 && set.about.length<190 && set.about.endsWith('.'),mode);
    const [low,high]=set.description.match(/(\d+)–(\d+) BPM$/).slice(1).map(Number);
    const names=djNames(mode), tempos=names.map(name=>djPreset({seed:1},name,mode).bpm);
    assert.equal(Math.min(...tempos),low,mode);
    assert.equal(Math.max(...tempos),high,mode);
    if(!set.tracks) continue;
    assert(names.length>=5,mode);
    assert(set.about.includes(low+'–'+high+' BPM'),mode);
    // A set's version of a style changes nothing a person could not set on
    // the panel: the Settings choices, the sound sliders, the faders, the
    // vocal phrasing and the tempo.
    for(const name of names) {
      assert(Object.hasOwn(presets,name),mode+' / '+name);
      const {mix={},...values}={...set.sound,...set.tracks[name]};
      for(const [key,value] of Object.entries(values)) {
        if(Object.hasOwn(choices,key)) assert(choices[key].includes(value),mode+' / '+name+' '+key);
        else if(Object.hasOwn(sliders,key)) assert(Number.isInteger(value) && value>=0 && value<=sliders[key],mode+' / '+name+' '+key);
        else if(key==='bpm') assert(Number.isInteger(value) && value>=100 && value<=145);
        else if(key==='delivery') assert(['Sparse','Hook','Chops'].includes(value));
        else assert.fail(mode+' / '+name+' sets '+key);
      }
      for(const [part,level] of Object.entries(mix)) assert(Object.hasOwn(presets[name].mix,part) && level>=0 && level<=100);
    }
    // No two sets are the same sound at another tempo.
    const {kit,arrangement,delivery}=set.sound, energy=names.map(name=>djPreset({seed:1},name,mode).energy);
    const sound=[kit,arrangement,delivery,Math.round((Math.min(...energy)+Math.max(...energy))/20)].join();
    assert(!sounds.has(sound),mode+' repeats '+sound);
    sounds.add(sound);
  }
});

test('changing DJ mode live replaces the queue and mixes into the advertised sound',()=>{
  let s=config(),plan=planSet(s,{},{interval:90});
  const live=deck(s,plan);
  live.bar();
  let id=0;
  for(const mode of ['Party','Beach','Sunset','Underground','After Hours','Tribal','Jackin']) {
    const names=djNames(mode);
    s=djPreset(s,s.base,mode);
    plan=planSet(s,plan,{mode});
    assert.deepEqual(plan.played,[s.base]);
    assert(plan.queue.every(name=>names.includes(name)));
    const shuffled=planSet(s,plan,{shuffle:true});
    assert.notEqual(shuffled.queue[0],plan.queue[0]);
    assert(shuffled.queue.every(name=>names.includes(name)));
    const outside=Object.keys(presets).find(name=>!names.includes(name));
    assert.deepEqual(planSet(s,shuffled,{next:outside}).queue,shuffled.queue);
    // Prefer an incoming track with a different tempo from the manual preset.
    const next=names.find(n=>n!==s.base && djPreset(s,n,mode).bpm!==presets[n].bpm) || shuffled.queue[1];
    plan=planSet(s,shuffled,{next});
    assert.equal(plan.queue[0],next);
    live.control({dj:plan,change:{config:s,id:++id,restart:true}});
    const opening=live.bar();
    assert.deepEqual(opening.sound,s);
    assert.equal(opening.info.dj.mode,mode);
    assert.deepEqual(opening.info.dj.queue,plan.queue);
    assert.equal(opening.info.dj.beatsLeft,4*setBars(s.bpm,90));
    live.control({djSkip:true});
    const mix=Array.from({length:4},live.bar);
    const target=djPreset(s,next,mode);
    assert.equal(mix.at(-1).beats.at(-1).bpm,target.bpm);
    assert(mix.at(-1).events.some(e=>e.name===target.kit+'Clap'));
    const arrival=live.bar();
    assert.deepEqual(arrival.sound,{...target,seed:arrival.sound.seed});
    assert.deepEqual(arrival.info.restored.mix,target.mix);
    assert.equal(arrival.info.dj.mode,mode);
    s=arrival.sound;
    plan=arrival.info.dj;
  }
});

test('Shuffle can replace Up next even on the last choice in a tour',()=>{
  let s=config(),plan=planSet(s,{},{interval:90});
  for(let i=0;i<Object.keys(presets).length-2;i++) {
    s=nextTrack(s,plan);
    plan=planSet(s,plan);
  }
  const shuffled=planSet(s,plan,{shuffle:true});
  assert.notEqual(shuffled.queue[0],plan.queue[0]);
  assert.equal(new Set([s.base,...shuffled.queue]).size,4);
  assert.deepEqual(shuffled.played,[s.base]);
});

test('a queued style edit or shuffle leaves the playing groove intact and Hold freezes its countdown',()=>{
  const s=config(), plan=planSet(s,{},{interval:90});
  const live=deck(s,plan), fixed=deck(s);
  const shuffled=planSet(s,plan,{shuffle:true});
  assert.notEqual(shuffled.queue[0],plan.queue[0]);
  const edited=planSet(s,shuffled,{next:'Hard Party'});
  assert.equal(edited.queue[0],'Hard Party');
  for(let i=0;i<6;i++) {
    if(i===2) live.control({dj:shuffled});
    if(i===4) live.control({dj:edited});
    const {info,events}=live.bar();
    assert.deepEqual(events,fixed.bar().events);
    assert.equal(info.dj.beatsLeft,4*(setBars(s.bpm,90)-i));
  }
  live.control({hold:true});
  const paused=live.bar().info.dj.beatsLeft;
  for(let i=0;i<60;i++) {
    const {info,sound}=live.bar();
    assert.equal(sound.base,s.base);
    assert.equal(info.dj.beatsLeft,paused);
    assert.equal(info.dj.queue[0],'Hard Party');
  }
  live.control({hold:false});
  assert(live.bar().info.dj.beatsLeft<paused);
});

test('Mix next glides into the selected tempo over four bars and Composition replays the transition',()=>{
  for(const target of ['Hard Party','Relaxing Beach']) {
    const s=config(), to=presets[target], plan=planSet(s,{},{interval:120,next:target});
    const live=deck(s,plan);
    const phrase=Array.from({length:4},live.bar);
    live.control({djSkip:true});
    const mix=Array.from({length:4},live.bar);
    const beats=mix.flatMap(bar=>bar.beats);
    assert(beats.every(b=>b.dj.mixing));
    assert.equal(beats[0].dj.beatsLeft,16);
    assert.equal(beats.at(-1).dj.beatsLeft,1);
    assert(beats.some(b=>(b.bpm-s.bpm)*(b.bpm-to.bpm)<0));
    for(let i=1;i<beats.length;i++) assert((beats[i].bpm-beats[i-1].bpm)*(to.bpm-s.bpm)>=0);
    const chart=compositionBars(s,structuredClone(mix.at(-1).info));
    for(const [i,bar] of [...phrase,...mix].entries()) {
      assert.equal(chart[i].bpm,bar.info.bpm);
      assert.deepEqual(chart[i].events,bar.events);
    }
    const next=live.bar();
    assert.equal(next.sound.base,target);
    assert.equal(next.info.bpm,to.bpm);
    assert.equal(next.info.bar,1);
    assert(!next.info.dj.mixing);
    assert.equal(next.info.dj.beatsLeft,4*setBars(to.bpm,120));
  }
});

test('disabling Auto DJ during a mix cancels the handoff and restores the current tempo',()=>{
  const s=config(),live=deck(s,planSet(s,{},{interval:60,next:'Hard Party'}));
  live.bar();
  live.control({djSkip:true});
  assert(live.bar().info.dj.mixing);
  live.control({dj:null});
  for(let i=0;i<60;i++) {
    const {info,sound}=live.bar();
    assert(!info.dj);
    assert.equal(sound.base,s.base);
    assert.equal(info.bpm,s.bpm);
  }
});

test('the audio engine plays the reported tempo glide to within one sample',()=>{
  const s=config('Relaxing Beach'),rate=16000,beats=[];
  const engine=createHouser(rate,s,info=>beats.push(info),makeBank(rate));
  engine.control({dj:planSet(s,{},{interval:90,next:'Hard Party'}),djSkip:true});
  const l=new Float32Array(rate*10),r=l.slice();
  engine.render(l,r);
  assert(beats.length>18);
  assert.equal(beats[16].scoreState.config.base,'Hard Party');
  let seconds=0;
  for(const b of beats) {
    assert(Math.abs(b.elapsed-seconds)*rate<=1,'Tempo drift at '+b.elapsed);
    seconds+=60/b.bpm;
  }
  assert(l.every(Number.isFinite) && r.every(Number.isFinite));
  assert.equal(engine.stats().dropped,0);
});

test('the DJ selector offers Manual, Auto and an AI mode that is only announced',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const page=read('index.html');
  const group=page.slice(page.indexOf('<div id="djDrive"'),page.indexOf('<div id="djModes"'));
  const buttons=[...group.matchAll(/<button id="(\w+)"([^>]*)>/g)].map(([,id,rest])=>({id,rest}));
  assert.deepEqual(buttons.map(button=>button.id),['manualDJ','autoDJ','aiDJ']);
  // Manual is where the page starts, and AI can be read but not chosen.
  assert.match(buttons[0].rest,/aria-pressed="true"/);
  assert.match(buttons[1].rest,/aria-pressed="false"/);
  assert.match(buttons[2].rest,/aria-disabled="true"/);
  assert.match(buttons[2].rest,/aria-pressed="false"/);
  assert.match(group,/<b id="aiSoon" class="soon">Soon<\/b>/);
  // Nothing is wired to the AI button, and no setting stores it.
  for(const file of ['mode-view.js','panel.js','player.js','dj.js']) assert(!read(file).includes('aiDJ'),file);
});

test('Jam is previewed in its own box beside the deck, and nothing is built behind it',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const page=read('index.html');
  // The deck and the Jam box share one row, and Jam is not in the header.
  const top=page.slice(page.indexOf('<div class="top">'),page.indexOf('<section class="panel setStrip"'));
  assert(top.indexOf('<section class="deck"')>0 && top.indexOf('<section class="deck"')<top.indexOf('<aside id="jam"'));
  assert(!/jam/i.test(page.slice(page.indexOf('<header'),page.indexOf('</header>'))));
  const box=top.slice(top.indexOf('<aside id="jam"'),top.indexOf('</aside>'));
  assert.match(box,/<b class="soon">Soon<\/b>/);
  assert.match(box,/Not available yet/);
  // Its one control cannot be used.
  assert.deepEqual(box.match(/<(button|input|select|a)\b[^>]*>/g),['<button id="jamStart" disabled>']);
  // It is neither a DJ mode nor a style.
  const strip=page.slice(page.indexOf('<div id="djDrive"'),page.indexOf('<div id="djModes"'));
  assert(!/jam/i.test(strip));
  for(const file of ['presets.js','dj.js','mode-view.js','panel.js','score.js','engine.js','player.js']) assert(!/\bjam/i.test(read(file)),file);
  // No script opens a connection.
  for(const file of ['player.js','panel.js','mode-view.js','dj.js','engine.js']) assert(!/WebSocket|RTCPeerConnection|BroadcastChannel|EventSource/.test(read(file)),file);
});
