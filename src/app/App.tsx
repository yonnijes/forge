import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { Database, RotateCcw } from 'lucide-react';
import { initializeDatabase } from '@/data/db';
import { requestStoragePersistence } from '@/lib/storage';
import { Button } from '@/components/ui';
import { ErrorBoundary } from './ErrorBoundary';
import { SettingsProvider } from './SettingsProvider';
import { ToastProvider } from '@/components/Toast';
import { FullScreenLayout, Layout } from './Layout';
import { HomePage } from '@/features/home/HomePage';
import { ExercisesPage } from '@/features/exercises/ExercisesPage';
import { ExerciseDetailPage } from '@/features/exercises/ExerciseDetailPage';
import { ExerciseFormPage } from '@/features/exercises/ExerciseFormPage';
import { RoutinesPage } from '@/features/routines/RoutinesPage';
import { RoutineEditorPage } from '@/features/routines/RoutineEditorPage';
import { WorkoutStartPage } from '@/features/workout/WorkoutStartPage';
import { ActiveSessionPage } from '@/features/workout/ActiveSessionPage';
import { SessionSummaryPage } from '@/features/workout/SessionSummaryPage';
import { HistoryPage } from '@/features/history/HistoryPage';
import { SessionDetailPage } from '@/features/history/SessionDetailPage';
import { SessionEditPage } from '@/features/history/SessionEditPage';
import { GlossaryPage } from '@/features/progress/GlossaryPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { BackupPage } from '@/features/profile/BackupPage';
import { MesocyclesPage } from '@/features/profile/MesocyclesPage';
import { StoragePage } from '@/features/profile/StoragePage';
import { AboutPage } from '@/features/profile/AboutPage';
import { AppleHealthPage } from '@/features/profile/AppleHealthPage';
import { InstallPage } from '@/features/install/InstallPage';

const ProgressPage = lazy(() =>
  import('@/features/progress/ProgressPage').then((module) => ({ default: module.ProgressPage })),
);
const ExerciseProgressPage = lazy(() =>
  import('@/features/progress/ExerciseProgressPage').then((module) => ({
    default: module.ExerciseProgressPage,
  })),
);
const MuscleVolumePage = lazy(() =>
  import('@/features/progress/MuscleVolumePage').then((module) => ({
    default: module.MuscleVolumePage,
  })),
);
const MeasurementsPage = lazy(() =>
  import('@/features/progress/MeasurementsPage').then((module) => ({
    default: module.MeasurementsPage,
  })),
);

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-2xl font-black text-accent-fg">
        F
      </div>
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
    </div>
  );
}

function DatabaseError({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-6">
      <div className="w-full max-w-sm text-center">
        <Database className="mx-auto h-10 w-10 text-danger" />
        <h1 className="mt-4 text-xl font-bold">No pudimos abrir tus datos</h1>
        <p className="mt-2 text-sm text-muted">
          Forge necesita IndexedDB. Revisa que no estés en una ventana privada y que el
          almacenamiento del sitio no esté bloqueado.
        </p>
        <p className="mt-2 text-xs text-muted">{message}</p>
        <Button variant="primary" className="mt-5 w-full" onClick={() => window.location.reload()}>
          <RotateCcw className="h-4 w-4" />
          Reintentar
        </Button>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
    </div>
  );
}

export function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(() => {
        if (cancelled) return;
        setStatus('ready');
        void requestStoragePersistence();
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMessage(error instanceof Error ? error.message : 'Error desconocido');
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === 'loading') return <Splash />;
  if (status === 'error') return <DatabaseError message={message} />;

  return (
    <ErrorBoundary>
      <SettingsProvider>
        <ToastProvider>
          <BrowserRouter>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<HomePage />} />
                  <Route path="routines" element={<RoutinesPage />} />
                  <Route path="routines/new" element={<RoutineEditorPage />} />
                  <Route path="routines/:id/edit" element={<RoutineEditorPage />} />
                  <Route path="exercises" element={<ExercisesPage />} />
                  <Route path="exercises/new" element={<ExerciseFormPage />} />
                  <Route path="exercises/:id" element={<ExerciseDetailPage />} />
                  <Route path="exercises/:id/edit" element={<ExerciseFormPage />} />
                  <Route path="workout" element={<WorkoutStartPage />} />
                  <Route path="history" element={<HistoryPage />} />
                  <Route path="history/:id" element={<SessionDetailPage />} />
                  <Route path="history/:id/edit" element={<SessionEditPage />} />
                  <Route path="progress" element={<ProgressPage />} />
                  <Route path="progress/exercise/:id" element={<ExerciseProgressPage />} />
                  <Route path="progress/volume" element={<MuscleVolumePage />} />
                  <Route path="measurements" element={<MeasurementsPage />} />
                  <Route path="glossary" element={<GlossaryPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="profile/backup" element={<BackupPage />} />
                  <Route path="profile/mesocycles" element={<MesocyclesPage />} />
                  <Route path="profile/storage" element={<StoragePage />} />
                  <Route path="profile/about" element={<AboutPage />} />
                  <Route path="profile/health" element={<AppleHealthPage />} />
                  <Route path="install" element={<InstallPage />} />
                </Route>
                <Route element={<FullScreenLayout />}>
                  <Route path="workout/active/:sessionId" element={<ActiveSessionPage />} />
                  <Route path="workout/summary/:sessionId" element={<SessionSummaryPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </SettingsProvider>
    </ErrorBoundary>
  );
}
