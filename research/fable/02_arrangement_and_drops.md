# 2. Arrangement, builds and drops

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**This is the change I would make first.** A drop works by contrast, and today there is none to release: the drop measures within 0.3 dB of bar 1 and replays the hook's notes exactly. Everything here lives in [score.js](../../src/music/score.js) plus a few automation lines in [engine.js](../../src/audio/engine.js), needs no new DSP, and is testable with numbers.

## What the research says a drop needs

Solberg (2014) and Solberg & Dibben (2019) studied house tracks at 118–128 BPM, the second with 24 listeners and skin-conductance measurements. The features they found in every break routine:

- A U-shaped level curve: a sudden dip at the breakdown, a **gradual rise** through the build, the maximum at the drop.
- Bass and kick removed suddenly and reintroduced.
- Rising "uplifter" sounds with a volume ramp, then a falling sound that marks the drop.
- A drum roll that subdivides (quarters, eighths, sixteenths) so the tempo seems to accelerate.
- A large spectral change at the build-to-drop boundary: a high-frequency-heavy build, then the lows return.
- A contrasting breakdown: new or transformed material, often the vocal.

The strongest body responses went to the track with the highest level, a contrasting breakdown, long uplifters with a volume ramp, and a drum roll. Practitioner analyses agree and add that layers enter or leave every 8 or 16 bars, that a second drop keeps the energy but changes the hook, bass or drums, and that a new sound often arrives just before the drop.

## What Houser does today

| Research feature | Houser | Evidence |
| --- | --- | --- |
| Gradual rise through the build | Missing. The last build bar is 2.2 dB below the first break bar (median) and 12.7 dB below the drop | [1.1](01_measurements.md#11-sections-are-indistinguishable) |
| Kick and bass removed and returned | Present | Break has no energy below 150 Hz |
| Subdividing drum roll | Present but quiet: snare on halves, quarters, eighths, sixteenths over bars 5–8 with a pitch rise, starting near a fifth of clap level and reaching about 60% of it on the last hits | `score.js` lines 505–518 |
| Uplifter with a volume ramp | One noise riser of one or two bars at level 0.125–0.255 | `score.js` line 461 |
| Filter opening | Present on chords, lead and pad only: closes to about 420 Hz through the break, opens through the build | `engine.js` lines 165–167 |
| Thin moment at the drop | Present: one beat of near-silence, then a stripped first bar | `engine.js` line 161, `score.js` line 452 |
| Maximum at the drop | Missing. The drop equals the opening groove | [1.1](01_measurements.md#11-sections-are-indistinguishable) |
| New material at the drop | Missing. 100% of notes repeat the hook; fewer chord and lead events than the hook | [1.2](01_measurements.md#12-the-same-notes-return) |
| Contrasting breakdown | Partly. Same chords, same lead (see the music study); the vocal bridge enters | `score.js` lines 565–590 |
| Layers changing every 8 bars | Barely. Groove to Hook adds 2.7 hat events per bar; Lift adds ride and tambourine | [1.2](01_measurements.md#12-the-same-notes-return) |

The machinery is mostly there. What is missing is the planning: nothing is ever held back, and the build's layers are mixed too low to carry a rise.

## Proposals

### A1. Give each track an energy plan

Add a per-section layer table that every instrument consults, replacing the scattered `full`, `peak`, `dub` and `stripped` tests. Each layer has a level from 0 (absent) to 3 (featured).

| Layer | Groove 1–4 | Groove 5–8 | Hook | Lift | Break | Build | Drop 1 | Drop 2 or later |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kick, clap | 2 | 2 | 2 | 2 | 0 | 0 or filtered | 3 | 3 |
| Closed hat, shaker | 1 | 2 | 2 | 3 | 0 | roll | 3 | 3 |
| Open hat on the offbeat | 0 | 1 | 2 | 2 | 0 | 0 | 3 | 3 |
| Ride, tambourine | 0 | 0 | 0 | 2 | 0 | 0 | 3 | 3 |
| Bass | roots only | roots only | reduced | reduced | 0 | 0 | **full line** | full, varied |
| Chords | 0 or filtered | 1 | 2 | 2 | bed | tightening | 2 | 3 |
| Lead | 0 | hint | 2 | 2 | fragment | shortening loop | 2 | **doubled** |
| Vocal | 0 | tag | call | call | bridge | stutter | lands on 1 | call |

Rules that matter more than the exact cells:

- Bar 1 starts with at most kick, hats and a reduced bass. Add one layer every four or eight bars.
- No section before the first drop may use every layer at level 3.
- "Reduced" bass keeps the rhythm's first and strongest notes on the chord root and drops octave pops, fifths and pickups. The pattern tables already mark these (`lift`, `accent` in `bass_notes`).
- Short Auto DJ tracks (40 bars at the ~1 min pace) keep the same ordering but compress Groove to four bars.

Expected measurements: opening groove at least 4 dB under the drop; each pre-drop section 1–2 dB above the previous; first drop the loudest and widest phrase so far.

### A2. Reserve one idea for the drop

Pick one "reveal" per track from the seed, and keep it out of everything before the first drop:

1. The full bass line (before it: roots only).
2. The lead an octave up, or doubled by a second instrument a third or an octave above.
3. A second chord layer (for example organ stabs answering piano).
4. A countermelody built from the hook's contour, inverted or offset by two beats.
5. The open hat and ride pattern (before it: closed hats only).

The reveal makes the drop measurably new. Acceptance test: in bars 3–8 of the first drop, under 70% of pitched notes may repeat the hook's position and pitch (today: 100%).

### A3. Make later drops differ

The second drop keeps drop 1's material and changes one thing: add the next reveal from the list, swap the bass rhythm for its paired answer (the tables in `score.js` already hold call and answer patterns), or put the vocal hook on top. Published arrangement guides describe exactly this: same energy, varied hook, bass or drums.

### A4. Build a rise that rises

Keep the existing roll, riser and filter, and change their gain and shape so the build's upper bands approach the drop while the lows stay out.

| Element | Today | Proposed |
| --- | --- | --- |
| Snare roll | Reaches about 60% of clap level on the last hits | Velocity ramp to about clap level by the last bar, opening filter, pitch rise kept |
| Riser | One, 1–2 bars, quiet | Two layers over the full four bars: noise with a rising band-pass (existing `Rise`), and a pitched rise in key (the tonic or fifth gliding up an octave); gain ramps across all four bars, not only the last one |
| Kick | Silent for 8 bars | Per-style variant: silent (deep, piano), or returning for the last two bars through a rising high-pass (tech, hard) so the pulse is felt without sub |
| High-pass on the music | None (a low-pass opens instead) | Sweep a high-pass on chords, lead and pad from about 100 Hz to 400–800 Hz over the last two bars, so the drop's low end is a release. The bipolar master filter in `engine.js` can already do this |
| Lead or vocal | Lead mostly silent | Loop the first bar of the hook, then its first half, quarter and eighth over the last four bars. I found no published scheme for exact lengths; treat this as a design choice |
| Reverb | Unchanged | Send rises through the build and is cut on the silent beat |
| Harmony | The cycle's own chords | Hold a tension chord (V, or ♭VII in minor) through the last two bars and resolve on the downbeat. One anecdotal source only |
| Gap | One beat at 8% level | Keep, and vary by seed: one beat, two beats, or a half bar holding only a vocal tag and reverb tail |

Where the build stands now, last bar against the drop (12 presets × 2 seeds): above 2 kHz it is −2.7 dB in the median preset (−7.8 to −0.6), so the very end is already bright; at 0.5–2 kHz it is −6.7 dB (−16.2 to −4.2); below 150 Hz it is −31 to −40 dB. The missing parts are the body and a rise that starts four bars out instead of in the last one.

Target curve: RMS rises by at least 6 dB from the first break bar to the last build bar, bar by bar; the last build bar within 3 dB of the drop both above 2 kHz and at 0.5–2 kHz in every preset; energy below 150 Hz stays at least 20 dB under the drop until the downbeat.

### A5. Make the breakdown its own place

- Let the listener miss the riff: no lead for the first four bars (the experiment in the music study), then a fragment.
- Carry it with the vocal bridge through a long reverb (needs [M5](04_mix_and_master.md)).
- Change the harmony's surface: hold the chords as a bed with the filter closed, move the top voice, or use the progression's paired alternative for four bars.
- Vary length. Today every break is 4 + 4 bars. Offer 8 + 8 at the ~2 min pace and for the second break; analyses of released house report 8, 24 and 32-bar breakdowns, with the first usually shorter than the second.

### A6. Sharpen the downbeat

The stripped first bar matches what Solberg calls a micro vacuum. Two refinements:

- Add a falling sound that marks the drop (a downward sub sweep or a reversed version of the riser). The current `Impact` and `Sweep` play at levels of 0.07–0.21 and barely register: the first drop bar measures about 0.5 dB below the bars that follow.
- Offer a variant where the full band returns on beat 2 instead of bar 2, as in the "Icarus" analysis.

### A7. More ways to end a phrase

The only fill is a snare roll in bar 8. Rotate by seed and section: kick drop-out on beat 4, hat roll in thirty-second notes, reverse cymbal into the bar line, a bass slide up to the next root, a one-beat filter dip, a vocal tag thrown into the delay.

### A8. Longer hand-overs between tracks

Real house blends overlap two records for 16 bars or more: the incoming track's drums arrive first with its bass cut, and the bass lines swap on a phrase boundary. Houser's four-bar change never overlaps two tracks ([1.9](01_measurements.md#19-auto-dj-hand-over)).

A full two-deck blend needs two scores and per-deck equalisation in the engine, which is the largest change in this document. A cheaper first step inside the present design:

1. Start the incoming track's drum pattern and percussion 8 bars before the change (today: 2), under the outgoing bass and chords.
2. In the last 4 bars, high-pass the outgoing bass and chords upward while the incoming bass enters with its roots only.
3. Swap the kick kit on the phrase boundary, as now.

The queue already weighs key distance and tempo. Standard advice is the same or adjacent key on the Camelot wheel and never two full bass lines at once.

## Order and effort

| Step | Size | Depends on |
| --- | --- | --- |
| A1 energy plan | Medium: touches most of `play_step` | none |
| A2 reveal | Small after A1 | A1 |
| A4 build | Small to medium | none; the pitched riser needs one new one-shot or voice |
| A6 downbeat | Small | none |
| A3 later drops | Small | A2 |
| A5 breakdown | Medium | Better with the new reverb |
| A7 fills | Small | none |
| A8 hand-overs | Medium (cheap version) or large (two decks) | A1 |

## Risks

- The composition view replays the score from a snapshot. New random choices must come from their own seeded stream, as `human()` does, or old seeds will rewrite.
- [tests/music/drops.cjs](../../tests/music/drops.cjs), [tests/ui/contrast.cjs](../../tests/ui/contrast.cjs) and [tests/music/arrangement.cjs](../../tests/music/arrangement.cjs) encode the current forms and will need new expectations.
- A quieter opening makes the first seconds less impressive in a quick audition. Keep an option to start at the hook for loops and demos.
