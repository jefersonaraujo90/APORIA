import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { WORLD_CONSTANTS } from './combat';

export type GlbSlot = 'player' | 'enemy';

export type ModelImportMode = 'character' | 'accessory' | 'prop' | 'enemy';

export type AttachSocketId = 'torso' | 'head' | 'right_hand' | 'left_hand' | 'back';

export interface SocketPreset {
  id: AttachSocketId;
  label: string;
  shortLabel: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  defaultTargetHeight: number;
}

export const ATTACH_SOCKETS: readonly SocketPreset[] = [
  {
    id: 'torso',
    label: 'Corpo / Tronco (Roupa)',
    shortLabel: 'Tronco',
    baseX: 0,
    baseY: 1.55,
    baseZ: 0,
    defaultTargetHeight: 2.15,
  },
  {
    id: 'head',
    label: 'Cabeça',
    shortLabel: 'Cabeça',
    baseX: 0,
    baseY: 3.65,
    baseZ: 0,
    defaultTargetHeight: 1.05,
  },
  {
    id: 'right_hand',
    label: 'Mão Direita (Arma)',
    shortLabel: 'Mão Dir.',
    baseX: 0.72,
    baseY: 1.95,
    baseZ: 0.35,
    defaultTargetHeight: 1.9,
  },
  {
    id: 'left_hand',
    label: 'Mão Esquerda',
    shortLabel: 'Mão Esq.',
    baseX: -0.72,
    baseY: 1.95,
    baseZ: 0.35,
    defaultTargetHeight: 1.9,
  },
  {
    id: 'back',
    label: 'Costas',
    shortLabel: 'Costas',
    baseX: 0,
    baseY: 2.35,
    baseZ: -0.42,
    defaultTargetHeight: 2.2,
  },
];

export function getSocketPreset(socket: AttachSocketId): SocketPreset {
  return ATTACH_SOCKETS.find((s) => s.id === socket) ?? ATTACH_SOCKETS[0];
}

export type MappedAnimKind = 'idle' | 'walk' | 'run' | 'attack' | 'jump' | 'roll';

export interface ImportedGlbInfo {
  id: string;
  loaded: boolean;
  fileName: string;
  format: 'glb' | 'gltf' | 'obj' | 'fbx';
  scaleMultiplier: number;
  rotationDeg: number;
  animations: string[];
  selectedClip: string; // 'auto' or exact clip name
  activeClipLabel: string;
  hasRig: boolean;
  hasSkeleton: boolean;
  boneCount: number;
  armDropDeg: number;
  heightUnits: number;
  error: string | null;
}

export interface AttachedAccessoryInfo {
  id: string;
  fileName: string;
  socket: AttachSocketId;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotationDeg: number;
}

export interface WorldPropInfo {
  id: string;
  fileName: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotationDeg: number;
  hasRig: boolean;
  animations: string[];
  selectedClip: string;
  heightUnits: number;
}

export interface ExtraEnemyInfo {
  id: string;
  fileName: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  scale: number;
  rotationDeg: number;
  hasRig: boolean;
  hasSkeleton: boolean;
  boneCount: number;
  armDropDeg: number;
  animations: string[];
  selectedClip: string;
}

export function createEmptyGlbInfo(): ImportedGlbInfo {
  return {
    id: '',
    loaded: false,
    fileName: '',
    format: 'glb',
    scaleMultiplier: 1.0,
    rotationDeg: 0,
    animations: [],
    selectedClip: 'auto',
    activeClipLabel: 'Padrão',
    hasRig: false,
    hasSkeleton: false,
    boneCount: 0,
    armDropDeg: 0,
    heightUnits: WORLD_CONSTANTS.CHARACTER_HEIGHT,
    error: null,
  };
}

export function detectModelFormat(fileName: string): 'glb' | 'gltf' | 'obj' | 'fbx' {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.fbx')) return 'fbx';
  if (lower.endsWith('.obj')) return 'obj';
  if (lower.endsWith('.gltf')) return 'gltf';
  return 'glb';
}

export interface NormalizationResult {
  baseScale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawWidth: number;
  rawHeight: number;
  rawDepth: number;
}

/**
 * Pure mathematical normalization: computes uniform scale to hit targetHeight (4.3u for characters)
 * and exact local translation so the bounding-box bottom rests at Y = 0 and X/Z are centered.
 */
export function computeGlbNormalization(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  targetHeight: number = WORLD_CONSTANTS.CHARACTER_HEIGHT,
): NormalizationResult {
  const rawWidth = Math.max(0, maxX - minX);
  const rawHeight = Math.max(0, maxY - minY);
  const rawDepth = Math.max(0, maxZ - minZ);

  const safeHeight =
    Number.isFinite(rawHeight) && rawHeight > 0.0005
      ? rawHeight
      : Math.max(rawWidth, rawDepth, 1.0);

  const baseScale = targetHeight / safeHeight;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  return {
    baseScale,
    offsetX: -centerX * baseScale,
    offsetY: -minY * baseScale,
    offsetZ: -centerZ * baseScale,
    rawWidth,
    rawHeight,
    rawDepth,
  };
}

/**
 * Computes exact spawn coordinates `distance` units (default 3.0u) directly in front of the player,
 * with a small lateral spread when placing multiple objects in one drop.
 */
export function computeFrontSpawnPosition(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  distance: number = 3.0,
  batchIndex: number = 0,
): { x: number; z: number; facingYawDeg: number } {
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  const rightX = Math.cos(playerYaw);
  const rightZ = -Math.sin(playerYaw);

  // First item spawns dead-center 3u ahead; subsequent multi-upload items fan out cleanly left/right
  const lateralStep = batchIndex === 0 ? 0 : (batchIndex % 2 === 1 ? 1 : -1) * Math.ceil(batchIndex / 2) * 2.4;
  const x = playerX + fwdX * distance + rightX * lateralStep;
  const z = playerZ + fwdZ * distance + rightZ * lateralStep;
  const facingYawDeg = normalizeRotationDeg360(((playerYaw + Math.PI) * 180) / Math.PI);

  return { x, z, facingYawDeg };
}

export function clampGlbScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1.0;
  return Math.max(0.2, Math.min(4.0, Math.round(scale * 100) / 100));
}

export function normalizeRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let d = (((deg + 180) % 360) + 360) % 360 - 180;
  if (d === -180) d = 180;
  return Math.round(d);
}

export function normalizeRotationDeg360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return Math.round(((deg % 360) + 360) % 360);
}

export function clampArmDropDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return Math.max(0, Math.min(85, Math.round(deg)));
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export type HumanoidBoneSlot =
  | 'leftUpperArm'
  | 'rightUpperArm'
  | 'leftForeArm'
  | 'rightForeArm'
  | 'leftUpLeg'
  | 'rightUpLeg'
  | 'leftLeg'
  | 'rightLeg'
  | 'spine'
  | 'neck'
  | 'head';

/**
 * Pure humanoid bone name classifier supporting Mixamo, Tripo3D, VRM, Blender, and Unreal rigs.
 * Ignores finger/hand/foot/clavicle bones so only primary limbs & spine are bound.
 */
export function classifyBoneName(rawName: string): HumanoidBoneSlot | null {
  const raw = rawName.trim();
  const n = raw.toLowerCase();
  if (!n) return null;
  // Ignore fingers, toes, hands, feet, clavicles/shoulders, eyes, jaw, twist bones
  if (/finger|thumb|index|middle|ring|pinky|toe|hand|wrist|foot|ankle|clavicle|collar|shoulder|eye|jaw|twist|end|nub|leaf/i.test(n)) {
    return null;
  }

  const isLeft =
    /(^|[_\-.\s:\d])l([_\-.\s:\d]|$)|left|\bl_|_l$|\.l$/i.test(n) ||
    /(Arm|Leg|Thigh|Knee|Shin|Calf|Elbow|Bicep|Humerus|Femur)L(\d|$)/.test(raw) ||
    /^L(UpperArm|LowerArm|ForeArm|Arm|UpLeg|UpperLeg|LowerLeg|Leg|Thigh)/.test(raw);
  const isRight =
    /(^|[_\-.\s:\d])r([_\-.\s:\d]|$)|right|\br_|_r$|\.r$/i.test(n) ||
    /(Arm|Leg|Thigh|Knee|Shin|Calf|Elbow|Bicep|Humerus|Femur)R(\d|$)/.test(raw) ||
    /^R(UpperArm|LowerArm|ForeArm|Arm|UpLeg|UpperLeg|LowerLeg|Leg|Thigh)/.test(raw);

  if (/forearm|fore_arm|lowerarm|lower_arm|elbow|antebraco/i.test(n)) {
    if (isLeft) return 'leftForeArm';
    if (isRight) return 'rightForeArm';
    return null;
  }
  if (/upperarm|upper_arm|bicep|humerus|(^|[_\-.\s:])arm([_\-.\s:\d]|$)|leftarm|rightarm|arml|armr/i.test(n)) {
    if (isLeft) return 'leftUpperArm';
    if (isRight) return 'rightUpperArm';
    return null;
  }
  if (/upleg|up_leg|upperleg|upper_leg|thigh|femur|coxa/i.test(n)) {
    if (isLeft) return 'leftUpLeg';
    if (isRight) return 'rightUpLeg';
    return null;
  }
  if (/lowerleg|lower_leg|shin|calf|knee|joelho|(^|[_\-.\s:])leg([_\-.\s:\d]|$)|leftleg|rightleg|legl|legr/i.test(n)) {
    if (isLeft) return 'leftLeg';
    if (isRight) return 'rightLeg';
    return null;
  }
  if (/neck|pescoco/i.test(n)) return 'neck';
  if (/head|cabeca/i.test(n)) return 'head';
  if (/spine|chest|torso|pelvis/i.test(n)) return 'spine';
  return null;
}

export interface BoundHumanoidBone {
  bone: THREE.Bone;
  baseQuat: THREE.Quaternion;
  /** Local bone-parent axis that rotates the limb downward toward -Y (used for T-Pose arm drop). */
  downAxis: THREE.Vector3;
  /** Local bone-parent axis that swings the limb forward/back along world Z (stride/kick/punch). */
  swingAxis: THREE.Vector3;
  /** Local bone-parent axis for lateral sway / yaw twist. */
  twistAxis: THREE.Vector3;
  /** Direct child bone used for live world-space arm angle measurement & verification. */
  childBone?: THREE.Bone;
}

export interface HumanoidSkeletonRig {
  boneCount: number;
  bones: Partial<Record<HumanoidBoneSlot, BoundHumanoidBone>>;
  /** Measured angle (0°=straight down, 90°=horizontal T-Pose) of upper arms in bind/initial pose. */
  armAngleFromDownDeg?: number;
}

export interface StaticMeshVertexCache {
  geometry: THREE.BufferGeometry;
  originalPositions: Float32Array;
  meshToModel: THREE.Matrix4;
  modelToMesh: THREE.Matrix4;
}

export interface StaticArmDropCache {
  meshes: StaticMeshVertexCache[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  armAxis: 'x' | 'z';
  upperSpanRatio: number;
  lastAppliedDeg: number;
}

/**
 * Pure math helper for unrigged static mesh T-Pose arm lowering:
 * softly rotates upper lateral arm vertices downward around the anatomical shoulder joint
 * (pivot calibrated from character height so arms drop cleanly from the deltoid without stubs).
 */
export function computeStaticArmDropVertex(
  x: number,
  y: number,
  z: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ?: number; maxZ?: number; armAxis?: 'x' | 'z' },
  armDropDeg: number,
): { x: number; y: number; z: number } {
  const deg = clampArmDropDeg(armDropDeg);
  if (deg <= 0) return { x, y, z };

  const armAxis = bounds.armAxis ?? 'x';
  const minLat = armAxis === 'z' ? (bounds.minZ ?? bounds.minX) : bounds.minX;
  const maxLat = armAxis === 'z' ? (bounds.maxZ ?? bounds.maxX) : bounds.maxX;
  const lat = armAxis === 'z' ? z : x;

  const width = Math.max(0.001, maxLat - minLat);
  const height = Math.max(0.001, bounds.maxY - bounds.minY);
  const cLat = (minLat + maxLat) * 0.5;
  const yNorm = (y - bounds.minY) / height;

  // Only affect upper torso/arm lateral envelope (above waist, below crown)
  if (yNorm < 0.44 || yNorm > 0.91) return { x, y, z };

  const dLat = lat - cLat;
  const absDLat = Math.abs(dLat);
  // Anatomical shoulder half-width (~9.5% of height), clamped cleanly for non-T-pose proportions
  const shoulderOffset = Math.min(width * 0.16, height * 0.098);
  if (absDLat <= shoulderOffset) return { x, y, z };

  const side = dLat >= 0 ? 1 : -1;
  const latBlend = Math.min(1, (absDLat - shoulderOffset) / Math.max(0.001, height * 0.068));
  const yLowBlend = Math.min(1, (yNorm - 0.44) / 0.11);
  const yHighBlend = Math.min(1, (0.91 - yNorm) / 0.08);
  const weight = latBlend * latBlend * (3 - 2 * latBlend) * Math.min(yLowBlend, yHighBlend);
  if (weight <= 0.0001) return { x, y, z };

  const shoulderLat = cLat + side * shoulderOffset;
  const shoulderY = bounds.minY + height * 0.785;
  const angle = degToRad(deg) * weight;

  const rLat = lat - shoulderLat;
  const rY = y - shoulderY;
  // Rotate +side clockwise (-angle) and -side counter-clockwise (+angle) so both arms drop toward -Y
  const theta = side > 0 ? -angle : angle;
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  const newLat = shoulderLat + rLat * c - rY * s;
  const newY = shoulderY + rLat * s + rY * c;

  return armAxis === 'z'
    ? { x, y: newY, z: newLat }
    : { x: newLat, y: newY, z };
}

/**
 * Detects whether an embedded AnimationClip is effectively a static / T-Pose / bind-pose clip
 * (very common in Tripo3D, Meshy, and Blender exports that include a frozen 1-pose clip).
 */
export function isStaticOrTPoseClip(clip: THREE.AnimationClip | null | undefined): boolean {
  if (!clip) return true;
  const name = (clip.name || '').trim().toLowerCase();
  if (/t[\s_-]?pose|a[\s_-]?pose|bind[\s_-]?pose|rest[\s_-]?pose|ref[\s_-]?pose|static/i.test(name)) {
    return true;
  }
  if (!Number.isFinite(clip.duration) || clip.duration < 0.12) {
    return true;
  }
  if (!clip.tracks || clip.tracks.length === 0) {
    return true;
  }

  let maxDelta = 0;
  for (const track of clip.tracks) {
    const stride = track.getValueSize();
    const vals = track.values;
    if (!vals || vals.length <= stride) continue;
    for (let i = stride; i < vals.length; i += stride) {
      for (let k = 0; k < stride; k++) {
        const d = Math.abs(vals[i + k] - vals[k]);
        if (d > maxDelta) maxDelta = d;
        if (maxDelta > 0.035) return false;
      }
    }
  }
  return maxDelta <= 0.035;
}

/**
 * Measures the current world-space angle (in degrees, 0°=straight down, 90°=horizontal T-Pose)
 * of the discovered upper arm bones relative to world -Y.
 */
export function measureSkeletonArmAngleDeg(
  model: THREE.Object3D,
  skeletonRig: HumanoidSkeletonRig,
): number {
  model.updateMatrixWorld(true);
  const worldDown = new THREE.Vector3(0, -1, 0);
  const bPos = new THREE.Vector3();
  const cPos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  let sumDeg = 0;
  let count = 0;

  for (const slot of ['leftUpperArm', 'rightUpperArm'] as const) {
    const entry = skeletonRig.bones[slot];
    if (!entry) continue;
    const child =
      entry.childBone ??
      (entry.bone.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined);
    if (!child) continue;
    entry.bone.getWorldPosition(bPos);
    child.getWorldPosition(cPos);
    dir.subVectors(cPos, bPos);
    if (dir.lengthSq() < 1e-6) continue;
    dir.normalize();
    sumDeg += (dir.angleTo(worldDown) * 180) / Math.PI;
    count++;
  }

  return count > 0 ? sumDeg / count : 0;
}

/**
 * Discovers humanoid bones on an imported GLB/GLTF/FBX model via BOTH name matching
 * AND 3D geometric bind-pose auto-discovery (for generic/numbered Tripo3D/Meshy/Blender rigs),
 * calibrating each bone's exact downward & swing axes with a live world-space sign verification
 * so arms ALWAYS drop downward even on mirrored/negative-scale skeletons.
 */
export function discoverHumanoidBones(model: THREE.Object3D): HumanoidSkeletonRig {
  model.updateMatrixWorld(true);
  const seenBones = new Set<THREE.Bone>();
  const allBones: THREE.Bone[] = [];

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      if (!seenBones.has(b)) {
        seenBones.add(b);
        allBones.push(b);
      }
    }
    const sm = obj as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh && sm.skeleton) {
      for (const b of sm.skeleton.bones) {
        if (!seenBones.has(b)) {
          seenBones.add(b);
          allBones.push(b);
        }
      }
    }
  });

  const bones: Partial<Record<HumanoidBoneSlot, BoundHumanoidBone>> = {};
  const modelWorldQuat = new THREE.Quaternion();
  model.getWorldQuaternion(modelWorldQuat);
  const invModelQuat = modelWorldQuat.clone().invert();

  const worldDown = new THREE.Vector3(0, -1, 0).applyQuaternion(modelWorldQuat).normalize();
  const worldRight = new THREE.Vector3(1, 0, 0).applyQuaternion(modelWorldQuat).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0).applyQuaternion(modelWorldQuat).normalize();

  const bindBone = (slot: HumanoidBoneSlot, bone: THREE.Bone) => {
    if (bones[slot]) return;
    const parentWorldQuat = new THREE.Quaternion();
    if (bone.parent) {
      bone.parent.getWorldQuaternion(parentWorldQuat);
    } else {
      parentWorldQuat.copy(modelWorldQuat);
    }
    const invParentQuat = parentWorldQuat.clone().invert();

    const boneWorldPos = new THREE.Vector3();
    bone.getWorldPosition(boneWorldPos);
    const childBone = bone.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
    const armDirWorld = new THREE.Vector3();
    if (childBone) {
      const childWorldPos = new THREE.Vector3();
      childBone.getWorldPosition(childWorldPos);
      armDirWorld.subVectors(childWorldPos, boneWorldPos);
    }
    if (armDirWorld.lengthSq() < 1e-5) {
      const fallbackDir =
        slot === 'leftUpperArm' || slot === 'leftForeArm'
          ? new THREE.Vector3(1, 0, 0)
          : slot === 'rightUpperArm' || slot === 'rightForeArm'
            ? new THREE.Vector3(-1, 0, 0)
            : new THREE.Vector3(0, -1, 0);
      armDirWorld.copy(fallbackDir).applyQuaternion(modelWorldQuat);
    } else {
      armDirWorld.normalize();
    }

    const downAxisWorld = new THREE.Vector3().crossVectors(armDirWorld, worldDown);
    if (downAxisWorld.lengthSq() < 1e-4) {
      const localBonePos = boneWorldPos.clone().applyQuaternion(invModelQuat);
      downAxisWorld.set(0, 0, localBonePos.x >= 0 ? -1 : 1).applyQuaternion(modelWorldQuat);
    } else {
      downAxisWorld.normalize();
    }

    const downAxis = downAxisWorld.clone().applyQuaternion(invParentQuat).normalize();
    const swingAxis = worldRight.clone().applyQuaternion(invParentQuat).normalize();
    const twistAxis = worldUp.clone().applyQuaternion(invParentQuat).normalize();
    const baseQuat = bone.quaternion.clone();

    // Live world-space downward sign self-test (auto-fixes negative-scale / mirrored rigs!)
    if ((slot === 'leftUpperArm' || slot === 'rightUpperArm') && childBone) {
      const beforePos = new THREE.Vector3();
      const afterPos = new THREE.Vector3();
      childBone.getWorldPosition(beforePos);
      const qTest = new THREE.Quaternion().setFromAxisAngle(downAxis, 0.28);
      bone.quaternion.copy(qTest).multiply(baseQuat);
      bone.updateMatrixWorld(true);
      childBone.getWorldPosition(afterPos);
      bone.quaternion.copy(baseQuat);
      bone.updateMatrixWorld(true);
      if (afterPos.y > beforePos.y) {
        downAxis.negate();
      }
    }

    bones[slot] = {
      bone,
      baseQuat,
      downAxis,
      swingAxis,
      twistAxis,
      childBone,
    };
  };

  // Pass 1: Standard name-based discovery
  for (const bone of allBones) {
    const slot = classifyBoneName(bone.name);
    if (slot && !bones[slot]) {
      bindBone(slot, bone);
    }
  }

  // Pass 2: 3D Geometric Auto-Discovery for generic/numbered/unrecognized bones (e.g. Bone_004, joint_12, Shoulder_L)
  if (allBones.length >= 4 && (!bones.leftUpperArm || !bones.rightUpperArm || !bones.leftUpLeg || !bones.rightUpLeg)) {
    const worldPositions = new Map<THREE.Bone, THREE.Vector3>();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const b of allBones) {
      const p = new THREE.Vector3();
      b.getWorldPosition(p);
      worldPositions.set(b, p);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const height = maxY - minY;
    if (height > 0.05) {
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      const useZAsLat = spanZ > spanX * 1.25;
      const getLat = (p: THREE.Vector3) => (useZAsLat ? p.z - cz : p.x - cx);

      const usedBones = new Set<THREE.Bone>(
        Object.values(bones)
          .filter((b): b is BoundHumanoidBone => Boolean(b))
          .map((b) => b.bone),
      );

      // Geometric Upper Arm discovery (shoulder band yNorm 0.55..0.92, pointing outward)
      if (!bones.leftUpperArm || !bones.rightUpperArm) {
        const targetShoulderLat = height * 0.11;
        const posCandidates: Array<{ bone: THREE.Bone; child: THREE.Bone; score: number }> = [];
        const negCandidates: Array<{ bone: THREE.Bone; child: THREE.Bone; score: number }> = [];

        for (const b of allBones) {
          if (usedBones.has(b)) continue;
          const p = worldPositions.get(b)!;
          const yNorm = (p.y - minY) / height;
          if (yNorm < 0.55 || yNorm > 0.92) continue;

          const child = b.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
          if (!child) continue;
          const cp = worldPositions.get(child) ?? new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
          const seg = cp.clone().sub(p);
          const len = seg.length();
          if (len < height * 0.04) continue;
          const segDir = seg.clone().divideScalar(len);

          const lat = getLat(p);
          const absLat = Math.abs(lat);
          const segLat = useZAsLat ? segDir.z : segDir.x;

          // Must sit near shoulder lateral band & point outward away from spine
          if (absLat < height * 0.035 || absLat > height * 0.34) continue;
          if (Math.abs(segLat) < 0.35) continue;
          if (Math.sign(segLat) !== Math.sign(lat)) continue;

          // Prefer bones whose child ALSO has a child bone (upperArm -> foreArm -> hand)
          const grandChild = child.children.find((c) => (c as THREE.Bone).isBone);
          const depthBonus = grandChild ? 0 : 0.25;
          const score = Math.abs(absLat - targetShoulderLat) / height + depthBonus;
          const entry = { bone: b, child, score };
          if (lat >= 0) posCandidates.push(entry);
          else negCandidates.push(entry);
        }

        posCandidates.sort((a, b) => a.score - b.score);
        negCandidates.sort((a, b) => a.score - b.score);

        if (!bones.leftUpperArm && posCandidates[0]) {
          bindBone('leftUpperArm', posCandidates[0].bone);
          usedBones.add(posCandidates[0].bone);
          if (!bones.leftForeArm && !usedBones.has(posCandidates[0].child)) {
            bindBone('leftForeArm', posCandidates[0].child);
            usedBones.add(posCandidates[0].child);
          }
        }
        if (!bones.rightUpperArm && negCandidates[0]) {
          bindBone('rightUpperArm', negCandidates[0].bone);
          usedBones.add(negCandidates[0].bone);
          if (!bones.rightForeArm && !usedBones.has(negCandidates[0].child)) {
            bindBone('rightForeArm', negCandidates[0].child);
            usedBones.add(negCandidates[0].child);
          }
        }
      }

      // Geometric Upper Leg discovery (hip band yNorm 0.34..0.64, pointing downward)
      if (!bones.leftUpLeg || !bones.rightUpLeg) {
        const posLegs: Array<{ bone: THREE.Bone; child: THREE.Bone; score: number }> = [];
        const negLegs: Array<{ bone: THREE.Bone; child: THREE.Bone; score: number }> = [];

        for (const b of allBones) {
          if (usedBones.has(b)) continue;
          const p = worldPositions.get(b)!;
          const yNorm = (p.y - minY) / height;
          if (yNorm < 0.34 || yNorm > 0.64) continue;
          const child = b.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
          if (!child) continue;
          const cp = worldPositions.get(child) ?? new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
          const seg = cp.clone().sub(p);
          const len = seg.length();
          if (len < height * 0.08) continue;
          if (seg.y / len > -0.6) continue;
          const lat = getLat(p);
          if (Math.abs(lat) < height * 0.025) continue;
          const score = Math.abs(yNorm - 0.5) + Math.abs(Math.abs(lat) - height * 0.06) / height;
          if (lat >= 0) posLegs.push({ bone: b, child, score });
          else negLegs.push({ bone: b, child, score });
        }

        posLegs.sort((a, b) => a.score - b.score);
        negLegs.sort((a, b) => a.score - b.score);

        if (!bones.leftUpLeg && posLegs[0]) {
          bindBone('leftUpLeg', posLegs[0].bone);
          if (!bones.leftLeg) bindBone('leftLeg', posLegs[0].child);
        }
        if (!bones.rightUpLeg && negLegs[0]) {
          bindBone('rightUpLeg', negLegs[0].bone);
          if (!bones.rightLeg) bindBone('rightLeg', negLegs[0].child);
        }
      }
    }
  }

  const rig: HumanoidSkeletonRig = {
    boneCount: allBones.length,
    bones,
  };
  rig.armAngleFromDownDeg = measureSkeletonArmAngleDeg(model, rig);
  return rig;
}

function buildStaticArmDropCache(
  model: THREE.Object3D,
  includeSkinnedFallback: boolean = false,
): StaticArmDropCache {
  model.updateMatrixWorld(true);
  const invModel = model.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const meshes: StaticMeshVertexCache[] = [];
  const v = new THREE.Vector3();

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!includeSkinnedFallback && (obj as THREE.SkinnedMesh).isSkinnedMesh) return;
    const pos = mesh.geometry?.getAttribute('position');
    if (!pos || pos.count === 0) return;

    const meshToModel = new THREE.Matrix4().multiplyMatrices(invModel, mesh.matrixWorld);
    const modelToMesh = meshToModel.clone().invert();
    const originalPositions = new Float32Array(pos.array.length);
    originalPositions.set(pos.array as ArrayLike<number>);

    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(meshToModel);
      box.expandByPoint(v);
    }

    meshes.push({
      geometry: mesh.geometry,
      originalPositions,
      meshToModel,
      modelToMesh,
    });
  });

  const minX = Number.isFinite(box.min.x) ? box.min.x : -0.5;
  const maxX = Number.isFinite(box.max.x) ? box.max.x : 0.5;
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
  const maxY = Number.isFinite(box.max.y) ? box.max.y : 1.8;
  const minZ = Number.isFinite(box.min.z) ? box.min.z : -0.5;
  const maxZ = Number.isFinite(box.max.z) ? box.max.z : 0.5;
  const height = Math.max(0.001, maxY - minY);

  // Measure upper-body horizontal span (yNorm 0.56..0.88) along X and Z to detect T-Pose / A-Pose automatically!
  let upMinX = Infinity;
  let upMaxX = -Infinity;
  let upMinZ = Infinity;
  let upMaxZ = -Infinity;
  for (const m of meshes) {
    const orig = m.originalPositions;
    const count = orig.length / 3;
    const step = Math.max(1, Math.floor(count / 4000));
    for (let i = 0; i < count; i += step) {
      v.set(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]).applyMatrix4(m.meshToModel);
      const yNorm = (v.y - minY) / height;
      if (yNorm >= 0.56 && yNorm <= 0.88) {
        if (v.x < upMinX) upMinX = v.x;
        if (v.x > upMaxX) upMaxX = v.x;
        if (v.z < upMinZ) upMinZ = v.z;
        if (v.z > upMaxZ) upMaxZ = v.z;
      }
    }
  }

  const upperSpanX = Number.isFinite(upMaxX - upMinX) ? upMaxX - upMinX : maxX - minX;
  const upperSpanZ = Number.isFinite(upMaxZ - upMinZ) ? upMaxZ - upMinZ : maxZ - minZ;
  const armAxis: 'x' | 'z' = upperSpanZ > upperSpanX * 1.25 ? 'z' : 'x';
  const upperSpanRatio = Math.max(upperSpanX, upperSpanZ) / height;

  return {
    meshes,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    armAxis,
    upperSpanRatio,
    lastAppliedDeg: 0,
  };
}

export interface ClipClassification {
  idle: string | null;
  walk: string | null;
  run: string | null;
  attack: string | null;
  jump: string | null;
  roll: string | null;
}

const IDLE_RE = /idle|stand|breath|wait|rest|parado|guard|pose/i;
const WALK_RE = /walk|andar|stride|march|stroll|step/i;
const RUN_RE = /run|sprint|correr|jog|dash|charge|fast/i;
const ATTACK_RE = /attack|punch|kick|slash|strike|hit|swing|combo|fight|soco|chute|claw/i;
const JUMP_RE = /jump|leap|hop|air|fall|salt/i;
const ROLL_RE = /roll|dodge|evade|tumble|dash|rolar/i;

/**
 * Classifies embedded animation clip names into locomotion/combat slots
 * with graceful fallbacks so any Tripo3D/Mixamo/Blender rig binds cleanly to WASD.
 */
export function classifyAnimationClips(clipNames: string[]): ClipClassification {
  if (clipNames.length === 0) {
    return { idle: null, walk: null, run: null, attack: null, jump: null, roll: null };
  }

  const pick = (re: RegExp): string | null => clipNames.find((n) => re.test(n)) ?? null;

  const idle = pick(IDLE_RE) ?? clipNames[0];
  const walk = pick(WALK_RE);
  const run = pick(RUN_RE);
  const attack = pick(ATTACK_RE);
  const jump = pick(JUMP_RE);
  const roll = pick(ROLL_RE);

  const resolvedWalk = walk ?? run ?? (clipNames.length > 1 ? clipNames[1] : clipNames[0]);
  const resolvedRun = run ?? walk ?? resolvedWalk;

  return {
    idle,
    walk: resolvedWalk,
    run: resolvedRun,
    attack,
    jump,
    roll,
  };
}

export interface ProceduralStaticPose {
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

/**
 * Computes smooth procedural locomotion & combat motion for static (unrigged) 3D meshes,
 * so even an unrigged Tripo3D mesh is immediately playable with WASD, Jump, 360° Roll, Punch & Kick.
 */
export function computeProceduralStaticPose(params: {
  time: number;
  action: string;
  actionProgress: number;
  punchStep: number;
  grounded: boolean;
  isSwimming: boolean;
  groundSpeed: number;
  speedNorm: number;
  walkDistance: number;
  leanPitch: number;
  leanRoll: number;
  vy: number;
}): ProceduralStaticPose {
  const {
    time,
    action,
    actionProgress,
    punchStep,
    grounded,
    isSwimming,
    groundSpeed,
    speedNorm,
    walkDistance,
    leanPitch,
    leanRoll,
    vy,
  } = params;

  let tiltX = 0;
  let tiltY = 0;
  let tiltZ = 0;
  let offsetY = 0;
  let scaleX = 1;
  let scaleY = 1;
  let scaleZ = 1;

  if (isSwimming) {
    const moving = groundSpeed > 0.8;
    const freq = moving ? 4.8 : 2.2;
    const stroke = Math.sin(time * freq);
    tiltX = moving ? 0.65 + Math.sin(time * freq * 0.5) * 0.08 : 0.18;
    tiltZ = moving ? stroke * 0.18 : Math.sin(time * 1.5) * 0.05;
    tiltY = moving ? Math.cos(time * freq) * 0.1 : 0;
    offsetY = Math.sin(time * 2.4) * 0.14;
  } else if (action === 'roll') {
    tiltX = actionProgress * Math.PI * 2;
    offsetY = -0.62 * Math.sin(actionProgress * Math.PI);
  } else if (
    action === 'punch1' ||
    action === 'punch2' ||
    action === 'aa_claw' ||
    action === 'q_leap' ||
    action === 'e_backstab'
  ) {
    const thrust = Math.sin(Math.min(1, actionProgress * 1.35) * Math.PI);
    const sign = action === 'punch1' || (action === 'aa_claw' && punchStep === 0) ? 1 : -1;
    tiltX = (action === 'q_leap' ? 0.38 : 0.24) * thrust;
    tiltY = (action === 'e_backstab' ? 0.82 : -0.62 * sign) * thrust;
    tiltZ = 0.1 * sign * thrust;
    offsetY = action === 'q_leap' ? 0.42 * thrust : 0.08 * thrust;
    scaleZ = 1 + 0.06 * thrust;
  } else if (action === 'e_shadow_dash') {
    tiltX = 0.38;
    tiltZ = -0.24;
  } else if (action === 'r_transform') {
    const roar = Math.sin(actionProgress * Math.PI);
    tiltX = -0.2 * roar;
    offsetY = 0.26 * roar;
    scaleX = 1 + 0.08 * roar;
    scaleY = 1 + 0.06 * roar;
    scaleZ = 1 + 0.08 * roar;
  } else if (action === 'kick' || action === 'air_kick') {
    const strike = Math.sin(Math.min(1, actionProgress * 1.2) * Math.PI);
    tiltY = actionProgress * Math.PI * 2;
    tiltZ = 0.32 * strike;
    offsetY = action === 'air_kick' ? 0.36 * strike : 0.12 * strike;
  } else if (!grounded) {
    tiltX = vy > 0 ? -0.1 : 0.16;
    const stretch = Math.min(0.08, Math.abs(vy) * 0.004);
    scaleY = 1 + stretch;
    scaleX = 1 - stretch * 0.45;
    scaleZ = 1 - stretch * 0.45;
  } else if (speedNorm > 0.05) {
    const phase = (walkDistance / WORLD_CONSTANTS.STRIDE_CYCLE_METERS) * Math.PI * 2;
    const amp = Math.min(1, Math.max(0.25, speedNorm));
    const stepWave = Math.abs(Math.sin(phase));
    tiltX = leanPitch + 0.06 * amp;
    tiltY = Math.sin(phase) * 0.09 * amp;
    tiltZ = leanRoll + Math.cos(phase) * 0.065 * amp;
    offsetY = stepWave * 0.22 * amp;
  } else {
    const breathe = Math.sin(time * 2.1);
    scaleY = 1 + breathe * 0.012;
    scaleX = 1 - breathe * 0.005;
    scaleZ = 1 - breathe * 0.005;
    tiltX = 0.015 + breathe * 0.012;
  }

  return { tiltX, tiltY, tiltZ, offsetY, scaleX, scaleY, scaleZ };
}

export interface LoadedGlbInstance {
  id: string;
  fileName: string;
  format: 'glb' | 'gltf' | 'obj' | 'fbx';
  targetHeight: number;
  pivotGroup: THREE.Group;
  normalizeGroup: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  clipNames: string[];
  classification: ClipClassification;
  actionsByName: Map<string, THREE.AnimationAction>;
  activeAction: THREE.AnimationAction | null;
  activeClipName: string;
  materials: Array<{
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    baseEmissive: THREE.Color;
  }>;
  normalization: NormalizationResult;
  scaleMultiplier: number;
  rotationDeg: number;
  armDropDeg: number;
  hasSkeleton: boolean;
  skeletonRig: HumanoidSkeletonRig;
  staticArmCache: StaticArmDropCache | null;
  selectedClip: string;
  ownsResources: boolean;
  dispose: () => void;
}

let _nextModelInstanceId = 1;
export function nextModelId(prefix: string): string {
  return `${prefix}_${_nextModelInstanceId++}`;
}

function disposeMaterialTextures(mat: THREE.Material): void {
  const rec = mat as unknown as Record<string, unknown>;
  const texKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'bumpMap',
    'displacementMap',
    'alphaMap',
    'lightMap',
    'specularMap',
    'clearcoatMap',
    'clearcoatNormalMap',
    'clearcoatRoughnessMap',
    'sheenColorMap',
    'sheenRoughnessMap',
    'transmissionMap',
    'thicknessMap',
  ];
  for (const key of texKeys) {
    const val = rec[key];
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
}

export function disposeObject3DTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          disposeMaterialTextures(mat);
          mat.dispose();
        }
      }
    }
  });
}

/**
 * Configures shadows, sRGB color space for Tripo3D/glTF/FBX color textures, anisotropy,
 * fallback PBR material for untextured OBJ meshes, and balanced lighting response.
 */
function configureImportedMaterials(
  model: THREE.Object3D,
  maxAnisotropy: number,
): Array<{
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  baseEmissive: THREE.Color;
}> {
  const tracked: Array<{
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    baseEmissive: THREE.Color;
  }> = [];
  const seen = new Set<THREE.Material>();

  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh && !(child as THREE.SkinnedMesh).isSkinnedMesh) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    if (!mesh.material) {
      mesh.material = new THREE.MeshStandardMaterial({
        color: 0x9aa4b0,
        roughness: 0.55,
        metalness: 0.18,
      });
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      let mat = mats[i];
      if (!mat) continue;

      // Upgrade legacy MeshPhongMaterial from OBJ/FBX to PBR MeshStandardMaterial while preserving textures
      if ((mat as THREE.MeshPhongMaterial).isMeshPhongMaterial) {
        const phong = mat as THREE.MeshPhongMaterial;
        const upgraded = new THREE.MeshStandardMaterial({
          color: phong.color ? phong.color.clone() : new THREE.Color(0xffffff),
          map: phong.map ?? null,
          normalMap: phong.normalMap ?? null,
          bumpMap: phong.bumpMap ?? null,
          emissive: phong.emissive ? phong.emissive.clone() : new THREE.Color(0x000000),
          emissiveMap: phong.emissiveMap ?? null,
          transparent: phong.transparent,
          opacity: phong.opacity,
          side: phong.side,
          roughness: 0.62,
          metalness: 0.15,
        });
        if (Array.isArray(mesh.material)) mesh.material[i] = upgraded;
        else mesh.material = upgraded;
        phong.dispose();
        mat = upgraded;
      }

      if (seen.has(mat)) continue;
      seen.add(mat);

      const std = mat as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
        std.map.needsUpdate = true;
      }
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        std.emissiveMap.needsUpdate = true;
      }
      if (std.normalMap) {
        std.normalMap.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
      }

      if (std.isMeshStandardMaterial || (std as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
        if (typeof std.envMapIntensity === 'number') {
          std.envMapIntensity = Math.max(std.envMapIntensity, 0.9);
        }
        if (std.metalness > 0.92 && std.roughness < 0.08) {
          std.roughness = 0.16;
        }
        std.needsUpdate = true;
        tracked.push({
          mat: std,
          baseEmissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
        });
      }
    }
  });

  return tracked;
}

function buildLoadedInstanceFromObject(params: {
  id: string;
  fileName: string;
  format: 'glb' | 'gltf' | 'obj' | 'fbx';
  model: THREE.Object3D;
  clips: THREE.AnimationClip[];
  targetHeight: number;
  maxAnisotropy: number;
  ownsResources: boolean;
}): { instance: LoadedGlbInstance; info: ImportedGlbInfo } {
  const { id, fileName, format, model, clips, targetHeight, maxAnisotropy, ownsResources } = params;

  const trackedMaterials = configureImportedMaterials(model, maxAnisotropy);
  const clipNames = clips.map((clip, index) => {
    const clean = clip.name?.trim();
    if (clean) return clean;
    clip.name = `Animacao_${index + 1}`;
    return clip.name;
  });

  const classification = classifyAnimationClips(clipNames);
  let mixer: THREE.AnimationMixer | null = null;
  const actionsByName = new Map<string, THREE.AnimationAction>();
  let activeAction: THREE.AnimationAction | null = null;
  let activeClipName = '';

  if (clips.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const name = clipNames[i];
      actionsByName.set(name, mixer.clipAction(clip));
    }

    const startName = classification.idle ?? clipNames[0];
    const startAction = actionsByName.get(startName) ?? null;
    if (startAction) {
      startAction.reset();
      startAction.setEffectiveWeight(1);
      startAction.setEffectiveTimeScale(1);
      startAction.play();
      activeAction = startAction;
      activeClipName = startName;
      mixer.update(0.001);
    }
  }

  const normalizeGroup = new THREE.Group();
  normalizeGroup.name = 'GlbNormalizeGroup';
  normalizeGroup.add(model);
  normalizeGroup.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(normalizeGroup);
  const norm = computeGlbNormalization(
    rawBox.min.x,
    rawBox.min.y,
    rawBox.min.z,
    rawBox.max.x,
    rawBox.max.y,
    rawBox.max.z,
    targetHeight,
  );

  normalizeGroup.scale.setScalar(norm.baseScale);
  normalizeGroup.position.set(norm.offsetX, norm.offsetY, norm.offsetZ);
  normalizeGroup.updateMatrixWorld(true);

  const pivotGroup = new THREE.Group();
  pivotGroup.name = 'GlbUserPivot';
  pivotGroup.add(normalizeGroup);

  const skeletonRig = discoverHumanoidBones(model);
  const hasSkeleton = skeletonRig.boneCount > 0;
  const hasArmBones = Boolean(skeletonRig.bones.leftUpperArm || skeletonRig.bones.rightUpperArm);
  const isHumanoidTarget = id.startsWith('char') || id.startsWith('enemy') || id.startsWith('dup');
  const staticArmCache = hasArmBones ? null : buildStaticArmDropCache(normalizeGroup, hasSkeleton);

  // Automatic Universal T-Pose / A-Pose Elimination (Rigged, Generic Bones, Static Clip, OR Static Mesh!)
  let defaultArmDropDeg = 0;
  let initialSelectedClip: string = 'auto';

  if (isHumanoidTarget) {
    if (hasArmBones) {
      const activeClipObj = activeClipName
        ? clips.find((c) => c.name === activeClipName) ?? clips[0]
        : null;
      const clipIsStatic = clips.length === 0 || isStaticOrTPoseClip(activeClipObj);
      const armAngleDeg = skeletonRig.armAngleFromDownDeg ?? 0;

      if (clipIsStatic) {
        // Static / unclipped or frozen T-Pose clip -> drop arms naturally & run procedural skeletal animation!
        defaultArmDropDeg =
          armAngleDeg > 32
            ? clampArmDropDeg(Math.max(46, Math.round(armAngleDeg - 16)))
            : 68;
        initialSelectedClip = 'procedural';
      } else if (armAngleDeg > 42) {
        // Embedded clip is playing, yet arms are still held out wide in T-Pose / wide A-Pose -> auto-drop on top!
        defaultArmDropDeg = clampArmDropDeg(Math.max(44, Math.round(armAngleDeg - 18)));
      }
    } else if (staticArmCache && staticArmCache.upperSpanRatio > 0.48) {
      // Static unrigged Tripo3D / Meshy humanoid in T-Pose (span/height > 0.68) or A-Pose (> 0.48)
      defaultArmDropDeg = staticArmCache.upperSpanRatio > 0.66 ? 68 : 44;
    }
  }

  const instance: LoadedGlbInstance = {
    id,
    fileName,
    format,
    targetHeight,
    pivotGroup,
    normalizeGroup,
    model,
    mixer,
    clips,
    clipNames,
    classification,
    actionsByName,
    activeAction,
    activeClipName,
    materials: trackedMaterials,
    normalization: norm,
    scaleMultiplier: 1.0,
    rotationDeg: 0,
    armDropDeg: defaultArmDropDeg,
    hasSkeleton,
    skeletonRig,
    staticArmCache,
    selectedClip: initialSelectedClip,
    ownsResources,
    dispose: () => {
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(model);
      }
      if (ownsResources) {
        disposeObject3DTree(pivotGroup);
      }
    },
  };

  if (defaultArmDropDeg > 0) {
    applyGlbArmDrop(instance, defaultArmDropDeg);
  }

  const info: ImportedGlbInfo = {
    id,
    loaded: true,
    fileName,
    format,
    scaleMultiplier: 1.0,
    rotationDeg: 0,
    animations: clipNames,
    selectedClip: initialSelectedClip,
    activeClipLabel:
      initialSelectedClip === 'procedural' && hasArmBones
        ? `Esqueleto Procedural (${skeletonRig.boneCount} ossos)`
        : clips.length > 0
          ? activeClipName
          : hasSkeleton
            ? `Esqueleto Procedural (${skeletonRig.boneCount} ossos)`
            : 'Procedural (Sem Rig)',
    hasRig: clips.length > 0 && initialSelectedClip !== 'procedural',
    hasSkeleton,
    boneCount: skeletonRig.boneCount,
    armDropDeg: defaultArmDropDeg,
    heightUnits: Number(targetHeight.toFixed(2)),
    error: null,
  };

  return { instance, info };
}

/**
 * Loads a local .GLB, .GLTF, .OBJ, or .FBX File via URL.createObjectURL,
 * normalizes its height and anchors soles/base exactly at Y = 0,
 * configures sRGB textures & shadows, and initializes AnimationMixer if animations exist.
 */
export async function loadGlbFromFile(
  file: File,
  maxAnisotropy: number = 4,
  targetHeight: number = WORLD_CONSTANTS.CHARACTER_HEIGHT,
  idPrefix: string = 'mdl',
): Promise<{ instance: LoadedGlbInstance; info: ImportedGlbInfo }> {
  const format = detectModelFormat(file.name);
  const objectUrl = URL.createObjectURL(file);

  let model: THREE.Object3D;
  let clips: THREE.AnimationClip[] = [];

  try {
    if (format === 'obj') {
      const loader = new OBJLoader();
      model = await new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          objectUrl,
          (obj) => resolve(obj),
          undefined,
          (err) => reject(err instanceof Error ? err : new Error('Falha ao decodificar arquivo .OBJ.')),
        );
      });
    } else if (format === 'fbx') {
      const loader = new FBXLoader();
      const fbx = await new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          objectUrl,
          (obj) => resolve(obj),
          undefined,
          (err) => reject(err instanceof Error ? err : new Error('Falha ao decodificar arquivo .FBX.')),
        );
      });
      model = fbx;
      clips = fbx.animations || [];
    } else {
      const loader = new GLTFLoader();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        loader.load(
          objectUrl,
          (result) => resolve(result),
          undefined,
          (err) => reject(err instanceof Error ? err : new Error('Falha ao decodificar arquivo .GLB/.GLTF.')),
        );
      });
      model = gltf.scene;
      clips = gltf.animations || [];
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return buildLoadedInstanceFromObject({
    id: nextModelId(idPrefix),
    fileName: file.name,
    format,
    model,
    clips,
    targetHeight,
    maxAnisotropy,
    ownsResources: true,
  });
}

/**
 * Safely duplicates a loaded 3D instance (static OR SkinnedMesh via SkeletonUtils.clone)
 * while sharing GPU geometries/textures for rock-solid 60 FPS!
 */
export function cloneLoadedGlbInstance(
  source: LoadedGlbInstance,
  maxAnisotropy: number = 4,
  idPrefix: string = 'dup',
): LoadedGlbInstance {
  const clonedModel = cloneSkinned(source.model);
  const { instance } = buildLoadedInstanceFromObject({
    id: nextModelId(idPrefix),
    fileName: source.fileName,
    format: source.format,
    model: clonedModel,
    clips: source.clips,
    targetHeight: source.targetHeight,
    maxAnisotropy,
    ownsResources: false,
  });
  applyGlbTransform(instance, source.scaleMultiplier, source.rotationDeg);
  return instance;
}

export function applyGlbTransform(
  instance: LoadedGlbInstance,
  scaleMultiplier: number,
  rotationDeg: number,
): void {
  const s = clampGlbScale(scaleMultiplier);
  const r = normalizeRotationDeg(rotationDeg);
  instance.scaleMultiplier = s;
  instance.rotationDeg = r;
  instance.pivotGroup.scale.setScalar(s);
  instance.pivotGroup.rotation.y = degToRad(r);
}

const _tmpBoneQ = new THREE.Quaternion();
const _tmpSwingQ = new THREE.Quaternion();
const _tmpTwistQ = new THREE.Quaternion();
const _tmpVert = new THREE.Vector3();

/**
 * Applies the T-Pose Fix arm-lowering angle (0°..80°) directly onto SkinnedMesh upper-arm bones,
 * or softly deforms upper lateral arm vertices when the mesh has no skeleton.
 */
export function applyGlbArmDrop(instance: LoadedGlbInstance, armDropDeg: number): void {
  const clamped = clampArmDropDeg(armDropDeg);
  instance.armDropDeg = clamped;

  const { leftUpperArm, rightUpperArm, leftForeArm, rightForeArm } = instance.skeletonRig.bones;
  const hasArmBones = Boolean(leftUpperArm || rightUpperArm);

  if (instance.hasSkeleton && hasArmBones) {
    const dropRad = degToRad(clamped);
    if (leftUpperArm) {
      _tmpBoneQ.setFromAxisAngle(leftUpperArm.downAxis, dropRad);
      leftUpperArm.bone.quaternion.copy(_tmpBoneQ).multiply(leftUpperArm.baseQuat);
    }
    if (rightUpperArm) {
      _tmpBoneQ.setFromAxisAngle(rightUpperArm.downAxis, dropRad);
      rightUpperArm.bone.quaternion.copy(_tmpBoneQ).multiply(rightUpperArm.baseQuat);
    }
    // Natural relaxed forearm bend when lowering arms out of T-Pose
    const elbowBend = clamped > 10 ? degToRad(Math.min(18, clamped * 0.25)) : 0;
    if (leftForeArm) {
      _tmpBoneQ.setFromAxisAngle(leftForeArm.swingAxis, -elbowBend);
      leftForeArm.bone.quaternion.copy(_tmpBoneQ).multiply(leftForeArm.baseQuat);
    }
    if (rightForeArm) {
      _tmpBoneQ.setFromAxisAngle(rightForeArm.swingAxis, -elbowBend);
      rightForeArm.bone.quaternion.copy(_tmpBoneQ).multiply(rightForeArm.baseQuat);
    }
    return;
  }

  // Unrigged static mesh (or dummy single-bone rig) fallback: deform upper lateral arm vertices smoothly
  const cache = instance.staticArmCache;
  if (!cache || cache.lastAppliedDeg === clamped) return;
  cache.lastAppliedDeg = clamped;
  const bounds = {
    minX: cache.minX,
    maxX: cache.maxX,
    minY: cache.minY,
    maxY: cache.maxY,
    minZ: cache.minZ,
    maxZ: cache.maxZ,
    armAxis: cache.armAxis,
  };

  for (const m of cache.meshes) {
    const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    const orig = m.originalPositions;
    if (clamped === 0) {
      (pos.array as Float32Array).set(orig);
      pos.needsUpdate = true;
      continue;
    }
    for (let i = 0; i < pos.count; i++) {
      const ox = orig[i * 3];
      const oy = orig[i * 3 + 1];
      const oz = orig[i * 3 + 2];
      _tmpVert.set(ox, oy, oz).applyMatrix4(m.meshToModel);
      const out = computeStaticArmDropVertex(_tmpVert.x, _tmpVert.y, _tmpVert.z, bounds, clamped);
      if (out.x !== _tmpVert.x || out.y !== _tmpVert.y || out.z !== _tmpVert.z) {
        _tmpVert.set(out.x, out.y, out.z).applyMatrix4(m.modelToMesh);
        pos.setXYZ(i, _tmpVert.x, _tmpVert.y, _tmpVert.z);
      } else {
        pos.setXYZ(i, ox, oy, oz);
      }
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }
}

export interface ProceduralBonePoseParams {
  time: number;
  action: string;
  actionProgress: number;
  punchStep: number;
  grounded: boolean;
  isSwimming: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  crouchBlend: number;
  groundSpeed: number;
  speedNorm: number;
  walkDistance: number;
}

/**
 * Drives real humanoid bones (arms, thighs, knees, spine, neck) on rigged .GLB/.FBX models:
 * - When no embedded animation clip is driving the rig, runs full T-Pose fix + sinusoidal walk/sprint/crouch/combat!
 * - When an embedded clip IS playing and armDropDeg > 0, applies additive downward arm drop + subtle elbow bend!
 */
export function applyGlbSkeletonPose(
  instance: LoadedGlbInstance,
  params: ProceduralBonePoseParams,
  clipIsDriving: boolean,
): void {
  if (!instance.hasSkeleton) return;
  const bones = instance.skeletonRig.bones;
  const dropRad = degToRad(clampArmDropDeg(instance.armDropDeg));

  if (clipIsDriving) {
    // Additive T-Pose arm lowering on top of mixer pose whenever armDropDeg > 0
    if (dropRad > 0.001) {
      if (bones.leftUpperArm) {
        _tmpBoneQ.setFromAxisAngle(bones.leftUpperArm.downAxis, dropRad);
        bones.leftUpperArm.bone.quaternion.premultiply(_tmpBoneQ);
      }
      if (bones.rightUpperArm) {
        _tmpBoneQ.setFromAxisAngle(bones.rightUpperArm.downAxis, dropRad);
        bones.rightUpperArm.bone.quaternion.premultiply(_tmpBoneQ);
      }
      const elbowBend = degToRad(Math.min(16, instance.armDropDeg * 0.2));
      if (elbowBend > 0.01) {
        if (bones.leftForeArm) {
          _tmpBoneQ.setFromAxisAngle(bones.leftForeArm.swingAxis, -elbowBend);
          bones.leftForeArm.bone.quaternion.premultiply(_tmpBoneQ);
        }
        if (bones.rightForeArm) {
          _tmpBoneQ.setFromAxisAngle(bones.rightForeArm.swingAxis, -elbowBend);
          bones.rightForeArm.bone.quaternion.premultiply(_tmpBoneQ);
        }
      }
    }
    return;
  }

  const {
    time,
    action,
    actionProgress,
    punchStep,
    isSwimming,
    isSprinting,
    crouchBlend,
    groundSpeed,
    speedNorm,
    walkDistance,
  } = params;

  const phase = (walkDistance / WORLD_CONSTANTS.STRIDE_CYCLE_METERS) * Math.PI * 2;
  const moveAmp = Math.min(1.25, Math.max(0, speedNorm * (isSprinting ? 1.25 : 1.0)));
  const s = Math.sin(phase);
  const c = Math.cos(phase);

  let lArmSwing = 0;
  let rArmSwing = 0;
  let lElbowBend = 0.24;
  let rElbowBend = 0.24;
  let lThighSwing = 0;
  let rThighSwing = 0;
  let lKneeBend = 0.06;
  let rKneeBend = 0.06;
  let spinePitch = 0.03 + crouchBlend * 0.26;
  let spineTwist = 0;
  let neckPitch = -crouchBlend * 0.16;

  if (isSwimming) {
    const moving = groundSpeed > 0.8;
    const freq = moving ? 4.8 : 2.2;
    const st = Math.sin(time * freq);
    lArmSwing = moving ? -1.25 + st * 0.8 : -0.45 + st * 0.3;
    rArmSwing = moving ? -1.25 - st * 0.8 : -0.45 - st * 0.3;
    lThighSwing = st * 0.42;
    rThighSwing = -st * 0.42;
    lKneeBend = 0.32 + Math.abs(Math.cos(time * freq)) * 0.32;
    rKneeBend = 0.32 + Math.abs(st) * 0.32;
  } else if (
    action === 'punch1' ||
    action === 'punch2' ||
    action === 'aa_claw' ||
    action === 'q_leap' ||
    action === 'e_backstab'
  ) {
    const thrust = Math.sin(Math.min(1, actionProgress * 1.4) * Math.PI);
    const rightSide = action === 'punch1' || (action === 'aa_claw' && punchStep === 0);
    if (rightSide) {
      rArmSwing = -1.45 * thrust;
      lArmSwing = 0.35 * thrust;
      spineTwist = -0.42 * thrust;
    } else {
      lArmSwing = -1.45 * thrust;
      rArmSwing = 0.35 * thrust;
      spineTwist = 0.42 * thrust;
    }
    spinePitch += 0.16 * thrust;
  } else if (action === 'kick' || action === 'air_kick') {
    const strike = Math.sin(Math.min(1, actionProgress * 1.25) * Math.PI);
    rThighSwing = -1.35 * strike;
    rKneeBend = 0.15;
    lArmSwing = -0.55 * strike;
    rArmSwing = 0.55 * strike;
  } else if (action === 'roll') {
    lThighSwing = -1.1;
    rThighSwing = -1.1;
    lKneeBend = 1.65;
    rKneeBend = 1.65;
    spinePitch = 0.65;
  } else if (moveAmp > 0.06) {
    const legAmp = crouchBlend > 0.3 ? 0.52 : 0.72;
    lThighSwing = -s * legAmp * moveAmp - crouchBlend * 0.38;
    rThighSwing = s * legAmp * moveAmp - crouchBlend * 0.38;
    lKneeBend = Math.max(0.08, (c * 0.55 + 0.4) * moveAmp) + crouchBlend * 0.68;
    rKneeBend = Math.max(0.08, (-c * 0.55 + 0.4) * moveAmp) + crouchBlend * 0.68;
    lArmSwing = s * 0.6 * moveAmp;
    rArmSwing = -s * 0.6 * moveAmp;
    lElbowBend = 0.28 + Math.max(0, -s) * 0.35 * moveAmp;
    rElbowBend = 0.28 + Math.max(0, s) * 0.35 * moveAmp;
    spineTwist = -s * 0.14 * moveAmp;
    spinePitch += (isSprinting ? 0.18 : 0.08) * moveAmp;
  } else {
    const breathe = Math.sin(time * 2.1);
    spinePitch += breathe * 0.02;
    lThighSwing = -crouchBlend * 0.42;
    rThighSwing = -crouchBlend * 0.42;
    lKneeBend = 0.06 + crouchBlend * 0.78;
    rKneeBend = 0.06 + crouchBlend * 0.78;
    lArmSwing = breathe * 0.025;
    rArmSwing = -breathe * 0.025;
  }

  const setLimb = (
    slot: BoundHumanoidBone | undefined,
    dropAngle: number,
    swingAngle: number,
    twistAngle: number = 0,
  ) => {
    if (!slot) return;
    slot.bone.quaternion.copy(slot.baseQuat);
    if (Math.abs(dropAngle) > 0.0005) {
      _tmpBoneQ.setFromAxisAngle(slot.downAxis, dropAngle);
      slot.bone.quaternion.premultiply(_tmpBoneQ);
    }
    if (Math.abs(swingAngle) > 0.0005) {
      _tmpSwingQ.setFromAxisAngle(slot.swingAxis, swingAngle);
      slot.bone.quaternion.premultiply(_tmpSwingQ);
    }
    if (Math.abs(twistAngle) > 0.0005) {
      _tmpTwistQ.setFromAxisAngle(slot.twistAxis, twistAngle);
      slot.bone.quaternion.premultiply(_tmpTwistQ);
    }
  };

  setLimb(bones.leftUpperArm, dropRad, lArmSwing);
  setLimb(bones.rightUpperArm, dropRad, rArmSwing);
  setLimb(bones.leftForeArm, 0, -lElbowBend);
  setLimb(bones.rightForeArm, 0, -rElbowBend);
  setLimb(bones.leftUpLeg, 0, lThighSwing);
  setLimb(bones.rightUpLeg, 0, rThighSwing);
  setLimb(bones.leftLeg, 0, lKneeBend);
  setLimb(bones.rightLeg, 0, rKneeBend);
  setLimb(bones.spine, 0, spinePitch, spineTwist);
  setLimb(bones.neck, 0, neckPitch);
}

export function crossFadeGlbClip(
  instance: LoadedGlbInstance,
  targetName: string,
  fadeSec: number = 0.2,
): void {
  if (!instance.mixer || instance.activeClipName === targetName) return;
  const next = instance.actionsByName.get(targetName);
  if (!next) return;

  next.enabled = true;
  next.reset();
  next.setEffectiveWeight(1);
  next.play();

  if (instance.activeAction && instance.activeAction !== next) {
    instance.activeAction.crossFadeTo(next, fadeSec, true);
  }
  instance.activeAction = next;
  instance.activeClipName = targetName;
}
