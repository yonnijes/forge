# Project context

Every factory agent reads this before working. Keep it short and current. The builder
updates it in the same branch when a change alters the stack, the commands or the modules.
This is a first draft written by `atlas-factory init`; complete every TODO.

## Snapshot

- 2026-12-11, first draft from `atlas-factory init`.
- TODO: what the project is, in one or two lines.

## Stack

- Node.js, ES modules
- Dependencies: `@fontsource-variable/inter`, `@hookform/resolvers`, `date-fns`, `dexie`, `dexie-react-hooks`, `lucide-react`, `react`, `react-dom`, `react-hook-form`, `react-router-dom`, `recharts`, `zod`, `zustand`
- Dev dependencies: `@eslint/js`, `@playwright/test`, `@tailwindcss/vite`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/react`, `@testing-library/user-event`, `@types/node`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `@vitest/coverage-v8`, `eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `fake-indexeddb`, `globals`, `husky`, `jsdom`, `lint-staged`, `prettier`, `sharp`, `tailwindcss`, `typescript`, `typescript-eslint`, `vite`, `vite-plugin-pwa`, `vitest`, `workbox-window`

## Commands

- Run: none (no `start` script in package.json)
- Test: `npm test`
- Build: `npm run build`
- `npm run dev`: runs `vite`
- `npm run preview`: runs `vite preview`
- `npm run typecheck`: runs `tsc --noEmit`
- `npm run lint`: runs `eslint .`
- `npm run format`: runs `prettier --write .`
- `npm run test:watch`: runs `vitest`
- `npm run test:coverage`: runs `vitest run --coverage`
- `npm run e2e`: runs `playwright test`
- `npm run icons`: runs `node scripts/generate-icons.mjs`
- `npm run tunnel`: runs `sh scripts/tunnel.sh`

## Module map

One line per module or folder: its path in backticks, then what it does. Use a folder or a
glob (`lib/*`) to cover a group. The gate flags files a job adds that no line mentions.

- `README.md`: TODO what it does
- `eslint.config.js`: TODO what it does
- `index.html`: TODO what it does
- `package-lock.json`: TODO what it does
- `package.json`: TODO what it does
- `public/`: TODO what it does
- `scripts/`: TODO what it does
- `spec.md`: TODO what it does
- `src/`: TODO what it does
- `tests/`: TODO what it does
- `tsconfig.json`: TODO what it does
- `vite.config.ts`: TODO what it does

## Conventions

- TODO: commit style, branch naming, test layout.
