'use strict';

// generate matched excerpts with full preroll, preserving instrument and effects state. only the scratch experiments substitute a score.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {make_bank,make_singer,create_houser,dj_preset,plan_set}=require('#core');
const {capture,soft_kick,replies,contrast}=require('#music_study');
const {guard}=require('#research/astra/arrangement/clock');
const {anchor,break_only}=require('#research/astra/arrangement/return');
const {articulation}=require('#research/astra/timbre/acid');
const {groove}=require('#research/astra/groove/experiment');
const {vocals}=require('#research/astra/vocals/vocals');
const rate=48000, bank=make_bank(rate);
const {read_source:file}=require('#paths');
const engine=Function('make_score','make_singer',file('synth.js')+'\n'+file('engine.js')+'\nreturn create_houser');
const folder=path.resolve(process.argv[2]||path.join(__dirname,'audio'));
fs.mkdirSync(folder,{recursive:true});

function render(s,make,control,first,count) {
  const bars=[],clips=[];

  const player=make(rate,s,b=>{
    if (!b.beat) {
      bars.push({frame:Math.round(b.elapsed*rate),section:b.section,mix:b.dj?.mixing||false});
    }
  },bank);

  player.control(control);
  const left=new Float32Array(rate),right=left.slice();

  while(bars.length<first+count) {
    player.render(left,right);
    const pcm=new Float32Array(rate*2);
    for(let i=0;i<rate;i++) { pcm[2*i]=left[i];pcm[2*i+1]=right[i]; }
    clips.push(pcm);
    assert(clips.length<160);
  }

  assert.equal(player.stats().dropped,0);
  const begin=bars[first-1].frame, frames=bars[first+count-1].frame-begin;
  const out=new Float32Array(frames*2);

  for(let i=0;i<frames;i++) {
    const n=i+begin, chunk=clips[Math.floor(n/rate)],p=(n%rate)*2;
    const edge=Math.min(1,i/48,(frames-i-1)/1920);
    out[i*2]=chunk[p]*edge;
    out[i*2+1]=chunk[p+1]*edge;
  }

  assert(out.every(Number.isFinite));
  return out;
}

function replay(sheet,events) {
  return engine((s,hit,apply,beat)=>{
    let step=0,i=0;

    return {control:()=>false,play_step(){
      if (step%4===0) {
        beat(sheet.beats[step>>2]);
      }

      while(events[i]?.at===step) {
        const e=events[i++];
        hit(e.name,e.bus,e.level,e.pan,e.note,e.gate,e.lag,e.accent,e.slide,e.take);
      }

      step++;
    }};
  },make_singer);
}

function examples(name,seed,first,count,mask,edits,include_stock=true) {
  const song=capture(name,seed,first+count+1);
  const pass=events=>render(song.s,replay(song,events),{mask},first,count);
  const a=render(song.s,create_houser,{mask},first,count);
  assert.deepEqual(pass(song.events),a,'Unedited replay must be exact');
  const takes=include_stock?{stock:a}:{};

  for(const [key,edit] of Object.entries(edits)) {
    const b=pass(edit(song));
    assert(b.length===a.length && b.some((x,i)=>x!==a[i]));
    takes[key]=b;
  }

  return {name,seed,first,count,mask,takes};
}

function handoff(){
  const name='Piano House', seed=138, mode='Party', first=17, count=26;
  const s=dj_preset({seed},name,mode);
  const dj=plan_set(s,{},{mode,interval:72});
  const play=f=>render(s,f,{mask:511,dj},first,count);
  const stock=play(create_houser), protected_drop=play(engine(guard,make_singer));
  assert.equal(stock.length,protected_drop.length);
  return {name,mode,seed,first,count,mask:511,next:dj.queue[0],takes:{stock,protected_drop}};
}

function ffmpeg(pcm,args){
  const p=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0',...args],{encoding:'utf8',input:Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength)});

  if (p.error) {
    throw p.error;
  }

  if (p.status!==0) {
    throw Error(p.stderr);
  }

  return p.stderr;
}

function meter(pcm){
  const stats=ffmpeg(pcm,['-af','ebur128=peak=true:framelog=verbose','-f','null','-']).split('Summary:').pop();
  return {lufs:Number(stats.match(/I:\s*(-?[\d.]+) LUFS/)[1]),dbtp:Number(stats.match(/Peak:\s*(-?[\d.]+)/)[1])};
}

function write(title,groups) {
  const clips=[],cues=[];
  let frames=0;

  for(const {takes,...trial} of groups) {
    for(const [version,clip] of Object.entries(takes)) {
      const {lufs:original}=meter(clip);
      const gain=10**((-16-original)/20);
      for(let i=0;i<clip.length;i++) clip[i]*=gain;
      const {lufs,dbtp}=meter(clip);
      assert(Math.abs(lufs+16)<=.2 && dbtp<=-1);
      const at=+(frames/rate).toFixed(3);
      cues.push({...trial,version,at,original,lufs,dbtp});
      console.log(title,trial.name,version,at,lufs,dbtp);
      const gap=new Float32Array(rate*(Object.values(takes).at(-1)===clip?3:1.5));
      clips.push(clip,gap);
      frames+=(clip.length+gap.length)/2;
    }
  }

  frames-=clips.pop().length/2;
  const reel=new Float32Array(frames*2);
  let p=0;
  for(const chunk of clips) {reel.set(chunk,p);p+=chunk.length;}
  ffmpeg(reel,['-n','-c:a','pcm_s24le',path.join(folder,title+'.wav')]);
  return {title,seconds:+(frames/rate).toFixed(3),cues};
}

const long=write('Houser-Drop',[handoff()]);

const short=write('Houser-Details',[
  examples('Garage',114,9,4,31,{groove}),
  examples('Garage',108,9,8,511,{replies,vocals}),
  examples('Acid House',107,1,8,31,{articulation}),
  examples('Relaxing Party',96,1,4,17,{soft_kick})
]);

const riff=write('Houser-Riff',[
  examples('Deep House',102,9,24,511,{}),
  examples('Deep House',102,17,16,511,{break_only},false),
  examples('Deep House',102,25,8,511,{sparse:contrast,anchor},false)
]);

fs.writeFileSync(path.join(folder,'cues.json'),JSON.stringify([long,short,riff],null,2)+'\n');
