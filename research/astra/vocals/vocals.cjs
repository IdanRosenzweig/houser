'use strict';

// only recorded vocals, in Hooks. all times below are seconds.
const {studio_bank,studio_player}=require('#core');
const rate=48000, stride=rate/100, cache=new Map();
const time=(s,e)=>e.at*15/s.bpm+e.lag;
const hook=(sheet,e)=>sheet.beats[e.at>>2].section==='Hook';

// analyze short-term dry energy after the same pitch/time conversion and edge fades the singer applies. cache by rendition, including cut length.
function envelope(s,event) {
  const {id,shift,bpm}=event.take;
  const n=Math.round(event.gate*15*rate/s.bpm);
  const key=[id,shift,bpm,s.bpm,n].join('/');

  if (cache.has(key)) {
    return cache.get(key);
  }

  const player=studio_player(rate);
  const samples=studio_bank(s)[id]?.left ?? studio_bank()[id].left;
  player.start(samples,shift,bpm,s.bpm);
  const rms=[];

  for(let i=0;i<n;) {
    const count=Math.min(stride,n-i), end=i+count;
    let power=0;

    for(;i<end;i++) {
      const x=Math.min(1,i/(rate*.004),(n-i-1)/(rate*.012));
      const sample=player.run()*x*x*(3-2*x);
      power+=sample*sample;
    }

    rms.push(Math.sqrt(power/count));
  }

  const smoothed=rms.map((x,i)=>((rms[i-1]||0)+2*x+(rms[i+1]||0))/4);
  const peak=Math.max(...smoothed);
  const normalized=smoothed.map(x=>peak?x/peak:0);
  cache.set(key,normalized);
  return normalized;
}

function landmarks(sheet) {
  const {s,events}=sheet;

  return events.filter(e=>e.bus===8 && e.take?.id && hook(sheet,e)).map(e=>{
    const env=envelope(s,e), start=time(s,e), end=start+e.gate*15/s.bpm;
    // rank positive changes across 40 ms. separate retained peaks by at least 160 ms so vibrato cannot reserve an entire held vowel.
    const rises=env.map((x,i)=>({i,slope:x-(env[i-4]||0)})).filter(r=>r.slope>=.24).sort((a,b)=>b.slope-a.slope);
    const peaks=[];

    for(const {i} of rises) {
      if (peaks.every(j=>Math.abs(i-j)>=16)) {
        peaks.push(i);
      }
    }

    const edges=peaks.map(i=>start+Math.max(0,i-1.5)*.01).sort((a,b)=>a-b);
    return {start,end,env,edges,id:e.take.id};
  });
}

function vocals(sheet) {
  const edges=landmarks(sheet).flatMap(c=>c.edges);

  return sheet.events.filter(e=>{
    if (e.bus!==6 || !hook(sheet,e)) {
      return true;
    }

    const attack=time(sheet.s,e);
    return !edges.some(t=>attack>=t-.090 && attack<t+.100);
  });
}

module.exports={vocals,landmarks,time,hook};
