# 4. Mix, space and master

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**The mix is kick and bass with everything else far behind, the reverb is too short and collapses in mono, and the output stage does almost nothing.** Fixing the balance and adding a drum bus and a real output chain should bring the drop from about −12 LUFS to the −10 to −9 LUFS that released house measures, with more density instead of more peak. Do this after the sound-design work, because brighter instruments change every balance decision here.

## Evidence in brief

| Finding | Number | Reference |
| --- | --- | --- |
| Drop loudness | −11.9 LUFS median (−13.2 to −10.6) | House −9.2, tech house −8.9, deep house −10.3 (medians, loud sections of store previews) |
| Crest in the drop | 11.2 dB median | About 7–10 dB peak-to-loudness, inferred |
| Limiter activity | 0.0–1.2 dB on a typical kick | Clipper 0.5–2 dB plus limiter about 2.5 dB is a typical split (practitioner sources) |
| 63 Hz against 1 kHz | +10 to +21 dB | About +8 dB for the chart-single average slope |
| Width of the hard styles | −25 dB side/mid (Tech House, Acid House, Hard Party) | No published norm found |
| Reverb decay | 0.44–0.65 s room, 1.06–1.31 s vocal plate | No trustworthy published norm for breakdown tails |
| Reverb left/right correlation | −0.68 | Near zero for a decorrelated tail; sources warn against sustained negative correlation |

Details and method are in [01_measurements.md](01_measurements.md). Evidence quality differs: the loudness and spectral-slope references are measured datasets; almost everything about bus processing and reverb is practitioner advice.

## Proposals

### M1. Rebalance around the music, not the kick

Stem levels in the drop ([1.5](01_measurements.md#15-where-the-mids-went-stems)): hats and clap 16–19 dB under the kick, lead 12–17 dB, chords 7–15 dB (2.5 dB in Piano House), pad 20–31 dB.

There is no published stem balance for house, so set targets from reference records ([08_verification.md](08_verification.md)) and expect the direction to be:

- Chords, lead and voice up by a few dB once they are brighter, or the kick and bass down by the same amount before the output stage makes up the level.
- Hats and claps up 2–4 dB in the hard styles, where the top end is the groove.
- Pads up in breaks, where they are the main sound.

Acceptance: the 63 Hz to 1 kHz difference in the drop falls from +10 to +21 dB to roughly +8 to +14 dB, or to whatever the reference records measure.

### M2. A drum bus

Sum kick, clap, hats and percussion into one bus before the master and add, in order:

1. Soft saturation on the kick alone, taking 1–3 dB off its peak. This is how house gets loud without the limiter pumping. Curves: `tanh(g·x)/tanh(g)` or the cubic `x − x³/3`, with anti-aliasing as in [S5](03_sound_design.md).
2. Parallel compression on the whole drum bus: ratio 8:1 or more, attack 30–50 ms so the transient passes, release 60–120 ms, heavy reduction, blended at 20–35%. It raises the body and room of the kit between hits.
3. A short, dense drum room (about 0.3–0.5 s) at low level for glue, separate from the musical reverb.

These settings are practitioner starting points, not measured norms.

### M3. A real output stage

Replace the zero-attack gain grab and `tanh` knee in `engine.js` with:

1. **Bus compressor** for glue: ratio 2:1, attack 10–30 ms, release about 100 ms, no more than 2–3 dB of reduction, with the detector high-passed near 100 Hz so the kick does not pump the whole mix.
2. **Clipper**: 0.5–2 dB, anti-aliased.
3. **Look-ahead limiter**: compute the needed gain, take a moving minimum over the look-ahead window, smooth it with cascaded box filters no longer than the window, and apply it to the delayed audio. A published example uses 5 ms attack, 15 ms hold and 40 ms release. Ceiling −1 dBTP.

The look-ahead adds 5 ms of latency, which is irrelevant for playback but must be compensated in the composition view's playhead and in recording alignment.

Targets by style, for the drop phrase:

| Style | Target | Today |
| --- | --- | --- |
| Tech House, Hard Party, Acid House | −9.5 to −8.5 LUFS | −11.9, −11.2, −10.8 |
| Piano House, Party, Garage, Hard Beach | −10 to −9 | −11.4 to −12.1 |
| Deep House, Afro House | −10.5 to −9.5 | −11.9, −12.6 |
| Beach, Relaxing Beach, Relaxing Party | −12 to −11 | −12.2 to −12.9 |

Loudness is not the goal by itself. A louder take wins a quick comparison even when it is worse, so every comparison must be level-matched. The goal is a crest of 8–10 dB reached through density (M1, M2), with the limiter doing 1–3 dB.

### M4. Width where it belongs

Convention, and the one published guideline found: kick, bass and lead vocal centred; hats, percussion, pads, effects and reverb wide; sides high-passed a little above 100 Hz.

- Stereo one-shots for clap, hats and shaker ([S8](03_sound_design.md)).
- Keep the Width preset, but raise the floor for the hard styles: 45–50 today gives −25 dB side/mid.
- Add a side high-pass near 120 Hz in the master so widening can never reach the sub.
- Open the width at the drop: the engine already narrows the build (`tension` in `engine.js`); let the drop land 1–2 dB wider than the hook.

### M5. A reverb that can carry a breakdown

Problems measured in [1.6](01_measurements.md#16-reverb): short decay limit (about 1.1 s for the present structure), nothing in the first 30 ms, sparse for 100–200 ms, and −0.68 correlation.

Two well-documented designs fit an audio worklet:

| Design | Structure | Cost | Notes |
| --- | --- | --- | --- |
| Dattorro plate (1997) | 4 input all-passes, then a figure-eight "tank" of 2 modulated all-passes, 4 delays, 2 all-passes and damping; 7 output taps per side | About 30–40 multiplies per sample | Lush and proven; mono input; a JavaScript worklet implementation exists to check against |
| 8-line feedback delay network | A diffuser of 4 stages (delay, polarity shuffle, Hadamard mix), then 8 delays of 100–200 ms mixed by a Householder matrix | Similar | Supports about 8 s of decay by Schroeder's rule; target 2,000–4,000 echoes per second; modulate a few lines gently |

Dattorro's delay lengths at his 29,761 Hz rate, to scale by the sample rate: input all-passes 142, 107, 379, 277 samples (coefficients 0.75, 0.75, 0.625, 0.625); tank A all-pass 672, delay 4,453, all-pass 1,800, delay 3,720; tank B all-pass 908, delay 4,217, all-pass 2,656, delay 3,163. These were checked against two open implementations; the paper's own default values for bandwidth, damping and excursion were not verified.

Use it as two sends:

- **Room**, 0.4–0.8 s, for claps, percussion, stabs.
- **Hall or plate**, 2.5–4 s, for the breakdown, vocal tails and one-off throws, with 15–30 ms of pre-delay on the voice.

On both returns: high-pass near 200–300 Hz, low-pass near 8–10 kHz, and duck the return under the kick (fast attack, about 50 ms release). Today the reverb input is ducked but the tail is not. Build the left and right outputs from different taps so correlation sits near zero, and keep the mono sum within 1 dB of the stereo level.

### M6. Delay throws

The dotted-eighth delay works. Add a second time (quarter note, ping-pong) for throws on the last word of a vocal line or the last stab of a phrase, with about 30% feedback and the return band-limited to roughly 200 Hz–5.5 kHz.

### M7. Sidechain shape

The duck is a fixed curve from each kick, full depth on bass and 40% on chords, lead and pad. Published ranges: subtle bass clearance 3–6 dB with 50–150 ms release; audible pumping 6–12 dB with 200–350 ms release at 128 BPM. Two refinements:

- Duck harder below 200 Hz than above (8–12 dB against 2–4 dB), so the bass clears the kick without the mids pumping.
- Duck the reverb and delay returns (M5).

## Order and effort

| Step | Size | Notes |
| --- | --- | --- |
| M5 reverb | Medium | Self-contained replacement of `make_space` |
| M2 drum bus | Small to medium | New bus sum before the master |
| M3 output stage | Medium | Latency compensation; retune every preset's level |
| M1 rebalance | Small code, large listening | Needs reference tracks and the new instrument sounds |
| M4 width | Small | After stereo one-shots |
| M6, M7 | Small | |

## Risks

- The offline measurements in the README (−13.1 to −10.7 LUFS, mono change at most 0.4 dB) and [tests/audio/audio.cjs](../../tests/audio/audio.cjs) will change and need new baselines.
- Stems exported one channel at a time will no longer sum to the mix once bus compression exists. The export dialog already warns about this; the gap will grow.
- More limiting raises inter-sample peaks. Measure true peak after every change; FFmpeg's meter in `scripts/lib.cjs` does this.
