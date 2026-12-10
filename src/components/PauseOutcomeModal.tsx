import React from 'react';
import type { HudSnapshot } from '../game/types';

interface PauseOutcomeModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

export const PauseOutcomeModal: React.FC<PauseOutcomeModalProps> = ({
  hud,
  onResume,
  onRestart,
  onExitToTitle,
}) => {
  const isGameOver = hud.phase === 'gameover';
  const heading = isGameOver
    ? hud.outcomeReason === 'busted'
      ? 'BUSTED BY VALLEY PATROL'
      : 'WASTED IN KATHMANDU'
    : 'VALLEY PAUSED';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className="w-full max-w-md bg-[#15120e] border border-amber-500/35 rounded-xl p-6 shadow-2xl text-center"
      >
        <h2 className="font-display text-3xl font-bold tracking-wider text-amber-400">
          {heading}
        </h2>
        <p className="mt-1 text-xs text-[#d6cdc0]">
          {hud.districtLabel} · {hud.coop.roomId}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-left">
          <div className="p-3 rounded-lg bg-[#1d1813] border border-white/10">
            <div className="text-[11px] text-[#a89f91]">Cash</div>
            <div className="font-mono-num text-base font-bold text-amber-400">
              रू {hud.cash}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#1d1813] border border-white/10">
            <div className="text-[11px] text-[#a89f91]">Respect</div>
            <div className="font-mono-num text-base font-bold text-white">
              {hud.respect}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#1d1813] border border-white/10">
            <div className="text-[11px] text-[#a89f91]">Contracts</div>
            <div className="font-mono-num text-base font-bold text-emerald-400">
              {hud.missionsCompleted}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {!isGameOver && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-[#120f0c] font-bold text-sm rounded-lg cursor-pointer"
            >
              Resume Valley
            </button>
          )}
          <button
            type="button"
            data-start={isGameOver ? 'true' : undefined}
            onClick={onRestart}
            className={`w-full py-2.5 font-bold text-sm rounded-lg cursor-pointer ${
              isGameOver
                ? 'bg-amber-500 hover:bg-amber-400 text-[#120f0c]'
                : 'bg-[#251f19] hover:bg-[#312921] text-[#f5efe6] border border-white/10'
            }`}
          >
            {isGameOver ? 'Try Again' : 'Restart Run'}
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full py-2 text-xs font-semibold text-[#cfc5b7] hover:text-white cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
