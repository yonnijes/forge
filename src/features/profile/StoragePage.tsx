import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  Download,
  HardDrive,
  Info,
  RefreshCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { db, resetAllData } from '@/data/db';
import {
  formatBytes,
  getStorageEstimate,
  isStandalone,
  requestStoragePersistence,
  type StorageEstimate,
} from '@/lib/storage';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Spinner,
  Stat,
} from '@/components/ui';

export function StoragePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [estimate, setEstimate] = useState<StorageEstimate>();
  const [refreshing, setRefreshing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetText, setResetText] = useState('');
  const [resetting, setResetting] = useState(false);

  const counts = useLiveQuery(async () => {
    const [sessions, sets, exercises, routines, metrics, blobs, records, mesocycles] =
      await Promise.all([
        db.sessions.count(),
        db.sets.count(),
        db.exercises.count(),
        db.routines.count(),
        db.bodyMetrics.count(),
        db.blobs.count(),
        db.records.count(),
        db.mesocycles.count(),
      ]);
    return { sessions, sets, exercises, routines, metrics, blobs, records, mesocycles };
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setEstimate(await getStorageEstimate());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const persist = async () => {
    const ok = await requestStoragePersistence();
    await refresh();
    toast.show(
      ok
        ? 'El navegador marcó el almacenamiento como persistente.'
        : 'El navegador no concedió persistencia. Instala Forge y respalda seguido.',
      { tone: ok ? 'success' : 'danger' },
    );
  };

  const reset = async () => {
    if (resetText !== 'BORRAR') {
      toast.show('Escribe BORRAR para confirmar.', { tone: 'danger' });
      return;
    }
    setResetting(true);
    try {
      await resetAllData();
      toast.show('Datos borrados. La biblioteca base quedó restaurada.', {
        tone: 'success',
        duration: 5000,
      });
      window.location.assign('/');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo borrar todo.', {
        tone: 'danger',
      });
      setResetting(false);
      setConfirmReset(false);
    }
  };

  const usage = estimate?.usage;
  const quota = estimate?.quota;
  const pct = usage != null && quota != null && quota > 0 ? (usage / quota) * 100 : undefined;

  return (
    <div>
      <PageHeader
        title="Almacenamiento"
        subtitle="Qué guarda Forge, cuánto ocupa y cómo protegerlo."
        back={() => navigate('/profile')}
      />

      <Card className="space-y-3">
        <div className="flex items-start gap-3">
          <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-bold">Uso local</p>
              <Badge tone={estimate?.persisted ? 'success' : 'warning'}>
                {estimate?.persisted ? 'Persistente' : 'Sin persistencia'}
              </Badge>
              {isStandalone() && <Badge tone="info">Instalada</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {usage != null
                ? `${formatBytes(usage)}${quota != null ? ` de ${formatBytes(quota)} disponibles` : ''}`
                : 'El navegador no entrega una estimación.'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Actualizar estimación de almacenamiento"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCcw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          </Button>
        </div>

        {pct != null && (
          <div>
            <ProgressBar value={pct} max={100} tone={pct > 85 ? 'danger' : 'accent'} />
            <p className="mt-1 text-[10px] text-muted">
              {pct.toFixed(2)} % de la cuota asignada por Safari.
            </p>
          </div>
        )}

        {!estimate?.persisted && (
          <Button variant="secondary" className="w-full" onClick={() => void persist()}>
            <ShieldCheck className="h-4 w-4" />
            Solicitar almacenamiento persistente
          </Button>
        )}
      </Card>

      <SectionTitle>Contenido de la base</SectionTitle>
      {!counts ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Sesiones" value={counts.sessions} />
            <Stat label="Series" value={counts.sets} />
            <Stat label="Récords" value={counts.records} />
            <Stat label="Ejercicios" value={counts.exercises} />
            <Stat label="Rutinas" value={counts.routines} />
            <Stat label="Mediciones" value={counts.metrics} />
          </div>
          <Card muted className="mt-2 flex items-center gap-2 text-xs text-muted">
            <Database className="h-4 w-4 shrink-0" />
            {counts.blobs} imagen(es) · {counts.mesocycles} mesociclo(s) ·{' '}
            {formatBytes(usage)} en total
          </Card>
        </>
      )}

      <SectionTitle>Protege tus datos</SectionTitle>
      <div className="space-y-2">
        <Card className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div>
            <p className="text-sm font-semibold">Instala Forge en la pantalla de inicio</p>
            <p className="text-xs leading-relaxed text-muted">
              Safari puede borrar el almacenamiento de una pestaña que no usas por mucho tiempo. La
              app instalada es mucho más estable.
            </p>
            <Link to="/install" className="mt-1 inline-flex text-xs font-semibold text-accent">
              Ver guía de instalación
            </Link>
          </div>
        </Card>
        <Card className="flex items-start gap-3">
          <Download className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">Exporta respaldos con frecuencia</p>
            <p className="text-xs leading-relaxed text-muted">
              No hay copia en la nube. Si borras la app o el sitio, el respaldo JSON es la única
              forma de recuperar tu historial.
            </p>
            <Link
              to="/profile/backup"
              className="mt-1 inline-flex text-xs font-semibold text-accent"
            >
              Ir a respaldos
            </Link>
          </div>
        </Card>
        <Card className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">No cambies de origen sin respaldar</p>
            <p className="text-xs leading-relaxed text-muted">
              Cada URL (por ejemplo, un túnel temporal distinto) tiene su propio IndexedDB. Exporta
              el JSON antes de moverte a otro origen.
            </p>
          </div>
        </Card>
      </div>

      <SectionTitle>Zona de riesgo</SectionTitle>
      <Card className="border-danger/40 bg-danger/5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <div className="min-w-0">
            <p className="text-sm font-bold">Borrar todos los datos</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Elimina sesiones, rutinas, mediciones, mesociclos, imágenes, récords y ajustes. Deja
              solo la biblioteca base de ejercicios. No se puede deshacer sin un respaldo.
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          className="mt-3 w-full"
          onClick={() => {
            setResetText('');
            setConfirmReset(true);
          }}
        >
          <Trash2 className="h-4 w-4" />
          Borrar todos mis datos
        </Button>
      </Card>

      <Card muted className="mt-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11px] leading-relaxed text-muted">
          Forge no envía datos a ningún servidor. La cuota y la persistencia las controla Safari; la
          app solo puede solicitarlas.
        </p>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => {
          setConfirmReset(false);
          setResetText('');
        }}
        onConfirm={() => void reset()}
        title="Borrar todos los datos"
        message={
          <div className="space-y-2">
            <p>
              Esta acción elimina todo tu historial y configuración. Antes de continuar, escribe{' '}
              <strong>BORRAR</strong>.
            </p>
            <Field label="Confirmación">
              <Input
                value={resetText}
                onChange={(event) => setResetText(event.target.value)}
                placeholder="BORRAR"
                autoCapitalize="characters"
              />
            </Field>
            {resetText && resetText !== 'BORRAR' && (
              <p className="text-xs text-danger">Escribe BORRAR en mayúsculas para habilitar.</p>
            )}
          </div>
        }
        confirmLabel={resetText === 'BORRAR' ? 'Borrar todo' : 'Escribe BORRAR'}
        loading={resetting}
      />
      {resetText !== 'BORRAR' && confirmReset && (
        <span className="sr-only">La confirmación requiere escribir BORRAR.</span>
      )}
    </div>
  );
}
