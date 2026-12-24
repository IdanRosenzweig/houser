'use strict';

// A jam, apart from the page: several Housers playing one set together.
//
// No sound is sent. Every Houser in a jam runs its own engine, and they play
// the same notes because each was started from the same config and is given
// the same panel commands on the same steps (engine.js, "Time on the
// score"). One of them is the host. What anyone does at a panel goes to the
// host as a request; the host's engine stamps it with the step it will land
// on, a moment ahead, and everyone applies it there, the person who asked
// included. Someone who comes in late gets the log of the set, and their
// engine plays through it without a sound until it is level.
//
// Nothing here touches the page, the engine or the network, so the tests run
// whole jams in memory. The page gives a host or a guest a `deck`, its own
// panel and engine, and a link to each of the others: an object with
// send(message) and close(). jam-view.js is that page.
//
// What arrives over a link was written by someone else's computer. Every
// config and command is rebuilt here from the values Houser knows, and
// anything else is left out.

const jamSeatsMost=7;
// The seats' parts: what a person may operate. The host gives them out.
const jamParts={
  All:'Everything',
  Beat:'Drums and mixer',
  Voice:'Vocals and drops',
  Style:'Styles, sound and cues',
  Listen:'Just listening'
};

// Two Housers can only play together when they compose alike. This is a
// short name for the music code a page is running.
function jamVersion(source=processorSource()) {
  let hash=2166136261;
  for(let i=0;i<source.length;i++) hash=Math.imul(hash^source.charCodeAt(i),16777619);
  return (hash>>>0).toString(36);
}

// -- What may arrive --------------------------------------------------------
const jamFields=(()=>{
  const int=(min,max)=>value=>Number.isInteger(value) && value>=min && value<=max?value:undefined;
  const one=list=>value=>list.includes(value)?value:undefined;
  const flag=value=>typeof value==='boolean'?value:undefined;
  const steps=value=>typeof value==='number' && value>=0 && value<=4096?value:undefined;
  const some=(ids,check)=>value=>{
    if(!value || typeof value!=='object') return undefined;
    const kept=ids.filter(id=>check(value[id])!==undefined).map(id=>[id,value[id]]);
    return kept.length?Object.fromEntries(kept):undefined;
  };
  const percent=int(0,100), sources=one(['Studio','Synth','Off','Take']), words=voiceWords(), sets=studioSets({}).map(set=>set.id);
  const fields={
    base:one(Object.keys(presets)),mode:one(['Custom',...Object.keys(presets)]),djMode:one(['AI',...Object.keys(djModes)]),
    profile:one([...new Set(Object.values(presets).map(preset=>preset.profile))]),
    bpm:int(100,145),tonic:int(0,11),swing:int(0,40),takePitch:int(-24,24),takeSteps:steps,cutSteps:steps,
    seed:value=>value===null?null:int(0,4294967295)(value),manualSeed:flag,voiceEdited:flag,
    vocal:sources,savedVocal:sources,sessionId:one(['',...sets]),delivery:one(['Sparse','Hook','Chops']),timbre:one(['Clear','Air','Low']),
    hook:value=>value==='' || typeof value==='string' && value.length<=48 && value.split(' ').every(word=>Object.hasOwn(words,word))?value:undefined,
    mix:some(channels,percent),variants:some(['bass','chords','lead'],int(0,99)),stages:some(stageNames,flag),
    grid:value=>value===null?null:Array.isArray(value) && value.length===4 &&
      value.every(row=>row===null || Array.isArray(row) && row.length===16 && row.every(n=>int(0,3)(n)!==undefined))?value.map(row=>row && [...row]):undefined,
    taste:value=>tasteCheck(value),
    // Only what differs from the arranger's own choice is kept, as the panel
    // keeps it.
    voice:value=>{
      if(!value || typeof value!=='object') return undefined;
      const own=voiceControls({voice:value});
      return Object.fromEntries(Object.keys(own).filter(key=>Object.hasOwn(value,key)).map(key=>[key,own[key]]));
    }
  };
  for(const id of ['energy','tone','pump','space','echo','width','dropPower']) fields[id]=percent;
  for(const [id,list] of Object.entries({...choices,...dropChoices})) fields[id]=one(list);
  return fields;
})();
function jamValues(raw) {
  const clean={};
  if(!raw || typeof raw!=='object') return clean;
  for(const key of Object.keys(jamFields)) {
    if(!Object.hasOwn(raw,key)) continue;
    const value=jamFields[key](raw[key]);
    if(value!==undefined) clean[key]=value;
  }
  return clean;
}
// A whole config, or null when what came is not one the engine can play.
function jamConfig(raw) {
  const clean=jamValues(raw);
  if(!clean.base || !Number.isInteger(clean.seed)) return null;
  const plain=configuration(clean.base);
  return {...plain,...clean,mix:{...plain.mix,...clean.mix},variants:{...plain.variants,...clean.variants}};
}
function jamPlan(raw) {
  const names=list=>(Array.isArray(list)?list:[]).filter(name=>Object.hasOwn(presets,name)).slice(0,40);
  if(!raw || !Object.hasOwn(djModes,raw.mode) || !trackLengths.includes(raw.interval)) return null;
  const allowed=djNames(raw.mode), plan={mode:raw.mode,interval:raw.interval,queue:names(raw.queue).filter(name=>allowed.includes(name)).slice(0,3),
    recent:names(raw.recent),played:names(raw.played),salt:Number.isInteger(raw.salt)?raw.salt:0};
  if(plan.queue.length<3) delete plan.queue;
  if(Object.hasOwn(presets,raw.base)) plan.base=raw.base;
  if(raw.taste && typeof raw.taste==='object') plan.taste=Object.fromEntries(Object.keys(presets).map(base=>[base,tasteCheck(raw.taste[base])]).filter(([,taste])=>taste));
  if(Array.isArray(raw.sung)) plan.sung=raw.sung.filter(id=>jamFields.sessionId(id)).slice(0,40);
  return plan;
}
function jamList(raw) {
  if(!raw || typeof raw!=='object') return null;
  const count=value=>Number.isInteger(value) && value>0 && value<1e9;
  const queue=(Array.isArray(raw.queue)?raw.queue:[]).slice(0,12).map(track=>{
    const config=count(track?.id) && count(track.bars) && track.bars<=256 && jamConfig(track.config);
    return config && {id:track.id,config,bars:track.bars};
  }).filter(Boolean);
  return {queue,...(count(raw.current) && {current:raw.current}),...(count(raw.bars) && raw.bars<=256 && {bars:raw.bars}),...(raw.now===true && {now:true})};
}
// One command, rebuilt. A change is either whole, with a `config`, or a
// request with only what was changed: `set`, `drop` and `full`.
function jamCommand(raw) {
  const m={};
  if(!raw || typeof raw!=='object') return m;
  const bars=value=>Number.isInteger(value) && value>=8 && value<=256;
  if(raw.change && typeof raw.change==='object') {
    const {config,set,drop,full,id,restart,mix,echo}=raw.change, change={restart:restart===true};
    const whole=config && jamConfig(config);
    if(whole) change.config=whole;
    else if(set && typeof set==='object') {
      change.set=jamValues(set);
      change.drop=(Array.isArray(drop)?drop:[]).filter(key=>Object.hasOwn(jamFields,key) && !['base','seed','profile'].includes(key));
      if(full===true) change.full=true;
    }
    if(Number.isInteger(id) && id>=0) change.id=id;
    if(mix===true) change.mix=true;
    if(echo===true) change.echo=true;
    if(bars(raw.change.trackBars)) change.trackBars=raw.change.trackBars;
    if(change.config || change.set) m.change=change;
  }
  if(raw.live) {
    const live=jamValues(raw.live);
    for(const key of ['base','mode','profile','stages','seed','manualSeed','djMode','taste']) delete live[key];
    if(Object.keys(live).length) m.live=live;
  }
  for(const key of ['hold','vocalCue']) if(typeof raw[key]==='boolean') m[key]=raw[key];
  for(const key of ['move','fill','back','hardNext','djSkip']) if(raw[key]===true) m[key]=true;
  if(['Break','Build','Drop'].includes(raw.jump)) m.jump=raw.jump;
  if(m.back && Number.isInteger(raw.id)) m.id=raw.id;
  if(Number.isInteger(raw.mask) && raw.mask>=0 && raw.mask<=511) m.mask=raw.mask;
  if(m.mask!==undefined && Array.isArray(raw.parts) && raw.parts.length===2 && raw.parts.every(n=>Number.isInteger(n) && n>=0 && n<=511)) m.parts=[...raw.parts];
  if(Number.isInteger(raw.filter) && raw.filter>=-100 && raw.filter<=100) m.filter=raw.filter;
  if(bars(raw.trackBars)) m.trackBars=raw.trackBars;
  if('taste' in raw) { const taste=tasteCheck(raw.taste); if(taste || raw.taste===null) m.taste=taste||null; }
  if('dj' in raw) { const plan=jamPlan(raw.dj); if(plan || raw.dj===null) m.dj=plan; }
  if('ai' in raw) { const list=jamList(raw.ai); if(list || raw.ai===null) m.ai=list; }
  return m;
}

// -- Requests ---------------------------------------------------------------
// What a person changed, and nothing they did not: two people can turn two
// knobs in the same bar, and neither puts the other's back.
function jamDiff(before,after) {
  const set={}, drop=[], same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const key of Object.keys(after)) {
    if(after[key]===undefined || same(before?.[key],after[key])) continue;
    set[key]=['mix','variants'].includes(key) && before?.[key]
      ? Object.fromEntries(Object.entries(after[key]).filter(([id,value])=>before[key][id]!==value)) : after[key];
  }
  for(const key of Object.keys(before||{})) if(before[key]!==undefined && after[key]===undefined) drop.push(key);
  return {set,drop};
}
// A panel's command as a request. base: the panel's config before the
// person touched it.
function jamAsk(m,base) {
  const ask={...m};
  if(m.change) {
    const {config,id,...rest}=m.change;
    ask.change=rest.restart?{...rest,set:config,drop:[],full:true}:{...rest,...jamDiff(base,config)};
  }
  if(m.live) {
    ask.live={...jamDiff(base,{...base,...m.live}).set};
    if(!Object.keys(ask.live).length) delete ask.live;
  }
  return JSON.parse(JSON.stringify(ask));
}
const jamOwners=(()=>{
  const owners={};
  for(const key of ['mix','grid','swing','kit','mask','parts','fill']) owners[key]='Beat';
  for(const key of ['vocal','savedVocal','sessionId','hook','timbre','delivery','takePitch','takeSteps','cutSteps','voiceEdited','voice',
    'dropStyle','dropPower','dropEvery','dropBars','dropBuild','vocalCue','jump']) owners[key]='Voice';
  return owners;
})();
// The part of a request that a seat may make: {m, denied}.
function jamAllow(part,m) {
  if(part==='All') return {m,denied:[]};
  const may=key=>part!=='Listen' && (jamOwners[key]||'Style')===part, denied=[], kept={};
  // `mode` only says that something was changed by hand.
  const pick=values=>Object.fromEntries(Object.entries(values).filter(([key])=>key==='mode'?part!=='Listen':may(key) || (denied.push(key),false)));
  for(const [key,value] of Object.entries(m)) {
    if(key==='live') { const live=pick(value); if(Object.keys(live).length) kept.live=live; }
    else if(key==='change') {
      if(value.restart) { if(may('base')) kept.change=value; else denied.push('style'); }
      else {
        const set=pick(value.set), drop=value.drop.filter(id=>may(id) || (denied.push(id),false));
        if(Object.keys(set).some(id=>id!=='mode') || drop.length) kept.change={...value,set,drop};
      }
    } else if(key==='id' || key==='taste' && !may(key)) continue;
    // A new style arrives with every channel open and the cue off.
    else if(may(key) || m.change?.restart && may('base')) kept[key]=value;
    else denied.push(key);
  }
  return {m:kept,denied};
}

// -- What everyone agrees on ------------------------------------------------
// The panel as the commands so far leave it.
const jamStart=config=>({config,revision:0,mask:511,parts:[0,0],filter:0,mode:null});
function jamReduce(state,m) {
  const next={...state};
  if(m.change) {
    next.config=structuredClone(m.change.config);
    if(m.change.id!==undefined) next.revision=m.change.id;
  }
  if(m.live) next.config={...next.config,...structuredClone(m.live),mode:'Custom'};
  if('mask' in m) { next.mask=m.mask;next.parts=m.parts||(m.mask===511?[0,0]:[511^m.mask,0]); }
  if('filter' in m) next.filter=m.filter;
  if(m.back && m.id!==undefined) next.revision=m.id;
  if('dj' in m) next.mode=m.dj?{dj:m.dj}:next.mode?.dj?null:next.mode;
  if('ai' in m) next.mode=m.ai?{ai:true}:next.mode?.ai?null:next.mode;
  return next;
}
// A request made whole against what is agreed.
function jamSettle(ask,state,id) {
  const m={...ask}, over=(from,values)=>({...values,
    ...(values.mix && {mix:{...from.mix,...values.mix}}),...(values.variants && {variants:{...from.variants,...values.variants}})});
  if(ask.live) m.live=over(state.config,ask.live);
  if(ask.change) {
    const {set,drop=[],full,...rest}=ask.change;
    const config=full?jamConfig(set):{...state.config,...over(state.config,set)};
    if(config && !full) for(const key of drop) delete config[key];
    if(config) { config.stages=state.config.stages;m.change={...rest,config,id}; } else delete m.change;
  }
  if(m.back) m.id=id;
  return m;
}
// One beat of the music in a line, to notice when two engines have parted.
const jamSum=info=>[info.section,info.groove,info.bar,info.beat,info.root,info.bass,Math.round(info.bpm*100),info.lead,info.revision].join();

// -- Time -------------------------------------------------------------------
// The host's clock as a guest sees it. Of the last answers, the one that was
// quickest there and back says the most.
function jamClock() {
  const pings=[];
  return {
    // Sent at `sent`, answered at `at` on the host's clock, back at `back`.
    pong(sent,at,back) { pings.push({trip:back-sent,offset:at-(sent+back)/2});if(pings.length>20) pings.shift(); },
    get ready() { return pings.length>=4; },
    get trip() { return pings.length?Math.min(...pings.map(ping=>ping.trip)):0; },
    // The slowest recent trip, for how far ahead commands must be stamped.
    get slowest() { return pings.length?Math.max(...pings.slice(-8).map(ping=>ping.trip)):0; },
    // Add to this machine's time to get the host's.
    get offset() { return pings.length?pings.reduce((best,ping)=>ping.trip<best.trip?ping:best).offset:0; }
  };
}
// Two sound cards never run at quite the same speed. Fed how late this
// engine sounds against the host's, in milliseconds, it says now and then by
// how many seconds to move.
function jamSteer() {
  let errors=[], until=0, level=null;
  return {
    get level() { return level; },
    feed(late,now) {
      if(now<until) return 0;
      errors.push(late);
      if(errors.length<5) return 0;
      const middle=[...errors].sort((a,b)=>a-b)[errors.length>>1];
      level=middle;
      errors=errors.slice(-7);
      if(Math.abs(middle)<6) return 0;
      errors=[];
      // Small steps are spread at 0.4%, and a large one is taken at once.
      until=now+(Math.abs(middle)<150?Math.abs(middle)/.0036:0)+1500;
      return -middle/1000;
    }
  };
}

// -- Messages ---------------------------------------------------------------
// A data channel carries short messages. Long ones, such as the log of a
// set, go in pieces.
const jamPiece=12000;
function jamCut(message) {
  const text=JSON.stringify(message), total=Math.ceil(text.length/jamPiece);
  return Array.from({length:total},(_,i)=>(i+1<total?'+':'.')+text.slice(i*jamPiece,(i+1)*jamPiece));
}
function jamJoin(heard,most=24e6) {
  let text='';
  return piece=>{
    if(typeof piece!=='string' || text.length+piece.length>most) { text='';return; }
    text+=piece.slice(1);
    if(piece[0]!=='.') return;
    const whole=text;
    text='';
    let message;
    try { message=JSON.parse(whole); } catch { return; }
    if(message && typeof message==='object') heard(message);
  };
}
// A connection's description as text a person can paste, and back.
function jamInvite(kind,sdp) {
  return 'HOUSER-'+kind+'-'+btoa(sdp).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function jamRead(text) {
  const match=String(text).replace(/\s+/g,'').match(/HOUSER-(INVITE|REPLY)-([\w-]+)/);
  if(!match || match[2].length>40000) return null;
  try {
    const sdp=atob(match[2].replaceAll('-','+').replaceAll('_','/'));
    return sdp.startsWith('v=0')?{kind:match[1],sdp}:null;
  } catch { return null; }
}
const jamName=(name,otherwise)=>(typeof name==='string'?name.replace(/\s+/g,' ').trim().slice(0,24):'')||otherwise;

// -- The host and the guests ------------------------------------------------
// Both are given a deck:
//   engine(m)          send {jam:m} to this machine's engine
//   now()              this machine's clock, in milliseconds
//   wait               how long after the engine makes a sound it is heard
//   claim()            a number for the next change
//   follow(state,m,own)  bring the panel to what was agreed. m is the
//                      command that led there, own whether it was made here
//   start(set), stop() for a guest: play along with a set, and stop
//   changed()          something the page shows is different
//   say(text)          a line for the person
// and both answer the same calls from the page: send(m,base) for a command
// from the panel, engine(m) for what the engine answers, heard(data,at) for a
// beat report and when it is heard, restored(config), playing(on), leave().
function jamHost(deck,name) {
  const seats=new Map();
  let count=0, serial=0, known=null, playing=false, extra=0, stepMs=125, waiting=[];
  const mine=new Set();
  const list=()=>[{id:0,name:jamName(name,'Host'),part:'All'},...[...seats.values()].map(({id,name,part})=>({id,name,part}))];
  const all=(message,ready)=>{ for(const seat of seats.values()) if(!ready || seat.ready) seat.link.send(message); };
  function changed() { all({seats:list()});deck.changed(); }
  // Far enough ahead that the slowest guest still has it in time.
  function lead() {
    const need=Math.max(0,...[...seats.values()].map(seat=>seat.need));
    return !seats.size?1:Math.min(48,Math.ceil((Math.max(0,need-deck.wait)+70)/stepMs)+1+extra);
  }
  function put(ask,by,seq,denied) {
    const m=jamSettle(ask,known,ask.change||ask.back?deck.claim():undefined);
    known=jamReduce(known,m);
    deck.engine({stamp:{m,lead:lead(),by,seq,...(denied && {denied})}});
  }
  // Those who came in ask for the set together, and are sent it once.
  function give(seat) {
    seat.ready=false;
    if(!playing) return;
    if(waiting.includes(seat)) return;
    waiting.push(seat);
    if(waiting.length===1) deck.engine({log:true});
  }
  function drop(seat) {
    if(!seats.delete(seat.id)) return;
    waiting=waiting.filter(other=>other!==seat);
    seat.link.close();
    // A model that was at the panel goes with the person who connected it.
    if(known?.mode?.ai && seat.ai && playing) put({ai:null},-1,0);
    changed();
  }
  function open(link) {
    const seat={id:++count,name:'Guest '+count,part:'All',need:200,link,ready:false};
    let met=false;
    return {
      heard(message) {
        if(message.ping!==undefined) {
          if(Number.isFinite(message.need)) seat.need=Math.min(4000,Math.max(0,message.need));
          return link.send({pong:message.ping,at:deck.now()});
        }
        if(message.hello) {
          if(met) return;
          const refuse=message.hello.version!==jamVersion()?'This jam runs another version of Houser. Reload both pages from the same place.':
            seats.size>=jamSeatsMost?'This jam is full.':'';
          if(refuse) { link.send({refuse});return; }
          met=true;
          seat.name=jamName(message.hello.name,seat.name);
          seats.set(seat.id,seat);
          link.send({welcome:{id:seat.id,playing}});
          deck.say(seat.name+' joined.');
          changed();
          give(seat);
          return;
        }
        if(!met || !seats.has(seat.id)) return;
        if(message.again) { extra=Math.min(12,extra+(message.again==='late'?2:0));give(seat); }
        if(message.ask && Number.isInteger(message.seq)) {
          const wish=jamCommand(message.ask);
          if(wish.change && !wish.change.set) delete wish.change;
          const {m,denied}=jamAllow(seat.part,wish);
          if(!playing || !seat.ready || !Object.keys(m).length) return link.send({no:message.seq,denied});
          if('ai' in m) for(const other of seats.values()) other.ai=other===seat && !!m.ai;
          put(m,seat.id,message.seq,denied.length?denied:null);
        }
        if(message.bye) { deck.say(seat.name+' left.');drop(seat); }
      },
      closed() { if(met && seats.has(seat.id)) { deck.say(seat.name+' lost the connection.');drop(seat); } }
    };
  }
  return {
    host:true,
    get seats() { return list().map(seat=>({...seat,me:!seat.id})); },
    get playing() { return playing; },
    get known() { return known; },
    get lead() { return lead(); },
    open,
    part(id,part) {
      const seat=seats.get(id);
      if(seat && Object.hasOwn(jamParts,part)) { seat.part=part;changed(); }
    },
    send(m,base) {
      const ask=jamAsk(m,base);
      if(!known || !Object.keys(ask).length || Object.keys(ask).every(key=>['mask','parts'].includes(key)) && ask.mask===known.mask) return;
      if('ai' in ask) for(const seat of seats.values()) seat.ai=false;
      mine.add(++serial);
      put(ask,0,serial);
    },
    engine(m) {
      if(m.log) {
        const {config,entries}=m.log;
        known??=entries.reduce((state,entry)=>jamReduce(state,entry.m),jamStart(config));
        for(const seat of waiting) { seat.ready=true;seat.link.send({set:m.log}); }
        waiting=[];
      }
      if(m.op) {
        const own=m.op.by===0;
        if(own) mine.delete(m.op.seq);
        all({op:m.op},true);
        deck.follow(known,m.op.m,own,mine.size);
      }
    },
    // The set begins. Its first command is in the engine's log already.
    play(state) { playing=true;known=state;mine.clear();for(const seat of seats.values()) give(seat);deck.changed(); },
    // Auto or the AI moved the panel, in every engine alike.
    restored(config,dj) { if(known) known={...known,config:structuredClone(config),...(known.mode?.dj && dj && !dj.ai && {mode:{dj}})}; },
    heard(data,at) {
      stepMs=15000/data.bpm;
      all({beat:{tick:data.tick,at,sum:jamSum(data)}},true);
    },
    stopped() { playing=false;known=null;waiting=[];mine.clear();for(const seat of seats.values()) seat.ready=false;all({stopped:true});deck.changed(); },
    leave() { all({bye:true});for(const seat of seats.values()) seat.link.close();seats.clear(); }
  };
}

function jamGuest(deck,link,name) {
  const clock=jamClock(), ours=new Map(), theirs=new Map(), mine=new Set();
  let id=null, seats=[], playing=false, known=null, serial=0, steer=jamSteer();
  let set=null, seated=false, anchor=null, parted=0, lone=0, asked=-Infinity, over=false, listening=true;
  function ping() { link.send({ping:deck.now(),need:clock.slowest/2+deck.wait}); }
  // The engine is told where a step of the set stands on its own clock.
  function place() {
    if(set && !seated && anchor && clock.ready && deck.ready) deck.engine({anchor:{tick:anchor.tick,at:deck.when(anchor.at-clock.offset)}});
  }
  function again(why) {
    if(deck.now()-asked<3000 || !playing) return;
    asked=deck.now();
    seated=false;set=null;
    link.send({again:why});
  }
  function compare(tick) {
    const us=ours.get(tick), them=theirs.get(tick);
    if(!us || !them || !seated) return;
    ours.delete(tick);theirs.delete(tick);
    lone=0;
    if(us.sum!==them.sum) { if(++parted>=3) { parted=0;again('parted'); } return; }
    parted=0;
    const shift=steer.feed(us.at+clock.offset-them.at,deck.now());
    if(shift) deck.engine({shift});
    deck.changed();
  }
  const trim=map=>{ while(map.size>64) map.delete(map.keys().next().value); };
  function end(text) { if(over) return;over=true;link.close();deck.ended(text); }
  const guest={
    host:false,
    get seats() { return seats.map(seat=>({...seat,me:seat.id===id})); },
    get part() { return seats.find(seat=>seat.id===id)?.part||'All'; },
    get playing() { return playing; },
    get seated() { return seated; },
    get known() { return known; },
    get trip() { return clock.trip; },
    // How far this machine is from the host, in milliseconds, or null.
    get level() { return steer.level; },
    hello() { link.send({hello:{version:jamVersion(),name:jamName(name,'')}});ping(); },
    ping,
    hear(message) {
      if(over) return;
      if(message.pong!==undefined && Number.isFinite(message.at) && Number.isFinite(message.pong)) {
        clock.pong(message.pong,message.at,deck.now());
        if(!clock.ready) ping();
        else place();
      }
      if(message.refuse) end(String(message.refuse).slice(0,200));
      if(message.welcome) { id=message.welcome.id;playing=message.welcome.playing===true;deck.joined();deck.changed(); }
      if(Array.isArray(message.seats)) {
        seats=message.seats.slice(0,jamSeatsMost+1).map(seat=>({id:seat?.id,name:jamName(seat?.name,'Guest'),part:Object.hasOwn(jamParts,seat?.part)?seat.part:'All'}));
        deck.changed();
      }
      if(message.set) {
        const config=jamConfig(message.set.config);
        if(!config || !Array.isArray(message.set.entries)) return;
        const entries=message.set.entries.filter(entry=>Number.isInteger(entry?.tick) && entry.tick>=0).map(entry=>({tick:entry.tick,m:jamCommand(entry.m)}));
        playing=true;seated=false;anchor=null;known=null;parted=lone=0;
        steer=jamSteer();ours.clear();theirs.clear();mine.clear();
        set={config,entries};
        if(listening) deck.start(set);
        deck.changed();
      }
      if(message.op && set) {
        const {tick,m,by,seq,denied}=message.op, op={tick,m:jamCommand(m)};
        if(!Number.isInteger(tick)) return;
        // An engine that has not started yet finds it in the log.
        if(deck.ready) deck.engine({op});
        else set.entries.push(op);
        const own=by===id;
        if(own) mine.delete(seq);
        if(known) {
          known=jamReduce(known,op.m);
          deck.follow(known,op.m,own,mine.size);
          if(own && denied) deck.denied(known,denied);
        }
      }
      if(message.no!==undefined) {
        mine.delete(message.no);
        if(known) deck.follow(known,{},true,mine.size);
        if(known) deck.denied(known,Array.isArray(message.denied)?message.denied:[]);
      }
      if(message.beat && Number.isInteger(message.beat.tick) && Number.isFinite(message.beat.at)) {
        anchor=message.beat;
        theirs.set(anchor.tick,anchor);trim(theirs);
        place();
        // Beats of the host that never meet one of ours are another music.
        if(seated && ++lone>12) { lone=0;again('parted'); }
        compare(anchor.tick);
      }
      if(message.stopped) { playing=false;set=null;seated=false;known=null;listening=true;deck.stop();deck.changed(); }
      if(message.bye) end('The host ended the jam. The music plays on here.');
    },
    send(m,base) {
      if(!known) return;
      const ask=jamAsk(m,base);
      if(!Object.keys(ask).length || Object.keys(ask).every(key=>['mask','parts'].includes(key)) && ask.mask===known.mask) return;
      mine.add(++serial);
      link.send({ask,seq:serial});
    },
    engine(m) {
      if(m.seated) {
        const {config,revision,mask,filter,dj}=m.seated;
        const log=set?set.entries.reduce((state,entry)=>jamReduce(state,entry.m),jamStart(set.config)):known;
        seated=true;
        known={...log,config:structuredClone(config),revision,mask,filter,mode:dj?dj.ai?{ai:true}:{dj}:null};
        deck.follow(known,{hold:m.seated.hold,...(dj && !dj.ai?{dj}:{dj:null}),...(dj?.ai && {ai:{queue:[]}})},false,0);
        deck.changed();
      }
      if(m.late!==undefined) again('late');
    },
    restored(config,dj) { if(known) known={...known,config:structuredClone(config),...(known.mode?.dj && dj && !dj.ai && {mode:{dj}})}; },
    heard(data,at) {
      ours.set(data.tick,{at,sum:jamSum(data)});trim(ours);
      compare(data.tick);
    },
    place,
    // Play and Stop here are for this listener alone.
    listen(on) {
      listening=on;
      seated=false;set=null;known=null;
      if(on && playing) { asked=-Infinity;again('play'); }
    },
    closed() { end('The connection to the host was lost. The music plays on here.'); },
    leave() { if(!over) { over=true;link.send({bye:true});link.close(); } }
  };
  return guest;
}
