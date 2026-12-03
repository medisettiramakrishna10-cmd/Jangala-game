import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/**
 * Lightweight natural filmic color grading + subtle lens vignette shader pass.
 * Keeps shadows clean, preserves natural daylight skin tones, and avoids over-saturation.
 */
const NaturalFilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.22 },
    uWarmth: { value: 0.035 },
    uContrast: { value: 1.04 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform float uWarmth;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Subtle warm late-afternoon split-tone & crisp natural contrast
      col.r *= (1.0 + uWarmth);
      col.b *= (1.0 - uWarmth * 0.55);
      col = (col - 0.5) * uContrast + 0.5;

      // Soft cinematic lens edge vignette (gentle, unobstructed center)
      vec2 centered = vUv * 2.0 - 1.0;
      float dist = dot(centered, centered);
      float vig = clamp(1.0 - dist * uVignetteStrength * 0.5, 0.72, 1.0);
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), texel.a);
    }
  `,
};

/**
 * Optional mobile-friendly PostProcessingPipeline using Three.js EffectComposer.
 * Active on HIGH and ULTRA hardware presets; cleanly bypassed on LOW, MEDIUM, and software WebGL
 * so mobile GPUs never drop frames needlessly.
 */
export class PostProcessingPipeline {
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private enabled = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    // Restrained bloom that only catches bright sunlight highlights, temple diyas, & headlights
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
      0.16, // strength
      0.34, // radius
      0.94  // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(NaturalFilmicGradeShader);
    this.composer.addPass(this.gradePass);

    this.composer.addPass(new OutputPass());
    this.composer.setSize(Math.max(1, width), Math.max(1, height));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  public render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.enabled) {
      this.composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
