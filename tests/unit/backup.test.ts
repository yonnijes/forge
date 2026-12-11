import { Blob as NodeBlob } from 'node:buffer';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, getSettings, initializeDatabase, resetAllData } from '@/data/db';
import { buildBackup, buildCsv, mergeSettings } from '@/data/backup/export';
import {
  BackupImportError,
  PasswordRequiredError,
  importBackupFile,
  previewBackupFile,
  readBackupFile,
} from '@/data/backup/import';
import { encryptJson, decryptJson } from '@/lib/crypto';
import { completeSet, getSessionBundle, startSession } from '@/data/repositories/sessions';
import { createRoutine } from '@/data/repositories/routines';
import { upsertBodyMetric } from '@/data/repositories/bodyMetrics';
import { saveBlobAsset } from '@/data/repositories/blobs';
import type { RoutineItem } from '@/domain/types';

const BENCH = 'seed-bench-press';

function item(): RoutineItem {
  return {
    exerciseId: BENCH,
    order: 0,
    sets: 2,
    repsMin: 8,
    repsMax: 12,
    targetWeightKg: 100,
    targetRir: 2,
    restSeconds: 60,
  };
}

function jsonFile(payload: unknown, name = 'backup.json'): File {
  return new File([JSON.stringify(payload)], name, { type: 'application/json' });
}

async function seedData(): Promise<{ sessionId: string }> {
  const routine = await createRoutine({ name: 'Rutina', weekdays: [1], items: [item()] });
  const sessionId = await startSession({ routineId: routine.id });
  const bundle = await getSessionBundle(sessionId);
  await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10, rir: 2 });
  await upsertBodyMetric('2026-01-01', { weightKg: 80, vo2max: 45 });
  return { sessionId };
}

beforeAll(async () => {
  await initializeDatabase();
});

beforeEach(async () => {
  await resetAllData();
});

describe('exportación de respaldo', () => {
  it('construye un respaldo completo sin blobs', async () => {
    await seedData();
    const backup = await buildBackup();
    expect(backup.app).toBe('forge');
    expect(backup.schemaVersion).toBe(1);
    expect(backup.data.sessions.length).toBe(1);
    expect(backup.data.bodyMetrics.length).toBe(1);
    expect(backup.data.blobs).toBeUndefined();
  });

  it('incluye blobs cuando se solicita', async () => {
    await saveBlobAsset(new NodeBlob(['hola'], { type: 'text/plain' }), 'text/plain', 1, 1);
    const backup = await buildBackup(true);
    expect(backup.data.blobs).toHaveLength(1);
    expect(backup.data.blobs?.[0]?.dataUrl).toContain('data:text/plain;base64,');
  });

  it('genera CSV con cabecera y series', async () => {
    await seedData();
    const csv = await buildCsv();
    expect(csv.startsWith('\ufeffsesion_id,fecha,rutina')).toBe(true);
    expect(csv).toContain('Press banca');
    expect(csv).toContain(',si,');
  });

  it('fusiona ajustes según el modo', async () => {
    const current = await getSettings();
    expect(mergeSettings({ units: 'lb' }, current, 'merge').units).toBe('kg');
    expect(mergeSettings({ units: 'lb' }, current, 'replace').units).toBe('lb');
  });
});

describe('lectura y vista previa de respaldos', () => {
  it('lee un respaldo plano y calcula la vista previa', async () => {
    await seedData();
    const backup = await buildBackup();
    const file = jsonFile(backup);
    const { encrypted } = await readBackupFile(file);
    expect(encrypted).toBe(false);

    const { preview } = await previewBackupFile(file);
    expect(preview.counts.sessions).toBe(1);
    expect(preview.counts.bodyMetrics).toBe(1);
    expect(preview.dateRange?.from).toBeTruthy();
  });

  it('exige contraseña para archivos cifrados', async () => {
    await seedData();
    const backup = await buildBackup();
    const envelope = await encryptJson(backup, 'secreto123');
    const file = jsonFile(envelope);

    await expect(previewBackupFile(file)).rejects.toBeInstanceOf(PasswordRequiredError);
    const { preview } = await previewBackupFile(file, 'secreto123');
    expect(preview.encrypted).toBe(true);
    await expect(previewBackupFile(file, 'incorrecta')).rejects.toThrow(
      'Contraseña incorrecta o archivo dañado.',
    );
  });

  it('rechaza JSON inválido, formato desconocido y versiones futuras', async () => {
    await expect(readBackupFile(jsonFile('no-json'))).rejects.toBeInstanceOf(BackupImportError);
    await expect(readBackupFile(new File(['{'], 'roto.json'))).rejects.toBeInstanceOf(
      BackupImportError,
    );
    await expect(readBackupFile(jsonFile({ hola: 1 }))).rejects.toBeInstanceOf(BackupImportError);

    const backup = await buildBackup();
    await expect(readBackupFile(jsonFile({ ...backup, schemaVersion: 99 }))).rejects.toThrow(
      'versión más nueva',
    );
  });
});

describe('importación de respaldos', () => {
  it('reemplaza todos los datos y recalcula récords', async () => {
    await seedData();
    const backup = await buildBackup();
    await resetAllData();
    expect(await db.sessions.count()).toBe(0);

    const result = await importBackupFile(jsonFile(backup), {
      mode: 'replace',
      downloadPreImportBackup: false,
    });
    expect(result.mode).toBe('replace');
    expect(result.preImportBackupDownloaded).toBe(false);
    expect(await db.sessions.count()).toBe(1);
    expect(await db.bodyMetrics.count()).toBe(1);
    expect(await db.records.count()).toBeGreaterThan(0);
  });

  it('combina datos sin borrar lo existente', async () => {
    await seedData();
    const backup = await buildBackup();
    await upsertBodyMetric('2026-02-01', { weightKg: 82 });

    const result = await importBackupFile(jsonFile(backup), {
      mode: 'merge',
      downloadPreImportBackup: false,
    });
    expect(result.mode).toBe('merge');
    expect(await db.bodyMetrics.count()).toBe(2);
    expect((await db.bodyMetrics.where('date').equals('2026-02-01').first())?.weightKg).toBe(82);
  });

  it('convierte sesiones en curso en incompletas al importar', async () => {
    await startSession();
    const backup = await buildBackup();
    backup.data.sessions[0]!.status = 'in_progress';
    await resetAllData();

    await importBackupFile(jsonFile(backup), { mode: 'replace', downloadPreImportBackup: false });
    const imported = await db.sessions.toArray();
    expect(imported[0]?.status).toBe('incomplete');
  });

  it('importa un respaldo cifrado', async () => {
    await seedData();
    const envelope = await encryptJson(await buildBackup(), 'secreto123');
    await resetAllData();
    const result = await importBackupFile(jsonFile(envelope), {
      mode: 'replace',
      password: 'secreto123',
      downloadPreImportBackup: false,
    });
    expect(result.imported.sessions).toBe(1);
    expect(await db.sessions.count()).toBe(1);
  });

  it('importa blobs incluidos en el respaldo', async () => {
    const asset = await saveBlobAsset(new NodeBlob(['imagen'], { type: 'image/png' }), 'image/png');
    const backup = await buildBackup(true);
    await resetAllData();
    await importBackupFile(jsonFile(backup), { mode: 'replace', downloadPreImportBackup: false });
    expect((await db.blobs.get(asset.id))?.mime).toBe('image/png');
  });
});

describe('cifrado de respaldos', () => {
  it('cifra y descifra JSON con AES-GCM', async () => {
    const payload = { hola: 'mundo', numero: 42 };
    const envelope = await encryptJson(payload, 'clave-segura');
    expect(envelope.encrypted).toBe(true);
    expect(await decryptJson(envelope, 'clave-segura')).toEqual(payload);
    await expect(decryptJson(envelope, 'otra-clave')).rejects.toBeDefined();
  });

  it('genera sobres distintos para el mismo contenido', async () => {
    const a = await encryptJson({ a: 1 }, 'clave-segura');
    const b = await encryptJson({ a: 1 }, 'clave-segura');
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.data).not.toBe(b.data);
  });
});
