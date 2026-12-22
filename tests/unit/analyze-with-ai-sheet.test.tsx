import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AnalyzeWithAiSheet } from '@/components/AnalyzeWithAiSheet';
import { defaultSettings } from '@/domain/constants';
import { buildProviderUrl } from '@/lib/llm/providers';
import type { Settings } from '@/domain/types';

const mocks = vi.hoisted(() => ({
  settings: null as Settings | null,
  updateSettings: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock('@/app/SettingsProvider', () => ({
  useSettings: () => ({
    settings: mocks.settings,
    updateSettings: mocks.updateSettings,
  }),
}));

const PROMPT = 'Analiza mi sesión:\n80 kg × 10 & RIR 2';

beforeEach(() => {
  mocks.settings = { ...defaultSettings(), llmProvider: 'chatgpt' };
  mocks.updateSettings.mockReset();
  mocks.writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(window.navigator, 'clipboard', {
    value: { writeText: mocks.writeText },
    configurable: true,
  });
});

describe('AnalyzeWithAiSheet', () => {
  it('muestra el prompt, el aviso de privacidad y el link de ChatGPT por defecto', () => {
    render(
      <AnalyzeWithAiSheet open onClose={() => undefined} title="Analizar sesión" prompt={PROMPT} />,
    );
    expect(screen.getByText(/Analiza mi sesión/)).toBeInTheDocument();
    expect(screen.getByText(/salen de este dispositivo/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Abrir ChatGPT/ });
    expect(link).toHaveAttribute('href', buildProviderUrl('chatgpt', PROMPT));
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: /Copiar prompt/ })).toBeInTheDocument();
  });

  it('cambia el proveedor y lo guarda en ajustes', () => {
    render(
      <AnalyzeWithAiSheet open onClose={() => undefined} title="Analizar sesión" prompt={PROMPT} />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Claude' }));
    expect(mocks.updateSettings).toHaveBeenCalledWith({ llmProvider: 'claude' });
    fireEvent.click(screen.getByRole('tab', { name: 'Gemini' }));
    expect(mocks.updateSettings).toHaveBeenCalledWith({ llmProvider: 'gemini' });
  });

  it('copia el prompt al portapapeles', async () => {
    render(
      <AnalyzeWithAiSheet open onClose={() => undefined} title="Analizar sesión" prompt={PROMPT} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Copiar prompt/ }));
    expect(mocks.writeText).toHaveBeenCalledWith(PROMPT);
    expect(await screen.findByText('Prompt copiado al portapapeles.')).toBeInTheDocument();
  });

  it('en Gemini explica que se copia el prompt y abre sin parámetros', () => {
    mocks.settings = { ...defaultSettings(), llmProvider: 'gemini' };
    render(
      <AnalyzeWithAiSheet open onClose={() => undefined} title="Analizar sesión" prompt={PROMPT} />,
    );
    const link = screen.getByRole('link', { name: /Copiar y abrir Gemini/ });
    expect(link).toHaveAttribute('href', 'https://gemini.google.com/app');
    expect(screen.getByText(/se copia el prompt/)).toBeInTheDocument();
  });
});
