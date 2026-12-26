'use strict';

// these data are shared by the browser, the offline renderer and the tests.
const channels = ['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
const keys = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];

const choices = {
  scale: ['Minor','Major','Dorian','Mixolydian','Phrygian'],
  kit: ['Classic','Soft','Hard','Jack'],
  low: ['Velvet','Organ','Rubber','Acid','Sub','Pick'],
  bass_pattern: ['Bounce','Flowing','Driving','Shuffle','Roll','Tresillo','Sequence','Locked'],
  keysound: ['Tines','Piano','Organ','Stab','Strings','Brass'],
  harmony: ['Soul','Vamp','Parallel','Pedal','Journey'],
  instrument: ['Glass','Wood','Flute','Brass','Organ','Saw','Pluck','Tines','Piano','Coastal','Club','Mixed'],
  melody: ['Syncopated','Lyrical','Chants','Echoes'],
  arrangement: ['Auto','Drift','Drops','Dub']
};

// the drops. Auto leaves a choice to the style: which kind of drop, and how long it and the build-up before it last. `drop_power` is the strength, 0 to
// 100. the lengths are in bars. score.js plays them and draw_drops() in
// panel.js shows them.
const drop_styles={
  Auto:'The style picks, and the kind changes from one drop to the next.',
  Classic:'Beat and bass land alone. Chords, lead and pad return one by one.',
  Slam:'Everything at once on the first beat, with the lead doubled.',
  Anthem:'Wide sustained chords and the full hook, hands in the air.',
  Bassline:'Drums and a heavier bass riff alone, with short chord answers.',
  Rolling:'A nonstop sixteenth bass and shakers. The chords hold back.',
  Stutter:'The chord is chopped into sixteenths, then kick and bass hit with it.',
  'Half-time':'The beat drops to half speed, then kicks back to full.',
  Drums:'Congas, rims and kick, with one bass note a bar. Then the rest.',
  'Fake-out':'One hit, a bar of silence, then the real drop.'
};

const drop_choices={
  drop_style:Object.keys(drop_styles),
  drop_every:['None','Rare','Normal','Often','Constant'],
  drop_bars:['Auto','4','8','16','32'],
  drop_build:['Auto','8','16','24']
};

// each style has its own instruments, its own balance and its own room.
// a part at 0 is one the style does without: an acid track is drums and the 303, a tech house track has no pads. docs/styles.md gives the sources.
// the faders were set by measuring each part's loudness against the kick (tools/balance.cjs), so the same number sounds the same in every style. params: energy, swing in ms, space, echo, pump, tone, width.
function preset(profile,bpm,tonic,scale,kit,low,bass_pattern,keysound,harmony,instrument,melody,arrangement,delivery,params,mix) {
  const [energy,swing,space,echo,pump,tone,width] = params;

  return {
    profile,
    bpm,
    tonic,
    scale,
    kit,
    low,
    bass_pattern,
    keysound,
    harmony,
    instrument,
    melody,
    arrangement,
    width,
    energy,
    swing,
    space,
    echo,
    pump,
    tone,
    grid:null,
    drop_style:'Auto',
    drop_power:energy<50?50:energy>80?85:70,
    drop_every:'Normal',
    drop_bars:'Auto',
    drop_build:'Auto',
    vocal:'Studio',
    session_id:'',
    hook:'',
    delivery,
    timbre:profile==='Coast'||profile==='Piano'?'Air':profile==='Tech'||profile==='Acid'?'Low':'Clear',
    take_pitch:0,
    seed:null,
    mix:Object.fromEntries(channels.map((k,i)=>[k,mix[i]]))
  };
}

const presets = {
  // warm chords over a round bass. the lead and pad are colours.
  'Deep House': preset('Deep',122,5,'Minor','Classic','Velvet','Bounce','Tines','Soul','Glass','Echoes','Auto','Hook',[58,25,46,44,40,36,66],[88,45,37,23,58,78,35,36,50]),
  // the piano is the tune, so there is no separate lead.
  'Piano House':preset('Piano',125,8,'Major','Classic','Pick','Bounce','Piano','Journey','Organ','Syncopated','Drops','Hook',[78,14,30,14,46,80,74],[88,62,37,24,48,77,0,20,68]),
  // hand drums in front, a bass under them, the rest is air.
  'Afro House':preset('Afro',120,2,'Minor','Soft','Rubber','Tresillo','Strings','Pedal','Wood','Lyrical','Drift','Hook',[62,18,48,36,34,48,78],[90,30,37,69,54,44,40,29,42]),
  // organ bass, shuffled hats, short stabs and a singer. no lead, no pad.
  'Garage':preset('Garage',128,7,'Dorian','Jack','Organ','Shuffle','Stab','Parallel','Tines','Chants','Dub','Hook',[72,28,24,26,30,64,52],[84,80,76,45,98,60,0,0,82]),
  // drums and the 303. a cut-up voice passes through.
  'Acid House':preset('Acid',126,9,'Minor','Jack','Acid','Sequence','Organ','Vamp','Brass','Echoes','Dub','Chops',[75,7,16,38,20,60,30],[92,86,80,32,74,0,0,0,80]),
  // kick, bass and tops, with a stab now and then.
  'Tech House':preset('Tech',129,6,'Phrygian','Hard','Sub','Roll','Stab','Vamp','Pluck','Chants','Drops','Chops',[86,16,14,24,74,54,42],[96,67,76,60,80,31,0,0,78]),
  // pads and keys carry it. the drums only keep time.
  'Relaxing Beach':preset('Coast',112,0,'Major','Soft','Velvet','Flowing','Tines','Journey','Flute','Lyrical','Drift','Sparse',[22,19,70,46,14,32,86],[66,17,23,28,31,70,46,82,29]),
  // a tune on mallets and flute in front of light drums.
  'Beach':preset('Coast',120,9,'Major','Classic','Pick','Bounce','Tines','Journey','Coastal','Syncopated','Auto','Hook',[45,10,52,32,44,62,80],[78,36,36,38,38,44,90,31,50]),
  // a wall of percussion. brass hits for punctuation, no lead and no pad.
  'Hard Beach':preset('Afro',125,2,'Dorian','Hard','Rubber','Driving','Brass','Pedal','Wood','Syncopated','Drops','Chops',[84,14,22,20,36,60,62],[94,90,55,100,54,38,0,0,44]),
  // electric piano, a soft sub and a singer up front.
  'Relaxing Party':preset('Deep',118,7,'Dorian','Soft','Sub','Flowing','Tines','Soul','Organ','Lyrical','Drift','Hook',[42,20,46,22,26,44,64],[78,29,39,22,43,80,17,54,57]),
  // the vocal leads, the piano and a synth answer. no pad.
  'Party':preset('Piano',126,5,'Minor','Classic','Organ','Bounce','Piano','Soul','Club','Syncopated','Auto','Hook',[80,14,32,18,62,74,70],[92,75,50,31,48,40,79,0,68]),
  // the bass is the riff and a saw lead cuts through. no chords, no pad.
  'Hard Party':preset('Tech',132,3,'Minor','Hard','Rubber','Driving','Stab','Parallel','Saw','Chants','Drops','Chops',[96,6,13,16,56,84,46],[98,96,80,27,96,0,83,0,70])
};

// one switch per stage of the music upgrade in fable_plan.md.
// a stage stays off until it has been heard and accepted.
// then its default changes here and the path it replaces is deleted.
// the score and engine read the switches of the config they start with, so a whole session uses one setting.
// the "record" stage: how each style is built as a track. docs/arrangement.md says why.
// the parts are k kick, c clap, h hats, p percussion, b bass, s stabs and chords, d pad, l lead.
//   forms   the ways it can run, one drawn by the seed. order: its phrases of
//           eight bars. open: the parts still missing in the first phrase, cut
//           into as many equal stretches as there are entries. cold: it starts
//           as if it had been playing all along, without the opening filter.
//   again   the order of every second pass through the same idea
//   out     parts that a section leaves out. Drop2 is every second phrase of a drop
//   turn    parts that leave for the last bar of a phrase, in capitals for its
//           second half
//   loop    2: chords, bass and stabs come round every two bars
//   keep    what goes on in a breakdown: the hats, or the style's own routine
//   alone   the hook is sung over the silence and starts again with the band
//   say     the singer's scripts (vocals.js), [short hook, long hook]. A
//           section that is not named keeps the shared ones
const plans={
  'Deep House':{
    grow:['over','strings'],
    keep:'hats',
    turn:'K',
    forms:[
      {open:['bsdl','sdl','l','l'],order:['Groove','Hook','Response','Break','Break','Drop','Drop','Dub','Hook','Break','Drop','Lift']},
      {open:['sdlc','sl','l','l'],order:['Groove','Dub','Hook','Break','Drop','Drop','Response','Dub','Break','Break','Drop','Lift']},
      {open:['kcbhpl','kcbl','bl','l'],order:['Groove','Response','Hook','Break','Break','Drop','Drop','Lift','Dub','Break','Drop','Hook']}
    ],
    again:['Groove','Hook','Dub','Break','Break','Drop','Lift','Response'],
    out:{Response:['l'],Dub:['sl','l']},
    say:{Hook:['H.R.H.R.','H...R..t'],Response:['V.V.R...','V...R...'],Drop:['H.R.H.V.','H...R...'],Drop2:['..R.H..t','....H..t']}
  },
  'Piano House':{
    grow:['strings','rise'],
    alone:true,
    turn:'KCB',
    forms:[
      {open:['kcbhp','kcbp','kb','kb'],order:['Groove','Dub','Break','Drop','Drop','Response','Break','Break','Drop','Lift','Hook']},
      {cold:true,open:[''],order:['Groove','Hook','Break','Break','Drop','Drop','Dub','Response','Break','Drop','Lift']},
      {open:['kcb','kb','b',''],order:['Groove','Response','Break','Drop','Drop','Hook','Dub','Break','Break','Drop','Lift']}
    ],
    again:['Groove','Response','Hook','Break','Drop','Drop','Lift'],
    out:{Dub:['b'],Response:['s','']},
    say:{
      Hook:['H.HaR.R.','H...R...'],
      Open:['H...H...','H...H...'],
      Dub:['R...R...','....R...'],
      Break4:['V.V.....','V.......'],
      Break:['V.R.V.R.','V...R...'],
      Drop:['H.R.H.R.','H...H...'],
      Drop2:['......H.','....H...'],
      Lift:['H.H.H.R.','H...H...']
    }
  },
  'Afro House':{
    grow:['drums','over'],
    keep:'routine',
    turn:'KB',
    forms:[
      {open:['bcsdlh','bsdl','sdl','sdl'],order:['Groove','Dub','Hook','Break','Break','Drop','Drop','Response','Dub','Break','Drop','Lift','Hook']},
      {open:['kbcsdl','bsdl','sdl','dl'],order:['Groove','Response','Break','Break','Drop','Drop','Dub','Dub','Hook','Break','Break','Drop','Lift']},
      {open:['bsdl','bsdl','sdl','dl'],order:['Groove','Hook','Dub','Break','Break','Drop','Drop','Dub','Response','Break','Drop','Lift']}
    ],
    again:['Groove','Dub','Hook','Break','Break','Drop','Drop','Response'],
    out:{Dub:['sdl'],Response:['l']},
    say:{
      Hook:['H...H...','H...H...'],
      Response:['R.V.V...','V...R...'],
      Dub:['...t...t','...t....'],
      Break:['H...V...','V...H...'],
      Drop:['H.R.H...','H...H...'],
      Drop2:['..R.H...','....H...']
    }
  },
  'Garage':{
    grow:['bass','over'],
    loop:2,
    alone:true,
    turn:'KB',
    forms:[
      {cold:true,open:[''],order:['Groove','Hook','Break','Drop','Drop','Dub','Dub','Break','Drop','Lift','Hook']},
      {open:['bs','s','',''],order:['Groove','Break','Drop','Drop','Dub','Lift','Dub','Break','Drop','Lift','Hook']},
      {open:['s','s','',''],order:['Groove','Dub','Break','Drop','Drop','Hook','Dub','Break','Drop','Lift']}
    ],
    again:['Groove','Dub','Lift','Break','Drop','Drop','Dub','Hook'],
    out:{Dub:['s']},
    say:{Hook:['HaR.HaR.','H..aR...'],Drop:['HaR.HaR.','H..aH..a'],Dub:['..c.R..t','..c....t']}
  },
  'Acid House':{
    grow:['bass','drums'],
    loop:2,
    keep:'routine',
    turn:'kh',
    forms:[
      {open:['chp','hp','p',''],order:['Groove','Dub','Response','Break','Drop','Drop','Hook','Dub','Break','Break','Drop','Lift']},
      {open:['kchp','chp','h',''],order:['Groove','Hook','Dub','Response','Break','Drop','Drop','Dub','Break','Drop','Lift']},
      {open:['cp','p','',''],order:['Groove','Response','Dub','Break','Drop','Drop','Response','Hook','Break','Drop','Lift','Dub']}
    ],
    again:['Groove','Dub','Response','Break','Break','Drop','Drop','Dub'],
    out:{Dub:['cp','p'],Response:['h','']},
    say:{Hook:['H.R.H.c.','H...R..t'],Dub:['...R...t','.......t'],Drop:['H.R.H...','H...R...'],Drop2:['..R.c...','....c..t']}
  },
  'Tech House':{
    grow:['drums','bass'],
    loop:2,
    turn:'kB',
    forms:[
      {open:['bsc','bs','s','s'],order:['Groove','Hook','Break','Drop','Drop','Dub','Response','Break','Drop','Lift','Dub']},
      {open:['sc','s','s',''],order:['Groove','Break','Drop','Drop','Response','Dub','Hook','Break','Drop','Drop','Lift']},
      {open:['cbs','cs','s','s'],order:['Groove','Dub','Break','Drop','Drop','Response','Hook','Break','Drop','Lift','Dub']}
    ],
    again:['Groove','Response','Dub','Break','Drop','Drop','Lift'],
    out:{Dub:['s'],Response:['s','']},
    say:{Hook:['...H..HR','...H..R.'],Drop:['...R..HR','...H....'],Drop2:['H...c..R','....H...'],Lift:['..RH...H','...H....']}
  },
  'Relaxing Beach':{
    grow:['over'],
    keep:'routine',
    turn:'',
    forms:[
      {open:['kcbhpl','kcbl','kcl','kc'],order:['Groove','Hook','Response','Break','Drop','Lift','Dub','Response','Break','Break','Drop','Lift']},
      {open:['kcbhps','kcbs','kc','kc'],order:['Groove','Dub','Hook','Response','Break','Drop','Lift','Hook','Dub','Break','Drop','Lift']},
      {open:['kcbhpl','kcbhl','kcl','c'],order:['Groove','Response','Hook','Break','Drop','Lift','Response','Dub','Break','Break','Drop','Lift']}
    ],
    again:['Groove','Response','Hook','Break','Break','Drop','Lift','Dub'],
    out:{Response:['kc','c'],Dub:['s']},
    say:{}
  },
  'Beach':{
    grow:['rise','over'],
    keep:'routine',
    turn:'K',
    forms:[
      {open:['kcbhp','kcb','kb','kb'],order:['Groove','Hook','Break','Drop','Drop','Response','Dub','Break','Drop','Lift','Hook']},
      {open:['sd','d','',''],order:['Groove','Response','Hook','Break','Drop','Drop','Dub','Break','Break','Drop','Lift']},
      {open:['kcbhpsd','kcbsd','kcb','b'],order:['Groove','Hook','Dub','Break','Drop','Drop','Response','Break','Drop','Lift','Hook']}
    ],
    again:['Groove','Hook','Response','Break','Drop','Drop','Lift'],
    out:{Response:['l'],Dub:['b']},
    say:{Break:['H.V.R.V.','V...H...'],Drop:['H.....R.','H...R...'],Drop2:['H.R.H.R.','H...H...'],Lift:['H.R.H...','H...R...']}
  },
  'Hard Beach':{
    grow:['drums','rise'],
    loop:2,
    turn:'hps',
    forms:[
      {open:['bsc','bs','b',''],order:['Groove','Break','Drop','Dub','Response','Break','Drop','Drop','Lift','Dub']},
      {open:['kbs','bs','s','s'],order:['Groove','Dub','Break','Drop','Drop','Response','Break','Drop','Lift','Dub']},
      {open:['kcbs','cbs','bs','s'],order:['Groove','Response','Break','Drop','Drop','Dub','Response','Break','Drop','Lift']}
    ],
    again:['Groove','Dub','Break','Drop','Drop','Response','Dub','Lift'],
    out:{Dub:['bs','s'],Response:['s']},
    say:{Hook:['H.H.R...','H...R...'],Drop:['H.R.H.R.','H...R...'],Drop2:['....H.c.','....H...'],Dub:['...R..R.','...R....']}
  },
  'Relaxing Party':{
    grow:['over','strings'],
    turn:'',
    forms:[
      {open:['kchbp','kchp','kc','k'],order:['Groove','Response','Hook','Break','Drop','Response','Hook','Break','Break','Drop','Lift','Dub']},
      {open:['chsdl','csl','c',''],order:['Groove','Hook','Response','Break','Break','Drop','Hook','Dub','Break','Drop','Lift']},
      {open:['kchpdl','kcpl','kc',''],order:['Groove','Hook','Dub','Break','Drop','Response','Hook','Break','Break','Drop','Lift']}
    ],
    again:['Groove','Response','Hook','Break','Drop','Lift','Dub'],
    out:{Response:['kcl','l'],Dub:['cbl','cl'],Hook:['l']},
    say:{Response:['V.V.V.R.','V...V...'],Hook:['H.R.H.R.','H...R...'],Break:['V.V.R...','V...V...'],Drop:['H.R.H.R.','H...H...'],Lift:['H.H.R...','H...R...']}
  },
  'Party':{
    grow:['over','rise'],
    alone:true,
    turn:'KC',
    forms:[
      {cold:true,open:[''],order:['Groove','Response','Break','Drop','Drop','Response','Break','Break','Drop','Lift','Hook']},
      {open:['kbcp','kb','k','k'],order:['Groove','Response','Hook','Break','Drop','Drop','Response','Break','Drop','Lift']},
      {open:['kcbhp','kcb','kb','k'],order:['Groove','Hook','Break','Drop','Drop','Response','Hook','Break','Drop','Lift']}
    ],
    again:['Groove','Response','Break','Drop','Drop','Lift','Hook'],
    out:{Response:['sl','l']},
    say:{
      Cold:['H.H.H.H.','H...H...'],
      Response:['V.V.V.R.','V...V...'],
      Hook:['H.R.H.R.','H...R...'],
      Drop:['H.R.H.R.','H...H...'],
      Drop2:['......H.','....H...'],
      Lift:['H.H.H.R.','H...H...']
    }
  },
  'Hard Party':{
    grow:['rise','bass'],
    loop:2,
    turn:'KC',
    forms:[
      {open:['bl','l','l',''],order:['Groove','Break','Drop','Drop','Response','Break','Drop','Lift','Dub','Break','Drop','Lift']},
      {open:['kbl','kl','l',''],order:['Groove','Hook','Break','Drop','Drop','Dub','Break','Drop','Drop','Lift']},
      {open:['sl','l','l',''],order:['Groove','Response','Break','Drop','Drop','Dub','Break','Drop','Lift','Response']}
    ],
    again:['Groove','Response','Break','Drop','Drop','Dub','Lift'],
    out:{Response:['l'],Dub:['l']},
    say:{Hook:['H..R.c.H','H...R...'],Drop:['H......R','H......t'],Drop2:['H.R.c...','H...R...'],Lift:['H...R..H','H...R...']}
  }
};

// the "master" stage: each style's loudness target in LUFS, and the gain in dB into the output chain that reaches it. tools/measure/loudness.cjs measures the gains and writes this table; edit only the targets by hand.
// the "clear" stage: in styles built on chords and a lead those pile up between 200 and 500 Hz, which sounds boxy, and leave the bass thin. [what the chords, lead and pad give up around 310 Hz, what the bass gains around 105 Hz], in dB.
const clearing={
  'Deep House':[-3.5,1.5],
  'Piano House':[-4,2.5],
  'Afro House':[-3,1.5],
  'Relaxing Beach':[-4.5,3],
  'Beach':[-4,3],
  'Relaxing Party':[-4,2.5],
  'Party':[-4,3]
};

const loudness={
  'Deep House':[-11,6.5],
  'Piano House':[-11,6.3],
  'Afro House':[-11,7.5],
  'Garage':[-11,5.4],
  'Acid House':[-11,5.5],
  'Tech House':[-11,5],
  'Relaxing Beach':[-12,6.3],
  'Beach':[-12,4.9],
  'Hard Beach':[-11,6.7],
  'Relaxing Party':[-12,6.8],
  'Party':[-11,6],
  'Hard Party':[-11,4]
};

// the parts of the music upgrade in fable_plan.md.
// all of them are part of the engine, which plays every one unless a config marks it false in `stages`.
// the names remain so that a tool or a test can render with some left out and check each part on its own.
const stage_names=[
  'drop','master','groove','sound','space','harmony','vocals','form',
  'patches','vocalkey','chops','harmonies','vocoder','song','signature','flow','acoustic','cuts','record','second','blend','clear','connect','journey','singers'
];

// what a new config starts with. the tools and tests set this to none and name the parts they want.
let stage_default=stage_names;

function stages(on=stage_default) {
  return Object.fromEntries(stage_names.map(name=>[name,on.includes(name)]));
}

function configuration(name='Deep House') {
  const data=presets[name];
  return {...data,mode:name,base:name,variants:{bass:0,chords:0,lead:0},mix:{...data.mix},stages:stages()};
}

// the voice strip is independent of the instrumental preset. a saved Custom sound can neither mute the singer nor bring back an old take.
function with_vocals(config,selection) {
  const source=selection?.voice_edited?selection:presets[config.base];
  const result={...config};

  for(const key of ['vocal','saved_vocal','hook','session_id','timbre','delivery','take_pitch','voice_edited']) {
    if (source[key]===undefined) {
      delete result[key];

    } else {
      result[key]=source[key];
    }
  }

  // how the singer is arranged goes wherever its owner goes, whether or not they also chose the hook.
  if (selection?.voice) {
    result.voice=selection.voice;

  } else {
    delete result.voice;
  }

  // a personal recording is measured again at the destination tempo.
  delete result.take_steps;
  delete result.cut_steps;
  return result;
}

// two bars of ghost notes and fills are played around this user-editable anchor. 0 = rest, 1 = light, 2 = normal, 3 = accent.
// rows are kick, clap, hats, percussion.
function drum_pattern(profile) {
  const four='3000200020002000', clap='0000200000002000';

  const patterns = {
    Deep:   [four,clap,'0021003000210031','0001000200100100'],
    Piano:  [four,clap,'0021002100210031','0001000100000100'],
    Afro:   [four,'0000100000002000','1020102110201021','2003002000200301'],
    Garage: ['3000200020102000',clap,'1021013000210131','0002000102010002'],
    Acid:   [four,clap,'1020103010201031','0001002001000020'],
    Tech:   [four,clap,'1021103010211031','0001000100200100'],
    Coast:  [four,clap,'0020002100200021','0002000100100200']
  };

  return (patterns[profile] || patterns.Deep).map(row=>Array.from(row,Number));
}

// the traits of a groove that a vote can favour (taste.js, writer.js), with how far each usually strays between two tracks of a style.
const song_scales={
  kicks:.3,
  ghosts:.4,
  hats:2.2,
  perc:.7,
  changes:.6,
  bass_notes:.4,
  bass_push:.18,
  stab_notes:.4,
  stab_push:.3,
  riff_notes:.8,
  riff_steps:.18,
  riff_same:.12,
  riff_wide:1.2,
  riff_high:1.9,
  riff_quote:.45
};
