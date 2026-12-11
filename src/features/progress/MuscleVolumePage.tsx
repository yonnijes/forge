import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { subMonths, subWeeks } from 'date-fns';
import { Dumbbell, Info, SlidersHorizontal } from 'lucide-react';
import { muscleSetsForRange } from '@/data/repositories/stats';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { localISODate, weekRange, weeksBetween } from '@/domain/dates';
import { rangeStatus } from '@/domain/effective-sets';
import { formatNumber } from '@/domain/units';
import { useSettings } from '@/app/SettingsProvider';
import {
  Badge,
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
import { muscleSetsText, rangeStatusLabel } from '@/lib/display';
import { muscleLabels } from '@/i18n/es';

type RangeKey = '4w' | '12w' | '6m' | '1y';

const RANGE_LABELS: Record<RangeKey, string> = {
  '4w': '4 semanas',
  '12w': '12 semanas',
  '6m': '6 meses',
  '1y': '1 año',
};

function rangeStart(range: RangeKey, today: Date): Date {
  switch (range) {
    case '4w':
      return subWeeks(today, 4);
    case '12w':
      return subWeeks(today, 12);
    case '6m':
      return subMonths(today, 6);
    case '1y':
      return subMonths(today, 12);
  }
}

export function MuscleVolumePage() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [range, setRange] = useState<RangeKey>('4w');

  const data = useLiveQuery(async () => {
    const today = new Date();
    const weeks = weeksBetween(
      rangeStart(range, today),
      today,
      settings.weekStartsOn,
    ).map((weekStart) => ({
      start: localISODate(weekStart),
      end: localISODate(
        new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6),
      ),
    }));
    const from = weeks[0]?.start ?? localISODate(today);
    const to = weeks[weeks.length - 1]?.end ?? localISODate(today);
    const [muscles, mesocycle] = await Promise.all([
      muscleSetsForRange(from, to, settings),
      getActiveMesocycle(),
    ]);
    return {
      muscles,
      mesocycle,
      from,
      to,
      weeks: weeks.length,
      currentWeek: weekRange(today, settings.weekStartsOn),
    };
  }, [
    range,
    settings.effectiveSetMaxRir,
    settings.secondaryMuscleWeight,
    settings.weekStartsOn,
  ]);

  const rows = useMemo(() => {
    if (!data) return [];
    return MUSCLE_GROUPS.map((muscle) => {
      const value = data.muscles.totals[muscle];
      const target = data.mesocycle?.volumeTargets[muscle];
      return {
        muscle,
        value,
        target,
        status: rangeStatus(value, target),
        balance: data.muscles.balance[muscle],
      };
    }).sort((a, b) => b.value - a.value);
  }, [data]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const activeRows = rows.filter((row) => row.value > 0);
  const totalSets = rows.reduce((sum, row) => sum + row.value, 0);
  const inRange = rows.filter((row) => row.status === 'in_range').length;
  const withTarget = rows.filter((row) => row.target).length;
  const top = activeRows[0];

  return (
    <div>
      <PageHeader
        title="Volumen muscular"
        subtitle="Series efectivas por grupo muscular en el rango elegido."
        back={() => navigate('/progress')}
        action={
          <Link to="/profile/mesocycles" className={buttonClass('secondary', 'sm')}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Objetivos
          </Link>
        }
      />

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(Object.keys(RANGE_LABELS) as RangeKey[]).map((key) => (
          <Chip key={key} active={range === key} onClick={() => setRange(key)}>
            {RANGE_LABELS[key]}
          </Chip>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Stat
          label="Series efectivas"
          value={formatNumber(totalSets, 1)}
          hint={`${data.weeks} semanas · ${data.from} → ${data.to}`}
        />
        <Stat
          label="Grupos en rango"
          value={withTarget > 0 ? `${inRange}/${withTarget}` : '—'}
          hint={
            withTarget > 0
              ? 'Comparado con el mesociclo activo'
              : 'Configura objetivos en Mesociclos'
          }
        />
        <Stat
          label="Grupo con más trabajo"
          value={top ? muscleLabels[top.muscle] : '—'}
          hint={top ? muscleSetsText(top.value) : 'Sin series aún'}
        />
        <Stat
          label="Criterio"
          value={`RIR ≤ ${settings.effectiveSetMaxRir}`}
          hint="Calentamientos no cuentan · secundarios al 50 %"
        />
      </div>

      <SectionTitle>Distribución</SectionTitle>
      {activeRows.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-7 w-7" />}
          title="Sin series efectivas en este rango"
          description="Completa series y registra el RIR para ver el reparto de volumen por músculo."
        />
      ) : (
        <>
          <ChartCard
            title="Series por grupo muscular"
            subtitle={`${RANGE_LABELS[range]} · series efectivas`}
            action={<Badge tone="neutral">{formatNumber(totalSets, 1)} serie(s)</Badge>}
          >
            <BarsChart
              points={activeRows.map((row) => ({
                label: muscleLabels[row.muscle],
                value: Math.round(row.value * 10) / 10,
                deload: row.status === 'low',
              }))}
              height={240}
              unit=" series"
              formatValue={(value) => formatNumber(value, 1)}
              ariaLabel="Gráfico de series efectivas por grupo muscular"
            />
            <p className="mt-1 text-[10px] text-muted">
              Las barras grises están por debajo del mínimo de tu plan.
            </p>
          </ChartCard>

          <SectionTitle>Detalle por músculo</SectionTitle>
          <Card className="space-y-3">
            {activeRows.map((row) => (
              <div key={row.muscle}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-medium">{muscleLabels[row.muscle]}</span>
                  <span className="shrink-0 tabular text-muted">
                    {muscleSetsText(row.value)}
                    {row.target ? ` / ${row.target.min}–${row.target.max}` : ''}
                  </span>
                </div>
                <ProgressBar
                  value={row.value}
                  max={row.target?.max ?? Math.max(row.value, 10)}
                  tone={
                    row.status === 'low' ? 'warning' : row.status === 'high' ? 'danger' : 'success'
                  }
                  className="mt-1 h-1.5"
                />
                <p className="mt-0.5 flex items-center justify-between text-[10px] text-muted">
                  <span>
                    {row.target ? rangeStatusLabel(row.status) : 'Sin rango objetivo'}
                  </span>
                  {row.balance != null && (
                    <span>{formatNumber(row.balance, 0)} % del volumen total</span>
                  )}
                </p>
              </div>
            ))}
          </Card>
        </>
      )}

      {rows.some((row) => row.value === 0) && (
        <>
          <SectionTitle>Sin trabajo en el rango</SectionTitle>
          <Card muted className="flex flex-wrap gap-1.5">
            {rows
              .filter((row) => row.value === 0)
              .map((row) => (
                <Badge key={row.muscle} tone={row.target ? 'warning' : 'neutral'}>
                  {muscleLabels[row.muscle]}
                </Badge>
              ))}
          </Card>
        </>
      )}

      <Card muted className="mt-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11px] leading-relaxed text-muted">
          Una serie efectiva es una serie completada que no es calentamiento y que queda dentro del
          umbral de RIR configurado ({settings.effectiveSetMaxRir}). Los músculos secundarios suman{' '}
          {Math.round(settings.secondaryMuscleWeight * 100)} % de serie. Estas reglas evitan inflar el
          volumen con series suaves.
        </p>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/profile/mesocycles" className={buttonClass('secondary', 'md')}>
          Editar objetivos
        </Link>
        <Link to="/progress" className={buttonClass('ghost', 'md')}>
          Volver a progreso
        </Link>
      </div>
    </div>
  );
}
