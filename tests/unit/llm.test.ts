import { describe, expect, it } from 'vitest';
import { defaultSettings } from '@/domain/constants';
import { settingsSchema } from '@/data/backup/schema';
import type { BodyMetric, MuscleGroup, SetEntry, Settings } from '@/domain/types';
import {
  DEFAULT_LLM_PROVIDER,
  LLM_PROVIDERS,
  LLM_PROVIDER_INFO,
  buildProviderUrl,
  resolveLlmProvider,
} from '@/lib/llm/providers';
import {
  MAX_DIGEST_CHARS,
  buildProgressDigest,
  buildRoutineDigest,
  buildSessionDigest,
  personalContextFrom,
  type ProgressDigestInput,
  type RoutineDigestInput,
  type SessionDigestInput,
} from '@/lib/llm/digests';
import { buildProgressPrompt, buildRoutinePrompt, buildSessionPrompt } from '@/lib/llm/prompts';

const DAY = '2026-12-14';

function makeSet(patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: 'set-1',
    sessionId: 'session-1',
    sessionExerciseId: 'se-1',
    exerciseId: 'ex-bench',
    trackingType: 'weight_reps',
    order: 0,
    kind: 'normal',
    weightKg: 80,
    reps: 10,
    rir: 2,
    completed: true,
    localDate: DAY,
    e1rmKg: 106.7,
    volumeKg: 800,
    ...patch,
  };
}

function sessionInput(patch: Partial<SessionDigestInput> = {}): SessionDigestInput {
  const session: SessionDigestInput['session'] = {
    localDate: DAY,
    status: 'completed',
    routineNameSnapshot: 'Empuje',
    durationSeconds: 3900,
    notes: 'Me sentí bien',
    avgHeartRate: 128,
    maxHeartRate: 162,
  };
  return {
    session,
    mesocycleWeek: {
      week: { index: 1, type: 'accumulation', loadFactor: 1.025, volumeFactor: 1.1 },
      totalWeeks: 4,
    },
    exercises: [
      {
        name: 'Press banca',
        trackingType: 'weight_reps',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps'],
        planned: {
          sets: 3,
          repsMin: 8,
          repsMax: 12,
          targetWeightKg: 80,
          targetRir: 2,
          restSeconds: 120,
          progressionRule: {
            type: 'double_progression',
            weightIncrementKg: 2.5,
            requiredSetsAtTopReps: 3,
          },
        },
        notes: 'Codos bien',
        sets: [
          makeSet({
            id: 'set-warmup',
            order: 0,
            kind: 'warmup',
            weightKg: 40,
            reps: 10,
            rir: undefined,
          }),
          makeSet({ order: 1 }),
          makeSet({
            id: 'set-2',
            order: 2,
            reps: 9,
            rir: 1,
            prTypes: ['max_e1rm'],
          }),
          makeSet({
            id: 'set-pending',
            order: 3,
            completed: false,
          }),
        ],
      },
    ],
    summary: { volumeKg: 5400, sets: 12, reps: 110 },
    muscleTotals: { chest: 3, triceps: 1.5 } as Record<MuscleGroup, number>,
    records: [{ exerciseName: 'Press banca', type: 'max_e1rm', value: 110 }],
    personal: personalContextFrom({ ...defaultSettings(), heightCm: 178 }, [
      { id: 'm1', date: '2026-12-01', weightKg: 78.2 },
    ]),
    ...patch,
  };
}

function routineInput(patch: Partial<RoutineDigestInput> = {}): RoutineDigestInput {
  return {
    routine: { name: 'Torso A', description: 'Fuerza general', weekdays: [1, 4] },
    items: [
      {
        order: 0,
        exerciseName: 'Press banca',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps'],
        movementPattern: 'push',
        trackingType: 'weight_reps',
        sets: 4,
        repsMin: 8,
        repsMax: 12,
        targetWeightKg: 80,
        targetRir: 2,
        restSeconds: 120,
        progressionRule: {
          type: 'double_progression',
          weightIncrementKg: 2.5,
          requiredSetsAtTopReps: 4,
        },
        supersetGroup: 'A',
        notes: 'Pausa al pecho',
      },
      {
        order: 1,
        exerciseName: 'Remo',
        primaryMuscles: ['lats'],
        secondaryMuscles: ['biceps'],
        movementPattern: 'pull',
        sets: 4,
        repsMin: 8,
        repsMax: 10,
        restSeconds: 90,
      },
    ],
    mesocycle: {
      name: 'Base',
      currentWeek: { index: 1, totalWeeks: 4, type: 'accumulation' },
    },
    volumeTargets: {
      chest: { min: 8, max: 20 },
      triceps: { min: 4, max: 14 },
    },
    secondaryMuscleWeight: 0.5,
    personal: personalContextFrom(defaultSettings()),
    ...patch,
  };
}

function progressInput(patch: Partial<ProgressDigestInput> = {}): ProgressDigestInput {
  return {
    rangeLabel: '12 semanas',
    from: '2026-09-15',
    to: '2026-12-07',
    weeks: [
      {
        start: '2026-11-24',
        sessions: 3,
        planned: 3,
        volumeKg: 12400,
        sets: 36,
        durationSeconds: 10800,
        deload: false,
      },
      {
        start: '2026-12-01',
        sessions: 2,
        planned: 3,
        volumeKg: 8000,
        sets: 24,
        durationSeconds: 7200,
        deload: true,
      },
    ],
    totals: { sessions: 5, volumeKg: 20400, sets: 60, durationSeconds: 18000 },
    adherencePct: 83.5,
    streakWeeks: 4,
    muscleTotals: { chest: 24, lats: 12 } as Record<MuscleGroup, number>,
    volumeTargets: { chest: { min: 8, max: 20 } },
    records: [
      {
        exerciseName: 'Press banca',
        type: 'max_e1rm',
        value: 110,
        achievedAt: '2026-11-25T10:00:00.000Z',
      },
    ],
    mesocycle: { name: 'Base', weekIndex: 2, totalWeeks: 4, weekType: 'intensification' },
    bodyMetrics: [
      {
        id: 'm1',
        date: '2026-09-15',
        weightKg: 80,
        measurements: { waistCm: 85, chestCm: 100 },
        vo2max: 42,
        restingHeartRate: 62,
      },
      {
        id: 'm2',
        date: '2026-12-07',
        weightKg: 78,
        measurements: { waistCm: 82 },
        vo2max: 46,
        restingHeartRate: 56,
      },
    ],
    personal: personalContextFrom({ ...defaultSettings(), heightCm: 180 }),
    ...patch,
  };
}

function hasBrokenText(text: string): boolean {
  return text.includes('undefined') || text.includes('NaN');
}

describe('proveedores de LLM', () => {
  it('expone solo ChatGPT, Claude y Gemini, con ChatGPT por defecto', () => {
    expect(LLM_PROVIDERS).toEqual(['chatgpt', 'claude', 'gemini']);
    expect(DEFAULT_LLM_PROVIDER).toBe('chatgpt');
    expect(resolveLlmProvider(undefined)).toBe('chatgpt');
    expect(resolveLlmProvider(null)).toBe('chatgpt');
    expect(resolveLlmProvider('claude')).toBe('claude');
    expect(resolveLlmProvider('otro' as never)).toBe('chatgpt');
  });

  it('arma links con el prompt codificado una sola vez y sin perder caracteres especiales', () => {
    const prompt = 'Analiza mi sesión: 80 kg × 10 & RIR 2.\n¿Quedó forzada? ñandú 100 %';
    const chatgpt = new URL(buildProviderUrl('chatgpt', prompt));
    expect(chatgpt.origin + chatgpt.pathname).toBe('https://chatgpt.com/');
    expect(chatgpt.searchParams.get('q')).toBe(prompt);

    const claude = new URL(buildProviderUrl('claude', prompt));
    expect(claude.origin + claude.pathname).toBe('https://claude.ai/new');
    expect(claude.searchParams.get('q')).toBe(prompt);

    expect(buildProviderUrl('chatgpt', '100 % listo')).not.toContain('%2525');
    expect(buildProviderUrl('gemini', prompt)).toBe('https://gemini.google.com/app');
    expect(LLM_PROVIDER_INFO.gemini.prefill).toBe(false);
    expect(LLM_PROVIDER_INFO.chatgpt.prefill).toBe(true);
    expect(LLM_PROVIDER_INFO.claude.prefill).toBe(true);
  });

  it('el respaldo acepta llmProvider opcional y rechaza valores inválidos', () => {
    const legacy: Partial<Settings> = { ...defaultSettings() };
    delete legacy.llmProvider;
    expect(settingsSchema.safeParse(legacy).success).toBe(true);
    expect(settingsSchema.safeParse({ ...defaultSettings(), llmProvider: 'gemini' }).success).toBe(
      true,
    );
    expect(settingsSchema.safeParse({ ...defaultSettings(), llmProvider: 'otro' }).success).toBe(
      false,
    );
  });
});

describe('contexto personal', () => {
  it('toma el último valor disponible de peso, medidas y salud', () => {
    const metrics: BodyMetric[] = [
      {
        id: '1',
        date: '2026-01-01',
        weightKg: 81,
        measurements: { waistCm: 86, chestCm: 101 },
      },
      {
        id: '3',
        date: '2026-03-01',
        weightKg: 78,
        measurements: { waistCm: 82, armCm: 36 },
        restingHeartRate: 58,
      },
      { id: '2', date: '2026-02-01', weightKg: 79.5, measurements: { waistCm: 84 } },
    ];
    const ctx = personalContextFrom(
      { ...defaultSettings(), heightCm: 178, birthDate: '1994-06-15', maxHeartRate: 190 },
      metrics,
      new Date('2026-06-20T12:00:00'),
    );
    expect(ctx.weightKg).toBe(78);
    expect(ctx.measurements).toEqual({ waistCm: 82, armCm: 36, chestCm: 101 });
    expect(ctx.restingHeartRate).toBe(58);
    expect(ctx.ageYears).toBe(32);
    expect(
      personalContextFrom(defaultSettings(), [], new Date('2026-06-14T12:00:00')).ageYears,
    ).toBeUndefined();
    expect(
      personalContextFrom(
        { ...defaultSettings(), birthDate: '1994-06-15' },
        [],
        new Date('2026-06-14T12:00:00'),
      ).ageYears,
    ).toBe(31);
    expect(
      personalContextFrom({ ...defaultSettings(), birthDate: 'fecha-mala' }, []).ageYears,
    ).toBeUndefined();
  });
});

describe('digest de sesión', () => {
  it('incluye plan, series, RIR, e1RM, notas, récords y datos personales', () => {
    const digest = buildSessionDigest(sessionInput());
    expect(digest).toContain('Fecha: 2026-12-14');
    expect(digest).toContain('Rutina: Empuje');
    expect(digest).toContain('Semana del mesociclo: 2/4 (Acumulación)');
    expect(digest).toContain('Objetivo del usuario: Hipertrofia');
    expect(digest).toContain('Altura: 178 cm');
    expect(digest).toContain('Peso corporal: 78,2 kg');
    expect(digest).toContain('Pecho: 3 · Tríceps: 1,5');
    expect(digest).toContain('### Press banca (primarios: Pecho; secundarios: Tríceps)');
    expect(digest).toContain(
      'Plan: 3 series · 8–12 reps · 80 kg · RIR 2 · descanso 120 s · doble progresión (+2,5 kg tras 3 series al tope)',
    );
    expect(digest).toContain('[calentamiento]: 40 kg × 10');
    expect(digest).toContain('S2: 80 kg × 10 @RIR 2 (e1RM 106,7 kg)');
    expect(digest).toContain('S3 [PR Mayor 1RM estimado]: 80 kg × 9 @RIR 1');
    expect(digest).toContain('S4 [sin completar]');
    expect(digest).toContain('Notas del ejercicio: Codos bien');
    expect(digest).toContain('Notas de la sesión');
    expect(digest).toContain('Press banca: Mayor 1RM estimado — 110 kg');
    expect(hasBrokenText(digest)).toBe(false);
  });

  it('omite los datos personales que no existen y no falla con sesiones vacías', () => {
    const digest = buildSessionDigest(
      sessionInput({
        exercises: [],
        muscleTotals: {} as Record<MuscleGroup, number>,
        records: [],
        summary: { volumeKg: 0, sets: 0, reps: 0 },
        personal: personalContextFrom(defaultSettings(), []),
      }),
    );
    expect(digest).toContain('Objetivo del usuario: Hipertrofia');
    expect(digest).not.toContain('Peso corporal');
    expect(digest).not.toContain('Altura');
    expect(digest).toContain('Sin ejercicios registrados');
    expect(hasBrokenText(digest)).toBe(false);
  });

  it('recorta los datos cuando exceden el tope de largo', () => {
    const manyExercises: SessionDigestInput['exercises'] = Array.from(
      { length: 60 },
      (_, index) => ({
        name: `Ejercicio ${index}`,
        trackingType: 'weight_reps',
        primaryMuscles: ['chest'],
        secondaryMuscles: [],
        planned: { sets: 5, repsMin: 8, repsMax: 12, restSeconds: 90 },
        sets: Array.from({ length: 5 }, (_, setIndex) =>
          makeSet({ id: `set-${index}-${setIndex}`, order: setIndex }),
        ),
      }),
    );
    const digest = buildSessionDigest(sessionInput({ exercises: manyExercises }));
    expect(digest.length).toBeLessThanOrEqual(MAX_DIGEST_CHARS);
    expect(digest).toContain('(datos recortados por largo)');
    // Lo importante (datos personales y cabecera) queda al inicio.
    expect(digest).toContain('Objetivo del usuario: Hipertrofia');
  });

  it('el prompt de sesión pide revisar si quedó forzada, errores y redundancia', () => {
    const prompt = buildSessionPrompt(buildSessionDigest(sessionInput()));
    expect(prompt).toContain('¿Quedó forzada?');
    expect(prompt).toContain('Errores o inconsistencias');
    expect(prompt).toContain('Redundancia');
    expect(prompt).toContain('español de Chile');
    expect(prompt).toContain('## Sesión de entrenamiento');
    expect(encodeURIComponent(prompt).length).toBeLessThan(12000);
  });
});

describe('digest de rutina', () => {
  it('incluye días, frecuencia, ejercicios, plan y series semanales contra objetivos', () => {
    const digest = buildRoutineDigest(routineInput());
    expect(digest).toContain('Nombre: Torso A');
    expect(digest).toContain('Días asignados: Lun, Jue (2 sesiones/semana)');
    expect(digest).toContain('Descripción: Fuerza general');
    expect(digest).toContain('Mesociclo activo: Base · semana actual 2/4 (Acumulación)');
    expect(digest).toContain(
      '1. Press banca — primarios: Pecho; secundarios: Tríceps · empuje · peso y repeticiones',
    );
    expect(digest).toContain(
      'Plan: 4 series · 8–12 reps · 80 kg · RIR 2 · descanso 120 s · doble progresión (+2,5 kg tras 4 series al tope)',
    );
    expect(digest).toContain('Superserie: A');
    expect(digest).toContain('Notas: Pausa al pecho');
    expect(digest).toContain('Pecho: 8 series/sem · objetivo 8–20 (En rango)');
    expect(digest).toContain('Tríceps: 4 series/sem · objetivo 4–14 (En rango)');
    expect(digest).toContain('Dorsales: 8 series/sem');
    expect(digest).toContain('Objetivo del usuario: Hipertrofia');
    expect(hasBrokenText(digest)).toBe(false);
  });

  it('sin días asignados asume una sesión semanal y sin objetivo lo indica', () => {
    const digest = buildRoutineDigest(
      routineInput({
        routine: { name: 'Torso A', weekdays: [] },
        volumeTargets: undefined,
        mesocycle: undefined,
      }),
    );
    expect(digest).toContain('se asume 1 sesión/semana');
    expect(digest).toContain('Pecho: 4 series/sem');
    expect(digest).toContain(' · sin objetivo');
  });

  it('el prompt de rutina pide evaluar si está forzada, errores y redundancia', () => {
    const prompt = buildRoutinePrompt(buildRoutineDigest(routineInput()));
    expect(prompt).toContain('¿Está forzada?');
    expect(prompt).toContain('Errores');
    expect(prompt).toContain('Redundancia');
    expect(prompt).toContain('## Rutina de entrenamiento');
  });
});

describe('digest de progreso', () => {
  it('incluye rango, totales, adherencia, músculos, semanas, salud y récords', () => {
    const digest = buildProgressDigest(progressInput());
    expect(digest).toContain('Rango analizado: 12 semanas (2026-09-15 a 2026-12-07)');
    expect(digest).toContain('Mesociclo activo: Base · semana actual 3/4 (Intensificación)');
    expect(digest).toContain('Totales del rango: 5 sesiones · 20.400 kg · 60 series · 300 min');
    expect(digest).toContain(
      'Adherencia media: 84 % · semanas cumplidas: 1/2 · racha actual: 4 semanas',
    );
    expect(digest).toContain('Objetivo del usuario: Hipertrofia');
    expect(digest).toContain('Altura: 180 cm');
    expect(digest).toContain('Pecho: 12 series/sem · objetivo 8–20 (En rango)');
    expect(digest).toContain('Dorsales: 6 series/sem · sin objetivo');
    expect(digest).toContain('- 11-24: 3 ses · plan 3 ses · 12.400 kg · 36 series · 180 min');
    expect(digest).toContain(
      '- 12-01: 2 ses · plan 3 ses · 8.000 kg · 24 series · 120 min · descarga',
    );
    expect(digest).toContain('Evolución corporal');
    expect(digest).toContain(
      'Peso corporal: 80 kg (2026-09-15) → 78 kg (2026-12-07) · cambio -2 kg',
    );
    expect(digest).toContain('Cintura: 85 → 82 cm · cambio -3 cm');
    expect(digest).toContain('Pecho: 100 cm (2026-09-15)');
    expect(digest).toContain('VO₂ máx.: 42 → 46 · cambio +4');
    expect(digest).toContain('FC en reposo: 62 → 56 ppm · cambio -6 ppm');
    expect(digest).toContain('Press banca: Mayor 1RM estimado — 110 kg (2026-11-25)');
    expect(hasBrokenText(digest)).toBe(false);
  });

  it('limita las semanas mostradas y omite salud si no hay mediciones', () => {
    const weeks = Array.from({ length: 15 }, (_, index) => ({
      start: `2026-01-${String(index + 1).padStart(2, '0')}`,
      sessions: index % 3,
      planned: 3,
      volumeKg: 1000 * index,
      sets: 10,
      durationSeconds: 1800,
      deload: false,
    }));
    const digest = buildProgressDigest(
      progressInput({
        weeks,
        bodyMetrics: [],
        adherencePct: undefined,
        mesocycle: undefined,
      }),
    );
    expect(digest).toContain('Se muestran las últimas 12 de 15 semanas');
    expect(digest).not.toContain('- 01-01:');
    expect(digest).toContain('- 01-04:');
    expect(digest).not.toContain('Evolución corporal');
    expect(digest).toContain('Adherencia media: sin plan semanal asignado');
    expect(digest).toContain('Mesociclo activo: ninguno');
  });

  it('el prompt de progreso pide evaluar tendencia, estancamientos y recomendaciones', () => {
    const prompt = buildProgressPrompt(buildProgressDigest(progressInput()));
    expect(prompt).toContain('Resumen del progreso');
    expect(prompt).toContain('Estancamientos o riesgos');
    expect(prompt).toContain('Recomendaciones concretas');
    expect(prompt).toContain('## Progreso de entrenamiento');
  });
});
