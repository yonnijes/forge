import type { LlmProvider } from '@/domain/types';

export interface LlmProviderInfo {
  id: LlmProvider;
  label: string;
  /** false: el sitio no acepta el prompt por URL; se copia al portapapeles. */
  prefill: boolean;
  /** URL base. En proveedores con prefill se le concatena el prompt codificado. */
  baseUrl: string;
  note: string;
  openLabel: string;
}

export const DEFAULT_LLM_PROVIDER: LlmProvider = 'chatgpt';

export const LLM_PROVIDERS: LlmProvider[] = ['chatgpt', 'claude', 'gemini'];

export const LLM_PROVIDER_INFO: Record<LlmProvider, LlmProviderInfo> = {
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    prefill: true,
    baseUrl: 'https://chatgpt.com/?q=',
    note: 'Abre ChatGPT con el prompt cargado. Si ya iniciaste sesión, revísalo y envíalo.',
    openLabel: 'Abrir ChatGPT',
  },
  claude: {
    id: 'claude',
    label: 'Claude',
    prefill: true,
    baseUrl: 'https://claude.ai/new?q=',
    note: 'Abre Claude con el prompt cargado en el cuadro de mensaje para que lo revises y envíes.',
    openLabel: 'Abrir Claude',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    prefill: false,
    baseUrl: 'https://gemini.google.com/app',
    note: 'Gemini no acepta prompts por link: se copia el prompt y se abre Gemini para que lo pegues.',
    openLabel: 'Copiar y abrir Gemini',
  },
};

/** Los links con prompt en asistentes no son una API oficial; conviene avisar si son muy largos. */
export const LONG_PROMPT_URL_LENGTH = 6000;

export function resolveLlmProvider(value: LlmProvider | undefined | null): LlmProvider {
  return value && value in LLM_PROVIDER_INFO ? value : DEFAULT_LLM_PROVIDER;
}

/**
 * Arma el link del asistente. El prompt se codifica una sola vez.
 * En proveedores sin prefill (Gemini) devuelve la URL base; el llamador copia el prompt.
 */
export function buildProviderUrl(provider: LlmProvider, prompt: string): string {
  const info = LLM_PROVIDER_INFO[provider];
  if (!info.prefill) return info.baseUrl;
  return `${info.baseUrl}${encodeURIComponent(prompt)}`;
}
