'use strict';

const assert=require('node:assert/strict');
const {test}=require('node:test');
const {configuration,presets,channels,drum_pattern,make_score,make_bank,create_houser}=require('#core');

function config(name,seed=21) {
  return {...configuration(name),seed,variants:{bass:0,chords:0,lead:0}};
}

// queue an edit during the second bar of the hook. capture the whole performance so even changes in another part's microtiming are visible.
const cue=9*16+7, boundary=10*16;

function play(initial,message) {
  const hits=[], beats=[], changes=[];
  let step=0;

  const score=make_score(structuredClone(initial),(sound,bus,level,pan,note,gate,lag,accent,slide)=>{
    hits.push({step,part:channels[bus],sound,note,gate,slide,lag,level,pan,accent});
  },(settings,fresh)=>changes.push({step,fresh}),info=>{
    const {section,groove,bar,beat,root,bass}=info;
    beats.push({step,section,groove,bar,beat,root,bass});
  });

  for(;step<16*16;step++) {
    if (message && step===cue) {
      score.control(structuredClone(message));
    }

    score.play_step();
  }

  return {hits,beats,changes};
}

test('transposing a hook from A♭ to A keeps its contour across G♯5',()=>{
  for(const [name,seed] of [['Tropical House',9],['Acid House',24]]) {
    const hook=tonic=>play({...config(name,seed),tonic}).hits.filter(h=>h.step>=128 && h.part==='lead').map(h=>h.note);
    const lower=hook(8);
    assert(lower.includes(80),name+' fixture no longer touches G♯5');
    assert.deepEqual(hook(9),lower.map(n=>n+1),name+' wrapped a note to another octave');
  }
});

test('isolated bass and chords retain the kick sidechain without the kick audio',()=>{
  const rate=48000, bank=make_bank(rate);

  for(const part of ['bass','chords']) {
    function energy(pump,silent_kick=false) {
      const settings=config('Tech House');
      settings.pump=pump;

      if (silent_kick) {
        settings.mix.kick=0;
      }

      const engine=create_houser(rate,settings,()=>{},bank);
      engine.control({mask:1<<channels.indexOf(part)});
      const left=new Float32Array(rate), right=left.slice();
      engine.render(left,right);
      // both parts rest on the first sixteenth of this seed.
      assert(left.subarray(0,Math.floor(rate*15/settings.bpm)).every(x=>x===0),'Kick leaked into '+part);
      return left.reduce((sum,x)=>sum+x*x,0);
    }

    const dry=energy(0), pumped=energy(100);
    assert(pumped>0 && pumped<dry*0.99,'Pump had no audible effect on isolated '+part);
    assert.equal(energy(100,true),dry,'Zero kick fader should disable ducking');
  }
});

test('a live kick edit leaves unedited drum rows playing their fills and ghost notes',()=>{
  for(const name of ['Afro House','Garage','Tech House']) {
    const initial=config(name), grid=drum_pattern(initial.profile);
    grid[0][4]=0;
    const original=play(initial).hits;
    const edited=play(initial,{live:{grid}}).hits;
    const drums=hits=>hits.filter(h=>['clap','hats','perc'].includes(h.part));
    assert.deepEqual(drums(edited),drums(original),name+' changed another drum row');
    assert(!edited.some(h=>h.part==='kick' && h.step>=cue && h.step%16===4));
  }
});

function change(initial,settings,original) {
  const edited=play(initial,{change:{config:settings,id:1,restart:false}});
  assert.deepEqual(edited.changes,[{step:boundary,fresh:false}],'Expected a non-restarting edit on the next bar');
  assert.deepEqual(edited.beats,original.beats,'Edit reset the phrase or changed the harmony');
  const before=hits=>hits.filter(h=>h.step<boundary);
  assert.deepEqual(before(edited.hits),before(original.hits),'Edit was heard before the next bar');
  return edited.hits;
}

test('auditioning a new lead patch keeps the same arrangement and notes',()=>{
  const initial=config('Deep House'), original=play(initial);
  const edited=change(initial,{...initial,instrument:'Flute'},original);
  const expected=original.hits.map(h=>h.step>=boundary && h.part==='lead'?{...h,sound:'Flute'}:h);
  assert(expected.some(h=>h.sound==='Flute'));
  assert.deepEqual(edited,expected);
});

test('part variations change one pattern at the next bar and match a seeded replay',()=>{
  for(const name of Object.keys(presets)) {
    const initial=config(name), original=play(initial);

    for(const part of ['bass','chords','lead']) {
      const settings={...initial,variants:{...initial.variants,[part]:1}};
      const edited=change(initial,settings,original);
      const other=hits=>hits.filter(h=>h.part!==part);
      const after=hits=>hits.filter(h=>h.step>=boundary);
      const pattern=hits=>after(hits).filter(h=>h.part===part).map(h=>[h.step,h.note,h.gate]);
      const label=name+' '+part;
      assert.deepEqual(other(edited),other(original.hits),label+' changed another part');
      assert.notDeepEqual(pattern(edited),pattern(original.hits),label+' did not vary');
      const replay=play(settings);
      assert.deepEqual(after(edited),after(replay.hits),label+' differed on replay');
      const reset=change(settings,initial,replay);
      assert.deepEqual(after(reset),after(original.hits),label+' failed to restore the original');
    }
  }
});
