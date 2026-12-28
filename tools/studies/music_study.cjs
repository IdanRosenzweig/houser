'use strict';

// research only. capture the notes before the mixer, then try alternate performances of the same material. nothing in the player imports this file.
const {make_score,dj_names,dj_preset,dj_modes,recording_map}=require('#core');
const clips=recording_map();
const onset=(s,e)=>e.at+e.lag*s.bpm/15;

function capture(name,seed,bars=40,mode='All-Nighter') {
  const s=dj_preset({seed},name,mode), events=[], beats=[];
  let at=0;

  const score=make_score(s,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at,name,bus,level,pan,note,gate,lag,accent,slide,take});
  },()=>{},beat=>beats.push(beat));

  for(;at<bars*16;at++) score.play_step();
  return {s,events,beats};
}

// a stable two-bar shaker phrase with an answer in every fourth bar. the offbeat open hat and the kick/clap anchors are left alone.
function interlock({s,events,beats}) {
  const cells=[[1,5,11,15],[3,7,9,13],[1,7,11],[3,5,13,15],[1,9,15],[5,7,13]];
  const code=Math.imul(s.seed^0x6baa8e3d,0x9e3779b1)>>>16;
  const call=cells[code%6], reply=cells[(code%6+1+Math.floor(code/6)%5)%6];
  const closed=new Set(events.filter(e=>e.name==='Closed').map(e=>e.at));
  const shaker=new Set(events.filter(e=>e.bus===2 && e.name==='Shaker').map(e=>e.at));

  return events.flatMap(e=>{
    if (e.bus!==2 || !['Closed','Shaker'].includes(e.name)) {
      return [e];
    }

    const bar=e.at>>4, step=e.at%16, b=beats[bar*4];
    const phrase=bar%2?reply:call;
    const pulse=phrase.includes(step), give_way=(bar%2+step)%3!==0;

    if (e.name==='Closed') {
      if (shaker.has(e.at) && (pulse && give_way || !pulse && step%4===1)) {
        return [];
      }

      return [{...e,level:e.level*(step%4===3?1.12:.8)}];
    }

    if (!pulse || closed.has(e.at) && !give_way) {
      return [];
    }

    const answer=b.bar%4===0 && step===phrase.at(-1);
    const hit={...e,level:e.level*(answer?1.5:step===phrase[0]?1.32:1.05)};
    return answer?[hit,{...hit,lag:hit.lag+6/s.bpm,level:hit.level*.56,pan:.27,accent:1.08}]:[hit];
  });
}

// give the singer a turn. use the annotated vocal pitch as a starting point and fit a three-note answer to the chords actually playing.
function replies({s,events,beats}) {
  const voices=events.filter(e=>e.bus===8);
  const lead=events.find(e=>e.bus===6);

  if (!lead || !voices.length) {
    return events;
  }

  const rest=new Set(), notes=[];

  for(const [i,v] of voices.entries()) {
    if (beats[v.at>>2].section!=='Hook') {
      continue;
    }

    const start=onset(s,v), end=start+v.gate;
    const answer=2*Math.ceil((end+1)/2);
    const next=voices[i+1];
    const stop=Math.min(128*(1+Math.floor(v.at/128)),next?onset(s,next)-1:Infinity);
    const pitch=clips[v.take.id].pitch;
    const can_reply=pitch!==null && answer+8<=stop;
    const until=can_reply?answer+12:end+1;
    for(let t=Math.floor(start)-1;t<until;t++) rest.add(t);

    if (!can_reply) {
      continue;
    }

    let key=60+(pitch+v.take.shift+12)%12;

    if (key<64) {
      key+=12;
    }

    for(const [j,offset] of [0,3,6].entries()) {
      const at=answer+offset, chord=beats[at>>2].notes;
      const target=key+[0,4,-2][j];
      const choices=chord.map(n=>n+12*Math.round((target-n)/12));
      const note=choices.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];
      notes.push({...lead,at,note,level:[.19,.14,.17][j],gate:[1.6,1.15,2.8][j],pan:j===1?.22:-.09,lag:.006+(at%2?s.swing/1000:0)});
    }
  }

  return events.filter(e=>e.bus!==6 || !rest.has(e.at)).concat(notes).sort((a,b)=>a.at-b.at);
}

// strip the first half of the breakdown, answer it from the existing motif, then hold back the keyboard as the low end returns. keep the downbeat.
function contrast({events,beats}) {
  const vocal_entries=new Set(events.filter(e=>e.bus===8).map(e=>e.at>>4));

  return events.flatMap(e=>{
    const {section,bar}=beats[e.at>>2];

    if (section==='Break') {
      if (e.bus===6 && (bar!==4 || e.at%16<6)) {
        return [];
      }

      if (e.bus===5 && bar<=2 && e.at%16!==0) {
        return [];
      }
    }

    if (section==='Build' && e.bus===6) {
      return [];
    }

    if (section!=='Drop') {
      return [e];
    }

    // alternate a piano call with an organ reply, clearing the bar whenever the vocalist enters.
    const p=e.at%16;
    const singing=vocal_entries.has(e.at>>4);

    if (e.bus===5) {
      if (bar<=2 || (singing && p>0)) {
        return [];
      }

      if (bar%2===0 && p!==0 && p!==10) {
        return [];
      }

      if (bar%2 && p===10) {
        return [];
      }

      const held=p===0 && bar%2===0;
      return [{...e,gate:held?4.4:p===3?1.05:e.gate,level:e.level*(held?.83:p===3?.76:1)}];
    }

    if (e.bus===6) {
      if (singing || bar%2 || bar===8 && p>=10) {
        return [];
      }

      if (bar===8 && p===5) {
        return [{...e,note:e.note+12,level:e.level*.78}];
      }
    }

    return [e];
  });
}

// perform the filter envelope over a repeated bass sequence. preserve the actual notes, slide locations and kick timing.
function acid({events}) {
  return events.map(e=>{
    if (e.bus!==4 || e.name!=='Acid') {
      return e;
    }

    const bar=(e.at>>4)%8;
    const sweep=[.35,.45,.56,.81,.64,.93,1.21,1.38][bar];
    const accent=e.level>.40;
    return {...e,accent:e.accent*sweep*(accent?1.22:.78),level:e.level*(accent?1.035:.91)};
  });
}

function soft_kick({events}) {
  const kicks=new Set(events.filter(e=>e.name==='SoftKick').map(e=>e.at));
  return events.map(e=>e.bus===4 && e.note===31 && kicks.has(e.at) && !e.lag && !e.slide && (e.name==='Velvet' || e.name==='Sub')?{...e,lag:.004}:e);
}

function audit(seeds=96,mode='All-Nighter') {
  const totals={openings:0,break_copies:0,return_copies:0,empty_leads:0,forms:{},vocals:{}};
  const details=[];

  for(const name of dj_names(mode)) {
    const sets=Array.from({length:5},()=>new Set());
    const paired=[0,0], shaker=[0,0];

    for(let seed=0;seed<seeds;seed++) {
      const song=capture(name,seed,40,mode), {s,events,beats}=song;
      const bars=beats.filter(b=>b.beat===0);
      const drop=bars.findIndex(b=>b.section==='Drop');
      const form=bars.map(b=>b.section).filter((x,i,a)=>x!==a[i-1]).join(' / ');
      totals.forms[form]=(totals.forms[form]||0)+1;
      const intro=events.filter(e=>e.at<256);
      const drums=interlock({...song,events:intro});

      for(const [k,list] of [intro,drums].entries()) {
        const hats=new Set(list.filter(e=>e.name==='Closed').map(e=>e.at));

        for(const e of list) {
          if (e.bus===2 && e.name==='Shaker') {
            shaker[k]++;

            if (hats.has(e.at)) {
              paired[k]++;
            }
          }
        }
      }

      for(const [k,list] of [intro,intro,intro,drums].entries()) {
        sets[k].add(list.filter(e=>e.bus<=[2,3,4,3][k]).map(e=>e.at+':'+e.name).join());
      }

      const leads=events.filter(e=>e.bus===6);
      const signature=bar=>leads.filter(e=>e.at>=16*bar && e.at<16*(bar+4)).map(e=>[e.at-16*bar,e.note,e.gate]).join(';');
      sets[4].add(leads.filter(e=>e.at>=128 && e.at<256).map(e=>e.at).join());
      totals.openings++;

      if (!signature(8) || !signature(12)) {
        totals.empty_leads++;
      }

      if (signature(8)===signature(drop-8)) {
        totals.break_copies++;
      }

      if (signature(4)===signature(12) && signature(12)===signature(drop+4)) {
        totals.return_copies++;
      }

      const edited=replies(song).filter(e=>e.bus===6);

      for(const v of events.filter(e=>e.bus===8)) {
        const section=beats[v.at>>2].section, start=onset(s,v);
        const count=totals.vocals[section]??={clips:0,stock:0,trial:0};
        count.clips++;

        for(const [label,list] of [['stock',leads],['trial',edited]]) {
          if (list.some(e=>onset(s,e)>=start && onset(s,e)<start+v.gate)) {
            count[label]++;
          }
        }
      }
    }

    const [core,drums,with_bass,trial_drums,hook_rhythms]=sets.map(set=>set.size);
    details.push({name,core,drums,with_bass,trial_drums,hook_rhythms,paired:paired[0],shakers:shaker[0],trial_paired:paired[1],trial_shakers:shaker[1]});
  }

  return {mode,seeds,details,totals};
}

if (require.main===module) {
  const modes=process.argv.includes('--all')?Object.keys(dj_modes):['All-Nighter'];
  console.log(JSON.stringify(modes.map(mode=>audit(96,mode)),null,2));
}

module.exports={capture,interlock,replies,contrast,acid,soft_kick,audit};
