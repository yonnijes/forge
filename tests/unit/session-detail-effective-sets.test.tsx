import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SessionDetailPage } from '@/features/history/SessionDetailPage';
import { ToastProvider } from '@/components/Toast';
import { defaultSettings } from '@/domain/constants';
import type { MuscleGroup, Session, SessionExercise, SetEntry, Settings } from '@/domain/types';
import type { SessionBundle } from '@/data/repositories/sessions';
import type { SessionSummaryView } from '@/data/repositories/stats';

const mocks = vi.hoisted(() => ({
  bundle: null as SessionBundle | null,
  summary: null as SessionSummaryView | null,
  settings: null as Settings | null,
}));

vi.mock('@/app/SettingsProvider', () => ({
  useSettings: () => ({ settings: mocks.settings, updateSettings: async () => undefined }),
}));

vi.mock('@/data/repositories/sessions', () => ({
  getSessionBundle: async () => mocks.bundle,
  deleteSession: async () => undefined,
}));

vi.mock('@/data/repositories/stats', () => ({
  sessionSummary: async () => mocks.summary,
}));

vi.mock('@/data/repositories/mesocycles', () => ({
  getMesocycle: async () => undefined,
}));

const SESSION_ID = 'session-detail-1';
const OTHER_SESSION_ID = 'session-detail-2';
const LOCAL_DATE = '2026-01-05';

function makeSession(patch: Partial<Session> = {}): Session {
  return {
    id: SESSION_ID,
    status: 'completed',
    startedAt: `${LOCAL_DATE}T10:00:00.000Z`,
    endedAt: `${LOCAL_DATE}T11:00:00.000Z`,
    durationSeconds: 3600,
    localDate: LOCAL_DATE,
    routineNameSnapshot: 'Empuje',
    createdAt: `${LOCAL_DATE}T10:00:00.000Z`,
    updatedAt: `${LOCAL_DATE}T11:00:00.000Z`,
    ...patch,
  };
}

function makeExercise(args: {
  id: string;
  name: string;
  primary: MuscleGroup[];
  secondary?: MuscleGroup[];
  order?: number;
}): SessionExercise {
  return {
    id: args.id,
    sessionId: SESSION_ID,
    exerciseId: `${args.id}-catalog`,
    exerciseSnapshot: {
      name: args.name,
      primaryMuscles: args.primary,
      secondaryMuscles: args.secondary ?? [],
      trackingType: 'weight_reps',
      equipment: ['barbell'],
    },
    planned: { sets: 1, restSeconds: 60 },
    order: args.order ?? 0,
  };
}

function makeSet(id: string, exercise: SessionExercise, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id,
    sessionExerciseId: exercise.id,
    sessionId: exercise.sessionId,
    exerciseId: exercise.exerciseId,
    trackingType: 'weight_reps',
    order: 0,
    kind: 'normal',
    weightKg: 50,
    reps: 10,
    completed: true,
    volumeKg: 500,
    localDate: LOCAL_DATE,
    ...patch,
  };
}

function setSettings(patch: Partial<Settings> = {}): void {
  mocks.settings = {
    ...defaultSettings(),
    effectiveSetMaxRir: 3,
    secondaryMuscleWeight: 0.5,
    ...patch,
  };
}

function setData(bundle: SessionBundle, summary: Partial<SessionSummaryView> = {}): void {
  mocks.bundle = bundle;
  mocks.summary = {
    volumeKg: 0,
    sets: 0,
    reps: 0,
    durationSeconds: 0,
    records: [],
    ...summary,
  };
}

function renderDetail() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/history/${SESSION_ID}`]}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

function effectiveSetsCard(): HTMLElement {
  const heading = screen.getByText('Series efectivas por grupo');
  const card = heading.closest('.rounded-2xl');
  if (!(card instanceof HTMLElement)) throw new Error('No se encontró la card de series efectivas');
  return card;
}

function muscleRows(): HTMLElement[] {
  return within(effectiveSetsCard()).getAllByRole('listitem');
}

function rowTexts(rows: HTMLElement[]): string[] {
  return rows.map((row) => {
    const [label, value] = row.querySelectorAll('span');
    return `${label?.textContent ?? ''} ${value?.textContent ?? ''}`;
  });
}

beforeEach(() => {
  setSettings();
  mocks.bundle = null;
  mocks.summary = null;
});

describe('SessionDetailPage: series efectivas por grupo', () => {
  it('AC-1: lista solo los grupos con crédito, de mayor a menor y con un decimal', async () => {
    const chest = makeExercise({
      id: 'ex-chest',
      name: 'Press banca',
      primary: ['chest'],
      secondary: ['triceps'],
      order: 0,
    });
    const back = makeExercise({
      id: 'ex-back',
      name: 'Remo',
      primary: ['lats'],
      secondary: ['biceps'],
      order: 1,
    });
    const quads = makeExercise({
      id: 'ex-quads',
      name: 'Sentadilla',
      primary: ['quads'],
      order: 2,
    });
    setData(
      {
        session: makeSession(),
        exercises: [chest, back, quads],
        sets: [
          makeSet('set-chest-1', chest),
          makeSet('set-chest-2', chest, { order: 1 }),
          makeSet('set-back-1', back),
          makeSet('set-quads-warmup', quads, { kind: 'warmup' }),
        ],
      },
      { sets: 3, reps: 30 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    expect(rowTexts(muscleRows())).toEqual([
      'Pecho 2 series',
      'Dorsales 1 series',
      'Tríceps 1 series',
      'Bíceps 0,5 series',
    ]);
  });

  it('AC-2: aplica el umbral de RIR y el peso de músculos secundarios configurados', async () => {
    setSettings({ effectiveSetMaxRir: 3, secondaryMuscleWeight: 0.25 });
    const press = makeExercise({
      id: 'ex-press',
      name: 'Press banca',
      primary: ['chest'],
      secondary: ['triceps'],
    });
    setData(
      {
        session: makeSession(),
        exercises: [press],
        sets: [
          makeSet('set-rir-ok', press, { rir: 3 }),
          makeSet('set-rir-high', press, { rir: 4 }),
          makeSet('set-no-rir', press),
          makeSet('set-warmup', press, { kind: 'warmup', rir: 1 }),
          makeSet('set-incomplete', press, { completed: false, rir: 1 }),
        ],
      },
      { sets: 2, reps: 20 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    expect(rowTexts(muscleRows())).toEqual(['Pecho 2 series', 'Tríceps 0,5 series']);
  });

  it('AC-3: ignora las series de otra sesión y las series huérfanas', async () => {
    const press = makeExercise({
      id: 'ex-press',
      name: 'Press banca',
      primary: ['chest'],
    });
    setData(
      {
        session: makeSession(),
        exercises: [press],
        sets: [
          makeSet('set-own', press),
          makeSet('set-foreign', press, { sessionId: OTHER_SESSION_ID }),
          makeSet('set-orphan', press, { sessionExerciseId: 'missing-exercise' }),
        ],
      },
      { sets: 1, reps: 10 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    expect(rowTexts(muscleRows())).toEqual(['Pecho 1 series']);
  });

  it('AC-4: no renderiza la card cuando no hay series efectivas', async () => {
    const press = makeExercise({
      id: 'ex-press',
      name: 'Press banca',
      primary: ['chest'],
    });
    setData(
      {
        session: makeSession(),
        exercises: [press],
        sets: [
          makeSet('set-warmup', press, { kind: 'warmup' }),
          makeSet('set-incomplete', press, { completed: false }),
        ],
      },
      { sets: 0 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    expect(screen.queryByText('Series efectivas por grupo')).not.toBeInTheDocument();
  });

  it('AC-4: en una sesión incompleta solo suman las series completadas', async () => {
    const press = makeExercise({
      id: 'ex-press',
      name: 'Press banca',
      primary: ['chest'],
    });
    setData(
      {
        session: makeSession({ status: 'incomplete' }),
        exercises: [press],
        sets: [makeSet('set-done', press), makeSet('set-pending', press, { completed: false })],
      },
      { sets: 1, reps: 10 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    expect(rowTexts(muscleRows())).toEqual(['Pecho 1 series']);
    expect(screen.getByText('Incompleta')).toBeInTheDocument();
  });

  it('AC-5: mantiene el Stat Series con el total del resumen', async () => {
    const press = makeExercise({
      id: 'ex-press',
      name: 'Press banca',
      primary: ['chest'],
    });
    setData(
      {
        session: makeSession(),
        exercises: [press],
        sets: [makeSet('set-1', press)],
      },
      { sets: 9, reps: 90 },
    );

    renderDetail();
    await screen.findByText('Press banca');

    const stat = screen.getByText('Series').parentElement;
    expect(stat).not.toBeNull();
    expect(within(stat as HTMLElement).getByText('9')).toBeInTheDocument();
    expect(within(stat as HTMLElement).getByText('90 reps')).toBeInTheDocument();
  });
});
