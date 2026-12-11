import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { Dumbbell, Plus, Search, Star } from 'lucide-react';
import { listExercises, toggleFavorite } from '@/data/repositories/exercises';
import type { MuscleGroup } from '@/domain/types';
import { MUSCLE_GROUPS } from '@/domain/constants';
import { muscleLabels } from '@/i18n/es';
import { Button, Chip, EmptyState, PageHeader, Spinner, buttonClass } from '@/components/ui';
import { ExerciseSummary } from '@/components/ExercisePicker';
import { cn } from '@/lib/cn';

export function ExercisesPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const exercises = useLiveQuery(
    () => listExercises({ query, muscle, favoritesOnly }),
    [query, muscle, favoritesOnly],
  );

  const star = async (id: string) => {
    await toggleFavorite(id);
  };

  return (
    <div>
      <PageHeader
        title="Ejercicios"
        subtitle="Biblioteca base y ejercicios propios."
        back={() => navigate('/routines')}
        action={
          <Link to="/exercises/new" className={buttonClass('primary', 'sm')}>
            <Plus className="h-4 w-4" />
            Crear
          </Link>
        }
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar ejercicio"
          aria-label="Buscar ejercicio"
          className="h-12 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-base outline-none focus:border-accent"
        />
      </div>

      <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <Chip active={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)}>
          <Star className={cn('h-3.5 w-3.5', favoritesOnly && 'fill-current')} />
          Favoritos
        </Chip>
        <Chip active={muscle === 'all'} onClick={() => setMuscle('all')}>
          Todos
        </Chip>
        {MUSCLE_GROUPS.map((item) => (
          <Chip key={item} active={muscle === item} onClick={() => setMuscle(item)}>
            {muscleLabels[item]}
          </Chip>
        ))}
      </div>

      <div className="mt-3">
        {!exercises ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : exercises.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="h-7 w-7" />}
            title="No encontramos ejercicios"
            description="Cambia los filtros o crea un ejercicio personalizado."
            action={
              <Link to="/exercises/new" className={buttonClass('primary', 'md')}>
                <Plus className="h-4 w-4" />
                Crear ejercicio
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {exercises.map((exercise) => (
              <li key={exercise.id} className="flex items-center gap-1 pr-1">
                <Link
                  to={`/exercises/${exercise.id}`}
                  className="flex min-h-14 min-w-0 flex-1 items-center px-4 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="truncate text-sm font-semibold">{exercise.name}</span>
                    <ExerciseSummary exercise={exercise} />
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void star(exercise.id)}
                  aria-label={exercise.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                >
                  <Star
                    className={cn(
                      'h-4 w-4',
                      exercise.isFavorite ? 'fill-accent text-accent' : 'text-muted',
                    )}
                  />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {exercises && exercises.length > 0 && (
        <p className="mt-2 px-1 text-[11px] text-muted">
          {exercises.length} ejercicios. Toca uno para ver su historial y récords.
        </p>
      )}
    </div>
  );
}
