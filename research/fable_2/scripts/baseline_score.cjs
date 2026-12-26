'use strict';

// research only. runs the score without audio and measures structure, staging, repetition and note vocabulary. nothing in the player imports it.
//   node research/fable_2/scripts/baseline_score.cjs > research/fable_2/data/baseline_score.json
const path=require('node:path');
const {presets,configuration,make_score,channels}=require('#core');
const BARS=128, SEEDS=Array.from({length:48},(_,i)=>i);
const kicks={Soft:47,Classic:51,Hard:53,Jack:55};
const names=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

function capture(name,seed) {
  const s={...configuration(name),seed}, events=[], beats=[];
  let at=0;
  const score=make_score(s,(n,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>events.push({at,name:n,bus,level,note,gate,lag}),()=>{},b=>beats.push({...b,at}));
  for(;at<BARS*16;at++) score.play_step();
  return {s,events,beats};
}

const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const out={bars:BARS,seeds:SEEDS.length,presets:{}};

for(const name of Object.keys(presets)) {
  const acc={
    kickless_bars:[],
    first_drop_sec:[],
    drops_per_128:[],
    bars_per_idea:[],
    entry:{},
    hook_buses:[],
    drop_buses:[],
    new_in_drop:{},
    lead_distinct2bar:[],
    bass_intervals:{},
    bass_distinct_bars:[],
    hat_levels:new Set(),
    fills_outside_build:[],
    vocal_bar_share:[],
    section_bars:{},
    stab_velocity_spread:[]
  };

  channels.forEach(c=>acc.entry[c]=[]);
  let bpm;

  for(const seed of SEEDS) {
    const {s,events,beats}=capture(name,seed);
    bpm=s.bpm;
    const bar_sec=240/s.bpm;
    const bars=Array.from({length:BARS},(_,b)=>({b,section:beats[b*4]?.section,groove:beats[b*4]?.groove,bass_root:beats[b*4]?.bass,ev:events.filter(e=>e.at>>4===b)}));
    // section lengths (consecutive bars with the same label).
    let run=null;

    for(const bar of bars) {
      if (run && run.section===bar.section) {
        run.n++;

      } else {
        if (run) {
          (acc.section_bars[run.section]??=[]).push(run.n);
        }

        run={section:bar.section,n:1};
      }
    }

    (acc.section_bars[run.section]??=[]).push(run.n);
    // longest stretch without a kick.
    let longest=0,cur=0;

    for(const bar of bars) {
      if (bar.ev.some(e=>e.bus===0)) {
        cur=0;

      } else {
        longest=Math.max(longest,++cur);
      }
    }

    acc.kickless_bars.push(longest);
    const drop_bars=bars.filter((bar,i)=>bar.section==='Drop' && bars[i-1]?.section!=='Drop');
    acc.drops_per_128.push(drop_bars.length);

    if (drop_bars.length) {
      acc.first_drop_sec.push(drop_bars[0].b*bar_sec);
    }

    // length of each complete musical idea (a groove followed by another one).
    const lengths={};
    for(const bar of bars) lengths[bar.groove]=(lengths[bar.groove]||0)+1;
    const order=[...new Set(bars.map(b=>b.groove))];
    for(const g of order.slice(0,-1)) acc.bars_per_idea.push(lengths[g]);

    channels.forEach((c,k)=>{
      const first=bars.find(bar=>bar.ev.some(e=>e.bus===k));
      acc.entry[c].push(first?first.b+1:null);
    });

    // compare the first Hook and first Drop: which buses play at all, per bar.
    const span=label=>{
      const i=bars.findIndex(b=>b.section===label);

      if (i<0) {
        return [];
      }

      const r=[];
      for(let j=i;j<bars.length && bars[j].section===label;j++) r.push(bars[j]);
      return r;
    };

    const hook=span('Hook'), drop=span('Drop');
    const active=group=>channels.map((c,k)=>group.filter(b=>b.ev.some(e=>e.bus===k)).length/Math.max(1,group.length));

    if (hook.length && drop.length) {
      const h=active(hook), d=active(drop);
      acc.hook_buses.push(h.filter(x=>x>0).length);
      acc.drop_buses.push(d.filter(x=>x>0).length);

      channels.forEach((c,k)=>{
        if (d[k]>0 && h[k]===0) {
          acc.new_in_drop[c]=(acc.new_in_drop[c]||0)+1;
        }
      });
    }

    // lead: distinct 2-bar windows (position+pitch) inside each full 8-bar phrase.
    for(let p=0;p+8<=BARS;p+=8) {
      const wins=new Set();

      for(let w=0;w<4;w++) {
        const notes=events.filter(e=>e.bus===6 && e.at>=(p+2*w)*16 && e.at<(p+2*w+2)*16).map(e=>(e.at%32)+':'+e.note).join(',');

        if (notes) {
          wins.add(notes);
        }
      }

      if (wins.size) {
        acc.lead_distinct2bar.push(wins.size);
      }

      // share of lead onsets in windows 2-4 that repeat window 1 exactly (offset, pitch).
      const win=w=>events.filter(e=>e.bus===6 && e.at>=(p+2*w)*16 && e.at<(p+2*w+2)*16).map(e=>(e.at%32)+':'+e.note);
      const first=new Set(win(0));

      if (first.size) {
        for(let w=1;w<4;w++) {
          for(const n of win(w)) {
            acc.lead_repeat=(acc.lead_repeat||[0,0]);
            acc.lead_repeat[1]++;

            if (first.has(n)) {
              acc.lead_repeat[0]++;
            }
          }
        }
      }

      // bass: distinct one-bar rhythm+interval patterns in the phrase.
      const bb=new Set();

      for(let b=p;b<p+8;b++) {
        const pat=bars[b].ev.filter(e=>e.bus===4).map(e=>(e.at%16)+':'+((e.note-bars[b].bass_root+120)%12)).join(',');

        if (pat) {
          bb.add(pat);
        }
      }

      if (bb.size) {
        acc.bass_distinct_bars.push(bb.size);
      }
    }

    for(const bar of bars) {
      for(const e of bar.ev) {
        if (e.bus===4) {
          const iv=(e.note-bar.bass_root+120)%12;
          acc.bass_intervals[iv]=(acc.bass_intervals[iv]||0)+1;
        }

        if (e.bus===2 && (e.name==='Closed'||e.name==='Open')) {
          acc.hat_levels.add(e.level.toFixed(3));
        }
      }
    }

    acc.fills_outside_build.push(bars.filter(b=>b.section!=='Build' && b.ev.filter(e=>e.name==='Snare' && e.at%16>=10).length>=3).length);
    acc.vocal_bar_share.push(bars.filter(b=>b.ev.some(e=>e.bus===8)).length/BARS);
    // chord stab: spread of per-note level within one stab (0 = all equal).
    const stabs={};

    for(const e of events) {
      if (e.bus===5) {
        (stabs[e.at]??=[]).push(e.level);
      }
    }

    for(const lv of Object.values(stabs)) {
      if (lv.length>1) {
        acc.stab_velocity_spread.push(Math.max(...lv)-Math.min(...lv));
      }
    }

    for(const lv of Object.values(stabs)) {
      if (lv.length>2) {
        acc.stab_equal=(acc.stab_equal||[0,0]);
        acc.stab_equal[1]++;

        if (Math.max(...lv)-Math.min(...lv)<1e-9) {
          acc.stab_equal[0]++;
        }
      }
    }
  }

  const s=presets[name];
  const sixteenth=15/s.bpm*1000;
  const kick_hz=kicks[s.kit], kick_midi=12*Math.log2(kick_hz/440)+69;
  const pc_dist=(a,b)=>{ const d=((a-b)%12+12)%12; return Math.min(d,12-d); };
  const tonic_cents=Math.round(100*Math.min(...[-24,-12,0,12,24].map(o=>Math.abs(kick_midi-(s.tonic+o+36)))));
  const fifth_cents=Math.round(100*Math.min(...[-24,-12,0,12,24].map(o=>Math.abs(kick_midi-(s.tonic+7+o+36)))));
  const total_bass=Object.values(acc.bass_intervals).reduce((a,b)=>a+b,0);

  out.presets[name]={
    bpm:s.bpm,
    key:names[s.tonic]+' '+s.scale,
    kit:s.kit,
    arrangement:s.arrangement,
    swing_ms:s.swing,
    swing_percent:+(100*(sixteenth+s.swing)/(2*sixteenth)).toFixed(1),
    kick:{hz:kick_hz,nearest_note:names[Math.round(kick_midi)%12],cents_from_tonic:tonic_cents,cents_from_fifth:fifth_cents},
    section_bars:Object.fromEntries(Object.entries(acc.section_bars).map(([k,v])=>[k,+mean(v).toFixed(1)])),
    longest_kickless_bars:Math.max(...acc.kickless_bars),
    longest_kickless_sec:+(Math.max(...acc.kickless_bars)*240/s.bpm).toFixed(1),
    first_drop_sec:+mean(acc.first_drop_sec).toFixed(1),
    drops_per_128_bars:+mean(acc.drops_per_128).toFixed(2),
    bars_per_musical_idea:+mean(acc.bars_per_idea).toFixed(1),
    entry_bar_median:Object.fromEntries(Object.entries(acc.entry).map(([k,v])=>{const f=v.filter(x=>x!==null).sort((a,b)=>a-b);return [k,f.length?f[f.length>>1]:null];})),
    hook_active_buses:+mean(acc.hook_buses).toFixed(2),
    drop_active_buses:+mean(acc.drop_buses).toFixed(2),
    buses_new_in_drop:acc.new_in_drop,
    lead_distinct2bar_per8:+mean(acc.lead_distinct2bar).toFixed(2),
    lead_onsets_repeating_first2_bars:acc.lead_repeat?+(100*acc.lead_repeat[0]/acc.lead_repeat[1]).toFixed(1):null,
    stabs_with_equal_note_levels_pct:acc.stab_equal?+(100*acc.stab_equal[0]/acc.stab_equal[1]).toFixed(1):null,
    bass_distinct_bars_per8:+mean(acc.bass_distinct_bars).toFixed(2),
    bass_interval_share:Object.fromEntries(Object.entries(acc.bass_intervals).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,+(100*v/total_bass).toFixed(1)])),
    distinct_hat_levels:acc.hat_levels.size,
    roll_bars_outside_build_per_128:+mean(acc.fills_outside_build).toFixed(2),
    vocal_bar_share:+mean(acc.vocal_bar_share).toFixed(2),
    stab_note_level_spread_max:+Math.max(...acc.stab_velocity_spread,0).toFixed(4)
  };

  process.stderr.write(name+'\n');
}

console.log(JSON.stringify(out,null,1));
