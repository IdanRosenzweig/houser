'use strict';

// the control panel as the page shows it: the styles, the mixer, the drum grid, Remix, the sound sliders, the drops, the cues, the vocals and the Settings dialog, with the parameters they set.
// it is the page's half of the panel the score and engine are (score.js): a control here changes a parameter and sends the engine the command that does the same to the music.
//
// the panel does not know which mode is operating it.
// a mode is seated at it (mode_view.js) and is told one thing, that a person touched a control; it can do one thing to the panel, move it: move() to new parameters and set_length() to a new track length.
//
// from the player (player.js) the panel uses the audio session, the last beat report, send() and the two redraws, update() and refresh().
function control_panel() {
  const macros={energy:'Energy', swing:'Swing',tone:'Tone', pump:'Pump',space:'Reverb',echo:'Delay',width:'Width',filter:'Filter'};

  const titles={
    energy:'Density, articulation and arrangement intensity',
    swing:'Delay alternate sixteenths by up to 40 ms',
    tone:'Transient brightness and acid filter cutoff',
    pump:'Duck the pitched instruments under each kick',
    space:'Stereo room size and level',
    echo:'Dotted eighth-note echoes',
    width:'Stereo spread. Move fully left to check the mix in mono',
    filter:'Low-pass to the left, high-pass to the right. Double-click to bypass'
  };

  function recover(object) {
    if (!object || !Object.hasOwn(presets,object.base)) {
      return null;
    }

    const config=dj_preset({seed:null},object.base,object.dj_mode);
    const delivery=config.delivery, taste=taste_check(object.taste);

    if (taste) {
      config.taste=taste;
    }

    const valid=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;

    if (valid(object.seed,0,4294967295)) {
      config.seed=object.seed;
    }

    if (object.mode==='Custom') {
      config.mode='Custom';

      for(const [id,values] of Object.entries({...choices,...drop_choices})) {
        if (values.includes(object[id])) {
          config[id]=object[id];
        }
      }

      for(const [id,max] of Object.entries({bpm:145,tonic:11,swing:40,energy:100,tone:100,space:100,pump:100,echo:100,width:100,drop_power:100})) {
        if (valid(object[id],id==='bpm'?100:0,max)) {
          config[id]=object[id];
        }
      }
    }

    // the singer's arrangement, with anything that is not a setting left out.
    const voice=voice_controls(object), plain=voice_controls();

    for(const key in voice) {
      if (JSON.stringify(voice[key])!==JSON.stringify(plain[key])) {
        (config.voice??={})[key]=voice[key];
      }
    }

    // Manual vocal choices can accompany any style, including a named one.
    if (object.voice_edited || object.mode==='Custom' || object.vocal!=='Studio' || object.session_id) {
      if (['Sparse','Hook','Chops'].includes(object.delivery)) {
        config.delivery=object.delivery;
      }

      if (['Clear','Air','Low'].includes(object.timbre)) {
        config.timbre=object.timbre;
      }

      if (valid_line(object.hook)) {
        config.hook=object.hook;
      }

      if (object.session_id && studio_sets(config).some(set=>set.id===object.session_id)) {
        config.session_id=object.session_id;
      }

      // earlier presets saved Synth even when the singer had never been edited. preserve chosen lines, and keep a cleared microphone take silent on reload.
      if (object.vocal==='Synth' && (config.hook || Object.hasOwn(object,'session_id'))) {
        config.vocal='Synth';
      }

      if (object.vocal==='Off' || object.vocal==='Take') {
        config.vocal='Off';
        const synth=object.saved_vocal==='Synth' || (!object.saved_vocal && config.hook);
        config.saved_vocal=object.vocal==='Off' && synth?'Synth':'Studio';
      }

      if (object.voice_edited || config.vocal!=='Studio' || config.session_id || config.delivery!==delivery) {
        config.voice_edited=true;
      }
    }

    if (object.mode==='Custom') {
      const counts=make_score(config).counts();

      for(const [id,n] of Object.entries(counts)) {
        if (valid(object.variants?.[id],0,n-1)) {
          config.variants[id]=object.variants[id];
        }
      }

      for(const id of channels) {
        if (valid(object.mix?.[id],0,100)) {
          config.mix[id]=object.mix[id];
        }
      }

      if (Array.isArray(object.grid)&&object.grid.length===4&&object.grid.every(row=>row===null||Array.isArray(row)&&row.length===16&&row.every(n=>valid(n,0,3)))) {
        config.grid=object.grid;
      }
    }

    return config;
  }

  // the parameters: one config, as presets.js describes it. `custom` is the last sound a person made by hand, kept apart from the named styles.
  let settings=recover(read_setting(storage))||recover(read_setting('houser-v1'))||configuration();
  let custom=recover(read_setting(storage+'-custom'))||recover(read_setting('houser-v1-custom'));

  if (settings.mode==='Custom') {
    custom=with_vocals(clone(settings));
  }

  let filter=0, muted_parts=0, solos=0, preview_seed=null;
  // how long a track is meant to run, in seconds as Auto's paces are, or 0 when there is no plan.
  // a track that will be left early brings its first drop forward so the drop is not cut short.
  // the hooks heard here lately, the latest first.
  // it outlives a reload, so a new song starts with one you have not just heard.
  const ids=new Set(studio_sets(settings).map(set=>set.id));
  let hooks=[read_setting(storage+'-hooks')].flat().filter(id=>ids.has(id)).slice(0,40);
  // the grooves you liked and disliked, the latest first (taste.js).
  let votes=taste_votes(read_setting(storage+'-votes'));
  let length=track_length(read_setting(storage+'-length'));
  // commands sent that have not landed yet.
  // the engine acts on the bar line and reports back; `revision` numbers the changes so a report can be matched to the one it answers.
  let revision=0, pending=false, holding=false, queued=false, jump='';

  // the mode at the panel. Manual needs nobody seated.
  let operator={auto:false,take_over() {}};
  function seat(mode) { operator=mode; }
  // call at the point an edit is applied: a person who touches the panel takes it over.
  // refreshing the controls after a mode moved them, auditioning a draft and adjusting monitor volume are independent.
  const touch=()=>operator.take_over();

  const mask=()=>solos || (511 ^ muted_parts);

  // the seed of the song: the one typed in Settings, else the one playing, else the one the next Play will use.
  // `draw` picks that one now, so a stopped page can already show its hook and its score.
  function seed(draw) {
    if (draw && !session && settings.seed===null) {
      preview_seed??=new_seed();
    }

    return settings.seed??session?.seed??preview_seed;
  }

  // a seed for another song, with a hook not sung here lately.
  // it is written with the taste of the votes so far, and keeps it. from: the track it will be mixed into, whose key its hook should fit.
  function new_seed(from) {
    const taste=taste_for(votes,settings.base);

    if (taste) {
      settings.taste=taste;

    } else {
      delete settings.taste;
    }

    return fresh_seed({...settings,seed:0},hooks,random_seed(),from,voices_here());
  }

  // the voices the engine holds, while some are still on their way.
  const voices_here=()=>session?loading.ready(session.voices):null;

  // a style chosen by hand is another song, unless Settings locks the seed.
  function new_song(from) {
    if (settings.seed!==null) {
      return;
    }

    preview_seed=new_seed(from);

    if (session) {
      session.seed=preview_seed;
    }
  }

  function sang(config) {
    if (config.vocal!=='Studio') {
      return;
    }

    const {id}=studio_set(config);

    if (hooks[0]===id) {
      return;
    }

    hooks=[id,...hooks.filter(old=>old!==id)].slice(0,40);
    try { localStorage.setItem(storage+'-hooks',JSON.stringify(hooks)); } catch {}
  }

  // the parameters as the engine takes them, seed and vocals settled.
  function resolved() {
    const drawn=seed()??new_seed();
    return vocals.resolve({...clone(settings),manual_seed:settings.seed!==null,seed:drawn});
  }

  function save() {
    if (settings.mode==='Custom') {
      custom=with_vocals(clone(settings));
    }

    try {
      localStorage.setItem(storage,JSON.stringify({...settings,volume}));

      if (custom) {
        localStorage.setItem(storage+'-custom',JSON.stringify(custom));
      }
    } catch {}
  }

  // -- commands ------------------------------------------------------------
  // a seed that is no longer typed in Settings gives way to a new one.
  function settle_seed() {
    if (settings.seed===null && session.manual_seed) {
      session.seed=new_seed();
      session.manual_seed=false;
    }
  }

  // a change of the panel's parameters, to land on the next bar. mix: bring a new style in under the one that is playing, as long as the track length says.
  function prepare_change(restart,mix=false) {
    pending=pending||restart;

    if (pending) {
      holding=queued=false;
      jump='';
    }

    settle_seed();
    const config=resolved();
    session.seed=config.seed;
    session.manual_seed=config.manual_seed;
    sang(config);
    const bars=track_bars(config);
    return {config,restart:pending,id:++revision,...(restart && mix?{mix:true,...(bars && {track_bars:bars})}:null)};
  }

  function configure(restart,mix=false) {
    touch();

    if (session) {
      settle_seed();

      if (voice_here(resolved())) {
        fetching=null;
        send({change:prepare_change(restart,mix)});

      } else {
        change_later(restart,mix);
      }
    }

    save();
    refresh();
  }

  // the voice of this change is still on its way. the music plays on as it is, and the change is made when the voice is here.
  // if it does not come, the engine lets one that is here sing.
  let fetching=null;

  function change_later(restart,mix) {
    const mine=fetching={restart:restart || !!fetching?.restart,mix:restart?mix:!!fetching?.mix};

    fetch_voice(resolved()).then(()=>{
      if (session && fetching===mine) {
        fetching=null;
        send({change:prepare_change(mine.restart,mine.mix)});
        save();
        refresh();
      }
    });
  }

  function live(values) {
    touch();
    Object.assign(settings,values,{mode:'Custom'});
    send({live:clone(values)});
    save();
    draw_styles();
    update();
  }

  function draw_styles() {
    for(const button of document.querySelectorAll('[data-mode]')) {
      press(button,button.dataset.mode===settings.mode);
      button.disabled=busy;
    }
  }

  // a mode moves the panel.
  // the parameters become `config`, the mutes, solos and filter are cleared, and the commands that do the same to the music come back for the mode to send along with its own.
  function move(config,restart) {
    settings=config;
    fetching=null;
    filter=muted_parts=solos=0;
    const change=session?prepare_change(restart):undefined;
    save();
    return {mask:mask(),filter,vocal_cue:false,change};
  }

  // a beat report from the engine: which of the commands have landed.
  // true when the report carries parameters a mode set beside the engine, which are now the panel's.
  function heard(data) {
    if (queued && !data.move && data.groove>(last?.groove||1)) {
      queued=false;
    }

    if (data.revision===revision) {
      pending=false;
    }

    // a build-up starts with four bars of breakdown.
    if (jump===data.section || jump==='Build' && data.section==='Break' && data.bar===1) {
      jump='';
    }

    if (!data.restored || data.revision!==revision) {
      return false;
    }

    const {manual_seed,seed,...config}=data.restored;
    fetching=null;
    session.seed=seed;
    session.manual_seed=manual_seed;
    session.config=data.restored;
    sang(data.restored);
    holding=queued=false;
    jump='';
    settings={...config,seed:manual_seed?seed:null};
    save();
    return true;
  }

  // the track length as the engine takes it, in bars. a mode at the panel sends its own beside the engine.
  const track_bars=config=>length && !operator.auto?set_bars(config.bpm,length):undefined;

  function set_length(seconds) {
    length=track_length(seconds);
    try { localStorage.setItem(storage+'-length',JSON.stringify(length)); } catch {}
    $('track_length').value=length;
  }

  $('track_length').onchange=()=>{touch();set_length(Number($('track_length').value));};
  $('track_length').value=length;

  // play: the commands that put a new engine where the panel is.
  function opening(config) {
    preview_seed=null;
    sang(config);
    const bars=track_bars(config);
    return {mask:mask(),filter,...(bars && {track_bars:bars})};
  }

  // the panel is shared (jam.js). claim: a number for the next change, whoever made it. follow: take on what was agreed, with `m` the commands of others that led there, for the cues.
  // true when a control has moved.
  function claim() { return ++revision; }

  function follow(state,m) {
    const {manual_seed,seed,...config}=state.config, before=JSON.stringify([settings,filter,muted_parts,solos]);
    session.seed=seed;
    session.manual_seed=!!manual_seed;
    settings=clone({...config,seed:manual_seed?seed:null});
    filter=state.filter;
    [muted_parts,solos]=state.parts;
    revision=state.revision;

    if (m.change?.restart) {
      pending=true;
    }

    if (m.change?.restart || m.move || m.jump || m.back || m.hard_next) {
      holding=queued=false,jump='';
    }

    if ('hold' in m) {
      holding=m.hold;

      if (holding) {
        queued=false,jump='';
      }
    }

    if (m.move) {
      queued=true;
    }

    if (m.jump) {
      jump=m.jump;
    }

    sang(state.config);
    return JSON.stringify([settings,filter,muted_parts,solos])!==before;
  }

  function stopped() { revision=0;pending=holding=queued=false;jump='';fetching=null; }

  // -- styles --------------------------------------------------------------
  // how a style chosen by hand arrives: on the next bar, or mixed in under the one that is playing. mix is the change Auto makes, here for a person.
  let arrive=read_setting(storage+'-arrive')==='Mix'?'Mix':'Cut';

  function draw_arrive() {
    press($('arrive_cut'),arrive==='Cut');
    press($('arrive_mix'),arrive==='Mix');
  }

  for(const kind of ['Cut','Mix']) $('arrive_'+kind.toLowerCase()).onclick=()=>{
    arrive=kind;
    try { localStorage.setItem(storage+'-arrive',JSON.stringify(kind)); } catch {}
    draw_arrive();
  };

  draw_arrive();
  // the track a style chosen now would be mixed into.
  const underneath=()=>session && arrive==='Mix'?vocal_key(resolved()):undefined;

  // every style is on the panel, the ones Auto visits in its sets included.
  for(const name of Object.keys(presets)) {
    const btn=document.createElement('button');
    btn.innerHTML='<i>'+icon(name.includes('Beach')?'Beach':name.includes('Party')?'Party':presets[name].profile)+'</i>'+name;
    btn.dataset.mode=name;

    btn.onclick=()=>{
      if (name===settings.mode && !operator.auto && !settings.dj_mode) {
        return;
      }

      const from=underneath();
      settings=with_vocals(configuration(name),settings);
      new_song(from);
      configure(true,arrive==='Mix');
    };

    $('modes').append(btn);
  }

  $('custom').onclick=()=>{
    if (!custom || settings.mode==='Custom') {
      show_settings();
      return;
    }

    const from=underneath();
    settings=with_vocals(clone(custom),settings);
    new_song(from);
    configure(true,arrive==='Mix');
  };

  const defaults=()=>dj_preset(settings,settings.base,settings.dj_mode);

  // -- mixer and sound -----------------------------------------------------
  const strips=channels.map((id,i)=>{
    const strip=document.createElement('div');
    strip.className='strip';
    strip.style.setProperty('--color','var(--channel-'+i+')');
    const name=cap(id);
    strip.innerHTML='<label class="strip-label" for="'+id+'">'+name+'</label><output id="'+id+'_value" for="'+id+'"></output>'+'<div class="fader"><div class="meter"></div><input aria-orientation="vertical" id="'+id+'" type="range"></div>'+'<div class="switches"><button title="Mute '+name+'" aria-label="Mute '+name+'">M</button>'+'<button title="Solo '+name+'" aria-label="Solo '+name+'">S</button></div>';
    $('mixer').append(strip);
    const [mute,solo]=strip.querySelectorAll('button');
    mute.onclick=()=>{touch();muted_parts^=1<<i;solos&=~(1<<i);sync_switches();};
    solo.onclick=()=>{touch();solos^=1<<i;muted_parts&=~(1<<i);sync_switches();};

    const change=value=>{
      draw_fader(id,value);
      live({mix:{...settings.mix,[id]:value}});
    };

    $(id).oninput=e=>change(e.target.valueAsNumber);
    $(id).ondblclick=()=>change(defaults().mix[id]);
    return {strip,mute,solo,meter:strip.querySelector('.meter')};
  });

  // a part at 0 is one the style does without. it says so, and its fader brings it in.
  function draw_fader(id,value) {
    draw_slider(id,value);

    if (!value) {
      $(id+'_value').textContent='Off';
    }

    $(id).setAttribute('aria-valuetext',value?String(value):'Off');
    strips[channels.indexOf(id)].strip.classList.toggle('unused',!value);
  }

  function sync_switches() {
    const active=mask();

    strips.forEach(({strip,mute,solo},i)=>{
      press(mute,!!(muted_parts&(1<<i)));
      press(solo,!!(solos&(1<<i)));
      strip.classList.toggle('inactive',!(active&(1<<i)));
    });

    send({mask:active,parts:[muted_parts,solos]});

    if (deck_view==='composition') {
      chart.set_mix(active,settings.mix);
    }
  }

  for(const [id,label] of Object.entries(macros)) {
    const row=document.createElement('div');
    row.className='param';
    row.title=titles[id];
    row.innerHTML='<label for="'+id+'">'+label+'</label><input type="range" id="'+id+'" min="'+(id==='filter'?-100:0)+'" max="'+(id==='swing'?40:100)+'"><output id="'+id+'_value" for="'+id+'"></output>';
    $('macros').append(row);

    const change=value=>{
      if (id==='filter') {
        touch();
        filter=Math.abs(value)<3?0:value;
        send({filter});

      } else {
        live({[id]:value});
      }

      draw_slider(id,id==='filter'?filter:value,id==='swing'?' ms':'%');
    };

    $(id).oninput=e=>change(e.target.valueAsNumber);
    $(id).ondblclick=()=>change(id==='filter'?0:defaults()[id]);
  }

  $('reset_sound').onclick=()=>{
    const values={}, preset=defaults();

    for(const id of Object.keys(macros)) {
      if (id!=='filter') {
        values[id]=preset[id];
      }
    }

    filter=0;
    send({filter});
    live(values);
    sync_sliders();
  };

  function sync_sliders() {
    for(const id of channels) draw_fader(id,settings.mix[id]);
    for(const id of Object.keys(macros)) draw_slider(id,id==='filter'?filter:settings[id],id==='swing'?' ms':'%');
  }

  // -- drums and Remix -----------------------------------------------------
  const cells=[], ticks=[];
  $('grid').append(document.createElement('span'));

  for(let i=0;i<16;i++) {
    const el=document.createElement('b');
    el.textContent=i%4===0?String(1+i/4):['','e','&','a'][i%4];
    $('grid').append(el);
    ticks.push(el);
  }

  for(let row=0;row<4;row++) {
    const label=document.createElement('span');
    label.textContent=cap(channels[row]);
    $('grid').append(label);

    for(let i=0;i<16;i++) {
      const step=document.createElement('button');

      step.onclick=()=>{
        // only the row drawn in is fixed. the others stay the track's own.
        const grid=clone(settings.grid || [null,null,null,null]);
        grid[row]=[...playing().rows[row]];
        grid[row][i]=(grid[row][i]+1)%4;
        live({grid});
        draw_pattern();
      };

      $('grid').append(step);
      cells.push(step);
    }
  }

  // the beat of the track that plays, or of the one the next Play will start.
  function playing() {
    const drawn=seed(true);
    return played_beat({...settings,seed:drawn});
  }

  function draw_pattern() {
    const grid=playing().rows;

    cells.forEach((el,i)=>{
      const v=grid[i>>4][i%16];
      el.dataset.value=v;
      el.title=cap(channels[i>>4])+' '+(i%16+1)+' · '+['rest','light','hit','accent'][v];
      el.setAttribute('aria-label',el.title);
    });
  }

  $('clear_grid').onclick=()=>{live({grid:Array.from({length:4},()=>Array(16).fill(0))});draw_pattern();};
  $('reset_grid').onclick=()=>{live({grid:null});draw_pattern();};

  function change_parts(variants) {
    settings.variants=variants;
    settings.mode='Custom';
    configure(false);
  }

  const variation_rows=[];

  for(const [id,label] of Object.entries({bass:'Bass line',chords:'Chord rhythm',lead:'Lead melody'})) {
    const row=document.createElement('div');
    row.className='variation';
    row.style.setProperty('--color','var(--channel-'+channels.indexOf(id)+')');
    row.innerHTML='<span class="strip-label">'+label+'</span>'+'<button aria-label="Previous '+label.toLowerCase()+'">'+icon('left')+'</button>'+'<output aria-live="polite"></output>'+'<button aria-label="Next '+label.toLowerCase()+'">'+icon('right')+'</button>';
    const [prev,next]=row.querySelectorAll('button');

    function cycle(by) {
      const n=make_score(settings).counts()[id];
      change_parts({...settings.variants,[id]:(settings.variants[id]+by+n)%n});
    }

    prev.onclick=()=>cycle(-1);
    next.onclick=()=>cycle(1);
    variation_rows.push({id,prev,next,output:row.querySelector('output')});
    $('variations').append(row);
  }

  function draw_variations() {
    const counts=make_score(settings).counts();

    for(const {id,prev,next,output} of variation_rows) {
      prev.disabled=next.disabled=busy;
      const n=settings.variants[id];
      output.value=n?'Take '+(n+1)+' / '+counts[id]:'Original';
    }
  }

  $('reset_parts').onclick=()=>change_parts({bass:0,chords:0,lead:0});

  $('reset_mix').onclick=()=>{
    muted_parts=solos=0;
    sync_switches();
    live({mix:defaults().mix});
    sync_sliders();
  };

  // -- drops ---------------------------------------------------------------
  // parameters like the rest, heard from the next note. what the score plans with them comes back in each beat report.
  for(const name of drop_choices.drop_style) {
    const button=document.createElement('button');
    button.textContent=name;
    button.dataset.drop=name;
    button.title=drop_styles[name];
    button.onclick=()=>{live({drop_style:name});draw_drops();};
    $('drop_styles').append(button);
  }

  const drop_selects=['drop_every','drop_bars','drop_build'];
  for(const id of drop_selects) $(id).onchange=()=>{live({[id]:$(id).value});draw_drops();};
  const strength=value=>{live({drop_power:value});draw_slider('drop_power',value);};
  $('drop_power').oninput=e=>strength(e.target.valueAsNumber);
  $('drop_power').ondblclick=()=>strength(defaults().drop_power);

  $('reset_drops').onclick=()=>{
    const preset=defaults();
    live(Object.fromEntries(['drop_power',...Object.keys(drop_choices)].map(id=>[id,preset[id]])));
    draw_drops();
  };

  function cue_drop(name) {
    touch();
    holding=queued=false;
    jump=name;
    send({jump});
    update();
  }

  $('build_now').onclick=()=>cue_drop('Build');
  $('drop_now').onclick=()=>cue_drop('Drop');

  function draw_drops() {
    for(const button of $('drop_styles').children) press(button,button.dataset.drop===settings.drop_style);
    $('drop_about').textContent=drop_styles[settings.drop_style];
    for(const id of drop_selects) $(id).value=settings[id];
    draw_slider('drop_power',settings.drop_power);
  }

  function draw_drop_status() {
    const drop=session && !pending ? last?.stage?.drop : null, on=last?.section==='Drop';
    // Auto moves on when the track's time is up, before a drop planned later.
    const leaving=operator.auto && drop?.in*4>last?.dj?.beats_left;
    const bars=n=>n+(n===1?' bar':' bars');
    $('drop_status').textContent=!session?'':jump==='Drop'?'Drop on the next bar':jump==='Build'?'Build-up from the next bar':!drop||leaving?(holding?'Held, no drop coming':leaving?'No more drops before the next track':pending?'':'No drops planned'):on?drop.style+' drop · bar '+Math.min(drop.bar,drop.bars)+' of '+drop.bars:'Next: '+drop.style+' in '+bars(drop.in);
    for(const button of $('drop_styles').children) button.classList.toggle('playing',on && button.dataset.drop===drop?.style);
  }

  // -- cues ----------------------------------------------------------------
  $('hold').onclick=()=>{holding=!holding;queued=false;jump='';send({hold:holding});update();};
  $('next').onclick=()=>{touch();holding=false;queued=true;jump='';send({move:true});update();};
  $('back').onclick=()=>{touch();holding=queued=false;jump='';send({back:true,id:++revision});update();};
  // like and Dislike.
  // a vote is about what you hear, so it takes nobody off the panel and leaves the playing groove alone: the next groove and the next track are written with it.
  // pressing the same button again takes the vote back.
  const usual=new Map();

  function judged() {
    if (!session || !last?.loop_idea?.song || last.revision!==revision) {
      return null;
    }

    const config=resolved();
    return {config,idea:last.loop_idea,key:taste_key(config,last.loop_idea)};
  }

  function vote(up) {
    const now=judged();

    if (!now) {
      return;
    }

    const before=votes.find(one=>one.key===now.key);
    votes=votes.filter(one=>one!==before);

    if (before?.up!==up) {
      const {seed:_,taste,...plain}=now.config, name=JSON.stringify(plain);

      if (usual.size>8) {
        usual.clear();
      }

      if (!usual.has(name)) {
        usual.set(name,taste_usual(now.config));
      }

      votes=[{...taste_vote(now.config,now.idea,up,usual.get(name)),at:Date.now()},...votes].slice(0,200);
    }

    keep_votes();
  }

  function keep_votes() {
    try { localStorage.setItem(storage+'-votes',JSON.stringify(votes)); } catch {}

    if (session) {
      send({taste:taste_for(votes,settings.base)||null});
    }

    operator.tasted?.();
    draw();
  }

  function draw_votes() {
    const now=judged(), own=now && votes.find(one=>one.key===now.key);

    for(const [id,up] of [['like',true],['dislike',false]]) {
      $(id).disabled=!now;
      press($(id),own?.up===up);
    }

    const liked=votes.filter(one=>one.up).length;
    $('taste_line').textContent=votes.length?'Your taste: '+liked+' liked, '+(votes.length-liked)+' disliked.':'';
    $('open_votes').hidden=!votes.length;
  }

  $('like').onclick=()=>vote(true);
  $('dislike').onclick=()=>vote(false);
  // the votes given so far, to take back: one, those of a style, or all. what was erased can be put back until the list is closed.
  let erased=null;

  function erase(gone) {
    if (!gone.length) {
      return;
    }

    erased={votes,count:gone.length};
    votes=votes.filter(one=>!gone.includes(one));
    keep_votes();
    list_votes();
  }

  const listed=()=>votes.filter(one=>!$('vote_style').value || one.base===$('vote_style').value);

  function list_votes() {
    const picked=$('vote_style').value, count=base=>votes.filter(one=>one.base===base).length;
    const bases=Object.keys(presets).filter(base=>count(base) || base===picked && erased);
    $('vote_style').replaceChildren(new Option('All styles ('+votes.length+')',''),...bases.map(base=>new Option(base+' ('+count(base)+')',base)));
    $('vote_style').value=bases.includes(picked)?picked:'';
    const shown=listed();

    $('vote_list').replaceChildren(...shown.map(one=>{
      const item=document.createElement('li'), mark=document.createElement('i'), name=document.createElement('b'), when=document.createElement('time'), drop=document.createElement('button');
      mark.innerHTML=icon(one.up?'like':'dislike');
      name.textContent=(one.up?'Liked ':'Disliked ')+one.base;

      if (one.at) {
        when.textContent=new Date(one.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});
      }

      drop.type='button';
      drop.className='slim';
      drop.textContent='Remove';
      drop.setAttribute('aria-label','Remove: '+name.textContent+(one.at?', '+when.textContent:''));
      drop.onclick=()=>{erase([one]);$('undo_erase').focus();};
      item.append(mark,name,when,drop);
      return item;
    }));

    $('erase_votes').disabled=!shown.length;
    $('erase_votes').textContent=$('vote_style').value?'Erase '+$('vote_style').value+' votes':'Erase all votes';
    $('undo_erase').hidden=!erased;
    $('vote_note').textContent=erased?'Erased '+erased.count+(erased.count===1?' vote.':' votes.'):votes.length?'':'No votes yet.';
  }

  $('open_votes').onclick=()=>{erased=null;$('vote_style').value='';list_votes();$('votes').showModal();};
  $('vote_style').onchange=list_votes;
  $('erase_votes').onclick=()=>{erase(listed());$('undo_erase').focus();};
  $('undo_erase').onclick=()=>{votes=erased.votes;erased=null;keep_votes();list_votes();};
  $('hard_next').onclick=()=>{touch();holding=queued=false;jump='';send({hard_next:true});update();};
  $('fill').onclick=()=>{touch();send({fill:true});$('fill').classList.add('active');};

  $('break').onclick=()=>{
    touch();
    holding=queued=false;
    jump=['Break','Build'].includes(last?.section)?'Drop':'Break';
    send({jump});
    update();
  };

  // -- settings ------------------------------------------------------------
  $('key').replaceChildren(...keys.map((key,i)=>new Option(key,i)));
  for(const [id,values] of Object.entries(choices)) $(id).replaceChildren(...values.map(name=>new Option(name,name)));

  // the fields are a panel of their own and take effect as they change. a number someone is still typing is left alone unless `typed` is true.
  function fields(s,typed=false) {
    for(const [id,value] of [['tempo',s.bpm],['seed',s.seed??'']]) {
      if (typed || $(id)!==document.activeElement) {
        $(id).value=value;
      }
    }

    $('key').value=s.tonic;
    for(const id of Object.keys(choices)) $(id).value=s[id];
  }

  function draw_settings() {
    fields(settings);
    for(const field of $('config').querySelectorAll('input,select')) field.disabled=busy;
    $('reset_params').disabled=busy;
    $('hint').textContent=[session?'Changes land on the next bar.':'',settings.vocal==='Studio'?'With a recorded singer, the song plays in the key the line was sung in.':''].filter(Boolean).join(' ');
    $('current_seed').textContent=settings.seed!=null?'The seed is locked: the same settings play the same track.':session?'Session seed '+session.seed:'A blank seed starts a fresh set.';
    $('use_seed').hidden=!session || settings.seed!=null;
  }

  function show_settings(focus='tempo') {
    $('setup').scrollIntoView({behavior:'smooth',block:'center'});

    if (!busy) {
      $(focus).focus({preventScroll:true});
    }
  }

  $('edit_custom').onclick=()=>show_settings();
  $('tempo_button').onclick=()=>show_settings('tempo');
  $('key_button').onclick=()=>show_settings('key');
  $('use_seed').onclick=()=>{$('seed').value=session.seed;apply_settings();};
  $('reset_params').onclick=()=>{fields(defaults(),true);apply_settings();};
  $('config').onchange=apply_settings;

  function apply_settings() {
    const values={bpm:$('tempo').valueAsNumber, tonic:Number($('key').value),seed:$('seed').value===''?null:$('seed').valueAsNumber};

    // a tempo or seed out of range is put back as it was.
    if (!Number.isInteger(values.bpm) || values.bpm<100 || values.bpm>145 || values.seed!==null && !(Number.isInteger(values.seed) && values.seed>=0 && values.seed<=4294967295)) {
      return fields(settings,true);
    }

    for(const id of Object.keys(choices)) values[id]=$(id).value;

    if (!Object.keys(values).some(k=>values[k]!==settings[k])) {
      return draw_settings();
    }

    if (values.bass_pattern!==settings.bass_pattern) {
      settings.variants.bass=0;
    }

    if (values.melody!==settings.melody) {
      settings.variants.lead=0;
    }

    Object.assign(settings,values,{mode:'Custom'});
    configure(false);
  }

  ;

  // once a beat: the meters, the step that is sounding and the cues on offer.
  function draw() {
    const active=!!session, waiting=active && (last?.revision||0)!==revision;
    ticks.forEach((el,i)=>el.classList.toggle('lit',!!last && (i>>2)===last.beat));

    strips.forEach(({meter},i)=>{
      const peak=last?.meters[i]||0;
      meter.style.setProperty('--value',Math.max(0,Math.min(100,100+45*Math.log10(peak)))+'%');
    });

    $('back').disabled=!active || !last?.can_back || waiting;
    $('hold').disabled=$('break').disabled=!active||pending;
    $('build_now').disabled=$('drop_now').disabled=!active||pending;
    $('build_now').classList.toggle('active',jump==='Build'||last?.section==='Build');
    $('drop_now').classList.toggle('active',jump==='Drop');
    draw_drop_status();
    $('next').disabled=!active||pending||queued;
    $('hard_next').disabled=!active;
    draw_votes();
    press($('hold'),holding);
    const quiet=['Break','Build'].includes(last?.section);
    $('fill').disabled=!active||pending||quiet;
    $('fill_hint').textContent=quiet?'Snare fills resume when the beat returns.':'Play a short snare roll at the end of this bar.';
    $('break_hint').textContent=quiet?'Bring the kick and bass back on the next bar.':'Cut the kick and bass on the next bar, then build to a drop.';
    $('break').querySelector('span').textContent=quiet?'Drop':'Break';
    $('break').classList.toggle('active',!!jump||quiet);
    $('fill').classList.toggle('active',Boolean(last?.fill));
    press($('cue_voice'),Boolean(last?.vocal_cue));
  }

  // every control, from the parameters: after a change of style, a mode's move, Play or Stop.
  function sync() {
    $('edit_custom').disabled=$('track_length').disabled=busy;
    draw_styles();
    draw_settings();
    sync_sliders();
    draw_drops();
    sync_switches();
    draw_pattern();
    draw_variations();
    vocals.sync();
  }

  const panel={
    get settings() { return settings; },
    get filter() { return filter; },
    get hooks() { return hooks; },
    get fetching() { return !!fetching; },
    voices_here,

    // the hook that sings instead when the song's own voice could not be fetched.
    sing(id) {
      settings.session_id=id;
      save();
    },

    taste:base=>taste_for(votes,base),
    get tastes() { return taste_map(votes); },
    get parts() { return [muted_parts,solos]; },
    get cues() { return {revision,pending,holding,queued,jump}; },
    mask,
    seed,
    resolved,
    save,
    touch,
    configure,
    seat,
    move,
    set_length,
    track_bars,
    heard,
    opening,
    stopped,
    claim,
    follow,
    draw,
    sync
  };

  const vocals=panel.vocals=vocal_editor(panel);
  return panel;
}
