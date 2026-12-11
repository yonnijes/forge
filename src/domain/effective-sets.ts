import { MUSCLE_GROUPS } from './constants';
import type { ExerciseSnapshot, MuscleGroup, SetEntry } from './types';

export function isEffectiveSet(
  set: Pick<SetEntry, 'completed' | 'kind' | 'rir'>,
  effectiveSetMaxRir: number,
): boolean {
  if (!set.completed) return false;
  if (set.kind === 'warmup') return false;
  if (set.rir != null && set.rir > effectiveSetMaxRir) return false;
  return true;
}

export function muscleCreditsForSet(
  snapshot: Pick<ExerciseSnapshot, 'primaryMuscles' | 'secondaryMuscles'>,
  secondaryMuscleWeight: number,
): Partial<Record<MuscleGroup, number>> {
  const credits: Partial<Record<MuscleGroup, number>> = {};
  for (const muscle of snapshot.primaryMuscles) {
    credits[muscle] = 1;
  }
  for (const muscle of snapshot.secondaryMuscles) {
    if (credits[muscle] == null) {
      credits[muscle] = secondaryMuscleWeight;
    }
  }
  return credits;
}

export interface MuscleSetEntry {
  set: Pick<SetEntry, 'completed' | 'kind' | 'rir'>;
  snapshot: Pick<ExerciseSnapshot, 'primaryMuscles' | 'secondaryMuscles'>;
}

export function emptyMuscleRecord(): Record<MuscleGroup, number> {
  return MUSCLE_GROUPS.reduce(
    (acc, muscle) => {
      acc[muscle] = 0;
      return acc;
    },
    {} as Record<MuscleGroup, number>,
  );
}

export function aggregateMuscleSets(
  entries: MuscleSetEntry[],
  effectiveSetMaxRir: number,
  secondaryMuscleWeight: number,
): Record<MuscleGroup, number> {
  const totals = emptyMuscleRecord();
  for (const entry of entries) {
    if (!isEffectiveSet(entry.set, effectiveSetMaxRir)) continue;
    const credits = muscleCreditsForSet(entry.snapshot, secondaryMuscleWeight);
    for (const muscle of MUSCLE_GROUPS) {
      const credit = credits[muscle];
      if (credit != null) totals[muscle] += credit;
    }
  }
  return totals;
}

export type RangeStatus = 'low' | 'in_range' | 'high' | 'none';

export function rangeStatus(value: number, range?: { min: number; max: number }): RangeStatus {
  if (!range) return 'none';
  if (value < range.min) return 'low';
  if (value > range.max) return 'high';
  return 'in_range';
}

export function roundSets(value: number): number {
  return Math.round(value * 10) / 10;
}

export function muscleBalancePercent(
  totals: Record<MuscleGroup, number>,
): Partial<Record<MuscleGroup, number>> {
  const sum = MUSCLE_GROUPS.reduce((acc, muscle) => acc + totals[muscle], 0);
  if (sum <= 0) return {};
  return MUSCLE_GROUPS.reduce<Partial<Record<MuscleGroup, number>>>((acc, muscle) => {
    if (totals[muscle] > 0) acc[muscle] = (totals[muscle] / sum) * 100;
    return acc;
  }, {});
}
