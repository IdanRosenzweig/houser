# 1. What the engine measures today

[Back to the summary](README.md)

**Every full section of a Houser track plays at the same level, with the same spectrum and the same notes; the pitched instruments have almost no energy above 6 kHz; and the output is about 3 dB quieter and 2–3 dB more peaky than released house.** The rest of this page is the evidence. All numbers come from the scripts in [scripts/](scripts/) run against revision `36c8cd4` at 48 kHz. Raw output is in [data/](data/).

Two limits apply to everything below. I cannot listen, so these are measurements and code reading, and no released record was measured. Where a reference number appears it comes from published sources, listed in [references.md](references.md) with how far each can be trusted.

## 1.1 Sections are indistinguishable

Source: `scripts/sections.cjs`, all 12 presets × seeds 21, 71, 8123, 5 × 72 bars (48 renders). Mean per section, in dBFS. Width is side energy relative to mid energy.

| Section | Phrases | RMS | Below 60 Hz | 60–150 Hz | 0.5–2 kHz | 2–6 kHz | Above 6 kHz | Width |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Groove (bars 1–8) | 64 | −12.8 | −20.1 | −12.7 | −17.7 | −25.9 | −28.5 | −16.5 |
| Hook | 104 | −12.6 | −20.0 | −12.5 | −17.6 | −25.3 | −27.7 | −18.0 |
| Lift | 40 | −12.6 | −20.0 | −12.6 | −17.5 | −25.4 | −27.2 | −16.4 |
| Response | 52 | −12.5 | −19.9 | −12.5 | −17.4 | −25.5 | −27.9 | −17.2 |
| Dub | 56 | −13.0 | −19.9 | −12.4 | −19.5 | −28.4 | −29.3 | −23.2 |
| Break | 68 | −22.4 | −67.2 | −44.6 | −21.7 | −28.9 | −33.9 | −7.2 |
| Build | 68 | −23.6 | −59.4 | −45.1 | −22.9 | −29.6 | −32.1 | −9.6 |
| **Drop** | 48 | **−12.6** | −19.9 | −12.4 | −17.8 | −25.8 | −27.3 | −18.1 |

The same comparison inside each render:

| Measure across the 48 renders | Lowest | Median | Highest |
| --- | ---: | ---: | ---: |
| First drop RMS minus opening groove RMS | −0.3 dB | +0.1 dB | +0.2 dB |
| First drop RMS minus the phrase before the break | −0.1 dB | +0.2 dB | +1.0 dB |
| Same, energy above 2 kHz | −0.6 dB | +0.7 dB | +4.5 dB |
| Same, width | −1.0 dB | +1.7 dB | +6.1 dB |
| Break RMS minus the phrase before it | −12.8 dB | −9.2 dB | −6.1 dB |
| Last build bar minus first break bar | −12.2 dB | −2.2 dB | +0.6 dB |
| Last build bar minus the drop | −19.5 dB | −12.7 dB | −9.7 dB |

Three readings:

- The drop equals bar 1. The track opens at full level and never exceeds it.
- The drop is brighter and wider than what came before only in the presets whose form puts a Dub section ahead of the break (Afro House, Garage, Acid House, Beach, Relaxing Beach, Relaxing Party: +2 to +4 dB above 2 kHz, +3 to +6 dB width). In Deep House, Piano House, Tech House, Hard Beach, Party and Hard Party the difference is zero.
- The build does not rise. In the median render its last bar is 2.2 dB quieter than the first bar of the break, and in Relaxing Beach about 11 dB quieter.

## 1.2 The same notes return

Source: `scripts/score.cjs`, 12 presets × seeds 0–23 × 72 bars, counted from note events.

Events per bar on each mixer channel:

| Section | Kick | Clap | Hats | Perc | Bass | Chords | Lead | Pad |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Groove | 4.0 | 2.4 | 12.6 | 5.3 | 5.0 | 12.1 | 1.9 | 2.1 |
| Hook | 4.0 | 2.5 | 15.3 | 5.2 | 5.5 | 11.5 | 2.5 | 2.5 |
| Lift | 3.9 | 4.4 | 18.3 | 5.3 | 4.8 | 12.3 | 2.5 | 2.6 |
| Response | 4.0 | 2.5 | 15.1 | 5.1 | 5.3 | 11.9 | 3.0 | 2.5 |
| Dub | 4.0 | 2.5 | 15.4 | 5.1 | 5.6 | 3.5 | 0.0 | 1.4 |
| Break | 0 | 0 | 0 | 0 | 0 | 6.0 | 2.7 | 4.0 |
| Build | 0 | 6.3 | 0 | 3.6 | 0 | 5.8 | 0.7 | 2.0 |
| Drop | 4.0 | 4.3 | 17.4 | 5.3 | 5.2 | 10.2 | 1.9 | 1.3 |

The drop has fewer chord, lead and pad events than the hook. What it adds is a ride on each beat (3.0 per bar against 0.46), a tambourine with the clap (1.75 per bar) and one crash, impact and sweep per phrase.

In bars 3–8, **100% of the lead, bass and chord notes of every Drop and Lift already occurred at the same position and pitch in the Hook of that groove, in all 12 presets.** Response keeps 100% of bass and chords and 36–66% of lead notes. This extends the finding in [docs/music_study.md](../../docs/music_study.md), which compared four bars of lead.

## 1.3 Loudness and the output stage

Source: `scripts/sections.cjs` (EBU R128 through FFmpeg) and `scripts/master.cjs`.

| | Houser, 48 renders | Published reference |
| --- | --- | --- |
| Integrated loudness, 72 bars | −13.5 to −10.9 LUFS, median −12.5 | |
| Loudness of the drop phrase | −13.2 to −10.6, median −11.9 | House −9.2 (middle half −10.4 to −8.3); tech house −8.9; deep house −10.3. Measured on loud sections of store previews |
| Crest (peak minus RMS) in the drop | 9.7 to 12.3 dB, median 11.2 | Roughly 7–10 dB peak-to-loudness, inferred from the same datasets; one measured master at 7.5 |
| True peak | −1.3 to −0.5 dBTP | −1 dBTP is a common ceiling |

The output stage is nearly idle. With the peak control removed in memory, pre-limiter peaks reach only −0.2 to +2.6 dBFS. Median gain reduction on a kick beat is 0.0–1.2 dB, and integrated loudness changes by at most 0.2 LU. The mix is quiet because the kick and bass set the peak while everything else sits far below them, not because a limiter is holding it back.

## 1.4 Spectrum

Source: `scripts/tilt.cjs`, long-term spectrum of the first drop phrase, 12 presets × 2 seeds. Slopes are per-Hz density so they compare with Pestana et al. 2013, who found about −5 dB per octave between 100 Hz and 4 kHz across 772 chart singles, with electronic music flatter than pop.

| | Houser | Reading |
| --- | --- | --- |
| Slope 100 Hz–4 kHz | −5.6 to −7.0 dB/oct | 0.6–2 dB/oct steeper than the chart average |
| Slope 4–16 kHz | −1.1 to −2.3 dB/oct | Nearly flat: hats and shakers hold the top up |
| 63 Hz band minus 1 kHz band (third octaves) | +10 to +21 dB | A −5 dB/oct spectrum gives about +8 dB |
| 8 kHz band minus 1 kHz band | −7 to +3 dB | A −5 dB/oct spectrum gives about −6 dB |

So the shape is a strong low end, a strong top octave, and a thin middle. This corrects my first estimate, which blamed the top end: the hats are bright enough relative to the mids. The weak region is 500 Hz to 6 kHz, where chords, leads and the voice live. The comparison is against pop averages, not house, so treat the size of the gap as provisional until reference records are measured with `scripts/reference.cjs` (see [08_verification.md](08_verification.md)).

## 1.5 Where the mids went: stems

Source: `scripts/stems.cjs`. Each channel soloed through the shipped engine over the first drop phrase, seed 71.

| Channel | Level against kick | Spectral centre | Energy above 6 kHz | Width |
| --- | --- | --- | --- | --- |
| Kick | 0 dB | 70–94 Hz | 0.0% | mono |
| Bass | −2.2 to +1.1 dB | 74–113 Hz | 0.0% | mono |
| Chords | −2.5 dB (Piano House) to −15 dB (Tech House) | 364–474 Hz | 0.0–0.2% | −5 to −10 dB |
| Lead | −12 to −17 dB | 512–850 Hz | 0.0–1.4% | −5 to −15 dB |
| Pad | −20 to −31 dB | 421–494 Hz | 0.0–0.1% | −4 to −10 dB |
| Voice (8-bar average including rests) | −12 to −20 dB | 577–1,596 Hz | 0.4–1.5% | −5 to −14 dB |
| Hats | −16 to −18 dB | about 8,600 Hz | 79–80% | −10 to −14 dB |
| Clap | −16 to −19 dB | 3,400–4,800 Hz | 18–34% | −15 to −24 dB |
| Perc | −23 to −25 dB (Afro House −14) | 800–3,500 Hz | 4–25% | −10 to −14 dB |

Every pitched instrument is centred below 900 Hz and has essentially nothing above 6 kHz. The causes are in [synth.js](../../src/audio/synth.js): the wavetables stop early (the tine table has 9 partials, the soundboard 11, the hammer 19), the bright layer decays within tens of milliseconds, and no voice except Acid has a filter that could open.

## 1.6 Reverb

Source: `scripts/space.cjs`, impulse responses of `make_space` in [engine.js](../../src/audio/engine.js).

| Unit | Decay (T30) at preset settings | First reflection | Time until the tail is dense | Left/right correlation |
| --- | --- | --- | --- | --- |
| Room (instruments) | 0.44–0.65 s | 29.7 ms | 110 ms | −0.68 |
| Vocal plate | 1.06–1.31 s | 60.7 ms | 208 ms | −0.69 |

- The tails are short. The loop holds about 0.165 s of delay in four lines, which by Schroeder's rule (total delay ≥ 0.15 × decay time) supports about 1.1 s. A breakdown wash of several seconds is out of reach for this structure.
- Nothing arrives for the first 30 ms and the first 100 ms are sparse, which reads as a slap more than a room.
- The two channels are strongly anti-correlated. A decorrelated reverb sits near zero. At −0.68 most of the tail cancels when the output is summed to mono, as on many club systems and phone speakers.

The tempo delay is healthy: repeats at dotted eighths fall by about 11 dB each (−18, −29, −40 dB at the default setting).

## 1.7 Drums

Source: `scripts/drums.cjs`.

| Sound | Finding |
| --- | --- |
| Kicks | 87–92% of energy below 120 Hz; the peak above 1 kHz is 8–12 dB under the full peak. Tails settle at 47, 51, 53 and 55 Hz and last 228–255 ms to −20 dB (an eighth note at 125 BPM is 240 ms) |
| Kick tuning | Fixed per kit, whatever the key. Offsets from the nearest note of the tonic chord range from 4 cents (Acid House) to 158 cents (Hard Party); Afro House is 132 cents off, Garage 96 |
| Hats, shaker | Bright by themselves: centre near 9.2 kHz, 66–68% of energy above 8 kHz |
| Claps | Centre 3.2–4.8 kHz; mono source panned 4.5% left |

## 1.8 Vocals

Source: `scripts/vocals.cjs` and `scripts/vocal_level.cjs`.

| Measure | Value |
| --- | --- |
| Bank | 131 clips, 110 distinct lyrics, 29 sets, one singer |
| Clip loudness while singing | −16.6 to −10.6 dBFS, a 6 dB spread between clips |
| Level range inside a clip | Median 20 dB between quiet and loud frames |
| Energy share above 10 kHz | Median −26 dB (range −37 to −8) |
| Energy share 5–10 kHz (sibilance) | Median −26 dB, range −34 to −8: some clips need de-essing, most do not |
| Voice against backing while singing | 8.5–11.6 dB below broadband; 1–6 dB above it in 1–4 kHz |
| Phrase-to-phrase level spread in a mix | 2.3–9.6 dB |
| Distinct clips heard in 72 bars | 5 (4–5 distinct lyrics) |
| Bars containing singing | 21–29% |
| First vocal after a drop downbeat | Median 4 bars later |
| Drops with a vocal ending on the downbeat | 0% in nine presets; 13–25% in Garage, Tech House, Hard Party |

## 1.9 Auto DJ hand-over

Source: `scripts/transition.cjs`, Deep House into Piano House at the ~1 min pace.

The change takes four bars. The outgoing track loses its lead, then chords, then bass; the last two bars are kick and percussion at −16 to −17 dBFS; the next track starts on the following downbeat at full level (−11.9 dBFS) with every instrument. The two tracks never sound together, and no bass line is ever swapped under a shared groove.

## 1.10 Processing headroom

Source: `scripts/perf.cjs`, one Node thread on an Apple M4 Pro.

All presets render 53–64 times faster than real time, 0.041–0.050 ms per 128-frame block against the 2.67 ms a browser allows at 48 kHz, with at most 28 of 64 voices sounding. That is under 2% of the budget on this machine. Even a device ten times slower has room for per-voice filters, a larger reverb and a drum bus. Browser audio threads vary, so confirm in the worklet before committing.
