'use strict';
const assert=require('node:assert/strict');
const {makeBank,createHouser,configuration,prepareShot,renderLoop}=require('../tools/core.cjs');
const rate=48000,bank=makeBank(rate);
const mono=new Float32Array(rate/8);
for(let i=2400;i<mono.length;i++) mono[i]=0.25*Math.sin((i-2400)/17);
const silence=new Float32Array(mono.length);
const buffer=(...data)=>({
  getChannelData:i=>data[i],numberOfChannels:data.length,sampleRate:rate,duration:data[0].length/rate
});
const clap=prepareShot(buffer(mono,silence));
const kick=prepareShot(buffer(mono,silence),true);
assert.equal(kick.right,null,'Kicks stay in the center');
assert.deepEqual(kick.left,clap.left);
assert(Math.abs(Math.max(...clap.left)-0.95)<0.001);
assert(Math.abs(clap.left[0])+Math.abs(clap.left.at(-1))===0);
assert(Math.abs(clap.left.length-3612)<3,'Leading silence was trimmed');
assert(clap.right.every(v=>v===0));
assert.throws(()=>prepareShot(buffer(silence)));
assert.throws(()=>prepareShot(buffer(mono,mono,mono)));
assert.throws(()=>prepareShot(buffer(new Float32Array(rate*5))));
const corrupt=mono.slice();
corrupt[101]=NaN;
assert.throws(()=>prepareShot(buffer(corrupt)));
const config={...configuration(),seed:17,bpm:120,echo:0,space:0,width:50};
const audio=createHouser(rate,config,()=>{},{...bank,samples:{Clap:clap}});
audio.control({mask:2});
const pair=n=>[new Float32Array(n),new Float32Array(n)];
const [left,right]=pair(rate*1.1);
audio.render(left,right);
assert(Math.max(...left)>0.1 && right.every(v=>v===0),'Stereo replacement reaches only left channel');
audio.control({sample:{id:'Clap',shot:null}});
const [nextL,nextR]=pair(rate);
audio.render(nextL,nextR);
assert(Math.max(...nextL)>0.1 && Math.max(...nextR)>0.1,'Restoring the stock kit works live');
(async()=>{
  const params={config,rate,mask:2,filter:0,bars:1,samples:{Clap:clap}};
  const data=Buffer.from(await renderLoop(params).arrayBuffer());
  let peak=0;
  for(let i=44;i<data.length;i+=6) {
    assert.equal(data.readIntLE(i+3,3),0);
    peak=Math.max(peak,Math.abs(data.readIntLE(i,3)));
  }
  assert(peak>800000);
  console.log('Drum sample trimming, gain, stereo, mono kicks, bad files, live reset and loop WAV passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
