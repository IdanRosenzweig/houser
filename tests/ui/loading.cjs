'use strict';

// getting ready (loading.js): the sounds are made in workers behind a popup.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const core=require('#core');
const {read_source:read,clip_names}=require('#paths');
const load=()=>Function(...Object.keys(core),read('loading.js')+'\nreturn {prepare_sounds,sound_buffers,sound_worker_source};')(...Object.values(core));

test('a worker makes the same sounds as the engine would, and hands them over',async()=>{
  const {sound_worker_source}=load(), rate=16000, marks=core.recording_marks();
  const pcm=core.clip_pcm(), ids=['f_124-39','rafa-3','seas-8'];

  const code=`const {parentPort}=require('node:worker_threads');const self={};const postMessage=(m,t)=>parentPort.postMessage(m,t);
    parentPort.on('message',data=>self.onmessage({data}));`+sound_worker_source();

  const worker=new Worker(code,{eval:true}), heard=[];
  const done=new Promise((resolve,reject)=>{ worker.on('error',reject);worker.on('message',m=>m.done?resolve():heard.push(m)); });
  worker.postMessage({clips:ids.map(id=>[id,pcm[id],marks[id][1]]),rate,instruments:core.instrument_pcm()});
  await done;
  await worker.terminate();
  for(const id of ids) assert.deepEqual(heard.find(m=>m.id===id).polished,core.polish_voice(core.unpack_voice(pcm[id]),marks[id][1]),id);
  const {recordings,...bank}=core.make_bank(rate,{},true);
  assert.deepEqual(heard.find(m=>m.kit).kit,bank);
});

// the loader on a page that has only what a test gives it. `lost`: files that do not arrive.
function open_page(lost=[]) {
  const made=[], timers=[], fetched=[], voices={}, instruments={};
  const element=()=>({hidden:false,inert:true,classList:{remove(){}},textContent:'',focus(){},removeAttribute(){}});
  const parts={loading:element(),loading_text:element(),loading_bar:element()}, main=element();

  const head={append(script) {
    const name=script.src.match(/^clips\/(\w+)\.js$/)[1];
    fetched.push(name);

    setImmediate(()=>{
      if (lost.includes(name)) {
        script.onerror();
        return;
      }

      Function('add_clips','add_instrument_clips',read(name+'.js'))(clips=>Object.assign(voices,clips),clips=>{ instruments.all=clips; });
      script.onload();
    });
  }};

  const document={getElementById:id=>parts[id],querySelector:()=>main,createElement:()=>({remove(){}}),activeElement:null,body:{},head};

  class Worker {constructor() { made.push(this); }terminate() {}postMessage(job) {
    setImmediate(()=>{
      for(const [id] of job.clips||[]) this.onmessage({data:{id,polished:id}});

      if (job.rate) {
        this.onmessage({data:{rate:job.rate,kit:{acoustic:job.rate}}});
      }

      this.onmessage({data:{done:true}});
    });
  }}

  const env={
    ...core,
    clip_pcm:()=>voices,
    instrument_pcm:()=>instruments.all,
    document,
    Worker,
    navigator:{hardwareConcurrency:4},
    Blob:class{},
    URL:{createObjectURL:()=>'',revokeObjectURL(){}},
    instrument_bank:Object.assign(()=>{},{cache:{}}),
    setTimeout:(f,ms,...rest)=>{ timers.push([f,ms,...rest]);return timers.length; },
    clearTimeout(){},
    console:{warn(){}}
  };

  const loading=Function(...Object.keys(env),read('loading.js')+'\nreturn create_loading();')(...Object.values(env));
  return {loading,made,timers,fetched,parts,main};
}

const all=Object.keys(core.recording_map());

test('nothing is fetched or prepared until music is asked for, and then only the first song',async()=>{
  const {loading,made,timers,fetched,parts,main}=open_page();
  assert.equal(made.length+fetched.length,0,'the page opens without a sound');
  assert(parts.loading.hidden && !main.inert,'and can be used at once');
  const [first,second]=await Promise.all([loading.bank(48000,['corey-1','corey-2','dm-0']),loading.bank(48000,['corey-1'])]);
  assert.deepEqual(fetched.toSorted(),['corey','dm','instrument_clips']);
  assert.equal(made.length,3,'one for each file');
  for(const id of ['corey-1','corey-2']) assert(first.recordings[id] && second.recordings[id],id);
  assert(!first.recordings['rafa-3']);
  assert.equal(await loading.acoustic(48000),48000);
  assert.equal(made.length,3,'later calls find them ready');
  timers[0][0]();
  assert(!parts.loading.hidden && main.inert,'a slow start shows the popup');
  await loading.bank(48000,[]);
  assert(parts.loading.hidden && !main.inert);
});

test('the other voices follow while the music plays, each once',async()=>{
  const {loading,fetched}=open_page(), {recordings}=await loading.bank(48000,['corey-1']), got={...recordings};

  loading.later(recordings,clips=>{
    for(const id in clips) {
      assert(!got[id],id+' came twice');
      got[id]=clips[id];
    }
  });

  for(let wait=0;wait<200 && Object.keys(got).length<all.length;wait++) await new Promise(next=>setTimeout(next,25));

  assert.deepEqual(Object.keys(got).sort(),all.toSorted());
  assert.equal(new Set(fetched).size,fetched.length);
  assert.equal(Object.keys((await loading.bank(48000,[])).recordings).length,all.length,'the next Play has them all from the start');
});

test('voices that do not arrive are reported, and asked for again the next time',async()=>{
  const lost=['corey'], {loading,fetched,parts}=open_page(lost);
  await assert.rejects(loading.bank(48000,['corey-1']),/could not be downloaded/);
  assert(parts.loading.hidden,'the popup does not stay');
  lost.length=0;
  assert((await loading.bank(48000,['corey-1'])).recordings['corey-1']);
  assert.equal(fetched.filter(name=>name==='corey').length,2);
});

test('a voice that fails while the music plays is asked for again, and a wanted one goes first',async()=>{
  const lost=['rafa'], {loading,fetched,timers}=open_page(lost), {recordings}=await loading.bank(48000,['corey-1']), got={};
  loading.later(recordings,clips=>Object.assign(got,clips));
  loading.hurry(['wena-0']);
  for(let wait=0;wait<200 && Object.keys(got).length<all.length-25;wait++) await new Promise(next=>setTimeout(next,25));
  assert(!got['rafa-3']);
  assert(fetched.indexOf('wena')<fetched.indexOf('seas'),'the wanted one overtook the queue');
  lost.length=0;
  const [again,ms,...rest]=timers.at(-1);
  assert(ms>=1000);
  again(...rest);
  for(let wait=0;wait<200 && !got['rafa-3'];wait++) await new Promise(next=>setTimeout(next,25));
  assert(got['rafa-3']);
});

test('a voice that is wanted soon comes first, or is given up in time, and Play falls back on the others',async()=>{
  const lost=['rafa'], {loading,timers}=open_page(lost), {recordings}=await loading.bank(48000,['corey-1']);
  assert.deepEqual(loading.ready(recordings),['corey']);
  assert(Object.keys(await loading.soon('wena')).includes('wena-0'));
  assert.deepEqual(loading.ready().sort(),['corey','wena']);
  await assert.rejects(loading.soon('rafa'));
  // the song's own voice does not come, and another begins.
  assert(!(await loading.bank(48000,['rafa-3'])).recordings['rafa-3']);
  // one that hangs is given up after a while. nothing else is let go by that timer.
  assert(timers.some(([,ms])=>ms>=2000 && ms<=15000));
  lost.length=0;
  await loading.voices();
  assert.equal(loading.ready(),null);
  // with no voice at all there is nothing to begin with.
  await assert.rejects(open_page(['rafa']).loading.bank(48000,['rafa-3']),/could not be downloaded/);
});

test('every clip is in the file its name says, and the page names none of these files',()=>{
  const files=clip_names(), page=read('index.html'), found=[];

  for(const file of files.filter(name=>name!=='instrument_clips.js')) {
    Function('add_clips',read(file))(clips=>{
      for(const id of Object.keys(clips)) {
        assert.equal(core.clip_group(id)+'.js',file,id);
        found.push(id);
      }
    });
  }

  assert.deepEqual(found.sort(),all.toSorted());
  for(const file of files) assert(!page.includes(file),file);
});

test('an engine sings a line whose voice came after the start, and is silent until then',()=>{
  const {configuration,stages,stage_names,make_bank,create_houser,studio_bank,polish_voice,recording_marks}=core, rate=16000, marks=recording_marks();
  const config={...configuration('Pop House'),seed:21,stages:stages(stage_names)}, clips={};
  for(const [id,{left}] of Object.entries(studio_bank(config))) clips[id]={polished:polish_voice(left,marks[id][1])};
  const start=()=>create_houser(rate,config,()=>{},{...make_bank(rate,{}),recordings:{}});

  function play(engine,bars) {
    const left=new Float32Array(Math.round(bars*rate*240/config.bpm)), right=new Float32Array(left.length);
    engine.control({mask:256});
    engine.render(left,right);
    return left.reduce((most,x)=>Math.max(most,Math.abs(x)),0);
  }

  assert(play(start(),16)<1e-3,'no voice yet');
  const engine=start();
  engine.control({recordings:clips});
  assert(play(engine,16)>.01,'the voice is there');
});

test('an export and a vocal preview hand the render worker every sound it cannot make',()=>{
  // the worker has no instrument_bank of its own, so a job without one fails.
  const sent=[['player.js',/current\.postMessage\(\{(.*?)\}\);/s],['voice_editor.js',/job\.postMessage\(\{(.*?)\}\);/s]];
  for(const [file,job] of sent) for(const name of ['recordings','acoustic']) assert.match(read(file).match(job)[1],new RegExp('\\b'+name+'\\b'),file);
});

test('the popup is there before any script, and the page waits behind it',()=>{
  const page=read('index.html'), player=read('player.js');
  const popup=page.indexOf('<div id="loading"'), main=page.indexOf('<main inert>');
  assert(popup>0 && popup<main && !page.slice(page.indexOf('<body>')+6,popup).trim(),'the popup comes first');
  assert(!/<div id="loading"[^>]*hidden/.test(page));
  for(const id of ['loading','loading_text','loading_bar']) assert.equal(page.split(`id="${id}"`).length,2,id);
  // nothing in the player unpacks or builds a sound on the page.
  assert(!/unpack_voice|polish_voice|make_bank\(|make_drums\(/.test(player.replace(/const code=.*?\n/s,'').replace(/\[recording_map,.*?\]/gs,'')));
});
