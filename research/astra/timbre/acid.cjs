'use strict';

// offline phrase experiment. envelope weights are interpolated at each note. each section has a different contour. leave the drop downbeat intact.
const curves={
  Groove:[.36,.46,.59,.91,.68,.84,1.18,1.49,1.12],
  Hook:  [.82,.72,.90,1.04,.79,.85,.95,1.05,.80],
  Dub:   [.68,.90,1.22,1.08,.78,.69,.55,.48,.40],
  Drop:  [1,1.05,1.15,.94,.75,.90,1.09,1.22,.95]
};

function articulation({events,beats}) {
  return events.map(e=>{
    if (e.name!=='Acid' || e.bus!==4) {
      return e;
    }

    const {section,bar}=beats[e.at>>2];
    const points=curves[section];

    if (!points) {
      return e;
    }

    const mix=(e.at%16)/16;
    const weight=points[bar-1]*(1-mix)+points[bar]*mix;
    return {...e,accent:e.accent*weight};
  });
}

module.exports={articulation};
