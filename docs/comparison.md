# How four music generators work

[Field guide](README.md) · [Houser controls](../README.md) · [Listening lab](lab.md)

Reviewed 13 December 2026. This comparison uses the products' public descriptions, TemPolor's API documentation, the INFINI LOOP source and Houser's implementation. The name InfiniLoop here refers to Davide Gat's music generator. The public material establishes which controls and generation methods are documented. It leaves parts of the commercial models undisclosed. There was no level-matched listening trial across services.

## Which part of the music does the player control?

Suppose a producer enjoys the bass and drums of a 122 BPM F minor groove. They want another hook, a clean four-bar loop and the option to change the bass sound later. Where a system represents the music as separate notes, choosing another sound for those notes is straightforward. Once it represents the music as a recording, recovering individual notes and instrument parts can require additional analysis. Keeping that distinction in mind helps explain the different workflows.

| Tool | Generation and editing | Where to take the result |
| --- | --- | --- |
| [Sonura Studio](https://sonurastudio.com/studio/) | Prompt for a part at named bars in the project's key. Work with audio or MIDI, refine a region and arrange tracks on a timeline. | Mix, record, export stems or use the [loop maker](https://sonurastudio.com/features/ai-loops/) to iterate on a phrase. |
| [TemPolor](https://www.tempolor.com/music-generator/house) | Describe a song or provide lyrics. Its house page offers styles and prompts, with further editing of generated tracks. | Its [API catalog](https://platform.tempolor.com/docs/6665893m0) includes duration control, vocal generation, stem separation and music-to-MIDI tools. |
| [INFINI LOOP](https://github.com/davidegat/infiniloop) | Generate short pieces locally through MusicGPT and MusicGen. Find a viable repeating section in each recording. | Keep one loop playing while another generates. Transition to the new audio or save a loop. |
| [Houser](../index.html) | A seeded score arranges drum hits, pitched instruments and recorded vocal phrases locally. | Modify parts on bar boundaries, cue a hook, record a performance or export the groove as audio and MIDI. |

### Sonura and the unit of revision

The [Studio overview](https://sonurastudio.com/studio/) describes prompt-based creation in a bar range, with MIDI editing, audio recording, pitch correction and per-track export. Its [loop workflow](https://sonurastudio.com/features/ai-loops/) lets the producer request variations and move a full loop or its components into another workstation. These pages describe visible behavior. They do not establish the network architecture or where each inference step runs.

**What changed in Houser.** Remix separately changes the two-bar bass question and answer, the rhythm of the chord stabs or the contour and rhythm of the lead. The harmonic progression is shared. The original composition stays in memory. Choosing Original reverses the edit, and auditioning a lead sound keeps the existing melody and section. Independent draws for bass variations and fixed per-step draws for chord and lead dynamics keep other parts stable. A single drum edit now takes over only the row that differs from the preset.

The [MIDI writer](../midi.js) receives the same note decisions as the live synth. It writes the tempo, meter and separate drum, bass, chord, lead, pad and voice tracks at 960 ticks per quarter note, with timing offsets and velocities. Synth voice exports notes and timed lyrics. Recorded vocals export cue points. Use the Voice WAV for the actual performance. A muted part is excluded from Current mix. Individual selection isolates that part. General MIDI programs approximate the instruments. A DAW will need appropriate patches and effects to recreate the audio.

### TemPolor and the finished track

TemPolor's [house workflow](https://www.tempolor.com/music-generator/house) starts from a description or lyrics. The [API model list](https://platform.tempolor.com/docs/6665893m0) distinguishes instrumental i4 and i3.5 from vocal and third-party options. It describes duration control for i3.5 and streaming for its latest vocal model. A specific model cannot be inferred for every song made on the house page. Streaming a generated song also leaves open which changes a performer can make to already scheduled events.

**What changed in Houser.** Timed track renders a vocal or instrumental WAV from the seed for 5–300 seconds. It preserves the tempo and the spacing of every hit, rounds duration to the nearest stereo frame and fades the last two beats. For example, 30 seconds at 122 BPM is 61 beats. Use this for a fixed-duration edit. Choose Loop for beat-aligned repetition. Performance remains available for full arrangements. WAV parts are rendered directly from the instruments. Isolating bass or chords retains the kick's ducking signal even when the kick is inaudible. A kick fader at zero still removes the trigger level.

### INFINI LOOP and the seam

[The project](https://github.com/davidegat/infiniloop) identifies MusicGPT and Meta's MusicGen as its local generation stack. The [MusicGen paper](https://arxiv.org/abs/2306.05284) describes a transformer predicting interleaved streams of discrete audio tokens, with text or melody conditioning. The [terminal implementation](https://github.com/davidegat/infiniloop/blob/main/ilterm.py) then analyzes audio. Follow the functions named `find_perfect_loop` and `find_perfect_loop_beats` to see the candidate scoring, beat tracking, zero-crossing adjustments and splice check. The loop detection stage is a separate problem from music generation.

**What changed in Houser.** The [loop renderer](../loop.js) knows the tempo, so it can calculate the boundary directly. On an active set, opening Export freezes the current groove's notes, including variations. If a change is still pending, the export dialog describes the opening hook of the new settings. The loop uses the hook arrangement, even during a breakdown. Use Record for the actual live mix at that instant.

1. Calculate the total stereo frames as the nearest integer to sample rate × bars × 240 / BPM.
2. Distribute those frames over the sixteenths and repeat the score's articulation sequence. Suppress end fills. Aim the last bass pickup at the loop start.
3. Play complete cycles through the normal voice, ducking, delay, reverb and master paths for at least four bars before capturing.
4. Blend the last 80 ms toward the previous cycle's ending. The two samples across the repeat point were neighbors in continuous playback. The new downbeat retains its attack. This is particularly audible with a short, hard kick.

### Sound choices beyond the export format

A melody defect surfaced while checking whether changing the key preserved a hook. A single threshold had moved every lead note above G♯5 down by an octave, so a small step could become an eleven-semitone jump. The score now carries the melodic contour through the threshold. For seeds 0–99, measuring consecutive main lead notes within bars 9–16 gave the following counts of leaps of at least ten semitones. The comparison changed only the octave rule.

| Preset | Previous rule | Revised rule |
| --- | ---: | ---: |
| Beach | 293 of 2,361 | 28 of 2,361 |
| Acid House | 127 of 876 | 29 of 876 |

A leap can be a good hook. The test identifies accidental changes due to transposition. It cannot measure taste. The [arrangement tests](../tests/arrangement.cjs) check contour, sidechain behavior and the isolation of edits.

For more variation in actual timbre, the [local sample loader](../samples.js) accepts kick, clap, closed hat and open hat replacements. It decodes from the original at the requested rate, trims leading silence, smooths the edges and applies linked stereo gain. It centers kicks and retains stereo for the other hits. A replacement plays through the same accents, hat choke, mixer, effects and recording path.

Houser’s presets use [334 recorded phrases](recordings.md), 227 of them by Mandy Jones and the rest by other singers and speakers. The [vocal arranger](vocals.md) chooses related lines for the hook, replies and breakdown, leaving room for the instruments between them. The player adjusts tempo and pitch independently. Try holding the groove and listening for changes in the singer’s entrances while the backing stays familiar.

## Where the comparison stops

The recorded singer can perform only the supplied lines. For new words, import or record a short take, or use Houser’s electronic voice with its fixed dictionary. Houser has no text-to-song model, source separation or prompt-based inpainting. For a full verse or detailed edits, export the backing and record a longer performance in a workstation.

To compare sound quality, collect multiple takes at a common tempo, key, style and length. Match perceived loudness, hide the names, and listen for the kick and bass relationship, repetitive fatigue, melodic recall, the transition back from a break and the loop seam. Compare mono playback too. Keep the full set of takes so an unusually strong or weak seed cannot decide the result. See the [listening exercises](lab.md).
