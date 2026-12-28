'use strict';

// the "song" stage: how a track is written.
// a track has its own two-bar beat, and its chords, bass, stabs and riff are written many times over, scored together and against the notes its singer holds, and the best version plays.
// everything is drawn from the seed, so a seed is still one track.
// these functions are sent to the audio thread as source, so each stands alone.

function song_dice(seed) {
  let x=seed>>>0;

  return ()=>{
    x=(x+0x6d2b79f5)>>>0;
    let t=Math.imul(x^x>>>15,1|x);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}

// how far a bar leans off the beat: each onset that is followed by a rest on a stronger step counts by the difference in strength.
function song_push(onsets) {
  const depth=i=>i%16===0?0:i%8===0?1:i%4===0?2:i%2===0?3:4;
  let total=0;

  for(const [k,at] of onsets.entries()) {
    const next=onsets[k+1]??onsets[0]+16;

    for(let q=at+1;q<next;q++) {
      if (depth(q)<depth(at)) {
        total+=depth(at)-depth(q);
        break;
      }
    }
  }

  return total;
}

// what can be liked about a groove (taste.js), as numbers, one part at a time.
function song_traits(part,x) {
  const mean=list=>list.reduce((a,b)=>a+b,0)/Math.max(1,list.length), push=line=>song_push(line)/Math.max(1,line.length);

  if (part==='beat') {
    const count=i=>(x.rows[i].filter(Boolean).length+x.answer[i].filter(Boolean).length)/2;
    return {kicks:count(0),ghosts:count(1),hats:count(2),perc:count(3)};
  }

  if (part==='chords') {
    const list=x.split(' ');
    return {changes:list.filter((chord,i)=>chord!==list[(i+1)%list.length]).length/list.length*4};
  }

  if (part==='bass') {
    return {bass_notes:mean(x.map(bar=>bar.length)),bass_push:mean(x.map(push))};
  }

  if (part==='stab') {
    return {stab_notes:x.length,stab_push:push(x)};
  }

  const {rhythm,degrees,quote}=x, moves=degrees.slice(1).map((d,k)=>Math.abs(d-degrees[k]));

  return {
    riff_notes:rhythm.length,
    riff_steps:mean(moves.map(d=>d===1?1:0)),
    riff_same:mean(moves.map(d=>d?0:1)),
    riff_wide:Math.max(...degrees)-Math.min(...degrees),
    riff_high:mean(degrees),
    riff_quote:quote?1:0
  };
}

// how the leans of `taste` rate a part. 0 without a taste.
function song_taste(taste,part,x) {
  if (!taste) {
    return 0;
  }

  const traits=song_traits(part,x);
  let sum=0;

  for(const name in traits) {
    if (taste[name]) {
      sum+=taste[name]*traits[name]/song_scales[name];
    }
  }

  return sum;
}

// the beat of a track: rows for kick, clap, hats and percussion, as drum_pattern() has them, for the first and the second bar.
// it depends on the seed and the style's profile only, so the panel can draw the beat that plays.
function track_beat(s) {
  const plain=drum_pattern(s.profile);

  if (s.stages?.song===false || !Number.isInteger(s.seed)) {
    return {rows:plain,answer:plain};
  }

  const key=s.seed+':'+s.profile+(s.taste?JSON.stringify(s.taste):'');

  if (track_beat.key===key) {
    return track_beat.beat;
  }

  const dice=song_dice(Math.imul(s.seed^0x2b7e1516,0x9e3779b1)^[...s.profile].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,7)), pick=list=>list[Math.floor(dice()*list.length)];
  const profile=s.profile, blank=()=>new Array(16).fill(0);

  const row=(base,extra=[],value=1)=>{
    const r=base.slice();

    for(const q of extra) {
      if (!r[q]) {
        r[q]=value;
      }
    }

    return r;
  };

  function write() {
    // kick: four to the floor, with a light pick-up in the second bar of some tracks. Garage has its own skipping kicks.
    let kick, kick_answer;

    if (profile==='Garage') {
      const skips=['3000200020102000','3000000020100000','3000002000200000','3000000100200000','3001000020100000','3000200020002000'];
      const first=pick(skips), second=pick([first,first,...skips]);
      kick=Array.from(first,Number);
      kick_answer=Array.from(second,Number);

    } else {
      const pickups={
        Tech:[[],[15],[7],[10],[14],[7,15],[10,15]],
        Acid:[[],[],[15],[7],[10]],
        Afro:[[],[],[15],[7],[10],[14]],
        Piano:[[],[],[15],[14]],
        Coast:[[],[],[],[15],[7]],
        Disco:[[],[],[],[15]],
        Latin:[[],[],[15],[7]],
        Melodic:[[],[],[],[15]],
        Bass:[[],[15],[7],[10],[7,15]]
      }[profile]||[[],[],[15],[7],[10]];

      kick=plain[0].slice();
      kick_answer=row(plain[0],pick(pickups));
    }

    // clap: two and four, with a ghost before or after one of them.
    const ghosts=[[],[],[15],[7],[9],[11],[7,15]];
    const clap=profile==='Afro'?Array.from(pick(['0000100000002000','0000000000002000','0000200000002000','0000100000102000']),Number):plain[1].slice();
    const clap_answer=row(clap,pick(ghosts));
    // hats: a cell for the strong beats, one for the weak ones and one that turns the second bar round. the third sixteenth of a beat is the open hat.
    const cells=[['0020','0030'],['0021','0031','1020','1030'],['1021','1031','0121'],['1121','1131']];
    const busy={Deep:[0,1,1,1,2],Piano:[0,1,1,2],Coast:[0,0,1,1,2],Garage:[1,1,2,2],Acid:[1,1,2,3],Tech:[1,2,2,3],Afro:[1,2,2,3],Disco:[2,2,3,3],Latin:[1,1,2],Melodic:[0,1,1],Bass:[1,1,2,2]}[profile]||[1,1,2];
    const strong=pick(cells[pick(busy)]), weak=pick([strong,pick(cells[pick(busy)])]), turn=pick([weak,pick(cells[pick(busy)]),'1021','0131']);
    const hats=Array.from(strong+weak+strong+weak,Number), hats_answer=Array.from(strong+weak+strong+turn,Number);
    // percussion: many phrases, scored for how far they lean off the beat and for falling where the hats and the ghost strokes leave a hole.
    const strokes=plain[3].filter(Boolean).length;
    let perc=null, high=-Infinity;

    for(let c=0;c<32;c++) {
      const r=blank(), want=Math.max(3,Math.min(7,strokes+Math.floor(dice()*3)-1));

      for(let placed=0,tries=0;placed<want && tries<60;tries++) {
        const q=Math.floor(dice()*16);

        if (r[q] || q%4===0 || r[(q+15)%16] && r[(q+1)%16]) {
          continue;
        }

        r[q]=pick([1,2,2,3]);
        placed++;
      }

      const on=r.map((v,i)=>v?i:-1).filter(i=>i>=0);

      if (profile==='Latin') {
        // the conga's marcha: a slap or two, then the two open tones that lead into the next beat.
        const marcha=Array.from(pick(['0002001200020033','0012001200100033','0002003300020033','0102001200120033','0012003300020012']),Number);
        r.forEach((_,q)=>{ r[q]=marcha[q]; });
        on.length=0;

        marcha.forEach((v,q)=>{
          if (v) {
            on.push(q);
          }
        });
      }

      const crowd=on.filter(q=>q%4!==2 && hats[q]).length+on.filter(q=>clap_answer[q] || kick_answer[q]).length;
      const score=-Math.abs(song_push(on)/on.length-1.35)-.16*crowd+.5*dice();

      if (score>high) {
        high=score;
        perc=r;
      }
    }

    const perc_answer=perc.slice(), taken=perc.map((v,i)=>v?i:-1).filter(i=>i>=0), from=pick(taken);

    for(let tries=0;tries<16;tries++) {
      const to=(from+1+Math.floor(dice()*15))%16;

      if (perc_answer[to] || to%4===0) {
        continue;
      }

      perc_answer[to]=perc_answer[from];
      perc_answer[from]=0;
      break;
    }

    return {rows:[kick,clap,hats,perc],answer:[kick_answer,clap_answer,hats_answer,perc_answer]};
  }

  // with a taste to go by, the beat is the best liked of ten.
  let beat=write();

  if (s.taste) {
    let high=song_taste(s.taste,'beat',beat);

    for(let k=0;k<9;k++) {
      const other=write(), score=song_taste(s.taste,'beat',other)+.5*dice()-.25;

      if (score>high) {
        high=score;
        beat=other;
      }
    }
  }

  track_beat.key=key;
  return track_beat.beat=beat;
}

// the beat as it plays: the track's own, under the rows drawn by hand.
// a drawn row plays in both bars, and a row that is null is the track's.
// grids saved before tracks had their own beat hold all four rows: there, a row that is still the style's plain one was never touched.
function played_beat(s) {
  const own=track_beat(s), plain=drum_pattern(s.profile), same=(row,other)=>row.every((value,j)=>value===other[j]);
  const whole=s.grid?.every(Boolean) && s.stages?.song!==false;
  const edited=own.rows.map((row,i)=>!!s.grid?.[i] && !same(s.grid[i],row) && !(whole && same(s.grid[i],plain[i])));
  const [rows,answer]=[own.rows,own.answer].map(bar=>bar.map((row,i)=>edited[i]?s.grid[i]:row));
  return {rows,answer,edited};
}

// what the recorded singer does in this pass of the track: for its hook and its main replies, which pitches sound in which sixteenth, counted from the start of the bar the line is placed in. null without a recorded singer.
function song_lines(s,groove) {
  if (s.vocal!=='Studio') {
    return null;
  }

  // finding the set is the slow part, and the second hook comes every other groove, so the last few answers are kept.
  const asked=[s.seed,s.session_id,s.tonic,s.scale,s.base,s.profile,groove,JSON.stringify(s.voice||null),JSON.stringify(s.stages||null)].join();
  const recent=song_lines.recent??=new Map();

  if (recent.has(asked)) {
    return recent.get(asked);
  }

  const {map,pitch}=vocal_data(), set=vocal_theme(s,groove), cache=song_lines.cells??={};

  const cells=id=>{
    const name=id+':'+set.shift;

    if (cache[name]) {
      return cache[name];
    }

    const track=pitch[id]||'', clip=map[id], out=[];

    for(let t=0;2*t<track.length;t++) {
      const v=parseInt(track.substr(2*t,2),16);

      if (!v) {
        continue;
      }

      const pc=((Math.round(30+v/4+set.shift)%12)+12)%12, q=Math.floor(clip.offset+t*clip.bpm/1500);
      (out[q]??=new Array(12).fill(0))[pc]++;
    }

    return cache[name]=out;
  };

  // the arranger's own choice of hook (vocal_song).
  const hook=set.call[(Math.imul(s.seed^Math.imul(4,0x9e3779b1),0x45d9f3b)>>>8)%set.call.length];
  const lines=[{id:hook,cells:cells(hook),bars:[[0,1],[4,1],[2,.45],[6,.45]]}];

  for(const id of set.answer.slice(0,3)) {
    if (id!==hook) {
      lines.push({id,cells:cells(id),bars:[[2,.35],[6,.3],[3,.15]]});
    }
  }

  for(const id of set.verse.slice(0,5)) {
    if (id!==hook) {
      lines.push({id,cells:cells(id),bars:[[1,.1],[2,.1],[3,.1],[5,.1],[7,.1]]});
    }
  }

  // the syllables of the hook, for a riff that quotes it.
  const clip=map[hook];
  const syllables=set.spoken?[]:vocal_cuts(hook).filter(cut=>cut[2]).map(([at,,midi])=>({step:clip.offset+at*clip.bpm/1500,midi:midi+set.shift}));

  if (recent.size>8) {
    recent.clear();
  }

  const sung={lines,syllables,end:clip.offset+clip.steps};
  recent.set(asked,sung);
  return sung;
}

// how well a progression carries the singer: 1 when every sung note belongs to its chord, below 0 when they rub against it. tones lists the pitch classes of each bar's chord with its root.
function song_fit(sung,tones) {
  if (!sung) {
    return 0;
  }

  // heard once: how long each pitch class sounds in each bar of the phrase.
  const heard=sung.heard??=(()=>{
    const bars=Array.from({length:8},()=>new Array(12).fill(0));

    for(const {cells,bars:places} of sung.lines) {
      for(const [bar,weight] of places)cells.forEach((cell,q)=>{
        if (cell) {
          for(let pc=0;pc<12;pc++) bars[(bar+(q>>4))%8][pc]+=cell[pc]*weight;
        }
      });
    }

    return bars;
  })();

  let sum=0, all=0;

  for(let b=0;b<8;b++) {
    const own=tones[b%tones.length];

    for(let pc=0;pc<12;pc++) {
      if (heard[b][pc]) {
        all+=heard[b][pc];
        sum+=heard[b][pc]*(own.includes(pc)?1:own.includes((pc+11)%12)?-.7:own.includes((pc+1)%12)?-.2:.2);
      }
    }
  }

  return all?sum/all:0;
}

// write the pitched parts of one groove. `kit` is what the score lends:
//   book      progressions of the style, each a list of [semitones, quality]
//   tones     (chord) => its pitch classes, root included
//   bars      (progression) => voiced bars
//   land      (degree, bar, exposed) => {raw, key}, the pitch the lead plays
//   degree    (midi) => the nearest scale degree
//   bass, stabs, riffs, contours   the style's own patterns
//   loop      true for chords that come round every two bars
//   last      the groove before, line: a bass line to keep, state: the draw
function write_song(s,kit) {
  const dice=song_dice(kit.state^0x5a17e), pick=list=>list[Math.floor(dice()*list.length)];
  const sung=song_lines(s,kit.groove), clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const mean=list=>list.reduce((a,b)=>a+b,0)/Math.max(1,list.length);
  const shared=(a,b)=>{ const both=a.filter(q=>b.includes(q)).length; return both/Math.max(1,a.length+b.length-both); };

  // what the listener's votes say about a part (taste.js).
  const liking=(part,x)=>.22*song_taste(s.taste,part,x);

  // -- chords: every progression of the style, begun from each of its chords,
  // and with one chord traded for another the style uses. the singer decides.
  const pool=[...new Map(kit.book.flat().map(chord=>[chord.join(),chord])).values()], seen=new Set(), harmonies=[];

  const known=new Map(), tones=chord=>{
    const name=chord.join();

    if (!known.has(name)) {
      known.set(name,kit.tones(chord));
    }

    return known.get(name);
  };

  function offer(list,cost) {
    const name=list.map(chord=>chord.join()).join(' ');

    if (seen.has(name)) {
      return;
    }

    seen.add(name);
    const kinds=new Set(list.map(chord=>chord.join())).size;
    harmonies.push({list,name,bars:null,lands:null,score:song_fit(sung,list.map(tones))*1.6-cost-(name===kit.last?.song?.2:0)+(kinds>1?.05:0)+.14*dice()+liking('chords',name)/2.6});
  }

  // a loop of two bars: any two chords the style uses, home first for choice.
  if (kit.loop) {
    for(const a of pool) for(const b of pool) offer([a,b,a,b],a[0]===0?0:b[0]===0?.06:.14);
  }

  if (!kit.loop) {
    for(const list of kit.book) {
      offer(list,0);
      const step=list.length===8?2:1;
      for(let k=step;k<list.length;k+=step) offer([...list.slice(k),...list.slice(0,k)],list[k][0]===0?.05:.12);
    }
  }

  if (!kit.loop) {
    for(let k=0;k<24;k++) {
      const list=pick(kit.book).slice(), at=1+Math.floor(dice()*(list.length-1));
      list[at]=pick(pool);
      offer(list,.12);
    }
  }

  harmonies.sort((a,b)=>b.score-a.score);

  // where the lead lands on each degree from -1 to 9 in each bar, and whether that is a chord note: [pitch, moved by, chord note], exposed notes second.
  function lands(harmony) {
    harmony.bars??=kit.bars(harmony.list);

    return harmony.lands??=harmony.bars.map(bar=>[false,true].map(exposed=>Array.from({length:11},(_,i)=>{
      const {raw,key}=kit.land(i-1,bar,exposed);
      return [key,Math.abs(raw-key),bar.notes.some(x=>(x-key)%12===0)?1:-1];
    })));
  }

  // move, add or leave out an onset.
  function vary(line,times,lo,hi,span=16) {
    const out=line.slice();

    while(times-->0) {
      const way=dice(), k=Math.floor(dice()*out.length), q=Math.floor(dice()*span);

      if (way<.5) {
        const to=out[k]+(dice()<.5?-1:1);

        if (to>=0 && to<span && !out.includes(to)) {
          out[k]=to;
        }

      } else if (way<.75) {
        if (out.length>lo) {
          out.splice(k,1);
        }

      } else if (out.length<hi && !out.includes(q)) {
        out.push(q);
      }
    }

    return out.sort((a,b)=>a-b);
  }

  // -- bass: a line of the style's kind whose second bar answers the first.
  const lows=kit.bass.flat(), few=Math.min(...lows.map(l=>l.length)), many=Math.max(...lows.map(l=>l.length));
  const lean=mean(lows.map(l=>song_push(l)/l.length)), size=mean(lows.map(l=>l.length)), looped=s.bass_pattern==='Sequence';
  const locked=['Locked','Octave'].includes(s.bass_pattern), firm=['Octave','Tumbao','Gallop'].includes(s.bass_pattern), on_kick=locked?-.4:['Bounce','Driving','Roll'].includes(s.bass_pattern)?.14:0;

  function bass_line() {
    const own=pick(kit.bass), call=vary(own[0],Math.floor(dice()*3),few,many);

    if (looped) {
      return [call,call];
    }

    // these are one figure, so only its light notes change.
    if (firm) {
      const spare={Octave:[3,7,11,15],Tumbao:[3,10,14],Gallop:[1,5,9,13]}[s.bass_pattern];

      // one light note more or less, never one of the figure's own.
      const touch=bar=>{
        const q=pick(spare);
        return bar.includes(q)?bar.filter(at=>at!==q):[...bar,q].sort((a,b)=>a-b);
      };

      const first=dice()<.5?own[0]:touch(own[0]);
      return [first,dice()<.4?pick(kit.bass)[1]:touch(first)];
    }

    const tail=pick([own[1],pick(kit.bass)[1],vary(call,2,few,many)]).filter(q=>q>=8);
    const reply=[...call.filter(q=>q<8),...tail];
    return [call,reply.length<few?vary(reply,0,few,many).concat(reply.includes(14)?[]:[14]).sort((a,b)=>a-b):reply.slice(0,many+1)];
  }

  function rate_bass(line) {
    let score=liking('bass',line);

    for(const bar of line) {
      score-=(locked?-.05:.09)*bar.filter(q=>q && q%4===0).length+(bar[0]===0?on_kick:0);
      score-=.12*Math.abs(song_push(bar)/bar.length-lean)+.05*Math.abs(bar.length-size);
      score-=1.2*Math.max(0,.5-Math.max(...lows.map(l=>shared(bar,l))));
    }

    if (!looped) {
      score+=.4*shared(...line.map(bar=>bar.filter(q=>q<8)))-(line[0].join()===line[1].join()?.25:0);
    }

    return score;
  }

  // -- stabs: one bar of chord strokes that leaves the bass and the clap room.
  const least=Math.min(...kit.stabs.map(l=>l.length)), most=Math.max(...kit.stabs.map(l=>l.length));
  const stab_lean=mean(kit.stabs.map(l=>song_push(l)/l.length));

  function rate_stab(stab,line) {
    const met=stab.filter(q=>line[0].includes(q)).length+stab.filter(q=>line[1].includes(q)).length;
    return liking('stab',stab)-.1*stab.filter(q=>q && q%4===0).length-.12*Math.abs(song_push(stab)/stab.length-stab_lean)-.07*met-1.1*Math.max(0,.45-Math.max(...kit.stabs.map(l=>shared(stab,l))));
  }

  // -- riff: a rhythm of two bars and a scale degree for each note.
  const notes={Lyrical:[4,6],Syncopated:[5,7],Chants:[6,8],Echoes:[4,6]}[s.melody]||[5,7];
  const singing=new Array(32).fill(false);

  if (sung) {
    sung.lines[0].cells.forEach((cell,q)=>{
      if (cell && q<32) {
        singing[q]=true;
      }
    });
  }

  function walk(count) {
    // steps and repeats, now and then a leap that turns back.
    const out=[pick([0,2,4,4,7])];
    let turn=0;

    while(out.length<count) {
      const at=out.at(-1), x=dice();
      let move=turn?turn*(dice()<.8?1:2):x<.22?0:x<.72?(dice()<.55?-1:1):x<.9?(dice()<.5?-2:2):(at>4?-3:3);

      if (at+move>9 || at+move<-1) {
        move=-move;
      }

      turn=Math.abs(move)>2?-Math.sign(move):0;
      out.push(at+move);
    }

    return out;
  }

  function riff() {
    const way=dice(), voice=sung?.syllables||[];
    let rhythm, degrees, quote=false;

    if (way<.35 && voice.length>2) {
      // the end of the hook, played back where the singer stops.
      const tail=voice.slice(-Math.min(voice.length,3+Math.floor(dice()*2))), start=tail[0].step;
      const cell=[...new Set(tail.map(x=>Math.round(x.step-start)))], width=cell.at(-1);

      if (cell.length>2 && width<15) {
        const end=Math.ceil(sung.end), first=clamp((end%32)+Math.floor(dice()*3),0,31-width);
        const pitches=cell.map(q=>kit.degree(tail.reduce((a,b)=>Math.abs(b.step-start-q)<Math.abs(a.step-start-q)?b:a).midi));
        const drop=7*Math.round((mean(pitches)-4)/7);
        const own=pitches.map(d=>clamp(d-drop,-1,9));
        const again=first>=width+3?first-width-2-Math.floor(dice()*2):first+2*width+2<32?first+width+2:-1;
        const parts=[[first,own]];

        if (again>=0) {
          parts.push([again,[...own.slice(0,-1),clamp(own.at(-1)+pick([-1,1,2]),-1,9)]]);
        }

        parts.sort((a,b)=>a[0]-b[0]);
        rhythm=parts.flatMap(([at])=>cell.map(q=>at+q));
        degrees=parts.flatMap(part=>part[1]);
        quote=true;
      }
    }

    if (!rhythm) {
      if (way<.55) {
        rhythm=vary(pick(kit.riffs),Math.floor(dice()*2),notes[0],notes[1]+1,32);

      } else {
        // one cell twice, the second time with another ending.
        const count=Math.round(mean(notes)/2+dice()*.8-.2), cell=[];

        while(cell.length<count) {
          const q=Math.floor(dice()*14);

          if (!cell.includes(q) && !(cell.includes(q-1) && cell.includes(q-2))) {
            cell.push(q);
          }
        }

        cell.sort((a,b)=>a-b);
        const reply=dice()<.35?cell:[...cell.slice(0,-1),clamp(cell.at(-1)+pick([-2,-1,1,2,3]),(cell.at(-2)??0)+1,15)];
        rhythm=[...cell,...reply.map(q=>q+16)];
      }

      const count=rhythm.length;

      if (dice()<.12) {
        // one of the style's own shapes, never as it stands.
        const own=pick(kit.contours).slice();
        for(let k=0;k<2;k++) { const at=Math.floor(dice()*Math.min(count,own.length)); own[at]=clamp(own[at]+pick([-2,-1,1,2,3]),-1,9); }
        degrees=rhythm.map((_,k)=>own[k%own.length]);

      } else {
        // the second half says the first again and closes it.
        const half=rhythm.filter(q=>q<16).length, line=walk(Math.max(2,half));
        degrees=rhythm.map((_,k)=>k<half?line[k]:line[(k-half)%line.length]);

        if (count>half) {
          degrees[count-1]=pick([0,0,2,4]);
        }
      }

      if (s.melody==='Chants') {
        for(let k=1;k<count;k++) {
          if (k%4===1) {
            degrees[k]=degrees[k-1];
          }
        }
      }
    }

    return {rhythm,degrees,quote};
  }

  // a riff is good when it leaves the singer room, says its cell twice, leans off the beat, moves mostly by step with a leap or two and a clear shape, and lands its long notes on the chord.
  // a line on one note is no tune.
  function rate_riff({rhythm,degrees,quote},land,stab) {
    const n=rhythm.length, first=rhythm.filter(q=>q<16), second=rhythm.filter(q=>q>=16).map(q=>q-16);
    let score=liking('riff',{rhythm,degrees,quote}), moves=0, steps=0, still=0, leaps=0, wide=0, bent=0, home=0, lo=999, hi=0, all=0, kinds=0;
    score-=.12*Math.max(0,notes[0]-n,n-notes[1])+.6*rhythm.filter(q=>singing[q]).length/n;
    score-=.03*rhythm.filter(q=>stab.includes(q%16)).length+.5*Math.max(0,rhythm.filter(q=>q%4===0).length/n-.35);

    if (!first.length || !second.length) {
      score-=quote?.05:.4;

    } else {
      score+=quote?.5:.35*Math.min(.8,shared(first,second));
    }

    for(let unit=0;unit<land.length;unit+=2) {
      let before=null;
      const used=new Set();

      for(let k=0;k<n;k++) {
        const odd=rhythm[k]>>4, [key,moved,chord]=land[(unit+odd)%land.length][k===0 || odd && k===n-1?1:0][degrees[k]+1];
        all++;
        bent+=moved;
        used.add(key);

        if ((rhythm[k+1]??32)-rhythm[k]>=3) {
          home+=chord;
        }

        lo=Math.min(lo,key);
        hi=Math.max(hi,key);

        if (before!==null) {
          const d=Math.abs(key-before);
          moves++;

          if (!d) {
            still++;

          } else if (d<=2) {
            steps++;

          } else if (d<=7) {
            leaps++;

          } else {
            wide++;
          }
        }

        before=key;
      }

      kinds+=used.size;
    }

    const units=Math.ceil(land.length/2), most=s.melody==='Chants'?.45:.25;
    score+=.9*Math.min(.55,steps/moves)+.5*Math.min(.3,leaps/moves)-1.1*Math.max(0,still/moves-most)-.8*wide/moves;
    score-=.2*Math.max(0,(s.melody==='Chants'?3:4)-kinds/units)+.22*bent/all-.18*home/all;
    return score-.05*Math.max(0,hi-lo-14)-.06*Math.max(0,5-(hi-lo))-.05*Math.max(0,hi-81);
  }

  const best=(times,make,rate)=>{
    let kept=null, high=-Infinity;

    while(times-->0) {
      const one=make(), score=rate(one);

      if (score>high) {
        high=score;
        kept=one;
      }
    }

    return [kept,high];
  };

  // whole versions of the groove, each with its own chords, bass, stabs and riff.
  // the parts are drawn knowing the ones before them, and the version is judged as a whole.
  let song=null, top=-Infinity;

  for(let version=0;version<16;version++) {
    const harmony=harmonies[Math.floor(dice()*dice()*Math.min(5,harmonies.length))];
    const land=lands(harmony);
    const [line,low]=kit.line?[kit.line,0]:best(5,bass_line,line=>rate_bass(line)+.3*dice());
    const [stab,chop]=best(5,()=>vary(pick(kit.stabs),Math.floor(dice()*3),least,most),one=>rate_stab(one,line));
    const [lead,tune]=best(8,riff,one=>rate_riff(one,land,stab)+.45*dice());
    const score=(kit.loop?4:2.6)*harmony.score+.8*low+.7*chop+tune;

    if (score>top) {
      top=score;
      song={song:harmony.name,bars:harmony.bars,line,stab,rhythm:lead.rhythm,motif:lead.degrees,quote:lead.quote,written:true};
    }
  }

  return song;
}

// the signature of a groove: a short riff that belongs to its drop.
// it is said once and quietly before the breakdown, comes back under it, climbs through the build and lands with the kick.
// `kit` is the one of write_song(), with `parts` the groove's own bars, riff and stabs.
//   bars   four bars of [step, degree, length]: A, A with another end, A, a turn
//   bass   two bars of [step, chord tone, length] for the drops a bass carries
//   layer  the sound that thickens it
function write_drop(s,kit) {
  const dice=song_dice(kit.state^0x2d0b5), pick=list=>list[Math.floor(dice()*list.length)];
  const {bars:chords,rhythm,motif}=kit.parts, clamp=x=>Math.max(-1,Math.min(9,x));

  const land=chords.map(bar=>Array.from({length:11},(_,i)=>{
    const {raw,key}=kit.land(i-1,bar,false);
    return [key,Math.abs(raw-key),bar.notes.some(x=>(x-key)%12===0)];
  }));

  const calm=s.energy<46, sizes=calm?[3,4]:['Tech','Garage','Acid','Bass'].includes(s.profile)?[4,6]:[3,5];

  // rhythms that house drops are made of, each moved about before it is used.
  const cells=[
    [0,3,6],[0,3,6,10],[0,3,6,8,11],[0,2,3,6,10],[0,3,4,7,10],[0,6,8,11],[0,3,8,11],[0,1,3,6,10],[0,3,7,10,13],
    [0,4,7,10],[0,2,5,8,11],[0,3,6,9,12],[0,6,10,14],[2,3,6,10],[0,5,6,10,13]
  ];

  function cell() {
    const out=pick(cells).slice();

    for(let k=Math.floor(dice()*3);k>0;k--) {
      const at=Math.floor(dice()*out.length), way=dice(), q=1+Math.floor(dice()*14);

      if (way<.45) {
        const to=out[at]+(dice()<.5?-1:1);

        if (at && to>0 && to<16 && !out.includes(to)) {
          out[at]=to;
        }

      } else if (way<.7) {
        if (out.length>sizes[0] && at) {
          out.splice(at,1);
        }

      } else if (out.length<sizes[1] && !out.includes(q)) {
        out.push(q);
      }
    }

    return out.sort((a,b)=>a-b);
  }

  function tune(count) {
    const out=[pick([0,0,2,4,4,7])];

    while(out.length<count) {
      const x=dice(), at=out.at(-1), up=dice()<.5?-1:1;
      out.push(clamp(x<.34?at:x<.66?at+up:x<.86?at+2*up:out.length>1?out[0]:at+3*up));
    }

    return out;
  }

  const early=rhythm.filter(q=>q<16);
  let best=null, high=-Infinity;

  for(let k=0;k<48;k++) {
    const a=cell(), line=tune(a.length);

    // the answer keeps the start of the bar and changes how it ends.
    const ending=()=>{
      const keep=a.filter(q=>q<8), tail=cell().filter(q=>q>=8), on=tail.length?[...keep,...tail]:a.slice();
      return on.map((q,i)=>[q,i<keep.length?line[i]:clamp((line[Math.min(i,line.length-1)])+pick([-2,-1,0,1,2]))]);
    };

    const first=a.map((q,i)=>[q,line[i]]), answer=dice()<.4?first.map((x,i)=>i===first.length-1?[x[0],clamp(x[1]+pick([-2,-1,1,2]))]:x):ending(), turn=ending();
    const phrase=[first,answer,first,turn];
    let score=0, notes=0, home=0, bent=0, moves=0, wide=0;
    const heard=new Set();

    chords.forEach((_,c)=>phrase[c%4].forEach(([q,d],i)=>{
      const [key,moved,chord]=land[c][d+1], next=phrase[c%4][i+1];
      notes++;
      bent+=moved;
      heard.add(key%12);

      if (!q || (next?next[0]:16)-q>=3) {
        home+=chord?1:-1;
      }

      if (next) {
        const step=Math.abs(land[c][next[1]+1][0]-key);
        moves++;

        if (step>7) {
          wide++;
        }
      }
    }));

    const push=song_push(a)/a.length, kinds=new Set(line).size;
    score+=.5*home/notes-.25*bent/notes-.8*wide/Math.max(1,moves)-.35*Math.abs(push-1.3);
    // two to four pitches are a hook. one is a siren and six are a solo.
    score-=.3*Math.abs(kinds-3)+.12*Math.max(0,heard.size-5)+(a[0]===0?0:.15);
    // it has to be told apart from the riff the groove has been playing.
    const both=a.filter(q=>early.includes(q)).length;
    score-=.5*both/Math.max(1,a.length+early.length-both)+(line.slice(0,3).join()===motif.slice(0,3).join()?.4:0);
    score-=.2*Math.max(0,sizes[0]-a.length,a.length-sizes[1]);
    score+=.35*dice();

    if (score>high) {
      high=score;
      best=phrase;
    }
  }

  const bars=best.map(bar=>bar.map(([q,d],i)=>[q,d,+Math.min((bar[i+1]?.[0]??16)-q-.1,calm?5:3.4).toFixed(2)]));

  // the bass says the same rhythm on roots, with sixteenths leaning on it.
  const bass=[bars[0],bars[1]].map((bar,odd)=>{
    const on=[...new Set([0,...bar.map(x=>x[0])])];

    for(let tries=0;on.length<6 && tries<40;tries++) {
      const q=pick(on)+pick([-1,1,2,3]);

      if (q>0 && q<16 && q%4 && !on.includes(q)) {
        on.push(q);
      }
    }

    on.sort((a,b)=>a-b);
    return on.map((q,i)=>[q,!i?'r':odd && i===on.length-1?pick(['b','f','o']):pick(['r','r','r','r','o','f','s','t']),+Math.min((on[i+1]??16)-q-.1,2.6).toFixed(2)]);
  });

  const layer=pick(calm?['Glass','Flute','Tines']:{
    Piano:['Saw','Organ','Brass'],
    Garage:['Organ','Pluck'],
    Tech:['Saw','Pluck'],
    Acid:['Saw','Brass'],
    Afro:['Pluck','Wood','Brass'],
    Coast:['Pluck','Glass','Saw'],
    Disco:['Strings','Saw','Brass'],
    Latin:['Brass','Organ'],
    Melodic:['Saw','Glass'],
    Bass:['Saw','Brass']
  }[s.profile]||['Organ','Pluck','Saw']);

  return {bars,bass,layer};
}

// the line a second drop adds: long notes above the riff that start where it rests, and move by step while it repeats.
// one held note answers the first and third bar, a short run of two or three the others.
function write_over(kit,riff) {
  const dice=song_dice(kit.state^0x51c3e), chords=kit.parts.bars;
  const land=chords.map(bar=>Array.from({length:15},(_,d)=>kit.land(d,bar,true).key));
  let best=null, high=-Infinity;

  for(let k=0;k<48;k++) {
    let at=5+Math.floor(dice()*6), score=0;

    const phrase=riff.map((bar,c)=>{
      const on=bar.map(x=>x[0]), free=[];

      for(let q=2;q<15;q++) {
        if (!on.includes(q)) {
          free.push(q);
        }
      }

      const starts=[], want=c%2?2+Math.floor(dice()*2):1;

      for(let tries=0;starts.length<want && tries<24;tries++) {
        const q=free[Math.floor(dice()*free.length)];

        if (q===undefined || !(c%2) && q>8 || starts.some(x=>Math.abs(x-q)<3)) {
          continue;
        }

        starts.push(q);
      }

      return starts.sort((a,b)=>a-b).map((q,i)=>{
        at=Math.max(4,Math.min(12,at+[-2,-1,-1,0,1,1,2][Math.floor(dice()*7)]));
        // right after a stroke of the riff is an answer to it.
        score+=on.includes(q-1)?.25:on.includes(q-2)?.15:0;
        return [q,at,+((starts[i+1]??16)-q-.15).toFixed(2)];
      });
    });

    const keys=chords.flatMap((_,c)=>phrase[c%4].map(([,d])=>land[c][d]));
    let leaps=0, still=0;

    keys.forEach((key,i)=>{
      const step=i?Math.abs(key-keys[i-1]):0;

      if (step>5) {
        leaps++;
      }

      if (i && !step) {
        still++;
      }
    });

    score-=(2*leaps+1.2*Math.max(0,still-keys.length*.25))/Math.max(1,keys.length)*4;
    score+=.4*Math.min(4,new Set(keys).size)+.3*dice();

    if (score>high) {
      high=score;
      best=phrase;
    }
  }

  return best;
}
