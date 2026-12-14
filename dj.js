'use strict';

// Each mode has its own versions of the tracks. Keep these differences
// separate from the factory presets so Manual always has the original sound.
const djModes={
  Journey:{description:'All 12 presets · 112–132 BPM'},
  Party:{
    description:'Hard kicks and big drops · 128–134 BPM',
    sound:{kit:'Hard',arrangement:'Drops',pump:74,space:24},
    tracks:{
      'Hard Party':{bpm:134,energy:96,pump:80},
      'Tech House':{bpm:132,energy:92,tone:76},
      'Acid House':{bpm:131,energy:90,tone:79,delivery:'Chops',mix:{bass:80}},
      'Garage':{bpm:133,energy:88,swing:27,pump:62},
      'Piano House':{bpm:128,energy:83,low:'Organ',bassPattern:'Driving'},
      'Party':{bpm:130,energy:87,keysound:'Stab',instrument:'Piano'}
    }
  },
  Beach:{
    description:'Soft drums and spacious hooks · 112–118 BPM',
    sound:{kit:'Soft',arrangement:'Drift',delivery:'Sparse',pump:29,space:53,width:79,tone:41},
    tracks:{
      'Relaxing Beach':{bpm:112,energy:24,tone:34,pump:24},
      'Beach':{bpm:116,energy:36,low:'Velvet',melody:'Lyrical',mix:{clap:64,hats:66}},
      'Deep House':{bpm:114,energy:32,bassPattern:'Flowing',instrument:'Flute'},
      'Afro House':{bpm:118,energy:45,echo:38},
      'Piano House':{bpm:117,energy:40,low:'Velvet',instrument:'Glass',melody:'Echoes',swing:18,
        mix:{kick:80,clap:64,hats:65,bass:77,chords:76,pad:70}}
    }
  },
  Sunset:{
    description:'Warm keys and syncopated grooves · 119–125 BPM',
    sound:{arrangement:'Auto',delivery:'Hook',pump:46,space:44,tone:57},
    tracks:{
      'Afro House':{bpm:122,energy:65,keysound:'Piano'},
      'Beach':{bpm:119,energy:52,instrument:'Wood'},
      'Deep House':{bpm:121,energy:59,instrument:'Coastal',scale:'Dorian'},
      'Garage':{bpm:125,energy:69,keysound:'Tines',instrument:'Organ',swing:30},
      'Piano House':{bpm:124,energy:70,low:'Rubber',instrument:'Brass'}
    }
  },
  Underground:{
    description:'Rolling bass and dub echoes · 124–130 BPM',
    sound:{kit:'Jack',arrangement:'Dub',delivery:'Chops',echo:49,space:30,tone:54},
    tracks:{
      'Acid House':{bpm:128,energy:80,tone:67,mix:{bass:71}},
      'Tech House':{bpm:130,energy:83,kit:'Hard',instrument:'Glass'},
      'Garage':{bpm:129,energy:77,low:'Sub'},
      'Deep House':{bpm:124,energy:66,low:'Sub',bassPattern:'Roll',keysound:'Stab',delivery:'Sparse'},
      'Afro House':{bpm:126,energy:74,low:'Acid',keysound:'Organ',melody:'Echoes',mix:{bass:71}}
    }
  }
};
function djNames(mode) {
  return Object.keys(djModes[mode]?.tracks||presets);
}

// Queue decisions use a separate random stream. Editing the upcoming songs
// cannot change a single drum, chord, vocal or articulation in this song.
function setBars(bpm,interval) {
  if(!interval) return 0;
  // Complete at least the first drop. Round to whole eight-bar phrases,
  // even when a custom tempo places the target in the middle of a chorus.
  return 8*Math.min(Math.floor(bpm/16),Math.max(5,Math.round(interval*bpm/1920)));
}

function planSet(s,previous={},action={}) {
  const interval=action.interval??previous.interval??0;
  if(![72,90,110].includes(interval)) return {interval:0,queue:[]};
  const selected=action.mode??previous.mode;
  const mode=Object.hasOwn(djModes,selected)?selected:'Journey';
  const names=djNames(mode);
  if(previous.mode!==mode) previous={};
  s=djPreset(s,s.base,mode);
  const changed=s.base!==previous.base;
  const history=previous.recent||[];
  const recent=changed && previous.base?[previous.base,...history].slice(0,6):history;
  // Finish a tour of the bank before repeating a preset. An explicit
  // selection can always bring a favourite back earlier.
  // Shuffle starts a new tour even if the old one had only one choice left.
  const played=new Set(action.shuffle?[]:previous.played);
  if(changed && played.size===names.length) played.clear();
  played.add(s.base);
  const salt=((previous.salt||0)+(action.shuffle?1:0))>>>0;
  let random=(s.seed^Math.imul(1+salt,0x9e3779b1))>>>0;
  function draw() {
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    return random/4294967296;
  }
  const queue=action.shuffle?[]:(previous.queue||[]).filter(name=>name!==s.base && names.includes(name));
  if(names.includes(action.next) && action.next!==s.base) {
    const index=queue.indexOf(action.next);
    if(index>=0) queue.splice(index,1);
    queue.unshift(action.next);
    queue.length=Math.min(queue.length,3);
  }
  // Prefer related keys and reachable tempos. In smaller pools, account
  // for tracks already ahead in the queue and vary consecutive pairings
  // across tours, or the same five tracks keep coming back in order.
  const scheduled=new Set(played);
  function reserve(name) {
    if(scheduled.size===names.length) scheduled.clear();
    scheduled.add(name);
  }
  queue.forEach(reserve);
  while(queue.length<3) {
    const from=queue.length?djPreset(s,queue.at(-1),mode):s;
    const unused=names.filter(name=>!scheduled.has(name) && name!==s.base && !queue.includes(name));
    let best, cost=Infinity;
    for(const name of names) {
      if(name===s.base || queue.includes(name) || unused.length && scheduled.has(name)) continue;
      const to=djPreset(s,name,mode);
      const minor=x=>x.tonic+(['Major','Mixolydian'].includes(x.scale)?9:0);
      const fifths=Math.abs(((minor(to)-minor(from))*7+150)%12-6);
      const age=recent.indexOf(name);
      const rest=age<0?0:Math.max(0,4-age-queue.length)*1.4;
      const repeat=age>=0 && recent[age+1]===from.base;
      const weight=rest+(repeat?6:0)+(to.profile===from.profile?8:0)+
        .32*Math.abs(to.bpm-from.bpm)+.022*Math.abs(to.energy-from.energy)+
        .38*fifths+4.2*draw()+(action.shuffle && !queue.length && name===previous.queue?.[0]?40:0);
      if(weight<cost) {best=name;cost=weight;}
    }
    queue.push(best);reserve(best);
  }
  return {base:s.base,mode,interval,queue,recent,salt,played:[...played]};
}

// The DJ chooses a recorded hook and the style's phrasing from the very
// first bar. An instrumental, pinned or personal vocal is a manual choice.
function djPreset(s,name=s.base,mode='Journey') {
  const variant=djModes[mode];
  if(variant?.tracks && !Object.hasOwn(variant.tracks,name)) name=djNames(mode)[0];
  const to=configuration(name);
  if(variant?.tracks) {
    const {mix,...track}=variant.tracks[name];
    Object.assign(to,variant.sound,track,{djMode:mode});
    Object.assign(to.mix,mix);
  }
  to.seed=s.seed;
  if(s.manualSeed!==undefined) to.manualSeed=s.manualSeed;
  return to;
}

function nextTrack(s,plan) {
  const to=djPreset(s,plan.queue[0],plan.mode);
  to.seed=(Math.imul(s.seed^0x3a4cb927,0x9e3779b1)+plan.salt)>>>0;
  if(s.vocal==='Studio') {
    const last=studioSet(s).id;
    for(let i=0;i<8 && studioSet(to).id===last;i++) to.seed=(Math.imul(to.seed,1664525)+1013904223)>>>0;
  }
  return to;
}

// The live worklet and the offline WAV worker both need the same preset
// bank and pure scheduling functions. Keep the audio bank out of this code.
function djSource() {
  return 'const presets='+JSON.stringify(presets)+',djModes='+JSON.stringify(djModes)+
    ',stageNames='+JSON.stringify(stageNames)+',stageDefault='+JSON.stringify(stageDefault)+',loudness='+JSON.stringify(loudness)+';\n'+
    [stages,configuration,djNames,setBars,planSet,djPreset,nextTrack].map(fn=>fn.toString()).join('\n')+'\n';
}
