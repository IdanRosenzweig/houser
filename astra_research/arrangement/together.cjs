'use strict';
// Can the riff return exactly as it was heard after the singer's entrances
// were cleared? Test only the most exposed (72 s) DJ schedule.
const assert=require('node:assert/strict');
const {djNames,djModes,djPreset,planSet,setBars}=require('../../tools/core.cjs');
const {contrast}=require('../../tools/music-study.cjs');
const {guard}=require('./clock.cjs');
const {study}=require('./return.cjs');
const {vocals}=require('../vocals/vocals.cjs');

function capture(s,mode) {
  const beats=[],events=[];
  let at=0;
  const score=guard(s,(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take)=>{
    events.push({at,name,bus,level,pan,note,gate,lag,accent,slide,take});
  },()=>{},b=>beats.push(b));
  score.control({dj:planSet(s,{},{mode,interval:72})});
  for(;at<16*setBars(s.bpm,72);at++) score.playStep();
  assert.equal(beats.filter(b=>b.section==='Drop' && !b.dj.mixing).length,32);
  return {s,events,beats};
}

function compare(sheet) {
  const {s,events,beats}=sheet;
  const drop=4*beats.findIndex(b=>b.section==='Drop'), hook=4*beats.findIndex(b=>b.section==='Hook');
  const edited={...sheet,events:vocals(sheet)};
  const fixed=study(sheet), chosen=study(edited);
  // The whole hook and drop run at the initial constant tempo, before the mix.
  assert(beats.slice(0,(drop+128)/4).every(b=>b.bpm===s.bpm));
  const onset=e=>e.at+e.lag*s.bpm/15;
  const gates=events.filter(e=>e.bus===8).map(e=>[onset(e),onset(e)+e.gate]);
  const overlap=e=>gates.some(([a,b])=>onset(e)<b && onset(e)+e.gate>a);
  const slice=(list,t,n=32)=>list.filter(e=>e.bus===6 && e.at>=t && e.at<t+n);
  const sig=(e,t)=>[e.at-t,e.note,e.gate].join('/');
  const reference=[32,64,96].map(offset=>{
    const t=drop+offset, start=hook+offset;
    const heard=slice(edited.events,start).map(e=>sig(e,start));
    return {t,heard};
  }).filter(c=>c.heard.length>=3);
  const match=(list,{t,heard})=>heard.join(',')===slice(list,t).map(e=>sig(e,t)).join(',');
  const exact=list=>reference.some(c=>match(list,c));
  const sparse=contrast(edited);
  const independent=exact(fixed.strict), coordinated=exact(chosen.strict);
  // When no original pair matches, allow omissions in the existing drop
  // figure. Only keep notes the same two bars of the edited hook actually played.
  let result=chosen.strict;
  if(!coordinated) for(const cell of reference) {
    const {t,heard}=cell;
    const previous=slice(sparse,t);
    const subset=slice(events,t).filter(e=>heard.includes(sig(e,t)));
    if(!match(subset,cell) || subset.length<previous.length) continue;
    if(subset.some(e=>overlap(e) && !previous.some(p=>sig(p,t)===sig(e,t)))) continue;
    result=sparse.filter(e=>!previous.includes(e)).concat(subset).sort((a,b)=>a.at-b.at);
    break;
  }
  const overlaps=list=>slice(list,drop,128).filter(overlap).length;
  assert.deepEqual(slice(result,hook,128),slice(edited.events,hook,128));
  assert.deepEqual(result.filter(e=>e.bus!==6),sparse.filter(e=>e.bus!==6));
  assert(!independent || coordinated);
  assert(!coordinated || exact(result));
  assert(overlaps(result)<=overlaps(sparse));
  return {runs:1,beforeVocalEdit:fixed.data.strict.exact,independent,coordinated,
    subset:exact(result),noEligibleHook:!reference.length,scheduledOverlap:overlaps(result),
    sparseOverlap:overlaps(sparse),leadStarts:slice(result,drop,128).length};
}

function audit() {
  const rows=[];
  for(const mode of Object.keys(djModes)) for(const name of djNames(mode)) {
    const row={mode,name};
    for(let seed=96;seed<160;seed++) {
      const stats=compare(capture(djPreset({seed},name,mode),mode));
      for(const [k,v] of Object.entries(stats)) row[k]=(row[k]||0)+Number(v);
    }
    rows.push(row);
  }
  return rows;
}
if(require.main===module) console.log(JSON.stringify(audit(),null,2));
module.exports={capture,compare};
