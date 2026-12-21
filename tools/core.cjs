// Load the same classic scripts as index.html without a DOM or transpilation.
const fs=require('node:fs'), path=require('node:path');
const src=['presets','dj','recordings','studio','vocals','takes','score','modes','ai','jam','drums','synth','engine','samples','loop','midi'].map(file=>
  fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8')).join('\n');
// The engine plays every part of the music upgrade. The tools and tests were
// written part by part, so here a preset starts with all of them off and each
// tool or test names the ones it wants. `stages(stageNames)` is the engine as
// the app plays it.
module.exports=Function(src+'\nstageDefault=[];\nreturn {jamSeatsMost,jamParts,jamVersion,jamConfig,jamCommand,jamDiff,jamAsk,jamAllow,jamStart,jamReduce,jamSettle,jamSum,jamClock,jamSteer,jamCut,jamJoin,jamInvite,jamRead,jamHost,jamGuest,aiProviders,aiConnection,aiMissing,aiRequest,aiModelsRequest,aiModelNames,aiReply,aiGuide,aiQuestion,aiJSON,aiTrack,aiDecision,aiConfig,aiLine,aiConductor,aiMode,keys,trackLengths,trackLength,djModes,djNames,planSet,setBars,djPreset,nextTrack,dropStyles,dropChoices,studioSets,studioChoices,freshSeed,studioSet,recordingSingers,unpackVoice,vocalTheme,voiceControls,vocalKey,vocalSong,vocalScript,vocalCuts,recordingMap,recordingMarks,recordingPitch,polishVoice,voiceHarmony,voiceHarmonist,studioPlayer,studioBank,hookBook,voiceWords,vocalPlan,makeSinger,prepareTake,presets,stages,stageNames,loudness,makeMaster,makeDrums,makeVoices,makeChorus,makeVocoder,makeRoom,makePlate,makeThrow,makeSpace,configuration,withVocals,channels,makeScore,autoMode,aiMode,withModes,playModes,compositionBars,createEngine,createHouser,makeBank,processorSource,makeWave,renderFile,renderLoop,makeMidi,prepareShot,drumPattern,choices};')();
