'use strict';

// the Spectrum box: what the monitored output holds, by frequency, level and width. display.js owns the canvas and the analysers.
// this file measures what they hear and draws it, in full or in the minimal view.

// the ranges a mix is spoken of in, in Hz.
const spectrum_low=20, spectrum_high=20000;
const spectrum_ranges=[['Sub',20,60],['Bass',60,200],['Low mids',200,600],['Mids',600,2000],['Highs',2000,6000],['Air',6000,20000]];
const spectrum_place=hz=>Math.log(hz/spectrum_low)/Math.log(spectrum_high/spectrum_low);
const spectrum_hz=place=>spectrum_low*(spectrum_high/spectrum_low)**place;
// an analyser halves a sine between two sides of its spectrum and weighs it with a Blackman window.
// with these added back, a sine at full scale reads 0 dB: as the height of its peak, and as the power of the bins around it.
const spectrum_peak=-20*Math.log10(.42/2), spectrum_power=-10*Math.log10(.3046/4);
const decibels=power=>power>1e-12?10*Math.log10(power):-Infinity;

// power between two frequencies in dB, as the mean of the channels.
function range_level(spectra,rate,from,to) {
  let sum=0;

  for(const freq of spectra) {
    const hz=rate/2/freq.length;
    for(let k=Math.max(1,Math.ceil(from/hz));k<Math.min(freq.length,to/hz);k++) sum+=10**(freq[k]/10);
  }

  return decibels(sum/(spectra.length||1))+spectrum_power;
}

// the louder channel at a frequency range. a range narrower than one bin, as in the lowest octaves, reads between the two bins beside it.
function column_level(spectra,rate,from,to) {
  let db=-Infinity;

  for(const freq of spectra) {
    const hz=rate/2/freq.length, a=from/hz, b=to/hz;

    if (a>=freq.length-1) {
      continue;
    }

    if (Math.ceil(a)>=b) {
      const at=(a+b)/2, k=Math.min(freq.length-2,Math.floor(at));
      const mix=freq[k]+(freq[k+1]-freq[k])*(at-k);

      if (mix>db) {
        db=mix;
      }

    } else {
      for(let k=Math.ceil(a);k<Math.min(freq.length,b);k++) {
        if (freq[k]>db) {
          db=freq[k];
        }
      }
    }
  }

  return db+spectrum_peak;
}

// the strongest frequency, placed between the bins around its peak.
function strongest(spectra,rate) {
  let best=-90, found=null;

  for(const freq of spectra) {
    const hz=rate/2/freq.length;

    for(let k=Math.max(2,Math.ceil(25/hz));k<Math.min(freq.length-1,8000/hz);k++) {
      if (freq[k]<=best) {
        continue;
      }

      const bend=freq[k-1]-2*freq[k]+freq[k+1];
      best=freq[k];
      found=(k+(bend<0?.5*(freq[k-1]-freq[k+1])/bend:0))*hz;
    }
  }

  return found;
}

function note_at(hz) {
  const note=Math.round(69+12*Math.log2(hz/440));
  return note<0?'':keys[note%12]+(Math.floor(note/12)-1);
}

const hertz=hz=>hz>=1000?(hz/1000).toFixed(hz<10000?1:0)+' kHz':Math.round(hz)+' Hz';

// how alike the two sides are, from the power of each and of their mean: 1 is mono, 0 unrelated, below 0 opposed.
// power, because the sides are read a moment apart and their samples cannot be compared one by one.
function likeness(left,right,middle) {
  return left*right>1e-14?Math.max(-1,Math.min(1,(4*middle-left-right)/2/Math.sqrt(left*right))):null;
}

function mean_power(samples) {
  let sum=0;
  for(const v of samples) sum+=v*v;
  return sum/samples.length;
}

function width_name(alike) {
  return alike>.97?'Mono':alike>.8?'Narrow':alike>.4?'Wide':alike>0?'Very wide':'Out of phase';
}

function spectrum_view(section,ctx) {
  const find=selector=>section.querySelector(selector);
  const plot=find('#plot'), fall_area=find('#fall'), bars=find('#output_bars');

  const range_cells=spectrum_ranges.map(([name,from,to])=>{
    const cell=document.createElement('div'), label=document.createElement('b'), value=document.createElement('span');
    label.textContent=name;
    value.textContent='–';
    cell.style.flexGrow=spectrum_place(to)-spectrum_place(from);
    cell.title=name+' · '+hertz(from)+' to '+hertz(to);
    cell.append(label,value);
    find('#ranges').append(cell);
    return value;
  });

  const readings=Object.fromEntries(['Peak','Loudness','Punch','Stereo','Strongest'].map(name=>[name,find('#read_'+name.toLowerCase())]));
  const count=160, floor=-72;
  const levels=new Float32Array(count), peaks=levels.slice(), usual=levels.slice();
  const fall=document.createElement('canvas'), rows=fall.getContext('2d');
  let full=true, colors=null, hover=null, fall_at=0, read_at=0, drawn_at=0;
  let heard=[], alike=null, holds=[0,0];

  const reset=()=>{
    levels.fill(0);
    peaks.fill(0);
    usual.fill(0);
    heard=[];
    alike=null;
    holds=[0,0];
    read_at=0;
    fall_at=performance.now();
    rows.clearRect(0,0,fall.width,fall.height);
    for(const cell of [...range_cells,...Object.values(readings)]) cell.textContent='–';
  };

  const area=el=>({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight});
  const point=e=>{ hover=Math.max(0,Math.min(1,e.offsetX/plot.offsetWidth)); };
  plot.onpointermove=point;
  plot.onpointerdown=point;
  plot.onpointerleave=()=>{hover=null;};

  function ramp(c,x,width) {
    const g=c.createLinearGradient(x,0,x+width,0);
    g.addColorStop(0,colors.low);
    g.addColorStop(.55,colors.mid);
    g.addColorStop(1,colors.high);
    return g;
  }

  function text(words,x,y,align='center',color=colors.label) {
    ctx.textAlign=align;
    ctx.fillStyle=color;
    ctx.fillText(words,x,y);
  }

  // loudness over the last three seconds and the likeness of the sides.
  function listen(channels,middle,now,passed) {
    const [left,right]=channels.map(c=>mean_power(c.samples));
    let top=0;
    for(const {samples} of channels) for(const v of samples) top=Math.max(top,Math.abs(v));
    heard.push({now,power:mean_power(channels[0].weighed)+mean_power(channels[1].weighed),mean:(left+right)/2,top});
    while(heard[0].now<now-3000) heard.shift();
    const same=likeness(left,right,mean_power(middle));

    if (same!==null) {
      alike=alike===null?same:alike+(same-alike)*(1-Math.exp(-passed/700));
    }
  }

  function read(channels,rate) {
    const show=(el,value,words)=>{ el.textContent=Number.isFinite(value)&&value>-90?words(value):'–'; };
    const signed=db=>(db>0?'+':'')+db.toFixed(1).replace('-','−');
    const spectra=channels.map(c=>c.freq);
    spectrum_ranges.forEach(([,from,to],i)=>show(range_cells[i],range_level(spectra,rate,from,to),db=>Math.round(db).toString().replace('-','−')+' dB'));
    const mean=key=>heard.reduce((sum,h)=>sum+h[key],0)/(heard.length||1);
    const top=20*Math.log10(Math.max(0,...heard.map(h=>h.top)));
    show(readings.Peak,top,db=>signed(db)+' dB');
    show(readings.Loudness,decibels(mean('power'))-.691,db=>signed(db)+' LUFS');
    show(readings.Punch,top>-90?top-decibels(mean('mean')):NaN,db=>db.toFixed(1)+' dB');
    const quiet=top<=-90, tone=quiet?null:strongest(spectra,rate);
    readings.Stereo.textContent=quiet||alike===null?'–':width_name(alike);
    readings.Strongest.textContent=tone?note_at(tone)+' · '+hertz(tone):'–';
  }

  function columns(channels,rate,passed) {
    const spectra=channels.map(c=>c.freq);

    for(let j=0;j<count;j++) {
      const db=column_level(spectra,rate,spectrum_hz(j/count),spectrum_hz((j+1)/count));
      const now=Math.max(0,Math.min(1,1-db/floor));
      levels[j]=Math.max(0,levels[j]-.085,now);
      peaks[j]=Math.max(levels[j],peaks[j]-.012);
      usual[j]+=(now-usual[j])*(1-Math.exp(-passed/1500));
    }
  }

  function draw_plot(rate) {
    const p=area(plot);
    // neighbouring columns share a bar when the box is narrow.
    const share=Math.max(1,Math.ceil(count*(full?5:7)/p.w)), n=Math.ceil(count/share), step=p.w*share/count;

    const height=(list,j)=>{
      let v=0;
      for(let i=j*share;i<Math.min(count,(j+1)*share);i++) v=Math.max(v,list[i]);
      return v*p.h;
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x-30,p.y-6,p.w+60,p.h+24);
    ctx.clip();

    if (full) {
      spectrum_ranges.forEach(([,from,to],i)=>{
        if (i%2) {
          return;
        }

        ctx.fillStyle=colors.track;
        ctx.fillRect(p.x+p.w*spectrum_place(from),p.y,p.w*(spectrum_place(to)-spectrum_place(from)),p.h);
      });

      ctx.fillStyle=colors.rule;

      for(let db=0;db>=floor;db-=12) {
        const y=Math.round(p.y+p.h*db/floor);
        ctx.fillRect(p.x,y,p.w,1);
      }
    }

    ctx.fillStyle=ramp(ctx,p.x,p.w);

    for(let j=0;j<n;j++) {
      const x=p.x+j*step, wide=Math.min(step,p.x+p.w-x)-Math.min(2,step*.28), v=height(levels,j), top=height(peaks,j);

      if (!full) {
        const keep=ctx.fillStyle;
        ctx.fillStyle=colors.track;
        ctx.fillRect(x,p.y,wide,p.h);
        ctx.fillStyle=keep;
      }

      ctx.fillRect(x,p.y+p.h-v,wide,v);

      if (top>1) {
        ctx.fillRect(x,p.y+p.h-top-2,wide,1);
      }
    }

    if (full) {
      if (usual.some(v=>v>.01)) {
        ctx.beginPath();
        for(let j=0;j<n;j++) ctx.lineTo(Math.min(p.x+p.w,p.x+(j+.5)*step),p.y+p.h-height(usual,j));
        ctx.lineWidth=3.5;
        ctx.strokeStyle=colors.under;
        ctx.stroke();
        ctx.lineWidth=1.5;
        ctx.strokeStyle=colors.line;
        ctx.stroke();
      }

      for(let db=0;db>=floor;db-=24) text(db?'−'+-db:'0',p.x-7,p.y+p.h*db/floor+4,'right');
      const marks=p.w<430?[50,200,1000,5000]:[30,50,100,200,500,1000,2000,5000,10000];
      for(const hz of marks) text(hz>=1000?hz/1000+'k':hz,p.x+p.w*spectrum_place(hz),p.y+p.h+14);
    }

    ctx.restore();

    if (full && hover!==null) {
      const x=p.x+p.w*hover, hz=spectrum_hz(hover), v=levels[Math.min(count-1,Math.floor(hover*count))];
      const words=hertz(hz)+' · '+note_at(hz)+(v>0?' · '+Math.round(floor*(1-v)).toString().replace('-','−')+' dB':'');
      const wide=ctx.measureText(words).width+14, left=Math.max(p.x,Math.min(p.x+p.w-wide,x-wide/2));
      ctx.fillStyle=colors.line;
      ctx.fillRect(Math.round(x),p.y,1,p.h);
      ctx.fillStyle=colors.line;
      ctx.fillRect(left,p.y+4,wide,18);
      text(words,left+wide/2,p.y+17,'center',colors.under);
    }
  }

  // the last few seconds, newest on top, under the same frequencies.
  function draw_fall(scale,now,playing) {
    const p=area(fall_area);

    if (!p.w||!p.h) {
      return;
    }

    const width=Math.round(p.w*scale), height=Math.round(p.h*scale), row=Math.max(1,Math.round(scale));

    if (fall.width!==width||fall.height!==height) {
      fall.width=width;
      fall.height=height;
    }

    // one line for each 75 ms, however often the page is drawn.
    const lines=Math.min(p.h,Math.floor((now-fall_at)/75));

    if (playing && lines>0) {
      fall_at=lines<p.h?fall_at+lines*75:now;
      const tall=lines*row;
      rows.globalCompositeOperation='copy';
      rows.drawImage(fall,0,tall);
      rows.globalCompositeOperation='source-over';
      rows.clearRect(0,0,width,tall);
      rows.fillStyle=ramp(rows,0,width);

      for(let j=0;j<count;j++) {
        rows.globalAlpha=Math.max(0,(levels[j]-.18)/.82)**1.6;
        const x=Math.floor(j*width/count);
        rows.fillRect(x,0,Math.floor((j+1)*width/count)-x,tall);
      }

      rows.globalAlpha=1;
    }

    ctx.fillStyle=colors.track;
    ctx.fillRect(p.x,p.y,p.w,p.h);
    ctx.drawImage(fall,p.x,p.y,p.w,p.h);
  }

  // left over right: a bar for the average, a mark for the peak.
  function draw_output(channels) {
    const p=area(bars), x=p.x+16, width=p.w-16, tall=9, place=db=>Math.max(0,Math.min(1,1+db/48));

    for(let i=0;i<2;i++) {
      const y=p.y+i*15;
      let top=0,sum=0;

      if (channels[i]) {
        for(const v of channels[i].samples) { top=Math.max(top,Math.abs(v));sum+=v*v; }
      }

      const at=place(20*Math.log10(top)), mean=channels[i]?place(decibels(sum/channels[i].samples.length)):0;
      holds[i]=Math.max(at,holds[i]-.006);
      text(i?'R':'L',p.x,y+9,'left');
      ctx.fillStyle=colors.track;
      ctx.fillRect(x,y,width,tall);
      ctx.fillStyle=colors.stereo;

      if (full) {
        ctx.globalAlpha=.42;
        ctx.fillRect(x,y,width*at,tall);
        ctx.globalAlpha=1;
        ctx.fillRect(x,y,width*mean,tall);

        if (holds[i]>0) {
          ctx.fillRect(x+width*holds[i]-2,y,2,tall);
        }

      } else {
        ctx.fillRect(x,y,width*at,tall);
      }
    }

    if (full) {
      for(const db of [-36,-24,-12,0]) text(db?'−'+-db:'0',x+width*place(db),p.y+40,db?'center':'right');
    }
  }

  return {
    reset,
    paint(next) { colors=next; },

    detail(next) {
      full=next;
      hover=null;
      section.classList.toggle('minimal',!full);
    },

    draw(channels,middle,rate,scale,now) {
      if (!plot.offsetWidth) {
        return;
      }

      ctx.font='10px ui-monospace,Menlo,Consolas,monospace';

      if (channels.length) {
        const passed=Math.max(0,Math.min(500,now-drawn_at));
        drawn_at=now;
        columns(channels,rate,passed);

        if (full) {
          listen(channels,middle,now,passed);

          if (now-read_at>=220) {
            read_at=now;
            read(channels,rate);
          }
        }
      }

      draw_plot(rate);

      if (full) {
        draw_fall(scale,now,channels.length>0);
      }

      draw_output(channels);
    }
  };
}
