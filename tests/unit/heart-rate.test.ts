import { describe, expect, it } from 'vitest';
import {
  ageFromBirthDate,
  heartRateSummary,
  hrZone,
  maxHeartRate,
  percentHr,
  tanakaMaxHr,
} from '@/domain/heart-rate';

describe('frecuencia cardíaca', () => {
  it('estima la FC máxima con Tanaka', () => {
    expect(tanakaMaxHr(30)).toBeCloseTo(187);
  });

  it('calcula la edad desde la fecha de nacimiento', () => {
    expect(ageFromBirthDate('1990-06-15', new Date(2026, 5, 15, 12))).toBe(36);
    expect(ageFromBirthDate('1990-06-16', new Date(2026, 5, 15, 12))).toBe(35);
    expect(ageFromBirthDate(undefined)).toBeUndefined();
    expect(ageFromBirthDate('fecha-invalida')).toBeUndefined();
  });

  it('prioriza la FC máxima manual sobre la estimada', () => {
    expect(maxHeartRate({ maxHeartRate: 190, birthDate: '1990-01-01' })).toBe(190);
    expect(maxHeartRate({ birthDate: '1990-01-01' }, new Date(2026, 0, 1, 12))).toBeCloseTo(
      tanakaMaxHr(36),
    );
    expect(maxHeartRate({})).toBeUndefined();
    expect(maxHeartRate({ maxHeartRate: 0 })).toBeUndefined();
  });

  it('calcula el porcentaje de FC y valida entradas', () => {
    expect(percentHr(120, 200)).toBe(60);
    expect(percentHr(120, 0)).toBeUndefined();
    expect(percentHr(Number.NaN, 200)).toBeUndefined();
  });

  it('clasifica zonas de FC', () => {
    expect(hrZone(59)?.key).toBe('suave');
    expect(hrZone(60)?.key).toBe('moderada');
    expect(hrZone(70)?.key).toBe('alta');
    expect(hrZone(80)?.key).toBe('muy_alta');
    expect(hrZone(undefined)).toBeUndefined();
    expect(hrZone(Number.POSITIVE_INFINITY)).toBeUndefined();
  });

  it('resume la FC de una sesión', () => {
    const summary = heartRateSummary(140, { maxHeartRate: 200 });
    expect(summary.maxHr).toBe(200);
    expect(summary.percent).toBe(70);
    expect(summary.zone?.key).toBe('alta');

    expect(heartRateSummary(undefined, { maxHeartRate: 200 })).toEqual({ maxHr: 200 });
    expect(heartRateSummary(140, {})).toEqual({ maxHr: undefined });
  });
});
