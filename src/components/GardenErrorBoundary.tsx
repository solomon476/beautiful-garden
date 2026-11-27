import React from 'react';
import { RefreshCw, RotateCw, ShieldAlert } from 'lucide-react';
import { forceAppSync } from '../utils/appSync';
import { isChunkLoadError } from '../utils/lazyRecovery';

interface GardenErrorBoundaryProps {
  children: React.ReactNode;
  level?: 'app' | 'section';
  resetKey?: string | number;
  sectionLabel?: string;
}

interface GardenErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkFailure: boolean;
}

export class GardenErrorBoundary extends React.Component<
  GardenErrorBoundaryProps,
  GardenErrorBoundaryState
> {
  constructor(props: GardenErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isChunkFailure: false,
    };
  }

  static getDerivedStateFromError(error: unknown): GardenErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error || 'Unexpected error');
    return {
      hasError: true,
      errorMessage: message,
      isChunkFailure: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('[GardenErrorBoundary] Caught runtime error:', error, errorInfo);
  }

  componentDidUpdate(prevProps: GardenErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', isChunkFailure: false });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '', isChunkFailure: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAppLevel = this.props.level === 'app';

    return (
      <div
        role="alert"
        className={
          isAppLevel
            ? 'min-h-screen w-full flex items-center justify-center p-6 bg-[#070311] text-white'
            : 'my-6 mx-auto max-w-lg rounded-3xl p-6 bg-[#130926]/95 border border-pink-400/30 text-white shadow-2xl text-center space-y-4'
        }
      >
        <div
          className={
            isAppLevel
              ? 'max-w-md w-full rounded-3xl p-6 sm:p-8 bg-[#130926]/95 border border-pink-400/30 shadow-2xl text-center space-y-4'
              : 'space-y-4'
          }
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-pink-500/20 border border-pink-400/35 flex items-center justify-center text-pink-300">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-serif text-xl font-bold text-white">
              {this.state.isChunkFailure
                ? 'A Fresh Garden Update Is Ready ✨'
                : `${this.props.sectionLabel || 'This space'} paused for a moment`}
            </h2>
            <p className="text-xs sm:text-sm text-pink-100/80 leading-relaxed">
              {this.state.isChunkFailure
                ? 'A newer version of the garden was deployed cleanly. Tap Sync & Refresh to load the latest files.'
                : 'Your photos, letters, and notes are safely stored. Tap Try Again or refresh the garden.'}
            </p>
          </div>

          {this.state.errorMessage && (
            <p className="text-[11px] font-mono text-pink-200/60 bg-black/30 rounded-xl px-3 py-2 break-words border border-white/10">
              {this.state.errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {!isAppLevel && (
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                void forceAppSync();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 border border-white/20 text-xs font-semibold text-white shadow-lg shadow-pink-500/25 transition-all cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Sync &amp; Refresh App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

