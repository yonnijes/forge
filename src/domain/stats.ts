import type { Routine } from './types';

export interface WeekCompletion {
  weekStart: string;
  completed: number;
  planned: number;
}

export function adherencePct(completed: number, planned: number): number | undefined {
  if (planned <= 0) return undefined;
  return Math.min(100, (completed / planned) * 100);
}

export function streakWeeks(weeks: WeekCompletion[], thresholdPct: number): number {
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i -= 1) {
    const week = weeks[i];
    if (!week) continue;
    if (week.planned <= 0) continue;
    const pct = (week.completed / week.planned) * 100;
    if (pct >= thresholdPct) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

/** Cuenta las sesiones planificadas de la semana según los días asignados a cada rutina. */
export function plannedSessionsForWeek(
  routines: Pick<Routine, 'weekdays' | 'archivedAt'>[],
  weekdays: number[],
): number {
  const active = routines.filter((routine) => !routine.archivedAt);
  let planned = 0;
  for (const weekday of weekdays) {
    planned += active.filter((routine) => routine.weekdays.includes(weekday)).length;
  }
  return planned;
}

export function deltaValue(
  current: number | undefined,
  previous: number | undefined,
): { absolute: number; percent?: number } | undefined {
  if (current == null || previous == null) return undefined;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return undefined;
  const absolute = current - previous;
  const percent = previous !== 0 ? (absolute / previous) * 100 : undefined;
  return { absolute, percent };
}

export function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((acc, value) => acc + value, 0) / values.length;
}

export function trendDirection(
  current: number | undefined,
  previous: number | undefined,
): 'up' | 'down' | 'flat' | undefined {
  const delta = deltaValue(current, previous);
  if (!delta) return undefined;
  const epsilon = 0.0001;
  if (delta.absolute > epsilon) return 'up';
  if (delta.absolute < -epsilon) return 'down';
  return 'flat';
}
