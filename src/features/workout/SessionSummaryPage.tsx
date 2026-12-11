import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Dumbbell, Home, Trophy, TrendingUp } from 'lucide-react';
import { getSessionBundle } from '@/data/repositories/sessions';
import { sessionSummary } from '@/data/repositories/stats';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { useSettings } from '@/app/SettingsProvider';
import { Badge, Button, Card, PageHeader, Spinner, Stat, buttonClass } from '@/components/ui';
import { formatDateHuman, formatDurationHuman } from '@/domain/dates';
import { formatVolume } from '@/domain/units';
import { formatRecordValue, formatSetValues } from '@/lib/display';
import { recordLabels } from '@/i18n/es';

export function SessionSummaryPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const { settings } = useSettings();

  const data = useLiveQuery(async () => {
    const [bundle, summary, mesocycle] = await Promise.all([
      getSessionBundle(sessionId),
      sessionSummary(sessionId),
      getActiveMesocycle(),
    ]);
    return { bundle, summary, mesocycle };
  }, [sessionId]);

  if (!data?.bundle) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { bundle, summary, mesocycle } = data;
  const { session } = bundle;
  const week =
    mesocycle && session.weekIndex != null ? mesocycle.weeks[session.weekIndex] : undefined;
  const completedExercises = bundle.exercises.filter((exercise) =>
    bundle.sets.some((set) => set.sessionExerciseId === exercise.id && set.completed),
  );

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-10">
      <PageHeader
        large
        title={session.status === 'incomplete' ? 'Sesión guardada' : 'Entrenamiento completado'}
        subtitle={`${session.routineNameSnapshot ?? 'Sesión libre'} · ${formatDateHuman(session.localDate)}`}
      />

      <Card className="border-success/40 bg-success/10 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <p className="mt-2 text-sm font-semibold">
          {session.status === 'incomplete'
            ? 'Guardaste la sesión como incompleta. Lo registrado queda en tu historial.'
            : 'Buen trabajo. Cada serie registrada cuenta.'}
        </p>
        {session.status === 'incomplete' && (
          <Badge tone="warning" className="mt-2">
            Incompleta
          </Badge>
        )}
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat
          label="Duración"
          value={session.durationSeconds ? formatDurationHuman(session.durationSeconds) : '—'}
          hint="total"
        />
        <Stat label="Volumen" value={formatVolume(summary.volumeKg, settings.units)} hint="kg × reps" />
        <Stat label="Series" value={summary.sets} hint={`${summary.reps} reps`} />
      </div>

      {week && (
        <Card className="mt-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-accent" />
            <p className="text-xs font-semibold">
              Semana {week.index + 1}: {week.type === 'deload' ? 'descarga' : week.type === 'intensification' ? 'intensificación' : 'acumulación'}
            </p>
          </div>
        </Card>
      )}

      {summary.records.length > 0 && (
        <section className="mt-4">
          <div className="mb-2 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              Récords logrados
            </h2>
          </div>
          <Card className="divide-y divide-border p-0">
            {summary.records.map((record) => (
              <Link
                key={record.id}
                to={`/progress/exercise/${record.exerciseId}`}
                className="flex items-center gap-3 px-4 py-3"
              >
                <Trophy className="h-4 w-4 shrink-0 text-accent" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{record.exerciseName}</p>
                  <p className="text-xs text-muted">{recordLabels[record.type]}</p>
                </div>
                <p className="tabular text-sm font-bold">
                  {formatRecordValue(record.type, record.value, settings.units)}
                </p>
              </Link>
            ))}
          </Card>
        </section>
      )}

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">
          Ejercicios ({completedExercises.length}/{bundle.exercises.length})
        </h2>
        <div className="space-y-2">
          {bundle.exercises.map((exercise) => {
            const sets = bundle.sets
              .filter((set) => set.sessionExerciseId === exercise.id)
              .sort((a, b) => a.order - b.order);
            const completed = sets.filter((set) => set.completed);
            if (completed.length === 0) return null;
            return (
              <Card key={exercise.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {exercise.exerciseSnapshot.name}
                    </p>
                    <p className="text-xs text-muted">
                      {completed.length} de {sets.length} series
                    </p>
                  </div>
                  <Dumbbell className="h-4 w-4 text-muted" />
                </div>
                <ul className="mt-2 space-y-1">
                  {completed.map((set) => (
                    <li key={set.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted">Serie {set.order + 1}</span>
                      <span className="tabular font-semibold">
                        {formatSetValues(set, settings.units)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </section>

      {session.notes && (
        <Card muted className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Notas</p>
          <p className="mt-1 text-sm">{session.notes}</p>
        </Card>
      )}

      <div className="mt-5 space-y-2">
        <Button variant="primary" size="lg" className="w-full" onClick={() => navigate('/')}>
          <Home className="h-4 w-4" />
          Volver al inicio
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Link to={`/history/${session.id}`} className={buttonClass('secondary', 'md')}>
            Ver detalle
          </Link>
          <Link to="/history" className={buttonClass('secondary', 'md')}>
            <Clock className="h-4 w-4" />
            Historial
          </Link>
        </div>
      </div>
    </div>
  );
}
