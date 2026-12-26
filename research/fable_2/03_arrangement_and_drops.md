# 03 · Arrangement, builds and drops

[Index](README.md)

Confidence tags: **H** = academic or primary source; **M** = secondary description or trade press; **L** = blog or forum.

## What the measurements say ([01](01_baseline.md))

1. **Everything is 8 bars.** The breakdown is 4 bars of break and 4 of build: 14.5–17 seconds without a kick in every preset and seed.
2. **The build doesn't rise.** Its last two bars land within 0.5 LU of the break, or up to 7.4 LU quieter. Only brightness climbs.
3. **The drop equals the hook:** same loudness (±0.2 LU), same channels. In 576 runs, no channel ever appeared in a drop that was absent from the preceding hook.
4. **No staging.** Kick, bass, chords, clap and hats all start at bar 1.
5. **One fill**, a snare roll, at nearly every 8-bar boundary in energetic presets and never in calm ones.
6. **Ideas are short.** A new progression, bass and lead are composed every 48–64 bars (87–137 s), so a single idea never gets a second, bigger drop.
7. **Compression will shrink the break-to-drop contrast** by about 2 LU ([02](02_mix_and_master.md)), so these changes should land together with the mix chain.

## What the research says

- **Phrases:** DJs mix on 8-bar boundaries. In 1,557 real mixes (20,765 transitions, mostly house and trance), transition lengths peak at multiples of 32 beats ([Kim et al., ISMIR 2020](https://arxiv.org/abs/2008.10267), H). DJ-annotated tracks mostly use 16-bar phrases, then 8 ([EDM-CUE](https://arxiv.org/abs/2407.06823), M: 90% drum & bass).
- **Break routines are 30–100 s long.** The house stimuli in Solberg & Dibben's drop study ran 32, 62, 63 and 97 seconds for breakdown, build and drop, about 17–50 bars at 125 BPM ([Solberg & Dibben 2019](https://eprints.whiterose.ac.uk/145911/), H). Houser's 15 s is half the shortest.
- **The drop works through change, not level.** Skin conductance was significantly higher at the drop than in the breakdown or build. Across tracks it correlated with spectral flux (ρ = .83), not with loudness (same study, H). A sudden change in the spectrum matters more than raw level. Listeners singled out the brief break and delayed downbeat as pleasurable.
- **Builds rise in loudness and pitch.** Loudness change and pitch direction both raised perceived tension, interactively. Tempo change didn't ([Granot & Eitan 2011](https://cris.huji.ac.il/en/publications/musical-tension-and-the-interaction-of-dynamic-auditory-parameter/), N = 132, H). So a crescendo with rising pitch matters more than roll density, which is what Houser's build lacks.
- **The pre-drop break is short.** It was 2.5 s in Grosz et al.'s worked example: a roll, then a tresillo figure and noise risers ([Grosz et al. 2025](https://doi.org/10.1177/10298649251321709), M).
- **New things cause chills.** Grewe et al. 2007 link chills to new voices entering and to dynamic change (M, via secondary citations). Houser's drop brings nothing new.
- **Low frequencies drive groove.** Groove ratings correlate with spectral flux in the 0–50 and 50–100 Hz bands (Stupacher et al., M). Inaudible very-low-frequency sound increased dancing by 11.8% at a live concert (Cameron et al., *Current Biology* 2022, H). The drop should bring the sub back hard after a build with no low end.
- **Form:** intros add the main features one by one, outros remove them, and breakdowns thin texture (Butler 2006; Spicer 2004 on accumulative form; M). Beatport tracks average 5:53, and only 19% of house tracks open on the full groove, against 55% of tech house ([EDMProd](https://www.edmprod.com/beatport-analysis/), L).
- **No empirical support** was found for fake drops or Shepard-tone risers.

## Proposals

### A1. Sixteen-bar sections, staged entries, longer ideas

- **Section unit:** 16 bars, with a minor change at bar 8 and a major one at 16 (gearspace and MusicRadar, L; consistent with the DJ data above). Keep 8 bars as the sub-phrase.
- **Intro:**
  - Bars 1–8: kick, hats and percussion.
  - Bars 9–16: add the bass, filtered.
  - From bar 17: chords and stabs.
  - Hook at bar 33 (extended) or bar 17 (short).
  - Tech House may open on the full groove, as 55% of Beatport tech house does.
- **Outro:** mirror the intro over 16–32 bars. Remove harmony first, then bass, and end on 8–16 bars of drums.
- **Idea length:** one idea for about 160–220 bars (5–7 minutes) with 1–2 break routines, unless Auto DJ moves on sooner. The second drop of an idea should be bigger than the first (A4).

**Engineering note:** [score.js](../../src/music/score.js) assumes an 8-bar phrase everywhere: `local=step%128`, `b=local>>4`, the vocal planner's bar index, the transition countdown. The least invasive route is to keep the 128-step phrase as the clock and give each section a length in phrases plus a sub-phrase index, so a 16-bar breakdown is two phrases with different behaviour. The DJ clock ([dj.js](../../src/modes/dj.js) `set_bars`, minimum 40 bars) and the 4-bar transition reservation must be revisited with it. The parallel [research/astra/arrangement](../astra/arrangement/README.md) study found these already compete with a late first drop.

### A2. Break routines by style

| Style | Breakdown | Build | Notes |
|---|---|---|---|
| Deep | 8–16 | 4–8 | Option: keep the kick and strip the harmony (a "harmonic release") |
| Piano | 16 | 8 | Piano exposed, vocal feature, big drop |
| Afro | 16–32 | 8–16 | Percussion continues; add a layer every 8 bars |
| UK garage | 8 | 4–8 | Thin the 2-step drums instead of muting them; vocal-led |
| Acid | 8–16, optional | — | The main arc is a 16–64-bar cutoff and resonance ride ([06](06_synth_sound.md)) |
| Tech | 8 | 8 | The drop is the groove and bass returning |

The default "big" routine is 16 + 16 bars (about 61 s at 125 BPM), matching the 62–63 s house stimuli above. These are proposals built from the evidence, not measured norms.

### A3. An eight-bar build that actually builds

Bars counted within the build:

| Bars | Drums | Filter and FX | Level |
|---|---|---|---|
| 1–4 | Clap or snare on quarters | High-pass on music and drums sweeps 20 → ~150 Hz; noise riser starts and climbs +12 semitones over all 8 bars | Start 3–4 dB below the hook |
| 5–6 | Eighths | | Rising |
| 7 | Sixteenths | | Rising |
| 8 | Sixteenths with a velocity ramp and pitch rise | High-pass to 250–400 Hz on everything except the riser; **no sub energy in the last 2 bars** | ≈ +6 dB ramp; peak just before the gap |

Then a **pre-drop gap**, chosen per track by a seeded weighted draw:

- the silent last beat (today's behaviour);
- a half-bar gap with reverb returns cut (MusicRadar, L);
- a roll that stops on beat 2.4 (Attack's snare-roll set, L);
- a tresillo or five-hit figure (Grosz; Solberg & Dibben);
- a vocal pickup whose last word lands on the drop ("Ladykiller" in Solberg & Dibben; see [07](07_vocals.md) V4);
- a delayed downbeat: bass and impact on beat 1, the full groove from beat 2 ("Icarus").

Houser already narrows the stereo image through the build and drops the whole mix, effect tails included, to about 8% on the last beat ([engine.js](../../src/audio/engine.js) `tension`, `breath`). Keep that. What's new is the rising level, the high-pass sweep that removes the sub, and the rotating gap. The existing three build "flavours" (roll, conga exchange, climbing chord tones) stay as the drum-layer choice.

### A4. Drop rules

1. **Kick and sub return together on beat 1** after a pre-drop with no low end. This maximises low-band and broadband spectral flux, the measure most associated with the drop response.
2. **At least one element absent for the previous 16 bars:** a new bass variation, a percussion loop, a vocal chop ([07](07_vocals.md) V5), a new voicing, or the full hook held back from the Hook section ([05](05_harmony_bass_melody.md) H6).
3. **Hold one element back** until drop bar 9 ("Running" adds one element 8 bars after the drop; M).
4. **Keep the core for 16–32 bars** before the next reduction.
5. **The second drop of an idea gets more:** an extra layer, a busier bass or an octave-up vocal double. Not a key change: house doesn't modulate ([05](05_harmony_bass_melody.md)).
6. **Measure it:** spectral flux 0–100 Hz and broadband, 2 bars after the drop versus 2 bars before. Count new channels at each drop. Neither metric exists yet; add both to `baseline_score.cjs` and `baseline_audio.cjs`.

### A5. A fill hierarchy

| Every | Fill |
|---|---|
| 4 bars | Micro: a ghost hat, a single percussion hit, an open hat at the bar end |
| 8 bars | A 1–2-beat percussion or tom fill, or hats out in bar 7, plus a crash into the next downbeat |
| 16 bars | A 1-bar fill, or the kick out for the last 1–2 beats, plus a short sweep; change one layer |
| 32 bars | A section change |

Intensity should scale a fill's size and loudness, not decide whether there's a fill at all. This replaces the single `intensity > 0.68` gate ([score.js:393](../../src/music/score.js)). Calm presets get fills too, just softer. Producer guidance says practically every phrase end should carry some transition (EDMProd, L). Seed the choice so consecutive phrase ends don't repeat.

### A6. An energy curve that moves the mix

Today `tone`, `echo`, `space` and `width` only move when the user or Auto DJ moves them ([engine.js:224](../../src/audio/engine.js)). Add a per-track energy curve, planned at the section level, that drives:

- keyboard filter cutoff (with the per-voice filters in [06](06_synth_sound.md) S1);
- hat density and open-hat decay ([04](04_drums_and_groove.md));
- reverb send and width;
- the build's high-pass and level.

Acid House should use this as its main arc: 16–64-bar filter and resonance rides on the bass.

### A7. Auto DJ transitions

| Today | Proposed |
|---|---|
| 4 bars on a shared drum bed | 16 bars by default, 8 for energy jumps, 32 for Deep and Afro |
| Incoming kit and key arrive late | The incoming track starts at its own bar 1 (its staged intro) on the outgoing track's phrase boundary |
| — | Incoming highs and percussion first. **Swap the bass on the downbeat of bar 9 with a handoff of at most 1 bar; never two basslines at once** (NI and Digital DJ Tips, L) |
| Tempo glide | Keep changes within 5%: 86% of DJ tempo adjustments are under 5% (Kim et al., H) |

Harmonic mixing has weak evidence: in Essential Mix sets, track order followed timbre, tempo and loudness, not key ([ISMIR 2013](https://archives.ismir.net/ismir2013/paper/000210.pdf), M). Keep the existing circle-of-fifths weighting in `plan_set` as a tiebreaker, not a priority.

## How to test

- **Automatic checks:**
  - Section boundaries on multiples of 8 bars.
  - Drop spectral flux and new-channel count.
  - Build loudness slope: it should rise.
  - Zero bars with two basslines during transitions.
  - Longest kickless stretch per style.
- **External structure detection:** run a cue-point detector (CUE-DETR from the EDM-CUE paper) on renders, and check that it finds the intended boundaries.
- **Blind listening** ([08](08_evaluation.md)):
  - 8-bar vs 16 + 16-bar breaks.
  - Each pre-drop variant.
  - 4- vs 16-bar transitions.
  - Repeat over 10 minutes to catch fatigue: more variety can also mean less identity.
