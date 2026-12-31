import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Nilesoft Shell GUI render error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="flex h-full min-h-screen items-center justify-center p-6"
          style={{ color: 'var(--text-primary)' }}
        >
          <div className="studio-card max-w-md space-y-3 p-6 text-center">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {this.state.error.message || 'An unexpected UI error occurred.'}
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                className="studio-btn studio-btn-primary text-xs"
                onClick={() => window.location.reload()}
              >
                Reload App
              </button>
              <button
                type="button"
                className="studio-btn text-xs"
                onClick={() => this.setState({ error: null })}
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
