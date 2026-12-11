import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Clock, Dumbbell, Flame, Play, Plus, Zap } from 'lucide-react';
import {
  getActiveSession,
  startSession,
} from '@/data/repositories/sessions';
import { listRoutines } from '@/data/repositories/routines';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { getSettings } from '@/data/db';
import { getMesocycleWeek, phaseText } from '@/domain/mesocycle';
import { localISODate } from '@/domain/dates';
import { weekdayLabels } from '@/i18n/es';
import { useToast } from '@/components/Toast';
import { useSettings } from '@/app/SettingsProvider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  Spinner,
  buttonClass,
} from '@/components/ui';
import { unlockAudio } from '@/lib/audio';
import { formatDurationHuman } from '@/domain/dates';

export function WorkoutStartPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();

  const data = useLiveQuery(async () => {
    const [routines, active, mesocycle, currentSettings] = await Promise.all([
      listRoutines(),
      getActiveSession(),
      getActiveMesocycle(),
      getSettings(),
    ]);
    return { routines, active, mesocycle, settings: currentSettings };
  }, []);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { routines, active, mesocycle } = data;
  const today = new Date();
  const todayIndex = today.getDay();
  const todayKey = localISODate(today);
  const todayRoutines = routines.filter((routine) => routine.weekdays.includes(todayIndex));
  const currentWeek = mesocycle ? getMesocycleWeek(mesocycle, today) : null;

  const start = async (routineId?: string) => {
    try {
      unlockAudio();
      const sessionId = await startSession({ routineId, mesocycle: mesocycle ?? null });
      navigate(`/workout/active/${sessionId}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo iniciar la sesión.', {
        tone: 'danger',
      });
    }
  };

  return (
    <div>
      <PageHeader
        large
        title="Entrenar"
        subtitle={`${weekdayLabels[todayIndex]} ${todayKey.split('-').reverse().slice(0, 2).join('/')}`}
      />

      {active && (
        <Card className="mb-3 border-accent/50 bg-accent/10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-fg">
              <Play className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Continuar sesión</p>
              <p className="truncate text-xs text-muted">
                {active.session.routineNameSnapshot ?? 'Sesión libre'} ·{' '}
                {formatDurationHuman(
                  (Date.now() - new Date(active.session.startedAt).getTime()) / 1000,
                )}{' '}
                transcurridos
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/workout/active/${active.session.id}`)}
            >
              Seguir
            </Button>
          </div>
        </Card>
      )}

      {currentWeek && (
        <Card className="mb-3">
          <div className="flex items-start gap-3">
            <Flame className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Badge tone={currentWeek.type === 'deload' ? 'info' : 'accent'}>
                  {currentWeek.type === 'deload'
                    ? 'Descarga'
                    : currentWeek.type === 'intensification'
                      ? 'Intensificación'
                      : 'Acumulación'}
                </Badge>
                <span className="text-[11px] text-muted">
                  Semana {currentWeek.index + 1} de {mesocycle?.weeks.length}
                </span>
              </div>
              <p className="mt-1 text-sm leading-snug">{phaseText(currentWeek)}</p>
            </div>
          </div>
        </Card>
      )}

      <button
        type="button"
        onClick={() => void start()}
        className={buttonClass('primary', 'lg', 'mb-2 w-full')}
      >
        <Zap className="h-5 w-5" />
        Empezar sesión libre
      </button>
      <p className="mb-4 px-1 text-[11px] text-muted">
        La sesión libre parte sin ejercicios: agrega los que quieras a medida que entrenas.
      </p>

      {todayRoutines.length > 0 && (
        <>
          <SectionTitle>Para hoy</SectionTitle>
          <div className="space-y-2">
            {todayRoutines.map((routine) => (
              <Card key={routine.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{routine.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {routine.items.length} ejercicios
                    {routine.weekdays.length > 0
                      ? ` · ${routine.weekdays.map((day) => weekdayLabels[day]).join(', ')}`
                      : ''}
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={() => void start(routine.id)}>
                  <Play className="h-4 w-4" />
                  Empezar
                </Button>
              </Card>
            ))}
          </div>
        </>
      )}

      <SectionTitle
        action={
          <Link to="/routines" className="text-xs font-semibold text-accent">
            Administrar
          </Link>
        }
      >
        Todas las rutinas
      </SectionTitle>
      {routines.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-7 w-7" />}
          title="Sin rutinas"
          description="Crea una rutina para tener un plan fijo, o entrena en modo libre."
          action={
            <Link to="/routines/new" className={buttonClass('primary', 'md')}>
              <Plus className="h-4 w-4" />
              Crear rutina
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {routines.map((routine) => (
            <Card key={routine.id} className="flex items-center gap-2 p-3">
              <Link to={`/routines/${routine.id}/edit`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2">
                  <Dumbbell className="h-4 w-4 text-accent" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{routine.name}</span>
                  <span className="block text-xs text-muted">
                    {routine.items.length} ejercicios
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted" />
              </Link>
              <Button
                variant="secondary"
                size="icon"
                aria-label={`Empezar ${routine.name}`}
                onClick={() => void start(routine.id)}
              >
                <Play className="h-4 w-4" />
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Card muted className="mt-4 flex items-start gap-3">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-xs leading-relaxed text-muted">
          Descanso por defecto: {settings.defaultRestSeconds} s. Puedes cambiarlo en Perfil o por
          ejercicio. En iPhone el temporizador recalcula el tiempo aunque la app quede en segundo
          plano, pero el sonido solo suena con Forge abierta.
        </p>
      </Card>
    </div>
  );
}
