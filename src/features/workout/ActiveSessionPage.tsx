import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Dumbbell,
  Flame,
  Plus,
  RefreshCcw,
  StickyNote,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  addExerciseToSession,
  addSet,
  applyProgressionToSession,
  clearRestTimer,
  completeSet,
  countExerciseSessions,
  discardSession,
  finishSession,
  getLastResultForExercise,
  getSessionBundle,
  removeExerciseFromSession,
  removeSet,
  replaceExerciseInSession,
  restoreSessionExercise,
  restoreSet,
  setWakeLockWanted,
  uncompleteSet,
  updateSessionExerciseNotes,
  updateSetValues,
  adjustRestTimer,
} from '@/data/repositories/sessions';
import { getExerciseRecords } from '@/data/repositories/exercises';
import { getMesocycle } from '@/data/repositories/mesocycles';
import { isDeloadWeek } from '@/domain/mesocycle';
import { suggestProgression } from '@/domain/progression';
import type { ProgressionSuggestion } from '@/domain/progression';
import { formatClock, formatDateShort } from '@/domain/dates';
import { formatWeight } from '@/domain/units';
import { useSettings } from '@/app/SettingsProvider';
import { useElapsedSeconds, useRestTimer, useWakeLock } from '@/hooks/workout';
import { useToast } from '@/components/Toast';
import { ExercisePicker } from '@/components/ExercisePicker';
import { ConfirmDialog, Sheet } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  Spinner,
} from '@/components/ui';
import { SetRow, type SetFormValues } from './SetRow';
import { RestTimerBar } from './RestTimerBar';
import { formatPlanned, formatRecordValue, formatSetValues } from '@/lib/display';
import { recordLabels } from '@/i18n/es';
import { unlockAudio } from '@/lib/audio';
import { cn } from '@/lib/cn';
import type { SessionExercise, SetEntry } from '@/domain/types';

export function ActiveSessionPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [pickerMode, setPickerMode] = useState<'add' | { replace: string } | null>(null);
  const [notesFor, setNotesFor] = useState<SessionExercise | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [handledSuggestions, setHandledSuggestions] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const data = useLiveQuery(async () => {
    const bundle = await getSessionBundle(sessionId);
    if (!bundle) return null;
    const mesocycle = bundle.session.mesocycleId
      ? await getMesocycle(bundle.session.mesocycleId)
      : undefined;
    const extras = await Promise.all(
      bundle.exercises.map(async (exercise) => {
        const [last, count, records] = await Promise.all([
          getLastResultForExercise(exercise.exerciseId, bundle.session.id),
          countExerciseSessions(exercise.exerciseId, bundle.session.id),
          getExerciseRecords(exercise.exerciseId),
        ]);
        return { sessionExerciseId: exercise.id, last, count, records };
      }),
    );
    return {
      bundle,
      mesocycle,
      extras: new Map(extras.map((extra) => [extra.sessionExerciseId, extra])),
    };
  }, [sessionId]);

  const rest = useRestTimer();
  const elapsed = useElapsedSeconds(data?.bundle.session.startedAt);
  const awake = useWakeLock(true);

  const suggestions = useMemo(() => {
    const map = new Map<string, ProgressionSuggestion>();
    if (!data) return map;
    const week =
      data.mesocycle && data.bundle.session.weekIndex != null
        ? (data.mesocycle.weeks[data.bundle.session.weekIndex] ?? null)
        : null;
    for (const exercise of data.bundle.exercises) {
      const rule = exercise.planned.progressionRule;
      const extra = data.extras.get(exercise.id);
      if (!rule || !extra?.last || handledSuggestions.has(exercise.id)) continue;
      const suggestion = suggestProgression({
        rule,
        trackingType: exercise.exerciseSnapshot.trackingType,
        lastSets: extra.last.sets,
        plannedSets: exercise.planned.sets,
        target: exercise.planned,
        currentWeightKg: exercise.planned.targetWeightKg,
        sessionCount: extra.count,
        isDeloadWeek: isDeloadWeek(week),
      });
      if (suggestion && suggestion.action !== 'maintain') {
        map.set(exercise.id, suggestion);
      }
    }
    return map;
  }, [data, handledSuggestions]);

  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { bundle } = data;
  const { session } = bundle;
  const inProgress = session.status === 'in_progress';
  const totalSets = bundle.sets.length;
  const completedSets = bundle.sets.filter((set) => set.completed).length;
  const pendingSets = totalSets - completedSets;

  const grouped = bundle.exercises.map((exercise) => ({
    exercise,
    sets: bundle.sets
      .filter((set) => set.sessionExerciseId === exercise.id)
      .sort((a, b) => a.order - b.order),
  }));

  const handleSave = async (set: SetEntry, values: SetFormValues) => {
    unlockAudio();
    try {
      if (set.completed) {
        await updateSetValues(set.id, values);
      } else {
        await completeSet(set.id, values);
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo guardar la serie.', {
        tone: 'danger',
      });
    }
  };

  const handleRemoveSet = async (set: SetEntry) => {
    const removed = await removeSet(set.id);
    if (!removed) return;
    toast.show('Serie eliminada.', {
      action: {
        label: 'Deshacer',
        onClick: () => void restoreSet(removed),
      },
    });
  };

  const handleRemoveExercise = async (exercise: SessionExercise, sets: SetEntry[]) => {
    await removeExerciseFromSession(exercise.id);
    toast.show('Ejercicio quitado de la sesión.', {
      action: {
        label: 'Deshacer',
        onClick: () => void restoreSessionExercise(exercise, sets),
      },
    });
  };

  const handleAddExercise = async (exerciseId: string) => {
    try {
      await addExerciseToSession(session.id, exerciseId);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo agregar el ejercicio.', {
        tone: 'danger',
      });
    }
  };

  const handleReplace = async (sessionExerciseId: string, exerciseId: string) => {
    try {
      await replaceExerciseInSession(sessionExerciseId, exerciseId);
      toast.show('Ejercicio reemplazado.', { tone: 'success' });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo reemplazar.', {
        tone: 'danger',
      });
    }
  };

  const saveNotes = async () => {
    if (!notesFor) return;
    await updateSessionExerciseNotes(notesFor.id, notesDraft.trim() || undefined);
    setNotesFor(null);
  };

  const finish = async (status: 'completed' | 'incomplete') => {
    setBusy(true);
    try {
      await setWakeLockWanted(false);
      await finishSession(session.id, status);
      navigate(`/workout/summary/${session.id}`, { replace: true });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo finalizar.', {
        tone: 'danger',
      });
    } finally {
      setBusy(false);
      setConfirmFinish(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    try {
      await discardSession(session.id);
      navigate('/', { replace: true });
    } finally {
      setBusy(false);
      setConfirmDiscard(false);
    }
  };

  const askFinish = () => {
    if (pendingSets > 0) setConfirmFinish(true);
    else void finish('completed');
  };

  const acceptSuggestion = async (
    exercise: SessionExercise,
    suggestion: ProgressionSuggestion,
  ) => {
    if (suggestion.weightKg == null) return;
    await applyProgressionToSession(exercise.id, suggestion.weightKg, session.routineId);
    setHandledSuggestions((current) => new Set(current).add(exercise.id));
    toast.show('Sugerencia aplicada a las series pendientes.', { tone: 'success' });
  };

  const dismissSuggestion = (exerciseId: string) => {
    setHandledSuggestions((current) => new Set(current).add(exerciseId));
  };

  const toggleCollapsed = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className={cn('min-h-dvh bg-bg', rest.active ? 'pb-40' : 'pb-10')}>
      <div className="mx-auto w-full max-w-md px-4">
        <header className="safe-top flex items-center gap-2 py-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/')}
            aria-label="Minimizar sesión y volver al inicio"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold">
              {session.routineNameSnapshot ?? 'Sesión libre'}
            </h1>
            <p className="tabular text-xs text-muted">
              {formatClock(elapsed)} · {completedSets}/{totalSets} series
            </p>
          </div>
          <Badge tone={awake ? 'success' : 'neutral'}>
            <Zap className="h-3 w-3" />
            {awake ? 'Pantalla activa' : 'Sesión guardada'}
          </Badge>
        </header>

        <ProgressBar value={completedSets} max={Math.max(totalSets, 1)} className="mb-3" />

        {!inProgress && (
          <Card className="mb-3 border-warning/40 bg-warning/10">
            <p className="text-sm font-semibold">Esta sesión ya está cerrada.</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={() => navigate(`/history/${session.id}`)}
            >
              Ver detalle
            </Button>
          </Card>
        )}

        {grouped.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="h-7 w-7" />}
            title="Sesión vacía"
            description="Agrega tu primer ejercicio para empezar a registrar series."
            action={
              <Button variant="primary" size="md" onClick={() => setPickerMode('add')}>
                <Plus className="h-4 w-4" />
                Agregar ejercicio
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {grouped.map(({ exercise, sets }) => {
              const extra = data.extras.get(exercise.id);
              const suggestion = suggestions.get(exercise.id);
              const isCollapsed = collapsed.has(exercise.id);
              const tracking = exercise.exerciseSnapshot.trackingType;
              const targetRecord = extra?.records.find((record) => record.type === 'max_weight') ??
                extra?.records.find((record) => record.type === 'max_e1rm');
              const doneSets = sets.filter((set) => set.completed).length;

              return (
                <Card key={exercise.id} className="p-3">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCollapsed(exercise.id)}
                      aria-expanded={!isCollapsed}
                      aria-label={
                        isCollapsed ? 'Mostrar series del ejercicio' : 'Ocultar series del ejercicio'
                      }
                      className="flex h-10 w-8 shrink-0 items-center justify-center text-muted"
                    >
                      <ChevronDown
                        className={cn('h-4 w-4 transition-transform', isCollapsed && '-rotate-90')}
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold">{exercise.exerciseSnapshot.name}</p>
                        {exercise.planned.supersetGroup && (
                          <Badge tone="accent">Súper {exercise.planned.supersetGroup}</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {formatPlanned(exercise.planned, tracking, settings.units)} · {doneSets}/
                        {sets.length} hechas
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Notas del ejercicio"
                      onClick={() => {
                        setNotesFor(exercise);
                        setNotesDraft(exercise.notes ?? '');
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                    >
                      <StickyNote className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Reemplazar ejercicio"
                      onClick={() => setPickerMode({ replace: exercise.id })}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                    >
                      <RefreshCcw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Quitar ejercicio de la sesión"
                      onClick={() => void handleRemoveExercise(exercise, sets)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {exercise.notes && !isCollapsed && (
                    <p className="mt-1.5 rounded-lg bg-surface-2 px-2 py-1.5 text-[11px] text-muted">
                      {exercise.notes}
                    </p>
                  )}

                  {!isCollapsed && (
                    <>
                      {extra?.last && (
                        <div className="mt-2 rounded-xl bg-surface-2 px-2.5 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted">
                            Última vez · {formatDateShort(extra.last.date)}
                          </p>
                          <p className="mt-0.5 truncate text-xs">
                            {extra.last.sets
                              .slice(0, 3)
                              .map((set) => formatSetValues(set, settings.units))
                              .join(' · ')}
                          </p>
                        </div>
                      )}
                      {targetRecord && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                          <Trophy className="h-3.5 w-3.5 text-accent" />
                          <span className="text-muted">Récord:</span>
                          <span className="font-semibold">
                            {recordLabels[targetRecord.type]}{' '}
                            {formatRecordValue(targetRecord.type, targetRecord.value, settings.units)}
                          </span>
                        </div>
                      )}

                      {suggestion && (
                        <div className="mt-2 rounded-xl border border-accent/40 bg-accent/10 p-2.5">
                          <div className="flex items-start gap-2">
                            <Flame className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold">
                                Sugerencia de progresión
                                {suggestion.weightKg != null
                                  ? `: ${formatWeight(suggestion.weightKg, settings.units)}${suggestion.usesAddedWeight ? ' de lastre' : ''}`
                                  : ''}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-muted">
                                {suggestion.reason}
                              </p>
                              <div className="mt-2 flex gap-2">
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => void acceptSuggestion(exercise, suggestion)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Aplicar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => dismissSuggestion(exercise.id)}
                                >
                                  Ahora no
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-2 space-y-1.5">
                        {sets.map((set, index) => (
                          <SetRow
                            key={set.id}
                            set={set}
                            index={index}
                            units={settings.units}
                            onSave={(values) => handleSave(set, values)}
                            onUndo={() => void uncompleteSet(set.id)}
                            onRemove={() => void handleRemoveSet(set)}
                            readOnly={!inProgress}
                          />
                        ))}
                      </div>
                      {inProgress && (
                        <button
                          type="button"
                          onClick={() => void addSet(exercise.id)}
                          className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border text-xs font-semibold text-muted hover:border-accent hover:text-accent"
                        >
                          <Plus className="h-4 w-4" />
                          Agregar serie
                        </button>
                      )}
                    </>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {inProgress && (
          <div className="mt-4 space-y-2">
            <Button variant="secondary" className="w-full" onClick={() => setPickerMode('add')}>
              <Plus className="h-4 w-4" />
              Agregar ejercicio
            </Button>
            <Button variant="primary" size="lg" className="w-full" onClick={askFinish}>
              <CheckCircle2 className="h-5 w-5" />
              Finalizar entrenamiento
            </Button>
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="w-full py-2 text-center text-xs font-semibold text-danger"
            >
              Descartar sesión
            </button>
          </div>
        )}
      </div>

      <RestTimerBar
        active={rest.active}
        finished={rest.finished}
        remaining={rest.remaining}
        total={rest.total}
        onAdjust={(seconds) => void adjustRestTimer(seconds)}
        onSkip={() => void clearRestTimer()}
      />

      <ExercisePicker
        open={pickerMode != null}
        onClose={() => setPickerMode(null)}
        title={typeof pickerMode === 'object' && pickerMode ? 'Reemplazar ejercicio' : 'Agregar ejercicio'}
        excludeIds={
          typeof pickerMode === 'object' && pickerMode
            ? []
            : bundle.exercises.map((exercise) => exercise.exerciseId)
        }
        onSelect={(exercise) => {
          if (typeof pickerMode === 'object' && pickerMode) {
            void handleReplace(pickerMode.replace, exercise.id);
          } else {
            void handleAddExercise(exercise.id);
          }
          setPickerMode(null);
        }}
      />

      <Sheet
        open={Boolean(notesFor)}
        onClose={() => setNotesFor(null)}
        title={notesFor?.exerciseSnapshot.name}
        description="Notas del ejercicio en esta sesión"
        footer={
          <Button variant="primary" className="w-full" onClick={() => void saveNotes()}>
            Guardar notas
          </Button>
        }
      >
        <textarea
          value={notesDraft}
          onChange={(event) => setNotesDraft(event.target.value)}
          placeholder="Sensaciones, técnica, molestias…"
          className="min-h-32 w-full rounded-xl border border-border bg-surface-2 p-3 text-base outline-none focus:border-accent"
        />
      </Sheet>

      <ConfirmDialog
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        onConfirm={() => void finish('incomplete')}
        title="Quedan series sin completar"
        message={
          <>
            Tienes {pendingSets} {pendingSets === 1 ? 'serie pendiente' : 'series pendientes'}. Puedes
            guardar la sesión como <strong>incompleta</strong> o volver y terminarla.
          </>
        }
        confirmLabel="Guardar incompleta"
        cancelLabel="Seguir entrenando"
        danger={false}
        loading={busy}
      />

      <ConfirmDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => void discard()}
        title="Descartar sesión"
        message="Se eliminarán esta sesión y sus series. Esta acción no se puede deshacer."
        confirmLabel="Descartar"
        loading={busy}
      />

      <div className="sr-only" aria-live="polite">
        {rest.finished ? 'Descanso terminado. Vuelve a la serie.' : ''}
      </div>
    </div>
  );
}
