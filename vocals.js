'use strict';

// A small one-syllable singing dictionary. Keep the vowels separate from
// attack/release phones so a long note holds the vowel, never the "s".
function voiceWords() {
  return {
    a:'uh',air:'eh r',all:'aw l',am:'ae m',and:'ae n d',are:'ah r',as:'ae z',at:'ae t',
    bass:'b ay s',back:'b ae k',bad:'b ae d',be:'b ee',beat:'b ee t',blue:'b l oo',break:'b r ay k',
    breathe:'b r ee dh',bright:'b r ai t',burn:'b er n',by:'b ai',call:'k aw l',can:'k ae n',
    close:'k l oh s',cold:'k oh l d',come:'k uh m',comes:'k uh m z',dance:'d ae n s',dark:'d ah r k',
    dawn:'d aw n',day:'d ay',deep:'d ee p',do:'d oo',down:'d ow n',dream:'d r ee m',
    drop:'d r ah p',dust:'d uh s t',eyes:'ai z',fade:'f ay d',fall:'f aw l',feel:'f ee l',
    find:'f ai n d',fly:'f l ai',for:'f aw r',free:'f r ee',from:'f r uh m',get:'g eh t',
    give:'g ih v',glow:'g l oh',go:'g oh',gold:'g oh l d',good:'g oo d',groove:'g r oo v',
    hands:'h ae n d z',heart:'h ah r t',hear:'h ee r',heat:'h ee t',here:'h ee r',
    high:'h ai',hold:'h oh l d',home:'h oh m',house:'h ow s',how:'h ow',i:'ai',if:'ih f',
    in:'ih n',is:'ih z',it:'ih t',just:'j uh s t',keep:'k ee p',kiss:'k ih s',know:'n oh',
    last:'l ae s t',let:'l eh t',life:'l ai f',lift:'l ih f t',light:'l ai t',lights:'l ai t s',
    like:'l ai k',live:'l ih v',long:'l aw ng',look:'l oo k',lose:'l oo z',lost:'l aw s t',
    loud:'l ow d',love:'l uh v',low:'l oh',make:'m ay k',me:'m ee',mind:'m ai n d',
    moon:'m oo n',more:'m aw r',move:'m oo v',my:'m ai',name:'n ay m',need:'n ee d',
    new:'n oo',night:'n ai t',no:'n oh',now:'n ow',of:'uh v',off:'aw f',oh:'oh',on:'ah n',
    one:'w uh n',own:'oh n',our:'ow r',out:'ow t',play:'p l ay',pull:'p oo l',rain:'r ay n',
    reach:'r ee ch',real:'r ee l',ride:'r ai d',right:'r ai t',rise:'r ai z',round:'r ow n d',
    run:'r uh n',say:'s ay',see:'s ee',set:'s eh t',shine:'sh ai n',show:'sh oh',sing:'s ih ng',
    sky:'s k ai',slow:'s l oh',so:'s oh',soft:'s aw f t',soul:'s oh l',sound:'s ow n d',
    space:'s p ay s',stars:'s t ah r z',start:'s t ah r t',stay:'s t ay',still:'s t ih l',
    stop:'s t ah p',sun:'s uh n',sweet:'s w ee t',take:'t ay k',tell:'t eh l',that:'dh ae t',
    the:'dh uh',this:'dh ih s',through:'th r oo',till:'t ih l',time:'t ai m',to:'t oo',
    track:'t r ae k',touch:'t uh ch',turn:'t er n',two:'t oo',up:'uh p',us:'uh s',wait:'w ay t',want:'w ah n t',
    warm:'w aw r m',wave:'w ay v',way:'w ay',we:'w ee',when:'w eh n',where:'w eh r',
    wild:'w ai l d',will:'w ih l',with:'w ih dh',world:'w er l d',yeah:'y eh',you:'y oo',your:'y aw r'
  };
}

// Pick once per seed, independently of the drums, chord voicings and lead.
// These are also the starting points in the lyric editor.
function hookBook(profile,seed) {
  const lines={
    Deep:['hold me close','wait for the light','i feel you','stay till dawn'],
    Piano:['lift me up','love in the air','we are the light','give me one more'],
    Coast:['ride the wave','out of the blue','take me home','we glow like gold'],
    Garage:['say my name','move with me','can you feel it','keep me up'],
    Afro:['feel the heat','let love in','we rise as one','when the sun comes up'],
    Tech:['turn it up','bass down low','just one more','make it move'],
    Acid:['lose track of time','let it go','lights down low','we own the night']
  };
  if(!profile) return Object.values(lines).flat();
  const list=lines[profile];
  return list[(Math.imul(seed^0x723c1d,0x9e3779b1)>>>30)];
}

// Plan musical roles in two-bar windows. Turn counts completed phrases even
// while Hold freezes the backing. No draws from the instrument RNG, so voice
// edits and instrumental exports preserve the backing performance exactly.
function vocalRole(s,section,b,state,loopBars,session,bars) {
  const {turn,repeat}=state;
  const cuts=s.delivery==='Chops', sparse=s.delivery==='Sparse';
  if(loopBars) {
    if(!b) return 'call';
    if(!sparse && b===2) return session&&!cuts?'answer':'tag';
    if(loopBars===8 && b===5 && !sparse) return 'bridge';
    return;
  }
  const shape=Math.imul(s.seed^Math.imul(turn+1,0x45d9f3b),0x9e3779b1)>>>25;
  // Resolve an accented word against the harmony. Prefer the steadier
  // chord, or keep the pickup bar if the two options are equally good.
  function window(role,start,late=false) {
    if(b!==start && b!==start+1) return;
    let at=start+Number(late);
    if(session) {
      const clip=recordingMap()[session[role][0]];
      if(clip.pitch!==null) {
        const quality=i=>{
          const chord=bars[(i+Math.floor((clip.offset+.65*clip.steps)/16))%bars.length];
          const d=chord.notes.map(n=>(n-clip.pitch-session.shift+24)%12);
          return d.includes(0)?2:d.includes(1)||d.includes(11)?-1:0;
        };
        if(quality(at)<quality(start+Number(!late))) at=start+Number(!late);
      }
    }
    if(b===at) return role;
  }
  const later=!!(shape&1);
  // Holding an eight-bar hook should not hold the singer in a loop. Give
  // the instrumental a turn, then bring back a different part of the lyric.
  if(repeat && section!=='Dub' && section!=='Break' && section!=='Build') {
    if(repeat%4===2) return;
    if(repeat%4===1) return session?window('bridge',1,later):window('tag',3,later);
    if(repeat%4===3) return window('call',3,later);
  }
  switch(section) {
    case 'Groove':
      // Establish the drums, hint at the lyric, then let the lead finish.
      // A user-written or microphone line is heard immediately on first play.
      if(!turn && !session) return b===0?'call':cuts && b===6?'tag':undefined;
      if(!turn) return window('tag',sparse?3:1,later);
      if(turn%3===2) return;
      return window(turn%3?'answer':'call',later?1:4,!!(shape&2));
    case 'Hook':
      if(b<2) return window('call',0,turn>1 && later);
      if(!sparse && b<5) return window('answer',shape&2?2:3,turn>1 && later);
      if(!sparse && (cuts || shape&8) && b===6) return 'tag';
      return;
    case 'Response':
      if(session?.continuation.length) return window('bridge',0,later);
      if(sparse) return;
      return window(session?'bridge':'tag',later?1:4,!!(shape&4));
    case 'Dub':
      // Give delay and drums an entire instrumental passage.
      return;
    case 'Lift':
      if(sparse) return window(session?'answer':'call',3,later);
      if(b<3) return window(shape&4?'answer':'call',1,later);
      return window('tag',5,!!(shape&2));
    case 'Break':
      if(b===0) return session?'bridge':'call';
      if(b===2 && session && !sparse) return 'answer';
      return;
    case 'Build':
      if(!sparse && b===(later?5:6)) return 'tag';
      return;
    case 'Drop':
      // Keep the first two downbeats and the entire opening riff clear.
      return window('call',shape&2?2:4,later);
  }
}

function studioLine(s,section,b,loopBars,cue,session,role,state) {
  const map=recordingMap(), cuts=s.delivery==='Chops', tag=role==='tag';
  // Preserve natural pickups and late consonants. Select a shorter, complete
  // performance for a tight loop instead of cutting off the singer mid-word.
  const room=cue?Infinity:16*((loopBars||8)-b)-(section==='Build'?4:0);
  const fits=id=>map[id].offset+map[id].steps<=room;
  let pool=session[role].filter(fits);
  if(!pool.length && loopBars && !b) {
    pool=session.tag.filter(fits);
    if(!pool.length) pool=session.answer.filter(fits);
  }
  if(!cue && !loopBars) {
    // Let a hook recur, but give short embellishments a longer rest.
    // Keep the cooldown on the *recording* so a different sung inflection
    // of a familiar lyric can still answer the next call.
    const rest=role==='call'?6:role==='tag'?12:8;
    pool=pool.filter(id=>state.clock-(state.heard?.[id]??-100)>=rest &&
      (state.since>=(role==='call'?6:16) || map[id].words!==state.words));
    if(!pool.length && role==='bridge' && section==='Break') {
      pool=session.call.filter(id=>fits(id) && map[id].words!==state.words && state.clock-(state.heard?.[id]??-100)>=6);
    }
  }
  if(!pool.length) return [];
  const previous=state[role];
  if(pool.length>1 && pool.includes(previous)) pool=pool.filter(id=>id!==previous);
  const index=(Math.imul(s.seed+state.turn*131+b,0x45d9f3b)>>>8)%pool.length;
  const id=pool[index], clip=map[id];
  state[role]=id;state.words=clip.words;state.last=id;
  state.heard={...state.heard,[id]:state.clock};
  const steps=clip.offset, at=Math.floor(steps);
  const level=(section==='Break' ? .328 : tag ? .374 : .438)*(section==='Groove' ? .91 : 1);
  const lag=(steps-at)*15/s.bpm;
  const send=tag ? .82 : role==='answer' ? .65 : .47;
  const take={id,shift:session.shift,bpm:clip.bpm};
  const full=[at,clip.words,level,0,clip.steps,lag,send,take];
  if(cuts && tag && (section==='Build' || section==='Hook' && state.turn%2===1) &&
     steps+clip.steps+4<room && at<12) {
    // One short anticipation, then the complete answer a beat later.
    // Keep the delay off the pickup so only the last syllable trails away.
    full[0]+=4;
    return [[at,clip.words.split(' ')[0]+'…',level*.74,0,2.6,lag,.05,take],full];
  }
  return [full];
}

function vocalPlan(s,section,b,bar,loopBars,cue=false,state={turn:0,clock:0},bars=[bar]) {
  if(!s.vocal || s.vocal==='Off') return [];
  const session=s.vocal==='Studio'?studioSet(s):null;
  let role=vocalRole(s,section,b,state,loopBars,session,bars);
  // Keep the linked halves of a sung sentence in sequence with a short
  // breath, then give its sustained ending the following two bars.
  if(session?.continuation.length && !loopBars && section!=='Drop' && section!=='Dub') {
    if(state.since===1 && session.bridge.includes(state.last)) role='continuation';
    if(state.since===2 && session.continuation.includes(state.last)) role='answer';
  }
  if(cue) role='call';
  if(!role || !cue && state.wait>0) return [];
  if(session) return studioLine(s,section,b,loopBars,cue,session,role,state);
  const cuts=s.delivery==='Chops';
  const tag=role!=='call';
  // An imported take or written lyric has just one performance. Leave
  // longer gaps before another full statement and avoid back-to-back cuts.
  if(!cue && !loopBars && state.since<(tag?3:5)) return [];
  const lag=.008 + (s.profile==='Garage' ? .009 : 0);
  const level=tag ? .301 : section==='Break' ? .322 : .41;
  const echo=tag || b===4 ? 1 : .53;
  if(s.vocal==='Take') {
    if(!s.takeSteps) return [];
    const steps=tag?s.cutSteps:s.takeSteps;
    const start=tag?2:steps>28 || loopBars===1 && steps>13 ? 0:2;
    const room=loopBars===1?16:32;
    if(tag && cuts) return [2,6,10].map((p,i)=>
      [p,'Chop',level*(1-.1*i),0,Math.min(steps,i===2?5.8:2.1),lag,i===2?1:.1]);
    return [[start,tag?'Chop':'Take',level,0,Math.min(steps,(tag?14:room)-start-.15),lag,echo]];
  }
  const words=(s.hook || hookBook(s.profile,s.seed)).split(' ');
  // Choose a compact, singable range. Re-voice the same melodic shape against
  // each chord, including borrowed notes from the parallel harmony setting.
  const base=(s.timbre==='Low'?52:s.timbre==='Air'?60:57)+(s.seed>>>6)%3;
  const nearest=target=>{
    let best=0,distance=Infinity;
    for(const n of bar.notes) {
      const key=n+12*Math.round((target-n)/12);
      if(Math.abs(key-target)<distance) {best=key;distance=Math.abs(key-target);}
    }
    return best;
  };
  // A weak terminal syllable ("feel it") makes a poor cut on its own.
  // Echo the stressed word in that case.
  const weak=word=>['the','of','a','it','for','as','in','to','my','me'].includes(word);
  const unstressed=words.length>1 && weak(words.at(-1));
  const end=words.at(unstressed?-2:-1);
  if(tag) {
    // Shorten the line in stages before the drums come back. Keep the last
    // beat of the build empty, even with a five-word lyric.
    if(b===6 && words.length>2 && (section==='Lift' || section==='Build')) {
      return [[2,words.at(-2),level,nearest(base+3),2.7,lag,.08],
        [5,words.at(-1),level*.91,nearest(base),3.3,lag,.28],
        [10,end,level,nearest(base+5),3.5,lag,.78]];
    }
    const echoSteps=cuts?[2,5,10]:[6];
    return echoSteps.map((p,i)=>[p,end,level*(1-.06*i),nearest(base+(i===1?5:0)),
      i===echoSteps.length-1?4.5:2.4,lag,i===echoSteps.length-1?1:.14]);
  }
  const swing=s.swing/1000;
  const pickup=(s.seed>>>3)&1;
  const rhythm=pickup
    ? [[],[3],[1,6],[1,4,7],[0,3,6,9],[1,3,6,8,11]][words.length]
    : [[],[2],[2,7],[2,5,8],[1,4,6,10],[0,3,5,8,11]][words.length];
  const contour=(s.seed&1)?[3,5,3,2,0]:[5,2,4,3,0];
  return words.map((word,i)=>{
    const p=rhythm[i], final=i===words.length-1;
    const offset=lag+(p%2?swing*.65:0);
    const space=(final?16:rhythm[i+1])-p-offset*s.bpm/15-.035;
    const length=final?Math.min(unstressed?2.6:section==='Break'?9:6.3,space):space;
    const note=nearest(base+(final?0:contour[i])+(section==='Lift'?2:0));
    return [p,word,level*(weak(word) ? .82 : 1),note,length,offset,final?echo:.06];
  });
}

// Original additive singing voice. Formants describe the vowel independently
// of the fundamental. Interpolate spectral envelopes at control rate and
// synthesize only partials below Nyquist. Noise has its own moving passband.
// Stage 7 ("vocals"): what an engineer does to a vocal before it reaches the
// mix, done once per clip. Rumble is removed, harsh S sounds are held down,
// a slow rider evens the level inside the phrase, and the clip is brought to
// the level every other clip has. level is the clip's own sung level in dBFS
// from recordingMarks(). Clips are 44.1 kHz.
function polishVoice(samples,level=-14.5) {
  const rate=44100, n=samples.length, out=new Float32Array(n);
  const section=(hz,q,high)=>{
    const w=2*Math.PI*hz/rate, a=Math.sin(w)/(2*q), c=Math.cos(w), norm=1/(1+a);
    return high?[(1+c)/2*norm,-(1+c)*norm,(1+c)/2*norm,-2*c*norm,(1-a)*norm]:[(1-c)/2*norm,(1-c)*norm,(1-c)/2*norm,-2*c*norm,(1-a)*norm];
  };
  const run=([b0,b1,b2,a1,a2],x,y)=>{
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<n;i++) { const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1; x1=x[i]; y2=y1; y1=v; y[i]=v; }
    return y;
  };
  // 1. High-pass at 100 Hz.
  run(section(100,.707,true),samples,out);
  // 2. De-esser. When the band above 5.5 kHz carries more than its share of
  // the signal, that band alone is turned down, by 9 dB at most.
  const hiss=run(section(5500,.707,true),out,new Float32Array(n));
  const fast=1-Math.exp(-1/(rate*.001)), slow=1-Math.exp(-1/(rate*.045));
  let top=0, all=0, held=1;
  const hissing=new Uint8Array(n);
  for(let i=0;i<n;i++) {
    const h=Math.abs(hiss[i]), a=Math.abs(out[i]);
    top+=(h>top?fast:slow)*(h-top);
    all+=(a>all?fast:slow)*(a-all);
    const share=top/(all+1e-6), want=share>.42?Math.max(.35,(.42/share)**1.5):1;
    held+=(want<held?.02:.002)*(want-held);
    out[i]-=hiss[i]*(1-held);
    if(held<.8) hissing[i]=1;
  }
  // 3. Rider. A 300 ms level follows the phrase; where it leaves the clip's
  // own average, 60% of the difference is taken back, within 4.5 dB.
  const window=Math.round(rate*.3), power=new Float64Array(n+1);
  for(let i=0;i<n;i++) power[i+1]=power[i]+out[i]*out[i];
  let sum=0, count=0;
  const local=i=>{ const a=Math.max(0,i-window/2|0), b=Math.min(n,i+window/2|0); return (power[b]-power[a])/(b-a); };
  let loudest=0;
  for(let i=0;i<n;i+=441) loudest=Math.max(loudest,local(i));
  for(let i=0;i<n;i+=441) { const v=local(i); if(v>loudest*1e-3) { sum+=v; count++; } }
  const average=sum/Math.max(1,count), ease=1-Math.exp(-1/(rate*.08));
  // 4. The clip's level. Every clip lands on the same sung level.
  const match=Math.min(2,Math.max(.5,10**((-14.5-level)/20)));
  let ride=1, peak=0;
  for(let i=0;i<n;i++) {
    if((i&63)===0) {
      const v=local(i);
      // The rider follows the sung level. It holds still through an S.
      const want=hissing[i]?ride:v>loudest*1e-3?Math.min(1.68,Math.max(.6,(average/v)**.3)):1;
      ride+=64*ease*(want-ride);
    }
    out[i]*=ride*match;
    if(Math.abs(out[i])>peak) peak=Math.abs(out[i]);
  }
  if(peak>.98) for(let i=0;i<n;i++) out[i]*=.98/peak;
  return out;
}

// The "harmonies" stage. A copy of a clip a third higher or lower in its own
// key, with the vowels left where they were: two-period grains taken at the
// singer's pitch marks are laid down again at a new spacing (TD-PSOLA).
// pitch is the clip's entry in recordingPitch(), root the pitch class of the
// natural minor scale the clip is sung in, steps the interval in scale
// degrees. Frames with no pitch are copied as they are. The copy is made a
// piece at a time, advance(count) at each call, so that a line can start
// singing before all of its harmony exists.
function voiceHarmony(samples,pitch,root,steps) {
  const voice=voiceHarmonist(samples,pitch,root,steps);
  voice.advance(samples.length);
  return voice.out;
}
function voiceHarmonist(samples,pitch,root,steps) {
  const n=samples.length, frames=pitch.length>>1, out=new Float32Array(n);
  const scale=[0,2,3,5,7,8,10], period=new Float32Array(frames), semis=new Int8Array(frames);
  for(let k=0;k<frames;k++) {
    const v=parseInt(pitch.substr(2*k,2),16);
    if(!v) continue;
    const midi=30+v/4, d=((Math.round(midi)-root)%12+12)%12;
    period[k]=44100/(440*2**((midi-69)/12));
    let i=0;
    for(let j=1;j<7;j++) if(Math.abs(scale[j]-d)<Math.abs(scale[i]-d)) i=j;
    const j=i+steps;
    semis[k]=scale[(j%7+7)%7]+12*Math.floor(j/7)-scale[i];
  }
  // The interval at a frame is the commonest one of the five around it, so a
  // wavering note does not flip between a major and a minor third.
  const ratio=new Float32Array(frames).fill(1);
  for(let k=0;k<frames;k++) {
    if(!period[k]) continue;
    const near=[];
    for(let j=Math.max(0,k-2);j<=Math.min(frames-1,k+2);j++) if(period[j]) near.push(semis[j]);
    near.sort((a,b)=>a-b);
    ratio[k]=2**(near[near.length>>1]/12);
  }
  const frameAt=t=>Math.min(frames-1,Math.max(0,Math.round((t-727)/441)));
  // Pitch marks: one a period, each moved to the tallest sample nearby.
  const marks=[];
  let t=0, u=0, i=0, reached=0;
  function mark() {
    const P=period[frameAt(t)];
    let at=t;
    if(P) {
      let best=-Infinity;
      for(let i=Math.max(0,Math.round(t-P/3)),to=Math.min(n-1,Math.round(t+P/3));i<=to;i++) if(samples[i]>best) { best=samples[i]; at=i; }
    }
    marks.push(at);
    t=at+(P||220);
  }
  // Everything before the returned position is finished: no later grain
  // reaches back further than the longest period, 14 ms.
  function advance(count) {
    reached=Math.min(n,reached+count);
    while(u<n && u<reached+640) {
      while(t<n && t<u+1300) mark();
      while(i+1<marks.length && Math.abs(marks[i+1]-u)<Math.abs(marks[i]-u)) i++;
      const k=frameAt(marks[i]), P=period[k]||220, r=period[k]?ratio[k]:1, centre=marks[i], gain=1/r;
      for(let at=Math.max(0,Math.ceil(u-P)),to=Math.min(n-1,Math.floor(u+P));at<=to;at++) {
        const x=at-u, src=centre+x, j=Math.floor(src);
        if(j<0 || j+1>=n) continue;
        out[at]+=(samples[j]+(src-j)*(samples[j+1]-samples[j]))*(.5+.5*Math.cos(Math.PI*x/P))*gain;
      }
      u+=P/r;
    }
    return reached;
  }
  return {out,advance};
}

function makeSinger(rate,bank,polish=false) {
  const phones={
    // F1, F2, F3, F2/F1, F3/F1, voicing, duration (ms), frication, centre
    ah:[810,1220,2660,.53,.21,1],ae:[740,1810,2660,.55,.22,.99],
    eh:[570,1890,2640,.62,.23,.96],ee:[310,2350,3140,.54,.24,.96],
    ih:[410,2070,2730,.61,.27,.93],uh:[640,1240,2580,.57,.22,.95],
    er:[490,1370,1660,.58,.51,.93],oo:[340,850,2380,.56,.12,.94],
    aw:[550,930,2580,.58,.17,1],o:[480,950,2500,.54,.17,1],
    w:[270,690,2280,.41,.12,.63,68],y:[260,2530,3220,.64,.31,.66,62],
    r:[390,1240,1580,.51,.49,.72,61],l:[342,995,2620,.4,.23,.77,82],
    m:[255,1050,2290,.17,.07,.59,78],n:[285,1660,2590,.22,.11,.57,63],
    ng:[320,2020,2870,.17,.13,.6,71],v:[310,1100,2270,.29,.11,.43,68,.11,2450],
    z:[290,1680,2700,.32,.14,.36,75,.18,5750],dh:[320,1430,2510,.3,.12,.49,48,.092,3010],
    f:[340,1210,2160,.2,.2,0,87,.18,3900],th:[320,1500,2600,.2,.2,0,72,.136,4650],
    s:[330,1800,2600,.2,.2,0,91,.26,6100],sh:[320,1650,2600,.2,.2,0,97,.25,3300],
    h:[550,1420,2440,.45,.23,0,85,.125,1130],ch:[370,1740,2810,.2,.2,0,83,.26,3750],
    j:[320,1780,2830,.36,.14,.27,78,.21,3500],
    b:[265,830,2230,.31,.1,.36,42,.105,1080],p:[300,920,2300,.2,.2,0,46,.19,1350],
    d:[280,1810,2610,.44,.19,.34,42,.15,3850],t:[310,1810,2660,.2,.2,0,52,.25,5270],
    g:[280,1740,2160,.43,.18,.33,48,.14,1740],k:[340,1780,2170,.2,.2,0,59,.24,2060]
  };
  const glides={ay:['eh','ee'],ai:['ah','ih'],ow:['ah','oo'],oh:['o','oo']};
  const words={};
  const stopsAir=new Set([phones.t,phones.k,phones.p,phones.d,phones.g,phones.b]);
  for(const [word,spelling] of Object.entries(voiceWords())) {
    let fixed=0;
    const path=[];
    for(const id of spelling.split(' ')) {
      const arc=glides[id];
      if(arc) {
        path.push([phones[arc[0]],.67],[phones[arc[1]],.33]);
      } else {
        fixed+=phones[id][6]||0;
        path.push([phones[id],phones[id][6]?0:1]);
      }
    }
    words[word]={path,fixed};
  }
  const tau=2*Math.PI, tick=Math.max(16,Math.floor(rate*.002));
  const sine=bank.waves.sine[0].data;
  const amp=new Float64Array(48), slope=amp.slice(), stops=new Float64Array(10);
  const offsets=amp.map((_,i)=>(i*i*18.1)%2048);
  // A quiet, independently drifting double supports the vowel. Keep the
  // consonants centred so the second pass cannot blur the word onset.
  let twin=0,ratio=1;
  let t=0,length=0,wait=0,path,phone,index,phase=0,step=0,pitch=0,partials=0;
  let noise=0,noiseStep=0,seed=17,y1=0,y2=0,pole=0,source=null,from=0,speed=1;
  let level=0,colour=1,breath=0,lower=0,slide=0,previous=0,lastEnd=0;
  const radius=Math.exp(-Math.PI*1450/rate), drive=Math.sqrt(1-radius**2);
  const out={left:0,right:0,send:0,active:false};
  // A manual retrigger can interrupt a long recording. Bring the previous
  // sample to zero during the new pickup to avoid a splice click.
  const ramp=Math.round(.003*rate);
  let fade=0,oldL=0,oldR=0;
  function interrupt() {
    oldL=out.left;oldR=out.right;
    fade=oldL || oldR ? ramp : 0;
  }
  function clear(smooth=false) {
    if(smooth) interrupt(); else fade=0;
    length=0;t=0;source=null;previous=0;
    out.left=out.right=out.send=0;out.active=false;
  }
  const studio=studioPlayer(rate);
  // The harmonies stage: two more players for the line a third above and a
  // third below, made the first time a clip is asked for them.
  const above=studioPlayer(rate), below=studioPlayer(rate);
  let pitches=null, stacked=false, parts=null;
  let recorded=false,throwGain=0;
  // The vocals stage: polished clips, then a peak compressor, a presence
  // lift, and on hook lines two delayed, slowly drifting copies to the sides.
  const marks=polish?recordingMarks():null;
  if(polish) for(const id in bank.recordings) bank.recordings[id].polished??=polishVoice(bank.recordings[id].left,marks[id]?.[1]);
  const live=new Float64Array(12), copies=new Float32Array(4096);
  let doubled=false, thin=false, head=0;
  const lift=(()=>{
    // Peaking filter: +3 dB around 3.4 kHz.
    const A=10**(3/40), w=2*Math.PI*3400/rate, a=Math.sin(w)/(2*.9), c=Math.cos(w), norm=1/(1+a/A);
    return [(1+a*A)*norm,-2*c*norm,(1-a*A)*norm,-2*c*norm,(1-a/A)*norm];
  })();
  const up=1-Math.exp(-1/(rate*.0012)), down=1-Math.exp(-1/(rate*.09));
  const thinLow=1-Math.exp(-2*Math.PI*520/rate), thinTop=1-Math.exp(-2*Math.PI*3400/rate);
  function produce() {
    let x=out.left;
    if(thin) {
      // A stutter is cut to a telephone band so it reads as an edit.
      live[8]+=thinLow*(x-live[8]);
      live[9]+=thinTop*(x-live[8]-live[9]);
      x=1.5*live[9];
    }
    // Peak compressor: 3:1 above -15 dBFS, 3 dB of make-up.
    const peak=Math.abs(x);
    live[0]+=(peak>live[0]?up:down)*(peak-live[0]);
    if((head&7)===0) live[1]=live[0]>.178?1.41*(.178/live[0])**.667:1.41;
    live[2]+=.01*(live[1]-live[2]);
    x*=live[2];
    const y=lift[0]*x+lift[1]*live[3]+lift[2]*live[4]-lift[3]*live[5]-lift[4]*live[6];
    live[4]=live[3]; live[3]=x; live[6]=live[5]; live[5]=y;
    copies[head&4095]=y;
    let left=y, right=y;
    if(doubled) {
      // 17 and 26 ms behind, each drifting by under half a millisecond.
      live[7]+=1/rate;
      const a=head-rate*(.017+.0004*Math.sin(2*Math.PI*.31*live[7])), b=head-rate*(.026+.0004*Math.sin(2*Math.PI*.43*live[7]+1));
      const i=Math.floor(a), j=Math.floor(b);
      left+=.33*(copies[i&4095]+(a-i)*(copies[(i+1)&4095]-copies[i&4095]));
      right+=.33*(copies[j&4095]+(b-j)*(copies[(j+1)&4095]-copies[j&4095]));
    }
    head++;
    out.left=left; out.right=right;
  }
  // The chops stage: up to four slices of a clip at once, each read from a
  // syllable's start at its own speed, beside whatever the singer is doing.
  const cuts=Array.from({length:4},()=>({data:null,pos:0,speed:1,t:0,length:0,level:0,l:1,r:1,send:0}));
  let cutting=false, turn=0;
  function chop() {
    let l=0, r=0, send=0;
    cutting=false;
    for(const c of cuts) {
      if(!c.data) continue;
      const t=c.t++;
      cutting=true;
      if(t<0) continue;
      const i=Math.floor(c.pos);
      if(t>=c.length || i+1>=c.data.length) { c.data=null; continue; }
      const edge=Math.min(1,t/(rate*.003),(c.length-t-1)/(rate*.02));
      const x=(c.data[i]+(c.pos-i)*(c.data[i+1]-c.data[i]))*c.level*edge*edge*(3-2*edge);
      c.pos+=c.speed;
      l+=x*c.l; r+=x*c.r;
      if(c.send>send) send=c.send;
    }
    out.left+=l; out.right+=r;
    if(!out.active) out.send=send;
  }
  function hit(word,gain,key,gate,lag,send,frames,s,take) {
    if(take?.chop) {
      const clip=bank.recordings[take.id];
      if(!clip) return;
      const c=cuts[turn++&3], pan=turn%2?-.3:.3;
      c.data=clip.polished||clip.left;
      c.pos=take.chop[0]*441;
      c.speed=44100/rate*2**((take.shift+take.chop[1])/12);
      c.t=-Math.round(rate*lag);
      c.length=Math.max(1,Math.round(gate*frames));
      c.level=gain; c.send=send;
      c.l=Math.sqrt(1-pan); c.r=Math.sqrt(1+pan);
      cutting=true;
      return;
    }
    interrupt();
    doubled=thin=stacked=false;
    wait=Math.round(rate*lag);
    length=Math.max(1,Math.round(gate*frames));
    t=-wait;level=gain;out.send=send;
    recorded=!!take;
    if(recorded) {
      const clip=bank.recordings[take.id];
      if(!clip) {clear();return;}
      studio.start(polish?clip.polished:clip.left,take.shift,take.bpm,s.bpm);
      throwGain=send;
      doubled=polish && !!take.double; thin=polish && !!take.thin;
      const sung=take.harmony && (pitches??=recordingPitch())[take.id];
      stacked=!!sung;
      if(stacked) {
        const root=((s.tonic+(['Major','Mixolydian'].includes(s.scale)?9:0)-take.shift)%12+12)%12;
        parts=(clip.harmony??={})[root]??=[2,-2].map(steps=>voiceHarmonist(clip.polished||clip.left,sung,root,steps));
        for(const part of parts) part.advance(8192);
        above.start(parts[0].out,take.shift,take.bpm,s.bpm);
        below.start(parts[1].out,take.shift,take.bpm,s.bpm);
      }
      return;
    }
    source=key?null:bank.take;
    if(!key) {
      if(!source) {clear();return;}
      from=word==='Chop'?source.cut:0;
      speed=2**((s.takePitch||0)/12);
      length=Math.min(length,Math.floor((source.left.length-from-1)/speed));
      return;
    }
    const item=words[word];
    if(!item) {clear();return;}
    path=item.path;
    const consonant=Math.min(rate*.001,length*.55/(item.fixed||1));
    const voiced=length-consonant*item.fixed;
    let end=0;
    for(let i=0;i<path.length;i++) {
      const [params,weight]=path[i];
      stops[i]=end+=weight?weight*voiced:params[6]*consonant;
    }
    index=0;phone=path[0][0];twin=367;
    colour=s.timbre==='Low' ? .895:s.timbre==='Air'?1.115:1;
    breath=s.timbre==='Air' ? .075:.034;
    lower=s.timbre==='Low' ? .16:.065;
    pitch=440*2**((key-69)/12);
    slide=previous && lastEnd<rate*.105 ? Math.max(-.124,Math.min(.124,previous/pitch-1)) : -.092;
    previous=pitch;lastEnd=0;
    phase=noise=y1=y2=0;
    amp.fill(0);seed=12389;
    partials=Math.min(48,Math.floor(Math.min(6400,rate*.43)/pitch));
  }
  function bell(x) {return 1/(1+x*x);}
  function frame() {
    const at=t+tick;
    while(index<path.length-1 && at>=stops[index]) index++;
    phone=path[index][0];
    const next=path[Math.min(index+1,path.length-1)][0];
    const start=index?stops[index-1]:0;
    const duration=stops[index]-start;
    const glide=phone===phones.w || phone===phones.r || phone===phones.y;
    const blend=Math.min(duration*.85,rate*(glide ? .065 : phone[6] ? .029 : next[6] ? .047 : .139));
    const x=Math.min(1,Math.max(0,1-(stops[index]-at)/blend)), u=x*x*(3-2*x);
    const a=(phone[0]+u*(next[0]-phone[0]))*colour;
    const b=(phone[1]+u*(next[1]-phone[1]))*colour;
    const c=(phone[2]+u*(next[2]-phone[2]))*colour;
    const second=phone[3]+u*(next[3]-phone[3]), third=phone[4]+u*(next[4]-phone[4]);
    const voice=phone[5]+u*(next[5]-phone[5]), sec=at/rate;
    const vibrato=.011*Math.sin(tau*5.35*sec)*Math.min(1,sec*3.1);
    const f=pitch*(1+slide*Math.exp(-sec*38)+vibrato-.037*(at/length)**7);
    step=2048*f/rate;
    ratio=.993+.0032*Math.sin(sec*27+.8);
    let power=0;
    for(let i=0;i<partials;i++) {
      const hz=f*(i+1);
      const weight=bell((hz-a)/85)+second*bell((hz-b)/112)+third*bell((hz-c)/133)+
        .115*bell((hz-3520*colour)/210)+.056*bell((hz-4620*colour)/285)+.23/(i+1)**1.6;
      slope[i]=weight;
      power+=weight*weight;
    }
    const norm=voice*.402*(1-.125*at/length)/Math.sqrt(power);
    for(let i=0;i<partials;i++) slope[i]=(slope[i]*norm-amp[i])/tick;
    // A stop needs a complete closure before the burst. Crossfading the
    // frication in early makes a word-final T sound like an S.
    const age=at-start-Math.min(duration*.37,rate*(index ? .021 : .005));
    const pressure=stopsAir.has(phone)?(age<0?0:2.25*Math.exp(-age/(rate*.010))):1.18;
    const approach=stopsAir.has(next)?0:(next[7]||0);
    const hiss=pressure*(phone[7]||0)*(1-u)+approach*u+breath*voice;
    const center=(phone[8]||b)*(1-u)+(next[8]||b)*u;
    pole=2*radius*Math.cos(tau*Math.min(rate*.43,center)/rate);
    noiseStep=(hiss-noise)/tick;
  }
  function read(data,pos) {
    const i=pos|0;
    return data[i]+(pos-i)*(data[i+1]-data[i]);
  }
  function run() {
    sing();
    if(cutting) chop();
  }
  function sing() {
    if(t<0 || t>=length) {
      t++;lastEnd++;
      const amount=fade ? fade--/ramp : 0;
      out.active=false;out.left=amount*oldL;out.right=amount*oldR;
      return;
    }
    out.active=true;
    const edge=Math.min(1,t/(rate*.004),(length-t-1)/(rate*.012));
    const envelope=level*edge*edge*(3-2*edge);
    if(recorded) {
      // Dry centre for intelligibility. Throw the end of the line into
      // the tempo delay instead of echoing every word over the next one.
      const tail=Math.min(1,(length-t)/Math.min(rate*.92,length*.8));
      out.send=throwGain*(1-.80*tail*tail*(3-2*tail));
      out.left=out.right=studio.run()*envelope;
      if(polish) produce();
      if(stacked) {
        // The parts are written eight times faster than they are read.
        if((t&63)===0) for(const part of parts) part.advance(Math.ceil(512*44100/rate));
        // 9 dB under the line, the upper part to the left and the lower to the right.
        const a=above.run()*envelope*.35, b=below.run()*envelope*.35;
        out.left+=.9*a+.3*b; out.right+=.3*a+.9*b;
      }
    } else if(source) {
      const position=from+t*speed;
      out.left=read(source.left,position)*envelope;
      out.right=source.right?read(source.right,position)*envelope:out.left;
    } else {
      if(t%tick===0) frame();
      let sum=0,layer=0;
      for(let i=0;i<partials;i++) {
        const pos=phase*(i+1)+offsets[i], j=pos|0,k=j&2047;
        sum+=(amp[i]+=slope[i])*(sine[k]+(pos-j)*(sine[k+1]-sine[k]));
        const alt=twin*(i+1)+offsets[i], n=alt|0, m=n&2047;
        layer+=amp[i]*(sine[m]+(alt-n)*(sine[m+1]-sine[m]));
      }
      twin+=step*ratio;
      if(twin>=2048) twin-=2048;
      phase+=step;
      if(phase>=4096) phase-=4096;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const raw=seed/2147483648-1;
      const filtered=drive*raw+pole*y1-radius*radius*y2;
      const band=(filtered-y2)*.88;
      y2=y1;y1=filtered;
      sum+=(noise+=noiseStep)*band+lower*amp[0]*sine[(phase*.5)|0];
      const body=sum/(1+.25*sum*sum);
      out.left=envelope*(body+.36*layer);
      out.right=envelope*(body+.09*layer);
    }
    t++;
  }
  return {hit,run,clear,out};
}
