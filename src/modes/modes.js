'use strict';

// houser has one control panel: the parameters and cues that make the music (score.js and engine.js). a mode is a way of operating it.
//
//   Manual  a person sets every control. Nothing runs here for it.
//   Auto    the algorithm below changes track for you, in one of the set
//           styles in dj.js (Journey, Party, Beach, Sunset, Underground).
//   AI      a connected model chooses each track and how it is set up. The
//           page asks it (ai.js) and the mode below plays its set list.
//
// a mode makes no sound and reaches the music only through panel.control(), with the same commands the page sends for a person.
// anything a mode does, a person can do in Manual.
// it may read panel.state() and is called on each bar line, so its changes land in time and it keeps working while the page sleeps, in an offline render as well as live.
const play_modes=['Manual','Auto','AI'];

// Auto counts down the bars of each track, keeps a queue of what comes next and mixes into it. its plan is a `dj` object from plan_set().
function auto_mode(panel) {
  let dj=null, bars_left=0, mix_requested=false, mine=false;
  const targets={};

  // tell the panel what is coming and when, so the last bars of this track can lead into it.
  function announce() {
    if (!dj) {
      return panel.control({ahead:null});
    }

    const name=dj.queue[0];
    const target=targets[dj.mode+'/'+name]??=dj_preset({seed:0},name,dj.mode);
    panel.control({ahead:{bars:bars_left,name,mode:dj.mode,kit:target.kit,bpm:target.bpm,profile:target.profile}});
  }

  // messages addressed to the mode: `dj` starts, replans or stops the set and `dj_skip` asks for the next track now.
  // it also sees the panel commands sent with them, before the panel acts on those.
  function command(m) {
    const now=panel.state();

    if ('dj' in m && !now.looping) {
      const plan=m.dj, opening=m.change?.config||now.pending||now.config;
      const changed=plan?.interval!==dj?.interval || plan?.mode!==dj?.mode;
      dj=plan?.interval?plan_set(opening,plan):null;

      if (!dj || changed) {
        mix_requested=false;
      }

      if (dj && changed) {
        bars_left=set_bars(opening.bpm,dj.interval)+1;
        panel.control({track_bars:bars_left-1});
      }

      announce();
    }

    if (m.dj_skip && dj && !now.hold && bars_left>4) {
      mix_requested=true;
    }

    // hold freezes the countdown. held inside the last four bars, the track gets its mix back when released.
    if (m.hold && dj && bars_left<=4) {
      bars_left=5;
    }
  }

  function bar() {
    if (!dj) {
      return;
    }

    // a restored preset can recalculate the countdown for a new tempo. mix next applies after that change, on the same bar line.
    if (mix_requested) {
      bars_left=Math.min(bars_left,5);
      mix_requested=false;
    }

    const now=panel.state();

    if (!now.hold && --bars_left<=0) {
      const config=panel.resolve(next_track(now.config,dj,now.ready));
      dj=plan_set(config,dj);
      bars_left=set_bars(config.bpm,dj.interval);
      mine=true;
      panel.control({change:{config,id:now.revision,restart:true,mix:true,track_bars:bars_left,echo:true}});
      mine=false;
    }

    announce();
  }

  // someone else changed the track or its tempo: plan again from what plays.
  function changed(config,replan) {
    if (!dj || mine || !replan) {
      return;
    }

    dj=plan_set(config,dj);
    bars_left=set_bars(config.bpm,dj.interval)+1;
  }

  // the mode's own readout, sent to the page with each beat.
  const report=({hold,beat,mixing})=>dj?{...dj,beats_left:bars_left*4-(hold?0:beat),mixing}:null;
  return {command,bar,changed,report};
}

// AI plays a set list: the tracks a connected model chose, each a whole config and a length in bars.
// the page keeps the list filled (ai.js) and sends it here as `ai`; a model's answer takes seconds, and the bar lines do not wait for it.
// the mode counts the bars of each track and mixes into the next as Auto does.
// with nothing on the list the playing track runs on, and the next one comes in four bars after it arrives.
//   ai {queue:[{id,config,bars}], current, bars, now} or null
//     current, bars   with the first list: the track that is playing is the
//                     model's own, and this is its id and its length
//     now             mix into the first of the list at once
function ai_mode(panel) {
  let set=null, bars_left=0, mix_requested=false;

  function announce() {
    const next=set?.queue[0];
    panel.control({ahead:next && bars_left>0?{bars:bars_left,name:next.config.base,mode:'AI',kit:next.config.kit,bpm:next.config.bpm,profile:next.config.profile}:null});
  }

  function command(m) {
    const now=panel.state();

    // a set plan seats Auto, which has already said what it has coming.
    if (m.dj) {
      set=null;
    }

    if ('ai' in m && !now.looping) {
      const plan=m.ai, first=!set;

      if (!plan) {
        if (set) {
          set=null;
          mix_requested=false;
          announce();
        }

      } else {
        const current=first?plan.current??null:set.current;
        // a track that began while this list was on its way is not played twice.
        set={current,queue:plan.queue.filter(track=>current===null || track.id>current)};

        if (first) {
          bars_left=plan.bars?plan.bars+1:0;
          mix_requested=false;

          if (plan.bars) {
            panel.control({track_bars:plan.bars});
          }
        }

        if (plan.now) {
          mix_requested=true;
        }

        announce();
      }
    }

    if (m.dj_skip && set && !now.hold && bars_left>4) {
      mix_requested=true;
    }

    if (m.hold && set && bars_left>0 && bars_left<=4) {
      bars_left=5;
    }
  }

  function bar() {
    if (!set) {
      return;
    }

    const now=panel.state(), next=set.queue[0];

    // a track that has run its length, or that the model did not choose, gives way four bars after there is a next one.
    // so does any track when a mix is asked for.
    if (next && (bars_left<=0 || mix_requested)) {
      bars_left=bars_left<=0?5:Math.min(bars_left,5);
    }

    mix_requested=false;

    if (!now.hold && bars_left>0 && --bars_left<=0 && next) {
      set.queue.shift();
      set.current=next.id;
      bars_left=next.bars;
      panel.control({change:{config:panel.resolve(next.config),id:now.revision,restart:true,mix:true,track_bars:next.bars,echo:true}});
    }

    announce();
  }

  // waiting: the playing track is past its length and nothing is listed.
  const report=({hold,beat,mixing})=>set?{
    ai:true,
    current:set.current,
    ids:set.queue.map(track=>track.id),
    queue:set.queue.map(track=>track.config.base),
    beats_left:Math.max(0,bars_left*4-(hold?0:beat)),
    waiting:bars_left<=0,
    mixing
  }:null;

  return {command,bar,report};
}

// seat the modes at a panel.
// what comes back takes the same messages as the panel, plus the ones addressed to a mode.
// one mode operates at a time, and the others are idle.
function with_modes(panel) {
  const auto=auto_mode(panel), ai=ai_mode(panel);
  panel.seat({bar() { auto.bar();ai.bar(); },changed(config,replan) { auto.changed(config,replan); },report:beat=>auto.report(beat) || ai.report(beat)});

  return {...panel,control(m) {
    auto.command(m);
    ai.command(m);
    return panel.control(m);
  }};
}
