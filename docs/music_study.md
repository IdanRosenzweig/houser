# What should Houser play differently?

[Field guide](README.md) · [Score experiments](../tools/studies/music_study.cjs) · [Audio comparisons](../tools/studies/listen_study.cjs)

**Start by changing who carries the hook.** In every one of the 3,168 openings tested, the first four bars of the breakdown reused the exact lead pitches, rhythmic positions and note lengths from the first four bars of the hook. The drums leave and the mix changes, but the lead keeps telling the same story. The biggest opportunity I hear is to let the listener miss the riff, then recognize it when it returns.

These are offline experiments against revision `36c8cd4`. Two of the styles they measured, Relaxing Beach and Relaxing Party, were removed later. The names in the tables are those of the time: Journey, Sunset and Underground are now All-Nighter, Rooftop and Club. The live player still uses the original score. No outside record was sampled for the comparisons. The singing comes from [Houser’s existing Mandy Jones recordings](recordings.md).

## Hear the changes

In **Houser-Music-Study.wav**, A is always the current engine and B is the experiment. Both start from the same preset, seed, bar and channel selection. All ten excerpts measure −16.0 LUFS integrated to the meter’s 0.1 LU precision. Each received one constant gain change, with no extra compression. The loudest measured true peak after matching was −3.3 dBTP.

| A starts | B starts | Material | What to listen for |
| --- | --- | --- | --- |
| 0:00 | 0:08.2 | Garage · 21 · bars 9–12 · drums and bass | Follow the open hat. What happens to the softer ticks between its accents? |
| 0:17.1 | 0:33.5 | Deep House · 77 · bars 9–16 · full mix | After the first sung phrase, listen for a three-note glass reply. Does it sound like part of the hook? |
| 0:50.7 | 1:06.6 | Acid House · 21 · bars 1–8 · drums and bass | Follow one bass note as the filter opens. The notes and slides stay fixed. |
| 1:23.3 | 1:32.1 | Relaxing Party · 1 · bars 1–4 · kick and bass | On headphones or a system with bass extension, compare the first beat of bars one and two. This is the subtle test. |
| 1:41.6 | 2:13.0 | Piano House · 71 · bars 25–40 · full mix | Compare the exposed vocal and the space after the beat returns. The drops land at 1:57.0 and 2:28.4. |

**My choice is the second Piano House arrangement.** The return feels heavier to me because the bass gets two bars to establish itself. The keyboard answers after that. In A, the organ keeps drawing attention through the breakdown. In B, the recording carries that passage. The risk in B is a long exposed stretch if the selected vocal is short. That is a reason to choose the arrangement after choosing the vocal.

## What the generator repeats

The [audit](../tools/studies/music_study.cjs) runs the first 40 bars for seeds 0–95 on each of the 33 mode and preset combinations, with default vocals and no manual edits. Each run starts fresh. This describes the opening of a generated track. Later cycles, live edits and four-bar DJ transitions can change the result.

| Mode | Openings | Different section orders | Breakdown copies hook, first four bars | Same lead in groove, hook and drop, last four bars | Hook vocal clips containing a lead onset |
| --- | ---: | ---: | ---: | ---: | ---: |
| Journey | 1,152 | 3 | 1,152 | 1,152 | 2,595 / 2,976 |
| Party | 576 | 1 | 576 | 576 | 1,485 / 1,908 |
| Beach | 480 | 1 | 480 | 480 | 480 / 480 |
| Sunset | 480 | 1 | 480 | 404 | 1,114 / 1,116 |
| Underground | 480 | 1 | 480 | 480 | 1,207 / 1,535 |
| **All** | **3,168** | **3 shared orders** | **3,168** | **3,092** | **6,881 / 8,015** |

The lead comparison includes the sixteenth position, MIDI note and gate length. Every compared hook contained notes. It omits velocity, effects and the other instruments. For the overlap count, the audit includes within-step timing offsets. It counts a clip once if a lead note starts during its scheduled playback. Some recordings contain internal rests, and the [mixer](../src/audio/engine.js) already ducks the lead under the singer. The 85.9% figure measures how often the two parts were written together. It cannot tell us how many lyrics were obscured.

Across 96 seeds **within each mode and preset**, the first 16 bars had one kick, clap and hat lane sequence, two patterns when percussion was included, and six to eight when bass note onsets were added. A pattern here means the ordered list of sixteenth positions and instrument names. Bass pitches, strength, microtiming and sound processing can still vary. Each preset produced just three or four distinct lead rhythms in the eight-bar hook.

## Five musical experiments

### 1. Let the groove breathe

In the Garage sample, 6,912 of 10,752 shaker hits landed on the same sixteenth as a closed hat. Layers can add bite, but repeating that pairing makes the spaces between the beats sound alike. B chooses a two-bar conversation from six shaker patterns, lets a closed hat or shaker take each shared slot, and can add a soft follow-up in the fourth bar. In the excerpt, the hat lane goes from 72 events to 43. The kick, clap, open hats and bass keep their original positions.

In the six main Journey styles this increased the number of distinct full drum patterns from two to **49–54** per 96 seeds. The two calmest coastal presets stayed at two. They have no opening shaker for this technique to work with. A high pattern count says nothing about danceability. I would keep this variation selective, especially on Afro House, where a layered cross-rhythm can be the point.

[Attack’s Garage Shuffle](https://www.attackmagazine.com/technique/beat-dissected/garage-shuffle/) demonstrates hats filling drum gaps and using quiet ghost hits. [Witek and colleagues](https://doi.org/10.1371/journal.pone.0094446) found the highest movement and pleasure ratings at intermediate syncopation in their stimuli. [Matthews and colleagues](https://pubmed.ncbi.nlm.nih.gov/30629596/) also found an interaction with harmonic complexity. Neither study gives a universal density target. The practical test is whether a listener can keep the beat and anticipate the reply.

### 2. Write the answer after hearing the singer

The [vocal scheduler](../src/vocals/vocals.js) already gives recordings separate roles and cooldowns. The [lead writer](../src/music/score.js) independently chooses from rhythm and contour tables. Turning the lead down helps clarity. It does little to make the lead sound like a response.

B reserves space for each hook clip. If the following gap fits, it plays three notes at offsets of zero, three and six sixteenths, starting from the take’s annotated pitch after transposition and fitting the notes to the current chords. In Deep House 77 the first answer is A♭4–E♭5–A♭4. The original has 19 lead attacks in this hook and B has 15.

This strict trial eliminates all lead starts inside the hook vocal gates by construction. **Zero overlap is a control condition.** I would allow selected unison accents and pickups in a production version. For the next test, annotate a few strong syllables and their pitches per take. Let the last two syllables determine the rhythm of the reply, then bring that rhythm back as a piano figure when the singer rests. Save the planned accompaniment with the track so muting a vocal leaves stems aligned.

[Byron, Rushworth and Stewart](https://doi.org/10.1525/mp.2024.2322897) studied listener ratings of pop excerpts. Vocal material and hooks with multiple salient features rated well. That makes a linked vocal and instrumental phrase worth testing in house. It does not predict whether listeners will remember this particular answer.

### 3. Give the bass a performance arc

The acid voice already has legato, an accent-sensitive resonant filter and a decaying envelope. B changes the envelope strength over eight bars, backs off in bar five and pushes into the last two bars. It makes strong notes more distinct from weak ones. Listen for a change in urgency even as the note sequence cycles.

[Roland’s sequencer guide](https://articles.roland.com/mastering-the-tb-303-sequencer-in-roland-cloud/) explains the relationship between accents, loudness and filter cutoff. In Houser I would draw different curves for an opening, a build and a peak, keeping the low fundamental steady. Applying the rising curve every eight bars would create another predictable loop.

### 4. Fix a specific weak bass attack

Houser’s soft kick settles near 47 Hz. A G1 bass note is about 49 Hz. With these patches the two waveforms can partly cancel at the start. B delays only simultaneous G1 starts on Velvet or Sub by 4 ms, leaving the kick fixed. A delay of this size changes the relative phase of a 49 Hz component by about 71 degrees.

For each seed from 0 to 95, the test takes the first eligible start in eight bars. It sums the stereo master to mono, runs a two-pole 110 Hz low-pass and compares mean-square energy at the same output gain before loudness matching.

| Original preset | Eligible openings | Median change in first 160 ms | Median change over the beat | Largest full-band sample peak increase |
| --- | ---: | ---: | ---: | ---: |
| Relaxing Beach | 18 / 96 | +3.47 dB | +1.22 dB | +0.74 dB |
| Relaxing Party | 55 / 96 | +2.54 dB | +0.94 dB | +1.50 dB |

All 73 short windows gained energy. A higher peak costs headroom. The next test should compare an oscillator start-phase adjustment with the 4 ms delay, auditioned against neighboring notes. This result applies to two factory combinations only. Keep custom samples and slides out of that rule.

### 5. Make the return worth waiting for

The [arrangement breakdown of Disclosure’s *Bang That*](https://www.attackmagazine.com/technique/deconstructed/disclosure-bang-that/) describes how supporting sounds disappear so the bass, beat and vocal reclaim the foreground. [Attack’s study of chord stabs](https://www.attackmagazine.com/technique/passing-notes/levelling-up-your-chord-stabs/) demonstrates how mixing short and held attacks can make a chord part answer itself.

B clears most lead notes from the breakdown and build. After the drop it delays the piano, varies chord lengths, alternates piano and organ, and holds the organ back for vocal entrances. Across these sixteen bars, lead attacks go from 35 to 6 and keyboard attacks from 50 to 32. The vocal clips, bass notes, kick and drop time are unchanged. This is a deliberately strong edit. A follow-up should compare the sparse breakdown alone against the alternating drop alone to find which matters more.

## What I would build next

1. **Choose a featured part for each two-bar passage.** Give the singer, bass, piano or lead the foreground and assign the other parts specific responses. Start with Piano House and Deep House. Plan the vocal take, its placement and the response together before the bar plays. The current scheduler can assess one take’s pitch and later choose a different take.
2. **Give each track a rhythmic identity.** Choose one stable kick and bass relationship, then audition several supporting patterns. Prefer a repeatable accent and a distinct answer over extra filler. Preserve manually edited rows. Try a three-beat percussion accent against four beats in Afro House, drawing on the interlocking cycles in [Ableton’s Loop discussion](https://www.ableton.com/en/blog/repetition-variation-and-sampling/).
3. **Give the DJ more than one opening per mode.** For Party, alternate a vocal-led build with a bass-led one. For Beach, try a four-bar harmonic release with the kick still playing instead of a full stop every time. Keep a recognizable two-bar motif across these changes. [Theme Transformer](https://arxiv.org/abs/2111.04093) explored recurring themes and variations in symbolic piano music. Houser can try that idea directly by storing a motif’s accents, intervals and landing note and varying one at a time.
4. **Evaluate by listening.** Randomize A/B order on fresh seeds, hide the labels and compare at equal loudness. Ask which groove makes the listener want to move, which hook they can sing back after a pause and which drop they would replay. Include “no preference.” Repeat over a longer set to catch initially impressive effects that become tiring. The reel here is an audition, with no listener preference study behind it.

## Reproduce the work

Run these commands from the repository root. The first two require Node.js. The WAV renderer also uses FFmpeg with the EBU R128 filter. Give it a new filename.

```sh
node tools/studies/music_study.cjs --all
node tools/studies/listen_study.cjs --low-end
node tools/studies/listen_study.cjs dist/comparison.wav
```

The renderer checks that replaying the unchanged score gives the same floating-point excerpt as the normal engine. It also checks for finite samples, dropped voices, loudness and true peaks. The reel is 48 kHz, 24-bit stereo and runs 2:43.76. The event counts cover all 33 combinations. Only the five indicated examples were rendered for the reel.
