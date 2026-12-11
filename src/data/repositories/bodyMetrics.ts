import { db } from '@/data/db';
import type { BodyMetric } from '@/domain/types';

export async function listBodyMetrics(): Promise<BodyMetric[]> {
  const rows = await db.bodyMetrics.toArray();
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getBodyMetricByDate(date: string): Promise<BodyMetric | undefined> {
  const rows = await db.bodyMetrics.where('date').equals(date).toArray();
  return rows[0];
}

export async function upsertBodyMetric(
  date: string,
  patch: Partial<Omit<BodyMetric, 'id' | 'date'>>,
): Promise<BodyMetric> {
  const existing = await getBodyMetricByDate(date);
  if (existing) {
    const next: BodyMetric = { ...existing, ...patch };
    await db.bodyMetrics.put(next);
    return next;
  }
  const created: BodyMetric = {
    id: crypto.randomUUID(),
    date,
    ...patch,
  };
  await db.bodyMetrics.add(created);
  return created;
}

export async function setBodyweight(date: string, weightKg: number): Promise<void> {
  await upsertBodyMetric(date, { weightKg: Math.round(weightKg * 100) / 100 });
}

export async function deleteBodyMetric(id: string): Promise<void> {
  await db.bodyMetrics.delete(id);
}

export async function latestWeight(): Promise<{ date: string; weightKg: number } | undefined> {
  const rows = await listBodyMetrics();
  const found = rows.find((metric) => metric.weightKg != null);
  if (!found || found.weightKg == null) return undefined;
  return { date: found.date, weightKg: found.weightKg };
}

export async function latestVo2max(): Promise<
  { date: string; vo2max: number; source?: string } | undefined
> {
  const rows = await listBodyMetrics();
  const found = rows.find((metric) => metric.vo2max != null);
  if (!found || found.vo2max == null) return undefined;
  return { date: found.date, vo2max: found.vo2max, source: found.vo2maxSource };
}

export async function latestRestingHeartRate(): Promise<
  { date: string; restingHeartRate: number } | undefined
> {
  const rows = await listBodyMetrics();
  const found = rows.find((metric) => metric.restingHeartRate != null);
  if (!found || found.restingHeartRate == null) return undefined;
  return { date: found.date, restingHeartRate: found.restingHeartRate };
}

export async function bodyMetricHistory(days = 365): Promise<BodyMetric[]> {
  const rows = await listBodyMetrics();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  return rows.filter((metric) => metric.date >= cutoffIso).reverse();
}

export async function applyHealthRecords(
  records: { date: string; weightKg?: number; vo2max?: number; restingHeartRate?: number }[],
): Promise<number> {
  let applied = 0;
  for (const record of records) {
    const patch: Partial<BodyMetric> = {};
    if (record.weightKg != null) patch.weightKg = record.weightKg;
    if (record.vo2max != null) {
      patch.vo2max = record.vo2max;
      patch.vo2maxSource = 'apple_health';
    }
    if (record.restingHeartRate != null) patch.restingHeartRate = record.restingHeartRate;
    if (Object.keys(patch).length === 0) continue;
    await upsertBodyMetric(record.date, patch);
    applied += 1;
  }
  return applied;
}
