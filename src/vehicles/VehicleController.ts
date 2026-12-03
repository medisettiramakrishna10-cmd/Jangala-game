import * as THREE from 'three';
import { assetLoaderManager } from '../assets/AssetLoaderManager';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';

export type VehicleType = 'motorcycle' | 'bicycle' | 'auto' | 'tractor' | 'bus' | 'car';

export interface InteractiveVehicle {
  id: string;
  assetId: string;
  type: VehicleType;
  displayName: string;
  teluguName: string;
  rideable: boolean;
  group: THREE.Group;
  visualRoot: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  speed: number; // m/s
  maxSpeed: number;
  accel: number;
  turnRate: number;
  seatOffset: THREE.Vector3;
  headlightBeam: THREE.Mesh | null;
  wheels: THREE.Object3D[];
  isUnlockedByDefault: boolean;
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;

function getVehicleContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 8, 6, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 8, 6, 0.36)');
  grad.addColorStop(1, 'rgba(10, 8, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedContactShadowTex = tex;
  return tex;
}

function createContactShadow(width: number, length: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getVehicleContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

function createNumberPlate(text: string, commercialYellow = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = commercialYellow ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 6, 22, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 17, 46);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 142, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12), mat);
}

function createBusDestinationBoard(text: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#171717';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x3b2a04,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.32), mat);
}

function makeAutoPaint(hex: number, roughness = 0.26, metalness = 0.32): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness,
    metalness,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });
}

function makeAutomotiveGlass(opacity = 0.72): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity,
  });
}

function buildSpokedWheel(
  radius: number,
  tube: number,
  pbr: PBRMaterialLibrary,
  spokeCount = 6
): THREE.Group {
  const wg = new THREE.Group();
  const tireGeo = new THREE.TorusGeometry(radius - tube * 0.5, tube, 12, 24);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, pbr.tireRubberMat);
  tire.castShadow = true;

  const rimGeo = new THREE.TorusGeometry(radius - tube * 1.15, tube * 0.32, 8, 22);
  rimGeo.rotateY(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, pbr.chromeMat);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, tube * 1.6, 12).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  wg.add(tire, rim, hub);

  const spokeGeo = new THREE.CylinderGeometry(0.008, 0.008, (radius - tube) * 1.85, 5);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, pbr.chromeMat);
    spoke.rotation.x = (i / spokeCount) * Math.PI;
    wg.add(spoke);
  }
  return wg;
}

function buildAlloyCarWheel(radius: number, width: number, pbr: PBRMaterialLibrary): THREE.Group {
  const wg = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, pbr.tireRubberMat);
  tire.castShadow = true;

  const rimOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.015, 16).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  const darkInner = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.022, 12).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6, metalness: 0.5 })
  );
  wg.add(tire, rimOuter, darkInner);

  // 5-spoke star alloy pattern
  const spokeGeo = new THREE.BoxGeometry(width + 0.028, radius * 1.15, 0.045);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, pbr.chromeMat);
    sp.rotation.x = (i / 5) * Math.PI;
    wg.add(sp);
  }
  return wg;
}

function buildHeadlightBeam(radius: number, length: number): THREE.Mesh {
  const beamGeo = new THREE.ConeGeometry(radius, length, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, length * 0.5);
  return new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
}

/**
 * 1. Royal Indian Village Motorcycle (Classic Bullet-inspired teardrop tank, finned engine,
 *    twin telescopic forks, swept chrome silencer, curved fenders, mirrors & spoked wheels)
 */
function buildMotorcycleMesh(pbr: PBRMaterialLibrary): {
  group: THREE.Group;
  visualRoot: THREE.Group;
  wheels: THREE.Object3D[];
  beam: THREE.Mesh;
} {
  const g = new THREE.Group();
  const visualRoot = new THREE.Group();
  g.add(visualRoot);
  const wheels: THREE.Object3D[] = [];

  const redPaint = makeAutoPaint(0x9f1218, 0.22, 0.42);
  const goldStripe = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 });
  const matteBlack = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.25 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2c1d16, roughness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  // Ground contact shadow
  visualRoot.add(createContactShadow(1.2, 2.55));

  // Front & rear spoked wheels
  [-0.78, 0.78].forEach((wz) => {
    const w = buildSpokedWheel(0.4, 0.09, pbr, 8);
    w.position.set(0, 0.4, wz);
    visualRoot.add(w);
    wheels.push(w);
  });

  // Curved steel mudguards (front & rear)
  const fenderGeo = new THREE.TorusGeometry(0.45, 0.075, 8, 18, Math.PI * 0.62);
  fenderGeo.rotateY(Math.PI / 2);
  const frontFender = new THREE.Mesh(fenderGeo, redPaint);
  frontFender.position.set(0, 0.42, 0.78);
  frontFender.rotation.x = -0.35;
  const rearFender = new THREE.Mesh(fenderGeo, redPaint);
  rearFender.position.set(0, 0.42, -0.78);
  rearFender.rotation.x = 0.28;
  visualRoot.add(frontFender, rearFender);

  // Tubular cradle frame + finned engine block
  const crankcase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.34, 14).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  crankcase.position.set(0, 0.44, 0.0);
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.36, 12), matteBlack);
  cylinder.position.set(0, 0.68, 0.08);
  cylinder.rotation.x = 0.12;
  visualRoot.add(crankcase, cylinder);
  // Cooling fins
  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.28), pbr.chromeMat);
    fin.position.set(0, 0.56 + f * 0.055, 0.08);
    visualRoot.add(fin);
  }

  // Sculpted teardrop fuel tank (ellipsoid + gold pinstripe)
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), redPaint);
  tank.scale.set(0.92, 0.78, 1.65);
  tank.position.set(0, 0.96, 0.26);
  tank.castShadow = true;
  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), pbr.chromeMat);
  tankCap.position.set(0, 1.15, 0.32);
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.035, 0.55), goldStripe);
  stripeL.position.set(-0.21, 0.97, 0.25);
  const stripeR = stripeL.clone();
  stripeR.position.x = 0.21;
  visualRoot.add(tank, tankCap, stripeL, stripeR);

  // Side toolbox panels
  const sideBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.42), redPaint);
  sideBox.position.set(0, 0.66, -0.26);
  visualRoot.add(sideBox);

  // Contoured ribbed leather seat + rear chrome grab rail
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.78), leatherMat);
  seat.position.set(0, 0.87, -0.42);
  seat.castShadow = true;
  const grabRail = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.02, 8, 14, Math.PI),
    pbr.chromeMat
  );
  grabRail.rotation.x = Math.PI / 2;
  grabRail.position.set(0, 0.91, -0.82);
  visualRoot.add(seat, grabRail);

  // Twin telescopic front forks & twin rear chrome shock absorbers
  [-0.12, 0.12].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.94, 10), pbr.chromeMat);
    fork.position.set(fx, 0.82, 0.65);
    fork.rotation.x = -0.32;
    visualRoot.add(fork);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.46, 8), pbr.chromeMat);
    shock.position.set(fx * 1.45, 0.62, -0.62);
    shock.rotation.x = 0.35;
    visualRoot.add(shock);
  });

  // Swept handlebars, rubber grips, and twin round chrome mirrors
  const handleBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.82, 10).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  handleBar.position.set(0, 1.18, 0.5);
  visualRoot.add(handleBar);
  [-0.36, 0.36].forEach((gx) => {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.16, 8).rotateZ(Math.PI / 2),
      matteBlack
    );
    grip.position.set(gx, 1.18, 0.5);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), pbr.chromeMat);
    stem.position.set(gx * 0.85, 1.28, 0.5);
    stem.rotation.z = gx > 0 ? -0.25 : 0.25;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12).rotateX(Math.PI / 2), pbr.chromeMat);
    mirror.position.set(gx * 0.95, 1.37, 0.5);
    visualRoot.add(grip, stem, mirror);
  });

  // Chrome headlamp housing + glass lens + rear tail lamp + number plate
  const headHousing = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), pbr.chromeMat);
  headHousing.scale.set(1, 1, 1.25);
  headHousing.position.set(0, 1.04, 0.78);
  const headLens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 14), headMat);
  headLens.position.set(0, 1.04, 0.935);
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.06), tailMat);
  tailLamp.position.set(0, 0.82, -1.08);
  const plate = createNumberPlate('TS 08 JN 0001', false);
  plate.scale.setScalar(0.55);
  plate.position.set(0, 0.68, -1.1);
  plate.rotation.y = Math.PI;
  visualRoot.add(headHousing, headLens, tailLamp, plate);

  // Swept chrome exhaust pipe + silencer muffler
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 0.64, 0.22),
    new THREE.Vector3(0.24, 0.36, 0.14),
    new THREE.Vector3(0.25, 0.36, -0.92),
  ]);
  const exhaustPipe = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 12, 0.036, 8, false), pbr.chromeMat);
  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.048, 0.68, 10).rotateX(Math.PI / 2),
    pbr.chromeMat
  );
  muffler.position.set(0.25, 0.37, -0.72);
  visualRoot.add(exhaustPipe, muffler);

  const beam = buildHeadlightBeam(1.8, 8.0);
  beam.position.set(0, 0.98, 0.96);
  g.add(beam);

  return { group: g, visualRoot, wheels, beam };
}

/**
 * 2. Classic Indian Village Bicycle (Hero-style diamond steel frame, mudguards, front basket,
 *    rear steel carrier, chain guard, spoked wheels, bell & leather saddle)
 */
function buildBicycleMesh(pbr: PBRMaterialLibrary): {
  group: THREE.Group;
  visualRoot: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const g = new THREE.Group();
  const visualRoot = new THREE.Group();
  g.add(visualRoot);
  const wheels: THREE.Object3D[] = [];

  const frameMat = makeAutoPaint(0x14532d, 0.35, 0.55);
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.68, metalness: 0.3 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 });

  visualRoot.add(createContactShadow(0.75, 2.05));

  [-0.64, 0.64].forEach((wz) => {
    const w = buildSpokedWheel(0.38, 0.042, pbr, 8);
    w.position.set(0, 0.38, wz);
    visualRoot.add(w);
    wheels.push(w);
  });

  // Diamond tubular frame
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022, mat: THREE.Material = frameMat) => {
    const dist = a.distanceTo(b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dist, 8), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.castShadow = true;
    visualRoot.add(mesh);
  };

  const bb = new THREE.Vector3(0, 0.38, -0.05);
  const seatCluster = new THREE.Vector3(0, 0.88, -0.22);
  const headTop = new THREE.Vector3(0, 0.9, 0.48);
  const headBot = new THREE.Vector3(0, 0.72, 0.52);
  const rearAxle = new THREE.Vector3(0, 0.38, -0.64);
  const frontAxle = new THREE.Vector3(0, 0.38, 0.64);

  tube(seatCluster, headTop); // Top tube
  tube(bb, headBot); // Down tube
  tube(bb, seatCluster); // Seat tube
  tube(headTop, headBot, 0.026); // Head tube
  tube(bb, rearAxle, 0.016); // Chainstay
  tube(seatCluster, rearAxle, 0.016); // Seatstay
  tube(headBot, frontAxle, 0.018); // Fork

  // Chain guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.62), blackMat);
  guard.position.set(0.045, 0.38, -0.34);
  visualRoot.add(guard);

  // Rear steel luggage carrier
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.48), blackMat);
  carrier.position.set(0, 0.8, -0.64);
  visualRoot.add(carrier);
  tube(new THREE.Vector3(0.1, 0.79, -0.78), new THREE.Vector3(0.08, 0.38, -0.64), 0.012, blackMat);
  tube(new THREE.Vector3(-0.1, 0.79, -0.78), new THREE.Vector3(-0.08, 0.38, -0.64), 0.012, blackMat);

  // Front wire basket
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6, metalness: 0.55, wireframe: false })
  );
  basket.position.set(0, 0.88, 0.68);
  visualRoot.add(basket);

  // Saddle & Handlebars
  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), pbr.chromeMat);
  seatPost.position.set(0, 0.96, -0.23);
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), saddleMat);
  saddle.scale.set(0.85, 0.4, 1.35);
  saddle.position.set(0, 1.04, -0.25);
  const handleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), pbr.chromeMat);
  handleStem.position.set(0, 1.0, 0.47);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.64, 8).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  handle.position.set(0, 1.09, 0.47);
  visualRoot.add(seatPost, saddle, handleStem, handle);

  return { group: g, visualRoot, wheels };
}

/**
 * 3. Realistic Indian Auto-Rickshaw (Bajaj RE-inspired sculpted yellow front cowl,
 *    framed tilted windshield + wiper, arched ribbed canvas soft-top canopy, green lower cabin,
 *    passenger bench, chrome bumper, mirrors & 3 treaded wheels)
 */
function buildAutoRickshawMesh(pbr: PBRMaterialLibrary): {
  group: THREE.Group;
  visualRoot: THREE.Group;
  wheels: THREE.Object3D[];
  beam: THREE.Mesh;
} {
  const g = new THREE.Group();
  const visualRoot = new THREE.Group();
  g.add(visualRoot);
  const wheels: THREE.Object3D[] = [];

  const yellowPaint = makeAutoPaint(0xeab308, 0.28, 0.24);
  const greenPaint = makeAutoPaint(0x14532d, 0.34, 0.22);
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.9, metalness: 0.04 });
  const glassMat = makeAutomotiveGlass(0.55);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x8b1e1e, roughness: 0.78 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
  });

  visualRoot.add(createContactShadow(1.85, 3.1));

  // Sculpted curved front nose cowl using ExtrudeGeometry
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.52, 0.32);
  cowlShape.lineTo(0.32, 0.32);
  cowlShape.quadraticCurveTo(0.62, 0.55, 0.56, 1.12);
  cowlShape.lineTo(0.4, 1.24);
  cowlShape.lineTo(-0.48, 1.24);
  cowlShape.lineTo(-0.52, 0.32);
  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 1.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  cowlGeo.rotateY(-Math.PI / 2);
  cowlGeo.translate(0.68, 0, 1.0);
  const frontCowl = new THREE.Mesh(cowlGeo, yellowPaint);
  frontCowl.castShadow = true;
  frontCowl.receiveShadow = true;
  visualRoot.add(frontCowl);

  // Lower dark green passenger & rear engine body
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.84, 1.72), greenPaint);
  lowerBody.position.set(0, 0.72, -0.34);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;

  // Yellow waist stripe around the lower body
  const waistBand = new THREE.Mesh(new THREE.BoxGeometry(1.51, 0.14, 1.74), yellowPaint);
  waistBand.position.set(0, 1.14, -0.34);
  visualRoot.add(lowerBody, waistBand);

  // Interior passenger bench + driver seat
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.44, 0.54), seatMat);
  rearBench.position.set(0, 0.94, -0.78);
  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.44), seatMat);
  driverSeat.position.set(0, 0.9, 0.46);
  visualRoot.add(rearBench, driverSeat);

  // Framed windshield + wiper + side mirrors
  const windFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.66, 0.06), yellowPaint);
  windFrame.position.set(0, 1.54, 1.32);
  windFrame.rotation.x = -0.18;
  const windGlass = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.52, 0.075), glassMat);
  windGlass.position.set(0, 1.54, 1.32);
  windGlass.rotation.x = -0.18;
  visualRoot.add(windFrame, windGlass);

  // Arched canvas soft-top canopy with ribs
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.76, 0);
  canopyShape.quadraticCurveTo(-0.76, 0.32, 0, 0.34);
  canopyShape.quadraticCurveTo(0.76, 0.32, 0.76, 0);
  canopyShape.closePath();
  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 2.48,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  canopyGeo.translate(0, 1.84, -1.2);
  const canopy = new THREE.Mesh(canopyGeo, canvasMat);
  canopy.castShadow = true;
  visualRoot.add(canopy);

  // Canopy support pillars + rear canvas back curtain
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.84, 0.08), canvasMat);
  rearBack.position.set(0, 1.52, -1.2);
  visualRoot.add(rearBack);
  [
    [-0.69, 1.2], [0.69, 1.2], [-0.69, 0.05], [0.69, 0.05], [-0.69, -1.16], [0.69, -1.16],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 8), pbr.chromeMat);
    pillar.position.set(px, 1.48, pz);
    visualRoot.add(pillar);
  });

  // Chrome front bumper guard, central round headlamp, indicators & plates
  const bumper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 1.38, 10).rotateZ(Math.PI / 2),
    pbr.chromeMat
  );
  bumper.position.set(0, 0.42, 1.62);
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14).rotateX(Math.PI / 2), headMat);
  headlamp.position.set(0, 0.84, 1.58);
  const frontPlate = createNumberPlate('TS 09 AU 1184', true);
  frontPlate.position.set(0, 0.56, 1.62);
  const rearPlate = createNumberPlate('TS 09 AU 1184', true);
  rearPlate.position.set(0, 0.58, -1.22);
  rearPlate.rotation.y = Math.PI;
  visualRoot.add(bumper, headlamp, frontPlate, rearPlate);

  // 3 treaded wheels (1 front, 2 rear)
  [
    [0, 1.25],
    [-0.72, -0.82],
    [0.72, -0.82],
  ].forEach(([wx, wz]) => {
    const w = buildAlloyCarWheel(0.29, 0.17, pbr);
    w.position.set(wx, 0.29, wz);
    visualRoot.add(w);
    wheels.push(w);
  });

  const beam = buildHeadlightBeam(1.9, 8.2);
  beam.position.set(0, 0.8, 1.66);
  g.add(beam);

  return { group: g, visualRoot, wheels, beam };
}

/**
 * 4. Authentic Indian Agricultural Tractor (Mahindra-inspired sculpted sloped red bonnet,
 *    front mesh radiator grille, cast-iron engine block, tall exhaust stack, contoured fenders,
 *    massive deep-lugged rear tires, roll-bar canopy & steering wheel)
 */
function buildTractorMesh(pbr: PBRMaterialLibrary): {
  group: THREE.Group;
  visualRoot: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const g = new THREE.Group();
  const visualRoot = new THREE.Group();
  g.add(visualRoot);
  const wheels: THREE.Object3D[] = [];

  const redPaint = makeAutoPaint(0xb91c1c, 0.32, 0.34);
  const castIron = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.78, metalness: 0.45 });
  const rimYellow = makeAutoPaint(0xeab308, 0.38, 0.25);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.7 });

  visualRoot.add(createContactShadow(2.45, 3.65));

  // Tapered sloped engine bonnet
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.3, 0.86);
  hoodShape.lineTo(1.55, 0.86);
  hoodShape.lineTo(1.62, 1.48);
  hoodShape.quadraticCurveTo(1.56, 1.66, 1.38, 1.68);
  hoodShape.lineTo(-0.24, 1.76);
  hoodShape.lineTo(-0.3, 0.86);
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  hoodGeo.rotateY(-Math.PI / 2);
  hoodGeo.translate(0.48, 0, 0);
  const hood = new THREE.Mesh(hoodGeo, redPaint);
  hood.castShadow = true;
  hood.receiveShadow = true;
  visualRoot.add(hood);

  // Front radiator grille + twin side headlamps + front bumper weight
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.08), pbr.metalGrilleMat);
  grille.position.set(0, 1.28, 1.66);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 0.28), castIron);
  frontBumper.position.set(0, 0.74, 1.74);
  visualRoot.add(grille, frontBumper);

  [-0.56, 0.56].forEach((hx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12).rotateX(Math.PI / 2), headMat);
    lamp.position.set(hx, 1.38, 1.56);
    visualRoot.add(lamp);
  });

  // Heavy cast-iron chassis, gearbox & axles
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 2.9), castIron);
  chassis.position.set(0, 0.72, 0.15);
  chassis.castShadow = true;
  const rearAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.85, 10).rotateZ(Math.PI / 2),
    castIron
  );
  rearAxle.position.set(0, 0.82, -0.82);
  const frontAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 1.56, 8).rotateZ(Math.PI / 2),
    castIron
  );
  frontAxle.position.set(0, 0.44, 1.32);
  visualRoot.add(chassis, rearAxle, frontAxle);

  // Tall exhaust muffler stack + air intake pre-cleaner
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.32, 10), castIron);
  exhaust.position.set(0.56, 1.98, 0.86);
  const mufflerCan = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.52, 10), castIron);
  mufflerCan.position.set(0.56, 1.82, 0.86);
  visualRoot.add(exhaust, mufflerCan);

  // Driver seat, steering column, wheel, contoured rear mudguards & ROPS roll-bar
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.54), castIron);
  seat.position.set(0, 1.48, -0.85);
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), castIron);
  steerCol.position.set(0, 1.68, -0.34);
  steerCol.rotation.x = -0.45;
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 8, 16), castIron);
  steerWheel.position.set(0, 1.96, -0.5);
  steerWheel.rotation.x = Math.PI * 0.35;
  visualRoot.add(seat, steerCol, steerWheel);

  // Contoured red rear fenders over giant tractor tires
  [-0.92, 0.92].forEach((fx) => {
    const fender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.92, 0.52, 14, 1, true, -Math.PI * 0.4, Math.PI * 0.85).rotateZ(Math.PI / 2),
      redPaint
    );
    fender.position.set(fx, 0.84, -0.82);
    fender.castShadow = true;
    visualRoot.add(fender);

    // ROPS Roll-bar vertical posts
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.35, 8), castIron);
    post.position.set(fx * 0.78, 2.02, -1.06);
    visualRoot.add(post);
  });
  const rollTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.08), castIron);
  rollTop.position.set(0, 2.68, -1.06);
  visualRoot.add(rollTop);

  // Massive deep-lugged rear wheels + yellow steel dish rims
  const rearTireGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.48, 22);
  rearTireGeo.rotateZ(Math.PI / 2);
  [-0.96, 0.96].forEach((wx) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.82, -0.82);
    const tire = new THREE.Mesh(rearTireGeo, pbr.tireRubberMat);
    tire.castShadow = true;
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.51, 16).rotateZ(Math.PI / 2),
      rimYellow
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.56, 12).rotateZ(Math.PI / 2),
      castIron
    );
    wg.add(tire, dish, hub);
    // Tractor tread lugs around perimeter
    for (let l = 0; l < 14; l++) {
      const a = (l / 14) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.06, 0.09), pbr.tireRubberMat);
      lug.position.set(0, Math.cos(a) * 0.82, Math.sin(a) * 0.82);
      lug.rotation.x = a;
      wg.add(lug);
    }
    visualRoot.add(wg);
    wheels.push(wg);
  });

  // Steered front wheels
  [-0.78, 0.78].forEach((wx) => {
    const w = buildAlloyCarWheel(0.44, 0.26, pbr);
    w.position.set(wx, 0.44, 1.32);
    visualRoot.add(w);
    wheels.push(w);
  });

  const plate = createNumberPlate('AP 28 TC 4421', true);
  plate.position.set(0, 0.74, 1.89);
  visualRoot.add(plate);

  return { group: g, visualRoot, wheels };
}

/**
 * 5. Small Indian Hatchback Car (Maruti Swift / Alto inspired sculpted profile, sloped bonnet,
 *    raked windshield, tinted cabin windows, headlights/taillights, mirrors, alloy wheels)
 */
export function buildSmallIndianCarMesh(
  pbr: PBRMaterialLibrary,
  paintColor = 0xe2e8f0
): {
  group: THREE.Group;
  visualRoot: THREE.Group;
  wheels: THREE.Object3D[];
  beam: THREE.Mesh;
} {
  const g = new THREE.Group();
  const visualRoot = new THREE.Group();
  g.add(visualRoot);
  const wheels: THREE.Object3D[] = [];

  const bodyPaint = makeAutoPaint(paintColor, 0.2, 0.38);
  const glassMat = makeAutomotiveGlass(0.78);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.85,
    roughness: 0.12,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.75,
    roughness: 0.18,
  });

  visualRoot.add(createContactShadow(2.25, 4.35));

  // Sculpted side-profile hatchback chassis extruded along X
  const profile = new THREE.Shape();
  profile.moveTo(-1.82, 0.34);
  profile.lineTo(1.88, 0.34);
  profile.quadraticCurveTo(1.98, 0.42, 1.94, 0.78); // Front bumper
  profile.quadraticCurveTo(1.86, 0.96, 1.28, 1.04); // Sloped bonnet
  profile.lineTo(0.64, 1.54); // Raked windshield
  profile.quadraticCurveTo(-0.15, 1.62, -1.26, 1.52); // Roofline
  profile.lineTo(-1.78, 1.02); // Rear hatch
  profile.quadraticCurveTo(-1.92, 0.82, -1.88, 0.42);
  profile.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.62,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.translate(0.81, 0, 0);
  const chassis = new THREE.Mesh(chassisGeo, bodyPaint);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  visualRoot.add(chassis);

  // Front & rear dark bumpers + radiator grille with chrome slat
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.26, 0.24), trimMat);
  frontBumper.position.set(0, 0.44, 1.94);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 0.24), trimMat);
  rearBumper.position.set(0, 0.46, -1.86);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), trimMat);
  grille.position.set(0, 0.74, 1.98);
  const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.1), pbr.chromeMat);
  chromeBar.position.set(0, 0.76, 1.99);
  visualRoot.add(frontBumper, rearBumper, grille, chromeBar);

  // Raked front windshield, rear hatch glass, and side cabin windows
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.76), glassMat);
  frontGlass.position.set(0, 1.3, 0.99);
  frontGlass.rotation.x = -0.82;
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.64), glassMat);
  rearGlass.position.set(0, 1.28, -1.55);
  rearGlass.rotation.y = Math.PI;
  rearGlass.rotation.x = -0.78;
  visualRoot.add(frontGlass, rearGlass);

  // Side windows + B-pillar
  [-0.895, 0.895].forEach((sx) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.44), glassMat);
    win.position.set(sx, 1.28, -0.26);
    win.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.12), trimMat);
    bPillar.position.set(sx * 0.99, 1.28, -0.18);
    // Side mirror
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), bodyPaint);
    mirror.position.set(sx * 1.08, 1.08, 0.68);
    visualRoot.add(win, bPillar, mirror);
  });

  // Headlamps, taillights & plates
  [-0.64, 0.64].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), headMat);
    hl.position.set(lx, 0.78, 1.94);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.1), tailMat);
    tl.position.set(lx, 0.86, -1.86);
    visualRoot.add(hl, tl);
  });
  const frontPlate = createNumberPlate('TS 08 HB 7742', false);
  frontPlate.position.set(0, 0.48, 2.07);
  const rearPlate = createNumberPlate('TS 08 HB 7742', false);
  rearPlate.position.set(0, 0.62, -1.96);
  rearPlate.rotation.y = Math.PI;
  visualRoot.add(frontPlate, rearPlate);

  // 4 alloy wheels positioned inside wheel wells
  [
    [-0.86, 1.22], [0.86, 1.22], [-0.86, -1.18], [0.86, -1.18],
  ].forEach(([wx, wz]) => {
    const w = buildAlloyCarWheel(0.34, 0.22, pbr);
    w.position.set(wx, 0.34, wz);
    visualRoot.add(w);
    wheels.push(w);
  });

  const beam = buildHeadlightBeam(2.2, 9.5);
  beam.position.set(0, 0.74, 2.05);
  g.add(beam);

  return { group: g, visualRoot, wheels, beam };
}

/**
 * 6. Realistic Indian Village RTC Passenger Bus (rounded aerodynamic front fascia,
 *    destination display board, panoramic split windshield, individual framed passenger windows,
 *    roof luggage rack + ladder, side mirrors, bumpers, dual rear wheels)
 */
export function buildVillageBusMesh(pbr: PBRMaterialLibrary): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  beam: THREE.Mesh;
} {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const redPaint = makeAutoPaint(0xa31616, 0.34, 0.25);
  const creamPaint = makeAutoPaint(0xf5ebd6, 0.42, 0.14);
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.35 });
  const glassMat = makeAutomotiveGlass(0.76);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.9 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.8 });

  g.add(createContactShadow(3.15, 8.6));

  // Rounded streamlined bus hull (lower crimson skirt + upper cream cabin)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.32, 7.8), redPaint);
  lower.position.y = 1.12;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.48, 7.68), creamPaint);
  upper.position.y = 2.52;
  upper.castShadow = true;
  upper.receiveShadow = true;

  // Rounded aerodynamic roof cap
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.18, 7.42), creamPaint);
  roofCap.position.y = 3.32;

  // Gold-red livery stripe
  const liveryStripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.16, 7.82),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.3 })
  );
  liveryStripe.position.y = 1.78;
  g.add(lower, upper, roofCap, liveryStripe);

  // Front radiator grille, chrome bumpers, twin headlamps & taillights
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.54, 0.12), pbr.metalGrilleMat);
  frontGrille.position.set(0, 1.02, 3.9);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.24, 0.24), darkTrim);
  frontBumper.position.set(0, 0.56, 3.96);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.24, 0.22), darkTrim);
  rearBumper.position.set(0, 0.56, -3.96);
  g.add(frontGrille, frontBumper, rearBumper);

  [-0.94, 0.94].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14).rotateX(Math.PI / 2), headMat);
    hl.position.set(lx, 0.98, 3.91);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.1), tailMat);
    tl.position.set(lx, 1.02, -3.91);
    g.add(hl, tl);
  });

  // Panoramic split front windshield + wipers + destination board
  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.96, 0.1), glassMat);
  frontWin.position.set(0, 2.38, 3.84);
  const centerDiv = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 0.14), darkTrim);
  centerDiv.position.set(0, 2.38, 3.85);
  const destBoard = createBusDestinationBoard('JANGALA EXPRESS');
  destBoard.position.set(0, 3.04, 3.86);
  const plate = createNumberPlate('TS 07 Z 2190', true);
  plate.scale.setScalar(1.3);
  plate.position.set(0, 0.6, 4.1);
  g.add(frontWin, centerDiv, destBoard, plate);

  // Individual framed sliding side passenger windows (6 bays per side)
  for (let i = 0; i < 6; i++) {
    const wz = -2.85 + i * 1.1;
    [-1.24, 1.24].forEach((sx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.84, 0.92), darkTrim);
      frame.position.set(sx, 2.42, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.8), glassMat);
      pane.position.set(sx, 2.42, wz);
      g.add(frame, pane);
    });
  }

  // Rooftop luggage carrier rack + rear access ladder + tall side mirrors
  const rackRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 5.2), pbr.chromeMat);
  rackRailL.position.set(-1.02, 3.5, -0.6);
  const rackRailR = rackRailL.clone();
  rackRailR.position.x = 1.02;
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 0.08), pbr.chromeMat);
  rackBack.position.set(0, 3.5, -3.2);
  g.add(rackRailL, rackRailR, rackBack);

  [-1.36, 1.36].forEach((mx) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.12), darkTrim);
    mirror.position.set(mx, 2.36, 3.72);
    g.add(mirror);
  });

  // Heavy commercial wheels (steered front + wide dual rear)
  [
    [-1.16, 2.35, 0.32],
    [1.16, 2.35, 0.32],
    [-1.14, -2.25, 0.44],
    [1.14, -2.25, 0.44],
  ].forEach(([wx, wz, ww]) => {
    const w = buildAlloyCarWheel(0.5, ww, pbr);
    w.position.set(wx, 0.5, wz);
    g.add(w);
    wheels.push(w);
  });

  const beam = buildHeadlightBeam(2.6, 11.0);
  beam.position.set(0, 0.92, 4.02);
  g.add(beam);

  return { group: g, wheels, beam };
}

export class VehicleManager {
  public readonly group = new THREE.Group();
  public readonly vehicles: InteractiveVehicle[] = [];
  private pbr: PBRMaterialLibrary;

  constructor(pbr: PBRMaterialLibrary) {
    this.pbr = pbr;

    // 1. Jangala's Classic Red Royal Motorcycle (Mission 03 target & primary ride)
    const moto = buildMotorcycleMesh(pbr);
    const motoPos = new THREE.Vector3(24, 0, -34);
    moto.group.position.copy(motoPos);
    moto.group.rotation.y = Math.PI * 0.25;
    this.group.add(moto.group);
    this.vehicles.push({
      id: 'jangala_motorcycle',
      assetId: 'veh_motorcycle',
      type: 'motorcycle',
      displayName: "Jangala's Royal Bike",
      teluguName: 'జంగాలా బైక్',
      rideable: true,
      group: moto.group,
      visualRoot: moto.visualRoot,
      position: motoPos,
      yaw: Math.PI * 0.25,
      speed: 0,
      maxSpeed: 21.5,
      accel: 14.5,
      turnRate: 2.35,
      seatOffset: new THREE.Vector3(0, 0.24, -0.1),
      headlightBeam: moto.beam,
      wheels: moto.wheels,
      isUnlockedByDefault: false,
    });

    // 2. Village Bicycle parked right outside Jangala's house
    const bike = buildBicycleMesh(pbr);
    const bikePos = new THREE.Vector3(-8.5, 0, 56);
    bike.group.position.copy(bikePos);
    bike.group.rotation.y = Math.PI * 0.5;
    this.group.add(bike.group);
    this.vehicles.push({
      id: 'bicycle',
      assetId: 'veh_bicycle',
      type: 'bicycle',
      displayName: 'Village Bicycle',
      teluguName: 'సైకిల్',
      rideable: true,
      group: bike.group,
      visualRoot: bike.visualRoot,
      position: bikePos,
      yaw: Math.PI * 0.5,
      speed: 0,
      maxSpeed: 12.0,
      accel: 8.5,
      turnRate: 2.6,
      seatOffset: new THREE.Vector3(0, 0.25, -0.1),
      headlightBeam: null,
      wheels: bike.wheels,
      isUnlockedByDefault: true,
    });

    // 3. Auto-Rickshaw parked at Auto Stand (Mission 06 & free roam)
    const auto = buildAutoRickshawMesh(pbr);
    const autoPos = new THREE.Vector3(9.5, 0, 29);
    auto.group.position.copy(autoPos);
    auto.group.rotation.y = Math.PI;
    this.group.add(auto.group);
    this.vehicles.push({
      id: 'village_auto',
      assetId: 'veh_auto_rickshaw',
      type: 'auto',
      displayName: 'Srinu Auto-Rickshaw',
      teluguName: 'ఆటో రిక్షా',
      rideable: true,
      group: auto.group,
      visualRoot: auto.visualRoot,
      position: autoPos,
      yaw: Math.PI,
      speed: 0,
      maxSpeed: 16.5,
      accel: 10.2,
      turnRate: 2.1,
      seatOffset: new THREE.Vector3(0, 0.32, 0.2),
      headlightBeam: auto.beam,
      wheels: auto.wheels,
      isUnlockedByDefault: true,
    });

    // 4. Agricultural Tractor parked at Tractor Yard (46, -52)
    const tractor = buildTractorMesh(pbr);
    const tractorPos = new THREE.Vector3(46, 0, -52);
    tractor.group.position.copy(tractorPos);
    tractor.group.rotation.y = -Math.PI * 0.15;
    this.group.add(tractor.group);
    this.vehicles.push({
      id: 'tractor',
      assetId: 'veh_tractor',
      type: 'tractor',
      displayName: 'Village Tractor',
      teluguName: 'ట్రాక్టర్',
      rideable: true,
      group: tractor.group,
      visualRoot: tractor.visualRoot,
      position: tractorPos,
      yaw: -Math.PI * 0.15,
      speed: 0,
      maxSpeed: 11.5,
      accel: 6.5,
      turnRate: 1.65,
      seatOffset: new THREE.Vector3(0, 0.95, -0.65),
      headlightBeam: null,
      wheels: tractor.wheels,
      isUnlockedByDefault: true,
    });

    // 5. Small Indian Hatchback Car parked near Village Market Square
    const car = buildSmallIndianCarMesh(pbr, 0xe2e8f0);
    const carPos = new THREE.Vector3(-13.5, 0, -24);
    car.group.position.copy(carPos);
    car.group.rotation.y = Math.PI * 0.5;
    this.group.add(car.group);
    this.vehicles.push({
      id: 'village_car',
      assetId: 'veh_small_car',
      type: 'car',
      displayName: 'Village Hatchback',
      teluguName: 'కారు',
      rideable: true,
      group: car.group,
      visualRoot: car.visualRoot,
      position: carPos,
      yaw: Math.PI * 0.5,
      speed: 0,
      maxSpeed: 20.0,
      accel: 12.5,
      turnRate: 2.0,
      seatOffset: new THREE.Vector3(0, 0.42, 0.05),
      headlightBeam: car.beam,
      wheels: car.wheels,
      isUnlockedByDefault: true,
    });

    this.applyCustomGLBOverrides();
  }

  /** Swaps any rideable vehicle visual with a user-imported offline .glb model if present */
  public applyCustomGLBOverrides(): void {
    for (const v of this.vehicles) {
      const custom = assetLoaderManager.getCustomModelClone(v.assetId);
      const existingCustom = v.group.getObjectByName('custom_glb_override');
      if (existingCustom) {
        v.group.remove(existingCustom);
      }
      if (custom) {
        custom.name = 'custom_glb_override';
        v.visualRoot.visible = false;
        v.group.add(custom);
      } else {
        v.visualRoot.visible = true;
      }
    }
  }

  public getVehicleById(id: string): InteractiveVehicle | undefined {
    return this.vehicles.find((v) => v.id === id);
  }

  public findNearestRideable(
    pos: THREE.Vector3,
    maxDist = 4.2
  ): InteractiveVehicle | null {
    let best: InteractiveVehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (!v.rideable) continue;
      const d = Math.hypot(v.position.x - pos.x, v.position.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public updateHeadlights(nightFactor: number): void {
    const op = nightFactor > 0.3 ? (nightFactor - 0.3) * 0.36 : 0;
    for (const v of this.vehicles) {
      if (v.headlightBeam) {
        (v.headlightBeam.material as THREE.MeshBasicMaterial).opacity = op;
      }
    }
  }

  public dispose(): void {
    const sharedMats = new Set<THREE.Material>([
      this.pbr.tireRubberMat,
      this.pbr.chromeMat,
      this.pbr.metalGrilleMat,
    ]);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!sharedMats.has(m)) m.dispose();
        }
      }
    });
  }
}
