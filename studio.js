'use strict';

// The tonal centre below is the relative minor. Each family tells one story.
// Keep separate performances for the call, response, pickup and breakdown.
// The order of the takes is a musical preference, independent of the file IDs.
function studioSets(s) {
  const map=studioSets.map??=recordingMap();
  const singers=studioSets.singers??=recordingSingers();
  const key=s.tonic+(['Major','Mixolydian'].includes(s.scale)?9:0);
  function set(id,title,group,root,profiles,call,answer,tag,bridge,continuation=[]) {
    const clips=ids=>ids.map(i=>group+'-'+i);
    const ids=clips([...new Set([...call,...answer,...tag,...bridge,...continuation])]);
    // Spoken lines have no key (root null).
    const shift=root===null?0:(key-root+18)%12-6;
    const distance=(root===null?1.65:Math.abs(shift))+(profiles.includes(s.profile)?0:1.15);
    return {id,title,shift,ids,distance,group,profiles,singer:singers[group],spoken:root===null,lines:ids.map(k=>map[k].words),
      call:clips(call),answer:clips(answer),tag:clips(tag),bridge:clips(bridge),continuation:clips(continuation)};
  }
  const sets=[
    set('mind','Lose Your Mind','f_124',5,['Piano','Deep','Tech'],[39],[30,31],[17,9],[9,31]),
    set('alive','Next to You','f_124',5,['Deep','Coast'],[15],[8],[8],[35,40]),
    set('love','Hold On to My Love','fs_122',6,['Piano','Deep','Garage'],[25],[56,57],[24],[50]),
    set('feel','Do You Feel It','fs_122',6,['Tech','Garage','Acid'],[6,7],[31,32,30],[33],[32,7]),
    set('higher','Take Me Higher','ab_124',8,['Garage','Piano','Acid'],[54],[2,3],[2],[14]),
    set('rhythm','Feel the Rhythm','ab_124',8,['Afro','Tech','Garage','Acid'],[5],[33,30],[12],[30]),
    set('free','Set Me Free','e_125',4,['Deep','Afro','Piano'],[4],[0,1],[0],[31,1]),
    set('body','Move That Body','e_125',4,['Tech','Acid'],[16],[0,1],[2],[4]),
    set('baila','Baila','c_126',null,['Afro','Tech'],[25],[2],[12],[3]),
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
  ];
  const first=sets.length;
  sets.push(
    // Mandy Jones again: other songs from the same sessions.
    set('bewith','If You Wanna Be With Me','f_124',5,['Garage','Deep','Piano'],[16],[18],[10],[40]),
    set('dance','Dance for Me','fs_122',6,['Tech','Acid','Garage','Afro'],[5],[16,17],[15,12],[9]),
    set('wanna','I Wanna Feel','fs_122',6,['Tech','Garage','Piano','Acid'],[37],[66],[33],[67,68]),
    set('know','You Don’t Know What I Know','fs_122',6,['Garage','Deep','Tech'],[82],[83,45],[69],[67,68]),
    set('world','International Love','fs_122',6,['Piano','Afro','Deep'],[47],[46],[10,11],[38,39]),
    set('giveitup','Give It Up to Me','ab_124',8,['Garage','Tech','Acid','Piano'],[19,18],[52],[53],[55]),
    set('walk','Walk My Way','ab_124',8,['Tech','Garage','Acid'],[62],[67,68],[69,66],[29,55]),
    set('understand','Understand Me','ab_124',8,['Deep','Garage'],[6],[60],[71],[26]),
    set('ride','Ride With Me','e_125',4,['Tech','Garage','Acid'],[23],[6],[14],[12]),
    set('wouldyou','Would You Like to Dance','c_126',null,['Afro','Tech','Coast','Acid'],[30],[4],[0,27],[25]),
    set('away','Don’t Walk Away','e_128',1,['Piano','Deep','Garage'],[4],[5,3],[24,26],[36,38]),
    set('catch','Catch Me Now','e_128',1,['Tech','Piano','Garage','Acid'],[43,44],[19],[24],[13,14]),
    set('going','You Got Me Going Crazy','e_128',1,['Piano','Garage','Deep'],[45],[11,12],[18],[21]),
    set('top','Top of the World','e_128',1,['Piano','Coast','Afro'],[37],[34],[14],[7,8,2]),
    set('makeup','Make Up Your Mind','e_128',1,['Garage','Piano','Tech'],[50],[22,23],[17],[38,36]),
    set('nobodyelse','Nobody Like You','e_128',1,['Deep','Coast','Piano'],[25],[40],[26],[6,9]),
    set('shore','Lay Me Down','ebj',0,['Coast','Deep','Afro'],[0,4],[1],[5,6],[2]),
    set('memory','In Your Memory','ebm',3,['Deep','Coast','Afro'],[3],[4],[7,5],[0,1,2]),
    set('old','Free From the Old','em',4,['Afro','Deep','Coast'],[0,3],[6],[7],[1,2,4,5]),
    set('youllknow','What Makes You Feel Alive','am',9,['Deep','Coast','Piano'],[6],[7],[0],[5]),
    // Other singers. Their names and licences are in recordingSingers().
    set('onmyway','On My Way','om_125',null,['Tech','Piano','Garage','Acid','Deep'],[0,1],[2],[2],[3,5,7,9,11,13,15],[4,6,8,10,12,14,16]),
    set('house','Everybody’s House','eh_128',null,['Deep','Tech','Afro','Garage','Acid'],[0],[1],[4,7],[5,6,2,3,8,9]),
    set('watch','Don’t Watch the DJ','dw_128',null,['Tech','Acid','Garage'],[0,1],[2],[4,9],[3,5,6,7,8,10]),
    set('believe','I Believe','ib_125',9,['Piano','Deep','Coast','Afro','Garage'],[0,2],[1,3],[13],[4,5,6,10,11]),
    set('future','The Future Is Changing','ib_125',9,['Afro','Deep','Piano','Tech'],[7],[12],[13],[8,9]),
    set('hang','Hang Low','hl_125',4,['Coast','Deep','Afro'],[0,2],[3,4],[1],[5,6,7,8]),
    set('uphere','Only Up From Here','mm_121',1,['Piano','Coast','Garage','Afro'],[0,1,2],[7],[3],[8]),
    set('multiply','The Music Is Multiplying','mm_121',1,['Tech','Piano','Deep','Acid'],[4],[5,6],[3],[7,8]),
    set('conmigo','Baila Conmigo','sd_124',null,['Afro','Tech','Coast','Garage'],[0],[1,3],[2,20],[21,11]),
    set('fuego','En Fuego','sd_124',null,['Afro','Tech','Acid'],[4],[7,6],[5,8],[0,2]),
    set('cielo','Estrellas en el Cielo','sd_124',null,['Coast','Afro','Deep'],[9],[10,13],[19],[12,11]),
    set('corazon','En Mi Corazón','sd_124',null,['Coast','Afro','Deep'],[14],[15,16],[18],[17,12]),
    set('areyou','Are You Ready for This','sh_126',null,['Tech','Acid'],[0,1],[2,3],[4,14],[5,12]),
    set('justhow','Just How I Like It','sh_126',null,['Tech','Acid','Garage'],[6,7],[8,9],[10,11],[13,5]));
  sets.forEach((own,i)=>{ own.later=i>=first; });
  // Halves of a sentence: after the first, the second.
  const chain=(group,...ids)=>ids.slice(1).map((id,i)=>[group+'-'+ids[i],group+'-'+id]);
  const then=Object.fromEntries([...[3,5,7,9,11,13,15].flatMap(i=>chain('om_125',i,i+1)),
    ...chain('ib_125',0,1),...chain('ib_125',2,3),...chain('ib_125',4,5,6),...chain('ib_125',8,9),...chain('ib_125',10,11),
    ...chain('hl_125',6,7),...chain('mm_121',4,5),...chain('eh_128',2,3),...chain('eh_128',4,8),...chain('eh_128',5,6),
    ...chain('dw_128',3,4,5,6,7),...chain('dw_128',8,9,10),...chain('em',1,2),...chain('em',4,5),...chain('ebm',0,1,2),...chain('am',5,6,7)]);
  // A part sung by several people at once gets no doubles or harmonies, and a
  // spoken one has no tune to harmonize.
  const choir=group=>group==='mm_121';
  // What the same singer recorded in the same key for the group's other
  // songs. The verses draw on it. Titles that name their song stay out.
  for(const own of sets) {
    const {group}=own, taken=new Set(own.call.map(id=>map[id].words));
    // The other songs this singer has in the key, for a second hook.
    const kin=sets.filter(other=>other!==own && other.group===group && other.spoken===own.spoken);
    own.verse=[...new Set([...own.bridge,...own.continuation,...own.answer,...own.tag,
      ...kin.flatMap(other=>[...other.bridge,...other.answer,...other.tag])])].filter(id=>!taken.has(map[id].words));
    own.then=then; own.choir=choir(group); own.harmonize=!own.choir && !(own.spoken && own.later);
    own.partners=kin.filter(other=>other.profiles.some(name=>own.profiles.includes(name))).map(other=>other.id);
    own.family=[...new Set([...own.ids,...own.verse,...kin.flatMap(other=>other.call)])];
  }
  return sets.sort((a,b)=>a.distance-b.distance);
}
// The whole engine sings from every set. The older ones keep the first 29.
function wholeBank(s) { return ['vocalkey','vocals','form'].every(name=>s.stages?.[name]!==false); }
// Which hook a seed means. In the whole engine the song takes the singer's key
// (vocalKey below), so every set made for the style is open to it. A key chosen
// by hand stays: then the set has to lie within two semitones of it.
function studioChoices(s) {
  const own=studioSets(s).filter(set=>set.profiles.includes(s.profile));
  const fixed=s.tonic!==presets[s.base]?.tonic || s.scale!==presets[s.base]?.scale;
  return (fixed?own.filter(set=>Math.abs(set.shift)<=2):own).sort((a,b)=>a.id<b.id?-1:1);
}
function studioPick(seed,count) { return (Math.imul(seed^0x4123ab,0x9e3779b1)>>>6)%count; }
// A seed for a new song, made from the one given, whose hook has not been sung
// lately. heard lists the hooks sung so far, the latest first. A hook not heard
// yet comes before any other, then the one heard longest ago. Between equals,
// another group of songs is better than the same one, whose verses are shared,
// and so is another singer.
function freshSeed(s,heard,seed) {
  const open=studioChoices(s);
  if(s.vocal!=='Studio' || s.sessionId || open.length<2) return seed;
  const before=heard.slice(0,5).map(id=>studioSets(s).find(set=>set.id===id)).filter(Boolean);
  const draw=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  let best=0, low=Infinity;
  open.forEach((set,i)=>{
    const age=heard.indexOf(set.id), near=before.findIndex(other=>other.group===set.group);
    const cost=(age<0?0:200-age)+(near<0?0:(5-near)*3)+(before[0]?.singer.name===set.singer.name?2:0)+4*draw();
    if(cost<low) { low=cost; best=i; }
  });
  while(studioPick(seed,open.length)!==best) draw();
  return seed;
}
function studioSet(s) {
  let sets=studioSets(s);
  if(s.sessionId) {
    const saved=sets.find(item=>item.id===s.sessionId);
    if(saved) return saved;
  }
  if(wholeBank(s)) {
    const open=studioChoices(s);
    if(open.length) return open[studioPick(s.seed,open.length)];
  }
  sets=sets.filter(item=>!item.later);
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
  return near[studioPick(s.seed,near.length)]||sets[0];
}

// The "vocalkey" stage: the song takes the key of its vocal, so the recording
// plays at the pitch it was sung at. The session is fixed with it, because a
// different key would choose a different one.
function vocalKey(s) {
  if(s.stages?.vocalkey===false || s.vocal!=='Studio') return s;
  const set=studioSet(s);
  return set.shift || s.sessionId!==set.id ? {...s,tonic:((s.tonic-set.shift)%12+12)%12,sessionId:set.id} : s;
}

// The clips are packed without loss by tools/recordings.py: in blocks of 256
// samples, what a first, second or third order prediction misses, Rice coded.
function unpackVoice(text) {
  const raw=atob(text), size=raw.length;
  let at=0, held=0, have=0;
  function bits(n) {
    while(have<n) { held=(held<<8 | (at<size?raw.charCodeAt(at++):0))&0x3fffffff; have+=8; }
    have-=n;
    return held>>>have & (1<<n)-1;
  }
  const length=bits(16)*65536+bits(16), left=new Float32Array(length);
  let a=0, b=0, c=0;
  for(let i=0;i<length;) {
    const order=bits(2), k=bits(4);
    for(const end=Math.min(length,i+256);i<end;i++) {
      let zeros=0;
      while(zeros<20 && !bits(1)) zeros++;
      const v=zeros<20?zeros<<k|(k?bits(k):0):bits(10)<<10|bits(10);
      const x=(v&1?-(v+1)/2:v/2)+(order===0?a:order===1?2*a-b:3*(a-b)+c);
      c=b;b=a;a=x;
      left[i]=x/32768;
    }
  }
  return left;
}

// Decoding and allocation stay off the audio thread. No network request is
// necessary, even in the standalone file. A bounce needs just the chosen set.
function studioBank(s) {
  if(s && s.vocal!=='Studio') return {};
  const cache=studioBank.cache??={};
  const pcm=recordingPCM(), result={};
  for(const id of s?studioSet(s).family:Object.keys(pcm)) {
    if(!cache[id]) {
      cache[id]={left:unpackVoice(pcm[id])};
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
