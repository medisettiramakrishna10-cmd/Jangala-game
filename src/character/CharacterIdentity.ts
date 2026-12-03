import { ExpressionId } from '../store/GameStore';

export type AnimationName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'dance'
  | 'bike'
  | 'reaction'
  | 'punch'
  | 'pickup';

export type FacingDirection = 'front' | 'back' | 'left' | 'right';

export type BodyPartId =
  | 'headFront'
  | 'headRight'
  | 'headBack'
  | 'torsoFront'
  | 'torsoBack'
  | 'torsoSideRight'
  | 'upperArmL'
  | 'upperArmR'
  | 'forearmR'
  | 'forearmLWatch'
  | 'thigh'
  | 'shinShoe'
  | 'sideLegUpper'
  | 'sideLegLower';

export const REFERENCE_ASSETS = {
  original: '/assets/aistudio/image_4e7525a5.png',
  assetsSheet: '/assets/aistudio/image_89f071d5.png',
  spritesSheet: '/assets/aistudio/image_3414cc27.png',
} as const;

export const CHARACTER_IDENTITY = {
  name: 'Jangala',
  teluguName: 'జంగాలా',
  tagline: 'మనోడు మామూలోడు కాదు!',
  /** Fixed physical world height in meters across all directions & states */
  heightMeters: 1.75,
  /** Fixed canvas dimensions (512x640 -> aspect 0.80 -> 1.40m x 1.75m plane) */
  canvasWidth: 512,
  canvasHeight: 640,
  /** Ground foot baseline Y inside the 640px canvas */
  footBaselineY: 622,
  /** Target standing head-to-heel height inside the 640px canvas */
  standingPixelHeight: 572,
  spriteAspect: 512 / 640,
  outfitSummary: 'Red rolled-sleeve shirt, cream trousers, black sneakers, black smartwatch',
} as const;

/**
 * Exact pixel-verified bounding boxes inside the uploaded reference images:
 * - image_4e7525a5.png (1024x1536): Primary full-resolution original photograph
 * - image_89f071d5.png (1536x1024): Clean warm-paper modular body parts & side/back views
 * - image_3414cc27.png (1536x1024): Used ONLY for the 8 circular UI dialogue expressions
 */
export const EXACT_PART_CROPS = {
  // Original full-res face + neck directly from image_4e7525a5.png (1024x1536)
  origHeadFront: { x: 404, y: 20, w: 216, h: 274 },

  // Modular high-res parts from image_89f071d5.png (1536x1024) on solid [246,239,234] backdrop
  headFrontSheet: { x: 492, y: 126, w: 170, h: 234 },
  headRightProfile: { x: 668, y: 136, w: 188, h: 224 },
  headBack: { x: 876, y: 124, w: 164, h: 230 },

  torsoFront: { x: 528, y: 418, w: 184, h: 278 },
  upperSleeveL: { x: 720, y: 426, w: 68, h: 126 },
  upperSleeveR: { x: 788, y: 432, w: 70, h: 120 },
  lowerSleeveL: { x: 720, y: 556, w: 68, h: 136 },
  lowerSleeveR: { x: 788, y: 556, w: 70, h: 136 },
  handRight: { x: 864, y: 448, w: 56, h: 132 },
  handLeftWatch: { x: 926, y: 450, w: 55, h: 130 },
  legSingle: { x: 980, y: 414, w: 66, h: 282 },

  // Clean Back & Side body silhouettes from FULL BODY VIEWS panel of image_89f071d5.png
  backFullBody: { x: 1300, y: 146, w: 206, h: 334 },
  rightSideFullBody: { x: 1356, y: 522, w: 80, h: 338 },
  leftSideFullBody: { x: 1156, y: 522, w: 80, h: 338 },
} as const;

/**
 * 8 dialogue facial expression thumbnails inside image_3414cc27.png (1536x1024).
 * Cropped tightly inside each circular face area to exclude any text labels underneath.
 */
export const EXPRESSION_ROIS: Record<
  ExpressionId,
  { rx: number; ry: number; rw: number; rh: number }
> = {
  neutral: { rx: 0.015, ry: 0.748, rw: 0.052, rh: 0.088 },
  smile: { rx: 0.073, ry: 0.748, rw: 0.052, rh: 0.088 },
  laugh: { rx: 0.132, ry: 0.748, rw: 0.052, rh: 0.088 },
  surprise: { rx: 0.191, ry: 0.748, rw: 0.052, rh: 0.088 },
  angry: { rx: 0.015, ry: 0.870, rw: 0.052, rh: 0.088 },
  think: { rx: 0.073, ry: 0.870, rw: 0.052, rh: 0.088 },
  wink: { rx: 0.132, ry: 0.870, rw: 0.052, rh: 0.088 },
  shout: { rx: 0.191, ry: 0.870, rw: 0.052, rh: 0.088 },
};

export const BODY_PART_LABELS: Record<BodyPartId, string> = {
  headFront: 'Original Front Face (Locked)',
  headRight: 'Right Profile Face',
  headBack: 'Back of Head',
  torsoFront: 'Front Red Shirt Torso',
  torsoBack: 'Back Red Shirt Torso',
  torsoSideRight: 'Side Red Shirt Torso',
  upperArmL: 'Left Rolled Upper Sleeve',
  upperArmR: 'Right Rolled Upper Sleeve',
  forearmR: 'Right Forearm & Hand',
  forearmLWatch: 'Left Forearm & Smartwatch',
  thigh: 'Upper Cream Trouser',
  shinShoe: 'Lower Trouser & Black Sneaker',
  sideLegUpper: 'Side Profile Thigh',
  sideLegLower: 'Side Profile Shin & Sneaker',
};
