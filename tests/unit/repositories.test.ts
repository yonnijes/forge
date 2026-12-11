import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, getSettings, initializeDatabase, latestBodyweightKg, resetAllData, saveSettings } from '@/data/db';
import {
  createExercise,
  deleteOrArchiveExercise,
  exerciseHasHistory,
  getExercise,
  getExerciseRecords,
  getExerciseSets,
  getExercisesByIds,
  listExercises,
  setExerciseArchived,
  toggleFavorite,
  updateExercise,
} from '@/data/repositories/exercises';
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  importRoutineTemplate,
  listRoutines,
  normalizeItems,
  routineToTemplate,
  routinesForWeekday,
  setRoutineArchived,
  updateRoutine,
} from '@/data/repositories/routines';
import {
  addExerciseToSession,
  addSet,
  adjustRestTimer,
  applyProgressionToSession,
  clearRestTimer,
  completeSet,
  countExerciseSessions,
  deleteSession,
  discardSession,
  finishSession,
  getActiveSession,
  getExerciseHistory,
  getLastResultForExercise,
  getSessionBundle,
  listSessions,
  recalcAllRecords,
  recalcRecordsForExercise,
  removeExerciseFromSession,
  removeSet,
  replaceExerciseInSession,
  restoreSessionExercise,
  restoreSet,
  saveRestTimer,
  sessionTotalsForIds,
  setWakeLockWanted,
  startSession,
  uncompleteSet,
  updateSessionDate,
  updateSessionExerciseNotes,
  updateSessionMeta,
  updateSetValues,
} from '@/data/repositories/sessions';
import {
  applyHealthRecords,
  bodyMetricHistory,
  deleteBodyMetric,
  getBodyMetricByDate,
  latestRestingHeartRate,
  latestVo2max,
  latestWeight,
  listBodyMetrics,
  setBodyweight,
  upsertBodyMetric,
} from '@/data/repositories/bodyMetrics';
import {
  createNewMesocycle,
  deleteMesocycle,
  getActiveMesocycle,
  getMesocycle,
  listMesocycles,
  saveMesocycle,
  setActiveMesocycle,
} from '@/data/repositories/mesocycles';
import {
  bodyMetricSeries,
  muscleSetsForRange,
  recentRecords,
  recordValueFor,
  recordsByExercise,
  sessionExercisesFor,
  sessionSummary,
  weeklyAggregates,
  weeklyCompletions,
} from '@/data/repositories/stats';
import { localISODate } from '@/domain/dates';
import type { RoutineItem } from '@/domain/types';

const BENCH = 'seed-bench-press';
const SQUAT = 'seed-back-squat';

function item(patch: Partial<RoutineItem> = {}): RoutineItem {
  return {
    exerciseId: BENCH,
    order: 0,
    sets: 2,
    repsMin: 8,
    repsMax: 12,
    targetWeightKg: 100,
    targetRir: 2,
    restSeconds: 60,
    ...patch,
  };
}

beforeAll(async () => {
  await initializeDatabase();
});

beforeEach(async () => {
  await resetAllData();
});

describe('base de datos y ajustes', () => {
  it('inicializa ajustes y biblioteca base', async () => {
    const settings = await getSettings();
    expect(settings.id).toBe('singleton');
    expect(settings.units).toBe('kg');
    expect(await db.exercises.count()).toBeGreaterThan(50);
  });

  it('guarda ajustes parciales sin perder el resto', async () => {
    const next = await saveSettings({ units: 'lb', restSound: false });
    expect(next.units).toBe('lb');
    expect(next.restSound).toBe(false);
    expect(next.e1rmFormula).toBe('epley');
    expect(await getSettings()).toMatchObject({ units: 'lb', restSound: false });
  });

  it('obtiene el último peso corporal hasta una fecha', async () => {
    await setBodyweight('2026-01-01', 80);
    await setBodyweight('2026-02-01', 82);
    expect(await latestBodyweightKg()).toBe(82);
    expect(await latestBodyweightKg('2026-01-15')).toBe(80);
  });
});

describe('repositorio de ejercicios', () => {
  it('crea, filtra y actualiza ejercicios', async () => {
    const created = await createExercise({
      name: 'Remo inventado',
      primaryMuscles: ['upper_back'],
      secondaryMuscles: ['upper_back', 'biceps'],
      equipment: ['cable'],
      movementPattern: 'pull',
      trackingType: 'weight_reps',
      isFavorite: true,
    });
    expect(created.isCustom).toBe(true);
    expect(created.secondaryMuscles).toEqual(['biceps']);
    expect(created.nameNormalized).toBe('remo inventado');

    expect(await getExercise(created.id)).toBeDefined();
    expect((await getExercisesByIds([created.id, 'nope'])).size).toBe(1);

    const byQuery = await listExercises({ query: 'remo', favoritesOnly: true });
    expect(byQuery.map((exercise) => exercise.id)).toContain(created.id);
    expect(
      (await listExercises({ muscle: 'upper_back', equipment: 'cable', pattern: 'pull' })).map(
        (exercise) => exercise.id,
      ),
    ).toContain(created.id);
    expect(await listExercises({ query: 'no-existe-xyz' })).toHaveLength(0);

    const updated = await updateExercise(created.id, {
      name: 'Remo actualizado',
      primaryMuscles: ['biceps'],
    });
    expect(updated.nameNormalized).toBe('remo actualizado');
    expect(updated.secondaryMuscles).toEqual([]);
    await expect(updateExercise('nope', { name: 'X' })).rejects.toThrow('Ejercicio no encontrado');
  });

  it('marca favoritos, archiva y decide entre borrar y archivar', async () => {
    const exercise = await createExercise({
      name: 'Ejercicio temporal',
      primaryMuscles: ['abs'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
      movementPattern: 'core',
      trackingType: 'bodyweight_reps',
    });
    await toggleFavorite(exercise.id);
    expect((await getExercise(exercise.id))?.isFavorite).toBe(true);
    await setExerciseArchived(exercise.id, true);
    expect((await getExercise(exercise.id))?.archivedAt).toBeDefined();
    expect((await listExercises()).some((row) => row.id === exercise.id)).toBe(false);
    expect((await listExercises({ includeArchived: true })).some((row) => row.id === exercise.id)).toBe(
      true,
    );
    expect(await deleteOrArchiveExercise(exercise.id)).toBe('deleted');
    expect(await getExercise(exercise.id)).toBeUndefined();
  });

  it('archiva en vez de borrar cuando hay historial', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    const bundle = await getSessionBundle(sessionId);
    const first = bundle?.sets[0];
    await completeSet(first!.id, { weightKg: 100, reps: 10 });
    expect(await exerciseHasHistory(BENCH)).toBe(true);
    expect(await deleteOrArchiveExercise(BENCH)).toBe('archived');
    expect((await getExercise(BENCH))?.archivedAt).toBeDefined();
  });

  it('expone récords e historial de series', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10, rir: 2 });
    expect((await getExerciseRecords(BENCH)).length).toBeGreaterThan(0);
    const history = await getExerciseSets(BENCH);
    expect(history[0]?.set.completed).toBe(true);
    expect(history[0]?.date).toBeTruthy();
  });
});

describe('repositorio de rutinas', () => {
  it('crea, actualiza, duplica y archiva rutinas', async () => {
    const routine = await createRoutine({
      name: 'Full body',
      weekdays: [1, 3],
      items: [item({ order: 5, sets: 2.4, repsMin: 5.4, repsMax: 3, restSeconds: -2 })],
    });
    expect(routine.items[0]).toMatchObject({
      order: 0,
      sets: 2,
      repsMin: 5,
      repsMax: 5.4,
      restSeconds: 0,
    });

    const updated = await updateRoutine(routine.id, {
      name: 'Full body 2',
      weekdays: [2],
      items: [item(), item({ exerciseId: SQUAT, order: 1 })],
    });
    expect(updated.name).toBe('Full body 2');
    expect(updated.items.map((row) => row.order)).toEqual([0, 1]);
    await expect(
      updateRoutine('nope', { name: 'X', weekdays: [], items: [] }),
    ).rejects.toThrow('Rutina no encontrada');

    const copy = await duplicateRoutine(routine.id);
    expect(copy.name).toBe('Full body 2 (copia)');
    expect(copy.id).not.toBe(routine.id);

    await setRoutineArchived(routine.id, true);
    expect((await listRoutines()).some((row) => row.id === routine.id)).toBe(false);
    expect((await listRoutines(true)).some((row) => row.id === routine.id)).toBe(true);
    expect((await listRoutines(true)).map((row) => row.name)).toEqual(
      [...(await listRoutines(true))].map((row) => row.name).sort((a, b) => a.localeCompare(b, 'es')),
    );

    await deleteRoutine(copy.id);
    await expect(duplicateRoutine('nope')).rejects.toThrow('Rutina no encontrada');
    expect(await getRoutine(copy.id)).toBeUndefined();
  });

  it('normaliza ítems y busca rutinas por día', async () => {
    expect(normalizeItems([item({ order: 9, sets: 0, repsMin: 10, repsMax: 8 })])[0]).toMatchObject({
      order: 0,
      sets: 1,
      repsMin: 10,
      repsMax: 10,
    });

    await createRoutine({ name: 'Lunes', weekdays: [1], items: [item()] });
    expect(await routinesForWeekday(1)).toHaveLength(1);
    expect(await routinesForWeekday(2)).toHaveLength(0);
  });

  it('exporta e importa plantillas reutilizando ejercicios por nombre', async () => {
    const routine = await createRoutine({ name: 'Plantilla', weekdays: [4], items: [item()] });
    const exercise = await getExercise(BENCH);
    const template = routineToTemplate(routine, [exercise!]);
    expect(template.app).toBe('forge');

    const imported = await importRoutineTemplate(template);
    expect(imported.name).toBe('Plantilla');
    expect(imported.items[0]?.exerciseId).toBe(BENCH);
  });
});

describe('ciclo de vida de sesiones', () => {
  it('inicia una sesión desde una rutina y precarga series', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    expect(await startSession()).toBe(sessionId);

    const active = await getActiveSession();
    expect(active?.session.id).toBe(sessionId);
    expect(active?.exercises).toHaveLength(1);
    expect(active?.sets).toHaveLength(2);
    expect(active?.sets[0]).toMatchObject({
      weightKg: 100,
      reps: 8,
      rir: 2,
      completed: false,
    });
  });

  it('agrega ejercicios y series, completa y recalcula récords', async () => {
    const sessionId = await startSession();
    const sessionExerciseId = await addExerciseToSession(sessionId, BENCH);
    let bundle = await getSessionBundle(sessionId);
    expect(bundle?.sets).toHaveLength(3);

    const extra = await addSet(sessionExerciseId);
    expect(extra.order).toBe(3);
    bundle = await getSessionBundle(sessionId);
    expect(bundle?.sets).toHaveLength(4);

    const set = bundle!.sets[0]!;
    const result = await completeSet(set.id, { weightKg: 100, reps: 10, rir: 2 });
    expect(result.set.volumeKg).toBe(1000);
    expect(result.newRecords.length).toBeGreaterThan(0);
    expect(result.restEndsAt).toBeGreaterThan(Date.now());

    const state = await db.sessionState.get('active');
    expect(state?.restSetId).toBe(set.id);
    expect(state?.currentSessionExerciseId).toBe(sessionExerciseId);

    const last = await getLastResultForExercise(BENCH);
    expect(last?.sets).toHaveLength(1);
    expect(await countExerciseSessions(BENCH)).toBe(1);
    expect(await countExerciseSessions(BENCH, sessionId)).toBe(0);
  });

  it('actualiza valores, descompleta y restaura series', async () => {
    const sessionId = await startSession();
    const sessionExerciseId = await addExerciseToSession(sessionId, BENCH);
    const bundle = await getSessionBundle(sessionId);
    const set = bundle!.sets[0]!;
    await completeSet(set.id, { weightKg: 100, reps: 10, rir: 2 });
    await updateSetValues(set.id, { weightKg: 110, reps: 8, rir: 1 });
    let stored = await db.sets.get(set.id);
    expect(stored?.volumeKg).toBe(880);
    expect((await getExerciseRecords(BENCH)).find((r) => r.type === 'max_weight')?.value).toBe(110);

    await updateSetValues(set.id, { weightKg: 110, reps: 8, kind: 'warmup' });
    stored = await db.sets.get(set.id);
    expect(stored?.kind).toBe('warmup');

    await uncompleteSet(set.id);
    stored = await db.sets.get(set.id);
    expect(stored?.completed).toBe(false);
    expect(stored?.prTypes).toEqual([]);

    const removed = await removeSet(set.id);
    expect(removed?.id).toBe(set.id);
    expect(await removeSet('nope')).toBeNull();
    await restoreSet({ ...removed!, completed: true, volumeKg: 1000, kind: 'normal' });
    expect((await db.sets.get(set.id))?.completed).toBe(true);

    await updateSessionExerciseNotes(sessionExerciseId, 'Nota');
    expect((await db.sessionExercises.get(sessionExerciseId))?.notes).toBe('Nota');
  });

  it('reemplaza ejercicios sin series completadas y restaura ejercicios', async () => {
    const sessionId = await startSession();
    const sessionExerciseId = await addExerciseToSession(sessionId, BENCH);
    const removed = await db.sessionExercises.get(sessionExerciseId);
    const removedSets = await db.sets.where('sessionExerciseId').equals(sessionExerciseId).toArray();

    await removeExerciseFromSession(sessionExerciseId);
    expect(await db.sessionExercises.get(sessionExerciseId)).toBeUndefined();
    await restoreSessionExercise(removed!, removedSets);
    expect(await db.sessionExercises.get(sessionExerciseId)).toBeDefined();

    await replaceExerciseInSession(sessionExerciseId, SQUAT);
    const replaced = await db.sessionExercises.get(sessionExerciseId);
    expect(replaced?.exerciseId).toBe(SQUAT);
    expect(replaced?.exerciseSnapshot.name).toContain('Sentadilla');

    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 5, rir: 2 });
    await expect(replaceExerciseInSession(sessionExerciseId, BENCH)).rejects.toThrow(
      'No se puede reemplazar un ejercicio con series completadas',
    );
    await expect(replaceExerciseInSession(sessionExerciseId, 'nope')).rejects.toThrow(
      'No se puede reemplazar',
    );
    await expect(addExerciseToSession('nope', BENCH)).rejects.toThrow('La sesión no está en curso');
  });

  it('aplica progresión a las series pendientes y guarda override', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10 });
    await applyProgressionToSession(bundle!.exercises[0]!.id, 105, routine.id);

    const updated = await getSessionBundle(sessionId);
    expect(updated?.exercises[0]?.planned.targetWeightKg).toBe(105);
    const pending = updated?.sets.filter((set) => !set.completed) ?? [];
    expect(pending.every((set) => set.weightKg === 105)).toBe(true);
    expect(await db.progressionOverrides.count()).toBe(1);
  });

  it('gestiona temporizador y wake lock', async () => {
    await startSession();
    await saveRestTimer(Date.now() + 60_000, 60, 'set-1');
    expect((await db.sessionState.get('active'))?.restEndsAt).toBeGreaterThan(Date.now());
    await adjustRestTimer(30);
    expect((await db.sessionState.get('active'))?.restSeconds).toBeGreaterThan(60);
    await clearRestTimer();
    expect((await db.sessionState.get('active'))?.restEndsAt).toBeUndefined();
    await setWakeLockWanted(false);
    expect((await db.sessionState.get('active'))?.wakeLockWanted).toBe(false);
  });

  it('finaliza, edita metadatos y fechas', async () => {
    const sessionId = await startSession();
    const finished = await finishSession(sessionId);
    expect(finished?.session.status).toBe('completed');
    expect(finished?.session.durationSeconds).toBeGreaterThanOrEqual(0);
    expect(await getActiveSession()).toBeNull();

    await updateSessionMeta(sessionId, { notes: 'Buena sesión', avgHeartRate: 140 });
    await updateSessionDate(sessionId, '2026-01-02', '2026-01-02T10:00:00.000Z');
    const updated = await db.sessions.get(sessionId);
    expect(updated).toMatchObject({
      notes: 'Buena sesión',
      avgHeartRate: 140,
      localDate: '2026-01-02',
    });
    await expect(updateSessionDate('nope', '2026-01-02')).rejects.toThrow('Sesión no encontrada');
  });

  it('lista sesiones, calcula totales e historial', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10 });
    await finishSession(sessionId);

    const sessions = await listSessions({ status: 'completed' });
    expect(sessions.map((session) => session.id)).toContain(sessionId);
    expect(await listSessions({ routineId: routine.id })).toHaveLength(1);
    expect(await listSessions({ exerciseId: BENCH })).toHaveLength(1);
    expect(await listSessions({ from: '2000-01-01', to: '2999-01-01' })).toHaveLength(1);
    expect(await listSessions({ limit: 1 })).toHaveLength(1);

    const totals = await sessionTotalsForIds([sessionId, 'nope']);
    expect(totals.get(sessionId)).toMatchObject({ volumeKg: 1000, sets: 1, reps: 10 });

    const history = await getExerciseHistory(BENCH);
    expect(history[0]?.bestE1rmKg).toBeGreaterThan(100);
    expect(history[0]?.topWeightKg).toBe(100);
  });

  it('borra y descarta sesiones recalculando récords', async () => {
    const sessionId = await startSession();
    const sessionExerciseId = await addExerciseToSession(sessionId, BENCH);
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10 });
    expect(await db.records.count()).toBeGreaterThan(0);

    await deleteSession(sessionId);
    expect(await db.sessions.get(sessionId)).toBeUndefined();
    expect(await db.sets.where('sessionId').equals(sessionId).count()).toBe(0);
    expect(await db.records.count()).toBe(0);
    expect(await db.sessionExercises.get(sessionExerciseId)).toBeUndefined();

    const other = await startSession();
    await discardSession(other);
    expect(await db.sessions.get(other)).toBeUndefined();
  });

  it('recalcula todos los récords desde el historial', async () => {
    const sessionId = await startSession();
    await addExerciseToSession(sessionId, BENCH);
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10 });
    await db.records.clear();
    await recalcAllRecords();
    expect(await db.records.count()).toBeGreaterThan(0);

    await db.records.clear();
    await recalcRecordsForExercise(BENCH);
    expect(await db.records.count()).toBeGreaterThan(0);
  });
});

describe('mediciones corporales', () => {
  it('hace upsert por fecha y expone últimos valores', async () => {
    await upsertBodyMetric('2026-01-01', { weightKg: 80, vo2max: 45 });
    await upsertBodyMetric('2026-01-01', { restingHeartRate: 55 });
    await setBodyweight('2026-01-02', 81.234);

    const first = await getBodyMetricByDate('2026-01-01');
    expect(first).toMatchObject({ weightKg: 80, vo2max: 45, restingHeartRate: 55 });
    expect((await getBodyMetricByDate('2026-01-02'))?.weightKg).toBe(81.23);

    expect((await latestWeight())?.weightKg).toBe(81.23);
    expect((await latestVo2max())?.vo2max).toBe(45);
    expect((await latestRestingHeartRate())?.restingHeartRate).toBe(55);

    const history = await bodyMetricHistory(3650);
    expect(history[0]?.date).toBe('2026-01-01');
    expect(history[history.length - 1]?.date).toBe('2026-01-02');
    expect((await listBodyMetrics()).length).toBe(2);
    expect((await bodyMetricSeries()).map((metric) => metric.date)).toEqual([
      '2026-01-01',
      '2026-01-02',
    ]);

    await deleteBodyMetric(first!.id);
    expect(await getBodyMetricByDate('2026-01-01')).toBeUndefined();
  });

  it('importa registros de salud conservando otros campos', async () => {
    await upsertBodyMetric('2026-01-01', { measurements: { waistCm: 80 } });
    const applied = await applyHealthRecords([
      { date: '2026-01-01', weightKg: 80.5, vo2max: 46, restingHeartRate: 54 },
      { date: '2026-01-02' },
    ]);
    expect(applied).toBe(1);
    const metric = await getBodyMetricByDate('2026-01-01');
    expect(metric).toMatchObject({
      weightKg: 80.5,
      vo2max: 46,
      vo2maxSource: 'apple_health',
      restingHeartRate: 54,
      measurements: { waistCm: 80 },
    });
    expect(await getBodyMetricByDate('2026-01-02')).toBeUndefined();
  });
});

describe('mesociclos', () => {
  it('crea, activa, guarda y elimina mesociclos', async () => {
    const first = await createNewMesocycle('Bloque 1', '2026-01-05');
    const second = await createNewMesocycle('Bloque 2', '2026-02-02');
    expect(first).toBeDefined();
    expect((await getActiveMesocycle())?.id).toBe(second.id);

    await setActiveMesocycle(first.id);
    expect((await getActiveMesocycle())?.id).toBe(first.id);
    expect(await getMesocycle(first.id)).toBeDefined();

    const modified = { ...first, name: 'Bloque editado', active: true };
    await saveMesocycle(modified);
    expect((await getMesocycle(first.id))?.name).toBe('Bloque editado');

    await deleteMesocycle(first.id);
    expect(await getMesocycle(first.id)).toBeUndefined();
    expect((await listMesocycles()).map((meso) => meso.id)).toContain(second.id);
  });
});

describe('estadísticas', () => {
  it('agrega semanas, adherencia y volumen muscular', async () => {
    const routine = await createRoutine({ name: 'R', weekdays: [1], items: [item()] });
    const sessionId = await startSession({ routineId: routine.id });
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10, rir: 2 });
    await finishSession(sessionId);

    const start = localISODate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const end = localISODate(new Date());
    const weeks = [
      { start: '2000-01-01', end: '2000-01-07' },
      { start, end },
    ];
    const aggregates = await weeklyAggregates(weeks);
    expect(aggregates[1]?.sessions).toBe(1);
    expect(aggregates[1]?.volumeKg).toBe(1000);
    expect(aggregates[0]?.sessions).toBe(0);
    expect(await weeklyAggregates([])).toEqual([]);

    const completions = await weeklyCompletions(weeks, [routine], 1);
    expect(completions[1]?.completed).toBe(1);

    const muscle = await muscleSetsForRange('2000-01-01', '2999-01-01', {
      effectiveSetMaxRir: 4,
      secondaryMuscleWeight: 0.5,
    });
    expect(muscle.totals.chest).toBe(1);
    expect(muscle.totals.front_delts).toBe(0.5);
    expect(muscle.balance.chest).toBeGreaterThan(0);

    const emptyMuscle = await muscleSetsForRange('2000-01-01', '2000-01-02', {
      effectiveSetMaxRir: 4,
      secondaryMuscleWeight: 0.5,
    });
    expect(emptyMuscle.balance).toEqual({});
  });

  it('expone récords recientes, por ejercicio y resumen de sesión', async () => {
    const sessionId = await startSession();
    await addExerciseToSession(sessionId, BENCH);
    const bundle = await getSessionBundle(sessionId);
    await completeSet(bundle!.sets[0]!.id, { weightKg: 100, reps: 10, rir: 2 });

    const recent = await recentRecords(30, 10);
    expect(recent.length).toBeGreaterThan(0);
    expect(recent[0]?.exerciseName).toBe('Press banca');
    const stored = await db.sets.get(bundle!.sets[0]!.id);
    expect(recordValueFor(stored!, 'max_weight')).toBe(100);
    expect((await recordsByExercise()).get(BENCH)?.length).toBeGreaterThan(0);

    const summary = await sessionSummary(sessionId);
    expect(summary.volumeKg).toBe(1000);
    expect(summary.sets).toBe(1);
    expect(summary.records.length).toBeGreaterThan(0);
    expect((await sessionExercisesFor(sessionId)).length).toBe(1);
  });
});
