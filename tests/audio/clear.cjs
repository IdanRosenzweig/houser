'use strict';

// the "clear" stage: chords, lead and pad give up some of 200 to 500 Hz and the bass gains body, in the styles whose keys pile up there.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {clearing,presets,configuration,stages,stage_names,vocal_key,create_houser,make_bank}=require('#core');
const rate=24000, bank=make_bank(rate), without=stage_names.filter(name=>name!=='clear');

function render(name,on,{bars=10,mask,block=128,control}={}) {
  const config=vocal_key({...configuration(name),seed:21,stages:stages(on)}), n=Math.round(bars*rate*240/config.bpm);
  const engine=create_houser(rate,config,()=>{},bank), L=new Float32Array(n), R=new Float32Array(n);

  if (mask) {
    engine.control({mask});
  }

  for(let at=0;at<n;) {
    const to=Math.min(n,at+block);
    engine.render(L.subarray(at,to),R.subarray(at,to));

    if (control && at<n/2 && to>=n/2) {
      engine.control(control);
    }

    at=to;
  }

  return {L,R};
}

// the level at one frequency, by a Goertzel filter over blocks of a tenth of a second.
function level(x,hz) {
  const size=2400, w=2*Math.PI*hz/rate, c=2*Math.cos(w);
  let sum=0;

  for(let at=0;at+size<=x.length;at+=size) {
    let a=0, b=0;
    for(let i=0;i<size;i++) { const y=x[at+i]*(.5-.5*Math.cos(2*Math.PI*i/size))+c*a-b; b=a; a=y; }
    sum+=a*a+b*b-c*a*b;
  }

  return sum;
}

const range=(x,list)=>list.reduce((sum,hz)=>sum+level(x,hz),0);
const box=Array.from({length:21},(_,i)=>240+i*8), body=Array.from({length:11},(_,i)=>90+i*3), high=Array.from({length:12},(_,i)=>2500+i*90);
const db=(a,b)=>10*Math.log10(a/b);

test('the keys lose their boxy range and nothing else, and the bass gains body',()=>{
  for(const [name,[cut,lift]] of Object.entries(clearing)) {
    assert(Object.hasOwn(presets,name) && cut<0 && cut>=-5 && lift>0 && lift<=3.5,name);
    const keys=0b11100000, now=render(name,stage_names,{mask:keys,bars:18}).L, old=render(name,without,{mask:keys,bars:18}).L;
    const lost=db(range(now,box),range(old,box));
    assert(lost<.5*cut && lost>1.4*cut,name+' box '+lost.toFixed(2));
    assert(Math.abs(db(range(now,high),range(old,high)))<.6,name+' high '+db(range(now,high),range(old,high)).toFixed(2));
    const low=render(name,stage_names,{mask:16,bars:18}).L, was=render(name,without,{mask:16,bars:18}).L, gained=db(range(low,body),range(was,body));
    assert(gained>.4*lift && gained<1.3*lift,name+' body '+gained.toFixed(2));
  }
});

test('a style that was clear already sounds exactly as before',()=>{
  for(const name of Object.keys(presets)) {
    if (!clearing[name]) {
      const now=render(name,stage_names,{bars:4}), old=render(name,without,{bars:4});
      assert.deepEqual(now.L,old.L,name);
      assert.deepEqual(now.R,old.R,name);
    }
  }
});

test('the filters do not depend on the block size and stay finite through a change of style',()=>{
  const config=vocal_key({...configuration('Bass House'),seed:5,stages:stages(stage_names)}), control={change:{config,id:2,restart:true}};
  const a=render('Pop House',stage_names,{bars:6,control:null}), b=render('Pop House',stage_names,{bars:6,block:333});
  assert.deepEqual(a.L,b.L);
  const moved=render('Pop House',stage_names,{bars:8,control}).L;
  let peak=0;
  for(const x of moved) { assert(Number.isFinite(x)); peak=Math.max(peak,Math.abs(x)); }
  assert(peak>.1 && peak<1);
});
