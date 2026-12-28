import React, { Component, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center">
            <AlertTriangle className="h-16 w-16 text-red-500" />
            <h1 className="text-2xl font-semibold">Algo deu errado</h1>
            <p className="text-secondary max-w-md">
              Não foi possível abrir esta página. Verifique a conexão e tente novamente.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: undefined });
                window.location.reload();
              }}
              className="rounded bg-primary px-6 py-2 font-semibold text-white hover:bg-primary-light"
            >
              Tentar novamente
            </button>
            <a href="/" className="text-primary underline">Voltar à capa</a>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
