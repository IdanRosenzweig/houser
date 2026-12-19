// Original one-shots. Build once at the playback rate, outside the audio callback.
// No sample files or session RNG state are needed to reproduce the instruments.
function makeDrums(rate, variants = false) {
  const { PI, abs, ceil, cos, exp, max, min, round, sin, sqrt, tan, tanh } = Math;
  const bank = {};
  const tau = 2 * PI;
  // White noise has less energy per Hz as sample rate increases. Compensate
  // before mixing filtered noise with the fixed-amplitude resonators.
  const noiseGain = sqrt(rate / 48000);
  let state = 0x67582ac3;
  function noise() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state / 2147483648;
  }

  // Constant-peak biquads. Keep the filters below Nyquist on low-rate devices.
  function filter(hz, q, kind = 'band') {
    const w = tau * min(0.42, hz / rate);
    const c = cos(w), a = sin(w) / (2 * q), d = 1 / (1 + a);
    const b0 = d * (kind === 'band' ? a : (1 + (kind === 'high' ? c : -c)) / 2);
    const b1 = kind === 'band' ? 0 : (kind === 'high' ? -2 : 2) * b0;
    const b2 = kind === 'band' ? -b0 : b0;
    const a1 = -2 * c * d, a2 = (1 - a) * d;
    let u = 0, v = 0;
    return input => {
      const out = b0 * input + u;
      u = b1 * input - a1 * out + v;
      v = b2 * input - a2 * out;
      return out;
    };
  }

  function hit(name, seconds, sample, attack = 0.00024, release = 0.014) {
    const data = bank[name] = new Float32Array(round(rate * seconds));
    const air = filter(15800, 0.70, 'low');
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const ramp = min(1, i / (rate * attack), (data.length - i - 1) / (rate * release));
      data[i] = air(sample(i / rate, i)) * ramp * ramp * (3 - 2 * ramp);
      peak = max(peak, abs(data[i]));
    }
    const gain = 0.95 / peak;
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }

  // Damped inharmonic partials. Each resonator runs only until it is inaudible.
  // A recurrence avoids evaluating a bank of trigonometric functions per frame.
  function modes(length, partials) {
    const data = new Float32Array(ceil(length * rate));
    for (const [hz, amplitude, life, phase = 0] of partials) {
      if (hz >= 0.45 * rate) continue;
      const w = tau * hz / rate, decay = exp(-1 / (rate * life));
      const a = 2 * cos(w) * decay, b = decay * decay;
      let y = sin(phase) * amplitude, z = sin(phase - w) * amplitude / decay;
      const end = min(data.length, ceil(10 * life * rate));
      for (let i = 0; i < end; i++) {
        data[i] += y;
        const next = a * y - b * z;
        z = y;
        y = next;
      }
    }
    return data;
  }

  // Separate beater, membrane and tail. Integrate the pitch sweep so the
  // oscillator never reverses phase as its frequency approaches the root.
  function kick(name, root, duration, bend, click, drive, decay, weight) {
    const beater = filter(3200, 1.15), felt = filter(930, 0.9);
    const body = modes(duration, [
      [root * 3.44, 0.16, 0.024], [root * 5.8, 0.11, 0.012], [625, 0.12 * click, 0.005]
    ]);
    const tip = modes(duration, [[2030, 0.153, 0.0032], [3580, 0.074, 0.0019]]);
    const dc = filter(13, 0.7, 'high');
    const normalization = 1 / tanh(drive);
    hit(name, duration, (t, i) => {
      const theta = tau * (root * t + bend * (
        0.85 * (1 - exp(-t * 505)) + 1.12 * (1 - exp(-t * 77)) +
        0.36 * (1 - exp(-t * 19))));
      const impact = noise() * noiseGain;
      const attack = ((0.94 * beater(impact) + 0.61 * felt(impact)) * exp(-t * 258) + tip[i]) * click;
      const membrane = sin(theta) + weight * sin(2 * theta - 0.33) * exp(-t * 19);
      const tail = exp(-t * (decay + 9 * t));
      const tone = membrane * tail + body[i];
      // Distort just the low partials. Leave the high-frequency attack clean.
      const driven = tanh(drive * tone) * normalization;
      return dc(driven + (1 - abs(driven) * 0.61) * attack);
    }, 0.00032, 0.035);
  }
  kick('SoftKick',    47, 0.48, 0.72, 0.32, 1.06,  7.8, 0.085);
  kick('ClassicKick', 51, 0.44, 1.00, 0.85, 1.65,  9.3, 0.135);
  kick('HardKick',    53, 0.37, 1.24, 1.12, 2.50, 11.8, 0.170);
  kick('JackKick',    55, 0.40, 0.89, 0.68, 2.08, 11.2, 0.235);

  // Individual hands form the front of the clap, followed by diffuse reflections.
  function clap(name, center, brightness, taps, tail, shell) {
    const palm = filter(center, 1.90), slap = filter(center * 2.35, 1.05);
    const crack = filter(6400, 0.86), room = filter(center * 1.6, 0.83);
    const bottom = filter(460, 0.73, 'high');
    const body = modes(0.4, [[231, shell * 0.62, 0.034], [397, 0.46 * shell, 0.019]]);
    const hand = new Float32Array(body.length);
    for (const [ms, strength] of taps) {
      const start = round(rate * ms / 1000);
      const life = (0.005 + noise() * 0.0015) * rate;
      for (let i = 0; i < 8 * life; i++) {
        hand[start + i] += strength * min(1, i / (0.0009 * rate)) * exp(-i / life);
      }
    }
    hit(name, 0.4, (t, i) => {
      const n = noise();
      const dry = 1.52 * palm(n) + 0.63 * slap(n) + brightness * crack(n);
      const echo = room(noise()) * min(1, t / 0.029) * exp(-max(0, t - 0.029) / tail);
      return bottom(dry * hand[i] + 0.55 * echo) * noiseGain + body[i];
    });
  }
  clap('SoftClap', 890, 0.23, [[0,0.67],[6,0.55],[15,0.74],[28,0.96],[39,0.39]], 0.072, 0.044);
  clap('ClassicClap', 1070, 0.43, [[0,0.96],[10,0.88],[19,0.94],[28,1.04]], 0.058, 0.095);
  clap('HardClap', 1430, 0.64, [[0,1.05],[6,0.98],[13,0.92],[19,0.95],[27,0.71]], 0.048, 0.23);
  clap('JackClap', 980, 0.34, [[0,1.1],[11,1.0],[23,1.04],[34,0.83]], 0.052, 0.15);

  // Tensioned wire sizzle over two drifting drumhead modes.
  {
    const wire = filter(4700, 0.82), mid = filter(1540, 0.93);
    hit('Snare', 0.34, t => {
      const phase = tau * (184 * t + 0.85 * (1 - exp(-t * 101)));
      const skin = 0.65 * sin(phase) + 0.35 * sin(phase * 1.67);
      const n = noise();
      const buzz = (wire(n) + 0.62 * mid(n)) * noiseGain;
      return skin * exp(-t * 26) + buzz * (0.63 + 0.55 * exp(-t * 135)) * exp(-t * 17);
    });
  }

  // Cymbals combine a continuum of noisy energy and groups of independently
  // ringing modes. Close pairs beat against each other as the stick sound fades.
  function bronze(name, length, life, low, edge, size, ring, stick) {
    const partials = [];
    const top = min(15100, rate * 0.44);
    for (let j = 0; j < size; j++) {
      const z = (j + 0.5 + 0.4 * noise()) / size;
      const hz = low * (top / low) ** z;
      const time = life * (1.24 + noise() * 0.29 - z * 0.54);
      const strength = ring * (0.82 + 0.29 * noise()) / sqrt(size);
      partials.push([hz, strength, time, noise() * PI]);
      partials.push([hz + 41 + 33 * noise(), strength * 0.64, time * 0.79, noise() * PI]);
    }
    const metal = modes(length, partials);
    const ping = modes(length, stick);
    const high = filter(edge, 0.84, 'high'), sheen = filter(9650, 1.14);
    const strike = filter(3920, 1.05), darken = filter(11200 + edge * 0.42, 0.76, 'low');
    const bowl = filter(low * 1.42, 0.79);
    const breath = filter(34, 0.77);
    hit(name, length, (t, i) => {
      const n = noise() * noiseGain;
      const wash = high(n) + 0.54 * sheen(n) + (name === 'Crash' ? 0.96 : 0.37) * bowl(n);
      const tip = (0.55 * strike(n) + 0.28 * wash) * exp(-t * 190);
      const swell = name === 'Crash' ? 0.25 + 0.75 * (1 - exp(-t * 70)) : 1;
      const fizz = wash * (0.73 + 0.27 * exp(-t / (life * 0.26))) * exp(-t / life);
      return darken(tip + ping[i] + (metal[i] + fizz * (1 + 1.9 * breath(n))) * swell);
    }, name === 'Crash' ? 0.002 : 0.00043, min(0.045, length / 5));
  }
  bronze('Open', 0.40, 0.090, 4280, 6600, 21, 0.156, [[3250,0.089,0.018],[6070,0.12,0.01]]);
  bronze('Closed', 0.115, 0.016, 4420, 7050, 17, 0.15, [[2770,0.14,0.004],[5360,0.2,0.007]]);
  bronze('Ride', 1.09, 0.279, 1780, 4160, 28, 0.19,
    [[819,0.064,0.093],[1207,0.105,0.11],[2453,0.16,0.067],[3440,0.19,0.045],[5400,0.22,0.024]]);
  bronze('Crash', 1.78, 0.386, 1130, 2960, 36, 0.14,
    [[1870,0.12,0.048],[6430,0.18,0.009]]);

  // A shaker has a soft leading edge, with grains landing on both sides
  // of the loudest stroke. A tambourine combines separate pairs of jingles.
  function shaker(name, tune, damp) {
    const sand = filter(7250 * tune, 0.97), grain = filter(11400 * tune, 0.92), high = filter(4180, 0.78, 'high');
    hit(name, 0.156, t => {
      const n = noise();
      const offset = t - 0.011;
      const env = offset < 0 ? exp(offset * 285) : exp(-offset * 49 * damp);
      return high(0.76 * sand(n) + grain(n)) * env * (0.86 + 0.14 * noise());
    }, 0.002);
  }
  shaker('Shaker', 1, 1);
  {
    const jingle = modes(0.29, [
      [3830,0.092,0.043],[4600,0.13,0.072],[4860,0.115,0.056],
      [6017,0.135,0.049],[7320,0.075,0.06],[9120,0.12,0.035]
    ]);
    const steel = filter(7420, 0.91), shell = filter(2530, 0.97);
    hit('Tambourine', 0.29, (t, i) => {
      const n = noise() * noiseGain;
      const second = max(0, t - 0.019);
      const shake = exp(-t * 31) + 0.58 * min(1, second * 800) * exp(-second * 39);
      return steel(n) * shake + 0.57 * shell(n) * exp(-t * 110) + jingle[i];
    });
  }

  function conga(name, root, life, slap) {
    const palm = filter(1840, 1.21), air = filter(4800, 0.83);
    const body = modes(0.43, [
      [root * 2.31, 0.21, 0.031], [root * 3.38, 0.10, 0.026],
      [root * 5.12, 0.158, 0.012], [root * 8.31, 0.084, 0.008]
    ]);
    hit(name, 0.43, (t, i) => {
      const n = noise() * noiseGain;
      const hand = (palm(n) + 0.59 * air(n)) * slap * exp(-t * 148);
      const phase = tau * (root * t + 0.41 * (1 - exp(-t * 81)));
      return sin(phase) * exp(-t / life) +
        0.47 * sin(1.585 * phase + 0.63) * exp(-t * 18) + body[i] + hand;
    }, 0.0006);
  }
  conga('LowConga', 174, 0.085, 0.59);
  conga('HighConga', 237, 0.059, 0.96);
  {
    const rim = modes(0.16, [
      [465,0.6,0.020],[811,0.41,0.014],[1735,0.36,0.011],[2451,0.44,0.006],[4600,0.22,0.004]
    ]);
    const click = filter(2430, 0.87);
    hit('Rim', 0.16, (t, i) => rim[i] + 0.94 * click(noise() * noiseGain) * exp(-t * 275));
    const wood = modes(0.16, [[1710,0.76,0.024],[2930,0.18,0.009],[3870,0.15,0.008]]);
    hit('Clave', 0.16, (t, i) => wood[i] + 0.31 * click(noise() * noiseGain) * exp(-t * 440));
    const bell = modes(0.42, [
      [541,0.64,0.085],[798,0.54,0.079],[1623,0.24,0.034],[2394,0.21,0.027],
      [2705,0.17,0.017],[3990,0.13,0.019],[4921,0.11,0.022]
    ]);
    hit('Cowbell', 0.42, (t, i) => bell[i] + 0.37 * click(noise() * noiseGain) * exp(-t * 241));
  }

  // Two seconds at 120 BPM. A swept state-variable filter gives a continuous
  // lift in pitch without an oscillator imposing a key on the next phrase.
  {
    let s1 = 0, s2 = 0;
    const air = filter(6870, 0.81, 'high');
    hit('Rise', 2, t => {
      const p = t * 0.5;
      const hz = 295 * (min(rate * 0.39, 9700) / 295) ** p;
      const g = tan(PI * hz / rate);
      const n = noise();
      const band = (s1 + g * (n - s2)) / (1 + g * (g + 0.57));
      const low = g * band + s2;
      s1 = 2 * band - s1;
      s2 = 2 * low - s2;
      return p * (band * sqrt(1500 / hz) + p * 0.38 * air(n));
    }, 0.01, 0.025);
  }
  // A short descending membrane sits above the kick. The high-passed
  // noise tail falls through the first bar on the other side of the crash.
  {
    const body=filter(123,.74,'high'), snap=filter(1470,1.4);
    hit('Impact',.42,t=>{
      const pitch=143*t+6.2*(1-exp(-t*31));
      return body(sin(tau*pitch)*exp(-t*14)+.7*snap(noise()*noiseGain)*exp(-t*38));
    },.001);
    const air=filter(580,.68,'high');
    let u=0,v=0;
    hit('Sweep',2,t=>{
      const g=tan(PI*min(.4,10700*exp(-t*1.85)/rate));
      const n=noise()*noiseGain;
      const band=(u+g*(n-v))/(1+g*(g+.94)), low=v+g*band;
      u=2*band-u;v=2*low-v;
      return air(.67*band+.41*low)*exp(-t*1.32);
    },.024,.11);
  }
  // Eight seconds, four bars at 120 BPM, for the build of the "drop" stage.
  // Two bands of noise climb together, one about an octave and a half under
  // the other, with air fading in above. The body and the top of the mix
  // both keep rising until the gap before the downbeat. Built last so that
  // the shared noise sequence of every other one-shot stays as it was.
  {
    let a1=0,a2=0,b1=0,b2=0;
    const air=filter(7400,.7,'high');
    hit('Riser',8,t=>{
      const p=t/8, hz=240*(min(rate*.39,5600)/240)**p;
      const n=noise()*noiseGain;
      const g=tan(PI*hz/rate), high=(a1+g*(n-a2))/(1+g*(g+.9)), highLow=g*high+a2;
      a1=2*high-a1; a2=2*highLow-a2;
      const k=tan(PI*hz/(3.2*rate)), low=(b1+k*(n-b2))/(1+k*(k+.9)), lowLow=k*low+b2;
      b1=2*low-b1; b2=2*lowLow-b2;
      return (.1+.9*p*p)*(.62*high*sqrt(900/hz)+.8*low*sqrt(2900/hz)+p*p*.07*air(n));
    },.05,.03);
  }
  // The "groove" stage. A click and a knock that sit on top of the kick, so
  // it is still heard where a speaker cannot reproduce 50 Hz.
  {
    const tick=filter(3900,1.1), body=filter(110,.7,'high');
    hit('Knock',.07,t=>{
      const tone=sin(tau*(168*t+.19*(1-exp(-t*120))))*exp(-t*74);
      return body(tone+.5*tick(noise()*noiseGain)*exp(-t*900));
    },.0003,.012);
  }
  // Three more takes of each stroke that repeats within a bar. Every take
  // has its own noise and slightly different tuning, damping and, for claps,
  // hand timing, so two strokes in a row are never the same recording.
  const off=amount=>1+amount*noise();
  if(variants) for(let take=1;take<4;take++) {
    const tag='~'+take;
    bronze('Open'+tag,0.40,0.090*off(.05),4280*off(.01),6600*off(.01),21,0.156,[[3250*off(.006),0.089,0.018],[6070*off(.006),0.12,0.01]]);
    bronze('Closed'+tag,0.115,0.016*off(.05),4420*off(.01),7050*off(.01),17,0.15,[[2770*off(.006),0.14,0.004],[5360*off(.006),0.2,0.007]]);
    shaker('Shaker'+tag,off(.012),off(.06));
    const hands=taps=>taps.map(([ms,strength],i)=>[i?max(1,ms+noise()):0,strength*off(.08)]);
    clap('SoftClap'+tag,890*off(.01),0.23,hands([[0,0.67],[6,0.55],[15,0.74],[28,0.96],[39,0.39]]),0.072*off(.05),0.044);
    clap('ClassicClap'+tag,1070*off(.01),0.43,hands([[0,0.96],[10,0.88],[19,0.94],[28,1.04]]),0.058*off(.05),0.095);
    clap('HardClap'+tag,1430*off(.01),0.64,hands([[0,1.05],[6,0.98],[13,0.92],[19,0.95],[27,0.71]]),0.048*off(.05),0.23);
    clap('JackClap'+tag,980*off(.01),0.34,hands([[0,1.1],[11,1.0],[23,1.04],[34,0.83]]),0.052*off(.05),0.15);
    conga('LowConga'+tag,174*off(.007),0.085*off(.05),0.59*off(.08));
    conga('HighConga'+tag,237*off(.007),0.059*off(.05),0.96*off(.08));
  }
  // Two sounds for the moment a drop lands. Boom is a sine that falls from
  // the kick's knock to its floor. Blast is a burst of air with a dark tail,
  // the size of the room the drop opens into.
  {
    hit('Boom',1.25,t=>{
      const turns=41*t+58*(1-exp(-t*9))/9;
      return sin(tau*turns)*exp(-t*2.7)+.16*sin(tau*2*turns)*exp(-t*7);
    },.003,.2);
    const thin=filter(170,.7,'high');
    let a=0,b=0;
    hit('Blast',1.5,t=>{
      const g=tan(PI*min(.4,(620+8200*exp(-t*5.5))/rate));
      const n=noise()*noiseGain;
      const band=(a+g*(n-b))/(1+g*(g+1.2)), low=b+g*band;
      a=2*band-a;b=2*low-b;
      return thin(low+.35*band)*(exp(-t*13)+.42*exp(-t*3.1));
    },.0012,.25);
  }
  return bank;
}
