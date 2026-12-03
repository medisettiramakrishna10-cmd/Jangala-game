import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Check,
  Eraser,
  Eye,
  Grid,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Sun,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AnimationName,
  BODY_PART_LABELS,
  BodyPartId,
  CHARACTER_IDENTITY,
  FacingDirection,
} from '../character/CharacterIdentity';
import {
  evaluatePose,
  renderPhotographicCharacterFrame,
} from '../character/PhotographicRigRenderer';
import {
  clearCustomPartMask,
  ProcessedCharacterAssets,
  saveCustomPartMask,
} from '../character/SpriteProcessor';
import { DEFAULT_CALIBRATION, useGameStore } from '../store/GameStore';
import { SpriteCalibrationOverrides } from '../store/SaveSystem';

interface AssetEditorProps {
  assets: ProcessedCharacterAssets | null;
  onApplyCalibration: (overrides: SpriteCalibrationOverrides) => Promise<void>;
  onMaskUpdated: () => void;
}

type EditorTab = 'preview' | 'mask' | 'tuning';
type MaskTool = 'erase' | 'restore' | 'refine';

const ANIM_LIST: { id: AnimationName; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'dance', label: 'Dance' },
  { id: 'bike', label: 'Bike' },
  { id: 'punch', label: 'Punch' },
  { id: 'pickup', label: 'Pick Up' },
  { id: 'reaction', label: 'React' },
];

const DIRECTIONS: { id: FacingDirection; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

const PART_IDS = Object.keys(BODY_PART_LABELS) as BodyPartId[];

function drawCheckerboard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sq = 14
): void {
  for (let y = 0; y < height; y += sq) {
    for (let x = 0; x < width; x += sq) {
      ctx.fillStyle = ((Math.floor(x / sq) + Math.floor(y / sq)) % 2 === 0)
        ? '#2c2824'
        : '#1f1c19';
      ctx.fillRect(x, y, sq, sq);
    }
  }
}

function drawDaylightBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundY: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#629cd9');
  sky.addColorStop(0.65, '#b8d7f0');
  sky.addColorStop(1, '#ecd9b5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);

  const ground = ctx.createLinearGradient(0, groundY, 0, height);
  ground.addColorStop(0, '#9e7c52');
  ground.addColorStop(1, '#6f5333');
  ctx.fillStyle = ground;
  ctx.fillRect(0, groundY, width, height - groundY);
}

/**
 * Character Debug Preview, Manual Alpha-Mask Editor & Segmentation Calibration Modal.
 * Accessible via Ctrl+Shift+E or Settings -> Character Debug & Asset Editor.
 */
export const AssetEditorModal: React.FC<AssetEditorProps> = ({
  assets,
  onApplyCalibration,
  onMaskUpdated,
}) => {
  const showAssetEditor = useGameStore((s) => s.showAssetEditor);
  const setModal = useGameStore((s) => s.setModal);
  const storedCal = useGameStore((s) => s.spriteCalibration);
  const updateSpriteCalibration = useGameStore((s) => s.updateSpriteCalibration);

  const [activeTab, setActiveTab] = useState<EditorTab>('preview');
  const [draft, setDraft] = useState<SpriteCalibrationOverrides>(storedCal);
  const [busy, setBusy] = useState(false);

  // Tab 1: Character Debug Preview state
  const [selectedDir, setSelectedDir] = useState<FacingDirection>('front');
  const [selectedAnim, setSelectedAnim] = useState<AnimationName>('idle');
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);
  const [transparentBackdrop, setTransparentBackdrop] = useState(true);
  const [showRuler, setShowRuler] = useState(true);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigScratchRef = useRef<HTMLCanvasElement | null>(null);

  // Tab 2: Manual Alpha-Mask Editor state
  const [selectedPart, setSelectedPart] = useState<BodyPartId>('headFront');
  const [maskTool, setMaskTool] = useState<MaskTool>('erase');
  const [brushRadius, setBrushRadius] = useState(10);
  const [zoom, setZoom] = useState(2);
  const [maskDirty, setMaskDirty] = useState(false);
  const [maskSavedNotice, setMaskSavedNotice] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const maskViewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskWorkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const isPaintingRef = useRef(false);
  const lastPaintPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setDraft(storedCal);
  }, [storedCal, showAssetEditor]);

  // Animation playback timer for Character Debug Preview
  useEffect(() => {
    if (!showAssetEditor || activeTab !== 'preview' || !playing) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const speed =
        selectedAnim === 'run'
          ? 10.5
          : selectedAnim === 'walk'
            ? 7.2
            : selectedAnim === 'dance'
              ? 8.5
              : selectedAnim === 'idle'
                ? 1.5
                : 3.4;
      setPhase((p) => (p + dt * speed) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [showAssetEditor, activeTab, playing, selectedAnim]);

  // Render main Character Debug Preview canvas (with 1.75m scale ruler & ground line)
  useEffect(() => {
    if (!showAssetEditor || activeTab !== 'preview' || !assets || !previewCanvasRef.current) {
      return;
    }

    if (!rigScratchRef.current) {
      const c = document.createElement('canvas');
      c.width = CHARACTER_IDENTITY.canvasWidth;
      c.height = CHARACTER_IDENTITY.canvasHeight;
      rigScratchRef.current = c;
    }
    const scratch = rigScratchRef.current;
    const sCtx = scratch.getContext('2d')!;

    const oneShotProgress = (phase / (Math.PI * 2)) % 1;
    const pose = evaluatePose(selectedAnim, selectedDir, phase, oneShotProgress);
    renderPhotographicCharacterFrame(
      sCtx,
      assets,
      selectedDir,
      pose,
      draft.footOffsetY
    );

    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;

    const scale = Math.min((W - 64) / scratch.width, (H - 20) / scratch.height);
    const drawW = scratch.width * scale;
    const drawH = scratch.height * scale;
    const offsetX = (W - drawW) * 0.5 + 14;
    const offsetY = (H - drawH) * 0.5;
    const groundY = offsetY + (CHARACTER_IDENTITY.footBaselineY + draft.footOffsetY) * scale;
    const standingPx = CHARACTER_IDENTITY.standingPixelHeight * scale;
    const headTopY = groundY - standingPx;

    if (transparentBackdrop) {
      drawCheckerboard(ctx, W, H, 14);
    } else {
      drawDaylightBackdrop(ctx, W, H, groundY);
      // Soft contact shadow matching 3D engine
      ctx.save();
      const grad = ctx.createRadialGradient(
        offsetX + drawW * 0.5,
        groundY + 2,
        2,
        offsetX + drawW * 0.5,
        groundY + 2,
        46
      );
      grad.addColorStop(0, 'rgba(18, 13, 9, 0.52)');
      grad.addColorStop(1, 'rgba(18, 13, 9, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(offsetX + drawW * 0.5, groundY + 2, 46, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw composed photographic character
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(scratch, offsetX, offsetY, drawW, drawH);

    // Draw 1.75m World Height Scale Ruler & Ground Alignment Line
    if (showRuler) {
      // Ground alignment baseline (0.00m)
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(44, groundY);
      ctx.lineTo(W - 8, groundY);
      ctx.stroke();

      // Head-top 1.75m target line
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(44, headTopY);
      ctx.lineTo(W - 8, headTopY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left vertical meter ruler
      ctx.strokeStyle = 'rgba(245, 240, 232, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(44, headTopY);
      ctx.lineTo(44, groundY);
      ctx.stroke();

      const ticks = [0, 0.5, 1.0, 1.5, CHARACTER_IDENTITY.heightMeters];
      ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const m of ticks) {
        const ty = groundY - (m / CHARACTER_IDENTITY.heightMeters) * standingPx;
        ctx.strokeStyle = m === 0 ? '#22c55e' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(39, ty);
        ctx.lineTo(48, ty);
        ctx.stroke();
        ctx.fillStyle = m === 0 ? '#4ade80' : '#fde68a';
        ctx.fillText(`${m.toFixed(2)}m`, 36, ty);
      }
    }
  }, [
    showAssetEditor,
    activeTab,
    assets,
    selectedDir,
    selectedAnim,
    phase,
    transparentBackdrop,
    showRuler,
    draft.footOffsetY,
  ]);

  // Render 4-Direction Scale Comparison Strip (proves identical 1.75m stature across all 4 directions!)
  useEffect(() => {
    if (!showAssetEditor || activeTab !== 'preview' || !assets || !compareCanvasRef.current) {
      return;
    }
    const canvas = compareCanvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;
    drawCheckerboard(ctx, W, H, 10);

    const scratch = document.createElement('canvas');
    scratch.width = CHARACTER_IDENTITY.canvasWidth;
    scratch.height = CHARACTER_IDENTITY.canvasHeight;
    const sCtx = scratch.getContext('2d')!;

    const colW = W / 4;
    const scale = (H - 26) / scratch.height;
    const drawW = scratch.width * scale;
    const drawH = scratch.height * scale;
    const offsetY = 6;
    const groundY = offsetY + (CHARACTER_IDENTITY.footBaselineY + draft.footOffsetY) * scale;
    const headTopY = groundY - CHARACTER_IDENTITY.standingPixelHeight * scale;

    // Shared 0.00m ground line & 1.75m head-top line
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(W, groundY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, headTopY);
    ctx.lineTo(W, headTopY);
    ctx.stroke();
    ctx.setLineDash([]);

    DIRECTIONS.forEach((d, idx) => {
      const idlePose = evaluatePose('idle', d.id, 0, 0);
      renderPhotographicCharacterFrame(sCtx, assets, d.id, idlePose, draft.footOffsetY);
      const cx = colW * idx + (colW - drawW) * 0.5;
      ctx.drawImage(scratch, cx, offsetY, drawW, drawH);

      ctx.fillStyle = d.id === selectedDir ? '#fbbf24' : '#d6d3d1';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label.toUpperCase(), colW * idx + colW * 0.5, H - 6);
    });
  }, [showAssetEditor, activeTab, assets, selectedDir, draft.footOffsetY, maskSavedNotice]);

  // Initialize Manual Alpha-Mask working canvas whenever selectedPart or tab changes
  const redrawMaskPreview = () => {
    const view = maskViewCanvasRef.current;
    const work = maskWorkCanvasRef.current;
    if (!view || !work) return;
    const targetW = Math.round(work.width * zoom);
    const targetH = Math.round(work.height * zoom);
    if (view.width !== targetW || view.height !== targetH) {
      view.width = targetW;
      view.height = targetH;
    }
    const ctx = view.getContext('2d')!;
    drawCheckerboard(ctx, view.width, view.height, Math.max(8, Math.round(8 * zoom)));
    ctx.imageSmoothingEnabled = zoom < 3;
    ctx.drawImage(work, 0, 0, view.width, view.height);
  };

  useEffect(() => {
    if (!showAssetEditor || activeTab !== 'mask' || !assets) return;
    const part = assets.parts[selectedPart];
    if (!part) return;
    const work = document.createElement('canvas');
    work.width = part.width;
    work.height = part.height;
    const wCtx = work.getContext('2d', { willReadFrequently: true })!;
    wCtx.drawImage(part.canvas, 0, 0);
    maskWorkCanvasRef.current = work;
    undoStackRef.current = [];
    setUndoCount(0);
    setMaskDirty(false);
    setMaskSavedNotice(false);
    redrawMaskPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAssetEditor, activeTab, assets, selectedPart]);

  useEffect(() => {
    if (showAssetEditor && activeTab === 'mask') {
      redrawMaskPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  if (!showAssetEditor) return null;

  const pushUndoSnapshot = () => {
    const work = maskWorkCanvasRef.current;
    if (!work) return;
    const wCtx = work.getContext('2d', { willReadFrequently: true })!;
    const snap = wCtx.getImageData(0, 0, work.width, work.height);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > 20) {
      undoStackRef.current.shift();
    }
    setUndoCount(undoStackRef.current.length);
  };

  const applyMaskBrushAt = (cx: number, cy: number) => {
    const work = maskWorkCanvasRef.current;
    const part = assets?.parts[selectedPart];
    if (!work || !part) return;
    const wCtx = work.getContext('2d', { willReadFrequently: true })!;
    const rawCtx = part.rawCanvas.getContext('2d', { willReadFrequently: true })!;

    const r = Math.max(1, Math.round(brushRadius));
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(work.width - 1, Math.ceil(cx + r));
    const y1 = Math.min(work.height - 1, Math.ceil(cy + r));
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (bw <= 0 || bh <= 0) return;

    const img = wCtx.getImageData(x0, y0, bw, bh);
    const data = img.data;
    const rawData =
      maskTool === 'restore' ? rawCtx.getImageData(x0, y0, bw, bh).data : null;

    if (maskTool === 'refine') {
      // Soft edge decontamination: gently trims semi-transparent edge halo pixels
      const alphaCopy = new Uint8ClampedArray(bw * bh);
      for (let i = 0; i < bw * bh; i++) alphaCopy[i] = data[i * 4 + 3];

      for (let py = 1; py < bh - 1; py++) {
        for (let px = 1; px < bw - 1; px++) {
          const dx = x0 + px - cx;
          const dy = y0 + py - cy;
          if (dx * dx + dy * dy > r * r) continue;
          const idx = py * bw + px;
          const a = alphaCopy[idx];
          if (a === 0) continue;
          const minN = Math.min(
            alphaCopy[idx - 1],
            alphaCopy[idx + 1],
            alphaCopy[idx - bw],
            alphaCopy[idx + bw]
          );
          if (minN < 140) {
            data[idx * 4 + 3] = Math.max(0, Math.round(a * 0.55));
          }
        }
      }
    } else {
      for (let py = 0; py < bh; py++) {
        for (let px = 0; px < bw; px++) {
          const dx = x0 + px - cx;
          const dy = y0 + py - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > r) continue;
          const off = (py * bw + px) * 4;
          if (maskTool === 'erase') {
            data[off + 3] = 0;
          } else if (maskTool === 'restore' && rawData) {
            data[off] = rawData[off];
            data[off + 1] = rawData[off + 1];
            data[off + 2] = rawData[off + 2];
            data[off + 3] = 255;
          }
        }
      }
    }

    wCtx.putImageData(img, x0, y0);
  };

  const getMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const view = maskViewCanvasRef.current;
    const work = maskWorkCanvasRef.current;
    if (!view || !work) return null;
    const rect = view.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * work.width;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * work.height;
    return { x, y };
  };

  const handleMaskPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getMaskPoint(e);
    if (!pt) return;
    pushUndoSnapshot();
    isPaintingRef.current = true;
    lastPaintPtRef.current = pt;
    applyMaskBrushAt(pt.x, pt.y);
    setMaskDirty(true);
    setMaskSavedNotice(false);
    redrawMaskPreview();
  };

  const handleMaskPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingRef.current) return;
    const pt = getMaskPoint(e);
    if (!pt) return;
    const prev = lastPaintPtRef.current || pt;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, brushRadius * 0.35)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      applyMaskBrushAt(prev.x + (pt.x - prev.x) * t, prev.y + (pt.y - prev.y) * t);
    }
    lastPaintPtRef.current = pt;
    redrawMaskPreview();
  };

  const handleMaskPointerUp = () => {
    isPaintingRef.current = false;
    lastPaintPtRef.current = null;
  };

  const handleUndoMask = () => {
    const work = maskWorkCanvasRef.current;
    const prev = undoStackRef.current.pop();
    if (!work || !prev) return;
    work.getContext('2d')!.putImageData(prev, 0, 0);
    setUndoCount(undoStackRef.current.length);
    setMaskDirty(true);
    redrawMaskPreview();
  };

  const handleSavePartMask = () => {
    const work = maskWorkCanvasRef.current;
    const part = assets?.parts[selectedPart];
    if (!work || !part) return;
    const pCtx = part.canvas.getContext('2d')!;
    pCtx.clearRect(0, 0, part.canvas.width, part.canvas.height);
    pCtx.drawImage(work, 0, 0);
    part.hasCustomMask = true;
    saveCustomPartMask(selectedPart, part.canvas);
    setMaskDirty(false);
    setMaskSavedNotice(true);
    onMaskUpdated();
  };

  const handleResetPartMask = async () => {
    clearCustomPartMask(selectedPart);
    setBusy(true);
    try {
      await onApplyCalibration(draft);
      setMaskDirty(false);
      setMaskSavedNotice(false);
    } finally {
      setBusy(false);
    }
  };

  const applyChanges = async (next: SpriteCalibrationOverrides) => {
    setBusy(true);
    try {
      updateSpriteCalibration(next);
      await onApplyCalibration(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col rounded-2xl border border-amber-500/40 bg-[#17110c] text-stone-100 shadow-2xl">
        {/* Header + Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-amber-300">
              Character Debug Preview &amp; Alpha-Mask Editor
            </h2>
            <p className="text-[11px] text-stone-400">
              {CHARACTER_IDENTITY.name} ({CHARACTER_IDENTITY.heightMeters.toFixed(2)}m fixed scale) — High-res photographic rig &amp; local RGBA alpha tools
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-stone-800 bg-[#100c09] p-1 text-xs">
              <button
                onClick={() => setActiveTab('preview')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTab === 'preview'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-amber-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Debug Preview
              </button>
              <button
                onClick={() => setActiveTab('mask')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTab === 'mask'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-amber-200'
                }`}
              >
                <Brush className="h-3.5 w-3.5" />
                Alpha-Mask Editor
              </button>
              <button
                onClick={() => setActiveTab('tuning')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTab === 'tuning'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-amber-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Calibration
              </button>
            </div>

            <button
              onClick={() => setModal(null)}
              className="rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700"
              aria-label="Close character debug editor"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* TAB 1: CHARACTER DEBUG PREVIEW */}
        {activeTab === 'preview' && (
          <div className="game-scroll grid md:grid-cols-[1.1fr_1fr] gap-5 overflow-y-auto p-5">
            {/* Left: Main 1.75m Rig Preview Canvas */}
            <div className="flex flex-col items-center rounded-xl border border-stone-800 bg-[#120d0a] p-4">
              <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex gap-1">
                  {DIRECTIONS.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDir(d.id)}
                      className={`rounded-lg px-2.5 py-1 font-semibold border ${
                        selectedDir === d.id
                          ? 'border-amber-400 bg-amber-500 text-stone-950'
                          : 'border-stone-700 bg-[#231912] text-stone-300 hover:border-amber-500/40'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => setTransparentBackdrop((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                      transparentBackdrop
                        ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                        : 'border-sky-500/60 bg-sky-950/60 text-sky-200'
                    }`}
                  >
                    {transparentBackdrop ? (
                      <>
                        <Grid className="h-3.5 w-3.5" /> Alpha Checker
                      </>
                    ) : (
                      <>
                        <Sun className="h-3.5 w-3.5" /> Daylight Ground
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowRuler((v) => !v)}
                    className={`rounded-lg border px-2 py-1 font-semibold ${
                      showRuler
                        ? 'border-amber-500/60 bg-amber-950/60 text-amber-200'
                        : 'border-stone-700 bg-stone-900 text-stone-400'
                    }`}
                  >
                    1.75m Ruler
                  </button>
                </div>
              </div>

              <canvas
                ref={previewCanvasRef}
                width={380}
                height={400}
                className="max-w-full rounded-xl border border-stone-700"
              />

              <div className="mt-3 flex w-full flex-wrap items-center justify-center gap-3 text-xs">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-1.5 font-semibold text-amber-300 hover:bg-stone-700"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.PI * 2}
                  step={0.05}
                  value={phase}
                  onChange={(e) => {
                    setPlaying(false);
                    setPhase(Number(e.target.value));
                  }}
                  className="w-40 accent-amber-500"
                />
                <span className="font-mono-num text-[11px] text-stone-400">
                  Phase {Math.round((phase / (Math.PI * 2)) * 360)}°
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-emerald-400">
                Green line = 0.00m sneaker ground contact · Gold dashed line = 1.75m head top
              </p>
            </div>

            {/* Right: Animation Selector + 4-Direction Scale Comparison Strip */}
            <div className="space-y-4">
              <div className="rounded-xl border border-stone-800 bg-[#201610] p-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  Animation Preview
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {ANIM_LIST.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        setSelectedAnim(a.id);
                        setPhase(0);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                        selectedAnim === a.id
                          ? 'border-amber-400 bg-amber-500 text-stone-950'
                          : 'border-stone-700 bg-[#17110c] text-stone-300 hover:border-amber-500/40'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-stone-800 bg-[#201610] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    4-Direction Scale &amp; Ground Lock
                  </h3>
                  <span className="font-mono-num text-[11px] text-emerald-400">
                    Identical 1.75m Stature
                  </span>
                </div>
                <canvas
                  ref={compareCanvasRef}
                  width={420}
                  height={165}
                  className="w-full rounded-lg border border-stone-700"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-stone-400">
                  Front view uses original full-resolution photographic face pixels. Back, Left, and Right views share the exact 572px standing height and bottom-center sneaker pivot so rotating the camera never changes character size.
                </p>
              </div>

              <div className="rounded-xl border border-stone-800 bg-[#201610] p-3.5 text-xs text-stone-300 space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-400">Character Texture Resolution</span>
                  <span className="font-mono-num text-amber-200">
                    {CHARACTER_IDENTITY.canvasWidth} × {CHARACTER_IDENTITY.canvasHeight} RGBA
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">World Height / Pivot</span>
                  <span className="font-mono-num text-amber-200">
                    {(CHARACTER_IDENTITY.heightMeters * draft.characterScale).toFixed(2)}m · Bottom-Center
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Idle Stance</span>
                  <span className="text-emerald-300 font-semibold">Relaxed Natural (No A-Pose)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MANUAL ALPHA-MASK EDITOR */}
        {activeTab === 'mask' && (
          <div className="game-scroll grid md:grid-cols-[240px_1fr] gap-5 overflow-y-auto p-5">
            {/* Left: Segmented Body Part Selector */}
            <div className="space-y-1.5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                Segmented Photographic Parts
              </h3>
              <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
                {PART_IDS.map((pid) => {
                  const isCustom = assets?.parts[pid]?.hasCustomMask;
                  return (
                    <button
                      key={pid}
                      onClick={() => setSelectedPart(pid)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        selectedPart === pid
                          ? 'border-amber-400 bg-amber-500/20 font-bold text-amber-200'
                          : 'border-stone-800 bg-[#201610] text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <span className="truncate">{BODY_PART_LABELS[pid]}</span>
                      {isCustom && (
                        <span className="ml-1.5 shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Saved
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Interactive Brush Canvas & Controls */}
            <div className="flex flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-[#201610] p-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setMaskTool('erase')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold ${
                      maskTool === 'erase'
                        ? 'border-rose-400 bg-rose-500 text-stone-950'
                        : 'border-stone-700 bg-[#17110c] text-stone-300'
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Erase BG
                  </button>
                  <button
                    onClick={() => setMaskTool('restore')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold ${
                      maskTool === 'restore'
                        ? 'border-emerald-400 bg-emerald-500 text-stone-950'
                        : 'border-stone-700 bg-[#17110c] text-stone-300'
                    }`}
                  >
                    <Brush className="h-3.5 w-3.5" />
                    Restore Photo
                  </button>
                  <button
                    onClick={() => setMaskTool('refine')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold ${
                      maskTool === 'refine'
                        ? 'border-amber-400 bg-amber-500 text-stone-950'
                        : 'border-stone-700 bg-[#17110c] text-stone-300'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Edge Refine
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-stone-400">Brush</label>
                  <input
                    type="range"
                    min={2}
                    max={32}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-20 accent-amber-500"
                  />
                  <span className="font-mono-num w-6 text-right text-amber-300">{brushRadius}</span>

                  <button
                    onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                    className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
                    title="Zoom Out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-num text-stone-300">{zoom.toFixed(1)}x</span>
                  <button
                    onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
                    className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
                    title="Zoom In"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Paintable Zoomable Canvas Container */}
              <div className="flex h-[320px] items-center justify-center overflow-auto rounded-xl border border-stone-800 bg-[#120d0a] p-4">
                <canvas
                  ref={maskViewCanvasRef}
                  onPointerDown={handleMaskPointerDown}
                  onPointerMove={handleMaskPointerMove}
                  onPointerUp={handleMaskPointerUp}
                  onPointerLeave={handleMaskPointerUp}
                  className="cursor-crosshair touch-none rounded border border-stone-700 shadow-lg"
                />
              </div>

              {/* Mask Save / Undo / Reset Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    disabled={undoCount === 0}
                    onClick={handleUndoMask}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-700 disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo ({undoCount})
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleResetPartMask()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-700 disabled:opacity-40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Auto Mask
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {maskSavedNotice && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      Saved locally &amp; applied to 3D rig
                    </span>
                  )}
                  <button
                    onClick={handleSavePartMask}
                    disabled={!maskDirty && !assets?.parts[selectedPart]?.hasCustomMask}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Mask Locally &amp; Apply
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AUTOMATIC SEGMENTATION & ALIGNMENT TUNING */}
        {activeTab === 'tuning' && (
          <div className="game-scroll grid md:grid-cols-2 gap-6 overflow-y-auto p-6">
            <div className="space-y-4 rounded-xl border border-stone-800 bg-[#201610] p-5 text-xs">
              <h3 className="text-sm font-bold text-amber-200">
                Photographic Foreground Segmentation &amp; Scale
              </h3>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>Studio &amp; Paper Matte Tolerance</span>
                  <span className="font-mono-num text-amber-300">{draft.bgTolerance}</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={72}
                  value={draft.bgTolerance}
                  onChange={(e) => setDraft({ ...draft, bgTolerance: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>Edge Halo Defringe Passes</span>
                  <span className="font-mono-num text-amber-300">{draft.edgeDefringe} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={draft.edgeDefringe}
                  onChange={(e) => setDraft({ ...draft, edgeDefringe: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>Foot Ground Contact Offset (px)</span>
                  <span className="font-mono-num text-amber-300">{draft.footOffsetY}px</span>
                </div>
                <input
                  type="range"
                  min={-16}
                  max={16}
                  value={draft.footOffsetY}
                  onChange={(e) => setDraft({ ...draft, footOffsetY: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>In-World Character Scale (Base 1.75m)</span>
                  <span className="font-mono-num text-amber-300">
                    {draft.characterScale.toFixed(2)}x (
                    {(CHARACTER_IDENTITY.heightMeters * draft.characterScale).toFixed(2)}m)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  value={draft.characterScale}
                  onChange={(e) =>
                    setDraft({ ...draft, characterScale: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-4">
              <div className="rounded-xl border border-stone-800 bg-[#201610] p-5 text-xs space-y-2.5">
                <h3 className="text-sm font-bold text-amber-200">
                  Identity Lock &amp; Local Cache
                </h3>
                <p className="leading-relaxed text-stone-300">
                  The front character face is locked directly to the uploaded full-resolution original photograph. All 14 modular photographic body parts are segmented with genuine RGBA alpha transparency and stored locally when manually refined.
                </p>
                {assets && (
                  <div className="pt-2 flex items-center gap-3">
                    <img
                      src={assets.originalCutoutDataUrl}
                      alt="Original Full-Res Cutout"
                      className="h-28 rounded-lg border border-stone-700 bg-[#120d0a] object-contain p-1"
                    />
                    <div className="space-y-1 text-[11px] text-stone-400">
                      <div className="font-semibold text-amber-200">Primary Identity Source</div>
                      <div>Original full-res studio photo cutout</div>
                      <div>Outfit: {CHARACTER_IDENTITY.outfitSummary}</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex gap-2.5">
                  <button
                    disabled={busy}
                    onClick={() => void applyChanges(draft)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-xs font-extrabold text-stone-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
                    {busy ? 'Re-segmenting Parts...' : 'Rebuild & Apply to 3D Game'}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      setDraft(DEFAULT_CALIBRATION);
                      void applyChanges(DEFAULT_CALIBRATION);
                    }}
                    className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                  >
                    Reset Defaults
                  </button>
                </div>

                <button
                  disabled={busy}
                  onClick={() => {
                    clearCustomPartMask();
                    void applyChanges(draft);
                  }}
                  className="w-full rounded-xl border border-rose-500/30 bg-rose-950/30 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/50 disabled:opacity-50"
                >
                  Clear All Saved Manual Part Masks &amp; Re-run Auto Segmentation
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
