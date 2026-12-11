import { formatClock } from '@/domain/dates';
import type { PlannedTargets, RecordType, SetEntry, TrackingType, Units } from '@/domain/types';
import { formatNumber, formatVolume, formatWeight } from '@/domain/units';
import type { RangeStatus } from '@/domain/effective-sets';

export function formatRecordValue(type: RecordType, value: number, units: Units): string {
  switch (type) {
    case 'max_weight':
      return formatWeight(value, units);
    case 'max_reps':
      return `${formatNumber(value, 0)} reps`;
    case 'max_set_volume':
      return formatVolume(value, units);
    case 'max_e1rm':
      return formatWeight(value, units);
    case 'max_duration':
      return formatClock(value);
  }
}

export function formatSetValues(set: SetEntry, units: Units): string {
  const rir = set.rir != null ? ` @${set.rir}` : '';
  switch (set.trackingType) {
    case 'weight_reps':
      return `${set.weightKg != null ? formatWeight(set.weightKg, units) : '—'} × ${set.reps ?? 0}${rir}`;
    case 'bodyweight_reps':
      return `${set.reps ?? 0} reps${rir}`;
    case 'weighted_bodyweight':
      return `+${set.addedWeightKg != null ? formatWeight(set.addedWeightKg, units) : '0 kg'} × ${set.reps ?? 0}${rir}`;
    case 'assisted':
      return `−${set.assistanceKg != null ? formatWeight(set.assistanceKg, units) : '0 kg'} × ${set.reps ?? 0}${rir}`;
    case 'timed':
      return formatClock(set.durationSeconds ?? 0);
    case 'reps_time':
      return `${set.reps ?? 0} reps + ${formatClock(set.durationSeconds ?? 0)}`;
  }
}

export function formatPlanned(
  planned: PlannedTargets,
  trackingType: TrackingType,
  units: Units,
): string {
  const parts: string[] = [];
  parts.push(`${planned.sets} series`);
  if (trackingType === 'timed') {
    parts.push(planned.targetDurationSeconds ? formatClock(planned.targetDurationSeconds) : 'tiempo');
  } else if (planned.repsMin != null && planned.repsMax != null) {
    parts.push(
      planned.repsMin === planned.repsMax
        ? `${planned.repsMin} reps`
        : `${planned.repsMin}–${planned.repsMax} reps`,
    );
  }
  if (
    planned.targetWeightKg != null &&
    (trackingType === 'weight_reps' || trackingType === 'weighted_bodyweight')
  ) {
    parts.push(formatWeight(planned.targetWeightKg, units));
  }
  if (planned.targetRir != null) parts.push(`RIR ${planned.targetRir}`);
  if (planned.restSeconds > 0) parts.push(`${planned.restSeconds} s descanso`);
  return parts.join(' · ');
}

export function rangeStatusLabel(status: RangeStatus): string {
  switch (status) {
    case 'low':
      return 'Bajo el rango';
    case 'in_range':
      return 'En rango';
    case 'high':
      return 'Sobre el rango';
    case 'none':
      return 'Sin objetivo';
  }
}

export function muscleSetsText(value: number): string {
  return `${formatNumber(value, 1)} series`;
}

export function percentText(value: number | undefined): string {
  if (value == null) return '—';
  return `${formatNumber(value, 0)} %`;
}
