import * as THREE from 'three';
import { CharacterController } from '../character/CharacterController';
import { PhysicsManager } from '../engine/PhysicsManager';
import { InteractiveVehicle } from './VehicleController';

export interface VehicleDriveInput {
  throttle: number; // -1..1 (forward/reverse)
  steer: number; // -1..1 (left/right)
  brake: boolean;
  horn: boolean;
}

/**
 * Handles active vehicle physics (Motorcycle, Bicycle, Auto-Rickshaw, Tractor),
 * aligning Jangala's photographic bike-riding sprite directly onto the vehicle seat,
 * spinning wheels, emitting mud dust, and preventing building collisions.
 */
export class MotorcycleController {
  public activeVehicle: InteractiveVehicle | null = null;
  private hornCooldown = 0;
  private dustAccum = 0;

  public mount(vehicle: InteractiveVehicle, character: CharacterController): void {
    this.activeVehicle = vehicle;
    character.isRidingVehicle = true;
    character.isDancing = false;
    this.syncCharacterToSeat(character);
  }

  public dismount(character: CharacterController, physics: PhysicsManager): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.speed = 0;
    v.group.scale.set(1, 1, 1);

    // Step off neatly to the left side of the vehicle
    const offX = v.position.x + Math.cos(v.yaw) * 1.65;
    const offZ = v.position.z - Math.sin(v.yaw) * 1.65;
    const resolved = physics.resolvePlayerCollision(offX, offZ, 0.5);
    character.isRidingVehicle = false;
    character.setPosition(
      resolved.x,
      physics.getGroundHeight(resolved.x, resolved.z),
      resolved.z
    );
    character.velocity.set(0, 0, 0);
    this.activeVehicle = null;
  }

  private syncCharacterToSeat(character: CharacterController): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    const sin = Math.sin(v.yaw);
    const cos = Math.cos(v.yaw);
    const sx = v.position.x + sin * v.seatOffset.z + cos * v.seatOffset.x;
    const sz = v.position.z + cos * v.seatOffset.z - sin * v.seatOffset.x;
    const sy = v.position.y + v.seatOffset.y;
    character.position.set(sx, sy, sz);
    character.group.position.copy(character.position);
    character.yaw = v.yaw;
    character.velocity.set(sin * v.speed, 0, cos * v.speed);
  }

  public update(
    dt: number,
    input: VehicleDriveInput,
    character: CharacterController,
    physics: PhysicsManager,
    callbacks: {
      onHorn?: (type: 'bike' | 'auto' | 'bus') => void;
      onMudDust?: (x: number, y: number, z: number) => void;
      onEngineUpdate?: (active: boolean, speedRatio: number) => void;
    }
  ): { speedKmh: number } {
    const v = this.activeVehicle;
    if (!v) {
      callbacks.onEngineUpdate?.(false, 0);
      return { speedKmh: 0 };
    }

    const clampedDt = Math.min(dt, 0.05);
    this.hornCooldown = Math.max(0, this.hornCooldown - clampedDt);

    if (input.horn && this.hornCooldown <= 0) {
      this.hornCooldown = 0.45;
      callbacks.onHorn?.(v.type === 'auto' ? 'auto' : 'bike');
    }

    // Acceleration, braking & reverse
    if (input.brake) {
      v.speed = THREE.MathUtils.lerp(v.speed, 0, 1 - Math.exp(-9.5 * clampedDt));
    } else if (Math.abs(input.throttle) > 0.05) {
      const target =
        input.throttle > 0 ? input.throttle * v.maxSpeed : input.throttle * v.maxSpeed * 0.38;
      const rate = input.throttle > 0 ? v.accel : v.accel * 0.7;
      if (v.speed < target) {
        v.speed = Math.min(target, v.speed + rate * clampedDt);
      } else {
        v.speed = Math.max(target, v.speed - rate * 1.15 * clampedDt);
      }
    } else {
      // Natural rolling drag
      v.speed *= Math.exp(-2.4 * clampedDt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    // Steering proportional to forward/reverse speed
    if (Math.abs(v.speed) > 0.25 && Math.abs(input.steer) > 0.04) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const steerFactor = Math.min(1, Math.abs(v.speed) / 4.0);
      v.yaw -= input.steer * v.turnRate * steerFactor * dirSign * clampedDt;
    }

    const nextX = v.position.x + Math.sin(v.yaw) * v.speed * clampedDt;
    const nextZ = v.position.z + Math.cos(v.yaw) * v.speed * clampedDt;
    const radius =
      v.type === 'auto' || v.type === 'car' || v.type === 'tractor' ? 1.18 : 0.78;
    const resolved = physics.resolvePlayerCollision(nextX, nextZ, radius);
    if (resolved.collided) {
      v.speed *= -0.25;
    }

    v.position.x = resolved.x;
    v.position.z = resolved.z;
    v.position.y = physics.getGroundHeight(v.position.x, v.position.z);

    v.group.position.copy(v.position);
    v.group.rotation.y = v.yaw;
    // Slight motorcycle lean into turns
    if (v.type === 'motorcycle' || v.type === 'bicycle') {
      const targetLean = -input.steer * Math.min(1, Math.abs(v.speed) / 10) * 0.18;
      v.group.rotation.z = THREE.MathUtils.lerp(v.group.rotation.z, targetLean, 0.16);
    }

    // Rotate wheels
    const wheelSpin = v.speed * clampedDt * 2.6;
    for (const w of v.wheels) {
      w.rotation.x += wheelSpin;
    }

    // Emit mud dust trail on village dirt roads
    if (Math.abs(v.speed) > 3.2 && physics.isMudSurface(v.position.x, v.position.z)) {
      this.dustAccum += clampedDt;
      if (this.dustAccum > 0.07) {
        this.dustAccum = 0;
        callbacks.onMudDust?.(
          v.position.x - Math.sin(v.yaw) * 0.9,
          v.position.y,
          v.position.z - Math.cos(v.yaw) * 0.9
        );
      }
    }

    this.syncCharacterToSeat(character);
    const speedRatio = Math.abs(v.speed) / v.maxSpeed;
    callbacks.onEngineUpdate?.(v.type !== 'bicycle', speedRatio);

    return { speedKmh: Math.round(Math.abs(v.speed) * 3.6) };
  }
}
