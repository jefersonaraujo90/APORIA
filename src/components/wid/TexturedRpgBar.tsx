import React from 'react';

export type RpgBarVariant =
  | 'hp'
  | 'ene'
  | 'stamina'
  | 'ad'
  | 'ap'
  | 'ar'
  | 'mr'
  | 'ms'
  | 'as'
  | 'crit'
  | 'lethality'
  | 'range'
  | 'vampirism'
  | 'load';

export const RPG_BAR_TEXTURES = {
  under: '/assets/aistudio/000_aeed4d0d.png',
  over: '/assets/aistudio/000_d914589c.png',
  fillGreen: '/assets/aistudio/000_c33c0d32.png',
  fillGold: '/assets/aistudio/001_c247f235.png',
  fillRed: '/assets/aistudio/002_1387cd4c.png',
} as const;

interface BarColorSpec {
  src: string;
  filter?: string;
  glow: string;
}

/**
 * Maps every attribute/resource to one of the 3 marbled progress textures supplied by the user,
 * applying crisp hue-rotation filters where distinct attribute colors are needed (AR, MR, AP, ENE, etc.).
 */
export const RPG_BAR_VARIANT_SPECS: Record<RpgBarVariant, BarColorSpec> = {
  hp: {
    src: RPG_BAR_TEXTURES.fillRed,
    glow: 'rgba(220, 38, 38, 0.35)',
  },
  ene: {
    src: RPG_BAR_TEXTURES.fillGreen,
    filter: 'hue-rotate(92deg) saturate(1.25) brightness(1.08)',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  stamina: {
    src: RPG_BAR_TEXTURES.fillGreen,
    glow: 'rgba(34, 197, 94, 0.35)',
  },
  ad: {
    src: RPG_BAR_TEXTURES.fillRed,
    filter: 'hue-rotate(14deg) saturate(1.15) brightness(1.05)',
    glow: 'rgba(239, 68, 68, 0.3)',
  },
  ap: {
    src: RPG_BAR_TEXTURES.fillRed,
    filter: 'hue-rotate(258deg) saturate(1.3) brightness(1.12)',
    glow: 'rgba(168, 85, 247, 0.35)',
  },
  ar: {
    src: RPG_BAR_TEXTURES.fillGreen,
    filter: 'hue-rotate(128deg) saturate(0.75) brightness(1.12)',
    glow: 'rgba(148, 163, 184, 0.3)',
  },
  mr: {
    src: RPG_BAR_TEXTURES.fillGreen,
    filter: 'hue-rotate(58deg) saturate(1.2) brightness(1.06)',
    glow: 'rgba(45, 212, 191, 0.32)',
  },
  ms: {
    src: RPG_BAR_TEXTURES.fillGreen,
    filter: 'saturate(1.15) brightness(1.06)',
    glow: 'rgba(52, 211, 153, 0.32)',
  },
  as: {
    src: RPG_BAR_TEXTURES.fillGold,
    filter: 'hue-rotate(-14deg) saturate(1.15) brightness(1.05)',
    glow: 'rgba(245, 158, 11, 0.32)',
  },
  crit: {
    src: RPG_BAR_TEXTURES.fillGold,
    glow: 'rgba(250, 204, 21, 0.35)',
  },
  lethality: {
    src: RPG_BAR_TEXTURES.fillRed,
    filter: 'hue-rotate(-24deg) saturate(1.3) brightness(1.04)',
    glow: 'rgba(244, 63, 94, 0.35)',
  },
  range: {
    src: RPG_BAR_TEXTURES.fillGold,
    filter: 'hue-rotate(165deg) saturate(1.1) brightness(1.08)',
    glow: 'rgba(96, 165, 250, 0.32)',
  },
  vampirism: {
    src: RPG_BAR_TEXTURES.fillRed,
    filter: 'hue-rotate(-42deg) saturate(1.25) brightness(0.95)',
    glow: 'rgba(190, 24, 93, 0.35)',
  },
  load: {
    src: RPG_BAR_TEXTURES.fillGold,
    filter: 'hue-rotate(-28deg) saturate(0.95) brightness(0.96)',
    glow: 'rgba(217, 119, 6, 0.3)',
  },
};

export interface TexturedRpgBarProps {
  value: number;
  max?: number;
  variant: RpgBarVariant;
  heightPx?: number;
  className?: string;
  label?: string;
  valueText?: string;
  showCenterText?: boolean;
  'data-testid'?: string;
}

export const TexturedRpgBar: React.FC<TexturedRpgBarProps> = ({
  value,
  max = 100,
  variant,
  heightPx = 22,
  className = '',
  label,
  valueText,
  showCenterText = false,
  'data-testid': dataTestId,
}) => {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const spec = RPG_BAR_VARIANT_SPECS[variant];

  return (
    <div
      data-testid={dataTestId}
      data-bar-variant={variant}
      style={{ height: `${heightPx}px` }}
      className={`relative w-full select-none overflow-visible ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeMax)}
      aria-label={label ?? variant.toUpperCase()}
    >
      {/* Layer 1: Under (Dark carved gothic stone track) */}
      <img
        src={RPG_BAR_TEXTURES.under}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 w-full h-full object-fill pointer-events-none"
      />

      {/* Layer 2: Progress (Marbled textured fill clipped cleanly inside inner bezel channel) */}
      <div
        className="absolute inset-y-[18%] left-[3.5%] right-[3.5%] overflow-hidden pointer-events-none"
      >
        <div
          style={{
            width: `${pct.toFixed(2)}%`,
            boxShadow: pct > 0 ? `0 0 8px ${spec.glow}` : undefined,
          }}
          className="h-full overflow-hidden"
        >
          <img
            src={spec.src}
            alt=""
            aria-hidden="true"
            draggable={false}
            style={spec.filter ? { filter: spec.filter } : undefined}
            className="w-full h-full object-fill max-w-none"
          />
        </div>
      </div>

      {/* Layer 3: Over (Ornate gothic metallic frame & top-center crest) */}
      <img
        src={RPG_BAR_TEXTURES.over}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 w-full h-full object-fill pointer-events-none z-10"
      />

      {/* Optional centered crisp tabular value overlay */}
      {showCenterText && (label || valueText) ? (
        <div className="absolute inset-0 z-20 flex items-center justify-between px-3 pointer-events-none">
          {label ? (
            <span className="text-[12px] font-bold uppercase text-[#fff7dc] [text-shadow:1px_1px_0px_#000000,-1px_-1px_0px_#000000,1px_-1px_0px_#000000,-1px_1px_0px_#000000] leading-none">
              {label}
            </span>
          ) : (
            <span />
          )}
          {valueText ? (
            <span className="text-[12px] font-bold tabular-nums text-white [text-shadow:1px_1px_0px_#000000,-1px_-1px_0px_#000000,1px_-1px_0px_#000000,-1px_1px_0px_#000000] leading-none">
              {valueText}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
