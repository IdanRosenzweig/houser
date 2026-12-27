'use strict';

// keep vocal choices outside the Custom sound. the original recording stays in memory and is decoded again at the export rate.
const vocabulary=voice_words();
const valid_line=line=>typeof line==='string' && line.length<=48 && line.split(' ').length<=5 && line.split(' ').every(word=>Object.hasOwn(vocabulary,word));

// who sang a recording and on what terms. those under CC BY ask to be named wherever the music is published.
const must_credit=who=>who.licence.startsWith('CC BY');

function voice_credit(who) {
  const link=document.createElement('a');
  link.href=who.url;
  link.target='_blank';
  link.rel='noopener';
  link.textContent='“'+who.work+'”';
  return [link,(who.by?' by '+who.by:'')+' · '+who.licence+(must_credit(who)?'. Credit the singer if you publish the track.':'. No credit needed.')];
}

// one of the control panel's controls (panel.js): it edits the vocal parameters and, like every control, takes the panel over when touched.
function vocal_editor(panel) {
  const editor=$('vocal_editor'), words=$('lyrics'), hint=$('voice_hint');
  const lines=hook_book(), picker=$('session_id');
  let active=null, draft=null, recorder=null, timer, loading=false, generation=0;
  let preview=null, preview_id=0;
  const source=()=>$('voice_source').value;
  const enabled_source=()=>panel.settings.vocal==='Off'?panel.settings.saved_vocal||'Studio':panel.settings.vocal;
  const line=()=>words.value.trim().toLowerCase().replace(/\s+/g,' ');
  const seed=()=>panel.seed();
  const auto=()=>hook_book(panel.settings.profile,seed());
  const studio=(session_id=panel.settings.session_id)=>studio_set({...panel.settings,session_id,seed:seed()});

  function resolve(config,item=active) {
    if (config.vocal==='Take') {
      if (!item) {
        return {...config,vocal:'Off'};
      }

      const steps=item.duration*config.bpm/15/2**(config.take_pitch/12);
      return {...config,take_steps:steps,cut_steps:item.tail*steps};
    }

    return config;
  }

  function sync() {
    panel.seed(true);
    const enabled=panel.settings.vocal!=='Off';
    press($('voice_switch'),enabled);
    $('voice_switch').title=enabled?'Switch to instrumental':'Enable vocals';
    const recorded=panel.settings.vocal==='Take', singer=panel.settings.vocal==='Studio';
    const title=!enabled?'Instrumental':singer?studio().title:recorded?active?.name||'Recording':cap(panel.settings.hook||auto());
    $('hook_text').textContent=title;
    $('hook_text').title=title+' · Edit vocals';
    $('hook_mode').textContent=enabled?(singer?studio().singer.name:recorded?'Recording':panel.settings.timbre)+' · '+panel.settings.delivery:'';
    $('new_hook').hidden=recorded || !enabled;
    $('cue_voice').hidden=$('cue_voice').disabled=!session || !enabled;
    for(const id of ['voice_switch','edit_voice','new_hook','hook_text']) $(id).disabled=busy;
    // how the singer is arranged. it is the recorded singer's arranger these controls reach, so they rest with a synth voice or a personal recording.
    const ctl=voice_controls(panel.settings), off=busy || !singer;
    for(const button of $('voice_parts').children) { press(button,!ctl.rest.includes(button.dataset.part)); button.disabled=off; }
    for(const button of $('voice_layers').children) { press(button,ctl[button.dataset.layer]); button.disabled=off; }
    $('voice_lines').value=ctl.lines;

    for(const id of ['Cuts','Echo']) {
      if ($('voice_'+id.toLowerCase())!==document.activeElement) {
        $('voice_'+id.toLowerCase()).value=ctl[id.toLowerCase()];
      }

      fill($('voice_'+id.toLowerCase()));
      $('voice_'+id.toLowerCase()).disabled=off;
    }

    singer_menu();
    $('voice_singer').value=ctl.singer;
    $('voice_lines').disabled=$('voice_singer').disabled=off;
    $('reset_voice').disabled=off || !panel.settings.voice;
    $('voice_note').hidden=singer;
    $('voice_note').textContent=singer?'':!enabled?'Turn Vocals on to arrange the singer.':'These arrange the recorded singer. Choose Recorded singer in Edit vocals to use them.';
    $('voice_controls').classList.toggle('idle',!singer);
  }

  // one change to the singer's arrangement. only what differs from the arranger's own choice is kept, and it lands on the next bar.
  function arrange(change) {
    const next={...voice_controls(panel.settings),...change}, plain=voice_controls(), kept={};

    for(const key in next) {
      if (JSON.stringify(next[key])!==JSON.stringify(plain[key])) {
        kept[key]=next[key];
      }
    }

    if (Object.keys(kept).length) {
      panel.settings.voice=kept;

    } else {
      delete panel.settings.voice;
    }

    panel.configure(false);
  }

  for(const button of $('voice_parts').children) button.onclick=()=>{
    const rest=voice_controls(panel.settings).rest, part=button.dataset.part;
    arrange({rest:rest.includes(part)?rest.filter(name=>name!==part):[...rest,part]});
  };

  for(const button of $('voice_layers').children) button.onclick=()=>arrange({[button.dataset.layer]:!voice_controls(panel.settings)[button.dataset.layer]});
  $('voice_lines').onchange=()=>arrange({lines:$('voice_lines').value});
  // another singer brings a hook of their own, so one chosen by name goes. those who suit the style stand first.
  let listed='';

  function singer_menu() {
    const {base}=panel.settings;

    if (listed===base) {
      return;
    }

    listed=base;
    const names=[[],[]];

    for(const set of studio_sets(panel.settings)) {
      const own=names[cast_fit(panel.settings,set)?0:1];

      if (!names.flat().includes(set.singer.name)) {
        own.push(set.singer.name);

      } else if (own===names[0] && names[1].includes(set.singer.name)) {
        own.push(...names[1].splice(names[1].indexOf(set.singer.name),1));
      }
    }

    $('voice_singer').replaceChildren(new Option('Auto',''),...['Suit '+base,'Suit other styles'].flatMap((label,i)=>{
      if (!names[i].length) {
        return [];
      }

      const group=document.createElement('optgroup');
      group.label=label;
      group.append(...names[i].sort().map(name=>new Option(name)));
      return [group];
    }));
  }

  $('voice_singer').onchange=()=>{
    panel.settings.session_id='';
    arrange({singer:$('voice_singer').value});
  };

  // a slider shows its value beside it and fills its track up to the thumb.
  function fill(slider) {
    $(slider.id+'_value').value=slider.value+'%';
    slider.style.setProperty('--value',100*slider.value/slider.max+'%');
  }

  for(const id of ['Cuts','Echo']) {
    $('voice_'+id.toLowerCase()).oninput=()=>fill($('voice_'+id.toLowerCase()));
    $('voice_'+id.toLowerCase()).onchange=()=>arrange({[id.toLowerCase()]:$('voice_'+id.toLowerCase()).valueAsNumber});
    $('voice_'+id.toLowerCase()).ondblclick=()=>arrange({[id.toLowerCase()]:100});
  }

  $('reset_voice').onclick=()=>arrange(voice_controls());

  function commit(values) {
    Object.assign(panel.settings,values,{voice_edited:true});
    panel.configure(false);
    send({vocal_cue:panel.settings.vocal!=='Off'});
  }

  $('cue_voice').onclick=()=>{
    panel.touch();
    press($('cue_voice'),true);
    send({vocal_cue:true});
  };

  $('voice_switch').onclick=()=>commit(panel.settings.vocal==='Off'?{vocal:enabled_source()}:{vocal:'Off',saved_vocal:panel.settings.vocal});

  function next_line(current) {
    const choices=lines.filter(s=>s!==current);
    return choices[random_seed()%choices.length];
  }

  function next_session(current) {
    // one made for this style that has not been sung lately. the full list is in the picker.
    const config={...panel.settings,session_id:''};
    return studio_set({...config,seed:fresh_seed(config,[current,...panel.hooks],random_seed(),undefined,panel.voices_here())}).id;
  }

  $('new_hook').onclick=()=>commit(panel.settings.vocal==='Studio'?{session_id:next_session(studio().id)}:{hook:next_line(panel.settings.hook||auto())});
  for(let i=-6;i<=6;i++) $('take_pitch').append(new Option(i?(i>0?'+':'')+i+' st':'Original',i));

  function notice(text,error=false) {
    hint.textContent=text;
    hint.classList.toggle('issue',error);
  }

  function choices(parent,items,select) {
    parent.replaceChildren(...items.map(value=>{
      const b=document.createElement('button');
      b.type='button';
      b.textContent=value;
      b.onclick=()=>{select(value);stop_preview();check();};
      return b;
    }));
  }

  const dictionary=Object.keys(vocabulary).sort();
  $('word_count').textContent=dictionary.length;

  choices($('word_list'),dictionary,word=>{
    const existing=line();
    words.value=!existing || existing.split(' ').length>=5?word:existing+' '+word;
  });

  function check() {
    const recorded=source()==='Take', singer=source()==='Studio';
    $('voice_options').classList.toggle('studio',singer);
    $('studio_fields').hidden=!singer;
    $('synth_fields').hidden=$('tone_field').hidden=source()!=='Synth';
    $('recording_fields').hidden=$('pitch_field').hidden=!recorded;

    if (singer) {
      const {lines,shift,singer:who}=studio(picker.value);
      $('studio_singer').textContent=who.name;
      $('studio_credit').replaceChildren(...voice_credit(who));
      // the song moves to the singer's key, unless it is told to stay put.
      $('studio_pitch').textContent=shift && panel.settings.stages?.vocalkey===false?(shift>0?'+':'')+shift+' semitone'+(Math.abs(shift)===1?'':'s'):'Original pitch';
      $('studio_lines').textContent=[...new Set(lines)].join(' · ');
    }

    const locked=!!recorder||loading;
    $('voice_source').disabled=$('upload_voice').disabled=locked;
    $('sing').disabled=loading;
    $('take_name').textContent=draft?draft.name+' · '+draft.duration.toFixed(2)+' s':'No take yet';
    const valid=recorded?!!draft:singer||valid_line(line());
    $('apply_voice').disabled=$('preview_voice').disabled=locked||!valid;

    if (locked) {
      return;
    }

    if (recorded) {
      if (!draft) {
        return notice('Choose a file or record with your microphone.');
      }

      const steps=resolve({...panel.resolved(),vocal:'Take',take_pitch:+$('take_pitch').value},draft).take_steps;

      if (steps>31.7) {
        $('apply_voice').disabled=$('preview_voice').disabled=true;
        return notice('This take exceeds two bars. Raise the pitch or shorten the take.',true);
      }

    } else if (!valid) {
      const unknown=line().split(' ').filter(w=>!Object.hasOwn(vocabulary,w));

      if (line() && unknown.length) {
        return notice('Outside the word list — '+unknown.join(', ')+'. Choose a listed word or record your line.',true);
      }

      return notice('Choose one to five words from the word list.',true);
    }

    notice({
      Sparse:'Leave longer instrumental passages between vocal lines.',
      Hook:singer?'The singer moves between a hook and answering lines.':'Let the instruments answer the main line.',
      Chops:'Use short vocal cuts to accent the groove.'
    }[$('delivery').value]+(session?' Changes land on the next bar.':''));
  }

  $('edit_voice').onclick=$('hook_text').onclick=()=>{
    panel.touch();
    leave();
    draft=active;
    $('voice_source').value=enabled_source();

    const by_singer=new Map();

    for(const item of studio_sets(panel.settings)) {
      by_singer.set(item.singer.name,[...(by_singer.get(item.singer.name)||[]),item]);
    }

    picker.replaceChildren(new Option('Auto · '+studio('').title,''),...[...by_singer].map(([name,items])=>{
      const group=document.createElement('optgroup');
      group.label=name;
      group.append(...items.sort((a,b)=>a.title<b.title?-1:1).map(item=>new Option(item.title,item.id)));
      return group;
    }));

    picker.value=panel.settings.session_id;
    $('timbre').value=panel.settings.timbre;
    $('delivery').value=panel.settings.delivery;
    $('take_pitch').value=panel.settings.take_pitch;
    words.value=panel.settings.hook||auto();
    const first=lines.indexOf(auto())&~3;
    choices($('line_choices'),lines.slice(first,first+4),value=>{words.value=value;});
    $('word_bank').open=false;
    check();
    editor.showModal();
  };

  $('suggest').onclick=()=>{words.value=next_line(line());stop_preview();check();};
  $('suggest_session').onclick=()=>{picker.value=next_session(studio(picker.value).id);stop_preview();check();};

  $('vocal_form').oninput=e=>{
    if (e.target!==$('voice_file')) {
      stop_preview();
      check();
    }
  };

  function values() {
    return {
      vocal:source(),
      hook:source()==='Synth'?line():panel.settings.hook,
      session_id:source()==='Studio'?picker.value:panel.settings.session_id,
      take_pitch:+$('take_pitch').value,
      delivery:$('delivery').value,
      timbre:$('timbre').value
    };
  }

  function stop_preview() {
    preview_id++;

    if (preview) {
      preview.stop();
      preview=null;
    }

    $('preview_voice').querySelector('span').textContent='Preview';
    $('preview_voice').querySelector('i').innerHTML=icon('play');
  }

  $('preview_voice').onclick=async()=>{
    if (preview) {
      stop_preview();
      return;
    }

    if (muted || !volume) {
      notice('Unmute the monitor and raise its volume to hear a preview.',true);
      return;
    }

    const id=++preview_id;
    const own=!session;
    let ctx,job;

    try {
      preview={stop:()=>{}};
      $('preview_voice').querySelector('span').textContent='Preparing…';
      $('preview_voice').querySelector('i').innerHTML=icon('stop');
      ctx=session?.ctx||new AudioContext();
      await ctx.resume();
      // use a hook and its reply so changing Phrasing is audible in Preview.
      const config=resolve({...panel.resolved(),...values(),loop_bars:4,mix:{...panel.settings.mix,voice:83}},draft);
      const rate=ctx.sampleRate;
      const clip=config.vocal==='Take'?await draft.library.bank(rate):null;
      const [recordings,acoustic]=await Promise.all([voice_bank(config),loaded_instruments(rate)]);

      if (id!==preview_id) {
        if (own) {
          await ctx.close();
        }

        return;
      }

      job=render_worker();

      const wav=await new Promise((resolve,reject)=>{
        preview={stop:()=>resolve(null)};

        job.onmessage=e=>{
          if (typeof e.data!=='number') {
            resolve(e.data);
          }
        };

        job.onerror=reject;
        job.postMessage({rate,recordings,acoustic,take:clip,mask:256,filter:0,bars:config.vocal==='Studio'?4:config.delivery==='Sparse'?2:3,config:{...config,audition:true}});
      });

      const audio=wav && await ctx.decodeAudioData(await wav.arrayBuffer());

      if (id!==preview_id) {
        if (own) {
          await ctx.close();
        }

        return;
      }

      const node=ctx.createBufferSource(), trim=ctx.createGain();
      node.buffer=audio;
      trim.gain.setValueAtTime(volume/100,ctx.currentTime);
      trim.gain.setValueAtTime(volume/100,ctx.currentTime+audio.duration-.05);
      trim.gain.linearRampToValueAtTime(0,ctx.currentTime+audio.duration);
      node.connect(trim).connect(ctx.destination);

      node.onended=()=>{
        if (own) {
          ctx.close();
        }

        if (preview===node) {
          preview=null;
          stop_preview();
        }
      };

      preview=node;
      node.start();
      $('preview_voice').querySelector('span').textContent='Stop preview';
      $('preview_voice').querySelector('i').innerHTML=icon('stop');
    } catch {
      if (own && ctx) {
        ctx.close();
      }

      if (id===preview_id) {
        preview=null;
        stop_preview();
        notice('Preview unavailable. Try localhost or HTTPS.',true);
      }
    } finally { job?.terminate(); }
  };

  async function load(file,name) {
    stop_preview();
    const id=++generation;
    loading=true;
    check();
    notice('Preparing voice…');

    try {
      const library=take_library();
      const audio=await library.load(file,session?.ctx.sampleRate||48000);

      if (id!==generation) {
        return;
      }

      draft={library,name,duration:audio.duration,tail:1-audio.cut/audio.left.length};
      $('take_pitch').value=0;
      loading=false;
      check();
    } catch(error) {
      if (id!==generation) {
        return;
      }

      loading=false;
      check();
      notice(error.name==='Error'?error.message:'Could not read that recording. Try a short WAV.',true);
    }
  }

  $('upload_voice').onclick=()=>$('voice_file').click();

  $('voice_file').onchange=e=>{
    const file=e.target.files[0];
    e.target.value='';

    if (file) {
      load(file,file.name);
    }
  };

  function stop_mic() {
    clearTimeout(timer);

    if (recorder?.state==='recording') {
      recorder.stop();
    }

    recorder?.stream.getTracks().forEach(t=>t.stop());
    recorder=null;
    sound_session('playback');
    press($('sing'),false);
    $('sing').querySelector('span').textContent='Record voice';
  }

  $('sing').onclick=async()=>{
    if (recorder) {
      stop_mic();
      loading=true;
      check();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      notice('Microphone unavailable here. Try localhost or HTTPS, or load an audio file.',true);
      return;
    }

    stop_preview();
    const id=++generation;
    loading=true;
    check();
    notice('Waiting for microphone access…');
    let stream;

    try {
      sound_session('play-and-record');
      stream=await navigator.mediaDevices.getUserMedia({audio:true});

      if (id!==generation) {
        stream.getTracks().forEach(t=>t.stop());
        return;
      }

      const capture=recorder=new MediaRecorder(stream), chunks=[];

      capture.ondataavailable=e=>{
        if (e.data.size) {
          chunks.push(e.data);
        }
      };

      capture.onstop=()=>{
        if (id!==generation) {
          return;
        }

        stop_mic();
        load(new Blob(chunks,{type:capture.mimeType}),'Mic take');
      };

      capture.onerror=()=>{
        if (id!==generation) {
          return;
        }

        generation++;
        stop_mic();
        loading=false;
        check();
        notice('Recording interrupted. Please try again.',true);
      };

      capture.start();
      loading=false;
      check();
      press($('sing'),true);
      $('sing').querySelector('span').textContent='Stop';
      notice('Recording… Stop when your line ends. Recording stops automatically after 3 seconds.');
      timer=setTimeout(()=>{stop_mic();loading=true;check();},3000);
    } catch {
      stream?.getTracks().forEach(t=>t.stop());

      if (id!==generation) {
        return;
      }

      stop_mic();
      loading=false;
      check();
      notice('Could not start the microphone. Check permission or load a file.',true);
    }
  };

  function leave() {
    generation++;
    loading=false;
    stop_mic();
    stop_preview();
    draft=null;
  }

  // the browser may tell of a closed window only after it has been opened again.
  editor.onclose=()=>{
    if (!editor.open) {
      leave();
    }
  };

  $('vocal_form').onsubmit=async e=>{
    e.preventDefault();

    if ($('apply_voice').disabled) {
      return;
    }

    const params=values(),id=++generation;

    if (params.vocal==='Take' && draft!==active) {
      loading=true;
      check();

      try {
        const audio=await draft.library.bank(session?.ctx.sampleRate||48000);

        if (id!==generation) {
          return;
        }

        active=draft;
        send({take:audio});
      } catch {
        loading=false;
        check();
        notice('Could not prepare that vocal. Try a short WAV.',true);
        return;
      }
    }

    commit(params);
    editor.close();
  };

  return {sync,resolve,bank:rate=>active?.library.bank(rate)||null};
}
