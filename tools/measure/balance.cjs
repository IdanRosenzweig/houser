'use strict';

// measures how loud each part of a style is against its kick, in LU, over the bars where the whole band plays (hook, drop and lift), and prints the mixer settings that would bring each part to its target.
//
//   node tools/measure/balance.cjs [--presets "Deep House,Garage"] [--seeds 21,71] [--bars 96]
//
// the targets below are the intent of each style (docs/styles.md). null is a part the style does without.
// the voice is measured only while it sounds, against everything else at that moment.
const {core,settings,render,k_weight}=require('#meter');

const args=process.argv.slice(2), option=(name,fallback)=>{
  const i=args.indexOf('--'+name);
  return i<0?fallback:args[i+1];
};

const targets={
  //                 clap hats perc bass chords lead pad  voice/music
  'Deep House':    [-12, -11, -18,  -1,   -2,  -13, -13,  -7],
  'Piano House':   [-10, -11, -19,  -4,    0, null, -17,  -7],
  'Afro House':    [-15, -11,  -4,  -3,   -8,  -11, -14,  -7.5],
  'Garage':        [ -9,  -7, -15,   0,   -6, null,null,  -6],
  'Acid House':    [ -9,  -7, -16,   2, null, null,null, -10],
  'Tech House':    [-10,  -6, -10,  -1,  -14, null,null,  -9],
  'Tropical House':         [-13, -12, -10,  -5,   -6,   -1, -14,  -7.5],
  'Pop House':         [ -9,  -9, -17,  -5,   -5,   -6,null,  -6],
  'Disco House':   [-10,  -8, -17,  -2,   -5,   -9, -14,  -7],
  'Latin House':   [-12, -10,  -4,  -4,   -3,  -10,null,  -7],
  'Melodic House': [-14, -11, -17,  -2,   -5,   -9,  -8,  -6.5],
  'Bass House':    [ -9,  -8, -15, 1.5,  -13, null,null,  -9]
};

const parts=core.channels, names=option('presets',Object.keys(core.presets).join(',')).split(',');
const seeds=option('seeds','21,71').split(',').map(Number), bars=+option('bars',96);
const lu=e=>e>0?-.691+10*Math.log10(e):-Infinity;
console.log('LU from the kick, and the fader that meets the target'.padEnd(4));
console.log(' '.repeat(16)+parts.slice(1).map(p=>p.padStart(13)).join(''));

for(const name of names) {
  const energy=parts.map(()=>0), shown=[], config=settings(name,seeds[0],core.stage_names);
  let ratios=[];

  for(const seed of seeds) {
    const c=settings(name,seed,core.stage_names), stems=parts.map((_,i)=>c.mix[parts[i]]?render(c,bars,{mask:1<<i}):null);
    const info=stems[0].bars, size=48000*240/c.bpm, full=info.map((b,i)=>['Hook','Drop','Lift'].includes(b.section)?i:-1).filter(i=>i>=0);
    const weighted=stems.map(s=>s&&[k_weight(s.L),k_weight(s.R)]);
    const power=(w,from,to)=>{ let p=0; for(const x of w) for(let i=Math.round(from);i<Math.round(to);i++) p+=x[i]*x[i]; return p/(to-from); };

    weighted.forEach((w,k)=>{
      if (w) {
        for(const b of full) energy[k]+=power(w,b*size,(b+1)*size)/full.length/seeds.length;
      }
    });

    if (weighted[8]) {
      const sixteenth=[];
      for(const b of full) for(let q=0;q<16;q++) sixteenth.push([power(weighted[8],(b+q/16)*size,(b+(q+1)/16)*size),b,q]);
      const loud=[...sixteenth].sort((x,y)=>y[0]-x[0])[Math.floor(sixteenth.length*.1)][0]*10**-2.2;

      for(const [p,b,q] of sixteenth) {
        if (p>loud) {
          let rest=0;

          for(let k=0;k<8;k++) {
            if (weighted[k]) {
              rest+=power(weighted[k],(b+q/16)*size,(b+(q+1)/16)*size);
            }
          }

          ratios.push(lu(p)-lu(rest));
        }
      }
    }
  }

  ratios.sort((a,b)=>a-b);
  const rel=parts.map((_,k)=>k===8?(ratios[ratios.length>>1]??-Infinity):lu(energy[k])-lu(energy[0]));
  const next=parts.map((p,k)=>!k?config.mix.kick:targets[name][k-1]===null?0:Math.round(config.mix[p]*10**((targets[name][k-1]-rel[k])/20)));
  console.log(name.padEnd(16)+parts.slice(1).map((p,k)=>(rel[k+1]>-99?rel[k+1].toFixed(1):'off').padStart(8)+String(next[k+1]).padStart(5)).join(''));
  shown.push(next);

  if (args.includes('--json')) {
    console.log('@'+JSON.stringify([name,next]));
  }
}
