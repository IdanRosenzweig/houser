'use strict';

const assert=require('node:assert/strict');
const {configuration,create_houser,make_bank,make_score,render_loop,render_file}=require('#core');
const sink=()=>{};

function check_score(config,bars) {
  const events=[];
  const score=make_score({...config,loop_bars:bars},(...hit)=>events.push(hit),sink,sink);

  function play() {
    const pattern=[];

    for(let step=0;step<bars*16;step++) {
      score.play_step();
      pattern.push(events.splice(0));
    }

    return pattern;
  }

  const first=play();
  assert.deepEqual(play(),first,'Loop changed its notes, drum hits or timing on repeat');
}

async function bounce(params) {
  const {rate,bars,config}=params;
  const frames=Math.round(rate*240*bars/config.bpm);
  const pct=[];
  const wav=render_loop(params,n=>pct.push(n));
  assert.equal(pct.at(-1),100);
  assert(pct.every((n,i)=>n>=0 && (!i || pct[i-1]<n)));
  assert.equal(wav.type,'audio/wav');
  const data=Buffer.from(await wav.arrayBuffer());
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.readUInt16LE(22),2);
  assert.equal(data.readUInt32LE(24),rate);
  assert.equal(data.readUInt16LE(34),24);
  assert.equal(data.readUInt32LE(40),frames*6);
  assert.equal(data.length,44+frames*6);
  return data.subarray(44);
}

async function check_loop(rate,bars,mode,mask,filter) {
  const config={...configuration(mode),seed:423,bpm:123,echo:84,space:81};
  check_score(config,bars);
  const params={rate,bars,config,mask,filter};
  const before=structuredClone(config);
  const pcm=await bounce(params);
  assert.deepEqual(config,before);
  assert(pcm.some(x=>x!==0),'Unexpectedly silent loop');
  const frames=pcm.length/6;
  const warmup=frames*Math.ceil(4/bars);
  const downbeats=[];

  const engine=create_houser(rate,{...config,loop_bars:bars},beat=>{
    if (beat.bar===1 && beat.beat===0) {
      downbeats.push(Math.round(beat.elapsed*rate));
    }
  },make_bank(rate));

  engine.control({mask,filter});
  const audio=[new Float32Array(warmup+frames),new Float32Array(warmup+frames)];
  engine.render(...audio);
  assert.deepEqual(downbeats,Array.from({length:warmup/frames+1},(_,i)=>i*frames),'Fractional BPM rounding shifted a downbeat');

  for(let ch=0;ch<2;ch++) {
    const sample=i=>pcm.readIntLE(6*i+ch*3,3);
    // integer PCM has one representation of zero, JS floats have two.
    const reference=i=>Math.round(audio[ch][warmup+i]*8388608)+0;

    // the last 4 ms must approach the previous pass to within 1% of the natural variation between passes. allow one quantization step.
    for(let i=-Math.floor(rate*0.004);i<0;i++) {
      const drift=Math.abs(reference(frames+i)-reference(i));
      assert(Math.abs(sample(frames+i)-reference(i))<=1+drift*0.01,'Abrupt tail splice');
    }

    // the sample across the join and the first 100 ms must exactly match continuous playback, including the full kick attack.
    assert.equal(sample(frames-1),reference(-1));
    for(let i=0;i<rate*0.1;i++) assert.equal(sample(i),reference(i));
  }

  if (bars===1) {
    assert.deepEqual(await bounce(params),pcm,'Same seed yielded a different WAV');
  }

  console.log(rate+' Hz, '+bars+'-bar loop, '+frames+' frames, intact downbeat and continuous seam');
}

function test_current_groove() {
  const config={...configuration('Tropical House'),seed:4,variants:{lead:2,bass:1,chords:1}};
  let idea;
  const live=make_score(config,sink,sink,info=>{idea=info.loop_idea;});
  live.play_step();
  const opening=idea;
  live.control({hard_next:true});
  live.play_step();
  const snapshot=structuredClone(idea);
  assert.notDeepEqual(snapshot,opening);
  const loop=make_score({...config,loop_bars:2,loop_idea:snapshot},sink,sink,info=>{idea=info.loop_idea;});

  for(let i=0;i<65;i++) {
    loop.play_step();
    assert.deepEqual(idea,snapshot,'Loop lost live groove or applied variations twice');
  }
}

async function main() {
  test_current_groove();
  const timed={config:{...configuration(),seed:17},rate:44100,duration:5.13,mask:255,filter:0};
  const edit=Buffer.from(await render_file(timed).arrayBuffer());
  assert.equal(edit.length,44+Math.round(44100*5.13)*6);
  assert(edit.subarray(44).some(n=>n>0));
  assert(edit.subarray(-6).every(n=>n===0));
  assert.throws(()=>render_file({...timed,duration:301}),RangeError);
  await check_loop(44100,1,'Deep House',255,0);
  await check_loop(48000,2,'Afro House',32,-31);
  await check_loop(96000,4,'Acid House',1,0);
  await check_loop(16000,8,'Piano House',255,27);
  const params={rate:44100,bars:1,config:{...configuration(),seed:17},mask:0};
  assert((await bounce(params)).every(x=>x===0),'A muted channel or effect leaked into the bounce');
  assert.throws(()=>render_loop({...params,bars:3}),RangeError);
}

main().catch(error=>{console.error(error);process.exitCode=1;});
