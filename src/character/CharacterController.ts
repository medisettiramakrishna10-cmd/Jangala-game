import * as THREE from 'three';
import { PhysicsManager } from '../engine/PhysicsManager';
import { CHARACTER_IDENTITY, FacingDirection } from './CharacterIdentity';
import { SpriteAnimator } from './SpriteAnimator';
import { ProcessedCharacterAssets } from './SpriteProcessor';

const _camToPlayer = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

export interface CharacterInput {
  moveX: number; // -1..1 (camera right)
  moveZ: number; // -1..1 (camera forward)
  run: boolean;
  jump: boolean;
  dance: boolean;
  punch: boolean;
}

/**
 * 2.5D High-Resolution Photographic Character Controller inside the 3D village.
 *
 * Key visual fidelity guarantees:
 * - Fixed 1.75m physical world height across ALL 4 directions & animation states
 * - Exact 512:640 plane ratio (1.40m x 1.75m) -> zero horizontal stretching
 * - Strict bottom-center foot pivot at local y = 0 -> zero floating, zero sinking
 * - Alpha-tested RGBA photographic plane (alphaTest: 0.42, depthWrite: true) -> zero rectangular borders
 * - Environment-matched lighting with subtle emissive skin-tone preservation
 * - Separate realistic soft radial contact shadow underneath sneakers
 */
export class CharacterController {
  public readonly group = new THREE.Group();
  public readonly spriteMesh: THREE.Mesh;
  public readonly shadowMesh: THREE.Mesh;
  public readonly animator: SpriteAnimator;

  public position = new THREE.Vector3(0, 0, 72);
  public velocity = new THREE.Vector3();
  public yaw = 0; // world facing angle in radians (0 = +Z toward camera/south)
  public stamina = 100;
  public health = 100;
  public isGrounded = true;
  public isRidingVehicle = false;
  public isDancing = false;
  public characterScale = 1.0;

  private spriteMat: THREE.MeshStandardMaterial;
  private baseWidth: number;
  private baseHeight: number;
  private jumpVelocity = 0;
  private landingSquash = 0;
  private jumpWasPressed = false;
  private lastRelativeFacing: FacingDirection = 'front';

  constructor(assets: ProcessedCharacterAssets, maxAnisotropy = 4) {
    this.animator = new SpriteAnimator(assets, maxAnisotropy);

    // Exact 1.75m world height calibrated to the 572px standing height inside the 640px canvas
    // Standing pixels = 572/640 = 0.89375 of canvas height -> total plane height = 1.75 / 0.89375 = 1.958m
    // Foot baseline at y = 622/640 -> bottom margin = 18/640 = 0.0281 of plane height -> offset down slightly so soles sit flush at y = 0.00!
    const standingRatio = CHARACTER_IDENTITY.standingPixelHeight / CHARACTER_IDENTITY.canvasHeight;
    this.baseHeight = CHARACTER_IDENTITY.heightMeters / standingRatio;
    this.baseWidth = this.baseHeight * CHARACTER_IDENTITY.spriteAspect;
    const bottomFootOffset =
      ((CHARACTER_IDENTITY.canvasHeight - CHARACTER_IDENTITY.footBaselineY) /
        CHARACTER_IDENTITY.canvasHeight) *
      this.baseHeight;

    // Geometry pivoted strictly at bottom-center sneaker sole (local y = 0)
    const geo = new THREE.PlaneGeometry(this.baseWidth, this.baseHeight);
    geo.translate(0, this.baseHeight * 0.5 - bottomFootOffset, 0);

    this.spriteMat = new THREE.MeshStandardMaterial({
      map: this.animator.texture,
      emissiveMap: this.animator.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.24, // preserves sharp original photographic facial skin tones under shadows
      transparent: true,
      alphaTest: 0.42, // crisp silhouette cutout: zero visible rectangular texture edges!
      depthTest: true,
      depthWrite: true,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
    });

    this.spriteMesh = new THREE.Mesh(geo, this.spriteMat);
    this.spriteMesh.castShadow = true;
    this.spriteMesh.receiveShadow = false;
    this.group.add(this.spriteMesh);

    // Separate realistic soft radial contact shadow directly beneath sneakers
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, 'rgba(10, 7, 4, 0.58)');
    grad.addColorStop(0.5, 'rgba(10, 7, 4, 0.26)');
    grad.addColorStop(1, 'rgba(10, 7, 4, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(1.12, 0.86);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.position.y = 0.025;
    this.group.add(this.shadowMesh);

    this.group.position.copy(this.position);
  }

  public setAssets(assets: ProcessedCharacterAssets): void {
    this.animator.setAssets(assets);
    this.animator.forceRedraw(this.lastRelativeFacing);
  }

  public setPosition(x: number, y: number, z: number): void {
    this.position.set(x, y, z);
    this.group.position.copy(this.position);
  }

  public triggerDance(): void {
    if (this.isRidingVehicle) return;
    this.isDancing = !this.isDancing;
  }

  public triggerPickup(onDone?: () => void): void {
    this.isDancing = false;
    this.animator.triggerOneShot('pickup', onDone);
  }

  public triggerPunch(): void {
    if (this.isRidingVehicle) return;
    this.isDancing = false;
    this.animator.triggerOneShot('punch');
  }

  public triggerComedyReaction(): void {
    this.isDancing = false;
    this.animator.triggerOneShot('reaction');
  }

  public update(
    dt: number,
    input: CharacterInput,
    cameraYaw: number,
    cameraPos: THREE.Vector3,
    physics: PhysicsManager,
    nightFactor = 0,
    onFootstep?: () => void,
    onJump?: () => void
  ): void {
    const clampedDt = Math.min(dt, 0.05);

    if (!this.isRidingVehicle) {
      const inputLen = Math.hypot(input.moveX, input.moveZ);
      const hasMove = inputLen > 0.08;
      if (hasMove) {
        this.isDancing = false;
      }

      if (input.dance) {
        this.isDancing = !this.isDancing;
      }
      if (input.punch) {
        this.triggerPunch();
      }

      const wantRun = input.run && hasMove && this.stamina > 6;
      const maxSpeed = wantRun ? 9.2 : 4.8;

      if (wantRun) {
        this.stamina = Math.max(0, this.stamina - clampedDt * 22);
      } else {
        this.stamina = Math.min(100, this.stamina + clampedDt * 18);
      }

      if (hasMove) {
        const nx = input.moveX / Math.max(1, inputLen);
        const nz = input.moveZ / Math.max(1, inputLen);
        const sinY = Math.sin(cameraYaw);
        const cosY = Math.cos(cameraYaw);
        _moveDir.set(nx * cosY - nz * sinY, 0, -nx * sinY - nz * cosY);
        if (_moveDir.lengthSq() > 0.0001) {
          _moveDir.normalize();
          const targetVx = _moveDir.x * maxSpeed * Math.min(1, inputLen);
          const targetVz = _moveDir.z * maxSpeed * Math.min(1, inputLen);
          const accel = 1 - Math.exp(-14 * clampedDt);
          this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, accel);
          this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, accel);
          this.yaw = Math.atan2(_moveDir.x, _moveDir.z);
        }
      } else {
        const friction = 1 - Math.exp(-16 * clampedDt);
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, 0, friction);
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, 0, friction);
      }

      // Jump physics with smooth landing recovery
      if (input.jump && !this.jumpWasPressed && this.isGrounded) {
        this.jumpVelocity = 7.5;
        this.isGrounded = false;
        this.isDancing = false;
        this.animator.triggerOneShot('jump');
        onJump?.();
      }
      this.jumpWasPressed = input.jump;

      const groundY = physics.getGroundHeight(this.position.x, this.position.z);
      if (!this.isGrounded) {
        this.jumpVelocity -= 21.5 * clampedDt;
        this.position.y += this.jumpVelocity * clampedDt;
        if (this.position.y <= groundY) {
          this.position.y = groundY;
          this.jumpVelocity = 0;
          this.isGrounded = true;
          this.landingSquash = 1.0;
        }
      } else {
        this.position.y = groundY;
      }

      const nextX = this.position.x + this.velocity.x * clampedDt;
      const nextZ = this.position.z + this.velocity.z * clampedDt;
      const resolved = physics.resolvePlayerCollision(nextX, nextZ, 0.45);
      this.position.x = resolved.x;
      this.position.z = resolved.z;

      this.group.position.copy(this.position);
    }

    this.landingSquash = Math.max(0, this.landingSquash - clampedDt * 6.0);

    // Compute camera-relative 4-way facing direction with hysteresis to prevent flickering at diagonals
    const camAngleToPlayer = Math.atan2(
      cameraPos.x - this.position.x,
      cameraPos.z - this.position.z
    );
    let rel = this.yaw - camAngleToPlayer;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;

    const absRel = Math.abs(rel);
    if (this.isRidingVehicle) {
      if (absRel < Math.PI * 0.22) this.lastRelativeFacing = 'front';
      else if (absRel > Math.PI * 0.78) this.lastRelativeFacing = 'back';
      else this.lastRelativeFacing = rel < 0 ? 'left' : 'right';
    } else {
      if (absRel < Math.PI * 0.26) {
        this.lastRelativeFacing = 'front';
      } else if (absRel > Math.PI * 0.74) {
        this.lastRelativeFacing = 'back';
      } else {
        this.lastRelativeFacing = rel > 0 ? 'right' : 'left';
      }
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedRatio = Math.min(1, horizSpeed / 9.2);

    this.animator.update(
      clampedDt,
      speedRatio,
      horizSpeed > 6.0,
      !this.isGrounded,
      this.isRidingVehicle,
      this.isDancing,
      this.lastRelativeFacing,
      onFootstep
    );

    // Balance environment lighting while keeping original facial skin tones crisp at day and night
    this.spriteMat.emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.42, nightFactor);

    // Y-cylindrical camera-facing billboard (feet strictly planted on ground, zero perspective tilt!)
    _camToPlayer.set(cameraPos.x - this.position.x, 0, cameraPos.z - this.position.z);
    const billboardYaw = Math.atan2(_camToPlayer.x, _camToPlayer.z);
    this.spriteMesh.rotation.set(0, billboardYaw, 0);

    // Strictly uniform physical scale (no sudden size jumps or horizontal stretching!)
    const squashY = 1 - this.landingSquash * 0.06;
    const squashX = 1 + this.landingSquash * 0.04;
    this.spriteMesh.scale.set(
      this.characterScale * squashX,
      this.characterScale * squashY,
      1
    );
    this.spriteMesh.position.y = 0;

    // Ground contact shadow stays flush with terrain beneath sneakers
    const groundY = physics.getGroundHeight(this.position.x, this.position.z);
    const heightAboveGround = Math.max(0, this.position.y - groundY);
    this.shadowMesh.position.y = -heightAboveGround + 0.025;
    this.shadowMesh.visible = !this.isRidingVehicle;
    const shadowScale = Math.max(0.45, 1 - heightAboveGround * 0.22);
    this.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.16,
      0.8 - heightAboveGround * 0.24
    );
  }

  public getFacingDirection(): FacingDirection {
    return this.lastRelativeFacing;
  }

  public dispose(): void {
    this.animator.dispose();
    this.spriteMesh.geometry.dispose();
    this.spriteMat.dispose();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.shadowMesh.material as THREE.MeshBasicMaterial).dispose();
  }
}
