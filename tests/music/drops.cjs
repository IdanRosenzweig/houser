'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configuration,presets,make_score,create_houser,make_bank}=require('#core');
const noop=()=>{};

test('every preset builds to a drop with space for the kick and bass, then restores the hook',()=>{
  for(const name in presets) {
    for(const seed of [21,71,8123]) {
      const label=name+' seed '+seed, bars=[];
      let step=0;

      const score=make_score({...configuration(name),seed},(sound,bus,level,pan,note)=>{
        bars.at(-1).hits.push({sound,bus,note,at:step%16});
      },noop,info=>{
        if (!info.beat) {
          bars.push({section:info.section,bass:info.bass,hits:[]});
        }
      });

      for(;step<40*16;step++) score.play_step();
      const drop=bars.findIndex(b=>b.section==='Drop');
      assert(drop===24 || drop===32,label+' first drop at bar '+(drop+1));
      assert(bars.slice(drop-8,drop-4).every(b=>b.section==='Break'),label);
      const build=bars.slice(drop-4,drop);
      assert(build.every(b=>b.section==='Build'),label);
      const snares=b=>b.hits.filter(h=>h.sound==='Snare').length;
      assert(snares(build[3])>snares(build[0]),label+' missing roll');
      assert(build[3].hits.every(h=>h.at<12),label+' no breath before drop');
      const first=bars[drop];
      assert(first.hits.some(h=>h.at===0 && h.bus===0),label+' missing kick');
      assert(first.hits.some(h=>h.bus===4 && h.note%12===first.bass),label+' missing bass root');
      const upper=h=>h.bus>=5 && h.bus<=7;
      assert(bars[8].hits.some(upper) && !first.hits.some(upper),label+' hook and drop open alike');
      assert(bars.slice(drop+1,drop+8).some(b=>b.hits.some(upper)),label+' missing instrumental return');
    }
  }
});

const rate=16000;
let bank;

function render_break(name,mask) {
  const config={...configuration(name),seed:71};
  const engine=create_houser(rate,config,noop,bank??=make_bank(rate));
  const frame=beat=>Math.round(beat*60*rate/config.bpm);
  const left=new Float32Array(frame(36)),right=left.slice();
  engine.control({jump:'Break',mask});
  engine.render(left,right);
  assert.equal(engine.stats().dropped,0);
  return {frame,left,right};
}

test('a cued break resolves into an audible low-end return at the automatic drop',()=>{
  for(const name of ['Deep House','Relaxing Beach','Tech House']) {
    const {frame,left,right}=render_break(name,511);
    // a two-pole 95 Hz low-pass on the mono sum distinguishes a bass return from a loud cymbal or a wide wash of effects.
    const alpha=1-Math.exp(-2*Math.PI*95/rate);
    let low=0,sub=0;
    const beats=[];

    for(let b=0;b<36;b++) {
      const start=frame(b),end=frame(b+1);
      let stereo=0,bottom=0;

      for(let i=start;i<end;i++) {
        low+=alpha*((left[i]+right[i])*.5-low);
        sub+=alpha*(low-sub);
        bottom+=sub*sub;
        stereo+=(left[i]**2+right[i]**2)*.5;
      }

      beats.push({power:stereo/(end-start),bass:bottom/(end-start)});
    }

    const mean=(from,to,field)=>beats.slice(from,to).reduce((sum,b)=>sum+b[field],0)/(to-from);
    assert(beats[32].power>10*beats[31].power,name+' drop needs 10 dB over the pause');
    assert(mean(32,36,'bass')>16*mean(27,31,'bass'),name+' bass needs 12 dB over the roll');
  }
});

test('transition effects respect the mute mask and keep the isolated kick clean',()=>{
  for(const mask of [0,1]) {
    const {frame,left,right}=render_break('Piano House',mask);

    for(const channel of [left,right]) {
      assert(channel.subarray(0,frame(32)).every(v=>v===0),'Build leaked into mask '+mask);
      assert.equal(channel.subarray(frame(32)).some(v=>v!==0),mask===1,'Drop mask '+mask);
    }
  }
});
