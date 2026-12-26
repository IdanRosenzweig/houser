'use strict';

// The modes as the page shows them: who operates the control panel.
// Manual is a person. Auto is the algorithm in modes.js, which runs beside
// the engine; this file starts and stops it, edits its plan, and draws its
// queue and countdown. AI is a model a person connects, which chooses the
// tracks; ai-view.js is its part of the page, and this file seats it and
// unseats it as it does Auto.
//
// A mode reaches the page's panel (panel.js) only through what the panel
// offers a mode: its parameters to read, move() and setLength() to set
// them, and seat() to be told when a person takes over.
function modeView(panel) {
  const manual=$('manualDJ'), toggle=$('autoDJ'), pace=$('djInterval'), queue=$('djQueue');
  const next=$('djNext'), shuffle=$('djShuffle'), skip=$('djSkip'), time=$('djTime');
  const icons=queue.querySelectorAll('.djIcon');
  const styles=$('djModes'), about=$('djAbout');
  const symbols={Journey:'landscape',Beach:'Beach','After Hours':'Deep',Sunset:'sun',Tribal:'Afro',Jackin:'Garage',Vocal:'Piano',Underground:'moon',Party:'Party'};

  const savedDJ=readSetting(storage+'-dj');
  const savedMode=readSetting(storage+'-dj-mode');
  const savedPace=trackLength(savedDJ||readSetting(storage+'-pace'));
  // `auto`: Auto is at the panel. `dj`: its plan, the style of set, the pace
  // and the queue. `skipPending`: Mix next was pressed and Auto has not
  // begun the mix yet.
  let auto=!!trackLength(savedDJ), plannedSeed, skipPending=false;
  let dj={mode:Object.hasOwn(djModes,savedMode)?savedMode:'Journey',
    interval:savedPace||90};
  const plan=()=>auto?dj:null;
  const ai=aiView(panel);
  // `remote`: in a jam, the AI of someone else is at the panel.
  let remote=false, mine=true;

  function change(action) {
    const opening=action.enabled || !!action.mode;
    if(action.skip) {
      skipPending=true;
      send({djSkip:true});
    } else {
      if('enabled' in action) auto=action.enabled;
      mine=true;
      skipPending=false;
      if(opening) {
        // Auto sits down, or changes the style of its set. Move the panel to
        // the set's version of the style *before* planning. A new set may
        // need a different base, and the queue must start from the sound we
        // play.
        const mode=action.mode||dj.mode, original=panel.settings;
        const config=djPreset(original,original.base,mode);
        const restart=!!action.mode || config.base!==original.base || config.djMode!==original.djMode;
        if(config.base!==original.base) { const taste=panel.taste(config.base);if(taste) config.taste=taste; }
        const moved=panel.move(config,restart);
        const previous=dj.base===config.base && plannedSeed===config.seed?dj:{};
        dj=planSet(moved.change?.config||panel.resolved(),previous,{interval:dj.interval,mode,sung:panel.hooks,taste:panel.tastes});
        send({dj,...moved});
      } else {
        if(auto) dj=planSet(panel.resolved(),dj,action);
        send({dj:plan()});
      }
      // Auto's pace is the panel's track length while Auto is at it.
      if(auto) panel.setLength(dj.interval);
      try {
        localStorage.setItem(storage+'-dj',JSON.stringify(auto?dj.interval:0));
        localStorage.setItem(storage+'-pace',JSON.stringify(dj.interval));
        localStorage.setItem(storage+'-dj-mode',JSON.stringify(dj.mode));
      } catch {}
    }
    if(opening) refresh();
    else update();
  }
  // A person touched the panel, so it is theirs.
  function takeOver() {
    if(auto) change({enabled:false});
    if(ai.on) { ai.leave();update(); }
    if(remote) { remote=false;send({ai:null});update(); }
  }
  // In a jam, someone else seated a mode or took the panel back. The engine
  // has its command, and here the page follows.
  function follow(m) {
    if('dj' in m) {
      auto=!!m.dj;mine=false;
      if(auto) { ai.drop();remote=false;dj={...dj,...m.dj}; }
    }
    if('ai' in m) {
      ai.drop();
      remote=!!m.ai;
      if(remote) auto=false;
    }
    skipPending=false;
  }
  // A command on its way to the engine. A change of track or a hold
  // overrides a mix that was asked for and has not begun.
  function sent(m) {
    if(m.change?.restart || 'hold' in m) skipPending=false;
  }
  // A beat report from the engine. `moved`: Auto changed track, and the
  // report carries its plan from there.
  function heard(data,moved) {
    if(data.dj?.mixing || data.restored) skipPending=false;
    if(moved && auto && data.dj) dj=data.dj;
    ai.heard(data);
  }
  function stopped() { skipPending=false;ai.stopped(); }
  // A vote. Auto writes the tracks to come beside the engine, so it is told.
  // In a jam that is up to whoever started it.
  function tasted() {
    if(!auto || !mine) return;
    dj={...(last?.dj?.base===dj.base?last.dj:dj),taste:panel.tastes};
    if(session) send({dj});
  }

  for(const [mode,{description}] of Object.entries(djModes)) {
    const button=document.createElement('button');
    button.dataset.djMode=mode;
    button.innerHTML='<i>'+icon(symbols[mode])+'</i>'+mode;
    button.title=description;
    button.onclick=()=>{if(button.getAttribute('aria-pressed')!=='true') change({mode});};
    styles.append(button);
  }
  toggle.onclick=()=>{if(!auto) { takeOver();change({enabled:true}); }};
  $('aiDJ').onclick=()=>{
    if(ai.on) return;
    takeOver();
    ai.enter();
    refresh();
  };
  manual.onclick=()=>takeOver();
  pace.onchange=()=>change({interval:Number(pace.value)});
  next.onchange=()=>change({next:next.value});
  shuffle.onclick=()=>change({shuffle:true});
  skip.onclick=()=>change({skip:true});

  // The audio clock owns the queue. Keep the controls stable between beats,
  // including while someone has the native style picker open.
  let previousBase, previousMode, previousQueue=[], operated;
  function show(state) {
    const {enabled,mode,interval,beatsLeft,bpm,hold,mixing,playing,busy,base}=state;
    const seated=enabled?'Auto':ai.on||remote?'AI':'';
    press(toggle,enabled);
    press($('aiDJ'),ai.on||remote);
    press(manual,!seated);
    manual.title=seated?'Take over the control panel and stay with this style':'You operate the control panel';
    toggle.disabled=manual.disabled=$('aiDJ').disabled=busy;
    if(operated!==seated) {
      operated=seated;
      $('operator').textContent=seated?seated+' is at the controls. Touch any control to take over.':'You are at the controls.';
      $('controlPanel').classList.toggle('auto',!!seated);
    }
    styles.hidden=about.hidden=pace.hidden=queue.hidden=$('djActions').hidden=!enabled;
    for(const button of styles.children) {
      press(button,button.dataset.djMode===mode);
      button.disabled=!enabled||busy||mixing;
    }
    pace.disabled=next.disabled=shuffle.disabled=!enabled||busy||mixing;
    skip.disabled=!enabled||busy||mixing||!playing||hold;
    if(!enabled) return;
    if(Number(pace.value)!==interval) pace.value=interval;
    if(previousBase!==base || previousMode!==mode) {
      next.replaceChildren(...djNames(mode).filter(name=>name!==base).map(name=>new Option(name,name)));
      if(previousMode!==mode) about.textContent=djModes[mode].about;
      previousBase=base;
      previousMode=mode;
    }
    if(next.value!==state.queue[0]) next.value=state.queue[0];
    state.queue.forEach((name,i)=>{
      if(name===previousQueue[i]) return;
      const symbol=name.includes('Beach')?'Beach':name.includes('Party')?'Party':presets[name].profile;
      icons[i].innerHTML=icon(symbol);
      if(i) icons[i].nextElementSibling.textContent=name;
      previousQueue[i]=name;
    });
    const countdown=clock(Math.max(0,Math.ceil(beatsLeft*60/bpm)));
    time.textContent=hold?'On hold':mixing?'Mixing · '+countdown:countdown;
  }
  // Once a beat. `current` is what is sounding, or the panel when stopped.
  function draw(current) {
    const settings=panel.settings, {pending,holding}=panel.cues;
    ai.draw(current);
    if(!auto) return show({enabled:false,busy:busy||pending});
    if(!dj.queue || dj.base!==settings.base) {
      dj=planSet(panel.resolved(),{},{mode:dj.mode,interval:dj.interval,taste:panel.tastes});
    }
    plannedSeed=settings.seed;
    const live=session && last?.dj;
    const synced=live && live.mode===dj.mode && live.base===dj.base && live.interval===dj.interval;
    show({...dj,enabled:auto,bpm:current.bpm,playing:!!session,hold:holding,
      busy:busy||pending,mixing:skipPending || synced && (live.mixing || !!last.stage?.mixin),
      beatsLeft:skipPending?16:synced?live.beatsLeft:4*setBars(settings.bpm,dj.interval)});
  }

  // The tracks a timed export goes through, for the names of their singers.
  function songs(config,set,seconds) {
    const list=[config];
    while((seconds-=setBars(config.bpm,set.interval)*240/config.bpm)>0) {
      config=vocalKey(nextTrack(config,set));
      set=planSet(config,set);
      list.push(config);
    }
    return list;
  }
  // `auto`: a mode operates the panel, Auto or the AI. opening: what the
  // engine is started with for the mode, beside the panel's own commands.
  const view={get auto() { return auto || ai.on || remote; },plan,opening:()=>({dj:plan(),...ai.opening()}),takeOver,follow,sent,heard,stopped,tasted,draw,songs};
  panel.seat(view);
  // Older sessions could have a custom mix or an instrumental opening,
  // even with a named style active. Normalize both before the first Play.
  if(auto) {
    panel.move(djPreset(panel.settings,panel.settings.base,dj.mode),false);
    panel.setLength(dj.interval);
  }
  return view;
}
