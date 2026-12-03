import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  Compass,
  Map,
  Settings as SettingsIcon,
  HelpCircle,
  Award,
  Download,
  WifiOff,
  CheckCircle2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { REFERENCE_ASSETS } from '../character/CharacterIdentity';
import { usePWAInstall } from '../pwa/usePWA';
import { useGameStore } from '../store/GameStore';

interface MainMenuProps {
  onPlayNew: () => void;
  onContinue: () => void;
  onFreeRoam: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onPlayNew,
  onContinue,
  onFreeRoam,
}) => {
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const completedCount = useGameStore((s) => s.completedMissions.length);
  const coins = useGameStore((s) => s.coins);
  const portraitUrl = useGameStore((s) => s.portraitUrl);
  const setModal = useGameStore((s) => s.setModal);
  const audioSettings = useGameStore((s) => s.audio);
  const updateAudio = useGameStore((s) => s.updateAudio);

  const { isInstallable, isInstalled, isIOS, offlineReady, isOnline, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [menuMusicOn, setMenuMusicOn] = useState(false);

  const toggleMenuMusic = () => {
    audioManager.unlock();
    const next = !menuMusicOn;
    setMenuMusicOn(next);
    audioManager.setMenuMusic(next);
    if (next && audioSettings.music < 0.1) {
      updateAudio({ music: 0.55 });
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#120b07]/90 via-[#120b07]/62 to-[#120b07]/25 safe-top safe-bottom safe-left safe-right pointer-events-auto">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 pt-4 md:px-10 md:pt-6">
        <div className="flex items-center gap-3 text-xs text-stone-300">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
              <WifiOff className="h-3.5 w-3.5" />
              Offline Mode Active
            </span>
          ) : offlineReady ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300/90 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Offline Play Ready
            </span>
          ) : (
            <span className="text-stone-400">South Indian Open-World Adventure</span>
          )}
          <span className="text-stone-600" aria-hidden="true">·</span>
          <span className="font-mono-num text-amber-300 font-semibold">₹ {coins}</span>
          <span className="text-stone-600" aria-hidden="true">·</span>
          <span className="font-mono-num text-stone-300">{completedCount}/10 Missions</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={toggleMenuMusic}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-[#1f150f]/90 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-[#2d1e15] transition-colors whitespace-nowrap shrink-0"
            title="Toggle Menu Folk Music"
          >
            {menuMusicOn ? <Volume2 className="h-3.5 w-3.5 text-amber-400" /> : <VolumeX className="h-3.5 w-3.5 text-stone-400" />}
            <span className="hidden sm:inline">{menuMusicOn ? 'Music On' : 'Music'}</span>
          </button>

          {!isInstalled && isInstallable && (
            <button
              onClick={() => void install()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#1f150f]/90 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-[#2d1e15] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Install on iOS
            </button>
          )}
        </div>
      </div>

      {/* Main Split Content: Left Title + Actions | Right Jangala Authentic Hero Photo */}
      <div className="flex flex-1 items-center justify-between px-5 md:px-12 lg:px-16 overflow-hidden">
        <div className="w-full max-w-md z-10">
          <p className="text-xs font-semibold tracking-[0.26em] text-amber-400/95 uppercase">
            Open-World Comedy Adventure
          </p>
          <h1 className="font-display mt-1 text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white leading-none">
            JANGALA
          </h1>
          <h2 className="font-display mt-1 text-lg sm:text-xl font-bold tracking-[0.22em] text-amber-300 uppercase">
            THE VILLAGE LEGEND
          </h2>
          <p className="font-telugu mt-2.5 text-xl sm:text-2xl font-extrabold text-amber-400">
            మనోడు మామూలోడు కాదు!
          </p>

          {/* Primary Menu Buttons */}
          <div className="mt-7 flex flex-col gap-2.5 max-w-sm">
            <button
              onClick={onPlayNew}
              className="flex items-center justify-between rounded-xl bg-gradient-to-r from-red-700 via-red-600 to-amber-600 px-5 py-3.5 text-left font-bold text-white shadow-lg hover:brightness-110 active:scale-[0.99] transition-all"
            >
              <span className="flex items-center gap-3 text-base">
                <Play className="h-5 w-5 fill-current" />
                Play Game
              </span>
              <span className="font-telugu text-xs text-amber-100">ఆట ప్రారంభించు</span>
            </button>

            {hasSavedGame && (
              <button
                onClick={onContinue}
                className="flex items-center justify-between rounded-xl border border-amber-400/45 bg-[#241810]/92 px-5 py-3 text-left font-semibold text-amber-100 hover:bg-[#332116] transition-colors"
              >
                <span className="flex items-center gap-3 text-sm">
                  <RotateCcw className="h-4 w-4 text-amber-400" />
                  Continue Game
                </span>
                <span className="font-mono-num text-xs text-amber-300">
                  M{String(useGameStore.getState().currentMissionId).padStart(2, '0')}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setModal('missions')}
                className="flex items-center gap-2.5 rounded-xl border border-stone-700/80 bg-[#1b130d]/92 px-4 py-3 text-sm font-semibold text-stone-100 hover:border-amber-500/50 hover:bg-[#271b12] transition-colors whitespace-nowrap"
              >
                <Map className="h-4 w-4 text-amber-400 shrink-0" />
                Mission Select
              </button>
              <button
                onClick={onFreeRoam}
                className="flex items-center gap-2.5 rounded-xl border border-stone-700/80 bg-[#1b130d]/92 px-4 py-3 text-sm font-semibold text-stone-100 hover:border-amber-500/50 hover:bg-[#271b12] transition-colors whitespace-nowrap"
              >
                <Compass className="h-4 w-4 text-emerald-400 shrink-0" />
                Free Roam
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setModal('settings')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-700/70 bg-[#17100b]/90 px-3 py-2.5 text-xs font-semibold text-stone-200 hover:border-amber-500/45 hover:bg-[#241911] transition-colors whitespace-nowrap"
              >
                <SettingsIcon className="h-3.5 w-3.5 text-amber-400" />
                Settings
              </button>
              <button
                onClick={() => setModal('howto')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-700/70 bg-[#17100b]/90 px-3 py-2.5 text-xs font-semibold text-stone-200 hover:border-amber-500/45 hover:bg-[#241911] transition-colors whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5 text-sky-400" />
                How to Play
              </button>
              <button
                onClick={() => setModal('credits')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-700/70 bg-[#17100b]/90 px-3 py-2.5 text-xs font-semibold text-stone-200 hover:border-amber-500/45 hover:bg-[#241911] transition-colors whitespace-nowrap"
              >
                <Award className="h-3.5 w-3.5 text-amber-300" />
                Credits
              </button>
            </div>
          </div>
        </div>

        {/* Right Hero Visual: Original Uploaded Jangala Photographic Character Cutout */}
        <div className="hidden md:flex relative h-full max-h-[82vh] items-end justify-center pr-4 lg:pr-12 pointer-events-none">
          <div className="relative flex flex-col items-center">
            <img
              src={portraitUrl || REFERENCE_ASSETS.original}
              alt="Jangala — The Village Legend original character"
              referrerPolicy="no-referrer"
              className="max-h-[76vh] w-auto object-contain drop-shadow-[0_18px_35px_rgba(0,0,0,0.75)]"
            />
          </div>
        </div>
      </div>

      {/* Subtle Footer Controls Hint */}
      <div className="flex items-center justify-between px-5 pb-4 md:px-10 md:pb-5 text-xs text-stone-400">
        <span>WASD / Arrows: Move · Shift: Run · E: Talk · F: Ride Bike · G: Dance</span>
        <span className="hidden sm:inline font-telugu text-amber-300/80">
          ఆంధ్ర &amp; తెలంగాణ గ్రామీణ సాహసం
        </span>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/35 bg-[#1d140e] p-6 text-stone-100 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-amber-300">
              Install Jangala on iOS
            </h3>
            <p className="mt-2 text-sm text-stone-300 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari.<br />
              2. Scroll down and choose <strong>Add to Home Screen</strong>.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
