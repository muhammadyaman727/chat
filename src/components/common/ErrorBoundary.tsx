import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let friendly = 'Something unexpected happened while syncing your workspace.';

    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          friendly =
            'Cloud storage daily free-tier quota was reached. Your local workspace remains available and quota resets tomorrow.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          friendly =
            'You do not have permission to access this cloud resource. Please sign in again with a verified Google account.';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      if (raw) {
        friendly = raw;
      }
    }

    return { hasError: true, errorMessage: friendly };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-sky-50 dark:bg-[#212121] p-6 text-neutral-950 dark:text-white">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 shadow-xl p-6 space-y-4">
            <h1 className="font-display text-lg font-semibold">Workspace Sync Notice</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors"
            >
              Reload CHAT
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
