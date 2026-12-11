import { localISODate } from '@/domain/dates';
import { KG_PER_LB } from '@/domain/units';

export interface HealthRecordPoint {
  date: string;
  weightKg?: number;
  vo2max?: number;
  restingHeartRate?: number;
}

export const HEALTH_TYPES = {
  bodyMass: 'HKQuantityTypeIdentifierBodyMass',
  vo2max: 'HKQuantityTypeIdentifierVO2Max',
  restingHeartRate: 'HKQuantityTypeIdentifierRestingHeartRate',
} as const;

export function appleHealthDateToLocalISO(value: string): string | undefined {
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\s*([+-]\d{2}:?\d{2}|Z))?$/,
  );
  if (!match) return undefined;
  const [, datePart, timePart, rawZone] = match;
  if (!datePart || !timePart) return undefined;
  let date: Date;
  if (!rawZone) {
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes, seconds] = timePart.split(':').map(Number);
    date = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, seconds ?? 0);
  } else {
    const zone =
      rawZone === 'Z' ? 'Z' : rawZone.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
    date = new Date(`${datePart}T${timePart}${zone}`);
  }
  if (Number.isNaN(date.getTime())) return undefined;
  return localISODate(date);
}

export function parseTagAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const regex = /([A-Za-z_][A-Za-z0-9_]*)="([^"]*)"/g;
  let match = regex.exec(tag);
  while (match) {
    const [, key, value] = match;
    if (key && value != null) attributes[key] = value;
    match = regex.exec(tag);
  }
  return attributes;
}

export function healthPointFromTag(tag: string): HealthRecordPoint | null {
  if (!tag.startsWith('<Record')) return null;
  const attrs = parseTagAttributes(tag);
  const type = attrs.type;
  if (!type) return null;
  const value = Number(attrs.value);
  if (!Number.isFinite(value)) return null;
  const startDate = attrs.startDate ?? attrs.creationDate;
  if (!startDate) return null;
  const date = appleHealthDateToLocalISO(startDate);
  if (!date) return null;

  if (type === HEALTH_TYPES.bodyMass) {
    const unit = (attrs.unit ?? 'kg').toLowerCase();
    let weightKg: number;
    if (unit === 'kg' || unit === 'kilogram') weightKg = value;
    else if (unit === 'lb' || unit === 'lbs' || unit === 'pound') weightKg = value / KG_PER_LB;
    else return null;
    return { date, weightKg: Math.round(weightKg * 100) / 100 };
  }
  if (type === HEALTH_TYPES.vo2max) {
    return { date, vo2max: Math.round(value * 10) / 10 };
  }
  if (type === HEALTH_TYPES.restingHeartRate) {
    return { date, restingHeartRate: Math.round(value) };
  }
  return null;
}

export function mergeHealthPoint(
  map: Map<string, HealthRecordPoint>,
  point: HealthRecordPoint,
): void {
  const existing = map.get(point.date);
  if (!existing) {
    map.set(point.date, point);
    return;
  }
  map.set(point.date, {
    date: point.date,
    weightKg: point.weightKg ?? existing.weightKg,
    vo2max: point.vo2max ?? existing.vo2max,
    restingHeartRate: point.restingHeartRate ?? existing.restingHeartRate,
  });
}

/**
 * Extrae etiquetas <Record ...> completas del buffer y devuelve el resto sin procesar.
 * El XML de Apple Health puede pesar cientos de MB: se procesa por trozos.
 */
export function takeRecordTags(buffer: string): { tags: string[]; rest: string } {
  const tags: string[] = [];
  let rest = buffer;
  let index = rest.indexOf('<Record');
  while (index !== -1) {
    const end = rest.indexOf('>', index);
    if (end === -1) {
      rest = rest.slice(index);
      break;
    }
    tags.push(rest.slice(index, end + 1));
    rest = rest.slice(end + 1);
    index = rest.indexOf('<Record');
  }
  return { tags, rest };
}

export interface AppleHealthParseResult {
  records: HealthRecordPoint[];
}

export function parseAppleHealthFile(
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<HealthRecordPoint[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/apple-health.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent) => {
      const message = event.data as
        | { type: 'progress'; loaded: number; total: number }
        | { type: 'done'; records: HealthRecordPoint[] }
        | { type: 'error'; message: string };
      if (message.type === 'progress') {
        onProgress?.(message.loaded, message.total);
      } else if (message.type === 'done') {
        worker.terminate();
        resolve(message.records);
      } else if (message.type === 'error') {
        worker.terminate();
        reject(new Error(message.message));
      }
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('No se pudo procesar el archivo de Apple Health.'));
    };
    worker.postMessage({ file });
  });
}
