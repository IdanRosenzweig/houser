'use strict';

// time in this file is musical. hit receives a fractional sixteenth-note gate, followed by an onset offset in seconds, an accent and an optional slide.
function make_score(initial, hit, apply, beat, preview=null) {
  const scales = {Minor:[0,2,3,5,7,8,10], Major:[0,2,4,5,7,9,11], Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10], Phrygian:[0,1,3,5,7,8,10]};

  const progressions = {
    Soul: [[0,0,3,3,5,5,3,6],[0,0,5,3],[0,0,3,6],[0,2,3,3],[0,0,5,5,2,2,6,3]],
    Journey:[[0,4,5,3],[3,4,2,5],[5,3,0,4],[0,2,3,1],[3,2,1,0]],
    Vamp:[[0,0,0,0],[0,0,0,6],[0,0,0,0,0,0,0,3]],
    Parallel:[[0,0,3,1],[0,2,0,6],[0,3,0,3],[0,0,6,6],[0,0,0,3]],
    Pedal:[[0,0,6,0],[0,0,2,3],[0,0,3,3],[0,6,3,0]]
  };

  // the second element of each pair is the answer, not a fresh random walk.
  const bass = {
    Bounce:[[[2,5,7,10,14],[2,5,7,10,13,15]],[[2,6,9,11,14],[2,6,9,14]],[[0,3,6,10,13],[0,3,6,9,11,14]],[[2,5,10,14],[2,5,7,10,14]]],
    Flowing:[[[2,9,14],[2,7,10]],[[0,6,11],[0,7,10,14]],[[2,7,12],[2,9,14]]],
    Driving:[[[2,6,9,11,14],[2,5,7,10,14]],[[2,6,10,14],[2,6,10,13,15]],[[1,3,6,10,14],[1,3,6,9,11,14]]],
    Shuffle:[[[1,3,6,10,13],[1,3,6,9,11,15]],[[2,5,7,11,14],[2,5,7,10,13,15]],[[0,3,7,10,13],[0,3,6,9,14]]],
    Roll:[[[1,2,3,6,9,10,11,14],[1,2,3,6,7,10,13,14]],[[2,3,6,7,10,11,14],[2,3,5,6,9,10,14,15]],[[1,3,5,6,10,13,15],[1,3,6,7,9,10,14]]],
    Tresillo:[[[0,3,6,10,13],[0,3,6,10,13]],[[2,5,8,11,14],[2,5,8,11,14]],[[0,3,6,8,11,14],[0,3,6,8,11]]],
    Sequence:[
      [[0,2,3,5,6,7,9,10,12,14,15],[0,2,3,5,6,7,9,10,12,14,15]],
      [[0,1,3,5,6,8,10,11,13,14],[0,1,3,5,6,8,10,11,13,14]],
      [[0,2,3,4,6,7,10,12,13,15],[0,2,3,4,6,7,10,12,13,15]]
    ],
    // on the kick, with a higher answer or two between the beats.
    Locked:[[[0,4,7,10,12],[0,4,7,10,12,15]],[[0,3,4,8,11,14],[0,3,4,8,11,13]],[[0,4,6,8,11,14],[0,4,6,8,10,14]],[[0,3,8,11,12],[0,3,8,10,12,14]]],
    // disco: the root on the beat and its octave between the beats.
    Octave:[[[0,2,4,6,8,10,12,14],[0,2,4,6,8,10,12,14,15]],[[0,2,4,6,8,10,12,14],[0,2,4,6,7,10,12,14]],[[0,2,3,6,8,10,11,14],[0,2,3,6,8,10,12,14]]],
    // latin: off the beat, and the last note is already the next chord's.
    Tumbao:[[[6,12],[3,6,12]],[[3,6,12],[3,6,10,12]],[[0,6,12],[3,6,12]],[[3,6,12],[3,6,12]]],
    // two or three sixteenths between every two kicks.
    Gallop:[[[2,3,6,7,10,11,14,15],[2,3,6,7,10,11,14,15]],[[2,3,6,7,10,11,14],[2,3,6,7,10,11,13,14]],[[1,2,3,6,7,9,10,11,14,15],[1,2,3,6,7,9,10,11,14]]],
    // a phrase and its answer, with room to speak in between.
    Talk:[[[0,3,6,11,14],[2,3,6,8,11]],[[0,2,3,7,10],[0,2,3,6,10,13]],[[0,6,7,11],[0,3,6,7,10,14]],[[0,3,7,8,14],[0,3,7,10,12]]]
  };

  const riffs = {
    Lyrical:[[0,6,10,18,23],[2,7,12,16,22],[0,3,9,15,22,26],[3,6,12,19,24]],
    Syncopated:[[3,6,7,12,18,21,26],[2,5,10,14,17,23],[0,3,7,10,15,19,22],[1,4,7,11,18,21,26]],
    Chants:[[2,5,7,10,18,21,23,26],[3,6,10,15,19,22,26],[2,6,9,10,18,22,25,29]],
    Echoes:[[3,6,10,21,23],[2,5,11,19,22],[5,7,10,18,26],[1,6,14,19,22]]
  };

  const contours=[[4,6,7,4,2,1,2,0],[7,6,4,2,4,6,4,2],[2,4,1,2,0,2,4,0],[4,4,6,7,6,4,2,0],[7,9,7,4,6,4,2,4],[2,1,0,4,2,1,0,-1]];

  const chords = {
    Deep:[[2,7,11],[1,6,10,15],[0,6,11],[3,7,10,14]],
    Piano:[[0,3,6,10,13],[0,3,6,9,11,14],[2,5,8,11,14],[0,3,7,10,14]],
    Afro:[[0,10],[0,6,11],[2,10]],
    Garage:[[2,5,10,15],[1,6,11],[3,7,10,13]],
    Tech:[[3,10],[6,15],[1,11],[7,10,14]],
    Acid:[[2,11],[6,14],[3,10]],
    Coast:[[0,7,10],[2,6,11,14],[0,6,10,13]],
    Disco:[[2,3,6,10,11,14],[0,3,6,8,11,14],[2,6,7,10,14,15],[0,2,3,6,10,14]],
    Latin:[[0,3,6,8,11,14],[0,3,5,8,11,13],[2,3,6,8,11,14],[0,3,6,9,11,14]],
    Melodic:[[0,6,11],[0,10],[0,6]],
    Bass:[[6,14],[3,11],[10,14]]
  };

  const palettes={Coastal:['Wood','Flute','Glass','Tines'], Club:['Brass','Organ','Saw','Pluck'],Mixed:['Wood','Glass','Brass','Tines','Organ','Flute','Saw','Pluck']};

  // the first two phrases introduce a groove and its hook. later cycles can trade an early peak for a longer conversation before the break.
  const sections={
    Drift:[['Groove','Hook','Dub','Break','Drop','Response','Lift','Groove'],['Groove','Hook','Response','Groove','Dub','Break','Drop','Lift','Dub']],
    Auto:[['Groove','Hook','Break','Drop','Response','Dub','Lift'],['Groove','Hook','Response','Lift','Break','Drop','Dub']],
    Drops:[['Groove','Hook','Lift','Break','Drop','Response','Dub'],['Groove','Hook','Break','Drop','Lift','Dub']],
    Dub:[['Groove','Hook','Dub','Break','Drop','Dub','Response','Hook'],['Groove','Hook','Dub','Lift','Response','Break','Drop','Dub']]
  };

  // mix all bits before the first draw so adjacent hand-entered seeds also choose different opening progressions.
  // articulation has its own stream: adding a shaker or muting the ghost notes cannot rewrite the next hook.
  function mix_seed(value) {
    value=Math.imul(value^(value>>>16),0x7feb352d);
    value=Math.imul(value^(value>>>15),0x846ca68b);
    return (value^(value>>>16))>>>0;
  }

  const loop_bars=initial.loop_bars||0;
  let ready=null;
  let s=vocal_key(initial), seed=mix_seed(s.seed), beats, edited;
  // the "song" stage (writer.js): a beat of its own for every track, and chords, bass, stabs and riff written many times over and chosen together.
  const W=initial.stages?.song!==false && initial.stages?.harmony!==false;

  function update_grid() {
    const beat=played_beat({...s,stages:{...initial.stages,song:W}});
    beats=[beat.rows,beat.answer];
    edited=beat.edited;
  }

  update_grid();
  // stage 1 of fable_plan.md: an opening that brings its layers in, sections that hold something back until their drop, a build that rises into one of three gaps, and a fill at every phrase end.
  // its choices are hashed from the seed, never drawn from the composition stream, so the tune is the same with the stage on or off.
  const D=initial.stages?.drop!==false && !loop_bars;
  const choice=(salt,n)=>mix_seed(s.seed^Math.imul(salt,0x9e3779b1))%n;
  // stage 3: swing kept as a share of the beat, stroke levels from their place in the bar, fixed timing offsets in place of random ones, a percussion phrase written for each track, and drum strokes that carry a weight the synth turns into tone.
  // all of it is hashed from the seed and the position, so a phrase sounds the same live, held, exported or drawn.
  const G=initial.stages?.groove!==false;
  const hash=(a,b)=>mix_seed(s.seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b));
  const unit=(a,b)=>hash(a,b)/4294967296;

  // slow wander with equal weight in each octave from 4 to 128 steps, the kind of variation a player has. returns about -1 to 1.
  function wander(t,salt) {
    let sum=0;

    for(let k=0;k<6;k++) {
      const x=t/(4<<k), i=Math.floor(x), f=x-i, e=f*f*(3-2*f);
      sum+=(unit(salt+k,i)*(1-e)+unit(salt+k,i+1)*e)*2-1;
    }

    return sum/2.45;
  }

  // one two-bar percussion phrase per groove.
  // thirty-two candidates are scored for syncopation (a stroke followed by a rest on a stronger step) and the phrase is taken from the middle of that range: enough to move, not so much that the pulse is lost.
  // the second bar moves one stroke.
  let phrase_key='', phrase_rows=null;

  function percussion() {
    const key=s.seed+':'+groove+':'+s.profile+(W?':'+edited[3]+JSON.stringify(s.taste||0):'');

    if (key===phrase_key) {
      return phrase_rows;
    }

    phrase_key=key;

    if (W && groove<3) {
      return phrase_rows=beats.map(rows=>rows[3]);
    }

    const depth=i=>i%16===0?0:i%8===0?1:i%4===0?2:i%2===0?3:4;

    const pushed=row=>{
      let total=0;

      for(let i=0;i<16;i++) {
        if (row[i]) {
          for(let j=1;j<16;j++) {
            const q=(i+j)%16;

            if (row[q]) {
              break;
            }

            if (depth(q)<depth(i)) {
              total+=depth(i)-depth(q);
              break;
            }
          }
        }
      }

      return total;
    };

    const strokes=(W?beats[0]:drum_pattern(s.profile))[3].filter(Boolean).length, salt=900+groove*64;
    const candidates=[];

    for(let c=0;c<32;c++) {
      const row=new Array(16).fill(0), want=Math.max(3,Math.min(7,strokes+hash(salt+c,1)%3-1));

      for(let placed=0,tries=0;placed<want && tries<80;tries++) {
        const q=hash(salt+c,10+tries)%16;

        // leave the kick and clap their steps, and never three in a row.
        if (row[q] || q%4===0 || row[(q+15)%16] && row[(q+1)%16]) {
          continue;
        }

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

      if (second[to] || to%4===0) {
        continue;
      }

      second[to]=second[from];
      second[from]=0;
      break;
    }

    return phrase_rows=[first,second];
  }

  // stage 6 ("harmony"): chords written by root and quality instead of scale degree, with a book of progressions for each harmonic style; stabs that arrive early and are louder at the top; a bass that walks into the next root; and a hook that is first heard as a short cell and changed one thing at a time.
  // every choice is hashed, so the composition stream that picks grooves and patterns is read exactly as before.
  const H=initial.stages?.harmony!==false;
  // stage 8 ("form"): the main breakdown lasts two or three phrases, each style has its own routine for it, every second pass through the form keeps the idea and plays a bigger drop, each phrase reports an energy level, and an Auto DJ change hands the old track to the engine to play out under the new one.
  const F=initial.stages?.form!==false && !loop_bars;
  // stage 9, "vocalkey": the song is in the key of its vocal, and while a line is sung the chords, lead and pad leave out any note a semitone away from the notes the singer holds.
  const K=initial.stages?.vocalkey!==false;
  // stage 9, "chops": syllables cut from the session's hook line and played as a rhythm in the peaks.
  const C=initial.stages?.chops!==false && !loop_bars;
  // stage 9, "harmonies": which sung lines get a third above and below.
  const A=initial.stages?.harmonies!==false;
  // the "signature" stage: a riff that belongs to the drop (write_drop), hinted at before it and carried through the breakdown and the build; a breakdown that keeps its body into the build; and more forms, drawn by the seed.
  const X=initial.stages?.signature!==false && W && D && H && F;
  // the first drop comes when it did before, or one phrase later.
  // the "flow" stage: the build plays in full up to one beat of silence before the drop, and a track that is mixed in brings its music up over eight bars.
  const Z=initial.stages?.flow!==false && X;
  // the "record" stage: every style is built as a track of its own kind, by a plan (plans, presets.js): its order of sections, how it opens, which parts leave where, and what the singer does.
  // an arrangement picked by hand in Settings brings the shared forms back.
  const R=initial.stages?.record!==false && Z && K && initial.stages?.vocals!==false;
  // the "second" stage: when a song drops again, the drop has grown: the same riff with a line of its own over it, and what else the plan lists (grow).
  const Q=initial.stages?.second!==false && R;
  // the "connect" stage: a progression is voiced as the circle it is, so that its last chord leads back to its first, and a new groove sets out from the last chord that played.
  // a chord shape that slides (Parallel) stays as it is.
  // the bass and the tunes choose among a chord's notes by their order.
  // they read it as it was first voiced (plain), so the voicing moves nothing but the chords.
  const J=initial.stages?.connect!==false && H;
  const chord_before=last=>J && last && s.harmony!=='Parallel'?last.bars[7%last.bars.length].notes:undefined;

  // the "journey" stage: the singer comes closer in the breakdowns and grows wider with every drop (vocal_journey). before: the drops of the song so far. last: with the time it has left, the track will not drop again.
  const travels=()=>{
    if (initial.stages?.journey===false || !R) {
      return null;
    }

    const order=section_order(), starts=order.flatMap((name,i)=>name==='Drop' && order[i-1]!=='Drop'?[i]:[]);

    return {
      before:starts.filter(i=>i<=phrase).length+(groove>1?2:0),
      last:room<Infinity && !starts.some(i=>i>(section==='Build'||section==='Break'?phrase+1:phrase) && i*8+4<room)
    };
  };

  const chord_of=bar=>bar.plain||bar.notes;
  const plan_of=()=>R?plans[s.base]:undefined;
  const form_of=g=>{ const {forms}=plans[s.base]; return forms[(choice(61,forms.length)+(g>>1))%forms.length]; };

  const more_forms={
    Drift:[
      ['Groove','Hook','Response','Break','Drop','Lift','Dub','Groove'],['Groove','Hook','Lift','Break','Drop','Dub','Response','Lift'],
      ['Groove','Hook','Dub','Break','Drop','Dub','Hook','Lift'],['Groove','Hook','Dub','Lift','Break','Drop','Response','Dub']
    ],
    Auto:[
      ['Groove','Hook','Break','Drop','Lift','Dub','Response'],['Groove','Hook','Break','Drop','Dub','Hook','Lift'],
      ['Groove','Hook','Dub','Break','Drop','Lift','Response'],['Groove','Hook','Response','Break','Drop','Dub','Lift']
    ],
    Drops:[
      ['Groove','Hook','Response','Break','Drop','Lift','Dub'],['Groove','Hook','Dub','Break','Drop','Response','Lift'],
      ['Groove','Hook','Break','Drop','Lift','Response','Dub'],['Groove','Hook','Dub','Lift','Break','Drop','Response']
    ],
    Dub:[
      ['Groove','Hook','Response','Break','Drop','Dub','Lift','Hook'],['Groove','Hook','Lift','Break','Drop','Dub','Response','Dub'],
      ['Groove','Dub','Hook','Break','Drop','Response','Dub','Hook'],['Groove','Hook','Dub','Response','Break','Drop','Dub','Lift']
    ]
  };

  let ticks=0, sung_spans=preview?.start.sung||[];
  // would this note rub against what is being sung right now?
  const rubs=note=>K && sung_spans.some(span=>ticks>=span.from && ticks<span.to && span.avoid[note%12]);

  if (K) {
    const send=hit;

    hit=(name,bus,level,pan=0,note=0,...rest)=>{
      if (bus>=5 && bus<=7 && note && rubs(note)) {
        return;
      }

      send(name,bus,level,pan,note,...rest);
    };
  }

  // arriving: this track is coming in under the one before it, whose tempo it starts from.
  // for its first phrase only its drums play, without the kick. come: how far its bass, chords and lead are in after that, 0 to 1.
  // the engine brings the voice in, behind its compressor.
  let arriving=preview?.start.arriving||null, hush=false, come=1;

  if (F) {
    const send=hit;

    hit=(name,bus,level,...rest)=>{
      if (hush && (bus===0 || bus>=4)) {
        return;
      }

      if (come<1 && bus>=4) {
        const [from,by]={4:[.55,.5],5:[.3,1],6:[.2,1],7:[.45,.6]}[bus]||[1,1];
        level*=from+(1-from)*Math.min(1,come/by);
      }

      send(name,bus,level,...rest);
    };
  }

  // stage 7: how the studio vocal is used around the build and the drop.
  const V=initial.stages?.vocals!==false;

  const qualities={
    m7:[0,3,7,10],
    m9:[0,3,7,10,14],
    m11:[0,3,7,10,14,17],
    madd9:[0,3,7,14],
    maj7:[0,4,7,11],
    maj9:[0,4,7,11,14],
    six:[0,4,7,9,14],
    add9:[0,4,7,14],
    dom:[0,4,7,10],
    dom9:[0,4,7,10,14],
    sus:[0,5,7,10,14]
  };

  // each chord is [semitones above the tonic, quality]. the first list is for minor keys (Minor, Dorian, Phrygian), the second for major ones.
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
    ],[[[0,'maj9'],[0,'maj9'],[0,'maj9'],[0,'maj9']],[[0,'six'],[0,'six'],[0,'six'],[10,'add9']],[[0,'dom9'],[0,'dom9'],[0,'dom9'],[5,'six']]]],
    // one shape moved in parallel, the stab of a sampled chord.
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
    // chords change over a bass that stays on the tonic.
    Pedal:[[
      [[0,'m9'],[0,'m9'],[10,'add9'],[0,'m9']],
      [[0,'m7'],[0,'m7'],[3,'add9'],[5,'m7']],
      [[0,'m9'],[0,'m9'],[5,'m7'],[5,'m7']],
      [[0,'m7'],[10,'add9'],[5,'m7'],[0,'m7']],
      [[0,'m11'],[8,'maj7'],[10,'add9'],[0,'m11']]
    ],[[[0,'add9'],[0,'add9'],[5,'six'],[0,'add9']],[[0,'maj9'],[10,'add9'],[5,'maj7'],[0,'maj9']],[[0,'six'],[7,'sus'],[5,'maj7'],[0,'six']]]]
  };

  // which four notes of a chord the hands take. inversion and octave are then chosen for the smallest movement from the last chord.
  const voicings={
    rootless:q=>q.length>4?[q[1],q[2],q[3],q[4]]:[q[1],q[2],q[3],q[0]+12],
    shell:q=>q.length>4?[q[0],q[1],q[3],q[4]]:q.slice(0,4),
    quartal:q=>q[1]===3?[5,10,15,19]:q[1]===5?[0,5,10,14]:[4,9,14,19]
  };

  const hands={
    Deep:['rootless','quartal','rootless'],
    Piano:['shell','rootless'],
    Afro:['shell','quartal'],
    Garage:['rootless','shell'],
    Tech:['shell','quartal'],
    Acid:['shell'],
    Coast:['rootless','shell'],
    Disco:['rootless','shell'],
    Latin:['shell'],
    Melodic:['shell','rootless'],
    Bass:['shell']
  };

  // bass lines whose intervals are the tune: they keep them before the drop too, and no weak note is changed.
  const figured=()=>['Octave','Tumbao','Gallop','Talk'].includes(s.bass_pattern);
  // the styles whose percussion is congas.
  const congas=()=>['Afro','Coast','Latin'].includes(s.profile);

  function harmonise(result,last,state) {
    const major=['Major','Mixolydian'].includes(s.scale);
    const book=(books[s.harmony]||books.Soul)[major?1:0];
    let chosen=mix_seed(state^0x51ed27)%book.length;

    if (last?.book===chosen && book.length>1) {
      chosen=(chosen+1)%book.length;
    }

    const kind=hands[s.profile]||hands.Deep, voicing=voicings[kind[mix_seed(state^0x7a3)%kind.length]];
    result.book=chosen;
    result.bars=voice_bars(book[chosen],voicing,chord_before(last));
    return result;
  }

  // the mode keeps its own colour: Dorian's major IV, Phrygian's flat II in place of a dominant, Mixolydian's flat VII.
  function colour([semis,name]) {
    if (s.scale==='Dorian' && semis===5 && name[0]==='m') {
      name='dom9';
    }

    if (s.scale==='Phrygian' && semis===7) {
      semis=1;
      name='maj7';
    }

    if (s.scale==='Mixolydian') {
      if (!semis && name.startsWith('maj')) {
        name='dom9';

      } else if (semis===7) {
        semis=10;
        name='add9';
      }
    }

    return [semis,name];
  }

  function voice_bars(list,voicing,before) {
    const circle=J && s.harmony!=='Parallel', options=[];
    let prev, shape;

    const bars=list.map(chord=>{
      const [semis,name]=colour(chord);
      const root=s.tonic+semis, tones=voicing(qualities[name]);
      let notes;

      if (s.harmony==='Parallel' && shape) {
        notes=shape.map(n=>n+semis-shape.semis);
        while(notes[3]>78) notes=notes.map(n=>n-12);
        while(notes[0]<50) notes=notes.map(n=>n+12);

      } else {
        const pcs=[...new Set(tones.map(t=>(root+t)%12))].sort((a,b)=>a-b);
        const ways=[];
        let cost=Infinity;

        for(let i=0;i<pcs.length;i++) {
          for(const oct of [48,60]) {
            const c=pcs.map((_,k)=>oct+pcs[(i+k)%pcs.length]+(i+k>=pcs.length?12:0));

            if (c[0]<50 || c[c.length-1]>77) {
              continue;
            }

            let score=Math.abs(c[0]-55)*0.65+Math.abs(c[c.length-1]-67)*0.45;

            if (c[1]-c[0]<3) {
              score+=3;
            }

            ways.push([c,score]);

            if (prev) {
              score+=travel(c,prev);
            }

            if (score<cost) {
              notes=c;
              cost=score;
            }
          }
        }

        options.push(ways);
      }

      if (!shape) {
        shape=notes.slice();
        shape.semis=semis;
      }

      prev=notes;
      // the nearest scale degree, for the parts that still think in degrees.
      let degree=0;

      for(let d=1;d<7;d++) {
        if (Math.abs(scales[s.scale][d]-semis)<Math.abs(scales[s.scale][degree]-semis)) {
          degree=d;
        }
      }

      return {degree,notes,root:root_midi(s.harmony==='Pedal'?s.tonic:root),semis,quality:name};
    });

    if (circle) {
      voice_circle(options,before).forEach((notes,i)=>{ bars[i].plain=bars[i].notes;bars[i].notes=notes; });
    }

    return bars;
  }

  function travel(a,b) {
    let sum=0;
    for(let k=0;k<a.length;k++) sum+=Math.abs(a[k]-b[k]);
    return sum;
  }

  // the voicings, one [notes, cost] of each bar's options, that travel least all the way round. before: the chord they set out from.
  function voice_circle(options,before) {
    let best, low=Infinity;

    for(const [first,start] of options[0]) {
      let paths=[{cost:start+(before?travel(first,before):0),notes:[first]}];

      for(const ways of options.slice(1)) paths=ways.map(([notes,own])=>{
        let from, least=Infinity;

        for(const path of paths) {
          const cost=path.cost+travel(notes,path.notes.at(-1));

          if (cost<least) {
            least=cost;
            from=path;
          }
        }

        return {cost:least+own,notes:[...from.notes,notes]};
      });

      for(const path of paths) {
        const cost=path.cost+travel(first,path.notes.at(-1));

        if (cost<low) {
          low=cost;
          best=path.notes;
        }
      }
    }

    return best;
  }

  // the next pitch of the scale above (steps > 0) or below a note.
  function scale_step(midi,steps) {
    const in_scale=n=>scales[s.scale].includes(((n-s.tonic)%12+12)%12);

    for(let left=Math.abs(steps);left>0;left--) {
      do midi+=Math.sign(steps); while(!in_scale(midi));
    }

    return midi;
  }

  // the hook as one two-bar unit of a phrase hears it.
  // before the drop only its opening cell is played.
  // units 2 and 4 of a phrase change one thing, and unit 4 a second thing: the last note moves, a note shifts a sixteenth, a note is left out, or the last note leaps.
  let hook_key='', hook_plan=null;

  function hook(unit_index,whole) {
    const key=groove+':'+unit_index+':'+whole+':'+idea.rhythm.join()+':'+idea.motif.join();

    if (key===hook_key) {
      return hook_plan;
    }

    hook_key=key;
    const rhythm=idea.rhythm.slice();
    const degree=idea.written ? idea.motif.slice() : rhythm.map((_,h)=>s.melody==='Chants' && h%4<2 ? idea.motif[0] : idea.motif[h%idea.motif.length]);

    if (!whole) {
      rhythm.length=Math.min(rhythm.length,3+hash(810+groove,0)%2);
      degree.length=rhythm.length;
    }

    const change=(kind,salt)=>{
      const n=rhythm.length;

      if (kind===0) {
        degree[n-1]+=hash(salt,1)%2?1:-1;

      } else if (kind===1) {
        const j=1+hash(salt,2)%Math.max(1,n-2), to=rhythm[j]+(hash(salt,3)%2?1:-1);

        if (j<n && to>rhythm[j-1] && to<(rhythm[j+1]??32)) {
          rhythm[j]=to;

        } else {
          degree[n-1]+=1;
        }

      } else if (kind===2) {
        if (n>3) {
          const j=1+hash(salt,4)%(n-2);
          rhythm.splice(j,1);
          degree.splice(j,1);

        } else {
          degree[n-1]-=1;
        }

      } else {
        degree[n-1]+=hash(salt,5)%2?2:-2;
      }
    };

    const first=hash(820+groove,1)%4;

    if (unit_index===1 || unit_index===3) {
      change(first,830+groove);
    }

    if (unit_index===3) {
      change((first+1+hash(821+groove,2)%3)%4,840+groove);
    }

    return hook_plan={rhythm,degree};
  }

  let touch=seed^0x1827ac1;

  function human() {
    touch=(Math.imul(touch,1664525)+1013904223)>>>0;
    return touch/4294967296;
  }

  function variation() { return 0.91+human()*0.14; }
  let revision=0, groove=1, step=0, phrase=0, section=loop_bars?'Hook':'Groove', restore=false;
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

  function root_midi(pc) { return 29 + ((pc-29)%12+12)%12; }

  // choose a compact inversion that keeps common tones near their last voices.
  function voiced(degree,prev,colour) {
    const root=pitch(degree);
    const parallel=s.harmony==='Parallel';
    const shape=parallel ? [root,root+3,root+7,root+10] :(colour && pitch(degree+8)-root===14 ? [2,4,6,8] : [0,2,4,6]).map(i=>pitch(degree+i));
    const notes=shape.map(pc=>pc%12).sort((a,b)=>a-b);
    let best, cost=Infinity;

    for(let i=0;i<4;i++) {
      for(const oct of [48,60]) {
        const c=notes.map((_,k)=>oct+notes[(i+k)%4]+(i+k>=4?12:0));

        if (c[0]<51 || c[3]>76) {
          continue;
        }

        let score=Math.abs(c[0]-55)*0.65 + Math.abs(c[3]-67)*0.45;

        if (prev) {
          for(let k=0;k<4;k++) score+=Math.abs(c[k]-prev[k]);
        }

        if (c[1]-c[0]<3) {
          score+=3;
        }

        if (score<cost) {
          best=c;
          cost=score;
        }
      }
    }

    return best;
  }

  function compose(last) {
    const prog=pick(progressions[s.harmony],last?.prog);
    const keep_bass=last && random()<0.48;
    const line=keep_bass?last.line:pick(bass[s.bass_pattern],last?.line);
    const rhythm=last && !keep_bass?last.rhythm:pick(riffs[s.melody],last?.rhythm);
    const motif=memory.length===3 && groove%4===0 ? memory[0] : pick(contours,last?.motif);
    memory.push(motif);

    if (memory.length>3) {
      memory.shift();
    }

    const stab=pick(chords[s.profile],last?.stab);
    const lead=pick(palettes[s.instrument] || [s.instrument],last?.lead);
    const colour=random()<0.8;
    let last_notes;

    const bars=prog.map((degree,index)=>{
      const notes=voiced(degree,last_notes,colour && (index%2===0 || degree===prog[index-1]));
      last_notes=notes;
      return {degree,notes,root:root_midi(pitch(s.harmony==='Pedal'?0:degree))};
    });

    const sequence=bass_notes(line,random);
    const result={prog,line,rhythm,motif,stab,lead,bars,sequence,turn:pick([2,4,6,7]),percussion:random()};

    if (!H) {
      return result;
    }

    harmonise(result,last,seed);
    return W?write(result,last,keep_bass):result;
  }

  // where a note of the lead sounds over a chord. an exposed one, or one that rubs against the chord, moves to the nearest chord note.
  function settle(key,bar,exposed) {
    const pc=key%12, root=(H?s.tonic+bar.semis:pitch(bar.degree))%12;
    const rubs=pc=>bar.notes.some(n=>[1,11].includes((pc-n%12+12)%12));

    if (!exposed && !rubs(pc)) {
      return key;
    }

    let dist=99, best=key;

    // the root is no place to go when the chord holds the seventh just below it.
    for(const n of W && rubs(root)?chord_of(bar):[...chord_of(bar),root]) {
      const cand=n+12*Math.round((key-n)/12);

      if (Math.abs(key-cand)<dist) {
        dist=Math.abs(key-cand);
        best=cand;
      }
    }

    return best;
  }

  // votes since this track began (taste.js). each new groove is written with them. the beat and the groove that plays keep the taste they came with.
  let voted;

  function write(result,last,keep_bass) {
    const major=['Major','Mixolydian'].includes(s.scale), kind=hands[s.profile]||hands.Deep;
    const voicing=voicings[kind[mix_seed(seed^0x7a3)%kind.length]];

    const kit={
      state:seed,
      groove,
      last,
      line:keep_bass?last.line:null,
      loop:!!plan_of()?.loop,
      book:(books[s.harmony]||books.Soul)[major?1:0],

      tones:chord=>{
        const [semis,name]=colour(chord), root=s.tonic+semis;
        return [...new Set([root%12,...voicing(qualities[name]).map(t=>(root+t)%12)])];
      },

      bars:list=>{ const bars=voice_bars(list,voicing,chord_before(last)); return plan_of()?.loop?bars.map((_,i)=>bars[i%2]):bars; },
      land:(d,bar,exposed)=>{ const raw=pitch(d)+60; return {raw,key:settle(raw,bar,exposed || s.harmony==='Parallel')}; },

      degree:midi=>{
        let best=0;

        for(let d=-14;d<28;d++) {
          if (Math.abs(pitch(d)+60-midi)<Math.abs(pitch(best)+60-midi)) {
            best=d;
          }
        }

        return best;
      },

      bass:bass[s.bass_pattern],
      stabs:chords[s.profile],
      riffs:riffs[s.melody],
      contours
    };

    const song=write_song(voted===undefined?s:{...s,taste:voted},kit), sign=X?{sign:write_drop(s,{...kit,parts:song})}:null;

    if (Q && sign) {
      sign.sign.over=write_over({...kit,parts:song},sign.sign.bars);
    }

    let state=mix_seed(seed^0x3c6ef);
    const draw=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
    return {...result,...song,...sign,sequence:keep_bass?last.sequence:bass_notes(song.line,draw)};
  }

  function bass_notes(line,draw) {
    const choose=values=>values[Math.floor(draw()*values.length)];

    const riff=s.bass_pattern==='Talk'?choose([[0,0,12,0,-2],[0,12,0,3,0],[0,0,3,0,-2],[0,0,7,0,10],[0,12,10,0,3]]):null;

    const sequence=line.map((pattern,b)=>pattern.map((pos,i)=>{
      if (s.bass_pattern==='Octave') {
        return {interval:pos%2 || pos%4===2?12:0,accent:pos%2===0,slide:false};
      }

      if (s.bass_pattern==='Tumbao') {
        return {interval:pos===6?7:pos===10?12:0,accent:pos!==3 && pos!==10,slide:false};
      }

      if (s.bass_pattern==='Gallop') {
        return {interval:b && pos===7 || i===pattern.length-1 && b && draw()<.5?12:0,accent:pos%4===2,slide:false};
      }

      if (riff) {
        return {interval:riff[(i+2*b)%riff.length],accent:i===0 || pos%4===2,slide:false};
      }

      const seq=s.bass_pattern==='Sequence', locked=s.bass_pattern==='Locked', strong=i===0 || pos%4===(locked?0:2);

      // identical first and second acid bars are varied through the filter.
      if (seq) {
        return {interval:i===0?0:choose([0,0,0,12,12,7,10,19,-5]),accent:draw()<0.32,slide:pattern[i+1]===pos+1 && draw()<0.57};
      }

      if (locked) {
        return {interval:pos%4 && (i===pattern.length-1 || draw()<.4)?choose([12,12,7]):0,accent:strong,slide:false};
      }

      const lift=i>0 && (pos===7 || (b && i===pattern.length-1) || draw()<0.14);
      let interval=lift ? choose([12,12,7,-5]) : 0;

      // give a two-bar answer a definite contour. the organ's octave pop falls back on the next hit. a rolling sub takes a shorter excursion.
      if (s.bass_pattern==='Shuffle' && b && i<3) {
        interval=i===1?12:0;
      }

      if (s.bass_pattern==='Roll' && pos===10 && !b && !interval) {
        interval=12;
      }

      if (s.bass_pattern==='Bounce' && i===pattern.length-1 && !b && !interval) {
        interval=7;
      }

      return {interval,accent:strong,slide:false};
    }));

    if (s.bass_pattern==='Sequence') {
      sequence[1]=sequence[0];
    }

    return sequence;
  }

  // variations are offsets from the unedited composition. they neither consume future composition draws nor accumulate when a user goes back.
  function counts() {
    return {bass:bass[s.bass_pattern].length,chords:chords[s.profile].length,lead:contours.length};
  }

  function remix(base) {
    const v=s.variants||{};
    const rotate=(pool,current,n)=>pool[(pool.indexOf(current)+n)%pool.length];
    const result={...base};

    if (v.bass) {
      result.line=rotate(bass[s.bass_pattern],base.line,v.bass);
      let state=mix_seed(s.seed^Math.imul(v.bass,0x53a31));

      result.sequence=bass_notes(result.line,()=>{
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        return state/4294967296;
      });
    }

    if (v.chords) {
      result.stab=rotate(chords[s.profile],base.stab,v.chords);
    }

    if (v.lead) {
      result.rhythm=rotate(riffs[s.melody],base.rhythm,v.lead);
      result.motif=rotate(contours,base.motif,v.lead);

      if (base.written) {
        result.written=false;
      }
    }

    return result;
  }

  let base=preview?null:compose();
  // an exported live loop uses the actual groove, including manual variations and the current lead. the full performance always starts at the seed.
  let idea=preview?.start.idea || (loop_bars && initial.loop_idea) || remix(base);
  const loop_touch=touch;
  // keep the phrase downbeat and sparse edits, never a queue of future hits on the audio thread.
  // the UI replays that snapshot with this same score.
  // snapshots are immutable so a later edit cannot rewrite an earlier beat.
  let chart=null, chart_id=0, edit=null, edit_index=0, config_dirty=false;
  let vocal_cue=!!preview?.start.vocal_cue;
  // the score is the control panel's music.
  // it does not decide when to change track or what comes next: whoever operates the panel does, a person or a mode (modes.js), and both use control() and nothing else. ahead: a change of track announced some bars in advance, or null.
  // the four-bar mix into it is replayed from a chart, so a preview needs no operator. operator: the mode seated at the panel, called on each bar line.
  let ahead=null, operator=null, on_bar=false, transition=preview?.start.transition;
  // opened: the set's staged opening is over, or this track was mixed in under the one before it and its bass lands on bar 1. early: the track is too short for a late drop, so its break has been brought forward.
  let opened=!!preview?.start.opened, early=!!preview?.start.early, room=preview?.start.room??Infinity;
  const orders=new Map();
  const fresh_voice=()=>({turn:-1,clock:-1,wait:0,since:99});
  let vocal_state=preview?{...preview.start.vocal_state}:fresh_voice();

  if (preview) {
    ({touch,section,hold,move,fill}=preview.start);
    phrase=preview.phrase;
    groove=preview.groove;
  }

  function capture(local) {
    if (!local) {
      // the note display replays this record, so it carries the stage with it.
      const config=D||G||H||V||F||K||C||A?{...s,stages:initial.stages}:{...s};
      const start={config,idea,touch,section,hold,move,fill,vocal_cue,transition,vocal_state:{...vocal_state}};

      if (D) {
        start.opened=opened || step>=128;
        start.early=early;
        start.room=room;
      }

      if (arriving) {
        start.arriving=arriving;
      }

      if (K) {
        start.sung=sung_spans.map(span=>({avoid:span.avoid,from:span.from-ticks,to:span.to-ticks}));
      }

      chart={id:++chart_id,phrase,groove,config,start,edits:[]};

    } else if (edit) {
      // at most one change per sixteenth. slider drags record only the last value used to make notes. no audio buffers or effect automation.
      const config={...s};
      const point={step:local,hold,move,fill,...edit};
      chart={...chart,id:++chart_id,config,edits:[...chart.edits,point]};
    }

    edit=null;
    config_dirty=false;
  }

  function replay(local) {
    const point=preview.edits[edit_index];

    if (point?.step!==local) {
      return;
    }

    edit_index++;

    if (point.vocal_cue) {
      vocal_cue=true;
    }

    if ('transition' in point) {
      transition=point.transition;
    }

    ({hold,move,fill}=point);

    if (point.idea) {
      idea=point.idea;
      s=point.config;
      update_grid();
      replan();

    } else if (point.live) {
      s={...s,...point.live};

      if ('grid' in point.live) {
        update_grid();
      }

      replan();
    }
  }

  function remember() {
    previous.push({idea:base,config:{...s,mix:{...s.mix}}});

    if (previous.length>32) {
      previous.shift();
    }
  }

  function begin(old,develop=false) {
    groove++;
    // with the form stage an even pass develops the idea it already has. drops that come often make short passes, so there the idea lasts four.
    const passes=['Often','Constant'].includes(every())?4:2;

    if (!(F && develop && groove%passes!==1)) {
      base=compose(old);
    }

    idea=remix(base);
    phrase=1;
    step=0;
    section=D && F && develop && section_order()[1] || 'Hook';
    move=fill=false;
    jump=null;
  }

  function change() {
    // mix: bring the new track in as a DJ would, from its first bar and under the one that is playing. track_bars: how long it will run, when known, so its drop can be placed to fit. echo: report the config that landed.
    const {config,id,restart,stored,mix,track_bars,echo,swapped}=pending;
    pending=null;

    // the form stage hands the engine the track that is ending, as a record it can keep playing from this bar: held in its section, or in its groove if it was in a breakdown.
    const leaving=F && mix ? {phrase,groove,step:step%128,edits:[],start:{
      config:{...s,stages:initial.stages},
      idea,
      touch,
      section:section==='Break'||section==='Build'?'Groove':section,
      hold:true,
      move:false,
      fill:false,
      vocal_cue:false,
      transition:null,
      vocal_state:{...vocal_state},
      opened:true,
      early,
      room
    }} : null;

    const fresh=restart || ['profile','scale','tonic','seed','harmony','bass_pattern','melody'].some(key=>s[key]!==config[key]);

    if (fresh && !stored) {
      remember();
    }

    if (!stored && (restart || s.seed!==config.seed)) {
      voted=undefined;
    }

    if (s.seed!==config.seed || stored) {
      seed=mix_seed(config.seed);
      touch=seed^0x1827ac1;
    }

    if (!fresh && s.instrument!==config.instrument) {
      const sounds=palettes[config.instrument] || [config.instrument];
      base={...base,lead:sounds.includes(base.lead)?base.lead:sounds[0]};
    }

    operator?.changed(config,fresh || config.bpm!==s.bpm);
    s=config;
    update_grid();
    revision=id;
    apply(s,fresh,fresh?leaving:null);

    if (fresh) {
      arriving=leaving?{bpm:leaving.start.config.bpm,name:leaving.start.config.base}:null;
      vocal_state=fresh_voice();
      memory=[];

      if (mix) {
        groove=1;
        phrase=step=0;
        section='Groove';
        move=fill=vocal_cue=false;
        jump=null;
        base=compose();
        idea=remix(base);
        restore=!!echo;
        opened=true;
        protect(track_bars??Infinity);

      } else if (stored) {
        base=stored;
        idea=remix(base);
        restore=true;
        groove++;
        phrase=1;
        step=0;
        section='Hook';

      } else {
        begin();
      }

    } else {
      idea=remix(base);
      edit={idea,config:{...s}};
      replan();
    }

    if (swapped) {
      restore=true;
    }
  }

  // the drop controls.
  // they belong to the "drop" stage, and the ones that change the form also need the "form" stage.
  // the form and the drops know which parts of the mixer are turned off: a style without chords has no use for a drop made of them.
  const has=(part,least=1)=>!F || (s.mix?.[part]??83)>=least;
  const power=()=>(s.drop_power??70)/100;
  const every=()=>D && F && s.drop_every || 'Normal';
  const drop_length=()=>!D || !F ? 8 : +s.drop_bars || (s.energy<46?8:16);

  // the kind of drop a groove gets. left on Auto each style has three it suits, and takes them in turn.
  function drop_style(g=groove) {
    if (s.drop_style && s.drop_style!=='Auto') {
      return s.drop_style;
    }

    // a calm style is made of its chords and pads, so its drop brings those.
    const kinds=s.energy<46?!F?['Rolling','Anthem','Classic']:has('pad',70)?['Anthem','Slam']:['Rolling','Anthem','Slam']:{
      Deep:['Slam','Rolling','Bassline'],
      Piano:['Anthem','Slam','Stutter'],
      Afro:['Drums','Slam','Anthem'],
      Coast:['Anthem','Slam','Drums'],
      Garage:['Stutter','Slam','Bassline'],
      Tech:['Bassline','Slam',Z?'Rolling':'Fake-out'],
      Acid:['Slam','Rolling','Half-time'],
      Disco:['Slam','Stutter','Anthem'],
      Latin:['Anthem','Drums','Slam'],
      Melodic:['Anthem','Slam','Rolling'],
      Bass:['Bassline','Slam','Half-time']
    }[s.profile]||['Slam','Anthem','Bassline'];

    if (F) {
      const fits=kinds.filter(kind=>(kind!=='Anthem' && kind!=='Stutter' || has('chords',40)) && (kind!=='Drums' || has('perc',40)));
      return fits.length?fits[(g-1+choice(41,fits.length))%fits.length]:'Bassline';
    }

    return kinds[(g-1+choice(41,kinds.length))%kinds.length];
  }

  function record_order(g) {
    const often=every(), mixed=!!arriving && g===1;
    const {again}=plans[s.base];
    let order=often==='Constant' && g>1?['Groove','Break','Drop']:often==='Constant' || often==='Often'?['Groove','Break','Drop','Dub']:g%2===0?again:form_of(g).order;

    // mixed in, its parts arrive over a phrase of groove before anything else.
    if (mixed && order[1]==='Break') {
      order=['Groove','Hook',...order.slice(1)];
    }

    // the lengths set by hand go for every breakdown and every drop.
    const long={Break:+s.drop_build/8||0,Drop:s.drop_bars && +s.drop_bars?Math.max(1,+s.drop_bars/8):0};
    order=order.flatMap((name,i)=>!long[name]?[name]:order[i-1]===name?[]:Array(long[name]).fill(name));
    const rest=()=>{ const out=order.filter(name=>name!=='Break' && name!=='Drop'); return out.length>2?out:[out[0],'Hook','Dub','Response']; };

    if (often==='None' || often==='Rare' && g%2===0) {
      return rest();
    }

    if (g===1 && room<Infinity) {
      // a track that will be left early: a shorter way to its drop, or none.
      const at=()=>order.indexOf('Drop');
      while(at()*8+16>room && order[at()-2]==='Break') order=order.filter((_,i)=>i!==at()-1);
      // the drop may be the last phrase if that leaves the way to it whole.
      while(at()>(mixed?3:2) && (at()*8+8>room || at()>3 && at()*8+16>room)) order=order.filter((_,i)=>i!==at()-2);

      // with no room for a drop the hook is what the track is for.
      if (at()*8+8>room) {
        const out=rest();
        return out[1]==='Hook'?out:[out[0],'Hook',...out.slice(1)];
      }

      // a second drop needs time to play, or its breakdown stays out too.
      const next=order.indexOf('Break',at()), land=order.indexOf('Drop',next);

      if (next>0 && (land<0 || land*8+12>room)) {
        order=[...order.slice(0,next),'Hook','Dub','Response','Hook','Lift'];
      }
    }

    if (room<Infinity) {
      // nor does any later breakdown start that has no time left for its drop.
      let from=0;
      for(let k=1;k<g;k++) from+=(section_order(k).length-1)*8; // only the first pass plays its opening.
      const late=order.findIndex((name,i)=>name==='Break' && order[i-1]!=='Break' && from+i*8<room && from+order.indexOf('Drop',i)*8+8>room);

      if (late>0) {
        order=[...order.slice(0,late),'Hook','Dub','Response','Hook','Lift'];
      }
    }

    return order;
  }

  function section_order(g=groove) {
    if (plan_of() && s.arrangement===presets[s.base].arrangement) {
      const key=['record',s.base,s.seed,g,!!arriving,room,s.drop_every,s.drop_bars,s.drop_build].join();

      if (orders.size>16) {
        orders.clear();
      }

      if (!orders.has(key)) {
        orders.set(key,record_order(g));
      }

      return orders.get(key);
    }

    const auto=s.energy>=72?'Drops':s.energy<46?'Drift':'Auto';
    const name=s.arrangement==='Auto'?auto:s.arrangement, forms=X?[sections[name][0],...more_forms[name]]:sections[name];
    const form=forms[(g-1+(X?choice(61,forms.length):0))%forms.length];
    const brief=early && g===1;

    // a track that will be left early brings its drop forward: after the hook, or with half a minute, where there is no room for one, not at all.
    // without the form stage the last four bars are mixed over, so a track of about a minute drops straight after its opening groove.
    const hurried=(order=form)=>{
      const rest=order.filter(name=>name!=='Break' && name!=='Drop');
      return room<24?rest:room<40 && !F?[rest[0],'Break','Drop',...rest.slice(1)]:[rest[0],rest[1],'Break','Drop',...rest.slice(2)];
    };

    if (!F) {
      return brief?hurried():form;
    }

    const key=[s.seed,g,early,room,s.energy,s.arrangement,s.profile,s.drop_every,s.drop_bars,s.drop_build].join();

    if (orders.has(key)) {
      return orders.get(key);
    }

    if (orders.size>16) {
      orders.clear();
    }

    // the second pass goes almost straight to its breakdown and bigger drop.
    const often=every();
    let order=often==='Constant' && g>1 ? [form[0],'Break','Drop'] :often==='Constant' || often==='Often' ? [form[0],form[1],'Break','Drop'] :g%2===0 ? [form[0],'Hook','Break','Drop','Lift','Dub'] : brief ? hurried() : form;

    if (often==='None' || often==='Rare' && g%2===0) {
      order=order.filter(name=>name!=='Break' && name!=='Drop');

    } else if (g===1 && room<40) {
      order=hurried(order);
    }

    // the main breakdown is 16 bars, or 24 in a slow style that has played three phrases first.
    // the second pass keeps its short one, and so do drops that come often.
    // a build-up length set by hand goes for all.
    const at=order.indexOf('Break');
    let extra=D && +s.drop_build ? +s.drop_build/8-1 : g%2===0 || brief || ['Often','Constant'].includes(often) ? 0 :at>=3 && (s.energy<46 || ['Deep','Coast'].includes(s.profile)) ? 2 : 1;

    if (brief) {
      while(extra && (at+1+extra)*8+16>room) extra--;
    }

    if (at>=0 && extra) {
      order=[...order.slice(0,at),...Array(extra).fill('Break'),...order.slice(at)];
    }

    // a long drop is several phrases of it, as many as the track has room for.
    const land=order.indexOf('Drop');
    let more=Math.max(1,drop_length()/8)-1;

    if (g===1) {
      while(more && (land+1+more)*8+8>room) more--;
    }

    if (land>=0 && more) {
      order=[...order.slice(0,land),...Array(more).fill('Drop'),...order.slice(land)];
    }

    orders.set(key,order);
    return order;
  }

  // where a section named by a cue or a build is in the form: the next one from here, else the first.
  // a form without drops has no place for them, and stays where it is.
  function place(name) {
    const order=section_order();
    let i=order.indexOf(name,phrase);

    if (i<0) {
      i=order.indexOf(name);
    }

    while(i>0 && order[i-1]===name) i--;
    return i<0?phrase:i;
  }

  // the form changed under the phrase that is playing. find it again.
  function replan() {
    if (!D || !F) {
      return;
    }

    const order=section_order(), name=section==='Build'?'Break':section;

    if (order[phrase]===name) {
      return;
    }

    const spots=order.map((x,i)=>x===name?i:-1).filter(i=>i>=0);
    phrase=spots.length?spots.reduce((best,i)=>Math.abs(i-phrase)<Math.abs(best-phrase)?i:best):Math.max(0,Math.min(phrase,order.length-1));
  }

  // bars until the next drop lands and the groove it belongs to, or null when none is planned.
  function drop_ahead(b) {
    if (section==='Break' || section==='Build') {
      let i=phrase;
      while(long_break_at(i)) i++;
      return {bars:(i-phrase+1)*8-b,groove};
    }

    if (hold) {
      return null;
    }

    let bars=-b;

    for(let g=groove,i=phrase;g<groove+3;g++,i=1) {
      const order=section_order(g);
      let from=i;

      if (g===groove && !move) {
        while(order[from]==='Drop') from++;
      }

      if (move && g===groove) {
        bars+=8;
        continue;
      }

      const at=order.indexOf('Drop',from);

      if (at>=0) {
        return {bars:bars+(at-i)*8,groove:g};
      }

      bars+=(order.length-i)*8;
    }

    return null;
  }

  // true while a breakdown phrase is followed by another one.
  const long_break_at=i=>F && section_order()[i]==='Break' && section_order()[i+1]==='Break';
  const long_break=()=>section==='Break' && long_break_at(phrase);

  // a track's last four bars are mixed over when the next one is announced.
  // a drop in the last phrase would be cut in half, so when the track is known to be that short (track_bars) the break follows the hook directly and the drop gets all eight bars plus a phrase after it.
  // decided once as the track starts so the form cannot change under it.
  function protect(bars) {
    early=false;
    room=bars;
    early=D && section_order().indexOf('Drop')*8+16>bars;
  }

  // read the next section without drawing a new musical idea. live cues can override this forecast. the build falls halfway through the break.
  function next_section() {
    if (jump) {
      return jump;
    }

    if (!hold && transition?.end===8 && section!=='Break') {
      return 'Groove';
    }

    if (section==='Break') {
      return long_break()?'Break':'Build';
    }

    if (move) {
      return 'Hook';
    }

    if (section==='Build') {
      return 'Drop';
    }

    if (section==='Drop' && section_order()[phrase+1]==='Drop') {
      return 'Drop';
    }

    if (hold) {
      return section==='Drop'?'Hook':null;
    }

    return section_order()[phrase+1]||(D && F && section_order(groove+1)[1])||'Hook';
  }

  function advance() {
    if (move) {
      remember();
      begin(base);
      return;
    }

    if (long_break()) {
      phrase++;
      return;
    }

    if (section==='Break'||section==='Build') {
      section='Drop';
      phrase=place('Drop');
      return;
    }

    if (section==='Drop' && section_order()[phrase+1]==='Drop') {
      phrase++;
      return;
    }

    if (hold) {
      if (section==='Drop') {
        section='Hook';
      }

      return;
    }

    const order=section_order();

    if (++phrase>=order.length) {
      remember();
      begin(base,true);
      return;
    }

    section=order[phrase];
  }

  // -- the drops -----------------------------------------------------------
  // what each kind of drop plays in place of the groove's own parts. all of it is written over the bar's chord, so it fits the song that is playing.
  const half_kick=Array.from('3000000000200000',Number), hit_kick=Array.from('3002002030020020',Number);
  const half_clap=Array.from('0000000030000000',Number);
  // the heads that bring the whole band in at once.
  const full_heads=['Slam','Anthem','Fake-out'];

  // two-bar riffs for the Bassline drop: step, chord tone, length.
  const drop_riffs=[
    [
      [[0,'r',2.6],[3,'r',.9],[6,'o',.9],[7,'r',1.6],[11,'b',1.4],[14,'t',1.4]],
      [[0,'r',2.6],[3,'r',.9],[6,'o',.9],[8,'r',1.8],[11,'f',1.2],[13,'s',.9],[14,'o',1.4]]
    ],
    [
      [[0,'r',1.4],[2,'r',.8],[3,'o',.8],[6,'r',1.6],[10,'s',1.2],[12,'r',1.6]],
      [[0,'r',1.4],[2,'r',.8],[3,'o',.8],[6,'r',1.6],[9,'t',.9],[10,'f',1.4],[14,'b',1.6]]
    ],
    [[[0,'r',4.6],[6,'r',.8],[7,'r',.8],[10,'o',1.6],[14,'r',1.4]],[[0,'r',4.6],[6,'r',.8],[7,'r',.8],[10,'f',1.6],[12,'t',.9],[14,'b',1.6]]],
    [
      [[0,'r',.9],[3,'r',.9],[4,'r',.9],[7,'o',.9],[10,'r',1.4],[13,'r',.8],[14,'s',1.2]],
      [[0,'r',.9],[3,'r',.9],[4,'r',.9],[7,'o',.9],[10,'t',1.4],[12,'r',.9],[14,'f',1.4]]
    ]
  ];

  // a bass note of the drop, {} for a rest, or null to leave the groove's own line playing. an acid line is the riff already and keeps its notes.
  function drop_bass(shape,head,bar,odd,p,b) {
    const tones=bar.notes.map(n=>((n-bar.root)%12+12)%12);
    const third=tones.includes(4)?4:tones.includes(3)?3:7, seventh=tones.includes(11)?11:tones.includes(10)?10:7;

    const note=(way,gate,level,accent=0)=>{
      let midi=bar.root+{r:0,o:12,f:7,t:third,s:seventh,b:seventh-12}[way];

      if (midi<28) {
        midi+=12;
      }

      return {midi,gate,level,accent};
    };

    const acid=s.bass_pattern==='Sequence';

    if (head==='Fake-out' && !b) {
      return p?{}:note('r',3.2,1.05);
    }

    if (head==='Half-time') {
      return p===0?note('r',8.6,1.08,.1):p===10?note(odd?'f':'r',5,1,.1):{};
    }

    if (head==='Drums') {
      return p?{}:note('r',b?2.8:6,1);
    }

    if (head==='Stutter' && odd) {
      return hit_kick[p]?note(p===14?'o':'r',1.1,1.02,.12):{};
    }

    if (shape==='Bassline' && !acid) {
      const found=(X && idea.sign?idea.sign.bass:drop_riffs[choice(43+groove,drop_riffs.length)])[odd].find(([q])=>q===p);
      return found?note(found[1],found[2],found[1]==='o'?.94:1.08,.14):{};
    }

    if (shape==='Rolling' && !acid) {
      return head && !b && !p?note('r',.9,1.08,.1):p%4?note(p===15 && odd?'o':p===7 && odd?'f':'r',.86,p%4===2?1:.82,p%4===2?.1:0):{};
    }

    return null;
  }

  // the chord strokes of a drop as {step: length}, or null for the groove's own stabs.
  function drop_chords(shape,head,b,split,odd) {
    if (shape==='Anthem') {
      return b%4===3?{0:5.6,6:3.6,10:1.8,12:1.8,14:1.8}:{0:5.6,6:5.6,12:3.8};
    }

    const first=head==='Slam' && !b || head==='Fake-out' && b===1;

    if (first) {
      return {...Object.fromEntries(idea.stab.filter(q=>q>4).map(q=>[q,2])),0:3.8};
    }

    if (head==='Fake-out' && !b) {
      return {0:2.6};
    }

    if (head==='Bassline') {
      return odd?{10:.9,13:.9}:!b?{0:1.4}:{};
    }

    if (head==='Rolling') {
      return b%2===0?{0:1.6}:{};
    }

    if (head==='Half-time') {
      return {0:8.4,10:5};
    }

    if (head==='Drums') {
      return b?{}:{0:3};
    }

    if (head==='Stutter') {
      const cells=[[0,1,2,4,6,7,8,10,11,12,14],[0,2,3,4,6,8,9,10,12,13,14],[0,1,3,4,6,7,9,10,12,13,14,15]];
      return odd?{0:1.6,3:1.2,6:1.2,8:1.6,11:1.2,14:1.2}:Object.fromEntries(cells[choice(47+groove,3)].map(q=>[q,.72]));
    }

    return null;
  }

  // what the panel shows: the drop that is playing, or the next one.
  function drop_report(b,drop,run,shape) {
    if (drop) {
      return {style:shape,bar:run*8+b+1,bars:drop_length()};
    }

    const next=drop_ahead(b);
    return next && {style:drop_style(next.groove),in:next.bars};
  }

  // whether the hook itself opens this groove's drop.
  // then the build ends on a short line in the gap.
  // otherwise the hook lands with its last word on the downbeat.
  function gapped_landing() {
    return s.delivery==='Hook' && groove%2===0 && ['Anthem','Slam','Half-time'].includes(drop_style());
  }

  // singing: the sixteenths of this bar a written line takes up. stab_answer: chord strokes in the rhythm of the hook, for a bar the singer leaves free.
  let vocal_events=[], singing={from:0,to:0}, stab_answer=null;

  // where this step lies: the bar of the phrase, the step of the bar and the beat it plays.
  function read_clock() {
    const local=step%128, b=local>>4, p=local%16, odd=b%2, grid=beats[odd];
    return {local,b,p,odd,grid};
  }

  // keep the cues of this bar for the page, or play them back in a preview.
  function report_step({p,b,local}) {
    if (!preview && !p) {
      if (vocal_cue) {
        (edit??={}).vocal_cue=true;
      }

      // store the plan relative to this eight-bar phrase. a manual skip, hold or cancellation updates only the as-yet-unplayed bars.
      const end=!F && ahead && !hold && ahead.bars+b<=11 ? ahead.bars+b : 0;

      if ((transition?.end||0)!==end || end && (transition?.name!==ahead.name || transition.mode!==ahead.mode)) {
        transition=end?{end,name:ahead.name,mode:ahead.mode,kit:ahead.kit,bpm:ahead.bpm,pattern:drum_pattern(ahead.profile)}:null;
        (edit??={}).transition=transition;
      }
    }

    if (preview) {
      replay(local);

    } else if (!local || edit) {
      capture(local);
    }
  }

  // what the arrangement asks of this step: the mix, the section and how hard it is played.
  function read_section({b,local,p}) {
    const mix_bars=transition?transition.end-b:0;
    const mixing=mix_bars>0 && mix_bars<=4;
    const bar=idea.bars[b%idea.bars.length];
    const long=long_break();
    const mixin=!!arriving && groove===1 && !phrase && step<128;
    hush=mixin;
    const entry=Z && !!arriving && groove===1 && phrase===1 && !['Break','Build','Drop'].includes(section);
    come=entry?local/128:1;

    if (section==='Break' && b>=4 && !long) {
      section='Build';
    }

    // a four-bar drop hands over to the groove halfway through its phrase.
    if (section==='Drop' && b>=4 && drop_length()===4) {
      section='Hook';
    }

    const build=section==='Build', quiet=section==='Break'||build;
    const peak=section==='Drop'||section==='Lift';
    const dub=section==='Dub', answer=section==='Response';
    const E=Math.min(1,s.energy/100+(peak?0.12:0));
    const intensity=E+(b-3.5)*0.018;
    // the swing setting is in milliseconds at the style's own tempo. with the groove stage it keeps that share of the beat at any tempo.
    const swing=p%2?s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1):0;
    const clock=groove*4096+phrase*128+local;
    const full=section!=='Groove' || b>=4;
    const afro=s.profile==='Afro', acid=s.profile==='Acid', tech=s.profile==='Tech';
    const end=!loop_bars && b===7 && (!hold || build);
    // arrived: this groove has reached its drop. opening: the first phrase of a set that did not come out of a transition. gap_at: the step of the last build bar where everything stops (beat 4, or beat 3 for a longer gap).
    const arrived=D && section_order().indexOf('Drop')>=0 && phrase>=section_order().indexOf('Drop') || D && section==='Drop';
    return {mix_bars,mixing,bar,long,mixin,entry,build,quiet,peak,dub,answer,E,intensity,swing,clock,full,afro,acid,tech,end,arrived};
  }

  // which drop this is, how it is shaped, and what carries a long breakdown.
  function read_drop({peak,b,long,quiet,build}) {
    // the second pass's drop and lift: the same idea with more on top. `run` counts the phrases of this drop before this one.
    const drop=section==='Drop';
    let run=0;

    if (D && drop) {
      for(const order=section_order();order[phrase]==='Drop' && order[phrase-run-1]==='Drop';) run++;
    }

    // again: not the first drop of the song, so it brings more than that did.
    let drops=0;

    if (Q && peak) {
      section_order().forEach((name,i,order)=>{
        if (i<=phrase && name==='Drop' && order[i-1]!=='Drop') {
          drops++;
        }
      });
    }

    const again=Q && peak && (drops>1 || groove%2===0), grown=again && plan_of()?.grow || [];
    const bigger=F && peak && (groove%2===0 || run>0 && power()>=.3 || again);
    // the shape of the drop.
    // its head, the first four bars (two of a four-bar drop), is where the kinds differ most.
    // then everything is in.
    // a drop of 32 bars lands a second time halfway.
    const shape=D && drop?drop_style():'', wave=run%2;
    const split=drop_length()===4?2:4;
    const head=shape && !wave && b<split?shape:'';
    const cut=head==='Fake-out' && !b;
    // what carries a long breakdown: the riff on the keys, the hand drums, the bass line under a closed filter, or pads and the hook's cell.
    // a style without a pad needs something else under the singer: its keys keep their rhythm, or the hand drums go on, or the bass line carries all of it and opens its filter through the build.
    const usual=!long && !(section==='Break' && plan_of()?.keep==='routine' && !loop_bars)?'':{Piano:'keys',Garage:'keys',Afro:'drums',Coast:'drums',Tech:'bass',Acid:'bass',Disco:'keys',Latin:'keys',Bass:'bass'}[s.profile]||'pads';
    const routine=!F || !quiet || has('pad',15)?usual:has('chords',40)?'keys':s.profile!=='Afro'?'bass':build?usual:'drums';
    // the harmony stage's own "has the drop happened": true in a loop and in a form that has no drop.
    const landed=!!loop_bars || !!plan_of()?.loop || section_order().indexOf('Drop')<0 || phrase>=section_order().indexOf('Drop');
    return {drop,run,grown,bigger,shape,wave,split,head,cut,routine,landed};
  }

  // the style's own plan: what opens the track, which parts rest and how the build ends.
  function read_plan({end,quiet,dub,mixin,drop,run,b,p}) {
    const starting=D && groove===1 && !phrase && section==='Groove' && !opened && step<128;
    const plan=loop_bars?undefined:plan_of(), opening=starting && !plan;
    // steady: the loop does not change from one round to the next. swept: the track opens under the opening filter. turn: the bar that takes parts away before the next phrase brings them back.
    const steady=!!plan?.loop, form=plan && starting?form_of(1):null, swept=!!form && !form.cold;
    const turn=!!plan && end && !quiet && !starting && !dub && !mixin;
    const gone=!plan || quiet || mixin?null:form?form.open:plan.out[drop && run%2?'Drop2':section];
    const away=(gone?gone[Math.floor(b*gone.length/8)]:'')+(turn?p>=8?plan.turn.toLowerCase():plan.turn.replace(/[A-Z]/g,''):'');
    const off=part=>away.includes(part);
    const thin=opening && b<2;
    const gap=!D?'breath':drop_style()==='Stutter'?'figure':drop_style()==='Fake-out'?'breath':['breath','half','figure'][power()>.8?1+choice(11+groove,2):choice(11+groove,s.energy<46?2:3)];
    // with the "flow" stage the silence before a drop is always one beat.
    const gap_at=!Z && gap==='half'?8:12;
    // filtered: a phrase whose whole loop starts behind a closed filter that opens up to its end.
    const filtered=!!plan?.filter?.includes(section) && !mixin && !starting;
    return {plan,opening,steady,form,swept,off,thin,gap,gap_at,filtered};
  }

  function arrange_song({written,mixing,b,bar,run,shape,bigger,opening,swept,mixin,plan,form,entry,long}) {
    if (written && !vocal_cue) {
      // the whole engine: one hook with replies, verses and cut-up riffs, written around the sections and the kind of drop.
      if (mixing) {
        vocal_events=[];
        vocal_state.busy=Math.max(0,(vocal_state.busy||0)-16);

      } else {
        const part=vocal_song(s,{
          section,
          b,
          bar,
          bars:idea.bars,
          turn:vocal_state.turn,
          repeat:vocal_state.repeat,
          groove,
          run,
          shape,
          bigger,
          opening:opening||swept,
          mixin,
          plan,
          starting:!form?'':form.cold?'Cold':'Open',
          entry,
          long,
          first:section_order()[phrase-1]!=='Break',
          chops:C,
          gapped:gapped_landing(),
          journey:travels(),
          late:s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1)
        },vocal_state);

        vocal_events=part.events;
        stab_answer=part.answer;
        const line=vocal_events.find(event=>!event[7].chop);
        const begins=part.from??line?.[0];

        if (begins!==undefined) {
          singing={from:singing.to>0?0:begins,to:Math.min(16,part.until)};
        }
      }

    } else {
      vocal_events=mixing && !vocal_cue?[]:vocal_plan(s,section,b,bar,loop_bars,vocal_cue,vocal_state,idea.bars);
    }
  }

  // without the whole engine: lines placed bar by bar.
  function arrange_lines({written,mixing,build,b,peak}) {
    if (V && !written && s.vocal==='Studio' && !loop_bars && !mixing && !vocal_cue) {
      const session=studio_set(s), map=recording_map();

      if (build && s.delivery!=='Sparse') {
        // the hook line is timed backwards from the drop, so that its last word starts on the downbeat. the bars before it have no voice.
        const id=session.call[vocal_state.turn%session.call.length], clip=map[id];
        const start=128-(recording_marks()[id]?.[0]??0), land_bar=Math.floor(start/16), at=Math.floor(start%16);
        const take={id,shift:session.shift,bpm:clip.bpm};

        if (b===land_bar) {
          vocal_events=[[at,clip.words,.46,0,clip.steps,(start%16-at)*15/s.bpm,.3,{...take,double:true}]];

        } else if (b>=4) {
          vocal_events=[];
        }

      } else {
        // hook lines are doubled where the track is full. the breakdown's phrase is the feature: a little louder, with a longer throw.
        vocal_events=vocal_events.map(event=>{
          const [, , level, , , , send, take]=event, next=event.slice();

          if (!take) {
            return event;
          }

          if (section==='Break') {
            next[2]=level*1.1;
            next[6]=Math.max(send,.85);

          } else if ((peak || section==='Hook') && voice_controls(s).double) {
            next[7]={...take,double:true};
          }

          return next;
        });
      }
    }
  }

  function arrange_chops({written,mixing,peak,answer,odd}) {
    // the chops stage.
    // in a bar the singer leaves free, syllables of the hook line play a two-bar rhythm: at the peaks, and in the hook and response of a style whose delivery is chops.
    // a slice is read at the line's own pitch, or a fourth, fifth or octave away.
    if (C && !written && s.vocal==='Studio' && !mixing && !vocal_cue && !vocal_events.length && (peak || s.delivery==='Chops' && (section==='Hook' || answer))) {
      const session=studio_set(s), id=session.call[0], clip=recording_map()[id], starts=recording_marks()[id]?.[4]||[];
      const free=16+vocal_state.wait*s.bpm/15;

      if (starts.length>1 && free<12) {
        const cells=[[0,3,6,10],[2,5,8,11,14],[0,3,8,11],[4,7,10,14],[0,6,8,14],[2,6,10,13]];
        const cell=cells[choice(801+groove+(odd?3:0),cells.length)], tune=[0,0,0,12,7,0,-5,0];
        const first=choice(811+groove,starts.length), late=s.swing/1000*(G?(presets[s.base]?.bpm||s.bpm)/s.bpm:1);

        vocal_events=cell.filter(q=>q>=free).map((q,k)=>[
          q,'chop',.2,0,Math.min(1.8,(cell[cell.indexOf(q)+1]??16)-q-.15),q%2?late:0,.22,
          {id,shift:session.shift,bpm:clip.bpm,chop:[starts[(first+[0,1,0,2,1,0][(k+odd)%6])%starts.length],tune[choice(821+groove+k+(odd?5:0),tune.length)]]}
        ]);
      }
    }
  }

  // on the bar line, arrange what the singer does in it.
  function start_bar({p,b,mixing,bar,run,shape,bigger,opening,swept,mixin,plan,form,entry,long,build,peak,answer,odd}) {
    if (p) {
      return;
    }

    if (!b) {
      vocal_state.turn++;
      vocal_state.repeat=section===vocal_state.section?vocal_state.repeat+1:0;
      vocal_state.section=section;
    }

    vocal_state.since++;
    vocal_state.clock++;
    const written=V && F && s.vocal==='Studio' && !loop_bars;
    stab_answer=null;

    if (written) {
      singing={from:0,to:Math.min(16,vocal_state.busy||0)};
    }

    arrange_song({written,mixing,b,bar,run,shape,bigger,opening,swept,mixin,plan,form,entry,long});

    if (written && vocal_cue && vocal_events.length) {
      const [at,,,,gate]=vocal_events.at(-1);
      vocal_state.busy=Math.max(0,at+gate-16);
      singing={from:at,to:Math.min(16,at+gate)};
    }

    arrange_lines({written,mixing,build,b,peak});

    // the harmonies stage: a line sung at a peak, or into the drop, is joined by a third above and a third below.
    if (A && s.vocal==='Studio' && voice_controls(s).harmony) {
      vocal_events=vocal_events.map(event=>{
        const take=event[7];
        return take && !take.thin && !take.chop && (written?take.lead && (peak || build || take.duet):peak || build && event[4]>8) ? [...event.slice(0,7),{...take,harmony:true}] : event;
      });
    }

    if (vocal_events.length) {
      const [at,,,,gate,lag]=vocal_events.at(-1);
      // reserve the entire performance plus half a beat of breath. track seconds to protect a live cue even if tempo changes under its tail.
      vocal_state.wait=(at+gate+2)*15/s.bpm+lag;
      vocal_state.since=0;
    }

    vocal_state.wait-=240/s.bpm;

    arrange_chops({written,mixing,peak,answer,odd});

    vocal_cue=false;
  }

  // the fill that ends this phrase, if there is one.
  function read_fill({end,quiet,intensity,E}) {
    // one fill per phrase end, rotating through the style's vocabulary. energy sets how loud it is. a cued fill or a move to the next groove is a roll.
    const fills={
      Deep:['hats','kickout','flam','roll'],
      Piano:['flam','roll','hats','kickout'],
      Afro:['conga','kickout','hats','run'],
      Coast:['conga','kickout','run','hats'],
      Garage:['flam','hats','kickout','roll'],
      Tech:['roll','hats','kickout','flam'],
      Acid:['roll','kickout','hats','flam'],
      Disco:['flam','hats','roll','kickout'],
      Latin:['run','conga','flam','kickout'],
      Melodic:['hats','kickout','roll','hats'],
      Bass:['roll','flam','kickout','hats']
    }[s.profile];

    const kind=!D || !end || quiet ? null : fill || move ? 'roll' :fills[(choice(7,4)+vocal_state.turn+groove)%4];
    const roll=D ? fill || kind==='roll' : fill || (end && (intensity>0.68 || move));
    // every second phrase the fill is the long one and starts half a bar early.
    const soft=.56+.52*E, big=kind && phrase%2===1;
    return {kind,roll,soft,big};
  }

  // on every beat, tell the page what is heard.
  function report_beat({filtered,p,mixing,mix_bars,local,mixin,b,bar,drop,wave,cut,run,shape,opening,swept,build,gap_at,entry,arrived,peak,long,bigger}) {
    if (p%4===0) {
      // fader and FX moves change the reported mix without invalidating notes.
      if (config_dirty) {
        chart={...chart,config:{...s}};
        config_dirty=false;
      }

      const fraction=mixing?(17-4*mix_bars+p/4)/16:0;
      // under the track before it, the new one moves from that tempo to its own.
      const along=local/128;
      const bpm=mixing?s.bpm+(transition.bpm-s.bpm)*fraction*fraction*(3-2*fraction):mixin?arriving.bpm+(s.bpm-arriving.bpm)*along*along*(3-2*along):s.bpm;

      beat({
        revision,
        section,
        next_section:next_section(),
        loop_idea:idea,
        score_state:chart,
        bar:b+1,
        beat:p/4,
        groove,
        move,
        hold,
        jump,
        fill,
        vocal_cue,
        lead:idea.lead,
        mixing:!!ahead && mixing,
        dj:operator?operator.report({hold,beat:p/4,mixing}):null,
        can_back:previous.length>0,
        restored:restore?s:null,
        voices_ready:ready?ready.length:null,
        bpm,
        scale:s.scale,
        tonic:s.tonic,
        root:(H?s.tonic+bar.semis:pitch(bar.degree))%12,
        bass:bar.root%12,
        notes:bar.notes,
        degree:bar.degree,
        harmony:s.harmony,
        ...(D||F?{stage:{
          ...(D?{power:power(),...(X?{full:1-Math.min(1,(s.mix?.pad??83)/80)}:null),landing:drop && !wave && !cut && b<4,drop:drop_report(b,drop,run,shape)}:null),
          opening:opening||swept,
          gap:build?gap_at:0,
          ...(Z?{flow:true}:null),
          ...(entry?{entry:come}:null),
          ...(filtered?{filter:local/124}:null),
          wide:arrived && peak,
          ...(F?{long,bigger,mixin,...(mixin?{from:arriving.name}:null),energy:mixin?.3:Math.min(1,({Groove:.35,Hook:.55,Response:.5,Dub:.42,Break:.2,Build:.2+.7*(b-4)/3,Drop:1,Lift:.9}[section]??.5)+(groove%2?0:.08))}:null)
        }}:null)
      });

      restore=false;
    }
  }

  // the singer's lines that begin on this step.
  function play_voice({p}) {
    if (K && !p) {
      // which notes to keep clear of each line sung in this bar: those the singer barely touches that lie a semitone from one held for long.
      sung_spans=sung_spans.filter(span=>span.to>ticks);
      const marks=recording_marks();

      for(const [at,,,,gate,,,take] of vocal_events) {
        if (take && !take.thin && !take.chop) {
          const notes=marks[take.id]?.[3], start=at-(take.after||0);

          if (!notes) {
            continue;
          }

          const sung=pc=>+notes[((pc-take.shift)%12+12)%12];
          const avoid=Array.from({length:12},(_,pc)=>sung(pc)<3 && (sung(pc+1)>=6 || sung(pc+11)>=6));

          if (avoid.some(Boolean)) {
            sung_spans.push({from:ticks+start,to:ticks+start+Math.ceil(gate+(take.skip||0))+1,avoid});
          }
        }
      }
    }

    for(const [at,word,level,note,gate,lag,send,take] of vocal_events) {
      if (p===at) {
        hit(word,8,level,0,note,gate,lag,send,false,take);
      }
    }
  }

  // the drums of the next track, in a mix.
  function bring_in_next({mixing,mix_bars,p,grid}) {
    // the incoming backbeat and hats arrive two bars before the key changes.
    // give the old harmony time to decay over a shared drum bed.
    // silence the last kick for a short fill, then let the new bass land.
    if (mixing && mix_bars<=2) {
      const [,claps,hats,perc]=transition.pattern;

      if (p%4===0 && (mix_bars>1 || p<12) && (!edited[0] || grid[0][p])) {
        hit(s.kit+'Kick',0,0.68);
      }

      if (claps[p]) {
        hit(transition.kit+'Clap',1,.48,-.045,0,0,.009);
      }

      if (hats[p] && (mix_bars>1 || p<13)) {
        hit(p%4===2?'Open':'Closed',2,.114*hats[p],p%4===2 ? .34 : -.23);
      }

      if (perc[p]) {
        hit('Shaker',3,.083*perc[p],.31);
      }

      if (mix_bars===1) {
        if (!p) {
          hit('Rise',3,.14,-.13);
        }

        if (p===10 || p===13 || p===14) {
          hit('Snare',1,.16+(p-10)*.017,.11,0,0,0,.87+.035*(p-10));
        }
      }

      if (p===15) {
        fill=false;
      }

      return true;
    }

    return false;
  }

  // how the build raises tension, and whether the first bar of a drop is stripped back.
  function read_tension({afro,drop,b,head}) {
    // the first build belongs to the style.
    // on a long set in one style, rotate the source of tension too, without rerolling the groove. 0 = drum roll, 1 = percussion exchange, 2 = climbing chord tones.
    const turn_of=(groove-1+(congas()?1:s.profile==='Piano'?2:0))%3, flavour=turn_of===2 && !has('chords',15)?0:turn_of;
    const stripped=drop && b===0 && (!D || head==='Classic'), naked=stripped && !D;
    return {flavour,stripped,naked};
  }

  // the crash and the impact where a drop or a lift begins.
  function mark_drop({drop,p,cut,head,b,wave,split,shape,local,E,peak}) {
    if (D && drop) {
      // the landing. full at the first beat of a drop, smaller where its head ends and where a long one enters its next phrase. a fake-out saves it.
      const P=power(), size=p ? 0 : cut ? .35 : head==='Fake-out' && b===1 ? 1 : !b ? (wave ? .45 : 1) :b===split && !wave && !['Slam','Anthem','Fake-out'].includes(shape) ? .6 : 0;

      if (size) {
        hit('Impact',3,(.07+.17*P)*size,.16);

        if (P>.05) {
          hit('Boom',3,(.12+.34*P)*size);
          hit('Blast',3,(.08+.26*P)*size,-.12);
        }

        hit('Sweep',3,(.12+.17*P)*size,.51,0,0,.028);
        hit('Crash',2,(.17+.13*P)*(.4+.6*size),-.32);

        if (P>=.6 && size===1) {
          hit('Crash',2,.09+.09*P,.44,0,0,.011,.93);
        }
      }

    } else if (drop && !local) {
      hit('Impact',3,.071+.047*E,.16);
      hit('Sweep',3,.117+.098*E,.51,0,0,.028);
    }

    if (!local && peak && !(D && drop)) {
      hit('Crash',2,drop?0.19+0.057*E:0.185,-0.32);
    }
  }

  // the noise that rises towards a drop.
  function play_risers({flavour,E,build,b,p,gap_at}) {
    // rise lasts exactly a bar. start one beat early so it crests on the last snare rather than occupying the breath before the downbeat.
    const long_rise=flavour===2 || (flavour===1 && E>.5);

    if (build && b===(long_rise?5:6) && p===gap_at) {
      hit('Rise',3,(.125+.13*E)*(long_rise ? .87 : 1)*(D?.55:1),.14,0,long_rise?32:16);
    }

    // a second, slower riser runs under the whole build and carries its body.
    if (D && build && b===4 && !p) {
      hit('Riser',3,.27+.1*E,-.1,0,64);
    }
  }

  // the silence before a drop and inside a fake-out. true when nothing else plays on this step.
  function rest_before_drop({cut,p,build,b,peak,end,gap_at}) {
    // the fake-out: one beat of the drop, then nothing but the voice and the echoes until the next bar.
    if (cut && p>=4) {
      if (p===12) {
        hit('Snare',1,.2+.1*power(),.12);
      }

      if (p===15) {
        fill=false;
      }

      return true;
    }

    if (!build && b===7 && !p && (move || peak && !hold)) {
      hit('Rise',3,0.095,0.14);
    }

    if (build && end && p>=gap_at) {
      fill=false;
      return true;
    }

    return false;
  }

  // what keeps a breakdown moving: hand drums, hats or a quiet pulse.
  function play_breakdown({routine,odd,grid,p,afro,swing,b,plan,E}) {
    const vel=[0,0.51,0.92,1.07];

    if (routine==='drums' && !edited[3]) {
      const pat=(G?percussion()[odd]:grid[3])[p];

      if (pat) {
        const conga=congas(), high=(p+odd)%3!==0;
        hit(conga?(high?'HighConga':'LowConga'):'Rim',3,(conga?0.2:0.14)*[0,0.51,0.92,1.07][pat],high?0.36:-0.32,G?[0,0.51,0.92,1.07][pat]/.92:0,0,swing+.002,1+(high?0.015:-0.02));
      }

      if (p%2 && b>=2) {
        hit('Shaker',2,(p%4===3?0.13:0.085),-0.46,G?.8:0,0,swing*.9+0.003);
      }
    }

    // some breakdowns keep the hats going, so that the track never stands still.
    if (plan?.keep==='hats' && section==='Break' && !edited[2] && routine!=='bass' && p%2===0) {
      hit('Closed',2,(p%4===2?.2:.08)*(.8+.28*E),-.30,G?.8:0,0,swing);
    }

    if (routine==='bass' && b>=4 && p%4===2 && !edited[2]) {
      hit('Closed',2,0.2*(.8+.28*E),-0.30,G?.85:0,0,swing);
    }

    return {vel};
  }

  // what the head of a drop changes in the beat.
  function read_beat({head,odd,grid,b}) {
    // what the head of a drop changes in the beat. a row the player has drawn on the drum grid is left alone.
    const half=head==='Half-time', unity=head==='Stutter' && odd;
    const kicks=edited[0] || !head ? grid[0] : half ? half_kick : unity && b%4===3 ? hit_kick : grid[0];
    const claps=half && !edited[1] ? half_clap : grid[1];
    return {half,kicks,claps};
  }

  // the claps, and what the head of a drop puts in their place.
  function play_claps({claps,p,thin,off,vel,lift,swing,half,peak,naked,head,odd,tech,b,split,shape}) {
    if (claps[p] && !((thin || off('c')) && !edited[1])) {
      if (G) {
        hit(s.kit+'Clap',1,0.555*vel[claps[p]]*lift*.97,-0.045,vel[claps[p]]/.92*lift,0,.0015+.0025*unit(30,0)+swing);

      } else {
        hit(s.kit+'Clap',1,0.555*vel[claps[p]]*variation(),-0.045,0,0,0.005+human()*0.006+swing);
      }

      if (half && !edited[1]) {
        hit('Snare',1,.3+.12*power(),.08,0,0,swing,.86);
      }

      if (peak && !naked && !edited[1]) {
        hit('Tambourine',1,0.131,0.35,0,0,0.014+swing);
      }
    }

    // the drums alone: the track's own percussion phrase answered by itself five sixteenths later, on hand drums, with wood on the accents.
    if (head==='Drums' && !edited[3]) {
      const call=percussion()[odd][p], reply=percussion()[1-odd][(p+5)%16];

      if (call) {
        hit('LowConga',3,.3*vel[call]/.92,-.34,0,0,swing+.002,p%8===3?.94:1);
      }

      if (reply) {
        hit('HighConga',3,.25*vel[reply]/.92,.36,0,0,swing+.003,p%8===5?1.06:1);
      }

      if (call===3 || p===6 || p===14) {
        hit(tech?'Clave':'Rim',3,.17,.12,0,0,swing);
      }

      if (p%2) {
        hit('Tambourine',1,.07,.42,0,0,swing+.004);
      }

      if (b===split-1 && p>=12) {
        hit(p%2?'HighConga':'LowConga',3,.24+.03*(p-12),0,0,0,swing);
      }
    }

    // half speed needs a way back: a snare roll over its last two beats.
    if (half && b===split-1 && p>=8 && !edited[1]) {
      hit('Snare',1,.16+.035*(p-8),.1,0,0,0,.9+.03*(p-8));
    }

    if (shape==='Rolling' && !edited[2] && p%4) {
      hit('Shaker',2,p%4===2?.17:.11,.34,0,0,swing+.002,1.06);
    }
  }

  // the hats and the ride of a bigger drop.
  function play_hats({half,p,off,grid,kind,opening,b,naked,intensity,odd,E,peak,vel,place,swing,late,full,drop,lift,bigger,stripped}) {
    const hat=(half && p%2 || off('h')) && !edited[2]?0:grid[2][p], open=p%4===2;

    if (hat && !(kind==='hats' && p>=12 && !edited[2]) && !(opening && b<4 && open && !edited[2]) && (edited[2] || (naked?open:hat>1 || intensity>0.31 || odd))) {
      // the open hat's decay follows the arrangement: tight in a quiet groove, longer at a peak and toward the end of a phrase.
      const ride=Math.min(1,Math.max(0,.2+.55*E+(peak?.2:0)+(b===7?.15:0)-(opening?.3:0)));

      if (G) {
        hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*place*(0.8+0.28*E),open?0.39:-0.30,vel[hat]/.92*place,open?.45+2.4*ride:0,swing+late,1+(odd?0.013:-0.012));

      } else {
        hit(open?'Open':'Closed',2,(open?0.317:0.265)*vel[hat]*variation()*(0.8+0.28*E),open?0.39:-0.30,0,0,swing+human()*0.003,1+(odd?0.013:-0.012));
      }
    }

    if (!edited[2] && (peak || (E>0.84 && full)) && p%4===0 && (b>=2 || D && drop)) {
      hit('Ride',2,0.14*(G?lift*.98:variation()),-0.39);
    }

    // the bigger drop rides the off-beats too and adds a tambourine sixteenth.
    if (bigger && !edited[2] && !stripped) {
      if (p%4===2) {
        hit('Ride',2,0.085,-0.39);
      }

      if (p%4===3 && b>=4) {
        hit('Tambourine',1,0.07,0.42,0,0,swing+.004);
      }
    }
  }

  // shakers, hand drums and the small turns between them.
  function play_percussion({peak:bell,naked,opening,b,off,p,afro,intensity,full,lift,clock,swing,odd,grid,thin,acid,tech,vel,E,roll,dub,soft,grown,head}) {
    if (!naked && !(opening && b<4) && !off('h') && !edited[2] && p%2 && (afro || (intensity>0.52 && (full || p%4===3)))) {
      if (G) {
        hit('Shaker',2,(p%4===3?0.158:0.100)*lift*(1+.04*wander(clock,50)),-0.46,p%4===3?1:.8,0,swing*(afro?1.3:.95)+0.003);

      } else {
        hit('Shaker',2,(p%4===3?0.158:0.100)*variation(),-0.46,0,0,swing*0.82+0.004);
      }
    }

    const pat=G && !edited[3]?percussion()[odd][p]:grid[3][p];

    if (pat && !((thin || off('p')) && !edited[3]) && (!naked || edited[3] || p>=10)) {
      const conga=congas();
      // the marcha: the slaps are high, the two open tones before the next beat are low.
      const high=s.profile==='Latin'?p%8<6:(p+odd)%3!==0;
      const drum=conga?(high?'HighConga':'LowConga') : acid?'Cowbell':(tech&&high?'Clave':'Rim');

      if (G) {
        hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*[1,.84,.95,.88][p%4]*lift,high?0.36:-0.32,vel[pat]/.92,0,swing*(afro?1.3:1.05)+.001+.002*unit(34,p%4),1+(high?0.015:-0.02));

      } else {
        hit(drum,3,(conga?0.245:acid?0.115:0.17)*vel[pat]*variation(),high?0.36:-0.32,0,0,swing+human()*0.008,1+(high?0.015:-0.02));
      }
    }

    if (!edited[3] && !thin && !off('p') && odd && (afro || b%4===3) && (p===5||p===(idea.percussion>0.5?11:15))) {
      hit(afro?'Clave':'LowConga',3,afro?0.125:0.144,-0.36,0,0,swing+0.005);
    }

    // a quieter cross-rhythm in the second half of an Afro phrase. three taps span two kick beats with exact 8/3-step spacing.
    if (afro && !off('p') && !edited[3] && b>=4 && E>0.48 && (p===2 || p===5 || p===10 || p===13)) {
      const offset=(p%8===2 ? 2/3 : 1/3)*15/s.bpm;
      hit('Shaker',3,(p%8===2?0.104:0.079)*variation(),0.43,0,0,offset,0.91);
    }

    if (s.profile==='Latin' && !edited[3] && !thin && !off('p') && !head) {
      // the son clave over two bars, three strokes and two, and the bell on the beat once the band is in.
      if ((odd?[4,8]:[0,6,12]).includes(p)) {
        hit('Clave',3,.12*(.8+.28*E),-.42,0,0,swing+.002);
      }

      if (bell && (p%4===0 || p===10)) {
        hit('Cowbell',3,(p%8===0?.075:.05)*(.8+.28*E),.46,0,0,swing+.002);
      }
    }

    if (s.profile==='Disco' && !edited[1] && !thin && !off('h') && !dub && p%2 && p%4===3) {
      hit('Tambourine',1,.075*(.8+.28*E),.4,0,0,swing+.003);
    }

    if (!edited[1] && s.profile==='Garage' && odd && p===11 && !roll && !dub && !thin) {
      hit('Snare',1,0.118*variation(),0.21,0,0,swing*0.9,1.09);
    }

    // a small turn halfway through the phrase, then the phrase-end fill.
    if (D && b===3 && !afro && !thin && !off('p') && !edited[3] && (p===13 || p===15)) {
      hit(tech?'Clave':'Rim',3,(p===15?.115:.08)*soft*variation(),.27,0,0,swing+.004);
    }

    // the hand drums answer themselves five sixteenths later.
    if (grown.includes('drums') && !head && !edited[3] && !off('p')) {
      const reply=percussion()[1-odd][(p+5)%16];

      if (reply) {
        hit(p%8>=4?'LowConga':'HighConga',3,.17*vel[reply]/.92,p%8>=4?-.4:.42,0,0,swing+.003,p%8===5?1.06:1);
      }

      if (p%4===2) {
        hit('Tambourine',1,.085,.42,0,0,swing+.004);
      }
    }
  }

  // the last beats of a phrase, in the style's own way.
  function play_fill({kind,p,soft,swing,big,afro,tech}) {
    if (kind==='hats' && !edited[2] && p>=12) {
      hit('Closed',2,(.15+.045*(p-12))*soft,-.30,0,0,swing);

      if (p>=14) {
        hit('Closed',2,(.115+.04*(p-12))*soft,-.17,0,0,swing+7.5/s.bpm);
      }
    }

    if (kind==='hats' && big && !edited[2] && p>=8 && p<12 && p%2) {
      hit('Closed',2,(.085+.012*(p-8))*soft,-.17,0,0,swing+7.5/s.bpm);
    }

    if (kind==='kickout' && !edited[3] && (p===13 || p===15 || big && (p===9 || p===11))) {
      hit(congas()?'HighConga':tech?'Clave':'Rim',3,(p===15?.19:p===13?.13:.09)*soft,.3,0,0,swing+.004);
    }

    if (kind==='flam' && !edited[1] && (p>=14 || big && (p===10 || p===13))) {
      hit('Snare',1,(p===15?.17:p===14?.105:.075)*soft,.13,0,0,swing*.6,1.02);

      if (p===15) {
        hit('Snare',1,.2*soft,.16,0,0,7.5/s.bpm,1.08);
      }
    }

    if ((kind==='conga' || kind==='run') && !edited[3] && p>=(kind==='run'?10:12)-(big?2:0)) {
      const high=kind==='run'?p%2===0:p===13 || p===14;
      hit(high?'HighConga':'LowConga',3,(.15+.022*(p-10))*soft,high?.34:-.3,0,0,swing+.006,1+(high?.015:-.02));
    }
  }

  // the drums of every section but the breakdown and the build.
  function play_beat({quiet,kicks,p,off,end,roll,kind,drop,local,vel,E,b,clock,claps,thin,swing,half,peak,naked,head,odd,tech,split,shape,grid,opening,intensity,full,bigger,stripped,afro,acid,dub,soft,grown,big}) {
    if (quiet) {
      return;
    }

    if (kicks[p] && !(off('k') && !edited[0]) && !(end && (roll || kind==='kickout') && p===12 && !edited[0])) {
      hit(s.kit+'Kick',0,(drop && !local?0.75:0.70)*vel[kicks[p]]);

      if (G) {
        hit('Knock',0,(.1+.07*E)*vel[kicks[p]]*({Soft:.7,Hard:1.15}[s.kit]||1),0,1);
      }
    }

    // stroke weight by place in the beat, a lift in bars 4 and 8, and a slow wander of a few percent. timing offsets are fixed for the track.
    const lift=b%4===3?1.04:1;
    const place=G?[.9,.78,1,.84][p%4]*lift*(1+.03*wander(clock,40)):1;
    const late=G?[0,.0025*unit(31,0),.0015*unit(32,0),.0025*unit(33,0)][p%4]+(initial.hatDrift?.002+.002*wander(clock,60):0):0;

    play_claps({claps,p,thin,off,vel,lift,swing,half,peak,naked,head,odd,tech,b,split,shape});

    play_hats({half,p,off,grid,kind,opening,b,naked,intensity,odd,E,peak,vel,place,swing,late,full,drop,lift,bigger,stripped});

    play_percussion({naked,opening,b,off,p,afro,intensity,full,lift,clock,swing,odd,grid,thin,acid,tech,vel,E,roll,dub,soft,grown,head});

    play_fill({kind,p,soft,swing,big,afro,tech});
  }

  // the drum roll of a build.
  function play_build({build,local,b,E,flavour,p,gap,swing,bar,quiet,roll}) {
    if (build) {
      // move from a backbeat through eighths into a pitched roll. the laid-back kit keeps the strokes soft and leaves alternate gaps.
      const push=(local-64)/59;
      const stride=b===4?8:b===5?4:b===6 || E<.46 || flavour===1?2:1;
      const pickup=b===5 && p===(idea.percussion<0.5?10:14);
      // the closing figure replaces the last bar of the roll with five unison hits, three then two, before the gap.
      const figure=gap==='figure' && b===7;

      if (figure ? [0,3,6,8,11].includes(p) : (p+4)%stride===0 || pickup) {
        const weight=figure?1.05:pickup?0.48:p%4===0?1:p%2?0.62:0.81;
        const strength=D ? (.11+.4*push)*(.72+.34*E)*[1,.72,.86][flavour] :(.095+.24*push)*(.54+.52*E)*[1,.57,.77][flavour];
        hit('Snare',1,strength*weight,0.12,0,0,swing*(1-push),0.88+0.47*push);

        if (flavour===0 && b===7 && E>0.78 && p>=8 && p<11 && !figure) {
          hit('Snare',1,strength*0.43,-0.12,0,0,7.5/s.bpm,1.29+0.085*push);
        }
      }

      if (flavour===1 && !edited[3]) {
        // move the conga response forward until it interlocks with the snare. the pitched percussion supplies motion without sub-bass.
        const high=p%8===3 || p%8===6;

        if (high || b>=5 && p%8===0 || b>=6 && p%8===5) {
          hit(high?'HighConga':'LowConga',3,(.12+.14*push)*(D?.7+.3*E:.58+.54*E),high ? .33 : -.31,0,0,swing*.64+.008,.94+.16*push);
        }

        if (b>=6 && p%2) {
          hit('Shaker',3,(.075+.055*push)*(D?.7:1),-.4,0,0,swing*.65);
        }
      }

      if (flavour===2 && b>=6) {
        // raise notes from the actual voicing instead of using a fixed scale. the last high note rings into the stop above the roll.
        const climbs=b===6?[0,6,10,14]:[0,3,6,8,10];
        const n=climbs.indexOf(p);

        if (n!==-1) {
          const key=bar.notes[(n+1)%4]+(n>=3?12:0)+(b===7?12:0);
          hit(s.keysound,5,.117+.048*push,(n%2?1:-1)*.35,key,b===6?2.7:1.18,.002,.84+.17*push);
        }
      }

    } else if (!quiet && roll && p>=10 && (p>=12 || p%2===0)) {
      hit('Snare',1,0.173*(p%2?0.72:1.12),0.14,0,0,swing*0.4,0.95+p*0.012);
    }

    if (p===15) {
      fill=false;
    }
  }

  // whether the track's signature riff sounds here, and on which instrument.
  function read_signature({plan,mixin,quiet,drop,b,off,dub,opening,arrived,full,mixing,long,build,gap,cut,head,half,odd,p}) {
    // the signature.
    // it sounds on the lead, or on the chords in a style that has turned its lead down.
    // a style with neither says it in its acid line, on the notes the two have in common.
    const sign=X && idea.sign, sign_bus=!sign?0:has('lead',15)?6:has('chords',15)?5:0;
    // the bar before last of what leads to the breakdown always names the riff.
    const leading=!!plan && section_order()[phrase+1]==='Break' && !mixin;
    const hint=sign_bus && !quiet && !drop && b===6 && (leading || !off('l') && !dub && !opening && !arrived && full);
    const signing=sign && !mixing && (hint || section==='Break' && !long || build && !(gap==='figure' && b===7) || drop && !cut && (!head || full_heads.includes(head) || half || head==='Classic' && b>=2));
    const pattern=idea.line[odd], i=pattern.indexOf(p);
    return {sign,sign_bus,hint,signing,pattern,i};
  }

  // the bass line, and the long root that stays under a breakdown.
  function play_bass({shape,end,p,roll,head,bar,odd,b,E,swing,off,drop,local,flavour,i,quiet,routine,stripped,opening,arrived,steady,pattern,landed,tech,grown,signing,sign_bus,sign,peak,build,afro,long,mixing,mix_bars}) {
    // land on the chord root, letting the kick's transient through before the bass swells. give it one full beat before resuming the bass riff.
    const line=shape && !(end && p>12 && roll)?drop_bass(shape,head,bar,odd,p,b):null;

    if (line) {
      if (line.gate) {
        hit(s.low,4,(.404+.062*E)*line.level,0,line.midi,line.gate,p?swing:.02,.34+.34*E+.2*power()+(line.accent||0),false);
      }

    } else if (off('b')) {

    } else if (drop && !local) {
      hit(s.low,4,.46+.046*E,0,bar.root,flavour===1?2.63:3.48,.032,1.06);

    } else if (i>=0 && (!quiet || routine==='bass') && !(stripped && p<4) && !(end && p>12 && roll) && !(opening && b<4)) {
      const note=idea.sequence[odd][i];
      // the octave and fifth lifts are part of what the drop brings. an acid line is its intervals, so it keeps them and only stays darker.
      let interval=D && !arrived && !steady && s.bass_pattern!=='Sequence' && !figured() ? 0 : note.interval;
      const walks=H && s.bass_pattern!=='Sequence';
      const next_root=idea.bars[loop_bars===b+1 ? 0 : (b+1)%idea.bars.length].root;
      // a ghost: a short, soft note that leans on the one right after it.
      const ghost=walks && i>0 && pattern[i+1]===p+1 && !note.accent;
      let approach=false;

      if (walks && !figured() && i>0 && (landed || !D)) {
        const spot=unit(720+groove,odd*16+p);

        if (tech) {
          // Tech house plays a riff, not a root: the same intervals every two bars, whatever the pattern's rhythm.
          const riff=[[0,0,-2,0,3,0,-2,0],[0,12,0,10,0,0,7,0],[0,0,0,3,0,-2,0,0],[0,-5,0,0,-2,0,0,3]][hash(722+groove,0)%4];
          interval=riff[(odd*pattern.length+i)%8];

        } else if (!note.accent && !ghost && spot<.34) {
          // a weak note takes the chord's third or seventh.
          const tones=chord_of(bar).map(n=>((n-bar.root)%12+12)%12).filter(d=>d!==0 && d!==7 && d!==2);

          if (tones.length) {
            interval=tones[hash(723+groove,p)%tones.length];
          }
        }
      }

      let midi=bar.root + interval, says=false;

      // an acid line keeps its notes, and flips the end of a phrase up.
      if (grown.includes('bass') && s.bass_pattern==='Sequence' && b%4===3 && p>=8 && midi<=48) {
        midi+=12;
      }

      if (signing && !sign_bus && s.bass_pattern==='Sequence') {
        const said=sign.bars[b%4].find(([q])=>q===p);

        if (said) {
          midi=settle(pitch(said[1])+60,bar,!p)-24;
          while(midi>52) midi-=12;
          says=true;
        }
      }

      if (midi<28) {
        midi+=12;
      }

      if (!H && s.harmony!=='Parallel' && interval===7 && pitch(bar.degree+4)-pitch(bar.degree)===6) {
        midi--;
      }

      if (s.bass_pattern==='Tumbao' && p>=12) {
        midi=next_root;

      } else if (!steady && (b===3 || b===7) && p>=14 && !note.slide && s.bass_pattern!=='Sequence') {
        midi=next_root+(b===7?12:0);

      } else if (walks && i>0 && i===pattern.length-1 && p>=12 && next_root!==bar.root && unit(721+groove,steady?odd:b)<.75) {
        // walk into the next root: from a semitone below, a scale step above, or its own fifth.
        const way=hash(724+groove,steady?odd:b)%3;
        midi=way===0?next_root-1:way===1?scale_step(next_root,1):next_root-5;

        if (midi<28) {
          midi+=12;
        }

        approach=true;
      }

      const space=(pattern[i+1]??16)-p;
      const gate=({Flowing:6,Roll:0.95,Sequence:1.48,Driving:1.55,Shuffle:1.66,Tresillo:2.55,Octave:1.35,Tumbao:5.4,Gallop:.92,Talk:2.7})[s.bass_pattern]|| (i%2?1.45:2.63);
      const glide=i>0 && idea.sequence[odd][i-1].slide;
      let len=note.slide && s.low==='Acid'?space+0.52:Math.min(gate,space-0.08);

      // length by place: ghosts and off-sixteenths are short, a note before a rest is held into it.
      if (walks && !figured() && !['Flowing','Roll'].includes(s.bass_pattern)) {
        len=ghost?.42:p%2 && !approach?Math.min(len,.78):space>=4?Math.max(len,Math.min(space-.3,3)):len;
      }

      const bright=0.30+0.34*E+0.17*Math.sin(2*Math.PI*(local+phrase*29)/128)+(note.accent?0.23:0)+(drop && b<2?0.18:0)+(says?.16:0)+(!D?0:arrived?(peak?.08:0):-.11)-(routine==='bass'?.24-(build?.07*(b-2):.02*b):0);
      // the opening's bass comes in under the drums and reaches its level as the hook starts.
      const entry=opening?.62+.1*(b-4):routine==='bass'?.72:1;
      hit(s.low,4,(0.404+0.062*E)*(note.accent?1:0.83)*entry*(ghost?.5:1),0,midi,len,swing*(afro?0.67:1),bright-(ghost?.15:0),glide);

    } else if (H && i<0 && landed && !quiet && !stripped && !(end && p>12 && roll) && !opening && p<15 && !figured() && !['Sequence','Flowing','Roll'].includes(s.bass_pattern) && pattern.includes(p+1) && !pattern.some(q=>q<p && q>p-3) && unit(725+groove,odd*16+p)<.3) {
      // a ghost note: a short, soft pick-up a sixteenth before a written note, the octave above it now and then.
      hit(s.low,4,(0.404+0.062*E)*.42,0,bar.root+(unit(726+groove,p)<.3?12:0),.42,swing*(afro?0.67:1),.2+.2*E,false);

    }
    // a bass that has grown fills some of its rests with a short octave.
    else if (grown.includes('bass') && i<0 && !line && !stripped && !(end && p>12 && roll) && s.bass_pattern!=='Sequence' && p>1 && p%4 && !pattern.includes(p-1) && !pattern.includes(p+1) && unit(728+groove,odd*16+p)<.6) {
      hit(s.low,4,(.404+.062*E)*.6,0,bar.root+12,.8,swing*(afro?0.67:1),.3+.34*E,false);
    }

    // the breakdown keeps a floor under it: one long root a bar, which goes before the build's last two bars so the drop still brings the bass.
    if (X && quiet && !p && routine!=='bass' && s.low!=='Acid' && !(section==='Break' && b<2 && long) && b<6) {
      hit(s.low,4,(.404+.062*E)*(build?.36-.1*(b-4):.42),0,bar.root,15,.01,.16);
    }

    if (mixing && mix_bars===3) {
      return true;
    }

    return false;
  }

  // the held chords and the high strings.
  function play_pads({build,p,off,b,head,half,drop,quiet,tech,acid,full,dub,thin,bar,gap_at,grown,end,roll}) {
    // a sustained bed alternates with the stabs. breaks expose the upper voices.
    const swell=D && build;

    if (!p && !off('d') && (swell || !(build && b>=6)) && !(D ? head && !full_heads.includes(head) && !half : drop && b<4) && (quiet || (loop_bars && !b) || (b%2===0 && !tech && !acid) || (full && !dub && (b===3||b===7)))) {
      // with the stage on the bed is struck again each build bar, a little louder every time, and the last one stops at the gap.
      const bed=swell?X?.115+.035*(1-Math.min(1,(s.mix?.pad??83)/80))+.02*(b-4):V && F?.115+.018*(b-4):.08+.028*(b-4):quiet?0.10:thin?.075:0.055;

      for(let k=0;k<bar.notes.length;k++) {
        hit('Pad',7,bed,(k%2?-1:1)*(0.29+0.12*k),bar.notes[k]+(k===0?12:0),swell && b===7?gap_at-.6:14.6,0.009*k,0.48);
      }
    }

    // high held strings over a drop that has grown.
    if (grown.includes('strings') && !p && !off('d') && !(end && roll)) {
      for(const k of [1,2,3]) {
        if (bar.notes[k]+12<=88) {
          hit('Strings',7,.075,(k-2)*.6,bar.notes[k]+12,14.4,.006*k,.5);
        }
      }
    }
  }

  // where the chords strike in this bar, and whether the next chord comes early.
  function read_chords({build,b,gap,p,flavour,quiet,routine,odd,thin,opening,shape,head,split,dub}) {
    // draw once per lane per step so moving a stab never shifts a hat's microtiming, a clap's level or the next lead attack.
    const stab_touch=variation(), lead_touch=variation();
    // chop the upper chord into shorter and closer stabs as the pad drops out. after the downbeat, bring chords, lead and pad back in stages.
    const tightening=build && b>=6;
    const unison=build && gap==='figure' && b===7;
    let at=unison ? [0,3,6,8,11].includes(p) :tightening ? (flavour===0 ? (b===6?[0,6,10,14]:[0,4,8,10]).includes(p) :flavour===1 ? (b===6 ? p===0 || p===10 : D && (p===0 || p===6)) : !p) :quiet ? (routine==='keys' ? idea.stab.includes(p) : routine==='bass' ? F && !p && !has('pad',15) && has('chords') : p===0 || (p===10 && odd)) :thin ? false : opening && b<4 ? p===idea.stab[0] : idea.stab.includes(p);
    // a pushed change: about four times in ten the next chord arrives on the last off-beat of the bar instead of the downbeat, and that downbeat is then left to ring.
    const own=(shape?drop_chords(shape,head,b,split,odd):null)||(stab_answer && !quiet && !dub && !(opening && b<4)?stab_answer:null);
    // under a sung line the chords play lighter and the riff steps aside.
    const under=p>=singing.from && p<singing.to && !quiet;
    return {stab_touch,lead_touch,tightening,unison,at,own,under};
  }

  // the arpeggio that is the chord part of melodic house: one note of the chord at a time over two bars, opening up through a breakdown and the build.
  function play_arpeggio({p,odd,bar,b,off,stripped,thin,quiet,build,dub,under,E,swing,peak,end,roll,bigger}) {
    if (off('s') || stripped || thin || end && roll && p>=12) {
      return;
    }

    const kind=hash(760+groove,0)+(s.variants?.chords||0)*9, rhythm=['1101101101101101','1011011010110110','1110111011101110','1111111111111111'][kind%4];

    if (rhythm[p]==='0') {
      return;
    }

    const figure=[[0,2,3,1,4,3,2,5],[0,1,2,3,4,3,2,1],[3,0,2,4,1,3,5,2],[0,3,1,4,2,5,3,1]][(kind>>>3)%4];
    const ladder=[...bar.notes,bar.notes[0]+12,bar.notes[1]+12], place=odd*16+p;
    // the figure is eight notes long and the rhythm is not, so the tune comes round only after two bars.
    const key=ladder[figure[(place+(place>>3))%8]], open=build?.35+.55*(b-4+p/16)/4:quiet?.16+.05*b:dub?.3:peak?.62:.44;
    hit(s.keysound,5,.105*(p%4===0?1.1:p%2?.78:.92)*(quiet?.9:1)*(under?.78:1),p%2?.42:-.42,key,quiet?1.7:.95,swing+.002,open+.22*E);

    // a second drop answers every off-beat note an octave up on the other side.
    if (bigger && p%2===0 && key+12<=90) {
      hit(s.keysound,5,.05*(under?.78:1),.6,key+12,.8,swing+.004,open+.3*E);
    }
  }

  // the piano of latin house: octaves and the inner notes of the chord in turn, always between the beats of the bass.
  function play_montuno({chord,ordinal,level,quiet,swing,intensity}) {
    const figure=[[3,1,2,3,1,2],[3,2,1,3,2,3],[2,3,1,2,3,1]][hash(764+groove,0)%3];
    const top=chord.notes[figure[ordinal%6]], octaves=ordinal%2===0;
    const keys=octaves?[top,top+12>88?top-12:top+12]:chord.notes.slice(0,3);
    keys.forEach((key,k)=>hit(s.keysound,5,level*(octaves?1.12:.8),(k-.8)*.3,key,quiet?2.1:octaves?1.7:1.05,swing+.002+k*.003,.5+.41*intensity));
  }

  // the chord stabs.
  function play_chords(now) {
    if (s.profile==='Melodic') {
      play_arpeggio(now);

      if (!now.own) {
        return;
      }
    }

    // horns call over a drop that is only drums.
    if (s.profile==='Latin' && now.head==='Drums' && (now.odd?[6,7,10]:[0,3]).includes(now.p)) {
      for(const k of [1,2,3]) {
        if (now.bar.notes[k]+12<=88) {
          hit('Brass',5,.085+.02*power(),(k-2)*.4,now.bar.notes[k]+12,now.p===10 || now.p===3?2.6:.8,now.swing+.004,.6+.3*now.E);
        }
      }
    }

    play_stabs(now);
  }

  function play_stabs({filtered,own,at,p,off,signing,sign_bus,quiet,tightening,thin,opening,b,bar,steady,odd,shape,E,stripped,dub,end,roll,acid,tech,routine,stab_touch,local,under,unison,swing,intensity,bigger,head,arrived,peak}) {
    if (own) {
      at=p in own;
    }

    if (off('s') && !own) {
      at=false;
    }

    // on the chords, the signature's strokes take the place of the stabs.
    if (signing && sign_bus===5 && !own) {
      at=false;
    }

    const plain=H && !own && !quiet && !tightening && !thin && !(opening && b<4);
    const after=idea.bars[loop_bars===b+1 ? 0 : (b+1)%idea.bars.length], before=idea.bars[(b+idea.bars.length-1)%idea.bars.length];
    const pushed=plain && after.notes.join()!==bar.notes.join() && unit(700+groove,steady?odd:b)<.42;
    const pushed_in=plain && before.notes.join()!==bar.notes.join() && unit(700+groove,steady?1-odd:(b+7)%8)<.42 && (b>0 || phrase>0);

    if (pushed && p===14 && !off('s') && !idea.stab.some(q=>q>=12)) {
      at=true;
    }

    if (pushed_in && p===0) {
      at=false;
    }

    const chord=pushed && p>=12?after:bar;

    if (shape==='Anthem' && own && at) {
      // a wide saw under whatever plays the chords, and the root's octave.
      for(let k=0;k<4;k++) hit('Saw',5,.052+.03*power(),(k%2?1:-1)*(.35+.15*k),bar.notes[k],own[p],.004+.002*k,.5+.3*E);
    }

    if (at && !stripped && !(dub && !filtered && (odd || p>9)) && !(end && p>11 && roll) && !((acid||tech) && !quiet && !own && (b===1||b===4||b===5)) && !(!own && odd && p>=13 && b%4===1 && !steady)) {
      const sustain=s.keysound==='Strings', chop=s.keysound==='Guitar';
      const length=own?own[p]:tightening?(b===6?1.98:0.85):chop?(p%4===2?1.15:.6):routine==='keys'?2.6:quiet?6.5:sustain?4.65:(p%4===3?1.25:2.18+(1-E)*1.5);
      // the build's chops grow with the roll. the drop adds the lowest voice again an octave up, on top of the chord.
      const level=(s.keysound==='Piano'?0.153:tech?0.143:0.115)*(p%4===3?0.79:1)*stab_touch*(D && tightening?1+.6*(local-64)/59:1)*(own?1.05+.2*power():1)*(under && !own?.84:1);

      if (s.profile==='Latin' && H && !own && !tightening) {
        play_montuno({chord,ordinal:odd*idea.stab.length+Math.max(0,idea.stab.indexOf(p)),level,quiet,swing,intensity});

      } else if (H) {
        // inside the chord the top note leads and the inner ones sit back.
        // over two bars the top voice moves by step and the hands split: some stabs are the right hand alone, a few only the left.
        const ordinal=odd*idea.stab.length+Math.max(0,idea.stab.indexOf(p)), figure=hash(710+groove,0);
        const top=plain && !sustain && ordinal%idea.stab.length && !(pushed && p>=12)?[[0,0,1,0,0,0,-1,0],[0,1,0,0,0,2,1,0],[0,0,0,1,1,0,0,-1],[0,-1,0,0,0,1,0,0]][figure%4][ordinal%8]:0;
        const hand=plain && !sustain && ordinal%idea.stab.length && !(pushed && p>=12)?['both','right','both','left','right','both','right','both'][(ordinal+(figure>>>4))%8]:'both';

        for(let k=tightening && !unison?2:0;k<4;k++) {
          if (hand==='right' && k===0 || hand==='left' && k>1 || under && !own && hand==='both' && k===2) {
            continue;
          }

          let key=chord.notes[k];

          if (k===3 && top) {
            const moved=scale_step(key,top);

            if (!chord.notes.some(n=>[1,11].includes(((moved-n)%12+12)%12)) && moved<=79) {
              key=moved;
            }
          }

          hit(s.keysound,5,level*[.99,.84,.93,1.2][k],(k-1.5)*0.27,key,length,swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity+(k===3?.06:0));
        }

      } else {
        for(let k=tightening && !unison?2:0;k<4;k++) {
          hit(s.keysound,5,level,(k-1.5)*0.27,bar.notes[k],length,swing+0.002+k*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
        }
      }

      if (bigger) {
        for(const k of [1,2]) {
          if (bar.notes[k]+12<=84) {
            hit(s.keysound,5,level*.42,k===1?-.36:.4,bar.notes[k]+12,length,swing+0.002+(4+k)*0.002,0.48+0.41*intensity);
          }
        }
      }

      // a stutter climbs: its last chops sound an octave up.
      if (head==='Stutter' && !odd && p>=10) {
        for(const k of [2,3]) {
          if (bar.notes[k]+12<=88) {
            hit(s.keysound,5,level*.6,k===2?-.3:.3,bar.notes[k]+12,length,swing+.004,.5+.4*E);
          }
        }
      }

      if (arrived && peak && bar.notes[0]+12<=86) {
        hit(s.keysound,5,level*.62,.31,bar.notes[0]+12,length,swing+0.002+4*(s.keysound==='Piano'?0.004:0.002),0.48+0.41*intensity);
      }
    }
  }

  // the signature riff, and the line above it once a drop has grown.
  function play_signature({signing,sign_bus,drop,grown,sign,b,p,end,roll,bar,under,swing,E,hint,quiet,build,gap_at,acid,lead_touch,split,bigger}) {
    if (signing && sign_bus && drop && grown.includes('over')) {
      const note=sign.over[b%4].find(([q])=>q===p);

      if (note && !(end && roll && p>=10)) {
        const [q,degree,length]=note;
        let key=settle(pitch(degree)+60,bar,true);

        if (key<67) {
          key+=12;
        }

        const voice={Glass:'Flute',Flute:'Glass',Wood:'Flute',Brass:'Organ',Organ:'Brass',Saw:'Glass',Pluck:'Saw',Tines:'Flute',Piano:'Flute'}[idea.lead]||'Glass';

        if (key<=88) {
          hit(voice,sign_bus,(sign_bus===6?.13:.1)*(under?.6:1),.3,key,length,swing+.008,.42+.36*E);
        }
      }
    }

    if (signing && sign_bus) {
      const note=sign.bars[hint?0:b%4].find(([q])=>q===p);

      if (!note || end && roll && p>=10 && !quiet || build && p>=(b===7?Z?12:Math.min(gap_at,8):16)) {
        return true;
      }

      const [q,degree,length]=note, push=build?(b-4+p/16)/4:0;
      let key=settle(pitch(degree)+60,bar,!q);

      // grown, the riff answers itself an octave up every other two bars.
      if (drop && grown.includes('rise') && b%4>=2 && key<=74) {
        key+=12;
      }

      // beside the singer it takes the nearest chord note that agrees with the voice, so that the riff has no hole in it.
      if (rubs(key)) {
        for(const off of [1,-1,2,-2,3,-3,4,-4,5,-5]) {
          if (!rubs(key+off) && bar.notes.some(n=>(n-key-off)%12===0)) {
            key+=off;
            break;
          }
        }
      }

      // the last two bars of the build say it an octave up, where it fits.
      if (build && b>=6 && key<=74) {
        key+=12;
      }

      const level=(sign_bus===6?(acid?.124:.184):s.keysound==='Piano'?.16:.135)*lead_touch*(hint?.5:drop?1.12:build?(sign_bus===5?1.15-.15*push:.62+.3*push):.6)*(under || quiet && p>=singing.from && p<singing.to?.62:1);
      const bright=hint?.3:drop?.5+.42*E:build?.24+.5*push:.24, voice=sign_bus===6?idea.lead:s.keysound;
      hit(voice,sign_bus,level,-.05,key,length,swing+.004,bright);

      if (drop) {
        // under it the same line an octave down, and from the fifth bar the octave above. a second landing and the bigger drop add a third.
        hit(sign.layer,sign_bus,level*.5,.22,key-12<55?key:key-12,length,swing+.007,bright);

        if (b>=split && key+12<=93) {
          hit(sign.layer,sign_bus,level*.42,.34,key+12,length,swing+.009,bright);
        }

        if (bigger && length>=1.8) {
          let third=scale_step(key,2);

          if (bar.notes.some(n=>[1,11].includes(((third-n)%12+12)%12))) {
            third=scale_step(key,3);
          }

          if (third<=86) {
            hit(voice,sign_bus,level*.36,-.34,third,length,swing+.01,bright);
          }
        }
      }

      if (sign_bus===5 && !hint) {
        for(const k of drop?[0,1]:[0,1,2]) hit(s.keysound,5,level*(drop?.55:.75),(k-.5)*.5,bar.notes[k],length,swing+.004,bright);
      }

      return true;
    }

    return false;
  }

  // the lead's own riff.
  function play_lead({b,landed,odd,p,acid,tech,head,dub,tightening,half,drop,end,roll,quiet,long,routine,opening,full,answer,bar,under,lead_touch,swing,E,bigger,arrived,peak}) {
    const riff=H?hook(b>>1,landed):null, rhythm=H?riff.rhythm:idea.rhythm;
    const pos=odd*16+p, h=rhythm.indexOf(pos);
    const sparse=!loop_bars && (acid || tech) && b%4<2 && !full_heads.includes(head);
    // with the stage on, the breakdown states the riff once and then leaves room, and the opening keeps the lead back until the bass has entered.
    const allow= !dub && !sparse && !tightening && !(D ? head && !(full_heads.includes(head) || half || head==='Classic' && b>=2) : drop && b<2) && !(end && roll && p>=10) && !(D && quiet && (long ? b%4>=2 || routine==='bass' : b>=2)) && !opening && (full ? b!==5 || h<4 : (b<2 && (h<3 || s.melody==='Lyrical')) || b===3);

    if (h>=0 && allow) {
      const motif=idea.motif;
      let d=s.melody==='Chants' && h%4<2 ? motif[0] : motif[h];

      if (answer && h>1) {
        d=motif[(h+2)%motif.length];
      }

      if (H) {
        d=riff.degree[answer && h>1?(h+2)%riff.degree.length:h];

        if (b===7 && h===rhythm.length-1) {
          d=0;
        }

      } else if ((b===3 || b===7) && h===idea.rhythm.length-1) {
        d=b===7?0:idea.turn;
      }

      let key=pitch(d)+60;

      // the lift takes the whole line up an octave when there is room.
      if (H && section==='Lift' && key<=72) {
        key+=12;
      }

      // keep a repeated hook. resolve exposed attacks, parallel shapes and half-step collisions to the nearest sounding chord member.
      key=settle(key,bar,h===0 || s.harmony==='Parallel' || (odd && h===rhythm.length-1));
      const space=(rhythm[h+1]??32)-pos;
      const gate=Math.min(space-0.04,s.melody==='Lyrical'?4.6:s.melody==='Chants'?1.17:h%3===2?3.35:1.84);

      if (under && h%3===2) {
        return;
      }

      hit(idea.lead,6,(acid?0.124:0.184)*lead_touch*(h===0?1.08:1)*(under?.6:1),-0.065,key,gate,swing+0.006,0.38+0.49*E);

      // the reveal: once a groove has dropped, its peaks double the riff an octave up.
      // the drop itself saves that for its second half, and the doubling voice changes from one groove to the next.
      if (bigger && gate>=1.8) {
        // a third above the long notes, moved off any clash with the chord.
        let third=scale_step(key,2);

        if (bar.notes.some(n=>[1,11].includes(((third-n)%12+12)%12))) {
          third=scale_step(key,3);
        }

        if (third<=84) {
          hit(idea.lead,6,(acid?0.124:0.184)*lead_touch*.3,-.3,third,gate,swing+0.009,0.3+0.4*E);
        }
      }

      if ((arrived && peak && (!head || full_heads.includes(head)) || bigger) && key<=79 && !under) {
        hit([idea.lead,'Glass','Pluck'][(groove-1)%3],6,(acid?0.124:0.184)*lead_touch*.4,.24,key+12,gate,swing+0.011,0.38+0.49*E);
      }

      if (answer && h%3===2 && key<76) {
        hit('Glass',6,0.066,0.47,key+12,1.6,swing+0.018,0.43);
      }
    }
  }

  function play_step() {
    // restart the articulation stream as well as the notes for a loop.
    if (loop_bars && step===loop_bars*16) {
      step=0;
      touch=loop_touch;
      vocal_state=fresh_voice();
    }

    if (pending && step%16===0) {
      change();
    }

    // the seated mode acts on the bar line, after a change cued for this bar has landed. a change it makes now lands on this same bar.
    if (operator && step%16===0) {
      on_bar=true;
      operator.bar();
      on_bar=false;
    }

    if (step && step%128===0) {
      advance();
    }

    if (jump && step%16===0) {
      // the Build cue is the last phrase of a breakdown: four bars of it and four of build.
      section=jump==='Build'?'Break':jump;
      phrase=place(section);

      if (jump==='Build') {
        while(long_break()) phrase++;
      }

      step=0;
      jump=null;
    }

    const now=read_clock();

    report_step(now);

    Object.assign(now,read_section(now));
    Object.assign(now,read_drop(now));
    Object.assign(now,read_plan(now));

    start_bar(now);

    Object.assign(now,read_fill(now));

    report_beat(now);

    step++;
    ticks++;

    play_voice(now);

    if (bring_in_next(now)) {
      return;
    }

    Object.assign(now,read_tension(now));

    mark_drop(now);

    play_risers(now);

    if (rest_before_drop(now)) {
      return;
    }

    Object.assign(now,play_breakdown(now));

    Object.assign(now,read_beat(now));

    play_beat(now);

    play_build(now);

    Object.assign(now,read_signature(now));

    if (play_bass(now)) {
      return;
    }

    play_pads(now);

    Object.assign(now,read_chords(now));

    play_chords(now);

    if (now.mixing) {
      return;
    }

    if (play_signature(now)) {
      return;
    }

    if (now.off('l')) {
      return;
    }

    play_lead(now);
  }

  // new settings for the track, now or with the next one.
  function change_settings(m) {
    if (m.change) {
      if (K) {
        // a voice that has not arrived is not waited for: one that is here sings, and the page is told.
        const asked={...m.change.config,stages:initial.stages}, sung=ready_voice(asked,ready);
        pending={...m.change,config:vocal_key(sung),swapped:sung!==asked};

      } else {
        pending=m.change;
      }

      if (pending.restart) {
        hold=move=fill=false;
        jump=null;
      }

      if (on_bar) {
        change();
      }
    }
  }

  // what the sliders change while the track plays.
  function change_live(m) {
    if (m.live) {
      config_dirty=true;
      const parts=mix=>['perc','chords','pad'].map(id=>[1,15,40].filter(x=>(mix?.[id]??83)>=x).length).join();

      if (F && m.live.mix && parts(m.live.mix)!==parts(s.mix)) {
        edit??={};
        (edit.live??={}).mix={...m.live.mix};
      }

      for(const config of pending?[s,pending.config]:[s]) {
        Object.assign(config,m.live,{mode:'Custom'});
      }

      if ('grid' in m.live) {
        update_grid();
      }

      replan();

      for(const key of ['energy','swing','grid','drop_style','drop_power','drop_every','drop_bars','drop_build']) {
        if (key in m.live) {
          edit??={};
          (edit.live??={})[key]=s[key];
        }
      }
    }
  }

  // the control panel.
  // every way of playing Houser ends here: a person at the page and a mode send the same commands, and a mode can do nothing a person cannot.
  //   change {config,restart,id,mix,track_bars,echo}  set the parameters, on the next bar
  //   live {...}             parameters that take effect at once
  //   hold, move, jump, fill, back, hard_next, vocal_cue   the live cues
  //   taste {...} or null    what your votes ask of the grooves to come
  //   ready [groups] or null  the singers' clips that have arrived, or null for
  //                          all of them. New songs sing from these
  //   ahead {bars,name,mode,kit,bpm,profile} or null    announce the next track
  //   track_bars n            at a track's first step: how long it will run.
  //                          A track too short for a late drop has it early
  // the engine adds mask, filter, sample, take and record (engine.js).
  function control(m) {
    if ('ready' in m) {
      ready=m.ready;
    }

    if ('ahead' in m) {
      ahead=m.ahead;
    }

    if ('track_bars' in m && !step && !phrase) {
      protect(m.track_bars);
    }

    if ('vocal_cue' in m) {
      vocal_cue=m.vocal_cue;
    }

    if ('taste' in m) {
      voted=m.taste||null;
    }

    if (m.change?.restart || 'hold' in m || m.move || m.fill || m.jump) {
      edit??={};
    }

    change_settings(m);

    change_live(m);

    if ('hold' in m) {
      hold=m.hold;

      if (hold) {
        move=false;
        jump=null;
      }
    }

    if (m.move) {
      move=true;
      hold=false;
      jump=null;
    }

    if (m.fill) {
      fill=true;
    }

    if (m.jump) {
      jump=m.jump;
      hold=move=false;
    }

    if (m.back) {
      if (!previous.length || pending) {
        return false;
      }

      const back=previous.pop();
      pending={config:back.config,stored:back.idea,restart:true,id:m.id};
    }

    if (m.hard_next || m.back) {
      move=hold=fill=false;
      jump=null;

      if (pending) {
        pending.restart=true;
        change();

      } else {
        remember();
        begin(base);
      }

      return true;
    }

    return false;
  }

  // what a mode may read of the panel, and the seat it takes to be called on each bar line. whatever it then does goes through control().
  const state=()=>({config:s,ready,pending:pending?.config,pending_id:pending?.id,hold,revision,looping:!!loop_bars});
  // the config a change would land as: with a recorded singer the song takes the key of the vocal.
  const resolve=config=>K?vocal_key(ready_voice({...config,stages:initial.stages},ready)):config;

  function seat(mode) {
    if (!preview) {
      operator=mode;
    }
  }

  return {play_step,control,counts,state,resolve,seat};
}

// materialize the current eight-bar plan on the UI thread.
// pending bar and section changes appear once the live score has committed them.
// the opening preview uses the same resolved seed as Play.
function composition_bars(config,info=null) {
  const preview=info?.score_state;
  const bars=[];
  let step=0;

  function hit(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false) {
    bars[bars.length-1].events.push({step:step%16,name,bus,level,note,gate,lag,slide,pan,accent});
  }

  function beat({section,bar,root,bass,degree,notes,bpm,lead,beat}) {
    if (!beat) {
      bars.push({section,bar,root,bass,degree,notes:[...notes],bpm,lead,events:[]});
    }
  }

  const score=make_score(preview?.start.config || config,hit,()=>{},beat,preview);
  for(;step<128;step++) score.play_step();
  return bars;
}
