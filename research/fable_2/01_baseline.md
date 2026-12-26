# 01 · What Houser plays today

[Index](README.md) · Scripts: [baseline_score.cjs](scripts/baseline_score.cjs), [baseline_audio.cjs](scripts/baseline_audio.cjs) · Data: [baseline_score.json](data/baseline_score.json), [baseline_audio.json](data/baseline_audio.json)

Everything here was measured on revision `36c8cd4` plus the uncommitted working tree, with factory presets in Manual mode and default vocals. No listening test was involved. These numbers describe the score and the rendered audio, not how good it sounds.

- **Score metrics:** 12 presets × seeds 0–47 × 128 bars (about 4 minutes per run), from `make_score` without audio.
- **Audio metrics:** 12 presets × seeds 21 and 71 × 64 bars at 48 kHz, through the real `create_houser` mixer, plus one isolated-channel render per instrument (seed 21, bars 9–24).

## Loudness, dynamics and spectrum

Measured with FFmpeg's EBU R128 meter, cross-checked by a JavaScript BS.1770 implementation (they agree to 0.1 LU). Ranges cover both seeds.

| Preset | Integrated LUFS | True peak dBTP | PLR dB | LRA LU | Side/mid dB | Tilt 100 Hz–10 kHz, dB/oct | Share of power below 100 Hz |
|---|---:|---:|---:|---:|---:|---:|---:|
| Deep House | −12.8 / −12.5 | −1.1 | 11.4–11.7 | 6.3–6.6 | −16.5 | −2.6 / −3.0 | 74–76% |
| Piano House | −11.9 / −11.7 | −1.0 | 10.7–10.9 | 6.4–6.7 | −14.5 | −3.0 / −2.9 | 65% |
| Afro House | −13.0 / −13.1 | −0.5 / −1.2 | 11.9–12.5 | 6.2–7.0 | −15.1 | −2.8 / −2.7 | 76–78% |
| Garage | −12.9 / −12.6 | −1.0 | 11.5–11.9 | 8.2–8.8 | −19.8 | −2.7 / −3.0 | 68–76% |
| Acid House | −10.9 | −1.1 | 9.8 | 10.3–10.4 | −27.0 | −3.5 / −3.2 | 65–71% |
| Tech House | −12.3 | −1.1 | 11.2 | 9.9–10.0 | −25.2 | −2.7 / −2.6 | 81% |
| Relaxing Beach | −12.7 / −13.5 | −1.1 / −1.2 | 11.5–12.4 | 5.5–6.0 | −11.2 | −3.6 / −3.1 | 56–72% |
| Beach | −12.5 / −12.7 | −1.1 / −1.2 | 11.4–11.5 | 5.7–6.4 | −12.7 | −3.3 / −3.1 | 68–69% |
| Hard Beach | −12.0 / −12.1 | −1.1 | 10.9–11.0 | 7.1–7.7 | −15.9 | −2.9 / −3.0 | 71–72% |
| Relaxing Party | −13.2 / −13.6 | −1.2 | 12.0–12.4 | 5.0–5.4 | −13.4 | −2.8 / −2.7 | 69–71% |
| Party | −12.2 / −12.0 | −1.1 | 10.9–11.1 | 7.1–7.7 | −15.5 | −3.1 / −3.2 | 57–59% |
| Hard Party | −11.6 / −11.7 | −1.0 / −0.9 | 10.6–10.8 | 8.6–10.2 | −24.9 | −2.6 / −2.5 | 78% |

- **Loudness is −10.9 to −13.6 LUFS,** with PLR of 9.8–12.5 dB and true peaks near −1 dBTP. Compare with the commercial targets in [02_mix_and_master.md](02_mix_and_master.md).
- **The low end dominates.** The 63 Hz octave band holds most of the power: it sits 1.2–3.1 dB below the total, and 56–81% of all power is below 100 Hz. The 31.5 Hz octave is 11–26 dB below the total, so there is little real sub below about 45 Hz.
- **Tilt depends on how you measure it.** Using Pestana et al.'s method (a log-log regression of mean FFT magnitude, 100 Hz–10 kHz, every bin weighted equally; see [02](02_mix_and_master.md)), four presets measure −0.48 to −0.72. That's at or above the published electronic-music average of −0.746, so Houser is not dull overall. Sampled evenly per octave instead, the same spectra measure −0.88 to −1.04. The gap between the two means the curve sags: a steep fall from 100 Hz to about 1 kHz under a very heavy sub, then a flatter top. The 1/3-octave power slope in the table (−2.5 to −3.6 dB/oct) is the per-octave view. **Correction to an earlier draft:** this page first said the highs were low; the per-bin method doesn't support that. Whether 56–81% below 100 Hz is too much needs measuring against reference tracks with the same script.
- **Stereo:** the Tech, Acid and Hard Party presets are nearly mono (side 25–27 dB below mid). Sub-bass is mono everywhere (side below 120 Hz is 50–67 dB down), which is correct.

### Section contrast (seed 21)

| Preset | Hook LUFS | Drop LUFS | Break LUFS | Last 2 bars of build | First 2 bars of drop | Power below 100 Hz, break → drop |
|---|---:|---:|---:|---:|---:|---:|
| Deep House | −12.3 | −12.3 | −19.0 | −19.5 | −12.7 | −47.7 → −1.0 dB |
| Piano House | −11.4 | −11.4 | −17.9 | −18.9 | −12.0 | −42.9 → −1.8 dB |
| Afro House | −12.5 | −12.5 | −19.2 | −23.4 | −12.8 | −49.9 → −1.1 dB |
| Garage | −12.4 | −12.3 | −21.3 | −22.6 | −12.7 | −38.8 → −1.3 dB |
| Acid House | −10.6 | −10.6 | −21.7 | −23.1 | −10.6 | −45.2 → −1.9 dB |
| Tech House | −12.0 | −11.9 | −22.3 | −22.2 | −12.0 | −40.1 → −0.9 dB |
| Relaxing Beach | −12.1 | −12.3 | −17.7 | −25.1 | −13.4 | −42.8 → −2.4 dB |
| Beach | −12.0 | −12.2 | −18.3 | −24.0 | −13.2 | −40.8 → −1.7 dB |
| Hard Beach | −11.5 | −11.5 | −19.3 | −22.0 | −11.6 | −44.9 → −1.4 dB |
| Relaxing Party | −12.7 | −12.8 | −17.8 | −21.8 | −13.8 | −52.5 → −1.5 dB |
| Party | −11.8 | −11.8 | −19.1 | −20.2 | −12.4 | −42.9 → −2.2 dB |
| Hard Party | −11.3 | −11.2 | −21.6 | −21.4 | −11.0 | −38.3 → −1.1 dB |

- **The drop is exactly as loud as the hook** (within 0.2 LU in every preset), and its spectrum matches apart from 1–2 dB more energy above 5 kHz from the crash and sweep. All the contrast comes from the break being 6–11 LU quieter and from the bass returning.
- **The build doesn't build.** The last two bars of the build land within 0.5 LU of the break, or up to 7.4 LU quieter. Only brightness rises: the share of energy above 5 kHz climbs 5–20 dB from break to build. Commercial build-ups normally rise in loudness and density until a short gap before the drop; see [03_arrangement_and_drops.md](03_arrangement_and_drops.md).
- **The first two bars of the drop are often quieter than the hook** (up to 1.3 LU), because the first drop bar is stripped back.

### Channel balance (seed 21, bars 9–24, LU relative to the full mix)

| Preset | Kick | Bass | Chords | Lead | Pad | Clap | Hats | Perc |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Deep House | −5.2 | −5.2 | −5.7 | −13.1 | −13.3 | −16.9 | −17.1 | −24.1 |
| Piano House | −4.9 | −5.6 | −3.9 | −11.9 | −21.4 | −17.0 | −16.2 | −29.7 |
| Afro House | −4.0 | −3.8 | −12.3 | −15.4 | −17.4 | −17.9 | −16.9 | −14.7 |
| Garage | −2.7 | −4.9 | −12.5 | −14.3 | −23.0 | −14.0 | −14.7 | −25.9 |
| Acid House | −4.8 | −2.5 | −19.1 | −27.7 | −30.9 | −16.0 | −17.5 | −26.3 |
| Tech House | −3.0 | −4.4 | −15.1 | −17.6 | −28.2 | −16.0 | −13.7 | −24.0 |
| Relaxing Beach | −5.7 | −4.4 | −6.1 | −12.5 | −17.2 | −16.3 | −20.1 | −21.2 |
| Beach | −4.5 | −4.8 | −6.5 | −15.0 | −18.5 | −18.1 | −18.5 | −19.9 |
| Hard Beach | −3.7 | −4.5 | −8.7 | −12.6 | −20.2 | −19.0 | −15.7 | −16.0 |
| Relaxing Party | −4.7 | −4.4 | −8.2 | −10.1 | −17.3 | −14.3 | −17.5 | −28.5 |
| Party | −4.5 | −5.3 | −5.2 | −12.7 | −20.5 | −16.4 | −15.4 | −28.5 |
| Hard Party | −3.4 | −3.8 | −15.4 | −16.8 | −26.9 | −16.2 | −13.9 | −24.3 |

The voice is left out because it's silent for most of the window, which makes an averaged figure misleading. Kick and bass carry the mix at 3–6 LU below the total each. The clap and hats sit 10–15 LU below the kick. Short transients read low on an integrated meter, so treat these as relative figures for A/B comparison, not targets.

## Structure

| Preset | BPM | Key | Swing % | Musical idea, bars (s) | First drop, s | Longest kickless stretch, s |
|---|---:|---|---:|---:|---:|---:|
| Deep House | 122 | F minor | 56.9 | 52 (102) | 47.2 | 15.7 |
| Piano House | 125 | A♭ major | 54.2 | 48 (92) | 61.4 | 15.4 |
| Afro House | 120 | D minor | 53.6 | 64 (128) | 64.0 | 16.0 |
| Garage | 128 | G dorian | 63.7 | 60 (113) | 60.0 | 15.0 |
| Acid House | 126 | A minor | 52.9 | 60 (114) | 61.0 | 15.2 |
| Tech House | 129 | F♯ phrygian | 55.2 | 48 (89) | 59.5 | 14.9 |
| Relaxing Beach | 112 | C major | 58.2 | 64 (137) | 68.6 | 17.1 |
| Beach | 120 | A major | 55.6 | 64 (128) | 64.0 | 16.0 |
| Hard Beach | 125 | D dorian | 55.0 | 48 (92) | 61.4 | 15.4 |
| Relaxing Party | 118 | G dorian | 57.1 | 64 (130) | 65.1 | 16.3 |
| Party | 126 | F minor | 53.8 | 48 (91) | 61.0 | 15.2 |
| Hard Party | 132 | E♭ minor | 51.3 | 48 (87) | 58.2 | 14.5 |

- **Every section is 8 bars.** The breakdown is always 4 bars of Break followed by 4 bars of Build ([score.js:383](../../src/music/score.js)). The longest stretch without a kick is 14.5–17.1 seconds in every preset and every seed.
- **A musical idea lasts 48–64 bars (87–137 s).** After that, `begin()` composes a new progression, bass line and lead, even with Auto DJ off. Most club tracks develop one idea for 5–7 minutes. Houser never stays with an idea long enough to build to a second, bigger drop; it starts over instead.
- **Swing is a fixed delay in milliseconds,** which works out to 51–64% depending on the preset. The same setting would land differently at another tempo.

## Staging and drops

- **No staged intro.** In every preset, the median entry bar for kick, clap, hats, percussion, bass and chords is **bar 1**. The lead and pad enter at bar 1 too, except in Acid House, Tech House and Hard Party (bars 4 and 8). The voice follows at bars 2–4.
- **The drop introduces nothing new.** The first Hook and the first Drop both use all 9 channels (mean 9.0 vs 9.0). Over 576 runs, not one channel appeared in a drop that was absent from the preceding hook. The drop holds back the lead (2 bars) and pad (4 bars), and adds crash, impact and sweep.
- **One fill.** The only phrase-end fill is a snare roll. Energetic presets play it in about 13 of every 128 bars, so almost every 8-bar boundary gets the same fill. The four calm presets (both Beach styles and Relaxing Party) never play it. Garage adds a single ghost snare.

## Repetition and vocabulary

| Preset | Lead onsets in bars 3–8 that copy bars 1–2 | Bass notes on root or octave | on the fifth | Stabs with equal note levels |
|---|---:|---:|---:|---:|
| Deep House | 74.8% | 77.4% | 21.6% | 99.4% |
| Piano House | 74.5% | 77.4% | 20.6% | 99.6% |
| Afro House | 74.0% | 91.6% | 8.4% | 99.1% |
| Garage | 66.4% | 88.4% | 10.1% | 100% |
| Acid House | sparse lead | 58.6% | 31.4% | 100% |
| Tech House | sparse lead | 88.8% | 10.5% | 98.6% |
| Relaxing Beach | 73.7% | 78.7% | 17.4% | 99.4% |
| Beach | 66.0% | 75.5% | 20.5% | 99.4% |
| Hard Beach | 73.4% | 90.7% | 9.3% | 99.2% |
| Relaxing Party | 72.5% | 78.7% | 17.8% | 100% |
| Party | 76.5% | 77.4% | 21.6% | 99.6% |
| Hard Party | sparse lead | 88.1% | 10.4% | 98.6% |

- **The lead is a 2-bar loop.** Roughly three-quarters of the lead notes in bars 3–8 are exact copies (same position, same pitch) of bars 1–2. The rest are the cadence notes in bars 4 and 8 and a truncation in bar 6.
- **The bass is almost entirely root, octave and fifth** (90–100%). Only Acid House uses the flat seventh (10%). Thirds, sevenths and approach tones are essentially absent.
- **Chord stabs are flat.** In 98.6–100% of stabs, every note of the chord has the same level. The rest are build-up climbs.
- **Chords always change on the bar line.** One chord per bar ([score.js:382](../../src/music/score.js)), never pushed early.

## Low end and key

| Preset | Key | Kick settles at | Distance from tonic | from fifth |
|---|---|---|---:|---:|
| Deep House | F minor | 51 Hz (≈A♭1) | 269 c | 431 c |
| Piano House | A♭ major | 51 Hz (≈A♭1) | 31 c | 469 c |
| Afro House | D minor | 47 Hz (≈F♯1) | 428 c | 272 c |
| Garage | G dorian | 55 Hz (A1) | 200 c | 500 c |
| Acid House | A minor | 55 Hz (A1) | 0 c | 500 c |
| Tech House | F♯ phrygian | 53 Hz (≈A♭1) | 236 c | 464 c |
| Relaxing Beach | C major | 47 Hz (≈F♯1) | 572 c | 72 c |
| Beach | A major | 51 Hz (≈A♭1) | 131 c | 369 c |
| Hard Beach | D dorian | 53 Hz (≈A♭1) | 564 c | 64 c |
| Relaxing Party | G dorian | 47 Hz (≈F♯1) | 72 c | 428 c |
| Party | F minor | 51 Hz (≈A♭1) | 269 c | 431 c |
| Hard Party | E♭ minor | 53 Hz (≈A♭1) | 536 c | 164 c |

The kick's tuning comes from the kit, not the key ([drums.js:92](../../src/audio/drums.js)). Only Acid House and Piano House land within 50 cents of the tonic. Relaxing Beach and Hard Beach are close to the fifth. In half the presets, the kick sits 2–6 semitones from both the tonic and the fifth. "Settles at" is the end of the pitch sweep; the perceived pitch of a short kick is higher.

## Vocals

- **Clips:** 131 phrases, 112 with an annotated pitch. Median length is 12 sixteenths (three beats), range 5–52.
- **Shifts are small.** Across all Auto DJ modes and presets for 96 seeds, the automatically chosen vocal family needed a pitch shift of 0 semitones 30% of the time, ±1 in 47% and ±2 in 23%. It never went further. Shifts up to ±6 happen only when a user picks a distant family by hand. **Correction to the earlier suggestion list:** formant preservation is a low priority for automatic sets.
- **Stretch:** 0.82–1.09× (the 136 BPM clips slow down the most).
- **Coverage:** a vocal starts in only 11–20% of bars. That's sparse for vocal house, though fine for deep and tech house.

## Corrections to the first suggestion list

| Earlier claim | What the measurements show |
|---|---|
| Fills happen only above intensity 0.68 | True, but energetic presets hit that threshold at nearly every phrase end. The issue is one fill repeated, not too few fills. Calm presets never fill. |
| Vocal shifts reach ±6 semitones | Only for manual picks. Automatic picks stay within ±2. |
| Hats have 4 velocity levels | The level varies continuously (about 70–130 distinct values per run). The timbre never changes, because every hit replays the same buffer. |
