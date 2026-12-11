import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Database,
  Download,
  HeartPulse,
  Info,
  Lock,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { isStandalone } from '@/lib/storage';
import {
  Badge,
  Card,
  PageHeader,
  SectionTitle,
  buttonClass,
} from '@/components/ui';

const PRINCIPLES = [
  {
    icon: WifiOff,
    title: 'Funciona sin conexión',
    text: 'La app y tus datos quedan en el iPhone. No necesita internet para registrar una sesión, usar el temporizador ni consultar el historial.',
  },
  {
    icon: Database,
    title: 'Datos 100 % locales',
    text: 'Todo vive en IndexedDB dentro de este origen. No hay backend, cuentas, sincronización ni base de datos remota.',
  },
  {
    icon: Lock,
    title: 'Sin rastreo',
    text: 'No hay analítica, publicidad, cookies de terceros ni envío de información. Los respaldos los controlas tú.',
  },
  {
    icon: ShieldCheck,
    title: 'Récords confiables',
    text: 'Los récords se derivan del historial. Al editar o borrar una sesión, o al importar un respaldo, se recalculan desde cero.',
  },
];

export function AboutPage() {
  const navigate = useNavigate();
  const installed = isStandalone();

  return (
    <div>
      <PageHeader
        title="Acerca de Forge"
        subtitle="Un diario de entrenamiento local-first, hecho para el iPhone."
        back={() => navigate('/profile')}
      />

      <Card className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-2xl font-black text-accent-fg">
          F
        </div>
        <h2 className="mt-3 text-xl font-black tracking-tight">Forge</h2>
        <p className="text-xs text-muted">Versión 0.1.0 · Chile</p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          <Badge tone="accent">Local-first</Badge>
          <Badge tone={installed ? 'success' : 'neutral'}>
            {installed ? 'Instalada' : 'En Safari'}
          </Badge>
          <Badge tone="neutral">PWA</Badge>
        </div>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          Forge registra tus entrenamientos, calcula series efectivas, volumen y 1RM estimado, y te
          ayuda a ver el progreso sin depender de una nube.
        </p>
      </Card>

      <SectionTitle>Principios</SectionTitle>
      <div className="space-y-2">
        {PRINCIPLES.map((principle) => {
          const Icon = principle.icon;
          return (
            <Card key={principle.title} className="flex items-start gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div>
                <p className="text-sm font-semibold">{principle.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{principle.text}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <SectionTitle>Lo que Forge no hace</SectionTitle>
      <Card className="space-y-2 text-xs leading-relaxed text-muted">
        <p>· No crea cuentas ni pide correo, teléfono o contraseña de usuario.</p>
        <p>· No sube tus datos a servidores propios ni de terceros.</p>
        <p>· No lee Apple Health automáticamente: solo importa el archivo que tú eliges.</p>
        <p>· No calcula VO₂ máx ni reemplaza una evaluación médica.</p>
        <p>· No vende, comparte ni usa tus datos para publicidad.</p>
      </Card>

      <SectionTitle>Salud y seguridad</SectionTitle>
      <Card className="flex items-start gap-3">
        <HeartPulse className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
        <p className="text-xs leading-relaxed text-muted">
          La información de Forge es de apoyo al entrenamiento. No es consejo médico. Si tienes
          lesiones, dolor persistente o dudas sobre tu salud cardiovascular, consulta a un
          profesional. El %FC y el VO₂ máx son referencias, no diagnósticos.
        </p>
      </Card>

      <SectionTitle>Tecnología</SectionTitle>
      <Card className="space-y-1.5 text-xs text-muted">
        <p>
          <span className="font-semibold text-text">React + TypeScript</span> para la interfaz.
        </p>
        <p>
          <span className="font-semibold text-text">Dexie / IndexedDB</span> para los datos locales.
        </p>
        <p>
          <span className="font-semibold text-text">Vite + Workbox</span> para la PWA y el
          funcionamiento offline.
        </p>
        <p>
          <span className="font-semibold text-text">Web Crypto (AES-GCM)</span> para respaldos
          cifrados con contraseña.
        </p>
        <p>
          <span className="font-semibold text-text">Recharts</span> para los gráficos de progreso.
        </p>
      </Card>

      <SectionTitle>Atajos</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Link to="/install" className={buttonClass('secondary', 'md')}>
          <Smartphone className="h-4 w-4" />
          Instalar
        </Link>
        <Link to="/profile/backup" className={buttonClass('secondary', 'md')}>
          <Download className="h-4 w-4" />
          Respaldo
        </Link>
        <Link to="/glossary" className={buttonClass('ghost', 'md')}>
          <BookOpen className="h-4 w-4" />
          Glosario
        </Link>
        <Link to="/profile/storage" className={buttonClass('ghost', 'md')}>
          <Database className="h-4 w-4" />
          Almacenamiento
        </Link>
      </div>

      <Card muted className="mt-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11px] leading-relaxed text-muted">
          Este proyecto es de uso personal. No hay servicio de soporte ni recuperación remota: el
          respaldo JSON es tu red de seguridad.
        </p>
      </Card>
    </div>
  );
}
