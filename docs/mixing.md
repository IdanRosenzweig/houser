# Mixing house for a dance floor

[House music guide](README.md) · [Sound design](sound_design.md) · [Arrangement](arrangement.md) · [Listening guide](listening.md)

The kick lands, the bass answers, and you lean toward the next beat. A useful test of a mix is whether that exchange still works when the singer arrives, when the DJ overlaps another record, and when the left and right speakers are nowhere near symmetrical.

Use a full arrangement or build out the [two-bar exercise](sound_design.md). The settings below are listening experiments. Save the untreated version and compare at similar perceived loudness. A louder pass can seem more impressive even when the rhythm has lost definition.

## Decide what must survive

Choose a reference record for low-end balance and a second for space or vocal presence. Compare similar sections and similar arrangements. Turn the reference down to meet your working mix. Route it around the processing on your own master channel. Otherwise a finished reference might be compressed twice.

Make a quiet balance with the faders before reaching for an equalizer (EQ), which adjusts selected frequency ranges. Leave space below digital full scale for later additions.

1. Set the kick. Bring up the bass until you can sing its answer and still hear the end of the kick.
2. Add the clap, then the hat. Test whether the backbeat remains identifiable when the open hat rings into it.
3. Bring in the hook. Decide if the lead, vocal or bass is the focus in this section. Lower the others during its busiest phrase.
4. Add chords, percussion and ambience one at a time. After each addition, mute it again. Name the contribution you miss.
5. Check a break and the return. Leave a little room for the downbeat to grow. A sweeping noise effect that peaks there can bury the actual drum.

Producer [David Morales describes preserving rough edges in his Red Zone mixes](https://www.musicradar.com/news/david-morales-back-at-the-start-all-you-needed-was-a-melody-and-a-groove-thats-the-exact-same-st-that-you-need-today). Pick one detail you want to protect, perhaps the bite of a distorted organ or the hiss around a disco fragment. Keep testing it as the mix develops.

## Get the low end through a whole progression

**Masking** occurs when one sound makes another harder to hear. Bass and kick can mask each other, sum into an unexpectedly tall peak, or partially cancel. These problems can sound similar. Try the tests in order.

| Symptom | First experiment | What to change if it helps |
| --- | --- | --- |
| The bass disappears just as the kick hits | Shorten the kick tail by 50 ms | Adjust the two envelopes or move one note |
| Two kick layers sound smaller together | Reverse the polarity of one layer and compare in mono | Align the low cycles, or keep only one low tail |
| A single note booms | Replay it on headphones and from a second seat | Change that note's level or duration only if the problem follows the music |
| The bassline disappears on a phone | Listen to the upper harmonics alone | Add a quiet octave or gently saturate a parallel copy |
| A clap or chord makes the entire mix shrink | Bypass the final limiter at matched level | Reduce the offending peak at its source |

**Phase** describes position within a repeating wave. A 50 Hz sine takes 20 ms per cycle. Mix two identical copies at equal level with one delayed 10 ms and their steady portions cancel. Reverse the polarity of one copy, flipping its sign, and they reinforce. A real kick changes pitch, and a bass plays different notes. A fixed delay that helps one hit can hurt another. Check a whole phrase. [iZotope's phase examples](https://izotope.com/community/blog/5-ways-to-adjust-phase-after-recording) cover related alignment problems.

For persistent overlap, try moving a low chord voice up an octave. Then compare a broad, gentle EQ cut in the less important part. Sweep a high-pass filter, which attenuates low frequencies, up a chord or reverb return until it starts to sound small. Back it down again with the full groove playing. Avoid a fixed cutoff applied across every channel. [These low-end examples](https://izotope.com/community/blog/7-tips-for-mixing-the-low-end) explore ways to separate kick and bass.

### Play the recovery like a note

A **sidechain** is a control signal for a processor. A compressor on the bass can listen to the kick and briefly reduce bass level. This is called ducking. The same idea can put a rhythmic swell into sustained chords. [Ableton's sidechain demonstrations](https://www.ableton.com/en/blog/sidechain-compression-part-2-common-and-uncommon-uses/) include both practical and expressive uses.

At 125 BPM, try drawing these gain curves from each kick. Ramp into the dip over a few milliseconds to avoid a click. A negative decibel value means attenuation. Zero means the original level.

| Curve | 5 ms | 60 ms | 120 ms, the next sixteenth | 240 ms, the offbeat | 360 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bass clearance | −4 dB | −2 dB | 0 dB | 0 dB | 0 dB |
| Elastic bass | −7 dB | −5 dB | −2 dB | 0 dB | 0 dB |
| Swelling pad | −12 dB | −10 dB | −6 dB | −2 dB | 0 dB |

Scale these times by 125 divided by the new BPM to retain their musical proportions. If the first bass note already starts at 240 ms and the previous note ends before the kick, the first two curves may sound identical. Sustain one bass note across four kicks to hear the difference. Then restore the original rhythm and decide whether the processor earns its place.

A compressor's release control indicates how quickly gain recovers. Its readout may differ from the actual time to return to full volume, especially with a long kick holding the detector open. Watch the gain-reduction trace and listen for the attack of the first bass note. A short, inaudible trigger gives more consistent timing. Decide whether that trigger should stop when the kick drops out. Continued pumping can suggest the missing pulse, while a sustained chord can make the room feel suddenly still.

## Put the echoes inside the rhythm

Use separate effects channels, called *returns*. Send a little of several instruments to the same return with the effect fully wet, meaning only its processed sound comes back. This lets you mute all the ambience in one pass, treat the tails separately and preserve the original attack. See the [delay, filter and reverb controls in Ableton's reference](https://www.ableton.com/en/manual/live-audio-effect-reference/).

| Return | Starting settings at 125 BPM | Listen for |
| --- | --- | --- |
| Short room | 12 ms before reflections, 0.45 s decay, roll off lows below 220 Hz | Clap and percussion sound related while the next kick stays clear |
| Vocal plate | Dense artificial reverb, 35 ms before reflections, 1.6 s decay, soften the top above 7 kHz | First word stays close, last vowel carries |
| Dub echo | Dotted eighth at 360 ms, 26% feedback, repeated signal narrowed to roughly 350 Hz–4.5 kHz | Repeats answer the hook without doubling the bass |

Delay time in milliseconds is 60,000 divided by BPM, multiplied by the number of quarter-note beats in the delay. A dotted eighth lasts three quarters of a beat. Its repeats move by three sixteenths at a time. Send a single stab on beat one. Listen for returns on **1a**, **2&**, **3e**, then **4**. A modest feedback setting may leave only the first two audible. This is a way to compose syncopation with one played note.

Try opening the vocal send only for the final syllable of every fourth bar. Place a compressor after the reverb, triggered by the dry vocal, to bring the tail forward in the gaps. Compare it with a shorter decay. The better choice is the one that leaves the next lyric intelligible. Check the loop after several repeats because the tails accumulate.

### Clear the box, then feed the body

Chords, a lead and a pad all have most of their energy between 200 and 500 Hz. Each sounds warm alone. Together they sound like a box, and the bass seems thin beside them. In December 2026 seven of Houser's styles held 3 to 6 dB more there than two vocal house records measured the same way, and 1 to 4 dB less between 80 and 140 Hz. `clearing` in [presets.js](../src/music/presets.js) takes 3 to 4.5 dB off the keys around 310 Hz and adds 1.5 to 3 dB to the bass around 105 Hz, which closes about half of the gap. The rest is what makes those styles warm. Styles built on drums and bass were clear already and are left alone.

## Control peaks without losing the backbeat

Loudness is paid for with peaks. Houser's club styles are set to −11 LUFS and the soft ones to −12. At −10, where the club styles used to be, their drops lost up to 1.5 dB of the distance between the kick's peak and the rest, and stood less far above the hook. Turn the volume up instead.

A compressor reduces gain according to how far the signal exceeds a threshold. At a 2:1 ratio, a steady input 6 dB above a hard threshold settles about 3 dB above it, before added output gain. Attack and release control the path into and out of that reduction. [FabFilter's illustrated explanation](https://www.fabfilter.com/learn/compression/basic-compressor-controls) is useful for hearing the timing.

Try a drum group at 2:1, 20 ms attack, 100 ms release and just 1–2 dB of reduction on strong hits. Match the output level to bypass. Shorten attack to 1 ms for comparison. If only the short setting loses the clap's crack, restore the slower one. If both make the hats surge after every beat, use less reduction or take the kick out of that group. Keep the untreated pass for comparison.

A limiter restrains peaks more firmly. Compare a pass catching occasional peaks with one driven 3 dB harder and then turned back down for playback. Listen for gritty bass, flattened returns after breaks and stereo movement when a loud sound occurs on one side. Linking the gain applied to both channels can help keep the center steady. Fast nonlinear processing can generate unwanted frequencies that fold back into the audible range, called *aliasing*. [Oversampling](https://www.fabfilter.com/help/pro-l/using/oversampling) runs processing at a higher internal rate to reduce this risk. Compare its benefit with the extra work and delay it introduces in a live set.

## Test the room and the stereo image

Clubs use different speaker layouts. [Resident Advisor documented a four-point cross-stereo system at Club Guesthouse in 2016](https://ra.co/news/37439). At home, the same mix can gain or lose bass with a change of seat because reflections interact with direct sound. [Genelec's placement guide](https://www.genelec.com/monitor-placement/) explains these room effects.

Keep a dependable center for the kick and lowest bass. Put width in the upper chord voices, percussion answers and effects. Listen to each channel alone, then to their average, (L + R) / 2. A signal equal and opposite in the two channels vanishes in that average. A simple hard-panned sound drops in level. Distinguish a modest change of balance from an instrument disappearing.

For a practical translation check, take the same 32 bars to headphones, a small mono speaker and a system that extends low. Use a comfortable volume. On each, write down the first element that distracts you. If possible, mix another record into the intro and out of the outro. Try cutting the bass on one deck during the handoff. Listen for two kicks fighting, both hooks speaking at once, or an outro with too little timing information to cue against.

## Measure and deliver the version you heard

[ITU-R BS.1770](https://www.itu.int/rec/R-REC-BS.1770/en) specifies measurement methods for programme loudness and true peak. The [EBU loudness guide](https://tech.ebu.ch/loudness) explains the time windows and gives a broadcast recommendation. A club mix can use those meters without adopting a broadcast target.

| Reading | Question it answers |
| --- | --- |
| Sample peak in dBFS | How close did the largest stored sample come to digital full scale? |
| True peak in dBTP | How high might the reconstructed signal rise, including between samples? |
| Momentary loudness in LUFS | How loud was the last 400 ms under the meter's weighting? |
| Short-term loudness in LUFS | How loud was the last three seconds? Does the hook sustain its lift? |
| Integrated loudness in LUFS | What is the gated loudness over the measured programme? Did you include the whole arrangement? |

A sample peak below zero can coexist with a true peak above zero. For a test master, try a true-peak ceiling of −1 dBTP and measure the exported file. If you deliver a lossy version, decode and check that copy too. Encoding can change the peaks. Choose final limits for the actual destination.

Keep a lossless master at the session sample rate. For further work, a floating-point render preserves processing precision. For an integer PCM WAV, choose the required bit depth. When reducing bit depth, apply dither once at the final quantization stage, after fades, gain and any sample-rate conversion. This tiny added noise breaks up distortion from rounding. Check that the exporter and limiter are not both adding it. [iZotope's dither workflow](https://support.izotope.com/hc/en-us/articles/47669756699277-Ozone-dithering) explains the order.

### A repeatable review for a live generator

Capture the same starting settings twice when comparing a change. Include a quiet passage, a full groove, a transition and the first eight bars after the return. Match loudness on comparable passages. Hide the filenames and swap the audition order on a second pass.

| Time or bar | Test | Observation | Change to try |
| --- | --- | --- | --- |
| | Can I tap the kick and sing the bass separately? | | |
| | Does the first clap after a break still have impact? | | |
| | Does the main hook survive mono and one channel alone? | | |
| | Do repeated hats or echoes become tiring after several minutes? | | |
| | Does a live control move cause a click, gap or unintended level jump? | | |

Keep the preferred render and one sentence describing why. A peak meter can catch a technical failure. The listener decides which take makes the next downbeat feel inevitable.
