'use strict';

// Getting the sounds ready: unpacking and polishing the singers' clips and
// building the instruments takes a second or more. It waits until music is
// asked for, and then runs in workers, so the page never stands still. A popup
// shows how far it has come.

// One worker's share of the work, or all of it on the page where there are no
// workers. job: {clips: [[id,packed text,level]]} or {rate,instruments}.
// Yields after every sound, so that the page can draw in between.
function* prepareSounds(job) {
  for(const [id,text,level] of job.clips||[]) yield {id,polished:polishVoice(unpackVoice(text),level)};
  if(job.rate) {
    const {rate}=job;
    yield {rate,kit:{waves:makeWaves(),drums:makeDrums(rate,true),acoustic:instrumentBank(rate)}};
  }
}
// The memory behind some sounds, to hand over without a copy.
function soundBuffers(value,found=new Set()) {
  if(ArrayBuffer.isView(value)) found.add(value.buffer);
  else if(value && typeof value==='object') for(const inner of Object.values(value)) soundBuffers(inner,found);
  return found;
}
function soundWorkerSource() {
  return [unpackVoice,polishVoice,instrumentMap,instrumentBank,makeDrums,makeWaves,prepareSounds,soundBuffers].map(fn=>fn.toString()).join('\n')+`
let packed;
function instrumentPCM() { return packed; }
self.onmessage=event=>{
  packed=event.data.instruments;
  for(const sound of prepareSounds(event.data)) postMessage(sound,[...soundBuffers(sound)]);
  postMessage({done:true});
};`;
}

// The popup is in the page from its first line, for a slow connection: it shows
// when the scripts take a while to arrive, and goes once they are here.
function createLoading() {
  const box=document.getElementById('loading'), page=document.querySelector('main');
  const text=document.getElementById('loadingText'), bar=document.getElementById('loadingBar');
  const clips=clipPCM(), marks=recordingMarks(), ids=Object.keys(clips);
  const voices={}, kits={};
  let preparing=null, focused=null;
  function show(on) {
    if(on) focused=document.activeElement;
    box.classList.remove('opening');
    box.hidden=!on;page.inert=on;
    // A page that was inert has lost its place.
    if(!on) { if(document.activeElement===document.body) focused?.focus({preventScroll:true});focused=null; }
  }
  function run(job,heard) {
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(new Blob([soundWorkerSource()],{type:'text/javascript'}));
      const worker=new Worker(url), end=()=>{worker.terminate();URL.revokeObjectURL(url);};
      worker.onmessage=({data})=>{
        if(data.done) { end();resolve(); }
        else heard(data);
      };
      worker.onerror=error=>{ error.preventDefault?.();end();reject(new Error(error.message||'No worker')); };
      worker.postMessage(job);
    }).catch(async error=>{
      // Without workers the page does it itself, a sound at a time.
      console.warn('Preparing the sounds on the page',error);
      for(const sound of prepareSounds(job.clips?{clips:job.clips.filter(([id])=>!voices[id])}:job)) {
        heard(sound);
        await new Promise(next=>setTimeout(next));
      }
    });
  }
  function prepareVoices() {
    const hands=Math.min(3,Math.max(1,(navigator.hardwareConcurrency||2)-1));
    let count=0;
    const heard=({id,polished})=>{
      voices[id]={polished};
      bar.value=++count/ids.length;
      text.textContent='Preparing the voices, '+Math.round(100*count/ids.length)+'%';
    };
    return Promise.all(Array.from({length:hands},(_,hand)=>
      run({clips:ids.filter((id,i)=>i%hands===hand).map(id=>[id,clips[id],marks[id]?.[1]])},heard)));
  }
  function prepareKit(rate) {
    return kits[rate]??=run({rate,instruments:instrumentPCM()},({kit})=>{
      (instrumentBank.cache??={})[rate]=kit.acoustic;
      kits[rate].kit=kit;
    }).then(()=>kits[rate].kit);
  }
  // The voices, once: every caller after the first gets the same ones.
  function voicesReady() {
    return preparing??=prepareVoices().then(()=>voices,error=>{ preparing=null;throw error; });
  }
  // Everything the engine plays with, at the rate of the sound card. The first
  // Play waits for it behind the popup. Later ones find it ready.
  async function bank(rate) {
    const slow=setTimeout(()=>show(true),120);
    try {
      const [kit]=await Promise.all([prepareKit(rate),voicesReady()]);
      return {...kit,recordings:voices};
    } finally {
      clearTimeout(slow);
      show(false);
    }
  }
  show(false);
  // An export and a vocal preview say that they are preparing in their own
  // dialog, so they take their sounds without the popup.
  return {bank,voices:voicesReady,acoustic:async rate=>(await prepareKit(rate)).acoustic};
}
