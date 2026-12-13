// Load the same classic scripts as index.html without a DOM or transpilation.
const fs=require('node:fs'), path=require('node:path');
const src=['presets','score','drums','synth','engine','samples','loop','midi'].map(file=>
  fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8')).join('\n');
module.exports=Function(src+'\nreturn {presets,configuration,channels,makeScore,compositionBars,createHouser,makeBank,processorSource,makeWave,renderFile,renderLoop,makeMidi,prepareShot,drumPattern,choices};')();
