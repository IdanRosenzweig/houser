# How a few words become a house hook

[Field guide](README.md) · [Try Houser](../index.html) · [Vocal controls](../README.md#write-a-vocal-hook)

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

Auto DJ starts every track with **Recorded singer**. Houser groups [131 recordings by Mandy Jones](recordings.md) into 29 vocal sets. Opening the vocal editor hands control back to you. In Manual, changing the singer or muting the vocal leaves the selected style and saved Custom mix intact. In **Edit vocals**, choose **Do You Feel It** and **Hook**. Press **Preview** to hear a question and a separately sung answer. Press **Use hook** to hear the exchange in the mix. There are three takes of the answer, so the melody or emphasis can change even when the words stay the same.

**Auto** uses the seed, key and style to favor a set close to the singer’s original register. The [player](../studio.js) adjusts pitch and tempo independently by matching and crossfading short sections of the waveform. It preserves the singer’s timing within the beat, including pickups. Large pitch shifts can change the character of the voice. Check the semitone shift in the editor when choosing a set by hand.

The [arranger](../vocals.js) can choose between neighboring bars by checking which chord fits an accented note better. It can hint at the hook with a short phrase, give a longer line space in the break and let the drums lead the drop for at least two bars. Dub leaves the voice out. Hold keeps the backing in place while the vocal choices keep advancing. **Sparse** leaves longer gaps. **Chops** can put a fragment a beat ahead of the full reply.

The score favors fresh words and alternate takes. After a line starts, it reserves the whole performance plus half a beat before another automatic entry. The [mixer](../engine.js) lowers the lead, chords and pad under the voice, with the biggest reduction on the lead. More of the line’s ending goes to the tempo delay. Mute Voice to hear the same instrumental without that dip.

## Using your own words

**My recording** accepts a microphone take or audio file with up to three seconds of voice. The [take processor](../takes.js) trims silence, removes rumble and looks for a dip before a late syllable to make a short reply. It can misjudge a word boundary. Sing at the desired tempo and key. Pitching this recording up also shortens it. There is no automatic tuning.

**Synth voice** keeps the original electronic singer available for one to five words from a fixed dictionary. It fits the notes to the chord and sustains each vowel between consonants. Pronunciation can be uneven. For background on pitch, resonances and frication see the [Oxford phonetics notes](https://www.phon.ox.ac.uk/synth) and [Csound’s formant reference](https://csound.com/manual/misc/formants/).

## Try a reproducible arrangement

Select **Piano House**, enter seed **71** in Settings and choose *Lose Your Mind* under **Recorded singer** with **Hook** phrasing. The first 40 bars at 125 BPM take 76.8 seconds.

| Bars | Section starts | Listen for |
| --- | --- | --- |
| 1–8 | 0:00 | A two-beat hint in bar 2. The lead has most of the next seven bars to itself. |
| 9–16 | 0:15.36 | The full line crosses into bar 10. A separately sung reply arrives in bar 11. |
| 17–24 | 0:30.72 | The line comes back in bar 19. Compare the short ad-lib in bar 22 with the earlier reply. |
| 25–28 | 0:46.08 | The drums drop out. The reply has a different weight over exposed piano. |
| 29–32 | 0:53.76 | The opening fragment returns in bar 30. Its tail recedes into the build. |
| 33–40 | 1:01.44 | Kick and bass return first. The singer waits four bars, then brings back the complete hook. |

During playback, turn on **Auto DJ → Journey**, choose **Hard Beach** in **Up next** and click **Mix next**. When the new track arrives, switch off Auto DJ, enter the same seed and select *Into the Night*. This set uses a more intimate delivery. Listen for the sung exchange at 15 and 19 seconds, then the long line over the breakdown at 46 seconds. Compare the spacing with the original 136 BPM take in the [source manifest](recordings.md). The words still sit on their original beats at 125 BPM.

Repeat with **Sparse**, **Chops**, and a three-second recording of your own. Match playback levels. After each take, stop for ten seconds. Write down what you remember and tap where you expect the next answer. Ask another listener to repeat the line without seeing the words. A result that only works with the captions visible needs another performance or a different mix.

## Where a finished single still needs a producer

Houser can generate and perform a short recurring hook. It does not write a full verse, direct a singer, compare multiple takes for emotional impact or know how a particular crowd reacted. Its stock phrases are deliberately small sketches. A memorable single still benefits from a distinctive subject, a voice with a point of view, an arrangement edited over the whole record and listening tests on different systems. For a release, a good next experiment is to keep the same seed and change only the singer’s timing on three takes.
