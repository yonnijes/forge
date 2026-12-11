import { describe, expect, it } from 'vitest';
import {
  applyWeekToRoutineItem,
  applyWeekToTarget,
  getMesocycleWeek,
  isDeloadWeek,
  mesocycleProgress,
  mesocycleWeekIndex,
  phaseText,
  WEEK_TYPE_LABELS,
} from '@/domain/mesocycle';
import { createMesocycle } from '@/domain/constants';
import type { Mesocycle, MesocycleWeek, PlannedTargets, RoutineItem } from '@/domain/types';

function makeMesocycle(patch: Partial<Mesocycle> = {}): Mesocycle {
  return {
    id: 'm-1',
    name: 'Bloque',
    startDate: '2026-01-05',
    weeks: [
      { index: 0, type: 'accumulation', loadFactor: 1, volumeFactor: 1, repsMin: 8, repsMax: 12 },
      { index: 1, type: 'intensification', loadFactor: 1.05, volumeFactor: 0.75, repsMin: 5, repsMax: 8, targetRir: 1 },
      { index: 2, type: 'deload', loadFactor: 0.875, volumeFactor: 0.55, targetRir: 4, summaryText: 'Recupera.' },
    ],
    volumeTargets: {},
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...patch,
  };
}

function target(patch: Partial<PlannedTargets> = {}): PlannedTargets {
  return {
    sets: 4,
    repsMin: 8,
    repsMax: 12,
    targetWeightKg: 100,
    targetRir: 2,
    restSeconds: 90,
    ...patch,
  };
}

const week: MesocycleWeek = {
  index: 1,
  type: 'intensification',
  loadFactor: 1.05,
  volumeFactor: 0.75,
  repsMin: 5,
  repsMax: 8,
  targetRir: 1,
};

describe('mesociclos', () => {
  it('mapea etiquetas de tipo de semana', () => {
    expect(WEEK_TYPE_LABELS.accumulation).toBe('Acumulación');
    expect(WEEK_TYPE_LABELS.intensification).toBe('Intensificación');
    expect(WEEK_TYPE_LABELS.deload).toBe('Descarga');
  });

  it('calcula el índice de semana dentro del mesociclo', () => {
    const meso = makeMesocycle();
    expect(mesocycleWeekIndex(meso, new Date(2026, 0, 4))).toBeNull();
    expect(mesocycleWeekIndex(meso, new Date(2026, 0, 5))).toBe(0);
    expect(mesocycleWeekIndex(meso, new Date(2026, 0, 12))).toBe(1);
    expect(mesocycleWeekIndex(meso, new Date(2026, 0, 20))).toBe(2);
    expect(mesocycleWeekIndex(meso, new Date(2026, 0, 26))).toBeNull();
  });

  it('obtiene la semana correspondiente', () => {
    const meso = makeMesocycle();
    expect(getMesocycleWeek(meso, new Date(2026, 0, 12))?.type).toBe('intensification');
    expect(getMesocycleWeek(meso, new Date(2025, 11, 1))).toBeNull();
  });

  it('describe la intención de cada semana', () => {
    expect(phaseText(makeMesocycle().weeks[0] as MesocycleWeek)).toContain('volumen');
    expect(phaseText(week)).toContain('cargas');
    expect(phaseText(makeMesocycle().weeks[2] as MesocycleWeek)).toBe('Recupera.');
    expect(
      phaseText({ index: 3, type: 'deload', loadFactor: 1, volumeFactor: 1 }),
    ).toContain('recuperación');
  });

  it('detecta semanas de descarga', () => {
    expect(isDeloadWeek({ index: 2, type: 'deload', loadFactor: 1, volumeFactor: 1 })).toBe(true);
    expect(isDeloadWeek(week)).toBe(false);
    expect(isDeloadWeek(null)).toBe(false);
    expect(isDeloadWeek(undefined)).toBe(false);
  });

  it('aplica factores de la semana al objetivo', () => {
    const adjusted = applyWeekToTarget(target(), week);
    expect(adjusted).toMatchObject({
      sets: 3,
      repsMin: 5,
      repsMax: 8,
      targetWeightKg: 105,
      targetRir: 1,
      restSeconds: 90,
    });
    expect(adjusted.targetDurationSeconds).toBeUndefined();
  });

  it('mantiene las series si el factor es 1 y conserva peso indefinido', () => {
    const adjusted = applyWeekToTarget(
      target({ targetWeightKg: undefined, targetDurationSeconds: 60 }),
      { index: 0, type: 'accumulation', loadFactor: 1, volumeFactor: 1 },
    );
    expect(adjusted.sets).toBe(4);
    expect(adjusted.targetWeightKg).toBeUndefined();
    expect(adjusted.targetDurationSeconds).toBe(60);
    expect(adjusted.repsMin).toBe(8);
  });

  it('limita las series al rango 1..12', () => {
    expect(
      applyWeekToTarget(target({ sets: 10 }), {
        index: 0,
        type: 'accumulation',
        loadFactor: 1,
        volumeFactor: 2,
      }).sets,
    ).toBe(12);
    expect(
      applyWeekToTarget(target({ sets: 2 }), {
        index: 0,
        type: 'deload',
        loadFactor: 1,
        volumeFactor: 0.1,
      }).sets,
    ).toBe(1);
  });

  it('aplica la semana a un ítem de rutina', () => {
    const item: RoutineItem = {
      exerciseId: 'ex-1',
      order: 0,
      sets: 4,
      repsMin: 8,
      repsMax: 12,
      targetWeightKg: 100,
      targetRir: 2,
      restSeconds: 120,
    };
    const adjusted = applyWeekToRoutineItem(item, week);
    expect(adjusted).toMatchObject({
      exerciseId: 'ex-1',
      order: 0,
      sets: 3,
      repsMin: 5,
      repsMax: 8,
      targetWeightKg: 105,
      targetRir: 1,
      restSeconds: 120,
    });
  });

  it('calcula el progreso del mesociclo', () => {
    const meso = makeMesocycle();
    expect(mesocycleProgress(meso, new Date(2025, 11, 1))).toBe(0);
    expect(mesocycleProgress(meso, new Date(2026, 0, 5))).toBeCloseTo(1 / 3);
    expect(mesocycleProgress(meso, new Date(2026, 0, 19))).toBe(1);
    expect(mesocycleProgress(meso, new Date(2026, 5, 1))).toBe(1);
  });

  it('crea un mesociclo con valores por defecto', () => {
    const meso = createMesocycle('Test', '2026-02-01');
    expect(meso.name).toBe('Test');
    expect(meso.startDate).toBe('2026-02-01');
    expect(meso.weeks).toHaveLength(4);
    expect(meso.weeks[3]?.type).toBe('deload');
    expect(meso.volumeTargets.chest).toEqual({ min: 8, max: 20 });
    expect(meso.active).toBe(true);
    expect(meso.id).toMatch(/[0-9a-f-]{36}/);
  });
});
