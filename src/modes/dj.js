'use strict';

// the planning half of the Auto mode (modes.js): which styles a set visits, in what order, and for how long.
// nothing here makes sound.
// each mood has its own versions of the tracks.
// a version differs from the factory preset only in control-panel settings, so a person can dial it in by hand, and the presets themselves stay as they are.
// `description` is the short label, `about` the explanation the page shows.
// the order is the order of the buttons: the whole bank first, then the sets from slowest to fastest.
// a mood says where the set is played: a place or an event. what kind of music it is stays with the styles.
const dj_modes={
  'All-Nighter':{
    description:'All 12 styles · 120–129 BPM',
    about:'One long night with room for everything. All 12 styles in turn, each at its own tempo and with its own sound, from Afro House at 120 BPM to Tech House at 129.'
  },
  Beach:{
    description:'Soft drums and spacious hooks · 112–118 BPM',
    about:'By the sea in the daytime, unhurried. A soft kit and a wide, roomy mix, with long instrumental stretches between the vocal lines. Five styles at 112–118 BPM.',
    sound:{kit:'Soft',delivery:'Sparse',pump:29,space:53,width:79,tone:41,drop_power:40},
    tracks:{
      'Melodic House':{bpm:112,energy:34,low:'Velvet',tone:36,pump:26,mix:{lead:34}},
      'Tropical House':{bpm:116,energy:36,low:'Velvet',melody:'Lyrical'},
      'Deep House':{bpm:114,energy:32,bass_pattern:'Flowing',instrument:'Flute'},
      'Afro House':{bpm:118,energy:45,echo:38},
      'Piano House':{bpm:117,energy:40,low:'Velvet',instrument:'Glass',melody:'Echoes',swing:18,mix:{kick:78,clap:36,hats:28,bass:44,chords:76,lead:34,pad:44}}
    }
  },
  'After Hours':{
    description:'Deep, dark and sparse · 118–123 BPM',
    about:'The club has closed and a few people stay. Soft drums, sub bass and a dark tone, with long echoes and only an occasional vocal line. Five styles at 118–123 BPM.',
    sound:{kit:'Soft',delivery:'Sparse',pump:38,space:50,echo:46,tone:38,width:74,drop_power:55},
    tracks:{
      'Deep House':{bpm:120,energy:50,low:'Sub',bass_pattern:'Roll'},
      'Melodic House':{bpm:118,energy:50,instrument:'Glass'},
      'Acid House':{bpm:122,energy:57},
      'Tech House':{bpm:123,energy:60,keysound:'Organ',mix:{kick:88,chords:44}},
      'Garage':{bpm:121,energy:54,low:'Sub',keysound:'Tines',swing:24}
    }
  },
  Rooftop:{
    description:'Warm keys and syncopated grooves · 119–125 BPM',
    about:'Drinks above the city as the sun goes down. Warm keys and syncopated grooves, with the singer trading a hook and answering lines. Six styles at 119–125 BPM.',
    sound:{delivery:'Hook',pump:46,space:44,tone:57,drop_power:65},
    tracks:{
      'Afro House':{bpm:122,energy:65,keysound:'Piano'},
      'Tropical House':{bpm:119,energy:52,instrument:'Wood'},
      'Latin House':{bpm:123,energy:66,instrument:'Glass'},
      'Deep House':{bpm:121,energy:59,instrument:'Coastal',scale:'Dorian'},
      'Garage':{bpm:125,energy:69,keysound:'Tines',swing:30},
      'Piano House':{bpm:124,energy:70,low:'Rubber'}
    }
  },
  Carnival:{
    description:'Percussion up front and tresillo bass · 120–126 BPM',
    about:'A street parade led by its drummers. Tresillo bass lines under wooden and flute leads, a wide mix, and a sung hook with a few spaced-out cuts. Five styles at 120–126 BPM.',
    sound:{delivery:'Chops',pump:46,space:46,echo:42,tone:56,width:80,drop_power:75},
    tracks:{
      'Afro House':{bpm:122,energy:68,mix:{perc:85}},
      'Latin House':{bpm:126,energy:80,bass_pattern:'Tresillo',mix:{perc:96}},
      'Tech House':{bpm:125,energy:78,low:'Rubber',bass_pattern:'Tresillo',keysound:'Strings',instrument:'Wood',mix:{perc:88,chords:40,lead:48}},
      'Deep House':{bpm:120,energy:62,low:'Rubber',bass_pattern:'Tresillo',instrument:'Flute',melody:'Chants',mix:{perc:80,lead:50}},
      'Tropical House':{bpm:121,energy:60,kit:'Soft',low:'Rubber',bass_pattern:'Tresillo',instrument:'Wood',mix:{perc:70}}
    }
  },
  'Block Party':{
    description:'Swing, organ bass and piano stabs · 123–128 BPM',
    about:'Speakers on the street and the whole neighbourhood out. The Jack kit with plenty of swing, organ bass and piano stabs, bright and dry, with full sung hooks. Six styles at 123–128 BPM.',
    sound:{kit:'Jack',delivery:'Hook',pump:44,space:26,echo:24,tone:64,drop_power:75},
    tracks:{
      'Piano House':{bpm:125,energy:78,low:'Organ',swing:24},
      'Garage':{bpm:127,energy:76,keysound:'Piano'},
      'Acid House':{bpm:126,energy:74,keysound:'Piano',swing:20,mix:{chords:52}},
      'Deep House':{bpm:123,energy:66,low:'Organ',bass_pattern:'Shuffle',keysound:'Stab',swing:28},
      'Disco House':{bpm:124,energy:76,swing:18},
      'Pop House':{bpm:128,energy:80,low:'Organ',keysound:'Stab',instrument:'Organ',swing:22}
    }
  },
  Festival:{
    description:'Big sung hooks, stabs and organ · 124–129 BPM',
    about:'A main stage and a crowd that sings along. One sung hook leads each track over a tight swung beat, with stabs, piano or an organ riff in reply. Five styles at 124–129 BPM.',
    sound:{delivery:'Hook',pump:60,space:26,echo:20,tone:65,drop_power:85},
    tracks:{
      'Garage':{bpm:129,energy:82,swing:26},
      'Tech House':{bpm:127,energy:82,swing:22},
      'Piano House':{bpm:126,energy:80,low:'Organ',swing:20},
      'Pop House':{bpm:128,energy:84,keysound:'Stab',instrument:'Organ',swing:20},
      'Deep House':{bpm:124,energy:72,low:'Organ',keysound:'Stab',instrument:'Organ',swing:26}
    }
  },
  Club:{
    description:'Rolling bass and dub echoes · 124–130 BPM',
    about:'A dark room with a big sound system. The Jack kit, rolling bass and dub echoes, with short sung lines and a few spaced-out cuts. Five styles at 124–130 BPM.',
    sound:{kit:'Jack',delivery:'Chops',echo:49,space:30,tone:54,drop_power:80},
    tracks:{
      'Acid House':{bpm:128,energy:80,tone:67},
      'Tech House':{bpm:130,energy:83,kit:'Hard'},
      'Garage':{bpm:129,energy:77,low:'Sub'},
      'Deep House':{bpm:124,energy:66,low:'Sub',bass_pattern:'Roll',keysound:'Stab',delivery:'Sparse'},
      'Afro House':{bpm:126,energy:74,low:'Acid',keysound:'Organ',melody:'Echoes',mix:{bass:45}}
    }
  },
  Party:{
    description:'Hard kicks and big drops · 128–134 BPM',
    about:'Everyone is dancing and nobody wants a rest. A hard kit, heavy pumping and a form that keeps heading for the next big drop. Six styles at 128–134 BPM.',
    sound:{kit:'Hard',pump:74,space:24,drop_power:95},
    tracks:{
      'Bass House':{bpm:134,energy:96,pump:80},
      'Tech House':{bpm:132,energy:92,tone:76},
      'Acid House':{bpm:131,energy:90,tone:79,delivery:'Chops'},
      'Garage':{bpm:133,energy:88,swing:27,pump:62},
      'Piano House':{bpm:128,energy:83,low:'Organ',bass_pattern:'Driving'},
      'Pop House':{bpm:130,energy:87,keysound:'Stab',instrument:'Piano'}
    }
  }
};

// moods that were named after a kind of music, or after nothing you could go to, and what they are called now.
const renamed_moods={Journey:'All-Nighter',Sunset:'Rooftop',Tribal:'Carnival',Jackin:'Block Party',Vocal:'Festival',Underground:'Club'};

function mood_name(name) {
  return Object.hasOwn(renamed_moods,name)?renamed_moods[name]:name;
}

function dj_names(mode) {
  return Object.keys(dj_modes[mode]?.tracks||presets);
}

// queue decisions use a separate random stream.
// editing the upcoming songs cannot change a single drum, chord, vocal or articulation in this song.
// the paces Auto can keep and the lengths a track can be planned for, in seconds.
// earlier versions stored 72 and 110 for about one and two minutes.
const track_lengths=[30,60,90,120,150,180];

function track_length(seconds) {
  seconds={72:60,110:120}[seconds]||seconds;
  return track_lengths.includes(seconds)?seconds:0;
}

function set_bars(bpm,interval) {
  if (!interval) {
    return 0;
  }

  // whole eight-bar phrases, two at the least: one to arrive in and one to play, even when a custom tempo places the target inside a phrase.
  return 8*Math.max(2,Math.round(interval*bpm/1920));
}

function plan_set(s,previous={},action={}) {
  const interval=action.interval??previous.interval??0;

  if (!track_lengths.includes(interval)) {
    return {interval:0,queue:[]};
  }

  const selected=action.mode??previous.mode;
  const mode=Object.hasOwn(dj_modes,selected)?selected:'All-Nighter';
  const names=dj_names(mode);
  // the hooks sung so far, the latest first, so the set does not repeat one.
  let sung=action.sung||previous.sung;
  // what you like in each style (taste.js), for the tracks to come.
  const taste=action.taste||previous.taste;

  if (whole_bank(s) && s.vocal==='Studio') {
    const id=studio_set(s).id;
    sung=[id,...(sung||[]).filter(old=>old!==id)].slice(0,40);
  }

  if (previous.mode!==mode) {
    previous={};
  }

  s=dj_preset(s,s.base,mode);
  const changed=s.base!==previous.base;
  const history=previous.recent||[];
  const recent=changed && previous.base?[previous.base,...history].slice(0,6):history;
  // finish a tour of the bank before repeating a preset.
  // an explicit selection can always bring a favourite back earlier.
  // shuffle starts a new tour even if the old one had only one choice left.
  const played=new Set(action.shuffle?[]:previous.played);

  if (changed && played.size===names.length) {
    played.clear();
  }

  played.add(s.base);
  const salt=((previous.salt||0)+(action.shuffle?1:0))>>>0;
  let random=(s.seed^Math.imul(1+salt,0x9e3779b1))>>>0;

  function draw() {
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    return random/4294967296;
  }

  const queue=action.shuffle?[]:(previous.queue||[]).filter(name=>name!==s.base && names.includes(name));

  if (names.includes(action.next) && action.next!==s.base) {
    const index=queue.indexOf(action.next);

    if (index>=0) {
      queue.splice(index,1);
    }

    queue.unshift(action.next);
    queue.length=Math.min(queue.length,3);
  }

  // prefer related keys and reachable tempos.
  // in smaller pools, account for tracks already ahead in the queue and vary consecutive pairings across tours, or the same five tracks keep coming back in order.
  const scheduled=new Set(played);

  function reserve(name) {
    if (scheduled.size===names.length) {
      scheduled.clear();
    }

    scheduled.add(name);
  }

  queue.forEach(reserve);

  while(queue.length<3) {
    const from=queue.length?dj_preset(s,queue.at(-1),mode):s;
    const unused=names.filter(name=>!scheduled.has(name) && name!==s.base && !queue.includes(name));
    let best, cost=Infinity;

    for(const name of names) {
      if (name===s.base || queue.includes(name) || unused.length && scheduled.has(name)) {
        continue;
      }

      const to=dj_preset(s,name,mode);
      const minor=x=>x.tonic+(['Major','Mixolydian'].includes(x.scale)?9:0);
      const fifths=Math.abs(((minor(to)-minor(from))*7+150)%12-6);
      const age=recent.indexOf(name);
      const rest=age<0?0:Math.max(0,4-age-queue.length)*1.4;
      const repeat=age>=0 && recent[age+1]===from.base;
      const weight=rest+(repeat?6:0)+(to.profile===from.profile?8:0)+.32*Math.abs(to.bpm-from.bpm)+.022*Math.abs(to.energy-from.energy)+.38*fifths+4.2*draw()+(action.shuffle && !queue.length && name===previous.queue?.[0]?40:0);

      if (weight<cost) {
        best=name;
        cost=weight;
      }
    }

    queue.push(best);
    reserve(best);
  }

  return {base:s.base,mode,interval,queue,recent,salt,played:[...played],...(sung && {sung}),...(taste && {taste})};
}

// the DJ chooses a recorded hook and the style's phrasing from the very first bar. an instrumental, pinned or personal vocal is a manual choice.
function dj_preset(s,name=s.base,mode='All-Nighter') {
  const variant=dj_modes[mode];

  if (variant?.tracks && !Object.hasOwn(variant.tracks,name)) {
    name=dj_names(mode)[0];
  }

  const to=configuration(name);

  if (variant?.tracks) {
    const {mix,...track}=variant.tracks[name];
    Object.assign(to,variant.sound,track,{dj_mode:mode});
    Object.assign(to.mix,mix);
  }

  to.seed=s.seed;

  if (s.manual_seed!==undefined) {
    to.manual_seed=s.manual_seed;
  }

  // the same style on the same seed is the same track, so it keeps the taste it was written with.
  if (s.taste && name===s.base) {
    to.taste=s.taste;
  }

  return to;
}

// ready: the voices that have arrived (voice_ready in studio.js).
function next_track(s,plan,ready) {
  const to=dj_preset(s,plan.queue[0],plan.mode);
  delete to.taste;

  if (plan.taste?.[to.base]) {
    to.taste=plan.taste[to.base];
  }

  to.seed=(Math.imul(s.seed^0x3a4cb927,0x9e3779b1)+plan.salt)>>>0;

  if (whole_bank(s)) {
    to.seed=fresh_seed({...to,stages:s.stages},plan.sung||[],to.seed,s,ready);
    const sung=ready_voice({...to,stages:s.stages},ready,plan.sung);

    if (sung.session_id) {
      to.session_id=sung.session_id;
    }

  } else if (s.vocal==='Studio') {
    const last=studio_set(s).id;
    for(let i=0;i<8 && studio_set(to).id===last;i++) to.seed=(Math.imul(to.seed,1664525)+1013904223)>>>0;
  }

  return to;
}

// the live worklet and the offline WAV worker both need the same preset bank and pure scheduling functions. keep the audio bank out of this code.
function dj_source() {
  return 'const presets='+JSON.stringify(presets)+',song_scales='+JSON.stringify(song_scales)+',dj_modes='+JSON.stringify(dj_modes)+',track_lengths='+JSON.stringify(track_lengths)+',stage_names='+JSON.stringify(stage_names)+',stage_default='+JSON.stringify(stage_default)+',loudness='+JSON.stringify(loudness)+',clearing='+JSON.stringify(clearing)+',plans='+JSON.stringify(plans)+';\n'+[stages,configuration,dj_names,set_bars,plan_set,dj_preset,next_track].map(fn=>fn.toString()).join('\n')+'\n';
}
