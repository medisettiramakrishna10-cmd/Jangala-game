import * as THREE from 'three';
import { WeatherType } from '../store/SaveSystem';

/**
 * Optimized GPU particle weather & village dust / fireworks celebration system.
 * Scales particle draw count dynamically according to the active graphics preset.
 */
export class WeatherSystem {
  public readonly group = new THREE.Group();
  private weather: WeatherType = 'clear';

  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private maxRain = 1800;
  private activeRain = 700;

  private dustPoints: THREE.Points;
  private dustPositions: Float32Array;
  private dustVelocities: Float32Array;
  private dustLives: Float32Array;
  private maxDust = 220;
  private dustCursor = 0;

  // Celebration fireworks particles for Mission 10 finale
  private fireworkPoints: THREE.Points;
  private fwPositions: Float32Array;
  private fwVelocities: Float32Array;
  private fwColors: Float32Array;
  private fwLives: Float32Array;
  private maxFw = 240;
  private fwCursor = 0;
  private fireworksActive = false;
  private fwBurstTimer = 0;

  constructor() {
    // 1. Rain particle field
    this.rainPositions = new Float32Array(this.maxRain * 3);
    for (let i = 0; i < this.maxRain; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 76;
      this.rainPositions[i * 3 + 1] = Math.random() * 28;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbe4ff,
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);

    // 2. Mud road & vehicle dust puffs (object pooled)
    this.dustPositions = new Float32Array(this.maxDust * 3);
    this.dustVelocities = new Float32Array(this.maxDust * 3);
    this.dustLives = new Float32Array(this.maxDust);
    for (let i = 0; i < this.maxDust; i++) {
      this.dustPositions[i * 3 + 1] = -999;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xd4a472,
      size: 0.65,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.group.add(this.dustPoints);

    // 3. Festival celebration fireworks (object pooled)
    this.fwPositions = new Float32Array(this.maxFw * 3);
    this.fwVelocities = new Float32Array(this.maxFw * 3);
    this.fwColors = new Float32Array(this.maxFw * 3);
    this.fwLives = new Float32Array(this.maxFw);
    for (let i = 0; i < this.maxFw; i++) {
      this.fwPositions[i * 3 + 1] = -999;
    }
    const fwGeo = new THREE.BufferGeometry();
    fwGeo.setAttribute('position', new THREE.BufferAttribute(this.fwPositions, 3));
    fwGeo.setAttribute('color', new THREE.BufferAttribute(this.fwColors, 3));
    const fwMat = new THREE.PointsMaterial({
      size: 0.55,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireworkPoints = new THREE.Points(fwGeo, fwMat);
    this.fireworkPoints.frustumCulled = false;
    this.group.add(this.fireworkPoints);
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    this.rainPoints.visible = weather === 'light_rain' || weather === 'heavy_rain';
  }

  public setParticleBudgets(rainCount: number, dustCount: number): void {
    this.activeRain = Math.min(this.maxRain, rainCount);
    this.rainPoints.geometry.setDrawRange(0, this.activeRain);
    this.dustPoints.geometry.setDrawRange(0, Math.min(this.maxDust, dustCount));
  }

  public getFogMultiplier(): number {
    switch (this.weather) {
      case 'mist':
        return 2.2;
      case 'heavy_rain':
        return 1.7;
      case 'light_rain':
        return 1.35;
      case 'cloudy':
        return 1.2;
      default:
        return 1.0;
    }
  }

  public spawnDust(x: number, y: number, z: number, count = 2): void {
    for (let k = 0; k < count; k++) {
      const i = this.dustCursor;
      this.dustCursor = (this.dustCursor + 1) % this.maxDust;
      this.dustPositions[i * 3] = x + (Math.random() - 0.5) * 0.6;
      this.dustPositions[i * 3 + 1] = y + 0.15;
      this.dustPositions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.6;
      this.dustVelocities[i * 3] = (Math.random() - 0.5) * 1.1;
      this.dustVelocities[i * 3 + 1] = 0.7 + Math.random() * 0.9;
      this.dustVelocities[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
      this.dustLives[i] = 0.9 + Math.random() * 0.5;
    }
  }

  public setFireworksActive(active: boolean): void {
    this.fireworksActive = active;
  }

  public triggerFireworkBurst(cx: number, cy: number, cz: number): void {
    const palette = [
      [1.0, 0.85, 0.2],
      [1.0, 0.3, 0.25],
      [0.25, 0.95, 0.55],
      [1.0, 0.45, 0.85],
      [0.35, 0.78, 1.0],
    ];
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let k = 0; k < 34; k++) {
      const i = this.fwCursor;
      this.fwCursor = (this.fwCursor + 1) % this.maxFw;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 5 + Math.random() * 7;
      this.fwPositions[i * 3] = cx;
      this.fwPositions[i * 3 + 1] = cy;
      this.fwPositions[i * 3 + 2] = cz;
      this.fwVelocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      this.fwVelocities[i * 3 + 1] = Math.cos(phi) * speed + 2.0;
      this.fwVelocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
      this.fwColors[i * 3] = col[0];
      this.fwColors[i * 3 + 1] = col[1];
      this.fwColors[i * 3 + 2] = col[2];
      this.fwLives[i] = 1.4 + Math.random() * 0.6;
    }
    this.fireworkPoints.geometry.attributes.color.needsUpdate = true;
  }

  public update(dt: number, playerPos: THREE.Vector3, onFireworkPop?: () => void): void {
    // 1. Update rain
    if (this.rainPoints.visible) {
      const fallSpeed = this.weather === 'heavy_rain' ? 28 : 19;
      const drawCount =
        this.weather === 'heavy_rain' ? this.activeRain : Math.floor(this.activeRain * 0.5);
      this.rainPoints.geometry.setDrawRange(0, drawCount);
      for (let i = 0; i < drawCount; i++) {
        this.rainPositions[i * 3 + 1] -= fallSpeed * dt;
        this.rainPositions[i * 3] += 1.8 * dt;
        if (this.rainPositions[i * 3 + 1] < 0) {
          this.rainPositions[i * 3] = playerPos.x + (Math.random() - 0.5) * 68;
          this.rainPositions[i * 3 + 1] = 20 + Math.random() * 10;
          this.rainPositions[i * 3 + 2] = playerPos.z + (Math.random() - 0.5) * 68;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Update pooled dust puffs
    let dustDirty = false;
    for (let i = 0; i < this.maxDust; i++) {
      if (this.dustLives[i] > 0) {
        this.dustLives[i] -= dt;
        this.dustPositions[i * 3] += this.dustVelocities[i * 3] * dt;
        this.dustPositions[i * 3 + 1] += this.dustVelocities[i * 3 + 1] * dt;
        this.dustPositions[i * 3 + 2] += this.dustVelocities[i * 3 + 2] * dt;
        if (this.dustLives[i] <= 0) {
          this.dustPositions[i * 3 + 1] = -999;
        }
        dustDirty = true;
      }
    }
    if (dustDirty) {
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 3. Update celebration fireworks
    if (this.fireworksActive) {
      this.fwBurstTimer -= dt;
      if (this.fwBurstTimer <= 0) {
        this.fwBurstTimer = 0.75 + Math.random() * 0.55;
        this.triggerFireworkBurst(
          playerPos.x + (Math.random() - 0.5) * 26,
          14 + Math.random() * 9,
          playerPos.z + (Math.random() - 0.5) * 26
        );
        onFireworkPop?.();
      }
    }
    let fwDirty = false;
    for (let i = 0; i < this.maxFw; i++) {
      if (this.fwLives[i] > 0) {
        this.fwLives[i] -= dt;
        this.fwVelocities[i * 3 + 1] -= 5.8 * dt;
        this.fwPositions[i * 3] += this.fwVelocities[i * 3] * dt;
        this.fwPositions[i * 3 + 1] += this.fwVelocities[i * 3 + 1] * dt;
        this.fwPositions[i * 3 + 2] += this.fwVelocities[i * 3 + 2] * dt;
        if (this.fwLives[i] <= 0) {
          this.fwPositions[i * 3 + 1] = -999;
        }
        fwDirty = true;
      }
    }
    if (fwDirty) {
      this.fireworkPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  public dispose(): void {
    [this.rainPoints, this.dustPoints, this.fireworkPoints].forEach((p) => {
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    });
  }
}
