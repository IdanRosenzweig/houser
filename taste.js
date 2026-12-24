'use strict';

// What you like. Like and Dislike judge the groove that is playing: its beat,
// chords, bass, stabs and riff. The voice, the mix and the style are not
// judged. A vote is kept as how that groove differs from what its style
// usually writes: busier hats, a bass with fewer notes, a riff that moves by
// step. What the liked ones share, and the disliked ones do not, becomes a
// lean for each trait, and the writer (writer.js) adds the leans to its score.
//
// The leans travel in a track's config as `taste` and stay as they were when
// the track was written, so a vote never changes what is playing, and the same
// config still gives the same track in an export or a jam.
//   vote   {key, base, up, at, traits:{name: distance from the style's usual}}
//   taste  {name: lean from -1 to 1}

// A taste from outside, or undefined when nothing in it can be used.
function tasteCheck(raw) {
  if(!raw || typeof raw!=='object') return undefined;
  const kept=Object.keys(songScales).filter(name=>Number.isFinite(raw[name]) && raw[name] && Math.abs(raw[name])<=1);
  return kept.length?Object.fromEntries(kept.map(name=>[name,raw[name]])):undefined;
}
function tasteVotes(raw) {
  return (Array.isArray(raw)?raw:[]).filter(vote=>vote && typeof vote.key==='string' && typeof vote.up==='boolean' &&
    Object.hasOwn(presets,vote.base) && vote.traits && typeof vote.traits==='object')
    .map(vote=>{ const {at,...rest}=vote;return Number.isFinite(at) && Math.abs(at)<8e15?vote:rest; }).slice(0,200);
}

// The parts of the playing groove that the writer wrote. A row drawn by hand
// and a line from Remix are your own work and say nothing about the writer.
function tasteTraits(config,idea) {
  const beat=playedBeat(config), all=songTraits('beat',beat), own=config.variants||{};
  ['kicks','ghosts','hats','perc'].forEach((name,i)=>{ if(beat.edited[i]) delete all[name]; });
  if(!idea?.song) return all;
  Object.assign(all,songTraits('chords',idea.song));
  if(!own.bass) Object.assign(all,songTraits('bass',idea.line));
  if(!own.chords) Object.assign(all,songTraits('stab',idea.stab));
  if(!own.lead && idea.written) Object.assign(all,songTraits('riff',{rhythm:idea.rhythm,degrees:idea.motif,quote:idea.quote}));
  return all;
}
const tasteKey=(config,idea)=>JSON.stringify([config.base,playedBeat(config).rows,idea.song,idea.line,idea.stab,idea.rhythm,idea.motif]);

// What these settings usually write: the mean of each trait over other seeds,
// with no taste at work.
function tasteUsual(config,count=24) {
  const plain={...config,grid:null,variants:{bass:0,chords:0,lead:0}}, sums={}, seen={};
  delete plain.taste;
  for(let i=0;i<count;i++) {
    const one={...plain,seed:(i*2654435761+977)>>>0};
    let idea=null;
    makeScore(one,()=>{},()=>{},beat=>{ idea??=beat.loopIdea; }).playStep();
    for(const [name,value] of Object.entries(tasteTraits(one,idea))) { sums[name]=(sums[name]||0)+value;seen[name]=(seen[name]||0)+1; }
  }
  return Object.fromEntries(Object.keys(sums).map(name=>[name,sums[name]/seen[name]]));
}
function tasteVote(config,idea,up,usual=tasteUsual(config)) {
  const traits={};
  for(const [name,value] of Object.entries(tasteTraits(config,idea))) {
    const far=(value-usual[name])/songScales[name];
    if(Number.isFinite(far)) traits[name]=+Math.max(-3,Math.min(3,far)).toFixed(2);
  }
  return {key:tasteKey(config,idea),base:config.base,up,traits};
}

// The leans for one style: a ridge regression of the votes on the traits, so
// a trait gets the credit only for what the others do not explain. The
// constant takes up a habit of liking most things. Votes in the style count in
// full and the others for less, and a few votes give small leans.
function tasteFor(votes,base) {
  const names=Object.keys(songScales), size=names.length+1;
  if(!votes.length) return undefined;
  const rows=votes.map(vote=>({x:[...names.map(name=>Number.isFinite(vote.traits[name])?Math.max(-3,Math.min(3,vote.traits[name])):0),1],
    y:vote.up?1:-1,weight:vote.base===base?1:.4}));
  const m=Array.from({length:size},(_,i)=>[...Array.from({length:size},(_,j)=>
    rows.reduce((sum,{x,weight})=>sum+weight*x[i]*x[j],i===j?4:0)),rows.reduce((sum,{x,y,weight})=>sum+weight*x[i]*y,0)]);
  // Gauss-Jordan. The ridge keeps every pivot above zero.
  for(let i=0;i<size;i++) {
    const pivot=m[i][i];
    for(let j=i;j<=size;j++) m[i][j]/=pivot;
    for(let k=0;k<size;k++) if(k!==i) { const by=m[k][i]; for(let j=i;j<=size;j++) m[k][j]-=by*m[i][j]; }
  }
  const taste={};
  names.forEach((name,i)=>{
    const lean=+Math.max(-1,Math.min(1,2.4*m[i][size])).toFixed(2);
    if(Math.abs(lean)>=.03) taste[name]=lean;
  });
  return tasteCheck(taste);
}
// Every style's leans, for Auto, which picks the style of the next track.
const tasteMap=votes=>Object.fromEntries(Object.keys(presets).map(base=>[base,tasteFor(votes,base)]).filter(([,taste])=>taste));
