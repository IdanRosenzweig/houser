'use strict';

// the jam as the page shows it: the box beside the deck, the dialog that connects people, the connections themselves and this machine's side of the jam. jam.js decides what is said between Housers and what may arrive; this file carries it over WebRTC, tells it when this machine's sound is heard, and moves the panel when someone else has moved it.
//
// two people are connected by an invite and a reply.
// on a page served by deploy/server.cjs they pass through a room with a short code; on any other they are pasted into a chat by hand.
// the music's commands then travel directly between the browsers, and no sound is sent.
function jam_view(panel,modes) {
  const box=$('jam'), dialog=$('jam_dialog'), seats_list=$('jam_seats'), line=$('jam_line'), name_field=$('jam_name');
  const invite_text=$('jam_invite'), reply_in=$('jam_reply_in'), code_in=$('jam_code_in'), reply_text=$('jam_reply'), note=$('jam_note');
  name_field.value=jam_name(read_setting(storage+'-jam-name'),'');

  name_field.onchange=()=>{
    name_field.value=jam_name(name_field.value,'');
    try { localStorage.setItem(storage+'-jam-name',JSON.stringify(name_field.value)); } catch {}
  };

  // role: this machine's host or guest from jam.js, while there is a jam. clock_of: where the engine's first frame stands on the audio clock. before: the panel's config as it was before the person's next touch.
  let role=null, clock_of=null, before=null, missed={}, said='', halting=false, starting=Promise.resolve();
  const mark=()=>{ before=session?panel.resolved():null; };

  // -- when this machine is heard --------------------------------------------
  // the browser's time at which the audio clock's zero reached the speakers.
  function zero(ctx) {
    const plain=performance.now()-(ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0))*1000;
    const stamp=ctx.getOutputTimestamp?.();
    const exact=stamp?.contextTime>0 && stamp.performanceTime>0?stamp.performanceTime-stamp.contextTime*1000:plain;
    return Math.abs(exact-plain)<1000?exact:plain;
  }

  const level=()=>clock_of && session?.ctx===clock_of.ctx;

  // -- this machine's deck, as jam.js uses it --------------------------------
  function say(text) {
    said=text;

    if (dialog.open && text) {
      tell(text);
    }

    draw();
  }

  const deck={
    now:()=>performance.now(),

    get wait() {
      if (!session) {
        return 0;
      }

      const {ctx}=session;
      return Math.min(2000,Math.max(0,zero(ctx)+ctx.currentTime*1000-performance.now()+(clock_of?.latency||0)*1000));
    },

    get ready() { return !!session?.set; },
    when:at=>level()?(at-zero(session.ctx))/1000-clock_of.origin-clock_of.latency:null,
    engine(m) { session?.control({jam:m}); },
    claim:()=>panel.claim(),

    // what was agreed, on this panel. while commands of this person's are on their way the panel already shows them, and stays as it is.
    follow(state,m,own,left) {
      if (!session) {
        return;
      }

      if (!own) {
        modes.follow(m);
        missed={...missed,...m};
      }

      if (left) {
        return;
      }

      const moved=panel.follow(state,missed);
      missed={};
      mark();

      if (moved) {
        refresh();

      } else {
        update();
      }
    },

    denied(state,keys) {
      modes.follow(state.mode?.dj?{dj:state.mode.dj}:state.mode?.ai?{ai:{}}:{dj:null,ai:null});

      if (keys.some(key=>!['dj','ai'].includes(key))) {
        say('That is not in your part of the panel.');
      }

      update();
    },

    start(set) {
      starting=starting.then(async()=>{
        if (!role || role.host) {
          return;
        }

        if (session) {
          halt();
        }

        await start(set);

        if (!session) {
          role?.listen(false);
        }
      });
    },

    stop() {
      if (session) {
        halt();
      }

      say('The host stopped the music.');
    },

    joined() { dialog.close();say(role.playing?'Joining the set…':'Waiting for the host to press Play.'); },
    ended(text) { role=null;connection=null;say(text);unprime();refresh(); },
    changed:()=>draw(),
    say
  };

  // stop without telling the jam, which asked for it.
  function halt() { halting=true;stop();halting=false; }

  // -- what the player tells the jam ------------------------------------------
  // the panel as it stands, for a jam that begins here.
  const standing=()=>({
    config:panel.resolved(),
    revision:panel.cues.revision,
    mask:panel.mask(),
    parts:panel.parts,
    filter:panel.filter,
    mode:modes.plan()?{dj:modes.plan()}:modes.auto?{ai:true}:null
  });

  // a command from the panel or a mode. false when there is no jam and it goes straight to the engine.
  function send(m) {
    if (!role) {
      return false;
    }

    const {take,sample,record,...music}=m;
    const own=Object.fromEntries(Object.entries({take,sample,record}).filter(([key])=>key in m));

    if (Object.keys(own).length) {
      session.control(own);
    }

    if (Object.keys(music).length) {
      role.send(music,before);
    }

    mark();
    return true;
  }

  function engine(m,ctx) {
    if (m.origin!==undefined) {
      clock_of={ctx,origin:m.origin,latency:m.latency};
      role?.place?.();
      return;
    }

    if (session?.ctx!==ctx) {
      return;
    }

    role?.engine(m);

    if (m.seated && role) {
      say('');
    }
  }

  function heard(data) {
    if (!role) {
      return;
    }

    if (data.restored) {
      role.restored(data.restored,data.dj);
    }

    if (data.restored) {
      mark();
    }

    if (level()) {
      role.heard(data,zero(session.ctx)+(clock_of.origin+data.elapsed+(data.latency||0))*1000);
    }
  }

  function started() {
    if (role?.host) {
      role.play(standing());
    }

    mark();
  }

  function stopped() {
    clock_of=null;
    before=null;
    missed={};

    if (!role || halting) {
      return;
    }

    if (role.host) {
      role.stopped();

    } else {
      role.listen(false);
      say('You stopped listening. Play brings you back to the set.');
    }
  }

  // play. a guest does not start a set but comes back to the host's.
  function play() {
    if (!role || role.host) {
      return false;
    }

    prime();
    role.listen(true);
    say(role.playing?'Joining the set…':'Waiting for the host to press Play.');
    return true;
  }

  // -- connections -------------------------------------------------------------
  // each side learns the address it is seen under from a public STUN server.
  const addresses={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
  // invites the host has out, by the room address they went to, '' by hand.
  const invites=new Map();
  let connection=null, room=null, rooms=null;

  function gathered(pc) {
    return new Promise(done=>{
      const timer=setTimeout(done,3000);

      const look=()=>{
        if (pc.iceGatheringState==='complete') {
          clearTimeout(timer);
          done();
        }
      };

      pc.addEventListener('icegatheringstatechange',look);
      look();
    });
  }

  const unreachable='The two browsers could not reach each other. A strict network can block a direct connection: try another one, such as a phone hotspot.';

  // a data channel as jam.js wants it. `meet` is given the link once it is open, and answers what hears it.
  function attach(pc,channel,meet,failed) {
    let end=null, over=false;

    const closed=()=>{
      if (over) {
        return;
      }

      over=true;

      if (end) {
        end.closed();

      } else {
        failed?.();
      }

      setTimeout(()=>pc.close(),400);
    };

    const link={send(message) {
      if (channel.readyState!=='open') {
        return;
      }

      for(const piece of jam_cut(message)) channel.send(piece);
    },close() { over=true;channel.close();setTimeout(()=>pc.close(),400); }};

    const open=()=>{ end=meet(link);channel.onmessage=jam_reader(end); };
    channel.onclose=closed;

    pc.onconnectionstatechange=()=>{
      if (['failed','closed'].includes(pc.connectionState)) {
        closed();
      }
    };

    if (channel.readyState==='open') {
      open();

    } else {
      channel.onopen=open;
    }
  }

  const jam_reader=end=>{ const join=jam_join(message=>end.heard(message));return event=>join(event.data); };

  async function invite(to='') {
    invites.get(to)?.close();

    if (invites.size>=12) {
      return '';
    }

    const forget=()=>{
      if (invites.get(to)===pc) {
        invites.delete(to);
        pc.close();
      }
    };

    const pc=new RTCPeerConnection(addresses);
    invites.set(to,pc);

    attach(pc,pc.createDataChannel('jam'),link=>{
      if (invites.get(to)===pc) {
        invites.delete(to);
      }

      if (!role?.host) {
        link.close();
        return {heard() {},closed() {}};
      }

      if (!to) {
        dialog.close();
        reply_in.value='';
      }

      return role.open(link);
    },()=>{
      forget();

      if (role?.host) {
        tell(unreachable,true);
      }
    });

    // someone who knocked and went away does not hold a place.
    if (to) {
      setTimeout(forget,60000);
    }

    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    return jam_invite('INVITE',pc.localDescription.sdp);
  }

  async function accept(text,to='') {
    const reply=jam_read(text), pc=invites.get(to);

    if (reply?.kind!=='REPLY') {
      throw new Error(reply?'That is an invite. Paste the reply your guest sent back.':'That is not a reply from Houser.');
    }

    if (!pc || pc.signalingState!=='have-local-offer') {
      throw new Error('That reply belongs to an invite that is no longer open. Make a new one.');
    }

    await pc.setRemoteDescription({type:'answer',sdp:reply.sdp});
  }

  async function answer(text) {
    const invite=jam_read(text);

    if (invite?.kind!=='INVITE') {
      throw new Error(invite?'That is a reply, for the host to paste. You need their invite.':'That is not an invite from Houser.');
    }

    connection?.close();
    const pc=connection=new RTCPeerConnection(addresses);

    pc.onconnectionstatechange=()=>{
      if (pc.connectionState==='failed' && connection===pc) {
        pc.close();
        connection=null;
        tell(unreachable,true);
      }
    };

    pc.ondatachannel=({channel})=>attach(pc,channel,link=>{
      const guest=role=jam_guest(deck,link,name_field.value);
      mark();
      guest.hello();
      return {heard:message=>guest.hear(message),closed:()=>guest.closed()};
    });

    await pc.setRemoteDescription({type:'offer',sdp:invite.sdp});
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    return jam_invite('REPLY',pc.localDescription.sdp);
  }

  // rooms, on a page served by deploy/server.cjs: invites and replies find their way by a short code.
  async function call(path,body) {
    const response=await fetch('jam/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})});
    const answer=await response.json();

    if (!response.ok) {
      throw new Error(answer.error||'The room server answered with an error.');
    }

    return answer;
  }

  async function look_for_rooms() {
    if (rooms===null) {
      rooms=false;

      if (location.protocol.startsWith('http')) {
        try { rooms=(await (await fetch('jam/hello')).json()).rooms===true; } catch {}
      }
    }

    return rooms;
  }

  async function listen(mailbox,hear) {
    while(!mailbox.closed) {
      let messages;

      try { ({messages}=await call('wait',{box:mailbox.box})); }catch {
        if (mailbox.closed) {
          return;
        }

        await new Promise(done=>setTimeout(done,2000));
        continue;
      }

      for(const message of messages) await Promise.resolve(hear(message)).catch(error=>console.warn(error));

      if (!messages.length) {
        await new Promise(done=>setTimeout(done,50));
      }
    }
  }

  async function open_room() {
    const mine=room=await call('open');

    listen(mine,async message=>{
      if (message.knock) {
        const text=await invite(message.knock);

        if (text) {
          await call('post',{box:mine.box,to:message.knock,text});
        }

      } else if (message.text) {
        await accept(message.text,message.from);
      }
    });
  }

  async function enter_room(code) {
    const mine=room=await call('knock',{code});

    listen(mine,async message=>{
      mine.closed=true;
      await call('post',{box:mine.box,to:code,text:await answer(message.text)});
    });
  }

  function close_room() {
    if (!room) {
      return;
    }

    room.closed=true;
    call('close',{box:room.box}).catch(()=>{});
    room=null;
  }

  // -- the box and the dialog ---------------------------------------------------
  const able=typeof RTCPeerConnection==='function';
  function tell(text,wrong=false) { note.textContent=text;note.className=wrong?'error':''; }

  function show(part) {
    tell('');
    $('jam_hosting').hidden=part!=='host';
    $('jam_joining').hidden=part!=='join';
    $('jam_title').textContent=part==='host'?'Invite someone':'Join a jam';

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  async function host_invite() {
    show('host');
    $('jam_room').hidden=!room;
    $('jam_by_hand').open=!room;
    $('jam_room_code').textContent=room?.code||'';
    $('jam_room_at').textContent=location.host;

    if (!room) {
      fresh_invite();
    }
  }

  // an invite that is out stays good until it is answered.
  async function fresh_invite() {
    if (invite_text.value && invites.get('')?.signalingState==='have-local-offer') {
      return;
    }

    invite_text.value='';
    invite_text.placeholder='Making an invite…';
    try { invite_text.value=await invite(); }catch(error) { console.warn(error);tell('This browser could not make an invite.',true); }
  }

  $('jam_by_hand').ontoggle=()=>{
    if ($('jam_by_hand').open && role?.host && !invites.has('')) {
      fresh_invite();
    }
  };

  $('jam_start').onclick=async()=>{
    if (role) {
      return role.host?host_invite():undefined;
    }

    if (!able) {
      return say('This browser cannot connect to others.');
    }

    connection?.close();
    connection=null;
    role=jam_host(deck,name_field.value);
    say('');

    if (session) {
      started();
    }

    if (await look_for_rooms()) {
      try { await open_room(); } catch(error) { console.warn(error);room=null; }
    }

    if (role?.host) {
      host_invite();
    }

    refresh();
  };

  $('jam_join').onclick=async()=>{
    if (!able) {
      return say('This browser cannot connect to others.');
    }

    reply_text.value='';
    code_in.value='';
    $('jam_reply_step').hidden=true;
    show('join');
    $('jam_code_label').textContent=await look_for_rooms()?'Room code, or an invite':'The invite the host sent you';
  };

  $('jam_enter').onclick=async()=>{
    const text=code_in.value.trim();
    // the click lets this page make sound later, when the set arrives.
    prime();

    try {
      if (/^[a-z]{6}$/i.test(text) && rooms) {
        tell('Knocking…');
        close_room();
        await enter_room(text.toUpperCase());
        return;
      }

      tell('Making your reply…');
      reply_text.value=await answer(text);
      $('jam_reply_step').hidden=false;
      tell('');
    } catch(error) { tell(error.message,true); }
  };

  $('jam_let_in').onclick=async()=>{
    try { await accept(reply_in.value);tell('Connecting…'); }catch(error) { tell(error.message,true); }
  };

  for(const [button,field] of [['jam_copy_invite',invite_text],['jam_copy_reply',reply_text]]) $(button).onclick=async()=>{
    field.select();
    try { await navigator.clipboard.writeText(field.value);tell('Copied.'); } catch { tell('Press copy on your keyboard: the text is selected.'); }
  };

  $('jam_leave').onclick=()=>leave();

  function leave() {
    if (!role) {
      return;
    }

    const host=role.host;
    close_room();
    for(const pc of invites.values()) pc.close();
    invites.clear();
    role.leave();
    role=connection=null;
    say(host?'You ended the jam.':'You left the jam.');
    unprime();
    refresh();
  }

  addEventListener('pagehide',()=>{
    if (role) {
      leave();
    }
  });

  let drawn='';

  function draw() {
    const seats=role?.seats||[];
    box.classList.toggle('on',!!role);
    $('jam_about').hidden=!!role;
    seats_list.hidden=!role;
    $('jam_start').textContent=role?'Invite':'Start a jam';
    $('jam_start').hidden=!!role && !role.host;
    $('jam_join').hidden=!!role;
    $('jam_leave').hidden=!role;
    const signature=JSON.stringify([seats,role?.host]);

    if (signature!==drawn) {
      drawn=signature;

      seats_list.replaceChildren(...seats.map(seat=>{
        const item=document.createElement('li'), name=document.createElement('span');
        name.textContent=seat.name+(seat.me?' (you)':'');
        item.append(name);

        if (role.host && seat.id) {
          const part=document.createElement('select');
          part.setAttribute('aria-label','What '+seat.name+' operates');
          for(const [id,label] of Object.entries(jam_parts)) part.append(new Option(label,id));
          part.value=seat.part;
          part.onchange=()=>role?.part(seat.id,part.value);
          item.append(part);

        } else {
          const part=document.createElement('small');
          part.textContent=seat.id?jam_parts[seat.part]:'Host';
          item.append(part);
        }

        return item;
      }));
    }

    const apart=role && !role.host && role.seated && role.level!==null?Math.round(Math.abs(role.level)):null;
    line.textContent=said || (!role?'':role.host?seats.length<2?'Nobody has joined yet.':session?'Playing together.':'Press Play to start for everyone.':apart!==null?'In sync, within '+Math.max(1,apart)+' ms.':role.seated?'Playing together.':role.playing?'Joining the set…':'Waiting for the host to press Play.');
  }

  // lines about people coming and going give way to the state of things.
  let fades=null;

  new MutationObserver(()=>{
    clearTimeout(fades);

    if (said && role) {
      fades=setTimeout(()=>{ said='';draw(); },6000);
    }
  }).observe(line,{childList:true});

  setInterval(()=>{
    if (role && !role.host) {
      role.ping();
    }
  },1000);

  draw();

  return {get on() { return !!role; },get guest() { return !!role && !role.host; },send,engine,heard,started,stopped,play,leave,draw};
}
