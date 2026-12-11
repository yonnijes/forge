import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  HeartPulse,
  Info,
  Link2,
  Save,
  Scale,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  bodyMetricHistory,
  deleteBodyMetric,
  getBodyMetricByDate,
  listBodyMetrics,
  upsertBodyMetric,
} from '@/data/repositories/bodyMetrics';
import { localISODate, formatDateShort } from '@/domain/dates';
import { displayWeight, formatNumber, inputToKg, kgToInput } from '@/domain/units';
import { useSettings } from '@/app/SettingsProvider';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/Sheet';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  NumberInput,
  PageHeader,
  SectionTitle,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';
import { ChartCard, TrendChart } from '@/components/charts';
import { cn } from '@/lib/cn';
import type { BodyMetric } from '@/domain/types';

const MEASUREMENT_FIELDS: { key: string; label: string; hint?: string }[] = [
  { key: 'waistCm', label: 'Cintura', hint: 'cm' },
  { key: 'chestCm', label: 'Pecho', hint: 'cm' },
  { key: 'hipsCm', label: 'Cadera', hint: 'cm' },
  { key: 'armCm', label: 'Brazo', hint: 'cm' },
  { key: 'thighCm', label: 'Muslo', hint: 'cm' },
  { key: 'neckCm', label: 'Cuello', hint: 'cm' },
];

export function MeasurementsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [date, setDate] = useState(localISODate());
  const [weight, setWeight] = useState<number | undefined>();
  const [vo2max, setVo2max] = useState<number | undefined>();
  const [restingHr, setRestingHr] = useState<number | undefined>();
  const [measurements, setMeasurements] = useState<Record<string, number | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [deleteFor, setDeleteFor] = useState<BodyMetric | null>(null);

  const data = useLiveQuery(async () => {
    const [history, recent] = await Promise.all([bodyMetricHistory(730), listBodyMetrics()]);
    return { history, recent };
  }, []);

  const dayData = useLiveQuery(async () => ({ existing: await getBodyMetricByDate(date) }), [
    date,
  ]);

  useEffect(() => {
    if (!dayData) return;
    const existing = dayData.existing;
    setWeight(kgToInput(existing?.weightKg, settings.units));
    setVo2max(existing?.vo2max);
    setRestingHr(existing?.restingHeartRate);
    setMeasurements(existing?.measurements ?? {});
  }, [dayData, settings.units]);

  const weightPoints = useMemo(() => {
    if (!data) return [];
    return data.history
      .filter((metric) => metric.weightKg != null)
      .map((metric) => ({
        label: formatDateShort(metric.date),
        value: displayWeight(metric.weightKg as number, settings.units),
      }));
  }, [data, settings.units]);

  const vo2Points = useMemo(() => {
    if (!data) return [];
    return data.history
      .filter((metric) => metric.vo2max != null)
      .map((metric) => ({
        label: formatDateShort(metric.date),
        value: metric.vo2max as number,
      }));
  }, [data]);

  if (!data || !dayData) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const latestWeight = [...data.recent].find((metric) => metric.weightKg != null);
  const latestVo2 = [...data.recent].find((metric) => metric.vo2max != null);
  const latestHr = [...data.recent].find((metric) => metric.restingHeartRate != null);
  const weightDelta =
    weightPoints.length >= 2
      ? (weightPoints[weightPoints.length - 1]?.value ?? 0) - (weightPoints[0]?.value ?? 0)
      : undefined;

  const setMeasurement = (key: string, value: number | undefined) => {
    setMeasurements((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    setBusy(true);
    try {
      const cleanMeasurements = Object.fromEntries(
        Object.entries(measurements).filter(([, value]) => value != null),
      ) as Record<string, number>;
      await upsertBodyMetric(date, {
        weightKg: weight != null ? inputToKg(weight, settings.units) : undefined,
        vo2max: vo2max,
        vo2maxSource: vo2max != null ? 'manual' : undefined,
        restingHeartRate: restingHr,
        measurements:
          Object.keys(cleanMeasurements).length > 0 ? cleanMeasurements : undefined,
      });
      toast.show('Medición guardada.', { tone: 'success' });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo guardar.', {
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteFor) return;
    setBusy(true);
    try {
      await deleteBodyMetric(deleteFor.id);
      toast.show('Medición eliminada.', { tone: 'success' });
      setDeleteFor(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Mediciones"
        subtitle="Peso, medidas corporales, VO₂ máx y FC en reposo."
        back={() => navigate('/progress')}
        action={
          <Link to="/profile/health" className={buttonClass('secondary', 'sm')}>
            <Link2 className="h-3.5 w-3.5" />
            Apple Health
          </Link>
        }
      />

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Peso"
          value={
            latestWeight?.weightKg != null
              ? `${formatNumber(displayWeight(latestWeight.weightKg, settings.units), 1)} ${settings.units}`
              : '—'
          }
          hint={latestWeight ? formatDateShort(latestWeight.date) : 'Sin registros'}
        />
        <Stat
          label="VO₂ máx"
          value={latestVo2?.vo2max != null ? formatNumber(latestVo2.vo2max, 1) : '—'}
          hint={latestVo2 ? formatDateShort(latestVo2.date) : 'ml/kg/min'}
        />
        <Stat
          label="FC reposo"
          value={latestHr?.restingHeartRate != null ? `${latestHr.restingHeartRate}` : '—'}
          hint="ppm"
        />
      </div>

      <SectionTitle>Registrar o corregir un día</SectionTitle>
      <Card className="space-y-3">
        <Field label="Fecha" hint="Si ya existe una medición de ese día, se actualiza.">
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Peso">
            <NumberInput
              value={weight}
              onChange={setWeight}
              step={0.1}
              min={0}
              suffix={settings.units}
              ariaLabel="Peso corporal"
            />
          </Field>
          <Field label="VO₂ máx">
            <NumberInput
              value={vo2max}
              onChange={setVo2max}
              step={0.1}
              min={0}
              suffix="ml/kg/min"
              ariaLabel="VO₂ máximo"
            />
          </Field>
        </div>
        <Field label="FC en reposo">
          <NumberInput
            value={restingHr}
            onChange={setRestingHr}
            step={1}
            min={0}
            max={220}
            inputMode="numeric"
            suffix="ppm"
            ariaLabel="Frecuencia cardíaca en reposo"
          />
        </Field>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Medidas corporales <span className="font-normal normal-case">(opcional, cm)</span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            {MEASUREMENT_FIELDS.map((field) => (
              <Field key={field.key} label={field.label}>
                <NumberInput
                  value={measurements[field.key]}
                  onChange={(value) => setMeasurement(field.key, value)}
                  step={0.5}
                  min={0}
                  suffix="cm"
                  ariaLabel={`${field.label} en centímetros`}
                />
              </Field>
            ))}
          </div>
        </div>

        <Button variant="primary" className="w-full" onClick={() => void save()} disabled={busy}>
          <Save className="h-4 w-4" />
          {busy ? 'Guardando…' : 'Guardar medición'}
        </Button>
      </Card>

      <SectionTitle>Evolución</SectionTitle>
      {weightPoints.length === 0 && vo2Points.length === 0 ? (
        <EmptyState
          icon={<Scale className="h-7 w-7" />}
          title="Aún no hay mediciones"
          description="Registra tu peso o importa datos desde Apple Health para ver la tendencia."
        />
      ) : (
        <div className="space-y-3">
          {weightPoints.length > 0 && (
            <ChartCard
              title="Peso corporal"
              subtitle={`${weightPoints.length} registros · ${settings.units}`}
              action={
                weightDelta != null ? (
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      weightDelta <= 0 ? 'text-success' : 'text-muted',
                    )}
                  >
                    {weightDelta >= 0 ? '+' : ''}
                    {formatNumber(weightDelta, 1)} {settings.units}
                  </span>
                ) : undefined
              }
            >
              <TrendChart
                points={weightPoints}
                ariaLabel="Gráfico de evolución del peso corporal"
                unit={` ${settings.units}`}
                formatValue={(value) => formatNumber(value, 1)}
                color="var(--success)"
              />
            </ChartCard>
          )}
          {vo2Points.length > 0 && (
            <ChartCard
              title="VO₂ máximo"
              subtitle={`${vo2Points.length} registros`}
              action={<Wind className="h-4 w-4 text-accent" />}
            >
              <TrendChart
                points={vo2Points}
                ariaLabel="Gráfico de evolución del VO₂ máximo"
                unit=" ml/kg/min"
                formatValue={(value) => formatNumber(value, 1)}
              />
              <p className="mt-1 text-[10px] text-muted">
                Forge no calcula el VO₂ máx: solo guarda el valor que ingresas o importas.
              </p>
            </ChartCard>
          )}
        </div>
      )}

      <SectionTitle>Registros recientes</SectionTitle>
      {data.recent.length === 0 ? (
        <Card muted>
          <p className="text-xs text-muted">Todavía no hay mediciones guardadas.</p>
        </Card>
      ) : (
        <Card className="divide-y divide-border p-0">
          {data.recent.slice(0, 30).map((metric) => {
            const measureCount = Object.keys(metric.measurements ?? {}).length;
            return (
              <div key={metric.id} className="flex items-center gap-2 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setDate(metric.date)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="text-sm font-semibold">{formatDateShort(metric.date)}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    {metric.weightKg != null && (
                      <span>
                        <Scale className="mr-1 inline h-3 w-3" />
                        {formatNumber(displayWeight(metric.weightKg, settings.units), 1)}{' '}
                        {settings.units}
                      </span>
                    )}
                    {metric.vo2max != null && (
                      <span>
                        <Wind className="mr-1 inline h-3 w-3" />
                        {formatNumber(metric.vo2max, 1)}
                      </span>
                    )}
                    {metric.restingHeartRate != null && (
                      <span>
                        <HeartPulse className="mr-1 inline h-3 w-3" />
                        {metric.restingHeartRate} ppm
                      </span>
                    )}
                    {measureCount > 0 && <span>{measureCount} medida(s)</span>}
                  </p>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Eliminar medición del ${metric.date}`}
                  onClick={() => setDeleteFor(metric)}
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            );
          })}
        </Card>
      )}

      <Card muted className="mt-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11px] leading-relaxed text-muted">
          Las mediciones son opcionales y viven solo en tu iPhone. Si cambias de origen o navegador,
          exporta un respaldo antes: IndexedDB no se comparte entre orígenes distintos.
        </p>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/profile/health" className={buttonClass('secondary', 'md')}>
          <Activity className="h-4 w-4" />
          Importar Health
        </Link>
        <Link to="/progress/volume" className={buttonClass('ghost', 'md')}>
          Volumen muscular
        </Link>
      </div>

      <ConfirmDialog
        open={Boolean(deleteFor)}
        onClose={() => setDeleteFor(null)}
        onConfirm={() => void remove()}
        title="Eliminar medición"
        message={
          deleteFor
            ? `Se borrarán los datos del ${deleteFor.date}. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}
