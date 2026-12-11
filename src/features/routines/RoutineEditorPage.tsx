import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Dumbbell,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { getRoutine, createRoutine, updateRoutine } from '@/data/repositories/routines';
import { getExercisesByIds } from '@/data/repositories/exercises';
import { useSettings } from '@/app/SettingsProvider';
import { ExercisePicker } from '@/components/ExercisePicker';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  NumberInput,
  PageHeader,
  Select,
  Spinner,
  Textarea,
  buttonClass,
} from '@/components/ui';
import { weekdayLabels, weekdayLabelsLong } from '@/i18n/es';
import { formatPlanned } from '@/lib/display';
import type { Exercise, ProgressionRule, RoutineItem } from '@/domain/types';

const RULE_LABELS: Record<ProgressionRule['type'], string> = {
  double_progression: 'Doble progresión',
  linear: 'Lineal',
  rir_based: 'Según RIR',
  none: 'Sin sugerencias',
};

function newItem(exercise: Exercise, order: number, defaultRest: number): RoutineItem {
  const timed = exercise.trackingType === 'timed';
  return {
    exerciseId: exercise.id,
    order,
    sets: 3,
    repsMin: timed ? 0 : 8,
    repsMax: timed ? 0 : 12,
    restSeconds: defaultRest,
    targetDurationSeconds: timed ? 30 : undefined,
    progressionRule: {
      type: 'double_progression',
      weightIncrementKg: exercise.trackingType === 'weight_reps' ? 2.5 : 1,
    },
  };
}

export function RoutineEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const isEdit = Boolean(id);

  const existing = useLiveQuery(async () => (id ? await getRoutine(id) : null), [id]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [items, setItems] = useState<RoutineItem[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!existing || initialized) return;
    setName(existing.name);
    setDescription(existing.description ?? '');
    setWeekdays(existing.weekdays);
    setItems([...existing.items].sort((a, b) => a.order - b.order));
    setInitialized(true);
  }, [existing, initialized]);

  const itemsKey = items.map((item) => item.exerciseId).join(',');
  const exerciseMap = useLiveQuery(
    async () => getExercisesByIds(items.map((item) => item.exerciseId)),
    [itemsKey],
  );

  const summary = useMemo(() => {
    const totalSets = items.reduce((sum, item) => sum + item.sets, 0);
    const minutes = items.reduce(
      (sum, item) => sum + (item.restSeconds * Math.max(0, item.sets - 1)) / 60,
      0,
    );
    return { totalSets, restMinutes: Math.round(minutes) };
  }, [items]);

  const addExercise = (exercise: Exercise) => {
    setItems((current) => [...current, newItem(exercise, current.length, settings.defaultRestSeconds)]);
  };

  const patchItem = (index: number, patch: Partial<RoutineItem>) => {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  };

  const move = (index: number, direction: -1 | 1) => {
    setItems((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const temp = next[index];
      const other = next[target];
      if (!temp || !other) return current;
      next[index] = other;
      next[target] = temp;
      return next.map((item, order) => ({ ...item, order }));
    });
  };

  const removeItem = (index: number) => {
    const removed = items[index];
    setItems((current) =>
      current.filter((_, itemIndex) => itemIndex !== index).map((item, order) => ({ ...item, order })),
    );
    if (removed) {
      toast.show('Ejercicio quitado de la rutina.', {
        action: {
          label: 'Deshacer',
          onClick: () =>
            setItems((current) => {
              const next = [...current];
              next.splice(Math.min(index, next.length), 0, removed);
              return next.map((item, order) => ({ ...item, order }));
            }),
        },
      });
    }
  };

  const save = async () => {
    if (name.trim().length < 2) {
      setError('Ponle un nombre a la rutina.');
      return;
    }
    if (items.length === 0) {
      setError('Agrega al menos un ejercicio.');
      return;
    }
    for (const item of items) {
      if (item.sets < 1) {
        setError('Cada ejercicio necesita al menos una serie.');
        return;
      }
      if (item.repsMin > item.repsMax) {
        setError('El rango de repeticiones tiene el mínimo mayor que el máximo.');
        return;
      }
    }
    setError(undefined);
    setBusy(true);
    try {
      const input = {
        name: name.trim(),
        description: description.trim() || undefined,
        weekdays,
        items,
      };
      if (id) {
        await updateRoutine(id, input);
        toast.show('Rutina guardada.', { tone: 'success' });
      } else {
        await createRoutine(input);
        toast.show('Rutina creada.', { tone: 'success' });
      }
      navigate('/routines');
    } catch (err) {
      toast.show(err instanceof Error ? err.message : 'No se pudo guardar.', { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  if (isEdit && existing === undefined) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const editingItem = editingIndex != null ? items[editingIndex] : undefined;
  const editingExercise = editingItem
    ? exerciseMap?.get(editingItem.exerciseId)
    : undefined;

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Editar rutina' : 'Nueva rutina'}
        subtitle="Define el plan; después puedes ajustarlo en cualquier momento."
        back={() => navigate(-1)}
      />

      <div className="space-y-4">
        <Field label="Nombre" htmlFor="routine-name">
          <Input
            id="routine-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Push A"
            autoFocus={!isEdit}
          />
        </Field>
        <Field label="Descripción" hint="Opcional">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Enfoque, notas del plan…"
            className="min-h-16"
          />
        </Field>
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Días sugeridos
          </p>
          <div className="grid grid-cols-7 gap-1">
            {weekdayLabels.map((label, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={weekdays.includes(index)}
                aria-label={weekdayLabelsLong[index]}
                onClick={() =>
                  setWeekdays((current) =>
                    current.includes(index)
                      ? current.filter((day) => day !== index)
                      : [...current, index].sort(),
                  )
                }
                className={`flex h-11 items-center justify-center rounded-lg border text-xs font-bold ${
                  weekdays.includes(index)
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-border bg-surface-2 text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold">Ejercicios</p>
            <p className="text-xs text-muted">
              {items.length} ejercicios · {summary.totalSets} series · ~{summary.restMinutes} min de
              descanso
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
            <Plus className="h-4 w-4" />
            Agregar
          </Button>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="h-6 w-6" />}
            title="Sin ejercicios todavía"
            description="Agrega ejercicios de la biblioteca o crea uno propio."
            action={
              <Button variant="primary" size="sm" onClick={() => setPickerOpen(true)}>
                <Plus className="h-4 w-4" />
                Elegir ejercicio
              </Button>
            }
          />
        ) : (
          <div className="space-y-2">
            {items.map((item, index) => {
              const exercise = exerciseMap?.get(item.exerciseId);
              const tracking = exercise?.trackingType ?? 'weight_reps';
              return (
                <Card key={`${item.exerciseId}-${index}`} className="p-3">
                  <div className="flex items-start gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setEditingIndex(index)}
                    >
                      <p className="truncate text-sm font-bold">
                        {exercise?.name ?? 'Ejercicio'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatPlanned(
                          {
                            sets: item.sets,
                            repsMin: item.repsMin,
                            repsMax: item.repsMax,
                            targetWeightKg: item.targetWeightKg,
                            targetRir: item.targetRir,
                            restSeconds: item.restSeconds,
                            targetDurationSeconds: item.targetDurationSeconds,
                          },
                          tracking,
                          settings.units,
                        )}
                      </p>
                      {item.supersetGroup && (
                        <span className="mt-1 inline-flex h-6 items-center rounded-full bg-accent/15 px-2 text-[10px] font-semibold text-accent">
                          Superserie {item.supersetGroup}
                        </span>
                      )}
                    </button>
                    <div className="flex flex-col">
                      <button
                        type="button"
                        aria-label="Subir"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        className="flex h-7 w-7 items-center justify-center text-muted disabled:opacity-20"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Bajar"
                        onClick={() => move(index, 1)}
                        disabled={index === items.length - 1}
                        className="flex h-7 w-7 items-center justify-center text-muted disabled:opacity-20"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Editar ejercicio de la rutina"
                      onClick={() => setEditingIndex(index)}
                      className="flex h-9 w-9 items-center justify-center text-muted"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Quitar ejercicio"
                      onClick={() => removeItem(index)}
                      className="flex h-9 w-9 items-center justify-center text-muted"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {error && <p className="text-sm font-medium text-danger">{error}</p>}

        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={() => void save()}
          disabled={busy}
        >
          <Save className="h-4 w-4" />
          {busy ? 'Guardando…' : isEdit ? 'Guardar rutina' : 'Crear rutina'}
        </Button>
        <Link to="/exercises" className={buttonClass('ghost', 'md', 'w-full')}>
          Administrar biblioteca de ejercicios
        </Link>
      </div>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={addExercise}
        title="Agregar ejercicio a la rutina"
      />

      <Sheet
        open={editingItem != null}
        onClose={() => setEditingIndex(null)}
        title={editingExercise?.name ?? 'Ejercicio'}
        description="Series, repeticiones y descanso"
        footer={
          <Button variant="primary" className="w-full" onClick={() => setEditingIndex(null)}>
            Listo
          </Button>
        }
      >
        {editingItem && editingIndex != null && (
          <div className="space-y-4 pb-2">
            <div className="grid grid-cols-3 gap-2">
              <Field label="Series">
                <NumberInput
                  value={editingItem.sets}
                  onChange={(value) => patchItem(editingIndex, { sets: value ?? 1 })}
                  min={1}
                  max={15}
                  inputMode="numeric"
                />
              </Field>
              <Field label="Reps mín.">
                <NumberInput
                  value={editingItem.repsMin}
                  onChange={(value) => patchItem(editingIndex, { repsMin: value ?? 0 })}
                  min={0}
                  inputMode="numeric"
                  disabled={editingExercise?.trackingType === 'timed'}
                />
              </Field>
              <Field label="Reps máx.">
                <NumberInput
                  value={editingItem.repsMax}
                  onChange={(value) => patchItem(editingIndex, { repsMax: value ?? 0 })}
                  min={0}
                  inputMode="numeric"
                  disabled={editingExercise?.trackingType === 'timed'}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Peso objetivo" hint="Opcional">
                <NumberInput
                  value={editingItem.targetWeightKg}
                  onChange={(value) => patchItem(editingIndex, { targetWeightKg: value })}
                  min={0}
                  step={0.5}
                  suffix={settings.units}
                />
              </Field>
              <Field label="RIR objetivo">
                <NumberInput
                  value={editingItem.targetRir}
                  onChange={(value) => patchItem(editingIndex, { targetRir: value })}
                  min={0}
                  max={10}
                  inputMode="numeric"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Descanso (s)">
                <NumberInput
                  value={editingItem.restSeconds}
                  onChange={(value) => patchItem(editingIndex, { restSeconds: value ?? 0 })}
                  min={0}
                  step={15}
                  inputMode="numeric"
                />
              </Field>
              {(editingExercise?.trackingType === 'timed' ||
                editingExercise?.trackingType === 'reps_time') && (
                <Field label="Duración objetivo (s)">
                  <NumberInput
                    value={editingItem.targetDurationSeconds}
                    onChange={(value) =>
                      patchItem(editingIndex, { targetDurationSeconds: value })
                    }
                    min={0}
                    step={5}
                    inputMode="numeric"
                  />
                </Field>
              )}
            </div>
            <Field label="Superserie" hint="Opcional. Usa la misma letra en ejercicios seguidos.">
              <Input
                value={editingItem.supersetGroup ?? ''}
                onChange={(event) =>
                  patchItem(editingIndex, { supersetGroup: event.target.value || undefined })
                }
                placeholder="Ej. A"
              />
            </Field>
            <Field label="Regla de progresión">
              <Select
                value={editingItem.progressionRule?.type ?? 'none'}
                onChange={(event) => {
                  const type = event.target.value as ProgressionRule['type'];
                  patchItem(editingIndex, {
                    progressionRule:
                      type === 'none'
                        ? undefined
                        : {
                            type,
                            weightIncrementKg:
                              editingItem.progressionRule?.weightIncrementKg ?? 2.5,
                          },
                  });
                }}
              >
                {(Object.keys(RULE_LABELS) as ProgressionRule['type'][]).map((type) => (
                  <option key={type} value={type}>
                    {RULE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </Field>
            {editingItem.progressionRule && editingItem.progressionRule.type !== 'none' && (
              <Field label="Incremento de carga" hint="Se usa al sugerir subir peso.">
                <NumberInput
                  value={editingItem.progressionRule.weightIncrementKg}
                  onChange={(value) =>
                    patchItem(editingIndex, {
                      progressionRule: {
                        ...(editingItem.progressionRule as ProgressionRule),
                        weightIncrementKg: value ?? 2.5,
                      },
                    })
                  }
                  min={0}
                  step={0.5}
                  suffix={settings.units}
                />
              </Field>
            )}
            <Field label="Notas del ejercicio">
              <Textarea
                value={editingItem.notes ?? ''}
                onChange={(event) => patchItem(editingIndex, { notes: event.target.value || undefined })}
                placeholder="Técnica, tempo, recordatorios…"
                className="min-h-16"
              />
            </Field>
          </div>
        )}
      </Sheet>
    </div>
  );
}
