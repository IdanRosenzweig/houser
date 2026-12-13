# Listening guide

[Research overview](../README.md) · [Exact cue times and levels](audio/cues.json) · [Renderer](render.cjs)

Keep the volume fixed between versions. Start with the returns at **0:30** and **1:04.15** in the first file. For the smaller changes, play the same few beats back to back before judging the entire phrase. The times below are minutes and seconds from the start of each file.

## [Houser-Drop.wav](audio/Houser-Drop.wav) · When should the next mix start?

Party mode, Piano House, seed 138, nominal 72-second slot. Full mix from bar 17 through the first two bars of Hard Party. The next track and the transition schedule are identical. We move the Lift.

| Landmark | Original | Protected drop |
| --- | ---: | ---: |
| Excerpt starts | 0:00.00 | 0:49.15 |
| Breakdown | 0:15.00 | 0:49.15 |
| Build | 0:22.50 | 0:56.65 |
| Kick and bass return | **0:30.00** | **1:04.15** |
| Fifth bar of drop | 0:37.50, mix begins | 1:11.65, band stays in |
| Vocal call in the drop | Absent | 1:13.73 |
| Lift | 0:00.00 | 1:19.15 |
| Mix begins | 0:37.50 | 1:26.65 |
| Incoming track starts | 0:44.82 | 1:33.97 |

The original passage has a longer lead-in and a short stretch of full drums and bass after the build. In the second pass, listen for the sung line across the later piano stabs. Decide whether the extra room after the drop is worth giving up the Lift before the breakdown. [Timing experiment](../arrangement/README.md)

## [Houser-Riff.wav](audio/Houser-Riff.wav) · How little can the lead play?

Journey, Deep House, seed 102, full mix. The first excerpt introduces the hook so you can judge the following returns against it.

| Starts | Music | Listen for |
| ---: | --- | --- |
| 0:00.00 | Original hook, bars 9–16 | Two repeated notes step up. The phrase repeats in bars 11–12 at 0:03.93. |
| 0:15.74 | Original break and build | The keyboard keeps playing under the singer. |
| 0:31.48 | Original drop | Thirteen lead attacks across eight bars. |
| 0:48.71 | Sparse break and build | One lead attack remains. Do the recording and chords carry the gap? |
| 1:04.45 | Original drop after the sparse break | Same scheduled drop notes as at 0:31.48 with different preceding music and effect tails. |
| **1:21.69** | Sparse drop only | Four lead attacks. Listen to the space before the vocal in bar five. |
| **1:38.18** | One two-bar phrase restored | Seven lead attacks. The three added notes enter shortly after 1:42.11. The singer returns in the next pair of bars. |

My preference in this example is the last version. The quick repeated notes give me something to anticipate, and the vocal still gets its own entrance. A useful countercheck is to hear the last two excerpts in reverse order. [Riff experiment](../arrangement/README.md)

## [Houser-Details.wav](audio/Houser-Details.wav) · Four smaller decisions

These are Journey examples. The first and third comparisons keep drums and bass. The second uses the complete mix. The fourth isolates kick and bass.

| Test | Original | Alternatives | Cue |
| --- | ---: | --- | --- |
| [Hat release](../groove/README.md) · Garage 114, bars 9–12 | 0:00.00 | 0:08.25, moved hat and shaker accent | Compare the length of the first offbeat hiss in alternating bars. Both versions play 72 hat-lane hits. |
| [Vocal space](../vocals/README.md) · Garage 108, bars 9–16 | 0:17.25 | 0:33.00, earlier replies · 0:48.75, selective gaps | Follow the keyboard immediately after the first line. Compare 24, 14 and 19 lead starts respectively. The vocal recording is unchanged. |
| [Acid articulation](../timbre/README.md) · Acid House 107, bars 1–8 | 1:05.25 | 1:21.24, moving accent envelope | Follow the sound of the bass on the same A-to-G motion in bars four and eight. |
| [Kick and bass](../low-end/README.md) · Relaxing Party 96, bars 1–4 | 1:37.98 | 1:46.86, bass delayed 4 ms on eligible G1 hits | Compare the first downbeat with the following kicks. Use playback that reaches 49 Hz. This is subtle and specific to the patch. |

The reels demonstrate selected versions. Other controls such as moving only the closed hat, separating the acid filter from the oscillator and rotating bass phase are available in the measurement scripts.

## How the excerpts were made

The renderer runs Houser from the beginning of each track, then extracts the indicated bars. This preserves the instrument and effect history. The DJ pair uses the real scheduler with a single alternative section-order rule. For the other examples, replaying the untouched score must exactly reproduce the normal engine samples before the edit is allowed. The renderer rejects dropped voices, nonfinite samples or a silent difference between edit and control.

Each of the 15 excerpts received **one constant gain adjustment** to −16.0 LUFS integrated using FFmpeg’s EBU R128 meter. The highest measured true peak was −3.0 dBTP before conversion to 24-bit PCM. Files are stereo at 48 kHz. There is no additional dynamics processing. The short boundary fades and gaps are for auditioning. The normal in-engine effects and master processing remain active.

These are selected demonstrations, presented in a known order. A genuine listening comparison should use hidden labels and balanced order. For a hook recall test, give each listener only one version of each seed before the recognition task.

## Render again

From the repository root, use Node.js and FFmpeg with the `ebur128` filter. The output directory should be new. The script refuses to overwrite an existing WAV.

```sh
node astra_research/listening/render.cjs astra_research/listening/another-take
```

On a fresh checkout without audio, omit the final argument to populate `astra_research/listening/audio/`. The three WAVs are generated locally and excluded from Git there. The cue sheet includes the source preset, seed, channels, bar range, edit, exact start in seconds, original integrated loudness, matched loudness and measured peak.
