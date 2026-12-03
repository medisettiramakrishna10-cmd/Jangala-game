import { AnimationName, FacingDirection } from './CharacterIdentity';

export interface AnimationFrameEvent {
  state: AnimationName;
  frameIndex: number;
  isFootstep: boolean;
  finishedOneShot: boolean;
}

const ONE_SHOT_STATES = new Set<AnimationName>(['jump', 'punch', 'pickup', 'reaction']);

export class AnimationStateMachine {
  public currentState: AnimationName = 'idle';
  public facing: FacingDirection = 'front';
  public frameIndex = 0;
  private frameTimer = 0;
  private oneShotLocked = false;
  private onOneShotComplete: (() => void) | null = null;

  public setState(
    next: AnimationName,
    force = false,
    onComplete?: () => void
  ): void {
    if (this.oneShotLocked && !force && next !== 'bike' && next !== 'jump') {
      return;
    }
    if (this.currentState === next && !force) return;
    this.currentState = next;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.oneShotLocked = ONE_SHOT_STATES.has(next);
    this.onOneShotComplete = onComplete || null;
  }

  public setFacing(dir: FacingDirection): void {
    this.facing = dir;
  }

  public isLocked(): boolean {
    return this.oneShotLocked;
  }

  public update(
    dt: number,
    frameCount: number,
    baseFps: number,
    speedMultiplier = 1.0
  ): AnimationFrameEvent {
    const fps = Math.max(2, baseFps * speedMultiplier);
    const frameDuration = 1 / fps;
    this.frameTimer += dt;

    let isFootstep = false;
    let finishedOneShot = false;

    while (this.frameTimer >= frameDuration) {
      this.frameTimer -= frameDuration;
      const nextFrame = this.frameIndex + 1;
      if (nextFrame >= frameCount) {
        if (ONE_SHOT_STATES.has(this.currentState)) {
          this.frameIndex = frameCount - 1;
          this.oneShotLocked = false;
          finishedOneShot = true;
          const cb = this.onOneShotComplete;
          this.onOneShotComplete = null;
          this.currentState = 'idle';
          this.frameIndex = 0;
          if (cb) cb();
          break;
        } else {
          this.frameIndex = 0;
        }
      } else {
        this.frameIndex = nextFrame;
      }

      // Synchronize footsteps with walk / run contact frames
      if (this.currentState === 'walk' || this.currentState === 'run') {
        const half = Math.max(1, Math.floor(frameCount / 2));
        if (this.frameIndex === 2 || this.frameIndex === half + 2) {
          isFootstep = true;
        }
      }
    }

    return {
      state: this.currentState,
      frameIndex: this.frameIndex,
      isFootstep,
      finishedOneShot,
    };
  }
}
