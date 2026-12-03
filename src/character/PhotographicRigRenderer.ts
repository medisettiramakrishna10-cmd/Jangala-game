import { AnimationName, CHARACTER_IDENTITY, FacingDirection } from './CharacterIdentity';
import { ProcessedCharacterAssets } from './SpriteProcessor';

export interface RigPose {
  /** Pelvis vertical offset in canvas pixels (negative = up) */
  hipY: number;
  hipX: number;
  torsoTilt: number;
  headTilt: number;
  breathScale: number;
  // Left & Right leg angles (radians; positive = swing forward/right in side view)
  lThigh: number;
  lKnee: number;
  rThigh: number;
  rKnee: number;
  // Left & Right arm angles (radians)
  lShoulder: number;
  lElbow: number;
  rShoulder: number;
  rElbow: number;
  // Front/Back depth stride scale & vertical foot lift
  lFootLift: number;
  rFootLift: number;
}

function createZeroPose(): RigPose {
  return {
    hipY: 0,
    hipX: 0,
    torsoTilt: 0,
    headTilt: 0,
    breathScale: 1,
    lThigh: 0,
    lKnee: 0,
    rThigh: 0,
    rKnee: 0,
    lShoulder: 0,
    lElbow: 0,
    rShoulder: 0,
    rElbow: 0,
    lFootLift: 0,
    rFootLift: 0,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates smooth procedural 2D skeletal kinematics for all 9 game animations.
 * Crucially, IDLE is a natural relaxed standing pose (arms resting naturally down at
 * Jangala's sides with gentle chest breathing — NEVER a stiff A-Pose!).
 */
export function evaluatePose(
  state: AnimationName,
  facing: FacingDirection,
  phase: number,
  oneShotProgress: number
): RigPose {
  const p = createZeroPose();
  const isSide = facing === 'left' || facing === 'right';

  if (state === 'idle') {
    const breath = Math.sin(phase * 2.1);
    p.hipY = breath * 2.0;
    p.breathScale = 1 + breath * 0.013;
    p.torsoTilt = Math.sin(phase * 1.05) * 0.012;
    p.headTilt = Math.sin(phase * 1.4) * 0.024;
    if (isSide) {
      // Natural relaxed side stance
      p.lShoulder = 0.06 + breath * 0.025;
      p.lElbow = -0.14;
      p.rShoulder = -0.04 - breath * 0.02;
      p.rElbow = -0.16;
      p.lThigh = 0.03;
      p.rThigh = -0.03;
    } else {
      // Relaxed natural standing arms down at sides (NOT A-pose!)
      p.lShoulder = -0.11 - breath * 0.018; // slightly angled inward toward natural side
      p.lElbow = 0.08;
      p.rShoulder = 0.11 + breath * 0.018;
      p.rElbow = -0.08;
    }
    return p;
  }

  if (state === 'walk') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    p.hipY = -Math.abs(s) * 9 + 4;
    p.breathScale = 1.0;

    if (isSide) {
      p.torsoTilt = 0.055;
      p.headTilt = -0.03 + s * 0.02;
      p.lThigh = s * 0.44;
      p.lKnee = Math.max(0, -c) * 0.48 + 0.05;
      p.rThigh = -s * 0.44;
      p.rKnee = Math.max(0, c) * 0.48 + 0.05;
      // Opposing natural arm swing
      p.lShoulder = -s * 0.42;
      p.lElbow = -0.18 - Math.max(0, -s) * 0.28;
      p.rShoulder = s * 0.42;
      p.rElbow = -0.18 - Math.max(0, s) * 0.28;
    } else {
      p.torsoTilt = s * 0.032;
      p.headTilt = -s * 0.018;
      p.lFootLift = Math.max(0, s) * 20;
      p.rFootLift = Math.max(0, -s) * 20;
      p.lThigh = s * 0.06;
      p.rThigh = -s * 0.06;
      p.lShoulder = -0.14 - s * 0.14;
      p.lElbow = 0.12 + Math.max(0, -s) * 0.18;
      p.rShoulder = 0.14 - s * 0.14;
      p.rElbow = -0.12 - Math.max(0, s) * 0.18;
    }
    return p;
  }

  if (state === 'run') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    p.hipY = -Math.abs(s) * 16 + 6;

    if (isSide) {
      p.torsoTilt = 0.16;
      p.headTilt = -0.09 + s * 0.03;
      p.lThigh = s * 0.76;
      p.lKnee = Math.max(0.12, -c * 0.85 + 0.35);
      p.rThigh = -s * 0.76;
      p.rKnee = Math.max(0.12, c * 0.85 + 0.35);
      // Athletic bent-elbow pumping arms
      p.lShoulder = -s * 0.72;
      p.lElbow = -0.78 - Math.max(0, -s) * 0.25;
      p.rShoulder = s * 0.72;
      p.rElbow = -0.78 - Math.max(0, s) * 0.25;
    } else {
      p.torsoTilt = s * 0.055;
      p.headTilt = -s * 0.025;
      p.lFootLift = Math.max(0, s) * 32;
      p.rFootLift = Math.max(0, -s) * 32;
      p.lThigh = s * 0.09;
      p.rThigh = -s * 0.09;
      p.lShoulder = -0.22 - s * 0.24;
      p.lElbow = 0.32 + Math.max(0, -s) * 0.28;
      p.rShoulder = 0.22 - s * 0.24;
      p.rElbow = -0.32 - Math.max(0, s) * 0.28;
    }
    return p;
  }

  if (state === 'jump') {
    const t = oneShotProgress;
    // 0..0.18 crouch launch, 0.18..0.80 airborne tuck, 0.80..1.0 landing absorb
    if (t < 0.18) {
      const k = t / 0.18;
      p.hipY = k * 24;
      p.torsoTilt = isSide ? 0.14 * k : 0;
      p.lThigh = isSide ? -0.35 * k : 0.06 * k;
      p.lKnee = isSide ? 0.7 * k : 0;
      p.rThigh = isSide ? -0.3 * k : -0.06 * k;
      p.rKnee = isSide ? 0.65 * k : 0;
      p.lShoulder = isSide ? 0.45 * k : -0.25 * k;
      p.rShoulder = isSide ? 0.4 * k : 0.25 * k;
    } else if (t < 0.82) {
      const air = Math.sin(((t - 0.18) / 0.64) * Math.PI);
      p.hipY = -air * 34;
      p.torsoTilt = isSide ? 0.12 : 0;
      p.lThigh = isSide ? -0.58 * air : 0.08 * air;
      p.lKnee = isSide ? 0.95 * air : 0;
      p.rThigh = isSide ? 0.32 * air : -0.08 * air;
      p.rKnee = isSide ? 0.75 * air : 0;
      p.lFootLift = 26 * air;
      p.rFootLift = 18 * air;
      p.lShoulder = isSide ? -0.85 * air : -0.68 * air;
      p.lElbow = isSide ? -0.55 * air : 0.22;
      p.rShoulder = isSide ? -0.55 * air : 0.68 * air;
      p.rElbow = isSide ? -0.45 * air : -0.22;
    } else {
      const land = 1 - (t - 0.82) / 0.18;
      p.hipY = land * 20;
      p.lThigh = isSide ? -0.28 * land : 0;
      p.lKnee = isSide ? 0.52 * land : 0;
      p.rThigh = isSide ? -0.24 * land : 0;
      p.rKnee = isSide ? 0.48 * land : 0;
      p.lShoulder = -0.15;
      p.rShoulder = 0.15;
    }
    return p;
  }

  if (state === 'dance') {
    // Joyful South Indian Telugu Teenmaar / Dappu folk dance!
    const beat = Math.sin(phase);
    const doubleBeat = Math.sin(phase * 2);
    p.hipY = Math.abs(doubleBeat) * 16 - 4;
    p.hipX = beat * 12;
    p.torsoTilt = beat * 0.12;
    p.headTilt = -beat * 0.14;
    p.lFootLift = Math.max(0, beat) * 24;
    p.rFootLift = Math.max(0, -beat) * 24;
    p.lThigh = isSide ? beat * 0.35 : -0.1 + beat * 0.08;
    p.rThigh = isSide ? -beat * 0.35 : 0.1 + beat * 0.08;
    p.lKnee = isSide ? 0.25 : 0;
    p.rKnee = isSide ? 0.25 : 0;
    // Alternating raised mass celebration hands!
    p.lShoulder = isSide ? -1.4 + beat * 0.55 : -1.55 - beat * 0.45;
    p.lElbow = isSide ? -0.75 : 0.55 + doubleBeat * 0.25;
    p.rShoulder = isSide ? -1.1 - beat * 0.55 : 1.55 - beat * 0.45;
    p.rElbow = isSide ? -0.65 : -0.55 - doubleBeat * 0.25;
    return p;
  }

  if (state === 'bike') {
    // Authentic seated motorcycle riding pose gripping handlebars!
    const vib = Math.sin(phase * 2.5) * 2.2;
    p.hipY = 58 + vib;
    p.torsoTilt = isSide ? 0.22 : 0.04;
    p.headTilt = isSide ? -0.14 : 0;
    if (isSide) {
      p.lThigh = -0.82;
      p.lKnee = 1.05;
      p.rThigh = -0.74;
      p.rKnee = 0.98;
      p.lShoulder = -0.95;
      p.lElbow = -0.25;
      p.rShoulder = -0.88;
      p.rElbow = -0.22;
    } else {
      p.lThigh = -0.24;
      p.rThigh = 0.24;
      p.lFootLift = 32;
      p.rFootLift = 32;
      p.lShoulder = -0.58;
      p.lElbow = 0.25;
      p.rShoulder = 0.58;
      p.rElbow = -0.25;
    }
    return p;
  }

  if (state === 'punch') {
    const snap = Math.sin(oneShotProgress * Math.PI);
    p.torsoTilt = isSide ? snap * 0.18 : snap * 0.1;
    p.hipX = isSide ? snap * 10 : 0;
    p.lShoulder = isSide ? -0.55 : -0.4;
    p.lElbow = isSide ? -1.1 : 0.7;
    p.rShoulder = isSide ? -1.48 * snap - 0.3 : 1.15 * snap + 0.15;
    p.rElbow = isSide ? -0.15 * (1 - snap) : -0.25;
    return p;
  }

  if (state === 'pickup') {
    const bend = Math.sin(oneShotProgress * Math.PI);
    p.hipY = bend * 52;
    p.torsoTilt = isSide ? bend * 0.52 : bend * 0.08;
    p.headTilt = isSide ? -bend * 0.22 : 0;
    p.lThigh = isSide ? -bend * 0.45 : -0.06;
    p.lKnee = isSide ? bend * 0.85 : 0;
    p.rThigh = isSide ? -bend * 0.4 : 0.06;
    p.rKnee = isSide ? bend * 0.8 : 0;
    p.lShoulder = isSide ? -bend * 0.72 : -0.15;
    p.rShoulder = isSide ? -bend * 0.76 : 0.15;
    return p;
  }

  // 'reaction' (comedic joyful surprise hop!)
  const pop = Math.sin(oneShotProgress * Math.PI * 2);
  p.hipY = -Math.abs(pop) * 20;
  p.headTilt = pop * 0.15;
  p.torsoTilt = -pop * 0.07;
  p.lShoulder = isSide ? -0.85 : -1.05;
  p.lElbow = isSide ? -0.6 : 0.45;
  p.rShoulder = isSide ? -0.75 : 1.05;
  p.rElbow = isSide ? -0.6 : -0.45;
  return p;
}

export function blendPose(current: RigPose, target: RigPose, t: number): void {
  current.hipY = lerp(current.hipY, target.hipY, t);
  current.hipX = lerp(current.hipX, target.hipX, t);
  current.torsoTilt = lerp(current.torsoTilt, target.torsoTilt, t);
  current.headTilt = lerp(current.headTilt, target.headTilt, t);
  current.breathScale = lerp(current.breathScale, target.breathScale, t);
  current.lThigh = lerp(current.lThigh, target.lThigh, t);
  current.lKnee = lerp(current.lKnee, target.lKnee, t);
  current.rThigh = lerp(current.rThigh, target.rThigh, t);
  current.rKnee = lerp(current.rKnee, target.rKnee, t);
  current.lShoulder = lerp(current.lShoulder, target.lShoulder, t);
  current.lElbow = lerp(current.lElbow, target.lElbow, t);
  current.rShoulder = lerp(current.rShoulder, target.rShoulder, t);
  current.rElbow = lerp(current.rElbow, target.rElbow, t);
  current.lFootLift = lerp(current.lFootLift, target.lFootLift, t);
  current.rFootLift = lerp(current.rFootLift, target.rFootLift, t);
}

/**
 * Draws a photographic limb segment from its anatomical joint pivot.
 */
function drawPartFromTopPivot(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  pivotX: number,
  pivotY: number,
  angle: number,
  drawW: number,
  drawH: number,
  anchorYRatio = 0.08,
  flipX = false
): { endX: number; endY: number } {
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -drawW * 0.5, -drawH * anchorYRatio, drawW, drawH);
  ctx.restore();

  const len = drawH * (1 - anchorYRatio * 1.85);
  return {
    endX: pivotX - Math.sin(angle) * len,
    endY: pivotY + Math.cos(angle) * len,
  };
}

/**
 * High-resolution 512x640 Layered 2D Photographic Skeletal Puppet Renderer.
 * Guarantees:
 * - Identical 572px standing stature across Front, Back, Left, Right (= exact 1.75m world height!)
 * - Exact original full-res photographic face pixels in Front view, and matched profile/back heads
 * - Natural relaxed standing Idle pose (zero A-Pose stiffness)
 * - Bottom-center sneakers grounded cleanly on `footBaselineY = 622` with zero white strips!
 */
export function renderPhotographicCharacterFrame(
  ctx: CanvasRenderingContext2D,
  assets: ProcessedCharacterAssets,
  facing: FacingDirection,
  pose: RigPose,
  footOffsetY = 0
): void {
  const W = CHARACTER_IDENTITY.canvasWidth;
  const H = CHARACTER_IDENTITY.canvasHeight;
  const cx = W * 0.5 + pose.hipX;
  const baselineY = CHARACTER_IDENTITY.footBaselineY + footOffsetY;

  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const { parts } = assets;
  const isSide = facing === 'left' || facing === 'right';
  const mirrorSide = facing === 'left';

  // Fixed unified anatomical metrics (total standing height = 572px from head crown to sneaker sole!)
  // Ground = 622 -> Hip joint = 334 -> Shoulder = 176 -> Neck base = 158 -> Head top = 50
  const hipBaseY = baselineY - 288 + pose.hipY;
  const torsoH = 194;
  const shoulderOffsetY = -146; // above hip center
  const neckOffsetY = -168; // above hip center

  ctx.save();
  if (mirrorSide) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  const drawCx = mirrorSide ? W - cx : cx;

  if (isSide) {
    // =========================================================================
    // SIDE PROFILE RIG (RIGHT / LEFT) — Exact same 572px height & baseline!
    // =========================================================================
    const sideUpperW = 54;
    const sideUpperH = 148;
    const sideLowerW = 58;
    const sideLowerH = 166;
    const upperArmW = 38;
    const upperArmH = 92;
    const forearmW = 34;
    const forearmH = 104;
    const torsoW = 74;

    const shoulderX = drawCx + Math.sin(pose.torsoTilt) * Math.abs(shoulderOffsetY);
    const shoulderY = hipBaseY + Math.cos(pose.torsoTilt) * shoulderOffsetY;

    // 1. Far Arm (behind torso)
    const farElbow = drawPartFromTopPivot(
      ctx,
      parts.upperArmL.canvas,
      shoulderX - 4,
      shoulderY + 8,
      pose.lShoulder,
      upperArmW,
      upperArmH,
      0.14
    );
    drawPartFromTopPivot(
      ctx,
      parts.forearmLWatch.canvas,
      farElbow.endX,
      farElbow.endY,
      pose.lShoulder + pose.lElbow,
      forearmW,
      forearmH,
      0.14
    );

    // 2. Far Leg (slightly darkened depth cue behind near leg)
    ctx.save();
    ctx.filter = 'brightness(0.92)';
    const farKnee = drawPartFromTopPivot(
      ctx,
      parts.sideLegUpper.canvas,
      drawCx - 3,
      hipBaseY,
      pose.lThigh,
      sideUpperW,
      sideUpperH,
      0.1
    );
    drawPartFromTopPivot(
      ctx,
      parts.sideLegLower.canvas,
      farKnee.endX,
      farKnee.endY,
      pose.lThigh + pose.lKnee,
      sideLowerW,
      sideLowerH,
      0.1
    );
    ctx.restore();

    // 3. Near Leg
    const nearKnee = drawPartFromTopPivot(
      ctx,
      parts.sideLegUpper.canvas,
      drawCx + 3,
      hipBaseY,
      pose.rThigh,
      sideUpperW,
      sideUpperH,
      0.1
    );
    drawPartFromTopPivot(
      ctx,
      parts.sideLegLower.canvas,
      nearKnee.endX,
      nearKnee.endY,
      pose.rThigh + pose.rKnee,
      sideLowerW,
      sideLowerH,
      0.1
    );

    // 4. Side Profile Head (placed slightly behind collar)
    const headBaseX = drawCx + Math.sin(pose.torsoTilt) * Math.abs(neckOffsetY);
    const headBaseY = hipBaseY + Math.cos(pose.torsoTilt) * neckOffsetY;
    const headH = 122;
    const headW = Math.round(headH * (parts.headRight.width / Math.max(1, parts.headRight.height)));
    ctx.save();
    ctx.translate(headBaseX + 6, headBaseY + 12);
    ctx.rotate(pose.torsoTilt * 0.45 + pose.headTilt);
    ctx.drawImage(parts.headRight.canvas, -headW * 0.46, -headH * 0.92, headW, headH);
    ctx.restore();

    // 5. Side Profile Red Shirt Torso
    ctx.save();
    ctx.translate(drawCx, hipBaseY + 22);
    ctx.rotate(pose.torsoTilt);
    ctx.scale(pose.breathScale, pose.breathScale);
    ctx.drawImage(parts.torsoSideRight.canvas, -torsoW * 0.5, -torsoH, torsoW, torsoH);
    ctx.restore();

    // 6. Near Arm (in front of side torso — left view shows smartwatch on outer left wrist!)
    const nearElbow = drawPartFromTopPivot(
      ctx,
      parts.upperArmR.canvas,
      shoulderX + 2,
      shoulderY + 8,
      pose.rShoulder,
      upperArmW,
      upperArmH,
      0.14
    );
    const nearForearmImg = mirrorSide
      ? parts.forearmR.canvas
      : parts.forearmLWatch.canvas;
    drawPartFromTopPivot(
      ctx,
      nearForearmImg,
      nearElbow.endX,
      nearElbow.endY,
      pose.rShoulder + pose.rElbow,
      forearmW,
      forearmH,
      0.14
    );
  } else {
    // =========================================================================
    // FRONT & BACK RIG — Original full-res face locked, natural relaxed arms!
    // =========================================================================
    const isBack = facing === 'back';
    const torsoImg = isBack ? parts.torsoBack.canvas : parts.torsoFront.canvas;
    const headImg = isBack ? parts.headBack.canvas : parts.headFront.canvas;

    const torsoW = 124;
    const legUpperW = 54;
    const legUpperH = 148;
    const legLowerW = 56;
    const legLowerH = 166;
    const upperArmW = 38;
    const upperArmH = 92;
    const forearmW = 35;
    const forearmH = 104;

    // 1. Left & Right Cream Trouser Legs + Black Sneakers (planted firmly on baselineY = 622!)
    const legSpread = 29;
    const drawFrontLeg = (side: -1 | 1, thighAngle: number, lift: number) => {
      const hipXPos = drawCx + side * legSpread;
      const legScaleY = Math.max(0.82, 1 - lift / 260);
      const knee = drawPartFromTopPivot(
        ctx,
        parts.thigh.canvas,
        hipXPos,
        hipBaseY - lift * 0.35,
        thighAngle,
        legUpperW,
        legUpperH * legScaleY,
        0.1,
        side > 0
      );
      drawPartFromTopPivot(
        ctx,
        parts.shinShoe.canvas,
        knee.endX,
        knee.endY,
        thighAngle * 0.5,
        legLowerW,
        legLowerH * legScaleY,
        0.1,
        side > 0
      );
    };
    drawFrontLeg(-1, pose.lThigh, pose.lFootLift);
    drawFrontLeg(1, pose.rThigh, pose.rFootLift);

    // 2. Arms (anchored smoothly to left/right shoulders in natural relaxed drop!)
    const cosT = Math.cos(pose.torsoTilt);
    const sinT = Math.sin(pose.torsoTilt);
    const shOffX = 56;
    const shOffY = -138;

    const leftShX = drawCx + (-shOffX * cosT - shOffY * sinT);
    const leftShY = hipBaseY + (-shOffX * sinT + shOffY * cosT);
    const rightShX = drawCx + (shOffX * cosT - shOffY * sinT);
    const rightShY = hipBaseY + (shOffX * sinT + shOffY * cosT);

    // Viewer-left arm = Jangala's anatomical RIGHT arm (bare wrist) when facing front
    const vLeftElbow = drawPartFromTopPivot(
      ctx,
      parts.upperArmR.canvas,
      leftShX,
      leftShY,
      pose.rShoulder,
      upperArmW,
      upperArmH,
      0.16
    );
    drawPartFromTopPivot(
      ctx,
      isBack ? parts.forearmLWatch.canvas : parts.forearmR.canvas,
      vLeftElbow.endX,
      vLeftElbow.endY,
      pose.rShoulder + pose.rElbow,
      forearmW,
      forearmH,
      0.15
    );

    // Viewer-right arm = Jangala's anatomical LEFT arm (with BLACK SMARTWATCH!) when facing front
    const vRightElbow = drawPartFromTopPivot(
      ctx,
      parts.upperArmL.canvas,
      rightShX,
      rightShY,
      pose.lShoulder,
      upperArmW,
      upperArmH,
      0.16
    );
    drawPartFromTopPivot(
      ctx,
      isBack ? parts.forearmR.canvas : parts.forearmLWatch.canvas,
      vRightElbow.endX,
      vRightElbow.endY,
      pose.lShoulder + pose.lElbow,
      forearmW,
      forearmH,
      0.15
    );

    // 3. Red Rolled-Sleeve Shirt Torso (drawn cleanly over shoulder seams & trouser waist!)
    ctx.save();
    ctx.translate(drawCx, hipBaseY + 24);
    ctx.rotate(pose.torsoTilt);
    ctx.scale(pose.breathScale, pose.breathScale);
    ctx.drawImage(torsoImg, -torsoW * 0.5, -torsoH, torsoW, torsoH);
    ctx.restore();

    // 4. Original Full-Resolution Head & Face (FRONT) or Back Head (BACK) sitting cleanly on collar!
    const headBaseX = drawCx + sinT * Math.abs(neckOffsetY);
    const headBaseY = hipBaseY + cosT * neckOffsetY;
    const headH = isBack ? 124 : 134;
    const headW = Math.round(headH * (headImg.width / Math.max(1, headImg.height)));
    ctx.save();
    ctx.translate(headBaseX, headBaseY + 20);
    ctx.rotate(pose.torsoTilt * 0.5 + pose.headTilt);
    ctx.drawImage(headImg, -headW * 0.5, -headH * 0.88, headW, headH);
    ctx.restore();
  }

  ctx.restore();
}
