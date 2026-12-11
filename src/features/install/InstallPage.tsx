import { useNavigate } from 'react-router-dom';
import { Compass, Download, ShieldCheck, WifiOff } from 'lucide-react';
import { InstallSteps } from '@/components/InstallGuide';
import { Card, PageHeader, SectionTitle } from '@/components/ui';

export function InstallPage() {
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader
        title="Instalar Forge"
        subtitle="Una app local, sin cuentas y sin nube. Instalada funciona sin internet."
        back={() => navigate(-1)}
      />
      <InstallSteps />
      <SectionTitle>Por qué instalarla</SectionTitle>
      <div className="space-y-2">
        <Card className="flex items-start gap-3">
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">Funciona sin señal</p>
            <p className="text-xs text-muted">
              Todos los datos y archivos viven en tu iPhone. No se envía nada a ningún servidor.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">Tus datos son tuyos</p>
            <p className="text-xs text-muted">
              No hay cuentas, analítica ni rastreadores. Exporta un respaldo cuando quieras.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3">
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">Siempre desde el ícono</p>
            <p className="text-xs text-muted">
              Entrena desde la app instalada, no desde una pestaña de Safari: iOS puede limpiar el
              almacenamiento de una pestaña con más facilidad.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3">
          <Download className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold">Respalda seguido</p>
            <p className="text-xs text-muted">
              Como no hay nube, el archivo de respaldo es tu red de seguridad. Forge te recuerda
              hacerlo desde Inicio y Perfil.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
