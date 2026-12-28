'use strict';

// a small one-syllable singing dictionary. keep the vowels separate from attack/release phones so a long note holds the vowel, never the "s".
function voice_words() {
  return {
    a:'uh',
    air:'eh r',
    all:'aw l',
    am:'ae m',
    and:'ae n d',
    are:'ah r',
    as:'ae z',
    at:'ae t',
    bass:'b ay s',
    back:'b ae k',
    bad:'b ae d',
    be:'b ee',
    beat:'b ee t',
    blue:'b l oo',
    break:'b r ay k',
    breathe:'b r ee dh',
    bright:'b r ai t',
    burn:'b er n',
    by:'b ai',
    call:'k aw l',
    can:'k ae n',
    close:'k l oh s',
    cold:'k oh l d',
    come:'k uh m',
    comes:'k uh m z',
    dance:'d ae n s',
    dark:'d ah r k',
    dawn:'d aw n',
    day:'d ay',
    deep:'d ee p',
    do:'d oo',
    down:'d ow n',
    dream:'d r ee m',
    drop:'d r ah p',
    dust:'d uh s t',
    eyes:'ai z',
    fade:'f ay d',
    fall:'f aw l',
    feel:'f ee l',
    find:'f ai n d',
    fly:'f l ai',
    for:'f aw r',
    free:'f r ee',
    from:'f r uh m',
    get:'g eh t',
    give:'g ih v',
    glow:'g l oh',
    go:'g oh',
    gold:'g oh l d',
    good:'g oo d',
    groove:'g r oo v',
    hands:'h ae n d z',
    heart:'h ah r t',
    hear:'h ee r',
    heat:'h ee t',
    here:'h ee r',
    high:'h ai',
    hold:'h oh l d',
    home:'h oh m',
    house:'h ow s',
    how:'h ow',
    i:'ai',
    if:'ih f',
    in:'ih n',
    is:'ih z',
    it:'ih t',
    just:'j uh s t',
    keep:'k ee p',
    kiss:'k ih s',
    know:'n oh',
    last:'l ae s t',
    let:'l eh t',
    life:'l ai f',
    lift:'l ih f t',
    light:'l ai t',
    lights:'l ai t s',
    like:'l ai k',
    live:'l ih v',
    long:'l aw ng',
    look:'l oo k',
    lose:'l oo z',
    lost:'l aw s t',
    loud:'l ow d',
    love:'l uh v',
    low:'l oh',
    make:'m ay k',
    me:'m ee',
    mind:'m ai n d',
    moon:'m oo n',
    more:'m aw r',
    move:'m oo v',
    my:'m ai',
    name:'n ay m',
    need:'n ee d',
    new:'n oo',
    night:'n ai t',
    no:'n oh',
    now:'n ow',
    of:'uh v',
    off:'aw f',
    oh:'oh',
    on:'ah n',
    one:'w uh n',
    own:'oh n',
    our:'ow r',
    out:'ow t',
    play:'p l ay',
    pull:'p oo l',
    rain:'r ay n',
    reach:'r ee ch',
    real:'r ee l',
    ride:'r ai d',
    right:'r ai t',
    rise:'r ai z',
    round:'r ow n d',
    run:'r uh n',
    say:'s ay',
    see:'s ee',
    set:'s eh t',
    shine:'sh ai n',
    show:'sh oh',
    sing:'s ih ng',
    sky:'s k ai',
    slow:'s l oh',
    so:'s oh',
    soft:'s aw f t',
    soul:'s oh l',
    sound:'s ow n d',
    space:'s p ay s',
    stars:'s t ah r z',
    start:'s t ah r t',
    stay:'s t ay',
    still:'s t ih l',
    stop:'s t ah p',
    sun:'s uh n',
    sweet:'s w ee t',
    take:'t ay k',
    tell:'t eh l',
    that:'dh ae t',
    the:'dh uh',
    this:'dh ih s',
    through:'th r oo',
    till:'t ih l',
    time:'t ai m',
    to:'t oo',
    track:'t r ae k',
    touch:'t uh ch',
    turn:'t er n',
    two:'t oo',
    up:'uh p',
    us:'uh s',
    wait:'w ay t',
    want:'w ah n t',
    warm:'w aw r m',
    wave:'w ay v',
    way:'w ay',
    we:'w ee',
    when:'w eh n',
    where:'w eh r',
    wild:'w ai l d',
    will:'w ih l',
    with:'w ih dh',
    world:'w er l d',
    yeah:'y eh',
    you:'y oo',
    your:'y aw r'
  };
}

// pick once per seed, independently of the drums, chord voicings and lead. these are also the starting points in the lyric editor.
function hook_book(profile,seed) {
  const lines={
    Deep:['hold me close','wait for the light','i feel you','stay till dawn'],
    Piano:['lift me up','love in the air','we are the light','give me one more'],
    Coast:['ride the wave','out of the blue','take me home','we glow like gold'],
    Garage:['say my name','move with me','can you feel it','keep me up'],
    Afro:['feel the heat','let love in','we rise as one','when the sun comes up'],
    Tech:['turn it up','bass down low','just one more','make it move'],
    Acid:['lose track of time','let it go','lights down low','we own the night'],
    Disco:['dance all night long','feel so good','turn the lights on','give it to me'],
    Latin:['come and dance','feel the drop','turn the heat up','move it to me'],
    Melodic:['reach for the stars','long way from home','hold on to me','lost in the night'],
    Bass:['drop it low','feel the bass','here we go','take it down']
  };

  if (!profile) {
    return Object.values(lines).flat();
  }

  const list=lines[profile];
  return list[(Math.imul(seed^0x723c1d,0x9e3779b1)>>>30)];
}

// plan musical roles in two-bar windows.
// turn counts completed phrases even while Hold freezes the backing.
// no draws from the instrument RNG, so voice edits and instrumental exports preserve the backing performance exactly.
function vocal_role(s,section,b,state,loop_bars,session,bars) {
  const {turn,repeat}=state;
  const cuts=s.delivery==='Chops', sparse=s.delivery==='Sparse';

  if (loop_bars) {
    if (!b) {
      return 'call';
    }

    if (!sparse && b===2) {
      return session&&!cuts?'answer':'tag';
    }

    if (loop_bars===8 && b===5 && !sparse) {
      return 'bridge';
    }

    return;
  }

  const shape=Math.imul(s.seed^Math.imul(turn+1,0x45d9f3b),0x9e3779b1)>>>25;

  // resolve an accented word against the harmony. prefer the steadier chord, or keep the pickup bar if the two options are equally good.
  function window(role,start,late=false) {
    if (b!==start && b!==start+1) {
      return;
    }

    let at=start+Number(late);

    if (session) {
      const clip=recording_map()[session[role][0]];

      if (clip.pitch!==null) {
        const quality=i=>{
          const chord=bars[(i+Math.floor((clip.offset+.65*clip.steps)/16))%bars.length];
          const d=chord.notes.map(n=>(n-clip.pitch-session.shift+24)%12);
          return d.includes(0)?2:d.includes(1)||d.includes(11)?-1:0;
        };

        if (quality(at)<quality(start+Number(!late))) {
          at=start+Number(!late);
        }
      }
    }

    if (b===at) {
      return role;
    }
  }

  const later=!!(shape&1);

  // holding an eight-bar hook should not hold the singer in a loop. give the instrumental a turn, then bring back a different part of the lyric.
  if (repeat && section!=='Dub' && section!=='Break' && section!=='Build') {
    if (repeat%4===2) {
      return;
    }

    if (repeat%4===1) {
      return session?window('bridge',1,later):window('tag',3,later);
    }

    if (repeat%4===3) {
      return window('call',3,later);
    }
  }

  switch(section) {
    case 'Groove':
      // establish the drums, hint at the lyric, then let the lead finish. a user-written or microphone line is heard immediately on first play.
      if (!turn && !session) {
        return b===0?'call':cuts && b===6?'tag':undefined;
      }

      if (!turn) {
        return window('tag',sparse?3:1,later);
      }

      if (turn%3===2) {
        return;
      }

      return window(turn%3?'answer':'call',later?1:4,!!(shape&2));
    case 'Hook':
      if (b<2) {
        return window('call',0,turn>1 && later);
      }

      if (!sparse && b<5) {
        return window('answer',shape&2?2:3,turn>1 && later);
      }

      if (!sparse && (cuts || shape&8) && b===6) {
        return 'tag';
      }

      return;
    case 'Response':
      if (sparse) {
        return;
      }

      return window(session?'bridge':'tag',later?1:4,!!(shape&4));
    case 'Dub':
      // give delay and drums an entire instrumental passage.
      return;
    case 'Lift':
      if (sparse) {
        return window(session?'answer':'call',3,later);
      }

      if (b<3) {
        return window(shape&4?'answer':'call',1,later);
      }

      return window('tag',5,!!(shape&2));
    case 'Break':
      if (b===0) {
        return session?'bridge':'call';
      }

      if (b===2 && session && !sparse) {
        return 'answer';
      }

      return;
    case 'Build':
      if (!sparse && b===(later?5:6)) {
        return 'tag';
      }

      return;
    case 'Drop':
      // keep the first two downbeats and the entire opening riff clear.
      return window('call',shape&2?2:4,later);
  }
}

function studio_line(s,section,b,loop_bars,cue,session,role,state) {
  const map=recording_map(), cuts=s.delivery==='Chops', tag=role==='tag';
  // preserve natural pickups and late consonants. select a shorter, complete performance for a tight loop instead of cutting off the singer mid-word.
  const room=cue?Infinity:16*((loop_bars||8)-b)-(section==='Build'?4:0);
  const fits=id=>map[id].offset+map[id].steps<=room;
  let pool=session[role].filter(fits);

  if (!pool.length && loop_bars && !b) {
    pool=session.tag.filter(fits);

    if (!pool.length) {
      pool=session.answer.filter(fits);
    }

    if (!pool.length) {
      pool=session.ids.filter(fits);
    }

    if (!pool.length) {
      // nothing this singer recorded is short enough: the hook's last word.
      const id=session.call[0], pieces=vocal_cuts(id), [start,length]=pieces.at(-1);
      return [[0,map[id].words.split(' ').at(-1),.4,0,Math.min(room-4,length*s.bpm/15),0,.6,{id,shift:session.shift,bpm:map[id].bpm,chop:[start,0]}]];
    }
  }

  if (!cue && !loop_bars) {
    // let a hook recur, but give short embellishments a longer rest.
    // keep the cooldown on the *recording* so a different sung inflection of a familiar lyric can still answer the next call.
    const rest=role==='call'?6:role==='tag'?12:8;
    pool=pool.filter(id=>state.clock-(state.heard?.[id]??-100)>=rest && (state.since>=(role==='call'?6:16) || map[id].words!==state.words));

    if (!pool.length && role==='bridge' && section==='Break') {
      pool=session.call.filter(id=>fits(id) && map[id].words!==state.words && state.clock-(state.heard?.[id]??-100)>=6);
    }
  }

  if (!pool.length) {
    return [];
  }

  const previous=state[role];

  if (pool.length>1 && pool.includes(previous)) {
    pool=pool.filter(id=>id!==previous);
  }

  const index=(Math.imul(s.seed+state.turn*131+b,0x45d9f3b)>>>8)%pool.length;
  const id=pool[index], clip=map[id];
  state[role]=id;
  state.words=clip.words;
  state.last=id;
  state.heard={...state.heard,[id]:state.clock};
  const steps=clip.offset, at=Math.floor(steps);
  const level=(section==='Break' ? .328 : tag ? .374 : .438)*(section==='Groove' ? .91 : 1);
  const lag=(steps-at)*15/s.bpm;
  const send=tag ? .82 : role==='answer' ? .65 : .47;
  const take={id,shift:session.shift,bpm:clip.bpm};
  const full=[at,clip.words,level,0,clip.steps,lag,send,take];

  if (cuts && tag && (section==='Build' || section==='Hook' && state.turn%2===1) && steps+clip.steps+4<room && at<12) {
    // one short anticipation, then the complete answer a beat later. keep the delay off the pickup so only the last syllable trails away.
    full[0]+=4;
    return [[at,clip.words.split(' ')[0]+'…',level*.74,0,2.6,lag,.05,take],full];
  }

  return [full];
}

function vocal_plan(s,section,b,bar,loop_bars,cue=false,state={turn:0,clock:0},bars=[bar]) {
  if (!s.vocal || s.vocal==='Off') {
    return [];
  }

  const session=s.vocal==='Studio'?studio_set(s):null;
  let role=vocal_role(s,section,b,state,loop_bars,session,bars);

  if (cue) {
    role='call';
  }

  if (!role || !cue && state.wait>0) {
    return [];
  }

  if (session) {
    return studio_line(s,section,b,loop_bars,cue,session,role,state);
  }

  const cuts=s.delivery==='Chops';
  const tag=role!=='call';

  // an imported take or written lyric has just one performance. leave longer gaps before another full statement and avoid back-to-back cuts.
  if (!cue && !loop_bars && state.since<(tag?3:5)) {
    return [];
  }

  const lag=.008 + (s.profile==='Garage' ? .009 : 0);
  const level=tag ? .301 : section==='Break' ? .322 : .41;
  const echo=tag || b===4 ? 1 : .53;

  if (s.vocal==='Take') {
    if (!s.take_steps) {
      return [];
    }

    const steps=tag?s.cut_steps:s.take_steps;
    const start=tag?2:steps>28 || loop_bars===1 && steps>13 ? 0:2;
    const room=loop_bars===1?16:32;

    if (tag && cuts) {
      return [2,6,10].map((p,i)=>[p,'Chop',level*(1-.1*i),0,Math.min(steps,i===2?5.8:2.1),lag,i===2?1:.1]);
    }

    return [[start,tag?'Chop':'Take',level,0,Math.min(steps,(tag?14:room)-start-.15),lag,echo]];
  }

  const words=(s.hook || hook_book(s.profile,s.seed)).split(' ');
  // choose a compact, singable range. re-voice the same melodic shape against each chord, including borrowed notes from the parallel harmony setting.
  const base=(s.timbre==='Low'?52:s.timbre==='Air'?60:57)+(s.seed>>>6)%3;

  const nearest=target=>{
    let best=0,distance=Infinity;

    for(const n of bar.notes) {
      const key=n+12*Math.round((target-n)/12);

      if (Math.abs(key-target)<distance) {
        best=key;
        distance=Math.abs(key-target);
      }
    }

    return best;
  };

  // a weak terminal syllable ("feel it") makes a poor cut on its own. echo the stressed word in that case.
  const weak=word=>['the','of','a','it','for','as','in','to','my','me'].includes(word);
  const unstressed=words.length>1 && weak(words.at(-1));
  const end=words.at(unstressed?-2:-1);

  if (tag) {
    // shorten the line in stages before the drums come back. keep the last beat of the build empty, even with a five-word lyric.
    if (b===6 && words.length>2 && (section==='Lift' || section==='Build')) {
      return [[2,words.at(-2),level,nearest(base+3),2.7,lag,.08],[5,words.at(-1),level*.91,nearest(base),3.3,lag,.28],[10,end,level,nearest(base+5),3.5,lag,.78]];
    }

    const echo_steps=cuts?[2,5,10]:[6];
    return echo_steps.map((p,i)=>[p,end,level*(1-.06*i),nearest(base+(i===1?5:0)),i===echo_steps.length-1?4.5:2.4,lag,i===echo_steps.length-1?1:.14]);
  }

  const swing=s.swing/1000;
  const pickup=(s.seed>>>3)&1;
  const rhythm=pickup? [[],[3],[1,6],[1,4,7],[0,3,6,9],[1,3,6,8,11]][words.length]: [[],[2],[2,7],[2,5,8],[1,4,6,10],[0,3,5,8,11]][words.length];
  const contour=(s.seed&1)?[3,5,3,2,0]:[5,2,4,3,0];

  return words.map((word,i)=>{
    const p=rhythm[i], final=i===words.length-1;
    const offset=lag+(p%2?swing*.65:0);
    const space=(final?16:rhythm[i+1])-p-offset*s.bpm/15-.035;
    const length=final?Math.min(unstressed?2.6:section==='Break'?9:6.3,space):space;
    const note=nearest(base+(final?0:contour[i])+(section==='Lift'?2:0));
    return [p,word,level*(weak(word) ? .82 : 1),note,length,offset,final?echo:.06];
  });
}

// the "vocals" stage writes the recorded singer's part here, in place of vocal_plan.
// one hook carries the song.
// each eight-bar phrase has a script of one letter a bar:
//   H the hook      R its reply       V a new line from the same singer
//   T a short tag   S the hook's own syllables, spread over the bar
//   c a riff of cut syllables, tuned to the chord     t its last word, echoed
//   a nobody sings: the chords answer in the rhythm of the hook
// the drop's script follows the kind of drop.
function vocal_data() {
  return vocal_data.all??={map:recording_map(),marks:recording_marks(),pitch:recording_pitch(),cuts:{}};
}

// the syllables of a clip as [start in 10 ms, length in seconds, MIDI pitch or 0].
function vocal_cuts(id) {
  const {map,marks,pitch,cuts}=vocal_data();

  if (cuts[id]) {
    return cuts[id];
  }

  const clip=map[id], track=pitch[id]||'', end=clip.steps*1500/clip.bpm;
  const starts=(marks[id]?.[4]||[]).filter(at=>at<end-6);

  if (!starts.length) {
    starts.push(0);
  }

  return cuts[id]=starts.map((at,i)=>{
    const to=starts[i+1]??end, heard=[];

    for(let k=at+3;k<Math.min(to,at+28);k++) {
      const v=parseInt(track.substr(2*k,2),16);

      if (v) {
        heard.push(v);
      }
    }

    heard.sort((a,b)=>a-b);
    return [at,(to-at)/100,heard.length>3?30+heard[heard.length>>1]/4:0];
  });
}

// the "record" stage: a style's own scripts (plans, presets.js), for the phrasing the style comes with. null where it keeps the shared ones.
function record_script(s,c,long) {
  if (s.delivery!==presets[s.base]?.delivery) {
    return null;
  }

  const quiet=c.section==='Break' || c.section==='Build';
  const name=c.section==='Groove' && c.mixin?'Mixed':c.starting || (c.entry && plans[s.base].say.Entry?'Entry':quiet?c.long?'Break':'Break4':c.section==='Drop' && c.run%2?'Drop2':c.section);
  return c.plan.say[name]?.[long?1:0]||null;
}

// the "cuts" stage: the same scripts with the cut syllables kept as an accent.
// at most one riff of them in a phrase, and a last word is thrown to the echo once instead of being struck again.
// the bars they leave are sung in the styles that were mostly cuts, and left to the band in the others.
function vocal_accents(s,c,long) {
  const cuts=s.delivery==='Chops', way=c.turn+(c.groove&1);
  const pick=(...list)=>list[way%list.length];

  switch(c.section) {
    case 'Groove':
      if (c.mixin) {
        return '.......t';
      }

      if (c.opening) {
        return '....H..t';
      }

      return cuts?pick('....c...','....H..t'):long?pick('....H...','..R....t'):pick('....H..t','V.V.H...');
    case 'Hook':
      if (c.repeat%4===3) {
        return cuts?'...c....':'.......t';
      }

      return cuts?pick('H.a.HR.c','H..RH.c.'):long?pick('H...R..t','V..aH...','R...V..c'):pick('HaR.HaVt','VVVVHaR.','VVR.HaVV','H.VVRaVt');
    case 'Response': return cuts?pick('R.a.V..c','V..R....'):long?'V...R...':pick('VVRaV.V.','R.VVRaVt');
    case 'Dub': return cuts?'....c...':'....t...';
    case 'Lift': return cuts?pick('H.R.H..c','HR..H.R.'):long?pick('H...R..c','R...H..t'):pick('HaR.HaRt','HcR.H.V.');
    case 'Drop':
      if (c.shape==='Fake-out' && !c.run) {
        return cuts?'.H..a.RH':long?'.H...R..':'.HaR.HaV';
      }

      if (cuts) {
        return c.run%2?'H.R.H..c':'.c.aH.R.';
      }

      if (c.run%2) {
        return long?'R...H..c':c.groove&1?'VVVVHaR.':'VVR.HaVV';
      }

      if (c.gapped) {
        return long?'H..aR...':'HaR.HaVt';
      }

      if (long) {
        return '.cH..aR.';
      }

      return ['Anthem','Slam','Half-time'].includes(c.shape)?'.cHaR.Ha':'..HaRcH.';
  }

  return null;
}

function vocal_script(s,c,long) {
  if (c.plan) {
    const script=record_script(s,c,long);

    if (script) {
      return script;
    }
  }

  if (s.stages?.cuts!==false && s.delivery!=='Sparse') {
    const script=vocal_accents(s,c,long);

    if (script) {
      return script;
    }
  }

  const cuts=s.delivery==='Chops', sparse=s.delivery==='Sparse', way=c.turn+(c.groove&1);
  const pick=(...list)=>list[way%list.length];

  switch(c.section) {
    case 'Groove':
      if (c.mixin) {
        return '......St';
      }

      if (sparse) {
        return '....R...';
      }

      if (c.opening) {
        return 't.S.H..t';
      }

      return cuts?pick('..S.c..t','..c.H..t'):long?pick('..S.H...','..R...St'):pick('..S.H..t','V.V.H..t');
    case 'Hook':
      if (c.repeat%4===3) {
        return cuts?'...c...t':'...t...t';
      }

      if (sparse) {
        return pick('H...R...','H...V...');
      }

      return cuts?pick('HcacHctc','SccaH.Rc'):long?pick('H..cR..t','V..aH..t','R..tV..c'):pick('HaRtHaVt','VVVVHaRt','VVRtHaVV','HtVVRaVt');
    case 'Response':
      if (sparse) {
        return 'R.......';
      }

      return cuts?pick('cRcacVct','ccRaccVt'):long?'V...R..t':pick('VVRaV.Vt','RtVVRaVt');
    case 'Dub': return sparse?'........':cuts?'c..tc..t':'t...t..t';
    case 'Lift':
      if (sparse) {
        return 'H...R...';
      }

      return cuts?pick('HcRcHcRt','HccaHcct'):long?pick('H..cR..t','R..cH..t'):pick('HaRtHaRt','HcRtHcVt');
    case 'Break':
    case 'Build':
      // the last phrase of a breakdown has four bars before its build.
      if (!c.long) {
        return (sparse?c.first?'H...':'R...':long?c.first?'H...':'R...':c.first?'H.R.':'R.V.')+'....';
      }

      return sparse?pick('H.......','V.......'):long?pick('H...R...','V...H...'):pick('H.R.V.R.','V.V.R.H.');
    case 'Drop':
      {
        if (sparse) {
          return c.run%2?'........':'..H.....';
        }

        if (c.shape==='Fake-out' && !c.run) {
          return cuts?'.Hc.accH':long?'.H..cR..':'.HaRtHaV';
        }

        if (cuts) {
          return c.run%2?'cccaHcct':'.ccaHcct';
        }

        if (c.run%2) {
          return long?'R..cH..t':c.groove&1?'VVVVHaRt':'VVRtHaVV';
        }

        if (c.gapped) {
          return long?'H..aR..t':'HaRtHaVt';
        }

        if (long) {
          return '.cH..aR.';
        }

        return ['Anthem','Slam','Half-time'].includes(c.shape)?'.cHaRtHa':'ScHaRcHt';
      }
  }

  return '........';
}

// how the recorded singer is arranged, as someone can set it in the Vocals box.
// `s.voice` holds what they changed.
// every default is the arranger's own choice, so a config that says nothing sings exactly as it did before these controls existed.
//   rest     parts of a track the singer sits out: Groove, Hook, Break, Build, Drop
//   lines    'All', or 'Hook' for the hook without its replies and verses
//   double   the hook is double-tracked where the track is full
//   harmony  a third above and below at the peaks
//   second   a long track brings a second hook by the same singer
//   journey  every return of the hook is delivered in its own way
//   cuts     level of the cut syllables, in percent. 0 leaves them out
//   echo     how much of the voice goes to the echo, in percent
//   singer   the name of the only singer to choose hooks from, or none
function voice_controls(s) {
  const v=s?.voice||{}, names=Object.values(studio_sets.singers??=recording_singers()).map(who=>who.name), level=(x,max)=>Number.isInteger(x) && x>=0 && x<=max?x:100;

  return {
    rest:['Groove','Hook','Break','Build','Drop'].filter(part=>Array.isArray(v.rest) && v.rest.includes(part)),
    lines:v.lines==='Hook'?'Hook':'All',
    double:v.double!==false,
    harmony:v.harmony!==false,
    second:v.second!==false,
    journey:v.journey!==false,
    cuts:level(v.cuts,150),
    echo:level(v.echo,200),
    singer:names.includes(v.singer)?v.singer:''
  };
}

// a long track has more than one song in it.
// every second time round, the same singer brings another hook in the same key, and the first one returns between.
function vocal_theme(s,groove) {
  const set=studio_set(s), turn=groove-1;

  if (!(turn&1) || !set.partners.length || !voice_controls(s).second) {
    return set;
  }

  const at=Math.imul(s.seed^0x5bd1e995,0x9e3779b1)>>>7;
  return studio_set({...s,session_id:set.partners[(at+(turn>>1))%set.partners.length]});
}

// the "journey" stage: how close, how wide and how many the singer is, by how far the song has come. the lines and their places stay the same.
//   room     how much of the voice reaches the reverb
//   send     how much of it is thrown to the echo, where that differs
//   wide     level of the two late copies beside a doubled line
//   thirds   level of the harmonies
//   duet     the harmonies join in a breakdown, where there are none otherwise
//   tail     the second hook of a phrase may come back as its last words alone
// before is the number of drops so far, with the one that plays. last: no other drop comes after this one, so it takes the place of the biggest.
function vocal_journey(section,before,last) {
  switch(section) {
    case 'Hook':
    case 'Response': return before?{wide:1.2,tail:true}:{wide:.7};
    case 'Break': return before?{room:.6,send:.6,thirds:.5,duet:true}:{room:.42,send:.5,level:1.05};
    case 'Build': return before || last?{wide:1.3,thirds:1.2}:{};
    case 'Drop':
    case 'Lift': return before>1 || last?{wide:1.6,thirds:1.35}:{wide:.85,thirds:.75};
  }

  return {};
}

// hooks that can be said by their last words: where those begin, in sixteenths from the start of the clip, and what they are.
// each begins after a pause the singer makes herself, so that no word is cut into.
function hook_tail(id) {
  return {
    'e_128-15':[17.9,'I feel'],
    'fs_122-44':[14.2,'Ready to go'],
    'e_125-21':[8.4,'I\'m burning up'],
    'ab_124-6':[14.2,'Understand me'],
    'fs_122-7':[4.4,'Feel it'],
    'fs_122-6':[3.2,'Feel it'],
    'ab_124-62':[2.5,'My way'],
    'e_128-37':[5.9,'Top of the world'],
    'e_128-33':[8.2,'Going down'],
    'f_124-15':[8.3,'Next to you'],
    'fs_122-82':[5.9,'What I know'],
    'vasas-0':[7.2,'I\'m sweet on you'],
    'vasas-1':[10.1,'I\'m sweet on you'],
    'vasas-2':[7.3,'The living room floor'],
    'vasas-3':[7.4,'The living room floor']
  }[id];
}

// one bar of the part: {events, answer}. c is what the score knows of the bar, state the singer's memory. state.busy is how many sixteenths of this bar the line before it still needs.
function vocal_song(s,c,state) {
  const set=vocal_theme(s,c.groove), {map,marks}=vocal_data(), events=[];
  const cuts=s.delivery==='Chops', sparse=s.delivery==='Sparse';
  const roll=(a,n)=>(Math.imul(s.seed^Math.imul(a+1,0x9e3779b1),0x45d9f3b)>>>8)%n;
  const hook=set.call[roll(3,set.call.length)], H=map[hook];
  const reach=id=>map[id].offset+map[id].steps, long=reach(hook)>27;
  const take=id=>({id,shift:set.shift,bpm:map[id].bpm});
  let busy=state.busy||0, answer=null, from;

  // the last words of a hook that began to count in the bar before.
  if (state.later) {
    if (state.later.clock===state.clock) {
      events.push(state.later.event);
    }

    if (state.later.clock<=state.clock) {
      state.later=null;
    }
  }

  const peak=c.section==='Drop' || c.section==='Lift', quiet=c.section==='Break' || c.section==='Build';
  // what someone set in the Vocals box. a part of the track the singer sits out has no voice at all, and a line already begun runs to its end.
  const ctl=voice_controls(s), cut_level=ctl.cuts/100;
  const way=c.journey && ctl.journey?vocal_journey(c.section,c.journey.before,c.journey.last):null;
  const echo=send=>ctl.echo===100?send:Math.min(1.25,send*ctl.echo/100);

  if (ctl.rest.includes({Groove:'Groove',Dub:'Groove',Hook:'Hook',Response:'Hook',Break:'Break',Build:'Build',Drop:'Drop',Lift:'Drop'}[c.section])) {
    state.busy=Math.max(0,busy-16);
    return {events,answer,until:busy};
  }

  function sing(id,level,send,start=map[id].offset,extra={},steps=map[id].steps) {
    const at=Math.floor(start);

    if (!ctl.double) {
      delete extra.double;
    }

    if (way) {
      level*=way.level??1;
      send=way.send??send;

      for(const name of ['room','wide','thirds']) {
        if (way[name]) {
          extra[name]=way[name];
        }
      }

      if (way.duet && extra.lead) {
        extra.duet=true;
      }
    }

    if (extra.tail) {
      // the place of the whole line is kept, for the band to leave free.
      const [skip,words]=extra.tail, place=start+skip, on=Math.floor(place)%16;
      const event=[on,words,level,0,steps-skip,(place-Math.floor(place))*15/s.bpm,echo(send),{...take(id),...extra,tail:undefined,skip,after:Math.floor(place)-at,from:skip*1500/map[id].bpm}];

      if (place<16) {
        events.push(event);

      } else {
        state.later={clock:state.clock+Math.floor(place/16),event};
      }

      from=at;

    } else {
      events.push([at,map[id].words,level,0,steps,(start-at)*15/s.bpm,echo(send),{...take(id),...extra}]);
    }

    busy=start+steps;
    state.words=map[id].words;
    state.last=id;
    state.heard={...state.heard,[id]:state.clock};
  }

  // a slice of a clip. pitched ones move to the nearest note of the chord, or to the one above or below it, by a fourth at the most.
  function slice(id,k,at,gate,level,{way=null,pan=0,send=.2,thin=false,back=false}={}) {
    if (!c.chops || at>=16 || !cut_level) {
      return;
    }

    const [start,length,midi]=vocal_cuts(id)[k];
    let move=0;

    if (way!==null && midi) {
      const own=midi+set.shift, near=[];

      for(let d=-5;d<=5;d++) {
        if (c.bar.notes.some(n=>(Math.round(own)+d-n)%12===0)) {
          near.push(d);
        }
      }

      near.sort((a,b)=>Math.abs(a)-Math.abs(b));
      const up=near.filter(d=>d>near[0]).sort((a,b)=>a-b), down=near.filter(d=>d<near[0]).sort((a,b)=>b-a);
      move=(way>0?up[0]:way<0?down[0]:near[0])??near[0]??0;
    }

    const steps=Math.min(gate,back?gate:length*s.bpm/15), whole=Math.floor(at);

    events.push([
      whole,'chop',level*cut_level,0,steps,(at-whole)*15/s.bpm+(whole%2?c.late:0),echo(send),
      {...take(id),chop:[start,move],pan,...(thin?{thin}:null),...(back?{back}:null)}
    ]);
  }

  // the syllable the last word of a line starts on.
  function last_cut(id) {
    const cuts=vocal_cuts(id), at=(marks[id]?.[0]??0)*1500/map[id].bpm;
    return cuts.reduce((best,[start],k)=>Math.abs(start-at)<Math.abs(cuts[best][0]-at)?k:best,0);
  }

  const syllables=vocal_cuts(hook), tail=last_cut(hook);

  function line(letter,b,script) {
    const next=[...script].findIndex((x,i)=>i>b && 'HRVT'.includes(x));
    const room=next<0?(8-b)*16+4:(next-b)*16+(script[next]==='H'?H.offset:5);

    if (letter==='H') {
      // a second statement in the phrase may be the singer's other take.
      const other=c.plan?.loop?null:set.call.find(id=>id!==hook);
      const id=other && script.indexOf('H')<b && reach(other)<=room && map[other].offset>=busy?other:hook;

      if (map[id].offset>=busy) {
        return id;
      }

      return map[hook].offset+1>=busy?hook:null;
    }

    const pool=letter==='R'?set.answer:letter==='T'?set.tag:set.verse;
    let best=null, high=-Infinity;

    for(const [i,id] of (letter==='V'?pool:[...pool,...set.tag]).entries()) {
      const clip=map[id];

      if (clip.offset<busy || reach(id)>room || clip.words===state.words || clip.words===H.words) {
        continue;
      }

      const rest=Math.min(96,state.clock-(state.heard?.[id]??-99));

      // a verse waits until the singer has been through most of the others.
      if (letter==='V' && rest<Math.min(32,2*pool.length)) {
        continue;
      }

      let fit=0;

      if (clip.pitch!==null) {
        const chord=c.bars[(b+Math.floor((clip.offset+.65*clip.steps)/16))%c.bars.length];
        const d=chord.notes.map(n=>(n-clip.pitch-set.shift+36)%12);
        fit+=d.includes(0)?1:d.includes(1)||d.includes(11)?-.8:0;
      }

      const score=fit+rest/24+(i<pool.length?.6:0)+roll(c.turn*31+b*7+i,100)/120;

      if (score>high) {
        high=score;
        best=id;
      }
    }

    return best;
  }

  // with the hook alone, the bars of its replies and verses are left empty.
  const written=vocal_script(s,c,long), script=ctl.lines==='Hook'?written.replace(/[RVT]/g,'.'):written, letter=script[c.b];

  if (c.section==='Build' && !sparse) {
    // the line is timed backwards from the drop.
    // its last word lands on the downbeat, or on the beat the band leaves empty when the hook itself opens the drop.
    // a reversed vowel pulls into the line.
    // nothing else is sung in a build: a syllable repeated faster each bar was tried here and was taken out, as too much voice before a drop.
    const short=[...set.answer,...set.tag].filter(id=>map[id].steps<14 && (marks[id]?.[0]??9)<12);
    // in some styles the hook itself is sung over the silence, on its own, and starts again with the band.
    const alone=c.plan?.alone && H.offset+63.5>=H.steps;
    const id=!alone && c.gapped && short.length && ctl.lines!=='Hook'?short[roll(c.groove+17,short.length)]:hook, last=marks[id]?.[0]??0;
    const start=alone?Math.min(64-last,63.5+H.offset-H.steps):(c.gapped && id!==hook?60:64)-last;
    const bar=4+Math.floor(start/16), at=((start%16)+16)%16;

    if (c.b===bar && busy<=at+.5) {
      const room=c.gapped && id!==hook?64+H.offset-.4-start:Infinity;
      sing(id,.46,.34,at,{double:true,...(set.harmonize?{lead:true}:null)},Math.min(map[id].steps,room));
    }

    const pull=c.b===bar && at>=5?at:c.b===bar-1 && at<5?16+at:0;

    if (pull) {
      slice(id,0,Math.max(0,pull-6),Math.min(6,pull),.3,{back:true,send:.6});
    }

  } else if ('HRVT'.includes(letter)) {
    const id=line(letter,c.b,script)||(c.plan && letter==='V'?line('R',c.b,script):null);

    if (id) {
      const main=id===hook || set.call.includes(id), full=peak || c.section==='Hook';
      const after=script[c.b+1], open=!after || '.a'.includes(after);
      // only words this track has already sung whole.
      const known=Object.keys(state.heard||{}).some(old=>map[old]?.words===map[id].words);
      const tail=way?.tail && known && letter==='H' && script.indexOf('H')<c.b && hook_tail(id);
      sing(id,(main?.45:.42)*(c.section==='Groove'?.92:1),quiet?.8:open?.62:.4,Math.max(map[id].offset,Math.min(busy,map[id].offset+1)),{...(full && main?{double:true}:null),...(main && set.harmonize?{lead:true}:null),...(c.opening && c.b<4?{thin:true}:null),...(tail?{tail}:null)});
    }

    // the second time round the cut-up riff plays on under the hook.
    if (letter==='H' && peak && c.bigger && !sparse && s.stages?.cuts===false) {
      for(const [k,q] of [7,10,14].entries()) {
        if (q>H.offset+4) {
          slice(hook,(k+c.groove)%syllables.length,q,1.5,.11,{way:[0,1,0][k],pan:k%2?.75:-.75,send:.4});
        }
      }
    }

  } else if (letter==='S') {
    // after a word that landed on the downbeat the slices wait for beat 3.
    const spots=busy>1?[8,10,12,14]:[[0,3,6,10],[2,5,8,12],[0,4,7,10]][roll(c.groove+5,3)];
    const count=Math.min(4,syllables.length);
    spots.filter(q=>q>=busy-2).forEach((q,k,all)=>slice(hook,k%count,q,Math.min(3.6,(all[k+1]??16)-q-.1),.36,{pan:k%2?.2:-.2,send:k===all.length-1?.7:.2,thin:!!c.opening}));

  } else if (letter==='c') {
    // a riff of four bars: a call, an answer, the call with other syllables, and an answer that climbs. its rhythm belongs to the groove.
    if (s.stages?.cuts!==false) {
      // two or three syllables, never the same one twice running, with room for each to be heard as a sung note.
      const cell=[[2,8,13],[0,6,11],[3,10],[2,7,12],[4,10]][roll(c.groove+11,5)].filter(q=>q>=busy), first=roll(c.groove+19,syllables.length);
      cell.slice(0,syllables.length).forEach((q,k,all)=>slice(hook,(first+k)%syllables.length,q,Math.min(3.6,(all[k+1]??16)-q-.3),.3*[1,.88,.94][k],{way:[0,1,0][k],pan:[-.3,.3,0][k],send:k===all.length-1?.6:.24}));

    } else {
      const at=c.b&3, cells=[[[2,5,10,13],[2,5,7,10]],[[0,3,6,10],[0,3,6,12,14]],[[3,6,11,14],[3,6,10]],[[0,6,8,14],[2,6,8,12]],[[2,7,10],[2,7,10,12,14]]];
      const cell=at===3?[2,5,8,10,12,14]:cells[roll(c.groove+11,cells.length)][at&1];
      const tune=at===3?[-1,0,0,1,1,1]:[[0,0,1,0,-1],[0,1,0,-1,0],[0,0,-1,0,1]][(roll(c.groove+13,3)+(at&1))%3];
      // every other phrase the riff is made of another line.
      const others=[hook,...set.answer,...set.verse].filter(id=>vocal_cuts(id).length>2), source=c.turn&1 && others.length?others[roll(c.turn+37,others.length)]:hook;
      const pieces=vocal_cuts(source), first=roll(c.groove+19,pieces.length)+(at===2?1:0);
      cell.filter(q=>q>=busy).forEach((q,k,all)=>slice(source,(first+[0,0,1,0,1,2][k])%pieces.length,q,Math.min(2.4,(all[k+1]??16)-q-.1),(cuts||peak?.31:.25)*[1,.84,.94,.88,1,1][k],{way:tune[k],pan:[-.45,.45,-.2,.3,0,0][k],send:k===all.length-1?.6:.24}));
    }

  } else if (letter==='t') {
    const spots=c.section==='Dub'?[4]:[[8,11,14],[6,9,12],[4,10]][roll(c.turn+23,3)];
    const said=c.section!=='Dub' && state.last && set.family.includes(state.last) && state.clock-(state.heard?.[state.last]??-9)<4?state.last:hook;
    spots.filter(q=>q>=busy).slice(0,s.stages?.cuts===false?3:1).forEach((q,k)=>slice(said,last_cut(said),q,c.section==='Dub'?6:2.6,.3*[1,.8,.62][k],{pan:[0,.5,-.5][k],send:.5+.2*k,thin:!!c.opening && c.b<4}));

  } else if (letter==='a' && busy<9) {
    const steps=[...new Set(syllables.map(([at])=>Math.round(H.offset+at*H.bpm/1500)%16))].filter(q=>q>=busy && q<15).sort((x,y)=>x-y);
    const apart=steps.filter((q,i)=>!i || q-steps[i-1]>1);

    if (apart.length>1) {
      answer=Object.fromEntries(apart.slice(0,5).map((q,i,all)=>[q,i===all.length-1?3.4:Math.min(1.8,all[i+1]-q-.2)]));
    }
  }

  state.busy=Math.max(0,busy-16);
  return {events,answer,until:busy,from};
}

// original additive singing voice.
// formants describe the vowel independently of the fundamental.
// interpolate spectral envelopes at control rate and synthesize only partials below Nyquist.
// noise has its own moving passband.
// stage 7 ("vocals"): what an engineer does to a vocal before it reaches the mix, done once per clip.
// rumble is removed, harsh S sounds are held down, a slow rider evens the level inside the phrase, and the clip is brought to the level every other clip has. level is the clip's own sung level in dBFS from recording_marks().
// clips are 44.1 kHz.
function polish_voice(samples,level=-14.5) {
  const rate=44100, n=samples.length, out=new Float32Array(n);

  const section=(hz,q,high)=>{
    const w=2*Math.PI*hz/rate, a=Math.sin(w)/(2*q), c=Math.cos(w), norm=1/(1+a);
    return high?[(1+c)/2*norm,-(1+c)*norm,(1+c)/2*norm,-2*c*norm,(1-a)*norm]:[(1-c)/2*norm,(1-c)*norm,(1-c)/2*norm,-2*c*norm,(1-a)*norm];
  };

  const run=([b0,b1,b2,a1,a2],x,y)=>{
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<n;i++) { const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1; x1=x[i]; y2=y1; y1=v; y[i]=v; }
    return y;
  };

  // 1. high-pass at 100 Hz, then 2.5 dB out of the boxy range at 360 Hz,
  // made up in the level of the whole clip.
  run(section(100,.707,true),samples,out);
  const energy=()=>{ let e=0; for(let i=0;i<n;i++) e+=out[i]*out[i]; return e; };
  const whole=energy();

  run((()=>{
    const A=10**(-2.5/40), w=2*Math.PI*360/rate, a=Math.sin(w)/2, c=Math.cos(w), norm=1/(1+a/A);
    return [(1+a*A)*norm,-2*c*norm,(1-a*A)*norm,-2*c*norm,(1-a/A)*norm];
  })(),Float32Array.from(out),out);

  const boxy=Math.sqrt(whole/(energy()||1));
  // 2. de-esser. When the band above 5.5 kHz carries more than its share of
  // the signal, that band alone is turned down, by 9 dB at most.
  const hiss=run(section(5500,.707,true),out,new Float32Array(n));
  const fast=1-Math.exp(-1/(rate*.001)), slow=1-Math.exp(-1/(rate*.045));
  let top=0, all=0, held=1;
  const hissing=new Uint8Array(n);

  for(let i=0;i<n;i++) {
    const h=Math.abs(hiss[i]), a=Math.abs(out[i]);
    top+=(h>top?fast:slow)*(h-top);
    all+=(a>all?fast:slow)*(a-all);
    const share=top/(all+1e-6), want=share>.42?Math.max(.35,(.42/share)**1.5):1;
    held+=(want<held?.02:.002)*(want-held);
    out[i]-=hiss[i]*(1-held);

    if (held<.8) {
      hissing[i]=1;
    }
  }

  // 3. rider. A 300 ms level follows the phrase; where it leaves the clip's
  // own average, 60% of the difference is taken back, within 4.5 dB.
  const window=Math.round(rate*.3), power=new Float64Array(n+1);
  for(let i=0;i<n;i++) power[i+1]=power[i]+out[i]*out[i];
  let sum=0, count=0;
  const local=i=>{ const a=Math.max(0,i-window/2|0), b=Math.min(n,i+window/2|0); return (power[b]-power[a])/(b-a); };
  let loudest=0;
  for(let i=0;i<n;i+=441) loudest=Math.max(loudest,local(i));

  for(let i=0;i<n;i+=441) {
    const v=local(i);

    if (v>loudest*1e-3) {
      sum+=v;
      count++;
    }
  }

  const average=sum/Math.max(1,count), ease=1-Math.exp(-1/(rate*.08));
  // 4. the clip's level. Every clip lands on the same sung level.
  const match=boxy*Math.min(2,Math.max(.5,10**((-14.5-level)/20)));
  let ride=1, peak=0;

  for(let i=0;i<n;i++) {
    if ((i&63)===0) {
      const v=local(i);
      // the rider follows the sung level. it holds still through an S.
      const want=hissing[i]?ride:v>loudest*1e-3?Math.min(1.68,Math.max(.6,(average/v)**.3)):1;
      ride+=64*ease*(want-ride);
    }

    out[i]*=ride*match;

    if (Math.abs(out[i])>peak) {
      peak=Math.abs(out[i]);
    }
  }

  if (peak>.98) {
    for(let i=0;i<n;i++) out[i]*=.98/peak;
  }

  return out;
}

// the "harmonies" stage.
// a copy of a clip a third higher or lower in its own key, with the vowels left where they were: two-period grains taken at the singer's pitch marks are laid down again at a new spacing (TD-PSOLA). pitch is the clip's entry in recording_pitch(), root the pitch class of the natural minor scale the clip is sung in, steps the interval in scale degrees.
// frames with no pitch are copied as they are.
// the copy is made a piece at a time, advance(count) at each call, so that a line can start singing before all of its harmony exists.
function voice_harmony(samples,pitch,root,steps) {
  const voice=voice_harmonist(samples,pitch,root,steps);
  voice.advance(samples.length);
  return voice.out;
}

function voice_harmonist(samples,pitch,root,steps) {
  const n=samples.length, frames=pitch.length>>1, out=new Float32Array(n);
  const scale=[0,2,3,5,7,8,10], period=new Float32Array(frames), semis=new Int8Array(frames);

  for(let k=0;k<frames;k++) {
    const v=parseInt(pitch.substr(2*k,2),16);

    if (!v) {
      continue;
    }

    const midi=30+v/4, d=((Math.round(midi)-root)%12+12)%12;
    period[k]=44100/(440*2**((midi-69)/12));
    let i=0;

    for(let j=1;j<7;j++) {
      if (Math.abs(scale[j]-d)<Math.abs(scale[i]-d)) {
        i=j;
      }
    }

    const j=i+steps;
    semis[k]=scale[(j%7+7)%7]+12*Math.floor(j/7)-scale[i];
  }

  // the interval at a frame is the commonest one of the five around it, so a wavering note does not flip between a major and a minor third.
  const ratio=new Float32Array(frames).fill(1);

  for(let k=0;k<frames;k++) {
    if (!period[k]) {
      continue;
    }

    const near=[];

    for(let j=Math.max(0,k-2);j<=Math.min(frames-1,k+2);j++) {
      if (period[j]) {
        near.push(semis[j]);
      }
    }

    near.sort((a,b)=>a-b);
    ratio[k]=2**(near[near.length>>1]/12);
  }

  const frame_at=t=>Math.min(frames-1,Math.max(0,Math.round((t-727)/441)));
  // pitch marks: one a period, each moved to the tallest sample nearby.
  const marks=[];
  let t=0, u=0, i=0, reached=0;

  function mark() {
    const P=period[frame_at(t)];
    let at=t;

    if (P) {
      let best=-Infinity;

      for(let i=Math.max(0,Math.round(t-P/3)),to=Math.min(n-1,Math.round(t+P/3));i<=to;i++) {
        if (samples[i]>best) {
          best=samples[i];
          at=i;
        }
      }
    }

    marks.push(at);
    t=at+(P||220);
  }

  // everything before the returned position is finished: no later grain reaches back further than the longest period, 14 ms.
  function advance(count) {
    reached=Math.min(n,reached+count);

    while(u<n && u<reached+640) {
      while(t<n && t<u+1300) mark();
      while(i+1<marks.length && Math.abs(marks[i+1]-u)<Math.abs(marks[i]-u)) i++;
      const k=frame_at(marks[i]), P=period[k]||220, r=period[k]?ratio[k]:1, centre=marks[i], gain=1/r;

      for(let at=Math.max(0,Math.ceil(u-P)),to=Math.min(n-1,Math.floor(u+P));at<=to;at++) {
        const x=at-u, src=centre+x, j=Math.floor(src);

        if (j<0 || j+1>=n) {
          continue;
        }

        out[at]+=(samples[j]+(src-j)*(samples[j+1]-samples[j]))*(.5+.5*Math.cos(Math.PI*x/P))*gain;
      }

      u+=P/r;
    }

    return reached;
  }

  return {out,advance};
}

function make_singer(rate,bank,polish=false) {
  const phones={
    // F1, F2, F3, F2/F1, F3/F1, voicing, duration (ms), frication, centre
    ah:[810,1220,2660,.53,.21,1],
    ae:[740,1810,2660,.55,.22,.99],
    eh:[570,1890,2640,.62,.23,.96],
    ee:[310,2350,3140,.54,.24,.96],
    ih:[410,2070,2730,.61,.27,.93],
    uh:[640,1240,2580,.57,.22,.95],
    er:[490,1370,1660,.58,.51,.93],
    oo:[340,850,2380,.56,.12,.94],
    aw:[550,930,2580,.58,.17,1],
    o:[480,950,2500,.54,.17,1],
    w:[270,690,2280,.41,.12,.63,68],
    y:[260,2530,3220,.64,.31,.66,62],
    r:[390,1240,1580,.51,.49,.72,61],
    l:[342,995,2620,.4,.23,.77,82],
    m:[255,1050,2290,.17,.07,.59,78],
    n:[285,1660,2590,.22,.11,.57,63],
    ng:[320,2020,2870,.17,.13,.6,71],
    v:[310,1100,2270,.29,.11,.43,68,.11,2450],
    z:[290,1680,2700,.32,.14,.36,75,.18,5750],
    dh:[320,1430,2510,.3,.12,.49,48,.092,3010],
    f:[340,1210,2160,.2,.2,0,87,.18,3900],
    th:[320,1500,2600,.2,.2,0,72,.136,4650],
    s:[330,1800,2600,.2,.2,0,91,.26,6100],
    sh:[320,1650,2600,.2,.2,0,97,.25,3300],
    h:[550,1420,2440,.45,.23,0,85,.125,1130],
    ch:[370,1740,2810,.2,.2,0,83,.26,3750],
    j:[320,1780,2830,.36,.14,.27,78,.21,3500],
    b:[265,830,2230,.31,.1,.36,42,.105,1080],
    p:[300,920,2300,.2,.2,0,46,.19,1350],
    d:[280,1810,2610,.44,.19,.34,42,.15,3850],
    t:[310,1810,2660,.2,.2,0,52,.25,5270],
    g:[280,1740,2160,.43,.18,.33,48,.14,1740],
    k:[340,1780,2170,.2,.2,0,59,.24,2060]
  };

  const glides={ay:['eh','ee'],ai:['ah','ih'],ow:['ah','oo'],oh:['o','oo']};
  const words={};
  const stops_air=new Set([phones.t,phones.k,phones.p,phones.d,phones.g,phones.b]);

  for(const [word,spelling] of Object.entries(voice_words())) {
    let fixed=0;
    const path=[];

    for(const id of spelling.split(' ')) {
      const arc=glides[id];

      if (arc) {
        path.push([phones[arc[0]],.67],[phones[arc[1]],.33]);

      } else {
        fixed+=phones[id][6]||0;
        path.push([phones[id],phones[id][6]?0:1]);
      }
    }

    words[word]={path,fixed};
  }

  const tau=2*Math.PI, tick=Math.max(16,Math.floor(rate*.002));
  const sine=bank.waves.sine[0].data;
  const amp=new Float64Array(48), slope=amp.slice(), stops=new Float64Array(10);
  const offsets=amp.map((_,i)=>(i*i*18.1)%2048);
  // a quiet, independently drifting double supports the vowel. keep the consonants centred so the second pass cannot blur the word onset.
  let twin=0,ratio=1;
  let t=0,length=0,wait=0,path,phone,index,phase=0,step=0,pitch=0,partials=0;
  let noise=0,noise_step=0,seed=17,y1=0,y2=0,pole=0,source=null,from=0,speed=1;
  let level=0,colour=1,breath=0,lower=0,slide=0,previous=0,last_end=0;
  const radius=Math.exp(-Math.PI*1450/rate), drive=Math.sqrt(1-radius**2);
  const out={left:0,right:0,send:0,room:1,active:false};
  // a manual retrigger can interrupt a long recording. bring the previous sample to zero during the new pickup to avoid a splice click.
  const ramp=Math.round(.003*rate);
  let fade=0,old_l=0,old_r=0;

  function interrupt() {
    old_l=out.left;
    old_r=out.right;
    fade=old_l || old_r ? ramp : 0;
  }

  function clear(smooth=false) {
    if (smooth) {
      interrupt();

    } else {
      fade=0;
    }

    length=0;
    t=0;
    source=null;
    previous=0;
    out.left=out.right=out.send=0;
    out.active=false;
  }

  const studio=studio_player(rate);
  // the harmonies stage: two more players for the line a third above and a third below, made the first time a clip is asked for them.
  const above=studio_player(rate), below=studio_player(rate);
  let pitches=null, stacked=false, parts=null;
  let recorded=false,throw_gain=0;
  // the vocals stage: polished clips, then a peak compressor, a presence lift, and on hook lines two delayed, slowly drifting copies to the sides.
  const marks=polish?recording_marks():null;

  if (polish) {
    for(const id in bank.recordings) bank.recordings[id].polished??=polish_voice(bank.recordings[id].left,marks[id]?.[1]);
  }

  const live=new Float64Array(12), copies=new Float32Array(4096);
  let doubled=false, thin=false, head=0, wide=.33, thirds=.35;
  const echo_tail=Math.ceil(.027*rate);

  const lift=(()=>{
    // peaking filter: +3 dB around 3.4 kHz.
    const A=10**(3/40), w=2*Math.PI*3400/rate, a=Math.sin(w)/(2*.9), c=Math.cos(w), norm=1/(1+a/A);
    return [(1+a*A)*norm,-2*c*norm,(1-a*A)*norm,-2*c*norm,(1-a/A)*norm];
  })();

  const up=1-Math.exp(-1/(rate*.0012)), down=1-Math.exp(-1/(rate*.09));
  const thin_low=1-Math.exp(-2*Math.PI*520/rate), thin_top=1-Math.exp(-2*Math.PI*3400/rate);

  function produce() {
    let x=out.left;

    if (thin) {
      // a stutter is cut to a telephone band so it reads as an edit.
      live[8]+=thin_low*(x-live[8]);
      live[9]+=thin_top*(x-live[8]-live[9]);
      x=1.5*live[9];
    }

    // compressor: 3.7:1 above -20 dBFS with 5 dB of make-up. then a soft drive, which thickens the voice and rounds off what peaks remain.
    const peak=Math.abs(x);
    live[0]+=(peak>live[0]?up:down)*(peak-live[0]);

    if ((head&7)===0) {
      live[1]=live[0]>.1?1.78*(.1/live[0])**.73:1.78;
    }

    live[2]+=.01*(live[1]-live[2]);
    x=Math.tanh(2.4*x*live[2])/2;
    const y=lift[0]*x+lift[1]*live[3]+lift[2]*live[4]-lift[3]*live[5]-lift[4]*live[6];
    live[4]=live[3];
    live[3]=x;
    live[6]=live[5];
    live[5]=y;
    copies[head&4095]=y;
    let left=y, right=y;

    if (doubled) {
      // 17 and 26 ms behind, each drifting by under half a millisecond.
      live[7]+=1/rate;
      const a=head-rate*(.017+.0004*Math.sin(2*Math.PI*.31*live[7])), b=head-rate*(.026+.0004*Math.sin(2*Math.PI*.43*live[7]+1));
      const i=Math.floor(a), j=Math.floor(b);
      left+=wide*(copies[i&4095]+(a-i)*(copies[(i+1)&4095]-copies[i&4095]));
      right+=wide*(copies[j&4095]+(b-j)*(copies[(j+1)&4095]-copies[j&4095]));
    }

    head++;
    out.left=left;
    out.right=right;
  }

  // the chops stage: up to four slices of a clip at once, each read from a syllable's start at its own speed, beside whatever the singer is doing.
  const cuts=Array.from({length:4},()=>({data:null,pos:0,speed:1,t:0,length:0,level:0,l:1,r:1,send:0,thin:false,back:false,low:0,band:0}));
  let cutting=false, turn=0;

  function chop() {
    let l=0, r=0, send=0;
    cutting=false;

    for(const c of cuts) {
      if (!c.data) {
        continue;
      }

      const t=c.t++;
      cutting=true;

      if (t<0) {
        continue;
      }

      const i=Math.floor(c.pos);

      if (t>=c.length || i<0 || i+1>=c.data.length) {
        c.data=null;
        continue;
      }

      const edge=c.back?Math.min((t/c.length)**2,(c.length-t-1)/(rate*.006)):Math.min(1,t/(rate*.003),(c.length-t-1)/(rate*.02));
      let x=(c.data[i]+(c.pos-i)*(c.data[i+1]-c.data[i]))*c.level*(c.back?edge:edge*edge*(3-2*edge));

      if (c.thin) {
        c.low+=thin_low*(x-c.low);
        c.band+=thin_top*(x-c.low-c.band);
        x=1.5*c.band;
      }

      if (polish) {
        x=Math.tanh(3.2*x)/2;
      }

      c.pos+=c.speed;
      l+=x*c.l;
      r+=x*c.r;

      if (c.send>send) {
        send=c.send;
      }
    }

    out.left+=l;
    out.right+=r;

    if (!out.active) {
      out.send=send;
    }
  }

  function hit(word,gain,key,gate,lag,send,frames,s,take) {
    if (take?.chop) {
      const clip=bank.recordings[take.id];

      if (!clip) {
        return;
      }

      const c=cuts[turn++&3], pan=take.pan??(turn%2?-.3:.3);
      c.data=clip.polished||clip.left;
      c.pos=take.chop[0]*441;
      c.speed=44100/rate*2**((take.shift+take.chop[1])/12);
      c.t=-Math.round(rate*lag);
      c.length=Math.max(1,Math.round(gate*frames));
      c.level=gain;
      c.send=send;
      c.thin=!!take.thin;
      c.back=!!take.back;
      c.low=c.band=0;

      // a reversed slice ends on the syllable's attack.
      if (c.back) {
        c.pos=Math.min(c.data.length-2,c.pos+c.length*c.speed);
        c.length=Math.min(c.length,Math.floor((c.pos-take.chop[0]*441)/c.speed));
        c.speed=-c.speed;
      }

      c.l=Math.sqrt(1-pan);
      c.r=Math.sqrt(1+pan);
      cutting=true;
      return;
    }

    interrupt();
    doubled=thin=stacked=false;
    wait=Math.round(rate*lag);
    length=Math.max(1,Math.round(gate*frames));
    t=-wait;
    level=gain;
    out.send=send;
    out.room=take?.room??1;
    recorded=!!take;

    if (recorded) {
      const clip=bank.recordings[take.id];

      if (!clip) {
        clear();
        return;
      }

      const whole=polish?clip.polished:clip.left;
      studio.start(take.from?whole.subarray(Math.round(take.from*441)):whole,take.shift,take.bpm,s.bpm);
      wide=.33*(take.wide??1);
      thirds=.35*(take.thirds??1);
      throw_gain=send;
      doubled=polish && !!take.double;
      thin=polish && !!take.thin;
      const sung=take.harmony && (pitches??=recording_pitch())[take.id];
      stacked=!!sung;

      if (stacked) {
        const root=((s.tonic+(['Major','Mixolydian'].includes(s.scale)?9:0)-take.shift)%12+12)%12;
        parts=(clip.harmony??={})[root]??=[2,-2].map(steps=>voice_harmonist(clip.polished||clip.left,sung,root,steps));
        for(const part of parts) part.advance(8192);
        above.start(parts[0].out,take.shift,take.bpm,s.bpm);
        below.start(parts[1].out,take.shift,take.bpm,s.bpm);
      }

      return;
    }

    source=key?null:bank.take;

    if (!key) {
      if (!source) {
        clear();
        return;
      }

      from=word==='Chop'?source.cut:0;
      speed=2**((s.take_pitch||0)/12);
      length=Math.min(length,Math.floor((source.left.length-from-1)/speed));
      return;
    }

    const item=words[word];

    if (!item) {
      clear();
      return;
    }

    path=item.path;
    const consonant=Math.min(rate*.001,length*.55/(item.fixed||1));
    const voiced=length-consonant*item.fixed;
    let end=0;

    for(let i=0;i<path.length;i++) {
      const [params,weight]=path[i];
      stops[i]=end+=weight?weight*voiced:params[6]*consonant;
    }

    index=0;
    phone=path[0][0];
    twin=367;
    colour=s.timbre==='Low' ? .895:s.timbre==='Air'?1.115:1;
    breath=s.timbre==='Air' ? .075:.034;
    lower=s.timbre==='Low' ? .16:.065;
    pitch=440*2**((key-69)/12);
    slide=previous && last_end<rate*.105 ? Math.max(-.124,Math.min(.124,previous/pitch-1)) : -.092;
    previous=pitch;
    last_end=0;
    phase=noise=y1=y2=0;
    amp.fill(0);
    seed=12389;
    partials=Math.min(48,Math.floor(Math.min(6400,rate*.43)/pitch));
  }

  function bell(x) {return 1/(1+x*x);}

  function frame() {
    const at=t+tick;
    while(index<path.length-1 && at>=stops[index]) index++;
    phone=path[index][0];
    const next=path[Math.min(index+1,path.length-1)][0];
    const start=index?stops[index-1]:0;
    const duration=stops[index]-start;
    const glide=phone===phones.w || phone===phones.r || phone===phones.y;
    const blend=Math.min(duration*.85,rate*(glide ? .065 : phone[6] ? .029 : next[6] ? .047 : .139));
    const x=Math.min(1,Math.max(0,1-(stops[index]-at)/blend)), u=x*x*(3-2*x);
    const a=(phone[0]+u*(next[0]-phone[0]))*colour;
    const b=(phone[1]+u*(next[1]-phone[1]))*colour;
    const c=(phone[2]+u*(next[2]-phone[2]))*colour;
    const second=phone[3]+u*(next[3]-phone[3]), third=phone[4]+u*(next[4]-phone[4]);
    const voice=phone[5]+u*(next[5]-phone[5]), sec=at/rate;
    const vibrato=.011*Math.sin(tau*5.35*sec)*Math.min(1,sec*3.1);
    const f=pitch*(1+slide*Math.exp(-sec*38)+vibrato-.037*(at/length)**7);
    step=2048*f/rate;
    ratio=.993+.0032*Math.sin(sec*27+.8);
    let power=0;

    for(let i=0;i<partials;i++) {
      const hz=f*(i+1);
      const weight=bell((hz-a)/85)+second*bell((hz-b)/112)+third*bell((hz-c)/133)+.115*bell((hz-3520*colour)/210)+.056*bell((hz-4620*colour)/285)+.23/(i+1)**1.6;
      slope[i]=weight;
      power+=weight*weight;
    }

    const norm=voice*.402*(1-.125*at/length)/Math.sqrt(power);
    for(let i=0;i<partials;i++) slope[i]=(slope[i]*norm-amp[i])/tick;
    // a stop needs a complete closure before the burst. crossfading the frication in early makes a word-final T sound like an S.
    const age=at-start-Math.min(duration*.37,rate*(index ? .021 : .005));
    const pressure=stops_air.has(phone)?(age<0?0:2.25*Math.exp(-age/(rate*.010))):1.18;
    const approach=stops_air.has(next)?0:(next[7]||0);
    const hiss=pressure*(phone[7]||0)*(1-u)+approach*u+breath*voice;
    const center=(phone[8]||b)*(1-u)+(next[8]||b)*u;
    pole=2*radius*Math.cos(tau*Math.min(rate*.43,center)/rate);
    noise_step=(hiss-noise)/tick;
  }

  function read(data,pos) {
    const i=pos|0;
    return data[i]+(pos-i)*(data[i+1]-data[i]);
  }

  function run() {
    sing();

    if (cutting) {
      chop();
    }
  }

  function sing() {
    if (doubled && length && t>=length && t<length+echo_tail) {
      // the two copies run behind the line. let them finish it.
      t++;
      out.left=out.right=0;
      produce();
      return;
    }

    if (t<0 || t>=length) {
      t++;
      last_end++;
      const amount=fade ? fade--/ramp : 0;
      out.active=false;
      out.left=amount*old_l;
      out.right=amount*old_r;
      return;
    }

    out.active=true;
    const edge=Math.min(1,t/(rate*.004),(length-t-1)/(rate*.012));
    const envelope=level*edge*edge*(3-2*edge);

    if (recorded) {
      // dry centre for intelligibility. throw the end of the line into the tempo delay instead of echoing every word over the next one.
      const tail=Math.min(1,(length-t)/Math.min(rate*.92,length*.8));
      out.send=throw_gain*(1-.80*tail*tail*(3-2*tail));
      out.left=out.right=studio.run()*envelope;

      if (polish) {
        produce();
      }

      if (stacked) {
        // the parts are written eight times faster than they are read.
        if ((t&63)===0) {
          for(const part of parts) part.advance(Math.ceil(512*44100/rate));
        }

        // 9 dB under the line, the upper part to the left and the lower to the right.
        const a=above.run()*envelope*thirds, b=below.run()*envelope*thirds;
        out.left+=.9*a+.3*b;
        out.right+=.3*a+.9*b;
      }

    } else if (source) {
      const position=from+t*speed;
      out.left=read(source.left,position)*envelope;
      out.right=source.right?read(source.right,position)*envelope:out.left;

    } else {
      if (t%tick===0) {
        frame();
      }

      let sum=0,layer=0;

      for(let i=0;i<partials;i++) {
        const pos=phase*(i+1)+offsets[i], j=pos|0,k=j&2047;
        sum+=(amp[i]+=slope[i])*(sine[k]+(pos-j)*(sine[k+1]-sine[k]));
        const alt=twin*(i+1)+offsets[i], n=alt|0, m=n&2047;
        layer+=amp[i]*(sine[m]+(alt-n)*(sine[m+1]-sine[m]));
      }

      twin+=step*ratio;

      if (twin>=2048) {
        twin-=2048;
      }

      phase+=step;

      if (phase>=4096) {
        phase-=4096;
      }

      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const raw=seed/2147483648-1;
      const filtered=drive*raw+pole*y1-radius*radius*y2;
      const band=(filtered-y2)*.88;
      y2=y1;
      y1=filtered;
      sum+=(noise+=noise_step)*band+lower*amp[0]*sine[(phase*.5)|0];
      const body=sum/(1+.25*sum*sum);
      out.left=envelope*(body+.36*layer);
      out.right=envelope*(body+.09*layer);
    }

    t++;
  }

  return {hit,run,clear,out};
}
