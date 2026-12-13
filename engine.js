'use strict';

function makeSpace(rate,plate=false) {
  // A dark, tempo-locked cross-feedback delay feeds four damped room
  // reflections through two all-pass diffusers. Keep the low end out of both.
  const size=Math.ceil(rate*0.5), left=new Float32Array(size),right=new Float32Array(size);
  const times=[0.00583,0.00941,0.02969,0.03713,0.04397,0.05309];
  const lines=times.map(t=>new Float32Array(Math.floor(rate*t)|1));
  const index=new Int32Array(6), damp=new Float64Array(4);
  let cursor=0, distance=0, old=0, blend=1;
  let tapL=0,tapR=0, mid=0, lo=0, dull=0;
  const lp=1-Math.exp(-2*Math.PI*(plate?5900:4200)/rate);
  // Separate the dry syllable from the vocal reflections. The longer,
  // brighter decay blooms in the rests without washing out the drum bus.
  const pre=plate?new Float32Array(Math.round(rate*.031)):null;
  let predelay=0;
  const hp=1-Math.exp(-2*Math.PI*248/rate);
  function time(steps) {
    const value=Math.round(steps*3);
    if(distance===value) return;
    old=distance||value;
    distance=value;
    blend=0;
  }
  function diffuse(i,x) {
    const line=lines[i], j=index[i];
    const out=line[j]-0.62*x;
    line[j]=x+0.62*out;
    index[i]=j+1===line.length?0:j+1;
    return out;
  }
  const out=[0,0];
  // Add a moving stereo image to the harmonic bed. Two interpolated early
  // reflections are subtracted from each other, then sent to opposite sides.
  // They cancel on mono playback. No kick or bass enters the delay line.
  const early=new Float32Array(Math.ceil(rate*0.026));
  const rotation=2*Math.PI*0.347/rate, c=Math.cos(rotation), s=Math.sin(rotation);
  let head=0, sin=0, cos=1, fundamental=0;
  function reflection(seconds) {
    let position=head-rate*seconds;
    if(position<0) position+=early.length;
    const k=position|0;
    return early[k]+(position-k)*(early[k+1===early.length?0:k+1]-early[k]);
  }
  function run(delay,reverb,echo,space,keys) {
    const t=(cursor+size-distance)%size;
    let l=left[t],r=right[t];
    if(blend<1) {
      const i=(cursor+size-old)%size;
      l=l*blend+left[i]*(1-blend);
      r=r*blend+right[i]*(1-blend);
      blend+=20/rate;
    }
    tapL+=(l-tapL)*lp;
    tapR+=(r-tapR)*lp;
    mid+=(delay-mid)*hp;
    left[cursor]=(delay-mid)*echo*0.82+tapR*(0.28+echo*0.37);
    right[cursor]=tapL*(0.44+echo*0.41);
    if(++cursor>=size) cursor=0;

    if(plate) {
      const dry=reverb;
      reverb=pre[predelay];
      pre[predelay]=dry;
      if(++predelay===pre.length) predelay=0;
    }
    lo+=(reverb-lo)*hp;
    dull+=lp*(reverb-lo-dull);
    const input=diffuse(1,diffuse(0,space*(dull+0.21*(tapL+tapR))));
    let sum=0;
    for(let i=0;i<4;i++) {
      damp[i]+=lp*(lines[i+2][index[i+2]]-damp[i]);
      sum+=damp[i];
    }
    const feedback=plate ? .765+space*.115 : .47+space*.37;
    for(let i=0;i<4;i++) {
      const k=i+2, j=index[k];
      lines[k][j]=(i%2?input:-input)+(0.5*sum-damp[i])*feedback;
      index[k]=j+1===lines[k].length?0:j+1;
    }
    fundamental+=hp*(keys-fundamental);
    early[head]=keys-fundamental;
    const side=0.23*(reflection(0.012+0.0017*sin)-reflection(0.020+0.0013*cos));
    if(++head===early.length) head=0;
    const nextSin=sin*c+cos*s;
    cos=cos*c-sin*s;
    sin=nextSin;
    out[0]=tapL+0.48*(damp[0]+damp[1]-damp[2])+side;
    out[1]=tapR+0.48*(damp[3]+damp[2]-damp[1])-side;
  }
  function clear() {
    left.fill(0); right.fill(0);
    for(const line of lines) line.fill(0);
    damp.fill(0);
    early.fill(0);pre?.fill(0);
    fundamental=0;
    tapL=tapR=mid=lo=dull=0;
  }
  return {run,out,time,clear};
}

// With the same seed, all music decisions, sample playback and effect changes
// happen at the same sample regardless of how a host partitions its callbacks.
function createHouser(rate, initial, report, bank) {
  const names=['kick','clap','hats','perc','bass','chords','lead','pad','voice'];
  const singer=makeSinger(rate,bank), voice=singer.out;
  const {run,hit,clear,busL:L,busR:R,stats}=makeVoices(rate,bank);
  const fx=makeSpace(rate), plate=makeSpace(rate,true);
  let current=initial, stepFrames, next=0, frame=0, lastKick=-rate, duck=1;
  const mix=new Float64Array(9), target=new Float64Array(9);
  let mask=511, filter=0, dial=0, volumeL=0,volumeR=0;
  let echo=initial.echo/100,space=initial.space/100,tone=initial.tone/100,pump=initial.pump/100;
  let width=initial.width/100;
  const smooth=1-Math.exp(-1/(rate*0.009)), attack=1-Math.exp(-1/(rate*0.0016));
  const cutTime=Math.round(rate*0.0025);
  let cut=0,cutL=0,cutR=0,lastL=0,lastR=0;
  const meters=new Float32Array(9);
  function gains() {
    for(let k=0;k<9;k++) target[k]=(mask & (1<<k))?(current.mix[names[k]]??0)/100:0;
  }
  let tempo;
  function clockTempo(bpm) {
    if(tempo===bpm) return;
    tempo=bpm;
    stepFrames=rate*15/bpm;
    if(initial.loopBars) {
      const steps=initial.loopBars*16;
      stepFrames=Math.round(stepFrames*steps)/steps;
    }
    fx.time(stepFrames);plate.time(stepFrames);
  }
  function apply(config,fresh) {
    if(fresh) clear(false);
    if(fresh || config.vocal==='Off' || current.vocal!==config.vocal ||
       current.sessionId!==config.sessionId) singer.clear(true);
    current=config;
    clockTempo(config.bpm);
    gains();
  }
  apply(initial,false);
  mix.set(target);
  function instrument(name,bus,level,pan=0,note=0,gate=1,lag=0,accent=1,slide=false,take) {
    if(bus===8) return singer.hit(name,level,note,gate,lag,accent,stepFrames,current,take);
    if(bus===0) lastKick=frame;
    if(initial.audition) return; // Voice-only preview retains the sidechain clock.
    hit(name,bus,level,pan,note,gate,lag,accent,slide,stepFrames);
  }
  let colour=1, colourTarget=1, throwLevel=1, throwTarget=1, chordL=0, chordR=0;
  const drift=1-Math.exp(-1/(rate*0.087));
  let breath=1,breathTarget=1,tension=0,tensionTarget=0;
  const score=makeScore(initial,instrument,apply,info=>{
    // Leave transients alone on the drum bus. Darken the music through a
    // breakdown, restore its upper partials into the drop, and let sparse
    // stabs ring into the spaces left by the missing lead during a dub.
    const u=(info.bar-1)*4+info.beat;
    // Glide tempo on beat boundaries through the outgoing percussion.
    // The last beat already runs at the incoming tempo, including the delay.
    clockTempo(info.bpm);
    const build=info.section==='Build' && !info.dj?.mixing;
    tensionTarget=build?Math.max(0,(u-16)/15):0;
    breathTarget=build && u===31 ? .082 : 1;
    if(info.section==='Drop' && !u) {
      breath=1;tension=0;colour=1;
    }
    const hz=info.section==='Break' ? 3400*0.87**u :
      info.section==='Build' ? 420*1.25**(u-16) : 0;
    colourTarget=hz?1-Math.exp(-2*Math.PI*hz/rate):1;
    throwTarget=info.section==='Dub'?1.8:info.section==='Break'?1.3:1;
    report({...info,elapsed:frame/rate,meters:Array.from(meters),...stats()});
    meters.fill(0);
  });

  const chunk=16384, maxChunks=Math.floor(256*1024*1024/(chunk*6));
  let pcm=null, offset=0, chunks=0;
  function flush(done) {
    const data=pcm.subarray(0,offset);
    pcm=done?null:new Uint8Array(chunk*6);
    offset=0;
    report({pcm:data,done,limit:chunks===maxChunks});
  }
  function write(value) {
    const n=Math.round(value*8388608);
    pcm[offset++]=n;
    pcm[offset++]=n>>8;
    pcm[offset++]=n>>16;
  }
  function control(m) {
    if('take' in m) bank.take=m.take;
    if(m.sample) {
      // Existing tails keep their original buffers. Switch on the next hit.
      bank.samples??={};
      bank.samples[m.sample.id]=m.sample.shot;
    }
    if(m.record && !pcm) { chunks=0; pcm=new Uint8Array(chunk*6); }
    if(m.record===false && pcm) flush(true);
    if(m.mask!==undefined) mask=m.mask;
    if(m.filter!==undefined) filter=m.filter/100;
    if(score.control(m)) {
      clear(true);singer.clear();room=0;
      fx.clear();plate.clear();
      next=frame;
      cutL=lastL; cutR=lastR; cut=cutTime;
      duck=1; lastKick=-rate;
      volumeL=volumeR=0;
      chordL=chordR=0;
      colour=throwLevel=breath=breathTarget=1;
      tension=tensionTarget=0;
      peakGain=1;
    }
    if(m.mask!==undefined || m.live?.mix) gains();
    // At startup there is no preceding sound to crossfade from. Fading out
    // muted channels here would print the first kick into isolated parts.
    if(frame===0) { mix.set(target); dial=filter; }
  }
  // The kick fader sets the sidechain level even for isolated exports.
  // The audible channel mask must not change the timing of the bass envelope.
  let peakGain=1, detector=current.mix.kick/100;
  const release=1-Math.exp(-1/(rate*0.044));
  let pole=0,wet=0,room=0;
  const returnTime=1-Math.exp(-1/(rate*.115));
  function render(left,right) {
    for(let i=0;i<left.length;i++,frame++) {
      if(frame>=Math.round(next)) { score.playStep(); next+=stepFrames; }
      echo+=smooth*(current.echo/100-echo);
      space+=smooth*(current.space/100-space);
      tone+=smooth*(current.tone/100-tone);
      pump+=smooth*(current.pump/100-pump);
      width+=smooth*(current.width/100-width);
      dial+=smooth*(filter-dial);
      const age=(frame-lastKick)/rate;
      const depth=Math.min(0.96,pump*1.32);
      const recovery=Math.min(1,age/(0.085+pump*0.167));
      const want=1-depth*(1-recovery*recovery*(3-2*recovery))*detector;
      detector+=smooth*(current.mix.kick/100-detector);
      duck+=(want-duck)*attack;
      run(tone);
      singer.run();
      mix[8]+=smooth*(target[8]-mix[8]);
      const voiceGain=mix[8]*(.91+.09*duck);
      const vl=voice.left*voiceGain, vr=voice.right*voiceGain;
      meters[8]=Math.max(meters[8],Math.abs(vl),Math.abs(vr));
      // Open a pocket for the words, then let the riff answer. Muting the
      // voice restores the complete instrumental, including its dynamics.
      const spaceForVoice=voice.active?Math.min(1,mix[8]*1.35):0;
      room+=(spaceForVoice-room)*(spaceForVoice>room?smooth:returnTime);
      const sung=(vl+vr)*.5;
      let l=vl,r=vr;
      for(let j=0;j<8;j++) {
        mix[j]+=smooth*(target[j]-mix[j]);
        const gain=mix[j]*(j<4?1:j===4?duck:0.60+0.40*duck);
        const pocket=j===6?1-.81*room:j===5?1-.30*room:j===7?1-.18*room:1;
        L[j]*=gain*pocket;
        R[j]*=gain*pocket;
        l+=L[j]; r+=R[j];
        const peak=Math.max(Math.abs(L[j]),Math.abs(R[j]));
        if(peak>meters[j]) meters[j]=peak;
      }
      colour+=drift*(colourTarget-colour);
      throwLevel+=drift*(throwTarget-throwLevel);
      const keysL=L[5]+L[6]+L[7], keysR=R[5]+R[6]+R[7];
      chordL+=colour*(keysL-chordL); chordR+=colour*(keysR-chordR);
      l+=chordL-keysL; r+=chordR-keysR;
      const lead=(L[6]+R[6])*0.5, chords=(L[5]+R[5])*0.5;
      fx.run(throwLevel*(lead+chords*0.47)+0.073*(L[3]+R[3]),
        lead*0.72+chords*0.57+
        0.34*(L[7]+R[7])+0.16*(L[1]+R[1])+0.13*(L[3]+R[3])+0.04*(L[2]+R[2]),
        echo,space,chords+(L[7]+R[7])*0.5+0.26*lead);
      // Duck the vocal return under the next word. The dry centre stays
      // intact in mono while the short modulated reflections add width.
      plate.run(sung*voice.send*1.76,sung*.92,echo,space,sung*.67);
      const wetVoice=1-.32*room;
      l+=fx.out[0]+plate.out[0]*wetVoice;
      r+=fx.out[1]+plate.out[1]*wetVoice;
      // Narrow the build as the hits get faster. Pull the effects down
      // with the band for one beat so the first kick has a clean attack.
      tension+=drift*(tensionTarget-tension);
      breath+=smooth*(breathTarget-breath);
      const mid=(l+r)*.5*breath,side=(l-r)*width*breath*(1-.68*tension);
      l=mid+side; r=mid-side;

      // Bipolar DJ filter. Unity has an exact bypass. Fade the filter into
      // circuit near the detent to keep the centre free of phase or bass loss.
      if((frame&15)===0) {
        const hz=dial<0?18000*0.009**(-dial):25*164**dial;
        pole=1-Math.exp(-2*Math.PI*hz/rate);
        wet=Math.min(1,Math.abs(dial)*10);
      }
      volumeL+=pole*(l-volumeL);
      volumeR+=pole*(r-volumeR);
      if(wet) {
        l-=wet*(dial<0?l-volumeL:volumeL);
        r-=wet*(dial<0?r-volumeR:volumeR);
      }
      // Catch tall transients with a shared envelope and a final soft knee.
      const peak=Math.max(Math.abs(l),Math.abs(r));
      const wanted=peak>0.87?0.87/peak:1;
      peakGain=Math.min(wanted,peakGain+(1-peakGain)*release);
      const x=peak*peakGain;
      const gain=x<=0.74 ? peakGain : (0.74+0.18*Math.tanh((x-0.74)/0.18))/peak;
      l*=gain; r*=gain;
      if(cut) {
        const a=cut--/cutTime;
        l+=a*(cutL-l); r+=a*(cutR-r);
      }
      left[i]=l; right[i]=r;
      if(pcm) {
        write(left[i]); write(right[i]);
        if(offset===pcm.length) flush(++chunks===maxChunks);
      }
    }
    lastL=left[left.length-1];
    lastR=right[right.length-1];
  }
  return {render,control,stats};
}

function installProcessor() {
  class HouserProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      this.waiting=false;
      const {config,bank}=options.processorOptions;
      this.engine=createHouser(sampleRate,config,data=>{
        if(data.pcm) return this.port.postMessage(data,[data.pcm.buffer]);
        if(this.waiting && !data.restored) return;
        this.waiting=true;
        this.port.postMessage(data);
      },bank);
      this.port.onmessage=event=>{
        if(event.data.ack) this.waiting=false;
        else this.engine.control(event.data);
      };
    }
    process(inputs,outputs) {
      this.engine.render(outputs[0][0],outputs[0][1]);
      return true;
    }
  }
  registerProcessor('houser',HouserProcessor);
}
function processorSource() {
  return djSource()+[recordingMap,studioSets,studioSet,studioPlayer,voiceWords,hookBook,vocalRole,studioLine,vocalPlan,makeSinger,drumPattern,makeScore,makeVoices,makeSpace,createHouser].map(fn=>fn.toString()).join('\n')+
    '\n('+installProcessor.toString()+')()';
}
function makeBank(rate,recordings=studioBank()) { return {recordings,waves:makeWaves(),drums:makeDrums(rate)}; }
function makeWave(parts, bytes, rate) {
  const header = new DataView(new ArrayBuffer(44));
  function tag(at, text) {
    for (let i=0; i<text.length; i++) header.setUint8(at+i, text.charCodeAt(i));
  }
  tag(0,'RIFF');
  header.setUint32(4,36+bytes,true);
  tag(8,'WAVEfmt ');
  header.setUint32(16,16,true);
  header.setUint16(20,1,true);
  header.setUint16(22,2,true);
  header.setUint32(24,rate,true);
  header.setUint32(28,rate*6,true);
  header.setUint16(32,6,true);
  header.setUint16(34,24,true);
  tag(36,'data');
  header.setUint32(40,bytes,true);
  return new Blob([header,...parts], {type:'audio/wav'});
}

// Bounce runs in a dedicated worker, independent of the real-time set. The
// recording path is shared so the waveform is quantized exactly once.
function renderFile({rate,bars,config,mask,filter,recordings,samples,take,duration,dj},progress=()=>{}) {
  if(duration!==undefined && !(duration>=5 && duration<=300)) throw new RangeError('Choose 5–300 seconds.');
  const total=Math.round(duration===undefined?bars*rate*240/config.bpm:duration*rate);
  const parts=[];
  const engine=createHouser(rate,config,packet=>{if(packet.pcm) parts.push(packet.pcm);},{...makeBank(rate,recordings),samples,take});
  const L=new Float32Array(8192),R=new Float32Array(8192);
  engine.control({mask,filter,record:true,dj:duration?dj:null});
  let reported=-1;
  for(let start=0;start<total;start+=8192) {
    const n=Math.min(8192,total-start);
    engine.render(L.subarray(0,n),R.subarray(0,n));
    const pct=Math.floor((start+n)/total*100);
    if(pct!==reported) {reported=pct;progress(pct);}
  }
  engine.control({record:false});
  // A short edge taper suppresses the splice click when the last note rings.
  // Timed edits can end mid-beat. Ease out over the final two beats.
  const tail=Math.min(total,Math.round((duration?120/config.bpm:0.012)*rate));
  let offset=total;
  for(let k=parts.length-1;k>=0 && total-offset<tail;k--) {
    const data=parts[k];offset-=data.length/6;
    for(let i=Math.max(0,total-tail-offset);i<data.length/6;i++) {
      const t=(total-offset-i-1)/tail;
      const amount=duration?t*t*(3-2*t):t;
      for(const c of [0,3]) {
        const j=i*6+c;
        const v=(data[j]|data[j+1]<<8|data[j+2]<<16)<<8>>8;
        const a=Math.round(v*amount);
        data[j]=a;data[j+1]=a>>8;data[j+2]=a>>16;
      }
    }
  }
  return makeWave(parts,total*6,rate);
}
