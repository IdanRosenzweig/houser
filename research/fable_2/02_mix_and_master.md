# 02 · Mix bus and master: density, not just level

[Index](README.md) · Prototype: [scripts/bus_chain_experiment.cjs](scripts/bus_chain_experiment.cjs) · Results: [data/bus_chain.json](data/bus_chain.json)

Confidence tags: **H** = academic or primary source; **M** = trade press or engineer; **L** = blog or forum.

## The finding

Houser isn't simply too quiet. It's **not dense enough**. At −10.9 to −13.6 LUFS it's close to what many engineers recommend for dynamic club music. But its peaks stand 3–5 dB further above its loud passages than in charting dance records. Next to a commercial track at matched loudness, Houser's drops will sound smaller.

| | Houser today ([01](01_baseline.md)) | Charting dance/electronic, 2024 |
|---|---|---|
| Integrated loudness | −10.9 to −13.6 LUFS | −8.3 ± 1 LUFS (range −11.1 to −6.0) |
| Max short-term loudness | −10.8 to −11.4 LUFS (prototype presets) | −6.1 ± 1 LUFS |
| PLR (true peak − integrated) | 9.8–12.5 dB | ≈ 6.4–11.2 dB, mean ≈ 8 |
| PSR (true peak − max short-term) | 9.8–10.3 dB | ≈ 6 dB |
| LRA | 5.0–10.4 LU | 5.5 ± 1.5 LU |
| True peak | ≈ −1 dBTP | −0.3 to +1.5 dBTP |

Chart figures: [iZotope's analysis of the 2024 Billboard Hot Dance/Electronic chart](https://www.izotope.com/en/learn/dance-electronic-analysis) (H for that chart, M as a proxy for club house). PLR and PSR are derived from their numbers. No systematic measurement of underground house releases was found. Engineers suggest −8 to −10 LUFS for deep house with 3–4 dB of limiting (L), and Ian Shepherd argues for no more than −10 LUFS short-term on the loudest parts ([SOS, 2023](https://www.soundonsound.com/techniques/ian-shepherd-loudness-dynamics), M).

**Caveat on preference:** perceived quality doesn't reliably improve with compression. Wendl & Lee found loudness and quality decoupled for electronic music ([AES 136](https://pure.hud.ac.uk/en/publications/the-effect-of-dynamic-range-compression-on-loudness-and-quality-p/), H). Hjortkjær & Walther-Hansen found no preference for less-compressed versions ([JAES 2014](https://vbn.aau.dk/da/publications/perceptual-effects-of-dynamic-range-compression-in-popular-music-), H). So every comparison must be loudness-matched ([08](08_evaluation.md)).

## What exists today

[engine.js](../../src/audio/engine.js), from the mix down:

1. Per-channel faders.
2. Kick-triggered ducking: bass fully, keys at 40% depth.
3. A "pocket" that lowers lead, chords and pad under the voice.
4. A tempo delay plus a 4-line reverb (`make_space`) and a vocal plate.
5. A mid/side width control.
6. The DJ filter.
7. A peak catcher with a soft knee at 0.87 ([engine.js:294](../../src/audio/engine.js)).

There's no bus compression, no clipping and no lookahead. The peak catcher changes gain instantly, within a single bass cycle, which can distort low notes when it engages.

## The proposed chain

Ordered from per-voice to master. Values are starting points from the research report, tuned in the prototype below.

| # | Stage | Settings | Source / confidence |
|---|---|---|---|
| 1 | **Bass harmonics for small speakers** | Add partials 2, 3 and 4 at −12 to −18 dB to the additive bass, plus some odd partials, under a control. The fundamental stays mono. | Virtual-bass research: small speakers roll off below 100–200 Hz, and odd harmonics are needed as well as even ([Moliner, Rämö & Välimäki, DAFx 2020](https://acris.aalto.fi/ws/portalfiles/portal/51973173/Eloi2020_Virtual_bass_DAFx2020.pdf), H). Houser's bass is additive, so it can add exact partials with no nonlinearity or aliasing. |
| 2 | **Kick tuned to key** | See [04](04_drums_and_groove.md) | |
| 3 | **Drum bus** (clap, hats, percussion; kick excluded) | 2:1, 20 ms attack, 100 ms release, 6 dB knee, 1–2 dB on hits | Leave the kick out of the drum group in house and techno ([MusicRadar](https://www.musicradar.com/how-to/compress-mix-bus), M) |
| 4 | **Soft clipper on kick + drum bus** | Antialiased `x/√(1+x²)`, shaving 1.5–2 dB off kick peaks | Clip-before-limit practice: 1–3 dB on the kick (gearnews, L). ADAA closed form ([Vicanek 2024](https://www.vicanek.de/articles/AADistortion.pdf), H) |
| 5 | **Sidechain** | Keep today's duck. Add a −3 to −6 dB kick duck on the reverb and delay returns; pads may go to −10 or −12 dB | MusicRadar, Guitar Center (L–M). `docs/mixing.md` already uses −4 / −7 / −12 dB curves |
| 6 | **Space** | Replace the 4-line network with an 8-line Householder FDN: 2–4 Hadamard diffusion steps, shelving damping, slow modulation on two lines. A Dattorro plate for the vocal. Keep the 248 Hz high-pass on the return. | [Signalsmith, "Let's write a reverb"](https://signalsmith-audio.co.uk/writing/2021/lets-write-a-reverb/) (M); [Dattorro 1997](https://ccrma.stanford.edu/~dattorro/EffectDesignPart1.pdf) (H) |
| 7 | **Mix bus** | Mono below 120 Hz (LR4 high-pass on the side channel only). Glue compressor: 2:1, 30 ms attack, dual release (≈100 ms fast, ≈1 s slow), RMS, stereo-linked, 1–2 dB on drops | [Giannoulis, Massberg & Reiss, JAES 2012](https://www.aes.org/e-lib/browse.cfm?elib=16354) (H). SSL-style "tickle" ≤ 4 dB (M) |
| 8 | **Master soft clipper** | ADAA `x/√(1+x²)`, 1–2 dB of peak reduction | As stage 4 |
| 9 | **Lookahead limiter** (replaces the 0.87 catcher) | 3 ms lookahead, 10 ms hold, 80 ms release, ceiling −1 dBFS sample peak live. 4× true-peak detection at −1 dBTP only in export and `render_file`. | [Signalsmith limiter](https://signalsmith-audio.co.uk/writing/2022/limiter/) (M); [ITU-R BS.1770-5 Annex 2](https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I!!PDF-E.pdf) (H) |

### Loudness modes

- **Club** (default for Party, Hard and Underground): about −10 LUFS integrated, −8 to −9 short-term on drops, PSR 7–9 dB.
- **Listening** (Beach, Relaxing, Sunset): about −14 LUFS, PLR ≥ 10 dB. Spotify normalizes to −14 and Apple Music to −16 ([Spotify](https://support.spotify.com/artists/article/loudness-normalization), H; [iZotope](https://www.izotope.com/en/learn/mastering-for-streaming-platforms), M), so exports for streaming gain nothing above that.

### CPU

The research agent's benchmarks (Node 26, Apple M4 Pro, ns per stereo sample; 1 ns ≈ 0.005% of a core at 48 kHz):

| Block | ns |
|---|---:|
| ADAA clipper | 2.3 |
| LR4 side-channel high-pass | 5.4 |
| Compressor, gain computed every 8 samples | 12 |
| Lookahead limiter, 5 ms | 13 |
| 8-line FDN | 27 |
| Dattorro plate | 50 |
| Today's `make_space` | 51 |
| 4× true-peak detector (export only) | 42 |

Stages 3–9 total roughly 70–190 ns, about 0.35–0.9% of one desktop core. Phones are unmeasured.

**Implementation note found during benchmarking:** V8 boxes mutable `let` doubles captured by closures. Hoisting DSP state into locals per 128-sample block made a clipper 7× faster (16 → 2.3 ns) and an LR4 filter 4× faster (22 → 5.4 ns). `make_space` and the render loop in [engine.js](../../src/audio/engine.js) use the closure pattern, so there may be free headroom to recover before adding anything.

## Prototype result

[scripts/bus_chain_experiment.cjs](scripts/bus_chain_experiment.cjs) renders kick, drum-bus and music stems from the unmodified engine (their sum matches the full mix to 0.1 LU). It then applies stages 3, 4 and 7–9 in JavaScript and meters with FFmpeg. Seed 21, 48 bars, target −10 LUFS:

| Preset | | LUFS | Max short-term | PSR | PLR | LRA | True peak | Drop − break |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Deep House | original | −13.0 | −11.4 | 10.3 | 11.9 | 6.9 | −1.1 | 6.7 LU |
| | chain | −10.1 | −8.8 | **7.8** | 9.1 | 4.6 | −1.0 | **4.2 LU** |
| Piano House | original | −11.8 | −10.8 | 9.8 | 10.8 | 7.1 | −1.0 | 6.5 LU |
| | chain | −10.2 | −9.2 | **8.2** | 9.2 | 5.0 | −1.0 | **4.6 LU** |
| Tech House | original | −12.4 | −11.4 | 10.3 | 11.3 | 10.4 | −1.1 | 10.4 LU |
| | chain | −10.1 | −9.2 | **8.2** | 9.1 | 8.6 | −1.0 | **8.6 LU** |

Gain reduction per stage, with the same values in all three presets:

| Stage | Reduction |
|---|---|
| Drum bus | 0.3 dB average, ≤ 1.5 dB peak |
| Drum clipper | 1.6–1.9 dB off peaks |
| Glue compressor | 1 dB average, ≤ 2.6 dB peak |
| Limiter | 2.8–4.6 dB peak |

1. **The chain reaches the density target.** PSR falls from about 10 to 7.8–8.2 dB at −10 LUFS with true peak held at −1.0 dBTP.
2. **It costs contrast.** The break-to-drop difference shrinks by 1.8–2.5 LU, because the drop is compressed and limited while the quieter break passes untouched. Since the drop already brings nothing new ([01](01_baseline.md)), **ship the master chain together with the arrangement work in [03](03_arrangement_and_drops.md)**: a longer, quieter break, a build that rises, and new material at the drop. The other option is to compress the break the same amount. Don't ship the chain alone and expect bigger drops.
3. **Listen to it:** the WAVs are in `dist/fable_2_research/` (gitignored). Each preset has `*-A-original` and `*-B-chain` at their native loudness, plus `*-matched` copies at −14 LUFS for a fair comparison. No listening test has been run. The FFmpeg compressor has a single release, so the prototype is JavaScript; use it to tune values, not as shipping code.

## Low end

- **Most of the energy sits in the 63 Hz octave,** and 56–81% of all power is below 100 Hz ([01](01_baseline.md)). Whether that's too much needs reference tracks measured with the same script. Mike Senior suggests putting the bass mostly below 70 Hz, with kick peaks near 50 and 100 Hz, and checking mixes through a 100 Hz high-pass ([SOS](https://www.soundonsound.com/sound-advice/q-what-will-give-my-electronic-tracks-real-low-end-impact), M).
- **Kick and bass phase is pitch-dependent.** The [research/astra/low-end](../astra/low_end/README.md) experiment (another session in this repo) found a 4 ms bass delay helped every G1 start but hurt 150 of 155 other pitches. Fix overlaps by pitch: shorten the kick tail or bass attack per note pair, or duck only the bass's sub band. Never use a global offset.
- **Spectral balance:** Houser's slope measured by Pestana's method is −0.48 to −0.72, against the electronic-music mean of −0.746 ([Pestana et al., AES 135](https://joshreiss.github.io/documents/2013/Pestana%20Ma%20Reiss%20-%20AES135.pdf), H). Overall brightness isn't the problem. Sampled per octave, the curve sags between 100 Hz and 1 kHz. Check low-mid presence (keys, clap body) against references before adding broad EQ.

## Order of work

1. Hoist DSP state out of closures in the render loop and `make_space`, and measure the headroom gained.
2. Lookahead limiter and master clipper. This removes the instant-gain distortion even at today's loudness.
3. Drum bus, glue compressor and mono-below-120 Hz.
4. Loudness modes, with true-peak checking in export.
5. Return ducking and the new reverb.
6. Bass harmonics, A/B tested on laptop and phone speakers specifically.

Ship stages 2–4 together with the drop changes in [03](03_arrangement_and_drops.md).
