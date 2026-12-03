import * as THREE from 'three';
import { COMEDY_DIALOGUES, pickRandomCasualLine, TeluguLine } from './DialogueSystem';

export interface VillageNPC {
  id: string;
  name: string;
  teluguRole: string;
  group: THREE.Group;
  position: THREE.Vector3;
  waypoints: THREE.Vector3[];
  currentWp: number;
  speed: number;
  talkRadius: number;
  limbs: { leftLeg: THREE.Object3D; rightLeg: THREE.Object3D; leftArm: THREE.Object3D; rightArm: THREE.Object3D };
  walkPhase: number;
  isCheering: boolean;
  customLine?: TeluguLine;
}

interface VillageAnimal {
  type: 'cow' | 'goat' | 'chicken' | 'dog';
  group: THREE.Group;
  origin: THREE.Vector3;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
}

function makeNPCLabelSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(20, 14, 10, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px "Noto Sans Telugu", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.52, 1);
  sprite.position.y = 2.25;
  return sprite;
}

function buildCompositeVillager(
  shirtColor: number,
  lowerColor: number,
  skinColor: number,
  hasTurban: boolean,
  hasSaree: boolean,
  label: string
): {
  group: THREE.Group;
  limbs: VillageNPC['limbs'];
} {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
  const lowerMat = new THREE.MeshStandardMaterial({ color: lowerColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.66, 8), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;

  // Head + hair / turban
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.66;

  if (hasTurban) {
    const turban = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.065, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 })
    );
    turban.rotation.x = Math.PI / 2;
    turban.position.y = 1.74;
    g.add(turban);
  }

  // Legs (or draped Telugu saree / dhoti)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.1, 0.78, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.1, 0.78, 0);

  if (hasSaree) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.34, 0.82, 10), lowerMat);
    skirt.position.y = 0.42;
    skirt.castShadow = true;
    g.add(skirt);
  } else {
    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.76, 7);
    legGeo.translate(0, -0.38, 0);
    const ll = new THREE.Mesh(legGeo, lowerMat);
    const rl = new THREE.Mesh(legGeo, lowerMat);
    ll.castShadow = true;
    rl.castShadow = true;
    leftLeg.add(ll);
    rightLeg.add(rl);
  }

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.54, 7);
  armGeo.translate(0, -0.24, 0);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.28, 1.38, 0);
  leftArm.add(new THREE.Mesh(armGeo, shirtMat));
  const rightArm = new THREE.Group();
  rightArm.position.set(0.28, 1.38, 0);
  rightArm.add(new THREE.Mesh(armGeo, shirtMat));

  g.add(torso, head, hair, leftLeg, rightLeg, leftArm, rightArm, makeNPCLabelSprite(label));
  return { group: g, limbs: { leftLeg, rightLeg, leftArm, rightArm } };
}

function buildVillageAnimal(type: VillageAnimal['type']): THREE.Group {
  const g = new THREE.Group();
  if (type === 'cow') {
    const white = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.88 });
    const horn = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 1.3), white);
    body.position.y = 0.86;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.46), white);
    head.position.set(0, 1.08, 0.82);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), white);
    hump.position.set(0, 1.2, 0.35);
    [-0.14, 0.14].forEach((hx) => {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 6), horn);
      h.position.set(hx, 1.32, 0.86);
      g.add(h);
    });
    const legGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.62, 6);
    [[-0.22, 0.45], [0.22, 0.45], [-0.22, -0.45], [0.22, -0.45]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, white);
      leg.position.set(lx, 0.31, lz);
      g.add(leg);
    });
    g.add(body, head, hump);
  } else if (type === 'goat') {
    const brown = new THREE.MeshStandardMaterial({ color: 0x7c5434, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.72), brown);
    body.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.28), brown);
    head.position.set(0, 0.72, 0.44);
    g.add(body, head);
  } else if (type === 'dog') {
    const tan = new THREE.MeshStandardMaterial({ color: 0xb98047, roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.62), tan);
    body.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.24), tan);
    head.position.set(0, 0.5, 0.36);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.28, 5), tan);
    tail.position.set(0, 0.52, -0.34);
    tail.rotation.x = -0.7;
    g.add(body, head, tail);
  } else {
    // Village rooster / chicken
    const red = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
    const comb = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), red);
    body.scale.set(0.85, 0.9, 1.25);
    body.position.y = 0.22;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), red);
    head.position.set(0, 0.36, 0.16);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.1), comb);
    top.position.set(0, 0.45, 0.16);
    g.add(body, head, top);
  }
  return g;
}

export class NPCManager {
  public readonly group = new THREE.Group();
  public readonly npcs: VillageNPC[] = [];
  private animals: VillageAnimal[] = [];

  constructor() {
    const npcSpecs: Array<{
      id: string;
      name: string;
      teluguRole: string;
      x: number;
      z: number;
      shirt: number;
      lower: number;
      skin: number;
      turban?: boolean;
      saree?: boolean;
      waypoints?: Array<[number, number]>;
      speed?: number;
      line?: TeluguLine;
    }> = [
      {
        id: 'ramu_tea',
        name: 'Ramu (Tea Master)',
        teluguRole: 'రాము టీ మాస్టర్',
        x: 9.2,
        z: 44,
        shirt: 0xfef3c7,
        lower: 0x1d4ed8,
        skin: 0xb97a52,
        line: COMEDY_DIALOGUES.grand_entry[1],
      },
      {
        id: 'elder_banyan',
        name: 'Peddayana (Village Elder)',
        teluguRole: 'పెద్దాయన',
        x: -19,
        z: -4,
        shirt: 0xffffff,
        lower: 0xf5f5f4,
        skin: 0xa66a46,
        turban: true,
        line: COMEDY_DIALOGUES.tea_delivery_reactions[0],
      },
      {
        id: 'srinu_auto',
        name: 'Srinu (Auto Driver)',
        teluguRole: 'ఆటో శ్రీను',
        x: 11.2,
        z: 32,
        shirt: 0xd4b27a,
        lower: 0x334155,
        skin: 0xaa6f48,
        line: COMEDY_DIALOGUES.tea_delivery_reactions[1],
      },
      {
        id: 'raju_barber',
        name: 'Raju (Barber)',
        teluguRole: 'రాజా బార్బర్',
        x: -9.8,
        z: -16,
        shirt: 0x38bdf8,
        lower: 0x1e293b,
        skin: 0xb67b56,
        line: COMEDY_DIALOGUES.tea_delivery_reactions[2],
      },
      {
        id: 'lakshmi_shop',
        name: 'Lakshmi (Shopkeeper)',
        teluguRole: 'లక్ష్మి కిరాణా',
        x: -9.4,
        z: 18,
        shirt: 0xdc2626,
        lower: 0xf59e0b,
        skin: 0xbc815a,
        saree: true,
        line: COMEDY_DIALOGUES.market_madness[0],
      },
      {
        id: 'nawab_biryani',
        name: 'Nawab (Biryani Hotel)',
        teluguRole: 'నవాబ్ హోటల్',
        x: 9.6,
        z: 14,
        shirt: 0xffffff,
        lower: 0x0f172a,
        skin: 0xc28962,
        turban: true,
        line: COMEDY_DIALOGUES.biryani_start[0],
      },
      {
        id: 'ravi_cricket',
        name: 'Ravi (Cricket Captain)',
        teluguRole: 'క్రికెట్ రవి',
        x: 54,
        z: 42,
        shirt: 0x2563eb,
        lower: 0xf8fafc,
        skin: 0xb2764f,
        line: COMEDY_DIALOGUES.cricket_start[0],
      },
      {
        id: 'temple_elder',
        name: 'Temple Pujari',
        teluguRole: 'పూజారి గారు',
        x: 0,
        z: -56,
        shirt: 0xf97316,
        lower: 0xfef3c7,
        skin: 0xb9825c,
        line: COMEDY_DIALOGUES.casual_banter[2],
      },
      {
        id: 'festival_master',
        name: 'Festival Performer',
        teluguRole: 'జాతర మాస్టర్',
        x: -54,
        z: 38,
        shirt: 0xe11d48,
        lower: 0xfacc15,
        skin: 0xa96c45,
        turban: true,
        line: COMEDY_DIALOGUES.festival_dance[0],
      },
      // Roaming villagers & farmers
      {
        id: 'farmer_1',
        name: 'Farmer Subbaiah',
        teluguRole: 'రైతు సుబ్బయ్య',
        x: 42,
        z: -10,
        shirt: 0xfef08a,
        lower: 0xfafaf9,
        skin: 0x9c623d,
        turban: true,
        waypoints: [[42, -10], [42, 18], [52, 18], [52, -10]],
        speed: 1.7,
      },
      {
        id: 'pedestrian_1',
        name: 'Villager Rani',
        teluguRole: 'గ్రామస్తురాలు',
        x: -7,
        z: 40,
        shirt: 0x16a34a,
        lower: 0xec4899,
        skin: 0xbc825b,
        saree: true,
        waypoints: [[-7, 46], [-7, 4], [-22, 4], [-22, 26]],
        speed: 1.85,
      },
      {
        id: 'pedestrian_2',
        name: 'Villager Prasad',
        teluguRole: 'ప్రసాద్',
        x: 7,
        z: -6,
        shirt: 0x6366f1,
        lower: 0x475569,
        skin: 0xad714c,
        waypoints: [[7, -6], [7, -40], [22, -40], [22, -6]],
        speed: 2.0,
      },
    ];

    npcSpecs.forEach((s) => {
      const built = buildCompositeVillager(
        s.shirt,
        s.lower,
        s.skin,
        Boolean(s.turban),
        Boolean(s.saree),
        s.teluguRole
      );
      const pos = new THREE.Vector3(s.x, 0, s.z);
      built.group.position.copy(pos);
      this.group.add(built.group);

      this.npcs.push({
        id: s.id,
        name: s.name,
        teluguRole: s.teluguRole,
        group: built.group,
        position: pos,
        waypoints: (s.waypoints || []).map(([wx, wz]) => new THREE.Vector3(wx, 0, wz)),
        currentWp: 0,
        speed: s.speed || 0,
        talkRadius: 4.5,
        limbs: built.limbs,
        walkPhase: Math.random() * Math.PI * 2,
        isCheering: false,
        customLine: s.line,
      });
    });

    // Ambient Village Animals: Cows, Goats, Chickens, Dogs
    const animalDefs: Array<{ type: VillageAnimal['type']; x: number; z: number; r: number }> = [
      { type: 'cow', x: -30, z: -12, r: 4.5 },
      { type: 'cow', x: 36, z: -42, r: 5.0 },
      { type: 'goat', x: -28, z: 30, r: 3.5 },
      { type: 'goat', x: 34, z: 26, r: 3.5 },
      { type: 'chicken', x: -12, z: 62, r: 2.2 },
      { type: 'chicken', x: 20, z: 50, r: 2.4 },
      { type: 'dog', x: 6, z: 54, r: 4.0 },
    ];
    animalDefs.forEach((a) => {
      const mesh = buildVillageAnimal(a.type);
      mesh.position.set(a.x, 0, a.z);
      this.group.add(mesh);
      this.animals.push({
        type: a.type,
        group: mesh,
        origin: new THREE.Vector3(a.x, 0, a.z),
        angle: Math.random() * Math.PI * 2,
        radius: a.r,
        speed: a.type === 'cow' ? 0.25 : a.type === 'chicken' ? 0.85 : 0.48,
        phase: Math.random() * Math.PI * 2,
      });
    });
  }

  public getNPCById(id: string): VillageNPC | undefined {
    return this.npcs.find((n) => n.id === id);
  }

  public findNearestNPC(pos: THREE.Vector3, maxDist = 4.6): VillageNPC | null {
    let best: VillageNPC | null = null;
    let bestD = maxDist;
    for (const n of this.npcs) {
      const d = Math.hypot(n.position.x - pos.x, n.position.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  public getTalkLineForNPC(npc: VillageNPC): TeluguLine {
    return npc.customLine || pickRandomCasualLine();
  }

  public setAllCheering(cheering: boolean): void {
    for (const n of this.npcs) {
      n.isCheering = cheering;
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3, playerDancing: boolean): void {
    for (const n of this.npcs) {
      const distToPlayer = Math.hypot(playerPos.x - n.position.x, playerPos.z - n.position.z);

      // Simplified distance LOD for mobile performance
      n.group.visible = distToPlayer < 130;
      if (!n.group.visible) continue;

      if (n.isCheering || (playerDancing && distToPlayer < 12)) {
        // Villagers bounce and cheer when Jangala dances or celebrates!
        const jump = Math.abs(Math.sin(elapsed * 8 + n.walkPhase)) * 0.28;
        n.group.position.y = jump;
        n.limbs.leftArm.rotation.x = -2.4 + Math.sin(elapsed * 10) * 0.4;
        n.limbs.rightArm.rotation.x = -2.4 - Math.sin(elapsed * 10) * 0.4;
        n.group.rotation.y = Math.atan2(playerPos.x - n.position.x, playerPos.z - n.position.z);
        continue;
      }

      n.group.position.y = 0;

      if (n.waypoints.length >= 2 && distToPlayer > 3.6) {
        const target = n.waypoints[n.currentWp];
        const dx = target.x - n.position.x;
        const dz = target.z - n.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          n.currentWp = (n.currentWp + 1) % n.waypoints.length;
        } else {
          n.position.x += (dx / d) * n.speed * dt;
          n.position.z += (dz / d) * n.speed * dt;
          n.group.position.x = n.position.x;
          n.group.position.z = n.position.z;
          n.group.rotation.y = Math.atan2(dx, dz);

          n.walkPhase += dt * 7.5;
          const swing = Math.sin(n.walkPhase) * 0.45;
          n.limbs.leftLeg.rotation.x = swing;
          n.limbs.rightLeg.rotation.x = -swing;
          n.limbs.leftArm.rotation.x = -swing * 0.7;
          n.limbs.rightArm.rotation.x = swing * 0.7;
        }
      } else {
        // Face player gently when standing nearby
        if (distToPlayer < 9) {
          n.group.rotation.y = Math.atan2(playerPos.x - n.position.x, playerPos.z - n.position.z);
        }
        n.limbs.leftLeg.rotation.x = 0;
        n.limbs.rightLeg.rotation.x = 0;
        n.limbs.leftArm.rotation.x = Math.sin(elapsed * 2 + n.walkPhase) * 0.08;
        n.limbs.rightArm.rotation.x = -Math.sin(elapsed * 2 + n.walkPhase) * 0.08;
      }
    }

    // Update ambient village animals
    for (const a of this.animals) {
      a.angle += a.speed * dt * 0.45;
      const nx = a.origin.x + Math.cos(a.angle) * a.radius;
      const nz = a.origin.z + Math.sin(a.angle) * a.radius;
      const dx = nx - a.group.position.x;
      const dz = nz - a.group.position.z;
      a.group.position.x = nx;
      a.group.position.z = nz;
      a.group.position.y = a.type === 'chicken' ? Math.abs(Math.sin(elapsed * 8 + a.phase)) * 0.08 : 0;
      a.group.rotation.y = Math.atan2(dx, dz);
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  }
}
