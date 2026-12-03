export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type TimeOfDayPreset = 'sunrise' | 'morning' | 'afternoon' | 'golden' | 'sunset' | 'night';
export type WeatherType = 'clear' | 'cloudy' | 'light_rain' | 'heavy_rain' | 'mist';
export type CameraMode = 'third_person' | 'isometric' | 'cinematic' | 'comedy_front' | 'vehicle' | 'photo';

export interface AudioSettings {
  master: number;
  music: number;
  dialogue: number;
  sfx: number;
  ambient: number;
  speechEnabled: boolean;
}

export interface ControlSettings {
  mobileButtonScale: number;
  mobileButtonOpacity: number;
  mobileControlOffsetY: number;
  showPerfMonitor: boolean;
  invertCameraY: boolean;
  cameraSensitivity: number;
  showTouchControls: 'auto' | 'always' | 'off';
}

export interface SpriteCalibrationOverrides {
  bgTolerance: number;
  desatThreshold: number;
  edgeDefringe: number;
  footOffsetY: number;
  characterScale: number;
  stripYOffsets: Record<string, number>;
  stripHeightScales: Record<string, number>;
}

export interface SaveData {
  version: number;
  timestamp: number;
  currentMissionId: number;
  completedMissions: number[];
  coins: number;
  unlockedVehicles: string[];
  playerPosition: { x: number; y: number; z: number };
  graphicsPreset: GraphicsPreset;
  audio: AudioSettings;
  controls: ControlSettings;
  timeOfDay: TimeOfDayPreset;
  weather: WeatherType;
  spriteCalibration?: Partial<SpriteCalibrationOverrides>;
}

const STORAGE_KEY = 'jangala_village_legend_save_v1';
const DB_NAME = 'JangalaVillageLegendDB';
const STORE_NAME = 'saves';

export function detectDefaultGraphicsPreset(): GraphicsPreset {
  if (typeof window === 'undefined') return 'MEDIUM';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;
  if (isMobile) {
    if (cores <= 4 || mem <= 3) return 'LOW';
    return 'MEDIUM';
  }
  if (cores >= 8 && mem >= 8) return 'HIGH';
  return 'MEDIUM';
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    timestamp: Date.now(),
    currentMissionId: 1,
    completedMissions: [],
    coins: 250,
    unlockedVehicles: ['bicycle'],
    playerPosition: { x: 0, y: 0, z: 72 },
    graphicsPreset: detectDefaultGraphicsPreset(),
    audio: {
      master: 0.8,
      music: 0.55,
      dialogue: 0.9,
      sfx: 0.85,
      ambient: 0.5,
      speechEnabled: true,
    },
    controls: {
      mobileButtonScale: 1.0,
      mobileButtonOpacity: 0.9,
      mobileControlOffsetY: 0,
      showPerfMonitor: false,
      invertCameraY: false,
      cameraSensitivity: 1.0,
      showTouchControls: 'auto',
    },
    timeOfDay: 'golden',
    weather: 'clear',
  };
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveGameData(data: SaveData): Promise<void> {
  const payload: SaveData = { ...data, timestamp: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota issues
  }
  const db = await openDB();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, 'primary');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore IndexedDB errors
    } finally {
      db.close();
    }
  }
}

export function loadGameDataSync(): SaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = createDefaultSave();
    return {
      ...defaults,
      ...parsed,
      audio: { ...defaults.audio, ...(parsed.audio || {}) },
      controls: { ...defaults.controls, ...(parsed.controls || {}) },
      playerPosition: parsed.playerPosition || defaults.playerPosition,
    };
  } catch {
    return null;
  }
}

export async function loadGameDataAsync(): Promise<SaveData | null> {
  const syncData = loadGameDataSync();
  const db = await openDB();
  if (!db) return syncData;
  try {
    const idbData = await new Promise<SaveData | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('primary');
      req.onsuccess = () => resolve((req.result as SaveData) || null);
      req.onerror = () => resolve(null);
    });
    if (idbData && (!syncData || idbData.timestamp >= syncData.timestamp)) {
      const defaults = createDefaultSave();
      return {
        ...defaults,
        ...idbData,
        audio: { ...defaults.audio, ...(idbData.audio || {}) },
        controls: { ...defaults.controls, ...(idbData.controls || {}) },
      };
    }
    return syncData;
  } catch {
    return syncData;
  } finally {
    db.close();
  }
}

export async function clearGameData(): Promise<void> {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  const db = await openDB();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete('primary');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    } finally {
      db.close();
    }
  }
}
