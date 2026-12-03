import * as THREE from 'three';
import { AnimationStateMachine } from './AnimationStateMachine';
import { AnimationName, CHARACTER_IDENTITY, FacingDirection } from './CharacterIdentity';
import {
  blendPose,
  evaluatePose,
  renderPhotographicCharacterFrame,
  RigPose,
} from './PhotographicRigRenderer';
import { ProcessedCharacterAssets } from './SpriteProcessor';

/**
 * High-resolution 512x640 Layered 2D Photographic Skeletal Animator.
 * Renders directly onto a dedicated RGBA CanvasTexture with smooth bone interpolation,
 * identical 1.75m stature across all 4 directions, zero flicker, and zero corrupted frames.
 */
export class SpriteAnimator {
  public readonly fsm = new AnimationStateMachine();
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;

  private ctx: CanvasRenderingContext2D;
  private assets: ProcessedCharacterAssets;
  private phase = 0;
  private oneShotElapsed = 0;
  private oneShotDuration = 0.65;
  private lastStepSign = 1;
  private footOffsetY = 0;
  private currentPose: RigPose;
  private dirty = true;

  constructor(assets: ProcessedCharacterAssets, maxAnisotropy = 4) {
    this.assets = assets;
    this.footOffsetY = assets.calibration.footOffsetY || 0;

    this.canvas = document.createElement('canvas');
    this.canvas.width = CHARACTER_IDENTITY.canvasWidth;
    this.canvas.height = CHARACTER_IDENTITY.canvasHeight;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = maxAnisotropy;

    this.currentPose = evaluatePose('idle', 'front', 0, 0);
    renderPhotographicCharacterFrame(
      this.ctx,
      this.assets,
      'front',
      this.currentPose,
      this.footOffsetY
    );
    this.texture.needsUpdate = true;
  }

  public setAssets(assets: ProcessedCharacterAssets): void {
    this.assets = assets;
    this.footOffsetY = assets.calibration.footOffsetY || 0;
    this.dirty = true;
  }

  public triggerOneShot(state: AnimationName, onComplete?: () => void): void {
    this.oneShotElapsed = 0;
    this.oneShotDuration =
      state === 'jump'
        ? 0.72
        : state === 'punch'
          ? 0.45
          : state === 'pickup'
            ? 0.78
            : 0.7;
    this.fsm.setState(state, true, onComplete);
  }

  public update(
    dt: number,
    moveSpeedRatio: number,
    isRunning: boolean,
    isJumping: boolean,
    isRidingBike: boolean,
    isDancing: boolean,
    facing: FacingDirection,
    onFootstep?: () => void
  ): THREE.CanvasTexture {
    const clampedDt = Math.min(dt, 0.05);
    this.fsm.setFacing(facing);

    // Select target animation state cleanly
    if (isRidingBike) {
      this.fsm.setState('bike');
    } else if (isJumping) {
      if (this.fsm.currentState !== 'jump') {
        this.triggerOneShot('jump');
      }
    } else if (!this.fsm.isLocked()) {
      if (isDancing) {
        this.fsm.setState('dance');
      } else if (moveSpeedRatio > 0.1) {
        this.fsm.setState(isRunning ? 'run' : 'walk');
      } else {
        this.fsm.setState('idle');
      }
    }

    const state = this.fsm.currentState;

    // Advance continuous animation phase synchronized with movement speed
    const cadence =
      state === 'run'
        ? 11.2 + moveSpeedRatio * 3.8
        : state === 'walk'
          ? 7.2 + moveSpeedRatio * 3.2
          : state === 'dance'
            ? 8.8
            : state === 'bike'
              ? 6.0 + moveSpeedRatio * 10.0
              : 1.35;
    this.phase += clampedDt * cadence;

    // Footstep synchronization on stride zero-crossings
    if (state === 'walk' || state === 'run') {
      const sign = Math.sin(this.phase) >= 0 ? 1 : -1;
      if (sign !== this.lastStepSign) {
        this.lastStepSign = sign;
        onFootstep?.();
      }
    }

    // One-shot progress & automatic clean exit
    let oneShotProgress = 0;
    if (this.fsm.isLocked()) {
      this.oneShotElapsed += clampedDt;
      oneShotProgress = Math.min(1, this.oneShotElapsed / this.oneShotDuration);
      if (this.oneShotElapsed >= this.oneShotDuration && !isJumping) {
        this.fsm.setState('idle', true);
      }
    }

    const targetPose = evaluatePose(state, facing, this.phase, oneShotProgress);
    const blendAlpha = 1 - Math.exp(-16 * clampedDt);
    blendPose(this.currentPose, targetPose, blendAlpha);

    // Redraw high-res 512x640 RGBA puppet texture
    renderPhotographicCharacterFrame(
      this.ctx,
      this.assets,
      facing,
      this.currentPose,
      this.footOffsetY
    );
    this.texture.needsUpdate = true;
    this.dirty = false;

    return this.texture;
  }

  public forceRedraw(facing: FacingDirection): void {
    renderPhotographicCharacterFrame(
      this.ctx,
      this.assets,
      facing,
      this.currentPose,
      this.footOffsetY
    );
    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  public isDirty(): boolean {
    return this.dirty;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
