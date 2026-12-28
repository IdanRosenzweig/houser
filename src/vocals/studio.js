'use strict';

// the tonal centre below is the relative minor.
// each family tells one story.
// keep separate performances for the call, response, pickup and breakdown.
// the order of the takes is a musical preference, independent of the file IDs.
function studio_sets(s) {
  const map=studio_sets.map??=recording_map();
  const singers=studio_sets.singers??=recording_singers();
  const key=s.tonic+(['Major','Mixolydian'].includes(s.scale)?9:0);
  // the score asks on every bar. the list depends on the key and the style only, so each is made once. a caller gets its own list to sort.
  const kept=studio_sets.kept??=new Map(), name=key+':'+s.profile;

  if (kept.has(name)) {
    return kept.get(name).slice();
  }

  function set(id,title,group,root,profiles,call,answer,tag,bridge) {
    const clips=ids=>ids.map(i=>group+'-'+i);
    const ids=clips([...new Set([...call,...answer,...tag,...bridge])]);
    // spoken lines have no key (root null).
    const shift=root===null?0:(key-root+18)%12-6;
    const distance=(root===null?1.65:Math.abs(shift))+(suits_family({profiles},s.profile)?0:1.15);

    return {
      id,
      title,
      shift,
      ids,
      distance,
      group,
      profiles,
      singer:singers[group],
      spoken:root===null,
      lines:ids.map(k=>map[k].words),
      call:clips(call),
      answer:clips(answer),
      tag:clips(tag),
      bridge:clips(bridge)
    };
  }

  const sets=[
    set('mind','Lose Your Mind','f_124',5,['Piano','Deep','Tech'],[39],[30,31],[17,9],[9,31]),
    set('alive','Next to You','f_124',5,['Deep','Coast'],[15],[8],[8],[35,40]),
    set('love','Hold On to My Love','fs_122',6,['Piano','Deep','Garage'],[25],[56,57],[24],[57]),
    set('feel','Do You Feel It','fs_122',6,['Tech','Garage','Acid'],[6,7],[31,32,30],[33],[32,7]),
    set('higher','Take Me Higher','ab_124',8,['Garage','Piano','Acid'],[54],[2,3],[2],[14]),
    set('rhythm','Feel the Rhythm','ab_124',8,['Afro','Tech','Garage','Acid'],[5],[33,30],[12],[30]),
    set('free','Set Me Free','e_125',4,['Deep','Afro','Piano'],[4],[0,1],[0],[31,1]),
    set('body','Move That Body','e_125',4,['Tech','Acid'],[16],[0,1],[2],[4]),
    set('baila','Baila','c_126',null,['Afro','Tech'],[25],[2],[12],[3]),
    set('drive','Into the Night','dm',2,['Afro','Coast','Deep'],[0],[2],[5],[2]),
    set('together','You and I','e_128',1,['Coast','Afro'],[46],[39],[40],[42]),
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
    set('magic',"It's Magic",'e_128',1,['Coast','Deep','Piano','Afro'],[15],[39],[40],[14])
  ];

  const first=sets.length;

  sets.push(
    // Mandy Jones again: other songs from the same sessions.
    set('bewith','If You Wanna Be With Me','f_124',5,['Garage','Deep','Piano'],[16],[18],[10],[40]),set('dance','Dance for Me','fs_122',6,['Tech','Acid','Garage','Afro'],[5],[16,17],[15,12],[9]),set('wanna','I Wanna Feel','fs_122',6,['Tech','Garage','Piano','Acid'],[37],[66],[33],[67,68]),set('know','You Don’t Know What I Know','fs_122',6,['Garage','Deep','Tech'],[82],[83,45],[69],[67,68]),set('world','International Love','fs_122',6,['Piano','Afro','Deep'],[47],[46],[10,11],[38,39]),set('giveitup','Give It Up to Me','ab_124',8,['Garage','Tech','Acid','Piano'],[19,18],[52],[53],[55]),set('walk','Walk My Way','ab_124',8,['Tech','Garage','Acid'],[62],[67,68],[69,66],[29,55]),set('understand','Understand Me','ab_124',8,['Deep','Garage'],[6],[60],[71],[26]),set('ride','Ride With Me','e_125',4,['Tech','Garage','Acid'],[23],[6],[14],[12]),set('wouldyou','Would You Like to Dance','c_126',null,['Afro','Tech','Coast','Acid'],[30],[4],[0,27],[25]),set('away','Don’t Walk Away','e_128',1,['Piano','Deep','Garage'],[4],[5,3],[26],[36,38]),set('catch','Catch Me Now','e_128',1,['Tech','Piano','Garage','Acid'],[43,44],[19],[27],[13,14]),set('going','You Got Me Going Crazy','e_128',1,['Piano','Garage','Deep'],[45],[11,12],[18],[12]),set('top','Top of the World','e_128',1,['Piano','Coast','Afro'],[37],[34],[14],[7,2]),set('makeup','Make Up Your Mind','e_128',1,['Garage','Piano','Tech'],[22],[17],[26],[38]),set('nobodyelse','Nobody Like You','e_128',1,['Deep','Coast','Piano'],[25],[40],[26],[1]),
    // more of her: hooks that stood unused, with the shouts and short replies recorded beside them.
    set('lose','Lose Yourself','e_128',1,['Tech','Acid','Garage','Piano'],[19],[30],[27],[18]),set('putit','Put It On Me','ab_124',8,['Tech','Acid','Garage'],[45],[48,31],[8,42],[34]),set('drink','Drink It Up','e_125',4,['Tech','Acid','Garage','Piano'],[5],[3],[8],[17,14]),set('comeon','Come On, Come On','fs_122',6,['Acid','Tech','Garage','Afro'],[4],[14,13],[2,73],[49,53]),set('heybaby','Hey Baby','f_124',5,['Garage','Deep','Piano'],[11],[1,36],[22],[20,21]));

  const hers=sets.length;

  sets.push(
    // the other singers. Corey Andrew belts house, Rafa is light and close, Mike Vasas is dry and short, Fredy V sings soul and ESARA is wide and open.
    set('holiday','We Need a Holiday','corey',10,['Garage','Piano','Coast'],[0],[3],[9],[4,1]),set('leave','Leave Today','corey',10,['Garage','Tech','Afro'],[2],[7],[9],[3,4]),set('deserve','We Deserve a Holiday','corey',10,['Piano','Afro','Coast'],[16],[7],[8],[10,11]),set('shakeup','Shake It Up Tonight','corey',10,['Tech','Acid','Garage','Piano'],[15],[10],[8],[11,3]),set('runfree','Run Free','rafa',1,['Afro','Tech','Acid','Coast'],[3],[1],[6],[5]),set('nature','Like Nature','rafa',1,['Afro','Deep','Coast'],[1],[4],[6],[9,7]),set('beme','I Can Be Me','rafa',1,['Deep','Coast','Garage'],[4,11],[5,12],[13],[9,8]),set('allnight','You and Me All Night','rafa',1,['Afro','Tech','Deep'],[9],[10],[7],[2]),set('livingroom','Living Room Floor','vasas',4,['Piano','Garage','Tech'],[2,3],[0],[11],[9,10]),set('sweet','Sweet on You','vasas',4,['Piano','Garage','Deep'],[1,0],[5],[6],[9,4]),set('somemore','Dance Some More','vasas',4,['Tech','Acid','Garage'],[10],[11],[8],[2,7]),set('saves','Your Love Saves Me','fredy',4,['Deep','Piano','Garage'],[3,1],[10,11],[5],[6,0]),set('wherever','Wherever I Go','fredy',4,['Deep','Coast','Garage'],[10],[11],[6],[5,8,2]),set('leanon','Lean on You','fredy',4,['Deep','Garage'],[8],[6],[5],[9]),set('getaway','Take My Hand','esara',9,['Coast','Deep'],[7],[6,10],[13],[11]),set('infinity','Stretching to Infinity','esara',9,['Coast','Afro','Deep'],[6,10],[11],[13],[7]),
    // Tom McKenzie, four songs: a bright one, a hard one, a late one and a slow one.
    set('smiling','When You’re Smiling','light',11,['Piano','Garage'],[11],[10],[11],[2]),set('soalive','So Alive and Excited','light',11,['Piano','Garage','Afro'],[2],[10],[7],[9]),set('heretostay','Here to Stay','light',11,['Piano','Afro'],[7],[10],[2],[9]),set('nomercy','Show No Mercy','mag',4,['Tech','Acid'],[6],[8],[7],[8]),set('newchapter','Start a New Chapter','mag',4,['Tech','Acid','Piano'],[8],[6],[7],[6]),set('evening','An Evening to Myself','eve',7,['Deep','Coast'],[1,3],[2],[7],[8,5]),set('someone','With Someone Else','eve',7,['Deep','Garage'],[8,2],[5],[7],[3,1]),set('inneed','When I Was in Need','seas',10,['Coast','Deep'],[8,10],[9],[11],[12]),
    // the DoneFors, with a warm, patient lead, and their singer Janine Stoll.
    set('leadme','Would You Lead Me','lead',7,['Deep','Coast','Afro'],[9],[10],[5],[6,8]),set('stone','Set in Stone','lead',7,['Deep','Afro','Coast'],[4,5],[6,8],[7],[10]),set('waiting','I’ve Been Waiting','lead',7,['Afro','Deep'],[8,6],[10,9],[7],[4]),set('covered','Under a Covered Sky','stoll',9,['Coast','Deep'],[1],[0,2],[4],[3,5]),set('birds','Birds in Flight','stoll',9,['Coast','Deep','Afro'],[0,2],[3,5],[4],[1]),set('falldown','Fall Down, Roll Down','stoll',9,['Coast','Afro'],[7],[8],[4],[3,5]),
    // GLM Nation: the sung chorus of a South African house record.
    set('wedwa','Wena Wedwa','wena',9,['Afro','Tech','Coast'],[0],[6],[2],[7]),set('wedwatwo','Wena Wedwa, Second Half','wena',9,['Afro','Deep'],[4],[7],[2],[6]));

  sets.forEach((own,i)=>{ own.later=i>=first; own.guest=i>=hers; });

  // what the same singer recorded in the same key for the group's other songs. the verses draw on it. titles that name their song stay out.
  for(const own of sets) {
    const {group}=own, taken=new Set(own.call.map(id=>map[id].words));
    // the other songs this singer has in the key, for a second hook.
    const kin=sets.filter(other=>other!==own && other.group===group && other.spoken===own.spoken);
    own.verse=[...new Set([...own.bridge,...own.answer,...own.tag,...kin.flatMap(other=>[...other.bridge,...other.answer,...other.tag])])].filter(id=>!taken.has(map[id].words));
    // a spoken part has no tune to harmonize.
    own.harmonize=!(own.spoken && own.later);
    own.partners=kin.filter(other=>other.profiles.some(name=>own.profiles.includes(name))).map(other=>other.id);
    own.family=[...new Set([...own.ids,...own.verse,...kin.flatMap(other=>other.ids)])];
  }

  kept.set(name,sets.sort((a,b)=>a.distance-b.distance));
  return sets.slice();
}

// the whole engine sings from every set. the older ones keep the first of them.
function whole_bank(s) { return ['vocalkey','vocals','form'].every(name=>s.stages?.[name]!==false); }

// the vocal sets name the families of the first styles. a newer family sings what was recorded for its nearest relatives.
function family_kin(profile) {
  return {Disco:['Piano','Garage'],Latin:['Afro','Garage'],Melodic:['Deep','Coast'],Bass:['Tech','Acid']}[profile]||[profile];
}

function suits_family(set,profile) { return family_kin(profile).some(name=>set.profiles.includes(name)); }

// which voices suit which style, from 1 (now and then) to 3 (at home).
// someone who is not in a style's row does not sing in it by themselves.
// the numbers weigh the pace of a singer's words, how long they hold a note, how bright they are and how far their song has to be stretched to the style's tempo.
// "hers" is Mandy Jones, who has more songs than all the others together.
function casting() {
  return {
    'Deep House': {hers:4,fredy:3,eve:2,rafa:2,lead:2,stoll:2,esara:1},
    'Piano House': {hers:6,light:3,corey:3,vasas:1,fredy:1},
    'Afro House': {hers:3,wena:3,rafa:3,lead:2,corey:1,esara:1},
    Garage: {hers:6,corey:3,vasas:3,fredy:2,light:1,eve:1},
    'Acid House': {hers:4,mag:2,rafa:1,vasas:1},
    'Tech House': {hers:4,mag:2,vasas:2,corey:2,rafa:1,wena:1},
    'Tropical House': {hers:4,esara:2,corey:2,rafa:2,seas:1,stoll:2,wena:1},
    'Pop House': {hers:6,corey:3,light:3,vasas:2,mag:1},
    'Disco House': {hers:5,light:3,corey:3,vasas:2,fredy:2},
    'Latin House': {hers:4,rafa:3,corey:2,lead:2,wena:1},
    'Melodic House': {hers:2,stoll:3,eve:2,esara:2,rafa:2,lead:2,seas:1},
    'Bass House': {hers:4,mag:3,corey:2,vasas:2,wena:1}
  };
}

// how well a set suits the style, 0 to 3.
function cast_fit(s,set) {
  const row=casting()[s.base];
  return !row?2:set.guest?row[set.group]||0:Math.min(3,Math.ceil(row.hers/2));
}

// which hook a seed means.
// in the whole engine the song takes the singer's key (vocal_key below), so every set made for the style is open to it.
// a key chosen by hand stays: then the set has to lie within two semitones of it.
// Mandy Jones sings alone before the "singers" stage.
// a singer chosen in the Vocals box is the only one, with everything they sing where they have nothing for the style.
function studio_choices(s) {
  const {singer}=voice_controls(s);
  let own=studio_sets(s).filter(set=>s.stages?.singers!==false || !set.guest);
  const chosen=own.some(set=>set.singer.name===singer);

  if (chosen) {
    own=own.filter(set=>set.singer.name===singer);
  }

  if (!chosen || own.some(set=>cast_fit(s,set))) {
    own=own.filter(set=>cast_fit(s,set));
  }

  if (own.some(set=>suits_family(set,s.profile))) {
    own=own.filter(set=>suits_family(set,s.profile));
  }

  const fixed=s.tonic!==presets[s.base]?.tonic || s.scale!==presets[s.base]?.scale;
  return (fixed?own.filter(set=>Math.abs(set.shift)<=2):own).sort((a,b)=>a.id<b.id?-1:1);
}

function studio_pick(seed,count) { return (Math.imul(seed^0x4123ab,0x9e3779b1)>>>6)%count; }

// the one of these sets that the seed means.
// with the other singers in the house each voice is drawn as often as it suits the style, however many hooks it has: its hooks share its tickets.
function studio_draw(s,open,seed) {
  const row=casting()[s.base];

  if (!row || !open.some(set=>set.guest)) {
    return open[studio_pick(seed,open.length)];
  }

  const voice=set=>set.guest?set.group:'hers', hooks={};
  for(const set of open) hooks[voice(set)]=(hooks[voice(set)]||0)+1;
  const tickets=open.map(set=>Math.max(1,Math.round(120*(row[voice(set)]||1)/hooks[voice(set)])));
  let left=studio_pick(seed,tickets.reduce((a,b)=>a+b));
  return open[tickets.findIndex(n=>(left-=n)<0)];
}

// how far apart two songs are in key: steps round the circle of fifths between the scales they use. 0 shares every note, 1 all but one, 6 is the far side.
function key_steps(a,b) {
  const home=x=>x.tonic+({Major:0,Mixolydian:5,Dorian:10,Minor:3,Phrygian:8}[x.scale]||0);
  const steps=(((home(a)-home(b))*7)%12+12)%12;
  return Math.min(steps,12-steps);
}

// a seed for a new song, made from the one given, whose hook has not been sung lately. heard lists the hooks sung so far, the latest first.
// a hook not heard yet comes before any other, then the one heard longest ago.
// between equals, another group of songs is better than the same one, whose verses are shared, and another singer than the one just heard, and a voice at home in the style than one that only passes through it. from: the track this one is mixed into (the "blend" stage).
// a hook whose key is a neighbour of that track's then comes before one that is further away.
// ready: the voices that have arrived, as voice_ready below takes them. while the others are on their way the hook is one of these, if the style has any.
function fresh_seed(s,heard,seed,from,ready) {
  const open=studio_choices(s), some=!!ready && open.some(set=>ready.includes(set.group));

  if (s.vocal!=='Studio' || s.session_id || open.length<2) {
    return seed;
  }

  const before=heard.slice(0,5).map(id=>studio_sets(s).find(set=>set.id===id)).filter(Boolean);
  const draw=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  const blend=from && s.stages?.blend!==false && whole_bank(s);
  const apart=set=>blend?[0,0,8,30,40,50,60][key_steps(from,{tonic:s.tonic-set.shift,scale:s.scale})]:0;
  let best=0, low=Infinity;

  open.forEach((set,i)=>{
    if (some && !ready.includes(set.group)) {
      return;
    }

    const age=heard.indexOf(set.id), near=before.findIndex(other=>other.group===set.group);
    const sung=s.stages?.singers===false?-1:before.slice(0,2).findIndex(other=>other.singer.name===set.singer.name);
    const cost=(age<0?0:200-age)+(near<0?0:(5-near)*3)+(sung<0?0:26-13*sung)+(set.guest?4*(3-cast_fit(s,set)):0)+4*draw()+apart(set);

    if (cost<low) {
      low=cost;
      best=i;
    }
  });

  while(studio_draw(s,open,seed)!==open[best]) draw();
  return seed;
}

// the voices are fetched while the music plays, a group of clips at a time, and a song sings from one group.
// ready lists the groups that have arrived. without a list they are all here.
function voice_ready(s,ready) { return !ready || s.vocal!=='Studio' || ready.includes(studio_set(s).group); }

// the same song with a voice that is here, when its own has not arrived: a hook that suits the style if there is one, and not one of those just heard.
// with no voice at all the song is left as it is.
function ready_voice(s,ready,heard=[]) {
  if (voice_ready(s,ready)) {
    return s;
  }

  const here=set=>ready.includes(set.group), free={...s,session_id:''};
  let open=studio_choices(free).filter(here);

  if (!open.length) {
    open=studio_sets(free).filter(here);
    const fit=Math.max(...open.map(set=>cast_fit(s,set)));
    open=open.filter(set=>cast_fit(s,set)===fit);
  }

  if (!open.length) {
    return s;
  }

  const age=set=>heard.includes(set.id)?heard.indexOf(set.id):Infinity, oldest=Math.max(...open.map(age));
  open=open.filter(set=>age(set)===oldest);
  return {...s,session_id:open[studio_pick(s.seed,open.length)].id};
}

function studio_set(s) {
  let sets=studio_sets(s);

  if (s.session_id) {
    const saved=sets.find(item=>item.id===s.session_id);

    if (saved) {
      return saved;
    }
  }

  if (whole_bank(s)) {
    const open=studio_choices(s);

    if (open.length) {
      return studio_draw(s,open,s.seed);
    }
  }

  sets=sets.filter(item=>!item.later);
  // small shifts keep the natural register of the performance. a spoken family is useful in distant keys, with no pitch correction required.
  const near=sets.filter(item=>item.distance<=Math.max(2,sets[0].distance+1.2) && Math.abs(item.shift)<=2);

  if (near.length===1) {
    // a quiet spoken performance works better on the slow beach preset than a belted chorus from a nearby key.
    const alternate=sets.find(item=>item!==near[0] && Math.abs(item.shift)<=2 && (s.energy>=40 || item.id==='baila' || item.id==='tonight'));

    if (alternate) {
      near.push(alternate);
    }
  }

  return near[studio_pick(s.seed,near.length)]||sets[0];
}

// the "vocalkey" stage: the song takes the key of its vocal, so the recording plays at the pitch it was sung at.
// the session is fixed with it, because a different key would choose a different one.
function vocal_key(s) {
  if (s.stages?.vocalkey===false || s.vocal!=='Studio') {
    return s;
  }

  const set=studio_set(s);
  return set.shift || s.session_id!==set.id ? {...s,tonic:((s.tonic-set.shift)%12+12)%12,session_id:set.id} : s;
}

// the clips are packed without loss by tools/sounds/recordings.py: in blocks of 256 samples, what a first, second or third order prediction misses, Rice coded.
function unpack_voice(text) {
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
      c=b;
      b=a;
      a=x;
      left[i]=x/32768;
    }
  }

  return left;
}

// the packed audio of the singers, as far as it is here. each file in src/clips adds its own.
function clip_pcm() { return clip_pcm.all??={}; }

function add_clips(clips) { Object.assign(clip_pcm(),clips); }

// the file a clip is in: "corey-1" is in corey.js.
function clip_group(id) { return id.slice(0,id.lastIndexOf('-')); }

// decoding and allocation stay off the audio thread. a bounce needs just the chosen set.
function studio_bank(s) {
  if (s && s.vocal!=='Studio') {
    return {};
  }

  const cache=studio_bank.cache??={};
  const pcm=clip_pcm(), result={};

  for(const id of s?studio_set(s).family:Object.keys(pcm)) {
    if (!cache[id]) {
      cache[id]={left:unpack_voice(pcm[id])};
    }

    result[id]=cache[id];
  }

  return result;
}

// waveform-similarity overlap-add on the dry mono voice.
// play each grain at musical pitch, but advance the grain centres on the independent song clock.
// search the source waveform for a matching phase to avoid flanging a held vowel.
// with no transformation this reads the original samples directly.
function studio_player(rate) {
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
    // use a downsampled, normalized correlation followed by a sample-accurate refinement. a small distance cost keeps unvoiced consonants in time.
    const span=Math.round(overlap*speed), origin=Math.round(position);
    const count=data.length-span-3;

    if (origin>=count || target>=count) {
      return target;
    }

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

        if (quality>score) {
          score=quality;
          best=x;
        }
      }
    }

    scan(target-320,target+320,8);
    scan(best-7,best+7,1);
    return best+position-origin;
  }

  function sample(pos) {
    const i=Math.floor(pos);

    if (i<0 || i>=data.length-1) {
      return 0;
    }

    const t=pos-i, a=data[i-1]||0, b=data[i], c=data[i+1], d=data[i+2]||0;
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }

  function run() {
    if (age===next) {
      old=position;
      position=align(Math.round(age*travel));
      blend=0;
      next+=hop;
    }

    let x=sample(position);

    if (blend<overlap) {
      const u=blend++/overlap;
      const y=sample(old);
      x=y+(x-y)*u*u*(3-2*u);
      old+=speed;
    }

    position+=speed;
    age++;
    return x;
  }

  return {start,run};
}
