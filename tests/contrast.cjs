'use strict';
// Check actual CSS palette values without a DOM or browser dependency.
const fs=require('node:fs');
const css=fs.readFileSync(require.resolve('../style.css'),'utf8');
function luminance(hex) {
  const values=hex.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255)
    .map(s=>s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4);
  return values[0]*0.2126+values[1]*0.7152+values[2]*0.0722;
}
const root=css.match(/:root[^{}]*\{[^}]+\}/g);
for(const [mode,declaration] of Object.entries({light:root[0],dark:root[1]})) {
  const colors=Object.fromEntries([...declaration.matchAll(/--([\w-]+):(#[a-f0-9]{6})/gi)]
    .map(([,name,hex])=>[name,luminance(hex)]));
  const text=[],graphic=[];
  function check(foreground,backgrounds,limit=4.5) {
    for(const bg of backgrounds.split(' ')) {
      const a=colors[foreground],b=colors[bg];
      const ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
      if(!(ratio>=limit)) {
        console.error(mode,foreground,'on',bg,ratio,'requires',limit);
        process.exitCode=1;
      }
      (limit===3?graphic:text).push(ratio);
    }
  }
  for(const color of ['ink','muted','accent']) check(color,'card paper field hover');
  check('subtle','card paper field');
  check('on-selected','selected');
  check('purple','score paper card lavender');
  check('on-purple','purple');
  check('muted','score lavender');
  check('ink','score lavender');
  if(mode==='light') {
    for(const tone of ['scope-label','scope-stereo']) check(tone,'score');
    for(const tone of ['accent','purple','scope-stereo']) check(tone,'score scope-track',3);
    for(let i=0;i<8;i++) check('channel-'+i,'scope-track',3);
  }
  for(const tone of ['channel-4','channel-6','channel-8']) check(mode==='dark'?'paper':'on-accent',tone);
  for(let i=0;i<9;i++) check('channel-'+i,'score stripe lavender',3);
  check('on-active','active');
  check('on-solo','solo');
  check('on-accent','accent accent-hover');
  for(const color of ['brand','border','focus']) check(color,'paper card',3);
  check('border','field rest',3);
  check('on-brand','brand',3);
  check('selected-icon','selected',3);
  check('track','card',3);
  check('record','card active',3);
  check('fader','card track notch',3);
  check('pulse','light hit',3);
  check('on-accent','accented',3);
  for(let i=0;i<9;i++) check('channel-'+i,'card meter',3);
  console.log(mode,text.length,'text pairs, minimum',Math.min(...text).toFixed(2),
    'and',graphic.length,'control pairs, minimum',Math.min(...graphic).toFixed(2));
}
