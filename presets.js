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
function preset(profile,bpm,tonic,scale,kit,low,bassPattern,keysound,harmony,instrument,melody,arrangement,params,mix) {
  const [energy,swing,space,echo,pump,tone] = params;
  const width={Deep:70,Coast:78,Piano:62,Afro:76,Garage:57,Acid:45,Tech:50}[profile];
  return {profile,bpm,tonic,scale,kit,low,bassPattern,keysound,harmony,instrument,melody,arrangement,width,
    energy,swing,space,echo,pump,tone, grid:null,
    vocal:'Studio',sessionId:'',hook:'',delivery:energy<40?'Sparse':profile==='Garage'||profile==='Tech'?'Chops':'Hook',
    timbre:profile==='Coast'||profile==='Piano'?'Air':profile==='Tech'||profile==='Acid'?'Low':'Clear',
    takePitch:0, seed:null,
    mix:Object.fromEntries(channels.map((k,i)=>[k,mix[i]??83]))};
}
const presets = {
  'Deep House': preset('Deep',122,5,'Minor','Classic','Velvet','Bounce','Tines','Soul','Glass','Echoes','Auto',
    [62,17,42,36,51,47],[89,80,78,72,85,88,74,69]),
  'Piano House':preset('Piano',125,8,'Major','Classic','Pick','Bounce','Piano','Journey','Organ','Syncopated','Drops',
    [77,10,33,22,55,71],[92,85,77,70,83,95,66,55]),
  'Afro House':preset('Afro',120,2,'Minor','Soft','Rubber','Tresillo','Strings','Pedal','Wood','Lyrical','Drift',
    [65,9,51,45,44,53],[95,62,72,93,84,74,85,73]),
  'Garage':preset('Garage',128,7,'Dorian','Jack','Organ','Shuffle','Stab','Parallel','Tines','Chants','Dub',
    [74,32,29,31,39,65],[86,84,85,76,91,82,68,44]),
  'Acid House':preset('Acid',126,9,'Minor','Jack','Acid','Sequence','Organ','Vamp','Brass','Echoes','Dub',
    [73,7,30,41,49,62],[89,84,80,77,88,64,58,53]),
  'Tech House':preset('Tech',129,6,'Phrygian','Hard','Sub','Roll','Stab','Vamp','Pluck','Chants','Drops',
    [86,12,21,27,72,65],[93,85,84,78,93,70,72,45]),
  'Relaxing Beach':preset('Coast',112,0,'Major','Soft','Velvet','Flowing','Tines','Journey','Flute','Lyrical','Drift',
    [24,22,55,43,25,34],[79,63,66,68,78,89,77,81]),
  'Beach':preset('Coast',120,9,'Major','Classic','Pick','Bounce','Tines','Journey','Coastal','Syncopated','Auto',
    [41,14,44,36,34,53],[84,71,75,80,82,87,82,72]),
  'Hard Beach':preset('Afro',125,2,'Dorian','Hard','Rubber','Driving','Piano','Pedal','Wood','Syncopated','Drops',
    [82,12,35,43,62,70],[92,77,80,91,87,74,92,63]),
  'Relaxing Party':preset('Deep',118,7,'Dorian','Soft','Sub','Flowing','Tines','Soul','Organ','Lyrical','Drift',
    [46,18,49,27,48,46],[82,74,71,65,86,82,74,70]),
  'Party':preset('Piano',126,5,'Minor','Classic','Organ','Bounce','Piano','Soul','Club','Syncopated','Auto',
    [78,9,31,25,59,68],[92,87,80,77,91,80,82,60]),
  'Hard Party':preset('Tech',132,3,'Minor','Hard','Rubber','Driving','Stab','Parallel','Saw','Chants','Drops',
    [95,3,23,32,78,84],[96,90,88,81,94,69,81,56])
};
// One switch per stage of the music upgrade in fable_plan.md. A stage stays
// off until it has been heard and accepted. Then its default changes here and
// the path it replaces is deleted. The score and engine read the switches of
// the config they start with, so a whole session uses one setting.
// The "master" stage: each style's loudness target in LUFS, and the gain in
// dB into the output chain that reaches it. tools/loudness.cjs measures the
// gains and writes this table; edit only the targets by hand.
const loudness={
  'Deep House':[-10,5.4],
  'Piano House':[-10,4.7],
  'Afro House':[-10,5.1],
  'Garage':[-10,5.1],
  'Acid House':[-10,4.6],
  'Tech House':[-10,5.6],
  'Relaxing Beach':[-12,2.5],
  'Beach':[-12,2.3],
  'Hard Beach':[-10,4.5],
  'Relaxing Party':[-12,2.4],
  'Party':[-10,5],
  'Hard Party':[-10,4.6]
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
