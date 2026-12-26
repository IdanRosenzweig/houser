# 7. Harmony, bass and melody

[Back to the summary](README.md) · [Measurements](01_measurements.md)

**The writing is correct but plain: every chord changes on the bar line, every stab is a four-note block on a one-bar rhythm, the bass plays the root two times in three, and the lead draws from six contours.** These are the habits that make a generated track sound generated after a few minutes. The fixes are table and rule changes in [score.js](../../src/music/score.js), cheap to try and easy to compare by ear.

Unlike the level and spectrum findings, most of this chapter rests on my reading of the genre and on the repo's own field guide, not on published measurements. Treat the proposals as experiments.

## Evidence

Source: `scripts/score.cjs`, 12 presets × seeds 0–23 × 72 bars.

| Habit | Number |
| --- | --- |
| Chord changes away from a bar line | 0 in 20,736 bars |
| Distinct one-bar chord rhythms inside an eight-bar phrase | 1 (seven presets) or 2 (five presets) |
| Notes per chord stab | 4, struck together, in 95% of stabs |
| Progressions available | 3 to 5 per harmony type; 3–5 distinct eight-bar chord sequences reached in 24 seeds |
| Chord vocabulary | Diatonic sevenths, with a ninth on some bars |
| Bass notes on the root | 63–83% (Acid House 38%); octave 10–20%; fifth 7–21%; anything else 0–4% (Acid House 14%) |
| Lead contours | 6 for all styles; 3–4 rhythms per melody type |
| Lead span | 12–14 semitones, 6–8 distinct pitches |
| Lead motion | 52–69% leaps of three semitones or more; 5–23% steps; the rest repeats |
| Lead register | Fixed around middle C in every section (`score.js` line 601) |
| Reuse | Drop and Lift repeat the Hook's notes exactly ([1.2](01_measurements.md#12-the-same-notes-return)) |

## Proposals

### H1. Push the chords

House piano and organ riffs rarely wait for the bar line: the next chord arrives an eighth or a sixteenth early and is held across it. The bass already does this (`score.js` line 554 plays the next root on the last two sixteenths of bars 4 and 8). Do the same for stabs:

- When a stab falls on step 14 or 15, voice it with the next bar's chord.
- Per pattern, mark which bars push (for example bars 2 and 4 of four).
- Keep the pad on the bar line so the push is heard against it.

This is one condition in the stab branch and probably the cheapest audible gain in this chapter.

### H2. Two-bar riffs with a top line

Replace the one-bar `chords` rhythm tables with two-bar patterns that have a shape:

- A call bar and an answer bar, as the bass tables already do.
- A moving top voice: keep the lower three notes and step the top note through chord tones or neighbours across the pattern, so the riff has a tune of its own.
- Split hands for piano: the low note or octave on the beat, the upper three on the offbeats.
- Not every stab at full size: alternate four-note hits with two-note hits and a single-note pickup.
- Spread the attack: the present 2–4 ms roll between fingers is constant; let accented hits be tighter and pickups looser, and scale velocity per finger.

### H3. A wider chord vocabulary

Add by harmony type, keeping the voice-leading search in `voiced`:

| Device | Example in A minor | Where |
| --- | --- | --- |
| Suspended and added-note chords | Asus2, Am(add9), Dm11 | Deep, Coast, Afro |
| Borrowed chords | F major to G major to A minor (♭VI–♭VII–i); a major IV in minor | Piano, Journey harmony |
| Secondary dominants | E7 into Am; A7 into Dm | Soul, Piano |
| Chord over a pedal bass | G/A, F/A | Pedal harmony (exists for the bass; extend to voicings) |
| Planed minor sevenths or ninths | Am9 to Gm9 | Parallel harmony (exists) |
| Slower harmonic rhythm | One chord for two or four bars, then a turn | Tech, Acid (Vamp exists) |

Also lengthen the progression pools. Three to five per type means a long set returns to the same eight bars quickly.

### H4. Leads that develop

- Write the hook as a two-bar motif and build the eight bars as statement, repeat, variation, close (A A B A′), instead of one contour indexed by rhythm position. The existing `memory` already recalls a motif every fourth groove; apply the idea inside the phrase.
- Offer a stepwise style alongside the arpeggio style. Two thirds of lead moves today are leaps, which suits a riff but is hard to sing back; vocal-style hooks move mostly by step with one or two leaps. (That generalisation about singable melody is from memory of the melody literature, not a source checked for this work.)
- Plan the register: an octave lower or filtered in the groove, home register in the hook, doubled an octave up at the drop ([A2](02_arrangement_and_drops.md)).
- Transform on return: the drop's lead can invert the contour, shift it two beats, or keep the rhythm and change the last two pitches. Store the motif's accents, intervals and landing note and vary one at a time, as the music study suggests.
- Answer the singer ([V6](05_vocals.md)).

### H5. Bass lines with more notes in them

- Approach notes: a scale step or a half step below the next root on the last sixteenth, in more places than bars 4 and 8.
- Riff basses for tech house: three or four pitch classes (root, ♭7, 5, ♭3) in a fixed two-bar hook, so the bass is the tune. Today "other" notes are 0–4% outside Acid House.
- A reduced form of every line for the pre-drop sections ([A1](02_arrangement_and_drops.md)).
- Lock to the kick's gaps: the patterns mostly avoid the beat already; check each new pattern against the kick grid and the sidechain recovery time.

### H6. Harmony that serves the drop

Hold a tension chord through the end of the build and resolve on the downbeat ([A4](02_arrangement_and_drops.md)); let the breakdown use the progression's alternate or a pedal ([A5](02_arrangement_and_drops.md)).

## Order and effort

| Step | Size |
| --- | --- |
| H1 pushed chords | Small |
| H2 two-bar riffs | Medium (new tables per profile) |
| H4 lead development | Medium |
| H5 bass | Small to medium |
| H3 vocabulary | Medium (voicing search must handle new shapes) |
| H6 | Small, with A4 and A5 |

## Risks

- The Remix controls rotate through the bass, chord and lead tables by index; new tables change what each step selects.
- MIDI export and the composition view read the same events, so they follow automatically, but pushed chords will show a chord name that differs from the bar's label for two sixteenths.
- More vocabulary means more ways to clash with the recorded vocal's pitch. Keep the clash check in the lead writer and extend it to the new chord types.
