/**
 * Pure Humanoid Rig Mapper, .GLB Framing, and Subtle Life (Breathing + Blinking) Engine
 * for "Aenara (Wid)".
 *
 * Designed as a shared foundation:
 *  - Used now by the Characters showcase 3D viewer (calm pose + organic breathing & eye blinks)
 *  - Ready for reuse by future 3D gameplay systems (shared IndexedDB char_glb:<id> + humanoid rig roles)
 */

export type HumanoidRigRole =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftUpperArm'
  | 'rightUpperArm'
  | 'leftForeArm'
  | 'rightForeArm';

export type ShowcasePoseMode = 'natural' | 'apose' | 'combat' | 'original' | 'clip';

export interface GlbValidationResult {
  valid: boolean;
  error?: string;
}

export interface ModelFramingResult {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  targetY: number;
  cameraDistance: number;
  minDistance: number;
  maxDistance: number;
}

export interface SubtleLifeFrame {
  /** Normalized inhale/exhale phase in [0, 1] */
  breathCycle: number;
  /** Subtle chest expansion pitch in radians */
  chestPitchRad: number;
  /** Gentle lower-spine counter-balance pitch in radians */
  spinePitchRad: number;
  /** Subtle clavicle/shoulder rise on inhale in radians */
  shoulderLiftRad: number;
  /** Slow organic head yaw drift in radians */
  headYawRad: number;
  /** Subtle head pitch nod in radians */
  headPitchRad: number;
  /** Gentle head tilt in radians */
  headRollRad: number;
  /** Subtle fallback vertical scale factor when a .glb has no humanoid spine bones */
  rootBreathScaleY: number;
  /** Natural eye-blink morph weight in [0, 1] */
  blinkWeight: number;
}

const MAX_GLB_BYTES = 120 * 1024 * 1024; // 120 MB safety guard for browser IndexedDB

export function validateGlbFile(file: {
  name: string;
  size: number;
  type?: string;
}): GlbValidationResult {
  const name = (file.name || '').trim();
  if (!/\.glb$/i.test(name)) {
    return {
      valid: false,
      error: 'Selecione um arquivo 3D no formato .glb (glTF binário com texturas embutidas).',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'O arquivo .glb selecionado está vazio.',
    };
  }
  if (file.size > MAX_GLB_BYTES) {
    return {
      valid: false,
      error: 'O arquivo .glb excede o limite de 120 MB para salvamento local no navegador.',
    };
  }
  return { valid: true };
}

function detectBoneSide(normalized: string): 'left' | 'right' | null {
  if (
    /(^|[\s._:-])(left|l)([\s._:-]|$)/.test(normalized) ||
    /left/.test(normalized) ||
    /_l$/.test(normalized) ||
    /\.l$/.test(normalized) ||
    /^l_/.test(normalized)
  ) {
    return 'left';
  }
  if (
    /(^|[\s._:-])(right|r)([\s._:-]|$)/.test(normalized) ||
    /right/.test(normalized) ||
    /_r$/.test(normalized) ||
    /\.r$/.test(normalized) ||
    /^r_/.test(normalized)
  ) {
    return 'right';
  }
  return null;
}

/**
 * Classifies standard humanoid skeleton bone names across Mixamo, Blender Rigify,
 * VRM, ReadyPlayerMe, Unity Humanoid, and Unreal Mannequin naming conventions.
 */
export function classifyHumanoidBoneRole(boneName: string): HumanoidRigRole | null {
  const clean = boneName
    .replace(/^mixamorig\d*[:_]?/i, '')
    .replace(/^j_bip_[clr]_/i, (m) => {
      if (/_l_/i.test(m)) return 'left_';
      if (/_r_/i.test(m)) return 'right_';
      return '';
    })
    .replace(/^def[-_.]/i, '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .trim();

  if (!clean) return null;

  // Exclude finger/hand/leg/foot/hair/cloth helper bones early
  if (
    /(thumb|index|middle|ring|pinky|little|finger|hand|wrist|thigh|shin|calf|foot|toe|leg|knee|hair|skirt|cape|cloak|cloth|breast|eye|jaw|tongue|weapon|ik|pole|target|root|armature)/.test(
      clean,
    )
  ) {
    return null;
  }

  if (/(^|[_.\s-])(hips|pelvis)($|[_.\s-])/.test(clean)) return 'hips';
  if (/(^|[_.\s-])head($|[_.\s-])/.test(clean) && !/top|end/.test(clean)) return 'head';
  if (/(^|[_.\s-])neck/.test(clean)) return 'neck';

  // Chest / Upper Spine (Mixamo Spine1/Spine2, Rigify spine.002/003, VRM UpperChest/Chest, Unreal spine_02/03)
  if (
    /upper_?chest|chest|torso|spine_?0?2|spine_?0?3|spine2|spine3|spine\.00[23]/.test(clean)
  ) {
    return 'chest';
  }
  if (/(^|[_.\s-])spine(_?0?1|\.001)?($|[_.\s-])/.test(clean)) {
    return 'spine';
  }

  const side = detectBoneSide(clean);
  if (side) {
    if (/shoulder|clavicle|collar/.test(clean)) {
      return side === 'left' ? 'leftShoulder' : 'rightShoulder';
    }
    if (/fore_?arm|lower_?arm|elbow/.test(clean)) {
      return side === 'left' ? 'leftForeArm' : 'rightForeArm';
    }
    if (/upper_?arm|(^|[_.\s-])arm($|[_.\s-])/.test(clean)) {
      return side === 'left' ? 'leftUpperArm' : 'rightUpperArm';
    }
  }

  return null;
}

/**
 * Detects eyelid blink morph targets across ARKit, VRM, ReadyPlayerMe, and Blender rigs.
 */
export function isEyeBlinkMorphName(morphName: string): boolean {
  const n = morphName.toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (!n) return false;
  if (/wide|look|squint|brow|cheek|mouth|jaw|smile|frown|happy|angry|sad/.test(n)) {
    return false;
  }
  if (/blink|piscar/.test(n)) return true;
  if (/eye.*close|close.*eye|eyesclosed|fcl_eye_close/.test(n)) return true;
  return false;
}

const CALM_CLIP_PRIORITY: readonly RegExp[] = [
  /idle|repouso|stand_?idle|breath/i,
  /pose|stance|postura|ready|calm|wait|stand/i,
];

const ACTION_CLIP_REGEX =
  /walk|run|sprint|jog|attack|slash|hit|death|die|jump|fall|roll|dodge|dash|swim|climb|shoot|cast|t_?pose/i;

/**
 * Picks the calmest showcase clip index from embedded GLB animations.
 * Returns -1 when only action/locomotion clips (or no clips) exist so the character
 * stays in a calm showcase pose with procedural subtle life instead of running in place.
 */
export function selectDefaultShowcaseClipIndex(clipNames: readonly string[]): number {
  if (clipNames.length === 0) return -1;
  for (const pattern of CALM_CLIP_PRIORITY) {
    const idx = clipNames.findIndex((name) => pattern.test(name) && !ACTION_CLIP_REGEX.test(name));
    if (idx >= 0) return idx;
  }
  return -1;
}

/**
 * Normalizes any loaded .glb bounding box so the character stands flush at y = 0,
 * centered horizontally, at a consistent studio height (default 2.05 units).
 */
export function computeModelFraming(
  size: { x: number; y: number; z: number },
  center: { x: number; y: number; z: number },
  minY: number,
  targetHeight = 2.05,
): ModelFramingResult {
  const safeHeight = Number.isFinite(size.y) && size.y > 0.0001 ? size.y : 1.7;
  const maxFootprint = Math.max(size.x || 0, size.z || 0, safeHeight * 0.45);
  const scaleByHeight = targetHeight / safeHeight;
  const scaleByWidth = (targetHeight * 0.92) / Math.max(0.0001, maxFootprint);
  const scale = Math.min(scaleByHeight, scaleByWidth);

  const normalizedHeight = safeHeight * scale;
  const offsetX = -center.x * scale || 0;
  const offsetY = -minY * scale || 0;
  const offsetZ = -center.z * scale || 0;
  // Slightly lower target shifts the standing character slightly upward, leaving clean clearance for the bottom dock
  const targetY = normalizedHeight * 0.47;
  // At 34° vertical FOV, tan(17°) ≈ 0.3057. Using 1.32x vertical headroom ensures full head-to-toe framing.
  const halfFovTan = Math.tan((17 * Math.PI) / 180);
  const idealDistance = (normalizedHeight * 0.5 * 1.34) / halfFovTan;
  const cameraDistance = Math.max(3.6, idealDistance);

  return {
    scale,
    offsetX,
    offsetY,
    offsetZ,
    targetY,
    cameraDistance,
    minDistance: Math.max(0.85, normalizedHeight * 0.48),
    maxDistance: Math.max(6.2, cameraDistance * 1.95),
  };
}

/**
 * Computes the unit world-space rotation axis that rotates a horizontal arm direction
 * strictly downward toward (0, -1, 0) via right-hand rule (armDir x down), independent
 * of whether the rig's local bone axis is +X, -X, +Y, or -Y.
 */
export function computeDownwardArmAxis(armDir: {
  x: number;
  y: number;
  z: number;
}): { x: number; y: number; z: number } | null {
  const len = Math.hypot(armDir.x, armDir.y, armDir.z);
  if (len < 0.0001) return null;
  const dx = armDir.x / len;
  const dy = armDir.y / len;
  const dz = armDir.z / len;
  // Cross product: (dx, dy, dz) x (0, -1, 0) = (dz, 0, -dx)
  const ax = dz;
  const ay = 0;
  const az = -dx;
  const aLen = Math.hypot(ax, ay, az);
  if (aLen < 0.0001) return null;
  return { x: ax / aLen, y: ay / aLen, z: az / aLen };
}

/**
 * Computes a smooth, aperiodic eye-blink weight in [0, 1] with natural fast-close / soft-open
 * timing and occasional organic double-blinks.
 */
export function evaluateBlinkWeight(elapsedSec: number): number {
  const t = Math.max(0, elapsedSec);
  const cycleLen = 11.4; // Asymmetric multi-blink pattern avoids mechanical metronome feel
  const localT = t % cycleLen;

  // Three irregular blink anchors inside each 11.4s cycle (including one double-blink)
  const anchors = [2.6, 6.9, 7.28];
  let maxWeight = 0;

  for (const start of anchors) {
    const dt = localT - start;
    if (dt < 0 || dt > 0.27) continue;
    let w = 0;
    if (dt < 0.1) {
      // Crisp eyelid closure (ease-in)
      const u = dt / 0.1;
      w = u * u * (3 - 2 * u);
    } else {
      // Soft eyelid opening (ease-out)
      const u = 1 - (dt - 0.1) / 0.17;
      w = Math.max(0, u * u * (3 - 2 * u));
    }
    if (w > maxWeight) maxWeight = w;
  }

  return maxWeight;
}

/**
 * Evaluates subtle, living showcase motion (gentle breathing + micro head sway + eye blinking)
 * designed to keep a rigged character in a calm, dignified hero pose.
 */
export function evaluateSubtleLifeFrame(elapsedSec: number): SubtleLifeFrame {
  const t = Math.max(0, elapsedSec);

  // Organic breathing cycle (~3.9s) with slightly longer exhale pause
  const rawPhase = (t * (Math.PI * 2)) / 3.9;
  const breathWave = 0.5 - 0.5 * Math.cos(rawPhase);
  const breathCycle = Math.pow(breathWave, 1.25);

  const chestPitchRad = -0.028 * breathCycle; // Subtle chest lift / ribcage expansion
  const spinePitchRad = 0.012 * breathCycle; // Gentle lower-back counterbalance
  const shoulderLiftRad = 0.022 * breathCycle; // Subtle clavicle rise on inhale

  // Two incommensurate slow frequencies for non-repeating subtle head presence
  const headYawRad = Math.sin(t * 0.41) * 0.036 + Math.sin(t * 0.19 + 1.1) * 0.018;
  const headPitchRad = Math.sin(t * 0.62 + 0.5) * 0.016 - 0.01 * breathCycle;
  const headRollRad = Math.sin(t * 0.29 + 2.0) * 0.014;

  // Fallback vertical breath scale when a .glb mesh has no mapped spine bones
  const rootBreathScaleY = 1 + 0.0055 * breathCycle;

  return {
    breathCycle,
    chestPitchRad,
    spinePitchRad,
    shoulderLiftRad,
    headYawRad,
    headPitchRad,
    headRollRad,
    rootBreathScaleY,
    blinkWeight: evaluateBlinkWeight(t),
  };
}

/**
 * Subtle studio stance relaxation offsets (radians) applied relative to rest pose when
 * "Pose Natural" is active and no embedded animation clip is driving the rig.
 * Gently lowers rigid T-pose shoulders/arms without twisting geometry aggressively.
 */
export const NATURAL_POSE_ARM_OFFSETS = {
  shoulderDownRad: 0.08,
  upperArmDownRad: 0.62, // ~35° downward relaxation from horizontal T-pose toward (0, -1, 0)
  upperArmForwardRad: 0.06,
  chestY: 0.06, // Subtle 3/4 heroic chest turn
  headY: -0.05, // Gaze aligned back toward viewer
} as const;

/**
 * Clean symmetric 45-degree A-Pose offsets for skeleton & Tripo3D rig inspection.
 */
export const APOSE_ARM_OFFSETS = {
  shoulderDownRad: 0.06,
  upperArmDownRad: 0.78, // ~45° symmetric A-Pose downward angle
  chestY: 0,
  headY: 0,
} as const;

/**
 * Dynamic combat-ready stance offsets for the 3D rig viewer ("Combate").
 */
export const COMBAT_STANCE_OFFSETS = {
  spinePitchRad: 0.09,
  chestY: 0.34,
  headY: -0.26,
  headPitchRad: -0.05,
  shoulderDownRad: 0.04,
  upperArmDownRad: 0.45,
  leftUpperArmDownRad: 0.42,
  rightUpperArmDownRad: 0.48,
  leftForeArmBendX: -0.62,
  rightForeArmBendX: -0.78,
} as const;

