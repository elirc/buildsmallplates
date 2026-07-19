/**
 * Bundled program definitions. Versioned data, not persistence:
 * a ProgramRun pins the version it started on.
 */
import { LinearScheme, ProgramDef, ProgramSlot } from '../engine/types';

const linear = (
  sets: number,
  reps: number,
  incrementKg: number,
  amrapLastSet = false,
): LinearScheme => ({
  type: 'linear',
  sets,
  reps,
  incrementKg,
  deloadAfterFails: 3,
  deloadPct: 10,
  amrapLastSet,
});

const dbl = (sets: number, repMin: number, repMax: number, incrementKg: number) =>
  ({ type: 'double', sets, repMin, repMax, incrementKg }) as const;

const slot = (
  dayId: string,
  exerciseId: string,
  scheme: ProgramSlot['scheme'],
  restSeconds: number,
  defaultStartKg: number,
  substitutions: string[] = [],
  warmup: ProgramSlot['warmup'] = 'ramped',
): ProgramSlot => ({
  id: `${dayId}/${exerciseId}`,
  exerciseId,
  substitutions,
  scheme,
  restSeconds,
  warmup,
  defaultStartKg,
});

export const PROGRAMS: ProgramDef[] = [
  {
    id: 'slp',
    version: 1,
    name: 'Starting Linear Progression',
    tagline: 'The classic first barbell program. Three big lifts, three days a week.',
    level: 'novice',
    daysPerWeek: 3,
    showRpe: false,
    explainer: `Starting Linear Progression is the simplest effective barbell program ever devised: squat, press, and pull three days a week, adding a little weight every single session.

As a beginner you recover fast enough to get stronger between every workout — this is often called "novice gains," and this program is built to milk it. Every session you do the same handful of lifts for 3 sets of 5, and if you complete all your reps, the app adds weight next time (2.5 kg for upper-body lifts, 5 kg for squats and deadlifts).

Start embarrassingly light — yes, lighter than that. The first weeks should feel easy; they teach the movements while the weight is safe, and the weekly math catches up fast. Miss reps? You'll simply repeat the weight. Miss three times in a row and the app deloads you 10% — that's planned, not failure.`,
    days: [
      {
        id: 'day-a',
        name: 'Workout A',
        slots: [
          slot('day-a', 'back-squat', linear(3, 5, 5, true), 180, 40, ['front-squat', 'leg-press']),
          slot('day-a', 'bench-press', linear(3, 5, 2.5, true), 180, 30, ['dumbbell-bench-press', 'machine-chest-press']),
          slot('day-a', 'barbell-row', linear(3, 5, 2.5), 150, 30, ['dumbbell-row', 'seated-cable-row']),
        ],
      },
      {
        id: 'day-b',
        name: 'Workout B',
        slots: [
          slot('day-b', 'back-squat', linear(3, 5, 5, true), 180, 40, ['front-squat', 'leg-press']),
          slot('day-b', 'overhead-press', linear(3, 5, 2.5, true), 180, 20, ['dumbbell-shoulder-press', 'machine-shoulder-press']),
          slot('day-b', 'deadlift', linear(1, 5, 5, true), 240, 60, ['trap-bar-deadlift', 'romanian-deadlift']),
        ],
      },
    ],
    schedule: { pattern: ['day-a', 'day-b'] },
  },

  {
    id: 'classic-5x5',
    version: 1,
    name: 'Classic 5×5',
    tagline: 'Five sets of five. The time-tested strength builder.',
    level: 'novice',
    daysPerWeek: 3,
    showRpe: false,
    explainer: `Classic 5×5 alternates two simple workouts, three days a week. Every lift is five sets of five reps at one working weight — more practice volume per session than 3×5, which many lifters find builds both strength and size faster.

Complete all 25 reps and the app adds 2.5 kg next time (5 kg for deadlift). Because the volume is higher, progress can stall a bit sooner than 3×5 programs; when you miss reps three sessions in a row, the app deloads that lift by 10% so you can build momentum again. Two deloads on the same lift is the sign you've outgrown linear progression — the app will suggest moving on.

Squats appear every workout. That's not a typo; the squat is the engine of the program.`,
    days: [
      {
        id: 'day-a',
        name: 'Workout A',
        slots: [
          slot('day-a', 'back-squat', linear(5, 5, 2.5), 180, 40, ['front-squat', 'leg-press']),
          slot('day-a', 'bench-press', linear(5, 5, 2.5), 180, 30, ['dumbbell-bench-press', 'machine-chest-press']),
          slot('day-a', 'barbell-row', linear(5, 5, 2.5), 150, 30, ['dumbbell-row', 'seated-cable-row']),
        ],
      },
      {
        id: 'day-b',
        name: 'Workout B',
        slots: [
          slot('day-b', 'back-squat', linear(5, 5, 2.5), 180, 40, ['front-squat', 'leg-press']),
          slot('day-b', 'overhead-press', linear(5, 5, 2.5), 180, 20, ['dumbbell-shoulder-press', 'machine-shoulder-press']),
          slot('day-b', 'deadlift', linear(1, 5, 5), 240, 60, ['trap-bar-deadlift', 'romanian-deadlift']),
        ],
      },
    ],
    schedule: { pattern: ['day-a', 'day-b'] },
  },

  {
    id: 'ppl',
    version: 1,
    name: 'Push / Pull / Legs',
    tagline: 'The classic muscle-building split for late novices.',
    level: 'intermediate',
    daysPerWeek: 3,
    showRpe: true,
    explainer: `Push/Pull/Legs groups your training by movement: pushing muscles (chest, shoulders, triceps) one day, pulling muscles (back, biceps) the next, then legs. Run it three days a week, or six if you're ambitious and recover well — the app just cycles the three days in order.

This program uses **double progression**: each exercise has a rep range like 8–12. You work at one weight, adding a rep each session until every set hits the top of the range — then the weight goes up and reps reset to the bottom. Slower than linear progression, but it keeps working long after session-to-session jumps stop.

RPE tracking is on for this program. It's optional per set, but logging how hard sets feel teaches you to gauge effort — the skill that separates intermediates from beginners.`,
    days: [
      {
        id: 'push',
        name: 'Push Day',
        slots: [
          slot('push', 'bench-press', dbl(3, 8, 12, 2.5), 180, 40, ['dumbbell-bench-press', 'machine-chest-press']),
          slot('push', 'overhead-press', dbl(3, 8, 12, 2.5), 150, 25, ['dumbbell-shoulder-press', 'machine-shoulder-press']),
          slot('push', 'incline-dumbbell-press', dbl(3, 8, 12, 2), 120, 12, ['incline-bench-press', 'cable-fly'], 'none'),
          slot('push', 'lateral-raise', dbl(3, 12, 20, 1), 60, 5, ['cable-lateral-raise'], 'none'),
          slot('push', 'triceps-pushdown', dbl(3, 10, 15, 1.25), 60, 15, ['overhead-triceps-extension', 'skull-crusher'], 'none'),
        ],
      },
      {
        id: 'pull',
        name: 'Pull Day',
        slots: [
          slot('pull', 'barbell-row', dbl(3, 8, 12, 2.5), 150, 40, ['dumbbell-row', 'chest-supported-row']),
          slot('pull', 'lat-pulldown', dbl(3, 8, 12, 2.5), 120, 30, ['pull-up', 'assisted-pull-up'], 'none'),
          slot('pull', 'seated-cable-row', dbl(3, 10, 15, 2.5), 120, 25, ['chest-supported-row'], 'none'),
          slot('pull', 'face-pull', dbl(3, 12, 20, 1.25), 60, 10, [], 'none'),
          slot('pull', 'dumbbell-curl', dbl(3, 8, 15, 1), 60, 8, ['barbell-curl', 'hammer-curl'], 'none'),
        ],
      },
      {
        id: 'legs',
        name: 'Leg Day',
        slots: [
          slot('legs', 'back-squat', dbl(3, 8, 12, 2.5), 180, 40, ['front-squat', 'leg-press']),
          slot('legs', 'romanian-deadlift', dbl(3, 8, 12, 2.5), 150, 40, ['leg-curl', 'good-morning']),
          slot('legs', 'leg-press', dbl(3, 10, 15, 5), 120, 60, ['bulgarian-split-squat'], 'none'),
          slot('legs', 'leg-curl', dbl(3, 10, 15, 2.5), 90, 20, [], 'none'),
          slot('legs', 'calf-raise', dbl(3, 10, 20, 2.5), 60, 30, [], 'none'),
        ],
      },
    ],
    schedule: { pattern: ['push', 'pull', 'legs'] },
  },

  {
    id: 'upper-lower',
    version: 1,
    name: 'Upper / Lower',
    tagline: 'Four focused days. The intermediate workhorse.',
    level: 'intermediate',
    daysPerWeek: 4,
    showRpe: true,
    explainer: `Upper/Lower splits the body in half: two upper days and two lower days per week, usually Mon/Tue/Thu/Fri. Each muscle gets trained twice a week — the sweet spot the research keeps pointing at — while every session stays under an hour.

Progression is **double progression**: work within the rep range at a fixed weight, add reps until all sets hit the top, then add weight and drop back to the bottom of the range. The app tracks where you are in the range for every exercise, so you never have to remember whether today is an "add reps" or "add weight" day.

The A and B days emphasize different lifts so joints get variety without losing the practice effect. RPE logging is available — an honest 8 today beats a grinding 10 you can't repeat on Thursday.`,
    days: [
      {
        id: 'upper-a',
        name: 'Upper A',
        slots: [
          slot('upper-a', 'bench-press', dbl(4, 6, 10, 2.5), 180, 40, ['dumbbell-bench-press']),
          slot('upper-a', 'barbell-row', dbl(4, 6, 10, 2.5), 150, 40, ['chest-supported-row']),
          slot('upper-a', 'overhead-press', dbl(3, 8, 12, 2.5), 150, 25, ['dumbbell-shoulder-press']),
          slot('upper-a', 'lat-pulldown', dbl(3, 8, 12, 2.5), 120, 30, ['pull-up'], 'none'),
          slot('upper-a', 'dumbbell-curl', dbl(2, 10, 15, 1), 60, 8, ['barbell-curl'], 'none'),
          slot('upper-a', 'triceps-pushdown', dbl(2, 10, 15, 1.25), 60, 15, [], 'none'),
        ],
      },
      {
        id: 'lower-a',
        name: 'Lower A',
        slots: [
          slot('lower-a', 'back-squat', dbl(4, 6, 10, 2.5), 180, 50, ['front-squat', 'leg-press']),
          slot('lower-a', 'romanian-deadlift', dbl(3, 8, 12, 2.5), 150, 40, ['leg-curl']),
          slot('lower-a', 'bulgarian-split-squat', dbl(3, 8, 12, 2), 120, 10, ['lunge'], 'none'),
          slot('lower-a', 'calf-raise', dbl(3, 10, 20, 2.5), 60, 30, [], 'none'),
          slot('lower-a', 'plank', dbl(3, 1, 1, 0), 60, 0, ['ab-wheel'], 'none'),
        ],
      },
      {
        id: 'upper-b',
        name: 'Upper B',
        slots: [
          slot('upper-b', 'overhead-press', dbl(4, 6, 10, 2.5), 180, 25, ['dumbbell-shoulder-press']),
          slot('upper-b', 'seated-cable-row', dbl(4, 8, 12, 2.5), 120, 30, ['chest-supported-row'], 'none'),
          slot('upper-b', 'incline-dumbbell-press', dbl(3, 8, 12, 2), 120, 12, ['incline-bench-press'], 'none'),
          slot('upper-b', 'pull-up', dbl(3, 4, 10, 0), 150, 0, ['lat-pulldown', 'assisted-pull-up'], 'none'),
          slot('upper-b', 'lateral-raise', dbl(3, 12, 20, 1), 60, 5, ['cable-lateral-raise'], 'none'),
          slot('upper-b', 'hammer-curl', dbl(2, 10, 15, 1), 60, 8, [], 'none'),
        ],
      },
      {
        id: 'lower-b',
        name: 'Lower B',
        slots: [
          slot('lower-b', 'deadlift', dbl(3, 4, 8, 5), 240, 60, ['trap-bar-deadlift']),
          slot('lower-b', 'leg-press', dbl(3, 10, 15, 5), 120, 60, ['back-squat'], 'none'),
          slot('lower-b', 'leg-curl', dbl(3, 10, 15, 2.5), 90, 20, ['romanian-deadlift'], 'none'),
          slot('lower-b', 'hip-thrust', dbl(3, 8, 12, 5), 120, 40, ['back-extension']),
          slot('lower-b', 'hanging-knee-raise', dbl(3, 8, 15, 0), 60, 0, ['cable-crunch'], 'none'),
        ],
      },
    ],
    schedule: { pattern: ['upper-a', 'lower-a', 'upper-b', 'lower-b'] },
  },

  {
    id: 'full-body-2x',
    version: 1,
    name: 'Full-Body 2×',
    tagline: 'Two days a week. Life is busy; strength is still possible.',
    level: 'novice',
    daysPerWeek: 2,
    showRpe: false,
    explainer: `Twice a week is enough to get meaningfully stronger — the research is clear, and this program is proof. Two alternating full-body workouts hit every major muscle each session, built around one squat pattern, one press, and one pull.

Because you train each lift less often, weights climb by smaller steps (2.5 kg everywhere) so recovery between sessions is never the limiter. Complete your reps, the app adds weight; miss three sessions in a row on a lift and it deloads 10% and rebuilds.

This is the program for exam season, newborn season, or crunch season. When life opens back up, your numbers will be ready for a three-day program.`,
    days: [
      {
        id: 'day-a',
        name: 'Workout A',
        slots: [
          slot('day-a', 'back-squat', linear(3, 5, 2.5, true), 180, 40, ['leg-press', 'goblet-squat']),
          slot('day-a', 'bench-press', linear(3, 5, 2.5, true), 180, 30, ['dumbbell-bench-press', 'push-up']),
          slot('day-a', 'barbell-row', linear(3, 8, 2.5), 150, 30, ['seated-cable-row', 'dumbbell-row']),
          slot('day-a', 'plank', linear(3, 1, 0), 60, 0, ['ab-wheel'], 'none'),
        ],
      },
      {
        id: 'day-b',
        name: 'Workout B',
        slots: [
          slot('day-b', 'deadlift', linear(1, 5, 2.5, true), 240, 60, ['trap-bar-deadlift', 'romanian-deadlift']),
          slot('day-b', 'overhead-press', linear(3, 5, 2.5, true), 180, 20, ['dumbbell-shoulder-press']),
          slot('day-b', 'lat-pulldown', linear(3, 8, 2.5), 120, 30, ['pull-up', 'assisted-pull-up'], 'none'),
          slot('day-b', 'lunge', linear(2, 10, 2), 90, 8, ['bulgarian-split-squat'], 'none'),
        ],
      },
    ],
    schedule: { pattern: ['day-a', 'day-b'] },
  },
];

export const PROGRAM_MAP: Record<string, ProgramDef> = Object.fromEntries(
  PROGRAMS.map((p) => [p.id, p]),
);
