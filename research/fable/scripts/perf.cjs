'use strict';

// render throughput: how many times faster than real time one Node thread renders each preset, and the peak number of sounding voices. node research/fable/scripts/perf.cjs
const {core,rate,get_bank,f}=require('./lib.cjs');
get_bank();
console.log('preset,x real time,ms of CPU per 128-frame block,peak voices');

for(const name of Object.keys(core.presets)) {
  const config={...core.configuration(name),seed:71},n=Math.round(32*rate*240/config.bpm);
  const e=core.create_houser(rate,config,()=>{},get_bank()),L=new Float32Array(128),R=L.slice();
  const t0=process.hrtime.bigint();
  for(let i=0;i<n;i+=128) e.render(L,R);
  const sec=Number(process.hrtime.bigint()-t0)/1e9;
  console.log([name,f(n/rate/sec,0),f(sec/(n/128)*1000,4),e.stats().peak_voices].join(','));
}
