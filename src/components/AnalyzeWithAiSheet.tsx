import { useEffect, useMemo, useState } from 'react';
import { Copy, ShieldCheck, Sparkles } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { Button, Segmented, buttonClass } from '@/components/ui';
import { useSettings } from '@/app/SettingsProvider';
import {
  LLM_PROVIDERS,
  LLM_PROVIDER_INFO,
  LONG_PROMPT_URL_LENGTH,
  buildProviderUrl,
  resolveLlmProvider,
} from '@/lib/llm/providers';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Sin permiso de portapapeles: se intenta el método clásico.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function AnalyzeWithAiSheet({
  open,
  onClose,
  title,
  prompt,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  prompt: string;
}) {
  const { settings, updateSettings } = useSettings();
  const provider = resolveLlmProvider(settings.llmProvider);
  const info = LLM_PROVIDER_INFO[provider];
  const url = useMemo(() => buildProviderUrl(provider, prompt), [provider, prompt]);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  useEffect(() => {
    setCopied(false);
    setCopyError(false);
  }, [open, provider, prompt]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(id);
  }, [copied]);

  if (!open) return null;

  const longUrl = info.prefill && url.length > LONG_PROMPT_URL_LENGTH;

  const handleCopy = async () => {
    const ok = await copyToClipboard(prompt);
    setCopied(ok);
    setCopyError(!ok);
  };

  const handleOpen = () => {
    if (info.prefill) return;
    void copyToClipboard(prompt).then((ok) => {
      setCopied(ok);
      setCopyError(!ok);
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description="Revisa el texto antes de abrirlo."
      footer={
        <div className="space-y-2 pb-1">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass('primary', 'md', 'w-full')}
            onClick={handleOpen}
          >
            <Sparkles className="h-4 w-4" />
            {info.openLabel}
          </a>
          <Button variant="secondary" className="w-full" onClick={() => void handleCopy()}>
            <Copy className="h-4 w-4" />
            {copied ? 'Prompt copiado' : 'Copiar prompt'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 pb-2">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Asistente
          </p>
          <Segmented
            value={provider}
            onChange={(value) => void updateSettings({ llmProvider: value })}
            ariaLabel="Asistente de IA"
            options={LLM_PROVIDERS.map((id) => ({
              value: id,
              label: LLM_PROVIDER_INFO[id].label,
            }))}
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{info.note}</p>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-2 p-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          <p className="text-[11px] leading-relaxed text-muted">
            El prompt incluye tus datos de entrenamiento y personales si los registraste. Al abrirlo
            salen de este dispositivo y quedan en tu cuenta de {info.label}.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Prompt</p>
            <span className="text-[10px] text-muted">{prompt.length} caracteres</span>
          </div>
          <pre className="mt-1.5 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-2 p-3 font-sans text-[11px] leading-relaxed text-text">
            {prompt}
          </pre>
        </div>

        {longUrl && (
          <p className="text-[11px] leading-relaxed text-warning">
            El link es largo ({url.length} caracteres). Si el asistente no recibe el texto completo,
            usa “Copiar prompt” o pégalo manualmente.
          </p>
        )}
        {copyError && (
          <p role="alert" className="text-[11px] leading-relaxed text-danger">
            No se pudo copiar automáticamente. Selecciona el texto del prompt y cópialo a mano.
          </p>
        )}
        {copied && !copyError && (
          <p role="status" className="text-[11px] font-semibold text-success">
            Prompt copiado al portapapeles.
          </p>
        )}
      </div>
    </Sheet>
  );
}
