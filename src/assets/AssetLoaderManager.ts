import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AssetManifestEntry, INITIAL_ASSET_MANIFEST } from './AssetManifest';

const CUSTOM_GLB_DB = 'JangalaCustomGLBStore';
const CUSTOM_GLB_STORE = 'models';

/**
 * Offline-first GLB/GLTF Asset Import & Runtime Replacement Manager.
 * Allows importing locally downloaded Poly Haven / Sketchfab CC0 .glb models
 * at runtime, normalizes them to bottom-center foot pivot and real-world dimensions,
 * persists them in IndexedDB for offline play, and updates the live Asset Manifest.
 */
export class AssetLoaderManager {
  private gltfLoader = new GLTFLoader();
  private manifest: AssetManifestEntry[] = INITIAL_ASSET_MANIFEST.map((e) => ({ ...e }));
  private loadedCustomModels = new Map<string, THREE.Group>();
  private listeners = new Set<() => void>();

  public getManifest(): AssetManifestEntry[] {
    return this.manifest;
  }

  public getLoadedAssetCount(): number {
    return this.manifest.filter(
      (m) =>
        m.status === 'bundled-photo' ||
        m.status === 'procedural-pbr' ||
        m.status === 'custom-glb-loaded'
    ).length;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public getCustomModelClone(assetId: string): THREE.Group | null {
    const src = this.loadedCustomModels.get(assetId);
    return src ? src.clone(true) : null;
  }

  /** Reloads previously imported offline .glb/.gltf models cached in IndexedDB */
  public async hydrateSavedGLBs(): Promise<void> {
    const db = await this.openDB();
    if (!db) return;
    try {
      const entries = await new Promise<Array<{ id: string; fileName: string; buffer: ArrayBuffer }>>(
        (resolve) => {
          const results: Array<{ id: string; fileName: string; buffer: ArrayBuffer }> = [];
          const tx = db.transaction(CUSTOM_GLB_STORE, 'readonly');
          const req = tx.objectStore(CUSTOM_GLB_STORE).openCursor();
          req.onsuccess = () => {
            const cursor = req.result;
            if (cursor) {
              const val = cursor.value as { fileName?: string; buffer?: ArrayBuffer } | undefined;
              if (val?.buffer) {
                results.push({
                  id: String(cursor.key),
                  fileName: val.fileName || 'custom.glb',
                  buffer: val.buffer,
                });
              }
              cursor.continue();
            } else {
              resolve(results);
            }
          };
          req.onerror = () => resolve(results);
        }
      );

      for (const item of entries) {
        const entry = this.manifest.find((m) => m.id === item.id);
        if (!entry) continue;
        try {
          const normalized = await this.parseAndNormalizeGLB(item.buffer, entry);
          this.loadedCustomModels.set(item.id, normalized);
          entry.modelPath = `indexeddb://${item.fileName}`;
          entry.status = 'custom-glb-loaded';
          entry.notes = `Custom GLB loaded offline (${item.fileName}, ${(item.buffer.byteLength / 1024).toFixed(0)} KB).`;
        } catch {
          // Skip corrupted cached GLB silently
        }
      }
      if (entries.length > 0) this.emit();
    } finally {
      db.close();
    }
  }

  /** Parses a user-imported local .glb/.gltf File, normalizes scale/pivot, and caches offline in IndexedDB */
  public async importLocalGLB(assetId: string, file: File): Promise<THREE.Group> {
    const entry = this.manifest.find((m) => m.id === assetId);
    if (!entry) {
      throw new Error(`Unknown asset slot: ${assetId}`);
    }

    const buffer = await file.arrayBuffer();
    const normalized = await this.parseAndNormalizeGLB(buffer, entry);
    this.loadedCustomModels.set(assetId, normalized);
    entry.modelPath = `indexeddb://${file.name}`;
    entry.status = 'custom-glb-loaded';
    entry.notes = `Custom GLB loaded (${file.name}, ${(file.size / 1024).toFixed(0)} KB).`;
    await this.persistBuffer(assetId, file.name, buffer);
    this.emit();
    return normalized.clone(true);
  }

  public async clearCustomGLB(assetId: string): Promise<void> {
    this.loadedCustomModels.delete(assetId);
    const initial = INITIAL_ASSET_MANIFEST.find((m) => m.id === assetId);
    const entry = this.manifest.find((m) => m.id === assetId);
    if (entry && initial) {
      entry.modelPath = initial.modelPath;
      entry.status = initial.status;
      entry.notes = initial.notes;
    }
    await this.deleteBuffer(assetId);
    this.emit();
  }

  private parseAndNormalizeGLB(
    buffer: ArrayBuffer,
    entry: AssetManifestEntry
  ): Promise<THREE.Group> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.parse(
        buffer,
        '',
        (gltf) => {
          const wrapper = new THREE.Group();
          const model = gltf.scene;
          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });

          // Fit to real-world target dimensions & align bottom-center to y = 0
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxActual = Math.max(0.01, size.x, size.y, size.z);
          const maxTarget = Math.max(
            entry.dimensionsMeters.width,
            entry.dimensionsMeters.height,
            entry.dimensionsMeters.depth
          );
          const uniformScale = maxTarget / maxActual;
          model.scale.setScalar(uniformScale);
          model.position.set(
            -center.x * uniformScale,
            -box.min.y * uniformScale,
            -center.z * uniformScale
          );
          wrapper.add(model);
          resolve(wrapper);
        },
        (err) => reject(err instanceof Error ? err : new Error('Failed to parse GLB file'))
      );
    });
  }

  private openDB(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(CUSTOM_GLB_DB, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(CUSTOM_GLB_STORE)) {
            req.result.createObjectStore(CUSTOM_GLB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async persistBuffer(
    assetId: string,
    fileName: string,
    buffer: ArrayBuffer
  ): Promise<void> {
    const db = await this.openDB();
    if (!db) return;
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(CUSTOM_GLB_STORE, 'readwrite');
        tx.objectStore(CUSTOM_GLB_STORE).put({ fileName, buffer }, assetId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } finally {
      db.close();
    }
  }

  private async deleteBuffer(assetId: string): Promise<void> {
    const db = await this.openDB();
    if (!db) return;
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(CUSTOM_GLB_STORE, 'readwrite');
        tx.objectStore(CUSTOM_GLB_STORE).delete(assetId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } finally {
      db.close();
    }
  }
}

export const assetLoaderManager = new AssetLoaderManager();
