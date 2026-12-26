'use strict';

// the chart runs on the UI thread. its source is the score's phrase snapshot, independent of the output analyser, monitor volume and master processing.
function composition_view(panel) {
  const find=selector=>panel.querySelector(selector);
  const needle=find('.needle'), follow=find('#follow_score');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pitch=n=>keys[n%12]+(Math.floor(n/12)-1);
  const voice_bus=channels.indexOf('voice');
  // a recorded phrase has timing and a cut name, but no scored pitch.
  const lyric=e=>e.note?e.name+' '+pitch(e.note):e.name;
  const ticks=['1','e','&','a','2','e','&','a','3','e','&','a','4','e','&','a'];
  const step_name=step=>Math.floor(step/4)+1+(step%4?ticks[step]:'');

  const element=(tag,text,cls)=>{
    const el=document.createElement(tag);

    if (text!==undefined) {
      el.textContent=text;
    }

    if (cls) {
      el.className=cls;
    }

    return el;
  };

  const sound_name=name=>name.replace(/(Kick|Clap)$/,' $1').replace(/([a-z])([A-Z])/g,'$1 $2');
  const event_name=e=>e.bus===voice_bus?lyric(e):e.note?pitch(e.note):sound_name(e.name);
  const limits=[0.75,0.58,0.32,0.25];
  let current=null, score=null, cache_key, pinned=null, rendered=null, selected=4;
  let animation=null, selected_bar=0, samples={}, silent=[];

  const bar_buttons=Array.from({length:8},(_,index)=>{
    const button=element('button');
    button.append(element('small',index+1),element('span'));

    button.onclick=()=>{
      pinned=index;
      draw();
    };

    find('#chord_map').append(button);
    return button;
  });

  const tick_labels=ticks.map(text=>{
    const label=element('span',text);
    find('#subdivisions').append(label);
    return label;
  });

  const rows=channels.map((channel,bus)=>{
    const button=element('button',undefined,'lane');
    const label=element('span',undefined,'lane_title');
    const sound=element('small');
    label.append(element('b',cap(channel)),sound);
    const track=element('span',undefined,'lane_events');
    button.style.setProperty('--lane','var(--channel-'+bus+')');
    button.append(label,track);
    button.onclick=()=>{ selected=bus; details(); };
    button.title='Inspect '+channel;
    find('#lanes').append(button);
    return {button,track,sound,events:[]};
  });

  // the minimal view: the band in five parts, one mark for each strike, chord or note, and the words she sings.
  const parts=[['Drums',[0,1,2,3]],['Bass',[4]],['Chords',[5,7]],['Lead',[6]],['Voice',[voice_bus]]].map(([name,buses])=>{
    const row=element('div',undefined,'mini_lane'), track=element('span',undefined,'lane_events');
    row.style.setProperty('--lane','var(--channel-'+buses[0]+')');
    row.append(element('b',name),track);
    find('#mini_lanes').append(row);
    return {row,track,buses};
  });

  function draw_part({track,buses},bar) {
    const marks=new Map();

    for(const e of bar.events) {
      if (!buses.includes(e.bus)) {
        continue;
      }

      const x=e.step+e.lag*bar.bpm/15, drum=e.bus<4, id=e.bus+'/'+e.step;
      const width=drum?.42:Math.min(16-x,e.gate), old=marks.get(id);

      if (old) {
        old.width=Math.max(old.width,width);
        continue;
      }

      marks.set(id,{e,x,width,drum});
    }

    track.replaceChildren(...Array.from(marks.values(),({e,x,width,drum})=>{
      const mark=element('span',undefined,drum?'mini_strike':e.bus===7?'mini_pad':'mini_note');
      mark.dataset.bus=e.bus;
      mark.style.left=100*x/16+'%';
      mark.style.width=100*width/16+'%';

      if (drum) {
        mark.style.top=[76,50,24,50][e.bus]+'%';
        mark.style.background='var(--channel-'+e.bus+')';
      }

      if (e.bus===voice_bus) {
        mark.classList.add('word');
        mark.dataset.word=e.name;
      }

      return mark;
    }));

    if (buses.includes(voice_bus)) {
      fit_words(track);
    }
  }

  follow.onclick=()=>{
    pinned=pinned===null?selected_bar:null;
    update(current);
  };

  function instrument(bar,bus,events) {
    if (bus===0&&samples.Kick || bus===1&&samples.Clap || bus===2&&(samples.Open||samples.Closed)) {
      return 'Sample';
    }

    if (bus<2) {
      return (events.find(e=>e.name.endsWith(bus?'Clap':'Kick'))?.name||'').replace(/Kick|Clap$/,'')||score.kit;
    }

    if (bus<4) {
      return bus===2?'Hats':'Percussion';
    }

    if (bus===voice_bus) {
      return !events.length?'':events[0].note?'Synth':['Take','Chop'].includes(events[0].name)?'Take':'Singer';
    }

    return events[0]?.name||[score.low,score.keysound,bar.lead,'Pad'][bus-4];
  }

  // stack simultaneous notes. a drum's height conveys the relative force of its strike. for pitched parts the horizontal length is the note gate.
  function draw_track(row,bar,bus) {
    const events=row.events=bar.events.filter(e=>e.bus===bus);
    const sound=instrument(bar,bus,events);
    row.sound.textContent=sound!=='Sample'&&[2,3,7].includes(bus)?'':sound;
    const marks=document.createDocumentFragment();
    const by_step=new Map();

    for(const e of events) {
      if (!by_step.has(e.step)) {
        by_step.set(e.step,[]);
      }

      by_step.get(e.step).push(e);
    }

    for(const group of by_step.values()) {
      group.sort((a,b)=>b.note-a.note);

      for(const [index,e] of group.entries()) {
        const offset=e.lag*bar.bpm/15;
        const x=e.step+offset;
        const drum=bus<4, voice=bus===voice_bus, stack=group.length>1;
        const width=drum?0.42:Math.min(16-x,e.gate);
        const mark=element('span',undefined,drum?'strike':stack?'voicing':'note_block');
        mark.style.left=(100*x/16)+'%';
        mark.style.width=(100*width/16)+'%';
        const sample=e.name.endsWith('Kick')?'Kick':e.name.endsWith('Clap')?'Clap':e.name;
        const name=drum?samples[sample]||sound_name(e.name):event_name(e);

        if (drum) {
          mark.style.height=Math.round(5+Math.min(1,e.level/limits[bus])*13)+'px';

          if (stack) {
            mark.style.top=(index?66:32)+'%';
          }

        } else if (stack) {
          mark.style.top=(50+(index-(group.length-1)/2)*17)+'%';

        } else {
          const center=bus===4?39:voice?60:72;

          if (e.note) {
            mark.style.top=(50-Math.max(-14,Math.min(14,(e.note-center)*1.1)))+'%';
          }

          if (voice) {
            mark.classList.add('word');
            mark.dataset.word=e.name;

          } else if (width>=0.83) {
            mark.append(element('span',name));
          }

          if (e.slide) {
            mark.classList.add('glide');
          }
        }

        mark.title=step_name(e.step)+' · '+name+(drum||voice?'':' · '+e.name)+' · +'+Math.round(e.lag*1000)+' ms';
        marks.append(mark);
      }
    }

    row.track.replaceChildren(marks);

    if (bus===voice_bus) {
      fit_words(row.track);
    }

    const description=events.length?Array.from(by_step.values(),group=>step_name(group[0].step)+' '+group.map(event_name).join(' ')).join(', '):'Rest';
    row.button.setAttribute('aria-label',[cap(channels[bus]),sound,description].filter(Boolean).join(' · '));
  }

  // short cuts on narrow displays keep their full label in the inspector.
  function fit_words(track) {
    const width=track.clientWidth;

    for(const mark of track.querySelectorAll('.word')) {
      const word=mark.dataset.word;
      const fits=parseFloat(mark.style.width)*width/100>=word.length*6.2+4;
      mark.textContent=fits?word:'';
    }
  }

  for(const track of [rows[voice_bus].track,parts.at(-1).track]) new ResizeObserver(()=>fit_words(track)).observe(track);

  function details() {
    rows.forEach(({button},i)=>press(button,i===selected));
    const row=rows[selected], events=row.events;
    const info=find('#event_info');
    const caption=element('strong',cap(channels[selected]));
    const group=element('span',undefined,'event_list');

    if (!events.length) {
      group.textContent='Rest this bar';
    }

    const steps=new Map();

    for(const event of events) {
      const label=event.bus<4?event_name(event).replace(/^(Soft|Classic|Hard|Jack) /,''):event_name(event);

      if (!steps.has(event.step)) {
        steps.set(event.step,[]);
      }

      steps.get(event.step).push(label);
    }

    for(const [step,notes] of steps) {
      const cell=element('span');
      cell.append(element('small',step_name(step)),notes.join(' '));
      group.append(cell);
    }

    info.replaceChildren(caption,group);

    if (group.scrollWidth>group.clientWidth) {
      group.tabIndex=0;
    }
  }

  function set_mix(mask,mix) {
    rows.forEach(({button},i)=>{
      const muted=!(mask&(1<<i))||mix[channels[i]]===0;
      button.classList.toggle('silent',muted);
      button.title='Inspect '+channels[i]+(muted?' · muted in mix':'');
    });

    silent=channels.map((name,i)=>!(mask&(1<<i))||mix[name]===0);
    show_silent();
  }

  function show_silent() {
    for(const {row,track,buses} of parts) {
      row.classList.toggle('silent',buses.every(bus=>silent[bus]));
      for(const mark of track.children) mark.classList.toggle('unheard',!!silent[mark.dataset.bus]);
    }
  }

  function set_samples(names) {
    if (JSON.stringify(names)===JSON.stringify(samples)) {
      return;
    }

    samples=names;
    rendered=null;

    if (current) {
      draw();
    }
  }

  function cursor() {
    animation=null;

    if (needle.hidden || !current) {
      return;
    }

    const {session,info}=current;
    const seconds=session.ctx.currentTime-session.clock_start-info.elapsed;
    const fraction=reduced.matches?0:Math.min(1,Math.max(0,seconds*info.bpm/60));
    needle.style.setProperty('--position',(info.beat+fraction)*25+'%');

    if (!reduced.matches) {
      animation=requestAnimationFrame(cursor);
    }
  }

  function draw() {
    const {session,info}=current;
    const live_bar=(info?.bar||1)-1;
    selected_bar=pinned??live_bar;
    const bar=score.bars[selected_bar];
    const tracking=pinned===null;
    press(follow,tracking);
    follow.title=tracking?'Pin this bar for inspection':'Follow playback';

    bar_buttons.forEach((button,i)=>{
      press(button,i===selected_bar);
      button.classList.toggle('playing',!!info&&i===live_bar&&score.id===info.score_state.id);
    });

    find('#score_source').textContent=(pinned!==null?'Pinned':session?'Groove '+(info?.groove||1):'Preview')+' · Seed '+score.seed;

    if (rendered!==bar) {
      rendered=bar;
      find('#score_heading').textContent='Bar '+bar.bar;
      find('#score_position').textContent=bar.section+' · '+chord_label(bar);
      find('#score_notes').textContent=bar.notes.map(pitch).join('  ');
      rows.forEach((row,i)=>draw_track(row,bar,i));
      for(const part of parts) draw_part(part,bar);
      show_silent();
      details();
    }

    const moving=tracking&&!!info;
    tick_labels.forEach((label,i)=>label.classList.toggle('active',moving&&(i>>2)===info.beat));
    needle.hidden=!moving;

    if (animation!==null) {
      cancelAnimationFrame(animation);
    }

    cursor();
  }

  function update(next) {
    const {session,config,info}=next;
    const id=info?.score_state.id;

    if (current?.session!==session) {
      pinned=null;
      cache_key=undefined;
    }

    current=next;

    const key=id===undefined?JSON.stringify([
      config.seed,config.profile,config.tonic,config.scale,
      config.bpm,config.kit,config.grid,config.energy,config.swing,config.harmony,config.bass_pattern,
      config.low,config.keysound,config.instrument,config.melody,config.variants,
      config.vocal,config.session_id,config.hook,config.delivery,config.timbre,config.take_steps,config.cut_steps
    ]):id;

    if (key!==cache_key && (!session || pinned===null || !score)) {
      cache_key=key;
      score={id,bars:composition_bars(config,info),seed:config.seed,kit:config.kit,low:config.low,keysound:config.keysound};

      // the event starts on the first bar. show its continuation on the following bar without sending a second trigger to audio or MIDI.
      for(const [i,bar] of score.bars.entries()) {
        const next=score.bars[i+1];

        if (!next) {
          break;
        }

        for(const event of bar.events) {
          if (event.bus!==voice_bus || event.note) {
            continue;
          }

          const carry=event.step+event.gate+event.lag*bar.bpm/15-16;

          if (carry>0) {
            next.events.unshift({...event,name:event.name==='Take'?'Held':event.name,step:0,lag:0,gate:carry*next.bpm/bar.bpm});
          }
        }
      }

      find('#score_recipe').textContent=config.harmony+' harmony · '+config.bass_pattern+' bass · '+config.melody+' lead';

      bar_buttons.forEach((button,i)=>{
        const bar=score.bars[i];
        const chord=chord_label(bar);
        const [symbol,bass]=chord.split('/');
        button.lastElementChild.textContent=symbol;

        if (bass) {
          button.lastElementChild.append(element('span','/'+bass,'slash_bass'));
        }

        const words=bar.events.filter(e=>e.bus===voice_bus).map(e=>e.name);
        button.classList.toggle('has_voice',words.length>0);
        button.title='Bar '+bar.bar+' · '+bar.section+' · '+chord+' · '+bar.notes.map(pitch).join(' ')+(words.length?' · Voice · '+words.join(' '):'');
        button.setAttribute('aria-label',button.title);
      });
    }

    set_mix(next.mask,next.mix);
    draw();
  }

  function hide() {
    if (current===null) {
      return;
    }

    if (animation!==null) {
      cancelAnimationFrame(animation);
    }

    animation=current=score=rendered=pinned=null;
    cache_key=undefined;
  }

  const set_detail=full=>panel.classList.toggle('minimal',!full);
  return {update,hide,set_mix,set_samples,set_detail};
}
