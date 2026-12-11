import { describe, expect, it } from 'vitest';
import { includesNormalized, normalizeText, slugify } from '@/domain/normalize';

describe('normalización de texto', () => {
  it('quita acentos, mayúsculas y espacios extra', () => {
    expect(normalizeText('  Press   Banca  ')).toBe('press banca');
    expect(normalizeText('Sentadilla Búlgara')).toBe('sentadilla bulgara');
  });

  it('busca sin acentos ni mayúsculas', () => {
    expect(includesNormalized('Sentadilla Búlgara', 'bulgara')).toBe(true);
    expect(includesNormalized('Press banca', 'BANCA')).toBe(true);
    expect(includesNormalized('Press banca', '')).toBe(true);
    expect(includesNormalized('Press banca', 'militar')).toBe(false);
  });

  it('genera slugs', () => {
    expect(slugify('Press Banca (Barra)')).toBe('press-banca-barra');
    expect(slugify('  --Hola!!  ')).toBe('hola');
  });
});
