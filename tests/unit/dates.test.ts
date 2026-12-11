import { describe, expect, it } from 'vitest';
import {
  daysBetweenLocal,
  formatClock,
  formatDateHuman,
  formatDateShort,
  formatDurationHuman,
  formatMonth,
  formatWeekday,
  isSameLocalDay,
  localISODate,
  monthKey,
  parseLocalDate,
  relativeDayLabel,
  startOfToday,
  weekKey,
  weekRange,
  weeksBetween,
  weekStartsOn,
} from '@/domain/dates';

describe('fechas', () => {
  it('serializa fechas locales sin desfase de zona', () => {
    expect(localISODate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });

  it('parsea un ISO local a mediodía', () => {
    const date = parseLocalDate('2026-01-05');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(0);
    expect(date.getDate()).toBe(5);
    expect(date.getHours()).toBe(12);
    expect(Number.isNaN(parseLocalDate('nope').getTime())).toBe(true);
  });

  it('acepta timestamps ISO completos y respeta el día local', () => {
    const iso = '2026-01-05T23:30:00-03:00';
    const expected = new Date(iso);
    const date = parseLocalDate(iso);
    expect(date.getFullYear()).toBe(expected.getFullYear());
    expect(date.getMonth()).toBe(expected.getMonth());
    expect(date.getDate()).toBe(expected.getDate());
    expect(date.getHours()).toBe(12);

    const utc = '2026-01-06T02:30:00.000Z';
    const expectedUtc = new Date(utc);
    const parsedUtc = parseLocalDate(utc);
    expect(parsedUtc.getFullYear()).toBe(expectedUtc.getFullYear());
    expect(parsedUtc.getMonth()).toBe(expectedUtc.getMonth());
    expect(parsedUtc.getDate()).toBe(expectedUtc.getDate());
  });

  it('no lanza con fechas vacías o inválidas', () => {
    expect(formatDateHuman('')).toBe('—');
    expect(formatDateShort('no-es-fecha')).toBe('—');
    expect(formatMonth('2026-00-00')).toBe('—');
    expect(formatWeekday(new Date(Number.NaN))).toBe('—');
    expect(relativeDayLabel('')).toBe('—');
    expect(relativeDayLabel('no-es-fecha')).toBe('—');
    expect(monthKey('')).toBe('');
    expect(Number.isNaN(daysBetweenLocal('', '2026-01-05'))).toBe(true);
    expect(isSameLocalDay('', '2026-01-05')).toBe(false);
  });

  it('etiqueta sesiones y récords guardados con ISO', () => {
    const nowIso = new Date().toISOString();
    expect(() => relativeDayLabel(nowIso)).not.toThrow();
    expect(relativeDayLabel(nowIso)).toBe('Hoy');
    expect(() => formatDateHuman(nowIso, 'd MMM yyyy')).not.toThrow();
  });

  it('calcula el inicio de semana con lunes o domingo', () => {
    const wednesday = new Date(2026, 0, 7);
    expect(localISODate(weekStartsOn(wednesday, 1))).toBe('2026-01-05');
    expect(localISODate(weekStartsOn(wednesday, 0))).toBe('2026-01-04');
  });

  it('construye el rango de siete días', () => {
    const range = weekRange(new Date(2026, 0, 7), 1);
    expect(localISODate(range.start)).toBe('2026-01-05');
    expect(localISODate(range.end)).toBe('2026-01-11');
    expect(range.days).toHaveLength(7);
  });

  it('genera claves de semana', () => {
    expect(weekKey(new Date(2026, 0, 7), 1)).toBe('2026-01-05');
  });

  it('lista semanas entre dos fechas', () => {
    const weeks = weeksBetween(new Date(2026, 0, 5), new Date(2026, 0, 20), 1);
    expect(weeks).toHaveLength(3);
    expect(localISODate(weeks[0] as Date)).toBe('2026-01-05');
    expect(localISODate(weeks[2] as Date)).toBe('2026-01-19');
    expect(weeksBetween(new Date(2026, 0, 5), new Date(2026, 0, 5), 1)).toHaveLength(1);
  });

  it('formatea fechas en español', () => {
    expect(formatDateHuman('2026-01-05')).toMatch(/lun/);
    expect(formatDateShort('2026-01-05')).toBe('5 ene');
    expect(formatMonth('2026-01-05')).toBe('enero de 2026');
    expect(formatWeekday(new Date(2026, 0, 5))).toBe('lunes');
  });

  it('compara días locales', () => {
    expect(isSameLocalDay('2026-01-05', new Date(2026, 0, 5, 23))).toBe(true);
    expect(isSameLocalDay('2026-01-05', '2026-01-06')).toBe(false);
  });

  it('formatea relojes y duraciones', () => {
    expect(formatClock(59)).toBe('0:59');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3661)).toBe('1:01:01');
    expect(formatClock(-5)).toBe('0:00');
    expect(formatDurationHuman(20)).toBe('20 s');
    expect(formatDurationHuman(90)).toBe('2 min');
    expect(formatDurationHuman(3660)).toBe('1 h 01 min');
  });

  it('calcula días entre fechas locales', () => {
    expect(daysBetweenLocal('2026-01-10', '2026-01-05')).toBe(5);
    expect(daysBetweenLocal(new Date(2026, 0, 1), '2026-01-05')).toBe(-4);
  });

  it('etiqueta fechas relativas', () => {
    expect(relativeDayLabel(new Date())).toBe('Hoy');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    expect(relativeDayLabel(yesterday)).toBe('Ayer');
    const threeDays = new Date();
    threeDays.setDate(threeDays.getDate() - 3);
    expect(relativeDayLabel(threeDays)).toBe('Hace 3 días');
    expect(relativeDayLabel('2020-01-01')).toBe(formatDateHuman('2020-01-01'));
  });

  it('devuelve hoy al mediodía y la clave de mes', () => {
    expect(startOfToday().getHours()).toBe(12);
    expect(monthKey('2026-01-05')).toBe('2026-01');
  });
});
