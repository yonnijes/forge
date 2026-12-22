import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;

const muscleGroupSchema = z.enum([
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
]);

const equipmentSchema = z.enum([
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
]);

const trackingTypeSchema = z.enum([
  'weight_reps',
  'bodyweight_reps',
  'weighted_bodyweight',
  'assisted',
  'timed',
  'reps_time',
]);

const movementPatternSchema = z.enum([
  'push',
  'pull',
  'hinge',
  'squat',
  'core',
  'isometric',
  'other',
]);

const setKindSchema = z.enum(['warmup', 'normal', 'failure', 'drop']);
const recordTypeSchema = z.enum([
  'max_weight',
  'max_reps',
  'max_set_volume',
  'max_e1rm',
  'max_duration',
]);
const sessionStatusSchema = z.enum(['in_progress', 'completed', 'incomplete']);

export const progressionRuleSchema = z.object({
  type: z.enum(['double_progression', 'linear', 'rir_based', 'none']),
  weightIncrementKg: z.number(),
  requiredSetsAtTopReps: z.number().optional(),
  maxRirAllowed: z.number().optional(),
});

export const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameNormalized: z.string(),
  primaryMuscles: z.array(muscleGroupSchema),
  secondaryMuscles: z.array(muscleGroupSchema),
  equipment: z.array(equipmentSchema),
  movementPattern: movementPatternSchema,
  trackingType: trackingTypeSchema,
  isCustom: z.boolean(),
  isFavorite: z.boolean(),
  notes: z.string().optional(),
  imageBlobId: z.string().optional(),
  videoUrl: z.string().optional(),
  progressionParentId: z.string().optional(),
  archivedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const routineItemSchema = z.object({
  exerciseId: z.string(),
  order: z.number(),
  sets: z.number(),
  repsMin: z.number(),
  repsMax: z.number(),
  targetWeightKg: z.number().optional(),
  targetRir: z.number().optional(),
  restSeconds: z.number(),
  targetDurationSeconds: z.number().optional(),
  supersetGroup: z.string().optional(),
  progressionRule: progressionRuleSchema.optional(),
  notes: z.string().optional(),
});

export const routineSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  weekdays: z.array(z.number()),
  items: z.array(routineItemSchema),
  archivedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const sessionSchema = z.object({
  id: z.string(),
  routineId: z.string().optional(),
  routineNameSnapshot: z.string().optional(),
  status: sessionStatusSchema,
  startedAt: z.string(),
  endedAt: z.string().optional(),
  durationSeconds: z.number().optional(),
  mesocycleId: z.string().optional(),
  weekIndex: z.number().optional(),
  notes: z.string().optional(),
  avgHeartRate: z.number().optional(),
  maxHeartRate: z.number().optional(),
  localDate: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const exerciseSnapshotSchema = z.object({
  name: z.string(),
  primaryMuscles: z.array(muscleGroupSchema),
  secondaryMuscles: z.array(muscleGroupSchema),
  trackingType: trackingTypeSchema,
  equipment: z.array(equipmentSchema),
});

export const plannedTargetsSchema = z.object({
  sets: z.number(),
  repsMin: z.number().optional(),
  repsMax: z.number().optional(),
  targetWeightKg: z.number().optional(),
  targetRir: z.number().optional(),
  restSeconds: z.number(),
  targetDurationSeconds: z.number().optional(),
  supersetGroup: z.string().optional(),
  progressionRule: progressionRuleSchema.optional(),
  notes: z.string().optional(),
});

export const sessionExerciseSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  exerciseId: z.string(),
  exerciseSnapshot: exerciseSnapshotSchema,
  planned: plannedTargetsSchema,
  order: z.number(),
  notes: z.string().optional(),
});

export const setEntrySchema = z.object({
  id: z.string(),
  sessionExerciseId: z.string(),
  sessionId: z.string(),
  exerciseId: z.string(),
  trackingType: trackingTypeSchema,
  order: z.number(),
  kind: setKindSchema,
  weightKg: z.number().optional(),
  addedWeightKg: z.number().optional(),
  assistanceKg: z.number().optional(),
  reps: z.number().optional(),
  durationSeconds: z.number().optional(),
  rir: z.number().optional(),
  variant: z.string().optional(),
  quality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  completed: z.boolean(),
  completedAt: z.string().optional(),
  restSecondsUsed: z.number().optional(),
  notes: z.string().optional(),
  localDate: z.string(),
  e1rmKg: z.number().optional(),
  volumeKg: z.number().optional(),
  prTypes: z.array(recordTypeSchema).optional(),
});

export const personalRecordSchema = z.object({
  id: z.string(),
  exerciseId: z.string(),
  type: recordTypeSchema,
  value: z.number(),
  setId: z.string(),
  sessionId: z.string(),
  achievedAt: z.string(),
});

export const mesocycleWeekSchema = z.object({
  index: z.number(),
  type: z.enum(['accumulation', 'intensification', 'deload']),
  loadFactor: z.number(),
  repsMin: z.number().optional(),
  repsMax: z.number().optional(),
  targetRir: z.number().optional(),
  volumeFactor: z.number(),
  summaryText: z.string().optional(),
});

export const mesocycleSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  weeks: z.array(mesocycleWeekSchema),
  volumeTargets: z.record(
    z.string(),
    z.object({ min: z.number(), max: z.number() }),
  ),
  active: z.boolean(),
  createdAt: z.string(),
});

export const bodyMetricSchema = z.object({
  id: z.string(),
  date: z.string(),
  weightKg: z.number().optional(),
  measurements: z.record(z.string(), z.number()).optional(),
  vo2max: z.number().optional(),
  vo2maxSource: z.enum(['manual', 'apple_health']).optional(),
  restingHeartRate: z.number().optional(),
});

export const settingsSchema = z.object({
  id: z.literal('singleton'),
  units: z.enum(['kg', 'lb']),
  theme: z.enum(['light', 'dark', 'auto']),
  e1rmFormula: z.enum(['epley', 'brzycki']),
  defaultRestSeconds: z.number(),
  restSound: z.boolean(),
  effectiveSetMaxRir: z.number(),
  secondaryMuscleWeight: z.number(),
  goal: z.enum(['strength', 'hypertrophy', 'endurance', 'skill', 'mixed']),
  heightCm: z.number().optional(),
  birthDate: z.string().optional(),
  maxHeartRate: z.number().optional(),
  lastBackupAt: z.string().optional(),
  schemaVersion: z.number(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
  backupReminderDays: z.number().optional(),
  streakThresholdPct: z.number().optional(),
  useRirForE1rm: z.boolean().optional(),
  llmProvider: z.enum(['chatgpt', 'claude', 'gemini']).optional(),
  seedVersion: z.number().optional(),
});

export const progressionOverrideSchema = z.object({
  id: z.string(),
  exerciseId: z.string(),
  routineId: z.string().optional(),
  weightKg: z.number(),
  repsMin: z.number().optional(),
  createdAt: z.string(),
  appliedSessionId: z.string().optional(),
});

export const blobPayloadSchema = z.object({
  id: z.string(),
  mime: z.string(),
  dataUrl: z.string(),
});

export const backupDataSchema = z.object({
  exercises: z.array(exerciseSchema),
  routines: z.array(routineSchema),
  sessions: z.array(sessionSchema),
  sessionExercises: z.array(sessionExerciseSchema),
  sets: z.array(setEntrySchema),
  records: z.array(personalRecordSchema),
  mesocycles: z.array(mesocycleSchema),
  bodyMetrics: z.array(bodyMetricSchema),
  settings: settingsSchema.optional(),
  progressionOverrides: z.array(progressionOverrideSchema).optional(),
  blobs: z.array(blobPayloadSchema).optional(),
});

export const backupSchema = z.object({
  app: z.union([z.literal('forge'), z.literal('entreno')]),
  schemaVersion: z.number(),
  exportedAt: z.string(),
  data: backupDataSchema,
});

export const encryptedBackupSchema = z.object({
  app: z.literal('forge'),
  encrypted: z.literal(true),
  version: z.literal(1),
  salt: z.string(),
  iv: z.string(),
  data: z.string(),
});

export const routineTemplateSchema = z.object({
  app: z.literal('forge'),
  kind: z.literal('routine-template'),
  schemaVersion: z.number(),
  exportedAt: z.string(),
  routine: routineSchema.omit({ id: true, createdAt: true, updatedAt: true, archivedAt: true }),
  exercises: z.array(exerciseSchema),
});

export type BackupFile = z.infer<typeof backupSchema>;
export type EncryptedBackup = z.infer<typeof encryptedBackupSchema>;
export type RoutineTemplateFileZ = z.infer<typeof routineTemplateSchema>;
