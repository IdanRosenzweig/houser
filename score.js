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
  const sections={
    Drift:['Groove','Hook','Dub','Response','Lift','Groove'],
    Auto:['Groove','Hook','Response','Dub','Lift','Hook'],
    Drops:['Groove','Hook','Lift','Break','Drop','Response','Dub'],
    Dub:['Groove','Hook','Dub','Lift','Dub','Response','Hook','Groove']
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
  if(preview) {
    ({touch,section,hold,move,fill}=preview.start);
    phrase=preview.phrase;
  }
  function capture(local) {
    if(!local) {
      const config={...s};
      const start={config,idea,touch,section,hold,move,fill};
      chart={id:++chartId,phrase,config,start,edits:[]};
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
    const {config,id,restart,stored}=pending;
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
    s=config;
    updateGrid();
    revision=id;
    apply(s,fresh);
    if(fresh) {
      memory=[];
      if(stored) {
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
    return sections[s.arrangement==='Auto'?auto:s.arrangement];
  }
  // Read the next section without drawing a new musical idea. Live cues can
  // override this forecast. The build falls halfway through the break.
  function nextSection() {
    if(jump) return jump;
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
      phrase=4;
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
  function playStep() {
    // Restart the articulation stream as well as the notes for a loop.
    if(loopBars && step===loopBars*16) { step=0; touch=loopTouch; }
    if(pending && step%16===0) change();
    if(step && step%128===0) advance();
    if(jump && step%16===0) {
      section=jump;
      phrase=section==='Break'?3:4;
      step=0;
      jump=null;
    }
    const local=step%128, b=local>>4, p=local%16, odd=b%2;
    if(preview) replay(local);
    else if(!local || edit) capture(local);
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
    const roll=fill || (end && (intensity>0.68 || move));
    if(p%4===0) {
      // Fader and FX moves change the reported mix without invalidating notes.
      if(configDirty) {
        chart={...chart,config:{...s}};
        configDirty=false;
      }
      beat({revision,section,nextSection:nextSection(),loopIdea:idea,scoreState:chart,bar:b+1,beat:p/4,groove,move,hold,jump,fill,lead:idea.lead,
        canBack:previous.length>0, restored:restore?s:null, bpm:s.bpm,scale:s.scale,tonic:s.tonic,
        root:pitch(bar.degree)%12, bass:bar.root%12, notes:bar.notes, degree:bar.degree, harmony:s.harmony});
      restore=false;
    }
    step++;
    if(!local && (section==='Drop'||section==='Lift')) hit('Crash',2,0.185,-0.32);
    if(b===7 && !p && (build || move || peak && !hold)) hit('Rise',3,build?0.20:0.095,0.14);
    if(build && end && p>=12) { fill=false; return; }
    const vel=[0,0.51,0.92,1.07];
    if(!quiet) {
      if(grid[0][p] && !(end && roll && p===12 && !edited[0])) {
        hit(s.kit+'Kick',0,0.70*vel[grid[0][p]]);
      }
      if(grid[1][p]) {
        hit(s.kit+'Clap',1,0.555*vel[grid[1][p]]*variation(),-0.045,0,0,0.005+human()*0.006+swing);
        if(peak && !edited[1]) hit('Tambourine',1,0.131,0.35,0,0,0.014+swing);
      }
      const hat=grid[2][p], open=p%4===2;
      if(hat && (edited[2] || hat>1 || intensity>0.31 || odd)) {
        hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*variation()*(0.8+0.28*E),
          open?0.39:-0.30,0,0,swing+human()*0.003,1+(odd?0.013:-0.012));
      }
      if(!edited[2] && (peak || (E>0.84 && full)) && p%4===0 && b>=2) hit('Ride',2,0.14*variation(),-0.39);
      if(!edited[2] && p%2 && (afro || (intensity>0.52 && (full || p%4===3)))) {
        hit('Shaker',2,(p%4===3?0.158:0.100)*variation(),-0.46,0,0,swing*0.82+0.004);
      }
      const pat=grid[3][p];
      if(pat) {
        const conga=afro||s.profile==='Coast';
        const high=(p+odd)%3!==0;
        const drum=conga?(high?'HighConga':'LowConga') : acid?'Cowbell':(tech&&high?'Clave':'Rim');
        hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*variation(),high?0.36:-0.32,
          0,0,swing+human()*0.008,1+(high?0.015:-0.02));
      }
      if(!edited[3] && odd && (afro || b%4===3) && (p===5||p===(idea.percussion>0.5?11:15))) {
        hit(afro?'Clave':'LowConga',3,afro?0.125:0.144,-0.36,0,0,swing+0.005);
      }
      // A quieter cross-rhythm in the second half of an Afro phrase. Three
      // taps span two kick beats with exact 8/3-step spacing.
      if(afro && !edited[3] && b>=4 && E>0.48 && (p===2 || p===5 || p===10 || p===13)) {
        const offset=(p%8===2 ? 2/3 : 1/3)*15/s.bpm;
        hit('Shaker',3,(p%8===2?0.104:0.079)*variation(),0.43,0,0,offset,0.91);
      }
      if(!edited[1] && s.profile==='Garage' && odd && p===11 && !roll && !dub) {
        hit('Snare',1,0.118*variation(),0.21,0,0,swing*0.9,1.09);
      }
    }
    if(build || (!quiet && roll && p>=10)) {
      const stride=build?(b<6?4:b<7?2:1):(p<12?2:1);
      if(!(p%stride)) hit('Snare',1,(build?0.115+(b-4)*0.059:0.173)*(p%2?0.72:1.12),0.14,0,0,swing*0.4,0.95+p*0.012);
    }
    if(p===15) fill=false;
    const pattern=idea.line[odd], i=pattern.indexOf(p);
    if(i>=0 && !quiet && !(end && p>12 && roll)) {
      const note=idea.sequence[odd][i];
      let midi=bar.root + note.interval;
      if(midi<28) midi+=12;
      if(s.harmony!=='Parallel' && note.interval===7 && pitch(bar.degree+4)-pitch(bar.degree)===6) midi--;
      if((b===3 || b===7) && p>=14 && !note.slide && s.bassPattern!=='Sequence')
        midi=idea.bars[loopBars===b+1 ? 0 : (b+1)%idea.bars.length].root+(b===7?12:0);
      const space=(pattern[i+1]??16)-p;
      const gate=({Flowing:6,Roll:0.95,Sequence:1.48,Driving:1.55,Shuffle:1.66,Tresillo:2.55})[s.bassPattern]|| (i%2?1.45:2.63);
      const glide=i>0 && idea.sequence[odd][i-1].slide;
      const len=note.slide && s.low==='Acid'?space+0.52:Math.min(gate,space-0.08);
      const bright=0.30+0.34*E+0.17*Math.sin(2*Math.PI*(local+phrase*29)/128)+(note.accent?0.23:0);
      hit(s.low,4,(0.404+0.062*E)*(note.accent?1:0.83),0,midi,len,swing*(afro?0.67:1),bright,glide);
    }
    // A sustained bed alternates with the stabs. Breaks expose the upper voices.
    if(!p && (quiet || (loopBars && !b) || (b%2===0 && !tech && !acid) || (full && !dub && (b===3||b===7)))) {
      for(let k=0;k<bar.notes.length;k++) {
        hit('Pad',7,quiet?0.10:0.055,(k%2?-1:1)*(0.29+0.12*k),bar.notes[k]+(k===0?12:0),
          14.6,0.009*k,0.48);
      }
    }
    // Draw once per lane per step so moving a stab never shifts a hat's
    // microtiming, a clap's level or the next lead attack.
    const stabTouch=variation(), leadTouch=variation();
    const at=quiet ? (p===0 || (p===10 && odd)) : idea.stab.includes(p);
    if(at && !(dub && (odd || p>9)) && !(end && p>11 && roll) &&
      !((acid||tech) && !quiet && (b===1||b===4||b===5)) && !(odd && p>=13 && b%4===1)) {
      const sustain=s.keysound==='Strings';
      const length=quiet?6.5:sustain?4.65:(p%4===3?1.25:2.18+(1-E)*1.5);
      const level=(s.keysound==='Piano'?0.153:tech?0.143:0.115)*(p%4===3?0.79:1)*stabTouch;
      for(let k=0;k<4;k++) {
        hit(s.keysound,5,level,(k-1.5)*0.27,bar.notes[k],length,
          swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
    }
    const pos=odd*16+p, h=idea.rhythm.indexOf(pos);
    const sparse=!loopBars && (acid || tech) && b%4<2;
    const allow= !dub && !sparse && !(build && b===7) && !(end && roll && p>=10) &&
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
      if(answer && h%3===2 && key<76) hit('Glass',6,0.066,0.47,key+12,1.6,swing+0.018,0.43);
    }
  }
  function control(m) {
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
      if(hold) { move=false; jump=null; }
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
