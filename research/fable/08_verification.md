# 8. How to know a change worked

[Back to the summary](README.md)

**Measure released records first, then judge every change by a number and by a blind, level-matched listen.** I could do neither listening nor reference measurement in this research, so this page is the part of the work that most needs a person.

## Step 0: measure reference records

The published references I found are for pop singles or for store previews. The targets in this folder are provisional until three to five house records you consider world class are run through the same meter.

```bash
node research/fable/scripts/reference.cjs path/to/record.wav
```

It needs FFmpeg and accepts any format FFmpeg reads. For each file it prints integrated loudness, loudness range, true peak, short-term maximum, and for the loudest 15 seconds: RMS, crest, sub and top-end balance, width, left/right correlation, spectral slopes and the 63 Hz and 8 kHz levels against 1 kHz.

Houser's own exports through the same tool, for comparison ([data/own_renders.csv](data/own_renders.csv)):

| File | Integrated | Short-term max | Peak to loudness | Slope 100 Hz–4 kHz | 63 Hz vs 1 kHz | Width | Correlation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Houser-Piano-House.wav | −11.7 LUFS | −10.6 | 10.7 dB | −5.9 dB/oct | +11.3 dB | −14.2 dB | 0.93 |
| Houser-Auto-DJ.wav | −12.5 | −10.7 | 11.6 | −6.8 | +18.3 | −25.7 | 0.99 |
| Houser-Lose-Your-Mind.wav | −11.9 | −10.6 | 10.9 | −5.9 | +11.3 | −14.3 | 0.93 |

Pick references per style (one deep, one piano, one tech, one afro at least) and write their numbers beside these. Replace the provisional targets below with what you find.

## Targets

| Area | Measure | Today | Provisional target | Basis |
| --- | --- | --- | --- | --- |
| Drop | First drop RMS minus opening groove | +0.1 dB | +4 dB or more | Solberg & Dibben: maximum at the drop |
| Drop | Drop minus pre-break phrase, above 2 kHz and in width | +0.7 dB, +1.7 dB | +2 dB or more each | Design choice |
| Drop | Pitched notes in drop bars 3–8 that repeat the hook | 100% | Under 70% | Design choice |
| Build | Last build bar minus first break bar | −2.2 dB | +6 dB or more | Solberg: gradual rise with volume ramp |
| Build | Last build bar above 2 kHz against the drop | −2.7 dB median (−7.8 to −0.6) | Within 3 dB in every preset | Solberg: high-frequency-heavy build |
| Build | Last build bar at 0.5–2 kHz against the drop | −6.7 dB median (−16.2 to −4.2) | Within 3 dB | Design choice |
| Build | Last build bar below 150 Hz against the drop | −31 to −40 dB | Stay under −20 dB | Keeps the release |
| Timbre | Chord and lead stem energy above 6 kHz | 0–1.4% | Several percent | Design choice; check against references |
| Spectrum | 63 Hz against 1 kHz, drop | +10 to +21 dB | +8 to +14 dB | Pestana et al. chart average, adjusted for genre by reference records |
| Loudness | Drop phrase | −11.9 LUFS median | −10 to −9 for house and tech; −12 to −11 for beach styles | Preview dataset medians |
| Dynamics | Crest in the drop | 11.2 dB | 8–10 dB | Inferred from published loudness and peak figures |
| Peak | True peak | −1.1 dBTP | −1 dBTP or lower | Streaming guidance |
| Reverb | Left/right correlation of the tail | −0.68 | −0.2 to +0.2 | Decorrelated tail |
| Reverb | Longest usable decay | About 1.1 s | 3–4 s available for breaks | No published norm |
| Mono | RMS change when summed to mono | Up to 0.4 dB | Under 1 dB | Keep the existing guarantee |
| Vocal | Phrase-to-phrase level spread | 2.3–9.6 dB | Under 3 dB | Design choice |
| Vocal | First drops with a vocal ending on the downbeat | 0% in nine presets | Half or more in Hook and Chops | Design choice |
| CPU | Time per 128-frame block, one thread, M4 Pro | 0.05 ms | Under 0.25 ms | Leaves ten times headroom for slow devices |

Rerun after each change:

```bash
node research/fable/scripts/sections.cjs > research/fable/data/sections.csv 2> research/fable/data/summary.csv
```

```bash
node research/fable/scripts/score.cjs > research/fable/data/score.csv
```

```bash
node research/fable/scripts/stems.cjs > research/fable/data/stems.csv
```

The other probes (`tilt`, `space`, `master`, `drums`, `vocals`, `vocal-level`, `transition`, `perf`) run the same way and print to the terminal. The full section scorecard takes about three minutes; the rest take seconds to a minute.

## Listening

Numbers can confirm that a build rises. They cannot say whether the drop is exciting. Use the protocol the music study proposed:

1. Render A (current) and B (changed) from the same preset, seed and bars.
2. Match loudness to within 0.1 LU with one constant gain. A louder take wins quick comparisons unfairly.
3. Randomise the order and hide the labels.
4. Ask specific questions: which drop would you replay, which groove makes you want to move, which hook can you sing back after a pause. Allow "no preference".
5. Repeat on fresh seeds and on a second playback system, including a phone speaker and mono.
6. Listen to a ten-minute set as well as excerpts. Effects that impress in thirty seconds can tire over a set.

The existing [tools/studies/listen_study.cjs](../../tools/studies/listen_study.cjs) already builds level-matched A/B reels by replaying an edited event list through the real engine. It is the right harness for the arrangement and writing changes, which are all event edits. The DSP changes (filters, reverb, output stage) need an engine built from patched source, as `scripts/master.cjs` does in memory.

## Regression tests to add with each change

| Change | Test |
| --- | --- |
| Energy plan | For every preset and three seeds: opening groove at least 3 dB under the first drop; no pre-drop phrase louder than the drop |
| Reveal | Note overlap between hook and first drop under the threshold |
| Build | Bar-by-bar RMS non-decreasing through the build within a 1 dB tolerance; low band stays out |
| Reverb | Impulse-response decay, correlation and mono sum within bounds |
| Output stage | True peak under the ceiling for all presets; no dropped voices |
| Determinism | Same seed, same samples, regardless of block size (an existing guarantee in [tests/audio/audio.cjs](../../tests/audio/audio.cjs)) |
| Performance | Block time under budget in Node; a worklet stress test in the browser |

## What stays uncertain

- **No listening.** Every recommendation here is inferred from measurements, code and literature.
- **No house reference was measured.** The spectral comparison uses a pop-singles average; the loudness figures come from 96 kbps store previews.
- **Several practice numbers are anecdotal**: bus compression, clipping amounts, reverb times, sidechain depths, vocal settings. They are starting points.
- **Stem balance has no published norm.** It must come from your references and ears.
- **Browser cost was not measured.** Node on a fast laptop is not an audio worklet on a phone.
