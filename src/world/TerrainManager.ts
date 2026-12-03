import * as THREE from 'three';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';

function createRangoliTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c7852';
  ctx.fillRect(0, 0, s, s);

  // Subtle swept red-earth & cow-dung washed courtyard grain (కళ్లాపి)
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(66, 48, 30, 0.14)' : 'rgba(182, 148, 108, 0.14)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 3, 2);
  }

  const cx = s / 2;
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.9)';
  ctx.lineWidth = 5;
  [218, 174, 122, 66].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const colors = ['#b91c1c', '#d97706', '#15803d', '#be185d'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 146, cx + Math.sin(a) * 146, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 94, cx + Math.sin(a) * 94, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.arc(cx, cx, 34, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Physically-based South Indian Telugu village terrain:
 * - Normal-mapped red-earth/grass terrain fading organically into distant hills
 * - Cracked weathered asphalt crossroads with dusty shoulders & road curbs
 * - Rutted mud tracks branching to rural fields, pond & festival ground
 * - Flooded paddy terraces framed by earth bunds and flowing irrigation canals
 * - Shimmering normal-mapped village pond, granite ghat steps & arched masonry bridge
 * - Natural roadside granite boulders & ground detail
 */
export class TerrainManager {
  public readonly group = new THREE.Group();
  private waterMesh: THREE.Mesh;
  private waterMat: THREE.MeshPhysicalMaterial;
  private waterBaseY = -0.14;
  private textures: THREE.Texture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(pbr: PBRMaterialLibrary, maxAniso = 4) {
    // 1. Extended South Indian red-earth & dry-grass rolling terrain (zero abrupt world borders)
    const terrainGeo = new THREE.PlaneGeometry(520, 520, 84, 84);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const dist = Math.hypot(vx, vz);
      let vy = 0;
      if (dist > 106) {
        const edge = (dist - 106) * 0.14;
        vy =
          (Math.sin(vx * 0.036) * Math.cos(vz * 0.032) * 0.65 +
            Math.sin((vx + vz) * 0.018) * 0.5 +
            0.35) *
          Math.min(18, edge * 1.15);
      } else if (dist > 28) {
        // Very subtle micro-undulation outside roads for organic ground feel
        const nearRoad = Math.min(Math.abs(vx), Math.abs(vz));
        if (nearRoad > 14) {
          vy = Math.sin(vx * 0.12) * Math.cos(vz * 0.11) * 0.06;
        }
      }

      // Pond basin depression at (-48, -28)
      const pd = Math.hypot((vx + 48) / 16.5, (vz + 28) / 13.5);
      if (pd < 1.18) {
        vy -= (1.18 - pd) * 1.45;
      }

      pos.setY(i, vy);
    }
    terrainGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(terrainGeo, pbr.earthTerrainMat);
    terrainMesh.receiveShadow = true;
    this.group.add(terrainMesh);
    this.geometries.push(terrainGeo);

    // 2. Main Weathered Asphalt Crossroads (North-South & East-West)
    const nsRoadGeo = new THREE.PlaneGeometry(10.5, 206);
    nsRoadGeo.rotateX(-Math.PI / 2);
    const nsRoad = new THREE.Mesh(nsRoadGeo, pbr.asphaltMat);
    nsRoad.position.set(0, 0.03, 6);
    nsRoad.receiveShadow = true;
    this.group.add(nsRoad);
    this.geometries.push(nsRoadGeo);

    const ewRoadGeo = new THREE.PlaneGeometry(9.2, 196);
    ewRoadGeo.rotateX(-Math.PI / 2);
    ewRoadGeo.rotateY(Math.PI / 2);
    const ewRoad = new THREE.Mesh(ewRoadGeo, pbr.asphaltMat);
    ewRoad.position.set(0, 0.036, 0);
    ewRoad.receiveShadow = true;
    this.group.add(ewRoad);
    this.geometries.push(ewRoadGeo);

    // Crossroads paved junction square
    const crossGeo = new THREE.PlaneGeometry(11.2, 10.2);
    crossGeo.rotateX(-Math.PI / 2);
    const crossMesh = new THREE.Mesh(crossGeo, pbr.asphaltCrossMat);
    crossMesh.position.set(0, 0.042, 0);
    crossMesh.receiveShadow = true;
    this.group.add(crossMesh);
    this.geometries.push(crossGeo);

    // Painted roadside stone curbs near the central village bazaar
    const curbGeo = new THREE.BoxGeometry(0.28, 0.14, 14);
    const curbWhite = new THREE.MeshStandardMaterial({ color: 0xe7e2d7, roughness: 0.88 });
    const curbBlack = new THREE.MeshStandardMaterial({ color: 0x2c2b29, roughness: 0.85 });
    this.geometries.push(curbGeo);
    this.materials.push(curbWhite, curbBlack);
    [-5.45, 5.45].forEach((cx) => {
      [20, 40, -18].forEach((cz, idx) => {
        const curb = new THREE.Mesh(curbGeo, idx % 2 === 0 ? curbWhite : curbBlack);
        curb.position.set(cx, 0.07, cz);
        curb.receiveShadow = true;
        this.group.add(curb);
      });
    });

    // 3. Rutted Red-Earth Village Mud Tracks
    const addMudLane = (x: number, z: number, w: number, l: number, rotY = 0) => {
      const g = new THREE.PlaneGeometry(w, l);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, pbr.mudRoadMat);
      m.position.set(x, 0.026, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.group.add(m);
      this.geometries.push(g);
    };
    addMudLane(30, 42, 5.2, 54, Math.PI / 2);
    addMudLane(-28, 44, 5.2, 52, Math.PI / 2);
    addMudLane(-34, -26, 4.6, 56, Math.PI / 2);
    addMudLane(36, -34, 4.8, 66, 0);
    addMudLane(52, -4, 5.0, 96, 0);
    addMudLane(-52, 6, 5.0, 74, 0);

    // 4. Flooded Paddy Terraces & Stone-Lined Irrigation Canals
    const bundMat = new THREE.MeshStandardMaterial({
      map: pbr.mudRoadMat.map,
      normalMap: pbr.mudRoadMat.normalMap,
      roughness: 0.96,
    });
    this.materials.push(bundMat);

    const addPaddyBlock = (cx: number, cz: number, w: number, d: number) => {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, pbr.paddyFloorMat);
      m.position.set(cx, 0.024, cz);
      m.receiveShadow = true;
      this.group.add(m);
      this.geometries.push(g);

      const bundH = 0.26;
      const topB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, bundH, 0.65), bundMat);
      topB.position.set(cx, bundH * 0.5, cz - d * 0.5);
      topB.receiveShadow = true;
      const botB = topB.clone();
      botB.position.z = cz + d * 0.5;
      const leftB = new THREE.Mesh(new THREE.BoxGeometry(0.65, bundH, d + 0.6), bundMat);
      leftB.position.set(cx - w * 0.5, bundH * 0.5, cz);
      leftB.receiveShadow = true;
      const rightB = leftB.clone();
      rightB.position.x = cx + w * 0.5;
      this.group.add(topB, botB, leftB, rightB);
    };

    addPaddyBlock(76, -34, 34, 26);
    addPaddyBlock(76, -4, 34, 26);
    addPaddyBlock(78, -66, 32, 26);
    addPaddyBlock(-80, 14, 32, 28);
    addPaddyBlock(-80, -64, 32, 26);
    addPaddyBlock(-76, 72, 34, 24);

    // Rippling Reflective Water Material shared by Village Pond & Irrigation Canals
    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c5d6e,
      normalMap: pbr.waterNormalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.12,
      metalness: 0.16,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
    });
    this.materials.push(this.waterMat);

    // East & West Agricultural Irrigation Canals with granite side linings
    const addIrrigationCanal = (cx: number, cz: number, w: number, len: number) => {
      const cGeo = new THREE.PlaneGeometry(w, len);
      cGeo.rotateX(-Math.PI / 2);
      const water = new THREE.Mesh(cGeo, this.waterMat);
      water.position.set(cx, 0.06, cz);
      water.receiveShadow = true;
      this.group.add(water);
      this.geometries.push(cGeo);

      const bankGeo = new THREE.BoxGeometry(0.45, 0.24, len);
      [-w * 0.5 - 0.22, w * 0.5 + 0.22].forEach((bx) => {
        const bank = new THREE.Mesh(bankGeo, pbr.graniteStoneMat);
        bank.position.set(cx + bx, 0.1, cz);
        bank.receiveShadow = true;
        this.group.add(bank);
      });
      this.geometries.push(bankGeo);
    };
    addIrrigationCanal(57.2, -32, 2.2, 86);
    addIrrigationCanal(-61.5, -24, 2.0, 74);

    // 5. Village Cricket Ground (58, 42)
    const cricketGrassGeo = new THREE.CircleGeometry(21, 40);
    cricketGrassGeo.rotateX(-Math.PI / 2);
    const cricketGrassMat = new THREE.MeshStandardMaterial({
      color: 0x527d32,
      normalMap: pbr.earthTerrainMat.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const cricketGrass = new THREE.Mesh(cricketGrassGeo, cricketGrassMat);
    cricketGrass.position.set(58, 0.025, 42);
    cricketGrass.receiveShadow = true;
    this.group.add(cricketGrass);

    const pitchGeo = new THREE.PlaneGeometry(3.2, 16);
    pitchGeo.rotateX(-Math.PI / 2);
    const pitchMat = new THREE.MeshStandardMaterial({
      color: 0xc29e6c,
      normalMap: pbr.mudRoadMat.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.94,
    });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.position.set(58, 0.038, 42);
    pitch.receiveShadow = true;
    this.group.add(pitch);

    const ringGeo = new THREE.RingGeometry(19.6, 20.1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const chalkMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e8, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, chalkMat);
    ring.position.set(58, 0.044, 42);
    this.group.add(ring);

    const stumpGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8);
    [-6.5, 6.5].forEach((zOff) => {
      [-0.14, 0, 0.14].forEach((xOff) => {
        const s = new THREE.Mesh(stumpGeo, pbr.carvedWoodMat);
        s.position.set(58 + xOff, 0.425, 42 + zOff);
        s.castShadow = true;
        this.group.add(s);
      });
    });
    this.geometries.push(cricketGrassGeo, pitchGeo, ringGeo, stumpGeo);
    this.materials.push(cricketGrassMat, pitchMat, chalkMat);

    // 6. Festival Ground Muggu / Rangoli Plaza (-54, 44)
    const rangoliTex = createRangoliTexture(maxAniso);
    this.textures.push(rangoliTex);
    const festGeo = new THREE.CircleGeometry(15, 40);
    festGeo.rotateX(-Math.PI / 2);
    const festMat = new THREE.MeshStandardMaterial({
      map: rangoliTex,
      normalMap: pbr.mudRoadMat.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const festFloor = new THREE.Mesh(festGeo, festMat);
    festFloor.position.set(-54, 0.034, 44);
    festFloor.receiveShadow = true;
    this.group.add(festFloor);
    this.geometries.push(festGeo);
    this.materials.push(festMat);

    // 7. Shimmering Village Pond (-48, -28), Granite Ghat Steps, Lily Pads & Arched Masonry Bridge
    const waterGeo = new THREE.CircleGeometry(15.2, 40);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.scale(1.04, 1, 0.84);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.set(-48, this.waterBaseY, -28);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);
    this.geometries.push(waterGeo);

    // Granite ghat steps descending into the village pond
    for (let i = 0; i < 5; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 6.8), pbr.graniteStoneMat);
      step.position.set(-34.2 - i * 0.68, 0.08 - i * 0.16, -21.5);
      step.castShadow = true;
      step.receiveShadow = true;
      this.group.add(step);
    }

    // Floating green lotus pads on pond surface
    const padGeo = new THREE.CircleGeometry(0.45, 12);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.62 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 });
    this.geometries.push(padGeo);
    this.materials.push(padMat, lotusMat);
    [
      [-45, -24], [-47, -25.5], [-52, -31], [-50, -33], [-44, -32], [-54, -26],
    ].forEach(([lx, lz], idx) => {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(lx, this.waterBaseY + 0.05, lz);
      pad.scale.setScalar(0.8 + (idx % 3) * 0.35);
      this.group.add(pad);
      if (idx % 2 === 0) {
        const flower = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 7), lotusMat);
        flower.rotation.x = Math.PI;
        flower.position.set(lx, this.waterBaseY + 0.14, lz);
        this.group.add(flower);
      }
    });

    // Arched Stone Masonry Bridge at (-35, -28)
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(-35, 0, -28);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.36, 4.5), pbr.graniteStoneMat);
    deck.position.y = 0.56;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    // Masonry arch abutments & coping parapet walls with stone pillars
    [-3.6, 3.6].forEach((ax) => {
      const abut = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 4.6), pbr.graniteStoneMat);
      abut.position.set(ax, 0.12, 0);
      bridgeGroup.add(abut);
    });
    [-2.05, 2.05].forEach((rz) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.72, 0.28), pbr.kilnBrickMat);
      wall.position.set(0, 1.04, rz);
      wall.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 0.38), pbr.graniteStoneMat);
      cap.position.set(0, 1.44, rz);
      bridgeGroup.add(wall, cap);

      [-4.1, 0, 4.1].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.02, 0.42), pbr.graniteStoneMat);
        post.position.set(px, 1.15, rz);
        post.castShadow = true;
        bridgeGroup.add(post);
      });
    });
    this.group.add(bridgeGroup);

    // 8. Natural Granite Boulders around pond banks & field edges (ground imperfections)
    const rockGeo = new THREE.DodecahedronGeometry(0.65, 1);
    const rPos = rockGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const nx = rPos.getX(i);
      const ny = rPos.getY(i);
      const nz = rPos.getZ(i);
      const jitter = 0.84 + Math.abs(Math.sin(nx * 5.2 + nz * 3.7)) * 0.3;
      rPos.setXYZ(i, nx * jitter, ny * jitter * 0.68, nz * jitter);
    }
    rockGeo.computeVertexNormals();
    this.geometries.push(rockGeo);

    const rockCoords: Array<[number, number, number]> = [
      [-58, -22, 1.4], [-55, -38, 1.1], [-40, -37, 0.9], [-38, -16, 0.8],
      [22, 68, 1.1], [-22, 76, 1.3], [64, 18, 1.0], [66, -24, 1.2],
      [-64, 28, 1.1], [38, -68, 1.3], [-42, -56, 1.2], [16, -74, 0.95],
    ];
    rockCoords.forEach(([rx, rz, sc], idx) => {
      const rock = new THREE.Mesh(rockGeo, pbr.graniteStoneMat);
      rock.position.set(rx, sc * 0.22, rz);
      rock.scale.set(sc * 1.2, sc * 0.85, sc);
      rock.rotation.y = idx * 1.1;
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
    });
  }

  public update(elapsed: number): void {
    // Smooth water ripple normal scrolling & subtle breathing
    this.waterMesh.position.y = this.waterBaseY + Math.sin(elapsed * 1.6) * 0.02;
    if (this.waterMat.normalMap) {
      this.waterMat.normalMap.offset.x = (elapsed * 0.028) % 1;
      this.waterMat.normalMap.offset.y = (elapsed * 0.019) % 1;
    }
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
