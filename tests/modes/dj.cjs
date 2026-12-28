'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renamed_styles,style_name,renamed_moods,mood_name,track_lengths,configuration,presets,choices,dj_modes,plan_set,set_bars,dj_names,dj_preset,next_track,studio_set,make_score,with_modes,composition_bars,make_bank,create_houser,create_engine}=require('#core');

const config=(name='Deep House')=>({...configuration(name),seed:71});

// drive the same sixteenth-note clock as the engine, without any UI timers. keep the live hits so a queue preview can be checked against the actual mix.
function deck(s,plan) {
  let events,beats,vocals;

  // the control panel's score with the modes seated at it, as the engine has it.
  const score=with_modes(make_score(structuredClone(s),(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({step,name,bus,level,pan,note,gate,lag,accent,slide});

    if (bus===8) {
      vocals.push(take?.id);
    }
  },()=>{},info=>beats.push(info)));

  let step;

  if (plan) {
    score.control({dj:plan});
  }

  function bar() {
    events=[];
    beats=[];
    vocals=[];
    for(step=0;step<16;step++) score.play_step();
    assert.equal(beats.length,4);
    const info=beats[0];
    return {info,beats,events,vocals,sound:info.score_state.config};
  }

  return {bar,control:score.control};
}

test('Auto DJ is opt-in and style durations land on the whole phrase nearest each of the six paces',()=>{
  for(const name of Object.keys(presets)) {
    const s=config(name);
    assert.equal(plan_set(s).interval,0);

    for(const interval of track_lengths) {
      const bars=set_bars(s.bpm,interval);
      const seconds=bars*240/s.bpm;
      assert(bars>=16 && bars<=104 && bars%8===0,name);
      // the nearest whole phrase: at most half of one away, which is under 9 seconds.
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

    const custom={
      ...original,
      mode:'Custom',
      bpm:105,
      energy:1,
      swing:0,
      tone:0,
      mix:Object.fromEntries(Object.keys(original.mix).map(k=>[k,0])),
      variants:{bass:1,chords:1,lead:1},
      grid:Array.from({length:4},()=>Array(16).fill(0))
    };

    const saved=structuredClone(custom);
    const plan=plan_set(custom,{},{interval:90});
    const opening=dj_preset(custom);
    assert.deepEqual(opening,original);
    assert.deepEqual(custom,saved);
    assert.notEqual(opening.mix,presets[name].mix);
    const live=deck(custom);
    live.bar();
    live.control({dj:plan,change:{config:opening,id:1,restart:false}});
    const {info,sound}=live.bar();
    assert.deepEqual(sound,original);
    assert.deepEqual(info.dj.queue,plan.queue);
    assert.equal(info.dj.beats_left,4*set_bars(original.bpm,90));
    assert.equal(info.revision,1);
  }
});

test('Auto DJ restores the recorded singer after vocal edits on a named style',()=>{
  for(const name of Object.keys(presets)) {
    const original=config(name);
    const plan=plan_set(original,{},{interval:90});

    for(const voice of [
      {vocal:'Off',saved_vocal:'Synth'},
      {vocal:'Synth',hook:'stay with me',timbre:'Low'},
      {vocal:'Take',take_pitch:3,take_steps:18,cut_steps:5},
      {vocal:'Studio',session_id:studio_set(original).id}
    ]) {
      const edited={...original,...voice,delivery:original.delivery==='Sparse'?'Hook':'Sparse'};
      const opening=dj_preset(edited);
      assert.deepEqual(opening,original);
      const next=next_track(edited,plan);
      assert.deepEqual(next,{...configuration(plan.queue[0]),seed:next.seed});

      // match the live player. apply the reset to the playing groove and inspect the actual sample trigger, even when vocals had been off.
      const live=deck(edited);
      live.bar();
      live.control({dj:plan,change:{config:opening,id:1,restart:false}});
      live.control({vocal_cue:true});
      const {sound,vocals}=live.bar();
      assert.deepEqual(sound,original);
      assert(vocals.some(id=>studio_set(original).call.includes(id)),name+' after '+voice.vocal);
    }
  }
});

test('each incoming style uses its own faders even if the outgoing track had manual levels',()=>{
  const s={...config(),mode:'Custom',vocal:'Off',manual_seed:true};
  for(const id in s.mix) s.mix[id]=0;
  const plan=plan_set(s,{},{interval:60,next:'Bass House'});
  const live=deck(s,plan);

  for(const name of plan.queue) {
    live.control({dj_skip:true});
    for(let bar=0;bar<4;bar++) live.bar();
    const {sound,info}=live.bar();
    assert.equal(sound.mode,name);
    assert.deepEqual(sound.mix,presets[name].mix);
    assert.deepEqual(info.restored.mix,sound.mix);
    assert.equal(sound.vocal,'Studio');
    assert.equal(sound.manual_seed,true);
  }
});

test('Mix next on the same beat as an Auto DJ restore survives a tempo and key reset',()=>{
  const custom={...config(),mode:'Custom',bpm:109,tonic:2};
  const live=deck(custom), plan=plan_set(custom,{},{interval:90,next:'Bass House'});
  live.bar();
  live.control({dj:plan,change:{config:dj_preset(custom),id:1,restart:false}});
  live.control({dj_skip:true});
  for(let i=0;i<4;i++) assert(live.bar().info.dj.mixing);
  const next=live.bar();
  assert.equal(next.sound.mode,'Bass House');
  assert.deepEqual(next.sound.mix,presets['Bass House'].mix);
});

test('the advertised styles arrive on time with fresh seeds and distinct recorded hooks',()=>{
  function run() {
    const s=dj_preset({...config(),vocal:'Off'});
    const plan=plan_set(s,{},{interval:60});
    const live=deck(s,plan);
    const order=[];
    let expected=plan.queue, now=s.base, previous_hook;

    for(let track=0;track<7;track++) {
      const bars=set_bars(presets[now].bpm,plan.interval);
      let next,hook;
      const heard=[];

      for(let i=0;i<bars;i++) {
        const {info,beats,sound,vocals}=live.bar();
        assert.equal(sound.base,now);
        assert.equal(sound.vocal,'Studio');
        assert.equal(sound.session_id,'');
        assert.equal(sound.delivery,presets[now].delivery);
        heard.push(...vocals);

        if (!i) {
          hook=studio_set(sound);
          assert.notEqual(hook.id,previous_hook,now+' repeated the previous hook');
          previous_hook=hook.id;
          assert.deepEqual(info.dj.queue.slice(0,expected.length),expected);
          assert.equal(new Set([now,...info.dj.queue]).size,4);
          next=info.dj.queue;
          order.push([now,sound.seed]);
        }

        for(const beat of beats) {
          assert.equal(beat.dj.beats_left,(bars-i)*4-beat.beat);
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

test('a style is a kind of music and a mood is a place or an event, and no name is both',()=>{
  const styles=Object.keys(presets), moods=Object.keys(dj_modes);
  assert(styles.every(name=>name==='Garage' || name.endsWith(' House')),styles.join());
  assert(!moods.some(name=>styles.includes(name) || /house|garage/i.test(name)),moods.join());

  // what was saved under an earlier name still opens.
  for(const [names,now,known] of [[renamed_styles,style_name,styles],[renamed_moods,mood_name,moods]]) {
    for(const [old,name] of Object.entries(names)) {
      assert(!known.includes(old) && known.includes(name),old);
      assert.equal(now(old),name);
    }

    for(const name of known) assert.equal(now(name),name);
    assert.equal(now('toString'),'toString');
    assert.equal(now(undefined),undefined);
  }
});

test('each DJ mode plays complete tours within its own tempo and energy range',()=>{
  const ranges={
    'All-Nighter':[112,132],
    Party:[128,134],
    Beach:[112,118],
    Rooftop:[119,125],
    Club:[124,130],
    'After Hours':[118,123],
    Carnival:[120,126],
    'Block Party':[123,128],
    Festival:[124,129]
  };

  assert.deepEqual(Object.keys(ranges).sort(),Object.keys(dj_modes).sort());
  assert.deepEqual([...dj_names('All-Nighter')].sort(),Object.keys(presets).sort());

  for(const [mode,[low,high]] of Object.entries(ranges)) {
    for(const seed of [0,21,71]) {
      const names=dj_names(mode);
      const custom={...config(),mode:'Custom',seed,bpm:105,energy:1,vocal:'Off',mix:{kick:0}};
      let s=dj_preset(custom,custom.base,mode), plan=plan_set(s,{},{mode,interval:90});

      for(let tour=0;tour<3;tour++) {
        const heard=[];

        for(let i=0;i<names.length;i++) {
          assert.equal(plan.mode,mode);
          assert.equal(s.vocal,'Studio');
          assert(s.mix.kick>0);
          assert(s.bpm>=low && s.bpm<=high,mode+' / '+s.base+' at '+s.bpm);

          if (mode==='Party') {
            assert(s.energy>=82 && s.kit==='Hard');
          }

          if (mode==='Beach') {
            assert(s.energy<=49 && s.kit==='Soft');
          }

          assert.equal(new Set([s.base,...plan.queue]).size,4);
          assert(plan.queue.every(name=>names.includes(name)));
          heard.push(s.base);
          s=next_track(s,plan);
          assert.equal(s.base,plan.queue[0]);
          plan=plan_set(s,plan);
        }

        assert.deepEqual(heard.sort(),[...names].sort(),mode+' seed '+seed+' tour '+(tour+1));
      }
    }
  }
});

test('every Auto set is explained, stays in its stated range and is made of panel settings',()=>{
  const sliders={energy:100,swing:40,tone:100,pump:100,space:100,echo:100,width:100,drop_power:100};
  const sounds=new Set();

  for(const [mode,set] of Object.entries(dj_modes)) {
    // a short label for the button and a sentence or two for the page.
    assert.match(set.description,/ · \d+–\d+ BPM$/,mode);
    assert(set.about.length>60 && set.about.length<190 && set.about.endsWith('.'),mode);
    const [low,high]=set.description.match(/(\d+)–(\d+) BPM$/).slice(1).map(Number);
    const names=dj_names(mode), tempos=names.map(name=>dj_preset({seed:1},name,mode).bpm);
    assert.equal(Math.min(...tempos),low,mode);
    assert.equal(Math.max(...tempos),high,mode);

    if (!set.tracks) {
      continue;
    }

    assert(names.length>=5,mode);
    assert(set.about.includes(low+'–'+high+' BPM'),mode);

    // a set's version of a style changes nothing a person could not set on the panel: the Settings choices, the sound sliders, the faders, the vocal phrasing and the tempo.
    for(const name of names) {
      assert(Object.hasOwn(presets,name),mode+' / '+name);
      const {mix={},...values}={...set.sound,...set.tracks[name]};

      for(const [key,value] of Object.entries(values)) {
        if (Object.hasOwn(choices,key)) {
          assert(choices[key].includes(value),mode+' / '+name+' '+key);

        } else if (Object.hasOwn(sliders,key)) {
          assert(Number.isInteger(value) && value>=0 && value<=sliders[key],mode+' / '+name+' '+key);

        } else if (key==='bpm') {
          assert(Number.isInteger(value) && value>=100 && value<=145);

        } else if (key==='delivery') {
          assert(['Sparse','Hook','Chops'].includes(value));

        } else {
          assert.fail(mode+' / '+name+' sets '+key);
        }
      }

      for(const [part,level] of Object.entries(mix)) assert(Object.hasOwn(presets[name].mix,part) && level>=0 && level<=100);
    }

    // a set leaves every style the structure it is built on.
    assert.equal(set.sound.arrangement,undefined,mode);
    // no two sets are the same sound at another tempo.
    const {kit,delivery}=set.sound, energy=names.map(name=>dj_preset({seed:1},name,mode).energy);
    const sound=[kit,delivery,Math.round((Math.min(...energy)+Math.max(...energy))/20)].join();
    assert(!sounds.has(sound),mode+' repeats '+sound);
    sounds.add(sound);
  }
});

test('changing DJ mode live replaces the queue and mixes into the advertised sound',()=>{
  let s=config(),plan=plan_set(s,{},{interval:90});
  const live=deck(s,plan);
  live.bar();
  let id=0;

  for(const mode of ['Party','Beach','Rooftop','Club','After Hours','Carnival','Block Party']) {
    const names=dj_names(mode);
    s=dj_preset(s,s.base,mode);
    plan=plan_set(s,plan,{mode});
    assert.deepEqual(plan.played,[s.base]);
    assert(plan.queue.every(name=>names.includes(name)));
    const shuffled=plan_set(s,plan,{shuffle:true});
    assert.notEqual(shuffled.queue[0],plan.queue[0]);
    assert(shuffled.queue.every(name=>names.includes(name)));
    const outside=Object.keys(presets).find(name=>!names.includes(name));
    assert.deepEqual(plan_set(s,shuffled,{next:outside}).queue,shuffled.queue);
    // prefer an incoming track with a different tempo from the manual preset.
    const next=names.find(n=>n!==s.base && dj_preset(s,n,mode).bpm!==presets[n].bpm) || shuffled.queue[1];
    plan=plan_set(s,shuffled,{next});
    assert.equal(plan.queue[0],next);
    live.control({dj:plan,change:{config:s,id:++id,restart:true}});
    const opening=live.bar();
    assert.deepEqual(opening.sound,s);
    assert.equal(opening.info.dj.mode,mode);
    assert.deepEqual(opening.info.dj.queue,plan.queue);
    assert.equal(opening.info.dj.beats_left,4*set_bars(s.bpm,90));
    live.control({dj_skip:true});
    const mix=Array.from({length:4},live.bar);
    const target=dj_preset(s,next,mode);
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
  let s=config(),plan=plan_set(s,{},{interval:90});

  for(let i=0;i<Object.keys(presets).length-2;i++) {
    s=next_track(s,plan);
    plan=plan_set(s,plan);
  }

  const shuffled=plan_set(s,plan,{shuffle:true});
  assert.notEqual(shuffled.queue[0],plan.queue[0]);
  assert.equal(new Set([s.base,...shuffled.queue]).size,4);
  assert.deepEqual(shuffled.played,[s.base]);
});

test('a queued style edit or shuffle leaves the playing groove intact and Hold freezes its countdown',()=>{
  const s=config(), plan=plan_set(s,{},{interval:90});
  const live=deck(s,plan), fixed=deck(s);
  const shuffled=plan_set(s,plan,{shuffle:true});
  assert.notEqual(shuffled.queue[0],plan.queue[0]);
  const edited=plan_set(s,shuffled,{next:'Bass House'});
  assert.equal(edited.queue[0],'Bass House');

  for(let i=0;i<6;i++) {
    if (i===2) {
      live.control({dj:shuffled});
    }

    if (i===4) {
      live.control({dj:edited});
    }

    const {info,events}=live.bar();
    assert.deepEqual(events,fixed.bar().events);
    assert.equal(info.dj.beats_left,4*(set_bars(s.bpm,90)-i));
  }

  live.control({hold:true});
  const paused=live.bar().info.dj.beats_left;

  for(let i=0;i<60;i++) {
    const {info,sound}=live.bar();
    assert.equal(sound.base,s.base);
    assert.equal(info.dj.beats_left,paused);
    assert.equal(info.dj.queue[0],'Bass House');
  }

  live.control({hold:false});
  assert(live.bar().info.dj.beats_left<paused);
});

test('Mix next glides into the selected tempo over four bars and Composition replays the transition',()=>{
  for(const target of ['Bass House','Tropical House']) {
    const s=config(), to=presets[target], plan=plan_set(s,{},{interval:120,next:target});
    const live=deck(s,plan);
    const phrase=Array.from({length:4},live.bar);
    live.control({dj_skip:true});
    const mix=Array.from({length:4},live.bar);
    const beats=mix.flatMap(bar=>bar.beats);
    assert(beats.every(b=>b.dj.mixing));
    assert.equal(beats[0].dj.beats_left,16);
    assert.equal(beats.at(-1).dj.beats_left,1);
    assert(beats.some(b=>(b.bpm-s.bpm)*(b.bpm-to.bpm)<0));
    for(let i=1;i<beats.length;i++) assert((beats[i].bpm-beats[i-1].bpm)*(to.bpm-s.bpm)>=0);
    const chart=composition_bars(s,structuredClone(mix.at(-1).info));

    for(const [i,bar] of [...phrase,...mix].entries()) {
      assert.equal(chart[i].bpm,bar.info.bpm);
      assert.deepEqual(chart[i].events,bar.events);
    }

    const next=live.bar();
    assert.equal(next.sound.base,target);
    assert.equal(next.info.bpm,to.bpm);
    assert.equal(next.info.bar,1);
    assert(!next.info.dj.mixing);
    assert.equal(next.info.dj.beats_left,4*set_bars(to.bpm,120));
  }
});

test('disabling Auto DJ during a mix cancels the handoff and restores the current tempo',()=>{
  const s=config(),live=deck(s,plan_set(s,{},{interval:60,next:'Bass House'}));
  live.bar();
  live.control({dj_skip:true});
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
  const s=config('Melodic House'),rate=16000,beats=[];
  const engine=create_houser(rate,s,info=>beats.push(info),make_bank(rate));
  engine.control({dj:plan_set(s,{},{interval:90,next:'Bass House'}),dj_skip:true});
  const l=new Float32Array(rate*10),r=l.slice();
  engine.render(l,r);
  assert(beats.length>18);
  assert.equal(beats[16].score_state.config.base,'Bass House');
  let seconds=0;

  for(const b of beats) {
    assert(Math.abs(b.elapsed-seconds)*rate<=1,'Tempo drift at '+b.elapsed);
    seconds+=60/b.bpm;
  }

  assert(l.every(Number.isFinite) && r.every(Number.isFinite));
  assert.equal(engine.stats().dropped,0);
});

test('the DJ selector offers Manual, Auto and AI, and the page starts in Manual',()=>{
  const {read_source:read}=require('#paths');
  const page=read('index.html');
  const group=page.slice(page.indexOf('<div id="dj_drive"'),page.indexOf('<div id="dj_modes"'));
  const buttons=[...group.matchAll(/<button id="(\w+)"([^>]*)>/g)].map(([,id,rest])=>({id,rest}));
  assert.deepEqual(buttons.map(button=>button.id),['manual_dj','auto_dj','ai_dj']);
  assert.match(buttons[0].rest,/aria-pressed="true"/);
  assert.match(buttons[1].rest,/aria-pressed="false"/);
  assert.match(buttons[2].rest,/aria-pressed="false"/);
  // AI can be chosen, and its desk is on the page: a connection, a brief, a set list and a log.
  assert(!/aria-disabled|class="soon"/.test(group));

  for(const id of ['ai_desk','ai_link','ai_status','ai_brief','ai_send','ai_queue','ai_skip','ai_log','ai_connect','ai_provider','ai_model','ai_endpoint','ai_key','ai_test']) {
    assert(page.includes(' id="'+id+'"'),id);
  }

  // the page does not start in AI: a reload never asks a model by itself.
  assert(!/setItem\(storage\+'-ai-on'|read_setting\(storage\+'-ai-on'/.test(read('ai_view.js')+read('mode_view.js')));
  assert.match(read('ai_view.js'),/let on=false/);
});
