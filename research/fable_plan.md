# Houser music upgrade: combined implementation plan

13 December 2026, against revision `36c8cd4`. This merges [research/fable/](fable/README.md) and [research/fable_2/](fable_2/README.md) into one order of work. **Nothing is implemented yet; this is for approval.**

## Status

**14 December 2026: all nine stages are accepted and part of the engine.** The app, its exports and the standalone file play every part, with no setting for it. A config can still mark a part false in `stages`; only the tools and tests use that, to measure one part or to check the engine against the sound before the upgrade. The old code paths behind those settings are still in the engine and can be removed in a later refactor. The work is committed in `0865223`; the loudness table recalibrated for the full engine and its fingerprint cases came after that commit. The rows below record how each stage was built; where a row says "behind a switch" or "not yet heard", read it as history.

| Stage | State |
| --- | --- |
| 0. Foundations | Done on branch `music-upgrade`, committed in `c289cae`. Engine 27% faster with bit-identical output; switches, fingerprint, scorecard, listening-pack and device benchmark tools in place. The in-page load readout was dropped: the audio thread's clock does not advance inside a block in the browser tested. |
| 1. Drop payoff | Built on branch `music-upgrade` behind `stages.drop`, committed in `c289cae`, waiting for a listen together with stage 2. Staged opening, a build that climbs into one of three gaps, held-back parts that arrive at the drop, a fill at every phrase end, and Auto DJ no longer mixes over a drop. Switch off: all 29 fingerprints identical. Exit checks: drop minus opening +3.3 LU (was +0.1); build climbs 10.3 LU over its four bars (was −1.4; Relaxing Beach is lowest at 5.6); drop lead notes repeated from the hook 63% (was 100%); every drop has a new voice or register (was none). Open: Afro House and Hard Beach end the build brighter than the drop by 4 to 5 dB, and the delayed-downbeat gap was left out. |
| 2. Output chain | Built on branch `music-upgrade` behind `stages.master`, not committed, waiting for a listen together with stage 1. Drum bus compressor, soft clipper on kick plus drum bus, side channel high-passed at 120 Hz, glue compressor, master clipper and a 3 ms look-ahead limiter with a true-peak detector; per-style gains measured by `tools/measure/loudness.cjs`. With both stages on: −10.0 LUFS club styles and −12.0 calm styles (was −12.4 overall); true peak −1.1 to −1.2 dBTP; peak over loudest 3 s 7.5–7.9 dB on club styles (was 9.9) and 9.1–9.6 on calm ones; drop minus break routine 7.8 LU (was 7.9), held by sending breaks and the opening into the chain 1.5–2.6 dB lower; mono change −0.1 dB; 0.045 ms per block (was 0.034). Open: the three calm styles sit above the 7.5–8.5 density band by design at −12; Auto DJ style variants reuse their base style's gain; the −14 export setting lands within about 0.3 LU. |
| 3. Groove and drum realism | Built behind `stages.groove`, not committed, not yet heard. Swing kept as a share of the beat (change from 112 to 132 BPM 0.2 points, was 0.8); stroke levels from their place in the bar with a slow wander, fixed timing offsets in place of random jitter; light strokes duller and shorter, open-hat decay ridden by the arrangement; four takes of hats, claps, shaker and congas rotated without repeats, claps as a stereo pair; click and knock layer on the kick; a percussion phrase written per track from the middle band of syncopation (24 distinct in 24 seeds, was 1–2). Drum bank builds in 125 ms with the stage on, 93 ms off. Open: hat brightness spread rose only from 0.4 to 0.5 dB by the scorecard's measure; hat timing drift exists as `hatDrift` but is off; the key-tuned kick was not attempted because its low-end test has not been run; the drum editor still shows the kit's percussion row, not the written phrase. |
| 4. Instrument sound | Built behind `stages.sound`, not committed, not yet heard. Every pitched voice gains a bright layer through its own filter that a hard note opens further, a few cents of drift per note, and a chorus on chords and pad; the bass gains harmonics 2 to 5; the acid line's accents snap and stack. Chord energy above 6 kHz is 1.3% at the median (0.1 to 3.7): the "several percent" target is met for stab and saw styles (3.5 to 3.7), not for piano (1.5 to 1.9) or tines (0.1 to 0.2). Hard notes are brighter than soft ones, peak voices are unchanged and none are dropped. Fixed since: the organ bass of Garage and Party got no added harmonics, because the table names it `BassOrgan` and the note arrives as `Organ`. It now gets the same layer as the other basses. The change is small, because this was already the richest bass: its energy above 110 Hz goes from 28% to 30% and its level up 0.4 dB (the other basses went from 7–13% to 11–18%). The two styles' loudness gains came down 0.1 dB to match, and their files in the stage 4 to 9 packs were rendered again. |
| 5. Space, balance and loudness | Built behind `stages.space`, not committed, not yet heard. A room of eight delay lines and a plate replace the old reverb for sends, with a quarter-note throw; a balance table per style lowers kick and bass and raises the music; keys duck as deep as the bass below 200 Hz; loudness gains recalibrated to −10 and −12 LUFS. Reverb left against right correlation 0.0 (was −0.68), longest tail 3.4 s, 63 Hz against 1 kHz in the drop 15.2 dB (was 18.1, target 8 to 14), hats against kick −11.9 dB (was −15.5), level change in mono −0.3 dB. Open: the limiter's deepest reduction is 6.8 dB at the median against a target of 3 to 5 (4.9 before this stage), after lowering the clap and stab raises and the drum clipper; no reference records were available, so the balance targets are provisional. |
| 6. Harmony, bass and hooks | Built behind `stages.harmony`, not committed, not yet heard. Chords come from books per harmony style with rootless, shell and quartal voicings and voice leading; stabs are pushed ahead of the bar and voiced at four levels; the bass walks to chord tones, approaches the next root and adds ghost notes; the lead is a three or four-note cell that changes one thing at a time. Lead onsets copying bars 1–2: 69% (was 72.5, target 50 to 70). Bass on root or octave 78% (was 90). Chord changes that arrive early 16.5% (was 0). Stabs with every note at one level 0% (was 76). Drop lead notes repeated from the hook 33% (was 63). |
| 7. Vocal production | Built behind `stages.vocals`, not committed, not yet heard. Clips are high-passed, de-essed and levelled when the engine starts, then compressed and lifted at 3.4 kHz live; the hook line is timed backwards from the first drop so its last word starts on the downbeat, with its first syllable cut up in a telephone band through the build; hook lines are doubled to the sides; the music dips 1 to 4 kHz under the voice in place of most of the old broadband duck. The last word lands on the first drop in every Hook and Chops style (was none; Sparse styles are left alone). Clip-to-clip level spread 3.2 dB over all 131 clips (was 6.1; the target of under 3 is just missed). Open: within a song the phrases were already close, 1.1 dB at the median and 3.4 at worst, and that did not change; the last-word marks come from an energy measure in `tools/sounds/annotate.cjs`, not from a transcript, and were not checked by ear; the clips are polished in the engine (about 115 ms at start on a laptop) and not baked into `recordings.js`, because no Python audio tools could be installed. |
| 8. Long form and Auto DJ blends | Built behind `stages.form`, not committed, not yet heard. The main breakdown lasts 16 bars, or 24 in slow styles, with a routine per style (keys riff, hand drums, bass under a closed filter, or pads and the hook's cell); every second pass keeps its idea, takes a short breakdown and plays a bigger drop; each phrase reports an energy level that moves the level by about a dB; an Auto DJ change keeps the old track sounding for 16 bars under the new one, which plays drums without a kick for eight bars while the tempo moves, and the kick and bass swap at bar nine. First breakdown without a kick 30.7 s at the median (29 to 51; was 15.4). Second drop 22% more notes than the first on the same chords. Bars with two basslines in a change: 0, since the new track writes no bass for eight bars and the engine stops the old one's at bar nine. Open: short Auto DJ tracks keep the compact form, as planned; intros stay at eight bars; the vocal planner, the set view and the countdown were not changed, so the "Mixing into" label no longer appears with this switch on. |
| 9. Advanced | Built, each part on its own switch, not committed, not yet heard. `patches`: unison saw, Rhodes with a pickup that barks on hard notes, Reese, FM bass and M1 organ bass stand in for older sounds by style, each within 2.5 dB of the sound it replaces. `vocalkey`: the song takes its vocal's key, so the recording plays unshifted (29 of 48 songs move, by one semitone on average), and chords, lead and pad leave out notes a semitone from the ones the singer holds (3.5% of notes under a sung line before, none after); with this switch the key control follows the vocal. `chops`: syllables of the hook line play a two-bar rhythm in bars the singer leaves free. `harmonies`: a third above and below the line at the peaks, made by pitch-synchronous overlap-add so the vowels stay put (a third apart in 88 to 100% of sung frames on six clips). `vocoder`: the bar's chord speaks the lines in Response and Dub sections, and all of a synthesised voice. All thirteen switches on cost about 0.07 ms per 128-frame block on a laptop. Not done: new recordings, which need you; choosing whole chord progressions from the vocal, where only the clashing notes are left out. |

### The full engine

Measured by `node tools/measure/scorecard.cjs --stages drop,master,groove,sound,space,harmony,vocals,form,patches,vocalkey,chops,harmonies,vocoder --against tools/measure/scorecard_baseline.json` on the frozen panel (12 styles, seeds 21, 71 and 8123, 96 bars), on 14 December 2026 after the limiter fix and the loudness recalibration. The first number is the sound before the upgrade, the second the engine as the app plays it: the median of the 12 styles, with the lowest and highest in brackets. These are measurements. Whether it sounds better is for the ear.

| Measure | Before | Full engine | Target |
| --- | --- | --- | --- |
| Integrated loudness, LUFS | −12.4 (−13.2 to −11.0) | −10.0 (−12.1 to −9.9); every style within 0.1 LU of its own target | −10 club, −12 calm |
| True peak, highest, dBTP | −1.0 (−1.1 to −0.5) | −1.2 (−1.3 to −1.1) | ≤ −1 |
| Peak over loudest 3 s, dB | 9.9 | 7.1 (6.7 to 8.2) | 7.5–8.5: a little denser than aimed for |
| Limiter, deepest reduction, dB | — | 2.9 (2.5 to 3.0); was 7.2 before short peaks were clipped ahead of it | about 3–5 |
| Drop minus opening groove, LU | 0.1 | 4.4 (4.2 to 5.6) | ≥ +3 |
| Drop minus break, LU | 7.9 | 8.8 (7.7 to 10.0) | no smaller |
| Last build bar minus first, LU | −1.4 | 14.3 (9.6 to 16.4) | ≥ +6 |
| First breakdown without a kick, s | 15.4 | 30.7 (29.1 to 51.4) | 30–60 |
| Second drop, more notes than the first | — | 22.3% (16.0 to 28.9) | more |
| Drop lead notes repeated from the hook | 100% | 24% (18 to 37) | < 70 |
| Stabs with every note at one level | 100% | 0% | < 10 |
| Chord changes that arrive early | 0% | 11% (6 to 17) | > 0 |
| Bass on root or octave | 81% | 76% (59 to 89) | lower |
| Distinct percussion phrases in 24 seeds | 1 | 24 | more |
| Swing change from 112 to 132 BPM, points | 0.8 | 0.2 | 0 |
| 63 Hz against 1 kHz in the drop, dB | 18.8 | 11.9 (8.4 to 17.0) | 8–14: met at the median, not in every style |
| Hats against kick, dB | −16.8 | −11.8 (−12.5 to −10.7) | — |
| Lead against kick, dB | −12.8 | −7.0 (−14.8 to −5.4) | — |
| Reverb left against right, correlation | — | 0.0 | near 0 |
| Level change in mono, dB | −0.1 | −0.4 (−0.7 to −0.1) | within 1 |
| First drops where a line's last word starts on the downbeat | — | 100% (0 in Sparse styles) | ≥ 50 |
| Sung phrases against the level asked, loudest minus quietest, dB | — | 1.5 (0.7 to 3.8) | < 3: one style is over |
| Bars with a vocal | 16% | 47% (28 to 73), with chops, harmonies and the vocoder counted | — |
| Peak voices of 64 | 24.5 | 33 (27 to 43), none dropped | none dropped |
| Time per 128-frame block on a laptop, ms | 0.034 | 0.076 (0.072 to 0.081) in the run before the recalibration; 0.118 in this run, which shared the machine with the tests | < 0.25 |

Listening packs, blind X and Y with a key file each, are in `dist/panel/`: `stage3-groove` to `stage8-form`, each against the stages before it, and `stage9-patches`, `stage9-vocalkey`, `stage9-chops`, `stage9-harmonies` and `stage9-vocoder`, each against the eight core stages. The packs from `stage5-space` on are re-rendered after the limiter fix. None of this was judged by ear by the tool that built it: it cannot listen. The app and the standalone file were played live with the sound muted, through an Auto DJ change and WAV and MIDI exports, without error.

## Strategy

**Nine stages, each one a self-contained change that ends with a scorecard and a level-matched A/B pack for you to hear.** I can measure but not listen, so every stage is kept or reverted on your ears plus the numbers. The order follows three rules both studies agree on:

1. Fix the drop first. It is the largest measured gap and needs no new audio code.
2. Put the output chain in early, because every later comparison is heard through it, but never before the drop work: the prototype chain shrinks break-to-drop contrast by about 2 LU.
3. Change sounds before balancing them, and change the 8-bar form last, because it touches the phrase clock, the vocal planner and Auto DJ together.

## How the two studies fit

They agree on the main findings: the drop equals the hook, the build falls, the mix is kick and bass with a nearly idle limiter, no pitched voice but Acid has a filter, chords never push, the bass is root-fifth-octave, and the vocal is unprocessed. Where they differ, the plan uses this:

| Topic | research/fable | research/fable_2 | Plan |
| --- | --- | --- | --- |
| Form | Energy plan inside today's 8-bar sections | 16-bar sections, 30–60 s break routines, ideas of 5–7 minutes | Both: quick fixes in stage 1, the 16-bar form in stage 8 |
| Output chain values | Limiter 5 ms look-ahead, 40 ms release; kick in the drum bus with parallel compression | Limiter 3 ms, 10 ms hold, 80 ms release; kick outside the drum bus; values tuned in a working prototype | fable_2's prototype values. Parallel compression becomes an optional A/B |
| Loudness | −9.5 LUFS house, −10.5 deep, −11 to −12 calm styles | Club mode −10, Listening mode −14 | −10 for club styles, −12 for calm styles, −14 as an export option |
| When to do the mix | After sound design | Second, right after the drop fixes | Chain structure in stage 2 at modest gain; balance and final loudness in stage 5, after the new sounds |
| Random timing | Remove it | Replace with fixed offsets plus slow correlated drift on hats | Fixed offsets everywhere; drift on hats only, as an A/B against none |
| Small-speaker bass | Saturation with anti-aliasing | Add exact partials to the additive bass | fable_2's: no aliasing, nearly free |
| Vocal chain | All live in the engine | High-pass, de-esser and leveller baked into the clips offline; peak stage live | fable_2's split, plus the presence lift and per-clip levelling from research/fable |
| Where the spectrum is thin | 500 Hz–6 kHz | 100 Hz–1 kHz sag under a heavy sub | Unresolved. Settle with reference records before any broad EQ |
| Chords | Push stabs with one condition; two-bar riffs | New chromatic chord representation, voicing library | Push first (small), representation after (large) |
| Key lift on the last drop | Not proposed | Withdrawn: house does not modulate | Not done |

Both also lean on [research/astra/](astra/README.md) in two places, which the plan respects: no global bass delay to fix kick phase, and Auto DJ's clock currently cuts into the first drop on short tracks.

## Ground rules

- **Branch, not main.** Work on a `music-upgrade` branch. I commit only when you say so, and push nothing.
- **One switch per stage.** Each stage sits behind one setting so the same revision can render old and new. The switch is removed once you accept the stage. Per-change switches only where a stage contains a real either-or (hat drift, parallel compression, key-tuned kick).
- **Same seeds, new sound.** Every stage changes what a seed renders. Determinism (same seed, same samples, any block size) stays guaranteed and tested.
- **Tests move with the music.** Some existing tests pin today's behaviour and will be rewritten in the stage that changes it: the peak ceiling of 0.91 and block-size identity in [tests/audio/audio.cjs](../tests/audio/audio.cjs); the drop at bar 25 or 33, the silent last beat and the 10 dB jump in [tests/music/drops.cjs](../tests/music/drops.cjs).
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
| 7 | Vocal production | `tools/sounds/recordings.py`, `vocals.js`, `engine.js` | L | 1, 5 |
| 8 | Long form and Auto DJ blends | `score.js`, `vocals.js`, `dj.js`, `engine.js` | L | 1, 6 |
| 9 | Advanced: chops, formant-preserving shift, harmonies, new patches | `vocals.js`, `studio.js`, `synth.js` | L | 7, 4 |

### Stage 0. Foundations (no audible change)

- **Frozen panel:** 12 presets × seeds 21, 71, 8123 × 96 bars, rendered to `dist/panel/<revision>/`, with three cut passages each (groove, return, long run) and level-matched A/B copies. Extends [tools/studies/listen_study.cjs](../tools/studies/listen_study.cjs).
- **One scorecard tool** that merges the probes from both research folders and adds the metrics neither has yet: spectral flux across the drop (0–100 Hz and broadband), new channels at each drop, build loudness slope, longest stretch without a kick.
- **Stage switches** in the config object.
- **Hoist DSP state out of closures** in the render loop and `make_space`. fable_2 measured 4–7 times faster kernels from this. Exit check: output bit-identical to today.
- **Your part:** run `node research/fable/scripts/reference.cjs` on three to five house records you admire. Targets stay provisional without them.

### Stage 1. Drop payoff

Sources: research/fable A1–A7, G3; fable_2 A3–A5.

- **A build that rises:** level ramp of about 6 dB over the four bars, louder roll with rising pitch, risers that run the full build, high-pass sweep, body (0.5–2 kHz) rising and no sub until the downbeat.
- **A rotating pre-drop gap,** seeded per track: silent beat (today), half-bar gap, roll stopping early, tresillo figure, delayed downbeat. The vocal pickup joins in stage 7.
- **Something new at the drop:** one element reserved from the hook (octave-doubled lead, a bass variation, a percussion layer), one more held back to drop bar 5, and later drops differ from the first.
- **A quieter start:** named drum layers that enter over the opening phrases so the first groove sits at least 3 dB under the first drop.
- **Fills at three sizes** every 4, 8 and 16 bars, scaled by intensity instead of gated by it, so calm presets get soft fills.

Exit checks: drop minus opening groove ≥ +3 dB (today +0.1); build rises bar by bar by ≥ 6 dB (today −2.2); hook notes repeated in the drop under 70% (today 100%); at least one new channel or part at every drop (today none in 576 runs).

### Stage 2. Output chain

Sources: fable_2 02 (prototype); research/fable M2–M4.

- Look-ahead limiter and anti-aliased clipper replace the instant gain grab. Playhead and recording alignment compensate for the 3 ms.
- Drum bus for clap, hats and percussion; clipper on kick plus drum bus; glue compressor on the mix; side channel high-passed at 120 Hz.
- Loudness setting per style, with true-peak checking in export.

Exit checks: peak-to-short-term 7.5–8.5 dB at the target loudness (today about 10); true peak ≤ −1 dBTP; drop-to-break contrast no smaller than today once stage 1 is on; mono change under 1 dB.

### Stage 3. Groove and drum realism

Sources: fable_2 G1–G3, D1–D4; research/fable G1–G5, S7–S8.

- Swing stored as a percentage per lane.
- Hit level from position tables; fixed per-instrument offsets; optional slow drift on hats.
- Level changes tone and decay; open-hat decay becomes something the arrangement can ride.
- Four variants per percussive hit, built lazily, chosen without immediate repeats; stereo claps and hats.
- Kick click and knock for small speakers. Key-tuned kick only after a per-key low-end energy test passes.
- One percussion phrase per track, chosen in a middle band of syncopation.

Exit checks: swing ratio constant from 112 to 132 BPM; spread of hat brightness within a phrase widens; distinct percussion patterns per preset across 96 seeds rise from 1–2; startup time not longer.

### Stage 4. Instrument sound

Sources: research/fable S1–S6; fable_2 S1–S5.

- Resonant low-pass with envelope and velocity on every pitched voice, base cutoff tied to the Tone control.
- Fuller wavetables, per-note drift, three-way unison where it suits.
- Juno-style chorus on chords and pads.
- Exact upper partials on the bass for small speakers.
- Acid: accent shortens the filter decay and consecutive accents climb.

Exit checks: chord and lead energy above 6 kHz rises from 0–1.4% to several percent; accented notes measurably brighter than unaccented; peak voices and dropped voices unchanged; block time inside budget.

### Stage 5. Space, balance and final loudness

Sources: research/fable M1, M5–M7; fable_2 02 stages 5–6.

- Eight-line reverb for the room and a Dattorro plate for breaks and vocals, both filtered and ducked under the kick; second delay time for throws.
- Band-split sidechain: deep below 200 Hz, light above.
- Stem balance set against your reference records; width floor for the hard styles; per-style loudness finalised.

Exit checks: reverb left/right correlation near zero (today −0.68); 3–4 s decay available; 63 Hz against 1 kHz inside the range your references measure.

### Stage 6. Harmony, bass and hooks

Sources: fable_2 H1–H7; research/fable H1–H6.

- Pushed stabs first (probability about 0.4), with shaped levels inside the chord.
- Two-bar riffs with a moving top voice and split hands.
- Chromatic chord representation, voicing library and per-style progressions.
- Bass grammar: approach notes, ghost notes, length zones, riffs for tech.
- Hook cell with planned repeats and one change at a time; full hook reserved for the drop; register plan.

Exit checks: bass on root, octave or fifth falls to 65–80% in walking styles; lead copies of bars 1–2 fall from about 75% to 50–70%; pushed changes above zero; vocal clash count unchanged or lower.

### Stage 7. Vocal production

Sources: fable_2 V1–V4; research/fable V1–V3, V5–V6.

- Offline annotation per clip: syllables, pitch track, pitch marks, landing time. Needs Python tools installed (forced aligner, pitch tracker); I will ask before installing.
- Clip levelling, high-pass, de-esser and leveller baked into the clips; peak compressor, presence lift and filtered delay throws live.
- Doubles on hooks.
- The hook's last word lands on the drop; stutter and filter edits in the build; a featured phrase in the breakdown.
- A 1–4 kHz dip on the instruments under the voice in place of most of today's broadband duck.

Exit checks: phrase-to-phrase level spread under 3 dB (today 2.3–9.6); a vocal ends on the downbeat in at least half of first drops in Hook and Chops deliveries (today 0% in nine presets).

### Stage 8. Long form and Auto DJ blends

Sources: fable_2 A1–A2, A6–A7; research/fable A5, A8.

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
| Auto DJ cutting the first drop | Include the narrow fix from research/astra in stage 1 |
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
