import { normalizeText } from '@/domain/normalize';
import type {
  Equipment,
  Exercise,
  MovementPattern,
  MuscleGroup,
  TrackingType,
} from '@/domain/types';

interface SeedExercise {
  slug: string;
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  movementPattern: MovementPattern;
  trackingType: TrackingType;
  favorite?: boolean;
  notes?: string;
}

const ex = (
  slug: string,
  name: string,
  primaryMuscles: MuscleGroup[],
  secondaryMuscles: MuscleGroup[],
  equipment: Equipment[],
  movementPattern: MovementPattern,
  trackingType: TrackingType,
  favorite = false,
  notes?: string,
): SeedExercise => ({
  slug,
  name,
  primaryMuscles,
  secondaryMuscles,
  equipment,
  movementPattern,
  trackingType,
  favorite,
  notes,
});

export const SEED_EXERCISES: SeedExercise[] = [
  // Pecho
  ex('bench-press', 'Press banca', ['chest'], ['front_delts', 'triceps'], ['barbell'], 'push', 'weight_reps', true),
  ex('incline-bench-press', 'Press banca inclinado', ['chest'], ['front_delts', 'triceps'], ['barbell'], 'push', 'weight_reps'),
  ex('dumbbell-bench-press', 'Press banca con mancuernas', ['chest'], ['front_delts', 'triceps'], ['dumbbell'], 'push', 'weight_reps'),
  ex('incline-dumbbell-press', 'Press inclinado con mancuernas', ['chest'], ['front_delts', 'triceps'], ['dumbbell'], 'push', 'weight_reps'),
  ex('dumbbell-fly', 'Aperturas con mancuernas', ['chest'], ['front_delts'], ['dumbbell'], 'push', 'weight_reps'),
  ex('cable-crossover', 'Cruces en polea', ['chest'], ['front_delts'], ['cable'], 'push', 'weight_reps'),
  ex('machine-chest-press', 'Press pecho en máquina', ['chest'], ['front_delts', 'triceps'], ['machine'], 'push', 'weight_reps'),
  ex('push-up', 'Flexión de brazos', ['chest'], ['triceps', 'front_delts', 'abs'], ['bodyweight'], 'push', 'bodyweight_reps', true),
  ex('incline-push-up', 'Flexión inclinada', ['chest'], ['triceps', 'front_delts'], ['bodyweight'], 'push', 'bodyweight_reps'),
  ex('ring-push-up', 'Flexión en anillas', ['chest'], ['triceps', 'front_delts', 'abs'], ['rings', 'bodyweight'], 'push', 'bodyweight_reps'),
  ex('dips', 'Fondos en paralelas', ['chest'], ['triceps', 'front_delts'], ['parallel_bars', 'bodyweight'], 'push', 'bodyweight_reps', true),
  ex('pseudo-planche-push-up', 'Flexión pseudo planche', ['chest'], ['front_delts', 'triceps', 'abs'], ['bodyweight'], 'push', 'bodyweight_reps'),

  // Espalda
  ex('pull-up', 'Dominadas', ['lats'], ['upper_back', 'biceps', 'forearms'], ['pullup_bar', 'bodyweight'], 'pull', 'bodyweight_reps', true),
  ex('chin-up', 'Dominadas supinas', ['lats', 'biceps'], ['upper_back', 'forearms'], ['pullup_bar', 'bodyweight'], 'pull', 'bodyweight_reps'),
  ex('weighted-pull-up', 'Dominadas con lastre', ['lats'], ['upper_back', 'biceps', 'forearms'], ['pullup_bar', 'bodyweight'], 'pull', 'weighted_bodyweight'),
  ex('assisted-pull-up', 'Dominadas asistidas', ['lats'], ['upper_back', 'biceps'], ['machine', 'bodyweight'], 'pull', 'assisted'),
  ex('lat-pulldown', 'Jalón al pecho', ['lats'], ['upper_back', 'biceps'], ['cable'], 'pull', 'weight_reps', true),
  ex('barbell-row', 'Remo con barra', ['upper_back', 'lats'], ['biceps', 'lower_back'], ['barbell'], 'pull', 'weight_reps'),
  ex('dumbbell-row', 'Remo con mancuerna', ['lats', 'upper_back'], ['biceps'], ['dumbbell'], 'pull', 'weight_reps'),
  ex('seated-cable-row', 'Remo sentado en polea', ['upper_back', 'lats'], ['biceps'], ['cable'], 'pull', 'weight_reps'),
  ex('t-bar-row', 'Remo en T', ['upper_back', 'lats'], ['biceps', 'lower_back'], ['barbell', 'machine'], 'pull', 'weight_reps'),
  ex('inverted-row', 'Remo invertido', ['upper_back', 'lats'], ['biceps'], ['bodyweight'], 'pull', 'bodyweight_reps'),
  ex('ring-row', 'Remo en anillas', ['upper_back', 'lats'], ['biceps', 'abs'], ['rings', 'bodyweight'], 'pull', 'bodyweight_reps'),
  ex('face-pull', 'Face pull', ['rear_delts', 'upper_back'], ['biceps'], ['cable'], 'pull', 'weight_reps'),
  ex('straight-arm-pulldown', 'Jalón recto en polea', ['lats'], ['triceps'], ['cable'], 'pull', 'weight_reps'),
  ex('deadlift', 'Peso muerto', ['hamstrings', 'glutes'], ['lower_back', 'upper_back', 'forearms'], ['barbell'], 'hinge', 'weight_reps', true),
  ex('romanian-deadlift', 'Peso muerto rumano', ['hamstrings', 'glutes'], ['lower_back'], ['barbell'], 'hinge', 'weight_reps'),
  ex('back-extension', 'Extensión lumbar', ['lower_back'], ['glutes', 'hamstrings'], ['bodyweight'], 'hinge', 'bodyweight_reps'),
  ex('shrug', 'Encogimientos de hombros', ['upper_back'], ['forearms'], ['dumbbell'], 'pull', 'weight_reps'),

  // Hombros
  ex('overhead-press', 'Press militar', ['front_delts'], ['triceps', 'upper_back'], ['barbell'], 'push', 'weight_reps', true),
  ex('dumbbell-shoulder-press', 'Press de hombros con mancuernas', ['front_delts'], ['triceps', 'side_delts'], ['dumbbell'], 'push', 'weight_reps'),
  ex('arnold-press', 'Press Arnold', ['front_delts', 'side_delts'], ['triceps'], ['dumbbell'], 'push', 'weight_reps'),
  ex('lateral-raise', 'Elevaciones laterales', ['side_delts'], ['front_delts'], ['dumbbell'], 'other', 'weight_reps', true),
  ex('cable-lateral-raise', 'Elevación lateral en polea', ['side_delts'], [], ['cable'], 'other', 'weight_reps'),
  ex('rear-delt-fly', 'Aperturas posteriores', ['rear_delts'], ['upper_back'], ['dumbbell'], 'pull', 'weight_reps'),
  ex('pike-push-up', 'Flexión en pica', ['front_delts'], ['triceps', 'upper_back'], ['bodyweight'], 'push', 'bodyweight_reps'),
  ex('handstand-push-up', 'Flexión de parada de manos', ['front_delts'], ['triceps', 'abs'], ['bodyweight'], 'push', 'bodyweight_reps'),
  ex('handstand-hold', 'Parada de manos', ['front_delts'], ['triceps', 'abs', 'upper_back'], ['bodyweight'], 'isometric', 'timed', true),

  // Bíceps
  ex('barbell-curl', 'Curl con barra', ['biceps'], ['forearms'], ['barbell'], 'pull', 'weight_reps'),
  ex('dumbbell-curl', 'Curl con mancuernas', ['biceps'], ['forearms'], ['dumbbell'], 'pull', 'weight_reps', true),
  ex('hammer-curl', 'Curl martillo', ['biceps', 'forearms'], [], ['dumbbell'], 'pull', 'weight_reps'),
  ex('incline-dumbbell-curl', 'Curl inclinado', ['biceps'], ['forearms'], ['dumbbell'], 'pull', 'weight_reps'),
  ex('preacher-curl', 'Curl predicador', ['biceps'], ['forearms'], ['machine'], 'pull', 'weight_reps'),
  ex('cable-curl', 'Curl en polea', ['biceps'], ['forearms'], ['cable'], 'pull', 'weight_reps'),

  // Tríceps
  ex('close-grip-bench', 'Press banca cerrado', ['triceps'], ['chest', 'front_delts'], ['barbell'], 'push', 'weight_reps'),
  ex('triceps-pushdown', 'Extensión de tríceps en polea', ['triceps'], [], ['cable'], 'push', 'weight_reps', true),
  ex('overhead-cable-extension', 'Extensión sobre la cabeza', ['triceps'], [], ['cable'], 'push', 'weight_reps'),
  ex('skull-crusher', 'Extensión acostado', ['triceps'], [], ['barbell'], 'push', 'weight_reps'),
  ex('diamond-push-up', 'Flexión diamante', ['triceps'], ['chest', 'front_delts'], ['bodyweight'], 'push', 'bodyweight_reps'),
  ex('bench-dip', 'Fondos en banco', ['triceps'], ['chest', 'front_delts'], ['bodyweight'], 'push', 'bodyweight_reps'),

  // Antebrazos
  ex('wrist-curl', 'Curl de muñeca', ['forearms'], [], ['dumbbell'], 'pull', 'weight_reps'),
  ex('reverse-curl', 'Curl inverso', ['forearms'], ['biceps'], ['barbell'], 'pull', 'weight_reps'),
  ex('farmer-carry', 'Paseo del granjero', ['forearms'], ['upper_back', 'abs'], ['dumbbell'], 'other', 'timed', false, 'Registra el peso utilizado en las notas.'),

  // Cuádriceps
  ex('back-squat', 'Sentadilla trasera', ['quads', 'glutes'], ['hamstrings', 'lower_back', 'abs'], ['barbell'], 'squat', 'weight_reps', true),
  ex('front-squat', 'Sentadilla frontal', ['quads'], ['glutes', 'abs', 'upper_back'], ['barbell'], 'squat', 'weight_reps'),
  ex('goblet-squat', 'Sentadilla goblet', ['quads', 'glutes'], ['abs'], ['kettlebell', 'dumbbell'], 'squat', 'weight_reps'),
  ex('leg-press', 'Prensa de piernas', ['quads', 'glutes'], ['hamstrings'], ['machine'], 'squat', 'weight_reps'),
  ex('bulgarian-split-squat', 'Sentadilla búlgara', ['quads', 'glutes'], ['hamstrings'], ['dumbbell'], 'squat', 'weight_reps'),
  ex('walking-lunge', 'Zancadas caminando', ['quads', 'glutes'], ['hamstrings'], ['dumbbell'], 'squat', 'weight_reps'),
  ex('leg-extension', 'Extensión de cuádriceps', ['quads'], [], ['machine'], 'squat', 'weight_reps'),
  ex('pistol-squat', 'Sentadilla pistol', ['quads'], ['glutes', 'hamstrings', 'abs'], ['bodyweight'], 'squat', 'bodyweight_reps'),
  ex('step-up', 'Subida al cajón', ['quads', 'glutes'], ['hamstrings'], ['dumbbell'], 'squat', 'weight_reps'),

  // Isquiotibiales y glúteos
  ex('leg-curl', 'Curl femoral', ['hamstrings'], ['calves'], ['machine'], 'hinge', 'weight_reps', true),
  ex('nordic-curl', 'Curl nórdico', ['hamstrings'], ['glutes'], ['bodyweight'], 'hinge', 'bodyweight_reps'),
  ex('hip-thrust', 'Hip thrust', ['glutes'], ['hamstrings', 'quads'], ['barbell'], 'hinge', 'weight_reps', true),
  ex('glute-bridge', 'Puente de glúteos', ['glutes'], ['hamstrings'], ['bodyweight'], 'hinge', 'bodyweight_reps'),
  ex('cable-kickback', 'Patada de glúteo en polea', ['glutes'], ['hamstrings'], ['cable'], 'hinge', 'weight_reps'),
  ex('good-morning', 'Buenos días', ['hamstrings', 'lower_back'], ['glutes'], ['barbell'], 'hinge', 'weight_reps'),

  // Pantorrillas
  ex('standing-calf-raise', 'Elevación de pantorrillas de pie', ['calves'], [], ['machine'], 'other', 'weight_reps', true),
  ex('seated-calf-raise', 'Elevación de pantorrillas sentado', ['calves'], [], ['machine'], 'other', 'weight_reps'),

  // Core
  ex('plank', 'Plancha', ['abs'], ['front_delts', 'glutes'], ['bodyweight'], 'isometric', 'timed', true),
  ex('side-plank', 'Plancha lateral', ['abs'], ['glutes'], ['bodyweight'], 'isometric', 'timed'),
  ex('hanging-leg-raise', 'Elevación de piernas colgado', ['abs'], ['forearms', 'lats'], ['pullup_bar', 'bodyweight'], 'core', 'bodyweight_reps'),
  ex('hanging-knee-raise', 'Elevación de rodillas colgado', ['abs'], ['forearms'], ['pullup_bar', 'bodyweight'], 'core', 'bodyweight_reps'),
  ex('ab-wheel-rollout', 'Rueda abdominal', ['abs'], ['lats', 'front_delts'], ['other'], 'core', 'bodyweight_reps'),
  ex('cable-crunch', 'Crunch en polea', ['abs'], [], ['cable'], 'core', 'weight_reps'),
  ex('dead-bug', 'Dead bug', ['abs'], ['quads'], ['bodyweight'], 'core', 'bodyweight_reps'),
  ex('hollow-body-hold', 'Hollow body hold', ['abs'], ['quads', 'front_delts'], ['bodyweight'], 'isometric', 'timed'),
  ex('l-sit', 'L-sit', ['abs'], ['quads', 'triceps', 'forearms'], ['parallel_bars', 'bodyweight'], 'isometric', 'timed', true),
  ex('russian-twist', 'Russian twist', ['abs'], ['lower_back'], ['bodyweight'], 'core', 'bodyweight_reps'),

  // Calistenia y habilidades
  ex('front-lever-hold', 'Front lever', ['lats'], ['abs', 'upper_back', 'biceps'], ['pullup_bar', 'bodyweight'], 'isometric', 'timed', true),
  ex('back-lever-hold', 'Back lever', ['lats'], ['chest', 'biceps', 'abs'], ['pullup_bar', 'bodyweight'], 'isometric', 'timed'),
  ex('tuck-front-lever', 'Front lever agrupado', ['lats'], ['abs', 'upper_back'], ['pullup_bar', 'bodyweight'], 'isometric', 'timed'),
  ex('muscle-up', 'Muscle-up', ['lats', 'chest'], ['biceps', 'triceps', 'abs'], ['pullup_bar', 'bodyweight'], 'pull', 'bodyweight_reps', true),
  ex('ring-muscle-up', 'Muscle-up en anillas', ['lats', 'chest'], ['biceps', 'triceps', 'abs'], ['rings', 'bodyweight'], 'pull', 'bodyweight_reps'),
  ex('ring-dip', 'Fondos en anillas', ['chest'], ['triceps', 'front_delts', 'abs'], ['rings', 'bodyweight'], 'push', 'bodyweight_reps'),
  ex('planche-hold', 'Planche', ['chest'], ['front_delts', 'triceps', 'abs'], ['bodyweight'], 'isometric', 'timed'),
];

export function buildSeedExercises(now = new Date().toISOString()): Exercise[] {
  return SEED_EXERCISES.map((seed) => ({
    id: `seed-${seed.slug}`,
    name: seed.name,
    nameNormalized: normalizeText(seed.name),
    primaryMuscles: seed.primaryMuscles,
    secondaryMuscles: seed.secondaryMuscles,
    equipment: seed.equipment,
    movementPattern: seed.movementPattern,
    trackingType: seed.trackingType,
    isCustom: false,
    isFavorite: seed.favorite ?? false,
    notes: seed.notes,
    createdAt: now,
    updatedAt: now,
  }));
}
