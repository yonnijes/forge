const COMMON_RULES = [
  '- Responde en español de Chile, directo y en secciones breves con viñetas.',
  '- Usa kilogramos (kg), centímetros (cm) y las fechas tal como aparecen en los datos.',
  '- Basa el análisis solo en los datos entregados; si falta información, dilo y no inventes cifras.',
  '- No entregues diagnósticos médicos; si hay señales de dolor o lesión, sugiere consultar a un profesional.',
].join('\n');

const DATA_HEADER = 'Datos registrados en Forge (app local de entrenamiento):';

export function buildSessionPrompt(digest: string): string {
  return [
    'Eres un entrenador de fuerza y acondicionamiento físico. Te comparto el registro de una sesión de entrenamiento.',
    '',
    'Analiza la sesión y responde con estas secciones:',
    '1. Diagnóstico general: cómo estuvo la sesión (volumen, intensidad, RIR, duración).',
    '2. ¿Quedó forzada?: señales de esfuerzo excesivo, demasiadas series al fallo o con RIR muy bajo generalizado, caída de rendimiento o volumen desproporcionado.',
    '3. Errores o inconsistencias: datos raros o faltantes, saltos de peso o repeticiones, series incompletas, descansos o progresión incoherentes.',
    '4. Redundancia: ejercicios o series que repiten patrón o músculo sin aportar, y qué quitar o reorganizar.',
    '5. Ajustes concretos para la próxima sesión.',
    '',
    'Reglas:',
    COMMON_RULES,
    '',
    DATA_HEADER,
    digest,
  ].join('\n');
}

export function buildRoutinePrompt(digest: string): string {
  return [
    'Eres un entrenador de fuerza y acondicionamiento físico. Te comparto una rutina de entrenamiento guardada.',
    '',
    'Revisa la rutina y responde con estas secciones:',
    '1. Veredicto general: si la rutina es coherente con el objetivo del usuario y cuán exigente es.',
    '2. ¿Está forzada?: volumen, frecuencia, cargas o series por músculo excesivas o poco realistas frente al objetivo y los rangos semanales.',
    '3. Errores: rangos de repeticiones, reglas de progresión, RIR, descansos, superseries o ejercicios mal configurados o incoherentes.',
    '4. Redundancia: ejercicios o patrones de movimiento repetidos que no aportan, y desequilibrios entre grupos musculares.',
    '5. Cambios concretos: qué ajustar, agregar, quitar o reordenar, con números si aplica.',
    '',
    'Reglas:',
    COMMON_RULES,
    '',
    DATA_HEADER,
    digest,
  ].join('\n');
}

export function buildProgressPrompt(digest: string): string {
  return [
    'Eres un entrenador de fuerza y acondicionamiento físico. Te comparto el resumen de mi progreso de entrenamiento entre varias semanas.',
    '',
    'Evalúa el progreso y responde con estas secciones:',
    '1. Resumen del progreso: tendencia de volumen, frecuencia, adherencia y récords.',
    '2. Lo que está funcionando: hábitos, ejercicios o semanas con buena respuesta.',
    '3. Estancamientos o riesgos: semanas flojas, mesetas, desequilibrios entre grupos musculares frente a los objetivos, efecto de las semanas de descarga o señales de sobrecarga.',
    '4. Evolución corporal y salud: interpreta peso, medidas, VO₂ máx. y FC en reposo si hay datos.',
    '5. Recomendaciones concretas para las próximas semanas.',
    '',
    'Reglas:',
    COMMON_RULES,
    '',
    DATA_HEADER,
    digest,
  ].join('\n');
}
