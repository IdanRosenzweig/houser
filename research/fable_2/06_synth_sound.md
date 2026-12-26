# 06 · Synth sound: filters, movement and the house staples

[Index](README.md) · Benchmark: [scripts/dsp_bench.cjs](scripts/dsp_bench.cjs)

## The gap

Every pitched instrument in [synth.js](../../src/audio/synth.js) is three wavetable layers: a body, a slightly detuned second layer and a bright attack layer that fades out. That fade is a fixed approximation of a filter sweep. Only the Acid bass has a real resonant filter ([synth.js:209](../../src/audio/synth.js)). Nothing modulates timbre over time: no filter envelope that responds to velocity, no LFO, no unison and no chorus.

Most classic house keyboard and bass sounds are defined by exactly what's missing: a resonant low-pass that opens on the attack and closes as the note decays, with velocity setting how far it opens.

- Attack Magazine's Bazille house-chord patch uses a filter envelope with fast attack, medium-to-low decay, no sustain and short release ([Attack](https://www.attackmagazine.com/technique/synth-secrets/old-school-house-chords-with-u-he-bazille/), medium confidence).
- Stab recipes use a 12 dB low-pass around 150–411 Hz with full envelope amount ([MusicRadar](https://musicradar.com/how-to/rave-chord-stab), [Attack](https://www.attackmagazine.com/technique/synth-secrets/old-school-house-chords-with-u-he-bazille/), medium).

## Cost: it's affordable

Measured in V8 on an Apple M4 Pro (Node 26), in nanoseconds per voice per sample. At 48 kHz one sample frame allows 20.8 µs.

| Kernel | ns |
|---|---:|
| Today's 3-layer wavetable voice | 3.4 |
| TPT state-variable filter, coefficient updated every 16 samples | 6.0 |
| TPT state-variable filter, `Math.tan` every sample | 11.1 |
| 4-pole zero-delay ladder, linear | 15.9 |
| Same ladder with rational-tanh saturation | 26.6 |
| Same ladder with `Math.tanh` | 45.0 (avoid) |
| Band-limited saw, PolyBLEP | 1.2 |
| 7-voice supersaw from wavetables | 10.3 |
| Stereo 2-tap chorus, per bus | 7.0 |

A state-variable filter on all 64 voices adds about 0.4 µs per frame, around 2% of one desktop core. **Phones are unmeasured.** Run `dsp_bench.cjs` on a mid-range Android before committing; expect several times slower.

## Proposals, in priority order

### S1. Per-voice resonant low-pass with velocity

Applies to Stab, Pluck, Saw, Brass, Pad, Strings, Organ (keys) and every bass patch except Acid.

- **Filter:** a TPT/ZDF state-variable low-pass ([Zavalishin, *The Art of VA Filter Design*](https://www.native-instruments.com/fileadmin/ni_media/downloads/pdf/VAFilterDesign_2.1.0.pdf), high confidence), with its coefficient updated every 16 samples.
- **Envelope:** instant attack and no sustain. Decay 80–250 ms for stabs and plucks, 1–3 s for pads.
- **Range:** base cutoff 300–800 Hz, opened by +2 to +4 octaves. Velocity (the existing `accent` value) scales the opening by ±1 octave. Q 0.7–1.5.
- **Tie it to the mix:** feed the existing `tone` control into the base cutoff, so a single control can move the whole keyboard section. That gives arrangement automation something musical to move ([03](03_arrangement_and_drops.md)).
- **Replace the fake sweep:** keep the bright attack layer for tines, piano and mallets, whose real attack *is* a separate component. Drop it for the filtered patches.

These starting values are not from a source. Tune them by A/B.

### S2. Chorus on the chord and pad bus

The Roland Juno chorus is the sound of countless deep house pads. Measurements of the Juno-60 ([Florian Anwander](http://www.florian-anwander.de/roland_string_choruses/), medium):

- Mode I: 0.5 Hz triangle LFO. Mode II: 0.8 Hz. Two delay lines driven by one LFO, inverted between left and right, with dry and wet mixed 1:1.
- An emulator uses 3.5 ms center delay with ±0.5 ms (I) and ±1.1 ms (II) of modulation ([KR-106 notes](https://raw.githubusercontent.com/kayrockscreenprinting/ultramaster_kr106/main/docs/DSP_ARCHITECTURE.md), low confidence: emulator values, unsourced).

Add a one-pole low-pass of about 8–10 kHz on the wet signal. The chorus partly cancels in mono, which suits the existing mono-safe design of `make_space`. Check the README's mono-change figure (≤ 0.4 dB today) after adding it.

### S3. A real 303 for Acid House

Houser's acid voice is already close: a resonant SVF, accent envelope and a 21 ms slide that matches the 303's roughly 22 ms RC slide ([KVR Open303 thread](https://www.kvraudio.com/forum/viewtopic.php?p=7446365), low confidence). Robin Whittle's circuit analysis ([303 unique](https://www.firstpr.com.au/rwi/dfish/303-unique.html), high) gives what's still missing:

- **Accent shortens the filter-envelope decay** to its minimum and boosts the VCA, with about 1.5 ms smoothing.
- **Accents ratchet.** The accent-sweep capacitor charges with τ ≈ 147 ms and doesn't fully discharge, so consecutive accents climb higher, more so at high resonance. That's the "screaming" acid line, and it's free to implement.
- **Diode ladder:** 4-pole, with interacting stages, and high-passed at low frequencies. A 4-pole ZDF ladder with rational-tanh saturation costs 27 ns. Only one or two acid voices play at once.

The parallel [research/astra/timbre](../astra/timbre/README.md) study (another session, same repo) found that most of the measured brightness change in acid lines comes from the filter, not from note levels. That's consistent with prioritizing the accent and filter behaviour.

### S4. New and corrected patches

| Patch | Recipe | Cost |
|---|---|---|
| Unison saw ("supersaw") | Seven saws using Szabo's detune curve, at detune 0.25–0.5 (outer saws about ±9–18 cents), random start phases, high-pass at the fundamental ([SuperCollider port of Szabo 2010](https://gist.github.com/audionerd/fe50790b7601cba65ddd855caffb05ad), medium) | ≈10 ns |
| Reese bass | Two saws ±0.3 semitones, low-pass around 650 Hz, slow filter movement, plus a separate sine sub ([Native Instruments](https://www.native-instruments.com/blogs/blog/reese-bass), medium) | ≈15 ns |
| M1-style organ bass | Triangle or saw at 32', square at 4', triangle at 8'. Filter envelope: fastest attack, half decay, no sustain ([MusicRadar](https://www.musicradar.com/tuition/tech/how-to-create-a-korg-m1-style-organ-bass-sound-642650), medium) | ≈10 ns |
| Rhodes (Tines) | Add a velocity-driven polynomial "pickup" curve. Harder notes then gain bell and bark through the nonlinearity, as on the real instrument ([NIME 2011](https://zenodo.org/records/1178161/files/nime2011_014.pdf), [DAFx-18](https://www.dafx.de/paper-archive/2018/papers/DAFx2018_paper_39.pdf), high) | ≈1 ns |

The Korg M1 "Organ 2" preset (the piano house organ) has no published technical teardown. Build it by ear against references.

### S5. Per-voice analog drift

Set fixed random offsets at note-on: pitch ±3 cents, cutoff ±5%, envelope ±8%, level ±0.5 dB. These are an emulator's values (KR-106 notes, low confidence). Chords then stop sounding like identical copies of one oscillator. Zero per-sample cost.

## How to test

1. Feature-flag each proposal and render the frozen panel from [08_evaluation.md](08_evaluation.md).
2. Objective checks:
   - Spectral-centroid range across a phrase (should widen).
   - Accented vs unaccented centroid difference.
   - Peak polyphony, dropped voices and render speed.
3. Blind, loudness-matched A/B on 8-bar loops: chords and bass solo, then full mix.
4. Measure AudioWorklet render time per 128-sample block on a phone before enabling filters by default.
