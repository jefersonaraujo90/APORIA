import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyGlbArmDrop,
  applyGlbSkeletonPose,
  clampArmDropDeg,
  classifyBoneName,
  computeStaticArmDropVertex,
  discoverHumanoidBones,
  isStaticOrTPoseClip,
  measureSkeletonArmAngleDeg,
  type LoadedGlbInstance,
} from './glbImporter';
import {
  stepPropBrushRotation,
  stepPropBrushScale,
} from './modelStudioManager';
import { computeNoiseRadiusBlocks } from './mechanicsV52';
import { createInitialWorldState, stepWorldSimulation } from './combat';
import type { InputFrame } from './types';

function makeNeutralInput(overrides: Partial<InputFrame> = {}): InputFrame {
  return {
    moveForward: 0,
    moveRight: 0,
    jumpPressed: false,
    jumpHeld: false,
    rollPressed: false,
    sprintHeld: false,
    crouchHeld: false,
    punchPressed: false,
    kickPressed: false,
    shieldPressed: false,
    skillQPressed: false,
    skillWPressed: false,
    skillEPressed: false,
    skillRPressed: false,
    ...overrides,
  };
}

function buildSyntheticTPoseRig(): {
  root: THREE.Group;
  leftArm: THREE.Bone;
  rightArm: THREE.Bone;
  leftHand: THREE.Bone;
  rightHand: THREE.Bone;
  leftUpLeg: THREE.Bone;
  rightUpLeg: THREE.Bone;
  leftLeg: THREE.Bone;
  rightLeg: THREE.Bone;
  spine: THREE.Bone;
  neck: THREE.Bone;
} {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'mixamorigHips';
  hips.position.set(0, 2.2, 0);
  root.add(hips);

  const spine = new THREE.Bone();
  spine.name = 'mixamorigSpine1';
  spine.position.set(0, 0.7, 0);
  hips.add(spine);

  const neck = new THREE.Bone();
  neck.name = 'mixamorigNeck';
  neck.position.set(0, 0.9, 0);
  spine.add(neck);

  // T-Pose horizontal arms extending along -X (left) and +X (right)
  const leftArm = new THREE.Bone();
  leftArm.name = 'mixamorigLeftArm';
  leftArm.position.set(-0.4, 0.7, 0);
  spine.add(leftArm);

  const leftFore = new THREE.Bone();
  leftFore.name = 'mixamorigLeftForeArm';
  leftFore.position.set(-0.7, 0, 0);
  leftArm.add(leftFore);

  const leftHand = new THREE.Bone();
  leftHand.name = 'mixamorigLeftHand';
  leftHand.position.set(-0.6, 0, 0);
  leftFore.add(leftHand);

  const rightArm = new THREE.Bone();
  rightArm.name = 'mixamorigRightArm';
  rightArm.position.set(0.4, 0.7, 0);
  spine.add(rightArm);

  const rightFore = new THREE.Bone();
  rightFore.name = 'mixamorigRightForeArm';
  rightFore.position.set(0.7, 0, 0);
  rightArm.add(rightFore);

  const rightHand = new THREE.Bone();
  rightHand.name = 'mixamorigRightHand';
  rightHand.position.set(0.6, 0, 0);
  rightFore.add(rightHand);

  // Legs descending along -Y
  const leftUpLeg = new THREE.Bone();
  leftUpLeg.name = 'mixamorigLeftUpLeg';
  leftUpLeg.position.set(-0.25, -0.1, 0);
  hips.add(leftUpLeg);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'mixamorigLeftLeg';
  leftLeg.position.set(0, -1.0, 0);
  leftUpLeg.add(leftLeg);

  const leftFoot = new THREE.Bone();
  leftFoot.name = 'mixamorigLeftFoot';
  leftFoot.position.set(0, -1.0, 0);
  leftLeg.add(leftFoot);

  const rightUpLeg = new THREE.Bone();
  rightUpLeg.name = 'mixamorigRightUpLeg';
  rightUpLeg.position.set(0.25, -0.1, 0);
  hips.add(rightUpLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'mixamorigRightLeg';
  rightLeg.position.set(0, -1.0, 0);
  rightUpLeg.add(rightLeg);

  const rightFoot = new THREE.Bone();
  rightFoot.name = 'mixamorigRightFoot';
  rightFoot.position.set(0, -1.0, 0);
  rightLeg.add(rightFoot);

  root.updateMatrixWorld(true);
  return {
    root,
    leftArm,
    rightArm,
    leftHand,
    rightHand,
    leftUpLeg,
    rightUpLeg,
    leftLeg,
    rightLeg,
    spine,
    neck,
  };
}

test('classifyBoneName maps Mixamo, Tripo, and Blender humanoid bones accurately', () => {
  assert.equal(classifyBoneName('mixamorigLeftArm'), 'leftUpperArm');
  assert.equal(classifyBoneName('mixamorigRightArm'), 'rightUpperArm');
  assert.equal(classifyBoneName('L_UpperArm'), 'leftUpperArm');
  assert.equal(classifyBoneName('UpperArm_R'), 'rightUpperArm');
  assert.equal(classifyBoneName('mixamorigLeftForeArm'), 'leftForeArm');
  assert.equal(classifyBoneName('R_ForeArm'), 'rightForeArm');
  assert.equal(classifyBoneName('mixamorigLeftUpLeg'), 'leftUpLeg');
  assert.equal(classifyBoneName('thigh_R'), 'rightUpLeg');
  assert.equal(classifyBoneName('Knee_L'), 'leftLeg');
  assert.equal(classifyBoneName('mixamorigRightLeg'), 'rightLeg');
  assert.equal(classifyBoneName('mixamorigSpine2'), 'spine');
  assert.equal(classifyBoneName('Neck_01'), 'neck');

  // Must NOT hijack fingers, hands, clavicles, or feet
  assert.equal(classifyBoneName('mixamorigLeftHandIndex1'), null);
  assert.equal(classifyBoneName('mixamorigLeftShoulder'), null);
  assert.equal(classifyBoneName('LeftClavicle'), null);
  assert.equal(classifyBoneName('mixamorigLeftHand'), null);
});

test('discoverHumanoidBones + applyGlbArmDrop lowers T-Pose hands downward in world space', () => {
  const rig = buildSyntheticTPoseRig();
  const discovered = discoverHumanoidBones(rig.root);

  assert.equal(discovered.boneCount > 10, true);
  assert.ok(discovered.bones.leftUpperArm);
  assert.ok(discovered.bones.rightUpperArm);
  assert.ok(discovered.bones.leftUpLeg);
  assert.ok(discovered.bones.rightUpLeg);
  assert.ok(discovered.bones.spine);
  assert.ok(discovered.bones.neck);

  const leftHandBefore = new THREE.Vector3();
  const rightHandBefore = new THREE.Vector3();
  rig.leftHand.getWorldPosition(leftHandBefore);
  rig.rightHand.getWorldPosition(rightHandBefore);

  const instance: LoadedGlbInstance = {
    id: 'test-rig',
    fileName: 'tripo_char.glb',
    format: 'glb',
    targetHeight: 4.3,
    pivotGroup: rig.root,
    normalizeGroup: rig.root,
    model: rig.root,
    mixer: null,
    clips: [],
    clipNames: [],
    classification: {
      idle: null,
      walk: null,
      run: null,
      attack: null,
      jump: null,
      roll: null,
    },
    actionsByName: new Map(),
    activeAction: null,
    activeClipName: '',
    materials: [],
    normalization: {
      baseScale: 1,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      rawWidth: 2,
      rawHeight: 4.3,
      rawDepth: 1,
    },
    scaleMultiplier: 1,
    rotationDeg: 0,
    armDropDeg: 65,
    hasSkeleton: true,
    skeletonRig: discovered,
    staticArmCache: null,
    selectedClip: 'auto',
    ownsResources: false,
    dispose: () => {},
  };

  applyGlbArmDrop(instance, 65);
  rig.root.updateMatrixWorld(true);

  const leftHandAfter = new THREE.Vector3();
  const rightHandAfter = new THREE.Vector3();
  rig.leftHand.getWorldPosition(leftHandAfter);
  rig.rightHand.getWorldPosition(rightHandAfter);

  // Lowering arms by 65° MUST drop both hands significantly along -Y!
  assert.ok(
    leftHandAfter.y < leftHandBefore.y - 0.8,
    `Expected left hand Y (${leftHandAfter.y}) to drop well below bind (${leftHandBefore.y})`,
  );
  assert.ok(
    rightHandAfter.y < rightHandBefore.y - 0.8,
    `Expected right hand Y (${rightHandAfter.y}) to drop well below bind (${rightHandBefore.y})`,
  );

  // Procedural walk cycle must animate thighs & knees relative to rest pose
  const leftThighRest = rig.leftUpLeg.quaternion.clone();
  applyGlbSkeletonPose(
    instance,
    {
      time: 1.0,
      action: 'run',
      actionProgress: 0,
      punchStep: 0,
      grounded: true,
      isSwimming: false,
      isSprinting: true,
      isCrouching: false,
      crouchBlend: 0,
      groundSpeed: 11.5,
      speedNorm: 1.0,
      walkDistance: 2.1,
    },
    false,
  );
  assert.ok(
    leftThighRest.angleTo(rig.leftUpLeg.quaternion) > 0.08,
    'Expected procedural walk/sprint pose to rotate thigh bone',
  );
});

test('computeStaticArmDropVertex lowers lateral arm vertices while leaving torso/head intact', () => {
  const bounds = { minX: -1.8, maxX: 1.8, minY: 0, maxY: 4.3 };

  // Center torso vertex stays untouched
  const torso = computeStaticArmDropVertex(0.1, 3.0, 0, bounds, 65);
  assert.equal(torso.x, 0.1);
  assert.equal(torso.y, 3.0);

  // Top of head stays untouched
  const head = computeStaticArmDropVertex(0.0, 4.15, 0, bounds, 65);
  assert.equal(head.y, 4.15);

  // Right extended arm tip (+X) drops downward (-Y) and pulls slightly inward (+X decreases)
  const rightTip = computeStaticArmDropVertex(1.65, 3.3, 0, bounds, 65);
  assert.ok(rightTip.y < 3.3 - 0.6, `Expected right arm tip Y (${rightTip.y}) to drop`);
  assert.ok(rightTip.x < 1.65, `Expected right arm tip X (${rightTip.x}) to pull inward`);

  // Left extended arm tip (-X) also drops downward (-Y) and pulls inward (-X becomes less negative)
  const leftTip = computeStaticArmDropVertex(-1.65, 3.3, 0, bounds, 65);
  assert.ok(leftTip.y < 3.3 - 0.6, `Expected left arm tip Y (${leftTip.y}) to drop`);
  assert.ok(leftTip.x > -1.65, `Expected left arm tip X (${leftTip.x}) to pull inward`);

  // Clamp guard
  assert.equal(clampArmDropDeg(-10), 0);
  assert.equal(clampArmDropDeg(120), 85);
});

test('3D Geometric Bone Auto-Discovery fixes T-Pose even on generic numbered bones (Bone_001..Bone_014) and mirrored rigs', () => {
  const root = new THREE.Group();
  const b0 = new THREE.Bone(); b0.name = 'Bone_001'; b0.position.set(0, 2.0, 0); root.add(b0);
  const b1 = new THREE.Bone(); b1.name = 'Bone_002'; b1.position.set(0, 1.35, 0); b0.add(b1);
  const bHead = new THREE.Bone(); bHead.name = 'Bone_003'; bHead.position.set(0, 0.95, 0); b1.add(bHead);

  // Generic numbered arms in pure 90° T-Pose
  const lUpper = new THREE.Bone(); lUpper.name = 'Bone_004'; lUpper.position.set(0.45, 0.05, 0); b1.add(lUpper);
  const lFore = new THREE.Bone(); lFore.name = 'Bone_005'; lFore.position.set(0.75, 0, 0); lUpper.add(lFore);
  const lHand = new THREE.Bone(); lHand.name = 'Bone_006'; lHand.position.set(0.65, 0, 0); lFore.add(lHand);

  const rUpper = new THREE.Bone(); rUpper.name = 'Bone_007'; rUpper.position.set(-0.45, 0.05, 0); b1.add(rUpper);
  const rFore = new THREE.Bone(); rFore.name = 'Bone_008'; rFore.position.set(-0.75, 0, 0); rUpper.add(rFore);
  const rHand = new THREE.Bone(); rHand.name = 'Bone_009'; rHand.position.set(-0.65, 0, 0); rFore.add(rHand);

  // Generic numbered legs
  const lThigh = new THREE.Bone(); lThigh.name = 'Bone_010'; lThigh.position.set(0.24, -0.1, 0); b0.add(lThigh);
  const lShin = new THREE.Bone(); lShin.name = 'Bone_011'; lShin.position.set(0, -0.95, 0); lThigh.add(lShin);
  const lFoot = new THREE.Bone(); lFoot.name = 'Bone_012'; lFoot.position.set(0, -0.95, 0); lShin.add(lFoot);

  const rThigh = new THREE.Bone(); rThigh.name = 'Bone_013'; rThigh.position.set(-0.24, -0.1, 0); b0.add(rThigh);
  const rShin = new THREE.Bone(); rShin.name = 'Bone_014'; rShin.position.set(0, -0.95, 0); rThigh.add(rShin);
  const rFoot = new THREE.Bone(); rFoot.name = 'Bone_015'; rFoot.position.set(0, -0.95, 0); rShin.add(rFoot);

  const discovered = discoverHumanoidBones(root);
  assert.ok(discovered.bones.leftUpperArm, 'Geometric discovery must find generic left upper arm');
  assert.ok(discovered.bones.rightUpperArm, 'Geometric discovery must find generic right upper arm');
  assert.ok(discovered.bones.leftUpLeg && discovered.bones.rightUpLeg, 'Geometric discovery must find generic thighs');
  assert.ok(
    (discovered.armAngleFromDownDeg ?? 0) > 80,
    `Expected ~90° T-Pose arm angle, got ${discovered.armAngleFromDownDeg}`,
  );

  const lBefore = new THREE.Vector3();
  const rBefore = new THREE.Vector3();
  lHand.getWorldPosition(lBefore);
  rHand.getWorldPosition(rBefore);

  const dummyInstance = {
    hasSkeleton: true,
    skeletonRig: discovered,
    armDropDeg: 72,
    staticArmCache: null,
  } as unknown as LoadedGlbInstance;

  applyGlbArmDrop(dummyInstance, 72);
  root.updateMatrixWorld(true);

  const lAfter = new THREE.Vector3();
  const rAfter = new THREE.Vector3();
  lHand.getWorldPosition(lAfter);
  rHand.getWorldPosition(rAfter);
  assert.ok(lAfter.y < lBefore.y - 0.9, `Generic left hand must drop strongly (${lBefore.y} -> ${lAfter.y})`);
  assert.ok(rAfter.y < rBefore.y - 0.9, `Generic right hand must drop strongly (${rBefore.y} -> ${rAfter.y})`);

  const postAngle = measureSkeletonArmAngleDeg(root, discovered);
  assert.ok(postAngle < 25, `Expected relaxed arms (< 25° from straight down), got ${postAngle}°`);

  // Static / T-Pose clip detector checks
  const tposeNamedClip = new THREE.AnimationClip('T-Pose', 1.0, []);
  assert.equal(isStaticOrTPoseClip(tposeNamedClip), true);
  const frozenClip = new THREE.AnimationClip('Take 001', 1.0, [
    new THREE.QuaternionKeyframeTrack('Bone_004.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);
  assert.equal(isStaticOrTPoseClip(frozenClip), true);
  const realWalkClip = new THREE.AnimationClip('Walk', 1.0, [
    new THREE.QuaternionKeyframeTrack('Bone_010.quaternion', [0, 0.5, 1], [0, 0, 0, 1, 0.35, 0, 0, 0.936, 0, 0, 0, 1]),
  ]);
  assert.equal(isStaticOrTPoseClip(realWalkClip), false);
});

test('Prop Brush rotation steps cleanly by 15 deg and scale clamps between 0.2x and 4.0x', () => {
  assert.equal(stepPropBrushRotation(0, 100), 15);
  assert.equal(stepPropBrushRotation(345, 100), 0);
  assert.equal(stepPropBrushRotation(0, -100), 345);

  assert.equal(stepPropBrushScale(1.0, -100), 1.1);
  assert.equal(stepPropBrushScale(1.0, 100), 0.9);
  assert.equal(stepPropBrushScale(0.2, 100), 0.2);
  assert.equal(stepPropBrushScale(4.0, -100), 4.0);
});

test('Stealth crouch [Ctrl] forces 1B silent noise and lowers MS; Sprint [Shift] boosts MS and drains stamina', () => {
  // Direct acoustic calculation checks
  const crouchNoise = computeNoiseRadiusBlocks(8, 0, 0, false, false, false, true, false);
  assert.equal(crouchNoise.radiusBlocks, 1);
  assert.equal(crouchNoise.tier, 'silencioso');

  const normalWalkNoise = computeNoiseRadiusBlocks(8, 0, 0, false, false, false, false, false);
  const sprintNoise = computeNoiseRadiusBlocks(12, 0, 0, false, false, false, false, true);
  assert.ok(sprintNoise.radiusBlocks > normalWalkNoise.radiusBlocks);

  // Full physics simulation comparison: normal walk vs sprint vs crouch
  const wNormal = createInitialWorldState();
  const wSprint = createInitialWorldState();
  const wCrouch = createInitialWorldState();
  const startStamina = wSprint.player.stamina;

  for (let i = 0; i < 40; i++) {
    stepWorldSimulation(wNormal, makeNeutralInput({ moveForward: 1 }), 0, 1 / 60);
    stepWorldSimulation(wSprint, makeNeutralInput({ moveForward: 1, sprintHeld: true }), 0, 1 / 60);
    stepWorldSimulation(wCrouch, makeNeutralInput({ moveForward: 1, crouchHeld: true }), 0, 1 / 60);
  }

  assert.equal(wSprint.player.isSprinting, true);
  assert.equal(wCrouch.player.isCrouching, true);
  assert.ok(
    wSprint.player.groundSpeed > wNormal.player.groundSpeed * 1.2,
    `Sprint speed (${wSprint.player.groundSpeed}) should exceed normal walk (${wNormal.player.groundSpeed})`,
  );
  assert.ok(
    wCrouch.player.groundSpeed < wNormal.player.groundSpeed * 0.65,
    `Crouch speed (${wCrouch.player.groundSpeed}) should be slower than normal walk (${wNormal.player.groundSpeed})`,
  );
  assert.ok(
    wSprint.player.stamina < startStamina - 5,
    `Sprint should drain stamina (start=${startStamina}, now=${wSprint.player.stamina})`,
  );
  assert.equal(wCrouch.player.noiseRadiusBlocks, 1);
  assert.equal(wCrouch.player.noiseTier, 'silencioso');
});
