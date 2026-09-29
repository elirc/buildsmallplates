import { beforeEach, describe, expect, it, vi } from 'vitest';

const { finishWorkout, saveRunState, getActiveRun, countCompletedWorkouts, recordMilestone } = vi.hoisted(() => ({
  finishWorkout: vi.fn(),
  saveRunState: vi.fn(),
  getActiveRun: vi.fn(),
  countCompletedWorkouts: vi.fn(),
  recordMilestone: vi.fn(),
}));
const { advance } = vi.hoisted(() => ({ advance: vi.fn(() => ({ state: { advanced: true }, events: [{ type: 'increment' }] })) }));

vi.mock('../../db/repos', () => ({
  finishWorkout,
  saveRunState,
  getActiveRun,
  countCompletedWorkouts,
  recordMilestone,
  getActiveGym: vi.fn(),
  getPRState: vi.fn(),
  savePRState: vi.fn(),
  createWorkout: vi.fn(),
}));
vi.mock('../../engine/progression', () => ({ advance, planSession: vi.fn() }));

import { completeWorkout } from '../workoutFlow';

const workout = {
  id: 'workout-1', startedAt: 100, finishedAt: null, durationSeconds: 0, note: '',
  programId: null, programDayId: null, sessionIndex: null, dayName: null,
  isCompleted: false, entries: [],
};

describe('completeWorkout mutation boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    countCompletedWorkouts.mockReturnValue(0);
  });

  it('does not advance milestones or progression when finish finds no mutable row', () => {
    finishWorkout.mockReturnValue(false);

    expect(completeWorkout(workout)).toEqual({ progressionEvents: [], milestones: [] });
    expect(saveRunState).not.toHaveBeenCalled();
    expect(countCompletedWorkouts).not.toHaveBeenCalled();
  });

  it('finishes exactly once before evaluating a completed workout', () => {
    finishWorkout.mockReturnValueOnce(true).mockReturnValueOnce(false);

    expect(completeWorkout(workout)).toEqual({ progressionEvents: [], milestones: [] });
    expect(completeWorkout(workout)).toEqual({ progressionEvents: [], milestones: [] });
    expect(finishWorkout).toHaveBeenCalledTimes(2);
    expect(countCompletedWorkouts).toHaveBeenCalledTimes(1);
  });

  it('advances and saves a program run once even if completion is retried', () => {
    const programWorkout = { ...workout, programId: 'slp', programDayId: 'day-a' };
    getActiveRun.mockReturnValue({ id: 'run-1', programId: 'slp', state: {}, isActive: true });
    finishWorkout.mockReturnValueOnce(true).mockReturnValueOnce(false);

    completeWorkout(programWorkout);
    completeWorkout(programWorkout);

    expect(advance).toHaveBeenCalledTimes(1);
    expect(saveRunState).toHaveBeenCalledTimes(1);
  });
});
