import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '../store/GameStore';

/**
 * Circular open-world radar minimap rendered cleanly via HTML5 Canvas.
 */
export const CircularMiniMap: React.FC<{ onExpand: () => void }> = ({ onExpand }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerPos = useGameStore((s) => s.playerPos);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const entities = useGameStore((s) => s.minimapEntities);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 128;
    const cx = size / 2;
    const cy = size / 2;
    const radarRange = 78; // world meters visible to edge
    const scale = (size * 0.46) / radarRange;

    ctx.clearRect(0, 0, size, size);

    // Circular radar background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#1b2418';
    ctx.fillRect(0, 0, size, size);

    const toMap = (wx: number, wz: number) => ({
      mx: cx + (wx - playerPos.x) * scale,
      my: cy + (wz - playerPos.z) * scale,
    });

    // Pond silhouette
    const pond = toMap(-48, -28);
    ctx.fillStyle = '#1d5b72';
    ctx.beginPath();
    ctx.ellipse(pond.mx, pond.my, 14 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main asphalt roads
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = Math.max(4, 10 * scale);
    const nsStart = toMap(0, -80);
    const nsEnd = toMap(0, 95);
    ctx.beginPath();
    ctx.moveTo(nsStart.mx, nsStart.my);
    ctx.lineTo(nsEnd.mx, nsEnd.my);
    ctx.stroke();

    const ewStart = toMap(-88, 0);
    const ewEnd = toMap(88, 0);
    ctx.beginPath();
    ctx.moveTo(ewStart.mx, ewStart.my);
    ctx.lineTo(ewEnd.mx, ewEnd.my);
    ctx.stroke();

    // Entities (shops, landmarks, vehicles, NPCs, mission target)
    let targetEnt: { x: number; z: number } | null = null;
    for (const e of entities) {
      if (e.type === 'target') {
        targetEnt = e;
        continue;
      }
      const p = toMap(e.x, e.z);
      if (e.type === 'shop') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(p.mx - 2.5, p.my - 2.5, 5, 5);
      } else if (e.type === 'vehicle') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.mx, p.my, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'npc') {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(p.mx, p.my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(p.mx - 2, p.my - 2, 4, 4);
      }
    }

    // Active Mission Objective Marker (clamped to radar edge if far away)
    if (targetEnt) {
      const dx = (targetEnt.x - playerPos.x) * scale;
      const dy = (targetEnt.z - playerPos.z) * scale;
      const d = Math.hypot(dx, dy);
      const maxR = cx - 9;
      const clampedX = d > maxR ? cx + (dx / d) * maxR : cx + dx;
      const clampedY = d > maxR ? cy + (dy / d) * maxR : cy + dy;

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c1622';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player heading arrow in center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer brass compass border
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.stroke();

    // North indicator
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, 13);
  }, [playerPos, playerYaw, entities]);

  return (
    <button
      onClick={onExpand}
      title="Open Full Village Map (M)"
      className="relative h-28 w-28 sm:h-32 sm:w-32 rounded-full overflow-hidden shadow-xl active:scale-95 transition-transform focus:outline-none"
    >
      <canvas ref={canvasRef} width={128} height={128} className="h-full w-full" />
    </button>
  );
};

/**
 * Full-screen interactive Telugu Village Map modal (toggled via M key or tapping Minimap).
 */
export const FullVillageMapModal: React.FC = () => {
  const showFullMap = useGameStore((s) => s.showFullMap);
  const setModal = useGameStore((s) => s.setModal);
  const playerPos = useGameStore((s) => s.playerPos);
  const entities = useGameStore((s) => s.minimapEntities);

  if (!showFullMap) return null;

  const mapSize = 420;
  const worldSpan = 210;
  const toPx = (wx: number, wz: number) => ({
    left: `${((wx + worldSpan / 2) / worldSpan) * 100}%`,
    top: `${((wz + worldSpan / 2) / worldSpan) * 100}%`,
  });

  const landmarks = entities.filter((e) => e.type === 'shop' || e.type === 'landmark');
  const target = entities.find((e) => e.type === 'target');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-amber-500/35 bg-[#18110c] p-5 text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-300">
              Jangala Village Map
            </h2>
            <p className="font-telugu text-xs text-stone-400">
              జంగాలా గ్రామ పటం · Press M or Esc to close
            </p>
          </div>
          <button
            onClick={() => setModal(null)}
            className="rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className="relative mt-4 mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-xl border border-stone-700 bg-[#23321e]"
          style={{ maxHeight: mapSize }}
        >
          {/* Main N-S & E-W Roads */}
          <div className="absolute left-1/2 top-0 bottom-0 w-4 -translate-x-1/2 bg-stone-700/85" />
          <div className="absolute top-1/2 left-0 right-0 h-3.5 -translate-y-1/2 bg-stone-700/85" />
          {/* Pond */}
          <div
            className="absolute rounded-full bg-sky-700/75 border border-sky-400/30"
            style={{ left: '20%', top: '31%', width: '14%', height: '11%' }}
          />

          {/* Landmarks */}
          {landmarks.map((l, idx) => {
            const pos = toPx(l.x, l.z);
            return (
              <div
                key={`${l.label}_${idx}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={pos}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full border border-black ${
                    l.type === 'shop' ? 'bg-amber-400' : 'bg-stone-200'
                  }`}
                />
                <span className="mt-0.5 whitespace-nowrap rounded bg-black/75 px-1 py-0.5 text-[9px] font-medium text-stone-100">
                  {l.label}
                </span>
              </div>
            );
          })}

          {/* Mission Target */}
          {target && (
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={toPx(target.x, target.z)}
            >
              <span className="block h-4 w-4 rounded-full border-2 border-red-900 bg-yellow-300 shadow-lg" />
            </div>
          )}

          {/* Jangala Player Dot */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={toPx(playerPos.x, playerPos.z)}
          >
            <span className="block h-3.5 w-3.5 rounded-full border-2 border-white bg-red-600 shadow-md" />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-stone-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600 border border-white" /> Jangala
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-300 border border-red-900" /> Objective
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Shops
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-stone-200" /> Landmarks
          </span>
        </div>
      </div>
    </div>
  );
};
