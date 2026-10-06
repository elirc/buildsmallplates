# Small Plates

**A local-first weightlifting log for beginner and intermediate lifters — React Native (Expo) build.**
One-time purchase model. No servers. No tracking. The app tells you what to lift next.

## Stack

- **Expo SDK 57** / React Native 0.86 / TypeScript (strict)
- **expo-sqlite** — all data on-device, single database, synchronous repos
- **React Navigation** — bottom tabs + native stack (full-screen workout modal)
- **react-native-svg** — live barbell plate rendering + progress sparklines
- **expo-haptics** — central `Haptic` service; every meaningful interaction has feedback
- **Vitest** — 93 test cases across core calculations, repository seams and workout orchestration (the last recorded run, 2026-09-12, executed 92); see the [verification record](astraupskill/VERIFICATION.md) for the captured command and limits

## Layout

```
src/
  core/      units (kg-canonical), plate math, Epley 1RM + PR detection,
             warmup ramps, trial gate, CSV/JSON export builders
  engine/    ProgressionEngine: pure (program, state, results, gym) → next plan + events
             linear (+increment / repeat / 10% deload after 3 misses / graduation nudge)
             double progression (reps → weight), AMRAP double-jump suggestions,
             plate-aware rounding with hold-weight-add-rep fallback
  content/   5 bundled programs (SLP, Classic 5×5, PPL, Upper/Lower, Full-Body 2×),
             curated exercise library with form cues + substitutions, education sheets
  db/        SQLite schema + repositories (workouts, sets, program runs, PRs, gyms, settings)
  design/    theme tokens (dark-first, Bumper Red accent), haptics, shared components
  components/ PlateKeyboard (tap = add plate/side, hold = remove), BarbellView,
             RPE/RIR keyboard with plain-language gloss, rest timer bar
  screens/   Today · Active Workout · Summary · History · Progress · Settings ·
             onboarding interview · program picker/detail · plate calculator · paywall
```

## Commands

```sh
npm install
npm test          # Vitest suite (engine, plate math, content integrity, trial, export)
npm run typecheck # tsc --noEmit
npm start         # Expo dev server (scan with Expo Go on iPhone)
```

## Product notes

- Canonical storage is **always kg**; lb is a display-layer conversion.
- Every computed target is rounded to a weight actually loadable with the active
  gym profile's bar + plate inventory (property-tested).
- Trial: 14 days fully unlocked; afterwards logging locks but **history and export
  stay available forever**. Purchase flow is a stubbed seam for the store IAP.
- Missed days are silent. No streaks, no shame. PRs and progressions get celebrated.

## CRUD learning course

Start with [astraupskill/README.md](astraupskill/README.md): a course on the repository's mutation contract (map, concepts, the real diff, tests, seven graded exercises, trace lab, web translation), plus an [extended course](astraupskill/extended-course/README.md) and interview preparation in [dfableandopus/](dfableandopus/README.md). Exercises 1–3 run with plain Node 22, no install.
