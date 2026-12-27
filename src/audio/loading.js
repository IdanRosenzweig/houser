'use strict';

// getting the sounds ready: fetching the packed voices and instruments, unpacking and polishing them.
// it waits until music is asked for, and runs in workers, so the page never stands still.
// the music starts as soon as the voices of its first song are here. the others come while it plays.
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

// a voice that did not arrive while the music plays is asked for again after this long, then after twice that and so on, up to the longest.
const retry_ms=8000, longest_retry_ms=60000;
// how long a song waits for its own voice when another could sing instead: before the music starts, and while it plays on and nobody is kept waiting.
const start_patience_ms=8000, live_patience_ms=30000;
const missing_sounds='The sounds could not be downloaded. Check the connection and try again.';

// the popup is in the page from its first line, for a slow connection: it shows when the scripts take a while to arrive, and goes once they are here.
function create_loading() {
  const box=document.getElementById('loading'), page=document.querySelector('main');
  const text=document.getElementById('loading_text'), bar=document.getElementById('loading_bar');
  const marks=recording_marks(), voices={}, kits={}, underway={};
  const groups={};
  for(const id of Object.keys(recording_map())) (groups[clip_group(id)]??=[]).push(id);
  const fetches={}, waiting=[], hands=Math.min(3,Math.max(1,(navigator.hardwareConcurrency||2)-1));
  let busy=0, focused=null;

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

  // a file of src/clips. a script tag, because a page opened as a file may not read other files in any other way. a file that did not come is asked for again the next time.
  function fetch_clips(name) {
    return fetches[name]??=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='clips/'+name+'.js';

      script.onload=()=>{
        script.remove();
        resolve();
      };

      script.onerror=()=>{
        script.remove();
        delete fetches[name];
        reject(new Error(missing_sounds));
      };

      document.head.append(script);
    });
  }

  // a few at a time. what somebody is waiting for goes before what may be needed later.
  function in_turn(name,work,urgent) {
    return new Promise((resolve,reject)=>{
      waiting[urgent?'unshift':'push']({name,go:()=>work().then(resolve,reject)});
      take_next();
    });
  }

  function take_next() {
    if (busy<hands && waiting.length) {
      busy++;

      waiting.shift().go().finally(()=>{
        busy--;
        take_next();
      });
    }
  }

  // these clips are wanted soon: whatever of them still waits moves to the front.
  function hurry(ids) {
    const wanted=new Set(ids.map(clip_group));
    waiting.sort((a,b)=>wanted.has(b.name)-wanted.has(a.name));
  }

  async function prepare_group(name) {
    const ids=groups[name];

    // the one-file build has them already.
    if (!clip_pcm()[ids[0]]) {
      await fetch_clips(name);
    }

    const clips=clip_pcm();
    await run({clips:ids.map(id=>[id,clips[id],marks[id]?.[1]])},({id,polished})=>{ voices[id]={polished}; });
  }

  function group_ready(name,urgent) {
    return underway[name]??=in_turn(name,()=>prepare_group(name),urgent).catch(error=>{
      delete underway[name];
      throw error;
    });
  }

  function prepare_kit(rate) {
    return kits[rate]??=(async()=>{
      if (!instrument_pcm()) {
        await fetch_clips('instrument_clips');
      }

      let made;

      await run({rate,instruments:instrument_pcm()},({kit})=>{
        (instrument_bank.cache??={})[rate]=kit.acoustic;
        made=kit;
      });

      return made;
    })().catch(error=>{
      delete kits[rate];
      throw error;
    });
  }

  // the voices of these clips, or all of them. `step` hears how many of the files are ready.
  async function voices_ready(ids=Object.keys(recording_map()),step=()=>{}) {
    const wanted=[...new Set(ids.map(clip_group))];
    let count=0;
    hurry(ids);

    await Promise.all(wanted.map(async name=>{
      await group_ready(name,true);
      step(++count,wanted.length);
    }));

    return voices;
  }

  const wait_out=ms=>new Promise((_,late)=>setTimeout(late,ms,new Error(missing_sounds)));


  // the groups whose clips are all in `have`, or null when that is every one.
  function ready(have=voices) {
    const names=Object.keys(groups).filter(name=>have[groups[name][0]]);
    return names.length===Object.keys(groups).length?null:names;
  }

  // what the engine needs to begin a song: the instruments, at the rate of the sound card, and the voices of these clips. Play waits for it behind the popup.
  // the voices that are ready by then come along. when there are some and the song's own does not come, it begins with those.
  async function bank(rate,ids) {
    const slow=setTimeout(()=>show(true),120), others=Object.keys(voices).length>0;
    text.textContent='Loading the first song';
    bar.removeAttribute('value');

    try {
      const own=voices_ready(ids,(count,all)=>{ bar.value=count/(all+1); });
      const sung=others?Promise.race([own,wait_out(start_patience_ms)]).catch(error=>console.warn('another voice begins',error)):own;
      const [kit]=await Promise.all([prepare_kit(rate),sung]);
      return {...kit,recordings:{...voices}};
    } finally {
      clearTimeout(slow);
      show(false);
    }
  }

  const clips_of=name=>Object.fromEntries(groups[name].map(id=>[id,voices[id]]));

  // the voices an engine does not have yet, a group at a time as they become ready, for as long as it plays.
  // a connection that fails is tried again until they are all here.
  function later(have,give,playing=()=>true) {
    function ask(name,delay) {
      if (!playing()) {
        return;
      }

      group_ready(name).then(()=>give(clips_of(name)),error=>{
        console.warn('the "'+name+'" voices did not come yet',error);
        setTimeout(ask,delay,name,Math.min(longest_retry_ms,delay*2));
      });
    }

    for(const [name,ids] of Object.entries(groups)) {
      if (!have[ids[0]]) {
        ask(name,retry_ms);
      }
    }
  }

  // the clips of one group, before all that still waits. it gives up when they take too long.
  function soon(name) {
    hurry(groups[name]);
    return Promise.race([group_ready(name,true),wait_out(live_patience_ms)]).then(()=>clips_of(name));
  }

  show(false);
  // an export and a vocal preview say that they are preparing in their own dialog, so they take their sounds without the popup.
  return {bank,later,hurry,soon,ready,voices:voices_ready,acoustic:async rate=>(await prepare_kit(rate)).acoustic};
}
