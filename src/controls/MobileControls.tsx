import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Flame,
  Hand,
  Music,
  Volume2,
  ArrowUp,
  Gauge,
  OctagonX,
} from 'lucide-react';
import { InputController } from '../controls/DesktopControls';
import { useGameStore } from '../store/GameStore';

interface MobileControlsProps {
  input: InputController | null;
}

/**
 * Multi-touch Android/iOS mobile controls with independent pointer tracking:
 * - Left virtual joystick (simultaneous movement)
 * - Right camera look drag zone
 * - Context-aware On-Foot buttons (Run, Jump, Interact, Dance, Vehicle)
 * - Vehicle buttons (Accelerate, Brake, Horn, Exit Vehicle)
 * Adjustable button size and safe-area padding with zero accidental scroll.
 */
export const MobileControls: React.FC<MobileControlsProps> = ({ input }) => {
  const showSetting = useGameStore((s) => s.controls.showTouchControls);
  const btnScale = useGameStore((s) => s.controls.mobileButtonScale);
  const isRiding = useGameStore((s) => s.isRidingVehicle);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const activeMiniGame = useGameStore((s) => s.activeMiniGame);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [runLocked, setRunLocked] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;
    setIsTouchDevice(hasTouch);
  }, []);

  if (screen !== 'playing' || isPaused || activeMiniGame !== null || !input) {
    return null;
  }

  const visible =
    showSetting === 'always' || (showSetting === 'auto' && isTouchDevice);
  if (!visible) return null;

  const maxR = 44 * btnScale;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const nx = d > 0.01 ? (dx / d) * (clamped / maxR) : 0;
    const ny = d > 0.01 ? (dy / d) * (clamped / maxR) : 0;
    setKnob({ x: nx * maxR, y: ny * maxR });
    input.mobileMoveX = nx;
    input.mobileMoveZ = -ny; // up on joystick = forward (+Z)
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    input.mobileMoveX = 0;
    input.mobileMoveZ = 0;
  };

  // Right-side camera look drag pad
  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    input.addMobileLookDelta(dx * 1.4, dy * 1.2);
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const btnSize = Math.round(52 * btnScale);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none safe-bottom safe-left safe-right">
      {/* Right-half invisible camera drag pad */}
      <div
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        className="absolute right-0 top-20 bottom-40 w-1/2 pointer-events-auto touch-none"
        aria-label="Camera look drag area"
      />

      {/* Left Virtual Movement Joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        style={{
          width: `${Math.round(118 * btnScale)}px`,
          height: `${Math.round(118 * btnScale)}px`,
        }}
        className="pointer-events-auto touch-none absolute bottom-6 left-5 flex items-center justify-center rounded-full border-2 border-amber-400/45 bg-[#150e09]/70"
      >
        <div
          style={{
            width: `${Math.round(48 * btnScale)}px`,
            height: `${Math.round(48 * btnScale)}px`,
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
          className="rounded-full border-2 border-amber-200 bg-amber-500/85 shadow-lg"
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto absolute bottom-5 right-5 flex flex-col items-end gap-2.5 touch-none">
        {/* Top Row: Dance / Vehicle / Horn */}
        <div className="flex items-center gap-2.5">
          {!isRiding && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.triggerDance();
              }}
              style={{ width: btnSize, height: btnSize }}
              className="flex flex-col items-center justify-center rounded-full border border-amber-400/50 bg-[#1f150e]/85 text-amber-200 active:scale-90"
              aria-label="Dance"
            >
              <Music className="h-4 w-4" />
              <span className="text-[9px] font-bold">Dance</span>
            </button>
          )}

          {isRiding && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.mobileHorn = true;
              }}
              onPointerUp={() => {
                input.mobileHorn = false;
              }}
              onPointerCancel={() => {
                input.mobileHorn = false;
              }}
              style={{ width: btnSize, height: btnSize }}
              className="flex flex-col items-center justify-center rounded-full border border-amber-400/50 bg-amber-600/85 text-stone-950 active:scale-90"
              aria-label="Horn"
            >
              <Volume2 className="h-4 w-4" />
              <span className="text-[9px] font-extrabold">Horn</span>
            </button>
          )}

          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              input.triggerVehicleToggle();
            }}
            style={{ width: btnSize, height: btnSize }}
            className="flex flex-col items-center justify-center rounded-full border border-sky-400/60 bg-sky-900/85 text-sky-100 active:scale-90"
            aria-label="Enter or Exit Vehicle"
          >
            <Bike className="h-4 w-4" />
            <span className="text-[9px] font-bold">{isRiding ? 'Exit' : 'Ride'}</span>
          </button>
        </div>

        {/* Bottom Primary Row */}
        {isRiding ? (
          <div className="flex items-center gap-3">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.mobileBrake = true;
              }}
              onPointerUp={() => {
                input.mobileBrake = false;
              }}
              onPointerCancel={() => {
                input.mobileBrake = false;
              }}
              style={{ width: Math.round(62 * btnScale), height: Math.round(56 * btnScale) }}
              className="flex flex-col items-center justify-center rounded-2xl border border-red-400/60 bg-red-800/85 text-white active:scale-95"
              aria-label="Brake"
            >
              <OctagonX className="h-5 w-5" />
              <span className="text-[10px] font-bold">Brake</span>
            </button>
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.mobileAccel = true;
              }}
              onPointerUp={() => {
                input.mobileAccel = false;
              }}
              onPointerCancel={() => {
                input.mobileAccel = false;
              }}
              style={{ width: Math.round(68 * btnScale), height: Math.round(68 * btnScale) }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-emerald-300/70 bg-emerald-700/90 text-white active:scale-95 shadow-lg"
              aria-label="Accelerate"
            >
              <Gauge className="h-5 w-5" />
              <span className="text-[10px] font-extrabold">Gas</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                const next = !runLocked;
                setRunLocked(next);
                input.mobileRun = next;
              }}
              style={{ width: btnSize, height: btnSize }}
              className={`flex flex-col items-center justify-center rounded-full border active:scale-90 ${
                runLocked
                  ? 'border-amber-300 bg-amber-500 text-stone-950'
                  : 'border-stone-500/60 bg-[#1f150e]/85 text-stone-100'
              }`}
              aria-label="Run"
            >
              <Flame className="h-4 w-4" />
              <span className="text-[9px] font-bold">Run</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.triggerInteract();
              }}
              style={{ width: Math.round(58 * btnScale), height: Math.round(58 * btnScale) }}
              className="flex flex-col items-center justify-center rounded-full border-2 border-amber-300/75 bg-amber-600/90 text-stone-950 active:scale-90 shadow-lg"
              aria-label="Interact"
            >
              <Hand className="h-5 w-5" />
              <span className="text-[10px] font-extrabold">Talk</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                input.mobileJump = true;
              }}
              onPointerUp={() => {
                input.mobileJump = false;
              }}
              onPointerCancel={() => {
                input.mobileJump = false;
              }}
              style={{ width: Math.round(58 * btnScale), height: Math.round(58 * btnScale) }}
              className="flex flex-col items-center justify-center rounded-full border-2 border-red-400/75 bg-red-700/90 text-white active:scale-90 shadow-lg"
              aria-label="Jump"
            >
              <ArrowUp className="h-5 w-5" />
              <span className="text-[10px] font-extrabold">Jump</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
