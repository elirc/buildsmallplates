import { ProgressionEvent } from '../engine/types';
import { PREvent } from '../core/oneRepMax';

export type RootStackParamList = {
  Tabs: undefined;
  Onboarding: undefined;
  ProgramPicker: { fromOnboarding?: boolean } | undefined;
  ProgramDetail: { programId: string; fromOnboarding?: boolean };
  StartWeights: { programId: string };
  ActiveWorkout: { workoutId: string };
  Summary: {
    workoutId: string;
    events: ProgressionEvent[];
    prEvents: PREvent[];
    milestones: string[];
  };
  WorkoutDetail: { workoutId: string };
  ExerciseDetail: { exerciseId: string };
  ExercisePicker: { workoutId: string };
  PlateCalculator: undefined;
  Explainer: { educationId?: string; programId?: string };
  Paywall: undefined;
};

export type TabParamList = {
  Today: undefined;
  History: undefined;
  Progress: undefined;
  Settings: undefined;
};
