# What would make Houser sound world class?

Research notes, 13 December 2026, against revision `36c8cd4` plus the working tree. **Nothing in the app was changed.** This folder holds measurements of what Houser plays today, findings from five parallel literature reviews, a working prototype of the proposed master chain, and a ranked plan.

| Page | What's in it |
|---|---|
| [01 · Baseline](01-baseline.md) | Measured structure, staging, repetition, loudness, spectrum, section contrast and channel balance for all 12 presets |
| [02 · Mix and master](02-mix-and-master.md) | Proposed bus chain with parameters and CPU costs, plus a prototype run on three presets |
| [03 · Arrangement and drops](03-arrangement-and-drops.md) | 16-bar form, break routines by style, a build that rises, drop rules, fills, energy curve, DJ transitions |
| [04 · Drums and groove](04-drums-and-groove.md) | Percent swing, systematic timing, velocity tables, round robin, velocity-to-timbre, key-tuned kick |
| [05 · Harmony, bass and hooks](05-harmony-bass-melody.md) | Chromatic chords, house voicings, pushed changes, bass grammar, memorable-hook rules, piano comping |
| [06 · Synth sound](06-synth-sound.md) | Per-voice filters, chorus, a real 303, new patches, analog drift |
| [07 · Vocals](07-vocals.md) | Syllable annotation, vocal chain, doubles, build edits, chops, formant-preserving shifting, vocal-led harmony |
| [08 · Evaluation](08-evaluation.md) | Frozen test panel, blind loudness-matched listening, objective guardrails |

Scripts in [scripts/](scripts/) regenerate every number. Raw results are in [data/](data/). The prototype A/B audio is in `dist/fable_2_research/` (gitignored).

## The five findings that matter most

1. **The drop doesn't pay off.** It's exactly as loud as the hook (±0.2 LU), uses the same channels, and in 576 runs never introduced anything new. The build before it doesn't rise either: its last two bars are as quiet as the break or quieter. The research says the drop response tracks sudden spectral change ([Solberg & Dibben 2019](https://eprints.whiterose.ac.uk/145911/)), and tension tracks rising loudness and pitch ([Granot & Eitan 2011](https://cris.huji.ac.il/en/publications/musical-tension-and-the-interaction-of-dynamic-auditory-parameter/)). Houser does neither. → [03](03-arrangement-and-drops.md)
2. **Everything happens too fast.** Sections are always 8 bars, the breakdown lasts 15 s (house examples run 30–100 s), every instrument starts at bar 1, and a new musical idea is composed every 1.5–2.3 minutes. Records develop one idea for 5–7 minutes. → [03](03-arrangement-and-drops.md)
3. **Density, not loudness, is the mixing gap.** Houser plays at −10.9 to −13.6 LUFS, a defensible level, but peaks stand about 10 dB above its loudest passages against about 6 dB in charting dance music. A JavaScript prototype of the proposed chain (drum bus, clipper, glue, lookahead limiter) brought that to 7.8–8.2 dB at −10 LUFS and −1 dBTP. It also shrank the break-to-drop contrast by about 2 LU, so **ship it together with finding 1**. → [02](02-mix-and-master.md)
4. **The note vocabulary is too narrow to sound like house.** 90–100% of bass notes are root, octave or fifth. Chords are diatonic sevenths that always change on the bar line, with every note at the same level. About 75% of lead notes repeat the first two bars. The house sound lives in chromatic parallel minor sevenths and elevenths, pushed stabs, approach-note basslines and short hooks repeated with one change at a time. → [05](05-harmony-bass-melody.md)
5. **Sounds don't move.** Every drum hit replays one buffer. No keyboard or bass patch except Acid has a filter, so velocity can't change tone. Swing is fixed in milliseconds and dynamics are white noise. The research favors swing as a ratio, accents that change timbre, round robin, and correlated (1/f) rather than random variation. → [04](04-drums-and-groove.md), [06](06-synth-sound.md)

## Ranked plan

Ordered by expected audible gain per unit of work. Effort is a rough guess for this codebase.

| # | Change | Pages | Effort | Why this position |
|---:|---|---|---|---|
| 1 | **Quick drop fixes inside today's 8-bar engine:** rising build level, high-pass sweep that removes the sub in the last 2 bars, a rotating pre-drop gap, one new element at every drop, one held back to drop bar 9 | 03 A3–A4 | S–M | Biggest audible gap. Needs no restructuring. |
| 2 | **Master chain:** hoist DSP state out of closures, then lookahead limiter + ADAA clipper, drum bus, glue, mono < 120 Hz, loudness modes | 02 | M | Every later listening test is heard through it. Prototype already tuned. |
| 3 | **Groove:** percent swing per lane, velocity-by-position tables, 1/f drift instead of white noise | 04 G1–G3 | S | Small change to `score.js`, affects every bar |
| 4 | **Per-voice filters + chorus**, velocity → cutoff, tied to `tone` | 06 S1–S2 | M | The largest timbre gap. ≈2% CPU on desktop. |
| 5 | **Drum realism:** velocity → timbre/decay, open-hat decay ride, 4-variant round robin, then the key-tuned kick after a low-end check | 04 D1–D3 | M | Removes the machine-gun effect; the kick needs a phase test first |
| 6 | **Harmony and bass:** chromatic chord entries, voicing library, P(push) = 0.4, fill chords, bass grammar with approach notes and length zones | 05 H1–H5 | M–L | Largest change to musical identity; needs a new chord representation |
| 7 | **Sixteen-bar form:** staged intro and outro, 16 + 16 break routines by style, fill hierarchy, longer ideas, energy-curve automation | 03 A1–A2, A5–A6 | L | Touches the phrase clock, vocal planner and DJ clock together |
| 8 | **Hooks:** hook cell + AA′AB form + constraint generation; full hook saved for the drop | 05 H6 | M | Builds on 6 and 7 |
| 9 | **Vocals:** syllable annotation → vocal chain → build edits → chops → doubles; PSOLA when harmonies arrive; vocoder for the synth voice | 07 | L | High value for Piano, Garage and Party styles; mostly offline tooling first |
| 10 | **Auto DJ:** 16-bar blends with a bar-9 bass swap | 03 A7 | M | Depends on 7 (staged intros) |
| 11 | **303 and new patches** (supersaw, Reese, M1 organ bass, Rhodes pickup), analog drift | 06 S3–S5 | S–M | Polish once filters exist |

Keep each change behind a flag and judge it on the frozen panel, blind and loudness-matched ([08](08-evaluation.md)).

## Corrections to my first suggestion list

| Earlier claim | Status |
|---|---|
| "Add a +1–2 semitone key lift on the final drop" | **Dropped.** No evidence house records modulate. Use colour chords and an added layer instead. |
| "Vocal shifts reach ±6 semitones, so formant preservation matters" | **Narrowed.** Automatic picks stay within ±2 (formants move ≤ 12%). Formant preservation matters once harmonies (3–9 semitone shifts) are added. |
| "Fills only happen above intensity 0.68" | **Refined.** Energetic presets play the same roll at almost every 8-bar boundary; calm presets never fill. The problem is a single fill. |
| "Every hit is the same buffer" | Confirmed. Level does vary continuously, but timbre never does. |
| "The spectrum is dull" (first draft of 01) | **Withdrawn.** On Pestana's method the tilt matches electronic music; the curve sags between 100 Hz and 1 kHz under a heavy sub. |
| "909 hats are six square oscillators" (brief to a research agent) | **Wrong.** 909 cymbals are 6-bit samples; the oscillators belong to the 808. |

## What this research did not do

- **No listening test.** Every recommendation is a hypothesis for the A/B process in [08](08-evaluation.md). The prototype WAVs exist so you can hear the master chain; I can't.
- **No reference-track comparison.** Spectral balance and channel balance need a few commercial house tracks measured with the same scripts.
- **No phone CPU measurements.** All costs are from an Apple M4 Pro under Node 26.
- **Evidence quality varies.** Loudness, drop physiology, tension, microtiming and hook memorability rest on academic studies. Most voicing, bassline and processing values come from practitioner sources (Attack Magazine, MusicRadar, Sound On Sound), and section lengths per sub-genre have no corpus study at all. Each page tags its sources.
- **Parallel work exists.** Two other folders in this repo, `astra_research/` and `fable_research/`, were created by other sessions during this work. Where `astra_research` covers the same ground (low-end phase, acid timbre, vocal entries, drop timing, hat choke), the pages here link to it instead of repeating it.
