# Houser

[Open the player](index.html) · [House music field guide](docs/README.md) · [Listening lab](docs/lab.md) · [Generator comparison](docs/comparison.md)

Houser generates a continuous local stereo set in the browser. Press Play to start Deep House. Choose **Styles** for Deep House, Piano House, Afro House, Garage, Acid House and Tech House. **Moods** holds the six Beach and Party presets. The stock sounds are synthesized locally. You can also load your own drum hits. No account, microphone, sample downloads or build step is required.

Keep the source files beside index.html. Open it directly or run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and visit [localhost](http://localhost:8000). For longer sessions prefer localhost or HTTPS. Keep the device awake. A suspended tab may interrupt playback.

For a portable copy, run `node tools/standalone.cjs`. The generated `dist/Houser.html` includes all eleven scripts and the stylesheet. Open that file in a browser without a server. The Markdown guide stays in the source project.

To reproduce the audio preview, select Piano House, enter seed **71** in Settings, then export **40 bars** at **48 kHz** with the preset mix. Listen for the breakdown at bar 25 and the full beat returning at bar 33.

## Play a set

| Control | What happens |
| --- | --- |
| Space | Starts a fresh set or fades it out when focus is outside a control. |
| Hold · H | Keep the groove, including small performance variations. A breakdown completes its return. |
| Next · N | Release Hold and change at the next eight-bar boundary. |
| Hard next · Shift N | Cut to a new groove with a short anti-click ramp. |
| Back · B | Recall one of the last 32 grooves and its settings as a new hook. The clock keeps running. |
| Fill · F | Add snare hits near the end of this bar. |
| Break or Drop · D | Cue a breakdown or bring the full beat back on the next bar. |
| Moon or sun | Choose light or dark. Houser follows the system until you choose a theme and remembers that choice when storage is available. |
| Landscape | The bass animates the sunrise reflections in light mode and the contour lines in dark mode. |
| Spectrum | View the frequencies and stereo peaks of the monitored output. |
| Composition | Follow the chord changes, drum events and pitched voices in the current eight-bar phrase. |

Choose another preset to cue it for the next bar. The Custom button recalls the last manual edit. Its pencil opens Settings for the current sound. Settings include tempo, key, mode, harmony, instrument choices, bass rhythm, melody, arrangement and seed. Local storage keeps settings when available. A blank seed gives a fresh set on each start. Repeat a specific opening with the same settings, seed and engine version. Live edits affect subsequent choices.

## Read the composition

Select **Composition** in the deck. Before playback, Preview shows the opening phrase and its seed. Press Play to hear that exact opening. The playhead follows the audio clock. The footer shows the current and upcoming section unless a cue or Hold takes priority.

- Each chord button represents one bar. Select a bar to pin the phrase while the music plays on. Click **Follow** to return to the live bar. The pitches beside the chord name are the upper voicing, with bass shown separately in its lane.
- Read the grid in sixteenths. Each beat is counted **1 e & a**. Drum height shows relative strike strength. Horizontal offsets include swing and human timing. Long blocks indicate sustained notes. Stacked lines show simultaneous voices.
- Select a track to inspect its hits or pitches below the grid. On a narrow screen scroll the note list sideways. A crossed-out track still has a written part, even when muted. Changes to the mix affect Spectrum. The score continues to show what the instruments are playing.
- The chart reflects the phrase as planned at the latest beat. A queued change appears when the player commits it. Delay, reverb tails, releases and filter sweeps belong to the audio output, outside this note view.

The [composition view](composition.js) replays a snapshot of the live score on the UI thread. It uses the original phrase, articulation state and edits at their musical positions, leaving the audio generator's random choices untouched.

## Mix and perform

Use M to mute and S to solo any combination of the eight parts. Short meter bars show part peaks over the previous beat. Effects already ringing can continue after mute. Click Drums to edit the four 16-step rows. Each click cycles from rest to light to normal to accented, then back to rest. Each step shows its strength by color and the height of the mark inside it. Only the rows you change lose their automatic embellishments. Arrangement breaks, builds, fills and transitions still apply. Reset returns the active panel to its preset.

**Drums → Samples** lets you replace the kick, clap, closed hat and open hat with a local hit. Select a short mono or stereo audio file that your browser can decode, up to four seconds and 8 MiB. WAV is recommended. The kick is centered. Stereo claps and hats keep their channel balance before panning and width. The engine trims leading silence, smooths cut edges and scales the peak to match the kit. The next trigger uses your sound. Samples apply across preset switches for this tab. Reloading clears them. Restore a single sound with its arrow or use Restore kit sounds for all four.

**Remix** auditions another bass line, chord rhythm or lead melody. Use the arrows to move in either direction and choose Original to undo a change. While playing, changes land on the next bar. An edit follows subsequent grooves as an offset from each fresh composition. Changing a lead instrument in Settings keeps the current notes. To hold the same groove while comparing, press H first.

Energy affects density, articulation and automatic phrasing. Swing moves alternate sixteenths. Tone shapes the instrumental attack and acid resonance. Pump changes how hard and how long pitched parts dip under the kick. Reverb and Delay control stereo space and dotted eighth repeats. Width sets the stereo spread. Set it to zero to check the mix in mono. Filter sweeps the whole mix from low-pass through bypass to high-pass. Double-click to return a slider to its default.

## Capture and export

- **Record** captures the live master before monitor volume and mute. Stop recording or stop playback, then download the 24-bit stereo WAV. The 256 MiB take limit is about 15 minutes 32 seconds at 48 kHz. Save a take before closing the tab or completing a new recording.
- **Export → Performance** renders a fresh take from bar one using the seed and settings. Choose 8, 16, 32, 40, 48 or 64 bars. A short fade protects the end of a WAV.
- **Export → Loop** repeats the first 1, 2, 4 or 8 bars of the current groove as a full hook. Open Export after the desired change has landed. When stopped or waiting for a change, the player uses the opening groove for the displayed settings. This omits transient cues like a fill or breakdown. WAV loops include delay and room tails at the start.
- **Export → Timed track** makes a WAV lasting 5–300 seconds, with a fade over the final two beats. Use this option for a fixed picture edit.
- **24-bit WAV** includes the actual voices, loaded hits, mixer and filter. Choose 44.1, 48 or 96 kHz. Rendering runs in a background worker. Closing the dialog cancels a render and releases the download link.
- **Multitrack MIDI** carries note events for a performance or loop, including timing and dynamics. In a full mix, format 1 contains tempo and meter plus Drums, Bass, Chords, Lead and Pad tracks. Instrument programs are approximations. MIDI omits imported audio, synth slides and mix effects.

Current mix respects mute and solo. For aligned parts choose each part in turn and download it before changing selections. Keep the same dialog open to retain the seed and the captured groove. Each part has its own effects and master dynamics, so their sum may differ from the full mix. Pump follows the kick pattern and fader even when the kick is muted or excluded. Set Pump or the kick fader to zero to remove that motion. Use Record for the exact performance, including live jumps and knob movements.

## Inside the engine

[Presets](presets.js) define the musical starting points. The [score](score.js) keeps two-bar bass responses, chooses inversions by voice movement, recalls hook contours, and schedules sections in eight-bar phrases. The [drum bank](drums.js) builds 21 original one-shots at the output rate. [Pitched voices](synth.js) layer separate body and attack spectra. [The engine](engine.js) runs the sample clock, eight-channel mixer, ducking, cross-feedback echo, reverb and stereo peak control. [The player](player.js) uses an AudioWorklet when available and a main-thread callback as a fallback. The fallback is more sensitive to busy pages.

Run `node --test tests/*.cjs` with Node 20 or newer to check the audio path, score snapshots and forecasts, part changes, sample import, WAV loops, timed renders, MIDI and both color palettes without a browser. Run `node tools/render.cjs "Deep House" 21 16 example.wav` to render an example locally. Use a new filename for each take. The [listening lab](docs/lab.md) provides comparisons for assessing the music beyond peak levels and timing.


### Check a mix

With FFmpeg available, run `node tools/measure.cjs` to measure three seeds for every preset, or `node tools/measure.cjs "Garage"` for one style. It prints integrated loudness in LUFS, true peak in dBTP, the change in RMS level when the stereo signal is averaged to mono, the largest number of concurrent voices and the count of unplayed notes. The source is the floating-point stereo master before monitor volume.

A 48 kHz check of the first 16 bars of all 12 presets with seeds 21, 71 and 8123 measured −13.0 to −10.7 LUFS. The highest measured true peak was −1.0 dBTP. The largest mono level change was 0.4 dB. Peak polyphony was 28 out of 64 voices, with zero dropped voices. These are observations for those 36 openings. Other seeds, transitions, live changes and devices can give different results.

For an audition, start with two contrasting 40-bar takes. Match their playback levels, listen without watching the controls, and note the bar where your attention slips. Then repeat in mono. A useful change makes the groove or the return more compelling even when the louder take has lost its level advantage.
