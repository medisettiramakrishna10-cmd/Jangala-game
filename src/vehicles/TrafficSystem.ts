import * as THREE from 'three';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';
import { buildSmallIndianCarMesh, buildVillageBusMesh } from './VehicleController';

interface TrafficAgent {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  beam: THREE.Mesh | null;
  waypoints: THREE.Vector3[];
  currentWp: number;
  speed: number;
  type: 'bus' | 'auto';
  hornCooldown: number;
}

/**
 * Ambient South Indian village traffic system:
 * - Village RTC red-cream passenger bus cruising North-South along Main Road
 * - Local silver-blue Indian hatchback car cruising East-West along the village cross-road
 * Both yield gently to Jangala with authentic traffic horns.
 */
export class TrafficSystem {
  public readonly group = new THREE.Group();
  private agents: TrafficAgent[] = [];
  private pbr: PBRMaterialLibrary;

  constructor(pbr: PBRMaterialLibrary) {
    this.pbr = pbr;

    // 1. Village RTC red-cream bus patrolling Main Road North-South
    const bus = buildVillageBusMesh(pbr);
    const busWaypoints = [
      new THREE.Vector3(2.8, 0, 74),
      new THREE.Vector3(2.8, 0, -48),
      new THREE.Vector3(-2.8, 0, -48),
      new THREE.Vector3(-2.8, 0, 74),
    ];
    bus.group.position.copy(busWaypoints[0]);
    this.group.add(bus.group);

    this.agents.push({
      group: bus.group,
      wheels: bus.wheels,
      beam: bus.beam,
      waypoints: busWaypoints,
      currentWp: 1,
      speed: 7.2,
      type: 'bus',
      hornCooldown: 0,
    });

    // 2. Local Indian Hatchback cruising East-West along Village Cross-Road (z ≈ 19)
    const car = buildSmallIndianCarMesh(pbr, 0x3b6e8c);
    const carWaypoints = [
      new THREE.Vector3(-76, 0, 21.4),
      new THREE.Vector3(76, 0, 21.4),
      new THREE.Vector3(76, 0, 16.6),
      new THREE.Vector3(-76, 0, 16.6),
    ];
    car.group.position.copy(carWaypoints[0]);
    car.group.rotation.y = Math.PI * 0.5;
    this.group.add(car.group);

    this.agents.push({
      group: car.group,
      wheels: car.wheels,
      beam: car.beam,
      waypoints: carWaypoints,
      currentWp: 1,
      speed: 8.4,
      type: 'auto',
      hornCooldown: 0,
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    nightFactor: number,
    onTrafficHorn?: (type: 'bus' | 'auto') => void
  ): void {
    const beamOp = nightFactor > 0.3 ? (nightFactor - 0.3) * 0.38 : 0;

    for (const a of this.agents) {
      a.hornCooldown = Math.max(0, a.hornCooldown - dt);
      if (a.beam) {
        (a.beam.material as THREE.MeshBasicMaterial).opacity = beamOp;
      }

      const target = a.waypoints[a.currentWp];
      const dx = target.x - a.group.position.x;
      const dz = target.z - a.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 2.2) {
        a.currentWp = (a.currentWp + 1) % a.waypoints.length;
        continue;
      }

      // Gently yield if Jangala is right in front of the vehicle
      const distToPlayer = Math.hypot(
        playerPos.x - a.group.position.x,
        playerPos.z - a.group.position.z
      );
      if (distToPlayer < 7.8) {
        if (a.hornCooldown <= 0) {
          a.hornCooldown = 5.0;
          onTrafficHorn?.(a.type);
        }
        continue;
      }

      const step = a.speed * dt;
      a.group.position.x += (dx / dist) * step;
      a.group.position.z += (dz / dist) * step;

      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - a.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.group.rotation.y += diff * Math.min(1, dt * 4.5);

      for (const w of a.wheels) {
        w.rotation.x += step * 2.2;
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
