import { db } from '@/data/db';
import { createMesocycle } from '@/domain/constants';
import type { Mesocycle } from '@/domain/types';

export async function listMesocycles(): Promise<Mesocycle[]> {
  const rows = await db.mesocycles.toArray();
  return rows.sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export async function getMesocycle(id: string): Promise<Mesocycle | undefined> {
  return db.mesocycles.get(id);
}

export async function getActiveMesocycle(): Promise<Mesocycle | undefined> {
  const all = await listMesocycles();
  return all.find((mesocycle) => mesocycle.active) ?? all[0];
}

export async function createNewMesocycle(
  name: string,
  startDate: string,
): Promise<Mesocycle> {
  const mesocycle = createMesocycle(name, startDate);
  const existing = await listMesocycles();
  if (existing.length > 0) {
    await db.mesocycles.toCollection().modify({ active: false });
    mesocycle.active = true;
  }
  await db.mesocycles.add(mesocycle);
  return mesocycle;
}

export async function saveMesocycle(mesocycle: Mesocycle): Promise<void> {
  await db.mesocycles.put(mesocycle);
}

export async function setActiveMesocycle(id: string): Promise<void> {
  await db.mesocycles.toCollection().modify({ active: false });
  await db.mesocycles.update(id, { active: true });
}

export async function deleteMesocycle(id: string): Promise<void> {
  await db.mesocycles.delete(id);
}
