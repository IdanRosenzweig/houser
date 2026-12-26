'use strict';

const fs=require('node:fs');
const {configuration,presets,make_bank,create_houser,make_wave}=require('#core');
const [name='Deep House',seed='21',bars='16',output='example.wav']=process.argv.slice(2);

if (!Object.hasOwn(presets,name)||!Number.isInteger(+bars)||+bars<1||+bars>128||!Number.isInteger(+seed)||+seed<0||+seed>4294967295) {
  throw new Error('Use a preset name, unsigned 32-bit seed, 1–128 bars and destination filename.');
}

const config={...configuration(name),seed:+seed},rate=48000;
const length=Math.round(+bars*rate*240/config.bpm);
const L=new Float32Array(8192),R=L.slice(),parts=[];

const engine=create_houser(rate,config,packet=>{
  if (packet.pcm) {
    parts.push(packet.pcm);
  }
},make_bank(rate));

engine.control({record:true});

for(let start=0;start<length;start+=L.length) {
  const n=Math.min(L.length,length-start);
  engine.render(L.subarray(0,n),R.subarray(0,n));
}

engine.control({record:false});
const fade=Math.min(length,Math.round(0.012*rate));
let frame=length;

for(let k=parts.length-1;k>=0 && frame>length-fade;k--) {
  const buf=Buffer.from(parts[k].buffer,parts[k].byteOffset,parts[k].byteLength);
  frame-=buf.length/6;

  for(let i=Math.max(0,length-fade-frame);i<buf.length/6;i++) {
    for(const c of [0,3]) {
      const p=6*i+c;
      buf.writeIntLE(Math.round(buf.readIntLE(p,3)*(length-frame-i-1)/fade),p,3);
    }
  }
}

make_wave(parts,length*6,rate).arrayBuffer().then(data=>{
  fs.writeFileSync(output,Buffer.from(data),{flag:'wx'});
  console.log(name,seed,bars+' bars',output,engine.stats());
}).catch(error=>{console.error(error);process.exitCode=1;});

