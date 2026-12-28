'use strict';

// each patch describes three layers.
// the bright strike can die away while two slightly detuned sustain layers beat against one another.
// partial tables are truncated by pitch at note-on.
// no transcendental oscillators are needed in the polyphonic inner loop.
function make_waves() {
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
    silk:Array.from({length:41},(_,i)=>0.67*(0.95**i)/(i+1)**1.16),
    // the "sound" stage: harmonics 2 to 5 with no fundamental. added to a bass note they let a small speaker imply the pitch it cannot play.
    upper:[0,0.25,0.18,0.125,0.06],
    // only the top of a buzz: nothing below the third harmonic, then harmonics that fall away slowly.
    // laid over a patch it adds air without touching the body, and it is always played through a voice filter.
    bright:Array.from({length:96},(_,i)=>i<2?0:0.3/(i+1)**0.6*Math.min(1,(i-1)/5)),
    // the "patches" stage. pickup: what a tine's pickup adds when the key is hit hard, mostly the second to fifth harmonics.
    pickup:[0,0.62,0.34,0.26,0.15,0.1,0.06,0.04]
  };

  // two-operator FM at one to one, sin(x+I*sin(x)): harmonic n has the level J(n-1)+(-1)^n*J(n+1) of the index I.
  // a low index for the body of an FM bass and a high one for its attack.
  const fm=index=>Array.from({length:14},(_,h)=>{
    let sum=0;
    for(let j=0;j<2048;j++) { const x=j*Math.PI/1024; sum+=Math.sin(x+index*Math.sin(x))*Math.sin((h+1)*x); }
    return Math.abs(sum/1024)<.004?0:.8*sum/1024;
  });

  shapes.fm_body=fm(.9);
  shapes.fm_bite=fm(3.4);
  const bank={};

  for(const [name,weights] of Object.entries(shapes)) {
    const sum=new Float64Array(2049), levels=[];

    for(let h=1;h<=weights.length;h++) {
      if (weights[h-1]) {
        // keep saw and pulse phases aligned. offset piano partials for a less pointed crest and a more complex transient as the strings separate.
        const phase=(name==='soundboard'||name==='hammer')?h*h*0.51:0;
        for(let j=0;j<2048;j++) sum[j]+=weights[h-1]*Math.sin(h*j*Math.PI/1024+phase);
      }

      if (h<=10 || [12,16,20,24,32,40,48,64].includes(h) || h===weights.length) {
        sum[2048]=sum[0];
        levels.push({h,data:new Float32Array(sum)});
      }
    }

    bank[name]=levels;
  }

  return bank;
}

function make_voices(rate, bank, sound=false, acoustic=false) {
  // the "acoustic" stage: recordings in place of the synthetic piano, congas, shaker, tambourine and claves. the strokes keep their names and levels.
  const real=acoustic && bank.acoustic, {waves}=bank;
  const drums=real?{...bank.drums,...real.drums}:bank.drums;
  // the level at which a recorded note is as loud as the patch it replaces.
  const piano_level=5.5;
  let tone_now=.5;

  // stage 4 ("sound").
  // each pitched patch gains a fourth, brighter layer and a resonant low-pass that the note's accent opens and then lets fall, so a hard note is brighter at its start and settles to about today's tone. layer, its level against the body, its detune, resting cutoff in Hz at the middle Tone setting, sweep in Hz for a hard note, sweep decay / s, damping (lower rings more), level trim that keeps the patch as loud as it was.
  const shapes=!sound?{}:{
    Tines: ['bright',.7,1.0016,4500,8000,14,1.35,1],
    Piano: ['bright',1.7,1.0012,6000,9000,10,1.4,1],
    Glass: ['bright',.8,1.002,5500,8000,12,1.3,1],
    Organ: ['bright',1.1,1.0015,6500,3500,18,1.4,1],
    Strings:['bright',.8,1.0046,7000,3000,2,1.3,1],
    Pad:   ['bright',.6,1.0052,5000,3000,1.5,1.25,1],
    Stab:  ['bright',1.6,1.0043,7000,9000,8,1,1],
    Saw:   ['bright',1.4,1.0048,7000,9000,6,1,1],
    Brass: ['bright',1.3,1.004,5000,7000,7,1.15,1],
    Wood:  ['bright',.4,1.001,4500,7000,22,1.4,1],
    Pluck: ['bright',1.6,1.003,5000,11000,14,1.1,1]
  };

  const bass_partials={Velvet:.6,Pick:.5,Rubber:.5,Sub:.85,BassOrgan:.3,Acid:.22,FM:.3,M1:.3};
  // the "patches" stage's sounds carry their own shapes, with or without the "sound" stage.
  // the Reese is a bass with a filter: closed low, and opened a little by a hard note.
  const added={Unison:['bright',1.3,1.0034,6500,9000,6,1,1],Rhodes:['bright',.7,1.0016,4500,9000,12,1.3,1],Reese:['upper',.35,1,380,520,3,1.15,1],FM:null,M1:null,Guitar:['bright',1,1.002,700,4200,9,.55,1],Growl:['upper',1.3,1,240,2900,1,.36,1]};
  let drift=0x1f123bb5, acid_run=0, acid_mean=.6;

  const patches={
    // body, second, attack, second ratio, attack ratio, layer levels, attack ms, release ms, main decay / s, transient decay / s, noise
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
    Acid:  ['saw','sine','square',1,1,0.85,0.32,0.22,2,20,0.96,12,0],
    // the "patches" stage.
    // unison: three saws 12 cents apart that hold their level.
    // rhodes: a tine whose pickup barks on a hard note.
    // Reese: two soft saws 20 cents apart over a sine, beating slowly.
    // FM: a mellow body under a bright attack that is gone in a tenth of a second.
    // M1: a hollow organ bass with a key click.
    Unison:['saw','saw','saw',1.0071,0.9937,0.5,0.46,0.5,5,120,1.3,0.9,0.02],
    Rhodes:['tine','sine','pickup',1.0018,1,0.84,0.24,0.62,3,190,1.45,6,0.02],
    Reese: ['silk','silk','sine',1.0117,1,0.5,0.5,0.3,8,45,0.35,0.5,0],
    FM:    ['fm_body','sine','fm_bite',1,1,1.14,0.26,0.95,2,24,2.4,21,0],
    M1:    ['sine','pipe','square',2,1,0.7,0.44,0.26,1.5,28,1.7,30,0.045],
    // a damped guitar string through a wah pedal.
    Guitar:['silk','square','hammer',1.002,2.003,0.6,0.2,0.55,1.2,38,6.5,26,0.09],
    // a bass that opens and closes its mouth: saw and square through a resonant filter that moves once or twice a note, driven, over a plain sine.
    Growl: ['saw','square','sine',1.003,1,0.62,0.4,0.8,4,34,0.3,0.3,0]
  };

  // allocate complete voices up front. keeping one object layout avoids changing the audio thread's hot loop as each new instrument comes in.
  const slots=Array.from({length:64},()=>({
    name:'',
    bus:0,
    t:0,
    cut_end:Infinity,
    cut_duration:1,
    level:0,
    l:0,
    r:0,
    sample:null,
    sample_r:null,
    x:0,
    speed:1,
    end:0,
    release:0,
    a:null,
    b:null,
    c:null,
    y:0,
    z:0,
    dy:0,
    dz:0,
    p:0,
    target:0,
    next_hz:0,
    when:0,
    next_accent:0,
    attack:0,
    amplitude:0,
    second:0,
    colour:0,
    grit:0,
    last_noise:0,
    decay:0,
    bright_decay:0,
    bend:0,
    bend_decay:0,
    vibrato:0,
    vib:0,
    vibstep:0,
    acid:false,
    env:0,
    s1:0,
    s2:0,
    env_decay:0,
    dull:0,
    fade:1,
    lp:0,
    lp2:0,
    amp:1,
    d:null,
    w:0,
    dw:1,
    shine:0,
    cut:0,
    sweep:0,
    fenv:0,
    ffall:1,
    k:1,
    g:0,
    mouth:0,
    said:0
  }));

  const active=[];
  let count=0, serial=0, dropped=0, noise=654321, peak_voices=0;
  const glide_rate=1-Math.exp(-1/(rate*0.021));
  const grit_decay=Math.exp(-1/(rate*0.008));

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

    if (start+duration<Math.min(v.end,v.cut_end)) {
      v.cut_end=start+duration;
      v.cut_duration=duration;
    }
  }

  // the "groove" stage marks a drum stroke by putting its weight in the note slot, 1 for a normal stroke.
  // a weighted stroke rotates through the bank's extra takes, is duller and shorter when light, and a clap becomes two takes side by side.
  // unweighted strokes play as they always have.
  let robin=0x2545f491, twin=false;
  const last_take={};

  function hit(name,bus,level,pan,note,gate,lag,accent,slide,step_frames) {
    const weight=bus<4 && note>0 ? note : 0;
    let take=name;

    if ((weight || real && real.drums[name]) && drums[name+'~1'] && !(bus<3 && bank.samples?.[name.endsWith('Clap')?'Clap':name])) {
      if (bus===1 && !twin) {
        twin=true;
        hit(name,bus,level*.74,pan-.55,note,gate,lag,accent,slide,step_frames);
        hit(name,bus,level*.74,pan+.55,note,gate,lag+.0009,accent,slide,step_frames);
        twin=false;
        return;
      }

      robin^=robin<<13;
      robin^=robin>>>17;
      robin^=robin<<5;
      const pick=((last_take[name]|0)+1+(robin>>>0)%3)%4;
      last_take[name]=pick;

      if (pick) {
        take=name+'~'+pick;
      }

      if (bus===2) {
        pan+=((robin>>>9)%1000/1000-.5)*.14;
      }
    }

    const wait=Math.round(rate*lag);
    let legato=null;

    if (bus===4 || name==='Open'||name==='Closed'||(bus===0 && name!=='Knock')) {
      for(let j=0;j<count;j++) {
        const old=active[j];

        if ((bus===4 && old.bus===4) || (bus===0 && old.bus===0) || (bus===2 && old.name==='Open')) {
          if (slide && name==='Acid' && old.name===name && old.cut_end===Infinity && old.t+wait<old.end-old.release) {
            legato=old;

          } else {
            close(old,wait,Math.round(rate*0.007));
          }
        }
      }
    }

    const freq=440*2**((note-69)/12);

    if (legato) {
      legato.next_hz=freq;
      legato.when=legato.t+wait;
      legato.end=legato.when+Math.round(gate*step_frames)+legato.release;
      legato.next_accent=accent;
      return;
    }

    if (count===slots.length) {
      dropped++;
      return;
    }

    const v=active[count]=slots[count];
    count++;
    peak_voices=Math.max(peak_voices,count);
    v.name=name;
    v.bus=bus;
    v.t=-wait;
    v.cut_end=Infinity;
    v.cut_duration=1;
    v.level=level;
    v.l=Math.sqrt(1-pan);
    v.r=Math.sqrt(1+pan);
    const shot=bus<3 && bank.samples?.[bus===0?'Kick':name.endsWith('Clap')?'Clap':name];
    v.sample=shot?.left || drums[take];
    v.sample_r=shot?.right || null;
    v.x=0;
    v.dull=0;
    v.fade=1;

    if (v.sample) {
      v.speed=name==='Riser'?v.sample.length/(64*step_frames):(name==='Rise' || name==='Sweep')?v.sample.length/((gate===32?32:16)*step_frames):accent;
      v.end=Math.floor((v.sample.length-1)/v.speed);
      v.release=1;

      if (weight && !shot) {
        // a light stroke loses its top and rings a little shorter. an open hat's gate, when given, is its decay in sixteenths.
        if (weight<.97) {
          v.dull=1-Math.exp(-2*Math.PI*Math.min(16000,Math.max(2200,16000*weight**3))/rate);
          v.fade=Math.exp(-(1-weight)*2.2/v.end);
        }

        if (name==='Open' && gate>0) {
          v.fade*=Math.exp(-1/(gate*step_frames));
        }

        v.lp=v.lp2=0;
        v.amp=1;
      }

      return;
    }

    if (real && name==='Piano') {
      // the two nearest strings take turns, so a repeated note is never the same recording twice. a soft note is darker, as the hammer makes it.
      const keys=real.piano, last=keys.length-1;
      const near=Math.max(0,Math.min(last-1,Math.floor((note-keys[0].note)/2)));
      const turn=last_take[note]=last_take[note]?0:1, key=keys[near+turn];
      const far=Math.abs(note-key.note)>2?keys[note>key.note?last:0]:key;
      const force=Math.min(1.15,Math.max(.12,(accent-.3)/.6));
      v.sample=far.data;
      v.speed=2**((note-far.note)/12);
      v.level*=piano_level;
      v.release=Math.ceil(.14*rate);
      v.end=Math.min(Math.round(gate*step_frames)+v.release,Math.floor((v.sample.length-1)/v.speed));
      v.dull=1-Math.exp(-2*Math.PI*Math.min(.45*rate,1400*2**(3.5*force)*(.45+1.1*tone_now))/rate);
      v.lp=v.lp2=0;
      return;
    }

    const patch=bus===4 && name==='Organ'?'BassOrgan':name;
    const [a,b,c,r1,r2,l0,l1,l2,attack,release,decay,transient,hiss]=patches[patch];
    // slides share a table, so guard up to the highest possible bass target.
    const limit=name==='Acid'?Math.max(1,250/freq):1.035;
    v.a=wave(a,freq*limit);
    v.b=wave(b,freq*r1*limit);
    v.c=wave(c,freq*r2*limit);
    v.y=v.z=0;
    v.dy=r1;
    v.dz=r2;
    v.p=freq*2048/rate;
    v.target=v.p;
    v.next_hz=0;
    v.attack=Math.max(1,attack*rate/1000);
    v.release=Math.ceil(release*rate/1000);
    v.end=Math.round(gate*step_frames)+v.release;
    v.amplitude=l0;
    v.second=l1;
    v.colour=freq*r2>rate*0.465?0:l2*accent;
    v.grit=hiss;
    v.last_noise=0;
    v.decay=Math.exp(-decay/rate);
    v.bright_decay=Math.exp(-transient/rate);
    v.bend=name==='Brass'?-0.034:name==='Pick'?0.035:name==='Rubber'?0.024:name==='Wood'?0.013:0;
    v.bend_decay=Math.exp(-64/rate);
    v.vibrato=name==='Flute'?0.0047:name==='Pad'?0.0013:name==='Strings'?0.0008:0;
    v.vib=(++serial*523)%2048;
    v.vibstep=2048*(name==='Flute'?5.3:0.41)/rate;
    v.acid=name==='Acid';
    v.env=accent;
    v.s1=v.s2=0;
    v.env_decay=Math.exp(-12/rate);
    v.d=null;
    v.cut=0;
    v.mouth=0;

    if (!sound && !(name in added)) {
      return;
    }

    const shape=added[name] || bus>4 && shapes[name], upper=!shape && bus===4 && bass_partials[patch];

    if (shape) {
      const [layer,level,detune,rest,sweep,fall,damping,trim]=shape;
      v.level*=trim;
      // no two notes are tuned exactly alike: up to 3 cents either way.
      drift^=drift<<13;
      drift^=drift>>>17;
      drift^=drift<<5;
      v.p*=1+(drift/2147483648)*.0018;
      v.target=v.p;
      v.d=wave(layer,freq*detune*limit);
      v.dw=detune;
      v.w=(serial*811)%2048;
      v.shine=level;
      // a hard note opens the filter further and leaves it more open.
      const force=Math.min(1.15,Math.max(.12,(accent-.3)/.6));
      v.cut=Math.max(rest,freq*4)*(.62+.42*force);
      v.sweep=sweep*force;
      v.fenv=1;
      v.ffall=Math.exp(-16*fall/rate);
      v.k=damping;
      v.g=0;

      if (name==='Growl') {
        // one opening to a short note, two to a long one.
        v.said=0;
        v.mouth=2*Math.PI/(step_frames*Math.max(1.1,gate>2.2?gate/2:gate));
        v.fenv=0;
      }

    } else if (upper) {
      v.d=wave('upper',freq*5*limit/4.6);
      v.dw=1;
      v.w=0;
      v.shine=upper;

      if (v.acid) {
        // an accent snaps shut faster, and each accent in a row opens the filter further than the one before.
        const hot=accent>acid_mean+.1;
        acid_run=hot?acid_run+1:0;
        acid_mean+=.12*(accent-acid_mean);

        if (hot) {
          v.env=accent*(1+.1*Math.min(acid_run,4));
          v.env_decay=Math.exp(-19/rate);
        }
      }
    }
  }

  const sin=waves.sine[0].data;
  const bus_l=new Float64Array(8), bus_r=new Float64Array(8);

  function run(tone) {
    tone_now=tone;
    bus_l.fill(0);
    bus_r.fill(0);

    for(let j=0;j<count;j++) {
      const v=active[j], t=v.t++;

      if (t<0) {
        continue;
      }

      let signal, right=0;

      if (v.sample) {
        signal=read(v.sample,v.x);

        if (v.sample_r) {
          right=read(v.sample_r,v.x);
        }

        v.x+=v.speed;

        if (v.dull) {
          v.lp+=v.dull*(signal-v.lp);
          signal=v.lp2+=v.dull*(v.lp-v.lp2);
        }

        if (v.fade!==1) {
          signal*=v.amp;
          v.amp*=v.fade;
        }

      } else {
        if (v.next_hz && t>=v.when) {
          v.target=v.next_hz*2048/rate;
          v.next_hz=0;
          v.env=Math.max(v.env,v.next_accent*0.52);
        }

        if (v.acid) {
          v.p+=glide_rate*(v.target-v.p);
        }

        let inc=v.p*(1+v.bend);
        v.bend*=v.bend_decay;

        if (v.vibrato) {
          inc*=1+v.vibrato*read(sin,v.vib);
          v.vib+=v.vibstep;

          if (v.vib>=2048) {
            v.vib-=2048;
          }
        }

        const fundamental=read(v.a,v.x);
        signal=fundamental*v.amplitude+read(v.b,v.y)*v.second+read(v.c,v.z)*v.colour*(0.41+tone*1.04);

        if (v.d) {
          signal+=read(v.d,v.w)*v.amplitude*v.shine;
          v.w+=inc*v.dw;

          if (v.w>=2048) {
            v.w-=2048;
          }
        }

        v.x+=inc;
        v.y+=inc*v.dy;
        v.z+=inc*v.dz;

        if (v.x>=2048) {
          v.x-=2048;
        }

        if (v.y>=2048) {
          v.y-=2048;
        }

        if (v.z>=2048) {
          v.z%=2048;
        }

        if (v.grit>0.00001) {
          noise=(Math.imul(noise,1664525)+1013904223)|0;
          const n=noise/2147483648;
          signal+=v.grit*(n-v.last_noise);
          v.last_noise=n;
          v.grit*=grit_decay;
        }

        if (v.acid) {
          // topology-preserving state variable low pass. accents open the resonant filter. slides retain the phase and the filter state.
          const g=Math.min(0.88,Math.PI/rate*(98+tone*280+v.env*(380+tone*tone*4200)));
          const k=0.42;
          const band=(v.s1+g*(signal-v.s2))/(1+g*(g+k));
          const low=v.s2+g*band;
          v.s1=2*band-v.s1;
          v.s2=2*low-v.s2;
          signal=Math.tanh(1.12*low)*0.91+fundamental*0.19;
          v.env*=v.env_decay;
        }

        if (v.cut) {
          if ((t&15)===0) {
            v.g=Math.min(.9,Math.PI/rate*(v.cut*(.45+1.1*tone)+v.sweep*v.fenv));
            v.fenv*=v.ffall;

            if (v.mouth) {
              v.said+=16*v.mouth;
              v.fenv=.5-.5*Math.cos(v.said);
            }
          }

          const band=(v.s1+v.g*(signal-v.s2))/(1+v.g*(v.g+v.k));
          const low=v.s2+v.g*band;
          v.s1=2*band-v.s1;
          v.s2=2*low-v.s2;
          signal=v.mouth?.66*Math.tanh(2.2*low):low;
        }

        signal*=Math.min(1,t/v.attack);
        v.amplitude*=v.decay;
        v.second*=v.decay;
        v.colour*=v.bright_decay;
      }

      if (t>=v.end-v.release) {
        const a=(v.end-t)/v.release;
        const fade=a*a*(3-2*a);
        signal*=fade;
        right*=fade;
      }

      // multiplying a second ramp preserves a release already in progress.
      if (t>=v.cut_end-v.cut_duration) {
        const a=(v.cut_end-t)/v.cut_duration;
        const fade=a*a*(3-2*a);
        signal*=fade;
        right*=fade;
      }

      bus_l[v.bus]+=signal*v.level*v.l;
      bus_r[v.bus]+=(v.sample_r?right:signal)*v.level*v.r;

      if (v.t>=v.end || v.t>=v.cut_end) {
        // dense list with constant-time retirement. reuse the last free slot.
        active[j]=active[--count];
        slots[count]=v;
        j--;
      }
    }
  }

  function clear(hard) {
    if (hard) {
      for(let j=0;j<count;j++) slots[j]=active[j];
      count=0;

    } else {
      for(let j=0;j<count;j++) {
        if (active[j].bus>=4) {
          close(active[j],0,Math.round(rate*0.021));
        }
      }
    }
  }

  return {run,hit,clear,bus_l,bus_r,stats:()=>({dropped,peak_voices})};
}
