import { differenceInYears } from 'date-fns';
import { parseLocalDate } from './dates';
import type { Settings } from './types';

export function tanakaMaxHr(age: number): number {
  return 208 - 0.7 * age;
}

export function ageFromBirthDate(birthDate: string | undefined, today = new Date()): number | undefined {
  if (!birthDate) return undefined;
  const birth = parseLocalDate(birthDate);
  if (Number.isNaN(birth.getTime())) return undefined;
  const age = differenceInYears(today, birth);
  return age >= 0 && age < 130 ? age : undefined;
}

export interface MaxHrSettingsLike {
  maxHeartRate?: number;
  birthDate?: string;
}

export function maxHeartRate(
  settings: Pick<Settings, 'maxHeartRate' | 'birthDate'>,
  today = new Date(),
): number | undefined {
  if (settings.maxHeartRate != null && settings.maxHeartRate > 0) {
    return settings.maxHeartRate;
  }
  const age = ageFromBirthDate(settings.birthDate, today);
  if (age == null) return undefined;
  return tanakaMaxHr(age);
}

export function percentHr(avgHeartRate: number, maxHr: number): number | undefined {
  if (!Number.isFinite(avgHeartRate) || !Number.isFinite(maxHr) || maxHr <= 0) return undefined;
  return (avgHeartRate / maxHr) * 100;
}

export type HrZoneKey = 'suave' | 'moderada' | 'alta' | 'muy_alta';

export interface HrZone {
  key: HrZoneKey;
  label: string;
}

export function hrZone(percent: number | undefined): HrZone | undefined {
  if (percent == null || !Number.isFinite(percent)) return undefined;
  if (percent < 60) return { key: 'suave', label: 'Suave' };
  if (percent < 70) return { key: 'moderada', label: 'Moderada' };
  if (percent < 80) return { key: 'alta', label: 'Alta' };
  return { key: 'muy_alta', label: 'Muy alta' };
}

export function heartRateSummary(
  avgHeartRate: number | undefined,
  settings: Pick<Settings, 'maxHeartRate' | 'birthDate'>,
): { percent?: number; zone?: HrZone; maxHr?: number } {
  const maxHr = maxHeartRate(settings);
  if (avgHeartRate == null || maxHr == null) return { maxHr };
  const percent = percentHr(avgHeartRate, maxHr);
  return { percent, zone: hrZone(percent), maxHr };
}
