import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';
import { useState } from 'react';

export function UpdatePrompt() {
  const [dismissed, setDismissed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) {
        window.setInterval(() => {
          void registration.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  if (!needRefresh || dismissed) return null;

  return (
    <div className="safe-top fixed inset-x-0 top-0 z-[80] px-3">
      <div className="mx-auto flex max-w-md items-center gap-3 rounded-xl border border-accent/40 bg-surface p-3 shadow-xl">
        <RefreshCw className="h-5 w-5 shrink-0 text-accent" />
        <p className="min-w-0 flex-1 text-sm font-medium">Hay una actualización disponible.</p>
        <button
          type="button"
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-fg"
          onClick={() => void updateServiceWorker(true)}
        >
          Actualizar
        </button>
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={() => setDismissed(true)}
          className="text-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
