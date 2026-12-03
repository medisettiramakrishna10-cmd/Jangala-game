import { create } from 'zustand';
import {
  AudioSettings,
  CameraMode,
  clearGameData,
  ControlSettings,
  createDefaultSave,
  GraphicsPreset,
  loadGameDataSync,
  SaveData,
  saveGameData,
  SpriteCalibrationOverrides,
  TimeOfDayPreset,
  WeatherType,
} from './SaveSystem';

export type ScreenState = 'loading' | 'menu' | 'playing';
export type PlayMode = 'story' | 'freeroam';
export type ExpressionId =
  | 'neutral'
  | 'smile'
  | 'laugh'
  | 'surprise'
  | 'angry'
  | 'think'
  | 'wink'
  | 'shout';

export type ActiveMiniGame = null | 'cricket' | 'dance';

export interface ActiveDialogue {
  speaker: string;
  telugu: string;
  english: string;
  expression: ExpressionId;
  durationMs: number;
}

export interface MissionProgressHUD {
  id: number;
  title: string;
  teluguTitle: string;
  objectiveText: string;
  stepText: string;
  timerSeconds: number | null;
  targetPos: { x: number; z: number } | null;
  checkpointIndex?: number;
  checkpointTotal?: number;
}

export interface MissionCompletionBanner {
  missionId: number;
  title: string;
  teluguTitle: string;
  rewardCoins: number;
  unlockedItem?: string;
  comedyLine: string;
  isFinalLegend?: boolean;
}

export interface LoadingStage {
  label: string;
  progress: number; // 0..100
  detail: string;
  error?: string;
}

export interface NearbyPrompt {
  key: string;
  label: string;
  sublabel?: string;
  actionType: 'npc' | 'vehicle' | 'pickup' | 'landmark';
}

export interface MinimapEntity {
  x: number;
  z: number;
  type: 'npc' | 'vehicle' | 'target' | 'landmark' | 'shop';
  label?: string;
}

interface GameStoreState {
  screen: ScreenState;
  playMode: PlayMode;
  isPaused: boolean;
  showSettings: boolean;
  showMissionSelect: boolean;
  showHowToPlay: boolean;
  showCredits: boolean;
  showFullMap: boolean;
  showAssetEditor: boolean;
  hasSavedGame: boolean;

  // Loading
  loading: LoadingStage;
  assetsReady: boolean;
  webglError: string | null;

  // Player & HUD telemetry
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  coins: number;
  speedKmh: number;
  isRidingVehicle: boolean;
  activeVehicleName: string | null;
  unlockedVehicles: string[];
  playerPos: { x: number; y: number; z: number };
  playerYaw: number;
  animState: string;
  facingDir: string;
  nearbyPrompt: NearbyPrompt | null;
  minimapEntities: MinimapEntity[];

  // Missions
  currentMissionId: number;
  completedMissions: number[];
  activeMission: MissionProgressHUD | null;
  missionBanner: MissionCompletionBanner | null;
  activeMiniGame: ActiveMiniGame;
  miniGameCallback: ((won: boolean, score: number) => void) | null;

  // Dialogue & Comedy
  activeDialogue: ActiveDialogue | null;
  comedyFlashText: string | null;
  expressionMap: Partial<Record<ExpressionId, string>>;
  portraitUrl: string;

  // World & Camera
  cameraMode: CameraMode;
  timeOfDay: TimeOfDayPreset;
  dayCycleAuto: boolean;
  weather: WeatherType;
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  loadedAssets: number;

  // Settings
  graphicsPreset: GraphicsPreset;
  audio: AudioSettings;
  controls: ControlSettings;
  spriteCalibration: SpriteCalibrationOverrides;

  // Photo mode
  lastScreenshotUrl: string | null;

  // Actions
  setScreen: (screen: ScreenState) => void;
  setPlayMode: (mode: PlayMode) => void;
  setPaused: (paused: boolean) => void;
  setModal: (
    modal: 'settings' | 'missions' | 'howto' | 'credits' | 'map' | 'editor' | null
  ) => void;
  setLoading: (loading: Partial<LoadingStage>) => void;
  setAssetsReady: (ready: boolean) => void;
  setWebglError: (err: string | null) => void;
  updatePlayerHUD: (patch: {
    health?: number;
    stamina?: number;
    speedKmh?: number;
    isRidingVehicle?: boolean;
    activeVehicleName?: string | null;
    playerPos?: { x: number; y: number; z: number };
    playerYaw?: number;
    animState?: string;
    facingDir?: string;
    nearbyPrompt?: NearbyPrompt | null;
    fps?: number;
    frameTimeMs?: number;
    drawCalls?: number;
    triangles?: number;
    loadedAssets?: number;
  }) => void;
  setMinimapEntities: (entities: MinimapEntity[]) => void;
  setActiveMission: (mission: MissionProgressHUD | null) => void;
  completeMission: (
    missionId: number,
    rewardCoins: number,
    banner: MissionCompletionBanner,
    unlockVehicle?: string
  ) => void;
  dismissMissionBanner: () => void;
  startMissionById: (missionId: number) => void;
  addCoins: (amount: number) => void;
  unlockVehicle: (vehicleId: string) => void;
  showDialogue: (dialogue: ActiveDialogue | null) => void;
  triggerComedyFlash: (text: string) => void;
  setExpressionAssets: (
    expressions: Partial<Record<ExpressionId, string>>,
    portraitUrl: string
  ) => void;
  setCameraMode: (mode: CameraMode) => void;
  cycleCameraMode: () => void;
  setTimeOfDay: (time: TimeOfDayPreset) => void;
  setDayCycleAuto: (auto: boolean) => void;
  setWeather: (weather: WeatherType) => void;
  setGraphicsPreset: (preset: GraphicsPreset) => void;
  updateAudio: (patch: Partial<AudioSettings>) => void;
  updateControls: (patch: Partial<ControlSettings>) => void;
  updateSpriteCalibration: (patch: Partial<SpriteCalibrationOverrides>) => void;
  openMiniGame: (type: ActiveMiniGame, onFinish: (won: boolean, score: number) => void) => void;
  finishMiniGame: (won: boolean, score: number) => void;
  setLastScreenshotUrl: (url: string | null) => void;
  persistSave: () => void;
  resetProgress: () => Promise<void>;
  hydrateSave: (data: SaveData) => void;
}

const initialSave = loadGameDataSync();
const defaults = createDefaultSave();
const bootData = initialSave || defaults;

export const DEFAULT_CALIBRATION: SpriteCalibrationOverrides = {
  bgTolerance: 36,
  desatThreshold: 26,
  edgeDefringe: 1,
  footOffsetY: 0,
  characterScale: 1.0,
  stripYOffsets: {},
  stripHeightScales: {},
};

const CAMERA_CYCLE: CameraMode[] = ['third_person', 'isometric', 'comedy_front', 'cinematic', 'photo'];

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'loading',
  playMode: 'story',
  isPaused: false,
  showSettings: false,
  showMissionSelect: false,
  showHowToPlay: false,
  showCredits: false,
  showFullMap: false,
  showAssetEditor: false,
  hasSavedGame: Boolean(initialSave && (initialSave.completedMissions.length > 0 || initialSave.coins !== 250)),

  loading: {
    label: 'Initializing Engine',
    progress: 5,
    detail: 'Preparing Jangala character pipeline...',
  },
  assetsReady: false,
  webglError: null,

  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  coins: bootData.coins,
  speedKmh: 0,
  isRidingVehicle: false,
  activeVehicleName: null,
  unlockedVehicles: bootData.unlockedVehicles,
  playerPos: bootData.playerPosition,
  playerYaw: 0,
  animState: 'idle',
  facingDir: 'front',
  nearbyPrompt: null,
  minimapEntities: [],

  currentMissionId: bootData.currentMissionId,
  completedMissions: bootData.completedMissions,
  activeMission: null,
  missionBanner: null,
  activeMiniGame: null,
  miniGameCallback: null,

  activeDialogue: null,
  comedyFlashText: null,
  expressionMap: {},
  portraitUrl: '/assets/aistudio/image_4e7525a5.png',

  cameraMode: 'third_person',
  timeOfDay: bootData.timeOfDay,
  dayCycleAuto: false,
  weather: bootData.weather,
  fps: 60,
  frameTimeMs: 16.7,
  drawCalls: 0,
  triangles: 0,
  loadedAssets: 0,

  graphicsPreset: bootData.graphicsPreset,
  audio: bootData.audio,
  controls: bootData.controls,
  spriteCalibration: { ...DEFAULT_CALIBRATION, ...(bootData.spriteCalibration || {}) },
  lastScreenshotUrl: null,

  setScreen: (screen) => set({ screen }),
  setPlayMode: (playMode) => set({ playMode }),
  setPaused: (isPaused) => set({ isPaused }),
  setModal: (modal) =>
    set({
      showSettings: modal === 'settings',
      showMissionSelect: modal === 'missions',
      showHowToPlay: modal === 'howto',
      showCredits: modal === 'credits',
      showFullMap: modal === 'map',
      showAssetEditor: modal === 'editor',
    }),
  setLoading: (patch) => set((s) => ({ loading: { ...s.loading, ...patch } })),
  setAssetsReady: (assetsReady) => set({ assetsReady }),
  setWebglError: (webglError) => set({ webglError }),

  updatePlayerHUD: (patch) => set((s) => ({ ...s, ...patch })),
  setMinimapEntities: (minimapEntities) => set({ minimapEntities }),
  setActiveMission: (activeMission) => set({ activeMission }),

  completeMission: (missionId, rewardCoins, banner, unlockVehicle) => {
    const s = get();
    const completed = s.completedMissions.includes(missionId)
      ? s.completedMissions
      : [...s.completedMissions, missionId];
    const unlocked =
      unlockVehicle && !s.unlockedVehicles.includes(unlockVehicle)
        ? [...s.unlockedVehicles, unlockVehicle]
        : s.unlockedVehicles;
    const nextMission = Math.min(10, Math.max(s.currentMissionId, missionId + 1));
    set({
      completedMissions: completed,
      coins: s.coins + rewardCoins,
      unlockedVehicles: unlocked,
      currentMissionId: nextMission,
      missionBanner: banner,
      hasSavedGame: true,
    });
    get().persistSave();
  },

  dismissMissionBanner: () => set({ missionBanner: null }),

  startMissionById: (missionId) => {
    set({
      currentMissionId: missionId,
      playMode: 'story',
      showMissionSelect: false,
      missionBanner: null,
      isPaused: false,
    });
    get().persistSave();
  },

  addCoins: (amount) => {
    set((s) => ({ coins: s.coins + amount, hasSavedGame: true }));
    get().persistSave();
  },

  unlockVehicle: (vehicleId) => {
    const s = get();
    if (!s.unlockedVehicles.includes(vehicleId)) {
      set({ unlockedVehicles: [...s.unlockedVehicles, vehicleId] });
      get().persistSave();
    }
  },

  showDialogue: (activeDialogue) => set({ activeDialogue }),

  triggerComedyFlash: (text) => {
    set({ comedyFlashText: text });
    window.setTimeout(() => {
      if (get().comedyFlashText === text) {
        set({ comedyFlashText: null });
      }
    }, 2600);
  },

  setExpressionAssets: (expressionMap, portraitUrl) => set({ expressionMap, portraitUrl }),

  setCameraMode: (cameraMode) => set({ cameraMode }),
  cycleCameraMode: () => {
    const cur = get().cameraMode;
    const idx = CAMERA_CYCLE.indexOf(cur);
    const next = CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length];
    set({ cameraMode: next });
  },

  setTimeOfDay: (timeOfDay) => {
    set({ timeOfDay });
    get().persistSave();
  },
  setDayCycleAuto: (dayCycleAuto) => set({ dayCycleAuto }),
  setWeather: (weather) => {
    set({ weather });
    get().persistSave();
  },

  setGraphicsPreset: (graphicsPreset) => {
    set({ graphicsPreset });
    get().persistSave();
  },

  updateAudio: (patch) => {
    set((s) => ({ audio: { ...s.audio, ...patch } }));
    get().persistSave();
  },

  updateControls: (patch) => {
    set((s) => ({ controls: { ...s.controls, ...patch } }));
    get().persistSave();
  },

  updateSpriteCalibration: (patch) => {
    set((s) => ({ spriteCalibration: { ...s.spriteCalibration, ...patch } }));
    get().persistSave();
  },

  openMiniGame: (activeMiniGame, miniGameCallback) =>
    set({ activeMiniGame, miniGameCallback }),

  finishMiniGame: (won, score) => {
    const cb = get().miniGameCallback;
    set({ activeMiniGame: null, miniGameCallback: null });
    if (cb) cb(won, score);
  },

  setLastScreenshotUrl: (lastScreenshotUrl) => set({ lastScreenshotUrl }),

  persistSave: () => {
    const s = get();
    void saveGameData({
      version: 1,
      timestamp: Date.now(),
      currentMissionId: s.currentMissionId,
      completedMissions: s.completedMissions,
      coins: s.coins,
      unlockedVehicles: s.unlockedVehicles,
      playerPosition: s.playerPos,
      graphicsPreset: s.graphicsPreset,
      audio: s.audio,
      controls: s.controls,
      timeOfDay: s.timeOfDay,
      weather: s.weather,
      spriteCalibration: s.spriteCalibration,
    });
  },

  resetProgress: async () => {
    await clearGameData();
    const fresh = createDefaultSave();
    set({
      currentMissionId: fresh.currentMissionId,
      completedMissions: [],
      coins: fresh.coins,
      unlockedVehicles: fresh.unlockedVehicles,
      playerPos: fresh.playerPosition,
      hasSavedGame: false,
      activeMission: null,
      missionBanner: null,
    });
  },

  hydrateSave: (data) => {
    set({
      currentMissionId: data.currentMissionId,
      completedMissions: data.completedMissions,
      coins: data.coins,
      unlockedVehicles: data.unlockedVehicles,
      playerPos: data.playerPosition,
      graphicsPreset: data.graphicsPreset,
      audio: data.audio,
      controls: data.controls,
      timeOfDay: data.timeOfDay,
      weather: data.weather,
      hasSavedGame: data.completedMissions.length > 0 || data.coins !== 250,
    });
  },
}));
