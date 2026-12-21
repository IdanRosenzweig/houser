'use strict';

// Houser has one control panel: the parameters and cues that make the music
// (score.js and engine.js). A mode is a way of operating it.
//
//   Manual  a person sets every control. Nothing runs here for it.
//   Auto    the algorithm below changes track for you, in one of the set
//           styles in dj.js (Journey, Party, Beach, Sunset, Underground).
//   AI      a connected model chooses each track and how it is set up. The
//           page asks it (ai.js) and the mode below plays its set list.
//
// A mode makes no sound and reaches the music only through panel.control(),
// with the same commands the page sends for a person. Anything a mode does,
// a person can do in Manual. It may read panel.state() and is called on each
// bar line, so its changes land in time and it keeps working while the page
// sleeps, in an offline render as well as live.
const playModes=['Manual','Auto','AI'];

// Auto counts down the bars of each track, keeps a queue of what comes next
// and mixes into it. Its plan is a `dj` object from planSet().
function autoMode(panel) {
  let dj=null, barsLeft=0, mixRequested=false, mine=false;
  const targets={};
  // Tell the panel what is coming and when, so the last bars of this track
  // can lead into it.
  function announce() {
    if(!dj) return panel.control({ahead:null});
    const name=dj.queue[0];
    const target=targets[dj.mode+'/'+name]??=djPreset({seed:0},name,dj.mode);
    panel.control({ahead:{bars:barsLeft,name,mode:dj.mode,kit:target.kit,bpm:target.bpm,profile:target.profile}});
  }
  // Messages addressed to the mode: `dj` starts, replans or stops the set and
  // `djSkip` asks for the next track now. It also sees the panel commands
  // sent with them, before the panel acts on those.
  function command(m) {
    const now=panel.state();
    if('dj' in m && !now.looping) {
      const plan=m.dj, opening=m.change?.config||now.pending||now.config;
      const changed=plan?.interval!==dj?.interval || plan?.mode!==dj?.mode;
      dj=plan?.interval?planSet(opening,plan):null;
      if(!dj || changed) mixRequested=false;
      if(dj && changed) {
        barsLeft=setBars(opening.bpm,dj.interval)+1;
        panel.control({trackBars:barsLeft-1});
      }
      announce();
    }
    if(m.djSkip && dj && !now.hold && barsLeft>4) mixRequested=true;
    // Hold freezes the countdown. Held inside the last four bars, the track
    // gets its mix back when released.
    if(m.hold && dj && barsLeft<=4) barsLeft=5;
  }
  function bar() {
    if(!dj) return;
    // A restored preset can recalculate the countdown for a new tempo. Mix
    // next applies after that change, on the same bar line.
    if(mixRequested) { barsLeft=Math.min(barsLeft,5); mixRequested=false; }
    const now=panel.state();
    if(!now.hold && --barsLeft<=0) {
      const config=panel.resolve(nextTrack(now.config,dj));
      dj=planSet(config,dj);
      barsLeft=setBars(config.bpm,dj.interval);
      mine=true;
      panel.control({change:{config,id:now.revision,restart:true,mix:true,trackBars:barsLeft,echo:true}});
      mine=false;
    }
    announce();
  }
  // Someone else changed the track or its tempo: plan again from what plays.
  function changed(config,replan) {
    if(!dj || mine || !replan) return;
    dj=planSet(config,dj);
    barsLeft=setBars(config.bpm,dj.interval)+1;
  }
  // The mode's own readout, sent to the page with each beat.
  const report=({hold,beat,mixing})=>dj?{...dj,beatsLeft:barsLeft*4-(hold?0:beat),mixing}:null;
  return {command,bar,changed,report};
}

// AI plays a set list: the tracks a connected model chose, each a whole
// config and a length in bars. The page keeps the list filled (ai.js) and
// sends it here as `ai`; a model's answer takes seconds, and the bar lines
// do not wait for it. The mode counts the bars of each track and mixes into
// the next as Auto does. With nothing on the list the playing track runs on,
// and the next one comes in four bars after it arrives.
//   ai {queue:[{id,config,bars}], current, bars, now} or null
//     current, bars   with the first list: the track that is playing is the
//                     model's own, and this is its id and its length
//     now             mix into the first of the list at once
function aiMode(panel) {
  let set=null, barsLeft=0, mixRequested=false;
  function announce() {
    const next=set?.queue[0];
    panel.control({ahead:next && barsLeft>0?{bars:barsLeft,name:next.config.base,mode:'AI',kit:next.config.kit,
      bpm:next.config.bpm,profile:next.config.profile}:null});
  }
  function command(m) {
    const now=panel.state();
    // A set plan seats Auto, which has already said what it has coming.
    if(m.dj) set=null;
    if('ai' in m && !now.looping) {
      const plan=m.ai, first=!set;
      if(!plan) {
        if(set) { set=null;mixRequested=false;announce(); }
      } else {
        const current=first?plan.current??null:set.current;
        // A track that began while this list was on its way is not played twice.
        set={current,queue:plan.queue.filter(track=>current===null || track.id>current)};
        if(first) {
          barsLeft=plan.bars?plan.bars+1:0;
          mixRequested=false;
          if(plan.bars) panel.control({trackBars:plan.bars});
        }
        if(plan.now) mixRequested=true;
        announce();
      }
    }
    if(m.djSkip && set && !now.hold && barsLeft>4) mixRequested=true;
    if(m.hold && set && barsLeft>0 && barsLeft<=4) barsLeft=5;
  }
  function bar() {
    if(!set) return;
    const now=panel.state(), next=set.queue[0];
    // A track that has run its length, or that the model did not choose,
    // gives way four bars after there is a next one. So does any track when
    // a mix is asked for.
    if(next && (barsLeft<=0 || mixRequested)) barsLeft=barsLeft<=0?5:Math.min(barsLeft,5);
    mixRequested=false;
    if(!now.hold && barsLeft>0 && --barsLeft<=0 && next) {
      set.queue.shift();
      set.current=next.id;
      barsLeft=next.bars;
      panel.control({change:{config:panel.resolve(next.config),id:now.revision,restart:true,mix:true,trackBars:next.bars,echo:true}});
    }
    announce();
  }
  // waiting: the playing track is past its length and nothing is listed.
  const report=({hold,beat,mixing})=>set?{ai:true,current:set.current,ids:set.queue.map(track=>track.id),
    queue:set.queue.map(track=>track.config.base),beatsLeft:Math.max(0,barsLeft*4-(hold?0:beat)),waiting:barsLeft<=0,mixing}:null;
  return {command,bar,report};
}

// Seat the modes at a panel. What comes back takes the same messages as the
// panel, plus the ones addressed to a mode. One mode operates at a time, and
// the others are idle.
function withModes(panel) {
  const auto=autoMode(panel), ai=aiMode(panel);
  panel.seat({
    bar() { auto.bar();ai.bar(); },
    changed(config,replan) { auto.changed(config,replan); },
    report:beat=>auto.report(beat) || ai.report(beat)
  });
  return {...panel,control(m) {
    auto.command(m);
    ai.command(m);
    return panel.control(m);
  }};
}
