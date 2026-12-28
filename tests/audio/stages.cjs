'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,stages,stage_names,configuration,dj_preset,next_track,plan_set,processor_source}=require('#core');

test('in the tools and tests a config starts with every part of the upgrade off, to be named one by one',()=>{
  const off=Object.fromEntries(stage_names.map(name=>[name,false]));
  assert.deepEqual(stages(),off);
  assert.deepEqual(stages(['drop','space']),{...off,drop:true,space:true});

  for(const name in presets) {
    assert.deepEqual(configuration(name).stages,off,name);
    assert.deepEqual(dj_preset({seed:3},name,'All-Nighter').stages,off,name+' in Auto DJ');
  }

  // two configs must not share one switch object.
  const a=configuration(), b=configuration();
  a.stages.drop=true;
  assert.equal(b.stages.drop,false);
  const opening={...configuration('Deep House'),seed:25};
  assert.deepEqual(next_track(opening,plan_set(opening,{interval:60,mode:'All-Nighter'})).stages,off);
});

test('the engine plays every part of the upgrade unless a config marks one off',()=>{
  // the app's own scripts, without the switch-off that tools/core.cjs adds.
  const {read_source}=require('#paths');
  const source=['presets','dj'].map(file=>read_source(file+'.js')).join('\n');
  const app=Function(source+'\nreturn {configuration,dj_preset,next_track,plan_set,stages,dj_source};')();
  const all=Object.fromEntries(stage_names.map(name=>[name,true]));

  for(const name in presets) {
    assert.deepEqual(app.configuration(name).stages,all,name);
    assert.deepEqual(app.dj_preset({seed:3},name,'All-Nighter').stages,all,name+' in Auto DJ');
  }

  assert.deepEqual(app.stages(),all);
  // the worklet and the export worker are built from this text.
  assert(app.dj_source().includes('stage_default='+JSON.stringify(stage_names)));
  // a config that says nothing about the parts plays them all, and a part is left out only where it is marked false.
  const {create_houser,make_bank,make_score,vocal_key}=require('#core');
  const rate=16000, bank=make_bank(rate);

  const take=config=>{
    const engine=create_houser(rate,config,()=>{},bank), frames=Math.round(6*rate*240/config.bpm);
    const L=new Float32Array(frames), R=new Float32Array(frames);
    engine.render(L,R);
    return L;
  };

  const {stages:_,...bare}={...configuration('Piano House'),seed:21};
  const full=take({...bare,stages:stages(stage_names)});
  assert.deepEqual(take(bare),full);
  assert.deepEqual(take({...bare,stages:{}}),full);
  assert.notDeepEqual(take({...bare,stages:{space:false}}),full);
  assert.notDeepEqual(take({...bare,stages:stages([])}),full);
  // the same rule in the score and in the vocal's key.
  const hits=config=>{ const out=[]; const score=make_score(config,(...hit)=>out.push(hit.slice(0,5).join()),()=>{},()=>{}); for(let i=0;i<32*16;i++) score.play_step(); return out; };
  assert.deepEqual(hits(bare),hits({...bare,stages:stages(stage_names)}));
  assert.notDeepEqual(hits(bare),hits({...bare,stages:stages([])}));
  // some key in which the chosen recording would have to be shifted.
  const sung=[...Array(12).keys()].map(tonic=>({...bare,vocal:'Studio',tonic})).find(c=>vocal_key(c).tonic!==c.tonic);
  assert(sung,'no key moves the song');
  const named=vocal_key({...sung,stages:stages(stage_names)});
  assert.deepEqual([vocal_key(sung).tonic,vocal_key(sung).session_id],[named.tonic,named.session_id]);
  assert.equal(vocal_key({...sung,stages:{vocalkey:false}}).tonic,sung.tonic);
});

test('the worklet source can build a config with its switches',()=>{
  let Processor;
  class AudioWorkletProcessor { port={postMessage() {}}; }
  const scope=Function('sampleRate','registerProcessor','AudioWorkletProcessor',processor_source()+'\nreturn {configuration,stage_names};')(48000,(_,ctor)=>{Processor=ctor;},AudioWorkletProcessor);
  assert(Processor);
  assert.deepEqual(Object.keys(scope.configuration('Garage').stages),stage_names);
  assert.deepEqual(scope.stage_names,stage_names);
});

test('the worklet source alone plays an Auto DJ set with every switch on',()=>{
  // nothing but the worklet's own text is in scope here, as in the browser: a function left out of the list fails this test and nothing else.
  let Processor;
  const posts=[];
  class AudioWorkletProcessor { port={postMessage(data) { posts.push(data); }}; }
  const rate=16000;
  Function('sampleRate','registerProcessor','AudioWorkletProcessor','currentTime',processor_source())(rate,(_,ctor)=>{Processor=ctor;},AudioWorkletProcessor,0);
  const core=require('#core');

  for(const name of ['Deep House','Tech House']) {
    const config={...configuration(name),seed:71,stages:stages(stage_names)};
    const node=new Processor({processorOptions:{config,bank:core.make_bank(rate,core.studio_bank(),true)}});
    node.port.onmessage({data:{dj:plan_set(config,{},{interval:60,mode:'All-Nighter'})}});
    const L=new Float32Array(128), R=new Float32Array(128), frames=Math.round(66*rate*240/config.bpm);
    let changed=false, sound=0;

    for(let at=0;at<frames;at+=128) {
      node.process([],[[L,R]]);
      for(let i=0;i<128;i++) { assert(Number.isFinite(L[i]) && Number.isFinite(R[i]),name+' at '+(at+i)); sound+=L[i]*L[i]; }

      while(posts.length) {
        const data=posts.shift();

        if (data.restored) {
          changed=true;
        }

        node.port.onmessage({data:{ack:true}});
      }
    }

    assert(sound>0 && changed,name+(changed?' is silent':' never changed track'));
  }
});

test('a live engine that opens with Auto\'s plan keeps its first track to the pace, like every later one',()=>{
  let Processor;
  const posts=[];
  class AudioWorkletProcessor { port={postMessage(data) { posts.push(data); }}; }
  const rate=8000, core=require('#core');
  Function('sampleRate','registerProcessor','AudioWorkletProcessor','currentTime',processor_source())(rate,(_,ctor)=>{Processor=ctor;},AudioWorkletProcessor,0);
  const config={...configuration('Deep House'),seed:25,stages:stages(stage_names)}, bars=core.set_bars(config.bpm,30);
  assert.equal(bars,16);
  const node=new Processor({processorOptions:{config,bank:core.make_bank(rate,core.studio_bank(config),true),opening:{mask:511,filter:0,dj:plan_set(config,{},{interval:30,mode:'All-Nighter'})}}});
  const L=new Float32Array(128), R=new Float32Array(128), sections=new Set();
  let changed=0;

  for(let at=0;!changed && at<24*rate*240/config.bpm;at+=128) {
    node.process([],[[L,R]]);

    while(posts.length) {
      const data=posts.shift();

      if (data.restored) {
        changed=at;

      } else if (data.section) {
        sections.add(data.section);
      }

      node.port.onmessage({data:{ack:true}});
    }
  }

  // the next track arrives on the bar line after the sixteenth bar, and half a minute has no room for a breakdown.
  assert(Math.abs(changed/(rate*240/config.bpm)-bars)<.1,'the first track ran '+changed/(rate*240/config.bpm)+' bars');
  assert.deepEqual([...sections],['Groove','Hook']);
});

// ---- stage 1, "drop": everything below runs with that one switch on.
const {make_score,with_modes,create_houser,make_bank,composition_bars}=require('#core');
const drop_on=(name,seed)=>({...configuration(name),seed,stages:stages(['drop'])});

function play(config,count,control) {
  const bars=[];
  let step=0;

  const score=with_modes(make_score(config,(sound,bus,level,pan=0,note=0)=>{
    bars.at(-1).hits.push({sound,bus,level,note,at:step%16});
  },()=>{},info=>{
    if (!info.beat) {
      bars.push({section:info.section,bass:info.bass,groove:info.groove,revision:info.revision,mixing:false,hits:[]});
    }

    if (info.dj?.mixing) {
      bars.at(-1).mixing=true;
    }
  }));

  if (control) {
    score.control(control);
  }

  for(;step<count*16;step++) score.play_step();
  return bars;
}

test('drop stage: the opening brings its layers in and the hook completes them',()=>{
  for(const name in presets) {
    for(const seed of [21,71,8123]) {
      const bars=play(drop_on(name,seed),16), label=name+' seed '+seed;
      const first=bus=>bars.findIndex(b=>b.hits.some(h=>h.bus===bus))+1;
      assert.equal(first(0),1,label+' kick');
      assert.equal(first(1),3,label+' clap');
      assert.equal(first(4),5,label+' bass');
      assert.equal(first(5),3,label+' chords');
      assert(first(6)>=9 && first(6)<=12,label+' lead enters in bar '+first(6)+', not with the hook');
      const strokes=b=>b.hits.filter(h=>h.bus<4).length;
      assert(strokes(bars[0])<strokes(bars[8]),label+' opening as busy as the hook');
    }
  }
});

test('drop stage: every build rises into a gap, and the gap is not always the same',()=>{
  const gaps=new Set();

  for(const name in presets) {
    for(const seed of [21,71,8123,9,40]) {
      const bars=play(drop_on(name,seed),40), label=name+' seed '+seed;
      const drop=bars.findIndex(b=>b.section==='Drop');
      assert(drop===24 || drop===32,label+' first drop at bar '+(drop+1));
      const build=bars.slice(drop-4,drop);
      assert(build.every(b=>b.section==='Build'),label);
      assert(build[0].hits.some(h=>h.sound==='Riser' && h.at===0),label+' missing the long riser');
      const weight=b=>b.hits.filter(h=>h.bus<4 && h.sound!=='Riser' && h.sound!=='Rise').reduce((sum,h)=>sum+h.level,0);
      assert(weight(build[3])>1.5*weight(build[0]),label+' roll does not grow');
      assert(weight(build[2])>weight(build[0]),label+' roll does not grow');
      const last=Math.max(...build[3].hits.map(h=>h.at));
      assert(last<12,label+' no gap before the drop');
      gaps.add((last<8?'half ':'beat ')+build[3].hits.filter(h=>h.sound==='Snare').map(h=>h.at).join());
      const down=bars[drop];
      assert(down.hits.some(h=>h.at===0 && h.bus===0),label+' missing kick');
      assert(down.hits.some(h=>h.bus===4 && h.note%12===down.bass),label+' missing bass root');
      assert(down.hits.some(h=>h.sound==='Ride'),label+' drop opens without its top layer');
    }
  }

  assert([...gaps].some(g=>g.startsWith('half')) && [...gaps].some(g=>g.startsWith('beat')));
  assert([...gaps].some(g=>g.endsWith('0,3,6,8,11')),'no closing figure in the panel');
});

test('drop stage: each drop plays something the hook and the bars before it did not',()=>{
  for(const name in presets) {
    for(const seed of [21,71,8123]) {
      const bars=play(drop_on(name,seed),88), label=name+' seed '+seed;
      let drops=0;

      for(let b=16;b<bars.length-8;b++) {
        if (bars[b].section!=='Drop' || bars[b-1].section==='Drop') {
          continue;
        }

        drops++;
        const parts=list=>new Set(list.flatMap(bar=>bar.hits.filter(h=>h.bus>=4 && h.bus<=6).map(h=>h.bus+':'+h.sound+':'+h.note)));
        const before=parts(bars.slice(b-16,b).filter(bar=>bar.groove===bars[b].groove));
        const fresh=half=>[...parts(bars.slice(b+4*half,b+4+4*half))].filter(k=>!before.has(k));
        assert(fresh(0).length,label+' drop at bar '+(b+1)+' repeats the hook');
      }

      assert(drops,label);
      // a Classic drop saves the octave on the riff for its second half.
      const classic=play({...drop_on(name,seed),drop_style:'Classic'},64), at=classic.findIndex(b=>b.section==='Drop');
      const lead=from=>new Set(classic.slice(from,from+4).flatMap(bar=>bar.hits.filter(h=>h.bus===6).map(h=>h.sound+':'+h.note)));
      const opening=lead(at);
      assert([...lead(at+4)].some(k=>!opening.has(k)),label+' nothing new in drop bar 5');
    }
  }
});

test('drop stage: every phrase that keeps its drums ends with a fill, calm presets included',()=>{
  for(const name in presets) {
    const kinds=new Set();

    for(const seed of [21,71,8123]) {
      const bars=play(drop_on(name,seed),72);

      for(let b=7;b<bars.length;b+=8) {
        if (bars[b].section==='Build' || bars[b].section==='Break') {
          continue;
        }

        const tail=bar=>bar.hits.filter(h=>h.bus<4 && h.at>=8).map(h=>h.sound+h.at).sort().join();
        assert.notEqual(tail(bars[b]),tail(bars[b-2]),name+' seed '+seed+' bar '+(b+1)+' ends like any other bar');
        kinds.add(tail(bars[b]));
      }
    }

    assert(kinds.size>=3,name+' has '+kinds.size+' phrase endings');
  }
});

test('drop stage: Auto DJ never mixes over a drop, and the note display still matches',()=>{
  for(const mode of ['All-Nighter','Party','Beach','Club']) {
    for(const seed of [96,97,98]) {
      const config={...dj_preset({seed},Object.keys(presets)[seed%4],mode),seed,stages:stages(['drop'])};
      const bars=play(config,96,{dj:{interval:60,mode}}), label=mode+' seed '+seed;
      const drops=bars.filter(b=>b.section==='Drop');
      assert(drops.length>=16,label+' has '+drops.length+' drop bars');
      assert(!drops.some(b=>b.mixing),label+' mixes over a drop');
      // a track of about a minute is 32 bars, and its drop follows the opening groove.
      assert.equal(bars.findIndex(b=>b.section==='Drop'),16,label);
    }
  }

  for(const name in presets) {
    const config=drop_on(name,23), events=[], beats=[];
    let step=0;

    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
      events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
    },()=>{},info=>beats.push(structuredClone(info)));

    for(;step<9*128;step++) score.play_step();

    for(let i=0;i<9;i++) {
      const plan=composition_bars(configuration(),beats[i*32+19]);
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,...e})=>e));
      assert.deepEqual(plan.map(b=>b.events),played,name+' phrase '+(i+1)+' / '+beats[i*32].section);
    }

    assert.deepEqual(composition_bars(config).map(b=>b.events),Array.from({length:8},(_,b)=>events.filter(e=>e.bar===b).map(({bar,...e})=>e)),name+' opening');
  }
});

test('drop stage: the audio opens under the drop and the build climbs to it',()=>{
  const rate=16000, bank=make_bank(rate);

  for(const name of ['Deep House','Melodic House','Bass House']) {
    // one mixer for all three, so that the test is about the form.
    const config={...drop_on(name,21),mix:{kick:88,clap:80,hats:76,perc:74,bass:85,chords:82,lead:76,pad:68,voice:83}}, sections=[];

    const engine=create_houser(rate,config,m=>{
      if (m.section && m.beat===0) {
        sections.push(m.section);
      }
    },bank);

    const bar_frames=Math.round(rate*240/config.bpm), L=new Float32Array(bar_frames*44), R=new Float32Array(L.length);
    for(let at=0;at<L.length;at+=128) engine.render(L.subarray(at,at+128),R.subarray(at,at+128));

    const power=(from,to)=>{
      let sum=0;
      for(let i=Math.round(from*bar_frames);i<Math.round(to*bar_frames);i++) sum+=L[i]*L[i]+R[i]*R[i];
      return sum/(to-from);
    };

    const drop=sections.indexOf('Drop');
    assert(drop>0 && drop+8<=44,name);
    assert(power(drop,drop+8)>1.5*power(0,8),name+' opens as loud as its drop');
    const halves=bar=>Math.max(power(bar,bar+.5),power(bar+.5,bar+1));
    assert(halves(drop-1)>2.5*halves(drop-4),name+' build does not climb');
    assert(power(drop,drop+.25)>10*power(drop-.25,drop),name+' no gap before the downbeat');
    let peak=0;
    for(let i=0;i<L.length;i++) peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
    assert(peak<0.91,name+' peak '+peak);
  }
});

// ---- stage 2, "master": the output chain.
const {make_master,render_file,render_loop,loudness}=require('#core');
const master_on=(name,seed,extra=[])=>({...configuration(name),seed,stages:stages(['master',...extra])});
const ceiling=10**(-1.2/20);

test('master stage: every style has a loudness target and a measured gain',()=>{
  assert.deepEqual(Object.keys(loudness),Object.keys(presets));

  for(const [name,[target,gain]] of Object.entries(loudness)) {
    assert(target===({'Tropical House':-12}[name]??target) && target>=-12 && target<=-10,name);
    assert(Number.isFinite(gain) && gain>-6 && gain<12,name+' gain '+gain);
  }
});

test('master stage: the limiter holds its ceiling on hostile input and passes quiet audio untouched',()=>{
  const rate=48000, n=rate*2;
  let seed=7;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648);

  for(const drive of [1,4]) {
    const chain=make_master(rate), L=new Float32Array(n), R=new Float32Array(n);
    chain.start(drive);

    for(let i=0;i<n;i++) {
      const burst=(i%9000)<700?1:.05;
      L[i]=burst*(1.6*Math.sin(2*Math.PI*52*i/rate)+.5*noise())+(i%12345===0?3:0);
      R[i]=burst*1.3*Math.sin(2*Math.PI*11000*i/rate+1)-(i%7777===0?2.5:0);
    }

    // uneven calls must not matter.
    for(let at=0;at<n;) { const to=Math.min(n,at+1+(at*7)%301); chain.run(L,R,at,to,drive); at=to; }
    let peak=0, between=0;

    for(let i=3;i<n;i++) {
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
      between=Math.max(between,Math.abs(9*(L[i-1]+L[i-2])-L[i]-L[i-3])/16,Math.abs(9*(R[i-1]+R[i-2])-R[i]-R[i-3])/16);
    }

    assert(peak<=ceiling*1.0001,'sample peak '+peak+' at drive '+drive);
    assert(between<=ceiling*1.02,'peak between samples '+between+' at drive '+drive);
    assert(chain.reduction().limiter>6);
  }

  const chain=make_master(rate), L=new Float32Array(4800), R=new Float32Array(4800);
  const tone=i=>.02*Math.sin(2*Math.PI*440*i/rate);
  for(let i=0;i<L.length;i++) { L[i]=tone(i); R[i]=-tone(i); }
  chain.run(L,R,0,L.length,1);
  assert(chain.latency>=Math.round(rate*.003) && chain.latency<Math.round(rate*.004));

  for(let i=chain.latency;i<L.length;i++) {
    assert(Math.abs(L[i]-tone(i-chain.latency))<2e-6 && Math.abs(R[i]+tone(i-chain.latency))<2e-6,'quiet audio changed at '+i);
  }

  assert.equal(chain.reduction().limiter,0);
});

test('master stage: louder and denser under the ceiling, bass in the middle, same result at any block size',()=>{
  const rate=16000, bank=make_bank(rate);

  function take(config,bars,sizes=[128]) {
    const engine=create_houser(rate,config,()=>{},bank);
    const frames=Math.round(bars*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);

    for(let at=0,k=0;at<frames;k++) {
      const to=Math.min(frames,at+sizes[k%sizes.length]);
      engine.render(L.subarray(at,to),R.subarray(at,to));
      at=to;
    }

    return {L,R,frames,engine};
  }

  for(const name of ['Deep House','Bass House','Melodic House']) {
    const bars=12, on=take(master_on(name,21),bars), off=take({...configuration(name),seed:21},bars);
    assert.deepEqual(take(master_on(name,21),bars,[1,7,128,333,64]).L,on.L,name+' depends on the block size');
    let peak=0, power_on=0, power_off=0, fourth_on=0, fourth_off=0;

    // side against middle below about 50 Hz, by four one-pole low-passes each.
    const pole=1-Math.exp(-2*Math.PI*50/rate), low=()=>{
      const z=[0,0,0,0];
      return x=>{ for(let k=0;k<4;k++) x=z[k]+=pole*(x-z[k]); return x*x; };
    };

    const [side_on,middle_on,side_off,middle_off]=[low(),low(),low(),low()];
    let side=0,middle=0,side_was=0,middle_was=0;

    for(let i=0;i<on.frames;i++) {
      peak=Math.max(peak,Math.abs(on.L[i]),Math.abs(on.R[i]));
      power_on+=on.L[i]**2+on.R[i]**2;
      power_off+=off.L[i]**2+off.R[i]**2;
      fourth_on+=on.L[i]**4+on.R[i]**4;
      fourth_off+=off.L[i]**4+off.R[i]**4;
      side+=side_on(on.L[i]-on.R[i]);
      middle+=middle_on(on.L[i]+on.R[i]);
      side_was+=side_off(off.L[i]-off.R[i]);
      middle_was+=middle_off(off.L[i]+off.R[i]);
    }

    assert(peak<=ceiling*1.0001,name+' peak '+peak);

    if (loudness[name][0]===-11) {
      assert(power_on>1.1*power_off,name+' is no louder: '+(10*Math.log10(power_on/power_off)).toFixed(2)+' dB');
    }

    // kurtosis falls when the tallest peaks are brought toward the body.
    assert(fourth_on/power_on**2<fourth_off/power_off**2,name+' is no denser');
    // the bass was already centred; the chain must keep it there.
    assert(side<2.5e-4*middle && side_was<1e-4*middle_was,name+' has bass at the sides: '+(10*Math.log10(side/middle)).toFixed(1)+' dB, was '+(10*Math.log10(side_was/middle_was)).toFixed(1));
    assert(on.engine.latency>0 && off.engine.latency===0);
  }
});

test('master stage: exports and loops stay on the grid despite the limiter delay',async()=>{
  const rate=16000;

  const samples=async blob=>{
    const data=Buffer.from(await blob.arrayBuffer()).subarray(44), out=new Float64Array(data.length/6);
    for(let i=0;i<out.length;i++) out[i]=data.readIntLE(i*6,3)/8388608;
    return out;
  };

  // the kick alone: its first frame above the noise marks the downbeat.
  const onset=x=>x.findIndex(v=>Math.abs(v)>.01);

  for(const name of ['Tech House','Piano House']) {
    const plain={...configuration(name),seed:5}, staged=master_on(name,5);
    const file=config=>samples(render_file({config,rate,bars:2,mask:1,filter:0}));
    const loop=config=>samples(render_loop({config,rate,bars:1,mask:1,filter:0}));
    const [a,b,c,d]=[await file(plain),await file(staged),await loop(plain),await loop(staged)];
    assert.equal(b.length,a.length,name+' export length');
    assert(Math.abs(onset(b)-onset(a))<=2,name+' export starts '+(onset(b)-onset(a))+' frames late');
    assert.equal(d.length,c.length,name+' loop length');
    assert(Math.abs(onset(d)-onset(c))<=2,name+' loop starts '+(onset(d)-onset(c))+' frames late');
  }
});

// ---- stage 3, "groove".
const {make_drums}=require('#core');
const groove_on=(name,seed,extra=[])=>({...configuration(name),seed,stages:stages(['groove',...extra])});

test('groove stage: extra drum takes are built only on request and differ from the first',()=>{
  const rate=16000, plain=make_drums(rate), full=make_drums(rate,true);
  assert(!Object.keys(plain).some(name=>name.includes('~')));
  assert(plain.Knock.length>0);

  for(const name of ['Closed','Open','Shaker','SoftClap','ClassicClap','HardClap','JackClap','LowConga','HighConga']) {
    assert.deepEqual(full[name],plain[name],name+' changed when takes were added');

    for(let take=1;take<4;take++) {
      const other=full[name+'~'+take];
      assert.equal(other.length,plain[name].length,name);
      assert.notDeepEqual(other,plain[name],name+' take '+take+' is a copy');
    }
  }
});

test('groove stage: swing keeps its share of the beat at any tempo, and strokes are weighted by place',()=>{
  for(const name of ['Deep House','Garage','Afro House']) {
    const share=(config,bpm)=>{
      const lags=[[],[]];
      let step=0;

      const score=make_score({...config,bpm},(sound,bus,level,pan,note,gate,lag=0)=>{
        if (sound==='Closed') {
          lags[step%2].push(lag);
        }
      },()=>{},()=>{});

      for(;step<32*16;step++) score.play_step();
      const mid=list=>list.sort((a,b)=>a-b)[list.length>>1];
      return 100*(mid(lags[1])-(lags[0].length?mid(lags[0]):0))/(30/bpm);
    };

    const on=groove_on(name,21), off={...configuration(name),seed:21};
    assert(Math.abs(share(on,112)-share(on,132))<.35,name+' swing moves with tempo: '+share(on,112)+' and '+share(on,132));
    assert(Math.abs(share(off,112)-share(off,132))>.5,name);
    // drum strokes carry a weight in the note slot; kicks and effects do not.
    const weights=new Set();
    let step=0;

    const score=make_score(on,(sound,bus,level,pan=0,note=0)=>{
      if (sound==='Closed' || sound==='Open') {
        weights.add(Math.round(note*20)/20);
      }

      if (sound.endsWith('Kick')) {
        assert.equal(note,0);
      }
    },()=>{},()=>{});

    for(;step<16*16;step++) score.play_step();
    assert(weights.size>=3 && !weights.has(0),name+' hat weights '+[...weights]);
  }
});

test('groove stage: every track writes its own percussion phrase, clear of the kick and clap',()=>{
  for(const name in presets) {
    const phrases=new Set();

    for(let seed=0;seed<24;seed++) {
      const bars=play(groove_on(name,seed),12), strokes=[];

      for(const b of [8,9]) {
        for(const h of bars[b].hits) {
          if (h.bus===3 && /Conga|Rim|Clave|Cowbell/.test(h.sound) && h.note>0) {
            strokes.push((b-8)*16+h.at);
          }
        }
      }

      assert(strokes.length>=3,name+' seed '+seed+' has '+strokes.length+' strokes');
      phrases.add(strokes.join());
    }

    assert(phrases.size>=16,name+' has '+phrases.size+' phrases in 24 seeds');
  }
});

test('groove stage: the note display matches, claps are stereo, and renders do not depend on block size',()=>{
  for(const name of ['Deep House','Afro House','Tech House']) {
    const config=groove_on(name,23,['drop']), events=[], beats=[];
    let step=0;

    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
      events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
    },()=>{},info=>beats.push(structuredClone(info)));

    for(;step<6*128;step++) score.play_step();

    for(let i=0;i<6;i++) {
      const plan=composition_bars(configuration(),beats[i*32+19]);
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,...e})=>e));
      assert.deepEqual(plan.map(b=>b.events),played,name+' phrase '+(i+1));
    }
  }

  const rate=16000, bank=make_bank(rate,undefined,true);

  const take=(config,mask,sizes)=>{
    const engine=create_houser(rate,config,()=>{},bank);
    engine.control({mask});
    const frames=Math.round(6*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
    for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
    return {L,R};
  };

  const match=({L,R})=>{
    let lr=0,ll=0,rr=0;
    for(let i=0;i<L.length;i++) { lr+=L[i]*R[i]; ll+=L[i]*L[i]; rr+=R[i]*R[i]; }
    return lr/Math.sqrt(ll*rr);
  };

  const on=take(groove_on('Piano House',21),2,[128]), off=take({...configuration('Piano House'),seed:21},2,[128]);
  assert(match(off)>.98 && match(on)<.9,'clap left/right match '+match(on).toFixed(3)+', was '+match(off).toFixed(3));
  assert.deepEqual(take(groove_on('Piano House',21),511,[5,128,77,1024]).L,take(groove_on('Piano House',21),511,[128]).L);
});

// ---- stage 4, "sound".
const {make_voices,make_chorus}=require('#core');

{
  const rate=48000, bank=make_bank(rate), step=rate*60/124/4;

  // second-order high-pass, for "how much of this is above 6 kHz".
  const above=hz=>{
    const w=2*Math.PI*hz/rate, a=Math.sin(w)/1.414, c=Math.cos(w), b0=(1+c)/2/(1+a), b1=-(1+c)/(1+a), a1=-2*c/(1+a), a2=(1-a)/(1+a);
    let x1=0,x2=0,y1=0,y2=0;
    return x=>{ const y=b0*x+b1*x1+b0*x2-a1*y1-a2*y2; x2=x1; x1=x; y2=y1; y1=y; return y; };
  };

  const note=(name,bus,on,accent,key,steps=4,cut=6000)=>{
    const voices=make_voices(rate,bank,on), top=above(cut), out=new Float64Array(Math.round(step*steps));
    voices.hit(name,bus,.5,0,key,steps-1,0,accent,false,step);
    let all=0, high=0;
    for(let i=0;i<out.length;i++) { voices.run(.5); const x=out[i]=voices.bus_l[bus], y=top(x); all+=x*x; high+=y*y; }
    return {out,share:high/all,level:all};
  };

  test('sound stage: off leaves every patch as it was; on, a harder note is brighter',()=>{
    for(const name of ['Tines','Piano','Stab','Saw','Pluck','Strings']) {
      assert.deepEqual(note(name,5,false,.8,62).out,(()=>{
        const voices=make_voices(rate,bank), out=new Float64Array(Math.round(step*4));
        voices.hit(name,5,.5,0,62,3,0,.8,false,step);
        for(let i=0;i<out.length;i++) { voices.run(.5); out[i]=voices.bus_l[5]; }
        return out;
      })());

      const soft=note(name,5,true,.45,62), hard=note(name,5,true,.9,62), before=note(name,5,false,.9,62);
      assert(hard.share>1.6*soft.share,name+' hard '+hard.share+' soft '+soft.share);
      assert(hard.share>1.5*before.share,name+' is no brighter than before');
      // the patch keeps its weight: within 2 dB of the old level.
      assert(Math.abs(10*Math.log10(hard.level/before.level))<2,name+' level moved');
    }

    for(const name of ['Stab','Saw']) assert(note(name,5,true,.9,62).share>.02,name+' has little above 6 kHz');
  });

  test('sound stage: bass notes gain harmonics a small speaker can play, at the same pitch and weight',()=>{
    let most=0;

    for(const name of ['Velvet','Sub','Rubber','Pick']) {
      const off=note(name,4,false,.6,31,4,110), on=note(name,4,true,.6,31,4,110);
      assert(on.share>1.25*off.share,name+' above 110 Hz: '+on.share+' was '+off.share);
      assert(Math.abs(10*Math.log10(on.level/off.level))<1.5,name+' level moved');
      most=Math.max(most,on.share);
    }

    // 'organ' on the bass bus plays the BassOrgan patch, which was already the richest bass: it gains the same layer, and stays the richest.
    const off=note('Organ',4,false,.6,31,4,110), on=note('Organ',4,true,.6,31,4,110);
    assert(on.share>1.04*off.share && on.share>most,'Organ above 110 Hz: '+on.share+' was '+off.share);
    assert(Math.abs(10*Math.log10(on.level/off.level))<1.5,'Organ level moved');
  });

  test('sound stage: on the acid line an accent closes faster and a run of accents climbs',()=>{
    const line=(on,accents)=>{
      const voices=make_voices(rate,bank,on), shares=[];

      for(const accent of accents) {
        const top=above(1500);
        voices.hit('Acid',4,.5,0,38,1,0,accent,false,step);
        let all=0, high=0, late=0;

        for(let i=0;i<step*2;i++) {
          voices.run(.6);
          const x=voices.bus_l[4], y=top(x);
          all+=x*x;
          high+=y*y;

          if (i>step) {
            late+=y*y;
          }
        }

        shares.push({share:high/all,late:late/high});
      }

      return shares;
    };

    const on=line(true,[.5,.5,.8,.8,.8,.5]), off=line(false,[.5,.5,.8,.8,.8,.5]);
    assert(on[3].share>on[2].share*1.05 && on[4].share>on[3].share*1.03,'accents do not climb: '+on.map(x=>x.share.toFixed(3)));
    assert(Math.abs(off[3].share/off[2].share-1)<.03,'the old line already climbed');
    assert(on[2].late<off[2].late,'the accent does not close sooner');
    assert(Math.abs(on[5].share/off[5].share-1)<.25,'a plain note after the run changed');
  });

  test('sound stage: the chorus widens chords, keeps mono level, and voices are not added',()=>{
    const chorus=make_chorus(rate);
    let dry=0, mono=0, lr=0, ll=0, rr=0;

    for(let i=0;i<rate*4;i++) {
      const x=Math.sin(2*Math.PI*220*i/rate)+.5*Math.sin(2*Math.PI*554.4*i/rate)+.3*Math.sin(2*Math.PI*1318*i/rate);
      chorus.run(x);
      const l=.84*x+.5*chorus.out[0], r=.84*x+.5*chorus.out[1];
      dry+=x*x;
      mono+=(l+r)*(l+r)/4;
      lr+=l*r;
      ll+=l*l;
      rr+=r*r;
    }

    assert(Math.abs(10*Math.log10(mono/dry))<1.5,'mono level moved '+10*Math.log10(mono/dry));
    assert(lr/Math.sqrt(ll*rr)<.97,'the sides are still alike');
    const small=16000, small_bank=make_bank(small);

    const play=(config,sizes)=>{
      const engine=create_houser(small,config,()=>{},small_bank);
      const frames=Math.round(10*small*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
      for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
      return {L,stats:engine.stats()};
    };

    const on={...configuration('Garage'),seed:21,stages:stages(['sound'])}, off={...configuration('Garage'),seed:21};
    const a=play(on,[128]), b=play(off,[128]);
    assert.deepEqual(a.stats,b.stats);
    assert.notDeepEqual(a.L,b.L);
    assert.deepEqual(play(on,[7,128,301,1024]).L,a.L);
  });
}

// ---- stage 5, "space".
const {make_room,make_plate,make_throw}=require('#core');

test('space stage: the room and the plate have unrelated sides, and the plate can ring for over three seconds',()=>{
  const rate=32000;

  const tail=(step,seconds)=>{
    let seed=1, ll=0, rr=0, lr=0, e=0;
    const env=[];

    for(let i=0;i<rate*seconds;i++) {
      seed^=seed<<13;
      seed^=seed>>>17;
      seed^=seed<<5;
      const [l,r]=step(i<rate*.25?(seed|0)/2147483648*.3:0);
      assert(Number.isFinite(l) && Number.isFinite(r));

      if (i>rate*.03) {
        ll+=l*l;
        rr+=r*r;
        lr+=l*r;
      }

      e+=l*l+r*r;

      if (i%320===319) {
        env.push(e);
        e=0;
      }
    }

    for(let i=env.length-2;i>=0;i--) env[i]+=env[i+1];
    let k=26;
    while(k<env.length-1 && 10*Math.log10(env[k]/env[26])>-20) k++;
    return {match:lr/Math.sqrt(ll*rr),seconds:(k-26)*.03,left:env[env.length-1]/env[26]};
  };

  const room=make_room(rate), plate=make_plate(rate), short=make_plate(rate);
  room.decay(1.15);
  const a=tail(x=>{ room.run(x); return room.out; },5), b=tail(x=>{ plate.run(x,.74); return plate.out; },10);
  const c=tail(x=>{ short.run(x,.52); return short.out; },10);
  assert(Math.abs(a.match)<.15 && Math.abs(b.match)<.15,'sides match: '+a.match+' '+b.match);
  assert(a.seconds>.6 && a.seconds<1.6,'room '+a.seconds);
  assert(b.seconds>3 && b.seconds<4.6,'long plate '+b.seconds);
  assert(c.seconds>1.2 && c.seconds<2.4,'short plate '+c.seconds);
  assert(a.left<1e-6 && b.left<1e-3,'a tail does not die away');
});

test('space stage: the throw delay answers a quarter note later, then on the other side',()=>{
  const rate=32000, step=rate*15/120, delay=make_throw(rate);
  delay.time(step);
  const peaks=[[0,0],[0,0]];

  for(let i=0;i<step*9;i++) {
    delay.run(i<64?Math.sin(i*.4):0);

    for(const side of [0,1]) {
      if (Math.abs(delay.out[side])>peaks[side][0]) {
        peaks[side]=[Math.abs(delay.out[side]),i];
      }
    }
  }

  assert(Math.abs(peaks[0][1]-step*4)<120,'left answers at '+peaks[0][1]/step);
  assert(Math.abs(peaks[1][1]-step*8)<240,'right answers at '+peaks[1][1]/step);
});

test('space stage: kick and bass come down, narrow styles widen, and renders do not depend on block size',()=>{
  const rate=16000, bank=make_bank(rate);

  const play=(config,mask,sizes,bars=10)=>{
    const engine=create_houser(rate,config,()=>{},bank);
    engine.control({mask});
    const frames=Math.round(bars*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
    for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
    let mid=0, side=0;
    for(let i=0;i<frames;i++) { assert(Number.isFinite(L[i])); mid+=(L[i]+R[i])**2; side+=(L[i]-R[i])**2; }
    return {L,R,mid,side,stats:engine.stats()};
  };

  for(const name of ['Tech House','Acid House','Deep House']) {
    const off={...configuration(name),seed:21}, on={...off,stages:stages(['space'])};
    const kick=10*Math.log10(play(on,1,[128],4).mid/play(off,1,[128],4).mid);
    assert(kick<-1.5 && kick>-4,name+' kick moved '+kick.toFixed(2)+' dB');
    const a=play(on,511,[128]), b=play(off,511,[128]);
    assert.deepEqual(a.stats,b.stats);

    if (name!=='Deep House') {
      assert(a.side/a.mid>1.5*b.side/b.mid,name+' is no wider: '+a.side/a.mid+' was '+b.side/b.mid);
    }

    assert.deepEqual(play(on,511,[9,128,333,2048]).L,a.L);
  }
});

test('space stage: the output chain clips short peaks, so the limiter takes a few dB instead of ducking the mix',()=>{
  const rate=48000, n=rate*2;

  const hostile=()=>{
    let seed=7;
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648);
    const L=new Float32Array(n), R=new Float32Array(n);

    for(let i=0;i<n;i++) {
      const burst=(i%9000)<700?1:.05;
      L[i]=burst*(1.6*Math.sin(2*Math.PI*52*i/rate)+.5*noise())+(i%12345===0?3:0);
      R[i]=burst*1.3*Math.sin(2*Math.PI*11000*i/rate+1)-(i%7777===0?2.5:0);
    }

    return [L,R];
  };

  for(const drive of [1,4]) {
    const chain=make_master(rate,true), [L,R]=hostile();
    chain.start(drive);
    // uneven calls must not matter.
    for(let at=0;at<n;) { const to=Math.min(n,at+1+(at*7)%301); chain.run(L,R,at,to,drive); at=to; }
    let peak=0, between=0;

    for(let i=3;i<n;i++) {
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
      between=Math.max(between,Math.abs(9*(L[i-1]+L[i-2])-L[i]-L[i-3])/16,Math.abs(9*(R[i-1]+R[i-2])-R[i]-R[i-3])/16);
    }

    assert(peak<=ceiling*1.0001,'sample peak '+peak+' at drive '+drive);
    assert(between<=ceiling*1.02,'peak between samples '+between+' at drive '+drive);
    // the clipper's top is 3 dB over the ceiling.
    // a clipped 11 kHz tone peaks higher between its samples, which is still the limiter's to hold.
    // the chain without the knee takes 10 and 20 dB off this input.
    const depth=chain.reduction().limiter;
    assert(depth>2 && depth<(drive===1?4:6),'limiter took '+depth+' dB at drive '+drive);
    const whole=make_master(rate,true), [L2,R2]=hostile();
    whole.start(drive);
    whole.run(L2,R2,0,n,drive);
    assert.deepEqual(L2,L);
    assert.deepEqual(R2,R);
  }

  // below the knee, 3 dB under the ceiling, a sample leaves as it came. the tone is also under the glue compressor's threshold.
  const chain=make_master(rate,true), L=new Float32Array(4800), R=new Float32Array(4800);
  const tone=i=>.15*Math.sin(2*Math.PI*440*i/rate);
  for(let i=0;i<L.length;i++) { L[i]=tone(i); R[i]=-tone(i); }
  chain.run(L,R,0,L.length,1);

  for(let i=chain.latency;i<L.length;i++) {
    assert(Math.abs(L[i]-tone(i-chain.latency))<2e-6 && Math.abs(R[i]+tone(i-chain.latency))<2e-6,'audio under the knee changed at '+i);
  }

  assert.equal(chain.reduction().limiter,0);
});

test('space stage: with the output chain on, chord peaks are clipped on their own bus and the limiter stays near 3 dB',()=>{
  const rate=16000, bank=make_bank(rate);

  const deepest=(config,mask,bars=12)=>{
    let most=0;

    const engine=create_houser(rate,config,info=>{
      if (info.limiter>most) {
        most=info.limiter;
      }
    },bank);

    engine.control({mask});
    const L=new Float32Array(128), R=new Float32Array(128);
    for(let at=0,frames=Math.round(bars*rate*240/config.bpm);at<frames;at+=128) engine.render(L,R);
    return most;
  };

  // a fixed gain into the chain and a full mixer, so the test does not move with the styles.
  const mix={kick:93,clap:83,hats:80,perc:75,bass:87,chords:92,lead:72,pad:56,voice:83};

  for(const name of ['Piano House','Tech House','Deep House']) {
    const before={...configuration(name),mix,seed:21,vocal:'Off',drive:6.5,stages:stages(['master','sound'])};
    const after={...before,stages:stages(['master','sound','space'])};
    const was=deepest(before,511), now=deepest(after,511);
    assert(was>4,name+' asked only '+was.toFixed(1)+' dB of the limiter before');
    assert(now>1 && now<3.4,name+' full mix: limiter '+now.toFixed(1)+' dB');
  }

  // the piano's chords alone asked almost 6 dB on every hard hit.
  const piano={...configuration('Piano House'),mix,seed:21,vocal:'Off',drive:6.5,stages:stages(['master','sound'])};
  assert(deepest(piano,32)>4.5);
  assert(deepest({...piano,stages:stages(['master','sound','space'])},32)<3);
});

// ---- stage 6, "harmony".
{
  const on=(name,seed,extra=[])=>({...configuration(name),seed,stages:stages(['harmony',...extra])});

  const record=(config,bars)=>{
    const events=[], beats=[];
    let step=0;

    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
      events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
    },()=>{},info=>beats.push(structuredClone(info)));

    for(;step<bars*16;step++) score.play_step();
    return {events,beats};
  };

  test('harmony stage: chords come from the style\'s book, four notes in range, moving by small steps',()=>{
    for(const name in presets) {
      for(const seed of [1,21,77]) {
        const {beats}=record(on(name,seed),64);
        const chords=beats.filter((_,i)=>i%4===0).map(b=>b.notes);
        const kinds=new Set();
        let total=0, count=0;

        chords.forEach((notes,i)=>{
          assert.equal(notes.length,4,name);
          assert(notes.every((n,k)=>n>=48 && n<=80 && (!k || n>notes[k-1])),name+' '+notes);
          kinds.add(notes.map(n=>n%12).join());

          if (i && presets[name].harmony!=='Parallel') {
            const moved=notes.reduce((sum,n,k)=>sum+Math.abs(n-chords[i-1][k]),0);
            assert(moved<=30,name+' seed '+seed+' jumps '+moved+' semitones between chords');

            if (moved) {
              total+=moved;
              count++;
            }
          }
        });

        // under three semitones a voice on an average change.
        assert(!count || total/count<12,name+' seed '+seed+' moves '+total/count+' semitones a change');
      }
    }

    // chromatic writing is really there: over many seeds some chord has a note outside the scale.
    const outside=name=>{
      const config=configuration(name), scale={Minor:[0,2,3,5,7,8,10],Major:[0,2,4,5,7,9,11],Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10],Phrygian:[0,1,3,5,7,8,10]}[config.scale];
      let count=0;

      for(let seed=0;seed<12;seed++) {
        for(const b of record(on(name,seed),32).beats) {
          if (b.notes.some(n=>!scale.includes(((n-config.tonic)%12+12)%12))) {
            count++;
            break;
          }
        }
      }

      return count;
    };

    assert(outside('Deep House')+outside('Garage')+outside('Disco House')>0);
  });

  test('harmony stage: stabs are shaped, some chords arrive early, and the bass walks',()=>{
    let pushed=0, changes=0, shaped=0, stabs=0, other=0, bass_notes=0, ghosts=0;

    for(const name of ['Deep House','Piano House','Garage','Pop House','Tropical House']) {
      for(const seed of [3,21,50]) {
        const {events,beats}=record(on(name,seed,['drop']),96);
        const by_step=new Map();

        for(const e of events) {
          if (e.bus===5) {
            (by_step.get(e.at)??by_step.set(e.at,[]).get(e.at)).push(e);
          }
        }

        for(const [at,list] of by_step) {
          if (list.length>2 && beats[at>>2].section!=='Build') {
            stabs++;
            const levels=list.map(e=>e.level);

            if (Math.max(...levels)>1.1*Math.min(...levels)) {
              shaped++;
            }

            // the loudest note is never the lowest one.
            const low=list.reduce((a,e)=>e.note<a.note?e:a);

            if (list.length>3) {
              assert(low.level<Math.max(...levels),name);
            }
          }
        }

        for(let b=0;b<95;b++) {
          const here=beats[b*4].notes.map(n=>n%12).sort().join(), next=beats[b*4+4].notes.map(n=>n%12).sort().join();

          if (here===next) {
            continue;
          }

          changes++;

          if ([...by_step].some(([at,list])=>at>>4===b && at%16>=12 && list.length>2 && list.map(e=>e.note%12).sort().join()===next)) {
            pushed++;
          }
        }

        for(const e of events) {
          if (e.bus===4) {
            bass_notes++;
            const d=((e.note-beats[e.at>>2].bass)%12+12)%12;

            if (d!==0 && d!==7) {
              other++;
            }

            if (e.gate<.5) {
              ghosts++;
            }
          }
        }
      }
    }

    assert(shaped/stabs>.9,'shaped '+shaped+' of '+stabs);
    assert(pushed/changes>.08 && pushed/changes<.5,'pushed '+pushed+' of '+changes);
    assert(other/bass_notes>.1 && other/bass_notes<.4,'bass off the root and fifth: '+other/bass_notes);
    assert(ghosts>0,'no ghost notes');
  });

  test('harmony stage: the hook starts as a cell, grows at the drop, and repeats with one change',()=>{
    for(const name of ['Deep House','Piano House','Tropical House','Pop House']) {
      for(const seed of [5,21]) {
        const {events,beats}=record({...on(name,seed,['drop']),drop_style:'Classic'},96);
        const drop=beats.findIndex(b=>b.section==='Drop')/4, hook_at=beats.findIndex(b=>b.section==='Hook')/4;
        assert(drop>0 && hook_at>=0,name);
        const unit=b=>events.filter(e=>e.bus===6 && e.bar>=b && e.bar<b+2 && e.pan===-0.065).map(e=>(e.at-b*16)+':'+e.note);
        const before=unit(hook_at), after=unit(drop+2);
        assert(before.length>=2 && before.length<=4,name+' cell has '+before.length+' notes');
        assert(after.length>before.length,name+' drop hook '+after.length+' against '+before.length);
        // second unit of the hook phrase: nearly the first, not exactly it.
        const second=unit(hook_at+2), shared=second.filter(n=>before.includes(n)).length;
        assert(shared>=1 && (shared<before.length || second.length!==before.length),name+' seed '+seed+': '+before+' / '+second);
      }
    }
  });

  test('harmony stage: the note display still matches what is played',()=>{
    for(const name of ['Deep House','Tech House','Garage']) {
      const config=on(name,23,['drop','groove']), {events,beats}=record(config,48);

      for(let i=0;i<6;i++) {
        const plan=composition_bars(configuration(),beats[i*32+19]);
        const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,at,...e})=>e));
        assert.equal(JSON.stringify(plan.map(b=>b.events)),JSON.stringify(played),name+' phrase '+(i+1));
      }
    }

    // the harmony stage alone also travels with the record.
    const alone=on('Piano House',9), {events,beats}=record(alone,16);
    const plan=composition_bars(configuration(),beats[19]);
    assert.equal(JSON.stringify(plan.map(b=>b.events)),JSON.stringify(Array.from({length:8},(_,b)=>events.filter(e=>e.bar===b).map(({bar,at,...e})=>e))));
  });
}

// ---- stage 7, "vocals".
{
  const {polish_voice,recording_marks,recording_map,studio_bank,studio_set}=require('#core');
  const on=(name,seed,extra=[],more={})=>({...configuration(name),seed,...more,stages:stages(['vocals',...extra])});

  const record=(config,bars)=>{
    const events=[], beats=[];
    let step=0;

    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
      events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent,...(take?{take}:null)});
    },()=>{},info=>beats.push(structuredClone(info)));

    for(;step<bars*16;step++) score.play_step();
    return {events,beats};
  };

  // sung level as tools/sounds/annotate.cjs measures it.
  const sung_level=x=>{
    const frame=220, n=Math.floor(x.length/frame), energy=[];
    for(let i=0;i<n;i++) { let e=0; for(let j=i*frame;j<(i+1)*frame;j++) e+=x[j]*x[j]; energy.push(e/frame); }
    const smooth=energy.map((_,i)=>{ let e=0, c=0; for(let j=Math.max(0,i-2);j<=Math.min(n-1,i+2);j++) { e+=energy[j]; c++; } return e/c; });
    const peak=Math.max(...smooth);
    let sum=0, count=0;

    for(let i=0;i<n;i++) {
      if (smooth[i]>peak*1e-3) {
        sum+=energy[i];
        count++;
      }
    }

    return 10*Math.log10(sum/count);
  };

  test('vocals stage: every clip has marks, and polishing brings the clips to one level',()=>{
    const marks=recording_marks(), map=recording_map(), bank=studio_bank();
    assert.deepEqual(Object.keys(marks).sort(),Object.keys(map).sort());
    const before=[], after=[];
    let i=0;

    for(const id in map) {
      const [last,level,ess]=marks[id];
      assert(last>=0 && last<map[id].steps && level<-5 && level>-30 && ess>=0,id);

      if (i++%6) {
        continue;
      }

      const clip=bank[id].left, done=polish_voice(clip,level);
      assert.equal(done.length,clip.length);
      let peak=0;
      for(const v of done) { assert(Number.isFinite(v)); peak=Math.max(peak,Math.abs(v)); }
      assert(peak<=.981,id+' peaks at '+peak);
      before.push(sung_level(clip));
      after.push(sung_level(done));
    }

    // one-word clips stretch the ends, so this is the range of the middle 90%.
    const spread=list=>{ const l=[...list].sort((a,b)=>a-b), cut=Math.floor(l.length/20); return l[l.length-1-cut]-l[cut]; };
    assert(Math.max(...before)-Math.min(...before)>3.5,'the clips were already level');
    assert(spread(after)<2.8 && Math.max(...after)-Math.min(...after)<4,'after polishing the clips are '+spread(after)+' dB apart');
    // a vowel followed by a burst of hiss: the hiss comes down at least 2 dB more than the vowel does.
    const voice=new Float32Array(44100);
    let seed=7;

    for(let i=0;i<voice.length;i++) {
      seed^=seed<<13;
      seed^=seed>>>17;
      seed^=seed<<5;
      const vowel=i<22050, n=(seed|0)/2147483648;
      voice[i]=vowel?.2*Math.sin(2*Math.PI*220*i/44100)+.1*Math.sin(2*Math.PI*880*i/44100):(i<33075?.25*(n-(voice[i-1]||0)*.9):0);
    }

    const done=polish_voice(voice,-17), power=(x,a,b)=>{ let p=0; for(let i=a;i<b;i++) p+=x[i]*x[i]; return 10*Math.log10(p/(b-a)); };
    const vowel=power(done,4410,17640)-power(voice,4410,17640), hiss=power(done,24255,30870)-power(voice,24255,30870);
    assert(hiss<vowel-2,'hiss '+hiss.toFixed(1)+' dB, vowel '+vowel.toFixed(1)+' dB');
  });

  test('vocals stage: the hook line is timed to land its last word on the first drop',()=>{
    const marks=recording_marks();

    for(const delivery of ['Hook','Chops','Sparse']) {
      let landed=0, drops=0, thin=0, doubled=0;

      for(const name of ['Deep House','Piano House','Garage','Tech House','Tropical House','Pop House']) {
        for(const seed of [2,21,60]) {
          const config=on(name,seed,['drop'],{delivery}), {events,beats}=record(config,64);
          const drop=beats.findIndex(b=>b.section==='Drop')>>2;

          if (drop<=0) {
            continue;
          }

          drops++;
          const sung=events.filter(e=>e.bus===8 && e.take);

          if (sung.some(e=>!e.take.thin && Math.abs(e.at+e.lag*config.bpm/15+marks[e.take.id][0]-drop*16)<.01)) {
            landed++;
          }

          // nothing is stuttered before the landing line: a build has no syllable repeated in a telephone band.
          thin+=sung.filter(e=>e.take.thin).length;
          doubled+=sung.filter(e=>e.take.double).length;
          assert(sung.every(e=>!e.take.double || ['Hook','Drop','Lift','Build'].includes(beats[e.at>>2].section)),name);
        }
      }

      assert(!thin,delivery+' stutters '+thin+' times');

      if (delivery==='Sparse') {
        assert(!landed,'a sparse delivery was edited');

      } else {
        assert(landed>=drops/2,delivery+': '+landed+' of '+drops+' first drops');
        assert(doubled>0,delivery);
      }
    }

    // with the whole engine on, a build holds the line that lands on the drop and the reversed vowel that pulls into it, and no other voice.
    for(const name in presets) {
      for(const delivery of ['Hook','Chops']) {
        const config={...configuration(name),seed:25,delivery,stages:stages(stage_names)}, sung=[], beats=[];
        let step=0, builds=0;

        const score=make_score(config,(sound,bus,level,pan,note,gate,lag,accent,slide,take)=>{
          if (take && beats.at(-1).section==='Build') {
            sung.push({bar:step>>4,take});
          }
        },()=>{},info=>{
          if (!info.beat) {
            beats.push(info);
            builds+=info.section==='Build';
          }
        });

        for(;step<100*16;step++) score.play_step();
        assert(builds,name);
        for(const {bar,take} of sung) assert(!take.thin && (!take.chop || take.back),name+' '+delivery+' cuts the voice in the build at bar '+(bar+1));

        for(let b=0;b<beats.length;b++) {
          if (beats[b].section==='Build') {
            assert(sung.filter(e=>e.bar===b).length<=3,name+' '+delivery+' bar '+(b+1));
          }
        }
      }
    }

    // off, nothing is doubled or cut.
    const plain=record({...configuration('Deep House'),seed:21},64).events.filter(e=>e.bus===8 && e.take);
    assert(plain.length && plain.every(e=>!e.take.double && !e.take.thin));
  });

  test('vocals stage: the note display matches, and the voice renders the same at any block size',()=>{
    const config=on('Deep House',21,['drop']), {events,beats}=record(config,48);

    for(let i=0;i<6;i++) {
      const plan=composition_bars(configuration(),beats[i*32+19]);
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,at,take,...e})=>e));
      assert.equal(JSON.stringify(plan.map(b=>b.events)),JSON.stringify(played),'phrase '+(i+1));
    }

    const rate=16000, bank={...make_bank(rate,studio_bank(config))};

    const play=(sizes,mask)=>{
      const engine=create_houser(rate,config,()=>{},bank);
      engine.control({mask});
      const frames=Math.round(24*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
      for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
      return {L,R};
    };

    const a=play([128],256), b=play([11,128,517,4096],256);
    let energy=0, apart=0, same=true;

    for(let i=0;i<a.L.length;i++) {
      assert(Number.isFinite(a.L[i]));
      energy+=a.L[i]**2;
      apart+=(a.L[i]-a.R[i])**2;

      if (a.L[i]!==b.L[i]) {
        same=false;
      }
    }

    assert(energy>0,'no voice');
    assert(apart>0,'the doubled lines are not wider than the centre');
    assert(same,'block size changes the voice');
  });
}

// ---- stage 8, "form".
{
  const {plan_set,studio_bank}=require('#core');
  const on=(name,seed,extra=[],more={})=>({...configuration(name),seed,...more,stages:stages(['form',...extra])});

  const record=(config,bars,plan)=>{
    const events=[], beats=[];
    let step=0;

    const score=with_modes(make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
      events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
    },()=>{},info=>beats.push(structuredClone(info))));

    if (plan) {
      score.control({dj:plan_set(config,{},plan)});
    }

    for(;step<bars*16;step++) score.play_step();
    return {events,beats,bar:b=>beats[b*4]};
  };

  test('form stage: the main breakdown lasts 16 or 24 bars and the second pass plays a bigger drop',()=>{
    for(const name of Object.keys(presets)) {
      for(const seed of [3,21]) {
        // one kind of drop in both passes, so the second can be compared.
        const config={...on(name,seed,['drop','groove','harmony']),drop_style:'Slam'}, {events,beats,bar}=record(config,144);
        const kick=new Set(events.filter(e=>e.bus===0 && e.name.endsWith('Kick')).map(e=>e.bar));
        // kickless stretches that hold a breakdown, in bars.
        const runs=[];

        for(let b=0,from=-1;b<=144;b++) {
          const quiet=b<144 && !kick.has(b);

          if (quiet && from<0) {
            from=b;
          }

          if (!quiet && from>=0) {
            if (bar(from).section==='Break') {
              runs.push({from,bars:b-from,groove:bar(from).groove});
            }

            from=-1;
          }
        }

        const main=runs.find(r=>r.groove===1), second=runs.find(r=>r.groove===2);
        assert(main && [16,24].includes(main.bars),name+' '+seed+': main breakdown of '+main?.bars+' bars');
        const seconds=main.bars*240/config.bpm;
        assert(seconds>=28 && seconds<=60,name+': '+seconds.toFixed(0)+' s without a kick');
        assert(second && second.bars===8,name+': second breakdown of '+second?.bars+' bars');
        const quiet=beats.filter(b=>!b.beat && ['Break','Build'].includes(b.section)).length;
        assert(quiet/144<.34,name+': '+quiet+' of 144 bars are breakdown');
        // every long breakdown bar is marked, so the engine does not climb early.
        for(let b=main.from;b<main.from+main.bars-8;b++) assert(bar(b).stage.long && bar(b).section==='Break',name+' bar '+(b+1));
        // the second drop keeps the first one's chords and adds to it.
        const drops=beats.filter((b,i)=>!b.beat && b.section==='Drop' && beats[i-4]?.section!=='Drop').map(b=>beats.indexOf(b)>>2);
        assert(drops.length>=2,name+' has '+drops.length+' drops');
        const [first,again]=drops, count=(from,bus)=>events.filter(e=>e.bar>=from && e.bar<from+8 && e.bus===bus).length;
        assert(!bar(first).stage.bigger && bar(again).stage.bigger,name);
        assert.equal(bar(again).groove,2);
        assert.deepEqual(Array.from({length:8},(_,k)=>bar(again+k).degree),Array.from({length:8},(_,k)=>bar(first+k).degree),name+' changed its chords');
        for(const bus of [2,5]) assert(count(again,bus)>count(first,bus),name+' bus '+bus+': '+count(again,bus)+' against '+count(first,bus));
        assert(bar(again).stage.energy>=bar(first).stage.energy && bar(first).stage.energy>bar(first-1).stage.energy,name);
      }
    }
  });

  test('form stage: the note display matches through long breakdowns and the second pass',()=>{
    for(const name of ['Deep House','Tech House','Afro House','Piano House']) {
      const config=on(name,21,['drop','groove','harmony','vocals']), bars=128;
      const events=[], beats=[];
      let step=0;

      const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false)=>{
        events.push({bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
      },()=>{},info=>beats.push(structuredClone(info)));

      for(;step<bars*16;step++) score.play_step();

      for(let i=0;i<bars/8;i++) {
        const plan=composition_bars(configuration(),beats[i*32+19]);
        const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,...e})=>e));
        assert.equal(JSON.stringify(plan.map(b=>b.events)),JSON.stringify(played),name+' phrase '+(i+1));
      }
    }
  });

  test('form stage: an Auto DJ change brings the new track in under the old one',()=>{
    const plan={interval:60,mode:'All-Nighter'};

    for(const name of ['Deep House','Tech House','Tropical House']) {
      const config=on(name,71,['drop']), {events,beats,bar}=record(config,120,plan);
      const change=beats.findIndex(b=>b.restored)>>2;
      assert(change>=32 && change%8===0,name+' changed at bar '+change);
      const before=bar(change-1), after=bar(change+8);
      // no old-style mix-out: the old track plays whole to its last bar.
      assert(!beats.slice(0,change*4).some(b=>b.dj?.mixing),name);
      assert(events.some(e=>e.bar===change-1 && e.bus===0) && events.some(e=>e.bar===change-1 && e.bus===4),name+' thinned out early');
      // for eight bars the new track is drums without a kick.
      const first=events.filter(e=>e.bar>=change && e.bar<change+8);
      assert(first.length>40 && first.every(e=>e.bus>=1 && e.bus<=3),name+': '+[...new Set(first.map(e=>e.bus))]);
      for(let b=change;b<change+8;b++) assert(bar(b).stage.mixin && bar(b).section==='Groove',name+' bar '+(b+1));
      // the page is told which track is leaving, and only while it leaves.
      assert.equal(bar(change).stage.from,before.score_state.config.base);
      assert.notEqual(bar(change).score_state.config.base,before.score_state.config.base);
      assert(!('from' in after.stage) && !('from' in before.stage));
      assert(!after.stage.mixin && events.some(e=>e.bar===change+8 && e.bus===0) && events.some(e=>e.bar===change+8 && e.bus===4),name+' kick and bass at bar nine');
      // the tempo moves from the old track's to the new one's over those bars.
      assert.equal(bar(change).bpm,before.bpm);
      assert.equal(after.bpm,after.score_state.config.bpm);
      const tempos=beats.slice(change*4,change*4+33).map(b=>b.bpm), up=after.bpm>=before.bpm;
      for(let i=1;i<tempos.length;i++) assert(up?tempos[i]>=tempos[i-1]:tempos[i]<=tempos[i-1],name+' tempo');
      // the note display shows the same thinned phrase.
      const shown=composition_bars(configuration(),bar(change+2));
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===change+b).map(({bar,at,...e})=>e));
      assert.equal(JSON.stringify(shown.map(b=>b.events)),JSON.stringify(played),name);
    }
  });

  test('form stage: the old track sounds on under the new one, the same at any block size',()=>{
    const config=on('Deep House',71,['drop','master']), rate=11025, bank={...make_bank(rate,studio_bank(config))};

    const play=(sizes,mask,form=true)=>{
      const s=form?config:{...config,stages:stages(['drop','master'])};
      let change=-1, bars=0;

      const engine=create_houser(rate,s,info=>{
        if (!info.beat) {
          if (info.restored && change<0) {
            change=bars;
          }

          bars++;
        }
      },bank);

      engine.control({dj:plan_set(s,{},{interval:60,mode:'All-Nighter'}),mask});
      const L=[], R=[], marks=[];

      for(let k=0;change<0 || bars<change+18;k++) {
        const n=sizes[k%sizes.length], l=new Float32Array(n), r=new Float32Array(n), had=bars;
        engine.render(l,r);
        L.push(l);
        R.push(r);

        if (k>40000) {
          assert.fail('no change');
        }
      }

      const all=new Float32Array(L.reduce((a,b)=>a+b.length,0));
      let at=0;
      for(const l of L) { all.set(l,at); at+=l.length; }
      return {all,change};
    };

    const power=(x,from,to)=>{ let p=0; for(let i=Math.round(from);i<Math.round(to);i++) p+=x[i]*x[i]; return p/(to-from); };

    // the new track writes no kick and no bass for eight bars; what is heard there is the old one. the kick never stops across the change.
    for(const mask of [1,16]) {
      const {all,change}=play([512],mask), bar=rate*240/config.bpm, start=change*bar;
      for(const v of all) assert(Number.isFinite(v));
      const old=power(all,start-4*bar,start);
      for(let b=0;b<7;b+=2) assert(power(all,start+b*bar,start+(b+2)*bar)>.2*old,'bus mask '+mask+' fell silent in blend bar '+(b+1));
    }

    const a=play([128],511).all, b=play([37,128,1024,333],511).all;
    let same=true;

    for(let i=0;i<Math.min(a.length,b.length);i++) {
      if (a[i]!==b[i]) {
        same=false;
        break;
      }
    }

    assert(same,'block size changes a blend');
  });
}

// ---- stage 9, each part on its own switch.
{
  const core=require('#core');
  const {make_voices,studio_bank}=core;

  const engine_take=(config,bars,sizes=[128],mask=511,rate=16000)=>{
    const bank={...make_bank(rate,studio_bank(config),!!config.stages.groove)};
    const engine=create_houser(rate,config,()=>{},bank);

    if (mask!==511) {
      engine.control({mask});
    }

    const frames=Math.round(bars*rate*240/config.bpm), L=new Float32Array(frames), R=new Float32Array(frames);
    for(let at=0,k=0;at<frames;k++) { const to=Math.min(frames,at+sizes[k%sizes.length]); engine.render(L.subarray(at,to),R.subarray(at,to)); at=to; }
    return {L,R};
  };

  const same=(a,b)=>{
    for(let i=0;i<a.length;i++) {
      if (a[i]!==b[i]) {
        return false;
      }
    }

    return true;
  };

  const finite=x=>{
    for(const v of x) {
      if (!Number.isFinite(v)) {
        return false;
      }
    }

    return true;
  };

  test('patches stage: five new sounds, each close in level to the one it stands in for',()=>{
    const rate=44100, bank=make_bank(rate), step=rate*60/124/4;

    const note=(name,bus,key,accent,seconds=.5)=>{
      const v=make_voices(rate,bank,false);
      v.hit(name,bus,.5,0,key,seconds*rate/step,0,accent,false,step);
      const out=new Float32Array(Math.round(seconds*rate));
      for(let i=0;i<out.length;i++) { v.run(.5); out[i]=v.bus_l[bus]; }
      assert(finite(out),name);
      return out;
    };

    const level=(x,from=0,to=x.length)=>{ let p=0; for(let i=from;i<to;i++) p+=x[i]*x[i]; return 10*Math.log10(p/(to-from)); };
    const top=(x,hz,from=0,to=x.length)=>{ const pole=Math.exp(-2*Math.PI*hz/rate); let low=0, p=0, all=0; for(let i=from;i<to;i++) { low=pole*low+(1-pole)*x[i]; p+=(x[i]-low)**2; all+=x[i]*x[i]; } return p/all; };

    for(const [old,fresh,bus,key] of [['Saw','Unison',5,62],['Tines','Rhodes',5,62],['Sub','Reese',4,36],['Rubber','FM',4,36],['Organ','M1',4,38]]) {
      const apart=level(note(fresh,bus,key,.8))-level(note(old,bus,key,.8));
      assert(Math.abs(apart)<2.5,fresh+' is '+apart.toFixed(1)+' dB from '+old);
    }

    // the tine's pickup barks: a hard note is brighter than a soft one.
    assert(top(note('Rhodes',5,62,1),3000)>1.15*top(note('Rhodes',5,62,.45),3000),'Rhodes');
    // the FM bass has a bright attack that is gone a fifth of a second later.
    const fm=note('FM',4,36,.9,.4);
    assert(top(fm,300,0,rate*.04)>2*top(fm,300,rate*.25,rate*.35),'FM');
    // the Reese beats: its level moves by more than 2 dB over two seconds.
    const reese=note('Reese',4,33,.8,2.4), frames=[];
    for(let i=rate*.2;i+rate*.1<=reese.length;i+=rate*.1) frames.push(level(reese,Math.round(i),Math.round(i+rate*.1)));
    assert(Math.max(...frames)-Math.min(...frames)>2,'Reese moves '+(Math.max(...frames)-Math.min(...frames)).toFixed(1)+' dB');
    // three saws hold their level where the old saw patch fades.
    const hold=x=>level(x,rate*.8,rate*.9)-level(x,rate*.1,rate*.2);
    assert(hold(note('Unison',5,62,.8,1))>hold(note('Saw',5,62,.8,1)),'Unison');
  });

  test('patches stage: only the styles with a new sound change, at any block size',()=>{
    const with_=(name,on)=>({...configuration(name),seed:21,vocal:'Off',stages:stages(on?['sound','patches']:['sound'])});

    for(const name of ['Tech House','Deep House','Piano House','Garage']) {
      const a=engine_take(with_(name,true),8), b=engine_take(with_(name,false),8);
      assert(finite(a.L) && !same(a.L,b.L),name+' did not change');
    }

    assert(same(engine_take(with_('Afro House',true),8).L,engine_take(with_('Afro House',false),8).L),'Afro House has no new sound');
    const a=engine_take(with_('Tech House',true),8), b=engine_take(with_('Tech House',true),8,[61,512,2048]);
    assert(same(a.L,b.L) && same(a.R,b.R),'block size');
  });

  const trace=(config,bars)=>{
    const events=[], beats=[];
    let step=0;

    const score=make_score(config,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
      events.push({at:step,bar:step>>4,step:step%16,name,bus,level,note,gate,lag,slide,pan,accent,...(take?{take}:null)});
    },()=>{},info=>beats.push(structuredClone(info)));

    for(;step<bars*16;step++) score.play_step();
    return {events,beats};
  };

  const shown=(config,beats,events,phrases)=>{
    for(let i=0;i<phrases;i++) {
      const plan=composition_bars(configuration(),beats[i*32+19]);
      const played=Array.from({length:8},(_,b)=>events.filter(e=>e.bar===i*8+b).map(({bar,at,take,...e})=>e));
      assert.equal(JSON.stringify(plan.map(b=>b.events)),JSON.stringify(played),config.base+' phrase '+(i+1));
    }
  };

  test('vocalkey stage: the song takes its vocal\'s key and keeps clear of the sung notes',()=>{
    const marks=core.recording_marks();
    let moved=0, avoided=0;

    for(const name of Object.keys(presets)) {
      for(const seed of [21,71]) {
        const plain={...configuration(name),seed,stages:stages(['drop','harmony','vocals'])};
        const config={...plain,stages:stages(['drop','harmony','vocals','vocalkey'])};
        const set=core.studio_set(plain), led=core.vocal_key(config);
        assert.equal(core.vocal_key(plain),plain);
        assert.equal(led.tonic,((plain.tonic-set.shift)%12+12)%12,name);
        assert.equal(core.studio_set(led).id,set.id);
        assert.equal(core.studio_set(led).shift,0);
        assert.equal(core.vocal_key(led),led,'not settled');

        if (led.tonic!==plain.tonic) {
          moved++;
        }

        const count=(config)=>{
          const {events,beats}=trace(config,64);
          assert(beats.every(b=>b.tonic===core.vocal_key(config).tonic),name+' reports another key');
          let clashes=0;

          for(const line of events.filter(e=>e.bus===8 && e.take && !e.take.thin)) {
            if (config.stages.vocalkey) {
              assert.equal(line.take.shift,0,name+' still shifts its vocal');
            }

            const notes=marks[line.take.id][3], sung=pc=>+notes[((pc-line.take.shift)%12+12)%12];

            for(const e of events) {
              if (e.bus>=5 && e.bus<=7 && e.note && e.at>=line.at && e.at<line.at+Math.ceil(line.gate)+1) {
                const pc=e.note%12;

                if (sung(pc)<3 && (sung(pc+1)>=6 || sung(pc+11)>=6)) {
                  clashes++;
                }
              }
            }
          }

          if (config.stages.vocalkey) {
            shown(config,beats,events,8);
          }

          return clashes;
        };

        avoided+=count(plain);
        assert.equal(count(config),0,name+' '+seed+' plays a note a semitone from the singer');
      }
    }

    assert(moved>=6,'only '+moved+' of 24 songs changed key');
    assert(avoided>0,'there was nothing to avoid');
  });

  test('chops stage: syllables of the hook play a rhythm where the singer is silent',()=>{
    const marks=core.recording_marks();

    for(const name of ['Tech House','Deep House','Garage','Piano House']) {
      const config={...configuration(name),seed:21,stages:stages(['drop','vocals','chops'])}, {events,beats}=trace(config,64);
      const chops=events.filter(e=>e.take?.chop), lines=events.filter(e=>e.bus===8 && !e.take?.chop);
      assert(chops.length>12,name+' has '+chops.length+' chops');
      const id=core.studio_set(config).call[0];

      for(const e of chops) {
        const section=beats[e.at>>2].section;
        assert(['Drop','Lift'].includes(section) || config.delivery==='Chops' && ['Hook','Response'].includes(section),name+' chops in '+section);
        assert.equal(e.take.id,id);
        assert(marks[id][4].includes(e.take.chop[0]) && [0,12,7,-5].includes(e.take.chop[1]),name);
        assert(e.gate>0 && e.gate<=1.8);
        // no chop starts while a line is still being sung.
        assert(!lines.some(l=>e.at>=l.at && e.at<l.at+l.gate-1),name+' chops over a line at bar '+(e.bar+1));
      }

      assert.equal(trace({...config,stages:stages(['drop','vocals'])},64).events.filter(e=>e.take?.chop).length,0);
      shown(config,beats,events,8);
    }

    // in the engine: the voice stem gains sound in a bar that has only chops, stays finite, and is the same at any block size.
    const config={...configuration('Tech House'),seed:21,stages:stages(['drop','vocals','chops'])}, {events}=trace(config,24);
    const only=[...new Set(events.filter(e=>e.take?.chop).map(e=>e.bar))].find(b=>!events.some(e=>e.bus===8 && !e.take?.chop && e.at+e.gate>b*16 && e.at<b*16+16));
    assert(only!==undefined,'no bar with chops alone');
    const a=engine_take(config,24,[128],256), b=engine_take(config,24,[53,128,999],256), off=engine_take({...config,stages:stages(['drop','vocals'])},24,[128],256);
    const bar=16000*240/config.bpm, power=x=>{ let p=0; for(let i=Math.round(only*bar);i<Math.round((only+1)*bar);i++) p+=x[i]*x[i]; return p; };
    assert(finite(a.L) && finite(a.R));
    assert(power(a.L)>100*power(off.L)+1e-6,'the chops are not heard');
    assert(same(a.L,b.L) && same(a.R,b.R),'block size');
  });

  test('harmonies stage: a third above and below at the singer\'s vowels, made a piece at a time',()=>{
    const pitch=core.recording_pitch(), map=core.recording_map(), bank=studio_bank();
    assert.deepEqual(Object.keys(pitch).sort(),Object.keys(map).sort());
    const id='e_125-4', x=bank[id].left, root=4;
    assert(Math.abs((pitch[id].length>>1)*441-x.length)<4410,'the pitch track does not span the clip');
    const up=core.voice_harmony(x,pitch[id],root,2), down=core.voice_harmony(x,pitch[id],root,-2);
    assert(finite(up) && finite(down) && up.length===x.length);

    // pitch by autocorrelation over 40 ms at the middle of each voiced stretch.
    const hz=(y,at)=>{
      let best=0, lag=0;

      for(let l=60;l<600;l++) {
        let xy=0, a=0, b=0;
        for(let j=0;j<1764;j++) { xy+=y[at+j]*y[at+j+l]; a+=y[at+j]**2; b+=y[at+j+l]**2; }
        const r=xy/Math.sqrt(a*b+1e-12);

        if (r>best+.02) {
          best=r;
          lag=l;
        }
      }

      return best>.7?44100/lag:0;
    };

    let thirds=0, tried=0;

    for(let k=20;k+30<pitch[id].length>>1;k+=10) {
      if (!parseInt(pitch[id].substr(2*k,2),16) || !parseInt(pitch[id].substr(2*k+8,2),16)) {
        continue;
      }

      const at=k*441, a=hz(x,at), b=hz(up,at), c=hz(down,at);

      if (!a || !b || !c) {
        continue;
      }

      tried++;
      const above=12*Math.log2(b/a), below=12*Math.log2(a/c);

      if (above>2.4 && above<4.6 && below>2.4 && below<4.6) {
        thirds++;
      }
    }

    assert(tried>=5 && thirds>=.8*tried,thirds+' of '+tried+' places are a third apart');
    // the vowels stay: the share of energy from 1 to 4 kHz moves by under a quarter.
    const share=y=>{ const a=Math.exp(-2*Math.PI*1000/44100), b=Math.exp(-2*Math.PI*4000/44100); let l1=0, l2=0, mid=0, all=0; for(const v of y) { l1=a*l1+(1-a)*v; l2=b*l2+(1-b)*v; mid+=(l2-l1)**2; all+=v*v; } return mid/all; };
    for(const y of [up,down]) assert(Math.abs(share(y)/share(x)-1)<.25,'vowels moved: '+share(y)/share(x));
    // made in pieces it is the same, and each piece is finished when given.
    const voice=core.voice_harmonist(x,pitch[id],root,2);
    for(let from=0;from<x.length;) { const to=voice.advance(from?700:8192); for(let i=from;i<to;i++) assert.equal(voice.out[i],up[i]); from=to; }
    // in the score only lines at a peak, or the one into the drop, are joined.
    const config={...configuration('Deep House'),seed:21,stages:stages(['drop','vocals','harmonies'])}, {events,beats}=trace(config,64);
    const joined=events.filter(e=>e.take?.harmony);
    assert(joined.length>0);
    for(const e of joined) assert(['Drop','Lift','Build'].includes(beats[e.at>>2].section) && !e.take.thin);
    // in the engine the voice is wider and louder there, finite, and the same at any block size.
    const a=engine_take(config,32,[128],256), b=engine_take(config,32,[41,128,777],256), off=engine_take({...config,stages:stages(['drop','vocals'])},32,[128],256);
    const first=joined[0], bar=16000*240/config.bpm, from=Math.round(first.at/16*bar), to=Math.round(from+Math.min(first.gate,16)/16*bar);
    const power=x=>{ let p=0; for(let i=from;i<to;i++) p+=x[i]*x[i]; return p; };
    assert(finite(a.L) && finite(a.R));
    assert(power(a.L)>1.02*power(off.L) && power(a.R)>1.02*power(off.R),'no harmony heard');
    assert(same(a.L,b.L) && same(a.R,b.R),'block size');
  });

  test('vocoder stage: the chord speaks the answering lines',()=>{
    const rate=44100, waves=make_bank(rate).waves, clip=studio_bank()['dm-0'].left;
    const vocoder=core.make_vocoder(rate,waves);
    vocoder.chord([57,60,64]);
    const out=new Float32Array(clip.length+rate/2);
    for(let i=0;i<out.length;i++) out[i]=vocoder.run(clip[i]||0);
    assert(finite(out));
    const level=(x,from,to)=>{ let p=0; for(let i=from;i<to;i++) p+=x[i]*x[i]; return 10*Math.log10(p/(to-from)+1e-20); };
    assert(Math.abs(level(out,0,clip.length)-level(clip,0,clip.length))<3,'vocoded level is '+(level(out,0,clip.length)-level(clip,0,clip.length)).toFixed(1)+' dB off');
    // with no voice the chord is silent, a quarter of a second after the last word.
    assert(level(out,clip.length+rate/4,out.length)<-70,'the chord sounds on its own');
    // the chord's pitch is in the result: strong at 220 Hz, the lowest note.
    const tone=(x,hz)=>{ let a=0, b=0; for(let i=0;i<rate;i++) { a+=x[i+rate/2]*Math.sin(2*Math.PI*hz*i/rate); b+=x[i+rate/2]*Math.cos(2*Math.PI*hz*i/rate); } return a*a+b*b; };
    assert(tone(out,220)>20*tone(out,233),'no chord in the voice');
    // in the engine only Response and Dub change, at any block size.
    const config={...configuration('Deep House'),seed:21,stages:stages(['drop','vocoder'])}, plain={...config,stages:stages(['drop'])};
    const sections=trace(plain,48).beats.filter(b=>!b.beat).map(b=>b.section);
    const a=engine_take(config,48,[128],256), b=engine_take(config,48,[47,128,1500],256), off=engine_take(plain,48,[128],256);
    const bar=16000*240/config.bpm;
    let changed=0, kept=0;

    for(let k=0;k<47;k++) {
      // leave out a bar whose neighbour is the other kind: tails and the fade.
      const robot=s=>s==='Response' || s==='Dub';

      if (robot(sections[k])!==robot(sections[k+1]) || k && robot(sections[k])!==robot(sections[k-1])) {
        continue;
      }

      let differs=false, sound=false;

      for(let i=Math.round(k*bar);i<Math.round((k+1)*bar);i++) {
        if (off.L[i]) {
          sound=true;
        }

        if (a.L[i]!==off.L[i]) {
          differs=true;
          break;
        }
      }

      if (robot(sections[k])) {
        if (differs) {
          changed++;
        }

      } else {
        assert(!differs,'bar '+(k+1)+' ('+sections[k]+') changed');

        if (sound) {
          kept++;
        }
      }
    }

    assert(changed>0 && kept>0,changed+' changed, '+kept+' kept');
    assert(finite(a.L) && same(a.L,b.L) && same(a.R,b.R),'block size');
  });
}
