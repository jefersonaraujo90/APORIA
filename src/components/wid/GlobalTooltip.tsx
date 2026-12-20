import React from 'react';

export interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  title: string;
  tag: string;
  body: string;
  math?: string;
}

interface GlobalTooltipProps {
  tooltip: TooltipState;
}

export const GlobalTooltip: React.FC<GlobalTooltipProps> = ({ tooltip }) => {
  if (!tooltip.visible) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const tooltipW = 320;
  const tooltipH = 176;
  const left = Math.max(
    12,
    tooltip.x + 18 + tooltipW > vw ? tooltip.x - tooltipW - 14 : tooltip.x + 18,
  );
  const top = Math.max(
    12,
    tooltip.y + 18 + tooltipH > vh ? tooltip.y - tooltipH - 12 : tooltip.y + 18,
  );

  return (
    <div
      style={{
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        width: `${tooltipW}px`,
        zIndex: 60,
        pointerEvents: 'none',
      }}
      className="rpg-window p-3 text-[14px]"
      role="tooltip"
    >
      <div className="flex justify-between items-center pb-1.5 gap-2 border-b border-white/15">
        <strong className="rpg-label text-[14px] uppercase truncate">{tooltip.title}</strong>
        <span className="rpg-title text-[14px] text-[#ebd084] shrink-0">{tooltip.tag}</span>
      </div>
      <div className="rpg-text text-[14px] text-[#f0f4f8] leading-snug mt-1.5">{tooltip.body}</div>
      {tooltip.math ? (
        <div className="mt-2 pt-1.5 border-t border-white/15 rpg-text text-[14px] text-[#4ce0f5]">
          {tooltip.math}
        </div>
      ) : null}
    </div>
  );
};
