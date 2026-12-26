'use strict';

// build instruments.js and docs/instruments.md: the recorded piano and hand percussion of the "acoustic" stage.
//
//   node tools/sounds/instruments.cjs /path/to/cache
//
// the sources are from the Versilian Community Sample Library, CC0 1.0.
// the cache holds the files as fetched.
// only the start of each long piano note is fetched.
// needs curl and ffmpeg.
const {spawnSync}=require('node:child_process'), {createHash}=require('node:crypto');
const fs=require('node:fs'), path=require('node:path');
const core=require('#core'), {k_weight}=require('#meter');
const {folders,source_path}=require('#paths');
const rate=44100, cache=process.argv[2];
const rev='c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e', part=1000000;
const steinway='Chordophones/Zithers/Grand Piano, Steinway B/NoSus/JHPiano_NoSus_Close_', idio='Idiophones/Struck Idiophones/';
const conga='Membranophones/Struck Membranophones/Conga/';
// whole tones from D3 to E6, struck hard, dampers free to fall.
const piano=Array.from({length:20},(_,i)=>50+2*i).map(note=>({id:'Piano'+note,note,file:steinway+['C','','D','','E','','F#','','G#','','A#'][note%12]+(Math.floor(note/12)-1)+'_vl4_rr1.wav'}));

// the first name is the stroke. the next three are the takes the groove rotates through. lead: where the loudest moment of the stroke falls / ms.
const strokes={
  LowConga:{length:.5,lead:0,files:['v3_rr1','v3_rr2','v2_rr1','v2_rr2'].map(x=>conga+'Conga_HitN_'+x+'_Sum.wav')},
  HighConga:{length:.42,lead:0,files:['v3_rr1','v3_rr2','v2_rr1','v2_rr2'].map(x=>conga+'Quinto_HitN_'+x+'_Sum.wav')},
  Shaker:{length:.15,lead:11,files:['High','Low'].flatMap(x=>[1,2].map(n=>idio+'Shaker, Small/Mid_Shaker'+x+'Faster_Up_rr'+n+'.wav'))},
  Tambourine:{length:.3,lead:4,files:['Hit_v2_rr1','Shake_rr1','Hit_v1_rr1','Shake_rr2'].map(x=>idio+'Tambourine 1/Tamb1_'+x+'_Mid.wav')},
  Clave:{length:.2,lead:0,files:[idio+'Claves/Claves1_Hit_v3_rr1_Mid.wav']}
};

function fetch(file,limit) {
  const to=path.join(cache,path.basename(file));

  if (!fs.existsSync(to)) {
    const url='https://raw.githubusercontent.com/sgossner/VCSL/'+rev+'/'+file.split('/').map(encodeURIComponent).join('/');
    const got=spawnSync('curl',['-sS','-f','-m','90',...(limit?['-r','0-'+(limit-1)]:[]),'-o',to,url],{encoding:'utf8'});

    if (got.status) {
      throw new Error(file+': '+got.stderr);
    }
  }

  return to;
}

// one microphone of the pair for the piano, since the two partly cancel on some notes, with its top lifted as a house record does it, so that chords cut through the drums.
// both microphones for the percussion.
function decode(file,one) {
  const {stdout,status,stderr}=spawnSync('ffmpeg',['-v','error','-i',file,'-af',one?'pan=mono|c0=c0,treble=g=6:f=2000,treble=g=7:f=6000':'pan=mono|c0=.5*c0+.5*c1','-ar',String(rate),'-f','f32le','-'],{maxBuffer:1<<28});

  if (status) {
    throw new Error(file+': '+stderr);
  }

  return new Float32Array(stdout.buffer.slice(stdout.byteOffset,stdout.byteOffset+(stdout.length>>2<<2)));
}

const peak=x=>x.reduce((a,v)=>Math.max(a,Math.abs(v)),0);

// the loudest stretch of a sound, K-weighted.
function loudest(x,seconds) {
  const y=k_weight(x), n=Math.min(y.length,Math.round(seconds*rate));
  let sum=0, most=0;

  for(let i=0;i<y.length;i++) {
    sum+=y[i]*y[i];

    if (i>=n) {
      sum-=y[i-n]*y[i-n];
    }

    most=Math.max(most,sum);
  }

  return Math.sqrt(most/n);
}

function cut(x,start,length,fade) {
  const n=Math.min(x.length-start,Math.round(length*rate)), out=x.slice(start,start+n), tail=Math.round(Math.min(fade*rate,n/2));
  for(let i=0;i<44;i++) out[i]*=i/44;
  for(let i=0;i<tail;i++) { const a=i/tail; out[n-1-i]*=a*a*(3-2*a); }
  return out;
}

function begin(x,lead) {
  const top=peak(x);
  let at=0;

  if (lead) {
    // the crest of a 3 ms envelope stands for the moment that is heard.
    let e=0,most=0;

    x.forEach((v,i)=>{
      e+=(Math.abs(v)-e)/(.003*rate);

      if (e>most) {
        most=e;
        at=i;
      }
    });

    return Math.max(0,at-Math.round(lead*rate/1000));
  }

  while(Math.abs(x[at])<top*.03) at++;
  return Math.max(0,at-44);
}

// the lossless coding that unpack_voice() in studio.js reads.
function pack(pcm) {
  const bytes=[];
  let held=0, have=0;

  const put=(value,n)=>{
    for(let i=n-1;i>=0;i--) {
      held=held<<1|(value>>>i&1);

      if (++have===8) {
        bytes.push(held);
        held=have=0;
      }
    }
  };

  put(pcm.length>>>16,16);
  put(pcm.length&65535,16);
  const x=i=>i<0?0:pcm[i], fold=v=>v>=0?2*v:-2*v-1;

  for(let at=0;at<pcm.length;at+=256) {
    const n=Math.min(256,pcm.length-at);
    const plans=[i=>x(i)-x(i-1),i=>x(i)-2*x(i-1)+x(i-2),i=>x(i)-3*x(i-1)+3*x(i-2)-x(i-3)].map(f=>Array.from({length:n},(_,j)=>fold(f(at+j))));
    const total=plan=>plan.reduce((a,b)=>a+b,0), order=[0,1,2].reduce((a,b)=>total(plans[b])<total(plans[a])?b:a), block=plans[order];
    const cost=k=>block.reduce((a,v)=>a+(v>>k<20?(v>>k)+1+k:40),0);
    let best=0;

    for(let k=1;k<15;k++) {
      if (cost(k)<cost(best)) {
        best=k;
      }
    }

    put(order,2);
    put(best,4);

    for(const v of block) {
      const q=v>>best;

      if (q>=20) {
        put(0,20);
        put(v,20);

      } else {
        put(0,q);
        put(1,1);

        if (best) {
          put(v&(1<<best)-1,best);
        }
      }
    }
  }

  while(have) put(0,1);
  return Buffer.from(bytes).toString('base64');
}

const clips={}, sounds={}, rows=[];

function store(id,file,x,entry) {
  const top=peak(x), pcm=Int16Array.from(x,v=>Math.round(v/top*31000));
  // gain: what a player multiplies the stored clip by.
  clips[id]={...entry,gain:+(entry.gain*top*32768/31000).toFixed(4)};
  sounds[id]=pack(pcm);
  const back=core.unpack_voice(sounds[id]);

  if (back.length!==pcm.length || back.some((v,i)=>v*32768!==pcm[i])) {
    throw new Error(id+' does not unpack');
  }

  const digest=createHash('sha256').update(fs.readFileSync(path.join(cache,path.basename(file)))).digest('hex');
  const url='https://github.com/sgossner/VCSL/blob/'+rev+'/'+file.split('/').map(encodeURIComponent).join('/');
  rows.push(`| ${id} | [${path.basename(file)}](${url}) | ${(pcm.length/rate).toFixed(2)} s | \`${digest}\` |`);
}

for(const {id,note,file} of piano) {
  const raw=decode(fetch(file,part),true), x=cut(raw,begin(raw,0),note<70?1.9:note<80?1.5:1.1,.35);
  // every note equally loud over its first 300 ms.
  store(id,file,x,{note,gain:.1/loudest(x.subarray(0,Math.round(.3*rate)),.3)});
}

const drums=core.make_drums(rate,true);

for(const [name,{length,lead,files}] of Object.entries(strokes)) files.forEach((file,i)=>{
  const raw=decode(fetch(file)), x=cut(raw,begin(raw,lead),length,length*.4), id=name+(i?'~'+i:'');
  // as loud as the synthetic stroke it stands in for.
  store(id,file,x,{gain:loudest(drums[name],.06)/loudest(x,.06)});
});

fs.writeFileSync(source_path('instruments.js'),`'use strict';
// generated by tools/sounds/instruments.cjs from the Versilian Community Sample Library, CC0 1.0.
// sources are in docs/instruments.md.
// the clips are mono, ${rate} Hz, packed like the voices, in src/clips/instrument_clips.js.
function instrument_map() {
  return ${JSON.stringify(clips).replace(/},"/g,'},\n    "').replace(/^{/,'{\n    ').replace(/}$/,'\n  }')};
}
`);

fs.writeFileSync(path.join(folders.clips,'instrument_clips.js'),`'use strict';
// generated by tools/sounds/instruments.cjs: the clips of instruments.js, packed without loss. the page fetches them when it needs them.
add_instrument_clips({
${Object.entries(sounds).map(([id,text])=>'  '+JSON.stringify(id)+':'+JSON.stringify(text)).join(',\n')}
});
`);

fs.writeFileSync(path.join(folders.docs,'instruments.md'),`# Recorded instruments

The piano, congas, shaker, tambourine and claves are recordings from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, at revision \`${rev.slice(0,7)}\`. The library is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): no credit is required, and you may publish music made with it. The other instruments are synthesised in [synth.js](../src/audio/synth.js) and [drums.js](../src/audio/drums.js).

[The packer](../tools/sounds/instruments.cjs) trims each recording, sets its level and stores it as mono 16-bit PCM, packed without loss, in [instrument_clips.js](../src/clips/instrument_clips.js). The piano keeps one microphone of each pair, because the two partly cancel on some notes, and its treble is raised so that chords cut through the drums. To rebuild, run \`node tools/sounds/instruments.cjs downloads\` with curl and ffmpeg installed. For the piano, only the first ${part/1e6} MB of each file is fetched, and the checksum covers that part.

| Clip | Source | Kept | SHA-256 |
| --- | --- | --- | --- |
${rows.join('\n')}
`);

console.log(rows.length+' clips, '+(fs.statSync(source_path('instrument_clips.js')).size/1e6).toFixed(2)+' MB');

for(const [id,c] of Object.entries(clips)) {
  if (!c.note) {
    console.log(id,c.gain);
  }
}
