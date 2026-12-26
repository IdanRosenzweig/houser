# 3. Sound design

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**The pitched instruments are the most "synthetic" part of the sound, and the cause is measurable: every chord, lead and pad stem is centred below 900 Hz with 0–1.4% of its energy above 6 kHz, and nothing about a note changes after its attack except volume.** Giving voices a filter that moves, a wider spectrum and some stereo depth is the second change I would make. There is ample processing headroom for it ([1.10](01_measurements.md#110-processing-headroom)).

## How a voice works today

From [synth.js](../../src/audio/synth.js): each note reads three wavetables (a body, a detuned second layer and a brighter "attack" layer) and multiplies them by decaying levels. The tables are fixed sums of 1 to 19 harmonics for the keyboard sounds, up to 96 for the saw.

| Property | Today | Consequence |
| --- | --- | --- |
| Spectrum over time | Fixed per layer; only layer volumes decay | No sweep, no "wow", no pluck that closes |
| Filter | Only the Acid bass has one | Chord stabs cannot open with energy or accent |
| Highest partial of a piano note at middle C | About 5 kHz (19 harmonics) | Nothing above 6 kHz ([1.5](01_measurements.md#15-where-the-mids-went-stems)) |
| Unison | Two layers a few cents apart, same pan | Narrow, static |
| Modulation | Vibrato on flute, pad, strings | No filter or width movement |
| Velocity | Scales the bright layer | Subtle |
| Saturation | None outside Acid | Bass has no upper harmonics for small speakers |

## Proposals

### S1. A filter and envelope on every pitched voice

Use the trapezoidal state-variable filter (Simper, Cytomic). It is five multiplies per sample, stays stable under fast modulation, and is the same family as the Acid filter already in the engine.

```
g = tan(pi * fc / fs);  k = 1/Q
a1 = 1/(1 + g*(g + k));  a2 = g*a1;  a3 = g*a2
v3 = in - ic2;  v1 = a1*ic1 + a2*v3;  v2 = ic2 + a2*ic1 + a3*v3
ic1 = 2*v1 - ic1;  ic2 = 2*v2 - ic2        low = v2, band = v1
```

Recompute `g` every 16–32 samples, not per sample. Add four fields to each patch: base cutoff, envelope amount in octaves, envelope decay, resonance. Starting points (my own, no canonical source):

| Patch family | Base cutoff | Envelope | Decay | Q | Key tracking |
| --- | --- | --- | --- | --- | --- |
| Chord stab | 300–600 Hz | +3 to +4 octaves | 300–600 ms | 1–1.5 | 50% |
| Pluck, wood, glass | 400–800 Hz | +4 to +5 octaves | 80–250 ms | 0.7–1 | 60% |
| Brass, saw lead | 500 Hz | +3 octaves, 15 ms attack | sustain 30% | 1–2 | 50% |
| Pad | 600–1,200 Hz | slow LFO ±1 octave at 0.1–0.3 Hz | none | 0.7 | 30% |
| Bass (velvet, rubber, pick) | 150–300 Hz | +2 to +3 octaves | 120–200 ms | 1 | 30% |

Map the existing controls onto it: note accent and section energy raise the envelope amount; the Tone knob raises base cutoff; the build opens base cutoff over its four bars. This replaces the single low-pass that `engine.js` now applies to the whole keys group.

### S2. Brighter sources

The filter needs something to reveal. Extend the tables so the unfiltered sound reaches 10 kHz or more at middle C:

- Piano: 40 or more harmonics for the body, and a short noise-and-click hammer layer in place of the 19-harmonic "hammer" table. Real piano strings are slightly inharmonic, which a harmonic table cannot do; two tables detuned against each other in the top octaves is a cheap approximation.
- Organ: the classic house organ (Korg M1 "Organ 2") is a looped, static sample with its attack cut off, plus a click. A static table with a few strong upper drawbars and a click layer is the right model.
- Stab: a full saw or pulse stack through S1, in place of the brass table.

Then judge by measurement: chord and lead stems should move from 0–1% to several percent of energy above 6 kHz, and their centre from 360–850 Hz towards 1–2 kHz when the filter is open.

### S3. Unison with width

For the saw lead, stab and pad, read the same table three times: centre, and two sides at roughly ±8 to ±15 cents with random start phases, panned left and right. Szabo's analysis of the Roland supersaw gives the full seven-oscillator recipe if a bigger sound is wanted: side detunes of about ±2%, ±6.3% and ±11% scaled by a detune curve, free-running phases, and a high-pass at the fundamental. Three readers cost about the same as today's three layers.

### S4. A chorus on the keys

One short modulated delay gives deep-house chords and pads their movement. Measured values from the Juno-60:

| Mode | LFO | Delay sweep |
| --- | --- | --- |
| I | 0.513 Hz triangle | 1.66–5.35 ms |
| II | 0.863 Hz triangle | 1.66–5.35 ms |

The right channel uses the inverted LFO, and the wet signal sits about 1.6 dB under the dry. One 8 ms buffer, two interpolated taps and a one-pole low-pass near 8–10 kHz implements it. Apply it to the chord and pad channels (Deep, Coast, Garage profiles first), not to bass or kick.

### S5. Harmonics for the bass

Bass stems are centred at 74–113 Hz, so the line vanishes on a phone or laptop. Add gentle saturation on the bass channel above its fundamental (a `tanh` curve on a band above about 120 Hz, mixed in parallel), so the second and third harmonics carry the rhythm. Use antiderivative anti-aliasing for the curve (Parker, Zavalishin and Le Bivic 2016) or run it at twice the sample rate; a naive `tanh` on a bright signal aliases.

### S6. Two more bass voices

- An FM bass. The TX81Z "Lately Bass" behind countless house records is a four-operator patch with ratios 0.5, 0.5, 1 and 1. A two-operator version (carrier at the note, modulator at the same or half ratio, modulation index falling over 100–200 ms, velocity raising the index) gets the character for the cost of two sine reads.
- A filtered saw or square bass through S1, for the rolling tech-house sub with a little bite.

### S7. Kicks that speak above the sub

The four kicks hold 87–92% of their energy below 120 Hz and their click is 8–12 dB under the peak ([1.7](01_measurements.md#17-drums)). A club system plays that well; a small speaker plays almost nothing.

- Raise and shape the click: a short band of noise at 2–5 kHz and a "knock" partial at 150–250 Hz decaying in 20–40 ms. The TR-909 kick is built this way: a pitched body plus separately enveloped noise and pulse click.
- Add a tuning option. The tail pitch is fixed per kit while the key changes; offsets from the tonic chord reach 96–158 cents in Garage, Afro House and Hard Party. Tuning the kick to the root or fifth is common practice but a matter of taste, so make it a per-preset choice and compare by ear and by the low-end test in the music study.

### S8. Claps, snares and hats

- Stereo clap: build the left and right channels from different hand timings and noise. Claps are close to mono today (−15 to −24 dB width).
- Layer a snare body under the clap in peak sections.
- Variation: render three or four variants of the closed hat, shaker and congas at start-up from different noise seeds and rotate them, and darken soft hits with a one-pole low-pass. Every closed hat is currently the same buffer at one of three levels.

## Order and effort

| Step | Size | Notes |
| --- | --- | --- |
| S1 filter and envelope | Medium | Adds state to each voice slot; retune all 18 patches |
| S2 brighter tables | Small | Start-up cost only |
| S4 chorus | Small | One effect on two channels |
| S3 unison | Small | Needs per-layer pan in the voice |
| S7 kick click and tuning | Small | Regenerate one-shots; listen on small speakers |
| S5 bass harmonics | Small | Watch aliasing |
| S8 claps and hats | Small to medium | Stereo one-shots change the sample-import path |
| S6 FM bass | Medium | New voice type |

## Risks

- Every patch changes character. Keep the old patch table selectable until the new one wins a blind comparison.
- More highs in the keys will mask the vocal's presence band unless the vocal pocket in `engine.js` is widened or the voice is brightened ([05_vocals.md](05_vocals.md)).
- Level changes interact with the limiter and the measured loudness; retune after [04_mix_and_master.md](04_mix_and_master.md).
