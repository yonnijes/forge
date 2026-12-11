import { db, getSettings, latestBodyweightKg, nowIso } from '@/data/db';
import { applyWeekToTarget, getMesocycleWeek } from '@/domain/mesocycle';
import { localISODate } from '@/domain/dates';
import {
  bestByType,
  newRecordsForSet,
  recordCandidatesForSet,
  recordId,
  recordsFromHistory,
} from '@/domain/records';
import { computeSetMetrics, sumVolume } from '@/domain/volume';
import type {
  Exercise,
  ExerciseSnapshot,
  Mesocycle,
  PersonalRecord,
  PlannedTargets,
  RoutineItem,
  Session,
  SessionExercise,
  SessionState,
  SetEntry,
  SetKind,
  Settings,
} from '@/domain/types';

export interface SessionBundle {
  session: Session;
  exercises: SessionExercise[];
  sets: SetEntry[];
}

export interface StartSessionOptions {
  routineId?: string;
  mesocycle?: Mesocycle | null;
}

export interface SetInput {
  weightKg?: number;
  addedWeightKg?: number;
  assistanceKg?: number;
  reps?: number;
  durationSeconds?: number;
  rir?: number;
  kind?: SetKind;
  notes?: string;
  variant?: string;
  quality?: 1 | 2 | 3 | 4 | 5;
}

const RECORD_CONTEXT = (settings: Settings, bodyweightKg?: number) => ({
  bodyweightKg,
  formula: settings.e1rmFormula,
  useRir: settings.useRirForE1rm,
});

function snapshotOf(exercise: Exercise): ExerciseSnapshot {
  return {
    name: exercise.name,
    primaryMuscles: exercise.primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles,
    trackingType: exercise.trackingType,
    equipment: exercise.equipment,
  };
}

function plannedFromItem(item: RoutineItem): PlannedTargets {
  return {
    sets: item.sets,
    repsMin: item.repsMin,
    repsMax: item.repsMax,
    targetWeightKg: item.targetWeightKg,
    targetRir: item.targetRir,
    restSeconds: item.restSeconds,
    targetDurationSeconds: item.targetDurationSeconds,
    supersetGroup: item.supersetGroup,
    progressionRule: item.progressionRule,
    notes: item.notes,
  };
}

function defaultPlanned(settings: Settings): PlannedTargets {
  return {
    sets: 3,
    repsMin: 8,
    repsMax: 12,
    restSeconds: settings.defaultRestSeconds,
  };
}

function cleanSetInput(input: SetInput): SetInput {
  const clean: SetInput = {};
  const numeric: (keyof SetInput)[] = [
    'weightKg',
    'addedWeightKg',
    'assistanceKg',
    'reps',
    'durationSeconds',
    'rir',
  ];
  for (const key of numeric) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      (clean[key] as number) = value;
    } else if (key in input) {
      clean[key] = undefined as never;
    }
  }
  if (input.kind) clean.kind = input.kind;
  if (input.notes != null) clean.notes = input.notes;
  if (input.variant != null) clean.variant = input.variant;
  if (input.quality != null) clean.quality = input.quality;
  return clean;
}

interface Prefill {
  weightKg?: number;
  addedWeightKg?: number;
  assistanceKg?: number;
  reps?: number;
  durationSeconds?: number;
  rir?: number;
}

function buildSetEntry(args: {
  session: Session;
  sessionExercise: SessionExercise;
  order: number;
  prefill: Prefill;
  kind?: SetKind;
}): SetEntry {
  const { session, sessionExercise, order, prefill } = args;
  const trackingType = sessionExercise.exerciseSnapshot.trackingType;
  const set: SetEntry = {
    id: crypto.randomUUID(),
    sessionExerciseId: sessionExercise.id,
    sessionId: session.id,
    exerciseId: sessionExercise.exerciseId,
    trackingType,
    order,
    kind: args.kind ?? 'normal',
    completed: false,
    localDate: session.localDate,
  };
  if (trackingType === 'weight_reps') set.weightKg = prefill.weightKg;
  if (trackingType === 'weighted_bodyweight') set.addedWeightKg = prefill.addedWeightKg;
  if (trackingType === 'assisted') set.assistanceKg = prefill.assistanceKg;
  if (trackingType !== 'timed') set.reps = prefill.reps;
  if (trackingType === 'timed' || trackingType === 'reps_time') {
    set.durationSeconds = prefill.durationSeconds;
  }
  if (trackingType !== 'timed') set.rir = prefill.rir;
  return set;
}

function plannedPrefill(
  planned: PlannedTargets,
  trackingType: ExerciseSnapshot['trackingType'],
): Prefill {
  return {
    weightKg: trackingType === 'weight_reps' ? planned.targetWeightKg : undefined,
    addedWeightKg:
      trackingType === 'weighted_bodyweight' ? planned.targetWeightKg : undefined,
    reps: planned.repsMin,
    durationSeconds: planned.targetDurationSeconds,
    rir: planned.targetRir,
  };
}

function lastPrefill(
  lastSets: SetEntry[] | undefined,
  index: number,
  planned: PlannedTargets,
  trackingType: ExerciseSnapshot['trackingType'],
): Prefill {
  const fallback = plannedPrefill(planned, trackingType);
  if (!lastSets || lastSets.length === 0) return fallback;
  const last = lastSets[Math.min(index, lastSets.length - 1)];
  if (!last) return fallback;
  return {
    weightKg:
      trackingType === 'weight_reps' ? (last.weightKg ?? fallback.weightKg) : undefined,
    addedWeightKg:
      trackingType === 'weighted_bodyweight'
        ? (last.addedWeightKg ?? fallback.addedWeightKg)
        : undefined,
    assistanceKg: trackingType === 'assisted' ? last.assistanceKg : undefined,
    reps: trackingType === 'timed' ? undefined : (last.reps ?? fallback.reps),
    durationSeconds:
      trackingType === 'timed' || trackingType === 'reps_time'
        ? (last.durationSeconds ?? fallback.durationSeconds)
        : undefined,
    rir: trackingType === 'timed' ? undefined : (last.rir ?? fallback.rir),
  };
}

async function lastSetsForExercise(
  exerciseId: string,
  excludeSessionId?: string,
): Promise<{ sessionId: string; sets: SetEntry[] } | null> {
  const recent = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, ''], [exerciseId, '\uffff'])
    .reverse()
    .toArray();
  const set = recent.find(
    (row) => row.completed && row.sessionId !== excludeSessionId,
  );
  if (!set) return null;
  const sets = await db.sets
    .where('sessionId')
    .equals(set.sessionId)
    .and((row) => row.exerciseId === exerciseId)
    .sortBy('order');
  return { sessionId: set.sessionId, sets };
}

async function findProgressionOverride(
  exerciseId: string,
  routineId?: string,
): Promise<number | undefined> {
  const overrides = await db.progressionOverrides
    .where('exerciseId')
    .equals(exerciseId)
    .toArray();
  const applicable = overrides
    .filter((override) => !routineId || !override.routineId || override.routineId === routineId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return applicable[0]?.weightKg;
}

export async function getActiveSession(): Promise<SessionBundle | null> {
  const state = await db.sessionState.get('active');
  if (!state) return null;
  const session = await db.sessions.get(state.sessionId);
  if (!session || session.status !== 'in_progress') {
    await db.sessionState.delete('active');
    return null;
  }
  return getSessionBundle(session.id);
}

export async function startSession(options: StartSessionOptions = {}): Promise<string> {
  const active = await getActiveSession();
  if (active) return active.session.id;

  const routine = options.routineId ? await db.routines.get(options.routineId) : undefined;
  const now = new Date();
  const sessionId = crypto.randomUUID();
  const startedAt = now.toISOString();
  const localDate = localISODate(now);
  const week = options.mesocycle ? getMesocycleWeek(options.mesocycle, now) : null;

  const session: Session = {
    id: sessionId,
    routineId: routine?.id,
    routineNameSnapshot: routine?.name,
    status: 'in_progress',
    startedAt,
    localDate,
    mesocycleId: options.mesocycle?.id,
    weekIndex: week?.index,
    createdAt: startedAt,
    updatedAt: startedAt,
  };

  const sessionExercises: SessionExercise[] = [];
  const setsToWrite: SetEntry[] = [];
  const overridesToMark: string[] = [];

  if (routine) {
    const ordered = [...routine.items].sort((a, b) => a.order - b.order);
    for (let index = 0; index < ordered.length; index += 1) {
      const item = ordered[index];
      if (!item) continue;
      const exercise = await db.exercises.get(item.exerciseId);
      if (!exercise) continue;

      let planned = plannedFromItem(item);
      if (week) {
        planned = applyWeekToTarget(planned, week);
      }

      const overrideWeight = await findProgressionOverride(item.exerciseId, routine.id);
      if (overrideWeight != null) {
        planned = { ...planned, targetWeightKg: overrideWeight };
        const override = await db.progressionOverrides
          .where('exerciseId')
          .equals(item.exerciseId)
          .toArray();
        const latest = override
          .filter(
            (row) => !row.routineId || row.routineId === routine.id,
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (latest) overridesToMark.push(latest.id);
      }

      const sessionExercise: SessionExercise = {
        id: crypto.randomUUID(),
        sessionId,
        exerciseId: exercise.id,
        exerciseSnapshot: snapshotOf(exercise),
        planned,
        order: index,
      };
      sessionExercises.push(sessionExercise);

      const last = await lastSetsForExercise(exercise.id);
      const setCount = Math.max(1, planned.sets);
      for (let setIndex = 0; setIndex < setCount; setIndex += 1) {
        setsToWrite.push(
          buildSetEntry({
            session,
            sessionExercise,
            order: setIndex,
            prefill: lastPrefill(
              last?.sets,
              setIndex,
              planned,
              exercise.trackingType,
            ),
          }),
        );
      }
    }
  }

  const state: SessionState = {
    id: 'active',
    sessionId,
    wakeLockWanted: true,
    updatedAt: startedAt,
  };

  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.sessionState, db.progressionOverrides],
    async () => {
      await db.sessions.add(session);
      if (sessionExercises.length > 0) await db.sessionExercises.bulkAdd(sessionExercises);
      if (setsToWrite.length > 0) await db.sets.bulkAdd(setsToWrite);
      await db.sessionState.put(state);
      for (const id of overridesToMark) {
        await db.progressionOverrides.update(id, { appliedSessionId: sessionId });
      }
    },
  );

  return sessionId;
}

export async function getSessionBundle(sessionId: string): Promise<SessionBundle | null> {
  const session = await db.sessions.get(sessionId);
  if (!session) return null;
  const exercises = await db.sessionExercises
    .where('sessionId')
    .equals(sessionId)
    .sortBy('order');
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
  const orderMap = new Map(exercises.map((exercise) => [exercise.id, exercise.order]));
  sets.sort((a, b) => {
    const orderA = orderMap.get(a.sessionExerciseId) ?? 0;
    const orderB = orderMap.get(b.sessionExerciseId) ?? 0;
    return orderA - orderB || a.order - b.order;
  });
  return { session, exercises, sets };
}

export async function addExerciseToSession(
  sessionId: string,
  exerciseId: string,
  plannedOverride?: Partial<PlannedTargets>,
): Promise<string> {
  const session = await db.sessions.get(sessionId);
  if (!session || session.status !== 'in_progress') {
    throw new Error('La sesión no está en curso');
  }
  const exercise = await db.exercises.get(exerciseId);
  if (!exercise) throw new Error('Ejercicio no encontrado');
  const settings = await getSettings();
  const exercises = await db.sessionExercises.where('sessionId').equals(sessionId).toArray();
  const order = exercises.reduce((max, item) => Math.max(max, item.order), -1) + 1;
  const planned: PlannedTargets = {
    ...defaultPlanned(settings),
    ...plannedOverride,
  };

  const sessionExercise: SessionExercise = {
    id: crypto.randomUUID(),
    sessionId,
    exerciseId,
    exerciseSnapshot: snapshotOf(exercise),
    planned,
    order,
  };
  const last = await lastSetsForExercise(exerciseId, sessionId);
  const sets: SetEntry[] = [];
  for (let index = 0; index < Math.max(1, planned.sets); index += 1) {
    sets.push(
      buildSetEntry({
        session,
        sessionExercise,
        order: index,
        prefill: lastPrefill(last?.sets, index, planned, exercise.trackingType),
      }),
    );
  }

  await db.transaction(
    'rw',
    [db.sessionExercises, db.sets, db.sessions],
    async () => {
      await db.sessionExercises.add(sessionExercise);
      await db.sets.bulkAdd(sets);
      await db.sessions.update(sessionId, { updatedAt: nowIso() });
    },
  );
  return sessionExercise.id;
}

export async function addSet(sessionExerciseId: string): Promise<SetEntry> {
  const sessionExercise = await db.sessionExercises.get(sessionExerciseId);
  if (!sessionExercise) throw new Error('Ejercicio de sesión no encontrado');
  const session = await db.sessions.get(sessionExercise.sessionId);
  if (!session) throw new Error('Sesión no encontrada');
  const current = await db.sets
    .where('[sessionExerciseId+order]')
    .between([sessionExerciseId, -1], [sessionExerciseId, 9999])
    .toArray();
  const order = current.reduce((max, set) => Math.max(max, set.order), -1) + 1;
  const lastSet = current.sort((a, b) => b.order - a.order)[0];
  let prefill: Prefill;
  if (lastSet) {
    prefill = {
      weightKg: lastSet.weightKg,
      addedWeightKg: lastSet.addedWeightKg,
      assistanceKg: lastSet.assistanceKg,
      reps: lastSet.reps,
      durationSeconds: lastSet.durationSeconds,
      rir: lastSet.rir,
    };
  } else {
    const last = await lastSetsForExercise(sessionExercise.exerciseId, session.id);
    prefill = lastPrefill(
      last?.sets,
      0,
      sessionExercise.planned,
      sessionExercise.exerciseSnapshot.trackingType,
    );
  }
  const set = buildSetEntry({
    session,
    sessionExercise,
    order,
    prefill,
  });
  await db.transaction('rw', [db.sets, db.sessions], async () => {
    await db.sets.add(set);
    await db.sessions.update(session.id, { updatedAt: nowIso() });
  });
  return set;
}

export async function removeSet(setId: string): Promise<SetEntry | null> {
  const set = await db.sets.get(setId);
  if (!set) return null;
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction('rw', [db.sets, db.records, db.sessions], async () => {
    await db.sets.delete(setId);
    if (set.completed) {
      await recalcRecordsTx(set.exerciseId, settings, bodyweight);
    }
    await db.sessions.update(set.sessionId, { updatedAt: nowIso() });
  });
  return set;
}

export async function restoreSet(set: SetEntry): Promise<void> {
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction('rw', [db.sets, db.records], async () => {
    await db.sets.put(set);
    if (set.completed) {
      await recalcRecordsTx(set.exerciseId, settings, bodyweight);
    }
  });
}

export interface CompleteSetResult {
  set: SetEntry;
  newRecords: PersonalRecord[];
  restEndsAt?: number;
}

export async function completeSet(
  setId: string,
  input: SetInput,
): Promise<CompleteSetResult> {
  const set = await db.sets.get(setId);
  if (!set) throw new Error('Serie no encontrada');
  const session = await db.sessions.get(set.sessionId);
  if (!session) throw new Error('Sesión no encontrada');
  const sessionExercise = await db.sessionExercises.get(set.sessionExerciseId);
  if (!sessionExercise) throw new Error('Ejercicio de sesión no encontrado');
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg(session.localDate);
  const clean = cleanSetInput(input);

  const updated: SetEntry = {
    ...set,
    ...clean,
    completed: true,
    completedAt: nowIso(),
    kind: clean.kind ?? set.kind,
  };
  const metrics = computeSetMetrics(
    updated,
    {
      trackingType: updated.trackingType,
      bodyweightKg: bodyweight,
    },
    settings.e1rmFormula,
    settings.useRirForE1rm,
  );
  updated.volumeKg = metrics.volumeKg;
  updated.e1rmKg = metrics.e1rmKg;

  const existing = await db.records.where('exerciseId').equals(set.exerciseId).toArray();
  const candidates = newRecordsForSet(
    updated,
    sessionExercise.exerciseSnapshot,
    existing,
    RECORD_CONTEXT(settings, bodyweight),
  );

  const recordRows: PersonalRecord[] = candidates.map((candidate) => ({
    id: recordId(candidate.exerciseId, candidate.type),
    exerciseId: candidate.exerciseId,
    type: candidate.type,
    value: candidate.value,
    setId: candidate.setId,
    sessionId: candidate.sessionId,
    achievedAt: candidate.achievedAt,
  }));

  updated.prTypes = candidates.map((candidate) => candidate.type);

  const restEndsAt =
    sessionExercise.planned.restSeconds > 0
      ? Date.now() + sessionExercise.planned.restSeconds * 1000
      : undefined;

  await db.transaction(
    'rw',
    [db.sets, db.records, db.sessions, db.sessionState],
    async () => {
      await db.sets.put(updated);
      if (recordRows.length > 0) await db.records.bulkPut(recordRows);
      await db.sessions.update(set.sessionId, { updatedAt: nowIso() });
      const state = await db.sessionState.get('active');
      if (state) {
        await db.sessionState.put({
          ...state,
          restEndsAt,
          restSeconds: restEndsAt
            ? sessionExercise.planned.restSeconds
            : undefined,
          restSetId: restEndsAt ? setId : undefined,
          currentSessionExerciseId: set.sessionExerciseId,
          updatedAt: nowIso(),
        });
      }
    },
  );

  return { set: updated, newRecords: recordRows, restEndsAt };
}

export async function uncompleteSet(setId: string): Promise<void> {
  const set = await db.sets.get(setId);
  if (!set) return;
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction('rw', [db.sets, db.records, db.sessions, db.sessionState], async () => {
    await db.sets.update(setId, {
      completed: false,
      completedAt: undefined,
      volumeKg: undefined,
      e1rmKg: undefined,
      prTypes: [],
    });
    await recalcRecordsTx(set.exerciseId, settings, bodyweight);
    await db.sessions.update(set.sessionId, { updatedAt: nowIso() });
    const state = await db.sessionState.get('active');
    if (state?.restSetId === setId) {
      await db.sessionState.update('active', {
        restEndsAt: undefined,
        restSeconds: undefined,
        restSetId: undefined,
      });
    }
  });
}

export async function updateSetValues(setId: string, input: SetInput): Promise<void> {
  const set = await db.sets.get(setId);
  if (!set) throw new Error('Serie no encontrada');
  const session = await db.sessions.get(set.sessionId);
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg(session?.localDate);
  const clean = cleanSetInput(input);
  const updated: SetEntry = { ...set, ...clean };
  const metrics = computeSetMetrics(
    updated,
    { trackingType: updated.trackingType, bodyweightKg: bodyweight },
    settings.e1rmFormula,
    settings.useRirForE1rm,
  );
  updated.volumeKg = metrics.volumeKg;
  updated.e1rmKg = metrics.e1rmKg;
  await db.transaction('rw', [db.sets, db.records, db.sessions], async () => {
    await db.sets.put(updated);
    if (updated.completed) {
      await recalcRecordsTx(updated.exerciseId, settings, bodyweight);
    }
    await db.sessions.update(updated.sessionId, { updatedAt: nowIso() });
  });
}

export async function replaceExerciseInSession(
  sessionExerciseId: string,
  newExerciseId: string,
): Promise<void> {
  const sessionExercise = await db.sessionExercises.get(sessionExerciseId);
  if (!sessionExercise) throw new Error('Ejercicio de sesión no encontrado');
  const session = await db.sessions.get(sessionExercise.sessionId);
  if (!session) throw new Error('Sesión no encontrada');
  const existingSets = await db.sets
    .where('sessionExerciseId')
    .equals(sessionExerciseId)
    .toArray();
  if (existingSets.some((set) => set.completed)) {
    throw new Error('No se puede reemplazar un ejercicio con series completadas');
  }
  const exercise = await db.exercises.get(newExerciseId);
  if (!exercise) throw new Error('Ejercicio no encontrado');
  const planned: PlannedTargets = {
    ...sessionExercise.planned,
    repsMin: 8,
    repsMax: 12,
    targetWeightKg: undefined,
  };
  const updated: SessionExercise = {
    ...sessionExercise,
    exerciseId: exercise.id,
    exerciseSnapshot: snapshotOf(exercise),
    planned,
  };
  const last = await lastSetsForExercise(exercise.id, session.id);
  const sets: SetEntry[] = [];
  for (let index = 0; index < Math.max(1, planned.sets); index += 1) {
    sets.push(
      buildSetEntry({
        session,
        sessionExercise: updated,
        order: index,
        prefill: lastPrefill(last?.sets, index, planned, exercise.trackingType),
      }),
    );
  }
  await db.transaction(
    'rw',
    [db.sessionExercises, db.sets, db.sessions],
    async () => {
      await db.sets.where('sessionExerciseId').equals(sessionExerciseId).delete();
      await db.sessionExercises.put(updated);
      await db.sets.bulkAdd(sets);
      await db.sessions.update(session.id, { updatedAt: nowIso() });
    },
  );
}

export async function removeExerciseFromSession(sessionExerciseId: string): Promise<void> {
  const sessionExercise = await db.sessionExercises.get(sessionExerciseId);
  if (!sessionExercise) return;
  const sets = await db.sets
    .where('sessionExerciseId')
    .equals(sessionExerciseId)
    .toArray();
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction(
    'rw',
    [db.sessionExercises, db.sets, db.records, db.sessions],
    async () => {
      await db.sets.where('sessionExerciseId').equals(sessionExerciseId).delete();
      await db.sessionExercises.delete(sessionExerciseId);
      if (sets.some((set) => set.completed)) {
        await recalcRecordsTx(sessionExercise.exerciseId, settings, bodyweight);
      }
      await db.sessions.update(sessionExercise.sessionId, { updatedAt: nowIso() });
    },
  );
}

export async function updateSessionExerciseNotes(
  sessionExerciseId: string,
  notes: string | undefined,
): Promise<void> {
  await db.sessionExercises.update(sessionExerciseId, { notes });
}

/** Restaura un ejercicio eliminado de la sesión junto con sus series (deshacer). */
export async function restoreSessionExercise(
  sessionExercise: SessionExercise,
  sets: SetEntry[],
): Promise<void> {
  await db.transaction('rw', [db.sessionExercises, db.sets, db.records], async () => {
    await db.sessionExercises.put(sessionExercise);
    if (sets.length > 0) await db.sets.bulkPut(sets);
    if (sets.some((set) => set.completed)) {
      const settings = await getSettings();
      const bodyweight = await latestBodyweightKg();
      await recalcRecordsTx(sessionExercise.exerciseId, settings, bodyweight);
    }
  });
}

export async function countExerciseSessions(
  exerciseId: string,
  excludeSessionId?: string,
): Promise<number> {
  const sets = await db.sets
    .where('exerciseId')
    .equals(exerciseId)
    .and((set) => set.completed && set.sessionId !== excludeSessionId)
    .toArray();
  return new Set(sets.map((set) => set.sessionId)).size;
}

export async function finishSession(
  sessionId: string,
  status: 'completed' | 'incomplete' = 'completed',
): Promise<SessionBundle | null> {
  const session = await db.sessions.get(sessionId);
  if (!session) return null;
  const endedAt = nowIso();
  const durationSeconds = Math.max(
    0,
    Math.round((new Date(endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000),
  );
  await db.transaction('rw', [db.sessions, db.sessionState], async () => {
    await db.sessions.update(sessionId, {
      status,
      endedAt,
      durationSeconds,
      updatedAt: endedAt,
    });
    await db.sessionState.delete('active');
  });
  return getSessionBundle(sessionId);
}

export async function discardSession(sessionId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.sessionState],
    async () => {
      await db.sets.where('sessionId').equals(sessionId).delete();
      await db.sessionExercises.where('sessionId').equals(sessionId).delete();
      await db.sessions.delete(sessionId);
      const state = await db.sessionState.get('active');
      if (state?.sessionId === sessionId) await db.sessionState.delete('active');
    },
  );
}

export async function recalcRecordsForExercise(exerciseId: string): Promise<void> {
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction('rw', [db.sets, db.records], async () => {
    await recalcRecordsTx(exerciseId, settings, bodyweight);
  });
}

async function recalcRecordsTx(
  exerciseId: string,
  settings: Settings,
  bodyweightKg?: number,
): Promise<void> {
  const sets = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const completed = sets.filter((set) => set.completed);
  const candidates = completed.flatMap((set) =>
    recordCandidatesForSet(
      set,
      { trackingType: set.trackingType },
      RECORD_CONTEXT(settings, bodyweightKg),
    ),
  );
  const best = bestByType(candidates);
  await db.records.where('exerciseId').equals(exerciseId).delete();
  if (best.size > 0) {
    await db.records.bulkPut(
      [...best.values()].map((candidate) => ({
        id: recordId(candidate.exerciseId, candidate.type),
        exerciseId: candidate.exerciseId,
        type: candidate.type,
        value: candidate.value,
        setId: candidate.setId,
        sessionId: candidate.sessionId,
        achievedAt: candidate.achievedAt,
      })),
    );
  }
}

export async function updateSessionMeta(
  sessionId: string,
  patch: Partial<Pick<Session, 'notes' | 'avgHeartRate' | 'maxHeartRate'>>,
): Promise<void> {
  await db.sessions.update(sessionId, { ...patch, updatedAt: nowIso() });
}

/** Corrige la fecha de una sesión y recalcula su duración si ya terminó. */
export async function updateSessionDate(
  sessionId: string,
  localDate: string,
  startedAtIso?: string,
): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Sesión no encontrada');
  const startedAt = startedAtIso ?? session.startedAt;
  const durationSeconds = session.endedAt
    ? Math.max(
        0,
        Math.round(
          (new Date(session.endedAt).getTime() - new Date(startedAt).getTime()) / 1000,
        ),
      )
    : session.durationSeconds;
  await db.sessions.update(sessionId, {
    localDate,
    startedAt,
    durationSeconds,
    updatedAt: nowIso(),
  });
  await db.sets.where('sessionId').equals(sessionId).modify({ localDate });
}

export async function deleteSession(sessionId: string): Promise<void> {
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
  const exercises = await db.sessionExercises
    .where('sessionId')
    .equals(sessionId)
    .toArray();
  const exerciseIds = new Set([
    ...sets.map((set) => set.exerciseId),
    ...exercises.map((exercise) => exercise.exerciseId),
  ]);
  const settings = await getSettings();
  const bodyweight = await latestBodyweightKg();
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.records, db.sessionState],
    async () => {
      await db.sets.where('sessionId').equals(sessionId).delete();
      await db.sessionExercises.where('sessionId').equals(sessionId).delete();
      await db.sessions.delete(sessionId);
      for (const exerciseId of exerciseIds) {
        await recalcRecordsTx(exerciseId, settings, bodyweight);
      }
      const state = await db.sessionState.get('active');
      if (state?.sessionId === sessionId) await db.sessionState.delete('active');
    },
  );
}

export async function saveProgressionOverride(
  exerciseId: string,
  weightKg: number,
  routineId?: string,
): Promise<string> {
  const id = crypto.randomUUID();
  await db.progressionOverrides.add({
    id,
    exerciseId,
    routineId,
    weightKg,
    createdAt: nowIso(),
  });
  return id;
}

/** Aplica una sugerencia aceptada a la sesión en curso sin tocar el historial. */
export async function applyProgressionToSession(
  sessionExerciseId: string,
  weightKg: number,
  routineId?: string,
): Promise<void> {
  const sessionExercise = await db.sessionExercises.get(sessionExerciseId);
  if (!sessionExercise) throw new Error('Ejercicio de sesión no encontrado');
  const trackingType = sessionExercise.exerciseSnapshot.trackingType;
  const sets = await db.sets
    .where('sessionExerciseId')
    .equals(sessionExerciseId)
    .toArray();
  const pending = sets.filter((set) => !set.completed);
  const overrideId = await saveProgressionOverride(
    sessionExercise.exerciseId,
    weightKg,
    routineId,
  );

  await db.transaction('rw', [db.sessionExercises, db.sets, db.progressionOverrides], async () => {
    await db.sessionExercises.update(sessionExerciseId, {
      planned: { ...sessionExercise.planned, targetWeightKg: weightKg },
    });
    for (const set of pending) {
      if (trackingType === 'weighted_bodyweight') {
        await db.sets.update(set.id, { addedWeightKg: weightKg });
      } else if (trackingType === 'weight_reps') {
        await db.sets.update(set.id, { weightKg });
      }
    }
    await db.progressionOverrides.update(overrideId, {
      appliedSessionId: sessionExercise.sessionId,
    });
  });
}

export async function saveRestTimer(
  endsAt: number,
  seconds: number,
  restSetId?: string,
): Promise<void> {
  const state = await db.sessionState.get('active');
  if (!state) return;
  await db.sessionState.put({
    ...state,
    restEndsAt: endsAt,
    restSeconds: seconds,
    restSetId,
    updatedAt: nowIso(),
  });
}

export async function adjustRestTimer(deltaSeconds: number): Promise<void> {
  const state = await db.sessionState.get('active');
  if (!state?.restEndsAt) return;
  const endsAt = state.restEndsAt + deltaSeconds * 1000;
  const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  await db.sessionState.put({
    ...state,
    restEndsAt: remaining > 0 ? endsAt : undefined,
    restSeconds: remaining > 0 ? remaining : undefined,
    restSetId: remaining > 0 ? state.restSetId : undefined,
    updatedAt: nowIso(),
  });
}

export async function clearRestTimer(): Promise<void> {
  const state = await db.sessionState.get('active');
  if (!state) return;
  await db.sessionState.put({
    ...state,
    restEndsAt: undefined,
    restSeconds: undefined,
    restSetId: undefined,
    updatedAt: nowIso(),
  });
}

export async function setWakeLockWanted(wanted: boolean): Promise<void> {
  const state = await db.sessionState.get('active');
  if (!state) return;
  await db.sessionState.put({ ...state, wakeLockWanted: wanted, updatedAt: nowIso() });
}

export interface LastExerciseResult {
  sessionId: string;
  date: string;
  sets: SetEntry[];
  volumeKg: number;
}

export async function getLastResultForExercise(
  exerciseId: string,
  excludeSessionId?: string,
): Promise<LastExerciseResult | null> {
  const last = await lastSetsForExercise(exerciseId, excludeSessionId);
  if (!last) return null;
  const session = await db.sessions.get(last.sessionId);
  const completed = last.sets.filter((set) => set.completed);
  return {
    sessionId: last.sessionId,
    date: session?.startedAt ?? '',
    sets: completed,
    volumeKg: sumVolume(completed).volumeKg,
  };
}

export interface ExerciseHistorySession {
  sessionId: string;
  date: string;
  sets: SetEntry[];
  volumeKg: number;
  topWeightKg?: number;
  bestE1rmKg?: number;
  totalReps: number;
}

export async function getExerciseHistory(
  exerciseId: string,
  limit = 40,
): Promise<ExerciseHistorySession[]> {
  const sets = await db.sets
    .where('exerciseId')
    .equals(exerciseId)
    .and((set) => set.completed)
    .toArray();
  const bySession = new Map<string, SetEntry[]>();
  for (const set of sets) {
    const list = bySession.get(set.sessionId) ?? [];
    list.push(set);
    bySession.set(set.sessionId, list);
  }
  const sessions = await db.sessions.bulkGet([...bySession.keys()]);
  const sessionMap = new Map(
    sessions.filter((session): session is Session => session != null).map((session) => [
      session.id,
      session,
    ]),
  );
  const result: ExerciseHistorySession[] = [];
  for (const [sessionId, sessionSets] of bySession) {
    const session = sessionMap.get(sessionId);
    if (!session) continue;
    const totals = sumVolume(sessionSets);
    const topWeightKg = sessionSets.reduce<number | undefined>((max, set) => {
      const value =
        set.trackingType === 'weighted_bodyweight' ? set.addedWeightKg : set.weightKg;
      if (value == null) return max;
      return max == null || value > max ? value : max;
    }, undefined);
    const bestE1rmKg = sessionSets.reduce<number | undefined>((max, set) => {
      if (set.e1rmKg == null) return max;
      return max == null || set.e1rmKg > max ? set.e1rmKg : max;
    }, undefined);
    result.push({
      sessionId,
      date: session.startedAt,
      sets: [...sessionSets].sort((a, b) => a.order - b.order),
      volumeKg: totals.volumeKg,
      topWeightKg,
      bestE1rmKg,
      totalReps: totals.reps,
    });
  }
  result.sort((a, b) => a.date.localeCompare(b.date));
  return result.slice(-limit);
}

export interface SessionFilters {
  status?: Session['status'];
  routineId?: string;
  exerciseId?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export async function listSessions(filters: SessionFilters = {}): Promise<Session[]> {
  let sessions = await db.sessions.toArray();
  if (filters.status) sessions = sessions.filter((s) => s.status === filters.status);
  if (filters.routineId) sessions = sessions.filter((s) => s.routineId === filters.routineId);
  if (filters.from) sessions = sessions.filter((s) => s.localDate >= filters.from!);
  if (filters.to) sessions = sessions.filter((s) => s.localDate <= filters.to!);
  if (filters.exerciseId) {
    const sets = await db.sets.where('exerciseId').equals(filters.exerciseId).toArray();
    const ids = new Set(sets.map((set) => set.sessionId));
    sessions = sessions.filter((session) => ids.has(session.id));
  }
  sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return filters.limit ? sessions.slice(0, filters.limit) : sessions;
}

export async function sessionTotalsForIds(
  sessionIds: string[],
): Promise<Map<string, { volumeKg: number; sets: number; reps: number }>> {
  const sets = await db.sets.where('sessionId').anyOf(sessionIds).toArray();
  const map = new Map<string, { volumeKg: number; sets: number; reps: number }>();
  for (const id of sessionIds) map.set(id, { volumeKg: 0, sets: 0, reps: 0 });
  for (const set of sets) {
    if (!set.completed || set.kind === 'warmup') continue;
    const current = map.get(set.sessionId);
    if (!current) continue;
    current.volumeKg += set.volumeKg ?? 0;
    current.sets += 1;
    current.reps += set.reps ?? 0;
  }
  return map;
}

/** Recalcula todos los récords desde cero (útil tras importar un backup). */
export async function recalcAllRecords(): Promise<void> {
  const exerciseIds = [...new Set((await db.sets.toArray()).map((set) => set.exerciseId))];
  for (const exerciseId of exerciseIds) {
    await recalcRecordsForExercise(exerciseId);
  }
}

export function recordsFromSets(
  exerciseId: string,
  sets: SetEntry[],
  settings: Settings,
  bodyweightKg?: number,
): PersonalRecord[] {
  const first = sets[0];
  if (!first) return [];
  return recordsFromHistory(
    exerciseId,
    sets,
    { trackingType: first.trackingType },
    RECORD_CONTEXT(settings, bodyweightKg),
  );
}

