import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Copy,
  Download,
  Dumbbell,
  FileJson,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteRoutine,
  duplicateRoutine,
  importRoutineTemplate,
  listRoutines,
  routineToTemplate,
  setRoutineArchived,
} from '@/data/repositories/routines';
import { getExercise, getExercisesByIds } from '@/data/repositories/exercises';
import { getActiveSession, startSession } from '@/data/repositories/sessions';
import { getActiveMesocycle } from '@/data/repositories/mesocycles';
import { listBodyMetrics } from '@/data/repositories/bodyMetrics';
import { getSettings } from '@/data/db';
import { getMesocycleWeek } from '@/domain/mesocycle';
import { AnalyzeWithAiSheet } from '@/components/AnalyzeWithAiSheet';
import { buildRoutineDigest, personalContextFrom } from '@/lib/llm/digests';
import { buildRoutinePrompt } from '@/lib/llm/prompts';
import { routineTemplateSchema } from '@/data/backup/schema';
import { downloadBlob, shareOrDownload } from '@/data/backup/export';
import { useToast } from '@/components/Toast';
import { ConfirmDialog, Sheet } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  Spinner,
  buttonClass,
} from '@/components/ui';
import { weekdayLabels } from '@/i18n/es';
import { unlockAudio } from '@/lib/audio';
import type { Routine } from '@/domain/types';

export function RoutinesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const templateInput = useRef<HTMLInputElement>(null);
  const [menuFor, setMenuFor] = useState<Routine | null>(null);
  const [deleteFor, setDeleteFor] = useState<Routine | null>(null);
  const [busy, setBusy] = useState(false);
  const [analysis, setAnalysis] = useState<{ title: string; prompt: string } | null>(null);

  const data = useLiveQuery(async () => {
    const [routines, active, settings, mesocycle] = await Promise.all([
      listRoutines(),
      getActiveSession(),
      getSettings(),
      getActiveMesocycle(),
    ]);
    return { routines, active, settings, mesocycle };
  }, []);

  const start = async (routineId?: string) => {
    unlockAudio();
    const sessionId = await startSession({ routineId, mesocycle: data?.mesocycle ?? null });
    navigate(`/workout/active/${sessionId}`);
  };

  const duplicate = async (routine: Routine) => {
    await duplicateRoutine(routine.id);
    setMenuFor(null);
    toast.show('Rutina duplicada.', { tone: 'success' });
  };

  const exportTemplate = async (routine: Routine) => {
    const exercises = await Promise.all(routine.items.map((item) => getExercise(item.exerciseId)));
    const file = routineToTemplate(
      routine,
      exercises.filter((exercise): exercise is NonNullable<typeof exercise> => exercise != null),
    );
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const filename = `forge-rutina-${routine.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    try {
      await shareOrDownload(blob, filename, `Plantilla ${routine.name}`);
      toast.show('Plantilla exportada.', { tone: 'success' });
    } catch {
      downloadBlob(blob, filename);
    }
    setMenuFor(null);
  };

  const importTemplate = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = routineTemplateSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) {
        toast.show('El archivo no es una plantilla de rutina válida.', { tone: 'danger' });
        return;
      }
      await importRoutineTemplate(parsed.data);
      toast.show('Rutina importada.', { tone: 'success' });
    } catch {
      toast.show('No se pudo leer la plantilla.', { tone: 'danger' });
    }
  };

  const remove = async () => {
    if (!deleteFor) return;
    setBusy(true);
    try {
      await deleteRoutine(deleteFor.id);
      toast.show('Rutina eliminada. Tus sesiones pasadas se conservan.', { tone: 'success' });
    } finally {
      setBusy(false);
      setDeleteFor(null);
    }
  };

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { routines, active } = data;

  const analyzeRoutine = async (routine: Routine) => {
    setMenuFor(null);
    try {
      const [exerciseMap, metrics] = await Promise.all([
        getExercisesByIds(routine.items.map((item) => item.exerciseId)),
        listBodyMetrics(),
      ]);
      const items = [...routine.items]
        .sort((a, b) => a.order - b.order)
        .map((item) => {
          const exercise = exerciseMap.get(item.exerciseId);
          return {
            order: item.order,
            exerciseName: exercise?.name ?? 'Ejercicio',
            primaryMuscles: exercise?.primaryMuscles ?? [],
            secondaryMuscles: exercise?.secondaryMuscles ?? [],
            movementPattern: exercise?.movementPattern,
            trackingType: exercise?.trackingType,
            sets: item.sets,
            repsMin: item.repsMin,
            repsMax: item.repsMax,
            targetWeightKg: item.targetWeightKg,
            targetRir: item.targetRir,
            restSeconds: item.restSeconds,
            targetDurationSeconds: item.targetDurationSeconds,
            progressionRule: item.progressionRule,
            supersetGroup: item.supersetGroup,
            notes: item.notes,
          };
        });
      const currentWeek = data.mesocycle ? getMesocycleWeek(data.mesocycle, new Date()) : null;
      const digest = buildRoutineDigest({
        routine: {
          name: routine.name,
          description: routine.description,
          weekdays: routine.weekdays,
        },
        items,
        mesocycle: data.mesocycle
          ? {
              name: data.mesocycle.name,
              currentWeek: currentWeek
                ? {
                    index: currentWeek.index,
                    totalWeeks: data.mesocycle.weeks.length,
                    type: currentWeek.type,
                  }
                : undefined,
            }
          : undefined,
        volumeTargets: data.mesocycle?.volumeTargets,
        secondaryMuscleWeight: data.settings.secondaryMuscleWeight,
        personal: personalContextFrom(data.settings, metrics),
      });
      setAnalysis({ title: routine.name, prompt: buildRoutinePrompt(digest) });
    } catch {
      toast.show('No se pudo preparar el análisis de la rutina.', { tone: 'danger' });
    }
  };

  return (
    <div>
      <PageHeader
        large
        title="Rutinas"
        subtitle="Tu plan de entrenamiento, listo para empezar."
        action={
          <Link to="/routines/new" className={buttonClass('primary', 'sm')}>
            <Plus className="h-4 w-4" />
            Crear
          </Link>
        }
      />

      {active && (
        <Card className="mb-3 border-accent/40 bg-accent/10">
          <div className="flex items-center gap-3">
            <Play className="h-5 w-5 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Tienes una sesión en curso</p>
              <p className="truncate text-xs text-muted">
                {active.session.routineNameSnapshot ?? 'Sesión libre'}
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate(`/workout/active/${active.session.id}`)}
            >
              Continuar
            </Button>
          </div>
        </Card>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => templateInput.current?.click()}>
          <Upload className="h-4 w-4" />
          Importar plantilla
        </Button>
        <Link to="/exercises" className={buttonClass('secondary', 'md')}>
          <Dumbbell className="h-4 w-4" />
          Ejercicios
        </Link>
      </div>
      <input
        ref={templateInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => void importTemplate(event.target.files?.[0])}
      />

      {routines.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-7 w-7" />}
          title="Crea tu primera rutina"
          description="Elige ejercicios, series, repeticiones y descansos. También puedes entrenar en modo libre desde Entrenar."
          action={
            <Link to="/routines/new" className={buttonClass('primary', 'md')}>
              <Plus className="h-4 w-4" />
              Nueva rutina
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {routines.map((routine) => (
            <Card key={routine.id} className="p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold">{routine.name}</p>
                    {routine.weekdays.length > 0 && (
                      <Badge tone="accent">
                        {routine.weekdays.map((day) => weekdayLabels[day]).join(' · ')}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {routine.items.length} ejercicios
                    {routine.description ? ` · ${routine.description}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Opciones de ${routine.name}`}
                  onClick={() => setMenuFor(routine)}
                >
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </div>
              <div className="mt-2 flex gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  onClick={() => void start(routine.id)}
                >
                  <Play className="h-4 w-4" />
                  Empezar
                </Button>
                <Link
                  to={`/routines/${routine.id}/edit`}
                  className={buttonClass('secondary', 'sm')}
                  aria-label={`Editar ${routine.name}`}
                >
                  <Pencil className="h-4 w-4" />
                  Editar
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>Planificación semanal</SectionTitle>
      <Card muted>
        <p className="text-xs leading-relaxed text-muted">
          Asigna días a tus rutinas para que Inicio calcule tu adherencia y tu racha. Una rutina
          puede repetirse varios días de la semana.
        </p>
        <div className="mt-2 flex gap-1">
          {weekdayLabels.map((label, index) => {
            const assigned = routines.filter((routine) => routine.weekdays.includes(index));
            return (
              <div key={label} className="flex-1 rounded-lg bg-surface px-1 py-1.5 text-center">
                <p className="text-[10px] font-bold text-muted">{label}</p>
                <p className="mt-0.5 h-1.5 w-1.5 rounded-full bg-accent mx-auto opacity-0" />
                <p className="truncate text-[9px] text-muted">
                  {assigned.length > 0 ? assigned.length : '·'}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      <Sheet
        open={Boolean(menuFor)}
        onClose={() => setMenuFor(null)}
        title={menuFor?.name}
        description="Acciones de la rutina"
      >
        {menuFor && (
          <div className="space-y-1 pb-2">
            <MenuItem icon={<Pencil className="h-4 w-4" />} label="Editar" onClick={() => navigate(`/routines/${menuFor.id}/edit`)} />
            <MenuItem
              icon={<Sparkles className="h-4 w-4 text-accent" />}
              label="Analizar con IA"
              onClick={() => void analyzeRoutine(menuFor)}
            />
            <MenuItem icon={<Copy className="h-4 w-4" />} label="Duplicar" onClick={() => void duplicate(menuFor)} />
            <MenuItem
              icon={<FileJson className="h-4 w-4" />}
              label="Exportar plantilla"
              onClick={() => void exportTemplate(menuFor)}
            />
            <MenuItem
              icon={<Archive className="h-4 w-4" />}
              label="Archivar"
              onClick={async () => {
                await setRoutineArchived(menuFor.id, true);
                setMenuFor(null);
                toast.show('Rutina archivada.', { tone: 'success' });
              }}
            />
            <MenuItem
              icon={<Download className="h-4 w-4" />}
              label="Importar otra plantilla"
              onClick={() => {
                setMenuFor(null);
                templateInput.current?.click();
              }}
            />
            <MenuItem
              icon={<Trash2 className="h-4 w-4 text-danger" />}
              label="Eliminar"
              danger
              onClick={() => {
                setDeleteFor(menuFor);
                setMenuFor(null);
              }}
            />
          </div>
        )}
      </Sheet>

      <AnalyzeWithAiSheet
        open={Boolean(analysis)}
        onClose={() => setAnalysis(null)}
        title={analysis ? `Analizar rutina: ${analysis.title}` : 'Analizar rutina con IA'}
        prompt={analysis?.prompt ?? ''}
      />

      <ConfirmDialog
        open={Boolean(deleteFor)}
        onClose={() => setDeleteFor(null)}
        onConfirm={() => void remove()}
        title="Eliminar rutina"
        message="Las sesiones ya registradas conservan su copia de la rutina. ¿Eliminar esta rutina?"
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-surface-2 ${
        danger ? 'text-danger' : ''
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
