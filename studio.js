'use strict';

// The tonal centre below is the relative minor. Each family tells one story.
// Keep separate performances for the call, response, pickup and breakdown.
// The order of the takes is a musical preference, independent of the file IDs.
function studioSets(s) {
  const map=studioSets.map??=recordingMap();
  const key=s.tonic+(['Major','Mixolydian'].includes(s.scale)?9:0);
  function set(id,title,group,root,profiles,call,answer,tag,bridge,continuation=[]) {
    const clips=ids=>ids.map(i=>group+'-'+i);
    const ids=clips([...new Set([...call,...answer,...tag,...bridge,...continuation])]);
    const shift=id==='baila'?0:(key-root+18)%12-6;
    const distance=(id==='baila'?1.65:Math.abs(shift))+(profiles.includes(s.profile)?0:1.15);
    return {id,title,shift,ids,distance,lines:ids.map(k=>map[k].words),
      call:clips(call),answer:clips(answer),tag:clips(tag),bridge:clips(bridge),continuation:clips(continuation)};
  }
  return [
    set('mind','Lose Your Mind','f_124',5,['Piano','Deep','Tech'],[39],[30,31],[17,9],[9,31]),
    set('alive','Next to You','f_124',5,['Deep','Coast'],[15],[8],[8],[35,40]),
    set('love','Hold On to My Love','fs_122',6,['Piano','Deep','Garage'],[25],[56,57],[24],[50]),
    set('feel','Do You Feel It','fs_122',6,['Tech','Garage','Acid'],[6,7],[31,32,30],[33],[32,7]),
    set('higher','Take Me Higher','ab_124',8,['Garage','Piano','Acid'],[54],[2,3],[2],[14]),
    set('rhythm','Feel the Rhythm','ab_124',8,['Afro','Tech','Garage','Acid'],[5],[33,30],[12],[30]),
    set('free','Set Me Free','e_125',4,['Deep','Afro','Piano'],[4],[0,1],[0],[31,1]),
    set('body','Move That Body','e_125',4,['Tech','Acid'],[16],[0,1],[2],[4]),
    set('baila','Baila','c_126',0,['Afro','Tech'],[25],[2],[12],[3]),
    set('drive','Into the Night','dm',2,['Afro','Coast','Deep'],[0],[2],[5],[1]),
    set('tonight','Tonight','am',9,['Coast','Deep'],[1],[4],[0],[2],[3]),
    set('together','You and I','e_128',1,['Coast','Afro'],[47],[39,49],[40],[49]),
    set('crazy','Driving Me Crazy','f_124',5,['Deep','Piano','Garage'],[38],[3,2],[0],[34,3]),
    set('faster','Faster and Faster','f_124',5,['Tech','Acid'],[5,6],[14],[7],[24]),
    set('ready','Ready to Go','fs_122',6,['Tech','Garage','Piano'],[43,44],[65],[48,58],[44,65]),
    set('need','I Need Your Love','fs_122',6,['Deep','Piano'],[36],[34],[69],[35]),
    set('save','Save Me','fs_122',6,['Deep','Piano','Garage'],[81],[41,42],[54],[51]),
    set('nobody','Nobody Like Me','ab_124',8,['Garage','Piano','Tech'],[39,40],[4],[41],[40,4]),
    set('downtown','We Came to Party','ab_124',8,['Tech','Acid','Garage'],[63,64],[1],[61],[65]),
    set('shake','Shake It On Down','ab_124',8,['Tech','Acid','Afro'],[51],[15,16],[49,7],[20,21]),
    set('want','Do You Want Me','ab_124',8,['Deep','Garage','Piano'],[9],[26],[28],[27]),
    set('fire','On Fire','e_125',4,['Afro','Tech','Piano'],[21],[11,30],[22],[9,30]),
    set('madness','Madness','c_126',0,['Tech','Acid','Garage','Afro'],[8],[9],[10,28],[11]),
    set('what','What You Want','c_126',0,['Garage','Afro','Deep'],[29],[14],[16],[13]),
    set('sunset','The Sun Goes Down','e_128',1,['Coast','Afro','Deep'],[31,33],[29],[28],[32]),
    set('magic',"It's Magic",'e_128',1,['Coast','Deep','Piano','Afro'],[15],[16],[40],[9]),
    set('dream','Just a Dream','gm',7,['Coast','Deep','Piano'],[0],[2],[8,7],[4]),
    set('chance','Catch a Falling Star','cm',0,['Coast','Deep','Afro'],[0],[1],[8,6],[2,3]),
    set('stars','Stars Are Falling','cm',0,['Coast','Afro'],[4,7],[5],[6],[2,8])
  ].sort((a,b)=>a.distance-b.distance);
}
function studioSet(s) {
  const sets=studioSets(s);
  if(s.sessionId) {
    const saved=sets.find(item=>item.id===s.sessionId);
    if(saved) return saved;
  }
  // Small shifts keep the natural register of the performance. A spoken
  // family is useful in distant keys, with no pitch correction required.
  const near=sets.filter(item=>item.distance<=Math.max(2,sets[0].distance+1.2) && Math.abs(item.shift)<=2);
  if(near.length===1) {
    // A quiet spoken performance works better on the slow beach preset
    // than a belted chorus from a nearby key.
    const alternate=sets.find(item=>item!==near[0] && Math.abs(item.shift)<=2 &&
      (s.energy>=40 || item.id==='baila' || item.id==='tonight'));
    if(alternate) near.push(alternate);
  }
  const hash=Math.imul(s.seed^0x4123ab,0x9e3779b1)>>>6;
  return near[hash%near.length]||sets[0];
}

// The "vocalkey" stage: the song takes the key of its vocal, so the recording
// plays at the pitch it was sung at. The session is fixed with it, because a
// different key would choose a different one.
function vocalKey(s) {
  if(s.stages?.vocalkey===false || s.vocal!=='Studio') return s;
  const set=studioSet(s);
  return set.shift || s.sessionId!==set.id ? {...s,tonic:((s.tonic-set.shift)%12+12)%12,sessionId:set.id} : s;
}

// Decoding and allocation stay off the audio thread. No network request is
// necessary, even in the standalone file. A bounce needs just the chosen set.
function studioBank(s) {
  if(s && s.vocal!=='Studio') return {};
  const cache=studioBank.cache??={};
  const pcm=recordingPCM(), result={};
  for(const id of s?studioSet(s).ids:Object.keys(pcm)) {
    if(!cache[id]) {
      const raw=atob(pcm[id]), left=new Float32Array(raw.length/2);
      for(let i=0;i<left.length;i++) {
        const sample=raw.charCodeAt(i*2) | raw.charCodeAt(i*2+1)<<8;
        left[i]=(sample<<16>>16)/32768;
      }
      cache[id]={left};
    }
    result[id]=cache[id];
  }
  return result;
}

// Waveform-similarity overlap-add on the dry mono voice. Play each grain at
// musical pitch, but advance the grain centres on the independent song clock.
// Search the source waveform for a matching phase to avoid flanging a held
// vowel. With no transformation this reads the original samples directly.
function studioPlayer(rate) {
  const hop=Math.round(.024*rate), overlap=Math.round(.012*rate);
  const native=44100/rate;
  let data, speed, travel, position, old, next, age, blend;
  function start(samples,shift,bpm,tempo) {
    data=samples;
    speed=native*2**(shift/12);
    travel=native*tempo/bpm;
    position=old=age=0;
    blend=overlap;
    next=Math.abs(speed-travel)<.00001?Infinity:hop;
  }
  function align(target) {
    // Use a downsampled, normalized correlation followed by a sample-accurate
    // refinement. A small distance cost keeps unvoiced consonants in time.
    const span=Math.round(overlap*speed), origin=Math.round(position);
    const count=data.length-span-3;
    if(origin>=count || target>=count) return target;
    let best=target, score=-Infinity;
    function scan(lo,hi,step) {
      for(let x=Math.max(0,lo);x<=Math.min(hi,count);x+=step) {
        let xy=0,energy=.00001;
        for(let j=0;j<span;j+=9) {
          const a=data[origin+j], b=data[x+j];
          xy+=a*b;
          energy+=a*a+b*b;
        }
        const quality=2*xy/energy-.00016*Math.abs(x-target);
        if(quality>score) {score=quality;best=x;}
      }
    }
    scan(target-320,target+320,8);
    scan(best-7,best+7,1);
    return best+position-origin;
  }
  function sample(pos) {
    const i=Math.floor(pos);
    if(i<0 || i>=data.length-1) return 0;
    const t=pos-i, a=data[i-1]||0, b=data[i], c=data[i+1], d=data[i+2]||0;
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  function run() {
    if(age===next) {
      old=position;
      position=align(Math.round(age*travel));
      blend=0;next+=hop;
    }
    let x=sample(position);
    if(blend<overlap) {
      const u=blend++/overlap;
      const y=sample(old);
      x=y+(x-y)*u*u*(3-2*u);
      old+=speed;
    }
    position+=speed;age++;
    return x;
  }
  return {start,run};
}
