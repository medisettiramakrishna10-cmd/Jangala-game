import React, { useState } from 'react';
import { X, RotateCcw, Wrench, Upload, Download } from 'lucide-react';
import { teluguVoice } from '../audio/TeluguDialogue';
import { usePWAInstall } from '../pwa/usePWA';
import { useGameStore } from '../store/GameStore';
import { GraphicsPreset, TimeOfDayPreset, WeatherType } from '../store/SaveSystem';

const GRAPHICS_OPTIONS: GraphicsPreset[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];
const TIMES: TimeOfDayPreset[] = ['sunrise', 'morning', 'afternoon', 'golden', 'sunset', 'night'];
const WEATHERS: WeatherType[] = ['clear', 'cloudy', 'light_rain', 'heavy_rain', 'mist'];

export const SettingsModal: React.FC = () => {
  const showSettings = useGameStore((s) => s.showSettings);
  const setModal = useGameStore((s) => s.setModal);
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);
  const setGraphicsPreset = useGameStore((s) => s.setGraphicsPreset);
  const audio = useGameStore((s) => s.audio);
  const updateAudio = useGameStore((s) => s.updateAudio);
  const controls = useGameStore((s) => s.controls);
  const updateControls = useGameStore((s) => s.updateControls);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const dayCycleAuto = useGameStore((s) => s.dayCycleAuto);
  const setDayCycleAuto = useGameStore((s) => s.setDayCycleAuto);
  const weather = useGameStore((s) => s.weather);
  const setWeather = useGameStore((s) => s.setWeather);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const [confirmReset, setConfirmReset] = useState(false);
  const [customVoiceMsg, setCustomVoiceMsg] = useState<string | null>(null);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (!showSettings) return null;

  const handleVoiceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    teluguVoice.registerCustomClip('greeting', file);
    setCustomVoiceMsg(`Loaded voice clip: ${file.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-amber-500/35 bg-[#18110c] text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-300">Game Settings</h2>
            <p className="text-xs text-stone-400">Graphics, Audio, Controls, Day/Night &amp; Weather</p>
          </div>
          <button
            onClick={() => setModal(null)}
            className="rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="game-scroll flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Graphics Quality */}
          <section>
            <h3 className="text-sm font-bold text-amber-200">Graphics Quality</h3>
            <p className="text-xs text-stone-400 mt-0.5">
              Use LOW or MEDIUM for steady mobile frame rates.
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {GRAPHICS_OPTIONS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => setGraphicsPreset(preset)}
                  className={`rounded-xl py-2.5 text-xs font-bold border transition-colors ${
                    graphicsPreset === preset
                      ? 'border-amber-400 bg-amber-500 text-stone-950'
                      : 'border-stone-700 bg-[#231912] text-stone-200 hover:bg-[#2f2117]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </section>

          {/* World Time & Weather */}
          <section className="grid sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-200">Time of Day</h3>
                <label className="flex items-center gap-1.5 text-xs text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dayCycleAuto}
                    onChange={(e) => setDayCycleAuto(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Auto Cycle
                </label>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {TIMES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeOfDay(t)}
                    className={`rounded-lg py-1.5 text-xs font-semibold capitalize border ${
                      timeOfDay === t
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-700 bg-[#231912] text-stone-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-amber-200">Village Weather</h3>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {WEATHERS.map((w) => (
                  <button
                    key={w}
                    onClick={() => setWeather(w)}
                    className={`rounded-lg py-1.5 text-xs font-semibold capitalize border ${
                      weather === w
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-stone-700 bg-[#231912] text-stone-300'
                    }`}
                  >
                    {w.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Independent Audio Mixer */}
          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-200">Audio &amp; Telugu Voice</h3>
              <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={audio.speechEnabled}
                  onChange={(e) => updateAudio({ speechEnabled: e.target.checked })}
                  className="accent-amber-500"
                />
                Telugu Speech Synthesis
              </label>
            </div>
            <div className="mt-3 space-y-2.5">
              {(
                [
                  ['master', 'Master Volume'],
                  ['music', 'Music & Festival Percussion'],
                  ['dialogue', 'Telugu Dialogue'],
                  ['sfx', 'Sound Effects & Engine'],
                  ['ambient', 'Village Ambience & Rain'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center gap-3 text-xs">
                  <span className="w-44 text-stone-300">{label}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audio[key]}
                    onChange={(e) => updateAudio({ [key]: Number(e.target.value) })}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="w-10 text-right font-mono-num text-amber-300">
                    {Math.round(audio[key] * 100)}%
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-stone-700 bg-[#231912] px-3 py-1.5 text-xs font-semibold text-stone-200 hover:bg-[#302116] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                Upload Optional Custom Voice Clip
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleVoiceUpload}
                  className="hidden"
                />
              </label>
              {customVoiceMsg && <span className="text-xs text-emerald-400">{customVoiceMsg}</span>}
            </div>
          </section>

          {/* Controls */}
          <section>
            <h3 className="text-sm font-bold text-amber-200">Controls &amp; Mobile Touch</h3>
            <div className="mt-3 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-300">Touch Controls Visibility</span>
                <div className="flex gap-1.5">
                  {(['auto', 'always', 'off'] as const).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => updateControls({ showTouchControls: opt })}
                      className={`rounded-lg px-3 py-1.5 capitalize font-semibold border ${
                        controls.showTouchControls === opt
                          ? 'border-amber-400 bg-amber-500 text-stone-950'
                          : 'border-stone-700 bg-[#231912] text-stone-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-44 text-stone-300">Mobile Button Size</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={controls.mobileButtonScale}
                  onChange={(e) =>
                    updateControls({ mobileButtonScale: Number(e.target.value) })
                  }
                  className="flex-1 accent-amber-500"
                />
                <span className="w-10 text-right font-mono-num text-amber-300">
                  {Math.round(controls.mobileButtonScale * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-44 text-stone-300">Camera Sensitivity</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={controls.cameraSensitivity}
                  onChange={(e) =>
                    updateControls({ cameraSensitivity: Number(e.target.value) })
                  }
                  className="flex-1 accent-amber-500"
                />
                <span className="w-10 text-right font-mono-num text-amber-300">
                  {controls.cameraSensitivity.toFixed(1)}x
                </span>
              </div>
            </div>
          </section>

          {/* Save Management, PWA & Hidden Developer Asset Editor */}
          <section className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/70 bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Save Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await resetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    Confirm Reset
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg bg-stone-800 px-3 py-2 text-xs text-stone-300"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {!isInstalled && isInstallable && (
                <button
                  onClick={() => void install()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-stone-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install PWA
                </button>
              )}
            </div>

            <button
              onClick={() => setModal('editor')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-[#231912] px-3 py-2 text-xs font-semibold text-stone-300 hover:text-amber-300"
              title="Shortcut: Ctrl + Shift + E"
            >
              <Wrench className="h-3.5 w-3.5" />
              Sprite Asset Editor
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
