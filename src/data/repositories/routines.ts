import { db, nowIso } from '@/data/db';
import { normalizeText } from '@/domain/normalize';
import type { Exercise, ExerciseTemplateFile, Routine, RoutineItem } from '@/domain/types';

export type RoutineInput = Omit<Routine, 'id' | 'createdAt' | 'updatedAt' | 'archivedAt'>;

export async function listRoutines(includeArchived = false): Promise<Routine[]> {
  const routines = await db.routines.toArray();
  return routines
    .filter((routine) => includeArchived || !routine.archivedAt)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function getRoutine(id: string): Promise<Routine | undefined> {
  return db.routines.get(id);
}

export async function createRoutine(input: RoutineInput): Promise<Routine> {
  const now = nowIso();
  const routine: Routine = {
    ...input,
    id: crypto.randomUUID(),
    items: normalizeItems(input.items),
    createdAt: now,
    updatedAt: now,
  };
  await db.routines.add(routine);
  return routine;
}

export async function updateRoutine(id: string, input: RoutineInput): Promise<Routine> {
  const current = await db.routines.get(id);
  if (!current) throw new Error('Rutina no encontrada');
  const next: Routine = {
    ...current,
    ...input,
    items: normalizeItems(input.items),
    updatedAt: nowIso(),
  };
  await db.routines.put(next);
  return next;
}

export async function duplicateRoutine(id: string): Promise<Routine> {
  const routine = await db.routines.get(id);
  if (!routine) throw new Error('Rutina no encontrada');
  const now = nowIso();
  const copy: Routine = {
    ...routine,
    id: crypto.randomUUID(),
    name: `${routine.name} (copia)`,
    archivedAt: undefined,
    createdAt: now,
    updatedAt: now,
    items: routine.items.map((item) => ({ ...item })),
  };
  await db.routines.add(copy);
  return copy;
}

export async function setRoutineArchived(id: string, archived: boolean): Promise<void> {
  await db.routines.update(id, {
    archivedAt: archived ? nowIso() : undefined,
    updatedAt: nowIso(),
  });
}

export async function deleteRoutine(id: string): Promise<void> {
  await db.routines.delete(id);
}

/** Un item por ejercicio; el orden se recalcula al guardar. */
export function normalizeItems(items: RoutineItem[]): RoutineItem[] {
  return items.map((item, index) => ({
    ...item,
    order: index,
    sets: Math.max(1, Math.round(item.sets)),
    repsMin: Math.max(0, Math.round(item.repsMin)),
    repsMax: Math.max(item.repsMin, Math.round(item.repsMax)),
    restSeconds: Math.max(0, Math.round(item.restSeconds)),
  }));
}

export function routineToTemplate(routine: Routine, exercises: Exercise[]): ExerciseTemplateFile {
  return {
    app: 'forge',
    kind: 'routine-template',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    routine: {
      name: routine.name,
      description: routine.description,
      weekdays: routine.weekdays,
      items: routine.items,
    },
    exercises,
  };
}

export async function importRoutineTemplate(
  file: ExerciseTemplateFile,
): Promise<Routine> {
  const existing = await db.exercises.toArray();
  const byName = new Map(existing.map((exercise) => [exercise.nameNormalized, exercise]));
  const idMap = new Map<string, string>();
  const now = nowIso();

  for (const exercise of file.exercises) {
    const match = byName.get(normalizeText(exercise.name));
    if (match) {
      idMap.set(exercise.id, match.id);
      continue;
    }
    const created: Exercise = {
      ...exercise,
      id: crypto.randomUUID(),
      nameNormalized: normalizeText(exercise.name),
      isCustom: true,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.exercises.add(created);
    byName.set(created.nameNormalized, created);
    idMap.set(exercise.id, created.id);
  }

  return createRoutine({
    name: file.routine.name,
    description: file.routine.description,
    weekdays: file.routine.weekdays,
    items: file.routine.items
      .filter((item) => idMap.has(item.exerciseId))
      .map((item, index) => ({
        ...item,
        exerciseId: idMap.get(item.exerciseId) as string,
        order: index,
      })),
  });
}

export async function routinesForWeekday(weekday: number): Promise<Routine[]> {
  const routines = await listRoutines();
  return routines.filter((routine) => routine.weekdays.includes(weekday));
}
