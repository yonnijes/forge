import type {
  Equipment,
  Mesocycle,
  MesocycleWeek,
  MuscleGroup,
  MovementPattern,
  RecordType,
  Settings,
  SetKind,
  ThemeMode,
  TrackingType,
  TrainingGoal,
} from './types';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'chest',
  'lats',
  'upper_back',
  'lower_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
];

export const TRACKING_TYPES: TrackingType[] = [
  'weight_reps',
  'bodyweight_reps',
  'weighted_bodyweight',
  'assisted',
  'timed',
  'reps_time',
];

export const MOVEMENT_PATTERNS: MovementPattern[] = [
  'push',
  'pull',
  'hinge',
  'squat',
  'core',
  'isometric',
  'other',
];

export const EQUIPMENT: Equipment[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'pullup_bar',
  'parallel_bars',
  'rings',
  'kettlebell',
  'band',
  'other',
];

export const SET_KINDS: SetKind[] = ['warmup', 'normal', 'failure', 'drop'];

export const RECORD_TYPES: RecordType[] = [
  'max_weight',
  'max_reps',
  'max_set_volume',
  'max_e1rm',
  'max_duration',
];

export const GOALS: TrainingGoal[] = [
  'strength',
  'hypertrophy',
  'endurance',
  'skill',
  'mixed',
];

export const THEMES: ThemeMode[] = ['light', 'dark', 'auto'];

export const MESOCYCLE_WEEK_TYPES: MesocycleWeek['type'][] = [
  'accumulation',
  'intensification',
  'deload',
];

export const DEFAULT_SETTINGS: Settings = {
  id: 'singleton',
  units: 'kg',
  theme: 'auto',
  e1rmFormula: 'epley',
  defaultRestSeconds: 90,
  restSound: true,
  effectiveSetMaxRir: 4,
  secondaryMuscleWeight: 0.5,
  goal: 'hypertrophy',
  schemaVersion: 1,
  weekStartsOn: 1,
  backupReminderDays: 14,
  streakThresholdPct: 80,
  useRirForE1rm: true,
  llmProvider: 'chatgpt',
};

export function defaultSettings(): Settings {
  return { ...DEFAULT_SETTINGS };
}

export const DEFAULT_MESOCYCLE_WEEKS: MesocycleWeek[] = [
  {
    index: 0,
    type: 'accumulation',
    loadFactor: 1,
    repsMin: 8,
    repsMax: 12,
    targetRir: 3,
    volumeFactor: 1,
    summaryText: 'Esta semana sumas volumen con cargas moderadas.',
  },
  {
    index: 1,
    type: 'accumulation',
    loadFactor: 1.025,
    repsMin: 8,
    repsMax: 12,
    targetRir: 2,
    volumeFactor: 1.1,
    summaryText: 'Esta semana sumas volumen con cargas moderadas.',
  },
  {
    index: 2,
    type: 'intensification',
    loadFactor: 1.05,
    repsMin: 5,
    repsMax: 8,
    targetRir: 1,
    volumeFactor: 1.1,
    summaryText: 'Esta semana suben las cargas y bajan las repeticiones.',
  },
  {
    index: 3,
    type: 'deload',
    loadFactor: 0.875,
    repsMin: 6,
    repsMax: 8,
    targetRir: 4,
    volumeFactor: 0.55,
    summaryText:
      'Semana de recuperación: menos volumen y carga. Una meseta planificada no es un estancamiento.',
  },
];

export function createMesocycle(name: string, startDate: string): Mesocycle {
  return {
    id: crypto.randomUUID(),
    name,
    startDate,
    weeks: DEFAULT_MESOCYCLE_WEEKS.map((w) => ({ ...w })),
    volumeTargets: {
      chest: { min: 8, max: 20 },
      lats: { min: 8, max: 20 },
      quads: { min: 8, max: 20 },
      hamstrings: { min: 6, max: 16 },
      glutes: { min: 4, max: 14 },
      front_delts: { min: 4, max: 12 },
      side_delts: { min: 4, max: 16 },
      biceps: { min: 4, max: 14 },
      triceps: { min: 4, max: 14 },
      abs: { min: 4, max: 16 },
    },
    active: true,
    createdAt: new Date().toISOString(),
  };
}
