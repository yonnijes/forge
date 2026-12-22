# Forge

Diario de entrenamiento **local-first** para iPhone, instalado desde Safari como PWA. Funciona sin conexión y guarda todo en el propio dispositivo: sin backend, cuentas, sincronización ni analítica.

## Estado

- Fases 0–5 del `spec.md` implementadas: ejercicios, rutinas, sesiones, historial, progreso, mesociclos, progresión, calistenia, mediciones, %FC/VO₂, importación de Apple Health y respaldos.
- Interfaz en español de Chile, pensada para pantalla de iPhone con soporte de safe-area.
- Datos 100 % locales en IndexedDB (Dexie). Los récords se derivan del historial y se recalculan al editar, borrar o importar.

## Requisitos

- Node 22 (ver `.nvmrc`). Si usas `nvm`:

  ```sh
  export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"
  ```

- Para probar en iPhone: `cloudflared` (`brew install cloudflared`).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173` |
| `npm run build` | Typecheck + build de producción en `dist/` |
| `npm run preview` | Sirve `dist/` en `http://localhost:4173` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test` | Tests unitarios y de repositorio con Vitest |
| `npm run test:coverage` | Cobertura; el dominio exige 90 % |
| `npm run e2e` | Playwright (requiere navegadores instalados) |
| `npm run icons` | Regenera los iconos PNG desde `scripts/generate-icons.mjs` |
| `npm run tunnel` | Abre un túnel temporal de Cloudflare hacia `localhost:4173` |

## Probar en el iPhone

1. Compila y sirve en la red local:

   ```sh
   npm run build
   npm run preview -- --host 0.0.0.0 --port 4173
   ```

2. En otra terminal, abre el túnel:

   ```sh
   npm run tunnel
   ```

3. Abre la URL `https://…trycloudflare.com` en Safari, toca **Compartir → Añadir a pantalla de inicio**.
4. Verifica el modo avión: abrir la app, iniciar una sesión, completar series, usar el temporizador y el sonido de descanso.

> **Importante:** cada túnel de Cloudflare genera un origen nuevo y, por lo tanto, un IndexedDB vacío. No ingreses datos reales hasta decidir un origen estable. Exporta un respaldo JSON antes de cambiar de URL.

## Arquitectura

```
src/
  domain/        Funciones puras: 1RM, volumen, series efectivas, récords,
                 progresión, mesociclos, %FC y estadísticas.
  data/          Dexie, semillas, repositorios y respaldo/importación.
  features/      Pantallas por área (home, ejercicios, rutinas, entrenamiento,
                 historial, progreso, perfil).
  components/    Primitivas de UI, hojas, toasts, gráficos, guías.
  lib/           Crypto, almacenamiento, Apple Health, formato, cn.
  app/           Rutas, layout, tema/ajustes y límites de error.
tests/unit/      Dominio, repositorios, respaldos y Apple Health.
```

Reglas de diseño:

- La UI no contiene lógica de negocio: llama a funciones de `domain` o repositorios.
- Las escrituras de sesión son transaccionales.
- La sesión activa y el temporizador de descanso viven en IndexedDB (`sessionState`), calculados desde `endsAt` para sobrevivir a recargas.
- Los gráficos se cargan de forma diferida para no meter Recharts en el bundle inicial.

## Datos y respaldos

- No hay servidor ni copia en la nube. El respaldo JSON es la única forma de recuperar el historial.
- Exportación JSON opcionalmente cifrada con AES-GCM y contraseña (PBKDF2).
- La importación muestra una vista previa y permite **combinar** o **reemplazar**.
- El CSV sirve para analizar en planillas, pero no restaura la app.
- Apple Health se importa manualmente desde `export.xml`; solo se guardan peso, VO₂ máx y FC en reposo. La FC de cada sesión se ingresa a mano.

## Privacidad

Forge no incluye cuentas, analítica, publicidad ni CDN en tiempo de ejecución. Las fuentes y dependencias se empaquetan en el build. El archivo de Apple Health se procesa en un worker local y no se sube a ningún servidor.

Los análisis con IA son opcionales: el prompt se arma en el dispositivo y solo sale si abres el link o lo copias. Al abrirlo, los datos incluidos (entrenamiento y, si existen, datos personales) se envían al asistente elegido: ChatGPT, Claude o Gemini (en Gemini el prompt se copia porque no acepta texto por URL). El asistente se configura en **Perfil → Preferencias**.

## Limitaciones conocidas

- Safari puede borrar el almacenamiento de una pestaña no instalada. Instala la PWA y solicita persistencia desde **Perfil → Almacenamiento**.
- El sonido del temporizador suena solo con la app abierta; iOS no permite alarmas en segundo plano desde la web.
- Los iconos son provisionales y generados por script.
- `npm run e2e` requiere `npx playwright install webkit` y un servidor de preview.
