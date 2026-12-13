# Houser music upgrade: combined implementation plan

13 December 2026, against revision `36c8cd4`. This merges [fable_research/](fable_research/README.md) and [fable_2_research/](fable_2_research/README.md) into one order of work. **Nothing is implemented yet; this is for approval.**

## Status

| Stage | State |
| --- | --- |
| 0. Foundations | Done on branch `music-upgrade`, not committed. Engine 27% faster with bit-identical output; switches, fingerprint, scorecard, listening-pack and device benchmark tools in place. The in-page load readout was dropped: the audio thread's clock does not advance inside a block in the browser tested. |
| 1. Drop payoff | Built on branch `music-upgrade` behind `stages.drop`, not committed, waiting for a listen together with stage 2. Staged opening, a build that climbs into one of three gaps, held-back parts that arrive at the drop, a fill at every phrase end, and Auto DJ no longer mixes over a drop. Switch off: all 29 fingerprints identical. Exit checks: drop minus opening +3.3 LU (was +0.1); build climbs 10.3 LU over its four bars (was −1.4; Relaxing Beach is lowest at 5.6); drop lead notes repeated from the hook 63% (was 100%); every drop has a new voice or register (was none). Open: Afro House and Hard Beach end the build brighter than the drop by 4 to 5 dB, and the delayed-downbeat gap was left out. |
| 2–9 | Not started |

## Strategy

**Nine stages, each one a self-contained change that ends with a scorecard and a level-matched A/B pack for you to hear.** I can measure but not listen, so every stage is kept or reverted on your ears plus the numbers. The order follows three rules both studies agree on:

1. Fix the drop first. It is the largest measured gap and needs no new audio code.
2. Put the output chain in early, because every later comparison is heard through it, but never before the drop work: the prototype chain shrinks break-to-drop contrast by about 2 LU.
3. Change sounds before balancing them, and change the 8-bar form last, because it touches the phrase clock, the vocal planner and Auto DJ together.

## How the two studies fit

They agree on the main findings: the drop equals the hook, the build falls, the mix is kick and bass with a nearly idle limiter, no pitched voice but Acid has a filter, chords never push, the bass is root-fifth-octave, and the vocal is unprocessed. Where they differ, the plan uses this:

| Topic | fable_research | fable_2_research | Plan |
| --- | --- | --- | --- |
| Form | Energy plan inside today's 8-bar sections | 16-bar sections, 30–60 s break routines, ideas of 5–7 minutes | Both: quick fixes in stage 1, the 16-bar form in stage 8 |
| Output chain values | Limiter 5 ms look-ahead, 40 ms release; kick in the drum bus with parallel compression | Limiter 3 ms, 10 ms hold, 80 ms release; kick outside the drum bus; values tuned in a working prototype | fable_2's prototype values. Parallel compression becomes an optional A/B |
| Loudness | −9.5 LUFS house, −10.5 deep, −11 to −12 calm styles | Club mode −10, Listening mode −14 | −10 for club styles, −12 for calm styles, −14 as an export option |
| When to do the mix | After sound design | Second, right after the drop fixes | Chain structure in stage 2 at modest gain; balance and final loudness in stage 5, after the new sounds |
| Random timing | Remove it | Replace with fixed offsets plus slow correlated drift on hats | Fixed offsets everywhere; drift on hats only, as an A/B against none |
| Small-speaker bass | Saturation with anti-aliasing | Add exact partials to the additive bass | fable_2's: no aliasing, nearly free |
| Vocal chain | All live in the engine | High-pass, de-esser and leveller baked into the clips offline; peak stage live | fable_2's split, plus the presence lift and per-clip levelling from fable_research |
| Where the spectrum is thin | 500 Hz–6 kHz | 100 Hz–1 kHz sag under a heavy sub | Unresolved. Settle with reference records before any broad EQ |
| Chords | Push stabs with one condition; two-bar riffs | New chromatic chord representation, voicing library | Push first (small), representation after (large) |
| Key lift on the last drop | Not proposed | Withdrawn: house does not modulate | Not done |

Both also lean on [astra_research/](astra_research/README.md) in two places, which the plan respects: no global bass delay to fix kick phase, and Auto DJ's clock currently cuts into the first drop on short tracks.

## Ground rules

- **Branch, not main.** Work on a `music-upgrade` branch. I commit only when you say so, and push nothing.
- **One switch per stage.** Each stage sits behind one setting so the same revision can render old and new. The switch is removed once you accept the stage. Per-change switches only where a stage contains a real either-or (hat drift, parallel compression, key-tuned kick).
- **Same seeds, new sound.** Every stage changes what a seed renders. Determinism (same seed, same samples, any block size) stays guaranteed and tested.
- **Tests move with the music.** Some existing tests pin today's behaviour and will be rewritten in the stage that changes it: the peak ceiling of 0.91 and block-size identity in [tests/audio.cjs](tests/audio.cjs); the drop at bar 25 or 33, the silent last beat and the 10 dB jump in [tests/drops.cjs](tests/drops.cjs).
- **CPU budget.** Under 0.25 ms per 128-frame block in Node on this machine (0.05 ms today), checked every stage. Phone cost is unmeasured in both studies; I will run the app in the browser after each engine stage and add a load readout.
- **Docs follow.** The README's measured figures and the pages under `docs/` are updated in the stage that changes them. The research folders stay as they are.

## Stages

Size: S about a day, M a few days, L a week or more of focused work. Rough.

| # | Stage | Main files | Size | Depends on |
| ---: | --- | --- | --- | --- |
| 0 | Foundations: panel, scorecard, switches, DSP state hoisting | `tools/`, `engine.js` | M | — |
| 1 | Drop payoff inside the 8-bar engine | `score.js`, `engine.js`, `drums.js` | M | 0 |
| 2 | Output chain | `engine.js` | M | 0, ships with 1 |
| 3 | Groove and drum realism | `score.js`, `drums.js`, `presets.js` | M | 0 |
| 4 | Instrument sound | `synth.js`, `engine.js` | M–L | 2 |
| 5 | Space, balance and final loudness | `engine.js`, `presets.js` | M | 4, reference records |
| 6 | Harmony, bass and hooks | `score.js` | L | 1 |
| 7 | Vocal production | `tools/recordings.py`, `vocals.js`, `engine.js` | L | 1, 5 |
| 8 | Long form and Auto DJ blends | `score.js`, `vocals.js`, `dj.js`, `engine.js` | L | 1, 6 |
| 9 | Advanced: chops, formant-preserving shift, harmonies, new patches | `vocals.js`, `studio.js`, `synth.js` | L | 7, 4 |

### Stage 0. Foundations (no audible change)

- **Frozen panel:** 12 presets × seeds 21, 71, 8123 × 96 bars, rendered to `dist/panel/<revision>/`, with three cut passages each (groove, return, long run) and level-matched A/B copies. Extends [tools/listen-study.cjs](tools/listen-study.cjs).
- **One scorecard tool** that merges the probes from both research folders and adds the metrics neither has yet: spectral flux across the drop (0–100 Hz and broadband), new channels at each drop, build loudness slope, longest stretch without a kick.
- **Stage switches** in the config object.
- **Hoist DSP state out of closures** in the render loop and `makeSpace`. fable_2 measured 4–7 times faster kernels from this. Exit check: output bit-identical to today.
- **Your part:** run `node fable_research/scripts/reference.cjs` on three to five house records you admire. Targets stay provisional without them.

### Stage 1. Drop payoff

Sources: fable_research A1–A7, G3; fable_2 A3–A5.

- **A build that rises:** level ramp of about 6 dB over the four bars, louder roll with rising pitch, risers that run the full build, high-pass sweep, body (0.5–2 kHz) rising and no sub until the downbeat.
- **A rotating pre-drop gap,** seeded per track: silent beat (today), half-bar gap, roll stopping early, tresillo figure, delayed downbeat. The vocal pickup joins in stage 7.
- **Something new at the drop:** one element reserved from the hook (octave-doubled lead, a bass variation, a percussion layer), one more held back to drop bar 5, and later drops differ from the first.
- **A quieter start:** named drum layers that enter over the opening phrases so the first groove sits at least 3 dB under the first drop.
- **Fills at three sizes** every 4, 8 and 16 bars, scaled by intensity instead of gated by it, so calm presets get soft fills.

Exit checks: drop minus opening groove ≥ +3 dB (today +0.1); build rises bar by bar by ≥ 6 dB (today −2.2); hook notes repeated in the drop under 70% (today 100%); at least one new channel or part at every drop (today none in 576 runs).

### Stage 2. Output chain

Sources: fable_2 02 (prototype); fable_research M2–M4.

- Look-ahead limiter and anti-aliased clipper replace the instant gain grab. Playhead and recording alignment compensate for the 3 ms.
- Drum bus for clap, hats and percussion; clipper on kick plus drum bus; glue compressor on the mix; side channel high-passed at 120 Hz.
- Loudness setting per style, with true-peak checking in export.

Exit checks: peak-to-short-term 7.5–8.5 dB at the target loudness (today about 10); true peak ≤ −1 dBTP; drop-to-break contrast no smaller than today once stage 1 is on; mono change under 1 dB.

### Stage 3. Groove and drum realism

Sources: fable_2 G1–G3, D1–D4; fable_research G1–G5, S7–S8.

- Swing stored as a percentage per lane.
- Hit level from position tables; fixed per-instrument offsets; optional slow drift on hats.
- Level changes tone and decay; open-hat decay becomes something the arrangement can ride.
- Four variants per percussive hit, built lazily, chosen without immediate repeats; stereo claps and hats.
- Kick click and knock for small speakers. Key-tuned kick only after a per-key low-end energy test passes.
- One percussion phrase per track, chosen in a middle band of syncopation.

Exit checks: swing ratio constant from 112 to 132 BPM; spread of hat brightness within a phrase widens; distinct percussion patterns per preset across 96 seeds rise from 1–2; startup time not longer.

### Stage 4. Instrument sound

Sources: fable_research S1–S6; fable_2 S1–S5.

- Resonant low-pass with envelope and velocity on every pitched voice, base cutoff tied to the Tone control.
- Fuller wavetables, per-note drift, three-way unison where it suits.
- Juno-style chorus on chords and pads.
- Exact upper partials on the bass for small speakers.
- Acid: accent shortens the filter decay and consecutive accents climb.

Exit checks: chord and lead energy above 6 kHz rises from 0–1.4% to several percent; accented notes measurably brighter than unaccented; peak voices and dropped voices unchanged; block time inside budget.

### Stage 5. Space, balance and final loudness

Sources: fable_research M1, M5–M7; fable_2 02 stages 5–6.

- Eight-line reverb for the room and a Dattorro plate for breaks and vocals, both filtered and ducked under the kick; second delay time for throws.
- Band-split sidechain: deep below 200 Hz, light above.
- Stem balance set against your reference records; width floor for the hard styles; per-style loudness finalised.

Exit checks: reverb left/right correlation near zero (today −0.68); 3–4 s decay available; 63 Hz against 1 kHz inside the range your references measure.

### Stage 6. Harmony, bass and hooks

Sources: fable_2 H1–H7; fable_research H1–H6.

- Pushed stabs first (probability about 0.4), with shaped levels inside the chord.
- Two-bar riffs with a moving top voice and split hands.
- Chromatic chord representation, voicing library and per-style progressions.
- Bass grammar: approach notes, ghost notes, length zones, riffs for tech.
- Hook cell with planned repeats and one change at a time; full hook reserved for the drop; register plan.

Exit checks: bass on root, octave or fifth falls to 65–80% in walking styles; lead copies of bars 1–2 fall from about 75% to 50–70%; pushed changes above zero; vocal clash count unchanged or lower.

### Stage 7. Vocal production

Sources: fable_2 V1–V4; fable_research V1–V3, V5–V6.

- Offline annotation per clip: syllables, pitch track, pitch marks, landing time. Needs Python tools installed (forced aligner, pitch tracker); I will ask before installing.
- Clip levelling, high-pass, de-esser and leveller baked into the clips; peak compressor, presence lift and filtered delay throws live.
- Doubles on hooks.
- The hook's last word lands on the drop; stutter and filter edits in the build; a featured phrase in the breakdown.
- A 1–4 kHz dip on the instruments under the voice in place of most of today's broadband duck.

Exit checks: phrase-to-phrase level spread under 3 dB (today 2.3–9.6); a vocal ends on the downbeat in at least half of first drops in Hook and Chops deliveries (today 0% in nine presets).

### Stage 8. Long form and Auto DJ blends

Sources: fable_2 A1–A2, A6–A7; fable_research A5, A8.

- Sections counted in 8-bar phrases on today's 128-step clock, so a 16-bar breakdown is two phrases with different behaviour.
- Staged intros and outros; break routines by style; one idea developed to a second, bigger drop.
- An energy curve per track that moves filter, hats, reverb and width.
- Auto DJ: 16-bar blends where the incoming track starts on its own intro and the bass swaps on bar 9. This needs two scores sounding at once, the largest refactor in the plan.

Exit checks: longest stretch without a kick 30–60 s in the main breakdown by style (today 15 s); zero bars with two basslines in a transition; second drop measurably fuller than the first.

### Stage 9. Advanced

Chop engine, formant-preserving pitch shift with harmonies, vocal-led key and chords, vocoder for the synth voice, new patches (unison saw, Reese, organ bass, FM bass, tine pickup). Each is its own A/B. More vocal source material needs new CC0 recordings, which only you can supply.

## Defaults I will assume unless you say otherwise

| Decision | Default |
| --- | --- |
| Loudness | −10 LUFS for club styles, −12 for Beach and Relaxing styles, −14 offered at export |
| Short Auto DJ tracks | Keep today's paces; short tracks use the compact 8-bar form, long form applies when the track is long enough and in Manual |
| Auto DJ cutting the first drop | Include the narrow fix from astra_research in stage 1 |
| Checkpoints | Stop after every stage for your listen; stages 1 and 2 are judged together |
| Reference records | Proceed on provisional targets until you supply them; no broad EQ before then |
| Git | `music-upgrade` branch, commits only on your word; research folders left uncommitted unless you ask |

## Risks

- **I cannot hear.** A stage can pass every number and sound worse. Your A/B is the gate.
- **Compression costs contrast.** Stage 2 alone makes drops smaller; it is judged only with stage 1.
- **More variety can mean less identity.** Stages 3 and 6 are checked over ten-minute renders, not only excerpts.
- **Stage 8 is deep.** It changes assumptions in the score, vocal planner, composition view and DJ clock at once. It is last among the core stages so everything before it is safe if it slips.
- **Regenerating the 28 MB recording bank** in stage 7 changes every vocal render and the standalone file.
- **Phones.** Filters on 64 voices and a new reverb are cheap on a laptop and unmeasured on a phone.
