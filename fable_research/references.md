# Sources

[Back to the summary](README.md)

Sources were gathered by three web-research passes on 13 December 2026 and are grouped by how far they can be trusted. I did not re-read each page myself; where a pass could only see an abstract or a search snippet, that is noted. Nothing here was measured on house records by this project.

## Measured datasets and peer-reviewed studies

| Topic | Source | What it supports | Caveat |
| --- | --- | --- | --- |
| Spectrum of commercial recordings | Pestana, Ma, Reiss et al., "Spectral characteristics of popular commercial recordings 1950–2010", AES 135, 2013. [PDF](https://joshreiss.github.io/documents/2013/Pestana%20Ma%20Reiss%20-%20AES135.pdf) | About −5 dB/octave between 100 Hz and 4 kHz, steeper above, low cut near 60 Hz; electronic music flatter than pop with a stronger low peak | 772 chart singles, not house |
| Loudness by genre | Mixgraph LUFS dataset. [Page](https://www.mixgraph.io/tools/lufs-meter) | Medians: tech house −8.9, house −9.2, deep house −10.3 LUFS; range 4.3–4.8 LU | 120 s store previews at 96 kbps, loud sections only |
| Loudness of chart dance music | iZotope, dance and electronic analysis. [Article](https://www.izotope.com/en/learn/dance-electronic-analysis) | Integrated average −8.3 LUFS (−11.3 to −6.2); short-term max average −6.1; one master with 7.5 dB peak-to-loudness | Ten full tracks |
| Build-up and drop | Solberg, "Waiting for the bass to drop", Dancecult 2014. [Article](https://dj.dancecult.net/index.php/dancecult/article/view/451/457) | Uplifters, drum-roll effect, frequency changes, removal and return of bass and kick, contrasting breakdown; "Icarus" timings | Two-track case study |
| Body response to drops | Solberg & Dibben, Music Perception 2019. [PDF](https://eprints.whiterose.ac.uk/145911/1/Solberg%26Dibben2019.pdf) | U-shaped level curve, large spectral change at the drop, higher skin conductance at the drop, strongest response to high level, contrasting breakdown, long uplifters and drum roll | 24 listeners, four tracks at 118–128 BPM |
| Movement in break routines | Solberg & Jensenius, Empirical Musicology Review 2017. [Record](https://duo.uio.no/handle/10852/55312) | Pleasure and urge to move highest at build and drop | Abstract only; a published commentary questions the controls |
| Formal analysis of builds | Smith, Music Theory Online 27.2, 2021. [Article](https://mtosmt.org/issues/mto.21.27.2/mto.21.27.2.smith.html) | Intensification of about seven bars, then a 1–4 beat cue; snare diminution example | Mostly trance and big-room tracks |
| Breakdowns in tech house | Smith, Twentieth-Century Music 2024. [Article](https://www.cambridge.org/core/product/A0748DBC5425594BE0F95D9AE0676DDC/core-reader) | Breakdowns remove the kick, foreground a new or transformed layer, often carry speech or vocals | |
| Syncopation and groove | Witek et al., PLoS ONE 2014. [Article](https://pmc.ncbi.nlm.nih.gov/articles/PMC3989225/) | Medium syncopation gives the most desire to move | Drum breaks at 120 BPM, not house |
| Microtiming and groove | Senn et al., Frontiers in Psychology 2016. [Article](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01487/full) | Quantized and performed timing rated equally; exaggerated deviations worse | Funk and swing |
| Microtiming and groove | Frühauf, Kopiez & Platz, Musicae Scientiae 2013. [Record](https://sage.cnpereading.com/doi/10.1177/1029864913486793) | Quantized rated best; early shifts worse than late | Via search summary |
| Microtiming and groove | Davies et al. 2013. [Record](https://repositorio.inesctec.pt/items/38083482-243e-4090-bfa6-735d148ee1ff) | Groove falls as microtiming increases | Abstract only |
| Juno-60 chorus | pendragon-andyh measurements. [Repository](https://github.com/pendragon-andyh/Juno60/blob/master/Chorus/README.md) | LFO rates 0.513 and 0.863 Hz, delay sweep 1.66–5.35 ms, inverted right channel | Measured from hardware |

## Algorithm references

| Topic | Source | Status |
| --- | --- | --- |
| Plate reverb | Dattorro, "Effect Design Part 1", JAES 1997. [PDF](https://ccrma.stanford.edu/~dattorro/EffectDesignPart1.pdf). Delay values checked against [a worklet implementation](https://raw.githubusercontent.com/khoin/DattorroReverbNode/master/dattorroReverb.js) and the CAPS plugin source | Delay lengths and taps confirmed through implementations; the paper's default bandwidth, damping and excursion not verified |
| Feedback delay network | Signalsmith, "Let's write a reverb". [Article](https://signalsmith-audio.co.uk/writing/2021/lets-write-a-reverb/) | Read |
| Mode density rule | J. O. Smith, Physical Audio Signal Processing. [Mode density](https://ccrma.stanford.edu/~jos/pasp/Mode_Density_Requirement.html), [decay times](https://ccrma.stanford.edu/~jos/pasp/Achieving_Desired_Reverberation_Times.html) | Read |
| Time-varying feedback matrix | Schlecht & Habets, JASA 2015. [Record](https://cris.fau.de/publications/212195437) | Abstract |
| Echo density measure | Abel & Huang 2006, normalised echo density | Used in `scripts/space.cjs` from memory; not re-checked |
| State-variable filter | Simper (Cytomic), "SvfLinearTrapOptimised2". [PDF](https://cytomic.com/files/dsp/SvfLinearTrapOptimised2.pdf); equations confirmed through [a transcription](https://gist.github.com/hollance/2891d89c57adc71d9560bcf0e1e55c4b) | Confirmed through the transcription |
| Filter design | Zavalishin, "The Art of VA Filter Design". [PDF](https://www.native-instruments.com/fileadmin/ni_media/downloads/pdf/VAFilterDesign_2.1.0.pdf) | Link only |
| Supersaw | Szabo, "How to Emulate the Super Saw", KTH 2010; values from [a port](https://gist.github.com/audionerd/fe50790b7601cba65ddd855caffb05ad) | Values from the port, not the thesis |
| Anti-aliased nonlinearities | Parker, Zavalishin, Le Bivic, DAFx-16. [Record](https://dafx.de/paper-archive/details/vem_XXF5qBbfiWOH2RVVAA); worked example by [Chowdhury](https://ccrma.stanford.edu/~jatin/Notebooks/adaa.html) | Worked example read |
| Look-ahead limiter | Signalsmith, "Designing a straightforward limiter". [Article](https://signalsmith-audio.co.uk/writing/2022/limiter/) | Read |
| Compressor design | Giannoulis, Massberg & Reiss, JAES 2012. [Record](https://aes2.org/publications/elibrary-page/?id=16354) | Citation only; details from memory |
| Pitch-synchronous overlap-add | Moulines & Charpentier 1990; lecture summaries from [Texas A&M](https://people.engr.tamu.edu/rgutier/lectures/sp/l19.pdf) and [Illinois](https://courses.grainger.illinois.edu/ece420/5_PSOLA.pdf) | Lecture summaries; usable shift ranges from memory |
| TR-909 kick and snare structure | Sound On Sound, Synth Secrets. [Bass drum](https://www.soundonsound.com/techniques/practical-bass-drum-synthesis), [snare](https://www.soundonsound.com/techniques/practical-snare-drum-synthesis) | Read; no numeric values published there |
| TR-808 circuit models | Werner et al. [Bass drum](https://dafx.de/paper-archive/details/hwkd1Lfe8vmtOxCEjsNY-g), [cymbal](https://speech.di.uoa.gr/ICMC-SMC-2014/images/VOL_2/1453.pdf) | Abstracts |
| Korg M1 sounds | Guitar Center history. [Article](https://www.guitarcenter.com/riffs/gear-tips/keyboards--midi/korg-m1-sounds-history) | Read |
| "Lately Bass" | Dexed translation of the TX81Z patch. [Article](https://soundengine.com/blog/2025/01/unlock-the-secrets-of-4-op-fm-synthesis-with-dexed/) | Ratios confirmed; levels and envelopes not found |
| Vocal doubler | Splice on the micro-pitch recipe. [Article](https://splice.com/blog/?p=3192) | Read |

## Practitioner articles

Useful for direction and starting values. None is a measurement.

| Topic | Source |
| --- | --- |
| Breakdown recipes, with bar counts for "Good Life" and "Kronos" | [Attack Magazine](https://www.attackmagazine.com/technique/the-breakdown/what-is-the-recipe-for-an-effective-breakdown/) |
| Arrangement deconstructions | Attack Magazine on [Âme "Rej"](https://www.attackmagazine.com/technique/deconstructed/ame-rej/) and [Purple Disco Machine](https://www.attackmagazine.com/technique/deconstructed/purple-disco-machine-in-your-arms/) |
| Snare rolls into the drop | [Attack Magazine](https://www.attackmagazine.com/technique/tutorials/10-snare-rolls-for-the-drop/) |
| Build, edit and fill tricks | [MusicRadar](https://www.musicradar.com/how-to/6-essential-build-up-edit-and-fill-tricks) |
| Arrangement template | [MusicRadar](https://musicradar.com/news/song-arrangement-template-explained) |
| Mixing house as a DJ | [Crossfader](https://wearecrossfader.co.uk/blog/3-ways-to-mix-house-music/), [Digital DJ Tips](https://www.digitaldjtips.com/7-things-nobody-tells-you-about-mixing-house-music/), [Mixed In Key](https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2) |
| Vocal chopping | [Attack Magazine](https://attackmagazine.com/technique/tutorials/vocal-chopping-and-pitching/); MK on his method at [Native Instruments](https://blog.native-instruments.com/marc-mk-kinchen-on-using-maschine/) (via search summary) |
| Vocal chain | [iZotope](https://www.izotope.com/en/learn/crafting-a-basic-vocal-chain.html), [Sound On Sound](https://www.soundonsound.com/techniques/mixing-pop-vocals) |
| Ducking reverb and delay | [MusicRadar](https://www.musicradar.com/tuition/tech/how-to-sidechain-reverb-and-delay-624916) |
| Reverb return filtering | [MusicRadar](https://musicradar.com/how-to/tailor-reverbs) |
| Swing | Roger Linn interview, [Attack Magazine](https://www.attackmagazine.com/features/interview/roger-linn-swing-groove-magic-mpc-timing/) |
| Mastering dance music, stereo width | [Sage Audio](https://sageaudio.com/articles/mastering-for-dance-music), [Mastering The Mix](https://www.masteringthemix.com/pages/how-to-get-the-right-stereo-width) |
| Kick tuning | [Ableton](https://www.ableton.com/en/blog/drop-it-kick-electronic-music/) |
| Bus compression "glue" | [Waves](https://www.waves.com/how-to-use-ssl-bus-compressor-classic-mix-glue) |
| Streaming loudness | [Spotify for Artists](https://support.spotify.com/artists/article/loudness-normalization/) |

## Anecdotal

Blog-level sources used only for starting values: build-up defaults ([EDMProd](https://www.edmprod.com/ultimate-guide-build-ups/)), sidechain ranges ([Gearnews](https://gearnews.com/sidechain-compression)), clipping amounts ([Gearnews](https://www.gearnews.com/?p=244404)), parallel compression blend, vocal chain numbers, delay throws, house swing percentages.

## Searched for and not found

- Stem balance norms for house.
- Mid/side or correlation measurements of house masters.
- A corpus study of level or spectral change across builds and drops.
- Trustworthy decay times for breakdown reverbs.
- An explicit loop-shortening scheme for builds.
- An empirical swing-ratio study for house.
- A maximum comfortable tempo change between mixed tracks.
- Kick tail length norms.
