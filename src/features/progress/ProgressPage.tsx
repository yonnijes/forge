import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { subMonths, subWeeks } from 'date-fns';
import {
  ArrowRight,
  CalendarDays,
  Flame,
  LineChart,
  ListChecks,
  Scale,
  Sparkles,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  bodyMetricSeries,
  muscleSetsForRange,
  recentRecords,
  weeklyAggregates,
  weeklyCompletions,
} from '@/data/repositories/stats';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { listSessions } from '@/data/repositories/sessions';
import { listRoutines } from '@/data/repositories/routines';
import { getSettings } from '@/data/db';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { getMesocycleWeek, isDeloadWeek, mesocycleWeekIndex, phaseText } from '@/domain/mesocycle';
import { rangeStatus } from '@/domain/effective-sets';
import { deltaValue, streakWeeks, trendDirection } from '@/domain/stats';
import {
  formatDateShort,
  formatDurationHuman,
  localISODate,
  relativeDayLabel,
  weekRange,
  weeksBetween,
} from '@/domain/dates';
import { formatNumber, formatVolume } from '@/domain/units';
import { useSettings } from '@/app/SettingsProvider';
import { AnalyzeWithAiSheet } from '@/components/AnalyzeWithAiSheet';
import { buildProgressDigest, personalContextFrom } from '@/lib/llm/digests';
import { buildProgressPrompt } from '@/lib/llm/prompts';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';
import { BarsChart, ChartCard } from '@/components/charts';
import { formatRecordValue, muscleSetsText, percentText, rangeStatusLabel } from '@/lib/display';
import { GLOSSARY, muscleLabels, progressHeader, progressSubtitle, recordLabels } from '@/i18n/es';
import { cn } from '@/lib/cn';

type RangeKey = '4w' | '12w' | '6m' | '1y' | 'all';

const RANGE_LABELS: Record<RangeKey, string> = {
  '4w': '4 semanas',
  '12w': '12 semanas',
  '6m': '6 meses',
  '1y': '1 año',
  all: 'Todo',
};

export function ProgressPage() {
  const { settings } = useSettings();
  const [range, setRange] = useState<RangeKey>('12w');
  const [analysisPrompt, setAnalysisPrompt] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const currentSettings = await getSettings();
    const today = new Date();
    const earliest = (await listSessions({})).at(-1)?.localDate;
    const start =
      range === '4w'
        ? subWeeks(today, 4)
        : range === '12w'
          ? subWeeks(today, 12)
          : range === '6m'
            ? subMonths(today, 6)
            : range === '1y'
              ? subMonths(today, 12)
              : earliest
                ? new Date(`${earliest}T12:00:00`)
                : subWeeks(today, 12);
    const weeks = weeksBetween(start, today, currentSettings.weekStartsOn).map((weekStart) => ({
      start: localISODate(weekStart),
      end: localISODate(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6)),
    }));
    const from = weeks[0]?.start ?? localISODate(start);
    const to = weeks[weeks.length - 1]?.end ?? localISODate(today);
    const [aggregates, mesocycle, routines, muscles, records, bodyMetrics] = await Promise.all([
      weeklyAggregates(weeks),
      getActiveMesocycle(),
      listRoutines(),
      muscleSetsForRange(from, to, currentSettings),
      recentRecords(180, 8),
      bodyMetricSeries(),
    ]);
    const completions = await weeklyCompletions(weeks, routines, currentSettings.weekStartsOn);
    const thisWeek = weekRange(today, currentSettings.weekStartsOn);
    const thisWeekAggregate = aggregates.length > 0 ? aggregates[aggregates.length - 1] : undefined;
    const previousWeekAggregate =
      aggregates.length > 1 ? aggregates[aggregates.length - 2] : undefined;
    return {
      settings: currentSettings,
      weeks,
      aggregates,
      completions,
      mesocycle,
      routines,
      muscles,
      records,
      bodyMetrics,
      thisWeek,
      thisWeekAggregate,
      previousWeekAggregate,
      today,
    };
  }, [range]);

  const streak = useMemo(() => {
    if (!data) return 0;
    return streakWeeks(
      data.completions.map((completion) => ({
        weekStart: completion.weekStart,
        completed: completion.completed,
        planned: completion.planned,
      })),
      data.settings.streakThresholdPct,
    );
  }, [data]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { aggregates, muscles, records, mesocycle, thisWeekAggregate, previousWeekAggregate } = data;
  const currentWeek = mesocycle ? getMesocycleWeek(mesocycle, data.today) : null;
  const totals = aggregates.reduce(
    (acc, week) => ({
      volumeKg: acc.volumeKg + week.volumeKg,
      sessions: acc.sessions + week.sessions,
      durationSeconds: acc.durationSeconds + week.durationSeconds,
      sets: acc.sets + week.sets,
    }),
    { volumeKg: 0, sessions: 0, durationSeconds: 0, sets: 0 },
  );
  const adherenceValues = data.completions.filter((completion) => completion.planned > 0);
  const adherencePct =
    adherenceValues.length > 0
      ? (adherenceValues.reduce(
          (sum, completion) => sum + Math.min(100, (completion.completed / completion.planned) * 100),
          0,
        ) /
          adherenceValues.length)
      : undefined;

  const volumeDelta = deltaValue(thisWeekAggregate?.volumeKg, previousWeekAggregate?.volumeKg);
  const volumeTrend = trendDirection(thisWeekAggregate?.volumeKg, previousWeekAggregate?.volumeKg);

  const chartPoints = aggregates.map((week) => {
    const weekStart = new Date(`${week.start}T12:00:00`);
    const weekOfMesocycle = mesocycle ? mesocycleWeekIndex(mesocycle, weekStart) : null;
    const deload =
      weekOfMesocycle != null ? isDeloadWeek(mesocycle?.weeks[weekOfMesocycle]) : false;
    return {
      label: formatDateShort(weekStart),
      value: Math.round(week.volumeKg),
      deload,
    };
  });
  const sessionPoints = aggregates.map((week, index) => ({
    label: formatDateShort(new Date(`${week.start}T12:00:00`)),
    value: week.sessions,
    deload: chartPoints[index]?.deload,
  }));

  const muscleTop = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    value: muscles.totals[muscle],
    target: mesocycle?.volumeTargets[muscle],
  }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const openAnalysis = () => {
    const weekList = aggregates.map((aggregate) => {
      const completion = data.completions.find((entry) => entry.weekStart === aggregate.start);
      const weekStart = new Date(`${aggregate.start}T12:00:00`);
      const weekOfMesocycle = mesocycle ? mesocycleWeekIndex(mesocycle, weekStart) : null;
      const mesoWeek = weekOfMesocycle != null ? mesocycle?.weeks[weekOfMesocycle] : undefined;
      return {
        start: aggregate.start,
        sessions: aggregate.sessions,
        planned: completion?.planned,
        volumeKg: aggregate.volumeKg,
        sets: aggregate.sets,
        durationSeconds: aggregate.durationSeconds,
        deload: mesoWeek ? isDeloadWeek(mesoWeek) : false,
      };
    });
    const digest = buildProgressDigest({
      rangeLabel: RANGE_LABELS[range],
      from: data.weeks[0]?.start ?? '',
      to: data.weeks[data.weeks.length - 1]?.end ?? '',
      weeks: weekList,
      totals,
      adherencePct,
      streakWeeks: streak,
      muscleTotals: muscles.totals,
      volumeTargets: mesocycle?.volumeTargets,
      records: records.map((record) => ({
        exerciseName: record.exerciseName,
        type: record.type,
        value: record.value,
        achievedAt: record.achievedAt,
      })),
      mesocycle: mesocycle
        ? {
            name: mesocycle.name,
            weekIndex: currentWeek?.index ?? null,
            totalWeeks: mesocycle.weeks.length,
            weekType: currentWeek?.type,
          }
        : undefined,
      bodyMetrics: data.bodyMetrics,
      personal: personalContextFrom(data.settings),
    });
    setAnalysisPrompt(buildProgressPrompt(digest));
  };

  return (
    <div>
      <PageHeader large title="Progreso" subtitle={progressSubtitle} />

      <div className="mb-3 rounded-2xl border border-accent/30 bg-accent/5 p-3">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Sparkles className="h-4 w-4 text-accent" />
          {progressHeader}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Una meseta planificada no es un estancamiento: las semanas de descarga aparecen en gris.
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(Object.keys(RANGE_LABELS) as RangeKey[]).map((key) => (
          <Chip key={key} active={range === key} onClick={() => setRange(key)}>
            {RANGE_LABELS[key]}
          </Chip>
        ))}
      </div>

      <Button variant="secondary" className="mt-2 w-full" onClick={openAnalysis}>
        <Sparkles className="h-4 w-4 text-accent" />
        Analizar este rango con IA
      </Button>

      {currentWeek && (
        <Card className="mt-3">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                currentWeek.type === 'deload'
                  ? 'bg-surface-3 text-muted'
                  : 'bg-accent/15 text-accent',
              )}
            >
              <Flame className="h-5 w-5" />
            </div>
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
                  Semana {currentWeek.index + 1} de {mesocycle?.weeks.length}
                </span>
              </div>
              <p className="mt-1 text-sm leading-snug">{phaseText(currentWeek)}</p>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Stat
          label="Volumen del rango"
          value={formatVolume(totals.volumeKg, settings.units)}
          hint={`${totals.sets} series efectivas`}
        />
        <Stat
          label="Sesiones"
          value={totals.sessions}
          hint={`${formatDurationHuman(totals.durationSeconds)} en total`}
        />
        <Stat
          label="Esta semana"
          value={formatVolume(thisWeekAggregate?.volumeKg ?? 0, settings.units)}
          hint={
            volumeDelta
              ? `${volumeDelta.absolute >= 0 ? '+' : ''}${formatNumber(volumeDelta.absolute, 0)} ${settings.units} vs. semana anterior`
              : 'Sin comparación aún'
          }
        />
        <Stat
          label="Adherencia"
          value={adherencePct != null ? percentText(adherencePct) : '—'}
          hint={
            adherenceValues.length > 0
              ? `${adherenceValues.filter((c) => c.completed >= c.planned).length} semanas cumplidas`
              : 'Asigna días a tus rutinas'
          }
        />
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
        {volumeTrend === 'up' ? (
          <TrendingUp className="h-3.5 w-3.5 text-success" />
        ) : volumeTrend === 'down' ? (
          <TrendingDown className="h-3.5 w-3.5 text-warning" />
        ) : (
          <LineChart className="h-3.5 w-3.5" />
        )}
        <span>
          {volumeDelta?.percent != null
            ? `${volumeDelta.percent >= 0 ? '+' : ''}${formatNumber(volumeDelta.percent, 0)} % de volumen vs. la semana anterior.`
            : 'Completa más semanas para ver tendencias.'}
        </span>
      </div>

      <SectionTitle>Evolución semanal</SectionTitle>
      <div className="space-y-3">
        <ChartCard
          title="Volumen por semana"
          subtitle="Series efectivas × carga × repeticiones"
          action={
            <Badge tone="neutral">
              <CalendarDays className="h-3 w-3" />
              {RANGE_LABELS[range]}
            </Badge>
          }
        >
          {chartPoints.length > 0 ? (
            <>
              <BarsChart
                points={chartPoints}
                ariaLabel="Gráfico de volumen semanal"
                unit={` ${settings.units}`}
                formatValue={(value) => formatNumber(value, 0)}
              />
              <p className="mt-1 text-[10px] text-muted">
                Las barras grises son semanas de descarga planificada.
              </p>
            </>
          ) : (
            <EmptyState title="Sin datos" description="Registra series para ver tu volumen." />
          )}
        </ChartCard>
        <ChartCard
          title="Frecuencia"
          subtitle="Sesiones completadas por semana"
          action={
            <Badge tone="neutral">
              <Timer className="h-3 w-3" />
              {formatDurationHuman(totals.durationSeconds)}
            </Badge>
          }
        >
          <BarsChart
            points={sessionPoints}
            ariaLabel="Gráfico de sesiones por semana"
            unit=" sesiones"
            formatValue={(value) => formatNumber(value, 0)}
            color="var(--success)"
          />
          <p className="mt-1 text-[10px] text-muted">
            {adherencePct != null
              ? `Adherencia media: ${percentText(adherencePct)} del plan.`
              : 'Asigna rutinas a días de la semana para calcular la adherencia.'}
          </p>
        </ChartCard>
      </div>

      <SectionTitle
        action={
          <Link to="/progress/volume" className="text-xs font-semibold text-accent">
            Ver detalle <ArrowRight className="inline h-3 w-3" />
          </Link>
        }
      >
        Series por grupo muscular
      </SectionTitle>
      {muscleTop.length === 0 ? (
        <Card muted>
          <p className="text-xs text-muted">Todavía no hay series efectivas en este rango.</p>
        </Card>
      ) : (
        <Card className="space-y-2.5">
          {muscleTop.map((entry) => {
            const status = rangeStatus(entry.value, entry.target);
            return (
              <div key={entry.muscle}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">{muscleLabels[entry.muscle]}</span>
                  <span className="shrink-0 tabular text-muted">
                    {muscleSetsText(entry.value)}
                    {entry.target ? ` / ${entry.target.min}–${entry.target.max}` : ''}
                  </span>
                </div>
                <ProgressBar
                  value={entry.value}
                  max={entry.target?.max ?? Math.max(entry.value, 10)}
                  tone={status === 'low' ? 'warning' : status === 'high' ? 'danger' : 'success'}
                  className="mt-1 h-1.5"
                />
                <p className="mt-0.5 text-[10px] text-muted">
                  {entry.target ? rangeStatusLabel(status) : 'Sin rango objetivo'}
                </p>
              </div>
            );
          })}
        </Card>
      )}

      <SectionTitle
        action={
          <Link to="/measurements" className="text-xs font-semibold text-accent">
            Mediciones
          </Link>
        }
      >
        Constancia y salud
      </SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Card className="flex items-center gap-3 p-3">
          <ListChecks className="h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-lg font-bold">{streak}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted">Semanas de racha</p>
          </div>
        </Card>
        <Link to="/measurements" className="block">
          <Card className="flex h-full items-center gap-3 p-3">
            <Scale className="h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="text-sm font-semibold">Peso y medidas</p>
              <p className="text-[10px] text-muted">Registra tu evolución corporal</p>
            </div>
          </Card>
        </Link>
      </div>

      {records.length > 0 && (
        <>
          <SectionTitle
            action={
              <Link to="/history" className="text-xs font-semibold text-accent">
                Historial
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

      <SectionTitle>Las siglas que vas a ver</SectionTitle>
      <Link to="/glossary" className="block">
        <Card className="divide-y divide-border p-0">
          {GLOSSARY.map((entry) => (
            <div key={entry.term} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-10 shrink-0 text-sm font-black text-accent">{entry.term}</span>
              <span className="min-w-0 flex-1 text-xs font-semibold">{entry.name}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
            </div>
          ))}
        </Card>
      </Link>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link to="/history" className={buttonClass('secondary', 'md')}>
          <CalendarDays className="h-4 w-4" />
          Historial
        </Link>
        <Link to="/progress/volume" className={buttonClass('secondary', 'md')}>
          Volumen muscular
        </Link>
      </div>

      <AnalyzeWithAiSheet
        open={analysisPrompt != null}
        onClose={() => setAnalysisPrompt(null)}
        title="Analizar progreso con IA"
        prompt={analysisPrompt ?? ''}
      />
    </div>
  );
}
