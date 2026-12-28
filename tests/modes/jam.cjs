'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {presets,dj_modes,dj_names,dj_preset,plan_set,configuration,stages,stage_names,set_bars,channels,make_bank,create_houser,processor_source,ai_track,ai_config,jam_seats_most,jam_parts,jam_version,jam_config,jam_command,jam_diff,jam_ask,jam_allow,jam_start,jam_reduce,jam_settle,jam_clock,jam_steer,jam_cut,jam_join,jam_invite,jam_read,jam_host,jam_guest}=require('#core');

// a jam is several engines given the same commands on the same steps.
// these tests run whole jams in memory: real engines, sound cards that run at slightly different speeds, clocks that disagree and a network that is slow and uneven.
// time is simulated, so nothing waits and nothing is random.

const rate=8000, bank=make_bank(rate,undefined,false);
const settings=(name,seed)=>({...configuration(name),seed,manual_seed:false,stages:stages(stage_names)});
const clone=value=>JSON.parse(JSON.stringify(value));

function world({trip=60,jitter=20}={}) {
  let time=0, order=0, noise=12345;
  const events=[], machines=[];
  const random=()=>(noise=(Math.imul(noise,1664525)+1013904223)>>>0)/4294967296;
  const later=(ms,run)=>events.push({at:time+ms,order:order++,run});

  // one way of a link: in order, late by half the trip and some jitter. it carries text, as a data channel does.
  function wire(net,hear) {
    let last=0, open=true;

    return {send(message) {
      if (!open) {
        return;
      }

      const text=JSON.stringify(message);
      last=Math.max(last,time+net.trip/2+random()*net.jitter);

      later(last-time,()=>{
        if (open) {
          hear()(JSON.parse(text));
        }
      });
    },close() { later(net.trip+net.jitter,()=>{open=false;}); }};
  }

  // skew: how much faster this sound card runs. ahead: what its clock says beyond the true time. wait: how long its sound takes to reach the ear.
  function machine({skew=0,ahead=0,wait=30,start=0}={}) {
    const own={beats:new Map(),engine:null,origin:0,frames:0,jam:null,follows:[],says:[],ended:null,denials:[],starts:0,late:0,jumps:0,revision:0,ready:false};
    const now=()=>time+ahead;
    // when this machine's engine reaches a frame, in true time.
    const when=frame=>own.origin+frame/rate*1000/(1+skew);
    own.now=now;

    own.play=(config,opening)=>{
      own.engine=create_houser(rate,clone(config),data=>{
        data=clone(data);

        if (data.jam) {
          if (data.jam.late!==undefined) {
            own.late++;
          }

          return void own.jam?.engine(data.jam);
        }

        const at=when((data.elapsed+(data.latency||0))*rate)+wait;
        own.beats.set(data.tick,{at,notes:[data.section,data.groove,data.bar,data.beat,data.bpm,data.lead,data.revision,data.mask,...data.notes].join()});

        if (data.restored) {
          own.jam?.restored(data.restored,data.dj);
        }

        own.last=data;
        own.jam?.heard(data,at+ahead);
      },bank);

      own.origin=time;
      own.frames=0;
      own.ready=true;
      own.starts++;

      if (opening) {
        own.engine.control(clone(opening));
      }
    };

    own.halt=()=>{own.engine=null;own.ready=false;};

    own.deck={
      now,
      get wait() { return wait; },
      get ready() { return own.ready; },
      engine:m=>own.engine?.control({jam:clone(m)}),
      claim:()=>++own.revision,
      when:at=>(at-ahead-wait-own.origin)*(1+skew)/1000-(own.engine.latency||0)/rate,
      follow:(state,m,mine_only,left)=>own.follows.push({state,m,own:mine_only,left}),
      // building the instruments takes a page a moment.
      start:set=>later(own.slow??180,()=>own.play(set.config,{jam:{join:{entries:set.entries}}})),
      stop:own.halt,
      changed() {},
      say:text=>own.says.push(text),
      ended:text=>{own.ended=text;},
      joined() {},
      denied:(state,keys)=>own.denials.push(keys)
    };

    machines.push(own);

    own.render=until=>{
      if (!own.engine) {
        return;
      }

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
    own.jam=jam_host(own.deck,'Ada');
    own.config=config;

    own.begin=()=>{
      own.play(config,{...opening,jam:{keep:true}});
      own.jam.play(jam_reduce(jam_start(clone(config)),jam_command(clone(opening))));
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
    own.jam=jam_guest(own.deck,up,name);
    own.jam.hello();

    const beat=()=>{
      if (!own.ended && !own.gone) {
        own.jam.ping();
        later(1000,beat);
      }
    };

    later(1000,beat);
    return own;
  }

  return {run,host,join,later,get time() { return time; }};
}

// every beat two machines both played, note for note, and how far apart in time they were heard.
function together(a,b,from=0) {
  let shared=0, worst=0;

  for(const [tick,beat] of b.beats) {
    const other=a.beats.get(tick);

    if (!other || other.at<from) {
      continue;
    }

    assert.equal(beat.notes,other.notes,'step '+tick);
    shared++;
    worst=Math.max(worst,Math.abs(beat.at-other.at));
  }

  return {shared,worst};
}

test('every config and command the page sends passes the check a jam makes, unchanged',()=>{
  const configs=[
    ...Object.keys(presets).map((name,i)=>settings(name,i+1)),
    ...Object.keys(dj_modes).flatMap(mode=>dj_names(mode).map(name=>({...dj_preset({seed:9,manual_seed:false},name,mode),stages:stages(stage_names)}))),
    {...ai_config(ai_track({style:'Bass House',tempo:140,levels:{kick:0},voice_rests:['Drop'],voice_lines:'Hook',hook:'putit',drops:'Rare'}),{seed:5}),stages:stages(stage_names)},
    {
      ...settings('Tropical House',3),
      mode:'Custom',
      grid:Array.from({length:4},()=>Array(16).fill(2)),
      vocal:'Take',
      saved_vocal:'Studio',
      voice_edited:true,
      take_steps:14.25,
      cut_steps:3.5,
      take_pitch:-3,
      voice:{cuts:0,echo:140,double:false}
    }
  ];

  const same=(a,b,name)=>assert.deepEqual(Object.fromEntries(Object.entries(b).sort()),Object.fromEntries(Object.entries(a).sort()),name);

  for(const config of configs) {
    same(config,jam_config(clone(config)),config.base);
    const change={config,restart:true,id:4,mix:true,track_bars:32};
    same(config,jam_command({change:clone(change)}).change.config,config.base);
  }

  const dj=plan_set(settings('Pop House',4),{},{interval:60,mode:'Party'});

  for(const m of [
    {hold:true},{move:true},{fill:true},{jump:'Drop'},{back:true,id:3},{hard_next:true},{vocal_cue:false},{dj_skip:true},{dj},{dj:null},{ai:null},
    {mask:5,parts:[0,5]},{filter:-40},{live:{energy:40,mix:configuration('Tropical House').mix}},{live:{grid:null}},{track_bars:16},
    {ai:{queue:[{id:2,config:settings('Tropical House',6),bars:24}],current:1,bars:32,now:true}}
  ]) assert.deepEqual(jam_command(clone(m)),clone(m));
});

test('what a stranger sends cannot reach the engine unless Houser knows it',()=>{
  assert.equal(jam_config({base:'__proto__',seed:1}),null);
  assert.equal(jam_config({base:'Tropical House'}),null);
  const odd=jam_config({...settings('Tropical House',1),bpm:9000,kit:'<img src=x>',loop_bars:4,audition:true,mix:{kick:1e9,bass:20},hook:'<b>',session_id:'nobody',constructor:1,grid:[[1]]});
  assert.equal(odd.bpm,presets['Tropical House'].bpm);
  assert.equal(odd.kit,presets['Tropical House'].kit);
  assert.equal(odd.mix.kick,presets['Tropical House'].mix.kick);
  assert.equal(odd.mix.bass,20);
  assert.equal(odd.hook,'');
  assert(!('loop_bars' in odd) && !('audition' in odd) && !Object.hasOwn(odd,'constructor'));
  assert.deepEqual(jam_command({take:{},sample:{id:'Kick'},record:true,jam:{keep:true},live:{base:'Pop House',seed:3,bpm:'fast'},jump:'Groove',mask:9999,filter:.5,hold:'yes',change:{restart:true}}),{});
  assert.deepEqual(jam_command(null),{});
  assert.deepEqual(jam_command({dj:{mode:'Rave',interval:60}}),{});
  assert.deepEqual(jam_command({ai:{queue:[{id:1,bars:9999,config:{}}]}}).ai,{queue:[]});
});

test('a request says what was changed and nothing else, so two people do not undo each other',()=>{
  const base=settings('Deep House',7), state=jam_start(base);
  const a=jam_ask({live:{mix:{...base.mix,kick:10}}},base), b=jam_ask({live:{mix:{...base.mix,lead:90}}},base);
  assert.deepEqual(a,{live:{mix:{kick:10}}});
  let agreed=jam_reduce(state,jam_settle(a,state));
  agreed=jam_reduce(agreed,jam_settle(b,agreed));
  assert.deepEqual([agreed.config.mix.kick,agreed.config.mix.lead,agreed.config.mix.bass],[10,90,base.mix.bass]);
  assert.equal(agreed.config.mode,'Custom');
  // the same for the settings that make a change on the next bar.
  const kit=jam_ask({change:{config:{...base,kit:'Hard',mode:'Custom'},restart:false,id:1}},base);
  const bass=jam_ask({change:{config:{...base,low:'Acid',mode:'Custom',voice:{cuts:0}},restart:false,id:1}},base);
  assert.deepEqual(kit.change,{restart:false,set:{kit:'Hard',mode:'Custom'},drop:[]});
  for(const [ask,id] of [[kit,5],[bass,6]]) agreed=jam_reduce(agreed,jam_settle(ask,agreed,id));
  assert.deepEqual([agreed.config.kit,agreed.config.low,agreed.config.mix.kick,agreed.revision],['Hard','Acid',10,6]);
  // something taken away is taken away for everyone.
  const plain=jam_ask({change:{config:base,restart:false}},{...base,voice:{cuts:0}});
  assert.deepEqual(plain.change.drop,['voice']);
  assert(!('voice' in jam_reduce(agreed,jam_settle(plain,agreed,7)).config));
  assert.deepEqual(jam_diff(base,base),{set:{},drop:[]});
});

test('a seat may operate its own part of the panel and no other',()=>{
  assert.deepEqual(Object.keys(jam_parts),['All','Beat','Voice','Style','Listen']);
  const base=settings('Deep House',7), whole={change:jam_ask({change:{config:settings('Pop House',8),restart:true}},base).change,mask:511,filter:0,vocal_cue:false};
  assert.deepEqual(jam_allow('All',whole),{m:whole,denied:[]});
  assert.deepEqual(jam_allow('Style',whole),{m:whole,denied:[]});
  assert(!jam_allow('Beat',whole).m.change);
  const mixed={live:{mix:{kick:3},energy:20,drop_style:'Slam',mode:'Custom'},dj:null};
  assert.deepEqual(jam_allow('Beat',mixed),{m:{live:{mix:{kick:3},mode:'Custom'}},denied:['energy','drop_style','dj']});
  assert.deepEqual(jam_allow('Voice',mixed).m,{live:{drop_style:'Slam',mode:'Custom'}});
  assert.deepEqual(jam_allow('Style',mixed).m,{live:{energy:20,mode:'Custom'},dj:null});
  assert.deepEqual(jam_allow('Listen',mixed).m,{});
  assert.deepEqual(jam_allow('Voice',{jump:'Drop'}).m,{jump:'Drop'});
  assert.deepEqual(jam_allow('Beat',{jump:'Drop'}),{m:{},denied:['jump']});
  assert.deepEqual(jam_allow('Voice',{change:{restart:false,set:{hook:'',kit:'Hard',mode:'Custom'},drop:['voice']}}).m,{change:{restart:false,set:{hook:'',mode:'Custom'},drop:['voice']}});
});

test('an invite is text that survives a chat window, and long messages go in pieces',()=>{
  const sdp='v=0\r\no=- 46117 2 IN IP4 127.0.0.1\r\na=ice-pwd:x/y+z==\r\n';
  const text=jam_invite('INVITE',sdp);
  assert.match(text,/^HOUSER-INVITE-[\w-]+$/);
  assert.deepEqual(jam_read('Join me!\n '+text.slice(0,30)+'\n'+text.slice(30)+' '),{kind:'INVITE',sdp});
  assert.equal(jam_read('hello'),null);
  assert.equal(jam_read('HOUSER-INVITE-bm90IGFuIHNkcA'),null);
  const heard=[], hear=jam_join(message=>heard.push(message));
  const long={set:'é'.repeat(50000)};
  assert(jam_cut(long).length>4 && jam_cut({a:1}).length===1);
  for(const piece of [...jam_cut(long),...jam_cut({a:1}),'.not json',...jam_cut({b:2})]) hear(piece);
  assert.deepEqual(heard,[long,{a:1},{b:2}]);
});

test('a guest reads the host\'s clock through an uneven network, and steers without chasing noise',()=>{
  const clock=jam_clock();
  for(let i=0;i<12;i++) { const there=20+(i*7)%40, back=20+(i*13)%30;clock.pong(i*100,i*100+there+5000,i*100+there+back); }
  assert(clock.ready);
  assert(Math.abs(clock.offset-5000)<8,'offset '+clock.offset);
  const steer=jam_steer();
  let now=0;
  for(const late of [2,-3,4,1,-2,40,3,2]) assert.equal(steer.feed(late,now+=500),0);
  const off=jam_steer();
  const said=[22,20,24,21,23].map(late=>off.feed(late,now+=500));
  assert.deepEqual(said,[0,0,0,0,-.022]);
  assert.equal(off.feed(22,now+500),0,'it waits until the engine has moved');
});

test('a guest who joins late plays the same notes as the host, at the same time',()=>{
  const w=world({trip:80,jitter:30});
  const host=w.host(settings('Deep House',25),{mask:511,filter:0},{ahead:900000,wait:12});
  host.begin();
  // the host has been playing alone, and changed things, before anyone came.
  w.run(9);
  host.engine.control({live:{energy:80}});
  w.run(3);
  host.engine.control({change:{config:settings('Pop House',4),restart:true,id:++host.revision,mix:true,track_bars:32}});
  host.jam.play(jam_reduce(host.jam.known,{change:{config:settings('Pop House',4),id:1}}));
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
  assert.equal(guest.jam.known.config.base,'Pop House');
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
  one.jam.send({change:{config:{...settings('Garage',99)},restart:true,id:1,mix:true,track_bars:32},mask:511},base());
  w.run(6);
  one.jam.send({fill:true},base());
  two.jam.send({filter:-60},base());
  one.jam.send({mask:511^4,parts:[4,0]},base());
  w.run(5);
  two.jam.send({hard_next:true},base());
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
  // a slow guest makes everyone's commands land later, by less than a second.
  assert(host.jam.lead>=3 && host.jam.lead<=8,'lead '+host.jam.lead);
  // everyone's panel was told, and the person who asked was told it is theirs.
  assert(one.follows.some(({m,own})=>m.fill && own) && two.follows.some(({m,own})=>m.fill && !own) && host.follows.some(({m,own})=>m.fill && !own));
});

test('Auto runs in every engine alike, and so does the AI\'s set list',()=>{
  const w=world();
  const config={...dj_preset({seed:25,manual_seed:false},'Pop House','Party'),stages:stages(stage_names)};
  const host=w.host(config,{mask:511,filter:0,dj:plan_set(config,{},{interval:30,mode:'Party'})});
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
  // a guest hands the panel to a model of theirs. when they leave, it goes too.
  const track=(id,style)=>({id,bars:16,config:{...ai_config(ai_track({style}),{seed:id}),stages:stages(stage_names)}});
  guest.jam.send({dj:null},host.jam.known.config);
  guest.jam.send({ai:{queue:[track(1,'Tropical House'),track(2,'Garage')]}},host.jam.known.config);
  w.run(12);
  assert.equal(host.last.dj.ai,true);
  assert.equal(host.last.dj.current,1);
  assert.equal(host.jam.known.config.base,'Tropical House');
  together(host,guest);
  guest.jam.leave();
  guest.gone=true;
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
  // its panel is put back to what everyone has.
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
  // the network stalls. a command arrives after its step has passed.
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
  // an engine that is playing something else is noticed, too.
  guest.engine.control({hard_next:true});
  w.run(12);
  assert.equal(guest.starts,3);
  guest.beats.clear();
  w.run(5);
  assert(together(host,guest).shared>6);
  // a machine that slept wakes far behind and catches up without starting again.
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
  host.halt();
  host.jam.stopped();
  w.run(1);
  assert.equal(guest.engine,null);
  host.beats.clear();
  guest.beats.clear();
  host.config=settings('Tropical House',8);
  host.play(host.config,{mask:511,filter:0,jam:{keep:true}});
  host.jam.play(jam_start(clone(host.config)));
  w.run(5);
  assert(together(host,guest).shared>3);
  // a guest stops listening, and comes back to the set where it is by then.
  guest.halt();
  guest.jam.listen(false);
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
  const guests=Array.from({length:jam_seats_most+1},(_,i)=>w.join(host,{},'G'+i));
  w.run(2);
  assert.equal(host.jam.seats.length,jam_seats_most+1);
  assert.equal(guests.filter(guest=>guest.ended==='This jam is full.').length,1);
  const said=[], seat=host.jam.open({send:message=>said.push(message),close() {}});
  seat.heard({hello:{version:'other',name:'x'}});
  assert.match(said[0].refuse,/another version/);
  // nothing is taken from someone who has not been let in.
  seat.heard({ask:{hard_next:true},seq:1});
  assert.equal(said.length,1);
  assert.equal(jam_version(),jam_version(processor_source()));
  assert.notEqual(jam_version('a'),jam_version('b'));
  guests[0].seat.closed();
  assert.match(host.says.at(-1),/lost the connection/);
});

test('without a jam the engine is as it was: the log changes no sample',()=>{
  const play=opening=>{
    const engine=create_houser(rate,settings('Pop House',3),()=>{},bank), L=new Float32Array(rate*6), R=new Float32Array(rate*6);
    engine.control({mask:511,filter:0,...opening});
    engine.render(L.subarray(0,rate*2),R.subarray(0,rate*2));
    engine.control({live:{energy:90}});
    engine.render(L.subarray(rate*2),R.subarray(rate*2));
    return L;
  };

  assert.deepEqual(play({jam:{keep:true}}),play({}));
});

test('the room server passes invites under a code, and serves the page and nothing else',async t=>{
  const {serve,served_file:file}=require('#server');
  for(const name of ['/','/index.html?x=1','/audio/engine.js','/docs/vocals.md']) assert(file(name),name);
  for(const name of ['/../package.json','/%2e%2e/secret.js','/.git/config','/deploy/server.cjs','/tests/jam.cjs','/.claude/launch.json','/dist/../x.js','/%','/a/b/c.js']) assert.equal(file(name),null,name);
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
  assert.match(await page.text(),/jam_view\.js/);
  assert.equal((await fetch(at+'/deploy/server.cjs')).status,404);
  assert.equal((await fetch(at+'/package.json')).status,404);
  const room=await call('open');
  assert.match(room.code,/^[A-HJKMNP-Z]{6}$/);
  assert.equal((await call('knock',{code:'AAAAAA'})).status,404);
  assert.equal((await call('knock',{code:{}})).status,404);
  // the host is waiting when the guest knocks, and is woken.
  const waiting=call('wait',{box:room.box}), guest=await call('knock',{code:room.code});
  const [{knock}]=(await waiting).messages;
  await call('post',{box:room.box,to:knock,text:'the invite'});
  assert.deepEqual((await call('wait',{box:guest.box})).messages,[{from:room.code,text:'the invite'}]);
  await call('post',{box:guest.box,to:room.code,text:'the reply'});
  assert.deepEqual((await call('wait',{box:room.box})).messages,[{from:knock,text:'the reply'}]);
  assert.deepEqual((await call('wait',{box:room.box})).messages,[],'nothing is read twice');
  // nobody reads a mailbox by its address, and no other site may ask.
  assert.equal((await call('wait',{box:room.code})).status,404);
  assert.equal((await call('open',{},{origin:'https://elsewhere.example'})).status,403);
  assert.equal((await call('post',{box:guest.box,to:room.code,text:'x'.repeat(61000)})).status,413);
  await call('open');
  await call('open');
  assert.equal((await call('open')).status,503,'the server fills up');
  await call('close',{box:room.box});
  assert.equal((await call('knock',{code:room.code})).status,404);
});

test('the list of voices that have arrived is checked, and only the host gives one',()=>{
  const {jam_command}=require('#core'), {read_source:read}=require('#paths');
  assert.deepEqual(jam_command({ready:['corey','nobody',4]}),{ready:['corey']});
  assert.deepEqual(jam_command({ready:null}),{ready:null});
  assert.deepEqual(jam_command({ready:'corey'}),{});
  assert.match(read('jam.js'),/const wish=jam_command\(message\.ask\);\s+delete wish\.ready;/);
});

test('Jam has its own box beside the deck, and only its own files open connections',()=>{
  const {read_source:read,script_names}=require('#paths');
  const page=read('index.html');
  const top=page.slice(page.indexOf('<div class="top">'),page.indexOf('<section class="panel set_strip"'));
  assert(top.indexOf('<section class="deck"')>0 && top.indexOf('<section class="deck"')<top.indexOf('<aside id="jam"'));
  const box=top.slice(top.indexOf('<aside id="jam"'),top.indexOf('</aside>'));
  for(const id of ['jam_start','jam_join','jam_leave','jam_seats','jam_line']) assert(box.includes('id="'+id+'"'),id);
  assert(!/Soon|disabled/.test(box));
  // every element the jam's page code asks for is there.
  for(const [,id] of read('jam_view.js').matchAll(/\$\('(\w+)'\)/g)) assert(page.includes('id="'+id+'"'),id);
  // the music does not know about a jam's people or its network: the engine only keeps time, and the panel and the modes only follow.
  for(const file of ['presets.js','dj.js','mode_view.js','panel.js','score.js','ai_view.js']) assert(!/\bjam/i.test(read(file).replace(/\/\/.*/g,'')),file);
  for(const file of script_names().filter(name=>name!=='jam_view.js'))assert(!/WebSocket|RTCPeerConnection|BroadcastChannel|EventSource/.test(read(file)),file);
  // what other people wrote is shown as text.
  assert(!/innerHTML|insertAdjacentHTML/.test(read('jam_view.js')));
});
