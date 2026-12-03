export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface PondZone {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}

/**
 * Lightweight deterministic 2.5D collision and terrain height manager.
 * Handles AABB buildings, circular tree trunks/poles, pond shoreline boundaries,
 * world perimeter bounds, and camera line-of-sight obstacle checks.
 */
export class PhysicsManager {
  public readonly boxes: BoxCollider[] = [];
  public readonly circles: CircleCollider[] = [];
  public readonly worldLimit = 112;
  public pond: PondZone = { x: -48, z: -28, radiusX: 14, radiusZ: 11 };

  public addBox(id: string, cx: number, cz: number, w: number, d: number, height = 5): void {
    this.boxes.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      height,
    });
  }

  public addCircle(id: string, x: number, z: number, radius: number): void {
    this.circles.push({ id, x, z, radius });
  }

  public getGroundHeight(x: number, z: number): number {
    // Smooth bridge deck over the pond channel
    if (x > -39 && x < -31 && z > -31 && z < -25) {
      const t = (x - -39) / 8;
      return Math.sin(t * Math.PI) * 0.65;
    }
    // Gentle distant rolling countryside beyond main village plateau
    const dist = Math.hypot(x, z);
    if (dist > 95) {
      const edge = (dist - 95) * 0.04;
      return Math.sin(x * 0.05) * Math.cos(z * 0.05) * Math.min(2.2, edge);
    }
    return 0;
  }

  public isMudSurface(x: number, z: number): boolean {
    const onMainNS = Math.abs(x) < 5.5 && z > -75 && z < 96;
    const onMainEW = Math.abs(z) < 4.5 && x > -95 && x < 95;
    return !onMainNS && !onMainEW;
  }

  public resolvePlayerCollision(
    x: number,
    z: number,
    radius: number
  ): { x: number; z: number; collided: boolean } {
    let rx = Math.max(-this.worldLimit, Math.min(this.worldLimit, x));
    let rz = Math.max(-this.worldLimit, Math.min(this.worldLimit, z));
    let collided = rx !== x || rz !== z;

    // Resolve against AABB buildings
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Inside box: push out along shallowest axis
          const dl = Math.abs(rx - b.minX);
          const dr = Math.abs(b.maxX - rx);
          const dt = Math.abs(rz - b.minZ);
          const db = Math.abs(b.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = b.minX - radius;
          else if (m === dr) rx = b.maxX + radius;
          else if (m === dt) rz = b.minZ - radius;
          else rz = b.maxZ + radius;
        }
      }
    }

    // Resolve against circular colliders (trees, poles, banyan trunk)
    for (let i = 0; i < this.circles.length; i++) {
      const c = this.circles[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = c.radius + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 1e-6) {
        collided = true;
        const dist = Math.sqrt(distSq);
        const push = minD - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      }
    }

    // Keep player from walking into deep pond water (except on stone bridge)
    const onBridge = rx > -39.5 && rx < -30.5 && rz > -31.5 && rz < -24.5;
    if (!onBridge) {
      const px = (rx - this.pond.x) / (this.pond.radiusX + radius);
      const pz = (rz - this.pond.z) / (this.pond.radiusZ + radius);
      const eDist = Math.hypot(px, pz);
      if (eDist < 1.0 && eDist > 1e-4) {
        collided = true;
        const scale = 1.02 / eDist;
        rx = this.pond.x + (rx - this.pond.x) * scale;
        rz = this.pond.z + (rz - this.pond.z) * scale;
      }
    }

    return { x: rx, z: rz, collided };
  }

  /**
   * Prevents camera from clipping inside buildings by marching along target->camera ray.
   */
  public resolveCameraObstruction(
    targetX: number,
    targetY: number,
    targetZ: number,
    camX: number,
    camY: number,
    camZ: number
  ): { x: number; y: number; z: number } {
    const steps = 10;
    for (let s = 2; s <= steps; s++) {
      const t = s / steps;
      const px = targetX + (camX - targetX) * t;
      const py = targetY + (camY - targetY) * t;
      const pz = targetZ + (camZ - targetZ) * t;
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (
          px >= b.minX - 0.5 &&
          px <= b.maxX + 0.5 &&
          pz >= b.minZ - 0.5 &&
          pz <= b.maxZ + 0.5 &&
          py < b.height + 0.6
        ) {
          const safeT = Math.max(0.28, (s - 1.2) / steps);
          return {
            x: targetX + (camX - targetX) * safeT,
            y: Math.max(targetY + 1.8, targetY + (camY - targetY) * safeT + 0.9),
            z: targetZ + (camZ - targetZ) * safeT,
          };
        }
      }
    }
    return { x: camX, y: Math.max(1.2, camY), z: camZ };
  }
}
