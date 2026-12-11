import { estimateE1rm } from './e1rm';
import type { E1rmFormula, SetEntry, TrackingType } from './types';

export interface LoadContext {
  trackingType: TrackingType;
  bodyweightKg?: number;
}

/** Peso total movido por la serie, en kg. undefined si no se puede determinar. */
export function resolveSetLoadKg(
  set: Pick<SetEntry, 'weightKg' | 'addedWeightKg' | 'assistanceKg'>,
  ctx: LoadContext,
): number | undefined {
  switch (ctx.trackingType) {
    case 'weight_reps':
      return set.weightKg != null && set.weightKg > 0 ? set.weightKg : undefined;
    case 'bodyweight_reps':
      return ctx.bodyweightKg != null && ctx.bodyweightKg > 0 ? ctx.bodyweightKg : undefined;
    case 'weighted_bodyweight':
      return ctx.bodyweightKg != null && ctx.bodyweightKg > 0
        ? ctx.bodyweightKg + (set.addedWeightKg ?? 0)
        : undefined;
    case 'assisted':
      return ctx.bodyweightKg != null && ctx.bodyweightKg > 0
        ? Math.max(0, ctx.bodyweightKg - (set.assistanceKg ?? 0))
        : undefined;
    case 'timed':
      return undefined;
    case 'reps_time':
      return undefined;
    default:
      return undefined;
  }
}

export function isCountableSet(set: Pick<SetEntry, 'completed' | 'kind'>): boolean {
  return set.completed && set.kind !== 'warmup';
}

export function setVolumeKg(set: SetEntry, ctx: LoadContext): number | undefined {
  if (!isCountableSet(set)) return undefined;
  const load = resolveSetLoadKg(set, ctx);
  if (load == null || set.reps == null || set.reps <= 0) return undefined;
  return load * set.reps;
}

export interface SetMetrics {
  loadKg?: number;
  volumeKg?: number;
  e1rmKg?: number;
}

export function computeSetMetrics(
  set: SetEntry,
  ctx: LoadContext,
  formula: E1rmFormula,
  useRir = false,
): SetMetrics {
  const loadKg = resolveSetLoadKg(set, ctx);
  const countable = isCountableSet(set);
  const volumeKg =
    countable && loadKg != null && set.reps != null && set.reps > 0 ? loadKg * set.reps : undefined;
  const e1rm =
    countable && loadKg != null
      ? estimateE1rm({
          weightKg: loadKg,
          reps: set.reps,
          rir: set.rir,
          formula,
          useRir,
        })
      : undefined;

  return { loadKg, volumeKg, e1rmKg: e1rm?.valueKg };
}

export interface VolumeTotals {
  volumeKg: number;
  reps: number;
  sets: number;
  durationSeconds: number;
}

export function sumVolume(sets: SetEntry[]): VolumeTotals {
  return sets.reduce<VolumeTotals>(
    (acc, set) => {
      if (!isCountableSet(set)) return acc;
      return {
        volumeKg: acc.volumeKg + (set.volumeKg ?? 0),
        reps: acc.reps + (set.reps ?? 0),
        sets: acc.sets + 1,
        durationSeconds: acc.durationSeconds + (set.durationSeconds ?? 0),
      };
    },
    { volumeKg: 0, reps: 0, sets: 0, durationSeconds: 0 },
  );
}

export function sessionVolumeKg(sets: SetEntry[], maxRir?: number): number {
  return sets.reduce((total, set) => {
    if (!isCountableSet(set)) return total;
    if (maxRir != null && set.rir != null && set.rir > maxRir) return total;
    return total + (set.volumeKg ?? 0);
  }, 0);
}
