'use strict';

// Time in this file is musical. hit receives a fractional sixteenth-note gate,
// followed by an onset offset in seconds, an accent and an optional slide.
function makeScore(initial, hit, apply, beat, preview=null) {
  const scales = {
    Minor:[0,2,3,5,7,8,10], Major:[0,2,4,5,7,9,11], Dorian:[0,2,3,5,7,9,10],
    Mixolydian:[0,2,4,5,7,9,10], Phrygian:[0,1,3,5,7,8,10]
  };
  const progressions = {
    Soul: [[0,0,3,3,5,5,3,6],[0,0,5,3],[0,0,3,6],[0,2,3,3],[0,0,5,5,2,2,6,3]],
    Journey:[[0,4,5,3],[3,4,2,5],[5,3,0,4],[0,2,3,1],[3,2,1,0]],
    Vamp:[[0,0,0,0],[0,0,0,6],[0,0,0,0,0,0,0,3]],
    Parallel:[[0,0,3,1],[0,2,0,6],[0,3,0,3],[0,0,6,6],[0,0,0,3]],
    Pedal:[[0,0,6,0],[0,0,2,3],[0,0,3,3],[0,6,3,0]]
  };
  // The second element of each pair is the answer, not a fresh random walk.
  const bass = {
    Bounce:[[[2,5,7,10,14],[2,5,7,10,13,15]],[[2,6,9,11,14],[2,6,9,14]],
      [[0,3,6,10,13],[0,3,6,9,11,14]],[[2,5,10,14],[2,5,7,10,14]]],
    Flowing:[[[2,9,14],[2,7,10]],[[0,6,11],[0,7,10,14]],[[2,7,12],[2,9,14]]],
    Driving:[[[2,6,9,11,14],[2,5,7,10,14]],[[2,6,10,14],[2,6,10,13,15]],
      [[1,3,6,10,14],[1,3,6,9,11,14]]],
    Shuffle:[[[1,3,6,10,13],[1,3,6,9,11,15]],[[2,5,7,11,14],[2,5,7,10,13,15]],
      [[0,3,7,10,13],[0,3,6,9,14]]],
    Roll:[[[1,2,3,6,9,10,11,14],[1,2,3,6,7,10,13,14]],[[2,3,6,7,10,11,14],[2,3,5,6,9,10,14,15]],
      [[1,3,5,6,10,13,15],[1,3,6,7,9,10,14]]],
    Tresillo:[[[0,3,6,10,13],[0,3,6,10,13]],[[2,5,8,11,14],[2,5,8,11,14]],[[0,3,6,8,11,14],[0,3,6,8,11]]],
    Sequence:[[[0,2,3,5,6,7,9,10,12,14,15],[0,2,3,5,6,7,9,10,12,14,15]],
      [[0,1,3,5,6,8,10,11,13,14],[0,1,3,5,6,8,10,11,13,14]],
      [[0,2,3,4,6,7,10,12,13,15],[0,2,3,4,6,7,10,12,13,15]]]
  };
  const riffs = {
    Lyrical:[[0,6,10,18,23],[2,7,12,16,22],[0,3,9,15,22,26],[3,6,12,19,24]],
    Syncopated:[[3,6,7,12,18,21,26],[2,5,10,14,17,23],[0,3,7,10,15,19,22],[1,4,7,11,18,21,26]],
    Chants:[[2,5,7,10,18,21,23,26],[3,6,10,15,19,22,26],[2,6,9,10,18,22,25,29]],
    Echoes:[[3,6,10,21,23],[2,5,11,19,22],[5,7,10,18,26],[1,6,14,19,22]]
  };
  const contours=[[4,6,7,4,2,1,2,0],[7,6,4,2,4,6,4,2],[2,4,1,2,0,2,4,0],
    [4,4,6,7,6,4,2,0],[7,9,7,4,6,4,2,4],[2,1,0,4,2,1,0,-1]];
  const chords = {
    Deep:[[2,7,11],[1,6,10,15],[0,6,11],[3,7,10,14]],
    Piano:[[0,3,6,10,13],[0,3,6,9,11,14],[2,5,8,11,14],[0,3,7,10,14]],
    Afro:[[0,10],[0,6,11],[2,10]], Garage:[[2,5,10,15],[1,6,11],[3,7,10,13]],
    Tech:[[3,10],[6,15],[1,11],[7,10,14]], Acid:[[2,11],[6,14],[3,10]],
    Coast:[[0,7,10],[2,6,11,14],[0,6,10,13]]
  };
  const palettes={Coastal:['Wood','Flute','Glass','Tines'], Club:['Brass','Organ','Saw','Pluck'],
    Mixed:['Wood','Glass','Brass','Tines','Organ','Flute','Saw','Pluck']};
  // The first two phrases introduce a groove and its hook. Later cycles
  // can trade an early peak for a longer conversation before the break.
  const sections={
    Drift:[
      ['Groove','Hook','Dub','Break','Drop','Response','Lift','Groove'],
      ['Groove','Hook','Response','Groove','Dub','Break','Drop','Lift','Dub']
    ],
    Auto:[
      ['Groove','Hook','Break','Drop','Response','Dub','Lift'],
      ['Groove','Hook','Response','Lift','Break','Drop','Dub']
    ],
    Drops:[
      ['Groove','Hook','Lift','Break','Drop','Response','Dub'],
      ['Groove','Hook','Break','Drop','Lift','Dub']
    ],
    Dub:[
      ['Groove','Hook','Dub','Break','Drop','Dub','Response','Hook'],
      ['Groove','Hook','Dub','Lift','Response','Break','Drop','Dub']
    ]
  };
  // Mix all bits before the first draw so adjacent hand-entered seeds also
  // choose different opening progressions. Articulation has its own stream:
  // adding a shaker or muting the ghost notes cannot rewrite the next hook.
  function mixSeed(value) {
    value=Math.imul(value^(value>>>16),0x7feb352d);
    value=Math.imul(value^(value>>>15),0x846ca68b);
    return (value^(value>>>16))>>>0;
  }
  const loopBars=initial.loopBars||0;
  let s=initial, seed=mixSeed(s.seed), grid, edited;
  function updateGrid() {
    const original=drumPattern(s.profile);
    grid=s.grid || original;
    edited=grid.map((row,i)=>row.some((value,j)=>value!==original[i][j]));
  }
  updateGrid();
  // Stage 1 of fable_plan.md: an opening that brings its layers in, sections
  // that hold something back until their drop, a build that rises into one of
  // three gaps, and a fill at every phrase end. Its choices are hashed from the
  // seed, never drawn from the composition stream, so the tune is the same
  // with the stage on or off.
  const D=!!initial.stages?.drop && !loopBars;
  const choice=(salt,n)=>mixSeed(s.seed^Math.imul(salt,0x9e3779b1))%n;
  let touch=seed^0x1827ac1;
  function human() {
    touch=(Math.imul(touch,1664525)+1013904223)>>>0;
    return touch/4294967296;
  }
  function variation() { return 0.91+human()*0.14; }
  let revision=0, groove=1, step=0, phrase=0, section=loopBars?'Hook':'Groove', restore=false;
  let hold=false, move=false, pending=null, fill=false, jump=null, memory=[];
  const previous=[];
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function pick(items,last) {
    const i=Math.floor(random()*items.length);
    return items[i]===last ? items[(i+1)%items.length] : items[i];
  }
  function pitch(degree) {
    return s.tonic+scales[s.scale][(degree%7+7)%7]+12*Math.floor(degree/7);
  }
  function rootMidi(pc) { return 29 + ((pc-29)%12+12)%12; }

  // Choose a compact inversion that keeps common tones near their last voices.
  function voiced(degree,prev,colour) {
    const root=pitch(degree);
    const parallel=s.harmony==='Parallel';
    const shape=parallel ? [root,root+3,root+7,root+10] :
      (colour && pitch(degree+8)-root===14 ? [2,4,6,8] : [0,2,4,6]).map(i=>pitch(degree+i));
    const notes=shape.map(pc=>pc%12).sort((a,b)=>a-b);
    let best, cost=Infinity;
    for(let i=0;i<4;i++) {
      for(const oct of [48,60]) {
        const c=notes.map((_,k)=>oct+notes[(i+k)%4]+(i+k>=4?12:0));
        if(c[0]<51 || c[3]>76) continue;
        let score=Math.abs(c[0]-55)*0.65 + Math.abs(c[3]-67)*0.45;
        if(prev) for(let k=0;k<4;k++) score+=Math.abs(c[k]-prev[k]);
        if(c[1]-c[0]<3) score+=3;
        if(score<cost) { best=c; cost=score; }
      }
    }
    return best;
  }
  function compose(last) {
    const prog=pick(progressions[s.harmony],last?.prog);
    const keepBass=last && random()<0.48;
    const line=keepBass?last.line:pick(bass[s.bassPattern],last?.line);
    const rhythm=last && !keepBass?last.rhythm:pick(riffs[s.melody],last?.rhythm);
    const motif=memory.length===3 && groove%4===0 ? memory[0] : pick(contours,last?.motif);
    memory.push(motif);
    if(memory.length>3) memory.shift();
    const stab=pick(chords[s.profile],last?.stab);
    const lead=pick(palettes[s.instrument] || [s.instrument],last?.lead);
    const colour=random()<0.8;
    let lastNotes;
    const bars=prog.map((degree,index)=>{
      const notes=voiced(degree,lastNotes,colour && (index%2===0 || degree===prog[index-1]));
      lastNotes=notes;
      return {degree,notes,root:rootMidi(pitch(s.harmony==='Pedal'?0:degree))};
    });
    const sequence=bassNotes(line,random);
    return {prog,line,rhythm,motif,stab,lead,bars,sequence,turn:pick([2,4,6,7]),percussion:random()};
  }
  function bassNotes(line,draw) {
    const choose=values=>values[Math.floor(draw()*values.length)];
    const sequence=line.map((pattern,b)=>pattern.map((pos,i)=>{
      const seq=s.bassPattern==='Sequence', strong=i===0 || pos%4===2;
      // Identical first and second acid bars are varied through the filter.
      if(seq) return {interval:i===0?0:choose([0,0,0,12,12,7,10,19,-5]),accent:draw()<0.32,
        slide:pattern[i+1]===pos+1 && draw()<0.57};
      const lift=i>0 && (pos===7 || (b && i===pattern.length-1) || draw()<0.14);
      let interval=lift ? choose([12,12,7,-5]) : 0;
      // Give a two-bar answer a definite contour. The organ's octave pop
      // falls back on the next hit. A rolling sub takes a shorter excursion.
      if(s.bassPattern==='Shuffle' && b && i<3) interval=i===1?12:0;
      if(s.bassPattern==='Roll' && pos===10 && !b && !interval) interval=12;
      if(s.bassPattern==='Bounce' && i===pattern.length-1 && !b && !interval) interval=7;
      return {interval,accent:strong,slide:false};
    }));
    if(s.bassPattern==='Sequence') sequence[1]=sequence[0];
    return sequence;
  }

  // Variations are offsets from the unedited composition. They neither
  // consume future composition draws nor accumulate when a user goes back.
  function counts() {
    return {bass:bass[s.bassPattern].length,chords:chords[s.profile].length,lead:contours.length};
  }
  function remix(base) {
    const v=s.variants||{};
    const rotate=(pool,current,n)=>pool[(pool.indexOf(current)+n)%pool.length];
    const result={...base};
    if(v.bass) {
      result.line=rotate(bass[s.bassPattern],base.line,v.bass);
      let state=mixSeed(s.seed^Math.imul(v.bass,0x53a31));
      result.sequence=bassNotes(result.line,()=>{
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        return state/4294967296;
      });
    }
    if(v.chords) result.stab=rotate(chords[s.profile],base.stab,v.chords);
    if(v.lead) {
      result.rhythm=rotate(riffs[s.melody],base.rhythm,v.lead);
      result.motif=rotate(contours,base.motif,v.lead);
    }
    return result;
  }
  let base=preview?null:compose();
  // An exported live loop uses the actual groove, including manual variations
  // and the current lead. The full performance always starts at the seed.
  let idea=preview?.start.idea || (loopBars && initial.loopIdea) || remix(base);
  const loopTouch=touch;
  // Keep the phrase downbeat and sparse edits, never a queue of future hits
  // on the audio thread. The UI replays that snapshot with this same score.
  // Snapshots are immutable so a later edit cannot rewrite an earlier beat.
  let chart=null, chartId=0, edit=null, editIndex=0, configDirty=false;
  let vocalCue=!!preview?.start.vocalCue;
  // Advance the set on the audio clock. The UI can sleep for an entire
  // track without missing a change. Only the four-bar mix needs replaying
  // in a chart, so no queue generator runs in the visual preview.
  let dj=null, barsLeft=0, mixRequested=false, transition=preview?.start.transition;
  // opened: the set's staged opening is over, or this track arrived through
  // an Auto DJ transition and its bass lands on bar 1. early: the track is
  // too short for a late drop, so its break has been brought forward.
  let opened=!!preview?.start.opened, early=!!preview?.start.early;
  function setSchedule(plan,opening) {
    if(loopBars || preview) return;
    const changed=plan?.interval!==dj?.interval || plan?.mode!==dj?.mode;
    dj=plan?.interval?planSet(opening,plan):null;
    if(!dj || changed) mixRequested=false;
    if(dj && changed) {
      barsLeft=setBars(opening.bpm,dj.interval)+1;
      if(!step && !phrase) protect(barsLeft-1);
    }
  }
  const freshVoice=()=>({turn:-1,clock:-1,wait:0,since:99});
  let vocalState=preview?{...preview.start.vocalState}:freshVoice();
  if(preview) {
    ({touch,section,hold,move,fill}=preview.start);
    phrase=preview.phrase;groove=preview.groove;
  }
  function capture(local) {
    if(!local) {
      // The note display replays this record, so it carries the stage with it.
      const config=D?{...s,stages:initial.stages}:{...s};
      const start={config,idea,touch,section,hold,move,fill,vocalCue,transition,vocalState:{...vocalState}};
      if(D) { start.opened=opened || step>=128; start.early=early; }
      chart={id:++chartId,phrase,groove,config,start,edits:[]};
    } else if(edit) {
      // At most one change per sixteenth. Slider drags record only the last
      // value used to make notes. No audio buffers or effect automation.
      const config={...s};
      const point={step:local,hold,move,fill,...edit};
      chart={...chart,id:++chartId,config,edits:[...chart.edits,point]};
    }
    edit=null;
    configDirty=false;
  }
  function replay(local) {
    const point=preview.edits[editIndex];
    if(point?.step!==local) return;
    editIndex++;
    if(point.vocalCue) vocalCue=true;
    if('transition' in point) transition=point.transition;
    ({hold,move,fill}=point);
    if(point.idea) {
      idea=point.idea;
      s=point.config;
      updateGrid();
    } else if(point.live) {
      s={...s,...point.live};
      if('grid' in point.live) updateGrid();
    }
  }
  function remember() {
    previous.push({idea:base,config:{...s,mix:{...s.mix}}});
    if(previous.length>32) previous.shift();
  }
  function begin(old) {
    groove++;
    base=compose(old);
    idea=remix(base);
    phrase=1;
    step=0;
    section='Hook';
    move=fill=false;
    jump=null;
  }
  function change() {
    const {config,id,restart,stored,automatic}=pending;
    pending=null;
    const fresh=restart || ['profile','scale','tonic','seed','harmony','bassPattern','melody']
      .some(key=>s[key]!==config[key]);
    if(fresh && !stored) remember();
    if(s.seed!==config.seed || stored) {
      seed=mixSeed(config.seed);
      touch=seed^0x1827ac1;
    }
    if(!fresh && s.instrument!==config.instrument) {
      const sounds=palettes[config.instrument] || [config.instrument];
      base={...base,lead:sounds.includes(base.lead)?base.lead:sounds[0]};
    }
    if(dj && !automatic && (fresh || config.bpm!==s.bpm)) {
      dj=planSet(config,dj);
      barsLeft=setBars(config.bpm,dj.interval)+1;
    }
    s=config;
    updateGrid();
    revision=id;
    apply(s,fresh);
    if(fresh) {
      vocalState=freshVoice();
      memory=[];
      if(automatic) {
        groove=1;phrase=step=0;section='Groove';
        move=fill=vocalCue=false;jump=null;
        base=compose();idea=remix(base);
        restore=true;
        opened=true;
        protect(barsLeft);
      } else if(stored) {
        base=stored;
        idea=remix(base);
        restore=true;
        groove++;
        phrase=1;
        step=0;
        section='Hook';
      } else begin();
    } else {
      idea=remix(base);
      edit={idea,config:{...s}};
    }
  }
  function sectionOrder() {
    const auto=s.energy>=72?'Drops':s.energy<46?'Drift':'Auto';
    const forms=sections[s.arrangement==='Auto'?auto:s.arrangement];
    const form=forms[(groove-1)%forms.length];
    if(!early || groove>1) return form;
    return [form[0],form[1],'Break','Drop',...form.slice(2).filter(name=>name!=='Break' && name!=='Drop')];
  }
  // Auto DJ mixes over a track's last four bars. A drop in the last phrase
  // would be cut in half, so when the track is that short the break follows
  // the hook directly and the drop gets all eight bars plus a phrase after it.
  // Decided once as the track starts so the form cannot change under it.
  function protect(bars) {
    early=false;
    early=D && sectionOrder().indexOf('Drop')*8+16>bars;
  }
  // Read the next section without drawing a new musical idea. Live cues can
  // override this forecast. The build falls halfway through the break.
  function nextSection() {
    if(jump) return jump;
    if(!hold && transition?.end===8 && section!=='Break') return 'Groove';
    if(section==='Break') return 'Build';
    if(move) return 'Hook';
    if(section==='Build') return 'Drop';
    if(hold) return section==='Drop'?'Hook':null;
    return sectionOrder()[phrase+1]||'Hook';
  }
  function advance() {
    if(move) { remember(); begin(base); return; }
    if(section==='Break'||section==='Build') {
      section='Drop';
      phrase=sectionOrder().indexOf('Drop');
      return;
    }
    if(hold) {
      if(section==='Drop') section='Hook';
      return;
    }
    const order=sectionOrder();
    if(++phrase>=order.length) { remember(); begin(base); return; }
    section=order[phrase];
  }
  let vocalEvents=[];
  function playStep() {
    // Restart the articulation stream as well as the notes for a loop.
    if(loopBars && step===loopBars*16) { step=0; touch=loopTouch; vocalState=freshVoice(); }
    if(pending && step%16===0) change();
    // A queued preset restore can recalculate the countdown for a new
    // tempo. Apply Mix next after that change, on the same bar boundary.
    if(mixRequested && step%16===0) {
      barsLeft=Math.min(barsLeft,5);
      mixRequested=false;
    }
    if(!preview && dj && !hold && step%16===0 && --barsLeft<=0) {
      const config=nextTrack(s,dj);
      dj=planSet(config,dj);
      barsLeft=setBars(config.bpm,dj.interval);
      pending={config,id:revision,restart:true,automatic:true};
      change();
    }
    if(step && step%128===0) advance();
    if(jump && step%16===0) {
      section=jump;
      phrase=sectionOrder().indexOf(section);
      step=0;
      jump=null;
    }
    const local=step%128, b=local>>4, p=local%16, odd=b%2;
    if(!preview && !p) {
      if(vocalCue) (edit??={}).vocalCue=true;
      // Store the plan relative to this eight-bar phrase. A manual skip,
      // hold or cancellation updates only the as-yet-unplayed bars.
      const end=dj && !hold && barsLeft+b<=11 ? barsLeft+b : 0;
      if((transition?.end||0)!==end || end && (transition?.name!==dj.queue[0] || transition.mode!==dj.mode)) {
        const name=dj?.queue[0];
        const target=end && djPreset(s,name,dj.mode);
        transition=end?{end,name,mode:dj.mode,kit:target.kit,bpm:target.bpm,
          pattern:drumPattern(target.profile)}:null;
        (edit??={}).transition=transition;
      }
    }
    if(preview) replay(local);
    else if(!local || edit) capture(local);
    const mixBars=transition?transition.end-b:0;
    const mixing=mixBars>0 && mixBars<=4;
    const bar=idea.bars[b%idea.bars.length];
    if(section==='Break' && b>=4) section='Build';
    const build=section==='Build', quiet=section==='Break'||build;
    const peak=section==='Drop'||section==='Lift';
    const dub=section==='Dub', answer=section==='Response';
    const E=Math.min(1,s.energy/100+(peak?0.12:0));
    const intensity=E+(b-3.5)*0.018;
    const swing=p%2?s.swing/1000:0;
    const full=section!=='Groove' || b>=4;
    const afro=s.profile==='Afro', acid=s.profile==='Acid', tech=s.profile==='Tech';
    const end=!loopBars && b===7 && (!hold || build);
    // arrived: this groove has reached its drop. opening: the first phrase of
    // a set that did not come out of a transition. gapAt: the step of the last
    // build bar where everything stops (beat 4, or beat 3 for a longer gap).
    const arrived=D && sectionOrder().indexOf('Drop')>=0 && phrase>=sectionOrder().indexOf('Drop');
    const opening=D && groove===1 && !phrase && section==='Groove' && !opened && step<128;
    const thin=opening && b<2;
    const gap=D?['breath','half','figure'][choice(11+groove,s.energy<46?2:3)]:'breath';
    const gapAt=gap==='half'?8:12;
    if(!p) {
      if(!b) {
        vocalState.turn++;
        vocalState.repeat=section===vocalState.section?vocalState.repeat+1:0;
        vocalState.section=section;
      }
      vocalState.since++;vocalState.clock++;
      vocalEvents=mixing && !vocalCue?[]:vocalPlan(s,section,b,bar,loopBars,vocalCue,vocalState,idea.bars);
      if(vocalEvents.length) {
        const [at,,,,gate,lag]=vocalEvents.at(-1);
        // Reserve the entire performance plus half a beat of breath. Track
        // seconds to protect a live cue even if tempo changes under its tail.
        vocalState.wait=(at+gate+2)*15/s.bpm+lag;
        vocalState.since=0;
      }
      vocalState.wait-=240/s.bpm;
      vocalCue=false;
    }
    // One fill per phrase end, rotating through the style's vocabulary. Energy
    // sets how loud it is. A cued fill or a move to the next groove is a roll.
    const fills={Deep:['hats','kickout','flam','roll'],Piano:['flam','roll','hats','kickout'],
      Afro:['conga','kickout','hats','run'],Coast:['conga','kickout','run','hats'],
      Garage:['flam','hats','kickout','roll'],Tech:['roll','hats','kickout','flam'],
      Acid:['roll','kickout','hats','flam']}[s.profile];
    const kind=!D || !end || quiet ? null : fill || move ? 'roll' :
      fills[(choice(7,4)+vocalState.turn+groove)%4];
    const roll=D ? fill || kind==='roll' : fill || (end && (intensity>0.68 || move));
    // Every second phrase the fill is the long one and starts half a bar early.
    const soft=.56+.52*E, big=kind && phrase%2===1;
    if(p%4===0) {
      // Fader and FX moves change the reported mix without invalidating notes.
      if(configDirty) {
        chart={...chart,config:{...s}};
        configDirty=false;
      }
      const fraction=mixing?(17-4*mixBars+p/4)/16:0;
      const bpm=mixing?s.bpm+(transition.bpm-s.bpm)*fraction*fraction*(3-2*fraction):s.bpm;
      beat({revision,section,nextSection:nextSection(),loopIdea:idea,scoreState:chart,bar:b+1,beat:p/4,groove,move,hold,jump,fill,vocalCue,lead:idea.lead,
        dj:dj?{...dj,beatsLeft:barsLeft*4-(hold?0:p/4),mixing}:null,
        canBack:previous.length>0, restored:restore?s:null, bpm,scale:s.scale,tonic:s.tonic,
        root:pitch(bar.degree)%12, bass:bar.root%12, notes:bar.notes, degree:bar.degree, harmony:s.harmony,
        ...(D?{stage:{opening,gap:build?gapAt:0,wide:arrived && peak}}:null)});
      restore=false;
    }
    step++;
    for(const [at,word,level,note,gate,lag,send,take] of vocalEvents) {
      if(p===at) hit(word,8,level,0,note,gate,lag,send,false,take);
    }
    // The incoming backbeat and hats arrive two bars before the key
    // changes. Give the old harmony time to decay over a shared drum bed.
    // Silence the last kick for a short fill, then let the new bass land.
    if(mixing && mixBars<=2) {
      const [,claps,hats,perc]=transition.pattern;
      if(p%4===0 && (mixBars>1 || p<12) && (!edited[0] || grid[0][p]))
        hit(s.kit+'Kick',0,0.68);
      if(claps[p]) hit(transition.kit+'Clap',1,.48,-.045,0,0,.009);
      if(hats[p] && (mixBars>1 || p<13))
        hit(p%4===2?'Open':'Closed',2,.114*hats[p],p%4===2 ? .34 : -.23);
      if(perc[p]) hit('Shaker',3,.083*perc[p],.31);
      if(mixBars===1) {
        if(!p) hit('Rise',3,.14,-.13);
        if(p===10 || p===13 || p===14) hit('Snare',1,.16+(p-10)*.017,.11,0,0,0,.87+.035*(p-10));
      }
      if(p===15) fill=false;
      return;
    }
    // The first build belongs to the style. On a long set in one style,
    // rotate the source of tension too, without rerolling the groove.
    // 0 = drum roll, 1 = percussion exchange, 2 = climbing chord tones.
    const flavour=(groove-1+(afro || s.profile==='Coast'?1:s.profile==='Piano'?2:0))%3;
    const drop=section==='Drop', stripped=drop && b===0, bare=stripped && !D;
    if(drop && !local) {
      hit('Impact',3,.071+.047*E,.16);
      hit('Sweep',3,.117+.098*E,.51,0,0,.028);
    }
    if(!local && peak) hit('Crash',2,drop?0.19+0.057*E:0.185,-0.32);
    // Rise lasts exactly a bar. Start one beat early so it crests on the
    // last snare rather than occupying the breath before the downbeat.
    const longRise=flavour===2 || (flavour===1 && E>.5);
    if(build && b===(longRise?5:6) && p===gapAt) {
      hit('Rise',3,(.125+.13*E)*(longRise ? .87 : 1)*(D?.55:1),.14,0,longRise?32:16);
    }
    // A second, slower riser runs under the whole build and carries its body.
    if(D && build && b===4 && !p) hit('Riser',3,.27+.1*E,-.1,0,64);
    if(!build && b===7 && !p && (move || peak && !hold)) hit('Rise',3,0.095,0.14);
    if(build && end && p>=gapAt) { fill=false; return; }
    const vel=[0,0.51,0.92,1.07];
    if(!quiet) {
      if(grid[0][p] && !(end && (roll || kind==='kickout') && p===12 && !edited[0])) {
        hit(s.kit+'Kick',0,(drop && !local?0.75:0.70)*vel[grid[0][p]]);
      }
      if(grid[1][p] && !(thin && !edited[1])) {
        hit(s.kit+'Clap',1,0.555*vel[grid[1][p]]*variation(),-0.045,0,0,0.005+human()*0.006+swing);
        if(peak && !bare && !edited[1]) hit('Tambourine',1,0.131,0.35,0,0,0.014+swing);
      }
      const hat=grid[2][p], open=p%4===2;
      if(hat && !(kind==='hats' && p>=12 && !edited[2]) &&
         !(opening && b<4 && open && !edited[2]) &&
         (edited[2] || (bare?open:hat>1 || intensity>0.31 || odd))) {
        hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*variation()*(0.8+0.28*E),
          open?0.39:-0.30,0,0,swing+human()*0.003,1+(odd?0.013:-0.012));
      }
      if(!edited[2] && (peak || (E>0.84 && full)) && p%4===0 && (b>=2 || D && drop)) hit('Ride',2,0.14*variation(),-0.39);
      if(!bare && !(opening && b<4) && !edited[2] && p%2 && (afro || (intensity>0.52 && (full || p%4===3)))) {
        hit('Shaker',2,(p%4===3?0.158:0.100)*variation(),-0.46,0,0,swing*0.82+0.004);
      }
      const pat=grid[3][p];
      if(pat && !(thin && !edited[3]) && (!bare || edited[3] || p>=10)) {
        const conga=afro||s.profile==='Coast';
        const high=(p+odd)%3!==0;
        const drum=conga?(high?'HighConga':'LowConga') : acid?'Cowbell':(tech&&high?'Clave':'Rim');
        hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*variation(),high?0.36:-0.32,
          0,0,swing+human()*0.008,1+(high?0.015:-0.02));
      }
      if(!edited[3] && !thin && odd && (afro || b%4===3) && (p===5||p===(idea.percussion>0.5?11:15))) {
        hit(afro?'Clave':'LowConga',3,afro?0.125:0.144,-0.36,0,0,swing+0.005);
      }
      // A quieter cross-rhythm in the second half of an Afro phrase. Three
      // taps span two kick beats with exact 8/3-step spacing.
      if(afro && !edited[3] && b>=4 && E>0.48 && (p===2 || p===5 || p===10 || p===13)) {
        const offset=(p%8===2 ? 2/3 : 1/3)*15/s.bpm;
        hit('Shaker',3,(p%8===2?0.104:0.079)*variation(),0.43,0,0,offset,0.91);
      }
      if(!edited[1] && s.profile==='Garage' && odd && p===11 && !roll && !dub && !thin) {
        hit('Snare',1,0.118*variation(),0.21,0,0,swing*0.9,1.09);
      }
      // A small turn halfway through the phrase, then the phrase-end fill.
      if(D && b===3 && !afro && !thin && !edited[3] && (p===13 || p===15)) {
        hit(tech?'Clave':'Rim',3,(p===15?.115:.08)*soft*variation(),.27,0,0,swing+.004);
      }
      if(kind==='hats' && !edited[2] && p>=12) {
        hit('Closed',2,(.15+.045*(p-12))*soft,-.30,0,0,swing);
        if(p>=14) hit('Closed',2,(.115+.04*(p-12))*soft,-.17,0,0,swing+7.5/s.bpm);
      }
      if(kind==='hats' && big && !edited[2] && p>=8 && p<12 && p%2) {
        hit('Closed',2,(.085+.012*(p-8))*soft,-.17,0,0,swing+7.5/s.bpm);
      }
      if(kind==='kickout' && !edited[3] && (p===13 || p===15 || big && (p===9 || p===11))) {
        hit(afro||s.profile==='Coast'?'HighConga':tech?'Clave':'Rim',3,(p===15?.19:p===13?.13:.09)*soft,.3,0,0,swing+.004);
      }
      if(kind==='flam' && !edited[1] && (p>=14 || big && (p===10 || p===13))) {
        hit('Snare',1,(p===15?.17:p===14?.105:.075)*soft,.13,0,0,swing*.6,1.02);
        if(p===15) hit('Snare',1,.2*soft,.16,0,0,7.5/s.bpm,1.08);
      }
      if((kind==='conga' || kind==='run') && !edited[3] && p>=(kind==='run'?10:12)-(big?2:0)) {
        const high=kind==='run'?p%2===0:p===13 || p===14;
        hit(high?'HighConga':'LowConga',3,(.15+.022*(p-10))*soft,high?.34:-.3,0,0,swing+.006,1+(high?.015:-.02));
      }
    }
    if(build) {
      // Move from a backbeat through eighths into a pitched roll. The
      // laid-back kit keeps the strokes soft and leaves alternate gaps.
      const push=(local-64)/59;
      const stride=b===4?8:b===5?4:b===6 || E<.46 || flavour===1?2:1;
      const pickup=b===5 && p===(idea.percussion<0.5?10:14);
      // The closing figure replaces the last bar of the roll with five
      // unison hits, three then two, before the gap.
      const figure=gap==='figure' && b===7;
      if(figure ? [0,3,6,8,11].includes(p) : (p+4)%stride===0 || pickup) {
        const weight=figure?1.05:pickup?0.48:p%4===0?1:p%2?0.62:0.81;
        const strength=D ? (.11+.4*push)*(.72+.34*E)*[1,.72,.86][flavour] :
          (.095+.24*push)*(.54+.52*E)*[1,.57,.77][flavour];
        hit('Snare',1,strength*weight,0.12,0,0,swing*(1-push),0.88+0.47*push);
        if(flavour===0 && b===7 && E>0.78 && p>=8 && p<11 && !figure) {
          hit('Snare',1,strength*0.43,-0.12,0,0,7.5/s.bpm,1.29+0.085*push);
        }
      }
      if(flavour===1 && !edited[3]) {
        // Move the conga response forward until it interlocks with the
        // snare. The pitched percussion supplies motion without sub-bass.
        const high=p%8===3 || p%8===6;
        if(high || b>=5 && p%8===0 || b>=6 && p%8===5) {
          hit(high?'HighConga':'LowConga',3,(.12+.14*push)*(D?.7+.3*E:.58+.54*E),
            high ? .33 : -.31,0,0,swing*.64+.008,.94+.16*push);
        }
        if(b>=6 && p%2) hit('Shaker',3,(.075+.055*push)*(D?.7:1),-.4,0,0,swing*.65);
      }
      if(flavour===2 && b>=6) {
        // Raise notes from the actual voicing instead of using a fixed
        // scale. The last high note rings into the stop above the roll.
        const climbs=b===6?[0,6,10,14]:[0,3,6,8,10];
        const n=climbs.indexOf(p);
        if(n!==-1) {
          const key=bar.notes[(n+1)%4]+(n>=3?12:0)+(b===7?12:0);
          hit(s.keysound,5,.117+.048*push,(n%2?1:-1)*.35,key,
            b===6?2.7:1.18,.002,.84+.17*push);
        }
      }
    } else if(!quiet && roll && p>=10 && (p>=12 || p%2===0)) {
      hit('Snare',1,0.173*(p%2?0.72:1.12),0.14,0,0,swing*0.4,0.95+p*0.012);
    }
    if(p===15) fill=false;
    const pattern=idea.line[odd], i=pattern.indexOf(p);
    // Land on the chord root, letting the kick's transient through before
    // the bass swells. Give it one full beat before resuming the bass riff.
    if(drop && !local) {
      hit(s.low,4,.46+.046*E,0,bar.root,flavour===1?2.63:3.48,.032,1.06);
    } else if(i>=0 && !quiet && !(stripped && p<4) && !(end && p>12 && roll) && !(opening && b<4)) {
      const note=idea.sequence[odd][i];
      // The octave and fifth lifts are part of what the drop brings. An acid
      // line is its intervals, so it keeps them and only stays darker.
      const interval=D && !arrived && s.bassPattern!=='Sequence' ? 0 : note.interval;
      let midi=bar.root + interval;
      if(midi<28) midi+=12;
      if(s.harmony!=='Parallel' && interval===7 && pitch(bar.degree+4)-pitch(bar.degree)===6) midi--;
      if((b===3 || b===7) && p>=14 && !note.slide && s.bassPattern!=='Sequence')
        midi=idea.bars[loopBars===b+1 ? 0 : (b+1)%idea.bars.length].root+(b===7?12:0);
      const space=(pattern[i+1]??16)-p;
      const gate=({Flowing:6,Roll:0.95,Sequence:1.48,Driving:1.55,Shuffle:1.66,Tresillo:2.55})[s.bassPattern]|| (i%2?1.45:2.63);
      const glide=i>0 && idea.sequence[odd][i-1].slide;
      const len=note.slide && s.low==='Acid'?space+0.52:Math.min(gate,space-0.08);
      const bright=0.30+0.34*E+0.17*Math.sin(2*Math.PI*(local+phrase*29)/128)+(note.accent?0.23:0)+(drop && b<2?0.18:0)+
        (!D?0:arrived?(peak?.08:0):-.11);
      // The opening's bass comes in under the drums and reaches its level
      // as the hook starts.
      const entry=opening?.62+.1*(b-4):1;
      hit(s.low,4,(0.404+0.062*E)*(note.accent?1:0.83)*entry,0,midi,len,swing*(afro?0.67:1),bright,glide);
    }
    if(mixing && mixBars===3) return;
    // A sustained bed alternates with the stabs. Breaks expose the upper voices.
    const swell=D && build;
    if(!p && (swell || !(build && b>=6)) && !(drop && b<4) &&
      (quiet || (loopBars && !b) || (b%2===0 && !tech && !acid) || (full && !dub && (b===3||b===7)))) {
      // With the stage on the bed is struck again each build bar, a little
      // louder every time, and the last one stops at the gap.
      const bed=swell?.08+.028*(b-4):quiet?0.10:thin?.075:0.055;
      for(let k=0;k<bar.notes.length;k++) {
        hit('Pad',7,bed,(k%2?-1:1)*(0.29+0.12*k),bar.notes[k]+(k===0?12:0),
          swell && b===7?gapAt-.6:14.6,0.009*k,0.48);
      }
    }
    // Draw once per lane per step so moving a stab never shifts a hat's
    // microtiming, a clap's level or the next lead attack.
    const stabTouch=variation(), leadTouch=variation();
    // Chop the upper chord into shorter and closer stabs as the pad drops
    // out. After the downbeat, bring chords, lead and pad back in stages.
    const tightening=build && b>=6;
    const unison=build && gap==='figure' && b===7;
    const at=unison ? [0,3,6,8,11].includes(p) :
      tightening ? (flavour===0 ? (b===6?[0,6,10,14]:[0,4,8,10]).includes(p) :
        flavour===1 ? (b===6 ? p===0 || p===10 : D && (p===0 || p===6)) : !p) :
      quiet ? (p===0 || (p===10 && odd)) :
      thin ? false : opening && b<4 ? p===idea.stab[0] : idea.stab.includes(p);
    if(at && !stripped && !(dub && (odd || p>9)) && !(end && p>11 && roll) &&
      !((acid||tech) && !quiet && (b===1||b===4||b===5)) && !(odd && p>=13 && b%4===1)) {
      const sustain=s.keysound==='Strings';
      const length=tightening?(b===6?1.98:0.85):quiet?6.5:sustain?4.65:(p%4===3?1.25:2.18+(1-E)*1.5);
      // The build's chops grow with the roll. The drop adds the lowest voice
      // again an octave up, on top of the chord.
      const level=(s.keysound==='Piano'?0.153:tech?0.143:0.115)*(p%4===3?0.79:1)*stabTouch*
        (D && tightening?1+.6*(local-64)/59:1);
      for(let k=tightening && !unison?2:0;k<4;k++) {
        hit(s.keysound,5,level,(k-1.5)*0.27,bar.notes[k],length,
          swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
      if(arrived && peak && bar.notes[0]+12<=86) {
        hit(s.keysound,5,level*.62,.31,bar.notes[0]+12,length,swing+0.002+4*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
    }
    if(mixing) return;
    const pos=odd*16+p, h=idea.rhythm.indexOf(pos);
    const sparse=!loopBars && (acid || tech) && b%4<2;
    // With the stage on, the breakdown states the riff once and then leaves
    // room, and the opening keeps the lead back until the bass has entered.
    const allow= !dub && !sparse && !tightening && !(drop && b<2) && !(end && roll && p>=10) &&
      !(D && quiet && b>=2) && !opening &&
      (full ? b!==5 || h<4 : (b<2 && (h<3 || s.melody==='Lyrical')) || b===3);
    if(h>=0 && allow) {
      const motif=idea.motif;
      let d=s.melody==='Chants' && h%4<2 ? motif[0] : motif[h];
      if(answer && h>1) d=motif[(h+2)%motif.length];
      if((b===3 || b===7) && h===idea.rhythm.length-1) d=b===7?0:idea.turn;
      let key=pitch(d)+60;
      // Keep a repeated hook. Resolve exposed attacks, parallel shapes and
      // half-step collisions to the nearest sounding chord member.
      const pc=key%12, root=pitch(bar.degree)%12;
      const clash=bar.notes.some(n=>[1,11].includes((pc-n%12+12)%12));
      if(clash || h===0 || s.harmony==='Parallel' || (odd && h===idea.rhythm.length-1)) {
        let dist=99, best=key;
        for(const n of [...bar.notes,root]) {
          const cand=n+12*Math.round((key-n)/12);
          if(Math.abs(key-cand)<dist) { dist=Math.abs(key-cand); best=cand; }
        }
        key=best;
      }
      const space=(idea.rhythm[h+1]??32)-pos;
      const gate=Math.min(space-0.04,s.melody==='Lyrical'?4.6:s.melody==='Chants'?1.17:h%3===2?3.35:1.84);
      hit(idea.lead,6,(acid?0.124:0.184)*leadTouch*(h===0?1.08:1),-0.065,
          key,gate,swing+0.006,0.38+0.49*E);
      // The reveal: once a groove has dropped, its peaks double the riff an
      // octave up. The drop itself saves that for its second half, and the
      // doubling voice changes from one groove to the next.
      if(arrived && peak && (b>=4 || !drop) && key<=79) {
        hit([idea.lead,'Glass','Pluck'][(groove-1)%3],6,(acid?0.124:0.184)*leadTouch*.4,.24,
          key+12,gate,swing+0.011,0.38+0.49*E);
      }
      if(answer && h%3===2 && key<76) hit('Glass',6,0.066,0.47,key+12,1.6,swing+0.018,0.43);
    }
  }
  function control(m) {
    if('dj' in m) setSchedule(m.dj,m.change?.config||pending?.config||s);
    if(m.djSkip && dj && !hold && barsLeft>4) mixRequested=true;
    if('vocalCue' in m) vocalCue=m.vocalCue;
    if(m.change?.restart || 'hold' in m || m.move || m.fill || m.jump) edit??={};
    if(m.change) {
      pending=m.change;
      if(pending.restart) { hold=move=fill=false; jump=null; }
    }
    if(m.live) {
      configDirty=true;
      for(const config of pending?[s,pending.config]:[s]) {
        Object.assign(config,m.live,{mode:'Custom'});
      }
      if('grid' in m.live) updateGrid();
      for(const key of ['energy','swing','grid']) if(key in m.live) {
        edit??={};
        (edit.live??={})[key]=s[key];
      }
    }
    if('hold' in m) {
      hold=m.hold;
      if(hold) {
        move=false;jump=null;
        if(dj && barsLeft<=4) barsLeft=5;
      }
    }
    if(m.move) { move=true; hold=false; jump=null; }
    if(m.fill) fill=true;
    if(m.jump) { jump=m.jump; hold=move=false; }
    if(m.back) {
      if(!previous.length || pending) return false;
      const back=previous.pop();
      pending={config:back.config,stored:back.idea,restart:true,id:m.id};
    }
    if(m.hardNext || m.back) {
      move=hold=fill=false;
      jump=null;
      if(pending) { pending.restart=true; change(); }
      else { remember(); begin(base); }
      return true;
    }
    return false;
  }
  return {playStep,control,counts};
}

// Materialize the current eight-bar plan on the UI thread. Pending bar and
// section changes appear once the live score has committed them. The opening
// preview uses the same resolved seed as Play.
function compositionBars(config,info=null) {
  const preview=info?.scoreState;
  const bars=[];
  let step=0;
  function hit(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false) {
    bars[bars.length-1].events.push({step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
  }
  function beat({section,bar,root,bass,degree,notes,bpm,lead,beat}) {
    if(!beat) bars.push({section,bar,root,bass,degree,notes:[...notes],bpm,lead,events:[]});
  }
  const score=makeScore(preview?.start.config || config,hit,()=>{},beat,preview);
  for(;step<128;step++) score.playStep();
  return bars;
}
