import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F4] text-[#161412] p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DEC9] p-8 space-y-4">
            <h2 className="font-serif-display text-2xl font-semibold">Belle Fragrances</h2>
            <p className="text-sm text-[#5C5346]">
              Não foi possível concluir a operação solicitada. Recarregue a página ou tente novamente.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:opacity-90 transition-opacity"
            >
              Recarregar Aplicação
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
