# 04 · Drums and groove

[Index](README.md)

Confidence tags: **H** = academic or primary source; **M** = trade press, clone manual or secondary description; **L** = blog or forum.

## What Houser does today

- **Sound:** each drum is synthesized once at startup into a single buffer ([drums.js](../../src/audio/drums.js); 13.5 s of audio, 2.6 MB, built in 75–90 ms on an M4 Pro). Every hit replays that buffer. Only level and a ±1–2% playback rate vary. Velocity scales volume only.
- **Kick:** tuned by kit (47, 51, 53 or 55 Hz), not by key. In half the presets it lands 2–6 semitones from both the tonic and the fifth ([01](01_baseline.md)).
- **Swing:** a fixed delay in milliseconds on every odd sixteenth (`s.swing/1000`, [score.js:389](../../src/music/score.js)). That works out to 51–64% across the presets and shifts whenever tempo changes.
- **Timing and dynamics:** a random jitter per hit (`human()`) and a random ±5% level variation (`variation()`).

## Groove

### What the research says

- **Swing is a ratio.** Roger Linn: 50% is straight, 54% is "straight sixteenths with just a little bit of swing", 58% "very loose and natural", 66% triplet ([Attack interview](https://www.attackmagazine.com/features/interview/roger-linn-swing-groove-magic-mpc-timing/), H). At 125 BPM, 54% delays the second sixteenth by 9.6 ms and 58% by 19.2 ms. A fixed-ms delay changes the feel at every tempo.
- **Typical values:**
  - Canonical breakbeats: a median of about 54.5% (Frane 2017, M, abstract only).
  - House: 55–60%.
  - Garage and 2-step: 60–65%.
  - Chugging tech house: up to 60–75%.

  The last three come from Attack tutorials, whose conventions are inconsistent (L–M).
- **Random jitter doesn't help.** Linn has "never found" random timing to do much good; swing plus dynamics carry the groove (H). Quantized versions were rated as high as or higher than human timing, and even 25 ms displacements lowered ratings (Frühauf, Kopiez & Platz 2013; Davies et al. 2013; M). Ratings stayed high from quantized to natural and fell when deviations were exaggerated, with optima near 60% of natural deviation ([Senn et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221), H).
- **If there's variation, it should be correlated.** Listeners significantly preferred long-range-correlated (1/f) timing fluctuations over the white-noise "humanize" used in software ([Hennig et al. 2011](https://doi.org/10.1371/journal.pone.0026457), H). A studio drummer's hi-hat had 8.7 ms timing SD, with timing and amplitude both long-range correlated beyond 5–8 s ([Räsänen et al. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4454559), H).
- **EDM sits on the grid.** Felt push and pull comes from sidechain release reshaping the attacks of ducked sounds, which pushes the upstroke later (Brøvig-Hanssen et al., [MTO](https://www.mtosmt.org/ojs/index.php/mto/article/view/622/67), M). Slow attacks and long sounds are perceived later ([Danielsen et al. 2019](https://jyx.jyu.fi/handle/123456789/63979), H).
- **Bass slightly ahead of drums** was preferred to the reverse, though on-grid was generally best ([Skaansar et al. 2019](https://duo.uio.no/handle/10852/75828), M). Most listeners can't identify asynchronies of 30 ms or less (Butterfield 2010, M).
- **Syncopation has a sweet spot:** wanting to move and pleasure peak at medium syncopation, with a steady eighth-note hat (Witek et al. 2014, H).

### Proposals

**G1. Store swing as a percentage per lane.** Convert to milliseconds from the current tempo, so DJ tempo glides keep the feel. Kick and clap fall on eighth positions, so swing never moves them.

| Style | Hats | Shaker / percussion | Today (fixed ms → %) |
|---|---|---|---|
| Deep / Piano | 54–58% | 55–58% | 56.9 / 54.2 |
| Tech | 55–60% | 55–60% | 55.2 |
| Afro | 54–58% | 58–62% | 53.6 |
| UK garage | 60–66% | 60–66% | 63.7 |
| Acid | 50–56% (no source) | 50–56% | 52.9 |

The presets already land in roughly the right ranges at their native tempo. The gain is consistency across tempos, plus per-lane control.

**G2. Replace white-noise "humanize" with systematic offsets and 1/f drift.** These are A/B ranges, not settled values:

| Lane | Static offset | Jitter |
|---|---|---|
| Kick | 0 ms | none |
| Clap | 0 to +4 ms per track | none |
| Hats, shakers | per-position offsets within ±3 ms | 1/f, SD 2–4 ms (≈40% of a human drummer's, scaled down for grid-tight EDM) |
| Bass | 0 to −3 ms (slightly ahead) | none |
| Slow-attack pads and stabs | 0–10 ms early, or a shorter attack | none |

A 1/f sequence is cheap: sum a few one-pole-filtered noise sources at octave-spaced rates (Voss–McCartney), advanced once per hit. Seed it from the articulation stream (`touch`) so the score stays deterministic.

**G3. Velocity from position, not noise.** Replace `variation()` with a fixed table by sixteenth position:

| Position | Velocity |
|---|---:|
| Beat | 0.85 |
| "e" | 0.55 |
| "&" (open hat) | 1.0 |
| "a" | 0.65 |

Add ≤ ±3% 1/f drift and a +3–5% lift in bars 4 and 8. Räsänen's hi-hat accent pattern (high–low–medium–low–very high–low–medium–low) is a good second template. One Attack tutorial makes the 4th and 12th hat hits 20–30% softer than the 3rd and 11th (L).

## Drum sound

### What the research says

- **Round robin:** at least 3 samples per sound, never the same one twice in a row (XLN Audio's Lars Erlandsson in [Future Music](https://www.pressreader.com/australia/future-music-9629/20160114/283841507414196), M). A predictable cycle sounds almost as mechanical as one sample; use lengths unrelated to the bar, or random without repeats (KVR, L).
- **Velocity changes timbre.** On snare drums, listeners distinguished strike velocities by timbre alone: attack, decay, fundamental and brightness all differed ([Cheshire, Stables & Hockman, AES 2020](https://www.aes.org/e-lib/browse.cfm?elib=20799), H).
- **Accents on drum machines change shape, not just level:**
  - 909 kick: accent changes the attack and decay of the amplitude envelope ([SOS Synth Secrets](https://www.soundonsound.com/techniques/practical-bass-drum-synthesis), H).
  - 909 snare: accent shifts the tone/noise balance (Tiptop SD909 manual, M).
  - 808: accent enlarges the click.
- **909 cymbals and hats are 6-bit samples** with a Decay knob per voice, applied at playback ([MusicRadar](https://www.musicradar.com/how-to/anatomy-of-a-roland-tr-909-the-classic-drum-machines-features-explained), M). Houser can copy that cheaply with a playback envelope. (The six square oscillators belong to the 808, not the 909.)
- **Kick tuning:** many kicks have their fundamental below 60 Hz ([Ableton](https://www.ableton.com/en/blog/drop-it-kick-electronic-music/), M). The median long 808 sits at 49.5 Hz with only about one semitone of initial sweep ([arXiv 2502.07524](https://arxiv.org/html/2502.07524v1), H). Sound On Sound says a clashing kick is safest tuned to the key note ([SOS](https://www.soundonsound.com/sound-advice/q-how-do-tune-my-kick-drum-samples-fit-my-song), H/M). Others call it subjective (L).

### Proposals

**D1. Velocity → timbre and decay.** Add a one-pole low-pass per drum voice, set from the hit level (under 2 ns per voice, no memory):

| Level | Gain | Hat and clap cutoff | Decay |
|---|---|---|---|
| Light | −6 dB | ≈ 6 kHz | × 0.85 |
| Normal | 0 dB | open | × 1.0 |
| Accent | +2–3 dB | open | × 1.1–1.2 |

Apply decay as a playback envelope multiplier. Expose **open-hat decay** (τ 40–400 ms) as an arrangement parameter to ride over 8–16 bars ([03](03_arrangement_and_drops.md) A6). The parallel [research/astra/groove](../astra/groove/README.md) study is exploring when a closed hat chokes the open one, which pairs naturally with decay automation.

**D2. Round robin: 4 variants per percussive hit,** random without immediate repeats.

- Re-seed the existing xorshift for each variant, and jitter modal frequencies ±0.5–1%, decays ±5%, click level ±10% and clap tap times ±1 ms.
- Cost: about +5.2 MB of Float32 (+2.6 MB as Int16), and about +240 ms of build time on a desktop by linear scaling.
- Build variants lazily or in idle chunks after the first bar, so startup isn't delayed. Choose the variant from the articulation stream so renders stay deterministic.

**D3. Kick follows the key.** Rebuild the kick so its sweep ends on the tonic, or on the fifth if nearer, within about 44–62 Hz: F1 43.7, G1 49.0, A1 55.0, B1 61.7 Hz. A kick takes well under 30 ms to synthesize. **Test against pitch-dependent cancellation first:** the low-end study in [research/astra/low-end](../astra/low_end/README.md) showed that kick and bass phase interacts differently per pitch, and aligning the kick to the bass root makes that interaction systematic. Measure low-band energy in the first 160 ms after the kick for every key before switching it on.

**D4. A clap and snare that follow accents.** Shift the snare's noise/tone balance with velocity (909 behaviour). Vary the clap's tap spacing slightly per variant: the 909 and 808 differ mainly in burst count and speed (KVR, L). Houser's tap tables already follow the 8–12 ms pattern described in the literature.

**D5. Samples remain optional.** For users who want real 909 cymbals, the existing local sample loader ([samples.js](../../src/audio/samples.js)) is the right path.

- [VCSL](https://github.com/sgossner/VCSL) is CC0, but large: 20–75 MB per instrument.
- Freesound's CC0 "909" packs need checking file by file, since some are rendered from ReBirth or plugins.
- Commercial "royalty-free" packs forbid redistribution and can't be bundled.

## How to test

- **Score and render checks:**
  - Measured swing percentage stays constant across 112–132 BPM.
  - Per-lane timing SD, with a DFA exponent of about 0.6–0.8 for long-range correlation.
  - Spread of spectral centroid and decay across hats in one phrase (should widen).
  - Low-band energy after the kick, per key.
- **Blind listening** ([08](08_evaluation.md)):
  - Fixed-ms vs percent swing at 118 and 130 BPM.
  - No jitter vs white vs 1/f.
  - One buffer vs 4 variants on an 8-bar hats-and-percussion solo, then in the full mix.
