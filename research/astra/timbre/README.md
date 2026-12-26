# Can acid bass build tension without getting louder?

**Try moving the filter envelope first.** In these Acid House openings, most of the measured change in brightness came from the filter. Changing note levels alone barely altered the direction of the phrase. Those gain changes did make the low end less consistent.

## Listen for the turn

Use Journey’s Acid House with seed **107**, bars **1–8**. Keep the kick and hats audible. Compare bars four and eight, where the bass moves from A to G both times. Listen for the stronger bite on the second return to G. The notes, note levels, timing and slides stay fixed between versions. [The new performance](acid.cjs) changes the accent parameter at each onset.

In [DJ Pierre’s account of recording *Acid Tracks*](https://daily.redbullmusicacademy.com/2012/12/dj-pierre-interview/), he describes manipulating controls while Spanky brought the beat in and out. That interplay suggested making the bass gesture depend on the arrangement. [Roland’s TB-303 software manual](https://static.roland.com/assets/media/pdf/TB-303_Software_Bass_Line_eng03_W.pdf#page=4) distinguishes cutoff, envelope depth, decay and accent. Houser’s [Acid patch](../../../src/audio/synth.js) has its own design. Its single accent argument sets both the resonant filter envelope and the upper oscillator’s initial strength. On legato slides the existing voice keeps playing and the new accent can lift its envelope.

## Separate the controls

The previous [acid experiment](../../../tools/studies/music_study.cjs) changed gain and accent together. I replayed eight bars at 48 kHz for seeds 96–111 in each of three modes. For each seed, the controls used the same notes and original synthesizer. One diagnostic version split the accent argument in memory, holding the upper oscillator at its original strength and changing the filter envelope alone. Before every comparison the script verifies sample-for-sample equality between that diagnostic synth and the original when fed identical controls.

The **brightness change** is the ratio of high-band to low-band energy in bars 7–8 minus the same ratio in bars 1–2, expressed in dB. A positive value means the bass ended brighter than it started by this measure. The probes are two-pole Butterworth filters, high-pass at 1,500 Hz and low-pass at 150 Hz. All measurements use the dry, centered bass before ducking, effects and master processing.

| Journey · 16 seeds | Median brightness change | Median low-band change vs stock | Largest sample peak increase vs stock |
| --- | ---: | ---: | ---: |
| Original score | −1.80 dB | 0.00 dB | 0.00 dB |
| Previous gain changes alone | −1.80 dB | −0.27 dB | +0.30 dB |
| Previous accent changes alone | +3.26 dB | −0.07 dB | +0.28 dB |
| Previous filter envelope alone | +3.19 dB | +0.00 dB | +0.26 dB |
| Previous gain and accent together | +3.33 dB | −0.34 dB | +0.58 dB |
| New section gesture | +2.91 dB | −0.05 dB | +0.18 dB |

Pitch changes within a phrase also affect brightness. Comparing each seed with itself controls the note sequence. By mode, the median paired change in brightness relative to stock ranged from +0.02 to +0.03 dB for gain alone, +4.74 to +5.09 dB for the isolated envelope and +4.49 to +4.74 dB for the new gesture.

Across all 48 openings, the new gesture ended brighter in every case. The stock version did so twice, both in Party. **The tradeoff** is that an automatic rise can become as predictable as the original figure. The new version was a little less dramatic than the old combined edit, while the largest absolute change in low-band energy over all eight bars fell from 0.942 dB to 0.080 dB. These figures describe spectral movement and peak headroom. Listener preference and perceived loudness in a full mix remain open questions.

## Carry the idea into the arrangement

- **Groove.** Let the original rhythmic accents come through a darker attack, open up, then pull back before the hook. This is the section measured above.
- **Hook.** Use a shallower movement so the brighter bass overtones leave space for the singer.
- **Dub.** Reach the brightest point early and close down through the second half. Give the next entrance somewhere to go.
- **Drop.** Keep the first bass root unchanged, let the riff brighten on the next two bars and ease back when the vocal returns.

The latter three curves are listening hypotheses. A useful follow-up would counterbalance rising and falling gestures over complete sets and test whether people still notice the bass when the vocal starts. The separate envelope control preserved the low band most closely, but its peak rose up to 0.43 dB in Underground. Check peaks again after adding the kick.

## Reproduce

Run `node research/astra/timbre/measure.cjs` from the repository root. [The script](measure.cjs) prints [the reported results](results.json). The three modes use the same 16 seeds, so the runs are paired settings rather than 48 independent listener judgments. In the JSON, `median_tilt` is the within-phrase brightness change. `median_tilt_change` is the median paired difference from stock. The other energy and peak differences compare complete eight-bar runs.
