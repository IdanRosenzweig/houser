# Houser music research

**Let the drop finish. Remember the riff the listener heard.** Those are the two changes I would audition first. In short Auto DJ tracks, the next mix often takes over before the vocal returns. And if the generator makes space for the singer, the hook the listener heard can differ from the one the generator originally wrote.

This is a follow-up to the [opening study](../../docs/music_study.md) of Houser at `36c8cd4`. It uses new seeds, actual timed transitions, dry vocal recordings and audio rendered through the existing instruments and mixer. Everything here runs offline. The player and UI are unchanged.

## Start with the sound

| Recording | Compare | Question |
| --- | --- | --- |
| [houser_drop.wav](listening/audio/houser_drop.wav) | 0:30 and 1:04.15 | What happens four bars after the beat returns? |
| [houser_riff.wav](listening/audio/houser_riff.wav) | 1:21.69 and 1:38.18 | Do three notes bring back the identity of the hook? Start at 0:00 to learn it first. |
| [houser_details.wav](listening/audio/houser_details.wav) | 0:17.25, 0:33 and 0:48.75 | Which version gives the singer room while keeping the keyboard interesting? The same file covers percussion, acid and bass. |

[Listening guide and all timestamps](listening/README.md) · [Cue sheet](listening/audio/cues.json) · [Rebuild the audio](listening/render.cjs)

The 15 examples are level-matched at −16 LUFS integrated, in stereo at 48 kHz and 24 bits. The recordings are selected comparisons. The numerical tests below measure specific musical and acoustic changes. No blind listener study was conducted.

## Findings and decisions

### 1. Move the breakdown when the clock would interrupt the drop

In **2,048 of 6,336** timed openings, the outgoing mix began halfway through the first drop. That happened in 81.8% of the 72-second tests, 15.2% at 90 seconds and none at 110 seconds. Moving the preceding Lift or Dub to the exit in the affected tracks gave all eight bars to the drop. **1,120 more drops** received a vocal call. Every transition retained its scheduled beat, tempo ramp, next track and seed. Overall the tracks played slightly fewer vocal clips.

Use this targeted adjustment first. A broader scheme increased the number of section orders on longer tracks but actually produced fewer distinct orders on the shortest setting. [Read the arrangement study](arrangement/README.md)

### 2. Let the riff disappear, then bring back one complete phrase

The earlier sparse edit left **zero** intact two-bar returns under our pitch, position and gate test across 2,112 standalone openings. Restoring one suitable pair brought that count to **2,108** without adding a lead attack during a vocal gate.

That result changed when we also made room for the singer during the original hook. On 2,112 short Auto DJ runs, choosing the return independently reproduced a phrase from the *performed* hook only 1,409 times. Remembering what the keyboard actually played and allowing the drop to omit the same notes raised this to **2,097**. Both the final edit and the sparse control had 676 drop notes overlapping vocal gates. The music can still leave the return to the singer when no phrase fits. [See the combined test](arrangement/README.md#3-remember-the-hook-the-listener-actually-heard)

### 3. Use the recording to decide where the keyboard rests

Of 2,513 lead attacks scheduled during a vocal clip, 415 were in relatively quiet frames. Conversely, some attacks just before a clip were close to a rapid vocal entrance. Protecting short windows around rises in the dry recording retained **87.2%** of the original lead attacks. Across 24 rendered hooks, lead energy after ducking fell 2.69 dB during active singing and just 0.03 dB elsewhere. Test actual word recognition separately. [Vocal experiment](vocals/README.md)

### 4. Vary the groove without thinning it

The original Garage hook had one hat rhythm across 64 seeds. Moving a closed hat changes the release of the preceding open hat. Placing the stronger shaker in the gap gave **30 rhythms while keeping all 144 attacks** per eight bars. This approach did nothing in Relaxing Beach, where the required shaker pairs were absent. [Groove experiment](groove/README.md)

### 5. Shape the acid phrase with the filter

Isolating the filter envelope changed the late-to-early brightness measure by roughly 5 dB. Changing note levels alone moved it by at most 0.03 dB on the same median comparison. A new section-dependent gesture kept the whole-phrase low band within 0.080 dB of the original in 48 openings. Audition different directions over a set so every eight bars need not rise the same way. [Acid experiment](timbre/README.md)

### 6. Keep the bass timing fix narrow

Delaying a simultaneous G1 by 4 ms increased the measured first 160 ms of low-frequency energy on all 58 eligible SoftKick pairings. **150 of 155** comparison starts on other pitches lost energy. Rotating oscillator phase gave similar gains on G1 while crossing the pre-limiter threshold more often. Keep the delay specific to the measured patches and compare it at normal listening level. [Low-end experiment](low_end/README.md)

## What to test next with listeners

Use unseen seeds, balance playback order and hide version names. Give each listener one version of each hook before testing recall. A direct A/B comparison can teach the second version to the listener.

| Musical decision | Primary question | Reason to keep the original |
| --- | --- | --- |
| Move the break earlier | Which return makes you want to keep moving for the next eight bars? | The earlier break loses too much anticipation. |
| Restore the performed riff | Can you pick out the original hook after an intervening track? | A new answer is equally recognizable and less predictable. |
| Protect sung entrances | How many words can you write down after one play? | Word recognition stays flat and the keyboard loses momentum. |
| Change the hat, acid or low end | At matched level, which version still feels good after a minute? | A longer hat smears the groove, a filter rise becomes predictable or the first bass note jumps out. |

## Reproduce

Run from the repository root with the local [core](../../tools/core.cjs) and [earlier study helper](../../tools/studies/music_study.cjs) present. The tests use Node.js without added packages. Audio rendering also needs FFmpeg. The measured environment used Node 26.9.0 and FFmpeg 9.0.2.

```sh
node research/astra/arrangement/clock.cjs
node research/astra/arrangement/return.cjs
node research/astra/arrangement/together.cjs
node research/astra/vocals/audit.cjs
node research/astra/groove/experiment.cjs
node research/astra/timbre/measure.cjs
node research/astra/low_end/phase.cjs
node research/astra/listening/render.cjs research/astra/listening/new-render
```

The clock script refreshes [clock.json](arrangement/clock.json). The six other measurement scripts print their JSON or CSV for comparison with the adjacent result files. The renderer writes three WAVs and a cue sheet to a new folder. WAVs are local generated examples and excluded from Git in the default audio folder. On a fresh checkout, omit the renderer’s output argument to populate the links above.

The first study used seeds 0–95. These tests use seeds 96–159 or a stated subset. Several tests reuse the same seeds across settings. Counts describe this generator and its factory presets, with each mode and preset combination weighted equally. The articles, papers, manuals, limitations and listening suggestions are linked in each study.
