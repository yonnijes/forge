import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HeartPulse,
  Info,
  Scale,
  Smartphone,
  Upload,
  Wind,
} from 'lucide-react';
import {
  parseAppleHealthFile,
  type HealthRecordPoint,
} from '@/lib/apple-health';
import { applyHealthRecords } from '@/data/repositories/bodyMetrics';
import { formatDateShort } from '@/domain/dates';
import { formatNumber } from '@/domain/units';
import { useToast } from '@/components/Toast';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Spinner,
  Stat,
  buttonClass,
} from '@/components/ui';

export function AppleHealthPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [records, setRecords] = useState<HealthRecordPoint[] | null>(null);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [parsing, setParsing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string>();

  const choose = async (selected: File | undefined) => {
    if (!selected) return;
    setFile(selected);
    setRecords(null);
    setError(undefined);
    setProgress({ loaded: 0, total: selected.size });
    setParsing(true);
    try {
      const parsed = await parseAppleHealthFile(selected, (loaded, total) =>
        setProgress({ loaded, total }),
      );
      setRecords(parsed);
      if (parsed.length === 0) {
        setError(
          'No encontramos registros de peso, VO₂ máx o FC en reposo en ese archivo.',
        );
      } else {
        toast.show(
          `Encontramos ${parsed.length} días con datos de salud.`,
          { tone: 'success' },
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar el archivo.');
    } finally {
      setParsing(false);
      setProgress(null);
    }
  };

  const apply = async () => {
    if (!records || records.length === 0) return;
    setApplying(true);
    try {
      const applied = await applyHealthRecords(records);
      toast.show(
        `Importados ${applied} días. Revisa tus mediciones y gráficos.`,
        { tone: 'success', duration: 6000 },
      );
      navigate('/measurements');
    } catch (err) {
      toast.show(err instanceof Error ? err.message : 'No se pudo importar.', {
        tone: 'danger',
      });
    } finally {
      setApplying(false);
    }
  };

  const weights = records?.filter((record) => record.weightKg != null) ?? [];
  const vo2 = records?.filter((record) => record.vo2max != null) ?? [];
  const heart = records?.filter((record) => record.restingHeartRate != null) ?? [];
  const dates = (records ?? []).map((record) => record.date).sort();
  const from = dates[0];
  const to = dates[dates.length - 1];

  return (
    <div>
      <PageHeader
        title="Apple Health"
        subtitle="Importa peso, VO₂ máx y FC en reposo desde tu exportación de Salud."
        back={() => navigate('/profile')}
      />

      <Card className="flex items-start gap-3">
        <HeartPulse className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
        <div className="min-w-0">
          <p className="text-sm font-bold">Importación manual y limitada</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Forge no se conecta a Apple Health ni lee datos en segundo plano. Tú eliges un archivo de
            exportación y la app solo guarda tres tipos: peso corporal, VO₂ máx y FC en reposo. La FC
            de cada sesión se sigue ingresando a mano.
          </p>
        </div>
      </Card>

      <SectionTitle>1. Prepara el archivo</SectionTitle>
      <Card className="space-y-2">
        <Step number="1" text="Abre la app Salud en tu iPhone." />
        <Step number="2" text="Toca tu foto de perfil y baja hasta “Exportar todos los datos de salud”." />
        <Step number="3" text="Comparte el ZIP a Archivos o AirDrop y descomprímelo." />
        <Step number="4" text="Selecciona el archivo export.xml en Forge." />
        <div className="flex items-start gap-2 rounded-xl bg-surface-2 p-2.5">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          <p className="text-[11px] leading-relaxed text-muted">
            El archivo puede pesar cientos de MB. Se procesa en un worker local: no se sube a
            internet. Mantén Forge abierta hasta que termine.
          </p>
        </div>
      </Card>

      <SectionTitle>2. Elige export.xml</SectionTitle>
      <Card className="space-y-3">
        <input
          ref={input}
          type="file"
          accept=".xml,application/xml,text/xml"
          className="hidden"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={() => input.current?.click()}
          disabled={parsing || applying}
        >
          <Upload className="h-4 w-4" />
          {parsing ? 'Procesando…' : file ? 'Elegir otro archivo' : 'Elegir archivo XML'}
        </Button>

        {file && (
          <div className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="truncate text-xs font-semibold">{file.name}</p>
            <p className="text-[11px] text-muted">
              {Math.round(file.size / 1024 / 1024) || '< 1'} MB
            </p>
          </div>
        )}

        {parsing && progress && (
          <div>
            <ProgressBar
              value={progress.loaded}
              max={Math.max(progress.total, 1)}
              className="h-2"
            />
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
              <Spinner className="h-3.5 w-3.5" />
              Leyendo {Math.round((progress.loaded / Math.max(progress.total, 1)) * 100)} % del
              archivo…
            </p>
          </div>
        )}

        {error && (
          <p className="flex items-start gap-1.5 rounded-xl bg-danger/10 p-2.5 text-xs font-medium text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
      </Card>

      {records && records.length > 0 && (
        <>
          <SectionTitle>3. Revisa y confirma</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            <Stat
              label="Peso"
              value={weights.length}
              hint="días con registro"
            />
            <Stat label="VO₂ máx" value={vo2.length} hint="días con registro" />
            <Stat
              label="FC reposo"
              value={heart.length}
              hint="días con registro"
            />
          </div>
          <Card className="mt-2 space-y-2">
            {from && to && (
              <p className="text-xs text-muted">
                Rango encontrado: {formatDateShort(from)} → {formatDateShort(to)} ({dates.length}{' '}
                días únicos)
              </p>
            )}
            {weights.length > 0 && (
              <Row
                icon={<Scale className="h-4 w-4 text-success" />}
                label="Peso corporal"
                detail={`${weights.length} registros · último ${formatNumber(weights[weights.length - 1]?.weightKg ?? 0, 1)} kg`}
              />
            )}
            {vo2.length > 0 && (
              <Row
                icon={<Wind className="h-4 w-4 text-accent" />}
                label="VO₂ máximo"
                detail={`${vo2.length} registros · último ${formatNumber(vo2[vo2.length - 1]?.vo2max ?? 0, 1)} ml/kg/min`}
              />
            )}
            {heart.length > 0 && (
              <Row
                icon={<HeartPulse className="h-4 w-4 text-danger" />}
                label="FC en reposo"
                detail={`${heart.length} registros · último ${heart[heart.length - 1]?.restingHeartRate ?? 0} ppm`}
              />
            )}
            <div className="flex items-start gap-2 rounded-xl bg-surface-2 p-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <p className="text-[11px] leading-relaxed text-muted">
                Si ya tienes una medición del mismo día, se actualizan solo los campos importados y se
                conservan tus medidas corporales. No se crean sesiones de entrenamiento.
              </p>
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void apply()}
              disabled={applying}
            >
              <CheckCircle2 className="h-4 w-4" />
              {applying ? 'Importando…' : 'Importar a mediciones'}
            </Button>
          </Card>
        </>
      )}

      <SectionTitle>Qué pasa con mis datos</SectionTitle>
      <Card className="space-y-2 text-xs leading-relaxed text-muted">
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
          El archivo se lee localmente y no se conserva después del procesamiento.
        </p>
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
          Solo se guardan los tres tipos permitidos, agrupados por día.
        </p>
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
          Puedes borrar cualquier medición desde la pantalla de Mediciones.
        </p>
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
          Los datos importados no se comparten con nadie: no hay backend.
        </p>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/measurements" className={buttonClass('secondary', 'md')}>
          Ver mediciones
        </Link>
        <Link to="/profile/backup" className={buttonClass('ghost', 'md')}>
          <Download className="h-4 w-4" />
          Respaldar
        </Link>
      </div>

      <Badge tone="neutral" className="mt-4">
        Importación manual · sin conexión a HealthKit
      </Badge>
    </div>
  );
}

function Step({ number, text }: { number: string; text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
        {number}
      </span>
      <p className="text-xs leading-relaxed text-muted">{text}</p>
    </div>
  );
}

function Row({
  icon,
  label,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  detail: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-2.5 py-2">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{label}</p>
        <p className="truncate text-[11px] text-muted">{detail}</p>
      </div>
    </div>
  );
}
