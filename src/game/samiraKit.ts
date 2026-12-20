/**
 * Pure Samira Authorial 3D Combat Kit & Directional Frontal Cone Hitbox Math for "Aenara (Wid)" v5.4.
 *
 * Zero Three.js / DOM dependencies so every mathematical invariant is unit-testable via `node:test`.
 *
 * Samira Kit:
 *  - Passive (Rãs Negras & Fricção):
 *      * 3x HP+ regeneration while in darkness/shadows.
 *      * Each parried or received hit builds Fricção stacks (+4% Força/AD & Vigor per stack, max 10).
 *  - [Q / 1] Deslocar ENE & Tatuagens Dinâmicas:
 *      * Cycles active ENE focus: 'legs' -> 'arms' -> 'eyes'
 *        • Pernas: +25% MS + enhanced jump/roll [C] impulse
 *        • Braços: +30% physical AD impact + guard break
 *        • Olhos: Crystal-Blue glowing pupils in darkness + reveals enemy next-attack intent
 *  - [E / 2] Passos da Dança (Polvo do Pacífico vs. Atlântico):
 *      * Pacífico (when moving / agile rhythm): sliding-foot circular evade + quick slash
 *      * Atlântico (when grounded firm / second rhythm): heavy double-foot stomp unleashing 9-Block (18.9u) shockwave
 *  - [R / 3] Ponto Final: Disparo Arcano por Impulso Vetorial:
 *      * Open-palm finisher drawing Arcane Dimension energy ("vento") into a dense ENE capsule ("bexiga")
 *        and launching a high-pressure arcane projectile up to 14 Blocks (29.4u) that detonates on impact!
 */

import type { SamiraDanceModeId, SamiraEneFocusId } from './types';

export const BLOCK_TO_WORLD_UNITS = 2.1;
export const SAMIRA_ATLANTIC_RANGE_BLOCKS = 9.0;
export const SAMIRA_ATLANTIC_RANGE_UNITS = SAMIRA_ATLANTIC_RANGE_BLOCKS * BLOCK_TO_WORLD_UNITS; // 18.9u
export const SAMIRA_PONTO_FINAL_RANGE_BLOCKS = 14.0;
export const SAMIRA_PONTO_FINAL_RANGE_UNITS = SAMIRA_PONTO_FINAL_RANGE_BLOCKS * BLOCK_TO_WORLD_UNITS; // 29.4u
export const SAMIRA_MAX_FRICCAO_STACKS = 10;

export interface SamiraEneFocusSpec {
  id: SamiraEneFocusId;
  label: string;
  shortLabel: string;
  msMultiplier: number;
  jumpRollMultiplier: number;
  adMultiplier: number;
  guardBreakBonus: number;
  revealsEnemyIntent: boolean;
  tattooHex: number;
  summary: string;
}

export const SAMIRA_ENE_FOCUS_SPECS: Record<SamiraEneFocusId, SamiraEneFocusSpec> = {
  legs: {
    id: 'legs',
    label: 'ENE nas Pernas',
    shortLabel: 'Pernas (+25% MS)',
    msMultiplier: 1.25,
    jumpRollMultiplier: 1.24,
    adMultiplier: 1.0,
    guardBreakBonus: 0,
    revealsEnemyIntent: false,
    tattooHex: 0x38d9ff,
    summary: 'Tatuagens acendem nas coxas/canelas: +25% MS e impulso de salto/rolamento [C].',
  },
  arms: {
    id: 'arms',
    label: 'ENE nos Braços',
    shortLabel: 'Braços (+30% AD)',
    msMultiplier: 1.0,
    jumpRollMultiplier: 1.0,
    adMultiplier: 1.3,
    guardBreakBonus: 0.35,
    revealsEnemyIntent: false,
    tattooHex: 0xff9b38,
    summary: 'Tatuagens acendem nos ombros/antebraços: +30% impacto físico AD e quebra de guarda.',
  },
  eyes: {
    id: 'eyes',
    label: 'ENE nos Olhos',
    shortLabel: 'Olhos (Leitura)',
    msMultiplier: 1.05,
    jumpRollMultiplier: 1.0,
    adMultiplier: 1.08,
    guardBreakBonus: 0.15,
    revealsEnemyIntent: true,
    tattooHex: 0x52ecff,
    summary: 'Pupilas brilham em Azul-Cristal no escuro e revelam a intenção do próximo golpe inimigo.',
  },
};

export function cycleSamiraEneFocus(current: SamiraEneFocusId): SamiraEneFocusId {
  if (current === 'legs') return 'arms';
  if (current === 'arms') return 'eyes';
  return 'legs';
}

/**
 * Passive: Rãs Negras & Fricção
 * - 3x HP+ regeneration in darkness / shadows
 * - +4% Strength (AD) & Vigor (Stamina regen) per Fricção stack (max 10 -> +40%)
 */
export function computeSamiraPassiveBonuses(
  isInDarkness: boolean,
  friccaoStacks: number,
): {
  hpRegenMultiplier: number;
  friccaoAdMultiplier: number;
  friccaoVigorMultiplier: number;
  clampedStacks: number;
} {
  const clampedStacks = Math.max(0, Math.min(SAMIRA_MAX_FRICCAO_STACKS, Math.floor(friccaoStacks)));
  return {
    hpRegenMultiplier: isInDarkness ? 3.0 : 1.0,
    friccaoAdMultiplier: 1 + clampedStacks * 0.04,
    friccaoVigorMultiplier: 1 + clampedStacks * 0.04,
    clampedStacks,
  };
}

/**
 * Resolves which Dance Step Samira executes on [E / 2]:
 * - Moving laterally/forward -> alternates cleanly or prefers Polvo do Pacífico (fluid circular evade + slash)
 * - Grounded/firm stance -> Polvo do Atlântico (heavy double-foot stomp unleashing 9-Block shockwave)
 */
export function chooseSamiraDanceStep(
  isMoving: boolean,
  lastMode: SamiraDanceModeId,
): SamiraDanceModeId {
  if (!isMoving) return 'atlantic';
  return lastMode === 'pacific' ? 'atlantic' : 'pacific';
}

export interface FrontalConeCheckResult {
  inCone: boolean;
  dot: number;
  distanceUnits: number;
  distanceBlocks: number;
}

/**
 * STRICT DIRECTIONAL FRONTAL CONE HITBOX (v5.4 Law of Physical Truth):
 * No melee punch [J], kick [K], or close-range strike can ever land if the attacker
 * is facing away or sideways from the target!
 *
 * Computes the dot product between the attacker's forward facing vector (sin(yaw), cos(yaw))
 * and the normalized horizontal vector from attacker to target.
 * Default `minDot = 0.25` (~75° half-angle frontal arc; < 0.25 = side/behind miss!).
 * Point-blank overlap (< 0.65u) is treated as direct body contact.
 */
export function checkFrontalAttackCone(
  attackerX: number,
  attackerZ: number,
  attackerFacingYaw: number,
  targetX: number,
  targetZ: number,
  maxRangeUnits: number,
  minDot = 0.25,
): FrontalConeCheckResult {
  const dx = targetX - attackerX;
  const dz = targetZ - attackerZ;
  const distanceUnits = Math.hypot(dx, dz);
  const distanceBlocks = distanceUnits / BLOCK_TO_WORLD_UNITS;

  if (distanceUnits > maxRangeUnits) {
    const nx = distanceUnits > 0.0001 ? dx / distanceUnits : 0;
    const nz = distanceUnits > 0.0001 ? dz / distanceUnits : 1;
    const dot = Math.sin(attackerFacingYaw) * nx + Math.cos(attackerFacingYaw) * nz;
    return { inCone: false, dot, distanceUnits, distanceBlocks };
  }

  if (distanceUnits < 0.65) {
    return { inCone: true, dot: 1.0, distanceUnits, distanceBlocks };
  }

  const nx = dx / distanceUnits;
  const nz = dz / distanceUnits;
  const fwdX = Math.sin(attackerFacingYaw);
  const fwdZ = Math.cos(attackerFacingYaw);
  const dot = fwdX * nx + fwdZ * nz;

  return {
    inCone: dot >= minDot,
    dot,
    distanceUnits,
    distanceBlocks,
  };
}
