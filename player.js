'use strict';

// The player: the deck, the audio session, recording, kit samples and
// export. It plays what the control panel is set to and shows what is
// sounding. The controls that make the music are in panel.js, and who is
// operating them is in mode-view.js.

const $=id=>document.getElementById(id);
const clone=value=>JSON.parse(JSON.stringify(value));
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const clock=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
const press=(element,flag)=>element.setAttribute('aria-pressed',String(flag));
const storage='houser-v2';
function readSetting(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
const saved=readSetting(storage);
let volume=Number.isInteger(saved?.volume)?Math.max(0,Math.min(100,saved.volume)):65;
let muted=false, deckView='landscape';
// How much the Spectrum and Composition boxes show, each on its own.
const detail={spectrum:'full',composition:'full'};
for(const box in detail) if(readSetting(storage+'-detail')?.[box]==='minimal') detail[box]='minimal';
let session=null, last=null, busy=false;
let problem='',take=null,finished=false;
const scene=visualization($('scene'));
const chart=compositionView($('composition'));
for(const i of document.querySelectorAll('[data-icon]')) i.innerHTML=icon(i.dataset.icon);
// Every command to the engine leaves through here, whoever sends it. The
// mode on the page watches them go by, as Auto does beside the engine. In a
// jam they go round by the host, so that they land everywhere at once.
function send(m) {
  if(!session) return;
  modes.sent(m);
  if(!jam.send(m)) session.control(m);
}
const panel=controlPanel();
const modes=modeView(panel);
const jam=jamView(panel,modes);
const showScene=()=>scene.set(panel.settings.profile,deckView,detail.spectrum==='full');
function syncTheme() {
  applyTheme();
  showScene();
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
$('volume').oninput=e=>{volume=e.target.valueAsNumber;muted=false;gain();panel.save();};
$('volume').ondblclick=()=>{volume=65;muted=false;gain();panel.save();};
const displayModes=document.querySelectorAll('[data-view]');
function showView(view) {
  deckView=view;
  for(const button of displayModes) {
    press(button,button.dataset.view===view);
  }
  $('composition').hidden=view!=='composition';
  $('spectrum').hidden=view!=='spectrum';
  const screen=$('scene').parentElement.classList;
  screen.toggle('charting',view!=='landscape');
  screen.toggle('composing',view==='composition');
  showScene();
  update();
}
for(const button of displayModes) button.onclick=()=>showView(button.dataset.view);
// Minimal and Full sit at the top right of their own box.
const detailButtons=document.querySelectorAll('[data-detail]');
function drawDetail() {
  for(const button of detailButtons) press(button,detail[button.dataset.box]===button.dataset.detail);
  chart.setDetail(detail.composition==='full');
}
for(const button of detailButtons) button.onclick=()=>{
  detail[button.dataset.box]=button.dataset.detail;
  try { localStorage.setItem(storage+'-detail',JSON.stringify(detail)); } catch {}
  drawDetail();
  showScene();
};
drawDetail();
showScene();

const progress=Array.from({length:8},()=>$('progress').appendChild(document.createElement('div')));
function chordLabel({notes,root,bass}) {
  const has=interval=>notes.some(note=>(note-root)%12===interval);
  const quality=has(3)?(has(6)?'m7♭5':'m7'):has(11)?'maj7':'7';
  const name=has(2)?quality.replace('7','9'):quality;
  return keys[root]+name+(root===bass?'':'/'+keys[bass]);
}
// Once a beat, and after anything that changes what the deck says.
function update() {
  const active=Boolean(session), settings=panel.settings, current=last||session?.config||settings;
  const {revision,holding,queued,jump}=panel.cues;
  if(deckView==='composition') {
    const drawn=panel.seed(true);
    // When stopped, preview the very seed that the next Play will resolve.
    chart.update({
      config:last?.scoreState?.config || session?.config || panel.vocals.resolve({...settings,seed:drawn}),
      info:last, session, mask:panel.mask(), mix:settings.mix
    });
  } else chart.hide();
  const waiting=active && (last?.revision||0)!==revision;
  modes.draw(current);
  $('title').textContent=settings.base;
  $('bpm').textContent=Math.round(current.bpm)+' BPM';
  $('tonality').textContent=keys[current.tonic]+' '+current.scale.toLowerCase();
  // What carries the tune: the lead, or in a style without one its chords
  // or its bass.
  $('leadName').textContent=settings.mix.lead?last?.lead||settings.instrument:settings.mix.chords?settings.keysound:settings.low+' bass';
  $('time').textContent=clock(last?.elapsed||0);
  $('bar').textContent='Bar '+(last?.bar||1)+' / 8';
  $('section').textContent=last?last.section+' · '+chordLabel(last):'Groove';
  const mixing=modes.auto && last?.dj?.mixing;
  if(deckView==='composition') {
    const upcoming=!waiting&&!queued&&!holding&&!jump&&!mixing&&last?.nextSection;
    $('section').textContent=last?last.section+(upcoming?' → '+upcoming:''):'Select a bar or track to inspect it.';
    $('bar').textContent=last?'Live · '+last.bar+' / 8':'4/4';
  }
  const elapsed=((last?.bar||1)-1)*4+(last?.beat||0);
  progress.forEach((el,i)=>el.style.setProperty('--value',Math.min(100,Math.max(0,(elapsed+1-i*4)*25))+'%'));
  panel.draw();
  const quiet=['Break','Build'].includes(last?.section);
  $('message').textContent=problem || (waiting?'Change on next bar':jump?jump+' on next bar':
    queued?'New groove in '+(32-elapsed)+' beats':holding?(quiet?'Hold after drop':'Holding groove'):
    mixing?'Mixing into '+last.dj.queue[0]:
    last?.stage?.mixin?'Mixing out of '+(last.stage.from||'the last track'):
    last?.section==='Build'?'Drop in '+(32-elapsed)+(elapsed===31?' beat':' beats'):'');
}
// After Play, Stop, or a change to the panel's parameters.
function refresh() {
  const playing=!!session;
  document.body.classList.toggle('live',playing);
  $('play').disabled=busy;
  $('play').setAttribute('aria-label',playing?'Stop':'Play');
  $('play').title=(playing?'Stop':'Play')+' (Space)';
  $('status').textContent=busy?'Starting':playing?'Live':'Ready';
  panel.sync();gain();
  recordingControls();sampleControls();
  update();
  showScene();
}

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
    panel.touch();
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
      panel.touch();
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
// The singers' clips, unpacked and polished as the engine would do it
// (makeSinger in vocals.js), or only those one song needs. loading.js prepares
// them the first time any are wanted.
const loading=createLoading();
async function voiceBank(s) {
  if(s && s.vocal!=='Studio') return {};
  const voices=await loading.voices();
  return s?Object.fromEntries(studioSet(s).family.map(id=>[id,voices[id]])):voices;
}
const loadedInstruments=rate=>loading.acoustic(rate);
async function audioSource(ctx,config,update,opening) {
  const bank={...await loading.bank(ctx.sampleRate),samples:await library.bank(ctx.sampleRate),take:await panel.vocals.bank(ctx.sampleRate)};
  if(ctx.audioWorklet) {
    const url=URL.createObjectURL(new Blob([processorSource()],{type:'text/javascript'}));
    try {
      await ctx.audioWorklet.addModule(url);
      const node=new AudioWorkletNode(ctx,'houser',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{config,bank,opening}});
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
  let origin;
  const engine=createHouser(ctx.sampleRate,clone(config),data=>update(data.pcm||data.jam?data:{...data,origin}),bank);
  if(opening) engine.control(clone(opening));
  node.onaudioprocess=({outputBuffer,playbackTime})=>{
    if(origin===undefined) update({jam:{origin:origin=playbackTime,latency:engine.latency/ctx.sampleRate}});
    engine.render(outputBuffer.getChannelData(0),outputBuffer.getChannelData(1));
  };
  return {node,control:m=>engine.control(m.take?m:clone(m))};
}
// Browsers let a page make sound after a click. A jam's music can start later
// than the click that joined it, so the click opens the audio already.
let primed=null;
function prime() {
  if(session || primed) return;
  primed=new AudioContext({latencyHint:'interactive'});
  primed.resume().catch(()=>{});
}
function unprime() { primed?.close();primed=null; }
// set: play along with a jam that is under way, from its log.
async function start(set) {
  busy=true;problem='';refresh();
  let ctx;
  try {
    ctx=primed||new AudioContext({latencyHint:'interactive'});
    primed=null;
    if(set) await Promise.race([ctx.resume(),new Promise((_,late)=>setTimeout(late,2000,new Error('Press Play to hear the jam.')))]);
    else await ctx.resume();
    const config=set?set.config:panel.resolved(), given=set?.entries.length;
    // The engine starts with the panel where it is and with the mode's plan.
    const opening=set?{jam:{join:{entries:clone(set.entries)}}}:{...panel.opening(config),...modes.opening(),jam:{keep:true}};
    const {node,control}=await audioSource(ctx,config,data=>{
      if(data.pcm) return receiveAudio(ctx,data);
      if(data.jam) return jam.engine(data.jam,ctx);
      if(session?.ctx!==ctx) return;
      // The panel and the mode each hear the report. `moved`: a mode beside
      // the engine set new parameters, and the controls must follow.
      const moved=panel.heard(data);
      session.clockStart??=ctx.currentTime-data.elapsed+(data.latency||0);
      last=data;
      modes.heard(data,moved);
      jam.heard(data);
      if(moved) refresh();
      else update();
    },opening);
    const master=ctx.createGain();
    master.gain.value=0;
    session={ctx,node,master,control,config,set,seed:config.seed,manualSeed:config.manualSeed};
    // What was agreed while the engine was being built.
    if(set) for(const op of set.entries.slice(given)) control({jam:{op}});
    node.onprocessorerror=()=>{if(session?.node===node) stop('Audio interrupted. Press Play to restart.');};
    ctx.onstatechange=()=>{if(session?.ctx===ctx) $('status').textContent=ctx.state==='running'?'Live':'Interrupted';};
    gain();
    node.connect(master).connect(ctx.destination);
    scene.start(ctx,master);
    jam.started();
  } catch(error) {
    session=null;
    await ctx?.close();
    console.error(error);
    problem=set && error.message.startsWith('Press Play')?error.message:'Audio unavailable. Try localhost or HTTPS.';
  } finally {busy=false;refresh();}
}
function stop(reason='') {
  const {ctx,node,master}=session;
  stopRecording();scene.stop();
  session=last=null;
  panel.stopped();modes.stopped();jam.stopped();
  problem=reason;
  master.gain.setTargetAtTime(0,ctx.currentTime,0.022);
  function release() {
    if(take?.ctx===ctx) return setTimeout(release,100);
    node.disconnect();node.port?.close();ctx.close();
  }
  setTimeout(release,180);
  refresh();
}
$('play').onclick=()=>session?stop():jam.play()||start();

for(const button of document.querySelectorAll('.close')) button.onclick=()=>button.closest('dialog').close();
$('guide').onclick=()=>$('manual').showModal();

let worker=null, exportConfig, exportSet, exportBars, loopIdea;
const exportForm=$('export').querySelector('form');
for(const [i,id] of channels.entries()) $('part').append(new Option(cap(id),String(i)));
const loopSelected=()=>$('material').value==='loop';
function resetDownload() {
  const link=$('saveExport');
  if(!link.hidden) URL.revokeObjectURL(link.href);
  link.hidden=true;
  link.removeAttribute('href');
}
// The singers in this file who ask for a credit. A timed Auto DJ track goes
// through several songs, and a long one through no other singer's.
function drawCredit() {
  const people=new Map(), seconds=$('seconds').valueAsNumber;
  const songs=$('material').value==='timed' && exportSet && seconds>0?modes.songs(vocalKey(exportConfig),exportSet,Math.min(300,seconds)):[exportConfig];
  for(const song of songs) if(song.vocal==='Studio') {
    const who=studioSet(song).singer;
    if(mustCredit(who)) people.set(who.work,who);
  }
  $('exportCredit').hidden=!people.size || $('format').value==='mid';
  $('exportCredit').textContent='If you publish this, include: Vocals '+
    [...people.values()].map(who=>'“'+who.work+'” by '+(who.by||who.name)+', '+who.licence+', '+who.url).join('; ')+'. Edited.';
}
function showExportOptions() {
  resetDownload();
  drawCredit();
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
  exportConfig=panel.resolved();
  exportBars=panel.trackBars(exportConfig);
  exportSet=modes.plan();
  loopIdea=last?.revision===panel.cues.revision ? last.loopIdea : null;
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
  const code=djSource()+[recordingMap,recordingSingers,recordingMarks,recordingPitch,studioSets,casting,castFit,studioChoices,wholeBank,studioPick,studioDraw,keySteps,freshSeed,studioSet,vocalKey,studioPlayer,voiceWords,hookBook,vocalRole,studioLine,vocalPlan,vocalData,vocalJourney,hookTail,vocalCuts,vocalAccents,recordScript,vocalScript,voiceControls,vocalTheme,vocalSong,polishVoice,voiceHarmony,voiceHarmonist,makeSinger,makeDrums,makeWaves,makeBank,drumPattern,songDice,songPush,songTraits,songTaste,trackBeat,playedBeat,songLines,songFit,writeSong,writeDrop,writeOver,makeScore,autoMode,aiMode,withModes,makeVoices,makeSpace,makeRoom,makePlate,makeThrow,makeChorus,makeMaster,makeVocoder,createEngine,createHouser,makeWave,renderFile,renderLoop]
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
  const params={config,bars,rate,duration,dj:duration?exportSet:null,trackBars:exportBars,filter:panel.filter,loop,mask:part==='mix'?panel.mask():1<<Number(part)};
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
    Promise.all([library.bank(rate),panel.vocals.bank(rate),voiceBank(params.dj?null:config),loading.acoustic(rate)]).then(([samples,take,recordings,acoustic])=>{
      if(worker===current) current.postMessage({...params,config:atLevel(params.config,$('level').value),recordings,acoustic,samples,take});
    }).catch(()=>{if(worker===current) fail();});
  } catch {fail();}
};
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||event.target.closest('input,select')||event.repeat||event.altKey||event.ctrlKey||event.metaKey) return;
  if(event.code==='Space' && !event.target.closest('input,select,button,a')) {
    event.preventDefault();$('play').click();
  }
  const id={KeyH:'hold',KeyB:'back',KeyN:event.shiftKey?'hardNext':'next',KeyF:'fill',KeyD:'break',KeyV:'cueVoice',
    KeyL:event.shiftKey?'dislike':'like'}[event.code];
  if(id) $(id).click();
});
refresh();
