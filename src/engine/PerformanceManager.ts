import * as THREE from 'three';
import { GraphicsPreset } from '../store/SaveSystem';

export interface QualityProfile {
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  drawDistance: number;
  fogDensityMultiplier: number;
  rainParticleCount: number;
  dustParticleCount: number;
  vegetationScale: number;
  postProcessingEnabled: boolean;
}

export interface PerformanceSample {
  fps: number;
  frameTimeMs: number;
  shouldAutoDowngrade: boolean;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function getQualityProfile(
  preset: GraphicsPreset,
  isSoftwareGl: boolean
): QualityProfile {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (isSoftwareGl) {
    return {
      pixelRatio: 1,
      shadowsEnabled: false,
      shadowMapSize: 512,
      drawDistance: 215,
      fogDensityMultiplier: 1.0,
      rainParticleCount: 450,
      dustParticleCount: 80,
      vegetationScale: 1.0,
      postProcessingEnabled: false,
    };
  }

  switch (preset) {
    case 'LOW':
      return {
        pixelRatio: Math.min(dpr, 1.0),
        shadowsEnabled: false,
        shadowMapSize: 512,
        drawDistance: 160,
        fogDensityMultiplier: 1.25,
        rainParticleCount: 320,
        dustParticleCount: 60,
        vegetationScale: 0.62,
        postProcessingEnabled: false,
      };
    case 'MEDIUM':
      return {
        pixelRatio: Math.min(dpr, 1.35),
        shadowsEnabled: true,
        shadowMapSize: 1024,
        drawDistance: 215,
        fogDensityMultiplier: 1.0,
        rainParticleCount: 700,
        dustParticleCount: 110,
        vegetationScale: 0.85,
        postProcessingEnabled: false,
      };
    case 'HIGH':
      return {
        pixelRatio: Math.min(dpr, 1.75),
        shadowsEnabled: true,
        shadowMapSize: 2048,
        drawDistance: 265,
        fogDensityMultiplier: 0.9,
        rainParticleCount: 1200,
        dustParticleCount: 160,
        vegetationScale: 1.0,
        postProcessingEnabled: true,
      };
    case 'ULTRA':
      return {
        pixelRatio: Math.min(dpr, 2.0),
        shadowsEnabled: true,
        shadowMapSize: 2048,
        drawDistance: 320,
        fogDensityMultiplier: 0.82,
        rainParticleCount: 1800,
        dustParticleCount: 220,
        vegetationScale: 1.0,
        postProcessingEnabled: true,
      };
  }
}

export class PerformanceManager {
  public readonly isSoftwareGl: boolean;
  private frames = 0;
  private accum = 0;
  private lowFpsSeconds = 0;
  private autoDowngraded = false;

  public currentFps = 60;
  public currentFrameTimeMs = 16.7;

  constructor() {
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  public sampleFrame(dt: number): PerformanceSample | null {
    this.frames++;
    this.accum += dt;
    if (this.accum >= 0.75) {
      this.currentFps = Math.max(1, Math.round(this.frames / this.accum));
      this.currentFrameTimeMs = Number(((this.accum / this.frames) * 1000).toFixed(1));

      let shouldAutoDowngrade = false;
      if (!this.isSoftwareGl && !this.autoDowngraded) {
        if (this.currentFps < 22) {
          this.lowFpsSeconds += this.accum;
          if (this.lowFpsSeconds >= 4.5) {
            this.autoDowngraded = true;
            shouldAutoDowngrade = true;
          }
        } else {
          this.lowFpsSeconds = Math.max(0, this.lowFpsSeconds - this.accum);
        }
      }

      this.frames = 0;
      this.accum = 0;
      return {
        fps: this.currentFps,
        frameTimeMs: this.currentFrameTimeMs,
        shouldAutoDowngrade,
      };
    }
    return null;
  }

  public resetAutoDowngrade(): void {
    this.lowFpsSeconds = 0;
    this.autoDowngraded = false;
  }

  public applyPreset(
    preset: GraphicsPreset,
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    sunLight: THREE.DirectionalLight
  ): QualityProfile {
    const profile = getQualityProfile(preset, this.isSoftwareGl);
    renderer.setPixelRatio(profile.pixelRatio);
    renderer.shadowMap.enabled = profile.shadowsEnabled;
    sunLight.castShadow = profile.shadowsEnabled;
    if (sunLight.shadow.mapSize.width !== profile.shadowMapSize) {
      sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }
    camera.far = profile.drawDistance;
    camera.updateProjectionMatrix();
    return profile;
  }
}
