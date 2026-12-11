import type { PlannedTargets, ProgressionRule, SetKind, TrackingType } from './types';

export interface ProgressionSetLike {
  reps?: number;
  weightKg?: number;
  addedWeightKg?: number;
  assistanceKg?: number;
  rir?: number;
  kind?: SetKind;
  completed?: boolean;
}

export interface ProgressionContext {
  rule: ProgressionRule;
  trackingType: TrackingType;
  lastSets: ProgressionSetLike[];
  plannedSets: number;
  target: Pick<PlannedTargets, 'repsMin' | 'repsMax' | 'targetRir' | 'targetWeightKg'>;
  currentWeightKg?: number;
  sessionCount: number;
  isDeloadWeek: boolean;
  bodyweightKg?: number;
}

export type ProgressionAction = 'increase' | 'maintain' | 'decrease';

export interface ProgressionSuggestion {
  action: ProgressionAction;
  weightKg?: number;
  reason: string;
  /** Si el ejercicio es de peso corporal, la sugerencia se expresa en lastre. */
  usesAddedWeight: boolean;
}

export function roundToIncrement(value: number, increment: number): number {
  if (!Number.isFinite(value) || increment <= 0) return value;
  return Math.round(value / increment) * increment;
}

function countingSets(sets: ProgressionSetLike[]): ProgressionSetLike[] {
  return sets.filter((set) => set.completed !== false && set.kind !== 'warmup');
}

function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function lastExternalWeight(
  sets: ProgressionSetLike[],
  trackingType: TrackingType,
): number | undefined {
  for (let i = sets.length - 1; i >= 0; i -= 1) {
    const set = sets[i];
    if (!set) continue;
    const value =
      trackingType === 'weighted_bodyweight' ? set.addedWeightKg : set.weightKg;
    if (value != null) return value;
  }
  return undefined;
}

export function suggestProgression(ctx: ProgressionContext): ProgressionSuggestion | null {
  const {
    rule,
    trackingType,
    lastSets,
    plannedSets,
    target,
    currentWeightKg,
    sessionCount,
    isDeloadWeek,
  } = ctx;

  if (rule.type === 'none') return null;
  if (isDeloadWeek) return null;
  // El spec exige al menos 2 sesiones de historial del ejercicio.
  if (sessionCount < 2) return null;

  const sets = countingSets(lastSets);
  if (sets.length === 0) return null;

  const baseWeight =
    currentWeightKg ?? target.targetWeightKg ?? lastExternalWeight(sets, trackingType);
  const increment = rule.weightIncrementKg > 0 ? rule.weightIncrementKg : 2.5;
  const usesAddedWeight = trackingType === 'weighted_bodyweight';
  const canAdjustWeight =
    trackingType === 'weight_reps' || trackingType === 'weighted_bodyweight';

  const increase = (): ProgressionSuggestion | null => {
    if (!canAdjustWeight) return null;
    if (baseWeight == null) return null;
    return {
      action: 'increase',
      weightKg: roundToIncrement(baseWeight + increment, increment),
      reason: `Sube ${increment} kg y vuelve al rango de repeticiones.`,
      usesAddedWeight,
    };
  };

  const maintain = (reason: string): ProgressionSuggestion => ({
    action: 'maintain',
    weightKg: baseWeight,
    reason,
    usesAddedWeight,
  });

  if (rule.type === 'double_progression') {
    const repsMax = target.repsMax;
    if (repsMax == null) return null;
    const required = rule.requiredSetsAtTopReps ?? plannedSets;
    const maxRirAllowed = rule.maxRirAllowed ?? 1;
    const atTop = sets.filter((set) => (set.reps ?? 0) >= repsMax);
    const rirOk = atTop.every((set) => set.rir == null || set.rir >= maxRirAllowed);
    if (atTop.length >= required && rirOk && sets.length >= Math.min(required, plannedSets)) {
      const suggestion = increase();
      if (suggestion) {
        return {
          ...suggestion,
          reason: `Completaste ${atTop.length} series con ${repsMax} reps o más. Sube ${increment} kg y vuelve a ${target.repsMin ?? repsMax} reps.`,
        };
      }
    }
    return maintain('Mantén la carga y busca más repeticiones dentro del rango.');
  }

  if (rule.type === 'linear') {
    const repsMin = target.repsMin ?? 1;
    const allDone = sets.length >= plannedSets && sets.every((set) => (set.reps ?? 0) >= repsMin);
    if (allDone) {
      return (
        increase() ?? maintain('No hay carga base para calcular un incremento.')
      );
    }
    return maintain('Aún no completas todas las series y repeticiones planificadas.');
  }

  if (rule.type === 'rir_based') {
    const targetRir = target.targetRir ?? 2;
    const avgRir = average(
      sets.map((set) => set.rir).filter((rir): rir is number => rir != null),
    );
    if (avgRir == null) {
      return maintain('Registra el RIR para recibir una sugerencia basada en esfuerzo.');
    }
    if (avgRir >= targetRir + 2) {
      return (
        increase() ??
        maintain('El esfuerzo fue bajo, pero falta una carga base para sugerir un incremento.')
      );
    }
    if (avgRir <= targetRir - 2) {
      const decreased =
        baseWeight != null
          ? Math.max(0, roundToIncrement(baseWeight - increment, increment))
          : undefined;
      return {
        action: 'decrease',
        weightKg: decreased,
        reason: `Tu RIR promedio (${avgRir.toFixed(1)}) fue muy bajo. Baja ${increment} kg para recuperar el objetivo.`,
        usesAddedWeight,
      };
    }
    return maintain(`Tu RIR promedio (${avgRir.toFixed(1)}) está cerca del objetivo.`);
  }

  return null;
}
