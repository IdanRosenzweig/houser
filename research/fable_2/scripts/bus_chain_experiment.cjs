'use strict';

// research only.
// renders kick, drum-bus and music stems from the real engine, runs them through a JavaScript prototype of the chain proposed in 02_mix_and_master.md, and writes loudness-matched A/B WAVs to dist/fable_2_research/.
// nothing in the player imports this file and the engine is not modified.
// FFmpeg is used only for metering and WAV output.
//   node research/fable_2/scripts/bus_chain_experiment.cjs [preset] [seed] [bars] [targetLUFS]
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const {configuration,make_bank,create_houser}=require('#core');
const [name='Deep House',seed='21',bars='48',target='-10']=process.argv.slice(2);
const rate=48000, bank=make_bank(rate), TARGET=+target;
const out_dir=path.join(require('#paths').folders.dist,'fable_2');
fs.mkdirSync(out_dir,{recursive:true});
const slug=name.toLowerCase().replace(/\s+/g,'-')+'-'+seed;

function render(mask) {
  const cfg={...configuration(name),seed:+seed};
  const frames=Math.round(rate*(+bars)*240/cfg.bpm);
  const L=new Float32Array(frames),R=new Float32Array(frames), beats=[];

  const engine=create_houser(rate,cfg,i=>{
    if (i.section && i.beat===0) {
      beats.push({t:Math.round(i.elapsed*rate),section:i.section});
    }
  },bank);

  engine.control({mask});
  for(let s=0;s<frames;s+=4096) engine.render(L.subarray(s,Math.min(frames,s+4096)),R.subarray(s,Math.min(frames,s+4096)));
  return {L,R,beats,frames,bpm:cfg.bpm};
}

const db=x=>20*Math.log10(Math.max(x,1e-12)), lin=d=>10**(d/20);
const coef=ms=>Math.exp(-1/(rate*ms/1000));

// feed-forward log-domain compressor with a quadratic soft knee (Giannoulis, Massberg & Reiss 2012).
// stereo-linked peak or RMS detection.
// optional dual release: a slow envelope builds only under sustained reduction.
function compress(L,R,{threshold,ratio,knee,attack,release,slow_release=0,rms=false}) {
  const a_a=coef(attack), aR=coef(release), a_s=slow_release?coef(slow_release):0, a_sa=coef(300), a_rms=coef(10);
  let env=0, fast=0, slow=0, sum_gr=0, n=0, max_gr=0;
  const out_l=new Float32Array(L.length), out_r=new Float32Array(R.length);

  for(let i=0;i<L.length;i++) {
    let x=Math.max(Math.abs(L[i]),Math.abs(R[i]));

    if (rms) {
      env=a_rms*env+(1-a_rms)*x*x;
      x=Math.sqrt(env);
    }

    const xd=db(x), over=xd-threshold;
    let gr=0;

    if (2*over>knee) {
      gr=over*(1-1/ratio);

    } else if (2*Math.abs(over)<=knee) {
      gr=(1-1/ratio)*(over+knee/2)**2/(2*knee);
    }

    fast=gr>fast?a_a*fast+(1-a_a)*gr:aR*fast+(1-aR)*gr;

    if (slow_release) {
      slow=gr>slow?a_sa*slow+(1-a_sa)*gr:a_s*slow+(1-a_s)*gr;
    }

    const g=Math.max(fast,slow);

    if (g>0.05) {
      sum_gr+=g;
      n++;
    }

    max_gr=Math.max(max_gr,g);
    const k=lin(-g);
    out_l[i]=L[i]*k;
    out_r[i]=R[i]*k;
  }

  return {L:out_l,R:out_r,mean_gr:n?sum_gr/n:0,max_gr};
}

// first-order antiderivative antialiasing of f(u)=u/sqrt(1+u^2), scaled so the small-signal gain is 1 and the knee sits at c.
// closed form from Vicanek 2024.
function soft_clip(L,R,c) {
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

// lookahead limiter (Signalsmith 2022): required gain, moving minimum over the lookahead plus hold, a box-filter attack of the same length, exponential release, and the audio delayed by the lookahead.
function limit(L,R,{ceiling,lookahead_ms=3,hold_ms=10,release_ms=80}) {
  const n=L.length, la=Math.round(rate*lookahead_ms/1000), hold=Math.round(rate*hold_ms/1000);
  const need=new Float32Array(n);
  for(let i=0;i<n;i++) { const p=Math.max(Math.abs(L[i]),Math.abs(R[i])); need[i]=p>ceiling?ceiling/p:1; }
  const win=la+hold, min_g=new Float32Array(n), dq=[];

  for(let i=0;i<n+win;i++) {        // sliding minimum, window [i-win, i]
    if (i<n) {
      while(dq.length && need[dq[dq.length-1]]>=need[i]) dq.pop();
      dq.push(i);
    }

    while(dq.length && dq[0]<i-win) dq.shift();
    const j=i-win;

    if (j>=0 && j<n) {
      min_g[j]=dq.length?need[dq[0]]:1;
    }
  }

  // min_g[j] = min(need[j..j+win]); smooth with a box filter of length la, then release.
  const out_l=new Float32Array(n), out_r=new Float32Array(n), aR=coef(release_ms);
  let acc=0, g=1, max_red=0;
  const box=new Float32Array(la);

  for(let i=0;i<n;i++) {
    acc+=min_g[i]-box[i%la];
    box[i%la]=min_g[i];
    const want=i>=la?acc/la:Math.min(1,min_g[i]);
    g=want<g?want:aR*g+(1-aR)*want;
    max_red=Math.max(max_red,-db(g));
    const k=i-la>=0?i-la:0;          // delay audio by the lookahead
    out_l[i]=L[k]*g;
    out_r[i]=R[k]*g;
  }

  return {L:out_l,R:out_r,max_reduction:max_red};
}

const peak_of=(L,R)=>{ let p=0; for(let i=0;i<L.length;i++) p=Math.max(p,Math.abs(L[i]),Math.abs(R[i])); return p; };

const add=(...xs)=>{
  const L=new Float32Array(xs[0].L.length),R=new Float32Array(xs[0].R.length);
  for(const x of xs) for(let i=0;i<L.length;i++) { L[i]+=x.L[i]; R[i]+=x.R[i]; }
  return {L,R};
};

const gain=(x,d)=>{ const k=lin(d); return {L:x.L.map(v=>v*k),R:x.R.map(v=>v*k)}; };

function to_raw(x) { const b=Buffer.allocUnsafe(x.L.length*8); for(let i=0;i<x.L.length;i++) { b.writeFloatLE(x.L[i],i*8); b.writeFloatLE(x.R[i],i*8+4);} return b; }

function ffmpeg(args,input) {
  const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-y',...args],{input,encoding:input?undefined:'utf8',maxBuffer:1<<28});

  if (r.status!==0) {
    throw new Error(String(r.stderr).slice(-1500));
  }

  return String(r.stderr);
}

const raw_in=['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0'];

// integrated, LRA, true peak, max short-term (3 s) from FFmpeg's verbose log.
function meter(x) {
  const log=ffmpeg([...raw_in,'-af','ebur128=peak=true:framelog=info','-f','null','-'],to_raw(x));
  const S=[...log.matchAll(/ S:\s*(-?[0-9.]+)/g)].map(m=>+m[1]).filter(v=>v>-70);
  const s=log.split('Summary:').pop(), num=re=>{const m=s.match(re);return m?+m[1]:null;};
  const I=num(/I:\s*(-?[0-9.]+) LUFS/), TP=num(/Peak:\s*(-?[0-9.]+)/), max_s=Math.max(...S);
  return {I,max_s,LRA:num(/LRA:\s*(-?[0-9.]+) LU/),TP,PLR:+(TP-I).toFixed(1),PSR:+(TP-max_s).toFixed(1)};
}

function wav(x,file) { ffmpeg([...raw_in,'-c:a','pcm_s24le',file],to_raw(x)); }

// BS.1770 K-weighted loudness of a span (ungated), for section contrast.
function span_lufs(x,from,to) {
  const st=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585],[1,-2,1,-1.99004745483398,0.99007225036621]];
  let sum=0;

  for(const ch of [x.L,x.R]) {
    let y=ch;

    for(const [b0,b1,b2,a1,a2] of st) {
      const o=new Float32Array(y.length);
      let x1=0,x2=0,y1=0,y2=0;
      for(let i=0;i<y.length;i++) { const v=b0*y[i]+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1;x1=y[i];y2=y1;y1=v;o[i]=v; }
      y=o;
    }

    for(let i=from;i<to;i++) sum+=y[i]*y[i];
  }

  return -0.691+10*Math.log10(sum/(to-from));
}

const full=render(511), kick=render(1), drums=render(14), music=render(511^15);
// 1. drum bus (clap, hats, perc; kick excluded): 2:1, 20 ms / 100 ms, 6 dB knee.
const drum_peak=db(peak_of(drums.L,drums.R));
const bus=compress(drums.L,drums.R,{threshold:drum_peak-16,ratio:2,knee:6,attack:20,release:100});
// 2. soft clip kick + drum bus so kick peaks lose about 1.5 dB (knee at 1.556 × peak).
const kd=add(kick,bus), kd_peak=peak_of(kd.L,kd.R);
const clipped=soft_clip(kd.L,kd.R,1.556*kd_peak);
const kd_out=peak_of(clipped.L,clipped.R);
// 3. mix bus glue: 2:1, 30 ms attack, 100 ms fast + 1 s slow release, RMS, ~1–2 dB on drops.
const mix=add(clipped,music), mix_rms=(()=>{ let s=0; for(let i=0;i<mix.L.length;i++) s+=(mix.L[i]**2+mix.R[i]**2)/2; return db(Math.sqrt(s/mix.L.length)); })();
const glue=compress(mix.L,mix.R,{threshold:mix_rms+1,ratio:2,knee:6,attack:30,release:100,slow_release:1000,rms:true});

// 4–5. gain to target, master soft clip (~1 dB of peak shaving), lookahead limiter at −1 dBFS.
function master(d) {
  const g=gain(glue,d), p=peak_of(g.L,g.R);
  const c=soft_clip(g.L,g.R,2.0*p);   // knee at 2 × peak: about −1 dB on the highest peak
  return limit(c.L,c.R,{ceiling:lin(-1.2)});
}

let d=0, out, m;

for(let i=0;i<6;i++) {
  out=master(d);
  m=meter(out);

  if (Math.abs(m.I-TARGET)<0.15) {
    break;
  }

  d+=TARGET-m.I;
}

const a=meter(full);
// section contrast: mean break vs first drop, before and after.
const spans=[];

for(const b of full.beats) {
  const l=spans.at(-1);

  if (l && l.section===b.section) {
    continue;
  }

  spans.push({...b});
}

spans.forEach((s,i)=>s.end=spans[i+1]?.t??full.frames);
const brk=spans.find(s=>s.section==='Break'), drop=spans.find(s=>s.section==='Drop');
const contrast=x=>brk&&drop?+(span_lufs(x,drop.t,drop.end)-span_lufs(x,brk.t,brk.end)).toFixed(1):null;

wav(full,path.join(out_dir,`${slug}-A-original.wav`));
wav(out,path.join(out_dir,`${slug}-B-chain.wav`));
// loudness-matched copies (constant gain to −14 LUFS) for a fair comparison.
wav(gain(full,-14-a.I),path.join(out_dir,`${slug}-A-original-matched.wav`));
wav(gain(out,-14-m.I),path.join(out_dir,`${slug}-B-chain-matched.wav`));

console.log(JSON.stringify({
  preset:name,
  seed:+seed,
  bars:+bars,
  target:TARGET,
  drum_bus:{mean_gr_db:+bus.mean_gr.toFixed(1),max_gr_db:+bus.max_gr.toFixed(1)},
  drum_clip_peak_reduction_db:+(db(kd_peak)-db(kd_out)).toFixed(1),
  glue:{mean_gr_db:+glue.mean_gr.toFixed(1),max_gr_db:+glue.max_gr.toFixed(1)},
  limiter_max_reduction_db:+out.max_reduction.toFixed(1),
  master_gain_db:+d.toFixed(1),
  original:{...a,drop_minus_break_lu:contrast(full)},
  chained:{...m,drop_minus_break_lu:contrast(out)}
}));
