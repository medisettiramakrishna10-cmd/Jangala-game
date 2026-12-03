import React from 'react';
import { X, CheckCircle2, Play } from 'lucide-react';
import { MISSION_DEFINITIONS } from '../missions/MissionDefinitions';
import { useGameStore } from '../store/GameStore';

interface MissionScreenProps {
  onSelectMission: (missionId: number) => void;
}

export const MissionAndInfoModals: React.FC<MissionScreenProps> = ({ onSelectMission }) => {
  const showMissionSelect = useGameStore((s) => s.showMissionSelect);
  const showHowToPlay = useGameStore((s) => s.showHowToPlay);
  const showCredits = useGameStore((s) => s.showCredits);
  const completedMissions = useGameStore((s) => s.completedMissions);
  const setModal = useGameStore((s) => s.setModal);

  if (showMissionSelect) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
        <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-amber-500/35 bg-[#18110c] text-stone-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
            <div>
              <h2 className="font-display text-xl font-bold text-amber-300">
                Mission Select (10 Village Adventures)
              </h2>
              <p className="font-telugu text-xs text-stone-400">
                Completed {completedMissions.length} / 10 · Any mission can be replayed anytime
              </p>
            </div>
            <button
              onClick={() => setModal(null)}
              className="rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="game-scroll grid sm:grid-cols-2 gap-3 overflow-y-auto p-6">
            {MISSION_DEFINITIONS.map((m) => {
              const done = completedMissions.includes(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => onSelectMission(m.id)}
                  className="group flex flex-col justify-between rounded-xl border border-stone-800 bg-[#221710] p-4 text-left hover:border-amber-500/60 hover:bg-[#2c1e14] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold text-amber-400">{m.code}</span>
                      <span className="font-mono-num text-stone-400">
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Done
                          </span>
                        ) : (
                          `+₹${m.rewardCoins}`
                        )}
                      </span>
                    </div>
                    <h3 className="font-display mt-1 text-base font-bold text-white group-hover:text-amber-300">
                      {m.title}
                    </h3>
                    <p className="font-telugu text-xs font-semibold text-amber-300/85">
                      {m.teluguTitle}
                    </p>
                    <p className="mt-1.5 text-xs text-stone-300 leading-relaxed">{m.summary}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-amber-400">
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Mission
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (showHowToPlay) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
        <div className="w-full max-w-xl rounded-2xl border border-amber-500/35 bg-[#18110c] p-6 text-stone-100 shadow-2xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-amber-300">How to Play</h2>
            <button
              onClick={() => setModal(null)}
              className="rounded-lg bg-stone-800 p-2 text-stone-300 hover:bg-stone-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 space-y-4 text-sm text-stone-300">
            <div>
              <h3 className="font-bold text-amber-200 text-xs uppercase tracking-wider">
                Desktop Controls
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <div><strong className="text-white">W A S D / Arrows</strong> — Move / Drive</div>
                <div><strong className="text-white">Mouse Drag</strong> — Rotate Camera</div>
                <div><strong className="text-white">Shift</strong> — Sprint / Run</div>
                <div><strong className="text-white">Space</strong> — Jump / Vehicle Brake</div>
                <div><strong className="text-white">E</strong> — Talk / Pick Up / Interact</div>
                <div><strong className="text-white">F</strong> — Mount / Exit Bike or Auto</div>
                <div><strong className="text-white">G</strong> — Telugu Folk Dance</div>
                <div><strong className="text-white">H</strong> — Vehicle Horn</div>
                <div><strong className="text-white">C</strong> — Cycle 5 Camera Modes</div>
                <div><strong className="text-white">M / Esc</strong> — Village Map / Pause</div>
              </div>
            </div>
            <div>
              <h3 className="font-bold text-amber-200 text-xs uppercase tracking-wider">
                Android &amp; Touch Controls
              </h3>
              <p className="mt-1 text-xs leading-relaxed">
                Use the left virtual joystick to walk or steer, drag the right half of the screen to rotate the camera, and tap the dedicated Run, Talk, Jump, Dance, Ride, Gas, Brake, and Horn buttons. Follow the glowing golden beacon and yellow radar marker to complete all 10 village missions!
              </p>
            </div>
          </div>
          <button
            onClick={() => setModal(null)}
            className="mt-6 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
          >
            Back to Village
          </button>
        </div>
      </div>
    );
  }

  if (showCredits) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#18110c] p-6 text-center text-stone-100 shadow-2xl">
          <h2 className="font-display text-2xl font-extrabold text-amber-300">JANGALA</h2>
          <p className="text-xs font-semibold tracking-[0.22em] text-amber-100/80 uppercase">
            The Village Legend
          </p>
          <p className="font-telugu mt-2 text-lg font-bold text-amber-400">
            మనోడు మామూలోడు కాదు!
          </p>
          <p className="mt-4 text-xs text-stone-300 leading-relaxed">
            A 2.5D photographic character 3D open-world comedy adventure celebrating Andhra Pradesh &amp; Telangana village life — featuring Jangala&apos;s authentic photographic identity, 10 handcrafted missions, motorcycle cruising, village cricket, folk dance, dynamic day-night &amp; weather, and offline PWA support.
          </p>
          <button
            onClick={() => setModal(null)}
            className="mt-6 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return null;
};
