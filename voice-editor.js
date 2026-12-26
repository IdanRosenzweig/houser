'use strict';

// Keep vocal choices outside the Custom sound. The original recording stays
// in memory and is decoded again at the export rate.
const vocabulary=voiceWords();
const validLine=line=>typeof line==='string' && line.length<=48 &&
  line.split(' ').length<=5 && line.split(' ').every(word=>Object.hasOwn(vocabulary,word));

// Who sang a recording and on what terms.
// Those under CC BY ask to be named wherever the music is published.
const mustCredit=who=>who.licence.startsWith('CC BY');
function voiceCredit(who) {
  const link=document.createElement('a');
  link.href=who.url;link.target='_blank';link.rel='noopener';
  link.textContent='“'+who.work+'”';
  return [link,(who.by?' by '+who.by:'')+' · '+who.licence+(mustCredit(who)?'. Credit the singer if you publish the track.':'. No credit needed.')];
}

// One of the control panel's controls (panel.js): it edits the vocal
// parameters and, like every control, takes the panel over when touched.
function vocalEditor(panel) {
  const editor=$('vocalEditor'), words=$('lyrics'), hint=$('voiceHint');
  const lines=hookBook(), picker=$('sessionId');
  let active=null, draft=null, recorder=null, timer, loading=false, generation=0;
  let preview=null, previewId=0;
  const source=()=>$('voiceSource').value;
  const enabledSource=()=>panel.settings.vocal==='Off'?panel.settings.savedVocal||'Studio':panel.settings.vocal;
  const line=()=>words.value.trim().toLowerCase().replace(/\s+/g,' ');
  const seed=()=>panel.seed();
  const auto=()=>hookBook(panel.settings.profile,seed());
  const studio=(sessionId=panel.settings.sessionId)=>studioSet({...panel.settings,sessionId,seed:seed()});
  function resolve(config,item=active) {
    if(config.vocal==='Take') {
      if(!item) return {...config,vocal:'Off'};
      const steps=item.duration*config.bpm/15/2**(config.takePitch/12);
      return {...config,takeSteps:steps,cutSteps:item.tail*steps};
    }
    return config;
  }
  function sync() {
    panel.seed(true);
    const enabled=panel.settings.vocal!=='Off';
    press($('voiceSwitch'),enabled);
    $('voiceSwitch').title=enabled?'Switch to instrumental':'Enable vocals';
    const recorded=panel.settings.vocal==='Take', singer=panel.settings.vocal==='Studio';
    const title=!enabled?'Instrumental':singer?studio().title:recorded?active?.name||'Recording':cap(panel.settings.hook||auto());
    $('hookText').textContent=title;
    $('hookText').title=title+' · Edit vocals';
    $('hookMode').textContent=enabled?(singer?studio().singer.name:recorded?'Recording':panel.settings.timbre)+' · '+panel.settings.delivery:'';
    $('newHook').hidden=recorded || !enabled;
    $('cueVoice').hidden=$('cueVoice').disabled=!session || !enabled;
    for(const id of ['voiceSwitch','editVoice','newHook','hookText']) $(id).disabled=busy;
    // How the singer is arranged. It is the recorded singer's arranger these
    // controls reach, so they rest with a synth voice or a personal recording.
    const ctl=voiceControls(panel.settings), off=busy || !singer;
    for(const button of $('voiceParts').children) { press(button,!ctl.rest.includes(button.dataset.part)); button.disabled=off; }
    for(const button of $('voiceLayers').children) { press(button,ctl[button.dataset.layer]); button.disabled=off; }
    $('voiceLines').value=ctl.lines;
    for(const id of ['Cuts','Echo']) {
      if($('voice'+id)!==document.activeElement) $('voice'+id).value=ctl[id.toLowerCase()];
      fill($('voice'+id));
      $('voice'+id).disabled=off;
    }
    singerMenu();
    $('voiceSinger').value=ctl.singer;
    $('voiceLines').disabled=$('voiceSinger').disabled=off;
    $('resetVoice').disabled=off || !panel.settings.voice;
    $('voiceNote').hidden=singer;
    $('voiceNote').textContent=singer?'':!enabled?'Turn Vocals on to arrange the singer.':'These arrange the recorded singer. Choose Recorded singer in Edit vocals to use them.';
    $('voiceControls').classList.toggle('idle',!singer);
  }
  // One change to the singer's arrangement. Only what differs from the
  // arranger's own choice is kept, and it lands on the next bar.
  function arrange(change) {
    const next={...voiceControls(panel.settings),...change}, plain=voiceControls(), kept={};
    for(const key in next) if(JSON.stringify(next[key])!==JSON.stringify(plain[key])) kept[key]=next[key];
    if(Object.keys(kept).length) panel.settings.voice=kept;
    else delete panel.settings.voice;
    panel.configure(false);
  }
  for(const button of $('voiceParts').children) button.onclick=()=>{
    const rest=voiceControls(panel.settings).rest, part=button.dataset.part;
    arrange({rest:rest.includes(part)?rest.filter(name=>name!==part):[...rest,part]});
  };
  for(const button of $('voiceLayers').children) button.onclick=()=>arrange({[button.dataset.layer]:!voiceControls(panel.settings)[button.dataset.layer]});
  $('voiceLines').onchange=()=>arrange({lines:$('voiceLines').value});
  // Another singer brings a hook of their own, so one chosen by name goes.
  // Those who suit the style stand first.
  let listed='';
  function singerMenu() {
    const {base}=panel.settings;
    if(listed===base) return;
    listed=base;
    const names=[[],[]];
    for(const set of studioSets(panel.settings)) {
      const own=names[castFit(panel.settings,set)?0:1];
      if(!names.flat().includes(set.singer.name)) own.push(set.singer.name);
      else if(own===names[0] && names[1].includes(set.singer.name)) own.push(...names[1].splice(names[1].indexOf(set.singer.name),1));
    }
    $('voiceSinger').replaceChildren(new Option('Auto',''),...['Suit '+base,'Suit other styles'].flatMap((label,i)=>{
      if(!names[i].length) return [];
      const group=document.createElement('optgroup');
      group.label=label;
      group.append(...names[i].sort().map(name=>new Option(name)));
      return [group];
    }));
  }
  $('voiceSinger').onchange=()=>{
    panel.settings.sessionId='';
    arrange({singer:$('voiceSinger').value});
  };
  // A slider shows its value beside it and fills its track up to the thumb.
  function fill(slider) {
    $(slider.id+'Value').value=slider.value+'%';
    slider.style.setProperty('--value',100*slider.value/slider.max+'%');
  }
  for(const id of ['Cuts','Echo']) {
    $('voice'+id).oninput=()=>fill($('voice'+id));
    $('voice'+id).onchange=()=>arrange({[id.toLowerCase()]:$('voice'+id).valueAsNumber});
    $('voice'+id).ondblclick=()=>arrange({[id.toLowerCase()]:100});
  }
  $('resetVoice').onclick=()=>arrange(voiceControls());
  function commit(values) {
    Object.assign(panel.settings,values,{voiceEdited:true});
    panel.configure(false);
    send({vocalCue:panel.settings.vocal!=='Off'});
  }
  $('cueVoice').onclick=()=>{
    panel.touch();
    press($('cueVoice'),true);
    send({vocalCue:true});
  };
  $('voiceSwitch').onclick=()=>commit(panel.settings.vocal==='Off'?{vocal:enabledSource()}:{vocal:'Off',savedVocal:panel.settings.vocal});
  function nextLine(current) {
    const choices=lines.filter(s=>s!==current);
    return choices[randomSeed()%choices.length];
  }
  function nextSession(current) {
    // One made for this style that has not been sung lately. The full list is
    // in the picker.
    const config={...panel.settings,sessionId:''};
    return studioSet({...config,seed:freshSeed(config,[current,...panel.hooks],randomSeed())}).id;
  }
  $('newHook').onclick=()=>commit(panel.settings.vocal==='Studio'?
    {sessionId:nextSession(studio().id)}:{hook:nextLine(panel.settings.hook||auto())});
  for(let i=-6;i<=6;i++) $('takePitch').append(new Option(i?(i>0?'+':'')+i+' st':'Original',i));
  function notice(text,error=false) {
    hint.textContent=text;
    hint.classList.toggle('issue',error);
  }
  function choices(parent,items,select) {
    parent.replaceChildren(...items.map(value=>{
      const b=document.createElement('button');
      b.type='button';b.textContent=value;
      b.onclick=()=>{select(value);stopPreview();check();};
      return b;
    }));
  }
  const dictionary=Object.keys(vocabulary).sort();
  $('wordCount').textContent=dictionary.length;
  choices($('wordList'),dictionary,word=>{
    const existing=line();
    words.value=!existing || existing.split(' ').length>=5?word:existing+' '+word;
  });
  function check() {
    const recorded=source()==='Take', singer=source()==='Studio';
    $('voiceOptions').classList.toggle('studio',singer);
    $('studioFields').hidden=!singer;
    $('synthFields').hidden=$('toneField').hidden=source()!=='Synth';
    $('recordingFields').hidden=$('pitchField').hidden=!recorded;
    if(singer) {
      const {lines,shift,singer:who}=studio(picker.value);
      $('studioSinger').textContent=who.name;
      $('studioCredit').replaceChildren(...voiceCredit(who));
      // The song moves to the singer's key, unless it is told to stay put.
      $('studioPitch').textContent=shift && panel.settings.stages?.vocalkey===false?(shift>0?'+':'')+shift+' semitone'+(Math.abs(shift)===1?'':'s'):'Original pitch';
      $('studioLines').textContent=[...new Set(lines)].join(' · ');
    }
    const locked=!!recorder||loading;
    $('voiceSource').disabled=$('uploadVoice').disabled=locked;
    $('sing').disabled=loading;
    $('takeName').textContent=draft?draft.name+' · '+draft.duration.toFixed(2)+' s':'No take yet';
    const valid=recorded?!!draft:singer||validLine(line());
    $('applyVoice').disabled=$('previewVoice').disabled=locked||!valid;
    if(locked) return;
    if(recorded) {
      if(!draft) return notice('Choose a file or record with your microphone.');
      const steps=resolve({...panel.resolved(),vocal:'Take',takePitch:+$('takePitch').value},draft).takeSteps;
      if(steps>31.7) {
        $('applyVoice').disabled=$('previewVoice').disabled=true;
        return notice('This take exceeds two bars. Raise the pitch or shorten the take.',true);
      }
    } else if(!valid) {
      const unknown=line().split(' ').filter(w=>!Object.hasOwn(vocabulary,w));
      if(line() && unknown.length) return notice('Outside the word list — '+unknown.join(', ')+'. Choose a listed word or record your line.',true);
      return notice('Choose one to five words from the word list.',true);
    }
    notice({
      Sparse:'Leave longer instrumental passages between vocal lines.',
      Hook:singer?'The singer moves between a hook and answering lines.':'Let the instruments answer the main line.',
      Chops:'Use short vocal cuts to accent the groove.'
    }[$('delivery').value]+(session?' Changes land on the next bar.':''));
  }
  $('editVoice').onclick=$('hookText').onclick=()=>{
    panel.touch();
    draft=active;
    $('voiceSource').value=enabledSource();
    picker.replaceChildren(new Option('Auto · '+studio('').title,''),
      ...Object.entries(Object.groupBy(studioSets(panel.settings),item=>item.singer.name)).map(([name,items])=>{
        const group=document.createElement('optgroup');
        group.label=name;
        group.append(...items.sort((a,b)=>a.title<b.title?-1:1).map(item=>new Option(item.title,item.id)));
        return group;
      }));
    picker.value=panel.settings.sessionId;
    $('timbre').value=panel.settings.timbre;
    $('delivery').value=panel.settings.delivery;
    $('takePitch').value=panel.settings.takePitch;
    words.value=panel.settings.hook||auto();
    const first=lines.indexOf(auto())&~3;
    choices($('lineChoices'),lines.slice(first,first+4),value=>{words.value=value;});
    $('wordBank').open=false;
    check();editor.showModal();
  };
  $('suggest').onclick=()=>{words.value=nextLine(line());stopPreview();check();};
  $('suggestSession').onclick=()=>{picker.value=nextSession(studio(picker.value).id);stopPreview();check();};
  $('vocalForm').oninput=e=>{
    if(e.target!==$('voiceFile')) {stopPreview();check();}
  };
  function values() {
    return {vocal:source(),hook:source()==='Synth'?line():panel.settings.hook,
      sessionId:source()==='Studio'?picker.value:panel.settings.sessionId,
      takePitch:+$('takePitch').value,delivery:$('delivery').value,timbre:$('timbre').value};
  }
  function stopPreview() {
    previewId++;
    if(preview) {
      preview.stop();
      preview=null;
    }
    $('previewVoice').querySelector('span').textContent='Preview';
    $('previewVoice').querySelector('i').innerHTML=icon('play');
  }
  $('previewVoice').onclick=async()=>{
    if(preview) {stopPreview();return;}
    if(muted || !volume) {notice('Unmute the monitor and raise its volume to hear a preview.',true);return;}
    const id=++previewId;
    const own=!session;
    let ctx,job;
    try {
      preview={stop:()=>{}};
      $('previewVoice').querySelector('span').textContent='Preparing…';
      $('previewVoice').querySelector('i').innerHTML=icon('stop');
      ctx=session?.ctx||new AudioContext();
      await ctx.resume();
      // Use a hook and its reply so changing Phrasing is audible in Preview.
      const config=resolve({...panel.resolved(),...values(),loopBars:4,mix:{...panel.settings.mix,voice:83}},draft);
      const rate=ctx.sampleRate;
      const clip=config.vocal==='Take'?await draft.library.bank(rate):null;
      const [recordings,acoustic]=await Promise.all([voiceBank(config),loadedInstruments(rate)]);
      if(id!==previewId) {if(own) await ctx.close();return;}
      job=renderWorker();
      const wav=await new Promise((resolve,reject)=>{
        preview={stop:()=>resolve(null)};
        job.onmessage=e=>{if(typeof e.data!=='number') resolve(e.data);};
        job.onerror=reject;
        job.postMessage({rate,recordings,acoustic,take:clip,mask:256,filter:0,bars:config.vocal==='Studio'?4:config.delivery==='Sparse'?2:3,
          config:{...config,audition:true}});
      });
      const audio=wav && await ctx.decodeAudioData(await wav.arrayBuffer());
      if(id!==previewId) {if(own) await ctx.close();return;}
      const node=ctx.createBufferSource(), trim=ctx.createGain();
      node.buffer=audio;
      trim.gain.setValueAtTime(volume/100,ctx.currentTime);
      trim.gain.setValueAtTime(volume/100,ctx.currentTime+audio.duration-.05);
      trim.gain.linearRampToValueAtTime(0,ctx.currentTime+audio.duration);
      node.connect(trim).connect(ctx.destination);
      node.onended=()=>{
        if(own) ctx.close();
        if(preview===node) {preview=null;stopPreview();}
      };
      preview=node;node.start();
      $('previewVoice').querySelector('span').textContent='Stop preview';
      $('previewVoice').querySelector('i').innerHTML=icon('stop');
    } catch {
      if(own && ctx) ctx.close();
      if(id===previewId) {
        preview=null;stopPreview();
        notice('Preview unavailable. Try localhost or HTTPS.',true);
      }
    } finally { job?.terminate(); }
  };
  async function load(file,name) {
    stopPreview();
    const id=++generation;
    loading=true;check();notice('Preparing voice…');
    try {
      const library=takeLibrary();
      const audio=await library.load(file,session?.ctx.sampleRate||48000);
      if(id!==generation) return;
      draft={library,name,duration:audio.duration,tail:1-audio.cut/audio.left.length};
      $('takePitch').value=0;
      loading=false;check();
    } catch(error) {
      if(id!==generation) return;
      loading=false;check();
      notice(error.name==='Error'?error.message:'Could not read that recording. Try a short WAV.',true);
    }
  }
  $('uploadVoice').onclick=()=>$('voiceFile').click();
  $('voiceFile').onchange=e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(file) load(file,file.name);
  };
  function stopMic() {
    clearTimeout(timer);
    if(recorder?.state==='recording') recorder.stop();
    recorder?.stream.getTracks().forEach(t=>t.stop());
    recorder=null;
    press($('sing'),false);
    $('sing').querySelector('span').textContent='Record voice';
  }
  $('sing').onclick=async()=>{
    if(recorder) {stopMic();loading=true;check();return;}
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      notice('Microphone unavailable here. Try localhost or HTTPS, or load an audio file.',true);return;
    }
    stopPreview();
    const id=++generation;
    loading=true;check();notice('Waiting for microphone access…');
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==generation) {stream.getTracks().forEach(t=>t.stop());return;}
      const capture=recorder=new MediaRecorder(stream), chunks=[];
      capture.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
      capture.onstop=()=>{
        if(id!==generation) return;
        stopMic();
        load(new Blob(chunks,{type:capture.mimeType}),'Mic take');
      };
      capture.onerror=()=>{
        if(id!==generation) return;
        generation++;stopMic();loading=false;check();notice('Recording interrupted. Please try again.',true);
      };
      capture.start();
      loading=false;check();press($('sing'),true);
      $('sing').querySelector('span').textContent='Stop';
      notice('Recording… Stop when your line ends. Recording stops automatically after 3 seconds.');
      timer=setTimeout(()=>{stopMic();loading=true;check();},3000);
    } catch {
      stream?.getTracks().forEach(t=>t.stop());
      if(id!==generation) return;
      stopMic();loading=false;check();notice('Could not start the microphone. Check permission or load a file.',true);
    }
  };
  editor.onclose=()=>{
    generation++;loading=false;
    stopMic();stopPreview();draft=null;
  };
  $('vocalForm').onsubmit=async e=>{
    e.preventDefault();
    if($('applyVoice').disabled) return;
    const params=values(),id=++generation;
    if(params.vocal==='Take' && draft!==active) {
      loading=true;check();
      try {
        const audio=await draft.library.bank(session?.ctx.sampleRate||48000);
        if(id!==generation) return;
        active=draft;
        send({take:audio});
      } catch {
        loading=false;check();notice('Could not prepare that vocal. Try a short WAV.',true);return;
      }
    }
    commit(params);editor.close();
  };
  return {sync,resolve,bank:rate=>active?.library.bank(rate)||null};
}
