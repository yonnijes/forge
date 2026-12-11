import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Dumbbell,
  Info,
  Table2,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { getExercise, getExerciseRecords } from '@/data/repositories/exercises';
import { getExerciseHistory } from '@/data/repositories/sessions';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { mesocycleWeekIndex } from '@/domain/mesocycle';
import { formatDateHuman, formatDateShort } from '@/domain/dates';
import { formatNumber, formatVolume, formatWeight } from '@/domain/units';
import { useSettings } from '@/app/SettingsProvider';
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  SectionTitle,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';
import { ChartCard, TrendChart } from '@/components/charts';
import { formatRecordValue, formatSetValues } from '@/lib/display';
import { recordLabels } from '@/i18n/es';

type Metric = 'e1rm' | 'weight' | 'volume';

const METRIC_LABELS: Record<Metric, string> = {
  e1rm: '1RM estimado',
  weight: 'Peso máximo',
  volume: 'Volumen',
};

export function ExerciseProgressPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [metric, setMetric] = useState<Metric>('e1rm');

  const data = useLiveQuery(async () => {
    const [exercise, history, records, mesocycle] = await Promise.all([
      getExercise(id),
      getExerciseHistory(id, 120),
      getExerciseRecords(id),
      getActiveMesocycle(),
    ]);
    if (!exercise) return null;
    return { exercise, history, records, mesocycle };
  }, [id]);

  const chart = useMemo(() => {
    if (!data) return [];
    return data.history
      .map((entry) => {
        const value =
          metric === 'e1rm'
            ? entry.bestE1rmKg
            : metric === 'weight'
              ? entry.topWeightKg
              : entry.volumeKg;
        if (value == null) return null;
        const weekIndex = data.mesocycle
          ? mesocycleWeekIndex(data.mesocycle, new Date(entry.date))
          : null;
        const deload =
          weekIndex != null && data.mesocycle
            ? data.mesocycle.weeks[weekIndex]?.type === 'deload'
            : false;
        return {
          label: formatDateShort(entry.date),
          value: Math.round(value * 10) / 10,
          deload,
        };
      })
      .filter((point): point is NonNullable<typeof point> => point != null);
  }, [data, metric]);

  if (data === undefined) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (data === null) {
    return (
      <div>
        <PageHeader title="Ejercicio" back={() => navigate(-1)} />
        <EmptyState
          title="Ejercicio no encontrado"
          description="Puede que se haya eliminado. Vuelve a la biblioteca."
          action={
            <Link to="/exercises" className={buttonClass('primary', 'md')}>
              Ir a ejercicios
            </Link>
          }
        />
      </div>
    );
  }

  const { exercise, history, records } = data;
  const latest = history[history.length - 1];
  const first = history[0];
  const latestValue = latest
    ? metric === 'e1rm'
      ? latest.bestE1rmKg
      : metric === 'weight'
        ? latest.topWeightKg
        : latest.volumeKg
    : undefined;
  const firstValue = first
    ? metric === 'e1rm'
      ? first.bestE1rmKg
      : metric === 'weight'
        ? first.topWeightKg
        : first.volumeKg
    : undefined;
  const delta =
    latestValue != null && firstValue != null ? latestValue - firstValue : undefined;
  const totalVolume = history.reduce((sum, entry) => sum + entry.volumeKg, 0);
  const totalSets = history.reduce((sum, entry) => sum + entry.sets.length, 0);

  return (
    <div>
      <PageHeader
        title={exercise.name}
        subtitle="Evolución de tu rendimiento en este ejercicio."
        back={() => navigate(-1)}
        action={
          <Link to={`/exercises/${exercise.id}`} className={buttonClass('secondary', 'sm')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Ficha
          </Link>
        }
      />

      {history.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-7 w-7" />}
          title="Sin historial todavía"
          description="Cuando completes series de este ejercicio verás aquí tu evolución, récords y tendencia."
          action={
            <Link to={`/exercises/${exercise.id}`} className={buttonClass('primary', 'md')}>
              Ver ejercicio
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Stat
              label="Sesiones"
              value={history.length}
              hint={`${totalSets} series registradas`}
            />
            <Stat
              label="Volumen total"
              value={formatVolume(totalVolume, settings.units)}
              hint="series efectivas × carga × reps"
            />
            <Stat
              label="Última vez"
              value={latest ? formatDateShort(latest.date) : '—'}
              hint={latest ? `${latest.sets.length} series` : undefined}
            />
            <Stat
              label={`Cambio en ${METRIC_LABELS[metric]}`}
              value={
                delta == null
                  ? '—'
                  : `${delta >= 0 ? '+' : ''}${formatNumber(delta, 1)}${metric === 'volume' ? ` ${settings.units}` : ''}`
              }
              hint={delta == null ? 'Falta más historial' : 'Desde tu primer registro'}
            />
          </div>

          <SectionTitle>Evolución</SectionTitle>
          <div className="mb-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(Object.keys(METRIC_LABELS) as Metric[]).map((key) => (
              <Chip key={key} active={metric === key} onClick={() => setMetric(key)}>
                {METRIC_LABELS[key]}
              </Chip>
            ))}
          </div>

          <ChartCard
            title={METRIC_LABELS[metric]}
            subtitle={
              metric === 'e1rm'
                ? 'Estimación por serie, no un test real de fuerza máxima.'
                : metric === 'weight'
                  ? 'Peso externo más alto de cada sesión.'
                  : 'Series efectivas × carga × repeticiones.'
            }
            action={
              <Badge tone="neutral">
                <CalendarDays className="h-3 w-3" />
                {history.length} sesiones
              </Badge>
            }
          >
            {chart.length > 0 ? (
              <>
                <TrendChart
                  points={chart}
                  ariaLabel={`Gráfico de ${METRIC_LABELS[metric]} de ${exercise.name}`}
                  unit={metric === 'volume' ? ` ${settings.units}` : metric === 'e1rm' || metric === 'weight' ? ` ${settings.units}` : ''}
                  formatValue={(value) => formatNumber(value, 1)}
                />
                <p className="mt-1 text-[10px] text-muted">
                  Las líneas punteadas indican semanas de descarga planificada. Una caída ahí no es
                  un estancamiento.
                </p>
              </>
            ) : (
              <EmptyState
                title="Este ejercicio no tiene datos para esa métrica"
                description="Los ejercicios de tiempo o peso corporal pueden no tener 1RM o peso externo. Prueba con volumen."
              />
            )}
          </ChartCard>

          <SectionTitle>Récords personales</SectionTitle>
          {records.length === 0 ? (
            <Card muted>
              <p className="text-xs text-muted">
                Aún no hay récords. Se crean al completar series que superan tu mejor marca.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {records.map((record) => (
                <Stat
                  key={record.id}
                  label={recordLabels[record.type]}
                  value={formatRecordValue(record.type, record.value, settings.units)}
                  hint={formatDateHuman(record.achievedAt, 'd MMM yyyy')}
                />
              ))}
            </div>
          )}

          <SectionTitle>Última sesión</SectionTitle>
          {latest && (
            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{formatDateHuman(latest.date)}</p>
                  <p className="text-xs text-muted">
                    {latest.sets.length} series · {latest.totalReps} reps
                  </p>
                </div>
                <Badge tone="neutral">{formatVolume(latest.volumeKg, settings.units)}</Badge>
              </div>
              <ul className="mt-2 space-y-1">
                {latest.sets.map((set, index) => (
                  <li key={set.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted">
                      Serie {index + 1}
                      {set.kind === 'warmup' ? ' · calentamiento' : ''}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="tabular font-semibold">
                        {formatSetValues(set, settings.units)}
                      </span>
                      {(set.prTypes?.length ?? 0) > 0 && (
                        <Trophy className="h-3 w-3 text-accent" />
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to={`/history/${latest.sessionId}`}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-accent"
              >
                Ver sesión completa <ArrowRight className="h-3 w-3" />
              </Link>
            </Card>
          )}

          <SectionTitle
            action={
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Table2 className="h-3 w-3" /> Datos
              </span>
            }
          >
            Historial de sesiones
          </SectionTitle>
          <Card className="divide-y divide-border p-0">
            {[...history].reverse().map((entry) => {
              const weekIndex = data.mesocycle
                ? mesocycleWeekIndex(data.mesocycle, new Date(entry.date))
                : null;
              const week =
                weekIndex != null ? data.mesocycle?.weeks[weekIndex] : undefined;
              return (
                <Link
                  key={entry.sessionId}
                  to={`/history/${entry.sessionId}`}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{formatDateShort(entry.date)}</p>
                    <p className="text-xs text-muted">
                      {entry.sets.length} series · {entry.totalReps} reps
                      {week?.type === 'deload' ? ' · descarga' : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm font-bold">
                      {entry.bestE1rmKg != null
                        ? `${formatNumber(entry.bestE1rmKg, 1)} kg 1RM`
                        : entry.topWeightKg != null
                          ? formatWeight(entry.topWeightKg, settings.units)
                          : `${formatNumber(entry.volumeKg, 0)} ${settings.units}`}
                    </p>
                    <p className="text-[10px] text-muted">
                      {formatVolume(entry.volumeKg, settings.units)}
                    </p>
                  </div>
                  {entry.bestE1rmKg != null && entry.bestE1rmKg > 0 ? (
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-muted" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 shrink-0 text-muted opacity-0" />
                  )}
                </Link>
              );
            })}
          </Card>

          <Card muted className="mt-3 flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <p className="text-[11px] leading-relaxed text-muted">
              El 1RM se estima con la fórmula {settings.e1rmFormula === 'epley' ? 'Epley' : 'Brzycki'}.
              {settings.useRirForE1rm
                ? ' Se ajusta con el RIR cuando lo registras.'
                : ' No se ajusta con el RIR.'}{' '}
              Es una referencia para comparar sesiones, no una prueba real.
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
