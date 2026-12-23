import {
  applyDoubleSpiralLaw,
  RANKED_WEAPONS_MAP,
  WEAPONS_V4,
  type AmmoKey,
  type SpiralQuality,
} from '../data/widDatabase';
import { PSX_3D_WEAPONS_MAP } from '../data/psxAssets';
import {
  computeEnePhysiologyEffects,
  type EnePhysiologyState,
} from './enePhysiology';
import {
  AMMO_BALLISTICS,
  computeEquipmentLoad,
  getCharacterCarryLimits,
  type ForgeMaterials,
} from './mechanicsV52';

export type CombatAnatomicalZone = 'head' | 'torso' | 'arms' | 'legs' | 'back';

export type CombatEneFocus = 'olhos' | 'pernas' | 'bracos' | 'tatuagem';

export type HeroReactionState = 'normal' | 'ene' | 'attack' | 'wounded';

export type DancePoseId = 'pacifico' | 'atlantico' | 'guarda_baixa';
export type DanceStepId = 'passo_cruzado' | 'giro_flanco' | 'recuo_finta';
export type DanceFinaleId = 'estocada_vetorial' | 'corte_friccao' | 'impacto_obsidiana';

export interface Combat25DEnemyDef {
  id: string;
  name: string;
  title: string;
  tier: string;
  maxHp: number;
  ad: number;
  ap: number;
  ar: number;
  mr: number;
  as: number;
  msPct: number;
  reachBlocks: number;
  counterWindowSec: number;
  defaultStartDistBlocks: number;
  defaultSpriteUrl: string;
  accentHex: string;
  goldReward: number;
}

export interface EnemyPerspectiveMetrics {
  distanceBlocks: number;
  enemyScale: number;
  stageZoom: number;
  fogOpacity: number;
  blurPx: number;
  rangeBand: 'curta' | 'media' | 'longa';
  rangeBandLabel: string;
}

export interface AnatomicalHitboxDef {
  id: CombatAnatomicalZone;
  label: string;
  shortEffect: string;
  xPct: number;
  yPct: number;
  requiresFlank?: boolean;
}

export interface Combat25DPlayerStats {
  maxHp: number;
  maxEne: number;
  ad: number;
  ap: number;
  msPct: number;
  as: number;
  cdReductionPct: number;
  hpRegen: number;
  ar: number;
  mr: number;
  physicalWeightKg: number;
  maxPhysicalWeightKg: number;
  eneWeightKg: number;
  maxEneWeightKg: number;
  eneOverloaded: boolean;
  critChancePct: number;
  critInterval: number;
  critDamageStatPct: number;
  critDamageMult: number;
  weaponRangeBlocks: number;
  vampirismPct: number;
  loadLabel: string;
  eneTransferSpeedPct: number;
  eneCostMult: number;
  physiologyLabel: string;
}

export interface Combat25DStrikeInput {
  stats: Combat25DPlayerStats;
  enemy: {
    ar: number;
    mr: number;
    guardOpen: boolean;
  };
  distanceBlocks: number;
  effectiveRangeBlocks: number;
  zone: CombatAnatomicalZone;
  flankActive: boolean;
  attackKind: 'aa' | 'dance' | 'ammo';
  aaCounterNext: number;
  bonusAdFlat?: number;
  bonusApFlat?: number;
  trueDamageFlat?: number;
  damageScale?: number;
}

export interface Combat25DStrikeResult {
  hit: boolean;
  cutAir: boolean;
  blockedBackZone: boolean;
  isCrit: boolean;
  isStun: boolean;
  appliedArmDebuff: boolean;
  appliedLegDebuff: boolean;
  adDamage: number;
  apDamage: number;
  trueDamage: number;
  finalDamage: number;
  vampHeal: number;
  mitigationSummary: string;
  note: string;
}

export interface BladeClashState {
  direction: 'left' | 'right';
  enemyReachBlocks: number;
  counterWindowSec: number;
  enemyEffectiveAs: number;
}

export interface BladeClashResolution {
  success: boolean;
  newDistanceBlocks: number;
  playerDamageTaken: number;
  enemyCounterDamage: number;
  stackGained: boolean;
  guardOpened: boolean;
  headline: string;
  detail: string;
}

export const COMBAT_ENEMIES: Record<string, Combat25DEnemyDef> = {
  ganki_errante: {
    id: 'ganki_errante',
    name: 'Ganki Errante',
    title: 'Perseguidor das Bordas de Sunavesta',
    tier: 'Classe B',
    maxHp: 520,
    ad: 42,
    ap: 14,
    ar: 22,
    mr: 14,
    as: 1.15,
    msPct: 98,
    reachBlocks: 5.5,
    counterWindowSec: 0.6,
    defaultStartDistBlocks: 14.0,
    defaultSpriteUrl: '/src/assets/images/combat_ganki_errante_1796407511404.jpg',
    accentHex: '#CEA17A',
    goldReward: 85,
  },
  ganki_noturno: {
    id: 'ganki_noturno',
    name: 'Ganki Noturno',
    title: 'Predador Silencioso da Floresta Escura',
    tier: 'Classe A',
    maxHp: 720,
    ad: 58,
    ap: 26,
    ar: 30,
    mr: 26,
    as: 1.38,
    msPct: 116,
    reachBlocks: 6.2,
    counterWindowSec: 0.52,
    defaultStartDistBlocks: 18.0,
    defaultSpriteUrl: '/src/assets/images/combat_ganki_errante_1796407511404.jpg',
    accentHex: '#DC2626',
    goldReward: 140,
  },
  aureole_imaturo: {
    id: 'aureole_imaturo',
    name: 'Aureole Imaturo',
    title: 'Entidade Espiritual de Alta Densidade ENE',
    tier: 'Classe A+',
    maxHp: 960,
    ad: 48,
    ap: 68,
    ar: 36,
    mr: 46,
    as: 1.08,
    msPct: 92,
    reachBlocks: 7.0,
    counterWindowSec: 0.65,
    defaultStartDistBlocks: 22.0,
    defaultSpriteUrl: '/src/assets/images/combat_aureole_boss_1796407510805.jpg',
    accentHex: '#F59E0B',
    goldReward: 210,
  },
  chefe_gehenna: {
    id: 'chefe_gehenna',
    name: 'Guardião de Gehenna',
    title: 'Chefe dos Andares Subterrâneos',
    tier: 'Classe S',
    maxHp: 1480,
    ad: 82,
    ap: 54,
    ar: 58,
    mr: 50,
    as: 1.28,
    msPct: 108,
    reachBlocks: 7.8,
    counterWindowSec: 0.55,
    defaultStartDistBlocks: 26.0,
    defaultSpriteUrl: '/src/assets/images/combat_aureole_boss_1796407510805.jpg',
    accentHex: '#5D020A',
    goldReward: 380,
  },
};

export const COMBAT_ENEMY_LIST: Combat25DEnemyDef[] = Object.values(COMBAT_ENEMIES);

export const ANATOMICAL_HITBOXES: readonly AnatomicalHitboxDef[] = [
  {
    id: 'head',
    label: 'CABEÇA',
    shortEffect: '+5% Base (+22% AD / +12% AP) • 5% Stun',
    xPct: 51,
    yPct: 22,
  },
  {
    id: 'torso',
    label: 'TORSO',
    shortEffect: '+3% Dano Final (Foco Alcyone)',
    xPct: 50,
    yPct: 45,
  },
  {
    id: 'arms',
    label: 'BRAÇOS',
    shortEffect: '+1% Dano • Reduz AS Inimigo (-25%)',
    xPct: 33,
    yPct: 47,
  },
  {
    id: 'legs',
    label: 'PERNAS',
    shortEffect: '+1% Dano • Reduz MS Inimigo (-30%)',
    xPct: 49,
    yPct: 76,
  },
  {
    id: 'back',
    label: 'COSTAS',
    shortEffect: '+2% + Emboscada 1.6x (Requer Flanco)',
    xPct: 72,
    yPct: 43,
    requiresFlank: true,
  },
];

export const ENE_FOCUS_OPTIONS: readonly {
  id: CombatEneFocus;
  label: string;
  bonusText: string;
}[] = [
  { id: 'olhos', label: 'Olhos', bonusText: '+10% Crítico & Leitura' },
  { id: 'pernas', label: 'Pernas', bonusText: '+18% MS & Avanço' },
  { id: 'bracos', label: 'Braços/Mãos', bonusText: '+18% AD & +16% AS' },
  { id: 'tatuagem', label: 'Tatuagem/Marca', bonusText: '+24% AP & +6% Vamp' },
];

export const DANCE_POSES: readonly {
  id: DancePoseId;
  label: string;
  summary: string;
  adMult: number;
  apMult: number;
  arBonus: number;
  eneCostMod: number;
}[] = [
  {
    id: 'pacifico',
    label: 'Postura do Pacífico',
    summary: '+12 AR/MR • Estabilidade',
    adMult: 1.0,
    apMult: 1.05,
    arBonus: 12,
    eneCostMod: 0,
  },
  {
    id: 'atlantico',
    label: 'Postura do Atlântico',
    summary: '+18% AD • Impulso Ofensivo',
    adMult: 1.18,
    apMult: 1.0,
    arBonus: 0,
    eneCostMod: 10,
  },
  {
    id: 'guarda_baixa',
    label: 'Guarda Baixa Oculta',
    summary: '+20% AP • -15 ENE Custo',
    adMult: 0.96,
    apMult: 1.2,
    arBonus: 6,
    eneCostMod: -15,
  },
];

export const DANCE_STEPS: readonly {
  id: DanceStepId;
  label: string;
  summary: string;
  deltaBlocks: number;
  opensFlank: boolean;
}[] = [
  {
    id: 'passo_cruzado',
    label: 'Passo Cruzado',
    summary: 'Avança -4.5 Blocos',
    deltaBlocks: -4.5,
    opensFlank: false,
  },
  {
    id: 'giro_flanco',
    label: 'Avanço das Sombras',
    summary: 'Avança -3.5B & Abre COSTAS',
    deltaBlocks: -3.5,
    opensFlank: true,
  },
  {
    id: 'recuo_finta',
    label: 'Recuo de Finta',
    summary: 'Recua +4.0B (Micro-Espaço)',
    deltaBlocks: 4.0,
    opensFlank: false,
  },
];

export const DANCE_FINALES: readonly {
  id: DanceFinaleId;
  label: string;
  summary: string;
  rangeBonusBlocks: number;
  adBonus: number;
  apBonus: number;
  trueDamage: number;
  eneCost: number;
  inflictsBleed?: boolean;
}[] = [
  {
    id: 'estocada_vetorial',
    label: 'Estocada Vetorial',
    summary: '+34 AD / +28 AP • +2.0B Range',
    rangeBonusBlocks: 2.0,
    adBonus: 34,
    apBonus: 28,
    trueDamage: 0,
    eneCost: 65,
  },
  {
    id: 'corte_friccao',
    label: 'Corte de Fricção',
    summary: '+48 AD • Sangramento Real',
    rangeBonusBlocks: 1.2,
    adBonus: 48,
    apBonus: 12,
    trueDamage: 0,
    eneCost: 55,
    inflictsBleed: true,
  },
  {
    id: 'impacto_obsidiana',
    label: 'Ponto Final (Obsidiana)',
    summary: '+64 Dano Real (Ignora AR/MR)',
    rangeBonusBlocks: 3.5,
    adBonus: 18,
    apBonus: 22,
    trueDamage: 64,
    eneCost: 90,
  },
];

export const DEFAULT_HERO_PORTRAIT_URL = '/src/assets/images/combat_samira_portrait_1796407512951.jpg';

const WEAPON_BASE_RANGE_BLOCKS: Record<string, number> = {
  ...Object.fromEntries(
    Object.values(RANKED_WEAPONS_MAP).map((w) => [w.id, w.rangeBlocks]),
  ),
  ...Object.fromEntries(
    Object.values(PSX_3D_WEAPONS_MAP).map((w) => [w.id, w.rangeBlocks]),
  ),
  adagas_perola: 5.5,
  laminas_alcyone: 6.4,
  corrente_samira: 9.5,
  espada_cavaleiro: 7.2,
  pistol_sunavesta: 18.0,
};

const WEAPON_ENE_WEIGHT_KG: Record<string, number> = {
  ...Object.fromEntries(
    Object.values(RANKED_WEAPONS_MAP).map((w) => [w.id, w.eneWeightKg]),
  ),
  ...Object.fromEntries(
    Object.values(PSX_3D_WEAPONS_MAP).map((w) => [w.id, w.eneWeightKg]),
  ),
  adagas_perola: 24,
  laminas_alcyone: 52,
  corrente_samira: 38,
  espada_cavaleiro: 46,
  pistol_sunavesta: 20,
};

export function clampDistanceBlocks(dist: number): number {
  if (!Number.isFinite(dist)) return 12.0;
  return Math.max(1.0, Math.min(40.0, Math.round(dist * 10) / 10));
}

/**
 * Computes 2.5D spatial perspective for enemy scaling, stage camera zoom, and atmospheric fog
 * based on exact distance in Blocks (1.0B to 40.0B).
 */
export function computeEnemyPerspective(distanceBlocks: number): EnemyPerspectiveMetrics {
  const d = clampDistanceBlocks(distanceBlocks);
  // Normalize distance: 0 at 1.0B (closest), 1 at 40.0B (farthest)
  const t = (d - 1.0) / 39.0;
  // Non-linear perspective curve: large growth at close range (1.25 -> 1.0 -> 0.45)
  const curved = Math.pow(t, 0.72);
  const enemyScale = Number((1.25 - curved * 0.80).toFixed(3)); // 1.25 at 1B, ~1.0 at 6.5B, 0.45 at 40B
  const stageZoom = Number((1.18 - curved * 0.18).toFixed(3));
  const fogOpacity = d <= 6.5 ? 0 : Number(Math.min(0.62, ((d - 6.5) / 33.5) * 0.62).toFixed(3));
  const blurPx = d <= 10 ? 0 : Number(Math.min(2.2, ((d - 10) / 30) * 2.2).toFixed(2));

  const rangeBand: EnemyPerspectiveMetrics['rangeBand'] =
    d <= 6.5 ? 'curta' : d <= 15.0 ? 'media' : 'longa';
  const rangeBandLabel =
    rangeBand === 'curta'
      ? 'Curta Distância (Corpo-a-Corpo)'
      : rangeBand === 'media'
        ? 'Média Distância (Tática)'
        : 'Longa Distância (Balística)';

  return {
    distanceBlocks: d,
    enemyScale,
    stageZoom,
    fogOpacity,
    blurPx,
    rangeBand,
    rangeBandLabel,
  };
}

/**
 * Computes all 15 real combat attributes synced with active character, equipped weapon,
 * INVENTÁRIO shop items weight/AR/AD, ENE body focus, dance pose, and clash stacks.
 */
export function computeCombat25DStats(params: {
  characterId: string;
  weaponId: string;
  equippedShopItems: readonly string[];
  eneFocus: CombatEneFocus;
  dancePose: DancePoseId;
  clashStacks: number;
  enePhysiology?: EnePhysiologyState;
  spiralQuality?: SpiralQuality;
}): Combat25DPlayerStats {
  const {
    characterId,
    weaponId,
    equippedShopItems,
    eneFocus,
    dancePose,
    clashStacks,
    enePhysiology,
    spiralQuality = 'original',
  } = params;
  const isAlcyone = characterId === 'alcyone';
  const isAri = characterId === 'ari';
  const isPerola = characterId === 'perola';

  const limits = getCharacterCarryLimits(characterId);
  const maxPhysicalWeightKg = limits.maxPhysicalWeightKg;
  const maxEneWeightKg = limits.maxEneWeightKg;
  const load = computeEquipmentLoad(
    weaponId,
    equippedShopItems,
    limits.baseBodyWeightKg,
    maxPhysicalWeightKg,
  );
  const pose = DANCE_POSES.find((p) => p.id === dancePose) ?? DANCE_POSES[0];
  const weapon = WEAPONS_V4[weaponId];
  const rankedWeapon = RANKED_WEAPONS_MAP[weaponId] ?? PSX_3D_WEAPONS_MAP[weaponId];
  const phys = enePhysiology
    ? computeEnePhysiologyEffects(enePhysiology, characterId)
    : null;

  const spiralAdBonus = applyDoubleSpiralLaw(load.adBonus, spiralQuality);
  const spiralApBonus = applyDoubleSpiralLaw(rankedWeapon?.apBonus ?? 0, spiralQuality);
  const spiralArBonus = applyDoubleSpiralLaw(rankedWeapon?.arBonus ?? 0, spiralQuality);

  const baseHp = isAlcyone ? 540 : isAri ? 380 : 350;
  const baseEne = isAlcyone ? 1050 : isPerola ? 920 : 880;
  const baseAd = (isAlcyone ? 72 : isPerola ? 64 : 58) + spiralAdBonus + (weapon ? 14 : 0);
  const baseAp = (isAlcyone ? 66 : isPerola ? 48 : 54) + Math.round(spiralApBonus * 0.5);
  const baseAr = Math.max(
    0,
    (isAlcyone ? 34 : 18) + load.arBonus + spiralArBonus + pose.arBonus + (phys?.arBonus ?? 0),
  );
  const baseMr = Math.max(
    0,
    (isAlcyone ? 26 : 16) + load.mrBonus + pose.arBonus + (phys?.mrBonus ?? 0),
  );
  const baseAs = isPerola ? 1.48 : isAlcyone ? 1.24 : 1.35;

  const eneWeightKg = WEAPON_ENE_WEIGHT_KG[weaponId] ?? 30;
  const eneOverloaded = eneWeightKg > maxEneWeightKg;

  const stackAdMult = 1 + Math.min(10, Math.max(0, clashStacks)) * 0.04;
  const ad = Math.round(
    baseAd *
      pose.adMult *
      (eneFocus === 'bracos' ? 1.18 : 1.0) *
      (phys?.adMult ?? 1.0) *
      stackAdMult,
  );
  const ap = Math.round(
    baseAp *
      pose.apMult *
      (eneFocus === 'tatuagem' ? 1.24 : 1.0) *
      (phys?.apMult ?? 1.0),
  );

  const msPct = Math.round(
    100 *
      load.msMultiplier *
      (eneFocus === 'pernas' ? 1.18 : 1.0) *
      (phys?.msMult ?? 1.0),
  );
  const asRaw =
    baseAs *
    (eneFocus === 'bracos' ? 1.16 : 1.0) *
    (phys?.asMult ?? 1.0) *
    (eneOverloaded ? 0.62 : 1.0);
  const as = Number(asRaw.toFixed(2));

  const critChancePct = Math.min(
    100,
    (isPerola ? 20 : 10) + (eneFocus === 'olhos' ? 10 : 0) + (phys?.critBonusPct ?? 0),
  );
  const critInterval = Math.max(1, Math.round(100 / Math.max(5, critChancePct)));

  // Law 1d: Crit Damage scales +0.6x per 10% crit damage stat (0% to 200%)
  const critDamageStatPct = isAlcyone ? 20 : 10;
  const critDamageMult = Number((1 + (critDamageStatPct / 10) * 0.6).toFixed(2));

  const weaponRangeBlocks = WEAPON_BASE_RANGE_BLOCKS[weaponId] ?? 6.2;
  const vampirismPct = (isAlcyone ? 6 : 4) + (eneFocus === 'tatuagem' ? 6 : 0);

  return {
    maxHp: baseHp,
    maxEne: baseEne,
    ad,
    ap,
    msPct,
    as,
    cdReductionPct: Math.min(45, (eneFocus === 'olhos' ? 15 : 10) + (phys?.cdReductionBonusPct ?? 0)),
    hpRegen: isAlcyone ? 14 : 10,
    ar: baseAr,
    mr: baseMr,
    physicalWeightKg: load.totalWeightKg,
    maxPhysicalWeightKg,
    eneWeightKg,
    maxEneWeightKg,
    eneOverloaded,
    critChancePct,
    critInterval,
    critDamageStatPct,
    critDamageMult,
    weaponRangeBlocks,
    vampirismPct,
    loadLabel: load.loadLabel,
    eneTransferSpeedPct: phys?.eneTransferSpeedPct ?? 100,
    eneCostMult: phys?.eneCostMult ?? 1.0,
    physiologyLabel: phys?.statusHeadline ?? 'Padrão',
  };
}

/**
 * Exact Law 1 mathematical resolution for every strike in 2.5D Tactical Combat.
 * - Range check in Blocks (0 dmg if out of range!)
 * - Anatomical multipliers (Head +5% [+22% AD / +12% AP] + 5% Stun, Torso +3%, Back +2% + 1.6x ambush, Arms +1% AS debuff, Legs +1% MS debuff)
 * - Defense mitigation: AR/(AR+50) for AD, MR/(MR+50) for AP, 0% mitigation for True Damage
 * - Deterministic Crit Counter (every critInterval basic attacks)
 */
export function resolveCombat25DStrike(input: Combat25DStrikeInput): Combat25DStrikeResult {
  const {
    stats,
    enemy,
    distanceBlocks,
    effectiveRangeBlocks,
    zone,
    flankActive,
    attackKind,
    aaCounterNext,
    bonusAdFlat = 0,
    bonusApFlat = 0,
    trueDamageFlat = 0,
    damageScale = 1,
  } = input;

  if (zone === 'back' && !flankActive) {
    return {
      hit: false,
      cutAir: false,
      blockedBackZone: true,
      isCrit: false,
      isStun: false,
      appliedArmDebuff: false,
      appliedLegDebuff: false,
      adDamage: 0,
      apDamage: 0,
      trueDamage: 0,
      finalDamage: 0,
      vampHeal: 0,
      mitigationSummary: 'COSTAS inacessíveis pela frente',
      note: 'Use Avanço das Sombras / Giro de Flanco para acessar as COSTAS do inimigo!',
    };
  }

  if (distanceBlocks > effectiveRangeBlocks + 0.01) {
    return {
      hit: false,
      cutAir: true,
      blockedBackZone: false,
      isCrit: false,
      isStun: false,
      appliedArmDebuff: false,
      appliedLegDebuff: false,
      adDamage: 0,
      apDamage: 0,
      trueDamage: 0,
      finalDamage: 0,
      vampHeal: 0,
      mitigationSummary: `Distância ${distanceBlocks.toFixed(1)}B > Range ${effectiveRangeBlocks.toFixed(1)}B`,
      note: `FORA DO ALCANCE (${distanceBlocks.toFixed(1)}B > ${effectiveRangeBlocks.toFixed(1)}B): o golpe cortou o ar e causou 0 de dano!`,
    };
  }

  // Raw AD / AP / True
  let rawAd = (stats.ad + bonusAdFlat) * damageScale;
  let rawAp = (attackKind === 'aa' ? stats.ap * 0.25 : stats.ap + bonusApFlat) * damageScale;
  let rawTrue = trueDamageFlat * damageScale;

  // Law 1b: Anatomical zone modifiers
  let finalZoneMult = 1.0;
  let isStun = false;
  let appliedArmDebuff = false;
  let appliedLegDebuff = false;

  if (zone === 'head') {
    rawAd *= 1.22 * 1.05;
    rawAp *= 1.12 * 1.05;
    // 5% Stun chance (deterministic 1-in-20 or guaranteed every 20th head strike counter)
    isStun = aaCounterNext % 20 === 0;
  } else if (zone === 'torso') {
    finalZoneMult = 1.03;
  } else if (zone === 'back') {
    finalZoneMult = 1.02 * 1.6; // +2% anatomical + 1.6x ambush backstab
  } else if (zone === 'arms') {
    finalZoneMult = 1.01;
    appliedArmDebuff = true;
  } else if (zone === 'legs') {
    finalZoneMult = 1.01;
    appliedLegDebuff = true;
  }

  // Guard opened by Axis Parry (+35%)
  const guardMult = enemy.guardOpen ? 1.35 : 1.0;

  // Law 1d: Deterministic Crit Counter on AA (or guaranteed ambush crit on Back)
  const isCrit =
    (attackKind === 'aa' && aaCounterNext % stats.critInterval === 0) || zone === 'back';
  const critMult = isCrit ? stats.critDamageMult : 1.0;

  // Law 1c: Real defense mitigation formulas AR / (AR + 50) & MR / (MR + 50)
  const arMitigation = enemy.ar / (enemy.ar + 50);
  const mrMitigation = enemy.mr / (enemy.mr + 50);

  const adDamage = Math.round(rawAd * (1 - arMitigation) * finalZoneMult * guardMult * critMult);
  const apDamage = Math.round(rawAp * (1 - mrMitigation) * finalZoneMult * guardMult * critMult);
  const trueDamage = Math.round(rawTrue * finalZoneMult * guardMult);

  const finalDamage = Math.max(1, adDamage + apDamage + trueDamage);
  const vampHeal = Math.round((finalDamage * stats.vampirismPct) / 100);

  const mitigationSummary = `AR ${Math.round(arMitigation * 100)}% • MR ${Math.round(mrMitigation * 100)}%${trueDamage > 0 ? ` • Real ${trueDamage}` : ''}`;
  const noteParts: string[] = [
    `Acerto em ${zone.toUpperCase()} (${distanceBlocks.toFixed(1)}B)`,
    `${finalDamage} Dano (${adDamage} AD / ${apDamage} AP${trueDamage > 0 ? ` / ${trueDamage} Real` : ''})`,
  ];
  if (isCrit) noteParts.push(`CRÍTICO ${critMult.toFixed(1)}x`);
  if (isStun) noteParts.push('ATORDOADO (STUN)');
  if (appliedArmDebuff) noteParts.push('AS Inimigo -25%');
  if (appliedLegDebuff) noteParts.push('MS Inimigo -30%');
  if (vampHeal > 0) noteParts.push(`+${vampHeal} HP Vamp`);

  return {
    hit: true,
    cutAir: false,
    blockedBackZone: false,
    isCrit,
    isStun,
    appliedArmDebuff,
    appliedLegDebuff,
    adDamage,
    apDamage,
    trueDamage,
    finalDamage,
    vampHeal,
    mitigationSummary,
    note: noteParts.join(' • '),
  };
}

/**
 * Resolves the 3 tactical Blade Clash / Micro-Spacing reactions.
 */
export function resolveBladeClash25D(params: {
  choice: 'micro_step' | 'cut_time' | 'axis_parry';
  currentDistanceBlocks: number;
  clash: BladeClashState;
  playerStats: Combat25DPlayerStats;
  enemyAd: number;
}): BladeClashResolution {
  const { choice, currentDistanceBlocks, clash, playerStats, enemyAd } = params;

  if (choice === 'micro_step') {
    const newDist = clampDistanceBlocks(currentDistanceBlocks + 2.5);
    const dodged = newDist > clash.enemyReachBlocks;
    if (dodged) {
      return {
        success: true,
        newDistanceBlocks: newDist,
        playerDamageTaken: 0,
        enemyCounterDamage: 0,
        stackGained: true,
        guardOpened: false,
        headline: 'MICRO-ESPAÇAMENTO PERFEITO (+2.5B)',
        detail: `Recuou para ${newDist.toFixed(1)}B (> alcance de ${clash.enemyReachBlocks.toFixed(1)}B). A lâmina inimiga cortou o vento e você ganhou +1 Stack Permanente!`,
      };
    }
    const reducedDmg = Math.max(8, Math.round(enemyAd * 0.45 * (1 - playerStats.ar / (playerStats.ar + 50))));
    return {
      success: false,
      newDistanceBlocks: newDist,
      playerDamageTaken: reducedDmg,
      enemyCounterDamage: 0,
      stackGained: false,
      guardOpened: false,
      headline: 'RECUO INSUFICIENTE',
      detail: `Mesmo recuando para ${newDist.toFixed(1)}B, a ponta da lâmina (${clash.enemyReachBlocks.toFixed(1)}B) ainda raspou e causou ${reducedDmg} de dano.`,
    };
  }

  if (choice === 'cut_time') {
    const faster = playerStats.as > clash.enemyEffectiveAs;
    if (faster) {
      const counterDmg = Math.round(playerStats.ad * 0.95);
      return {
        success: true,
        newDistanceBlocks: currentDistanceBlocks,
        playerDamageTaken: 0,
        enemyCounterDamage: counterDmg,
        stackGained: true,
        guardOpened: false,
        headline: 'CORTE DE TEMPO EXECUTADO',
        detail: `Sua AS (${playerStats.as.toFixed(2)}) superou a do inimigo (${clash.enemyEffectiveAs.toFixed(2)}) antes de ${clash.counterWindowSec.toFixed(2)}s! Contra-golpe de ${counterDmg} AD + 1 Stack!`,
      };
    }
    const penaltyDmg = Math.max(12, Math.round(enemyAd * 0.72 * (1 - playerStats.ar / (playerStats.ar + 50))));
    return {
      success: false,
      newDistanceBlocks: currentDistanceBlocks,
      playerDamageTaken: penaltyDmg,
      enemyCounterDamage: 0,
      stackGained: false,
      guardOpened: false,
      headline: 'AS INSUFICIENTE PARA CORTAR O TEMPO',
      detail: `Sua AS (${playerStats.as.toFixed(2)}) era inferior à do inimigo (${clash.enemyEffectiveAs.toFixed(2)}). Sofreu ${penaltyDmg} de dano!`,
    };
  }

  // axis_parry
  return {
    success: true,
    newDistanceBlocks: currentDistanceBlocks,
    playerDamageTaken: 0,
    enemyCounterDamage: 0,
    stackGained: true,
    guardOpened: true,
    headline: 'PARRY NO EIXO — GUARDA ABERTA',
    detail: `Desviou o deslize da lâmina para o eixo oposto! O próximo golpe causará +35% de dano (+1 Stack Permanente).`,
  };
}

/**
 * Pure selector for the Live Reaction Portrait state (4 automatic reactive states).
 */
export function resolveHeroReactionState(params: {
  attackPulseActive: boolean;
  currentHp: number;
  maxHp: number;
  eneActive: boolean;
}): HeroReactionState {
  if (params.attackPulseActive) return 'attack';
  const ratio = params.currentHp / Math.max(1, params.maxHp);
  if (ratio < 0.4) return 'wounded';
  if (params.eneActive) return 'ene';
  return 'normal';
}

export function getAmmoCombatRangeBlocks(ammoKey: AmmoKey): number {
  const spec = AMMO_BALLISTICS[ammoKey];
  if (!spec) return 24;
  return Math.min(40, Math.max(18, Math.round(spec.speed * 0.34)));
}

/**
 * Deterministic forge material spoils awarded upon defeating each 2.5D Combat adversary.
 */
export const COMBAT_25D_FORGE_DROPS: Record<string, ForgeMaterials> = {
  ganki_errante: { lascaFerro: 2, chumbo: 1, polvora: 1 },
  ganki_noturno: { lascaFerro: 2, chumbo: 2, polvora: 1 },
  aureole_imaturo: { lascaFerro: 2, chumbo: 2, polvora: 2 },
  chefe_gehenna: { lascaFerro: 4, chumbo: 3, polvora: 3 },
};

export function getEnemyForgeDrop(enemyId: string): ForgeMaterials {
  return COMBAT_25D_FORGE_DROPS[enemyId] ?? { lascaFerro: 1, chumbo: 1, polvora: 1 };
}

export interface BleedTickResolution {
  bleedDmg: number;
  nextEnemyHp: number;
  nextBleedTurns: number;
  killedByBleed: boolean;
}

/**
 * Resolves enemy Bleed damage at the start of enemy retaliation.
 * When bleed reduces HP to 0, `killedByBleed` is true so callers trigger victory
 * immediately and skip enemy counter-attack / advance.
 */
export function resolveEnemyTurnBleedTick(
  currentEnemyHp: number,
  enemyMaxHp: number,
  bleedTurns: number,
): BleedTickResolution {
  if (currentEnemyHp <= 0 || bleedTurns <= 0) {
    return {
      bleedDmg: 0,
      nextEnemyHp: Math.max(0, currentEnemyHp),
      nextBleedTurns: Math.max(0, bleedTurns),
      killedByBleed: false,
    };
  }
  const bleedDmg = Math.max(1, Math.round(enemyMaxHp * 0.035));
  const nextEnemyHp = Math.max(0, currentEnemyHp - bleedDmg);
  return {
    bleedDmg,
    nextEnemyHp,
    nextBleedTurns: Math.max(0, bleedTurns - 1),
    killedByBleed: nextEnemyHp <= 0,
  };
}

export interface WeaponComparisonResult {
  currentWeaponId: string;
  candidateWeaponId: string;
  isSameWeapon: boolean;
  current: Combat25DPlayerStats;
  candidate: Combat25DPlayerStats;
  deltaAd: number;
  deltaAp: number;
  deltaAr: number;
  deltaAs: number;
  deltaMsPct: number;
  deltaRangeBlocks: number;
  deltaWeightKg: number;
  deltaEneWeightKg: number;
  causesPhysicalOverload: boolean;
  causesEneOverload: boolean;
}

/**
 * Computes exact side-by-side weapon comparison deltas for the active character
 * using the single mathematical truth in `computeCombat25DStats`.
 */
export function compareWeaponsForCharacter(params: {
  characterId: string;
  currentWeaponId: string;
  candidateWeaponId: string;
  equippedShopItems: readonly string[];
  enePhysiology?: EnePhysiologyState;
  spiralQuality?: SpiralQuality;
}): WeaponComparisonResult {
  const current = computeCombat25DStats({
    characterId: params.characterId,
    weaponId: params.currentWeaponId,
    equippedShopItems: params.equippedShopItems,
    eneFocus: 'olhos',
    dancePose: 'pacifico',
    clashStacks: 0,
    enePhysiology: params.enePhysiology,
    spiralQuality: params.spiralQuality ?? 'original',
  });

  const candidate = computeCombat25DStats({
    characterId: params.characterId,
    weaponId: params.candidateWeaponId,
    equippedShopItems: params.equippedShopItems,
    eneFocus: 'olhos',
    dancePose: 'pacifico',
    clashStacks: 0,
    enePhysiology: params.enePhysiology,
    spiralQuality: params.spiralQuality ?? 'original',
  });

  return {
    currentWeaponId: params.currentWeaponId,
    candidateWeaponId: params.candidateWeaponId,
    isSameWeapon: params.currentWeaponId === params.candidateWeaponId,
    current,
    candidate,
    deltaAd: candidate.ad - current.ad,
    deltaAp: candidate.ap - current.ap,
    deltaAr: candidate.ar - current.ar,
    deltaAs: Number((candidate.as - current.as).toFixed(2)),
    deltaMsPct: candidate.msPct - current.msPct,
    deltaRangeBlocks: Number((candidate.weaponRangeBlocks - current.weaponRangeBlocks).toFixed(1)),
    deltaWeightKg: Number((candidate.physicalWeightKg - current.physicalWeightKg).toFixed(1)),
    deltaEneWeightKg: candidate.eneWeightKg - current.eneWeightKg,
    causesPhysicalOverload: candidate.loadLabel === 'Sobrepeso',
    causesEneOverload: candidate.eneOverloaded,
  };
}

