import { useEffect, useState } from 'react';
import { Check, Pencil, StickyNote, Trash2, Undo2 } from 'lucide-react';
import { Badge, Button, NumberInput, Select } from '@/components/ui';
import { formatSetValues } from '@/lib/display';
import { setKindLabels } from '@/i18n/es';
import { cn } from '@/lib/cn';
import type { SetEntry, SetKind, Units } from '@/domain/types';

export interface SetFormValues {
  weightKg?: number;
  addedWeightKg?: number;
  assistanceKg?: number;
  reps?: number;
  durationSeconds?: number;
  rir?: number;
  kind: SetKind;
  notes?: string;
}

function valuesFromSet(set: SetEntry): SetFormValues {
  return {
    weightKg: set.weightKg,
    addedWeightKg: set.addedWeightKg,
    assistanceKg: set.assistanceKg,
    reps: set.reps,
    durationSeconds: set.durationSeconds,
    rir: set.rir,
    kind: set.kind,
    notes: set.notes,
  };
}

export function SetRow({
  set,
  index,
  units,
  onSave,
  onUndo,
  onRemove,
  readOnly,
}: {
  set: SetEntry;
  index: number;
  units: Units;
  onSave: (values: SetFormValues) => Promise<void> | void;
  onUndo?: () => void;
  onRemove?: () => void;
  readOnly?: boolean;
}) {
  const [values, setValues] = useState<SetFormValues>(() => valuesFromSet(set));
  const [editing, setEditing] = useState(!set.completed);
  const [notesOpen, setNotesOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setValues(valuesFromSet(set));
    setEditing(!set.completed);
    // Sincroniza el formulario local cuando la serie cambia en la base.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    set.id,
    set.completed,
    set.weightKg,
    set.addedWeightKg,
    set.assistanceKg,
    set.reps,
    set.durationSeconds,
    set.rir,
    set.kind,
  ]);

  const patch = (next: Partial<SetFormValues>) =>
    setValues((current) => ({ ...current, ...next }));

  const submit = async () => {
    setBusy(true);
    try {
      await onSave(values);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const tracking = set.trackingType;
  const hasPr = (set.prTypes?.length ?? 0) > 0;
  const warmup = values.kind === 'warmup';

  return (
    <div
      className={cn(
        'rounded-xl border p-2.5 transition-colors',
        set.completed
          ? warmup
            ? 'border-warning/30 bg-warning/5'
            : 'border-success/30 bg-success/5'
          : 'border-border bg-surface-2',
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
            set.completed ? 'bg-success text-white' : 'bg-surface-3 text-muted',
          )}
        >
          {set.completed ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">
            {set.completed ? formatSetValues(set, units) : `Serie ${index + 1}`}
          </p>
          <p className="text-[10px] text-muted">
            {setKindLabels[values.kind]}
            {warmup ? ' · no cuenta para volumen ni récords' : ''}
          </p>
        </div>
        {hasPr && <Badge tone="accent">Récord</Badge>}
        {set.completed && onUndo && (
          <button
            type="button"
            aria-label="Deshacer completado"
            onClick={onUndo}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-3"
          >
            <Undo2 className="h-4 w-4" />
          </button>
        )}
        {onRemove && !readOnly && (
          <button
            type="button"
            aria-label="Eliminar serie"
            onClick={onRemove}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-3"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {!editing && set.completed ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {set.rir != null && <Badge tone="neutral">RIR {set.rir}</Badge>}
            {set.e1rmKg != null && <Badge tone="info">1RM ~{Math.round(set.e1rmKg)} kg</Badge>}
            {set.volumeKg != null && set.volumeKg > 0 && (
              <Badge tone="neutral">Vol. {Math.round(set.volumeKg)} kg</Badge>
            )}
          </div>
          {!readOnly && (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <div className="flex items-end gap-2">
            {(tracking === 'weight_reps' || tracking === 'weighted_bodyweight') && (
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">
                  {tracking === 'weighted_bodyweight' ? 'Lastre' : 'Peso'}
                </span>
                <NumberInput
                  value={
                    tracking === 'weighted_bodyweight'
                      ? values.addedWeightKg
                      : values.weightKg
                  }
                  onChange={(value) =>
                    patch(
                      tracking === 'weighted_bodyweight'
                        ? { addedWeightKg: value }
                        : { weightKg: value },
                    )
                  }
                  step={tracking === 'weighted_bodyweight' ? 0.5 : 2.5}
                  min={0}
                  suffix={units}
                  ariaLabel="Peso"
                  disabled={readOnly || busy}
                />
              </label>
            )}
            {tracking === 'assisted' && (
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Asistencia
                </span>
                <NumberInput
                  value={values.assistanceKg}
                  onChange={(value) => patch({ assistanceKg: value })}
                  step={2.5}
                  min={0}
                  suffix={units}
                  ariaLabel="Asistencia"
                  disabled={readOnly || busy}
                />
              </label>
            )}
            {tracking !== 'timed' && (
              <label className="w-24 shrink-0">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Reps
                </span>
                <NumberInput
                  value={values.reps}
                  onChange={(value) => patch({ reps: value })}
                  step={1}
                  min={0}
                  inputMode="numeric"
                  ariaLabel="Repeticiones"
                  disabled={readOnly || busy}
                />
              </label>
            )}
            {(tracking === 'timed' || tracking === 'reps_time') && (
              <label className="w-28 shrink-0">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Tiempo (s)
                </span>
                <NumberInput
                  value={values.durationSeconds}
                  onChange={(value) => patch({ durationSeconds: value })}
                  step={5}
                  min={0}
                  inputMode="numeric"
                  ariaLabel="Duración en segundos"
                  disabled={readOnly || busy}
                />
              </label>
            )}
            {tracking !== 'timed' && (
              <label className="w-20 shrink-0">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">
                  RIR
                </span>
                <NumberInput
                  value={values.rir}
                  onChange={(value) => patch({ rir: value })}
                  step={1}
                  min={0}
                  max={10}
                  inputMode="numeric"
                  ariaLabel="RIR"
                  disabled={readOnly || busy}
                />
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={values.kind}
              onChange={(event) => patch({ kind: event.target.value as SetKind })}
              aria-label="Tipo de serie"
              className="h-9 flex-1 text-xs"
              disabled={readOnly || busy}
            >
              {(Object.keys(setKindLabels) as SetKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {setKindLabels[kind]}
                </option>
              ))}
            </Select>
            <button
              type="button"
              onClick={() => setNotesOpen((open) => !open)}
              aria-label="Notas de la serie"
              aria-expanded={notesOpen}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                values.notes ? 'text-accent' : 'text-muted',
                'hover:bg-surface-3',
              )}
            >
              <StickyNote className="h-4 w-4" />
            </button>
            {!readOnly && (
              <Button
                variant={set.completed ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => void submit()}
                disabled={busy}
                className="shrink-0"
              >
                <Check className="h-4 w-4" />
                {set.completed ? 'Guardar' : 'Hecha'}
              </Button>
            )}
          </div>

          {notesOpen && (
            <textarea
              value={values.notes ?? ''}
              onChange={(event) => patch({ notes: event.target.value })}
              placeholder="Sensaciones, molestias, técnica…"
              aria-label="Notas de la serie"
              className="min-h-16 w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent"
              disabled={readOnly || busy}
            />
          )}
        </div>
      )}
    </div>
  );
}
