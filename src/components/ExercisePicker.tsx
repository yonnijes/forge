import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, Star } from 'lucide-react';
import { listExercises } from '@/data/repositories/exercises';
import type { Equipment, Exercise, MuscleGroup } from '@/domain/types';
import { EQUIPMENT, MUSCLE_GROUPS } from '@/domain/constants';
import { equipmentLabels, muscleLabels } from '@/i18n/es';
import { Sheet } from './Sheet';
import { Badge, Chip, EmptyState, Select, Spinner } from './ui';
import { cn } from '@/lib/cn';

export function ExerciseSummary({ exercise }: { exercise: Exercise }) {
  const muscles = exercise.primaryMuscles.map((muscle) => muscleLabels[muscle]).join(', ');
  const equipment = exercise.equipment.map((item) => equipmentLabels[item]).join(', ');
  return (
    <span className="mt-0.5 block truncate text-xs text-muted">
      {muscles}
      {equipment ? ` · ${equipment}` : ''}
    </span>
  );
}

export function ExercisePicker({
  open,
  onClose,
  onSelect,
  title = 'Elegir ejercicio',
  excludeIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  title?: string;
  excludeIds?: string[];
}) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const exercises = useLiveQuery(
    () => listExercises({ query, muscle, equipment, favoritesOnly }),
    [query, muscle, equipment, favoritesOnly],
  );

  const filtered = useMemo(
    () => (exercises ?? []).filter((exercise) => !excludeIds.includes(exercise.id)),
    [exercises, excludeIds],
  );

  return (
    <Sheet open={open} onClose={onClose} title={title} size="full">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar ejercicio"
            className="h-12 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-base outline-none focus:border-accent"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <Chip active={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)}>
            <Star className={cn('h-3.5 w-3.5', favoritesOnly && 'fill-current')} />
            Favoritos
          </Chip>
          <Chip active={muscle === 'all'} onClick={() => setMuscle('all')}>
            Todo
          </Chip>
          {MUSCLE_GROUPS.map((item) => (
            <Chip key={item} active={muscle === item} onClick={() => setMuscle(item)}>
              {muscleLabels[item]}
            </Chip>
          ))}
        </div>
        <Select
          value={equipment}
          onChange={(event) => setEquipment(event.target.value as Equipment | 'all')}
          aria-label="Filtrar por equipamiento"
        >
          <option value="all">Todo el equipamiento</option>
          {EQUIPMENT.map((item) => (
            <option key={item} value={item}>
              {equipmentLabels[item]}
            </option>
          ))}
        </Select>

        {!exercises ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Sin resultados"
            description="Prueba con otro nombre, grupo muscular u equipamiento."
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
            {filtered.map((exercise) => (
              <li key={exercise.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(exercise);
                    onClose();
                  }}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left pressable active:bg-surface-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">{exercise.name}</span>
                      {exercise.isFavorite && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-accent text-accent" />
                      )}
                    </span>
                    <ExerciseSummary exercise={exercise} />
                  </span>
                  {exercise.isCustom && <Badge tone="info">Propio</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
