import type { AlcyoneComputedStats, PlayableHeroId, ResolvedAnatomicalZone } from './alcyoneKit';
import type { EquipmentLoadSummary, LockOnSelectableZone } from './mechanicsV52';

export type AtmosphereId = 'day' | 'dusk' | 'violet_night' | 'blood_moon' | 'misty_woods';

export type CameraMode = 'third_person' | 'duel' | 'first_person';

export type GameMode = 'title' | 'playing' | 'paused';

export type SamiraEneFocusId = 'legs' | 'arms' | 'eyes';
export type SamiraDanceModeId = 'pacific' | 'atlantic';

export type ActionState =
  | 'idle'
  | 'run'
  | 'brake'
  | 'jump'
  | 'fall'
  | 'roll'
  | 'punch1'
  | 'punch2'
  | 'kick'
  | 'air_kick'
  | 'aa_claw'
  | 'q_leap'
  | 'w_wall'
  | 'e_shadow_dash'
  | 'e_backstab'
  | 'r_transform'
  | 'samira_dance'
  | 'samira_ponto_final'
  | 'swim';

export type AttackKind = 'punch1' | 'punch2' | 'kick' | 'air_kick';

export interface AtmosphereMeta {
  id: AtmosphereId;
  label: string;
  shortLabel: string;
  accent: string;
}

export const ATMOSPHERES: readonly AtmosphereMeta[] = [
  { id: 'day', label: 'Dia em Sunavesta', shortLabel: 'Dia', accent: '#62A88B' },
  { id: 'dusk', label: 'Crepúsculo Âmbar', shortLabel: 'Crepúsculo', accent: '#E89242' },
  { id: 'violet_night', label: 'Noite no Solar', shortLabel: 'Noite', accent: '#8E6CE8' },
  { id: 'blood_moon', label: 'Lua Sangrenta', shortLabel: 'Lua Sangrenta', accent: '#B81D2B' },
  { id: 'misty_woods', label: 'Bosque Nebuloso', shortLabel: 'Névoa', accent: '#A6A4B0' },
] as const;

export const CAMERA_MODES: readonly { id: CameraMode; label: string; keyHint: string }[] = [
  { id: 'third_person', label: '3ª Pessoa (Ombro)', keyHint: '1' },
  { id: 'duel', label: 'Duelo', keyHint: '2' },
  { id: 'first_person', label: '1ª Pessoa', keyHint: '3' },
] as const;

export interface DamagePopup {
  id: number;
  amount: number;
  kind: 'ad' | 'heavy' | 'air' | 'shield' | 'ap' | 'crit' | 'heal' | 'enemy';
  label: string;
  screenX: number;
  screenY: number;
  age: number;
  duration: number;
}

export type SurfaceType = 'stone' | 'dirt' | 'grass' | 'mud' | 'water' | 'sand';

export interface ContextPromptInfo {
  kind: 'marx_talk' | 'rosewood_enter' | 'rosewood_exit';
  keyLabel: string;
  title: string;
  subtitle: string;
}

export interface MarxContractInfo {
  id: string;
  title: string;
  description: string;
  targetKind: 'ganki' | 'predator_evade' | 'aureole';
  requiredCount: number;
  progress: number;
  rewardGold: number;
  accepted: boolean;
  completed: boolean;
  claimed: boolean;
}

export interface HudSnapshot {
  heroId: PlayableHeroId;
  transformed: boolean;
  hp: number;
  maxHp: number;
  ene: number;
  maxEne: number;
  stamina: number;
  maxStamina: number;
  shieldActive: boolean;
  shieldEnergy: number; // 0..100
  comboCount: number;
  comboStacks: number;
  maxStacks: number;
  comboTimerRatio: number; // 0..1
  lastMoveLabel: string;
  actionState: ActionState;
  // Target dummy live metrics
  dummyHp: number;
  dummyMaxHp: number;
  dummyTotalDamage: number;
  dummyLastHit: number;
  dummyHitCount: number;
  dummyDistance: number;
  dummyDistanceBlocks: number;
  dummyBleeding: boolean;
  bleedTimer: number;
  dummyCounterTelegraph: number; // 0..1 warning bar before dummy strikes
  // Alcyone & Sandbox live state
  alcyoneStats: AlcyoneComputedStats;
  asStacks: number;
  wallTimer: number;
  cooldowns: {
    q: number;
    w: number;
    e: number;
    r: number;
  };
  ttkSec: number;
  dps: number;
  estKillSec: number | null;
  lastZoneLabel: string;
  worldZoneLabel: string;
  surfaceType: SurfaceType;
  isSwimming: boolean;
  inSwamp: boolean;
  waterDepth: number;
  flashlightOn: boolean;
  pointerLocked: boolean;
  playerX: number;
  playerZ: number;
  // v5.2 Tactical Lock-On, Acoustics, Equipment Weight & Debuffs
  lockedOn: boolean;
  lockSelectedZone: LockOnSelectableZone;
  lockZone: ResolvedAnatomicalZone;
  lockZoneLabel: string;
  lockZoneBonus: string;
  lockBehind: boolean;
  noiseRadiusBlocks: number;
  noiseTier: 'silencioso' | 'passo_leve' | 'corrida_pesada' | 'alto';
  equipmentWeightKg: number;
  equipmentLoadLabel: EquipmentLoadSummary['loadLabel'];
  equipmentMsPct: number;
  equipmentArBonus: number;
  equipmentAdBonus: number;
  dummyAsDebuffSec: number;
  dummyMsDebuffSec: number;
  dummyStunSec: number;
  persistentDecalCount: number;
  // v5.3 Sprint & Stealth Crouch live stance
  isSprinting: boolean;
  isCrouching: boolean;
  // v5.4 Samira Authorial 3D Kit (ENE Tattoos, Dance, Ponto Final, Passive)
  samiraEneFocus: SamiraEneFocusId;
  samiraFrictionStacks: number;
  samiraInDarkness: boolean;
  samiraDanceMode: SamiraDanceModeId;
  samiraEnemyIntent: string | null;
  // v5.4 Living World AI, Moral Encounter, Nocturnal Predators, Marx & Rosewood Interior
  contextPrompt: ContextPromptInfo | null;
  inRosewoodInterior: boolean;
  inRosewoodBasement: boolean;
  aureoleBlessed: boolean;
  aureoleGuilt: boolean;
  aureoleCalmPct: number; // 0..100
  activePredatorAlert: string | null;
  brincalhaoCountdown: number;
  engagedLivingTargetName: string | null;
  engagedLivingTargetHp: number;
  engagedLivingTargetMaxHp: number;
  marxContracts: MarxContractInfo[];
  popups: DamagePopup[];
}

export interface InputFrame {
  moveForward: number; // -1..1
  moveRight: number;   // -1..1
  jumpPressed: boolean;
  jumpHeld: boolean;
  rollPressed: boolean;
  punchPressed: boolean;
  kickPressed: boolean;
  shieldPressed: boolean;
  sprintHeld?: boolean;
  crouchHeld?: boolean;
  skillQPressed?: boolean;
  skillWPressed?: boolean;
  skillEPressed?: boolean;
  skillRPressed?: boolean;
  samiraEneShiftPressed?: boolean;
  samiraDancePressed?: boolean;
  samiraPontoFinalPressed?: boolean;
  isInDarkness?: boolean;
  eneCostMultiplier?: number;
}
