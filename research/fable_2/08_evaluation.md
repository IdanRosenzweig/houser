# 08 · How to tell whether a change made the music better

[Index](README.md)

Every proposal in this folder changes how Houser sounds. Some will make it worse in ways that numbers can't catch: a louder master that tires the ear, a busier bass that blurs the kick, more variation that kills the hook. This page describes a light process to judge changes with ears and numbers together, so each step is kept or reverted on evidence.

## 1. Fix the comparison set before changing anything

Pick a **frozen panel**: 12 presets × 3 seeds (21, 71, 8123), 96 bars each (one full idea, including the first drop). Render it once from the current revision and keep the WAVs out of git (e.g. under `dist/panel/<revision>/`). Every later change renders the same panel.

Keep three reference passages per render, cut at bar boundaries:

| Passage | Bars | What it tests |
|---|---|---|
| Groove | first 16 bars | Pocket, kick-bass weight, intro staging |
| Return | 8 bars before the first drop + 8 after | Build-up, gap and payoff |
| Long run | 32 bars of the main section | Fatigue, repetition, development |

## 2. Match loudness, then listen blind

Loudness bias is the strongest confound in mix comparisons: a version 1 dB louder tends to win. `tools/studies/listen_study.cjs` already loudness-matches excerpts to −16 LUFS. Extend that to:

1. Normalize each passage to the same **integrated LUFS** (−14 for listening, unless the change *is* the master chain, in which case also compare at the target loudness).
2. Randomize which version is A and B per trial. Hide filenames.
3. Use an ABX trial for subtle changes ("can I even tell?") and a preference trial with a **No preference** option for larger ones.
4. At least 12 trials per change, ideally over two sessions on different days, on two playback systems: good headphones and a laptop or phone speaker. House is judged on a club system, but most Houser listening happens on small speakers. Check both.
5. Ask the same four questions each time:
   - Which groove makes you want to move?
   - Which hook could you hum back after a minute of silence?
   - Which return would you want to hear again?
   - Which would you skip first in a 10-minute session?

## 3. Objective guardrails (automated)

These don't decide whether a change is good. They catch regressions and confirm a change did what it intended. All can be produced by extending [scripts/baseline_audio.cjs](scripts/baseline_audio.cjs) and [scripts/baseline_score.cjs](scripts/baseline_score.cjs).

| Metric | Today (see [01_baseline.md](01_baseline.md)) | Direction for the proposals |
|---|---|---|
| Integrated LUFS | −10.9 to −13.6 | Toward the chosen target ([02](02_mix_and_master.md)) |
| True peak | ≈ −1.0 dBTP | Stay ≤ −1.0 dBTP |
| PLR | 9.8–12.5 dB | Lower, but not below the target floor in [02](02_mix_and_master.md) |
| Mono change | ≤ 0.4 dB (README) | Keep ≤ 1 dB; sub stays mono |
| Drop vs hook loudness | 0 LU | Drop ≥ hook (0.5–1.5 LU) or richer spectrum |
| Build loudness slope | flat or falling | Rising through the build, then a short gap |
| Longest kickless stretch | 14.5–17 s | 30–60 s in the main breakdown, by style |
| Bars before the bass enters | 1 | Style-dependent staging (e.g. 9–17) |
| Lead copies of bars 1–2 | ≈ 75% | Still recognizable (> 50%) but varied (< 70%) |
| Bass notes on root/fifth | 90–100% | 65–80% in styles that should walk |
| Stabs with equal note levels | ≈ 99% | < 10% |
| Peak polyphony / dropped voices | 28 / 0 (README) | Dropped stays 0 |
| Render speed | ≈ 56× real time (16 bars in 0.56 s) | Keep ≥ 20× offline; check AudioWorklet load on a phone |

CPU is a hard constraint. Measure each DSP addition in isolation (render 64 bars before and after) and keep a budget table. A phone is the slowest target.

## 4. Order of work

Make one class of change at a time and evaluate it before the next. The mixer changes ([02](02_mix_and_master.md)) come first because every later listening test is judged through the master chain. If the chain changes later, earlier comparisons need repeating.

Keep each change switchable (a flag in the config, defaulting to off until it wins), so the frozen panel can render both versions from the same revision.
