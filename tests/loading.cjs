'use strict';
// Getting ready (loading.js): the sounds are made in workers behind a popup.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), {Worker}=require('node:worker_threads');
const core=require('../tools/core.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const load=()=>Function(...Object.keys(core),read('loading.js')+'\nreturn {prepareSounds,soundBuffers,soundWorkerSource};')(...Object.values(core));

test('a worker makes the same sounds as the engine would, and hands them over',async()=>{
  const {soundWorkerSource}=load(), rate=16000, marks=core.recordingMarks();
  const pcm=core.clipPCM(), ids=['f_124-39','rafa-3','seas-8'];
  const code=`const {parentPort}=require('node:worker_threads');const self={};const postMessage=(m,t)=>parentPort.postMessage(m,t);
    parentPort.on('message',data=>self.onmessage({data}));`+soundWorkerSource();
  const worker=new Worker(code,{eval:true}), heard=[];
  const done=new Promise((resolve,reject)=>{ worker.on('error',reject);worker.on('message',m=>m.done?resolve():heard.push(m)); });
  worker.postMessage({clips:ids.map(id=>[id,pcm[id],marks[id][1]]),rate,instruments:core.instrumentPCM()});
  await done;await worker.terminate();
  for(const id of ids) assert.deepEqual(heard.find(m=>m.id===id).polished,core.polishVoice(core.unpackVoice(pcm[id]),marks[id][1]),id);
  const {recordings,...bank}=core.makeBank(rate,{},true);
  assert.deepEqual(heard.find(m=>m.kit).kit,bank);
});

test('nothing is prepared until music is asked for, and then only once',async()=>{
  const made=[], timers=[];
  const element=()=>({hidden:false,inert:true,classList:{remove(){}},textContent:'',focus(){}});
  const parts={loading:element(),loadingText:element(),loadingBar:element()}, main=element();
  const document={getElementById:id=>parts[id],querySelector:()=>main,activeElement:null,body:{}};
  class Worker {
    constructor() { made.push(this); }
    terminate() {}
    postMessage(job) {
      setImmediate(()=>{
        for(const [id] of job.clips||[]) this.onmessage({data:{id,polished:id}});
        if(job.rate) this.onmessage({data:{rate:job.rate,kit:{acoustic:job.rate}}});
        this.onmessage({data:{done:true}});
      });
    }
  }
  const env={...core,document,Worker,navigator:{hardwareConcurrency:4},Blob:class{},URL:{createObjectURL:()=>'',revokeObjectURL(){}},
    instrumentBank:Object.assign(()=>{},{cache:{}}),setTimeout:(f,ms)=>{ timers.push([f,ms]);return timers.length; },clearTimeout(){}};
  const loading=Function(...Object.keys(env),read('loading.js')+'\nreturn createLoading();')(...Object.values(env));
  assert.equal(made.length,0,'the page opens without preparing a sound');
  assert(parts.loading.hidden && !main.inert,'and can be used at once');
  const [first,second]=await Promise.all([loading.bank(48000),loading.bank(48000)]);
  assert.equal(made.length,4,'three for the voices and one for the instruments');
  assert.equal(Object.keys(first.recordings).length,Object.keys(core.clipPCM()).length);
  assert.equal(first.recordings,second.recordings);
  assert.equal(await loading.voices(),first.recordings);
  assert.equal(await loading.acoustic(48000),48000);
  assert.equal(made.length,4,'later calls find them ready');
  timers[0][0]();
  assert(!parts.loading.hidden && main.inert,'a slow start shows the popup');
  await loading.bank(48000);
  assert(parts.loading.hidden && !main.inert);
});

test('an export and a vocal preview hand the render worker every sound it cannot make',()=>{
  // The worker has no instrumentBank of its own, so a job without one fails.
  const sent=[['player.js',/current\.postMessage\(\{(.*?)\}\);/s],['voice-editor.js',/job\.postMessage\(\{(.*?)\}\);/s]];
  for(const [file,job] of sent) for(const name of ['recordings','acoustic']) assert.match(read(file).match(job)[1],new RegExp('\\b'+name+'\\b'),file);
});

test('the popup is there before any script, and the page waits behind it',()=>{
  const page=read('index.html'), player=read('player.js');
  const popup=page.indexOf('<div id="loading"'), main=page.indexOf('<main inert>');
  assert(popup>0 && popup<main && !page.slice(page.indexOf('<body>')+6,popup).trim(),'the popup comes first');
  assert(!/<div id="loading"[^>]*hidden/.test(page));
  for(const id of ['loading','loadingText','loadingBar']) assert.equal(page.split(`id="${id}"`).length,2,id);
  // Nothing in the player unpacks or builds a sound on the page.
  assert(!/unpackVoice|polishVoice|makeBank\(|makeDrums\(/.test(player.replace(/const code=.*?\n/s,'').replace(/\[recordingMap,.*?\]/gs,'')));
});
