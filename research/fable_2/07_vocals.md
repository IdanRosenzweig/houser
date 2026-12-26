# 07 · Vocals: from placed phrases to a produced vocal

[Index](README.md)

## Where Houser stands

- **The material is good:** 131 dry CC0 phrases from one singer, grouped into 29 families with call, answer, tag and bridge roles ([studio.js](../../src/vocals/studio.js)).
- **The placement logic is thoughtful:** two-bar windows, cooldowns, chord-fit checks on the landing note, ducking of the lead under the voice ([vocals.js](../../src/vocals/vocals.js), [engine.js](../../src/audio/engine.js)).
- **The production is missing.** A house vocal is rarely one dry take. It's compressed, de-essed, doubled, harmonized, thrown into delays, chopped into rhythmic hooks, filtered in the build and stuttered before the drop. Houser plays each phrase once, dry, with a plate and a delay on its tail.
- **Pitch data is coarse:** one hand-entered landing pitch class per clip ([tools/sounds/recordings.py](../../tools/sounds/recordings.py)). Nothing is known about individual syllables, which blocks chops, harmonies and vocal-led writing.

Measured context from [01_baseline.md](01_baseline.md): automatic vocal picks shift by at most ±2 semitones (formants move up to 12%), and a vocal starts in only 11–20% of bars.

## Formant shifting becomes urgent once there are harmonies

The current grain player resamples each grain by 2^(shift/12), so formants move with pitch: +12% at +2 semitones, +19% at +3, +41% at +6. For the lead that's acceptable, because automatic picks stay within ±2. **Harmonies need shifts of 3–9 semitones** (a third or sixth above, an octave below), where resampling sounds like chipmunk or giant. So the order is: annotate first, produce the voice you have, then add formant-preserving shifting together with harmonies.

## Proposals, in priority order

### V1. Annotate syllables offline (no runtime cost)

Extend `tools/sounds/recordings.py` to store, per clip:

- Word and phone boundaries from forced alignment, since the lyrics are already known. [Montreal Forced Aligner](https://isca-archive.org/interspeech_2017/mcauliffe17_interspeech.pdf) is MIT-licensed (high confidence).
- An F0 track from pYIN at a 10 ms hop ([Mauch & Dixon, ICASSP 2014](https://doi.org/10.1109/ICASSP.2014.6853678); `librosa.pyin`, ISC license; high).
- Glottal closure instants (pitch marks) from [Google REAPER](https://github.com/google/REAPER) (Apache-2.0; high), needed for V6.
- Per syllable: `[start, nucleusStart, nucleusEnd, end, midi (median over the vowel), stabilityCents, voicedFraction, onsetStrength]`.

The research agent estimated the pitch marks at about 60 KB delta-encoded, small next to the 27 MB of base64 audio in `recordings.js`. Validate by checking that the landing syllable matches the existing `pitch` field and hand-checking 10% of clips.

### V2. A vocal chain

Bake the corrective stages into the clips at build time, since the recordings are fixed and dry:

| Stage | Setting | Source |
|---|---|---|
| High-pass | 90 Hz (80–120) | iZotope and SOS guidance; medium |
| De-esser | Split band, 5–8 kHz, up to ~6 dB | [Apple Logic docs](https://support.apple.com/102006) for the female sibilance range; high. Depth: research agent's estimate |
| Leveller | 3:1, 2 ms attack, 300 ms release, ~4 dB GR | [SOS: setting a vocal compressor](https://www.soundonsound.com/sound-advice/q-how-should-set-my-compressor-recording-vocals); high |

Add these live, on the vocal bus in [engine.js](../../src/audio/engine.js):

- **Peak stage:** 8:1, 2 ms attack, 10–50 ms release, ≤ 3 dB ([SOS multi-stage compression](https://www.soundonsound.com/techniques/multi-stage-compression); high). It also smooths level jumps from the grain player.
- **Delay throws:** dotted-eighth and quarter options, return band-passed to about 400 Hz–3 kHz with 40–50% feedback (blogs and vendor; low). Houser already throws the line ending into the delay, so this mainly adds note values and a filter.
- **Spectral ducking:** a dynamic-EQ dip at 1–4 kHz on the instrument bus, keyed by the vocal, ≤ 2–3 dB. Then reduce today's broadband duck on the lead (−81%). A band-limited dip keeps the riff audible under the singer instead of making it vanish. The parallel [research/astra/vocals](../astra/vocals/README.md) study (another session) looks at which lead attacks to remove around vocal entries; the two approaches combine.

### V3. Doubles and stacks

- **Hook doubles:** two copies delayed 12 and 17 ms, detuned ±6 cents, panned about ±70%, around −9 dB. These follow SOS's ADT recipe of 10–20 ms and 4–8 cents ([SOS, Easy DT](https://www.soundonsound.com/techniques/easy-d-t); high); the levels are a starting point. This works with the existing player, since the shift is tiny.
- **Octave down,** dry and close to the lead, for drop hooks. **Octave up,** reverbed, for tags ([SOS, backing vocals](https://www.soundonsound.com/techniques/crafting-perfect-pop-backing-vocals); high). These need V6.
- **Diatonic harmony** a third or sixth from each syllable's pitch, choosing the chord tone in the current bar. This needs V1 and V6.

### V4. Edits that build tension

Each of these is a small scheduler and automation change:

- **Last bar before the drop:** repeat the first syllable on eighths, then sixteenths, then mute everything including reverb returns on the final beat, and bring the returns back with the drop ([MusicRadar build-up tricks](https://www.musicradar.com/how-to/6-essential-build-up-edit-and-fill-tricks); medium). MusicRadar warns stutters can sound dated, so use them sparingly and by style (Piano, Garage, Party yes; Deep, Afro rarely).
- **Through the build:** high-pass the vocal from about 150 Hz to 1.5 kHz while its reverb send rises (practice; weak evidence).
- **Reverse swell into an entry:** reverse the phrase, add a sixteenth-note delay (48% feedback, 62% wet), render, reverse again, and end it exactly on the vocal's entry ([Attack Magazine transition masterclass](https://www.attackmagazine.com/technique/tutorials/essential-transition-fx-technique-masterclass/4); high). Render once per set in a Worker.
- **Breakdown feature:** the longest phrase of the family, unshifted, over pad, with a larger plate. That's the "diva breakdown" in practice. No authoritative description of its structure exists, so treat it as convention ([Wikipedia, Diva house](https://en.wikipedia.org/wiki/Diva_house); low).

### V5. A chop engine

Vocal chops are the defining hook device of modern house and garage (Todd Edwards, MK, bassline house). Attack Magazine's method: slice down to syllables, map slices to keys and sequence them; pitch before slicing so timing is preserved ([Attack](https://www.attackmagazine.com/technique/tutorials/vocal-chopping-and-pitching/); medium). Sound On Sound adds that two or three key words work best and vocals need manual onset correction ([SOS](https://www.soundonsound.com/node/4909944); high).

With V1 annotations:

- **Vocabulary:** syllables whose voiced nucleus is at least 80 ms and stable within 30 cents.
- **Slicing:** start 5 ms before the consonant onset, 2 ms fade-in, 15 ms fade-out.
- **Pitch:** keep a chop that already lands on a chord tone. Otherwise retune it to the nearest one (±5 semitones; needs V6 above ±2).
- **Rhythm templates (16 steps):**
  - Offbeat eighths: `..x...x...x...x.`
  - 3-3-2: `x..x..x.x..x..x.`
  - Garage two-chop with an accent on beat 2: `....X.....x.....`
  - A call-and-response gap pattern.
- **Melody:** state a one-bar motif three times, vary bar 4, and land on the root or fifth. This reuses the motif form proposed for the lead in [05](05_harmony_bass_melody.md).
- **Colour (sparingly):** a reverse chop into the downbeat, the current resampling player as a "character" mode (+12 chipmunk on alternate hits), a ±1–2 semitone glide, a tape-stop at a section end.

### V6. Formant-preserving pitch shifting

| Option | License | Notes |
|---|---|---|
| **TD-PSOLA** in the worklet, using V1 pitch marks | Own code | Grains two periods long, re-spaced at period/ratio, no resampling, so formants stay put ([Charpentier & Moulines 1989](https://isca-archive.org/eurospeech_1989/charpentier89_eurospeech.pdf); high). Stable to about ±6 semitones (medium). The research agent estimates about 1% of a core per voice, with no added latency since the source is a buffer. Keep WSOLA for unvoiced segments. |
| [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) | MIT | Official WASM/AudioWorklet build with formant compensation. 100–120 ms blocks (hide with read-ahead). The author notes formant correction is less sharp than PSOLA for monophonic voice. Adds WASM to the standalone file; check determinism. |
| Rubber Band | GPL or commercial | Would put Houser under the GPL. Avoid. |
| SoundTouch | LGPL/MPL | Same WSOLA-plus-resampling family as today. No gain. |
| WORLD vocoder | Modified BSD | Best independent control of pitch and formants, but there's no maintained WASM build. Could be used offline only. |

Recommendation: PSOLA, built on V1. Keep the current player as the character mode. Evaluate with a MUSHRA-style blind test ([ITU-R BS.1534](https://www.itu.int/rec/R-REC-BS.1534)) at −6, −3, +3 and +6 semitones, plus F1/F2 drift on sustained vowels (target under 5%; resampling drifts 12–41%).

### V7. Let the vocal choose the key and chords

`studio_set` already prefers families near the preset's key. Go one step further when a vocal is the feature:

- Build a pitch-class profile from the V1 syllables, weighted by duration and metric position. Find the key with the Krumhansl–Schmuckler profile correlation (Krumhansl 1990; high).
- Choose chords by Viterbi over the style's chord vocabulary ([05](05_harmony_bass_melody.md)), with hard constraints:
  - Strong-beat and long syllables must be chord tones (root, 3rd, 5th, 7th or 9th).
  - No semitone clash between a held syllable and the bass or any chord note.

  This is a standard harmonization approach ([Yeh et al.](https://arxiv.org/pdf/2001.02360); high). It extends today's landing-note check (`d.includes(1)||d.includes(11)`) from one note to the whole phrase.
- Move the instrumental key so the vocal needs no shift.

### V8. Reposition the synth voice

Houser's formant singer (3 formants, deterministic partials, no glottal model, no jitter) will not rival the recordings, and improving it has diminishing returns. Better uses:

1. **Vocoder:** a 24–32-band channel vocoder with the recorded phrases as modulator and the track's chords as carrier. That gives chordal vocal harmonies with no pitch shifting at all, and a classic house texture. Add noise above 5 kHz for sibilance (Apple Logic docs; MusicRadar; medium). The research agent estimates about 30 Mflop/s.
2. **Talkbox:** drive the existing formant paths with a saw chord as carrier. Artificiality becomes the point.
3. **If it stays a singer:** swap in an LF glottal source. [Pink Trombone](https://dood.al/pinktrombone) is MIT-licensed (keep the attribution); the zakaton fork is GPL-3.0, so avoid it. Add aspiration gated by the glottal cycle and slight jitter (< 1%) and shimmer (< 3.8%), and delay vibrato onset by 150–300 ms. Healthy jitter and shimmer thresholds come from clinical voice measures (medium).

## Evaluation

- **Clash count:** held syllables against bass and chord notes, per bar. Target 0.
- **Chop timing:** error against annotated onsets. Target < 5 ms.
- **Formant drift:** F1/F2 on shifted vowels. Target < 5%.
- **Worklet time per 128-sample block** with doubles and harmonies active. The block budget is 2.67 ms.
- **Blind listening:** "which hook could you sing back?" and "which vocal sounds like a record?" ([08_evaluation.md](08_evaluation.md)).
