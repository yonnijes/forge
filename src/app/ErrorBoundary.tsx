import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';

interface State {
  error?: Error;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Forge error boundary', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg px-6">
        <div className="w-full max-w-sm text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-warning" />
          <h1 className="mt-4 text-xl font-bold">Algo salió mal</h1>
          <p className="mt-2 text-sm text-muted">
            Tus datos siguen en el teléfono. Recarga la app para volver a intentarlo.
          </p>
          <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-surface-2 p-2 text-left text-[10px] text-muted">
            {this.state.error.message}
          </pre>
          <div className="mt-5 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => this.setState({})}>
              <RotateCcw className="h-4 w-4" />
              Reintentar
            </Button>
            <Button variant="primary" className="flex-1" onClick={() => window.location.reload()}>
              Recargar
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
