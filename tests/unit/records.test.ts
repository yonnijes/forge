import { describe, expect, it } from 'vitest';
import {
  bestByType,
  newRecordsForSet,
  recordCandidatesForSet,
  recordId,
  recordsFromHistory,
} from '@/domain/records';
import type { ExerciseSnapshot, PersonalRecord, SetEntry } from '@/domain/types';

function makeSet(patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: 'set-1',
    sessionExerciseId: 'se-1',
    sessionId: 'session-1',
    exerciseId: 'ex-1',
    trackingType: 'weight_reps',
    order: 0,
    kind: 'normal',
    completed: true,
    completedAt: '2026-01-02T10:00:00.000Z',
    localDate: '2026-01-02',
    weightKg: 100,
    reps: 5,
    ...patch,
  };
}

function snapshot(trackingType: ExerciseSnapshot['trackingType']): ExerciseSnapshot {
  return {
    name: 'Ejercicio',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    trackingType,
    equipment: ['barbell'],
  };
}

const ctx = { formula: 'epley' as const, useRir: true, bodyweightKg: 80 };

describe('récords', () => {
  it('genera candidatos para peso y reps con barra', () => {
    const candidates = recordCandidatesForSet(makeSet({ rir: 2 }), snapshot('weight_reps'), ctx);
    const types = candidates.map((candidate) => candidate.type);
    expect(types).toContain('max_weight');
    expect(types).toContain('max_set_volume');
    expect(types).toContain('max_e1rm');
    expect(types).not.toContain('max_reps');
    expect(candidates[0]).toMatchObject({
      exerciseId: 'ex-1',
      setId: 'set-1',
      sessionId: 'session-1',
      achievedAt: '2026-01-02T10:00:00.000Z',
    });
  });

  it('usa lastre para el récord de peso en peso corporal lastrado', () => {
    const candidates = recordCandidatesForSet(
      makeSet({ addedWeightKg: 20, reps: 6 }),
      snapshot('weighted_bodyweight'),
      ctx,
    );
    expect(candidates.find((candidate) => candidate.type === 'max_weight')?.value).toBe(20);
    expect(candidates.find((candidate) => candidate.type === 'max_reps')?.value).toBe(6);
    expect(candidates.find((candidate) => candidate.type === 'max_set_volume')?.value).toBe(600);
  });

  it('registra repeticiones y duración en ejercicios por tiempo', () => {
    const repsTime = recordCandidatesForSet(
      makeSet({ reps: 10, durationSeconds: 60 }),
      snapshot('reps_time'),
      ctx,
    );
    expect(repsTime.find((candidate) => candidate.type === 'max_reps')?.value).toBe(10);
    expect(repsTime.find((candidate) => candidate.type === 'max_duration')?.value).toBe(60);

    const timed = recordCandidatesForSet(
      makeSet({ durationSeconds: 90, reps: undefined }),
      snapshot('timed'),
      ctx,
    );
    expect(timed.find((candidate) => candidate.type === 'max_duration')?.value).toBe(90);
    expect(timed.find((candidate) => candidate.type === 'max_weight')).toBeUndefined();
  });

  it('ignora series no contables y valores no positivos', () => {
    expect(
      recordCandidatesForSet(makeSet({ completed: false }), snapshot('weight_reps'), ctx),
    ).toEqual([]);
    expect(
      recordCandidatesForSet(makeSet({ kind: 'warmup' }), snapshot('weight_reps'), ctx),
    ).toEqual([]);
    expect(
      recordCandidatesForSet(
        makeSet({ weightKg: 0, reps: undefined }),
        snapshot('weight_reps'),
        ctx,
      ),
    ).toEqual([]);
  });

  it('elige el mejor candidato por tipo', () => {
    const best = bestByType([
      { exerciseId: 'e', type: 'max_weight', value: 100, setId: 'a', sessionId: 's', achievedAt: '' },
      { exerciseId: 'e', type: 'max_weight', value: 120, setId: 'b', sessionId: 's', achievedAt: '' },
      { exerciseId: 'e', type: 'max_reps', value: 5, setId: 'a', sessionId: 's', achievedAt: '' },
    ]);
    expect(best.get('max_weight')?.value).toBe(120);
    expect(best.get('max_reps')?.value).toBe(5);
  });

  it('solo devuelve récords que superan los existentes', () => {
    const existing: PersonalRecord[] = [
      {
        id: recordId('ex-1', 'max_weight'),
        exerciseId: 'ex-1',
        type: 'max_weight',
        value: 110,
        setId: 'old',
        sessionId: 'old-session',
        achievedAt: '2026-01-01',
      },
    ];
    const candidates = newRecordsForSet(makeSet(), snapshot('weight_reps'), existing, ctx);
    expect(candidates.find((candidate) => candidate.type === 'max_weight')).toBeUndefined();
    expect(candidates.find((candidate) => candidate.type === 'max_e1rm')).toBeDefined();
  });

  it('reconstruye récords desde el historial con ids estables', () => {
    const records = recordsFromHistory(
      'ex-1',
      [
        makeSet({ id: 'a', weightKg: 100, reps: 5 }),
        makeSet({ id: 'b', weightKg: 110, reps: 3, completedAt: '2026-01-03T10:00:00.000Z' }),
        makeSet({ id: 'c', kind: 'warmup', weightKg: 200, reps: 1 }),
      ],
      snapshot('weight_reps'),
      ctx,
    );
    const weight = records.find((record) => record.type === 'max_weight');
    expect(weight?.value).toBe(110);
    expect(weight?.setId).toBe('b');
    expect(weight?.id).toBe('ex-1:max_weight');
    expect(records.every((record) => record.exerciseId === 'ex-1')).toBe(true);
  });

  it('construye ids de récord predecibles', () => {
    expect(recordId('abc', 'max_e1rm')).toBe('abc:max_e1rm');
  });
});
