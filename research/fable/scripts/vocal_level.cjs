'use strict';

// level and tone of the recorded singer against the backing, measured only while she is singing (50 ms frames where the voice stem is within 25 dB of its own maximum).
// includes the voice's reverb and delay returns. node research/fable/scripts/vocal_level.cjs
const {core,render,dB,mean,median,f,biquad}=require('./lib.cjs');
console.log('preset,seed,voice RMS while singing dBFS,backing RMS in the same frames dBFS,voice minus backing dB,voice minus backing 1-4 kHz dB,spread of phrase levels (max-min) dB,phrases');

for(const name of ['Deep House','Piano House','Afro House','Garage','Tech House','Beach']) {
  for(const seed of [71,5]) {
    const bars=48,v=render(name,seed,bars,{mask:256,keep:true}),b=render(name,seed,bars,{mask:255,keep:true});
    const w=2400,n=Math.floor(v.left.length/w);
    const band=()=>{const h=[biquad(1000,'high'),biquad(1000,'high')],l=[biquad(4000,'low'),biquad(4000,'low')];return x=>l[1](l[0](h[1](h[0](x))));};
    const fv=band(),fb=band();
    const ev=[],eb=[],mv=[],mb=[];

    for(let k=0;k<n;k++) {
      let a=0,c=0,d=0,e=0;
      for(let i=k*w;i<(k+1)*w;i++) {const x=(v.left[i]+v.right[i])/2,y=(b.left[i]+b.right[i])/2;a+=x*x;c+=y*y;const p=fv(x),q=fb(y);d+=p*p;e+=q*q;}
      ev.push(a/w);
      eb.push(c/w);
      mv.push(d/w);
      mb.push(e/w);
    }

    const mx=Math.max(...ev),on=ev.map(x=>x>mx*10**-2.5);
    const pick=xs=>mean(xs.filter((_,i)=>on[i]));
    // phrase levels: contiguous active runs longer than 0.3 s
    const phrases=[];
    let run=[];

    for(let k=0;k<=n;k++) {
      if (on[k]) {
        run.push(ev[k]);

      } else {
        if (run.length>=6) {
          phrases.push(dB(mean(run)));
        }

        run=[];
      }
    }

    console.log([name,seed,f(dB(pick(ev))),f(dB(pick(eb))),f(dB(pick(ev))-dB(pick(eb))),f(dB(pick(mv))-dB(pick(mb))),f(Math.max(...phrases)-Math.min(...phrases)),phrases.length].join(','));
  }
}
