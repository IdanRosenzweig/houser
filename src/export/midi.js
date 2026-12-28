'use strict';

// standard MIDI File, format 1. use the same score and offsets as the synth. all timing is in ticks until the final conversion to delta times.
function make_midi({config,bars,mask=511,loop=false,track_bars}) {
  if (!Number.isInteger(bars) || bars<1 || bars>64) {
    throw new RangeError('Expected 1 to 64 bars');
  }

  const ppq=960, step_ticks=ppq/4, end=bars*16*step_ticks;
  const tempo=Math.round(60000000/config.bpm);
  const buses=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
  const levels=[0.75,0.58,0.32,0.25,0.46,0.16,0.20,0.11,0.36];

  // general MIDI note numbers and zero-based program numbers.
  const kit={
    Kick:36,
    Clap:39,
    Snare:38,
    Tambourine:54,
    Open:46,
    Closed:42,
    Shaker:70,
    Crash:49,
    Ride:51,
    Rise:57,
    Riser:57,
    Boom:35,
    Blast:55,
    Impact:41,
    Sweep:52,
    Rim:37,
    Cowbell:56,
    Clave:75,
    LowConga:64,
    HighConga:63
  };

  const programs={
    Velvet:33,
    Pick:34,
    Rubber:38,
    Acid:39,
    Sub:38,
    Growl:87,
    Organ:16,
    Tines:4,
    Piano:0,
    Stab:62,
    Strings:48,
    Brass:61,
    Glass:11,
    Wood:12,
    Flute:73,
    Saw:81,
    Pluck:45,
    Guitar:28,
    Pad:89,
    Voice:54
  };

  const tracks=['Drums','Bass','Chords','Lead','Pad','Voice'].map(name=>({name,notes:[],patches:new Map(),events:[]}));
  // every sound has a channel of its own, because a channel plays one instrument at a time and parts share a track: a drop's riff or its high strings sound over the chords.
  // the first sound of bass, chords, lead and pad has a fixed channel, and the others take the free ones in turn.
  const home={4:0,5:1,6:2,7:3}, free=[4,5,6,7,8,10,11,12,13,14], voice_channel=15;

  function channel_for(sound,bus) {
    const taken=[...tracks[bus-3].patches.values()];

    if (!taken.includes(home[bus])) {
      return home[bus];
    }

    // with none left, a sound joins the same one on another track.
    return free.shift()??tracks.slice(1,5).map(track=>track.patches.get(sound)).find(channel=>channel!==undefined)??home[bus];
  }

  const encoder=new TextEncoder();

  function text_event(time,type,text) {
    const bytes=encoder.encode(text);
    return [time,255,type,...variable(bytes.length),...bytes];
  }

  let step=0;

  function hit(sound,bus,level,pan,pitch,gate=1,lag=0) {
    if (!(mask & (1<<bus))) {
      return;
    }

    const gain=config.mix[buses[bus]]/100;

    if (!gain || level<=0) {
      return;
    }

    const start=Math.round(step*step_ticks+lag*ppq*config.bpm/60);

    if (start>=end) {
      return;
    }

    const track=tracks[Math.max(0,bus-3)];
    let channel=9, lyric;

    if (bus<4) {
      pitch=kit[bus===0?'Kick':sound.endsWith('Clap')?'Clap':sound];
      gate=sound==='Open'?2:0.5;

    } else if (bus===8) {
      // an imported take has timing but no known pitch. preserve the cue point for placing the audio in a DAW without inventing a melody.
      if (!pitch) {
        track.events.push(text_event(start,7,sound));
        return;
      }

      channel=voice_channel;
      track.patches.set('Voice',channel);
      lyric=sound;

    } else {
      if (!track.patches.has(sound)) {
        track.patches.set(sound,channel_for(sound,bus));
      }

      channel=track.patches.get(sound);
    }

    const velocity=Math.max(1,Math.min(127,Math.round(120*gain*level/levels[bus])));
    const stop=Math.min(end,start+Math.max(1,Math.round(gate*step_ticks)));
    track.notes.push({start,stop,channel,pitch,velocity,lyric});
  }

  const score=make_score(loop?{...config,loop_bars:bars}:config,hit,()=>{},()=>{});

  // how long the track is meant to run, as the WAV of it is told.
  if (track_bars && !loop) {
    score.control({track_bars});
  }

  for(;step<bars*16;step++) score.play_step();

  // delta times are big-endian groups of seven bits, high bit = more bytes.
  function variable(value) {
    const bytes=[value & 127];
    while(value>>=7) bytes.unshift((value & 127)|128);
    return bytes;
  }

  const output=[];

  function write_track(name,events) {
    const data=text_event(0,3,name);
    let last=0;

    for(const [time,...message] of events.sort((a,b)=>a[0]-b[0])) {
      data.push(...variable(time-last),...message);
      last=time;
    }

    data.push(...variable(end-last),255,47,0);
    const n=data.length;
    output.push(77,84,114,107,n>>>24,n>>>16,n>>>8,n);
    for(const byte of data) output.push(byte);
  }

  const selected=tracks.filter((track,i)=>mask & (i?1<<(i+3):15));
  output.push(77,84,104,100,0,0,0,6,0,1,0,1+selected.length,ppq>>8,ppq);
  write_track(loop?'Houser loop':'Houser',[[0,255,81,3,tempo>>16,tempo>>8,tempo],[0,255,88,4,4,2,24,8]]);

  for(const {name,patches,notes,events} of selected) {
    for(const [sound,channel] of patches) events.push([0,192+channel,programs[sound]]);
    // shorten repeated pitches at the next onset. the bass is monophonic and both hats share a choke group. stable sorting emits off before on.
    const active=new Map();

    for(const note of notes.sort((a,b)=>a.start-b.start)) {
      const {channel,pitch,start}=note;
      const key=name==='Bass'?'bass':channel===9 && (pitch===46 || pitch===42)?'hat':channel*128+pitch;
      const prev=active.get(key);

      if (prev && prev.stop>start) {
        prev.stop=start;
      }

      active.set(key,note);
    }

    for(const {start,stop,channel,pitch,velocity,lyric} of notes) {
      if (start===stop) {
        continue;
      }

      if (lyric) {
        events.push(text_event(start,5,lyric));
      }

      events.push([start,144+channel,pitch,velocity],[stop,128+channel,pitch,0]);
    }

    write_track(name,events);
  }

  return Uint8Array.from(output);
}
