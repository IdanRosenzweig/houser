# Let the singer enter without losing the riff

**Try protecting the first instant of a sung sound.** A lead can share a long vowel without fighting the arrival of the word. Conversely, a note just *before* a word can still be ringing when the singer enters. The [opening study](../../../docs/music_study.md) counted new notes during a vocal clip’s scheduled duration. Here we opened up the recordings and checked what was actually sounding.

## Listen first

Compare **Garage, seed 108, bars 9–16** with and without [the selective edit](vocals.cjs). In the opening call and the first reply, a keyboard note begins 20 ms and 39 ms respectively before the recording starts. A third attack lands between a short vocal cut and the complete phrase. All three escape the old overlap count. The experiment removes these plus two attacks inside clips. The kick, bass, chords, voice and remaining 19 lead notes keep their timing. Listen to how the riff picks up after each entrance.

This is a deliberately revealing example. In Afro House, seeds 96, 118 and 159, the same rule barely changes the lead energy underneath the vocal.

## What did the previous count miss?

The test covers the first eight-bar hook of 384 fresh performances, six original styles × seeds 96–159. The 1,089 recorded clips include short cuts. Each appearance counts, including repeated recordings.

- **By clip**, 918 clips (84.3%) contained a lead onset. That fell to 895 (82.2%) when the onset also had to fall in an active frame of the dry voice.
- **By note**, 2,513 of 7,182 lead starts landed in clip gates. Of those, 2,098 coincided with active voice, leaving **415 (16.5%)** in comparatively quiet frames. The answer depends on the threshold. At −30, −24 and −18 dB relative to each rendition’s peak frame, 2,198, 2,098 and 1,872 attacks respectively coincided with activity.
- **By vocal entrance**, 33 lead starts fell outside the gates but close to a detected vocal rise. An onset count also misses earlier sustained notes, effect tails and frequency overlap. None of these measures establishes how many words are intelligible.

## Test one musical decision

We compared the unchanged hook with two edits. The earlier [replies experiment](../../../tools/studies/music_study.cjs) clears the whole vocal region and can add three-note instrumental answers. The new experiment removes only starts near rapid rises in dry vocal energy. It never adds notes. A rising edge is a signal feature and may be caused by a breath, a consonant, a vowel or another change in delivery.

| First hook, 64 seeds per style | Original lead starts | During scheduled clip | During active voice | Selective edit, starts left | Earlier replies, starts including answers |
| --- | ---: | ---: | ---: | ---: | ---: |
| Deep House | 1,202 | 433 | 357 | 1,052 | 886 |
| Piano House | 1,532 | 461 | 384 | 1,355 | 1,042 |
| Afro House | 1,244 | 418 | 331 | 1,137 | 889 |
| Garage | 1,662 | 644 | 568 | 1,370 | 933 |
| Acid House | 626 | 199 | 161 | 571 | 704 |
| Tech House | 916 | 358 | 297 | 779 | 706 |
| **Total** | **7,182** | **2,513** | **2,098** | **6,264** | **5,160** |

The selective edit keeps **87.2%** of the original lead attacks, including 1,628 inside scheduled vocal clips. It removes all 918 attacks in its own protection windows by construction. Uniformly deleting the same number of notes per hook would leave about 755 of those 918 on average. That comparison checks targeting. It cannot establish whether a particular omitted note improved the melody.

### What survives the existing vocal ducking?

We replayed the stock score and both edits for four seeds per style (96, 108, 118, 159). In each of these 72 stereo renders, a tap measured the lead after fader, kick ducking and vocal ducking, before effects and the master. Values are 10 log₁₀ of the pooled stereo energy ratio to the original across the 24 hooks, at identical gain. Louder passages therefore count more. The comparisons use exactly the same active frames.

| Edit | During active dry voice | Rest of hook | Whole hook |
| --- | ---: | ---: | ---: |
| Selective | −2.69 dB | −0.03 dB | −0.06 dB |
| Earlier replies | −37.22 dB | 0.00 dB | −0.07 dB |

These are changes in **lead energy only**. The earlier edit virtually removes the lead underneath the voice, yet both edits barely change total hook energy in that channel. The [engine](../../../src/audio/engine.js) already attenuates the lead throughout a vocal gate, including internal pauses. A small change in overall level can hide a much larger change in *where* an instrument speaks. Acid House is a useful counterexample. The earlier replies add enough notes to outnumber the original sparse lead.

## Method and sources

1. Read [Mandy Jones’s recorded takes](../../../docs/recordings.md) from the local studio bank. Use the [studio player](../../../src/vocals/studio.js) at 48 kHz with the scheduled transposition, tempo, gate and singer’s edge fades. Calculate RMS in successive 10 ms frames. Smooth across three frames with weights 1, 2, 1 and normalize to the peak smoothed frame. Use −24 dB as a working activity threshold. Quiet frames can contain meaningful consonants.
2. Separately, find increases of at least 0.24 of that peak across 40 ms. Rank by rise and keep candidates at least 160 ms apart. Place the landmark at the midpoint of the rise, clamped to the clip start. Protect 90 ms before and 100 ms after it. These constants are prototype choices. [Oganian and Chang](https://pubmed.ncbi.nlm.nih.gov/31976369/) related rapid envelope increases to syllabic cues in speech. This experiment borrows the idea without claiming speech findings transfer directly to singing. [Chakraborty, Yaseen and Timoney](https://www.mdpi.com/2076-3417/12/15/7391) also use changes in fundamental frequency to identify sung note transitions. Legato transitions with little energy change can escape our detector.
3. Preserve the vocal schedule, musical seed and every other channel’s events. The audio subset includes two informative examples chosen after inspecting events. Treat it as diagnostic. A better next test is a blind transcription task using unfamiliar takes, randomized edits and equal playback loudness, followed by a separate question about riff recall. [Concert research on sung words](https://pubmed.ncbi.nlm.nih.gov/26520319/) measured listener recognition and found contributions from context, masker type and level. Here we measured only a single competing instrument.

## Reproduce

From the repository root, run `node research/astra/vocals/audit.cjs`. [The audit](audit.cjs) prints the full [results](results.json), including each audio comparison. A silent trial means exactly zero measured lead energy in those active windows. The analysis reads the local synth and mixer source in memory. No changes are written to the player. The exported `vocals(sheet)` returns a filtered, time-ordered array for an offline score from `capture`. For a live version, precompute the markers per recording and reserve space before scheduling the preceding notes.
