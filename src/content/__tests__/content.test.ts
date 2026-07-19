import { describe, expect, it } from 'vitest';
import { DEFAULT_GYM_KG } from '../../core/plateMath';
import { initRunState, planSession } from '../../engine/progression';
import { EXERCISE_MAP, EXERCISES } from '../exercises';
import { PROGRAMS } from '../programs';

describe('exercise library', () => {
  it('ids are unique', () => {
    const ids = EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('substitutions all reference real exercises', () => {
    for (const e of EXERCISES) {
      for (const sub of e.substitutions) {
        expect(EXERCISE_MAP[sub], `${e.id} → ${sub}`).toBeDefined();
      }
    }
  });

  it('every exercise has cues and a sane rep range', () => {
    for (const e of EXERCISES) {
      expect(e.formCues.length).toBeGreaterThan(0);
      expect(e.defaultRepRange[0]).toBeLessThanOrEqual(e.defaultRepRange[1]);
    }
  });
});

describe('program content', () => {
  it('ships the five launch programs', () => {
    expect(PROGRAMS.map((p) => p.id).sort()).toEqual(
      ['classic-5x5', 'full-body-2x', 'ppl', 'slp', 'upper-lower'].sort(),
    );
  });

  it('slots reference real exercises and substitutions', () => {
    for (const p of PROGRAMS) {
      for (const d of p.days) {
        for (const s of d.slots) {
          expect(EXERCISE_MAP[s.exerciseId], `${p.id}:${s.exerciseId}`).toBeDefined();
          for (const sub of s.substitutions) {
            expect(EXERCISE_MAP[sub], `${p.id}:${s.id} → ${sub}`).toBeDefined();
          }
        }
      }
    }
  });

  it('slot ids are unique within each program', () => {
    for (const p of PROGRAMS) {
      const ids = p.days.flatMap((d) => d.slots.map((s) => s.id));
      expect(new Set(ids).size, p.id).toBe(ids.length);
    }
  });

  it('schedule patterns reference existing days', () => {
    for (const p of PROGRAMS) {
      const dayIds = new Set(p.days.map((d) => d.id));
      expect(p.schedule.pattern.length).toBeGreaterThan(0);
      for (const id of p.schedule.pattern) {
        expect(dayIds.has(id), `${p.id}:${id}`).toBe(true);
      }
    }
  });

  it('every program plans a valid first session out of the box', () => {
    for (const p of PROGRAMS) {
      const state = initRunState(p);
      const plan = planSession(p, state, DEFAULT_GYM_KG);
      expect(plan.slots.length).toBeGreaterThan(0);
      for (const s of plan.slots) {
        expect(s.sets.length).toBeGreaterThan(0);
        for (const set of s.sets) {
          expect(set.targetReps).toBeGreaterThan(0);
          expect(set.targetWeightKg).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('explainers exist and are substantial', () => {
    for (const p of PROGRAMS) {
      expect(p.explainer.length).toBeGreaterThan(200);
      expect(p.tagline.length).toBeGreaterThan(0);
    }
  });
});
