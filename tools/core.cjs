// Load the same classic scripts as index.html without a DOM or transpilation.
const fs=require('node:fs'), path=require('node:path');
const src=['presets','dj','recordings','studio','vocals','takes','score','drums','synth','engine','samples','loop','midi'].map(file=>
  fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8')).join('\n');
module.exports=Function(src+'\nreturn {djModes,djNames,planSet,setBars,djPreset,nextTrack,studioSets,studioSet,recordingMap,studioPlayer,studioBank,hookBook,voiceWords,vocalPlan,makeSinger,prepareTake,presets,stages,stageNames,configuration,withVocals,channels,makeScore,compositionBars,createHouser,makeBank,processorSource,makeWave,renderFile,renderLoop,makeMidi,prepareShot,drumPattern,choices};')();
