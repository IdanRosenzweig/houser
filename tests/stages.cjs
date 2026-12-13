'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,stages,stageNames,configuration,djPreset,nextTrack,planSet,processorSource}=require('../tools/core.cjs');

test('every config carries the upgrade switches, all off until a stage is accepted',()=>{
  const off=Object.fromEntries(stageNames.map(name=>[name,false]));
  assert.deepEqual(stages(),off);
  assert.deepEqual(stages(['drop','space']),{...off,drop:true,space:true});
  for(const name in presets) {
    assert.deepEqual(configuration(name).stages,off,name);
    assert.deepEqual(djPreset({seed:3},name,'Journey').stages,off,name+' in Auto DJ');
  }
  // Two configs must not share one switch object.
  const a=configuration(), b=configuration();
  a.stages.drop=true;
  assert.equal(b.stages.drop,false);
  const opening={...configuration('Deep House'),seed:25};
  assert.deepEqual(nextTrack(opening,planSet(opening,{interval:72,mode:'Journey'})).stages,off);
});

test('the worklet source can build a config with its switches',()=>{
  let Processor;
  class AudioWorkletProcessor { port={postMessage() {}}; }
  const scope=Function('sampleRate','registerProcessor','AudioWorkletProcessor',
    processorSource()+'\nreturn {configuration,stageNames};')(48000,(_,ctor)=>{Processor=ctor;},AudioWorkletProcessor);
  assert(Processor);
  assert.deepEqual(Object.keys(scope.configuration('Garage').stages),stageNames);
  assert.deepEqual(scope.stageNames,stageNames);
});

// ---- Stage 1, "drop": everything below runs with that one switch on.
const {makeScore,createHouser,makeBank,compositionBars}=require('../tools/core.cjs');
const dropOn=(name,seed)=>({...configuration(name),seed,stages:stages(['drop'])});
function play(config,count,control) {
  const bars=[];
  let step=0;
  const score=makeScore(config,(sound,bus,level,pan=0,note=0)=>{
    bars.at(-1).hits.push({sound,bus,level,note,at:step%16});
  },()=>{},info=>{
    if(!info.beat) bars.push({section:info.section,bass:info.bass,groove:info.groove,revision:info.revision,mixing:false,hits:[]});
    if(info.dj?.mixing) bars.at(-1).mixing=true;
  });
  if(control) score.control(control);
  for(;step<count*16;step++) score.playStep();
  return bars;
}

test('drop stage: the opening brings its layers in and the hook completes them',()=>{
  for(const name in presets) for(const seed of [21,71,8123]) {
    const bars=play(dropOn(name,seed),16), label=name+' seed '+seed;
    const first=bus=>bars.findIndex(b=>b.hits.some(h=>h.bus===bus))+1;
    assert.equal(first(0),1,label+' kick');
    assert.equal(first(1),3,label+' clap');
    assert.equal(first(4),5,label+' bass');
    assert.equal(first(5),3,label+' chords');
    assert(first(6)>=9 && first(6)<=12,label+' lead enters in bar '+first(6)+', not with the hook');
    const strokes=b=>b.hits.filter(h=>h.bus<4).length;
    assert(strokes(bars[0])<strokes(bars[8]),label+' opening as busy as the hook');
  }
});

test('drop stage: every build rises into a gap, and the gap is not always the same',()=>{
  const gaps=new Set();
  for(const name in presets) for(const seed of [21,71,8123,9,40]) {
    const bars=play(dropOn(name,seed),40), label=name+' seed '+seed;
    const drop=bars.findIndex(b=>b.section==='Drop');
    assert(drop===24 || drop===32,label+' first drop at bar '+(drop+1));
    const build=bars.slice(drop-4,drop);
    assert(build.every(b=>b.section==='Build'),label);
    assert(build[0].hits.some(h=>h.sound==='Riser' && h.at===0),label+' missing the long riser');
    const weight=b=>b.hits.filter(h=>h.bus<4 && h.sound!=='Riser' && h.sound!=='Rise').reduce((sum,h)=>sum+h.level,0);
    assert(weight(build[3])>1.5*weight(build[0]),label+' roll does not grow');
    assert(weight(build[2])>weight(build[0]),label+' roll does not grow');
    const last=Math.max(...build[3].hits.map(h=>h.at));
    assert(last<12,label+' no gap before the drop');
    gaps.add((last<8?'half ':'beat ')+build[3].hits.filter(h=>h.sound==='Snare').map(h=>h.at).join());
    const down=bars[drop];
    assert(down.hits.some(h=>h.at===0 && h.bus===0),label+' missing kick');
    assert(down.hits.some(h=>h.bus===4 && h.note%12===down.bass),label+' missing bass root');
    assert(down.hits.some(h=>h.sound==='Ride'),label+' drop opens without its top layer');
  }
  assert([...gaps].some(g=>g.startsWith('half')) && [...gaps].some(g=>g.startsWith('beat')));
  assert([...gaps].some(g=>g.endsWith('0,3,6,8,11')),'no closing figure in the panel');
});

test('drop stage: each drop plays something the hook and the bars before it did not',()=>{
  for(const name in presets) for(const seed of [21,71,8123]) {
    const bars=play(dropOn(name,seed),88), label=name+' seed '+seed;
    let drops=0;
    for(let b=16;b<bars.length-8;b++) {
      if(bars[b].section!=='Drop' || bars[b-1].section==='Drop') continue;
      drops++;
      const parts=list=>new Set(list.flatMap(bar=>bar.hits.filter(h=>h.bus>=4 && h.bus<=6).map(h=>h.bus+':'+h.sound+':'+h.note)));
      const before=parts(bars.slice(b-16,b).filter(bar=>bar.groove===bars[b].groove));
      const fresh=half=>[...parts(bars.slice(b+4*half,b+4+4*half))].filter(k=>!before.has(k));
      assert(fresh(0).length,label+' drop at bar '+(b+1)+' repeats the hook');
      // The octave on the riff is saved for the second half.
      assert(fresh(1).some(k=>k.startsWith('6:') && !fresh(0).includes(k)),label+' nothing new in drop bar 5');
    }
    assert(drops,label);
  }
});

test('drop stage: every phrase that keeps its drums ends with a fill, calm presets included',()=>{
  for(const name in presets) {
    const kinds=new Set();
    for(const seed of [21,71,8123]) {
      const bars=play(dropOn(name,seed),72);
      for(let b=7;b<bars.length;b+=8) {
        if(bars[b].section==='Build' || bars[b].section==='Break') continue;
        const tail=bar=>bar.hits.filter(h=>h.bus<4 && h.at>=8).map(h=>h.sound+h.at).sort().join();
        assert.notEqual(tail(bars[b]),tail(bars[b-2]),name+' seed '+seed+' bar '+(b+1)+' ends like any other bar');
        kinds.add(tail(bars[b]));
      }
    }
    assert(kinds.size>=3,name+' has '+kinds.size+' phrase endings');
  }
});

test('drop stage: Auto DJ never mixes over a drop, and the note display still matches',()=>{
  for(const mode of ['Journey','Party','Beach','Underground']) for(const seed of [96,97,98]) {
    const config={...djPreset({seed},Object.keys(presets)[seed%4],mode),seed,stages:stages(['drop'])};
    const bars=play(config,96,{dj:{interval:72,mode}}), label=mode+' seed '+seed;
    const drops=bars.filter(b=>b.section==='Drop');
    assert(drops.length>=16,label+' has '+drops.length+' drop bars');
    assert(!drops.some(b=>b.mixing),label+' mixes over a drop');
    assert.equal(bars.findIndex(b=>b.section==='Drop'),24,label);
  }
  for(const name in presets) {
    const config=dropOn(name,23), events=[], beats=[];
    let step=0;
    const score=makeScore(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
      events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
    },()=>{},info=>beats.push(structuredClone(info)));
    for(;step<9*128;step++) score.playStep();
    for(let i=0;i<9;i++) {
      const plan=compositionBars(configuration(),beats[i*32+19]);
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,...e})=>e));
      assert.deepEqual(plan.map(b=>b.events),played,name+' phrase '+(i+1)+' / '+beats[i*32].section);
    }
    assert.deepEqual(compositionBars(config).map(b=>b.events),
      Array.from({length:8},(_,b)=>events.filter(e=>e.bar===b).map(({bar,...e})=>e)),name+' opening');
  }
});

test('drop stage: the audio opens under the drop and the build climbs to it',()=>{
  const rate=16000, bank=makeBank(rate);
  for(const name of ['Deep House','Relaxing Beach','Hard Party']) {
    const config=dropOn(name,21), sections=[];
    const engine=createHouser(rate,config,m=>{ if(m.section && m.beat===0) sections.push(m.section); },bank);
    const barFrames=Math.round(rate*240/config.bpm), L=new Float32Array(barFrames*44), R=new Float32Array(L.length);
    for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));
    const power=(from,to)=>{
      let sum=0;
      for(let i=Math.round(from*barFrames);i<Math.round(to*barFrames);i++) sum+=L[i]*L[i]+R[i]*R[i];
      return sum/(to-from);
    };
    const drop=sections.indexOf('Drop');
    assert(drop>0 && drop+8<=44,name);
    assert(power(drop,drop+8)>1.5*power(0,8),name+' opens as loud as its drop');
    const halves=bar=>Math.max(power(bar,bar+.5),power(bar+.5,bar+1));
    assert(halves(drop-1)>3*halves(drop-4),name+' build does not climb');
    assert(power(drop,drop+.25)>10*power(drop-.25,drop),name+' no gap before the downbeat');
    let peak=0;
    for(let i=0;i<L.length;i++) peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
    assert(peak<0.91,name+' peak '+peak);
  }
});
