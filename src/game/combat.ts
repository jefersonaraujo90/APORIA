import {
  ALCYONE_CANONICAL_BASE,
  applyDefenseMitigation,
  blocksToUnits,
  computeAlcyoneHit,
  computeAlcyoneStats,
  DEFAULT_SANDBOX_CONFIG,
  unitsToBlocks,
} from './alcyoneKit';
import type {
  AlcyoneComputedStats,
  PlayableHeroId,
  ResolvedAnatomicalZone,
  SandboxConfig,
} from './alcyoneKit';
import type {
  ActionState,
  AttackKind,
  InputFrame,
  SamiraDanceModeId,
  SamiraEneFocusId,
  SurfaceType,
} from './types';
import {
  checkFrontalAttackCone,
  chooseSamiraDanceStep,
  computeSamiraPassiveBonuses,
  cycleSamiraEneFocus,
  SAMIRA_ATLANTIC_RANGE_UNITS,
  SAMIRA_ENE_FOCUS_SPECS,
  SAMIRA_MAX_FRICCAO_STACKS,
  SAMIRA_PONTO_FINAL_RANGE_UNITS,
} from './samiraKit';
import {
  computeEquipmentLoad,
  computeLockOnMovement,
  computeNoiseRadiusBlocks,
  LOCK_ON_ZONE_SPECS,
  resolveEffectiveLockZone,
  type EquipmentLoadSummary,
  type LockOnSelectableZone,
} from './mechanicsV52';
import {
  getHydrologyAt,
  getRawTerrainHeight,
  SWAMP_MS_MULTIPLIER,
  SWIM_DEPTH_THRESHOLD,
  SWIM_EXIT_DEPTH_THRESHOLD,
  SWIM_SURFACE_FOOT_OFFSET,
  WATER_LEVEL,
} from './hydrography';
import { sampleSculptedHeightDelta } from './terrainBuilder';
import {
  getWorldEnvironment,
  trailInfluenceAt,
  WORLD_LAYOUT_CONSTANTS,
} from './worldLayout';

export interface ShadowDashState {
  active: boolean;
  elapsed: number;
  duration: number;
  startX: number;
  startZ: number;
  ctrlX: number;
  ctrlZ: number;
  endX: number;
  endZ: number;
  flankHitApplied: boolean;
  backstabApplied: boolean;
}

export interface CrimsonWallState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  timer: number;
  maxDuration: number;
  width: number;
  thickness: number;
}

export interface PlayerSimState {
  heroId: PlayableHeroId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  yawRate: number;
  grounded: boolean;
  coyoteTimer: number;
  action: ActionState;
  actionTime: number;
  actionDuration: number;
  actionHitApplied: boolean;
  // Rolling direction locked during 360 dodge roll
  rollDirX: number;
  rollDirZ: number;
  // Buffered actions for zero-lag cancel & combo flow
  bufferedAction: 'jump' | 'roll' | 'punch' | 'kick' | null;
  bufferTimer: number;
  // Zero foot-sliding gait distance, actual ground speed & momentum lean kinematics
  walkDistance: number;
  groundSpeed: number;
  speedNorm: number;
  leanPitch: number;
  leanRoll: number;
  brakingTimer: number;
  turnStepPhase: number;
  // Squash & stretch for takeoff/landing juice
  squashX: number;
  squashY: number;
  // Vitality, ENE, Stamina & Runic Shield (Escudo ENE)
  hp: number;
  maxHp: number;
  ene: number;
  maxEne: number;
  stamina: number;
  maxStamina: number;
  shieldActive: boolean;
  shieldEnergy: number; // 0..100
  shieldExpand: number; // 0..1 smooth dome rise animation
  shieldPulseTimer: number;
  // Alcyone Transformation, AS stacks, Blood Trail & Cooldowns
  transformed: boolean;
  transformExpand: number; // 0..1 smooth giant crimson cape wing expansion
  asStacks: number; // 0..4 (+4% AS each up to +16%, resets on taking dummy damage)
  bloodTrailIntensity: number; // 0..1
  cdQ: number;
  cdW: number;
  cdE: number;
  cdR: number;
  aaCooldown: number;
  shadowDash: ShadowDashState;
  // Combo & Stacks
  comboCount: number;
  comboStacks: number;
  maxStacks: number;
  comboTimer: number;
  comboWindow: number;
  lastMoveLabel: string;
  lastZoneLabel: string;
  punchStep: 0 | 1;
  // Pacote 1B: Hydrography, Swamp & 3D Swimming state
  isSwimming: boolean;
  inSwamp: boolean;
  waterDepth: number;
  swimStrokeAccum: number;
  rippleAccum: number;
  // v5.2 Tactical Lock-On, Equipment Load & Acoustics, Wet Footprints
  lockedOn: boolean;
  lockTargetX: number;
  lockTargetZ: number;
  lockSelectedZone: LockOnSelectableZone;
  lockResolvedZone: ResolvedAnatomicalZone;
  lockBehind: boolean;
  equipmentWeightKg: number;
  equipmentAdBonus: number;
  equipmentArBonus: number;
  equipmentMrBonus: number;
  equipmentMsMult: number;
  equipmentNoiseMod: number;
  equipmentStaminaDrainMult: number;
  equipmentLoadLabel: EquipmentLoadSummary['loadLabel'];
  noiseRadiusBlocks: number;
  noiseTier: 'silencioso' | 'passo_leve' | 'corrida_pesada' | 'alto';
  wetFootStepsLeft: number;
  // v5.3 Sprint [Shift] & Stealth Crouch [Ctrl]
  isSprinting: boolean;
  isCrouching: boolean;
  crouchBlend: number; // 0..1 smooth visual lowering
  // v5.4 Samira Authorial 3D Kit (ENE Focus Tattoos, Fricção Passive, Dance, Ponto Final)
  samiraEneFocus: SamiraEneFocusId;
  samiraFriccaoStacks: number; // 0..10 (+4% AD & Vigor per stack)
  samiraShadowRegenActive: boolean;
  samiraDanceMode: SamiraDanceModeId;
  samiraCdDance: number;
  samiraCdPontoFinal: number;
}

export interface DummySimState {
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  bleedTimer: number;
  bleedTickAccum: number;
  counterCooldown: number;
  counterTelegraph: number; // 0..1
  pullTimer: number;
  pullTargetX: number;
  pullTargetZ: number;
  tiltX: number;
  tiltZ: number;
  velTiltX: number;
  velTiltZ: number;
  spinY: number;
  velSpinY: number;
  hitFlash: number;
  totalDamage: number;
  lastHitDamage: number;
  hitCount: number;
  // v5.2 Anatomical Debuffs & Acoustic Distraction
  asDebuffTimer: number;
  msDebuffTimer: number;
  stunTimer: number;
  distractTargetX: number;
  distractTargetZ: number;
  distractTimer: number;
}

export interface CombatEvent {
  type:
    | 'jump'
    | 'land'
    | 'roll'
    | 'swing_punch'
    | 'swing_kick'
    | 'hit_dummy'
    | 'footstep'
    | 'shield_open'
    | 'shield_close'
    | 'shield_deflect'
    | 'alcyone_aa'
    | 'alcyone_q_leap'
    | 'alcyone_q_pull'
    | 'alcyone_w_wall'
    | 'alcyone_e_dash'
    | 'alcyone_e_backstab'
    | 'alcyone_r_toggle'
    | 'alcyone_heal'
    | 'dummy_counter_hit'
    | 'dummy_defeated'
    | 'water_ripple'
    | 'swim_stroke'
    | 'samira_ene_shift'
    | 'samira_dance'
    | 'samira_ponto_final';
  attackKind?: AttackKind;
  damage?: number;
  damageType?: 'AD' | 'MIXED' | 'AP_CRIT';
  healAmount?: number;
  zoneLabel?: string;
  logTag?: string;
  logMessage?: string;
  transformed?: boolean;
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirZ?: number;
  comboCount?: number;
  stacks?: number;
  surface?: SurfaceType;
  rippleScale?: number;
  swimMoving?: boolean;
  wetFootprint?: boolean;
  zoneId?: ResolvedAnatomicalZone;
  stunned?: boolean;
  samiraFocus?: SamiraEneFocusId;
  samiraDanceMode?: SamiraDanceModeId;
}

export interface WorldSimState {
  player: PlayerSimState;
  dummy: DummySimState;
  sandbox: SandboxConfig;
  alcyoneStats: AlcyoneComputedStats;
  crimsonWall: CrimsonWallState;
  hitstopTimer: number;
  cameraTrauma: number;
  time: number;
  nextDeflectTimer: number;
  // Fight stopwatch (TTK & DPS)
  combatActive: boolean;
  combatTimer: number;
  combatTotalDamage: number;
  rollSeed: number;
}

/**
 * Canonical Modular Metric Table (4.3 vs 33.0 vs 180.0 World Units):
 * - Character (Xbot.glb): exactly 4.3 World Units tall (1,91m for Alcyone)
 * - 1 Bloco = 2.0 World Units (3B=6u, 5B=10u, 8.5B=17u, 13B=26u, 15B=30u, 40B=80u)
 * - Main Stone Bridge / Stairway Width: exactly 33.0 World Units (x in [-16.5, +16.5])
 * - Road / Bridge Length to Triple-Arch Castle Gate: exactly 180.0 World Units (z: +90.0 -> -90.0)
 */
export const WORLD_CONSTANTS = {
  CHARACTER_HEIGHT: 4.3,
  BRIDGE_WIDTH: 33.0,
  BRIDGE_HALF_WIDTH: 16.5,
  BRIDGE_START_Z: 90.0,
  GATE_Z: -90.0,
  BRIDGE_LENGTH: 180.0,
  ARCH_HEIGHT: 26.0,
  CASTLE_WALL_HEIGHT: 85.0,
  CASTLE_TOWER_MIN_HEIGHT: 92.0,
  CASTLE_TOWER_MAX_HEIGHT: 115.0,
  PINE_MIN_EDGE_CLEARANCE: 24.0,
  PINE_MIN_ABS_X: 42.0,
  PINE_HEIGHT_MIN: 35.0,
  PINE_HEIGHT_MAX: 70.0,
  PINE_HORIZON_MAX_DIST: 2295.0,
  TERRAIN_SIZE: WORLD_LAYOUT_CONSTANTS.TERRAIN_SIZE,
  TERRAIN_SEGMENTS: WORLD_LAYOUT_CONSTANTS.TERRAIN_SEGMENTS,
  WORLD_HALF_EXTENT: WORLD_LAYOUT_CONSTANTS.WORLD_HALF_EXTENT,

  GRAVITY: -58.0,
  RUN_SPEED: 13.8,
  WALK_CLIP_THRESHOLD: 0.45,
  RUN_CLIP_THRESHOLD: 6.8,
  WALK_REF_SPEED: 4.2,
  RUN_REF_SPEED: 10.6,
  GROUND_ACCEL: 14.5,
  GROUND_DECEL: 13.5,
  AIR_CONTROL_ACCEL: 13.0,
  JUMP_VELOCITY: 22.5,
  ROLL_SPEED: 23.0,
  ROLL_DURATION: 0.5,
  PUNCH1_DURATION: 0.34,
  PUNCH2_DURATION: 0.36,
  KICK_DURATION: 0.48,
  AIR_KICK_DURATION: 0.42,
  COYOTE_TIME: 0.12,
  BUFFER_WINDOW: 0.14,

  STRIDE_CYCLE_METERS: 6.2,
  SHIELD_RADIUS: 5.4,

  SPAWN_X: 0,
  SPAWN_Z: 72.0,
  SPAWN_YAW: Math.PI,
  DUMMY_X: 6.5,
  DUMMY_Z: 52.0,
  DUMMY_RADIUS: 1.75,
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lowFrequencyTerrainWave(x: number, z: number): number {
  return (
    Math.sin(x * 0.012) * 3.5 +
    Math.cos(z * 0.01) * 3.0 +
    Math.sin((x + z) * 0.025) * 1.2
  );
}

export function bridgeDeckHeightAt(z: number): number {
  const climbT = smoothstep(WORLD_CONSTANTS.BRIDGE_START_Z, WORLD_CONSTANTS.GATE_Z, z);
  return 3.8 + climbT * 12.0;
}

export function isOnDryStructure(x: number, z: number): boolean {
  const absX = Math.abs(x);
  // Stone Bridge / Causeway deck (33.0u wide x 180.0u long) spans DRY above the Sinuous River!
  if (
    z >= WORLD_CONSTANTS.GATE_Z &&
    z <= WORLD_CONSTANTS.BRIDGE_START_Z + 1.5 &&
    absX <= WORLD_CONSTANTS.BRIDGE_HALF_WIDTH + 0.5
  ) {
    return true;
  }
  // Inner Castle Courtyard plateau behind Triple-Arch Gate
  if (z < WORLD_CONSTANTS.GATE_Z && z >= -188 && absX <= 47) {
    return true;
  }
  return false;
}

/**
 * Exact mathematical walkable surface height at any (x, z) in the 1600x1600 open world.
 * Returns bridge deck / castle courtyard elevation on elevated stone structures, and sculpted
 * hydrographic ground / riverbed / seabed height everywhere else.
 */
export function getTerrainHeight(x: number, z: number): number {
  const absX = Math.abs(x);

  // 1. Stone Bridge / Causeway deck (33.0u wide x 180.0u long — stays dry above the river at z ≈ 6!)
  if (
    z >= WORLD_CONSTANTS.GATE_Z &&
    z <= WORLD_CONSTANTS.BRIDGE_START_Z &&
    absX <= WORLD_CONSTANTS.BRIDGE_HALF_WIDTH
  ) {
    return bridgeDeckHeightAt(z);
  }

  // 2. Inner Castle Courtyard plateau behind Triple-Arch Gate
  const courtyardY = bridgeDeckHeightAt(WORLD_CONSTANTS.GATE_Z);
  if (z < WORLD_CONSTANTS.GATE_Z && z >= -185 && absX <= 46) {
    return courtyardY;
  }

  // 3. Sculpted 4800x4800 Hydrography Terrain + Live BUILD Heightmap Sculpting Delta
  return getRawTerrainHeight(x, z) + sampleSculptedHeightDelta(x, z);
}

/** Alias preserving backward compatibility across all modules & tests */
export function groundHeightAt(x: number, z: number): number {
  return getTerrainHeight(x, z);
}

/** Returns exact physical surface beneath (x, z) for WebAudio acoustics & HUD readout */
export function getSurfaceTypeAt(x: number, z: number): SurfaceType {
  if (isOnDryStructure(x, z)) {
    return 'stone';
  }
  const manorFrontDist = Math.hypot(
    x - (WORLD_LAYOUT_CONSTANTS.MANOR_X - 11.5),
    z - (WORLD_LAYOUT_CONSTANTS.MANOR_Z - 14.5),
  );
  if (manorFrontDist < 10.0) {
    return 'stone';
  }
  const hydro = getHydrologyAt(x, z);
  if (hydro.isSwamp && hydro.waterDepth < 0.55) {
    return 'mud';
  }
  if (hydro.waterDepth > 0.14) {
    return 'water';
  }
  if (hydro.isSwamp || (hydro.wetnessFactor > 0.55 && !hydro.isCoastBeach)) {
    return 'mud';
  }
  if (hydro.isCoastBeach) {
    return 'sand';
  }
  if (trailInfluenceAt(x, z) > 0.28) {
    return 'dirt';
  }
  return 'grass';
}

/**
 * Open-World Collision Solver (ZERO Invisible Walls!):
 * Collides ONLY with physical 3D solids:
 * - Stone bridge parapet walls (with open East/West forest ramps at z in [31, 47] and wide-open southern trail exit at z >= 89)
 * - Triple-Arch Castle Gate stone piers (free passage through all 3 arches or around the entire castle in the woods)
 * - Colossal Dead Tree trunk
 * - Training Dummy & active Crimson Wall [W]
 * - Spatial-Hash smooth sliding collisions for all 960+ tree trunks, mossy boulders, 220+ broken stone walls & Ancient Manor
 */
export function resolveWorldCollisions(
  x: number,
  z: number,
  dummyX: number = WORLD_CONSTANTS.DUMMY_X,
  dummyZ: number = WORLD_CONSTANTS.DUMMY_Z,
  crimsonWall?: CrimsonWallState,
): { x: number; z: number } {
  const limit = WORLD_CONSTANTS.WORLD_HALF_EXTENT;
  let rx = Math.max(-limit, Math.min(limit, x));
  let rz = Math.max(-limit, Math.min(limit, z));

  // 1. Physical Bridge Stone Parapets (open at z >= 89 south exit & open at z in [31, 47] E/W forest ramps!)
  const inBridgeZ = rz >= WORLD_CONSTANTS.GATE_Z + 6.5 && rz <= WORLD_CONSTANTS.BRIDGE_START_Z - 1.2;
  const inSideRampOpening =
    rz >= WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MIN &&
    rz <= WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MAX;
  if (inBridgeZ && !inSideRampOpening) {
    const absX = Math.abs(rx);
    const signX = rx >= 0 ? 1 : -1;
    // Physical parapet masonry spans |x| in [15.0, 17.6]; slide smoothly on whichever side the player is on
    if (absX > 14.95 && absX < 18.2) {
      rx = absX < 16.55 ? signX * 14.95 : signX * 18.2;
    }
  }

  // 2. Physical Triple-Arch Gate Piers (z in [-96.2, -83.8], |x| <= 18.8) — 3 open arches stay passable!
  if (rz <= -83.8 && rz >= -96.2 && Math.abs(rx) <= 18.8) {
    const inLeftArch = Math.abs(rx + 11.0) < 3.45;
    const inCenterArch = Math.abs(rx) < 3.45;
    const inRightArch = Math.abs(rx - 11.0) < 3.45;
    if (!inLeftArch && !inCenterArch && !inRightArch) {
      const distFront = Math.abs(rz - -83.8);
      const distBack = Math.abs(rz - -96.2);
      if (distFront <= distBack) rz = -83.8;
      else rz = -96.2;
    }
  }

  // 3. Colossal Dead Tree trunk collider at (0, -155)
  const treeDx = rx;
  const treeDz = rz + 155.0;
  const treeDist = Math.hypot(treeDx, treeDz);
  if (treeDist < 10.5) {
    const s = 10.5 / Math.max(0.001, treeDist);
    rx = treeDx * s;
    rz = -155.0 + treeDz * s;
  }

  // 4. Training Dummy soft body collider
  const ddx = rx - dummyX;
  const ddz = rz - dummyZ;
  const dd = Math.hypot(ddx, ddz);
  const minDummyDist = 1.95;
  if (dd < minDummyDist) {
    const s = minDummyDist / Math.max(0.001, dd);
    rx = dummyX + ddx * s;
    rz = dummyZ + ddz * s;
  }

  // 5. Physical 3D Crimson Wall (Muralha Carmesim [W]) barrier collision
  if (crimsonWall && crimsonWall.active && crimsonWall.timer > 0) {
    const relX = rx - crimsonWall.x;
    const relZ = rz - crimsonWall.z;
    const c = Math.cos(-crimsonWall.yaw);
    const s = Math.sin(-crimsonWall.yaw);
    const localX = relX * c - relZ * s;
    const localZ = relX * s + relZ * c;
    const halfW = crimsonWall.width * 0.5;
    const halfT = crimsonWall.thickness * 0.5 + 0.9;
    if (Math.abs(localX) < halfW && Math.abs(localZ) < halfT) {
      const pushZ = localZ >= 0 ? halfT : -halfT;
      const ic = Math.cos(crimsonWall.yaw);
      const is = Math.sin(crimsonWall.yaw);
      rx = crimsonWall.x + localX * ic - pushZ * is;
      rz = crimsonWall.z + localX * is + pushZ * ic;
    }
  }

  // 6. O(1) Spatial Hash smooth sliding collision against 960+ forest tree trunks, boulders, broken stone walls & Ancient Manor
  const envResolved = getWorldEnvironment().spatialHash.resolvePoint(
    rx,
    rz,
    WORLD_LAYOUT_CONSTANTS.PLAYER_RADIUS,
  );
  rx = Math.max(-limit, Math.min(limit, envResolved.x));
  rz = Math.max(-limit, Math.min(limit, envResolved.z));

  return { x: rx, z: rz };
}

export function createInitialWorldState(): WorldSimState {
  const spawnY = groundHeightAt(WORLD_CONSTANTS.SPAWN_X, WORLD_CONSTANTS.SPAWN_Z);
  const dummyY = groundHeightAt(WORLD_CONSTANTS.DUMMY_X, WORLD_CONSTANTS.DUMMY_Z);
  const sandbox: SandboxConfig = { ...DEFAULT_SANDBOX_CONFIG };
  const initialAlcyoneStats = computeAlcyoneStats(sandbox, false, 0, 0, false);

  return {
    player: {
      heroId: 'samira',
      x: WORLD_CONSTANTS.SPAWN_X,
      y: spawnY,
      z: WORLD_CONSTANTS.SPAWN_Z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: WORLD_CONSTANTS.SPAWN_YAW,
      yawRate: 0,
      grounded: true,
      coyoteTimer: WORLD_CONSTANTS.COYOTE_TIME,
      action: 'idle',
      actionTime: 0,
      actionDuration: 0,
      actionHitApplied: false,
      rollDirX: 0,
      rollDirZ: -1,
      bufferedAction: null,
      bufferTimer: 0,
      walkDistance: 0,
      groundSpeed: 0,
      speedNorm: 0,
      leanPitch: 0,
      leanRoll: 0,
      brakingTimer: 0,
      turnStepPhase: 0,
      squashX: 1,
      squashY: 1,
      hp: 320,
      maxHp: 320,
      ene: ALCYONE_CANONICAL_BASE.ene,
      maxEne: ALCYONE_CANONICAL_BASE.ene,
      stamina: 100,
      maxStamina: 100,
      shieldActive: false,
      shieldEnergy: 100,
      shieldExpand: 0,
      shieldPulseTimer: 0,
      transformed: false,
      transformExpand: 0,
      asStacks: 0,
      bloodTrailIntensity: 0,
      cdQ: 0,
      cdW: 0,
      cdE: 0,
      cdR: 0,
      aaCooldown: 0,
      shadowDash: {
        active: false,
        elapsed: 0,
        duration: 0.34,
        startX: 0,
        startZ: 0,
        ctrlX: 0,
        ctrlZ: 0,
        endX: 0,
        endZ: 0,
        flankHitApplied: false,
        backstabApplied: false,
      },
      comboCount: 0,
      comboStacks: 0,
      maxStacks: 5,
      comboTimer: 0,
      comboWindow: 3.8,
      lastMoveLabel: '',
      lastZoneLabel: 'Auto',
      punchStep: 0,
      isSwimming: false,
      inSwamp: false,
      waterDepth: 0,
      swimStrokeAccum: 0,
      rippleAccum: 0,
      lockedOn: false,
      lockTargetX: WORLD_CONSTANTS.DUMMY_X,
      lockTargetZ: WORLD_CONSTANTS.DUMMY_Z,
      lockSelectedZone: 'torso',
      lockResolvedZone: 'torso',
      lockBehind: false,
      equipmentWeightKg: 12.3,
      equipmentAdBonus: 14,
      equipmentArBonus: 0,
      equipmentMrBonus: 0,
      equipmentMsMult: 1.0,
      equipmentNoiseMod: 0,
      equipmentStaminaDrainMult: 1.0,
      equipmentLoadLabel: 'Equilibrado',
      noiseRadiusBlocks: 1,
      noiseTier: 'silencioso',
      wetFootStepsLeft: 0,
      isSprinting: false,
      isCrouching: false,
      crouchBlend: 0,
      samiraEneFocus: 'legs',
      samiraFriccaoStacks: 0,
      samiraShadowRegenActive: false,
      samiraDanceMode: 'pacific',
      samiraCdDance: 0,
      samiraCdPontoFinal: 0,
    },
    dummy: {
      x: WORLD_CONSTANTS.DUMMY_X,
      y: dummyY,
      z: WORLD_CONSTANTS.DUMMY_Z,
      homeX: WORLD_CONSTANTS.DUMMY_X,
      homeZ: WORLD_CONSTANTS.DUMMY_Z,
      facingYaw: 0, // Faces +Z toward the player approaching from spawn
      hp: sandbox.dummyMaxHp,
      maxHp: sandbox.dummyMaxHp,
      bleedTimer: 0,
      bleedTickAccum: 0,
      counterCooldown: 2.2,
      counterTelegraph: 0,
      pullTimer: 0,
      pullTargetX: WORLD_CONSTANTS.DUMMY_X,
      pullTargetZ: WORLD_CONSTANTS.DUMMY_Z,
      tiltX: 0,
      tiltZ: 0,
      velTiltX: 0,
      velTiltZ: 0,
      spinY: 0,
      velSpinY: 0,
      hitFlash: 0,
      totalDamage: 0,
      lastHitDamage: 0,
      hitCount: 0,
      asDebuffTimer: 0,
      msDebuffTimer: 0,
      stunTimer: 0,
      distractTargetX: WORLD_CONSTANTS.DUMMY_X,
      distractTargetZ: WORLD_CONSTANTS.DUMMY_Z,
      distractTimer: 0,
    },
    sandbox,
    alcyoneStats: initialAlcyoneStats,
    crimsonWall: {
      active: false,
      x: WORLD_CONSTANTS.DUMMY_X,
      y: dummyY,
      z: WORLD_CONSTANTS.DUMMY_Z - 6.0,
      yaw: 0,
      timer: 0,
      maxDuration: 6.0,
      width: 18.0,
      thickness: 2.0,
    },
    hitstopTimer: 0,
    cameraTrauma: 0,
    time: 0,
    nextDeflectTimer: 1.2,
    combatActive: false,
    combatTimer: 0,
    combatTotalDamage: 0,
    rollSeed: 0.23,
  };
}

/** Switches active playable hero in real time (Samira <-> Alcyone) without resetting WebGL! */
export function setWorldHero(world: WorldSimState, heroId: PlayableHeroId): void {
  const p = world.player;
  if (p.heroId === heroId) return;
  p.heroId = heroId;
  p.action = 'idle';
  p.actionTime = 0;
  p.shadowDash.active = false;
  if (heroId === 'alcyone') {
    p.shieldActive = false;
    p.shieldExpand = 0;
    const stats = computeAlcyoneStats(
      world.sandbox,
      p.transformed,
      p.asStacks,
      p.bloodTrailIntensity,
      false,
    );
    world.alcyoneStats = stats;
    p.maxHp = stats.maxHp;
    p.hp = stats.maxHp;
    p.maxEne = stats.maxEne;
    p.ene = stats.maxEne;
    p.lastMoveLabel = 'Cavaleiro Negro (Alcyone)';
  } else {
    p.transformed = false;
    p.transformExpand = 0;
    p.maxHp = 320;
    p.hp = Math.min(p.hp, 320);
    if (p.hp <= 0) p.hp = 320;
    p.lastMoveLabel = 'Samira (Sunavesta)';
  }
}

/** Applies live Sandbox slider/cheat edits immediately to simulation stats & dummy */
export function applySandboxConfig(world: WorldSimState, nextCfg: SandboxConfig): void {
  const prevMaxHp = world.alcyoneStats.maxHp;
  const prevDummyMaxHp = world.dummy.maxHp;
  world.sandbox = { ...nextCfg };

  const stats = computeAlcyoneStats(
    world.sandbox,
    world.player.transformed,
    world.player.asStacks,
    world.player.bloodTrailIntensity,
    world.player.groundSpeed > 0.5,
  );
  world.alcyoneStats = stats;

  if (world.player.heroId === 'alcyone') {
    const hpDelta = stats.maxHp - prevMaxHp;
    world.player.maxHp = stats.maxHp;
    if (hpDelta > 0) {
      world.player.hp = Math.min(stats.maxHp, world.player.hp + hpDelta);
    } else {
      world.player.hp = Math.min(stats.maxHp, Math.max(1, world.player.hp));
    }
  }

  if (nextCfg.dummyMaxHp !== prevDummyMaxHp) {
    world.dummy.maxHp = Math.max(100, nextCfg.dummyMaxHp);
    world.dummy.hp = world.dummy.maxHp;
  }

  if (nextCfg.forceBleedTrail) {
    world.dummy.bleedTimer = Math.max(world.dummy.bleedTimer, 8.0);
  }
  if (nextCfg.zeroCdInfiniteEne) {
    world.player.cdQ = 0;
    world.player.cdW = 0;
    world.player.cdE = 0;
    world.player.cdR = 0;
    world.player.ene = world.player.maxEne;
  }
}

/** Resets fight stopwatch, DPS, dummy HP/position, and player HP/ENE cleanly */
export function resetFightMetrics(world: WorldSimState): void {
  world.combatActive = false;
  world.combatTimer = 0;
  world.combatTotalDamage = 0;
  world.dummy.x = world.dummy.homeX;
  world.dummy.z = world.dummy.homeZ;
  world.dummy.y = groundHeightAt(world.dummy.x, world.dummy.z);
  world.dummy.hp = world.sandbox.dummyMaxHp;
  world.dummy.maxHp = world.sandbox.dummyMaxHp;
  world.dummy.totalDamage = 0;
  world.dummy.lastHitDamage = 0;
  world.dummy.hitCount = 0;
  world.dummy.bleedTimer = world.sandbox.forceBleedTrail ? 8.0 : 0;
  world.dummy.counterTelegraph = 0;
  world.dummy.counterCooldown = 2.2;
  world.dummy.pullTimer = 0;
  world.player.asStacks = 0;
  world.player.comboCount = 0;
  world.player.comboStacks = 0;
  world.player.hp = world.player.maxHp;
  world.player.ene = world.player.maxEne;
  world.player.cdQ = 0;
  world.player.cdW = 0;
  world.player.cdE = 0;
  world.player.cdR = 0;
  world.crimsonWall.active = false;
  world.crimsonWall.timer = 0;
  world.dummy.asDebuffTimer = 0;
  world.dummy.msDebuffTimer = 0;
  world.dummy.stunTimer = 0;
  world.dummy.distractTimer = 0;
}

/** Syncs equipped weapons & purchased shop armor directly into live 3D movement, AR/MR/AD & acoustics */
export function applyEquipmentLoadToWorld(
  world: WorldSimState,
  weaponId: string,
  equippedShopItems: readonly string[],
): EquipmentLoadSummary {
  const p = world.player;
  const baseBody = p.heroId === 'alcyone' ? 110 : 72;
  const summary = computeEquipmentLoad(weaponId, equippedShopItems, baseBody, 590);
  p.equipmentWeightKg = summary.extraWeightKg;
  p.equipmentAdBonus = summary.adBonus;
  p.equipmentArBonus = summary.arBonus;
  p.equipmentMrBonus = summary.mrBonus;
  p.equipmentMsMult = summary.msMultiplier;
  p.equipmentNoiseMod = summary.noiseModBlocks;
  p.equipmentStaminaDrainMult = summary.staminaDrainMult;
  p.equipmentLoadLabel = summary.loadLabel;
  return summary;
}

/** Applies real anatomical zone effects (Head 5% Stun, Arms -25% Enemy AS, Legs -30% Enemy MS) */
export function applyAnatomicalDebuffToDummy(
  world: WorldSimState,
  zone: ResolvedAnatomicalZone,
  roll: number,
): { stunned: boolean; note: string } {
  const d = world.dummy;
  if (zone === 'head' && roll < 0.05) {
    d.stunTimer = 2.2;
    d.counterTelegraph = 0;
    return { stunned: true, note: 'ATORDOADO (Cabeça • 2.2s)' };
  }
  if (zone === 'arms') {
    d.asDebuffTimer = 6.0;
    return { stunned: false, note: 'AS Inimigo -25% (6s)' };
  }
  if (zone === 'legs') {
    d.msDebuffTimer = 6.0;
    return { stunned: false, note: 'MS Inimigo -30% (6s)' };
  }
  return { stunned: false, note: '' };
}

function nextDeterministicRoll(world: WorldSimState): number {
  world.rollSeed = (world.rollSeed * 9301 + 49297) % 233280;
  return world.rollSeed / 233280;
}

function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function isAttackAction(a: ActionState): a is AttackKind {
  return a === 'punch1' || a === 'punch2' || a === 'kick' || a === 'air_kick';
}

function isAlcyoneBusyAction(a: ActionState): boolean {
  return (
    a === 'aa_claw' ||
    a === 'q_leap' ||
    a === 'w_wall' ||
    a === 'e_shadow_dash' ||
    a === 'e_backstab' ||
    a === 'r_transform' ||
    a === 'samira_dance' ||
    a === 'samira_ponto_final'
  );
}

function getMoveDirection(
  input: InputFrame,
  cameraYaw: number,
  fallbackYaw: number,
): { hasMove: boolean; dirX: number; dirZ: number } {
  const len = Math.hypot(input.moveForward, input.moveRight);
  if (len < 0.05) {
    return {
      hasMove: false,
      dirX: Math.sin(fallbackYaw),
      dirZ: Math.cos(fallbackYaw),
    };
  }
  const nf = input.moveForward / len;
  const nr = input.moveRight / len;
  const camFwdX = -Math.sin(cameraYaw);
  const camFwdZ = -Math.cos(cameraYaw);
  const camRightX = Math.cos(cameraYaw);
  const camRightZ = -Math.sin(cameraYaw);

  const dirX = camFwdX * nf + camRightX * nr;
  const dirZ = camFwdZ * nf + camRightZ * nr;
  const dLen = Math.hypot(dirX, dirZ) || 1;
  return { hasMove: true, dirX: dirX / dLen, dirZ: dirZ / dLen };
}

function registerDummyDamage(
  world: WorldSimState,
  damage: number,
  pushStrength: number,
  dirX: number,
  dirZ: number,
  spinSign: number,
  events: CombatEvent[],
): void {
  const d = world.dummy;
  if (!world.combatActive) {
    world.combatActive = true;
    world.combatTimer = 0;
    world.combatTotalDamage = 0;
  }
  world.combatTotalDamage += damage;
  d.totalDamage += damage;
  d.lastHitDamage = damage;
  d.hitCount += 1;
  d.hitFlash = 1.0;
  d.hp = Math.max(0, d.hp - damage);

  d.velTiltX += dirZ * pushStrength;
  d.velTiltZ -= dirX * pushStrength;
  d.velSpinY += pushStrength * 0.9 * spinSign;

  if (d.hp <= 0) {
    const finalTtk = Math.max(0.1, world.combatTimer);
    const finalDps = world.combatTotalDamage / finalTtk;
    events.push({
      type: 'dummy_defeated',
      damage: world.combatTotalDamage,
      logTag: '[ABATE • TTK]:',
      logMessage: `Alvo derrotado em ${finalTtk.toFixed(2)}s • DPS Médio: ${finalDps.toFixed(1)} • Restaurando HP do Dummy (${d.maxHp}).`,
      x: d.x,
      y: d.y + 3.4,
      z: d.z,
    });
    // Respawn dummy HP cleanly while keeping combat timer visible until next strike or manual reset
    d.hp = d.maxHp;
    world.combatActive = false;
  }
}

function startAction(
  p: PlayerSimState,
  action: 'jump' | 'roll' | 'punch' | 'kick',
  moveDir: { hasMove: boolean; dirX: number; dirZ: number },
  dummy: DummySimState,
  events: CombatEvent[],
): boolean {
  if (action === 'jump') {
    if (p.grounded || p.coyoteTimer > 0) {
      const legJumpMult =
        p.heroId === 'samira' && p.samiraEneFocus === 'legs' ? 1.22 : 1.0;
      p.vy = WORLD_CONSTANTS.JUMP_VELOCITY * legJumpMult;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.action = 'jump';
      p.actionTime = 0;
      p.actionDuration = 0.42;
      p.actionHitApplied = false;
      p.squashX = 0.92;
      p.squashY = 1.1;
      events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
      return true;
    }
    return false;
  }

  if (action === 'roll') {
    const rollCost = Math.round(18 * p.equipmentStaminaDrainMult);
    if (p.stamina < Math.min(rollCost, 28)) return false;
    const legRollMult =
      p.heroId === 'samira' && p.samiraEneFocus === 'legs' ? 1.25 : 1.0;
    p.stamina = Math.max(0, p.stamina - rollCost);
    p.action = 'roll';
    p.actionTime = 0;
    p.actionDuration = WORLD_CONSTANTS.ROLL_DURATION;
    p.actionHitApplied = false;
    p.rollDirX = moveDir.dirX;
    p.rollDirZ = moveDir.dirZ;
    p.yaw = Math.atan2(moveDir.dirX, moveDir.dirZ);
    p.vx = moveDir.dirX * WORLD_CONSTANTS.ROLL_SPEED * legRollMult;
    p.vz = moveDir.dirZ * WORLD_CONSTANTS.ROLL_SPEED * legRollMult;
    p.lastMoveLabel = legRollMult > 1 ? 'Rolamento ENE (Pernas)' : 'Rolamento 360°';
    events.push({
      type: 'roll',
      x: p.x,
      y: p.y,
      z: p.z,
      dirX: moveDir.dirX,
      dirZ: moveDir.dirZ,
    });
    return true;
  }

  const toDummyX = dummy.x - p.x;
  const toDummyZ = dummy.z - p.z;
  const dummyDist = Math.hypot(toDummyX, toDummyZ);
  // Directional combat discipline: NEVER auto-snap 180° behind the player!
  // Only steer facing toward active directional input; otherwise strike straight ahead along p.yaw.
  const alignAttackFacing = () => {
    if (moveDir.hasMove) {
      p.yaw = Math.atan2(moveDir.dirX, moveDir.dirZ);
    }
  };

  if (action === 'punch') {
    if (!p.grounded) {
      return startAction(p, 'kick', moveDir, dummy, events);
    }
    alignAttackFacing();
    const isSecond = p.action === 'punch1' || (p.comboCount > 0 && p.punchStep === 1);
    const nextAction: AttackKind = isSecond ? 'punch2' : 'punch1';
    p.punchStep = isSecond ? 0 : 1;
    p.action = nextAction;
    p.actionTime = 0;
    p.actionDuration = isSecond
      ? WORLD_CONSTANTS.PUNCH2_DURATION
      : WORLD_CONSTANTS.PUNCH1_DURATION;
    p.actionHitApplied = false;
    const lungeSpd = dummyDist > 3.5 && dummyDist < 9.5 ? 12.0 : 7.5;
    p.vx = Math.sin(p.yaw) * lungeSpd;
    p.vz = Math.cos(p.yaw) * lungeSpd;
    p.lastMoveLabel = isSecond ? 'Cruzado de Aço [AD]' : 'Soco Cinético [AD]';
    events.push({
      type: 'swing_punch',
      attackKind: nextAction,
      x: p.x,
      y: p.y + 3.0,
      z: p.z,
      dirX: Math.sin(p.yaw),
      dirZ: Math.cos(p.yaw),
    });
    return true;
  }

  if (action === 'kick') {
    alignAttackFacing();
    const aerial = !p.grounded;
    p.action = aerial ? 'air_kick' : 'kick';
    p.actionTime = 0;
    p.actionDuration = aerial
      ? WORLD_CONSTANTS.AIR_KICK_DURATION
      : WORLD_CONSTANTS.KICK_DURATION;
    p.actionHitApplied = false;
    p.punchStep = 0;
    if (aerial) {
      p.vy = Math.max(p.vy, 7.5);
      p.vx = Math.sin(p.yaw) * 10.5;
      p.vz = Math.cos(p.yaw) * 10.5;
      p.lastMoveLabel = 'Chute Aéreo Giratório';
    } else {
      p.vx = Math.sin(p.yaw) * 8.8;
      p.vz = Math.cos(p.yaw) * 8.8;
      p.lastMoveLabel = 'Chute Alto Giratório';
    }
    events.push({
      type: 'swing_kick',
      attackKind: aerial ? 'air_kick' : 'kick',
      x: p.x,
      y: p.y + 2.65,
      z: p.z,
      dirX: Math.sin(p.yaw),
      dirZ: Math.cos(p.yaw),
    });
    return true;
  }

  return false;
}

function canCancelInto(
  p: PlayerSimState,
  next: 'jump' | 'roll' | 'punch' | 'kick',
): boolean {
  if (
    p.action === 'idle' ||
    p.action === 'run' ||
    p.action === 'brake' ||
    p.action === 'jump' ||
    p.action === 'fall'
  ) {
    return true;
  }
  const progress = p.actionDuration > 0 ? p.actionTime / p.actionDuration : 1;
  if (next === 'roll') {
    if (p.action === 'roll') return progress >= 0.72;
    return progress >= 0.18;
  }
  if (next === 'jump') {
    return progress >= 0.42;
  }
  if (isAttackAction(p.action)) {
    if (next === 'kick' && (p.action === 'punch1' || p.action === 'punch2')) {
      return progress >= 0.34;
    }
    if (next === 'punch' && p.action === 'punch1') return progress >= 0.38;
    if (next === 'punch' && p.action === 'punch2') return progress >= 0.48;
    if (next === 'punch' && p.action === 'kick') return progress >= 0.56;
    if (next === 'kick' && p.action === 'kick') return progress >= 0.62;
    return progress >= 0.65;
  }
  if (p.action === 'roll') return progress >= 0.62;
  return false;
}

function handleAlcyoneSkills(
  world: WorldSimState,
  input: InputFrame,
  events: CombatEvent[],
): void {
  const p = world.player;
  const d = world.dummy;
  const sb = world.sandbox;
  const zeroCd = sb.zeroCdInfiniteEne;

  const toDummyX = d.x - p.x;
  const toDummyZ = d.z - p.z;
  const distUnits = Math.hypot(toDummyX, toDummyZ);
  const distBlocks = unitsToBlocks(distUnits);
  const dirToDummyX = distUnits > 0.001 ? toDummyX / distUnits : Math.sin(p.yaw);
  const dirToDummyZ = distUnits > 0.001 ? toDummyZ / distUnits : Math.cos(p.yaw);

  // [R] MANTO DA CONDENAÇÃO (Tr.): Toggle Assassino AD <-> Colosso AP (+170 kg, +340 HP, 13-Bloco Cape!)
  if (input.skillRPressed && (p.cdR <= 0 || zeroCd)) {
    const prevMaxHp = world.alcyoneStats.maxHp;
    p.transformed = !p.transformed;
    const nextStats = computeAlcyoneStats(
      sb,
      p.transformed,
      p.asStacks,
      p.bloodTrailIntensity,
      p.groundSpeed > 0.5,
    );
    world.alcyoneStats = nextStats;
    const hpDelta = nextStats.maxHp - prevMaxHp;
    p.maxHp = nextStats.maxHp;
    if (p.transformed) {
      p.hp = Math.min(nextStats.maxHp, p.hp + Math.max(0, hpDelta));
      p.transformExpand = Math.max(p.transformExpand, 0.78);
      p.lastMoveLabel = 'Manto da Condenação [Tr. ATIVO]';
      p.cdR = zeroCd ? 0 : 1.5;
    } else {
      p.hp = Math.min(nextStats.maxHp, Math.max(1, p.hp + Math.min(0, hpDelta)));
      p.transformExpand = 0;
      p.lastMoveLabel = 'Forma Assassino AD [Garras]';
      p.cdR = zeroCd ? 0 : 1.5;
    }
    p.action = 'r_transform';
    p.actionTime = 0;
    p.actionDuration = 0.36;
    world.cameraTrauma = Math.min(0.85, world.cameraTrauma + 0.35);

    events.push({
      type: 'alcyone_r_toggle',
      transformed: p.transformed,
      logTag: p.transformed ? '[MANTO DA CONDENAÇÃO • TR.]:' : '[FORMA BASE • AD]:',
      logMessage: p.transformed
        ? `Armadura +170 kg → +340 HP (${nextStats.maxHp} HP) • AR ${nextStats.ar} • MR ${nextStats.mr} • Alcance 8–13 Blocos • Todo dano convertido em AP Crítico!`
        : `Retornou à forma Assassino AD (${nextStats.maxHp} HP • Alcance 6.5–8.5 Blocos).`,
      x: p.x,
      y: p.y + 2.4,
      z: p.z,
    });
  }

  // [W] MURALHA CARMESIM: Spawns towering 6s 3D Crimson Cape Wall behind target blocking escape!
  if (input.skillWPressed && (p.cdW <= 0 || zeroCd)) {
    const eneCost = zeroCd ? 0 : 85;
    if (p.ene >= eneCost) {
      p.ene = Math.max(0, p.ene - eneCost);
      p.cdW = zeroCd ? 0 : 7.5;

      // Place wall 6.2 units behind the dummy along Player -> Dummy axis so it traps target without blocking Alcyone!
      const wallX = Math.max(-10, Math.min(10, d.x + dirToDummyX * 6.2));
      const wallZ = Math.max(WORLD_CONSTANTS.GATE_Z + 6, Math.min(WORLD_CONSTANTS.BRIDGE_START_Z - 6, d.z + dirToDummyZ * 6.2));
      const wallY = groundHeightAt(wallX, wallZ);
      const wallYaw = Math.atan2(dirToDummyX, dirToDummyZ);

      world.crimsonWall.active = true;
      world.crimsonWall.x = wallX;
      world.crimsonWall.y = wallY;
      world.crimsonWall.z = wallZ;
      world.crimsonWall.yaw = wallYaw;
      world.crimsonWall.timer = 6.0;
      world.crimsonWall.maxDuration = 6.0;

      p.lastMoveLabel = 'Muralha Carmesim [T • 6s]';
      world.cameraTrauma = Math.min(0.7, world.cameraTrauma + 0.22);

      events.push({
        type: 'alcyone_w_wall',
        logTag: '[MURALHA CARMESIM • T]:',
        logMessage: 'Ergueu barreira física 3D com a capa carmesim atrás do alvo (bloqueia fuga por 6.0s).',
        x: wallX,
        y: wallY,
        z: wallZ,
        dirX: dirToDummyX,
        dirZ: dirToDummyZ,
      });
    }
  }

  // [Q] PRESAS NA JUGULAR: Up to 15 Blocos (30.0u) — Leap to target (normal) OR Pull target with cape (Tr.)!
  if (input.skillQPressed && (p.cdQ <= 0 || zeroCd) && !p.shadowDash.active) {
    const eneCost = zeroCd ? 0 : 110;
    if (p.ene >= eneCost) {
      if (distBlocks > 15.5) {
        events.push({
          type: 'alcyone_q_leap',
          logTag: '[FORA DE ALCANCE • Q]:',
          logMessage: `Alvo está a ${distBlocks.toFixed(1)} Blocos (máx. 15.0 Blocos para Presas na Jugular). Aproxime-se!`,
          x: p.x,
          y: p.y + 2.2,
          z: p.z,
        });
      } else {
        p.ene = Math.max(0, p.ene - eneCost);
        p.cdQ = zeroCd ? 0 : 6.0;
        p.yaw = Math.atan2(dirToDummyX, dirToDummyZ);
        p.action = 'q_leap';
        p.actionTime = 0;
        p.actionDuration = 0.4;

        const stats = world.alcyoneStats;
        const effectiveZone = sb.forcedZone !== 'auto' ? sb.forcedZone : p.lockedOn ? p.lockResolvedZone : 'auto';
        const hit = computeAlcyoneHit(
          'q',
          stats,
          sb.dummyAr,
          sb.dummyMr,
          effectiveZone,
          nextDeterministicRoll(world),
          p.hp,
        );
        const debuff = applyAnatomicalDebuffToDummy(world, hit.zone.id, nextDeterministicRoll(world));

        if (p.transformed) {
          // Colossal Cape Pull: drags target toward Alcyone!
          const pullDist = Math.max(4.5, Math.min(distUnits - 3.6, 12.0));
          const pulledX = Math.max(-13.5, Math.min(13.5, d.x - dirToDummyX * pullDist));
          const pulledZ = Math.max(WORLD_CONSTANTS.GATE_Z + 8, Math.min(WORLD_CONSTANTS.BRIDGE_START_Z - 6, d.z - dirToDummyZ * pullDist));
          d.pullTimer = 0.24;
          d.pullTargetX = pulledX;
          d.pullTargetZ = pulledZ;
          p.lastMoveLabel = 'Presas na Jugular [Puxão Tr.]';
        } else {
          // Normal form: Instant predator leap right to the target!
          const destX = d.x - dirToDummyX * 3.2;
          const destZ = d.z - dirToDummyZ * 3.2;
          const safe = resolveWorldCollisions(destX, destZ, d.x, d.z, world.crimsonWall);
          p.x = safe.x;
          p.z = safe.z;
          p.y = groundHeightAt(p.x, p.z);
          p.vx = 0;
          p.vz = 0;
          p.lastMoveLabel = 'Presas na Jugular [Salto 15B]';
        }

        // Apply Bleed (Sangramento) + visible 3D Red Blood Trail for 10 seconds!
        d.bleedTimer = 10.0;
        p.lastZoneLabel = hit.zone.label;
        p.comboCount += 1;
        p.comboTimer = p.comboWindow;
        if (hit.healAmount > 0) {
          p.hp = Math.min(p.maxHp, p.hp + hit.healAmount);
        }

        registerDummyDamage(world, hit.finalDamage, 13.5, dirToDummyX, dirToDummyZ, 1, events);
        world.hitstopTimer = 0.05;
        world.cameraTrauma = Math.min(0.85, world.cameraTrauma + 0.36);

        events.push({
          type: p.transformed ? 'alcyone_q_pull' : 'alcyone_q_leap',
          damage: hit.finalDamage,
          damageType: hit.damageType,
          healAmount: hit.healAmount,
          zoneLabel: hit.zone.label,
          zoneId: hit.zone.id,
          stunned: debuff.stunned,
          logTag: hit.logTag,
          logMessage: `${hit.logMessage} Sangramento + Rastro de Sangue 3D aplicados (10s).${debuff.note ? ` • ${debuff.note}` : ''}`,
          x: d.x,
          y: d.y + 3.0,
          z: d.z,
          dirX: dirToDummyX,
          dirZ: dirToDummyZ,
          comboCount: p.comboCount,
        });
        if (hit.healAmount > 0) {
          events.push({
            type: 'alcyone_heal',
            healAmount: hit.healAmount,
            x: p.x,
            y: p.y + 3.6,
            z: p.z,
          });
        }
        return;
      }
    }
  }

  // [E] AVANÇO DAS SOMBRAS: Curved arc dash slicing flank (10+40% AD) -> teleports/arrives EXACTLY BEHIND dummy's back for finisher!
  if (input.skillEPressed && (p.cdE <= 0 || zeroCd) && !p.shadowDash.active) {
    const eneCost = zeroCd ? 0 : 120;
    if (p.ene >= eneCost) {
      if (distBlocks > 18.0) {
        events.push({
          type: 'alcyone_e_dash',
          logTag: '[FORA DE ALCANCE • E]:',
          logMessage: `Alvo a ${distBlocks.toFixed(1)} Blocos (máx. 18.0 Blocos para Avanço das Sombras).`,
          x: p.x,
          y: p.y + 2.2,
          z: p.z,
        });
      } else {
        p.ene = Math.max(0, p.ene - eneCost);
        p.cdE = zeroCd ? 0 : 8.0;

        // Destination: EXACTLY BEHIND the dummy's back (opposite dummy's facingYaw / beyond dummy from player)
        const behindDist = 3.4;
        const backX = d.x + dirToDummyX * behindDist;
        const backZ = d.z + dirToDummyZ * behindDist;
        const safeEnd = resolveWorldCollisions(backX, backZ, d.x, d.z);

        // Curved lateral arc control point sweeping around dummy's right flank!
        const perpX = -dirToDummyZ;
        const perpZ = dirToDummyX;
        const midX = (p.x + safeEnd.x) * 0.5 + perpX * Math.max(4.5, distUnits * 0.42);
        const midZ = (p.z + safeEnd.z) * 0.5 + perpZ * Math.max(4.5, distUnits * 0.42);

        p.shadowDash = {
          active: true,
          elapsed: 0,
          duration: 0.34,
          startX: p.x,
          startZ: p.z,
          ctrlX: Math.max(-14.5, Math.min(14.5, midX)),
          ctrlZ: Math.max(WORLD_CONSTANTS.GATE_Z + 4, Math.min(WORLD_CONSTANTS.BRIDGE_START_Z - 4, midZ)),
          endX: safeEnd.x,
          endZ: safeEnd.z,
          flankHitApplied: false,
          backstabApplied: false,
        };
        p.action = 'e_shadow_dash';
        p.actionTime = 0;
        p.actionDuration = 0.58;
        p.lastMoveLabel = 'Avanço das Sombras [E]';

        events.push({
          type: 'alcyone_e_dash',
          x: p.x,
          y: p.y + 2.0,
          z: p.z,
          dirX: dirToDummyX,
          dirZ: dirToDummyZ,
        });
        return;
      }
    }
  }

  // [J / Left Click] AA: Garras (6.5–8.5 Blocos) or Chicote da Capa em Tr. (8–13 Blocos)!
  if ((input.punchPressed || input.kickPressed) && p.aaCooldown <= 0 && !p.shadowDash.active) {
    const stats = world.alcyoneStats;
    const attackInterval = Math.max(0.24, 0.58 / Math.max(0.5, stats.asTotal));
    p.aaCooldown = attackInterval;
    p.action = 'aa_claw';
    p.actionTime = 0;
    p.actionDuration = Math.min(0.36, attackInterval * 0.85);
    p.punchStep = p.punchStep === 0 ? 1 : 0;

    const maxRangeUnits = blocksToUnits(stats.rangeMaxBlocks) + WORLD_CONSTANTS.DUMMY_RADIUS;
    if (p.lockedOn) {
      p.yaw = Math.atan2(p.lockTargetX - p.x, p.lockTargetZ - p.z);
    }
    const cone = checkFrontalAttackCone(p.x, p.z, p.yaw, d.x, d.z, maxRangeUnits, 0.35);

    p.lastMoveLabel = stats.transformed
      ? `Chicote da Capa [${stats.rangeMaxBlocks}B • AP Crit]`
      : `Garras de Alcyone [${stats.rangeMaxBlocks}B • +${stats.asBonusPct}% AS]`;

    if (cone.inCone) {
      // Stack +4% AS per AA up to +16% (4 stacks)
      p.asStacks = Math.min(4, p.asStacks + 1);
      const updatedStats = computeAlcyoneStats(
        sb,
        p.transformed,
        p.asStacks,
        p.bloodTrailIntensity,
        p.groundSpeed > 0.5,
      );
      world.alcyoneStats = updatedStats;

      const effectiveZone = sb.forcedZone !== 'auto' ? sb.forcedZone : p.lockedOn ? p.lockResolvedZone : 'auto';
      const hit = computeAlcyoneHit(
        'aa',
        updatedStats,
        sb.dummyAr,
        sb.dummyMr,
        effectiveZone,
        nextDeterministicRoll(world),
        p.hp,
      );
      const debuff = applyAnatomicalDebuffToDummy(world, hit.zone.id, nextDeterministicRoll(world));
      p.lastZoneLabel = hit.zone.label;
      p.comboCount += 1;
      p.comboStacks = Math.min(p.maxStacks, p.comboStacks + 1);
      p.comboTimer = p.comboWindow;
      if (hit.healAmount > 0) {
        p.hp = Math.min(p.maxHp, p.hp + hit.healAmount);
      }

      registerDummyDamage(
        world,
        hit.finalDamage,
        p.transformed ? 12.5 : 8.5,
        dirToDummyX,
        dirToDummyZ,
        p.punchStep === 0 ? 1 : -1,
        events,
      );
      world.hitstopTimer = 0.05;
      world.cameraTrauma = Math.min(0.75, world.cameraTrauma + (p.transformed ? 0.32 : 0.22));

      events.push({
        type: 'alcyone_aa',
        damage: hit.finalDamage,
        damageType: hit.damageType,
        healAmount: hit.healAmount,
        zoneLabel: hit.zone.label,
        zoneId: hit.zone.id,
        stunned: debuff.stunned,
        logTag: hit.logTag,
        logMessage: `${hit.logMessage} [AS +${updatedStats.asBonusPct}%]${debuff.note ? ` • ${debuff.note}` : ''}`,
        x: d.x - dirToDummyX * 0.7,
        y: d.y + 3.0,
        z: d.z - dirToDummyZ * 0.7,
        dirX: dirToDummyX,
        dirZ: dirToDummyZ,
        comboCount: p.comboCount,
        stacks: p.asStacks,
      });
      if (hit.healAmount > 0) {
        events.push({
          type: 'alcyone_heal',
          healAmount: hit.healAmount,
          x: p.x,
          y: p.y + 3.5,
          z: p.z,
        });
      }
    } else {
      // Swing in air (still spawns claw/cape VFX!)
      events.push({
        type: 'alcyone_aa',
        damage: 0,
        damageType: p.transformed ? 'AP_CRIT' : 'AD',
        logTag: '[ALCANCE AA]:',
        logMessage: `Alvo a ${distBlocks.toFixed(1)} Blocos (Alcance atual: ${stats.rangeMinBlocks}–${stats.rangeMaxBlocks} Blocos).`,
        x: p.x + Math.sin(p.yaw) * 4.5,
        y: p.y + 2.8,
        z: p.z + Math.cos(p.yaw) * 4.5,
        dirX: Math.sin(p.yaw),
        dirZ: Math.cos(p.yaw),
      });
    }
  }
}

export function stepWorldSimulation(
  world: WorldSimState,
  input: InputFrame,
  cameraYaw: number,
  rawDt: number,
): CombatEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: CombatEvent[] = [];

  world.cameraTrauma = Math.max(0, world.cameraTrauma - dt * 2.1);
  world.dummy.hitFlash = Math.max(0, world.dummy.hitFlash - dt * 6.5);

  if (world.hitstopTimer > 0) {
    const urgentInput =
      input.skillQPressed ||
      input.skillWPressed ||
      input.skillEPressed ||
      input.skillRPressed ||
      input.rollPressed ||
      input.shieldPressed;
    if (urgentInput) {
      world.hitstopTimer = 0;
    } else {
      world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
      return events;
    }
  }

  world.time += dt;
  const p = world.player;
  const d = world.dummy;
  const sb = world.sandbox;

  if (world.combatActive) {
    world.combatTimer += dt;
  }

  // Cooldowns & Transformation cape interpolation
  p.cdQ = Math.max(0, p.cdQ - dt);
  p.cdW = Math.max(0, p.cdW - dt);
  p.cdE = Math.max(0, p.cdE - dt);
  p.cdR = Math.max(0, p.cdR - dt);
  p.aaCooldown = Math.max(0, p.aaCooldown - dt);
  p.transformExpand = damp(p.transformExpand, p.transformed ? 1 : 0, 7.5, dt);

  if (sb.zeroCdInfiniteEne) {
    p.cdQ = 0;
    p.cdW = 0;
    p.cdE = 0;
    p.cdR = 0;
    p.ene = p.maxEne;
  } else {
    p.ene = Math.min(p.maxEne, p.ene + 24 * dt);
  }

  // Crimson Wall 6-second timer
  if (world.crimsonWall.active) {
    world.crimsonWall.timer = Math.max(0, world.crimsonWall.timer - dt);
    if (world.crimsonWall.timer <= 0) {
      world.crimsonWall.active = false;
    }
  }

  // Dummy smooth pull motion from [Q] Tr. Cape Pull
  if (d.pullTimer > 0) {
    d.pullTimer = Math.max(0, d.pullTimer - dt);
    const k = 1 - Math.exp(-16 * dt);
    d.x += (d.pullTargetX - d.x) * k;
    d.z += (d.pullTargetZ - d.z) * k;
    d.y = groundHeightAt(d.x, d.z);
  }

  // Sangramento (Bleed) + Blood Trail Hunter MS scaling (+6% to +20% MS)
  if (sb.forceBleedTrail) {
    d.bleedTimer = Math.max(d.bleedTimer, 6.0);
  } else if (d.bleedTimer > 0) {
    d.bleedTimer = Math.max(0, d.bleedTimer - dt);
  }

  const distToDummy = Math.hypot(d.x - p.x, d.z - p.z);
  const bleedActive = d.bleedTimer > 0;
  if (bleedActive) {
    // Trail intensity scales smoothly up to 1.0 as Alcyone runs along the blood trail toward the bleeding target
    const proximityBoost = Math.max(0.15, Math.min(1, 1 - unitsToBlocks(distToDummy) / 28));
    const targetTrail = p.groundSpeed > 0.6 ? Math.min(1, 0.45 + proximityBoost * 0.55) : 0.25;
    p.bloodTrailIntensity = damp(p.bloodTrailIntensity, targetTrail, 6, dt);

    // Subtle Bleed DoT tick every 1.0s
    d.bleedTickAccum += dt;
    if (d.bleedTickAccum >= 1.0) {
      d.bleedTickAccum -= 1.0;
      const bleedDmg = Math.max(2, Math.round(6 + world.alcyoneStats.effectiveAp * 0.2));
      d.hp = Math.max(1, d.hp - bleedDmg);
      d.hitFlash = Math.max(d.hitFlash, 0.35);
    }
  } else {
    p.bloodTrailIntensity = damp(p.bloodTrailIntensity, 0, 5, dt);
    d.bleedTickAccum = 0;
  }

  // v5.2 Dummy anatomical debuff timers & acoustic distraction response (18-Block thrown stone wave)
  d.asDebuffTimer = Math.max(0, d.asDebuffTimer - dt);
  d.msDebuffTimer = Math.max(0, d.msDebuffTimer - dt);
  d.stunTimer = Math.max(0, d.stunTimer - dt);
  if (d.distractTimer > 0 && d.stunTimer <= 0) {
    d.distractTimer = Math.max(0, d.distractTimer - dt);
    const toSoundX = d.distractTargetX - d.x;
    const toSoundZ = d.distractTargetZ - d.z;
    const sDist = Math.hypot(toSoundX, toSoundZ);
    if (sDist > 1.8) {
      const targetYaw = Math.atan2(toSoundX, toSoundZ);
      d.facingYaw += normalizeAngle(targetYaw - d.facingYaw) * (1 - Math.exp(-5.0 * dt));
      const msFactor = d.msDebuffTimer > 0 ? 0.7 : 1.0;
      const drift = Math.min(sDist - 1.5, 2.2 * msFactor * dt);
      const nx = Math.max(-13.5, Math.min(13.5, d.x + (toSoundX / sDist) * drift));
      const nz = Math.max(WORLD_CONSTANTS.GATE_Z + 8, Math.min(WORLD_CONSTANTS.BRIDGE_START_Z - 6, d.z + (toSoundZ / sDist) * drift));
      d.x = nx;
      d.z = nz;
      d.y = groundHeightAt(d.x, d.z);
    }
  }

  // Update Lock-On effective anatomical zone (auto-switches to COSTAS when attacker flanks behind target!)
  if (p.lockedOn) {
    const resolved = resolveEffectiveLockZone(
      p.lockSelectedZone,
      p.x,
      p.z,
      p.lockTargetX,
      p.lockTargetZ,
      d.facingYaw,
    );
    p.lockResolvedZone = resolved.zone;
    p.lockBehind = resolved.isBehind;
  } else {
    p.lockBehind = false;
  }

  // Sample live hydrography at player position (River, Lake, Swamp -15% MS, Coastal Sea, Swimming depth)
  const onDryNow = isOnDryStructure(p.x, p.z);
  const hydroNow = getHydrologyAt(p.x, p.z);
  p.waterDepth = onDryNow ? 0 : hydroNow.waterDepth;
  p.inSwamp = !onDryNow && hydroNow.isSwamp;
  if (p.inSwamp || p.waterDepth > 0.04 || p.isSwimming) {
    p.wetFootStepsLeft = 12;
  }

  // Recompute Alcyone's 15 live attributes every frame (includes 1% MS = +2% AD while moving, Equipment Load & Swamp -15% MS slow!)
  const isMovingNow = p.groundSpeed > 0.6;
  world.alcyoneStats = computeAlcyoneStats(
    sb,
    p.transformed,
    p.asStacks,
    p.bloodTrailIntensity,
    isMovingNow,
  );
  world.alcyoneStats.ar += p.equipmentArBonus;
  world.alcyoneStats.mr += p.equipmentMrBonus;
  world.alcyoneStats.effectiveAd = Math.round((world.alcyoneStats.effectiveAd + p.equipmentAdBonus * 0.5) * 10) / 10;
  world.alcyoneStats.msPct = Math.round(world.alcyoneStats.msPct * p.equipmentMsMult);
  if (p.inSwamp) {
    world.alcyoneStats.msPct = Math.round(world.alcyoneStats.msPct * SWAMP_MS_MULTIPLIER);
  }

  // Passive HP Regen: Alcyone (0.8%/s) & Samira Rãs Negras (1.2%/s normal, 3x = 3.6%/s in shadows/darkness!)
  if (p.heroId === 'alcyone' && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (world.alcyoneStats.hpRegenPctPerSec / 100) * dt);
  }
  if (p.heroId === 'samira') {
    const samiraPassive = computeSamiraPassiveBonuses(Boolean(input.isInDarkness), p.samiraFriccaoStacks);
    p.samiraShadowRegenActive = Boolean(input.isInDarkness);
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.012 * samiraPassive.hpRegenMultiplier * dt);
    }
    p.samiraCdDance = Math.max(0, p.samiraCdDance - dt);
    p.samiraCdPontoFinal = Math.max(0, p.samiraCdPontoFinal - dt);
    p.ene = Math.min(p.maxEne, p.ene + 12 * dt);

    const eneMult = input.eneCostMultiplier ?? 1.0;

    // [Q / 1] Deslocar ENE & Tatuagens Dinâmicas (Pernas -> Braços -> Olhos)
    if (input.samiraEneShiftPressed) {
      p.samiraEneFocus = cycleSamiraEneFocus(p.samiraEneFocus);
      const spec = SAMIRA_ENE_FOCUS_SPECS[p.samiraEneFocus];
      p.lastMoveLabel = `${spec.label} [Tatuagens]`;
      events.push({
        type: 'samira_ene_shift',
        logTag: '[DESLOCAR ENE]:',
        logMessage: `${spec.label} ativo — ${spec.summary}`,
        x: p.x,
        y: p.y + 2.6,
        z: p.z,
      });
    }

    // [E / 2] Passos da Dança (Polvo do Pacífico vs. Polvo do Atlântico)
    if (input.samiraDancePressed && p.samiraCdDance <= 0) {
      const danceCost = sb.zeroCdInfiniteEne ? 0 : Math.round(16 * eneMult);
      if (p.ene >= danceCost) {
        p.ene = Math.max(0, p.ene - danceCost);
        p.samiraCdDance = sb.zeroCdInfiniteEne ? 0 : 2.8;
        const moving = Math.hypot(input.moveForward, input.moveRight) > 0.15;
        const stepMode = chooseSamiraDanceStep(moving, p.samiraDanceMode);
        p.samiraDanceMode = stepMode;
        p.action = 'samira_dance';
        p.actionTime = 0;
        p.actionDuration = stepMode === 'pacific' ? 0.34 : 0.44;
        p.actionHitApplied = true;
        const focusSpec = SAMIRA_ENE_FOCUS_SPECS[p.samiraEneFocus];
        const fwdX = Math.sin(p.yaw);
        const fwdZ = Math.cos(p.yaw);

        if (stepMode === 'pacific') {
          // Polvo do Pacífico: fluid circular side-evade + swift slash
          const sideX = Math.cos(p.yaw);
          const sideZ = -Math.sin(p.yaw);
          p.vx = (fwdX * 9.5 + sideX * 12.5) * focusSpec.jumpRollMultiplier;
          p.vz = (fwdZ * 9.5 + sideZ * 12.5) * focusSpec.jumpRollMultiplier;
          p.lastMoveLabel = 'A Dança: Polvo do Pacífico [Esquiva]';
        } else {
          // Polvo do Atlântico: firm double-foot stomp unleashing 9-Block (18.9u) shockwave!
          p.vx = fwdX * 4.2;
          p.vz = fwdZ * 4.2;
          p.lastMoveLabel = 'A Dança: Polvo do Atlântico [9B Onda]';
        }

        const danceRange = stepMode === 'atlantic' ? SAMIRA_ATLANTIC_RANGE_UNITS : 7.8;
        const cone = checkFrontalAttackCone(p.x, p.z, p.yaw, d.x, d.z, danceRange + WORLD_CONSTANTS.DUMMY_RADIUS, 0.25);
        let dmg = 0;
        if (cone.inCone) {
          const base = (stepMode === 'atlantic' ? 92 : 74) + p.equipmentAdBonus * 0.7;
          const raw = base * focusSpec.adMultiplier * samiraPassive.friccaoAdMultiplier;
          dmg = Math.max(1, Math.round(applyDefenseMitigation(raw, sb.dummyAr * (1 - focusSpec.guardBreakBonus))));
          registerDummyDamage(world, dmg, stepMode === 'atlantic' ? 16 : 10, fwdX, fwdZ, 1, events);
          p.comboCount += 1;
          p.comboStacks = Math.min(p.maxStacks, p.comboStacks + 1);
          p.comboTimer = p.comboWindow;
          world.hitstopTimer = 0.05;
        }
        world.cameraTrauma = Math.min(0.8, world.cameraTrauma + (stepMode === 'atlantic' ? 0.34 : 0.18));
        events.push({
          type: 'samira_dance',
          samiraDanceMode: stepMode,
          damage: dmg > 0 ? dmg : undefined,
          damageType: stepMode === 'atlantic' ? 'MIXED' : 'AD',
          logTag: stepMode === 'atlantic' ? '[A DANÇA • ATLÂNTICO]:' : '[A DANÇA • PACÍFICO]:',
          logMessage:
            stepMode === 'atlantic'
              ? `Passo duplo firme liberou onda de choque de 9 Blocos${dmg > 0 ? ` (${dmg} dano).` : ' (nenhum alvo no cone frontal).'}`
              : `Arraste circular veloz com corte lateral${dmg > 0 ? ` (${dmg} dano).` : '.'}`,
          x: p.x + fwdX * (stepMode === 'atlantic' ? 3.5 : 1.8),
          y: p.y + 1.2,
          z: p.z + fwdZ * (stepMode === 'atlantic' ? 3.5 : 1.8),
          dirX: fwdX,
          dirZ: fwdZ,
        });
      }
    }

    // [R / 3] Ponto Final: Disparo Arcano por Impulso Vetorial (14 Blocos = 29.4u)
    if (input.samiraPontoFinalPressed && p.samiraCdPontoFinal <= 0) {
      const pfCost = sb.zeroCdInfiniteEne ? 0 : Math.round(28 * eneMult);
      if (p.ene >= pfCost) {
        p.ene = Math.max(0, p.ene - pfCost);
        p.samiraCdPontoFinal = sb.zeroCdInfiniteEne ? 0 : 5.5;
        p.action = 'samira_ponto_final';
        p.actionTime = 0;
        p.actionDuration = 0.48;
        p.actionHitApplied = true;
        if (p.lockedOn) {
          p.yaw = Math.atan2(p.lockTargetX - p.x, p.lockTargetZ - p.z);
        }
        const fwdX = Math.sin(p.yaw);
        const fwdZ = Math.cos(p.yaw);
        p.vx = -fwdX * 5.2; // Physical recoil from arcane capsule impulse!
        p.vz = -fwdZ * 5.2;
        p.lastMoveLabel = 'Ponto Final [Impulso Vetorial • 14B]';

        const cone = checkFrontalAttackCone(
          p.x,
          p.z,
          p.yaw,
          d.x,
          d.z,
          SAMIRA_PONTO_FINAL_RANGE_UNITS + WORLD_CONSTANTS.DUMMY_RADIUS,
          0.45,
        );
        let dmg = 0;
        if (cone.inCone) {
          const base = 138 + p.equipmentAdBonus * 0.5;
          const raw = base * samiraPassive.friccaoAdMultiplier * (p.samiraEneFocus === 'arms' ? 1.18 : 1.0);
          dmg = Math.max(1, Math.round(applyDefenseMitigation(raw, sb.dummyMr)));
          registerDummyDamage(world, dmg, 19.5, fwdX, fwdZ, 1, events);
          p.comboCount += 1;
          p.comboStacks = Math.min(p.maxStacks, p.comboStacks + 2);
          p.comboTimer = p.comboWindow;
          world.hitstopTimer = 0.06;
        }
        world.cameraTrauma = Math.min(0.9, world.cameraTrauma + 0.42);
        events.push({
          type: 'samira_ponto_final',
          damage: dmg > 0 ? dmg : undefined,
          damageType: 'AP_CRIT',
          logTag: '[PONTO FINAL • 14B]:',
          logMessage: `Cápsula arcana disparada por Impulso Vetorial até 14 Blocos${dmg > 0 ? ` — detonou causando ${dmg} AP!` : '.'}`,
          x: p.x + fwdX * 1.6,
          y: p.y + 3.0,
          z: p.z + fwdZ * 1.6,
          dirX: fwdX,
          dirZ: fwdZ,
        });
      }
    }
  }

  // Sandbox Cheat: Dummy Counter-Attack (paused during Head Stun, slowed -25% during Arms AS Debuff!)
  if (sb.dummyCounterAttack && distToDummy < blocksToUnits(16) && d.stunTimer <= 0) {
    const asRate = d.asDebuffTimer > 0 ? 0.75 : 1.0;
    if (d.counterTelegraph > 0) {
      d.counterTelegraph += (dt * asRate) / 0.6;
      if (d.counterTelegraph >= 1.0) {
        d.counterTelegraph = 0;
        d.counterCooldown = 2.6;
        // Alternate physical/spiritual counter damage mitigated by real player AR & MR + equipped armor!
        const rawPhys = 52;
        const rawMag = 32;
        const playerAr = (p.heroId === 'alcyone' ? world.alcyoneStats.ar : 18 + p.equipmentArBonus);
        const playerMr = (p.heroId === 'alcyone' ? world.alcyoneStats.mr : 16 + p.equipmentMrBonus);
        const dmgTaken = Math.max(
          4,
          Math.round(
            applyDefenseMitigation(rawPhys, playerAr) + applyDefenseMitigation(rawMag, playerMr),
          ),
        );
        const hadStacks = p.asStacks;
        p.asStacks = 0; // Canonical rule: taking damage resets Alcyone's +16% AS bonus back to 0%!
        if (p.heroId === 'samira') {
          p.samiraFriccaoStacks = Math.min(SAMIRA_MAX_FRICCAO_STACKS, p.samiraFriccaoStacks + 1);
        }
        p.hp = Math.max(15, p.hp - dmgTaken);
        world.cameraTrauma = Math.min(0.7, world.cameraTrauma + 0.25);

        events.push({
          type: 'dummy_counter_hit',
          damage: dmgTaken,
          logTag: '[CONTRA-ATAQUE ALVO]:',
          logMessage: `Dummy golpeou causando ${dmgTaken} dano (mitigado por AR ${playerAr}/MR ${playerMr})${
            p.heroId === 'samira'
              ? ` • Fricção Samira: ${p.samiraFriccaoStacks}x (+${p.samiraFriccaoStacks * 4}% Força/Vigor)!`
              : hadStacks > 0
                ? ` • Stacks de AS (+${hadStacks * 4}%) RESETADOS para 0%!`
                : '.'
          }`,
          x: p.x,
          y: p.y + 3.2,
          z: p.z,
        });
      }
    } else {
      d.counterCooldown -= dt * asRate;
      if (d.counterCooldown <= 0) {
        d.counterTelegraph = 0.01;
      }
    }
  } else {
    d.counterTelegraph = 0;
  }

  // --- ALCYONE [E] CURVED SHADOW DASH & BACKSTAB FINISHER ---
  if (p.heroId === 'alcyone' && p.shadowDash.active) {
    const sd = p.shadowDash;
    sd.elapsed += dt;
    const t = Math.min(1, sd.elapsed / sd.duration);
    const inv = 1 - t;
    // Quadratic Bezier curved flank path around target!
    const bx = inv * inv * sd.startX + 2 * inv * t * sd.ctrlX + t * t * sd.endX;
    const bz = inv * inv * sd.startZ + 2 * inv * t * sd.ctrlZ + t * t * sd.endZ;
    p.x = bx;
    p.z = bz;
    p.y = groundHeightAt(p.x, p.z);
    p.yaw = Math.atan2(d.x - p.x, d.z - p.z);
    p.groundSpeed = WORLD_CONSTANTS.RUN_SPEED * 2.2;
    p.speedNorm = 1;

    // Mid-dash Flank Slash (10 AD + 40% AD)
    if (!sd.flankHitApplied && t >= 0.45) {
      sd.flankHitApplied = true;
      const flankHit = computeAlcyoneHit(
        'e_flank',
        world.alcyoneStats,
        sb.dummyAr,
        sb.dummyMr,
        sb.forcedZone,
        nextDeterministicRoll(world),
        p.hp,
      );
      const dx = d.x - p.x;
      const dz = d.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      registerDummyDamage(world, flankHit.finalDamage, 8.0, dx / l, dz / l, 1, events);
      events.push({
        type: 'alcyone_e_dash',
        damage: flankHit.finalDamage,
        damageType: flankHit.damageType,
        zoneLabel: flankHit.zone.label,
        logTag: flankHit.logTag,
        logMessage: flankHit.logMessage,
        x: d.x,
        y: d.y + 2.6,
        z: d.z,
      });
    }

    // Arrival EXACTLY BEHIND target's back -> Backstab Finisher (22 AD + 70% AD + 12 AP + 80% AP)!
    if (t >= 1 && !sd.backstabApplied) {
      sd.backstabApplied = true;
      sd.active = false;
      p.action = 'e_backstab';
      p.actionTime = 0;
      p.actionDuration = 0.34;
      p.vx = 0;
      p.vz = 0;
      p.yaw = Math.atan2(d.x - p.x, d.z - p.z);

      const backHit = computeAlcyoneHit(
        'e_backstab',
        world.alcyoneStats,
        sb.dummyAr,
        sb.dummyMr,
        sb.forcedZone,
        nextDeterministicRoll(world),
        p.hp,
      );
      p.lastZoneLabel = backHit.zone.label;
      p.lastMoveLabel = 'Avanço das Sombras [Costas]';
      p.comboCount += 1;
      p.comboTimer = p.comboWindow;

      const dx = d.x - p.x;
      const dz = d.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      registerDummyDamage(world, backHit.finalDamage, 15.0, dx / l, dz / l, -1, events);
      world.hitstopTimer = 0.05;
      world.cameraTrauma = Math.min(0.9, world.cameraTrauma + 0.38);

      events.push({
        type: 'alcyone_e_backstab',
        damage: backHit.finalDamage,
        damageType: backHit.damageType,
        zoneLabel: backHit.zone.label,
        logTag: backHit.logTag,
        logMessage: `Teleporte nas Costas do alvo! ${backHit.logMessage}`,
        x: d.x,
        y: d.y + 3.2,
        z: d.z,
        dirX: dx / l,
        dirZ: dz / l,
        comboCount: p.comboCount,
      });
    }
  } else if (p.heroId === 'alcyone') {
    handleAlcyoneSkills(world, input, events);
  }

  // --- SAMIRA RUNIC SHIELD (Escudo ENE [E]) — active only when Samira is selected ---
  if (p.heroId === 'samira') {
    if (input.shieldPressed) {
      if (p.shieldActive) {
        p.shieldActive = false;
        events.push({ type: 'shield_close', x: p.x, y: p.y + 2.4, z: p.z });
      } else if (p.shieldEnergy >= 18) {
        p.shieldActive = true;
        p.shieldExpand = Math.max(p.shieldExpand, 0.55);
        p.lastMoveLabel = 'Domo Rúnico [ENE]';
        world.nextDeflectTimer = 0.75;
        events.push({ type: 'shield_open', x: p.x, y: p.y + 2.4, z: p.z });
      }
    }

    if (p.shieldActive) {
      p.shieldExpand = Math.min(1, p.shieldExpand + dt * 6.0);
      p.shieldEnergy = Math.max(0, p.shieldEnergy - 5.5 * dt);
      if (p.shieldEnergy <= 0.1) {
        p.shieldActive = false;
        events.push({ type: 'shield_close', x: p.x, y: p.y + 2.4, z: p.z });
      }
      world.nextDeflectTimer -= dt;
      if (world.nextDeflectTimer <= 0 && p.shieldExpand > 0.72) {
        world.nextDeflectTimer = 1.65;
        p.shieldPulseTimer = 1.0;
        const angle = world.time * 1.9 + 0.8;
        const hitDirX = Math.cos(angle);
        const hitDirZ = Math.sin(angle);
        world.cameraTrauma = Math.min(0.6, world.cameraTrauma + 0.16);
        const r = WORLD_CONSTANTS.SHIELD_RADIUS * 0.96;
        events.push({
          type: 'shield_deflect',
          x: p.x + hitDirX * r,
          y: p.y + 2.75 + Math.sin(angle * 1.7) * 0.75,
          z: p.z + hitDirZ * r,
          dirX: hitDirX,
          dirZ: hitDirZ,
        });
      }
    } else {
      p.shieldExpand = Math.max(0, p.shieldExpand - dt * 4.8);
      p.shieldEnergy = Math.min(100, p.shieldEnergy + 14 * dt);
    }
    p.shieldPulseTimer = Math.max(0, p.shieldPulseTimer - dt * 2.4);
  } else {
    p.shieldActive = false;
    p.shieldExpand = Math.max(0, p.shieldExpand - dt * 6.0);
  }

  // Input buffering for movement/jump/roll (and Samira's punch/kick)
  if (!p.shadowDash.active) {
    if (input.rollPressed) {
      p.bufferedAction = 'roll';
      p.bufferTimer = WORLD_CONSTANTS.BUFFER_WINDOW;
    } else if (p.heroId === 'samira' && input.kickPressed) {
      p.bufferedAction = 'kick';
      p.bufferTimer = WORLD_CONSTANTS.BUFFER_WINDOW;
    } else if (p.heroId === 'samira' && input.punchPressed) {
      p.bufferedAction = 'punch';
      p.bufferTimer = WORLD_CONSTANTS.BUFFER_WINDOW;
    } else if (input.jumpPressed) {
      p.bufferedAction = 'jump';
      p.bufferTimer = WORLD_CONSTANTS.BUFFER_WINDOW;
    } else if (p.bufferTimer > 0) {
      p.bufferTimer = Math.max(0, p.bufferTimer - dt);
      if (p.bufferTimer === 0) p.bufferedAction = null;
    }
  }

  const lockMove = p.lockedOn
    ? computeLockOnMovement(
        input.moveForward,
        input.moveRight,
        p.x,
        p.z,
        p.lockTargetX,
        p.lockTargetZ,
      )
    : null;
  const moveDir = lockMove
    ? { hasMove: lockMove.hasMove, dirX: lockMove.dirX, dirZ: lockMove.dirZ }
    : getMoveDirection(input, cameraYaw, p.yaw);

  if (!p.shadowDash.active && p.bufferedAction && canCancelInto(p, p.bufferedAction)) {
    const started = startAction(p, p.bufferedAction, moveDir, d, events);
    if (started) {
      p.bufferedAction = null;
      p.bufferTimer = 0;
    }
  }

  const prevVx = p.vx;
  const prevVz = p.vz;
  const prevYaw = p.yaw;

  if (!p.shadowDash.active) {
    // Check automatic entry / exit for 3D Swimming (chest-deep trigger: rawY < WATER_LEVEL - 2.6)
    const canSwimHere = !onDryNow && hydroNow.rawY < WATER_LEVEL - SWIM_DEPTH_THRESHOLD;
    const mustExitSwim = onDryNow || hydroNow.rawY >= WATER_LEVEL - SWIM_EXIT_DEPTH_THRESHOLD;
    if (!p.isSwimming && canSwimHere) {
      p.isSwimming = true;
      p.grounded = false;
      p.action = 'swim';
      p.actionTime = 0;
      p.actionDuration = 0;
      p.bufferedAction = null;
      p.brakingTimer = 0;
      p.vy = 0;
      events.push({
        type: 'water_ripple',
        x: p.x,
        y: WATER_LEVEL,
        z: p.z,
        rippleScale: 1.45,
      });
      events.push({
        type: 'swim_stroke',
        x: p.x,
        y: WATER_LEVEL,
        z: p.z,
        swimMoving: true,
      });
    } else if (p.isSwimming && mustExitSwim) {
      p.isSwimming = false;
      p.grounded = true;
      p.vy = 0;
      p.y = groundHeightAt(p.x, p.z);
      p.action = moveDir.hasMove ? 'run' : 'idle';
    }

    if (p.isSwimming) {
      // --- 3D AQUATIC SWIMMING LOCOMOTION & BUOYANCY ---
      p.action = 'swim';
      p.grounded = false;
      const swimSpd = WORLD_CONSTANTS.RUN_SPEED * 0.68;
      const targetVx = moveDir.hasMove ? moveDir.dirX * swimSpd : 0;
      const targetVz = moveDir.hasMove ? moveDir.dirZ * swimSpd : 0;
      const aquaticBlend = 1 - Math.exp(-(moveDir.hasMove ? 6.8 : 4.6) * dt);
      p.vx += (targetVx - p.vx) * aquaticBlend;
      p.vz += (targetVz - p.vz) * aquaticBlend;

      if (moveDir.hasMove) {
        const targetYaw = Math.atan2(moveDir.dirX, moveDir.dirZ);
        const diff = normalizeAngle(targetYaw - p.yaw);
        p.yaw += diff * (1 - Math.exp(-8.5 * dt));
      }

      const prevX = p.x;
      const prevZ = p.z;
      const nextPos = resolveWorldCollisions(
        p.x + p.vx * dt,
        p.z + p.vz * dt,
        d.x,
        d.z,
        world.crimsonWall,
      );
      p.x = nextPos.x;
      p.z = nextPos.z;

      const movedDist = Math.hypot(p.x - prevX, p.z - prevZ);
      p.groundSpeed = dt > 0.0001 ? movedDist / dt : 0;
      p.speedNorm = Math.min(1, p.groundSpeed / WORLD_CONSTANTS.RUN_SPEED);
      p.leanPitch = damp(p.leanPitch, 0, 8, dt);
      p.leanRoll = damp(p.leanRoll, 0, 8, dt);

      // Float smoothly at WATER_LEVEL with head & shoulders above water surface
      const targetSwimY = WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET;
      p.y = damp(p.y, targetSwimY, 9.5, dt);
      p.vy = 0;

      // Continuous rhythmic swimming strokes & expanding 3D surface ripple rings around torso
      const swimMoving = p.groundSpeed > 0.85;
      p.swimStrokeAccum += dt;
      const strokeInterval = swimMoving ? 0.56 : 1.35;
      if (p.swimStrokeAccum >= strokeInterval) {
        p.swimStrokeAccum -= strokeInterval;
        events.push({
          type: 'swim_stroke',
          x: p.x,
          y: WATER_LEVEL,
          z: p.z,
          swimMoving,
        });
        events.push({
          type: 'water_ripple',
          x: p.x + Math.sin(p.yaw) * (swimMoving ? 0.85 : 0),
          y: WATER_LEVEL,
          z: p.z + Math.cos(p.yaw) * (swimMoving ? 0.85 : 0),
          rippleScale: swimMoving ? 1.35 : 0.92,
        });
      }

      p.stamina = Math.min(p.maxStamina, p.stamina + 16 * dt);
      p.isSprinting = false;
      p.isCrouching = false;
      p.crouchBlend = damp(p.crouchBlend, 0, 10, dt);
    } else {
      const busyAction = p.action === 'roll' || isAttackAction(p.action) || isAlcyoneBusyAction(p.action);
      const wantsCrouch = Boolean(input.crouchHeld) && p.grounded && !busyAction;
      const wantsSprint =
        Boolean(input.sprintHeld) &&
        !wantsCrouch &&
        moveDir.hasMove &&
        p.grounded &&
        !busyAction &&
        p.stamina > 2;
      p.isCrouching = wantsCrouch;
      p.isSprinting = wantsSprint;
      p.crouchBlend = damp(p.crouchBlend, wantsCrouch ? 1 : 0, 12, dt);

      if (busyAction) {
        p.actionTime += dt;
        p.brakingTimer = 0;

        if (p.heroId === 'samira' && isAttackAction(p.action) && !p.actionHitApplied) {
          const hitWindowStart = p.action === 'kick' || p.action === 'air_kick' ? 0.14 : 0.08;
          if (p.actionTime >= hitWindowStart) {
            p.actionHitApplied = true;
            const reach = p.action === 'kick' || p.action === 'air_kick' ? 6.4 : 5.4;
            const cone = checkFrontalAttackCone(p.x, p.z, p.yaw, d.x, d.z, reach + WORLD_CONSTANTS.DUMMY_RADIUS, 0.35);

            if (cone.inCone) {
              const fwdX = Math.sin(p.yaw);
              const fwdZ = Math.cos(p.yaw);
              const dx = d.x - p.x;
              const dz = d.z - p.z;
              const dist = Math.hypot(dx, dz);
              p.comboCount += 1;
              p.comboStacks = Math.min(
                p.maxStacks,
                p.comboStacks + (p.action === 'kick' || p.action === 'air_kick' ? 2 : 1),
              );
              p.comboTimer = p.comboWindow;

              const focusSpec = SAMIRA_ENE_FOCUS_SPECS[p.samiraEneFocus];
              const passiveBonus = computeSamiraPassiveBonuses(p.samiraShadowRegenActive, p.samiraFriccaoStacks);
              const baseDamage =
                (p.action === 'punch1'
                  ? 42
                  : p.action === 'punch2'
                    ? 56
                    : p.action === 'kick'
                      ? 84
                      : 96) + p.equipmentAdBonus * 0.65;
              const stackMult = 1 + p.comboStacks * 0.09;
              const resolvedHit = resolveEffectiveLockZone(
                p.lockedOn ? p.lockSelectedZone : 'torso',
                p.x,
                p.z,
                d.x,
                d.z,
                d.facingYaw,
              );
              const zoneSpec = LOCK_ON_ZONE_SPECS[resolvedHit.zone];
              const zoneMult =
                (1 + (zoneSpec.baseDamageBonusPct + zoneSpec.adBonusPct) / 100) *
                zoneSpec.ambushBackstabMult;
              const rawDamage = baseDamage * stackMult * zoneMult * focusSpec.adMultiplier * passiveBonus.friccaoAdMultiplier;
              const effectiveAr = sb.dummyAr * (1 - focusSpec.guardBreakBonus);
              const damage = Math.max(1, Math.round(applyDefenseMitigation(rawDamage, effectiveAr)));
              const debuff = applyAnatomicalDebuffToDummy(
                world,
                resolvedHit.zone,
                nextDeterministicRoll(world),
              );
              p.lastZoneLabel = zoneSpec.label;
              const nx = dist > 0.001 ? dx / dist : fwdX;
              const nz = dist > 0.001 ? dz / dist : fwdZ;

              registerDummyDamage(
                world,
                damage,
                p.action === 'kick' || p.action === 'air_kick' ? 14.5 : 8.5,
                nx,
                nz,
                p.action === 'punch2' ? -1 : 1,
                events,
              );

              world.hitstopTimer = 0.05;
              world.cameraTrauma = Math.min(
                1,
                world.cameraTrauma + (p.action === 'kick' || p.action === 'air_kick' ? 0.44 : 0.28),
              );

              events.push({
                type: 'hit_dummy',
                attackKind: p.action,
                damage,
                zoneLabel: zoneSpec.label,
                zoneId: resolvedHit.zone,
                stunned: debuff.stunned,
                logMessage: `${zoneSpec.label}${debuff.note ? ` • ${debuff.note}` : ''}`,
                x: d.x - nx * 0.85,
                y: d.y + (p.action === 'air_kick' ? 3.5 : p.action === 'kick' ? 3.2 : 2.9),
                z: d.z - nz * 0.85,
                dirX: nx,
                dirZ: nz,
                comboCount: p.comboCount,
                stacks: p.comboStacks,
              });
            }
          }
        }

        if (p.action === 'roll') {
          const rollProgress = p.actionTime / p.actionDuration;
          const rollSpeedCurve = WORLD_CONSTANTS.ROLL_SPEED * (1.05 - rollProgress * 0.45);
          p.vx = p.rollDirX * rollSpeedCurve;
          p.vz = p.rollDirZ * rollSpeedCurve;
        } else {
          const friction = Math.exp(-10 * dt);
          p.vx *= friction;
          p.vz *= friction;
        }

        if (p.actionTime >= p.actionDuration) {
          p.action = p.grounded ? (moveDir.hasMove ? 'run' : 'idle') : 'fall';
          p.actionTime = 0;
        }
      } else {
        // Inertial 360-degree movement scaled by live MS%, Equipment Weight Load, Lock-On backpedal/strafe & Swamp -15% MS slow!
        const samiraLegMs =
          p.heroId === 'samira' ? SAMIRA_ENE_FOCUS_SPECS[p.samiraEneFocus].msMultiplier : 1.0;
        const heroMsMult =
          p.heroId === 'alcyone'
            ? world.alcyoneStats.msPct / 100
            : p.equipmentMsMult * samiraLegMs * (p.inSwamp ? SWAMP_MS_MULTIPLIER : 1.0);
        const lockPaceMult = lockMove?.isBackpedaling ? 0.82 : lockMove?.isStrafing ? 0.92 : 1.0;
        const wadeDrag = p.waterDepth > 0.35 ? Math.max(0.76, 1.0 - p.waterDepth * 0.085) : 1.0;
        const stanceMult = p.isCrouching ? 0.52 : p.isSprinting ? 1.42 : 1.0;
        const runSpd = WORLD_CONSTANTS.RUN_SPEED * heroMsMult * lockPaceMult * wadeDrag * stanceMult;
        const prevSpeed = Math.hypot(p.vx, p.vz);
        const targetVx = moveDir.hasMove ? moveDir.dirX * runSpd : 0;
        const targetVz = moveDir.hasMove ? moveDir.dirZ * runSpd : 0;
        const accel = p.grounded
          ? moveDir.hasMove
            ? WORLD_CONSTANTS.GROUND_ACCEL
            : WORLD_CONSTANTS.GROUND_DECEL
          : WORLD_CONSTANTS.AIR_CONTROL_ACCEL;
        const blend = 1 - Math.exp(-accel * dt);
        p.vx += (targetVx - p.vx) * blend;
        p.vz += (targetVz - p.vz) * blend;

        if (lockMove) {
          // Tactical Lock-On: ALWAYS keep face & guard locked onto the target (never turns back when pressing S!)
          const diff = normalizeAngle(lockMove.facingYaw - p.yaw);
          p.yaw += diff * (1 - Math.exp(-16.0 * dt));
          if (moveDir.hasMove) p.brakingTimer = 0;
        } else if (moveDir.hasMove) {
          const targetYaw = Math.atan2(moveDir.dirX, moveDir.dirZ);
          const diff = normalizeAngle(targetYaw - p.yaw);
          p.yaw += diff * (1 - Math.exp(-12.5 * dt));
          p.brakingTimer = 0;
        } else if (p.grounded && prevSpeed > 6.5 && p.brakingTimer <= 0) {
          p.brakingTimer = 0.28;
        }

        if (p.brakingTimer > 0) {
          p.brakingTimer = Math.max(0, p.brakingTimer - dt);
        }

        if (p.grounded) {
          const horizSpeed = Math.hypot(p.vx, p.vz);
          if (p.brakingTimer > 0 && !moveDir.hasMove) {
            p.action = 'brake';
          } else {
            p.action = horizSpeed > WORLD_CONSTANTS.WALK_CLIP_THRESHOLD ? 'run' : 'idle';
          }
        } else {
          p.action = p.vy > 1.0 ? 'jump' : 'fall';
        }
      }

      // Physical Momentum Lean
      const fwdX = Math.sin(p.yaw);
      const fwdZ = Math.cos(p.yaw);
      const dvx = (p.vx - prevVx) / Math.max(0.001, dt);
      const dvz = (p.vz - prevVz) / Math.max(0.001, dt);
      const fwdAccel = dvx * fwdX + dvz * fwdZ;
      const fwdSpeed = p.vx * fwdX + p.vz * fwdZ;
      const speedRatio = Math.min(1, Math.hypot(p.vx, p.vz) / WORLD_CONSTANTS.RUN_SPEED);

      const yawDiff = normalizeAngle(p.yaw - prevYaw);
      p.yawRate = damp(p.yawRate, yawDiff / Math.max(0.001, dt), 12, dt);

      const targetPitch =
        p.action === 'brake'
          ? -0.12 * (p.brakingTimer / 0.28)
          : Math.max(-0.14, Math.min(0.24, speedRatio * 0.14 + fwdAccel * 0.0032));
      const targetRoll = Math.max(-0.22, Math.min(0.22, -p.yawRate * speedRatio * 0.045));
      p.leanPitch = damp(p.leanPitch, targetPitch, 10, dt);
      p.leanRoll = damp(p.leanRoll, targetRoll, 10, dt);

      if (Math.abs(p.yawRate) > 0.6 && speedRatio < 0.12) {
        p.turnStepPhase += Math.abs(p.yawRate) * dt * 2.2;
      }

      if (!input.jumpHeld && p.vy > 8.0 && p.action === 'jump') {
        p.vy *= 0.85;
      }

      if (p.isSprinting) {
        p.stamina = Math.max(0, p.stamina - 18 * p.equipmentStaminaDrainMult * dt);
      } else if (p.action !== 'roll') {
        const vigorMult =
          p.heroId === 'samira'
            ? computeSamiraPassiveBonuses(p.samiraShadowRegenActive, p.samiraFriccaoStacks).friccaoVigorMultiplier
            : 1.0;
        p.stamina = Math.min(p.maxStamina, p.stamina + 26 * vigorMult * dt);
      }

      if (p.comboTimer > 0) {
        p.comboTimer = Math.max(0, p.comboTimer - dt);
        if (p.comboTimer === 0) {
          p.comboCount = 0;
          p.comboStacks = 0;
          p.punchStep = 0;
        }
      }

      // Integrate XZ & resolve bridge / gate / dummy / Crimson Wall / forest collisions
      const prevX = p.x;
      const prevZ = p.z;
      const nextPos = resolveWorldCollisions(
        p.x + p.vx * dt,
        p.z + p.vz * dt,
        d.x,
        d.z,
        world.crimsonWall,
      );
      p.x = nextPos.x;
      p.z = nextPos.z;

      const movedDist = Math.hypot(p.x - prevX, p.z - prevZ);
      p.groundSpeed = dt > 0.0001 ? movedDist / dt : 0;
      const halfStride = WORLD_CONSTANTS.STRIDE_CYCLE_METERS * 0.5;
      const prevStepIdx = Math.floor(p.walkDistance / halfStride);
      if (p.grounded && (p.action === 'run' || p.action === 'brake')) {
        p.walkDistance += movedDist * (fwdSpeed >= -0.1 ? 1 : -1);
        const nextStepIdx = Math.floor(p.walkDistance / halfStride);
        if (nextStepIdx !== prevStepIdx && movedDist > 0.01) {
          const stepSurface = getSurfaceTypeAt(p.x, p.z);
          let leaveWetPrint = false;
          if (stepSurface === 'mud') {
            leaveWetPrint = true;
            p.wetFootStepsLeft = 12;
          } else if (stepSurface !== 'water' && p.wetFootStepsLeft > 0) {
            leaveWetPrint = true;
            p.wetFootStepsLeft -= 1;
          }
          events.push({
            type: 'footstep',
            x: p.x,
            y: p.y,
            z: p.z,
            surface: stepSurface,
            wetFootprint: leaveWetPrint,
          });
          // Spawn expanding concentric 3D water ripples when wading in shallow water or flooded swamp mud!
          if (stepSurface === 'water' || (stepSurface === 'mud' && p.waterDepth > 0.02)) {
            events.push({
              type: 'water_ripple',
              x: p.x,
              y: WATER_LEVEL,
              z: p.z,
              rippleScale: stepSurface === 'water' ? 1.15 : 0.78,
            });
          }
        }
      }

      // Continuous subtle wake ripples while moving in shallow water
      if (!onDryNow && p.waterDepth > 0.08 && p.groundSpeed > 0.8) {
        p.rippleAccum += dt;
        if (p.rippleAccum >= 0.34) {
          p.rippleAccum -= 0.34;
          events.push({
            type: 'water_ripple',
            x: p.x,
            y: WATER_LEVEL,
            z: p.z,
            rippleScale: 0.95 + Math.min(0.45, p.waterDepth * 0.2),
          });
        }
      } else {
        p.rippleAccum = 0;
      }

      p.speedNorm = speedRatio;

      // Vertical gravity & smooth terrain slope tracking
      const groundY = groundHeightAt(p.x, p.z);
      const wasGrounded = p.grounded;
      if (p.grounded) {
        if (p.y > groundY + 1.1) {
          p.grounded = false;
          p.coyoteTimer = WORLD_CONSTANTS.COYOTE_TIME;
        } else {
          p.y = groundY;
          p.vy = 0;
          p.coyoteTimer = WORLD_CONSTANTS.COYOTE_TIME;
        }
      }

      if (!p.grounded) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
        p.vy += WORLD_CONSTANTS.GRAVITY * dt;
        p.y += p.vy * dt;
        if (p.y <= groundY) {
          p.y = groundY;
          p.vy = 0;
          p.grounded = true;
          p.coyoteTimer = WORLD_CONSTANTS.COYOTE_TIME;
          if (!wasGrounded) {
            p.squashX = 1.1;
            p.squashY = 0.9;
            const landSurf = getSurfaceTypeAt(p.x, p.z);
            events.push({
              type: 'land',
              x: p.x,
              y: p.y,
              z: p.z,
              surface: landSurf,
            });
            if (landSurf === 'water' || p.waterDepth > 0.04) {
              events.push({
                type: 'water_ripple',
                x: p.x,
                y: WATER_LEVEL,
                z: p.z,
                rippleScale: 1.5,
              });
            }
            if (p.action === 'jump' || p.action === 'fall') {
              p.action = moveDir.hasMove ? 'run' : 'idle';
            }
          }
        }
      }
    }
  }

  p.squashX = damp(p.squashX, 1, 14, dt);
  p.squashY = damp(p.squashY, 1, 14, dt);

  // Training Dummy spring physics
  const stiffness = 68;
  const damping = 5.4;
  const ax = -stiffness * d.tiltX - damping * d.velTiltX;
  const az = -stiffness * d.tiltZ - damping * d.velTiltZ;
  d.velTiltX += ax * dt;
  d.velTiltZ += az * dt;
  d.tiltX = Math.max(-0.85, Math.min(0.85, d.tiltX + d.velTiltX * dt));
  d.tiltZ = Math.max(-0.85, Math.min(0.85, d.tiltZ + d.velTiltZ * dt));

  const spinAccel = -28 * d.spinY - 4.2 * d.velSpinY;
  d.velSpinY += spinAccel * dt;
  d.spinY += d.velSpinY * dt;

  // Live Acoustic Emission Radius in Blocks (Agachado/Parado = 1B | Passo Leve = 7B | Armadura Pesada/Corrida = 15B-25B)
  const acoustic = computeNoiseRadiusBlocks(
    p.groundSpeed,
    p.equipmentWeightKg,
    p.equipmentNoiseMod,
    p.action === 'roll',
    isAttackAction(p.action) || isAlcyoneBusyAction(p.action),
    p.isSwimming,
    p.isCrouching,
    p.isSprinting,
  );
  p.noiseRadiusBlocks = acoustic.radiusBlocks;
  p.noiseTier = acoustic.tier;

  return events;
}
