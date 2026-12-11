import { describe, expect, it } from 'vitest';
import {
  aggregateMuscleSets,
  emptyMuscleRecord,
  isEffectiveSet,
  muscleBalancePercent,
  muscleCreditsForSet,
  rangeStatus,
  roundSets,
} from '@/domain/effective-sets';

describe('series efectivas', () => {
  it('excluye incompletas, calentamientos y RIR alto', () => {
    expect(isEffectiveSet({ completed: true, kind: 'normal', rir: 3 }, 4)).toBe(true);
    expect(isEffectiveSet({ completed: false, kind: 'normal', rir: 3 }, 4)).toBe(false);
    expect(isEffectiveSet({ completed: true, kind: 'warmup', rir: 3 }, 4)).toBe(false);
    expect(isEffectiveSet({ completed: true, kind: 'normal', rir: 5 }, 4)).toBe(false);
    expect(isEffectiveSet({ completed: true, kind: 'normal' }, 4)).toBe(true);
  });

  it('asigna crédito 1 a primarios y ponderado a secundarios', () => {
    const credits = muscleCreditsForSet(
      { primaryMuscles: ['chest', 'triceps'], secondaryMuscles: ['triceps', 'front_delts'] },
      0.5,
    );
    expect(credits).toEqual({ chest: 1, triceps: 1, front_delts: 0.5 });
  });

  it('crea el registro de músculos vacío', () => {
    const record = emptyMuscleRecord();
    expect(Object.keys(record)).toHaveLength(15);
    expect(Object.values(record).every((value) => value === 0)).toBe(true);
  });

  it('agrega series efectivas por músculo', () => {
    const totals = aggregateMuscleSets(
      [
        {
          set: { completed: true, kind: 'normal', rir: 2 },
          snapshot: { primaryMuscles: ['chest'], secondaryMuscles: ['triceps'] },
        },
        {
          set: { completed: true, kind: 'normal', rir: 2 },
          snapshot: { primaryMuscles: ['triceps'], secondaryMuscles: ['chest'] },
        },
        {
          set: { completed: true, kind: 'warmup', rir: 2 },
          snapshot: { primaryMuscles: ['quads'], secondaryMuscles: [] },
        },
      ],
      4,
      0.5,
    );
    expect(totals.chest).toBe(1.5);
    expect(totals.triceps).toBe(1.5);
    expect(totals.quads).toBe(0);
  });

  it('clasifica el volumen frente al rango objetivo', () => {
    expect(rangeStatus(4)).toBe('none');
    expect(rangeStatus(4, { min: 8, max: 20 })).toBe('low');
    expect(rangeStatus(10, { min: 8, max: 20 })).toBe('in_range');
    expect(rangeStatus(25, { min: 8, max: 20 })).toBe('high');
  });

  it('redondea series a un decimal', () => {
    expect(roundSets(1.24)).toBe(1.2);
    expect(roundSets(1.25)).toBe(1.3);
  });

  it('calcula el porcentaje de balance muscular', () => {
    const totals = emptyMuscleRecord();
    totals.chest = 30;
    totals.lats = 10;
    const balance = muscleBalancePercent(totals);
    expect(balance.chest).toBe(75);
    expect(balance.lats).toBe(25);
    expect(balance.quads).toBeUndefined();
    expect(muscleBalancePercent(emptyMuscleRecord())).toEqual({});
  });
});
