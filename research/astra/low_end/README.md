# When G1 weakens the downbeat

The [previous experiment](../../../docs/music_study.md) found a dip when a G1 bass note started with Houser’s soft kick. Is 4 ms of silence at the front of the bass helping, or is it the **oscillator phase** that matters? Those mechanisms suggest different changes to the generator.

**Keep 4 ms as a targeted audition for the stock G1 pairing.** The delay increased low-frequency energy at all 58 tested G1 starts. It reduced that energy at 150 of 155 comparison starts on other pitches. A global bass delay would move most of these examples in the wrong direction.

## What changed in this test

A 4 ms delay displaces the fundamental of a 49 Hz G1 by about 71 degrees. It also moves the onset and release. A wavetable can start 0.196 cycles earlier in its waveform while its volume envelope begins exactly on the beat. This separates much of the phase effect from the scheduling decision.

- **Delay 4** moves the entire bass note 192 samples later at 48 kHz.
- **Phase 4** starts the three bass wavetables at the positions corresponding to a 4 ms lag. Attack and gate timing stay put. The three layers in these two patches share the same base frequency.
- **Phase 2** uses half that rotation, about 35 degrees, as a lower-strength comparison.

[OpenStax on wave interference](https://openstax.org/books/university-physics-volume-1/pages/16-5-interference-of-waves) explains the underlying addition. Houser’s [soft kick](../../../src/audio/drums.js) sweeps down toward 47 Hz. Its relationship to a 49 Hz bass changes through the beat. A single time offset cannot align the entire sound. [Danielsen and colleagues](https://pubmed.ncbi.nlm.nih.gov/42301156/) found that perceived timing of paired instruments depends on both asynchrony and attack characteristics. The study motivates preserving the attack in a comparison. It does not establish that listeners can detect this particular 4 ms adjustment.

## The phase test

All differences are relative to stock within each performance, measured at the same master gain. The 160 ms column gives the median with the full range in parentheses. Threshold counts give the number of target beats with at least one sample above the limiter trigger before peak control. Stock crossed it in 3 of 16 Beach beats and 2 of 42 Party beats.

| Preset and bass | Test | Low band, first 160 ms (dB) | Low band, whole beat median (dB) | Largest output peak increase (dB) | Above threshold |
| --- | --- | ---: | ---: | ---: | ---: |
| Relaxing Beach · Velvet | Delay 4 | +3.46 (+3.36 to +3.81) | +1.21 | +0.62 | 2 / 16 |
| | Phase 4 | +3.58 (+3.24 to +3.94) | +1.26 | +0.92 | 11 / 16 |
| | Phase 2 | +0.81 (+0.57 to +1.18) | −0.12 | +0.61 | 7 / 16 |
| Relaxing Party · Sub | Delay 4 | +2.54 (+2.24 to +2.55) | +0.94 | +0.99 | 6 / 42 |
| | Phase 4 | +2.64 (+2.25 to +2.65) | +0.98 | +1.49 | 10 / 42 |
| | Phase 2 | +0.57 (+0.45 to +0.58) | −0.15 | +0.62 | 3 / 42 |

Phase 4 produced similar median gains while preserving onset timing. That supports phase interference as the main explanation. It cost more headroom. Phase 4 added about 0.1 dB over Delay 4 and pushed 21 of 58 beats over the limiter threshold. Delay 4 crossed it on eight beats. Peak control concealed some of that extra demand. For Phase 4 the largest pre-limiter peak increase reached 2.035 dB, compared with 1.49 dB after peak control. Phase 2 is a useful warning about measuring only the attack. The first 160 ms gained energy but the median over the whole beat fell on both patches.

## Would the same delay help other notes?

The controls are actual co-occurring notes in these arrangements. The columns count the first eligible start per pitch per seed. The presets use different keys, so some pitches occur in only one of them.

| Preset | Note | Gains in first 160 ms | Median first 160 ms (dB) | Median whole beat (dB) |
| --- | --- | ---: | ---: | ---: |
| Relaxing Beach | F1 | 1 / 33 | −0.34 | −0.22 |
| | A1 | 0 / 25 | −1.88 | −1.41 |
| | C2 | 4 / 30 | −0.29 | −0.07 |
| Relaxing Party | F1 | 0 / 21 | −0.28 | −0.18 |
| | B♭1 | 0 / 12 | −1.10 | −0.58 |
| | C2 | 0 / 34 | −0.33 | −0.09 |

**What to audition next.** Try Relaxing Beach seed 97, bar 4, and Relaxing Party seed 96, bar 1. Compare stock, Delay 4 and Phase 4 in randomized order at matched phrase loudness. Listen for the weight of the downbeat against the following kicks, a possible softening of the pluck and any audible movement in unrelated parts. Keep the original if the heavier attack makes the groove lurch. A gain in low-frequency energy alone cannot establish a preference.

Restrict a candidate to the original soft kick, unshifted timing, the original bass patches and simultaneous MIDI 31 starts without a glide. Retest at other sample rates, keys, fader and pump positions before generalizing. Changed drum samples, sidechain settings and envelopes can all change the result. Only the two named presets at their factory levels were evaluated here.

## How to reproduce

From the repository root, run `node research/astra/low_end/phase.cjs` and compare the printed summary with [results.json](results.json). Node.js is the only dependency. The [experiment](phase.cjs) instruments private in-memory copies of the stock [synth](../../../src/audio/synth.js) and [mixer](../../../src/audio/engine.js). The first baseline in each observed preset and pitch group must match the regular engine sample for sample. No generated audio is saved.

For each of the two original presets and each held-out seed from 96 through 159, the script looks for the first simultaneous, unswung bass and SoftKick start of each test pitch in the first eight bars. It renders each intervention independently from the song’s beginning through the target beat with all channels active. Other starts stay unchanged. A seed can appear in several pitch groups. The number of seeds overstates the variety of bass phrases because Houser reuses rhythmic templates.

Each array in `delta160ms` lists minimum, median and maximum. The pitch keys 29, 31, 33, 34 and 36 are MIDI note numbers. All changes are in dB and `loudest_peak` is in dBFS.

The stereo master is averaged to mono and filtered continuously with a two-pole 110 Hz Butterworth low-pass. Results use the paired energy difference in dB over 160 ms and over the full beat. At a fixed monitoring gain, a positive difference means more measured low-frequency energy. Full-band peaks use the louder of the left and right samples. The script separately counts beats crossing the engine’s 0.87 pre-limiter threshold. Its post-limiter **sample** peaks leave intersample excursions unmeasured. [ITU-R BS.1770-5, Annex 2](https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I%21%21PDF-E.pdf) describes the oversampling needed to estimate true peaks.
