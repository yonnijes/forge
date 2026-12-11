import { describe, expect, it } from 'vitest';
import {
  brzycki1RM,
  epley1RM,
  estimateE1rm,
  lowAccuracyLabel,
} from '@/domain/e1rm';

describe('1RM estimado', () => {
  it('Epley devuelve el mismo peso para una repetición', () => {
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(100, 10)).toBeCloseTo(133.333, 3);
  });

  it('Epley rechaza entradas inválidas', () => {
    expect(epley1RM(0, 5)).toBeUndefined();
    expect(epley1RM(100, 0)).toBeUndefined();
    expect(epley1RM(Number.NaN, 5)).toBeUndefined();
    expect(epley1RM(100, Number.NaN)).toBeUndefined();
  });

  it('Brzycki devuelve el peso para una repetición y rechaza 37+ reps', () => {
    expect(brzycki1RM(100, 1)).toBe(100);
    expect(brzycki1RM(100, 10)).toBeCloseTo(133.333, 3);
    expect(brzycki1RM(100, 37)).toBeUndefined();
    expect(brzycki1RM(0, 5)).toBeUndefined();
  });

  it('estima con RIR opcional y marca baja precisión sobre 12 reps', () => {
    const result = estimateE1rm({
      weightKg: 100,
      reps: 8,
      rir: 2,
      formula: 'epley',
      useRir: true,
    });
    expect(result).toMatchObject({ effectiveReps: 10, lowAccuracy: false, formula: 'epley' });
    expect(result?.valueKg).toBeCloseTo(133.333, 3);

    const high = estimateE1rm({ weightKg: 100, reps: 15, formula: 'brzycki' });
    expect(high?.lowAccuracy).toBe(true);
  });

  it('no ajusta con RIR si está desactivado o el RIR es 0', () => {
    expect(estimateE1rm({ weightKg: 100, reps: 5, rir: 3, formula: 'epley' })?.effectiveReps).toBe(5);
    expect(
      estimateE1rm({ weightKg: 100, reps: 5, rir: 0, formula: 'epley', useRir: true })
        ?.effectiveReps,
    ).toBe(5);
    expect(
      estimateE1rm({ weightKg: 100, reps: 1, rir: 3, formula: 'epley', useRir: true })
        ?.effectiveReps,
    ).toBe(1);
  });

  it('devuelve undefined si faltan datos o la fórmula no converge', () => {
    expect(estimateE1rm({ weightKg: undefined, reps: 5, formula: 'epley' })).toBeUndefined();
    expect(estimateE1rm({ weightKg: 100, reps: undefined, formula: 'epley' })).toBeUndefined();
    expect(estimateE1rm({ weightKg: -1, reps: 5, formula: 'epley' })).toBeUndefined();
    expect(estimateE1rm({ weightKg: 100, reps: 0, formula: 'epley' })).toBeUndefined();
    expect(
      estimateE1rm({ weightKg: 100, reps: 40, formula: 'brzycki' }),
    ).toBeUndefined();
  });

  it('etiqueta la baja precisión solo cuando corresponde', () => {
    expect(lowAccuracyLabel(12)).toBeUndefined();
    expect(lowAccuracyLabel(13)).toBe('baja precisión');
    expect(lowAccuracyLabel(undefined)).toBeUndefined();
  });
});
