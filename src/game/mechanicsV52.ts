/**
 * Pure v5.2 Gameplay Mechanics, Lock-On Math, Equipment Weight & Acoustics,
 * Regional 3D Teleportation, Occultist Class Mastery, and Permanent Save Schema.
 *
 * Zero Three.js or DOM dependency so every formula can be unit-tested with `node:test`.
 */
import {
  ROSTER_DB,
  type AmmoKey,
  type EneZoneId,
  type SpiralQuality,
} from '../data/widDatabase';
import { PSX_3D_RANKED_WEAPONS } from '../data/psxAssets';
import {
  ARMOR_GRADES_V58,
  RANKED_ITEMS_V58,
  RANKED_WEAPONS_V58,
} from '../data/widCatalogV58';
import type { PlayableHeroId, ResolvedAnatomicalZone, SandboxConfig } from './alcyoneKit';
import {
  DEFAULT_ENE_PHYSIOLOGY_STATE,
  type EnePhysiologyState,
  type FingerNerveId,
} from './enePhysiology';
import { HYDRO_LANDMARKS } from './hydrography';
import type { AtmosphereId } from './types';

/* ========================================================================= */
/* 1. TACTICAL LOCK-ON, ORBITAL STRAFE & ANATOMICAL ZONE SELECTOR            */
/* ========================================================================= */

export type LockOnSelectableZone = 'head' | 'torso' | 'arms' | 'legs';

export const LOCK_ON_ZONES_ORDER: readonly LockOnSelectableZone[] = [
  'head',
  'torso',
  'arms',
  'legs',
] as const;

export interface LockOnZoneDetails {
  id: ResolvedAnatomicalZone;
  label: string;
  shortLabel: string;
  bonusSummary: string;
  baseDamageBonusPct: number;
  adBonusPct: number;
  apBonusPct: number;
  stunChancePct: number;
  reducesEnemyAsPct: number;
  reducesEnemyMsPct: number;
  ambushBackstabMult: number;
  bodyHeightOffset: number; // Height on 4.3u humanoid target
  sideOffset: number;
  accentHex: string;
}

export const LOCK_ON_ZONE_SPECS: Record<ResolvedAnatomicalZone, LockOnZoneDetails> = {
  head: {
    id: 'head',
    label: 'CABEÇA',
    shortLabel: 'Cabeça',
    bonusSummary: '+5% Base / +22% AD / +12% AP / +5% Stun',
    baseDamageBonusPct: 5,
    adBonusPct: 22,
    apBonusPct: 12,
    stunChancePct: 5,
    reducesEnemyAsPct: 0,
    reducesEnemyMsPct: 0,
    ambushBackstabMult: 1.0,
    bodyHeightOffset: 3.92,
    sideOffset: 0,
    accentHex: '#f43f5e',
  },
  torso: {
    id: 'torso',
    label: 'TORSO',
    shortLabel: 'Torso',
    bonusSummary: '+3% Dano Final',
    baseDamageBonusPct: 3,
    adBonusPct: 3,
    apBonusPct: 3,
    stunChancePct: 0,
    reducesEnemyAsPct: 0,
    reducesEnemyMsPct: 0,
    ambushBackstabMult: 1.0,
    bodyHeightOffset: 2.65,
    sideOffset: 0,
    accentHex: '#E8C69E',
  },
  arms: {
    id: 'arms',
    label: 'BRAÇOS',
    shortLabel: 'Braços',
    bonusSummary: '+1% Dano / Reduz AS Inimigo (-25%)',
    baseDamageBonusPct: 1,
    adBonusPct: 1,
    apBonusPct: 1,
    stunChancePct: 0,
    reducesEnemyAsPct: 25,
    reducesEnemyMsPct: 0,
    ambushBackstabMult: 1.0,
    bodyHeightOffset: 2.6,
    sideOffset: 0.72,
    accentHex: '#38bdf8',
  },
  legs: {
    id: 'legs',
    label: 'PERNAS',
    shortLabel: 'Pernas',
    bonusSummary: '+1% Dano / Reduz MS Inimigo (-30%)',
    baseDamageBonusPct: 1,
    adBonusPct: 1,
    apBonusPct: 1,
    stunChancePct: 0,
    reducesEnemyAsPct: 0,
    reducesEnemyMsPct: 30,
    ambushBackstabMult: 1.0,
    bodyHeightOffset: 1.15,
    sideOffset: 0,
    accentHex: '#fbbf24',
  },
  back: {
    id: 'back',
    label: 'COSTAS',
    shortLabel: 'Costas',
    bonusSummary: '+2% Dano • Crítico de Emboscada (1.6x)',
    baseDamageBonusPct: 2,
    adBonusPct: 2,
    apBonusPct: 2,
    stunChancePct: 0,
    reducesEnemyAsPct: 0,
    reducesEnemyMsPct: 0,
    ambushBackstabMult: 1.6,
    bodyHeightOffset: 2.7,
    sideOffset: 0,
    accentHex: '#c084fc',
  },
};

export function cycleLockOnZone(
  current: LockOnSelectableZone,
  delta: number,
): LockOnSelectableZone {
  const idx = LOCK_ON_ZONES_ORDER.indexOf(current);
  const step = delta >= 0 ? 1 : -1;
  const nextIdx = (idx + step + LOCK_ON_ZONES_ORDER.length) % LOCK_ON_ZONES_ORDER.length;
  return LOCK_ON_ZONES_ORDER[nextIdx];
}

/**
 * Checks in 3D XZ space whether the attacker is positioned behind the target's back.
 * targetFacingYaw follows Three.js convention: forward = (sin(yaw), cos(yaw)).
 */
export function isAttackerBehindTarget(
  attackerX: number,
  attackerZ: number,
  targetX: number,
  targetZ: number,
  targetFacingYaw: number,
): boolean {
  const toAttackerX = attackerX - targetX;
  const toAttackerZ = attackerZ - targetZ;
  const len = Math.hypot(toAttackerX, toAttackerZ);
  if (len < 0.001) return false;
  const nx = toAttackerX / len;
  const nz = toAttackerZ / len;
  const targetFwdX = Math.sin(targetFacingYaw);
  const targetFwdZ = Math.cos(targetFacingYaw);
  // dot < -0.35 => attacker stands within a generous 138° rear ambush cone behind target's back
  const dot = nx * targetFwdX + nz * targetFwdZ;
  return dot < -0.35;
}

export function resolveEffectiveLockZone(
  selected: LockOnSelectableZone,
  attackerX: number,
  attackerZ: number,
  targetX: number,
  targetZ: number,
  targetFacingYaw: number,
): { zone: ResolvedAnatomicalZone; isBehind: boolean; spec: LockOnZoneDetails } {
  const behind = isAttackerBehindTarget(
    attackerX,
    attackerZ,
    targetX,
    targetZ,
    targetFacingYaw,
  );
  const zone: ResolvedAnatomicalZone = behind ? 'back' : selected;
  return {
    zone,
    isBehind: behind,
    spec: LOCK_ON_ZONE_SPECS[zone],
  };
}

/**
 * Computes true Lock-On facing & orbital strafe movement:
 * - Character ALWAYS faces the locked target (`facingYaw`).
 * - Pressing W advances toward target; pressing S walks BACKWARD keeping guard facing target.
 * - Pressing A/D orbits laterally perpendicular to the target vector.
 */
export function computeLockOnMovement(
  moveForward: number,
  moveRight: number,
  playerX: number,
  playerZ: number,
  targetX: number,
  targetZ: number,
): { hasMove: boolean; dirX: number; dirZ: number; facingYaw: number; isBackpedaling: boolean; isStrafing: boolean } {
  const toTargetX = targetX - playerX;
  const toTargetZ = targetZ - playerZ;
  const dist = Math.hypot(toTargetX, toTargetZ);
  const fwdX = dist > 0.001 ? toTargetX / dist : 0;
  const fwdZ = dist > 0.001 ? toTargetZ / dist : -1;
  const facingYaw = Math.atan2(fwdX, fwdZ);

  // Right-hand tangent perpendicular to forward (so D orbits right/clockwise around target, A orbits left/counter-clockwise)
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const mag = Math.hypot(moveForward, moveRight);
  if (mag < 0.05) {
    return {
      hasMove: false,
      dirX: fwdX,
      dirZ: fwdZ,
      facingYaw,
      isBackpedaling: false,
      isStrafing: false,
    };
  }

  const nf = moveForward / mag;
  const nr = moveRight / mag;
  const rawX = fwdX * nf + rightX * nr;
  const rawZ = fwdZ * nf + rightZ * nr;
  const rLen = Math.hypot(rawX, rawZ) || 1;
  return {
    hasMove: true,
    dirX: rawX / rLen,
    dirZ: rawZ / rLen,
    facingYaw,
    isBackpedaling: moveForward < -0.1,
    isStrafing: Math.abs(moveRight) > 0.1,
  };
}

/* ========================================================================= */
/* 2. EQUIPMENT WEIGHT, MS PENALTY & ACOUSTIC NOISE RADIUS (IN BLOCKS)       */
/* ========================================================================= */

export interface EquipmentItemStats {
  name: string;
  slot: 'weapon' | 'armor' | 'clothing' | 'utility';
  weightKg: number;
  arBonus: number;
  mrBonus: number;
  adBonus: number;
  noiseModBlocks: number;
}

export const WEAPON_WEIGHT_TABLE: Record<string, { weightKg: number; adBonus: number; noiseModBlocks: number }> = {
  ...Object.fromEntries(
    [...RANKED_WEAPONS_V58, ...PSX_3D_RANKED_WEAPONS].map((w) => [
      w.id,
      { weightKg: w.weightKg, adBonus: w.adBonus, noiseModBlocks: w.noiseModBlocks },
    ]),
  ),
  balanca_vinica: { weightKg: 1.8, adBonus: 2, noiseModBlocks: -1.0 },
};

export const SHOP_EQUIPMENT_TABLE: Record<string, EquipmentItemStats> = {
  // All 39 Ranked Weapons & Chains from Mercador
  ...Object.fromEntries(
    RANKED_WEAPONS_V58.map((w) => {
      const key = `${w.rank}º. ${w.name} [Tier ${w.tier}]`;
      return [
        key,
        {
          name: key,
          slot: 'weapon' as const,
          weightKg: w.weightKg,
          arBonus: w.arBonus,
          mrBonus: Math.round(w.apBonus * 0.2),
          adBonus: w.adBonus,
          noiseModBlocks: w.noiseModBlocks,
        },
      ];
    }),
  ),
  // All Armor Grades 1 to 6
  ...Object.fromEntries(
    ARMOR_GRADES_V58.map((a) => [
      a.name,
      {
        name: a.name,
        slot: 'armor' as const,
        weightKg: a.weightKg,
        arBonus: a.arBonus,
        mrBonus: a.mrBonus,
        adBonus: a.adBonus,
        noiseModBlocks: a.noiseModBlocks,
      },
    ]),
  ),
  // All Ranked Items (12º to 1º)
  ...Object.fromEntries(
    RANKED_ITEMS_V58.map((it) => {
      const key = `${it.rank}º. ${it.name}`;
      return [
        key,
        {
          name: key,
          slot: 'utility' as const,
          weightKg: it.weightKg,
          arBonus: it.arBonus,
          mrBonus: it.mrBonus,
          adBonus: it.adBonus,
          noiseModBlocks: it.noiseModBlocks,
        },
      ];
    }),
  ),
  // Light Conductors & Legacy Shop Keys (100% backward compatible)
  'Luvas de Couro Fino Condutoras de ENE': {
    name: 'Luvas de Couro Fino Condutoras de ENE',
    slot: 'clothing',
    weightKg: 0.25,
    arBonus: 2,
    mrBonus: 10,
    adBonus: 2,
    noiseModBlocks: -0.5,
  },
  'Anéis & Pulseiras Condutoras de Prata/Cobre': {
    name: 'Anéis & Pulseiras Condutoras de Prata/Cobre',
    slot: 'clothing',
    weightKg: 0.2,
    arBonus: 0,
    mrBonus: 8,
    adBonus: 0,
    noiseModBlocks: 0,
  },
  'Agulhão do Compasso Cego [Tier B]': {
    name: 'Agulhão do Compasso Cego [Tier B]',
    slot: 'weapon',
    weightKg: 6.5,
    arBonus: 0,
    mrBonus: 0,
    adBonus: 12,
    noiseModBlocks: 0.5,
  },
  'Chakram da Órbita Faminta [Tier B+]': {
    name: 'Chakram da Órbita Faminta [Tier B+]',
    slot: 'weapon',
    weightKg: 4.2,
    arBonus: 0,
    mrBonus: 4,
    adBonus: 15,
    noiseModBlocks: 1.0,
  },
  'Bainha da Queda Livre [Tier B]': {
    name: 'Bainha da Queda Livre [Tier B]',
    slot: 'weapon',
    weightKg: 9.0,
    arBonus: 2,
    mrBonus: 0,
    adBonus: 10,
    noiseModBlocks: 1.0,
  },
  'Armadura de Cavaleira de Yavanna (Padrão Samira)': {
    name: 'Armadura de Cavaleira de Yavanna (Padrão Samira)',
    slot: 'armor',
    weightKg: 16.5,
    arBonus: 22,
    mrBonus: 10,
    adBonus: 4,
    noiseModBlocks: 1.5,
  },
  'Armadura Solar de Sunavesta': {
    name: 'Armadura Solar de Sunavesta',
    slot: 'armor',
    weightKg: 19.0,
    arBonus: 24,
    mrBonus: 14,
    adBonus: 3,
    noiseModBlocks: 2.0,
  },
  'Armadura Real de Draktã': {
    name: 'Armadura Real de Draktã',
    slot: 'armor',
    weightKg: 21.5,
    arBonus: 28,
    mrBonus: 16,
    adBonus: 5,
    noiseModBlocks: 2.5,
  },
  'Armadura Nobre de Ziragot (Casa Herculé)': {
    name: 'Armadura Nobre de Ziragot (Casa Herculé)',
    slot: 'armor',
    weightKg: 14.0,
    arBonus: 20,
    mrBonus: 12,
    adBonus: 6,
    noiseModBlocks: 0.5,
  },
  'Armadura Imperial de Borineya (Kalistrov)': {
    name: 'Armadura Imperial de Borineya (Kalistrov)',
    slot: 'armor',
    weightKg: 26.0,
    arBonus: 34,
    mrBonus: 14,
    adBonus: 7,
    noiseModBlocks: 3.5,
  },
  'Armadura Prateada e Branca de Alexya Kalistrov (Livros 5–6)': {
    name: 'Armadura Prateada e Branca de Alexya Kalistrov (Livros 5–6)',
    slot: 'armor',
    weightKg: 17.5,
    arBonus: 29,
    mrBonus: 20,
    adBonus: 6,
    noiseModBlocks: 1.5,
  },
  'Couraça de Chumbo Grau 4 (Treino de Sobrepeso)': {
    name: 'Couraça de Chumbo Grau 4 (Treino de Sobrepeso)',
    slot: 'armor',
    weightKg: 95.0,
    arBonus: 34,
    mrBonus: 10,
    adBonus: 6,
    noiseModBlocks: 7.5,
  },
  'Gargantilha & Braceletes de Aço Negro (Grau 3)': {
    name: 'Gargantilha & Braceletes de Aço Negro (Grau 3)',
    slot: 'armor',
    weightKg: 18.0,
    arBonus: 14,
    mrBonus: 8,
    adBonus: 2,
    noiseModBlocks: 2.0,
  },
  'Faixas do Lutador [Tier C+]': {
    name: 'Faixas do Lutador [Tier C+]',
    slot: 'armor',
    weightKg: 0.2,
    arBonus: 5,
    mrBonus: 0,
    adBonus: 7,
    noiseModBlocks: -1.0,
  },
  'Conjunto de Correntes Douradas Vínicas (Quadril & Busto)': {
    name: 'Conjunto de Correntes Douradas Vínicas (Quadril & Busto)',
    slot: 'clothing',
    weightKg: 3.0,
    arBonus: 2,
    mrBonus: 12,
    adBonus: 0,
    noiseModBlocks: 0.5,
  },
  'Sobretudo Escuro de Viagem (Estilo Yavanna)': {
    name: 'Sobretudo Escuro de Viagem (Estilo Yavanna)',
    slot: 'clothing',
    weightKg: 4.5,
    arBonus: 4,
    mrBonus: 4,
    adBonus: 0,
    noiseModBlocks: -1.5,
  },
  'Lanterna de Sebo de Enforcado [Tier B-]': {
    name: 'Lanterna de Sebo de Enforcado [Tier B-]',
    slot: 'utility',
    weightKg: 2.2,
    arBonus: 0,
    mrBonus: 6,
    adBonus: 0,
    noiseModBlocks: 0,
  },
  'Óculos da Adinamia [Tier A-]': {
    name: 'Óculos da Adinamia [Tier A-]',
    slot: 'utility',
    weightKg: 0.4,
    arBonus: 0,
    mrBonus: 8,
    adBonus: 5,
    noiseModBlocks: -0.5,
  },
};

export interface EquipmentLoadSummary {
  extraWeightKg: number;
  totalWeightKg: number;
  arBonus: number;
  mrBonus: number;
  adBonus: number;
  noiseModBlocks: number;
  msMultiplier: number; // 0.68..1.05 real physical speed factor
  staminaDrainMult: number;
  loadLabel: 'Leve' | 'Equilibrado' | 'Pesado' | 'Sobrepeso';
}

export interface CharacterCarryLimits {
  baseBodyWeightKg: number;
  maxPhysicalWeightKg: number;
  maxEneWeightKg: number;
}

/**
 * Derives real physical & ENE carrying capacities directly from the active character's
 * canonical stats (Força, Vigor, ENE) across all 16 members of ROSTER_DB.
 */
export function getCharacterCarryLimits(characterId: string): CharacterCarryLimits {
  const char = ROSTER_DB[characterId] ?? ROSTER_DB.samira;
  const { forca, vigor, ene } = char.stats;

  // Preserve iconic canonical weights for core heroes while scaling truthfully for all 16
  let baseBodyWeightKg = Math.round(58 + Math.min(64, forca * 0.085 + vigor * 0.065));
  if (characterId === 'alcyone') baseBodyWeightKg = 110;
  else if (characterId === 'ari') baseBodyWeightKg = 76;
  else if (characterId === 'samira') baseBodyWeightKg = 72;

  const maxPhysicalWeightKg = Math.max(
    110,
    Math.round(90 + forca * 0.62 + vigor * 0.45),
  );
  const maxEneWeightKg = Math.max(
    55,
    Math.round(42 + ene * 0.145),
  );

  return {
    baseBodyWeightKg,
    maxPhysicalWeightKg,
    maxEneWeightKg,
  };
}

export function computeEquipmentLoad(
  weaponId: string,
  equippedShopItems: readonly string[],
  baseBodyWeightKg: number,
  maxWeightKg: number = 590,
): EquipmentLoadSummary {
  const wep = WEAPON_WEIGHT_TABLE[weaponId] ?? { weightKg: 4.0, adBonus: 0, noiseModBlocks: 0 };
  let extraWeightKg = wep.weightKg;
  let arBonus = 0;
  let mrBonus = 0;
  let adBonus = wep.adBonus;
  let noiseModBlocks = wep.noiseModBlocks;

  for (const name of equippedShopItems) {
    const item = SHOP_EQUIPMENT_TABLE[name];
    if (!item) continue;
    extraWeightKg += item.weightKg;
    arBonus += item.arBonus;
    mrBonus += item.mrBonus;
    adBonus += item.adBonus;
    noiseModBlocks += item.noiseModBlocks;
  }

  const totalWeightKg = Math.round((baseBodyWeightKg + extraWeightKg) * 10) / 10;
  // Physical burden scales MS smoothly: extra gear > 25kg begins slowing down; heavy armor (95kg+) drops MS noticeably!
  const burdenRatio = Math.max(0, extraWeightKg / Math.max(120, maxWeightKg * 0.45));
  const msMultiplier = Number(Math.max(0.68, Math.min(1.04, 1.02 - burdenRatio * 0.34)).toFixed(3));
  const staminaDrainMult = Number((1 + Math.max(0, extraWeightKg - 15) * 0.0065).toFixed(2));

  let loadLabel: EquipmentLoadSummary['loadLabel'] = 'Equilibrado';
  const overloadThreshold = Math.max(70, Math.min(140, maxWeightKg * 0.28));
  const heavyThreshold = Math.max(30, overloadThreshold * 0.44);
  if (extraWeightKg <= 10) loadLabel = 'Leve';
  else if (extraWeightKg >= Math.min(85, overloadThreshold)) loadLabel = 'Sobrepeso';
  else if (extraWeightKg >= Math.min(35, heavyThreshold)) loadLabel = 'Pesado';

  return {
    extraWeightKg: Number(extraWeightKg.toFixed(1)),
    totalWeightKg,
    arBonus,
    mrBonus,
    adBonus,
    noiseModBlocks: Number(noiseModBlocks.toFixed(1)),
    msMultiplier,
    staminaDrainMult,
    loadLabel,
  };
}

/**
 * Computes real Acoustic Emission Radius in Blocks:
 * - Stationary (speed < 0.45): 1B
 * - Light step / low load: ~7B
 * - Running / Heavy armor / Rolling: 15B to 25B
 */
export function computeNoiseRadiusBlocks(
  groundSpeed: number,
  extraWeightKg: number,
  noiseModBlocks: number,
  isRolling: boolean,
  isAttacking: boolean,
  isSwimming: boolean,
  isCrouching: boolean = false,
  isSprinting: boolean = false,
): { radiusBlocks: number; tier: 'silencioso' | 'passo_leve' | 'corrida_pesada' | 'alto' } {
  if (isAttacking) {
    const r = Math.max(14, Math.min(25, Math.round(16 + extraWeightKg * 0.05 + noiseModBlocks)));
    return { radiusBlocks: r, tier: 'alto' };
  }
  if (isRolling) {
    const r = Math.max(15, Math.min(25, Math.round(17 + extraWeightKg * 0.07 + noiseModBlocks)));
    return { radiusBlocks: r, tier: 'alto' };
  }
  // v5.3 Stealth Crouch [Ctrl]: strictly dampens footsteps to 1 Bloco (silencioso)
  if (isCrouching) {
    return { radiusBlocks: 1, tier: 'silencioso' };
  }
  if (groundSpeed < 0.45) {
    return { radiusBlocks: 1, tier: 'silencioso' };
  }

  // Light walk vs full run / sprint + armor weight noise
  const speedRatio = Math.min(1.45, groundSpeed / 13.8);
  const weightNoise = Math.min(9.5, extraWeightKg * 0.085);
  const swimBonus = isSwimming ? 3.5 : 0;
  const sprintBonus = isSprinting ? 4.5 : 0;
  // Base 7B for light step scaling up to 15B–25B on full sprint or heavy armor
  const raw = 6.5 + speedRatio * 8.5 + weightNoise + noiseModBlocks + swimBonus + sprintBonus;
  const clamped = Math.max(3, Math.min(25, Math.round(raw)));

  if (clamped <= 9) return { radiusBlocks: clamped, tier: 'passo_leve' };
  if (clamped <= 18) return { radiusBlocks: clamped, tier: 'corrida_pesada' };
  return { radiusBlocks: clamped, tier: 'alto' };
}

/* ========================================================================= */
/* 3. ORGANIC CLASS PROGRESSION & OCCULTIST CLASS SYMBOL                     */
/* ========================================================================= */

export interface ClassXpState {
  shooterXp: number;       // Throwing stones + firing active ammo
  meleeXp: number;         // Punches, kicks, Alcyone AA/Q/E
  tankXp: number;          // Overweight movement, shield, W wall, damage tanked
  anatomyXp: number;       // Lock-on head/arms/legs/backstab surgical hits
  stonesHit: number;
  projectilesHit: number;
  destructiblesBroken: number;
}

export const INITIAL_CLASS_XP: ClassXpState = {
  shooterXp: 0,
  meleeXp: 0,
  tankXp: 0,
  anatomyXp: 0,
  stonesHit: 0,
  projectilesHit: 0,
  destructiblesBroken: 0,
};

export interface OccultistClassProfile {
  damagePct: number;       // % Dano (Atirador + Combate)
  tankPct: number;         // % Tanque (Sobrepeso + Defesa)
  anatomyPct: number;      // % Suporte-Anatomia (Mira Cirúrgica + Furtividade)
  shooterLevel: number;
  dominantTitle: string;
}

export function computeOccultistClassProfile(xp: ClassXpState): OccultistClassProfile {
  const dmgPool = xp.shooterXp + xp.meleeXp;
  const tankPool = xp.tankXp;
  const anatPool = xp.anatomyXp;
  const total = dmgPool + tankPool + anatPool;

  const shooterLevel = Math.floor(xp.shooterXp / 45) + 1;

  if (total <= 0) {
    return {
      damagePct: 34,
      tankPct: 33,
      anatomyPct: 33,
      shooterLevel: 1,
      dominantTitle: 'Iniciado sem Forma',
    };
  }

  const damagePct = Math.round((dmgPool / total) * 100);
  const tankPct = Math.round((tankPool / total) * 100);
  const anatomyPct = Math.max(0, 100 - damagePct - tankPct);

  let dominantTitle = 'Equilibrado de Sunavesta';
  if (xp.shooterXp >= xp.meleeXp && xp.shooterXp >= tankPool && xp.shooterXp >= anatPool && xp.shooterXp >= 15) {
    dominantTitle = 'Atirador Ocultista';
  } else if (damagePct >= tankPct && damagePct >= anatomyPct) {
    dominantTitle = 'Carrasco de Lâminas';
  } else if (tankPct >= damagePct && tankPct >= anatomyPct) {
    dominantTitle = 'Colosso de Sobrepeso';
  } else {
    dominantTitle = 'Cirurgião Anatômico';
  }

  return {
    damagePct,
    tankPct,
    anatomyPct,
    shooterLevel,
    dominantTitle,
  };
}

/* ========================================================================= */
/* 4. REGIONAL 3D WORLD TELEPORT LANDMARKS (7200x7200 CONTINENTAL SUNAVESTA) */
/* ========================================================================= */

export type WorldRegionId =
  | 'bridge'
  | 'marx_cabin'
  | 'lake'
  | 'swamp'
  | 'manor'
  | 'coast'
  | 'north_woods'
  | 'east_giants'
  | 'south_meadow';

export interface WorldRegionLandmark {
  id: WorldRegionId;
  label: string;
  subtitle: string;
  x: number;
  z: number;
  camYaw: number;
  atmosphereHint?: AtmosphereId;
}

export const WORLD_TELEPORT_LANDMARKS: Record<WorldRegionId, WorldRegionLandmark> = {
  bridge: {
    id: 'bridge',
    label: 'Ponte Monumental',
    subtitle: 'Estrada de Pedra (33u) • Portão Triplo de Sunavesta',
    x: 0,
    z: 66.0,
    camYaw: 0,
  },
  marx_cabin: {
    id: 'marx_cabin',
    label: 'Cabana do Marx',
    subtitle: 'Varanda do Caçador • Barris de Cerveja & Contratos [E]',
    x: 54.0,
    z: 48.0,
    camYaw: -2.45,
  },
  lake: {
    id: 'lake',
    label: 'Lago Profundo',
    subtitle: 'Margem do Lago da Floresta (Águas Profundas & Natação)',
    x: HYDRO_LANDMARKS.LAKE_CENTER_X + 122,
    z: HYDRO_LANDMARKS.LAKE_CENTER_Z + 68,
    camYaw: 0.85,
  },
  swamp: {
    id: 'swamp',
    label: 'Pântano de Lama',
    subtitle: 'Lamaçal Alagado (-15% MS & Pegadas Úmidas)',
    x: HYDRO_LANDMARKS.SWAMP_CENTER_X - 24,
    z: HYDRO_LANDMARKS.SWAMP_CENTER_Z + 18,
    camYaw: -0.35,
  },
  manor: {
    id: 'manor',
    label: 'Internato Rosewood',
    subtitle: 'Fachada Principal [E] Entrar • Corredor & 1º Subterrâneo',
    x: HYDRO_LANDMARKS.MANOR_X - 21.0,
    z: HYDRO_LANDMARKS.MANOR_Z - 17.5,
    camYaw: -2.4,
  },
  coast: {
    id: 'coast',
    label: 'Costa do Mar (Oeste/Sudoeste)',
    subtitle: 'Praia Sudoeste, Ruínas & O Aureole Imaturo',
    x: -1068,
    z: 960,
    camYaw: Math.PI * 0.5,
  },
  east_giants: {
    id: 'east_giants',
    label: 'Floresta dos Gigantes (Leste)',
    subtitle: 'Muralha de Árvores Colosais & Raízes Sapopemas',
    x: 955,
    z: -110,
    camYaw: -Math.PI * 0.5,
  },
  north_woods: {
    id: 'north_woods',
    label: 'Terras Altas do Norte',
    subtitle: 'Grama Alaranjada, Árvores Contrastantes & Montanhas Distantes',
    x: -130,
    z: -1080,
    camYaw: 0.0,
  },
  south_meadow: {
    id: 'south_meadow',
    label: 'Campo Florido (Sul/Sudeste)',
    subtitle: 'Prado Ensolarado com Flores & Grama até Meia-Canela',
    x: 460,
    z: 1020,
    camYaw: -2.42,
  },
};

export const WORLD_TELEPORT_LIST: readonly WorldRegionLandmark[] = [
  WORLD_TELEPORT_LANDMARKS.bridge,
  WORLD_TELEPORT_LANDMARKS.marx_cabin,
  WORLD_TELEPORT_LANDMARKS.manor,
  WORLD_TELEPORT_LANDMARKS.coast,
  WORLD_TELEPORT_LANDMARKS.lake,
  WORLD_TELEPORT_LANDMARKS.swamp,
  WORLD_TELEPORT_LANDMARKS.east_giants,
  WORLD_TELEPORT_LANDMARKS.north_woods,
  WORLD_TELEPORT_LANDMARKS.south_meadow,
];

/** Maps every lore node on the Aenara Cartographic Map to its exact 3D stage region */
export const MAP_NODE_TO_WORLD_REGION: Record<string, WorldRegionId> = {
  sol_poente: 'manor',
  imperio_norte: 'north_woods',
  nakrov: 'bridge',
  torres_sangrentas: 'north_woods',
  yavanna: 'bridge',
  campo_flores_mortas: 'south_meadow',
  ziragot: 'east_giants',
  kairo: 'swamp',
  mares_dluma: 'coast',
  drakoria: 'lake',
  garratlantis: 'coast',
  onibaba_lacamatrias: 'swamp',
};

/* ========================================================================= */
/* 5. FORGE MATERIALS & ACTIVE AMMO BALLISTICS STATS                         */
/* ========================================================================= */

export interface ForgeMaterials {
  lascaFerro: number;
  chumbo: number;
  polvora: number;
}

export const INITIAL_FORGE_MATERIALS: ForgeMaterials = {
  lascaFerro: 4,
  chumbo: 4,
  polvora: 3,
};

/** Exact material costs required per +2 batch of each ammo recipe */
export const FORGE_AMMO_COSTS: Record<AmmoKey, ForgeMaterials> = {
  azul: { lascaFerro: 1, chumbo: 1, polvora: 1 },
  branca: { lascaFerro: 2, chumbo: 1, polvora: 1 },
  carmesim: { lascaFerro: 1, chumbo: 2, polvora: 1 },
  purpura: { lascaFerro: 1, chumbo: 1, polvora: 2 },
  negra: { lascaFerro: 2, chumbo: 2, polvora: 2 },
  obsidiana: { lascaFerro: 1, chumbo: 2, polvora: 2 },
};

/** Repeatable Merchant supply packs that directly grant ForgeMaterials */
export const FORGE_SUPPLY_PACKS: Record<string, ForgeMaterials> = {
  'Caixa de Lascas de Ferro & Chumbo (Forja +3/+3)': {
    lascaFerro: 3,
    chumbo: 3,
    polvora: 0,
  },
  'Barril Selado de Pólvora Estígia (Forja +4 Pólvora)': {
    lascaFerro: 0,
    chumbo: 0,
    polvora: 4,
  },
  'Kit Completo do Armeiro (Forja +4 Ferro / +4 Chumbo / +4 Pólvora)': {
    lascaFerro: 4,
    chumbo: 4,
    polvora: 4,
  },
};

export interface ForgeCraftCheck {
  ok: boolean;
  cost: ForgeMaterials;
  missing: ForgeMaterials;
  missingSummary: string;
}

export function canCraftAmmoRecipe(key: AmmoKey, stock: ForgeMaterials): ForgeCraftCheck {
  const cost = FORGE_AMMO_COSTS[key];
  const missing: ForgeMaterials = {
    lascaFerro: Math.max(0, cost.lascaFerro - Math.max(0, stock.lascaFerro)),
    chumbo: Math.max(0, cost.chumbo - Math.max(0, stock.chumbo)),
    polvora: Math.max(0, cost.polvora - Math.max(0, stock.polvora)),
  };
  const parts: string[] = [];
  if (missing.lascaFerro > 0) parts.push(`${missing.lascaFerro} Ferro`);
  if (missing.chumbo > 0) parts.push(`${missing.chumbo} Chumbo`);
  if (missing.polvora > 0) parts.push(`${missing.polvora} Pólvora`);
  return {
    ok: parts.length === 0,
    cost,
    missing,
    missingSummary: parts.length > 0 ? `Falta: ${parts.join(' • ')}` : 'Materiais suficientes',
  };
}

export function consumeForgeMaterialsForRecipe(
  key: AmmoKey,
  stock: ForgeMaterials,
): ForgeMaterials | null {
  const check = canCraftAmmoRecipe(key, stock);
  if (!check.ok) return null;
  return {
    lascaFerro: stock.lascaFerro - check.cost.lascaFerro,
    chumbo: stock.chumbo - check.cost.chumbo,
    polvora: stock.polvora - check.cost.polvora,
  };
}

export function addForgeMaterials(
  stock: ForgeMaterials,
  delta: Partial<ForgeMaterials>,
): ForgeMaterials {
  return {
    lascaFerro: Math.max(0, stock.lascaFerro + (delta.lascaFerro ?? 0)),
    chumbo: Math.max(0, stock.chumbo + (delta.chumbo ?? 0)),
    polvora: Math.max(0, stock.polvora + (delta.polvora ?? 0)),
  };
}

export interface AmmoBallisticsSpec {
  key: AmmoKey;
  label: string;
  baseAd: number;
  baseAp: number;
  speed: number;
  colorHex: number;
  cssColor: string;
  effectNote: string;
  appliesBleed?: boolean;
  drainsEnemyAs?: boolean;
}

export const AMMO_BALLISTICS: Record<AmmoKey, AmmoBallisticsSpec> = {
  azul: {
    key: 'azul',
    label: 'Cápsula Azul',
    baseAd: 18,
    baseAp: 28,
    speed: 74,
    colorHex: 0x38bdf8,
    cssColor: 'text-sky-300',
    effectNote: 'Reduz AS/esquiva do alvo',
    drainsEnemyAs: true,
  },
  branca: {
    key: 'branca',
    label: 'Cápsula Branca',
    baseAd: 34,
    baseAp: 16,
    speed: 68,
    colorHex: 0xf8fafc,
    cssColor: 'text-slate-100',
    effectNote: 'Impacto de esmagamento Ganki',
  },
  carmesim: {
    key: 'carmesim',
    label: 'Cápsula Carmesim',
    baseAd: 28,
    baseAp: 22,
    speed: 78,
    colorHex: 0xf43f5e,
    cssColor: 'text-rose-300',
    effectNote: 'Aplica Sangramento (Rastro 3D)',
    appliesBleed: true,
  },
  purpura: {
    key: 'purpura',
    label: 'Cápsula Púrpura',
    baseAd: 14,
    baseAp: 44,
    speed: 76,
    colorHex: 0xc084fc,
    cssColor: 'text-purple-300',
    effectNote: 'Alto dano espiritual [AP]',
  },
  negra: {
    key: 'negra',
    label: 'Cápsula Negra',
    baseAd: 46,
    baseAp: 34,
    speed: 82,
    colorHex: 0xfbbf24,
    cssColor: 'text-amber-300',
    effectNote: 'Ruptura de armadura abissal',
  },
  obsidiana: {
    key: 'obsidiana',
    label: 'Cartucho Obsidiana Azul',
    baseAd: 22,
    baseAp: 52,
    speed: 112,
    colorHex: 0x22d3ee,
    cssColor: 'text-cyan-300',
    effectNote: 'Alta velocidade (Rifle Atchia)',
  },
};

/* ========================================================================= */
/* 6. PERMANENT SCENARIO & PROGRESS SAVE (localStorage + .JSON)              */
/* ========================================================================= */

export const AENARA_SAVE_STORAGE_KEY = 'aenara_wid_save_v52';

export interface SavedPlacedProp {
  id: string;
  fileName: string;
  format: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotationDeg: number;
}

export interface AenaraSavePayload {
  version: 52;
  savedAtIso: string;
  gold: number;
  weaponId: string;
  ownedShopItems: string[];
  equippedShopItems: string[];
  activeAmmo: AmmoKey;
  ammoStock: Record<AmmoKey, number>;
  forgeMaterials: ForgeMaterials;
  classXp: ClassXpState;
  atmosphere: AtmosphereId;
  playerPos: { x: number; z: number };
  sandbox: SandboxConfig;
  placedProps: SavedPlacedProp[];
  collectedExplorationItems?: string[];
  currentExplorationRoomId?: string;
  activeCharId?: string;
  playableHero?: PlayableHeroId;
  spiralQuality?: SpiralQuality;
  eneZone?: EneZoneId;
  enePhysiology?: EnePhysiologyState;
}

const VALID_SPIRAL_QUALITIES = new Set<SpiralQuality>(['original', 'replica_1', 'replica_2']);
const VALID_ENE_ZONES = new Set<EneZoneId>(['OLHOS', 'PERNAS', 'MAOS', 'MARCA']);
const VALID_ENE_MODES = new Set<EnePhysiologyState['mode']>([
  'musculos',
  'pele',
  'pelos_cabelos',
  'cerebro',
]);
const VALID_HAND_SIGNS = new Set<EnePhysiologyState['handSign']>([
  'livre',
  'palmas_juntas',
  'punhos_fechados',
  'sinais_cruzados',
]);
const VALID_CONDUCTORS = new Set<EnePhysiologyState['conductor']>([
  'nenhum',
  'anel_prata',
  'pulseira_cobre',
  'luvas_couro_fino',
  'conjunto_condutor',
  'manopla_grossa',
]);
const VALID_FINGERS = new Set<FingerNerveId>([
  'polegar',
  'indicador',
  'medio',
  'anelar',
  'minimo',
]);

function sanitizeEnePhysiology(raw: Partial<EnePhysiologyState> | undefined): EnePhysiologyState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ENE_PHYSIOLOGY_STATE, activeFingers: [...DEFAULT_ENE_PHYSIOLOGY_STATE.activeFingers] };
  }
  const mode = raw.mode && VALID_ENE_MODES.has(raw.mode) ? raw.mode : DEFAULT_ENE_PHYSIOLOGY_STATE.mode;
  const handSign =
    raw.handSign && VALID_HAND_SIGNS.has(raw.handSign)
      ? raw.handSign
      : DEFAULT_ENE_PHYSIOLOGY_STATE.handSign;
  const conductor =
    raw.conductor && VALID_CONDUCTORS.has(raw.conductor)
      ? raw.conductor
      : DEFAULT_ENE_PHYSIOLOGY_STATE.conductor;
  const relaxationPct =
    typeof raw.relaxationPct === 'number' && Number.isFinite(raw.relaxationPct)
      ? Math.max(0, Math.min(100, Math.round(raw.relaxationPct)))
      : DEFAULT_ENE_PHYSIOLOGY_STATE.relaxationPct;
  const activeFingers = Array.isArray(raw.activeFingers)
    ? raw.activeFingers.filter((f): f is FingerNerveId => typeof f === 'string' && VALID_FINGERS.has(f as FingerNerveId))
    : [...DEFAULT_ENE_PHYSIOLOGY_STATE.activeFingers];
  return {
    mode,
    relaxationPct,
    handSign,
    activeFingers,
    conductor,
    denseHairOrFurBonus: Boolean(raw.denseHairOrFurBonus),
  };
}

export function serializeSavePayload(payload: AenaraSavePayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseSavePayload(rawJson: string): AenaraSavePayload | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<AenaraSavePayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.gold !== 'number' || !Number.isFinite(parsed.gold)) return null;
    if (!parsed.ammoStock || typeof parsed.ammoStock !== 'object') return null;

    const safeClassXp: ClassXpState = {
      shooterXp: Number(parsed.classXp?.shooterXp) || 0,
      meleeXp: Number(parsed.classXp?.meleeXp) || 0,
      tankXp: Number(parsed.classXp?.tankXp) || 0,
      anatomyXp: Number(parsed.classXp?.anatomyXp) || 0,
      stonesHit: Number(parsed.classXp?.stonesHit) || 0,
      projectilesHit: Number(parsed.classXp?.projectilesHit) || 0,
      destructiblesBroken: Number(parsed.classXp?.destructiblesBroken) || 0,
    };

    const safeMaterials: ForgeMaterials = {
      lascaFerro: Math.max(0, Number(parsed.forgeMaterials?.lascaFerro) || 0),
      chumbo: Math.max(0, Number(parsed.forgeMaterials?.chumbo) || 0),
      polvora: Math.max(0, Number(parsed.forgeMaterials?.polvora) || 0),
    };

    const safeProps: SavedPlacedProp[] = Array.isArray(parsed.placedProps)
      ? parsed.placedProps
          .filter(
            (p): p is SavedPlacedProp =>
              !!p &&
              typeof p.fileName === 'string' &&
              typeof p.x === 'number' &&
              typeof p.z === 'number',
          )
          .map((p, idx) => ({
            id: typeof p.id === 'string' ? p.id : `saved_prop_${idx}`,
            fileName: p.fileName,
            format: typeof p.format === 'string' ? p.format : 'glb',
            x: Number(p.x) || 0,
            y: Number(p.y) || 0,
            z: Number(p.z) || 0,
            scale: Math.max(0.2, Math.min(4.0, Number(p.scale) || 1)),
            rotationDeg: Number(p.rotationDeg) || 0,
          }))
      : [];

    const safeCollected = Array.isArray(parsed.collectedExplorationItems)
      ? parsed.collectedExplorationItems.filter((x): x is string => typeof x === 'string')
      : [];

    const safeActiveCharId =
      typeof parsed.activeCharId === 'string' && ROSTER_DB[parsed.activeCharId]
        ? parsed.activeCharId
        : 'samira';
    const safePlayableHero: PlayableHeroId =
      parsed.playableHero === 'alcyone' || safeActiveCharId === 'alcyone' ? 'alcyone' : 'samira';
    const safeSpiralQuality: SpiralQuality =
      parsed.spiralQuality && VALID_SPIRAL_QUALITIES.has(parsed.spiralQuality)
        ? parsed.spiralQuality
        : 'original';
    const safeEneZone: EneZoneId =
      parsed.eneZone && VALID_ENE_ZONES.has(parsed.eneZone) ? parsed.eneZone : 'OLHOS';
    const safeEnePhysiology = sanitizeEnePhysiology(parsed.enePhysiology);

    return {
      version: 52,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
      gold: Math.max(0, Math.round(parsed.gold)),
      weaponId: typeof parsed.weaponId === 'string' ? parsed.weaponId : 'adagas_perola',
      ownedShopItems: Array.isArray(parsed.ownedShopItems)
        ? parsed.ownedShopItems.filter((x): x is string => typeof x === 'string')
        : [],
      equippedShopItems: Array.isArray(parsed.equippedShopItems)
        ? parsed.equippedShopItems.filter((x): x is string => typeof x === 'string')
        : [],
      activeAmmo: (parsed.activeAmmo as AmmoKey) || 'obsidiana',
      ammoStock: {
        azul: Math.max(0, Number(parsed.ammoStock.azul) || 0),
        branca: Math.max(0, Number(parsed.ammoStock.branca) || 0),
        carmesim: Math.max(0, Number(parsed.ammoStock.carmesim) || 0),
        purpura: Math.max(0, Number(parsed.ammoStock.purpura) || 0),
        negra: Math.max(0, Number(parsed.ammoStock.negra) || 0),
        obsidiana: Math.max(0, Number(parsed.ammoStock.obsidiana) || 0),
      },
      forgeMaterials: safeMaterials,
      classXp: safeClassXp,
      atmosphere: (parsed.atmosphere as AtmosphereId) || 'day',
      playerPos: {
        x: Number(parsed.playerPos?.x) || 0,
        z: Number(parsed.playerPos?.z) || 72,
      },
      sandbox: parsed.sandbox as SandboxConfig,
      placedProps: safeProps,
      collectedExplorationItems: safeCollected,
      currentExplorationRoomId:
        typeof parsed.currentExplorationRoomId === 'string'
          ? parsed.currentExplorationRoomId
          : 'rw_bedroom',
      activeCharId: safeActiveCharId,
      playableHero: safePlayableHero,
      spiralQuality: safeSpiralQuality,
      eneZone: safeEneZone,
      enePhysiology: safeEnePhysiology,
    };
  } catch {
    return null;
  }
}

export function loadSaveFromLocalStorage(): AenaraSavePayload | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AENARA_SAVE_STORAGE_KEY);
    if (!raw) return null;
    return parseSavePayload(raw);
  } catch {
    return null;
  }
}

export function saveToLocalStorage(payload: AenaraSavePayload): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(AENARA_SAVE_STORAGE_KEY, serializeSavePayload(payload));
    return true;
  } catch {
    return false;
  }
}
