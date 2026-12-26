'use strict';

// no sung line may start or stop abruptly: not in its recording, and not in the way the singer plays it.
const test=require('node:test'), assert=require('node:assert/strict');
const {clip_pcm,recording_map,recording_singers,unpack_voice,make_bank,make_singer}=require('#core');
const map=recording_map(), singers=recording_singers(), pcm=clip_pcm(), rate=44100;
const clips=Object.keys(pcm).map(id=>({id,x:unpack_voice(pcm[id]),cut:singers[id.replace(/-\d+$/,'')].name!=='Mandy Jones'}));
const dB=v=>10*Math.log10(v+1e-12);

// the level from a to b, in seconds, against the loud parts of the line.
function against(x) {
  const power=(a,b)=>{ let e=0; for(let i=a;i<b;i++) e+=x[i]*x[i]; return e/(b-a); };
  const frames=[];
  for(let i=0;i+441<=x.length;i+=441) frames.push(power(i,i+441));
  const body=frames.sort((a,b)=>a-b)[Math.floor(frames.length*.8)];
  return (a,b)=>dB(power(Math.round(a*rate),Math.round(b*rate))/body);
}

test('every recorded line fades to nothing at its end',()=>{
  for(const {id,x} of clips) {
    const level=against(x), long=x.length/rate;
    assert(level(long-.03,long-.01)<-15,id+' stops at '+level(long-.03,long-.01).toFixed(1)+' dB');
    assert(level(long-.004,long)<-34,id+' ends on '+level(long-.004,long).toFixed(1)+' dB');
  }
});

test('a line cut out of a song starts in a gap, and every line starts from nothing',()=>{
  for(const {id,x,cut} of clips) {
    const level=against(x);
    assert(level(0,.002)<-20,id+' begins on '+level(0,.002).toFixed(1)+' dB');

    if (cut) {
      assert(level(.005,.02)<-15,id+' starts at '+level(.005,.02).toFixed(1)+' dB');
    }
  }
});

test('a doubled line ends with its copies, without a step',()=>{
  const out=48000, bank=make_bank(out);

  for(const {id,x} of clips.filter(({cut},i)=>cut || i%10===0)) {
    bank.recordings={[id]:{left:x}};
    const singer=make_singer(out,bank,true), {bpm,steps}=map[id], frames=out*15/bpm, n=Math.round(steps*frames);
    singer.hit('line',.8,0,steps,0,.2,frames,{bpm,tonic:0,scale:'Minor'},{id,shift:0,bpm,double:true,wide:1.6});
    const heard=new Float32Array(n+2400);
    for(let i=0;i<heard.length;i++) { singer.run(); heard[i]=singer.out.left; }
    let end=heard.length, sum=0, step=0;
    while(end && !heard[end-1]) end--;
    assert(end>n && end<heard.length,id+' lets the copies finish, then falls silent');
    for(const v of heard) sum+=v*v/n;
    for(let i=end-24;i<end;i++) step=Math.max(step,heard[i]*heard[i]);
    assert(dB(step/sum)<-30,id+' stops dead at '+dB(step/sum).toFixed(1)+' dB');
  }
});
