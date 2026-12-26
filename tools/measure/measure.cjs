'use strict';

// optional local QA. pipe the actual stereo float master into FFmpeg without any file conversion, normalization or monitor gain. no network access.
const {spawnSync}=require('node:child_process');
const {presets,configuration,make_bank,create_houser}=require('#core');
const rate=48000, bank=make_bank(rate);
const selected=process.argv.slice(2);
const names=selected.length?selected:Object.keys(presets);

if (names.some(name=>!Object.hasOwn(presets,name))) {
  throw new Error('Choose from '+Object.keys(presets).join(', '));
}

console.log('preset,seed,bars,LUFS,dBTP,mono_change_db,peak_voices,dropped');

for(const name of names) {
  for(const seed of [21,71,8123]) {
    const settings={...configuration(name),seed};
    const frames=Math.round(rate*16*240/settings.bpm);
    const synth=create_houser(rate,settings,()=>{},bank);
    const left=new Float32Array(frames),right=left.slice();
    synth.render(left,right);
    const data=Buffer.allocUnsafe(frames*8);
    let sum=0,mono=0;

    for(let i=0;i<frames;i++) {
      const l=left[i],r=right[i];
      data.writeFloatLE(l,i*8);
      data.writeFloatLE(r,i*8+4);
      sum+=0.5*(l*l+r*r);
      mono+=0.25*(l+r)**2;
    }

    const meter=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{input:data,encoding:'utf8'});

    if (meter.error) {
      throw meter.error;
    }

    if (meter.status!==0) {
      throw new Error(meter.stderr);
    }

    const summary=meter.stderr.split('Summary:').pop();
    const lufs=summary.match(/I:\s*(-?[0-9.]+) LUFS/);
    const peak=summary.match(/Peak:\s*(-?[0-9.]+)/);

    if (!lufs || !peak) {
      throw new Error('Unexpected meter response '+summary);
    }

    const {peak_voices,dropped}=synth.stats();
    console.log([name,seed,16,lufs[1],peak[1],(10*Math.log10(mono/sum)).toFixed(2),peak_voices,dropped].join(','));
  }
}
