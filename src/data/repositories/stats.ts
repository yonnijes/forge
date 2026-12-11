import { db } from '@/data/db';
import { aggregateMuscleSets, muscleBalancePercent, type MuscleSetEntry } from '@/domain/effective-sets';
import { plannedSessionsForWeek, type WeekCompletion } from '@/domain/stats';
import type {
  BodyMetric,
  ExerciseSnapshot,
  MuscleGroup,
  PersonalRecord,
  RecordType,
  Routine,
  SessionExercise,
  Settings,
  SetEntry,
} from '@/domain/types';
import { sumVolume } from '@/domain/volume';

export interface WeekRange {
  start: string;
  end: string;
}

export interface WeeklyAggregate extends WeekRange {
  sessions: number;
  durationSeconds: number;
  volumeKg: number;
  sets: number;
  reps: number;
}

function bucketFor(date: string, weeks: WeekRange[]): number {
  return weeks.findIndex((week) => date >= week.start && date <= week.end);
}

export async function weeklyAggregates(weeks: WeekRange[]): Promise<WeeklyAggregate[]> {
  if (weeks.length === 0) return [];
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  if (!first || !last) return [];
  const sessions = await db.sessions
    .where('localDate')
    .between(first.start, last.end, true, true)
    .and((session) => session.status === 'completed')
    .toArray();
  const sets = await db.sets
    .where('localDate')
    .between(first.start, last.end, true, true)
    .and((set) => set.completed && set.kind !== 'warmup')
    .toArray();

  const result: WeeklyAggregate[] = weeks.map((week) => ({
    ...week,
    sessions: 0,
    durationSeconds: 0,
    volumeKg: 0,
    sets: 0,
    reps: 0,
  }));

  for (const session of sessions) {
    const index = bucketFor(session.localDate, weeks);
    const bucket = result[index];
    if (!bucket) continue;
    bucket.sessions += 1;
    bucket.durationSeconds += session.durationSeconds ?? 0;
  }
  for (const set of sets) {
    const index = bucketFor(set.localDate, weeks);
    const bucket = result[index];
    if (!bucket) continue;
    bucket.volumeKg += set.volumeKg ?? 0;
    bucket.sets += 1;
    bucket.reps += set.reps ?? 0;
  }
  return result;
}

export async function weeklyCompletions(
  weeks: WeekRange[],
  routines: Pick<Routine, 'weekdays' | 'archivedAt'>[],
  weekStartsOn: 0 | 1,
): Promise<WeekCompletion[]> {
  const aggregates = await weeklyAggregates(weeks);
  return aggregates.map((week) => {
    const start = new Date(`${week.start}T12:00:00`);
    const weekdays = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day.getDay();
    });
    void weekStartsOn;
    return {
      weekStart: week.start,
      completed: week.sessions,
      planned: plannedSessionsForWeek(routines, weekdays),
    };
  });
}

export async function muscleSetsForRange(
  from: string,
  to: string,
  settings: Pick<Settings, 'effectiveSetMaxRir' | 'secondaryMuscleWeight'>,
): Promise<{ totals: Record<MuscleGroup, number>; balance: Partial<Record<MuscleGroup, number>> }> {
  const sets = await db.sets
    .where('localDate')
    .between(from, to, true, true)
    .and((set) => set.completed)
    .toArray();
  if (sets.length === 0) {
    return {
      totals: aggregateMuscleSets([], settings.effectiveSetMaxRir, settings.secondaryMuscleWeight),
      balance: {},
    };
  }
  const sessionIds = [...new Set(sets.map((set) => set.sessionId))];
  const sessionExercises = await db.sessionExercises
    .where('sessionId')
    .anyOf(sessionIds)
    .toArray();
  const snapshots = new Map<string, ExerciseSnapshot>();
  for (const exercise of sessionExercises) {
    snapshots.set(exercise.id, exercise.exerciseSnapshot);
  }
  const entries: MuscleSetEntry[] = [];
  for (const set of sets) {
    const snapshot = snapshots.get(set.sessionExerciseId);
    if (!snapshot) continue;
    entries.push({ set, snapshot });
  }
  const totals = aggregateMuscleSets(
    entries,
    settings.effectiveSetMaxRir,
    settings.secondaryMuscleWeight,
  );
  return { totals, balance: muscleBalancePercent(totals) };
}

export interface RecentRecordEntry {
  id: string;
  exerciseId: string;
  exerciseName: string;
  type: RecordType;
  value: number;
  achievedAt: string;
  sessionId: string;
  setId: string;
}

export async function recentRecords(days = 30, limit = 8): Promise<RecentRecordEntry[]> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffIso = cutoff.toISOString();
  const sets = await db.sets
    .where('completedAt')
    .above(cutoffIso)
    .and((set) => set.completed && (set.prTypes?.length ?? 0) > 0)
    .toArray();
  const exercises = await db.exercises.bulkGet([...new Set(sets.map((set) => set.exerciseId))]);
  const names = new Map(
    exercises.filter((exercise) => exercise != null).map((exercise) => [exercise.id, exercise.name]),
  );
  const entries: RecentRecordEntry[] = [];
  for (const set of sets) {
    for (const type of set.prTypes ?? []) {
      entries.push({
        id: `${set.id}:${type}`,
        exerciseId: set.exerciseId,
        exerciseName: names.get(set.exerciseId) ?? 'Ejercicio',
        type,
        value: recordValueFor(set, type),
        achievedAt: set.completedAt ?? '',
        sessionId: set.sessionId,
        setId: set.id,
      });
    }
  }
  entries.sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
  return entries.slice(0, limit);
}

export function recordValueFor(set: SetEntry, type: RecordType): number {
  switch (type) {
    case 'max_weight':
      return set.trackingType === 'weighted_bodyweight'
        ? (set.addedWeightKg ?? 0)
        : (set.weightKg ?? 0);
    case 'max_reps':
      return set.reps ?? 0;
    case 'max_set_volume':
      return set.volumeKg ?? 0;
    case 'max_e1rm':
      return set.e1rmKg ?? 0;
    case 'max_duration':
      return set.durationSeconds ?? 0;
  }
}

export async function recordsByExercise(): Promise<Map<string, PersonalRecord[]>> {
  const records = await db.records.toArray();
  const map = new Map<string, PersonalRecord[]>();
  for (const record of records) {
    const list = map.get(record.exerciseId) ?? [];
    list.push(record);
    map.set(record.exerciseId, list);
  }
  return map;
}

export interface SessionSummaryView {
  volumeKg: number;
  sets: number;
  reps: number;
  durationSeconds: number;
  records: RecentRecordEntry[];
}

export async function sessionSummary(sessionId: string): Promise<SessionSummaryView> {
  const [session, sets] = await Promise.all([
    db.sessions.get(sessionId),
    db.sets.where('sessionId').equals(sessionId).toArray(),
  ]);
  const totals = sumVolume(sets.filter((set) => set.completed));
  const exercises = await db.sessionExercises
    .where('sessionId')
    .equals(sessionId)
    .toArray();
  const names = new Map(exercises.map((exercise) => [exercise.id, exercise.exerciseSnapshot.name]));
  const records: RecentRecordEntry[] = [];
  for (const set of sets) {
    for (const type of set.prTypes ?? []) {
      records.push({
        id: `${set.id}:${type}`,
        exerciseId: set.exerciseId,
        exerciseName: names.get(set.sessionExerciseId) ?? 'Ejercicio',
        type,
        value: recordValueFor(set, type),
        achievedAt: set.completedAt ?? '',
        sessionId,
        setId: set.id,
      });
    }
  }
  return {
    volumeKg: totals.volumeKg,
    sets: totals.sets,
    reps: totals.reps,
    durationSeconds: session?.durationSeconds ?? 0,
    records,
  };
}

export async function bodyMetricSeries(): Promise<BodyMetric[]> {
  const rows = await db.bodyMetrics.toArray();
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export async function sessionExercisesFor(sessionId: string): Promise<SessionExercise[]> {
  return db.sessionExercises.where('sessionId').equals(sessionId).sortBy('order');
}
