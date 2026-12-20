import React from 'react';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jogo Pausado"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#091118]/78 p-4"
    >
      <div className="w-full max-w-md bg-[#091118] border border-[#CEA17A] p-7 gothic-clip-panel flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1.5">
          <div className="w-24 h-[1px] bg-[#CEA17A]/60" />
          <h2 className="font-cinzel text-2xl font-bold tracking-[0.26em] uppercase text-[#CEA17A]">
            Pausado
          </h2>
          <span className="text-[14px] font-bold uppercase text-[#D6C5B0]">
            APORIA · Crônicas de Aenara
          </span>
        </div>

        <div className="w-full grid grid-cols-3 gap-2 text-center">
          <div className="bg-[#111D29] border border-[#CEA17A]/40 py-2.5 px-2">
            <div className="font-cinzel text-lg font-bold tabular-nums text-[#F6E4CA]">
              {hud.dummyTotalDamage}
            </div>
            <div className="font-cinzel text-[9px] tracking-[0.16em] uppercase text-[#CEA17A]">
              Dano Total
            </div>
          </div>
          <div className="bg-[#111D29] border border-[#CEA17A]/40 py-2.5 px-2">
            <div className="font-cinzel text-lg font-bold tabular-nums text-[#F6E4CA]">
              {hud.dummyHitCount}
            </div>
            <div className="font-cinzel text-[9px] tracking-[0.16em] uppercase text-[#CEA17A]">
              Golpes
            </div>
          </div>
          <div className="bg-[#111D29] border border-[#CEA17A]/40 py-2.5 px-2">
            <div className="font-cinzel text-lg font-bold tabular-nums text-[#F6E4CA]">
              {hud.comboStacks}/{hud.maxStacks}
            </div>
            <div className="font-cinzel text-[9px] tracking-[0.16em] uppercase text-[#CEA17A]">
              Stacks
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="cursor-pointer w-full py-3 bg-[#5D020A] border border-[#CEA17A] text-[#F6E4CA] font-cinzel text-sm font-bold tracking-[0.22em] uppercase hover:bg-[#7A0913] transition-colors gothic-clip-btn"
          >
            Retomar
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="cursor-pointer w-full py-2.5 bg-[#111D29] border border-[#CEA17A]/60 text-[#E7D8C5] font-cinzel text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#192A3B] transition-colors gothic-clip-btn"
          >
            Reiniciar Pátio
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="cursor-pointer w-full py-2.5 bg-transparent border border-[#CEA17A]/35 text-[#C7B6A2] font-cinzel text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#111D29] transition-colors gothic-clip-btn"
          >
            Tela Inicial
          </button>
        </div>
      </div>
    </div>
  );
};
