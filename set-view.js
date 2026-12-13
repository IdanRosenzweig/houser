'use strict';

// The audio clock owns the queue. Keep the controls stable between beats,
// including while someone has the native style picker open.
function setView(onChange) {
  const toggle=$('autoDJ'), pace=$('djInterval'), queue=$('djQueue');
  const next=$('djNext'), shuffle=$('djShuffle'), skip=$('djSkip'), time=$('djTime');
  const icons=queue.querySelectorAll('.djIcon');
  const modes=$('djModes');
  const symbols={Journey:'landscape',Party:'Party',Beach:'Beach',Sunset:'sun',Underground:'moon'};
  for(const [mode,{description}] of Object.entries(djModes)) {
    const button=document.createElement('button');
    button.dataset.djMode=mode;
    button.innerHTML='<i>'+icon(symbols[mode])+'</i>'+mode;
    button.title=description;
    button.onclick=()=>{if(button.getAttribute('aria-pressed')!=='true') onChange({mode});};
    modes.append(button);
  }
  let previousBase, previousMode, previousQueue=[];
  toggle.onclick=()=>onChange({enabled:toggle.getAttribute('aria-pressed')!=='true'});
  pace.onchange=()=>onChange({interval:Number(pace.value)});
  next.onchange=()=>onChange({next:next.value});
  shuffle.onclick=()=>onChange({shuffle:true});
  skip.onclick=()=>onChange({skip:true});

  return function update(state) {
    const {enabled,mode,interval,beatsLeft,bpm,hold,mixing,playing,busy,base}=state;
    press(toggle,enabled);
    toggle.title=enabled?'Switch to Manual and stay with this style':'Mix between styles every 1–2 minutes';
    toggle.disabled=busy;
    $('djManual').hidden=enabled;
    modes.hidden=pace.hidden=queue.hidden=$('djActions').hidden=!enabled;
    for(const button of modes.children) {
      press(button,button.dataset.djMode===mode);
      button.disabled=!enabled||busy||mixing;
    }
    pace.disabled=next.disabled=shuffle.disabled=!enabled||busy||mixing;
    skip.disabled=!enabled||busy||mixing||!playing||hold;
    if(!enabled) return;
    if(Number(pace.value)!==interval) pace.value=interval;
    if(previousBase!==base || previousMode!==mode) {
      next.replaceChildren(...djNames(mode).filter(name=>name!==base).map(name=>new Option(name,name)));
      previousBase=base;
      previousMode=mode;
    }
    if(next.value!==state.queue[0]) next.value=state.queue[0];
    state.queue.forEach((name,i)=>{
      if(name===previousQueue[i]) return;
      const symbol=name.includes('Beach')?'Beach':name.includes('Party')?'Party':presets[name].profile;
      icons[i].innerHTML=icon(symbol);
      if(i) icons[i].nextElementSibling.textContent=name;
      previousQueue[i]=name;
    });
    const countdown=clock(Math.max(0,Math.ceil(beatsLeft*60/bpm)));
    time.textContent=hold?'On hold':mixing?'Mixing · '+countdown:countdown;
  };
}
