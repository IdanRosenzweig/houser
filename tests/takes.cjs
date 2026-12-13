'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const source=require('node:fs').readFileSync(require.resolve('../takes.js'),'utf8');
const load=Function('OfflineAudioContext',source+'\nreturn {prepareTake,takeLibrary}');
const {prepareTake}=load();
const buffer=(rate,...channels)=>({
  sampleRate:rate, numberOfChannels:channels.length, getChannelData:i=>channels[i],
  duration:channels[0].length/rate
});
function phrase(rate) {
  const data=new Float32Array(Math.round(rate*1.6));
  for(let i=0;i<data.length;i++) {
    const t=i/rate;
    const body=t>=.38&&t<.63 || t>=.71&&t<.83 || t>=1.04&&t<1.28;
    const consonant=t>=.32&&t<.38;
    data[i]=.04+.00008*Math.sin(237*i)+(body?.16*Math.sin(2*Math.PI*t*230):consonant?.007*Math.sin(i*1.4):0);
  }
  return data;
}

test('trim keeps consonants, rests and the final syllable at each render rate',()=>{
  for(const rate of [16000,44100,48000,96000]) {
    const raw=phrase(rate),copy=raw.slice();
    const {left,right,cut,duration}=prepareTake(buffer(rate,raw));
    assert.deepEqual(copy,raw);
    assert.equal(right,null);
    assert.equal(duration,left.length/rate);
    assert(duration>.98 && duration<1.06);
    assert(Math.abs(left[0])+Math.abs(left.at(-1))===0);
    assert(left.slice(0,Math.round(.07*rate)).some(x=>Math.abs(x)>.003));
    assert(left.slice(Math.round(.59*rate),Math.round(.68*rate)).every(x=>Math.abs(x)<.002));
    assert(cut/rate>.69 && cut/rate<.76);
    assert(left.slice(cut,cut+Math.round(.045*rate)).some(x=>Math.abs(x)>.1));
  }
});

test('linked peak control preserves a stereo image with a loud transient',()=>{
  const rate=48000, raw=phrase(rate);
  raw[24000]=1;
  const {left,right}=prepareTake(buffer(rate,raw,raw.map(x=>-.5*x)));
  assert(left.every(x=>Math.abs(x)<.931));
  assert(left.some(x=>Math.abs(x)>.9));
  assert(right.every((x,i)=>Math.abs(2*x+left[i])<.00001));
  const quiet=prepareTake(buffer(rate,raw.map(x=>x*.1)));
  assert(quiet.left.every((x,i)=>Math.abs(x-left[i])<.00001));
});

test('high-pass removes mic rumble beneath a sustained pitch',()=>{
  const rate=48000;
  const tone=(hz,i)=>Math.sin(2*Math.PI*i*hz/rate);
  const raw=Float32Array.from({length:rate},(_,i)=>.1*(tone(10,i)+tone(200,i)));
  const {left}=prepareTake(buffer(rate,raw));
  function magnitude(hz) {
    let sin=0,cos=0;
    for(let i=rate*.2;i<rate*.8;i++) {
      sin+=left[i]*tone(hz,i);
      cos+=left[i]*Math.cos(2*Math.PI*i*hz/rate);
    }
    return Math.hypot(sin,cos);
  }
  assert(magnitude(10)<.032*magnitude(200));
});

test('reject empty, corrupt, multichannel and over-length takes',()=>{
  const rate=16000, raw=phrase(rate);
  for(const invalid of [new Float32Array(rate),new Float32Array(rate).fill(.1),
    new Float32Array(123),new Float32Array(10*rate+1),raw.with(500,NaN),
    Float32Array.from({length:rate*3.1},(_,i)=>Math.sin(i*.08))]) {
    assert.throws(()=>prepareTake(buffer(rate,invalid)));
  }
  assert.throws(()=>prepareTake(buffer(rate,raw,raw,raw)));
  const exact=Float32Array.from({length:rate*3},(_,i)=>Math.sin(i*.12));
  assert.equal(prepareTake(buffer(rate,exact)).duration,3);
});

test('a recorded blob is decoded once per rate and failed loads preserve it',async()=>{
  const rates=[];
  class Offline {
    constructor(_,__,rate) {this.rate=rate;}
    async decodeAudioData(bytes) {
      assert.deepEqual([...new Uint8Array(bytes)],[1,2,3]);
      structuredClone(bytes,{transfer:[bytes]});
      rates.push(this.rate);
      return buffer(this.rate,phrase(this.rate));
    }
  }
  const library=load(Offline).takeLibrary(), input=new Blob([Uint8Array.of(1,2,3)]);
  assert.equal(await library.bank(48000),null);
  const take=await library.load(input,48000);
  assert.equal(await library.bank(48000),take);
  await assert.rejects(library.load(new Blob(['invalid']),48000));
  assert.equal(await library.bank(48000),take);
  const [first,second]=await Promise.all([library.bank(44100),library.bank(44100)]);
  assert.equal(first,second);
  assert.deepEqual(rates,[48000,44100]);
  const stale=library.load(input,48000);
  library.remove();
  await assert.rejects(stale,/selection changed/);
  assert.equal(await library.bank(48000),null);
});
