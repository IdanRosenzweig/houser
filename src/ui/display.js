'use strict';

function icon(name) {
  const paths = {
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0V5M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8',
    shuffle:'M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 2-3 4-3h3m-3-3 3 3-3 3',
    score:'M3 5h7v3H3z M14 5h7v3h-7z M7 11h8v3H7z M3 17h4v3H3z M12 17h8v3h-8z',
    follow:'M12 2v3m0 14v3M2 12h3m14 0h3M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    moon:'M21 13.2A9 9 0 1 1 10.8 3 7.6 7.6 0 0 0 21 13.2Z',
    sun:'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.7 1.7M18.3 18.3 20 20M4 20l1.7-1.7M18.3 5.7 20 4',
    left:'M15 5l-7 7 7 7',
    right:'M9 5l7 7-7 7',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
    jam:'M8 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM7.5 8.5q4.5-3.5 9 0m0 7q-4.5 3.5-9 0',
    settings:'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 1 1 4.5 0M17.5 17a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 1 1 4.5 0',
    tempo:'M12 3l7 18H5z M12 15l8-9M7 16h10',
    note:'M9 17V5l11-2v12M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
    spectrum:'M3 16V9m4 10V5m5 16V3m5 15V6m4 10V9',
    landscape:'M2 19l7-11 6 11H2m11-4 4-5 5 9h-7M18 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    speaker:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
    repeat:'M15 2l4 4-4 4M19 6H7a4 4 0 0 0-4 4v2m6 10-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-2',
    back:'M19 5v14L9 12z M5 5v14',
    next:'M5 5v14l10-7z M19 5v14',
    like:'M7 11v9H3v-9zm0 0 4-8q3 0 3 3v4h5q2 0 2 2l-2 6q-.5 2-2 2H7',
    dislike:'M7 13V4H3v9zm0 0 4 8q3 0 3-3v-4h5q2 0 2-2l-2-6q-.5-2-2-2H7',
    skip:'M2 5v14l9-7z M11 5v14l9-7z M22 5v14',
    play:'M7 4.6q0-1.6 1.5-.7L20 11q1.5 1 0 2L8.5 20q-1.5.9-1.5-.7Z',
    stop:'M5 6.5Q5 5 6.5 5h11Q19 5 19 6.5v11q0 1.5-1.5 1.5h-11Q5 19 5 17.5z',
    fill:'M4 19v-4m5 4v-7m6 7V8m5 11V4',
    break:'M2 6h3l5 12h4l5-12h3',
    pencil:'M4 16L16 4l4 4L8 20l-5 1zM13 7l4 4',
    reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
    close:'M5 5l14 14M19 5 5 19',
    Deep:'M2 7q4-4 10 0t10 0M2 12q4-4 10 0t10 0M2 17q4-4 10 0t10 0',
    Piano:'M3 4h18v16H3zM8 4v9m8-9v9m-4-1v8M8 4v7m8-7v7',
    Afro:'M2 12l5-7 5 7-5 7zM12 12l5-7 5 7-5 7z',
    Garage:'M3 19V7h5v12m3-9h4v9m3-15h3v15',
    Acid:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 14q5 7 10 0M9 8v2m6-2v2',
    Tech:'M2 16h4V6h6v12h5v-8h5',
    party:'M14 2 4 14h7l-1 8 10-12h-7z',
    Disco:'M12 2v3M4 13a8 8 0 1 0 16 0 8 8 0 1 0-16 0M4 13h16M12 5v16M6 8q6 3 12 0M6 18q6-3 12 0',
    Latin:'M7 5h10M7 5q-2 7 1 16h8q3-9 1-16M7 5q5 4 10 0M6 12q6 3 12 0',
    Melodic:'M2 19h3v-5h4V9h4V5h3v6h3v5h3',
    Bass:'M4 3h16v18H4zM12 6h.1M8 14a4 4 0 1 0 8 0 4 4 0 1 0-8 0M11 14h2',
    Tropical:'M6 21h12M12 21q-1-7 1-12M13 9q-5-4-9 1M13 9q-2-6-7-5M13 9q5-4 9 1M13 9q1-5 6-6',
    Pop:'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2-5.6 3.2 1.3-6.2L3 9.5l6.3-.7z',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 3',
    rooftop:'M1 21h22M3 21V10h7v11M14 21V5h7v16M6 14h1M17 9h1M17 13h1',
    carnival:'M3 7q9 5 18 0 0 10-6 10-2 0-3-3-1 3-3 3-6 0-6-10M7 11h3m4 0h3',
    bunting:'M2 5q10 6 20 0M4 6l1 7 4-5M10 8l2 7 2-7M15 8l4 5 1-7',
    tent:'M12 2v4M12 6 3 14v7h18v-7zM3 14h18M9 21l3-7 3 7',
    glass:'M4 4h16l-8 9zM12 13v7M8 20h8',
    beach:'M2 16h20M5 20h14M7 16a5 5 0 0 1 10 0M12 4v3M3 8l2 2m16-2-2 2'
  };

  const solid=['play','stop','back','next','skip'].includes(name);
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'" fill="'+(solid?'currentColor':'none')+'"/></svg>';
}

// the picture of a style. most share it with their family.
function style_icon(name) {
  return icon({'Tropical House':'Tropical','Pop House':'Pop'}[name]||presets[name].profile);
}

// the shoreline and the sky are painted once per size or preset. the small highlights in the reflection are the only moving parts of the illustration.
function lake_at_dawn(c,w,h,mode,rnd) {
  // sky, horizon, sun, three mountain ranges and the near bank.
  const palettes={
    Deep:  ['#a5b4ef','#ffbc99','#ff632f','#e79592','#b57eb6','#7761b4','#433583'],
    Piano: ['#c7adee','#ffd3ab','#ff6051','#f09791','#c06199','#8f56ad','#54317e'],
    Garage:['#8bc2ef','#ffc9b9','#fa685a','#c997b5','#9185c7','#4d73bc','#2c4383'],
    Tech:  ['#cbabdb','#ffad87','#ea4024','#e68470','#c05a70','#883e65','#492d59'],
    Acid:  ['#8fd5d2','#ffe79e','#ffae23','#a4c99d','#5eafa3','#22808b','#124864'],
    Afro:  ['#f3b087','#ffda8d','#fa5816','#ed9459','#cb6146','#97455b','#563153'],
    Coast: ['#82cbf1','#ffdbad','#ff8631','#e4a99b','#85b2c6','#328eaa','#19597c'],
    Disco: ['#d6b4f0','#ffd6c0','#ff4f8b','#f3a0b4','#cf6fa6','#8f4a9c','#4c2a6e'],
    Latin: ['#8fd3e8','#ffdf9a','#ff4a2e','#f2a06a','#d8664e','#8f3f5c','#4b2450'],
    Melodic:['#9fb8f5','#e9c8f2','#ff8a7a','#b9a2dd','#7f86cf','#4a5fae','#27356f'],
    Bass:  ['#b9c4c9','#e8f2a8','#8fd014','#a3b59a','#6d8b80','#3d5f66','#1f343f']
  };

  const [blue,haze,amber,far,middle,near,bank]=palettes[mode];
  // below tablet width the selector sits over the sky. lower the sun into the valley while keeping its upper rim clear of the selector.
  const phone=w<610, wide=Math.max(0,Math.min(1,(w-1040)/85));
  const x=w*(phone ? (w<320 ? .84 : .804) : (w<860 ? .656 : .605));
  const y=h*(phone ? .411 : .465-.078*wide), r=Math.min(w*.109,h*(.132+.075*wide));
  const water=h*(phone ? .647 : .61), relief=phone ? .59 : 1;

  function gradient(g,...colors) {
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }

  const vertical=(a,b,...colors)=>gradient(c.createLinearGradient(0,a,0,b),...colors);
  const halo=(size,...colors)=>gradient(c.createRadialGradient(x,y,0,x,y,size),...colors);
  function wash(color) {c.fillStyle=color;c.fillRect(0,0,w,h);}
  wash(vertical(0,water,blue,'#ffe0ce',haze));
  wash(halo(4.8*r,'#fffac8',haze+'9e',haze+'00'));
  wash(halo(1.9*r,'#fff9db','#fffad3ce','#fff6c300'));
  c.fillStyle=vertical(y-r,y+r,'#ffde72',amber,amber);
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fill();

  // wisps crossing the sky. keep the centre clear of the sun.
  for(let i=0;i<14;i++) {
    const dx=x+(rnd()-.5)*w, dy=(.06+rnd()*.41)*h;

    if (Math.abs(dx-x)<r*2.7) {
      continue;
    }

    c.fillStyle='#fffbe640';

    for(let j=0;j<6;j++) {
      c.beginPath();
      c.ellipse(dx+(rnd()-.5)*r*2,dy+rnd()*5,r*(.1+.9*rnd()),.35+rnd()*1.1,0,0,Math.PI*2);
      c.fill();
    }
  }

  // place each range relative to the sun so the valley stays open on phones. interpolate the silhouette, then break it up at several scales.
  function ridge(color,base,points) {
    const noise=Float32Array.from({length:w+2},()=>rnd()-.5);

    const detail=v=>{
      const i=Math.floor(v);
      return noise[i]+(noise[i+1]-noise[i])*(v-i);
    };

    c.fillStyle=color;
    c.beginPath();
    c.moveTo(0,base);
    let i=1;

    for(let px=0;px<=w;px++) {
      const u=(px-x)/(px<x?x:Math.max(120,w-x));
      while(points[i][0]<u) i++;
      const [a,p]=points[i-1],[b,q]=points[i], t=(u-a)/(b-a);
      const rough=detail(px/29)*9+detail(px/8)*4+detail(px/2)*2+noise[px];
      const elevation=base+relief*(h*(p+(q-p)*t)-base+rough);
      c.lineTo(px,Math.min(base,elevation));
    }

    c.lineTo(w,base);
    c.fill();
  }

  ridge(vertical(.19*h,water,far,haze),water,[[-1,.53],[-.61,.39],[-.4,.22],[-.29,.34],[-.23,.31],[-.124,.44],[-.07,.406],[.03,.51],[.15,.44],[.21,.465],[.49,.25],[.54,.3],[.63,.26],[1,.47]]);
  ridge(vertical(.3*h,water,middle,far),water,[[-1,.29],[-.55,.47],[-.36,.345],[-.27,.46],[-.19,.435],[-.039,.55],[.061,.535],[.14,.56],[.33,.426],[.44,.45],[.7,.32],[.8,.4],[1,.29]]);
  ridge(vertical(.33*h,water,near,middle),water,[[-1,.33],[-.52,.27],[-.36,.485],[-.31,.45],[-.18,.558],[-.106,.566],[-.01,.63],[.1,.63],[.26,.55],[.36,.54],[.6,.37],[.73,.44],[.94,.27],[1,.28]]);

  const lake=gradient(c.createLinearGradient(0,0,w,0),bank,near,'#f4b3bb',near,bank);
  c.fillStyle=lake;
  c.fillRect(0,water,w,h-water);
  wash(vertical(water,h,'#fff4e928','#f5e9fbaf','#f7f4ff'));
  const beam=gradient(c.createLinearGradient(x-3*r,0,x+3*r,0),haze+'00',haze,amber+'bf',haze,haze+'00');
  c.fillStyle=beam;
  c.fillRect(0,water,w,h-water);
  c.fillStyle='#fff9df80';
  c.fillRect(0,water,w,1);

  for(let i=0;i<w*1.4;i++) {
    const d=rnd(), px=rnd()*w;
    c.fillStyle=rnd()>.55?'#fffdeb60':near+'29';
    c.fillRect(px,water+d*(h-water),rnd()*(9+30*d),.35+rnd()*.85);
  }

  ridge(vertical(.4*h,.7*h,bank,near),water+h*.053,[[-1,.43],[-.54,.38],[-.36,.538],[-.25,.592],[-.227,.63],[-.195,.635],[-.15,.74],[.2,.75],[.35,.649],[.48,.601],[.71,.56],[.86,.417],[1,.38]]);
  ridge(bank,water+h*.102,[[-1,.37],[-.61,.46],[-.49,.575],[-.41,.59],[-.37,.658],[-.33,.679],[-.28,.79],[.43,.81],[.64,.693],[.8,.656],[1,.534]]);
  wash(vertical(water+h*.065,h*.99,'#f8f4ff00','#f8f4ff99','#f8f4ff'));

  // small swifts in the negative space to the left of the sun.
  c.fillStyle=bank;

  for(const [u,v,size] of [[-1.73,-.85,5],[-1.38,-.54,7],[-2.14,-.45,4]]) {
    c.save();
    c.translate(x+u*r,y+v*r);
    c.scale(size,size);
    c.rotate(u+2);
    c.beginPath();
    c.moveTo(-1,-.29);
    c.quadraticCurveTo(-.5,-.38,0,0);
    c.quadraticCurveTo(.48,-.45,1,-.32);
    c.quadraticCurveTo(.36,-.24,0,.23);
    c.quadraticCurveTo(-.4,-.18,-1,-.29);
    c.fill();
    c.restore();
  }

  const flecks=Array.from({length:95},()=>{
    const depth=rnd();
    return [x+(rnd()-rnd())*(.48+depth*.7)*r,water+depth*h*(phone ? .16 : .233),1+rnd()*r*(.23+.26*depth),rnd()*6.28];
  });

  return (ctx,phase,bass)=>{
    ctx.fillStyle='#fffde0';

    for(const [px,py,length,offset] of flecks) {
      const wave=Math.sin(phase*10+offset);
      ctx.globalAlpha=.55+.29*wave+.16*bass;
      ctx.fillRect(px-length*.5+wave*2,py,length*(1+.3*bass),.8+.8*bass);
    }

    ctx.globalAlpha=1;
  };
}

function visualization(canvas) {
  const ctx=canvas.getContext('2d');
  const readout=canvas.parentElement.querySelector('.readout');
  let label_edge=0,metadata_y=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const sky=document.createElement('canvas'), backing=sky.getContext('2d');
  const scope=spectrum_view(document.getElementById('spectrum'),ctx);
  let w,h,scale,source,split,animation,weigh=[],centre=null,channels=[],time=0,mode='Deep',bars=false,full=true,rate=48000;
  let daylight=document.documentElement.dataset.theme==='light';

  const themes={
    Deep:['#ff6f36','#ffbb6e','#7656cb'],
    Piano:['#ff4e56','#ffcf92','#9868ec'],
    Garage:['#8f81ff','#99e3ff','#3c7ec4'],
    Tech:['#e44133','#ffaf61','#893a59'],
    Acid:['#adf049','#fbff8f','#36ab8b'],
    Afro:['#f57838','#ffce65','#ca4930'],
    Coast:['#ffb652','#ffefc9','#49beb6'],
    Disco:['#ff5fa2','#ffd0e4','#b04fe0'],
    Latin:['#ff4f2e','#ffc04d','#c22f6e'],
    Melodic:['#7f9bff','#d9d0ff','#5a4fd0'],
    Bass:['#a4e01f','#e6ff8a','#2f8f6a']
  };

  // keep the style's colour family on light meter tracks. the brighter night colours lose contrast against the unfilled part of a column.
  const day_bands={
    Deep:['accent','channel-7','purple'],
    Piano:['channel-0','channel-7','channel-6'],
    Garage:['purple','channel-5','channel-4'],
    Tech:['accent','channel-0','channel-7'],
    Acid:['channel-3','channel-4','channel-5'],
    Afro:['channel-1','accent','channel-7'],
    Coast:['channel-2','channel-4','channel-5'],
    Disco:['channel-0','channel-6','purple'],
    Latin:['channel-0','channel-1','channel-6'],
    Melodic:['channel-5','purple','channel-6'],
    Bass:['channel-3','channel-2','channel-4']
  };

  let shimmer;

  function prepare() {
    if (!w||!h) {
      return;
    }

    const [hot,sun]=themes[mode];

    if (bars) {
      const css=getComputedStyle(canvas);
      const color=name=>css.getPropertyValue('--'+name).trim();
      const [track,label,stereo,low,mid,high]=daylight? ['scope-track','scope-label','scope-stereo',...day_bands[mode]].map(color): ['#ffffff0e','#c9c8ce','#8ee6ad',hot,sun,'#ab9afa'];
      scope.paint({track,label,stereo,low,mid,high,rule:color('rule'),line:color('ink'),under:color('score')});
      return;
    }

    sky.width=canvas.width;
    sky.height=canvas.height;
    backing.scale(scale,scale);
    let seed=1;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

    if (daylight) {
      shimmer=lake_at_dawn(backing,w,h,mode,rnd);

    } else {
      night_sky(rnd);
    }

    // a light dither breaks up colour banding on the cached sky.
    const tex=backing.getImageData(0,0,sky.width,sky.height);

    for(let i=0;i<tex.data.length;i+=4) {
      const grain=(rnd()-0.5)*12;
      tex.data[i]+=grain;
      tex.data[i+1]+=grain;
      tex.data[i+2]+=grain;
    }

    backing.putImageData(tex,0,0);
  }

  function night_sky(rnd) {
    const [hot,sun,cool]=themes[mode];
    const c=backing;
    const atmosphere=c.createLinearGradient(0,0,0,h);
    atmosphere.addColorStop(0,'#111125');
    atmosphere.addColorStop(0.62,'#372443');
    atmosphere.addColorStop(1,'#18172a');
    c.fillStyle=atmosphere;
    c.fillRect(0,0,w,h);
    const small=w<610;
    const x=w*(small?0.823:0.704),y=h*(small?0.446:0.58),r=Math.min(w*0.149,h*(small?0.17:0.25));

    function glow(x,y,r,color,alpha) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color+alpha);
      g.addColorStop(1,color+'00');
      c.fillStyle=g;
      c.fillRect(0,0,w,h);
    }

    glow(x-2*r,y,r*5.5,cool,'75');
    glow(x,y+15,r*3.4,hot,'c2');

    for(let i=0;i<w/1.5;i++) {
      c.fillStyle='rgba(255,238,204,'+rnd()*0.54+')';
      const size=0.5+rnd()*0.85;
      c.fillRect(rnd()*w,rnd()*h*0.69,size,size);
    }

    const g=c.createLinearGradient(0,y-r,0,y+r);
    g.addColorStop(0,sun);
    g.addColorStop(0.55,hot);
    g.addColorStop(1,hot+'44');
    c.fillStyle=g;
    c.save();
    c.beginPath();
    c.arc(x,y,r,0,2*Math.PI);
    c.clip();
    c.fillRect(x-r,y-r,2*r,r*0.73);
    for(let j=0;j<17;j++) c.fillRect(x-r,y+r*(-0.27+j*0.081),r*2,r*(0.077-j*0.0033));
    c.restore();
  }

  function paint(ms) {
    const [hot,sun,cool]=themes[mode];

    if (canvas.hidden||!w||!h) {
      return;
    }

    let bass=0;

    for(const ch of channels) {
      ch.node.getFloatFrequencyData(ch.freq);
      ch.node.getFloatTimeDomainData(ch.samples);

      if (bars && full) {
        ch.loud.getFloatTimeDomainData(ch.weighed);
      }

      bass=Math.max(bass,Math.min(1,1+ch.freq[Math.round(62*ch.samples.length/rate)]/60));
    }

    if (bars) {
      if (centre && full) {
        centre.node.getFloatTimeDomainData(centre.samples);
      }

      ctx.clearRect(0,0,w,h);
      scope.draw(channels,centre?.samples,rate,scale,ms);
      return;
    }

    ctx.drawImage(sky,0,0,w,h);
    const phase=reduced.matches?0:ms/3900;

    if (daylight) {
      shimmer(ctx,phase,reduced.matches?0:bass);
      const phone=w<610, edge=Math.min(phone ? .51 : .95,(label_edge+4)/w);
      const veil=ctx.createLinearGradient(0,0,w,0);
      veil.addColorStop(0,'#fbf8ffff');
      veil.addColorStop(edge*.68,'#fbf8fff1');
      veil.addColorStop(edge,'#fbf8ffac');
      veil.addColorStop(Math.min(1,edge+.17),'#fbf8ff00');
      ctx.fillStyle=veil;
      ctx.fillRect(0,0,w,h);

      // on phones a long key or lead can extend beneath the sun. keep the extra contrast local to that line, leaving the sky unobstructed.
      if (phone && label_edge>edge*w) {
        ctx.save();
        ctx.translate(0,metadata_y);
        ctx.scale(label_edge+45,46);
        const mist=ctx.createRadialGradient(.5,0,0,.5,0,.58);
        mist.addColorStop(0,'#fbf8ffdb');
        mist.addColorStop(.68,'#fbf8ffb5');
        mist.addColorStop(1,'#fbf8ff00');
        ctx.fillStyle=mist;
        ctx.fillRect(0,-1,1.1,2);
        ctx.restore();
      }

      return;
    }

    const tint=ctx.createLinearGradient(0,0,w,0);
    for(const [stop,c] of [[0,cool],[0.36,cool],[0.54,hot],[0.72,sun],[0.84,hot],[1,cool]]) tint.addColorStop(stop,c);

    // layered contour traces. vary ridge position with the bass envelope while keeping transport, note and bar labels on a stable surface.
    for(let j=0;j<46;j++) {
      const d=j/45, f=0.275*d+phase*0.1;
      ctx.beginPath();

      for(let x=0;x<=w+4;x+=3) {
        const u=x/w;
        const ridge=(a,s)=>Math.exp(-((u-a)**2)/s);
        const shape=0.31*ridge(0.51-0.21*d,0.006)+0.37*ridge(0.917-0.17*d,0.006)+0.14*ridge(0.62+0.19*d,0.002)+0.07*Math.sin(22*u+9*d+f)+0.029*Math.sin(48*u+f+4*d)+0.009*Math.sin(117*u+f+3*d)+0.005*Math.sin(251*u+f);
        const y=h*(0.64+d*0.49-shape*(1-d*0.38)*(1+0.14*bass)*(w<610?0.72:1));
        ctx.lineTo(x,y);
      }

      ctx.strokeStyle=tint;
      ctx.lineWidth=j%6===0?1.32:0.91;
      ctx.globalAlpha=0.9-d*0.43;
      ctx.stroke();
      ctx.lineTo(w,h);
      ctx.lineTo(0,h);
      ctx.fillStyle='#1b162c';
      ctx.globalAlpha=0.82;
      ctx.fill();
    }

    ctx.globalAlpha=1;
    const shade=ctx.createLinearGradient(0,0,w,0);
    const veil='#141325';
    shade.addColorStop(0,veil+'fa');
    // cover the longest live label, even a wide key name on a narrow phone.
    const edge=Math.min(.94,Math.max(.26,(label_edge+3)/w));
    shade.addColorStop(edge,veil+'a9');
    shade.addColorStop(Math.min(1,Math.max(edge+.15,w<650?.865:.66)),veil+'00');
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,w,h);
    const floor=ctx.createLinearGradient(0,h*0.5,0,h);
    floor.addColorStop(0,veil+'00');
    floor.addColorStop(1,veil+'fe');
    ctx.fillStyle=floor;
    ctx.fillRect(0,0,w,h);
  }

  function measureText() {
    label_edge=readout.offsetLeft+readout.offsetWidth;
    metadata_y=readout.offsetTop+readout.offsetHeight-12;
  }

  function resize() {
    w=canvas.clientWidth;
    h=canvas.clientHeight;

    if (!w||!h) {
      return;
    }

    measureText();
    scale=Math.min(devicePixelRatio||1,2);
    canvas.width=w*scale;
    canvas.height=h*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    prepare();
    paint(0);
  }

  function animate(t) {
    if (canvas.hidden) {
      return;
    }

    if (t-time>(reduced.matches?240:38)) {
      time=t;
      paint(t);
    }

    animation=requestAnimationFrame(animate);
  }

  function start(audio,master) {
    source=master;
    rate=audio.sampleRate;
    split=audio.createChannelSplitter(2);
    master.connect(split);

    // loudness is measured through the K weighting of ITU-R BS.1770: a lift above 1.5 kHz and a cut below 40 Hz.
    const filter=(type,frequency,Q,gain)=>{
      const node=audio.createBiquadFilter();
      node.type=type;
      node.frequency.value=frequency;
      node.Q.value=Q;
      node.gain.value=gain;
      return node;
    };

    weigh=[filter('highshelf',1682,0,4),filter('highpass',38.1,-6.01,0),audio.createChannelSplitter(2)];
    master.connect(weigh[0]).connect(weigh[1]).connect(weigh[2]);

    channels=[0,1].map(i=>{
      const node=audio.createAnalyser(), loud=audio.createAnalyser();
      node.fftSize=loud.fftSize=2**Math.min(15,Math.round(Math.log2(rate/6)));
      node.smoothingTimeConstant=0.49;
      split.connect(node,i);
      weigh[2].connect(loud,i);
      return {node,loud,freq:new Float32Array(node.frequencyBinCount),samples:new Float32Array(node.fftSize),weighed:new Float32Array(node.fftSize)};
    });

    // the two sides mixed to one, to tell how alike they are.
    centre={node:audio.createAnalyser(),samples:new Float32Array(channels[0].samples.length)};
    centre.node.fftSize=centre.samples.length;
    centre.node.channelCount=1;
    centre.node.channelCountMode='explicit';
    master.connect(centre.node);

    if (!canvas.hidden) {
      animation=requestAnimationFrame(animate);
    }
  }

  function stop() {
    cancelAnimationFrame(animation);

    if (source) {
      source.disconnect(split);
      source.disconnect(weigh[0]);
      source.disconnect(centre.node);
      for(const node of [split,...weigh]) node.disconnect();
      source=null;
    }

    channels=[];
    centre=null;
    scope.reset();
    paint(0);
  }

  new ResizeObserver(resize).observe(canvas);

  new ResizeObserver(()=>{
    if (canvas.hidden) {
      return;
    }

    measureText();

    if (!source) {
      paint(time);
    }
  }).observe(readout);

  resize();

  return {start,stop,set(profile,view,detail=true){
    const was_hidden=canvas.hidden;
    canvas.hidden=view==='composition';
    const was_bars=bars;
    bars=view==='spectrum';
    const light=document.documentElement.dataset.theme==='light';
    const changed=profile!==mode||light!==daylight||bars!==was_bars;

    if (detail!==full) {
      scope.detail(detail);
    }

    mode=profile;
    daylight=light;
    full=detail;
    canvas.setAttribute('aria-label',bars?'Stereo output spectrum and peak meters':'Audio-reactive landscape');

    if (canvas.hidden) {
      cancelAnimationFrame(animation);
      return;
    }

    if (was_hidden) {
      resize();

      if (source) {
        animation=requestAnimationFrame(animate);
      }

    } else {
      measureText();

      if (changed) {
        prepare();
      }

      paint(time);
    }
  }};
}

