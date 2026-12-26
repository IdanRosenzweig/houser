// research only. micro-benchmarks of per-sample DSP kernels in V8 (ns per voice-sample). run: node research/fable_2/scripts/dsp_bench.cjs
const N = 48000 * 20; // 20 s of audio per test
const rate = 48000;
function table(h) { const t = new Float32Array(2049); for (let k=1;k<=h;k++) for (let j=0;j<2048;j++) t[j]+=Math.sin(k*j*Math.PI/1024)/k; t[2048]=t[0]; return t; }
const T = table(48);
const IN=new Float32Array(4096).map(()=>Math.random()*2-1);

function bench(name, fn) {
  fn(10000); // warm
  fn(10000);
  const t0 = process.hrtime.bigint();
  const r = fn(N);
  const dt = Number(process.hrtime.bigint() - t0);
  console.log(name.padEnd(48), (dt / N).toFixed(2), 'ns/sample', r === 12345 ? '' : '');
}

let sink = 0;

// 1. houser-like: 3 wavetable reads with linear interpolation + envelope
bench('3-layer wavetable (current style)', n => {
  let x=0,y=0,z=0,p=110*2048/rate,a=1,s=0;

  for (let i=0;i<n;i++) {
    let k=x|0, v=T[k]+(x-k)*(T[k+1]-T[k]);
    k=y|0;
    v+=0.4*(T[k]+(y-k)*(T[k+1]-T[k]));
    k=z|0;
    v+=0.3*(T[k]+(z-k)*(T[k+1]-T[k]));
    x+=p;
    y+=p*1.003;
    z+=p*2.01;

    if (x>=2048) {
      x-=2048;
    }

    if (y>=2048) {
      y-=2048;
    }

    if (z>=2048) {
      z-=2048;
    }

    a*=0.99999;
    s+=v*a;
  }

  sink+=s;
});

// 2. TPT SVF LP, coefficient updated per sample with Math.tan
bench('TPT SVF + tan() every sample', n => {
  let s1=0,s2=0,s=0,env=1;

  for (let i=0;i<n;i++) {
    const inp = IN[i&4095];
    const g=Math.tan(Math.PI*(200+3000*env)/rate), k=0.5;
    const hp=(inp-(2*0.25+g)*s1-s2)/(1+2*0.25*g+g*g);
    const bp=g*hp+s1;
    const lp=g*bp+s2;
    s1=g*hp+bp;
    s2=g*bp+lp;
    env*=0.9999;
    s+=lp;
  }

  sink+=s;
});

// 3. TPT SVF LP with coefficient updated every 16 samples
bench('TPT SVF + tan() every 16 samples', n => {
  let s1=0,s2=0,s=0,env=1,g=0,d=1;

  for (let i=0;i<n;i++) {
    if ((i&15)===0) {
      g=Math.tan(Math.PI*(200+3000*env)/rate);
      d=1/(1+0.5*g+g*g);
    }

    const inp = IN[i&4095];
    const hp=(inp-(0.5+g)*s1-s2)*d;
    const bp=g*hp+s1;
    const lp=g*bp+s2;
    s1=g*hp+bp;
    s2=g*bp+lp;
    env*=0.9999;
    s+=lp;
  }

  sink+=s;
});

// 4. linear 4-pole TPT ladder (Zavalishin ch.5) with solved zero-delay feedback
bench('TPT 4-pole ladder linear (ZDF solve)', n => {
  let s1=0,s2=0,s3=0,s4=0,s=0,G=0,g=0,env=1;
  const k=3.2;

  for (let i=0;i<n;i++) {
    if ((i&15)===0) {
      g=Math.tan(Math.PI*(200+3000*env)/rate);
      G=g/(1+g);
    }

    const inp=IN[i&4095];
    const S=(G*G*G*s1+G*G*s2+G*s3+s4)/(1+g); // feedback estimate
    const G4=G*G*G*G;
    const u=(inp-k*S)/(1+k*G4);
    let v=(u-s1)*G;
    let y1=v+s1;
    s1=y1+v;
    v=(y1-s2)*G;
    let y2=v+s2;
    s2=y2+v;
    v=(y2-s3)*G;
    let y3=v+s3;
    s3=y3+v;
    v=(y3-s4)*G;
    let y4=v+s4;
    s4=y4+v;
    env*=0.9999;
    s+=y4;
  }

  sink+=s;
});

// 5. same ladder with Math.tanh on input of feedback (one nonlinearity)
bench('ladder + Math.tanh feedback', n => {
  let s1=0,s2=0,s3=0,s4=0,s=0,G=0,g=0,env=1;
  const k=3.2;

  for (let i=0;i<n;i++) {
    if ((i&15)===0) {
      g=Math.tan(Math.PI*(200+3000*env)/rate);
      G=g/(1+g);
    }

    const inp=IN[i&4095];
    const S=(G*G*G*s1+G*G*s2+G*s3+s4)/(1+g);
    const G4=G*G*G*G;
    const u=Math.tanh((inp-k*S)/(1+k*G4));
    let v=(u-s1)*G;
    let y1=v+s1;
    s1=y1+v;
    v=(y1-s2)*G;
    let y2=v+s2;
    s2=y2+v;
    v=(y2-s3)*G;
    let y3=v+s3;
    s3=y3+v;
    v=(y3-s4)*G;
    let y4=v+s4;
    s4=y4+v;
    env*=0.9999;
    s+=y4;
  }

  sink+=s;
});

// 6. ladder with rational tanh approx at each of 4 stages (Huovilainen-style flavour)
const rt = x => { const x2=x*x; const y = x*(27+x2)/(27+9*x2); return y>1?1:(y<-1?-1:y); };

bench('ladder + rational tanh x5 (per stage)', n => {
  let s1=0,s2=0,s3=0,s4=0,s=0,G=0,g=0,env=1;
  const k=3.2;

  for (let i=0;i<n;i++) {
    if ((i&15)===0) {
      g=Math.tan(Math.PI*(200+3000*env)/rate);
      G=g/(1+g);
    }

    const inp=IN[i&4095];
    const S=(G*G*G*s1+G*G*s2+G*s3+s4)/(1+g);
    const G4=G*G*G*G;
    const u=rt((inp-k*S)/(1+k*G4));
    let v=(u-rt(s1))*G;
    let y1=v+s1;
    s1=y1+v;
    v=(rt(y1)-rt(s2))*G;
    let y2=v+s2;
    s2=y2+v;
    v=(y2-s3)*G;
    let y3=v+s3;
    s3=y3+v;
    v=(y3-s4)*G;
    let y4=v+s4;
    s4=y4+v;
    env*=0.9999;
    s+=y4;
  }

  sink+=s;
});

// 7. PolyBLEP saw (2-sample polynomial residual)
function blep(t, dt){
  if (t<dt) {
    t/=dt;
    return t+t-t*t-1;
  }

  if (t>1-dt) {
    t=(t-1)/dt;
    return t*t+t+t+1;
  }

  return 0;
}

bench('PolyBLEP saw x1', n => {
  let ph=0,dt=110/rate,s=0;

  for(let i=0;i<n;i++) {
    let v=2*ph-1-blep(ph,dt);
    ph+=dt;

    if (ph>=1) {
      ph-=1;
    }

    s+=v;
  }

  sink+=s;
});

bench('PolyBLEP supersaw x7 (+1-pole HP)', n => {
  const ph=new Float64Array(7).map(()=>Math.random()), dt=[-0.11002313,-0.06288439,-0.01952356,0,0.01991221,0.06216538,0.10745242].map(c=>(220+220*0.05*c)/rate);
  let s=0,hp=0,prev=0;

  for(let i=0;i<n;i++) {
    let v=0;
    for(let j=0;j<7;j++) { const p=ph[j], d=dt[j]; v+=2*p-1-blep(p,d); let q=p+d; ph[j]=q>=1?q-1:q; }
    hp=0.97*(hp+v-prev);
    prev=v;
    s+=hp;
  }

  sink+=s;
});

bench('wavetable saw x7 (supersaw via tables)', n => {
  const ph=new Float64Array(7).map(()=>Math.random()*2048), inc=[-0.11002313,-0.06288439,-0.01952356,0,0.01991221,0.06216538,0.10745242].map(c=>(220+220*0.05*c)*2048/rate);
  let s=0;
  for(let i=0;i<n;i++) { let v=0; for(let j=0;j<7;j++) { const p=ph[j], k=p|0; v+=T[k]+(p-k)*(T[k+1]-T[k]); let q=p+inc[j]; ph[j]=q>=2048?q-2048:q; } s+=v; }
  sink+=s;
});

// 8. stereo BBD-style chorus on a bus: 2 taps, triangle LFO, linear interp, 1-pole LP on wet
bench('stereo chorus (2 taps, tri LFO, 1-pole LP)', n => {
  const L=2048, buf=new Float32Array(L);
  let w=0,lfo=0,inc=0.513/rate,s=0,lp_l=0,lp_r=0;

  for(let i=0;i<n;i++) {
    const x=IN[i&4095];
    buf[w]=x;
    lfo+=inc;

    if (lfo>=1) {
      lfo-=1;
    }

    const tri=lfo<0.5?4*lfo-1:3-4*lfo;
    const d_a=(3.5+0.5*tri)*48, dB=(3.5-0.5*tri)*48;
    let r=w-d_a;

    if (r<0) {
      r+=L;
    }

    let k=r|0, f=r-k;
    const a=buf[k]+f*(buf[(k+1)&(L-1)]-buf[k]);
    r=w-dB;

    if (r<0) {
      r+=L;
    }

    k=r|0;
    f=r-k;
    const b=buf[k]+f*(buf[(k+1)&(L-1)]-buf[k]);
    lp_l+=0.5*(a-lp_l);
    lp_r+=0.5*(b-lp_r);
    w=(w+1)&(L-1);
    s+=x+lp_l-lp_r;
  }

  sink+=s;
});

bench('Math.sin per sample (reference)', n => { let s=0; for(let i=0;i<n;i++) s+=Math.sin(i*0.001); sink+=s; });
bench('Math.tanh per sample (reference)', n => { let s=0; for(let i=0;i<n;i++) s+=Math.tanh(i*1e-6-0.5); sink+=s; });
console.log('node', process.version, 'sink', sink>0?'+':'-');
bench('baseline: read input + accumulate', n => { let s=0; for(let i=0;i<n;i++) s+=IN[i&4095]; sink+=s; });
