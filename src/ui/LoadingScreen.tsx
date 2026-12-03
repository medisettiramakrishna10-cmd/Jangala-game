import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { useGameStore } from '../store/GameStore';
import { REFERENCE_ASSETS } from '../character/CharacterIdentity';

interface LoadingScreenProps {
  onRetry: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onRetry }) => {
  const loading = useGameStore((s) => s.loading);
  const webglError = useGameStore((s) => s.webglError);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#140e0a] px-6 text-stone-100">
      <div className="w-full max-w-lg border border-amber-500/25 bg-[#1c140e] p-8 rounded-2xl shadow-2xl">
        <div className="flex items-center gap-5">
          <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-amber-400/35 bg-[#2a1d14]">
            <img
              src={REFERENCE_ASSETS.original}
              alt="Jangala character reference"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-amber-300">
              JANGALA
            </h1>
            <p className="text-xs font-semibold tracking-[0.22em] text-amber-100/80 uppercase">
              The Village Legend
            </p>
            <p className="font-telugu mt-1.5 text-base font-bold text-amber-400">
              మనోడు మామూలోడు కాదు!
            </p>
          </div>
        </div>

        {webglError || loading.error ? (
          <div className="mt-6 rounded-xl border border-red-500/40 bg-red-950/60 p-4">
            <div className="flex items-center gap-2 text-red-300 font-semibold text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Initialization Notice</span>
            </div>
            <p className="mt-1.5 text-xs text-red-100/90 leading-relaxed">
              {webglError || loading.error}
            </p>
            <button
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Initialization
            </button>
          </div>
        ) : (
          <div className="mt-7">
            <div className="flex items-center justify-between text-xs font-medium text-stone-300">
              <span>{loading.label}</span>
              <span className="font-mono-num text-amber-300 font-bold">
                {Math.min(100, Math.max(0, Math.round(loading.progress)))}%
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-amber-500 to-yellow-300 transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.04, loading.progress / 100)})` }}
              />
            </div>
            <p className="mt-2.5 text-xs text-stone-400 truncate">{loading.detail}</p>
          </div>
        )}
      </div>
    </div>
  );
};
