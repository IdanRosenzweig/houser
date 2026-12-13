'use strict';
// Research only. Renders kick, drum-bus and music stems from the real engine,
// runs them through a JavaScript prototype of the chain proposed in
// 02-mix-and-master.md, and writes loudness-matched A/B WAVs to
// dist/fable_2_research/. Nothing in the player imports this file and the
// engine is not modified. FFmpeg is used only for metering and WAV output.
//   node fable_2_research/scripts/bus-chain-experiment.cjs [preset] [seed] [bars] [targetLUFS]
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const {configuration,makeBank,createHouser}=require(path.join(__dirname,'../../tools/core.cjs'));
const [name='Deep House',seed='21',bars='48',target='-10']=process.argv.slice(2);
const rate=48000, bank=makeBank(rate), TARGET=+target;
const outDir=path.join(__dirname,'../../dist/fable_2_research');
fs.mkdirSync(outDir,{recursive:true});
const slug=name.toLowerCase().replace(/\s+/g,'-')+'-'+seed;

function render(mask) {
  const cfg={...configuration(name),seed:+seed};
  const frames=Math.round(rate*(+bars)*240/cfg.bpm);
  const L=new Float32Array(frames),R=new Float32Array(frames), beats=[];
  const engine=createHouser(rate,cfg,i=>{ if(i.section && i.beat===0) beats.push({t:Math.round(i.elapsed*rate),section:i.section}); },bank);
  engine.control({mask});
  for(let s=0;s<frames;s+=4096) engine.render(L.subarray(s,Math.min(frames,s+4096)),R.subarray(s,Math.min(frames,s+4096)));
  return {L,R,beats,frames,bpm:cfg.bpm};
}

const db=x=>20*Math.log10(Math.max(x,1e-12)), lin=d=>10**(d/20);
const coef=ms=>Math.exp(-1/(rate*ms/1000));

// Feed-forward log-domain compressor with a quadratic soft knee
// (Giannoulis, Massberg & Reiss 2012). Stereo-linked peak or RMS detection.
// Optional dual release: a slow envelope builds only under sustained reduction.
function compress(L,R,{threshold,ratio,knee,attack,release,slowRelease=0,rms=false}) {
  const aA=coef(attack), aR=coef(release), aS=slowRelease?coef(slowRelease):0, aSA=coef(300), aRms=coef(10);
  let env=0, fast=0, slow=0, sumGR=0, n=0, maxGR=0;
  const outL=new Float32Array(L.length), outR=new Float32Array(R.length);
  for(let i=0;i<L.length;i++) {
    let x=Math.max(Math.abs(L[i]),Math.abs(R[i]));
    if(rms) { env=aRms*env+(1-aRms)*x*x; x=Math.sqrt(env); }
    const xd=db(x), over=xd-threshold;
    let gr=0;
    if(2*over>knee) gr=over*(1-1/ratio);
    else if(2*Math.abs(over)<=knee) gr=(1-1/ratio)*(over+knee/2)**2/(2*knee);
    fast=gr>fast?aA*fast+(1-aA)*gr:aR*fast+(1-aR)*gr;
    if(slowRelease) slow=gr>slow?aSA*slow+(1-aSA)*gr:aS*slow+(1-aS)*gr;
    const g=Math.max(fast,slow);
    if(g>0.05) { sumGR+=g; n++; }
    maxGR=Math.max(maxGR,g);
    const k=lin(-g);
    outL[i]=L[i]*k; outR[i]=R[i]*k;
  }
  return {L:outL,R:outR,meanGR:n?sumGR/n:0,maxGR};
}

// First-order antiderivative antialiasing of f(u)=u/sqrt(1+u^2), scaled so the
// small-signal gain is 1 and the knee sits at c. Closed form from Vicanek 2024.
function softClip(L,R,c) {
  const out=[new Float32Array(L.length),new Float32Array(R.length)];
  [L,R].forEach((x,ch)=>{
    let prev=0;
    for(let i=0;i<x.length;i++) {
      const u=x[i]/c;
      out[ch][i]=c*(u+prev)/(Math.sqrt(1+u*u)+Math.sqrt(1+prev*prev));
      prev=u;
    }
  });
  return {L:out[0],R:out[1]};
}

// Lookahead limiter (Signalsmith 2022): required gain, moving minimum over the
// lookahead plus hold, a box-filter attack of the same length, exponential
// release, and the audio delayed by the lookahead.
function limit(L,R,{ceiling,lookaheadMs=3,holdMs=10,releaseMs=80}) {
  const n=L.length, la=Math.round(rate*lookaheadMs/1000), hold=Math.round(rate*holdMs/1000);
  const need=new Float32Array(n);
  for(let i=0;i<n;i++) { const p=Math.max(Math.abs(L[i]),Math.abs(R[i])); need[i]=p>ceiling?ceiling/p:1; }
  const win=la+hold, minG=new Float32Array(n), dq=[];
  for(let i=0;i<n+win;i++) {        // sliding minimum, window [i-win, i]
    if(i<n) { while(dq.length && need[dq[dq.length-1]]>=need[i]) dq.pop(); dq.push(i); }
    while(dq.length && dq[0]<i-win) dq.shift();
    const j=i-win; if(j>=0 && j<n) minG[j]=dq.length?need[dq[0]]:1;
  }
  // minG[j] = min(need[j..j+win]); smooth with a box filter of length la, then release.
  const outL=new Float32Array(n), outR=new Float32Array(n), aR=coef(releaseMs);
  let acc=0, g=1, maxRed=0; const box=new Float32Array(la);
  for(let i=0;i<n;i++) {
    acc+=minG[i]-box[i%la]; box[i%la]=minG[i];
    const want=i>=la?acc/la:Math.min(1,minG[i]);
    g=want<g?want:aR*g+(1-aR)*want;
    maxRed=Math.max(maxRed,-db(g));
    const k=i-la>=0?i-la:0;          // delay audio by the lookahead
    outL[i]=L[k]*g; outR[i]=R[k]*g;
  }
  return {L:outL,R:outR,maxReduction:maxRed};
}
const peakOf=(L,R)=>{ let p=0; for(let i=0;i<L.length;i++) p=Math.max(p,Math.abs(L[i]),Math.abs(R[i])); return p; };
const add=(...xs)=>{ const L=new Float32Array(xs[0].L.length),R=new Float32Array(xs[0].R.length);
  for(const x of xs) for(let i=0;i<L.length;i++) { L[i]+=x.L[i]; R[i]+=x.R[i]; } return {L,R}; };
const gain=(x,d)=>{ const k=lin(d); return {L:x.L.map(v=>v*k),R:x.R.map(v=>v*k)}; };

function toRaw(x) { const b=Buffer.allocUnsafe(x.L.length*8); for(let i=0;i<x.L.length;i++){ b.writeFloatLE(x.L[i],i*8); b.writeFloatLE(x.R[i],i*8+4);} return b; }
function ffmpeg(args,input) {
  const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-y',...args],{input,encoding:input?undefined:'utf8',maxBuffer:1<<28});
  if(r.status!==0) throw new Error(String(r.stderr).slice(-1500));
  return String(r.stderr);
}
const rawIn=['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0'];
// Integrated, LRA, true peak, max short-term (3 s) from FFmpeg's verbose log.
function meter(x) {
  const log=ffmpeg([...rawIn,'-af','ebur128=peak=true:framelog=info','-f','null','-'],toRaw(x));
  const S=[...log.matchAll(/ S:\s*(-?[0-9.]+)/g)].map(m=>+m[1]).filter(v=>v>-70);
  const s=log.split('Summary:').pop(), num=re=>{const m=s.match(re);return m?+m[1]:null;};
  const I=num(/I:\s*(-?[0-9.]+) LUFS/), TP=num(/Peak:\s*(-?[0-9.]+)/), maxS=Math.max(...S);
  return {I,maxS,LRA:num(/LRA:\s*(-?[0-9.]+) LU/),TP,PLR:+(TP-I).toFixed(1),PSR:+(TP-maxS).toFixed(1)};
}
function wav(x,file) { ffmpeg([...rawIn,'-c:a','pcm_s24le',file],toRaw(x)); }
// BS.1770 K-weighted loudness of a span (ungated), for section contrast.
function spanLufs(x,from,to) {
  const st=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585],[1,-2,1,-1.99004745483398,0.99007225036621]];
  let sum=0;
  for(const ch of [x.L,x.R]) {
    let y=ch;
    for(const [b0,b1,b2,a1,a2] of st) { const o=new Float32Array(y.length); let x1=0,x2=0,y1=0,y2=0;
      for(let i=0;i<y.length;i++){ const v=b0*y[i]+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1;x1=y[i];y2=y1;y1=v;o[i]=v; } y=o; }
    for(let i=from;i<to;i++) sum+=y[i]*y[i];
  }
  return -0.691+10*Math.log10(sum/(to-from));
}

const full=render(511), kick=render(1), drums=render(14), music=render(511^15);
// 1. Drum bus (clap, hats, perc; kick excluded): 2:1, 20 ms / 100 ms, 6 dB knee.
const drumPeak=db(peakOf(drums.L,drums.R));
const bus=compress(drums.L,drums.R,{threshold:drumPeak-16,ratio:2,knee:6,attack:20,release:100});
// 2. Soft clip kick + drum bus so kick peaks lose about 1.5 dB (knee at 1.556 × peak).
const kd=add(kick,bus), kdPeak=peakOf(kd.L,kd.R);
const clipped=softClip(kd.L,kd.R,1.556*kdPeak);
const kdOut=peakOf(clipped.L,clipped.R);
// 3. Mix bus glue: 2:1, 30 ms attack, 100 ms fast + 1 s slow release, RMS, ~1–2 dB on drops.
const mix=add(clipped,music), mixRms=(()=>{ let s=0; for(let i=0;i<mix.L.length;i++) s+=(mix.L[i]**2+mix.R[i]**2)/2; return db(Math.sqrt(s/mix.L.length)); })();
const glue=compress(mix.L,mix.R,{threshold:mixRms+1,ratio:2,knee:6,attack:30,release:100,slowRelease:1000,rms:true});
// 4–5. Gain to target, master soft clip (~1 dB of peak shaving), lookahead limiter at −1 dBFS.
function master(d) {
  const g=gain(glue,d), p=peakOf(g.L,g.R);
  const c=softClip(g.L,g.R,2.0*p);   // knee at 2 × peak: about −1 dB on the highest peak
  return limit(c.L,c.R,{ceiling:lin(-1.2)});
}
let d=0, out, m;
for(let i=0;i<6;i++) { out=master(d); m=meter(out); if(Math.abs(m.I-TARGET)<0.15) break; d+=TARGET-m.I; }
const a=meter(full);
// Section contrast: mean break vs first drop, before and after.
const spans=[]; for(const b of full.beats) { const l=spans.at(-1); if(l && l.section===b.section) continue; spans.push({...b}); }
spans.forEach((s,i)=>s.end=spans[i+1]?.t??full.frames);
const brk=spans.find(s=>s.section==='Break'), drop=spans.find(s=>s.section==='Drop');
const contrast=x=>brk&&drop?+(spanLufs(x,drop.t,drop.end)-spanLufs(x,brk.t,brk.end)).toFixed(1):null;

wav(full,path.join(outDir,`${slug}-A-original.wav`));
wav(out,path.join(outDir,`${slug}-B-chain.wav`));
// Loudness-matched copies (constant gain to −14 LUFS) for a fair comparison.
wav(gain(full,-14-a.I),path.join(outDir,`${slug}-A-original-matched.wav`));
wav(gain(out,-14-m.I),path.join(outDir,`${slug}-B-chain-matched.wav`));
console.log(JSON.stringify({preset:name,seed:+seed,bars:+bars,target:TARGET,
  drumBus:{meanGRdB:+bus.meanGR.toFixed(1),maxGRdB:+bus.maxGR.toFixed(1)},
  drumClipPeakReductionDb:+(db(kdPeak)-db(kdOut)).toFixed(1),
  glue:{meanGRdB:+glue.meanGR.toFixed(1),maxGRdB:+glue.maxGR.toFixed(1)},
  limiterMaxReductionDb:+out.maxReduction.toFixed(1),masterGainDb:+d.toFixed(1),
  original:{...a,dropMinusBreakLU:contrast(full)},chained:{...m,dropMinusBreakLU:contrast(out)}}));
