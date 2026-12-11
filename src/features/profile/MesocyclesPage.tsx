import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import {
  CalendarRange,
  Check,
  Info,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  createNewMesocycle,
  deleteMesocycle,
  listMesocycles,
  saveMesocycle,
  setActiveMesocycle,
} from '@/data/repositories/mesocycles';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { mesocycleWeekIndex } from '@/domain/mesocycle';
import { formatDateShort, localISODate } from '@/domain/dates';
import { useToast } from '@/components/Toast';
import { ConfirmDialog, Sheet } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  NumberInput,
  PageHeader,
  SectionTitle,
  Select,
  Spinner,
  Textarea,
} from '@/components/ui';
import { muscleLabels, weekTypeLabels } from '@/i18n/es';
import { cn } from '@/lib/cn';
import type { Mesocycle, MesocycleWeek, MuscleGroup } from '@/domain/types';

const WEEK_TYPES: MesocycleWeek['type'][] = ['accumulation', 'intensification', 'deload'];

export function MesocyclesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(localISODate());
  const [creating, setCreating] = useState(false);

  const [weekEditor, setWeekEditor] = useState<{ id: string; index: number } | null>(null);
  const [weekDraft, setWeekDraft] = useState<MesocycleWeek | null>(null);
  const [targetsEditor, setTargetsEditor] = useState<string | null>(null);
  const [targetsDraft, setTargetsDraft] = useState<
    Partial<Record<MuscleGroup, { min: number; max: number }>>
  >({});
  const [deleteFor, setDeleteFor] = useState<Mesocycle | null>(null);
  const [busy, setBusy] = useState(false);

  const mesocycles = useLiveQuery(() => listMesocycles(), []);
  const active = mesocycles?.find((mesocycle) => mesocycle.active) ?? mesocycles?.[0];
  const editing = weekEditor
    ? mesocycles?.find((mesocycle) => mesocycle.id === weekEditor.id)
    : undefined;
  const targetsMeso = targetsEditor
    ? mesocycles?.find((mesocycle) => mesocycle.id === targetsEditor)
    : undefined;

  const create = async () => {
    if (name.trim().length < 2) {
      toast.show('Ponle un nombre al mesociclo.', { tone: 'danger' });
      return;
    }
    setCreating(true);
    try {
      const created = await createNewMesocycle(name.trim(), startDate);
      toast.show(`Mesociclo "${created.name}" creado.`, { tone: 'success' });
      setName('');
      setStartDate(localISODate());
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo crear.', {
        tone: 'danger',
      });
    } finally {
      setCreating(false);
    }
  };

  const openWeek = (mesocycle: Mesocycle, index: number) => {
    const week = mesocycle.weeks[index];
    if (!week) return;
    setWeekEditor({ id: mesocycle.id, index });
    setWeekDraft({ ...week });
  };

  const saveWeek = async () => {
    if (!editing || !weekEditor || !weekDraft) return;
    setBusy(true);
    try {
      await saveMesocycle({
        ...editing,
        weeks: editing.weeks.map((week, index) =>
          index === weekEditor.index ? { ...weekDraft, index } : week,
        ),
      });
      toast.show('Semana actualizada.', { tone: 'success' });
      setWeekEditor(null);
      setWeekDraft(null);
    } finally {
      setBusy(false);
    }
  };

  const openTargets = (mesocycle: Mesocycle) => {
    setTargetsEditor(mesocycle.id);
    setTargetsDraft({ ...mesocycle.volumeTargets });
  };

  const saveTargets = async () => {
    if (!targetsMeso) return;
    setBusy(true);
    try {
      const clean: Partial<Record<MuscleGroup, { min: number; max: number }>> = {};
      for (const muscle of MUSCLE_GROUPS) {
        const target = targetsDraft[muscle];
        if (target && target.min >= 0 && target.max >= target.min) {
          clean[muscle] = { min: target.min, max: target.max };
        }
      }
      await saveMesocycle({ ...targetsMeso, volumeTargets: clean });
      toast.show('Objetivos de volumen guardados.', { tone: 'success' });
      setTargetsEditor(null);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteFor) return;
    setBusy(true);
    try {
      await deleteMesocycle(deleteFor.id);
      toast.show('Mesociclo eliminado.', { tone: 'success' });
      setDeleteFor(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Mesociclos"
        subtitle="Semanas tipificadas con descarga planificada y objetivos de volumen."
        back={() => navigate('/profile')}
      />

      <Card className="space-y-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold">
            <Plus className="h-4 w-4 text-accent" />
            Nuevo mesociclo
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Se crea con 3 semanas de acumulación/intensificación y 1 de descarga. Luego puedes
            ajustar cada semana.
          </p>
        </div>
        <Field label="Nombre">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Bloque fuerza-hipetrofia"
          />
        </Field>
        <Field label="Fecha de inicio" hint="La semana 1 parte en esta fecha.">
          <Input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </Field>
        <Button
          variant="primary"
          className="w-full"
          onClick={() => void create()}
          disabled={creating}
        >
          <Sparkles className="h-4 w-4" />
          {creating ? 'Creando…' : 'Crear mesociclo'}
        </Button>
      </Card>

      <SectionTitle>Mis mesociclos</SectionTitle>
      {!mesocycles ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : mesocycles.length === 0 ? (
        <EmptyState
          icon={<CalendarRange className="h-7 w-7" />}
          title="Sin mesociclos"
          description="Crea uno para marcar semanas de descarga y comparar tu volumen con objetivos."
        />
      ) : (
        <div className="space-y-3">
          {mesocycles.map((mesocycle) => {
            const currentIndex = mesocycleWeekIndex(mesocycle, new Date());
            const isActive = active?.id === mesocycle.id;
            return (
              <Card key={mesocycle.id} className="p-0">
                <div className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold">{mesocycle.name}</p>
                      {isActive && (
                        <Badge tone="success">
                          <Check className="h-3 w-3" />
                          Activo
                        </Badge>
                      )}
                      {currentIndex != null && (
                        <Badge tone="accent">
                          Semana {currentIndex + 1}/{mesocycle.weeks.length}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      Inicio {formatDateShort(mesocycle.startDate)} ·{' '}
                      {mesocycle.weeks.length} semanas
                    </p>
                  </div>
                  {!isActive && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await setActiveMesocycle(mesocycle.id);
                        toast.show('Mesociclo activo.', { tone: 'success' });
                      }}
                    >
                      Activar
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 px-3 pb-3">
                  {mesocycle.weeks.map((week, index) => (
                    <button
                      key={week.index}
                      type="button"
                      onClick={() => openWeek(mesocycle, index)}
                      className={cn(
                        'rounded-xl border p-2 text-left transition-colors',
                        week.type === 'deload'
                          ? 'border-border bg-surface-3/40'
                          : 'border-border bg-surface-2',
                        currentIndex === index && 'ring-1 ring-accent',
                      )}
                    >
                      <p className="flex items-center justify-between gap-1 text-[11px] font-bold">
                        <span>Semana {index + 1}</span>
                        <Pencil className="h-3 w-3 text-muted" />
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 text-[10px] font-semibold',
                          week.type === 'deload' ? 'text-muted' : 'text-accent',
                        )}
                      >
                        {weekTypeLabels[week.type]}
                      </p>
                      <p className="text-[10px] text-muted">
                        Carga ×{week.loadFactor} · Vol. ×{week.volumeFactor}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 border-t border-border px-3 py-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    onClick={() => openTargets(mesocycle)}
                  >
                    <Target className="h-3.5 w-3.5" />
                    Objetivos de volumen
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteFor(mesocycle)}
                    aria-label={`Eliminar ${mesocycle.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card muted className="mt-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11px] leading-relaxed text-muted">
          Las semanas de descarga se marcan en gris en los gráficos y pausan las sugerencias de
          progresión. Una meseta planificada no es un estancamiento.
        </p>
      </Card>

      <Sheet
        open={weekDraft != null}
        onClose={() => {
          setWeekEditor(null);
          setWeekDraft(null);
        }}
        title={
          weekDraft && weekEditor
            ? `Semana ${weekEditor.index + 1} · ${weekTypeLabels[weekDraft.type]}`
            : 'Semana'
        }
        description="Ajusta la intención de la semana."
        footer={
          <Button variant="primary" className="w-full" onClick={() => void saveWeek()} disabled={busy}>
            Guardar semana
          </Button>
        }
      >
        {weekDraft && (
          <div className="space-y-4 pb-2">
            <Field label="Tipo de semana">
              <Select
                value={weekDraft.type}
                onChange={(event) =>
                  setWeekDraft({ ...weekDraft, type: event.target.value as MesocycleWeek['type'] })
                }
              >
                {WEEK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {weekTypeLabels[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Factor de carga" hint="1 = sin cambio">
                <NumberInput
                  value={weekDraft.loadFactor}
                  onChange={(value) => setWeekDraft({ ...weekDraft, loadFactor: value ?? 1 })}
                  step={0.025}
                  min={0.5}
                  max={1.5}
                />
              </Field>
              <Field label="Factor de volumen" hint="1 = sin cambio">
                <NumberInput
                  value={weekDraft.volumeFactor}
                  onChange={(value) => setWeekDraft({ ...weekDraft, volumeFactor: value ?? 1 })}
                  step={0.05}
                  min={0.2}
                  max={1.5}
                />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Reps mín.">
                <NumberInput
                  value={weekDraft.repsMin}
                  onChange={(value) => setWeekDraft({ ...weekDraft, repsMin: value })}
                  min={0}
                  inputMode="numeric"
                />
              </Field>
              <Field label="Reps máx.">
                <NumberInput
                  value={weekDraft.repsMax}
                  onChange={(value) => setWeekDraft({ ...weekDraft, repsMax: value })}
                  min={0}
                  inputMode="numeric"
                />
              </Field>
              <Field label="RIR objetivo">
                <NumberInput
                  value={weekDraft.targetRir}
                  onChange={(value) => setWeekDraft({ ...weekDraft, targetRir: value })}
                  min={0}
                  max={10}
                  inputMode="numeric"
                />
              </Field>
            </div>
            <Field label="Mensaje de la semana" hint="Aparece en Inicio, Entrenar y Progreso.">
              <Textarea
                value={weekDraft.summaryText ?? ''}
                onChange={(event) =>
                  setWeekDraft({ ...weekDraft, summaryText: event.target.value || undefined })
                }
                placeholder="Ej. Semana de recuperación: menos volumen y carga."
                className="min-h-16"
              />
            </Field>
          </div>
        )}
      </Sheet>

      <Sheet
        open={targetsEditor != null}
        onClose={() => setTargetsEditor(null)}
        title={targetsMeso ? `Objetivos · ${targetsMeso.name}` : 'Objetivos de volumen'}
        description="Series efectivas semanales mínimas y máximas por grupo muscular."
        size="full"
        footer={
          <Button variant="primary" className="w-full" onClick={() => void saveTargets()} disabled={busy}>
            Guardar objetivos
          </Button>
        }
      >
        <div className="space-y-2 pb-2">
          {MUSCLE_GROUPS.map((muscle) => {
            const target = targetsDraft[muscle];
            return (
              <div key={muscle} className="rounded-xl border border-border bg-surface-2 p-2.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">{muscleLabels[muscle]}</p>
                  {target && (
                    <span className="text-[10px] text-muted">
                      {target.min}–{target.max} series
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumberInput
                    value={target?.min}
                    onChange={(value) =>
                      setTargetsDraft((current) => ({
                        ...current,
                        [muscle]: {
                          min: value ?? 0,
                          max: current[muscle]?.max ?? value ?? 0,
                        },
                      }))
                    }
                    min={0}
                    max={50}
                    inputMode="numeric"
                    suffix="mín"
                    ariaLabel={`Mínimo de series para ${muscleLabels[muscle]}`}
                  />
                  <NumberInput
                    value={target?.max}
                    onChange={(value) =>
                      setTargetsDraft((current) => ({
                        ...current,
                        [muscle]: {
                          min: current[muscle]?.min ?? 0,
                          max: value ?? 0,
                        },
                      }))
                    }
                    min={0}
                    max={50}
                    inputMode="numeric"
                    suffix="máx"
                    ariaLabel={`Máximo de series para ${muscleLabels[muscle]}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteFor)}
        onClose={() => setDeleteFor(null)}
        onConfirm={() => void remove()}
        title="Eliminar mesociclo"
        message="Las sesiones pasadas conservan su referencia, pero se perderán los objetivos y semanas de este mesociclo. ¿Eliminar?"
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}
