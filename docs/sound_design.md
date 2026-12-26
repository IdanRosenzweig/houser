# Designing house sounds that play together

[House music guide](README.md) · [Groove](groove.md) · [Harmony](harmony.md) · [Mixing](mixing.md)

Play the same four kick drums against two open hi-hats. Let one hat ring until the next kick. Stop the other halfway there. The second version can feel quicker even though every note starts in the same place. A producer can write rhythm with the ends of sounds.

This chapter builds a small kit and several alternate keyboard parts from scratch. The settings are original starting points for a synth, sampler or audio editor. They do not describe the settings of a particular record or software preset. Save each variation with the beat playing.

## A two-bar test bench

At 125 beats per minute, each quarter-note beat lasts 480 milliseconds. An eighth lasts 240 ms and a sixteenth lasts 120 ms. Count each beat as **1 e & a**. Use middle C = C4.

| Instrument | First bar | Second bar |
| --- | --- | --- |
| Kick | Beats 1, 2, 3, 4 | Repeat |
| Clap | Beats 2 and 4 | Repeat |
| Hi-hat | Open on each & | Close the last two openings on the following a |
| Bass | A1 on 1&, E2 on 2a, A1 on 3&, G1 on 4& | Repeat, changing the last note to E2 |
| Keys | C4, E4, G4, B4 together on 1a and 3a | Answer once on 2& |

Play the A1 notes for 180 ms each and the other bass notes for 90 ms each, with a short release. Hold the keys about 150 ms. Leave effects off for the first pass. The bass gives the upper chord its A minor ninth reading when the two overlap. On speakers that hide the low A, the upper part may sound like C major seventh. This makes a useful test of whether the bass carries enough information about pitch.

## Build a kit with a common character

The 1983 Roland TR-909 combined synthesized drums with recorded cymbal and hi-hat sounds. Its sequencer could shuffle time and place closely spaced double hits, or *flams*. [Roland's account of the machine](https://www.roland.com/uk/promos/roland_tr-909/) describes how the sequencer also drove other instruments. One lesson for a modern kit is to choose the best sound source for each job and then make the instruments behave like one performance.

### Kick with three separate controls

An **envelope** is the path a parameter takes over a note. Draw two different envelopes on a sine oscillator, a generator of a pure tone. One sets pitch, the other sets amplitude. Add a second, very brief noise layer for the impact. Hear these components in isolation in [Attack Magazine's drum synthesis lesson](https://www.attackmagazine.com/technique/tutorials/drum-synthesis-in-logic-es2/2/).

| Elapsed time | Sine frequency | Level relative to the body peak |
| ---: | ---: | ---: |
| 0 ms | 155 Hz | Silent |
| 1 ms | 146 Hz | −2 dB |
| 12 ms | 91 Hz | 0 dB |
| 38 ms | 58 Hz | −2 dB |
| 75 ms | 52 Hz | −5 dB |
| 155 ms | 51 Hz | −14 dB |
| 230 ms | 51 Hz | −36 dB |
| 240 ms | 51 Hz | Silent |

Join points smoothly. If coding an oscillator, advance its phase by the current frequency divided by the sample rate each sample, measured in cycles. Calculate the sine from that accumulated phase. Multiplying the continuously changing frequency by total elapsed time would produce a different pitch sweep.

1. **Weight.** Solo the sine and loop it with the bass. Move the 155 ms point to 110 ms for a shorter body. This opens a larger gap before the A1 at 240 ms. On the low G at the end of the bar, listen for a second, unintended accent if you lengthen the tail.
2. **Punch.** Move the 38 ms point to 22 ms and leave the rest alone. A fast sweep can give a compact knock. Stretch it until a descending note becomes distracting, then back off. If the drum holds a clear pitch, try settling near A1 at 55 Hz or E2 at roughly 82 Hz and rebalance by ear. A short ambiguous knock may need no tuning at all.
3. **Definition.** Filter noise to a broad band around 2.5 kHz, fade it away within 6 ms and start about 20 dB below the sine peak. Turn it up until the rhythm survives a small speaker, then check that it still sounds like one hit. Try a recording of a fingertip on a desk in its place.

For a heavier version, gently round the loudest part of the sine with saturation, a form of distortion that introduces additional frequencies. Reduce the output to match the untreated version before judging. If you need a second kick sample, try keeping just its first 10–20 ms and fade the join. Two competing low tails can make a kick surprisingly weak.

### Clap that opens up on beat four

[Attack Magazine's noise-based clap tutorial](https://www.attackmagazine.com/technique/tutorials/synthesizing-a-clap-with-white-noise/) demonstrates how much of a clap can come from shaping noise. Make one here from three independent noise bursts starting at 0, 9 and 21 ms. Each should fade in less than 10 ms. Use relative levels of −4, −7 and 0 dB. Pass them through a broad band-pass filter, which keeps the middle of a frequency range, centered around 1.5 kHz.

Start a quieter, darker noise tail with the third burst and fade it over 120 ms. On beat four only, lengthen that tail to 180 ms or send a little extra to a room reverb. The stronger third burst can make the clap sound late. Try shifting the whole cluster 8 ms earlier, then judge with the kick. You may hear the strike a few milliseconds after the sample starts.

A thin snare under the clap can give it a pitched center. Try a 190 Hz tone dropping to 165 Hz in 35 ms, nearly gone by 80 ms. If it takes attention away from the bass, remove it.

### Metal, air and the foot pedal

Start with [Attack Magazine's filtered noise approach](https://www.attackmagazine.com/technique/tutorials/energising-synth-hats-mini-v/). For a more metallic stroke, add several ringing tones that share no obvious common pitch.

- For **air**, use noise with most energy below 5 kHz filtered out.
- For **metal**, mix in a quiet cluster of sine tones near 4.23, 5.31, 6.17, 7.73 and 9.11 kHz. Start the cluster 15 dB below the noise and fade it in 35 ms. If you hear a persistent whistle, mute the most exposed tone.
- For **articulation**, let the noise run for 190–270 ms on an open stroke and 30–55 ms on a closed stroke. Close an existing open hit with a 4–8 ms fade when the pedal closes. Samplers often call this relationship a [choke group](https://www.ableton.com/en/live-manual/11/instrument-drum-and-effect-racks/).
- For **motion**, brighten one offbeat in four and give the quieter strokes a shorter decay. A shaker recorded in two directions can add a softer approach to the hat. Keep the return stroke quieter than the forward one.

Mute the closed hat's sound while retaining its choke action. If the second bar still feels different, the envelope is doing useful rhythmic work.

## Change the bass instrument before changing the notes

Try these three versions over the same loop. Match their apparent volume and listen for which part now feels like the hook.

### Rounded, articulate bass

Use a mono sine at the played pitch, a second sine one octave up at −12 dB and a third at three times the base frequency at −18 dB. On A1 these are 55, 110 and 165 Hz. Give the fundamental a 4 ms attack and 24 ms release. Let the higher components fall an additional 10 dB over the first 75 ms. They articulate the front of the note while leaving the low body steady.

Make the 2a pickup a little brighter. If the pickup runs into beat three, shorten its note first. Then compare a second version with a longer held note and a dip in bass gain triggered by the kick. [Mixing the low end](mixing.md) explains how to time the recovery.

### Organ with a percussive upper note

The Korg M1's Organ 2 sound is often associated with the bass riff of Robin S.'s “Show Me Love.” [MusicRadar's patch guide](https://www.musicradar.com/how-to/classic-house-organ-robin-s-show-me-love) discusses that association and the unusual role of a keyboard timbre as a bass hook.

Keep the low sine from the previous patch. Add a hollow upper voice at four times its frequency with a quieter voice at eight times. Give the highest component a 2 ms attack and a 65 ms decay to silence. Let the middle one sustain at a low level. Play one short octave jump in the second bar. Remove the keys for a pass. If the organ already supplies a recognizable tune, let the keys answer only in its gaps.

### Acid line with a performed filter

Start with one sawtooth oscillator and a low-pass filter that attenuates high frequencies. Raise **resonance**, the emphasis near the filter's cutoff frequency, until the sweep has a vocal quality. Begin near 250 Hz, open to 1.3 kHz on each new note and settle back over 130 ms.

Lengthen the 3& note and slide it into 4& over about 55 ms without restarting the amplitude envelope. Accent the 2a note with a louder attack and a wider filter sweep. These linked changes follow the behavior described in [Roland's TB-303 sequencer guide](https://articles.roland.com/mastering-the-tb-303-sequencer-in-roland-cloud/). Record eight passes of the same notes while moving cutoff by hand. Keep the pass with a distinctive question and answer across bars. Listen for resonant peaks that jump out of the mix.

## From one chord to three instruments

Use the keys from the test bench. Keep the top note audible and vary the way the chord arrives.

| Role | Construction | Test |
| --- | --- | --- |
| Piano stab | Use a bright piano recording. Hit the top note slightly harder, release the whole chord after about 120 ms and leave the sustain pedal up. | Double just the top note an octave higher. Keep it only if the clap still reads clearly. |
| Electric keys | Use a sine at each note's frequency. Modulate its phase with another sine at twice that frequency. Reduce the modulation depth from 1.4 to 0.12 radians over 180 ms. | Let harder strikes increase initial modulation depth. The bright attack should soften into a round body. |
| Swelling pad | Use two filtered saws per note, detuned about three cents either side of pitch. A cent is one hundredth of a semitone. Try an 80 ms attack and a 350 ms release. | Sustain through one empty beat, then shorten the release until the next bass pickup regains definition. |

For related sounds, hear [MusicRadar's M1 keyboard examples](https://www.musicradar.com/news/how-to-create-classic-house-sounds-with-the-korg-m1-and-when-to-use-them) and study [frequency modulation synthesis](https://www.musicradar.com/news/what-is-fm-synthesis). The electric keys recipe uses phase modulation, a closely related digital technique.

## Make a sample from your own session

Record the two-bar piano part, including a little room sound. Keep the dry take. Cut a second copy into the first attack, the held chord and the fading room. Put short fades on the cut edges. Trigger the attack on 1a, the held slice on 2&, then reverse just the room so that it swells into the next bar. Keep one unexpected sound, such as a key release, for a quiet pickup.

Speeding a sample by a factor of 2 raises it an octave and halves its duration. Raising it three semitones at linked speed takes a factor of 2^(3/12), approximately 1.189. A 240 ms stab becomes about 202 ms. Its earlier ending may be the reason the edit works. Compare a time-stretched version with duration preserved. Listen for doubled attacks or a grainy tail. [Ableton's warping guide](https://www.ableton.com/en/live-manual/11/audio-clips-tempo-and-warping/) explains the different treatment of beats, sustained tones and mixed material.

### Turn a voice into a response

[Jacques Greene describes](https://www.ableton.com/en/blog/jacques-greene-making-room-for-energy/) finding rhythm and emotional detail in breaths and inflections. Try three takes of an original short line such as “stay till the lights change.” Speak one quietly, sing one on E4 and let the third slide down at the end.

1. Keep a full dry line in the break so the listener can understand the words.
2. Cut the onset of “stay,” its long vowel and the trailing sound of “change” to separate pads. Let the consonant start just before the target beat so the vowel lands on it.
3. Use the vowel alone above the second bar's E2. Compare changing playback speed with preserving the voice's resonances, called *formants*, when shifting pitch. Choose the identity that fits the song.
4. Echo the last syllable into the gap. Remove the repeated consonant if it competes with the hats. Lower a harsh “s” by hand before it feeds the echo.

Keep a note of the performer, recording, permitted uses, credits and edits alongside each source. Use your own recordings or material you have permission to use. For creative context, [Ableton's Loop discussion](https://www.ableton.com/en/blog/repetition-variation-and-sampling/) connects sampling to the musical histories a listener can bring to a fragment.

**Finish a sound palette.** Save one short and one long version of the kit, a bass patch, one chord instrument and an answering sample. Bounce eight bars dry, then make a second pass using the [effects and translation tests](mixing.md). Write down the one sound you would recognize immediately if the rest of the track disappeared.
