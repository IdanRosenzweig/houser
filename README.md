# Houser

[Open the player](src/index.html) · [House music field guide](docs/README.md) · [Listening lab](docs/lab.md) · [Generator comparison](docs/comparison.md)

Houser generates a continuous local stereo set in the browser. Press Play to start Deep House. Everything that makes the music is on one **control panel**, and a **mode** decides who operates it. In **Manual** you do: choose any of the 12 styles under **Styles**, from Deep House to Bass House. In **Auto** an algorithm does, mixing for a mood you pick, such as a beach, a club or a party, or an all-nighter through all 12 styles. Houser synthesizes its instruments locally and arranges built-in vocal recordings by ten singers. You can sing a line or load your own vocal and drum hits. No account, microphone or build step is required.

To start it, double-click the file for your system in the [deploy](deploy) folder or run `npm start`: see [Run and deploy](#run-and-deploy). Opening [src/index.html](src/index.html) directly works too. Keep the device awake. A suspended tab may interrupt playback.

For a portable copy, run `npm run build`. The generated `dist/houser.html` includes the audio bank, scripts and stylesheet. Open that file in a browser without a server. The page opens without fetching or preparing any sound. The first Play fetches and unpacks the instruments and the voices of the first song ([loading.js](src/audio/loading.js)), and a popup shows how far it has come. The other voices follow in the background while the music plays. A new song only gets a voice that has arrived: Auto and AI pick from those that are here, and a singer you choose by hand comes in once their voice is ready, with the music playing on until then. If the connection fails, Houser goes on with the voices it has and keeps trying for the rest. An export or a vocal preview fetches what it needs. Later ones start at once. The Markdown guide stays in the source project.

To hear one style on its own, choose **Piano House** in Styles, enter seed **71** in Settings and export **40 bars** at **48 kHz** with the preset mix. In **Edit vocals**, choose *Lose Your Mind* and use **Hook** phrasing. Listen to how the singer and the piano answer each other. Switch Vocals off to hear the same backing alone.

## Play a set

| Control | What happens |
| --- | --- |
| Space | Starts a fresh set or fades it out when focus is outside a control. |
| Hold · H | Keep the groove, including small performance variations. A breakdown completes its return. |
| Next · N | Release Hold and change at the next eight-bar boundary. |
| Hard next · Shift N | Cut to a new groove with a short anti-click ramp. |
| Back · B | Recall one of the last 32 grooves and its settings as a new hook. The clock keeps running. |
| Live cues · Fill · F | Add a short snare roll near the end of this bar. Available outside Break and Build. |
| Live cues · Break / Drop · D | Start a breakdown on the next bar, as long as Build-up says. Press again during Break or Build to bring back the beat early on the following bar. |
| Cue hook · V | Bring the full vocal line in on the next bar. |
| Moon or sun | Choose light or dark. Houser follows the system until you choose a theme and remembers that choice when storage is available. |
| Landscape | The bass animates the sunrise reflections in light mode and the contour lines in dark mode. |
| Spectrum | View the frequencies, level, loudness and stereo width of the monitored output. |
| Composition | Follow the chord changes, drum events and pitched voices in the current eight-bar phrase. |
| Minimal / Full, at the top right of the Spectrum and Composition boxes | Show the essentials or everything. Each box keeps its own choice, also after a reload. |

Choose another preset to cue it for the next bar. The Custom button recalls the last manual edit. Its pencil jumps to **Settings**, the last panel of the control panel, and so do the tempo and key on the deck. Settings holds tempo, key, scale, drum kit, the bass, chord and lead sounds, bass rhythm, harmony, melody, arrangement and seed. A change takes effect as you make it, on the next bar while playing, and **Reset** puts the style's own values back. Local storage keeps settings when available. A blank seed gives a fresh set on each start, and choosing another style clears a seed you entered. Repeat a specific opening with the same settings, seed and engine version. Live edits affect subsequent choices.

## The control panel and the modes

The **control panel** is everything that makes the music: the vocals, the 12 styles, the mixer, the drum grid, Remix, the sound sliders, the live cues, and the tempo, key, instruments and seed in Settings. Any music Houser can play is some setting of the panel.

Each style has its own mixer and sound settings, from published guides to the genre ([sources](docs/styles.md#what-each-style-in-houser-is-made-of)). A part shown as **Off** is one the style does without. Its fader brings it in.

A **mode** decides who operates the panel. It makes no music itself.

| Mode | Who operates the panel |
| --- | --- |
| **Manual** | You. |
| **Auto** | An algorithm that changes track for you. It plays for one of nine moods, from Beach to Party. |
| **AI** | A model you connect, Claude or any other, local or remote. It chooses each track and how it is set up, and follows a brief you write. See [AI DJ](#ai-dj). |

Whatever a mode does, you can do in Manual, because a mode can only send the panel the commands the page sends for you:

- Every style Auto visits is in **Styles**, and each mood's version of a style differs only in panel settings (tempo, kit, phrasing, the sound sliders, fader levels).
- **Cut / Mix** beside Styles chooses how a style you pick arrives. **Cut** starts it on the next bar. **Mix** starts it from its first bar under the one playing, which is the change Auto makes.
- **Length**, under Custom, is how long you plan to stay on a track: **Open**, or one of Auto's six paces from **~30 sec** to **~180 sec**. Left open, a track takes its time and its first drop comes at bar 17 to 41, depending on the style and the seed. Told it will run about a minute, it has its drop by bar 25 and ends on it. A second, bigger drop needs about 150 seconds or more. Half a minute is a groove and its hook, with no room for a drop. It counts from a track's first bar, on Play or when a style is mixed in, and exports follow it. While Auto runs, the control shows Auto's pace, which is the same setting.
- While Auto or the AI runs, the panel shows who is at the controls and its faders, sliders and style follow each change. Touch any control and you are back in Manual.

In the code the panel is the [score](src/music/score.js) and the [engine](src/audio/engine.js) around it, reached through one `control()` function. The modes are in [modes.js](src/modes/modes.js). Auto runs beside the engine, so it changes track on the bar line, keeps going while the page sleeps and works the same in an exported file. The AI mode sits in the same seat: the page asks the model ([ai.js](src/modes/ai.js)) and sends its tracks to the mode, which plays them the way Auto plays its own. The engine contains no set planning: `create_engine` is the panel alone and `create_houser` seats the modes at it. The page is organised the same way. [panel.js](src/ui/panel.js) is the panel's controls and the parameters they set, [mode_view.js](src/ui/mode_view.js) is the Mode selector and Auto's queue, and [player.js](src/ui/player.js) is the deck, the audio session, recording and export. The mode on the page can read the panel's parameters and move the panel to new ones, and is told when a person touches a control; it has no other way in. A test replays every command Auto sent to a panel with no mode at it and gets the same music note for note.

## Drops and Auto DJ

Every preset builds to a drop. Listen for the kick and bass to pull out, the rhythm to tighten, then one beat of silence before both land together. The singer may carry a line across that beat. In All-Nighter, Deep House lands its first drop at bar 25, about 47 seconds in. The other original presets land at bar 33. Use **Live cues** above Record to add a fill or cue a breakdown yourself. Leave **Auto DJ** off to keep exploring new grooves in the same style.

Each groove also has a **signature riff**, written for its drop. You hear one quiet bar of it before the breakdown. It returns softly under the breakdown, opens up through the build and lands with the kick, doubled by a second sound. In a style whose lead is turned down it plays on the chords, and in Acid House in the bass line. A track's sections come in one of five orders, picked by the seed.

The **Drops** box in the control panel sets how drops are played. Every setting works while the music plays, is saved with the sound and follows into exports.

| Control | What it does |
| --- | --- |
| Style | Auto, or one of nine kinds: Classic, Slam, Anthem, Bassline, Rolling, Stutter, Half-time, Drums, Fake-out. Auto rotates through three kinds that suit the style |
| Strength | How far the music before a drop is held back, how deep the silence is, and how big the landing is. 0–100% |
| How often | No drops, Rare (every second pass), Normal, Often (a new build-up every eight bars or so after a drop) or Constant (drop, build-up, drop) |
| Drop length | 4, 8, 16 or 32 bars. Auto is 16, or 8 in calm styles. A track with a short Length keeps only what fits |
| Build-up | 8, 16 or 24 bars of breakdown and build. Auto follows the style |
| Build up / Drop now | Start an eight-bar build-up, or drop, on the next bar |

The line beside the heading counts down to the next drop and names its kind. A limited mix has no room above the hook, so strength works by holding back what comes before. Over 24 tracks (12 styles, seeds 21 and 71) the first bar of a drop measured 0.1 LU above the hook before this control existed, and 2.2 LU now at the default. In the five styles checked, a whole track at 100% measured 0.3 to 1.2 LU quieter than at 0%.

The **Mode** selector directly below the player has three modes: **Manual**, **Auto** and **AI**. Choose **Auto** to turn on Auto DJ, or **AI** to hand the panel to a model you connect ([AI DJ](#ai-dj)).

With Auto on, choose one of nine moods and a pace of **~30**, **~60**, **~90**, **~120**, **~150** or **~180 sec** per track. Houser remembers both when storage is available. The clock counts musical bars, so each time is rounded to the nearest eight-bar phrase. From ~60 sec up, each track gets room for a drop before the next style arrives. At ~30 sec a track is sixteen bars: it arrives, plays its hook and hands over.

| Mood | BPM | What to listen for |
| --- | --- | --- |
| All-Nighter (default) | 120–129 | All 12 styles, each at its own tempo and with its own sound |
| Beach | 112–118 | Soft drums, longer gaps between sung lines and a wide stereo field |
| After Hours | 118–123 | Soft drums, sub bass and a dark tone, long echoes and only an occasional vocal line |
| Rooftop | 119–125 | Warm keys, syncopated bass and sung calls and replies |
| Carnival | 120–126 | Percussion up front, tresillo bass, wooden and flute leads, a sung hook with a few cuts |
| Block Party | 123–128 | The Jack kit with plenty of swing, organ bass and piano stabs, bright and dry |
| Festival | 124–129 | One big sung hook a track, a tight swung beat, stabs and an organ riff in reply |
| Club | 124–130 | Rolling bass, dub echoes and short sung lines |
| Party | 128–134 | Hard kicks, stronger pumping, rising energy and big drops |

**Styles and moods answer different questions.** A style is a kind of house music, such as Garage or Latin House. A mood is the place or event the set is played for, such as a beach or a festival. The same style can turn up in several moods, dressed for each.

A mood is three things: which styles are played there (five or six of the 12, or all of them in All-Nighter), a tempo range narrow enough to mix inside, and a shared sound laid over each style (the kit, the form, how often the singer comes in, and a few sliders). All of it is panel settings, so any mood's version of a style can be dialled in by hand. The moods are defined in [dj.js](src/modes/dj.js), and the page shows the description of the one you chose beside the Mode selector.

Changing the mood starts a new queue. If the current style fits, the DJ plays its version for that mood. Otherwise it chooses a compatible opening track. Live changes take effect on the next bar. To hear the same style two ways, start on Piano House and switch between Party and Beach. Listen to the bass rhythm, the drum attack and how often the singer enters. Timed WAV exports follow the selected mood and queue.

**Manual** is selected when Auto DJ is off. The queue and its controls stay hidden until you choose **Auto**. Choosing it again starts a fresh countdown.

Turning on Auto DJ from **Custom** restores the mode’s version of the original style when available. During playback the sound changes on the next bar. Each style uses its own fader levels, drum pattern and sound settings. Auto DJ clears channel mutes, solos and the master filter. It keeps the monitor volume and seed, enables the recorded singer and automatically selects a vocal set. Choose **Custom** to recall the instrumental edits.

Editing the mix, sound, drums, samples, remix, vocals or settings switches playback to Manual. So do choosing a preset, changing grooves and cueing a fill, breakdown, drop or vocal. These actions cancel a pending style change even during a transition. Monitor volume and mute, display controls, recording and queue edits leave Auto DJ running.

- The queue shows the next three styles and the time to the next downbeat of a new track. Choose **Up next** to replace the first suggestion with another track from this mode. **Shuffle** starts a new tour. Left alone, the DJ visits each track in the mode once before beginning another tour.
- **Mix next** starts a four-bar transition on the next bar. The tempo glides towards the incoming track as its percussion takes over. **Hold** pauses the countdown. **Next** and **Hard next** change the groove within the current style.
- Each track gets a fresh seed, instruments and writing. The singer changes hooks between tracks. The incoming preset sets the vocal phrasing.

To hear the [three-drop demo](docs/arrangement.md#follow-three-drops-in-houser), start with Auto DJ off, choose **Deep House** and set seed **25**. Turn on Auto DJ in **All-Nighter** at **~60 sec**. The queue should begin with Piano House and Acid House. Use **Export → Timed track** at **185.60 seconds** and **48 kHz** with the preset mix.

## AI DJ

Choose **AI** in the Mode selector and a model you connect operates the control panel. It decides which track comes next and how it is set up, and Houser mixes into it. Whatever it sets you can set by hand, and touching any control puts you back in Manual.

**Connect a model.** The first time, Houser asks where the model is:

| Where | What you enter |
| --- | --- |
| **Claude** | An Anthropic API key. The model is `claude-opus-5-6` unless you type another. Usage is billed to your Anthropic account. |
| **Ollama**, on this computer | The name of a model you have pulled. The address is `http://localhost:11434/v1`. |
| **LM Studio**, on this computer | The name of the loaded model. The address is `http://localhost:1234/v1`, and its server must accept requests from web pages (CORS). |
| **Other** | The address, up to `/v1`, of any server that speaks the OpenAI chat completions format, with a key if it needs one. |

**Test** asks the model for one word and shows its answer or the error. The page calls the model directly; there is no Houser server in between. The key is kept for the tab only, unless you tick **Remember the key on this device**. Use a key you can revoke, since a key kept in a browser is only as safe as the browser profile it is in.

**Tell it what to play.** Write a brief and press **Send** (or Enter), for example *a hard party for twenty minutes, then slow down to the beach, without many drops*. You can send another at any time. The model sees your brief, its own notes, the tracks played so far and what is lined up, and nothing else. With no brief it shapes a set of its own.

**What it can set, per track:** the style, how long it plays (30 to 180 seconds), tempo, key and scale, the drum kit, the bass, chord and lead sounds and their patterns, the arrangement, the sound sliders, how often drops come and what kind, the mixer faders, and the vocals: on or off, which hook, the phrasing and where the singer rests. Anything it leaves out is the style's own.

**What you see.** The **Set list** shows the track that is playing with its countdown and the ones lined up, each with the model's reason. **Mix next** brings the next one in over four bars. The **Log** keeps your briefs, what the model said and any problem.

**How it runs.** The model is asked for two to four tracks at a time, when the list has one track left, when you send a brief and when you press Play with nothing lined up. A track it chose plays for its length and the next is mixed in on the bar line. If the model is slow or cannot be reached, the playing track runs on and the next comes in four bars after the answer arrives. After three failures in a row Houser stops asking until you press **Try again** or send a brief. Stopped, the deck shows the first track of the list, and Play opens with it.

A model that answers with something other than the JSON Houser asks for is asked once more with what was wrong. Small local models do this more often than large ones. Export renders the track that is playing, not the AI's set.

## Write a vocal hook

The **Vocals** panel sits between Auto DJ and the presets. Using any vocal control, including opening the editor or cueing a line, switches playback to **Manual**. Vocal edits leave the current style selected. In Manual, your vocal choice follows you between presets and stays separate from the **Custom** mix. Shuffle chooses a new vocal set or a new synth line. Click the line or **Edit vocals** to change it. The [vocal field guide](docs/vocals.md) studies Prospa, Stardust, Crystal Waters and MK, then maps a complete example to the player.

- **Recorded singer** is the default. Auto chooses from 78 sets with 291 recordings by ten singers: Mandy Jones (46 sets), Tom McKenzie (8), Corey Andrew and Rafa (4 each), Mike Vasas, Fredy V, The DoneFors and Janine Stoll (3 each) and ESARA and GLM Nation (2 each). They take turns, and [each style has its own cast](docs/vocals.md#who-sings-what). No line lasts more than two bars, and long slow ones are left out. Each set pairs a hook with related replies, shorter pickups and variations. Select a set by name to keep it. The song moves to the singer's key, so the recording plays at its own pitch. The [source manifest](docs/recordings.md) lists every file, its licence and the preparation steps. The recordings of Mandy Jones and ESARA are under CC0 and need no credit. **The others are under CC BY 3.0 or 4.0: a track you publish with them has to credit the singer.** Export shows the line to copy, and Edit vocals names the terms.
- **Which hook you get** depends on the seed, which picks one of the 19 to 41 sets that suit the style. A voice at home in the style is picked more often. Unless you lock the seed in Settings, each Play and each change of style draws a new one, and Houser avoids the last 40 hooks played on this device for as long as the style has others left. Auto DJ does the same for its tracks. See [how a hook is chosen](docs/vocals.md#how-a-hook-is-chosen).
- **Synth voice** sings one to five words from the built-in 166-word English vocabulary. Type a line, select a suggestion or expand the word list. Clear, Air and Low change vocal tone and register. This is an electronic singing synth. Use a recording for human inflection, longer words or another language.
- **My recording** accepts a local file of up to 16 MiB and 10 seconds with up to three seconds of usable audio after trimming. Use a mono or stereo WAV or another format your browser decodes. **Record voice** asks for microphone permission only when pressed. Wear headphones and stop after the line. Capture stops automatically at three seconds. If the browser blocks microphone access, use localhost, HTTPS or an audio file.
- **Pitch** moves a personal recording up or down by up to six semitones and changes its speed. Keep the line within two bars at the current tempo. A one-bar loop fades the recording at its boundary if needed. The most recently applied take is held in this tab. Applying a replacement updates the source for future triggers. Reloading clears the take and leaves saved recording presets instrumental.
- One hook carries each track. **Hook** repeats it with replies and four-line verses drawn from everything the same singer recorded in that key, and hands some passages back to the band. **Sparse** keeps a line here and there. **Chops** leaves more room for the band and answers the hook now and then with two or three of its own syllables, tuned to the chords. Cut syllables are a rare accent in every phrasing: three in a bar at most, never closer than three sixteenths. How the voice enters a drop depends on the kind of drop: [docs/vocals.md](docs/vocals.md#how-houser-arranges-a-singer) lists the scripts. Preview auditions the vocal at a fixed channel level through your monitor volume, outside the live recording. **Use hook** applies the draft and cues it during playback. Use **V** to repeat it on demand.
- **The second row of the Vocals panel arranges the recorded singer.** Left alone, every control is the arranger's own choice. **Singer** keeps to one singer. **Sings in** switches the voice off for the grooves, hooks, breakdowns, build-ups or drops. **Lines** chooses between the hook with its replies and verses, and the hook alone. **Layers** switches off the doubled hook, the harmonies at the peaks, the second hook a long track brings in, or the **Journey** that delivers each return of the hook in its own way. **Cut syllables** sets the level of the cut-up syllables from 0 to 150%, where 0 leaves them out. **Echo** sets how much of the voice goes to the echo, from 0 to 200%. A change lands on the next bar and follows you to other styles. Auto DJ arranges its own tracks and does not use these. See [the singer's controls](docs/vocals.md#the-singers-controls).
- **Voice** has its own mixer strip, mute, solo and stem. Purple marks under chord buttons identify bars with vocal activity. The Voice lane shows recorded lines, synth words and pitches, or Take, Held and Chop for a personal recording. Held is a continuation of a previous trigger.

To hear a whole arrangement, choose **Piano House**, set seed **21** in Settings and export **64 bars**. The keys and the singer open it, the full beat arrives at bar 9, the breakdown starts at bar 17 and the drop lands at bar 25. Every style is built in [its own way](docs/arrangement.md#how-each-style-is-built).

## Run and deploy

| Where | How |
| --- | --- |
| **Mac** | Double-click [start_mac.command](deploy/start_mac.command) |
| **Windows** | Double-click [start_windows.cmd](deploy/start_windows.cmd) |
| **Linux** | Run `sh deploy/start_linux.sh` |
| **Online** | Run `npm run build` and upload `dist/site` |

Everything for this is in the [deploy](deploy) folder. [Its guide](deploy/README.md) covers each system, sharing on a network, Cloudflare Pages, Render and containers.

## Jam

A jam is one set played by up to eight Housers together. Everyone hears the same music at the same time, and anyone can operate it. The box is beside the player, or under it on screens up to 1080 px wide.

### Start or join

**By message.** This works from any copy of Houser and needs no server.

1. The host presses **Start a jam**, copies the invite and sends it to one person.
2. That person presses **Join a jam**, pastes the invite and sends back the reply Houser makes.
3. The host pastes the reply and presses **Let them in**. Each person needs an invite of their own.

**By room code.** Run this and have everyone open the address it prints:

```bash
npm run share
```

The host then gets a six-letter code and the others type it. The server hands out the page and passes invites between browsers, and it listens on every network interface of the machine. Give it a port and an address to change that, as in `node deploy/server.cjs 8080 127.0.0.1`. It needs no packages. To use it over the internet, [deploy the server](deploy/README.md#online-with-room-codes).

### Playing together

- The host's Play starts the set for everyone and the host's Stop ends it. A guest's Stop is theirs alone, and their Play brings them back to the set where it is by then.
- The host picks what each person operates: everything, drums and mixer, vocals and drops, styles, sound and cues, or nothing. A change outside a person's part goes back to what it was.
- Commands are applied a moment after the click, so that they land on the same step everywhere. A slow connection makes that moment longer for everyone.
- New songs use the voices the host has downloaded, so that everyone hears the same singer. A guest whose copy of a voice is still on its way hears that song without it until it arrives.
- Auto and AI work in a jam. A connected AI runs on the page of the person who connected it, and its key stays there. When that person leaves, the AI goes too.
- Volume, mute, recording, imported drum samples and your own voice takes stay on your machine. If you use a sample or a take in a jam, the others do not hear it.
- When the host leaves or the connection drops, the music plays on for each guest alone.

### What is sent

Panel commands, names and timing go directly between the browsers, encrypted by WebRTC. No sound is sent. An invite and its reply contain network addresses, so send them only to people you are playing with. To find its own address, the browser asks a public STUN server run by Google. There is no relay, so two people behind strict networks may not be able to connect.

### How it stays together

A track follows entirely from its config, its seed and the commands given to it, so two engines that get the same commands on the same steps play the same notes. The host's engine stamps every command with the step it will land on and keeps the log. Someone who joins late gets the log, and their engine plays through it silently until it is level. Guests measure the host's clock and nudge their own tempo by at most 0.4% to make up for sound cards that run at different speeds. Each beat carries a fingerprint of the music, and a guest whose fingerprint differs starts again from the log.

Everyone needs the same version of Houser, and the host turns away a page that composes differently. [jam.js](src/modes/jam.js) holds the rules and never touches the page or the network. [jam_view.js](src/ui/jam_view.js) is the box, the dialog and the connections. Whatever arrives is rebuilt from the values Houser knows before it reaches the engine.

## Read the spectrum

Select **Spectrum** in the deck. It measures what you hear, after the volume slider, so a muted deck reads empty.

- **Full** splits the output into Sub, Bass, Low mids, Mids, Highs and Air, each with its level. A bar is the level now, the mark above it a recent peak and the line the average of the last seconds. 0 dB is a tone at full scale. Point at the chart to read a frequency, its nearest note and its level. The strip below holds the last five seconds, newest on top (hidden when the system asks for reduced motion).
- Beside it, the solid part of the left and right bars is the average and the pale part the peak. Peak, Loudness (LUFS, ITU-R BS.1770 weighting without its gate) and Punch (peak above average) cover the last three seconds. Stereo names how different the two sides are, from Mono to Very wide, or Out of phase. Strongest is the loudest frequency now and its nearest note.
- **Minimal** keeps the bars and the left and right levels.

[spectrum.js](src/ui/spectrum.js) measures and draws it from the analysers in [display.js](src/ui/display.js). The audio itself is untouched.

## Read the composition

Select **Composition** in the deck. Before playback, Preview shows the opening phrase and its seed. Press Play to hear that exact opening. The playhead follows the audio clock. The footer shows the current and upcoming section unless a cue or Hold takes priority.

- **Full** shows all nine parts, as described here. **Minimal** keeps the chords and the current bar in five rows: drums, bass, chords with the pad behind them, lead and voice.
- Each chord button represents one bar. Select a bar to pin the phrase while the music plays on. Click **Follow** to return to the live bar. The pitches beside the chord name are the upper voicing, with bass shown separately in its lane.
- Read the grid in sixteenths. Each beat is counted **1 e & a**. Drum height shows relative strike strength. Horizontal offsets include swing and human timing. Long blocks indicate sustained notes. Stacked lines show simultaneous voices.
- Select a track to inspect its hits or pitches below the grid. On a narrow screen scroll the note list sideways. A crossed-out track still has a written part, even when muted. Changes to the mix affect Spectrum. The score continues to show what the instruments are playing.
- The chart reflects the phrase as planned at the latest beat. A queued change appears when the player commits it. Delay, reverb tails, releases and filter sweeps belong to the audio output, outside this note view.

The [composition view](src/ui/composition.js) replays a snapshot of the live score on the UI thread. It uses the original phrase, articulation state and edits at their musical positions, leaving the audio generator's random choices untouched.

## Mix and perform

Use M to mute and S to solo any combination of the nine parts. Short meter bars show part peaks over the previous beat. Effects already ringing can continue after mute. Drums shows the first bar of the track's own beat as four 16-step rows. Each click cycles from rest to light to normal to accented, then back to rest. Each step shows its strength by color and the height of the mark inside it. A row you change plays in both bars and loses its automatic embellishments. The others stay the track's own. Arrangement breaks, builds, fills and transitions still apply. Reset returns the active panel to its preset.

**Drums → Samples** lets you replace the kick, clap, closed hat and open hat with a local hit. Select a short mono or stereo audio file that your browser can decode, up to four seconds and 8 MiB. WAV is recommended. The kick is centered. Stereo claps and hats keep their channel balance before panning and width. The engine trims leading silence, smooths cut edges and scales the peak to match the kit. The next trigger uses your sound. Samples apply across preset switches for this tab. Reloading clears them. Restore a single sound with its arrow or use Restore kit sounds for all four.

**Remix** auditions another bass line, chord rhythm or lead melody. Use the arrows to move in either direction and choose Original to undo a change. While playing, changes land on the next bar. An edit follows subsequent grooves as an offset from each fresh composition. Changing a lead instrument in Settings keeps the current notes. To hold the same groove while comparing, press H first.

Energy affects density, articulation and automatic phrasing. Swing moves alternate sixteenths. Tone shapes the instrumental attack and acid resonance. Pump changes how hard and how long pitched parts dip under the kick. Reverb and Delay control stereo space and dotted eighth repeats. Width sets the stereo spread. Set it to zero to check the mix in mono. Filter sweeps the whole mix from low-pass through bypass to high-pass. Double-click to return a slider to its default.

## Capture and export

- **Record** captures the live master before monitor volume and mute. Stop recording or stop playback, and the 24-bit stereo WAV joins the list under the button. Every recording stays there, newest first, until you close or refresh the page, so download the ones you want to keep. One recording can hold 256 MiB, about 15 minutes 32 seconds at 48 kHz.
- **Export → Performance** renders a fresh take from bar one using the seed and settings. Choose 8, 16, 32, 40, 48 or 64 bars. A short fade protects the end of a WAV.
- **Export → Loop** repeats the first 1, 2, 4 or 8 bars of the current groove as a full hook. Open Export after the desired change has landed. When stopped or waiting for a change, the player uses the opening groove for the displayed settings. This omits transient cues like a fill or breakdown. WAV loops include delay and room tails at the start.
- **Export → Timed track** makes a WAV lasting 5–300 seconds, with a fade over the final two beats. With Auto DJ on it starts a fresh set using the displayed queue. Performance, Loop and MIDI stay in the current style. Record captures the live transitions and manual cues.
- **24-bit WAV** includes the actual voices, loaded hits, mixer and filter. Choose 44.1, 48 or 96 kHz. Rendering runs in a background worker. Closing the dialog cancels a render and releases the download link.
- **Multitrack MIDI** carries note events for a performance or loop, including timing and dynamics. In a full mix, format 1 contains tempo and meter plus Drums, Bass, Chords, Lead, Pad and Voice tracks. Sung notes include timed lyrics. Recorded words and cuts have cue markers. Instrument programs are approximations. MIDI omits imported audio, synth slides and mix effects.

Current mix respects mute and solo. For aligned parts choose each part in turn and download it before changing selections. Keep the same dialog open to retain the seed and the captured groove. Each part has its own effects and master dynamics, so their sum may differ from the full mix. Pump follows the kick pattern and fader even when the kick is muted or excluded. Set Pump or the kick fader to zero to remove that motion. Use Record for the exact performance, including live jumps and knob movements.

## Where things are

| Folder | What it holds |
| --- | --- |
| [src](src) | The app: [index.html](src/index.html) and the scripts it loads |
| `src/music` | Styles, the writer, the score and your taste |
| `src/vocals` | Hooks, singers and your own takes |
| `src/audio` | The engine, synth, drums and samples |
| `src/modes` | Manual, Auto, AI and Jam |
| `src/ui` | The page: panels, displays and its style sheet |
| `src/export` | WAV loops and MIDI |
| `src/sounds` | What the recordings hold and when: words, timing, pitch and credits, written by `tools/sounds` |
| `src/clips` | The recordings themselves, a file for each group of clips. The page fetches them when it needs them |
| [config](config) | Where the folders are, and the values the server and the builds use |
| [deploy](deploy) | Starting Houser and putting it online |
| [tools](tools) | Measuring the music, rebuilding the recordings and older studies |
| [tests](tests) | One folder for each part of `src`, and one for `deploy` |
| [docs](docs) | The house music guide and the sources of every recording |
| [research](research) | Notes and scripts behind the music |

Names are in snake_case. Scripts find files through [config/paths.cjs](config/paths.cjs) and the `imports` in [package.json](package.json), so a file can move without breaking the ones that use it.

## Inside the engine

[Presets](src/music/presets.js) define the musical starting points. The [writer](src/music/writer.js) gives every track a two-bar beat of its own and writes its chords, bass, stabs and riff together (see below). The [score](src/music/score.js) chooses inversions by voice movement and schedules sections in eight-bar phrases. The [Auto mode](src/modes/modes.js) counts each track down and mixes into the next, and its [queue planner](src/modes/dj.js) weighs tempo, energy, key and recent styles when choosing it. The [drum bank](src/audio/drums.js) builds 23 original one-shots at the output rate. [Pitched voices](src/audio/synth.js) layer separate body and attack spectra. [The vocal arranger](src/vocals/vocals.js) chooses entries, rests and replies. [Recorded singing](src/vocals/studio.js) follows the key and tempo independently using waveform matching and overlap-add. [The engine](src/audio/engine.js) runs the sample clock, nine-channel mixer, ducking, cross-feedback echo, reverb and stereo peak control. [The player](src/ui/player.js) uses an AudioWorklet when available and a main-thread callback as a fallback. The fallback is more sensitive to busy pages.

### How a track is written

A style no longer has one beat and a short list of parts. From the seed, [writer.js](src/music/writer.js) makes:

- **A beat.** Kick, clap, hats and percussion over two bars, drawn from what suits the style: a light extra kick or ghost clap in the second bar, open hats on the off-beats, percussion that falls in the holes the hats leave. Every style keeps four kicks to the bar except Garage, which can skip some.
- **Chords for the singer.** The style's progressions are tried from each of their chords and with one chord traded for another, and scored against the notes the recorded singer holds in each bar.
- **A riff.** Some riffs are cells said twice with another ending. Others quote the end of the sung hook, its notes and its rhythm, where the singer stops.
- **A riff for the drop.** Four bars, the first said again as the third, chosen from 48 for a clear rhythm, two to four pitches, notes that fit the chords and a difference from the groove's own riff. The bass-led drops play its rhythm. Where a note would rub against the singer, the riff takes a chord note beside it.
- **A choice.** Sixteen whole versions of chords, bass, stabs and riff are written and scored together: room for the singer and between the parts, a tune that moves by step with a leap or two, long notes that rest on the chord. The best one plays.

**Like** and **Dislike** on the deck (`L` and `Shift L`) steer that choice. [taste.js](src/music/taste.js) keeps how each groove you judged differs from what its style usually writes, in 15 traits such as busy hats, a sparse bass or a riff that moves by step, and works out which of them your votes share. The next groove and every new track are then scored with those leans too, and the drum beat follows with the next track. The voice, mix and style are not judged. Leans are part of a track's config, so a vote leaves the playing groove alone, and an export opens as the track did. Votes stay on the device, up to 200, and **Edit votes** in Settings lists them: remove one, erase those of a style, or erase them all, with an Undo until the list is closed.

The same seed, settings and taste always give the same track. The rest of the scoring is a set of rules of thumb. The Remix arrows still bring in the style's stock lines, and Original returns to what was written.

Run `npm test` with Node 22 or newer to check the audio path, score snapshots and forecasts, part changes, sample import, WAV loops, timed renders, MIDI and both color palettes without a browser. Run `node tools/measure/render.cjs "Deep House" 21 16 example.wav` to render an example locally. Use a new filename for each take. The [listening lab](docs/lab.md) provides comparisons for assessing the music beyond peak levels and timing.


### Check a mix

With FFmpeg available, run `node tools/measure/measure.cjs` to measure three seeds for every preset, or `node tools/measure/measure.cjs "Garage"` for one style. It prints integrated loudness in LUFS, true peak in dBTP, the change in RMS level when the stereo signal is averaged to mono, the largest number of concurrent voices and the count of unplayed notes. The source is the floating-point stereo master before monitor volume.

A 48 kHz check of the first 16 bars of all 12 presets with seeds 21, 71 and 8123 measured −13.1 to −10.7 LUFS. The highest measured true peak was −1.0 dBTP. The largest mono level change was 0.4 dB. Peak instrumental polyphony was 28 out of 64 voices, with zero dropped voices. These are observations for those 36 openings. Other seeds, transitions, live changes and devices can give different results.

For an audition, start with two contrasting 40-bar takes. Match their playback levels, listen without watching the controls, and note the bar where your attention slips. Then repeat in mono. A useful change makes the groove or the return more compelling even when the louder take has lost its level advantage.

### Check a change

The music upgrade in [fable_plan.md](research/fable_plan.md) was built in 13 parts, all accepted on 14 December 2026. The `song` part came after it. All of them are part of the engine: the app, its exports and the standalone file play every one, and there is no setting for them. A config can still mark a part false in `stages` (see [presets.js](src/music/presets.js)), which only these tools and the tests use, to measure a part on its own or to check the engine against the sound before the upgrade. In the tools every part starts off and `--stages` names the ones to render with.

| Part | What it does |
| --- | --- |
| `drop` | Staged opening, a build that climbs into a gap, parts held back for the drop |
| `master` | Drum bus, glue compressor, clipper and true-peak limiter at a loudness target |
| `groove` | Swing as a share of the beat, stroke weights, extra drum takes, written percussion phrases |
| `sound` | A bright layer and a filter on every pitched voice, chorus, partials on the bass |
| `space` | New room and plate reverbs, a delay throw, one set of channel trims for every style. With `master`, short peaks are clipped on the chord bus and in the output chain, which leaves the limiter about 3 dB |
| `harmony` | Chord books and voicings, pushed stabs, walking and ghosted bass, a hook built from a cell |
| `vocals` | Levelled and de-essed clips, compression and drive, doubles, a voice that stays up through breakdowns. With `form`, the written part: one hook, replies, verses, cut-up riffs and a line into every drop |
| `form` | 16 or 24-bar main breakdown, a second pass with a bigger drop, Auto DJ blends with both tracks sounding |
| `patches` | Unison saw, Rhodes, Reese, FM and M1 organ bass in place of older sounds, by style |
| `vocalkey` | The song takes the key of its vocal, and keeps clear of the notes the singer holds |
| `chops` | Syllables of the hook line played as a rhythm where the singer is silent |
| `harmonies` | A third above and below the sung line at the peaks, with the vowels kept in place |
| `vocoder` | The bar's chord speaks the answering lines |
| `song` | A beat for every track, and chords, bass, stabs and riff written together for its singer ([writer.js](src/music/writer.js)) |
| `signature` | A riff that belongs to each groove's drop and is hinted at before it, a fuller breakdown and build, five orders of sections. Needs `drop`, `form`, `harmony` and `song` |
| `flow` | A build that plays in full up to one beat of silence before the drop, and an entrance over eight bars for the bass, chords, lead and singer of a track that is mixed in. Needs `signature` |
| `acoustic` | Recordings of a Steinway grand, congas, a shaker, a tambourine and claves in place of the synthetic ones, at the same loudness |
| `cuts` | Cut syllables as a rare accent: at most three in a bar and one riff in a phrase, no syllable twice running. Before it, some styles cut the voice in almost half of their bars |
| `record` | Every style is built by a plan of its own: how it opens, where it drops, which parts leave and what the singer does. Before it, all styles shared a few forms |
| `second` | A second drop that has grown: the first one's riff with a line of its own over it, held strings, an octave answer, more hand drums or a busier bass, by style. Needs `record` |
| `blend` | A track mixed into another gets a hook whose key fits the one playing |
| `clear` | Less of the boxy range between 200 and 500 Hz on the chords, lead and pad, and more body in the bass, in the seven styles where those pile up |
| `connect` | Each chord progression is voiced as a circle: its last chord leads back to its first with small steps, and new chords set out from the last one played |
| `journey` | The hook is sung close and nearly dry in the breakdowns, and wider and with fuller harmonies at each drop. Some hooks return once as their last words. Needs `record` |
| `singers` | Nine more singers beside Mandy Jones and a cast for each style, who take turns from track to track |

- `node tools/measure/fingerprint.cjs` renders a fixed set of cases and compares a hash of every output sample with [tools/measure/fingerprint.json](tools/measure/fingerprint.json). Some cases are the engine as the app plays it and the rest are the sound before the upgrade, every part off. Run it after an engine refactor: the output must be identical. The hashes belong to one Node release. After a deliberate change in sound, record a new reference with `--write`.
- `node tools/measure/scorecard.cjs` measures the frozen panel (every style, seeds 21, 71 and 8123, 96 bars): loudness, the build and drop, spectrum, stem balance, writing habits and render cost. Add `--stages` with the parts to render with (all 18 for the engine as the app plays it) and `--against tools/measure/scorecard_baseline.json` to see the change from the sound before the upgrade. It needs FFmpeg and takes a few minutes.
- `node tools/measure/panel.cjs --stages drop,master` writes blind, loudness-matched X and Y pairs of the same seeds to `dist/panel/`, with a key file to open after you have chosen.

- `node tools/measure/loudness.cjs --write` measures the gain into the output chain that brings each style to its loudness target and stores it in the table in [presets.js](src/music/presets.js). Run it after any change to what the mix sends to the chain. It measures the engine as the app plays it.
- `node tools/measure/reference.cjs track.mp3 --style "Pop House"` measures a finished track and a Houser style side by side: loudness, punch, width and tone. The file stays on your computer and nothing of it is kept.
- `node tools/measure/balance.cjs` measures each part of a style against its kick and prints the fader that would bring it to the target in that file. Run it after changing an instrument or a style, then run `loudness.cjs`.
- `node tools/sounds/instruments.cjs downloads` fetches the piano and percussion recordings and rebuilds [instruments.js](src/sounds/instruments.js), [their clips](src/clips/instrument_clips.js) and [their source list](docs/instruments.md). It needs curl and ffmpeg.
- `python3 tools/sounds/recordings.py downloads` fetches the vocal recordings, cuts the lines of the nine other singers, and rebuilds [recordings.js](src/sounds/recordings.js) (the timing map), the voices in [src/clips](src/clips) and [the source list](docs/recordings.md). It needs curl and ffmpeg. Run `annotate.cjs` after it.
- `node tools/sounds/annotate.cjs --write` measures every vocal clip and writes the results into [recordings.js](src/sounds/recordings.js): where the last word starts, the sung level, the sibilance, which notes are sung, where syllables start, and the sung pitch every 10 ms. The vocal parts of the engine read them. Run it after adding or changing a recording.

`panel.cjs` takes `--base` to compare one part against the ones before it, for example `--base drop,master --stages drop,master,groove`. The packs in `dist/panel/` were made this way while the upgrade was built.

The scorecard confirms that a change did what it meant to. Only the listen says whether the music improved.

To see what the engine costs on a phone or tablet, serve this folder on your network and open [tools/measure/bench.html](tools/measure/bench.html) on the device. It renders every preset offline and reports the time per audio block against the time available. It costs the engine as the app plays it. Add `?stages=drop,master` to cost only those parts, or `?stages=` for the engine before the upgrade.
