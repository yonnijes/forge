import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  exportBackup,
  exportCsv,
  type ExportResult,
} from '@/data/backup/export';
import {
  importBackupFile,
  PasswordRequiredError,
  previewBackupFile,
  type BackupPreview,
} from '@/data/backup/import';
import { listSessions } from '@/data/repositories/sessions';
import { listRoutines } from '@/data/repositories/routines';
import { listExercises } from '@/data/repositories/exercises';
import { listBodyMetrics } from '@/data/repositories/bodyMetrics';
import { formatDateShort, relativeDayLabel } from '@/domain/dates';
import { useSettings } from '@/app/SettingsProvider';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/Sheet';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  PageHeader,
  SectionTitle,
  Segmented,
  Spinner,
} from '@/components/ui';

export function BackupPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const importInput = useRef<HTMLInputElement>(null);

  const [includeBlobs, setIncludeBlobs] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [exporting, setExporting] = useState(false);

  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string>();
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [downloadPreImport, setDownloadPreImport] = useState(true);
  const [confirmImport, setConfirmImport] = useState(false);
  const [importing, setImporting] = useState(false);

  const data = useLiveQuery(async () => {
    const [sessions, routines, exercises, metrics] = await Promise.all([
      listSessions({}),
      listRoutines(true),
      listExercises({ includeArchived: true }),
      listBodyMetrics(),
    ]);
    return {
      sessions: sessions.length,
      routines: routines.length,
      exercises: exercises.length,
      metrics: metrics.length,
    };
  }, []);

  const doExport = async () => {
    if (password && password.length < 8) {
      toast.show('La contraseña debe tener al menos 8 caracteres.', { tone: 'danger' });
      return;
    }
    if (password && password !== confirmPassword) {
      toast.show('Las contraseñas no coinciden.', { tone: 'danger' });
      return;
    }
    setExporting(true);
    try {
      const result: ExportResult = await exportBackup({
        password: password || undefined,
        includeBlobs,
      });
      if (result.status === 'cancelled') {
        toast.show('Exportación cancelada. No se actualizó el recordatorio de respaldo.');
      } else {
        toast.show(
          `Respaldo ${result.status === 'shared' ? 'compartido' : 'descargado'}: ${result.filename}`,
          { tone: 'success' },
        );
        setPassword('');
        setConfirmPassword('');
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo exportar.', {
        tone: 'danger',
      });
    } finally {
      setExporting(false);
    }
  };

  const doCsv = async () => {
    setExporting(true);
    try {
      const result = await exportCsv();
      if (result.status !== 'cancelled') {
        toast.show(`CSV listo: ${result.filename}`, { tone: 'success' });
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo exportar el CSV.', {
        tone: 'danger',
      });
    } finally {
      setExporting(false);
    }
  };

  const loadPreview = async (file: File, pwd?: string) => {
    setPreviewBusy(true);
    setPreviewError(undefined);
    try {
      const result = await previewBackupFile(file, pwd);
      setPreview(result.preview);
      setPreviewError(undefined);
    } catch (error) {
      setPreview(null);
      setPreviewError(
        error instanceof PasswordRequiredError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'No se pudo leer el archivo.',
      );
    } finally {
      setPreviewBusy(false);
    }
  };

  const chooseImportFile = (file: File | undefined) => {
    if (!file) return;
    setImportFile(file);
    setPreview(null);
    setImportPassword('');
    setPreviewError(undefined);
    void loadPreview(file);
  };

  const resetImport = () => {
    setImportFile(null);
    setPreview(null);
    setPreviewError(undefined);
    setImportPassword('');
    setImportMode('merge');
    setDownloadPreImport(true);
    setConfirmImport(false);
    if (importInput.current) importInput.current.value = '';
  };

  const doImport = async () => {
    if (!importFile) return;
    setImporting(true);
    try {
      const result = await importBackupFile(importFile, {
        mode: importMode,
        password: importPassword || undefined,
        downloadPreImportBackup: downloadPreImport,
      });
      toast.show(
        `Importación ${result.mode === 'replace' ? 'reemplazó' : 'combinó'} tus datos: ${result.imported.sessions} sesiones y ${result.imported.sets} series.`,
        { tone: 'success', duration: 6000 },
      );
      resetImport();
      navigate('/');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'No se pudo importar.', {
        tone: 'danger',
        duration: 6000,
      });
    } finally {
      setImporting(false);
      setConfirmImport(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Respaldo y exportación"
        subtitle="Sin nube, el archivo de respaldo es tu red de seguridad."
        back={() => navigate('/profile')}
      />

      <Card className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <div className="min-w-0">
          <p className="text-sm font-bold">
            {settings.lastBackupAt
              ? `Último respaldo: ${relativeDayLabel(settings.lastBackupAt.slice(0, 10))}`
              : 'Aún no tienes un respaldo'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Guarda el archivo en iCloud Drive, Archivos o donde prefieras. Forge no puede recuperar
            tus datos si borras la app sin un respaldo.
          </p>
          {settings.lastBackupAt && (
            <Badge tone="success" className="mt-1.5">
              <CheckCircle2 className="h-3 w-3" />
              Respaldo registrado
            </Badge>
          )}
        </div>
      </Card>

      <SectionTitle>Exportar respaldo completo</SectionTitle>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-2 text-center">
          <MiniStat label="Sesiones" value={data?.sessions} />
          <MiniStat label="Ejercicios" value={data?.exercises} />
          <MiniStat label="Rutinas" value={data?.routines} />
          <MiniStat label="Mediciones" value={data?.metrics} />
        </div>

        <Checkbox
          checked={includeBlobs}
          onChange={setIncludeBlobs}
          label="Incluir imágenes de ejercicios"
          sublabel="Hace el archivo más grande, pero conserva las fotos de referencia."
        />

        <Field
          label="Contraseña (opcional)"
          hint="Si la defines, el JSON se cifra con AES-GCM. Guárdala: sin ella no se puede abrir."
        >
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Mínimo 8 caracteres"
            autoComplete="new-password"
          />
        </Field>

        {password && (
          <Field label="Repetir contraseña">
            <Input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Repite la contraseña"
              autoComplete="new-password"
            />
          </Field>
        )}

        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={() => void doExport()}
          disabled={exporting}
        >
          <Download className="h-4 w-4" />
          {exporting
            ? 'Preparando…'
            : password
              ? 'Exportar JSON cifrado'
              : 'Exportar JSON'}
        </Button>
        <p className="text-[11px] text-muted">
          En iPhone se abre la hoja de compartir. Si cancelas, no se marca como respaldo hecho.
        </p>
      </Card>

      <SectionTitle>Exportar historial para planillas</SectionTitle>
      <Card className="space-y-2">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">CSV de sesiones y series</p>
            <p className="text-xs leading-relaxed text-muted">
              Incluye fecha, rutina, ejercicio, peso, reps, RIR, volumen y 1RM. No incluye
              mediciones corporales ni configuración.
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void doCsv()}
          disabled={exporting}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Exportar CSV
        </Button>
      </Card>

      <SectionTitle>Importar respaldo</SectionTitle>
      <Card className="space-y-3">
        <div className="flex items-start gap-3">
          <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Restaurar desde un archivo JSON</p>
            <p className="text-xs leading-relaxed text-muted">
              Primero se muestra un resumen. Nada se escribe hasta que confirmes. Los récords se
              recalculan desde el historial, no se confía en el archivo.
            </p>
          </div>
        </div>

        <input
          ref={importInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => chooseImportFile(event.target.files?.[0])}
        />
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => importInput.current?.click()}
        >
          <Upload className="h-4 w-4" />
          Elegir archivo de respaldo
        </Button>

        {importFile && (
          <div className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="truncate text-xs font-semibold">{importFile.name}</p>
            <p className="text-[11px] text-muted">{Math.round(importFile.size / 1024)} KB</p>

            {previewBusy && (
              <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                <Spinner className="h-4 w-4" />
                Leyendo archivo…
              </div>
            )}

            {!preview && !previewBusy && (
              <div className="mt-3 space-y-2">
                {previewError && (
                  <p className="flex items-start gap-1.5 text-xs font-medium text-danger">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {previewError}
                  </p>
                )}
                <Field label="Contraseña del respaldo" hint="Si el archivo está cifrado.">
                  <Input
                    type="password"
                    value={importPassword}
                    onChange={(event) => setImportPassword(event.target.value)}
                    placeholder="Contraseña"
                    autoComplete="current-password"
                  />
                </Field>
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => void loadPreview(importFile, importPassword || undefined)}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Abrir respaldo
                  </Button>
                  <Button variant="ghost" size="sm" onClick={resetImport}>
                    Quitar
                  </Button>
                </div>
              </div>
            )}

            {preview && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <span className="text-muted">Exportado</span>
                  <span className="text-right font-semibold">
                    {formatDateShort(preview.exportedAt.slice(0, 10))}
                  </span>
                  <span className="text-muted">Sesiones</span>
                  <span className="text-right font-semibold">{preview.counts.sessions}</span>
                  <span className="text-muted">Series</span>
                  <span className="text-right font-semibold">{preview.counts.sets}</span>
                  <span className="text-muted">Rutinas</span>
                  <span className="text-right font-semibold">{preview.counts.routines}</span>
                  <span className="text-muted">Mediciones</span>
                  <span className="text-right font-semibold">{preview.counts.bodyMetrics}</span>
                  {preview.dateRange && (
                    <>
                      <span className="text-muted">Rango de fechas</span>
                      <span className="text-right font-semibold">
                        {preview.dateRange.from} → {preview.dateRange.to}
                      </span>
                    </>
                  )}
                </div>
                {preview.encrypted && (
                  <Badge tone="info">
                    <Lock className="h-3 w-3" />
                    Archivo cifrado
                  </Badge>
                )}

                <Field label="Cómo importar">
                  <Segmented
                    value={importMode}
                    onChange={setImportMode}
                    ariaLabel="Modo de importación"
                    options={[
                      { value: 'merge', label: 'Combinar' },
                      { value: 'replace', label: 'Reemplazar' },
                    ]}
                  />
                </Field>
                <p className="text-[11px] leading-relaxed text-muted">
                  {importMode === 'merge'
                    ? 'Combinar conserva lo que ya tienes y agrega lo que falte o sea más reciente.'
                    : 'Reemplazar borra los datos actuales y deja exactamente los del archivo.'}
                </p>

                {importMode === 'replace' && (
                  <Checkbox
                    checked={downloadPreImport}
                    onChange={setDownloadPreImport}
                    label="Descargar respaldo del estado actual"
                    sublabel="Recomendado antes de reemplazar."
                  />
                )}

                <Button
                  variant={importMode === 'replace' ? 'danger' : 'primary'}
                  className="w-full"
                  onClick={() => setConfirmImport(true)}
                >
                  <Upload className="h-4 w-4" />
                  {importMode === 'replace' ? 'Reemplazar mis datos' : 'Combinar datos'}
                </Button>
                <Button variant="ghost" size="sm" className="w-full" onClick={resetImport}>
                  Cancelar importación
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <SectionTitle>Buenas prácticas</SectionTitle>
      <Card className="space-y-2">
        <Practice text="Respalda antes de cambiar de iPhone, de navegador o de origen web. IndexedDB no se comparte entre orígenes distintos." />
        <Practice text="Si usas contraseña, guárdala en un lugar seguro: Forge no puede recuperarla." />
        <Practice text="El CSV sirve para analizar, pero no puede restaurar la app: para eso usa el JSON." />
        <Practice text="Los datos de salud importados desde Apple Health se guardan solo como peso, VO₂ máx y FC en reposo." />
      </Card>

      {!data && (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      )}

      <ConfirmDialog
        open={confirmImport}
        onClose={() => setConfirmImport(false)}
        onConfirm={() => void doImport()}
        title={importMode === 'replace' ? 'Reemplazar todos tus datos' : 'Combinar respaldo'}
        message={
          importMode === 'replace'
            ? 'Se borrarán las sesiones, rutinas, mediciones y ajustes actuales. Si marcaste la opción, primero se descargará un respaldo del estado actual. ¿Continuar?'
            : 'Se agregarán los datos del archivo que falten o sean más recientes. Lo que ya tienes se conserva. ¿Continuar?'
        }
        confirmLabel={importMode === 'replace' ? 'Reemplazar' : 'Combinar'}
        loading={importing}
      />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-xl bg-surface-2 px-2 py-2">
      <p className="tabular text-lg font-bold">{value ?? '—'}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
    </div>
  );
}

function Practice({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
      {text}
    </p>
  );
}
