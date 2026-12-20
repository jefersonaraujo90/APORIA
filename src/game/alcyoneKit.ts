export type PlayableHeroId = 'samira' | 'alcyone';

export type AnatomicalZoneId = 'auto' | 'head' | 'torso' | 'back' | 'legs' | 'arms';

export type ResolvedAnatomicalZone = Exclude<AnatomicalZoneId, 'auto'>;

export interface AnatomicalZoneMeta {
  id: ResolvedAnatomicalZone;
  label: string;
  weightPct: number; // AA automatic priority: 0% Head, 45% Torso, 30% Back, 15% Legs, 10% Arms
  adBonusPct: number; // Head +22%, Torso +3%, Back +2%, Legs 0%, Arms 0%
  stunChancePct: number; // Head +5% Stun
}

export const ANATOMICAL_ZONES: Record<ResolvedAnatomicalZone, AnatomicalZoneMeta> = {
  head: { id: 'head', label: 'Cabeça', weightPct: 0, adBonusPct: 22, stunChancePct: 5 },
  torso: { id: 'torso', label: 'Torso', weightPct: 45, adBonusPct: 3, stunChancePct: 0 },
  back: { id: 'back', label: 'Costas', weightPct: 30, adBonusPct: 2, stunChancePct: 0 },
  legs: { id: 'legs', label: 'Pernas', weightPct: 15, adBonusPct: 0, stunChancePct: 0 },
  arms: { id: 'arms', label: 'Braços', weightPct: 10, adBonusPct: 0, stunChancePct: 0 },
};

/** 1 Bloco = 2.0 World Units (so 4.3u character = 1.91m; 8.5B=17u, 13B=26u, 15B=30u, 40B=80u) */
export const BLOCK_SIZE_UNITS = 2.0;

export const BLOCK_RULER_RINGS = [3, 5, 8.5, 13, 15, 40] as const;

export function unitsToBlocks(units: number): number {
  return units / BLOCK_SIZE_UNITS;
}

export function blocksToUnits(blocks: number): number {
  return blocks * BLOCK_SIZE_UNITS;
}

export interface AlcyoneBaseStats {
  hp: number;
  ene: number;
  ad: number;
  ap: number;
  msPct: number;
  asBase: number;
  cdPct: number;
  hpRegenPctPerSec: number;
  ar: number;
  mr: number;
  weightKg: number;
  maxWeightKg: number;
  eneLoadKg: number;
  maxEneLoadKg: number;
  critPct: number;
  vampirismPct: number;
}

export const ALCYONE_CANONICAL_BASE: AlcyoneBaseStats = {
  hp: 340,
  ene: 1050,
  ad: 23,
  ap: 10,
  msPct: 100,
  asBase: 1.0,
  cdPct: 0,
  hpRegenPctPerSec: 0.8,
  ar: 13,
  mr: 11,
  weightKg: 210,
  maxWeightKg: 590,
  eneLoadKg: 85,
  maxEneLoadKg: 116,
  critPct: 0,
  vampirismPct: 7,
};

export interface SandboxConfig {
  playerBaseHp: number;
  playerAd: number;
  playerAp: number;
  playerAr: number;
  playerMr: number;
  playerWeightKg: number;
  dummyMaxHp: number;
  dummyAr: number;
  dummyMr: number;
  showBlockRuler: boolean;
  forceBleedTrail: boolean;
  dummyCounterAttack: boolean;
  zeroCdInfiniteEne: boolean;
  forcedZone: AnatomicalZoneId;
}

export const DEFAULT_SANDBOX_CONFIG: SandboxConfig = {
  playerBaseHp: ALCYONE_CANONICAL_BASE.hp,
  playerAd: ALCYONE_CANONICAL_BASE.ad,
  playerAp: ALCYONE_CANONICAL_BASE.ap,
  playerAr: ALCYONE_CANONICAL_BASE.ar,
  playerMr: ALCYONE_CANONICAL_BASE.mr,
  playerWeightKg: ALCYONE_CANONICAL_BASE.weightKg,
  dummyMaxHp: 1200,
  dummyAr: 25,
  dummyMr: 20,
  showBlockRuler: false,
  forceBleedTrail: false,
  dummyCounterAttack: false,
  zeroCdInfiniteEne: false,
  forcedZone: 'auto',
};

export interface AlcyoneComputedStats {
  maxHp: number;
  maxEne: number;
  effectiveAd: number;
  effectiveAp: number;
  msPct: number;
  msBonusPct: number;
  msAdBonusPct: number;
  asTotal: number;
  asBonusPct: number;
  cdPct: number;
  hpRegenPctPerSec: number;
  ar: number;
  mr: number;
  weightKg: number;
  maxWeightKg: number;
  eneLoadKg: number;
  maxEneLoadKg: number;
  critPct: number;
  critMultiplier: number;
  rangeMinBlocks: number;
  rangeMaxBlocks: number;
  vampirismPct: number;
  transformed: boolean;
}

/**
 * Computes Alcyone's full 15 real attributes dynamically:
 * - Weight bonus: +20 HP per 10 kg above base 210 kg (so +170 kg in Tr. = exact +340 HP!).
 * - Transformation [R]: +170 kg -> +340 Max HP, AR = (AR + 20) * 1.20, MR = (MR + 45) * 1.22,
 *   Range = 8..13 Blocos (vs 6.5..8.5 Blocos), all damage converts to AP Critical!
 * - Hunter Blood Trail: scales MS from +6% up to +20% while moving toward bleeding target,
 *   and converts 1% MS bonus => +2% AD while running!
 * - Attack Speed Ramp: +4% AS per AA stack up to +16% (resets to 0% if hit by target).
 * - Crit Scaling: +0.6x multiplier per 10% crit (base 1.0x; in Tr. guaranteed AP Crit >= 1.6x).
 */
export function computeAlcyoneStats(
  cfg: SandboxConfig,
  transformed: boolean,
  asStacks: number,
  bloodTrailIntensity: number, // 0..1 (0 = no trail, >0 scales +6% to +20% MS)
  isMoving: boolean,
): AlcyoneComputedStats {
  const trWeightDelta = transformed ? 170 : 0;
  const totalWeightKg = Math.max(0, cfg.playerWeightKg + trWeightDelta);
  const weightDeltaFromCanonical = totalWeightKg - ALCYONE_CANONICAL_BASE.weightKg;
  // Exact rule: +20 HP for every 10 kg (so +170 kg in Tr. adds exact +340 HP!)
  const weightHpBonus = Math.round((weightDeltaFromCanonical / 10) * 20);
  const maxHp = Math.max(50, cfg.playerBaseHp + weightHpBonus);

  // Blood Trail Hunter MS scaling: +6% to +20% when trail is active
  const clampedTrail = Math.max(0, Math.min(1, bloodTrailIntensity));
  const msBonusPct = clampedTrail > 0.01 ? Math.round(6 + clampedTrail * 14) : 0;
  const msPct = ALCYONE_CANONICAL_BASE.msPct + msBonusPct;

  // Conversion: 1% MS bonus = +2% AD while moving on the blood trail!
  const msAdBonusPct = isMoving && msBonusPct > 0 ? msBonusPct * 2 : 0;
  const effectiveAd = Number((cfg.playerAd * (1 + msAdBonusPct / 100)).toFixed(1));
  const effectiveAp = cfg.playerAp;

  // AS ramp: +4% per stack up to +16%
  const clampedAsStacks = Math.max(0, Math.min(4, Math.floor(asStacks)));
  const asBonusPct = clampedAsStacks * 4;
  const asTotal = Number((ALCYONE_CANONICAL_BASE.asBase * (1 + asBonusPct / 100)).toFixed(2));

  // AR & MR transformation boosts: AR +20 (+20%), MR +45 (+22%)
  const ar = transformed ? Math.round((cfg.playerAr + 20) * 1.2) : cfg.playerAr;
  const mr = transformed ? Math.round((cfg.playerMr + 45) * 1.22) : cfg.playerMr;

  const critPct = ALCYONE_CANONICAL_BASE.critPct;
  // +0.6x per 10% Crit; in Tr. all damage becomes AP Critical (minimum 1.6x critical surge)
  const baseCritMult = 1 + (critPct / 10) * 0.6;
  const critMultiplier = transformed ? Math.max(1.6, baseCritMult + 0.6) : baseCritMult;

  return {
    maxHp,
    maxEne: ALCYONE_CANONICAL_BASE.ene,
    effectiveAd,
    effectiveAp,
    msPct,
    msBonusPct,
    msAdBonusPct,
    asTotal,
    asBonusPct,
    cdPct: cfg.zeroCdInfiniteEne ? 100 : ALCYONE_CANONICAL_BASE.cdPct,
    hpRegenPctPerSec: ALCYONE_CANONICAL_BASE.hpRegenPctPerSec,
    ar,
    mr,
    weightKg: totalWeightKg,
    maxWeightKg: ALCYONE_CANONICAL_BASE.maxWeightKg,
    eneLoadKg: ALCYONE_CANONICAL_BASE.eneLoadKg,
    maxEneLoadKg: ALCYONE_CANONICAL_BASE.maxEneLoadKg,
    critPct,
    critMultiplier: Number(critMultiplier.toFixed(2)),
    rangeMinBlocks: transformed ? 8.0 : 6.5,
    rangeMaxBlocks: transformed ? 13.0 : 8.5,
    vampirismPct: ALCYONE_CANONICAL_BASE.vampirismPct,
    transformed,
  };
}

/**
 * Resolves the anatomical hit zone:
 * - If forcedZone !== 'auto', honors the exact Sandbox override.
 * - Otherwise follows Alcyone's AA anatomical priority:
 *   0% Head, 45% Torso, 30% Back, 15% Legs, 10% Arms (deterministic roll01 in [0, 1)).
 */
export function resolveAnatomicalZone(
  forcedZone: AnatomicalZoneId,
  roll01: number,
  defaultOverride?: ResolvedAnatomicalZone,
): AnatomicalZoneMeta {
  if (forcedZone !== 'auto') {
    return ANATOMICAL_ZONES[forcedZone];
  }
  if (defaultOverride) {
    return ANATOMICAL_ZONES[defaultOverride];
  }
  const r = (((roll01 % 1) + 1) % 1) * 100;
  if (r < 45) return ANATOMICAL_ZONES.torso;
  if (r < 75) return ANATOMICAL_ZONES.back;
  if (r < 90) return ANATOMICAL_ZONES.legs;
  return ANATOMICAL_ZONES.arms;
}

export function applyDefenseMitigation(rawDamage: number, defenseStat: number): number {
  const safeDef = Math.max(0, defenseStat);
  return rawDamage * (100 / (100 + safeDef));
}

export interface AlcyoneHitResult {
  skillName: string;
  damageType: 'AD' | 'MIXED' | 'AP_CRIT';
  rawAd: number;
  rawAp: number;
  finalDamage: number;
  healAmount: number;
  zone: AnatomicalZoneMeta;
  stunTriggered: boolean;
  logTag: string;
  logMessage: string;
}

/**
 * Computes exact damage, anatomical bonus, defense mitigation, Tr. AP-Crit conversion,
 * and healing for every Alcyone ability:
 * - 'aa': Garras (100% AD) / Chicote de Capa (Tr. AP Crit) + 7% Vampirism heal
 * - 'q': Presas na Jugular -> 18 AD (+75% AD) + 25 AP (+90% AP) + heals 24% of missing HP
 * - 'e_flank': Avanço das Sombras (corte lateral) -> 10 AD (+40% AD)
 * - 'e_backstab': Avanço das Sombras (finalizador nas costas) -> 22 AD (+70% AD) + 12 AP (+80% AP) with Costas bonus
 */
export function computeAlcyoneHit(
  kind: 'aa' | 'q' | 'e_flank' | 'e_backstab',
  stats: AlcyoneComputedStats,
  dummyAr: number,
  dummyMr: number,
  forcedZone: AnatomicalZoneId,
  roll01: number,
  currentHp: number,
): AlcyoneHitResult {
  const zone = resolveAnatomicalZone(
    forcedZone,
    roll01,
    kind === 'e_backstab' ? 'back' : undefined,
  );
  const zoneMult = 1 + zone.adBonusPct / 100;

  let skillName = 'Garras de Alcyone';
  let rawAd = 0;
  let rawAp = 0;

  if (kind === 'aa') {
    skillName = stats.transformed ? 'Chicote da Capa [Tr.]' : 'Garras [AA]';
    rawAd = stats.effectiveAd * zoneMult;
    rawAp = 0;
  } else if (kind === 'q') {
    skillName = stats.transformed ? 'Presas na Jugular (Puxão)' : 'Presas na Jugular [Q]';
    rawAd = (18 + stats.effectiveAd * 0.75) * zoneMult;
    rawAp = 25 + stats.effectiveAp * 0.9;
  } else if (kind === 'e_flank') {
    skillName = 'Avanço das Sombras (Corte)';
    rawAd = (10 + stats.effectiveAd * 0.4) * zoneMult;
    rawAp = 0;
  } else {
    skillName = 'Avanço das Sombras (Costas)';
    rawAd = (22 + stats.effectiveAd * 0.7) * zoneMult;
    rawAp = 12 + stats.effectiveAp * 0.8;
  }

  let finalDamage = 0;
  let damageType: 'AD' | 'MIXED' | 'AP_CRIT' = rawAp > 0 ? 'MIXED' : 'AD';

  if (stats.transformed) {
    // In Transformation [R], ALL damage converts into AP Critical mitigated by target MR!
    const totalConvertedAp = (rawAd + rawAp) * stats.critMultiplier;
    finalDamage = Math.max(1, Math.round(applyDefenseMitigation(totalConvertedAp, dummyMr)));
    damageType = 'AP_CRIT';
  } else {
    const mitAd = applyDefenseMitigation(rawAd, dummyAr);
    const mitAp = applyDefenseMitigation(rawAp, dummyMr);
    finalDamage = Math.max(1, Math.round(mitAd + mitAp));
  }

  let healAmount = 0;
  if (kind === 'aa') {
    // 7% Vampirism on AA
    healAmount = Math.max(1, Math.round(finalDamage * (stats.vampirismPct / 100)));
  } else if (kind === 'q') {
    // Heals 24% of missing HP!
    const missingHp = Math.max(0, stats.maxHp - currentHp);
    healAmount = Math.round(missingHp * 0.24);
  }

  const stunTriggered = zone.stunChancePct > 0;
  const zoneText = `${zone.label}${zone.adBonusPct > 0 ? ` (+${zone.adBonusPct}% AD)` : ''}${
    stunTriggered ? ` [+${zone.stunChancePct}% Stun]` : ''
  }`;

  const msNote = stats.msAdBonusPct > 0 ? ` • Rastro +${stats.msAdBonusPct}% AD` : '';
  const healNote =
    healAmount > 0
      ? kind === 'aa'
        ? ` • Vamp +${healAmount} HP`
        : ` • Cura 24% HP Perdido (+${healAmount} HP)`
      : '';

  const logTag =
    damageType === 'AP_CRIT'
      ? '[AP CRÍTICO • TR.]:'
      : damageType === 'MIXED'
        ? '[HÍBRIDO AD+AP]:'
        : '[ALCYONE AD]:';

  const logMessage = `${skillName} → ${finalDamage} dano em ${zoneText} (AR ${dummyAr}/MR ${dummyMr}${msNote}${healNote}).`;

  return {
    skillName,
    damageType,
    rawAd: Number(rawAd.toFixed(1)),
    rawAp: Number(rawAp.toFixed(1)),
    finalDamage,
    healAmount,
    zone,
    stunTriggered,
    logTag,
    logMessage,
  };
}

export interface TtkMetrics {
  elapsedSec: number;
  dps: number;
  estimatedSecToKill: number | null;
}

export function computeTtkMetrics(
  totalDamage: number,
  elapsedSec: number,
  remainingTargetHp: number,
): TtkMetrics {
  const safeElapsed = Math.max(0, elapsedSec);
  if (totalDamage <= 0 || safeElapsed < 0.05) {
    return { elapsedSec: Number(safeElapsed.toFixed(2)), dps: 0, estimatedSecToKill: null };
  }
  const dps = totalDamage / safeElapsed;
  const est = remainingTargetHp <= 0 ? 0 : remainingTargetHp / Math.max(0.1, dps);
  return {
    elapsedSec: Number(safeElapsed.toFixed(2)),
    dps: Number(dps.toFixed(1)),
    estimatedSecToKill: Number(est.toFixed(1)),
  };
}
