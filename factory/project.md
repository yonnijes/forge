# Project context

Every factory agent reads this before working. Keep it short and current: agents use
it as a map instead of searching the repo. The builder updates it in the same branch
when a change alters the stack, the commands or the modules; the gate flags a
`Module map` that misses added or moved files.

## Snapshot

- 2026-12-11, setup (no factory job has updated this file yet).
- Forge: diario de entrenamiento **local-first** para iPhone, instalado desde Safari como PWA
  (React + Vite + Dexie/IndexedDB). Sin backend, cuentas, sincronización ni analítica; interfaz en
  español de Chile (`es-CL`) pensada para pantalla de iPhone.

## Product and functional context

- **Problema y valor.** Un solo usuario registra su entrenamiento y responde tres preguntas en
  cualquier momento: qué entrenó, cómo rindió y si está progresando. Todo dato vive en el
  dispositivo: funciona sin conexión y el respaldo por archivo es la única forma de recuperarlo.
- **Actores.** Un levantador individual, único dueño de los datos. No hay cuentas, roles ni
  permisos: la app es de un solo usuario por instalación.
- **Capacidades confirmadas.** Biblioteca de ejercicios (semilla precargada + personalizados),
  rutinas, sesiones de entrenamiento con series, historial con edición, estadísticas y récords,
  mesociclos con semanas tipificadas y descarga, progresión sugerida, calistenia, mediciones
  corporales, %FC/VO₂ máx, importación de Apple Health (solo peso, VO₂ máx y FC en reposo) y
  respaldo JSON (opcionalmente cifrado) con importación combinando o reemplazando.
- **Conceptos de dominio.** Ejercicio (grupo muscular, patrón de movimiento, tipo de registro,
  equipamiento), serie (`warmup|normal|failure|drop`), serie efectiva por crédito muscular,
  volumen (kg), 1RM estimado (Epley/Brzycki), récord personal por tipo, fase y semana de
  mesociclo, sugerencia de progresión (`increase|maintain|decrease`).
- **Flujos de extremo a extremo.** Inicio → iniciar sesión (desde rutina o vacía) →
  `src/features/workout/ActiveSessionPage.tsx` registra series vía
  `src/data/repositories/sessions.ts` → finalizar → `SessionSummaryPage.tsx` calcula métricas con
  `src/domain/*` y persiste récords → historial (`src/features/history/*`) → progreso
  (`src/features/progress/*`) con `src/data/repositories/stats.ts`. Respaldo:
  `src/features/profile/BackupPage.tsx` → `src/data/backup/export.ts` / `import.ts` (Zod en
  `schema.ts`).
- **Reglas de negocio.** La UI no contiene lógica: llama a `src/domain/*` (funciones puras) o a
  repositorios. Las escrituras de sesión son transaccionales. Cada sesión guarda snapshots del
  ejercicio y la rutina para que editar o borrar la biblioteca no altere el historial. Los récords
  se derivan del historial y se recalculan al editar, borrar o importar. La sesión activa y el
  temporizador de descanso se derivan de `endsAt` en `sessionState` para sobrevivir recargas o
  cierres de iOS. Las migraciones de esquema Dexie incrementan la versión con `upgrade`.
- **Integraciones externas.** Ninguna en tiempo de ejecución: no hay red, CDN, cuentas ni
  analítica. Apple Health se importa como archivo local en un worker (`src/workers/`) y nunca se
  sube. El service worker (Workbox vía `vite-plugin-pwa`) precachea los assets.
- **Incógnitas.** No hay backend ni endpoints por definir; el despliegue es hosting estático
  (Cloudflare Pages/Vercel/Netlify) descrito en `spec.md` pero sin CI ni configuración de despliegue
  en el repo.

## Stack

- TypeScript estricto (`strict: true`) sobre Node 22 (`.nvmrc`), ES modules.
- UI: React 19, React Router 7, Tailwind CSS 4 (`@tailwindcss/vite`), Zustand, React Hook Form +
  Zod, Recharts (carga diferida), lucide-react, date-fns.
- Persistencia: Dexie 4 sobre IndexedDB (`src/data/db.ts`, base `forge`), sin servidor.
- Build/PWA: Vite 7, `vite-plugin-pwa` + Workbox, alias `@/*` → `src/*`.
- Pruebas: Vitest 4 (jsdom, `globals`, `fake-indexeddb`), Testing Library; Playwright está en
  devDependencies pero no hay `playwright.config.ts` ni especificaciones e2e.
- Dependencias fijadas con `package-lock.json` (registry npm, sin rangos de workspace).

## Commands

- Run: `npm run dev` (Vite en `http://localhost:5173`; `npm run preview` sirve `dist/` en 4173)
- Test: `npm test` (`vitest run`; `npm run test:watch`; `npm run test:coverage`)
- Build: `npm run build` (`tsc --noEmit` + `vite build`)
- Format: `npm run format` (`prettier --write .`)
- También: `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`eslint .`), `npm run e2e`
  (script presente pero sin config ni specs), `npm run icons`, `npm run tunnel`.

## Module map

- `index.html`, `vite.config.ts`: entrada HTML y configuración de Vite (alias `@`, PWA, chunks, Vitest).
- `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.nvmrc`: dependencias, scripts y configuración de TypeScript, lint y formato.
- `README.md`, `spec.md`: documentación funcional/técnica y especificación completa de fases y requisitos.
- `public/`: assets estáticos servidos tal cual — `theme-init.js` (tema antes del primer render), `_headers` (CSP y cabeceras de seguridad para hosting estático), `favicon.svg`, `icons/`.
- `scripts/`: `generate-icons.mjs` (iconos PNG desde SVG) y `tunnel.sh` (túnel Cloudflare para probar en iPhone).
- `src/main.tsx`, `src/index.css`: arranque de React y tokens de diseño Tailwind (variables `--bg`, `--surface`, `--accent`, etc. con variante `.dark`).
- `src/app/`: `App.tsx` (rutas y carga diferida), `Layout.tsx`, `SettingsProvider.tsx`, `ErrorBoundary.tsx`.
- `src/domain/`: funciones puras y tipos — `types.ts`, `constants.ts`, `dates.ts`, `normalize.ts`, `units.ts`, `e1rm.ts`, `volume.ts`, `effective-sets.ts`, `records.ts`, `progression.ts`, `mesocycle.ts`, `stats.ts`, `heart-rate.ts`.
- `src/data/db.ts`, `src/data/seed/`: esquema Dexie, inicialización y ejercicios semilla.
- `src/data/repositories/`: acceso a IndexedDB — `exercises.ts`, `routines.ts`, `sessions.ts`, `stats.ts`, `mesocycles.ts`, `bodyMetrics.ts`, `blobs.ts`.
- `src/data/backup/`: `export.ts` (JSON/CSV y cifrado), `import.ts` (lectura, vista previa, combinar/reemplazar), `schema.ts` (validación Zod).
- `src/features/home/`, `src/features/exercises/`: inicio y biblioteca/alta de ejercicios.
- `src/features/routines/`: listado y editor de rutinas.
- `src/features/workout/`: sesión activa, fila de serie, barra de descanso y resumen.
- `src/features/history/`: historial, detalle y edición de sesiones.
- `src/features/progress/`: progreso, progreso por ejercicio, volumen muscular, mediciones y glosario.
- `src/features/profile/`: perfil, respaldo, mesociclos, Apple Health, almacenamiento y acerca de.
- `src/features/install/`: guía de instalación de la PWA.
- `src/components/`: primitivas de UI (`ui.tsx`), `Sheet.tsx`, `Toast.tsx`, `charts.tsx`, `ExercisePicker.tsx`, `InstallGuide.tsx`, `UpdatePrompt.tsx`.
- `src/hooks/workout.ts`: estado de sesión activa, temporizador de descanso, wake lock y tiempo transcurrido.
- `src/lib/`: utilidades sin React — `crypto.ts` (AES-GCM/PBKDF2), `storage.ts` (persistencia de almacenamiento), `apple-health.ts`, `audio.ts`, `wake-lock.ts`, `image.ts`, `display.ts` (formato de valores), `cn.ts`.
- `src/i18n/es.ts`: textos y etiquetas en español de Chile.
- `src/workers/apple-health.worker.ts`: parseo del `export.xml` de Apple Health fuera del hilo principal.
- `tests/unit/*.test.ts`: pruebas de dominio, repositorios, respaldo y Apple Health; `tests/setup.ts` carga `fake-indexeddb` y `jest-dom`.
- `factory/`: `config.json` (configuración del factory), `checks.sh` (lint → typecheck → test), `project.md`, `review.md` (política de revisión comentada).

## UI contract

- Tokens en `src/index.css`: variables CSS `--bg`, `--surface`, `--surface-2`, `--surface-3`,
  `--text`, `--muted`, `--border`, `--accent`, `--accent-strong`, `--accent-fg`, `--success`,
  `--danger`, `--warning`, `--ring`, `--shadow`; tema claro por defecto y `.dark` oscuro.
- Tema: `localStorage['forge-theme']` = `auto|light|dark`, aplicado por `public/theme-init.js`
  antes del primer render (clase `dark` en `<html>`); no romper ese arranque sin parpadeo.
- Viewport objetivo: iPhone en vertical, `display: standalone`, `orientation: portrait`, respeto de
  safe-area; `manifest` y colores en `vite.config.ts`. Debe seguir siendo usable en escritorio.
- i18n: solo español de Chile; no hay selector de idioma. Semana empieza en lunes.
- Selectores/ids estables: los formularios usan `Field` de `src/components/ui.tsx` con `label` y los
  ids derivados de `name`; mantener esa convención para pruebas.
- Cabeceras que las páginas deben mantener (`public/_headers`): `nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, `Permissions-Policy` sin geolocalización/micrófono/cámara y CSP
  `default-src 'self'` (sin orígenes externos en tiempo de ejecución).

## Conventions

- Commits en **Conventional Commits** (`feat:`, `fix:`, `chore:`, ...), en español o inglés pero
  consistente; ramas de trabajo `factory/<job-id>` para jobs del factory.
- Estilo: Prettier (comillas simples, punto y coma, coma final, ancho 100); TypeScript estricto,
  sin `any` (ESLint lo marca como error), alias `@/*` para imports desde `src/`.
- Componentes de función con exports nombrados; hooks y utilidades en `src/hooks/` y `src/lib/`;
  páginas una por archivo en `src/features/<área>/`.
- Pruebas en `tests/unit/*.test.ts` (Vitest, jsdom, `fake-indexeddb`); la cobertura exige 90 % en
  `src/domain/**` (90 % sentencias/funciones/líneas, 85 % ramas). No bajar esa cobertura.
- Toda lógica de negocio nueva va en `src/domain/` como función pura y con prueba; el acceso a datos
  va en `src/data/repositories/`. No introducir red, backend, analítica ni CDN en tiempo de
  ejecución: rompe la promesa local-first y la CSP.
- `lint-staged` está configurado (`.ts/.tsx` → `eslint --fix` + Prettier; `.css/.json/.md` →
  Prettier); `husky` es dependencia pero `.husky/` no está versionado.
- El gate corre `factory/checks.sh`: `npm run lint`, `npm run typecheck` y `npm test` deben pasar.

<!-- atlas:setup-complete -->
