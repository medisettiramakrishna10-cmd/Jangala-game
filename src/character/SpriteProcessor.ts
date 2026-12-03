import * as THREE from 'three';
import { ExpressionId } from '../store/GameStore';
import { SpriteCalibrationOverrides } from '../store/SaveSystem';
import {
  BodyPartId,
  EXACT_PART_CROPS,
  EXPRESSION_ROIS,
  REFERENCE_ASSETS,
} from './CharacterIdentity';

export interface SegmentedPart {
  id: BodyPartId;
  canvas: HTMLCanvasElement;
  /** Original unmasked crop (used by the Manual Alpha-Mask Editor "Restore" brush) */
  rawCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  hasCustomMask: boolean;
}

export interface ProcessedCharacterAssets {
  parts: Record<BodyPartId, SegmentedPart>;
  originalCutoutCanvas: HTMLCanvasElement;
  originalCutoutTexture: THREE.CanvasTexture;
  originalCutoutDataUrl: string;
  expressions: Record<ExpressionId, string>;
  rawImages: {
    original: HTMLImageElement;
    assetsSheet: HTMLImageElement;
    spritesSheet: HTMLImageElement;
  };
  calibration: SpriteCalibrationOverrides;
  dispose: () => void;
}

const CUSTOM_MASK_STORAGE_KEY = 'jangala_custom_part_masks_v2';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Missing or unreadable character asset: ${src}`));
    img.src = src;
  });
}

function loadImageFromDataUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function loadSavedCustomMasks(): Partial<Record<BodyPartId, string>> {
  try {
    const raw = localStorage.getItem(CUSTOM_MASK_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<BodyPartId, string>>;
  } catch {
    return {};
  }
}

export function saveCustomPartMask(partId: BodyPartId, canvas: HTMLCanvasElement): void {
  try {
    const map = loadSavedCustomMasks();
    map[partId] = canvas.toDataURL('image/png');
    localStorage.setItem(CUSTOM_MASK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function clearCustomPartMask(partId?: BodyPartId): void {
  try {
    if (!partId) {
      localStorage.removeItem(CUSTOM_MASK_STORAGE_KEY);
      return;
    }
    const map = loadSavedCustomMasks();
    delete map[partId];
    localStorage.setItem(CUSTOM_MASK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

/**
 * Decontaminates semi-transparent boundary pixels by pulling interior foreground
 * RGB values outward, preventing light-paper or studio-gray halo rings around hair,
 * red shirt, skin, and sneakers.
 */
function defringeAndErodeAlpha(
  imgData: ImageData,
  erodePasses: number,
  bgR: number,
  bgG: number,
  bgB: number
): void {
  const { width: w, height: h, data } = imgData;

  // Optional crisp 1px outer alpha erosion to eliminate residual studio paper fringe
  for (let pass = 0; pass < erodePasses; pass++) {
    const alphaCopy = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const a = alphaCopy[p];
        if (a === 0) continue;
        const minNeighbor = Math.min(
          alphaCopy[p - 1],
          alphaCopy[p + 1],
          alphaCopy[p - w],
          alphaCopy[p + w]
        );
        if (minNeighbor === 0) {
          // Softly erode outer 1px shell only if color still resembles background
          const idx = p * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const bgDist = Math.hypot(r - bgR, g - bgG, b - bgB);
          if (bgDist < 58) {
            data[idx + 3] = 0;
          } else {
            data[idx + 3] = Math.round(a * 0.72);
          }
        }
      }
    }
  }

  // Color decontamination along semi-transparent edges (unmix background tint)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      const a = data[idx + 3];
      if (a === 0 || a >= 245) continue;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let cnt = 0;
      const neighbors = [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1];
      for (let k = 0; k < neighbors.length; k++) {
        const ni = neighbors[k] * 4;
        if (data[ni + 3] >= 240) {
          sumR += data[ni];
          sumG += data[ni + 1];
          sumB += data[ni + 2];
          cnt++;
        }
      }
      if (cnt > 0) {
        data[idx] = Math.round(sumR / cnt);
        data[idx + 1] = Math.round(sumG / cnt);
        data[idx + 2] = Math.round(sumB / cnt);
      }
    }
  }
}

/**
 * Keeps only the largest connected foreground island (plus major islands >= 8% of largest),
 * removing floating specks, stray shadows beneath shoes, and accidental text fragments.
 */
function pruneSmallComponents(imgData: ImageData, minRatio = 0.06): void {
  const { width: w, height: h, data } = imgData;
  const labels = new Int32Array(w * h);
  const sizes: number[] = [0];
  const queue = new Int32Array(w * h);
  let nextLabel = 1;

  for (let start = 0; start < w * h; start++) {
    if (labels[start] !== 0 || data[start * 4 + 3] < 40) continue;
    let head = 0;
    let tail = 0;
    labels[start] = nextLabel;
    queue[tail++] = start;
    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      const check = (np: number) => {
        if (labels[np] === 0 && data[np * 4 + 3] >= 40) {
          labels[np] = nextLabel;
          queue[tail++] = np;
        }
      };
      if (x > 0) check(p - 1);
      if (x + 1 < w) check(p + 1);
      if (y > 0) check(p - w);
      if (y + 1 < h) check(p + w);
    }
    sizes.push(tail);
    nextLabel++;
  }

  let maxSize = 0;
  for (let i = 1; i < sizes.length; i++) {
    if (sizes[i] > maxSize) maxSize = sizes[i];
  }
  const threshold = Math.max(24, Math.floor(maxSize * minRatio));
  for (let p = 0; p < w * h; p++) {
    const lbl = labels[p];
    if (lbl > 0 && sizes[lbl] < threshold) {
      data[p * 4 + 3] = 0;
    }
  }
}

function tightCropCanvas(
  canvas: HTMLCanvasElement,
  pad = 4
): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return canvas;

  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, minY - pad);
  const cw = Math.min(w - x0, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - y0, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d')!.drawImage(canvas, x0, y0, cw, ch, 0, 0, cw, ch);
  return out;
}

/**
 * Per-row studio background segmentation specifically built for the original full-res
 * studio photograph (image_4e7525a5.png). Handles both the mid-gray studio wall and
 * the lighter gray floor + removes soft floor drop shadows beneath sneakers cleanly.
 */
function segmentOriginalStudioPhoto(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tolerance: number,
  defringe: number,
  excludeRedShirt = false
): { canvas: HTMLCanvasElement; rawCanvas: HTMLCanvasElement } {
  const cw = Math.round(sw);
  const ch = Math.round(sh);
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = cw;
  rawCanvas.height = ch;
  rawCanvas.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(rawCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const data = imgData.data;

  // Sample exact studio background RGB on each horizontal row from left & right margins
  const rowBgR = new Float32Array(ch);
  const rowBgG = new Float32Array(ch);
  const rowBgB = new Float32Array(ch);
  for (let y = 0; y < ch; y++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let cnt = 0;
    for (let k = 0; k < 6; k++) {
      const lx = Math.min(cw - 1, k);
      const rx = Math.max(0, cw - 1 - k);
      for (const pxX of [lx, rx]) {
        const idx = (y * cw + pxX) * 4;
        const sat = Math.max(data[idx], data[idx + 1], data[idx + 2]) - Math.min(data[idx], data[idx + 1], data[idx + 2]);
        if (sat < 26) {
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          cnt++;
        }
      }
    }
    if (cnt > 0) {
      rowBgR[y] = r / cnt;
      rowBgG[y] = g / cnt;
      rowBgB[y] = b / cnt;
    } else {
      rowBgR[y] = 142;
      rowBgG[y] = 140;
      rowBgB[y] = 150;
    }
  }

  const visited = new Uint8Array(cw * ch);
  const bgMask = new Uint8Array(cw * ch);
  const queue = new Int32Array(cw * ch);
  let head = 0;
  let tail = 0;

  const isBg = (x: number, y: number): boolean => {
    const idx = (y * cw + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Exclude red shirt collar when isolating headFront cleanly
    if (excludeRedShirt && r - g > 34 && r > 76) return true;

    // Protect crimson shirt, warm skin, warm cream trousers, jet-black hair/shoes, and pure white shoe rubber soles
    if (!excludeRedShirt && r - g > 28 && r > 68) return false; // red shirt
    if (r > g + 7 && r - b > 14 && r > 86 && g > 56) return false; // skin
    if (lum > 152 && r - b > 14 && g - b > 8) return false; // cream trousers
    if (lum < 68) return false; // black hair / black sneaker upper
    if (y > ch * 0.91 && lum > 206 && r >= b - 3) return false; // white sneaker rubber sole!

    const dist = Math.hypot(r - rowBgR[y], g - rowBgG[y], b - rowBgB[y]);
    // Studio neutral gray backdrop + studio floor shadow (cool neutral gray, b >= r - 6, low saturation)
    const coolNeutral = sat < 24 && b >= r - 5 && lum > 82 && lum < 208;
    // Soft gray studio floor shadow right beneath shoes (bottom 10% of image)
    const floorShadow = y > ch * 0.89 && sat < 22 && lum > 72 && lum < 196 && b >= r - 4;
    return dist < tolerance * 0.95 || (coolNeutral && dist < tolerance * 1.45) || floorShadow;
  };

  const push = (x: number, y: number) => {
    if (x < 0 || x >= cw || y < 0 || y >= ch) return;
    const p = y * cw + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isBg(x, y)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < cw; x++) {
    push(x, 0);
    push(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    push(0, y);
    push(cw - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % cw;
    const y = (p - x) / cw;
    if (x > 0) push(x - 1, y);
    if (x + 1 < cw) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < ch) push(x, y + 1);
  }

  // Also seed trapped interior gaps (e.g. gap between legs in full-body cutout)
  if (!excludeRedShirt) {
    const midX = Math.floor(cw * 0.5);
    for (let y = Math.floor(ch * 0.58); y < Math.floor(ch * 0.92); y += 8) {
      push(midX, y);
    }
    while (head < tail) {
      const p = queue[head++];
      const x = p % cw;
      const y = (p - x) / cw;
      if (x > 0) push(x - 1, y);
      if (x + 1 < cw) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y + 1 < ch) push(x, y + 1);
    }
  }

  // Apply alpha mask
  for (let p = 0; p < cw * ch; p++) {
    if (bgMask[p]) data[p * 4 + 3] = 0;
  }

  // When isolating headFront from original photo, softly taper bottom neck edge so it sits behind the red shirt collar naturally
  if (excludeRedShirt) {
    const neckCutoff = Math.floor(ch * 0.9);
    for (let y = neckCutoff; y < ch; y++) {
      const fade = Math.max(0, 1 - (y - neckCutoff) / (ch - neckCutoff));
      for (let x = 0; x < cw; x++) {
        const idx = (y * cw + x) * 4;
        data[idx + 3] = Math.round(data[idx + 3] * fade);
      }
    }
  }

  pruneSmallComponents(imgData, 0.12);
  defringeAndErodeAlpha(imgData, defringe, 142, 140, 150);
  ctx.putImageData(imgData, 0, 0);

  return { canvas: tightCropCanvas(canvas, 3), rawCanvas };
}

/**
 * Clean solid warm-paper backdrop `[246, 239, 234]` segmentation for the high-res
 * modular body parts inside image_89f071d5.png. Strips all paper background, card
 * borders, and soft ground shadows beneath sneakers with zero white strips!
 */
function segmentWarmPaperPart(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tolerance: number,
  defringe: number,
  options?: {
    stripBottomShadow?: boolean;
    keepOnlyCenterX?: [number, number]; // normalized [minX, maxX] to carve A-pose arms off back torso
    verticalClip?: [number, number]; // normalized [minY, maxY]
  }
): { canvas: HTMLCanvasElement; rawCanvas: HTMLCanvasElement } {
  const cw = Math.round(sw);
  const ch = Math.round(sh);
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = cw;
  rawCanvas.height = ch;
  rawCanvas.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(rawCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const data = imgData.data;

  // Background color of image_89f071d5.png panels is uniform warm paper [246, 239, 234]
  const bgR = 246;
  const bgG = 239;
  const bgB = 234;

  const visited = new Uint8Array(cw * ch);
  const bgMask = new Uint8Array(cw * ch);
  const queue = new Int32Array(cw * ch);
  let head = 0;
  let tail = 0;

  const isBg = (x: number, y: number): boolean => {
    const idx = (y * cw + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 20) return true;

    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);

    // Strip thin card divider line (gray-blue line around RGB 120..185 on border edges)
    if ((x < 4 || x > cw - 5 || y < 4 || y > ch - 5) && sat < 18 && lum > 110) {
      return true;
    }

    // Protect warm cream trousers (r > b + 15), red shirt, skin, and dark sneakers
    if (r - g > 25 && r > 65) return false;
    if (r > g + 7 && r - b > 15 && r > 80 && g > 50) return false;
    if (lum < 95) return false;

    // Strip soft gray drop shadow directly beneath sneakers so zero white/gray strips remain under feet
    if (options?.stripBottomShadow && y > ch * 0.94 && sat < 16 && lum > 145) {
      return true;
    }

    return dist < tolerance * 0.85 || (lum > 228 && sat < 16);
  };

  const push = (x: number, y: number) => {
    if (x < 0 || x >= cw || y < 0 || y >= ch) return;
    const p = y * cw + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isBg(x, y)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < cw; x++) {
    push(x, 0);
    push(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    push(0, y);
    push(cw - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % cw;
    const y = (p - x) / cw;
    if (x > 0) push(x - 1, y);
    if (x + 1 < cw) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < ch) push(x, y + 1);
  }

  for (let p = 0; p < cw * ch; p++) {
    if (bgMask[p]) data[p * 4 + 3] = 0;
  }

  // Optional clean vertical / horizontal torso-only slicing (e.g. carving A-pose arms cleanly at shoulder seam)
  if (options?.verticalClip) {
    const yMin = Math.floor(options.verticalClip[0] * ch);
    const yMax = Math.floor(options.verticalClip[1] * ch);
    for (let y = 0; y < ch; y++) {
      if (y < yMin || y > yMax) {
        for (let x = 0; x < cw; x++) data[(y * cw + x) * 4 + 3] = 0;
      }
    }
  }
  if (options?.keepOnlyCenterX) {
    const xMin = Math.floor(options.keepOnlyCenterX[0] * cw);
    const xMax = Math.floor(options.keepOnlyCenterX[1] * cw);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (x < xMin || x > xMax) {
          data[(y * cw + x) * 4 + 3] = 0;
        }
      }
    }
  }

  pruneSmallComponents(imgData, 0.08);
  defringeAndErodeAlpha(imgData, defringe, bgR, bgG, bgB);
  ctx.putImageData(imgData, 0, 0);

  return { canvas: tightCropCanvas(canvas, 2), rawCanvas };
}

/**
 * Composites rolled red cuff + forearm + hand (including smartwatch on left wrist!)
 * into one crisp unified forearm texture pivoted cleanly at the elbow.
 */
function buildCompositeForearm(
  cuffCanvas: HTMLCanvasElement,
  handCanvas: HTMLCanvasElement
): HTMLCanvasElement {
  const w = Math.max(cuffCanvas.width, handCanvas.width) + 12;
  const cuffH = Math.round(cuffCanvas.height * 0.78);
  const handH = Math.round(handCanvas.height * 0.92);
  const overlap = 26;
  const h = cuffH + handH - overlap;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Draw forearm + hand underneath, then rolled red cuff overlapping smoothly at top
  const handW = Math.round(handCanvas.width * (handH / handCanvas.height));
  ctx.drawImage(
    handCanvas,
    (w - handW) * 0.5,
    cuffH - overlap,
    handW,
    handH
  );
  const cuffW = Math.round(cuffCanvas.width * (cuffH / cuffCanvas.height));
  ctx.drawImage(cuffCanvas, (w - cuffW) * 0.5, 0, cuffW, cuffH);

  return tightCropCanvas(out, 2);
}

/**
 * Splits a full leg canvas smoothly into an overlapping Upper Thigh + Lower Shin & Black Sneaker
 * with soft rounded knee caps so bending the knee during walking, running, jumping & bike riding
 * never produces a visible seam or gap!
 */
function splitLegIntoThighAndShin(legCanvas: HTMLCanvasElement): {
  thigh: HTMLCanvasElement;
  shinShoe: HTMLCanvasElement;
} {
  const w = legCanvas.width;
  const h = legCanvas.height;
  const kneeY = Math.round(h * 0.48);
  const overlap = Math.round(h * 0.08);

  const thigh = document.createElement('canvas');
  thigh.width = w;
  thigh.height = kneeY + overlap;
  const tctx = thigh.getContext('2d')!;
  tctx.drawImage(legCanvas, 0, 0, w, thigh.height, 0, 0, w, thigh.height);
  // Soft rounded feather at bottom of thigh for seamless knee overlap
  tctx.globalCompositeOperation = 'destination-in';
  const tg = tctx.createLinearGradient(0, kneeY - 4, 0, thigh.height);
  tg.addColorStop(0, 'rgba(0,0,0,1)');
  tg.addColorStop(1, 'rgba(0,0,0,0)');
  tctx.fillStyle = tg;
  tctx.fillRect(0, 0, w, thigh.height);

  const shinStart = Math.max(0, kneeY - overlap);
  const shinH = h - shinStart;
  const shinShoe = document.createElement('canvas');
  shinShoe.width = w;
  shinShoe.height = shinH;
  const sctx = shinShoe.getContext('2d')!;
  sctx.drawImage(legCanvas, 0, shinStart, w, shinH, 0, 0, w, shinH);
  // Soft rounded top cap at knee
  sctx.globalCompositeOperation = 'destination-in';
  const sg = sctx.createLinearGradient(0, 0, 0, overlap + 6);
  sg.addColorStop(0, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(0,0,0,1)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, w, shinH);

  return { thigh, shinShoe };
}

export class SpriteProcessor {
  private rawImages: {
    original: HTMLImageElement;
    assetsSheet: HTMLImageElement;
    spritesSheet: HTMLImageElement;
  } | null = null;

  public async loadReferenceImages(
    onProgress?: (pct: number, detail: string) => void
  ): Promise<{
    original: HTMLImageElement;
    assetsSheet: HTMLImageElement;
    spritesSheet: HTMLImageElement;
  }> {
    if (this.rawImages) return this.rawImages;
    onProgress?.(12, 'Loading full-resolution original Jangala photograph...');
    const original = await loadImage(REFERENCE_ASSETS.original);
    onProgress?.(26, 'Loading modular high-res photographic body parts...');
    const assetsSheet = await loadImage(REFERENCE_ASSETS.assetsSheet);
    onProgress?.(38, 'Loading photographic comedy facial expressions...');
    const spritesSheet = await loadImage(REFERENCE_ASSETS.spritesSheet);

    this.rawImages = { original, assetsSheet, spritesSheet };
    return this.rawImages;
  }

  public async buildCharacterAssets(
    calibration: SpriteCalibrationOverrides,
    onProgress?: (pct: number, detail: string) => void
  ): Promise<ProcessedCharacterAssets> {
    const imgs = await this.loadReferenceImages(onProgress);
    const tol = calibration.bgTolerance || 36;
    const defringe = calibration.edgeDefringe ?? 1;

    // 1. High-resolution original photo full-body cutout (Main Menu hero & reference)
    onProgress?.(46, 'Segmenting full-resolution original Jangala photograph...');
    const origFull = segmentOriginalStudioPhoto(
      imgs.original,
      0,
      0,
      imgs.original.width,
      imgs.original.height,
      tol,
      defringe,
      false
    );
    const originalCutoutTexture = new THREE.CanvasTexture(origFull.canvas);
    originalCutoutTexture.colorSpace = THREE.SRGBColorSpace;
    originalCutoutTexture.minFilter = THREE.LinearFilter;
    originalCutoutTexture.magFilter = THREE.LinearFilter;
    const originalCutoutDataUrl = origFull.canvas.toDataURL('image/png');

    // 2. Original full-resolution Front Head & Face directly from image_4e7525a5.png (STRICT IDENTITY LOCK)
    onProgress?.(56, 'Locking exact original photographic face pixels...');
    const hc = EXACT_PART_CROPS.origHeadFront;
    const headFrontSeg = segmentOriginalStudioPhoto(
      imgs.original,
      hc.x,
      hc.y,
      hc.w,
      hc.h,
      tol,
      defringe,
      true
    );

    // 3. Modular High-Res Photographic Parts from image_89f071d5.png (clean uniform paper background)
    onProgress?.(66, 'Extracting high-res profile heads, red shirt torsos & smartwatch arms...');
    const headRightSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.headRightProfile.x,
      EXACT_PART_CROPS.headRightProfile.y,
      EXACT_PART_CROPS.headRightProfile.w,
      EXACT_PART_CROPS.headRightProfile.h,
      tol,
      defringe
    );
    const headBackSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.headBack.x,
      EXACT_PART_CROPS.headBack.y,
      EXACT_PART_CROPS.headBack.w,
      EXACT_PART_CROPS.headBack.h,
      tol,
      defringe
    );
    const torsoFrontSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.torsoFront.x,
      EXACT_PART_CROPS.torsoFront.y,
      EXACT_PART_CROPS.torsoFront.w,
      EXACT_PART_CROPS.torsoFront.h,
      tol,
      defringe
    );

    // Back torso cleanly carved from BACK full-body view (removing A-pose outstretched arms at shoulder seams!)
    const torsoBackSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.backFullBody.x,
      EXACT_PART_CROPS.backFullBody.y,
      EXACT_PART_CROPS.backFullBody.w,
      EXACT_PART_CROPS.backFullBody.h,
      tol,
      defringe,
      {
        verticalClip: [0.105, 0.505],
        keepOnlyCenterX: [0.33, 0.67],
      }
    );

    // Side profile red shirt torso cleanly extracted from RIGHT SIDE full-body view
    const torsoSideSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.rightSideFullBody.x,
      EXACT_PART_CROPS.rightSideFullBody.y,
      EXACT_PART_CROPS.rightSideFullBody.w,
      EXACT_PART_CROPS.rightSideFullBody.h,
      tol,
      defringe,
      {
        verticalClip: [0.145, 0.54],
      }
    );

    // Rolled-sleeve upper arms, forearms, hands + authentic black smartwatch on left wrist
    const upperArmLSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.upperSleeveL.x,
      EXACT_PART_CROPS.upperSleeveL.y,
      EXACT_PART_CROPS.upperSleeveL.w,
      EXACT_PART_CROPS.upperSleeveL.h,
      tol,
      defringe
    );
    const upperArmRSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.upperSleeveR.x,
      EXACT_PART_CROPS.upperSleeveR.y,
      EXACT_PART_CROPS.upperSleeveR.w,
      EXACT_PART_CROPS.upperSleeveR.h,
      tol,
      defringe
    );
    const lowerCuffLSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.lowerSleeveL.x,
      EXACT_PART_CROPS.lowerSleeveL.y,
      EXACT_PART_CROPS.lowerSleeveL.w,
      EXACT_PART_CROPS.lowerSleeveL.h,
      tol,
      defringe
    );
    const lowerCuffRSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.lowerSleeveR.x,
      EXACT_PART_CROPS.lowerSleeveR.y,
      EXACT_PART_CROPS.lowerSleeveR.w,
      EXACT_PART_CROPS.lowerSleeveR.h,
      tol,
      defringe
    );
    const handRightSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.handRight.x,
      EXACT_PART_CROPS.handRight.y,
      EXACT_PART_CROPS.handRight.w,
      EXACT_PART_CROPS.handRight.h,
      tol,
      defringe
    );
    const handLeftWatchSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.handLeftWatch.x,
      EXACT_PART_CROPS.handLeftWatch.y,
      EXACT_PART_CROPS.handLeftWatch.w,
      EXACT_PART_CROPS.handLeftWatch.h,
      tol,
      defringe
    );

    const forearmRCanvas = buildCompositeForearm(lowerCuffRSeg.canvas, handRightSeg.canvas);
    const forearmLWatchCanvas = buildCompositeForearm(lowerCuffLSeg.canvas, handLeftWatchSeg.canvas);

    // 4. High-res Cream Trousers & Black Sneakers (zero studio shadow or white strip beneath soles!)
    onProgress?.(78, 'Segmenting cream trousers and black sneakers with clean foot soles...');
    const legFrontSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.legSingle.x,
      EXACT_PART_CROPS.legSingle.y,
      EXACT_PART_CROPS.legSingle.w,
      EXACT_PART_CROPS.legSingle.h,
      tol,
      defringe,
      { stripBottomShadow: true }
    );
    const frontLegSplit = splitLegIntoThighAndShin(legFrontSeg.canvas);

    const sideLegFullSeg = segmentWarmPaperPart(
      imgs.assetsSheet,
      EXACT_PART_CROPS.rightSideFullBody.x,
      EXACT_PART_CROPS.rightSideFullBody.y,
      EXACT_PART_CROPS.rightSideFullBody.w,
      EXACT_PART_CROPS.rightSideFullBody.h,
      tol,
      defringe,
      {
        verticalClip: [0.51, 0.992],
        stripBottomShadow: true,
      }
    );
    const sideLegSplit = splitLegIntoThighAndShin(sideLegFullSeg.canvas);

    const parts: Record<BodyPartId, SegmentedPart> = {
      headFront: {
        id: 'headFront',
        canvas: headFrontSeg.canvas,
        rawCanvas: headFrontSeg.rawCanvas,
        width: headFrontSeg.canvas.width,
        height: headFrontSeg.canvas.height,
        hasCustomMask: false,
      },
      headRight: {
        id: 'headRight',
        canvas: headRightSeg.canvas,
        rawCanvas: headRightSeg.rawCanvas,
        width: headRightSeg.canvas.width,
        height: headRightSeg.canvas.height,
        hasCustomMask: false,
      },
      headBack: {
        id: 'headBack',
        canvas: headBackSeg.canvas,
        rawCanvas: headBackSeg.rawCanvas,
        width: headBackSeg.canvas.width,
        height: headBackSeg.canvas.height,
        hasCustomMask: false,
      },
      torsoFront: {
        id: 'torsoFront',
        canvas: torsoFrontSeg.canvas,
        rawCanvas: torsoFrontSeg.rawCanvas,
        width: torsoFrontSeg.canvas.width,
        height: torsoFrontSeg.canvas.height,
        hasCustomMask: false,
      },
      torsoBack: {
        id: 'torsoBack',
        canvas: torsoBackSeg.canvas,
        rawCanvas: torsoBackSeg.rawCanvas,
        width: torsoBackSeg.canvas.width,
        height: torsoBackSeg.canvas.height,
        hasCustomMask: false,
      },
      torsoSideRight: {
        id: 'torsoSideRight',
        canvas: torsoSideSeg.canvas,
        rawCanvas: torsoSideSeg.rawCanvas,
        width: torsoSideSeg.canvas.width,
        height: torsoSideSeg.canvas.height,
        hasCustomMask: false,
      },
      upperArmL: {
        id: 'upperArmL',
        canvas: upperArmLSeg.canvas,
        rawCanvas: upperArmLSeg.rawCanvas,
        width: upperArmLSeg.canvas.width,
        height: upperArmLSeg.canvas.height,
        hasCustomMask: false,
      },
      upperArmR: {
        id: 'upperArmR',
        canvas: upperArmRSeg.canvas,
        rawCanvas: upperArmRSeg.rawCanvas,
        width: upperArmRSeg.canvas.width,
        height: upperArmRSeg.canvas.height,
        hasCustomMask: false,
      },
      forearmR: {
        id: 'forearmR',
        canvas: forearmRCanvas,
        rawCanvas: forearmRCanvas,
        width: forearmRCanvas.width,
        height: forearmRCanvas.height,
        hasCustomMask: false,
      },
      forearmLWatch: {
        id: 'forearmLWatch',
        canvas: forearmLWatchCanvas,
        rawCanvas: forearmLWatchCanvas,
        width: forearmLWatchCanvas.width,
        height: forearmLWatchCanvas.height,
        hasCustomMask: false,
      },
      thigh: {
        id: 'thigh',
        canvas: frontLegSplit.thigh,
        rawCanvas: frontLegSplit.thigh,
        width: frontLegSplit.thigh.width,
        height: frontLegSplit.thigh.height,
        hasCustomMask: false,
      },
      shinShoe: {
        id: 'shinShoe',
        canvas: frontLegSplit.shinShoe,
        rawCanvas: frontLegSplit.shinShoe,
        width: frontLegSplit.shinShoe.width,
        height: frontLegSplit.shinShoe.height,
        hasCustomMask: false,
      },
      sideLegUpper: {
        id: 'sideLegUpper',
        canvas: sideLegSplit.thigh,
        rawCanvas: sideLegSplit.thigh,
        width: sideLegSplit.thigh.width,
        height: sideLegSplit.thigh.height,
        hasCustomMask: false,
      },
      sideLegLower: {
        id: 'sideLegLower',
        canvas: sideLegSplit.shinShoe,
        rawCanvas: sideLegSplit.shinShoe,
        width: sideLegSplit.shinShoe.width,
        height: sideLegSplit.shinShoe.height,
        hasCustomMask: false,
      },
    };

    // 5. Apply any locally saved manual alpha-mask edits from the Alpha-Mask Editor
    const savedMasks = loadSavedCustomMasks();
    for (const partId of Object.keys(savedMasks) as BodyPartId[]) {
      const url = savedMasks[partId];
      if (!url || !parts[partId]) continue;
      const customImg = await loadImageFromDataUrl(url);
      if (customImg) {
        const c = document.createElement('canvas');
        c.width = customImg.width;
        c.height = customImg.height;
        c.getContext('2d')!.drawImage(customImg, 0, 0);
        parts[partId].canvas = c;
        parts[partId].width = c.width;
        parts[partId].height = c.height;
        parts[partId].hasCustomMask = true;
      }
    }

    // 6. Extract 8 circular UI comedy dialogue expression portraits cleanly
    onProgress?.(90, 'Extracting clean dialogue expression portraits...');
    const expressions = {} as Record<ExpressionId, string>;
    (Object.keys(EXPRESSION_ROIS) as ExpressionId[]).forEach((expId) => {
      const r = EXPRESSION_ROIS[expId];
      const ec = document.createElement('canvas');
      ec.width = 128;
      ec.height = 128;
      const ectx = ec.getContext('2d')!;
      ectx.beginPath();
      ectx.arc(64, 64, 62, 0, Math.PI * 2);
      ectx.closePath();
      ectx.clip();
      ectx.drawImage(
        imgs.spritesSheet,
        r.rx * imgs.spritesSheet.width,
        r.ry * imgs.spritesSheet.height,
        r.rw * imgs.spritesSheet.width,
        r.rh * imgs.spritesSheet.height,
        0,
        0,
        128,
        128
      );
      expressions[expId] = ec.toDataURL('image/png');
    });

    onProgress?.(98, 'Ready — 2D photographic skeletal rig assembled!');

    const dispose = () => {
      originalCutoutTexture.dispose();
    };

    return {
      parts,
      originalCutoutCanvas: origFull.canvas,
      originalCutoutTexture,
      originalCutoutDataUrl,
      expressions,
      rawImages: imgs,
      calibration,
      dispose,
    };
  }
}

export const spriteProcessor = new SpriteProcessor();
