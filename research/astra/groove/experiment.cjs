'use strict';

// offline only. work on closed hats and the straight shaker in bus 2. percussion-bus cross-rhythms, kick, clap and open-hat triggers stay fixed.
const assert=require('node:assert/strict');
const {capture,interlock}=require('#music_study');
const {drum_pattern}=require('#core');

function groove({s,events,beats}, accents=true) {
  if (s.grid && s.grid[2].some((x,i)=>x!==drum_pattern(s.profile)[2][i])) {
    return events;
  }

  const bars=new Map();

  for(const e of events) {
    if (e.bus!==2 || !['Closed','Shaker'].includes(e.name) || !(e.at%2)) {
      continue;
    }

    const bar=e.at>>4;

    if (!['Hook','Groove'].includes(beats[e.at>>2].section)) {
      continue;
    }

    if (!bars.has(bar)) {
      bars.set(bar,Array.from({length:4},()=>({hats:[],shakers:[]})));
    }

    const pair=bars.get(bar)[(e.at>>2)%4];
    (e.name==='Closed'?pair.hats:pair.shakers).push(e);
  }

  const code=Math.imul(s.seed^0xb08a8f27,0x9e3779b1)>>>8;
  const edits=new Map();

  for(const [bar,row] of bars) {
    const pairs=row.filter(p=>p.hats.length===1 && p.shakers.length===2 && p.shakers[0].at!==p.shakers[1].at);

    if (pairs.length<2) {
      continue;
    }

    // exclude the all-moved mask. preserve at least one reference beat. let bar two answer bar one, then repeat that plan every two bars.
    const options=(1<<pairs.length)-1;
    const call=code%options;
    const reply=(call+1+Math.floor(code/options)%(options-1))%options;
    const mask=bar%2?reply:call;

    pairs.forEach(({hats:[hat],shakers},i)=>{
      const at=(mask>>i)&1?hat.at^2:hat.at;

      if (at!==hat.at) {
        edits.set(hat,{...hat,at});
      }

      if (!accents) {
        return;
      }

      const stacked=shakers.find(e=>e.at===at), single=shakers.find(e=>e.at!==at);

      if (stacked.level>single.level) {
        edits.set(stacked,{...stacked,level:single.level});
        edits.set(single,{...single,level:stacked.level});
      }
    });
  }

  return events.map(e=>edits.get(e)??e).sort((a,b)=>a.at-b.at);
}

module.exports={groove};

// count sixteenth positions without letting same-step iteration order, velocity or tiny lags inflate the number of rhythmic patterns.
const in_hook=e=>e.at>=128 && e.at<256;
const hats=e=>e.bus===2 && (e.name==='Closed'||e.name==='Shaker');
const key=e=>e.at+':'+e.name;

function signature(events) {
  return events.filter(e=>e.bus===2).map(key).sort().join('/');
}

function histogram(events) {
  const group=e=>[e.at>>2,e.name,e.level,e.lag,e.pan,e.accent].join('/');
  return events.filter(hats).map(group).sort();
}

function check(original,trial) {
  assert.deepEqual(trial.filter(e=>!hats(e)),original.filter(e=>!hats(e)));
  assert.deepEqual(histogram(trial),histogram(original));
  assert(trial.every((e,i)=>i===0 || e.at>=trial[i-1].at));
  const occupied=a=>[...new Set(a.filter(hats).map(e=>e.at))].sort((x,y)=>x-y);
  assert.deepEqual(occupied(original),occupied(trial));
}

// available time until the first choke begins or the hit ends naturally. this describes articulation, not perceived loudness or a rendered tail.
function windows(sheet,events,seconds) {
  const hits=events.filter(e=>e.bus===2 && ['Open','Closed'].includes(e.name));
  const time=e=>e.at*15/sheet.s.bpm+e.lag;

  return hits.flatMap((e,i)=>{
    if (!in_hook(e) || e.name!=='Open') {
      return [];
    }

    const next=hits[i+1];
    return [Math.min(seconds/e.accent,next?time(next)-time(e):Infinity)*1000];
  });
}

function study() {
  const seconds=require('#core').make_bank(48000,{}).drums.Open.length/48000;
  const rows=[];

  for(const name of ['Garage','Deep House','Afro House','Relaxing Beach']) {
    const sums=new Map();

    for(let seed=96;seed<160;seed++) {
      // capture beyond the end of the hook so the last open hat can still be choked by a closed hat in a following bar.
      const song=capture(name,seed,18), stock=song.events;
      const original=windows(song,stock,seconds);
      const position=groove(song,false), answer=groove(song);
      check(stock,position);
      check(stock,answer);
      assert.equal(signature(position),signature(answer));
      assert.deepEqual(answer,groove(song));
      const variants={stock,interlock:interlock(song),position,answer};

      for(const [variant,events] of Object.entries(variants)) {
        if (!sums.has(variant)) {
          sums.set(variant,{patterns:new Set(),count:0,paired:0,strong:0,ring:0,n:0,shift:0,changed:0});
        }

        const sum=sums.get(variant);
        const hook=events.filter(in_hook);
        sum.patterns.add(signature(hook));
        sum.count+=hook.filter(e=>e.bus===2).length;
        const closed=new Set(hook.filter(e=>e.name==='Closed').map(e=>e.at));

        for(const e of hook) {
          if (e.bus!==2 || e.name!=='Shaker' || !closed.has(e.at)) {
            continue;
          }

          sum.paired++;

          if (e.level>.125) {
            sum.strong++;
          }
        }

        const times=windows(song,events,seconds);
        assert.equal(times.length,original.length);

        times.forEach((t,i)=>{
          const shift=Math.abs(t-original[i]);
          sum.n++;
          sum.ring+=t;
          sum.shift+=shift;

          if (shift>=40) {
            sum.changed++;
          }
        });
      }
    }

    for(const [variant,a] of sums) {
      rows.push({
        name,
        variant,
        patterns:a.patterns.size,
        hits:a.count/64,
        stacked:a.paired/64,
        strong:a.strong/64,
        mean_window_ms:a.ring/a.n,
        mean_abs_change_ms:a.shift/a.n,
        changed_percent:100*a.changed/a.n
      });
    }
  }

  return rows;
}

if (require.main===module) {
  const rows=study();
  const csv=[Object.keys(rows[0]),...rows.map(row=>Object.values(row).map(v=>typeof v==='string'||Number.isInteger(v)?v:v.toFixed(2)))];
  console.log(csv.map(row=>row.join(',')).join('\n'));
}
