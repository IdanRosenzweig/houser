'use strict';

// The control panel as the page shows it: the styles, the mixer, the drum
// grid, Remix, the sound sliders, the drops, the cues, the vocals and the Settings
// dialog, with the parameters they set. It is the page's half of the panel
// the score and engine are (score.js): a control here changes a parameter
// and sends the engine the command that does the same to the music.
//
// The panel does not know which mode is operating it. A mode is seated at it
// (mode-view.js) and is told one thing, that a person touched a control; it
// can do one thing to the panel, move it: move() to new parameters and
// setLength() to a new track length.
//
// From the player (player.js) the panel uses the audio session, the last
// beat report, send() and the two redraws, update() and refresh().
function controlPanel() {
  const macros={energy:'Energy', swing:'Swing',tone:'Tone', pump:'Pump',space:'Reverb',echo:'Delay',width:'Width',filter:'Filter'};
  const titles={
    energy:'Density, articulation and arrangement intensity',
    swing:'Delay alternate sixteenths by up to 40 ms',
    tone:'Transient brightness and acid filter cutoff',
    pump:'Duck the pitched instruments under each kick',
    space:'Stereo room size and level',echo:'Dotted eighth-note echoes',
    width:'Stereo spread. Move fully left to check the mix in mono',
    filter:'Low-pass to the left, high-pass to the right. Double-click to bypass'
  };
  function recover(object) {
    if(!object || !Object.hasOwn(presets,object.base)) return null;
    const config=djPreset({seed:null},object.base,object.djMode);
    const delivery=config.delivery, taste=tasteCheck(object.taste);
    if(taste) config.taste=taste;
    const valid=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
    if(valid(object.seed,0,4294967295)) config.seed=object.seed;
    if(object.mode==='Custom') {
      config.mode='Custom';
      for(const [id,values] of Object.entries({...choices,...dropChoices})) if(values.includes(object[id])) config[id]=object[id];
      for(const [id,max] of Object.entries({bpm:145,tonic:11,swing:40,energy:100,tone:100,space:100,pump:100,echo:100,width:100,dropPower:100})) {
        if(valid(object[id],id==='bpm'?100:0,max)) config[id]=object[id];
      }
    }
    // The singer's arrangement, with anything that is not a setting left out.
    const voice=voiceControls(object), plain=voiceControls();
    for(const key in voice) if(JSON.stringify(voice[key])!==JSON.stringify(plain[key])) (config.voice??={})[key]=voice[key];
    // Manual vocal choices can accompany any style, including a named one.
    if(object.voiceEdited || object.mode==='Custom' || object.vocal!=='Studio' || object.sessionId) {
      if(['Sparse','Hook','Chops'].includes(object.delivery)) config.delivery=object.delivery;
      if(['Clear','Air','Low'].includes(object.timbre)) config.timbre=object.timbre;
      if(validLine(object.hook)) config.hook=object.hook;
      if(object.sessionId && studioSets(config).some(set=>set.id===object.sessionId)) config.sessionId=object.sessionId;
      // Earlier presets saved Synth even when the singer had never been edited.
      // Preserve chosen lines, and keep a cleared microphone take silent on reload.
      if(object.vocal==='Synth' && (config.hook || Object.hasOwn(object,'sessionId'))) config.vocal='Synth';
      if(object.vocal==='Off' || object.vocal==='Take') {
        config.vocal='Off';
        const synth=object.savedVocal==='Synth' || (!object.savedVocal && config.hook);
        config.savedVocal=object.vocal==='Off' && synth?'Synth':'Studio';
      }
      if(object.voiceEdited || config.vocal!=='Studio' || config.sessionId ||
         config.delivery!==delivery) config.voiceEdited=true;
    }
    if(object.mode==='Custom') {
      const counts=makeScore(config).counts();
      for(const [id,n] of Object.entries(counts)) {
        if(valid(object.variants?.[id],0,n-1)) config.variants[id]=object.variants[id];
      }
      for(const id of channels) if(valid(object.mix?.[id],0,100)) config.mix[id]=object.mix[id];
      if(Array.isArray(object.grid)&&object.grid.length===4&&object.grid.every(row=>row===null||
        Array.isArray(row)&&row.length===16&&row.every(n=>valid(n,0,3)))) config.grid=object.grid;
    }
    return config;
  }
  // The parameters: one config, as presets.js describes it. `custom` is the
  // last sound a person made by hand, kept apart from the named styles.
  let settings=recover(readSetting(storage))||recover(readSetting('houser-v1'))||configuration();
  let custom=recover(readSetting(storage+'-custom'))||recover(readSetting('houser-v1-custom'));
  if(settings.mode==='Custom') custom=withVocals(clone(settings));
  let filter=0, mutedParts=0, solos=0, previewSeed=null;
  // How long a track is meant to run, in seconds as Auto's paces are, or 0
  // when there is no plan. A track that will be left early brings its first
  // drop forward so the drop is not cut short.
  // The hooks heard here lately, the latest first. It outlives a reload, so a
  // new song starts with one you have not just heard.
  const ids=new Set(studioSets(settings).map(set=>set.id));
  let hooks=[readSetting(storage+'-hooks')].flat().filter(id=>ids.has(id)).slice(0,40);
  // The grooves you liked and disliked, the latest first (taste.js).
  let votes=tasteVotes(readSetting(storage+'-votes'));
  let length=trackLength(readSetting(storage+'-length'));
  // Commands sent that have not landed yet. The engine acts on the bar line
  // and reports back; `revision` numbers the changes so a report can be
  // matched to the one it answers.
  let revision=0, pending=false, holding=false, queued=false, jump='';

  // The mode at the panel. Manual needs nobody seated.
  let operator={auto:false,takeOver() {}};
  function seat(mode) { operator=mode; }
  // Call at the point an edit is applied: a person who touches the panel
  // takes it over. Refreshing the controls after a mode moved them,
  // auditioning a draft and adjusting monitor volume are independent.
  const touch=()=>operator.takeOver();

  const mask=()=>solos || (511 ^ mutedParts);
  // The seed of the song: the one typed in Settings, else the one playing,
  // else the one the next Play will use. `draw` picks that one now, so a
  // stopped page can already show its hook and its score.
  function seed(draw) {
    if(draw && !session && settings.seed===null) previewSeed??=newSeed();
    return settings.seed??session?.seed??previewSeed;
  }
  // A seed for another song, with a hook not sung here lately.
  // It is written with the taste of the votes so far, and keeps it.
  // from: the track it will be mixed into, whose key its hook should fit.
  function newSeed(from) {
    const taste=tasteFor(votes,settings.base);
    if(taste) settings.taste=taste;
    else delete settings.taste;
    return freshSeed({...settings,seed:0},hooks,randomSeed(),from);
  }
  // A style chosen by hand is another song, unless Settings locks the seed.
  function newSong(from) {
    if(settings.seed!==null) return;
    previewSeed=newSeed(from);
    if(session) session.seed=previewSeed;
  }
  function sang(config) {
    if(config.vocal!=='Studio') return;
    const {id}=studioSet(config);
    if(hooks[0]===id) return;
    hooks=[id,...hooks.filter(old=>old!==id)].slice(0,40);
    try { localStorage.setItem(storage+'-hooks',JSON.stringify(hooks)); } catch {}
  }
  // The parameters as the engine takes them, seed and vocals settled.
  function resolved() {
    const drawn=seed()??newSeed();
    return vocals.resolve({...clone(settings),manualSeed:settings.seed!==null,seed:drawn});
  }
  function save() {
    if(settings.mode==='Custom') custom=withVocals(clone(settings));
    try {
      localStorage.setItem(storage,JSON.stringify({...settings,volume}));
      if(custom) localStorage.setItem(storage+'-custom',JSON.stringify(custom));
    } catch {}
  }

  // -- Commands ------------------------------------------------------------
  // A change of the panel's parameters, to land on the next bar. mix: bring a
  // new style in under the one that is playing, as long as the track length
  // says.
  function prepareChange(restart,mix=false) {
    pending=pending||restart;
    if(pending) { holding=queued=false;jump=''; }
    if(settings.seed===null && session.manualSeed) session.seed=newSeed();
    const config=resolved();
    session.seed=config.seed;session.manualSeed=config.manualSeed;
    sang(config);
    const bars=trackBars(config);
    return {config,restart:pending,id:++revision,...(restart && mix?{mix:true,...(bars && {trackBars:bars})}:null)};
  }
  function configure(restart,mix=false) {
    touch();
    if(session) send({change:prepareChange(restart,mix)});
    save();refresh();
  }
  function live(values) {
    touch();
    Object.assign(settings,values,{mode:'Custom'});
    send({live:clone(values)});
    save();
    drawStyles();
    update();
  }
  function drawStyles() {
    for(const button of document.querySelectorAll('[data-mode]')) {
      press(button,button.dataset.mode===settings.mode);
      button.disabled=busy;
    }
  }
  // A mode moves the panel. The parameters become `config`, the mutes, solos
  // and filter are cleared, and the commands that do the same to the music
  // come back for the mode to send along with its own.
  function move(config,restart) {
    settings=config;
    filter=mutedParts=solos=0;
    const change=session?prepareChange(restart):undefined;
    save();
    return {mask:mask(),filter,vocalCue:false,change};
  }
  // A beat report from the engine: which of the commands have landed. True
  // when the report carries parameters a mode set beside the engine, which
  // are now the panel's.
  function heard(data) {
    if(queued && !data.move && data.groove>(last?.groove||1)) queued=false;
    if(data.revision===revision) pending=false;
    // A build-up starts with four bars of breakdown.
    if(jump===data.section || jump==='Build' && data.section==='Break' && data.bar===1) jump='';
    if(!data.restored || data.revision!==revision) return false;
    const {manualSeed,seed,...config}=data.restored;
    session.seed=seed;session.manualSeed=manualSeed;
    session.config=data.restored;
    sang(data.restored);
    holding=queued=false;jump='';
    settings={...config,seed:manualSeed?seed:null};
    save();
    return true;
  }
  // The track length as the engine takes it, in bars. A mode at the panel
  // sends its own beside the engine.
  const trackBars=config=>length && !operator.auto?setBars(config.bpm,length):undefined;
  function setLength(seconds) {
    length=trackLength(seconds);
    try { localStorage.setItem(storage+'-length',JSON.stringify(length)); } catch {}
    $('trackLength').value=length;
  }
  $('trackLength').onchange=()=>{touch();setLength(Number($('trackLength').value));};
  $('trackLength').value=length;
  // Play: the commands that put a new engine where the panel is.
  function opening(config) {
    previewSeed=null;
    sang(config);
    const bars=trackBars(config);
    return {mask:mask(),filter,...(bars && {trackBars:bars})};
  }
  // The panel is shared (jam.js). claim: a number for the next change,
  // whoever made it. follow: take on what was agreed, with `m` the commands
  // of others that led there, for the cues. True when a control has moved.
  function claim() { return ++revision; }
  function follow(state,m) {
    const {manualSeed,seed,...config}=state.config, before=JSON.stringify([settings,filter,mutedParts,solos]);
    session.seed=seed;session.manualSeed=!!manualSeed;
    settings=clone({...config,seed:manualSeed?seed:null});
    filter=state.filter;[mutedParts,solos]=state.parts;revision=state.revision;
    if(m.change?.restart) pending=true;
    if(m.change?.restart || m.move || m.jump || m.back || m.hardNext) holding=queued=false,jump='';
    if('hold' in m) { holding=m.hold;if(holding) queued=false,jump=''; }
    if(m.move) queued=true;
    if(m.jump) jump=m.jump;
    sang(state.config);
    return JSON.stringify([settings,filter,mutedParts,solos])!==before;
  }
  function stopped() { revision=0;pending=holding=queued=false;jump=''; }

  // -- Styles --------------------------------------------------------------
  // How a style chosen by hand arrives: on the next bar, or mixed in under the
  // one that is playing. Mix is the change Auto makes, here for a person.
  let arrive=readSetting(storage+'-arrive')==='Mix'?'Mix':'Cut';
  function drawArrive() {
    press($('arriveCut'),arrive==='Cut');
    press($('arriveMix'),arrive==='Mix');
  }
  for(const kind of ['Cut','Mix']) $('arrive'+kind).onclick=()=>{
    arrive=kind;
    try { localStorage.setItem(storage+'-arrive',JSON.stringify(kind)); } catch {}
    drawArrive();
  };
  drawArrive();
  // The track a style chosen now would be mixed into.
  const underneath=()=>session && arrive==='Mix'?vocalKey(resolved()):undefined;
  // Every style is on the panel, the ones Auto visits in its sets included.
  for(const name of Object.keys(presets)) {
    const btn=document.createElement('button');
    btn.innerHTML='<i>'+icon(name.includes('Beach')?'Beach':name.includes('Party')?'Party':presets[name].profile)+'</i>'+name;
    btn.dataset.mode=name;
    btn.onclick=()=>{
      if(name===settings.mode && !operator.auto && !settings.djMode) return;
      const from=underneath();
      settings=withVocals(configuration(name),settings);
      newSong(from);
      configure(true,arrive==='Mix');
    };
    $('modes').append(btn);
  }
  $('custom').onclick=()=>{
    if(!custom || settings.mode==='Custom') {showSettings();return;}
    const from=underneath();
    settings=withVocals(clone(custom),settings);
    newSong(from);
    configure(true,arrive==='Mix');
  };

  const defaults=()=>djPreset(settings,settings.base,settings.djMode);

  // -- Mixer and sound -----------------------------------------------------
  const strips=channels.map((id,i)=>{
    const strip=document.createElement('div');
    strip.className='strip';
    strip.style.setProperty('--color','var(--channel-'+i+')');
    const name=cap(id);
    strip.innerHTML='<label class="strip-label" for="'+id+'">'+name+'</label><output id="'+id+'Value" for="'+id+'"></output>'+
      '<div class="fader"><div class="meter"></div><input aria-orientation="vertical" id="'+id+'" type="range"></div>'+
      '<div class="switches"><button title="Mute '+name+'" aria-label="Mute '+name+'">M</button>'+
      '<button title="Solo '+name+'" aria-label="Solo '+name+'">S</button></div>';
    $('mixer').append(strip);
    const [mute,solo]=strip.querySelectorAll('button');
    mute.onclick=()=>{touch();mutedParts^=1<<i;solos&=~(1<<i);syncSwitches();};
    solo.onclick=()=>{touch();solos^=1<<i;mutedParts&=~(1<<i);syncSwitches();};
    const change=value=>{
      drawFader(id,value);
      live({mix:{...settings.mix,[id]:value}});
    };
    $(id).oninput=e=>change(e.target.valueAsNumber);
    $(id).ondblclick=()=>change(defaults().mix[id]);
    return {strip,mute,solo,meter:strip.querySelector('.meter')};
  });
  // A part at 0 is one the style does without. It says so, and its fader
  // brings it in.
  function drawFader(id,value) {
    drawSlider(id,value);
    if(!value) $(id+'Value').textContent='Off';
    $(id).setAttribute('aria-valuetext',value?String(value):'Off');
    strips[channels.indexOf(id)].strip.classList.toggle('unused',!value);
  }
  function syncSwitches() {
    const active=mask();
    strips.forEach(({strip,mute,solo},i)=>{
      press(mute,!!(mutedParts&(1<<i)));
      press(solo,!!(solos&(1<<i)));
      strip.classList.toggle('inactive',!(active&(1<<i)));
    });
    send({mask:active,parts:[mutedParts,solos]});
    if(deckView==='composition') chart.setMix(active,settings.mix);
  }
  for(const [id,label] of Object.entries(macros)) {
    const row=document.createElement('div');
    row.className='param';
    row.title=titles[id];
    row.innerHTML='<label for="'+id+'">'+label+'</label><input type="range" id="'+id+'" min="'+(id==='filter'?-100:0)+
      '" max="'+(id==='swing'?40:100)+'"><output id="'+id+'Value" for="'+id+'"></output>';
    $('macros').append(row);
    const change=value=>{
      if(id==='filter') {touch();filter=Math.abs(value)<3?0:value;send({filter});}
      else live({[id]:value});
      drawSlider(id,id==='filter'?filter:value,id==='swing'?' ms':'%');
    };
    $(id).oninput=e=>change(e.target.valueAsNumber);
    $(id).ondblclick=()=>change(id==='filter'?0:defaults()[id]);
  }
  $('resetSound').onclick=()=>{
    const values={}, preset=defaults();
    for(const id of Object.keys(macros)) if(id!=='filter') values[id]=preset[id];
    filter=0;send({filter});
    live(values);syncSliders();
  };
  function syncSliders() {
    for(const id of channels) drawFader(id,settings.mix[id]);
    for(const id of Object.keys(macros)) drawSlider(id,id==='filter'?filter:settings[id],id==='swing'?' ms':'%');
  }

  // -- Drums and Remix -----------------------------------------------------
  const cells=[], ticks=[];
  $('grid').append(document.createElement('span'));
  for(let i=0;i<16;i++) {
    const el=document.createElement('b');
    el.textContent=i%4===0?String(1+i/4):['','e','&','a'][i%4];
    $('grid').append(el);ticks.push(el);
  }
  for(let row=0;row<4;row++) {
    const label=document.createElement('span');
    label.textContent=cap(channels[row]);
    $('grid').append(label);
    for(let i=0;i<16;i++) {
      const step=document.createElement('button');
      step.onclick=()=>{
        // Only the row drawn in is fixed. The others stay the track's own.
        const grid=clone(settings.grid || [null,null,null,null]);
        grid[row]=[...playing().rows[row]];
        grid[row][i]=(grid[row][i]+1)%4;
        live({grid});drawPattern();
      };
      $('grid').append(step);
      cells.push(step);
    }
  }
  // The beat of the track that plays, or of the one the next Play will start.
  function playing() {
    const drawn=seed(true);
    return playedBeat({...settings,seed:drawn});
  }
  function drawPattern() {
    const grid=playing().rows;
    cells.forEach((el,i)=>{
      const v=grid[i>>4][i%16];
      el.dataset.value=v;
      el.title=cap(channels[i>>4])+' '+(i%16+1)+' · '+['rest','light','hit','accent'][v];
      el.setAttribute('aria-label',el.title);
    });
  }
  $('clearGrid').onclick=()=>{live({grid:Array.from({length:4},()=>Array(16).fill(0))});drawPattern();};
  $('resetGrid').onclick=()=>{live({grid:null});drawPattern();};
  function changeParts(variants) {
    settings.variants=variants;
    settings.mode='Custom';
    configure(false);
  }
  const variationRows=[];
  for(const [id,label] of Object.entries({bass:'Bass line',chords:'Chord rhythm',lead:'Lead melody'})) {
    const row=document.createElement('div');
    row.className='variation';
    row.style.setProperty('--color','var(--channel-'+channels.indexOf(id)+')');
    row.innerHTML='<span class="strip-label">'+label+'</span>'+
      '<button aria-label="Previous '+label.toLowerCase()+'">'+icon('left')+'</button>'+
      '<output aria-live="polite"></output>'+
      '<button aria-label="Next '+label.toLowerCase()+'">'+icon('right')+'</button>';
    const [prev,next]=row.querySelectorAll('button');
    function cycle(by) {
      const n=makeScore(settings).counts()[id];
      changeParts({...settings.variants,[id]:(settings.variants[id]+by+n)%n});
    }
    prev.onclick=()=>cycle(-1);
    next.onclick=()=>cycle(1);
    variationRows.push({id,prev,next,output:row.querySelector('output')});
    $('variations').append(row);
  }
  function drawVariations() {
    const counts=makeScore(settings).counts();
    for(const {id,prev,next,output} of variationRows) {
      prev.disabled=next.disabled=busy;
      const n=settings.variants[id];
      output.value=n?'Take '+(n+1)+' / '+counts[id]:'Original';
    }
  }
  $('resetParts').onclick=()=>changeParts({bass:0,chords:0,lead:0});
  $('resetMix').onclick=()=>{
    mutedParts=solos=0;syncSwitches();
    live({mix:defaults().mix});
    syncSliders();
  };

  // -- Drops ---------------------------------------------------------------
  // Parameters like the rest, heard from the next note. What the score plans
  // with them comes back in each beat report.
  for(const name of dropChoices.dropStyle) {
    const button=document.createElement('button');
    button.textContent=name;
    button.dataset.drop=name;
    button.title=dropStyles[name];
    button.onclick=()=>{live({dropStyle:name});drawDrops();};
    $('dropStyles').append(button);
  }
  const dropSelects=['dropEvery','dropBars','dropBuild'];
  for(const id of dropSelects) $(id).onchange=()=>{live({[id]:$(id).value});drawDrops();};
  const strength=value=>{live({dropPower:value});drawSlider('dropPower',value);};
  $('dropPower').oninput=e=>strength(e.target.valueAsNumber);
  $('dropPower').ondblclick=()=>strength(defaults().dropPower);
  $('resetDrops').onclick=()=>{
    const preset=defaults();
    live(Object.fromEntries(['dropPower',...Object.keys(dropChoices)].map(id=>[id,preset[id]])));
    drawDrops();
  };
  function cueDrop(name) {
    touch();
    holding=queued=false;
    jump=name;
    send({jump});update();
  }
  $('buildNow').onclick=()=>cueDrop('Build');
  $('dropNow').onclick=()=>cueDrop('Drop');
  function drawDrops() {
    for(const button of $('dropStyles').children) press(button,button.dataset.drop===settings.dropStyle);
    $('dropAbout').textContent=dropStyles[settings.dropStyle];
    for(const id of dropSelects) $(id).value=settings[id];
    drawSlider('dropPower',settings.dropPower);
  }
  function drawDropStatus() {
    const drop=session && !pending ? last?.stage?.drop : null, on=last?.section==='Drop';
    // Auto moves on when the track's time is up, before a drop planned later.
    const leaving=operator.auto && drop?.in*4>last?.dj?.beatsLeft;
    const bars=n=>n+(n===1?' bar':' bars');
    $('dropStatus').textContent=!session?'':jump==='Drop'?'Drop on the next bar':
      jump==='Build'?'Build-up from the next bar':!drop||leaving?
      (holding?'Held, no drop coming':leaving?'No more drops before the next track':pending?'':'No drops planned'):
      on?drop.style+' drop · bar '+Math.min(drop.bar,drop.bars)+' of '+drop.bars:
      'Next: '+drop.style+' in '+bars(drop.in);
    for(const button of $('dropStyles').children) button.classList.toggle('playing',on && button.dataset.drop===drop?.style);
  }

  // -- Cues ----------------------------------------------------------------
  $('hold').onclick=()=>{holding=!holding;queued=false;jump='';send({hold:holding});update();};
  $('next').onclick=()=>{touch();holding=false;queued=true;jump='';send({move:true});update();};
  $('back').onclick=()=>{touch();holding=queued=false;jump='';send({back:true,id:++revision});update();};
  // Like and Dislike. A vote is about what you hear, so it takes nobody off
  // the panel and leaves the playing groove alone: the next groove and the
  // next track are written with it. Pressing the same button again takes the vote back.
  const usual=new Map();
  function judged() {
    if(!session || !last?.loopIdea?.song || last.revision!==revision) return null;
    const config=resolved();
    return {config,idea:last.loopIdea,key:tasteKey(config,last.loopIdea)};
  }
  function vote(up) {
    const now=judged();
    if(!now) return;
    const before=votes.find(one=>one.key===now.key);
    votes=votes.filter(one=>one!==before);
    if(before?.up!==up) {
      const {seed:_,taste,...plain}=now.config, name=JSON.stringify(plain);
      if(usual.size>8) usual.clear();
      if(!usual.has(name)) usual.set(name,tasteUsual(now.config));
      votes=[{...tasteVote(now.config,now.idea,up,usual.get(name)),at:Date.now()},...votes].slice(0,200);
    }
    keepVotes();
  }
  function keepVotes() {
    try { localStorage.setItem(storage+'-votes',JSON.stringify(votes)); } catch {}
    if(session) send({taste:tasteFor(votes,settings.base)||null});
    operator.tasted?.();
    draw();
  }
  function drawVotes() {
    const now=judged(), own=now && votes.find(one=>one.key===now.key);
    for(const [id,up] of [['like',true],['dislike',false]]) {
      $(id).disabled=!now;
      press($(id),own?.up===up);
    }
    const liked=votes.filter(one=>one.up).length;
    $('tasteLine').textContent=votes.length?'Your taste: '+liked+' liked, '+(votes.length-liked)+' disliked.':'';
    $('openVotes').hidden=!votes.length;
  }
  $('like').onclick=()=>vote(true);
  $('dislike').onclick=()=>vote(false);
  // The votes given so far, to take back: one, those of a style, or all.
  // What was erased can be put back until the list is closed.
  let erased=null;
  function erase(gone) {
    if(!gone.length) return;
    erased={votes,count:gone.length};
    votes=votes.filter(one=>!gone.includes(one));
    keepVotes();listVotes();
  }
  const listed=()=>votes.filter(one=>!$('voteStyle').value || one.base===$('voteStyle').value);
  function listVotes() {
    const picked=$('voteStyle').value, count=base=>votes.filter(one=>one.base===base).length;
    const bases=Object.keys(presets).filter(base=>count(base) || base===picked && erased);
    $('voteStyle').replaceChildren(new Option('All styles ('+votes.length+')',''),...bases.map(base=>new Option(base+' ('+count(base)+')',base)));
    $('voteStyle').value=bases.includes(picked)?picked:'';
    const shown=listed();
    $('voteList').replaceChildren(...shown.map(one=>{
      const item=document.createElement('li'), mark=document.createElement('i'), name=document.createElement('b'), when=document.createElement('time'), drop=document.createElement('button');
      mark.innerHTML=icon(one.up?'like':'dislike');
      name.textContent=(one.up?'Liked ':'Disliked ')+one.base;
      if(one.at) when.textContent=new Date(one.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});
      drop.type='button';drop.className='slim';drop.textContent='Remove';
      drop.setAttribute('aria-label','Remove: '+name.textContent+(one.at?', '+when.textContent:''));
      drop.onclick=()=>{erase([one]);$('undoErase').focus();};
      item.append(mark,name,when,drop);
      return item;
    }));
    $('eraseVotes').disabled=!shown.length;
    $('eraseVotes').textContent=$('voteStyle').value?'Erase '+$('voteStyle').value+' votes':'Erase all votes';
    $('undoErase').hidden=!erased;
    $('voteNote').textContent=erased?'Erased '+erased.count+(erased.count===1?' vote.':' votes.'):votes.length?'':'No votes yet.';
  }
  $('openVotes').onclick=()=>{erased=null;$('voteStyle').value='';listVotes();$('votes').showModal();};
  $('voteStyle').onchange=listVotes;
  $('eraseVotes').onclick=()=>{erase(listed());$('undoErase').focus();};
  $('undoErase').onclick=()=>{votes=erased.votes;erased=null;keepVotes();listVotes();};
  $('hardNext').onclick=()=>{touch();holding=queued=false;jump='';send({hardNext:true});update();};
  $('fill').onclick=()=>{touch();send({fill:true});$('fill').classList.add('active');};
  $('break').onclick=()=>{
    touch();
    holding=queued=false;
    jump=['Break','Build'].includes(last?.section)?'Drop':'Break';
    send({jump});update();
  };

  // -- Settings ------------------------------------------------------------
  $('key').replaceChildren(...keys.map((key,i)=>new Option(key,i)));
  for(const [id,values] of Object.entries(choices)) $(id).replaceChildren(...values.map(name=>new Option(name,name)));
  // The fields are a panel of their own and take effect as they change. A
  // number someone is still typing is left alone unless `typed` is true.
  function fields(s,typed=false) {
    for(const [id,value] of [['tempo',s.bpm],['seed',s.seed??'']]) if(typed || $(id)!==document.activeElement) $(id).value=value;
    $('key').value=s.tonic;
    for(const id of Object.keys(choices)) $(id).value=s[id];
  }
  function drawSettings() {
    fields(settings);
    for(const field of $('config').querySelectorAll('input,select')) field.disabled=busy;
    $('resetParams').disabled=busy;
    $('hint').textContent=[session?'Changes land on the next bar.':'',
      settings.vocal==='Studio'?'With a recorded singer, the song plays in the key the line was sung in.':''].filter(Boolean).join(' ');
    $('currentSeed').textContent=settings.seed!=null?'The seed is locked: the same settings play the same track.':
      session?'Session seed '+session.seed:'A blank seed starts a fresh set.';
    $('useSeed').hidden=!session || settings.seed!=null;
  }
  function showSettings(focus='tempo') {
    $('setup').scrollIntoView({behavior:'smooth',block:'center'});
    if(!busy) $(focus).focus({preventScroll:true});
  }
  $('editCustom').onclick=()=>showSettings();
  $('tempoButton').onclick=()=>showSettings('tempo');
  $('keyButton').onclick=()=>showSettings('key');
  $('useSeed').onclick=()=>{$('seed').value=session.seed;applySettings();};
  $('resetParams').onclick=()=>{fields(defaults(),true);applySettings();};
  $('config').onchange=applySettings;
  function applySettings() {
    const values={bpm:$('tempo').valueAsNumber, tonic:Number($('key').value),
      seed:$('seed').value===''?null:$('seed').valueAsNumber};
    // A tempo or seed out of range is put back as it was.
    if(!Number.isInteger(values.bpm) || values.bpm<100 || values.bpm>145 ||
       values.seed!==null && !(Number.isInteger(values.seed) && values.seed>=0 && values.seed<=4294967295)) return fields(settings,true);
    for(const id of Object.keys(choices)) values[id]=$(id).value;
    if(!Object.keys(values).some(k=>values[k]!==settings[k])) return drawSettings();
    if(values.bassPattern!==settings.bassPattern) settings.variants.bass=0;
    if(values.melody!==settings.melody) settings.variants.lead=0;
    Object.assign(settings,values,{mode:'Custom'});
    configure(false);
  };

  // Once a beat: the meters, the step that is sounding and the cues on offer.
  function draw() {
    const active=!!session, waiting=active && (last?.revision||0)!==revision;
    ticks.forEach((el,i)=>el.classList.toggle('lit',!!last && (i>>2)===last.beat));
    strips.forEach(({meter},i)=>{
      const peak=last?.meters[i]||0;
      meter.style.setProperty('--value',Math.max(0,Math.min(100,100+45*Math.log10(peak)))+'%');
    });
    $('back').disabled=!active || !last?.canBack || waiting;
    $('hold').disabled=$('break').disabled=!active||pending;
    $('buildNow').disabled=$('dropNow').disabled=!active||pending;
    $('buildNow').classList.toggle('active',jump==='Build'||last?.section==='Build');
    $('dropNow').classList.toggle('active',jump==='Drop');
    drawDropStatus();
    $('next').disabled=!active||pending||queued;
    $('hardNext').disabled=!active;
    drawVotes();
    press($('hold'),holding);
    const quiet=['Break','Build'].includes(last?.section);
    $('fill').disabled=!active||pending||quiet;
    $('fillHint').textContent=quiet?'Snare fills resume when the beat returns.':'Play a short snare roll at the end of this bar.';
    $('breakHint').textContent=quiet?'Bring the kick and bass back on the next bar.':'Cut the kick and bass on the next bar, then build to a drop.';
    $('break').querySelector('span').textContent=quiet?'Drop':'Break';
    $('break').classList.toggle('active',!!jump||quiet);
    $('fill').classList.toggle('active',Boolean(last?.fill));
    press($('cueVoice'),Boolean(last?.vocalCue));
  }
  // Every control, from the parameters: after a change of style, a mode's
  // move, Play or Stop.
  function sync() {
    $('editCustom').disabled=$('trackLength').disabled=busy;
    drawStyles();drawSettings();syncSliders();drawDrops();syncSwitches();drawPattern();drawVariations();
    vocals.sync();
  }

  const panel={
    get settings() { return settings; },
    get filter() { return filter; },
    get hooks() { return hooks; },
    taste:base=>tasteFor(votes,base),
    get tastes() { return tasteMap(votes); },
    get parts() { return [mutedParts,solos]; },
    get cues() { return {revision,pending,holding,queued,jump}; },
    mask,seed,resolved,save,touch,configure,seat,move,setLength,trackBars,heard,opening,stopped,claim,follow,draw,sync
  };
  const vocals=panel.vocals=vocalEditor(panel);
  return panel;
}
