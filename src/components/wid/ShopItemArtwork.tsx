import React from 'react';

/**
 * Ornate Baroque Filigree Arch Crown & Scroll Pillars SVG
 * Inspired directly by Grand Kingdom's dark-gothic gilded character/item frames.
 */
export const BaroqueCardCrown: React.FC<{ active?: boolean }> = ({ active = false }) => {
  const strokeMain = active ? '#fde68a' : '#c99244';
  const strokeAccent = active ? '#f59e0b' : '#7d562d';
  return (
    <svg
      viewBox="0 0 240 24"
      className="w-full h-5 shrink-0 pointer-events-none select-none -mt-1 mb-0.5"
      aria-hidden="true"
    >
      {/* Left & Right Ornamental Scroll Wings */}
      <path
        d="M 4 21 C 10 8, 28 4, 44 10 C 56 14, 68 6, 86 8 L 106 8 C 112 2, 128 2, 134 8 L 154 8 C 172 6, 184 14, 196 10 C 212 4, 230 8, 236 21"
        fill="none"
        stroke={strokeMain}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 14 21 C 22 13, 38 11, 52 15 C 66 19, 82 12, 102 14 L 138 14 C 158 12, 174 19, 188 15 C 202 11, 218 13, 226 21"
        fill="none"
        stroke={strokeAccent}
        strokeWidth="1.2"
      />
      {/* Central Baroque Fleur-de-Lis Crest */}
      <path
        d="M 120 2 L 125 9 L 120 15 L 115 9 Z"
        fill={active ? '#fde68a' : '#b8823c'}
        stroke="#2a160c"
        strokeWidth="1"
      />
      <circle cx="96" cy="11" r="2.2" fill={strokeMain} />
      <circle cx="144" cy="11" r="2.2" fill={strokeMain} />
      <circle cx="24" cy="14" r="2.3" fill={strokeMain} />
      <circle cx="216" cy="14" r="2.3" fill={strokeMain} />
    </svg>
  );
};

/**
 * Heraldic Kingdom Shield SVG for the Bottom Reputation Ledger (Grand Kingdom style)
 */
export const KingdomHeraldryShield: React.FC<{
  realmId: 'sol_poente' | 'yavanna' | 'drakoria' | 'garratlantis';
}> = ({ realmId }) => {
  const palette = {
    sol_poente: { bg: '#78350f', border: '#f7c36a', fg: '#fde68a' },
    yavanna: { bg: '#115e59', border: '#5eead4', fg: '#ccfbf1' },
    drakoria: { bg: '#581c87', border: '#d8b4fe', fg: '#f3e8ff' },
    garratlantis: { bg: '#0c4a6e', border: '#38bdf8', fg: '#e0f2fe' },
  }[realmId];

  return (
    <svg viewBox="0 0 22 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        d="M 2 2 L 20 2 L 20 12 C 20 18 11 22 11 22 C 11 22 2 18 2 12 Z"
        fill={palette.bg}
        stroke={palette.border}
        strokeWidth="1.8"
      />
      {realmId === 'sol_poente' ? (
        <g>
          <circle cx="11" cy="11" r="3.6" fill={palette.fg} />
          <path d="M 11 4 L 11 6 M 11 16 L 11 18 M 4 11 L 6 11 M 16 11 L 18 11" stroke={palette.fg} strokeWidth="1.4" />
        </g>
      ) : realmId === 'yavanna' ? (
        <path d="M 7 16 L 7 7 L 9.5 7 L 9.5 9.5 L 12.5 9.5 L 12.5 7 L 15 7 L 15 16 Z" fill={palette.fg} />
      ) : realmId === 'drakoria' ? (
        <path d="M 6 15 L 11 5 L 16 15 L 11 12 Z" fill={palette.fg} />
      ) : (
        <path
          d="M 11 6 L 11 16 M 7.5 9.5 L 14.5 9.5 M 6.5 13 Q 11 18 15.5 13"
          fill="none"
          stroke={palette.fg}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};

/**
 * Deterministic hash so every non-weapon item gets a distinct, memorable visual motif
 */
function hashItemName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Bespoke, vibrant, hand-crafted SVG Relic / Grimoire / Armor / Alchemy / Stygian Ammo artwork
 * for every non-weapon category in the Grand Kingdom Showcase Cards.
 */
export const ShopItemArtwork: React.FC<{
  catId: string;
  itemName: string;
}> = ({ catId, itemName }) => {
  const lower = itemName.toLowerCase();
  const h = hashItemName(itemName);

  // 1. ARMADURAS (G1–G6) — Tiered illustrated armor pieces (tunic, leather, mail, plate, dread)
  if (catId === 'armaduras') {
    const isHeavy = lower.includes('g5') || lower.includes('g6') || lower.includes('placa') || lower.includes('colosso');
    const isMid = lower.includes('g3') || lower.includes('g4') || lower.includes('malha') || lower.includes('escama');
    const primary = isHeavy ? '#94a3b8' : isMid ? '#c99244' : '#a16207';
    const accent = isHeavy ? '#f43f5e' : isMid ? '#38bdf8' : '#fde68a';
    const bgGlow = isHeavy ? 'rgba(244,63,94,0.22)' : isMid ? 'rgba(56,189,248,0.2)' : 'rgba(229,154,56,0.2)';
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]" aria-hidden="true">
        <defs>
          <radialGradient id={`ar-${h}`} cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor={bgGlow} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="50" fill={`url(#ar-${h})`} />
        {/* Pauldrons */}
        <path d="M 22 44 C 24 28, 40 24, 48 30 L 44 50 L 20 52 Z" fill={primary} stroke="#14181e" strokeWidth="2.4" />
        <path d="M 98 44 C 96 28, 80 24, 72 30 L 76 50 L 100 52 Z" fill={primary} stroke="#14181e" strokeWidth="2.4" />
        {/* Cuirass Body */}
        <path d="M 38 30 L 60 36 L 82 30 L 86 68 L 60 98 L 34 68 Z" fill="#2c3744" stroke={accent} strokeWidth="2.2" />
        <path d="M 44 38 L 60 44 L 76 38 L 78 64 L 60 88 L 42 64 Z" fill={primary} opacity="0.88" />
        {/* Chest Crest & Straps */}
        <path d="M 60 44 L 60 86 M 44 56 L 76 56" stroke="#181c24" strokeWidth="2.5" />
        <polygon points="60,48 67,56 60,64 53,56" fill={accent} stroke="#14181e" strokeWidth="1.5" />
        {isHeavy ? (
          <path d="M 34 26 L 44 16 L 52 28 M 86 26 L 76 16 L 68 28" stroke={accent} strokeWidth="2.4" fill="none" />
        ) : null}
      </svg>
    );
  }

  // 2. CONDUTORES LEVES, ROUPAS & JOIAS (Rings, Bracelets, Silk Gloves)
  if (catId === 'roupas') {
    const isRing = lower.includes('anel');
    const isGlove = lower.includes('luva');
    const gemColor = isRing ? '#38bdf8' : isGlove ? '#f7c36a' : '#2dd4bf';
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]" aria-hidden="true">
        <circle cx="60" cy="60" r="46" fill="rgba(247,195,106,0.12)" stroke={gemColor} strokeWidth="1" strokeDasharray="3 4" />
        {isGlove ? (
          <g>
            <path
              d="M 42 92 L 38 56 L 32 42 C 30 37, 36 35, 39 40 L 45 50 L 46 28 C 46 23, 52 23, 53 28 L 54 46 L 58 24 C 59 19, 65 20, 65 25 L 65 46 L 70 28 C 72 23, 77 25, 76 30 L 73 48 L 80 38 C 83 34, 88 37, 85 42 L 77 64 L 74 92 Z"
              fill="#3d2428"
              stroke="#e59a38"
              strokeWidth="2.4"
            />
            <circle cx="58" cy="64" r="9" fill="#0f2533" stroke={gemColor} strokeWidth="2.2" />
            <polygon points="58,57 63,64 58,71 53,64" fill={gemColor} />
          </g>
        ) : (
          <g>
            <ellipse cx="60" cy="68" rx="28" ry="22" fill="none" stroke="#f7c36a" strokeWidth="8" />
            <ellipse cx="60" cy="68" rx="28" ry="22" fill="none" stroke="#fff3c4" strokeWidth="2" />
            <polygon points="60,26 74,42 60,56 46,42" fill={gemColor} stroke="#fff8e1" strokeWidth="2" />
            <polygon points="60,31 68,42 60,50 52,42" fill="#ffffff" opacity="0.45" />
          </g>
        )}
      </svg>
    );
  }

  // 3. MAGIAS ARCANAS — Unique Arcane Sigil & Spell Grimoire Crest per spell
  if (catId === 'habilidades') {
    const paletteList = [
      { ring: '#38bdf8', core: '#7dd3fc', glow: 'rgba(56,189,248,0.28)' },
      { ring: '#f59e0b', core: '#fde68a', glow: 'rgba(245,158,11,0.28)' },
      { ring: '#c084fc', core: '#f0abfc', glow: 'rgba(192,132,252,0.28)' },
      { ring: '#2dd4bf', core: '#99f6e4', glow: 'rgba(45,212,191,0.28)' },
      { ring: '#fb7185', core: '#fecdd3', glow: 'rgba(251,113,133,0.28)' },
    ];
    const pal = paletteList[h % paletteList.length];
    const motif =
      lower.includes('relâmpago') || lower.includes('saque')
        ? 'bolt'
        : lower.includes('vento') || lower.includes('fantasma')
          ? 'wind'
          : lower.includes('aranha') || lower.includes('voodoo')
            ? 'web'
            : lower.includes('olfat') || lower.includes('mira') || lower.includes('sensor')
              ? 'eye'
              : lower.includes('sangr') || lower.includes('boca')
                ? 'blood'
                : 'star';

    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]" aria-hidden="true">
        <defs>
          <radialGradient id={`mg-${h}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.glow} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill={`url(#mg-${h})`} />
        {/* Outer Arcane Runic Circle */}
        <circle cx="60" cy="60" r="40" fill="rgba(10,16,24,0.82)" stroke={pal.ring} strokeWidth="2.2" />
        <circle cx="60" cy="60" r="33" fill="none" stroke={pal.core} strokeWidth="1" strokeDasharray="4 3" />
        <polygon points="60,22 93,78 27,78" fill="none" stroke={pal.ring} strokeWidth="1.2" opacity="0.55" />
        <polygon points="60,98 93,42 27,42" fill="none" stroke={pal.ring} strokeWidth="1.2" opacity="0.55" />

        {motif === 'bolt' ? (
          <polygon points="66,28 44,62 59,62 52,92 78,54 62,54" fill={pal.core} stroke="#0f172a" strokeWidth="2" />
        ) : motif === 'wind' ? (
          <g fill="none" stroke={pal.core} strokeWidth="3.2" strokeLinecap="round">
            <path d="M 32 50 C 48 36, 72 36, 84 48 C 90 54, 80 62, 72 56" />
            <path d="M 28 66 C 48 54, 70 58, 86 68" />
            <path d="M 38 80 C 54 72, 68 74, 78 82" />
          </g>
        ) : motif === 'web' ? (
          <g stroke={pal.core} strokeWidth="2" fill="none">
            <line x1="60" y1="28" x2="60" y2="92" />
            <line x1="28" y1="60" x2="92" y2="60" />
            <line x1="36" y1="36" x2="84" y2="84" />
            <line x1="84" y1="36" x2="36" y2="84" />
            <circle cx="60" cy="60" r="10" fill="#181224" stroke={pal.ring} strokeWidth="2.4" />
            <circle cx="60" cy="60" r="4" fill={pal.core} />
          </g>
        ) : motif === 'eye' ? (
          <g>
            <path d="M 26 60 Q 60 32 94 60 Q 60 88 26 60 Z" fill="#0d1b2a" stroke={pal.core} strokeWidth="2.6" />
            <circle cx="60" cy="60" r="12" fill={pal.ring} />
            <circle cx="60" cy="60" r="5" fill="#05080f" />
            <circle cx="63" cy="56" r="2.2" fill="#ffffff" />
          </g>
        ) : motif === 'blood' ? (
          <path
            d="M 60 28 C 76 50, 82 64, 82 74 C 82 86, 72 94, 60 94 C 48 94, 38 86, 38 74 C 38 64, 44 50, 60 28 Z"
            fill={pal.ring}
            stroke={pal.core}
            strokeWidth="2.2"
          />
        ) : (
          <polygon
            points="60,26 68,50 94,50 72,65 80,90 60,75 40,90 48,65 26,50 52,50"
            fill={pal.core}
            stroke="#0f172a"
            strokeWidth="2"
          />
        )}
      </svg>
    );
  }

  // 4. POÇÕES & ALQUIMIA / COMIDA & BEBIDAS
  if (catId === 'pocoes' || catId === 'comida') {
    const isFood = catId === 'comida';
    const liquid = isFood
      ? lower.includes('vinho') || lower.includes('cerveja')
        ? '#f59e0b'
        : '#d97706'
      : lower.includes('ene') || lower.includes('azul')
        ? '#38bdf8'
        : '#f43f5e';
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.88)]" aria-hidden="true">
        <circle cx="60" cy="64" r="42" fill={liquid} opacity="0.16" />
        {isFood ? (
          <g>
            {/* Ornate Tavern Goblet / Feast Dish */}
            <ellipse cx="60" cy="84" rx="36" ry="12" fill="#473222" stroke="#e59a38" strokeWidth="2.4" />
            <path d="M 30 78 C 32 48, 88 48, 90 78 Z" fill="#92400e" stroke="#fde68a" strokeWidth="2" />
            <path d="M 44 56 Q 52 44 48 34 M 60 52 Q 68 40 62 28 M 74 56 Q 82 44 76 34" fill="none" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" opacity="0.78" />
          </g>
        ) : (
          <g>
            {/* Crystal Alchemical Flask */}
            <rect x="52" y="20" width="16" height="10" rx="2" fill="#8b5e34" stroke="#f7c36a" strokeWidth="1.6" />
            <path d="M 48 30 L 72 30 L 68 44 L 88 74 C 92 84, 84 96, 72 96 L 48 96 C 36 96, 28 84, 32 74 L 52 44 Z" fill="#131c24" stroke="#cbd5e1" strokeWidth="2.4" />
            <path d="M 38 72 L 82 72 L 86 78 C 88 85, 81 92, 72 92 L 48 92 C 39 92, 32 85, 34 78 Z" fill={liquid} />
            <circle cx="52" cy="82" r="3" fill="#ffffff" opacity="0.7" />
            <circle cx="65" cy="78" r="2.2" fill="#ffffff" opacity="0.6" />
          </g>
        )}
      </svg>
    );
  }

  // 5. MUNIÇÃO ESTIGE — Color-Coded Runic Ballistic Capsules
  if (catId === 'municao') {
    const capColor = lower.includes('azul')
      ? '#38bdf8'
      : lower.includes('púrpura') || lower.includes('roxa')
        ? '#c084fc'
        : lower.includes('branca')
          ? '#e2e8f0'
          : lower.includes('negra') || lower.includes('obsidiana')
            ? '#64748b'
            : lower.includes('verde')
              ? '#4ade80'
              : '#fb7185';
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.88)]" aria-hidden="true">
        <circle cx="60" cy="60" r="44" fill={capColor} opacity="0.16" />
        <g transform="rotate(-32, 60, 60)">
          <rect x="48" y="48" width="24" height="44" rx="3" fill="#b47b38" stroke="#fde68a" strokeWidth="2" />
          <path d="M 48 48 C 48 26, 60 16, 60 16 C 60 16, 72 26, 72 48 Z" fill={capColor} stroke="#ffffff" strokeWidth="1.8" />
          <line x1="48" y1="62" x2="72" y2="62" stroke="#1e1510" strokeWidth="2.4" />
          <line x1="48" y1="78" x2="72" y2="78" stroke="#1e1510" strokeWidth="2.4" />
          <circle cx="60" cy="70" r="4" fill={capColor} />
        </g>
      </svg>
    );
  }

  // 6. ITENS RANKEADOS & RASCUNHOS — Ornate Relic / Scroll / Artifact Emblems
  const relicColors = ['#f59e0b', '#2dd4bf', '#f43f5e', '#c084fc', '#38bdf8'];
  const rc = relicColors[h % relicColors.length];
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.88)]" aria-hidden="true">
      <circle cx="60" cy="60" r="44" fill={rc} opacity="0.16" />
      <polygon points="60,18 96,40 96,80 60,102 24,80 24,40" fill="#1b1518" stroke={rc} strokeWidth="2.4" />
      <polygon points="60,28 86,44 86,76 60,92 34,76 34,44" fill="none" stroke="#f7c36a" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d="M 44 46 L 76 46 L 72 78 L 48 78 Z" fill="#e8dec8" stroke="#5c161e" strokeWidth="2" />
      <line x1="50" y1="54" x2="70" y2="54" stroke="#5c161e" strokeWidth="2" />
      <line x1="50" y1="62" x2="68" y2="62" stroke="#5c161e" strokeWidth="1.8" />
      <circle cx="66" cy="72" r="5" fill="#8f2d24" stroke="#f7c36a" strokeWidth="1.4" />
    </svg>
  );
};
