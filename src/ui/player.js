'use strict';

// the player: the deck, the audio session, recording, kit samples and export.
// it plays what the control panel is set to and shows what is sounding.
// the controls that make the music are in panel.js, and who is operating them is in mode_view.js.

const $=id=>document.getElementById(id);
const clone=value=>JSON.parse(JSON.stringify(value));
const random_seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const clock=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
const press=(element,flag)=>element.setAttribute('aria-pressed',String(flag));
const storage='houser-v2';

// settings saved before the names were in snake case are read under their new names, so nobody loses theirs.
function with_new_names(value) {
  if (Array.isArray(value)) {
    return value.map(with_new_names);
  }

  if (!value || typeof value!=='object') {
    return value;
  }

  const new_name=key=>/^[a-z]+([A-Z][a-z0-9]*)+$/.test(key)?key.replace(/[A-Z]/g,letter=>'_'+letter.toLowerCase()):key;
  return Object.fromEntries(Object.entries(value).map(([key,inner])=>[new_name(key),with_new_names(inner)]));
}

function read_setting(key) {
  try { return with_new_names(JSON.parse(localStorage.getItem(key))); } catch { return null; }
}

const saved=read_setting(storage);
let volume=Number.isInteger(saved?.volume)?Math.max(0,Math.min(100,saved.volume)):65;
let muted=false, deck_view='landscape';
// how much the Spectrum and Composition boxes show, each on its own.
const detail={spectrum:'full',composition:'full'};

for(const box in detail) {
  if (read_setting(storage+'-detail')?.[box]==='minimal') {
    detail[box]='minimal';
  }
}

// an iPhone plays web audio through its ringer, silent with the switch on the side, unless the page says it plays music. the microphone needs a session of its own.
function sound_session(type) {
  try {
    if (navigator.audioSession) {
      navigator.audioSession.type=type;
    }
  } catch {}
}

sound_session('playback');
let session=null, last=null, busy=false;
let problem='',take=null,takes=0;
const scene=visualization($('scene'));
const chart=composition_view($('composition'));
for(const i of document.querySelectorAll('[data-icon]')) i.innerHTML=icon(i.dataset.icon);

// every command to the engine leaves through here, whoever sends it.
// the mode on the page watches them go by, as Auto does beside the engine.
// in a jam they go round by the host, so that they land everywhere at once.
function send(m) {
  if (!session) {
    return;
  }

  modes.sent(m);

  // the voices of the songs that come next go before the rest, the nearest first.
  for(const config of [m.change?.config,...(m.ai?.queue||[]).map(track=>track.config)].reverse()) {
    if (config) {
      loading.hurry(song_clips(config));
    }
  }

  if (!jam.send(m)) {
    session.control(m);
  }
}

const panel=control_panel();
const modes=mode_view(panel);
const jam=jam_view(panel,modes);
const show_scene=()=>scene.set(panel.settings.profile,deck_view,detail.spectrum==='full');

function sync_theme() {
  apply_theme();
  show_scene();
  const dark=document.documentElement.dataset.theme==='dark';
  const label=dark?'Switch to light mode':'Switch to dark mode';
  $('theme').title=label;
  $('theme').setAttribute('aria-label',label);
  $('theme').firstElementChild.innerHTML=icon(dark?'sun':'moon');
}

$('theme').onclick=()=>{
  theme_choice=document.documentElement.dataset.theme==='dark'?'light':'dark';
  try {localStorage.setItem('houser-theme',theme_choice);} catch {}
  sync_theme();
};

system_theme.addEventListener('change',()=>{
  if (!theme_choice) {
    sync_theme();
  }
});

sync_theme();

function draw_slider(id,value,unit='%') {
  const el=$(id);
  el.value=value;
  const min=Number(el.min),max=Number(el.max||100);
  el.style.setProperty('--value',100*(value-min)/(max-min)+'%');
  $(id+'_value').value=id==='filter' ? value===0?'Off':(value<0?'LP ':'HP ')+Math.abs(value) : value+unit;
}

function gain() {
  const v=muted?0:volume;

  if (session) {
    session.master.gain.setTargetAtTime(v/100,session.ctx.currentTime,0.012);
  }

  press($('mute'),muted);
  $('mute').setAttribute('aria-label',muted?'Unmute':'Mute');
  $('mute').title=muted?'Unmute':'Mute';
  $('mute').firstElementChild.innerHTML=icon(muted?'muted':'speaker');
  draw_slider('volume',v);
}

$('mute').onclick=()=>{muted=!muted;gain();};
$('volume').oninput=e=>{volume=e.target.valueAsNumber;muted=false;gain();panel.save();};
$('volume').ondblclick=()=>{volume=65;muted=false;gain();panel.save();};
const display_modes=document.querySelectorAll('[data-view]');

function show_view(view) {
  deck_view=view;

  for(const button of display_modes) {
    press(button,button.dataset.view===view);
  }

  $('composition').hidden=view!=='composition';
  $('spectrum').hidden=view!=='spectrum';
  const screen=$('scene').parentElement.classList;
  screen.toggle('charting',view!=='landscape');
  screen.toggle('composing',view==='composition');
  show_scene();
  update();
}

for(const button of display_modes) button.onclick=()=>show_view(button.dataset.view);
// minimal and Full sit at the top right of their own box.
const detail_buttons=document.querySelectorAll('[data-detail]');

function draw_detail() {
  for(const button of detail_buttons) press(button,detail[button.dataset.box]===button.dataset.detail);
  chart.set_detail(detail.composition==='full');
}

for(const button of detail_buttons) button.onclick=()=>{
  detail[button.dataset.box]=button.dataset.detail;
  try { localStorage.setItem(storage+'-detail',JSON.stringify(detail)); } catch {}
  draw_detail();
  show_scene();
};

draw_detail();
show_scene();

const progress=Array.from({length:8},()=>$('progress').appendChild(document.createElement('div')));

function chord_label({notes,root,bass}) {
  const has=interval=>notes.some(note=>(note-root)%12===interval);
  const quality=has(3)?(has(6)?'m7♭5':'m7'):has(11)?'maj7':'7';
  const name=has(2)?quality.replace('7','9'):quality;
  return keys[root]+name+(root===bass?'':'/'+keys[bass]);
}

// once a beat, and after anything that changes what the deck says.
function update() {
  const active=Boolean(session), settings=panel.settings, current=last||session?.config||settings;
  const {revision,holding,queued,jump}=panel.cues;

  if (deck_view==='composition') {
    const drawn=panel.seed(true);

    // when stopped, preview the very seed that the next Play will resolve.
    chart.update({
      config:last?.score_state?.config || session?.config || panel.vocals.resolve({...settings,seed:drawn}),
      info:last,
      session,
      mask:panel.mask(),
      mix:settings.mix
    });

  } else {
    chart.hide();
  }

  const waiting=active && (last?.revision||0)!==revision;
  modes.draw(current);
  $('title').textContent=settings.base;
  $('bpm').textContent=Math.round(current.bpm)+' BPM';
  $('tonality').textContent=keys[current.tonic]+' '+current.scale.toLowerCase();
  // what carries the tune: the lead, or in a style without one its chords or its bass.
  $('lead_name').textContent=settings.mix.lead?last?.lead||settings.instrument:settings.mix.chords?settings.keysound:settings.low+' bass';
  $('time').textContent=clock(last?.elapsed||0);
  $('bar').textContent='Bar '+(last?.bar||1)+' / 8';
  $('section').textContent=last?last.section+' · '+chord_label(last):'Groove';
  const mixing=modes.auto && last?.dj?.mixing;

  if (deck_view==='composition') {
    const upcoming=!waiting&&!queued&&!holding&&!jump&&!mixing&&last?.next_section;
    $('section').textContent=last?last.section+(upcoming?' → '+upcoming:''):'Select a bar or track to inspect it.';
    $('bar').textContent=last?'Live · '+last.bar+' / 8':'4/4';
  }

  const elapsed=((last?.bar||1)-1)*4+(last?.beat||0);
  progress.forEach((el,i)=>el.style.setProperty('--value',Math.min(100,Math.max(0,(elapsed+1-i*4)*25))+'%'));
  panel.draw();
  const quiet=['Break','Build'].includes(last?.section);
  $('message').textContent=problem || (panel.fetching?'Getting the voice':waiting?'Change on next bar':jump?jump+' on next bar':queued?'New groove in '+(32-elapsed)+' beats':holding?(quiet?'Hold after drop':'Holding groove'):mixing?'Mixing into '+last.dj.queue[0]:last?.stage?.mixin?'Mixing out of '+(last.stage.from||'the last track'):last?.section==='Build'?'Drop in '+(32-elapsed)+(elapsed===31?' beat':' beats'):'');
}

// after Play, Stop, or a change to the panel's parameters.
function refresh() {
  const playing=!!session;
  document.body.classList.toggle('live',playing);
  $('play').disabled=busy;
  $('play').setAttribute('aria-label',playing?'Stop':'Play');
  $('play').title=(playing?'Stop':'Play')+' (Space)';
  $('status').textContent=busy?'Starting':playing?'Live':'Ready';
  panel.sync();
  gain();
  recording_controls();
  sample_controls();
  update();
  show_scene();
}

function recording_controls() {
  $('record').disabled=busy||!session||!!take?.stopping;
  $('record').setAttribute('aria-pressed',String(!!take));
  $('record').title=take?'Stop recording':'Record what you hear';
  $('record').querySelector('b').textContent=take?'Stop':'Record';

  if (!take&&!takes) {
    $('take_status').textContent=session?'Stereo · 24-bit WAV':'Play to record · 24-bit WAV';
  }
}

function download(link,data,name,extension='wav') {
  if (!link.hidden) {
    URL.revokeObjectURL(link.href);
  }

  link.href=URL.createObjectURL(data);
  link.download=name+'.'+extension;
  link.hidden=false;
}

// every recording stays in the list, newest first, until the page is closed or refreshed.
function list_take({parts,bytes,ctx,began}) {
  const row=document.createElement('li'), name=document.createElement('b'), about=document.createElement('span'), link=document.createElement('a');
  name.textContent='Recording '+(++takes);
  about.textContent=[clock(bytes/(6*ctx.sampleRate)),began.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),(bytes/1e6).toFixed(1)+' MB'].join(' · ');
  link.hidden=true;
  download(link,make_wave(parts,bytes,ctx.sampleRate),'Houser-Recording-'+takes+'-'+began.toISOString().replace(/[:.]/g,'-'));
  link.textContent='Download WAV';
  link.setAttribute('aria-label','Download recording '+takes+' as WAV');
  row.append(name,about,link);
  $('takes').prepend(row);
  $('takes').hidden=false;
  $('takes').scrollTop=0;
}

function finish_take(status) {
  const ended=take;
  clearTimeout(ended.timer);
  take=null;
  $('take_time').textContent=clock(0);

  if (ended.bytes) {
    list_take(ended);
  }

  $('take_status').textContent=ended.bytes?status:'No audio captured';
  recording_controls();
}

function receive_audio(ctx,data) {
  if (take?.ctx!==ctx) {
    return;
  }

  take.parts.push(data.pcm);
  take.bytes+=data.pcm.byteLength;
  $('take_time').textContent=clock(take.bytes/(6*ctx.sampleRate));

  if (data.done) {
    finish_take(data.limit?'Size limit reached':'Ready');
  }
}

function stop_recording() {
  if (!take||take.stopping) {
    return;
  }

  take.stopping=true;
  take.timer=setTimeout(()=>finish_take('Partial recording'),2000);
  recording_controls();
  send({record:false});
}

$('record').onclick=()=>{
  if (take) {
    return stop_recording();
  }

  take={ctx:session.ctx,parts:[],bytes:0,began:new Date()};
  $('take_time').textContent='00:00';
  $('take_status').textContent='Recording';

  recording_controls();
  send({record:true});
};

const library=sample_library();
const sample_rows=[];
let loading_sample=false;

function sample_controls() {
  const names={};

  for(const {id,choose,remove,filename} of sample_rows) {
    choose.disabled=remove.disabled=loading_sample;

    if (filename.dataset.loaded) {
      names[id]=filename.textContent;
    }
  }

  chart.set_samples(names);
  const count=Object.keys(names).length;
  $('edit_samples').textContent=count?'Samples ('+count+')':'Samples';
  $('edit_samples').disabled=busy;
  $('reset_samples').disabled=loading_sample || !count;
  $('play').disabled=busy||loading_sample&&!session;
  $('render').disabled=loading_sample;
}

for(const [id,name] of Object.entries({Kick:'Kick',Clap:'Clap',Closed:'Closed hat',Open:'Open hat'})) {
  const row=document.createElement('div');
  row.className='sample_row';
  row.innerHTML='<div><strong>'+name+'</strong><span>Kit sound</span></div>'+'<input type="file" accept="audio/*,.wav,.aif,.aiff,.flac" hidden>'+'<button aria-label="Load '+name.toLowerCase()+' sample">Load</button>'+'<button aria-label="Restore kit '+name.toLowerCase()+'" hidden>'+icon('reset')+'</button>';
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
    $('sample_status').textContent=name+' restored.';
    sample_controls();
  };

  choose.onclick=()=>picker.click();
  remove.onclick=reset;

  picker.onchange=async()=>{
    const file=picker.files[0];

    if (!file || loading_sample) {
      return;
    }

    picker.value='';
    loading_sample=true;
    sample_controls();
    $('sample_status').textContent='Preparing '+name.toLowerCase()+'…';

    try {
      const shot=await library.load(id,file,session?.ctx.sampleRate||48000);
      panel.touch();
      send({sample:{id,shot}});
      filename.textContent=filename.title=file.name;
      filename.dataset.loaded='true';
      remove.hidden=false;
      $('sample_status').textContent=name+' ready. WAV exports and recordings include this sound.';
    } catch(error) {
      $('sample_status').textContent=error.name==='Error'?error.message:'Cannot decode this file. Try a short WAV.';
    } finally {
      loading_sample=false;
      sample_controls();
    }
  };

  sample_rows.push({id,choose,remove,filename,reset});
  $('sample_rows').append(row);
}

$('reset_samples').onclick=()=>{
  for(const row of sample_rows) row.reset();
  $('sample_status').textContent='All kit sounds restored.';
};

$('edit_samples').onclick=()=>$('samples').showModal();

// below a style's target the limiter lets go, so loudness falls a little slower than the gain: about 0.85 LU per dB over this range.
function at_level(config,target) {
  const [style,gain]=loudness[config.base]||[];
  return target && config.stages?.master!==false && style!==undefined && Number(target)<style ?{...config,drive:gain+(Number(target)-style)/.85} : config;
}

// the singers' clips, unpacked and polished as the engine would do it (make_singer in vocals.js), or only those one song needs. loading.js fetches and prepares them the first time they are wanted.
const loading=create_loading();
const song_clips=config=>config.vocal==='Studio'?studio_set(config).family:[];

async function voice_bank(s) {
  if (s && s.vocal!=='Studio') {
    return {};
  }

  if (!s) {
    return loading.voices();
  }

  const ids=song_clips(s), voices=await loading.voices(ids);
  return Object.fromEntries(ids.map(id=>[id,voices[id]]));
}

const loaded_instruments=rate=>loading.acoustic(rate);

// the engine is told which voices it holds, so that a new song never gets one that is still on its way.
// in a jam the host's list counts. it is told again on a bar line if it did not hear.
function tell_voices() {
  if (session && !jam.guest) {
    send({ready:loading.ready(session.voices)});
  }
}

// whether a change to this song can be made now. in a jam it goes to the host at once, and the engines see to the voice.
const voice_here=config=>!session || jam.on || voice_ready(config,loading.ready(session.voices));

// fetch the voice of a song that somebody chose by hand, while the music plays on. it settles when the engine has it or when it takes too long.
async function fetch_voice(config) {
  const {give}=session;

  try {
    give(await loading.soon(studio_set(config).group));
  } catch(error) {
    console.warn('another voice sings instead',error);
  }
}

// Auto's next song is known well before it plays, so its voice can be fetched first.
let foreseen='';

function look_ahead({dj}) {
  if (!dj?.queue?.length || dj.ai || !loading.ready(session.voices)) {
    return;
  }

  const name=[session.seed,dj.mode,dj.queue[0]].join();

  if (name!==foreseen) {
    foreseen=name;
    loading.hurry(song_clips(modes.coming(dj)));
  }
}

// `loaded`: the sounds from loading.js.
async function audio_source(ctx,config,update,opening,loaded) {
  const bank={...loaded,samples:await library.bank(ctx.sampleRate),take:await panel.vocals.bank(ctx.sampleRate)};

  if (ctx.audioWorklet) {
    const url=URL.createObjectURL(new Blob([processor_source()],{type:'text/javascript'}));

    try {
      await ctx.audioWorklet.addModule(url);
      const node=new AudioWorkletNode(ctx,'houser',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{config,bank,opening}});

      node.port.onmessage=event=>{
        if (!event.data.pcm) {
          node.port.postMessage({ack:true});
        }

        update(event.data);
      };

      // the page keeps its copy for the next Play. one clip at a time, handed over whole, so that the audio thread never stops to copy.
      const give=clips=>{
        for(const [id,{polished}] of Object.entries(clips)) {
          const copy=polished.slice();
          node.port.postMessage({recordings:{[id]:{polished:copy}}},[copy.buffer]);
        }
      };

      return {node,give,control:data=>node.port.postMessage(data)};
    } catch(error) {
      if (!ctx.createScriptProcessor) {
        throw error;
      }

      console.warn('using the fallback audio processor',error);
    } finally {URL.revokeObjectURL(url);}
  }

  const node=ctx.createScriptProcessor(2048,0,2);
  let origin;
  const engine=create_houser(ctx.sampleRate,clone(config),data=>update(data.pcm||data.jam?data:{...data,origin}),bank);

  if (opening) {
    engine.control(clone(opening));
  }

  node.onaudioprocess=({outputBuffer,playbackTime})=>{
    if (origin===undefined) {
      update({jam:{origin:origin=playbackTime,latency:engine.latency/ctx.sampleRate}});
    }

    engine.render(outputBuffer.getChannelData(0),outputBuffer.getChannelData(1));
  };

  return {node,give:recordings=>engine.control({recordings}),control:m=>engine.control(m.take?m:clone(m))};
}

// browsers let a page make sound after a click. a jam's music can start later than the click that joined it, so the click opens the audio already.
let primed=null;

function prime() {
  if (session || primed) {
    return;
  }

  primed=new AudioContext({latencyHint:'interactive'});
  primed.resume().catch(()=>{});
}

function unprime() { primed?.close();primed=null; }

// set: play along with a jam that is under way, from its log.
async function start(set) {
  busy=true;
  problem='';
  refresh();
  let ctx;

  try {
    ctx=primed||new AudioContext({latencyHint:'interactive'});
    primed=null;

    if (set) {
      await Promise.race([ctx.resume(),new Promise((_,late)=>setTimeout(late,2000,new Error('Press Play to hear the jam.')))]);

    } else {
      await ctx.resume();
    }

    let config=set?set.config:panel.resolved();
    const given=set?.entries.length;
    // in a jam that is under way the song that plays first is not the one the set began with.
    const first=set?.entries.findLast(entry=>entry.m.change?.config)?.m.change.config||config;
    const loaded=await loading.bank(ctx.sampleRate,song_clips(first)), voices={...loaded.recordings};
    const sung=set?config:ready_voice(config,loading.ready(voices));

    if (sung!==config) {
      panel.sing(sung.session_id);
      config=panel.resolved();
    }

    // the engine starts with the panel where it is and with the mode's plan.
    const opening=set?{jam:{join:{entries:clone(set.entries)}}}:{...panel.opening(config),...modes.opening(),ready:loading.ready(voices),jam:{keep:true}};

    const {node,give,control}=await audio_source(ctx,config,data=>{
      if (data.pcm) {
        return receive_audio(ctx,data);
      }

      if (data.jam) {
        return jam.engine(data.jam,ctx);
      }

      if (session?.ctx!==ctx) {
        return;
      }

      // the panel and the mode each hear the report. `moved`: a mode beside the engine set new parameters, and the controls must follow.
      const moved=panel.heard(data);
      session.clock_start??=ctx.currentTime-data.elapsed+(data.latency||0);
      last=data;
      modes.heard(data,moved);
      look_ahead(data);

      if (!data.beat && (data.voices_ready??null)!==(loading.ready(session.voices)?.length??null)) {
        tell_voices();
      }

      jam.heard(data);

      if (moved) {
        refresh();

      } else {
        update();
      }
    },opening,loaded);

    const master=ctx.createGain();
    master.gain.value=0;
    session={ctx,node,master,control,voices,config,set,seed:config.seed,manual_seed:config.manual_seed};

    session.give=clips=>{
      const fresh=Object.fromEntries(Object.entries(clips).filter(([id])=>!voices[id]));

      if (session?.ctx!==ctx || !Object.keys(fresh).length) {
        return;
      }

      give(fresh);
      Object.assign(voices,fresh);
      tell_voices();
    };

    foreseen='';
    loading.later(voices,session.give,()=>session?.ctx===ctx);

    // what was agreed while the engine was being built.
    if (set) {
      for(const op of set.entries.slice(given)) control({jam:{op}});
    }

    node.onprocessorerror=()=>{
      if (session?.node===node) {
        stop('Audio interrupted. Press Play to restart.');
      }
    };

    ctx.onstatechange=()=>{
      if (session?.ctx===ctx) {
        $('status').textContent=ctx.state==='running'?'Live':'Interrupted';
      }
    };

    gain();
    node.connect(master).connect(ctx.destination);
    scene.start(ctx,master);
    jam.started();
  } catch(error) {
    session=null;
    await ctx?.close();
    console.error(error);
    problem=error.message===missing_sounds || set && error.message.startsWith('Press Play')?error.message:'Audio unavailable. Try localhost or HTTPS.';
  } finally {busy=false;refresh();}
}

function stop(reason='') {
  const {ctx,node,master}=session;
  stop_recording();
  scene.stop();
  session=last=null;
  panel.stopped();
  modes.stopped();
  jam.stopped();
  problem=reason;
  master.gain.setTargetAtTime(0,ctx.currentTime,0.022);

  function release() {
    if (take?.ctx===ctx) {
      return setTimeout(release,100);
    }

    node.disconnect();
    node.port?.close();
    ctx.close();
  }

  setTimeout(release,180);
  refresh();
}

$('play').onclick=()=>session?stop():jam.play()||start();

for(const button of document.querySelectorAll('.close')) button.onclick=()=>button.closest('dialog').close();
$('guide').onclick=()=>$('manual').showModal();

let worker=null, export_config, export_set, export_bars, loop_idea;
const export_form=$('export').querySelector('form');
for(const [i,id] of channels.entries()) $('part').append(new Option(cap(id),String(i)));
const loop_selected=()=>$('material').value==='loop';

function reset_download() {
  const link=$('save_export');

  if (!link.hidden) {
    URL.revokeObjectURL(link.href);
  }

  link.hidden=true;
  link.removeAttribute('href');
}

// the singers in this file who ask for a credit. a timed Auto DJ track goes through several songs, and a long one through no other singer's.
function draw_credit() {
  const people=new Map(), seconds=$('seconds').valueAsNumber;
  const songs=$('material').value==='timed' && export_set && seconds>0?modes.songs(vocal_key(export_config),export_set,Math.min(300,seconds)):[export_config];

  for(const song of songs) {
    if (song.vocal==='Studio') {
      const who=studio_set(song).singer;

      if (must_credit(who)) {
        people.set(who.work,who);
      }
    }
  }

  $('export_credit').hidden=!people.size || $('format').value==='mid';
  $('export_credit').textContent='If you publish this, include: Vocals '+[...people.values()].map(who=>'“'+who.work+'” by '+(who.by||who.name)+', '+who.licence+', '+who.url).join('; ')+'. Edited.';
}

function show_export_options() {
  reset_download();
  draw_credit();
  const midi=$('format').value==='mid';
  $('timed_option').disabled=$('timed_option').hidden=midi;

  if (midi && $('material').value==='timed') {
    $('material').value='set';
  }

  const loop=loop_selected(), timed=$('material').value==='timed';
  $('bars_field').hidden=timed;
  $('seconds').disabled=$('seconds_field').hidden=!timed;
  $('rate_field').hidden=midi;
  $('bounce').textContent=midi?'Create MIDI':'Render WAV';
  const source=timed && export_set?'Auto DJ starts a fresh '+export_set.mode+' set. Up next is '+export_set.queue[0]+'. The last two beats fade out.':timed?'Set a length from 5 to 300 seconds. The last two beats fade out.':loop ? (loop_idea?'Repeat the hook from the groove playing when you opened Export.':'Repeat the opening hook as a loop.') :'Start a fresh performance from bar one. Use Record to capture live moves.';
  $('export_hint').textContent=source+' '+(midi?'MIDI carries notes and timing. Choose WAV for the synths and effects.':loop?'Delay and reverb wrap across the seam.':'WAV includes the mixer and filter.');
  const seconds=timed?$('seconds').valueAsNumber:Number($('length').value)*240/export_config.bpm;

  if (!Number.isFinite(seconds)) {
    $('export_status').textContent='Enter a length in seconds.';
    return;
  }

  $('export_status').textContent=seconds.toFixed(2)+' s · '+export_config.bpm+' BPM · Seed '+export_config.seed;
}

function select_length() {
  const loop=loop_selected();
  const bars=loop?[1,2,4,8]:[8,16,32,40,48,64];
  $('length').replaceChildren(...bars.map(n=>new Option(n,n)));
  $('length').value=loop?4:16;
}

select_length();
$('material').onchange=select_length;
export_form.onchange=show_export_options;
$('seconds').oninput=show_export_options;

$('render').onclick=()=>{
  end_render();
  export_config=panel.resolved();
  export_bars=panel.track_bars(export_config);
  export_set=modes.plan();
  loop_idea=last?.revision===panel.cues.revision ? last.loop_idea : null;
  show_export_options();
  $('export').showModal();
};

function render_busy(flag) {
  for(const control of export_form.querySelectorAll('select,#bounce')) control.disabled=flag;
  $('seconds').disabled=flag||$('seconds_field').hidden;
}

function end_render() {
  worker?.terminate();
  worker=null;
  render_busy(false);
}

// browsers tell of a closed window late, sometimes after it has been opened again. what runs by then belongs to the new one.
$('export').onclose=()=>{
  if (!$('export').open) {
    end_render();
    reset_download();
  }
};

function render_worker() {
  const code=dj_source()+[recording_map,recording_singers,recording_marks,recording_pitch,studio_sets,casting,family_kin,suits_family,cast_fit,studio_choices,whole_bank,studio_pick,studio_draw,key_steps,fresh_seed,voice_ready,ready_voice,studio_set,vocal_key,studio_player,voice_words,hook_book,vocal_role,studio_line,vocal_plan,vocal_data,vocal_journey,hook_tail,vocal_cuts,vocal_accents,record_script,vocal_script,voice_controls,vocal_theme,vocal_song,polish_voice,voice_harmony,voice_harmonist,make_singer,make_drums,make_waves,make_bank,drum_pattern,song_dice,song_push,song_traits,song_taste,track_beat,played_beat,song_lines,song_fit,write_song,write_drop,write_over,make_score,auto_mode,ai_mode,with_modes,make_voices,make_space,make_room,make_plate,make_throw,make_chorus,make_master,make_vocoder,create_engine,create_houser,make_wave,render_file,render_loop].map(fn=>fn.toString()).join('\n')+'\nself.onmessage=e=>postMessage((e.data.loop?render_loop:render_file)(e.data,n=>postMessage(n)))';
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  try {return new Worker(url);}finally {URL.revokeObjectURL(url);}
}

export_form.onsubmit=event=>{
  event.preventDefault();

  if (worker) {
    return;
  }

  reset_download();
  const loop=loop_selected(), midi=$('format').value==='mid';
  const config=loop && loop_idea ? {...export_config,loop_idea} : export_config;
  const part=$('part').value,bars=Number($('length').value),rate=Number($('rate').value);
  const duration=$('material').value==='timed'?$('seconds').valueAsNumber:undefined;
  const params={config,bars,rate,duration,dj:duration?export_set:null,track_bars:export_bars,filter:panel.filter,loop,mask:part==='mix'?panel.mask():1<<Number(part)};
  const stem=part==='mix'?'Mix':cap(channels[Number(part)]);
  const label=duration?duration+' s':bars+(bars===1?' bar':' bars');
  const name='Houser-'+config.base.replaceAll(' ','-')+'-'+config.seed+(loop?'-Loop':'')+'-'+label.replace(' ','')+'-'+stem;

  const ready=blob=>{
    end_render();
    $('export_status').textContent=stem+' · '+label+' · '+(midi?'MIDI':rate+' Hz · 24-bit');
    $('save_export').textContent=midi?'Download MIDI':'Download WAV';
    download($('save_export'),blob,name,midi?'mid':'wav');
  };

  if (midi) {
    try {ready(new Blob([make_midi(params)],{type:'audio/midi'}));}catch (error) {console.error(error);$('export_status').textContent='Unable to create MIDI.';}
    return;
  }

  render_busy(true);
  $('export_status').textContent='Preparing instruments…';

  const fail=error=>{
    end_render();
    $('export_status').textContent=error?.message===missing_sounds?missing_sounds:'Export unavailable. Try localhost or use Record.';
  };

  try {
    worker=render_worker();

    worker.onmessage=e=>{
      if (typeof e.data==='number') {
        $('export_status').textContent='Rendering '+e.data+'%';
        return;
      }

      ready(e.data);
    };

    worker.onerror=fail;
    const current=worker;

    Promise.all([library.bank(rate),panel.vocals.bank(rate),voice_bank(params.dj?null:config),loading.acoustic(rate)]).then(([samples,take,recordings,acoustic])=>{
      if (worker===current) {
        current.postMessage({...params,config:at_level(params.config,$('level').value),recordings,acoustic,samples,take});
      }
    }).catch(error=>{
      if (worker===current) {
        fail(error);
      }
    });
  } catch {fail();}
};

// where a key belongs to the text or the choice it is pressed in, not to the player.
const key_fields='input,select,textarea';

document.addEventListener('keydown',event=>{
  if (document.querySelector('dialog[open]')||event.target.closest(key_fields)||event.repeat||event.altKey||event.ctrlKey||event.metaKey) {
    return;
  }

  if (event.code==='Space' && !event.target.closest('button,a')) {
    event.preventDefault();
    $('play').click();
  }

  const id={KeyH:'hold',KeyB:'back',KeyN:event.shiftKey?'hard_next':'next',KeyF:'fill',KeyD:'break',KeyV:'cue_voice',KeyL:event.shiftKey?'dislike':'like'}[event.code];

  if (id) {
    $(id).click();
  }
});

refresh();
