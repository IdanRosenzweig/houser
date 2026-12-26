'use strict';

// serialized into the bounce worker.
// run whole passes through the live engine so that even a one-bar loop starts with several bars of delay and room tails.
function render_loop({rate,bars,config,mask,filter,recordings,acoustic,samples,take},progress=()=>{}) {
  if (![1,2,4,8].includes(bars)) {
    throw new RangeError('Loop length must be 1, 2, 4 or 8 bars');
  }

  const frames=Math.round(bars*rate*240/config.bpm);
  const passes=Math.ceil(4/bars)+1;
  const engine=create_houser(rate,{...config,loop_bars:bars},()=>{},{...make_bank(rate,recordings,config.stages?.groove!==false,acoustic),samples,take});
  engine.control({mask,filter});
  const left=new Float32Array(frames),right=new Float32Array(frames);

  // the limiter of the "master" stage delays the audio by a few milliseconds. run that long first so each pass starts on its own downbeat.
  if (engine.latency) {
    engine.render(new Float32Array(engine.latency),new Float32Array(engine.latency));
  }

  let reported=-1;

  function pass(index) {
    for(let i=0;i<frames;i+=8192) {
      const end=Math.min(i+8192,frames);
      engine.render(left.subarray(i,end),right.subarray(i,end));
      const pct=Math.floor(99*(index*frames+end)/(passes*frames));

      if (pct!==reported) {
        reported=pct;
        progress(pct);
      }
    }
  }

  for(let i=0;i<passes-1;i++) pass(i);

  // blend into the previous pass just *before* the downbeat.
  // its last sample and this pass's first sample were adjacent in the engine.
  // complementary gains keep correlated drums at unity and leave the new kick untouched.
  const overlap=Math.round(rate*0.08), start=frames-overlap;
  const tail_l=left.slice(start),tail_r=right.slice(start);
  pass(passes-1);

  for(let i=0;i<overlap;i++) {
    const t=i/(overlap-1), a=t*t*(3-2*t);
    left[start+i]+=a*(tail_l[i]-left[start+i]);
    right[start+i]+=a*(tail_r[i]-right[start+i]);
  }

  const pcm=new Uint8Array(frames*6);
  let offset=0;

  function write(sample) {
    const n=Math.round(sample*8388608);
    pcm[offset++]=n;
    pcm[offset++]=n>>8;
    pcm[offset++]=n>>16;
  }

  for(let i=0;i<frames;i++) { write(left[i]); write(right[i]); }
  const wav=make_wave([pcm],pcm.length,rate);
  progress(100);
  return wav;
}
