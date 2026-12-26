'use strict';

// offline trials only. replay an edited event list into the exact synth, vocal and mix code used for playback. no changes to the live generator.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const {make_bank,make_singer,create_houser}=require('#core');
const {capture,interlock,replies,contrast,acid,soft_kick}=require('#music_study');
const rate=48000, bank=make_bank(rate);
const {read_source}=require('#paths');
const source=name=>read_source(name+'.js');
const with_score=Function('make_score','make_singer',[source('synth'),source('engine'),'return create_houser;'].join('\n'));

function render(sheet,events,mask,frames) {
  function replay(s,hit,apply,beat) {
    let at=0,i=0;

    function play_step() {
      if (at%4===0) {
        beat(sheet.beats[at>>2]);
      }

      while(events[i]?.at===at) {
        const e=events[i++];
        hit(e.name,e.bus,e.level,e.pan,e.note,e.gate,e.lag,e.accent,e.slide,e.take);
      }

      at++;
    }

    return {play_step,control:()=>false};
  }

  const factory=events?with_score(replay,make_singer):create_houser;
  const player=factory(rate,sheet.s,()=>{},bank);
  const left=new Float32Array(frames),right=left.slice();
  player.control({mask});
  player.render(left,right);
  assert.equal(player.stats().dropped,0);
  return [left,right];
}

// a 110 Hz, two-pole Butterworth low-pass on the full mono output.
function low_end() {
  const t=Math.tan(Math.PI*110/rate),a=1/(1+Math.SQRT2*t+t*t);
  const b=t*t*a,c=2*(t*t-1)*a,d=(1-Math.SQRT2*t+t*t)*a;

  function measure([l,r],start) {
    let p=0,q=0,energy=0,beat=0,peak=0;

    for(let i=0;i<l.length;i++) {
      const x=(l[i]+r[i])*.5, y=b*x+p;
      p=2*b*x-c*y+q;
      q=b*x-d*y;

      if (i<start) {
        continue;
      }

      if (i-start<.16*rate) {
        energy+=y*y;
      }

      beat+=y*y;
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
    }

    return [energy,beat,peak*peak];
  }

  const median=xs=>{
    xs.sort((x,y)=>x-y);
    return (xs[(xs.length-1)>>1]+xs[xs.length>>1])/2;
  };

  for(const name of ['Relaxing Beach','Relaxing Party']) {
    const rows=[];

    for(let seed=0;seed<96;seed++) {
      const sheet=capture(name,seed,8), trial=soft_kick(sheet);
      const first=trial.find((e,i)=>e!==sheet.events[i]);

      if (!first) {
        continue;
      }

      const frame=step=>Math.round(step*rate*15/sheet.s.bpm);
      const [orig,edit]=[sheet.events,trial].map(events=>measure(render(sheet,events,511,frame(first.at+4)),frame(first.at)));
      rows.push(edit.map((energy,i)=>10*Math.log10(energy/orig[i])));
    }

    console.log(name,JSON.stringify({
      eligible:rows.length,
      gained:rows.filter(row=>row[0]>0).length,
      median160ms:median(rows.map(row=>row[0])),
      median_beat:median(rows.map(row=>row[1])),
      max_peak_change:Math.max(...rows.map(row=>row[2]))
    }));
  }
}

const format=['-f','f32le','-ar',String(rate),'-ac','2'];

function ffmpeg(input,args) {
  const run=spawnSync('ffmpeg',['-hide_banner','-nostats',...format,'-i','pipe:0',...args],{input:Buffer.from(input.buffer,input.byteOffset,input.byteLength),encoding:'utf8'});

  if (run.error) {
    throw run.error;
  }

  if (run.status!==0) {
    throw Error(run.stderr);
  }

  return run.stderr;
}

function measure(audio) {
  const text=ffmpeg(audio,['-af','ebur128=peak=true:framelog=verbose','-f','null','-']).split('Summary:').pop();
  const lufs=Number(text.match(/I:\s*(-?[\d.]+) LUFS/)[1]);
  const tp=Number(text.match(/Peak:\s*(-?[\d.]+)/)[1]);
  return {lufs,tp};
}

function excerpt([l,r],start) {
  const pcm=new Float32Array((l.length-start)*2);

  for(let i=start;i<l.length;i++) {
    const fade=Math.min(1,(i-start)/96,(l.length-i-1)/1920);
    pcm[2*(i-start)]=l[i]*fade;
    pcm[2*(i-start)+1]=r[i]*fade;
  }

  return pcm;
}

function compare(output) {
  // first bar is one-based. audition the rhythm section separately where the question is about timing or tone, and use a full mix elsewhere.
  const pairs=[
    ['Garage',21,9,4,31,interlock],
    ['Deep House',77,9,8,511,replies],
    ['Acid House',21,1,8,31,acid],
    ['Relaxing Party',1,1,4,17,soft_kick],
    ['Piano House',71,25,16,511,contrast]
  ];

  const clips=[];
  let seconds=0;

  for(const [style,seed,bar,count,mask,trial] of pairs) {
    const sheet=capture(style,seed,bar-1+count);
    const frame=b=>Math.round(b*240*rate/sheet.s.bpm);
    const take=events=>excerpt(render(sheet,events,mask,frame(bar-1+count)),frame(bar-1));
    const a=take(null),copy=take(sheet.events);
    assert(a.every(Number.isFinite));
    assert(a.every((x,i)=>x===copy[i]),'Replay must reproduce stock mix');
    const b=take(trial(sheet));
    assert(b.every(Number.isFinite) && b.some((x,i)=>x!==a[i]));

    for(const pcm of [a,b]) {
      const before=measure(pcm);
      const gain=10**((-16-before.lufs)/20);
      for(let i=0;i<pcm.length;i++) pcm[i]*=gain;
      const {lufs,tp}=measure(pcm);
      assert(Math.abs(lufs+16)<=.2 && tp<=-1,JSON.stringify({style,lufs,tp}));
      console.log(style,trial.name,pcm===a?'A':'B',seconds.toFixed(2),before.lufs,lufs,tp);
      const gap=pcm===a?.7:1.4;
      clips.push(pcm,new Float32Array(Math.round(rate*gap)*2));
      seconds+=pcm.length/(rate*2)+gap;
    }
  }

  clips.pop();
  const audio=new Float32Array(clips.reduce((n,p)=>n+p.length,0));
  let offset=0;
  for(const pcm of clips) { audio.set(pcm,offset);offset+=pcm.length; }
  fs.mkdirSync(path.dirname(output),{recursive:true});
  ffmpeg(audio,['-n','-c:a','pcm_s24le',output]);
}

if (process.argv[2]==='--low-end') {
  low_end();

} else if (process.argv[2]) {
  compare(process.argv[2]);

} else {
  console.error('pass a new .wav path to create the comparison or --low-end for the bass test.');
}
