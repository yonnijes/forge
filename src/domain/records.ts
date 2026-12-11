import { estimateE1rm } from './e1rm';
import type {
  ExerciseSnapshot,
  E1rmFormula,
  PersonalRecord,
  RecordType,
  SetEntry,
} from './types';
import { isCountableSet, resolveSetLoadKg, setVolumeKg } from './volume';

export interface RecordContext {
  bodyweightKg?: number;
  formula: E1rmFormula;
  useRir?: boolean;
}

export interface RecordCandidate {
  exerciseId: string;
  type: RecordType;
  value: number;
  setId: string;
  sessionId: string;
  achievedAt: string;
}

export function recordCandidatesForSet(
  set: SetEntry,
  snapshot: Pick<ExerciseSnapshot, 'trackingType'>,
  ctx: RecordContext,
): RecordCandidate[] {
  if (!isCountableSet(set)) return [];
  const achievedAt = set.completedAt ?? new Date().toISOString();
  const candidates: RecordCandidate[] = [];
  const push = (type: RecordType, value: number | undefined) => {
    if (value != null && Number.isFinite(value) && value > 0) {
      candidates.push({
        exerciseId: set.exerciseId,
        type,
        value,
        setId: set.id,
        sessionId: set.sessionId,
        achievedAt,
      });
    }
  };

  const { trackingType } = snapshot;
  if (trackingType === 'weight_reps' || trackingType === 'weighted_bodyweight') {
    push('max_weight', trackingType === 'weighted_bodyweight' ? set.addedWeightKg : set.weightKg);
  }
  if (
    trackingType === 'bodyweight_reps' ||
    trackingType === 'weighted_bodyweight' ||
    trackingType === 'assisted' ||
    trackingType === 'reps_time'
  ) {
    push('max_reps', set.reps);
  }
  push('max_set_volume', setVolumeKg(set, { trackingType, ...ctx }));
  if (trackingType === 'timed' || trackingType === 'reps_time') {
    push('max_duration', set.durationSeconds);
  }

  const load = resolveSetLoadKg(set, {
    trackingType,
    bodyweightKg: ctx.bodyweightKg,
  });
  const e1rm = estimateE1rm({
    weightKg: load,
    reps: set.reps,
    rir: set.rir,
    formula: ctx.formula,
    useRir: ctx.useRir,
  });
  push('max_e1rm', e1rm?.valueKg);

  return candidates;
}

export function bestByType(candidates: RecordCandidate[]): Map<RecordType, RecordCandidate> {
  const best = new Map<RecordType, RecordCandidate>();
  for (const candidate of candidates) {
    const current = best.get(candidate.type);
    if (!current || candidate.value > current.value) {
      best.set(candidate.type, candidate);
    }
  }
  return best;
}

export function newRecordsForSet(
  set: SetEntry,
  snapshot: Pick<ExerciseSnapshot, 'trackingType'>,
  existing: PersonalRecord[],
  ctx: RecordContext,
): RecordCandidate[] {
  const existingByType = new Map(existing.map((record) => [record.type, record]));
  return recordCandidatesForSet(set, snapshot, ctx).filter((candidate) => {
    const current = existingByType.get(candidate.type);
    return !current || candidate.value > current.value;
  });
}

export function recordsFromHistory(
  exerciseId: string,
  sets: SetEntry[],
  snapshot: Pick<ExerciseSnapshot, 'trackingType'>,
  ctx: RecordContext,
): PersonalRecord[] {
  const candidates = sets.flatMap((set) => recordCandidatesForSet(set, snapshot, ctx));
  const best = bestByType(candidates);
  return [...best.values()].map((candidate) => ({
    id: recordId(exerciseId, candidate.type),
    exerciseId,
    type: candidate.type,
    value: candidate.value,
    setId: candidate.setId,
    sessionId: candidate.sessionId,
    achievedAt: candidate.achievedAt,
  }));
}

export function recordId(exerciseId: string, type: RecordType): string {
  return `${exerciseId}:${type}`;
}

export const RECORD_LABELS: Record<RecordType, string> = {
  max_weight: 'Mayor peso',
  max_reps: 'Más repeticiones',
  max_set_volume: 'Mayor volumen de serie',
  max_e1rm: 'Mayor 1RM estimado',
  max_duration: 'Mayor duración',
};
