'use strict';

const assert=require('node:assert/strict');
const {configuration,presets,make_score,stages,stage_names,vocal_key}=require('#core');
const source=require('#paths').read_source('midi.js');
const load=Function('make_score',source+'\nreturn make_midi;');
const make_midi=load(make_score);

// read back SMF chunks using a separate decoder. check the time and note state at every track boundary, including parts resting for an entire clip.
function decode(bytes,bars,bpm) {
  assert(bytes instanceof Uint8Array);
  const buf=Buffer.from(bytes);
  let pos=0;
  function read(size) { const n=buf.readUIntBE(pos,size); pos+=size; return n; }

  function vlq() {
    let value=0;

    for(let i=0;i<4;i++) {
      const next=read(1);
      value=value*128+(next&127);

      if (next<128) {
        return value;
      }
    }

    assert.fail('Malformed MIDI variable-length quantity');
  }

  assert.equal(read(4),0x4d546864);
  assert.equal(read(4),6);
  assert.equal(read(2),1);
  const count=read(2), ppq=read(2);
  assert.equal(ppq,960);
  const tracks={};

  for(let i=0;i<count;i++) {
    assert.equal(read(4),0x4d54726b);
    const length=read(4), end=pos+length, notes=[], patches=new Map(), active=new Map();
    const lyrics=[], cues=[];
    let time=0,name,tempo,meter,done=false;

    while(pos<end) {
      time+=vlq();
      const status=read(1);

      if (status===255) {
        const type=read(1), size=vlq();
        const data=buf.subarray(pos,pos+size);
        pos+=size;

        if (type===47) {
          assert.equal(size,0);
          assert.equal(time,bars*4*ppq);
          assert.equal(pos,end);
          done=true;

        } else if (type===5 || type===7) {
          assert.equal(name,'Voice');
          (type===5?lyrics:cues).push([time,data.toString()]);

        } else {
          assert.equal(time,0);

          if (type===3) {
            name=data.toString();
          }

          if (type===81) {
            tempo=data.readUIntBE(0,3);
          }

          if (type===88) {
            meter=[...data];
          }
        }

        continue;
      }

      const channel=status&15, op=status>>4, key=read(1);
      assert(key<128);

      if (op===12) {
        patches.set(channel,key);
        continue;
      }

      const vel=read(1), id=channel*128+key;
      assert(vel<128);

      if (op===9) {
        assert(vel>0 && !active.has(id));

        if (name==='Drums') {
          assert.equal(channel,9);

        } else {
          assert(channel!==9 && patches.has(channel));
        }

        const note={start:time,key,vel,channel};
        notes.push(note);
        active.set(id,note);

      } else {
        assert.equal(op,8);
        const note=active.get(id);
        assert(note && note.start<time);
        note.stop=time;
        active.delete(id);
      }
    }

    assert(done && name && !tracks[name]);
    assert.equal(active.size,0);

    if (i===0) {
      assert.equal(tempo,Math.round(60000000/bpm));
      assert.deepEqual(meter,[4,2,24,8]);
      assert.equal(notes.length,0);
    }

    tracks[name]={notes,patches,lyrics,cues};
  }

  assert.equal(pos,buf.length);
  return tracks;
}

for(const name of Object.keys(presets)) {
  const config={...configuration(name),seed:21};
  const original=structuredClone(config);
  const params={config,bars:64};
  const bytes=make_midi(params);
  assert(Buffer.from(make_midi(params)).equals(bytes),name+' MIDI export changed on replay');
  assert.deepEqual(config,original);
  const tracks=decode(bytes,64,config.bpm);
  assert.deepEqual(Object.keys(tracks),['Houser','Drums','Bass','Chords','Lead','Pad','Voice']);

  // a part the style does without has a track and no notes.
  for(const part of ['Drums','Bass','Chords','Lead','Pad']) {
    assert.equal(tracks[part].notes.length>0,part==='Drums' || config.mix[part.toLowerCase()]>0,name+' '+part);
  }

  assert.equal(tracks.Drums.notes[0].key,36);
  assert.equal(tracks.Drums.notes[0].start,0);
  assert(new Set(tracks.Bass.notes.map(n=>n.vel)).size>1);
  // sung recordings retain the actual placement and the words as cue points. an invented pitched MIDI note would double the sung melody.
  const cues=[];
  let position=0;

  const score=make_score(config,(label,bus,level,pan,note,gate,lag=0)=>{
    if (bus===8) {
      cues.push([Math.round(240*position+lag*960*config.bpm/60),label]);
    }
  },()=>{},()=>{});

  for(;position<params.bars*16;position++) score.play_step();
  assert(cues.length>0 && cues.every(([,label])=>label.trim()),name+' missing recorded lines');
  assert.deepEqual(tracks.Voice.cues,cues);
  assert.deepEqual(tracks.Voice.notes,[]);
  assert.deepEqual(tracks.Voice.lyrics,[]);
  const synth={...config,vocal:'Synth'};
  const voice=decode(make_midi({config:synth,bars:64,mask:256}),64,config.bpm).Voice;
  assert(voice.notes.length>0,name+' missing vocal melody');
  assert.deepEqual(voice.lyrics.map(([time])=>time),voice.notes.map(n=>n.start));
  assert(voice.lyrics.every(([,word])=>word.trim()));
  assert(voice.notes.every(n=>n.channel===15));
  assert(tracks.Lead.notes.every(n=>n.channel!==15));
}

const config={...configuration('Garage'),seed:42};

for(const bars of [1,2,4,8]) {
  const parts=decode(make_midi({config,bars,mask:1|16,loop:true}),bars,config.bpm);
  assert.deepEqual(Object.keys(parts),['Houser loop','Drums','Bass']);
  assert(parts.Drums.notes.every(n=>n.key===36));
  assert.deepEqual(parts.Bass.notes,decode(make_midi({config,bars,loop:true}),bars,config.bpm).Bass.notes);
}

// a one-bar Tech loop opens on a full hook even though the arranged intro leaves the lead and pad out. the export must leave the session unchanged.
const tech={...configuration('Tech House'),seed:23};
tech.mix={...tech.mix,lead:60,pad:40};
const hook=decode(make_midi({config:tech,bars:1,loop:true}),1,tech.bpm);
assert(hook.Lead.notes.length && hook.Pad.notes.length);
assert.equal(tech.loop_bars,undefined);
for(const bars of [0,-1,2.5,65]) assert.throws(()=>make_midi({config,bars}),RangeError);
assert.deepEqual(Object.keys(decode(make_midi({config,bars:4,mask:0}),4,config.bpm)),['Houser']);

// groove timing is taken from the real score, including swing and strum.
let step=0;
const expected=[];

const score=make_score(config,(sound,bus,level,pan,key,gate,lag=0)=>{
  if (bus===5) {
    expected.push([Math.round(240*step+lag*960*config.bpm/60),key]);
  }
},()=>{},()=>{});

for(;step<64;step++) score.play_step();
const chords=decode(make_midi({config,bars:4,mask:32}),4,config.bpm).Chords;
assert.deepEqual(chords.notes.map(n=>[n.start,n.key]),expected);
assert.equal(chords.patches.get(1),62);

// overlapping gates on different bass pitches and the final chord must never leave notes ringing into a retrigger or over the loop boundary.
const fixture=load((settings,hit)=>{
  let s=0;

  return {play_step(){
    if (s===0) {
      hit('Acid',4,0.46,0,40,2);
    }

    if (s===1) {
      hit('Acid',4,0.38,0,41,0.75);
    }

    if (s===14 || s===15) {
      hit('Piano',5,0.15,0,62,6);
    }

    s++;
  }};
});

const short=decode(fixture({config,bars:1}),1,config.bpm);
assert.deepEqual(short.Bass.notes.map(n=>n.stop),[240,420]);
assert.deepEqual(short.Chords.notes.map(n=>n.stop),[3600,3840]);

// check lyric alignment, repeated pitches, UTF-8 and sample-only cue points.
const sing=load((settings,hit)=>{
  let s=0;

  return {play_step(){
    if (s===1) {
      hit('don’t',8,0.3,0,62,4,0.02);
    }

    if (s===4) {
      hit('go',8,0.36,0,62,3);
    }

    if (s===10) {
      hit('Take',8,0.32,0,0,4);
    }

    if (s===14) {
      hit('Chop',8,0.31,0,0,2);
    }

    s++;
  }};
});

const phrase={...config,mix:{...config.mix,voice:75}};
const vocal=decode(sing({config:phrase,bars:1,mask:256}),1,config.bpm);
assert.deepEqual(Object.keys(vocal),['Houser','Voice']);
const onset=240+Math.round(0.02*960*config.bpm/60);
assert.deepEqual(vocal.Voice.lyrics,[[onset,'don’t'],[960,'go']]);
assert.deepEqual(vocal.Voice.cues,[[2400,'Take'],[3360,'Chop']]);
assert.deepEqual([...vocal.Voice.patches],[[15,54]]);
assert.deepEqual(vocal.Voice.notes.map(n=>[n.start,n.stop,n.key,n.vel]),[[onset,960,62,75],[960,1680,62,90]]);
assert(!decode(sing({config:phrase,bars:1,mask:255}),1,config.bpm).Voice);
phrase.mix.voice=0;
const muted=decode(sing({config:phrase,bars:1}),1,config.bpm).Voice;
assert.deepEqual([muted.notes,muted.lyrics,muted.cues],[[],[],[]]);

// with everything on, as the app plays: the riff of a drop, its strings and the octave answers share a track with the chords.
// each keeps its own instrument, and every drum is a real one.
for(const name of Object.keys(presets)) {
  for(const seed of [3,21]) {
    const full=vocal_key({...configuration(name),seed,stages:stages(stage_names)}), owner=new Map();
    const seen=new Map();

    const spy=Function('make_score',source+'\nreturn make_midi;')((config,hit,...rest)=>make_score(config,(sound,bus,...more)=>{
      if (bus>3 && bus<8) {
        seen.set(bus+sound,true);
      }

      hit(sound,bus,...more);
    },...rest));

    const bytes=spy({config:full,bars:64}), tracks=decode(bytes,64,full.bpm);
    let count=0;

    for(const part of ['Bass','Chords','Lead','Pad']) {
      for(const [channel,program] of tracks[part].patches) {
        count++;
        assert(owner.get(channel)===undefined || owner.get(channel)===program,`${name} ${seed}: two instruments on channel ${channel}`);
        owner.set(channel,program);
      }
    }

    assert(count && count<=seen.size,name);
    assert(tracks.Drums.notes.every(note=>note.key>=35 && note.key<=81),`${name} ${seed}: an unknown drum`);
  }
}

console.log('MIDI format, tempo, meter, gates, swing, masks, lyrics, vocal cues and all presets passed');
