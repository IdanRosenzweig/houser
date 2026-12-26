# Can the hats swing differently with the same number of hits?

**Try changing the length of the open hat before taking out percussion.** In Garage, the first trial removed 41% of the hat-lane attacks in the hook. The new trial keeps all 144 attacks, holds the swing setting fixed and still produces 30 distinct rhythms across 64 new seeds. It changes when the closed hat cuts off the open one.

## Listen for the release

Use Garage, seed 114, bars 9–12. Listen to the offbeat hat after the first kick of each bar. In bars 9 and 11, the quiet closed hat moves from the last sixteenth of beat one to its second sixteenth. This lets the offbeat breathe until the next hat. In bars 10 and 12 the original short release returns. The louder shaker stroke moves into the gap when possible.

There are **72** hat-lane attacks in these four bars in both the original and the new version. The [first experiment](../../../tools/studies/music_study.cjs) leaves **43**. Compare the two new variants to hear whether the effect comes from moving the hat or from the shaker accents. In a full mix, listen for the bass pickup immediately after the longer hat. A wash that obscures that pickup is a reason to keep the short articulation.

## Why test this?

- [Senn et al. (2018)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6025871/) gathered ratings from 665 listeners using 248 reconstructed drum patterns. Event density had a small positive association with groove ratings (R² = 0.011). Listeners’ preference for the style had a larger one (R² = 0.123). This was an exploratory popular-music study. It motivates controlling density and listening within a style.
- [Attack’s Retro Garage](https://www.attackmagazine.com/technique/beat-dissected/retro-garage/) demonstrates how an early closed hat emphasizes swing and how open-hat release changes the space between kick and clap. [Rolling Deep House](https://www.attackmagazine.com/technique/beat-dissected/rolling-deep-house/) treats the shaker as a partner to the hat and varies attack strength.
- Houser already has a way to shape the release. In [synth.js](../../../src/audio/synth.js), a fresh open or closed hat fades the previous open hat over 7 ms. A shaker leaves that tail alone. The relative positions of two quiet hits can therefore change a louder sound.

## Method

The test uses the first hook, bars 9–16, in four Journey presets with seeds 96–159. Each of the 256 scores gets the same four treatments.

1. **Stock** keeps the score intact.
2. **Interlock** reproduces the earlier thinning and accent experiment.
3. **Position** looks for beats with one swung closed hat and two straight shaker hits on the two odd sixteenths. A seeded two-bar pattern picks which beats exchange the closed hat’s position. At least one eligible beat stays in its original position in each bar. Bar two uses a different mask. This pattern repeats for the hook.
4. **Answer** uses exactly the same placements as Position. Within each eligible beat the louder shaker stroke plays on the subdivision without a closed hat.

Position and Answer preserve the instrument counts, the full set of occupied sixteenths and the distribution of trigger levels and lags per instrument in each beat. The script checks those invariants and the exact events for all other parts, including open hats and the separate Afro percussion line. It leaves an edited hat grid alone. It changes only Groove and Hook passages.

## Results

A rhythm is the ordered set of grid positions and sound names on bus 2, retaining repeated strikes and ignoring levels, timing offsets and same-step ordering. Hits are mean bus 2 events per eight-bar hook. The shaker on the separate percussion bus is excluded.

| Preset | Stock rhythms / hits | Interlock rhythms / hits | Answer rhythms / hits | Open hats with duration change ≥40 ms in Answer |
| --- | ---: | ---: | ---: | ---: |
| Garage | 1 / 144 | 28 / 84.53 | 30 / 144 | 31.45% |
| Deep House | 1 / 120 | 28 / 76.53 | 30 / 120 | 31.45% |
| Afro House | 1 / 144 | 28 / 101.75 | 6 / 144 | 16.41% |
| Relaxing Beach | 1 / 40 | 1 / 40 | 1 / 40 | 0% |

Garage still has 40 closed-hat and shaker coincidences per hook. Of those, **24** use a strong shaker in Stock, **20.94** in Position and **8** in Answer. Strong means a scheduled shaker level above 0.125, between the two stock accent ranges. In the final beat of each Garage bar both odd subdivisions already contain closed hats. There is nowhere to move the strong accent in that beat under this rule.

Duration here means the time from an open strike until the next hat starts the choke or the sample ends, whichever comes first. It includes swing and onset lag, uses the stock sample at 48 kHz and excludes the fade. The 40 ms threshold describes a timing change. It is no claim about audibility. A decaying hat may have little energy left when it is cut.

**Where it fails.** Afro House has fewer eligible positions. Relaxing Beach has no matching shaker pairs and the new algorithm has no effect. In Deep House the mean open-hat window grows from 205 to 284 ms, enough to justify checking for a smeared top end. For sparse music, try varying the existing hat’s decay directly. Keep the rest empty.

**Recommendation.** Test Position and Answer separately on Garage at matched loudness, with the order hidden. Ask listeners whether they can anticipate the two-bar response and whether it competes with the bass. Repeat after a minute. These counts establish controllable variation, with no listener ratings collected.

## Reproduce

From the repository root run `node research/astra/groove/experiment.cjs`. Its standard output should match [results.csv](results.csv). The exported `groove(sheet)` returns Answer and `groove(sheet, false)` returns Position. The [script](experiment.cjs) uses the existing offline capture helper and requires no new packages.
