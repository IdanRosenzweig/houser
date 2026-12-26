'use strict';
// The Spectrum box (spectrum.js) and the Minimal and Full views of the deck.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const s=Function('keys',read('spectrum.js')+'\nreturn {spectrumRanges,spectrumPlace,spectrumHz,rangeLevel,columnLevel,strongest,noteAt,hertz,likeness,widthName};')(require('../tools/core.cjs').keys||
  ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']);
const rate=48000, size=8192;
// What an AnalyserNode reports: a Blackman window and the magnitude over N.
function analyse(tones) {
  const freq=new Float32Array(size/2).fill(-200), x=new Float64Array(size);
  for(let i=0;i<size;i++) {
    const u=2*Math.PI*i/size, window=.42-.5*Math.cos(u)+.08*Math.cos(2*u);
    for(const [hz,level] of tones) x[i]+=window*level*Math.sin(2*Math.PI*hz*i/rate);
  }
  for(let k=1;k<1200;k++) {
    let re=0,im=0;
    for(let i=0;i<size;i++) { const a=2*Math.PI*k*i/size;re+=x[i]*Math.cos(a);im-=x[i]*Math.sin(a); }
    freq[k]=20*Math.log10(Math.hypot(re,im)/size+1e-10);
  }
  return freq;
}
const tone=analyse([[55,.5],[1000,.05]]);

test('a tone reads its true level, in its own range, column and note',()=>{
  const near=(a,b,by,what)=>assert(Math.abs(a-b)<by,what+' '+a);
  near(s.rangeLevel([tone,tone],rate,20,60)+0,-6.02,.8,'Sub');
  near(s.rangeLevel([tone],rate,500,2000),-26.02,.1,'Mids');
  assert(s.rangeLevel([tone],rate,2000,6000)<-60);
  near(s.columnLevel([tone],rate,40,70),-6.02,1.2,'column');
  near(s.strongest([tone],rate),55,.5,'strongest');
  assert.equal(s.noteAt(s.strongest([tone],rate)),'A1');
  assert.equal(s.noteAt(261.6),'C4');
  assert.equal(s.strongest([new Float32Array(size/2).fill(-Infinity)],rate),null);
  // The lowest columns are narrower than a bin and still read the curve.
  assert(Number.isFinite(s.columnLevel([tone],rate,50,51)));
});

test('the ranges tile the scale, and stereo width is named from the likeness of the sides',()=>{
  s.spectrumRanges.forEach(([,from],i)=>assert.equal(from,i?s.spectrumRanges[i-1][2]:20));
  assert.equal(s.spectrumRanges.at(-1)[2],20000);
  assert(Math.abs(s.spectrumHz(s.spectrumPlace(440))-440)<1e-6);
  assert.equal(s.likeness(0,0,0),null);
  assert.equal(s.widthName(s.likeness(1,1,1)),'Mono');
  assert.equal(s.widthName(s.likeness(1,1,0)),'Out of phase');
  assert.equal(s.likeness(1,1,.5),0);
  assert.equal(s.hertz(43.6),'44 Hz');assert.equal(s.hertz(1250),'1.3 kHz');
});

test('both boxes offer Minimal and Full, and start in Full',()=>{
  const page=read('index.html'), player=read('player.js');
  for(const box of ['spectrum','composition']) {
    // Inside the box, not in the button that opens it.
    const from=page.indexOf(`<section id="${box}"`), part=page.slice(from,page.indexOf('</section>',from));
    assert.match(part,new RegExp(`data-detail="minimal" data-box="${box}" aria-pressed="false"`));
    assert.match(part,new RegExp(`data-detail="full" data-box="${box}" aria-pressed="true"`));
  }
  assert.match(player,/detail=\{spectrum:'full',composition:'full'\}/);
  for(const id of ['Peak','Loudness','Punch','Stereo','Strongest']) assert(page.includes(`id="read${id}"`),id);
});
