import { db, nowIso } from '@/data/db';
import type { BlobAsset } from '@/domain/types';

export async function saveBlobAsset(
  blob: Blob,
  mime: string,
  width?: number,
  height?: number,
): Promise<BlobAsset> {
  const asset: BlobAsset = {
    id: crypto.randomUUID(),
    blob,
    mime,
    width,
    height,
    createdAt: nowIso(),
  };
  await db.blobs.put(asset);
  return asset;
}

export async function getBlobAsset(id: string): Promise<BlobAsset | undefined> {
  return db.blobs.get(id);
}

export async function deleteBlobAsset(id: string): Promise<void> {
  await db.blobs.delete(id);
}

export async function allBlobAssets(): Promise<BlobAsset[]> {
  return db.blobs.toArray();
}
