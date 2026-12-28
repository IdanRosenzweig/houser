'use strict';

// the AI DJ, apart from the page: what a connected model is told about Houser, what it may answer, how an answer becomes tracks, how the question is put to a model over HTTP, and the conductor that keeps the set list between the model and the engine.
// nothing here touches the page or the engine, so the tests run all of it against a scripted model.
//
// a model decides in words and a few numbers and never reaches the engine.
// its answer is a set list.
// each entry names a style and whatever the model wants set differently on the control panel, and ai_config() makes of it the config a person's hands would make.
// the AI mode in modes.js plays the list.

// where a model can be reached.
// two wire formats cover them: Anthropic's Messages API, and the chat completions format that local servers (Ollama, LM Studio, llama.cpp) and most hosted ones speak.
const ai_providers={
  Claude:{
    label:'Claude',
    api:'anthropic',
    endpoint:'https://api.anthropic.com',
    model:'claude-opus-5-6',
    models:['claude-opus-5-6','claude-sonnet-5-6','claude-haiku-5-5','claude-fable-5-2'],
    key:'required'
  },
  Ollama:{label:'Ollama, on this computer',api:'openai',endpoint:'http://localhost:11434/v1',model:'',models:[],key:'none'},
  'LM Studio':{label:'LM Studio, on this computer',api:'openai',endpoint:'http://localhost:1234/v1',model:'',models:[],key:'none'},
  Other:{label:'Other, OpenAI-compatible',api:'openai',endpoint:'',model:'',models:[],key:'optional'}
};

// a saved connection, with anything that is not one left out.
function ai_connection(saved) {
  const provider=Object.hasOwn(ai_providers,saved?.provider)?saved.provider:'Claude', preset=ai_providers[provider];
  const text=(value,fallback)=>typeof value==='string' && value.trim()?value.trim():fallback;
  return {provider,endpoint:text(saved?.endpoint,preset.endpoint),model:text(saved?.model,preset.model),key:preset.key==='none'?'':text(saved?.key,'')};
}

// what a connection still lacks before a question can be sent, or ''.
function ai_missing(c) {
  let address;
  try { address=new URL(c.endpoint); } catch {}

  if (!address || !/^https?:$/.test(address.protocol)) {
    return 'Enter the address of the model, starting with http:// or https://.';
  }

  if (!c.model) {
    return 'Enter the name of the model.';
  }

  if (ai_providers[c.provider].key==='required' && !c.key) {
    return 'Enter an API key.';
  }

  return '';
}

// Claude models that can hand a declined request to another model.
const ai_fallbacks=['claude-fable-5-2','claude-fable-5-1','claude-opus-5-6','claude-opus-5-5','claude-opus-5','claude-sonnet-5-6','claude-sonnet-5-5'];
const ai_headers=c=>ai_providers[c.provider].api==='anthropic'? {'x-api-key':c.key,'anthropic-version':'2026-10-21','anthropic-dangerous-direct-browser-access':'true'}: c.key?{authorization:'Bearer '+c.key}:{};
const ai_base=c=>c.endpoint.replace(/\/+$/,'');

// one question as an HTTP request: {url, headers, body}.
// each question stands alone, so no earlier turn has to be replayed. plain: leave out what an older model or a stricter server may refuse.
function ai_request(c,system,user,plain=false) {
  const headers={'content-type':'application/json',...ai_headers(c)};

  if (ai_providers[c.provider].api==='anthropic') {
    const body={model:c.model,max_tokens:16000,system,messages:[{role:'user',content:user}]};

    if (!plain) {
      body.output_config={effort:'medium'};

      if (ai_fallbacks.includes(c.model)) {
        headers['anthropic-beta']='server-side-fallback-2026-07-01';
        body.fallbacks='default';
      }
    }

    return {url:ai_base(c).replace(/\/v1$/,'')+'/v1/messages',headers,body};
  }

  return {url:ai_base(c)+'/chat/completions',headers,body:{model:c.model,stream:false,messages:[{role:'system',content:system},{role:'user',content:user}]}};
}

// the models a connection offers: {url, headers} of the request, and the names in its answer.
function ai_models_request(c) {
  const anthropic=ai_providers[c.provider].api==='anthropic';
  return {url:anthropic?ai_base(c).replace(/\/v1$/,'')+'/v1/models':ai_base(c)+'/models',headers:ai_headers(c)};
}

const ai_model_names=body=>(Array.isArray(body?.data)?body.data:[]).map(model=>model?.id).filter(id=>typeof id==='string');

// the text of a model's answer, or an error that says what went wrong in words a person can act on.
function ai_reply(c,status,body) {
  if (status<200 || status>=300) {
    const said=body?.error?.message || (typeof body?.error==='string'?body.error:'') || (typeof body==='string'?body:'');
    const hint=status===401 || status===403?' Check the API key.':status===404?' Check the address and the name of the model.':status===429?' The model is busy or over its limit.':'';
    throw new Error('The model answered with error '+status+(said?': '+String(said).trim().slice(0,240):'.')+hint);
  }

  if (ai_providers[c.provider].api==='anthropic') {
    if (body?.stop_reason==='refusal') {
      throw new Error('The model declined this request.');
    }

    const text=(Array.isArray(body?.content)?body.content:[]).filter(block=>block?.type==='text').map(block=>block.text).join('');

    if (!text.trim()) {
      throw new Error(body?.stop_reason==='max_tokens'?'The model ran out of room before it answered.':'The model sent no answer.');
    }

    return text;
  }

  const content=body?.choices?.[0]?.message?.content;
  const text=Array.isArray(content)?content.map(part=>part?.text||'').join(''):typeof content==='string'?content:'';

  if (!text.trim()) {
    throw new Error('The model sent no answer.');
  }

  return text;
}

// -- what the model is told ------------------------------------------------
const ai_styles={
  'Deep House':'warm electric piano chords over a round bass',
  'Piano House':'the piano is the tune; bright and uplifting',
  'Afro House':'hand drums in front, a bass under them, the rest is air',
  'Garage':'organ bass, shuffled hats, short stabs and a singer',
  'Acid House':'drums and a 303 line that never stops, with a voice passing through',
  'Tech House':'kick, bass and tops, with a stab now and then',
  'Tropical House':'a tune on mallets and flute in front of light drums',
  'Pop House':'the vocal leads, and the piano and a synth answer',
  'Disco House':'octave bass, wah guitar and horns in a loop that opens through a filter',
  'Latin House':'a piano montuno, congas and clave over a syncopated bass',
  'Melodic House':'a rolling arpeggio over long pads, with long breakdowns; emotional',
  'Bass House':'a growling, talking bass is the riff over hard drums; few chords'
};

// the names a model uses for the controls, as the page labels them, and the parameters they set.
const ai_numbers={
  tempo:['bpm',100,145],
  energy:['energy',0,100],
  swing:['swing',0,40],
  tone:['tone',0,100],
  pump:['pump',0,100],
  reverb:['space',0,100],
  delay:['echo',0,100],
  width:['width',0,100],
  drop_power:['drop_power',0,100]
};

const ai_picks={
  scale:'scale',
  kit:'kit',
  bass:'low',
  bass_rhythm:'bass_pattern',
  chords:'keysound',
  harmony:'harmony',
  lead:'instrument',
  melody:'melody',
  arrangement:'arrangement',
  drops:'drop_every',
  drop_style:'drop_style',
  drop_length:'drop_bars',
  build_length:'drop_build'
};

const ai_options=id=>({...choices,...drop_choices})[ai_picks[id]];
const ai_voice_parts=['Groove','Hook','Break','Build','Drop'];

function ai_guide() {
  const list=id=>ai_options(id).join(', ');
  const styles=Object.entries(presets).map(([name,p])=>'  '+name+': '+p.bpm+' BPM, energy '+p.energy+', '+p.kit+' kit, voice family '+family_kin(p.profile).join(' or ')+', voices that suit it: '+[...new Set(studio_sets({}).filter(set=>cast_fit({base:name},set)).map(set=>set.singer.name))].join(', ')+'. '+(ai_styles[name]||'')).join('\n');
  const hooks=studio_sets({}).map(set=>set.id+' "'+set.title+'" ['+set.profiles.join(' ')+'], '+set.singer.name).join('; ');

  return `You are the DJ of Houser, a house music generator that runs in a web browser. Houser composes and plays every track itself. You choose which track comes next and how it is set up on Houser's control panel. Houser then mixes from the playing track into yours over four bars, at the right moment. You are asked again whenever the set list runs short or the listener says something.

Follow the listener's brief: its order ("first this, then that"), its durations and what it rules out. With no brief, shape a set of your own: start somewhere, build, release, and do not play the same style twice in a row.

A style is a kind of house music. A place or an event in the brief, such as a beach, a club or a party, is a mood and not a style: choose the styles, energy, tempo and drops that suit it.

Answer with one JSON object and nothing else:
{"say":"...","plan":"...","now":false,"tracks":[{"style":"...","seconds":90,"why":"..."}]}

say: one short sentence for the listener about what you are doing.
plan: notes to yourself, under 80 words. They come back with the next question and are your only memory besides the list of tracks played. Keep in them where the set is in the brief, what should come next and when.
now: true to leave the playing track at once, by a four-bar mix, and not at its planned end. Use it when the listener has just asked for a change they will want to hear straight away.
tracks: the next 2 to 4 tracks, in order.

A track needs only "style". Every style has good settings of its own, so set a field only when you want something different from the style, and leave out the rest.

style: one of
${styles}
seconds: how long the track plays before the next is mixed in: ${track_lengths.join(', ')}. 90 if left out. 30 has no room for a drop. 60 ends on its first drop. From 90 up there is a breakdown, a build-up and a drop, with time after it. From 150 up many tracks drop a second time, and that drop is the bigger one: give a track 180 when it is meant to be a peak.
tempo: 100 to 145 BPM. Neighbouring tracks mix best within about 8 BPM of each other.
key: ${keys.join(', ')}. With vocals on, the song takes the key the hook was sung in and this is ignored.
scale: ${list('scale')}.
kit: ${list('kit')}. The drum sounds.
bass: ${list('bass')}. The bass sound.
bass_rhythm: ${list('bass_rhythm')}.
chords: ${list('chords')}. The chord sound.
harmony: ${list('harmony')}. How the chord progression is written.
lead: ${list('lead')}. The melody sound.
melody: ${list('melody')}.
arrangement: ${list('arrangement')}. The order of sections. Auto follows the energy, Drift holds the groove longer before the breakdown, Drops reaches the breakdown and drop sooner, Dub puts stripped-back passages between the hooks. Leave it out unless the brief asks for it: every style has a structure of its own, and this replaces it.
energy: 0 to 100. Density and intensity.
swing: 0 to 40. tone: 0 to 100, brightness. pump: 0 to 100, how hard the kick ducks the rest. reverb, delay, width: 0 to 100.
drops: ${list('drops')}. How often a breakdown, build-up and drop come round.
drop_style: ${Object.entries(drop_styles).map(([name,about])=>name+' ('+about.replace(/\.$/,'')+')').join('; ')}.
drop_power: 0 to 100. drop_length: ${list('drop_length')} bars. build_length: ${list('build_length')} bars.
vocals: "on" or "off". The singer is recorded, not synthesized.
hook: the id of the hook she sings. Leave it out and Houser picks one that suits the style and has not been heard lately, which is usually best. Name one when its words fit the moment. A hook suits the styles whose voice family is in its brackets: ${hooks}.
phrasing: Hook (the hook with replies and verses), Sparse (a line here and there), Chops (syllables cut into a riff).
voice_rests: sections in which the singer stays silent, any of ${ai_voice_parts.join(', ')}.
voice_lines: "All", or "Hook" for the hook alone without replies and verses.
levels: mixer faders from 0 to 100 for any of ${channels.join(', ')}, as an object. 0 silences a part. The styles are balanced already, so change a level only for an effect, such as a track with no kick.
why: a few words on the choice, shown to the listener.`;
}

// the state of the set, as one question. reason: 'start' opens a set, 'brief' answers the listener, 'more' continues.
function ai_question({brief='',notes='',played=[],playing=null,foreign=null,left=null,queued=[],reason='more'}) {
  const show=track=>JSON.stringify(track.heard||track.asked);
  const minutes=Math.round(played.reduce((sum,track)=>sum+(track.ran??track.seconds),0)/60);
  const lines=['Listener\'s brief: '+(brief?JSON.stringify(brief):'none. The set is yours.'),'','Your notes from last time: '+(notes||'none'),''];

  if (played.length) {
    const shown=played.slice(-12);
    lines.push('Played so far, oldest first ('+played.length+(played.length===1?' track':' tracks')+', about '+minutes+' min):',...shown.map((track,i)=>(played.length-shown.length+i+1)+'. '+show(track)),'');

  } else {
    lines.push('Nothing of yours has played yet.','');
  }

  if (playing) {
    lines.push('Playing now: '+show(playing)+(left===null?'':left>0?', about '+Math.round(left)+' seconds before its planned end.':'. It has passed its planned end and runs on until your next track.'));

  } else if (foreign) {
    lines.push('Playing now: a track you did not choose ('+foreign+'). Your first track is mixed in as soon as you answer.');

  } else {
    lines.push('Nothing is playing. Your first track opens the set.');
  }

  const keep=reason==='more';

  if (queued.length) {
    lines.push('Queued after it: '+queued.map(show).join(' ')+(keep?' They stay, and your tracks follow them.':' Your answer replaces them.'));
  }

  lines.push('',reason==='brief'?'The listener has just changed the brief. Choose again from here.':reason==='start'?'Choose the tracks that open the set.':'Choose the tracks that follow.');
  return lines.join('\n');
}

// -- what the model may answer ---------------------------------------------
// the JSON object in a reply. models wrap it in a code fence, put a sentence before it or think aloud first, and all of that is skipped.
function ai_json(text) {
  let body=String(text).replace(/<think>[\s\S]*?<\/think>/gi,'');
  const fence=body.match(/```(?:json)?\s*([\s\S]*?)```/i);

  if (fence) {
    body=fence[1];
  }

  const from=body.indexOf('{'), to=body.lastIndexOf('}');

  if (from<0 || to<from) {
    throw new Error('there is no JSON object in it');
  }

  try { return JSON.parse(body.slice(from,to+1)); }catch { throw new Error('its JSON does not parse'); }
}

const ai_plain=value=>String(value).toLowerCase().replace(/[^a-z0-9]/g,'');

// the option a model meant, whatever its capitals and spacing.
function ai_pick(options,value) {
  if (typeof value!=='string' && typeof value!=='number') {
    return undefined;
  }

  return options.find(option=>ai_plain(option)===ai_plain(value));
}

function ai_number(value,min,max) {
  const n=typeof value==='string' && value.trim()?Number(value):value;
  return typeof n==='number' && Number.isFinite(n)?Math.round(Math.min(max,Math.max(min,n))):undefined;
}

function ai_key(value) {
  if (typeof value==='number') {
    return Number.isInteger(value) && value>=0 && value<12?value:undefined;
  }

  const match=typeof value==='string' && value.trim().match(/^([A-Ga-g])\s*(#|♯|b|♭|sharp|flat)?/i);

  if (!match) {
    return undefined;
  }

  const shift=!match[2]?0:/#|♯|sharp/i.test(match[2])?1:-1;
  return ({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[match[1].toUpperCase()]+shift+12)%12;
}

// one entry of the set list, checked: {style, seconds, set, levels, vocals, hook, voice, why, asked}.
// `set` holds parameters by their own names and `asked` what the model said, in its names, with what it got wrong left out.
// null when there is no style in it that Houser has.
function ai_track(raw,problems=[]) {
  if (!raw || typeof raw!=='object') {
    return null;
  }

  const style=ai_pick(Object.keys(presets),raw.style)||style_name(ai_pick(Object.keys(renamed_styles),raw.style));

  if (!style) {
    problems.push('there is no style '+JSON.stringify(raw.style??null));
    return null;
  }

  const seconds=track_length(Math.round((ai_number(raw.seconds,30,180)??90)/30)*30) || 90;
  const track={style,seconds,set:{},asked:{style,seconds}};

  for(const [id,[key,min,max]] of Object.entries(ai_numbers)) {
    const n=ai_number(raw[id],min,max);

    if (n!==undefined) {
      track.set[key]=track.asked[id]=n;
    }
  }

  for(const id of Object.keys(ai_picks)) {
    const option=ai_pick(ai_options(id),raw[id]);

    if (option!==undefined) {
      track.set[ai_picks[id]]=track.asked[id]=option;

    } else if (raw[id]!==undefined && raw[id]!==null) {
      problems.push(id+' has no '+JSON.stringify(raw[id]));
    }
  }

  const tonic=ai_key(raw.key);

  if (tonic!==undefined) {
    track.set.tonic=tonic;
    track.asked.key=keys[tonic];
  }

  if (raw.levels && typeof raw.levels==='object') {
    for(const id of channels) {
      const n=ai_number(raw.levels[id],0,100);

      if (n!==undefined) {
        ((track.levels??={})[id]=n, (track.asked.levels??={})[id]=n);
      }
    }
  }

  if (raw.vocals===false || ['off','none','no','false'].includes(ai_plain(raw.vocals??''))) {
    track.vocals=false;
    track.asked.vocals='off';

  } else {
    const hook=typeof raw.hook==='string' && studio_sets({}).find(set=>ai_plain(set.id)===ai_plain(raw.hook) || ai_plain(set.title)===ai_plain(raw.hook));

    if (hook) {
      track.hook=track.asked.hook=hook.id;
    }

    const phrasing=ai_pick(['Hook','Sparse','Chops'],raw.phrasing);

    if (phrasing) {
      track.set.delivery=track.asked.phrasing=phrasing;
    }

    const rest=Array.isArray(raw.voice_rests)?ai_voice_parts.filter(part=>raw.voice_rests.some(name=>ai_plain(name??'')===ai_plain(part))):[];
    const lines=ai_pick(['All','Hook'],raw.voice_lines);

    if (rest.length && rest.length<ai_voice_parts.length) {
      (track.voice??={}).rest=track.asked.voice_rests=rest;
    }

    if (lines==='Hook') {
      (track.voice??={}).lines=track.asked.voice_lines='Hook';
    }
  }

  if (typeof raw.why==='string' && raw.why.trim()) {
    track.why=track.asked.why=raw.why.trim().replace(/\s+/g,' ').slice(0,160);
  }

  return track;
}

// a whole answer: {say, plan, now, tracks, problems}. it throws when there is no track in it to play, with a reason the model can be told.
function ai_decision(text) {
  const raw=ai_json(text), problems=[];
  const list=Array.isArray(raw.tracks)?raw.tracks:raw.style?[raw]:[];
  const tracks=list.slice(0,4).map(item=>ai_track(item,problems)).filter(Boolean);

  if (!tracks.length) {
    throw new Error(problems[0] || 'it has no "tracks"');
  }

  const line=(value,max)=>typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,max):'';
  return {say:line(raw.say,240),plan:line(raw.plan,700),now:raw.now===true,tracks,problems};
}

// the config of a track: the style, with what the model set. seed: the song to compose. sung: hooks heard lately, the latest first, which a track that names no hook avoids. from: the config of the track before it, whose key the hook should fit.
function ai_config(track,{seed=0,sung=[],from=null}={}) {
  const config={...configuration(track.style),...track.set,dj_mode:'AI',manual_seed:false,seed:seed>>>0};
  Object.assign(config.mix,track.levels);

  if (track.vocals===false) {
    Object.assign(config,{vocal:'Off',saved_vocal:'Studio'});

  } else {
    if (track.hook) {
      config.session_id=track.hook;
    }

    if (track.voice) {
      config.voice={...track.voice};
    }

    config.seed=fresh_seed(config,sung,config.seed,from?vocal_key(from):undefined);
  }

  return config;
}

// a track in a few words, for the queue and the log.
function ai_line(track,config) {
  const drops=config.drop_every!=='Normal'?' · drops '+config.drop_every.toLowerCase():'';
  return track.style+' · '+config.bpm+' BPM · '+track.seconds+' s'+drops+(config.vocal==='Off'?' · no vocals':'');
}

// -- the conductor ----------------------------------------------------------
// it keeps the set list: the tracks the model chose that have not played, the one that is playing and the ones that have.
// it asks the model when the list runs short and when the listener says something, and hands the list on through `changed`.
//   ask(system,user,signal)  put a question to the model; resolves to its text
//   build(track,ahead,from)  {config,bars} for a checked track. ahead: hooks
//                            already on the list, the latest first. from: the
//                            config of the track it follows, if one is known
//   changed({now})           the list is another one. now: mix at once
//   tell(kind,text)          'ai', 'you', 'track' or 'error', for the log
function ai_conductor({ask,build,changed=()=>{},tell=()=>{},clock=Date.now}) {
  const system=ai_guide();
  let brief='', notes='', upcoming=[], played=[], playing=null, foreign=null, left=null;
  // tracks a newer answer took off the list. one of them may have begun in the engine while that answer was on its way.
  let retired=[];
  // `owed`: a question that failed and still wants its answer, such as a brief the model has not seen.
  let busy=null, serial=0, count=0, failures=0, failed_at=-Infinity, error='', owed='';
  const ahead=()=>[...upcoming].reverse().map(track=>track.hook_id).filter(Boolean);

  async function request(reason) {
    busy?.abort();
    const control=busy=new AbortController(), token=++serial, keep=reason==='more';
    const question=ai_question({brief,notes,played,playing,foreign,left,queued:upcoming,reason});

    try {
      let text=await ask(system,question,control.signal), decision;

      try { decision=ai_decision(text); }catch(problem) {
        // once more, with what was wrong. the question stands alone again.
        if (token!==serial) {
          return;
        }

        text=await ask(system,question+'\n\nYour last reply could not be used: '+problem.message+'. It began '+JSON.stringify(String(text).trim().slice(0,160))+'. Answer again with the JSON object alone.',control.signal);
        try { decision=ai_decision(text); }catch(again) { throw new Error('The model did not answer in a form Houser can play: '+again.message+'.'); }
      }

      if (token!==serial) {
        return;
      }

      const list=keep?[...upcoming]:[];

      for(const track of decision.tracks) {
        const made=build(track,[...list].reverse().map(item=>item.hook_id).filter(Boolean),(list.at(-1)||playing)?.config);
        list.push({...track,...made,id:++count,hook_id:made.config.vocal==='Studio'?studio_set(made.config).id:''});
        const last=list.at(-1);

        if (last.hook_id && !last.asked.hook) {
          last.heard={...last.asked,hook_sung:studio_set(made.config).title};
        }
      }

      if (!keep) {
        retired=[...retired,...upcoming].slice(-8);
      }

      upcoming=list;

      if (decision.plan) {
        notes=decision.plan;
      }

      busy=null;
      failures=0;
      error='';
      owed='';

      if (decision.say) {
        tell('ai',decision.say);
      }

      changed({now:decision.now});
    } catch(problem) {
      if (token!==serial || problem?.name==='AbortError') {
        return;
      }

      busy=null;
      failures++;
      failed_at=clock();

      if (!keep) {
        owed=reason;
      }

      error=problem?.message || 'The model could not be asked.';
      tell('error',error);
      changed({});
    }
  }

  // ask when the list runs short. after a failure it waits, and after three it stops until the listener sends a brief or presses Retry.
  function need() {
    if (busy || !owed && upcoming.length>=2) {
      return;
    }

    if (failures && (failures>=3 || clock()-failed_at<15000)) {
      return;
    }

    request(owed || (playing || played.length?'more':'start'));
  }

  return {
    get state() { return {brief,notes,upcoming,played,playing,busy:!!busy,error,stalled:failures>=3}; },
    need,
    // what is sounding, as the engine reports it. other: the name of a track the model did not choose. seconds: until the playing track's planned end.
    hear({other=null,seconds=null}={}) { foreign=playing?null:other; left=seconds; },

    // the listener speaks. an empty brief hands the set back to the model.
    say(text) {
      brief=String(text).trim().slice(0,2000);
      tell('you',brief || 'No brief. The set is yours.');
      failures=0;
      request(playing || played.length?'brief':'start');
    },

    retry() { failures=0;error='';need(); },

    // the engine began one of the tracks on the list.
    started(id) {
      const at=upcoming.findIndex(track=>track.id===id), track=at<0?retired.find(old=>old.id===id):upcoming[at];

      if (!track) {
        return false;
      }

      if (playing) {
        played.push({...playing,ran:Math.round((clock()-playing.at)/1000)});
      }

      playing={...track,at:clock()};

      if (at>=0) {
        upcoming=upcoming.slice(at+1);
      }

      foreign=null;
      tell('track',ai_line(playing,playing.config)+(playing.why?'. '+playing.why:''));
      return true;
    },

    // the music stopped. the list stays for the next Play.
    paused() {
      if (playing) {
        played.push({...playing,ran:Math.round((clock()-playing.at)/1000)});
      }

      playing=null;
      left=null;
    },

    // the model leaves the panel.
    leave() {
      busy?.abort();
      busy=null;
      serial++;
      upcoming=[];
      played=[];
      retired=[];
      playing=foreign=left=null;
      notes='';
      error='';
      owed='';
      failures=0;
    }
  };
}
