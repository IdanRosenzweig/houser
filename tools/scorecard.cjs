'use strict';
// One scorecard for the music upgrade (fable_plan.md). It measures the frozen
// panel through the shipped engine: 12 presets, seeds 21, 71 and 8123, 96
// bars, plus a wider note-only audit of seeds 0-23. Use it to confirm that a
// stage did what it meant to and broke nothing else. It cannot say whether
// the music got better; that takes a level-matched listen (tools/panel.cjs).
//
//   node tools/scorecard.cjs                         the sound before the upgrade, every part off
//   node tools/scorecard.cjs --stages drop,master    with stages switched on
//   node tools/scorecard.cjs --against dist/panel/base.json --out dist/panel/new.json
//   options: --presets "Deep House,Garage"  --seeds 21,71  --bars 96  --no-stems
const fs=require('node:fs'), path=require('node:path');
const {core,rate,dB,mean,median,settings,render,capture,kWeight,loudnessOf,ebur128,
  spectrum,band,thirdOctaves,span}=require('./meter.cjs');

function options(argv) {
  const o={stages:[],presets:Object.keys(core.presets),seeds:[21,71,8123],bars:96,stems:true};
  for(let i=0;i<argv.length;i++) {
    const key=argv[i], value=()=>argv[++i];
    if(key==='--stages') o.stages=value().split(',').filter(Boolean);
    else if(key==='--presets') o.presets=value().split(',').map(s=>s.trim());
    else if(key==='--seeds') o.seeds=value().split(',').map(Number);
    else if(key==='--bars') o.bars=+value();
    else if(key==='--no-stems') o.stems=false;
    else if(key==='--out') o.out=value();
    else if(key==='--against') o.against=value();
    else throw new Error('Unknown option '+key);
  }
  for(const name of o.presets) if(!Object.hasOwn(core.presets,name)) throw new Error('Unknown preset '+name);
  for(const name of o.stages) if(!core.stageNames.includes(name)) throw new Error('Unknown stage '+name);
  return o;
}

// ---- Audio: one full-mix render ------------------------------------------
function audio(name,seed,o) {
  const take=render(settings(name,seed,o.stages),o.bars), {L,R,bars,at}=take;
  const kl=kWeight(L), kr=kWeight(R);
  const lu=(from,to)=>loudnessOf(kl,kr,at(from),at(to));
  const first=section=>bars.findIndex(b=>b.section===section);
  const drop=first('Drop'), hook=first('Hook');
  const meter=ebur128(L,R), whole=span(L,R,0,take.frames), all=spectrum(L,R,0,take.frames);
  const row={lufs:meter.lufs,truePeak:meter.truePeak,shortMax:meter.shortMax,range:meter.range,
    peakToLoudness:meter.truePeak-meter.lufs,peakToShortTerm:meter.truePeak-meter.shortMax,
    monoChange:whole.mono,msPerBlock:take.msPerBlock,peakVoices:take.stats.peakVoices,dropped:take.stats.dropped,
    below100:dB(band(all,20,100)/band(all,20,24000))};
  if(take.chain) Object.assign(row,{limiterDeepest:take.chain.limiter,glueMean:take.chain.glue});
  if(drop<8 || hook<0) return row;
  // The break routine is the run of Break and Build bars that ends at the drop.
  let start=drop;
  while(start>0 && ['Break','Build'].includes(bars[start-1].section)) start--;
  const build=bars.findIndex((b,i)=>i>=start && b.section==='Build');
  const perBar=[];
  for(let b=start;b<drop;b++) perBar.push(lu(b,b+1));
  const buildBars=perBar.slice(build-start);
  const slope=buildBars.length>1?(()=>{
    const mx=(buildBars.length-1)/2,my=mean(buildBars);
    return buildBars.reduce((s,y,i)=>s+(i-mx)*(y-my),0)/buildBars.reduce((s,_,i)=>s+(i-mx)**2,0);
  })():NaN;
  const bandsOf=(from,to)=>{
    const p=spectrum(L,R,at(from),at(to));
    return {power:p,low:dB(band(p,20,150)),body:dB(band(p,500,2000)),top:dB(band(p,2000,24000)),sub:dB(band(p,20,100))};
  };
  const last=bandsOf(drop-1,drop), dropBands=bandsOf(drop,drop+8);
  const before=bandsOf(drop-2,drop), after=bandsOf(drop,drop+2);
  const tb=thirdOctaves(before.power), ta=thirdOctaves(after.power);
  const thirds=thirdOctaves(dropBands.power), level=hz=>thirds.reduce((a,b)=>Math.abs(b.hz-hz)<Math.abs(a.hz-hz)?b:a).db;
  const dropSpan=span(L,R,at(drop),at(drop+8)), hookSpan=span(L,R,at(hook),at(hook+8));
  return Object.assign(row,{
    firstDropBar:drop+1,
    breakSeconds:(drop-start)*240/take.config.bpm,
    dropVsOpening:lu(drop,drop+8)-lu(0,8),
    dropVsHook:lu(drop,drop+8)-lu(hook,hook+8),
    dropVsBreak:lu(drop,drop+8)-lu(start,drop),
    dropLufs:lu(drop,drop+8),
    buildRise:perBar.at(-1)-perBar[0],
    // Across the build itself, by the louder half of each bar so that a
    // silent gap before the drop does not count against the bar it ends.
    buildClimb:Math.max(lu(drop-1,drop-.5),lu(drop-.5,drop))-Math.max(lu(build,build+.5),lu(build+.5,build+1)),
    buildSlope:slope,
    buildSteps:buildBars.slice(1).filter((y,i)=>y>=buildBars[i]-1).length/Math.max(1,buildBars.length-1),
    lastBarTop:last.top-dropBands.top,
    lastBarBody:last.body-dropBands.body,
    lastBarLow:last.low-dropBands.low,
    dropLowJump:after.sub-before.sub,
    dropSpectralChange:mean(ta.map((b,i)=>Math.abs(b.db-tb[i].db))),
    dropCrest:dropSpan.peak-dropSpan.rms,
    dropWidth:dropSpan.width,
    dropWidthVsHook:dropSpan.width-hookSpan.width,
    low63vs1k:level(63)-level(1000),
    top8kvs1k:level(8000)-level(1000)
  });
}

// ---- Stems: each mixer channel soloed over the first drop -----------------
function stems(name,seed,o) {
  const full=render(settings(name,seed,o.stages),48), drop=full.bars.findIndex(b=>b.section==='Drop');
  if(drop<0) return {};
  const out={};
  let kick=null;
  core.channels.forEach((channel,k)=>{
    const solo=render(settings(name,seed,o.stages),drop+8,{mask:1<<k,block:4096});
    const from=solo.at(drop), to=solo.at(drop+8), s=span(solo.L,solo.R,from,to);
    const p=spectrum(solo.L,solo.R,from,to), total=band(p,20,24000);
    if(k===0) kick=s.rms;
    if(s.rms<-90) return;
    out[channel+'VsKick']=s.rms-kick;
    if(k>=5) out[channel+'Above6k']=100*band(p,6000,24000)/total;
    if(k===1 || k===2) out[channel+'Width']=s.width;
    if(k===2) {
      // Brightness of each sixteenth: the energy of the sample-to-sample
      // difference against the energy of the signal, which rises with pitch.
      const step=(to-from)/128, bright=[];
      for(let n=0;n<128;n++) {
        const a=Math.round(from+n*step), z=Math.round(a+step);
        let all=0, top=0, last=0;
        for(let i=a;i<z;i++) { const x=solo.L[i]+solo.R[i]; all+=x*x; top+=(x-last)*(x-last); last=x; }
        if(all/(z-a)>1e-7) bright.push(dB(top/all));
      }
      const m=mean(bright);
      out.hatsBrightnessSpread=Math.sqrt(mean(bright.map(v=>(v-m)**2)));
    }
  });
  // The voice alone: how far apart the sung phrases sit in level, each
  // against the level the score asked of it. Stutters are left out, and so
  // are the opening phrase, the breakdown and the build, which are ridden.
  const config=settings(name,seed,o.stages), voice=render(config,48,{mask:1<<8,block:4096}), sung=capture(config,48);
  const levels=[], bar=voice.at(1)-voice.at(0);
  for(const e of sung.events) {
    if(e.bus!==8 || e.gate<6 || e.at<128 || e.take?.thin || e.take?.chop || ['Break','Build'].includes(sung.beats[e.at>>2].section)) continue;
    const from=Math.round(voice.at(0)+(e.at/16)*bar+e.lag*rate), to=Math.min(voice.L.length,Math.round(from+e.gate/16*bar));
    const frames=[];
    for(let i=from;i+480<=to;i+=480) { let p=0; for(let j=i;j<i+480;j++) p+=voice.L[j]*voice.L[j]+voice.R[j]*voice.R[j]; frames.push(p/960); }
    const top=Math.max(...frames), loud=frames.filter(v=>v>top*1e-3);
    if(loud.length>10 && top>1e-9) levels.push(dB(mean(loud))-20*Math.log10(e.level));
  }
  if(levels.length>1) out.vocalSpread=Math.max(...levels)-Math.min(...levels);
  return out;
}

// ---- Notes: what the score writes, with no audio -------------------------
function notes(name,o) {
  const bars=o.bars, acc={firstDrop:[],kickless:[],entry:{bass:[],chords:[],lead:[]},
    reuse:{lead:[0,0],bass:[0,0],chords:[0,0]},newChannel:0,newPart:0,newSound:0,drops:0,copy:[0,0],
    bass:{root:0,fifth:0,other:0},changes:0,pushed:0,stabs:0,flat:0,ends:0,filled:0,fills:new Set(),
    swing:[],hatSpread:[],sung:[],phrases:new Set(),lands:[0,0]};
  const marks=core.recordingMarks();
  // The same hat lane at two tempos: the swing share should not move.
  const swingAt=bpm=>{
    const config={...settings(name,0,o.stages),bpm}, lane=capture(config,16).events.filter(e=>e.bus===2 && ['Closed','Open','Shaker'].includes(e.name));
    const odd=lane.filter(e=>e.at%2).map(e=>e.lag), even=lane.filter(e=>e.at%2===0).map(e=>e.lag);
    return 50+100*(median(odd)-median(even))/(2*15/bpm);
  };
  acc.swingMoves=Math.abs(swingAt(132)-swingAt(112));
  // Form over two passes: the first breakdown's time without a kick, and how
  // many more notes the second drop plays than the first.
  const mainBreak=[], fuller=[];
  for(let seed=0;seed<8;seed++) {
    const config=settings(name,seed,o.stages), {events,beats}=capture(config,176);
    const kicked=new Set(events.filter(e=>e.bus===0).map(e=>e.at>>4)), at=b=>beats[b*4];
    for(let b=0,from=-1;b<176;b++) {
      if(!kicked.has(b) && from<0) from=b;
      if(kicked.has(b) && from>=0) { if(at(from).section==='Break') { mainBreak.push((b-from)*240/config.bpm); break; } from=-1; }
    }
    const drops=[];
    for(let b=1;b<168;b++) if(at(b).section==='Drop' && at(b-1).section!=='Drop') drops.push(b);
    const count=from=>events.filter(e=>e.at>>4>=from && e.at>>4<from+8 && e.bus<8).length;
    if(drops.length>1) fuller.push(100*(count(drops[1])/count(drops[0])-1));
  }
  // Auto DJ: bars of a change in which the incoming track writes a bass note
  // before its ninth bar, while the old track's bass is still sounding.
  let twoBass=0, changes=0;
  for(const seed of [5,71]) {
    const config=settings(name,seed,o.stages), heard=[], beats=[];
    let step=0;
    const score=core.makeScore(config,(n,bus)=>{ if(bus===4) heard.push(step>>4); },()=>{},info=>beats.push(info));
    score.control({dj:core.planSet(config,{},{interval:72,mode:'Journey'})});
    for(;step<120*16;step++) score.playStep();
    const change=beats.findIndex(b=>b.restored)>>2;
    if(change<=0) continue;
    changes++;
    // With the form stage the old track's bass lasts eight bars into the new
    // one. Without it one score plays, and the old bass ends with its last bar.
    if(o.stages.includes('form')) twoBass+=new Set(heard.filter(b=>b>=change && b<change+8)).size;
  }
  for(let seed=0;seed<24;seed++) {
    const config=settings(name,seed,o.stages), {events,beats}=capture(config,bars);
    const byBar=Array.from({length:bars},()=>[]);
    for(const e of events) byBar[e.at>>4].push(e);
    const section=b=>beats[b*4].section, phrase=b=>beats[b*4].bar;
    // Staging and the longest stretch with no kick.
    let run=0,longest=0;
    for(let b=0;b<bars;b++) { run=byBar[b].some(e=>e.bus===0)?0:run+1; longest=Math.max(longest,run); }
    acc.kickless.push(longest*240/config.bpm);
    for(const [id,bus] of [['bass',4],['chords',5],['lead',6]]) {
      const b=byBar.findIndex(list=>list.some(e=>e.bus===bus));
      if(b>=0) acc.entry[id].push(b+1);
    }
    acc.sung.push(byBar.filter(list=>list.some(e=>e.bus===8)).length/bars);
    // Each drop against the hook of the same idea and the 16 bars before it.
    for(let b=1;b<bars-7;b++) {
      if(section(b)!=='Drop' || section(b-1)==='Drop') continue;
      if(!acc.drops && b>=8) acc.firstDrop.push(b+1);
      let hook=-1;
      for(let k=b-1;k>=0;k--) if(section(k)==='Hook' && phrase(k)===1 && beats[k*4].groove===beats[b*4].groove) { hook=k; break; }
      if(hook<0 || b<16) continue;
      acc.drops++;
      const within=(from,to)=>byBar.slice(from,to).flat();
      const dropNotes=within(b,b+8), earlier=within(b-16,b), hookNotes=within(hook,hook+8);
      for(const [id,bus] of [['lead',6],['bass',4],['chords',5]]) {
        // Bars 3-8 only: the first two drop bars are held back by design.
        const key=(e,from)=>(e.at-from*16)+':'+e.note;
        const had=new Set(hookNotes.filter(e=>e.bus===bus).map(e=>key(e,hook)));
        const now=dropNotes.filter(e=>e.bus===bus && e.pan!==0.47 && e.at-b*16>=32);
        acc.reuse[id][0]+=now.filter(e=>had.has(key(e,b))).length;
        acc.reuse[id][1]+=now.length;
      }
      const buses=list=>new Set(list.map(e=>e.bus)), sounds=list=>new Set(list.filter(e=>e.bus!==8).map(e=>e.bus+':'+e.name));
      if([...buses(dropNotes)].some(k=>!buses(hookNotes).has(k))) acc.newChannel++;
      // A part: a pitched voice or a note in a register that neither the
      // hook nor the 16 bars before the drop played on that channel.
      const parts=list=>new Set(list.filter(e=>e.bus>=4 && e.bus<=6).map(e=>e.bus+':'+e.name+':'+e.note));
      if([...parts(dropNotes)].some(k=>!parts(earlier).has(k) && !parts(hookNotes).has(k))) acc.newPart++;
      // Effects that mark the downbeat are not a new musical element.
      const fx=['Impact','Sweep','Crash','Rise'];
      if([...sounds(dropNotes)].some(k=>!sounds(earlier).has(k) && !sounds(hookNotes).has(k) && !fx.includes(k.split(':')[1]))) acc.newSound++;
    }
    // Lead: onsets in bars 3-8 of a phrase that copy bars 1-2.
    for(let b=0;b+8<=bars;b++) {
      if(phrase(b)!==1) continue;
      const window=w=>byBar.slice(b+2*w,b+2*w+2).flat().filter(e=>e.bus===6 && e.pan!==0.47).map(e=>(e.at%32)+':'+e.note);
      const first=new Set(window(0));
      if(first.size) for(let w=1;w<4;w++) for(const n of window(w)) { acc.copy[1]++; if(first.has(n)) acc.copy[0]++; }
      // Phrase ends: drum hits in the second half of bar 8 that bars 2, 4
      // and 6 never play, and regular hits that bar 8 leaves out.
      if(['Break','Build'].every(k=>k!==section(b) && k!==section(b+7))) {
        const sig=list=>new Set(list.filter(e=>e.bus<4 && e.at%16>=8).map(e=>e.name+'@'+(e.at%16)));
        const even=[1,3,5].map(k=>sig(byBar[b+k])), last=sig(byBar[b+7]);
        const extra=[...last].filter(k=>even.every(set=>!set.has(k))).sort();
        const missing=[...even[0]].filter(k=>even.every(set=>set.has(k)) && !last.has(k)).sort();
        acc.ends++;
        if(extra.length || missing.length) { acc.filled++; acc.fills.add(extra.join(' ')+' / '+missing.join(' ')); }
      }
    }
    // Bass vocabulary against the bar's root.
    for(const e of events) if(e.bus===4) {
      const d=((e.note-beats[e.at>>2].bass)%12+12)%12;
      acc.bass[d===0?'root':d===7?'fifth':'other']++;
    }
    // Chord stabs: equal levels inside a stab, and changes that arrive early.
    const stabs=new Map();
    for(const e of events) if(e.bus===5) (stabs.get(e.at)??stabs.set(e.at,[]).get(e.at)).push(e);
    for(const list of stabs.values()) if(list.length>2) {
      acc.stabs++;
      const levels=list.map(e=>e.level);
      if(Math.max(...levels)-Math.min(...levels)<1e-9) acc.flat++;
    }
    const chord=list=>[...new Set(list.map(e=>e.note%12))].sort((a,b)=>a-b).join(' ');
    const opening=b=>{ const at=Math.min(...byBar[b].filter(e=>e.bus===5).map(e=>e.at)); return Number.isFinite(at)?chord(stabs.get(at)):''; };
    for(let b=0;b<bars-1;b++) {
      const here=opening(b), next=opening(b+1);
      if(!here || !next || here===next) continue;
      acc.changes++;
      if([...stabs].some(([at,list])=>at>>4===b && at%16>=12 && chord(list)===next)) acc.pushed++;
    }
    // Swing as a ratio, from the hat lane, and how much closed-hat level moves.
    const lane=events.filter(e=>e.bus===2 && ['Closed','Open','Shaker'].includes(e.name)), hats=lane.filter(e=>e.name==='Closed');
    const odd=lane.filter(e=>e.at%2).map(e=>e.lag), even=lane.filter(e=>e.at%2===0).map(e=>e.lag);
    if(odd.length && even.length) acc.swing.push(50+100*(median(odd)-median(even))/(2*15/config.bpm));
    if(hats.length) { const m=mean(hats.map(e=>e.level)); acc.hatSpread.push(100*Math.sqrt(mean(hats.map(e=>(e.level-m)**2)))/m); }
    // The first drop: does a sung line's last word start on its downbeat?
    const firstDrop=beats.findIndex(b=>b.section==='Drop')>>2;
    if(firstDrop>0 && config.vocal==='Studio') {
      acc.lands[1]++;
      if(events.some(e=>e.bus===8 && e.take && !e.take.thin &&
        Math.abs(e.at+e.lag*config.bpm/15+(marks[e.take.id]?.[0]??0)-firstDrop*16)<.75)) acc.lands[0]++;
    }
    // The hook's two-bar percussion phrase: which steps the hand drums play.
    acc.phrases.add(events.filter(e=>e.bus===3 && e.at>=128 && e.at<160 && /Conga|Rim|Clave|Cowbell/.test(e.name)).map(e=>e.at-128).join());
  }
  const pct=([a,b])=>b?100*a/b:NaN, total=acc.bass.root+acc.bass.fifth+acc.bass.other;
  return {noteFirstDropBar:median(acc.firstDrop),longestNoKick:Math.max(...acc.kickless),
    bassEntersBar:median(acc.entry.bass),chordsEnterBar:median(acc.entry.chords),leadEntersBar:median(acc.entry.lead),
    dropReusesLead:pct(acc.reuse.lead),dropReusesBass:pct(acc.reuse.bass),dropReusesChords:pct(acc.reuse.chords),
    dropsWithNewChannel:pct([acc.newChannel,acc.drops]),dropsWithNewPart:pct([acc.newPart,acc.drops]),dropsWithNewSound:pct([acc.newSound,acc.drops]),
    leadCopiesOpening:pct(acc.copy),bassRootOrOctave:100*acc.bass.root/total,bassFifth:100*acc.bass.fifth/total,
    bassOther:100*acc.bass.other/total,pushedChanges:pct([acc.pushed,acc.changes]),flatStabs:pct([acc.flat,acc.stabs]),
    phraseEndsWithFill:pct([acc.filled,acc.ends]),distinctFills:acc.fills.size,
    swingPercent:median(acc.swing),swingMoves:acc.swingMoves,hatLevelSpread:median(acc.hatSpread),
    percussionPhrases:acc.phrases.size,barsSung:100*mean(acc.sung),vocalLands:pct(acc.lands),
    mainBreak:median(mainBreak),secondDropNotes:fuller.length?median(fuller):undefined,blendTwoBass:changes?twoBass:undefined};
}

function measure(o,log=()=>{}) {
  const card={made:new Date().toISOString(),node:process.version,stages:o.stages,seeds:o.seeds,bars:o.bars,presets:{}};
  // What the app pays at startup: the drum bank this set of stages needs.
  const takes=o.stages.includes('groove'), timed=[];
  for(let i=0;i<4;i++) { const t=process.hrtime.bigint(); core.makeDrums(rate,takes); timed.push(Number(process.hrtime.bigint()-t)/1e6); }
  const bankMs=Math.min(...timed);
  // The reverb on its own: a quarter second of noise in, then how alike the
  // two sides of the tail are and how long the longest tail takes to fall
  // 60 dB (from the first 20 dB of the summed decay).
  const tail=step=>{
    let seed=1, ll=0, rr=0, lr=0, e=0;
    const env=[];
    for(let i=0;i<rate*10;i++) {
      seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
      const [l,r]=step(i<rate*.25?(seed|0)/2147483648*.3:0);
      if(i>rate*.03) { ll+=l*l; rr+=r*r; lr+=l*r; }
      e+=l*l+r*r;
      if(i%480===479) { env.push(e); e=0; }
    }
    for(let i=env.length-2;i>=0;i--) env[i]+=env[i+1];
    let k=26;
    while(k<env.length-1 && 10*Math.log10(env[k]/env[26])>-20) k++;
    return {match:lr/Math.sqrt(ll*rr),seconds:(k-26)*.03};
  };
  let reverb;
  if(o.stages.includes('space')) {
    const room=core.makeRoom(rate), plate=core.makePlate(rate);
    room.decay(.6+1.1*.5);
    reverb={reverbMatch:tail(x=>{ room.run(x); return room.out; }).match,longestTail:tail(x=>{ plate.run(x,.74); return plate.out; }).seconds};
  } else {
    const room=core.makeSpace(rate), plate=core.makeSpace(rate,true);
    room.time(rate*15/124); plate.time(rate*15/124);
    reverb={reverbMatch:tail(x=>{ room.run(0,x,0,.5,0); return room.out; }).match,longestTail:tail(x=>{ plate.run(0,x,0,1,0); return plate.out; }).seconds};
  }
  for(const name of o.presets) {
    const runs=o.seeds.map(seed=>audio(name,seed,o)), row={};
    for(const key of Object.keys(runs.reduce((a,b)=>Object.assign(a,b),{}))) {
      const values=runs.map(r=>r[key]).filter(Number.isFinite);
      row[key]=key==='truePeak'||key==='dropped'||key==='peakVoices'||key==='limiterDeepest'?Math.max(...values):median(values);
    }
    Object.assign(row,notes(name,o),o.stems?stems(name,o.seeds[0],o):{},{bankMs,...reverb});
    card.presets[name]=row;
    log(name);
  }
  return card;
}

// What each line means, its unit and, where the plan sets one, the target.
const lines=[
  ['Loudness and peaks'],
  ['lufs','Integrated loudness','LUFS'],
  ['dropLufs','First drop loudness','LUFS'],
  ['truePeak','True peak, highest','dBTP','≤ −1'],
  ['peakToShortTerm','Peak over loudest 3 s','dB','7.5–8.5 after stage 2'],
  ['dropCrest','Crest in the drop','dB'],
  ['range','Loudness range','LU'],
  ['monoChange','Level change in mono','dB','within 1'],
  ['limiterDeepest','Limiter, deepest reduction','dB','about 3–5'],
  ['glueMean','Glue compressor, mean reduction','dB','about 1'],
  ['Drop and build'],
  ['firstDropBar','First drop at bar',''],
  ['breakSeconds','Break and build length','s'],
  ['longestNoKick','Longest stretch without a kick','s'],
  ['dropVsOpening','Drop minus opening groove','LU','≥ +3'],
  ['dropVsHook','Drop minus hook','LU'],
  ['dropVsBreak','Drop minus break routine','LU','no smaller than today'],
  ['buildClimb','Last build bar minus first build bar','LU','≥ +6'],
  ['buildRise','Last build bar minus first break bar','LU','rising'],
  ['buildSlope','Build slope','LU/bar','rising'],
  ['buildSteps','Build bars that do not fall','share','1'],
  ['lastBarTop','Last build bar vs drop, above 2 kHz','dB','within 3'],
  ['lastBarBody','Last build bar vs drop, 0.5–2 kHz','dB','within 3'],
  ['lastBarLow','Last build bar vs drop, below 150 Hz','dB','≤ −20'],
  ['dropLowJump','Sub jump across the downbeat','dB'],
  ['dropSpectralChange','Spectrum change across the downbeat','dB'],
  ['dropWidthVsHook','Drop width minus hook width','dB'],
  ['dropReusesLead','Drop lead notes repeated from the hook','%','< 70'],
  ['dropReusesBass','Drop bass notes repeated from the hook','%'],
  ['dropReusesChords','Drop chord notes repeated from the hook','%'],
  ['dropsWithNewChannel','Drops with a channel the hook lacked','%'],
  ['dropsWithNewPart','Drops with a voice or register new since the hook','%','100'],
  ['dropsWithNewSound','Drops with a drum or sound new since the hook','%'],
  ['bassEntersBar','Bass first plays in bar',''],
  ['chordsEnterBar','Chords first play in bar',''],
  ['phraseEndsWithFill','Phrase ends with a fill or a drop-out','%'],
  ['distinctFills','Distinct phrase endings in 24 seeds',''],
  ['Spectrum, width and balance'],
  ['below100','Share of power below 100 Hz','dB'],
  ['low63vs1k','63 Hz against 1 kHz in the drop','dB'],
  ['top8kvs1k','8 kHz against 1 kHz in the drop','dB'],
  ['dropWidth','Side against mid in the drop','dB'],
  ['bassVsKick','Bass against kick','dB'],
  ['chordsVsKick','Chords against kick','dB'],
  ['leadVsKick','Lead against kick','dB'],
  ['hatsVsKick','Hats against kick','dB'],
  ['chordsAbove6k','Chord energy above 6 kHz','%','several'],
  ['leadAbove6k','Lead energy above 6 kHz','%','several'],
  ['clapWidth','Clap side against mid','dB'],
  ['Writing'],
  ['leadCopiesOpening','Lead onsets copying bars 1–2','%','50–70'],
  ['bassRootOrOctave','Bass on root or octave','%'],
  ['bassFifth','Bass on the fifth','%'],
  ['bassOther','Bass on other notes','%'],
  ['pushedChanges','Chord changes that arrive early','%','> 0'],
  ['flatStabs','Stabs with every note at one level','%','< 10'],
  ['swingPercent','Swing of the hat lane','%'],
  ['swingMoves','Swing change from 112 to 132 BPM','points','0'],
  ['hatLevelSpread','Closed-hat level spread','% of mean'],
  ['hatsBrightnessSpread','Hat brightness spread in the drop','dB','wider than today'],
  ['percussionPhrases','Distinct percussion phrases in 24 seeds','','more than today'],
  ['mainBreak','First breakdown, time without a kick','s','30–60'],
  ['secondDropNotes','Second drop, notes more than the first','%','> 0 with form'],
  ['blendTwoBass','Auto DJ change, bars with two basslines','bars','0'],
  ['barsSung','Bars with a vocal','%'],
  ['vocalLands','First drops where a line\'s last word starts on the downbeat','%','≥ 50'],
  ['vocalSpread','Sung phrases, loudest minus quietest','dB','< 3'],
  ['Cost'],
  ['reverbMatch','Reverb left against right, correlation','','near 0'],
  ['longestTail','Longest reverb tail to −60 dB','s','3–4'],
  ['msPerBlock','Time per 128-frame block','ms','< 0.25'],
  ['bankMs','Time to build the drum bank','ms','no longer with the stage off'],
  ['peakVoices','Peak voices',''],
  ['dropped','Dropped voices','','0']
];

function show(card,base) {
  // Compare like with like: only the presets both cards measured.
  if(base) base={...base,presets:Object.fromEntries(Object.entries(base.presets).filter(([name])=>Object.hasOwn(card.presets,name)))};
  const names=Object.keys(card.presets), digits=key=>key==='msPerBlock'?3:key==='buildSteps'?2:1;
  const stat=(c,key)=>{
    const values=Object.values(c.presets).map(r=>r[key]).filter(Number.isFinite);
    return values.length?{mid:median(values),lo:Math.min(...values),hi:Math.max(...values)}:null;
  };
  const cell=(s,key)=>s?s.mid.toFixed(digits(key))+' ('+s.lo.toFixed(digits(key))+' to '+s.hi.toFixed(digits(key))+')':'—';
  const rows=[];
  for(const [key,label,unit,target] of lines) {
    if(label===undefined) { rows.push(['',''],[key.toUpperCase(),'']); continue; }
    const now=stat(card,key); if(!now && !(base && stat(base,key))) continue;
    const row=[label+(unit?', '+unit:'')];
    if(base) {
      const was=stat(base,key);
      row.push(cell(was,key),cell(now,key),was&&now?(now.mid-was.mid>=0?'+':'')+(now.mid-was.mid).toFixed(digits(key)):'');
    } else row.push(cell(now,key));
    row.push(target||'');
    rows.push(row);
  }
  const head=base?['Median of '+names.length+' presets (lowest to highest)','before','after','change','target']:
    ['Median of '+names.length+' presets (lowest to highest)','now','target'];
  const all=[head,...rows], widths=head.map((_,i)=>Math.max(...all.map(r=>(r[i]||'').length)));
  for(const r of all) console.log(r.map((c,i)=>(c||'').padEnd(widths[i])).join('  ').trimEnd());
}

module.exports={options,measure,show,lines};
if(require.main===module) {
  const o=options(process.argv.slice(2));
  const card=measure(o,name=>process.stderr.write(name+'\n'));
  const base=o.against?JSON.parse(fs.readFileSync(o.against,'utf8')):null;
  console.log('Stages on: '+(o.stages.join(', ')||'none')+' · seeds '+o.seeds.join(', ')+' · '+o.bars+' bars · Node '+process.version);
  show(card,base);
  if(o.out) {
    fs.mkdirSync(path.dirname(path.resolve(o.out)),{recursive:true});
    fs.writeFileSync(o.out,JSON.stringify(card,null,1)+'\n');
    console.log('\nSaved '+o.out);
  }
}
