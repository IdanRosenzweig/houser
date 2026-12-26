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

test('the popup is there before any script, and the page waits behind it',()=>{
  const page=read('index.html'), player=read('player.js');
  const popup=page.indexOf('<div id="loading"'), main=page.indexOf('<main inert>');
  assert(popup>0 && popup<main && !page.slice(page.indexOf('<body>')+6,popup).trim(),'the popup comes first');
  assert(!/<div id="loading"[^>]*hidden/.test(page));
  for(const id of ['loading','loadingText','loadingBar']) assert.equal(page.split(`id="${id}"`).length,2,id);
  // Nothing in the player unpacks or builds a sound on the page.
  assert(!/unpackVoice|polishVoice|makeBank\(|makeDrums\(/.test(player.replace(/const code=.*?\n/s,'').replace(/\[recordingMap,.*?\]/gs,'')));
});
