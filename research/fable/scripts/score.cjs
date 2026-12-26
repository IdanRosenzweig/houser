'use strict';

// what the score writes, counted from note events (no audio). node research/fable/scripts/score.cjs
const {core,capture,mean,median,f}=require('./lib.cjs');
const names=Object.keys(core.presets),seeds=Array.from({length:24},(_,i)=>i),bars=72;
const order=['Groove','Hook','Lift','Response','Dub','Break','Build','Drop'];
const bus=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];

// 1. events per bar, per mixer channel, per section, pooled over all presets.
const dens={},count={},kinds={};
const per_preset={};

for(const name of names) {
  const P=per_preset[name]={
    bass_root:0,
    bass_oct:0,
    bass_fifth:0,
    bass_other:0,
    bass:0,
    stab_rhythms:new Set(),
    stab_per_phrase:[],
    lead_rhythms:new Set(),
    lead_range:[],
    lead_pitches:[],
    lead_same:0,
    lead_pairs:0,
    chord_same:0,
    chord_pairs:0,
    bass_same:0,
    bass_pairs:0,
    lead_step:0,
    lead_leap:0,
    lead_repeat:0,
    chord_on_bar:0,
    chord_changes:0,
    lag:{},
    vel:{},
    fills:{},
    progs:new Set(),
    chord_sizes:{}
  };

  for(const seed of seeds) {
    const {s,events,beats}=capture(name,seed,bars);
    const sec=b=>beats[b*4].section;
    for(let b=0;b<bars;b++) {const k=sec(b);count[k]=(count[k]||0)+1;}
    const by_bar=Array.from({length:bars},()=>[]);
    for(const e of events) {const b=e.at>>4,k=sec(b);(dens[k]??=new Float64Array(9))[e.bus]++;((kinds[k]??={})[e.name]??=0);kinds[k][e.name]++;by_bar[b].push(e);}
    // phrase signatures: same rhythm+pitch+gate for lead, bass, chords.
    const phrases=[];

    for(let b=0;b<bars;b+=8) {
      if (beats[b*4].bar!==1) {
        continue;
      }

      const sig=ch=>events.filter(e=>e.bus===ch&&e.at>=b*16&&e.at<(b+8)*16).map(e=>[e.at-b*16,e.note,e.gate.toFixed(2)].join(':')).join(' ');
      const rhy=ch=>events.filter(e=>e.bus===ch&&e.at>=b*16&&e.at<(b+8)*16).map(e=>e.at-b*16).join(' ');
      phrases.push({section:sec(b),groove:beats[b*4].groove,lead:sig(6),bass:sig(4),chords:sig(5),lead_r:rhy(6),chord_r:rhy(5)});
      // distinct one-bar chord rhythms inside this phrase
      const bars8=new Set();
      for(let k=0;k<8;k++) bars8.add([...new Set(by_bar[b+k].filter(e=>e.bus===5).map(e=>e.at%16))].join(' '));
      bars8.delete('');

      if (!['Break','Build'].includes(sec(b))) {
        P.stab_per_phrase.push(bars8.size);
      }
    }

    // compare bars 3-8 of each later section with bars 3-8 of the Hook of the same groove: share of its notes (position and pitch) found there.
    for(const g of new Set(phrases.map(p=>p.groove))) {
      const ps=phrases.filter(p=>p.groove===g),hook=ps.find(p=>p.section==='Hook');

      if (!hook) {
        continue;
      }

      for(const p of ps) {
        if (p!==hook&&['Drop','Lift','Response'].includes(p.section)) {
          for(const [key,ch] of [['lead','lead'],['bass','bass'],['chords','chords']]) {
            const cut=x=>x.split(' ').filter(t=>t&&+t.split(':')[0]>=32).map(t=>t.split(':').slice(0,2).join(':'));
            const a=cut(p[ch]),b=new Set(cut(hook[ch]));
            const o=(P.overlap??={})[p.section+key]??=[0,0];
            o[0]+=a.filter(t=>b.has(t)).length;
            o[1]+=a.length;
          }
        }
      }
    }

    // bass intervals against the bar's root.
    for(const e of events) {
      if (e.bus===4) {
        const root=beats[e.at>>2].bass,d=((e.note-root)%12+12)%12,oct=e.note-(29+((root-29)%12+12)%12);
        P.bass++;

        if (d===0&&oct<12) {
          P.bass_root++;

        } else if (d===0) {
          P.bass_oct++;

        } else if (d===7||d===6) {
          P.bass_fifth++;

        } else {
          P.bass_other++;
        }
      }
    }

    // lead melody.
    const lead=events.filter(e=>e.bus===6&&e.pan!==0.47);
    const notes=lead.map(e=>e.note);

    if (notes.length) {
      P.lead_range.push(Math.max(...notes)-Math.min(...notes));
      P.lead_pitches.push(new Set(notes).size);
    }

    for(let i=1;i<lead.length;i++) {
      const d=Math.abs(lead[i].note-lead[i-1].note);

      if (d===0) {
        P.lead_repeat++;

      } else if (d<=2) {
        P.lead_step++;

      } else {
        P.lead_leap++;
      }
    }

    // chords: do they ever change away from a bar line, and how many notes sound together.
    let last=null;

    for(let b=0;b<bars;b++) {
      const n=beats[b*4].notes.join(' ');

      if (last!==null&&n!==last) {
        P.chord_changes++;
      }

      last=n;
    }

    for(let q=0;q<bars*4;q++) {
      if (q%4&&beats[q].notes.join(' ')!==beats[q-1].notes.join(' ')) {
        P.chord_on_bar++;
      }
    }

    const stacks={};

    for(const e of events) {
      if (e.bus===5) {
        stacks[e.at]=(stacks[e.at]||0)+1;
      }
    }

    for(const n of Object.values(stacks)) P.chord_sizes[n]=(P.chord_sizes[n]||0)+1;

    // timing offsets and level spread by instrument.
    for(const e of events) {
      if (e.bus>3) {
        continue;
      }

      (P.lag[e.name]??=[]).push(e.lag*1000);
      (P.vel[e.name]??=[]).push(e.level);
    }

    // what ends a phrase: instruments that appear only in bar 8.
    P.progs.add(beats.filter((_,i)=>i%4===0).slice(0,8).map(b=>b.degree).join(' '));
  }
}

console.log('1. Events per bar by mixer channel and section (all 12 presets, seeds 0-23, 72 bars)');
console.log('section,bars,'+bus.join(','));

for(const k of order) {
  if (dens[k]) {
    console.log([k,count[k],...Array.from(dens[k],x=>f(x/count[k],1))].join(','));
  }
}

console.log('\n2. Sounds per bar that separate sections (per bar, pooled)');
const special=['Crash','Ride','Tambourine','Impact','Sweep','Rise','Snare','Shaker','Open','Closed','Pad'];
console.log('section,'+special.join(','));

for(const k of order) {
  if (kinds[k]) {
    console.log([k,...special.map(n=>f((kinds[k][n]||0)/count[k],2))].join(','));
  }
}

console.log('\n3. Share of notes in bars 3-8 (position and pitch) that also occur in bars 3-8 of the Hook of the same groove, %');
console.log('preset,Drop lead,Drop bass,Drop chords,Lift lead,Lift bass,Lift chords,Response lead,Response bass,Response chords');
const ov=(P,k)=>P.overlap?.[k]?.[1]?f(100*P.overlap[k][0]/P.overlap[k][1],0):'—';

for(const name of names) {
  const P=per_preset[name];
  console.log([name,...['Drop','Lift','Response'].flatMap(sn=>['lead','bass','chords'].map(c=>ov(P,sn+c)))].join(','));
}

console.log('\n3b. Writing habits');
console.log('preset,median distinct one-bar chord rhythms per 8-bar phrase,bass: root %,octave %,fifth %,other %,lead range semitones (median),distinct lead pitches (median),lead moves: repeat %,step (1-2 st) %,leap (3+ st) %,chord changes off the bar line,distinct 8-bar degree sequences in 24 seeds');

for(const name of names) {
  const P=per_preset[name],m=P.lead_repeat+P.lead_step+P.lead_leap;

  console.log([
    name,f(median(P.stab_per_phrase),0),
    f(100*P.bass_root/P.bass,0),f(100*P.bass_oct/P.bass,0),f(100*P.bass_fifth/P.bass,0),f(100*P.bass_other/P.bass,0),f(median(P.lead_range),0),f(median(P.lead_pitches),0),
    f(100*P.lead_repeat/m,0),f(100*P.lead_step/m,0),f(100*P.lead_leap/m,0),P.chord_on_bar,P.progs.size
  ].join(','));
}

console.log('\n4. Microtiming and dynamics by drum sound (Deep House, Garage, Afro House pooled)');
console.log('sound,hits,mean offset ms,sd offset ms,min,max,level sd as % of mean');
const pool={};
for(const name of ['Deep House','Garage','Afro House']) for(const [k,v] of Object.entries(per_preset[name].lag)) {(pool[k]??={lag:[],vel:[]}).lag.push(...v);pool[k].vel.push(...per_preset[name].vel[k]);}

for(const [k,{lag,vel}] of Object.entries(pool)) {
  const m=mean(lag),sd=Math.sqrt(mean(lag.map(x=>(x-m)**2))),vm=mean(vel),vs=Math.sqrt(mean(vel.map(x=>(x-vm)**2)));
  console.log([k,lag.length,f(m),f(sd),f(Math.min(...lag)),f(Math.max(...lag)),f(100*vs/vm,0)].join(','));
}

console.log('\n5. Simultaneous chord notes per stab (all presets): '+JSON.stringify(Object.fromEntries(names.map(n=>[n,per_preset[n].chord_sizes]))));
