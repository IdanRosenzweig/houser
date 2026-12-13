# Build a house groove from the bottom up

[House music guide](README.md) · [Next, harmony and hooks](harmony.md) · [Arrange the result](arrangement.md)

Try a small experiment. Program four kicks to a bar, put a short open hi-hat halfway between each pair, and let it run. Now make the second and fourth hats much shorter. Keep their start times and levels identical. Hear how the gap before the next kick changes? **The end of a sound can play as much rhythm as its beginning.** Keep this in mind when a loop feels sluggish even though every note starts on the grid.

In [her studio interview with MusicRadar](https://www.musicradar.com/news/cinthie-interview), Cinthie describes how a bassline can suggest itself once the hi-hat is working. Let's try that order of operations. The three workshop chapters build one original track at 124 beats per minute (BPM). A drum machine, a bass instrument and a keyboard will do. All settings below are starting points for an experiment.

## Count the spaces between kicks

Use 4/4 time, four quarter-note beats to a bar. Divide each beat into four sixteenths. Say “one e and a, two e and a…” as you tap. The numbered beats, the “ands” and the intervening subdivisions have different jobs.

| Count | Beat | e | & | a |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1 | 2 | 3 | 4 |
| 2 | 5 | 6 | 7 | 8 |
| 3 | 9 | 10 | 11 | 12 |
| 4 | 13 | 14 | 15 | 16 |

All step numbers in this workshop begin at 1. A programmer using zero-based indexes should subtract one. **Four on the floor** puts a kick on steps 1, 5, 9 and 13. Claps on 5 and 13 mark the **backbeat**, beats two and four. An open hat on every & cuts each kick interval in half. Hear how the feeling of doubling the speed arrives without changing tempo.

For a worked audio comparison, listen to the isolated parts in [Attack's ’90s house lesson](https://www.attackmagazine.com/technique/beat-dissected/90s-house/). Start its full beat, then return to the kick alone. Which part first makes you aware of the sixteenths?

## Play two bars

Read each cell as four consecutive sixteenths. A dot is a rest, **X** an accent, **x** a normal hit and **o** a quiet ghost hit. Try MIDI velocities of 112, 88 and 48, respectively. Velocity describes the strength of the strike. Some instruments use it to select a brighter sound or a different recording. Set each instrument's channel volume separately.

| Sound | 1 e & a | 2 e & a | 3 e & a | 4 e & a |
| --- | --- | --- | --- | --- |
| Kick | `X...` | `X...` | `X...` | `X...` |
| Clap | `....` | `X...` | `....` | `X...` |
| Open hat | `..X.` | `..x.` | `..X.` | `..x.` |
| Closed hat | `x...` | `...o` | `x...` | `...o` |
| Shaker | `.o.x` | `.x..` | `.o.x` | `.x..` |
| Low hand drum | `....` | `..x.` | `....` | `.o..` |
| High hand drum | `...x` | `....` | `.o..` | `....` |

Bring in the first three rows, one at a time. Then try the remaining rows in pairs. The pattern is a bank of choices. Listen for the point where a new layer starts to bury the one you liked.

- **Control the hats.** Link them in a choke group, so a closed hit stops a ringing open one. Give the open sound enough decay to hear the difference. At 124 BPM the hat on step 7 rings about 121 ms before step 8 on a straight grid. The one on step 11 can ring much longer. Add a closed hit on step 13 to cap it at 242 ms, then remove that hit. In a synth, a short fade on the choked sound prevents a sharp discontinuity.
- **Balance the shaker.** Turn it down until the subdivisions disappear. Bring it back up just enough to hear the pickup into beat two. Mute it every fourth bar. Does the groove catch its breath? [Attack's rolling deep house example](https://www.attackmagazine.com/technique/beat-dissected/rolling-deep-house/) explores shaker and hat interaction with toms.
- **Answer the first bar.** Duplicate the bar. In the second copy, delete the high drum on step 4, move its step 10 hit to 12 and accent it. Leave out the final open and closed hats. A quiet low drum on 14 now has room to ring. Listen across the join back to bar one.

If all the ghost hits sound like accents, check whether the instrument responds to velocity. Move the ghosts to a quieter lane if needed. If the hand drums sound unrelated to the song, mute one, pitch the other in small increments against the bass and keep the placement that makes both readable.

## Swing, measured by ear and by time

For sixteenth swing, delay the **second** step in each pair. That moves e and a, while & stays put. With only kicks, backbeats and offbeat hats, turning this kind of swing up can change absolutely nothing. Solo the shaker together with the open hat to hear it clearly.

[Drum machine designer Roger Linn explains his percentage convention](https://www.attackmagazine.com/features/interview/roger-linn-swing-groove-magic-mpc-timing/). At 50% the pair is divided evenly. At 60% the first interval takes 60% of the pair. At two thirds you reach a long–short triplet feel. Some sequencers report a percentage of a template's strength instead, so check the actual note placement.

For this convention, one eighth lasts `30,000 / BPM` milliseconds. Multiply that by `(swing / 100 − 0.5)` to get the delay in milliseconds.

| Swing | e and a delay at 124 BPM | First interval | Second interval |
| ---: | ---: | ---: | ---: |
| 50% | 0.0 ms | 121.0 ms | 121.0 ms |
| 54% | 9.7 ms | 130.6 ms | 111.3 ms |
| 58% | 19.4 ms | 140.3 ms | 101.6 ms |
| 62% | 29.0 ms | 150.0 ms | 91.9 ms |
| 66⅔% | 40.3 ms | 161.3 ms | 80.6 ms |

Try 58% on the hats, shaker and hand drums. Once you've programmed the bass below, keep it straight for eight bars, then give it the same timing. Listen to how its short pickup lines up with the closed hat on step 8. Keep the version that makes the next kick feel more inevitable. As a separate test, vary the shaker's brightness on every second stroke at a fixed velocity. Compare that with adding random timing. You can get considerable movement from a repeatable accent pattern.

## Give the bass a rhythm before choosing its notes

Start on D2, about 73 Hz, with middle C called C4. Use one voice at a time and a quick attack. A **gate** is the time you hold the key. The sound may keep ringing after that, during its release. First play D2 on every & with gates of 1.3 sixteenths, about 157 ms. Each note gets a gap before the next kick. Then replace those offbeats with the following two bars.

| Bar | Step | Note | Gate in straight sixteenths | Job |
| ---: | ---: | --- | ---: | --- |
| 1 | 3 | D2 | 1.4 | Answer the kick |
| 1 | 6 | D2 | 1.8 | Start earlier relative to beat two |
| 1 | 8 | A2 | 0.45 | Short pickup into beat three |
| 1 | 11 | D2 | 1.4 | Bring the offbeat back |
| 1 | 15 | C2 | 1.0 | Let the seventh hang briefly |
| 2 | 3 | G1 | 1.4 | Repeat the opening rhythm on a new root |
| 2 | 6 | G1 | 1.8 | Reinforce it |
| 2 | 8 | D2 | 0.45 | Answer the earlier fifth |
| 2 | 11 | G1 | 2.6 | Sustain through the next kick |
| 2 | 15 | B1 | 0.8 | Reveal the major third of G |

Keep steps 8 and 15 softer. First listen without the hand drums. Then restore them and notice how the high drum on step 12 of bar two lands *inside* a sustained G. For bars three and four use bar one transposed down five semitones (A1, E2 and G1) followed by bar two unchanged. [The next chapter](harmony.md) supplies chords for these four bars.

## Decide who owns the low end

Listen to the long G under beat four. If the kick vanishes, first shorten that note to 1.4 steps. Next restore the long gate and shorten the kick's decay. Finally restore both and try **ducking**, briefly turning down the bass when the kick plays. A compressor can use the kick as its control input, called the sidechain. [Ableton demonstrates the routing and timing choices](https://www.ableton.com/en/blog/sidechain-compression-part-2-common-and-uncommon-uses/).

For a transparent test, aim for a few decibels of reduction and let the bass recover before the next offbeat. For audible pumping, increase the reduction and extend recovery until the offbeat seems to swell into place. Check the sound during a kick-free passage too. A silent trigger can keep the swell going there if desired.

Try changing the character of the loop in three directions.

| Direction | Change | Listen for |
| --- | --- | --- |
| Deeper and slower | Try 118 BPM, longer bass gates, a softer kick attack and a shaker only on alternate bars | Whether the sub sustains enough motion by itself |
| Jacking piano groove | Stay at 124, accent the claps, tighten the bass release and swing the ghosts | Room for a short, bright chord after the clap |
| Stripped tech house | Try 128, use one bass pitch, drop the shaker and answer the low drum with a rim hit every second bar | Whether you can identify the loop from its rests |

Record eight repetitions with just kick, bass and one upper percussion line. Turn the recording down and listen away from the screen. If you keep counting through a mute and can anticipate the return of that short pickup, the groove is ready for [keys and a hook](harmony.md).
