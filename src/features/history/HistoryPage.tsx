import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  List,
  X,
} from 'lucide-react';
import { listSessions, sessionTotalsForIds } from '@/data/repositories/sessions';
import { listRoutines } from '@/data/repositories/routines';
import { listExercises } from '@/data/repositories/exercises';
import { useSettings } from '@/app/SettingsProvider';
import { Sheet } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SectionTitle,
  Segmented,
  Select,
  Spinner,
} from '@/components/ui';
import {
  formatDateHuman,
  formatDateShort,
  formatDurationHuman,
  formatMonth,
  localISODate,
  relativeDayLabel,
} from '@/domain/dates';
import { formatVolume } from '@/domain/units';
import { cn } from '@/lib/cn';
import type { Session } from '@/domain/types';

type ViewMode = 'list' | 'calendar';

interface Filters {
  routineId?: string;
  exerciseId?: string;
  from?: string;
  to?: string;
}

export function HistoryPage() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [view, setView] = useState<ViewMode>('list');
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | undefined>(localISODate());

  const data = useLiveQuery(async () => {
    const [sessions, routines, exercises] = await Promise.all([
      listSessions(filters),
      listRoutines(true),
      listExercises({ includeArchived: true }),
    ]);
    const visible = sessions.filter((session) => session.status !== 'in_progress');
    const totals = await sessionTotalsForIds(visible.map((session) => session.id));
    return { sessions: visible, routines, exercises, totals };
  }, [filters.routineId, filters.exerciseId, filters.from, filters.to]);

  const calendarSessions = useMemo(
    () => (data?.sessions ?? []).filter((session) => session.status !== 'in_progress'),
    [data?.sessions],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const session of calendarSessions) {
      const list = map.get(session.localDate) ?? [];
      list.push(session);
      map.set(session.localDate, list);
    }
    return map;
  }, [calendarSessions]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, Session[]>();
    for (const session of calendarSessions) {
      const key = session.localDate.slice(0, 7);
      const list = groups.get(key) ?? [];
      list.push(session);
      groups.set(key, list);
    }
    return [...groups.entries()];
  }, [calendarSessions]);

  if (!data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const monthStart = month;
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const offset = (monthStart.getDay() - settings.weekStartsOn + 7) % 7;
  const daysInMonth = monthEnd.getDate();
  const cells: Array<string | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) =>
      localISODate(new Date(month.getFullYear(), month.getMonth(), index + 1)),
    ),
  ];
  const weekdays =
    settings.weekStartsOn === 1
      ? ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
      : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const selectedSessions = selectedDay ? (byDay.get(selectedDay) ?? []) : [];
  const monthSessions = calendarSessions.filter((session) =>
    session.localDate.startsWith(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`),
  );

  return (
    <div>
      <PageHeader
        large
        title="Historial"
        subtitle="Todas tus sesiones, agrupadas por mes."
        back={() => navigate('/progress')}
        action={
          <Button
            variant={activeFilterCount > 0 ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setFiltersOpen(true)}
          >
            <Filter className="h-4 w-4" />
            Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>
        }
      />

      <Segmented
        value={view}
        onChange={setView}
        ariaLabel="Vista del historial"
        options={[
          { value: 'list', label: 'Lista', icon: <List className="h-3.5 w-3.5" /> },
          {
            value: 'calendar',
            label: 'Calendario',
            icon: <CalendarDays className="h-3.5 w-3.5" />,
          },
        ]}
        className="mb-3"
      />

      {activeFilterCount > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {filters.routineId && (
            <Badge tone="accent">
              {data.routines.find((routine) => routine.id === filters.routineId)?.name ?? 'Rutina'}
              <button
                type="button"
                aria-label="Quitar filtro de rutina"
                onClick={() => setFilters((current) => ({ ...current, routineId: undefined }))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {filters.exerciseId && (
            <Badge tone="accent">
              {data.exercises.find((exercise) => exercise.id === filters.exerciseId)?.name ??
                'Ejercicio'}
              <button
                type="button"
                aria-label="Quitar filtro de ejercicio"
                onClick={() => setFilters((current) => ({ ...current, exerciseId: undefined }))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {(filters.from || filters.to) && (
            <Badge tone="accent">
              {filters.from ?? '…'} → {filters.to ?? '…'}
              <button
                type="button"
                aria-label="Quitar filtro de fechas"
                onClick={() => setFilters((current) => ({ ...current, from: undefined, to: undefined }))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
      )}

      {calendarSessions.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-7 w-7" />}
          title="Aún no hay sesiones"
          description={
            activeFilterCount > 0
              ? 'Ninguna sesión coincide con los filtros.'
              : 'Cuando completes tu primer entrenamiento aparecerá aquí.'
          }
        />
      ) : view === 'list' ? (
        <div>
          {groupedByMonth.map(([monthKey, sessions]) => (
            <section key={monthKey}>
              <SectionTitle>{formatMonth(`${monthKey}-01`)}</SectionTitle>
              <div className="space-y-2">
                {sessions.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    totals={data.totals.get(session.id)}
                    units={settings.units}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div>
          <Card>
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Mes anterior"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <p className="text-sm font-bold capitalize">{formatMonth(month)}</p>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Mes siguiente"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center">
              {weekdays.map((day) => (
                <span key={day} className="text-[10px] font-bold text-muted">
                  {day}
                </span>
              ))}
              {cells.map((date, index) => {
                if (!date) return <span key={`empty-${index}`} />;
                const sessions = byDay.get(date) ?? [];
                const dayNumber = Number(date.slice(8));
                const isToday = date === localISODate();
                const selected = date === selectedDay;
                return (
                  <button
                    key={date}
                    type="button"
                    aria-label={`${date}${sessions.length > 0 ? `, ${sessions.length} sesiones` : ''}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedDay(date)}
                    className={cn(
                      'flex aspect-square flex-col items-center justify-center rounded-lg text-xs font-semibold',
                      selected
                        ? 'bg-accent text-accent-fg'
                        : sessions.length > 0
                          ? 'bg-accent/15 text-accent'
                          : 'text-muted hover:bg-surface-2',
                      isToday && !selected && 'ring-1 ring-accent',
                    )}
                  >
                    {dayNumber}
                    <span
                      className={cn(
                        'mt-0.5 h-1 w-1 rounded-full',
                        sessions.length > 0
                          ? selected
                            ? 'bg-accent-fg'
                            : 'bg-accent'
                          : 'bg-transparent',
                      )}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">
              {monthSessions.length} sesiones este mes · {monthSessions.reduce((sum, session) => sum + (session.durationSeconds ?? 0), 0) > 0
                ? formatDurationHuman(
                    monthSessions.reduce((sum, session) => sum + (session.durationSeconds ?? 0), 0),
                  )
                : 'sin tiempo registrado'}
            </p>
          </Card>

          {selectedDay && (
            <>
              <SectionTitle>{formatDateHuman(selectedDay, "EEEE d 'de' MMMM")}</SectionTitle>
              {selectedSessions.length === 0 ? (
                <Card muted>
                  <p className="text-xs text-muted">No hay sesiones registradas este día.</p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {selectedSessions.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      totals={data.totals.get(session.id)}
                      units={settings.units}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtrar historial"
        description="Combina los filtros que necesites."
        footer={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setFilters({})}
            >
              Limpiar
            </Button>
            <Button variant="primary" className="flex-1" onClick={() => setFiltersOpen(false)}>
              Ver resultados
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label="Rutina">
            <Select
              value={filters.routineId ?? ''}
              onChange={(event) =>
                setFilters((current) => ({ ...current, routineId: event.target.value || undefined }))
              }
            >
              <option value="">Todas</option>
              {data.routines.map((routine) => (
                <option key={routine.id} value={routine.id}>
                  {routine.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ejercicio">
            <Select
              value={filters.exerciseId ?? ''}
              onChange={(event) =>
                setFilters((current) => ({ ...current, exerciseId: event.target.value || undefined }))
              }
            >
              <option value="">Todos</option>
              {data.exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Desde">
              <Input
                type="date"
                value={filters.from ?? ''}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, from: event.target.value || undefined }))
                }
              />
            </Field>
            <Field label="Hasta">
              <Input
                type="date"
                value={filters.to ?? ''}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, to: event.target.value || undefined }))
                }
              />
            </Field>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function SessionRow({
  session,
  totals,
  units,
}: {
  session: Session;
  totals?: { volumeKg: number; sets: number; reps: number };
  units: 'kg' | 'lb';
}) {
  return (
    <Link to={`/history/${session.id}`} className="block">
      <Card className="pressable p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {session.routineNameSnapshot ?? 'Sesión libre'}
            </p>
            <p className="text-xs text-muted">{relativeDayLabel(session.localDate)}</p>
          </div>
          {session.status === 'incomplete' ? (
            <Badge tone="warning">Incompleta</Badge>
          ) : (
            <Badge tone="success">Completada</Badge>
          )}
        </div>
        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
          <span className="tabular font-semibold text-text">
            {session.durationSeconds ? formatDurationHuman(session.durationSeconds) : '—'}
          </span>
          <span>{totals?.sets ?? 0} series</span>
          <span className="tabular">{formatVolume(totals?.volumeKg ?? 0, units)}</span>
          <span className="ml-auto">{formatDateShort(session.localDate)}</span>
        </div>
      </Card>
    </Link>
  );
}
