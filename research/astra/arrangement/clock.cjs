'use strict';

// compare section orders inside the real DJ clock, including the four-bar transition and the first beat of the next track. no edits to score.js.
const assert=require('node:assert/strict');
const core=require('#core');
const {make_score,dj_preset,dj_names,dj_modes,plan_set,set_bars,studio_set}=core;
const write=require('node:fs').writeFileSync;
const path=require('node:path');

function protect(s,interval,original) {
  if (set_bars(s.bpm,interval)!==40 || original.indexOf('Drop')!==4) {
    return original;
  }

  // keep all five phrases in the short slot. move the Lift/Dub after the drop so only that passage shares time with the incoming kit.
  return [original[0],original[1],'Break','Drop',original[2],...original.slice(5)];
}

function order(s,interval) {
  const bars=set_bars(s.bpm,interval);
  const code=Math.imul(s.seed^0x4c17,0x9e3779b1)>>>16;
  const high=s.arrangement==='Drops', dub=s.arrangement==='Dub';
  // two opening phrases, an eight-bar break/build and a complete drop. reserve the last phrase for the four-bar mix and a short lead-in.
  const spare=bars/8-5;
  const before=spare===0?0:spare-code%2;
  const middle=high?['Lift','Response','Dub']:dub?['Dub','Lift','Response']:['Response','Dub','Lift'];

  if (code&2) {
    [middle[0],middle[1]]=[middle[1],middle[0]];
  }

  const exit=code&4?['Dub','Response']:['Response','Dub'];
  return ['Groove','Hook',...middle.slice(0,before),'Break','Drop',...exit];
}

// override a single branch in the isolated Node copy. abort on code drift. the old branch is still used outside a first groove with a timed plan.
const branch='return forms[(groove-1)%forms.length];';
const score_source=make_score.toString();
assert.equal(score_source.split(branch).length,2);
const compile=Function('order','core','const {drum_pattern,vocal_plan,plan_set,dj_preset,next_track,set_bars}=core;return '+score_source.replace(branch,'if(dj && groove===1) return order(s,dj.interval,forms[0]);'+branch));
const guard=compile(protect,core),trial=compile(order,core);

function run(factory,s,plan) {
  const bars=set_bars(s.bpm,plan.interval);
  const calls=new Set(studio_set(s).call);
  const sections=[],voices=[],tempo=[];
  let incoming,drop=0,exposed=0,voice=false,first_drop=0,started=false;

  const score=factory(s,(name,bus,level,pan,note,gate,lag,accent,slide,take)=>{
    if (bus!==8 || incoming) {
      return;
    }

    voices.push(take.id);

    if (started && calls.has(take.id)) {
      voice=true;
    }
  },()=>{},info=>{
    if (info.restored) {
      incoming=[info.restored.base,info.restored.seed,tempo.length];
      return;
    }

    tempo.push(info.bpm);

    if (info.beat!==0) {
      return;
    }

    started=info.section==='Drop';

    if (started) {
      first_drop ||= sections.length+1;
      drop++;

      if (!info.dj.mixing) {
        exposed++;
      }
    }

    sections.push(info.section);
  });

  score.control({dj:plan});
  for(let i=0;i<=bars*16;i++) score.play_step();
  assert.equal(sections.length,bars);
  assert.equal(incoming[0],plan.queue[0]);
  assert.equal(incoming[2],bars*4);
  assert.equal(drop,8);
  const form=sections.filter((x,i)=>x!==sections[i-1]).join(' ');
  return {form,tempo,incoming,first_drop,exposed,voice,voices:voices.length};
}

function compare() {
  const rows=[];

  for(const mode of Object.keys(dj_modes)) {
    for(const interval of [72,90,110]) {
      const summary=()=>({cut:0,calls:0,clips:0,drop_bars:{},forms:{}});
      const row={mode,interval,n:0,stock:summary(),guard:summary(),trial:summary()};

      for(const name of dj_names(mode)) {
        for(let seed=96;seed<160;seed++) {
          const s=dj_preset({seed},name,mode),plan=plan_set(s,{},{mode,interval});
          const a=run(make_score,s,plan),g=run(guard,s,plan),b=run(trial,s,plan);

          for(const alt of [g,b]) {
            assert.deepEqual(a.incoming,alt.incoming);
            assert.deepEqual(a.tempo,alt.tempo);
            assert.equal(alt.exposed,8);
          }

          if (a.exposed===8) {
            assert.deepEqual(a,g);
          }

          row.n++;

          for(const [data,r] of [[row.stock,a],[row.guard,g],[row.trial,b]]) {
            data.cut+=Number(r.exposed!==8);
            data.calls+=Number(r.voice);
            data.clips+=r.voices;
            data.drop_bars[r.first_drop]=(data.drop_bars[r.first_drop]||0)+1;
            data.forms[r.form]=(data.forms[r.form]||0)+1;
          }
        }
      }

      rows.push(row);
      console.log(mode,interval,row.n,row.stock.cut,row.trial.cut,row.stock.calls,row.trial.calls);
    }
  }

  return rows;
}

if (require.main===module) {
  write(path.join(__dirname,'clock.json'),JSON.stringify(compare(),null,2)+'\n');
}

module.exports={order,trial,guard,run};
