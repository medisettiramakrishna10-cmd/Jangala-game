import * as THREE from 'three';
import { PhysicsManager } from '../engine/PhysicsManager';
import { CameraMode } from '../store/SaveSystem';

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

/**
 * 2.5D-optimized Camera Controller tailored for a photographic human character:
 * - third_person: Constrained elevated 2.5D follow camera (prevents disorienting 360° spin & flat top-down foreshortening)
 * - isometric: Classic elevated village diorama view with consistent character scale
 * - comedy_front: Dedicated Front-Facing Character Inspection Mode framing Jangala head-to-toe clearly
 * - vehicle: Responsive motorcycle/auto chase camera with speed FOV widening
 * - cinematic: Smooth slow village showcase orbit
 * - photo: Adjustable portrait/scenic framing with PNG screenshot capture
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0;
  public pitch = 0.44;
  public distance = 11.2;
  public mode: CameraMode = 'third_person';

  private baseYaw = 0;
  private currentTarget = new THREE.Vector3(0, 1.15, 72);
  private cinematicOrbit = 0;
  private comedyZoomTimer = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 240);
    this.camera.position.set(0, 6.2, 82);
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === 'third_person') {
      this.distance = 11.2;
      this.pitch = 0.44;
    } else if (mode === 'isometric') {
      this.distance = 19.5;
      this.pitch = 0.62;
    } else if (mode === 'comedy_front') {
      this.distance = 4.6;
      this.pitch = 0.16;
    } else if (mode === 'photo') {
      this.distance = 6.2;
      this.pitch = 0.24;
    }
  }

  public triggerComedyZoom(durationSec = 2.2): void {
    this.comedyZoomTimer = durationSec;
  }

  public applyDrag(dx: number, dy: number, sensitivity = 1.0, invertY = false): void {
    const deltaYaw = -dx * 0.0048 * sensitivity;
    if (this.mode === 'third_person') {
      // Constrain third-person camera yaw smoothly to +-65 deg around base heading so 2.5D directions stay crisp & intuitive
      this.yaw = THREE.MathUtils.clamp(
        this.yaw + deltaYaw,
        this.baseYaw - 1.15,
        this.baseYaw + 1.15
      );
    } else {
      this.yaw += deltaYaw;
    }
    const signY = invertY ? -1 : 1;
    // Clamp pitch strictly so 2.5D photographic character never tilts flat or clips ground
    const minPitch = this.mode === 'photo' || this.mode === 'comedy_front' ? 0.1 : 0.26;
    const maxPitch = this.mode === 'isometric' ? 0.72 : 0.66;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + dy * 0.0035 * sensitivity * signY,
      minPitch,
      maxPitch
    );
  }

  public applyZoom(delta: number): void {
    const minDist = this.mode === 'comedy_front' || this.mode === 'photo' ? 3.8 : 7.5;
    this.distance = THREE.MathUtils.clamp(this.distance + delta * 0.01, minDist, 24);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    isRiding: boolean,
    vehicleSpeedKmh: number,
    physics: PhysicsManager,
    isMenuBackdrop: boolean,
    vehiclePositions?: THREE.Vector3[]
  ): void {
    const clampedDt = Math.min(dt, 0.05);

    if (isMenuBackdrop) {
      this.cinematicOrbit += clampedDt * 0.14;
      const radius = 34;
      this.camera.position.set(
        Math.sin(this.cinematicOrbit) * radius,
        13 + Math.sin(this.cinematicOrbit * 0.7) * 2.5,
        36 + Math.cos(this.cinematicOrbit) * radius
      );
      this.camera.lookAt(0, 3.2, 20);
      return;
    }

    this.comedyZoomTimer = Math.max(0, this.comedyZoomTimer - clampedDt);
    const activeMode: CameraMode =
      this.comedyZoomTimer > 0
        ? 'comedy_front'
        : isRiding && this.mode === 'third_person'
          ? 'vehicle'
          : this.mode;

    let targetFov = 48;
    let dampLambda = 6.8;

    if (activeMode === 'comedy_front') {
      // Dedicated Front-Facing Character Inspection Mode: frames Jangala head-to-toe clearly from the front!
      const inspectDist = Math.max(3.9, Math.min(6.2, this.distance > 7 ? 4.4 : this.distance));
      const frontX = playerPos.x + Math.sin(playerYaw) * inspectDist;
      const frontZ = playerPos.z + Math.cos(playerYaw) * inspectDist;
      _desiredPos.set(frontX, playerPos.y + 1.48, frontZ);
      _desiredTarget.set(playerPos.x, playerPos.y + 0.96, playerPos.z);
      targetFov = 40;
      dampLambda = 7.8;
    } else if (activeMode === 'cinematic') {
      this.cinematicOrbit += clampedDt * 0.35;
      const rad = 10.5;
      _desiredPos.set(
        playerPos.x + Math.sin(this.cinematicOrbit) * rad,
        playerPos.y + 4.4,
        playerPos.z + Math.cos(this.cinematicOrbit) * rad
      );
      _desiredTarget.set(playerPos.x, playerPos.y + 1.05, playerPos.z);
      targetFov = 45;
      dampLambda = 4.5;
    } else if (activeMode === 'isometric') {
      const isoYaw = Math.PI * 0.22 + this.yaw * 0.15;
      const dist = Math.max(16.5, this.distance);
      _desiredPos.set(
        playerPos.x + Math.sin(isoYaw) * dist * Math.cos(0.62),
        playerPos.y + dist * Math.sin(0.62),
        playerPos.z + Math.cos(isoYaw) * dist * Math.cos(0.62)
      );
      _desiredTarget.set(playerPos.x, playerPos.y + 0.9, playerPos.z);
      targetFov = 42;
      dampLambda = 6.5;
    } else if (activeMode === 'vehicle') {
      const targetYaw = playerYaw + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-3.4 * clampedDt));
      this.baseYaw = this.yaw;

      const dist = 10.2 + (vehicleSpeedKmh / 75) * 2.2;
      const horiz = dist * Math.cos(0.36);
      _desiredPos.set(
        playerPos.x + Math.sin(this.yaw) * horiz,
        playerPos.y + 1.55 + dist * Math.sin(0.36),
        playerPos.z + Math.cos(this.yaw) * horiz
      );
      _desiredTarget.set(
        playerPos.x + Math.sin(playerYaw) * 1.8,
        playerPos.y + 1.15,
        playerPos.z + Math.cos(playerYaw) * 1.8
      );
      targetFov = 50 + (vehicleSpeedKmh / 75) * 10;
      dampLambda = 7.5;
    } else {
      // Constrained elevated Third-Person / Photo Mode with consistent camera distance
      const dist = Math.max(3.8, this.distance);
      const pitch = Math.max(0.24, Math.min(0.66, this.pitch));
      const horiz = dist * Math.cos(pitch);
      _desiredPos.set(
        playerPos.x + Math.sin(this.yaw) * horiz,
        playerPos.y + 1.1 + dist * Math.sin(pitch),
        playerPos.z + Math.cos(this.yaw) * horiz
      );
      _desiredTarget.set(playerPos.x, playerPos.y + 1.0, playerPos.z);
      targetFov = activeMode === 'photo' ? 42 : 48;
    }

    // Prevent camera from clipping into buildings
    const safe = physics.resolveCameraObstruction(
      _desiredTarget.x,
      _desiredTarget.y,
      _desiredTarget.z,
      _desiredPos.x,
      _desiredPos.y,
      _desiredPos.z
    );

    // Prevent camera from clipping into nearby vehicles
    if (vehiclePositions && vehiclePositions.length > 0) {
      for (let i = 0; i < vehiclePositions.length; i++) {
        const vp = vehiclePositions[i];
        const dVeh = Math.hypot(safe.x - vp.x, safe.z - vp.z);
        if (dVeh < 2.2 && safe.y < 2.5) {
          safe.y = 2.85;
        }
      }
    }

    // Enforce safe minimum distance from player so camera never clips through Jangala
    const dPlayer = Math.hypot(safe.x - playerPos.x, safe.z - playerPos.z);
    if (dPlayer < 2.8) {
      const push = 2.8 / Math.max(0.2, dPlayer);
      safe.x = playerPos.x + (safe.x - playerPos.x) * push;
      safe.z = playerPos.z + (safe.z - playerPos.z) * push;
    }

    const alpha = 1 - Math.exp(-dampLambda * clampedDt);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, safe.x, alpha);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, safe.y, alpha);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, safe.z, alpha);

    this.currentTarget.lerp(_desiredTarget, alpha);
    this.camera.lookAt(this.currentTarget);

    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, alpha);
      this.camera.updateProjectionMatrix();
    }
  }
}
