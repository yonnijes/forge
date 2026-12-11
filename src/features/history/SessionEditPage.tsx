import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { HeartPulse, Plus, Save, Trash2 } from 'lucide-react';
import {
  addSet,
  completeSet,
  deleteSession,
  getSessionBundle,
  removeSet,
  restoreSet,
  updateSessionDate,
  updateSessionMeta,
  updateSetValues,
} from '@/data/repositories/sessions';
import { useSettings } from '@/app/SettingsProvider';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/Sheet';
import {
  Button,
  Card,
  Field,
  Input,
  NumberInput,
  PageHeader,
  Spinner,
  Textarea,
} from '@/components/ui';
import { SetRow, type SetFormValues } from '@/features/workout/SetRow';
import { formatDateHuman } from '@/domain/dates';
import type { SetEntry } from '@/domain/types';

export function SessionEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [notes, setNotes] = useState('');
  const [avgHr, setAvgHr] = useState<number | undefined>();
  const [maxHr, setMaxHr] = useState<number | undefined>();
  const [localDate, setLocalDate] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const data = useLiveQuery(() => getSessionBundle(id), [id]);

  useEffect(() => {
    if (!data || initialized) return;
    setNotes(data.session.notes ?? '');
    setAvgHr(data.session.avgHeartRate);
    setMaxHr(data.session.maxHeartRate);
    setLocalDate(data.session.localDate);
    setInitialized(true);
  }, [data, initialized]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { session } = data;

  const saveMeta = async () => {
    setSaving(true);
    try {
      const time = session.startedAt.slice(11);
      const startedAtIso =
        localDate && localDate !== session.localDate ? `${localDate}T${time}` : undefined;
      if (startedAtIso) await updateSessionDate(session.id, localDate, startedAtIso);
      await updateSessionMeta(session.id, {
        notes: notes.trim() || undefined,
        avgHeartRate: avgHr,
        maxHeartRate: maxHr,
      });
      toast.show('Sesión actualizada.', { tone: 'success' });
      setInitialized(false);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo guardar.', {
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  const saveSet = async (set: SetEntry, values: SetFormValues) => {
    try {
      if (set.completed) await updateSetValues(set.id, values);
      else await completeSet(set.id, values);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo guardar la serie.', {
        tone: 'danger',
      });
    }
  };

  const removeSetEntry = async (set: SetEntry) => {
    const removed = await removeSet(set.id);
    if (!removed) return;
    toast.show('Serie eliminada.', {
      action: { label: 'Deshacer', onClick: () => void restoreSet(removed) },
    });
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteSession(session.id);
      toast.show('Sesión eliminada. Récords recalculados.', { tone: 'success' });
      navigate('/history', { replace: true });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Editar sesión"
        subtitle={`${session.routineNameSnapshot ?? 'Sesión libre'} · ${formatDateHuman(session.localDate)}`}
        back={() => navigate(`/history/${session.id}`)}
      />

      <Card className="space-y-3">
        <Field label="Fecha">
          <Input
            type="date"
            value={localDate}
            onChange={(event) => setLocalDate(event.target.value)}
          />
        </Field>
        <Field label="Notas de sesión">
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Sensaciones, contexto, molestias…"
          />
        </Field>
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <HeartPulse className="h-3.5 w-3.5" />
            Frecuencia cardíaca manual
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="FC promedio">
              <NumberInput
                value={avgHr}
                onChange={setAvgHr}
                min={0}
                max={260}
                inputMode="numeric"
                suffix="ppm"
              />
            </Field>
            <Field label="FC máxima">
              <NumberInput
                value={maxHr}
                onChange={setMaxHr}
                min={0}
                max={260}
                inputMode="numeric"
                suffix="ppm"
              />
            </Field>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            La app no lee datos de salud automáticamente. Puedes importar peso, VO₂ máx y FC en
            reposo desde Perfil → Apple Health.
          </p>
        </div>
        <Button
          variant="primary"
          className="w-full"
          onClick={() => void saveMeta()}
          disabled={saving}
        >
          <Save className="h-4 w-4" />
          {saving ? 'Guardando…' : 'Guardar datos de la sesión'}
        </Button>
      </Card>

      <div className="mt-4">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Series</h2>
        <div className="space-y-3">
          {data.exercises.map((exercise) => {
            const sets = data.sets
              .filter((set) => set.sessionExerciseId === exercise.id)
              .sort((a, b) => a.order - b.order);
            return (
              <Card key={exercise.id} className="p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{exercise.exerciseSnapshot.name}</p>
                    <p className="text-xs text-muted">
                      {sets.filter((set) => set.completed).length} de {sets.length} series
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void addSet(exercise.id)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Serie
                  </Button>
                </div>
                <div className="space-y-1.5">
                  {sets.map((set, index) => (
                    <SetRow
                      key={set.id}
                      set={set}
                      index={index}
                      units={settings.units}
                      onSave={(values) => saveSet(set, values)}
                      onRemove={() => void removeSetEntry(set)}
                    />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Button
        variant="ghost"
        className="mt-4 w-full"
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 className="h-4 w-4 text-danger" />
        Eliminar sesión
      </Button>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="Eliminar sesión"
        message="Se eliminarán la sesión y sus series, y se recalcularán los récords. No se puede deshacer."
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}
