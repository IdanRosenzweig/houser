'use strict';

// the AI mode as the page shows it: the connection to a model, the brief a person gives it, its set list and a log of what it did. ai.js decides what is asked and how an answer is read, and its conductor keeps the set list; this file sends the questions over the network, hands the list to the AI mode beside the engine (modes.js) and draws.
//
// like Auto, it reaches the page's panel only through what the panel offers a mode.
// a model never touches a control: it answers with tracks, and the engine plays them with the commands a person's hands send.
function ai_view(panel) {
  const desk=$('ai_desk'), link=$('ai_link'), status=$('ai_status'), retry=$('ai_retry');
  const brief=$('ai_brief'), talk=$('ai_talk'), queue=$('ai_queue'), skip=$('ai_skip'), log=$('ai_log');
  const dialog=$('ai_connect'), where=$('ai_provider'), model=$('ai_model'), address=$('ai_endpoint'), key=$('ai_key');
  const remember=$('ai_remember'), problem=$('ai_problem');
  const key_at=storage+'-ai-key';

  // the key stays in this tab unless the person asks for it to be kept.
  function saved_key() {
    try { return localStorage.getItem(key_at) ?? sessionStorage.getItem(key_at) ?? ''; } catch { return ''; }
  }

  function key_kept() {
    try { return localStorage.getItem(key_at)!==null; } catch { return false; }
  }

  function store(c,keep) {
    try {
      localStorage.setItem(storage+'-ai',JSON.stringify({provider:c.provider,endpoint:c.endpoint,model:c.model}));
      localStorage.removeItem(key_at);
      sessionStorage.removeItem(key_at);

      if (c.key) {
        (keep?localStorage:sessionStorage).setItem(key_at,c.key);
      }
    } catch {}
  }

  let connection=ai_connection({...read_setting(storage+'-ai'),key:saved_key()});
  // `on`: the AI is at the panel.
  // `opened`: the track of its list that the stopped deck shows and the next Play starts with.
  // `skip_pending`: Mix next was pressed and the mix has not begun.
  let on=false, opened=null, skip_pending=false;
  brief.value=typeof read_setting(storage+'-ai-brief')==='string'?read_setting(storage+'-ai-brief'):'';

  // -- the network ---------------------------------------------------------
  async function exchange(request,signal,method='POST') {
    let response;

    try {
      response=await fetch(request.url,{method,headers:request.headers,signal,...(method==='POST' && {body:JSON.stringify(request.body)})});
    } catch(error) {
      if (error?.name==='AbortError') {
        throw error;
      }

      if (error?.name==='TimeoutError') {
        throw new Error('The model took more than three minutes to answer.');
      }

      throw new Error('Could not reach '+new URL(request.url).host+'. Check the address, that the model is running, and that it accepts requests from this page.');
    }

    const text=await response.text();
    let body=text;
    try { body=JSON.parse(text); } catch {}
    return {status:response.status,body};
  }

  async function ask(system,user,signal,c=connection) {
    const limit=AbortSignal.timeout?.(180000);
    const both=limit && AbortSignal.any?AbortSignal.any([signal,limit]):signal;
    let reply=await exchange(ai_request(c,system,user),both);

    // a server that refuses the request as sent gets the bare question once.
    if (reply.status===400 && ai_providers[c.provider].api==='anthropic') {
      reply=await exchange(ai_request(c,system,user,true),both);
    }

    return ai_reply(c,reply.status,reply.body);
  }

  // -- the set list ----------------------------------------------------------
  const entries=[];

  function tell(kind,text) {
    entries.push({kind,text,at:new Date()});

    if (entries.length>60) {
      entries.shift();
    }

    const item=document.createElement('li'), who=document.createElement('b'), time=document.createElement('time');
    item.className=kind;
    time.textContent=entries.at(-1).at.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    who.textContent={you:'You',ai:'AI',track:'Now',error:'Problem'}[kind];
    item.append(time,who,document.createTextNode(text));
    log.prepend(item);
    while(log.children.length>60) log.lastChild.remove();
  }

  const build=(track,ahead,from)=>{
    const config=ai_config(track,{seed:random_seed(),sung:[...ahead,...panel.hooks],from});
    const taste=panel.taste(config.base);

    if (taste) {
      config.taste=taste;
    }

    return {config,bars:set_bars(config.bpm,track.seconds)};
  };

  const listed=tracks=>tracks.map(({id,config,bars})=>({id,config,bars}));

  // the stopped deck shows the first track of the list, and Play opens with it. the hook Houser picked for it is the one it sings.
  function preview() {
    const first=conductor.state.upcoming[0];

    if (!first || opened===first.id) {
      return false;
    }

    opened=first.id;
    panel.move({...first.config,seed:null,...(first.hook_id && {session_id:first.hook_id})},false);
    return true;
  }

  function changed({now}={}) {
    if (!on) {
      return;
    }

    if (session) {
      send({ai:{queue:listed(conductor.state.upcoming),...(now && {now:true})}});
      update();

    } else if (!busy && preview()) {
      refresh();

    } else {
      update();
    }
  }

  const conductor=ai_conductor({ask,build,changed,tell});

  // -- the mode --------------------------------------------------------------
  function enter() {
    if (on) {
      return;
    }

    on=true;
    opened=null;
    skip_pending=false;

    if (session) {
      send({ai:{queue:[]}});
    }

    if (ai_missing(connection)) {
      open_connection();
    }
  }

  // drop: someone else took the panel, and the engine knows already.
  function drop() {
    if (!on) {
      return false;
    }

    on=false;
    opened=null;
    skip_pending=false;
    conductor.leave();
    return true;
  }

  function leave() {
    if (drop() && session) {
      send({ai:null});
    }
  }

  // play: what the engine starts with beside the panel's own commands.
  function opening() {
    if (!on) {
      return null;
    }

    const {upcoming}=conductor.state;
    return upcoming.length && opened===upcoming[0].id? {ai:{queue:listed(upcoming.slice(1)),current:opened,bars:upcoming[0].bars}}: {ai:{queue:listed(upcoming)}};
  }

  // a beat report. the engine says which track of the list is on, and the conductor asks the model for more when the list runs short.
  function heard(data) {
    const dj=data.dj;

    if (!on || !dj?.ai) {
      return;
    }

    if (dj.mixing || data.restored) {
      skip_pending=false;
    }

    if (dj.current!==null && dj.current!==conductor.state.playing?.id) {
      conductor.started(dj.current);
    }

    // an answer that came while the engine was starting has not reached it.
    const ids=conductor.state.upcoming.map(track=>track.id);

    if (ids.join()!==dj.ids.join() && !ids.some(id=>id<=dj.current)) {
      send({ai:{queue:listed(conductor.state.upcoming)}});
    }

    const own=conductor.state.playing;
    conductor.hear({other:own?null:panel.settings.base+', '+Math.round(data.bpm)+' BPM',seconds:own?dj.waiting?0:dj.beats_left*60/data.bpm:null});

    if (!ai_missing(connection)) {
      conductor.need();
    }
  }

  function stopped() {
    if (!on) {
      return;
    }

    skip_pending=false;
    opened=null;
    conductor.paused();
    preview();
  }

  // -- the connection --------------------------------------------------------
  for(const [name,{label}] of Object.entries(ai_providers)) where.append(new Option(label,name));

  function fill(c,keep=key_kept()) {
    const preset=ai_providers[c.provider];
    where.value=c.provider;
    model.value=c.model;
    address.value=c.endpoint;
    key.value=c.key;
    remember.checked=keep;
    $('ai_models').replaceChildren(...preset.models.map(name=>new Option(name)));
    model.placeholder=preset.api==='anthropic'?ai_providers.Claude.model:'The name the server gives the model';
    $('ai_key_field').hidden=$('ai_remember_field').hidden=preset.key==='none';
    key.placeholder=preset.key==='optional'?'Leave empty if the server needs none':'';
    $('ai_about').textContent=preset.api==='anthropic'? 'Houser calls the Claude API from this page with your key, and the usage is billed to your Anthropic account. The key stays in this tab unless you tick the box. If Claude declines a request, another Claude model may answer it.': preset.key==='none' ? 'A model on this computer: nothing leaves it. The server must be running and must accept requests from this page (CORS).': 'Any server that speaks the OpenAI chat completions format, local or remote. Enter its address up to /v1.';
    problem.textContent='';
    problem.className='';
  }

  const typed=()=>ai_connection({provider:where.value,endpoint:address.value,model:model.value,key:key.value});

  function open_connection() {
    fill(connection);
    dialog.showModal();
  }

  where.onchange=()=>fill(ai_connection({provider:where.value}),false);
  link.onclick=open_connection;
  let testing=null;

  $('ai_test').onclick=async()=>{
    const c=typed(), missing=ai_missing(c);
    testing?.abort();
    problem.className=missing?'error':'';
    problem.textContent=missing || 'Asking '+c.model+'…';

    if (missing) {
      return;
    }

    const control=testing=new AbortController();

    try {
      // the server's own list of models, where it has one, to choose from.
      exchange(ai_models_request(c),control.signal,'GET').then(({status,body})=>{
        const names=status===200?ai_model_names(body):[];

        if (names.length && testing===control) {
          $('ai_models').replaceChildren(...names.slice(0,200).map(name=>new Option(name)));
        }
      }).catch(()=>{});

      const text=await ask('You are a connection test.','Reply with the single word OK.',control.signal,c);

      if (testing!==control) {
        return;
      }

      problem.textContent='Connected. '+c.model+' answered: '+text.replace(/<think>[\s\S]*?<\/think>/gi,'').trim().slice(0,80);
    } catch(error) {
      if (testing!==control || error?.name==='AbortError') {
        return;
      }

      problem.className='error';
      problem.textContent=error.message;
    }
  };

  dialog.querySelector('form').onsubmit=event=>{
    const c=typed(), missing=ai_missing(c);

    if (missing) {
      event.preventDefault();
      problem.className='error';
      problem.textContent=missing;
      return;
    }

    testing?.abort();
    testing=null;
    connection=c;
    store(c,remember.checked);

    // tracks a different model lined up stay; the next question goes to this one.
    if (on && session) {
      conductor.retry();
    }

    update();
  };

  dialog.addEventListener('close',()=>{ testing?.abort();testing=null; });

  // -- the brief --------------------------------------------------------------
  function speak() {
    if (ai_missing(connection)) {
      return open_connection();
    }

    try { localStorage.setItem(storage+'-ai-brief',JSON.stringify(brief.value.trim())); } catch {}
    conductor.say(brief.value);
    update();
  }

  talk.onsubmit=event=>{ event.preventDefault();speak(); };

  brief.onkeydown=event=>{
    if (event.key==='Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      speak();
    }
  };

  retry.onclick=()=>{ conductor.retry();update(); };
  skip.onclick=()=>{ skip_pending=true;send({dj_skip:true});update(); };

  // -- drawing ----------------------------------------------------------------
  let drawn='';

  function draw(current) {
    desk.hidden=!on;

    if (!on) {
      return;
    }

    const {upcoming,playing,busy:asking,error,stalled}=conductor.state;
    const missing=ai_missing(connection), dj=session && last?.dj?.ai?last.dj:null;
    link.lastElementChild.textContent=missing?'Connect an AI':connection.provider+' · '+connection.model;
    const waiting=dj?.waiting && !upcoming.length;
    status.className=missing || error?'error':'';
    status.textContent=missing?'No AI is connected.':asking?'Asking '+connection.model+'…':error?error:waiting?'This track plays on until the AI answers.':!upcoming.length && !playing?(session?'':'Send a brief, or press Play and the AI picks.'):'';
    retry.hidden=!error || asking || !!missing;
    retry.textContent=stalled?'Try again':'Retry now';
    const mixing=skip_pending || !!dj?.mixing || !!last?.stage?.mixin;
    skip.disabled=!session || !upcoming.length || mixing || panel.cues.holding || !!dj?.waiting;
    const left=dj && playing?dj.waiting?'plays on':clock(Math.max(0,Math.ceil(dj.beats_left*60/current.bpm))):'';

    const rows=[
      ...(playing?[['Now',ai_line(playing,playing.config),playing.why,mixing?'Mixing · '+left:left]]:session?[['Now',panel.settings.base,'Not the AI\'s choice. Its first track comes in as soon as it answers.','']]:[]),
      ...upcoming.map((track,i)=>[i?'Then':'Next',ai_line(track,track.config),track.why,''])
    ];

    const signature=JSON.stringify(rows.map(row=>row.slice(0,3)));

    if (signature!==drawn) {
      drawn=signature;

      queue.replaceChildren(...rows.map(([label,line,why])=>{
        const item=document.createElement('li'), tag=document.createElement('small'), name=document.createElement('span');
        const note=document.createElement('em'), time=document.createElement('time');
        item.className=label==='Now'?'now':'';
        tag.textContent=label;
        name.textContent=line;
        note.textContent=why||'';
        item.append(tag,name,note,time);
        return item;
      }));

      if (!rows.length) {
        const item=document.createElement('li');
        item.className='empty';
        item.textContent='Nothing lined up yet.';
        queue.append(item);
      }
    }

    if (rows.length) {
      queue.firstElementChild.lastElementChild.textContent=rows[0][3];
    }
  }

  return {get on() { return on; },enter,leave,drop,opening,heard,stopped,draw};
}
