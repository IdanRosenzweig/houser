# 05 · Harmony, bass and hooks

[Index](README.md)

Confidence tags: **H** = academic or primary source; **M** = practitioner analysis (mostly Attack Magazine and MusicRadar); **L** = blog or crowd-sourced. Semitones are measured above the chord root.

## What the score does today (from [01_baseline.md](01_baseline.md))

- **Chords:** diatonic stacked sevenths plus one rootless ninth shape, voice-led in MIDI 51–76 ([score.js:109](../../src/music/score.js)). One chord per bar, always on the bar line. 98.6–100% of stabs play every note at the same level.
- **Bass:** 90–100% of notes on root, octave or fifth. Rhythm comes from a 2-bar question-and-answer table.
- **Lead:** a 2-bar rhythm with a contour indexed by note number. About 75% of lead notes in bars 3–8 copy bars 1–2. Clashes are snapped to a chord tone after the fact.

## H1. Represent chords chromatically, not as scale degrees

Many defining house moves aren't diatonic:

- Kerri Chandler's parallel minor-seventh runs (G♯m7–A♯m7–Dm7–F♯m7)
- ♭II colour chords (the A maj9 in "Break My Soul")
- Borrowed iv or v
- Slash chords over a held bass

Scale-degree arrays ([score.js:10](../../src/music/score.js)) can't express these. The Faraldo/Herrera/Jordà house-loop study proposes chromatic Roman numerals for the same reason ([TENOR 2017](https://zenodo.org/records/924173), H).

Proposed entry: `{root: semitones from tonic, q: quality, v: voicing id, bass?: offset, push?: true}`. Keep `degree` only as a derived field for the lead's scale choice.

## H2. A voicing library per style

| Id | Semitones | Where it comes from |
|---|---|---|
| `m7_inv3` | [−2, 0, 3, 7] | Kerri Chandler's signature: seventh in the bass ([Attack](https://www.attackmagazine.com/technique/passing-notes/kerri-chandler-chords/), M) |
| `m11_no5` | [−2, 3, 5] | Chandler usually omits fifths (M) |
| `m11add9` | [−2, 0, 2, 5] | "Harder Gets Higher" (M) |
| `m11_cluster` | [3, 5, 7, 10] | Dark deep-house stab ([Attack, chord stabs](https://www.attackmagazine.com/technique/passing-notes/levelling-up-your-chord-stabs/), M) |
| `m9_open` | [10, 14, 15, 19] | Bright open minor ninth ([MusicRadar](https://www.musicradar.com/how-to/how-to-create-deep-house-minor-ninth-chords), M) |
| `no3_579` | [7, 10, 14] | No third, so it works over major or minor; Ian Pooley ([Attack, parallel chords](https://www.attackmagazine.com/technique/passing-notes/parallel-chords/), M) |
| `maj7_rootless` | [4, 7, 11] | Motor City Drum Ensemble parallel shape (M) |
| `maj9` | [4, 7, 11, 14] | General |
| `dom13` | [10, 14, 16, 21] | Chandler's chained ii–V's ("Rain", M) |
| `sus9`, `six9`, `quartal` | [5, 7, 10, 14], [4, 9, 14], [5, 10, 15] | Standard jazz voicings. No house-specific source found. |

Habits worth encoding (M): leave the root out of stabs when the bass plays it; alternate voicings of the same chord; move one voice by a semitone into the next chord; **parallel mode** (one fixed shape transposed) for Deep, Garage and Tech.

Houser's `Parallel` harmony is already parallel minor sevenths. Extend it to the shapes above and allow non-diatonic roots.

## H3. Progressions per style (root offset + quality)

| Style | Loops |
|---|---|
| Deep | [0m7, 7m7, 5m7] (Chandler i–v–iv); [0m7, 3maj7, 7m7] (MAW "To Be In Love", [Attack](https://www.attackmagazine.com/technique/passing-notes/passing-notes-deep-house-chords/), M); parallel [0m7, 2m7, 6m7, 10m7]; two chords in one bar [0m11, 8m13] |
| Piano / M1 | i7–iv7 vamp [0m7, 5m7] with ♭II maj9 added late ("Break My Soul", [Stereogum](https://stereogum.com/2197029/beyonce-break-my-soul-music-theory/columns/in-theory), M); [0maj, 10maj7, 0m9, 2m9] (Faraldo corpus, H) |
| Soul / disco | [0m7, 5m7, 8maj7, 3maj7] ([Attack, disco chords](https://www.attackmagazine.com/technique/passing-notes/lessons-from-disco-chords/), M) |
| Journey / Fingers | [0m(add9), 8maj7, 10(add9)] ("Can You Feel It", Hooktheory, L); the axis loop i–♭VI–♭III–♭VII, where the melody decides the tonic ([Richards, MTO 23.3](https://mtosmt.org/ojs/index.php/mto/article/view/308), H) |
| Garage | [0m7, 2m7♭5, 7dom7, 0m7], short offbeat stabs (blog, L) |
| Afro / Tech / Acid | one chord ([0m9]) or [0m]→[10m]; riffs on root and fifth only, which fit any chord |

## H4. Push the changes, add colour

- **Anticipation.** Stabs often play the next chord on the last sixteenth of the bar. In Chandler's "Checkmate" the new chord enters on step 16 of the bar (M). MusicRadar's Chicago pattern pushes chords 1–3 sixteenths early (M). Proposed: P(push to step 15) = 0.4 per stab change. **Houser never does this today.**
- **Fill chord every fourth bar** (P = 0.25): a parallel shift of +5 or +6 over a held bass, as in MCDE's Cmaj7 loop that drops F♯maj7 and Fmaj7 in every four bars (M).
- **Bass not on the root** (P = 0.2): the bass takes the 3rd, 5th or 7th under the chord, producing slash chords (Attack's parallel-chords rule, M).
- **Why surprise works:** pleasure peaks for a surprising chord in a predictable context, or an expected chord in an uncertain one (Cheung et al., *Current Biology* 2019, about 80,000 Billboard chords, H). In practice: a stable loop for 8–16 bars, then one colour chord at a phrase boundary.

**Correction to the first suggestion list:** I had proposed a key change for the final drop. The research found no evidence that house tracks modulate ("Break My Soul" doesn't, and DJ key-mixing assumes one key per track, L). Use colour chords instead of a key lift.

## H5. Bass grammar

Tokens per sixteenth: `R` root, `O` octave, `5`, `7`, `9`, `3`, `A` approach (±1 semitone into the next root), `g` ghost (gate 0.3, −30 velocity), `-` tie, `.` rest.

| Pattern | Grid | Source |
|---|---|---|
| Off-beat | `..R...R...R...R.` | [Attack, Low-End Theory](https://www.attackmagazine.com/technique/tutorials/low-end-theory-exploring-eight-common-bassline-styles/), M |
| Rolling (tech house) | `R...5ROR R...5ROR`, kick steps 60% gate and velocity 110, others 90–100% gate and velocity 70–80; bar 4 walks 5→♭6→6→♭7 | Producer School blog, L |
| Tresillo | `R..R..R.` ×2 | General; 3+3+2 per Butler |
| 3+3+3+3+4 | `R..R..O..R..5...` | [Butler, MTO 7.6](https://mtosmt.org/issues/mto.01.7.6/mto.01.7.6.butler.html), H: asymmetric groupings over an even kick are pervasive in EDM |
| Acid | 16 steps (optionally 13 or 11 for phasing), accent and slide flags at ≤ 25% density, slides paired with staccato, accent just before a kick | [Roland](https://articles.roland.com/?p=92325), M |

Rules from Attack's bassline tips ([5 tips](https://www.attackmagazine.com/technique/passing-notes/5-tips-to-improve-your-synth-basslines/), M):

1. **Delay the downbeat:** keep roots off the downbeats in bars 1–4 so that landing on them later hits harder.
2. **Fill gaps** with sixteenth runs of chord tones. Use octave shapes 1-5-8, 1-5-9, 1-7-8, 1-3-7.
3. **Ghost notes** just before and after fills.
4. **Length zones** over 8 bars: long roots (bars 1–4), short and plucky (5–6), longest (7–8).
5. **Approach the next root** from a semitone away, as Chandler does (M).
6. **Answer the stabs:** the bass rests where the stabs hit (call and response, M).
7. **Pedal mode:** hold 0 or 7 under changing chords.

Target vocabulary share for walking styles (Deep, Piano, Garage, Soul): 65–80% root/octave/fifth, the rest thirds, sevenths, ninths and approach tones. Keep Tech and Acid closer to today.

## H6. Hooks: memorable by design

Research findings:

- **Recognizability** in the Hooked! game data (321 songs) rose with vocal prominence (the strongest effect), conventional melody and harmony, timbral recurrence and melodic repetitiveness. Content features explain only about 10% of the variance ([Van Balen et al., ISMIR 2015](https://archives.ismir.net/ismir2015/paper/000148.pdf), H).
- **Self-ratings are unreliable:** players are poor at predicting their own recall, so test recall rather than asking about catchiness (Burgoyne et al., ISMIR 2013, H).
- **Earworms** have common overall contours (rise then fall) but less common slopes between turning points ([Jakubowski et al. 2017](https://research.gold.ac.uk/19405), H).
- **Distinctiveness:** motifs rare within the set but typical of the genre predicted true recognition (Müllensiefen & Halpern, *Music Perception* 2014, H). Rule: genre-typical motifs that are distinctive within the track.
- **Ignoring the chords is normal:** melodies often disregard them ("melodic-harmonic divorce", Temperley 2007, H). "Can You Feel It" rides a 1–5 riff over every chord (M).
- **Explicit repetition:** neural continuation doesn't reliably bring a theme back, so recurrence must be planned (Theme Transformer, [Shih et al.](https://arxiv.org/abs/2111.04093), H). A rule-based system can simply plan it.

Proposed replacement for "contour, then snap":

1. **Hook cell:** 2–4 notes from {1, 5, ♭7, 9} or the tonic pentatonic, with a rhythm distinct from the bass and stabs.
2. **Phrase plan per 8 bars:** AAAB, AA′AB or 2+2+4. The hook appears at least 4 times, each repeat with at most one change: transpose to a common tone, shift by a sixteenth or eighth, octave-jump the last note, truncate, or answer in another register or instrument.
3. **Constraints instead of snapping** (Markov sampling with positional constraints; Pachet & Roy, *Constraints* 16, 2011, H):
   - a chord tone or common tone on each bar's first onset;
   - pentatonic freedom in Groove and Dub;
   - strict in Hook and Drop;
   - an arch contour per 2 bars with steps ≤ 4 semitones and at most one leap;
   - range ≤ 14 semitones;
   - end on 1 or 5.
4. **One planned surprise per 8 bars** at a phrase boundary, after a stable loop.
5. **Section-specific material:** the full hook is held back for the drop; the breakdown gets a fragment or the vocal ([03](03_arrangement_and_drops.md)). This also answers [docs/music_study.md](../../docs/music_study.md), which found the breakdown copying the hook in every opening tested.

## H7. Piano and keys comping

| Element | Detail | Source |
|---|---|---|
| Hands | Left hand: root plus octave below MIDI 52. Right hand: voicing in MIDI 55–79. | [MusicRadar Chicago spread chords](https://www.musicradar.com/how-to/how-to-create-classic-chicago-house-spread-piano-chords), M |
| 2-bar grid | `x...x...x..x..x.` / `..x..x.....x....` (the third chord of each bar lasts two sixteenths) | Same, as read from the instructions, M |
| Avoid drum hits | Skip stabs on beats 1 and 4; favour offbeat sixteenths; mix short and held hits; in bar 8, stress the first two sixteenths | Attack, M |
| Top voice | Pianists play the melody voice louder, and it sounds about 30 ms earlier, mostly as a by-product of velocity | Goebl, JASA 2001, H |
| Velocity by style | M1 and rave piano used fixed velocity, so today's flat stabs suit Piano House. Rhodes, organ and pads should shape it: top +12, inner −8. | MusicRadar, M; values suggested |
| Rolls | 0–15 ms spread low to high, mainly for Rhodes and piano in Deep and Beach | Unsourced suggestion |

## How to test

- **Score metrics** with [scripts/baseline_score.cjs](scripts/baseline_score.cjs): bass vocabulary share, lead repetition (target 50–70%), chord-tone ratio on strong steps, share of pushed changes, stab level spread.
- **Recall test** modelled on Hooked!: play tracks, then a day later mix hook and non-hook fragments with foils from the same generator, and measure d′ and reaction time.
- **Genre identification:** can listeners tell Deep from Garage from Piano House? Compare their confusion with real reference tracks.
- **Blind paired A/B** on the frozen panel, as in [08_evaluation.md](08_evaluation.md).
