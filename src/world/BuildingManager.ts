import * as THREE from 'three';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';
import { PhysicsManager } from '../engine/PhysicsManager';

export interface VillageLandmark {
  id: string;
  name: string;
  teluguName: string;
  x: number;
  z: number;
  type: 'shop' | 'landmark';
}

function makeSignboardTexture(
  teluguTitle: string,
  englishSub: string,
  bgHex: string,
  borderHex: string,
  textHex = '#fffbeb'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Weathered painted metal board sheen + subtle border aging
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px "Noto Sans Telugu", sans-serif';
  ctx.fillText(teluguTitle, 256, englishSub ? 64 : 82);

  if (englishSub) {
    ctx.fillStyle = borderHex;
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(englishSub, 256, 120);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Ultra-realistic South Indian Telugu Village Architecture Builder.
 * Replaces primitive plain boxes with modular weathered stucco & brick buildings,
 * true pitched Mangalore terracotta roofs with protruding wooden rafters & ridge tiles,
 * recessed carved wooden doors with mango-leaf toranams, metal-grille windows with
 * chajja overhangs & wooden shutters, compound walls, everyday village props
 * (clay water pots, charpai cots, handpump, tea kettles, burlap sacks),
 * and sagging 3-wire catenary electrical cables on concrete poles.
 */
export class BuildingManager {
  public readonly group = new THREE.Group();
  public readonly landmarks: VillageLandmark[] = [];

  private pbr: PBRMaterialLibrary;
  private windowEmissiveMats: THREE.MeshStandardMaterial[] = [];
  private signEmissiveMats: THREE.MeshStandardMaterial[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private lampLights: THREE.PointLight[] = [];
  private barberPoleMesh: THREE.Mesh | null = null;
  private textures: THREE.Texture[] = [];

  private terracottaTrimMat: THREE.MeshStandardMaterial;
  private clayPotMat: THREE.MeshStandardMaterial;
  private darkRecessMat: THREE.MeshStandardMaterial;
  private cableMat: THREE.MeshStandardMaterial;
  private shutterBlueMat: THREE.MeshStandardMaterial;
  private shutterGreenMat: THREE.MeshStandardMaterial;

  constructor(physics: PhysicsManager, pbr: PBRMaterialLibrary) {
    this.pbr = pbr;

    this.terracottaTrimMat = pbr.createWeatheredStuccoMaterial('#9b3622', 41);
    this.clayPotMat = new THREE.MeshStandardMaterial({
      color: 0xb65934,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.darkRecessMat = new THREE.MeshStandardMaterial({
      color: 0x16120e,
      roughness: 0.95,
    });
    this.cableMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      roughness: 0.72,
      metalness: 0.35,
    });
    this.shutterBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d5b79,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.shutterGreenMat = new THREE.MeshStandardMaterial({
      color: 0x1f6e52,
      roughness: 0.74,
      metalness: 0.05,
    });

    this.buildEntranceArch(physics);
    this.buildJangalaHouse(physics);
    this.buildTeaStall(physics);
    this.buildBusStop(physics);
    this.buildAutoStand();
    this.buildGroceryShop(physics);
    this.buildBiryaniHotel(physics);
    this.buildBarberShop(physics);
    this.buildVillageMarket(physics);
    this.buildTempleComplex(physics);
    this.buildFestivalStage(physics);
    this.buildTractorShed(physics);
    this.buildVillageHouses(physics);
    this.buildVillageStorytellingProps(physics);
    this.buildElectricPolesAndStreetlights(physics);
  }

  private createWindowMat(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x203142,
      emissive: 0xffb347,
      emissiveIntensity: 0.06,
      roughness: 0.14,
      metalness: 0.42,
    });
    this.windowEmissiveMats.push(mat);
    return mat;
  }

  /** Recessed carved teak wooden door with lintel, granite threshold step, brass handles & toranam */
  private addCarvedWoodenDoor(
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    w = 1.45,
    h = 2.35,
    withToranam = true
  ): void {
    const dg = new THREE.Group();
    dg.position.set(x, baseY, z);

    // Granite doorstep
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.42, 0.16, 0.56),
      this.pbr.graniteStoneMat
    );
    step.position.set(0, 0.08, 0.24);
    step.receiveShadow = true;

    // Outer frame posts & carved lintel
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.14, 0.22), this.pbr.carvedWoodMat);
    frameL.position.set(-w * 0.5 - 0.05, h * 0.5 + 0.06, 0.05);
    const frameR = frameL.clone();
    frameR.position.x = w * 0.5 + 0.05;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.18, 0.28), this.pbr.carvedWoodMat);
    lintel.position.set(0, h + 0.12, 0.08);
    lintel.castShadow = true;

    // Double recessed wooden door leaves with raised decorative molding panels
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), this.pbr.carvedWoodMat);
    panel.position.set(0, h * 0.5, 0.01);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.1, 0.12), this.darkRecessMat);
    seam.position.set(0, h * 0.5, 0.02);

    // Brass knockers / handles
    [-0.14, 0.14].forEach((hx) => {
      const knob = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 12), this.pbr.brassMat);
      knob.position.set(hx, h * 0.48, 0.08);
      dg.add(knob);
    });

    // Concrete door sunshade (chajja)
    const chajja = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.65, 0.1, 0.52),
      this.pbr.graniteStoneMat
    );
    chajja.position.set(0, h + 0.28, 0.22);
    chajja.rotation.x = 0.12;
    chajja.castShadow = true;

    dg.add(step, frameL, frameR, lintel, panel, seam, chajja);

    // Traditional Telugu mango-leaf & marigold toranam garland over doorway
    if (withToranam) {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d, roughness: 0.72 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68 });
      const count = 7;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const gx = t * (w - 0.15);
        const sag = Math.cos(t * Math.PI) * 0.12;
        const item = new THREE.Mesh(
          i % 2 === 0 ? new THREE.ConeGeometry(0.06, 0.18, 5) : new THREE.SphereGeometry(0.055, 7, 6),
          i % 2 === 0 ? leafMat : flowerMat
        );
        if (i % 2 === 0) item.rotation.x = Math.PI;
        item.position.set(gx, h - 0.04 - sag, 0.14);
        dg.add(item);
      }
    }

    parent.add(dg);
  }

  /** Recessed South Indian window with reflective glass, iron security grilles, wooden shutters & chajja */
  private addMetalGrilleWindow(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    winMat: THREE.MeshStandardMaterial,
    shutterMat: THREE.MeshStandardMaterial,
    w = 1.38,
    h = 1.24
  ): void {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);

    // Sill & chajja concrete sunshade overhang
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.1, 0.28), this.pbr.graniteStoneMat);
    sill.position.set(0, -h * 0.5 - 0.05, 0.08);
    const chajja = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.1, 0.46), this.pbr.graniteStoneMat);
    chajja.position.set(0, h * 0.5 + 0.1, 0.2);
    chajja.rotation.x = 0.15;
    chajja.castShadow = true;

    // Frame + reflective glass pane
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.14), this.pbr.carvedWoodMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.16), winMat);

    // Wrought-iron security bars
    for (let i = -2; i <= 2; i++) {
      const vBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, h - 0.08, 6),
        this.pbr.metalGrilleMat
      );
      vBar.position.set((i / 2.6) * (w * 0.45), 0, 0.1);
      wg.add(vBar);
    }
    [-0.25, 0.25].forEach((hy) => {
      const hBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, w - 0.08, 6),
        this.pbr.metalGrilleMat
      );
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set(0, hy * h, 0.1);
      wg.add(hBar);
    });

    // Open hinged wooden side shutters
    const shW = w * 0.44;
    const leftSh = new THREE.Mesh(new THREE.BoxGeometry(shW, h - 0.04, 0.06), shutterMat);
    leftSh.position.set(-w * 0.5 - shW * 0.45, 0, 0.12);
    leftSh.rotation.y = 0.26;
    const rightSh = new THREE.Mesh(new THREE.BoxGeometry(shW, h - 0.04, 0.06), shutterMat);
    rightSh.position.set(w * 0.5 + shW * 0.45, 0, 0.12);
    rightSh.rotation.y = -0.26;

    wg.add(sill, chajja, frame, glass, leftSh, rightSh);
    parent.add(wg);
  }

  /** Authentic double-pitched gabled Mangalore terracotta roof with gable triangles, ridge cap & wood eaves rafters */
  private addPitchedTerracottaRoof(
    parent: THREE.Object3D,
    w: number,
    d: number,
    baseY: number,
    peakH: number,
    gableWallMat: THREE.Material,
    zCenter = 0
  ): void {
    const rg = new THREE.Group();
    rg.position.set(0, baseY, zCenter);

    const overhangW = w + 1.0;
    const overhangD = d + 1.1;
    const halfD = overhangD * 0.5;
    const slopeLen = Math.hypot(halfD, peakH);
    const slopeAngle = Math.atan2(peakH, halfD);

    // Front & back pitched terracotta tiled roof slabs
    const slabGeo = new THREE.BoxGeometry(overhangW, 0.14, slopeLen);
    const frontSlope = new THREE.Mesh(slabGeo, this.pbr.roofTileMat);
    frontSlope.position.set(0, peakH * 0.5, halfD * 0.5);
    frontSlope.rotation.x = slopeAngle;
    frontSlope.castShadow = true;
    frontSlope.receiveShadow = true;

    const backSlope = new THREE.Mesh(slabGeo, this.pbr.roofTileMat);
    backSlope.position.set(0, peakH * 0.5, -halfD * 0.5);
    backSlope.rotation.x = -slopeAngle;
    backSlope.castShadow = true;
    backSlope.receiveShadow = true;

    // Terracotta ridge cap along apex
    const ridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, overhangW + 0.12, 8),
      this.terracottaTrimMat
    );
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(0, peakH + 0.06, 0);
    ridge.castShadow = true;

    // Triangular masonry gable end walls (Left & Right)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-d * 0.5, 0);
    gableShape.lineTo(d * 0.5, 0);
    gableShape.lineTo(0, peakH);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.28, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);

    const leftGable = new THREE.Mesh(gableGeo, gableWallMat);
    leftGable.position.set(-w * 0.5, 0, 0);
    leftGable.castShadow = true;
    const rightGable = new THREE.Mesh(gableGeo, gableWallMat);
    rightGable.position.set(w * 0.5 - 0.28, 0, 0);
    rightGable.castShadow = true;

    // Exposed teak wood eaves rafters underneath overhang
    const rafterCount = Math.max(4, Math.floor(w / 1.2));
    for (let i = 0; i <= rafterCount; i++) {
      const rx = -w * 0.48 + (i / rafterCount) * (w * 0.96);
      const rafter = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.12, overhangD - 0.1),
        this.pbr.carvedWoodMat
      );
      rafter.position.set(rx, -0.02, 0);
      rg.add(rafter);
    }

    rg.add(frontSlope, backSlope, ridge, leftGable, rightGable);
    parent.add(rg);
  }

  /** Sculpted terracotta water pot (కుండ / kunda) using LatheGeometry */
  private createClayPot(scale = 1): THREE.Mesh {
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.16, 0.04),
      new THREE.Vector2(0.24, 0.18),
      new THREE.Vector2(0.22, 0.34),
      new THREE.Vector2(0.12, 0.44),
      new THREE.Vector2(0.16, 0.5),
      new THREE.Vector2(0.13, 0.51),
    ];
    const geo = new THREE.LatheGeometry(pts, 14);
    const mesh = new THREE.Mesh(geo, this.clayPotMat);
    mesh.scale.setScalar(scale);
    mesh.castShadow = true;
    return mesh;
  }

  private addSignboard(
    parent: THREE.Object3D,
    telugu: string,
    english: string,
    bg: string,
    border: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ): void {
    const tex = makeSignboardTexture(telugu, english, bg, border);
    this.textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.1,
      roughness: 0.46,
      metalness: 0.08,
    });
    this.signEmissiveMats.push(mat);

    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;

    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.12), this.pbr.metalGrilleMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    face.position.z = 0.068;
    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    backFace.position.z = -0.068;
    backFace.rotation.y = Math.PI;
    backing.castShadow = true;

    holder.add(backing, face, backFace);
    parent.add(holder);
  }

  private buildEntranceArch(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const z = 82;
    const sandstoneMat = this.pbr.createWeatheredStuccoMaterial('#dfc08d', 11);

    [-6.4, 6.4].forEach((px, idx) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.15, 2.3), this.pbr.graniteStoneMat);
      plinth.position.set(px, 0.575, z);
      plinth.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 1.9), this.terracottaTrimMat);
      band.position.set(px, 1.35, z);
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.45, 6.4, 1.45), sandstoneMat);
      col.position.set(px, 4.7, z);
      col.castShadow = true;
      col.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 2.0), this.terracottaTrimMat);
      cap.position.set(px, 8.05, z);

      // Turned brass temple kalasam finials
      const kalasamPts = [
        new THREE.Vector2(0.02, 0),
        new THREE.Vector2(0.32, 0.12),
        new THREE.Vector2(0.42, 0.42),
        new THREE.Vector2(0.18, 0.72),
        new THREE.Vector2(0.24, 0.88),
        new THREE.Vector2(0.02, 1.25),
      ];
      const finial = new THREE.Mesh(new THREE.LatheGeometry(kalasamPts, 14), this.pbr.brassMat);
      finial.position.set(px, 8.28, z);
      finial.castShadow = true;

      g.add(plinth, band, col, cap, finial);
      physics.addBox(`arch_pillar_${idx}`, px, z, 2.3, 2.3, 9.0);
    });

    // Ornate curved spanning arch lintel + central Gopuram crown
    const beam = new THREE.Mesh(new THREE.BoxGeometry(14.9, 1.85, 1.35), sandstoneMat);
    beam.position.set(0, 8.65, z);
    beam.castShadow = true;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.28, 1.65), this.terracottaTrimMat);
    cornice.position.set(0, 9.65, z);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.25, 1.5), this.terracottaTrimMat);
    crown.position.set(0, 10.3, z);
    const kalasam = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 12), this.pbr.brassMat);
    kalasam.position.set(0, 11.45, z);
    g.add(beam, cornice, crown, kalasam);

    // Strictly JANGALA branding (no forbidden subtitle!)
    this.addSignboard(g, 'స్వాగతం • జంగాలా', 'JANGALA', '#7c1622', '#fbbf24', 10.4, 1.55, 0, 8.65, z + 0.74, 0);
    this.addSignboard(g, 'జంగాలా గ్రామం', 'JANGALA', '#7c1622', '#fbbf24', 10.4, 1.55, 0, 8.65, z - 0.74, Math.PI);

    this.group.add(g);
    this.landmarks.push({ id: 'arch', name: 'Village Entrance Arch', teluguName: 'ఊరి ద్వారం', x: 0, z, type: 'landmark' });
  }

  private buildJangalaHouse(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = -16;
    const cz = 56;
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.PI / 2;

    const wallMat = this.pbr.createWeatheredStuccoMaterial('#ebd9b7', 21);
    const trimMat = this.pbr.createWeatheredStuccoMaterial('#166862', 22);
    const winMat = this.createWindowMat();

    // Raised granite plinth & veranda deck
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.56, 9.2), this.pbr.graniteStoneMat);
    plinth.position.y = 0.28;
    plinth.receiveShadow = true;

    const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.85, 6.4), wallMat);
    body.position.set(0, 2.48, -0.8);
    body.castShadow = true;
    body.receiveShadow = true;

    // Decorative teal plinth skirting band
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(9.72, 0.55, 6.52), trimMat);
    skirt.position.set(0, 0.82, -0.8);

    // Authentic double-pitched Mangalore terracotta roof + veranda lean-to awning
    this.addPitchedTerracottaRoof(g, 9.6, 6.4, 4.4, 2.15, wallMat, -0.8);

    const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.16, 3.1), this.pbr.roofTileMat);
    verandaRoof.position.set(0, 3.65, 3.35);
    verandaRoof.rotation.x = 0.24;
    verandaRoof.castShadow = true;

    // Turned carved teak veranda columns resting on granite bases
    [-4.3, -1.65, 1.65, 4.3].forEach((px) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), this.pbr.graniteStoneMat);
      base.position.set(px, 0.72, 4.2);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.75, 10), this.pbr.carvedWoodMat);
      col.position.set(px, 2.22, 4.2);
      col.castShadow = true;
      g.add(base, col);
    });

    // Carved wooden main door & shuttered grille windows
    this.addCarvedWoodenDoor(g, 0, 0.56, 2.42, 1.5, 2.4, true);
    this.addMetalGrilleWindow(g, -3.0, 2.38, 2.42, winMat, this.shutterGreenMat);
    this.addMetalGrilleWindow(g, 3.0, 2.38, 2.42, winMat, this.shutterGreenMat);

    // Compound front low brick wall with open gate & clay water pots on veranda
    [-3.4, 3.4].forEach((wx) => {
      const cWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.28), this.pbr.kilnBrickMat);
      cWall.position.set(wx, 0.52, 5.4);
      cWall.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.1, 0.36), this.pbr.graniteStoneMat);
      cap.position.set(wx, 1.08, 5.4);
      g.add(cWall, cap);
    });
    const pot1 = this.createClayPot(0.9);
    pot1.position.set(3.6, 0.56, 3.2);
    const pot2 = this.createClayPot(0.75);
    pot2.position.set(4.15, 0.56, 3.5);
    g.add(pot1, pot2);

    this.addSignboard(g, 'జంగాలా నివాసం', 'JANGALA HOUSE', '#0f766e', '#fde047', 4.2, 0.96, 0, 4.35, 4.45);
    g.add(plinth, body, skirt, verandaRoof);
    this.group.add(g);
    physics.addBox('jangala_house', cx, cz, 9.2, 10.6, 6.5);
    this.landmarks.push({ id: 'jangala_house', name: "Jangala's House", teluguName: 'జంగాలా ఇల్లు', x: cx + 7, z: cz, type: 'landmark' });
  }

  private buildTeaStall(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = 14;
    const cz = 44;
    g.position.set(cx, 0, cz);
    g.rotation.y = -Math.PI / 2;

    const wallMat = this.pbr.createWeatheredStuccoMaterial('#e9d27d', 31);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.32, 5.4), this.pbr.graniteStoneMat);
    floor.position.y = 0.16;
    floor.receiveShadow = true;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.15, 2.8), wallMat);
    backWall.position.set(0, 1.85, -1.0);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    // Slanted corrugated galvanized tin shed roof with exposed timber purlins
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.14, 5.8), this.pbr.weatheredTinMat);
    roof.position.set(0, 3.55, 0.15);
    roof.rotation.x = 0.16;
    roof.castShadow = true;
    roof.receiveShadow = true;

    // Front wooden tea counter, brass samovar boiler, tea glass rack & wooden benches
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.92), this.pbr.carvedWoodMat);
    counter.position.set(0, 0.84, 1.25);
    counter.castShadow = true;

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.82, 14), this.pbr.brassMat);
    boiler.position.set(-1.35, 1.78, 1.25);
    boiler.castShadow = true;

    // Steel milk kettle & snack glass display case
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 12), this.pbr.chromeMat);
    kettle.position.set(-0.55, 1.5, 1.25);
    const snackCase = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.62, 0.52),
      new THREE.MeshPhysicalMaterial({ color: 0xe2f1f8, roughness: 0.15, transparent: true, opacity: 0.55 })
    );
    snackCase.position.set(1.25, 1.67, 1.25);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.68), this.pbr.carvedWoodMat);
    bench.position.set(0, 0.28, 3.25);
    bench.castShadow = true;

    [-3.15, 0, 3.15].forEach((px, idx) => {
      if (idx === 1) return;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 3.1, 8), this.pbr.carvedWoodMat);
      p.position.set(px, 1.8, 2.3);
      p.castShadow = true;
      g.add(p);
    });

    this.addSignboard(g, 'రాము టీ స్టాల్', 'RAMU SPECIAL TEA & TIFFINS', '#8f1d1d', '#fef08a', 5.8, 1.15, 0, 4.08, 2.65);

    g.add(floor, backWall, roof, counter, boiler, kettle, snackCase, bench);
    this.group.add(g);
    physics.addBox('tea_stall', cx, cz, 5.6, 6.8, 4.2);
    this.landmarks.push({ id: 'tea_stall', name: 'Ramu Tea Stall', teluguName: 'రాము టీ స్టాల్', x: cx - 5.2, z: cz, type: 'shop' });
  }

  private buildBusStop(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = -12.5;
    const cz = 36;
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.PI / 2;

    const concrete = this.pbr.createWeatheredStuccoMaterial('#cfc9be', 35);
    const blueAccent = this.pbr.createWeatheredStuccoMaterial('#1d4b8f', 36);

    const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 3.0), this.pbr.graniteStoneMat);
    base.position.y = 0.14;
    base.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.65, 0.26), concrete);
    back.position.set(0, 1.58, -1.22);
    back.castShadow = true;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.65, 2.6), concrete);
    sideL.position.set(-3.0, 1.58, 0);
    const sideR = sideL.clone();
    sideR.position.x = 3.0;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.24, 3.5), blueAccent);
    roof.position.set(0, 3.02, 0.12);
    roof.rotation.x = 0.08;
    roof.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.46, 0.65), this.pbr.graniteStoneMat);
    seat.position.set(0, 0.5, -0.55);

    this.addSignboard(g, 'బస్ స్టాప్', 'RTC BUS SHELTER', '#1e3a8a', '#facc15', 5.2, 0.85, 0, 3.52, 1.52);
    g.add(base, back, sideL, sideR, roof, seat);
    this.group.add(g);
    physics.addBox('bus_stop', cx, cz, 3.0, 6.4, 3.6);
    this.landmarks.push({ id: 'bus_stop', name: 'Village Bus Stop', teluguName: 'బస్ స్టాప్', x: cx + 4, z: cz, type: 'landmark' });
  }

  private buildAutoStand(): void {
    const g = new THREE.Group();
    const cx = 13.5;
    const cz = 29;
    g.position.set(cx, 0, cz);
    g.rotation.y = -Math.PI / 2;

    [-2.25, 2.25].forEach((px) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.4, 8), this.pbr.graniteStoneMat);
      base.position.set(px, 0.2, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 3.3, 8), this.pbr.metalGrilleMat);
      pole.position.set(px, 1.7, 0);
      pole.castShadow = true;
      g.add(base, pole);
    });
    const shade = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.1, 1.8), this.pbr.weatheredTinMat);
    shade.position.set(0, 3.45, -0.4);
    shade.rotation.x = 0.14;
    shade.castShadow = true;
    g.add(shade);

    this.addSignboard(g, 'ఆటో స్టాండ్', 'AUTO RICKSHAW STAND', '#15803d', '#fde047', 4.8, 1.0, 0, 3.15, 0.15);
    this.group.add(g);
    this.landmarks.push({ id: 'auto_stand', name: 'Auto Stand', teluguName: 'ఆటో స్టాండ్', x: cx - 3.5, z: cz, type: 'landmark' });
  }

  private buildGroceryShop(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = -15.5;
    const cz = 18;
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.PI / 2;

    const wallMat = this.pbr.createWeatheredStuccoMaterial('#ecd999', 44);
    const greenParapet = this.pbr.createWeatheredStuccoMaterial('#1c6d3b', 45);
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xb68d54, roughness: 0.96 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.35, 7.2), this.pbr.graniteStoneMat);
    plinth.position.y = 0.175;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.1, 6.4), wallMat);
    body.position.y = 2.4;
    body.castShadow = true;
    body.receiveShadow = true;

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.65, 6.7), greenParapet);
    parapet.position.y = 4.75;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.12, 2.35), this.pbr.weatheredTinMat);
    awning.position.set(0, 3.25, 4.2);
    awning.rotation.x = 0.24;
    awning.castShadow = true;

    // Rolled metal shutter shop opening + hanging spice pouches + rice burlap sacks
    const shopOpen = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.55, 0.18), this.createWindowMat());
    shopOpen.position.set(0, 1.62, 3.22);
    const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.36, 0.32), this.pbr.metalGrilleMat);
    shutterBox.position.set(0, 2.98, 3.26);

    [-2.5, -1.7, 1.8, 2.6].forEach((sx, idx) => {
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.85, 10), sackMat);
      sack.position.set(sx, 0.52, 3.72);
      sack.scale.set(1, 0.95 + (idx % 2) * 0.12, 0.92);
      sack.castShadow = true;
      g.add(sack);
    });

    this.addSignboard(g, 'శ్రీ లక్ష్మి కిరాణా', 'SRI LAKSHMI GROCERY', '#14532d', '#fde047', 6.8, 1.25, 0, 4.72, 3.56);
    g.add(plinth, body, parapet, awning, shopOpen, shutterBox);
    this.group.add(g);
    physics.addBox('grocery_shop', cx, cz, 7.0, 8.6, 5.0);
    this.landmarks.push({ id: 'grocery', name: 'Sri Lakshmi Grocery', teluguName: 'కిరాణా షాపు', x: cx + 6.0, z: cz, type: 'shop' });
  }

  private buildBiryaniHotel(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = 16;
    const cz = 14;
    g.position.set(cx, 0, cz);
    g.rotation.y = -Math.PI / 2;

    const wallMat = this.pbr.createWeatheredStuccoMaterial('#ecc29b', 51);
    const accentMat = this.pbr.createWeatheredStuccoMaterial('#8c2f14', 52);
    const winMat = this.createWindowMat();

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.38, 7.8), this.pbr.graniteStoneMat);
    plinth.position.y = 0.19;
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 6.2, 7.2), wallMat);
    body.position.y = 3.48;
    body.castShadow = true;
    body.receiveShadow = true;

    const midCornice = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.35, 7.65), accentMat);
    midCornice.position.y = 3.58;
    const topParapet = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.72, 7.65), accentMat);
    topParapet.position.y = 6.85;

    // Ground entrance door + 2nd floor shuttered restaurant windows
    this.addCarvedWoodenDoor(g, 0.6, 0.38, 3.62, 1.75, 2.45, false);
    [-2.8, 0, 2.8].forEach((wx) => {
      this.addMetalGrilleWindow(g, wx, 5.05, 3.62, winMat, this.shutterBlueMat, 1.45, 1.25);
    });

    // Iconic hammered copper Dum Biryani Handi pot outside entrance
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.92, 1.25), this.pbr.kilnBrickMat);
    counter.position.set(-2.6, 0.65, 4.35);
    counter.castShadow = true;
    const handi = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), this.pbr.brassMat);
    handi.scale.set(1.12, 0.82, 1.12);
    handi.position.set(-2.6, 1.45, 4.35);
    handi.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.14, 14), this.pbr.brassMat);
    lid.position.set(-2.6, 1.9, 4.35);

    this.addSignboard(g, 'నవాబ్ బిర్యానీ హోటల్', 'NAWAB DUM BIRYANI HOTEL', '#7c2d12', '#fbbf24', 7.8, 1.35, 0, 3.92, 3.95);
    g.add(plinth, body, midCornice, topParapet, counter, handi, lid);
    this.group.add(g);
    physics.addBox('biryani_hotel', cx, cz, 8.0, 9.6, 7.0);
    this.landmarks.push({ id: 'biryani', name: 'Nawab Biryani Hotel', teluguName: 'బిర్యానీ హోటల్', x: cx - 6.4, z: cz, type: 'shop' });
  }

  private buildBarberShop(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = -15;
    const cz = -16;
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.PI / 2;

    const wallMat = this.pbr.createWeatheredStuccoMaterial('#cbe3f0', 61);
    const trimMat = this.pbr.createWeatheredStuccoMaterial('#16689c', 62);
    const winMat = this.createWindowMat();

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.3, 5.8), this.pbr.graniteStoneMat);
    plinth.position.y = 0.15;
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.55, 5.4), wallMat);
    body.position.y = 2.05;
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.45, 5.9), trimMat);
    roof.position.y = 4.0;

    this.addCarvedWoodenDoor(g, -1.5, 0.3, 2.72, 1.15, 2.2, false);
    this.addMetalGrilleWindow(g, 1.05, 1.95, 2.72, winMat, this.shutterBlueMat, 1.85, 1.35);

    // Classic spinning barber pole
    const poleTexC = document.createElement('canvas');
    poleTexC.width = 64;
    poleTexC.height = 128;
    const pctx = poleTexC.getContext('2d')!;
    pctx.fillStyle = '#ffffff';
    pctx.fillRect(0, 0, 64, 128);
    pctx.strokeStyle = '#dc2626';
    pctx.lineWidth = 14;
    pctx.beginPath();
    pctx.moveTo(-20, 0);
    pctx.lineTo(84, 104);
    pctx.stroke();
    pctx.strokeStyle = '#2563eb';
    pctx.beginPath();
    pctx.moveTo(-20, 44);
    pctx.lineTo(84, 148);
    pctx.stroke();
    const poleTex = new THREE.CanvasTexture(poleTexC);
    poleTex.colorSpace = THREE.SRGBColorSpace;
    poleTex.wrapS = THREE.RepeatWrapping;
    poleTex.wrapT = THREE.RepeatWrapping;
    this.textures.push(poleTex);

    this.barberPoleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 1.25, 14),
      new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.2, metalness: 0.2 })
    );
    this.barberPoleMesh.position.set(2.65, 2.0, 2.95);

    this.addSignboard(g, 'రాజా సెలూన్', 'RAJA HAIR SALOON', '#0369a1', '#f8fafc', 5.4, 1.0, 0, 4.45, 3.02);
    g.add(plinth, body, roof, this.barberPoleMesh);
    this.group.add(g);
    physics.addBox('barber_shop', cx, cz, 5.8, 6.4, 4.5);
    this.landmarks.push({ id: 'barber', name: 'Raja Barber Shop', teluguName: 'రాజా సెలూన్', x: cx + 5.2, z: cz, type: 'shop' });
  }

  private buildVillageMarket(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = 28;
    const cz = -24;
    const awningColors = ['#b92822', '#c88c1a', '#1d753b', '#c65018'];
    const produceColors = [0xdc2626, 0xeab308, 0x16a34a, 0xea580c];

    for (let i = 0; i < 4; i++) {
      const sx = cx + (i % 2 === 0 ? -5.5 : 5.5);
      const sz = cz + (i < 2 ? -5.0 : 5.0);
      const stall = new THREE.Group();
      stall.position.set(sx, 0, sz);

      const table = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 2.2), this.pbr.carvedWoodMat);
      table.position.y = 0.45;
      table.castShadow = true;
      table.receiveShadow = true;

      const canopyMat = this.pbr.createWeatheredStuccoMaterial(awningColors[i], 70 + i);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.14, 2.9), canopyMat);
      canopy.position.y = 2.82;
      canopy.rotation.x = 0.15;
      canopy.castShadow = true;

      for (let b = -1; b <= 1; b++) {
        const basket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.34, 0.34, 12),
          new THREE.MeshStandardMaterial({ color: 0x8b673c, roughness: 0.92 })
        );
        basket.position.set(b * 1.18, 1.05, 0);
        const mound = new THREE.Mesh(
          new THREE.SphereGeometry(0.38, 10, 8),
          new THREE.MeshStandardMaterial({ color: produceColors[(i + b + 4) % 4], roughness: 0.68 })
        );
        mound.scale.set(1, 0.52, 1);
        mound.position.set(b * 1.18, 1.2, 0);
        stall.add(basket, mound);
      }

      [-2.0, 2.0].forEach((px) => {
        [-1.0, 1.0].forEach((pz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 2.8, 8), this.pbr.carvedWoodMat);
          post.position.set(px, 1.4, pz);
          post.castShadow = true;
          stall.add(post);
        });
      });

      g.add(stall);
      physics.addBox(`market_stall_${i}`, sx, sz, 4.4, 2.6, 3.0);
    }

    const signPost = new THREE.Group();
    signPost.position.set(cx - 11, 0, cz);
    signPost.rotation.y = Math.PI / 2;
    this.addSignboard(signPost, 'గ్రామ సంత బజార్', 'VILLAGE MARKET', '#9a3412', '#fef08a', 5.8, 1.1, 0, 3.85, 0);
    g.add(signPost);

    this.group.add(g);
    this.landmarks.push({ id: 'market', name: 'Village Market', teluguName: 'సంత బజార్', x: cx, z: cz, type: 'shop' });
  }

  private buildTempleComplex(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = 0;
    const cz = -68;
    g.position.set(cx, 0, cz);

    const sandstone = this.pbr.createWeatheredStuccoMaterial('#dfbe8c', 81);
    const terracotta = this.terracottaTrimMat;
    const whiteStripe = this.pbr.createWeatheredStuccoMaterial('#efeae0', 82);

    // Stepped granite Mandapam base + front entrance steps
    const base = new THREE.Mesh(new THREE.BoxGeometry(16.4, 1.05, 14.4), this.pbr.graniteStoneMat);
    base.position.y = 0.525;
    base.receiveShadow = true;
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 0.7), this.pbr.graniteStoneMat);
      step.position.set(0, 0.17 + s * 0.32, 7.6 - s * 0.45);
      step.receiveShadow = true;
      g.add(step);
    }

    // Sanctum hall with red & white Dravidian temple stripes + carved front Mandapam columns
    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.5, 9.6), whiteStripe);
    sanctum.position.set(0, 3.25, -1.2);
    sanctum.castShadow = true;
    sanctum.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.35, 0.5, 9.75), terracotta);
    stripe.position.set(0, 1.75, -1.2);
    const stripe2 = stripe.clone();
    stripe2.position.y = 5.0;

    [-4.2, -1.8, 1.8, 4.2].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 3.9, 0.48), sandstone);
      pillar.position.set(px, 2.95, 5.2);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 0.75), terracotta);
      cap.position.set(px, 4.85, 5.2);
      g.add(pillar, cap);
    });
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.36, 3.8), sandstone);
    porchRoof.position.set(0, 5.15, 4.4);
    porchRoof.castShadow = true;
    g.add(porchRoof);

    this.addCarvedWoodenDoor(g, 0, 1.05, 3.65, 1.8, 2.7, true);

    // Stepped Dravidian Gopuram tower with cornice eaves + 3 golden brass kalasams
    const tiers = [
      { w: 7.6, h: 1.9, d: 5.8, y: 6.4, mat: sandstone },
      { w: 6.0, h: 1.7, d: 4.6, y: 8.2, mat: terracotta },
      { w: 4.4, h: 1.5, d: 3.5, y: 9.8, mat: sandstone },
      { w: 3.0, h: 1.2, d: 2.5, y: 11.1, mat: terracotta },
    ];
    tiers.forEach((t) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), t.mat);
      m.position.set(0, t.y, -1.2);
      m.castShadow = true;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.55, 0.22, t.d + 0.55), sandstone);
      ledge.position.set(0, t.y + t.h * 0.5, -1.2);
      g.add(m, ledge);
    });

    [-0.95, 0, 0.95].forEach((kx) => {
      const kalasam = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 12), this.pbr.brassMat);
      kalasam.position.set(kx, 12.25, -1.2);
      g.add(kalasam);
    });

    // Golden Dhwajastambham (flagstaff) + compound boundary wall
    const flagstaff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 8.8, 12), this.pbr.brassMat);
    flagstaff.position.set(0, 4.9, 8.6);
    flagstaff.castShadow = true;
    const flagBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.5), sandstone);
    flagBase.position.set(0, 0.575, 8.6);

    const diyaMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.45,
    });
    this.lampBulbMats.push(diyaMat);
    [-3.2, 3.2].forEach((dx) => {
      const diya = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), diyaMat);
      diya.position.set(dx, 2.35, 5.4);
      g.add(diya);
    });

    this.addSignboard(g, 'శ్రీ సీతారామాలయం', 'SRI RAMALAYAM TEMPLE', '#9a3412', '#fef08a', 6.8, 1.15, 0, 5.75, 6.35);

    g.add(base, sanctum, stripe, stripe2, flagstaff, flagBase);
    this.group.add(g);
    physics.addBox('temple_sanctum', cx, cz - 1, 15.5, 13.5, 12);
    physics.addCircle('temple_flagstaff', cx, cz + 8.6, 0.9);
    this.landmarks.push({ id: 'temple', name: 'Sri Ramalayam Temple', teluguName: 'శ్రీ రామాలయం', x: cx, z: cz + 11.5, type: 'landmark' });
  }

  private buildFestivalStage(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = -54;
    const cz = 44;
    g.position.set(cx, 0, cz);

    const stageMat = this.pbr.createWeatheredStuccoMaterial('#8a1e1c', 91);
    const goldCurtain = this.pbr.createWeatheredStuccoMaterial('#d98d1a', 92);
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x1c2129, roughness: 0.55, metalness: 0.35 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.05, 5.6), this.pbr.graniteStoneMat);
    deck.position.set(0, 0.525, -13);
    deck.castShadow = true;
    deck.receiveShadow = true;

    const backdrop = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.6, 0.35), goldCurtain);
    backdrop.position.set(0, 3.35, -15.4);
    backdrop.castShadow = true;

    [-5.6, 5.6].forEach((px) => {
      [-10.6, -15.4].forEach((pz) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 10), this.pbr.brassMat);
        p.position.set(px, 3.05, pz);
        g.add(p);
      });
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.25, 6.4), stageMat);
    canopy.position.set(0, 5.7, -13);
    canopy.castShadow = true;
    g.add(canopy);

    [-5.0, 5.0].forEach((sx) => {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.9), speakerMat);
      spk.position.set(sx, 2.0, -11.2);
      spk.castShadow = true;
      g.add(spk);
    });

    this.addSignboard(g, 'ఊరి జాతర వేదిక', 'VILLAGE FESTIVAL GROUND', '#7c1622', '#fde047', 8.4, 1.35, 0, 5.95, -9.85);
    g.add(deck, backdrop);
    this.group.add(g);
    physics.addBox('festival_stage', cx, cz - 13, 12.2, 5.8, 5.8);
    this.landmarks.push({ id: 'festival', name: 'Festival Ground', teluguName: 'జాతర మైదానం', x: cx, z: cz, type: 'landmark' });
  }

  private buildTractorShed(physics: PhysicsManager): void {
    const g = new THREE.Group();
    const cx = 46;
    const cz = -56;
    g.position.set(cx, 0, cz);

    const hayMat = this.pbr.createWeatheredStuccoMaterial('#c99a44', 95);
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 7.8), this.pbr.weatheredTinMat);
    shedRoof.position.y = 4.15;
    shedRoof.rotation.z = 0.09;
    shedRoof.castShadow = true;
    g.add(shedRoof);

    [-4.8, 0, 4.8].forEach((px) => {
      [-3.2, 3.2].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.15, 8), this.pbr.carvedWoodMat);
        post.position.set(px, 2.075, pz);
        post.castShadow = true;
        g.add(post);
      });
    });

    // Sculpted conical paddy straw haystacks (గడ్డివాము)
    [
      [8.5, 2.2],
      [11.2, -1.8],
    ].forEach(([hx, hz]) => {
      const pts = [
        new THREE.Vector2(0.05, 0),
        new THREE.Vector2(2.3, 0.05),
        new THREE.Vector2(2.15, 1.85),
        new THREE.Vector2(1.4, 3.0),
        new THREE.Vector2(0.08, 4.25),
      ];
      const hay = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), hayMat);
      hay.position.set(hx, 0, hz);
      hay.castShadow = true;
      hay.receiveShadow = true;
      g.add(hay);
      physics.addCircle(`haystack_${hx}`, cx + hx, cz + hz, 2.3);
    });

    this.group.add(g);
    this.landmarks.push({ id: 'tractor_yard', name: 'Tractor Parking Yard', teluguName: 'ట్రాక్టర్ యార్డ్', x: cx, z: cz + 6, type: 'landmark' });
    this.landmarks.push({ id: 'cricket', name: 'Village Cricket Ground', teluguName: 'క్రికెట్ మైదానం', x: 58, z: 42, type: 'landmark' });
    this.landmarks.push({ id: 'pond', name: 'Village Pond & Bridge', teluguName: 'ఊరి చెరువు', x: -35, z: -28, type: 'landmark' });
  }

  private buildVillageHouses(physics: PhysicsManager): void {
    const houses: Array<{
      x: number;
      z: number;
      rotY: number;
      color: string;
      modern: boolean;
      w: number;
      d: number;
    }> = [
      { x: 18, z: 62, rotY: -Math.PI / 2, color: '#ecdab2', modern: false, w: 8.2, d: 6.4 },
      { x: -19, z: -36, rotY: Math.PI / 2, color: '#c4dfd0', modern: true, w: 8.6, d: 7.0 },
      { x: 18, z: -42, rotY: -Math.PI / 2, color: '#e8c9c5', modern: true, w: 8.0, d: 6.6 },
      { x: -32, z: 16, rotY: 0, color: '#ead89c', modern: false, w: 7.6, d: 6.0 },
      { x: -46, z: 16, rotY: 0, color: '#c8dbe8', modern: true, w: 8.4, d: 6.4 },
      { x: 34, z: 16, rotY: 0, color: '#ebd0b3', modern: false, w: 7.8, d: 6.2 },
      { x: -34, z: 64, rotY: 0, color: '#e5ced9', modern: false, w: 7.6, d: 6.0 },
      { x: 34, z: 64, rotY: 0, color: '#cde2cb', modern: true, w: 8.2, d: 6.2 },
    ];

    houses.forEach((h, idx) => {
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);
      g.rotation.y = h.rotY;

      const wallMat = this.pbr.createWeatheredStuccoMaterial(h.color, 110 + idx);
      const winMat = this.createWindowMat();
      const bodyH = h.modern ? 4.4 : 3.35;

      // Raised granite foundation plinth
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(h.w + 0.55, 0.42, h.d + 0.55),
        this.pbr.graniteStoneMat
      );
      plinth.position.y = 0.21;
      plinth.receiveShadow = true;

      const body = new THREE.Mesh(new THREE.BoxGeometry(h.w, bodyH, h.d), wallMat);
      body.position.y = 0.42 + bodyH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(plinth, body);

      if (h.modern) {
        // Modern South Indian RCC cement house: projecting cornice, baluster parapet, stair room & rooftop Syntex tank
        const cornice = new THREE.Mesh(
          new THREE.BoxGeometry(h.w + 0.65, 0.2, h.d + 0.65),
          this.pbr.graniteStoneMat
        );
        cornice.position.y = 0.42 + bodyH + 0.08;
        const parapetMat = this.pbr.createWeatheredStuccoMaterial(
          idx % 2 === 0 ? '#186a62' : '#9a3b26',
          130 + idx
        );
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(h.w + 0.25, 0.78, h.d + 0.25),
          parapetMat
        );
        parapet.position.y = 0.42 + bodyH + 0.56;
        parapet.castShadow = true;

        // Rooftop black HDPE water tank + pipe stand
        const tank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.56, 1.08, 14),
          new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.48, metalness: 0.12 })
        );
        tank.position.set(h.w * 0.24, 0.42 + bodyH + 1.38, -h.d * 0.2);
        tank.castShadow = true;
        g.add(cornice, parapet, tank);
      } else {
        // Traditional Telugu tiled-roof house with gabled Mangalore terracotta roof + front veranda porch
        this.addPitchedTerracottaRoof(g, h.w, h.d, 0.42 + bodyH, 1.85, wallMat, 0);

        const porchRoof = new THREE.Mesh(
          new THREE.BoxGeometry(h.w + 0.3, 0.14, 1.85),
          this.pbr.roofTileMat
        );
        porchRoof.position.set(0, 0.42 + bodyH - 0.55, h.d * 0.5 + 0.85);
        porchRoof.rotation.x = 0.24;
        porchRoof.castShadow = true;
        g.add(porchRoof);

        [-h.w * 0.42, h.w * 0.42].forEach((px) => {
          const p = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.1, bodyH - 0.8, 8),
            this.pbr.carvedWoodMat
          );
          p.position.set(px, 0.42 + (bodyH - 0.8) * 0.5, h.d * 0.5 + 1.55);
          p.castShadow = true;
          g.add(p);
        });
      }

      // Carved wooden door, shuttered grille windows & roadside compound wall stub
      this.addCarvedWoodenDoor(g, 0, 0.42, h.d * 0.5 + 0.02, 1.32, 2.25, idx % 2 === 0);
      const shutter = idx % 2 === 0 ? this.shutterBlueMat : this.shutterGreenMat;
      this.addMetalGrilleWindow(g, -h.w * 0.3, 0.42 + 1.75, h.d * 0.5 + 0.02, winMat, shutter, 1.25, 1.15);
      this.addMetalGrilleWindow(g, h.w * 0.3, 0.42 + 1.75, h.d * 0.5 + 0.02, winMat, shutter, 1.25, 1.15);

      // Clay pot by the doorstep for authentic rural life detail
      const pot = this.createClayPot(0.75);
      pot.position.set(h.w * 0.38, 0.42, h.d * 0.5 + 0.65);
      g.add(pot);

      this.group.add(g);
      const bw = Math.abs(Math.sin(h.rotY)) > 0.5 ? h.d : h.w;
      const bd = Math.abs(Math.sin(h.rotY)) > 0.5 ? h.w : h.d;
      physics.addBox(`village_house_${idx}`, h.x, h.z, bw + 0.4, bd + 0.4, bodyH + 2.2);
    });
  }

  /** Everyday South Indian village environmental storytelling props: handpump, charpai cots, kiln-brick compound walls & kilometer milestone */
  private buildVillageStorytellingProps(physics: PhysicsManager): void {
    // 1. Cast-iron Indian Village Borewell Handpump near Tea Stall / Crossroads (9.4, 0, 38)
    const pump = new THREE.Group();
    pump.position.set(9.4, 0, 38);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.18, 12), this.pbr.graniteStoneMat);
    pad.position.y = 0.09;
    pad.receiveShadow = true;
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0x1e5c4a, roughness: 0.48, metalness: 0.62 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.15, 10), pumpMat);
    body.position.y = 0.72;
    body.castShadow = true;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), pumpMat);
    spout.rotation.z = Math.PI * 0.38;
    spout.position.set(-0.2, 0.92, 0);
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 8), this.pbr.metalGrilleMat);
    lever.rotation.z = -Math.PI * 0.3;
    lever.position.set(0.32, 1.15, 0);
    const pot = this.createClayPot(0.85);
    pot.position.set(-0.45, 0.18, 0.35);
    pump.add(pad, body, spout, lever, pot);
    this.group.add(pump);
    physics.addCircle('village_handpump', 9.4, 38, 0.9);

    // 2. Woven Rope Charpai (మంచం) outside Jangala's House & Banyan Tree
    const addCharpai = (x: number, z: number, rotY: number) => {
      const cot = new THREE.Group();
      cot.position.set(x, 0, z);
      cot.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.0), this.pbr.carvedWoodMat);
      frame.position.y = 0.48;
      frame.castShadow = true;
      const weave = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 0.06, 0.86),
        new THREE.MeshStandardMaterial({ color: 0xc29e68, roughness: 0.94 })
      );
      weave.position.y = 0.51;
      [-0.86, 0.86].forEach((lx) => {
        [-0.42, 0.42].forEach((lz) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.5, 8), this.pbr.carvedWoodMat);
          leg.position.set(lx, 0.25, lz);
          cot.add(leg);
        });
      });
      cot.add(frame, weave);
      this.group.add(cot);
    };
    addCharpai(-9.4, 52.5, 0.12);
    addCharpai(-18.5, -5.5, -0.45);

    // 3. Highway Kilometer Milestone by Village Arch (6.6, 0, 77)
    const mileGroup = new THREE.Group();
    mileGroup.position.set(6.6, 0, 77);
    const mileBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.72, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.85 })
    );
    mileBase.position.y = 0.36;
    const mileTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.225, 0.225, 0.24, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 })
    );
    mileTop.rotation.x = Math.PI / 2;
    mileTop.rotation.z = Math.PI / 2;
    mileTop.position.y = 0.72;
    mileGroup.add(mileBase, mileTop);
    this.group.add(mileGroup);
  }

  private buildElectricPolesAndStreetlights(physics: PhysicsManager): void {
    const polePositions: Array<[number, number, boolean]> = [
      [6.4, 68, true],
      [-6.4, 52, false],
      [6.4, 34, true],
      [-6.4, 14, false],
      [6.4, -10, true],
      [-6.4, -30, false],
      [6.4, -50, true],
      [-26, 6.2, true],
      [26, 6.2, false],
    ];

    const poleMat = this.pbr.createWeatheredStuccoMaterial('#8d867e', 150);
    const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x7c3f26, roughness: 0.28, metalness: 0.1 });
    const prevPoleTop: THREE.Vector3[] = [];

    polePositions.forEach(([px, pz, hasLight], idx) => {
      // Tapered precast concrete Indian utility pole
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 7.8, 8), poleMat);
      pole.position.set(px, 3.9, pz);
      pole.castShadow = true;

      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.11), this.pbr.metalGrilleMat);
      crossbar.position.set(px, 7.35, pz);

      // 3 ceramic porcelain pin insulators along crossbar
      [-0.72, 0, 0.72].forEach((ix) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.14, 8), insulatorMat);
        ins.position.set(px + ix, 7.46, pz);
        this.group.add(ins);
      });

      const dir = px > 0 ? -1 : 1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.07), this.pbr.metalGrilleMat);
      arm.position.set(px + dir * 0.72, 6.65, pz);
      arm.rotation.z = dir * 0.14;

      // Cobra-head LED streetlight housing + glowing lens
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.22), this.pbr.metalGrilleMat);
      hood.position.set(px + dir * 1.42, 6.76, pz);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xffb703,
        emissiveIntensity: 0.12,
      });
      this.lampBulbMats.push(bulbMat);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.16), bulbMat);
      bulb.position.set(px + dir * 1.42, 6.68, pz);

      this.group.add(pole, crossbar, arm, hood, bulb);
      physics.addCircle(`electric_pole_${idx}`, px, pz, 0.25);

      if (hasLight && this.lampLights.length < 5) {
        const pl = new THREE.PointLight(0xffb74d, 0, 26, 1.7);
        pl.position.set(px + dir * 1.42, 6.2, pz);
        this.group.add(pl);
        this.lampLights.push(pl);
      }

      // Realistic 3D sagging catenary electrical cables using TubeGeometry
      if (idx > 0 && idx < 7) {
        const prev = prevPoleTop[idx - 1];
        const curr = new THREE.Vector3(px, 7.45, pz);
        [-0.55, 0.55].forEach((wireOff) => {
          const p0 = prev.clone().add(new THREE.Vector3(wireOff, 0, 0));
          const p1 = curr.clone().add(new THREE.Vector3(wireOff, 0, 0));
          const mid = p0.clone().lerp(p1, 0.5);
          mid.y -= 0.95;
          const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
          const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.022, 4, false);
          const cable = new THREE.Mesh(tubeGeo, this.cableMat);
          this.group.add(cable);
        });
      }
      prevPoleTop.push(new THREE.Vector3(px, 7.45, pz));
    });
  }

  public update(dt: number, nightFactor: number): void {
    if (this.barberPoleMesh) {
      this.barberPoleMesh.rotation.y += dt * 2.4;
    }

    const winIntensity = 0.05 + nightFactor * 1.45;
    for (let i = 0; i < this.windowEmissiveMats.length; i++) {
      this.windowEmissiveMats[i].emissiveIntensity = winIntensity;
    }
    const signIntensity = 0.1 + nightFactor * 0.95;
    for (let i = 0; i < this.signEmissiveMats.length; i++) {
      this.signEmissiveMats[i].emissiveIntensity = signIntensity;
    }
    const bulbIntensity = 0.1 + nightFactor * 2.8;
    for (let i = 0; i < this.lampBulbMats.length; i++) {
      this.lampBulbMats[i].emissiveIntensity = bulbIntensity;
    }
    const lightPower = nightFactor > 0.25 ? (nightFactor - 0.25) * 32 : 0;
    for (let i = 0; i < this.lampLights.length; i++) {
      this.lampLights[i].intensity = lightPower;
    }
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
