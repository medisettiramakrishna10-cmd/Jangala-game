import * as THREE from 'three';
import { assetLoaderManager } from '../assets/AssetLoaderManager';
import { audioManager } from '../audio/AudioManager';
import { teluguVoice } from '../audio/TeluguDialogue';
import { CameraController } from '../camera/CameraController';
import { CharacterController } from '../character/CharacterController';
import { ProcessedCharacterAssets, spriteProcessor } from '../character/SpriteProcessor';
import { InputController } from '../controls/DesktopControls';
import { MissionManager } from '../missions/MissionManager';
import { COMEDY_DIALOGUES } from '../npc/DialogueSystem';
import { NPCManager } from '../npc/NPCManager';
import { MinimapEntity, NearbyPrompt, useGameStore } from '../store/GameStore';
import { GraphicsPreset, SpriteCalibrationOverrides, TimeOfDayPreset, WeatherType } from '../store/SaveSystem';
import { MotorcycleController } from '../vehicles/MotorcycleController';
import { TrafficSystem } from '../vehicles/TrafficSystem';
import { VehicleManager } from '../vehicles/VehicleController';
import { VillageWorld } from '../world/VillageWorld';
import { PerformanceManager } from './PerformanceManager';
import { PhysicsManager } from './PhysicsManager';
import { PostProcessingPipeline } from './PostProcessingPipeline';

/**
 * Core GameEngine orchestrating WebGLRenderer, golden-hour outdoor HDRI IBL,
 * optional PostProcessingPipeline, ResizeObserver responsive canvas sizing,
 * 2.5D photographic character, PBR 3D Telugu village, multi-part vehicles,
 * NPCs, 10 missions, audio, and live telemetry sync.
 */
export class GameEngine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly cameraController: CameraController;
  public readonly input: InputController;
  public readonly perf: PerformanceManager;
  public readonly physics: PhysicsManager;

  public world!: VillageWorld;
  public character!: CharacterController;
  public vehicleManager!: VehicleManager;
  public motorcycleController!: MotorcycleController;
  public trafficSystem!: TrafficSystem;
  public npcManager!: NPCManager;
  public missionManager!: MissionManager;
  public characterAssets: ProcessedCharacterAssets | null = null;
  private postProcessing: PostProcessingPipeline | null = null;

  private container: HTMLElement;
  private resizeObserver: ResizeObserver | null = null;
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudSyncAccum = 0;
  private autoSaveAccum = 0;
  private fogPresetScale = 1.0;
  private disposed = false;
  private dialogueTimeout = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.perf = new PerformanceManager();
    this.physics = new PhysicsManager();

    this.scene = new THREE.Scene();
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.cameraController = new CameraController(w / Math.max(1, h));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.perf.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.perf.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(
      this.perf.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // WebGL context lost / restored resilience
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      useGameStore
        .getState()
        .setWebglError('Graphics context paused by device. Tap Reload to resume.');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      useGameStore.getState().setWebglError(null);
    });

    this.input = new InputController(this.renderer.domElement);
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public async initialize(): Promise<void> {
    const store = useGameStore.getState();

    // 1. Load & process Jangala's photographic reference images
    store.setLoading({
      label: 'Processing Character Identity',
      progress: 8,
      detail: 'Loading Jangala photographic reference images...',
    });

    this.characterAssets = await spriteProcessor.buildCharacterAssets(
      store.spriteCalibration,
      (pct, detail) => {
        useGameStore.getState().setLoading({
          label: pct < 40 ? 'Loading Character Reference' : 'Extracting Sprite Atlases',
          progress: Math.min(58, Math.round(pct * 0.58)),
          detail,
        });
      }
    );

    store.setExpressionAssets(
      this.characterAssets.expressions,
      this.characterAssets.originalCutoutDataUrl
    );

    // Hydrate any locally imported custom GLB models stored in IndexedDB
    await assetLoaderManager.hydrateSavedGLBs();

    // 2. Build PBR 3D South Indian Village World & Outdoor Sky HDRI Reflections
    store.setLoading({
      label: 'Synthesizing PBR Village World',
      progress: 68,
      detail: 'Generating PBR road, terracotta roof, botanical foliage & golden-hour HDRI...',
    });
    const maxAniso = this.perf.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.world = new VillageWorld(this.scene, this.physics, maxAniso);
    this.world.dayNight.buildOutdoorEnvironment(this.renderer, this.scene);

    // 3. Build 2.5D Photographic Character Controller
    store.setLoading({
      label: 'Rigging 2.5D Character',
      progress: 78,
      detail: 'Aligning foot baselines, contact shadows, and 4-way photographic rig...',
    });
    this.character = new CharacterController(this.characterAssets, maxAniso);
    this.character.characterScale = store.spriteCalibration.characterScale || 1.0;
    this.character.setPosition(
      store.playerPos.x,
      this.physics.getGroundHeight(store.playerPos.x, store.playerPos.z),
      store.playerPos.z
    );
    this.scene.add(this.character.group);

    // 4. Build Multi-Part PBR Vehicles, Ambient Traffic, NPCs & Mission Engine
    store.setLoading({
      label: 'Populating Village Life',
      progress: 88,
      detail: 'Spawning motorcycle, auto-rickshaw, car, tractor, RTC bus, villagers & missions...',
    });
    this.vehicleManager = new VehicleManager(this.world.pbr);
    this.motorcycleController = new MotorcycleController();
    this.trafficSystem = new TrafficSystem(this.world.pbr);
    this.npcManager = new NPCManager();
    this.missionManager = new MissionManager();

    this.scene.add(this.vehicleManager.group);
    this.scene.add(this.trafficSystem.group);
    this.scene.add(this.npcManager.group);

    // Optional mobile-friendly PostProcessingPipeline (only enabled on HIGH/ULTRA hardware GPU)
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!this.perf.isSoftwareGl) {
      this.postProcessing = new PostProcessingPipeline(
        this.renderer,
        this.scene,
        this.cameraController.camera,
        w,
        h
      );
    }

    // Apply initial graphics, weather, and day-night presets
    this.applyGraphicsPreset(store.graphicsPreset);
    this.applyTimeOfDay(store.timeOfDay);
    this.applyWeather(store.weather);

    // Pre-compile shaders on hardware GPUs
    if (!this.perf.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraController.camera);
    }

    store.setLoading({
      label: 'Ready to Play',
      progress: 100,
      detail: 'JANGALA is ready!',
    });
    store.setAssetsReady(true);
    store.setScreen('menu');

    // Start frame-paced render loop
    this.clock.start();
    this.tick();
  }

  public async recalibrateSprites(overrides: SpriteCalibrationOverrides): Promise<void> {
    const fresh = await spriteProcessor.buildCharacterAssets(overrides);
    const prev = this.characterAssets;
    this.characterAssets = fresh;
    this.character.setAssets(fresh);
    this.character.characterScale = overrides.characterScale || 1.0;
    useGameStore
      .getState()
      .setExpressionAssets(fresh.expressions, fresh.originalCutoutDataUrl);
    prev?.dispose();
  }

  public refreshCharacterRig(): void {
    if (this.character && this.characterAssets) {
      this.character.setAssets(this.characterAssets);
    }
  }

  public reloadCustomVehicleModels(): void {
    this.vehicleManager?.applyCustomGLBOverrides();
  }

  public startNewGame(mode: 'story' | 'freeroam', missionId?: number): void {
    audioManager.unlock();
    audioManager.setMenuMusic(false);
    const store = useGameStore.getState();
    store.setPlayMode(mode);
    store.setPaused(false);
    store.setModal(null);
    store.dismissMissionBanner();
    this.world.weather.setFireworksActive(false);
    this.npcManager.setAllCheering(false);
    audioManager.setFestivalPercussion(false);

    if (this.motorcycleController.activeVehicle) {
      this.motorcycleController.dismount(this.character, this.physics);
    }

    if (mode === 'story') {
      const mId = missionId ?? store.currentMissionId;
      if (mId === 1) {
        this.character.setPosition(0, 0, 76);
        this.character.yaw = Math.PI;
        this.cameraController.yaw = 0;
      }
      store.startMissionById(mId);
      this.missionManager.startMission(mId);
    } else {
      this.missionManager.stopMission();
      this.world.setMissionWaypoint(null);
      store.setScreen('playing');
    }

    store.setScreen('playing');
  }

  public continueGame(): void {
    const store = useGameStore.getState();
    this.startNewGame('story', store.currentMissionId);
  }

  public startMission(missionId: number): void {
    this.startNewGame('story', missionId);
  }

  public returnToMenu(): void {
    if (this.motorcycleController.activeVehicle) {
      this.motorcycleController.dismount(this.character, this.physics);
    }
    this.missionManager.stopMission();
    this.world.setMissionWaypoint(null);
    this.world.weather.setFireworksActive(false);
    this.npcManager.setAllCheering(false);
    audioManager.setFestivalPercussion(false);
    audioManager.updateMotorcycleEngine(false, 0);
    useGameStore.getState().setPaused(false);
    useGameStore.getState().setModal(null);
    useGameStore.getState().setScreen('menu');
  }

  public applyGraphicsPreset(preset: GraphicsPreset): void {
    if (!this.world) return;
    this.perf.resetAutoDowngrade();
    const profile = this.perf.applyPreset(
      preset,
      this.renderer,
      this.cameraController.camera,
      this.world.dayNight.sunLight
    );
    this.fogPresetScale = profile.fogDensityMultiplier;
    this.world.weather.setParticleBudgets(
      profile.rainParticleCount,
      profile.dustParticleCount
    );
    this.world.vegetation.setDensityScale(profile.vegetationScale);
    if (this.postProcessing) {
      this.postProcessing.setEnabled(profile.postProcessingEnabled);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.postProcessing.resize(w, h, profile.pixelRatio);
    }
  }

  public applyTimeOfDay(preset: TimeOfDayPreset): void {
    if (!this.world) return;
    this.world.dayNight.setPreset(preset);
    audioManager.setEnvironment(preset, useGameStore.getState().weather);
  }

  public applyWeather(weather: WeatherType): void {
    if (!this.world) return;
    this.world.weather.setWeather(weather);
    audioManager.setEnvironment(useGameStore.getState().timeOfDay, weather);
  }

  public captureScreenshot(): string {
    if (this.postProcessing?.isEnabled()) {
      this.postProcessing.render(this.renderer, this.scene, this.cameraController.camera);
    } else {
      this.renderer.render(this.scene, this.cameraController.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  private showTimedDialogue(
    speaker: string,
    telugu: string,
    english: string,
    expression: 'neutral' | 'smile' | 'laugh' | 'surprise' | 'angry' | 'think' | 'wink' | 'shout',
    durationMs = 4200
  ): void {
    const store = useGameStore.getState();
    store.showDialogue({ speaker, telugu, english, expression, durationMs });
    teluguVoice.speak(telugu, store.audio);
    if (this.dialogueTimeout) window.clearTimeout(this.dialogueTimeout);
    this.dialogueTimeout = window.setTimeout(() => {
      useGameStore.getState().showDialogue(null);
    }, durationMs);
  }

  private handleVehicleToggle(): void {
    const store = useGameStore.getState();
    if (this.motorcycleController.activeVehicle) {
      this.motorcycleController.dismount(this.character, this.physics);
      audioManager.updateMotorcycleEngine(false, 0);
      return;
    }

    const nearest = this.vehicleManager.findNearestRideable(this.character.position, 4.4);
    if (!nearest) return;

    const isUnlocked =
      nearest.isUnlockedByDefault ||
      store.unlockedVehicles.includes(nearest.id) ||
      store.playMode === 'freeroam' ||
      store.currentMissionId >= 3;

    if (!isUnlocked) {
      audioManager.playComedyStinger();
      store.triggerComedyFlash('Complete Mission 03 to unlock Jangala’s Royal Bike!');
      return;
    }

    this.motorcycleController.mount(nearest, this.character);
    audioManager.playHorn(nearest.type === 'auto' ? 'auto' : 'bike');
    store.triggerComedyFlash(`${nearest.teluguName} — రెడీ మావా!`);
  }

  private handleNPCInteract(): void {
    const npc = this.npcManager.findNearestNPC(this.character.position, 5.2);
    if (!npc) return;
    const line = this.npcManager.getTalkLineForNPC(npc);
    audioManager.playComedyStinger();
    this.cameraController.triggerComedyZoom(2.1);
    this.character.triggerComedyReaction();
    this.showTimedDialogue(line.speaker, line.telugu, line.english, line.expression, 4500);
  }

  private stepSimulation(dt: number): void {
    const store = useGameStore.getState();
    this.elapsed += dt;

    this.world.dayNight.setAutoCycle(store.dayCycleAuto);
    this.cameraController.mode = store.cameraMode;

    const isMenu = store.screen !== 'playing';
    const isBlocked =
      isMenu ||
      store.isPaused ||
      store.showSettings ||
      store.showMissionSelect ||
      store.showFullMap ||
      store.showAssetEditor ||
      store.activeMiniGame !== null;

    const inputState = this.input.poll();

    if (!isMenu) {
      if (inputState.pausePressed) {
        if (store.showFullMap || store.showSettings || store.showMissionSelect || store.showAssetEditor) {
          store.setModal(null);
        } else {
          store.setPaused(!store.isPaused);
        }
      }
      if (inputState.mapTogglePressed && !store.isPaused) {
        store.setModal(store.showFullMap ? null : 'map');
      }
      if (inputState.cameraCyclePressed && !isBlocked) {
        store.cycleCameraMode();
        this.cameraController.setMode(useGameStore.getState().cameraMode);
      }
    }

    if (!isBlocked) {
      if (Math.abs(inputState.lookDeltaX) > 0.01 || Math.abs(inputState.lookDeltaY) > 0.01) {
        this.cameraController.applyDrag(
          inputState.lookDeltaX,
          inputState.lookDeltaY,
          store.controls.cameraSensitivity,
          store.controls.invertCameraY
        );
      }
      if (Math.abs(inputState.zoomDelta) > 0.01) {
        this.cameraController.applyZoom(inputState.zoomDelta);
      }

      if (inputState.vehiclePressed) {
        this.handleVehicleToggle();
      }
      if (inputState.dancePressed && !this.character.isRidingVehicle) {
        this.character.triggerDance();
        if (this.character.isDancing) {
          audioManager.setFestivalPercussion(true);
          const dLine = COMEDY_DIALOGUES.dance_reaction[0];
          this.showTimedDialogue(dLine.speaker, dLine.telugu, dLine.english, 'laugh', 3400);
        } else {
          audioManager.setFestivalPercussion(false);
        }
      }
    }

    let speedKmh = 0;

    if (!isBlocked) {
      if (this.motorcycleController.activeVehicle) {
        const res = this.motorcycleController.update(
          dt,
          {
            throttle: inputState.moveZ,
            steer: inputState.moveX,
            brake: inputState.brake,
            horn: inputState.horn,
          },
          this.character,
          this.physics,
          {
            onHorn: (t) => audioManager.playHorn(t),
            onMudDust: (x, y, z) => this.world.weather.spawnDust(x, y, z, 2),
            onEngineUpdate: (active, ratio) => audioManager.updateMotorcycleEngine(active, ratio),
          }
        );
        speedKmh = res.speedKmh;
      } else {
        audioManager.updateMotorcycleEngine(false, 0);
      }

      this.character.update(
        dt,
        {
          moveX: inputState.moveX,
          moveZ: inputState.moveZ,
          run: inputState.run,
          jump: inputState.jump,
          dance: false,
          punch: inputState.punchPressed,
        },
        this.cameraController.yaw,
        this.cameraController.camera.position,
        this.physics,
        this.world.dayNight.getNightFactor(),
        () => {
          const isMud = this.physics.isMudSurface(
            this.character.position.x,
            this.character.position.z
          );
          audioManager.playFootstep(isMud);
          if (isMud) {
            this.world.weather.spawnDust(
              this.character.position.x,
              this.character.position.y,
              this.character.position.z,
              1
            );
          }
        },
        () => audioManager.playJump()
      );

      if (!this.character.isDancing && store.missionBanner?.isFinalLegend !== true) {
        audioManager.setFestivalPercussion(false);
      }

      if (store.playMode === 'story') {
        this.missionManager.update(
          dt,
          {
            playerPos: this.character.position,
            activeVehicleType: this.motorcycleController.activeVehicle?.type || null,
            triggerPickupAnim: () => this.character.triggerPickup(),
            triggerDanceAnim: () => {
              this.character.isDancing = true;
            },
            triggerComedyZoom: (sec) => this.cameraController.triggerComedyZoom(sec),
            setFireworks: (active) => this.world.weather.setFireworksActive(active),
            setAllNPCsCheering: (cheering) => this.npcManager.setAllCheering(cheering),
            unlockMotorcycle: () => {
              useGameStore.getState().unlockVehicle('jangala_motorcycle');
            },
          },
          inputState.interactPressed
        );
      }

      if (inputState.interactPressed) {
        this.handleNPCInteract();
      }

      this.world.setMissionWaypoint(this.missionManager.getCurrentTarget());
    }

    this.world.update(
      dt,
      this.elapsed,
      this.scene,
      this.renderer,
      this.character.position,
      this.fogPresetScale,
      () => audioManager.playFireworkPop()
    );
    const nightFactor = this.world.dayNight.getNightFactor();
    this.vehicleManager.updateHeadlights(nightFactor);
    this.trafficSystem.update(dt, this.character.position, nightFactor, (t) =>
      audioManager.playHorn(t)
    );
    this.npcManager.update(dt, this.elapsed, this.character.position, this.character.isDancing);

    this.cameraController.update(
      dt,
      this.character.position,
      this.character.yaw,
      this.character.isRidingVehicle,
      speedKmh,
      this.physics,
      isMenu,
      this.vehicleManager.vehicles.map((v) => v.position)
    );

    // Throttled HUD & real performance telemetry sync (~12 Hz)
    this.hudSyncAccum += dt;
    const perfSample = this.perf.sampleFrame(dt);
    if (perfSample?.shouldAutoDowngrade) {
      // Adaptive mobile thermal/frame-rate protection: gracefully disable post-processing & lower DPR
      if (this.postProcessing?.isEnabled()) {
        this.postProcessing.setEnabled(false);
      } else {
        const nextPr = Math.max(0.85, this.renderer.getPixelRatio() * 0.8);
        this.renderer.setPixelRatio(nextPr);
      }
    }

    if (this.hudSyncAccum >= 0.085) {
      this.hudSyncAccum = 0;

      let prompt: NearbyPrompt | null = null;
      if (!isBlocked) {
        if (this.motorcycleController.activeVehicle) {
          prompt = {
            key: 'F',
            label: `Exit ${this.motorcycleController.activeVehicle.displayName}`,
            sublabel: 'H: Horn · Space: Brake',
            actionType: 'vehicle',
          };
        } else {
          const nearVeh = this.vehicleManager.findNearestRideable(this.character.position, 4.2);
          const nearNpc = this.npcManager.findNearestNPC(this.character.position, 4.8);
          if (nearNpc) {
            prompt = {
              key: 'E',
              label: `Talk to ${nearNpc.name}`,
              sublabel: nearNpc.teluguRole,
              actionType: 'npc',
            };
          } else if (nearVeh) {
            prompt = {
              key: 'F',
              label: `Ride ${nearVeh.displayName}`,
              sublabel: nearVeh.teluguName,
              actionType: 'vehicle',
            };
          }
        }
      }

      const entities: MinimapEntity[] = [];
      for (const l of this.world.getLandmarks()) {
        entities.push({ x: l.x, z: l.z, type: l.type, label: l.name });
      }
      for (const v of this.vehicleManager.vehicles) {
        entities.push({ x: v.position.x, z: v.position.z, type: 'vehicle', label: v.displayName });
      }
      for (const n of this.npcManager.npcs) {
        entities.push({ x: n.position.x, z: n.position.z, type: 'npc', label: n.name });
      }
      const target = this.missionManager.getCurrentTarget();
      if (target) {
        entities.push({ x: target.x, z: target.z, type: 'target', label: 'Objective' });
      }

      store.updatePlayerHUD({
        health: this.character.health,
        stamina: Math.round(this.character.stamina),
        speedKmh,
        isRidingVehicle: this.character.isRidingVehicle,
        activeVehicleName: this.motorcycleController.activeVehicle?.displayName || null,
        playerPos: {
          x: Number(this.character.position.x.toFixed(1)),
          y: Number(this.character.position.y.toFixed(1)),
          z: Number(this.character.position.z.toFixed(1)),
        },
        playerYaw: this.character.yaw,
        animState: this.character.animator.fsm.currentState,
        facingDir: this.character.getFacingDirection(),
        nearbyPrompt: prompt,
        ...(perfSample !== null
          ? {
              fps: perfSample.fps,
              frameTimeMs: perfSample.frameTimeMs,
              drawCalls: this.renderer.info.render.calls,
              triangles: this.renderer.info.render.triangles,
              loadedAssets: assetLoaderManager.getLoadedAssetCount(),
            }
          : {}),
      });
      store.setMinimapEntities(entities);
    }

    // Periodic autosave every 15s during active gameplay
    if (!isMenu && !store.isPaused) {
      this.autoSaveAccum += dt;
      if (this.autoSaveAccum >= 15) {
        this.autoSaveAccum = 0;
        store.persistSave();
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.08);
    this.stepSimulation(dt);
    if (this.postProcessing?.isEnabled()) {
      this.postProcessing.render(this.renderer, this.scene, this.cameraController.camera);
    } else {
      this.renderer.render(this.scene, this.cameraController.camera);
    }

    if (this.perf.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cameraController.camera.aspect = w / h;
    this.cameraController.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postProcessing) {
      this.postProcessing.resize(w, h, this.renderer.getPixelRatio());
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.dialogueTimeout) window.clearTimeout(this.dialogueTimeout);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.input.dispose();
    this.postProcessing?.dispose();
    this.world?.dispose();
    this.character?.dispose();
    this.vehicleManager?.dispose();
    this.trafficSystem?.dispose();
    this.npcManager?.dispose();
    this.characterAssets?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
