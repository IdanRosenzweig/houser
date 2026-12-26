# Give the drop room, then bring the riff back

[Research overview](../README.md) · [Listening cues](../listening/README.md)

An eight-bar drop can exist on the score while only four of its bars reach the listener intact. A second, independent problem arises when we strip the keyboard back. A good gap for the singer can take away the very phrase that identifies the track. These tests separate **when the drop happens** from **what it plays**.

## 1. The automatic handoff

Listen to [houser_drop.wav](../listening/audio/houser_drop.wav). Jump to **0:30** for the original return and **1:04.15** for the alternative. Count four bars from each kick entrance. In the first pass the keyboard gives way to a drum transition. In the second it continues, the singer comes back, and the transition happens in the following phrase.

### Why this happens

[The DJ clock](../../../src/modes/dj.js) rounds the requested interval to eight-bar phrases, with a minimum of 40 bars. [The score](../../../src/music/score.js) reserves the last four bars for the transition. During those bars it skips the automatic vocal plan and returns before scheduling the lead. A manually cued vocal has a separate path.

For a 40-bar track with a late first drop, these two rules compete. The change below moves one whole phrase. Both versions use exactly the same tempo ramp, queue and handoff beat.

| Bars | Current performance | Protected drop |
| --- | --- | --- |
| 1–8 | Groove | Groove |
| 9–16 | Hook | Hook |
| 17–24 | Lift or Dub | Four bars of Break, four of Build |
| 25–32 | Four bars of Break, four of Build | Drop |
| 33–36 | First half of Drop | First half of Lift or Dub |
| 37–40 | Mix over second half of Drop | Mix over second half of Lift or Dub |
| 41 | Next track | Next track |

The **guard** applies only to the 40-bar case where Drop occupies phrase five. A second **variable form** experiment chooses the position of the break and the middle and exit phrases from the seed and the available bars. It always reserves a phrase after the drop. Both are offline substitutions for just the section-order decision, with the normal generator making its own decisions about instruments, vocals and transitions.

### What changed across 6,336 openings?

Each row covers 33 mode and preset combinations × seeds 96–159. Every run continues through beat one of the next queued track. The intervals are nominal seconds. The actual duration follows the bar grid and transition tempo.

| Interval | Runs | Mix touched drop, original | Drop had a vocal call, original | Mix touched drop, guard | Drop had a vocal call, guard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 72 s | 2,112 | 1,728 | 1,167 | 0 | 2,112 |
| 90 s | 2,112 | 320 | 1,937 | 0 | 2,112 |
| 110 s | 2,112 | 0 | 2,112 | 0 | 2,112 |
| **Total** | **6,336** | **2,048** | **5,216** | **0** | **6,336** |

At 72 seconds the overlap affects 704 of 768 Journey openings and every Party, Beach and Underground opening. Sunset has none. At 90 seconds it affects 64 Journey and 256 Beach openings. The guard leaves the summary of every unaffected run unchanged. The variable form also eliminated the overlap and gave all 6,336 drops a call.

A **call** means at least one clip from the selected vocal set’s call IDs starts during the drop. It can be a cut. A missing call does not mean the entire track lacked singing. Of the 2,048 overlapping drops, 928 already had a call in the first four bars. The other **1,120** gained one. In the output, `cut` counts drops sharing any time with the mix, `calls` counts drops containing a call, and `clips` counts all vocal triggers before handoff.

| Interval | All vocal triggers, original / guard / variable | Distinct section orders, original / guard / variable |
| --- | ---: | ---: |
| 72 s | 14,924 / 14,408 / 14,156 | 3 / 3 / 2 |
| 90 s | 16,312 / 16,487 / 15,871 | 5 / 5 / 10 |
| 110 s | 18,551 / 18,551 / 18,107 | 6 / 6 / 32 |
| **Pooled** | **49,787 / 49,446 / 48,134** | **12 / 12 / 36** |

**More returns, slightly less singing overall.** The guard schedules 341 fewer clips across the openings. Moving the phrases changes what the vocal planner calls for elsewhere. The number of distinct orders counts successive section names, ignoring repeats of the same name, and is deduplicated across intervals in the pooled row. This count measures formal variety only. The variable version actually *reduces* the number of orders at 72 seconds.

**Recommendation.** Audition the guard first. The price is losing eight bars of anticipation before the break. A listener may prefer a short, abrupt drop or a mix that interrupts it. At 110 seconds there is no collision here, so keep that version as the control for exploring different forms. Test a complete multi-track set before generalizing. This run covers the first handoff with no skips, holds or manual cues. The test weights presets equally, irrespective of how often people pick them.

[Clock experiment](clock.cjs) · [Counts and section orders by mode](clock.json)

## 2. How much of the keyboard should come back?

The [first study](../../../docs/music_study.md) changed the breakdown, build and drop at once. A clear vocal in the breakdown gave little evidence about which parts of the drop to retain. We separated those decisions using **2,112 standalone openings** without a timed DJ handoff. This isolates the musical edit from the clock above.

Listen to [houser_riff.wav](../listening/audio/houser_riff.wav). At **1:21.69** the sparse drop begins. At **1:38.18** it begins again, with three lead attacks restored in bar three. Listen for the two quick repeated notes and the step up before the singer returns. The complete phrase was introduced during the opening hook.

### The rule

1. Take the previous sparse edit. It strips most of the lead in Break and Build and alternates space for vocals, keyboard and lead in Drop.
2. Keep the first two bars of the drop free of lead. Compare bars 3–4, 5–6 and 7–8 of the original drop with the **same** bars of Hook. A match requires at least three attacks and identical ordered sixteenth positions, MIDI pitches and gate lengths. Ignore gain, sound, lag and effects.
3. Restore the earliest matching two bars from the original drop that add no new lead attacks inside scheduled vocal gates. Keep every other change from the sparse edit. If no pair fits, keep the sparse version.
4. Repeat with a stricter test that checks the entire lead gate against each vocal gate. Count a lead note once even if it crosses multiple gates. Include the scheduled lag on both parts.

### Results

| Performance | Lead starts in Break + Build | Lead starts in Drop | Drop starts inside a vocal gate | Drop notes touching a vocal gate | Drops with an intact two-bar phrase |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 29,270 | 31,740 | 5,991 | 6,620 | 2,112 |
| Sparse Break + Build only | 2,957 | 31,740 | 5,991 | 6,620 | 2,112 |
| Sparse throughout | 2,957 | 9,135 | 650 | 650 | 0 |
| Restore one pair, check starts | 2,957 | 16,786 | 650 | 650 | 2,108 |
| Restore one pair, check whole gates | 2,957 | 16,786 | 650 | 650 | 2,108 |

The sparse drop always contains some lead, yet none passes this exact matching test. Restoring a pair keeps about 53% of the original drop notes. The first eligible pair starts in bar 3 for 1,120 openings, bar 5 for 535 and bar 7 for 453. Four Sunset-mode Beach openings have no safe match under this rule, at seeds 120, 146, 154 and 157. Keep them as counterexamples when comparing new ideas.

In Deep House seed 102 the edited break and build keep one lead onset out of 14. The original drop has 13 notes, the sparse drop four, and the restored drop seven. The five-note figure in bars 27–28 matches hook bars 11–12. Three of the five notes were missing in the sparse version. The vocal enters in bar 29.

**What this establishes.** A small, deterministic change can preserve an exact piece of the riff without increasing these scheduled overlaps. It does not establish that listeners recognize it, or that the 650 remaining overlaps sound bad. A lead can ring beyond its gate. A vocal gate can contain quiet gaps. The [vocal study](../vocals/README.md) measures those gaps. A useful next comparison is a matching phrase against the same number of notes in a different order, followed by a delayed recognition test.

[Return experiment](return.cjs) · [Counts by mode and preset](return.json)

## 3. Remember the hook the listener actually heard

Does that two-bar solution survive contact with the [vocal experiment](../vocals/README.md)? We ran the **72-second** DJ schedule with the protected drop, singer entrance edit and sparse arrangement together. Each of the 2,112 performances uses the stock singer, queue and tempo. These are the same seeds as above, with different settings.

Suppose a keyboard plays five notes in the written hook. The singer enters over the second note, so the live arrangement leaves it out. Repeating all five written notes at the drop introduces a note the listener never heard in that phrase. There are three ways to handle this.

- **Independent.** Choose the drop pair from the original score, then make room for the voice in Hook.
- **Coordinated.** Make room for the voice first. Search for an original two-bar drop figure that matches what remains of the hook.
- **Allow omissions.** If the second strategy fails, omit notes from an existing drop figure to reproduce the performed hook. Keep at least three notes, never go below the sparse figure’s note count and never introduce a note over a vocal gate. Keep the sparse version when no figure qualifies.

| Mode | Runs | Exact before vocal edit | Independent | Coordinated | Allow omissions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Journey | 768 | 768 | 494 | 625 | 768 |
| Party | 384 | 384 | 197 | 268 | 379 |
| Beach | 320 | 320 | 319 | 319 | 320 |
| Sunset | 320 | 316 | 211 | 271 | 316 |
| Underground | 320 | 320 | 188 | 222 | 314 |
| **Total** | **2,112** | **2,108** | **1,409** | **1,705** | **2,097** |

Each count is the number of drops with at least one exact pair under the same pitch, timing and length test. In the last three columns the reference is always the *performed* hook. The final strategy preserves a pair in 99.3% of openings. Both that version and its sparse control have 676 drop notes touching a vocal gate across all runs. The 15 misses are ten Acid House, four Beach and one Afro House performance. This is a score test. The audio reel isolates the earlier edit in section 2.

**Design implication.** Save the actual played lead events of Hook. When the next drop is coming, select a response using that saved performance and the upcoming vocal schedule. Try this first in Party and Underground, where deciding independently lost the most matches proportionally. Keep the option of letting the singer carry the return. An exact two-bar repeat is a controllable choice, and using one on every drop may itself get repetitive.

[Combined experiment](together.cjs) · [Counts by mode and preset](together.json)

## Evidence behind the questions

- [Solberg and Dibben, 2019](https://doi.org/10.1525/mp.2019.36.4.371) studied 24 listeners with four EDM excerpts featuring a break routine and one without. Listeners associated intense experiences particularly with the drop. That motivates checking what actually survives the handoff. The eight-bar target here comes from Houser’s own score.
- Attack’s analyses of [Daft Punk’s Da Funk](https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/) and [Omar-S’s I Wanna Know](https://www.attackmagazine.com/technique/the-breakdown/omar-s-i-wanna-know/) illustrate two different ways to vary a familiar grid. One departs briefly from an eight-bar pattern. The other keeps that length while changing the material inside it.
- [Dai, Zhang and Dannenberg](https://www.cs.cmu.edu/afs/cs/Web/People/rbd/papers/dai-mume2020.pdf) distinguish repetition within phrases from repetition across sections. That distinction prompted separate measurements of section orders and riff survival.
- [Hébert and Peretz](https://pubmed.ncbi.nlm.nih.gov/9259629/) found pitch patterns were a stronger recognition cue than rhythm alone for familiar tunes. [Nixon, Hamden and Byron](https://doi.org/10.1177/03057356261485230) found that familiarity and distraction influenced ratings of unfamiliar pop hooks. Here exact pitch and rhythm together give a conservative score comparison. Listener tests should balance the order of exposure because the last example may benefit from familiarity.

## Reproduce

From the repository root, `node research/astra/arrangement/clock.cjs` writes the clock results. It checks the beat-by-beat tempo, next preset, next seed, handoff beat and eight clear drop bars in both experimental versions. `node research/astra/arrangement/return.cjs` and `node research/astra/arrangement/together.cjs` print the other two datasets as JSON.
