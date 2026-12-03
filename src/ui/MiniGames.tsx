import React, { useEffect, useRef, useState } from 'react';
import { audioManager } from '../audio/AudioManager';
import { useGameStore } from '../store/GameStore';

/**
 * Mission 05 — Village Cricket Timing Mini-Game (smash 3 sixes / 18+ runs in 6 balls)
 * Mission 08 — Festival Folk Dance Rhythm Mini-Game (hit 10+ Telugu Dappu beats)
 */
export const MiniGameOverlay: React.FC = () => {
  const activeMiniGame = useGameStore((s) => s.activeMiniGame);
  const finishMiniGame = useGameStore((s) => s.finishMiniGame);
  const expressionMap = useGameStore((s) => s.expressionMap);

  if (!activeMiniGame) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
      {activeMiniGame === 'cricket' ? (
        <CricketMiniGame
          portrait={expressionMap.laugh || expressionMap.smile}
          onComplete={(won, score) => finishMiniGame(won, score)}
        />
      ) : (
        <DanceMiniGame
          portrait={expressionMap.wink || expressionMap.laugh}
          onComplete={(won, score) => finishMiniGame(won, score)}
        />
      )}
    </div>
  );
};

const CricketMiniGame: React.FC<{
  portrait?: string;
  onComplete: (won: boolean, score: number) => void;
}> = ({ portrait, onComplete }) => {
  const [runs, setRuns] = useState(0);
  const [ballsLeft, setBallsLeft] = useState(6);
  const [ballPos, setBallPos] = useState(0);
  const [feedback, setFeedback] = useState('Watch the ball & tap SWING in the gold sweet spot!');
  const posRef = useRef(0);
  const dirRef = useRef(1);
  const speedRef = useRef(1.45);
  const doneRef = useRef(false);
  const runsRef = useRef(0);
  const ballsRef = useRef(6);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      posRef.current += dirRef.current * speedRef.current * dt;
      if (posRef.current >= 1) {
        posRef.current = 1;
        dirRef.current = -1;
      } else if (posRef.current <= 0) {
        posRef.current = 0;
        dirRef.current = 1;
      }
      setBallPos(posRef.current);
      if (!doneRef.current) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleSwing = () => {
    if (doneRef.current) return;
    const distFromSweetSpot = Math.abs(posRef.current - 0.5);
    let scored = 0;
    if (distFromSweetSpot < 0.1) {
      scored = 6;
      setFeedback('సిక్సర్ మావా! MASSIVE SIX (+6 runs)!');
      audioManager.playMissionSuccess();
    } else if (distFromSweetSpot < 0.21) {
      scored = 4;
      setFeedback('సూపర్ ఫోర్! CRACKING FOUR (+4 runs)!');
      audioManager.playPickup();
    } else if (distFromSweetSpot < 0.34) {
      scored = 2;
      setFeedback('Good placement! +2 runs');
      audioManager.playFootstep(false);
    } else {
      scored = 0;
      setFeedback('ఓహ్! Swing & a miss! Watch the sweet spot!');
      audioManager.playComedyStinger();
    }

    runsRef.current += scored;
    ballsRef.current -= 1;
    speedRef.current = Math.min(2.15, speedRef.current + 0.1);
    setRuns(runsRef.current);
    setBallsLeft(ballsRef.current);

    if (runsRef.current >= 16) {
      doneRef.current = true;
      window.setTimeout(() => onComplete(true, runsRef.current), 900);
    } else if (ballsRef.current <= 0) {
      doneRef.current = true;
      window.setTimeout(() => onComplete(runsRef.current >= 16, runsRef.current), 900);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleSwing();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#1a130d] p-6 text-stone-100 shadow-2xl">
      <div className="flex items-center gap-3.5">
        {portrait && (
          <img
            src={portrait}
            alt="Jangala expression"
            className="h-14 w-14 rounded-full border-2 border-amber-400 object-cover"
          />
        )}
        <div>
          <h3 className="font-display text-xl font-bold text-amber-300">
            Village Cricket Over
          </h3>
          <p className="font-telugu text-xs text-amber-200/80">
            టార్గెట్: 16 పరుగులు (6 బంతుల్లో)
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-[#261b12] p-3">
          <div className="text-xs text-stone-400">Runs Scored</div>
          <div className="font-mono-num text-2xl font-extrabold text-amber-400">
            {runs} / 16
          </div>
        </div>
        <div className="rounded-xl bg-[#261b12] p-3">
          <div className="text-xs text-stone-400">Balls Remaining</div>
          <div className="font-mono-num text-2xl font-extrabold text-stone-100">
            {ballsLeft}
          </div>
        </div>
      </div>

      {/* Timing Bar */}
      <div className="mt-6">
        <div className="relative h-10 w-full overflow-hidden rounded-xl border border-stone-700 bg-stone-900">
          {/* 4-run green zone */}
          <div className="absolute inset-y-0 left-[29%] right-[29%] bg-emerald-600/35" />
          {/* 6-run gold sweet spot */}
          <div className="absolute inset-y-0 left-[40%] right-[40%] bg-amber-400/55 border-x border-amber-300" />
          {/* Moving cricket ball */}
          <div
            className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600 shadow-lg"
            style={{ left: `${ballPos * 100}%` }}
          />
        </div>
        <p className="font-telugu mt-3 min-h-[2.2rem] text-center text-sm font-semibold text-amber-200">
          {feedback}
        </p>
      </div>

      <div className="mt-4 flex gap-3">
        <button
          onClick={handleSwing}
          className="flex-1 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 py-3.5 text-base font-extrabold text-white hover:brightness-110 active:scale-95 transition-all"
        >
          SWING BAT (Space)
        </button>
        <button
          onClick={() => onComplete(false, runs)}
          className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 text-xs font-semibold text-stone-300 hover:bg-stone-700"
        >
          Quit
        </button>
      </div>
    </div>
  );
};

const DANCE_LANES = [
  { key: 'ArrowLeft', alt: 'KeyA', label: '←', color: 'bg-rose-600' },
  { key: 'ArrowDown', alt: 'KeyS', label: '↓', color: 'bg-amber-500' },
  { key: 'ArrowUp', alt: 'KeyW', label: '↑', color: 'bg-emerald-600' },
  { key: 'ArrowRight', alt: 'KeyD', label: '→', color: 'bg-sky-600' },
];

const DanceMiniGame: React.FC<{
  portrait?: string;
  onComplete: (won: boolean, score: number) => void;
}> = ({ portrait, onComplete }) => {
  const [targetLane, setTargetLane] = useState(0);
  const [hits, setHits] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [msg, setMsg] = useState('Tap the glowing Telugu Dappu beat step!');
  const targetGoal = 10;

  useEffect(() => {
    audioManager.setFestivalPercussion(true);
    const beatInterval = window.setInterval(() => {
      setTargetLane(Math.floor(Math.random() * 4));
    }, 950);
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(timer);
          window.clearInterval(beatInterval);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      audioManager.setFestivalPercussion(false);
      window.clearInterval(beatInterval);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (hits >= targetGoal) {
      onComplete(true, hits);
    } else if (timeLeft <= 0) {
      onComplete(hits >= targetGoal, hits);
    }
  }, [hits, timeLeft, onComplete]);

  const handlePress = (laneIdx: number) => {
    if (laneIdx === targetLane) {
      audioManager.playPickup();
      setHits((h) => h + 1);
      setMsg('మాస్ స్టెప్ జంగాలా! PERFECT BEAT!');
      setTargetLane(Math.floor(Math.random() * 4));
    } else {
      audioManager.playComedyStinger();
      setMsg('అరే స్టెప్ మిస్ అయింది! Hit the highlighted pad!');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = DANCE_LANES.findIndex((l) => l.key === e.code || l.alt === e.code);
      if (idx !== -1) {
        e.preventDefault();
        handlePress(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetLane]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#1a130d] p-6 text-stone-100 shadow-2xl">
      <div className="flex items-center gap-3.5">
        {portrait && (
          <img
            src={portrait}
            alt="Jangala dance expression"
            className="h-14 w-14 rounded-full border-2 border-amber-400 object-cover"
          />
        )}
        <div>
          <h3 className="font-display text-xl font-bold text-amber-300">
            Festival Folk Dance
          </h3>
          <p className="font-telugu text-xs text-amber-200/80">
            జాతర దప్పు దరువు · Hit {targetGoal} steps!
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-[#261b12] p-3">
          <div className="text-xs text-stone-400">Dance Steps</div>
          <div className="font-mono-num text-2xl font-extrabold text-amber-400">
            {hits} / {targetGoal}
          </div>
        </div>
        <div className="rounded-xl bg-[#261b12] p-3">
          <div className="text-xs text-stone-400">Time Left</div>
          <div className="font-mono-num text-2xl font-extrabold text-stone-100">
            {timeLeft}s
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2.5">
        {DANCE_LANES.map((lane, i) => {
          const active = i === targetLane;
          return (
            <button
              key={lane.label}
              onClick={() => handlePress(i)}
              className={`h-20 rounded-xl border-2 text-2xl font-black transition-transform active:scale-95 ${
                active
                  ? `${lane.color} border-yellow-200 text-white scale-105 shadow-lg`
                  : 'border-stone-700 bg-stone-800/90 text-stone-400'
              }`}
            >
              {lane.label}
            </button>
          );
        })}
      </div>

      <p className="font-telugu mt-4 text-center text-sm font-semibold text-amber-200">
        {msg}
      </p>

      <button
        onClick={() => onComplete(false, hits)}
        className="mt-4 w-full rounded-xl border border-stone-700 bg-stone-800 py-2.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
      >
        Exit Dance Floor
      </button>
    </div>
  );
};
