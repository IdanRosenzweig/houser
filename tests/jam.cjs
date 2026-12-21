'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,djModes,djNames,djPreset,planSet,configuration,stages,stageNames,setBars,channels,makeBank,createHouser,processorSource,
  aiTrack,aiConfig,jamSeatsMost,jamParts,jamVersion,jamConfig,jamCommand,jamDiff,jamAsk,jamAllow,jamStart,jamReduce,jamSettle,jamClock,jamSteer,
  jamCut,jamJoin,jamInvite,jamRead,jamHost,jamGuest}=require('../tools/core.cjs');

// A jam is several engines given the same commands on the same steps. These
// tests run whole jams in memory: real engines, sound cards that run at
// slightly different speeds, clocks that disagree and a network that is slow
// and uneven. Time is simulated, so nothing waits and nothing is random.

const rate=8000, bank=makeBank(rate,undefined,false);
const settings=(name,seed)=>({...configuration(name),seed,manualSeed:false,stages:stages(stageNames)});
const clone=value=>JSON.parse(JSON.stringify(value));

function world({trip=60,jitter=20}={}) {
  let time=0, order=0, noise=12345;
  const events=[], machines=[];
  const random=()=>(noise=(Math.imul(noise,1664525)+1013904223)>>>0)/4294967296;
  const later=(ms,run)=>events.push({at:time+ms,order:order++,run});
  // One way of a link: in order, late by half the trip and some jitter. It
  // carries text, as a data channel does.
  function wire(net,hear) {
    let last=0, open=true;
    return {send(message) {
      if(!open) return;
      const text=JSON.stringify(message);
      last=Math.max(last,time+net.trip/2+random()*net.jitter);
      later(last-time,()=>{if(open) hear()(JSON.parse(text));});
    },close() { later(net.trip+net.jitter,()=>{open=false;}); }};
  }
  // skew: how much faster this sound card runs. ahead: what its clock says
  // beyond the true time. wait: how long its sound takes to reach the ear.
  function machine({skew=0,ahead=0,wait=30,start=0}={}) {
    const own={beats:new Map(),engine:null,origin:0,frames:0,jam:null,follows:[],says:[],ended:null,denials:[],starts:0,late:0,jumps:0,revision:0,ready:false};
    const now=()=>time+ahead;
    // When this machine's engine reaches a frame, in true time.
    const when=frame=>own.origin+frame/rate*1000/(1+skew);
    own.now=now;
    own.play=(config,opening)=>{
      own.engine=createHouser(rate,clone(config),data=>{
        data=clone(data);
        if(data.jam) { if(data.jam.late!==undefined) own.late++;return void own.jam?.engine(data.jam); }
        const at=when((data.elapsed+(data.latency||0))*rate)+wait;
        own.beats.set(data.tick,{at,notes:[data.section,data.groove,data.bar,data.beat,data.bpm,data.lead,data.revision,data.mask,...data.notes].join()});
        if(data.restored) own.jam?.restored(data.restored,data.dj);
        own.last=data;
        own.jam?.heard(data,at+ahead);
      },bank);
      own.origin=time;own.frames=0;own.ready=true;own.starts++;
      if(opening) own.engine.control(clone(opening));
    };
    own.halt=()=>{own.engine=null;own.ready=false;};
    own.deck={now,get wait() { return wait; },get ready() { return own.ready; },
      engine:m=>own.engine?.control({jam:clone(m)}),claim:()=>++own.revision,
      when:at=>(at-ahead-wait-own.origin)*(1+skew)/1000-(own.engine.latency||0)/rate,
      follow:(state,m,mineOnly,left)=>own.follows.push({state,m,own:mineOnly,left}),
      // Building the instruments takes a page a moment.
      start:set=>later(own.slow??180,()=>own.play(set.config,{jam:{join:{entries:set.entries}}})),
      stop:own.halt,changed() {},say:text=>own.says.push(text),ended:text=>{own.ended=text;},joined() {},
      denied:(state,keys)=>own.denials.push(keys)};
    machines.push(own);
    own.render=until=>{
      if(!own.engine) return;
      const L=new Float32Array(64), R=new Float32Array(64);
      while(when(own.frames+64)<=until) { own.engine.render(L,R);own.frames+=64;own.sound=Math.max(...L.map(Math.abs)); }
    };
    return own;
  }
  function run(seconds,each) {
    const end=time+seconds*1000;
    while(time<end) {
      time+=8;
      events.sort((a,b)=>a.at-b.at || a.order-b.order);
      while(events.length && events[0].at<=time) events.shift().run();
      for(const own of machines) own.render(time);
      each?.(time);
    }
  }
  function host(config,opening={mask:511,filter:0},options={}) {
    const own=machine(options);
    own.jam=jamHost(own.deck,'Ada');
    own.config=config;
    own.begin=()=>{
      own.play(config,{...opening,jam:{keep:true}});
      own.jam.play(jamReduce(jamStart(clone(config)),jamCommand(clone(opening))));
    };
    return own;
  }
  function join(to,options={},name='Guest') {
    const own=machine(options), net={trip,jitter,...options.net};
    let seat;
    const up=wire(net,()=>message=>seat.heard(message)), down=wire(net,()=>message=>own.jam.hear(message));
    own.net=net;
    seat=to.jam.open(down);
    own.seat=seat;
    own.jam=jamGuest(own.deck,up,name);
    own.jam.hello();
    const beat=()=>{ if(!own.ended && !own.gone) { own.jam.ping();later(1000,beat); } };
    later(1000,beat);
    return own;
  }
  return {run,host,join,later,get time() { return time; }};
}
// Every beat two machines both played, note for note, and how far apart in
// time they were heard.
function together(a,b,from=0) {
  let shared=0, worst=0;
  for(const [tick,beat] of b.beats) {
    const other=a.beats.get(tick);
    if(!other || other.at<from) continue;
    assert.equal(beat.notes,other.notes,'step '+tick);
    shared++;
    worst=Math.max(worst,Math.abs(beat.at-other.at));
  }
  return {shared,worst};
}

test('every config and command the page sends passes the check a jam makes, unchanged',()=>{
  const configs=[...Object.keys(presets).map((name,i)=>settings(name,i+1)),
    ...Object.keys(djModes).flatMap(mode=>djNames(mode).map(name=>({...djPreset({seed:9,manualSeed:false},name,mode),stages:stages(stageNames)}))),
    {...aiConfig(aiTrack({style:'Hard Party',tempo:140,levels:{kick:0},voiceRests:['Drop'],voiceLines:'Hook',hook:'putit',drops:'Rare'}),{seed:5}),stages:stages(stageNames)},
    {...settings('Beach',3),mode:'Custom',grid:Array.from({length:4},()=>Array(16).fill(2)),vocal:'Take',savedVocal:'Studio',voiceEdited:true,takeSteps:14.25,cutSteps:3.5,takePitch:-3,
      voice:{cuts:0,echo:140,double:false}}];
  const same=(a,b,name)=>assert.deepEqual(Object.fromEntries(Object.entries(b).sort()),Object.fromEntries(Object.entries(a).sort()),name);
  for(const config of configs) {
    same(config,jamConfig(clone(config)),config.base);
    const change={config,restart:true,id:4,mix:true,trackBars:32};
    same(config,jamCommand({change:clone(change)}).change.config,config.base);
  }
  const dj=planSet(settings('Party',4),{},{interval:60,mode:'Party'});
  for(const m of [{hold:true},{move:true},{fill:true},{jump:'Drop'},{back:true,id:3},{hardNext:true},{vocalCue:false},{djSkip:true},{dj},{dj:null},{ai:null},
    {mask:5,parts:[0,5]},{filter:-40},{live:{energy:40,mix:configuration('Beach').mix}},{live:{grid:null}},{trackBars:16},
    {ai:{queue:[{id:2,config:settings('Beach',6),bars:24}],current:1,bars:32,now:true}}]) assert.deepEqual(jamCommand(clone(m)),clone(m));
});

test('what a stranger sends cannot reach the engine unless Houser knows it',()=>{
  assert.equal(jamConfig({base:'__proto__',seed:1}),null);
  assert.equal(jamConfig({base:'Beach'}),null);
  const odd=jamConfig({...settings('Beach',1),bpm:9000,kit:'<img src=x>',loopBars:4,audition:true,mix:{kick:1e9,bass:20},hook:'<b>',sessionId:'nobody',constructor:1,grid:[[1]]});
  assert.equal(odd.bpm,presets.Beach.bpm);
  assert.equal(odd.kit,presets.Beach.kit);
  assert.equal(odd.mix.kick,presets.Beach.mix.kick);
  assert.equal(odd.mix.bass,20);
  assert.equal(odd.hook,'');
  assert(!('loopBars' in odd) && !('audition' in odd) && !Object.hasOwn(odd,'constructor'));
  assert.deepEqual(jamCommand({take:{},sample:{id:'Kick'},record:true,jam:{keep:true},live:{base:'Party',seed:3,bpm:'fast'},jump:'Groove',mask:9999,filter:.5,hold:'yes',change:{restart:true}}),{});
  assert.deepEqual(jamCommand(null),{});
  assert.deepEqual(jamCommand({dj:{mode:'Rave',interval:60}}),{});
  assert.deepEqual(jamCommand({ai:{queue:[{id:1,bars:9999,config:{}}]}}).ai,{queue:[]});
});

test('a request says what was changed and nothing else, so two people do not undo each other',()=>{
  const base=settings('Deep House',7), state=jamStart(base);
  const a=jamAsk({live:{mix:{...base.mix,kick:10}}},base), b=jamAsk({live:{mix:{...base.mix,lead:90}}},base);
  assert.deepEqual(a,{live:{mix:{kick:10}}});
  let agreed=jamReduce(state,jamSettle(a,state));
  agreed=jamReduce(agreed,jamSettle(b,agreed));
  assert.deepEqual([agreed.config.mix.kick,agreed.config.mix.lead,agreed.config.mix.bass],[10,90,base.mix.bass]);
  assert.equal(agreed.config.mode,'Custom');
  // The same for the settings that make a change on the next bar.
  const kit=jamAsk({change:{config:{...base,kit:'Hard',mode:'Custom'},restart:false,id:1}},base);
  const bass=jamAsk({change:{config:{...base,low:'Acid',mode:'Custom',voice:{cuts:0}},restart:false,id:1}},base);
  assert.deepEqual(kit.change,{restart:false,set:{kit:'Hard',mode:'Custom'},drop:[]});
  for(const [ask,id] of [[kit,5],[bass,6]]) agreed=jamReduce(agreed,jamSettle(ask,agreed,id));
  assert.deepEqual([agreed.config.kit,agreed.config.low,agreed.config.mix.kick,agreed.revision],['Hard','Acid',10,6]);
  // Something taken away is taken away for everyone.
  const plain=jamAsk({change:{config:base,restart:false}},{...base,voice:{cuts:0}});
  assert.deepEqual(plain.change.drop,['voice']);
  assert(!('voice' in jamReduce(agreed,jamSettle(plain,agreed,7)).config));
  assert.deepEqual(jamDiff(base,base),{set:{},drop:[]});
});

test('a seat may operate its own part of the panel and no other',()=>{
  assert.deepEqual(Object.keys(jamParts),['All','Beat','Voice','Style','Listen']);
  const base=settings('Deep House',7), whole={change:jamAsk({change:{config:settings('Party',8),restart:true}},base).change,mask:511,filter:0,vocalCue:false};
  assert.deepEqual(jamAllow('All',whole),{m:whole,denied:[]});
  assert.deepEqual(jamAllow('Style',whole),{m:whole,denied:[]});
  assert(!jamAllow('Beat',whole).m.change);
  const mixed={live:{mix:{kick:3},energy:20,dropStyle:'Slam',mode:'Custom'},dj:null};
  assert.deepEqual(jamAllow('Beat',mixed),{m:{live:{mix:{kick:3},mode:'Custom'}},denied:['energy','dropStyle','dj']});
  assert.deepEqual(jamAllow('Voice',mixed).m,{live:{dropStyle:'Slam',mode:'Custom'}});
  assert.deepEqual(jamAllow('Style',mixed).m,{live:{energy:20,mode:'Custom'},dj:null});
  assert.deepEqual(jamAllow('Listen',mixed).m,{});
  assert.deepEqual(jamAllow('Voice',{jump:'Drop'}).m,{jump:'Drop'});
  assert.deepEqual(jamAllow('Beat',{jump:'Drop'}),{m:{},denied:['jump']});
  assert.deepEqual(jamAllow('Voice',{change:{restart:false,set:{hook:'',kit:'Hard',mode:'Custom'},drop:['voice']}}).m,{change:{restart:false,set:{hook:'',mode:'Custom'},drop:['voice']}});
});

test('an invite is text that survives a chat window, and long messages go in pieces',()=>{
  const sdp='v=0\r\no=- 46117 2 IN IP4 127.0.0.1\r\na=ice-pwd:x/y+z==\r\n';
  const text=jamInvite('INVITE',sdp);
  assert.match(text,/^HOUSER-INVITE-[\w-]+$/);
  assert.deepEqual(jamRead('Join me!\n '+text.slice(0,30)+'\n'+text.slice(30)+' '),{kind:'INVITE',sdp});
  assert.equal(jamRead('hello'),null);
  assert.equal(jamRead('HOUSER-INVITE-bm90IGFuIHNkcA'),null);
  const heard=[], hear=jamJoin(message=>heard.push(message));
  const long={set:'é'.repeat(50000)};
  assert(jamCut(long).length>4 && jamCut({a:1}).length===1);
  for(const piece of [...jamCut(long),...jamCut({a:1}),'.not json',...jamCut({b:2})]) hear(piece);
  assert.deepEqual(heard,[long,{a:1},{b:2}]);
});

test('a guest reads the host\'s clock through an uneven network, and steers without chasing noise',()=>{
  const clock=jamClock();
  for(let i=0;i<12;i++) { const there=20+(i*7)%40, back=20+(i*13)%30;clock.pong(i*100,i*100+there+5000,i*100+there+back); }
  assert(clock.ready);
  assert(Math.abs(clock.offset-5000)<8,'offset '+clock.offset);
  const steer=jamSteer();
  let now=0;
  for(const late of [2,-3,4,1,-2,40,3,2]) assert.equal(steer.feed(late,now+=500),0);
  const off=jamSteer();
  const said=[22,20,24,21,23].map(late=>off.feed(late,now+=500));
  assert.deepEqual(said,[0,0,0,0,-.022]);
  assert.equal(off.feed(22,now+500),0,'it waits until the engine has moved');
});

test('a guest who joins late plays the same notes as the host, at the same time',()=>{
  const w=world({trip:80,jitter:30});
  const host=w.host(settings('Deep House',25),{mask:511,filter:0},{ahead:900000,wait:12});
  host.begin();
  // The host has been playing alone, and changed things, before anyone came.
  w.run(9);
  host.engine.control({live:{energy:80}});
  w.run(3);
  host.engine.control({change:{config:settings('Party',4),restart:true,id:++host.revision,mix:true,trackBars:32}});
  host.jam.play(jamReduce(host.jam.known,{change:{config:settings('Party',4),id:1}}));
  w.run(5);
  const guest=w.join(host,{skew:.0002,ahead:-3000,wait:45});
  w.run(3);
  assert.equal(guest.jam.seated,true);
  assert.deepEqual(host.says,['Guest joined.']);
  assert.deepEqual(guest.jam.seats.map(seat=>[seat.name,seat.part,seat.me]),[['Ada','All',false],['Guest','All',true]]);
  const at=w.time+12000;
  w.run(28);
  const {shared,worst}=together(host,guest,at);
  assert(shared>25,shared+' beats in common');
  assert(worst<15,'at most '+worst.toFixed(1)+' ms apart');
  assert(guest.sound>0);
  assert.equal(guest.starts,1);
  assert.equal(guest.jam.known.config.base,'Party');
});

test('what anyone does reaches every engine on the same step',()=>{
  const w=world({trip:120,jitter:50});
  const host=w.host(settings('Tech House',12));
  host.begin();
  const one=w.join(host,{skew:-.0001,wait:180},'Bo'), two=w.join(host,{ahead:77,wait:8,net:{trip:20,jitter:4}},'Cy');
  w.run(4);
  const base=()=>host.jam.known.config;
  one.jam.send({live:{mix:{...base().mix,kick:12}}},base());
  two.jam.send({live:{mix:{...base().mix,hats:3}}},base());
  w.run(1.3);
  host.jam.send({jump:'Drop'},base());
  w.run(4);
  two.jam.send({hold:true},base());
  one.jam.send({change:{config:{...settings('Garage',99)},restart:true,id:1,mix:true,trackBars:32},mask:511},base());
  w.run(6);
  one.jam.send({fill:true},base());
  two.jam.send({filter:-60},base());
  one.jam.send({mask:511^4,parts:[4,0]},base());
  w.run(5);
  two.jam.send({hardNext:true},base());
  w.run(4);
  host.jam.send({change:{config:{...base(),kit:'Hard',tonic:3},restart:false,id:1}},base());
  one.jam.send({change:{config:{...base(),low:'Acid'},restart:false,id:1}},base());
  w.run(8);
  for(const guest of [one,two]) {
    const {shared}=together(host,guest);
    assert(shared>45,shared+' beats in common');
    assert.equal(guest.starts,1,'nobody had to start again');
    assert.equal(guest.late,0);
    const strip=({mode,...rest})=>rest;
    assert.deepEqual(strip(guest.jam.known),strip(host.jam.known));
  }
  const {config,mask,filter,parts}=host.jam.known;
  assert.deepEqual([config.base,config.kit,config.low,config.tonic,mask,filter],['Garage','Hard','Acid',3,511^4,-60]);
  assert.deepEqual(parts,[4,0]);
  // A slow guest makes everyone's commands land later, by less than a second.
  assert(host.jam.lead>=3 && host.jam.lead<=8,'lead '+host.jam.lead);
  // Everyone's panel was told, and the person who asked was told it is theirs.
  assert(one.follows.some(({m,own})=>m.fill && own) && two.follows.some(({m,own})=>m.fill && !own) && host.follows.some(({m,own})=>m.fill && !own));
});

test('Auto runs in every engine alike, and so does the AI\'s set list',()=>{
  const w=world();
  const config={...djPreset({seed:25,manualSeed:false},'Party','Party'),stages:stages(stageNames)};
  const host=w.host(config,{mask:511,filter:0,dj:planSet(config,{},{interval:30,mode:'Party'})});
  host.begin();
  w.run(20);
  const guest=w.join(host,{skew:.0001});
  w.run(50);
  const {shared}=together(host,guest);
  assert(shared>80);
  assert(host.last.dj.queue && guest.last.dj.queue);
  assert.deepEqual(guest.last.dj.queue,host.last.dj.queue);
  assert.deepEqual(guest.jam.known.config,host.jam.known.config);
  assert.notEqual(host.jam.known.config.seed,25,'Auto changed track');
  // A guest hands the panel to a model of theirs. When they leave, it goes too.
  const track=(id,style)=>({id,bars:16,config:{...aiConfig(aiTrack({style}),{seed:id}),stages:stages(stageNames)}});
  guest.jam.send({dj:null},host.jam.known.config);
  guest.jam.send({ai:{queue:[track(1,'Beach'),track(2,'Garage')]}},host.jam.known.config);
  w.run(12);
  assert.equal(host.last.dj.ai,true);
  assert.equal(host.last.dj.current,1);
  assert.equal(host.jam.known.config.base,'Beach');
  together(host,guest);
  guest.jam.leave();guest.gone=true;
  w.run(3);
  assert.equal(host.last.dj,null);
  assert.equal(host.jam.known.mode,null);
  assert.deepEqual(host.says,['Guest joined.','Guest left.']);
  assert.equal(host.jam.seats.length,1);
});

test('the host decides who operates what, and a request outside a part comes back',()=>{
  const w=world();
  const host=w.host(settings('Deep House',5));
  host.begin();
  const guest=w.join(host);
  w.run(4);
  host.jam.part(1,'Beat');
  w.run(1);
  assert.equal(guest.jam.part,'Beat');
  const base=host.jam.known.config;
  guest.jam.send({live:{energy:3}},base);
  guest.jam.send({live:{mix:{...base.mix,bass:11}},dj:null},base);
  w.run(3);
  assert.equal(host.jam.known.config.energy,base.energy);
  assert.equal(host.jam.known.config.mix.bass,11);
  assert.deepEqual(guest.denials,[['energy'],['dj']]);
  // Its panel is put back to what everyone has.
  assert.equal(guest.follows.at(-1).state.config.energy,base.energy);
  assert.equal(guest.follows.at(-1).left,0);
  host.jam.part(1,'Nonsense');
  assert.equal(host.jam.seats[1].part,'Beat');
  together(host,guest);
});

test('a guest that falls behind comes back level by itself',()=>{
  const w=world({trip:40,jitter:10});
  const host=w.host(settings('Acid House',5));
  host.begin();
  const guest=w.join(host);
  w.run(5);
  // The network stalls. A command arrives after its step has passed.
  guest.net.trip=3000;
  w.run(1);
  host.jam.send({live:{energy:10}},host.jam.known.config);
  w.run(1);
  guest.net.trip=40;
  w.run(12);
  assert(guest.late>=1);
  assert.equal(guest.starts,2);
  assert.equal(guest.jam.seated,true);
  assert.equal(guest.jam.known.config.energy,10);
  guest.beats.clear();
  w.run(8);
  assert(together(host,guest).shared>10);
  // An engine that is playing something else is noticed, too.
  guest.engine.control({hardNext:true});
  w.run(12);
  assert.equal(guest.starts,3);
  guest.beats.clear();
  w.run(5);
  assert(together(host,guest).shared>6);
  // A machine that slept wakes far behind and catches up without starting again.
  guest.origin+=1400;
  w.run(8);
  guest.beats.clear();
  w.run(6);
  const {shared,worst}=together(host,guest);
  assert(shared>6 && worst<25,shared+' beats, '+worst+' ms');
  assert.equal(guest.starts,3);
});

test('the host starts and stops the set, and leaving leaves the music on',()=>{
  const w=world();
  const host=w.host(settings('Garage',5));
  const guest=w.join(host);
  w.run(2);
  assert.equal(guest.jam.playing,false);
  assert.equal(guest.starts,0);
  assert.equal(host.jam.playing,false);
  host.begin();
  w.run(4);
  assert.equal(guest.jam.seated,true);
  together(host,guest);
  host.halt();host.jam.stopped();
  w.run(1);
  assert.equal(guest.engine,null);
  host.beats.clear();guest.beats.clear();
  host.config=settings('Beach',8);
  host.play(host.config,{mask:511,filter:0,jam:{keep:true}});
  host.jam.play(jamStart(clone(host.config)));
  w.run(5);
  assert(together(host,guest).shared>3);
  // A guest stops listening, and comes back to the set where it is by then.
  guest.halt();guest.jam.listen(false);
  w.run(5);
  assert.equal(guest.jam.playing,true);
  guest.jam.listen(true);
  guest.beats.clear();
  w.run(4);
  assert.equal(guest.jam.seated,true);
  assert(together(host,guest).shared>3);
  host.jam.leave();
  w.run(1);
  assert.match(guest.ended,/The host ended the jam/);
  assert(guest.engine && guest.last,'the guest plays on alone');
  guest.engine.control({live:{energy:5}});
  w.run(2);
});

test('a jam has room for so many, and only for Housers that compose alike',()=>{
  const w=world(), host=w.host(settings('Garage',5));
  const guests=Array.from({length:jamSeatsMost+1},(_,i)=>w.join(host,{},'G'+i));
  w.run(2);
  assert.equal(host.jam.seats.length,jamSeatsMost+1);
  assert.equal(guests.filter(guest=>guest.ended==='This jam is full.').length,1);
  const said=[], seat=host.jam.open({send:message=>said.push(message),close() {}});
  seat.heard({hello:{version:'other',name:'x'}});
  assert.match(said[0].refuse,/another version/);
  // Nothing is taken from someone who has not been let in.
  seat.heard({ask:{hardNext:true},seq:1});
  assert.equal(said.length,1);
  assert.equal(jamVersion(),jamVersion(processorSource()));
  assert.notEqual(jamVersion('a'),jamVersion('b'));
  guests[0].seat.closed();
  assert.match(host.says.at(-1),/lost the connection/);
});

test('without a jam the engine is as it was: the log changes no sample',()=>{
  const play=opening=>{
    const engine=createHouser(rate,settings('Party',3),()=>{},bank), L=new Float32Array(rate*6), R=new Float32Array(rate*6);
    engine.control({mask:511,filter:0,...opening});
    engine.render(L.subarray(0,rate*2),R.subarray(0,rate*2));
    engine.control({live:{energy:90}});
    engine.render(L.subarray(rate*2),R.subarray(rate*2));
    return L;
  };
  assert.deepEqual(play({jam:{keep:true}}),play({}));
});

test('the room server passes invites under a code, and serves the page and nothing else',async t=>{
  const {serve,file}=require('../tools/jam-server.cjs');
  for(const name of ['/','/index.html?x=1','/engine.js','/docs/vocals.md']) assert(file(name),name);
  for(const name of ['/../package.json','/%2e%2e/secret.js','/.git/config','/tools/jam-server.cjs','/tests/jam.cjs','/.claude/launch.json','/dist/../x.js','/%','/a/b.js']) assert.equal(file(name),null,name);
  const server=serve({patience:60,most:4});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(()=>server.close());
  const at='http://127.0.0.1:'+server.address().port;
  const call=async(path,body,headers={})=>{
    const response=await fetch(at+'/jam/'+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body||{})});
    return {status:response.status,...await response.json()};
  };
  assert.deepEqual(await (await fetch(at+'/jam/hello')).json(),{rooms:true});
  const page=await fetch(at+'/');
  assert.match(page.headers.get('content-type'),/html/);
  assert.match(await page.text(),/jam-view\.js/);
  assert.equal((await fetch(at+'/tools/jam-server.cjs')).status,404);
  const room=await call('open');
  assert.match(room.code,/^[A-HJKMNP-Z]{6}$/);
  assert.equal((await call('knock',{code:'AAAAAA'})).status,404);
  assert.equal((await call('knock',{code:{}})).status,404);
  // The host is waiting when the guest knocks, and is woken.
  const waiting=call('wait',{box:room.box}), guest=await call('knock',{code:room.code});
  const [{knock}]=(await waiting).messages;
  await call('post',{box:room.box,to:knock,text:'the invite'});
  assert.deepEqual((await call('wait',{box:guest.box})).messages,[{from:room.code,text:'the invite'}]);
  await call('post',{box:guest.box,to:room.code,text:'the reply'});
  assert.deepEqual((await call('wait',{box:room.box})).messages,[{from:knock,text:'the reply'}]);
  assert.deepEqual((await call('wait',{box:room.box})).messages,[],'nothing is read twice');
  // Nobody reads a mailbox by its address, and no other site may ask.
  assert.equal((await call('wait',{box:room.code})).status,404);
  assert.equal((await call('open',{},{origin:'https://elsewhere.example'})).status,403);
  assert.equal((await call('post',{box:guest.box,to:room.code,text:'x'.repeat(61000)})).status,413);
  await call('open');await call('open');
  assert.equal((await call('open')).status,503,'the server fills up');
  await call('close',{box:room.box});
  assert.equal((await call('knock',{code:room.code})).status,404);
});

test('Jam has its own box beside the deck, and only its own files open connections',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const page=read('index.html');
  const top=page.slice(page.indexOf('<div class="top">'),page.indexOf('<section class="panel setStrip"'));
  assert(top.indexOf('<section class="deck"')>0 && top.indexOf('<section class="deck"')<top.indexOf('<aside id="jam"'));
  const box=top.slice(top.indexOf('<aside id="jam"'),top.indexOf('</aside>'));
  for(const id of ['jamStart','jamJoin','jamLeave','jamSeats','jamLine']) assert(box.includes('id="'+id+'"'),id);
  assert(!/Soon|disabled/.test(box));
  // Every element the jam's page code asks for is there.
  for(const [,id] of read('jam-view.js').matchAll(/\$\('(\w+)'\)/g)) assert(page.includes('id="'+id+'"'),id);
  // The music does not know about a jam's people or its network: the engine
  // only keeps time, and the panel and the modes only follow.
  for(const file of ['presets.js','dj.js','mode-view.js','panel.js','score.js','ai-view.js']) assert(!/\bjam/i.test(read(file).replace(/\/\/.*/g,'')),file);
  for(const file of fs.readdirSync(path.join(__dirname,'..')).filter(name=>name.endsWith('.js') && name!=='jam-view.js'))
    assert(!/WebSocket|RTCPeerConnection|BroadcastChannel|EventSource/.test(read(file)),file);
  // What other people wrote is shown as text.
  assert(!/innerHTML|insertAdjacentHTML/.test(read('jam-view.js')));
});
