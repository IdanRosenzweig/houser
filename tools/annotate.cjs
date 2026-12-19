// Measure every studio vocal clip and write the results into recordings.js
// as recordingMarks(). The score reads them to place a line so that its last
// word starts on a downbeat, and the scorecard reads them to check that.
//   node tools/annotate.cjs           print the table
//   node tools/annotate.cjs --write   also patch recordings.js
// Per clip: last  = where the last word starts, in sixteenths from the start
//                   of the clip at the clip's own tempo;
//           level = RMS of the sung part in dBFS (frames within 30 dB of the
//                   loudest frame);
//           ess   = share of that energy above 5 kHz, in percent;
//           notes = how much each of the twelve pitch classes is sung, C
//                   first, one digit each from 0 to 9;
//           starts= where syllables start, in hundredths of a second.
// It also writes recordingPitch(): the sung pitch every 10 ms as two hex
// digits, 00 for no pitch, otherwise quarter-semitones above MIDI note 30.
const fs=require('node:fs'), path=require('node:path');
const core=require('./core.cjs');
const rate=44100, frame=Math.round(rate*.005);
const map=core.recordingMap(), bank=core.studioBank();
const marks={};
for(const id of Object.keys(map)) {
  const x=bank[id].left, clip=map[id], n=Math.floor(x.length/frame);
  // Energy in 5 ms frames, then smoothed over 25 ms.
  const energy=new Float64Array(n), smooth=new Float64Array(n);
  let high=0, low=0, top=0;
  const pole=Math.exp(-2*Math.PI*5000/rate);
  for(let i=0;i<n;i++) {
    let e=0;
    for(let j=i*frame;j<(i+1)*frame;j++) e+=x[j]*x[j];
    energy[i]=e/frame;
  }
  for(let i=0;i<n;i++) {
    let e=0, count=0;
    for(let j=Math.max(0,i-2);j<=Math.min(n-1,i+2);j++) { e+=energy[j]; count++; }
    smooth[i]=e/count;
  }
  const peak=Math.max(...smooth), floor=peak*1e-3;
  let sum=0, frames=0, all=0;
  for(let i=0;i<n;i++) if(smooth[i]>floor) { sum+=energy[i]; frames++; }
  for(let j=0;j<x.length;j++) { low=pole*low+(1-pole)*x[j]; const h=x[j]-low; top+=h*h; all+=x[j]*x[j]; }
  // Word starts: the level climbs at least 8 dB within 60 ms to within 14 dB
  // of the loudest frame, and no other start lies in the 140 ms before it.
  const dB=v=>10*Math.log10(v+1e-12), starts=[];
  for(let i=1;i<n;i++) {
    if(dB(smooth[i])<dB(peak)-14) continue;
    let before=Infinity;
    for(let j=Math.max(0,i-12);j<i;j++) before=Math.min(before,dB(smooth[j]));
    if(i<12) before=Math.min(before,-120);
    if(dB(smooth[i])-before>=8 && (!starts.length || i-starts.at(-1)>=28)) starts.push(i);
  }
  // A start is where the climb begins, a few frames before it is detected.
  // The starts found are syllables more than words. Count the syllables the
  // text has (groups of vowels, less a silent final e) and take the start
  // that opens the last word, counting back from the last start that still
  // has a fifth of a second of the clip after it.
  const syllables=word=>{
    const w=word.toLowerCase().replace(/[^a-z]/g,'');
    const groups=(w.replace(/e$/,'').match(/[aeiouy]+/g)||[]).length;
    return Math.max(1,groups);
  };
  const list=clip.words.split(/\s+/), words=list.reduce((sum,w)=>sum+syllables(w),0), tail=syllables(list.at(-1));
  const sounding=starts.filter(i=>(n-i)*frame/rate>=.2);
  let last=sounding.length?sounding[Math.max(0,sounding.length-tail)]:0;
  while(last>0 && smooth[last-1]<smooth[last] && dB(smooth[last-1])>dB(peak)-30) last--;
  const seconds=last*frame/rate, steps=seconds*clip.bpm/15;
  // Pitch every 10 ms: normalised autocorrelation of the clip at a quarter
  // of its rate, over 33 ms, for 75 to 610 Hz. The shortest lag within a
  // tenth of the best one is the period.
  const small=new Float32Array(x.length>>2);
  for(let i=0;i<small.length;i++) small[i]=(x[4*i]+x[4*i+1]+x[4*i+2]+x[4*i+3])/4;
  const hop=110.25, span=364, track=[];
  for(let k=0;k*hop+span+148<small.length;k++) {
    const at=Math.round(k*hop);
    let own=0;
    for(let j=0;j<span;j++) own+=small[at+j]**2;
    const scores=[];
    let best=0;
    for(let lag=17;lag<=148;lag++) {
      let xy=0, other=0;
      for(let j=0;j<span;j++) { xy+=small[at+j]*small[at+j+lag]; other+=small[at+j+lag]**2; }
      scores[lag]=xy/Math.sqrt(own*other+1e-12);
      if(lag>17 && lag<148) best=Math.max(best,scores[lag]);
    }
    let midi=0;
    if(best>.6 && own/span>peak*2e-3) for(let lag=18;lag<148;lag++) {
      if(scores[lag]<.9*best || scores[lag]<scores[lag-1] || scores[lag]<scores[lag+1]) continue;
      const a=scores[lag-1], b=scores[lag], c=scores[lag+1], exact=lag+.5*(a-c)/(a-2*b+c||1);
      midi=69+12*Math.log2(11025/exact/440);
      break;
    }
    track.push(midi);
  }
  // A lone frame an octave or more from both neighbours is a slip.
  for(let i=1;i<track.length-1;i++) if(track[i] && track[i-1] && track[i+1] && Math.abs(track[i]-track[i-1])>5 && Math.abs(track[i]-track[i+1])>5) track[i]=(track[i-1]+track[i+1])/2;
  const classes=new Float64Array(12);
  for(const m of track) if(m) classes[((Math.round(m)%12)+12)%12]++;
  const most=Math.max(1,...classes);
  marks[id]={last:+Math.min(steps,clip.steps-1).toFixed(2),level:+dB(sum/Math.max(1,frames)).toFixed(1),ess:+(100*top/all).toFixed(1),starts:starts.length,words,
    notes:Array.from(classes,v=>Math.round(9*v/most)).join(''),
    onsets:starts.map(i=>{ let s=i; while(s>0 && smooth[s-1]<smooth[s] && dB(smooth[s-1])>dB(peak)-30) s--; return Math.round(s*frame/rate*100); }),
    pitch:track.map(m=>m?Math.min(255,Math.max(1,Math.round((m-30)*4))).toString(16).padStart(2,'0'):'00').join(''),
    voiced:track.filter(Boolean).length/Math.max(1,track.length)};
}
const rows=Object.entries(marks);
const levels=rows.map(([,m])=>m.level).sort((a,b)=>a-b);
console.log('clips',rows.length,'level dBFS: lowest',levels[0],'median',levels[levels.length>>1],'highest',levels.at(-1));
console.log('starts found equal to the word count in',rows.filter(([,m])=>m.starts===m.words).length,'clips; fewer in',rows.filter(([,m])=>m.starts<m.words).length,'; more in',rows.filter(([,m])=>m.starts>m.words).length);
for(const [id,m] of rows.slice(0,12)) console.log(id.padEnd(12),JSON.stringify({...m,pitch:undefined}),map[id].words,'/',map[id].steps);
console.log('voiced share of frames: median',rows.map(([,m])=>m.voiced).sort((a,b)=>a-b)[rows.length>>1].toFixed(2));
if(process.argv.includes('--write')) {
  const file=path.join(__dirname,'..','recordings.js');
  let text=fs.readFileSync(file,'utf8');
  // Where the packer left the landing pitch open, it is the steady pitch the
  // last word is sung at, or none if it never settles.
  for(const [id,m] of rows) if(map[id].pitch===-1) {
    const from=Math.round(m.last*1500/map[id].bpm), heard=[];
    for(let k=from+4;k<from+60;k++) { const v=parseInt(m.pitch.substr(2*k,2),16); if(v) heard.push(30+v/4); }
    heard.sort((a,b)=>a-b);
    const at=q=>heard[Math.floor(q*(heard.length-1))], steady=heard.length>9 && at(.75)-at(.25)<1.6;
    text=text.replace(new RegExp('("'+id+'": \\{[^}]*"pitch": )-1'),(_,head)=>head+(steady?Math.round(at(.5))%12:'null'));
  }
  // Pieces cut from longer files carry a rough place in the bar. Move each one
  // by up to a sixteenth, so that its last word starts on an eighth.
  for(const [id,m] of rows) if(/^(ib|hl|mm|om|eh|dw|sd|sh)_/.test(id)) {
    const at=map[id].offset+m.last, offset=map[id].offset+2*Math.round(at/2)-at;
    text=text.replace(new RegExp('("'+id+'": \\{[^}]*"offset": )[\\d.]+'),(_,head)=>head+(offset<0?offset+2:offset).toFixed(5));
  }
  const body='// Generated by tools/annotate.cjs from the clips themselves: where the last\n// word starts (sixteenths from the start of the clip), the sung level in\n// dBFS, and the share of energy above 5 kHz in percent.\nfunction recordingMarks() {\n  return {\n'+
    rows.map(([id,m])=>'    '+JSON.stringify(id)+': ['+m.last+','+m.level+','+m.ess+','+JSON.stringify(m.notes)+','+JSON.stringify(m.onsets)+']').join(',\n')+'\n  };\n}\n'+
    '// The sung pitch of each clip every 10 ms, two hex digits a frame: 00 for no\n// pitch, otherwise quarter-semitones above MIDI note 30.\nfunction recordingPitch() {\n  return {\n'+
    rows.map(([id,m])=>'    '+JSON.stringify(id)+': '+JSON.stringify(m.pitch)).join(',\n')+'\n  };\n}\n';
  const from=text.indexOf('// Generated by tools/annotate.cjs'), to=text.indexOf('function recordingPCM()');
  text=from>=0?text.slice(0,from)+body+text.slice(to):text.slice(0,to)+body+text.slice(to);
  fs.writeFileSync(file,text);
  console.log('Wrote',rows.length,'marks to recordings.js');
}
