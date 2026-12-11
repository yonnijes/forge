import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  startOfWeek,
} from 'date-fns';
import { es } from 'date-fns/locale';

export function localISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Convierte a una fecha local a mediodía. Acepta tanto `YYYY-MM-DD` como un
 * timestamp ISO completo (p. ej. `startedAt`/`achievedAt` guardados con
 * `toISOString()`). Para las fechas sin hora evita el desfase de zona que
 * produce `new Date('YYYY-MM-DD')` (interpretado como UTC).
 */
export function parseLocalDate(value: string): Date {
  if (DATE_ONLY.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return new Date(Number.NaN);
    return new Date(year, month - 1, day, 12, 0, 0, 0);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date(Number.NaN);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
}

function toDate(value: Date | string): Date {
  return typeof value === 'string' ? parseLocalDate(value) : value;
}

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

export function weekStartsOn(date: Date, weekStartsOnDay: 0 | 1 = 1): Date {
  return startOfWeek(date, { weekStartsOn: weekStartsOnDay });
}

export function weekRange(
  date: Date,
  weekStartsOnDay: 0 | 1 = 1,
): { start: Date; end: Date; days: Date[] } {
  const start = weekStartsOn(date, weekStartsOnDay);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { start, end: addDays(start, 6), days };
}

export function weekKey(date: Date, weekStartsOnDay: 0 | 1 = 1): string {
  return localISODate(weekStartsOn(date, weekStartsOnDay));
}

export function weeksBetween(start: Date, end: Date, weekStartsOnDay: 0 | 1 = 1): Date[] {
  const first = weekStartsOn(start, weekStartsOnDay);
  const last = weekStartsOn(end, weekStartsOnDay);
  const count = Math.max(1, differenceInCalendarDays(last, first) / 7 + 1);
  return Array.from({ length: Math.ceil(count) }, (_, i) => addDays(first, i * 7));
}

export function formatDateHuman(value: Date | string, pattern = "EEE d 'de' MMM"): string {
  const date = toDate(value);
  if (!isValidDate(date)) return '—';
  return format(date, pattern, { locale: es });
}

export function formatDateShort(value: Date | string): string {
  return formatDateHuman(value, 'd MMM');
}

export function formatMonth(value: Date | string): string {
  return formatDateHuman(value, "MMMM 'de' yyyy");
}

export function formatWeekday(value: Date): string {
  if (!isValidDate(value)) return '—';
  return format(value, 'EEEE', { locale: es });
}

export function isSameLocalDay(a: Date | string, b: Date | string): boolean {
  const dateA = toDate(a);
  const dateB = toDate(b);
  if (!isValidDate(dateA) || !isValidDate(dateB)) return false;
  return isSameDay(dateA, dateB);
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${`${minutes}`.padStart(2, '0')}:${`${seconds}`.padStart(2, '0')}`;
  }
  return `${minutes}:${`${seconds}`.padStart(2, '0')}`;
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.round((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours} h ${`${minutes}`.padStart(2, '0')} min`;
  }
  if (minutes > 0) return `${minutes} min`;
  return `${safe} s`;
}

export function daysBetweenLocal(a: Date | string, b: Date | string): number {
  const dateA = toDate(a);
  const dateB = toDate(b);
  return differenceInCalendarDays(dateA, dateB);
}

export function relativeDayLabel(value: Date | string): string {
  const date = toDate(value);
  if (!isValidDate(date)) return '—';
  const days = differenceInCalendarDays(new Date(), date);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days > 1 && days < 7) return `Hace ${days} días`;
  return formatDateHuman(date);
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
}

export function monthKey(value: Date | string): string {
  const date = toDate(value);
  if (!isValidDate(date)) return '';
  return format(date, 'yyyy-MM');
}
