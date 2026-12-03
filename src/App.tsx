import { useEffect, useRef, useState } from 'react';
import { audioManager } from './audio/AudioManager';
import { MobileControls } from './controls/MobileControls';
import { GameEngine } from './engine/GameEngine';
import { useGameStore } from './store/GameStore';
import { loadGameDataAsync } from './store/SaveSystem';
import { AssetEditorModal } from './ui/AssetEditor';
import { GameHUD } from './ui/GameHUD';
import { LoadingScreen } from './ui/LoadingScreen';
import { MainMenu } from './ui/MainMenu';
import { MiniGameOverlay } from './ui/MiniGames';
import { FullVillageMapModal } from './ui/MiniMap';
import { MissionAndInfoModals } from './ui/MissionScreen';
import { SettingsModal } from './ui/Settings';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [engineReadyTick, setEngineReadyTick] = useState(0);

  const screen = useGameStore((s) => s.screen);
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const audioSettings = useGameStore((s) => s.audio);

  const bootEngine = () => {
    const container = mountRef.current;
    if (!container) return;

    if (engineRef.current) {
      engineRef.current.dispose();
      engineRef.current = null;
    }

    useGameStore.getState().setWebglError(null);
    useGameStore.getState().setScreen('loading');

    try {
      const engine = new GameEngine(container);
      engineRef.current = engine;
      setEngineReadyTick((t) => t + 1);
      void engine
        .initialize()
        .then(() => {
          setEngineReadyTick((t) => t + 1);
        })
        .catch((err) => {
          const msg =
            err instanceof Error ? err.message : 'Unable to initialize character assets or WebGL.';
          useGameStore.getState().setLoading({ error: msg });
        });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'WebGL is unavailable on this browser. Please enable hardware acceleration.';
      useGameStore.getState().setWebglError(msg);
    }
  };

  // Hydrate IndexedDB save & initialize WebGL engine once
  useEffect(() => {
    let active = true;
    void loadGameDataAsync().then((saved) => {
      if (active && saved) {
        useGameStore.getState().hydrateSave(saved);
      }
      if (active) {
        bootEngine();
      }
    });

    // Hidden developer Asset Editor keyboard shortcut (Ctrl + Shift + E)
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyE') {
        e.preventDefault();
        const cur = useGameStore.getState().showAssetEditor;
        useGameStore.getState().setModal(cur ? null : 'editor');
      }
    };
    window.addEventListener('keydown', onShortcut);

    return () => {
      active = false;
      window.removeEventListener('keydown', onShortcut);
      engineRef.current?.dispose();
      engineRef.current = null;
      audioManager.dispose();
    };
  }, []);

  // Reactive settings synchronization into the running Three.js engine & Web Audio
  useEffect(() => {
    engineRef.current?.applyGraphicsPreset(graphicsPreset);
  }, [graphicsPreset, engineReadyTick]);

  useEffect(() => {
    engineRef.current?.applyTimeOfDay(timeOfDay);
  }, [timeOfDay, engineReadyTick]);

  useEffect(() => {
    engineRef.current?.applyWeather(weather);
  }, [weather, engineReadyTick]);

  useEffect(() => {
    audioManager.applySettings(audioSettings);
  }, [audioSettings]);

  const handleCapturePhoto = () => {
    if (!engineRef.current) return;
    const dataUrl = engineRef.current.captureScreenshot();
    useGameStore.getState().setLastScreenshotUrl(dataUrl);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#120d09]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Real-progress loading screen */}
      {screen === 'loading' && <LoadingScreen onRetry={bootEngine} />}

      {/* Cinematic Main Menu layered over live animated 3D Telugu village */}
      {screen === 'menu' && (
        <MainMenu
          onPlayNew={() => engineRef.current?.startNewGame('story', 1)}
          onContinue={() => engineRef.current?.continueGame()}
          onFreeRoam={() => engineRef.current?.startNewGame('freeroam')}
        />
      )}

      {/* Active Gameplay HUD & Multi-Touch Android Mobile Controls */}
      {screen === 'playing' && (
        <>
          <GameHUD
            onCapturePhoto={handleCapturePhoto}
            onStartNextMission={(nextId) => engineRef.current?.startMission(nextId)}
            onReturnToMenu={() => engineRef.current?.returnToMenu()}
          />
          <MobileControls input={engineRef.current?.input || null} />
        </>
      )}

      {/* Global Interactive Modals & Playable Mini-Games */}
      <FullVillageMapModal />
      <SettingsModal />
      <MissionAndInfoModals
        onSelectMission={(missionId) => engineRef.current?.startMission(missionId)}
      />
      <MiniGameOverlay />
      <AssetEditorModal
        assets={engineRef.current?.characterAssets || null}
        onApplyCalibration={async (overrides) => {
          if (engineRef.current) {
            await engineRef.current.recalibrateSprites(overrides);
            setEngineReadyTick((t) => t + 1);
          }
        }}
        onMaskUpdated={() => {
          engineRef.current?.refreshCharacterRig();
          setEngineReadyTick((t) => t + 1);
        }}
      />
    </div>
  );
}
