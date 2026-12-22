import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarRange,
  ChevronRight,
  Database,
  Download,
  Flame,
  HeartPulse,
  Info,
  Ruler,
  Save,
  ShieldCheck,
  Smartphone,
  Timer,
  UserRound,
  Volume2,
} from 'lucide-react';
import { listSessions } from '@/data/repositories/sessions';
import { listRoutines } from '@/data/repositories/routines';
import { recentRecords } from '@/data/repositories/stats';
import { GOALS, THEMES } from '@/domain/constants';
import { daysBetweenLocal, relativeDayLabel } from '@/domain/dates';
import { goalLabels } from '@/i18n/es';
import { useSettings } from '@/app/SettingsProvider';
import { LLM_PROVIDERS, LLM_PROVIDER_INFO, resolveLlmProvider } from '@/lib/llm/providers';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  NumberInput,
  PageHeader,
  SectionTitle,
  Segmented,
  Select,
  Spinner,
  Stat,
  Switch,
  buttonClass,
} from '@/components/ui';
import { useToast } from '@/components/Toast';
import { cn } from '@/lib/cn';

export function ProfilePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { settings, updateSettings } = useSettings();

  const [height, setHeight] = useState(settings.heightCm);
  const [birthDate, setBirthDate] = useState(settings.birthDate ?? '');
  const [maxHr, setMaxHr] = useState(settings.maxHeartRate);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHeight(settings.heightCm);
    setBirthDate(settings.birthDate ?? '');
    setMaxHr(settings.maxHeartRate);
  }, [settings.heightCm, settings.birthDate, settings.maxHeartRate]);

  const summary = useLiveQuery(async () => {
    const [sessions, routines, records] = await Promise.all([
      listSessions({}),
      listRoutines(true),
      recentRecords(3650, 1),
    ]);
    const completed = sessions.filter((session) => session.status === 'completed');
    return { completed, routines, records };
  }, []);

  const backupAge =
    settings.lastBackupAt != null
      ? daysBetweenLocal(new Date(), settings.lastBackupAt.slice(0, 10))
      : undefined;
  const backupDue =
    settings.lastBackupAt == null ||
    (backupAge != null && backupAge >= settings.backupReminderDays);

  const savePersonal = async () => {
    setSaving(true);
    try {
      await updateSettings({
        heightCm: height,
        birthDate: birthDate || undefined,
        maxHeartRate: maxHr,
      });
      toast.show('Datos personales guardados.', { tone: 'success' });
    } catch {
      toast.show('No se pudieron guardar los datos.', { tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        large
        title="Perfil"
        subtitle="Medidas, objetivos, preferencias y respaldos."
      />

      {!summary ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Sesiones" value={summary.completed.length} hint="completadas" />
          <Stat label="Rutinas" value={summary.routines.length} hint="activas" />
          <Stat
            label="Racha"
            value={`${settings.streakThresholdPct} %`}
            hint="umbral semanal"
          />
        </div>
      )}

      <Link to="/profile/backup" className="mt-3 block">
        <Card
          className={cn(
            'flex items-center gap-3',
            backupDue && 'border-warning/40 bg-warning/10',
          )}
        >
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              backupDue ? 'bg-warning/20 text-warning' : 'bg-success/15 text-success',
            )}
          >
            <Download className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              {backupDue ? 'Toca respaldar tus datos' : 'Respaldo al día'}
            </p>
            <p className="text-xs text-muted">
              {settings.lastBackupAt
                ? `Último respaldo: ${relativeDayLabel(settings.lastBackupAt.slice(0, 10))}`
                : 'Aún no has exportado un respaldo.'}
              {backupAge != null && backupAge >= settings.backupReminderDays
                ? ` · recordatorio cada ${settings.backupReminderDays} días`
                : ''}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </Card>
      </Link>

      <SectionTitle>Datos personales</SectionTitle>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Altura" hint="Para contexto corporal">
            <NumberInput
              value={height}
              onChange={setHeight}
              step={1}
              min={0}
              max={250}
              inputMode="numeric"
              suffix="cm"
              ariaLabel="Altura en centímetros"
            />
          </Field>
          <Field label="FC máxima" hint="Si la conoces, tiene prioridad">
            <NumberInput
              value={maxHr}
              onChange={setMaxHr}
              step={1}
              min={0}
              max={230}
              inputMode="numeric"
              suffix="ppm"
              ariaLabel="Frecuencia cardíaca máxima"
            />
          </Field>
        </div>
        <Field
          label="Fecha de nacimiento"
          hint="Opcional. Se usa para estimar la FC máxima con la fórmula de Tanaka."
        >
          <Input
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
        </Field>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void savePersonal()}
          disabled={saving}
        >
          <Save className="h-4 w-4" />
          {saving ? 'Guardando…' : 'Guardar datos personales'}
        </Button>
      </Card>

      <SectionTitle>Preferencias</SectionTitle>
      <Card className="space-y-4">
        <Field label="Unidades">
          <Segmented
            value={settings.units}
            onChange={(value) => void updateSettings({ units: value })}
            ariaLabel="Unidades de peso"
            options={[
              { value: 'kg', label: 'Kilogramos' },
              { value: 'lb', label: 'Libras' },
            ]}
          />
        </Field>

        <Field label="Tema">
          <Select
            value={settings.theme}
            onChange={(event) =>
              void updateSettings({ theme: event.target.value as (typeof THEMES)[number] })
            }
          >
            {THEMES.map((theme) => (
              <option key={theme} value={theme}>
                {theme === 'auto' ? 'Automático (sistema)' : theme === 'dark' ? 'Oscuro' : 'Claro'}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Objetivo principal">
          <Select
            value={settings.goal}
            onChange={(event) =>
              void updateSettings({ goal: event.target.value as (typeof GOALS)[number] })
            }
          >
            {GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {goalLabels[goal]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Asistente de IA"
          hint="Se usa por defecto al analizar sesiones, rutinas y progreso. El prompt se abre en tu cuenta del asistente."
        >
          <Segmented
            value={resolveLlmProvider(settings.llmProvider)}
            onChange={(value) => void updateSettings({ llmProvider: value })}
            ariaLabel="Asistente de IA"
            options={LLM_PROVIDERS.map((id) => ({
              value: id,
              label: LLM_PROVIDER_INFO[id].label,
            }))}
          />
        </Field>

        <Field label="La semana empieza el">
          <Segmented
            value={String(settings.weekStartsOn)}
            onChange={(value) => void updateSettings({ weekStartsOn: value === '1' ? 1 : 0 })}
            ariaLabel="Inicio de semana"
            options={[
              { value: '1', label: 'Lunes' },
              { value: '0', label: 'Domingo' },
            ]}
          />
        </Field>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Timer className="h-4 w-4 text-muted" />
              Descanso por defecto
            </p>
            <p className="text-xs text-muted">Se usa al crear rutinas y series nuevas.</p>
          </div>
          <div className="w-28 shrink-0">
            <NumberInput
              value={settings.defaultRestSeconds}
              onChange={(value) => void updateSettings({ defaultRestSeconds: value ?? 0 })}
              step={15}
              min={0}
              max={600}
              inputMode="numeric"
              suffix="s"
              ariaLabel="Descanso por defecto en segundos"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Volume2 className="h-4 w-4 text-muted" />
              Sonido al terminar el descanso
            </p>
            <p className="text-xs text-muted">Suena solo con Forge abierta.</p>
          </div>
          <Switch
            checked={settings.restSound}
            onChange={(checked) => void updateSettings({ restSound: checked })}
            label="Sonido al terminar el descanso"
          />
        </div>
      </Card>

      <SectionTitle>Entrenamiento y cálculo</SectionTitle>
      <Card className="space-y-4">
        <Field label="Fórmula de 1RM estimado">
          <Select
            value={settings.e1rmFormula}
            onChange={(event) =>
              void updateSettings({
                e1rmFormula: event.target.value as 'epley' | 'brzycki',
              })
            }
          >
            <option value="epley">Epley (más común)</option>
            <option value="brzycki">Brzycki (más conservadora en reps altas)</option>
          </Select>
        </Field>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Ajustar 1RM con RIR</p>
            <p className="text-xs text-muted">
              Si registras repeticiones en reserva, la estimación las considera.
            </p>
          </div>
          <Switch
            checked={settings.useRirForE1rm}
            onChange={(checked) => void updateSettings({ useRirForE1rm: checked })}
            label="Ajustar 1RM con RIR"
          />
        </div>

        <Field
          label="RIR máximo para serie efectiva"
          hint="Las series con RIR mayor a este valor se excluyen del volumen y de las series efectivas."
        >
          <NumberInput
            value={settings.effectiveSetMaxRir}
            onChange={(value) => void updateSettings({ effectiveSetMaxRir: value ?? 0 })}
            step={1}
            min={0}
            max={10}
            inputMode="numeric"
            ariaLabel="RIR máximo para serie efectiva"
          />
        </Field>

        <Field
          label="Peso de músculo secundario"
          hint="Porcentaje de serie que suma cada músculo secundario."
        >
          <NumberInput
            value={Math.round(settings.secondaryMuscleWeight * 100)}
            onChange={(value) =>
              void updateSettings({ secondaryMuscleWeight: (value ?? 0) / 100 })
            }
            step={5}
            min={0}
            max={100}
            inputMode="numeric"
            suffix="%"
            ariaLabel="Porcentaje de peso para músculos secundarios"
          />
        </Field>

        <Field
          label="Umbral de racha semanal"
          hint="Porcentaje de sesiones planificadas para considerar la semana cumplida."
        >
          <NumberInput
            value={settings.streakThresholdPct}
            onChange={(value) => void updateSettings({ streakThresholdPct: value ?? 0 })}
            step={5}
            min={0}
            max={100}
            inputMode="numeric"
            suffix="%"
            ariaLabel="Umbral de racha semanal"
          />
        </Field>

        <Field
          label="Recordatorio de respaldo"
          hint="Días entre recordatorios. Se muestra en Inicio y Perfil."
        >
          <NumberInput
            value={settings.backupReminderDays}
            onChange={(value) => void updateSettings({ backupReminderDays: value ?? 14 })}
            step={1}
            min={1}
            max={365}
            inputMode="numeric"
            suffix="días"
            ariaLabel="Días entre recordatorios de respaldo"
          />
        </Field>
      </Card>

      <SectionTitle>Ajustes y datos</SectionTitle>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <ProfileLink
          to="/profile/backup"
          icon={<Download className="h-4 w-4" />}
          title="Respaldo y exportación"
          description={
            settings.lastBackupAt
              ? `Último: ${relativeDayLabel(settings.lastBackupAt.slice(0, 10))}`
              : 'Exporta JSON cifrado o CSV'
          }
          badge={backupDue ? 'Pendiente' : undefined}
        />
        <ProfileLink
          to="/profile/mesocycles"
          icon={<CalendarRange className="h-4 w-4" />}
          title="Mesociclos"
          description="Semanas de acumulación, intensificación y descarga"
        />
        <ProfileLink
          to="/profile/health"
          icon={<HeartPulse className="h-4 w-4" />}
          title="Apple Health"
          description="Importa peso, VO₂ máx y FC en reposo"
        />
        <ProfileLink
          to="/profile/storage"
          icon={<Database className="h-4 w-4" />}
          title="Almacenamiento"
          description="Uso, persistencia y borrado total"
        />
        <ProfileLink
          to="/install"
          icon={<Smartphone className="h-4 w-4" />}
          title="Instalar en iPhone"
          description="Cómo agregar Forge a la pantalla de inicio"
        />
        <ProfileLink
          to="/glossary"
          icon={<BookOpen className="h-4 w-4" />}
          title="Glosario"
          description="1RM, RIR, %FC, VO₂ máx y volumen"
        />
        <ProfileLink
          to="/profile/about"
          icon={<Info className="h-4 w-4" />}
          title="Acerca de Forge"
          description="Privacidad, versión y principios local-first"
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link to="/progress/volume" className={buttonClass('secondary', 'md')}>
          <Flame className="h-4 w-4" />
          Volumen muscular
        </Link>
        <Link to="/measurements" className={buttonClass('secondary', 'md')}>
          <Ruler className="h-4 w-4" />
          Mediciones
        </Link>
      </div>

      <Card muted className="mt-3 flex items-start gap-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        <p className="text-[11px] leading-relaxed text-muted">
          Forge no tiene cuentas, nube ni analítica. Todo lo que configuras aquí queda en el
          almacenamiento local de este iPhone. Exporta un respaldo antes de cambiar de dispositivo u
          origen.
        </p>
      </Card>

      <p className="mt-5 text-center text-[11px] text-muted">
        Forge 0.1.0 · Hecho para entrenar sin conexión
      </p>

      <Button variant="ghost" className="mt-2 w-full" onClick={() => navigate('/')}>
        <UserRound className="h-4 w-4" />
        Volver al inicio
      </Button>
    </div>
  );
}

function ProfileLink({
  to,
  icon,
  title,
  description,
  badge,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0 active:bg-surface-2"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{title}</span>
          {badge && <Badge tone="warning">{badge}</Badge>}
        </span>
        <span className="block truncate text-xs text-muted">{description}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}
