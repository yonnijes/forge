import { differenceInCalendarDays } from 'date-fns';
import { parseLocalDate } from './dates';
import type {
  Mesocycle,
  MesocycleWeek,
  PlannedTargets,
  RoutineItem,
} from './types';

export const WEEK_TYPE_LABELS: Record<MesocycleWeek['type'], string> = {
  accumulation: 'Acumulación',
  intensification: 'Intensificación',
  deload: 'Descarga',
};

export function mesocycleWeekIndex(mesocycle: Mesocycle, date: Date): number | null {
  const start = parseLocalDate(mesocycle.startDate);
  const diff = differenceInCalendarDays(date, start);
  if (diff < 0) return null;
  const index = Math.floor(diff / 7);
  if (index >= mesocycle.weeks.length) return null;
  return index;
}

export function getMesocycleWeek(mesocycle: Mesocycle, date: Date): MesocycleWeek | null {
  const index = mesocycleWeekIndex(mesocycle, date);
  if (index == null) return null;
  return mesocycle.weeks[index] ?? null;
}

export function phaseText(week: MesocycleWeek): string {
  if (week.summaryText) return week.summaryText;
  switch (week.type) {
    case 'accumulation':
      return 'Esta semana sumas volumen con cargas moderadas.';
    case 'intensification':
      return 'Esta semana suben las cargas y bajan las repeticiones.';
    case 'deload':
      return 'Semana de recuperación: menos volumen y carga. Una meseta planificada no es un estancamiento.';
  }
}

export function isDeloadWeek(week: MesocycleWeek | null | undefined): boolean {
  return week?.type === 'deload';
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Aplica los parámetros de la semana del mesociclo a un objetivo de rutina. */
export function applyWeekToTarget(
  target: PlannedTargets,
  week: MesocycleWeek,
): PlannedTargets {
  const repsMin = week.repsMin ?? target.repsMin;
  const repsMax = week.repsMax ?? target.repsMax;
  const targetWeightKg =
    target.targetWeightKg != null
      ? Math.round(target.targetWeightKg * week.loadFactor * 4) / 4
      : undefined;
  const sets =
    week.volumeFactor !== 1
      ? clamp(Math.round(target.sets * week.volumeFactor), 1, 12)
      : target.sets;

  return {
    ...target,
    sets,
    repsMin,
    repsMax,
    targetWeightKg,
    targetRir: week.targetRir ?? target.targetRir,
    targetDurationSeconds: target.targetDurationSeconds,
  };
}

export function applyWeekToRoutineItem(item: RoutineItem, week: MesocycleWeek): RoutineItem {
  const adjusted = applyWeekToTarget(item, week);
  return {
    ...item,
    sets: adjusted.sets,
    repsMin: adjusted.repsMin ?? item.repsMin,
    repsMax: adjusted.repsMax ?? item.repsMax,
    targetWeightKg: adjusted.targetWeightKg,
    targetRir: adjusted.targetRir,
  };
}

export function mesocycleProgress(mesocycle: Mesocycle, date: Date): number {
  const index = mesocycleWeekIndex(mesocycle, date);
  if (index == null) return date < parseLocalDate(mesocycle.startDate) ? 0 : 1;
  return (index + 1) / mesocycle.weeks.length;
}
