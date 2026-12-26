'use strict';

// the "signature" stage: a riff that belongs to the drop (write_drop in writer.js), breakdowns that keep a body, and more than one form.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,configuration,stages,stage_names,vocal_key,make_score,make_bank,create_houser,composition_bars}=require('#core');
const names=Object.keys(presets), without=stage_names.filter(name=>name!=='signature');
const full=(name,seed,more={},on=stage_names)=>vocal_key({...configuration(name),seed,stages:stages(on),...more});

function play(config,bars) {
  const events=[], beats=[];
  let at=0;

  const score=make_score(structuredClone(config),(name,bus,level,pan,note,gate,lag,accent,slide,take)=>events.push({bar:at>>4,step:at%16,name,bus,level,pan,note,gate,take}),()=>{},beat=>{
    if (!beat.beat) {
      beats.push(structuredClone(beat));
    }
  });

  for(;at<bars*16;at++) score.play_step();
  const drop=beats.findIndex(b=>b.section==='Drop');
  return {events,beats,drop,idea:beats[0].loop_idea,of:(from,n,keep)=>events.filter(e=>e.bar>=from && e.bar<from+n && keep(e))};
}

const steps=list=>[...new Set(list.map(e=>e.step))].sort((a,b)=>a-b);
// where the riff sounds, by the rule the score uses.
const bus=name=>{ const {lead,chords}=configuration(name).mix; return lead>=15?6:chords>=15?5:0; };

test('every track has a riff of its own for the drop',()=>{
  for(const name of names) {
    const riffs=new Set();

    for(let i=0;i<16;i++) {
      const {sign}=play(full(name,i*7919+13),1).idea;
      assert(sign && sign.bars.length===4 && sign.bass.length===2,name);

      for(const bar of [...sign.bars,...sign.bass]) {
        assert(bar.length>=2 && bar.length<=9,name+' '+bar.length);
        assert(bar.every(([q,,gate],k)=>Number.isInteger(q) && q>=0 && q<16 && gate>0 && (!k || q>bar[k-1][0])),name);
      }

      assert.deepEqual(sign.bars[0],sign.bars[2],name+' does not repeat');
      riffs.add(JSON.stringify(sign.bars[0].map(([q,d])=>[q,d])));
    }

    assert(riffs.size>=14,name+' '+riffs.size);
    assert.deepEqual(play(full(name,21),1).idea.sign,play(full(name,21),1).idea.sign,name);
  }
});

test('the riff is hinted at before the breakdown, climbs in the build and is complete in the drop',()=>{
  for(const name of names) {
    for(const seed of [21,71]) {
      const channel=bus(name);

      if (!channel) {
        continue; // Acid House says it in its bass line.
      }

      const {of,beats,drop,idea}=play(full(name,seed,{drop_style:'Slam'}),80), label=name+' '+seed;
      const on=b=>steps(of(b,1,e=>e.bus===channel)), want=b=>idea.sign.bars[b%4].map(([q])=>q);
      // an uninterrupted bar of the drop says it whole, with a second sound.
      assert(want(4).every(q=>on(drop+4).includes(q)),label+' '+want(4)+' in '+on(drop+4));
      assert(of(drop+4,1,e=>e.bus===channel && e.name===idea.sign.layer).length,label+' is not layered');
      const build=beats.findIndex(b=>b.section==='Build');
      assert(want(4).every(q=>on(build).includes(q)),label+' build');
      // quieter while it is only a promise.
      const loud=(b,n)=>Math.max(...of(b,n,e=>e.bus===channel && e.name!=='Pad').map(e=>e.level));

      if (channel===6) {
        assert(loud(build,1)<loud(drop,8),label+' the build is as loud as the drop');
      }

      // one bar of it, near the end of the section before the breakdown.
      const rest=beats.findIndex(b=>b.section==='Break');
      assert(beats.slice(0,rest).some((b,i)=>b.bar===7 && want(0).length && want(0).every(q=>on(i).includes(q))),label+' is never hinted at');
    }
  }
});

test('the voice is left as it was in a build: no cut syllables but the one that swells into the line',()=>{
  for(const name of names) {
    for(const seed of [21,71]) {
      const {events,beats}=play(full(name,seed),96);
      let start=-1;
      const cuts=new Map();

      beats.forEach((b,i)=>{
        if (b.section==='Build' && beats[i-1].section!=='Build') {
          start=i;
        }

        if (b.section==='Build') {
          cuts.set(i,start);
        }
      });

      const seen={};

      for(const e of events) {
        if (e.bus===8 && e.take?.chop && cuts.has(e.bar)) {
          seen[cuts.get(e.bar)]=(seen[cuts.get(e.bar)]||0)+1;
        }
      }

      assert(Object.values(seen).every(n=>n<=1),name+' '+seed+' '+JSON.stringify(seen));
    }
  }
});

test('tracks of a style open in several ways, and none waits more than a phrase longer for its drop',()=>{
  for(const name of names) {
    const forms=new Set(), before=play(full(name,21,{},without),72).drop;

    for(let i=0;i<20;i++) {
      const {beats,drop}=play(full(name,i*7919+13),72);
      assert(drop>0 && drop<=before+16 && (name==='Deep House' || drop<=before+8),name+' drops at '+drop+', before '+before);
      forms.add(beats.filter((b,k)=>b.groove===1 && (!k || b.section!==beats[k-1].section)).map(b=>b.section).join());
    }

    assert(forms.size>=3,name+' '+forms.size);
  }
});

test('the note display draws the riff that plays',()=>{
  for(const name of names) {
    const config=full(name,23), events=[], beats=[];
    let at=0;
    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>events.push({bar:at>>4,step:at%16,name,bus,level,note,gate,lag,slide,pan,accent}),()=>{},beat=>beats.push(structuredClone(beat)));
    for(;at<8*128;at++) score.play_step();

    for(let i=0;i<8;i++) {
      const drawn=composition_bars(configuration(),beats[i*32+19]).map(b=>b.events.filter(e=>e.bus>=4 && e.bus<8).map(e=>[e.step,e.name,e.bus,e.note]));
      const heard=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b && e.bus>=4 && e.bus<8).map(e=>[e.step,e.name,e.bus,e.note]));
      assert.deepEqual(drawn,heard,name+' phrase '+(i+1)+' '+beats[i*32].section);
    }
  }
});

test('the build starts near the breakdown and rises to a drop that stands above it',()=>{
  const rate=16000, bank=make_bank(rate);

  for(const name of ['Deep House','Garage','Piano House','Relaxing Beach','Hard Party']) {
    const levels=on=>{
      const config=full(name,71,{},on), {drop,beats}=play(config,80), n=Math.round(rate*240/config.bpm), L=new Float32Array(n*(drop+4)), R=new Float32Array(L.length);
      const engine=create_houser(rate,config,()=>{},bank), build=beats.findIndex(b=>b.section==='Build');
      for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));
      const level=(from,to)=>{ let sum=0; for(let i=Math.round(from*n);i<Math.round(to*n);i++) sum+=L[i]**2+R[i]**2; return 10*Math.log10(sum/(to-from)); };
      return {start:level(build,build+1),end:level(build+3,build+3.5),drop:level(drop,drop+4)};
    };

    const now=levels(stage_names), old=levels(without);
    assert(now.end>now.start+2,name+' does not rise '+JSON.stringify(now));
    assert(now.drop>now.end+1,name+' drop does not stand clear '+JSON.stringify(now));
    assert(now.drop-now.start<old.drop-old.start+.5,name+' falls further before the drop than it did');
  }
});
