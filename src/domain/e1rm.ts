import type { E1rmFormula } from './types';

export interface E1rmInput {
  weightKg?: number | null;
  reps?: number | null;
  rir?: number | null;
  formula: E1rmFormula;
  /** El spec permite usar repeticiones efectivas (reps + RIR). */
  useRir?: boolean;
}

export interface E1rmResult {
  valueKg: number;
  effectiveReps: number;
  lowAccuracy: boolean;
  formula: E1rmFormula;
}

export function epley1RM(weightKg: number, reps: number): number | undefined {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps < 1) {
    return undefined;
  }
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function brzycki1RM(weightKg: number, reps: number): number | undefined {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps < 1) {
    return undefined;
  }
  if (reps === 1) return weightKg;
  if (reps >= 37) return undefined;
  return (weightKg * 36) / (37 - reps);
}

export function estimateE1rm(input: E1rmInput): E1rmResult | undefined {
  const { weightKg, reps, rir, formula, useRir = false } = input;
  if (weightKg == null || reps == null) return undefined;
  if (!Number.isFinite(weightKg) || weightKg <= 0) return undefined;
  if (!Number.isFinite(reps) || reps < 1) return undefined;

  const effectiveReps = reps === 1 ? 1 : reps + (useRir && rir != null && rir > 0 ? rir : 0);
  const valueKg =
    formula === 'brzycki'
      ? brzycki1RM(weightKg, effectiveReps)
      : epley1RM(weightKg, effectiveReps);

  if (valueKg == null) return undefined;

  return {
    valueKg,
    effectiveReps,
    lowAccuracy: reps > 12,
    formula,
  };
}

export function lowAccuracyLabel(reps: number | undefined): string | undefined {
  return reps != null && reps > 12 ? 'baja precisión' : undefined;
}
