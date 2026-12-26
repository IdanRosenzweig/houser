'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {voice_words,hook_book,configuration,composition_bars,create_houser,make_bank,make_score,make_singer,render_file,render_loop,presets}=require('#core');
const config={...configuration(),vocal:'Synth',seed:71,hook:'wait for the light'};
const voice=bar=>bar.events.filter(e=>e.bus===8);
const noop=()=>{};

test('all preset hooks have pronunciations, sung notes match their chords and words clear the next onset',()=>{
  const words=voice_words();

  for(const line of hook_book()) {
    assert(line.split(' ').length<=5);
    for(const word of line.split(' ')) assert(Object.hasOwn(words,word),word);
  }

  for(const name in presets) {
    for(const seed of [12,21,71,8123]) {
      const s={...configuration(name),vocal:'Synth',seed,swing:40,bpm:145};
      const bars=composition_bars(s);
      assert.equal(voice(bars[0]).map(e=>e.name).join(' '),hook_book(s.profile,s.seed));
      assert(!voice(bars[1]).length);

      for(const bar of bars) {
        const events=voice(bar);

        for(const [i,e] of events.entries()) {
          assert(bar.notes.some(n=>(e.note-n)%12===0));
          assert(e.step+e.lag*s.bpm/15+e.gate<=(events[i+1]?.step??16));
        }
      }
    }
  }
});

test('every word produces a bounded signal, with no discontinuity at either edge',()=>{
  const rate=16000,singer=make_singer(rate,make_bank(rate));

  for(const word of Object.keys(voice_words())) {
    singer.hit(word,.41,57,2,0,1,rate*.1,config);
    let peak=0;

    for(let i=0;i<rate*.2;i++) {
      singer.run();
      const {left,right}=singer.out;
      peak=Math.max(peak,Math.abs(left),Math.abs(right));

      if (i===0||i===rate*.2-1) {
        assert(Math.abs(left)+Math.abs(right)===0);
      }
    }

    assert(peak>.035 && peak<.8,word+' peak '+peak);
  }
});

test('a live cue arrives on the next bar, replays in the chart, and leaves other notes unchanged',()=>{
  const live=[],beats=[];
  let step=0;

  const score=make_score(structuredClone(config),(word,bus)=>{
    if (bus===8) {
      live.push([step,word]);
    }
  },noop,b=>beats.push(b));

  const updated={...config,delivery:'Chops',hook:'hold me close'};

  for(;step<128;step++) {
    if (step===11) {
      score.control({vocal_cue:true,change:{config:updated,id:1,restart:false}});
    }

    score.play_step();
  }

  assert.equal(beats[3].vocal_cue,true);
  assert.equal(beats[4].vocal_cue,false);
  const chart=composition_bars(config,beats.at(-1));
  assert.equal(voice(chart[1]).map(e=>e.name).join(' '),updated.hook);
  assert.deepEqual(live,chart.flatMap((b,i)=>voice(b).map(e=>[i*16+e.step,e.name])));
  assert.deepEqual(voice(chart[6]).map(e=>e.name),['close','close','close']);
  const rest=bars=>bars.map(b=>b.events.filter(e=>e.bus!==8));
  assert.deepEqual(rest(chart),rest(composition_bars({...config,vocal:'Off'})));
});

test('the solo singer prints to WAV and loops, and a muted vocal restores the instrumental exactly',async()=>{
  const rate=16000;
  const params={config,rate,bars:2,mask:256,filter:0};
  const pcm=async blob=>Buffer.from(await blob.arrayBuffer()).subarray(44);
  const original=await pcm(render_file(params));
  assert(original.some(Boolean));
  assert.deepEqual(original,await pcm(render_file(params)));
  assert.notDeepEqual(original,await pcm(render_file({...params,config:{...config,hook:'love in the air'}})));
  assert((await pcm(render_loop(params))).some(Boolean));
  const off={...config,vocal:'Off'};
  assert((await pcm(render_file({...params,config:off}))).every(x=>!x));
  assert.deepEqual(await pcm(render_file({...params,mask:255})),await pcm(render_file({...params,config:off,mask:511})));
});

test('a pitched take and its final cut survive recording, live replacement and loop export',async()=>{
  const rate=16000;
  const take={left:Float32Array.from({length:rate},(_,i)=>.3*Math.sin(i*.1)),cut:rate*.65};
  const s={...config,vocal:'Take',delivery:'Chops',take_steps:8,cut_steps:2.8,take_pitch:3};
  const events=composition_bars(s);
  assert.equal(voice(events[0])[0].name,'Take');
  assert.deepEqual(voice(events[6]).map(e=>e.name),['Chop','Chop','Chop']);
  const chunks=[];

  const engine=create_houser(rate,s,data=>{
    if (data.pcm) {
      chunks.push(data.pcm);
    }
  },make_bank(rate));

  engine.control({take,mask:256,record:true});
  const l=new Float32Array(rate*2),r=l.slice();
  engine.render(l,r);
  engine.control({record:false});
  assert(chunks.some(data=>data.some(Boolean)));
  assert(l.every(Number.isFinite));
  const wav=await render_loop({rate,config:s,bars:4,take,mask:256,filter:0}).arrayBuffer();
  assert(Buffer.from(wav).subarray(44).some(Boolean));
});

test('the preview worker skips instrumental synthesis but keeps the vocal stem and timing',async()=>{
  const input={...config,loop_bars:4,delivery:'Chops'};
  const params={rate:16000,bars:3,mask:256,filter:0,config:input};
  const stem=await render_file(params).arrayBuffer();
  const preview=await render_file({...params,config:{...input,audition:true}}).arrayBuffer();
  assert.deepEqual(preview,stem);
  const sparse=composition_bars({...input,delivery:'Sparse'});
  assert.deepEqual(sparse.map(b=>voice(b).length),[4,0,0,0,4,0,0,0]);
});
