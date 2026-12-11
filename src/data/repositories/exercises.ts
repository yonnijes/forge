import { db, nowIso } from '@/data/db';
import { includesNormalized, normalizeText } from '@/domain/normalize';
import type {
  Equipment,
  Exercise,
  MovementPattern,
  MuscleGroup,
  PersonalRecord,
  SetEntry,
  TrackingType,
} from '@/domain/types';

export interface ExerciseFilters {
  query?: string;
  muscle?: MuscleGroup | 'all';
  equipment?: Equipment | 'all';
  pattern?: MovementPattern | 'all';
  favoritesOnly?: boolean;
  includeArchived?: boolean;
}

export interface ExerciseInput {
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  movementPattern: MovementPattern;
  trackingType: TrackingType;
  isFavorite?: boolean;
  notes?: string;
  videoUrl?: string;
  progressionParentId?: string;
  imageBlobId?: string;
}

export async function listExercises(filters: ExerciseFilters = {}): Promise<Exercise[]> {
  const all = await db.exercises.orderBy('nameNormalized').toArray();
  return all.filter((exercise) => {
    if (!filters.includeArchived && exercise.archivedAt) return false;
    if (filters.favoritesOnly && !exercise.isFavorite) return false;
    if (filters.muscle && filters.muscle !== 'all') {
      if (
        !exercise.primaryMuscles.includes(filters.muscle) &&
        !exercise.secondaryMuscles.includes(filters.muscle)
      ) {
        return false;
      }
    }
    if (filters.equipment && filters.equipment !== 'all') {
      if (!exercise.equipment.includes(filters.equipment)) return false;
    }
    if (filters.pattern && filters.pattern !== 'all') {
      if (exercise.movementPattern !== filters.pattern) return false;
    }
    if (filters.query && !includesNormalized(exercise.name, filters.query)) return false;
    return true;
  });
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return db.exercises.get(id);
}

export async function getExercisesByIds(ids: string[]): Promise<Map<string, Exercise>> {
  const rows = await db.exercises.bulkGet(ids);
  const map = new Map<string, Exercise>();
  for (const row of rows) {
    if (row) map.set(row.id, row);
  }
  return map;
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  const now = nowIso();
  const exercise: Exercise = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    nameNormalized: normalizeText(input.name),
    primaryMuscles: input.primaryMuscles,
    secondaryMuscles: input.secondaryMuscles.filter(
      (muscle) => !input.primaryMuscles.includes(muscle),
    ),
    equipment: input.equipment,
    movementPattern: input.movementPattern,
    trackingType: input.trackingType,
    isCustom: true,
    isFavorite: input.isFavorite ?? false,
    notes: input.notes,
    videoUrl: input.videoUrl,
    progressionParentId: input.progressionParentId,
    imageBlobId: input.imageBlobId,
    createdAt: now,
    updatedAt: now,
  };
  await db.exercises.add(exercise);
  return exercise;
}

export async function updateExercise(
  id: string,
  patch: Partial<ExerciseInput>,
): Promise<Exercise> {
  const current = await db.exercises.get(id);
  if (!current) throw new Error('Ejercicio no encontrado');
  const next: Exercise = {
    ...current,
    ...patch,
    name: patch.name != null ? patch.name.trim() : current.name,
    nameNormalized:
      patch.name != null ? normalizeText(patch.name) : current.nameNormalized,
    secondaryMuscles:
      patch.secondaryMuscles ??
      (patch.primaryMuscles
        ? current.secondaryMuscles.filter(
            (muscle) => !patch.primaryMuscles?.includes(muscle),
          )
        : current.secondaryMuscles),
    updatedAt: nowIso(),
  };
  await db.exercises.put(next);
  return next;
}

export async function toggleFavorite(id: string): Promise<void> {
  const exercise = await db.exercises.get(id);
  if (!exercise) return;
  await db.exercises.update(id, {
    isFavorite: !exercise.isFavorite,
    updatedAt: nowIso(),
  });
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  await db.exercises.update(id, {
    archivedAt: archived ? nowIso() : undefined,
    updatedAt: nowIso(),
  });
}

export async function exerciseHasHistory(id: string): Promise<boolean> {
  const count = await db.sets.where('exerciseId').equals(id).count();
  return count > 0;
}

/** Un ejercicio con historial no se borra: se archiva. */
export async function deleteOrArchiveExercise(
  id: string,
): Promise<'deleted' | 'archived'> {
  if (await exerciseHasHistory(id)) {
    await setExerciseArchived(id, true);
    return 'archived';
  }
  await db.exercises.delete(id);
  return 'deleted';
}

export async function getExerciseRecords(id: string): Promise<PersonalRecord[]> {
  return db.records.where('exerciseId').equals(id).toArray();
}

export interface ExerciseSetHistoryEntry {
  set: SetEntry;
  sessionId: string;
  date: string;
}

export async function getExerciseSets(
  exerciseId: string,
  limit = 100,
): Promise<ExerciseSetHistoryEntry[]> {
  const sets = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, ''], [exerciseId, '\uffff'])
    .reverse()
    .limit(limit)
    .toArray();
  const sessionIds = [...new Set(sets.map((set) => set.sessionId))];
  const sessions = await db.sessions.bulkGet(sessionIds);
  const dates = new Map<string, string>();
  for (const session of sessions) {
    if (session) dates.set(session.id, session.startedAt);
  }
  return sets
    .filter((set) => set.completed)
    .map((set) => ({
      set,
      sessionId: set.sessionId,
      date: dates.get(set.sessionId) ?? set.completedAt ?? '',
    }));
}
