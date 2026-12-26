# 5. Vocals

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**The recorded singer is the most human thing in the mix and is treated the least: a dry mono clip at whatever level it was recorded, heard on about a quarter of the bars, and never at the moment that matters most, the drop.** Three things would change that: a proper vocal chain, placing the hook so it lands on the downbeat, and using the voice as an instrument through chops and stutters.

## Evidence in brief

| Finding | Number |
| --- | --- |
| Signal path | Mono clip → gain → sends to plate and delay. No compression, equalisation, de-essing or doubling ([vocals.js](../../src/vocals/vocals.js) lines 413–418) |
| Loudness spread between clips | 6 dB (−16.6 to −10.6 dBFS while singing) |
| Level range inside a clip | 20 dB median |
| Phrase-to-phrase spread in a mix | 2.3–9.6 dB |
| Voice stem energy above 6 kHz | 0.4–1.5% |
| Sibilance share (5–10 kHz) per clip | −34 to −8 dB: very uneven |
| Bars with singing | 21–29% |
| Distinct clips in 72 bars | 5 |
| First vocal after a drop | 4 bars later (median) |
| Drops with a vocal ending on the downbeat | 0% in nine of twelve presets |
| Pitch change in Auto | Within ±2 semitones, by resampling with overlap-add (formants move with pitch) |

## Proposals

### V1. A vocal chain

In order, on the voice channel before its sends:

| Stage | Setting | Why |
| --- | --- | --- |
| Clip levelling | Offline in [tools/sounds/recordings.py](../../tools/sounds/recordings.py): store a gain per clip that brings its active level to a common target | Removes the 6 dB clip-to-clip spread before any compressor works |
| High-pass | 100 Hz (85 Hz is already applied at preparation) | Standard |
| Compressor | 4:1, 3–6 dB of reduction, 5–10 ms attack, 60–100 ms release | Holds the 20 dB in-clip range so soft syllables stay audible over the drums |
| De-esser | Detect 5–8 kHz against the broadband level; reduce only that band, up to about 3–6 dB | Needed before any brightening; sibilance share varies by 26 dB between clips |
| Presence and air | +2 to +3 dB wide bell near 3 kHz; +3 to +5 dB shelf above 8–10 kHz | The stem has almost nothing above 6 kHz. No trustworthy published shelf values exist; tune by ear against references |
| Saturation | Light, parallel | Density and harmonics so the voice holds its place in a louder mix |

The compressor, de-esser and filters are a few dozen operations per sample on one mono channel. The published settings are generic vocal practice, not house-specific.

Acceptance: phrase-to-phrase spread in a mix under 3 dB; voice stem energy above 6 kHz at several percent without a rise in the 5–10 kHz share on the most sibilant clips.

### V2. A double for width

Add two quiet copies: −7 cents on the left delayed 15 ms and +7 cents on the right delayed 20 ms (the classic micro-pitch recipe; detune of 2–12 cents stays in tune). Keep the dry centre as it is, so mono playback and intelligibility are unchanged. Use more of it on tags and answers, less on the main call.

### V3. Land the hook on the drop

Today the drop's first two to four bars are kept clear of the voice, and no call is timed to finish on the downbeat. A standard move in vocal house is for the line's last word to hit beat 1 of the drop.

- Annotate each clip offline with the onset of its last stressed syllable (a `land` time in sixteenths, found by onset detection in `tools/sounds/recordings.py` and checked by hand for the 36 call clips).
- In the Build role of `vocal_role`, schedule the call so `start + land` equals the drop downbeat. Call clips run from 10 to 42 sixteenths end to end (median 18), so most would start in the last one or two bars of the build.
- Throw only that last word into the long reverb and quarter-note delay, and keep bars 1–2 of the drop otherwise free, as now.
- Fall back to the present plan when the set has no call short enough.

Acceptance: a vocal ends within a sixteenth of the downbeat on at least half of first drops in the Hook and Chops deliveries.

### V4. Chops: the voice as an instrument

Chops mode today adds one anticipation before the full line. The technique that defines MK-style dubs and much current tech house is different: slice the take into syllables, keep the ones that sound good regardless of the words, and replay them as a new rhythmic, pitched pattern.

1. Offline, split each clip at syllable onsets and store the slice table (start, length, pitch) beside the clip. Short slices of 80–250 ms work best.
2. At write time, pick two to four slices from the current set and sequence them on the track's own lead rhythm (`riffs` in `score.js`) or on a dedicated chop pattern, so the chop line and the lead trade bars.
3. Repitch slices to chord tones by resampling. Speed changes shorten or lengthen a slice, which is acceptable at these lengths.
4. Gate each slice to a sixteenth or an eighth and send the last one of each bar to the delay.

Use it in Dub and Response sections, in the second drop as the "new idea" ([A3](02_arrangement_and_drops.md)), and as the main vocal part in Tech House, Garage and Acid House.

### V5. The stutter build

Repeat the last syllable of the breakdown line through the build: once per beat, then per eighth, then per sixteenth over the final bars, with a rising high-pass and more reverb, ending on the silent beat. This reuses the slice table from V4. I found only generic descriptions of stutter lengths, so the exact scheme is a design choice.

### V6. Plan the voice before the band

The music study's main recommendation still stands: choose the take, its placement and the instrumental answer together before the bar plays, so the lead answers the singer. The lead and voice were written together in 86% of hook clips in that audit. This research adds a reason to do it at phrase level: the vocal plan must know where the drop is (V3) and which bars the chops own (V4).

### V7. More variety from the same bank

- Formant-preserving pitch change. Pitch-synchronous overlap-add keeps the vocal tract's shape while moving pitch, and its pitch marks can be computed offline so run-time cost stays close to today's. That would widen the usable range from ±2 to about ±4 or 5 semitones (the wider figure is from memory of the literature, not verified), so more of the 29 sets fit each key. Relaxing Beach currently chooses between 2 sets; Tech House between 14.
- Harmony from the same take: a quiet copy a third or fifth above on the last word of a call, snapped to the chord.
- Reverse a tag into the start of a line as a swell.

### V8. More source material

Everything above still draws on 131 clips by one singer. Variety over a long set is bounded by that. Worth collecting, with the same CC0 discipline as [docs/recordings.md](../../docs/recordings.md): a second voice (male or spoken), wordless ad-libs and breaths for chops, and a few crowd or room textures for breakdowns.

## Order and effort

| Step | Size | Notes |
| --- | --- | --- |
| V1 chain | Medium | Clip levelling is offline; the rest is one mono strip |
| V3 hook on the drop | Small to medium | Needs the `land` annotation; depends on the build in [A4](02_arrangement_and_drops.md) |
| V2 double | Small | Two extra readers of the same clip |
| V5 stutter | Small after V4's slice table | |
| V4 chops | Medium to large | Offline slicing, a new arranger role, score display and MIDI markers |
| V6 planning | Medium | Shared with the music study's first recommendation |
| V7 formant-preserving shift | Large | New time-domain player |

## Risks

- Regenerating `recordings.js` (28 MB) changes every vocal render and the standalone file.
- Brightening a vocal that was recorded dark raises noise and sibilance; the de-esser must come first.
- Chops can sound like a gimmick if they run all the time. Keep them to assigned sections and let Sparse delivery turn them off.
