import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Share, SquarePlus } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { isIOS, isStandalone } from '@/lib/storage';

const DISMISS_KEY = 'forge-install-dismissed';

export function InstallBanner() {
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISS_KEY) === '1',
  );
  if (isStandalone() || dismissed) return null;

  return (
    <Card className="border-accent/40 bg-accent/5">
      <div className="flex items-start gap-3">
        <SquarePlus className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Instala Forge en tu iPhone</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Toca <strong>Compartir</strong> en Safari y elige{' '}
            <strong>Añadir a pantalla de inicio</strong>. Así funciona sin internet y proteges
            mejor tus datos.
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              to="/install"
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-fg"
            >
              Ver pasos
            </Link>
            <button
              type="button"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted"
              onClick={() => {
                localStorage.setItem(DISMISS_KEY, '1');
                setDismissed(true);
              }}
            >
              Ahora no
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function InstallSteps() {
  const installed = isStandalone();
  const ios = isIOS();

  if (installed) {
    return (
      <Card className="border-success/40 bg-success/5">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 text-success" />
          <div>
            <p className="font-bold">Forge está instalada</p>
            <p className="text-xs text-muted">La estás usando en modo aplicación.</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-center gap-3">
          <Share className="h-5 w-5 text-accent" />
          <div>
            <p className="text-sm font-bold">1. Abre esta página en Safari</p>
            <p className="text-xs text-muted">
              En iPhone, Safari es el navegador que permite instalar la app.
            </p>
          </div>
        </div>
      </Card>
      <Card>
        <div className="flex items-center gap-3">
          <SquarePlus className="h-5 w-5 text-accent" />
          <div>
            <p className="text-sm font-bold">2. Toca Compartir → Añadir a pantalla de inicio</p>
            <p className="text-xs text-muted">
              {ios
                ? 'El botón Compartir está en la barra inferior de Safari.'
                : 'En otros navegadores el menú puede llamarse “Instalar aplicación”.'}
            </p>
          </div>
        </div>
      </Card>
      <Card>
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-accent" />
          <div>
            <p className="text-sm font-bold">3. Abre Forge desde el ícono</p>
            <p className="text-xs text-muted">
              Entrena siempre desde la app instalada, no desde una pestaña. El almacenamiento de
              una pestaña es más vulnerable a limpiezas de iOS.
            </p>
          </div>
        </div>
      </Card>
      <Card muted>
        <div className="flex items-center gap-2">
          <Badge tone="warning">Importante</Badge>
          <p className="text-xs text-muted">Sin nube: exporta un respaldo con frecuencia.</p>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          iOS puede borrar los datos de un sitio si no se usa durante semanas o si se elimina la
          app. Por eso el respaldo por archivo es parte esencial de Forge.
        </p>
      </Card>
    </div>
  );
}
