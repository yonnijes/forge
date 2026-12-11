import { describe, expect, it } from 'vitest';
import { localISODate } from '@/domain/dates';
import {
  HEALTH_TYPES,
  appleHealthDateToLocalISO,
  healthPointFromTag,
  mergeHealthPoint,
  parseTagAttributes,
  takeRecordTags,
  type HealthRecordPoint,
} from '@/lib/apple-health';

describe('importación de Apple Health', () => {
  it('convierte fechas con y sin zona horaria', () => {
    expect(appleHealthDateToLocalISO('2026-01-05 10:30:00 +0000')).toBe('2026-01-05');
    expect(appleHealthDateToLocalISO('2026-01-05T23:30:00-03:00')).toBe(
      localISODate(new Date('2026-01-05T23:30:00-03:00')),
    );
    expect(appleHealthDateToLocalISO('2026-01-05 10:30:00')).toBe('2026-01-05');
    expect(appleHealthDateToLocalISO('2026-01-05T10:30:00Z')).toBe('2026-01-05');
    expect(appleHealthDateToLocalISO('invalida')).toBeUndefined();
    expect(appleHealthDateToLocalISO('2026-13-45 10:30:00')).toBe('2027-02-14');
  });

  it('parsea atributos XML', () => {
    expect(
      parseTagAttributes('<Record type="Peso" value="80.5" unit="kg" />'),
    ).toEqual({ type: 'Peso', value: '80.5', unit: 'kg' });
  });

  it('extrae peso en kg y libras', () => {
    expect(
      healthPointFromTag(
        `<Record type="${HEALTH_TYPES.bodyMass}" value="80.5" unit="kg" startDate="2026-01-05 10:00:00 +0000" />`,
      ),
    ).toEqual({ date: '2026-01-05', weightKg: 80.5 });

    const pounds = healthPointFromTag(
      `<Record type="${HEALTH_TYPES.bodyMass}" value="220.46" unit="lb" startDate="2026-01-05 10:00:00 +0000" />`,
    );
    expect(pounds?.weightKg).toBeCloseTo(100, 1);
    expect(
      healthPointFromTag(
        `<Record type="${HEALTH_TYPES.bodyMass}" value="10" unit="stone" startDate="2026-01-05 10:00:00 +0000" />`,
      ),
    ).toBeNull();
  });

  it('extrae VO₂ máximo y FC en reposo', () => {
    expect(
      healthPointFromTag(
        `<Record type="${HEALTH_TYPES.vo2max}" value="45.67" unit="ml/kg/min" startDate="2026-01-05 10:00:00 +0000" />`,
      ),
    ).toEqual({ date: '2026-01-05', vo2max: 45.7 });

    expect(
      healthPointFromTag(
        `<Record type="${HEALTH_TYPES.restingHeartRate}" value="54.6" unit="count/min" startDate="2026-01-05 10:00:00 +0000" />`,
      ),
    ).toEqual({ date: '2026-01-05', restingHeartRate: 55 });
  });

  it('ignora etiquetas que no son registros válidos', () => {
    expect(healthPointFromTag('<Workout type="Running" />')).toBeNull();
    expect(healthPointFromTag('<Record value="80" />')).toBeNull();
    expect(healthPointFromTag('<Record type="X" value="nope" startDate="2026-01-05" />')).toBeNull();
    expect(healthPointFromTag('<Record type="X" value="1" />')).toBeNull();
    expect(healthPointFromTag('<Record type="Otro" value="1" startDate="2026-01-05" />')).toBeNull();
  });

  it('combina registros del mismo día sin perder campos', () => {
    const map = new Map<string, HealthRecordPoint>();
    mergeHealthPoint(map, { date: '2026-01-05', weightKg: 80 });
    mergeHealthPoint(map, { date: '2026-01-05', vo2max: 45 });
    mergeHealthPoint(map, { date: '2026-01-05', restingHeartRate: 55 });
    mergeHealthPoint(map, { date: '2026-01-06', weightKg: 81 });
    expect(map.get('2026-01-05')).toEqual({
      date: '2026-01-05',
      weightKg: 80,
      vo2max: 45,
      restingHeartRate: 55,
    });
    expect(map.get('2026-01-06')).toEqual({ date: '2026-01-06', weightKg: 81 });
  });

  it('separa etiquetas Record completas y conserva el resto', () => {
    const buffer =
      '<HealthData><Record value="1" /><Record value="2" /><Record value="3';
    const { tags, rest } = takeRecordTags(buffer);
    expect(tags).toEqual(['<Record value="1" />', '<Record value="2" />']);
    expect(rest).toBe('<Record value="3');

    expect(takeRecordTags('sin registros')).toEqual({ tags: [], rest: 'sin registros' });
  });
});
