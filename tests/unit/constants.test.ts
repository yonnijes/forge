import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MESOCYCLE_WEEKS,
  DEFAULT_SETTINGS,
  EQUIPMENT,
  GOALS,
  MESOCYCLE_WEEK_TYPES,
  MOVEMENT_PATTERNS,
  MUSCLE_GROUPS,
  THEMES,
  TRACKING_TYPES,
  createMesocycle,
  defaultSettings,
} from '@/domain/constants';

describe('constantes', () => {
  it('expone catálogos completos', () => {
    expect(MUSCLE_GROUPS).toHaveLength(15);
    expect(TRACKING_TYPES).toHaveLength(6);
    expect(MOVEMENT_PATTERNS).toHaveLength(7);
    expect(EQUIPMENT).toHaveLength(11);
    expect(GOALS).toHaveLength(5);
    expect(THEMES).toEqual(['light', 'dark', 'auto']);
    expect(MESOCYCLE_WEEK_TYPES).toEqual(['accumulation', 'intensification', 'deload']);
  });

  it('entrega settings por defecto sin compartir referencia', () => {
    const a = defaultSettings();
    const b = defaultSettings();
    expect(a).toEqual(DEFAULT_SETTINGS);
    expect(a).not.toBe(b);
    a.units = 'lb';
    expect(b.units).toBe('kg');
  });

  it('define semanas de mesociclo con una descarga', () => {
    expect(DEFAULT_MESOCYCLE_WEEKS).toHaveLength(4);
    expect(DEFAULT_MESOCYCLE_WEEKS.filter((week) => week.type === 'deload')).toHaveLength(1);
    expect(DEFAULT_MESOCYCLE_WEEKS.map((week) => week.index)).toEqual([0, 1, 2, 3]);
  });

  it('crea mesociclos independientes', () => {
    const a = createMesocycle('A', '2026-01-01');
    const b = createMesocycle('B', '2026-02-01');
    expect(a.id).not.toBe(b.id);
    a.weeks[0]!.summaryText = 'Cambiado';
    expect(b.weeks[0]!.summaryText).not.toBe('Cambiado');
  });
});
