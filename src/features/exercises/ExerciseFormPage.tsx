import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, Save, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { createExercise, getExercise, updateExercise } from '@/data/repositories/exercises';
import { deleteBlobAsset, saveBlobAsset } from '@/data/repositories/blobs';
import { resizeImageFile } from '@/lib/image';
import { EQUIPMENT, MOVEMENT_PATTERNS, MUSCLE_GROUPS, TRACKING_TYPES } from '@/domain/constants';
import type { Equipment, MovementPattern, MuscleGroup, TrackingType } from '@/domain/types';
import {
  equipmentLabels,
  movementPatternLabels,
  muscleLabels,
  trackingTypeLabels,
} from '@/i18n/es';
import { useToast } from '@/components/Toast';
import { Button, Chip, Field, Input, PageHeader, Spinner, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';

const formSchema = z.object({
  name: z.string().trim().min(2, 'Escribe un nombre de al menos 2 caracteres.'),
  primaryMuscles: z.array(z.string()).min(1, 'Elige al menos un músculo principal.'),
  equipment: z.array(z.string()).min(1, 'Elige al menos un equipamiento.'),
  videoUrl: z.union([z.literal(''), z.string().url('El enlace no parece válido.')]).optional(),
});

export function ExerciseFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(id);

  const loaded = useLiveQuery(async () => (id ? await getExercise(id) : null), [id]);

  const [name, setName] = useState('');
  const [primary, setPrimary] = useState<MuscleGroup[]>([]);
  const [secondary, setSecondary] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [pattern, setPattern] = useState<MovementPattern>('push');
  const [tracking, setTracking] = useState<TrackingType>('weight_reps');
  const [notes, setNotes] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [imageBlobId, setImageBlobId] = useState<string | undefined>();
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!loaded || initialized) return;
    setName(loaded.name);
    setPrimary(loaded.primaryMuscles);
    setSecondary(loaded.secondaryMuscles);
    setEquipment(loaded.equipment);
    setPattern(loaded.movementPattern);
    setTracking(loaded.trackingType);
    setNotes(loaded.notes ?? '');
    setVideoUrl(loaded.videoUrl ?? '');
    setFavorite(loaded.isFavorite);
    setImageBlobId(loaded.imageBlobId);
    setInitialized(true);
  }, [loaded, initialized]);

  useEffect(() => {
    if (!imageBlobId) {
      setPreview(undefined);
      return;
    }
    let url: string | undefined;
    void (async () => {
      const { getBlobAsset } = await import('@/data/repositories/blobs');
      const asset = await getBlobAsset(imageBlobId);
      if (asset) {
        url = URL.createObjectURL(asset.blob);
        setPreview(url);
      }
    })();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [imageBlobId]);

  const toggle = <T,>(list: T[], value: T, setter: (next: T[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const resized = await resizeImageFile(file, 1200);
      const asset = await saveBlobAsset(resized.blob, 'image/jpeg', resized.width, resized.height);
      if (imageBlobId) await deleteBlobAsset(imageBlobId);
      setImageBlobId(asset.id);
    } catch {
      toast.show('No se pudo procesar la imagen.', { tone: 'danger' });
    }
  };

  const save = async () => {
    const parsed = formSchema.safeParse({ name, primaryMuscles: primary, equipment, videoUrl });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.');
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const input = {
        name,
        primaryMuscles: primary,
        secondaryMuscles: secondary.filter((muscle) => !primary.includes(muscle)),
        equipment,
        movementPattern: pattern,
        trackingType: tracking,
        isFavorite: favorite,
        notes: notes.trim() || undefined,
        videoUrl: videoUrl.trim() || undefined,
        imageBlobId,
      };
      if (id) {
        await updateExercise(id, input);
        toast.show('Ejercicio actualizado.', { tone: 'success' });
        navigate(`/exercises/${id}`);
      } else {
        const created = await createExercise(input);
        toast.show('Ejercicio creado.', { tone: 'success' });
        navigate(`/exercises/${created.id}`);
      }
    } catch (err) {
      toast.show(err instanceof Error ? err.message : 'No se pudo guardar.', { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  if (isEdit && loaded === undefined) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Editar ejercicio' : 'Nuevo ejercicio'}
        subtitle="Los ejercicios personalizados quedan solo en tu teléfono."
        back={() => navigate(-1)}
      />

      <div className="space-y-4">
        <Field label="Nombre" htmlFor="exercise-name" error={error}>
          <Input
            id="exercise-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Remo en anillas"
            autoFocus={!isEdit}
          />
        </Field>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Músculos principales
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((muscle) => (
              <Chip
                key={muscle}
                active={primary.includes(muscle)}
                onClick={() => {
                  toggle(primary, muscle, setPrimary);
                  setSecondary((current) => current.filter((item) => item !== muscle));
                }}
              >
                {muscleLabels[muscle]}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Músculos secundarios
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.filter((muscle) => !primary.includes(muscle)).map((muscle) => (
              <Chip
                key={muscle}
                active={secondary.includes(muscle)}
                onClick={() => toggle(secondary, muscle, setSecondary)}
              >
                {muscleLabels[muscle]}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Equipamiento
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EQUIPMENT.map((item) => (
              <Chip
                key={item}
                active={equipment.includes(item)}
                onClick={() => toggle(equipment, item, setEquipment)}
              >
                {equipmentLabels[item]}
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Patrón de movimiento">
            <select
              value={pattern}
              onChange={(event) => setPattern(event.target.value as MovementPattern)}
              className="h-12 w-full rounded-xl border border-border bg-surface-2 px-3 text-base outline-none focus:border-accent"
            >
              {MOVEMENT_PATTERNS.map((item) => (
                <option key={item} value={item}>
                  {movementPatternLabels[item]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de registro">
            <select
              value={tracking}
              onChange={(event) => setTracking(event.target.value as TrackingType)}
              className="h-12 w-full rounded-xl border border-border bg-surface-2 px-3 text-base outline-none focus:border-accent"
            >
              {TRACKING_TYPES.map((item) => (
                <option key={item} value={item}>
                  {trackingTypeLabels[item]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Notas" hint="Técnica, configuración de máquina, molestias…">
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Opcional"
          />
        </Field>

        <Field label="Video de referencia" hint="Enlace opcional (se abre fuera de la app).">
          <Input
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            placeholder="https://…"
            inputMode="url"
          />
        </Field>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Imagen de referencia
          </p>
          <div className="flex items-center gap-3">
            {preview ? (
              <img
                src={preview}
                alt="Vista previa"
                className="h-20 w-20 rounded-xl border border-border object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-border text-muted">
                <Camera className="h-6 w-6" />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => fileInput.current?.click()}>
                <Camera className="h-4 w-4" />
                {preview ? 'Cambiar' : 'Elegir imagen'}
              </Button>
              {imageBlobId && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (imageBlobId) void deleteBlobAsset(imageBlobId);
                    setImageBlobId(undefined);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Quitar
                </Button>
              )}
            </div>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => void pickImage(event.target.files?.[0])}
          />
        </div>

        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={favorite}
            onChange={(event) => setFavorite(event.target.checked)}
            className="h-5 w-5 accent-[var(--accent)]"
          />
          <span className="text-sm font-medium">Marcar como favorito</span>
        </label>

        <Button
          variant="primary"
          size="lg"
          className={cn('w-full', busy && 'opacity-60')}
          onClick={() => void save()}
          disabled={busy}
        >
          <Save className="h-4 w-4" />
          {busy ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear ejercicio'}
        </Button>
      </div>
    </div>
  );
}
