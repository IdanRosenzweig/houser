'use strict';

// Time in this file is musical. hit receives a fractional sixteenth-note gate,
// followed by an onset offset in seconds, an accent and an optional slide.
function makeScore(initial, hit, apply, beat, preview=null) {
  const scales = {
    Minor:[0,2,3,5,7,8,10], Major:[0,2,4,5,7,9,11], Dorian:[0,2,3,5,7,9,10],
    Mixolydian:[0,2,4,5,7,9,10], Phrygian:[0,1,3,5,7,8,10]
  };
  const progressions = {
    Soul: [[0,0,3,3,5,5,3,6],[0,0,5,3],[0,0,3,6],[0,2,3,3],[0,0,5,5,2,2,6,3]],
    Journey:[[0,4,5,3],[3,4,2,5],[5,3,0,4],[0,2,3,1],[3,2,1,0]],
    Vamp:[[0,0,0,0],[0,0,0,6],[0,0,0,0,0,0,0,3]],
    Parallel:[[0,0,3,1],[0,2,0,6],[0,3,0,3],[0,0,6,6],[0,0,0,3]],
    Pedal:[[0,0,6,0],[0,0,2,3],[0,0,3,3],[0,6,3,0]]
  };
  // The second element of each pair is the answer, not a fresh random walk.
  const bass = {
    Bounce:[[[2,5,7,10,14],[2,5,7,10,13,15]],[[2,6,9,11,14],[2,6,9,14]],
      [[0,3,6,10,13],[0,3,6,9,11,14]],[[2,5,10,14],[2,5,7,10,14]]],
    Flowing:[[[2,9,14],[2,7,10]],[[0,6,11],[0,7,10,14]],[[2,7,12],[2,9,14]]],
    Driving:[[[2,6,9,11,14],[2,5,7,10,14]],[[2,6,10,14],[2,6,10,13,15]],
      [[1,3,6,10,14],[1,3,6,9,11,14]]],
    Shuffle:[[[1,3,6,10,13],[1,3,6,9,11,15]],[[2,5,7,11,14],[2,5,7,10,13,15]],
      [[0,3,7,10,13],[0,3,6,9,14]]],
    Roll:[[[1,2,3,6,9,10,11,14],[1,2,3,6,7,10,13,14]],[[2,3,6,7,10,11,14],[2,3,5,6,9,10,14,15]],
      [[1,3,5,6,10,13,15],[1,3,6,7,9,10,14]]],
    Tresillo:[[[0,3,6,10,13],[0,3,6,10,13]],[[2,5,8,11,14],[2,5,8,11,14]],[[0,3,6,8,11,14],[0,3,6,8,11]]],
    Sequence:[[[0,2,3,5,6,7,9,10,12,14,15],[0,2,3,5,6,7,9,10,12,14,15]],
      [[0,1,3,5,6,8,10,11,13,14],[0,1,3,5,6,8,10,11,13,14]],
      [[0,2,3,4,6,7,10,12,13,15],[0,2,3,4,6,7,10,12,13,15]]],
    // On the kick, with a higher answer or two between the beats.
    Locked:[[[0,4,7,10,12],[0,4,7,10,12,15]],[[0,3,4,8,11,14],[0,3,4,8,11,13]],
      [[0,4,6,8,11,14],[0,4,6,8,10,14]],[[0,3,8,11,12],[0,3,8,10,12,14]]]
  };
  const riffs = {
    Lyrical:[[0,6,10,18,23],[2,7,12,16,22],[0,3,9,15,22,26],[3,6,12,19,24]],
    Syncopated:[[3,6,7,12,18,21,26],[2,5,10,14,17,23],[0,3,7,10,15,19,22],[1,4,7,11,18,21,26]],
    Chants:[[2,5,7,10,18,21,23,26],[3,6,10,15,19,22,26],[2,6,9,10,18,22,25,29]],
    Echoes:[[3,6,10,21,23],[2,5,11,19,22],[5,7,10,18,26],[1,6,14,19,22]]
  };
  const contours=[[4,6,7,4,2,1,2,0],[7,6,4,2,4,6,4,2],[2,4,1,2,0,2,4,0],
    [4,4,6,7,6,4,2,0],[7,9,7,4,6,4,2,4],[2,1,0,4,2,1,0,-1]];
  const chords = {
    Deep:[[2,7,11],[1,6,10,15],[0,6,11],[3,7,10,14]],
    Piano:[[0,3,6,10,13],[0,3,6,9,11,14],[2,5,8,11,14],[0,3,7,10,14]],
    Afro:[[0,10],[0,6,11],[2,10]], Garage:[[2,5,10,15],[1,6,11],[3,7,10,13]],
    Tech:[[3,10],[6,15],[1,11],[7,10,14]], Acid:[[2,11],[6,14],[3,10]],
    Coast:[[0,7,10],[2,6,11,14],[0,6,10,13]]
  };
  const palettes={Coastal:['Wood','Flute','Glass','Tines'], Club:['Brass','Organ','Saw','Pluck'],
    Mixed:['Wood','Glass','Brass','Tines','Organ','Flute','Saw','Pluck']};
  // The first two phrases introduce a groove and its hook. Later cycles
  // can trade an early peak for a longer conversation before the break.
  const sections={
    Drift:[
      ['Groove','Hook','Dub','Break','Drop','Response','Lift','Groove'],
      ['Groove','Hook','Response','Groove','Dub','Break','Drop','Lift','Dub']
    ],
    Auto:[
      ['Groove','Hook','Break','Drop','Response','Dub','Lift'],
      ['Groove','Hook','Response','Lift','Break','Drop','Dub']
    ],
    Drops:[
      ['Groove','Hook','Lift','Break','Drop','Response','Dub'],
      ['Groove','Hook','Break','Drop','Lift','Dub']
    ],
    Dub:[
      ['Groove','Hook','Dub','Break','Drop','Dub','Response','Hook'],
      ['Groove','Hook','Dub','Lift','Response','Break','Drop','Dub']
    ]
  };
  // Mix all bits before the first draw so adjacent hand-entered seeds also
  // choose different opening progressions. Articulation has its own stream:
  // adding a shaker or muting the ghost notes cannot rewrite the next hook.
  function mixSeed(value) {
    value=Math.imul(value^(value>>>16),0x7feb352d);
    value=Math.imul(value^(value>>>15),0x846ca68b);
    return (value^(value>>>16))>>>0;
  }
  const loopBars=initial.loopBars||0;
  let s=vocalKey(initial), seed=mixSeed(s.seed), beats, edited;
  // The "song" stage (writer.js): a beat of its own for every track, and
  // chords, bass, stabs and riff written many times over and chosen together.
  const W=initial.stages?.song!==false && initial.stages?.harmony!==false;
  function updateGrid() {
    const beat=playedBeat({...s,stages:{...initial.stages,song:W}});
    beats=[beat.rows,beat.answer];
    edited=beat.edited;
  }
  updateGrid();
  // Stage 1 of fable_plan.md: an opening that brings its layers in, sections
  // that hold something back until their drop, a build that rises into one of
  // three gaps, and a fill at every phrase end. Its choices are hashed from the
  // seed, never drawn from the composition stream, so the tune is the same
  // with the stage on or off.
  const D=initial.stages?.drop!==false && !loopBars;
  const choice=(salt,n)=>mixSeed(s.seed^Math.imul(salt,0x9e3779b1))%n;
  // Stage 3: swing kept as a share of the beat, stroke levels from their
  // place in the bar, fixed timing offsets in place of random ones, a
  // percussion phrase written for each track, and drum strokes that carry a
  // weight the synth turns into tone. All of it is hashed from the seed and
  // the position, so a phrase sounds the same live, held, exported or drawn.
  const G=initial.stages?.groove!==false;
  const hash=(a,b)=>mixSeed(s.seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b));
  const unit=(a,b)=>hash(a,b)/4294967296;
  // Slow wander with equal weight in each octave from 4 to 128 steps, the
  // kind of variation a player has. Returns about -1 to 1.
  function wander(t,salt) {
    let sum=0;
    for(let k=0;k<6;k++) {
      const x=t/(4<<k), i=Math.floor(x), f=x-i, e=f*f*(3-2*f);
      sum+=(unit(salt+k,i)*(1-e)+unit(salt+k,i+1)*e)*2-1;
    }
    return sum/2.45;
  }
  // One two-bar percussion phrase per groove. Thirty-two candidates are
  // scored for syncopation (a stroke followed by a rest on a stronger step)
  // and the phrase is taken from the middle of that range: enough to move,
  // not so much that the pulse is lost. The second bar moves one stroke.
  let phraseKey='', phraseRows=null;
  function percussion() {
    const key=s.seed+':'+groove+':'+s.profile+(W?':'+edited[3]+JSON.stringify(s.taste||0):'');
    if(key===phraseKey) return phraseRows;
    phraseKey=key;
    if(W && groove<3) return phraseRows=beats.map(rows=>rows[3]);
    const depth=i=>i%16===0?0:i%8===0?1:i%4===0?2:i%2===0?3:4;
    const pushed=row=>{
      let total=0;
      for(let i=0;i<16;i++) if(row[i]) {
        for(let j=1;j<16;j++) {
          const q=(i+j)%16;
          if(row[q]) break;
          if(depth(q)<depth(i)) { total+=depth(i)-depth(q); break; }
        }
      }
      return total;
    };
    const strokes=(W?beats[0]:drumPattern(s.profile))[3].filter(Boolean).length, salt=900+groove*64;
    const candidates=[];
    for(let c=0;c<32;c++) {
      const row=new Array(16).fill(0), want=Math.max(3,Math.min(7,strokes+hash(salt+c,1)%3-1));
      for(let placed=0,tries=0;placed<want && tries<80;tries++) {
        const q=hash(salt+c,10+tries)%16;
        // Leave the kick and clap their steps, and never three in a row.
        if(row[q] || q%4===0 || row[(q+15)%16] && row[(q+1)%16]) continue;
        row[q]=[1,2,2,3][hash(salt+c,200+q)%4];
        placed++;
      }
      candidates.push({row,score:pushed(row)});
    }
    candidates.sort((a,b)=>a.score-b.score);
    const first=candidates[11+hash(salt,3)%11].row, second=first.slice();
    const taken=second.map((v,i)=>v?i:-1).filter(i=>i>=0), from=taken[hash(salt,4)%taken.length];
    for(let tries=0;tries<16;tries++) {
      const to=(from+1+hash(salt,20+tries)%15)%16;
      if(second[to] || to%4===0) continue;
      second[to]=second[from]; second[from]=0;
      break;
    }
    return phraseRows=[first,second];
  }
  // Stage 6 ("harmony"): chords written by root and quality instead of scale
  // degree, with a book of progressions for each harmonic style; stabs that
  // arrive early and are louder at the top; a bass that walks into the next
  // root; and a hook that is first heard as a short cell and changed one
  // thing at a time. Every choice is hashed, so the composition stream that
  // picks grooves and patterns is read exactly as before.
  const H=initial.stages?.harmony!==false;
  // Stage 8 ("form"): the main breakdown lasts two or three phrases, each
  // style has its own routine for it, every second pass through the form
  // keeps the idea and plays a bigger drop, each phrase reports an energy
  // level, and an Auto DJ change hands the old track to the engine to play
  // out under the new one.
  const F=initial.stages?.form!==false && !loopBars;
  // Stage 9, "vocalkey": the song is in the key of its vocal, and while a
  // line is sung the chords, lead and pad leave out any note a semitone away
  // from the notes the singer holds.
  const K=initial.stages?.vocalkey!==false;
  // Stage 9, "chops": syllables cut from the session's hook line and played
  // as a rhythm in the peaks.
  const C=initial.stages?.chops!==false && !loopBars;
  // Stage 9, "harmonies": which sung lines get a third above and below.
  const A=initial.stages?.harmonies!==false;
  // The "signature" stage: a riff that belongs to the drop (writeDrop), hinted
  // at before it and carried through the breakdown and the build; a breakdown
  // that keeps its body into the build; and more forms, drawn by the seed.
  const X=initial.stages?.signature!==false && W && D && H && F;
  // The first drop comes when it did before, or one phrase later.
  // The "flow" stage: the build plays in full up to one beat of silence before
  // the drop, and a track that is mixed in brings its music up over eight bars.
  const Z=initial.stages?.flow!==false && X;
  // The "record" stage: every style is built as a track of its own kind, by a
  // plan (plans, presets.js): its order of sections, how it opens, which parts
  // leave where, and what the singer does. An arrangement picked by hand in
  // Settings brings the shared forms back.
  const R=initial.stages?.record!==false && Z && K && initial.stages?.vocals!==false;
  // The "second" stage: when a song drops again, the drop has grown: the same
  // riff with a line of its own over it, and what else the plan lists (grow).
  const Q=initial.stages?.second!==false && R;
  // The "connect" stage: a progression is voiced as the circle it is, so that
  // its last chord leads back to its first, and a new groove sets out from the
  // last chord that played. A chord shape that slides (Parallel) stays as it is.
  // The bass and the tunes choose among a chord's notes by their order. They read
  // it as it was first voiced (plain), so the voicing moves nothing but the chords.
  const J=initial.stages?.connect!==false && H;
  const chordBefore=last=>J && last && s.harmony!=='Parallel'?last.bars[7%last.bars.length].notes:undefined;
  // The "journey" stage: the singer comes closer in the breakdowns and grows
  // wider with every drop (vocalJourney). before: the drops of the song so far.
  // last: with the time it has left, the track will not drop again.
  const travels=()=>{
    if(initial.stages?.journey===false || !R) return null;
    const order=sectionOrder(), starts=order.flatMap((name,i)=>name==='Drop' && order[i-1]!=='Drop'?[i]:[]);
    return {before:starts.filter(i=>i<=phrase).length+(groove>1?2:0),
      last:room<Infinity && !starts.some(i=>i>(section==='Build'||section==='Break'?phrase+1:phrase) && i*8+4<room)};
  };
  const chordOf=bar=>bar.plain||bar.notes;
  const planOf=()=>R?plans[s.base]:undefined;
  const formOf=g=>{ const {forms}=plans[s.base]; return forms[(choice(61,forms.length)+(g>>1))%forms.length]; };
  const moreForms={
    Drift:[['Groove','Hook','Response','Break','Drop','Lift','Dub','Groove'],['Groove','Hook','Lift','Break','Drop','Dub','Response','Lift'],
      ['Groove','Hook','Dub','Break','Drop','Dub','Hook','Lift'],['Groove','Hook','Dub','Lift','Break','Drop','Response','Dub']],
    Auto:[['Groove','Hook','Break','Drop','Lift','Dub','Response'],['Groove','Hook','Break','Drop','Dub','Hook','Lift'],
      ['Groove','Hook','Dub','Break','Drop','Lift','Response'],['Groove','Hook','Response','Break','Drop','Dub','Lift']],
    Drops:[['Groove','Hook','Response','Break','Drop','Lift','Dub'],['Groove','Hook','Dub','Break','Drop','Response','Lift'],
      ['Groove','Hook','Break','Drop','Lift','Response','Dub'],['Groove','Hook','Dub','Lift','Break','Drop','Response']],
    Dub:[['Groove','Hook','Response','Break','Drop','Dub','Lift','Hook'],['Groove','Hook','Lift','Break','Drop','Dub','Response','Dub'],
      ['Groove','Dub','Hook','Break','Drop','Response','Dub','Hook'],['Groove','Hook','Dub','Response','Break','Drop','Dub','Lift']]
  };
  let ticks=0, sungSpans=preview?.start.sung||[];
  // Would this note rub against what is being sung right now?
  const rubs=note=>K && sungSpans.some(span=>ticks>=span.from && ticks<span.to && span.avoid[note%12]);
  if(K) {
    const send=hit;
    hit=(name,bus,level,pan=0,note=0,...rest)=>{
      if(bus>=5 && bus<=7 && note && rubs(note)) return;
      send(name,bus,level,pan,note,...rest);
    };
  }
  // arriving: this track is coming in under the one before it, whose tempo it
  // starts from. For its first phrase only its drums play, without the kick.
  // come: how far its bass, chords and lead are in after that, 0 to 1. The
  // engine brings the voice in, behind its compressor.
  let arriving=preview?.start.arriving||null, hush=false, come=1;
  if(F) {
    const send=hit;
    hit=(name,bus,level,...rest)=>{
      if(hush && (bus===0 || bus>=4)) return;
      if(come<1 && bus>=4) {
        const [from,by]={4:[.55,.5],5:[.3,1],6:[.2,1],7:[.45,.6]}[bus]||[1,1];
        level*=from+(1-from)*Math.min(1,come/by);
      }
      send(name,bus,level,...rest);
    };
  }
  // Stage 7: how the studio vocal is used around the build and the drop.
  const V=initial.stages?.vocals!==false;
  const qualities={
    m7:[0,3,7,10], m9:[0,3,7,10,14], m11:[0,3,7,10,14,17], madd9:[0,3,7,14],
    maj7:[0,4,7,11], maj9:[0,4,7,11,14], six:[0,4,7,9,14], add9:[0,4,7,14],
    dom:[0,4,7,10], dom9:[0,4,7,10,14], sus:[0,5,7,10,14]
  };
  // Each chord is [semitones above the tonic, quality]. The first list is for
  // minor keys (Minor, Dorian, Phrygian), the second for major ones.
  const books={
    Soul:[[
      [[0,'m9'],[0,'m9'],[5,'m9'],[5,'m9'],[8,'maj9'],[8,'maj9'],[5,'m9'],[7,'sus']],
      [[0,'m9'],[0,'m9'],[8,'maj9'],[5,'m9']],
      [[0,'m11'],[3,'maj9'],[8,'maj9'],[7,'sus']],
      [[0,'m9'],[10,'dom9'],[8,'maj9'],[7,'dom']],
      [[5,'m9'],[10,'dom9'],[3,'maj9'],[8,'maj9']]
    ],[
      [[0,'maj9'],[0,'maj9'],[5,'maj9'],[5,'maj9']],
      [[0,'maj9'],[9,'m9'],[2,'m9'],[7,'sus']],
      [[5,'maj9'],[4,'m7'],[2,'m9'],[7,'dom9']],
      [[0,'six'],[4,'dom'],[9,'m9'],[5,'maj9']],
      [[2,'m9'],[7,'sus'],[0,'maj9'],[9,'m7']]
    ]],
    Journey:[[
      [[0,'m7'],[8,'maj7'],[3,'add9'],[10,'add9']],
      [[8,'maj7'],[10,'add9'],[0,'m7'],[0,'m7']],
      [[0,'m7'],[3,'add9'],[10,'add9'],[5,'m7']],
      [[5,'m7'],[8,'maj7'],[0,'m7'],[10,'sus']],
      [[0,'madd9'],[10,'add9'],[8,'maj7'],[7,'dom']]
    ],[
      [[0,'add9'],[7,'add9'],[9,'m7'],[5,'maj7']],
      [[5,'maj7'],[7,'add9'],[9,'m7'],[0,'add9']],
      [[9,'m7'],[5,'maj7'],[0,'add9'],[7,'sus']],
      [[0,'add9'],[4,'m7'],[5,'maj7'],[7,'sus']],
      [[5,'maj7'],[0,'add9'],[7,'add9'],[10,'add9']]
    ]],
    Vamp:[[
      [[0,'m9'],[0,'m9'],[0,'m9'],[0,'m9']],
      [[0,'m11'],[0,'m11'],[0,'m11'],[10,'sus']],
      [[0,'m9'],[0,'m9'],[0,'m9'],[1,'maj7']],
      [[0,'m7'],[0,'m7'],[0,'m7'],[0,'m7'],[0,'m7'],[0,'m7'],[0,'m7'],[5,'m9']]
    ],[
      [[0,'maj9'],[0,'maj9'],[0,'maj9'],[0,'maj9']],
      [[0,'six'],[0,'six'],[0,'six'],[10,'add9']],
      [[0,'dom9'],[0,'dom9'],[0,'dom9'],[5,'six']]
    ]],
    // One shape moved in parallel, the stab of a sampled chord.
    Parallel:[[
      [[0,'m9'],[0,'m9'],[5,'m9'],[3,'m9']],
      [[0,'m7'],[2,'m7'],[0,'m7'],[10,'m7']],
      [[0,'m9'],[5,'m9'],[0,'m9'],[5,'m9']],
      [[0,'m7'],[0,'m7'],[10,'m7'],[10,'m7']],
      [[0,'m9'],[0,'m9'],[0,'m9'],[3,'m9']]
    ],[
      [[0,'maj7'],[0,'maj7'],[5,'maj7'],[3,'maj7']],
      [[0,'dom9'],[2,'dom9'],[0,'dom9'],[10,'dom9']],
      [[0,'maj7'],[5,'maj7'],[0,'maj7'],[5,'maj7']],
      [[0,'maj7'],[0,'maj7'],[0,'maj7'],[3,'maj7']]
    ]],
    // Chords change over a bass that stays on the tonic.
    Pedal:[[
      [[0,'m9'],[0,'m9'],[10,'add9'],[0,'m9']],
      [[0,'m7'],[0,'m7'],[3,'add9'],[5,'m7']],
      [[0,'m9'],[0,'m9'],[5,'m7'],[5,'m7']],
      [[0,'m7'],[10,'add9'],[5,'m7'],[0,'m7']],
      [[0,'m11'],[8,'maj7'],[10,'add9'],[0,'m11']]
    ],[
      [[0,'add9'],[0,'add9'],[5,'six'],[0,'add9']],
      [[0,'maj9'],[10,'add9'],[5,'maj7'],[0,'maj9']],
      [[0,'six'],[7,'sus'],[5,'maj7'],[0,'six']]
    ]]
  };
  // Which four notes of a chord the hands take. Inversion and octave are then
  // chosen for the smallest movement from the last chord.
  const voicings={
    rootless:q=>q.length>4?[q[1],q[2],q[3],q[4]]:[q[1],q[2],q[3],q[0]+12],
    shell:q=>q.length>4?[q[0],q[1],q[3],q[4]]:q.slice(0,4),
    quartal:q=>q[1]===3?[5,10,15,19]:q[1]===5?[0,5,10,14]:[4,9,14,19]
  };
  const hands={Deep:['rootless','quartal','rootless'],Piano:['shell','rootless'],Afro:['shell','quartal'],
    Garage:['rootless','shell'],Tech:['shell','quartal'],Acid:['shell'],Coast:['rootless','shell']};
  function harmonise(result,last,state) {
    const major=['Major','Mixolydian'].includes(s.scale);
    const book=(books[s.harmony]||books.Soul)[major?1:0];
    let chosen=mixSeed(state^0x51ed27)%book.length;
    if(last?.book===chosen && book.length>1) chosen=(chosen+1)%book.length;
    const kind=hands[s.profile]||hands.Deep, voicing=voicings[kind[mixSeed(state^0x7a3)%kind.length]];
    result.book=chosen;
    result.bars=voiceBars(book[chosen],voicing,chordBefore(last));
    return result;
  }
  // The mode keeps its own colour: Dorian's major IV, Phrygian's flat II in
  // place of a dominant, Mixolydian's flat VII.
  function colour([semis,name]) {
    if(s.scale==='Dorian' && semis===5 && name[0]==='m') name='dom9';
    if(s.scale==='Phrygian' && semis===7) { semis=1; name='maj7'; }
    if(s.scale==='Mixolydian') {
      if(!semis && name.startsWith('maj')) name='dom9';
      else if(semis===7) { semis=10; name='add9'; }
    }
    return [semis,name];
  }
  function voiceBars(list,voicing,before) {
    const circle=J && s.harmony!=='Parallel', options=[];
    let prev, shape;
    const bars=list.map(chord=>{
      const [semis,name]=colour(chord);
      const root=s.tonic+semis, tones=voicing(qualities[name]);
      let notes;
      if(s.harmony==='Parallel' && shape) {
        notes=shape.map(n=>n+semis-shape.semis);
        while(notes[3]>78) notes=notes.map(n=>n-12);
        while(notes[0]<50) notes=notes.map(n=>n+12);
      } else {
        const pcs=[...new Set(tones.map(t=>(root+t)%12))].sort((a,b)=>a-b);
        const ways=[];
        let cost=Infinity;
        for(let i=0;i<pcs.length;i++) for(const oct of [48,60]) {
          const c=pcs.map((_,k)=>oct+pcs[(i+k)%pcs.length]+(i+k>=pcs.length?12:0));
          if(c[0]<50 || c[c.length-1]>77) continue;
          let score=Math.abs(c[0]-55)*0.65+Math.abs(c[c.length-1]-67)*0.45;
          if(c[1]-c[0]<3) score+=3;
          ways.push([c,score]);
          if(prev) score+=travel(c,prev);
          if(score<cost) { notes=c; cost=score; }
        }
        options.push(ways);
      }
      if(!shape) { shape=notes.slice(); shape.semis=semis; }
      prev=notes;
      // The nearest scale degree, for the parts that still think in degrees.
      let degree=0;
      for(let d=1;d<7;d++) if(Math.abs(scales[s.scale][d]-semis)<Math.abs(scales[s.scale][degree]-semis)) degree=d;
      return {degree,notes,root:rootMidi(s.harmony==='Pedal'?s.tonic:root),semis,quality:name};
    });
    if(circle) voiceCircle(options,before).forEach((notes,i)=>{ bars[i].plain=bars[i].notes;bars[i].notes=notes; });
    return bars;
  }
  function travel(a,b) {
    let sum=0;
    for(let k=0;k<a.length;k++) sum+=Math.abs(a[k]-b[k]);
    return sum;
  }
  // The voicings, one [notes, cost] of each bar's options, that travel least
  // all the way round. before: the chord they set out from.
  function voiceCircle(options,before) {
    let best, low=Infinity;
    for(const [first,start] of options[0]) {
      let paths=[{cost:start+(before?travel(first,before):0),notes:[first]}];
      for(const ways of options.slice(1)) paths=ways.map(([notes,own])=>{
        let from, least=Infinity;
        for(const path of paths) { const cost=path.cost+travel(notes,path.notes.at(-1)); if(cost<least) { least=cost;from=path; } }
        return {cost:least+own,notes:[...from.notes,notes]};
      });
      for(const path of paths) { const cost=path.cost+travel(first,path.notes.at(-1)); if(cost<low) { low=cost;best=path.notes; } }
    }
    return best;
  }
  // The next pitch of the scale above (steps > 0) or below a note.
  function scaleStep(midi,steps) {
    const inScale=n=>scales[s.scale].includes(((n-s.tonic)%12+12)%12);
    for(let left=Math.abs(steps);left>0;left--) {
      do midi+=Math.sign(steps); while(!inScale(midi));
    }
    return midi;
  }
  // The hook as one two-bar unit of a phrase hears it. Before the drop only
  // its opening cell is played. Units 2 and 4 of a phrase change one thing,
  // and unit 4 a second thing: the last note moves, a note shifts a
  // sixteenth, a note is left out, or the last note leaps.
  let hookKey='', hookPlan=null;
  function hook(unitIndex,whole) {
    const key=groove+':'+unitIndex+':'+whole+':'+idea.rhythm.join()+':'+idea.motif.join();
    if(key===hookKey) return hookPlan;
    hookKey=key;
    const rhythm=idea.rhythm.slice();
    const degree=idea.written ? idea.motif.slice() : rhythm.map((_,h)=>s.melody==='Chants' && h%4<2 ? idea.motif[0] : idea.motif[h%idea.motif.length]);
    if(!whole) { rhythm.length=Math.min(rhythm.length,3+hash(810+groove,0)%2); degree.length=rhythm.length; }
    const change=(kind,salt)=>{
      const n=rhythm.length;
      if(kind===0) degree[n-1]+=hash(salt,1)%2?1:-1;
      else if(kind===1) {
        const j=1+hash(salt,2)%Math.max(1,n-2), to=rhythm[j]+(hash(salt,3)%2?1:-1);
        if(j<n && to>rhythm[j-1] && to<(rhythm[j+1]??32)) rhythm[j]=to; else degree[n-1]+=1;
      } else if(kind===2) {
        if(n>3) { const j=1+hash(salt,4)%(n-2); rhythm.splice(j,1); degree.splice(j,1); } else degree[n-1]-=1;
      } else degree[n-1]+=hash(salt,5)%2?2:-2;
    };
    const first=hash(820+groove,1)%4;
    if(unitIndex===1 || unitIndex===3) change(first,830+groove);
    if(unitIndex===3) change((first+1+hash(821+groove,2)%3)%4,840+groove);
    return hookPlan={rhythm,degree};
  }
  let touch=seed^0x1827ac1;
  function human() {
    touch=(Math.imul(touch,1664525)+1013904223)>>>0;
    return touch/4294967296;
  }
  function variation() { return 0.91+human()*0.14; }
  let revision=0, groove=1, step=0, phrase=0, section=loopBars?'Hook':'Groove', restore=false;
  let hold=false, move=false, pending=null, fill=false, jump=null, memory=[];
  const previous=[];
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function pick(items,last) {
    const i=Math.floor(random()*items.length);
    return items[i]===last ? items[(i+1)%items.length] : items[i];
  }
  function pitch(degree) {
    return s.tonic+scales[s.scale][(degree%7+7)%7]+12*Math.floor(degree/7);
  }
  function rootMidi(pc) { return 29 + ((pc-29)%12+12)%12; }

  // Choose a compact inversion that keeps common tones near their last voices.
  function voiced(degree,prev,colour) {
    const root=pitch(degree);
    const parallel=s.harmony==='Parallel';
    const shape=parallel ? [root,root+3,root+7,root+10] :
      (colour && pitch(degree+8)-root===14 ? [2,4,6,8] : [0,2,4,6]).map(i=>pitch(degree+i));
    const notes=shape.map(pc=>pc%12).sort((a,b)=>a-b);
    let best, cost=Infinity;
    for(let i=0;i<4;i++) {
      for(const oct of [48,60]) {
        const c=notes.map((_,k)=>oct+notes[(i+k)%4]+(i+k>=4?12:0));
        if(c[0]<51 || c[3]>76) continue;
        let score=Math.abs(c[0]-55)*0.65 + Math.abs(c[3]-67)*0.45;
        if(prev) for(let k=0;k<4;k++) score+=Math.abs(c[k]-prev[k]);
        if(c[1]-c[0]<3) score+=3;
        if(score<cost) { best=c; cost=score; }
      }
    }
    return best;
  }
  function compose(last) {
    const prog=pick(progressions[s.harmony],last?.prog);
    const keepBass=last && random()<0.48;
    const line=keepBass?last.line:pick(bass[s.bassPattern],last?.line);
    const rhythm=last && !keepBass?last.rhythm:pick(riffs[s.melody],last?.rhythm);
    const motif=memory.length===3 && groove%4===0 ? memory[0] : pick(contours,last?.motif);
    memory.push(motif);
    if(memory.length>3) memory.shift();
    const stab=pick(chords[s.profile],last?.stab);
    const lead=pick(palettes[s.instrument] || [s.instrument],last?.lead);
    const colour=random()<0.8;
    let lastNotes;
    const bars=prog.map((degree,index)=>{
      const notes=voiced(degree,lastNotes,colour && (index%2===0 || degree===prog[index-1]));
      lastNotes=notes;
      return {degree,notes,root:rootMidi(pitch(s.harmony==='Pedal'?0:degree))};
    });
    const sequence=bassNotes(line,random);
    const result={prog,line,rhythm,motif,stab,lead,bars,sequence,turn:pick([2,4,6,7]),percussion:random()};
    if(!H) return result;
    harmonise(result,last,seed);
    return W?write(result,last,keepBass):result;
  }
  // Where a note of the lead sounds over a chord. An exposed one, or one that
  // rubs against the chord, moves to the nearest chord note.
  function settle(key,bar,exposed) {
    const pc=key%12, root=(H?s.tonic+bar.semis:pitch(bar.degree))%12;
    const rubs=pc=>bar.notes.some(n=>[1,11].includes((pc-n%12+12)%12));
    if(!exposed && !rubs(pc)) return key;
    let dist=99, best=key;
    // The root is no place to go when the chord holds the seventh just below it.
    for(const n of W && rubs(root)?chordOf(bar):[...chordOf(bar),root]) {
      const cand=n+12*Math.round((key-n)/12);
      if(Math.abs(key-cand)<dist) { dist=Math.abs(key-cand); best=cand; }
    }
    return best;
  }
  // Votes since this track began (taste.js). Each new groove is written with
  // them. The beat and the groove that plays keep the taste they came with.
  let voted;
  function write(result,last,keepBass) {
    const major=['Major','Mixolydian'].includes(s.scale), kind=hands[s.profile]||hands.Deep;
    const voicing=voicings[kind[mixSeed(seed^0x7a3)%kind.length]];
    const kit={state:seed,groove,last,line:keepBass?last.line:null,
      loop:!!planOf()?.loop,book:(books[s.harmony]||books.Soul)[major?1:0],tones:chord=>{
        const [semis,name]=colour(chord), root=s.tonic+semis;
        return [...new Set([root%12,...voicing(qualities[name]).map(t=>(root+t)%12)])];
      },bars:list=>{ const bars=voiceBars(list,voicing,chordBefore(last)); return planOf()?.loop?bars.map((_,i)=>bars[i%2]):bars; },
      land:(d,bar,exposed)=>{ const raw=pitch(d)+60; return {raw,key:settle(raw,bar,exposed || s.harmony==='Parallel')}; },
      degree:midi=>{
        let best=0;
        for(let d=-14;d<28;d++) if(Math.abs(pitch(d)+60-midi)<Math.abs(pitch(best)+60-midi)) best=d;
        return best;
      },
      bass:bass[s.bassPattern],stabs:chords[s.profile],riffs:riffs[s.melody],contours};
    const song=writeSong(voted===undefined?s:{...s,taste:voted},kit), sign=X?{sign:writeDrop(s,{...kit,parts:song})}:null;
    if(Q && sign) sign.sign.over=writeOver({...kit,parts:song},sign.sign.bars);
    let state=mixSeed(seed^0x3c6ef);
    const draw=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
    return {...result,...song,...sign,sequence:keepBass?last.sequence:bassNotes(song.line,draw)};
  }
  function bassNotes(line,draw) {
    const choose=values=>values[Math.floor(draw()*values.length)];
    const sequence=line.map((pattern,b)=>pattern.map((pos,i)=>{
      const seq=s.bassPattern==='Sequence', locked=s.bassPattern==='Locked', strong=i===0 || pos%4===(locked?0:2);
      // Identical first and second acid bars are varied through the filter.
      if(seq) return {interval:i===0?0:choose([0,0,0,12,12,7,10,19,-5]),accent:draw()<0.32,
        slide:pattern[i+1]===pos+1 && draw()<0.57};
      if(locked) return {interval:pos%4 && (i===pattern.length-1 || draw()<.4)?choose([12,12,7]):0,accent:strong,slide:false};
      const lift=i>0 && (pos===7 || (b && i===pattern.length-1) || draw()<0.14);
      let interval=lift ? choose([12,12,7,-5]) : 0;
      // Give a two-bar answer a definite contour. The organ's octave pop
      // falls back on the next hit. A rolling sub takes a shorter excursion.
      if(s.bassPattern==='Shuffle' && b && i<3) interval=i===1?12:0;
      if(s.bassPattern==='Roll' && pos===10 && !b && !interval) interval=12;
      if(s.bassPattern==='Bounce' && i===pattern.length-1 && !b && !interval) interval=7;
      return {interval,accent:strong,slide:false};
    }));
    if(s.bassPattern==='Sequence') sequence[1]=sequence[0];
    return sequence;
  }

  // Variations are offsets from the unedited composition. They neither
  // consume future composition draws nor accumulate when a user goes back.
  function counts() {
    return {bass:bass[s.bassPattern].length,chords:chords[s.profile].length,lead:contours.length};
  }
  function remix(base) {
    const v=s.variants||{};
    const rotate=(pool,current,n)=>pool[(pool.indexOf(current)+n)%pool.length];
    const result={...base};
    if(v.bass) {
      result.line=rotate(bass[s.bassPattern],base.line,v.bass);
      let state=mixSeed(s.seed^Math.imul(v.bass,0x53a31));
      result.sequence=bassNotes(result.line,()=>{
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        return state/4294967296;
      });
    }
    if(v.chords) result.stab=rotate(chords[s.profile],base.stab,v.chords);
    if(v.lead) {
      result.rhythm=rotate(riffs[s.melody],base.rhythm,v.lead);
      result.motif=rotate(contours,base.motif,v.lead);
      if(base.written) result.written=false;
    }
    return result;
  }
  let base=preview?null:compose();
  // An exported live loop uses the actual groove, including manual variations
  // and the current lead. The full performance always starts at the seed.
  let idea=preview?.start.idea || (loopBars && initial.loopIdea) || remix(base);
  const loopTouch=touch;
  // Keep the phrase downbeat and sparse edits, never a queue of future hits
  // on the audio thread. The UI replays that snapshot with this same score.
  // Snapshots are immutable so a later edit cannot rewrite an earlier beat.
  let chart=null, chartId=0, edit=null, editIndex=0, configDirty=false;
  let vocalCue=!!preview?.start.vocalCue;
  // The score is the control panel's music. It does not decide when to change
  // track or what comes next: whoever operates the panel does, a person or a
  // mode (modes.js), and both use control() and nothing else.
  // ahead: a change of track announced some bars in advance, or null. The
  // four-bar mix into it is replayed from a chart, so a preview needs no
  // operator. operator: the mode seated at the panel, called on each bar line.
  let ahead=null, operator=null, onBar=false, transition=preview?.start.transition;
  // opened: the set's staged opening is over, or this track was mixed in
  // under the one before it and its bass lands on bar 1. early: the track is
  // too short for a late drop, so its break has been brought forward.
  let opened=!!preview?.start.opened, early=!!preview?.start.early, room=preview?.start.room??Infinity;
  const orders=new Map();
  const freshVoice=()=>({turn:-1,clock:-1,wait:0,since:99});
  let vocalState=preview?{...preview.start.vocalState}:freshVoice();
  if(preview) {
    ({touch,section,hold,move,fill}=preview.start);
    phrase=preview.phrase;groove=preview.groove;
  }
  function capture(local) {
    if(!local) {
      // The note display replays this record, so it carries the stage with it.
      const config=D||G||H||V||F||K||C||A?{...s,stages:initial.stages}:{...s};
      const start={config,idea,touch,section,hold,move,fill,vocalCue,transition,vocalState:{...vocalState}};
      if(D) { start.opened=opened || step>=128; start.early=early; start.room=room; }
      if(arriving) start.arriving=arriving;
      if(K) start.sung=sungSpans.map(span=>({avoid:span.avoid,from:span.from-ticks,to:span.to-ticks}));
      chart={id:++chartId,phrase,groove,config,start,edits:[]};
    } else if(edit) {
      // At most one change per sixteenth. Slider drags record only the last
      // value used to make notes. No audio buffers or effect automation.
      const config={...s};
      const point={step:local,hold,move,fill,...edit};
      chart={...chart,id:++chartId,config,edits:[...chart.edits,point]};
    }
    edit=null;
    configDirty=false;
  }
  function replay(local) {
    const point=preview.edits[editIndex];
    if(point?.step!==local) return;
    editIndex++;
    if(point.vocalCue) vocalCue=true;
    if('transition' in point) transition=point.transition;
    ({hold,move,fill}=point);
    if(point.idea) {
      idea=point.idea;
      s=point.config;
      updateGrid();
      replan();
    } else if(point.live) {
      s={...s,...point.live};
      if('grid' in point.live) updateGrid();
      replan();
    }
  }
  function remember() {
    previous.push({idea:base,config:{...s,mix:{...s.mix}}});
    if(previous.length>32) previous.shift();
  }
  function begin(old,develop=false) {
    groove++;
    // With the form stage an even pass develops the idea it already has.
    // Drops that come often make short passes, so there the idea lasts four.
    const passes=['Often','Constant'].includes(every())?4:2;
    if(!(F && develop && groove%passes!==1)) base=compose(old);
    idea=remix(base);
    phrase=1;
    step=0;
    section=D && F && develop && sectionOrder()[1] || 'Hook';
    move=fill=false;
    jump=null;
  }
  function change() {
    // mix: bring the new track in as a DJ would, from its first bar and under
    // the one that is playing. trackBars: how long it will run, when known,
    // so its drop can be placed to fit. echo: report the config that landed.
    const {config,id,restart,stored,mix,trackBars,echo}=pending;
    pending=null;
    // The form stage hands the engine the track that is ending, as a record
    // it can keep playing from this bar: held in its section, or in its
    // groove if it was in a breakdown.
    const leaving=F && mix ? {phrase,groove,step:step%128,edits:[],start:{config:{...s,stages:initial.stages},idea,touch,
      section:section==='Break'||section==='Build'?'Groove':section,hold:true,move:false,fill:false,vocalCue:false,
      transition:null,vocalState:{...vocalState},opened:true,early,room}} : null;
    const fresh=restart || ['profile','scale','tonic','seed','harmony','bassPattern','melody']
      .some(key=>s[key]!==config[key]);
    if(fresh && !stored) remember();
    if(!stored && (restart || s.seed!==config.seed)) voted=undefined;
    if(s.seed!==config.seed || stored) {
      seed=mixSeed(config.seed);
      touch=seed^0x1827ac1;
    }
    if(!fresh && s.instrument!==config.instrument) {
      const sounds=palettes[config.instrument] || [config.instrument];
      base={...base,lead:sounds.includes(base.lead)?base.lead:sounds[0]};
    }
    operator?.changed(config,fresh || config.bpm!==s.bpm);
    s=config;
    updateGrid();
    revision=id;
    apply(s,fresh,fresh?leaving:null);
    if(fresh) {
      arriving=leaving?{bpm:leaving.start.config.bpm,name:leaving.start.config.base}:null;
      vocalState=freshVoice();
      memory=[];
      if(mix) {
        groove=1;phrase=step=0;section='Groove';
        move=fill=vocalCue=false;jump=null;
        base=compose();idea=remix(base);
        restore=!!echo;
        opened=true;
        protect(trackBars??Infinity);
      } else if(stored) {
        base=stored;
        idea=remix(base);
        restore=true;
        groove++;
        phrase=1;
        step=0;
        section='Hook';
      } else begin();
    } else {
      idea=remix(base);
      edit={idea,config:{...s}};
      replan();
    }
  }
  // The drop controls. They belong to the "drop" stage, and the ones that
  // change the form also need the "form" stage.
  // The form and the drops know which parts of the mixer are turned off: a
  // style without chords has no use for a drop made of them.
  const has=(part,least=1)=>!F || (s.mix?.[part]??83)>=least;
  const power=()=>(s.dropPower??70)/100;
  const every=()=>D && F && s.dropEvery || 'Normal';
  const dropLength=()=>!D || !F ? 8 : +s.dropBars || (s.energy<46?8:16);
  // The kind of drop a groove gets. Left on Auto each style has three it
  // suits, and takes them in turn.
  function dropStyle(g=groove) {
    if(s.dropStyle && s.dropStyle!=='Auto') return s.dropStyle;
    // A calm style is made of its chords and pads, so its drop brings those.
    const kinds=s.energy<46?!F?['Rolling','Anthem','Classic']:has('pad',70)?['Anthem','Slam']:['Rolling','Anthem','Slam']:
      {Deep:['Slam','Rolling','Bassline'],Piano:['Anthem','Slam','Stutter'],Afro:['Drums','Slam','Anthem'],
        Coast:['Anthem','Slam','Drums'],Garage:['Stutter','Slam','Bassline'],Tech:['Bassline','Slam',Z?'Rolling':'Fake-out'],
        Acid:['Slam','Rolling','Half-time']}[s.profile]||['Slam','Anthem','Bassline'];
    if(F) {
      const fits=kinds.filter(kind=>(kind!=='Anthem' && kind!=='Stutter' || has('chords',40)) && (kind!=='Drums' || has('perc',40)));
      return fits.length?fits[(g-1+choice(41,fits.length))%fits.length]:'Bassline';
    }
    return kinds[(g-1+choice(41,kinds.length))%kinds.length];
  }
  function recordOrder(g) {
    const often=every(), mixed=!!arriving && g===1;
    const {again}=plans[s.base];
    let order=often==='Constant' && g>1?['Groove','Break','Drop']:
      often==='Constant' || often==='Often'?['Groove','Break','Drop','Dub']:
      g%2===0?again:formOf(g).order;
    // Mixed in, its parts arrive over a phrase of groove before anything else.
    if(mixed && order[1]==='Break') order=['Groove','Hook',...order.slice(1)];
    // The lengths set by hand go for every breakdown and every drop.
    const long={Break:+s.dropBuild/8||0,Drop:s.dropBars && +s.dropBars?Math.max(1,+s.dropBars/8):0};
    order=order.flatMap((name,i)=>!long[name]?[name]:order[i-1]===name?[]:Array(long[name]).fill(name));
    const rest=()=>{ const out=order.filter(name=>name!=='Break' && name!=='Drop'); return out.length>2?out:[out[0],'Hook','Dub','Response']; };
    if(often==='None' || often==='Rare' && g%2===0) return rest();
    if(g===1 && room<Infinity) {
      // A track that will be left early: a shorter way to its drop, or none.
      const at=()=>order.indexOf('Drop');
      while(at()*8+16>room && order[at()-2]==='Break') order=order.filter((_,i)=>i!==at()-1);
      // The drop may be the last phrase if that leaves the way to it whole.
      while(at()>(mixed?3:2) && (at()*8+8>room || at()>3 && at()*8+16>room)) order=order.filter((_,i)=>i!==at()-2);
      // With no room for a drop the hook is what the track is for.
      if(at()*8+8>room) { const out=rest(); return out[1]==='Hook'?out:[out[0],'Hook',...out.slice(1)]; }
      // A second drop needs time to play, or its breakdown stays out too.
      const next=order.indexOf('Break',at()), land=order.indexOf('Drop',next);
      if(next>0 && (land<0 || land*8+12>room)) order=[...order.slice(0,next),'Hook','Dub','Response','Hook','Lift'];
    }
    if(room<Infinity) {
      // Nor does any later breakdown start that has no time left for its drop.
      let from=0;
      for(let k=1;k<g;k++) from+=(sectionOrder(k).length-1)*8; // Only the first pass plays its opening.
      const late=order.findIndex((name,i)=>name==='Break' && order[i-1]!=='Break' && from+i*8<room && from+order.indexOf('Drop',i)*8+8>room);
      if(late>0) order=[...order.slice(0,late),'Hook','Dub','Response','Hook','Lift'];
    }
    return order;
  }
  function sectionOrder(g=groove) {
    if(planOf() && s.arrangement===presets[s.base].arrangement) {
      const key=['record',s.base,s.seed,g,!!arriving,room,s.dropEvery,s.dropBars,s.dropBuild].join();
      if(orders.size>16) orders.clear();
      if(!orders.has(key)) orders.set(key,recordOrder(g));
      return orders.get(key);
    }
    const auto=s.energy>=72?'Drops':s.energy<46?'Drift':'Auto';
    const name=s.arrangement==='Auto'?auto:s.arrangement, forms=X?[sections[name][0],...moreForms[name]]:sections[name];
    const form=forms[(g-1+(X?choice(61,forms.length):0))%forms.length];
    const brief=early && g===1;
    // A track that will be left early brings its drop forward: after the
    // hook, or with half a minute, where there is no room for one, not at
    // all. Without the form stage the last four bars are mixed over, so a
    // track of about a minute drops straight after its opening groove.
    const hurried=(order=form)=>{
      const rest=order.filter(name=>name!=='Break' && name!=='Drop');
      return room<24?rest:room<40 && !F?[rest[0],'Break','Drop',...rest.slice(1)]:[rest[0],rest[1],'Break','Drop',...rest.slice(2)];
    };
    if(!F) return brief?hurried():form;
    const key=[s.seed,g,early,room,s.energy,s.arrangement,s.profile,s.dropEvery,s.dropBars,s.dropBuild].join();
    if(orders.has(key)) return orders.get(key);
    if(orders.size>16) orders.clear();
    // The second pass goes almost straight to its breakdown and bigger drop.
    const often=every();
    let order=often==='Constant' && g>1 ? [form[0],'Break','Drop'] :
      often==='Constant' || often==='Often' ? [form[0],form[1],'Break','Drop'] :
      g%2===0 ? [form[0],'Hook','Break','Drop','Lift','Dub'] : brief ? hurried() : form;
    if(often==='None' || often==='Rare' && g%2===0) order=order.filter(name=>name!=='Break' && name!=='Drop');
    else if(g===1 && room<40) order=hurried(order);
    // The main breakdown is 16 bars, or 24 in a slow style that has played
    // three phrases first. The second pass keeps its short one, and so do
    // drops that come often. A build-up length set by hand goes for all.
    const at=order.indexOf('Break');
    let extra=D && +s.dropBuild ? +s.dropBuild/8-1 : g%2===0 || brief || ['Often','Constant'].includes(often) ? 0 :
      at>=3 && (s.energy<46 || ['Deep','Coast'].includes(s.profile)) ? 2 : 1;
    if(brief) while(extra && (at+1+extra)*8+16>room) extra--;
    if(at>=0 && extra) order=[...order.slice(0,at),...Array(extra).fill('Break'),...order.slice(at)];
    // A long drop is several phrases of it, as many as the track has room for.
    const land=order.indexOf('Drop');
    let more=Math.max(1,dropLength()/8)-1;
    if(g===1) while(more && (land+1+more)*8+8>room) more--;
    if(land>=0 && more) order=[...order.slice(0,land),...Array(more).fill('Drop'),...order.slice(land)];
    orders.set(key,order);
    return order;
  }
  // Where a section named by a cue or a build is in the form: the next one
  // from here, else the first. A form without drops has no place for them,
  // and stays where it is.
  function place(name) {
    const order=sectionOrder();
    let i=order.indexOf(name,phrase);
    if(i<0) i=order.indexOf(name);
    while(i>0 && order[i-1]===name) i--;
    return i<0?phrase:i;
  }
  // The form changed under the phrase that is playing. Find it again.
  function replan() {
    if(!D || !F) return;
    const order=sectionOrder(), name=section==='Build'?'Break':section;
    if(order[phrase]===name) return;
    const spots=order.map((x,i)=>x===name?i:-1).filter(i=>i>=0);
    phrase=spots.length?spots.reduce((best,i)=>Math.abs(i-phrase)<Math.abs(best-phrase)?i:best):
      Math.max(0,Math.min(phrase,order.length-1));
  }
  // Bars until the next drop lands and the groove it belongs to, or null
  // when none is planned.
  function dropAhead(b) {
    if(section==='Break' || section==='Build') {
      let i=phrase;
      while(longBreakAt(i)) i++;
      return {bars:(i-phrase+1)*8-b,groove};
    }
    if(hold) return null;
    let bars=-b;
    for(let g=groove,i=phrase;g<groove+3;g++,i=1) {
      const order=sectionOrder(g);
      let from=i;
      if(g===groove && !move) while(order[from]==='Drop') from++;
      if(move && g===groove) { bars+=8; continue; }
      const at=order.indexOf('Drop',from);
      if(at>=0) return {bars:bars+(at-i)*8,groove:g};
      bars+=(order.length-i)*8;
    }
    return null;
  }
  // True while a breakdown phrase is followed by another one.
  const longBreakAt=i=>F && sectionOrder()[i]==='Break' && sectionOrder()[i+1]==='Break';
  const longBreak=()=>section==='Break' && longBreakAt(phrase);
  // A track's last four bars are mixed over when the next one is announced.
  // A drop in the last phrase would be cut in half, so when the track is
  // known to be that short (trackBars) the break follows
  // the hook directly and the drop gets all eight bars plus a phrase after it.
  // Decided once as the track starts so the form cannot change under it.
  function protect(bars) {
    early=false;
    room=bars;
    early=D && sectionOrder().indexOf('Drop')*8+16>bars;
  }
  // Read the next section without drawing a new musical idea. Live cues can
  // override this forecast. The build falls halfway through the break.
  function nextSection() {
    if(jump) return jump;
    if(!hold && transition?.end===8 && section!=='Break') return 'Groove';
    if(section==='Break') return longBreak()?'Break':'Build';
    if(move) return 'Hook';
    if(section==='Build') return 'Drop';
    if(section==='Drop' && sectionOrder()[phrase+1]==='Drop') return 'Drop';
    if(hold) return section==='Drop'?'Hook':null;
    return sectionOrder()[phrase+1]||(D && F && sectionOrder(groove+1)[1])||'Hook';
  }
  function advance() {
    if(move) { remember(); begin(base); return; }
    if(longBreak()) { phrase++; return; }
    if(section==='Break'||section==='Build') {
      section='Drop';
      phrase=place('Drop');
      return;
    }
    if(section==='Drop' && sectionOrder()[phrase+1]==='Drop') { phrase++; return; }
    if(hold) {
      if(section==='Drop') section='Hook';
      return;
    }
    const order=sectionOrder();
    if(++phrase>=order.length) { remember(); begin(base,true); return; }
    section=order[phrase];
  }
  // -- The drops -----------------------------------------------------------
  // What each kind of drop plays in place of the groove's own parts. All of
  // it is written over the bar's chord, so it fits the song that is playing.
  const halfKick=Array.from('3000000000200000',Number), hitKick=Array.from('3002002030020020',Number);
  const halfClap=Array.from('0000000030000000',Number);
  // The heads that bring the whole band in at once.
  const fullHeads=['Slam','Anthem','Fake-out'];
  // Two-bar riffs for the Bassline drop: step, chord tone, length.
  const dropRiffs=[
    [[[0,'r',2.6],[3,'r',.9],[6,'o',.9],[7,'r',1.6],[11,'b',1.4],[14,'t',1.4]],
     [[0,'r',2.6],[3,'r',.9],[6,'o',.9],[8,'r',1.8],[11,'f',1.2],[13,'s',.9],[14,'o',1.4]]],
    [[[0,'r',1.4],[2,'r',.8],[3,'o',.8],[6,'r',1.6],[10,'s',1.2],[12,'r',1.6]],
     [[0,'r',1.4],[2,'r',.8],[3,'o',.8],[6,'r',1.6],[9,'t',.9],[10,'f',1.4],[14,'b',1.6]]],
    [[[0,'r',4.6],[6,'r',.8],[7,'r',.8],[10,'o',1.6],[14,'r',1.4]],
     [[0,'r',4.6],[6,'r',.8],[7,'r',.8],[10,'f',1.6],[12,'t',.9],[14,'b',1.6]]],
    [[[0,'r',.9],[3,'r',.9],[4,'r',.9],[7,'o',.9],[10,'r',1.4],[13,'r',.8],[14,'s',1.2]],
     [[0,'r',.9],[3,'r',.9],[4,'r',.9],[7,'o',.9],[10,'t',1.4],[12,'r',.9],[14,'f',1.4]]]
  ];
  // A bass note of the drop, {} for a rest, or null to leave the groove's
  // own line playing. An acid line is the riff already and keeps its notes.
  function dropBass(shape,head,bar,odd,p,b) {
    const tones=bar.notes.map(n=>((n-bar.root)%12+12)%12);
    const third=tones.includes(4)?4:tones.includes(3)?3:7, seventh=tones.includes(11)?11:tones.includes(10)?10:7;
    const note=(way,gate,level,accent=0)=>{
      let midi=bar.root+{r:0,o:12,f:7,t:third,s:seventh,b:seventh-12}[way];
      if(midi<28) midi+=12;
      return {midi,gate,level,accent};
    };
    const acid=s.bassPattern==='Sequence';
    if(head==='Fake-out' && !b) return p?{}:note('r',3.2,1.05);
    if(head==='Half-time') return p===0?note('r',8.6,1.08,.1):p===10?note(odd?'f':'r',5,1,.1):{};
    if(head==='Drums') return p?{}:note('r',b?2.8:6,1);
    if(head==='Stutter' && odd) return hitKick[p]?note(p===14?'o':'r',1.1,1.02,.12):{};
    if(shape==='Bassline' && !acid) {
      const found=(X && idea.sign?idea.sign.bass:dropRiffs[choice(43+groove,dropRiffs.length)])[odd].find(([q])=>q===p);
      return found?note(found[1],found[2],found[1]==='o'?.94:1.08,.14):{};
    }
    if(shape==='Rolling' && !acid) return head && !b && !p?note('r',.9,1.08,.1):p%4?note(p===15 && odd?'o':p===7 && odd?'f':'r',.86,p%4===2?1:.82,p%4===2?.1:0):{};
    return null;
  }
  // The chord strokes of a drop as {step: length}, or null for the groove's
  // own stabs.
  function dropChords(shape,head,b,split,odd) {
    if(shape==='Anthem') return b%4===3?{0:5.6,6:3.6,10:1.8,12:1.8,14:1.8}:{0:5.6,6:5.6,12:3.8};
    const first=head==='Slam' && !b || head==='Fake-out' && b===1;
    if(first) return {...Object.fromEntries(idea.stab.filter(q=>q>4).map(q=>[q,2])),0:3.8};
    if(head==='Fake-out' && !b) return {0:2.6};
    if(head==='Bassline') return odd?{10:.9,13:.9}:!b?{0:1.4}:{};
    if(head==='Rolling') return b%2===0?{0:1.6}:{};
    if(head==='Half-time') return {0:8.4,10:5};
    if(head==='Drums') return b?{}:{0:3};
    if(head==='Stutter') {
      const cells=[[0,1,2,4,6,7,8,10,11,12,14],[0,2,3,4,6,8,9,10,12,13,14],[0,1,3,4,6,7,9,10,12,13,14,15]];
      return odd?{0:1.6,3:1.2,6:1.2,8:1.6,11:1.2,14:1.2}:
        Object.fromEntries(cells[choice(47+groove,3)].map(q=>[q,.72]));
    }
    return null;
  }
  // What the panel shows: the drop that is playing, or the next one.
  function dropReport(b,drop,run,shape) {
    if(drop) return {style:shape,bar:run*8+b+1,bars:dropLength()};
    const next=dropAhead(b);
    return next && {style:dropStyle(next.groove),in:next.bars};
  }
  // Whether the hook itself opens this groove's drop. Then the build ends on
  // a short line in the gap. Otherwise the hook lands with its last word on
  // the downbeat.
  function gappedLanding() {
    return s.delivery==='Hook' && groove%2===0 && ['Anthem','Slam','Half-time'].includes(dropStyle());
  }
  // singing: the sixteenths of this bar a written line takes up. stabAnswer:
  // chord strokes in the rhythm of the hook, for a bar the singer leaves free.
  let vocalEvents=[], singing={from:0,to:0}, stabAnswer=null;
  function playStep() {
    // Restart the articulation stream as well as the notes for a loop.
    if(loopBars && step===loopBars*16) { step=0; touch=loopTouch; vocalState=freshVoice(); }
    if(pending && step%16===0) change();
    // The seated mode acts on the bar line, after a change cued for this bar
    // has landed. A change it makes now lands on this same bar.
    if(operator && step%16===0) { onBar=true; operator.bar(); onBar=false; }
    if(step && step%128===0) advance();
    if(jump && step%16===0) {
      // The Build cue is the last phrase of a breakdown: four bars of it and
      // four of build.
      section=jump==='Build'?'Break':jump;
      phrase=place(section);
      if(jump==='Build') while(longBreak()) phrase++;
      step=0;
      jump=null;
    }
    const local=step%128, b=local>>4, p=local%16, odd=b%2, grid=beats[odd];
    if(!preview && !p) {
      if(vocalCue) (edit??={}).vocalCue=true;
      // Store the plan relative to this eight-bar phrase. A manual skip,
      // hold or cancellation updates only the as-yet-unplayed bars.
      const end=!F && ahead && !hold && ahead.bars+b<=11 ? ahead.bars+b : 0;
      if((transition?.end||0)!==end || end && (transition?.name!==ahead.name || transition.mode!==ahead.mode)) {
        transition=end?{end,name:ahead.name,mode:ahead.mode,kit:ahead.kit,bpm:ahead.bpm,
          pattern:drumPattern(ahead.profile)}:null;
        (edit??={}).transition=transition;
      }
    }
    if(preview) replay(local);
    else if(!local || edit) capture(local);
    const mixBars=transition?transition.end-b:0;
    const mixing=mixBars>0 && mixBars<=4;
    const bar=idea.bars[b%idea.bars.length];
    const long=longBreak();
    const mixin=!!arriving && groove===1 && !phrase && step<128;
    hush=mixin;
    const entry=Z && !!arriving && groove===1 && phrase===1 && !['Break','Build','Drop'].includes(section);
    come=entry?local/128:1;
    if(section==='Break' && b>=4 && !long) section='Build';
    // A four-bar drop hands over to the groove halfway through its phrase.
    if(section==='Drop' && b>=4 && dropLength()===4) section='Hook';
    const build=section==='Build', quiet=section==='Break'||build;
    const peak=section==='Drop'||section==='Lift';
    const dub=section==='Dub', answer=section==='Response';
    const E=Math.min(1,s.energy/100+(peak?0.12:0));
    const intensity=E+(b-3.5)*0.018;
    // The swing setting is in milliseconds at the style's own tempo. With the
    // groove stage it keeps that share of the beat at any tempo.
    const swing=p%2?s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1):0;
    const clock=groove*4096+phrase*128+local;
    const full=section!=='Groove' || b>=4;
    const afro=s.profile==='Afro', acid=s.profile==='Acid', tech=s.profile==='Tech';
    const end=!loopBars && b===7 && (!hold || build);
    // arrived: this groove has reached its drop. opening: the first phrase of
    // a set that did not come out of a transition. gapAt: the step of the last
    // build bar where everything stops (beat 4, or beat 3 for a longer gap).
    const arrived=D && sectionOrder().indexOf('Drop')>=0 && phrase>=sectionOrder().indexOf('Drop') || D && section==='Drop';
    // The second pass's drop and lift: the same idea with more on top.
    // `run` counts the phrases of this drop before this one.
    const drop=section==='Drop';
    let run=0;
    if(D && drop) for(const order=sectionOrder();order[phrase]==='Drop' && order[phrase-run-1]==='Drop';) run++;
    // again: not the first drop of the song, so it brings more than that did.
    let drops=0;
    if(Q && peak) sectionOrder().forEach((name,i,order)=>{ if(i<=phrase && name==='Drop' && order[i-1]!=='Drop') drops++; });
    const again=Q && peak && (drops>1 || groove%2===0), grown=again && planOf()?.grow || [];
    const bigger=F && peak && (groove%2===0 || run>0 && power()>=.3 || again);
    // The shape of the drop. Its head, the first four bars (two of a four-bar
    // drop), is where the kinds differ most. Then everything is in. A drop of
    // 32 bars lands a second time halfway.
    const shape=D && drop?dropStyle():'', wave=run%2;
    const split=dropLength()===4?2:4;
    const head=shape && !wave && b<split?shape:'';
    const cut=head==='Fake-out' && !b;
    // What carries a long breakdown: the riff on the keys, the hand drums,
    // the bass line under a closed filter, or pads and the hook's cell.
    // A style without a pad needs something else under the singer: its keys
    // keep their rhythm, or the hand drums go on, or the bass line carries
    // all of it and opens its filter through the build.
    const usual=!long && !(section==='Break' && planOf()?.keep==='routine' && !loopBars)?'':{Piano:'keys',Garage:'keys',Afro:'drums',Coast:'drums',Tech:'bass',Acid:'bass'}[s.profile]||'pads';
    const routine=!F || !quiet || has('pad',15)?usual:has('chords',40)?'keys':s.profile!=='Afro'?'bass':build?usual:'drums';
    // The harmony stage's own "has the drop happened": true in a loop and in
    // a form that has no drop.
    const landed=!!loopBars || !!planOf()?.loop || sectionOrder().indexOf('Drop')<0 || phrase>=sectionOrder().indexOf('Drop');
    const starting=D && groove===1 && !phrase && section==='Groove' && !opened && step<128;
    const plan=loopBars?undefined:planOf(), opening=starting && !plan;
    // steady: the loop does not change from one round to the next. swept:
    // the track opens under the opening filter. turn: the bar that takes parts
    // away before the next phrase brings them back.
    const steady=!!plan?.loop, form=plan && starting?formOf(1):null, swept=!!form && !form.cold;
    const turn=!!plan && end && !quiet && !starting && !dub && !mixin;
    const gone=!plan || quiet || mixin?null:form?form.open:plan.out[drop && run%2?'Drop2':section];
    const away=(gone?gone[Math.floor(b*gone.length/8)]:'')+(turn?p>=8?plan.turn.toLowerCase():plan.turn.replace(/[A-Z]/g,''):'');
    const off=part=>away.includes(part);
    const thin=opening && b<2;
    const gap=!D?'breath':dropStyle()==='Stutter'?'figure':dropStyle()==='Fake-out'?'breath':
      ['breath','half','figure'][power()>.8?1+choice(11+groove,2):choice(11+groove,s.energy<46?2:3)];
    // With the "flow" stage the silence before a drop is always one beat.
    const gapAt=!Z && gap==='half'?8:12;
    if(!p) {
      if(!b) {
        vocalState.turn++;
        vocalState.repeat=section===vocalState.section?vocalState.repeat+1:0;
        vocalState.section=section;
      }
      vocalState.since++;vocalState.clock++;
      const written=V && F && s.vocal==='Studio' && !loopBars;
      stabAnswer=null;
      if(written) singing={from:0,to:Math.min(16,vocalState.busy||0)};
      if(written && !vocalCue) {
        // The whole engine: one hook with replies, verses and cut-up riffs,
        // written around the sections and the kind of drop.
        if(mixing) { vocalEvents=[]; vocalState.busy=Math.max(0,(vocalState.busy||0)-16); }
        else {
          const part=vocalSong(s,{section,b,bar,bars:idea.bars,turn:vocalState.turn,repeat:vocalState.repeat,groove,run,shape,bigger,opening:opening||swept,mixin,plan,starting:!form?'':form.cold?'Cold':'Open',entry,
            long,first:sectionOrder()[phrase-1]!=='Break',chops:C,gapped:gappedLanding(),journey:travels(),
            late:s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1)},vocalState);
          vocalEvents=part.events;
          stabAnswer=part.answer;
          const line=vocalEvents.find(event=>!event[7].chop);
          const begins=part.from??line?.[0];
          if(begins!==undefined) singing={from:singing.to>0?0:begins,to:Math.min(16,part.until)};
        }
      } else vocalEvents=mixing && !vocalCue?[]:vocalPlan(s,section,b,bar,loopBars,vocalCue,vocalState,idea.bars);
      if(written && vocalCue && vocalEvents.length) {
        const [at,,,,gate]=vocalEvents.at(-1);
        vocalState.busy=Math.max(0,at+gate-16);
        singing={from:at,to:Math.min(16,at+gate)};
      }
      if(V && !written && s.vocal==='Studio' && !loopBars && !mixing && !vocalCue) {
        const session=studioSet(s), map=recordingMap();
        if(build && s.delivery!=='Sparse') {
          // The hook line is timed backwards from the drop, so that its last
          // word starts on the downbeat. The bars before it have no voice.
          const id=session.call[vocalState.turn%session.call.length], clip=map[id];
          const start=128-(recordingMarks()[id]?.[0]??0), landBar=Math.floor(start/16), at=Math.floor(start%16);
          const take={id,shift:session.shift,bpm:clip.bpm};
          if(b===landBar) vocalEvents=[[at,clip.words,.46,0,clip.steps,(start%16-at)*15/s.bpm,.3,{...take,double:true}]];
          else if(b>=4) vocalEvents=[];
        } else {
          // Hook lines are doubled where the track is full. The breakdown's
          // phrase is the feature: a little louder, with a longer throw.
          vocalEvents=vocalEvents.map(event=>{
            const [, , level, , , , send, take]=event, next=event.slice();
            if(!take) return event;
            if(section==='Break') { next[2]=level*1.1; next[6]=Math.max(send,.85); }
            else if((peak || section==='Hook') && voiceControls(s).double) next[7]={...take,double:true};
            return next;
          });
        }
      }
      // The harmonies stage: a line sung at a peak, or into the drop, is
      // joined by a third above and a third below.
      if(A && s.vocal==='Studio' && voiceControls(s).harmony) vocalEvents=vocalEvents.map(event=>{
        const take=event[7];
        return take && !take.thin && !take.chop && (written?take.lead && (peak || build || take.duet):peak || build && event[4]>8) ? [...event.slice(0,7),{...take,harmony:true}] : event;
      });
      if(vocalEvents.length) {
        const [at,,,,gate,lag]=vocalEvents.at(-1);
        // Reserve the entire performance plus half a beat of breath. Track
        // seconds to protect a live cue even if tempo changes under its tail.
        vocalState.wait=(at+gate+2)*15/s.bpm+lag;
        vocalState.since=0;
      }
      vocalState.wait-=240/s.bpm;
      // The chops stage. In a bar the singer leaves free, syllables of the
      // hook line play a two-bar rhythm: at the peaks, and in the hook and
      // response of a style whose delivery is chops. A slice is read at the
      // line's own pitch, or a fourth, fifth or octave away.
      if(C && !written && s.vocal==='Studio' && !mixing && !vocalCue && !vocalEvents.length &&
         (peak || s.delivery==='Chops' && (section==='Hook' || answer))) {
        const session=studioSet(s), id=session.call[0], clip=recordingMap()[id], starts=recordingMarks()[id]?.[4]||[];
        const free=16+vocalState.wait*s.bpm/15;
        if(starts.length>1 && free<12) {
          const cells=[[0,3,6,10],[2,5,8,11,14],[0,3,8,11],[4,7,10,14],[0,6,8,14],[2,6,10,13]];
          const cell=cells[choice(801+groove+(odd?3:0),cells.length)], tune=[0,0,0,12,7,0,-5,0];
          const first=choice(811+groove,starts.length), late=s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1);
          vocalEvents=cell.filter(q=>q>=free).map((q,k)=>[q,'chop',.2,0,Math.min(1.8,(cell[cell.indexOf(q)+1]??16)-q-.15),q%2?late:0,.22,
            {id,shift:session.shift,bpm:clip.bpm,chop:[starts[(first+[0,1,0,2,1,0][(k+odd)%6])%starts.length],tune[choice(821+groove+k+(odd?5:0),tune.length)]]}]);
        }
      }
      vocalCue=false;
    }
    // One fill per phrase end, rotating through the style's vocabulary. Energy
    // sets how loud it is. A cued fill or a move to the next groove is a roll.
    const fills={Deep:['hats','kickout','flam','roll'],Piano:['flam','roll','hats','kickout'],
      Afro:['conga','kickout','hats','run'],Coast:['conga','kickout','run','hats'],
      Garage:['flam','hats','kickout','roll'],Tech:['roll','hats','kickout','flam'],
      Acid:['roll','kickout','hats','flam']}[s.profile];
    const kind=!D || !end || quiet ? null : fill || move ? 'roll' :
      fills[(choice(7,4)+vocalState.turn+groove)%4];
    const roll=D ? fill || kind==='roll' : fill || (end && (intensity>0.68 || move));
    // Every second phrase the fill is the long one and starts half a bar early.
    const soft=.56+.52*E, big=kind && phrase%2===1;
    if(p%4===0) {
      // Fader and FX moves change the reported mix without invalidating notes.
      if(configDirty) {
        chart={...chart,config:{...s}};
        configDirty=false;
      }
      const fraction=mixing?(17-4*mixBars+p/4)/16:0;
      // Under the track before it, the new one moves from that tempo to its own.
      const along=local/128;
      const bpm=mixing?s.bpm+(transition.bpm-s.bpm)*fraction*fraction*(3-2*fraction):
        mixin?arriving.bpm+(s.bpm-arriving.bpm)*along*along*(3-2*along):s.bpm;
      beat({revision,section,nextSection:nextSection(),loopIdea:idea,scoreState:chart,bar:b+1,beat:p/4,groove,move,hold,jump,fill,vocalCue,lead:idea.lead,
        mixing:!!ahead && mixing, dj:operator?operator.report({hold,beat:p/4,mixing}):null,
        canBack:previous.length>0, restored:restore?s:null, bpm,scale:s.scale,tonic:s.tonic,
        root:(H?s.tonic+bar.semis:pitch(bar.degree))%12, bass:bar.root%12, notes:bar.notes, degree:bar.degree, harmony:s.harmony,
        ...(D||F?{stage:{...(D?{power:power(),...(X?{full:1-Math.min(1,(s.mix?.pad??83)/80)}:null),landing:drop && !wave && !cut && b<4,drop:dropReport(b,drop,run,shape)}:null),opening:opening||swept,gap:build?gapAt:0,...(Z?{flow:true}:null),...(entry?{entry:come}:null),wide:arrived && peak,
          ...(F?{long,bigger,mixin,...(mixin?{from:arriving.name}:null),energy:mixin?.3:Math.min(1,({Groove:.35,Hook:.55,Response:.5,Dub:.42,Break:.2,Build:.2+.7*(b-4)/3,Drop:1,Lift:.9}[section]??.5)+(groove%2?0:.08))}:null)}}:null)});
      restore=false;
    }
    step++;
    ticks++;
    if(K && !p) {
      // Which notes to keep clear of each line sung in this bar: those the
      // singer barely touches that lie a semitone from one held for long.
      sungSpans=sungSpans.filter(span=>span.to>ticks);
      const marks=recordingMarks();
      for(const [at,,,,gate,,,take] of vocalEvents) if(take && !take.thin && !take.chop) {
        const notes=marks[take.id]?.[3], start=at-(take.after||0);
        if(!notes) continue;
        const sung=pc=>+notes[((pc-take.shift)%12+12)%12];
        const avoid=Array.from({length:12},(_,pc)=>sung(pc)<3 && (sung(pc+1)>=6 || sung(pc+11)>=6));
        if(avoid.some(Boolean)) sungSpans.push({from:ticks+start,to:ticks+start+Math.ceil(gate+(take.skip||0))+1,avoid});
      }
    }
    for(const [at,word,level,note,gate,lag,send,take] of vocalEvents) {
      if(p===at) hit(word,8,level,0,note,gate,lag,send,false,take);
    }
    // The incoming backbeat and hats arrive two bars before the key
    // changes. Give the old harmony time to decay over a shared drum bed.
    // Silence the last kick for a short fill, then let the new bass land.
    if(mixing && mixBars<=2) {
      const [,claps,hats,perc]=transition.pattern;
      if(p%4===0 && (mixBars>1 || p<12) && (!edited[0] || grid[0][p]))
        hit(s.kit+'Kick',0,0.68);
      if(claps[p]) hit(transition.kit+'Clap',1,.48,-.045,0,0,.009);
      if(hats[p] && (mixBars>1 || p<13))
        hit(p%4===2?'Open':'Closed',2,.114*hats[p],p%4===2 ? .34 : -.23);
      if(perc[p]) hit('Shaker',3,.083*perc[p],.31);
      if(mixBars===1) {
        if(!p) hit('Rise',3,.14,-.13);
        if(p===10 || p===13 || p===14) hit('Snare',1,.16+(p-10)*.017,.11,0,0,0,.87+.035*(p-10));
      }
      if(p===15) fill=false;
      return;
    }
    // The first build belongs to the style. On a long set in one style,
    // rotate the source of tension too, without rerolling the groove.
    // 0 = drum roll, 1 = percussion exchange, 2 = climbing chord tones.
    const turnOf=(groove-1+(afro || s.profile==='Coast'?1:s.profile==='Piano'?2:0))%3, flavour=turnOf===2 && !has('chords',15)?0:turnOf;
    const stripped=drop && b===0 && (!D || head==='Classic'), naked=stripped && !D;
    if(D && drop) {
      // The landing. Full at the first beat of a drop, smaller where its head
      // ends and where a long one enters its next phrase. A fake-out saves it.
      const P=power(), size=p ? 0 : cut ? .35 : head==='Fake-out' && b===1 ? 1 : !b ? (wave ? .45 : 1) :
        b===split && !wave && !['Slam','Anthem','Fake-out'].includes(shape) ? .6 : 0;
      if(size) {
        hit('Impact',3,(.07+.17*P)*size,.16);
        if(P>.05) {
          hit('Boom',3,(.12+.34*P)*size);
          hit('Blast',3,(.08+.26*P)*size,-.12);
        }
        hit('Sweep',3,(.12+.17*P)*size,.51,0,0,.028);
        hit('Crash',2,(.17+.13*P)*(.4+.6*size),-.32);
        if(P>=.6 && size===1) hit('Crash',2,.09+.09*P,.44,0,0,.011,.93);
      }
    } else if(drop && !local) {
      hit('Impact',3,.071+.047*E,.16);
      hit('Sweep',3,.117+.098*E,.51,0,0,.028);
    }
    if(!local && peak && !(D && drop)) hit('Crash',2,drop?0.19+0.057*E:0.185,-0.32);
    // Rise lasts exactly a bar. Start one beat early so it crests on the
    // last snare rather than occupying the breath before the downbeat.
    const longRise=flavour===2 || (flavour===1 && E>.5);
    if(build && b===(longRise?5:6) && p===gapAt) {
      hit('Rise',3,(.125+.13*E)*(longRise ? .87 : 1)*(D?.55:1),.14,0,longRise?32:16);
    }
    // A second, slower riser runs under the whole build and carries its body.
    if(D && build && b===4 && !p) hit('Riser',3,.27+.1*E,-.1,0,64);
    // The fake-out: one beat of the drop, then nothing but the voice and the
    // echoes until the next bar.
    if(cut && p>=4) { if(p===12) hit('Snare',1,.2+.1*power(),.12); if(p===15) fill=false; return; }
    if(!build && b===7 && !p && (move || peak && !hold)) hit('Rise',3,0.095,0.14);
    if(build && end && p>=gapAt) { fill=false; return; }
    const vel=[0,0.51,0.92,1.07];
    if(routine==='drums' && !edited[3]) {
      const pat=(G?percussion()[odd]:grid[3])[p];
      if(pat) {
        const conga=afro||s.profile==='Coast', high=(p+odd)%3!==0;
        hit(conga?(high?'HighConga':'LowConga'):'Rim',3,(conga?0.2:0.14)*[0,0.51,0.92,1.07][pat],high?0.36:-0.32,G?[0,0.51,0.92,1.07][pat]/.92:0,0,swing+.002,1+(high?0.015:-0.02));
      }
      if(p%2 && b>=2) hit('Shaker',2,(p%4===3?0.13:0.085),-0.46,G?.8:0,0,swing*.9+0.003);
    }
    // Some breakdowns keep the hats going, so that the track never stands still.
    if(plan?.keep==='hats' && section==='Break' && !edited[2] && routine!=='bass' && p%2===0) hit('Closed',2,(p%4===2?.2:.08)*(.8+.28*E),-.30,G?.8:0,0,swing);
    if(routine==='bass' && b>=4 && p%4===2 && !edited[2]) hit('Closed',2,0.2*(.8+.28*E),-0.30,G?.85:0,0,swing);
    // What the head of a drop changes in the beat. A row the player has drawn
    // on the drum grid is left alone.
    const half=head==='Half-time', unity=head==='Stutter' && odd;
    const kicks=edited[0] || !head ? grid[0] : half ? halfKick : unity && b%4===3 ? hitKick : grid[0];
    const claps=half && !edited[1] ? halfClap : grid[1];
    if(!quiet) {
      if(kicks[p] && !(off('k') && !edited[0]) && !(end && (roll || kind==='kickout') && p===12 && !edited[0])) {
        hit(s.kit+'Kick',0,(drop && !local?0.75:0.70)*vel[kicks[p]]);
        if(G) hit('Knock',0,(.1+.07*E)*vel[kicks[p]]*({Soft:.7,Hard:1.15}[s.kit]||1),0,1);
      }
      // Stroke weight by place in the beat, a lift in bars 4 and 8, and a
      // slow wander of a few percent. Timing offsets are fixed for the track.
      const lift=b%4===3?1.04:1;
      const place=G?[.9,.78,1,.84][p%4]*lift*(1+.03*wander(clock,40)):1;
      const late=G?[0,.0025*unit(31,0),.0015*unit(32,0),.0025*unit(33,0)][p%4]+
        (initial.hatDrift?.002+.002*wander(clock,60):0):0;
      if(claps[p] && !((thin || off('c')) && !edited[1])) {
        if(G) hit(s.kit+'Clap',1,0.555*vel[claps[p]]*lift*.97,-0.045,vel[claps[p]]/.92*lift,0,.0015+.0025*unit(30,0)+swing);
        else hit(s.kit+'Clap',1,0.555*vel[claps[p]]*variation(),-0.045,0,0,0.005+human()*0.006+swing);
        if(half && !edited[1]) hit('Snare',1,.3+.12*power(),.08,0,0,swing,.86);
        if(peak && !naked && !edited[1]) hit('Tambourine',1,0.131,0.35,0,0,0.014+swing);
      }
      // The drums alone: the track's own percussion phrase answered by itself
      // five sixteenths later, on hand drums, with wood on the accents.
      if(head==='Drums' && !edited[3]) {
        const call=percussion()[odd][p], reply=percussion()[1-odd][(p+5)%16];
        if(call) hit('LowConga',3,.3*vel[call]/.92,-.34,0,0,swing+.002,p%8===3?.94:1);
        if(reply) hit('HighConga',3,.25*vel[reply]/.92,.36,0,0,swing+.003,p%8===5?1.06:1);
        if(call===3 || p===6 || p===14) hit(tech?'Clave':'Rim',3,.17,.12,0,0,swing);
        if(p%2) hit('Tambourine',1,.07,.42,0,0,swing+.004);
        if(b===split-1 && p>=12) hit(p%2?'HighConga':'LowConga',3,.24+.03*(p-12),0,0,0,swing);
      }
      // Half speed needs a way back: a snare roll over its last two beats.
      if(half && b===split-1 && p>=8 && !edited[1]) hit('Snare',1,.16+.035*(p-8),.1,0,0,0,.9+.03*(p-8));
      if(shape==='Rolling' && !edited[2] && p%4) hit('Shaker',2,p%4===2?.17:.11,.34,0,0,swing+.002,1.06);
      const hat=(half && p%2 || off('h')) && !edited[2]?0:grid[2][p], open=p%4===2;
      if(hat && !(kind==='hats' && p>=12 && !edited[2]) &&
         !(opening && b<4 && open && !edited[2]) &&
         (edited[2] || (naked?open:hat>1 || intensity>0.31 || odd))) {
        // The open hat's decay follows the arrangement: tight in a quiet
        // groove, longer at a peak and toward the end of a phrase.
        const ride=Math.min(1,Math.max(0,.2+.55*E+(peak?.2:0)+(b===7?.15:0)-(opening?.3:0)));
        if(G) hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*place*(0.8+0.28*E),
          open?0.39:-0.30,vel[hat]/.92*place,open?.45+2.4*ride:0,swing+late,1+(odd?0.013:-0.012));
        else hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*variation()*(0.8+0.28*E),
          open?0.39:-0.30,0,0,swing+human()*0.003,1+(odd?0.013:-0.012));
      }
      if(!edited[2] && (peak || (E>0.84 && full)) && p%4===0 && (b>=2 || D && drop)) hit('Ride',2,0.14*(G?lift*.98:variation()),-0.39);
      // The bigger drop rides the off-beats too and adds a tambourine sixteenth.
      if(bigger && !edited[2] && !stripped) {
        if(p%4===2) hit('Ride',2,0.085,-0.39);
        if(p%4===3 && b>=4) hit('Tambourine',1,0.07,0.42,0,0,swing+.004);
      }
      if(!naked && !(opening && b<4) && !off('h') && !edited[2] && p%2 && (afro || (intensity>0.52 && (full || p%4===3)))) {
        if(G) hit('Shaker',2,(p%4===3?0.158:0.100)*lift*(1+.04*wander(clock,50)),-0.46,p%4===3?1:.8,0,swing*(afro?1.3:.95)+0.003);
        else hit('Shaker',2,(p%4===3?0.158:0.100)*variation(),-0.46,0,0,swing*0.82+0.004);
      }
      const pat=G && !edited[3]?percussion()[odd][p]:grid[3][p];
      if(pat && !((thin || off('p')) && !edited[3]) && (!naked || edited[3] || p>=10)) {
        const conga=afro||s.profile==='Coast';
        const high=(p+odd)%3!==0;
        const drum=conga?(high?'HighConga':'LowConga') : acid?'Cowbell':(tech&&high?'Clave':'Rim');
        if(G) hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*[1,.84,.95,.88][p%4]*lift,high?0.36:-0.32,
          vel[pat]/.92,0,swing*(afro?1.3:1.05)+.001+.002*unit(34,p%4),1+(high?0.015:-0.02));
        else hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*variation(),high?0.36:-0.32,
          0,0,swing+human()*0.008,1+(high?0.015:-0.02));
      }
      if(!edited[3] && !thin && !off('p') && odd && (afro || b%4===3) && (p===5||p===(idea.percussion>0.5?11:15))) {
        hit(afro?'Clave':'LowConga',3,afro?0.125:0.144,-0.36,0,0,swing+0.005);
      }
      // A quieter cross-rhythm in the second half of an Afro phrase. Three
      // taps span two kick beats with exact 8/3-step spacing.
      if(afro && !off('p') && !edited[3] && b>=4 && E>0.48 && (p===2 || p===5 || p===10 || p===13)) {
        const offset=(p%8===2 ? 2/3 : 1/3)*15/s.bpm;
        hit('Shaker',3,(p%8===2?0.104:0.079)*variation(),0.43,0,0,offset,0.91);
      }
      if(!edited[1] && s.profile==='Garage' && odd && p===11 && !roll && !dub && !thin) {
        hit('Snare',1,0.118*variation(),0.21,0,0,swing*0.9,1.09);
      }
      // A small turn halfway through the phrase, then the phrase-end fill.
      if(D && b===3 && !afro && !thin && !off('p') && !edited[3] && (p===13 || p===15)) {
        hit(tech?'Clave':'Rim',3,(p===15?.115:.08)*soft*variation(),.27,0,0,swing+.004);
      }
      // The hand drums answer themselves five sixteenths later.
      if(grown.includes('drums') && !head && !edited[3] && !off('p')) {
        const reply=percussion()[1-odd][(p+5)%16];
        if(reply) hit(p%8>=4?'LowConga':'HighConga',3,.17*vel[reply]/.92,p%8>=4?-.4:.42,0,0,swing+.003,p%8===5?1.06:1);
        if(p%4===2) hit('Tambourine',1,.085,.42,0,0,swing+.004);
      }
      if(kind==='hats' && !edited[2] && p>=12) {
        hit('Closed',2,(.15+.045*(p-12))*soft,-.30,0,0,swing);
        if(p>=14) hit('Closed',2,(.115+.04*(p-12))*soft,-.17,0,0,swing+7.5/s.bpm);
      }
      if(kind==='hats' && big && !edited[2] && p>=8 && p<12 && p%2) {
        hit('Closed',2,(.085+.012*(p-8))*soft,-.17,0,0,swing+7.5/s.bpm);
      }
      if(kind==='kickout' && !edited[3] && (p===13 || p===15 || big && (p===9 || p===11))) {
        hit(afro||s.profile==='Coast'?'HighConga':tech?'Clave':'Rim',3,(p===15?.19:p===13?.13:.09)*soft,.3,0,0,swing+.004);
      }
      if(kind==='flam' && !edited[1] && (p>=14 || big && (p===10 || p===13))) {
        hit('Snare',1,(p===15?.17:p===14?.105:.075)*soft,.13,0,0,swing*.6,1.02);
        if(p===15) hit('Snare',1,.2*soft,.16,0,0,7.5/s.bpm,1.08);
      }
      if((kind==='conga' || kind==='run') && !edited[3] && p>=(kind==='run'?10:12)-(big?2:0)) {
        const high=kind==='run'?p%2===0:p===13 || p===14;
        hit(high?'HighConga':'LowConga',3,(.15+.022*(p-10))*soft,high?.34:-.3,0,0,swing+.006,1+(high?.015:-.02));
      }
    }
    if(build) {
      // Move from a backbeat through eighths into a pitched roll. The
      // laid-back kit keeps the strokes soft and leaves alternate gaps.
      const push=(local-64)/59;
      const stride=b===4?8:b===5?4:b===6 || E<.46 || flavour===1?2:1;
      const pickup=b===5 && p===(idea.percussion<0.5?10:14);
      // The closing figure replaces the last bar of the roll with five
      // unison hits, three then two, before the gap.
      const figure=gap==='figure' && b===7;
      if(figure ? [0,3,6,8,11].includes(p) : (p+4)%stride===0 || pickup) {
        const weight=figure?1.05:pickup?0.48:p%4===0?1:p%2?0.62:0.81;
        const strength=D ? (.11+.4*push)*(.72+.34*E)*[1,.72,.86][flavour] :
          (.095+.24*push)*(.54+.52*E)*[1,.57,.77][flavour];
        hit('Snare',1,strength*weight,0.12,0,0,swing*(1-push),0.88+0.47*push);
        if(flavour===0 && b===7 && E>0.78 && p>=8 && p<11 && !figure) {
          hit('Snare',1,strength*0.43,-0.12,0,0,7.5/s.bpm,1.29+0.085*push);
        }
      }
      if(flavour===1 && !edited[3]) {
        // Move the conga response forward until it interlocks with the
        // snare. The pitched percussion supplies motion without sub-bass.
        const high=p%8===3 || p%8===6;
        if(high || b>=5 && p%8===0 || b>=6 && p%8===5) {
          hit(high?'HighConga':'LowConga',3,(.12+.14*push)*(D?.7+.3*E:.58+.54*E),
            high ? .33 : -.31,0,0,swing*.64+.008,.94+.16*push);
        }
        if(b>=6 && p%2) hit('Shaker',3,(.075+.055*push)*(D?.7:1),-.4,0,0,swing*.65);
      }
      if(flavour===2 && b>=6) {
        // Raise notes from the actual voicing instead of using a fixed
        // scale. The last high note rings into the stop above the roll.
        const climbs=b===6?[0,6,10,14]:[0,3,6,8,10];
        const n=climbs.indexOf(p);
        if(n!==-1) {
          const key=bar.notes[(n+1)%4]+(n>=3?12:0)+(b===7?12:0);
          hit(s.keysound,5,.117+.048*push,(n%2?1:-1)*.35,key,
            b===6?2.7:1.18,.002,.84+.17*push);
        }
      }
    } else if(!quiet && roll && p>=10 && (p>=12 || p%2===0)) {
      hit('Snare',1,0.173*(p%2?0.72:1.12),0.14,0,0,swing*0.4,0.95+p*0.012);
    }
    if(p===15) fill=false;
    // The signature. It sounds on the lead, or on the chords in a style that
    // has turned its lead down. A style with neither
    // says it in its acid line, on the notes the two have in common.
    const sign=X && idea.sign, signBus=!sign?0:has('lead',15)?6:has('chords',15)?5:0;
    // The bar before last of what leads to the breakdown always names the riff.
    const leading=!!plan && sectionOrder()[phrase+1]==='Break' && !mixin;
    const hint=signBus && !quiet && !drop && b===6 && (leading || !off('l') && !dub && !opening && !arrived && full);
    const signing=sign && !mixing && (hint || section==='Break' && !long || build && !(gap==='figure' && b===7) ||
      drop && !cut && (!head || fullHeads.includes(head) || half || head==='Classic' && b>=2));
    const pattern=idea.line[odd], i=pattern.indexOf(p);
    // Land on the chord root, letting the kick's transient through before
    // the bass swells. Give it one full beat before resuming the bass riff.
    const line=shape && !(end && p>12 && roll)?dropBass(shape,head,bar,odd,p,b):null;
    if(line) {
      if(line.gate) hit(s.low,4,(.404+.062*E)*line.level,0,line.midi,line.gate,p?swing:.02,
        .34+.34*E+.2*power()+(line.accent||0),false);
    } else if(off('b')) {
    } else if(drop && !local) {
      hit(s.low,4,.46+.046*E,0,bar.root,flavour===1?2.63:3.48,.032,1.06);
    } else if(i>=0 && (!quiet || routine==='bass') && !(stripped && p<4) && !(end && p>12 && roll) && !(opening && b<4)) {
      const note=idea.sequence[odd][i];
      // The octave and fifth lifts are part of what the drop brings. An acid
      // line is its intervals, so it keeps them and only stays darker.
      let interval=D && !arrived && !steady && s.bassPattern!=='Sequence' ? 0 : note.interval;
      const walks=H && s.bassPattern!=='Sequence';
      const nextRoot=idea.bars[loopBars===b+1 ? 0 : (b+1)%idea.bars.length].root;
      // A ghost: a short, soft note that leans on the one right after it.
      const ghost=walks && i>0 && pattern[i+1]===p+1 && !note.accent;
      let approach=false;
      if(walks && i>0 && (landed || !D)) {
        const spot=unit(720+groove,odd*16+p);
        if(tech) {
          // Tech house plays a riff, not a root: the same intervals every
          // two bars, whatever the pattern's rhythm.
          const riff=[[0,0,-2,0,3,0,-2,0],[0,12,0,10,0,0,7,0],[0,0,0,3,0,-2,0,0],[0,-5,0,0,-2,0,0,3]][hash(722+groove,0)%4];
          interval=riff[(odd*pattern.length+i)%8];
        } else if(!note.accent && !ghost && spot<.34) {
          // A weak note takes the chord's third or seventh.
          const tones=chordOf(bar).map(n=>((n-bar.root)%12+12)%12).filter(d=>d!==0 && d!==7 && d!==2);
          if(tones.length) interval=tones[hash(723+groove,p)%tones.length];
        }
      }
      let midi=bar.root + interval, says=false;
      // An acid line keeps its notes, and flips the end of a phrase up.
      if(grown.includes('bass') && s.bassPattern==='Sequence' && b%4===3 && p>=8 && midi<=48) midi+=12;
      if(signing && !signBus && s.bassPattern==='Sequence') {
        const said=sign.bars[b%4].find(([q])=>q===p);
        if(said) { midi=settle(pitch(said[1])+60,bar,!p)-24;while(midi>52) midi-=12;says=true; }
      }
      if(midi<28) midi+=12;
      if(!H && s.harmony!=='Parallel' && interval===7 && pitch(bar.degree+4)-pitch(bar.degree)===6) midi--;
      if(!steady && (b===3 || b===7) && p>=14 && !note.slide && s.bassPattern!=='Sequence')
        midi=nextRoot+(b===7?12:0);
      else if(walks && i>0 && i===pattern.length-1 && p>=12 && nextRoot!==bar.root && unit(721+groove,steady?odd:b)<.75) {
        // Walk into the next root: from a semitone below, a scale step
        // above, or its own fifth.
        const way=hash(724+groove,steady?odd:b)%3;
        midi=way===0?nextRoot-1:way===1?scaleStep(nextRoot,1):nextRoot-5;
        if(midi<28) midi+=12;
        approach=true;
      }
      const space=(pattern[i+1]??16)-p;
      const gate=({Flowing:6,Roll:0.95,Sequence:1.48,Driving:1.55,Shuffle:1.66,Tresillo:2.55})[s.bassPattern]|| (i%2?1.45:2.63);
      const glide=i>0 && idea.sequence[odd][i-1].slide;
      let len=note.slide && s.low==='Acid'?space+0.52:Math.min(gate,space-0.08);
      // Length by place: ghosts and off-sixteenths are short, a note before
      // a rest is held into it.
      if(walks && !['Flowing','Roll'].includes(s.bassPattern)) {
        len=ghost?.42:p%2 && !approach?Math.min(len,.78):space>=4?Math.max(len,Math.min(space-.3,3)):len;
      }
      const bright=0.30+0.34*E+0.17*Math.sin(2*Math.PI*(local+phrase*29)/128)+(note.accent?0.23:0)+(drop && b<2?0.18:0)+
        (says?.16:0)+(!D?0:arrived?(peak?.08:0):-.11)-(routine==='bass'?.24-(build?.07*(b-2):.02*b):0);
      // The opening's bass comes in under the drums and reaches its level
      // as the hook starts.
      const entry=opening?.62+.1*(b-4):routine==='bass'?.72:1;
      hit(s.low,4,(0.404+0.062*E)*(note.accent?1:0.83)*entry*(ghost?.5:1),0,midi,len,swing*(afro?0.67:1),bright-(ghost?.15:0),glide);
    }
    else if(H && i<0 && landed && !quiet && !stripped && !(end && p>12 && roll) && !opening && p<15 &&
      !['Sequence','Flowing','Roll'].includes(s.bassPattern) && pattern.includes(p+1) &&
      !pattern.some(q=>q<p && q>p-3) && unit(725+groove,odd*16+p)<.3) {
      // A ghost note: a short, soft pick-up a sixteenth before a written
      // note, the octave above it now and then.
      hit(s.low,4,(0.404+0.062*E)*.42,0,bar.root+(unit(726+groove,p)<.3?12:0),.42,swing*(afro?0.67:1),.2+.2*E,false);
    }
    // A bass that has grown fills some of its rests with a short octave.
    else if(grown.includes('bass') && i<0 && !line && !stripped && !(end && p>12 && roll) && s.bassPattern!=='Sequence' && p>1 && p%4 &&
      !pattern.includes(p-1) && !pattern.includes(p+1) && unit(728+groove,odd*16+p)<.6) {
      hit(s.low,4,(.404+.062*E)*.6,0,bar.root+12,.8,swing*(afro?0.67:1),.3+.34*E,false);
    }
    // The breakdown keeps a floor under it: one long root a bar, which goes
    // before the build's last two bars so the drop still brings the bass.
    if(X && quiet && !p && routine!=='bass' && s.low!=='Acid' && !(section==='Break' && b<2 && long) && b<6)
      hit(s.low,4,(.404+.062*E)*(build?.36-.1*(b-4):.42),0,bar.root,15,.01,.16);
    if(mixing && mixBars===3) return;
    // A sustained bed alternates with the stabs. Breaks expose the upper voices.
    const swell=D && build;
    if(!p && !off('d') && (swell || !(build && b>=6)) && !(D ? head && !fullHeads.includes(head) && !half : drop && b<4) &&
      (quiet || (loopBars && !b) || (b%2===0 && !tech && !acid) || (full && !dub && (b===3||b===7)))) {
      // With the stage on the bed is struck again each build bar, a little
      // louder every time, and the last one stops at the gap.
      const bed=swell?X?.115+.035*(1-Math.min(1,(s.mix?.pad??83)/80))+.02*(b-4):V && F?.115+.018*(b-4):.08+.028*(b-4):quiet?0.10:thin?.075:0.055;
      for(let k=0;k<bar.notes.length;k++) {
        hit('Pad',7,bed,(k%2?-1:1)*(0.29+0.12*k),bar.notes[k]+(k===0?12:0),
          swell && b===7?gapAt-.6:14.6,0.009*k,0.48);
      }
    }
    // High held strings over a drop that has grown.
    if(grown.includes('strings') && !p && !off('d') && !(end && roll)) for(const k of [1,2,3]) if(bar.notes[k]+12<=88)
      hit('Strings',7,.075,(k-2)*.6,bar.notes[k]+12,14.4,.006*k,.5);
    // Draw once per lane per step so moving a stab never shifts a hat's
    // microtiming, a clap's level or the next lead attack.
    const stabTouch=variation(), leadTouch=variation();
    // Chop the upper chord into shorter and closer stabs as the pad drops
    // out. After the downbeat, bring chords, lead and pad back in stages.
    const tightening=build && b>=6;
    const unison=build && gap==='figure' && b===7;
    let at=unison ? [0,3,6,8,11].includes(p) :
      tightening ? (flavour===0 ? (b===6?[0,6,10,14]:[0,4,8,10]).includes(p) :
        flavour===1 ? (b===6 ? p===0 || p===10 : D && (p===0 || p===6)) : !p) :
      quiet ? (routine==='keys' ? idea.stab.includes(p) : routine==='bass' ? F && !p && !has('pad',15) && has('chords') : p===0 || (p===10 && odd)) :
      thin ? false : opening && b<4 ? p===idea.stab[0] : idea.stab.includes(p);
    // A pushed change: about four times in ten the next chord arrives on the
    // last off-beat of the bar instead of the downbeat, and that downbeat is
    // then left to ring.
    const own=(shape?dropChords(shape,head,b,split,odd):null)||(stabAnswer && !quiet && !dub && !(opening && b<4)?stabAnswer:null);
    // Under a sung line the chords play lighter and the riff steps aside.
    const under=p>=singing.from && p<singing.to && !quiet;
    if(own) at=p in own;
    if(off('s') && !own) at=false;
    // On the chords, the signature's strokes take the place of the stabs.
    if(signing && signBus===5 && !own) at=false;
    const plain=H && !own && !quiet && !tightening && !thin && !(opening && b<4);
    const after=idea.bars[loopBars===b+1 ? 0 : (b+1)%idea.bars.length], before=idea.bars[(b+idea.bars.length-1)%idea.bars.length];
    const pushed=plain && after.notes.join()!==bar.notes.join() && unit(700+groove,steady?odd:b)<.42;
    const pushedIn=plain && before.notes.join()!==bar.notes.join() && unit(700+groove,steady?1-odd:(b+7)%8)<.42 && (b>0 || phrase>0);
    if(pushed && p===14 && !off('s') && !idea.stab.some(q=>q>=12)) at=true;
    if(pushedIn && p===0) at=false;
    const chord=pushed && p>=12?after:bar;
    if(shape==='Anthem' && own && at) {
      // A wide saw under whatever plays the chords, and the root's octave.
      for(let k=0;k<4;k++) hit('Saw',5,.052+.03*power(),(k%2?1:-1)*(.35+.15*k),bar.notes[k],own[p],.004+.002*k,.5+.3*E);
    }
    if(at && !stripped && !(dub && (odd || p>9)) && !(end && p>11 && roll) &&
      !((acid||tech) && !quiet && !own && (b===1||b===4||b===5)) && !(!own && odd && p>=13 && b%4===1 && !steady)) {
      const sustain=s.keysound==='Strings';
      const length=own?own[p]:tightening?(b===6?1.98:0.85):routine==='keys'?2.6:quiet?6.5:sustain?4.65:(p%4===3?1.25:2.18+(1-E)*1.5);
      // The build's chops grow with the roll. The drop adds the lowest voice
      // again an octave up, on top of the chord.
      const level=(s.keysound==='Piano'?0.153:tech?0.143:0.115)*(p%4===3?0.79:1)*stabTouch*
        (D && tightening?1+.6*(local-64)/59:1)*(own?1.05+.2*power():1)*(under && !own?.84:1);
      if(H) {
        // Inside the chord the top note leads and the inner ones sit back.
        // Over two bars the top voice moves by step and the hands split:
        // some stabs are the right hand alone, a few only the left.
        const ordinal=odd*idea.stab.length+Math.max(0,idea.stab.indexOf(p)), figure=hash(710+groove,0);
        const top=plain && !sustain && ordinal%idea.stab.length && !(pushed && p>=12)?[[0,0,1,0,0,0,-1,0],[0,1,0,0,0,2,1,0],[0,0,0,1,1,0,0,-1],[0,-1,0,0,0,1,0,0]][figure%4][ordinal%8]:0;
        const hand=plain && !sustain && ordinal%idea.stab.length && !(pushed && p>=12)?
          ['both','right','both','left','right','both','right','both'][(ordinal+(figure>>>4))%8]:'both';
        for(let k=tightening && !unison?2:0;k<4;k++) {
          if(hand==='right' && k===0 || hand==='left' && k>1 || under && !own && hand==='both' && k===2) continue;
          let key=chord.notes[k];
          if(k===3 && top) {
            const moved=scaleStep(key,top);
            if(!chord.notes.some(n=>[1,11].includes(((moved-n)%12+12)%12)) && moved<=79) key=moved;
          }
          hit(s.keysound,5,level*[.99,.84,.93,1.2][k],(k-1.5)*0.27,key,length,
            swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity+(k===3?.06:0));
        }
      } else
      for(let k=tightening && !unison?2:0;k<4;k++) {
        hit(s.keysound,5,level,(k-1.5)*0.27,bar.notes[k],length,
          swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
      if(bigger) for(const k of [1,2]) if(bar.notes[k]+12<=84) {
        hit(s.keysound,5,level*.42,k===1?-.36:.4,bar.notes[k]+12,length,swing+0.002+(4+k)*0.002,0.48+0.41*intensity);
      }
      // A stutter climbs: its last chops sound an octave up.
      if(head==='Stutter' && !odd && p>=10) for(const k of [2,3]) if(bar.notes[k]+12<=88) {
        hit(s.keysound,5,level*.6,k===2?-.3:.3,bar.notes[k]+12,length,swing+.004,.5+.4*E);
      }
      if(arrived && peak && bar.notes[0]+12<=86) {
        hit(s.keysound,5,level*.62,.31,bar.notes[0]+12,length,swing+0.002+4*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
    }
    if(mixing) return;
    if(signing && signBus && drop && grown.includes('over')) {
      const note=sign.over[b%4].find(([q])=>q===p);
      if(note && !(end && roll && p>=10)) {
        const [q,degree,length]=note;
        let key=settle(pitch(degree)+60,bar,true);
        if(key<67) key+=12;
        const voice={Glass:'Flute',Flute:'Glass',Wood:'Flute',Brass:'Organ',Organ:'Brass',Saw:'Glass',Pluck:'Saw',Tines:'Flute',Piano:'Flute'}[idea.lead]||'Glass';
        if(key<=88) hit(voice,signBus,(signBus===6?.13:.1)*(under?.6:1),.3,key,length,swing+.008,.42+.36*E);
      }
    }
    if(signing && signBus) {
      const note=sign.bars[hint?0:b%4].find(([q])=>q===p);
      if(!note || end && roll && p>=10 && !quiet || build && p>=(b===7?Z?12:Math.min(gapAt,8):16)) return;
      const [q,degree,length]=note, push=build?(b-4+p/16)/4:0;
      let key=settle(pitch(degree)+60,bar,!q);
      // Grown, the riff answers itself an octave up every other two bars.
      if(drop && grown.includes('rise') && b%4>=2 && key<=74) key+=12;
      // Beside the singer it takes the nearest chord note that agrees with
      // the voice, so that the riff has no hole in it.
      if(rubs(key)) for(const off of [1,-1,2,-2,3,-3,4,-4,5,-5])
        if(!rubs(key+off) && bar.notes.some(n=>(n-key-off)%12===0)) { key+=off; break; }
      // The last two bars of the build say it an octave up, where it fits.
      if(build && b>=6 && key<=74) key+=12;
      const level=(signBus===6?(acid?.124:.184):s.keysound==='Piano'?.16:.135)*leadTouch*(hint?.5:drop?1.12:build?(signBus===5?1.15-.15*push:.62+.3*push):.6)*(under || quiet && p>=singing.from && p<singing.to?.62:1);
      const bright=hint?.3:drop?.5+.42*E:build?.24+.5*push:.24, voice=signBus===6?idea.lead:s.keysound;
      hit(voice,signBus,level,-.05,key,length,swing+.004,bright);
      if(drop) {
        // Under it the same line an octave down, and from the fifth bar the
        // octave above. A second landing and the bigger drop add a third.
        hit(sign.layer,signBus,level*.5,.22,key-12<55?key:key-12,length,swing+.007,bright);
        if(b>=split && key+12<=93) hit(sign.layer,signBus,level*.42,.34,key+12,length,swing+.009,bright);
        if(bigger && length>=1.8) {
          let third=scaleStep(key,2);
          if(bar.notes.some(n=>[1,11].includes(((third-n)%12+12)%12))) third=scaleStep(key,3);
          if(third<=86) hit(voice,signBus,level*.36,-.34,third,length,swing+.01,bright);
        }
      }
      if(signBus===5 && !hint) for(const k of drop?[0,1]:[0,1,2]) hit(s.keysound,5,level*(drop?.55:.75),(k-.5)*.5,bar.notes[k],length,swing+.004,bright);
      return;
    }
    if(off('l')) return;
    const riff=H?hook(b>>1,landed):null, rhythm=H?riff.rhythm:idea.rhythm;
    const pos=odd*16+p, h=rhythm.indexOf(pos);
    const sparse=!loopBars && (acid || tech) && b%4<2 && !fullHeads.includes(head);
    // With the stage on, the breakdown states the riff once and then leaves
    // room, and the opening keeps the lead back until the bass has entered.
    const allow= !dub && !sparse && !tightening && !(D ? head && !(fullHeads.includes(head) || half || head==='Classic' && b>=2) : drop && b<2) && !(end && roll && p>=10) &&
      !(D && quiet && (long ? b%4>=2 || routine==='bass' : b>=2)) && !opening &&
      (full ? b!==5 || h<4 : (b<2 && (h<3 || s.melody==='Lyrical')) || b===3);
    if(h>=0 && allow) {
      const motif=idea.motif;
      let d=s.melody==='Chants' && h%4<2 ? motif[0] : motif[h];
      if(answer && h>1) d=motif[(h+2)%motif.length];
      if(H) {
        d=riff.degree[answer && h>1?(h+2)%riff.degree.length:h];
        if(b===7 && h===rhythm.length-1) d=0;
      } else
      if((b===3 || b===7) && h===idea.rhythm.length-1) d=b===7?0:idea.turn;
      let key=pitch(d)+60;
      // The lift takes the whole line up an octave when there is room.
      if(H && section==='Lift' && key<=72) key+=12;
      // Keep a repeated hook. Resolve exposed attacks, parallel shapes and
      // half-step collisions to the nearest sounding chord member.
      key=settle(key,bar,h===0 || s.harmony==='Parallel' || (odd && h===rhythm.length-1));
      const space=(rhythm[h+1]??32)-pos;
      const gate=Math.min(space-0.04,s.melody==='Lyrical'?4.6:s.melody==='Chants'?1.17:h%3===2?3.35:1.84);
      if(under && h%3===2) return;
      hit(idea.lead,6,(acid?0.124:0.184)*leadTouch*(h===0?1.08:1)*(under?.6:1),-0.065,
          key,gate,swing+0.006,0.38+0.49*E);
      // The reveal: once a groove has dropped, its peaks double the riff an
      // octave up. The drop itself saves that for its second half, and the
      // doubling voice changes from one groove to the next.
      if(bigger && gate>=1.8) {
        // A third above the long notes, moved off any clash with the chord.
        let third=scaleStep(key,2);
        if(bar.notes.some(n=>[1,11].includes(((third-n)%12+12)%12))) third=scaleStep(key,3);
        if(third<=84) hit(idea.lead,6,(acid?0.124:0.184)*leadTouch*.3,-.3,third,gate,swing+0.009,0.3+0.4*E);
      }
      if((arrived && peak && (!head || fullHeads.includes(head)) || bigger) && key<=79 && !under) {
        hit([idea.lead,'Glass','Pluck'][(groove-1)%3],6,(acid?0.124:0.184)*leadTouch*.4,.24,
          key+12,gate,swing+0.011,0.38+0.49*E);
      }
      if(answer && h%3===2 && key<76) hit('Glass',6,0.066,0.47,key+12,1.6,swing+0.018,0.43);
    }
  }
  // The control panel. Every way of playing Houser ends here: a person at the
  // page and a mode send the same commands, and a mode can do nothing a
  // person cannot.
  //   change {config,restart,id,mix,trackBars,echo}  set the parameters, on the next bar
  //   live {...}             parameters that take effect at once
  //   hold, move, jump, fill, back, hardNext, vocalCue   the live cues
  //   taste {...} or null    what your votes ask of the grooves to come
  //   ahead {bars,name,mode,kit,bpm,profile} or null    announce the next track
  //   trackBars n            at a track's first step: how long it will run.
  //                          A track too short for a late drop has it early
  // The engine adds mask, filter, sample, take and record (engine.js).
  function control(m) {
    if('ahead' in m) ahead=m.ahead;
    if('trackBars' in m && !step && !phrase) protect(m.trackBars);
    if('vocalCue' in m) vocalCue=m.vocalCue;
    if('taste' in m) voted=m.taste||null;
    if(m.change?.restart || 'hold' in m || m.move || m.fill || m.jump) edit??={};
    if(m.change) {
      pending=K?{...m.change,config:vocalKey({...m.change.config,stages:initial.stages})}:m.change;
      if(pending.restart) { hold=move=fill=false; jump=null; }
      if(onBar) change();
    }
    if(m.live) {
      configDirty=true;
      const parts=mix=>['perc','chords','pad'].map(id=>[1,15,40].filter(x=>(mix?.[id]??83)>=x).length).join();
      if(F && m.live.mix && parts(m.live.mix)!==parts(s.mix)) { edit??={}; (edit.live??={}).mix={...m.live.mix}; }
      for(const config of pending?[s,pending.config]:[s]) {
        Object.assign(config,m.live,{mode:'Custom'});
      }
      if('grid' in m.live) updateGrid();
      replan();
      for(const key of ['energy','swing','grid','dropStyle','dropPower','dropEvery','dropBars','dropBuild']) if(key in m.live) {
        edit??={};
        (edit.live??={})[key]=s[key];
      }
    }
    if('hold' in m) {
      hold=m.hold;
      if(hold) {
        move=false;jump=null;
      }
    }
    if(m.move) { move=true; hold=false; jump=null; }
    if(m.fill) fill=true;
    if(m.jump) { jump=m.jump; hold=move=false; }
    if(m.back) {
      if(!previous.length || pending) return false;
      const back=previous.pop();
      pending={config:back.config,stored:back.idea,restart:true,id:m.id};
    }
    if(m.hardNext || m.back) {
      move=hold=fill=false;
      jump=null;
      if(pending) { pending.restart=true; change(); }
      else { remember(); begin(base); }
      return true;
    }
    return false;
  }
  // What a mode may read of the panel, and the seat it takes to be called on
  // each bar line. Whatever it then does goes through control().
  const state=()=>({config:s,pending:pending?.config,pendingId:pending?.id,hold,revision,looping:!!loopBars});
  // The config a change would land as: with a recorded singer the song takes
  // the key of the vocal.
  const resolve=config=>K?vocalKey({...config,stages:initial.stages}):config;
  function seat(mode) { if(!preview) operator=mode; }
  return {playStep,control,counts,state,resolve,seat};
}

// Materialize the current eight-bar plan on the UI thread. Pending bar and
// section changes appear once the live score has committed them. The opening
// preview uses the same resolved seed as Play.
function compositionBars(config,info=null) {
  const preview=info?.scoreState;
  const bars=[];
  let step=0;
  function hit(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false) {
    bars[bars.length-1].events.push({step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
  }
  function beat({section,bar,root,bass,degree,notes,bpm,lead,beat}) {
    if(!beat) bars.push({section,bar,root,bass,degree,notes:[...notes],bpm,lead,events:[]});
  }
  const score=makeScore(preview?.start.config || config,hit,()=>{},beat,preview);
  for(;step<128;step++) score.playStep();
  return bars;
}
