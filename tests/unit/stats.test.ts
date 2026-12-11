import { describe, expect, it } from 'vitest';
import {
  adherencePct,
  average,
  deltaValue,
  plannedSessionsForWeek,
  streakWeeks,
  trendDirection,
} from '@/domain/stats';

describe('estadísticas', () => {
  it('calcula adherencia limitada a 100', () => {
    expect(adherencePct(3, 4)).toBe(75);
    expect(adherencePct(5, 4)).toBe(100);
    expect(adherencePct(1, 0)).toBeUndefined();
  });

  it('calcula racha de semanas consecutivas', () => {
    const weeks = [
      { weekStart: '2026-01-05', completed: 0, planned: 3 },
      { weekStart: '2026-01-12', completed: 2, planned: 3 },
      { weekStart: '2026-01-19', completed: 3, planned: 3 },
      { weekStart: '2026-01-26', completed: 0, planned: 0 },
      { weekStart: '2026-02-02', completed: 2, planned: 2 },
    ];
    expect(streakWeeks(weeks, 80)).toBe(2);
    expect(streakWeeks([], 80)).toBe(0);
  });

  it('cuenta sesiones planificadas por día de rutina', () => {
    const routines = [
      { weekdays: [1, 3], archivedAt: undefined },
      { weekdays: [3, 5], archivedAt: undefined },
      { weekdays: [3], archivedAt: '2026-01-01' },
    ];
    expect(plannedSessionsForWeek(routines, [1, 3, 5])).toBe(4);
    expect(plannedSessionsForWeek(routines, [2])).toBe(0);
  });

  it('calcula delta absoluto y porcentual', () => {
    expect(deltaValue(110, 100)).toEqual({ absolute: 10, percent: 10 });
    expect(deltaValue(90, 100)).toEqual({ absolute: -10, percent: -10 });
    expect(deltaValue(1, 0)).toEqual({ absolute: 1, percent: undefined });
    expect(deltaValue(undefined, 100)).toBeUndefined();
    expect(deltaValue(Number.NaN, 100)).toBeUndefined();
  });

  it('calcula promedios', () => {
    expect(average([1, 2, 3])).toBe(2);
    expect(average([])).toBeUndefined();
  });

  it('determina la dirección de una tendencia', () => {
    expect(trendDirection(110, 100)).toBe('up');
    expect(trendDirection(90, 100)).toBe('down');
    expect(trendDirection(100, 100)).toBe('flat');
    expect(trendDirection(undefined, 100)).toBeUndefined();
  });
});
