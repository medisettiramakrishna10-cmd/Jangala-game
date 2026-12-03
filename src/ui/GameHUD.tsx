import React from 'react';
import {
  Pause,
  Settings as SettingsIcon,
  Camera,
  Sun,
  CloudRain,
  Map as MapIcon,
  Play,
  Home,
  Trophy,
  Download,
  X,
  ArrowRight,
} from 'lucide-react';
import { useGameStore } from '../store/GameStore';
import { TimeOfDayPreset, WeatherType } from '../store/SaveSystem';
import { CircularMiniMap } from './MiniMap';

interface GameHUDProps {
  onCapturePhoto: () => void;
  onStartNextMission: (nextId: number) => void;
  onReturnToMenu: () => void;
}

const TIME_OPTIONS: { id: TimeOfDayPreset; label: string }[] = [
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Noon' },
  { id: 'golden', label: 'Golden' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

const WEATHER_OPTIONS: { id: WeatherType; label: string }[] = [
  { id: 'clear', label: 'Clear' },
  { id: 'cloudy', label: 'Cloudy' },
  { id: 'light_rain', label: 'Rain' },
  { id: 'heavy_rain', label: 'Storm' },
  { id: 'mist', label: 'Mist' },
];

const CAMERA_LABELS: Record<string, string> = {
  third_person: '3rd Person',
  isometric: 'Isometric',
  cinematic: 'Cinematic',
  comedy_front: 'Hero Face',
  vehicle: 'Bike Cam',
  photo: 'Photo Mode',
};

export const GameHUD: React.FC<GameHUDProps> = ({
  onCapturePhoto,
  onStartNextMission,
  onReturnToMenu,
}) => {
  const health = useGameStore((s) => s.health);
  const stamina = useGameStore((s) => s.stamina);
  const coins = useGameStore((s) => s.coins);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const isRidingVehicle = useGameStore((s) => s.isRidingVehicle);
  const activeVehicleName = useGameStore((s) => s.activeVehicleName);
  const activeMission = useGameStore((s) => s.activeMission);
  const missionBanner = useGameStore((s) => s.missionBanner);
  const dismissMissionBanner = useGameStore((s) => s.dismissMissionBanner);
  const nearbyPrompt = useGameStore((s) => s.nearbyPrompt);
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const comedyFlashText = useGameStore((s) => s.comedyFlashText);
  const expressionMap = useGameStore((s) => s.expressionMap);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const playMode = useGameStore((s) => s.playMode);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const weather = useGameStore((s) => s.weather);
  const setWeather = useGameStore((s) => s.setWeather);
  const isPaused = useGameStore((s) => s.isPaused);
  const setPaused = useGameStore((s) => s.setPaused);
  const setModal = useGameStore((s) => s.setModal);
  const lastScreenshotUrl = useGameStore((s) => s.lastScreenshotUrl);
  const setLastScreenshotUrl = useGameStore((s) => s.setLastScreenshotUrl);

  const cycleTime = () => {
    const idx = TIME_OPTIONS.findIndex((t) => t.id === timeOfDay);
    setTimeOfDay(TIME_OPTIONS[(idx + 1) % TIME_OPTIONS.length].id);
  };

  const cycleWeather = () => {
    const idx = WEATHER_OPTIONS.findIndex((w) => w.id === weather);
    setWeather(WEATHER_OPTIONS[(idx + 1) % WEATHER_OPTIONS.length].id);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none safe-top safe-bottom safe-left safe-right">
      {/* TOP LEFT: Circular Minimap + Health / Stamina / Coins */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-start gap-3 pointer-events-auto">
        <CircularMiniMap onExpand={() => setModal('map')} />

        <div className="hidden xs:flex sm:flex flex-col gap-1.5 rounded-xl border border-amber-500/25 bg-[#150e09]/86 px-3.5 py-2.5 min-w-[144px] shadow-lg">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-amber-300">JANGALA</span>
            <span className="font-mono-num font-bold text-amber-400">₹ {coins}</span>
          </div>

          {/* Health */}
          <div className="space-y-0.5">
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>Health</span>
              <span className="font-mono-num">{health}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
              />
            </div>
          </div>

          {/* Stamina */}
          <div className="space-y-0.5">
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>Stamina</span>
              <span className="font-mono-num">{stamina}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, stamina))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* TOP RIGHT: Mission Objective + Action Buttons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2 max-w-[270px] sm:max-w-xs pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <button
            onClick={cycleCameraMode}
            title="Switch Camera (C)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-[#150e09]/88 px-2.5 py-2 text-xs font-semibold text-amber-200 hover:bg-[#241810] transition-colors whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden md:inline">{CAMERA_LABELS[cameraMode] || 'Camera'}</span>
          </button>

          {cameraMode === 'photo' && (
            <button
              onClick={onCapturePhoto}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 whitespace-nowrap"
            >
              Snap Photo
            </button>
          )}

          {playMode === 'freeroam' && (
            <>
              <button
                onClick={cycleTime}
                title="Change Time of Day"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-[#150e09]/88 px-2.5 py-2 text-xs font-semibold text-stone-200 hover:bg-[#241810] whitespace-nowrap"
              >
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline capitalize">{timeOfDay}</span>
              </button>
              <button
                onClick={cycleWeather}
                title="Change Weather"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-[#150e09]/88 px-2.5 py-2 text-xs font-semibold text-stone-200 hover:bg-[#241810] whitespace-nowrap"
              >
                <CloudRain className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline capitalize">{weather.replace('_', ' ')}</span>
              </button>
            </>
          )}

          <button
            onClick={() => setModal('map')}
            title="Village Map (M)"
            className="rounded-lg border border-stone-700 bg-[#150e09]/88 p-2 text-stone-200 hover:bg-[#241810]"
          >
            <MapIcon className="h-4 w-4" />
          </button>
          <button
            onClick={() => setModal('settings')}
            title="Settings"
            className="rounded-lg border border-stone-700 bg-[#150e09]/88 p-2 text-stone-200 hover:bg-[#241810]"
          >
            <SettingsIcon className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPaused(true)}
            title="Pause (Esc)"
            className="rounded-lg border border-amber-500/35 bg-[#1d130c]/92 p-2 text-amber-200 hover:bg-[#2b1d12]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {/* Active Mission Card */}
        {activeMission ? (
          <div className="w-full rounded-xl border border-amber-500/35 bg-[#150e09]/88 px-3.5 py-2.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-400">
              <span className="truncate">
                M{String(activeMission.id).padStart(2, '0')} · {activeMission.title}
              </span>
              {activeMission.timerSeconds !== null && (
                <span
                  className={`font-mono-num font-bold ${
                    activeMission.timerSeconds <= 15 ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {activeMission.timerSeconds}s
                </span>
              )}
            </div>
            <p className="font-telugu text-[11px] text-amber-200/80">
              {activeMission.teluguTitle} · {activeMission.stepText}
            </p>
            <p className="mt-1 text-xs font-medium text-stone-100 leading-snug">
              {activeMission.objectiveText}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-stone-700/80 bg-[#150e09]/84 px-3.5 py-2 text-xs text-stone-200">
            <span className="font-semibold text-emerald-400">Free Roam</span>
            <span className="text-stone-500 mx-1.5">·</span>
            <button
              onClick={() => setModal('missions')}
              className="underline text-amber-300 hover:text-amber-200"
            >
              Pick Mission
            </button>
          </div>
        )}
      </div>

      {/* CENTER COMEDY FLASH BANNER */}
      {comedyFlashText && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 rounded-xl border border-amber-400/60 bg-[#7c1622]/94 px-5 py-2.5 text-center shadow-2xl">
          <p className="font-telugu text-sm sm:text-base font-bold text-amber-100">
            {comedyFlashText}
          </p>
        </div>
      )}

      {/* VEHICLE SPEEDOMETER (Bottom-Right on Desktop, Top-Center-Left on Mobile) */}
      {isRidingVehicle && (
        <div className="absolute bottom-24 right-5 sm:bottom-6 sm:right-6 rounded-2xl border border-amber-500/40 bg-[#140e0a]/90 px-4 py-3 text-right shadow-xl">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/85">
            {activeVehicleName || 'Motorcycle'}
          </div>
          <div className="flex items-baseline justify-end gap-1.5">
            <span className="font-mono-num text-3xl sm:text-4xl font-extrabold text-white leading-none">
              {speedKmh}
            </span>
            <span className="text-xs font-bold text-amber-400">KM/H</span>
          </div>
          <div className="mt-1 text-[10px] text-stone-400">
            H: Horn · Space: Brake · F: Exit
          </div>
        </div>
      )}

      {/* CONTEXT INTERACTION PROMPT */}
      {nearbyPrompt && !activeDialogue && (
        <div className="absolute bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#17100b]/92 px-4 py-2 text-center shadow-lg">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-stone-100 whitespace-nowrap">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-amber-500 px-1.5 font-mono-num text-xs font-extrabold text-stone-950">
              {nearbyPrompt.key}
            </span>
            <span>{nearbyPrompt.label}</span>
          </div>
          {nearbyPrompt.sublabel && (
            <p className="font-telugu text-[11px] text-amber-300/85 mt-0.5">
              {nearbyPrompt.sublabel}
            </p>
          )}
        </div>
      )}

      {/* TELUGU COMEDY DIALOGUE BOX WITH JANGALA'S PHOTOGRAPHIC EXPRESSION */}
      {activeDialogue && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[92vw] max-w-xl rounded-2xl border border-amber-500/45 bg-[#150e09]/95 p-3.5 sm:p-4 shadow-2xl">
          <div className="flex items-center gap-3.5">
            {expressionMap[activeDialogue.expression] && (
              <img
                src={expressionMap[activeDialogue.expression]}
                alt={`Jangala ${activeDialogue.expression}`}
                className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-full border-2 border-amber-400 object-cover bg-stone-900"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-telugu text-xs font-bold text-amber-400">
                {activeDialogue.speaker}
              </div>
              <p className="font-telugu mt-0.5 text-sm sm:text-base font-bold text-white leading-snug">
                “{activeDialogue.telugu}”
              </p>
              <p className="mt-0.5 text-xs text-stone-300 leading-snug">
                {activeDialogue.english}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP SUBTLE CONTROL STRIP (Bottom Left) */}
      {!activeDialogue && (
        <div className="hidden lg:flex items-center gap-3 absolute bottom-4 left-4 rounded-xl border border-stone-800 bg-[#140e0a]/82 px-3.5 py-2 text-[11px] text-stone-300">
          <span>WASD: Move</span>
          <span className="text-stone-600">·</span>
          <span>Shift: Run</span>
          <span className="text-stone-600">·</span>
          <span>Space: Jump</span>
          <span className="text-stone-600">·</span>
          <span>E: Talk</span>
          <span className="text-stone-600">·</span>
          <span>F: Vehicle</span>
          <span className="text-stone-600">·</span>
          <span>G: Dance</span>
          <span className="text-stone-600">·</span>
          <span>C: Camera</span>
        </div>
      )}

      {/* MISSION COMPLETION CELEBRATION BANNER */}
      {missionBanner && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-[#1a110b] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-8 w-8" />
            </div>

            {missionBanner.isFinalLegend ? (
              <>
                <p className="mt-3 text-xs font-bold tracking-[0.25em] text-amber-400 uppercase">
                  Grand Finale Complete
                </p>
                <h2 className="font-telugu mt-1.5 text-2xl sm:text-3xl font-extrabold text-yellow-300">
                  జంగాలా — మన ఊరి లెజెండ్!
                </h2>
              </>
            ) : (
              <>
                <p className="mt-3 text-xs font-bold tracking-[0.2em] text-emerald-400 uppercase">
                  Mission {String(missionBanner.missionId).padStart(2, '0')} Complete
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  {missionBanner.title}
                </h2>
                <p className="font-telugu text-sm font-bold text-amber-300">
                  {missionBanner.teluguTitle}
                </p>
              </>
            )}

            <p className="font-telugu mt-3 rounded-xl bg-[#271a11] px-4 py-3 text-sm font-semibold text-amber-100">
              “{missionBanner.comedyLine}”
            </p>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm font-bold">
              <span className="font-mono-num text-amber-400">
                +₹ {missionBanner.rewardCoins} Coins
              </span>
              {missionBanner.unlockedItem && (
                <span className="text-emerald-400">
                  Unlocked: {missionBanner.unlockedItem}
                </span>
              )}
            </div>

            <div className="mt-6 flex gap-3">
              {missionBanner.missionId < 10 ? (
                <button
                  onClick={() => {
                    dismissMissionBanner();
                    onStartNextMission(missionBanner.missionId + 1);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 py-3 text-sm font-extrabold text-white hover:brightness-110"
                >
                  Next Mission
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={dismissMissionBanner}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3 text-sm font-extrabold text-stone-950"
                >
                  Celebrate in Village!
                </button>
              )}
              <button
                onClick={dismissMissionBanner}
                className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 text-xs font-semibold text-stone-200 hover:bg-stone-700"
              >
                Free Roam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {isPaused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4 pointer-events-auto">
          <div className="w-full max-w-xs rounded-2xl border border-amber-500/35 bg-[#19110c] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-amber-300">
              Game Paused
            </h2>
            <p className="font-telugu mt-0.5 text-xs text-stone-400">
              మనోడు కాసేపు బ్రేక్ తీసుకున్నాడు!
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume Game
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  setModal('missions');
                }}
                className="rounded-xl border border-stone-700 bg-[#241810] py-2.5 text-sm font-semibold text-stone-100 hover:bg-[#312116]"
              >
                Mission Select
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  setModal('settings');
                }}
                className="rounded-xl border border-stone-700 bg-[#241810] py-2.5 text-sm font-semibold text-stone-100 hover:bg-[#312116]"
              >
                Settings
              </button>
              <button
                onClick={onReturnToMenu}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-900/60 bg-red-950/60 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-900/60"
              >
                <Home className="h-4 w-4" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHOTO MODE SCREENSHOT PREVIEW */}
      {lastScreenshotUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 pointer-events-auto">
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-[#19110c] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-amber-300">
                Village Snapshot Captured
              </h3>
              <button
                onClick={() => setLastScreenshotUrl(null)}
                className="rounded-lg bg-stone-800 p-1.5 text-stone-300 hover:bg-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lastScreenshotUrl}
              alt="Jangala photo mode capture"
              className="mt-3 w-full rounded-xl border border-stone-700 object-contain max-h-[55vh]"
            />
            <div className="mt-4 flex justify-end gap-3">
              <a
                href={lastScreenshotUrl}
                download="jangala-village-legend.png"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </a>
              <button
                onClick={() => setLastScreenshotUrl(null)}
                className="rounded-xl bg-stone-800 px-4 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
