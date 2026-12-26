'use strict';

// measures the gain into the output chain that brings each style to its loudness target, and with --write stores it in the table in presets.js.
//
//   node tools/measure/loudness.cjs [--write] [--presets "Deep House,Garage"] [--seeds 21,71,8123] [--bars 96]
//
// run it whenever a change alters what the mix sends to the chain.
// it renders the engine as the app plays it, every part on, which is the mix the table is meant for.
// with parts switched off (--stages drop,master) a style lands within about 1 LU of its target.
const fs=require('fs'), path=require('path');
const {core,settings,render,ebur128,mean}=require('#meter');

const args=process.argv.slice(2), option=(name,fallback)=>{
  const i=args.indexOf('--'+name);
  return i<0?fallback:args[i+1];
};

const names=option('presets',Object.keys(core.presets).join(',')).split(',');
const seeds=option('seeds','21,71,8123').split(',').map(Number), bars=+option('bars',96);
const on=option('stages',core.stage_names.join(',')).split(',');

function measure(name,drive) {
  return mean(seeds.map(seed=>{
    const config=settings(name,seed,on);
    config.drive=drive;
    const take=render(config,bars);
    return ebur128(take.L,take.R).lufs;
  }));
}

const table={};

for(const name of names) {
  const target=core.loudness[name][0];
  // loudness follows the drive almost one for one until the limiter works hard, so a few secant steps settle within a tenth of a unit.
  let a=core.loudness[name][1], ya=measure(name,a), b=a+(target-ya)/.85, yb=measure(name,b);

  for(let i=0;i<3 && Math.abs(yb-target)>.1;i++) {
    const slope=Math.min(1.1,Math.max(.4,(yb-ya)/(b-a||1)));
    [a,ya]=[b,yb];
    b=Math.min(12,Math.max(-6,b+(target-yb)/slope));
    yb=measure(name,b);
  }

  table[name]=[target,Math.round(b*10)/10];
  console.log(name.padEnd(16),'target',target,'gain',table[name][1].toFixed(1).padStart(5),'dB  measured',yb.toFixed(2),'LUFS');
}

if (args.includes('--write')) {
  const file=require('#paths').source_path('presets.js');
  // only the loudness table: other tables list the styles too.
  const whole=fs.readFileSync(file,'utf8'), from=whole.indexOf('const loudness={');
  let source=whole.slice(from);

  for(const [name,[target,gain]] of Object.entries(table)) {
    const line=new RegExp("(  '"+name+"':)\\[[^\\]]*\\]");

    if (!line.test(source)) {
      throw new Error('No loudness line for '+name);
    }

    source=source.replace(line,'$1['+target+','+gain+']');
  }

  fs.writeFileSync(file,whole.slice(0,from)+source);
  console.log('wrote '+Object.keys(table).length+' gains to presets.js');
}
