'use strict';
// What the score writes, counted from note events (no audio).
// node fable_research/scripts/score.cjs
const {core,capture,mean,median,f}=require('./lib.cjs');
const names=Object.keys(core.presets),seeds=Array.from({length:24},(_,i)=>i),bars=72;
const order=['Groove','Hook','Lift','Response','Dub','Break','Build','Drop'];
const bus=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];

// 1. Events per bar, per mixer channel, per section, pooled over all presets.
const dens={},count={},kinds={};
const perPreset={};
for(const name of names) {
  const P=perPreset[name]={bassRoot:0,bassOct:0,bassFifth:0,bassOther:0,bass:0,stabRhythms:new Set(),stabPerPhrase:[],leadRhythms:new Set(),leadRange:[],leadPitches:[],
    leadSame:0,leadPairs:0,chordSame:0,chordPairs:0,bassSame:0,bassPairs:0,leadStep:0,leadLeap:0,leadRepeat:0,chordOnBar:0,chordChanges:0,
    lag:{},vel:{},fills:{},progs:new Set(),chordSizes:{}};
  for(const seed of seeds) {
    const {s,events,beats}=capture(name,seed,bars);
    const sec=b=>beats[b*4].section;
    for(let b=0;b<bars;b++){const k=sec(b);count[k]=(count[k]||0)+1;}
    const byBar=Array.from({length:bars},()=>[]);
    for(const e of events){const b=e.at>>4,k=sec(b);(dens[k]??=new Float64Array(9))[e.bus]++;((kinds[k]??={})[e.name]??=0);kinds[k][e.name]++;byBar[b].push(e);}
    // Phrase signatures: same rhythm+pitch+gate for lead, bass, chords.
    const phrases=[];
    for(let b=0;b<bars;b+=8) {
      if(beats[b*4].bar!==1) continue;
      const sig=ch=>events.filter(e=>e.bus===ch&&e.at>=b*16&&e.at<(b+8)*16).map(e=>[e.at-b*16,e.note,e.gate.toFixed(2)].join(':')).join(' ');
      const rhy=ch=>events.filter(e=>e.bus===ch&&e.at>=b*16&&e.at<(b+8)*16).map(e=>e.at-b*16).join(' ');
      phrases.push({section:sec(b),groove:beats[b*4].groove,lead:sig(6),bass:sig(4),chords:sig(5),leadR:rhy(6),chordR:rhy(5)});
      // distinct one-bar chord rhythms inside this phrase
      const bars8=new Set();for(let k=0;k<8;k++) bars8.add([...new Set(byBar[b+k].filter(e=>e.bus===5).map(e=>e.at%16))].join(' '));
      bars8.delete('');
      if(!['Break','Build'].includes(sec(b))) P.stabPerPhrase.push(bars8.size);
    }
    // Compare bars 3-8 of each later section with bars 3-8 of the Hook of
    // the same groove: share of its notes (position and pitch) found there.
    for(const g of new Set(phrases.map(p=>p.groove))) {
      const ps=phrases.filter(p=>p.groove===g),hook=ps.find(p=>p.section==='Hook');if(!hook) continue;
      for(const p of ps) if(p!==hook&&['Drop','Lift','Response'].includes(p.section)) {
        for(const [key,ch] of [['lead','lead'],['bass','bass'],['chords','chords']]) {
          const cut=x=>x.split(' ').filter(t=>t&&+t.split(':')[0]>=32).map(t=>t.split(':').slice(0,2).join(':'));
          const a=cut(p[ch]),b=new Set(cut(hook[ch]));
          const o=(P.overlap??={})[p.section+key]??=[0,0];
          o[0]+=a.filter(t=>b.has(t)).length;o[1]+=a.length;
        }
      }
    }
    // Bass intervals against the bar's root.
    for(const e of events) if(e.bus===4){const root=beats[e.at>>2].bass,d=((e.note-root)%12+12)%12,oct=e.note-(29+((root-29)%12+12)%12);
      P.bass++;if(d===0&&oct<12) P.bassRoot++;else if(d===0) P.bassOct++;else if(d===7||d===6) P.bassFifth++;else P.bassOther++;}
    // Lead melody.
    const lead=events.filter(e=>e.bus===6&&e.pan!==0.47);
    const notes=lead.map(e=>e.note);if(notes.length){P.leadRange.push(Math.max(...notes)-Math.min(...notes));P.leadPitches.push(new Set(notes).size);}
    for(let i=1;i<lead.length;i++){const d=Math.abs(lead[i].note-lead[i-1].note);if(d===0) P.leadRepeat++;else if(d<=2) P.leadStep++;else P.leadLeap++;}
    // Chords: do they ever change away from a bar line, and how many notes sound together.
    let last=null;
    for(let b=0;b<bars;b++){const n=beats[b*4].notes.join(' ');if(last!==null&&n!==last) P.chordChanges++;last=n;}
    for(let q=0;q<bars*4;q++){if(q%4&&beats[q].notes.join(' ')!==beats[q-1].notes.join(' ')) P.chordOnBar++;}
    const stacks={};for(const e of events) if(e.bus===5) stacks[e.at]=(stacks[e.at]||0)+1;
    for(const n of Object.values(stacks)) P.chordSizes[n]=(P.chordSizes[n]||0)+1;
    // Timing offsets and level spread by instrument.
    for(const e of events){if(e.bus>3) continue;(P.lag[e.name]??=[]).push(e.lag*1000);(P.vel[e.name]??=[]).push(e.level);}
    // What ends a phrase: instruments that appear only in bar 8.
    P.progs.add(beats.filter((_,i)=>i%4===0).slice(0,8).map(b=>b.degree).join(' '));
  }
}
console.log('1. Events per bar by mixer channel and section (all 12 presets, seeds 0-23, 72 bars)');
console.log('section,bars,'+bus.join(','));
for(const k of order) if(dens[k]) console.log([k,count[k],...Array.from(dens[k],x=>f(x/count[k],1))].join(','));
console.log('\n2. Sounds per bar that separate sections (per bar, pooled)');
const special=['Crash','Ride','Tambourine','Impact','Sweep','Rise','Snare','Shaker','Open','Closed','Pad'];
console.log('section,'+special.join(','));
for(const k of order) if(kinds[k]) console.log([k,...special.map(n=>f((kinds[k][n]||0)/count[k],2))].join(','));
console.log('\n3. Share of notes in bars 3-8 (position and pitch) that also occur in bars 3-8 of the Hook of the same groove, %');
console.log('preset,Drop lead,Drop bass,Drop chords,Lift lead,Lift bass,Lift chords,Response lead,Response bass,Response chords');
const ov=(P,k)=>P.overlap?.[k]?.[1]?f(100*P.overlap[k][0]/P.overlap[k][1],0):'—';
for(const name of names) {const P=perPreset[name];
  console.log([name,...['Drop','Lift','Response'].flatMap(sn=>['lead','bass','chords'].map(c=>ov(P,sn+c)))].join(','));}
console.log('\n3b. Writing habits');
console.log('preset,median distinct one-bar chord rhythms per 8-bar phrase,bass: root %,octave %,fifth %,other %,lead range semitones (median),distinct lead pitches (median),lead moves: repeat %,step (1-2 st) %,leap (3+ st) %,chord changes off the bar line,distinct 8-bar degree sequences in 24 seeds');
for(const name of names) {const P=perPreset[name],m=P.leadRepeat+P.leadStep+P.leadLeap;
  console.log([name,f(median(P.stabPerPhrase),0),
    f(100*P.bassRoot/P.bass,0),f(100*P.bassOct/P.bass,0),f(100*P.bassFifth/P.bass,0),f(100*P.bassOther/P.bass,0),f(median(P.leadRange),0),f(median(P.leadPitches),0),
    f(100*P.leadRepeat/m,0),f(100*P.leadStep/m,0),f(100*P.leadLeap/m,0),P.chordOnBar,P.progs.size].join(','));}
console.log('\n4. Microtiming and dynamics by drum sound (Deep House, Garage, Afro House pooled)');
console.log('sound,hits,mean offset ms,sd offset ms,min,max,level sd as % of mean');
const pool={};
for(const name of ['Deep House','Garage','Afro House']) for(const [k,v] of Object.entries(perPreset[name].lag)) {(pool[k]??={lag:[],vel:[]}).lag.push(...v);pool[k].vel.push(...perPreset[name].vel[k]);}
for(const [k,{lag,vel}] of Object.entries(pool)) {
  const m=mean(lag),sd=Math.sqrt(mean(lag.map(x=>(x-m)**2))),vm=mean(vel),vs=Math.sqrt(mean(vel.map(x=>(x-vm)**2)));
  console.log([k,lag.length,f(m),f(sd),f(Math.min(...lag)),f(Math.max(...lag)),f(100*vs/vm,0)].join(','));
}
console.log('\n5. Simultaneous chord notes per stab (all presets): '+JSON.stringify(Object.fromEntries(names.map(n=>[n,perPreset[n].chordSizes]))));
