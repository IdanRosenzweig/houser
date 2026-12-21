'use strict';
const assert=require('node:assert/strict');
const {presets,configuration,makeScore,makeBank,createHouser,makeWave,processorSource}=require('../tools/core.cjs');
const config=name=>({...configuration(name),seed:21});
const stereo=n=>[new Float32Array(n),new Float32Array(n)];
const sink=()=>{};
function worklet(rate,bank,settings,callback) {
  let Processor;
  class AudioWorkletProcessor { port={postMessage:callback}; }
  Function('sampleRate','registerProcessor','AudioWorkletProcessor','currentTime',processorSource())(
    rate,(_,ctor)=>{Processor=ctor;},AudioWorkletProcessor,0);
  const node=new Processor({processorOptions:{config:settings,bank}});
  return {control:data=>node.port.onmessage({data}),render:(L,R)=>node.process([],[[L,R]])};
}
function audioChecks() {
  for(const rate of [16000,44100,48000,96000]) {
    const bank=makeBank(rate);
    const a=createHouser(rate,config('Deep House'),sink,bank);
    const b=worklet(rate,bank,config('Deep House'),sink);
    let maxPeak=0;
    for(const [index,name] of Object.keys(presets).entries()) {
      const change={change:{config:config(name),restart:true,id:index+1}};
      for(const engine of [a,b]) {engine.control(structuredClone(change));engine.control({hardNext:true});}
      let sum=0,width=0;
      const reference=stereo(2048),actual=stereo(2048);
      for(let n=0;n<rate*2.5;n+=2048) {
        a.render(...reference);
        for(let i=0;i<2048;i+=128) b.render(...actual.map(ch=>ch.subarray(i,i+128)));
        assert.deepEqual(reference,actual,name+' changed with buffer size');
        for(let i=0;i<2048;i++) {
          const left=actual[0][i],right=actual[1][i];
          sum+=left*left+right*right;
          width+=(left-right)**2;
          maxPeak=Math.max(maxPeak,Math.abs(left),Math.abs(right));
        }
      }
      assert(sum>0 && width>0 && maxPeak<0.91,name+' nonfinite, silent, mono or clipped');
      assert.equal(a.stats().dropped,0);
    }
    console.log(rate+' Hz, 12 presets, maximum peak '+maxPeak.toFixed(4)+', no voice drops');
  }
}
function arrangement() {
  for(const name of Object.keys(presets)) {
    const beats=[];
    const score=makeScore(config(name),(sound,bus,amplitude,pan,note)=>{
      assert(sound && amplitude>0);
      if(bus===8) assert.equal(note,0,name+' recorded vocal should use a sample cue');
      else if(bus>=4) assert(note>=24 && note<=100,name+' pitch '+note);
    },sink,info=>beats.push(info));
    function tick(n) {for(let i=0;i<n;i++) score.playStep();return beats.at(-1);}
    const first=tick(1);
    score.control({hold:true});
    assert.equal(tick(256).groove,first.groove);
    score.control({move:true});
    assert.equal(tick(128).groove,first.groove+1);
    score.control({jump:'Break'});
    assert.equal(tick(16).section,'Break');
    assert.equal(tick(64).section,'Build');
    assert.equal(tick(64).section,'Drop');
    score.control({hardNext:true});
    const third=tick(1);
    score.control({fill:true});
    assert.equal(tick(4).fill,true);
    assert(third.canBack);
    score.control({back:true,id:1});
    const restored=tick(1);
    assert.equal(restored.restored.mode,name);
    assert.equal(restored.bar,1);
    const end=tick(128*36);
    assert(end.groove>third.groove+2);
  }
  console.log('History, arrangement, held grooves, fills and drop returns passed');
}
async function recording() {
  const rate=48000,parts=[],expected=[];
  const node=worklet(rate,makeBank(rate),config('Piano House'),packet=>{
    if(packet.pcm) parts.push(packet.pcm);
  });
  const [L,R]=stereo(128);
  node.control({record:true});
  for(let i=0;i<399;i++) {
    if(i===185) node.control({hardNext:true});
    node.render(L,R);
    for(let j=0;j<L.length;j++) expected.push(L[j],R[j]);
  }
  node.control({record:false});
  assert.equal(parts.length,4);
  const data=Buffer.from(await makeWave(parts,expected.length*3,rate).arrayBuffer());
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.readUInt32LE(24),rate);
  assert.equal(data.readUInt16LE(22),2);
  assert.equal(data.readUInt16LE(34),24);
  assert.equal(data.readUInt32LE(40),data.length-44);
  expected.forEach((x,i)=>assert(Math.abs(data.readIntLE(44+i*3,3)/8388608-x)<=1/16777216));
  console.log('24-bit WAV, every captured sample verified');
}
function isolatedParts() {
  const bank=makeBank(48000);
  for(const mask of [0,64]) {
    const engine=createHouser(48000,config('Tech House'),sink,bank);
    engine.control({mask,filter:37});
    const pair=stereo(48000);
    engine.render(...pair);
    // Tech has no lead until bar three. Even its first transients must be quiet.
    for(const side of pair) assert(side.every(x=>x===0),'Unselected part in export');
    engine.control({mask:255});
    engine.render(...pair);
    assert(pair[0].some(x=>Math.abs(x)>0.001),'Master failed to unmute');
  }
  console.log('No kick leakage at start of isolated or muted exports');
}
function musicalChecks() {
  const openings=new Set();
  for(let seed=0;seed<32;seed++) {
    const roots=[];
    const score=makeScore({...config('Deep House'),seed},sink,sink,event=>{
      if(event.beat===0) roots.push(event.root);
    });
    for(let step=0;step<128;step++) score.playStep();
    openings.add(roots.join(','));
  }
  assert(openings.size>=4,'Adjacent seeds all chose the same harmony');
  const bass=[];
  let bar=0;
  const garage=makeScore(config('Garage'),(name,bus,level,pan,note)=>{
    if(bus===4 && bar===2) bass.push(note);
  },sink,info=>{bar=info.bar;});
  for(let step=0;step<32;step++) garage.playStep();
  assert.equal(bass[1]-bass[0],12);
  assert.equal(bass[2],bass[0]);
  const engine=createHouser(48000,{...config('Afro House'),width:0},sink,makeBank(48000));
  const pair=stereo(48000*3);
  engine.render(...pair);
  assert.deepEqual(pair[0],pair[1],'Width at zero must be mono');
  console.log('Seed diversity, Garage octave reply and mono playback passed');
}
musicalChecks();
isolatedParts();
arrangement();
audioChecks();
recording().catch(error=>{console.error(error);process.exitCode=1;});

