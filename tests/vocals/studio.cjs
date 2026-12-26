'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {presets,configuration,with_vocals,studio_sets,studio_set,studio_player,recording_map,make_bank,make_score,composition_bars,stages,stage_names,render_file,render_loop,clip_pcm,unpack_voice}=require('#core');

const config={...configuration(),seed:71};
const noop=()=>{};

// collect the score's actual monophonic triggers, including the fractional onset delay. a phrase may ring across several bars at a time.
function perform(settings,bars,control=noop) {
  let step=0;
  const lines=[],snapshots=[];

  const score=make_score(structuredClone(settings),(label,bus,level,pan,note,gate,lag=0)=>{
    if (bus!==8) {
      return;
    }

    const start=step+lag*settings.bpm/15;
    assert(gate>0 && Number.isFinite(start));
    lines.push({step,label,start,end:start+gate});
  },noop,beat=>{ snapshots[Math.floor(step/128)]=beat; });

  for(;step<bars*16;step++) {
    control(step,score.control);
    score.play_step();
  }

  return {lines,snapshots};
}

function check_gaps(lines) {
  for(let i=1;i<lines.length;i++) {
    const a=lines[i-1], b=lines[i];
    assert(b.start>=a.end-1e-6,`${a.label} ends at ${a.end}, ${b.label} starts at ${b.start}`);
  }
}

test('the built-in bank contains distinct, finite recordings and the session picker resolves every set',()=>{
  const hashes=new Set();

  for(const [id,{left}] of Object.entries(make_bank(48000).recordings)) {
    assert(left instanceof Float32Array && left.length>4410,id+' missing audio');
    let peak=0, energy=0;
    for(const x of left) { peak=Math.max(peak,Math.abs(x)); energy+=x*x; }
    assert(peak<=1 && energy/left.length>.0001,id+' silent, over range or nonfinite');
    hashes.add(createHash('sha256').update(left).digest('hex'));
  }

  assert.equal(hashes.size,Object.keys(recording_map()).length,'Duplicate or missing recording');
  assert.equal(hashes.size,291,'Incomplete recording bank');
  const sessions=studio_sets(config);
  assert(sessions.length>=29);

  for(const set of sessions) {
    assert(set.id && set.title && new Set(set.lines).size>1);
    assert.equal(studio_set({...config,session_id:set.id}).id,set.id);
  }
});

test('manual vocal choices follow the player independently of the custom instrumental mix',()=>{
  const custom={...config,mode:'Custom',mix:{...config.mix,kick:34},energy:21};
  const pinned={...config,voice_edited:true,session_id:'dream',delivery:'Sparse'};
  const restored=with_vocals(custom,pinned);
  assert.equal(restored.mode,'Custom');
  assert.equal(restored.session_id,'dream');
  assert.equal(restored.delivery,'Sparse');
  assert.equal(restored.mix.kick,34);
  assert.deepEqual(with_vocals(restored),custom);
  const other=configuration('Garage');
  const silent=with_vocals(other,{...pinned,vocal:'Off',saved_vocal:'Studio'});
  assert.equal(silent.vocal,'Off');
  assert.equal(silent.mode,'Garage');
  assert.equal(silent.session_id,'dream');
  assert.deepEqual(with_vocals(silent),other);
  assert.deepEqual(with_vocals(other,config),other);
});

test('no line is drawn out: two bars at most, and the longer it is the faster its words come',()=>{
  const syllables=words=>words.toLowerCase().replace(/[^a-z' ]/g,' ').split(/\s+/).filter(Boolean).reduce((n,word)=>n+((word.replace(/([^aeiouyl]|[aeiouy]l?[^aeiouyl])e$/,'$1').match(/[aeiouy]+/g)||[]).length||1),0);

  // from the first to the last moment she is heard, without the fades.
  const sung=x=>{
    const power=Array.from({length:Math.floor(x.length/441)},(_,i)=>x.subarray(i*441,i*441+441).reduce((e,v)=>e+v*v,0));
    const loud=Math.max(...power)*.01;
    return (power.findLastIndex(e=>e>loud)-power.findIndex(e=>e>loud)+1)/100;
  };

  const pcm=clip_pcm();

  for(const [id,{words,steps:whole,bpm}] of Object.entries(recording_map())) {
    assert(whole<=32,id+' lasts '+(whole/16).toFixed(1)+' bars');
    const steps=Math.min(whole,sung(unpack_voice(pcm[id]))*bpm/15);

    if (words.startsWith('Chorus, line')) {
      assert(steps<=24,id);

    } else if (steps>16) {
      assert(syllables(words)/(steps*15/bpm)>=.8+(steps-16)*.056-1e-6,id+' is slow');
    }
  }
});

test('automatic singing can reach every hook from the factory styles',()=>{
  const all=studio_sets(config);
  assert.equal(all.length,78);

  for(const [on,expected] of [[[],all.filter(set=>!set.later)],[stage_names,all]]) {
    const reachable=new Set();

    for(const name of Object.keys(presets)) {
      const s={...configuration(name),stages:stages(on)};
      for(let seed=0;seed<300;seed++) reachable.add(studio_set({...s,seed}).id);
    }

    assert.deepEqual([...reachable].sort(),expected.map(set=>set.id).sort());
  }
});

test('presets vary the sung lines, leave instrumental space and never retrigger over a phrase',()=>{
  let sparse=0, hook=0;

  for(const name of Object.keys(presets)) {
    for(const seed of [21,71,8123]) {
      const s={...configuration(name),seed};
      assert.equal(s.vocal,'Studio');
      const {lines}=perform(s,64);
      check_gaps(lines);
      assert(new Set(lines.map(e=>e.label)).size>1,name+' repeated one line');
      assert(lines.some((line,i)=>i>0 && line.start-lines[i-1].end>=32),name+' has no two-bar rest');

      for(const delivery of ['Hook','Sparse']) {
        const phrasing=perform({...s,delivery},64).lines;
        check_gaps(phrasing);
        const duration=phrasing.reduce((sum,e)=>sum+e.end-e.start,0);

        if (delivery==='Sparse') {
          sparse+=duration;

        } else {
          hook+=duration;
        }
      }
    }
  }

  assert(sparse>0 && sparse<hook,'Sparse must leave more room than Hook');
});

test('holding a groove keeps evolving the vocal while Composition reproduces the live choices',()=>{
  const {lines,snapshots}=perform(config,48,(step,send)=>{
    if (!step) {
      send({hold:true});
    }
  });

  check_gaps(lines);

  const phrases=snapshots.map((beat,i)=>{
    const heard=lines.filter(e=>(e.step>>7)===i).map(e=>[e.step%128,e.label]);
    const chart=composition_bars(config,structuredClone(beat)).flatMap((bar,b)=>bar.events.filter(e=>e.bus===8).map(e=>[16*b+e.step,e.name]));
    assert.deepEqual(chart,heard);
    return JSON.stringify(heard);
  });

  assert(new Set(phrases).size>1,'Held groove repeated the same vocal pattern');
});

test('a manually cued recording at the end of a phrase is protected until a deliberate retrigger',()=>{
  const take={...config,vocal:'Take',take_steps:23,cut_steps:6};

  for(const retrigger of [false,true]) {
    const {lines}=perform(take,24,(step,send)=>{
      if (!step) {
        send({hold:true});
      }

      if (step===111 || retrigger && step===127) {
        send({vocal_cue:true});
      }
    });

    const after=lines.filter(e=>e.step>=112);
    assert(after.length>=2);
    assert(after[0].start<128 && after[0].end>=135,'Late cue was missed or trimmed at the phrase edge');

    if (retrigger) {
      assert(after[1].start<after[0].end,'A second manual cue should override the first');
    }

    check_gaps(after.slice(retrigger?1:0));
  }
});

test('the recorded stem reaches WAV and a one-bar loop, and muting it restores the exact instrumental',async()=>{
  const input={config,rate:16000,bars:8,mask:256,filter:0};
  const pcm=async wav=>Buffer.from(await wav.arrayBuffer()).subarray(44);

  for(const wav of [render_file(input),render_loop({...input,bars:1})]) {
    const bytes=await pcm(wav);
    let peak=0;
    for(let i=0;i<bytes.length;i+=6) peak=Math.max(peak,Math.abs(bytes.readIntLE(i,3)/8388608));
    assert(peak>.01 && peak<.91,'Expected audible, unclipped vocals');
  }

  const muted=await pcm(render_file({...input,mask:255}));
  const off=await pcm(render_file({...input,config:{...config,vocal:'Off'},mask:511}));
  assert(muted.equals(off),'Muted singer changed the backing track');
});

test('pitch follows the key while time follows the transport',()=>{
  // use a known pitch and a silent tail. measuring pitch and release on the same signal catches resampling that accidentally ties them together.
  const hz=320, rate=48000;
  const source=Float32Array.from({length:88200},(_,i)=>i<44100?Math.sin(2*Math.PI*hz*i/44100):0);

  for(const bpm of [100,122,145]) {
    for(const shift of [-6,-2,0,2,6]) {
      const player=studio_player(rate);
      player.start(source,shift,136,bpm);
      let last=0, changes=0, tail=0;

      for(let i=0;i<rate*1.5;i++) {
        const now=player.run();
        assert(Number.isFinite(now));

        if (i<rate*.8 && now>=0 && last<0) {
          changes++;
        }

        if (Math.abs(now)>.01) {
          tail=i;
        }

        last=now;
      }

      assert(Math.abs(changes/.8-hz*2**(shift/12))<1.3,'Playback detuned at '+bpm);
      assert(Math.abs(tail/rate-136/bpm)<.04,'Phrase length followed pitch at '+shift);
    }
  }
});

test('all studio sets have complete answers, keep pickups and fit short loops',()=>{
  const map=recording_map(), bank=make_bank(44100);
  const ids=new Set();

  for(const set of studio_sets(config)) {
    for(const id of set.ids) {
      ids.add(id);
      assert.equal(Math.round(map[id].steps*44100*15/map[id].bpm),bank.recordings[id].left.length);
    }

    for(const loop_bars of [1,2,4,8]) {
      const s={...config,loop_bars,session_id:set.id};
      const {lines}=perform(s,loop_bars*2);
      const first=lines.filter(l=>l.step<loop_bars*16);
      check_gaps(lines);
      assert(first.length && first.every(l=>l.end<=loop_bars*16));

      // a few songs have no line that fits so short a loop. their hook's last word does.
      if (loop_bars<=2 && set.ids.every(id=>map[id].offset+map[id].steps>16*loop_bars)) {
        assert(set.lines.some(line=>line.endsWith(first[0].label)),set.id);
        continue;
      }

      const clip=set.ids.find(id=>map[id].words===first[0].label && Math.abs(map[id].offset-first[0].start)<1e-4 && Math.abs(map[id].steps+first[0].start-first[0].end)<1e-4);
      assert(clip,set.id+' lost a pickup or cut a word at '+loop_bars+' bars');
      assert.deepEqual(lines.map(l=>l.label),[...first,...first].map(l=>l.label));
    }
  }

  assert.deepEqual([...ids].sort(),Object.keys(bank.recordings).sort());

  for(let tonic=0;tonic<12;tonic++) {
    for(const scale of ['Major','Minor','Dorian','Mixolydian','Phrygian']) {
      for(let seed=0;seed<16;seed++) assert(Math.abs(studio_set({...config,seed,tonic,scale}).shift)<=2);
    }
  }
});

test('a held hook yields an entire phrase to the instruments before its return',()=>{
  const {lines}=perform({...config,session_id:'mind'},40,(step,send)=>{
    if (step===129) {
      send({hold:true});
    }
  });

  const bars=i=>lines.filter(line=>Math.floor(line.step/128)===i);
  assert(bars(1).length>0 && bars(4).length>0);
  assert.equal(bars(3).length,0);
  check_gaps(lines);
});
