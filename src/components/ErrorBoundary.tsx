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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3EBDD] text-[#171717] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#FAF7F0] border border-[#171717]/15 p-8 rounded-xl">
            <p className="text-xs font-medium uppercase tracking-wider text-[#E87532] mb-2">
              Session Recovery
            </p>
            <h1 className="font-display text-2xl font-bold mb-3">
              Something interrupted the workspace
            </h1>
            <p className="text-sm text-[#858078] mb-6 leading-relaxed">
              Your recent code in the editor is safe. Reloading the workspace will restore a clean state.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#171717] text-[#FAF7F0] text-sm font-medium rounded-lg hover:bg-[#292929] transition-colors"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
