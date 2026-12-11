import { describe, expect, it } from 'vitest';
import {
  computeSetMetrics,
  isCountableSet,
  resolveSetLoadKg,
  sessionVolumeKg,
  setVolumeKg,
  sumVolume,
} from '@/domain/volume';
import type { SetEntry, TrackingType } from '@/domain/types';

function makeSet(patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: 'set-1',
    sessionExerciseId: 'se-1',
    sessionId: 's-1',
    exerciseId: 'e-1',
    trackingType: 'weight_reps',
    order: 0,
    kind: 'normal',
    completed: true,
    localDate: '2026-01-01',
    ...patch,
  };
}

describe('carga y volumen', () => {
  it('resuelve la carga según el tipo de seguimiento', () => {
    const set = makeSet({ weightKg: 100, addedWeightKg: 10, assistanceKg: 20 });
    const load = (trackingType: TrackingType, bodyweightKg?: number) =>
      resolveSetLoadKg(set, { trackingType, bodyweightKg });

    expect(load('weight_reps')).toBe(100);
    expect(load('bodyweight_reps', 80)).toBe(80);
    expect(load('weighted_bodyweight', 80)).toBe(90);
    expect(load('assisted', 80)).toBe(60);
    expect(load('assisted', 10)).toBe(0);
    expect(load('timed', 80)).toBeUndefined();
    expect(load('reps_time', 80)).toBeUndefined();
    expect(resolveSetLoadKg(makeSet({ weightKg: 0 }), { trackingType: 'weight_reps' })).toBeUndefined();
    expect(resolveSetLoadKg(set, { trackingType: 'weighted_bodyweight' })).toBeUndefined();
  });

  it('solo cuenta series completadas que no son calentamiento', () => {
    expect(isCountableSet(makeSet())).toBe(true);
    expect(isCountableSet(makeSet({ kind: 'warmup' }))).toBe(false);
    expect(isCountableSet(makeSet({ completed: false }))).toBe(false);
  });

  it('calcula el volumen de una serie', () => {
    expect(
      setVolumeKg(makeSet({ weightKg: 100, reps: 5 }), { trackingType: 'weight_reps' }),
    ).toBe(500);
    expect(
      setVolumeKg(makeSet({ weightKg: 100, reps: 5, kind: 'warmup' }), {
        trackingType: 'weight_reps',
      }),
    ).toBeUndefined();
    expect(
      setVolumeKg(makeSet({ weightKg: 100, reps: 0 }), { trackingType: 'weight_reps' }),
    ).toBeUndefined();
    expect(
      setVolumeKg(makeSet({ weightKg: 100, reps: 5 }), { trackingType: 'bodyweight_reps' }),
    ).toBeUndefined();
  });

  it('calcula métricas de serie incluyendo 1RM', () => {
    const metrics = computeSetMetrics(
      makeSet({ weightKg: 100, reps: 5, rir: 2 }),
      { trackingType: 'weight_reps' },
      'epley',
      true,
    );
    expect(metrics.loadKg).toBe(100);
    expect(metrics.volumeKg).toBe(500);
    expect(metrics.e1rmKg).toBeCloseTo(123.333, 3);

    const unused = computeSetMetrics(
      makeSet({ weightKg: 100, reps: 5, completed: false }),
      { trackingType: 'weight_reps' },
      'epley',
    );
    expect(unused).toEqual({ loadKg: 100, volumeKg: undefined, e1rmKg: undefined });
  });

  it('suma volumen, reps, series y duración de series contables', () => {
    const totals = sumVolume([
      makeSet({ volumeKg: 500, reps: 5, durationSeconds: 30 }),
      makeSet({ id: 'set-2', volumeKg: 300, reps: 3 }),
      makeSet({ id: 'set-3', kind: 'warmup', volumeKg: 100, reps: 5 }),
      makeSet({ id: 'set-4', completed: false, volumeKg: 100, reps: 5 }),
    ]);
    expect(totals).toEqual({ volumeKg: 800, reps: 8, sets: 2, durationSeconds: 30 });
  });

  it('calcula el volumen de sesión excluyendo RIR alto', () => {
    const sets = [
      makeSet({ volumeKg: 500, rir: 1 }),
      makeSet({ id: 'set-2', volumeKg: 300, rir: 5 }),
      makeSet({ id: 'set-3', volumeKg: 200 }),
    ];
    expect(sessionVolumeKg(sets)).toBe(1000);
    expect(sessionVolumeKg(sets, 4)).toBe(700);
  });
});
