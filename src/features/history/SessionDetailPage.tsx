import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Dumbbell,
  HeartPulse,
  Pencil,
  Sparkles,
  StickyNote,
  Trash2,
  Trophy,
} from 'lucide-react';
import { deleteSession, getSessionBundle } from '@/data/repositories/sessions';
import { sessionSummary } from '@/data/repositories/stats';
import { listBodyMetrics } from '@/data/repositories/bodyMetrics';
import { getMesocycle } from '@/data/repositories/mesocycles';
import { useSettings } from '@/app/SettingsProvider';
import { AnalyzeWithAiSheet } from '@/components/AnalyzeWithAiSheet';
import { ConfirmDialog } from '@/components/Sheet';
import { buildSessionDigest, personalContextFrom } from '@/lib/llm/digests';
import { buildSessionPrompt } from '@/lib/llm/prompts';
import { useToast } from '@/components/Toast';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';
import { formatDateHuman, formatDurationHuman } from '@/domain/dates';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { aggregateMuscleSets, type MuscleSetEntry } from '@/domain/effective-sets';
import { formatVolume } from '@/domain/units';
import { heartRateSummary } from '@/domain/heart-rate';
import { formatRecordValue, formatSetValues, muscleSetsText, percentText } from '@/lib/display';
import { muscleLabels, recordLabels } from '@/i18n/es';
import { cn } from '@/lib/cn';

export function SessionDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [analysisPrompt, setAnalysisPrompt] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const [bundle, summary, bodyMetrics] = await Promise.all([
      getSessionBundle(id),
      sessionSummary(id),
      listBodyMetrics(),
    ]);
    if (!bundle) return null;
    const mesocycle = bundle.session.mesocycleId
      ? await getMesocycle(bundle.session.mesocycleId)
      : undefined;
    return { bundle, summary, mesocycle, bodyMetrics };
  }, [id]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { bundle, summary, mesocycle, bodyMetrics } = data;
  const { session } = bundle;
  const week =
    mesocycle && session.weekIndex != null ? mesocycle.weeks[session.weekIndex] : undefined;
  const hr = heartRateSummary(session.avgHeartRate, settings);

  const exerciseSnapshots = new Map(
    bundle.exercises.map((exercise) => [exercise.id, exercise.exerciseSnapshot]),
  );
  const muscleEntries: MuscleSetEntry[] = bundle.sets
    .filter((set) => set.sessionId === session.id)
    .flatMap((set) => {
      const snapshot = exerciseSnapshots.get(set.sessionExerciseId);
      return snapshot ? [{ set, snapshot }] : [];
    });
  const muscleTotals = aggregateMuscleSets(
    muscleEntries,
    settings.effectiveSetMaxRir,
    settings.secondaryMuscleWeight,
  );
  const muscleRows = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    value: muscleTotals[muscle],
  }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value);

  const openAnalysis = () => {
    const digest = buildSessionDigest({
      session,
      mesocycleWeek: mesocycle && week ? { week, totalWeeks: mesocycle.weeks.length } : undefined,
      exercises: bundle.exercises
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((exercise) => ({
          name: exercise.exerciseSnapshot.name,
          trackingType: exercise.exerciseSnapshot.trackingType,
          primaryMuscles: exercise.exerciseSnapshot.primaryMuscles,
          secondaryMuscles: exercise.exerciseSnapshot.secondaryMuscles,
          planned: exercise.planned,
          notes: exercise.notes,
          sets: bundle.sets
            .filter((set) => set.sessionId === session.id && set.sessionExerciseId === exercise.id)
            .sort((a, b) => a.order - b.order),
        })),
      summary: { volumeKg: summary.volumeKg, sets: summary.sets, reps: summary.reps },
      muscleTotals,
      records: summary.records.map(({ exerciseName, type, value }) => ({
        exerciseName,
        type,
        value,
      })),
      personal: personalContextFrom(settings, bodyMetrics),
    });
    setAnalysisPrompt(buildSessionPrompt(digest));
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteSession(session.id);
      toast.show('Sesión eliminada. Los récords se recalcularon.', { tone: 'success' });
      navigate('/history', { replace: true });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo eliminar.', {
        tone: 'danger',
      });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={session.routineNameSnapshot ?? 'Sesión libre'}
        subtitle={formatDateHuman(session.localDate, "EEEE d 'de' MMMM 'de' yyyy")}
        back={() => navigate(-1)}
        action={
          session.status === 'in_progress' ? (
            <Link to={`/workout/active/${session.id}`} className={buttonClass('primary', 'sm')}>
              Continuar
            </Link>
          ) : (
            <Link to={`/history/${session.id}/edit`} className={buttonClass('secondary', 'sm')}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Link>
          )
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Badge tone={session.status === 'incomplete' ? 'warning' : 'success'}>
          {session.status === 'incomplete'
            ? 'Incompleta'
            : session.status === 'in_progress'
              ? 'En curso'
              : 'Completada'}
        </Badge>
        {week && (
          <Badge tone={week.type === 'deload' ? 'info' : 'accent'}>
            Semana {week.index + 1} ·{' '}
            {week.type === 'deload'
              ? 'descarga'
              : week.type === 'intensification'
                ? 'intensificación'
                : 'acumulación'}
          </Badge>
        )}
        {session.routineNameSnapshot && <Badge tone="neutral">{session.routineNameSnapshot}</Badge>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Duración"
          value={session.durationSeconds ? formatDurationHuman(session.durationSeconds) : '—'}
          hint="total"
        />
        <Stat label="Volumen" value={formatVolume(summary.volumeKg, settings.units)} hint="kg × reps" />
        <Stat label="Series" value={summary.sets} hint={`${summary.reps} reps`} />
      </div>

      <Button variant="secondary" className="mt-3 w-full" onClick={openAnalysis}>
        <Sparkles className="h-4 w-4 text-accent" />
        Analizar sesión con IA
      </Button>

      {muscleRows.length > 0 && (
        <Card className="mt-3">
          <div className="mb-2 flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-accent" />
            <p className="text-sm font-bold">Series efectivas por grupo</p>
          </div>
          <ul className="divide-y divide-border">
            {muscleRows.map((row) => (
              <li key={row.muscle} className="flex items-center justify-between gap-2 py-2 text-xs">
                <span className="min-w-0 truncate font-medium">{muscleLabels[row.muscle]}</span>
                <span className="shrink-0 tabular font-semibold text-muted">
                  {muscleSetsText(row.value)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Una serie efectiva es una serie completada que no es calentamiento y que queda dentro
            del umbral de RIR configurado ({settings.effectiveSetMaxRir}). Los músculos secundarios
            suman {Math.round(settings.secondaryMuscleWeight * 100)} % de serie.
          </p>
        </Card>
      )}

      {(session.avgHeartRate != null || session.maxHeartRate != null) && (
        <Card className="mt-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-danger" />
            <p className="text-sm font-bold">Intensidad cardiovascular</p>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="tabular text-lg font-bold">
                {session.avgHeartRate != null ? `${session.avgHeartRate} ppm` : '—'}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-muted">FC promedio</p>
            </div>
            <div>
              <p className="tabular text-lg font-bold">
                {session.maxHeartRate != null ? `${session.maxHeartRate} ppm` : '—'}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-muted">FC máxima</p>
            </div>
            <div>
              <p className="tabular text-lg font-bold">{percentText(hr.percent)}</p>
              <p className="text-[10px] uppercase tracking-wide text-muted">{hr.zone?.label ?? '%FC'}</p>
            </div>
          </div>
          {hr.maxHr && (
            <p className="mt-2 text-[11px] text-muted">
              FC máxima estimada: {Math.round(hr.maxHr)} ppm
              {settings.birthDate ? ' (fórmula de Tanaka)' : ' (configúrala en Perfil)'}.
            </p>
          )}
        </Card>
      )}

      {summary.records.length > 0 && (
        <Card className="mt-3">
          <div className="mb-2 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-accent" />
            <p className="text-sm font-bold">Récords logrados</p>
          </div>
          <ul className="divide-y divide-border">
            {summary.records.map((record) => (
              <li key={record.id}>
                <Link
                  to={`/progress/exercise/${record.exerciseId}`}
                  className="flex items-center gap-2 py-2 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{record.exerciseName}</span>
                  <span className="text-muted">{recordLabels[record.type]}</span>
                  <span className="tabular font-bold">
                    {formatRecordValue(record.type, record.value, settings.units)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Ejercicios</h2>
        {bundle.exercises.length === 0 ? (
          <Card muted>
            <p className="text-xs text-muted">Esta sesión no tiene ejercicios registrados.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {bundle.exercises.map((exercise) => {
              const sets = bundle.sets
                .filter((set) => set.sessionExerciseId === exercise.id)
                .sort((a, b) => a.order - b.order);
              const completed = sets.filter((set) => set.completed);
              return (
                <Card key={exercise.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/exercises/${exercise.exerciseId}`}
                      className="min-w-0 flex-1"
                    >
                      <p className="truncate text-sm font-bold">
                        {exercise.exerciseSnapshot.name}
                      </p>
                      <p className="text-xs text-muted">
                        {completed.length} de {sets.length} series completadas
                      </p>
                    </Link>
                    {exercise.planned.supersetGroup && (
                      <Badge tone="accent">Súper {exercise.planned.supersetGroup}</Badge>
                    )}
                  </div>
                  {exercise.notes && (
                    <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-surface-2 px-2 py-1.5 text-[11px] text-muted">
                      <StickyNote className="mt-0.5 h-3 w-3 shrink-0" />
                      {exercise.notes}
                    </p>
                  )}
                  <ul className="mt-2 space-y-1">
                    {sets.map((set, index) => (
                      <li
                        key={set.id}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg px-1 py-1 text-xs',
                          !set.completed && 'opacity-50',
                        )}
                      >
                        <span className="text-muted">
                          Serie {index + 1}
                          {set.kind === 'warmup' ? ' · calentamiento' : ''}
                        </span>
                        <span className="tabular font-semibold">
                          {formatSetValues(set, settings.units)}
                          {!set.completed ? ' (sin completar)' : ''}
                        </span>
                        {(set.prTypes?.length ?? 0) > 0 && <Trophy className="h-3 w-3 text-accent" />}
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {session.notes && (
        <Card muted className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Notas de sesión</p>
          <p className="mt-1 text-sm leading-relaxed">{session.notes}</p>
        </Card>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link to={`/history/${session.id}/edit`} className={buttonClass('secondary', 'md')}>
          <Pencil className="h-4 w-4" />
          Editar sesión
        </Link>
        <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="h-4 w-4 text-danger" />
          Eliminar
        </Button>
      </div>
      <p className="mt-2 flex items-center justify-center gap-2 text-[11px] text-muted">
        <CalendarDays className="h-3 w-3" />
        {formatDateHuman(session.localDate)}
        <Clock className="ml-2 h-3 w-3" />
        {formatDurationHuman(session.durationSeconds ?? 0)}
      </p>

      <AnalyzeWithAiSheet
        open={analysisPrompt != null}
        onClose={() => setAnalysisPrompt(null)}
        title="Analizar sesión con IA"
        prompt={analysisPrompt ?? ''}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="Eliminar sesión"
        message="Se eliminarán la sesión y sus series, y se recalcularán los récords. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}
