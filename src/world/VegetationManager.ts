import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';
import { PhysicsManager } from '../engine/PhysicsManager';

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  lean: number;
}

interface WindUniformRef {
  value: number;
}

/**
 * Injects subtle GPU vertex wind animation into foliage materials while preserving
 * full PBR lighting, shadows, and alpha-cutout depth testing.
 */
function attachWindShader(
  mat: THREE.MeshStandardMaterial,
  windUniform: WindUniformRef,
  amplitude: number,
  frequency: number,
  heightFactor = 1.0
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 worldRef = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           worldRef = instanceMatrix * worldRef;
         #endif
         float wPhase = worldRef.x * 0.22 + worldRef.z * 0.19 + position.x * 0.55;
         float wMask = clamp(uv.y * ${heightFactor.toFixed(2)}, 0.0, 1.0);
         float wGust = sin(uWindTime * ${frequency.toFixed(2)} + wPhase) * 0.72
                     + sin(uWindTime * ${(frequency * 2.15).toFixed(2)} + wPhase * 1.9) * 0.28;
         transformed.x += wGust * ${amplitude.toFixed(4)} * wMask;
         transformed.z += wGust * ${(amplitude * 0.65).toFixed(4)} * wMask;
         transformed.y -= abs(wGust) * ${(amplitude * 0.22).toFixed(4)} * wMask;`
      );
  };
  mat.customProgramCacheKey = () => `jangala_wind_${amplitude}_${frequency}_${heightFactor}`;
}

/** Builds a single gracefully arching coconut palm frond ribbon mapped to [0..1] UVs */
function createSinglePalmFrondGeometry(
  length: number,
  width: number,
  droop: number,
  yaw: number,
  pitchUp: number
): THREE.BufferGeometry {
  const segs = 8;
  const geo = new THREE.PlaneGeometry(width, length, 2, segs);
  // Shift so base sits at (0, 0, 0) and extends along +Z (after rotation)
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length)); // 0 at stem base, 1 at frond tip
    // Taper gently at base and pointed tip, V-fold slightly along midrib
    const widthTaper = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.92 + 0.12;
    const foldedX = x * widthTaper;
    const archY = Math.sin(t * Math.PI * 0.85) * pitchUp - Math.pow(t, 2.05) * droop;
    const vFold = -Math.abs(foldedX) * 0.28;
    pos.setXYZ(i, foldedX, archY + vFold, t * length);
  }
  geo.rotateY(yaw);
  geo.computeVertexNormals();
  return geo;
}

/** Merges 11 realistic arching coconut palm fronds into a single detailed botanical crown */
function buildCoconutCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Lower drooping fronds (6)
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + 0.15;
    parts.push(createSinglePalmFrondGeometry(3.65, 1.35, 1.55, yaw, 0.72));
  }
  // Upper rising fronds (5)
  for (let i = 0; i < 5; i++) {
    const yaw = (i / 5) * Math.PI * 2 + 0.52;
    parts.push(createSinglePalmFrondGeometry(3.15, 1.22, 0.88, yaw, 1.38));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/** Builds a curved, tapered, root-flared coconut palm trunk */
function buildPalmTrunkGeometry(): THREE.BufferGeometry {
  const height = 8.9;
  const geo = new THREE.CylinderGeometry(0.15, 0.34, height, 10, 10);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));
    // Organic root flare near ground + subtle growth ring undulation
    const rootFlare = t < 0.12 ? 1 + Math.pow((0.12 - t) / 0.12, 2) * 0.42 : 1;
    const ringRipple = 1 + Math.sin(y * 7.5) * 0.035;
    const bendX = Math.pow(t, 1.85) * 1.15;
    const bendZ = Math.sin(t * Math.PI) * 0.18;
    pos.setXYZ(i, x * rootFlare * ringRipple + bendX, y, z * rootFlare * ringRipple + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a tight cluster of 5 coconuts nestled at the top of the palm trunk */
function buildCoconutClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const nut = new THREE.SphereGeometry(0.16, 8, 7);
    nut.scale(0.88, 1.15, 0.88);
    nut.translate(Math.cos(a) * 0.24, -0.26 - (i % 2) * 0.08, Math.sin(a) * 0.24);
    parts.push(nut);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/** Builds a multi-branched forked South Indian Neem trunk with organic limbs */
function buildNeemTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.28, 0.5, 3.2, 10, 4);
  main.translate(0, 1.6, 0);
  const mp = main.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const y = mp.getY(i);
    if (y < 0.6) {
      const flare = 1 + (0.6 - y) * 0.55;
      mp.setX(i, mp.getX(i) * flare);
      mp.setZ(i, mp.getZ(i) * flare);
    }
  }
  main.computeVertexNormals();
  parts.push(main);

  // 4 diverging upper limbs reaching into the foliage canopy
  const limbDefs: Array<[number, number, number, number]> = [
    [0.45, 0.25, 2.35, 0.2],
    [-0.48, -0.32, 2.45, 2.1],
    [0.36, -0.52, 2.2, 4.1],
    [-0.28, 0.48, 2.1, 5.4],
  ];
  for (const [rx, rz, len, rotY] of limbDefs) {
    const limb = new THREE.CylinderGeometry(0.1, 0.22, len, 7, 2);
    limb.translate(0, len * 0.5, 0);
    limb.rotateZ(rx);
    limb.rotateX(rz);
    limb.rotateY(rotY);
    limb.translate(0, 2.75, 0);
    parts.push(limb);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/**
 * Builds a realistic layered botanical leaf-cluster canopy (crossed curved foliage cards)
 * eliminating cartoon low-poly dodecahedron spheres.
 */
function buildNeemCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const clusters: Array<[number, number, number, number, number]> = [
    [0, 5.4, 0, 3.2, 0.2],
    [1.6, 4.7, 0.9, 2.7, 0.8],
    [-1.7, 4.8, 0.7, 2.8, 1.5],
    [0.5, 4.5, -1.7, 2.7, 2.3],
    [-1.1, 4.4, -1.4, 2.5, 3.1],
    [1.8, 4.1, -0.9, 2.4, 4.0],
    [-0.3, 4.9, 1.7, 2.6, 4.9],
    [0.7, 5.9, 0.4, 2.3, 5.6],
    [-0.8, 5.8, -0.5, 2.2, 0.4],
  ];

  for (const [cx, cy, cz, size, seedAngle] of clusters) {
    // 2 crossed gently arched botanical cards per cluster
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(size, size * 0.88, 2, 2);
      const p = card.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i);
        const vy = p.getY(i);
        const bulge = Math.cos((vx / (size * 0.5)) * 0.9) * Math.cos((vy / (size * 0.44)) * 0.9) * 0.35;
        p.setZ(i, bulge);
      }
      card.rotateY(seedAngle + k * (Math.PI * 0.5));
      card.rotateX((k === 0 ? 0.28 : -0.24));
      card.translate(cx, cy, cz);
      card.computeVertexNormals();
      parts.push(card);
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/** Builds a tropical Indian Banana plant with arching broad curved leaves */
function buildBananaLeavesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + (i % 2) * 0.18;
    const len = 1.9 + (i % 3) * 0.28;
    const w = 0.72 + (i % 2) * 0.12;
    const droop = 0.82 + (i % 3) * 0.25;
    const pitch = 0.92 + (i % 2) * 0.25;
    const leaf = createSinglePalmFrondGeometry(len, w, droop, yaw, pitch);
    leaf.translate(0, 1.35 + (i % 2) * 0.18, 0);
    parts.push(leaf);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/** Builds a 3-plane crossed botanical tuft geometry for paddy rice crops & roadside grass */
function buildCrossedTuftGeometry(width: number, height: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(width, height, 1, 2);
    p.translate(0, height * 0.5, 0);
    // Slight natural splay outward at top
    const pos = p.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = Math.max(0, Math.min(1, y / height));
      pos.setZ(v, t * t * width * 0.18);
    }
    p.rotateY((i / 3) * Math.PI);
    p.computeVertexNormals();
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged!;
}

/**
 * Realistic, GPU wind-animated South Indian village vegetation system:
 * - Curved Coconut Palms with 11 arching 3D alpha-cutout fronds & coconut clusters
 * - Multi-branched Neem Trees with layered crossed botanical leaf-cluster canopies
 * - Sacred Village Banyan Tree (రచ్చబండ) with fluted buttressed trunk, spreading limbs,
 *   hanging aerial prop roots, granite platform, and multi-layered botanical canopy
 * - Tropical Banana plant groves around village homes, canal, and pond
 * - Instanced swaying 3D Paddy crop stalks & roadside grass/wild bushes
 */
export class VegetationManager {
  public readonly group = new THREE.Group();

  private windTime: WindUniformRef = { value: 0 };

  private palmTrunkInst: THREE.InstancedMesh;
  private palmNutInst: THREE.InstancedMesh;
  private palmCrownInst: THREE.InstancedMesh;
  private neemTrunkInst: THREE.InstancedMesh;
  private neemCanopyInst: THREE.InstancedMesh;
  private bananaStemInst: THREE.InstancedMesh;
  private bananaLeafInst: THREE.InstancedMesh;
  private paddyInst: THREE.InstancedMesh;
  private grassBushInst: THREE.InstancedMesh;
  private banyanGroup = new THREE.Group();

  private palmPlacements: TreePlacement[] = [];
  private neemPlacements: TreePlacement[] = [];
  private bananaPlacements: TreePlacement[] = [];
  private paddyPlacements: Array<{ x: number; z: number; s: number; r: number }> = [];
  private grassPlacements: Array<{ x: number; z: number; s: number; r: number }> = [];
  private dummy = new THREE.Object3D();

  private ownedMaterials: THREE.Material[] = [];

  constructor(physics: PhysicsManager, pbr: PBRMaterialLibrary) {
    // 1. Sacred Village Banyan Tree & Granite Rachabanda sitting stone at (-24, 0, -4)
    this.buildSacredBanyanTree(physics, pbr, -24, -4);

    // 2. Coconut Palms along village roads, pond banks, canal & paddy bunds
    const palmCoords: Array<[number, number]> = [
      [-10, 74], [10, 74], [-26, 72], [26, 72],
      [24, 52], [32, 34], [48, 22], [58, 12],
      [62, -16], [60, -46], [58, -68], [32, -62],
      [-32, -52], [-44, -44], [-58, -36], [-62, -16],
      [-60, 12], [-66, 36], [-42, 60], [-28, 80],
      [18, 86], [-18, 86], [74, 24], [86, 48],
      [88, -18], [92, -52], [-84, -18], [-88, 34],
      [-82, -48], [16, -78], [-16, -78], [42, 74],
      [29, 10], [-29, 14], [38, -28], [-38, -28],
    ];
    palmCoords.forEach(([x, z], i) => {
      const scale = 0.86 + ((i * 37) % 100) / 270;
      this.palmPlacements.push({
        x,
        z,
        scale,
        rotY: (i * 1.37) % (Math.PI * 2),
        lean: 0.08 + ((i * 19) % 10) * 0.014,
      });
      physics.addCircle(`palm_${i}`, x, z, 0.42);
    });

    // 3. Multi-branched Neem Trees around village lanes, temple, and perimeter groves
    const neemCoords: Array<[number, number]> = [
      [-12, 66], [24, 30], [-24, 32], [24, -6],
      [-26, -18], [18, -28], [-14, -52], [14, -56],
      [42, 20], [44, 58], [-38, 28], [-44, 58],
      [68, 62], [-68, 62], [72, -82], [-72, -82],
      [34, -84], [-36, -84], [96, 12], [-96, -4],
      [92, 68], [-92, 66], [0, -90], [28, 92], [-28, 92],
    ];
    neemCoords.forEach(([x, z], i) => {
      const scale = 0.88 + ((i * 53) % 100) / 250;
      this.neemPlacements.push({
        x,
        z,
        scale,
        rotY: (i * 2.13) % (Math.PI * 2),
        lean: 0,
      });
      physics.addCircle(`neem_${i}`, x, z, 0.58);
    });

    // 4. Tropical Banana Plant clusters near homes, pond, tea stall & irrigation canal
    const bananaCoords: Array<[number, number]> = [
      [-21, 56], [-23, 52], [-19, 44], [24, 42],
      [28, 45], [31, 41], [36, 48], [40, 52],
      [-28, 46], [-32, 42], [-42, 16], [-45, 22],
      [34, 16], [37, 19], [-20, -34], [22, -40],
      [-55, 24], [54, 28],
    ];
    bananaCoords.forEach(([x, z], i) => {
      this.bananaPlacements.push({
        x,
        z,
        scale: 0.85 + ((i * 29) % 100) / 260,
        rotY: (i * 1.91) % (Math.PI * 2),
        lean: 0,
      });
    });

    // 5. Generate 3D Paddy Rice Crop instances across the 6 flooded paddy plots
    const paddyPlots: Array<[number, number, number, number]> = [
      [58, -4, 34, 24],
      [58, -32, 34, 24],
      [58, -60, 34, 24],
      [-58, -26, 34, 24],
      [-58, 4, 34, 24],
      [-58, 34, 34, 24],
    ];
    let pSeed = 101;
    const pRand = () => {
      pSeed = (pSeed * 1664525 + 1013904223) >>> 0;
      return pSeed / 4294967296;
    };
    for (const [px, pz, pw, pd] of paddyPlots) {
      const cols = 7;
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const jx = (pRand() - 0.5) * 1.9;
          const jz = (pRand() - 0.5) * 1.9;
          const x = px - pw * 0.44 + (c / (cols - 1)) * pw * 0.88 + jx;
          const z = pz - pd * 0.42 + (r / (rows - 1)) * pd * 0.84 + jz;
          this.paddyPlacements.push({
            x,
            z,
            s: 0.85 + pRand() * 0.42,
            r: pRand() * Math.PI * 2,
          });
        }
      }
    }

    // 6. Roadside wild grass tufts & village bushes along verges, pond & canal banks
    const grassZones: Array<[number, number, number, number, number]> = [
      [-6.5, 68, -6.5, -52, 22],
      [6.5, 68, 6.5, -52, 22],
      [-68, 25.5, 68, 25.5, 22],
      [-68, 12.5, 68, 12.5, 22],
      [38, 42, 52, 56, 16], // Pond shore
      [-32, -16, -16, 6, 14], // Banyan/temple verges
    ];
    for (const [x1, z1, x2, z2, count] of grassZones) {
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const gx = x1 + (x2 - x1) * t + (pRand() - 0.5) * 3.8;
        const gz = z1 + (z2 - z1) * t + (pRand() - 0.5) * 3.8;
        // Skip asphalt road centers
        if (Math.abs(gx) < 5.3 && gz > -60 && gz < 88) continue;
        if (Math.abs(gz - 19) < 4.6 && Math.abs(gx) < 88) continue;
        // Skip pond center
        if (Math.hypot(gx - 42, gz - 48) < 11.5) continue;
        this.grassPlacements.push({
          x: gx,
          z: gz,
          s: 0.75 + pRand() * 0.65,
          r: pRand() * Math.PI * 2,
        });
      }
    }

    // --- Instantiate Palm Trunks, Coconuts, and Wind-Animated Frond Crowns ---
    const palmTrunkGeo = buildPalmTrunkGeometry();
    this.palmTrunkInst = new THREE.InstancedMesh(
      palmTrunkGeo,
      pbr.palmBarkMat,
      this.palmPlacements.length
    );
    this.palmTrunkInst.castShadow = true;
    this.palmTrunkInst.receiveShadow = true;
    this.palmTrunkInst.frustumCulled = false;

    const nutGeo = buildCoconutClusterGeometry();
    const nutMat = new THREE.MeshStandardMaterial({
      color: 0x5c7c28,
      roughness: 0.62,
      metalness: 0.04,
    });
    this.ownedMaterials.push(nutMat);
    this.palmNutInst = new THREE.InstancedMesh(nutGeo, nutMat, this.palmPlacements.length);
    this.palmNutInst.castShadow = true;
    this.palmNutInst.frustumCulled = false;

    const palmCrownGeo = buildCoconutCrownGeometry();
    const palmCrownMat = new THREE.MeshStandardMaterial({
      map: pbr.palmFrondTex,
      alphaTest: 0.42,
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    attachWindShader(palmCrownMat, this.windTime, 0.24, 1.55, 1.0);
    this.ownedMaterials.push(palmCrownMat);
    this.palmCrownInst = new THREE.InstancedMesh(
      palmCrownGeo,
      palmCrownMat,
      this.palmPlacements.length
    );
    this.palmCrownInst.castShadow = true;
    this.palmCrownInst.receiveShadow = true;
    this.palmCrownInst.frustumCulled = false;

    // --- Instantiate Multi-Branched Neem Trunks & Crossed Botanical Canopies ---
    const neemTrunkGeo = buildNeemTrunkGeometry();
    this.neemTrunkInst = new THREE.InstancedMesh(
      neemTrunkGeo,
      pbr.neemBarkMat,
      this.neemPlacements.length
    );
    this.neemTrunkInst.castShadow = true;
    this.neemTrunkInst.receiveShadow = true;
    this.neemTrunkInst.frustumCulled = false;

    const neemCanopyGeo = buildNeemCanopyGeometry();
    const neemCanopyMat = new THREE.MeshStandardMaterial({
      map: pbr.neemClusterTex,
      alphaTest: 0.4,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    attachWindShader(neemCanopyMat, this.windTime, 0.12, 1.35, 0.85);
    this.ownedMaterials.push(neemCanopyMat);
    this.neemCanopyInst = new THREE.InstancedMesh(
      neemCanopyGeo,
      neemCanopyMat,
      this.neemPlacements.length
    );
    this.neemCanopyInst.castShadow = true;
    this.neemCanopyInst.receiveShadow = true;
    this.neemCanopyInst.frustumCulled = false;

    // --- Instantiate Tropical Banana Plants ---
    const bananaStemGeo = new THREE.CylinderGeometry(0.11, 0.18, 1.65, 8);
    bananaStemGeo.translate(0, 0.82, 0);
    const bananaStemMat = new THREE.MeshStandardMaterial({
      color: 0x5c7f33,
      roughness: 0.82,
    });
    this.ownedMaterials.push(bananaStemMat);
    this.bananaStemInst = new THREE.InstancedMesh(
      bananaStemGeo,
      bananaStemMat,
      this.bananaPlacements.length
    );
    this.bananaStemInst.castShadow = true;
    this.bananaStemInst.frustumCulled = false;

    const bananaLeafGeo = buildBananaLeavesGeometry();
    const bananaLeafMat = new THREE.MeshStandardMaterial({
      map: pbr.bananaLeafTex,
      alphaTest: 0.42,
      roughness: 0.56,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    attachWindShader(bananaLeafMat, this.windTime, 0.16, 1.8, 1.0);
    this.ownedMaterials.push(bananaLeafMat);
    this.bananaLeafInst = new THREE.InstancedMesh(
      bananaLeafGeo,
      bananaLeafMat,
      this.bananaPlacements.length
    );
    this.bananaLeafInst.castShadow = true;
    this.bananaLeafInst.receiveShadow = true;
    this.bananaLeafInst.frustumCulled = false;

    // --- Instantiate Swaying 3D Paddy Rice Crops ---
    const paddyGeo = buildCrossedTuftGeometry(2.1, 1.15);
    const paddyMat = new THREE.MeshStandardMaterial({
      map: pbr.paddyTuftTex,
      alphaTest: 0.38,
      roughness: 0.76,
      side: THREE.DoubleSide,
    });
    attachWindShader(paddyMat, this.windTime, 0.2, 2.25, 1.2);
    this.ownedMaterials.push(paddyMat);
    this.paddyInst = new THREE.InstancedMesh(
      paddyGeo,
      paddyMat,
      this.paddyPlacements.length
    );
    this.paddyInst.receiveShadow = true;
    this.paddyInst.frustumCulled = false;

    // --- Instantiate Roadside Grass & Wild Bushes ---
    const grassGeo = buildCrossedTuftGeometry(1.55, 0.95);
    const grassMat = new THREE.MeshStandardMaterial({
      map: pbr.grassBushTex,
      alphaTest: 0.38,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    attachWindShader(grassMat, this.windTime, 0.11, 2.0, 1.15);
    this.ownedMaterials.push(grassMat);
    this.grassBushInst = new THREE.InstancedMesh(
      grassGeo,
      grassMat,
      this.grassPlacements.length
    );
    this.grassBushInst.receiveShadow = true;
    this.grassBushInst.frustumCulled = false;

    this.populateInstances();
    this.group.add(
      this.palmTrunkInst,
      this.palmNutInst,
      this.palmCrownInst,
      this.neemTrunkInst,
      this.neemCanopyInst,
      this.bananaStemInst,
      this.bananaLeafInst,
      this.paddyInst,
      this.grassBushInst,
      this.banyanGroup
    );
  }

  private buildSacredBanyanTree(
    physics: PhysicsManager,
    pbr: PBRMaterialLibrary,
    x: number,
    z: number
  ): void {
    this.banyanGroup.position.set(x, 0, z);

    const redStripe = new THREE.MeshStandardMaterial({ color: 0xa82820, roughness: 0.82 });
    const whiteChalk = new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.86 });
    this.ownedMaterials.push(redStripe, whiteChalk);

    // Stepped dressed-granite Rachabanda sitting circle around the Banyan trunk
    const baseStep = new THREE.Mesh(
      new THREE.CylinderGeometry(4.55, 4.7, 0.28, 24),
      pbr.graniteStoneMat
    );
    baseStep.position.y = 0.14;
    baseStep.receiveShadow = true;

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.15, 4.3, 0.56, 24),
      pbr.graniteStoneMat
    );
    platform.position.y = 0.54;
    platform.castShadow = true;
    platform.receiveShadow = true;

    const whiteBand = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.24, 0.12, 24),
      whiteChalk
    );
    whiteBand.position.y = 0.64;

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(4.22, 4.26, 0.11, 24),
      redStripe
    );
    band.position.y = 0.74;

    // Massive fluted buttressed Banyan main trunk
    const trunkGeo = new THREE.CylinderGeometry(1.15, 1.85, 5.2, 16, 6);
    const tp = trunkGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const vx = tp.getX(i);
      const vy = tp.getY(i);
      const vz = tp.getZ(i);
      const angle = Math.atan2(vz, vx);
      const flute = 1 + Math.sin(angle * 7) * 0.16 * (1 - (vy + 2.6) / 6.5);
      tp.setX(i, vx * flute);
      tp.setZ(i, vz * flute);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, pbr.neemBarkMat);
    trunk.position.y = 3.1;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.banyanGroup.add(baseStep, platform, whiteBand, band, trunk);

    // 6 massive horizontal spreading boughs
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.8, 4.5, Math.sin(a) * 0.8),
        new THREE.Vector3(Math.cos(a) * 2.7, 5.6 + (i % 2) * 0.4, Math.sin(a) * 2.7),
        new THREE.Vector3(Math.cos(a) * 4.8, 5.8 + (i % 2) * 0.5, Math.sin(a) * 4.8),
      ]);
      const limbGeo = new THREE.TubeGeometry(curve, 8, 0.34, 7, false);
      const limb = new THREE.Mesh(limbGeo, pbr.neemBarkMat);
      limb.castShadow = true;
      this.banyanGroup.add(limb);

      // Hanging aerial prop roots dropping down from each spreading bough
      for (let r = 0; r < 2; r++) {
        const dist = 2.4 + r * 1.45;
        const rx = Math.cos(a + r * 0.16) * dist;
        const rz = Math.sin(a + r * 0.16) * dist;
        const rootCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rx, 5.6, rz),
          new THREE.Vector3(rx * 0.96, 3.2, rz * 1.04),
          new THREE.Vector3(rx * 0.98, 0.72, rz * 0.98),
        ]);
        const root = new THREE.Mesh(
          new THREE.TubeGeometry(rootCurve, 6, 0.08 + r * 0.03, 5, false),
          pbr.neemBarkMat
        );
        root.castShadow = true;
        this.banyanGroup.add(root);
      }
    }

    // Multi-layered lush botanical Banyan canopy built from crossed curved alpha-cutout cards
    const canopyParts: THREE.BufferGeometry[] = [];
    const canopyCenters: Array<[number, number, number, number]> = [
      [0, 7.6, 0, 5.4],
      [3.4, 6.8, 1.5, 4.4],
      [-3.5, 6.9, -1.4, 4.4],
      [1.6, 6.7, -3.5, 4.2],
      [-1.8, 6.6, 3.4, 4.3],
      [4.5, 5.9, -1.8, 3.6],
      [-4.4, 5.9, 2.0, 3.6],
      [0.4, 8.6, 0.3, 4.0],
      [-2.1, 7.8, 1.8, 3.8],
      [2.2, 7.7, -1.9, 3.8],
    ];
    canopyCenters.forEach(([cx, cy, cz, size], idx) => {
      for (let k = 0; k < 3; k++) {
        const card = new THREE.PlaneGeometry(size, size * 0.78, 2, 2);
        const p = card.attributes.position;
        for (let v = 0; v < p.count; v++) {
          const vx = p.getX(v);
          const vy = p.getY(v);
          p.setZ(v, Math.cos((vx / (size * 0.5)) * 0.9) * Math.cos((vy / (size * 0.4)) * 0.9) * 0.45);
        }
        card.rotateY(idx * 0.7 + (k / 3) * Math.PI);
        card.rotateX((k - 1) * 0.25);
        card.translate(cx, cy, cz);
        card.computeVertexNormals();
        canopyParts.push(card);
      }
    });
    const banyanCanopyGeo = mergeGeometries(canopyParts, false)!;
    canopyParts.forEach((p) => p.dispose());

    const banyanLeafMat = new THREE.MeshStandardMaterial({
      map: pbr.neemClusterTex,
      color: 0xdcebd2,
      alphaTest: 0.4,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    attachWindShader(banyanLeafMat, this.windTime, 0.08, 1.15, 0.7);
    this.ownedMaterials.push(banyanLeafMat);

    const banyanCanopy = new THREE.Mesh(banyanCanopyGeo, banyanLeafMat);
    banyanCanopy.castShadow = true;
    banyanCanopy.receiveShadow = true;
    this.banyanGroup.add(banyanCanopy);

    physics.addCircle('sacred_banyan', x, z, 4.45);
  }

  private populateInstances(): void {
    const tint = new THREE.Color();

    this.palmPlacements.forEach((p, i) => {
      this.dummy.position.set(p.x, 0, p.z);
      this.dummy.rotation.set(0, p.rotY, 0);
      this.dummy.scale.set(p.scale, p.scale, p.scale);
      this.dummy.updateMatrix();
      this.palmTrunkInst.setMatrixAt(i, this.dummy.matrix);

      // Crown & coconuts sit accurately at the top of the curved trunk (bendX = 1.15)
      const topX = p.x + Math.cos(-p.rotY) * 1.15 * p.scale;
      const topZ = p.z + Math.sin(-p.rotY) * 1.15 * p.scale;
      this.dummy.position.set(topX, 8.85 * p.scale, topZ);
      this.dummy.rotation.set(0, p.rotY, 0);
      this.dummy.scale.set(p.scale, p.scale, p.scale);
      this.dummy.updateMatrix();
      this.palmCrownInst.setMatrixAt(i, this.dummy.matrix);
      this.palmNutInst.setMatrixAt(i, this.dummy.matrix);

      tint.setHSL(0.24 + ((i % 5) - 2) * 0.012, 0.36, 0.86 + (i % 3) * 0.05);
      this.palmCrownInst.setColorAt(i, tint);
    });

    this.neemPlacements.forEach((n, i) => {
      this.dummy.position.set(n.x, 0, n.z);
      this.dummy.rotation.set(0, n.rotY, 0);
      this.dummy.scale.set(n.scale, n.scale, n.scale);
      this.dummy.updateMatrix();
      this.neemTrunkInst.setMatrixAt(i, this.dummy.matrix);
      this.neemCanopyInst.setMatrixAt(i, this.dummy.matrix);

      tint.setHSL(0.26 + ((i % 4) - 1.5) * 0.014, 0.3, 0.85 + (i % 3) * 0.06);
      this.neemCanopyInst.setColorAt(i, tint);
    });

    this.bananaPlacements.forEach((b, i) => {
      this.dummy.position.set(b.x, 0, b.z);
      this.dummy.rotation.set(0, b.rotY, 0);
      this.dummy.scale.set(b.scale, b.scale, b.scale);
      this.dummy.updateMatrix();
      this.bananaStemInst.setMatrixAt(i, this.dummy.matrix);
      this.bananaLeafInst.setMatrixAt(i, this.dummy.matrix);
      tint.setHSL(0.25 + ((i % 3) - 1) * 0.01, 0.34, 0.92 + (i % 2) * 0.05);
      this.bananaLeafInst.setColorAt(i, tint);
    });

    this.paddyPlacements.forEach((p, i) => {
      this.dummy.position.set(p.x, 0.04, p.z);
      this.dummy.rotation.set(0, p.r, 0);
      this.dummy.scale.set(p.s, p.s * 0.95, p.s);
      this.dummy.updateMatrix();
      this.paddyInst.setMatrixAt(i, this.dummy.matrix);
      tint.setHSL(0.23 + ((i % 5) - 2) * 0.012, 0.35, 0.88 + (i % 3) * 0.05);
      this.paddyInst.setColorAt(i, tint);
    });

    this.grassPlacements.forEach((g, i) => {
      this.dummy.position.set(g.x, 0.0, g.z);
      this.dummy.rotation.set(0, g.r, 0);
      this.dummy.scale.set(g.s, g.s, g.s);
      this.dummy.updateMatrix();
      this.grassBushInst.setMatrixAt(i, this.dummy.matrix);
      tint.setHSL(0.24 + ((i % 4) - 1.5) * 0.016, 0.28, 0.84 + (i % 3) * 0.06);
      this.grassBushInst.setColorAt(i, tint);
    });

    const allInst = [
      this.palmTrunkInst,
      this.palmNutInst,
      this.palmCrownInst,
      this.neemTrunkInst,
      this.neemCanopyInst,
      this.bananaStemInst,
      this.bananaLeafInst,
      this.paddyInst,
      this.grassBushInst,
    ];
    for (const inst of allInst) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  }

  public setDensityScale(scale: number): void {
    const s = Math.max(0.35, Math.min(1, scale));
    const palmCount = Math.max(12, Math.round(this.palmPlacements.length * s));
    const neemCount = Math.max(10, Math.round(this.neemPlacements.length * s));
    const bananaCount = Math.max(8, Math.round(this.bananaPlacements.length * s));
    const paddyCount = Math.max(45, Math.round(this.paddyPlacements.length * s));
    const grassCount = Math.max(30, Math.round(this.grassPlacements.length * s));

    this.palmTrunkInst.count = palmCount;
    this.palmNutInst.count = palmCount;
    this.palmCrownInst.count = palmCount;
    this.neemTrunkInst.count = neemCount;
    this.neemCanopyInst.count = neemCount;
    this.bananaStemInst.count = bananaCount;
    this.bananaLeafInst.count = bananaCount;
    this.paddyInst.count = paddyCount;
    this.grassBushInst.count = grassCount;
  }

  public update(elapsed: number): void {
    this.windTime.value = elapsed;
  }

  public dispose(): void {
    [
      this.palmTrunkInst,
      this.palmNutInst,
      this.palmCrownInst,
      this.neemTrunkInst,
      this.neemCanopyInst,
      this.bananaStemInst,
      this.bananaLeafInst,
      this.paddyInst,
      this.grassBushInst,
    ].forEach((inst) => inst.geometry.dispose());

    this.banyanGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    this.ownedMaterials.forEach((m) => m.dispose());
  }
}
