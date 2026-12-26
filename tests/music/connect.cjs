'use strict';

// the "connect" stage: a progression is voiced as a circle, so its last chord leads back to its first, and new chords set out from the last one played.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,make_score,stages,stage_names,vocal_key}=require('#core');
const without=stage_names.filter(name=>name!=='connect');

function play(name,seed,on,bars) {
  const chart=[], events=[];
  let at=0;

  const score=make_score(vocal_key({...configuration(name),seed,stages:stages(on)}),(sound,bus,level,pan,note,gate,lag,accent,slide)=>events.push({at,sound,bus,level,note,gate,lag,slide}),()=>{},beat=>{
    if (!beat.beat) {
      chart.push({notes:beat.notes,root:beat.root,turn:(beat.bar-1)%beat.loop_idea.bars.length===0,loop:beat.loop_idea.bars.map(bar=>bar.notes.join()).join(' ')});
    }
  });

  for(;at<bars*16;at++) score.play_step();
  return {chart,events};
}

const names=Object.keys(presets), slides=name=>presets[name].harmony==='Parallel';
const songs=names.flatMap(name=>[3,21,71,508,100,197,294,391].map(seed=>({name,seed,now:play(name,seed,stage_names,200),old:play(name,seed,without,200)})));
const span=(a,b)=>a.reduce((sum,note,i)=>sum+Math.abs(note-b[i]),0)/a.length;
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;

// how far the chords travel: every change, the loop coming round, new chords.
function moves(chart) {
  const out={all:[],round:[],fresh:[]};

  chart.forEach((bar,i)=>{
    if (!i) {
      return;
    }

    const far=span(bar.notes,chart[i-1].notes);
    out.all.push(far);

    if (bar.loop!==chart[i-1].loop) {
      out.fresh.push(far);

    } else if (bar.turn) {
      out.round.push(far);
    }
  });

  return out;
}

test('the chords travel less round the loop and into new chords, and no further over all',()=>{
  const now={round:[],fresh:[]}, old={round:[],fresh:[]};

  for(const name of names.filter(name=>!slides(name))) {
    const mine=songs.filter(song=>song.name===name), of=(which,kind)=>mine.flatMap(song=>moves(song[which].chart)[kind]);
    assert(mean(of('now','all'))<=mean(of('old','all'))+.02,`${name} ${mean(of('now','all')).toFixed(3)} was ${mean(of('old','all')).toFixed(3)}`);
    for(const kind of ['round','fresh']) { now[kind].push(...of('now',kind)); old[kind].push(...of('old',kind)); }
  }

  for(const kind of ['round','fresh']) assert(mean(now[kind])<mean(old[kind])*.9,`${kind} ${mean(now[kind]).toFixed(2)} was ${mean(old[kind]).toFixed(2)}`);
});

test('they are the same chords, still in the middle of the keyboard, and only chords and pad change',()=>{
  const pcs=notes=>[...new Set(notes.map(n=>n%12))].sort((a,b)=>a-b).join();

  for(const {name,seed,now,old} of songs) {
    const label=name+' '+seed, rest=events=>events.filter(e=>e.bus!==5 && e.bus!==7);

    now.chart.forEach((bar,i)=>{
      assert.equal(pcs(bar.notes),pcs(old.chart[i].notes),label);
      assert.equal(bar.root,old.chart[i].root,label);

      if (!slides(name)) {
        assert(Math.min(...bar.notes)>=50 && Math.max(...bar.notes)<=77,label+' '+bar.notes);
      }
    });

    assert.deepEqual(rest(now.events),rest(old.events),label);

    if (slides(name)) {
      assert.deepEqual(now.events,old.events,label);
    }
  }
});
