import { differenceInYears, parseISO } from 'date-fns';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { rangeStatus } from '@/domain/effective-sets';
import { formatNumber } from '@/domain/units';
import {
  goalLabels,
  muscleLabels,
  recordLabels,
  sessionStatusLabels,
  setKindLabels,
  trackingTypeLabels,
  weekTypeLabels,
  weekdayLabels,
  movementPatternLabels,
} from '@/i18n/es';
import { formatRecordValue, rangeStatusLabel } from '@/lib/display';
import type {
  BodyMetric,
  MesocycleWeek,
  MovementPattern,
  MuscleGroup,
  PlannedTargets,
  ProgressionRule,
  RecordType,
  Session,
  SetEntry,
  Settings,
  TrackingType,
  TrainingGoal,
} from '@/domain/types';

/** Tope de caracteres del bloque de datos para que el link no crezca sin control. */
export const MAX_DIGEST_CHARS = 3500;

const MEASUREMENT_LABELS: Record<string, string> = {
  waistCm: 'Cintura',
  chestCm: 'Pecho',
  hipsCm: 'Cadera',
  armCm: 'Brazo',
  thighCm: 'Muslo',
  neckCm: 'Cuello',
};

const MAX_EXERCISE_SETS = 10;
const MAX_WEEKS_SHOWN = 12;

function fmt(value: number, digits = 1): string {
  return formatNumber(value, digits);
}

function dateOnly(iso: string | undefined): string {
  return iso ? iso.slice(0, 10) : '—';
}

function measurementLabel(key: string): string {
  return MEASUREMENT_LABELS[key] ?? key.replace(/Cm$/, '');
}

function muscleList(muscles: MuscleGroup[]): string {
  return muscles.map((muscle) => muscleLabels[muscle]).join(', ');
}

function signed(value: number, digits = 1): string {
  if (value > 0) return `+${fmt(value, digits)}`;
  if (value < 0) return `-${fmt(Math.abs(value), digits)}`;
  return fmt(0, digits);
}

function ageFromBirthDate(birthDate: string | undefined, today: Date): number | undefined {
  if (!birthDate) return undefined;
  const birth = parseISO(birthDate);
  if (Number.isNaN(birth.getTime())) return undefined;
  const age = differenceInYears(today, birth);
  return age >= 0 && age < 130 ? age : undefined;
}

export interface PersonalContext {
  goal: TrainingGoal;
  heightCm?: number;
  ageYears?: number;
  maxHeartRate?: number;
  weightKg?: number;
  measurements?: Record<string, number>;
  vo2max?: number;
  restingHeartRate?: number;
}

/**
 * Arma el contexto personal a partir de los ajustes y lo último registrado en mediciones.
 * Lo que no exista simplemente no aparece en el prompt.
 */
export function personalContextFrom(
  settings: Pick<Settings, 'goal' | 'heightCm' | 'birthDate' | 'maxHeartRate'>,
  metrics: BodyMetric[] = [],
  today: Date = new Date(),
): PersonalContext {
  const sorted = [...metrics].sort((a, b) => b.date.localeCompare(a.date));
  const measurements: Record<string, number> = {};
  for (const metric of sorted) {
    for (const [key, value] of Object.entries(metric.measurements ?? {})) {
      if (value != null && measurements[key] == null) measurements[key] = value;
    }
  }
  return {
    goal: settings.goal,
    heightCm: settings.heightCm,
    ageYears: ageFromBirthDate(settings.birthDate, today),
    maxHeartRate: settings.maxHeartRate,
    weightKg: sorted.find((metric) => metric.weightKg != null)?.weightKg,
    measurements: Object.keys(measurements).length > 0 ? measurements : undefined,
    vo2max: sorted.find((metric) => metric.vo2max != null)?.vo2max,
    restingHeartRate: sorted.find((metric) => metric.restingHeartRate != null)?.restingHeartRate,
  };
}

function personalLines(personal: PersonalContext): string[] {
  const lines = [`Objetivo del usuario: ${goalLabels[personal.goal]}`];
  const profile: string[] = [];
  if (personal.ageYears != null) profile.push(`Edad: ${personal.ageYears} años`);
  if (personal.heightCm != null) profile.push(`Altura: ${fmt(personal.heightCm, 0)} cm`);
  if (personal.maxHeartRate != null) profile.push(`FC máx.: ${personal.maxHeartRate} ppm`);
  if (profile.length > 0) lines.push(profile.join(' · '));

  const body: string[] = [];
  if (personal.weightKg != null) body.push(`Peso corporal: ${fmt(personal.weightKg)} kg`);
  for (const [key, value] of Object.entries(personal.measurements ?? {})) {
    body.push(`${measurementLabel(key)}: ${fmt(value)} cm`);
  }
  if (body.length > 0) lines.push(body.join(' · '));

  const health: string[] = [];
  if (personal.vo2max != null) health.push(`VO₂ máx.: ${fmt(personal.vo2max)}`);
  if (personal.restingHeartRate != null) {
    health.push(`FC en reposo: ${personal.restingHeartRate} ppm`);
  }
  if (health.length > 0) lines.push(health.join(' · '));
  return lines;
}

function personalSection(personal: PersonalContext | undefined): string | undefined {
  if (!personal) return undefined;
  return ['## Datos personales', ...personalLines(personal).map((line) => `- ${line}`)].join('\n');
}

export function clampDigest(text: string, maxChars = MAX_DIGEST_CHARS): string {
  if (text.length <= maxChars) return text;
  const marker = '\n… (datos recortados por largo)';
  const budget = Math.max(0, maxChars - marker.length);
  const cut = text.lastIndexOf('\n', budget);
  const sliced = cut > budget * 0.5 ? text.slice(0, cut) : text.slice(0, budget);
  return `${sliced.trimEnd()}${marker}`;
}

function progressionLabel(rule: ProgressionRule | undefined): string | undefined {
  if (!rule || rule.type === 'none') return undefined;
  switch (rule.type) {
    case 'double_progression': {
      const top = rule.requiredSetsAtTopReps
        ? ` tras ${rule.requiredSetsAtTopReps} series al tope`
        : '';
      return `doble progresión (+${fmt(rule.weightIncrementKg, 1)} kg${top})`;
    }
    case 'linear':
      return `lineal (+${fmt(rule.weightIncrementKg, 1)} kg)`;
    case 'rir_based':
      return `según RIR${rule.maxRirAllowed != null ? ` (RIR máx. ${rule.maxRirAllowed})` : ''}`;
  }
}

function plannedLabel(planned: PlannedTargets, trackingType: TrackingType): string {
  const parts: string[] = [`${planned.sets} series`];
  if (trackingType === 'timed') {
    if (planned.targetDurationSeconds != null) parts.push(`${planned.targetDurationSeconds} s`);
  } else if (planned.repsMin != null && planned.repsMax != null) {
    parts.push(
      planned.repsMin === planned.repsMax
        ? `${planned.repsMin} reps`
        : `${planned.repsMin}–${planned.repsMax} reps`,
    );
  } else if (planned.repsMin != null) {
    parts.push(`${planned.repsMin}+ reps`);
  }
  if (planned.targetWeightKg != null) parts.push(`${fmt(planned.targetWeightKg)} kg`);
  if (planned.targetRir != null) parts.push(`RIR ${planned.targetRir}`);
  if (planned.restSeconds > 0) parts.push(`descanso ${planned.restSeconds} s`);
  if (planned.supersetGroup) parts.push(`superserie ${planned.supersetGroup}`);
  const progression = progressionLabel(planned.progressionRule);
  if (progression) parts.push(progression);
  return parts.join(' · ');
}

function setValues(set: SetEntry): string {
  const rir = set.rir != null ? ` @RIR ${set.rir}` : '';
  let base: string;
  switch (set.trackingType) {
    case 'weight_reps':
      base = `${set.weightKg != null ? `${fmt(set.weightKg)} kg` : '—'} × ${set.reps ?? 0}${rir}`;
      break;
    case 'bodyweight_reps':
      base = `${set.reps ?? 0} reps${rir}`;
      break;
    case 'weighted_bodyweight':
      base = `lastre +${set.addedWeightKg != null ? `${fmt(set.addedWeightKg)} kg` : '0 kg'} × ${set.reps ?? 0}${rir}`;
      break;
    case 'assisted':
      base = `asist. -${set.assistanceKg != null ? `${fmt(set.assistanceKg)} kg` : '0 kg'} × ${set.reps ?? 0}${rir}`;
      break;
    case 'timed':
      base = `${set.durationSeconds ?? 0} s`;
      break;
    case 'reps_time':
      base = `${set.reps ?? 0} reps + ${set.durationSeconds ?? 0} s${rir}`;
      break;
  }
  const extra: string[] = [];
  if (set.e1rmKg != null && set.trackingType !== 'timed') extra.push(`e1RM ${fmt(set.e1rmKg)} kg`);
  if (set.restSecondsUsed != null) extra.push(`descanso ${set.restSecondsUsed} s`);
  if (set.notes) extra.push(`nota: ${set.notes}`);
  return extra.length > 0 ? `${base} (${extra.join(' · ')})` : base;
}

function setLine(set: SetEntry, index: number): string {
  const tags: string[] = [];
  if (set.kind === 'warmup') tags.push('calentamiento');
  else if (set.kind !== 'normal') tags.push(setKindLabels[set.kind].toLowerCase());
  if (!set.completed) tags.push('sin completar');
  if ((set.prTypes?.length ?? 0) > 0) {
    tags.push(`PR ${(set.prTypes ?? []).map((type) => recordLabels[type]).join(', ')}`);
  }
  const prefix = tags.length > 0 ? ` [${tags.join('; ')}]` : '';
  return `- S${index + 1}${prefix}: ${setValues(set)}`;
}

export interface SessionDigestInput {
  session: Pick<
    Session,
    | 'localDate'
    | 'status'
    | 'routineNameSnapshot'
    | 'durationSeconds'
    | 'notes'
    | 'avgHeartRate'
    | 'maxHeartRate'
  >;
  mesocycleWeek?: { week: MesocycleWeek; totalWeeks: number };
  exercises: Array<{
    name: string;
    trackingType: TrackingType;
    primaryMuscles: MuscleGroup[];
    secondaryMuscles: MuscleGroup[];
    planned: PlannedTargets;
    sets: SetEntry[];
    notes?: string;
  }>;
  summary: { volumeKg: number; sets: number; reps: number };
  muscleTotals: Record<MuscleGroup, number>;
  records: Array<{ exerciseName: string; type: RecordType; value: number }>;
  personal?: PersonalContext;
}

export function buildSessionDigest(input: SessionDigestInput): string {
  const { session } = input;
  const lines: string[] = ['## Sesión de entrenamiento'];

  const header: string[] = [
    `Fecha: ${dateOnly(session.localDate)}`,
    `Rutina: ${session.routineNameSnapshot ?? 'Sesión libre'}`,
    `Estado: ${sessionStatusLabels[session.status]}`,
  ];
  if (session.durationSeconds != null) {
    header.push(`Duración: ${Math.round(session.durationSeconds / 60)} min`);
  }
  if (input.mesocycleWeek) {
    const { week, totalWeeks } = input.mesocycleWeek;
    header.push(
      `Semana del mesociclo: ${week.index + 1}/${totalWeeks} (${weekTypeLabels[week.type]})`,
    );
  }
  lines.push(header.join(' · '));

  lines.push(
    `Volumen: ${fmt(input.summary.volumeKg, 0)} kg · ${input.summary.sets} series · ${input.summary.reps} reps`,
  );
  const hr: string[] = [];
  if (session.avgHeartRate != null) hr.push(`prom. ${session.avgHeartRate} ppm`);
  if (session.maxHeartRate != null) hr.push(`máx. ${session.maxHeartRate} ppm`);
  if (hr.length > 0) lines.push(`FC: ${hr.join(' · ')}`);

  const personal = personalSection(input.personal);
  if (personal) lines.push('', personal);

  if (session.notes) {
    lines.push('', '## Notas de la sesión', session.notes.trim());
  }

  const muscleEntries = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    value: input.muscleTotals[muscle] ?? 0,
  }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  if (muscleEntries.length > 0) {
    lines.push('', '## Series efectivas por grupo muscular (en la sesión)');
    lines.push(
      muscleEntries
        .map((entry) => `${muscleLabels[entry.muscle]}: ${fmt(entry.value)}`)
        .join(' · '),
    );
  }

  lines.push('', '## Ejercicios');
  if (input.exercises.length === 0) lines.push('- Sin ejercicios registrados');
  for (const exercise of input.exercises) {
    const muscles = [`primarios: ${muscleList(exercise.primaryMuscles)}`];
    if (exercise.secondaryMuscles.length > 0) {
      muscles.push(`secundarios: ${muscleList(exercise.secondaryMuscles)}`);
    }
    lines.push(`### ${exercise.name} (${muscles.join('; ')})`);
    lines.push(`Plan: ${plannedLabel(exercise.planned, exercise.trackingType)}`);
    const sets = [...exercise.sets].sort((a, b) => a.order - b.order);
    sets.slice(0, MAX_EXERCISE_SETS).forEach((set, index) => lines.push(setLine(set, index)));
    if (sets.length > MAX_EXERCISE_SETS) {
      lines.push(`- … y ${sets.length - MAX_EXERCISE_SETS} series más`);
    }
    if (exercise.notes) lines.push(`Notas del ejercicio: ${exercise.notes}`);
  }

  if (input.records.length > 0) {
    lines.push('', '## Récords de la sesión');
    for (const record of input.records.slice(0, 10)) {
      lines.push(
        `- ${record.exerciseName}: ${recordLabels[record.type]} — ${formatRecordValue(record.type, record.value, 'kg')}`,
      );
    }
  }

  return clampDigest(lines.join('\n'));
}

export interface RoutineDigestItem {
  order: number;
  exerciseName: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  movementPattern?: MovementPattern;
  trackingType?: TrackingType;
  sets: number;
  repsMin: number;
  repsMax: number;
  targetWeightKg?: number;
  targetRir?: number;
  restSeconds: number;
  targetDurationSeconds?: number;
  progressionRule?: ProgressionRule;
  supersetGroup?: string;
  notes?: string;
}

export interface RoutineDigestInput {
  routine: { name: string; description?: string; weekdays: number[] };
  items: RoutineDigestItem[];
  mesocycle?: {
    name: string;
    currentWeek?: { index: number; totalWeeks: number; type: MesocycleWeek['type'] };
  };
  volumeTargets?: Partial<Record<MuscleGroup, { min: number; max: number }>>;
  secondaryMuscleWeight: number;
  personal?: PersonalContext;
}

function routineItemPlan(item: RoutineDigestItem): string {
  const parts: string[] = [`${item.sets} series`];
  if (item.repsMin === item.repsMax) parts.push(`${item.repsMin} reps`);
  else parts.push(`${item.repsMin}–${item.repsMax} reps`);
  if (item.targetWeightKg != null) parts.push(`${fmt(item.targetWeightKg)} kg`);
  if (item.targetRir != null) parts.push(`RIR ${item.targetRir}`);
  if (item.targetDurationSeconds != null) parts.push(`${item.targetDurationSeconds} s`);
  if (item.restSeconds > 0) parts.push(`descanso ${item.restSeconds} s`);
  const progression = progressionLabel(item.progressionRule);
  if (progression) parts.push(progression);
  return parts.join(' · ');
}

export function buildRoutineDigest(input: RoutineDigestInput): string {
  const weekdays = input.routine.weekdays;
  const frequency = weekdays.length > 0 ? weekdays.length : 1;
  const lines: string[] = ['## Rutina de entrenamiento'];

  lines.push(`Nombre: ${input.routine.name}`);
  if (weekdays.length > 0) {
    const dayLabels = weekdays.map((day) => weekdayLabels[day] ?? String(day)).join(', ');
    lines.push(`Días asignados: ${dayLabels} (${frequency} sesiones/semana)`);
  } else {
    lines.push('Días asignados: ninguno (se asume 1 sesión/semana para el cálculo)');
  }
  if (input.routine.description) lines.push(`Descripción: ${input.routine.description.trim()}`);
  const totalSets = input.items.reduce((sum, item) => sum + item.sets, 0);
  lines.push(`Ejercicios: ${input.items.length} · ${totalSets} series por sesión`);
  if (input.mesocycle) {
    const current = input.mesocycle.currentWeek;
    const weekText = current
      ? ` · semana actual ${current.index + 1}/${current.totalWeeks} (${weekTypeLabels[current.type]})`
      : '';
    lines.push(`Mesociclo activo: ${input.mesocycle.name}${weekText}`);
  }

  const personal = personalSection(input.personal);
  if (personal) lines.push('', personal);

  lines.push('', '## Ejercicios de la rutina');
  const items = [...input.items].sort((a, b) => a.order - b.order);
  if (items.length === 0) lines.push('- Sin ejercicios');
  items.forEach((item, index) => {
    const muscles = [`primarios: ${muscleList(item.primaryMuscles)}`];
    if (item.secondaryMuscles.length > 0) {
      muscles.push(`secundarios: ${muscleList(item.secondaryMuscles)}`);
    }
    const meta: string[] = [muscles.join('; ')];
    if (item.movementPattern) meta.push(movementPatternLabels[item.movementPattern].toLowerCase());
    if (item.trackingType) meta.push(trackingTypeLabels[item.trackingType].toLowerCase());
    lines.push(`${index + 1}. ${item.exerciseName} — ${meta.join(' · ')}`);
    lines.push(`   Plan: ${routineItemPlan(item)}`);
    if (item.supersetGroup) lines.push(`   Superserie: ${item.supersetGroup}`);
    if (item.notes) lines.push(`   Notas: ${item.notes.trim()}`);
  });

  const weekly = new Map<MuscleGroup, number>();
  for (const item of input.items) {
    for (const muscle of item.primaryMuscles) {
      weekly.set(muscle, (weekly.get(muscle) ?? 0) + item.sets * frequency);
    }
    for (const muscle of item.secondaryMuscles) {
      weekly.set(
        muscle,
        (weekly.get(muscle) ?? 0) + item.sets * frequency * input.secondaryMuscleWeight,
      );
    }
  }
  const weeklyEntries = [...weekly.entries()].sort((a, b) => b[1] - a[1]);
  if (weeklyEntries.length > 0) {
    lines.push(
      '',
      `## Series planificadas por semana (frecuencia ${frequency}×; secundarios al ${Math.round(input.secondaryMuscleWeight * 100)} %)`,
    );
    for (const [muscle, value] of weeklyEntries) {
      const target = input.volumeTargets?.[muscle];
      const targetText = target
        ? ` · objetivo ${target.min}–${target.max} (${rangeStatusLabel(rangeStatus(value, target))})`
        : ' · sin objetivo';
      lines.push(`- ${muscleLabels[muscle]}: ${fmt(value)} series/sem${targetText}`);
    }
  }

  return clampDigest(lines.join('\n'));
}

export interface ProgressWeekDigest {
  start: string;
  sessions: number;
  planned?: number;
  volumeKg: number;
  sets: number;
  durationSeconds: number;
  deload?: boolean;
}

export interface ProgressDigestInput {
  rangeLabel: string;
  from: string;
  to: string;
  weeks: ProgressWeekDigest[];
  totals: { sessions: number; volumeKg: number; sets: number; durationSeconds: number };
  adherencePct?: number;
  streakWeeks: number;
  muscleTotals: Record<MuscleGroup, number>;
  volumeTargets?: Partial<Record<MuscleGroup, { min: number; max: number }>>;
  records: Array<{
    exerciseName: string;
    type: RecordType;
    value: number;
    achievedAt: string;
  }>;
  mesocycle?: {
    name: string;
    weekIndex: number | null;
    totalWeeks: number;
    weekType?: MesocycleWeek['type'];
  };
  bodyMetrics?: BodyMetric[];
  personal?: PersonalContext;
}

function bodyMetricsLines(metrics: BodyMetric[]): string[] {
  if (metrics.length === 0) return [];
  const sorted = [...metrics].sort((a, b) => a.date.localeCompare(b.date));
  const lines: string[] = [];

  const weights = sorted.filter(
    (metric): metric is BodyMetric & { weightKg: number } => metric.weightKg != null,
  );
  if (weights.length > 0) {
    const first = weights[0]!;
    const last = weights[weights.length - 1]!;
    if (weights.length === 1) {
      lines.push(`Peso corporal: ${fmt(last.weightKg)} kg (${dateOnly(last.date)})`);
    } else {
      const values = weights.map((metric) => metric.weightKg);
      lines.push(
        `Peso corporal: ${fmt(first.weightKg)} kg (${dateOnly(first.date)}) → ${fmt(last.weightKg)} kg (${dateOnly(last.date)}) · cambio ${signed(last.weightKg - first.weightKg)} kg · mín ${fmt(Math.min(...values))} / máx ${fmt(Math.max(...values))}`,
      );
    }
  }

  const measurementKeys = [
    ...new Set(sorted.flatMap((metric) => Object.keys(metric.measurements ?? {}))),
  ];
  for (const key of measurementKeys) {
    const entries = sorted
      .map((metric) => ({ date: metric.date, value: metric.measurements?.[key] }))
      .filter((entry): entry is { date: string; value: number } => entry.value != null);
    if (entries.length === 0) continue;
    const first = entries[0]!;
    const last = entries[entries.length - 1]!;
    if (entries.length === 1) {
      lines.push(`${measurementLabel(key)}: ${fmt(last.value)} cm (${dateOnly(last.date)})`);
    } else {
      lines.push(
        `${measurementLabel(key)}: ${fmt(first.value)} → ${fmt(last.value)} cm · cambio ${signed(last.value - first.value)} cm`,
      );
    }
  }

  const vo2 = sorted.filter(
    (metric): metric is BodyMetric & { vo2max: number } => metric.vo2max != null,
  );
  if (vo2.length > 0) {
    const first = vo2[0]!;
    const last = vo2[vo2.length - 1]!;
    lines.push(
      vo2.length === 1
        ? `VO₂ máx.: ${fmt(last.vo2max)} (${dateOnly(last.date)})`
        : `VO₂ máx.: ${fmt(first.vo2max)} → ${fmt(last.vo2max)} · cambio ${signed(last.vo2max - first.vo2max)}`,
    );
  }

  const resting = sorted.filter(
    (metric): metric is BodyMetric & { restingHeartRate: number } =>
      metric.restingHeartRate != null,
  );
  if (resting.length > 0) {
    const first = resting[0]!;
    const last = resting[resting.length - 1]!;
    lines.push(
      resting.length === 1
        ? `FC en reposo: ${last.restingHeartRate} ppm (${dateOnly(last.date)})`
        : `FC en reposo: ${first.restingHeartRate} → ${last.restingHeartRate} ppm · cambio ${signed(last.restingHeartRate - first.restingHeartRate, 0)} ppm`,
    );
  }

  return lines;
}

export function buildProgressDigest(input: ProgressDigestInput): string {
  const lines: string[] = ['## Progreso de entrenamiento'];
  lines.push(
    `Rango analizado: ${input.rangeLabel} (${dateOnly(input.from)} a ${dateOnly(input.to)})`,
  );

  if (input.mesocycle) {
    const current =
      input.mesocycle.weekIndex != null && input.mesocycle.weekType
        ? ` · semana actual ${input.mesocycle.weekIndex + 1}/${input.mesocycle.totalWeeks} (${weekTypeLabels[input.mesocycle.weekType]})`
        : '';
    lines.push(`Mesociclo activo: ${input.mesocycle.name}${current}`);
  } else {
    lines.push('Mesociclo activo: ninguno');
  }

  lines.push(
    `Totales del rango: ${input.totals.sessions} sesiones · ${fmt(input.totals.volumeKg, 0)} kg · ${input.totals.sets} series · ${Math.round(input.totals.durationSeconds / 60)} min`,
  );

  const withPlan = input.weeks.filter((week) => (week.planned ?? 0) > 0);
  const completedPlan = withPlan.filter((week) => week.sessions >= (week.planned ?? 0)).length;
  const adherence =
    input.adherencePct != null ? `${fmt(input.adherencePct, 0)} %` : 'sin plan semanal asignado';
  const planText =
    withPlan.length > 0 ? ` · semanas cumplidas: ${completedPlan}/${withPlan.length}` : '';
  lines.push(
    `Adherencia media: ${adherence}${planText} · racha actual: ${input.streakWeeks} semanas`,
  );

  const personal = personalSection(input.personal);
  if (personal) lines.push('', personal);

  const weeksCount = Math.max(1, input.weeks.length);
  const muscleEntries = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    value: input.muscleTotals[muscle] ?? 0,
  }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  lines.push(
    '',
    `## Series efectivas por grupo muscular (promedio semanal sobre ${input.weeks.length} semanas)`,
  );
  if (muscleEntries.length === 0) {
    lines.push('- Sin series efectivas en el rango');
  } else {
    for (const entry of muscleEntries) {
      const weekly = entry.value / weeksCount;
      const target = input.volumeTargets?.[entry.muscle];
      const targetText = target
        ? ` · objetivo ${target.min}–${target.max} (${rangeStatusLabel(rangeStatus(weekly, target))})`
        : ' · sin objetivo';
      lines.push(`- ${muscleLabels[entry.muscle]}: ${fmt(weekly)} series/sem${targetText}`);
    }
  }

  lines.push('', '## Semanas');
  if (input.weeks.length === 0) {
    lines.push('- Sin semanas en el rango');
  } else {
    if (input.weeks.length > MAX_WEEKS_SHOWN) {
      lines.push(
        `- Se muestran las últimas ${MAX_WEEKS_SHOWN} de ${input.weeks.length} semanas; los totales de arriba incluyen todo el rango.`,
      );
    }
    for (const week of input.weeks.slice(-MAX_WEEKS_SHOWN)) {
      const plan = week.planned != null && week.planned > 0 ? ` · plan ${week.planned} ses` : '';
      const deload = week.deload ? ' · descarga' : '';
      lines.push(
        `- ${dateOnly(week.start).slice(5)}: ${week.sessions} ses${plan} · ${fmt(week.volumeKg, 0)} kg · ${week.sets} series · ${Math.round(week.durationSeconds / 60)} min${deload}`,
      );
    }
  }

  const bodyLines = bodyMetricsLines(input.bodyMetrics ?? []);
  if (bodyLines.length > 0) {
    lines.push('', '## Evolución corporal');
    for (const line of bodyLines) lines.push(`- ${line}`);
  }

  if (input.records.length > 0) {
    lines.push('', '## Récords recientes');
    for (const record of input.records.slice(0, 10)) {
      lines.push(
        `- ${record.exerciseName}: ${recordLabels[record.type]} — ${formatRecordValue(record.type, record.value, 'kg')} (${dateOnly(record.achievedAt)})`,
      );
    }
  }

  return clampDigest(lines.join('\n'));
}
