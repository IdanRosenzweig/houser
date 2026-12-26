'use strict';

// the "song" stage (writer.js): a beat, chords, bass, stabs and riff written for every track, and chosen together for its singer.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,stages,stage_names,drum_pattern,track_beat,played_beat,song_lines,song_fit,vocal_key,make_score,composition_bars,jam_config,recording_map,recording_pitch,studio_set}=require('#core');
const names=Object.keys(presets), without=stage_names.filter(name=>name!=='song');
const full=(name,seed,more={},on=stage_names)=>vocal_key({...configuration(name),seed,stages:stages(on),...more});

function play(config,bars,cue=()=>{}) {
  const events=[], beats=[];
  let at=0;
  const score=make_score(structuredClone(config),(name,bus,level,pan,note,gate,lag=0,accent,slide,take)=>events.push({at,name,bus,level,pan,note,gate,lag,take}),()=>{},beat=>beats.push(structuredClone(beat)));
  for(;at<bars*16;at++) { cue(at,score.control); score.play_step(); }
  return {events,beats,idea:beats[0].loop_idea};
}

test('a seed is one track, and another seed is another',()=>{
  for(const name of names) {
    const config=full(name,21);
    assert.deepEqual(play(config,16),play(config,16),name);
    const ideas=Array.from({length:24},(_,i)=>play(full(name,i*7919+13),1).idea);
    const kinds=key=>new Set(ideas.map(idea=>JSON.stringify(idea[key]))).size;
    // the fixed tables held three or four bass rhythms and as many riffs.
    assert(kinds('line')>=5,name+' bass '+kinds('line'));
    assert(kinds('song')>=5,name+' chords '+kinds('song'));
    assert(kinds('rhythm')>=12 && kinds('motif')>=12,name+' riffs');
    const beats=new Set(Array.from({length:16},(_,i)=>JSON.stringify(track_beat(full(name,i*7919+13)))));
    assert(beats.size>=14,name+' beats '+beats.size);
  }
});

test('every beat is still house',()=>{
  for(const name of names) {
    for(let seed=1;seed<60;seed++) {
      const config=full(name,seed), {rows,answer}=track_beat(config), {profile}=config;

      for(const bar of [rows,answer]) {
        assert(bar.length===4 && bar.every(row=>row.length===16 && row.every(v=>Number.isInteger(v) && v>=0 && v<=3)));
        const [kick,clap,hats,perc]=bar, label=name+' '+seed;

        if (profile==='Garage') {
          assert.equal(kick[0],3,label);

        } else {
          assert([0,4,8,12].every(q=>kick[q]>=2),label+' is not four to the floor');
        }

        assert(clap[12]>=1 && (profile==='Afro' || clap[4]===2 && clap[12]===2),label+' has no backbeat');
        assert([2,6,10,14].filter(q=>hats[q]>=2).length>=3,label+' has no off-beat hat');
        assert([0,4,8,12].every(q=>!perc[q]),label+' percussion is on the beat');
      }
    }
  }
});

test('the parts keep to the harmony, the register and the rules of the style',()=>{
  for(const name of names) {
    for(const seed of [3,21,71,508]) {
      const config=full(name,seed), {idea,events,beats}=play(config,48), label=name+' '+seed;
      assert(idea.written && idea.line.length===2 && idea.line.every(bar=>bar.length>1),label);
      for(const bar of [...idea.line,idea.stab]) assert(bar.every((q,i)=>Number.isInteger(q) && q>=0 && q<16 && (!i || q>bar[i-1])),label+' '+bar);
      assert(idea.rhythm.length>=3 && idea.rhythm.length===idea.motif.length,label);
      assert(idea.rhythm.every((q,i)=>Number.isInteger(q) && q>=0 && q<32 && (!i || q>idea.rhythm[i-1])),label+' '+idea.rhythm);
      assert(idea.sequence.every((bar,i)=>bar.length===idea.line[i].length),label);

      if (config.bass_pattern==='Sequence') {
        assert.deepEqual(idea.line[0],idea.line[1],label);
      }

      for(const e of events) {
        assert(Number.isFinite(e.level) && Number.isFinite(e.note) && Number.isFinite(e.lag),label);

        if (e.bus===6) {
          assert(e.note>=52 && e.note<=100,label+' lead '+e.note);
        }

        if (e.bus===4) {
          assert(e.note>=26 && e.note<=62,label+' bass '+e.note);
        }
      }

      // no lead note a semitone from the chord, save where a doubling adds one.
      for(const e of events.filter(e=>e.bus===6 && e.name===idea.lead && Math.abs(e.pan+.065)<1e-9)) {
        const {notes}=beats[Math.floor(e.at/4)];
        assert(!notes.some(n=>[1,11].includes(((e.note-n)%12+12)%12)) || notes.some(n=>(e.note-n)%12===0),label);
      }
    }
  }
});

// ten milliseconds at a time: is what the singer holds a note of the chord?
function fit(config) {
  const map=recording_map(), pitch=recording_pitch(), {events,beats}=play(config,40), hooks=studio_set(config).call;
  let all=0, good=0;

  for(const e of events) {
    if (e.bus!==8 || !e.take || e.take.chop || !hooks.includes(e.take.id)) {
      continue;
    }

    for(let t=0,track=pitch[e.take.id]||'';2*t<track.length;t++) {
      const v=parseInt(track.substr(2*t,2),16);

      if (!v) {
        continue;
      }

      const beat=beats[Math.min(beats.length-1,Math.floor((e.at+t*map[e.take.id].bpm/1500)/4))];
      const pc=((Math.round(30+v/4+e.take.shift)%12)+12)%12;
      all++;

      if (beat.root%12===pc || beat.notes.some(n=>n%12===pc)) {
        good++;
      }
    }
  }

  return [good,all];
}

test('the chords carry the hook better than chords drawn blind',()=>{
  const share=on=>{
    let good=0, all=0;
    for(const name of names) for(let i=0;i<16;i++) { const [g,a]=fit(full(name,i*7919+13,{},on)); good+=g; all+=a; }
    return good/all;
  };

  // the styles that loop two chords have their own check (tests/record.cjs).
  const before=share(without), after=share(stage_names.filter(name=>name!=='record'));
  assert(after>before+.04,'Hook notes in the chord: '+before.toFixed(3)+' before, '+after.toFixed(3)+' after');
});

test('without the recorded singer a track is written all the same',()=>{
  for(const vocal of ['Off','Synth']) {
    for(const name of names) {
      const config=full(name,21,{vocal});
      assert.equal(song_lines(config,1),null);
      assert(play(config,8).idea.written,name);
    }
  }

  assert.equal(song_fit(null,[[0,3,7]]),0);
});

test('the preview, a held loop and a change of style play what was written',()=>{
  for(const name of names) {
    const config=full(name,71), live=play(config,8);
    const bars=composition_bars(config);
    const plain=live.events.map(({at,name,bus,note})=>[at,name,bus,note]);
    assert.deepEqual(bars.flatMap((bar,b)=>bar.events.map(e=>[b*16+e.step,e.name,e.bus,e.note])),plain,name);
  }

  const next=full('Garage',5), {beats}=play(full('Deep House',9),12,(at,control)=>{
    if (at===20) {
      control({change:{id:1,config:next,restart:true}});
    }
  });

  assert.equal(beats.at(-1).loop_idea.song,(()=>{
    const later=play(full('Deep House',9),12,(at,control)=>{
      if (at===20) {
        control({change:{id:1,config:next,restart:true}});
      }
    });

    return later.beats.at(-1).loop_idea.song;
  })());

  assert(beats.at(-1).loop_idea.written);
});

test('Remix still reaches the table lines, and Original comes back',()=>{
  const config=full('Deep House',21), own=play(config,2).idea;
  const lead=play({...config,variants:{bass:0,chords:0,lead:1}},2).idea;
  assert.notDeepEqual(lead.rhythm,own.rhythm);
  assert(!lead.written);
  assert.deepEqual(lead.line,own.line);
  const bass=play({...config,variants:{bass:1,chords:0,lead:0}},2).idea;
  assert.notDeepEqual(bass.line,own.line);
  assert.deepEqual(bass.motif,own.motif);
});

test('a drawn row plays in both bars and leaves the others to the track',()=>{
  const base=full('Tech House',33), own=track_beat(base), kick=Array.from('3000300030003003',Number);
  const beat=played_beat({...base,grid:[kick,null,null,null]});
  assert.deepEqual([beat.rows[0],beat.answer[0]],[kick,kick]);
  assert.deepEqual(beat.edited,[true,false,false,false]);
  assert.deepEqual(beat.answer.slice(1),own.answer.slice(1));
  const {events}=play({...base,grid:[kick,null,null,null]},4);
  const steps=events.filter(e=>/Kick$/.test(e.name) && e.at>=32 && e.at<64).map(e=>e.at-32);
  assert.deepEqual(steps,[0,4,8,12,15,16,20,24,28,31]);
  // a grid saved before tracks had their own beat: only the changed row counts.
  const saved=drum_pattern(base.profile);
  saved[0]=kick;
  assert.deepEqual(played_beat({...base,grid:saved}).edited,[true,false,false,false]);
  // another seed keeps the drawn row and brings its own hats.
  const other=played_beat({...base,seed:34,grid:[kick,null,null,null]});
  assert.deepEqual(other.rows[0],kick);
  assert.deepEqual(other.rows[2],track_beat({...base,seed:34}).rows[2]);
  assert.deepEqual(jam_config({...base,grid:[kick,null,null,null]}).grid,[kick,null,null,null]);
});

test('without the stage nothing is written',()=>{
  for(const name of names) {
    const config=full(name,21,{},without), {idea}=play(config,8);
    assert(!idea.written && !('song' in idea),name);
    assert.deepEqual(track_beat(config).rows,drum_pattern(config.profile),name);
  }
});

test('a groove is written well inside the time the audio thread has',()=>{
  const times=[];

  for(let i=0;i<6;i++) {
    for(const name of names) {
      const config=full(name,i*991+7), start=process.hrtime.bigint();
      make_score(config,()=>{},()=>{},()=>{});
      times.push(Number(process.hrtime.bigint()-start)/1e6);
    }
  }

  times.sort((a,b)=>a-b);
  assert(times[times.length>>1]<5,'Median '+times[times.length>>1].toFixed(2)+' ms');
});
