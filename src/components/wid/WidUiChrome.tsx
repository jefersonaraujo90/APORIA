import React from 'react';

/**
 * Bespoke dark-fantasy 32-bit pixel-art PNG stat icons (/public/assets/icons/stat_*.png).
 */
export type StatIconName =
  | 'hp'
  | 'ene'
  | 'intuicao'
  | 'ad'
  | 'ap'
  | 'as'
  | 'ar'
  | 'mr'
  | 'ms'
  | 'crit'
  | 'cd'
  | 'regen'
  | 'peso'
  | 'alcance'
  | 'ouro'
  | 'vamp';

export const STAT_ICON_PATHS: Readonly<Record<StatIconName, string>> = {
  hp: '/assets/icons/stat_hp.png',
  ene: '/assets/icons/stat_ene.png',
  intuicao: '/assets/icons/stat_intuicao.png',
  ad: '/assets/icons/stat_ad.png',
  ap: '/assets/icons/stat_ap.png',
  as: '/assets/icons/stat_as.png',
  ar: '/assets/icons/stat_ar.png',
  mr: '/assets/icons/stat_mr.png',
  ms: '/assets/icons/stat_ms.png',
  crit: '/assets/icons/stat_crit.png',
  cd: '/assets/icons/stat_cd.png',
  regen: '/assets/icons/stat_regen.png',
  peso: '/assets/icons/stat_peso.png',
  alcance: '/assets/icons/stat_alcance.png',
  ouro: '/assets/icons/stat_ouro.png',
  vamp: '/assets/icons/stat_vamp.png',
};

/**
 * Bespoke hand-painted full-body transparent PNG portraits for all 17 canonical characters.
 */
export const CHARACTER_PNG_PATHS: Readonly<Record<string, string>> = {
  samira: '/assets/characters/samira.png',
  ari: '/assets/characters/ari.png',
  perola: '/assets/characters/perola.png',
  alcyone: '/assets/characters/alcyone.png',
  atchia: '/assets/characters/atchia.png',
  vicent: '/assets/characters/vicent.png',
  margarita: '/assets/characters/margarita.png',
  martinus: '/assets/characters/martinus.png',
  helio: '/assets/characters/helio.png',
  thorgar: '/assets/characters/thorgar.png',
  horseman: '/assets/characters/horseman.png',
  gabriela: '/assets/characters/gabriela.png',
  alyssa: '/assets/characters/alyssa.png',
  imperatriz_norte: '/assets/characters/imperatriz_norte.png',
  hadrya: '/assets/characters/hadrya.png',
  marx: '/assets/characters/marx.png',
  cartola: '/assets/characters/cartola.png',
};

export function getCharacterPngPath(charId: string): string {
  return CHARACTER_PNG_PATHS[charId] ?? '/assets/characters/samira.png';
}

/**
 * Resolves a canonical full-body PNG portrait for any NPC or character by id or display name.
 * Returns null only when no canonical roster match exists.
 */
export function resolveCanonicalCharacterPortrait(
  id: string,
  name?: string,
): string | null {
  if (CHARACTER_PNG_PATHS[id]) return CHARACTER_PNG_PATHS[id];
  const haystack = `${id} ${name ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (haystack.includes('tony grande')) return CHARACTER_PNG_PATHS.thorgar;
  if (haystack.includes('alexya')) return CHARACTER_PNG_PATHS.alyssa;
  if (haystack.includes('iviniki')) return CHARACTER_PNG_PATHS.imperatriz_norte;
  for (const [charKey, path] of Object.entries(CHARACTER_PNG_PATHS)) {
    const token = charKey.split('_')[0];
    if (token && token.length >= 3 && haystack.includes(token)) {
      return path;
    }
  }
  return null;
}

export const UI_CHROME_PATHS = {
  menuWallpaper: '/assets/ui/menu_wallpaper.png',
  charStageBg: '/assets/ui/char_stage_bg.png',
  btnIdle: '/assets/ui/btn_idle.png',
  btnActive: '/assets/ui/btn_active.png',
  cursorHand: '/assets/ui/cursor_hand.png',
  medallionFrame: '/assets/ui/medallion_frame.png',
  plaqueFrame: '/assets/ui/plaque_frame.png',
} as const;

/**
 * Assets imported directly from github.com/micah5/PSone.css (/public/assets/psone/*).
 */
export const PSONE_PATHS = {
  handCursor: '/assets/psone/psone_hand_cursor.png',
  psoneSvg: '/assets/psone/psone.svg',
} as const;

const SIZE_MAP = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
} as const;

export const StatIcon: React.FC<{
  name: StatIconName;
  size?: keyof typeof SIZE_MAP;
  className?: string;
  alt?: string;
}> = ({ name, size = 'sm', className = '', alt = '' }) => (
  <img
    src={STAT_ICON_PATHS[name]}
    alt={alt}
    aria-hidden={alt === '' ? true : undefined}
    referrerPolicy="no-referrer"
    className={`${SIZE_MAP[size]} object-contain shrink-0 pixel-icon drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] select-none ${className}`}
  />
);

/**
 * Authentic FF7/PS1 pointing gloved hand cursor extracted directly from github.com/micah5/PSone.css.
 */
export const PsoneHandCursor: React.FC<{ className?: string }> = ({ className = 'w-5 h-3.5' }) => (
  <img
    src={PSONE_PATHS.handCursor}
    alt=""
    aria-hidden="true"
    referrerPolicy="no-referrer"
    className={`${className} object-contain shrink-0 psone-hand-cursor select-none`}
  />
);

export type PsonePadKind = 'l1' | 'r1' | 'x' | 'circle' | 'triangle' | 'square';

/**
 * Compact PlayStation 1 DualShock button badge derived from github.com/micah5/PSone.css.
 */
export const PsonePadBadge: React.FC<{
  kind: PsonePadKind;
  onClick?: () => void;
  title?: string;
  className?: string;
}> = ({ kind, onClick, title, className = '' }) => {
  if (kind === 'l1' || kind === 'r1') {
    const label = kind.toUpperCase();
    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          title={title}
          aria-label={title ?? label}
          className={`psone-pad-shoulder px-1.5 py-0.5 text-[9px] font-bold leading-none cursor-pointer shrink-0 select-none ${className}`}
        >
          {label}
        </button>
      );
    }
    return (
      <span
        title={title}
        className={`psone-pad-shoulder px-1.5 py-0.5 text-[9px] font-bold leading-none inline-flex items-center justify-center shrink-0 select-none ${className}`}
      >
        {label}
      </span>
    );
  }

  return (
    <span
      title={title}
      aria-hidden="true"
      className={`psone-pad-face w-[18px] h-[18px] inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {kind === 'x' ? (
        <svg viewBox="0 0 16 16" className="w-2.5 h-2.5" fill="none" stroke="#9DA5D5" strokeWidth="2.4" strokeLinecap="round">
          <path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5" />
        </svg>
      ) : kind === 'circle' ? (
        <svg viewBox="0 0 16 16" className="w-2.5 h-2.5" fill="none" stroke="#E94B0E" strokeWidth="2.4">
          <circle cx="8" cy="8" r="4.8" />
        </svg>
      ) : kind === 'triangle' ? (
        <svg viewBox="0 0 16 16" className="w-2.5 h-2.5" fill="none" stroke="#34d399" strokeWidth="2.2" strokeLinejoin="round">
          <polygon points="8,2.6 13.4,12.6 2.6,12.6" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="w-2.5 h-2.5" fill="none" stroke="#D592BD" strokeWidth="2.2">
          <rect x="3.5" y="3.5" width="9" height="9" />
        </svg>
      )}
    </span>
  );
};

/**
 * Riveted antique-bronze circular medallion porthole frame (inspired by classic JRPG status rail).
 */
export const BronzeMedallionPorthole: React.FC<{
  imageSrc: string;
  imageAlt: string;
  label: string;
  subLabel?: string;
  mode?: 'portrait' | 'weapon';
  size?: 'sm' | 'md';
}> = ({ imageSrc, imageAlt, label, subLabel, mode = 'portrait', size = 'md' }) => {
  const dim = size === 'sm' ? 'w-[86px] h-[86px]' : 'w-[108px] h-[108px]';
  return (
    <div className="flex flex-col items-center">
      <div className={`relative ${dim} flex items-center justify-center shrink-0`}>
        {/* Recessed Dark Well Background + Clipped Image */}
        <div
          className="absolute inset-[14%] rounded-full overflow-hidden flex items-center justify-center shadow-[inset_0_4px_12px_rgba(0,0,0,0.9)]"
          style={{
            background:
              mode === 'portrait'
                ? 'radial-gradient(circle at 50% 35%, #234756 0%, #0d1d26 78%, #060e13 100%)'
                : 'radial-gradient(circle at 50% 45%, #4a1c22 0%, #152b36 72%, #081218 100%)',
          }}
        >
          <img
            src={imageSrc}
            alt={imageAlt}
            referrerPolicy="no-referrer"
            className={
              mode === 'portrait'
                ? 'w-[120%] h-[120%] object-cover object-top translate-y-1.5 drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]'
                : 'w-[84%] h-[84%] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.9)]'
            }
          />
        </div>
        {/* Sculpted Riveted Antique-Bronze Medallion Frame PNG Overlay */}
        <img
          src={UI_CHROME_PATHS.medallionFrame}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none relative z-10 w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)] select-none"
        />
      </div>

      {/* Beveled Metallic Nameplate underneath the Medallion */}
      <div className="mt-1 w-full bg-gradient-to-b from-[#17304c] via-[#0d1e32] to-[#081220] border border-[#d5cfc2] rounded-[4px] shadow-[inset_0_0_0_1px_rgba(229,154,56,0.55),0_3px_0_rgba(0,0,0,0.75)] px-2 py-0.5 text-center">
        <div className="font-gothic text-[10px] font-black text-[#f7ecd5] truncate leading-tight">
          {label}
        </div>
        {subLabel ? (
          <div className="font-mono text-[8.5px] text-[#2dd4bf] font-bold truncate leading-tight">
            {subLabel}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* RPGUI (github.com/RonenNess/RPGUI) — LOCAL PNG ASSETS & PRIMITIVES        */
/* ========================================================================= */
export const RPGUI_ICON_PATHS = {
  weaponSlot: '/assets/rpgui/icons/weapon-slot.png',
  armorSlot: '/assets/rpgui/icons/armor-slot.png',
  helmetSlot: '/assets/rpgui/icons/helmet-slot.png',
  shieldSlot: '/assets/rpgui/icons/shield-slot.png',
  ringSlot: '/assets/rpgui/icons/ring-slot.png',
  shoesSlot: '/assets/rpgui/icons/shoes-slot.png',
  magicSlot: '/assets/rpgui/icons/magic-slot.png',
  potionSlot: '/assets/rpgui/icons/potion-slot.png',
  emptySlot: '/assets/rpgui/icons/empty-slot.png',
  potionRed: '/assets/rpgui/icons/potion-red.png',
  potionBlue: '/assets/rpgui/icons/potion-blue.png',
  potionGreen: '/assets/rpgui/icons/potion-green.png',
  sword: '/assets/rpgui/icons/sword.png',
  shield: '/assets/rpgui/icons/shield.png',
  exclamation: '/assets/rpgui/icons/exclamation.png',
} as const;

export type RpguiIconKey = keyof typeof RPGUI_ICON_PATHS;

const RPG_ICON_SIZES = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-7 h-7',
  lg: 'w-9 h-9',
} as const;

/**
 * Pixel-crisp RPGUI equipment / slot icon pulled directly from RonenNess/RPGUI.
 */
export const RpgSlotIcon: React.FC<{
  kind: RpguiIconKey;
  size?: keyof typeof RPG_ICON_SIZES;
  className?: string;
  framed?: boolean;
}> = ({ kind, size = 'sm', className = '', framed = false }) => {
  const img = (
    <img
      src={RPGUI_ICON_PATHS[kind]}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      className={`${RPG_ICON_SIZES[size]} object-contain shrink-0 pixel-icon drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none ${className}`}
    />
  );

  if (!framed) return img;
  return (
    <span className="rpgui-slot inline-flex items-center justify-center p-1 shrink-0">
      {img}
    </span>
  );
};

export type RpgBarTone = 'red' | 'blue' | 'green' | 'gold';

const RPG_BAR_FILL_SRC: Record<RpgBarTone, string> = {
  red: '/assets/rpgui/progress-red.png',
  blue: '/assets/rpgui/progress-blue.png',
  green: '/assets/rpgui/progress-green.png',
  gold: '/assets/rpgui/progress.png',
};

/**
 * Authentic RonenNess/RPGUI capped progress bar using progress-bar-left/track/right + fill PNGs.
 */
export const RpgProgressBar: React.FC<{
  pct: number;
  tone?: RpgBarTone;
  heightClass?: string;
  className?: string;
}> = ({ pct, tone = 'red', heightClass = 'h-[16px]', className = '' }) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  return (
    <div
      className={`relative w-full ${heightClass} flex items-stretch select-none ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <img
        src="/assets/rpgui/progress-bar-left.png"
        alt=""
        aria-hidden="true"
        className="h-full w-auto shrink-0 pixel-icon pointer-events-none"
      />
      <div
        className="relative flex-1 h-full overflow-hidden pixel-icon"
        style={{
          backgroundImage: "url('/assets/rpgui/progress-bar-track.png')",
          backgroundRepeat: 'repeat-x',
          backgroundSize: 'auto 100%',
        }}
      >
        <div
          className="absolute left-0 top-[14%] bottom-[14%] transition-[width] duration-200 ease-out pixel-icon"
          style={{
            width: `${clamped}%`,
            backgroundImage: `url('${RPG_BAR_FILL_SRC[tone]}')`,
            backgroundRepeat: 'repeat-x',
            backgroundSize: 'auto 100%',
            filter:
              tone === 'gold'
                ? 'sepia(0.85) saturate(2.3) hue-rotate(-8deg) brightness(1.12)'
                : undefined,
          }}
        />
      </div>
      <img
        src="/assets/rpgui/progress-bar-right.png"
        alt=""
        aria-hidden="true"
        className="h-full w-auto shrink-0 pixel-icon pointer-events-none"
      />
    </div>
  );
};

/**
 * Authentic RonenNess/RPGUI ornate golden or stone horizontal rule divider.
 */
export const RpgDivider: React.FC<{ golden?: boolean; className?: string }> = ({
  golden = true,
  className = 'my-1.5',
}) => <hr className={`${golden ? 'rpgui-hr-golden' : 'rpgui-hr'} ${className}`} />;

