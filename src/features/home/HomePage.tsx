import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Play,
  Plus,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { getSettings, latestBodyweightKg } from '@/data/db';
import { listRoutines } from '@/data/repositories/routines';
import {
  getActiveSession,
  listSessions,
  sessionTotalsForIds,
  startSession,
} from '@/data/repositories/sessions';
import {
  muscleSetsForRange,
  recentRecords,
  weeklyAggregates,
  weeklyCompletions,
} from '@/data/repositories/stats';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { getMesocycleWeek, phaseText } from '@/domain/mesocycle';
import { rangeStatus } from '@/domain/effective-sets';
import {
  daysBetweenLocal,
  formatDateHuman,
  formatDurationHuman,
  localISODate,
  relativeDayLabel,
  weekRange,
} from '@/domain/dates';
import { formatVolume, formatWeight } from '@/domain/units';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { useSettings } from '@/app/SettingsProvider';
import { useToast } from '@/components/Toast';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Stat,
  buttonClass,
} from '@/components/ui';
import { InstallBanner } from '@/components/InstallGuide';
import { formatRecordValue } from '@/lib/display';
import { muscleLabels, recordLabels, weekdayLabels } from '@/i18n/es';
import { unlockAudio } from '@/lib/audio';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export function HomePage() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const toast = useToast();

  const data = useLiveQuery(async () => {
    const currentSettings = await getSettings();
    const week = weekRange(new Date(), currentSettings.weekStartsOn);
    const from = localISODate(week.start);
    const to = localISODate(week.end);
    const [routines, active, aggregates, muscles, records, meso, recent] = await Promise.all([
      listRoutines(),
      getActiveSession(),
      weeklyAggregates([{ start: from, end: to }]),
      muscleSetsForRange(from, to, currentSettings),
      recentRecords(30, 5),
      getActiveMesocycle(),
      listSessions({ limit: 8 }),
    ]);
    const completions = await weeklyCompletions(
      [{ start: from, end: to }],
      routines,
      currentSettings.weekStartsOn,
    );
    const totals = await sessionTotalsForIds(recent.map((session) => session.id));
    const lastWorkout = recent.find((session) => session.status !== 'in_progress');
    const latestWeight = await latestBodyweightKg();
    return {
      settings: currentSettings,
      week,
      routines,
      active,
      weekAggregate: aggregates[0],
      planned: completions[0]?.planned ?? 0,
      muscles: muscles.totals,
      records,
      meso,
      recent,
      totals,
      lastWorkout,
      latestWeight,
    };
  }, []);

  if (!data) {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
      </div>
    );
  }

  const {
    week,
    routines,
    active,
    weekAggregate,
    planned,
    muscles,
    records,
    meso,
    totals,
    lastWorkout,
    latestWeight,
  } = data;
  const currentWeek = meso ? getMesocycleWeek(meso, new Date()) : null;
  const completed = weekAggregate?.sessions ?? 0;
  const timeSeconds = weekAggregate?.durationSeconds ?? 0;
  const volumeKg = weekAggregate?.volumeKg ?? 0;
  const muscleTop = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    value: muscles[muscle],
    target: meso?.volumeTargets[muscle],
  }))
    .filter((entry) => entry.value > 0 || entry.target)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const lastTotals = lastWorkout ? totals.get(lastWorkout.id) : undefined;
  const backupDays = settings.lastBackupAt
    ? daysBetweenLocal(new Date(), settings.lastBackupAt.slice(0, 10))
    : undefined;
  const backupOverdue =
    data.recent.length > 0 &&
    (backupDays == null || backupDays > settings.backupReminderDays);

  const begin = async (routineId?: string) => {
    try {
      unlockAudio();
      const sessionId = await startSession({ routineId, mesocycle: meso ?? null });
      navigate(`/workout/active/${sessionId}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo iniciar la sesión.', {
        tone: 'danger',
      });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        large
        title={greeting()}
        subtitle={
          <span className="capitalize">
            {formatDateHuman(new Date(), "EEEE d 'de' MMMM")}
            {latestWeight ? ` · ${formatWeight(latestWeight, settings.units)}` : ''}
          </span>
        }
      />

      <InstallBanner />

      {active && (
        <Card className="border-accent/50 bg-accent/10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-fg">
              <Play className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Entrenamiento en curso</p>
              <p className="truncate text-xs text-muted">
                {active.session.routineNameSnapshot ?? 'Sesión libre'} ·{' '}
                {formatDurationHuman(
                  (Date.now() - new Date(active.session.startedAt).getTime()) / 1000,
                )}{' '}
                transcurridos
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => navigate(`/workout/active/${active.session.id}`)}>
              Continuar
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Semana actual</p>
            <p className="mt-0.5 text-sm font-semibold capitalize">
              {formatDateHuman(week.start, 'd MMM')} – {formatDateHuman(week.end, 'd MMM')}
            </p>
          </div>
          <Badge tone={completed >= planned && planned > 0 ? 'success' : 'neutral'}>
            <CalendarDays className="h-3 w-3" />
            {completed}/{planned || '—'}
          </Badge>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Sesiones" value={completed} hint={`${planned} planificadas`} />
          <Stat
            label="Tiempo"
            value={timeSeconds > 0 ? formatDurationHuman(timeSeconds) : '—'}
            hint="esta semana"
          />
          <Stat label="Volumen" value={formatVolume(volumeKg, settings.units)} hint="kg × reps" />
        </div>
        <div className="mt-3">
          <ProgressBar value={completed} max={Math.max(planned, completed, 1)} />
          <p className="mt-2 text-xs text-muted">
            {planned === 0
              ? 'Asigna rutinas a días de la semana para ver tu plan.'
              : completed >= planned
                ? 'Semana completa. Buen trabajo.'
                : `Te faltan ${planned - completed} sesiones para cumplir el plan.`}
          </p>
        </div>
        {muscleTop.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Series efectivas por grupo
            </p>
            <div className="mt-2 space-y-2">
              {muscleTop.map((entry) => {
                const status = rangeStatus(entry.value, entry.target);
                return (
                  <div key={entry.muscle} className="flex items-center gap-2 text-xs">
                    <span className="w-32 shrink-0 truncate">{muscleLabels[entry.muscle]}</span>
                    <div className="flex-1">
                      <ProgressBar
                        value={entry.value}
                        max={entry.target?.max ?? Math.max(entry.value, 10)}
                        tone={status === 'low' ? 'warning' : status === 'high' ? 'danger' : 'success'}
                        className="h-1.5"
                      />
                    </div>
                    <span className="w-14 shrink-0 text-right tabular text-muted">
                      {entry.value.toFixed(1)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {currentWeek && (
        <Link to="/progress" className="block">
          <Card className="pressable">
            <div className="flex items-start gap-3">
              <Flame className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge tone={currentWeek.type === 'deload' ? 'info' : 'accent'}>
                    {currentWeek.type === 'deload'
                      ? 'Descarga planificada'
                      : currentWeek.type === 'intensification'
                        ? 'Intensificación'
                        : 'Acumulación'}
                  </Badge>
                  <span className="text-[11px] text-muted">
                    Semana {currentWeek.index + 1} de {meso?.weeks.length}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-snug">{phaseText(currentWeek)}</p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted" />
            </div>
          </Card>
        </Link>
      )}

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          type="button"
          onClick={() => void begin()}
          className={buttonClass('primary', 'lg', 'w-full')}
        >
          <Play className="h-5 w-5" />
          Iniciar entrenamiento
        </button>
        <Link
          to="/workout"
          className={buttonClass('secondary', 'lg')}
          aria-label="Elegir rutina o sesión libre"
        >
          <Dumbbell className="h-5 w-5" />
        </Link>
      </div>

      <SectionTitle
        action={
          <Link to="/routines" className="text-xs font-semibold text-accent">
            Ver todas
          </Link>
        }
      >
        Rutinas
      </SectionTitle>
      {routines.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-7 w-7" />}
          title="Aún no tienes rutinas"
          description="Crea tu primera rutina y empieza a registrar series. También puedes entrenar en modo libre."
          action={
            <Link to="/routines/new" className={buttonClass('primary', 'md')}>
              <Plus className="h-4 w-4" />
              Crear rutina
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {routines.slice(0, 3).map((routine) => (
            <Card key={routine.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <Link to={`/routines/${routine.id}/edit`} className="block">
                  <p className="truncate text-sm font-bold">{routine.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {routine.items.length} ejercicios
                    {routine.weekdays.length > 0
                      ? ` · ${routine.weekdays.map((day) => weekdayLabels[day]).join(', ')}`
                      : ''}
                  </p>
                </Link>
              </div>
              <Button
                size="icon"
                variant="primary"
                aria-label={`Iniciar ${routine.name}`}
                onClick={() => void begin(routine.id)}
              >
                <Play className="h-4 w-4" />
              </Button>
            </Card>
          ))}
        </div>
      )}

      {lastWorkout && (
        <>
          <SectionTitle
            action={
              <Link to="/history" className="text-xs font-semibold text-accent">
                Historial
              </Link>
            }
          >
            Último entrenamiento
          </SectionTitle>
          <Link to={`/history/${lastWorkout.id}`} className="block">
            <Card className="pressable">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">
                    {lastWorkout.routineNameSnapshot ?? 'Sesión libre'}
                  </p>
                  <p className="text-xs text-muted">{relativeDayLabel(lastWorkout.localDate)}</p>
                </div>
                {lastWorkout.status === 'incomplete' && <Badge tone="warning">Incompleta</Badge>}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="tabular text-base font-bold">
                    {lastWorkout.durationSeconds
                      ? formatDurationHuman(lastWorkout.durationSeconds)
                      : '—'}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Duración</p>
                </div>
                <div>
                  <p className="tabular text-base font-bold">
                    {formatVolume(lastTotals?.volumeKg ?? 0, settings.units)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Volumen</p>
                </div>
                <div>
                  <p className="tabular text-base font-bold">{lastTotals?.sets ?? 0}</p>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Series</p>
                </div>
              </div>
            </Card>
          </Link>
        </>
      )}

      {records.length > 0 && (
        <>
          <SectionTitle
            action={
              <Link to="/progress" className="text-xs font-semibold text-accent">
                Ver progreso
              </Link>
            }
          >
            Récords recientes
          </SectionTitle>
          <Card className="divide-y divide-border p-0">
            {records.map((record) => (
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
                <div className="text-right">
                  <p className="tabular text-sm font-bold">
                    {formatRecordValue(record.type, record.value, settings.units)}
                  </p>
                  <p className="text-[10px] text-muted">{relativeDayLabel(record.achievedAt)}</p>
                </div>
              </Link>
            ))}
          </Card>
        </>
      )}

      {backupOverdue && (
        <Link to="/profile/backup" className="block">
          <Card className="border-warning/40 bg-warning/5">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 shrink-0 text-warning" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">Respalda tus datos</p>
                <p className="text-xs text-muted">
                  {backupDays == null
                    ? 'Todavía no has exportado un respaldo.'
                    : `Han pasado ${backupDays} días desde tu último respaldo.`}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted" />
            </div>
          </Card>
        </Link>
      )}

      <div className="flex items-center justify-center gap-4 pb-4 pt-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" /> 100 % local
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldAlert className="h-3 w-3" /> Sin cuentas ni nube
        </span>
      </div>
    </div>
  );
}
