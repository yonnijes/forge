export type MuscleGroup =
  | 'chest'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs';

export type TrackingType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'weighted_bodyweight'
  | 'assisted'
  | 'timed'
  | 'reps_time';

export type MovementPattern = 'push' | 'pull' | 'hinge' | 'squat' | 'core' | 'isometric' | 'other';

export type SetKind = 'warmup' | 'normal' | 'failure' | 'drop';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'pullup_bar'
  | 'parallel_bars'
  | 'rings'
  | 'kettlebell'
  | 'band'
  | 'other';

export type E1rmFormula = 'epley' | 'brzycki';
export type Units = 'kg' | 'lb';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type TrainingGoal = 'strength' | 'hypertrophy' | 'endurance' | 'skill' | 'mixed';
export type LlmProvider = 'chatgpt' | 'claude' | 'gemini';
export type RecordType =
  | 'max_weight'
  | 'max_reps'
  | 'max_set_volume'
  | 'max_e1rm'
  | 'max_duration';
export type SessionStatus = 'in_progress' | 'completed' | 'incomplete';

export interface Exercise {
  id: string;
  name: string;
  nameNormalized: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  movementPattern: MovementPattern;
  trackingType: TrackingType;
  isCustom: boolean;
  isFavorite: boolean;
  notes?: string;
  imageBlobId?: string;
  videoUrl?: string;
  progressionParentId?: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProgressionRule {
  type: 'double_progression' | 'linear' | 'rir_based' | 'none';
  weightIncrementKg: number;
  requiredSetsAtTopReps?: number;
  maxRirAllowed?: number;
}

export interface RoutineItem {
  exerciseId: string;
  order: number;
  sets: number;
  repsMin: number;
  repsMax: number;
  targetWeightKg?: number;
  targetRir?: number;
  restSeconds: number;
  targetDurationSeconds?: number;
  supersetGroup?: string;
  progressionRule?: ProgressionRule;
  notes?: string;
}

export interface Routine {
  id: string;
  name: string;
  description?: string;
  weekdays: number[];
  items: RoutineItem[];
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlannedTargets {
  sets: number;
  repsMin?: number;
  repsMax?: number;
  targetWeightKg?: number;
  targetRir?: number;
  restSeconds: number;
  targetDurationSeconds?: number;
  supersetGroup?: string;
  progressionRule?: ProgressionRule;
  notes?: string;
}

export interface Session {
  id: string;
  routineId?: string;
  routineNameSnapshot?: string;
  status: SessionStatus;
  startedAt: string;
  endedAt?: string;
  durationSeconds?: number;
  mesocycleId?: string;
  weekIndex?: number;
  notes?: string;
  avgHeartRate?: number;
  maxHeartRate?: number;
  localDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseSnapshot {
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  trackingType: TrackingType;
  equipment: Equipment[];
}

export interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseSnapshot: ExerciseSnapshot;
  planned: PlannedTargets;
  order: number;
  notes?: string;
}

export interface SetEntry {
  id: string;
  sessionExerciseId: string;
  sessionId: string;
  exerciseId: string;
  trackingType: TrackingType;
  order: number;
  kind: SetKind;
  weightKg?: number;
  addedWeightKg?: number;
  assistanceKg?: number;
  reps?: number;
  durationSeconds?: number;
  rir?: number;
  variant?: string;
  quality?: 1 | 2 | 3 | 4 | 5;
  completed: boolean;
  completedAt?: string;
  restSecondsUsed?: number;
  notes?: string;
  localDate: string;
  e1rmKg?: number;
  volumeKg?: number;
  prTypes?: RecordType[];
}

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  type: RecordType;
  value: number;
  setId: string;
  sessionId: string;
  achievedAt: string;
}

export interface MesocycleWeek {
  index: number;
  type: 'accumulation' | 'intensification' | 'deload';
  loadFactor: number;
  repsMin?: number;
  repsMax?: number;
  targetRir?: number;
  volumeFactor: number;
  summaryText?: string;
}

export interface Mesocycle {
  id: string;
  name: string;
  startDate: string;
  weeks: MesocycleWeek[];
  volumeTargets: Partial<Record<MuscleGroup, { min: number; max: number }>>;
  active: boolean;
  createdAt: string;
}

export interface BodyMetric {
  id: string;
  date: string;
  weightKg?: number;
  measurements?: Record<string, number>;
  vo2max?: number;
  vo2maxSource?: 'manual' | 'apple_health';
  restingHeartRate?: number;
}

export interface Settings {
  id: 'singleton';
  units: Units;
  theme: ThemeMode;
  e1rmFormula: E1rmFormula;
  defaultRestSeconds: number;
  restSound: boolean;
  effectiveSetMaxRir: number;
  secondaryMuscleWeight: number;
  goal: TrainingGoal;
  heightCm?: number;
  birthDate?: string;
  maxHeartRate?: number;
  lastBackupAt?: string;
  schemaVersion: number;
  weekStartsOn: 0 | 1;
  backupReminderDays: number;
  streakThresholdPct: number;
  useRirForE1rm: boolean;
  llmProvider?: LlmProvider;
  seedVersion?: number;
}

export interface ProgressionOverride {
  id: string;
  exerciseId: string;
  routineId?: string;
  weightKg: number;
  repsMin?: number;
  createdAt: string;
  appliedSessionId?: string;
}

export interface SessionState {
  id: 'active';
  sessionId: string;
  restEndsAt?: number;
  restSeconds?: number;
  restSetId?: string;
  currentSessionExerciseId?: string;
  wakeLockWanted: boolean;
  updatedAt: string;
}

export interface BlobAsset {
  id: string;
  blob: Blob;
  mime: string;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface ExerciseTemplateFile {
  app: 'forge';
  kind: 'routine-template';
  schemaVersion: number;
  exportedAt: string;
  routine: Omit<Routine, 'id' | 'createdAt' | 'updatedAt' | 'archivedAt'>;
  exercises: Exercise[];
}
