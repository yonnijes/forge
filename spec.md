# PWA de Entrenamiento — Requerimientos Técnicos y Funcionales **Versión:** 1.0 **Plataforma objetivo:** iPhone (Safari 16.4+), instalada en la pantalla de inicio **Modelo de 
datos:** 100 % local en el dispositivo, sin backend ni base de datos remota --- ## Índice 1. [Visión y principios](#1-visión-y-principios) 2. [Alcance](#2-alcance) 3. [Stack 
tecnológico](#3-stack-tecnológico) 4. [Arquitectura](#4-arquitectura) 5. [Requisitos funcionales](#5-requisitos-funcionales) 6. [Modelo de datos](#6-modelo-de-datos) 7. [Reglas de 
negocio y fórmulas](#7-reglas-de-negocio-y-fórmulas) 8. [Navegación y pantallas](#8-navegación-y-pantallas) 9. [Glosario en la app](#9-glosario-en-la-app) 10. [Requisitos PWA e 
iOS](#10-requisitos-pwa-e-ios) 11. [Requisitos no funcionales](#11-requisitos-no-funcionales) 12. [Exportar, importar y respaldo](#12-exportar-importar-y-respaldo) 13. 
[Pruebas](#13-pruebas) 14. [Estructura del proyecto](#14-estructura-del-proyecto) 15. [Despliegue y CI/CD](#15-despliegue-y-cicd) 16. [Roadmap por fases](#16-roadmap-por-fases) 17. 
[Riesgos y limitaciones](#17-riesgos-y-limitaciones) 18. [Criterios de aceptación del MVP](#18-criterios-de-aceptación-del-mvp) 19. [Fuera de alcance](#19-fuera-de-alcance) --- ## 
1. Visión y principios La app es un **diario de entrenamiento inteligente**. El usuario gestiona solo su entrenamiento: registra ejercicios, crea rutinas, lleva el control de cada 
sesión y analiza su evolución. No requiere entrenador ni conexión a internet para sus funciones principales. La app debe responder tres preguntas en cualquier momento: 1. ¿Qué 
entrené? 2. ¿Cómo rendí? 3. ¿Estoy progresando? ### Principios de diseño | Principio | Implicación | | --- | --- | | **Local-first** | Todo dato vive en el iPhone. Cero dependencia 
de servidores para funcionar. | | **Offline total** | Después de la primera carga, la app abre y funciona sin red. | | **Números, no sensaciones** | El progreso se muestra con 
métricas objetivas y explicadas en lenguaje simple. | | **Registro rápido** | Registrar una serie no debe tomar más de 3 toques en el flujo habitual. | | **El historial es 
inmutable** | Editar una rutina no altera sesiones pasadas. | | **Sugerir, no imponer** | La app recomienda (por ejemplo, subir carga); el usuario acepta o rechaza. | | **Respaldo 
explícito** | Como no hay nube, exportar/importar es una función de primer nivel. | --- ## 2. Alcance ### 2.1 Incluido en el MVP 1. Biblioteca de ejercicios (precargada + 
personalizados). 2. Creación y edición de rutinas. 3. Registro de sesiones y series. 4. Historial por ejercicio. 5. Estadísticas básicas y detección de récords. 6. Exportación e 
importación de datos (JSON). 7. Instalación como PWA y funcionamiento offline. ### 2.2 Posterior al MVP - Mesociclos con semanas tipificadas y semana de descarga. - Progresión 
configurable con sugerencias. - Equilibrio muscular y volumen vs. rango del plan. - Herramientas específicas de calistenia (progresiones, isometría, calidad). - Medidas corporales. 
- Ingreso de %FC y VO₂ máx (manual) e importación de Apple Health. - Plantillas compartibles por archivo. --- ## 3. Stack tecnológico ### 3.1 Aplicación | Capa | Tecnología | Motivo 
| | --- | --- | --- | | Lenguaje | TypeScript (modo `strict`) | Seguridad de tipos en cálculos y modelo de datos | | UI | React 18+ | Ecosistema y componentes reutilizables | | 
Build | Vite | Arranque rápido y soporte de PWA | | PWA | `vite-plugin-pwa` (Workbox) | Service worker y manifest | | Estilos | Tailwind CSS | Desarrollo rápido, tema claro/oscuro | 
| Estado de UI | Zustand | Estado de la sesión en curso, ligero | | Enrutado | React Router | Navegación entre secciones | | Persistencia | Dexie (IndexedDB) | Datos estructurados, 
índices y transacciones | | Validación | Zod | Validar backups importados y formularios | | Fechas | date-fns | Semanas, rangos y frecuencia | | Gráficos | Recharts (alternativa: 
uPlot) | Progreso, volumen, 1RM | | Formularios | React Hook Form + Zod resolver | Validación y rendimiento | | Iconos | lucide-react | Ligero y consistente | ### 3.2 Calidad y 
herramientas | Área | Herramienta | | --- | --- | | Pruebas unitarias | Vitest | | Pruebas de componentes | Testing Library | | Pruebas E2E | Playwright (WebKit para emular Safari) 
| | Lint / formato | ESLint + Prettier | | Git hooks | Husky + lint-staged | | Auditoría PWA | Lighthouse | ### 3.3 Hosting - Solo archivos estáticos con HTTPS: **Cloudflare 
Pages**, Vercel o Netlify. - Sin servidor de aplicación, sin base de datos, sin autenticación. - HTTPS es obligatorio para service worker y para instalar la PWA. --- ## 4. 
Arquitectura ### 4.1 Vista general ``` ┌────────────────────────── iPhone (PWA instalada) ──────────────────────────┐ │ │ │ 
UI (React) ──► Hooks / Servicios ──► Dominio (funciones puras TS)  │ │ │ │ │ │ ▼ ▼ │ │ Zustand Repositorios ──► Dexie ──► IndexedDB │ │ (sesión activa)  │ 
│ │ │ Service Worker (Workbox): precache de assets, estrategia offline │ 
└────────────────────────────────────────────────────────────────────────────┘
          ▲ │ solo en la primera visita y en actualizaciones
   Hosting estático (HTTPS) ``` ### 4.2 Capas 1. **UI:** componentes React. Sin lógica de negocio. 2. **Servicios/hooks:** orquestan casos de uso (iniciar sesión, finalizar sesión, 
importar backup). 3. **Dominio:** funciones puras y testeables (1RM, volumen, récords, progresión, fases de mesociclo). No dependen de React ni de Dexie. 4. **Repositorios:** acceso 
a Dexie. Única capa que conoce la base de datos. 5. **Persistencia:** IndexedDB vía Dexie. ### 4.3 Decisiones de arquitectura | Decisión | Detalle | | --- | --- | | Sesión activa 
resistente a cierres | El estado de la sesión en curso se persiste en IndexedDB en cada serie completada, para sobrevivir si iOS cierra la app. | | Snapshots en sesiones | Cada 
sesión guarda copia de los datos del ejercicio y de la rutina al momento de entrenar, para que editar o borrar la biblioteca no altere el historial. | | Sin sincronización | No hay 
cuentas ni sync. El respaldo es manual por archivo. | | Funciones puras | Todos los cálculos viven en `domain/` y se prueban con Vitest. | | Migraciones | Dexie versiona el esquema. 
Toda modificación incrementa la versión con función `upgrade`. | --- ## 5. Requisitos funcionales Prioridad: **M** = MVP, **P** = posterior. ### 5.1 Dashboard (Inicio) | ID | 
Requisito | Prior. | | --- | --- | --- | | RF-INI-01 | Mostrar resumen de entrenamientos de la semana actual (completados vs. planificados). | M | | RF-INI-02 | Mostrar el último 
entrenamiento realizado (rutina, fecha, duración, volumen). | M | | RF-INI-03 | Listar rutinas disponibles con acceso directo para iniciarlas. | M | | RF-INI-04 | Mostrar tiempo 
total entrenado en la semana. | M | | RF-INI-05 | Mostrar volumen semanal (series totales y por grupo muscular). | M | | RF-INI-06 | Mostrar récords personales recientes (últimos 30 
días). | M | | RF-INI-07 | Botón principal "Iniciar entrenamiento" siempre visible. | M | | RF-INI-08 | Si existe una sesión en curso sin finalizar, mostrar banner "Continuar 
entrenamiento". | M | | RF-INI-09 | Mostrar la fase de la semana actual en lenguaje simple (por ejemplo, "Esta semana suben las cargas y bajan las repeticiones"). | P | ### 5.2 
Biblioteca de ejercicios | ID | Requisito | Prior. | | --- | --- | --- | | RF-EJE-01 | Incluir una biblioteca precargada de ejercicios comunes (gimnasio y calistenia). | M | | 
RF-EJE-02 | Buscar ejercicios por nombre (insensible a mayúsculas y tildes). | M | | RF-EJE-03 | Filtrar por grupo muscular. | M | | RF-EJE-04 | Filtrar por equipamiento. | M | | 
RF-EJE-05 | Filtrar por tipo de movimiento (empuje, tirón, bisagra, sentadilla, core, isométrico, otros). | M | | RF-EJE-06 | Ver detalle: músculos principales y secundarios, 
equipamiento, tipo de registro, notas. | M | | RF-EJE-07 | Crear ejercicios personalizados con todos los campos. | M | | RF-EJE-08 | Editar y archivar ejercicios (no borrar si 
tienen historial; se archivan). | M | | RF-EJE-09 | Adjuntar imágenes de referencia (guardadas como Blob en IndexedDB, redimensionadas al importar). | P | | RF-EJE-10 | Adjuntar 
enlace de video de referencia (URL externa; solo visible con conexión). | P | | RF-EJE-11 | Marcar y filtrar favoritos. | M | | RF-EJE-12 | Definir el tipo de registro del ejercicio 
(ver 5.2.1). | M | | RF-EJE-13 | Ver historial y récords del ejercicio desde su detalle. | M | | RF-EJE-14 | Definir progresiones de calistenia (ejercicio padre/hijo ordenado por 
dificultad). | P | #### 5.2.1 Tipos de registro de ejercicio | Tipo | Campos de cada serie | Ejemplo | | --- | --- | --- | | `weight_reps` | Peso, repeticiones, RIR | Press banca | 
| `bodyweight_reps` | Repeticiones, RIR | Dominadas sin lastre | | `weighted_bodyweight` | Lastre, repeticiones, RIR | Dominadas con lastre | | `assisted` | Asistencia, 
repeticiones, RIR | Dominadas asistidas | | `timed` | Duración (s), RIR opcional | Plancha, handstand, front lever | | `reps_time` | Repeticiones y tiempo de isometría | Muscle-up 
con isometría arriba | #### 5.2.2 Grupos musculares Pecho, espalda (dorsales, trapecio/romboides, lumbar), hombros (anterior, lateral, posterior), bíceps, tríceps, antebrazos, 
cuádriceps, isquiotibiales, glúteos, pantorrillas, abdomen/core. #### 5.2.3 Equipamiento Barra, mancuernas, máquina, polea, peso corporal, barra de dominadas, paralelas, anillas, 
kettlebell, banda elástica, otro. ### 5.3 Constructor de rutinas | ID | Requisito | Prior. | | --- | --- | --- | | RF-RUT-01 | Crear rutina con nombre, descripción opcional y día(s) 
sugerido(s) de la semana. | M | | RF-RUT-02 | Agregar ejercicios desde la biblioteca. | M | | RF-RUT-03 | Eliminar ejercicios de la rutina. | M | | RF-RUT-04 | Reordenar ejercicios 
(arrastrar y soltar, con alternativa de botones subir/bajar). | M | | RF-RUT-05 | Definir por ejercicio: número de series. | M | | RF-RUT-06 | Definir por ejercicio: rango de 
repeticiones (mín–máx). | M | | RF-RUT-07 | Definir por ejercicio: peso objetivo (opcional). | M | | RF-RUT-08 | Definir por ejercicio: RIR objetivo. | M | | RF-RUT-09 | Definir por 
ejercicio: descanso entre series (segundos). | M | | RF-RUT-10 | Duplicar rutina. | M | | RF-RUT-11 | Editar rutina sin modificar sesiones ya registradas. | M | | RF-RUT-12 | 
Archivar y eliminar rutinas (las sesiones pasadas conservan su snapshot). | M | | RF-RUT-13 | Agrupar ejercicios en superseries (opcional). | P | | RF-RUT-14 | Asignar rutinas a 
días de la semana para planificar la semana (ej. Lunes Push/Pull, Martes Piernas, Miércoles Calistenia, Viernes Calistenia, Domingo Handstand). | M | | RF-RUT-15 | Exportar e 
importar una rutina individual como plantilla `.json`. | P | ### 5.4 Entrenamiento en curso Es el módulo más importante. Debe ser rápido, usable con una mano y tolerante a 
interrupciones. | ID | Requisito | Prior. | | --- | --- | --- | | RF-ENT-01 | Iniciar sesión desde una rutina o como sesión libre. | M | | RF-ENT-02 | Mostrar los ejercicios de la 
rutina con sus series planificadas. | M | | RF-ENT-03 | Registrar cada serie individualmente: peso, repeticiones, RIR. | M | | RF-ENT-04 | Precargar cada serie con los valores de la 
última sesión de ese ejercicio (o con el objetivo de la rutina si no hay historial). | M | | RF-ENT-05 | Marcar serie como completada con un toque. | M | | RF-ENT-06 | Mostrar, 
junto a cada ejercicio, el resultado de la última vez y el récord personal. | M | | RF-ENT-07 | Agregar o quitar series durante la sesión. | M | | RF-ENT-08 | Agregar ejercicios no 
contemplados en la rutina. | M | | RF-ENT-09 | Reemplazar un ejercicio durante la sesión. | M | | RF-ENT-10 | Temporizador de descanso que inicia al completar una serie, con 
duración tomada de la rutina o de las preferencias. | M | | RF-ENT-11 | El temporizador debe calcular el tiempo restante por marca de tiempo (`endsAt`), no por conteo de intervalos, 
para ser correcto aunque iOS suspenda la app. | M | | RF-ENT-12 | Aviso al terminar el descanso: sonido y señal visual (ver limitaciones en la sección 10). | M | | RF-ENT-13 | 
Ajustar el descanso (+15 s / −15 s / omitir). | M | | RF-ENT-14 | Notas por serie y por ejercicio (sensaciones, molestias). | M | | RF-ENT-15 | Mantener la pantalla encendida 
durante la sesión (Screen Wake Lock API, si está disponible). | M | | RF-ENT-16 | Persistir la sesión activa en cada cambio; al reabrir la app, ofrecer continuar. | M | | RF-ENT-17 
| Cronómetro de duración total de la sesión (basado en `startedAt`). | M | | RF-ENT-18 | Resaltar en vivo cuando una serie rompe un récord (peso, repeticiones, volumen o 1RM 
estimado). | M | | RF-ENT-19 | Finalizar sesión: resumen con duración, ejercicios, volumen, series completadas y récords logrados. | M | | RF-ENT-20 | Descartar sesión en curso con 
confirmación. | M | | RF-ENT-21 | Guardar sesión incompleta marcándola como `incomplete`. | M | | RF-ENT-22 | Campos específicos de calistenia: variante, asistencia, lastre, 
repeticiones exitosas, tiempo de isometría, calidad percibida (1–5). | P | | RF-ENT-23 | Mostrar sugerencia de progresión al iniciar un ejercicio (aceptar/rechazar). | P | | 
RF-ENT-24 | Tipos de serie: calentamiento, normal, al fallo, descendente. Las series de calentamiento no cuentan para volumen ni récords. | M | ### 5.5 Historial | ID | Requisito | 
Prior. | | --- | --- | --- | | RF-HIS-01 | Listar sesiones en orden cronológico inverso, agrupadas por mes. | M | | RF-HIS-02 | Vista de calendario con días entrenados marcados. | M 
| | RF-HIS-03 | Detalle de sesión: rutina, ejercicios, series, cargas, duración, notas. | M | | RF-HIS-04 | Filtrar por rutina, ejercicio o rango de fechas. | M | | RF-HIS-05 | 
Mostrar sesiones incompletas con distintivo. | M | | RF-HIS-06 | Historial por ejercicio, independiente de la rutina donde se realizó. | M | | RF-HIS-07 | Editar una sesión pasada 
(corregir un valor mal ingresado) recalculando récords. | M | | RF-HIS-08 | Eliminar una sesión con confirmación, recalculando récords. | M | ### 5.6 Progreso y estadísticas | ID | 
Requisito | Prior. | | --- | --- | --- | | RF-PRO-01 | Volumen total por semana (kg × reps de series efectivas). | M | | RF-PRO-02 | Series efectivas por grupo muscular y semana. | 
M | | RF-PRO-03 | Frecuencia de entrenamiento (sesiones por semana). | M | | RF-PRO-04 | Evolución de cargas por ejercicio. | M | | RF-PRO-05 | Evolución de repeticiones por 
ejercicio. | M | | RF-PRO-06 | Récords personales por ejercicio (mayor peso, más repeticiones, mayor volumen de serie, mayor 1RM estimado). | M | | RF-PRO-07 | Estimación de 1RM 
calculada a partir de las sesiones. | M | | RF-PRO-08 | Comparación de volumen semanal contra el rango objetivo del plan, con estado (bajo, en rango, sobre). | P | | RF-PRO-09 | 
Equilibrio muscular: distribución porcentual de series por grupo. | P | | RF-PRO-10 | Línea de tiempo de fases del mesociclo, con semanas de descarga marcadas como meseta 
planificada. | P | | RF-PRO-11 | Texto de fase actual en lenguaje simple. | P | | RF-PRO-12 | Sección de constancia: racha semanal, adherencia al plan. | P | | RF-PRO-13 | Sección 
de mediciones: peso corporal y perímetros. | P | | RF-PRO-14 | Selector de rango de tiempo: 4 semanas, 12 semanas, 6 meses, 1 año, todo. | M | | RF-PRO-15 | Mostrar tendencias como 
números y deltas (ej. "+2,5 kg vs. hace 4 semanas"). | M | | RF-PRO-16 | Marcar en los gráficos las semanas de descarga para que una caída planificada no se lea como estancamiento. 
| P | | RF-PRO-17 | Mostrar %FC y VO₂ máx cuando existan datos (ingresados o importados). | P | ### 5.7 Perfil y configuración | ID | Requisito | Prior. | | --- | --- | --- | | 
RF-PER-01 | Peso corporal (con historial de cambios). | M | | RF-PER-02 | Altura. | M | | RF-PER-03 | Fecha de nacimiento o edad (para estimar FC máxima). | P | | RF-PER-04 | 
Objetivo de entrenamiento (fuerza, hipertrofia, resistencia, habilidad/calistenia, mixto). | M | | RF-PER-05 | Unidades: kg o lb (conversión en visualización; el dato se guarda 
siempre en kg). | M | | RF-PER-06 | Preferencias de descanso por defecto y sonido del temporizador. | M | | RF-PER-07 | Tema: claro, oscuro o automático. | M | | RF-PER-08 | Fórmula 
de 1RM preferida (Epley o Brzycki). | M | | RF-PER-09 | Criterio de serie efectiva configurable (ver 7.3). | P | | RF-PER-10 | Exportar backup completo. | M | | RF-PER-11 | Importar 
backup, con modos "reemplazar" y "combinar". | M | | RF-PER-12 | Borrar todos los datos, con doble confirmación. | M | | RF-PER-13 | Mostrar estado del almacenamiento (uso estimado 
y si es persistente). | M | | RF-PER-14 | Recordatorio visible si han pasado más de N días desde el último backup. | M | | RF-PER-15 | Versión de la app y botón "Buscar 
actualización". | M | ### 5.8 Mesociclos y progresión (posterior al MVP) | ID | Requisito | Prior. | | --- | --- | --- | | RF-MES-01 | Crear un mesociclo con fecha de inicio y lista 
de semanas. | P | | RF-MES-02 | Cada semana tiene un tipo: acumulación, intensificación, descarga. | P | | RF-MES-03 | Cada tipo de semana define una descripción en lenguaje simple 
(ej. intensificación: "suben las cargas y bajan las repeticiones"). | P | | RF-MES-04 | Cada semana puede modificar parámetros: porcentaje de carga, rango de repeticiones, RIR 
objetivo y factor de volumen. | P | | RF-MES-05 | Definir rango objetivo de series por grupo muscular y semana. | P | | RF-MES-06 | Semana de descarga marcada visualmente en 
calendario, progreso y gráficos. | P | | RF-MES-07 | Reglas de progresión configurables por ejercicio (ver 7.5). | P | | RF-MES-08 | Las sugerencias de progresión nunca modifican 
datos sin aceptación del usuario. | P | ### 5.9 Medidas corporales y salud (posterior al MVP) | ID | Requisito | Prior. | | --- | --- | --- | | RF-MED-01 | Registrar peso corporal 
con fecha. | P | | RF-MED-02 | Registrar perímetros (pecho, cintura, cadera, brazo, muslo, etc.). | P | | RF-MED-03 | Registrar FC promedio y FC máxima por sesión de forma manual. | 
P | | RF-MED-04 | Calcular %FC (intensidad cardiovascular) como porcentaje de la FC máxima. | P | | RF-MED-05 | Registrar VO₂ máx manualmente con fecha y fuente. | P | | RF-MED-06 | 
Importar `export.xml` de Apple Health y procesarlo en el navegador (en un Web Worker) para extraer FC, VO₂ máx y peso corporal. | P | --- ## 6. Modelo de datos ### 6.1 Convenciones 
- Identificadores: `string` UUID v4 (`crypto.randomUUID()`). - Fechas: ISO 8601 en UTC (`string`) para timestamps; `YYYY-MM-DD` para fechas de calendario. - Peso: siempre en **kg** 
internamente. Conversión a lb solo en la UI. - Borrado lógico (`archivedAt`) para entidades con historial asociado. ### 6.2 Tipos principales ```ts type MuscleGroup =
  | 'chest' | 'lats' | 'upper_back' | 'lower_back' | 'front_delts' | 'side_delts' | 'rear_delts' | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 
  'abs';
type TrackingType =
  | 'weight_reps' | 'bodyweight_reps' | 'weighted_bodyweight' | 'assisted' | 'timed' | 'reps_time'; type MovementPattern = | 'push' | 'pull' | 'hinge' | 'squat' | 'core' | 
  'isometric' | 'other';
type SetKind = 'warmup' | 'normal' | 'failure' | 'drop'; interface Exercise {
  id: string; name: string; nameNormalized: string;  // sin tildes, minúsculas, para búsqueda primaryMuscles: MuscleGroup[]; secondaryMuscles: MuscleGroup[]; equipment: string[]; 
  movementPattern: MovementPattern; trackingType: TrackingType; isCustom: boolean; isFavorite: boolean; notes?: string; imageBlobId?: string; videoUrl?: string; 
  progressionParentId?: string;  // calistenia: variante más fácil archivedAt?: string; createdAt: string; updatedAt: string;
} interface Routine {
  id: string; name: string; description?: string; weekdays: number[];  // 0 = domingo … 6 = sábado items: RoutineItem[]; archivedAt?: string; createdAt: string; updatedAt: string; } 
interface RoutineItem {
  exerciseId: string; order: number; sets: number; repsMin: number; repsMax: number; targetWeightKg?: number; targetRir?: number; restSeconds: number; supersetGroup?: string; 
  progressionRule?: ProgressionRule; notes?: string;
} interface Session {
  id: string; routineId?: string; routineNameSnapshot?: string; status: 'in_progress' | 'completed' | 'incomplete'; startedAt: string; endedAt?: string; durationSeconds?: number; 
  mesocycleId?: string; weekIndex?: number; notes?: string; avgHeartRate?: number; maxHeartRate?: number; createdAt: string; updatedAt: string;
} interface SessionExercise {
  id: string; sessionId: string; exerciseId: string; exerciseSnapshot: Pick<Exercise,
    'name' | 'primaryMuscles' | 'secondaryMuscles' | 'trackingType'>;
  order: number; notes?: string; } interface SetEntry { id: string; sessionExerciseId: string; sessionId: string; exerciseId: string;  // desnormalizado para consultas rápidas 
  order: number; kind: SetKind; weightKg?: number;  // carga externa addedWeightKg?: number;  // lastre assistanceKg?: number;  // asistencia reps?: number; durationSeconds?: 
  number;  // isometría o series por tiempo rir?: number;  // 0–10 variant?: string;  // calistenia quality?: 1 | 2 | 3 | 4 | 5;  // calistenia completed: boolean; completedAt?: 
  string; restSecondsUsed?: number; notes?: string; // Calculados al guardar (cacheados): e1rmKg?: number; volumeKg?: number;
} interface PersonalRecord {
  id: string; exerciseId: string; type: 'max_weight' | 'max_reps' | 'max_set_volume' | 'max_e1rm' | 'max_duration'; value: number; setId: string; sessionId: string; achievedAt: 
  string;
} interface Mesocycle {
  id: string; name: string; startDate: string;  // YYYY-MM-DD weeks: MesocycleWeek[]; volumeTargets: Partial<Record<MuscleGroup, { min: number; max: number }>>; active: boolean; 
  createdAt: string;
} interface MesocycleWeek {
  index: number; type: 'accumulation' | 'intensification' | 'deload'; loadFactor: number;  // multiplicador de carga, ej. 1.0, 1.05, 0.9 repsMin?: number; repsMax?: number; 
  targetRir?: number; volumeFactor: number;  // ej. 1.0, 0.6 en descarga summaryText?: string;  // texto simple para el usuario
} interface BodyMetric {
  id: string; date: string;  // YYYY-MM-DD weightKg?: number; measurements?: Record<string, number>;  // perímetros en cm vo2max?: number; vo2maxSource?: 'manual' | 'apple_health'; 
  restingHeartRate?: number;
} interface Settings {
  id: 'singleton'; units: 'kg' | 'lb'; theme: 'light' | 'dark' | 'auto'; e1rmFormula: 'epley' | 'brzycki'; defaultRestSeconds: number; restSound: boolean; effectiveSetMaxRir: 
  number;  // por defecto 4 secondaryMuscleWeight: number; // por defecto 0.5 goal: string; heightCm?: number; birthDate?: string; maxHeartRate?: number; lastBackupAt?: string; 
  schemaVersion: number;
} interface ProgressionRule {
  type: 'double_progression' | 'linear' | 'rir_based' | 'none'; weightIncrementKg: number;  // ej. 2.5 requiredSetsAtTopReps?: number; maxRirAllowed?: number; } ``` ### 6.3 Esquema 
Dexie (índices) ```ts db.version(1).stores({
  exercises:  'id, nameNormalized, movementPattern, isFavorite, archivedAt', routines:  'id, archivedAt, updatedAt', sessions:  'id, status, startedAt, routineId, mesocycleId', 
  sessionExercises: 'id, sessionId, exerciseId', sets:  'id, sessionId, sessionExerciseId, exerciseId, completedAt, [exerciseId+completedAt]', records:  'id, exerciseId, type, 
  [exerciseId+type]', mesocycles:  'id, active, startDate', bodyMetrics:  'id, date', blobs:  'id', settings:  'id'
}); ``` ### 6.4 Integridad - Las transacciones de Dexie deben envolver operaciones multi-tabla (finalizar sesión, importar, eliminar sesión + recalcular récords). - Al editar o 
eliminar una sesión se recalculan los `records` de los ejercicios afectados. - Ningún ejercicio con historial se elimina físicamente; se archiva. --- ## 7. Reglas de negocio y 
fórmulas Todas estas funciones deben implementarse como **funciones puras** en `src/domain/` con pruebas unitarias. ### 7.1 Estimación de 1RM Para una serie con carga `w` y 
repeticiones `r` (con `r ≥ 1`): | Fórmula | Expresión | | --- | --- | | Epley | `1RM = w × (1 + r / 30)` | | Brzycki | `1RM = w × 36 / (37 − r)` (válida solo si `r < 37`; 
recomendada para `r ≤ 10`) | Reglas: - Si `r = 1`, `1RM = w`. - Solo se calcula para series `completed`, de tipo `normal`, `failure` o `drop`, con `weightKg > 0`. - Si `r > 12`, 
mostrar la estimación con distintivo "baja precisión". - **Ajuste por RIR (opcional):** usar repeticiones efectivas `r_ef = r + RIR` cuando el RIR esté registrado, ya que refleja 
mejor la capacidad real. - Para ejercicios de peso corporal con lastre: `w = bodyweightKg + addedWeightKg`. Para asistidos: `w = bodyweightKg − assistanceKg`. ### 7.2 Volumen - 
**Volumen de una serie** = `peso × repeticiones` (kg). Para peso corporal: se usa el peso total movido según 7.1; si no hay peso corporal registrado, el volumen es solo en 
repeticiones. - **Volumen de sesión** = suma del volumen de las series efectivas. - **Volumen semanal** = suma por semana calendario (lunes a domingo, configurable). ### 7.3 Series 
efectivas por grupo muscular Una serie cuenta como **efectiva** si: 1. Está `completed`. 2. No es de tipo `warmup`. 3. Su RIR es `≤ effectiveSetMaxRir` (por defecto 4) o no tiene 
RIR registrado. Asignación a grupos musculares: - Cada serie suma **1,0** a cada grupo en `primaryMuscles`. - Cada serie suma **`secondaryMuscleWeight`** (por defecto 0,5) a cada 
grupo en `secondaryMuscles`. - El resultado se muestra con un decimal. Estado frente al rango del plan (`min`–`max` por grupo y semana): | Condición | Estado | | --- | --- | | 
`series < min` | Bajo el rango | | `min ≤ series ≤ max` | En rango | | `series > max` | Sobre el rango | ### 7.4 Récords personales Tras guardar o editar una serie completada (no 
calentamiento) se evalúan por ejercicio: | Tipo | Criterio | | --- | --- | | `max_weight` | Mayor peso con al menos 1 repetición | | `max_reps` | Mayores repeticiones (para peso 
corporal) | | `max_set_volume` | Mayor `peso × repeticiones` en una serie | | `max_e1rm` | Mayor 1RM estimado | | `max_duration` | Mayor duración en ejercicios `timed` | Un récord 
nuevo requiere superar estrictamente el valor anterior. Se registra la serie y la sesión que lo logró. Al eliminar o editar una sesión se recalculan desde el historial. ### 7.5 
Progresión **Doble progresión (por defecto):** 1. Se define un rango de repeticiones `[repsMin, repsMax]`. 2. Si en la última sesión del ejercicio **todas** las series efectivas 
planificadas alcanzaron `repsMax` con RIR `≥ maxRirAllowed` (por defecto, RIR ≥ 1), se sugiere aumentar la carga en `weightIncrementKg` y volver a `repsMin`. 3. En caso contrario, 
se sugiere mantener la carga y buscar más repeticiones. Ejemplo: press banca con objetivo 3 × 8–12. - Semana 1: 60 kg → 8, 8, 8. - Semana 2: 60 kg → 10, 10, 9. - Semana 3: 60 kg 
→ 12, 12, 12 → **sugerencia: probar 62,5 kg** si la técnica y el RIR son adecuados. **Progresión lineal:** suma `weightIncrementKg` si se completaron todas las series y 
repeticiones planificadas. **Basada en RIR:** si el RIR real promedio es mayor al objetivo en 2 o más, sugiere subir carga; si es menor en 2 o más, sugiere bajarla. Reglas 
generales: - La sugerencia se muestra como tarjeta con "Aceptar" y "Rechazar". Aceptar precarga la carga en la siguiente sesión; no modifica la rutina de forma permanente. - 
Redondear sugerencias al incremento mínimo configurado (por defecto 2,5 kg). - No se sugiere progresar si la semana del mesociclo es de **descarga**. - No se sugiere progresar con 
menos de 2 sesiones de historial del ejercicio. ### 7.6 Mesociclos y semanas de descarga | Tipo de semana | Descripción mostrada al usuario | Efecto típico | | --- | --- | --- | | 
Acumulación | "Esta semana sumas volumen con cargas moderadas." | Más series, repeticiones altas del rango | | Intensificación | "Esta semana suben las cargas y bajan las 
repeticiones." | Carga mayor, repeticiones menores, RIR bajo | | Descarga | "Semana de recuperación: menos volumen y carga. Una meseta planificada no es un estancamiento." | Volumen 
≈ 50–60 %, carga ≈ 85–90 % | - La app muestra la **semana actual** del mesociclo y su descripción en el dashboard y en Progreso. - En los gráficos, las semanas de descarga se 
marcan con una banda o ícono y la leyenda "Descarga planificada". - Las caídas de volumen o carga en semanas de descarga **no** se cuentan como regresión ni disparan alertas de 
estancamiento. ### 7.7 Frecuencia y constancia - **Frecuencia:** número de sesiones `completed` por semana. - **Adherencia:** sesiones completadas ÷ sesiones planificadas según los 
días asignados a rutinas. - **Racha:** semanas consecutivas en las que se cumplió al menos X % del plan (X configurable; por defecto 80 %). ### 7.8 Intensidad cardiovascular (%FC) - 
`%FC = FC_promedio / FC_máxima × 100`. - FC máxima: valor ingresado por el usuario o, si no existe, estimada con Tanaka: `208 − 0,7 × edad`. - Zonas orientativas: < 60 % suave, 
60–70 % moderada, 70–80 % alta, > 80 % muy alta. ### 7.9 VO₂ máx - Dato ingresado manualmente (o importado desde Apple Health) con fecha y fuente. - Se muestra el último valor y la 
tendencia. La app **no** lo calcula. ### 7.10 Conversión de unidades - `1 kg = 2,20462 lb`. - Almacenamiento en kg con precisión de 0,01. - Mostrar con redondeo a 0,5 (lb) o 0,25 
(kg) según preferencia. --- ## 8. Navegación y pantallas ### 8.1 Barra inferior (5 secciones) | Sección | Contenido | | --- | --- | | **Inicio** | Resumen, actividad y accesos 
rápidos | | **Rutinas** | Constructor de rutinas y biblioteca de ejercicios | | **Entrenar** | Sesión activa y registro libre | | **Progreso** | Historial, estadísticas y récords | 
| **Perfil** | Medidas, objetivos, preferencias y respaldos | ### 8.2 Mapa de pantallas ``` Inicio
 ├─ Resumen semanal └─ Detalle de último entrenamiento Rutinas ├─ Lista de rutinas │ ├─ Editor de rutina │ └─ Selector de ejercicios └─ Biblioteca de ejercicios
     ├─ Detalle de ejercicio (historial, récords) └─ Crear/editar ejercicio Entrenar
 ├─ Elegir rutina / sesión libre ├─ Sesión en curso │ ├─ Registro de serie │ ├─ Temporizador de descanso │ └─ Agregar/reemplazar ejercicio └─ Resumen de sesión 
Progreso
 ├─ Vista general (fase, volumen, constancia) ├─ Historial (lista y calendario) │ └─ Detalle de sesión ├─ Ejercicio (gráficos, 1RM, récords) ├─ Volumen por grupo muscular 
 ├─ Mediciones └─ Glosario
Perfil
 ├─ Datos personales y objetivos ├─ Preferencias ├─ Mesociclos ├─ Respaldo (exportar / importar) └─ Almacenamiento y acerca de ``` ### 8.3 Requisitos de interfaz | ID | 
Requisito | | --- | --- | | RU-01 | Diseño *mobile-first* para pantallas desde 375 px de ancho. | | RU-02 | Respetar *safe areas* de iPhone (`env(safe-area-inset-*)`) con 
`viewport-fit=cover`. | | RU-03 | Objetivos táctiles de al menos 44 × 44 px. | | RU-04 | Acciones frecuentes ubicadas en la mitad inferior de la pantalla (alcance con el pulgar). | 
| RU-05 | Teclado numérico (`inputmode="decimal"` / `"numeric"`) para peso, repeticiones y RIR. | | RU-06 | Tema claro y oscuro con `prefers-color-scheme` y opción manual. | | RU-07 
| Estados vacíos con explicación y acción sugerida. | | RU-08 | Confirmación en acciones destructivas. | | RU-09 | Deshacer (*toast* con "Deshacer") al eliminar series o ejercicios 
dentro de una sesión. | | RU-10 | Evitar el zoom automático de iOS en inputs: tamaño de fuente mínimo de 16 px. | | RU-11 | Gráficos legibles en pantalla pequeña, con valores 
explícitos al tocar un punto. | | RU-12 | Textos de la app en español (Chile), con soporte para internacionalización futura. | --- ## 9. Glosario en la app Componente de *tooltip* o 
*bottom sheet* con textos estáticos. Debe ser accesible desde cualquier término subrayado en Progreso y desde una pantalla de glosario. | Sigla | Nombre | Explicación en palabras 
simples | | --- | --- | --- | | **1RM** | Fuerza máxima estimada | Lo calculamos a partir de tus sesiones. Es el peso máximo que podrías levantar una sola vez. | | **RIR** | 
Repeticiones en reserva | Indicador que estima tu esfuerzo real durante un ejercicio. RIR 2 significa que podrías haber hecho 2 repeticiones más. | | **%FC** | Intensidad 
cardiovascular | Qué tan cerca de tu límite cardiovascular estuviste. | | **VO₂ máx** | Capacidad aeróbica máxima | Cuánto oxígeno usa tu cuerpo en un esfuerzo máximo. Es uno de los 
mejores indicadores de tu salud cardiovascular. | | **Vol.** | Volumen semanal | Las series que haces por grupo muscular en la semana, comparadas con el rango de tu plan. | ### 
Mensajes de la pantalla de progreso - Encabezado: **"Tu progreso en números, no en sensaciones."** - Subtítulo: **"Fuerza, constancia y mediciones, con las semanas de descarga 
marcadas. Así ves que una meseta planificada no es un estancamiento."** - Bloque de fase: texto de la semana actual (ej. "Esta semana suben las cargas y bajan las repeticiones."). - 
Bloque "Las siglas que vas a ver": las cinco entradas del glosario. --- ## 10. Requisitos PWA e iOS ### 10.1 Manifest (`manifest.webmanifest`) ```json {
  "name": "Diario de Entrenamiento", "short_name": "Entreno", "description": "Registra tus entrenamientos y mide tu progreso", "start_url": "/?source=pwa", "scope": "/", "display": 
  "standalone", "orientation": "portrait", "background_color": "#0b0b0f", "theme_color": "#0b0b0f", "lang": "es-CL", "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" }, { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" }, { "src": 
    "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ] } ``` ### 10.2 Etiquetas específicas de iOS (`index.html`) ```html <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /> <meta 
name="apple-mobile-web-app-capable" content="yes" /> <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" /> <meta name="apple-mobile-web-app-title" 
content="Entreno" /> <link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png" /> ``` - Ícono `apple-touch-icon` de **180 × 180 px**, sin transparencia. - Imágenes de 
inicio (*splash*) opcionales por tamaño de pantalla. ### 10.3 Service worker | ID | Requisito | | --- | --- | | RP-01 | Precache de todos los assets de la app (HTML, JS, CSS, 
fuentes, íconos) con Workbox. | | RP-02 | Estrategia *cache-first* para assets estáticos versionados. | | RP-03 | Fallback de navegación a `index.html` (SPA) cuando no hay red. | | 
RP-04 | Fuentes autohospedadas (sin depender de CDN externos) para funcionar offline. | | RP-05 | Actualización controlada (`registerType: 'prompt'`): al haber nueva versión, 
mostrar aviso "Hay una actualización. Actualizar". | | RP-06 | Limpieza de cachés antiguos al activar una nueva versión. | | RP-07 | La app no debe hacer ninguna petición de red 
para sus funciones principales. | ### 10.4 Instalación - iOS no muestra aviso automático de instalación. La app debe incluir una pantalla de ayuda (visible en Safari, no en modo 
*standalone*) con los pasos: **Compartir → "Añadir a pantalla de inicio"**. - Detectar modo instalado con `window.navigator.standalone` o `matchMedia('(display-mode: 
standalone)')`. - Mostrar la guía de instalación solo si la app no está instalada. ### 10.5 Almacenamiento y persistencia | ID | Requisito | | --- | --- | | RP-08 | Solicitar 
`navigator.storage.persist()` tras la instalación y al primer registro de datos. | | RP-09 | Mostrar en Perfil el estado de persistencia y el uso (`navigator.storage.estimate()`). | 
| RP-10 | Instruir al usuario para entrenar desde la app instalada en el inicio, no desde una pestaña de Safari (el almacenamiento de una pestaña es más vulnerable a limpiezas). | | 
RP-11 | Recordatorio periódico de respaldo (ver RF-PER-14). | > **Importante:** iOS puede eliminar el almacenamiento de un sitio web si no se usa durante semanas, y el usuario puede 
borrarlo al limpiar datos del sitio o eliminar la app. Por eso el respaldo por archivo es obligatorio en el diseño. ### 10.6 Capacidades de iOS y sus límites | Capacidad | Estado en 
PWA iOS | Decisión | | --- | --- | --- | | IndexedDB | Disponible | Base de datos principal | | Service Worker / offline | Disponible | Funcionamiento sin red | | Screen Wake Lock | 
Disponible desde iOS 16.4 | Usar con *fallback* silencioso si falla | | Notificaciones push | Solo con la app instalada y requieren un servidor | **No se usan** (no hay backend) | | 
Alarma en segundo plano | No disponible | El temporizador solo suena con la app en primer plano; al volver, recalcula por `endsAt` | | Vibración (`navigator.vibrate`) | No soportada 
en iOS | No depender de ella; usar sonido y señal visual | | Audio | Disponible, requiere gesto del usuario previo | Desbloquear audio con el primer toque en "Iniciar entrenamiento" 
| | Web Share con archivos | Disponible | Exportar backup con la hoja de compartir (Guardar en Archivos, AirDrop, etc.) | | HealthKit | **No disponible** | Ingreso manual o 
importación de `export.xml` | | Web Bluetooth (pulsómetros) | **No disponible** | No soportado | | Sincronización en segundo plano | No disponible | No aplica | Limitación 
explícita: la lectura automática de %FC y VO₂ máx desde Apple Watch / Apple Health **no es posible** desde una PWA. Si se requiere en el futuro, la alternativa es una app nativa 
(Swift, o Capacitor con plugin de HealthKit). --- ## 11. Requisitos no funcionales ### 11.1 Rendimiento | ID | Requisito | Objetivo | | --- | --- | --- | | RNF-01 | Carga inicial 
(primera visita, 4G) | LCP < 2,5 s | | RNF-02 | Apertura desde el inicio con caché | Interactiva en < 1 s | | RNF-03 | Tamaño del *bundle* inicial (comprimido) | < 250 KB | | RNF-04 
| Respuesta de interacciones (completar serie) | < 100 ms | | RNF-05 | Consultas con 5 años de historial (~1000 sesiones, ~25 000 series) | < 200 ms | | RNF-06 | Gráficos | Carga 
diferida (*lazy-load*) por ruta | | RNF-07 | Importación de `export.xml` de Apple Health | En Web Worker, sin bloquear la UI, con barra de progreso | ### 11.2 Fiabilidad y datos | 
ID | Requisito | | --- | --- | | RNF-08 | No se pierde ninguna serie completada ante un cierre inesperado de la app. | | RNF-09 | Las operaciones multi-tabla son atómicas 
(transacciones). | | RNF-10 | Migraciones de esquema versionadas, con prueba automatizada de migración desde cada versión anterior. | | RNF-11 | Si IndexedDB no está disponible o 
falla, mostrar un error claro y ofrecer exportar lo posible. | | RNF-12 | Validar toda entrada con Zod (formularios e importaciones). | ### 11.3 Privacidad y seguridad | ID | 
Requisito | | --- | --- | | RNF-13 | Ningún dato sale del dispositivo. Sin analítica, sin *trackers*, sin cuentas. | | RNF-14 | Sin dependencias externas en tiempo de ejecución 
(fuentes, scripts, CDN). | | RNF-15 | Cabeceras de seguridad en el hosting: `Content-Security-Policy` restrictiva, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. 
| | RNF-16 | Los backups se exportan en texto plano; informar al usuario y ofrecer cifrado opcional (AES-GCM con contraseña, Web Crypto) en una fase posterior. | | RNF-17 | 
Sanitizar el contenido de texto libre al renderizarlo (React lo hace por defecto; prohibido `dangerouslySetInnerHTML`). | | RNF-18 | Auditar dependencias (`npm audit`) en CI. | ### 
11.4 Accesibilidad | ID | Requisito | | --- | --- | | RNF-19 | Contraste mínimo WCAG 2.1 AA. | | RNF-20 | Compatibilidad con VoiceOver: etiquetas `aria-label` en controles sin 
texto. | | RNF-21 | Respetar "Tamaño de texto dinámico" y `prefers-reduced-motion`. | | RNF-22 | Los gráficos incluyen una alternativa en tabla o texto resumen. | | RNF-23 | No 
transmitir información solo con color (estados de volumen y récords llevan ícono y texto). | ### 11.5 Compatibilidad - iOS / iPadOS 16.4 o superior, Safari y modo PWA instalada. - 
Funcionamiento secundario en Android Chrome y escritorio (no prioritario). - Orientación vertical como principal. ### 11.6 Mantenibilidad - Cobertura de pruebas del dominio ≥ 90 %. 
- TypeScript `strict`, sin `any` implícitos. - Convenciones: componentes en PascalCase, hooks `useX`, módulos por funcionalidad. --- ## 12. Exportar, importar y respaldo ### 12.1 
Formato de backup Archivo `.json` con nombre `entreno-backup-YYYY-MM-DD.json`: ```json {
  "app": "entreno", "schemaVersion": 1, "exportedAt": "2026-11-09T14:30:00Z", "data": {
    "exercises": [], "routines": [], "sessions": [], "sessionExercises": [], "sets": [], "records": [], "mesocycles": [], "bodyMetrics": [], "settings": {}
  } } ``` - Las imágenes se incluyen como *data URL* base64 en un bloque `blobs` opcional. - Exportación adicional **CSV** de sesiones y series para uso en hojas de cálculo. ### 
12.2 Requisitos | ID | Requisito | | --- | --- | | RB-01 | Exportar con la hoja de compartir de iOS (`navigator.share` con archivo) y, si no está disponible, descarga de Blob. | | 
RB-02 | Importar con `<input type="file" accept=".json">`. | | RB-03 | Validar el archivo con Zod antes de tocar la base de datos. | | RB-04 | Mostrar vista previa antes de importar 
(cantidad de sesiones, rutinas, ejercicios, rango de fechas). | | RB-05 | Modo **Reemplazar**: borra los datos actuales tras confirmación y crea un backup automático previo en 
memoria. | | RB-06 | Modo **Combinar**: añade por `id`; en conflicto prevalece el registro con `updatedAt` más reciente. | | RB-07 | Si `schemaVersion` del archivo es menor que el 
actual, migrar; si es mayor, rechazar con mensaje claro. | | RB-08 | Mostrar fecha del último backup y recordar cuando superen 14 días (configurable). | | RB-09 | Exportar e 
importar rutinas individuales como plantillas (fase posterior). | --- ## 13. Pruebas | Nivel | Herramienta | Cobertura mínima | | --- | --- | --- | | Unitarias del dominio | Vitest 
| 1RM (Epley y Brzycki), volumen, series efectivas, récords, progresión, fases de mesociclo, conversión de unidades, %FC | | Repositorios | Vitest + `fake-indexeddb` | CRUD, 
transacciones, recálculo de récords, migraciones | | Componentes | Testing Library | Registro de serie, temporizador, formularios de rutina | | E2E | Playwright (WebKit, viewport 
iPhone) | Flujo completo (ver abajo) | | PWA | Lighthouse CI | Instalable, offline, rendimiento | | Manual en dispositivo | iPhone real | Instalación, modo offline, cierre y 
reapertura, audio, Wake Lock | ### Casos de prueba clave del dominio - Epley: `60 kg × 10 reps → 80,0 kg`. - Brzycki: `60 kg × 10 reps → 80,0 kg` (aprox.: `60 × 36 / 27 = 80,0`). 
- 1RM con `r = 1` devuelve el mismo peso. - Calentamiento no cuenta en volumen ni récords. - Serie secundaria suma `0,5` al grupo secundario. - Progresión sugiere 62,5 kg tras 3 × 
12 con 60 kg y RIR ≥ 1. - Semana de descarga: sin sugerencia de progresión y sin alerta de estancamiento. - Eliminar una sesión recalcula el récord del ejercicio. - Temporizador 
restaura el tiempo correcto tras suspensión de 60 s. ### Flujo E2E principal 1. Primera carga y verificación de que la app abre sin red. 2. Crear ejercicio personalizado. 3. Crear 
rutina con 3 ejercicios. 4. Iniciar sesión, registrar series, usar temporizador, finalizar. 5. Verificar historial, récord y gráfico del ejercicio. 6. Cerrar y reabrir con sesión a 
medias: ofrece continuar. 7. Exportar backup, borrar todo, importar y verificar integridad. --- ## 14. Estructura del proyecto ``` entreno/ ├─ public/ │ └─ icons/ # íconos PWA 
y apple-touch-icon ├─ src/ │ ├─ app/ # router, layout, providers │ ├─ features/ │ │ ├─ home/ │ │ ├─ exercises/ │ │ ├─ routines/ │ │ ├─ workout/ # sesión en 
curso, temporizador │ │ ├─ progress/ # gráficos, historial, glosario │ │ ├─ mesocycles/ │ │ ├─ body-metrics/ │ │ └─ profile/ # ajustes, backup │ ├─ domain/ # 
funciones puras (testeadas) │ │ ├─ e1rm.ts │ │ ├─ volume.ts │ │ ├─ records.ts │ │ ├─ progression.ts │ │ ├─ mesocycle.ts │ │ ├─ heart-rate.ts │ │ └─ 
units.ts │ ├─ data/ │ │ ├─ db.ts # esquema Dexie y migraciones │ │ ├─ repositories/ │ │ ├─ seed/ # biblioteca de ejercicios inicial │ │ └─ backup/ # export, 
import, esquemas Zod │ ├─ components/ # UI reutilizable │ ├─ hooks/ │ ├─ lib/ # utilidades (fechas, audio, wake lock) │ ├─ workers/ # parser de Apple Health │ ├─ 
i18n/ # textos en español │ └─ main.tsx ├─ tests/ │ ├─ unit/ │ └─ e2e/ ├─ vite.config.ts ├─ tailwind.config.ts ├─ tsconfig.json └─ package.json ``` --- ## 15. 
Despliegue y CI/CD | ID | Requisito | | --- | --- | | RD-01 | Repositorio Git con rama principal protegida. | | RD-02 | CI (GitHub Actions) en cada *pull request*: lint, 
*typecheck*, pruebas unitarias, build. | | RD-03 | E2E y Lighthouse CI en la rama principal. | | RD-04 | Despliegue automático a Cloudflare Pages (o Vercel/Netlify) desde la rama 
principal, con *preview deployments* por PR. | | RD-05 | Dominio con HTTPS (el del proveedor sirve para uso personal). | | RD-06 | Versionado semántico visible en Perfil → Acerca 
de. | | RD-07 | Cabeceras de seguridad configuradas en `_headers` (Cloudflare) o equivalente. | | RD-08 | Cacheo con `Cache-Control: immutable` para assets con hash y `no-cache` 
para `index.html` y `sw.js`. | > **Nota de dominio:** mantener siempre el mismo origen (dominio) para la app. Cambiar de dominio implica perder los datos de IndexedDB, porque el 
almacenamiento es por origen. Antes de migrar, exportar un backup. --- ## 16. Roadmap por fases ### Fase 0 — Fundamentos - Proyecto Vite + React + TS + Tailwind. - PWA instalable 
con manifest y service worker. - Esquema Dexie v1, ajustes y tema. - Despliegue de prueba y verificación de instalación en iPhone. ### Fase 1 — MVP de registro - Biblioteca de 
ejercicios (semilla + personalizados). - Constructor de rutinas. - Sesión en curso con series, temporizador, Wake Lock y persistencia. - Historial y detalle de sesión. - 
Exportar/importar JSON. ### Fase 2 — Análisis - Historial por ejercicio, récords y 1RM. - Volumen semanal y series por grupo muscular. - Frecuencia y gráficos de evolución. - 
Glosario y pantalla de Progreso. - Dashboard completo. ### Fase 3 — Planificación - Mesociclos con semanas de acumulación, intensificación y descarga. - Volumen contra rango del 
plan. - Progresión configurable y sugerencias. - Texto de fase en lenguaje simple y marcado de descargas en gráficos. ### Fase 4 — Calistenia y cuerpo - Tipos de registro de 
calistenia, progresiones y calidad. - Medidas corporales. - %FC y VO₂ máx manual. - Importación de Apple Health. - Equilibrio muscular. ### Fase 5 — Pulido - Plantillas 
compartibles. - Backup cifrado. - Imágenes de referencia. - Optimización, accesibilidad y mejoras de rendimiento. --- ## 17. Riesgos y limitaciones | Riesgo | Impacto | Mitigación | 
| --- | --- | --- | | iOS elimina almacenamiento tras inactividad prolongada | Pérdida de historial | Instalar en el inicio, `storage.persist()`, recordatorio y facilidad de backup 
| | El usuario borra la app o los datos del sitio | Pérdida total | Backup periódico por archivo; guía en pantalla | | Cambio de dominio | Pérdida de datos por cambio de origen | 
Dominio estable; exportar antes de migrar | | Sin notificaciones en segundo plano | El temporizador no suena con la app cerrada | Temporizador por `endsAt`, sonido y aviso visual en 
primer plano; comunicarlo al usuario | | Sin acceso a HealthKit | %FC y VO₂ máx no son automáticos | Ingreso manual e importación de `export.xml`; app nativa como opción futura | | 
Cierre de la app por memoria durante el entrenamiento | Pérdida de la sesión | Persistencia incremental en IndexedDB | | Datos de ejercicios precargados incompletos o inexactos | 
Mala experiencia | Biblioteca curada, editable por el usuario | | Estimaciones de 1RM imprecisas con muchas repeticiones | Interpretación errónea | Distintivo de baja precisión 
sobre 12 repeticiones | | Fallo en migraciones de esquema | Corrupción de datos | Pruebas de migración y backup previo recomendado antes de actualizar versión mayor | --- ## 18. 
Criterios de aceptación del MVP 1. La app se instala desde Safari en iPhone y abre desde el ícono del inicio en modo pantalla completa. 2. Con la laptop apagada y el iPhone en modo 
avión, la app abre y permite registrar un entrenamiento completo. 3. Se puede crear un ejercicio, una rutina y ejecutar una sesión registrando peso, repeticiones y RIR por serie. 4. 
El temporizador de descanso inicia al completar una serie y muestra el tiempo correcto tras bloquear y desbloquear el teléfono. 5. Al cerrar la app a mitad de una sesión y 
reabrirla, se ofrece continuar sin perder series. 6. Al volver a un ejercicio se muestran los resultados anteriores y el récord. 7. Se detectan y muestran los récords nuevos al 
finalizar la sesión. 8. El historial por fecha y por ejercicio muestra series, cargas y duración. 9. Se exporta un backup `.json` y se importa en una instalación limpia con todos 
los datos íntegros. 10. Cero peticiones de red de datos del usuario (verificable en las herramientas de desarrollo). 11. Auditoría Lighthouse: PWA instalable y rendimiento ≥ 90. 
12. Cobertura de pruebas del dominio ≥ 90 %. --- ## 19. Fuera de alcance - Cuentas de usuario, inicio de sesión y sincronización entre dispositivos. - Backend, base de datos remota 
y APIs propias. - Funciones sociales (amigos, ranking, compartir publicaciones). - Entrenador o kinesiólogo virtual, planes generados por IA. - Notificaciones push. - Lectura 
automática de Apple Watch, HealthKit o pulsómetros Bluetooth. - Publicación en la App Store.
- Seguimiento nutricional.
