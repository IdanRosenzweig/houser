'use strict';

// guard for changes that must not alter the sound, such as engine refactors.
// renders a fixed set of cases and compares a hash of every output sample with tools/measure/fingerprint.json.
// the cases marked "full engine" are what the app plays.
// the rest are the sound before the music upgrade, with every part of it off, which the engine must still reproduce exactly.
//
//   node tools/measure/fingerprint.cjs           compare, exit 1 on any difference
//   node tools/measure/fingerprint.cjs --write   record the current output as the reference
//
// hashes cover exact floating-point output, so they belong to one Node release.
// a mismatch after a Node upgrade alone is not a regression: check out the last accepted revision, run --write there, and compare again.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {presets,configuration,stages,stage_names,make_bank,create_houser}=require('#core');
const file=path.join(__dirname,'fingerprint.json');

function run({name,seed,bars,rate=48000,block=128,control,full}) {
  const config={...configuration(name),seed};

  if (full) {
    config.stages=stages(stage_names);
  }

  const frames=Math.round(bars*rate*240/config.bpm);
  const engine=create_houser(rate,config,()=>{},make_bank(rate));

  if (control) {
    engine.control(control);
  }

  const L=new Float32Array(block),R=L.slice(),hash=crypto.createHash('sha256');

  for(let at=0;at<frames;at+=block) {
    const n=Math.min(block,frames-at),l=L.subarray(0,n),r=R.subarray(0,n);
    engine.render(l,r);
    hash.update(Buffer.from(l.buffer,l.byteOffset,n*4));
    hash.update(Buffer.from(r.buffer,r.byteOffset,n*4));
  }

  const {dropped,peak_voices}=engine.stats();
  return hash.digest('hex').slice(0,24)+' voices '+peak_voices+' dropped '+dropped;
}

const cases={};

for(const name of Object.keys(presets)) {
  for(const seed of [21,8123]) {
    cases[name+' / seed '+seed+' / 40 bars']={name,seed,bars:40};
  }
}

Object.assign(cases,{
  'Deep House / seed 71 / uneven blocks':{name:'Deep House',seed:71,bars:24,block:1009},
  'Piano House / seed 71 / 44.1 kHz':{name:'Piano House',seed:71,bars:24,rate:44100},
  'Tech House / seed 5 / filter and solo':{name:'Tech House',seed:5,bars:24,control:{filter:-38,mask:0b101110111}},
  'Deep House / seed 25 / Auto DJ':{name:'Deep House',seed:25,bars:96,control:{dj:{interval:90,mode:'All-Nighter'}}},
  'Pop House / seed 9 / Auto DJ Party':{name:'Pop House',seed:9,bars:96,control:{dj:{interval:90,mode:'Party'}}}
});

for(const name of Object.keys(presets)) cases[name+' / seed 21 / 64 bars / full engine']={name,seed:21,bars:64,full:true};

Object.assign(cases,{
  'Garage / seed 71 / uneven blocks / full engine':{name:'Garage',seed:71,bars:24,block:1009,full:true},
  'Deep House / seed 25 / Auto DJ / full engine':{name:'Deep House',seed:25,bars:112,control:{dj:{interval:90,mode:'All-Nighter'}},full:true}
});

const write=process.argv.includes('--write');
// four processes share the cases, because one takes over a minute and a half.
const hands=4, labels=Object.keys(cases), hand=process.argv.indexOf('--hand');

if (hand>0) {
  const mine=labels.filter((label,i)=>i%hands===Number(process.argv[hand+1]));
  process.stdout.write(JSON.stringify(Object.fromEntries(mine.map(label=>[label,run(cases[label])]))));
  return;
}

(async()=>{
  const parts=await Promise.all(Array.from({length:hands},(_,i)=>new Promise((resolve,reject)=>require('node:child_process').execFile(process.execPath,[__filename,'--hand',String(i)],{maxBuffer:1e7},(error,out)=>error?reject(error):resolve(JSON.parse(out))))));
  const all=Object.assign({},...parts), got=Object.fromEntries(labels.map(label=>[label,all[label]]));

  if (write) {
    fs.writeFileSync(file,JSON.stringify({node:process.version,cases:got},null,1)+'\n');
    console.log('recorded '+Object.keys(got).length+' cases with Node '+process.version);

  } else {
    const want=JSON.parse(fs.readFileSync(file,'utf8'));
    const changed=Object.keys(got).filter(label=>got[label]!==want.cases[label]);

    if (want.node!==process.version) {
      console.log('reference was recorded with Node '+want.node+', this is '+process.version);
    }

    for(const label of changed) console.log('CHANGED  '+label+'\n  was '+want.cases[label]+'\n  now '+got[label]);
    console.log(changed.length?changed.length+' of '+Object.keys(got).length+' cases changed':'All '+Object.keys(got).length+' cases identical');
    process.exitCode=changed.length?1:0;
  }
})();
