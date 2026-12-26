# What would make Houser's music world class

Research notes, 13 December 2026, against revision `36c8cd4`. Nothing in the player was changed; this folder holds documents, the probe scripts behind them, and their output.

## The answer

**Three changes would improve the music most, in this order:**

1. **Give every track an energy arc and a drop that reveals something.** Today the first drop measures within 0.3 dB of bar 1 in all 48 renders tested, and 100% of its lead, bass and chord notes repeat the hook. The build gets quieter, not louder. This is planning inside `score.js`, needs no new audio code, and is where the research on drops is strongest. → [02_arrangement_and_drops.md](02_arrangement_and_drops.md)
2. **Make the pitched instruments bright and moving.** Every chord, lead and pad stem is centred below 900 Hz with 0–1.4% of its energy above 6 kHz, and no voice except the acid bass has a filter. A per-voice filter with an envelope, fuller wavetables and a chorus would change the character of every preset. Processing headroom is not a constraint: the engine uses under 2% of the audio budget on the test machine. → [03_sound_design.md](03_sound_design.md)
3. **Rebalance the mix and build a real drum bus and output stage.** The drop sits near −12 LUFS with an 11 dB crest, about 3 dB quieter and 2–3 dB peakier than released house, and the limiter is nearly idle. The low end outweighs the mids by about 9 dB more (2–13 dB across presets) than the average chart-single spectrum. → [04_mix_and_master.md](04_mix_and_master.md)

After those: a longer, mono-safe reverb; a vocal chain and a hook that lands on the drop; pushed chords and two-bar riffs; vocal chops; percussion identity and fills; longer hand-overs between tracks.

## What to trust

- **I cannot hear.** Everything here comes from measuring renders, reading the code and published sources. The ranking is my judgement of that evidence, not a listening result.
- **No released house record was measured.** Reference numbers are from published datasets (chart singles, store previews) and practitioner articles. Run `scripts/reference.cjs` on a few records you admire before fixing any target; see [08_verification.md](08_verification.md).
- **One earlier estimate of mine was wrong.** I first said the top end was dull. The fuller measurement shows the hats are bright enough; the thin region is 500 Hz to 6 kHz, where the instruments and voice sit.
- **This builds on the existing study.** [docs/music_study.md](../../docs/music_study.md) already found the lead repeating through the breakdown and playing over the singer. Those findings stand and are extended in [1.2](01_measurements.md#12-the-same-notes-return).

## Headline numbers

| Finding | Houser today | Reference or target | Detail |
| --- | --- | --- | --- |
| First drop against the opening groove | +0.1 dB median (−0.3 to +0.2) | Maximum of the track at the drop | [1.1](01_measurements.md#11-sections-are-indistinguishable) |
| Notes in the drop that repeat the hook | 100% in all 12 presets | New material at the drop | [1.2](01_measurements.md#12-the-same-notes-return) |
| Build: last bar against first break bar | −2.2 dB median (−12.2 to +0.6) | A gradual rise | [1.1](01_measurements.md#11-sections-are-indistinguishable) |
| Chord and lead energy above 6 kHz | 0–1.4% | Several percent (provisional) | [1.5](01_measurements.md#15-where-the-mids-went-stems) |
| Drop loudness | −11.9 LUFS median | House −9.2, tech house −8.9, deep house −10.3 | [1.3](01_measurements.md#13-loudness-and-the-output-stage) |
| Limiter work on a kick | 0.0–1.2 dB | 1–3 dB after a clipper | [1.3](01_measurements.md#13-loudness-and-the-output-stage) |
| 63 Hz against 1 kHz | +10 to +21 dB | About +8 dB for the chart average | [1.4](01_measurements.md#14-spectrum) |
| Reverb left/right correlation | −0.68 | Near 0 | [1.6](01_measurements.md#16-reverb) |
| Longest reverb the structure supports | About 1.1 s | 3–4 s for breakdowns | [1.6](01_measurements.md#16-reverb) |
| Width, hard styles | −25 dB side/mid | No published norm | [1.5](01_measurements.md#15-where-the-mids-went-stems) |
| Vocal ending on the drop downbeat | 0% in nine presets | Half or more | [1.8](01_measurements.md#18-vocals) |
| Clip-to-clip vocal level spread | 6 dB | Under 3 dB in the mix | [1.8](01_measurements.md#18-vocals) |
| Chord changes off the bar line | 0 in 20,736 bars | Pushed chords are a house signature | [7](07_harmony_and_melody.md) |
| Auto DJ overlap between tracks | None; 4-bar change | 16 bars or more with a bass swap | [1.9](01_measurements.md#19-auto-dj-hand-over) |
| CPU per audio block (M4 Pro, Node) | 0.05 ms of 2.67 ms | Room for all of the above | [1.10](01_measurements.md#110-processing-headroom) |

## Ranked plan

Size: S is under a day of focused work, M a few days, L a week or more. These are rough.

| Rank | Change | Why it ranks here | Size | Where |
| ---: | --- | --- | --- | --- |
| 1 | Energy plan per track; quieter opening; layers enter every 4–8 bars (A1) | Largest measured gap; peer-reviewed support | M | `score.js` |
| 2 | Reserve one idea for the first drop; vary later drops (A2, A3) | Turns the drop from a return into an arrival | S | `score.js` |
| 3 | A build that rises: louder roll, four-bar risers, high-pass sweep, shortening loop (A4, A6) | Build currently falls; cheap to fix | S–M | `score.js`, `engine.js`, `drums.js` |
| 4 | Filter and envelope on every pitched voice; fuller wavetables (S1, S2) | Removes the static, dull timbre in every preset | M | `synth.js` |
| 5 | Chorus on chords and pads; three-way unison with width (S3, S4) | Depth and movement for little cost | S | `synth.js`, `engine.js` |
| 6 | New reverb: long, dense, decorrelated, ducked (M5) | Breakdowns and vocals need a tail; fixes mono collapse | M | `engine.js` |
| 7 | Drum bus with kick saturation and parallel compression (M2) | Density without limiter pumping | S–M | `engine.js` |
| 8 | Output stage: glue compressor, clipper, look-ahead limiter; per-style loudness (M3) | Closes the 3 dB loudness and crest gap | M | `engine.js` |
| 9 | Rebalance stems against reference records (M1, M4) | Fills the thin middle; needs ears | S code, listening | `presets.js`, `score.js` |
| 10 | Vocal chain: clip levelling, compressor, de-esser, presence, double (V1, V2) | The singer is unprocessed today | M | `vocals.js`, `engine.js`, `tools/sounds/recordings.py` |
| 11 | Hook lands on the drop downbeat (V3) | A defining move of vocal house, absent today | S–M | `vocals.js`, `tools/sounds/recordings.py` |
| 12 | Pushed chords and two-bar riffs with a top line (H1, H2) | Cheapest gain in the writing | S, M | `score.js` |
| 13 | Leads that develop; register plan; bass with approach notes and riffs (H4, H5) | Less "generated" over a long set | M | `score.js` |
| 14 | Vocal chops and stutter builds (V4, V5) | Modern house signature; gives later drops a new idea | M–L | `vocals.js`, `tools/sounds/recordings.py` |
| 15 | Percussion identity per track; fill vocabulary; timing by rule, not chance (G1–G5) | Refinements to the strongest area | S–M | `score.js`, `presets.js` |
| 16 | Kick click, knock and optional tuning; stereo claps; hat variants (S7, S8) | Small-speaker translation and width | S | `drums.js` |
| 17 | Longer Auto DJ hand-overs; later a true two-deck blend (A8) | Closer to a real set; the two-deck form is the largest refactor | M, L | `score.js`, `engine.js`, `dj.js` |
| 18 | FM bass voice; formant-preserving vocal pitch change; more vocal material (S6, V7, V8) | Worth doing once the rest is in | M–L | `synth.js`, `studio.js` |

### Suggested order of work

| Phase | Contents | Why together |
| --- | --- | --- |
| 0 | Measure three to five reference records; fix targets | Everything else is judged against them |
| 1 | Ranks 1–3, plus pushed chords (H1) and named drum layers (G3) | All are score edits, testable with the existing A/B reel tool, no DSP risk |
| 2 | Ranks 4–6 | New sound; rebalancing before this would be wasted |
| 3 | Ranks 7–10 | Mix and loudness, tuned to the new sounds |
| 4 | Ranks 11–15 | Writing and vocal arrangement |
| 5 | Ranks 16–18 | Polish and large refactors |

## Contents

| File | What it covers |
| --- | --- |
| [01_measurements.md](01_measurements.md) | The baseline: sections, notes, loudness, spectrum, stems, reverb, drums, vocals, hand-overs, CPU |
| [02_arrangement_and_drops.md](02_arrangement_and_drops.md) | Energy plan, reveals, builds, breakdowns, fills, hand-overs |
| [03_sound_design.md](03_sound_design.md) | Voice filters, wavetables, unison, chorus, bass, kicks, claps, hats |
| [04_mix_and_master.md](04_mix_and_master.md) | Balance, drum bus, output stage, width, reverb, delay, sidechain |
| [05_vocals.md](05_vocals.md) | Vocal chain, doubling, hook on the drop, chops, stutters, pitch, material |
| [06_groove_and_drums.md](06_groove_and_drums.md) | Swing, timing, dynamics, percussion identity, fills |
| [07_harmony_and_melody.md](07_harmony_and_melody.md) | Chord pushes, riffs, vocabulary, lead development, bass lines |
| [08_verification.md](08_verification.md) | Reference records, targets, listening protocol, tests, open uncertainties |
| [references.md](references.md) | Sources, grouped by how far they can be trusted |
| [scripts/](scripts/) | Twelve read-only probes and a shared helper |
| [data/](data/) | Their output as CSV |

## Reproduce

Run from the repository root with Node 20 or newer. Loudness figures need FFmpeg.

```bash
node research/fable/scripts/sections.cjs > research/fable/data/sections.csv 2> research/fable/data/summary.csv
```

```bash
node research/fable/scripts/score.cjs
```

| Script | Measures | Time |
| --- | --- | --- |
| `sections.cjs` | Level, bands, width, loudness per section, 12 presets × 4 seeds | About 3 min |
| `score.cjs` | Note events: layers, reuse, bass and lead habits, timing | About 30 s |
| `stems.cjs` | Each mixer channel soloed over the first drop | About 1 min |
| `tilt.cjs` | Long-term spectrum and slopes | About 30 s |
| `space.cjs` | Reverb impulse responses | Seconds |
| `master.cjs` | Output-stage gain reduction | About 30 s |
| `drums.cjs` | One-shot spectra, kick pitch and tuning | Seconds |
| `vocals.cjs` | Recording bank statistics and arranger usage | About 20 s |
| `vocal_level.cjs` | Voice against backing while singing | About 40 s |
| `transition.cjs` | An Auto DJ track change bar by bar | Seconds |
| `perf.cjs` | Render speed and peak voices | About 30 s |
| `reference.cjs` | Any audio file, same yardstick | Seconds per file |

The scripts load the shipped sources through [tools/core.cjs](../../tools/core.cjs) and never write outside this folder. `master.cjs` removes the limiter in memory only, to compare with and without it, and stops with an error if those two lines of `engine.js` change.
