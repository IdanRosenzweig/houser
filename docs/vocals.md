# How a few words become a house hook

[Field guide](README.md) · [Try Houser](../src/index.html) · [Vocal controls](../README.md#write-a-vocal-hook)

A listener can remember a four-bar loop in several ways. They can tap the kick, sing the tune or quote a line. With a well-placed vocal, they can also **predict the exact moment the last word will come back**. Pull the word out once. If the listener fills the gap, the arrangement is doing useful work.

## A close reading of Free Your Mind

The reference here is the 3-minute-21-second single by Prospa, Sybil and Cloonee, released on 27 March 2026. [Apple Music lists the performers](https://music.apple.com/us/album/free-your-mind-single/1884097801). Will Adams and Nortey Dowuona at [The Singles Jukebox](https://thesinglesjukebox.com/prospa-cloonee-free-your-mind/) identify Sybil’s earlier *Oh, How I Love You* as the vocal source. [Beatportal](https://www.beatportal.com/articles/1341902-prospa-debut-album-free-your-mind-cloonee-title-track) describes the drums, bass and vocal, and reports that the record had already been a regular part of Prospa’s sets. [Release coverage](https://dubiks.com/2026/03/23/prospa-free-your-mind/) points out the organ figure and percussion swing.

The following reading follows the [published transcription](https://tone.tr/en/song/free-your-mind). It describes relative order and what to listen for. Exact bar boundaries, edits and processor settings would require further evidence. No recording, lyric excerpt or melody from the record is included in Houser.

| Passage | What the listener gets | What a producer can try |
| --- | --- | --- |
| Opening | The end of a thought arrives very early. There is already something to recognize when the longer line turns up. | Start with a short phrase. Give its last vowel a longer note than the words leading into it. |
| Longer sung passage | A singer tells enough of a story to make the later fragment mean something. There is more writing in this single than the catchiest extract suggests. | Choose a line that makes sense by itself. Keep the most expressive breath or change of register in the take. |
| Repeated ending | A word detached from its sentence becomes a rhythmic accent. Short interjections can answer the singer. | Cut once just before the consonant, then once inside the vowel. Compare which version works better against the hats. |
| Contraction and return | A later passage reduces to the last few words and finally a single word. The return to a longer phrase feels different even with familiar material. | Make the full line, its ending and a one-word response separate arrangement choices. Leave space before the full line returns. |

The three elements worth separating are **writing, delivery and placement**. The words give the listener an idea. A singer supplies timing, breath and emphasis. The producer chooses how much of that performance to reveal against the bass and organ. Changing just the text on a rigid lead part would miss the last two.

## Three different solutions

- **Stardust, *Music Sounds Better With You*.** In [Benjamin Diamond’s account](https://www.theguardian.com/culture/2023/apr/03/stardust-music-sounds-better-with-you-michel-gondry), the writers reduced much longer lyrics to roughly four sentences. His collaborators wanted to keep a vocal edit he had wanted to redo. Try three performances of a short line and choose the one that makes the drums feel best. A beautiful isolated take can be the wrong take for the loop.
- **MK and the vocal dub.** [Marc Kinchen explains](https://www.attackmagazine.com/features/interview/mk-marc-kinchen/2/) how reordering pieces of a vocal could give him a second melody. Some edits deliberately lose intelligibility. Let the audience hear the complete line before trying a version where one syllable works as percussion. Compare the role of the voice in the Nightcrawlers record *Push the Feeling On* and MK’s dub.
- **Crystal Waters, *Gypsy Woman (She’s Homeless)*.** [Waters and Neal Conway](https://www.theguardian.com/culture/2023/oct/02/crystal-waters-gypsy-woman-shes-homeless-la-da-dee) describe the story behind the vocal and the club mix that stripped away orchestration. A small repeated sound can coexist with a specific human story. Try muting one busy keyboard part before turning up the vocal.

## What held Houser back

The first vocal engine could put words on chord tones, but its vowels sounded electronic. It also scheduled the same line and its ending in fixed places. Holding the groove made that eight-bar pattern especially obvious. A fresh recording improved the sound of the words while leaving the repetition intact.

## How Houser arranges a singer

Auto DJ starts every track with **Recorded singer**. Houser groups [291 recordings](recordings.md) into 78 vocal sets. Mandy Jones sings 46 of them. Beside her hooks and sung replies, the sets hold a few of her shouts ("Come on", "Oh yeah", "Woo-hoo"), which answer a hook or lead into a drop. Opening the vocal editor hands control back to you. In Manual, changing the singer or muting the vocal leaves the selected style and saved Custom mix intact. In **Edit vocals**, choose **Do You Feel It** and **Hook**. Press **Preview** to hear a question and a separately sung answer. Press **Use hook** to hear the exchange in the mix. There are three takes of the answer, so the melody or emphasis can change even when the words stay the same.

### Who sings what

| Singer | Voice | Sets | Licence |
| --- | --- | ---: | --- |
| Mandy Jones | Woman, belted and close takes, ad-libs and shouts | 46 | CC0 |
| Tom McKenzie | Man, clear tenor, four songs: *Let The Light In* (bright), *Magistrates* (hard), *An Evening To Myself* (late), *Take On The Seas* (slow) | 8 | CC BY 4.0 |
| Corey Andrew | Man, stacked house chorus | 4 | CC BY 3.0 |
| Rafa | Woman, light and close | 4 | CC BY 3.0 |
| Mike Vasas | Man, short dry lines | 3 | CC BY 3.0 |
| Fredy V | Man, soul | 3 | CC BY 3.0 |
| ESARA | Woman, wide and open | 2 | CC0 |
| The DoneFors | Man, warm and patient. The band does not say which member it is | 3 | CC BY 3.0 |
| Janine Stoll | Woman, high and clear, from the same band | 3 | CC BY 3.0 |
| GLM Nation | Man, layered chorus of a South African house record. Its words are not written out, because nobody has checked them | 2 | CC BY 3.0 |

A voice does not suit every style, so each style has its own **cast**, in `casting()` in [studio.js](../src/vocals/studio.js). The number says how often a voice is drawn when nobody chooses: 3 is at home, 1 is a visitor, and whoever is missing does not sing there unless you pick them in the Vocals box. Mandy Jones has a number of her own, because her hooks share it.

| Style | Mandy Jones | At home | Often | Now and then |
| --- | ---: | --- | --- | --- |
| Deep House | 25% | Fredy V | Tom McKenzie (*An Evening To Myself*), Rafa, The DoneFors, Janine Stoll | ESARA |
| Piano House | 43% | Tom McKenzie (*Let The Light In*), Corey Andrew | – | Mike Vasas, Fredy V |
| Afro House | 23% | GLM Nation, Rafa | The DoneFors | Corey Andrew, ESARA |
| Garage | 38% | Corey Andrew, Mike Vasas | Fredy V | Tom McKenzie (*Let The Light In*), Tom McKenzie (*An Evening To Myself*) |
| Acid House | 50% | – | Tom McKenzie (*Magistrates*) | Rafa, Mike Vasas |
| Tech House | 33% | – | Tom McKenzie (*Magistrates*), Mike Vasas, Corey Andrew | Rafa, GLM Nation |
| Relaxing Beach | 23% | Janine Stoll | ESARA, The DoneFors, Rafa | Tom McKenzie (*Take On The Seas*) |
| Beach | 29% | – | ESARA, Corey Andrew, Rafa, Janine Stoll | Tom McKenzie (*Take On The Seas*), GLM Nation |
| Hard Beach | 33% | GLM Nation | Corey Andrew, Rafa | Tom McKenzie (*Let The Light In*) |
| Relaxing Party | 23% | Fredy V | Tom McKenzie (*An Evening To Myself*), Janine Stoll, The DoneFors | Tom McKenzie (*Take On The Seas*) |
| Party | 40% | Corey Andrew, Tom McKenzie (*Let The Light In*) | Mike Vasas | Tom McKenzie (*Magistrates*) |
| Hard Party | 40% | – | Tom McKenzie (*Magistrates*), Corey Andrew, Mike Vasas | – |

The numbers weigh four things that can be measured in each recording: how fast the words come, how long the notes are held, how bright the voice is, and how far its song has to be stretched to reach the style's tempo. No voice is slowed below 77% or sped up beyond 142%. What each style asks for follows house custom: open lines for Relaxing Beach, soul for Deep House, a belted chorus for Piano House, short dry lines for Tech House. The table is a judgement made without listening, so change a number if your ear disagrees.

**No line is drawn out.** A recording lasts two bars at most, and the longer it is, the faster its words have to come: 0.8 syllables a second at one bar, 1.7 at two. [The packer](../tools/sounds/recordings.py) leaves out every line that is longer or slower. Where a long line has a clear pause, its halves are used as short lines instead, such as *Wherever I go* and *Wherever I lay*.

**No line starts or stops abruptly.** The lines by the other nine singers are cut out of whole songs. Each cut sits in the nearest gap in the singing, or has a longer rounded fade where the singer runs straight on (`EDGES` in the packer). A doubled line lets its two late copies finish before it falls silent. [A test](../tests/vocals/edges.cjs) holds every recording to this.

The lines were cut where the voice pauses, and the held notes were checked against the key of their set: more than 80% belong to it for every singer. In Auto, a singer who has just been heard waits, so about half the tracks go to the nine others. Keys still come first: a hook far from the key of the playing track is not chosen for its singer.

### How a hook is chosen

### How a hook is chosen

The opening hook comes from an algorithm, not a fixed list per style. Each set is marked with the kinds of house it suits, and each style has a cast, which leaves 19 to 41 sets for a style. The song's **seed** picks one of them, so the same seed and style always give the same hook. The song then moves to that singer's key, and the recording plays at the pitch it was sung.

What changes from play to play is the seed. Unless you lock it in Settings, each Play and each change of style draws a new one. Houser remembers the last 40 hooks played on this device and gives you one that is not among them. When a style has run out, the one heard longest ago comes back first. Between two it has not used, it prefers another singer and another group of songs, because sets recorded together share their verses. Auto DJ plans its tracks by the same rule. Before this, changing style by hand kept the seed, so each style came back with the same hook all session.

The chords follow the singer. Houser scores the style's progressions against the notes she holds in each bar of the hook and its replies, and some lead riffs quote the end of the hook where she stops. [writer.js](../src/music/writer.js) does both.

If you set a key by hand, the hook has to lie within two semitones of it. The [player](../src/vocals/studio.js) adjusts pitch and tempo independently by matching and crossfading short sections of the waveform. It preserves the singer’s timing within the beat, including pickups.

The [arranger](../src/vocals/vocals.js) picks one hook for the track and builds the rest from it. In a longer track, every second groove brings another hook by the same singer in the same key, where there is one, and the first hook returns after it. Lines that belong together are sung in order, such as *When I'm moving down the street* and *And I'm rocking to the beat*. Sung lines by one singer get doubles and a harmony. Spoken ones get the double only, and the group recording, which is already in harmony, gets neither. Each eight-bar phrase follows a script of one letter a bar:

| Letter | What sounds |
| --- | --- |
| H | The hook |
| R | Its reply, the same one often enough to be remembered |
| V | A new line by the same singer in the same key |
| c | One bar with two or three different syllables of the hook, at least three sixteenths apart, each moved to the nearest note of the chord |
| t | The last word of the line before, once. The echo repeats it |
| a | Nobody sings. The chords answer in the rhythm of the hook |

| Section | Hook delivery | Chops delivery |
| --- | --- | --- |
| Hook | `HaR.HaVt`, `VVVVHaR.`, `VVR.HaVV` or `H.VVRaVt` | `H.a.HR.c`, then `H..RH.c.` |
| Breakdown | `H.R.V.R.` | `H.R.V.R.` |
| Drop, on a word that lands on the downbeat | `.cHaR.Ha` or `..HaRcH.` | `.c.aH.R.` |
| Second half of a long drop | `VVVVHaR.` or `VVR.HaVV` | `H.R.H..c` |
| Dub | `....t...` | `....c...` |

Every style has scripts of its own for some sections (`say` in [presets.js](../src/music/presets.js)), and uses the ones above for the rest. In Garage, Piano House and Party the hook is also sung alone over the silent beat before a drop, and starts again with the band. Another phrasing in **Edit vocals** goes back to that delivery's own scripts.

Cut syllables are an accent. The arranger used to play them in up to 45% of the bars of a style with Chops, often four or more to a bar with the same syllable twice in a row, and listeners heard a stutter. They now fall in under a tenth of the bars. [tests/vocals/cuts.cjs](../tests/vocals/cuts.cjs) holds the limits.

The voice rests through the build. A reversed vowel then pulls into one more line, timed backwards so that its last word lands on the drop. In every second groove with a big drop, a short line fills the gap instead and the hook opens the drop. The band stops for the last beat. The singer does not.

When a track is mixed in, its singer starts about 14 dB down and reaches her own level five bars later.

Two sources shaped this. Attack Magazine's breakdown of [Disclosure's *Bang That*](https://www.attackmagazine.com/technique/deconstructed/disclosure-bang-that/) shows a hook stated in full at the drop, then swapped for chops of itself while instruments answer. The second was a finished track made from the same recordings, measured bar by bar: its voice sounds in about two thirds of all sixteenths, about 7 loudness units (LU) under the music in the drops. Houser's used to sound in 31 to 47% and sit as much as 17 LU under the drop. It now sounds in 35 to 45% of a track with Hook and in 24 to 41% with Chops, and sits 3 to 10 LU under the drop depending on the style. No published bar map of *Free Your Mind* turned up, so none of these scripts is a copy of it.

Compression, a soft drive and doubled copies keep the voice in front. While it sings, the lead plays softer and the chords thin out. Mute Voice to hear the same instrumental at its full level.

### How the hook travels

A hook that sounds the same at bar 9 and at bar 81 wears out. The lines and their places stay as written, and the delivery changes with how far the song has come (`vocal_journey` in [vocals.js](../src/vocals/vocals.js)):

| Return | Delivery |
| --- | --- |
| First hook | Doubled, but narrower than later |
| First breakdown | Alone and close: less than half the reverb, less echo |
| First drop | Doubled, with quiet harmonies |
| Later hooks | Wider. The second hook of a phrase may be only its last words |
| Later breakdowns | Close, with harmonies far under the voice |
| Last build and drop | The widest double and the fullest harmonies |

A track that will be left after its only drop gets the last drop's delivery there. Only 12 hooks can come back as their last words (`hook_tail`): those where the singer pauses before them, so that no word is cut. The voice stays within 1 dB of its earlier level in every section measured.

## The singer's controls

The second row of the Vocals panel holds what the arranger otherwise decides by itself. Each control starts at the arranger's own choice, so a track nobody has touched sings exactly as described above. A change lands on the next bar, is kept with your settings, and follows you from style to style. **Reset** returns every control to its start.

| Control | Choices | What it changes |
| --- | --- | --- |
| Sings in | Grooves, Hooks, Breakdowns, Build-ups, Drops | Switch a part off and the singer sits it out. A line already begun runs to its end. Grooves include the opening and the dub passages. Build-ups hold the line that lands its last word on the drop. Drops include the lifts |
| Lines | Hook, replies and verses · Hook only | Hook only leaves the bars of the replies and verses to the band. The cut syllables still play |
| Singer | Auto, or one of the ten | Keep to one singer. The hook changes to one of theirs made for the style, or to any of theirs where there is none. |
| Layers | Doubling, Harmonies, Second hook, Journey | Doubling is the second take under the hook where the track is full. Harmonies are the third above and below at the peaks and into the drop. Second hook is the other hook by the same singer that a long track brings in every other time round. Journey delivers every return of the hook in its own way, as described below |
| Cut syllables | 0 to 150% | The level of every syllable cut from a sung line: the riffs, the echoed last word and the reversed vowel before a drop. At 0 there are none |
| Echo | 0 to 200% | How much of the voice is sent to the echo |

These controls reach the recorded singer's arranger. They rest while the source is the synth voice or your own recording, and Auto DJ arranges its own tracks without them. The band plays the same notes whatever you set here: only the voice changes.

## Using your own words

**My recording** accepts a microphone take or audio file with up to three seconds of voice. The [take processor](../src/vocals/takes.js) trims silence, removes rumble and looks for a dip before a late syllable to make a short reply. It can misjudge a word boundary. Sing at the desired tempo and key. Pitching this recording up also shortens it. There is no automatic tuning.

**Synth voice** keeps the original electronic singer available for one to five words from a fixed dictionary. It fits the notes to the chord and sustains each vowel between consonants. Pronunciation can be uneven. For background on pitch, resonances and frication see the [Oxford phonetics notes](https://www.phon.ox.ac.uk/synth) and [Csound’s formant reference](https://csound.com/manual/misc/formants/).

## Try a reproducible arrangement

Select **Piano House**, enter seed **71** in Settings and choose *Lose Your Mind* under **Recorded singer** with **Hook** phrasing. The first 56 bars at 125 BPM take 107.5 seconds.

| Bars | Section starts | Listen for |
| --- | --- | --- |
| 1–8 | 0:00 | The last word of the hook, through a telephone band. Then the whole line in bar 5. |
| 9–16 | 0:15.36 | Hook, reply, hook, a new line. The last word echoes between them. |
| 17–24 | 0:30.72 | The hook is doubled and joined by a harmony. Replies answer it. |
| 25–36 | 0:46.08 | The drums drop out and the singer does not go down with them. |
| 37–40 | 1:09.12 | The voice rests while the build rises. The full line returns in bar 40. |
| 41–48 | 1:16.80 | Its last word lands with the kick and bass. A few cut syllables, then the hook again. |
| 49–56 | 1:32.16 | Four new lines in four bars, then the hook. |

Over 144 bars of every style, a track now has about 12 different lines where it had 8 or 9, and its most-sung line comes 12 times where it came 18.

During playback, turn on **Auto DJ → Journey**, choose **Hard Beach** in **Up next** and click **Mix next**. When the new track arrives, switch off Auto DJ, enter the same seed and select *Into the Night*. This set uses a more intimate delivery. Listen for the sung exchange at 15 and 19 seconds, then the long line over the breakdown at 46 seconds. Compare the spacing with the original 136 BPM take in the [source manifest](recordings.md). The words still sit on their original beats at 125 BPM.

Repeat with **Sparse**, **Chops**, and a three-second recording of your own. Match playback levels. After each take, stop for ten seconds. Write down what you remember and tap where you expect the next answer. Ask another listener to repeat the line without seeing the words. A result that only works with the captions visible needs another performance or a different mix.

## Where a finished single still needs a producer

Houser can generate and perform a short recurring hook. It does not write a full verse, direct a singer, compare multiple takes for emotional impact or know how a particular crowd reacted. Its stock phrases are deliberately small sketches. A memorable single still benefits from a distinctive subject, a voice with a point of view, an arrangement edited over the whole record and listening tests on different systems. For a release, a good next experiment is to keep the same seed and change only the singer’s timing on three takes.
