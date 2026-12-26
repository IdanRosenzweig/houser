'use strict';

// listening packs from the frozen panel, for judging a music-upgrade stage by ear. every passage is cut on bar lines from a 96-bar render.
//
//   node tools/measure/panel.cjs --stages drop,master
//       Blind A/B: the sound before the upgrade against the same seeds with the stages
//       on. Each pair is matched in loudness and saved as X and Y in random
//       order. key.json says which is which; open it after you have chosen.
//   node tools/measure/panel.cjs
//       Reference pack of the sound before the upgrade at its own level.
//   options: --presets "Deep House,Garage"  --seeds 21,71  --passages return,groove,long
//            --label name  --level -16
//
// passages: return = 8 bars before the first drop and 8 after; groove = bars 1-16; long = bars 9-40. files go to dist/panel/<label>/.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {core,rate,settings,render,ebur128,span}=require('#meter');
const {folders}=require('#paths');

const o={stages:[],base:[],presets:Object.keys(core.presets),seeds:[21],passages:['return'],level:-16,bars:96};
const argv=process.argv.slice(2);

for(let i=0;i<argv.length;i++) {
  const key=argv[i], value=()=>argv[++i];

  if (key==='--stages') {
    o.stages=value().split(',').filter(Boolean);

  }
  // --base drop,master: compare against those stages instead of the sound before the upgrade.
  else if (key==='--base') {
    o.base=value().split(',').filter(Boolean);

  } else if (key==='--presets') {
    o.presets=value().split(',').map(s=>s.trim());

  } else if (key==='--seeds') {
    o.seeds=value().split(',').map(Number);

  } else if (key==='--passages') {
    o.passages=value().split(',');

  } else if (key==='--label') {
    o.label=value();

  } else if (key==='--level') {
    o.level=+value();

  } else {
    throw new Error('Unknown option '+key);
  }
}

for(const name of o.presets) {
  if (!Object.hasOwn(core.presets,name)) {
    throw new Error('Unknown preset '+name);
  }
}

for(const name of o.stages) {
  if (!core.stage_names.includes(name)) {
    throw new Error('Unknown stage '+name);
  }
}

for(const name of o.passages) {
  if (!['return','groove','long'].includes(name)) {
    throw new Error('Unknown passage '+name);
  }
}

const git=spawnSync('git',['rev-parse','--short','HEAD'],{cwd:folders.root,encoding:'utf8'});
const revision=git.status===0?git.stdout.trim():'unknown';
const label=o.label||(o.stages.length?'ab-'+o.stages.join('+'):'reference')+'-'+revision;
const out=path.join(folders.dist,'panel',label);
fs.mkdirSync(out,{recursive:true});

function bounds(take,passage) {
  const drop=take.bars.findIndex(b=>b.section==='Drop');

  if (passage==='groove') {
    return [0,16];
  }

  if (passage==='long') {
    return [8,40];
  }

  return drop>=8?[drop-8,drop+8]:null;
}

// write a span as 24-bit FLAC with a gain and short edge fades.
function save(file,take,from,to,gain) {
  const n=to-from, data=Buffer.allocUnsafe(n*8), fade=Math.round(rate*.01);

  for(let i=0;i<n;i++) {
    const edge=Math.min(1,i/fade,(n-1-i)/fade)*gain;
    data.writeFloatLE(take.L[from+i]*edge,i*8);
    data.writeFloatLE(take.R[from+i]*edge,i*8+4);
  }

  const run=spawnSync('ffmpeg',[
    '-hide_banner','-loglevel','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0',
    '-c:a','flac','-sample_fmt','s32','-bits_per_raw_sample','24',file
  ],{input:data,encoding:'utf8',maxBuffer:1<<28});

  if (run.error) {
    throw run.error;
  }

  if (run.status!==0) {
    throw new Error(run.stderr);
  }
}

const slug=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const key=[];

for(const name of o.presets) {
  for(const seed of o.seeds) {
    const takes=[render(settings(name,seed,o.base),o.bars,{block:4096})];

    if (o.stages.length) {
      takes.push(render(settings(name,seed,o.stages),o.bars,{block:4096}));
    }

    for(const passage of o.passages) {
      const cuts=takes.map(take=>{
        const b=bounds(take,passage);
        return b&&{take,from:take.at(b[0]),to:take.at(b[1]),bars:[b[0]+1,b[1]]};
      });

      if (cuts.some(cut=>!cut)) {
        console.log('skipped '+name+' seed '+seed+' '+passage+': no drop in '+o.bars+' bars');
        continue;
      }

      const stem=slug(name)+'-'+seed+'-'+passage;

      if (cuts.length===1) {
        save(path.join(out,stem+'.flac'),cuts[0].take,cuts[0].from,cuts[0].to,1);
        key.push({file:stem+'.flac',preset:name,seed,passage,bars:cuts[0].bars});
        continue;
      }

      // bring both to one loudness. if either would clip, lower both alike.
      const meters=cuts.map(cut=>({...ebur128(cut.take.L,cut.take.R,cut.from,cut.to),peak:span(cut.take.L,cut.take.R,cut.from,cut.to).peak}));
      const gains=meters.map(m=>o.level-m.lufs);
      const over=Math.max(...meters.map((m,i)=>m.peak+gains[i]+1),0);
      const flip=crypto.randomInt(2);

      cuts.forEach((cut,i)=>{
        const letter='XY'[i^flip];
        save(path.join(out,stem+'-'+letter+'.flac'),cut.take,cut.from,cut.to,10**((gains[i]-over)/20));

        key.push({
          file:stem+'-'+letter+'.flac',
          version:i?'stages on: '+o.stages.join(', '):o.base.length?'stages on: '+o.base.join(', '):'today',
          preset:name,
          seed,
          passage,
          bars:cut.bars,
          original_lufs:meters[i].lufs,
          gain_db:+(gains[i]-over).toFixed(2)
        });
      });
    }

    process.stderr.write(name+' seed '+seed+'\n');
  }
}

fs.writeFileSync(path.join(out,'key.json'),JSON.stringify({revision,stages:o.stages,level:o.level,files:key},null,1)+'\n');

if (o.stages.length) {
  fs.writeFileSync(path.join(out,'HOW-TO-LISTEN.txt'),[
    'Each pair, X and Y, is the same preset, seed and bars. One is today\'s sound, the other has',
    'the stages "'+o.stages.join(', ')+'" switched on. Which is which changes from pair to pair.',
    'Both are matched to '+o.level+' LUFS, so neither wins by being louder.','',
    'For each pair, note X, Y or no preference:',
    '  1. Which return (the moment the beat comes back) would you want to hear again?',
    '  2. Which groove makes you want to move?',
    '  3. Which hook could you hum after a minute of silence?',
    '  4. Which would you skip first?','',
    'Listen on good headphones or speakers, then once more on a laptop or phone speaker.',
    'Open key.json only after you have written your answers.',''
  ].join('\n'));
}

console.log('wrote '+key.length+' files to '+path.relative(process.cwd(),out));
