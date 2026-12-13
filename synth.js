'use strict';

// Each patch describes three layers. The bright strike can die away while
// two slightly detuned sustain layers beat against one another. Partial
// tables are truncated by pitch at note-on. No transcendental oscillators
// are needed in the polyphonic inner loop.
function makeWaves() {
  const shapes={
    round:[1,0.17,0.10,0.024],
    sine:[1],
    tine:[0.83,0.18,0.36,0.11,0.08,0.045,0.04,0.025,0.019],
    bell:[0.78,0.29,0.12,0.24,0.05,0,0.06],
    wood:[0.79,0.025,0.01,0.38,0,0,0,0,0,0.075],
    pipe:[0.81,0.27,0.41,0.03,0.04,0.18,0,0.05],
    hammer:[0.48,0.39,0.53,0.22,0.19,0.18,0.05,0.14,0.13,0.09,0.04,0.082,0.06,0.01,0.04,0.06,0.05,0.03,0.03],
    soundboard:[0.72,0.4,0.29,0.085,0.14,0.058,0.066,0.044,0.012,0.021,0.02],
    brass:[0.66,0.53,0.34,0.14,0.09,0.037,0.031,0.02],
    velvet:[0.91,0.29,0.14,0.043,0.032,0.014],
    square:Array.from({length:63},(_,i)=>i%2?0:0.83/(i+1)),
    saw:Array.from({length:96},(_,i)=>0.64/(i+1)),
    silk:Array.from({length:41},(_,i)=>0.67*(0.95**i)/(i+1)**1.16)
  };
  const bank={};
  for(const [name,weights] of Object.entries(shapes)) {
    const sum=new Float64Array(2049), levels=[];
    for(let h=1;h<=weights.length;h++) {
      if(weights[h-1]) {
        // Keep saw and pulse phases aligned. Offset piano partials for a less
        // pointed crest and a more complex transient as the strings separate.
        const phase=(name==='soundboard'||name==='hammer')?h*h*0.51:0;
        for(let j=0;j<2048;j++) sum[j]+=weights[h-1]*Math.sin(h*j*Math.PI/1024+phase);
      }
      if(h<=10 || [12,16,20,24,32,40,48,64].includes(h) || h===weights.length) {
        sum[2048]=sum[0];
        levels.push({h,data:new Float32Array(sum)});
      }
    }
    bank[name]=levels;
  }
  return bank;
}

function makeVoices(rate, bank) {
  const {drums,waves}=bank;
  const patches={
    // body, second, attack, second ratio, attack ratio, layer levels,
    // attack ms, release ms, main decay / s, transient decay / s, noise
    Tines: ['tine','sine','sine',1.0018,7.012,0.87,0.27,0.38,4,178,1.55,13,0.024],
    Piano: ['soundboard','soundboard','hammer',0.9983,1.0031,0.61,0.38,0.69,1.8,112,2.3,10,0.14],
    Glass: ['bell','sine','sine',1.0023,3.985,0.76,0.24,0.34,3,195,3.8,13,0.03],
    Organ: ['pipe','sine','sine',2.002,3.001,0.84,0.23,0.31,3,62,0.71,32,0.048],
    Strings:['silk','silk','square',0.995,1.004,0.67,0.46,0.21,36,187,0.75,1.4,0.01],
    Pad:   ['silk','round','silk',1.0039,0.9965,0.58,0.42,0.65,185,510,0.34,0.48,0.008],
    Stab:  ['brass','silk','saw',0.9964,1.004,0.64,0.43,0.63,3,89,3.6,13,0.041],
    Saw:   ['saw','silk','saw',0.9945,1.006,0.53,0.48,0.53,6,103,1.52,3.5,0.03],
    Brass: ['brass','silk','saw',1.005,0.997,0.68,0.39,0.45,16,90,1.94,8,0.02],
    Wood:  ['wood','sine','sine',1.001,3.94,0.79,0.4,0.57,1.3,158,6.9,31,0.11],
    Flute: ['round','sine','sine',1.002,2.013,0.67,0.21,0.10,33,143,0.86,4.2,0.14],
    Pluck: ['silk','square','saw',1.003,0.997,0.66,0.34,0.78,1.7,102,5.3,18,0.06],
    Velvet:['velvet','sine','brass',1,1,0.81,0.23,0.39,4,23,1.61,15,0],
    Pick:  ['velvet','sine','hammer',1,1.003,0.83,0.16,0.56,2.3,26,2.29,24,0.078],
    Rubber:['velvet','square','saw',1,1,0.74,0.22,0.53,2.8,22,2.65,16,0],
    Sub:   ['sine','brass','saw',1,1,0.39,0.56,0.34,4,18,1.6,16,0],
    BassOrgan:['velvet','pipe','sine',2,3,0.66,0.46,0.28,2.5,23,2.53,22,0.012],
    Acid:  ['saw','sine','square',1,1,0.85,0.32,0.22,2,20,0.96,12,0]
  };
  // Allocate complete voices up front. Keeping one object layout avoids
  // changing the audio thread's hot loop as each new instrument comes in.
  const slots=Array.from({length:64},()=>({
    name:'',bus:0,t:0,cutEnd:Infinity,cutDuration:1,level:0,l:0,r:0,
    sample:null,sampleR:null,x:0,speed:1,end:0,release:0,a:null,b:null,c:null,
    y:0,z:0,dy:0,dz:0,p:0,target:0,nextHz:0,when:0,nextAccent:0,attack:0,
    amplitude:0,second:0,colour:0,grit:0,lastNoise:0,decay:0,brightDecay:0,
    bend:0,bendDecay:0,vibrato:0,vib:0,vibstep:0,acid:false,env:0,s1:0,s2:0,envDecay:0
  }));
  const active=[];
  let count=0, serial=0, dropped=0, noise=654321, peakVoices=0;
  const glideRate=1-Math.exp(-1/(rate*0.021));
  const gritDecay=Math.exp(-1/(rate*0.008));
  function wave(name,hz) {
    const levels=waves[name], max=0.465*rate/hz;
    let i=levels.length-1;
    while(i>0 && levels[i].h>max) i--;
    return levels[i].data;
  }
  function read(w,p) {
    const i=p|0;
    return w[i]+(p-i)*(w[i+1]-w[i]);
  }
  function close(v,after,duration) {
    const start=v.t+after;
    if(start+duration<Math.min(v.end,v.cutEnd)) {
      v.cutEnd=start+duration;
      v.cutDuration=duration;
    }
  }
  function hit(name,bus,level,pan,note,gate,lag,accent,slide,stepFrames) {
    const wait=Math.round(rate*lag);
    let legato=null;
    if(bus===4 || name==='Open'||name==='Closed'||bus===0) {
      for(let j=0;j<count;j++) {
        const old=active[j];
        if((bus===4 && old.bus===4) || (bus===0 && old.bus===0) || (bus===2 && old.name==='Open')) {
          if(slide && name==='Acid' && old.name===name && old.cutEnd===Infinity && old.t+wait<old.end-old.release) legato=old;
          else close(old,wait,Math.round(rate*0.007));
        }
      }
    }
    const freq=440*2**((note-69)/12);
    if(legato) {
      legato.nextHz=freq;
      legato.when=legato.t+wait;
      legato.end=legato.when+Math.round(gate*stepFrames)+legato.release;
      legato.nextAccent=accent;
      return;
    }
    if(count===slots.length) { dropped++; return; }
    const v=active[count]=slots[count];
    count++;
    peakVoices=Math.max(peakVoices,count);
    v.name=name;
    v.bus=bus;
    v.t=-wait;
    v.cutEnd=Infinity;
    v.cutDuration=1;
    v.level=level;
    v.l=Math.sqrt(1-pan);
    v.r=Math.sqrt(1+pan);
    const shot=bus<3 && bank.samples?.[bus===0?'Kick':name.endsWith('Clap')?'Clap':name];
    v.sample=shot?.left || drums[name];
    v.sampleR=shot?.right || null;
    v.x=0;
    if(v.sample) {
      v.speed=name==='Riser'?v.sample.length/(64*stepFrames):
        (name==='Rise' || name==='Sweep')?v.sample.length/((gate===32?32:16)*stepFrames):accent;
      v.end=Math.floor((v.sample.length-1)/v.speed);
      v.release=1;
      return;
    }
    const [a,b,c,r1,r2,l0,l1,l2,attack,release,decay,transient,hiss]=patches[bus===4 && name==='Organ'?'BassOrgan':name];
    // Slides share a table, so guard up to the highest possible bass target.
    const limit=name==='Acid'?Math.max(1,250/freq):1.035;
    v.a=wave(a,freq*limit);
    v.b=wave(b,freq*r1*limit);
    v.c=wave(c,freq*r2*limit);
    v.y=v.z=0;
    v.dy=r1; v.dz=r2;
    v.p=freq*2048/rate;
    v.target=v.p;
    v.nextHz=0;
    v.attack=Math.max(1,attack*rate/1000);
    v.release=Math.ceil(release*rate/1000);
    v.end=Math.round(gate*stepFrames)+v.release;
    v.amplitude=l0;
    v.second=l1;
    v.colour=freq*r2>rate*0.465?0:l2*accent;
    v.grit=hiss; v.lastNoise=0;
    v.decay=Math.exp(-decay/rate);
    v.brightDecay=Math.exp(-transient/rate);
    v.bend=name==='Brass'?-0.034:name==='Pick'?0.035:name==='Rubber'?0.024:name==='Wood'?0.013:0;
    v.bendDecay=Math.exp(-64/rate);
    v.vibrato=name==='Flute'?0.0047:name==='Pad'?0.0013:name==='Strings'?0.0008:0;
    v.vib=(++serial*523)%2048;
    v.vibstep=2048*(name==='Flute'?5.3:0.41)/rate;
    v.acid=name==='Acid';
    v.env=accent; v.s1=v.s2=0;
    v.envDecay=Math.exp(-12/rate);
  }
  const sin=waves.sine[0].data;
  const busL=new Float64Array(8), busR=new Float64Array(8);
  function run(tone) {
    busL.fill(0);
    busR.fill(0);
    for(let j=0;j<count;j++) {
      const v=active[j], t=v.t++;
      if(t<0) continue;
      let signal, right=0;
      if(v.sample) {
        signal=read(v.sample,v.x);
        if(v.sampleR) right=read(v.sampleR,v.x);
        v.x+=v.speed;
      } else {
        if(v.nextHz && t>=v.when) {
          v.target=v.nextHz*2048/rate;
          v.nextHz=0;
          v.env=Math.max(v.env,v.nextAccent*0.52);
        }
        if(v.acid) v.p+=glideRate*(v.target-v.p);
        let inc=v.p*(1+v.bend);
        v.bend*=v.bendDecay;
        if(v.vibrato) {
          inc*=1+v.vibrato*read(sin,v.vib);
          v.vib+=v.vibstep;
          if(v.vib>=2048) v.vib-=2048;
        }
        const fundamental=read(v.a,v.x);
        signal=fundamental*v.amplitude+read(v.b,v.y)*v.second+
          read(v.c,v.z)*v.colour*(0.41+tone*1.04);
        v.x+=inc; v.y+=inc*v.dy; v.z+=inc*v.dz;
        if(v.x>=2048) v.x-=2048;
        if(v.y>=2048) v.y-=2048;
        if(v.z>=2048) v.z%=2048;
        if(v.grit>0.00001) {
          noise=(Math.imul(noise,1664525)+1013904223)|0;
          const n=noise/2147483648;
          signal+=v.grit*(n-v.lastNoise);
          v.lastNoise=n;
          v.grit*=gritDecay;
        }
        if(v.acid) {
          // Topology-preserving state variable low pass. Accents open the
          // resonant filter. Slides retain the phase and the filter state.
          const g=Math.min(0.88,Math.PI/rate*(98+tone*280+v.env*(380+tone*tone*4200)));
          const k=0.42;
          const band=(v.s1+g*(signal-v.s2))/(1+g*(g+k));
          const low=v.s2+g*band;
          v.s1=2*band-v.s1;
          v.s2=2*low-v.s2;
          signal=Math.tanh(1.12*low)*0.91+fundamental*0.19;
          v.env*=v.envDecay;
        }
        signal*=Math.min(1,t/v.attack);
        v.amplitude*=v.decay;
        v.second*=v.decay;
        v.colour*=v.brightDecay;
      }
      if(t>=v.end-v.release) {
        const a=(v.end-t)/v.release;
        const fade=a*a*(3-2*a);
        signal*=fade;
        right*=fade;
      }
      // Multiplying a second ramp preserves a release already in progress.
      if(t>=v.cutEnd-v.cutDuration) {
        const a=(v.cutEnd-t)/v.cutDuration;
        const fade=a*a*(3-2*a);
        signal*=fade;
        right*=fade;
      }
      busL[v.bus]+=signal*v.level*v.l;
      busR[v.bus]+=(v.sampleR?right:signal)*v.level*v.r;
      if(v.t>=v.end || v.t>=v.cutEnd) {
        // Dense list with constant-time retirement. Reuse the last free slot.
        active[j]=active[--count];
        slots[count]=v;
        j--;
      }
    }
  }
  function clear(hard) {
    if(hard) {
      for(let j=0;j<count;j++) slots[j]=active[j];
      count=0;
    } else {
      for(let j=0;j<count;j++) if(active[j].bus>=4) close(active[j],0,Math.round(rate*0.021));
    }
  }
  return {run,hit,clear,busL,busR,stats:()=>({dropped,peakVoices})};
}
