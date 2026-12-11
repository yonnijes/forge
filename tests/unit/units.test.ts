import { describe, expect, it } from 'vitest';
import {
  displayWeight,
  formatNumber,
  formatVolume,
  formatWeight,
  inputToKg,
  kgToInput,
  kgToLb,
  lbToKg,
  roundTo,
} from '@/domain/units';

describe('unidades', () => {
  it('convierte kg a lb y de vuelta', () => {
    expect(kgToLb(100)).toBeCloseTo(220.46226218, 6);
    expect(lbToKg(kgToLb(80))).toBeCloseTo(80, 10);
  });

  it('redondea al paso indicado y tolera pasos inválidos', () => {
    expect(roundTo(12.34, 0.25)).toBe(12.25);
    expect(roundTo(12.34, 0)).toBe(12.34);
    expect(roundTo(Number.NaN, 0.5)).toBeNaN();
  });

  it('redondea el peso visible a 0,25 kg o 0,5 lb', () => {
    expect(displayWeight(100.13, 'kg')).toBe(100.25);
    expect(displayWeight(100, 'lb')).toBeCloseTo(220.5, 6);
  });

  it('convierte lo escrito por el usuario a kg con precisión de centésimas', () => {
    expect(inputToKg(100, 'kg')).toBe(100);
    expect(inputToKg(220.46, 'lb')).toBe(100);
    expect(kgToInput(100, 'kg')).toBe(100);
    expect(kgToInput(undefined, 'kg')).toBeUndefined();
  });

  it('formatea números con separadores locales', () => {
    expect(formatNumber(1234.56)).toBe('1.234,6');
    expect(formatNumber(1234.56, 0)).toBe('1.235');
  });

  it('formatea peso y volumen con unidades', () => {
    expect(formatWeight(100, 'kg')).toBe('100 kg');
    expect(formatWeight(100, 'lb')).toBe('220,5 lb');
    expect(formatVolume(1234, 'kg')).toBe('1.234 kg');
    expect(formatVolume(12000, 'kg')).toBe('12k kg');
    expect(formatVolume(100, 'lb')).toBe('220 lb');
  });
});
