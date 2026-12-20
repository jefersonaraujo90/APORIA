import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayableHeroId } from './alcyoneKit';
import { WORLD_CONSTANTS, type PlayerSimState } from './combat';
import {
  applyGlbSkeletonPose,
  applyGlbTransform,
  clampGlbScale,
  computeProceduralStaticPose,
  crossFadeGlbClip,
  degToRad,
  discoverHumanoidBones,
  getSocketPreset,
  normalizeRotationDeg360,
  type AttachedAccessoryInfo,
  type LoadedGlbInstance,
} from './glbImporter';

export interface AttachedAccessoryRuntime {
  info: AttachedAccessoryInfo;
  instance: LoadedGlbInstance;
  holderGroup: THREE.Group;
}

export const XBOT_GLB_URL = 'https://threejs.org/examples/models/gltf/Xbot.glb';

export type LocomotionClipName = 'idle' | 'walk' | 'run';

export interface SamiraRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  fallbackGroup: THREE.Group;
  xbotContainer: THREE.Group;
  // Fallback procedural rig references (used strictly while Xbot.glb downloads)
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  sashChain: THREE.Group[];
  // VFX anchors (re-bound to Xbot hand/foot bones once loaded)
  rightFistAnchor: THREE.Object3D;
  leftFistAnchor: THREE.Object3D;
  rightFootAnchor: THREE.Object3D;
  contactShadow: THREE.Mesh;
  // Hero switching (Samira <-> Alcyone Black Knight + Glowing Chest Rune + Articulated Crimson Cape)
  heroId: PlayableHeroId;
  alcyoneAttachGroup: THREE.Group;
  alcyoneCapeSegs: THREE.Group[];
  alcyoneLeftWing: THREE.Group;
  alcyoneRightWing: THREE.Group;
  alcyoneRuneMat: THREE.MeshStandardMaterial;
  alcyoneCapeMat: THREE.MeshStandardMaterial;
  alcyoneAuraLight: THREE.PointLight;
  // Samira 3D Dynamic ENE Tattoos (Legs / Arms / Crystal-Blue Eyes)
  samiraTattooGroup: THREE.Group;
  samiraLegTattoos: THREE.Group;
  samiraArmTattoos: THREE.Group;
  samiraEyeGlows: THREE.Group;
  samiraLegMat: THREE.MeshStandardMaterial;
  samiraArmMat: THREE.MeshStandardMaterial;
  samiraEyeMat: THREE.MeshStandardMaterial;
  samiraTattooLight: THREE.PointLight;
  applyHeroAppearance: (heroId: PlayableHeroId) => void;
  // GLTF Xbot AnimationMixer state
  isGltfLoaded: boolean;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<LocomotionClipName, THREE.AnimationAction>>;
  activeAction: THREE.AnimationAction | null;
  activeClipName: LocomotionClipName;
  xbotRightArmBone: THREE.Object3D | null;
  xbotLeftArmBone: THREE.Object3D | null;
  xbotSpineBone: THREE.Object3D | null;
  xbotAutoArmDropRad: number;
  xbotLeftDownAxis: THREE.Vector3 | null;
  xbotRightDownAxis: THREE.Vector3 | null;
  // User-imported .GLB/.GLTF/.OBJ/.FBX player model slot & body-attached accessories
  customGlbContainer: THREE.Group;
  customGlb: LoadedGlbInstance | null;
  accessoryRootGroup: THREE.Group;
  accessories: AttachedAccessoryRuntime[];
  setCustomGlb: (instance: LoadedGlbInstance | null, disposePrevious?: boolean) => void;
  updateCustomGlbTransform: (scaleMultiplier: number, rotationDeg: number) => void;
  setCustomGlbSelectedClip: (clipName: string) => void;
  attachAccessory: (instance: LoadedGlbInstance, info: AttachedAccessoryInfo) => AttachedAccessoryRuntime;
  updateAccessory: (id: string, patch: Partial<AttachedAccessoryInfo>) => AttachedAccessoryInfo | null;
  removeAccessory: (id: string) => boolean;
  dispose: () => void;
}

const HIP_PIVOT_Y = WORLD_CONSTANTS.CHARACTER_HEIGHT * 0.52;
const FALLBACK_BASE_HEIGHT = 1.76;
const FALLBACK_SCALE = WORLD_CONSTANTS.CHARACTER_HEIGHT / FALLBACK_BASE_HEIGHT;

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function createAnatomicalLathe(
  points: [number, number][],
  radialSegments = 18,
  scaleX = 1,
  scaleZ = 1,
): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, radialSegments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Loads the official Three.js articulated humanoid mannequin (Xbot.glb) via GLTFLoader,
 * scales it to exact 4.3 World Units (1,91m), enables shadows on all SkinnedMeshes,
 * binds AnimationMixer with 0.2s crossFadeTo ('idle', 'walk', 'run'), AND supports instant
 * real-time swap between Samira and Alcyone (Cavaleiro Negro armor #0d1117, metalness 0.85,
 * roughness 0.25, glowing crimson chest rune, and articulated 3D crimson cape that expands into
 * colossal wings during [R] Manto da Condenação!).
 */
export function createSamiraModel(contactShadowTex: THREE.CanvasTexture): SamiraRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  let disposed = false;

  const root = new THREE.Group();
  root.name = 'XbotHumanoidRoot';

  const shadowGeo = track(new THREE.PlaneGeometry(3.45, 3.45));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.05;
  root.add(contactShadow);

  const bodyTilt = new THREE.Group();
  bodyTilt.position.y = HIP_PIVOT_Y;
  root.add(bodyTilt);

  const xbotContainer = new THREE.Group();
  xbotContainer.name = 'XbotGLTFContainer';
  xbotContainer.position.y = -HIP_PIVOT_Y;
  xbotContainer.visible = false;
  bodyTilt.add(xbotContainer);

  const customGlbContainer = new THREE.Group();
  customGlbContainer.name = 'CustomPlayerGLBContainer';
  customGlbContainer.position.y = -HIP_PIVOT_Y;
  customGlbContainer.visible = false;
  bodyTilt.add(customGlbContainer);

  const accessoryRootGroup = new THREE.Group();
  accessoryRootGroup.name = 'BodyAttachedAccessoriesGroup';
  accessoryRootGroup.position.y = -HIP_PIVOT_Y;
  bodyTilt.add(accessoryRootGroup);

  // --- ALCYONE BLACK KNIGHT MATERIALS (EXACT SPEC: #0d1117, metalness 0.85, roughness 0.25) ---
  const alcyoneArmorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d1117,
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  const alcyoneJointMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      metalness: 0.78,
      roughness: 0.34,
      emissive: new THREE.Color(0x280408),
      emissiveIntensity: 0.45,
    }),
  );
  const alcyoneRuneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb81422,
      emissive: new THREE.Color(0x990c18),
      emissiveIntensity: 1.35,
      roughness: 0.35,
      metalness: 0.2,
    }),
  );
  // Heavy somber tattered dark crimson fabric (#38060a, roughness 0.85, zero neon glow!)
  const alcyoneCapeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38060a,
      emissive: new THREE.Color(0x120203),
      emissiveIntensity: 0.14,
      roughness: 0.85,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const alcyoneCapeTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x160406,
      roughness: 0.65,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
  );

  // --- ALCYONE 3D ATTACHMENT RIG (Glowing Chest Rune + Articulated 3-Segment Crimson Cape + Colossal Tr. Wings) ---
  // Built in world-scale units (for 4.3u character, shoulder height ~3.35u above feet => +1.12u above HIP_PIVOT_Y)
  const alcyoneAttachGroup = new THREE.Group();
  alcyoneAttachGroup.name = 'AlcyoneKnightAttachments';
  alcyoneAttachGroup.position.set(0, 1.02, 0);
  alcyoneAttachGroup.visible = false;
  bodyTilt.add(alcyoneAttachGroup);

  // 1. Glowing Bright Crimson Runic Sigil on the Center of the Chest (front +Z of character)
  const chestRuneGroup = new THREE.Group();
  chestRuneGroup.position.set(0, -0.1, 0.37);
  alcyoneAttachGroup.add(chestRuneGroup);

  const runeDiamondGeo = track(new THREE.OctahedronGeometry(0.18, 0));
  runeDiamondGeo.scale(0.85, 1.38, 0.28);
  const runeCore = new THREE.Mesh(runeDiamondGeo, alcyoneRuneMat);
  chestRuneGroup.add(runeCore);

  const runeRingGeo = track(new THREE.TorusGeometry(0.24, 0.028, 8, 6));
  const runeRing = new THREE.Mesh(runeRingGeo, alcyoneRuneMat);
  chestRuneGroup.add(runeRing);

  const runeCrossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.56, 0.04)), alcyoneRuneMat);
  chestRuneGroup.add(runeCrossV);
  const runeCrossH = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.045, 0.04)), alcyoneRuneMat);
  runeCrossH.position.y = 0.06;
  chestRuneGroup.add(runeCrossH);

  // 2. Dark Knight Sculpted Shoulder Pauldrons & Clasp
  const collarClasp = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.46, 0.085, 8, 18, Math.PI * 1.15)),
    alcyoneCapeTrimMat,
  );
  collarClasp.rotation.x = Math.PI / 2;
  collarClasp.rotation.z = Math.PI * 0.92;
  collarClasp.position.set(0, 0.14, -0.06);
  alcyoneAttachGroup.add(collarClasp);

  const pauldronGeo = track(new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, alcyoneArmorMat);
    pauldron.position.set(side * 0.56, 0.04, 0);
    pauldron.rotation.z = -side * 0.42;
    pauldron.scale.set(1.1, 0.85, 1.15);
    pauldron.castShadow = true;
    alcyoneAttachGroup.add(pauldron);
  }

  // 3. Articulated 3-Segment 3D Crimson Cape draped cleanly from upper back (-Z)
  const alcyoneCapeSegs: THREE.Group[] = [];
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.12, -0.34);
  alcyoneAttachGroup.add(capePivot);

  const segWidths = [
    [0.86, 1.08, 0.98],
    [1.08, 1.38, 0.98],
    [1.38, 1.66, 0.98],
  ];
  let parentCape: THREE.Object3D = capePivot;
  for (let i = 0; i < 3; i++) {
    const segGroup = new THREE.Group();
    if (i > 0) segGroup.position.set(0, -0.95, 0);
    const [topW, botW, h] = segWidths[i];
    const shape = new THREE.Shape();
    shape.moveTo(-topW * 0.5, 0);
    shape.lineTo(topW * 0.5, 0);
    shape.lineTo(botW * 0.5, -h);
    if (i === 2) {
      shape.lineTo(botW * 0.28, -h + 0.28);
      shape.lineTo(0, -h - 0.24);
      shape.lineTo(-botW * 0.28, -h + 0.28);
    }
    shape.lineTo(-botW * 0.5, -h);
    shape.closePath();

    const segGeo = track(new THREE.ShapeGeometry(shape, 5));
    const sp = segGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < sp.count; v++) {
      const vx = sp.getX(v);
      const vy = sp.getY(v);
      // Draped vertical cloth pleat curvature
      const pleat = Math.cos(vx * 5.2) * 0.08;
      sp.setZ(v, -Math.abs(vx) * 0.16 + vy * 0.05 + pleat);
    }
    segGeo.computeVertexNormals();

    const segMesh = new THREE.Mesh(segGeo, alcyoneCapeMat);
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    segGroup.add(segMesh);
    parentCape.add(segGroup);
    alcyoneCapeSegs.push(segGroup);
    parentCape = segGroup;
  }

  // 4. Heavy Somber Tattered Shoulder-Mantle Shrouds (drape imposingly over shoulders & billow during [R] Manto da Condenação — ZERO neon bat wings!)
  const buildShadowMantleDrape = (side: -1 | 1): THREE.Group => {
    const drapeGroup = new THREE.Group();
    drapeGroup.position.set(side * 0.42, 0.14, -0.18);

    // Heavy tattered cloth shroud wrapping from shoulder downward in ragged dark-crimson folds
    const drapeShape = new THREE.Shape();
    drapeShape.moveTo(0, 0.22);
    drapeShape.quadraticCurveTo(side * 0.78, 0.28, side * 1.38, -0.28);
    drapeShape.quadraticCurveTo(side * 1.65, -1.25, side * 1.48, -2.55);
    drapeShape.lineTo(side * 1.05, -2.18);
    drapeShape.lineTo(side * 0.82, -3.15);
    drapeShape.lineTo(side * 0.44, -2.42);
    drapeShape.lineTo(side * 0.14, -3.28);
    drapeShape.lineTo(0, -2.6);
    drapeShape.closePath();

    const drapeGeo = track(new THREE.ShapeGeometry(drapeShape, 6));
    const dp = drapeGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < dp.count; v++) {
      const vx = dp.getX(v);
      const vy = dp.getY(v);
      // Natural draped shoulder wrap curving slightly forward around shoulders and billowing back
      const wrapZ = Math.cos(vx * 1.45) * 0.24 - Math.abs(vx) * 0.28 + Math.sin(vx * 5.2) * 0.06 + vy * 0.06;
      dp.setZ(v, wrapZ);
    }
    drapeGeo.computeVertexNormals();

    const drapeMesh = new THREE.Mesh(drapeGeo, alcyoneCapeMat);
    drapeMesh.castShadow = true;
    drapeMesh.receiveShadow = true;
    drapeGroup.add(drapeMesh);

    // Somber dark collar-cowl trim hugging the upper shoulder fold
    const cowlGeo = track(new THREE.SphereGeometry(0.46, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const cowlMesh = new THREE.Mesh(cowlGeo, alcyoneCapeTrimMat);
    cowlMesh.position.set(side * 0.24, 0.08, 0.05);
    cowlMesh.scale.set(1.25, 0.65, 1.35);
    drapeGroup.add(cowlMesh);

    drapeGroup.scale.set(0.01, 0.01, 0.01);
    drapeGroup.visible = false;
    alcyoneAttachGroup.add(drapeGroup);
    return drapeGroup;
  };

  const alcyoneLeftWing = buildShadowMantleDrape(-1);
  const alcyoneRightWing = buildShadowMantleDrape(1);

  // Subtle non-shadow-casting dark crimson chest rune fill light (castShadow = false for 60 FPS!)
  const alcyoneAuraLight = new THREE.PointLight(0x8c0c18, 0, 12.0, 1.8);
  alcyoneAuraLight.castShadow = false;
  alcyoneAuraLight.position.set(0, 0.1, 0.65);
  alcyoneAttachGroup.add(alcyoneAuraLight);

  // --- SAMIRA 3D DYNAMIC ENE TATTOOS (Pernas / Braços / Olhos Azul-Cristal) ---
  const samiraTattooGroup = new THREE.Group();
  samiraTattooGroup.name = 'SamiraEneTattoos';
  samiraTattooGroup.position.set(0, 0, 0);
  bodyTilt.add(samiraTattooGroup);

  const samiraLegMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const samiraArmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf6c98e,
      emissive: new THREE.Color(0xeab308),
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const samiraEyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.3,
      roughness: 0.12,
      metalness: 0.1,
    }),
  );

  // Leg ENE rune bands (hugging thighs and shins relative to HIP_PIVOT_Y)
  const samiraLegTattoos = new THREE.Group();
  const legRingGeo = track(new THREE.TorusGeometry(0.155, 0.015, 6, 18));
  for (const side of [-1, 1]) {
    for (const yOff of [-0.55, -0.98, -1.46]) {
      const band = new THREE.Mesh(legRingGeo, samiraLegMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(side * 0.21, yOff, 0.01);
      band.scale.setScalar(yOff < -1.1 ? 0.78 : 0.96);
      samiraLegTattoos.add(band);
    }
  }
  samiraTattooGroup.add(samiraLegTattoos);

  // Arm ENE rune rings & sigils (hugging shoulders & forearms relative to HIP_PIVOT_Y)
  const samiraArmTattoos = new THREE.Group();
  const armRingGeo = track(new THREE.TorusGeometry(0.115, 0.014, 6, 16));
  const armSigilGeo = track(new THREE.OctahedronGeometry(0.058, 0));
  for (const side of [-1, 1]) {
    for (const yOff of [0.92, 0.62, 0.30]) {
      const band = new THREE.Mesh(armRingGeo, samiraArmMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(side * 0.49, yOff, 0.03);
      samiraArmTattoos.add(band);
    }
    const sigil = new THREE.Mesh(armSigilGeo, samiraArmMat);
    sigil.position.set(side * 0.51, 0.76, 0.10);
    sigil.scale.set(0.6, 1.25, 0.4);
    samiraArmTattoos.add(sigil);
  }
  samiraTattooGroup.add(samiraArmTattoos);

  // Crystal-Blue Eyes glowing sharply in darkness
  const samiraEyeGlows = new THREE.Group();
  const eyeOrbGeo = track(new THREE.SphereGeometry(0.042, 8, 8));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeOrbGeo, samiraEyeMat);
    eye.position.set(side * 0.095, 1.66, 0.23);
    samiraEyeGlows.add(eye);
  }
  const browArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.19, 0.014, 6, 16, Math.PI * 0.75)), samiraEyeMat);
  browArc.position.set(0, 1.72, 0.18);
  browArc.rotation.z = Math.PI * 0.125;
  samiraEyeGlows.add(browArc);
  samiraTattooGroup.add(samiraEyeGlows);

  const samiraTattooLight = new THREE.PointLight(0x38bdf8, 0, 8.5, 1.8);
  samiraTattooLight.castShadow = false;
  samiraTattooLight.position.set(0, 0.75, 0.55);
  samiraTattooGroup.add(samiraTattooLight);

  // --- CLEAN PROCEDURAL FALLBACK MANNEQUIN (scaled to 4.3u, shown ONLY while Xbot.glb downloads) ---
  const fallbackGroup = new THREE.Group();
  fallbackGroup.name = 'ProceduralFallbackMannequin';
  fallbackGroup.scale.setScalar(FALLBACK_SCALE);
  fallbackGroup.position.y = -HIP_PIVOT_Y + 0.96 * FALLBACK_SCALE;
  bodyTilt.add(fallbackGroup);

  const armorPlateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x333a44,
      roughness: 0.44,
      metalness: 0.36,
    }),
  );
  const innerFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.56,
      metalness: 0.25,
    }),
  );
  const mechJointMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14181e,
      roughness: 0.28,
      metalness: 0.78,
    }),
  );
  const steelTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x768394,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );
  const sashMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b151e,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );

  const hips = new THREE.Group();
  fallbackGroup.add(hips);

  const pelvisGeo = track(
    createAnatomicalLathe(
      [
        [0.01, -0.09],
        [0.105, -0.06],
        [0.145, 0.0],
        [0.142, 0.07],
        [0.118, 0.11],
        [0.085, 0.12],
      ],
      18,
      1.12,
      0.84,
    ),
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, armorPlateMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);

  const sashChain: THREE.Group[] = [];
  let parentSash: THREE.Object3D = hips;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(-0.145, 0.075, -0.015);
    else seg.position.set(0, -0.15, 0);
    const segGeo = track(new THREE.BoxGeometry(0.052 - i * 0.006, 0.15, 0.012));
    segGeo.translate(0, -0.075, 0);
    const segMesh = new THREE.Mesh(segGeo, sashMat);
    seg.add(segMesh);
    parentSash.add(seg);
    sashChain.push(seg);
    parentSash = seg;
  }

  const spine = new THREE.Group();
  spine.position.y = 0.11;
  hips.add(spine);

  const abdomenGeo = track(
    createAnatomicalLathe(
      [
        [0.098, 0.0],
        [0.108, 0.06],
        [0.118, 0.14],
        [0.125, 0.19],
      ],
      16,
      1.06,
      0.8,
    ),
  );
  spine.add(new THREE.Mesh(abdomenGeo, innerFrameMat));

  const chest = new THREE.Group();
  chest.position.y = 0.18;
  spine.add(chest);

  const ribcageGeo = track(
    createAnatomicalLathe(
      [
        [0.115, 0.0],
        [0.152, 0.07],
        [0.178, 0.18],
        [0.165, 0.27],
        [0.105, 0.31],
        [0.055, 0.33],
      ],
      18,
      1.16,
      0.78,
    ),
  );
  const ribcageMesh = new THREE.Mesh(ribcageGeo, armorPlateMat);
  ribcageMesh.castShadow = true;
  ribcageMesh.receiveShadow = true;
  chest.add(ribcageMesh);

  const neck = new THREE.Group();
  neck.position.y = 0.32;
  chest.add(neck);
  const neckMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.048, 0.056, 0.095, 12)),
    mechJointMat,
  );
  neckMesh.position.y = 0.045;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.095;
  neck.add(head);
  const craniumGeo = track(
    createAnatomicalLathe(
      [
        [0.01, 0.0],
        [0.052, 0.025],
        [0.076, 0.075],
        [0.088, 0.135],
        [0.092, 0.185],
        [0.072, 0.228],
        [0.0, 0.242],
      ],
      18,
      0.86,
      1.04,
    ),
  );
  const craniumMesh = new THREE.Mesh(craniumGeo, armorPlateMat);
  craniumMesh.castShadow = true;
  head.add(craniumMesh);

  const jointSphereGeo = track(new THREE.SphereGeometry(0.044, 12, 10));
  const upperArmGeo = track(
    createAnatomicalLathe(
      [
        [0.038, -0.26],
        [0.047, -0.15],
        [0.056, -0.05],
        [0.051, 0.01],
      ],
      14,
      0.95,
      1.06,
    ),
  );
  const forearmGeo = track(
    createAnatomicalLathe(
      [
        [0.029, -0.25],
        [0.038, -0.12],
        [0.044, -0.03],
        [0.038, 0.0],
      ],
      14,
      0.96,
      1.02,
    ),
  );
  const handGeo = track(new THREE.BoxGeometry(0.056, 0.095, 0.034));

  function buildFallbackArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.248, 0);
    chest.add(shoulder);
    shoulder.add(new THREE.Mesh(jointSphereGeo, mechJointMat));
    const upper = new THREE.Mesh(upperArmGeo, armorPlateMat);
    upper.position.y = -0.02;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    shoulder.add(elbow);
    elbow.add(new THREE.Mesh(jointSphereGeo, mechJointMat));
    const fore = new THREE.Mesh(forearmGeo, armorPlateMat);
    fore.position.y = -0.015;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(handGeo, innerFrameMat);
    hand.position.set(0, -0.32, 0.008);
    elbow.add(hand);

    const fistAnchor = new THREE.Object3D();
    fistAnchor.position.set(0, -0.35, 0.02);
    elbow.add(fistAnchor);

    return { shoulder, elbow, fistAnchor };
  }

  const leftArm = buildFallbackArm(-1);
  const rightArm = buildFallbackArm(1);

  const thighGeo = track(
    createAnatomicalLathe(
      [
        [0.052, -0.41],
        [0.068, -0.24],
        [0.082, -0.08],
        [0.075, 0.0],
      ],
      14,
      0.96,
      1.08,
    ),
  );
  const shinGeo = track(
    createAnatomicalLathe(
      [
        [0.039, -0.41],
        [0.055, -0.22],
        [0.062, -0.09],
        [0.052, 0.0],
      ],
      14,
      0.94,
      1.06,
    ),
  );
  const bootGeo = track(new THREE.BoxGeometry(0.1, 0.09, 0.22));

  function buildFallbackLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.02, 0);
    hips.add(hip);
    hip.add(new THREE.Mesh(jointSphereGeo, mechJointMat));
    const thigh = new THREE.Mesh(thighGeo, armorPlateMat);
    thigh.position.y = -0.015;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);
    knee.add(new THREE.Mesh(jointSphereGeo, steelTrimMat));
    const shin = new THREE.Mesh(shinGeo, armorPlateMat);
    shin.position.y = -0.015;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.43;
    knee.add(ankle);
    const boot = new THREE.Mesh(bootGeo, innerFrameMat);
    boot.position.set(0, -0.055, 0.052);
    ankle.add(boot);

    const footAnchor = new THREE.Object3D();
    footAnchor.position.set(0, -0.095, 0.12);
    ankle.add(footAnchor);

    return { hip, knee, ankle, footAnchor };
  }

  const leftLeg = buildFallbackLeg(-1);
  const rightLeg = buildFallbackLeg(1);

  // Store original Xbot.glb materials so real-time Samira <-> Alcyone swap is lossless!
  const originalXbotMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const xbotMeshes: THREE.Mesh[] = [];

  const applyHeroAppearance = (heroId: PlayableHeroId) => {
    rig.heroId = heroId;
    const isAlcyone = heroId === 'alcyone';
    const hasCustom = rig.customGlb !== null;

    alcyoneAttachGroup.visible = isAlcyone && !hasCustom;
    alcyoneAuraLight.intensity = isAlcyone ? 6.5 : 0;
    samiraTattooGroup.visible = !isAlcyone;
    if (isAlcyone) {
      samiraTattooLight.intensity = 0;
    }

    // Update fallback armor color/metalness immediately too
    if (isAlcyone) {
      armorPlateMat.color.setHex(0x0d1117);
      armorPlateMat.metalness = 0.85;
      armorPlateMat.roughness = 0.25;
    } else {
      armorPlateMat.color.setHex(0x333a44);
      armorPlateMat.metalness = 0.36;
      armorPlateMat.roughness = 0.44;
    }

    // Apply exact Black Knight material (#0d1117, metalness 0.85, roughness 0.25) to Xbot.glb meshes!
    for (let i = 0; i < xbotMeshes.length; i++) {
      const m = xbotMeshes[i];
      if (isAlcyone) {
        const isJoints = /joint/i.test(m.name);
        m.material = isJoints ? alcyoneJointMat : alcyoneArmorMat;
      } else {
        const orig = originalXbotMaterials.get(m);
        if (orig) m.material = orig;
      }
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.hero = heroId;
    }
  };

  const accessories: AttachedAccessoryRuntime[] = [];

  const applyAccessoryHolderTransform = (rec: AttachedAccessoryRuntime) => {
    const preset = getSocketPreset(rec.info.socket);
    rec.holderGroup.position.set(
      preset.baseX + rec.info.offsetX,
      preset.baseY + rec.info.offsetY,
      preset.baseZ + rec.info.offsetZ,
    );
    rec.holderGroup.rotation.set(0, degToRad(rec.info.rotationDeg), 0);
    rec.holderGroup.scale.setScalar(clampGlbScale(rec.info.scale));
  };

  const attachAccessory = (
    instance: LoadedGlbInstance,
    info: AttachedAccessoryInfo,
  ): AttachedAccessoryRuntime => {
    const holderGroup = new THREE.Group();
    holderGroup.name = `Accessory_${info.id}`;
    // Center the normalized accessory vertically inside its holder so scaling expands around the socket center
    instance.pivotGroup.position.y = -instance.targetHeight * 0.5;
    holderGroup.add(instance.pivotGroup);
    accessoryRootGroup.add(holderGroup);

    const rec: AttachedAccessoryRuntime = {
      info: { ...info },
      instance,
      holderGroup,
    };
    applyAccessoryHolderTransform(rec);
    accessories.push(rec);
    if (typeof document !== 'undefined') {
      document.body.dataset.accessoryCount = String(accessories.length);
    }
    return rec;
  };

  const updateAccessory = (
    id: string,
    patch: Partial<AttachedAccessoryInfo>,
  ): AttachedAccessoryInfo | null => {
    const rec = accessories.find((a) => a.info.id === id);
    if (!rec) return null;
    if (patch.socket !== undefined) rec.info.socket = patch.socket;
    if (patch.scale !== undefined) rec.info.scale = clampGlbScale(patch.scale);
    if (patch.offsetX !== undefined) rec.info.offsetX = Math.max(-2.5, Math.min(2.5, patch.offsetX));
    if (patch.offsetY !== undefined) rec.info.offsetY = Math.max(-2.5, Math.min(2.5, patch.offsetY));
    if (patch.offsetZ !== undefined) rec.info.offsetZ = Math.max(-2.5, Math.min(2.5, patch.offsetZ));
    if (patch.rotationDeg !== undefined) rec.info.rotationDeg = normalizeRotationDeg360(patch.rotationDeg);
    applyAccessoryHolderTransform(rec);
    return { ...rec.info };
  };

  const removeAccessory = (id: string): boolean => {
    const idx = accessories.findIndex((a) => a.info.id === id);
    if (idx === -1) return false;
    const [rec] = accessories.splice(idx, 1);
    accessoryRootGroup.remove(rec.holderGroup);
    rec.instance.dispose();
    if (typeof document !== 'undefined') {
      document.body.dataset.accessoryCount = String(accessories.length);
    }
    return true;
  };

  const setCustomGlb = (instance: LoadedGlbInstance | null, disposePrevious: boolean = false) => {
    if (rig.customGlb) {
      customGlbContainer.remove(rig.customGlb.pivotGroup);
      if (disposePrevious) {
        rig.customGlb.dispose();
      }
      rig.customGlb = null;
    }

    if (instance) {
      rig.customGlb = instance;
      customGlbContainer.add(instance.pivotGroup);
      customGlbContainer.visible = true;
      xbotContainer.visible = false;
      fallbackGroup.visible = false;
      alcyoneAttachGroup.visible = false;
      if (typeof document !== 'undefined') {
        document.body.dataset.model = 'custom_glb';
        document.body.dataset.animClip = instance.mixer ? instance.activeClipName : 'procedural';
      }
    } else {
      customGlbContainer.visible = false;
      xbotContainer.visible = rig.isGltfLoaded;
      fallbackGroup.visible = !rig.isGltfLoaded;
      applyHeroAppearance(rig.heroId);
      if (typeof document !== 'undefined') {
        document.body.dataset.model = rig.isGltfLoaded ? 'xbot' : 'fallback';
        document.body.dataset.animClip = rig.activeClipName;
      }
    }
  };

  const updateCustomGlbTransform = (scaleMultiplier: number, rotationDeg: number) => {
    if (!rig.customGlb) return;
    applyGlbTransform(rig.customGlb, scaleMultiplier, rotationDeg);
  };

  const setCustomGlbSelectedClip = (clipName: string) => {
    if (!rig.customGlb) return;
    rig.customGlb.selectedClip = clipName;
    if (clipName !== 'auto' && rig.customGlb.mixer) {
      crossFadeGlbClip(rig.customGlb, clipName, 0.2);
    }
  };

  const rig: SamiraRig = {
    root,
    bodyTilt,
    fallbackGroup,
    xbotContainer,
    hips,
    spine,
    chest,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    sashChain,
    rightFistAnchor: rightArm.fistAnchor,
    leftFistAnchor: leftArm.fistAnchor,
    rightFootAnchor: rightLeg.footAnchor,
    contactShadow,
    heroId: 'samira',
    alcyoneAttachGroup,
    alcyoneCapeSegs,
    alcyoneLeftWing,
    alcyoneRightWing,
    alcyoneRuneMat,
    alcyoneCapeMat,
    alcyoneAuraLight,
    samiraTattooGroup,
    samiraLegTattoos,
    samiraArmTattoos,
    samiraEyeGlows,
    samiraLegMat,
    samiraArmMat,
    samiraEyeMat,
    samiraTattooLight,
    applyHeroAppearance,
    isGltfLoaded: false,
    mixer: null,
    actions: {},
    activeAction: null,
    activeClipName: 'idle',
    xbotRightArmBone: null,
    xbotLeftArmBone: null,
    xbotSpineBone: null,
    xbotAutoArmDropRad: 0,
    xbotLeftDownAxis: null,
    xbotRightDownAxis: null,
    customGlbContainer,
    customGlb: null,
    accessoryRootGroup,
    accessories,
    setCustomGlb,
    updateCustomGlbTransform,
    setCustomGlbSelectedClip,
    attachAccessory,
    updateAccessory,
    removeAccessory,
    dispose: () => {
      disposed = true;
      for (const acc of accessories) {
        accessoryRootGroup.remove(acc.holderGroup);
        acc.instance.dispose();
      }
      accessories.length = 0;
      if (rig.customGlb) {
        customGlbContainer.remove(rig.customGlb.pivotGroup);
        rig.customGlb = null;
      }
      if (rig.mixer) {
        rig.mixer.stopAllAction();
        rig.mixer.uncacheRoot(xbotContainer);
      }
      xbotContainer.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      originalXbotMaterials.forEach((mat) => {
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      });
      for (const d of disposables) d.dispose();
    },
  };

  if (typeof document !== 'undefined') {
    document.body.dataset.model = 'fallback';
    document.body.dataset.animClip = 'idle';
    document.body.dataset.hero = 'samira';
    document.body.dataset.transformed = 'false';
  }

  // --- ASYNC LOAD OFFICIAL THREE.JS XBOT.GLB VIA GLTFLOADER ---
  const loader = new GLTFLoader();
  loader.setCrossOrigin('anonymous');
  loader.load(
    XBOT_GLB_URL,
    (gltf) => {
      if (disposed) {
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) {
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material.dispose();
          }
        });
        return;
      }

      const model = gltf.scene;

      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh || (child as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          xbotMeshes.push(mesh);
          originalXbotMaterials.set(mesh, mesh.material);
        }
      });

      const mixer = new THREE.AnimationMixer(model);
      const clips = gltf.animations || [];
      const findClip = (target: LocomotionClipName): THREE.AnimationClip | undefined =>
        clips.find((c) => c.name.toLowerCase() === target) ||
        clips.find((c) => c.name.toLowerCase().includes(target));

      const idleClip = findClip('idle') || clips[0];
      const walkClip = findClip('walk');
      const runClip = findClip('run');

      if (idleClip) rig.actions.idle = mixer.clipAction(idleClip);
      if (walkClip) rig.actions.walk = mixer.clipAction(walkClip);
      if (runClip) rig.actions.run = mixer.clipAction(runClip);

      const startAction = rig.actions.idle || rig.actions.walk || rig.actions.run || null;
      if (startAction) {
        startAction.reset();
        startAction.setEffectiveWeight(1);
        startAction.setEffectiveTimeScale(1);
        startAction.play();
        rig.activeAction = startAction;
        rig.activeClipName = 'idle';
      }
      mixer.update(0.001);
      model.updateMatrixWorld(true);

      // Measure raw standing height and scale EXACTLY to 4.3 World Units (1,91m)!
      const rawBox = new THREE.Box3().setFromObject(model);
      const rawHeight = rawBox.max.y - rawBox.min.y;
      const safeHeight = rawHeight > 0.25 && Number.isFinite(rawHeight) ? rawHeight : 1.78;
      const exactScale = WORLD_CONSTANTS.CHARACTER_HEIGHT / safeHeight;
      model.scale.setScalar(exactScale);
      model.position.set(0, -rawBox.min.y * exactScale, 0);
      model.updateMatrixWorld(true);

      const rHand = model.getObjectByName('mixamorigRightHand');
      const lHand = model.getObjectByName('mixamorigLeftHand');
      const rFoot = model.getObjectByName('mixamorigRightFoot');
      if (rHand) {
        const a = new THREE.Object3D();
        rHand.add(a);
        rig.rightFistAnchor = a;
      }
      if (lHand) {
        const a = new THREE.Object3D();
        lHand.add(a);
        rig.leftFistAnchor = a;
      }
      if (rFoot) {
        const a = new THREE.Object3D();
        rFoot.add(a);
        rig.rightFootAnchor = a;
      }

      rig.xbotRightArmBone = model.getObjectByName('mixamorigRightArm') || null;
      rig.xbotLeftArmBone = model.getObjectByName('mixamorigLeftArm') || null;
      rig.xbotSpineBone = model.getObjectByName('mixamorigSpine1') || null;

      // Safety guard: verify Xbot.glb is NOT stuck in T-Pose after initial clip evaluation
      const xbotRig = discoverHumanoidBones(model);
      if ((xbotRig.armAngleFromDownDeg ?? 0) > 45 && xbotRig.bones.leftUpperArm && xbotRig.bones.rightUpperArm) {
        rig.xbotAutoArmDropRad = ((Math.min(72, xbotRig.armAngleFromDownDeg! - 18)) * Math.PI) / 180;
        rig.xbotLeftDownAxis = xbotRig.bones.leftUpperArm.downAxis.clone();
        rig.xbotRightDownAxis = xbotRig.bones.rightUpperArm.downAxis.clone();
      } else {
        rig.xbotAutoArmDropRad = 0;
        rig.xbotLeftDownAxis = null;
        rig.xbotRightDownAxis = null;
      }

      xbotContainer.add(model);
      const hasCustom = rig.customGlb !== null;
      xbotContainer.visible = !hasCustom;
      fallbackGroup.visible = false;

      rig.mixer = mixer;
      rig.isGltfLoaded = true;

      // Immediately apply current hero material (handles case where user selected Alcyone before Xbot finished loading!)
      applyHeroAppearance(rig.heroId);

      if (typeof document !== 'undefined' && !hasCustom) {
        document.body.dataset.model = 'xbot';
        document.body.dataset.modelHeight = WORLD_CONSTANTS.CHARACTER_HEIGHT.toFixed(1);
        document.body.dataset.animClip = rig.activeClipName;
      }
    },
    undefined,
    () => {
      if (typeof document !== 'undefined') {
        document.body.dataset.model = 'fallback';
      }
    },
  );

  return rig;
}

function crossFadeXbotClip(rig: SamiraRig, targetName: LocomotionClipName): void {
  if (rig.activeClipName === targetName) return;
  const nextAction = rig.actions[targetName];
  if (!nextAction) return;

  nextAction.enabled = true;
  nextAction.reset();
  nextAction.setEffectiveTimeScale(1);
  nextAction.setEffectiveWeight(1);
  nextAction.play();

  if (rig.activeAction && rig.activeAction !== nextAction) {
    rig.activeAction.crossFadeTo(nextAction, 0.2, true);
  }
  rig.activeAction = nextAction;
  rig.activeClipName = targetName;

  if (typeof document !== 'undefined') {
    document.body.dataset.animClip = targetName;
  }
}

export function updateSamiraPose(
  rig: SamiraRig,
  p: PlayerSimState,
  time: number,
  dt: number,
  groundY: number,
): void {
  if (rig.heroId !== p.heroId) {
    rig.applyHeroAppearance(p.heroId);
  }

  rig.root.position.set(p.x, p.y, p.z);
  rig.root.rotation.y = p.yaw;
  rig.root.scale.set(p.squashX, p.squashY, p.squashX);

  const heightAboveGround = Math.max(0, p.y - groundY);
  rig.contactShadow.visible = !p.isSwimming;
  rig.contactShadow.position.y = -heightAboveGround + 0.05;
  const shadowScale = Math.max(0.42, 1.0 - heightAboveGround * 0.07);
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0.16,
    0.72 - heightAboveGround * 0.08,
  );

  // --- ANIMATE ALCYONE'S 3D CRIMSON CAPE, GLOWING CHEST RUNE & COLOSSAL [R] TRANSFORMATION WINGS ---
  if (p.heroId === 'alcyone') {
    const tr = p.transformExpand; // 0 (normal) -> 1 (Manto da Condenação colossal wings!)
    const speedFactor = Math.min(1.4, p.groundSpeed / WORLD_CONSTANTS.RUN_SPEED);
    const windBase = 0.14 + speedFactor * 0.62 + tr * 0.34;
    const attackWhip =
      p.action === 'aa_claw' || p.action === 'q_leap' || p.action === 'e_backstab'
        ? Math.sin(Math.min(1, p.actionTime / Math.max(0.05, p.actionDuration)) * Math.PI) * 0.55
        : 0;

    // Articulated 3-segment heavy dark-crimson cloak billowing behind Alcyone + imposing expansion in [R]!
    for (let i = 0; i < rig.alcyoneCapeSegs.length; i++) {
      const seg = rig.alcyoneCapeSegs[i];
      const wave = Math.sin(time * (3.6 + speedFactor * 3.4) - i * 0.95) * (0.08 + speedFactor * 0.13 + tr * 0.07);
      seg.rotation.x = -(windBase * (0.36 + i * 0.22) + attackWhip * (0.28 + i * 0.22)) + wave;
      seg.rotation.z = Math.cos(time * 2.4 - i * 0.7) * (0.035 + tr * 0.045);
      // Heavy tattered mantle broadens & lengthens solemnly in [R] without hierarchical compounding!
      const wScale = i === 0 ? 1 + tr * 0.68 : 1 + tr * 0.05;
      const lScale = i === 0 ? 1 + tr * 0.26 : 1 + tr * 0.03;
      seg.scale.set(wScale, lScale, 1);
    }

    // Heavy Somber Shoulder-Mantle Shrouds wrap around shoulders & float heavily in [R] (NO bat wings!)
    const mantleVisible = tr > 0.03;
    rig.alcyoneLeftWing.visible = mantleVisible;
    rig.alcyoneRightWing.visible = mantleVisible;
    if (mantleVisible) {
      const drapeScale = 0.2 + tr * 0.92;
      const sway = Math.sin(time * 2.5) * 0.08 + speedFactor * 0.18 + attackWhip * 0.24;
      rig.alcyoneLeftWing.scale.set(drapeScale, drapeScale, drapeScale);
      rig.alcyoneRightWing.scale.set(drapeScale, drapeScale, drapeScale);
      rig.alcyoneLeftWing.rotation.x = -(0.14 + sway);
      rig.alcyoneRightWing.rotation.x = -(0.14 + sway);
      rig.alcyoneLeftWing.rotation.y = -0.18 - tr * 0.12;
      rig.alcyoneRightWing.rotation.y = 0.18 + tr * 0.12;
      rig.alcyoneLeftWing.rotation.z = -0.06 + Math.sin(time * 2.1) * 0.04;
      rig.alcyoneRightWing.rotation.z = 0.06 - Math.sin(time * 2.1) * 0.04;
    }

    // Restrained dark-crimson chest rune pulse (zero neon wash!)
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    rig.alcyoneRuneMat.emissiveIntensity = 1.2 + tr * 0.8 + pulse * 0.25;
    rig.alcyoneCapeMat.emissiveIntensity = 0.1 + tr * 0.08;
    rig.alcyoneAuraLight.intensity = 2.5 + tr * 5.0 + pulse * 0.8;

    if (typeof document !== 'undefined') {
      document.body.dataset.transformed = p.transformed ? 'true' : 'false';
    }
  } else {
    // Animate Samira's 3D Dynamic ENE Tattoos & Crystal-Blue Eyes!
    rig.samiraTattooGroup.visible = true;
    const focus = p.samiraEneFocus;
    const pulse = 0.72 + 0.28 * Math.sin(time * 5.2);
    const frictionGlow = Math.min(1.0, p.samiraFriccaoStacks / 10) * 0.85;

    const legActive = focus === 'legs';
    const armActive = focus === 'arms';
    const eyeActive = focus === 'eyes';

    rig.samiraLegTattoos.visible = legActive || p.samiraFriccaoStacks >= 3;
    rig.samiraArmTattoos.visible = armActive || p.action === 'samira_ponto_final' || p.samiraFriccaoStacks >= 5;
    rig.samiraEyeGlows.visible = eyeActive || p.samiraShadowRegenActive;

    rig.samiraLegMat.emissiveIntensity = legActive ? (2.1 + frictionGlow) * pulse : 0.35;
    rig.samiraLegMat.opacity = legActive ? 0.92 : 0.26;
    rig.samiraArmMat.emissiveIntensity =
      armActive || p.action === 'samira_ponto_final' ? (2.4 + frictionGlow) * pulse : 0.35;
    rig.samiraArmMat.opacity = armActive || p.action === 'samira_ponto_final' ? 0.94 : 0.28;
    rig.samiraEyeMat.emissiveIntensity = eyeActive ? 3.2 * pulse : p.samiraShadowRegenActive ? 1.65 : 0.4;

    if (legActive) {
      rig.samiraTattooLight.color.setHex(0x22d3ee);
      rig.samiraTattooLight.position.set(0, -0.75, 0.45);
      rig.samiraTattooLight.intensity = 3.2 * pulse;
    } else if (armActive) {
      rig.samiraTattooLight.color.setHex(0xf6c98e);
      rig.samiraTattooLight.position.set(0, 0.65, 0.55);
      rig.samiraTattooLight.intensity = 3.4 * pulse;
    } else {
      rig.samiraTattooLight.color.setHex(0x38bdf8);
      rig.samiraTattooLight.position.set(0, 1.65, 0.5);
      rig.samiraTattooLight.intensity = 3.6 * pulse;
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.transformed = 'false';
      document.body.dataset.samiraFocus = focus;
    }
  }

  // Update embedded animations on any attached accessories (animated capes, pets, wings)
  for (let i = 0; i < rig.accessories.length; i++) {
    const acc = rig.accessories[i];
    if (acc.instance.mixer) {
      acc.instance.mixer.update(dt);
    }
  }

  const progress = p.actionDuration > 0 ? Math.min(1, p.actionTime / p.actionDuration) : 0;

  // --- PATH 0: USER-IMPORTED .GLB/.GLTF PLAYER MODEL (RIGGED OR PROCEDURAL STATIC) ---
  if (rig.customGlb) {
    const custom = rig.customGlb;
    const baseS = custom.scaleMultiplier;
    const shadowScaleCustom = Math.max(0.42, (1.0 - heightAboveGround * 0.07) * Math.min(2.2, baseS));
    rig.contactShadow.scale.set(shadowScaleCustom, shadowScaleCustom, 1);

    const skeletonParams = {
      time,
      action: p.action,
      actionProgress: progress,
      punchStep: p.punchStep,
      grounded: p.grounded,
      isSwimming: p.isSwimming,
      isSprinting: p.isSprinting,
      isCrouching: p.isCrouching,
      crouchBlend: p.crouchBlend,
      groundSpeed: p.groundSpeed,
      speedNorm: p.speedNorm,
      walkDistance: p.walkDistance,
    };

    const useEmbeddedClip = Boolean(custom.mixer) && custom.selectedClip !== 'procedural';

    if (useEmbeddedClip && custom.mixer) {
      let targetClipName: string | null = null;
      if (custom.selectedClip !== 'auto' && custom.actionsByName.has(custom.selectedClip)) {
        targetClipName = custom.selectedClip;
      } else {
        const cls = custom.classification;
        if (p.action === 'roll' && cls.roll) {
          targetClipName = cls.roll;
        } else if (!p.grounded && cls.jump) {
          targetClipName = cls.jump;
        } else if (
          (p.action === 'punch1' ||
            p.action === 'punch2' ||
            p.action === 'kick' ||
            p.action === 'air_kick' ||
            p.action === 'aa_claw' ||
            p.action === 'q_leap' ||
            p.action === 'e_backstab') &&
          cls.attack
        ) {
          targetClipName = cls.attack;
        } else if (p.isSwimming) {
          targetClipName = p.groundSpeed > 1.2 ? cls.walk ?? cls.idle : cls.idle;
        } else if (p.groundSpeed >= WORLD_CONSTANTS.RUN_CLIP_THRESHOLD && !p.isCrouching) {
          targetClipName = cls.run ?? cls.walk ?? cls.idle;
        } else if (p.groundSpeed >= WORLD_CONSTANTS.WALK_CLIP_THRESHOLD) {
          targetClipName = cls.walk ?? cls.idle;
        } else {
          targetClipName = cls.idle;
        }
      }

      if (targetClipName) {
        crossFadeGlbClip(custom, targetClipName, 0.2);
      }

      if (custom.activeAction) {
        if (
          custom.selectedClip === 'auto' &&
          targetClipName === custom.classification.walk &&
          p.groundSpeed >= WORLD_CONSTANTS.WALK_CLIP_THRESHOLD
        ) {
          const ts = THREE.MathUtils.clamp(p.groundSpeed / WORLD_CONSTANTS.WALK_REF_SPEED, 0.5, 1.85);
          custom.activeAction.setEffectiveTimeScale(ts);
        } else if (
          custom.selectedClip === 'auto' &&
          targetClipName === custom.classification.run &&
          p.groundSpeed >= WORLD_CONSTANTS.RUN_CLIP_THRESHOLD
        ) {
          const ts = THREE.MathUtils.clamp(p.groundSpeed / WORLD_CONSTANTS.RUN_REF_SPEED, 0.65, 1.95);
          custom.activeAction.setEffectiveTimeScale(ts);
        } else {
          custom.activeAction.setEffectiveTimeScale(1.0);
        }
      }

      custom.mixer.update(dt);
      applyGlbSkeletonPose(custom, skeletonParams, true);
      custom.pivotGroup.scale.setScalar(baseS);

      let tiltX = p.leanPitch + p.crouchBlend * 0.2 + (p.isSprinting ? 0.08 : 0);
      let tiltY = 0;
      let tiltZ = p.leanRoll;
      let yOffset = -p.crouchBlend * 0.58;
      if (p.isSwimming) {
        const swimMoving = p.groundSpeed > 0.8;
        tiltX = swimMoving ? 0.65 : 0.2;
        tiltZ = swimMoving ? Math.sin(time * 4.5) * 0.14 : 0;
        yOffset = Math.sin(time * 2.4) * 0.14;
      } else if (p.action === 'roll') {
        tiltX = progress * Math.PI * 2;
        yOffset = -0.68 * Math.sin(progress * Math.PI);
      } else if (p.action === 'kick' || p.action === 'air_kick') {
        const strike = Math.sin(Math.min(1, progress * 1.2) * Math.PI);
        tiltY = progress * Math.PI * 2;
        tiltZ = 0.28 * strike;
        yOffset = p.action === 'air_kick' ? 0.35 * strike : 0;
      } else if (
        p.action === 'punch1' ||
        p.action === 'punch2' ||
        p.action === 'aa_claw' ||
        p.action === 'q_leap' ||
        p.action === 'e_backstab'
      ) {
        const thrust = Math.sin(Math.min(1, progress * 1.35) * Math.PI);
        const sign = p.action === 'punch1' || (p.action === 'aa_claw' && p.punchStep === 0) ? 1 : -1;
        tiltX = 0.2 * thrust;
        tiltY = -0.45 * sign * thrust;
      }

      const blend = p.action === 'roll' ? 28 : 14;
      rig.bodyTilt.rotation.x = p.action === 'roll' ? tiltX : damp(rig.bodyTilt.rotation.x, tiltX, blend, dt);
      rig.bodyTilt.rotation.y =
        p.action === 'kick' || p.action === 'air_kick'
          ? tiltY
          : damp(rig.bodyTilt.rotation.y, tiltY, 16, dt);
      rig.bodyTilt.rotation.z = damp(rig.bodyTilt.rotation.z, tiltZ, blend, dt);
      rig.bodyTilt.position.y = damp(rig.bodyTilt.position.y, HIP_PIVOT_Y + yOffset, 18, dt);

      if (typeof document !== 'undefined') {
        document.body.dataset.animClip = custom.activeClipName || 'rigged';
      }
      return;
    }

    // Rigged skeleton with real limb bones without clips (or Procedural override) -> real bone T-Pose Fix + skeletal walk/combat!
    const hasArticulatedLimbs =
      custom.hasSkeleton &&
      Boolean(
        custom.skeletonRig.bones.leftUpperArm ||
          custom.skeletonRig.bones.rightUpperArm ||
          custom.skeletonRig.bones.leftUpLeg ||
          custom.skeletonRig.bones.rightUpLeg,
      );
    if (hasArticulatedLimbs) {
      applyGlbSkeletonPose(custom, skeletonParams, false);
      const stepWave =
        p.grounded && p.speedNorm > 0.06
          ? Math.abs(Math.sin((p.walkDistance / WORLD_CONSTANTS.STRIDE_CYCLE_METERS) * Math.PI * 2)) * 0.12 * Math.min(1, p.speedNorm)
          : 0;
      let tiltX = p.leanPitch + (p.isSprinting ? 0.09 : 0);
      let tiltY = 0;
      let tiltZ = p.leanRoll;
      let yOffset = stepWave - p.crouchBlend * 0.56;
      if (p.isSwimming) {
        tiltX = p.groundSpeed > 0.8 ? 0.65 : 0.2;
        yOffset = Math.sin(time * 2.4) * 0.14;
      } else if (p.action === 'roll') {
        tiltX = progress * Math.PI * 2;
        yOffset = -0.68 * Math.sin(progress * Math.PI);
      } else if (p.action === 'kick' || p.action === 'air_kick') {
        tiltY = progress * Math.PI * 2;
        tiltZ = 0.25 * Math.sin(Math.min(1, progress * 1.2) * Math.PI);
      }

      const blend = p.action === 'roll' ? 28 : 16;
      rig.bodyTilt.rotation.x = p.action === 'roll' ? tiltX : damp(rig.bodyTilt.rotation.x, tiltX, blend, dt);
      rig.bodyTilt.rotation.y =
        p.action === 'kick' || p.action === 'air_kick' ? tiltY : damp(rig.bodyTilt.rotation.y, tiltY, 16, dt);
      rig.bodyTilt.rotation.z = damp(rig.bodyTilt.rotation.z, tiltZ, blend, dt);
      rig.bodyTilt.position.y = damp(rig.bodyTilt.position.y, HIP_PIVOT_Y + yOffset, 18, dt);
      custom.pivotGroup.scale.setScalar(baseS);

      if (typeof document !== 'undefined') {
        document.body.dataset.animClip = 'skeleton_procedural';
      }
      return;
    }

    // Static (unrigged) .GLB mesh — full procedural locomotion, crouch, jump, 360° roll, punch & kick!
    const pose = computeProceduralStaticPose({
      time,
      action: p.action,
      actionProgress: progress,
      punchStep: p.punchStep,
      grounded: p.grounded,
      isSwimming: p.isSwimming,
      groundSpeed: p.groundSpeed,
      speedNorm: p.speedNorm,
      walkDistance: p.walkDistance,
      leanPitch: p.leanPitch,
      leanRoll: p.leanRoll,
      vy: p.vy,
    });

    const blend = p.action === 'roll' ? 28 : 16;
    const crouchTilt = p.crouchBlend * 0.2 + (p.isSprinting ? 0.08 : 0);
    rig.bodyTilt.rotation.x =
      p.action === 'roll' ? pose.tiltX : damp(rig.bodyTilt.rotation.x, pose.tiltX + crouchTilt, blend, dt);
    rig.bodyTilt.rotation.y =
      p.action === 'kick' || p.action === 'air_kick'
        ? pose.tiltY
        : damp(rig.bodyTilt.rotation.y, pose.tiltY, 16, dt);
    rig.bodyTilt.rotation.z = damp(rig.bodyTilt.rotation.z, pose.tiltZ, blend, dt);
    rig.bodyTilt.position.y = damp(rig.bodyTilt.position.y, HIP_PIVOT_Y + pose.offsetY - p.crouchBlend * 0.52, 18, dt);
    custom.pivotGroup.scale.set(
      baseS * pose.scaleX,
      baseS * pose.scaleY * (1 - p.crouchBlend * 0.14),
      baseS * pose.scaleZ,
    );

    if (typeof document !== 'undefined') {
      document.body.dataset.animClip = 'procedural';
    }
    return;
  }

  // --- PATH A: OFFICIAL XBOT.GLB + ANIMATIONMIXER ---
  if (rig.isGltfLoaded && rig.mixer) {
    let targetClip: LocomotionClipName = 'idle';
    if (p.isSwimming) {
      targetClip = p.groundSpeed > 1.2 ? 'walk' : 'idle';
    } else if (!p.grounded) {
      targetClip = p.groundSpeed >= WORLD_CONSTANTS.RUN_CLIP_THRESHOLD ? 'run' : 'idle';
    } else if (p.action === 'roll' || p.action === 'e_shadow_dash') {
      targetClip = 'run';
    } else if (
      p.action === 'punch1' ||
      p.action === 'punch2' ||
      p.action === 'kick' ||
      p.action === 'air_kick' ||
      p.action === 'aa_claw' ||
      p.action === 'q_leap' ||
      p.action === 'e_backstab' ||
      p.action === 'r_transform'
    ) {
      targetClip = 'idle';
    } else if (p.groundSpeed >= WORLD_CONSTANTS.RUN_CLIP_THRESHOLD) {
      targetClip = 'run';
    } else if (p.groundSpeed >= WORLD_CONSTANTS.WALK_CLIP_THRESHOLD) {
      targetClip = 'walk';
    } else {
      targetClip = 'idle';
    }

    crossFadeXbotClip(rig, targetClip);

    if (rig.activeAction) {
      if (rig.activeClipName === 'walk') {
        const ts = THREE.MathUtils.clamp(p.groundSpeed / WORLD_CONSTANTS.WALK_REF_SPEED, 0.45, 1.85);
        rig.activeAction.setEffectiveTimeScale(ts);
      } else if (rig.activeClipName === 'run') {
        if (!p.grounded || p.action === 'roll') {
          rig.activeAction.setEffectiveTimeScale(0.28);
        } else {
          const ts = THREE.MathUtils.clamp(p.groundSpeed / WORLD_CONSTANTS.RUN_REF_SPEED, 0.65, 1.75);
          rig.activeAction.setEffectiveTimeScale(ts);
        }
      } else {
        rig.activeAction.setEffectiveTimeScale(1.0);
      }
    }

    rig.mixer.update(dt);

    // Xbot.glb T-Pose safety net: lower arms automatically if active clip leaves them raised > 45°
    if (rig.xbotAutoArmDropRad > 0.01) {
      const qFix = new THREE.Quaternion();
      if (rig.xbotLeftArmBone && rig.xbotLeftDownAxis) {
        qFix.setFromAxisAngle(rig.xbotLeftDownAxis, rig.xbotAutoArmDropRad);
        rig.xbotLeftArmBone.quaternion.premultiply(qFix);
      }
      if (rig.xbotRightArmBone && rig.xbotRightDownAxis) {
        qFix.setFromAxisAngle(rig.xbotRightDownAxis, rig.xbotAutoArmDropRad);
        rig.xbotRightArmBone.quaternion.premultiply(qFix);
      }
    }

    let tiltX = p.leanPitch + p.crouchBlend * 0.24 + (p.isSprinting ? 0.09 : 0);
    let tiltY = 0;
    let tiltZ = p.leanRoll;
    let yOffset = -p.crouchBlend * 0.62;

    if (p.isSwimming) {
      const swimMoving = p.groundSpeed > 0.8;
      const strokeFreq = swimMoving ? 4.8 : 2.1;
      const stroke = Math.sin(time * strokeFreq);
      const bob = Math.sin(time * 2.4) * 0.14;
      tiltX = swimMoving ? 0.72 + Math.sin(time * strokeFreq * 0.5) * 0.08 : 0.22;
      tiltZ = swimMoving ? stroke * 0.18 : Math.sin(time * 1.5) * 0.05;
      yOffset = bob;
      if (rig.xbotRightArmBone) {
        rig.xbotRightArmBone.rotation.x -= swimMoving ? 1.15 + stroke * 0.85 : 0.55 + stroke * 0.3;
        rig.xbotRightArmBone.rotation.z -= swimMoving ? 0.35 + Math.cos(time * strokeFreq) * 0.45 : 0.5;
      }
      if (rig.xbotLeftArmBone) {
        rig.xbotLeftArmBone.rotation.x -= swimMoving ? 1.15 - stroke * 0.85 : 0.55 - stroke * 0.3;
        rig.xbotLeftArmBone.rotation.z += swimMoving ? 0.35 - Math.cos(time * strokeFreq) * 0.45 : 0.5;
      }
    } else if (p.action === 'roll') {
      tiltX = progress * Math.PI * 2;
      yOffset = -0.78 * Math.sin(progress * Math.PI);
    } else if (p.action === 'punch1' || (p.action === 'aa_claw' && p.punchStep === 0)) {
      const thrust = Math.sin(Math.min(1, progress * 1.4) * Math.PI);
      tiltX = 0.2 * thrust;
      tiltY = -0.58 * thrust;
      if (rig.xbotRightArmBone) rig.xbotRightArmBone.rotation.x -= 1.45 * thrust;
    } else if (p.action === 'punch2' || (p.action === 'aa_claw' && p.punchStep === 1)) {
      const thrust = Math.sin(Math.min(1, progress * 1.35) * Math.PI);
      tiltX = 0.2 * thrust;
      tiltY = 0.58 * thrust;
      if (rig.xbotLeftArmBone) rig.xbotLeftArmBone.rotation.x -= 1.45 * thrust;
    } else if (p.action === 'q_leap' || p.action === 'e_backstab') {
      const surge = Math.sin(Math.min(1, progress * 1.25) * Math.PI);
      tiltX = 0.34 * surge;
      tiltY = (p.action === 'e_backstab' ? 0.85 : -0.65) * surge;
      if (rig.xbotRightArmBone) rig.xbotRightArmBone.rotation.x -= 1.5 * surge;
      if (rig.xbotLeftArmBone) rig.xbotLeftArmBone.rotation.x -= 1.5 * surge;
    } else if (p.action === 'e_shadow_dash') {
      tiltX = 0.38;
      tiltZ = -0.26;
    } else if (p.action === 'r_transform') {
      const roar = Math.sin(progress * Math.PI);
      tiltX = -0.22 * roar;
      yOffset = 0.28 * roar;
    } else if (p.action === 'samira_dance') {
      if (p.samiraDanceMode === 'pacific') {
        tiltY = progress * Math.PI * 2;
        tiltZ = 0.22 * Math.sin(progress * Math.PI);
        yOffset = -0.2 * Math.sin(progress * Math.PI);
      } else {
        const stomp = Math.sin(progress * Math.PI * 2);
        tiltX = 0.28 * Math.abs(stomp);
        yOffset = -0.35 * Math.max(0, stomp);
      }
    } else if (p.action === 'samira_ponto_final') {
      const blast = Math.sin(Math.min(1, progress * 1.45) * Math.PI);
      tiltX = -0.14 * blast;
      tiltY = -0.32 * blast;
      if (rig.xbotRightArmBone) rig.xbotRightArmBone.rotation.x -= 1.58 * blast;
      if (rig.xbotLeftArmBone) rig.xbotLeftArmBone.rotation.x -= 1.35 * blast;
    } else if (p.action === 'kick' || p.action === 'air_kick') {
      const strike = Math.sin(Math.min(1, progress * 1.2) * Math.PI);
      tiltY = progress * Math.PI * 2;
      tiltZ = 0.3 * strike;
      yOffset = p.action === 'air_kick' ? 0.35 * strike : 0;
    } else if (!p.grounded) {
      tiltX = p.vy > 0 ? 0.08 : 0.14;
    }

    const blend = p.action === 'roll' ? 28 : 14;
    if (p.action === 'roll') {
      rig.bodyTilt.rotation.x = tiltX;
    } else {
      rig.bodyTilt.rotation.x = damp(rig.bodyTilt.rotation.x, tiltX, blend, dt);
    }
    if (p.action === 'kick' || p.action === 'air_kick') {
      rig.bodyTilt.rotation.y = tiltY;
    } else {
      rig.bodyTilt.rotation.y = damp(rig.bodyTilt.rotation.y, tiltY, 16, dt);
    }
    rig.bodyTilt.rotation.z = damp(rig.bodyTilt.rotation.z, tiltZ, blend, dt);
    rig.bodyTilt.position.y = damp(rig.bodyTilt.position.y, HIP_PIVOT_Y + yOffset, 18, dt);

    return;
  }

  // --- PATH B: CLEAN PROCEDURAL FALLBACK (active ONLY while Xbot.glb is downloading) ---
  let tiltX = 0;
  let tiltY = 0;
  let tiltZ = 0;
  let hipY = 0;
  let hipRotY = 0;
  let spineRotX = 0;
  let chestRotY = 0;
  let lShX = 0.05, lShZ = 0.11, lElX = -0.24;
  let rShX = 0.04, rShZ = -0.11, rElX = -0.24;
  let lHipX = 0, lKneeX = 0.06, lAnkX = 0;
  let rHipX = 0, rKneeX = 0.06, rAnkX = 0;

  if (p.isSwimming) {
    const swimMoving = p.groundSpeed > 0.8;
    const freq = swimMoving ? 5.2 : 2.3;
    const s = Math.sin(time * freq);
    const c = Math.cos(time * freq);
    tiltX = swimMoving ? 0.85 : 0.24;
    tiltZ = swimMoving ? s * 0.16 : 0;
    hipY = Math.sin(time * 2.4) * 0.06;
    lShX = swimMoving ? -1.4 + s * 0.95 : -0.65 + s * 0.35;
    rShX = swimMoving ? -1.4 - s * 0.95 : -0.65 - s * 0.35;
    lShZ = 0.55 + c * 0.35;
    rShZ = -0.55 - c * 0.35;
    lHipX = s * 0.48;
    rHipX = -s * 0.48;
    lKneeX = 0.35 + Math.abs(c) * 0.35;
    rKneeX = 0.35 + Math.abs(s) * 0.35;
  } else if (p.action === 'roll') {
    tiltX = progress * Math.PI * 2;
    hipY = -0.32 * Math.sin(progress * Math.PI);
    lHipX = -1.25; lKneeX = 1.85;
    rHipX = -1.2; rKneeX = 1.85;
  } else if (p.action === 'punch1' || p.action === 'punch2' || p.action === 'aa_claw' || p.action === 'q_leap' || p.action === 'e_backstab') {
    const thrust = Math.sin(Math.min(1, progress * 1.4) * Math.PI);
    const sign = p.action === 'punch1' || p.punchStep === 0 ? 1 : -1;
    hipRotY = -0.5 * sign * thrust;
    if (sign === 1) {
      rShX = -1.5 * thrust; rElX = -0.15;
    } else {
      lShX = -1.5 * thrust; lElX = -0.15;
    }
  } else if (p.action === 'samira_dance') {
    if (p.samiraDanceMode === 'pacific') {
      tiltY = progress * Math.PI * 2;
      tiltZ = 0.25 * Math.sin(progress * Math.PI);
    } else {
      const stomp = Math.sin(progress * Math.PI * 2);
      tiltX = 0.26 * Math.abs(stomp);
      rHipX = -1.1 * Math.max(0, stomp);
      lHipX = -0.8 * Math.max(0, -stomp);
    }
  } else if (p.action === 'samira_ponto_final') {
    const blast = Math.sin(Math.min(1, progress * 1.45) * Math.PI);
    rShX = -1.58 * blast;
    lShX = -1.42 * blast;
    rElX = -0.05;
    lElX = -0.05;
    tiltX = -0.12 * blast;
  } else if (p.action === 'kick' || p.action === 'air_kick') {
    const strike = Math.sin(Math.min(1, progress * 1.2) * Math.PI);
    tiltY = progress * Math.PI * 2;
    tiltZ = 0.32 * strike;
    rHipX = -1.55 * strike;
  } else if (p.action === 'run' || p.speedNorm > 0.06) {
    const phase = (p.walkDistance / WORLD_CONSTANTS.STRIDE_CYCLE_METERS) * Math.PI * 2;
    const amp = Math.min(1, Math.max(0.25, p.speedNorm));
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    tiltX = p.leanPitch;
    tiltZ = p.leanRoll;
    hipY = Math.abs(c) * 0.055 * amp - 0.045 * amp;
    hipRotY = s * 0.16 * amp;
    chestRotY = -s * 0.2 * amp;
    spineRotX = 0.1 * amp;
    lHipX = -s * 0.7 * amp;
    lKneeX = Math.max(0.06, (c * 0.6 + 0.45) * amp);
    rHipX = s * 0.7 * amp;
    rKneeX = Math.max(0.06, (-c * 0.6 + 0.45) * amp);
    lShX = s * 0.62 * amp;
    rShX = -s * 0.62 * amp;
  } else {
    const breathe = Math.sin(time * 2.0);
    hipY = breathe * 0.01;
    spineRotX = 0.02 + breathe * 0.014;
  }

  // Apply stealth crouch lowering & knee bend cleanly on procedural fallback rig
  if (p.crouchBlend > 0.01 && !p.isSwimming && p.action !== 'roll') {
    hipY -= p.crouchBlend * 0.44;
    spineRotX += p.crouchBlend * 0.28;
    lHipX -= p.crouchBlend * 0.55;
    rHipX -= p.crouchBlend * 0.55;
    lKneeX += p.crouchBlend * 0.95;
    rKneeX += p.crouchBlend * 0.95;
  }
  if (p.isSprinting && p.action !== 'roll') {
    tiltX += 0.1;
  }

  const blend = p.action === 'roll' ? 28 : 16;
  rig.bodyTilt.rotation.x = p.action === 'roll' ? tiltX : damp(rig.bodyTilt.rotation.x, tiltX, blend, dt);
  rig.bodyTilt.rotation.y = p.action === 'kick' || p.action === 'air_kick' ? tiltY : damp(rig.bodyTilt.rotation.y, 0, 14, dt);
  rig.bodyTilt.rotation.z = damp(rig.bodyTilt.rotation.z, tiltZ, blend, dt);
  rig.hips.position.y = damp(rig.hips.position.y, hipY, blend, dt);
  rig.hips.rotation.y = damp(rig.hips.rotation.y, hipRotY, blend, dt);
  rig.spine.rotation.x = damp(rig.spine.rotation.x, spineRotX, blend, dt);
  rig.chest.rotation.y = damp(rig.chest.rotation.y, chestRotY, blend, dt);
  rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lShX, blend, dt);
  rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lShZ, blend, dt);
  rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, lElX, blend, dt);
  rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rShX, blend, dt);
  rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rShZ, blend, dt);
  rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, rElX, blend, dt);
  rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lHipX, blend, dt);
  rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX, blend, dt);
  rig.leftAnkle.rotation.x = damp(rig.leftAnkle.rotation.x, lAnkX, blend, dt);
  rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rHipX, blend, dt);
  rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX, blend, dt);
  rig.rightAnkle.rotation.x = damp(rig.rightAnkle.rotation.x, rAnkX, blend, dt);
}
