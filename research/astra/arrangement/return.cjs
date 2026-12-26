'use strict';

// compare a sparse breakdown separately from a sparse return. use the score's original Drop notes only. no invention or re-harmonisation.
const assert=require('node:assert/strict');
const {capture,contrast}=require('#music_study');
const {dj_names,dj_modes}=require('#core');

function study(sheet) {
  const {s,events,beats}=sheet;
  const pos=name=>4*beats.findIndex(b=>b.section===name);
  const hook=pos('Hook'),drop=pos('Drop');
  assert(hook>=0 && drop>hook && drop+128<=beats.length*4);
  const section=e=>beats[e.at>>2].section;
  const sparse=contrast(sheet);
  const time=e=>e.at+e.lag*s.bpm/15;
  const gates=events.filter(e=>e.bus===8).map(e=>[time(e),time(e)+e.gate]);
  const under_voice=e=>gates.some(([start,end])=>time(e)>=start && time(e)<end);
  const through_voice=e=>gates.some(([start,end])=>time(e)<end && time(e)+e.gate>start);
  const leads=(list,t,duration)=>list.filter(e=>e.bus===6 && e.at>=t && e.at<t+duration);
  const signature=(list,t)=>JSON.stringify(list.map(e=>[e.at-t,e.note,e.gate]));

  const cells=[32,64,96].map(offset=>{
    const start=drop+offset, original=leads(events,hook+offset,32);
    const pattern=signature(original,hook+offset);
    const match=list=>original.length>=3 && pattern===signature(leads(list,start,32),start);
    return {start,match};
  });

  function describe(list) {
    const part=leads(list,drop,128);

    return {
      exact:cells.some(c=>c.match(list)),
      notes:part.length,
      overlaps:part.filter(under_voice).length,
      sounding:part.filter(through_voice).length,
      empty:!part.length,
      break_notes:leads(list,drop-128,128).length
    };
  }

  // apply the older subtraction upstream, leave the drop alone.
  const partial=sparse.filter(e=>e.at<drop).concat(events.filter(e=>e.at>=drop));
  const base=describe(sparse);
  // keep an existing intact pair if present. otherwise choose the earliest eligible two bars that add no attacks under a scheduled vocal.
  const candidate=test=>base.exact?null:cells.find(c=>c.match(events) && leads(events,c.start,32).filter(test).length===leads(sparse,c.start,32).filter(test).length);

  function restore(target) {
    if (!target) {
      return sparse;
    }

    const replace=e=>e.bus===6 && e.at>=target.start && e.at<target.start+32;
    // keep the rendered experiment's ordering for simultaneous events. voice allocation in the synth depends on the order of hit() calls.
    return events.filter(replace).concat(sparse.filter(e=>!replace(e))).sort((a,b)=>a.at-b.at);
  }

  const target=candidate(under_voice);
  const anchor=restore(target),strict=restore(candidate(through_voice));
  const fixed=describe(anchor);
  const sustained=describe(strict);
  assert.equal(base.overlaps,fixed.overlaps);
  assert.equal(base.sounding,sustained.sounding);
  assert(fixed.notes>=base.notes);

  if (target) {
    assert(fixed.exact);
  }

  assert.deepEqual(sparse.filter(e=>e.bus!==6 || section(e)!=='Drop'),anchor.filter(e=>e.bus!==6 || section(e)!=='Drop'));

  return {
    anchor,
    partial,
    strict,
    at:target?1+(target.start-drop)/16:0,
    data:{stock:describe(events),break_only:describe(partial),sparse:base,anchor:fixed,strict:sustained}
  };
}

function audit() {
  const rows=[];

  for(const mode of Object.keys(dj_modes)) {
    for(const name of dj_names(mode)) {
      const row={mode,name,n:0,restored_at:{},totals:{}};

      for(let seed=96;seed<160;seed++) {
        const {at,data}=study(capture(name,seed,40,mode));
        row.n++;

        if (at) {
          row.restored_at[at]=(row.restored_at[at]||0)+1;
        }

        for(const [version,stats] of Object.entries(data)) {
          const totals=row.totals[version]??={};
          for(const [k,v] of Object.entries(stats)) totals[k]=(totals[k]||0)+Number(v);
        }
      }

      rows.push(row);
    }
  }

  return rows;
}

if (require.main===module) {
  console.log(JSON.stringify(audit(),null,2));
}

module.exports={study,anchor:sheet=>study(sheet).anchor,break_only:sheet=>study(sheet).partial};
