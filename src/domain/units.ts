export const KG_PER_LB = 2.2046226218;

export type Units = 'kg' | 'lb';

export function kgToLb(kg: number): number {
  return kg * KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_PER_LB;
}

export function roundTo(value: number, step: number): number {
  if (!Number.isFinite(value) || step <= 0) return value;
  return Math.round(value / step) * step;
}

/** Redondeo visible: 0,25 kg o 0,5 lb según el spec. */
export function displayWeight(kg: number, units: Units): number {
  return roundTo(units === 'kg' ? kg : kgToLb(kg), units === 'kg' ? 0.25 : 0.5);
}

/** Convierte lo que el usuario escribe a kg con precisión de 0,01. */
export function inputToKg(value: number, units: Units): number {
  const kg = units === 'kg' ? value : lbToKg(value);
  return roundTo(kg, 0.01);
}

export function kgToInput(kg: number | undefined, units: Units): number | undefined {
  if (kg == null) return undefined;
  const converted = units === 'kg' ? kg : kgToLb(kg);
  return roundTo(converted, 0.01);
}

export function formatNumber(value: number, digits = 1): string {
  return new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatWeight(kg: number, units: Units, digits = 1): string {
  return `${formatNumber(displayWeight(kg, units), digits === 0 ? 0 : digits)} ${units}`;
}

export function formatVolume(kg: number, units: Units): string {
  const value = units === 'kg' ? kg : kgToLb(kg);
  if (value >= 10000) {
    return `${formatNumber(value / 1000, 1)}k ${units}`;
  }
  return `${formatNumber(value, 0)} ${units}`;
}
