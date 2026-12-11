import { describe, expect, it } from 'vitest';
import { roundToIncrement, suggestProgression, type ProgressionContext } from '@/domain/progression';
import type { ProgressionSetLike } from '@/domain/progression';

function context(patch: Partial<ProgressionContext> = {}): ProgressionContext {
  return {
    rule: { type: 'double_progression', weightIncrementKg: 2.5 },
    trackingType: 'weight_reps',
    lastSets: [
      { reps: 12, weightKg: 100, rir: 1 },
      { reps: 12, weightKg: 100, rir: 1 },
      { reps: 12, weightKg: 100, rir: 1 },
    ],
    plannedSets: 3,
    target: { repsMin: 8, repsMax: 12, targetRir: 1, targetWeightKg: 100 },
    sessionCount: 3,
    isDeloadWeek: false,
    ...patch,
  };
}

describe('sugerencias de progresión', () => {
  it('redondea al incremento disponible', () => {
    expect(roundToIncrement(101.2, 2.5)).toBe(100);
    expect(roundToIncrement(104, 2.5)).toBe(105);
    expect(roundToIncrement(100, 0)).toBe(100);
    expect(roundToIncrement(Number.NaN, 2.5)).toBeNaN();
  });

  it('no sugiere nada sin regla, en descarga o con poco historial', () => {
    expect(suggestProgression(context({ rule: { type: 'none', weightIncrementKg: 2.5 } }))).toBeNull();
    expect(suggestProgression(context({ isDeloadWeek: true }))).toBeNull();
    expect(suggestProgression(context({ sessionCount: 1 }))).toBeNull();
    expect(suggestProgression(context({ lastSets: [] }))).toBeNull();
  });

  it('sube carga con doble progresión al llegar al tope de reps', () => {
    const suggestion = suggestProgression(context());
    expect(suggestion).toMatchObject({ action: 'increase', weightKg: 102.5, usesAddedWeight: false });
    expect(suggestion?.reason).toContain('Sube');
  });

  it('mantiene si no se alcanzan las series requeridas o el RIR es alto', () => {
    expect(
      suggestProgression(
        context({
          lastSets: [{ reps: 12, weightKg: 100, rir: 3 }],
          rule: { type: 'double_progression', weightIncrementKg: 2.5, requiredSetsAtTopReps: 2 },
        }),
      ),
    ).toMatchObject({ action: 'maintain' });

    expect(
      suggestProgression(
        context({
          lastSets: [
            { reps: 12, weightKg: 100, rir: 0 },
            { reps: 12, weightKg: 100, rir: 0 },
            { reps: 12, weightKg: 100, rir: 0 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'maintain' });
  });

  it('usa lastre y no ajusta peso en ejercicios sin carga externa', () => {
    const added = suggestProgression(
      context({
        trackingType: 'weighted_bodyweight',
        lastSets: [
          { reps: 12, addedWeightKg: 20, rir: 1 },
          { reps: 12, addedWeightKg: 20, rir: 1 },
          { reps: 12, addedWeightKg: 20, rir: 1 },
        ],
        target: { repsMin: 8, repsMax: 12 },
      }),
    );
    expect(added).toMatchObject({
      action: 'increase',
      weightKg: 22.5,
      usesAddedWeight: true,
    });

    const bodyweight = suggestProgression(
      context({
        trackingType: 'bodyweight_reps',
        lastSets: [
          { reps: 12, rir: 1 },
          { reps: 12, rir: 1 },
          { reps: 12, rir: 1 },
        ],
      }),
    );
    expect(bodyweight).toMatchObject({ action: 'maintain' });
  });

  it('mantiene con progresión lineal si faltan series o reps', () => {
    expect(
      suggestProgression(
        context({
          rule: { type: 'linear', weightIncrementKg: 5 },
          lastSets: [{ reps: 5, weightKg: 100 }],
        }),
      ),
    ).toMatchObject({ action: 'maintain' });

    expect(
      suggestProgression(
        context({
          rule: { type: 'linear', weightIncrementKg: 5 },
          lastSets: [
            { reps: 8, weightKg: 100 },
            { reps: 8, weightKg: 100 },
            { reps: 8, weightKg: 100 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'increase', weightKg: 105 });
  });

  it('sube con progresión lineal cuando ya no hay carga base', () => {
    const suggestion = suggestProgression(
      context({
        rule: { type: 'linear', weightIncrementKg: 5 },
        target: { repsMin: 8, repsMax: 12 },
        lastSets: [
          { reps: 8 },
          { reps: 8 },
          { reps: 8 },
        ],
      }),
    );
    expect(suggestion).toMatchObject({ action: 'maintain', weightKg: undefined });
  });

  it('usa RIR promedio para sugerir subir, mantener o bajar', () => {
    const rirRule = { type: 'rir_based' as const, weightIncrementKg: 2.5 };
    expect(
      suggestProgression(
        context({
          rule: rirRule,
          lastSets: [
            { reps: 8, weightKg: 100, rir: 4 },
            { reps: 8, weightKg: 100, rir: 4 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'increase', weightKg: 102.5 });

    expect(
      suggestProgression(
        context({
          rule: rirRule,
          lastSets: [
            { reps: 8, weightKg: 100, rir: 2 },
            { reps: 8, weightKg: 100, rir: 2 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'maintain' });

    expect(
      suggestProgression(
        context({
          rule: rirRule,
          target: { repsMin: 8, repsMax: 12, targetRir: 4, targetWeightKg: 100 },
          lastSets: [
            { reps: 8, weightKg: 100, rir: 0 },
            { reps: 8, weightKg: 100, rir: 0 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'decrease', weightKg: 97.5 });

    expect(
      suggestProgression(
        context({
          rule: rirRule,
          lastSets: [
            { reps: 8, weightKg: 100 },
            { reps: 8, weightKg: 100 },
          ],
        }),
      ),
    ).toMatchObject({ action: 'maintain' });
  });

  it('mantiene cuando no hay peso base para incrementar', () => {
    const noWeightSets: ProgressionSetLike[] = [{ reps: 12, rir: 1 }];
    const suggestion = suggestProgression(
      context({
        target: { repsMin: 8, repsMax: 12 },
        currentWeightKg: undefined,
        lastSets: noWeightSets,
      }),
    );
    expect(suggestion).toMatchObject({ action: 'maintain', weightKg: undefined });
  });

  it('ignora calentamientos y series no completadas', () => {
    const suggestion = suggestProgression(
      context({
        plannedSets: 3,
        lastSets: [
          { reps: 12, weightKg: 100, rir: 1, completed: false },
          { reps: 12, weightKg: 100, rir: 1, kind: 'warmup' },
        ],
      }),
    );
    expect(suggestion).toBeNull();
  });
});
