import { db, getSettings, nowIso, saveSettings } from '@/data/db';
import { localISODate } from '@/domain/dates';
import type { BlobAsset, Settings } from '@/domain/types';
import { encryptJson } from '@/lib/crypto';
import type { BackupFile } from './schema';
import { CURRENT_SCHEMA_VERSION } from './schema';

export interface ExportOptions {
  password?: string;
  includeBlobs?: boolean;
  share?: boolean;
}

export interface ExportResult {
  filename: string;
  status: 'shared' | 'downloaded' | 'cancelled';
}

export async function buildBackup(includeBlobs = false): Promise<BackupFile> {
  const [
    exercises,
    routines,
    sessions,
    sessionExercises,
    sets,
    records,
    mesocycles,
    bodyMetrics,
    settings,
    progressionOverrides,
    blobs,
  ] = await Promise.all([
    db.exercises.toArray(),
    db.routines.toArray(),
    db.sessions.toArray(),
    db.sessionExercises.toArray(),
    db.sets.toArray(),
    db.records.toArray(),
    db.mesocycles.toArray(),
    db.bodyMetrics.toArray(),
    getSettings(),
    db.progressionOverrides.toArray(),
    includeBlobs ? db.blobs.toArray() : Promise.resolve([] as BlobAsset[]),
  ]);

  const data: BackupFile['data'] = {
    exercises,
    routines,
    sessions,
    sessionExercises,
    sets,
    records,
    mesocycles,
    bodyMetrics,
    settings,
    progressionOverrides,
  };

  if (includeBlobs && blobs.length > 0) {
    data.blobs = await Promise.all(blobs.map(blobToPayload));
  }

  return {
    app: 'forge',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: nowIso(),
    data,
  };
}

async function blobToPayload(asset: BlobAsset): Promise<{
  id: string;
  mime: string;
  dataUrl: string;
}> {
  const buffer = await asset.blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return {
    id: asset.id,
    mime: asset.mime,
    dataUrl: `data:${asset.mime};base64,${btoa(binary)}`,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title = filename,
): Promise<ExportResult['status']> {
  const file = new File([blob], filename, { type: blob.type || 'application/json' });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'cancelled';
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

export async function exportBackup(options: ExportOptions = {}): Promise<ExportResult> {
  const backup = await buildBackup(options.includeBlobs ?? false);
  const date = localISODate();
  let blob: Blob;
  let filename: string;
  if (options.password) {
    const envelope = await encryptJson(backup, options.password);
    blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
    filename = `forge-backup-${date}.encrypted.json`;
  } else {
    blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    filename = `forge-backup-${date}.json`;
  }
  const status =
    options.share === false
      ? (downloadBlob(blob, filename), 'downloaded')
      : await shareOrDownload(blob, filename, `Respaldo Forge ${date}`);
  if (status !== 'cancelled') {
    await saveSettings({ lastBackupAt: nowIso() });
  }
  return { filename, status };
}

export async function buildCsv(): Promise<string> {
  const [sessions, sessionExercises, sets, exercises] = await Promise.all([
    db.sessions.toArray(),
    db.sessionExercises.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
  ]);
  const sessionMap = new Map(sessions.map((session) => [session.id, session]));
  const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const sessionExerciseMap = new Map(
    sessionExercises.map((exercise) => [exercise.id, exercise]),
  );

  const header = [
    'sesion_id',
    'fecha',
    'rutina',
    'ejercicio',
    'serie',
    'tipo',
    'peso_kg',
    'lastre_kg',
    'asistencia_kg',
    'reps',
    'duracion_s',
    'rir',
    'volumen_kg',
    'e1rm_kg',
    'completada',
    'notas',
  ];
  const lines = [header.join(',')];

  const escape = (value: string | number | undefined): string => {
    if (value == null) return '';
    const text = String(value);
    if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };

  const ordered = [...sets].sort((a, b) => {
    const dateA = sessionMap.get(a.sessionId)?.startedAt ?? '';
    const dateB = sessionMap.get(b.sessionId)?.startedAt ?? '';
    return dateA.localeCompare(dateB) || a.order - b.order;
  });

  for (const set of ordered) {
    const session = sessionMap.get(set.sessionId);
    const sessionExercise = sessionExerciseMap.get(set.sessionExerciseId);
    const name =
      sessionExercise?.exerciseSnapshot.name ??
      exerciseMap.get(set.exerciseId)?.name ??
      'Ejercicio';
    lines.push(
      [
        set.sessionId,
        session?.localDate ?? set.localDate,
        session?.routineNameSnapshot ?? '',
        name,
        set.order + 1,
        set.kind,
        set.weightKg,
        set.addedWeightKg,
        set.assistanceKg,
        set.reps,
        set.durationSeconds,
        set.rir,
        set.volumeKg,
        set.e1rmKg,
        set.completed ? 'si' : 'no',
        set.notes,
      ]
        .map(escape)
        .join(','),
    );
  }

  return `\ufeff${lines.join('\n')}`;
}

export async function exportCsv(): Promise<ExportResult> {
  const csv = await buildCsv();
  const filename = `forge-sesiones-${localISODate()}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const status = await shareOrDownload(blob, filename, 'Sesiones Forge');
  return { filename, status };
}

export function mergeSettings(
  imported: Partial<Settings> | undefined,
  current: Settings,
  mode: 'replace' | 'merge',
): Settings {
  if (mode === 'merge') {
    return { ...current, id: 'singleton' };
  }
  return {
    ...current,
    ...imported,
    id: 'singleton',
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}
