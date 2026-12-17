'use strict';

// Houser has one control panel: the parameters and cues that make the music
// (score.js and engine.js). A mode is a way of operating it.
//
//   Manual  a person sets every control. Nothing runs here for it.
//   Auto    the algorithm below changes track for you, in one of the set
//           styles in dj.js (Journey, Party, Beach, Sunset, Underground).
//   AI      a connected model at the controls. Not built.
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

// Seat the modes at a panel. What comes back takes the same messages as the
// panel, plus the ones addressed to a mode.
function withModes(panel) {
  const auto=autoMode(panel);
  panel.seat(auto);
  return {...panel,control(m) {
    auto.command(m);
    return panel.control(m);
  }};
}
