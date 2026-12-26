'use strict';

// research only.
// renders factory presets offline and measures loudness, dynamics, spectrum, stereo and per-section contrast.
// nothing in the player imports this file.
// usage:
//   node research/fable_2/scripts/baseline_audio.cjs [bars] > research/fable_2/data/baseline_audio.json
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const {presets,configuration,make_bank,create_houser,channels}=require('#core');
const rate=48000, bank=make_bank(rate);
const BARS=+(process.argv[2]||64);
const SEEDS=[21,71];

// ITU-R BS.1770 K-weighting at 48 kHz.
function k_weight(x) {
  const st=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585],[1,-2,1,-1.99004745483398,0.99007225036621]];
  let y=x;

  for(const [b0,b1,b2,a1,a2] of st) {
    const out=new Float32Array(y.length);
    let x1=0,x2=0,y1=0,y2=0;

    for(let i=0;i<y.length;i++) {
      const v=b0*y[i]+b1*x1+b2*x2-a1*y1-a2*y2;
      x2=x1;
      x1=y[i];
      y2=y1;
      y1=v;
      out[i]=v;
    }

    y=out;
  }

  return y;
}

const lufs_of=ms=>-0.691+10*Math.log10(ms+1e-20);

function gated_loudness(kl,kr,from=0,to=kl.length) {
  const block=Math.round(0.4*rate), hop=Math.round(0.1*rate), blocks=[];

  for(let s=from;s+block<=to;s+=hop) {
    let sum=0;
    for(let i=s;i<s+block;i++) sum+=kl[i]*kl[i]+kr[i]*kr[i];
    blocks.push(sum/block);
  }

  const abs=blocks.filter(z=>lufs_of(z)>-70);

  if (!abs.length) {
    return -Infinity;
  }

  const rel=lufs_of(abs.reduce((a,b)=>a+b,0)/abs.length)-10;
  const kept=abs.filter(z=>lufs_of(z)>rel);
  return lufs_of(kept.reduce((a,b)=>a+b,0)/kept.length);
}

function plain_loudness(kl,kr,from,to) {
  let sum=0;
  for(let i=from;i<to;i++) sum+=kl[i]*kl[i]+kr[i]*kr[i];
  return lufs_of(sum/Math.max(1,to-from));
}

function ffmpeg_meter(left,right) {
  const n=left.length, data=Buffer.allocUnsafe(n*8);
  for(let i=0;i<n;i++) { data.writeFloatLE(left[i],i*8); data.writeFloatLE(right[i],i*8+4); }
  const m=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-af','ebur128=peak=true','-f','null','-'],{input:data,encoding:'utf8',maxBuffer:1<<28});
  const s=m.stderr.split('Summary:').pop();
  const num=re=>{const r=s.match(re);return r?+r[1]:null;};
  return {I:num(/I:\s*(-?[0-9.]+) LUFS/),LRA:num(/LRA:\s*(-?[0-9.]+) LU/),TP:num(/Peak:\s*(-?[0-9.]+)/)};
}

// radix-2 FFT, in place.
function fft(re,im) {
  const n=re.length;

  for(let i=1,j=0;i<n;i++) {
    let bit=n>>1;
    for(;j&bit;bit>>=1) j^=bit;
    j^=bit;

    if (i<j) {
      [re[i],re[j]]=[re[j],re[i]];
      [im[i],im[j]]=[im[j],im[i]];
    }
  }

  for(let len=2;len<=n;len<<=1) {
    const ang=-2*Math.PI/len, wr=Math.cos(ang), wi=Math.sin(ang);

    for(let i=0;i<n;i+=len) {
      let cr=1,ci=0;

      for(let k=0;k<len/2;k++) {
        const a=i+k,b=a+len/2;
        const tr=re[b]*cr-im[b]*ci, ti=re[b]*ci+im[b]*cr;
        re[b]=re[a]-tr;
        im[b]=im[a]-ti;
        re[a]+=tr;
        im[a]+=ti;
        const nr=cr*wr-ci*wi;
        ci=cr*wi+ci*wr;
        cr=nr;
      }
    }
  }
}

const N=8192, hann=Float64Array.from({length:N},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/N));

function spectrum(sig,from=0,to=sig.length) {
  const pow=new Float64Array(N/2);
  let frames=0;

  for(let s=from;s+N<=to;s+=N/2) {
    const re=new Float64Array(N), im=new Float64Array(N);
    for(let i=0;i<N;i++) re[i]=sig[s+i]*hann[i];
    fft(re,im);
    for(let k=0;k<N/2;k++) pow[k]+=re[k]*re[k]+im[k]*im[k];
    frames++;
  }

  for(let k=0;k<N/2;k++) pow[k]/=Math.max(1,frames);
  return pow;
}

const octave_centres=[31.5,63,125,250,500,1000,2000,4000,8000,16000];

function bands(pow) {
  const hz=k=>k*rate/N;
  const total=pow.reduce((a,b)=>a+b,0);

  return octave_centres.map(c=>{
    let e=0;

    for(let k=1;k<pow.length;k++) {
      const f=hz(k);

      if (f>=c/Math.SQRT2 && f<c*Math.SQRT2) {
        e+=pow[k];
      }
    }

    return +(10*Math.log10(e/total+1e-20)).toFixed(1);
  });
}

function range_energy(pow,lo,hi) {
  let e=0;

  for(let k=1;k<pow.length;k++) {
    const f=k*rate/N;

    if (f>=lo && f<hi) {
      e+=pow[k];
    }
  }

  return e;
}

// least-squares slope of 1/3-octave power (dB) against log2(f), 100 Hz–10 kHz.
function slope(pow) {
  const xs=[],ys=[];

  for(let c=100;c<=10000;c*=2**(1/3)) {
    const e=range_energy(pow,c/2**(1/6),c*2**(1/6));
    xs.push(Math.log2(c));
    ys.push(10*Math.log10(e+1e-20));
  }

  const mx=xs.reduce((a,b)=>a+b)/xs.length, my=ys.reduce((a,b)=>a+b)/ys.length;
  let num=0,den=0;
  for(let i=0;i<xs.length;i++) { num+=(xs[i]-mx)*(ys[i]-my); den+=(xs[i]-mx)**2; }
  return +(num/den).toFixed(2);
}

function render(name,seed,bars,mask=511) {
  const cfg={...configuration(name),seed};
  const frames=Math.round(rate*bars*240/cfg.bpm);
  const L=new Float32Array(frames),R=new Float32Array(frames), beats=[];

  const engine=create_houser(rate,cfg,info=>{
    if (info.section) {
      beats.push({t:Math.round(info.elapsed*rate),section:info.section,bar:info.bar,beat:info.beat,groove:info.groove});
    }
  },bank);

  engine.control({mask});
  const B=4096;
  for(let s=0;s<frames;s+=B) engine.render(L.subarray(s,Math.min(frames,s+B)),R.subarray(s,Math.min(frames,s+B)));
  return {cfg,L,R,beats,frames};
}

const out={bars:BARS,seeds:SEEDS,presets:{}};

for(const name of Object.keys(presets)) {
  const rows=[];

  for(const seed of SEEDS) {
    const {cfg,L,R,beats,frames}=render(name,seed,BARS);
    const kl=k_weight(L), kr=k_weight(R);
    const meter=ffmpeg_meter(L,R);
    let peak=0,sum=0,side_e=0,mid_e=0;
    const mid=new Float32Array(frames), side=new Float32Array(frames);

    for(let i=0;i<frames;i++) {
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
      sum+=(L[i]*L[i]+R[i]*R[i])/2;
      mid[i]=(L[i]+R[i])/2;
      side[i]=(L[i]-R[i])/2;
      mid_e+=mid[i]*mid[i];
      side_e+=side[i]*side[i];
    }

    const rms=Math.sqrt(sum/frames);
    const pm=spectrum(mid), ps=spectrum(side);
    // section spans from the beat reports (bar boundaries only).
    const spans=[];

    for(const b of beats) {
      if (b.beat!==0) {
        continue;
      }

      const last=spans.at(-1);

      if (last && last.section===b.section) {
        last.bars++;

      } else {
        spans.push({section:b.section,start:b.t,bars:1});
      }
    }

    for(let i=0;i<spans.length;i++) spans[i].end=spans[i+1]?.start??frames;

    const sections=spans.map(sp=>{
      const p=spectrum(mid,sp.start,sp.end), tot=p.reduce((a,b)=>a+b,0)||1e-20;

      return {
        section:sp.section,
        bars:sp.bars,
        lufs:+plain_loudness(kl,kr,sp.start,sp.end).toFixed(1),
        sub:+(10*Math.log10(range_energy(p,20,100)/tot+1e-20)).toFixed(1),
        air:+(10*Math.log10(range_energy(p,5000,20000)/tot+1e-20)).toFixed(1)
      };
    });

    // two-bar windows around the first drop: last 2 bars of build vs first 2 of drop.
    const bar_frames=rate*240/cfg.bpm;
    const drop_start=spans.find(s=>s.section==='Drop')?.start;
    let drop_contrast=null;

    if (drop_start!==undefined) {
      const w=Math.round(2*bar_frames);
      const hook=spans.find(s=>s.section==='Hook');

      drop_contrast={
        build_last2:+plain_loudness(kl,kr,drop_start-w,drop_start).toFixed(1),
        drop_first2:+plain_loudness(kl,kr,drop_start,drop_start+w).toFixed(1),
        hook:hook?+plain_loudness(kl,kr,hook.start,hook.end).toFixed(1):null,
        drop:+plain_loudness(kl,kr,drop_start,Math.min(frames,drop_start+Math.round(8*bar_frames))).toFixed(1),
        seconds_without_kick:null
      };
    }

    const total_mid=pm.reduce((a,b)=>a+b,0);

    rows.push({
      seed,
      bpm:cfg.bpm,
      meter,
      lufs_js:+gated_loudness(kl,kr).toFixed(1),
      sample_peak_db:+(20*Math.log10(peak)).toFixed(2),
      crest_db:+(20*Math.log10(peak/rms)).toFixed(1),
      plr:meter.TP!==null&&meter.I!==null?+(meter.TP-meter.I).toFixed(1):null,
      side_to_mid_db:+(10*Math.log10(side_e/mid_e)).toFixed(1),
      sub_side_to_mid_db:+(10*Math.log10(range_energy(ps,20,120)/range_energy(pm,20,120))).toFixed(1),
      octave_bands_db:bands(pm),
      tilt_db_per_oct:slope(pm),
      below_100_db:+(10*Math.log10(range_energy(pm,20,100)/total_mid)).toFixed(1),
      sections,
      drop_contrast
    });
  }

  out.presets[name]=rows;
  process.stderr.write(name+' done\n');
}

// per-stem loudness for seed 21, bars 9-24 (hook onward), relative to full mix.
out.stems={};

for(const name of Object.keys(presets)) {
  const full=render(name,21,24);
  const bar=Math.round(rate*240/full.cfg.bpm), from=8*bar;
  const ref=plain_loudness(k_weight(full.L.subarray(from)),k_weight(full.R.subarray(from)),0,full.frames-from);
  const row={full:+ref.toFixed(1)};

  channels.forEach((ch,k)=>{
    const r=render(name,21,24,1<<k);
    const v=plain_loudness(k_weight(r.L.subarray(from)),k_weight(r.R.subarray(from)),0,r.frames-from);
    row[ch]=Number.isFinite(v)?+(v-ref).toFixed(1):null;
  });

  out.stems[name]=row;
  process.stderr.write(name+' stems done\n');
}

console.log(JSON.stringify(out,null,1));
