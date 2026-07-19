/**
 * Data export — one tap, no gatekeeping, even during trial.
 * Pure builders; the share sheet wrapper lives in src/services.
 */

export interface ExportSet {
  workoutDate: string;
  exercise: string;
  setIndex: number;
  kind: string;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  isFailure: boolean;
  note: string;
}

export interface ExportWorkoutLike {
  startedAt: number;
  dayName: string | null;
  programId: string | null;
  note: string;
  entries: Array<{
    exerciseId: string;
    sets: Array<{
      kind: string;
      actualWeightKg: number | null;
      actualReps: number | null;
      rpe: number | null;
      isFailure: boolean;
      completedAt: number | null;
      note: string;
    }>;
  }>;
}

function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function buildCsv(
  workouts: ExportWorkoutLike[],
  exerciseName: (id: string) => string,
): string {
  const header = 'date,workout,program,exercise,set,kind,weight_kg,reps,rpe,failure,note';
  const lines = [header];
  for (const w of workouts) {
    const date = new Date(w.startedAt).toISOString();
    for (const entry of w.entries) {
      entry.sets.forEach((s, i) => {
        if (s.completedAt === null) return;
        lines.push(
          [
            date,
            csvEscape(w.dayName ?? 'Freestyle'),
            csvEscape(w.programId ?? ''),
            csvEscape(exerciseName(entry.exerciseId)),
            String(i + 1),
            s.kind,
            s.actualWeightKg === null ? '' : String(s.actualWeightKg),
            s.actualReps === null ? '' : String(s.actualReps),
            s.rpe === null ? '' : String(s.rpe),
            s.isFailure ? '1' : '0',
            csvEscape(s.note),
          ].join(','),
        );
      });
    }
  }
  return lines.join('\n');
}

export function buildJson(workouts: ExportWorkoutLike[]): string {
  return JSON.stringify(
    {
      app: 'Small Plates',
      exportedAt: new Date().toISOString(),
      workouts,
    },
    null,
    2,
  );
}
