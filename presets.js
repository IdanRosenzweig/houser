'use strict';
// These data are shared by the browser, the offline renderer and the tests.
const channels = ['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
const keys = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const choices = {
  scale: ['Minor','Major','Dorian','Mixolydian','Phrygian'],
  kit: ['Classic','Soft','Hard','Jack'],
  low: ['Velvet','Organ','Rubber','Acid','Sub','Pick'],
  bassPattern: ['Bounce','Flowing','Driving','Shuffle','Roll','Tresillo','Sequence'],
  keysound: ['Tines','Piano','Organ','Stab','Strings','Brass'],
  harmony: ['Soul','Vamp','Parallel','Pedal','Journey'],
  instrument: ['Glass','Wood','Flute','Brass','Organ','Saw','Pluck','Tines','Piano','Coastal','Club','Mixed'],
  melody: ['Syncopated','Lyrical','Chants','Echoes'],
  arrangement: ['Auto','Drift','Drops','Dub']
};
// The drops. Auto leaves a choice to the style: which kind of drop, and how
// long it and the build-up before it last. `dropPower` is the strength, 0 to
// 100. The lengths are in bars. score.js plays them and drawDrops() in
// panel.js shows them.
const dropStyles={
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
const dropChoices={
  dropStyle:Object.keys(dropStyles),
  dropEvery:['None','Rare','Normal','Often','Constant'],
  dropBars:['Auto','4','8','16','32'],
  dropBuild:['Auto','8','16','24']
};
// Each style has its own instruments, its own balance and its own room. A
// part at 0 is one the style does without: an acid track is drums and the
// 303, a tech house track has no pads. docs/styles.md gives the sources.
// The faders were set by measuring each part's loudness against the kick
// (tools/balance.cjs), so the same number sounds the same in every style.
// params: energy, swing in ms, space, echo, pump, tone, width.
function preset(profile,bpm,tonic,scale,kit,low,bassPattern,keysound,harmony,instrument,melody,arrangement,delivery,params,mix) {
  const [energy,swing,space,echo,pump,tone,width] = params;
  return {profile,bpm,tonic,scale,kit,low,bassPattern,keysound,harmony,instrument,melody,arrangement,width,
    energy,swing,space,echo,pump,tone, grid:null,
    dropStyle:'Auto',dropPower:energy<50?50:energy>80?85:70,dropEvery:'Normal',dropBars:'Auto',dropBuild:'Auto',
    vocal:'Studio',sessionId:'',hook:'',delivery,
    timbre:profile==='Coast'||profile==='Piano'?'Air':profile==='Tech'||profile==='Acid'?'Low':'Clear',
    takePitch:0, seed:null,
    mix:Object.fromEntries(channels.map((k,i)=>[k,mix[i]]))};
}
const presets = {
  // Warm chords over a round bass. The lead and pad are colours.
  'Deep House': preset('Deep',122,5,'Minor','Classic','Velvet','Bounce','Tines','Soul','Glass','Echoes','Auto','Hook',
    [58,25,46,44,40,36,66],[88,45,37,23,58,78,35,36,50]),
  // The piano is the tune, so there is no separate lead.
  'Piano House':preset('Piano',125,8,'Major','Classic','Pick','Bounce','Piano','Journey','Organ','Syncopated','Drops','Hook',
    [78,14,30,14,46,80,74],[88,62,37,24,48,77,0,20,68]),
  // Hand drums in front, a bass under them, the rest is air.
  'Afro House':preset('Afro',120,2,'Minor','Soft','Rubber','Tresillo','Strings','Pedal','Wood','Lyrical','Drift','Hook',
    [62,18,48,36,34,48,78],[90,30,37,69,54,44,40,29,42]),
  // Organ bass, shuffled hats, short stabs and a singer. No lead, no pad.
  'Garage':preset('Garage',128,7,'Dorian','Jack','Organ','Shuffle','Stab','Parallel','Tines','Chants','Dub','Hook',
    [72,28,24,26,30,64,52],[84,80,76,45,98,60,0,0,82]),
  // Drums and the 303. A cut-up voice passes through.
  'Acid House':preset('Acid',126,9,'Minor','Jack','Acid','Sequence','Organ','Vamp','Brass','Echoes','Dub','Chops',
    [75,7,16,38,20,60,30],[92,86,80,32,74,0,0,0,80]),
  // Kick, bass and tops, with a stab now and then.
  'Tech House':preset('Tech',129,6,'Phrygian','Hard','Sub','Roll','Stab','Vamp','Pluck','Chants','Drops','Chops',
    [86,16,14,24,74,54,42],[96,67,76,60,80,31,0,0,78]),
  // Pads and keys carry it. The drums only keep time.
  'Relaxing Beach':preset('Coast',112,0,'Major','Soft','Velvet','Flowing','Tines','Journey','Flute','Lyrical','Drift','Sparse',
    [22,19,70,46,14,32,86],[66,17,23,28,31,70,46,82,29]),
  // A tune on mallets and flute in front of light drums.
  'Beach':preset('Coast',120,9,'Major','Classic','Pick','Bounce','Tines','Journey','Coastal','Syncopated','Auto','Hook',
    [45,10,52,32,44,62,80],[78,36,36,38,38,44,90,31,50]),
  // A wall of percussion. Brass hits for punctuation, no lead and no pad.
  'Hard Beach':preset('Afro',125,2,'Dorian','Hard','Rubber','Driving','Brass','Pedal','Wood','Syncopated','Drops','Chops',
    [84,14,22,20,36,60,62],[94,90,55,100,54,38,0,0,44]),
  // Electric piano, a soft sub and a singer up front.
  'Relaxing Party':preset('Deep',118,7,'Dorian','Soft','Sub','Flowing','Tines','Soul','Organ','Lyrical','Drift','Hook',
    [42,20,46,22,26,44,64],[78,29,39,22,43,80,17,54,57]),
  // The vocal leads, the piano and a synth answer. No pad.
  'Party':preset('Piano',126,5,'Minor','Classic','Organ','Bounce','Piano','Soul','Club','Syncopated','Auto','Hook',
    [80,14,32,18,62,74,70],[92,75,50,31,48,40,79,0,68]),
  // The bass is the riff and a saw lead cuts through. No chords, no pad.
  'Hard Party':preset('Tech',132,3,'Minor','Hard','Rubber','Driving','Stab','Parallel','Saw','Chants','Drops','Chops',
    [96,6,13,16,56,84,46],[98,96,80,27,96,0,83,0,70])
};
// One switch per stage of the music upgrade in fable_plan.md. A stage stays
// off until it has been heard and accepted. Then its default changes here and
// the path it replaces is deleted. The score and engine read the switches of
// the config they start with, so a whole session uses one setting.
// The "master" stage: each style's loudness target in LUFS, and the gain in
// dB into the output chain that reaches it. tools/loudness.cjs measures the
// gains and writes this table; edit only the targets by hand.
const loudness={
  'Deep House':[-10,7.9],
  'Piano House':[-10,7.2],
  'Afro House':[-10,9.5],
  'Garage':[-10,7.3],
  'Acid House':[-10,7],
  'Tech House':[-10,6.9],
  'Relaxing Beach':[-12,6.8],
  'Beach':[-12,6.6],
  'Hard Beach':[-10,7.9],
  'Relaxing Party':[-12,7.1],
  'Party':[-10,7.8],
  'Hard Party':[-10,6.7]
};
// The parts of the music upgrade in fable_plan.md. All of them are part of
// the engine, which plays every one unless a config marks it false in
// `stages`. The names remain so that a tool or a test can render with some
// left out and check each part on its own.
const stageNames=['drop','master','groove','sound','space','harmony','vocals','form',
  'patches','vocalkey','chops','harmonies','vocoder'];
// What a new config starts with. The tools and tests set this to none and
// name the parts they want.
let stageDefault=stageNames;
function stages(on=stageDefault) {
  return Object.fromEntries(stageNames.map(name=>[name,on.includes(name)]));
}
function configuration(name='Deep House') {
  const data=presets[name];
  return {...data,mode:name,base:name,variants:{bass:0,chords:0,lead:0},mix:{...data.mix},stages:stages()};
}

// The voice strip is independent of the instrumental preset. A saved
// Custom sound can neither mute the singer nor bring back an old take.
function withVocals(config,selection) {
  const source=selection?.voiceEdited?selection:presets[config.base];
  const result={...config};
  for(const key of ['vocal','savedVocal','hook','sessionId','timbre','delivery','takePitch','voiceEdited']) {
    if(source[key]===undefined) delete result[key];
    else result[key]=source[key];
  }
  // How the singer is arranged goes wherever its owner goes, whether or not
  // they also chose the hook.
  if(selection?.voice) result.voice=selection.voice;
  else delete result.voice;
  // A personal recording is measured again at the destination tempo.
  delete result.takeSteps;
  delete result.cutSteps;
  return result;
}

// Two bars of ghost notes and fills are played around this user-editable anchor.
// 0 = rest, 1 = light, 2 = normal, 3 = accent. Rows are kick, clap, hats, percussion.
function drumPattern(profile) {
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
