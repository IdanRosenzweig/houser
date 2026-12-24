'use strict';
// The "acoustic" stage: a recorded piano, congas, shaker, tambourine and
// claves in place of the synthetic ones, at the same loudness.
const test=require('node:test'), assert=require('node:assert/strict');
const {presets,configuration,stages,stageNames,vocalKey,makeBank,makeVoices,createHouser,instrumentMap,instrumentBank,renderFile,studioBank}=require('../tools/core.cjs');
const {kWeight}=require('../tools/meter.cjs');
const rate=48000, bank=makeBank(rate,{},true), step=rate*60/125/4;
const strokes=['LowConga','HighConga','Shaker','Tambourine','Clave'];

// Play notes through a fresh set of voices: [name, bus, note, at].
function play(on,notes,seconds=.6,accent=.85,gate=2.5) {
  const voices=makeVoices(rate,bank,true,on), out=new Float32Array(Math.round(seconds*rate));
  for(let i=0;i<out.length;i++) {
    for(const [name,bus,note,at=0] of notes) if(i===Math.round(at*rate)) voices.hit(name,bus,.15,0,note,gate,0,bus<4?1:accent,false,step);
    voices.run(.5);
    for(let b=0;b<8;b++) out[i]+=voices.busL[b];
  }
  return out;
}
const loud=(x,seconds)=>{ const y=kWeight(x), n=Math.round(seconds*rate); let sum=0; for(let i=0;i<n;i++) sum+=y[i]*y[i]; return 10*Math.log10(sum/n); };
const same=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);

test('the bank holds a piano in whole tones and takes for every stroke',()=>{
  const map=instrumentMap(), {piano,drums}=instrumentBank(rate);
  assert.deepEqual(piano.map(key=>key.note),Array.from({length:20},(_,i)=>50+2*i));
  assert.deepEqual(Object.keys(drums).sort(),strokes.flatMap(name=>name==='Clave'?[name]:[name,name+'~1',name+'~2',name+'~3']).sort());
  assert.equal(Object.keys(map).length,piano.length+Object.keys(drums).length);
  for(const x of [...piano.map(key=>key.data),...Object.values(drums)]) {
    assert(x.length>.05*rate && x.every(Number.isFinite));
    // It starts from rest and ends at rest.
    assert(Math.abs(x[0])<.01 && Math.abs(x.at(-1))<.01);
  }
  assert.equal(instrumentBank(rate).piano,piano,'unpacked twice');
});

test('every piano note is in tune and as loud as the patch it replaces',()=>{
  for(let note=50;note<=88;note+=1) {
    // Struck twice, so both recordings that can play it are heard.
    const x=play(true,[['Piano',5,note,0],['Piano',5,note,.6]],1.2), old=loud(play(false,[['Piano',5,note]]),.3);
    const long=play(true,[['Piano',5,note,0],['Piano',5,note,1]],2,.85,8);
    for(const [k,from] of [0,.6].entries()) {
      const part=x.slice(Math.round(from*rate),Math.round((from+.6)*rate)), held=long.subarray(k*rate,(k+1)*rate);
      assert(Math.abs(loud(part,.3)-old)<2,'note '+note+' differs by '+(loud(part,.3)-old).toFixed(1)+' dB');
      const n=36000, at=1200, hz=440*2**((note-69)/12);
      const energy=cents=>{ let c=0,s=0; const w=2*Math.PI*hz*2**(cents/1200)/rate; for(let i=0;i<n;i++) { const v=held[at+i]*(.5-.5*Math.cos(2*Math.PI*i/n)); c+=v*Math.cos(w*i); s+=v*Math.sin(w*i); } return c*c+s*s; };
      let best=0, most=0;
      for(let cents=-60;cents<=60;cents+=4) { const e=energy(cents); if(e>most) { most=e; best=cents; } }
      assert(Math.abs(best)<=12,'note '+note+' is '+best+' cents off');
    }
  }
});

test('a repeated note or stroke is never the same recording twice in a row',()=>{
  for(const [name,bus,note] of [['Piano',5,60],['Piano',6,63],['HighConga',3,1],['Tambourine',1,0],['Shaker',2,1]]) {
    const x=play(true,[0,.5,1].map(at=>[name,bus,note,at]),1.5), part=k=>x.slice(k*rate/2,k*rate/2+4000);
    assert(!same(part(0),part(1)) && !same(part(1),part(2)),name);
  }
});

test('a soft piano note is darker than a hard one',()=>{
  const bright=accent=>{ const x=play(true,[['Piano',5,64]],.4,accent); let low=0,high=0,p=0; for(const v of x) { p+=.23*(v-p); low+=p*p; high+=(v-p)**2; } return high/low; };
  assert(bright(1)>1.3*bright(.4));
});

test('only the recorded instruments change, and with the stage off none do',()=>{
  const bare={...bank,acoustic:undefined}, hit=(b,on,name,bus,note)=>{
    const voices=makeVoices(rate,b,true,on), out=[];
    voices.hit(name,bus,.15,0,note,2.5,0,.85,false,step);
    for(let i=0;i<4000;i++) { voices.run(.5); out.push(voices.busL[bus]); }
    return out;
  };
  for(const [name,bus,note] of [['Piano',5,60],['LowConga',3,1],['Shaker',2,1],['Clave',3,0],['Organ',5,60],['Organ',4,36],['Tines',5,60],['ClassicClap',1,1],['Closed',2,1],['Rim',3,0],['Cowbell',3,0]]) {
    const synthetic=hit(bare,false,name,bus,note);
    assert(same(hit(bank,false,name,bus,note),synthetic),name+' changed with the stage off');
    assert(same(hit(bare,true,name,bus,note),synthetic),name+' needs a bank it does not have');
    assert.equal(same(hit(bank,true,name,bus,note),synthetic),!(name==='Piano'||strokes.includes(name)),name);
  }
});

test('the busiest piano styles never run out of voices, live or in an export',async ()=>{
  const slow=16000, small=makeBank(slow,{},true);
  for(const name of ['Piano House','Party']) for(const seed of [5,21,71]) {
    const config=vocalKey({...configuration(name),seed,stages:stages(stageNames)}), engine=createHouser(slow,config,()=>{},small);
    const L=new Float32Array(4096), R=new Float32Array(4096);
    for(let left=56*slow*240/config.bpm;left>0;left-=4096) engine.render(L,R);
    assert.equal(engine.stats().dropped,0,name+' '+seed);
  }
  const config={...configuration('Piano House'),seed:21,vocal:'Off',stages:stages(stageNames)}, file={rate:slow,bars:4,config,recordings:{}};
  const bytes=async more=>Buffer.from(await renderFile({...file,...more}).arrayBuffer());
  const real=await bytes({acoustic:instrumentBank(slow)}), synthetic=await bytes({config:{...config,stages:stages(stageNames.filter(name=>name!=='acoustic'))}});
  assert(!real.equals(synthetic),'the export plays the synthetic piano');
});
