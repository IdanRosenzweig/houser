'use strict';

const $=id=>document.getElementById(id);
const clone=value=>JSON.parse(JSON.stringify(value));
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const clock=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
const press=(element,flag)=>element.setAttribute('aria-pressed',String(flag));
const storage='houser-v2';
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
function readSetting(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function recover(object) {
  if(!object || !Object.hasOwn(presets,object.base)) return null;
  const config=djPreset({seed:null},object.base,object.djMode);
  const delivery=config.delivery;
  const valid=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(valid(object.seed,0,4294967295)) config.seed=object.seed;
  if(object.mode==='Custom') {
    config.mode='Custom';
    for(const [id,values] of Object.entries(choices)) if(values.includes(object[id])) config[id]=object[id];
    for(const [id,max] of Object.entries({bpm:145,tonic:11,swing:40,energy:100,tone:100,space:100,pump:100,echo:100,width:100})) {
      if(valid(object[id],id==='bpm'?100:0,max)) config[id]=object[id];
    }
  }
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
    if(Array.isArray(object.grid)&&object.grid.length===4&&object.grid.every(row=>
      Array.isArray(row)&&row.length===16&&row.every(n=>valid(n,0,3)))) config.grid=object.grid;
  }
  return config;
}
const saved=readSetting(storage);
let settings=recover(saved)||recover(readSetting('houser-v1'))||configuration();
let custom=recover(readSetting(storage+'-custom'))||recover(readSetting('houser-v1-custom'));
if(settings.mode==='Custom') custom=withVocals(clone(settings));
let volume=Number.isInteger(saved?.volume)?Math.max(0,Math.min(100,saved.volume)):65;
let filter=0, muted=false, mutedParts=0, solos=0, deckView='landscape', previewSeed=null;
let session=null, last=null, busy=false, revision=0, holding=false, queued=false, pending=false, jump='';
let problem='',take=null,finished=false;
const send=m=>session?.control(m);
const mask=()=>solos || (511 ^ mutedParts);
const scene=visualization($('scene'));
const chart=compositionView($('composition'));
for(const i of document.querySelectorAll('[data-icon]')) i.innerHTML=icon(i.dataset.icon);
function syncTheme() {
  applyTheme();
  scene.set(settings.profile,deckView);
  const dark=document.documentElement.dataset.theme==='dark';
  const label=dark?'Switch to light mode':'Switch to dark mode';
  $('theme').title=label;
  $('theme').setAttribute('aria-label',label);
  $('theme').firstElementChild.innerHTML=icon(dark?'sun':'moon');
}
$('theme').onclick=()=>{
  themeChoice=document.documentElement.dataset.theme==='dark'?'light':'dark';
  try {localStorage.setItem('houser-theme',themeChoice);} catch {}
  syncTheme();
};
systemTheme.addEventListener('change',()=>{if(!themeChoice) syncTheme();});
syncTheme();
function save() {
  if(settings.mode==='Custom') custom=withVocals(clone(settings));
  try {
    localStorage.setItem(storage,JSON.stringify({...settings,volume}));
    if(custom) localStorage.setItem(storage+'-custom',JSON.stringify(custom));
  } catch {}
}
function drawSlider(id,value,unit='%') {
  const el=$(id);
  el.value=value;
  const min=Number(el.min),max=Number(el.max||100);
  el.style.setProperty('--value',100*(value-min)/(max-min)+'%');
  $(id+'Value').value=id==='filter' ? value===0?'Off':(value<0?'LP ':'HP ')+Math.abs(value) : value+unit;
}
function gain() {
  const v=muted?0:volume;
  if(session) session.master.gain.setTargetAtTime(v/100,session.ctx.currentTime,0.012);
  press($('mute'),muted);
  $('mute').setAttribute('aria-label',muted?'Unmute':'Mute');
  $('mute').title=muted?'Unmute':'Mute';
  $('mute').firstElementChild.innerHTML=icon(muted?'muted':'speaker');
  drawSlider('volume',v);
}
$('mute').onclick=()=>{muted=!muted;gain();};
$('volume').oninput=e=>{volume=e.target.valueAsNumber;muted=false;gain();save();};
$('volume').ondblclick=()=>{volume=65;muted=false;gain();save();};
const displayModes=document.querySelectorAll('[data-view]');
for(const button of displayModes) {
  button.onclick=()=>{
    deckView=button.dataset.view;
    for(const other of displayModes) press(other,other===button);
    $('composition').hidden=deckView!=='composition';
    $('scene').parentElement.classList.toggle('composing',deckView==='composition');
    scene.set(settings.profile,deckView);
    update();
  };
}

function live(values) {
  manualMode();
  Object.assign(settings,values,{mode:'Custom'});
  send({live:clone(values)});
  save();
  syncModes();
  update();
}
function syncModes() {
  for(const button of document.querySelectorAll('[data-mode]')) {
    press(button,button.dataset.mode===settings.mode);
    button.disabled=busy;
  }
}
// The remaining presets are alternate arrangements for the DJ's sets.
for(const name of ['Deep House','Piano House','Afro House','Garage','Acid House','Tech House']) {
  const btn=document.createElement('button');
  btn.innerHTML='<i>'+icon(presets[name].profile)+'</i>'+name;
  btn.dataset.mode=name;
  btn.onclick=()=>{
    if(name===settings.mode && !djEnabled && !settings.djMode) return;
    settings=withVocals(configuration(name),settings);
    configure(true);
  };
  $('modes').append(btn);
}
$('custom').onclick=()=>{
  if(!custom || settings.mode==='Custom') {openSettings();return;}
  settings=withVocals(clone(custom),settings);
  configure(true);
};

const defaults=()=>djPreset(settings,settings.base,settings.djMode);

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
  mute.onclick=()=>{manualMode();mutedParts^=1<<i;solos&=~(1<<i);syncSwitches();};
  solo.onclick=()=>{manualMode();solos^=1<<i;mutedParts&=~(1<<i);syncSwitches();};
  const change=value=>{
    drawSlider(id,value);
    live({mix:{...settings.mix,[id]:value}});
  };
  $(id).oninput=e=>change(e.target.valueAsNumber);
  $(id).ondblclick=()=>change(defaults().mix[id]);
  $('part').append(new Option(name,String(i)));
  return {strip,mute,solo,meter:strip.querySelector('.meter')};
});
function syncSwitches() {
  const active=mask();
  strips.forEach(({strip,mute,solo},i)=>{
    press(mute,!!(mutedParts&(1<<i)));
    press(solo,!!(solos&(1<<i)));
    strip.classList.toggle('inactive',!(active&(1<<i)));
  });
  send({mask:active});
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
    if(id==='filter') {manualMode();filter=Math.abs(value)<3?0:value;send({filter});}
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
  for(const id of channels) drawSlider(id,settings.mix[id]);
  for(const id of Object.keys(macros)) drawSlider(id,id==='filter'?filter:settings[id],id==='swing'?' ms':'%');
}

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
      const grid=clone(settings.grid || drumPattern(settings.profile));
      grid[row][i]=(grid[row][i]+1)%4;
      live({grid});drawPattern();
    };
    $('grid').append(step);
    cells.push(step);
  }
}
function drawPattern() {
  const grid=settings.grid||drumPattern(settings.profile);
  cells.forEach((el,i)=>{
    const v=grid[i>>4][i%16];
    el.dataset.value=v;
    el.title=cap(channels[i>>4])+' '+(i%16+1)+' · '+['rest','light','hit','accent'][v];
    el.setAttribute('aria-label',el.title);
  });
}
$('clearGrid').onclick=()=>{live({grid:Array.from({length:4},()=>Array(16).fill(0))});drawPattern();};
const panels={mixer:'mixer',pattern:'sequencer',remix:'remix'};
for(const [tab,id] of Object.entries(panels)) {
  $(tab+'Tab').onclick=()=>{
    for(const [other,panel] of Object.entries(panels)) {
      $(panel).hidden=panel!==id;
      press($(other+'Tab'),other===tab);
    }
  };
}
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
$('resetMix').onclick=()=>{
  if(!$('remix').hidden) {changeParts({bass:0,chords:0,lead:0});return;}
  if(!$('sequencer').hidden) {live({grid:null});drawPattern();return;}
  mutedParts=solos=0;syncSwitches();
  live({mix:defaults().mix});
  syncSliders();
};

const progress=Array.from({length:8},()=>$('progress').appendChild(document.createElement('div')));
function chordLabel({notes,root,bass}) {
  const has=interval=>notes.some(note=>(note-root)%12===interval);
  const quality=has(3)?(has(6)?'m7♭5':'m7'):has(11)?'maj7':'7';
  const name=has(2)?quality.replace('7','9'):quality;
  return keys[root]+name+(root===bass?'':'/'+keys[bass]);
}
const savedDJ=readSetting(storage+'-dj');
const savedMode=readSetting(storage+'-dj-mode');
const savedPace=savedDJ||readSetting(storage+'-pace');
let djEnabled=[72,90,110].includes(savedDJ), djSeed, skipPending=false;
let dj={mode:Object.hasOwn(djModes,savedMode)?savedMode:'Journey',
  interval:[72,90,110].includes(savedPace)?savedPace:90};
// Older sessions could have a custom mix or an instrumental opening,
// even with a named style active. Normalize both before the first Play.
if(djEnabled) {
  settings=djPreset(settings,settings.base,dj.mode);
  save();
}
const activeSet=()=>djEnabled?dj:null;
function changeSet(action) {
  const opening=action.enabled || !!action.mode;
  if(action.skip) {
    skipPending=true;
    send({djSkip:true});
  } else {
    if('enabled' in action) djEnabled=action.enabled;
    skipPending=false;
    if(opening) {
      // Resolve the opening *before* planning. A new mode may need a
      // different base, and the queue must start from the sound we play.
      const mode=action.mode||dj.mode;
      const original=settings;
      settings=djPreset(settings,settings.base,mode);
      const restart=!!action.mode || settings.base!==original.base || settings.djMode!==original.djMode;
      const change=session && prepareChange(restart);
      const previous=dj.base===settings.base && djSeed===settings.seed?dj:{};
      dj=planSet(change?.config||resolved(),previous,{interval:dj.interval,mode});
      filter=mutedParts=solos=0;
      if(session) send({dj,mask:mask(),filter,vocalCue:false,change});
      save();
    } else {
      if(djEnabled) dj=planSet(resolved(),dj,action);
      send({dj:activeSet()});
    }
    try {
      localStorage.setItem(storage+'-dj',JSON.stringify(djEnabled?dj.interval:0));
      localStorage.setItem(storage+'-pace',JSON.stringify(dj.interval));
      localStorage.setItem(storage+'-dj-mode',JSON.stringify(dj.mode));
    } catch {}
  }
  if(opening) refresh();
  else update();
}
// Call at the point an edit is applied. Refreshing controls on an automatic
// handoff, auditioning a draft and adjusting monitor volume are independent.
function manualMode() {
  if(djEnabled) changeSet({enabled:false});
}
const drawSet=setView(changeSet);
function showSet(current) {
  if(!djEnabled) return drawSet({enabled:false,busy:busy||pending});
  if(!dj.queue || dj.base!==settings.base) {
    dj=planSet(resolved(),{},{mode:dj.mode,interval:dj.interval});
  }
  djSeed=settings.seed;
  const live=session && last?.dj;
  const synced=live && live.mode===dj.mode && live.base===dj.base && live.interval===dj.interval;
  drawSet({...dj,enabled:djEnabled,bpm:current.bpm,playing:!!session,hold:holding,
    busy:busy||pending,mixing:skipPending || synced && (live.mixing || !!last.stage?.mixin),
    beatsLeft:skipPending?16:synced?live.beatsLeft:4*setBars(settings.bpm,dj.interval)});
}
function update() {
  const active=Boolean(session), current=last||session?.config||settings;
  if(deckView==='composition') {
    // When stopped, preview the very seed that the next Play will resolve.
    if(!active && settings.seed===null) previewSeed??=randomSeed();
    chart.update({
      config:last?.scoreState?.config || session?.config || vocals.resolve({...settings,seed:settings.seed??previewSeed}),
      info:last, session, mask:mask(), mix:settings.mix
    });
  } else chart.hide();
  const waiting=active && (last?.revision||0)!==revision;
  showSet(current);
  $('title').textContent=settings.base;
  $('bpm').textContent=Math.round(current.bpm)+' BPM';
  $('tonality').textContent=keys[current.tonic]+' '+current.scale.toLowerCase();
  $('leadName').textContent=last?.lead||settings.instrument;
  $('time').textContent=clock(last?.elapsed||0);
  $('bar').textContent='Bar '+(last?.bar||1)+' / 8';
  $('section').textContent=last?last.section+' · '+chordLabel(last):'Groove';
  if(deckView==='composition') {
    const upcoming=!waiting&&!queued&&!holding&&!jump&&!(djEnabled && last?.dj?.mixing)&&last?.nextSection;
    $('section').textContent=last?last.section+(upcoming?' → '+upcoming:''):'Select a bar or track to inspect it.';
    $('bar').textContent=last?'Live · '+last.bar+' / 8':'4/4';
  }
  const elapsed=((last?.bar||1)-1)*4+(last?.beat||0);
  progress.forEach((el,i)=>el.style.setProperty('--value',Math.min(100,Math.max(0,(elapsed+1-i*4)*25))+'%'));
  ticks.forEach((el,i)=>el.classList.toggle('lit',!!last && (i>>2)===last.beat));
  strips.forEach(({meter},i)=>{
    const peak=last?.meters[i]||0;
    meter.style.setProperty('--value',Math.max(0,Math.min(100,100+45*Math.log10(peak)))+'%');
  });
  $('back').disabled=!active || !last?.canBack || waiting;
  $('hold').disabled=$('break').disabled=!active||pending;
  $('next').disabled=!active||pending||queued;
  $('hardNext').disabled=!active;
  press($('hold'),holding);
  const quiet=['Break','Build'].includes(last?.section);
  $('fill').disabled=!active||pending||quiet;
  $('fillHint').textContent=quiet?'Snare fills resume when the beat returns.':'Play a short snare roll at the end of this bar.';
  $('breakHint').textContent=quiet?'Bring the kick and bass back on the next bar.':'Cut the kick and bass for eight bars, starting next bar.';
  $('break').querySelector('span').textContent=quiet?'Drop':'Break';
  $('break').classList.toggle('active',!!jump||quiet);
  $('fill').classList.toggle('active',Boolean(last?.fill));
  press($('cueVoice'),Boolean(last?.vocalCue));
  $('message').textContent=problem || (waiting?'Change on next bar':jump?jump+' on next bar':
    queued?'New groove in '+(32-elapsed)+' beats':holding?(quiet?'Hold after drop':'Holding groove'):
    djEnabled && last?.dj?.mixing?'Mixing into '+last.dj.queue[0]:
    last?.stage?.mixin?'Mixing out of '+(last.stage.from||'the last track'):
    last?.section==='Build'?'Drop in '+(32-elapsed)+(elapsed===31?' beat':' beats'):'');
}
function refresh() {
  const playing=!!session;
  document.body.classList.toggle('live',playing);
  $('play').disabled=$('settings').disabled=$('editCustom').disabled=busy;
  $('play').setAttribute('aria-label',playing?'Stop':'Play');
  $('play').title=(playing?'Stop':'Play')+' (Space)';
  $('status').textContent=busy?'Starting':playing?'Live':'Ready';
  syncModes();syncSliders();syncSwitches();drawPattern();drawVariations();gain();
  recordingControls();sampleControls();vocals.sync();
  update();
  scene.set(settings.profile,deckView);
}
function resolved() {
  return vocals.resolve({...clone(settings),manualSeed:settings.seed!==null,seed:settings.seed??session?.seed??previewSeed??randomSeed()});
}
function prepareChange(restart) {
  pending=pending||restart;
  if(pending) { holding=queued=skipPending=false;jump=''; }
  if(settings.seed===null && session.manualSeed) session.seed=randomSeed();
  const config=resolved();
  session.seed=config.seed;session.manualSeed=config.manualSeed;
  return {config,restart:pending,id:++revision};
}
function configure(restart) {
  manualMode();
  if(session) send({change:prepareChange(restart)});
  save();refresh();
}
$('hold').onclick=()=>{holding=!holding;queued=skipPending=false;jump='';send({hold:holding});update();};
$('next').onclick=()=>{manualMode();holding=false;queued=true;jump='';send({move:true});update();};
$('back').onclick=()=>{manualMode();holding=queued=false;jump='';send({back:true,id:++revision});update();};
$('hardNext').onclick=()=>{manualMode();holding=queued=false;jump='';send({hardNext:true});update();};
$('fill').onclick=()=>{manualMode();send({fill:true});$('fill').classList.add('active');};
$('break').onclick=()=>{
  manualMode();
  holding=queued=false;
  jump=['Break','Build'].includes(last?.section)?'Drop':'Break';
  send({jump});update();
};

function recordingControls() {
  $('record').disabled=busy||!session||!!take?.stopping;
  $('record').classList.toggle('recording',!!take);
  $('record').querySelector('b').textContent=take?'Stop recording':'Record';
  if(!take&&!finished) $('takeStatus').textContent=session?'Stereo · 24-bit WAV':'Play to record · 24-bit WAV';
}
function download(link,data,name,extension='wav') {
  if(!link.hidden) URL.revokeObjectURL(link.href);
  link.href=URL.createObjectURL(data);
  link.download=name+'.'+extension;
  link.hidden=false;
}
function finishTake(status) {
  const {parts,bytes,ctx,timer}=take;
  clearTimeout(timer);
  take=null;finished=true;
  if(bytes) {
    download($('download'),makeWave(parts,bytes,ctx.sampleRate),'Houser-'+new Date().toISOString().replace(/[:.]/g,'-'));
    $('download').textContent='Download WAV';
  }
  $('takeStatus').textContent=bytes?status:'No audio captured';
  recordingControls();
}
function receiveAudio(ctx,data) {
  if(take?.ctx!==ctx) return;
  take.parts.push(data.pcm);
  take.bytes+=data.pcm.byteLength;
  $('takeTime').textContent=clock(take.bytes/(6*ctx.sampleRate));
  if(data.done) finishTake(data.limit?'Size limit reached':'Ready');
}
function stopRecording() {
  if(!take||take.stopping)return;
  take.stopping=true;
  take.timer=setTimeout(()=>finishTake('Partial recording'),2000);
  recordingControls();send({record:false});
}
$('record').onclick=()=>{
  if(take) return stopRecording();
  take={ctx:session.ctx,parts:[],bytes:0};
  $('takeTime').textContent='00:00';
  $('takeStatus').textContent='Recording';
  if(!$('download').hidden) $('download').textContent='Previous WAV';
  recordingControls();send({record:true});
};

const library=sampleLibrary();
const sampleRows=[];
let loadingSample=false;
function sampleControls() {
  const names={};
  for(const {id,choose,remove,filename} of sampleRows) {
    choose.disabled=remove.disabled=loadingSample;
    if(filename.dataset.loaded) names[id]=filename.textContent;
  }
  chart.setSamples(names);
  const count=Object.keys(names).length;
  $('editSamples').textContent=count?'Samples ('+count+')':'Samples';
  $('editSamples').disabled=busy;
  $('resetSamples').disabled=loadingSample || !count;
  $('play').disabled=busy||loadingSample&&!session;
  $('render').disabled=loadingSample;
}
for(const [id,name] of Object.entries({Kick:'Kick',Clap:'Clap',Closed:'Closed hat',Open:'Open hat'})) {
  const row=document.createElement('div');
  row.className='sampleRow';
  row.innerHTML='<div><strong>'+name+'</strong><span>Kit sound</span></div>'+
    '<input type="file" accept="audio/*,.wav,.aif,.aiff,.flac" hidden>'+
    '<button aria-label="Load '+name.toLowerCase()+' sample">Load</button>'+
    '<button aria-label="Restore kit '+name.toLowerCase()+'" hidden>'+icon('reset')+'</button>';
  const [choose,remove]=row.querySelectorAll('button');
  const picker=row.querySelector('input'),filename=row.querySelector('span');
  const reset=()=>{
    manualMode();
    library.remove(id);
    send({sample:{id,shot:null}});
    delete filename.dataset.loaded;
    filename.textContent='Kit sound';
    filename.title='';
    remove.hidden=true;
    $('sampleStatus').textContent=name+' restored.';
    sampleControls();
  };
  choose.onclick=()=>picker.click();
  remove.onclick=reset;
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file || loadingSample) return;
    picker.value='';
    loadingSample=true;sampleControls();
    $('sampleStatus').textContent='Preparing '+name.toLowerCase()+'…';
    try {
      const shot=await library.load(id,file,session?.ctx.sampleRate||48000);
      manualMode();
      send({sample:{id,shot}});
      filename.textContent=filename.title=file.name;
      filename.dataset.loaded='true';
      remove.hidden=false;
      $('sampleStatus').textContent=name+' ready. WAV exports and recordings include this sound.';
    } catch(error) {
      $('sampleStatus').textContent=error.name==='Error'?error.message:'Cannot decode this file. Try a short WAV.';
    } finally {
      loadingSample=false;sampleControls();
    }
  };
  sampleRows.push({id,choose,remove,filename,reset});
  $('sampleRows').append(row);
}
$('resetSamples').onclick=()=>{
  for(const row of sampleRows) row.reset();
  $('sampleStatus').textContent='All kit sounds restored.';
};
$('editSamples').onclick=()=>$('samples').showModal();

// Below a style's target the limiter lets go, so loudness falls a little
// slower than the gain: about 0.85 LU per dB over this range.
function atLevel(config,target) {
  const [style,gain]=loudness[config.base]||[];
  return target && config.stages?.master!==false && style!==undefined && Number(target)<style ?
    {...config,drive:gain+(Number(target)-style)/.85} : config;
}
let cached;
async function audioSource(ctx,config,update) {
  if(cached?.rate!==ctx.sampleRate) cached={rate:ctx.sampleRate,bank:makeBank(ctx.sampleRate)};
  const bank={...cached.bank,samples:await library.bank(ctx.sampleRate),take:await vocals.bank(ctx.sampleRate)};
  if(ctx.audioWorklet) {
    const url=URL.createObjectURL(new Blob([processorSource()],{type:'text/javascript'}));
    try {
      await ctx.audioWorklet.addModule(url);
      const node=new AudioWorkletNode(ctx,'houser',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{config,bank}});
      node.port.onmessage=event=>{
        if(!event.data.pcm) node.port.postMessage({ack:true});
        update(event.data);
      };
      return {node,control:data=>node.port.postMessage(data)};
    } catch(error) {
      if(!ctx.createScriptProcessor) throw error;
      console.warn('Using the fallback audio processor',error);
    } finally {URL.revokeObjectURL(url);}
  }
  const node=ctx.createScriptProcessor(2048,0,2);
  const engine=createHouser(ctx.sampleRate,clone(config),update,bank);
  node.onaudioprocess=({outputBuffer})=>engine.render(outputBuffer.getChannelData(0),outputBuffer.getChannelData(1));
  return {node,control:m=>engine.control(m.take?m:clone(m))};
}
async function start() {
  busy=true;problem='';refresh();
  let ctx;
  try {
    ctx=new AudioContext({latencyHint:'interactive'});
    await ctx.resume();
    const config=resolved();
    const {node,control}=await audioSource(ctx,config,data=>{
      if(data.pcm) return receiveAudio(ctx,data);
      if(session?.ctx!==ctx) return;
      if(queued&&!data.move&&data.groove>(last?.groove||1)) queued=false;
      if(data.revision===revision) pending=false;
      if(jump===data.section) jump='';
      session.clockStart??=ctx.currentTime-data.elapsed+(data.latency||0);
      last=data;
      if(data.dj?.mixing || data.restored) skipPending=false;
      if(data.restored && data.revision===revision) {
        const {manualSeed,seed,...old}=data.restored;
        session.seed=seed;session.manualSeed=manualSeed;
        session.config=data.restored;
        if(djEnabled && data.dj) dj=data.dj;
        holding=queued=false;jump='';
        settings={...old,seed:manualSeed?seed:null};
        save();refresh();
      } else update();
    });
    const master=ctx.createGain();
    master.gain.value=0;
    session={ctx,node,master,control,config,seed:config.seed,manualSeed:config.manualSeed};
    previewSeed=null;
    control({mask:mask(),filter,dj:activeSet()});
    node.onprocessorerror=()=>{if(session?.node===node) stop('Audio interrupted. Press Play to restart.');};
    ctx.onstatechange=()=>{if(session?.ctx===ctx) $('status').textContent=ctx.state==='running'?'Live':'Interrupted';};
    gain();
    node.connect(master).connect(ctx.destination);
    scene.start(ctx,master);
  } catch(error) {
    session=null;
    await ctx?.close();
    console.error(error);
    problem='Audio unavailable. Try localhost or HTTPS.';
  } finally {busy=false;refresh();}
}
function stop(reason='') {
  const {ctx,node,master}=session;
  stopRecording();scene.stop();
  session=last=null;revision=0;
  queued=holding=pending=skipPending=false;
  jump='';problem=reason;
  master.gain.setTargetAtTime(0,ctx.currentTime,0.022);
  function release() {
    if(take?.ctx===ctx) return setTimeout(release,100);
    node.disconnect();node.port?.close();ctx.close();
  }
  setTimeout(release,180);
  refresh();
}
$('play').onclick=()=>session?stop():start();

for(const button of document.querySelectorAll('.close')) button.onclick=()=>button.closest('dialog').close();
$('guide').onclick=()=>$('manual').showModal();
$('key').replaceChildren(...keys.map((key,i)=>new Option(key,i)));
for(const [id,values] of Object.entries(choices)) $(id).replaceChildren(...values.map(name=>new Option(name,name)));
function fields(s) {
  $('tempo').value=s.bpm;$('key').value=s.tonic;$('seed').value=s.seed??'';
  for(const id of Object.keys(choices)) $(id).value=s[id];
}
function openSettings(focus) {
  if(busy) return;
  fields(settings);
  $('hint').textContent=settings.base+(session?' · Changes land on the next bar.':' · Build a custom sound.')+
    (settings.vocal==='Studio'?' With a recorded singer, the song plays in the key the line was sung in.':'');
  $('currentSeed').textContent=session?'Session seed '+session.seed:'A blank seed starts a fresh set.';
  $('useSeed').hidden=!session;
  $('config').showModal();
  if(focus) $(focus).focus();
}
$('settings').onclick=$('editCustom').onclick=()=>openSettings();
$('tempoButton').onclick=()=>openSettings('tempo');
$('keyButton').onclick=()=>openSettings('key');
$('useSeed').onclick=()=>{$('seed').value=session.seed;};
$('resetParams').onclick=()=>fields(defaults());
$('config').querySelector('form').onsubmit=()=>{
  const values={bpm:$('tempo').valueAsNumber, tonic:Number($('key').value),
    seed:$('seed').value===''?null:$('seed').valueAsNumber};
  for(const id of Object.keys(choices)) values[id]=$(id).value;
  if(!Object.keys(values).some(k=>values[k]!==settings[k])) return;
  if(values.bassPattern!==settings.bassPattern) settings.variants.bass=0;
  if(values.melody!==settings.melody) settings.variants.lead=0;
  Object.assign(settings,values,{mode:'Custom'});
  configure(false);
};

let worker=null, exportConfig, exportSet, loopIdea;
const exportForm=$('export').querySelector('form');
const loopSelected=()=>$('material').value==='loop';
function resetDownload() {
  const link=$('saveExport');
  if(!link.hidden) URL.revokeObjectURL(link.href);
  link.hidden=true;
  link.removeAttribute('href');
}
function showExportOptions() {
  resetDownload();
  const midi=$('format').value==='mid';
  $('timedOption').disabled=$('timedOption').hidden=midi;
  if(midi && $('material').value==='timed') $('material').value='set';
  const loop=loopSelected(), timed=$('material').value==='timed';
  $('barsField').hidden=timed;
  $('seconds').disabled=$('secondsField').hidden=!timed;
  $('sampleRate').hidden=midi;
  $('bounce').textContent=midi?'Create MIDI':'Render WAV';
  const source=timed && exportSet?'Auto DJ starts a fresh '+exportSet.mode+' set. Up next is '+exportSet.queue[0]+'. The last two beats fade out.':
    timed?'Set a length from 5 to 300 seconds. The last two beats fade out.':loop ? (loopIdea?'Repeat the hook from the groove playing when you opened Export.':'Repeat the opening hook as a loop.') :
    'Start a fresh performance from bar one. Use Record to capture live moves.';
  $('exportHint').textContent=source+' '+(midi?'MIDI carries notes and timing. Choose WAV for the synths and effects.':
    loop?'Delay and reverb wrap across the seam.':'WAV includes the mixer and filter.');
  const seconds=timed?$('seconds').valueAsNumber:Number($('length').value)*240/exportConfig.bpm;
  if(!Number.isFinite(seconds)) { $('exportStatus').textContent='Enter a length in seconds.';return; }
  $('exportStatus').textContent=seconds.toFixed(2)+' s · '+exportConfig.bpm+' BPM · Seed '+exportConfig.seed;
}
function selectLength() {
  const loop=loopSelected();
  const bars=loop?[1,2,4,8]:[8,16,32,40,48,64];
  $('length').replaceChildren(...bars.map(n=>new Option(n,n)));
  $('length').value=loop?4:16;
}
selectLength();
$('material').onchange=selectLength;
exportForm.onchange=showExportOptions;
$('seconds').oninput=showExportOptions;
$('render').onclick=()=>{
  exportConfig=resolved();
  exportSet=activeSet();
  loopIdea=last?.revision===revision ? last.loopIdea : null;
  showExportOptions();
  $('export').showModal();
};
function renderBusy(flag) {
  for(const control of exportForm.querySelectorAll('select,#bounce')) control.disabled=flag;
  $('seconds').disabled=flag||$('secondsField').hidden;
}
function endRender() {
  worker?.terminate();worker=null;
  renderBusy(false);
}
$('export').onclose=()=>{endRender();resetDownload();};
function renderWorker() {
  const code=djSource()+[recordingMap,recordingMarks,recordingPitch,studioSets,studioSet,vocalKey,studioPlayer,voiceWords,hookBook,vocalRole,studioLine,vocalPlan,polishVoice,voiceHarmony,voiceHarmonist,makeSinger,makeDrums,makeWaves,makeBank,drumPattern,makeScore,makeVoices,makeSpace,makeRoom,makePlate,makeThrow,makeChorus,makeMaster,makeVocoder,createHouser,makeWave,renderFile,renderLoop]
    .map(fn=>fn.toString()).join('\n')+'\nself.onmessage=e=>postMessage((e.data.loop?renderLoop:renderFile)(e.data,n=>postMessage(n)))';
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  try {return new Worker(url);}
  finally {URL.revokeObjectURL(url);}
}
exportForm.onsubmit=event=>{
  event.preventDefault();
  if(worker) return;
  resetDownload();
  const loop=loopSelected(), midi=$('format').value==='mid';
  const config=loop && loopIdea ? {...exportConfig,loopIdea} : exportConfig;
  const part=$('part').value,bars=Number($('length').value),rate=Number($('rate').value);
  const duration=$('material').value==='timed'?$('seconds').valueAsNumber:undefined;
  const params={config,bars,rate,duration,dj:duration?exportSet:null,filter,loop,mask:part==='mix'?mask():1<<Number(part)};
  const stem=part==='mix'?'Mix':cap(channels[Number(part)]);
  const label=duration?duration+' s':bars+(bars===1?' bar':' bars');
  const name='Houser-'+config.base.replaceAll(' ','-')+'-'+config.seed+(loop?'-Loop':'')+'-'+label.replace(' ','')+'-'+stem;
  const ready=blob=>{
    endRender();
    $('exportStatus').textContent=stem+' · '+label+' · '+(midi?'MIDI':rate+' Hz · 24-bit');
    $('saveExport').textContent=midi?'Download MIDI':'Download WAV';
    download($('saveExport'),blob,name,midi?'mid':'wav');
  };
  if(midi) {
    try {ready(new Blob([makeMidi(params)],{type:'audio/midi'}));}
    catch (error) {console.error(error);$('exportStatus').textContent='Unable to create MIDI.';}
    return;
  }
  renderBusy(true);
  $('exportStatus').textContent='Preparing instruments…';
  const fail=()=>{endRender();$('exportStatus').textContent='Export unavailable. Try localhost or use Record.';};
  try {
    worker=renderWorker();
    worker.onmessage=e=>{
      if(typeof e.data==='number') { $('exportStatus').textContent='Rendering '+e.data+'%';return; }
      ready(e.data);
    };
    worker.onerror=fail;
    const current=worker;
    Promise.all([library.bank(rate),vocals.bank(rate)]).then(([samples,take])=>{
      if(worker===current) current.postMessage({...params,config:atLevel(params.config,$('level').value),recordings:studioBank(params.dj?null:config),samples,take});
    }).catch(()=>{if(worker===current) fail();});
  } catch {fail();}
};
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||event.target.closest('input,select')||event.repeat||event.altKey||event.ctrlKey||event.metaKey) return;
  if(event.code==='Space' && !event.target.closest('input,select,button,a')) {
    event.preventDefault();$('play').click();
  }
  const id={KeyH:'hold',KeyB:'back',KeyN:event.shiftKey?'hardNext':'next',KeyF:'fill',KeyD:'break',KeyV:'cueVoice'}[event.code];
  if(id) $(id).click();
});
const vocals=vocalEditor();
refresh();

