import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Dumbbell,
  Pencil,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  deleteOrArchiveExercise,
  getExercise,
  getExerciseRecords,
  setExerciseArchived,
  toggleFavorite,
} from '@/data/repositories/exercises';
import { getExerciseHistory } from '@/data/repositories/sessions';
import { getBlobAsset } from '@/data/repositories/blobs';
import { useSettings } from '@/app/SettingsProvider';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';
import { formatRecordValue } from '@/lib/display';
import { formatSetValues } from '@/lib/display';
import { formatDateShort, relativeDayLabel } from '@/domain/dates';
import { formatVolume } from '@/domain/units';
import {
  equipmentLabels,
  movementPatternLabels,
  muscleLabels,
  recordLabels,
  trackingTypeLabels,
} from '@/i18n/es';
import { cn } from '@/lib/cn';

export function ExerciseDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [imageUrl, setImageUrl] = useState<string>();
  const [busy, setBusy] = useState(false);

  const data = useLiveQuery(async () => {
    const exercise = await getExercise(id);
    if (!exercise) return null;
    const [records, history] = await Promise.all([
      getExerciseRecords(id),
      getExerciseHistory(id, 12),
    ]);
    return { exercise, records, history };
  }, [id]);

  useEffect(() => {
    let url: string | undefined;
    let cancelled = false;
    if (data?.exercise.imageBlobId) {
      void getBlobAsset(data.exercise.imageBlobId).then((asset) => {
        if (cancelled || !asset) return;
        url = URL.createObjectURL(asset.blob);
        setImageUrl(url);
      });
    }
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data?.exercise.imageBlobId]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { exercise, records, history } = data;

  const remove = async () => {
    setBusy(true);
    try {
      const result = await deleteOrArchiveExercise(exercise.id);
      toast.show(
        result === 'archived'
          ? 'El ejercicio tiene historial: se archivó.'
          : 'Ejercicio eliminado.',
        { tone: 'success' },
      );
      navigate('/exercises');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo eliminar.', {
        tone: 'danger',
      });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const lastEntry = history[history.length - 1];

  return (
    <div>
      <PageHeader
        title={exercise.name}
        subtitle={trackingTypeLabels[exercise.trackingType]}
        back={() => navigate(-1)}
        action={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void toggleFavorite(exercise.id)}
            aria-label={exercise.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          >
            <Star
              className={cn(
                'h-5 w-5',
                exercise.isFavorite ? 'fill-accent text-accent' : 'text-muted',
              )}
            />
          </Button>
        }
      />

      {imageUrl && (
        <img
          src={imageUrl}
          alt={`Imagen de referencia de ${exercise.name}`}
          className="mb-3 max-h-56 w-full rounded-2xl border border-border object-cover"
        />
      )}

      <Card>
        <div className="flex flex-wrap gap-1.5">
          {exercise.primaryMuscles.map((muscle) => (
            <Badge key={muscle} tone="accent">
              {muscleLabels[muscle]}
            </Badge>
          ))}
          {exercise.secondaryMuscles.map((muscle) => (
            <Badge key={muscle} tone="neutral">
              {muscleLabels[muscle]}
            </Badge>
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div>
            <dt className="text-muted">Patrón</dt>
            <dd className="font-semibold">{movementPatternLabels[exercise.movementPattern]}</dd>
          </div>
          <div>
            <dt className="text-muted">Equipamiento</dt>
            <dd className="font-semibold">
              {exercise.equipment.map((item) => equipmentLabels[item]).join(', ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Registro</dt>
            <dd className="font-semibold">{trackingTypeLabels[exercise.trackingType]}</dd>
          </div>
          <div>
            <dt className="text-muted">Origen</dt>
            <dd className="font-semibold">{exercise.isCustom ? 'Personalizado' : 'Biblioteca'}</dd>
          </div>
        </dl>
        {exercise.notes && (
          <p className="mt-3 rounded-xl bg-surface-2 p-2.5 text-xs leading-relaxed text-muted">
            {exercise.notes}
          </p>
        )}
        {exercise.videoUrl && (
          <a
            href={exercise.videoUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-3 inline-flex text-xs font-semibold text-accent"
          >
            Ver video de referencia <ArrowRight className="ml-1 h-3 w-3" />
          </a>
        )}
        <div className="mt-4 flex gap-2">
          <Link to={`/exercises/${exercise.id}/edit`} className={buttonClass('secondary', 'sm', 'flex-1')}>
            <Pencil className="h-3.5 w-3.5" />
            Editar
          </Link>
          {exercise.isCustom && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void setExerciseArchived(exercise.id, true)}
              >
                <Archive className="h-3.5 w-3.5" />
                Archivar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5 text-danger" />
                Eliminar
              </Button>
            </>
          )}
        </div>
      </Card>

      <SectionTitle>Récords personales</SectionTitle>
      {records.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="Aún no hay récords"
          description="Completa series de este ejercicio para empezar a medir tu progreso."
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {records.map((record) => (
            <Stat
              key={record.id}
              label={recordLabels[record.type]}
              value={formatRecordValue(record.type, record.value, settings.units)}
              hint={relativeDayLabel(record.achievedAt)}
            />
          ))}
        </div>
      )}

      {lastEntry && (
        <>
          <SectionTitle
            action={
              <Link
                to={`/progress/exercise/${exercise.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent"
              >
                Ver evolución <TrendingUp className="h-3.5 w-3.5" />
              </Link>
            }
          >
            Última vez
          </SectionTitle>
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{relativeDayLabel(lastEntry.date)}</p>
              <Badge tone="neutral">{formatVolume(lastEntry.volumeKg, settings.units)}</Badge>
            </div>
            <ul className="mt-2 space-y-1">
              {lastEntry.sets.map((set) => (
                <li key={set.id} className="flex justify-between gap-2 text-xs">
                  <span className="text-muted">Serie {set.order + 1}</span>
                  <span className="tabular font-semibold">{formatSetValues(set, settings.units)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {history.length > 1 && (
        <>
          <SectionTitle>Historial reciente</SectionTitle>
          <Card className="divide-y divide-border p-0">
            {[...history].reverse().slice(0, 8).map((entry) => (
              <Link
                key={entry.sessionId}
                to={`/history/${entry.sessionId}`}
                className="flex items-center gap-3 px-4 py-3"
              >
                <Dumbbell className="h-4 w-4 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{formatDateShort(entry.date)}</p>
                  <p className="text-xs text-muted">
                    {entry.sets.length} series · {entry.totalReps} reps
                  </p>
                </div>
                <span className="tabular text-xs font-semibold">
                  {formatVolume(entry.volumeKg, settings.units)}
                </span>
              </Link>
            ))}
          </Card>
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="Eliminar ejercicio"
        message={
          <>
            Si el ejercicio tiene historial, se archivará para no romper tus sesiones pasadas.
            ¿Continuar?
          </>
        }
        confirmLabel="Eliminar"
        loading={busy}
      />
    </div>
  );
}
