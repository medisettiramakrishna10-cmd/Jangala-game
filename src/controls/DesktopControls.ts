export interface UnifiedInputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward positive)
  run: boolean;
  jump: boolean;
  brake: boolean;
  horn: boolean;
  // Edge-triggered one-frame actions
  interactPressed: boolean;
  vehiclePressed: boolean;
  dancePressed: boolean;
  punchPressed: boolean;
  cameraCyclePressed: boolean;
  mapTogglePressed: boolean;
  pausePressed: boolean;
  // Camera look deltas accumulated since last frame
  lookDeltaX: number;
  lookDeltaY: number;
  zoomDelta: number;
}

/**
 * Handles Desktop keyboard (WASD, Arrows, Shift, Space, E, F, G, H, C, M, Escape, Q)
 * + pointer drag camera orbit + wheel zoom, and merges seamlessly with multi-touch mobile input.
 */
export class InputController {
  private keys = new Set<string>();
  private pointerDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private pendingInteract = false;
  private pendingVehicle = false;
  private pendingDance = false;
  private pendingPunch = false;
  private pendingCameraCycle = false;
  private pendingMap = false;
  private pendingPause = false;

  private lookDx = 0;
  private lookDy = 0;
  private wheelDelta = 0;

  // Mobile virtual state injected from MobileControls.tsx
  public mobileMoveX = 0;
  public mobileMoveZ = 0;
  public mobileRun = false;
  public mobileJump = false;
  public mobileAccel = false;
  public mobileBrake = false;
  public mobileHorn = false;

  private targetEl: HTMLElement;

  constructor(targetEl: HTMLElement) {
    this.targetEl = targetEl;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    targetEl.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    targetEl.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    // Ignore typing inside inputs
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      if (code === 'KeyE') this.pendingInteract = true;
      if (code === 'KeyF') this.pendingVehicle = true;
      if (code === 'KeyG') this.pendingDance = true;
      if (code === 'KeyQ') this.pendingPunch = true;
      if (code === 'KeyC') this.pendingCameraCycle = true;
      if (code === 'KeyM') this.pendingMap = true;
      if (code === 'Escape') this.pendingPause = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.pointerDragging = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0 || e.button === 2) {
      this.pointerDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerDragging) return;
    this.lookDx += e.clientX - this.lastMouseX;
    this.lookDy += e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseUp = (): void => {
    this.pointerDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    this.wheelDelta += e.deltaY;
  };

  // Methods callable from MobileControls.tsx
  public addMobileLookDelta(dx: number, dy: number): void {
    this.lookDx += dx;
    this.lookDy += dy;
  }

  public triggerInteract(): void {
    this.pendingInteract = true;
  }

  public triggerVehicleToggle(): void {
    this.pendingVehicle = true;
  }

  public triggerDance(): void {
    this.pendingDance = true;
  }

  public triggerPunch(): void {
    this.pendingPunch = true;
  }

  public poll(): UnifiedInputState {
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz -= 1;

    const moveX = Math.abs(this.mobileMoveX) > 0.05 ? this.mobileMoveX : kx;
    let moveZ = Math.abs(this.mobileMoveZ) > 0.05 ? this.mobileMoveZ : kz;
    if (this.mobileAccel) moveZ = 1;

    const state: UnifiedInputState = {
      moveX,
      moveZ,
      run: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileRun,
      jump: this.keys.has('Space') || this.mobileJump,
      brake: this.keys.has('Space') || this.mobileBrake,
      horn: this.keys.has('KeyH') || this.mobileHorn,
      interactPressed: this.pendingInteract,
      vehiclePressed: this.pendingVehicle,
      dancePressed: this.pendingDance,
      punchPressed: this.pendingPunch,
      cameraCyclePressed: this.pendingCameraCycle,
      mapTogglePressed: this.pendingMap,
      pausePressed: this.pendingPause,
      lookDeltaX: this.lookDx,
      lookDeltaY: this.lookDy,
      zoomDelta: this.wheelDelta,
    };

    this.pendingInteract = false;
    this.pendingVehicle = false;
    this.pendingDance = false;
    this.pendingPunch = false;
    this.pendingCameraCycle = false;
    this.pendingMap = false;
    this.pendingPause = false;
    this.lookDx = 0;
    this.lookDy = 0;
    this.wheelDelta = 0;

    return state;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.targetEl.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.targetEl.removeEventListener('wheel', this.onWheel);
  }
}
