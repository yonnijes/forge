/// <reference lib="webworker" />
import {
  healthPointFromTag,
  mergeHealthPoint,
  takeRecordTags,
  type HealthRecordPoint,
} from '@/lib/apple-health';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<{ file: File }>) => {
  const file = event.data.file;
  if (!file) {
    ctx.postMessage({ type: 'error', message: 'No se recibió ningún archivo.' });
    return;
  }
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  const points = new Map<string, HealthRecordPoint>();
  let buffer = '';
  let loaded = 0;

  const processTags = (tags: string[]) => {
    for (const tag of tags) {
      const point = healthPointFromTag(tag);
      if (point) mergeHealthPoint(points, point);
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.byteLength;
      buffer += decoder.decode(value, { stream: true });
      const { tags, rest } = takeRecordTags(buffer);
      buffer = rest;
      processTags(tags);
      if (buffer.length > 1_500_000) {
        buffer = buffer.slice(-200_000);
      }
      ctx.postMessage({ type: 'progress', loaded, total: file.size });
    }
    buffer += decoder.decode();
    const { tags } = takeRecordTags(buffer);
    processTags(tags);
    const records = [...points.values()].sort((a, b) => a.date.localeCompare(b.date));
    ctx.postMessage({ type: 'done', records });
  } catch {
    ctx.postMessage({ type: 'error', message: 'El archivo no parece ser un export.xml válido.' });
  }
};

export {};
