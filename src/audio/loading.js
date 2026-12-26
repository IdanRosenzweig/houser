'use strict';

// getting the sounds ready: unpacking and polishing the singers' clips and building the instruments takes a second or more.
// it waits until music is asked for, and then runs in workers, so the page never stands still.
// a popup shows how far it has come.

// one worker's share of the work, or all of it on the page where there are no workers. job: {clips: [[id,packed text,level]]} or {rate,instruments}.
// yields after every sound, so that the page can draw in between.
function* prepare_sounds(job) {
  for(const [id,text,level] of job.clips||[]) yield {id,polished:polish_voice(unpack_voice(text),level)};

  if (job.rate) {
    const {rate}=job;
    yield {rate,kit:{waves:make_waves(),drums:make_drums(rate,true),acoustic:instrument_bank(rate)}};
  }
}

// the memory behind some sounds, to hand over without a copy.
function sound_buffers(value,found=new Set()) {
  if (ArrayBuffer.isView(value)) {
    found.add(value.buffer);

  } else if (value && typeof value==='object') {
    for(const inner of Object.values(value)) sound_buffers(inner,found);
  }

  return found;
}

function sound_worker_source() {
  return [unpack_voice,polish_voice,instrument_map,instrument_bank,make_drums,make_waves,prepare_sounds,sound_buffers].map(fn=>fn.toString()).join('\n')+`
let packed;
function instrument_pcm() { return packed; }
self.onmessage=event=>{
  packed=event.data.instruments;
  for(const sound of prepare_sounds(event.data)) postMessage(sound,[...sound_buffers(sound)]);
  postMessage({done:true});
};`;
}

// the popup is in the page from its first line, for a slow connection: it shows when the scripts take a while to arrive, and goes once they are here.
function create_loading() {
  const box=document.getElementById('loading'), page=document.querySelector('main');
  const text=document.getElementById('loading_text'), bar=document.getElementById('loading_bar');
  const clips=clip_pcm(), marks=recording_marks(), ids=Object.keys(clips);
  const voices={}, kits={};
  let preparing=null, focused=null;

  function show(on) {
    if (on) {
      focused=document.activeElement;
    }

    box.classList.remove('opening');
    box.hidden=!on;
    page.inert=on;

    // a page that was inert has lost its place.
    if (!on) {
      if (document.activeElement===document.body) {
        focused?.focus({preventScroll:true});
      }

      focused=null;
    }
  }

  function run(job,heard) {
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(new Blob([sound_worker_source()],{type:'text/javascript'}));
      const worker=new Worker(url), end=()=>{worker.terminate();URL.revokeObjectURL(url);};

      worker.onmessage=({data})=>{
        if (data.done) {
          end();
          resolve();

        } else {
          heard(data);
        }
      };

      worker.onerror=error=>{ error.preventDefault?.();end();reject(new Error(error.message||'No worker')); };
      worker.postMessage(job);
    }).catch(async error=>{
      // without workers the page does it itself, a sound at a time.
      console.warn('preparing the sounds on the page',error);

      for(const sound of prepare_sounds(job.clips?{clips:job.clips.filter(([id])=>!voices[id])}:job)) {
        heard(sound);
        await new Promise(next=>setTimeout(next));
      }
    });
  }

  function prepare_voices() {
    const hands=Math.min(3,Math.max(1,(navigator.hardwareConcurrency||2)-1));
    let count=0;

    const heard=({id,polished})=>{
      voices[id]={polished};
      bar.value=++count/ids.length;
      text.textContent='Preparing the voices, '+Math.round(100*count/ids.length)+'%';
    };

    return Promise.all(Array.from({length:hands},(_,hand)=>run({clips:ids.filter((id,i)=>i%hands===hand).map(id=>[id,clips[id],marks[id]?.[1]])},heard)));
  }

  function prepare_kit(rate) {
    return kits[rate]??=run({rate,instruments:instrument_pcm()},({kit})=>{
      (instrument_bank.cache??={})[rate]=kit.acoustic;
      kits[rate].kit=kit;
    }).then(()=>kits[rate].kit);
  }

  // the voices, once: every caller after the first gets the same ones.
  function voices_ready() {
    return preparing??=prepare_voices().then(()=>voices,error=>{ preparing=null;throw error; });
  }

  // everything the engine plays with, at the rate of the sound card. the first Play waits for it behind the popup. later ones find it ready.
  async function bank(rate) {
    const slow=setTimeout(()=>show(true),120);

    try {
      const [kit]=await Promise.all([prepare_kit(rate),voices_ready()]);
      return {...kit,recordings:voices};
    } finally {
      clearTimeout(slow);
      show(false);
    }
  }

  show(false);
  // an export and a vocal preview say that they are preparing in their own dialog, so they take their sounds without the popup.
  return {bank,voices:voices_ready,acoustic:async rate=>(await prepare_kit(rate)).acoustic};
}
