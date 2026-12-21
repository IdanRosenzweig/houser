'use strict';

// The jam as the page shows it: the box beside the deck, the dialog that
// connects people, the connections themselves and this machine's side of the
// jam. jam.js decides what is said between Housers and what may arrive; this
// file carries it over WebRTC, tells it when this machine's sound is heard,
// and moves the panel when someone else has moved it.
//
// Two people are connected by an invite and a reply. On a page served by
// tools/jam-server.cjs they pass through a room with a short code; on any
// other they are pasted into a chat by hand. The music's commands then travel
// directly between the browsers, and no sound is sent.
function jamView(panel,modes) {
  const box=$('jam'), dialog=$('jamDialog'), seatsList=$('jamSeats'), line=$('jamLine'), nameField=$('jamName');
  const inviteText=$('jamInvite'), replyIn=$('jamReplyIn'), codeIn=$('jamCodeIn'), replyText=$('jamReply'), note=$('jamNote');
  nameField.value=jamName(readSetting(storage+'-jam-name'),'');
  nameField.onchange=()=>{
    nameField.value=jamName(nameField.value,'');
    try { localStorage.setItem(storage+'-jam-name',JSON.stringify(nameField.value)); } catch {}
  };

  // role: this machine's host or guest from jam.js, while there is a jam.
  // clockOf: where the engine's first frame stands on the audio clock.
  // before: the panel's config as it was before the person's next touch.
  let role=null, clockOf=null, before=null, missed={}, said='', halting=false, starting=Promise.resolve();
  const mark=()=>{ before=session?panel.resolved():null; };

  // -- When this machine is heard --------------------------------------------
  // The browser's time at which the audio clock's zero reached the speakers.
  function zero(ctx) {
    const plain=performance.now()-(ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0))*1000;
    const stamp=ctx.getOutputTimestamp?.();
    const exact=stamp?.contextTime>0 && stamp.performanceTime>0?stamp.performanceTime-stamp.contextTime*1000:plain;
    return Math.abs(exact-plain)<1000?exact:plain;
  }
  const level=()=>clockOf && session?.ctx===clockOf.ctx;

  // -- This machine's deck, as jam.js uses it --------------------------------
  function say(text) { said=text;if(dialog.open && text) tell(text);draw(); }
  const deck={
    now:()=>performance.now(),
    get wait() {
      if(!session) return 0;
      const {ctx}=session;
      return Math.min(2000,Math.max(0,zero(ctx)+ctx.currentTime*1000-performance.now()+(clockOf?.latency||0)*1000));
    },
    get ready() { return !!session?.set; },
    when:at=>level()?(at-zero(session.ctx))/1000-clockOf.origin-clockOf.latency:null,
    engine(m) { session?.control({jam:m}); },
    claim:()=>panel.claim(),
    // What was agreed, on this panel. While commands of this person's are on
    // their way the panel already shows them, and stays as it is.
    follow(state,m,own,left) {
      if(!session) return;
      if(!own) { modes.follow(m);missed={...missed,...m}; }
      if(left) return;
      const moved=panel.follow(state,missed);
      missed={};mark();
      if(moved) refresh();
      else update();
    },
    denied(state,keys) {
      modes.follow(state.mode?.dj?{dj:state.mode.dj}:state.mode?.ai?{ai:{}}:{dj:null,ai:null});
      if(keys.some(key=>!['dj','ai'].includes(key))) say('That is not in your part of the panel.');
      update();
    },
    start(set) {
      starting=starting.then(async()=>{
        if(!role || role.host) return;
        if(session) halt();
        await start(set);
        if(!session) role?.listen(false);
      });
    },
    stop() { if(session) halt();say('The host stopped the music.'); },
    joined() { dialog.close();say(role.playing?'Joining the set…':'Waiting for the host to press Play.'); },
    ended(text) { role=null;connection=null;say(text);unprime();refresh(); },
    changed:()=>draw(), say
  };
  // Stop without telling the jam, which asked for it.
  function halt() { halting=true;stop();halting=false; }

  // -- What the player tells the jam ------------------------------------------
  // The panel as it stands, for a jam that begins here.
  const standing=()=>({config:panel.resolved(),revision:panel.cues.revision,mask:panel.mask(),parts:panel.parts,filter:panel.filter,
    mode:modes.plan()?{dj:modes.plan()}:modes.auto?{ai:true}:null});
  // A command from the panel or a mode. False when there is no jam and it
  // goes straight to the engine.
  function send(m) {
    if(!role) return false;
    const {take,sample,record,...music}=m;
    const own=Object.fromEntries(Object.entries({take,sample,record}).filter(([key])=>key in m));
    if(Object.keys(own).length) session.control(own);
    if(Object.keys(music).length) role.send(music,before);
    mark();
    return true;
  }
  function engine(m,ctx) {
    if(m.origin!==undefined) { clockOf={ctx,origin:m.origin,latency:m.latency};role?.place?.();return; }
    if(session?.ctx!==ctx) return;
    role?.engine(m);
    if(m.seated && role) say('');
  }
  function heard(data) {
    if(!role) return;
    if(data.restored) role.restored(data.restored,data.dj);
    if(data.restored) mark();
    if(level()) role.heard(data,zero(session.ctx)+(clockOf.origin+data.elapsed+(data.latency||0))*1000);
  }
  function started() { if(role?.host) role.play(standing());mark(); }
  function stopped() {
    clockOf=null;before=null;missed={};
    if(!role || halting) return;
    if(role.host) role.stopped();
    else { role.listen(false);say('You stopped listening. Play brings you back to the set.'); }
  }
  // Play. A guest does not start a set but comes back to the host's.
  function play() {
    if(!role || role.host) return false;
    prime();
    role.listen(true);
    say(role.playing?'Joining the set…':'Waiting for the host to press Play.');
    return true;
  }

  // -- Connections -------------------------------------------------------------
  // Each side learns the address it is seen under from a public STUN server.
  const addresses={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
  // Invites the host has out, by the room address they went to, '' by hand.
  const invites=new Map();
  let connection=null, room=null, rooms=null;
  function gathered(pc) {
    return new Promise(done=>{
      const timer=setTimeout(done,3000);
      const look=()=>{ if(pc.iceGatheringState==='complete') { clearTimeout(timer);done(); } };
      pc.addEventListener('icegatheringstatechange',look);
      look();
    });
  }
  const unreachable='The two browsers could not reach each other. A strict network can block a direct connection: try another one, such as a phone hotspot.';
  // A data channel as jam.js wants it. `meet` is given the link once it is
  // open, and answers what hears it.
  function attach(pc,channel,meet,failed) {
    let end=null, over=false;
    const closed=()=>{ if(over) return;over=true;if(end) end.closed(); else failed?.();setTimeout(()=>pc.close(),400); };
    const link={send(message) {
      if(channel.readyState!=='open') return;
      for(const piece of jamCut(message)) channel.send(piece);
    },close() { over=true;channel.close();setTimeout(()=>pc.close(),400); }};
    const open=()=>{ end=meet(link);channel.onmessage=jamReader(end); };
    channel.onclose=closed;
    pc.onconnectionstatechange=()=>{ if(['failed','closed'].includes(pc.connectionState)) closed(); };
    if(channel.readyState==='open') open(); else channel.onopen=open;
  }
  const jamReader=end=>{ const join=jamJoin(message=>end.heard(message));return event=>join(event.data); };
  async function invite(to='') {
    invites.get(to)?.close();
    if(invites.size>=12) return '';
    const forget=()=>{ if(invites.get(to)===pc) { invites.delete(to);pc.close(); } };
    const pc=new RTCPeerConnection(addresses);
    invites.set(to,pc);
    attach(pc,pc.createDataChannel('jam'),link=>{
      if(invites.get(to)===pc) invites.delete(to);
      if(!role?.host) { link.close();return {heard() {},closed() {}}; }
      if(!to) { dialog.close();replyIn.value=''; }
      return role.open(link);
    },()=>{ forget();if(role?.host) tell(unreachable,true); });
    // Someone who knocked and went away does not hold a place.
    if(to) setTimeout(forget,60000);
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    return jamInvite('INVITE',pc.localDescription.sdp);
  }
  async function accept(text,to='') {
    const reply=jamRead(text), pc=invites.get(to);
    if(reply?.kind!=='REPLY') throw new Error(reply?'That is an invite. Paste the reply your guest sent back.':'That is not a reply from Houser.');
    if(!pc || pc.signalingState!=='have-local-offer') throw new Error('That reply belongs to an invite that is no longer open. Make a new one.');
    await pc.setRemoteDescription({type:'answer',sdp:reply.sdp});
  }
  async function answer(text) {
    const invite=jamRead(text);
    if(invite?.kind!=='INVITE') throw new Error(invite?'That is a reply, for the host to paste. You need their invite.':'That is not an invite from Houser.');
    connection?.close();
    const pc=connection=new RTCPeerConnection(addresses);
    pc.onconnectionstatechange=()=>{ if(pc.connectionState==='failed' && connection===pc) { pc.close();connection=null;tell(unreachable,true); } };
    pc.ondatachannel=({channel})=>attach(pc,channel,link=>{
      const guest=role=jamGuest(deck,link,nameField.value);
      mark();
      guest.hello();
      return {heard:message=>guest.hear(message),closed:()=>guest.closed()};
    });
    await pc.setRemoteDescription({type:'offer',sdp:invite.sdp});
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    return jamInvite('REPLY',pc.localDescription.sdp);
  }
  // Rooms, on a page served by tools/jam-server.cjs: invites and replies find
  // their way by a short code.
  async function call(path,body) {
    const response=await fetch('jam/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})});
    const answer=await response.json();
    if(!response.ok) throw new Error(answer.error||'The room server answered with an error.');
    return answer;
  }
  async function lookForRooms() {
    if(rooms===null) {
      rooms=false;
      if(location.protocol.startsWith('http')) try { rooms=(await (await fetch('jam/hello')).json()).rooms===true; } catch {}
    }
    return rooms;
  }
  async function listen(mailbox,hear) {
    while(!mailbox.closed) {
      let messages;
      try { ({messages}=await call('wait',{box:mailbox.box})); }
      catch { if(mailbox.closed) return;await new Promise(done=>setTimeout(done,2000));continue; }
      for(const message of messages) await Promise.resolve(hear(message)).catch(error=>console.warn(error));
      if(!messages.length) await new Promise(done=>setTimeout(done,50));
    }
  }
  async function openRoom() {
    const mine=room=await call('open');
    listen(mine,async message=>{
      if(message.knock) {
        const text=await invite(message.knock);
        if(text) await call('post',{box:mine.box,to:message.knock,text});
      } else if(message.text) await accept(message.text,message.from);
    });
  }
  async function enterRoom(code) {
    const mine=room=await call('knock',{code});
    listen(mine,async message=>{
      mine.closed=true;
      await call('post',{box:mine.box,to:code,text:await answer(message.text)});
    });
  }
  function closeRoom() {
    if(!room) return;
    room.closed=true;
    call('close',{box:room.box}).catch(()=>{});
    room=null;
  }

  // -- The box and the dialog ---------------------------------------------------
  const able=typeof RTCPeerConnection==='function';
  function tell(text,wrong=false) { note.textContent=text;note.className=wrong?'error':''; }
  function show(part) {
    tell('');
    $('jamHosting').hidden=part!=='host';
    $('jamJoining').hidden=part!=='join';
    $('jamTitle').textContent=part==='host'?'Invite someone':'Join a jam';
    if(!dialog.open) dialog.showModal();
  }
  async function hostInvite() {
    show('host');
    $('jamRoom').hidden=!room;
    $('jamByHand').open=!room;
    $('jamRoomCode').textContent=room?.code||'';
    $('jamRoomAt').textContent=location.host;
    if(!room) freshInvite();
  }
  // An invite that is out stays good until it is answered.
  async function freshInvite() {
    if(inviteText.value && invites.get('')?.signalingState==='have-local-offer') return;
    inviteText.value='';inviteText.placeholder='Making an invite…';
    try { inviteText.value=await invite(); }
    catch(error) { console.warn(error);tell('This browser could not make an invite.',true); }
  }
  $('jamByHand').ontoggle=()=>{ if($('jamByHand').open && role?.host && !invites.has('')) freshInvite(); };
  $('jamStart').onclick=async()=>{
    if(role) return role.host?hostInvite():undefined;
    if(!able) return say('This browser cannot connect to others.');
    connection?.close();connection=null;
    role=jamHost(deck,nameField.value);
    say('');
    if(session) started();
    if(await lookForRooms()) try { await openRoom(); } catch(error) { console.warn(error);room=null; }
    if(role?.host) hostInvite();
    refresh();
  };
  $('jamJoin').onclick=async()=>{
    if(!able) return say('This browser cannot connect to others.');
    replyText.value='';codeIn.value='';$('jamReplyStep').hidden=true;
    show('join');
    $('jamCodeLabel').textContent=await lookForRooms()?'Room code, or an invite':'The invite the host sent you';
  };
  $('jamEnter').onclick=async()=>{
    const text=codeIn.value.trim();
    // The click lets this page make sound later, when the set arrives.
    prime();
    try {
      if(/^[a-z]{6}$/i.test(text) && rooms) { tell('Knocking…');closeRoom();await enterRoom(text.toUpperCase());return; }
      tell('Making your reply…');
      replyText.value=await answer(text);
      $('jamReplyStep').hidden=false;
      tell('');
    } catch(error) { tell(error.message,true); }
  };
  $('jamLetIn').onclick=async()=>{
    try { await accept(replyIn.value);tell('Connecting…'); }
    catch(error) { tell(error.message,true); }
  };
  for(const [button,field] of [['jamCopyInvite',inviteText],['jamCopyReply',replyText]]) $(button).onclick=async()=>{
    field.select();
    try { await navigator.clipboard.writeText(field.value);tell('Copied.'); } catch { tell('Press copy on your keyboard: the text is selected.'); }
  };
  $('jamLeave').onclick=()=>leave();
  function leave() {
    if(!role) return;
    const host=role.host;
    closeRoom();
    for(const pc of invites.values()) pc.close();
    invites.clear();
    role.leave();
    role=connection=null;
    say(host?'You ended the jam.':'You left the jam.');
    unprime();refresh();
  }
  addEventListener('pagehide',()=>{ if(role) leave(); });
  let drawn='';
  function draw() {
    const seats=role?.seats||[];
    box.classList.toggle('on',!!role);
    $('jamAbout').hidden=!!role;
    seatsList.hidden=!role;
    $('jamStart').textContent=role?'Invite':'Start a jam';
    $('jamStart').hidden=!!role && !role.host;
    $('jamJoin').hidden=!!role;
    $('jamLeave').hidden=!role;
    const signature=JSON.stringify([seats,role?.host]);
    if(signature!==drawn) {
      drawn=signature;
      seatsList.replaceChildren(...seats.map(seat=>{
        const item=document.createElement('li'), name=document.createElement('span');
        name.textContent=seat.name+(seat.me?' (you)':'');
        item.append(name);
        if(role.host && seat.id) {
          const part=document.createElement('select');
          part.setAttribute('aria-label','What '+seat.name+' operates');
          for(const [id,label] of Object.entries(jamParts)) part.append(new Option(label,id));
          part.value=seat.part;
          part.onchange=()=>role?.part(seat.id,part.value);
          item.append(part);
        } else {
          const part=document.createElement('small');
          part.textContent=seat.id?jamParts[seat.part]:'Host';
          item.append(part);
        }
        return item;
      }));
    }
    const apart=role && !role.host && role.seated && role.level!==null?Math.round(Math.abs(role.level)):null;
    line.textContent=said || (!role?'':role.host?seats.length<2?'Nobody has joined yet.':session?'Playing together.':'Press Play to start for everyone.':
      apart!==null?'In sync, within '+Math.max(1,apart)+' ms.':role.seated?'Playing together.':role.playing?'Joining the set…':'Waiting for the host to press Play.');
  }
  // Lines about people coming and going give way to the state of things.
  let fades=null;
  new MutationObserver(()=>{ clearTimeout(fades);if(said && role) fades=setTimeout(()=>{ said='';draw(); },6000); }).observe(line,{childList:true});
  setInterval(()=>{ if(role && !role.host) role.ping(); },1000);
  draw();

  return {get on() { return !!role; },get guest() { return !!role && !role.host; },send,engine,heard,started,stopped,play,leave,draw};
}
