'use strict';

// the modes as the page shows them: who operates the control panel.
// Manual is a person.
// Auto is the algorithm in modes.js, which runs beside the engine; this file starts and stops it, edits its plan, and draws its queue and countdown.
// AI is a model a person connects, which chooses the tracks; ai_view.js is its part of the page, and this file seats it and unseats it as it does Auto.
//
// a mode reaches the page's panel (panel.js) only through what the panel offers a mode: its parameters to read, move() and set_length() to set them, and seat() to be told when a person takes over.
function mode_view(panel) {
  const manual=$('manual_dj'), toggle=$('auto_dj'), pace=$('dj_interval'), queue=$('dj_queue');
  const next=$('dj_next'), shuffle=$('dj_shuffle'), skip=$('dj_skip'), time=$('dj_time');
  const icons=queue.querySelectorAll('.dj_icon');
  const styles=$('dj_modes'), about=$('dj_about'), strip=$('mode_strip');
  const symbols={'All-Nighter':'moon',Beach:'beach','After Hours':'clock',Rooftop:'rooftop',Carnival:'carnival','Block Party':'bunting',Festival:'tent',Club:'glass',Party:'party'};

  const saved_dj=read_setting(storage+'-dj');
  const saved_mode=mood_name(read_setting(storage+'-dj-mode'));
  const saved_pace=track_length(saved_dj||read_setting(storage+'-pace'));
  // `auto`: Auto is at the panel.
  // `dj`: its plan, the mood, the pace and the queue.
  // `skip_pending`: Mix next was pressed and Auto has not begun the mix yet.
  let auto=!!track_length(saved_dj), planned_seed, skip_pending=false;
  let dj={mode:Object.hasOwn(dj_modes,saved_mode)?saved_mode:'All-Nighter',interval:saved_pace||90};
  const plan=()=>auto?dj:null;
  const ai=ai_view(panel);
  // `remote`: in a jam, the AI of someone else is at the panel.
  let remote=false, mine=true;

  function change(action) {
    const opening=action.enabled || !!action.mode;

    if (action.skip) {
      skip_pending=true;
      send({dj_skip:true});

    } else {
      if ('enabled' in action) {
        auto=action.enabled;
      }

      mine=true;
      skip_pending=false;

      if (opening) {
        // Auto sits down, or changes its mood.
        // move the panel to the mood's version of the style *before* planning.
        // a new mood may need a different base, and the queue must start from the sound we play.
        const mode=action.mode||dj.mode, original=panel.settings;
        const config=dj_preset(original,original.base,mode);
        const restart=!!action.mode || config.base!==original.base || config.dj_mode!==original.dj_mode;

        if (config.base!==original.base) {
          const taste=panel.taste(config.base);

          if (taste) {
            config.taste=taste;
          }
        }

        const moved=panel.move(config,restart);
        const previous=dj.base===config.base && planned_seed===config.seed?dj:{};
        dj=plan_set(moved.change?.config||panel.resolved(),previous,{interval:dj.interval,mode,sung:panel.hooks,taste:panel.tastes});
        send({dj,...moved});

      } else {
        if (auto) {
          dj=plan_set(panel.resolved(),dj,action);
        }

        send({dj:plan()});
      }

      // Auto's pace is the panel's track length while Auto is at it.
      if (auto) {
        panel.set_length(dj.interval);
      }

      try {
        localStorage.setItem(storage+'-dj',JSON.stringify(auto?dj.interval:0));
        localStorage.setItem(storage+'-pace',JSON.stringify(dj.interval));
        localStorage.setItem(storage+'-dj-mode',JSON.stringify(dj.mode));
      } catch {}
    }

    if (opening) {
      refresh();

    } else {
      update();
    }
  }

  // a person touched the panel, so it is theirs.
  function take_over() {
    if (auto) {
      change({enabled:false});
    }

    if (ai.on) {
      ai.leave();
      update();
    }

    if (remote) {
      remote=false;
      send({ai:null});
      update();
    }
  }

  // in a jam, someone else seated a mode or took the panel back. the engine has its command, and here the page follows.
  function follow(m) {
    if ('dj' in m) {
      auto=!!m.dj;
      mine=false;

      if (auto) {
        ai.drop();
        remote=false;
        dj={...dj,...m.dj};
      }
    }

    if ('ai' in m) {
      ai.drop();
      remote=!!m.ai;

      if (remote) {
        auto=false;
      }
    }

    skip_pending=false;
  }

  // a command on its way to the engine. a change of track or a hold overrides a mix that was asked for and has not begun.
  function sent(m) {
    if (m.change?.restart || 'hold' in m) {
      skip_pending=false;
    }
  }

  // a beat report from the engine. `moved`: Auto changed track, and the report carries its plan from there.
  function heard(data,moved) {
    if (data.dj?.mixing || data.restored) {
      skip_pending=false;
    }

    if (moved && auto && data.dj) {
      dj=data.dj;
    }

    ai.heard(data);
  }

  function stopped() { skip_pending=false;ai.stopped(); }

  // a vote. Auto writes the tracks to come beside the engine, so it is told. in a jam that is up to whoever started it.
  function tasted() {
    if (!auto || !mine) {
      return;
    }

    dj={...(last?.dj?.base===dj.base?last.dj:dj),taste:panel.tastes};

    if (session) {
      send({dj});
    }
  }

  for(const [mode,{description}] of Object.entries(dj_modes)) {
    const button=document.createElement('button');
    button.dataset.dj_mode=mode;
    button.innerHTML='<i>'+icon(symbols[mode])+'</i>'+mode;
    button.title=description;

    button.onclick=()=>{
      if (button.getAttribute('aria-pressed')!=='true') {
        change({mode});
      }
    };

    styles.append(button);
  }

  toggle.onclick=()=>{
    if (!auto) {
      take_over();
      change({enabled:true});
    }
  };

  $('ai_dj').onclick=()=>{
    if (ai.on) {
      return;
    }

    take_over();
    ai.enter();
    refresh();
  };

  manual.onclick=()=>take_over();
  pace.onchange=()=>change({interval:Number(pace.value)});
  next.onchange=()=>change({next:next.value});
  shuffle.onclick=()=>change({shuffle:true});
  skip.onclick=()=>change({skip:true});

  // the audio clock owns the queue. keep the controls stable between beats, including while someone has the native style picker open.
  let previous_base, previous_mode, previous_queue=[], operated;

  function show(state) {
    const {enabled,mode,interval,beats_left,bpm,hold,mixing,playing,busy,base}=state;
    const seated=enabled?'Auto':ai.on||remote?'AI':'';
    press(toggle,enabled);
    press($('ai_dj'),ai.on||remote);
    press(manual,!seated);
    // the strip is laid out for the mode it shows.
    strip.dataset.mode=seated?seated.toLowerCase():'manual';
    manual.title=seated?'Take over the control panel and stay with this style':'You operate the control panel';
    toggle.disabled=manual.disabled=$('ai_dj').disabled=busy;

    if (operated!==seated) {
      operated=seated;
      $('operator').textContent=seated?seated+' is at the controls. Touch any control to take over.':'You are at the controls.';
      $('control_panel').classList.toggle('auto',!!seated);
    }

    styles.hidden=about.hidden=pace.hidden=queue.hidden=$('dj_actions').hidden=!enabled;

    for(const button of styles.querySelectorAll('button')) {
      press(button,button.dataset.dj_mode===mode);
      button.disabled=!enabled||busy||mixing;
    }

    pace.disabled=next.disabled=shuffle.disabled=!enabled||busy||mixing;
    skip.disabled=!enabled||busy||mixing||!playing||hold;

    if (!enabled) {
      return;
    }

    if (Number(pace.value)!==interval) {
      pace.value=interval;
    }

    if (previous_base!==base || previous_mode!==mode) {
      next.replaceChildren(...dj_names(mode).filter(name=>name!==base).map(name=>new Option(name,name)));

      if (previous_mode!==mode) {
        about.textContent=dj_modes[mode].about;
      }

      previous_base=base;
      previous_mode=mode;
    }

    if (next.value!==state.queue[0]) {
      next.value=state.queue[0];
    }

    state.queue.forEach((name,i)=>{
      if (name===previous_queue[i]) {
        return;
      }

      icons[i].innerHTML=style_icon(name);

      if (i) {
        icons[i].nextElementSibling.textContent=name;
      }

      previous_queue[i]=name;
    });

    const countdown=clock(Math.max(0,Math.ceil(beats_left*60/bpm)));
    time.textContent=hold?'On hold':mixing?'Mixing · '+countdown:countdown;
  }

  // once a beat. `current` is what is sounding, or the panel when stopped.
  function draw(current) {
    const settings=panel.settings, {pending,holding}=panel.cues;
    ai.draw(current);

    if (!auto) {
      return show({enabled:false,busy:busy||pending});
    }

    if (!dj.queue || dj.base!==settings.base) {
      dj=plan_set(panel.resolved(),{},{mode:dj.mode,interval:dj.interval,taste:panel.tastes});
    }

    planned_seed=settings.seed;
    const live=session && last?.dj;
    const synced=live && live.mode===dj.mode && live.base===dj.base && live.interval===dj.interval;

    show({
      ...dj,
      enabled:auto,
      bpm:current.bpm,
      playing:!!session,
      hold:holding,
      busy:busy||pending,
      mixing:skip_pending || synced && (live.mixing || !!last.stage?.mixin),
      beats_left:skip_pending?16:synced?live.beats_left:4*set_bars(settings.bpm,dj.interval)
    });
  }

  // the tracks a timed export goes through, for the names of their singers.
  function songs(config,set,seconds) {
    const list=[config];

    while((seconds-=set_bars(config.bpm,set.interval)*240/config.bpm)>0) {
      config=vocal_key(next_track(config,set));
      set=plan_set(config,set);
      list.push(config);
    }

    return list;
  }

  // the song Auto will play next, if all the voices are here by then.
  const coming=set=>vocal_key(next_track(panel.resolved(),set));

  // `auto`: a mode operates the panel, Auto or the AI. opening: what the engine is started with for the mode, beside the panel's own commands.
  const view={get auto() { return auto || ai.on || remote; },plan,opening:()=>({dj:plan(),...ai.opening()}),take_over,follow,sent,heard,stopped,tasted,draw,songs,coming};
  panel.seat(view);

  // older sessions could have a custom mix or an instrumental opening, even with a named style active. normalize both before the first Play.
  if (auto) {
    panel.move(dj_preset(panel.settings,panel.settings.base,dj.mode),false);
    panel.set_length(dj.interval);
  }

  return view;
}
