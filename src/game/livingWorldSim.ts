/**
 * AENARA (WID) v5.4 — Living World Pure Simulation (Zero Three.js / DOM dependency)
 *
 * Implements:
 * - Tier 1: 6 Wandering Gankis (patrolling, chasing, flanking, melee swings, Blade-Slide Parry)
 * - Moral Encounter: O Aureole Imaturo (West/SW Beach Ruins — Mercy 5s crouch -> Blessed -20% ENE + Mental Immunity vs. Slay -> Peso da Culpa)
 * - Tier 2: 5 Nocturnal Predators with 3D HRTF Spatial Audio Events:
 *     1. Ouvinte Cego (blind, clicks jaw, lethal execute on loud noise, distracted by Stone Throw [G])
 *     2. Tec-Tec ("tec-tec" double click, hunts whenever Flashlight [F] is ON)
 *     3. Meathead (colossal skull/torso emerging if player walks in pitch dark > 7s with Flashlight OFF)
 *     4. O Brincalhão (pauses & covers eyes 3.5s; rushes open-armed if player isn't behind tree/wall/pillar cover)
 *     5. Hunger (peeks behind tree trunks; ONLY ambushes if camera stares directly at it > 1.5s)
 * - Cabana do Marx (drunk cynical hunting contracts paying real Gold)
 * - Internato Rosewood Interior + 1º Andar Subterrâneo floor/wall physics & [E] transitions
 */

import type { AtmosphereId, ContextPromptInfo, MarxContractInfo } from './types';
import { WORLD_LAYOUT_CONSTANTS } from './worldLayout';

export const LIVING_WORLD_CONSTANTS = {
  // Cabana do Marx dry forest clearing along East forest trail
  MARX_CABIN_X: 64.0,
  MARX_CABIN_Z: 56.0,
  MARX_NPC_X: 59.0,
  MARX_NPC_Z: 51.5,
  MARX_INTERACT_RADIUS: 11.0,

  // Internato Rosewood Exterior Front Door (facing NW trail)
  ROSEWOOD_DOOR_X: WORLD_LAYOUT_CONSTANTS.MANOR_X - 18.0,
  ROSEWOOD_DOOR_Z: WORLD_LAYOUT_CONSTANTS.MANOR_Z - 14.5,
  ROSEWOOD_DOOR_RADIUS: 11.5,

  // Internato Rosewood Interior Coordinate Domain (enclosed Gothic hall + descending basement, cleanly outside 7200x7200 terrain)
  INTERIOR_ORIGIN_X: 0.0,
  INTERIOR_ORIGIN_Z: -4780.0,
  INTERIOR_EXIT_X: 0.0,
  INTERIOR_EXIT_Z: -4764.5,
  INTERIOR_STAIR_START_Z: -4830.0,
  INTERIOR_STAIR_END_Z: -4860.0,
  INTERIOR_BASEMENT_Y: -14.0,
  INTERIOR_BASEMENT_MIN_Z: -4932.0,

  // Aureole Imaturo near West/SW Coastal Beach Ruins
  AUREOLE_X: WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_X + 38.0,
  AUREOLE_Z: WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_Z - 22.0,
  AUREOLE_CALM_DURATION: 5.0,
} as const;

export type GankiAiState = 'patrol' | 'chase' | 'flank' | 'windup' | 'attack' | 'parry' | 'stagger' | 'dead';

export interface WanderingGanki {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  patrolRadius: number;
  hp: number;
  maxHp: number;
  armor: number;
  mr: number;
  state: GankiAiState;
  stateTimer: number;
  attackCooldown: number;
  parryWindow: number;
  flankSign: -1 | 1;
  hitFlash: number;
  respawnTimer: number;
  nextIntentLabel: string;
  /** Asymmetric crooked limb traits for distinct silhouettes */
  hunchFactor: number;
  armAsymmetry: number;
  scale: number;
}

export type AureoleStatus = 'wild' | 'calming' | 'blessed' | 'hostile' | 'slain';

export interface AureoleEntity {
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  status: AureoleStatus;
  calmProgress: number; // 0..5.0s
  cowerAmount: number; // 0..1 trembling/covering face
  attackCooldown: number;
  hitFlash: number;
}

export type PredatorKind = 'ouvinte_cego' | 'tec_tec' | 'meathead' | 'brincalhao' | 'hunger';

export interface NocturnalPredator {
  id: string;
  kind: PredatorKind;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  active: boolean;
  alertLevel: number; // 0..1
  state: 'dormant' | 'prowl' | 'investigate' | 'countdown' | 'hunt' | 'attack_cooldown';
  stateTimer: number;
  audioTimer: number;
  targetX: number;
  targetZ: number;
  /** Brincalhão 3.5s hide-and-seek countdown; Hunger 1.5s direct stare accumulator */
  specialTimer: number;
  bloodTrailTick: number;
}

export interface StoneDistraction {
  x: number;
  z: number;
  timer: number;
}

export interface LivingWorldEvent {
  type:
    | 'spatial_audio'
    | 'player_damaged'
    | 'ganki_parry'
    | 'ganki_killed'
    | 'aureole_blessed'
    | 'aureole_slain'
    | 'predator_alert'
    | 'contract_progress'
    | 'log';
  audioKind?: 'ouvinte_click' | 'tec_tec' | 'meathead_rumble' | 'brincalhao_giggle' | 'hunger_whisper' | 'stone_clack';
  x?: number;
  y?: number;
  z?: number;
  damage?: number;
  sourceName?: string;
  tag?: string;
  message?: string;
  isParryable?: boolean;
}

export interface LivingWorldState {
  gankis: WanderingGanki[];
  aureole: AureoleEntity;
  predators: NocturnalPredator[];
  stoneDistraction: StoneDistraction | null;
  darkNoLightTimer: number; // Seconds walked in pitch dark without Flashlight [F]
  inRosewoodInterior: boolean;
  inRosewoodBasement: boolean;
  marxContracts: MarxContractInfo[];
  aureoleGuilt: boolean;
  aureoleBlessed: boolean;
  activeAlertText: string | null;
  brincalhaoCountdown: number;
  /** Closest actively engaged living enemy for HUD target bar */
  engagedTargetId: string | null;
  engagedTargetName: string | null;
  engagedTargetHp: number;
  engagedTargetMaxHp: number;
  engagedTargetIntent: string | null;
}

export interface LivingStepInput {
  dt: number;
  time: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  camFwdX: number;
  camFwdZ: number;
  playerNoiseLevel: number; // 0..100
  playerIsCrouching: boolean;
  playerIsBlocking: boolean;
  playerIsRolling: boolean;
  flashlightOn: boolean;
  atmosphere: AtmosphereId;
  samiraEyesActive: boolean;
  getGroundHeight: (x: number, z: number) => number;
  /** Optional cover check (returns true if a tree trunk, pillar or wall stands between two points) */
  hasLineOfSightCover?: (ax: number, az: number, bx: number, bz: number) => boolean;
}

const DEFAULT_MARX_CONTRACTS: MarxContractInfo[] = [
  {
    id: 'contract_ganki_roads',
    title: 'Limpeza das Estradas de Sunavesta',
    description: 'Abata 2 Gankis Errantes que rondam a estrada da ponte até o Internato Rosewood.',
    targetKind: 'ganki',
    requiredCount: 2,
    progress: 0,
    rewardGold: 140,
    accepted: false,
    completed: false,
    claimed: false,
  },
  {
    id: 'contract_predator_night',
    title: 'Sobreviver aos Olhos da Noite',
    description: 'Despiste o Ouvinte Cego com uma Pedra [G] ou sobreviva a um encontro noturno em Sunavesta.',
    targetKind: 'predator_evade',
    requiredCount: 1,
    progress: 0,
    rewardGold: 220,
    accepted: false,
    completed: false,
    claimed: false,
  },
  {
    id: 'contract_aureole_coast',
    title: 'Sussurros nas Ruínas da Praia Oeste',
    description: 'Investigue o Aureole Imaturo nas Ruínas Costeiras Sudoeste — acalme-o agachado ou dê fim ao seu tormento.',
    targetKind: 'aureole',
    requiredCount: 1,
    progress: 0,
    rewardGold: 260,
    accepted: false,
    completed: false,
    claimed: false,
  },
];

export function createLivingWorldState(): LivingWorldState {
  const gankiSpawns: Array<{
    id: string;
    name: string;
    x: number;
    z: number;
    radius: number;
    hunch: number;
    asym: number;
    scale: number;
  }> = [
    { id: 'ganki_1', name: 'Ganki Errante da Ponte', x: 18, z: 118, radius: 14, hunch: 0.28, asym: 1.24, scale: 1.02 },
    { id: 'ganki_2', name: 'Ganki Esquálido da Trilha', x: 56, z: 158, radius: 16, hunch: 0.36, asym: 0.78, scale: 0.96 },
    { id: 'ganki_3', name: 'Ganki de Rosewood', x: 102, z: 198, radius: 15, hunch: 0.24, asym: 1.32, scale: 1.08 },
    { id: 'ganki_4', name: 'Ganki do Bosque Oeste', x: -58, z: 112, radius: 18, hunch: 0.42, asym: 0.72, scale: 1.0 },
    { id: 'ganki_5', name: 'Ganki das Ruínas Sul', x: -168, z: 268, radius: 20, hunch: 0.32, asym: 1.28, scale: 1.05 },
    { id: 'ganki_6', name: 'Ganki da Fronteira Norte', x: 118, z: -26, radius: 18, hunch: 0.38, asym: 0.82, scale: 1.1 },
  ];

  const gankis: WanderingGanki[] = gankiSpawns.map((sp, i) => ({
    id: sp.id,
    name: sp.name,
    x: sp.x,
    y: 0,
    z: sp.z,
    yaw: i * 1.1,
    homeX: sp.x,
    homeZ: sp.z,
    patrolAngle: i * 1.05,
    patrolRadius: sp.radius,
    hp: 420,
    maxHp: 420,
    armor: 14,
    mr: 10,
    state: 'patrol',
    stateTimer: 0,
    attackCooldown: 1.2,
    parryWindow: 0,
    flankSign: i % 2 === 0 ? 1 : -1,
    hitFlash: 0,
    respawnTimer: 0,
    nextIntentLabel: 'Patrulha Errante',
    hunchFactor: sp.hunch,
    armAsymmetry: sp.asym,
    scale: sp.scale,
  }));

  const aureole: AureoleEntity = {
    x: LIVING_WORLD_CONSTANTS.AUREOLE_X,
    y: 0,
    z: LIVING_WORLD_CONSTANTS.AUREOLE_Z,
    yaw: 0.6,
    homeX: LIVING_WORLD_CONSTANTS.AUREOLE_X,
    homeZ: LIVING_WORLD_CONSTANTS.AUREOLE_Z,
    hp: 360,
    maxHp: 360,
    status: 'wild',
    calmProgress: 0,
    cowerAmount: 0.4,
    attackCooldown: 0,
    hitFlash: 0,
  };

  const predators: NocturnalPredator[] = [
    {
      id: 'pred_ouvinte',
      kind: 'ouvinte_cego',
      name: 'Ouvinte Cego',
      x: 42,
      y: 0,
      z: 146,
      yaw: 0,
      active: false,
      alertLevel: 0,
      state: 'dormant',
      stateTimer: 0,
      audioTimer: 2.2,
      targetX: 42,
      targetZ: 146,
      specialTimer: 0,
      bloodTrailTick: 0,
    },
    {
      id: 'pred_tectec',
      kind: 'tec_tec',
      name: 'Tec-Tec',
      x: -44,
      y: 0,
      z: 86,
      yaw: 0,
      active: false,
      alertLevel: 0,
      state: 'dormant',
      stateTimer: 0,
      audioTimer: 1.8,
      targetX: -44,
      targetZ: 86,
      specialTimer: 0,
      bloodTrailTick: 0,
    },
    {
      id: 'pred_meathead',
      kind: 'meathead',
      name: 'Meathead',
      x: 0,
      y: 0,
      z: 210,
      yaw: 0,
      active: false,
      alertLevel: 0,
      state: 'dormant',
      stateTimer: 0,
      audioTimer: 3.0,
      targetX: 0,
      targetZ: 210,
      specialTimer: 0,
      bloodTrailTick: 0,
    },
    {
      id: 'pred_brincalhao',
      kind: 'brincalhao',
      name: 'O Brincalhão',
      x: 84,
      y: 0,
      z: 184,
      yaw: 0,
      active: false,
      alertLevel: 0,
      state: 'dormant',
      stateTimer: 0,
      audioTimer: 2.8,
      targetX: 84,
      targetZ: 184,
      specialTimer: 0,
      bloodTrailTick: 0,
    },
    {
      id: 'pred_hunger',
      kind: 'hunger',
      name: 'Hunger',
      x: -66,
      y: 0,
      z: 144,
      yaw: 0,
      active: false,
      alertLevel: 0,
      state: 'dormant',
      stateTimer: 0,
      audioTimer: 3.4,
      targetX: -66,
      targetZ: 144,
      specialTimer: 0,
      bloodTrailTick: 0,
    },
  ];

  return {
    gankis,
    aureole,
    predators,
    stoneDistraction: null,
    darkNoLightTimer: 0,
    inRosewoodInterior: false,
    inRosewoodBasement: false,
    marxContracts: DEFAULT_MARX_CONTRACTS.map((c) => ({ ...c })),
    aureoleGuilt: false,
    aureoleBlessed: false,
    activeAlertText: null,
    brincalhaoCountdown: 0,
    engagedTargetId: null,
    engagedTargetName: null,
    engagedTargetHp: 0,
    engagedTargetMaxHp: 0,
    engagedTargetIntent: null,
  };
}

/** Exact navigable floor height inside Internato Rosewood Interior + descending stairs to 1º Subterrâneo */
export function getRosewoodInteriorHeight(x: number, z: number): number {
  const { INTERIOR_STAIR_START_Z, INTERIOR_STAIR_END_Z, INTERIOR_BASEMENT_Y } = LIVING_WORLD_CONSTANTS;
  if (z >= INTERIOR_STAIR_START_Z) return 0;
  if (z <= INTERIOR_STAIR_END_Z) return INTERIOR_BASEMENT_Y;
  // Smooth staircase ramp between z=-3330 and z=-3360
  const t = (INTERIOR_STAIR_START_Z - z) / (INTERIOR_STAIR_START_Z - INTERIOR_STAIR_END_Z);
  return t * INTERIOR_BASEMENT_Y;
}

/** Clamps player cleanly within Rosewood Interior corridor, staircase & basement stone walls */
export function resolveRosewoodInteriorBounds(x: number, z: number): { x: number; z: number } {
  const minZ = LIVING_WORLD_CONSTANTS.INTERIOR_BASEMENT_MIN_Z + 1.4;
  const maxZ = LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_Z + 1.2;
  const cz = Math.max(minZ, Math.min(maxZ, z));

  let halfW = 10.6; // Upper Gothic checkerboard corridor
  if (cz <= LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_END_Z) {
    halfW = 20.4; // Wide pitch-dark 1º Andar Subterrâneo
  } else if (cz < LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_START_Z) {
    halfW = 5.4; // Descending stone staircase tunnel
  }
  const cx = Math.max(-halfW, Math.min(halfW, x));
  return { x: cx, z: cz };
}

/** Returns contextual [E] prompt when player is near Marx or Rosewood doors */
export function getContextInteractionPrompt(
  state: LivingWorldState,
  playerX: number,
  playerZ: number,
): ContextPromptInfo | null {
  if (state.inRosewoodInterior) {
    const distExit = Math.hypot(
      playerX - LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_X,
      playerZ - LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_Z,
    );
    if (distExit <= 8.5) {
      return {
        kind: 'rosewood_exit',
        keyLabel: 'E',
        title: 'Sair para Sunavesta',
        subtitle: 'Deixar o Corredor do Internato Rosewood',
      };
    }
    return null;
  }

  const distMarx = Math.hypot(
    playerX - LIVING_WORLD_CONSTANTS.MARX_NPC_X,
    playerZ - LIVING_WORLD_CONSTANTS.MARX_NPC_Z,
  );
  if (distMarx <= LIVING_WORLD_CONSTANTS.MARX_INTERACT_RADIUS) {
    return {
      kind: 'marx_talk',
      keyLabel: 'E',
      title: 'Falar com Marx',
      subtitle: 'Cabana do Caçador • Contratos e Ouro',
    };
  }

  const distRosewood = Math.hypot(
    playerX - LIVING_WORLD_CONSTANTS.ROSEWOOD_DOOR_X,
    playerZ - LIVING_WORLD_CONSTANTS.ROSEWOOD_DOOR_Z,
  );
  if (distRosewood <= LIVING_WORLD_CONSTANTS.ROSEWOOD_DOOR_RADIUS) {
    return {
      kind: 'rosewood_enter',
      keyLabel: 'E',
      title: 'Entrar em Rosewood',
      subtitle: 'Corredor Interno e 1º Andar Subterrâneo',
    };
  }

  return null;
}

export function incrementMarxContractProgress(
  state: LivingWorldState,
  kind: MarxContractInfo['targetKind'],
  amount = 1,
): MarxContractInfo | null {
  for (const c of state.marxContracts) {
    if (c.targetKind === kind && c.accepted && !c.completed) {
      c.progress = Math.min(c.requiredCount, c.progress + amount);
      if (c.progress >= c.requiredCount) {
        c.completed = true;
      }
      return c;
    }
  }
  return null;
}

export function acceptMarxContract(state: LivingWorldState, contractId: string): boolean {
  const c = state.marxContracts.find((item) => item.id === contractId);
  if (!c || c.accepted) return false;
  c.accepted = true;
  return true;
}

export function claimMarxContract(state: LivingWorldState, contractId: string): number {
  const c = state.marxContracts.find((item) => item.id === contractId);
  if (!c || !c.completed || c.claimed) return 0;
  c.claimed = true;
  return c.rewardGold;
}

/** Registers a Stone Throw [G] distraction point so Ouvinte Cego investigates it immediately */
export function registerStoneDistraction(
  state: LivingWorldState,
  x: number,
  z: number,
  events: LivingWorldEvent[],
): void {
  state.stoneDistraction = { x, z, timer: 6.5 };
  events.push({
    type: 'spatial_audio',
    audioKind: 'stone_clack',
    x,
    y: 0.6,
    z,
  });

  const ouvinte = state.predators.find((p) => p.kind === 'ouvinte_cego');
  if (ouvinte && ouvinte.active) {
    const dist = Math.hypot(ouvinte.x - x, ouvinte.z - z);
    if (dist <= 95) {
      ouvinte.state = 'investigate';
      ouvinte.targetX = x;
      ouvinte.targetZ = z;
      ouvinte.stateTimer = 5.5;
      const updated = incrementMarxContractProgress(state, 'predator_evade', 1);
      events.push({
        type: 'log',
        tag: '[OUVINTE CEGO]:',
        message: 'A pedra atraiu o Ouvinte Cego para longe da sua posição!',
      });
      if (updated?.completed) {
        events.push({
          type: 'contract_progress',
          tag: '[CONTRATO CONCLUÍDO]:',
          message: `"${updated.title}" pronto para resgate na Cabana do Marx!`,
        });
      }
    }
  }
}

export interface LivingHitResult {
  hit: boolean;
  parried: boolean;
  targetName: string;
  damageApplied: number;
  killed: boolean;
  targetX: number;
  targetY: number;
  targetZ: number;
}

/**
 * Applies a player directional melee or ranged hit against Wandering Gankis or the Aureole Imaturo.
 * Respects frontal cone (dot >= minDot) unless isRadialAoe is true (e.g. Polvo do Atlântico 9-Block stomp).
 */
export function applyPlayerHitToLivingWorld(
  state: LivingWorldState,
  params: {
    attackerX: number;
    attackerZ: number;
    attackerYaw: number;
    rangeUnits: number;
    rawPhysicalDamage: number;
    rawSpiritualDamage: number;
    rawTrueDamage: number;
    isRadialAoe?: boolean;
    minDot?: number;
  },
  events: LivingWorldEvent[],
): LivingHitResult {
  const fwdX = Math.sin(params.attackerYaw);
  const fwdZ = Math.cos(params.attackerYaw);
  const minDot = params.minDot ?? 0.35;

  const isInCone = (tx: number, tz: number, targetRadius: number): boolean => {
    const dx = tx - params.attackerX;
    const dz = tz - params.attackerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > params.rangeUnits + targetRadius) return false;
    if (params.isRadialAoe || dist < 0.85) return true;
    const dot = (dx * fwdX + dz * fwdZ) / dist;
    return dot >= minDot;
  };

  // 1. Check Wandering Gankis
  let bestGanki: WanderingGanki | null = null;
  let bestDist = Infinity;
  for (const g of state.gankis) {
    if (g.state === 'dead') continue;
    if (!isInCone(g.x, g.z, 1.85)) continue;
    const d = Math.hypot(g.x - params.attackerX, g.z - params.attackerZ);
    if (d < bestDist) {
      bestDist = d;
      bestGanki = g;
    }
  }

  if (bestGanki) {
    // Check Blade-Slide Parry ("Deslize de Lâmina")!
    if (bestGanki.state === 'parry' && bestGanki.parryWindow > 0 && !params.isRadialAoe) {
      bestGanki.state = 'attack';
      bestGanki.stateTimer = 0.45;
      bestGanki.parryWindow = 0;
      events.push({
        type: 'ganki_parry',
        x: bestGanki.x,
        y: bestGanki.y + 2.5,
        z: bestGanki.z,
        sourceName: bestGanki.name,
        tag: '[DESLIZE DE LÂMINA]:',
        message: `${bestGanki.name} aparou seu golpe no eixo da lâmina e contra-atacou!`,
      });
      return {
        hit: true,
        parried: true,
        targetName: bestGanki.name,
        damageApplied: 0,
        killed: false,
        targetX: bestGanki.x,
        targetY: bestGanki.y + 2.4,
        targetZ: bestGanki.z,
      };
    }

    // Real Defense Mitigation (Law 1c)
    const adMit = params.rawPhysicalDamage * (100 / (100 + Math.max(0, bestGanki.armor)));
    const apMit = params.rawSpiritualDamage * (100 / (100 + Math.max(0, bestGanki.mr)));
    const totalDmg = Math.max(1, Math.round(adMit + apMit + params.rawTrueDamage));
    bestGanki.hp = Math.max(0, bestGanki.hp - totalDmg);
    bestGanki.hitFlash = 1.0;
    bestGanki.state = bestGanki.hp <= 0 ? 'dead' : 'stagger';
    bestGanki.stateTimer = bestGanki.hp <= 0 ? 0 : 0.34;
    bestGanki.respawnTimer = bestGanki.hp <= 0 ? 28.0 : 0;

    state.engagedTargetId = bestGanki.id;
    state.engagedTargetName = bestGanki.name;
    state.engagedTargetHp = bestGanki.hp;
    state.engagedTargetMaxHp = bestGanki.maxHp;

    const killed = bestGanki.hp <= 0;
    if (killed) {
      const updated = incrementMarxContractProgress(state, 'ganki', 1);
      events.push({
        type: 'ganki_killed',
        x: bestGanki.x,
        y: bestGanki.y + 2.2,
        z: bestGanki.z,
        sourceName: bestGanki.name,
        tag: '[GANKI ABATIDO]:',
        message: `${bestGanki.name} tombou (${totalDmg} dano).`,
      });
      if (updated?.completed) {
        events.push({
          type: 'contract_progress',
          tag: '[CONTRATO CONCLUÍDO]:',
          message: `"${updated.title}" pronto para resgate na Cabana do Marx (+${updated.rewardGold} Ouro)!`,
        });
      }
    }

    return {
      hit: true,
      parried: false,
      targetName: bestGanki.name,
      damageApplied: totalDmg,
      killed,
      targetX: bestGanki.x,
      targetY: bestGanki.y + 2.4,
      targetZ: bestGanki.z,
    };
  }

  // 2. Check Aureole Imaturo (Moral Encounter)
  const au = state.aureole;
  if (au.status !== 'slain' && au.status !== 'blessed' && isInCone(au.x, au.z, 2.0)) {
    const totalDmg = Math.max(
      1,
      Math.round(params.rawPhysicalDamage * 0.9 + params.rawSpiritualDamage * 0.9 + params.rawTrueDamage),
    );
    au.hp = Math.max(0, au.hp - totalDmg);
    au.hitFlash = 1.0;
    au.calmProgress = 0;
    au.status = au.hp <= 0 ? 'slain' : 'hostile';

    state.engagedTargetId = 'aureole_imaturo';
    state.engagedTargetName = 'O Aureole Imaturo';
    state.engagedTargetHp = au.hp;
    state.engagedTargetMaxHp = au.maxHp;

    if (au.hp <= 0) {
      state.aureoleGuilt = true;
      incrementMarxContractProgress(state, 'aureole', 1);
      events.push({
        type: 'aureole_slain',
        x: au.x,
        y: au.y + 2.0,
        z: au.z,
        tag: '[PESO DA CULPA]:',
        message:
          'A casca grotesca se estilhaça revelando um Aureole inocente e assustado. Um silêncio fúnebre recai sobre a praia.',
      });
    } else {
      events.push({
        type: 'log',
        tag: '[AUREOLE IMATURO]:',
        message: 'A criatura geme e ergue os braços em defesa desesperada ao ser atacada!',
      });
    }

    return {
      hit: true,
      parried: false,
      targetName: 'O Aureole Imaturo',
      damageApplied: totalDmg,
      killed: au.hp <= 0,
      targetX: au.x,
      targetY: au.y + 2.2,
      targetZ: au.z,
    };
  }

  return {
    hit: false,
    parried: false,
    targetName: '',
    damageApplied: 0,
    killed: false,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  };
}

/** Main per-frame Living World simulation step */
export function stepLivingWorld(
  state: LivingWorldState,
  input: LivingStepInput,
): LivingWorldEvent[] {
  const events: LivingWorldEvent[] = [];
  const dt = Math.min(0.05, Math.max(0.001, input.dt));

  state.inRosewoodBasement =
    state.inRosewoodInterior && input.playerZ <= LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_END_Z + 2.0;

  if (state.stoneDistraction) {
    state.stoneDistraction.timer -= dt;
    if (state.stoneDistraction.timer <= 0) {
      state.stoneDistraction = null;
    }
  }

  let closestEngaged: { id: string; name: string; hp: number; maxHp: number; intent: string; dist: number } | null =
    null;

  // --- 1. TIER 1: WANDERING GANKIS (Exterior Sunavesta) ---
  if (!state.inRosewoodInterior) {
    for (const g of state.gankis) {
      g.hitFlash = Math.max(0, g.hitFlash - dt * 3.8);
      g.attackCooldown = Math.max(0, g.attackCooldown - dt);
      g.parryWindow = Math.max(0, g.parryWindow - dt);

      if (g.state === 'dead') {
        g.respawnTimer -= dt;
        if (g.respawnTimer <= 0) {
          g.hp = g.maxHp;
          g.x = g.homeX;
          g.z = g.homeZ;
          g.state = 'patrol';
          g.nextIntentLabel = 'Patrulha Errante';
        }
        g.y = input.getGroundHeight(g.x, g.z);
        continue;
      }

      const dx = input.playerX - g.x;
      const dz = input.playerZ - g.z;
      const dist = Math.hypot(dx, dz);
      const detectRadius = input.playerIsCrouching ? 16.5 : 32.0;

      if (dist < 26 && (!closestEngaged || dist < closestEngaged.dist)) {
        closestEngaged = {
          id: g.id,
          name: g.name,
          hp: g.hp,
          maxHp: g.maxHp,
          intent: g.nextIntentLabel,
          dist,
        };
      }

      if (g.state === 'stagger') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) g.state = 'chase';
      } else if (g.state === 'parry') {
        g.yaw = Math.atan2(dx, dz);
        g.nextIntentLabel = 'Deslize de Lâmina (Parry!)';
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'chase';
        }
      } else if (g.state === 'windup') {
        g.yaw = Math.atan2(dx, dz);
        g.nextIntentLabel = 'Golpe Rasgado Iminente!';
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'attack';
          g.stateTimer = 0.28;
          g.attackCooldown = 1.95;
          if (dist <= 6.8 && !input.playerIsRolling) {
            events.push({
              type: 'player_damaged',
              damage: input.playerIsBlocking ? 6 : 24,
              sourceName: g.name,
              isParryable: true,
              x: g.x,
              y: g.y + 2.2,
              z: g.z,
              tag: input.playerIsBlocking ? '[APARADO]:' : '[GANKI]:',
              message: input.playerIsBlocking
                ? `Bloqueio firme contra ${g.name} (6 dano mitigado).`
                : `${g.name} rasgou seu flanco (-24 HP)!`,
            });
          }
        }
      } else if (g.state === 'attack') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'flank';
          g.stateTimer = 1.1;
          g.flankSign = g.flankSign === 1 ? -1 : 1;
        }
      } else if (dist <= detectRadius && Math.hypot(g.x - g.homeX, g.z - g.homeZ) < 62) {
        g.yaw = Math.atan2(dx, dz);
        if (dist <= 5.4 && g.attackCooldown <= 0) {
          // 28% tactical Blade-Slide Parry stance, 72% telegraphed windup strike
          const deterministicRoll = Math.abs(Math.sin(input.time * 3.7 + g.patrolAngle * 11));
          if (deterministicRoll > 0.72) {
            g.state = 'parry';
            g.stateTimer = 0.85;
            g.parryWindow = 0.85;
            g.attackCooldown = 1.4;
            g.nextIntentLabel = 'Postura Deslize de Lâmina';
          } else {
            g.state = 'windup';
            g.stateTimer = 0.58;
            g.nextIntentLabel = 'Preparando Golpe (Esquive [C]!)';
          }
        } else if (g.state === 'flank' && g.stateTimer > 0) {
          g.stateTimer -= dt;
          const perpX = (-dz / Math.max(0.01, dist)) * g.flankSign;
          const perpZ = (dx / Math.max(0.01, dist)) * g.flankSign;
          g.x += perpX * 6.4 * dt;
          g.z += perpZ * 6.4 * dt;
          g.nextIntentLabel = 'Flanqueando Lateralmente';
        } else {
          g.state = 'chase';
          const spd = 8.4;
          if (dist > 4.2) {
            g.x += (dx / dist) * spd * dt;
            g.z += (dz / dist) * spd * dt;
          }
          g.nextIntentLabel = 'Avanço Errante';
        }
      } else {
        // Patrol loop around home waypoint
        g.state = 'patrol';
        g.patrolAngle += dt * 0.34;
        const targetX = g.homeX + Math.cos(g.patrolAngle) * g.patrolRadius;
        const targetZ = g.homeZ + Math.sin(g.patrolAngle) * g.patrolRadius;
        const pdx = targetX - g.x;
        const pdz = targetZ - g.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist > 0.5) {
          g.x += (pdx / pDist) * 3.8 * dt;
          g.z += (pdz / pDist) * 3.8 * dt;
          g.yaw = Math.atan2(pdx, pdz);
        }
        g.nextIntentLabel = 'Patrulha Errante';
      }

      g.y = input.getGroundHeight(g.x, g.z);
    }

    // --- 2. MORAL ENCOUNTER: O AUREOLE IMATURO (West/SW Beach Ruins) ---
    const au = state.aureole;
    au.hitFlash = Math.max(0, au.hitFlash - dt * 3.5);
    au.attackCooldown = Math.max(0, au.attackCooldown - dt);
    const adx = input.playerX - au.x;
    const adz = input.playerZ - au.z;
    const aDist = Math.hypot(adx, adz);

    if (au.status === 'wild' || au.status === 'calming') {
      au.yaw = Math.atan2(adx, adz);
      if (aDist < 22) {
        if (input.playerIsCrouching && aDist < 15.5) {
          // Mercy Path: slow crouched approach without attacking calms the Aureole over 5.0s!
          au.status = 'calming';
          au.calmProgress = Math.min(LIVING_WORLD_CONSTANTS.AUREOLE_CALM_DURATION, au.calmProgress + dt);
          au.cowerAmount = Math.max(0.05, 1.0 - au.calmProgress / LIVING_WORLD_CONSTANTS.AUREOLE_CALM_DURATION);
          if (au.calmProgress >= LIVING_WORLD_CONSTANTS.AUREOLE_CALM_DURATION) {
            au.status = 'blessed';
            state.aureoleBlessed = true;
            incrementMarxContractProgress(state, 'aureole', 1);
            events.push({
              type: 'aureole_blessed',
              x: au.x,
              y: au.y + 2.6,
              z: au.z,
              tag: '[BÊNÇÃO DO AUREOLE]:',
              message:
                'O Aureole Imaturo acalmou-se e evoluiu para sua forma luminosa! Você recebeu Imunidade Mental e -20% Custo de ENE permanente.',
            });
          }
        } else {
          // Standing / rushing scares it: trembles, covers face & backs away cautiously
          au.status = 'wild';
          au.calmProgress = Math.max(0, au.calmProgress - dt * 0.65);
          au.cowerAmount = Math.min(1, au.cowerAmount + dt * 1.4);
          if (aDist < 12.0) {
            const awayX = -adx / Math.max(0.01, aDist);
            const awayZ = -adz / Math.max(0.01, aDist);
            const nextX = au.x + awayX * 4.5 * dt;
            const nextZ = au.z + awayZ * 4.5 * dt;
            if (Math.hypot(nextX - au.homeX, nextZ - au.homeZ) < 24) {
              au.x = nextX;
              au.z = nextZ;
            }
          }
        }
      }
    } else if (au.status === 'hostile') {
      au.yaw = Math.atan2(adx, adz);
      if (aDist < 28 && (!closestEngaged || aDist < closestEngaged.dist)) {
        closestEngaged = {
          id: 'aureole_imaturo',
          name: 'O Aureole Imaturo (Defensivo)',
          hp: au.hp,
          maxHp: au.maxHp,
          intent: 'Golpe Defensivo Assustado',
          dist: aDist,
        };
      }
      if (aDist > 5.0 && aDist < 28) {
        au.x += (adx / aDist) * 7.2 * dt;
        au.z += (adz / aDist) * 7.2 * dt;
      } else if (aDist <= 5.5 && au.attackCooldown <= 0) {
        au.attackCooldown = 2.1;
        if (!input.playerIsRolling) {
          events.push({
            type: 'player_damaged',
            damage: input.playerIsBlocking ? 5 : 18,
            sourceName: 'O Aureole Imaturo',
            isParryable: true,
            tag: '[AUREOLE]:',
            message: 'O Aureole desfere um golpe defensivo desesperado (-18 HP).',
          });
        }
      }
    }
    au.y = input.getGroundHeight(au.x, au.z);
  }

  // --- 3. TIER 2: 5 NOCTURNAL PREDATORS (Night/Fog/Blood Moon OR Rosewood Underground) ---
  const isNocturnalEnv =
    state.inRosewoodBasement ||
    input.atmosphere === 'violet_night' ||
    input.atmosphere === 'blood_moon' ||
    input.atmosphere === 'misty_woods';

  state.activeAlertText = null;
  state.brincalhaoCountdown = 0;

  // Track time walked in pitch darkness with Flashlight OFF (for Meathead trigger > 7s)
  if (isNocturnalEnv && !input.flashlightOn && !state.aureoleBlessed) {
    state.darkNoLightTimer += dt;
  } else if (isNocturnalEnv && !input.flashlightOn && state.aureoleBlessed) {
    // Aureole Blessing slows mental dread build-up by 50%
    state.darkNoLightTimer += dt * 0.5;
  } else {
    state.darkNoLightTimer = Math.max(0, state.darkNoLightTimer - dt * 2.2);
  }

  for (const pred of state.predators) {
    if (!isNocturnalEnv) {
      pred.active = false;
      pred.state = 'dormant';
      pred.alertLevel = 0;
      pred.specialTimer = 0;
      continue;
    }

    // Re-anchor predators cleanly if player entered Rosewood Underground
    if (state.inRosewoodBasement && pred.z > -3200) {
      const idx = state.predators.indexOf(pred);
      pred.x = -12 + idx * 6;
      pred.z = -3385 - (idx % 2) * 24;
    } else if (!state.inRosewoodInterior && pred.z < -3000) {
      // Return outside when player exits Rosewood
      pred.x = input.playerX + 36 * Math.cos(state.predators.indexOf(pred) * 1.25);
      pred.z = input.playerZ + 36 * Math.sin(state.predators.indexOf(pred) * 1.25);
    }

    pred.active = true;
    pred.audioTimer -= dt;
    const dx = input.playerX - pred.x;
    const dz = input.playerZ - pred.z;
    const dist = Math.hypot(dx, dz);

    // 3.1 OUVINTE CEGO: blind, wanders clicking jaw, lethal execute on loud noise, distracted by Stone [G]!
    if (pred.kind === 'ouvinte_cego') {
      if (pred.audioTimer <= 0 && dist < 85) {
        pred.audioTimer = pred.state === 'hunt' ? 1.1 : 2.9;
        events.push({ type: 'spatial_audio', audioKind: 'ouvinte_click', x: pred.x, y: pred.y + 3.2, z: pred.z });
      }
      if (pred.state === 'investigate') {
        const ix = pred.targetX - pred.x;
        const iz = pred.targetZ - pred.z;
        const iDist = Math.hypot(ix, iz);
        if (iDist > 2.0) {
          pred.x += (ix / iDist) * 11.5 * dt;
          pred.z += (iz / iDist) * 11.5 * dt;
          pred.yaw = Math.atan2(ix, iz);
        }
        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) pred.state = 'prowl';
      } else if (input.playerNoiseLevel >= 58 && dist < 56) {
        pred.state = 'hunt';
        pred.alertLevel = Math.min(1, pred.alertLevel + dt * 1.6);
        pred.yaw = Math.atan2(dx, dz);
        pred.x += (dx / Math.max(0.01, dist)) * 13.8 * dt;
        pred.z += (dz / Math.max(0.01, dist)) * 13.8 * dt;
        state.activeAlertText = 'OUVINTE CEGO OUVIU SEUS PASSOS — Agache [Ctrl] ou jogue Pedra [G]!';
        if (dist < 4.4 && !input.playerIsRolling) {
          pred.state = 'attack_cooldown';
          pred.stateTimer = 2.6;
          events.push({
            type: 'player_damaged',
            damage: 58,
            sourceName: 'Ouvinte Cego',
            tag: '[EXECUÇÃO SONORA]:',
            message: 'O Ouvinte Cego fechou a mandíbula no seu rastro sonoro (-58 HP)!',
          });
        }
      } else if (pred.state === 'attack_cooldown') {
        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) pred.state = 'prowl';
      } else {
        pred.state = 'prowl';
        pred.alertLevel = Math.max(0, pred.alertLevel - dt * 0.5);
        pred.yaw += dt * 0.35;
        pred.x += Math.sin(pred.yaw) * 3.4 * dt;
        pred.z += Math.cos(pred.yaw) * 3.4 * dt;
      }
    }

    // 3.2 TEC-TEC: emits sharp "tec-tec" double click, hunts whenever Flashlight [F] is ON!
    if (pred.kind === 'tec_tec') {
      if (pred.audioTimer <= 0 && dist < 90) {
        pred.audioTimer = input.flashlightOn ? 1.25 : 3.4;
        events.push({ type: 'spatial_audio', audioKind: 'tec_tec', x: pred.x, y: pred.y + 3.0, z: pred.z });
      }
      if (input.flashlightOn && dist < 75) {
        pred.state = 'hunt';
        pred.alertLevel = Math.min(1, pred.alertLevel + dt * 1.4);
        pred.yaw = Math.atan2(dx, dz);
        pred.x += (dx / Math.max(0.01, dist)) * 12.2 * dt;
        pred.z += (dz / Math.max(0.01, dist)) * 12.2 * dt;
        state.activeAlertText = 'TEC-TEC DETECTOU SUA LANTERNA [F] — Apague a luz!';
        if (dist < 4.5 && !input.playerIsRolling) {
          pred.state = 'attack_cooldown';
          pred.stateTimer = 2.4;
          events.push({
            type: 'player_damaged',
            damage: 34,
            sourceName: 'Tec-Tec',
            tag: '[TEC-TEC]:',
            message: 'Os dentes estalaram no cone da lanterna (-34 HP)!',
          });
        }
      } else if (pred.state === 'attack_cooldown') {
        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) pred.state = 'prowl';
      } else {
        pred.state = 'prowl';
        pred.alertLevel = Math.max(0, pred.alertLevel - dt * 0.8);
        // Drift back into perimeter darkness when light is off
        if (dist < 28) {
          pred.x -= (dx / Math.max(0.01, dist)) * 5.2 * dt;
          pred.z -= (dz / Math.max(0.01, dist)) * 5.2 * dt;
        }
      }
    }

    // 3.3 MEATHEAD: colossal skull/torso emerging if player walks in pitch dark > 7s with Flashlight OFF!
    if (pred.kind === 'meathead') {
      if (state.darkNoLightTimer >= 7.0) {
        if (pred.state === 'dormant' || pred.state === 'prowl') {
          // Materialize 34u behind/flank of player in the dark
          pred.x = input.playerX - input.camFwdX * 32.0;
          pred.z = input.playerZ - input.camFwdZ * 32.0;
          pred.state = 'hunt';
          events.push({
            type: 'log',
            tag: '[MEATHEAD]:',
            message: 'Algo colossal arrasta sangue na escuridão absoluta... Acenda a Lanterna [F]!',
          });
        }
        pred.yaw = Math.atan2(dx, dz);
        pred.x += (dx / Math.max(0.01, dist)) * 9.8 * dt;
        pred.z += (dz / Math.max(0.01, dist)) * 9.8 * dt;
        pred.bloodTrailTick += dt;
        state.activeAlertText = 'MEATHEAD EMERGIU NA ESCURIDÃO (>7s sem luz) — Use [F] com cautela!';
        if (pred.audioTimer <= 0) {
          pred.audioTimer = 1.9;
          events.push({ type: 'spatial_audio', audioKind: 'meathead_rumble', x: pred.x, y: pred.y + 4.5, z: pred.z });
        }
        if (dist < 5.5 && !input.playerIsRolling) {
          state.darkNoLightTimer = 2.0;
          pred.state = 'attack_cooldown';
          pred.stateTimer = 3.0;
          events.push({
            type: 'player_damaged',
            damage: 46,
            sourceName: 'Meathead',
            tag: '[MEATHEAD]:',
            message: 'Impacto esmagador na escuridão (-46 HP)!',
          });
        }
      } else {
        pred.active = false;
        pred.state = 'dormant';
      }
    }

    // 3.4 O BRINCALHÃO: pauses & covers eyes for 3.5s; rushes open-armed if player isn't behind cover!
    if (pred.kind === 'brincalhao') {
      if (dist < 46 && pred.state === 'prowl') {
        pred.state = 'countdown';
        pred.specialTimer = 3.5;
        events.push({ type: 'spatial_audio', audioKind: 'brincalhao_giggle', x: pred.x, y: pred.y + 3.0, z: pred.z });
      } else if (pred.state === 'countdown') {
        pred.specialTimer = Math.max(0, pred.specialTimer - dt);
        state.brincalhaoCountdown = pred.specialTimer;
        state.activeAlertText = `O BRINCALHÃO COBRIU OS OLHOS (${pred.specialTimer.toFixed(1)}s) — Esconda-se atrás de uma árvore ou muro!`;
        if (pred.specialTimer <= 0) {
          const hidden = input.hasLineOfSightCover
            ? input.hasLineOfSightCover(pred.x, pred.z, input.playerX, input.playerZ)
            : input.playerIsCrouching && dist > 16;
          if (hidden) {
            pred.state = 'attack_cooldown';
            pred.stateTimer = 6.0;
            events.push({
              type: 'log',
              tag: '[O BRINCALHÃO]:',
              message: 'Ele descobriu os olhos e não encontrou você atrás da cobertura!',
            });
          } else {
            pred.state = 'hunt';
            pred.stateTimer = 4.0;
            events.push({
              type: 'spatial_audio',
              audioKind: 'brincalhao_giggle',
              x: pred.x,
              y: pred.y + 3.0,
              z: pred.z,
            });
          }
        }
      } else if (pred.state === 'hunt') {
        pred.stateTimer -= dt;
        pred.yaw = Math.atan2(dx, dz);
        pred.x += (dx / Math.max(0.01, dist)) * 16.0 * dt;
        pred.z += (dz / Math.max(0.01, dist)) * 16.0 * dt;
        state.activeAlertText = 'O BRINCALHÃO VIU VOCÊ — CORRA!';
        if (dist < 4.5 && !input.playerIsRolling) {
          pred.state = 'attack_cooldown';
          pred.stateTimer = 5.0;
          events.push({
            type: 'player_damaged',
            damage: 38,
            sourceName: 'O Brincalhão',
            tag: '[O BRINCALHÃO]:',
            message: 'Ele agarrou você de braços abertos (-38 HP)!',
          });
        } else if (pred.stateTimer <= 0) {
          pred.state = 'prowl';
        }
      } else if (pred.state === 'attack_cooldown') {
        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) pred.state = 'prowl';
      } else {
        pred.state = 'prowl';
      }
    }

    // 3.5 HUNGER: peeks behind tree trunks; ONLY ambushes if camera stares directly at it > 1.5s!
    if (pred.kind === 'hunger') {
      const toPredX = pred.x - input.playerX;
      const toPredZ = pred.z - input.playerZ;
      const toPredDist = Math.max(0.01, Math.hypot(toPredX, toPredZ));
      const lookDot = (toPredX * input.camFwdX + toPredZ * input.camFwdZ) / toPredDist;
      const isStaringAtHunger = lookDot >= 0.86 && toPredDist <= 68;

      if (pred.state === 'hunt') {
        pred.stateTimer -= dt;
        pred.yaw = Math.atan2(dx, dz);
        pred.x += (dx / Math.max(0.01, dist)) * 15.5 * dt;
        pred.z += (dz / Math.max(0.01, dist)) * 15.5 * dt;
        state.activeAlertText = 'HUNGER ATACOU PORQUE VOCÊ O ENCAROU — Desvie [C]!';
        if (dist < 4.4 && !input.playerIsRolling) {
          pred.state = 'attack_cooldown';
          pred.stateTimer = 6.0;
          pred.specialTimer = 0;
          events.push({
            type: 'player_damaged',
            damage: 42,
            sourceName: 'Hunger',
            tag: '[HUNGER]:',
            message: 'Nunca encare o Hunger entre os troncos (-42 HP)!',
          });
        } else if (pred.stateTimer <= 0) {
          pred.state = 'prowl';
          pred.specialTimer = 0;
        }
      } else if (pred.state === 'attack_cooldown') {
        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) pred.state = 'prowl';
      } else {
        pred.state = 'prowl';
        pred.yaw = Math.atan2(dx, dz);
        if (isStaringAtHunger) {
          pred.specialTimer += dt;
          if (pred.audioTimer <= 0) {
            pred.audioTimer = 0.85;
            events.push({ type: 'spatial_audio', audioKind: 'hunger_whisper', x: pred.x, y: pred.y + 3.2, z: pred.z });
          }
          state.activeAlertText = `HUNGER ESPREITA ENTRE OS TRONCOS — Desvie o olhar! (${pred.specialTimer.toFixed(1)}/1.5s)`;
          if (pred.specialTimer >= 1.5) {
            pred.state = 'hunt';
            pred.stateTimer = 4.2;
          }
        } else {
          pred.specialTimer = Math.max(0, pred.specialTimer - dt * 1.4);
        }
      }
    }

    pred.y = input.getGroundHeight(pred.x, pred.z);
  }

  // Sync HUD engaged living target
  if (closestEngaged) {
    state.engagedTargetId = closestEngaged.id;
    state.engagedTargetName = closestEngaged.name;
    state.engagedTargetHp = closestEngaged.hp;
    state.engagedTargetMaxHp = closestEngaged.maxHp;
    state.engagedTargetIntent = input.samiraEyesActive ? closestEngaged.intent : null;
  } else {
    state.engagedTargetId = null;
    state.engagedTargetName = null;
    state.engagedTargetHp = 0;
    state.engagedTargetMaxHp = 0;
    state.engagedTargetIntent = null;
  }

  return events;
}
