# 6. Groove and drum writing

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**The drum programming is the healthiest part of the engine, so this is a refinement list, not a rescue.** The grids are idiomatic, swing sits in the range practitioners use, and the kit sounds are carefully built. The gains available are a stable identity per track, dynamics in place of random timing, and a wider vocabulary of fills.

## What is there today

| Aspect | Today | Source |
| --- | --- | --- |
| Patterns | One 16-step grid per profile for kick, clap, hats, percussion; ghost notes and embellishments added by rule | `drum_pattern` in [presets.js](../../src/music/presets.js) |
| Variety | One kick, clap and hat sequence per preset across 96 seeds; two with percussion | [docs/music_study.md](../../docs/music_study.md) |
| Swing | A fixed delay in milliseconds on odd sixteenths | `score.js` line 389 |
| Timing variation | Random, always late, up to 3–8 ms depending on the instrument | `human()` in `score.js` |
| Level variation | Random, 0.91–1.05 times the written level; closed hats end up varying by 4% | [data/score.csv](data/score.csv) section 4 |
| Fills | Snare roll at the end of an eight-bar phrase | `score.js` line 540 |

Swing as a ratio (50% is straight, 66% is triplet):

| Preset | Swing setting | Tempo | Ratio |
| --- | ---: | ---: | ---: |
| Hard Party | 3 ms | 132 | 51% |
| Acid House | 7 ms | 126 | 53% |
| Piano House | 10 ms | 125 | 54% |
| Tech House | 12 ms | 129 | 55% |
| Deep House | 17 ms | 122 | 57% |
| Relaxing Beach | 22 ms | 112 | 58% |
| Garage | 32 ms | 128 | 64% |

Roger Linn describes 54% as loosening the feel without sounding swung, and practitioner guides give 52–56% for house, more for garage. These values are sensible.

## What the research says

- **Syncopation helps up to a point.** Witek et al. (2014) found the strongest urge to move at medium syncopation, falling off when patterns get too simple or too complex.
- **Random microtiming does not help.** Frühauf, Kopiez and Platz (2013) found fully quantized patterns rated best, with displacements of up to 25 ms rated worse, early shifts worse than late and snare shifts worse than kick. Davies et al. (2013) found groove falling as microtiming grew. Senn et al. (2016) found quantized and as-performed timing rated equally, and exaggerated deviations worse.
- **Practitioners put the feel in swing and dynamics.** Linn: notes exactly on their slots, with hat dynamics doing the work.

None of this was measured on house specifically, and I found no empirical study of swing ratio in house.

## Proposals

### G1. Trade random timing for fixed feel and dynamics

- Remove the per-hit random delay (or cut it to under 2 ms) and give each instrument a fixed offset per style: for example claps a constant few milliseconds late in deep and garage, on the grid in tech. Sources disagree on early or late claps, so make it a preset value.
- Spend the variation on level and tone instead: accent patterns on sixteenth hats (strong, weak, medium, weak), softer and darker ghost notes, and rotating sample variants ([S8](03_sound_design.md)).
- Store swing as a ratio so a tempo change in Auto DJ keeps the feel. Today the ratio drifts with tempo, though by under half a percentage point for Deep House between 122 and 114 BPM, so this is tidiness more than an audible fix.

This is low risk and cheap. I rank it low because the evidence says quantized is fine, not that the present jitter hurts much.

### G2. A rhythmic identity per track

The music study found that seeds within a preset share one drum sequence. Its hat-and-shaker experiment raised distinct patterns from 2 to about 50 per 96 seeds. Build on that:

- Choose, per track, one two-bar top-line phrase for shaker, tambourine or ride from a small bank written by hand per style, and keep it for the whole track. A track is then recognisable by its percussion, and tracks differ from each other.
- Keep kick and clap anchors fixed. Variation belongs in the supporting layer.
- Score each candidate with a syncopation measure (Witek's index, or simply the share of onsets on weak sixteenths without a following strong onset) and keep candidates in a middle band, so no seed lands on a pattern that is flat or cluttered.

### G3. Layer entries the arrangement can use

The energy plan in [A1](02_arrangement_and_drops.md) needs drum layers that can be added one at a time: closed hats alone, then offbeat open hat, then shaker, then ride and tambourine. The rules exist but are tied to `intensity` thresholds. Expose them as named layers.

### G4. A fill vocabulary

Rotate by seed, style and section, one per phrase end:

| Fill | Where |
| --- | --- |
| Kick drop-out on beat 4, or on the last two beats | Any style; cheapest tension |
| Hat roll in thirty-second notes rising in level | Tech, hard |
| Snare or clap flam into the bar line | Garage, piano |
| Conga or tom run across the last beat | Afro, coast |
| Reverse cymbal into the downbeat | Section starts |
| Bass slide up to the next root | Deep, acid |
| One-beat filter dip on the music | Dub sections |

Published tech-house tips also mention real-drum fills in the last bar and stopping a roll just before the bar line to leave silence.

### G5. Clap and snare weight in peaks

Layer a snare body under the clap in Lift and Drop, and add a quiet rim or snap on the "a" of beat 4 as a pickup. Lift and Drop today add only a tambourine at fixed level with each clap.

## Order and effort

| Step | Size |
| --- | --- |
| G3 named layers | Small; prerequisite for A1 |
| G4 fills | Small |
| G2 identity | Medium (the study already has a prototype) |
| G1 timing and dynamics | Small |
| G5 clap weight | Small |

## Risks

- Hand-edited drum rows must keep overriding the automatic layers, as they do now.
- Removing random timing changes every seed's render; update the test snapshots in one step with the other score changes.
