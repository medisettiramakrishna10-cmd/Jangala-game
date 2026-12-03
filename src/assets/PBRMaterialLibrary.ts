import * as THREE from 'three';

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
}

/** Deterministic fast PRNG so village textures are reproducible and stable across sessions */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Generates a tangent-space normal map from a grayscale height canvas using Sobel filtering */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const dst = oCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  oCtx.putImageData(dst, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Physically Based Material & Texture Synthesis Library for South Indian Village Environments.
 * Generates paired Albedo (sRGB), Sobel Normal (linear), Roughness (linear), and AO (linear)
 * maps with mipmaps and anisotropic filtering, plus high-detail alpha-cutout botanical foliage.
 */
export class PBRMaterialLibrary {
  private textures: THREE.Texture[] = [];
  private materials: THREE.Material[] = [];
  private maxAniso: number;
  private texSize: number;

  public readonly asphaltMat: THREE.MeshStandardMaterial;
  public readonly asphaltCrossMat: THREE.MeshStandardMaterial;
  public readonly mudRoadMat: THREE.MeshStandardMaterial;
  public readonly earthTerrainMat: THREE.MeshStandardMaterial;
  public readonly paddyFloorMat: THREE.MeshStandardMaterial;
  public readonly roofTileMat: THREE.MeshStandardMaterial;
  public readonly graniteStoneMat: THREE.MeshStandardMaterial;
  public readonly kilnBrickMat: THREE.MeshStandardMaterial;
  public readonly carvedWoodMat: THREE.MeshStandardMaterial;
  public readonly weatheredTinMat: THREE.MeshStandardMaterial;
  public readonly metalGrilleMat: THREE.MeshStandardMaterial;
  public readonly brassMat: THREE.MeshStandardMaterial;
  public readonly palmBarkMat: THREE.MeshStandardMaterial;
  public readonly neemBarkMat: THREE.MeshStandardMaterial;
  public readonly waterNormalTex: THREE.CanvasTexture;
  public readonly tireRubberMat: THREE.MeshStandardMaterial;
  public readonly chromeMat: THREE.MeshStandardMaterial;

  // Botanical alpha-cutout leaf textures
  public readonly palmFrondTex: THREE.CanvasTexture;
  public readonly bananaLeafTex: THREE.CanvasTexture;
  public readonly neemClusterTex: THREE.CanvasTexture;
  public readonly paddyTuftTex: THREE.CanvasTexture;
  public readonly grassBushTex: THREE.CanvasTexture;

  constructor(maxAniso = 4, highRes = false) {
    this.maxAniso = Math.max(1, maxAniso);
    this.texSize = highRes ? 512 : 512;

    const asphalt = this.buildAsphaltMaps(1, 20);
    this.asphaltMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: asphalt.map,
        normalMap: asphalt.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: asphalt.roughnessMap,
        roughness: 0.92,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const asphaltCross = this.buildAsphaltMaps(2, 2, false);
    this.asphaltCrossMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: asphaltCross.map,
        normalMap: asphaltCross.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: asphaltCross.roughnessMap,
        roughness: 0.92,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );

    const mud = this.buildMudMaps(1, 10);
    this.mudRoadMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: mud.map,
        normalMap: mud.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: mud.roughnessMap,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );

    const earth = this.buildRedEarthTerrainMaps(28, 28);
    this.earthTerrainMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: earth.map,
        normalMap: earth.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: earth.roughnessMap,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    const paddy = this.buildPaddyMaps(5, 5);
    this.paddyFloorMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: paddy.map,
        normalMap: paddy.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: paddy.roughnessMap,
        roughness: 0.58,
        metalness: 0.08,
      })
    );

    const roof = this.buildMangaloreTileMaps(4, 3);
    this.roofTileMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: roof.map,
        normalMap: roof.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: roof.roughnessMap,
        roughness: 0.86,
        metalness: 0.04,
      })
    );

    const granite = this.buildGraniteStoneMaps(3, 2);
    this.graniteStoneMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: granite.map,
        normalMap: granite.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: granite.roughnessMap,
        roughness: 0.9,
        metalness: 0.03,
      })
    );

    const brick = this.buildKilnBrickMaps(3, 2);
    this.kilnBrickMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: brick.map,
        normalMap: brick.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: brick.roughnessMap,
        roughness: 0.9,
        metalness: 0.02,
      })
    );

    const wood = this.buildTeakWoodMaps(1, 1);
    this.carvedWoodMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: wood.map,
        normalMap: wood.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: wood.roughnessMap,
        roughness: 0.78,
        metalness: 0.04,
      })
    );

    const tin = this.buildCorrugatedTinMaps(4, 2);
    this.weatheredTinMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: tin.map,
        normalMap: tin.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: tin.roughnessMap,
        roughness: 0.56,
        metalness: 0.62,
      })
    );

    this.metalGrilleMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x374151,
        roughness: 0.42,
        metalness: 0.74,
      })
    );

    this.brassMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99b26,
        roughness: 0.24,
        metalness: 0.88,
      })
    );

    const palmBark = this.buildBarkMaps(true);
    this.palmBarkMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: palmBark.map,
        normalMap: palmBark.normalMap,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughnessMap: palmBark.roughnessMap,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    const neemBark = this.buildBarkMaps(false);
    this.neemBarkMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: neemBark.map,
        normalMap: neemBark.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: neemBark.roughnessMap,
        roughness: 0.95,
        metalness: 0.0,
      })
    );

    this.waterNormalTex = this.buildWaterNormalTexture();
    const tire = this.buildTireMaps();
    this.tireRubberMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        map: tire.map,
        normalMap: tire.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: tire.roughnessMap,
        roughness: 0.88,
        metalness: 0.04,
      })
    );

    this.chromeMat = this.registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        roughness: 0.14,
        metalness: 0.94,
      })
    );

    this.palmFrondTex = this.buildPalmFrondAlphaTex();
    this.bananaLeafTex = this.buildBananaLeafAlphaTex();
    this.neemClusterTex = this.buildNeemClusterAlphaTex();
    this.paddyTuftTex = this.buildPaddyTuftAlphaTex();
    this.grassBushTex = this.buildGrassBushAlphaTex();
  }

  private registerTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private registerMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  /** Creates a weathered South Indian limewash/plaster stucco PBR material tinted to any village wall hue */
  public createWeatheredStuccoMaterial(baseHex: string, seed: number): THREE.MeshStandardMaterial {
    const s = 512;
    const rng = createRng(seed);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;

    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;

    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = baseHex;
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#dadada';
    rCtx.fillRect(0, 0, s, s);

    // Subtle plaster trowel patches and tonal aging
    for (let i = 0; i < 420; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const rad = 8 + rng() * 34;
      const dark = rng() > 0.5;
      cCtx.fillStyle = dark ? 'rgba(65, 50, 36, 0.045)' : 'rgba(255, 250, 238, 0.05)';
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();

      const hv = dark ? 114 : 142;
      hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.16)`;
      hCtx.beginPath();
      hCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Monsoon vertical damp streaks near top eaves & splash weathering near ground base
    const bottomGrad = cCtx.createLinearGradient(0, s * 0.76, 0, s);
    bottomGrad.addColorStop(0, 'rgba(92, 62, 40, 0)');
    bottomGrad.addColorStop(1, 'rgba(72, 48, 32, 0.34)');
    cCtx.fillStyle = bottomGrad;
    cCtx.fillRect(0, s * 0.76, s, s * 0.24);

    for (let i = 0; i < 24; i++) {
      const sx = rng() * s;
      const len = 40 + rng() * 140;
      const g = cCtx.createLinearGradient(sx, 0, sx, len);
      g.addColorStop(0, 'rgba(55, 52, 46, 0.22)');
      g.addColorStop(1, 'rgba(55, 52, 46, 0)');
      cCtx.fillStyle = g;
      cCtx.fillRect(sx, 0, 3 + rng() * 6, len);
    }

    // Fine plaster sand grain
    for (let i = 0; i < 2600; i++) {
      const gx = rng() * s;
      const gy = rng() * s;
      const v = rng() > 0.5 ? 255 : 0;
      cCtx.fillStyle = `rgba(${v},${v},${v},0.035)`;
      cCtx.fillRect(gx, gy, 2, 2);
      const hv = 100 + Math.floor(rng() * 55);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(gx, gy, 2, 2);
      const rv = 195 + Math.floor(rng() * 55);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(gx, gy, 3, 3);
    }

    const map = this.registerTex(finalizeTexture(colC, true, 1, 1, this.maxAniso));
    const normalMap = this.registerTex(heightCanvasToNormalTexture(hC, 1.35, 1, 1, this.maxAniso));
    const roughnessMap = this.registerTex(finalizeTexture(rC, false, 1, 1, this.maxAniso));

    return this.registerMat(
      new THREE.MeshStandardMaterial({
        map,
        normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap,
        roughness: 0.9,
        metalness: 0.02,
      })
    );
  }

  private buildAsphaltMaps(repX: number, repY: number, withLine = true): PBRMapSet {
    const s = this.texSize;
    const rng = createRng(withLine ? 101 : 109);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;

    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;

    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#36373b';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, s, s);

    // Subtle darker worn tire tracks
    cCtx.fillStyle = 'rgba(20, 21, 24, 0.22)';
    cCtx.fillRect(s * 0.22, 0, s * 0.14, s);
    cCtx.fillRect(s * 0.64, 0, s * 0.14, s);
    rCtx.fillStyle = 'rgba(150, 150, 150, 0.45)';
    rCtx.fillRect(s * 0.22, 0, s * 0.14, s);
    rCtx.fillRect(s * 0.64, 0, s * 0.14, s);

    // Coarse crushed-stone aggregate & micro-pebbles
    for (let i = 0; i < 6500; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const sz = 1 + rng() * 2.6;
      const v = 42 + Math.floor(rng() * 52);
      cCtx.fillStyle = `rgba(${v},${v},${v + 2},0.55)`;
      cCtx.fillRect(x, y, sz, sz);
      const hv = 90 + Math.floor(rng() * 85);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, y, sz, sz);
    }

    // Realistic hairline asphalt cracks
    cCtx.strokeStyle = 'rgba(18, 18, 20, 0.65)';
    hCtx.strokeStyle = '#303030';
    for (let c = 0; c < 6; c++) {
      let cx = rng() * s;
      let cy = rng() * s;
      cCtx.lineWidth = 1.2;
      hCtx.lineWidth = 1.5;
      cCtx.beginPath();
      hCtx.beginPath();
      cCtx.moveTo(cx, cy);
      hCtx.moveTo(cx, cy);
      for (let seg = 0; seg < 10; seg++) {
        cx += (rng() - 0.5) * 28;
        cy += (rng() - 0.3) * 24;
        cCtx.lineTo(cx, cy);
        hCtx.lineTo(cx, cy);
      }
      cCtx.stroke();
      hCtx.stroke();
    }

    // Dusty South Indian red-earth road shoulder encroachment
    if (withLine) {
      const leftG = cCtx.createLinearGradient(0, 0, s * 0.12, 0);
      leftG.addColorStop(0, 'rgba(154, 108, 68, 0.85)');
      leftG.addColorStop(0.55, 'rgba(142, 102, 66, 0.32)');
      leftG.addColorStop(1, 'rgba(142, 102, 66, 0)');
      cCtx.fillStyle = leftG;
      cCtx.fillRect(0, 0, s * 0.12, s);

      const rightG = cCtx.createLinearGradient(s * 0.88, 0, s, 0);
      rightG.addColorStop(0, 'rgba(142, 102, 66, 0)');
      rightG.addColorStop(0.45, 'rgba(142, 102, 66, 0.32)');
      rightG.addColorStop(1, 'rgba(154, 108, 68, 0.85)');
      cCtx.fillStyle = rightG;
      cCtx.fillRect(s * 0.88, 0, s * 0.12, s);

      // Sun-faded painted highway center dashes & white edge guide strips
      cCtx.fillStyle = 'rgba(228, 178, 52, 0.82)';
      cCtx.fillRect(s * 0.488, s * 0.08, s * 0.024, s * 0.34);
      cCtx.fillRect(s * 0.488, s * 0.58, s * 0.024, s * 0.34);

      cCtx.fillStyle = 'rgba(224, 222, 214, 0.42)';
      cCtx.fillRect(s * 0.095, 0, s * 0.012, s);
      cCtx.fillRect(s * 0.893, 0, s * 0.012, s);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.5, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildMudMaps(repX: number, repY: number): PBRMapSet {
    const s = this.texSize;
    const rng = createRng(202);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#9c633b';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#888888';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#ededed';
    rCtx.fillRect(0, 0, s, s);

    // Tractor & bullock-cart wheel ruts
    [s * 0.25, s * 0.72].forEach((rx) => {
      const g = cCtx.createLinearGradient(rx - 22, 0, rx + 22, 0);
      g.addColorStop(0, 'rgba(82, 46, 24, 0)');
      g.addColorStop(0.5, 'rgba(72, 40, 20, 0.35)');
      g.addColorStop(1, 'rgba(82, 46, 24, 0)');
      cCtx.fillStyle = g;
      cCtx.fillRect(rx - 22, 0, 44, s);

      const hg = hCtx.createLinearGradient(rx - 20, 0, rx + 20, 0);
      hg.addColorStop(0, 'rgba(136,136,136,0)');
      hg.addColorStop(0.5, 'rgba(60,60,60,0.8)');
      hg.addColorStop(1, 'rgba(136,136,136,0)');
      hCtx.fillStyle = hg;
      hCtx.fillRect(rx - 20, 0, 40, s);
    });

    // Pebbles, dry grass wisps & red laterite gravel
    for (let i = 0; i < 4200; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const rad = 1 + rng() * 3.5;
      const p = rng();
      if (p < 0.45) cCtx.fillStyle = 'rgba(132, 76, 42, 0.45)';
      else if (p < 0.8) cCtx.fillStyle = 'rgba(182, 134, 92, 0.35)';
      else cCtx.fillStyle = 'rgba(104, 92, 74, 0.45)';
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();

      const hv = p > 0.8 ? 195 : 105 + Math.floor(rng() * 55);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.beginPath();
      hCtx.arc(x, y, rad, 0, Math.PI * 2);
      hCtx.fill();
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.8, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildRedEarthTerrainMaps(repX: number, repY: number): PBRMapSet {
    const s = this.texSize;
    const rng = createRng(303);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#7e6642';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#eaeaea';
    rCtx.fillRect(0, 0, s, s);

    // Organic grass / dry soil / red clay mottling
    for (let i = 0; i < 650; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const rad = 10 + rng() * 34;
      const pick = rng();
      if (pick < 0.5) cCtx.fillStyle = 'rgba(92, 114, 52, 0.24)';
      else if (pick < 0.82) cCtx.fillStyle = 'rgba(146, 94, 54, 0.22)';
      else cCtx.fillStyle = 'rgba(72, 62, 42, 0.2)';
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Fine grass blades & soil grains
    for (let i = 0; i < 5400; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const p = rng();
      cCtx.fillStyle =
        p < 0.55
          ? 'rgba(84, 110, 44, 0.42)'
          : p < 0.85
            ? 'rgba(148, 98, 58, 0.35)'
            : 'rgba(184, 160, 108, 0.35)';
      cCtx.fillRect(x, y, 2, 4);
      const hv = 96 + Math.floor(rng() * 80);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, y, 2, 4);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.5, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildPaddyMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(404);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    // Wet flooded dark soil between lush rice rows
    cCtx.fillStyle = '#334d24';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#505050';
    hCtx.fillRect(0, 0, s, s);
    // Flooded water sheen in channels = lower roughness
    rCtx.fillStyle = '#707070';
    rCtx.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 16) {
      cCtx.fillStyle = '#4e8329';
      cCtx.fillRect(0, y, s, 9);
      hCtx.fillStyle = '#c0c0c0';
      hCtx.fillRect(0, y, s, 9);
      rCtx.fillStyle = '#c8c8c8';
      rCtx.fillRect(0, y, s, 9);
    }

    for (let i = 0; i < 3600; i++) {
      const x = rng() * s;
      const y = rng() * s;
      cCtx.fillStyle = rng() > 0.4 ? 'rgba(122, 174, 54, 0.45)' : 'rgba(54, 96, 28, 0.45)';
      cCtx.fillRect(x, y, 2, 7);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.3, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildMangaloreTileMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(505);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#6c2a18';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#303030';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, s, s);

    const tileW = 32;
    const tileH = 42.667;
    for (let row = 0; row < 12; row++) {
      const y = Math.round(row * tileH);
      const h = Math.ceil(tileH);
      for (let col = 0; col < 16; col++) {
        const x = col * tileW;
        const hueShift = Math.floor((rng() - 0.5) * 26);
        const r = Math.min(220, Math.max(115, 162 + hueShift));
        const g = Math.min(110, Math.max(46, 68 + Math.round(hueShift * 0.45)));
        const b = Math.min(72, Math.max(28, 40 + Math.round(hueShift * 0.25)));

        // Curved Mangalore tile shading (ridge highlight + trough shadow)
        const grad = cCtx.createLinearGradient(x, y, x + tileW, y);
        grad.addColorStop(0, `rgb(${r - 36},${g - 18},${b - 12})`);
        grad.addColorStop(0.28, `rgb(${r + 18},${g + 10},${b + 6})`);
        grad.addColorStop(0.5, `rgb(${r - 12},${g - 6},${b - 4})`);
        grad.addColorStop(0.75, `rgb(${r + 22},${g + 12},${b + 8})`);
        grad.addColorStop(1, `rgb(${r - 40},${g - 20},${b - 14})`);
        cCtx.fillStyle = grad;
        cCtx.fillRect(x, y, tileW, h - 3);

        // Bottom overlap lip shadow
        cCtx.fillStyle = 'rgba(24, 10, 6, 0.55)';
        cCtx.fillRect(x, y + h - 4, tileW, 4);

        // Occasional weathered dark lichen/monsoon aging
        if (rng() < 0.22) {
          cCtx.fillStyle = 'rgba(42, 38, 28, 0.35)';
          cCtx.fillRect(x + 3, y + 6, tileW - 6, h * 0.45);
        }

        // Height map for ribbed tile geometry
        const hGrad = hCtx.createLinearGradient(x, y, x + tileW, y);
        hGrad.addColorStop(0, '#444444');
        hGrad.addColorStop(0.28, '#e8e8e8');
        hGrad.addColorStop(0.5, '#787878');
        hGrad.addColorStop(0.76, '#f0f0f0');
        hGrad.addColorStop(1, '#3a3a3a');
        hCtx.fillStyle = hGrad;
        hCtx.fillRect(x, y, tileW, h - 4);
        hCtx.fillStyle = '#181818';
        hCtx.fillRect(x, y + h - 4, tileW, 4);
      }
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 2.2, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildGraniteStoneMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(606);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#5e5850';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#2c2c2c';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, s, s);

    const rows = 8;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 48;
      let x = -offset;
      while (x < s) {
        const bw = 64 + Math.floor(rng() * 54);
        const tone = 148 + Math.floor((rng() - 0.5) * 42);
        cCtx.fillStyle = `rgb(${tone},${tone - 6},${tone - 16})`;
        cCtx.fillRect(x + 3, y + 3, bw - 6, rowH - 6);
        hCtx.fillStyle = `rgb(${165 + Math.floor(rng() * 45)},${165},${165})`;
        hCtx.fillRect(x + 3, y + 3, bw - 6, rowH - 6);
        x += bw;
      }
    }

    for (let i = 0; i < 3200; i++) {
      const gx = rng() * s;
      const gy = rng() * s;
      const v = rng() > 0.5 ? 225 : 40;
      cCtx.fillStyle = `rgba(${v},${v},${v},0.08)`;
      cCtx.fillRect(gx, gy, 2, 2);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.9, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildKilnBrickMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(707);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#9b9183'; // mortar
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#383838';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#ececec';
    rCtx.fillRect(0, 0, s, s);

    const rows = 16;
    const cols = 8;
    const bh = s / rows;
    const bw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * bw + off;
        const y = r * bh;
        const dr = Math.floor((rng() - 0.5) * 34);
        cCtx.fillStyle = `rgb(${152 + dr},${72 + Math.round(dr * 0.4)},${48 + Math.round(dr * 0.25)})`;
        cCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        hCtx.fillStyle = '#d8d8d8';
        hCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.8, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildTeakWoodMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(808);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#5c381f';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#909090';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#c2c2c2';
    rCtx.fillRect(0, 0, s, s);

    // Vertical wood grain streaks + plank seams
    for (let x = 0; x < s; x += 2) {
      const wave = Math.sin(x * 0.14) * 14 + (rng() - 0.5) * 16;
      cCtx.fillStyle = `rgba(${82 + wave},${48 + wave * 0.6},${26 + wave * 0.3},0.48)`;
      cCtx.fillRect(x, 0, 2, s);
      const hv = Math.max(50, Math.min(200, Math.round(128 + wave * 2.2)));
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, 0, 2, s);
    }

    // Carved panel plank seams
    for (let px = 0; px < s; px += 128) {
      cCtx.fillStyle = 'rgba(24, 12, 6, 0.72)';
      cCtx.fillRect(px, 0, 4, s);
      hCtx.fillStyle = '#202020';
      hCtx.fillRect(px, 0, 4, s);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 1.5, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildCorrugatedTinMaps(repX: number, repY: number): PBRMapSet {
    const s = 512;
    const rng = createRng(909);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    for (let x = 0; x < s; x++) {
      const rib = Math.sin((x / s) * Math.PI * 32) * 0.5 + 0.5;
      const cVal = Math.round(108 + rib * 54);
      cCtx.fillStyle = `rgb(${cVal},${cVal + 4},${cVal + 9})`;
      cCtx.fillRect(x, 0, 1, s);
      const hVal = Math.round(40 + rib * 200);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(x, 0, 1, s);
      const rVal = Math.round(115 + (1 - rib) * 40);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, 0, 1, s);
    }

    // Authentic tropical rust streaks
    for (let i = 0; i < 48; i++) {
      const rx = rng() * s;
      const ry = rng() * s;
      const rw = 6 + rng() * 22;
      const rh = 24 + rng() * 90;
      cCtx.fillStyle = 'rgba(138, 66, 32, 0.34)';
      cCtx.fillRect(rx, ry, rw, rh);
      rCtx.fillStyle = 'rgba(235, 235, 235, 0.75)';
      rCtx.fillRect(rx, ry, rw, rh);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, repX, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 2.0, repX, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, repX, repY, this.maxAniso)),
    };
  }

  private buildBarkMaps(isPalm: boolean): PBRMapSet {
    const s = 256;
    const rng = createRng(isPalm ? 111 : 112);
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = isPalm ? '#766048' : '#53402e';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#f0f0f0';
    rCtx.fillRect(0, 0, s, s);

    if (isPalm) {
      // Characteristic horizontal ringed leaf-scar grooves of South Indian coconut palms
      for (let y = 0; y < s; y += 16) {
        cCtx.fillStyle = 'rgba(42, 30, 18, 0.55)';
        cCtx.fillRect(0, y, s, 4);
        cCtx.fillStyle = 'rgba(155, 134, 106, 0.35)';
        cCtx.fillRect(0, y + 4, s, 5);
        hCtx.fillStyle = '#303030';
        hCtx.fillRect(0, y, s, 4);
        hCtx.fillStyle = '#d4d4d4';
        hCtx.fillRect(0, y + 4, s, 6);
      }
    } else {
      // Deep vertical furrowed Neem / Banyan bark
      for (let i = 0; i < 420; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const w = 2 + rng() * 5;
        const h = 18 + rng() * 64;
        const dark = rng() > 0.45;
        cCtx.fillStyle = dark ? 'rgba(34, 24, 15, 0.55)' : 'rgba(116, 92, 68, 0.4)';
        cCtx.fillRect(x, y, w, h);
        hCtx.fillStyle = dark ? '#343434' : '#cccccc';
        hCtx.fillRect(x, y, w, h);
      }
    }

    const repY = isPalm ? 5 : 2;
    return {
      map: this.registerTex(finalizeTexture(colC, true, 1, repY, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 2.0, 1, repY, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, 1, repY, this.maxAniso)),
    };
  }

  private buildWaterNormalTexture(): THREE.CanvasTexture {
    const s = 256;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const img = hCtx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = (x / s) * Math.PI * 2;
        const v = (y / s) * Math.PI * 2;
        const wave =
          Math.sin(u * 4 + v * 2) * 0.35 +
          Math.cos(u * 3 - v * 5) * 0.3 +
          Math.sin(u * 9 + v * 7) * 0.15 +
          Math.cos(v * 11 - u * 4) * 0.1;
        const val = Math.max(0, Math.min(255, Math.round((wave * 0.5 + 0.5) * 255)));
        const idx = (y * s + x) * 4;
        img.data[idx] = val;
        img.data[idx + 1] = val;
        img.data[idx + 2] = val;
        img.data[idx + 3] = 255;
      }
    }
    hCtx.putImageData(img, 0, 0);
    return this.registerTex(heightCanvasToNormalTexture(hC, 1.8, 6, 6, this.maxAniso));
  }

  private buildTireMaps(): PBRMapSet {
    const s = 256;
    const colC = document.createElement('canvas');
    colC.width = s;
    colC.height = s;
    const cCtx = colC.getContext('2d')!;
    const hC = document.createElement('canvas');
    hC.width = s;
    hC.height = s;
    const hCtx = hC.getContext('2d')!;
    const rC = document.createElement('canvas');
    rC.width = s;
    rC.height = s;
    const rCtx = rC.getContext('2d')!;

    cCtx.fillStyle = '#1f2024';
    cCtx.fillRect(0, 0, s, s);
    hCtx.fillStyle = '#404040';
    hCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, s, s);

    // Herringbone tread blocks with dusty red village soil in grooves
    for (let y = 0; y < s; y += 18) {
      cCtx.fillStyle = '#2c2d32';
      cCtx.fillRect(14, y + 2, 92, 11);
      cCtx.fillRect(150, y + 8, 92, 11);
      cCtx.fillStyle = 'rgba(116, 82, 54, 0.25)';
      cCtx.fillRect(0, y + 14, s, 4);

      hCtx.fillStyle = '#e2e2e2';
      hCtx.fillRect(14, y + 2, 92, 11);
      hCtx.fillRect(150, y + 8, 92, 11);
    }

    return {
      map: this.registerTex(finalizeTexture(colC, true, 1, 4, this.maxAniso)),
      normalMap: this.registerTex(heightCanvasToNormalTexture(hC, 2.2, 1, 4, this.maxAniso)),
      roughnessMap: this.registerTex(finalizeTexture(rC, false, 1, 4, this.maxAniso)),
    };
  }

  /** High-resolution pinnate coconut palm frond with individual serrated leaflets (RGBA alpha cutout) */
  private buildPalmFrondAlphaTex(): THREE.CanvasTexture {
    const w = 512;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    const midY = h * 0.5;
    // Central woody rachis spine tapering toward tip
    const spineG = ctx.createLinearGradient(0, midY, w, midY);
    spineG.addColorStop(0, '#5a6b28');
    spineG.addColorStop(0.6, '#6d8a2d');
    spineG.addColorStop(1, '#85a638');
    ctx.strokeStyle = spineG;
    ctx.lineCap = 'round';
    for (let x = 0; x < w - 12; x += 6) {
      const t = x / w;
      ctx.lineWidth = Math.max(2, 11 * (1 - t * 0.8));
      ctx.beginPath();
      ctx.moveTo(x, midY);
      ctx.lineTo(x + 8, midY);
      ctx.stroke();
    }

    // 34 pairs of slender pointed pinnate leaflets fanning outward along the frond
    for (let i = 2; i < 36; i++) {
      const t = i / 36;
      const bx = t * (w - 20);
      const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const leafLen = 28 + envelope * 94;
      const sweep = 26 + t * 28;
      const gTone = Math.round(92 + (1 - envelope) * 24 + (i % 3) * 8);

      [-1, 1].forEach((side) => {
        ctx.fillStyle = `rgb(${Math.round(gTone * 0.48)},${gTone + 22},${Math.round(gTone * 0.28)})`;
        ctx.beginPath();
        ctx.moveTo(bx, midY);
        ctx.quadraticCurveTo(
          bx + sweep * 0.55,
          midY + side * leafLen * 0.56,
          bx + sweep,
          midY + side * leafLen
        );
        ctx.quadraticCurveTo(
          bx + sweep * 0.45 + 7,
          midY + side * leafLen * 0.5,
          bx + 8,
          midY
        );
        ctx.closePath();
        ctx.fill();

        // Crisp midrib highlight on each leaflet
        ctx.strokeStyle = 'rgba(182, 212, 92, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx + 2, midY);
        ctx.quadraticCurveTo(
          bx + sweep * 0.5,
          midY + side * leafLen * 0.52,
          bx + sweep * 0.92,
          midY + side * leafLen * 0.92
        );
        ctx.stroke();
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    return this.registerTex(tex);
  }

  /** Broad South Indian banana leaf with ribbed veins & natural wind-split edges (RGBA alpha cutout) */
  private buildBananaLeafAlphaTex(): THREE.CanvasTexture {
    const w = 512;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    const midY = h * 0.5;
    const leafG = ctx.createLinearGradient(0, 0, w, h);
    leafG.addColorStop(0, '#3e7c24');
    leafG.addColorStop(0.5, '#599b2e');
    leafG.addColorStop(1, '#447e22');
    ctx.fillStyle = leafG;

    ctx.beginPath();
    ctx.moveTo(16, midY);
    ctx.bezierCurveTo(90, 18, 360, 16, w - 18, midY);
    ctx.bezierCurveTo(360, h - 16, 90, h - 18, 16, midY);
    ctx.closePath();
    ctx.fill();

    // Parallel tropical leaf ribs
    ctx.strokeStyle = 'rgba(170, 216, 86, 0.35)';
    ctx.lineWidth = 1.6;
    for (let x = 44; x < w - 36; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, midY);
      ctx.lineTo(x + 22, 24);
      ctx.moveTo(x, midY);
      ctx.lineTo(x + 22, h - 24);
      ctx.stroke();
    }

    // Natural wind splits along blade margins
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 4;
    [135, 225, 315, 390].forEach((sx, idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(sx + 18, side > 0 ? h - 12 : 12);
      ctx.lineTo(sx, midY + side * 26);
      ctx.stroke();
    });
    ctx.globalCompositeOperation = 'source-over';

    // Thick central stem rib
    ctx.strokeStyle = '#89b842';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w - 22, midY);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    return this.registerTex(tex);
  }

  /** Dense compound botanical leaf cluster for Neem & Banyan canopies (replaces dodecahedron balls!) */
  private buildNeemClusterAlphaTex(): THREE.CanvasTexture {
    const s = 512;
    const rng = createRng(991);
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);

    // Subtle dark woody twigs radiating from center
    ctx.strokeStyle = '#4a3520';
    ctx.lineWidth = 5;
    for (let t = 0; t < 7; t++) {
      const a = (t / 7) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.5);
      ctx.lineTo(s * 0.5 + Math.cos(a) * 165, s * 0.5 + Math.sin(a) * 165);
      ctx.stroke();
    }

    // 190 overlapping sharp botanical leaves arranged organically around twigs
    for (let i = 0; i < 190; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.65) * 188;
      const lx = s * 0.5 + Math.cos(ang) * dist;
      const ly = s * 0.5 + Math.sin(ang) * dist;
      const rot = ang + (rng() - 0.5) * 1.2;
      const len = 22 + rng() * 24;
      const wid = 8 + rng() * 8;

      const shade = 0.65 + (1 - dist / 220) * 0.35 + (rng() - 0.5) * 0.22;
      const r = Math.round(44 * shade);
      const g = Math.round(112 * shade);
      const b = Math.round(36 * shade);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, 0);
      ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
      ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
      ctx.closePath();
      ctx.fill();

      // Sunlit leaf vein highlight
      ctx.strokeStyle = `rgba(165, 204, 88, 0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len * 0.4, 0);
      ctx.lineTo(len * 0.4, 0);
      ctx.stroke();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    return this.registerTex(tex);
  }

  /** Lush green rice paddy stalk tuft with golden seed tips (alpha-cutout cross card) */
  private buildPaddyTuftAlphaTex(): THREE.CanvasTexture {
    const s = 256;
    const rng = createRng(774);
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);

    for (let i = 0; i < 42; i++) {
      const bx = 28 + rng() * (s - 56);
      const tipX = bx + (rng() - 0.5) * 70;
      const tipY = 18 + rng() * 90;
      const g = ctx.createLinearGradient(bx, s, tipX, tipY);
      g.addColorStop(0, '#2e5d1b');
      g.addColorStop(0.7, '#5fa32c');
      g.addColorStop(1, '#b6c948');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.5 + rng() * 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, s);
      ctx.quadraticCurveTo(bx + (tipX - bx) * 0.3, s * 0.5, tipX, tipY);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    return this.registerTex(tex);
  }

  /** Roadside wild grass & flowering tropical shrub tuft */
  private buildGrassBushAlphaTex(): THREE.CanvasTexture {
    const s = 256;
    const rng = createRng(883);
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);

    for (let i = 0; i < 55; i++) {
      const bx = 36 + rng() * (s - 72);
      const tx = bx + (rng() - 0.5) * 90;
      const ty = 24 + rng() * 110;
      ctx.strokeStyle = rng() > 0.35 ? '#487628' : '#738534';
      ctx.lineWidth = 3 + rng() * 3;
      ctx.beginPath();
      ctx.moveTo(bx, s);
      ctx.quadraticCurveTo(bx + (tx - bx) * 0.4, s * 0.55, tx, ty);
      ctx.stroke();

      // Tiny warm village marigold/lantana blossom accents
      if (i % 13 === 0) {
        ctx.fillStyle = i % 26 === 0 ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(tx, ty, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    return this.registerTex(tex);
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
