'use strict';

// the "journey" stage: the hook comes back in its own way each time, closer in the breakdowns and wider with every drop, on the same lines in the same places.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,make_score,create_houser,make_bank,stages,stage_names,vocal_key,recording_map}=require('#core');
const without=stage_names.filter(name=>name!=='journey'), names=Object.keys(presets), map=recording_map();

function play(name,seed,on,{bars=112,voice,track_bars}={}) {
  const sung=[], band=[];
  let at=0, section='';

  const score=make_score(vocal_key({...configuration(name),seed,stages:stages(on),...(voice && {voice})}),(sound,bus,level,pan,note,gate,lag,send,slide,take)=>{
    if (bus!==8) {
      band.push([at,sound,bus,level,pan,note,gate,lag,send,slide]);

    } else {
      sung.push({at,section,sound,level,gate,lag,send,take});
    }
  },()=>{},beat=>{ section=beat.section; });

  if (track_bars) {
    score.control({track_bars});
  }

  for(;at<bars*16;at++) score.play_step();
  return {sung,band,lines:sung.filter(e=>!e.take?.chop)};
}

const songs=names.flatMap(name=>[3,21,71,447].map(seed=>({name,seed,now:play(name,seed,stage_names),old:play(name,seed,without)})));

test('the band plays the same notes, and the singer the same lines in the same places',()=>{
  let whole=0, kept=0;

  for(const {name,seed,now,old} of songs) {
    const label=name+' '+seed;
    assert.deepEqual(now.band,old.band,label);
    assert.deepEqual(now.lines.length,old.lines.length,label);

    now.lines.forEach((e,i)=>{
      const was=old.lines[i], skip=e.take.skip||0;
      assert.equal(e.take.id,was.take.id,label);
      assert(Math.abs(e.at+e.gate-(was.at+was.gate))<1.01,`${label}: the line ends where it did`);
      assert(Math.abs(e.gate+skip-was.gate)<1e-9,label);
      whole+=was.gate;
      kept+=e.gate;
    });

    assert.deepEqual(now.sung.filter(e=>e.take?.chop),old.sung.filter(e=>e.take?.chop),label);
  }

  assert(kept/whole>.98,'sings '+(kept/whole).toFixed(3)+' of what it did');
});

test('close in the breakdown, widest in the last drop',()=>{
  for(const {name,seed,now} of songs) {
    const label=name+' '+seed, of=(...sections)=>now.lines.filter(e=>sections.includes(e.section));
    const breaks=of('Break'), peaks=of('Drop','Lift');
    assert(breaks.every(e=>e.take.room<=.6 && e.send<=.6),label);
    assert(peaks.length>1,label);
    const widths=peaks.map(e=>e.take.wide);
    assert(widths.every((w,i)=>!i || w>=widths[i-1]),label+' '+widths);
    assert(widths[0]<1 && widths.at(-1)>1.5,label+' '+widths);
    assert(!breaks[0].take.harmony,label);
  }
});

test('a track that is left after its only drop has its widest hook there',()=>{
  for(const name of names) {
    const {lines}=play(name,21,stage_names,{bars:48,track_bars:48});
    const peaks=lines.filter(e=>e.section==='Drop' && e.take.double);
    assert(peaks.every(e=>e.take.wide===1.6),name+' '+peaks.map(e=>e.take.wide));
  }
});

test('some hooks come back once as their last words, after a drop and never as a stutter',()=>{
  let tails=0;

  for(const {name,seed,now} of songs) {
    const own=now.lines.filter(e=>e.take.skip);
    tails+=own.length;

    for(const e of own) {
      assert(['Hook','Response'].includes(e.section),name+' '+seed);
      assert(map[e.take.id].words.toLowerCase().endsWith(e.sound.toLowerCase()),`${map[e.take.id].words} / ${e.sound}`);
      assert(e.gate>2.5 && now.lines.some(x=>x.at<e.at && map[x.take.id].words===map[e.take.id].words && !x.take.skip));
    }

    assert(own.length<=3,`${name} ${seed}: ${own.length}`);
  }

  assert(tails>1,'found '+tails);
});

test('switched off in the Vocals box, she sings as she did before',()=>{
  for(const name of ['Pop House','Garage','Deep House']) assert.deepEqual(play(name,21,stage_names,{voice:{journey:false}}),play(name,21,without),name);
});

// the voice alone, rendered. wide: side against mid, in dB.
const rate=24000, bank=make_bank(rate);

function render(on,from,to,more) {
  const config=vocal_key({...configuration('Pop House'),seed:21,stages:stages(on),...more}), bar=rate*240/config.bpm, n=Math.round(bar*to);
  const engine=create_houser(rate,config,()=>{},bank), L=new Float32Array(n), R=new Float32Array(n);
  engine.control({mask:256});
  for(let at=0;at<n;at+=128) engine.render(L.subarray(at,Math.min(n,at+128)),R.subarray(at,Math.min(n,at+128)));
  let mid=0, side=0;
  for(let i=Math.round(bar*from);i<n;i++) { mid+=(L[i]+R[i])**2; side+=(L[i]-R[i])**2; }
  return {wide:10*Math.log10(side/mid),level:10*Math.log10((mid+side)/(n-bar*from)),L,R,bar};
}

test('it is heard: a narrower breakdown at about the same level',()=>{
  const now=render(stage_names,16,20), old=render(without,16,20);
  assert(now.wide<old.wide-1.5,`${now.wide.toFixed(1)} dB, was ${old.wide.toFixed(1)}`);
  assert(Math.abs(now.level-old.level)<1.2,`${now.level.toFixed(1)} dB, was ${old.level.toFixed(1)}`);
});
