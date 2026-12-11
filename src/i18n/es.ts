import type {
  Equipment,
  MovementPattern,
  MuscleGroup,
  RecordType,
  SessionStatus,
  SetKind,
  TrackingType,
  TrainingGoal,
} from '@/domain/types';

export const muscleLabels: Record<MuscleGroup, string> = {
  chest: 'Pecho',
  lats: 'Dorsales',
  upper_back: 'Trapecio y romboides',
  lower_back: 'Lumbar',
  front_delts: 'Hombro anterior',
  side_delts: 'Hombro lateral',
  rear_delts: 'Hombro posterior',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazos',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteos',
  calves: 'Pantorrillas',
  abs: 'Abdomen y core',
};

export const trackingTypeLabels: Record<TrackingType, string> = {
  weight_reps: 'Peso y repeticiones',
  bodyweight_reps: 'Peso corporal y repeticiones',
  weighted_bodyweight: 'Lastre y repeticiones',
  assisted: 'Asistencia y repeticiones',
  timed: 'Tiempo',
  reps_time: 'Repeticiones y tiempo',
};

export const trackingTypeShort: Record<TrackingType, string> = {
  weight_reps: 'Peso × reps',
  bodyweight_reps: 'Reps',
  weighted_bodyweight: 'Lastre × reps',
  assisted: 'Asist. × reps',
  timed: 'Tiempo',
  reps_time: 'Reps + tiempo',
};

export const movementPatternLabels: Record<MovementPattern, string> = {
  push: 'Empuje',
  pull: 'Tirón',
  hinge: 'Bisagra',
  squat: 'Sentadilla',
  core: 'Core',
  isometric: 'Isométrico',
  other: 'Otro',
};

export const equipmentLabels: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Mancuernas',
  machine: 'Máquina',
  cable: 'Polea',
  bodyweight: 'Peso corporal',
  pullup_bar: 'Barra de dominadas',
  parallel_bars: 'Paralelas',
  rings: 'Anillas',
  kettlebell: 'Kettlebell',
  band: 'Banda elástica',
  other: 'Otro',
};

export const setKindLabels: Record<SetKind, string> = {
  warmup: 'Calentamiento',
  normal: 'Normal',
  failure: 'Al fallo',
  drop: 'Descendente',
};

export const goalLabels: Record<TrainingGoal, string> = {
  strength: 'Fuerza',
  hypertrophy: 'Hipertrofia',
  endurance: 'Resistencia',
  skill: 'Habilidad / calistenia',
  mixed: 'Mixto',
};

export const sessionStatusLabels: Record<SessionStatus, string> = {
  in_progress: 'En curso',
  completed: 'Completada',
  incomplete: 'Incompleta',
};

export const recordLabels: Record<RecordType, string> = {
  max_weight: 'Mayor peso',
  max_reps: 'Más repeticiones',
  max_set_volume: 'Mayor volumen de serie',
  max_e1rm: 'Mayor 1RM estimado',
  max_duration: 'Mayor duración',
};

export const weekdayLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const weekdayLabelsLong = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export const weekTypeLabels: Record<'accumulation' | 'intensification' | 'deload', string> = {
  accumulation: 'Acumulación',
  intensification: 'Intensificación',
  deload: 'Descarga',
};

export interface GlossaryEntry {
  term: string;
  name: string;
  explanation: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    term: '1RM',
    name: 'Fuerza máxima estimada',
    explanation:
      'Lo calculamos a partir de tus sesiones. Es el peso máximo que podrías levantar una sola vez.',
  },
  {
    term: 'RIR',
    name: 'Repeticiones en reserva',
    explanation:
      'Indicador que estima tu esfuerzo real durante un ejercicio. RIR 2 significa que podrías haber hecho 2 repeticiones más.',
  },
  {
    term: '%FC',
    name: 'Intensidad cardiovascular',
    explanation: 'Qué tan cerca de tu límite cardiovascular estuviste.',
  },
  {
    term: 'VO₂ máx',
    name: 'Capacidad aeróbica máxima',
    explanation:
      'Cuánto oxígeno usa tu cuerpo en un esfuerzo máximo. Es uno de los mejores indicadores de tu salud cardiovascular.',
  },
  {
    term: 'Vol.',
    name: 'Volumen semanal',
    explanation:
      'Las series que haces por grupo muscular en la semana, comparadas con el rango de tu plan.',
  },
];

export const progressHeader = 'Tu progreso en números, no en sensaciones.';
export const progressSubtitle =
  'Fuerza, constancia y mediciones, con las semanas de descarga marcadas. Así ves que una meseta planificada no es un estancamiento.';
