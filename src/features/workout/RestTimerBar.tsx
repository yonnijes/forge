import { Minus, Plus, Timer, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatClock } from '@/domain/dates';
import { cn } from '@/lib/cn';

export function RestTimerBar({
  active,
  finished,
  remaining,
  total,
  onAdjust,
  onSkip,
}: {
  active: boolean;
  finished: boolean;
  remaining: number;
  total: number;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
}) {
  if (!active) return null;
  const progress = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md',
        finished
          ? 'border-success/50 bg-success/15'
          : 'border-border bg-surface/95',
      )}
    >
      <div className="mx-auto flex w-full max-w-md items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
              finished ? 'animate-pulse bg-success text-white' : 'bg-surface-2 text-accent',
            )}
          >
            <Timer className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="tabular text-lg font-bold leading-none" aria-live="polite">
              {finished ? 'Descanso terminado' : formatClock(remaining)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {finished ? 'Vuelve a la serie' : 'Descanso entre series'}
            </p>
          </div>
        </div>
        <Button variant="secondary" size="icon" onClick={() => onAdjust(-15)} aria-label="Quitar 15 segundos">
          <Minus className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" onClick={() => onAdjust(15)} aria-label="Agregar 15 segundos">
          <Plus className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={onSkip} aria-label="Omitir descanso">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="mx-auto mt-1.5 h-1 w-full max-w-md overflow-hidden rounded-full bg-surface-3">
        <div
          className={cn('h-full rounded-full transition-all', finished ? 'bg-success' : 'bg-accent')}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
