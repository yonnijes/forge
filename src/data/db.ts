import Dexie, { type Table } from 'dexie';
import { defaultSettings } from '@/domain/constants';
import type {
  BlobAsset,
  BodyMetric,
  Exercise,
  Mesocycle,
  PersonalRecord,
  ProgressionOverride,
  Routine,
  Session,
  SessionExercise,
  SessionState,
  SetEntry,
  Settings,
} from '@/domain/types';
import { buildSeedExercises } from './seed/exercises';

export const CURRENT_SEED_VERSION = 1;

export class ForgeDB extends Dexie {
  exercises!: Table<Exercise, string>;
  routines!: Table<Routine, string>;
  sessions!: Table<Session, string>;
  sessionExercises!: Table<SessionExercise, string>;
  sets!: Table<SetEntry, string>;
  records!: Table<PersonalRecord, string>;
  mesocycles!: Table<Mesocycle, string>;
  bodyMetrics!: Table<BodyMetric, string>;
  blobs!: Table<BlobAsset, string>;
  settings!: Table<Settings, string>;
  sessionState!: Table<SessionState, string>;
  progressionOverrides!: Table<ProgressionOverride, string>;

  constructor(name = 'forge') {
    super(name);
    this.version(1).stores({
      exercises: 'id, nameNormalized, movementPattern, isFavorite, archivedAt, trackingType',
      routines: 'id, archivedAt, updatedAt',
      sessions: 'id, status, startedAt, routineId, mesocycleId, localDate',
      sessionExercises: 'id, sessionId, exerciseId, [sessionId+order]',
      sets: 'id, sessionId, sessionExerciseId, exerciseId, completedAt, localDate, [exerciseId+completedAt], [sessionId+order], [sessionExerciseId+order]',
      records: 'id, exerciseId, type, [exerciseId+type]',
      mesocycles: 'id, active, startDate',
      bodyMetrics: 'id, date',
      blobs: 'id',
      settings: 'id',
      sessionState: 'id',
      progressionOverrides: 'id, exerciseId, routineId, createdAt',
    });
  }
}

export const db = new ForgeDB();

let initPromise: Promise<void> | null = null;

async function doInitialize(): Promise<void> {
  await db.open();
  await db.transaction('rw', db.settings, db.exercises, async () => {
    const existing = await db.settings.get('singleton');
    if (!existing) {
      await db.settings.put(defaultSettings());
    }
    const settings = (await db.settings.get('singleton')) ?? defaultSettings();
    const seedVersion = settings.seedVersion ?? 0;
    const count = await db.exercises.count();
    if (count === 0 || seedVersion < CURRENT_SEED_VERSION) {
      const currentIds = new Set((await db.exercises.toArray()).map((exercise) => exercise.id));
      const seeds = buildSeedExercises().filter((exercise) => !currentIds.has(exercise.id));
      if (seeds.length > 0) await db.exercises.bulkPut(seeds);
      await db.settings.update('singleton', { seedVersion: CURRENT_SEED_VERSION });
    }
  });
}

export function initializeDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = doInitialize().catch((error: unknown) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('singleton')) ?? defaultSettings();
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next: Settings = { ...current, ...patch, id: 'singleton' };
  await db.settings.put(next);
  return next;
}

export async function latestBodyweightKg(upToDate?: string): Promise<number | undefined> {
  const metrics = await db.bodyMetrics.orderBy('date').reverse().toArray();
  for (const metric of metrics) {
    if (metric.weightKg == null) continue;
    if (upToDate && metric.date > upToDate) continue;
    return metric.weightKg;
  }
  return undefined;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Borra todos los datos y vuelve a dejar la biblioteca base. */
export async function resetAllData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }
  });
  await db.settings.put(defaultSettings());
  await db.exercises.bulkPut(buildSeedExercises());
  await db.settings.update('singleton', { seedVersion: CURRENT_SEED_VERSION });
}
