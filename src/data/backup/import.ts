import { db, getSettings, nowIso } from '@/data/db';
import { bestByType, recordCandidatesForSet, recordId } from '@/domain/records';
import type {
  BlobAsset,
  BodyMetric,
  PersonalRecord,
  Session,
  SetEntry,
  Settings,
} from '@/domain/types';
import { decryptJson } from '@/lib/crypto';
import { buildBackup, downloadBlob, mergeSettings } from './export';
import {
  backupSchema,
  CURRENT_SCHEMA_VERSION,
  encryptedBackupSchema,
  type BackupFile,
} from './schema';

export class BackupImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupImportError';
  }
}

export class PasswordRequiredError extends BackupImportError {
  constructor() {
    super('Este respaldo está cifrado. Ingresa la contraseña para continuar.');
    this.name = 'PasswordRequiredError';
  }
}

export interface BackupPreview {
  encrypted: boolean;
  schemaVersion: number;
  exportedAt: string;
  counts: {
    exercises: number;
    routines: number;
    sessions: number;
    sets: number;
    bodyMetrics: number;
  };
  dateRange?: { from: string; to: string };
}

export async function readBackupFile(
  file: File,
  password?: string,
): Promise<{ backup: BackupFile; encrypted: boolean }> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new BackupImportError('El archivo no es un JSON válido.');
  }

  const encrypted = encryptedBackupSchema.safeParse(raw);
  if (encrypted.success) {
    if (!password) throw new PasswordRequiredError();
    try {
      raw = await decryptJson(encrypted.data, password);
    } catch {
      throw new BackupImportError('Contraseña incorrecta o archivo dañado.');
    }
  }

  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new BackupImportError(
      `El respaldo no tiene el formato esperado${issue ? `: ${issue.path.join('.')} ${issue.message}` : '.'}`,
    );
  }

  if (parsed.data.schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new BackupImportError(
      'Este respaldo fue creado por una versión más nueva de Forge. Actualiza la app antes de importarlo.',
    );
  }

  return { backup: parsed.data, encrypted: encrypted.success };
}

export async function previewBackupFile(
  file: File,
  password?: string,
): Promise<{ preview: BackupPreview }> {
  const { backup, encrypted } = await readBackupFile(file, password);
  const dates = backup.data.sessions
    .map((session) => session.localDate)
    .filter(Boolean)
    .sort();
  return {
    preview: {
      encrypted,
      schemaVersion: backup.schemaVersion,
      exportedAt: backup.exportedAt,
      counts: {
        exercises: backup.data.exercises.length,
        routines: backup.data.routines.length,
        sessions: backup.data.sessions.length,
        sets: backup.data.sets.length,
        bodyMetrics: backup.data.bodyMetrics.length,
      },
      dateRange:
        dates.length > 0 ? { from: dates[0] as string, to: dates[dates.length - 1] as string } : undefined,
    },
  };
}

export interface ImportOptions {
  mode: 'replace' | 'merge';
  password?: string;
  /** Descarga un respaldo del estado actual antes de reemplazar. */
  downloadPreImportBackup?: boolean;
}

export interface ImportResult {
  mode: 'replace' | 'merge';
  imported: BackupPreview['counts'];
  preImportBackupDownloaded: boolean;
}

export async function importBackupFile(
  file: File,
  options: ImportOptions,
): Promise<ImportResult> {
  const { backup } = await readBackupFile(file, options.password);
  let preImportBackupDownloaded = false;

  if (options.mode === 'replace' && options.downloadPreImportBackup !== false) {
    const current = await buildBackup(false);
    downloadBlob(
      new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' }),
      `forge-backup-pre-import-${new Date().toISOString().slice(0, 10)}.json`,
    );
    preImportBackupDownloaded = true;
  }

  const importedBlobs = await Promise.all(
    (backup.data.blobs ?? []).map(payloadToAsset),
  );
  const normalizedSessions = backup.data.sessions.map((session) => ({
    ...session,
    status: session.status === 'in_progress' ? ('incomplete' as const) : session.status,
    updatedAt: session.status === 'in_progress' ? nowIso() : session.updatedAt,
  }));

  const imported = {
    exercises: backup.data.exercises,
    routines: backup.data.routines,
    sessions: normalizedSessions,
    sessionExercises: backup.data.sessionExercises,
    sets: backup.data.sets,
    mesocycles: backup.data.mesocycles,
    bodyMetrics: backup.data.bodyMetrics,
    progressionOverrides: backup.data.progressionOverrides ?? [],
  };

  const currentSettings = await getSettings();

  await db.transaction(
    'rw',
    [
      db.exercises,
      db.routines,
      db.sessions,
      db.sessionExercises,
      db.sets,
      db.records,
      db.mesocycles,
      db.bodyMetrics,
      db.progressionOverrides,
      db.blobs,
      db.settings,
      db.sessionState,
    ],
    async () => {
      if (options.mode === 'replace') {
        await Promise.all([
          db.exercises.clear(),
          db.routines.clear(),
          db.sessions.clear(),
          db.sessionExercises.clear(),
          db.sets.clear(),
          db.records.clear(),
          db.mesocycles.clear(),
          db.bodyMetrics.clear(),
          db.progressionOverrides.clear(),
          db.blobs.clear(),
          db.sessionState.clear(),
        ]);
        await db.exercises.bulkPut(imported.exercises);
        await db.routines.bulkPut(imported.routines);
        await db.sessions.bulkPut(imported.sessions);
        await db.sessionExercises.bulkPut(imported.sessionExercises);
        await db.sets.bulkPut(imported.sets);
        await db.mesocycles.bulkPut(imported.mesocycles);
        await db.bodyMetrics.bulkPut(imported.bodyMetrics);
        await db.progressionOverrides.bulkPut(imported.progressionOverrides);
        if (importedBlobs.length > 0) await db.blobs.bulkPut(importedBlobs);
        const settings = mergeSettings(backup.data.settings, currentSettings, 'replace');
        await db.settings.put(settings);
      } else {
        await mergeEntities(imported, importedBlobs);
        await db.settings.put({ ...currentSettings, id: 'singleton' });
      }

      // Los récords siempre se derivan del historial: nunca se confía en el archivo.
      const allSets = await db.sets.toArray();
      const settings = await db.settings.get('singleton');
      const metrics = await db.bodyMetrics.toArray();
      const bodyweight = latestWeightFrom(metrics);
      const records = deriveRecords(allSets, settings ?? currentSettings, bodyweight);
      await db.records.clear();
      if (records.length > 0) await db.records.bulkPut(records);
    },
  );

  return {
    mode: options.mode,
    imported: {
      exercises: imported.exercises.length,
      routines: imported.routines.length,
      sessions: imported.sessions.length,
      sets: imported.sets.length,
      bodyMetrics: imported.bodyMetrics.length,
    },
    preImportBackupDownloaded,
  };
}

async function mergeEntities(
  imported: {
    exercises: BackupFile['data']['exercises'];
    routines: BackupFile['data']['routines'];
    sessions: Session[];
    sessionExercises: BackupFile['data']['sessionExercises'];
    sets: SetEntry[];
    mesocycles: BackupFile['data']['mesocycles'];
    bodyMetrics: BodyMetric[];
    progressionOverrides: NonNullable<BackupFile['data']['progressionOverrides']>;
  },
  importedBlobs: BlobAsset[],
): Promise<void> {
  const [exercises, routines, sessions, sessionExercises, sets, mesocycles, bodyMetrics, overrides] =
    await Promise.all([
      db.exercises.toArray(),
      db.routines.toArray(),
      db.sessions.toArray(),
      db.sessionExercises.toArray(),
      db.sets.toArray(),
      db.mesocycles.toArray(),
      db.bodyMetrics.toArray(),
      db.progressionOverrides.toArray(),
    ]);

  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

  const exerciseMap = byId(exercises);
  const exercisesToPut = imported.exercises.filter((incoming) => {
    const existing = exerciseMap.get(incoming.id);
    return !existing || incoming.updatedAt > existing.updatedAt;
  });
  if (exercisesToPut.length > 0) await db.exercises.bulkPut(exercisesToPut);

  const routineMap = byId(routines);
  const routinesToPut = imported.routines.filter((incoming) => {
    const existing = routineMap.get(incoming.id);
    return !existing || incoming.updatedAt > existing.updatedAt;
  });
  if (routinesToPut.length > 0) await db.routines.bulkPut(routinesToPut);

  const sessionMap = byId(sessions);
  const sessionsToPut = imported.sessions.filter((incoming) => {
    const existing = sessionMap.get(incoming.id);
    return !existing || incoming.updatedAt > existing.updatedAt;
  });
  if (sessionsToPut.length > 0) await db.sessions.bulkPut(sessionsToPut);

  const exerciseMap2 = byId(sessionExercises);
  const sessionExercisesToPut = imported.sessionExercises.filter(
    (incoming) => !exerciseMap2.has(incoming.id),
  );
  if (sessionExercisesToPut.length > 0) {
    await db.sessionExercises.bulkPut(sessionExercisesToPut);
  }

  const setMap = byId(sets);
  const setsToPut = imported.sets.filter((incoming) => {
    const existing = setMap.get(incoming.id);
    if (!existing) return true;
    const incomingAt = incoming.completedAt ?? '';
    const existingAt = existing.completedAt ?? '';
    return incomingAt > existingAt;
  });
  if (setsToPut.length > 0) await db.sets.bulkPut(setsToPut);

  const mesocycleMap = byId(mesocycles);
  const mesocyclesToPut = imported.mesocycles.filter((incoming) => {
    const existing = mesocycleMap.get(incoming.id);
    return !existing || incoming.createdAt > existing.createdAt;
  });
  if (mesocyclesToPut.length > 0) await db.mesocycles.bulkPut(mesocyclesToPut);

  const metricsByDate = new Map(bodyMetrics.map((metric) => [metric.date, metric]));
  for (const incoming of imported.bodyMetrics) {
    const existing = metricsByDate.get(incoming.date);
    if (!existing) {
      await db.bodyMetrics.put(incoming);
      continue;
    }
    await db.bodyMetrics.put({
      id: existing.id,
      date: existing.date,
      weightKg: incoming.weightKg ?? existing.weightKg,
      measurements: incoming.measurements
        ? { ...existing.measurements, ...incoming.measurements }
        : existing.measurements,
      vo2max: incoming.vo2max ?? existing.vo2max,
      vo2maxSource: incoming.vo2maxSource ?? existing.vo2maxSource,
      restingHeartRate: incoming.restingHeartRate ?? existing.restingHeartRate,
    });
  }

  const overrideMap = byId(overrides);
  const overridesToPut = imported.progressionOverrides.filter((incoming) => {
    const existing = overrideMap.get(incoming.id);
    return !existing || incoming.createdAt > existing.createdAt;
  });
  if (overridesToPut.length > 0) await db.progressionOverrides.bulkPut(overridesToPut);

  const blobIds = new Set((await db.blobs.toArray()).map((blob) => blob.id));
  const blobsToPut = importedBlobs.filter((blob) => !blobIds.has(blob.id));
  if (blobsToPut.length > 0) await db.blobs.bulkPut(blobsToPut);
}

function latestWeightFrom(metrics: BodyMetric[]): number | undefined {
  const sorted = [...metrics].sort((a, b) => b.date.localeCompare(a.date));
  return sorted.find((metric) => metric.weightKg != null)?.weightKg;
}

function deriveRecords(
  sets: SetEntry[],
  settings: Settings,
  bodyweightKg?: number,
): PersonalRecord[] {
  const byExercise = new Map<string, SetEntry[]>();
  for (const set of sets) {
    if (!set.completed || set.kind === 'warmup') continue;
    const list = byExercise.get(set.exerciseId) ?? [];
    list.push(set);
    byExercise.set(set.exerciseId, list);
  }
  const records: PersonalRecord[] = [];
  for (const [exerciseId, exerciseSets] of byExercise) {
    const candidates = exerciseSets.flatMap((set) =>
      recordCandidatesForSet(
        set,
        { trackingType: set.trackingType },
        {
          bodyweightKg,
          formula: settings.e1rmFormula,
          useRir: settings.useRirForE1rm,
        },
      ),
    );
    for (const candidate of bestByType(candidates).values()) {
      records.push({
        id: recordId(candidate.exerciseId, candidate.type),
        exerciseId,
        type: candidate.type,
        value: candidate.value,
        setId: candidate.setId,
        sessionId: candidate.sessionId,
        achievedAt: candidate.achievedAt,
      });
    }
  }
  return records;
}

async function payloadToAsset(payload: {
  id: string;
  mime: string;
  dataUrl: string;
}): Promise<BlobAsset> {
  const response = await fetch(payload.dataUrl);
  const blob = await response.blob();
  return {
    id: payload.id,
    blob,
    mime: payload.mime,
    createdAt: nowIso(),
  };
}
