import * as THREE from 'three';
import { TimeOfDayPreset } from '../store/SaveSystem';

interface LightingConfig {
  skyZenith: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  nightFactor: number; // 0 = day, 1 = night
  exposure: number;
  envIntensity: number;
}

const PRESETS: Record<TimeOfDayPreset, LightingConfig> = {
  sunrise: {
    skyZenith: 0x3b6e9e,
    skyHorizon: 0xf1b27a,
    fogColor: 0xe6b58b,
    fogDensity: 0.0044,
    sunColor: 0xffc37d,
    sunIntensity: 2.0,
    sunPos: [95, 28, -40],
    hemiSky: 0xd9c2a8,
    hemiGround: 0x5c4738,
    hemiIntensity: 0.72,
    nightFactor: 0.18,
    exposure: 1.04,
    envIntensity: 0.78,
  },
  morning: {
    skyZenith: 0x3c84c7,
    skyHorizon: 0xc2ddf0,
    fogColor: 0xc5ddeb,
    fogDensity: 0.0033,
    sunColor: 0xfff3d8,
    sunIntensity: 2.35,
    sunPos: [65, 76, 35],
    hemiSky: 0xb9dcfa,
    hemiGround: 0x7a6246,
    hemiIntensity: 0.82,
    nightFactor: 0,
    exposure: 1.06,
    envIntensity: 0.92,
  },
  afternoon: {
    skyZenith: 0x2d78c2,
    skyHorizon: 0xb9d8ed,
    fogColor: 0xb9d5e8,
    fogDensity: 0.003,
    sunColor: 0xfff6e5,
    sunIntensity: 2.5,
    sunPos: [18, 105, 24],
    hemiSky: 0xa4d1f7,
    hemiGround: 0x846949,
    hemiIntensity: 0.88,
    nightFactor: 0,
    exposure: 1.08,
    envIntensity: 0.98,
  },
  golden: {
    // Natural, cinematic South Indian late-afternoon golden sunlight (balanced, not oversaturated)
    skyZenith: 0x35699e,
    skyHorizon: 0xe8ba86,
    fogColor: 0xdeb88d,
    fogDensity: 0.0039,
    sunColor: 0xffd188,
    sunIntensity: 2.45,
    sunPos: [-84, 36, 44],
    hemiSky: 0xaecae8,
    hemiGround: 0x6e533c,
    hemiIntensity: 0.76,
    nightFactor: 0.08,
    exposure: 1.06,
    envIntensity: 0.86,
  },
  sunset: {
    skyZenith: 0x2a3b64,
    skyHorizon: 0xd67e58,
    fogColor: 0xbd7a62,
    fogDensity: 0.0046,
    sunColor: 0xff8d52,
    sunIntensity: 1.65,
    sunPos: [-105, 16, 48],
    hemiSky: 0xd49680,
    hemiGround: 0x453129,
    hemiIntensity: 0.58,
    nightFactor: 0.52,
    exposure: 0.98,
    envIntensity: 0.58,
  },
  night: {
    skyZenith: 0x091122,
    skyHorizon: 0x16243f,
    fogColor: 0x111c33,
    fogDensity: 0.0058,
    sunColor: 0x9ab8ff,
    sunIntensity: 0.58,
    sunPos: [-45, 72, -55],
    hemiSky: 0x2c426e,
    hemiGround: 0x1a1510,
    hemiIntensity: 0.38,
    nightFactor: 1.0,
    exposure: 0.92,
    envIntensity: 0.28,
  },
};

const ORDER: TimeOfDayPreset[] = ['sunrise', 'morning', 'afternoon', 'golden', 'sunset', 'night'];

/**
 * Generates an outdoor golden-hour equirectangular sky environment texture and compiles it
 * via PMREMGenerator for physically realistic IBL reflections on vehicles, water, glass & brass.
 */
function createOutdoorSkyEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Vertical sky-to-horizon-to-terracotta-ground atmospheric gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#27598f'); // Azure zenith
  grad.addColorStop(0.32, '#6fa3cc'); // Mid sky
  grad.addColorStop(0.47, '#ebc28e'); // Warm Mie golden horizon
  grad.addColorStop(0.51, '#d8aa7a'); // Horizon line haze
  grad.addColorStop(0.58, '#876345'); // Warm red-earth ground bounce
  grad.addColorStop(1.0, '#4a3525'); // Deep shaded soil bounce
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft solar highlight on western horizon for specular metal & clearcoat reflections
  const sunX = w * 0.22;
  const sunY = h * 0.37;
  const sunHalo = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 92);
  sunHalo.addColorStop(0.0, 'rgba(255, 250, 224, 1.0)');
  sunHalo.addColorStop(0.18, 'rgba(255, 225, 160, 0.82)');
  sunHalo.addColorStop(0.55, 'rgba(255, 190, 118, 0.28)');
  sunHalo.addColorStop(1.0, 'rgba(255, 190, 118, 0.0)');
  ctx.fillStyle = sunHalo;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit cumulus wisps for natural reflections on car windshields & water
  ctx.fillStyle = 'rgba(255, 240, 215, 0.22)';
  for (let i = 0; i < 14; i++) {
    const cx = ((i * 89 + 40) % w);
    const cy = h * (0.28 + (i % 4) * 0.04);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38 + (i % 3) * 16, 7 + (i % 2) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equiTex = new THREE.CanvasTexture(c);
  equiTex.colorSpace = THREE.SRGBColorSpace;
  equiTex.mapping = THREE.EquirectangularReflectionMapping;
  equiTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equiTex);
  equiTex.dispose();
  pmrem.dispose();

  return envRT.texture;
}

export class DayNightSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly fog: THREE.FogExp2;

  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private sunDisc: THREE.Mesh;
  private stars: THREE.Points;
  private envTexture: THREE.Texture | null = null;

  private currentPreset: TimeOfDayPreset = 'golden';
  private nightFactor = 0.08;
  private autoCycle = false;
  private cycleClock = 0;

  private shadowFrustumHalf = 62;
  private targetZenith = new THREE.Color();
  private targetHorizon = new THREE.Color();
  private targetFog = new THREE.Color();
  private targetSun = new THREE.Color();
  private targetHemiSky = new THREE.Color();
  private targetHemiGround = new THREE.Color();
  private sunDirVec = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    const init = PRESETS.golden;
    this.fog = new THREE.FogExp2(init.fogColor, init.fogDensity);
    scene.fog = this.fog;
    scene.background = new THREE.Color(init.skyHorizon);

    // Key Sun Directional Light with texel-snapped shadow frustum following the player
    this.sunLight = new THREE.DirectionalLight(init.sunColor, init.sunIntensity);
    this.sunLight.position.set(...init.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = this.shadowFrustumHalf;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.032;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Natural sky-to-terracotta-earth hemisphere bounce light
    this.hemiLight = new THREE.HemisphereLight(init.hemiSky, init.hemiGround, init.hemiIntensity);
    scene.add(this.hemiLight);

    // Subtle cool sky rim fill to separate architecture & vehicles cleanly from shadows
    this.rimLight = new THREE.DirectionalLight(0x8bbcf0, 0.26);
    this.rimLight.position.set(55, 32, -65);
    scene.add(this.rimLight);

    // Smooth atmospheric Rayleigh/Mie gradient sky dome shader
    const skyGeo = new THREE.SphereGeometry(290, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(init.skyZenith) },
        uHorizonColor: { value: new THREE.Color(init.skyHorizon) },
        uSunColor: { value: new THREE.Color(init.sunColor) },
        uSunDir: { value: new THREE.Vector3(...init.sunPos).normalize() },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vLocalDir;
        void main() {
          vec3 d = normalize(vLocalDir);
          float h = clamp(d.y, 0.0, 1.0);
          float skyMix = pow(h, 0.58);
          vec3 col = mix(uHorizonColor, uZenithColor, skyMix);
          // Warm Mie forward-scattering halo around the sun
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.42 + pow(sunDot, 96.0) * 0.55;
          col += uSunColor * halo * smoothstep(-0.08, 0.25, d.y + 0.15);
          // Soft haze band hugging the horizon
          float haze = exp(-abs(d.y) * 9.5) * 0.22;
          col = mix(col, uHorizonColor, haze);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.skyMesh);

    // Warm glowing solar/lunar disc
    const discGeo = new THREE.CircleGeometry(10.5, 28);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cc,
      fog: false,
      depthWrite: false,
    });
    this.sunDisc = new THREE.Mesh(discGeo, discMat);
    scene.add(this.sunDisc);

    // Crisp night starfield
    const starCount = 460;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.39996) % (Math.PI * 2));
      const phi = Math.acos(0.18 + ((i * 73) % 1000) / 1220);
      const r = 250;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2ecff,
      size: 1.5,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    scene.add(this.stars);
  }

  /** Builds and attaches the outdoor golden-hour equirectangular PMREM reflection map */
  public buildOutdoorEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (this.envTexture) this.envTexture.dispose();
    this.envTexture = createOutdoorSkyEnvironment(renderer);
    scene.environment = this.envTexture;
    scene.environmentIntensity = PRESETS[this.currentPreset].envIntensity;
  }

  public setPreset(preset: TimeOfDayPreset): void {
    this.currentPreset = preset;
  }

  public setAutoCycle(enabled: boolean): void {
    this.autoCycle = enabled;
  }

  public getNightFactor(): number {
    return this.nightFactor;
  }

  public update(
    dt: number,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    playerPos: THREE.Vector3,
    fogScale = 1.0,
    onAutoPresetChange?: (preset: TimeOfDayPreset) => void
  ): void {
    if (this.autoCycle) {
      this.cycleClock += dt;
      if (this.cycleClock >= 24) {
        this.cycleClock = 0;
        const idx = ORDER.indexOf(this.currentPreset);
        this.currentPreset = ORDER[(idx + 1) % ORDER.length];
        onAutoPresetChange?.(this.currentPreset);
      }
    }

    const cfg = PRESETS[this.currentPreset];
    const alpha = 1 - Math.exp(-2.6 * dt);

    this.targetZenith.setHex(cfg.skyZenith);
    this.targetHorizon.setHex(cfg.skyHorizon);
    this.targetFog.setHex(cfg.fogColor);
    this.targetSun.setHex(cfg.sunColor);
    this.targetHemiSky.setHex(cfg.hemiSky);
    this.targetHemiGround.setHex(cfg.hemiGround);

    (scene.background as THREE.Color).lerp(this.targetHorizon, alpha);
    (this.skyMat.uniforms.uZenithColor.value as THREE.Color).lerp(this.targetZenith, alpha);
    (this.skyMat.uniforms.uHorizonColor.value as THREE.Color).lerp(this.targetHorizon, alpha);
    (this.skyMat.uniforms.uSunColor.value as THREE.Color).lerp(this.targetSun, alpha);
    this.sunDirVec.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]).normalize();
    (this.skyMat.uniforms.uSunDir.value as THREE.Vector3).lerp(this.sunDirVec, alpha).normalize();

    this.fog.color.lerp(this.targetFog, alpha);
    this.fog.density = THREE.MathUtils.lerp(
      this.fog.density,
      cfg.fogDensity * fogScale,
      alpha
    );

    this.sunLight.color.lerp(this.targetSun, alpha);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, cfg.sunIntensity, alpha);
    this.hemiLight.color.lerp(this.targetHemiSky, alpha);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, alpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      cfg.hemiIntensity,
      alpha
    );
    this.nightFactor = THREE.MathUtils.lerp(this.nightFactor, cfg.nightFactor, alpha);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      cfg.exposure,
      alpha
    );
    scene.environmentIntensity = THREE.MathUtils.lerp(
      scene.environmentIntensity ?? 0.85,
      cfg.envIntensity,
      alpha
    );

    // Texel-snapped directional shadow camera stabilization (prevents shadow swimming/flicker!)
    const mapSize = Math.max(512, this.sunLight.shadow.mapSize.width);
    const texelWorldSize = (this.shadowFrustumHalf * 2) / mapSize;
    const snapX = Math.round(playerPos.x / texelWorldSize) * texelWorldSize;
    const snapZ = Math.round(playerPos.z / texelWorldSize) * texelWorldSize;

    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.position.set(
      snapX + cfg.sunPos[0] * 0.78,
      cfg.sunPos[1],
      snapZ + cfg.sunPos[2] * 0.78
    );

    // Sky dome and sun/moon disc centered on player
    this.skyMesh.position.set(playerPos.x, 0, playerPos.z);
    this.sunDisc.position.set(
      playerPos.x + cfg.sunPos[0] * 1.95,
      cfg.sunPos[1] * 2.05,
      playerPos.z + cfg.sunPos[2] * 1.95
    );
    this.sunDisc.lookAt(playerPos.x, 12, playerPos.z);
    (this.sunDisc.material as THREE.MeshBasicMaterial).color.setHex(
      this.nightFactor > 0.7 ? 0xdbeafe : 0xfff3cc
    );

    this.stars.position.set(playerPos.x, 0, playerPos.z);
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(
      0,
      (this.nightFactor - 0.35) * 1.4
    );
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.sunDisc.geometry.dispose();
    (this.sunDisc.material as THREE.Material).dispose();
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.envTexture?.dispose();
  }
}
