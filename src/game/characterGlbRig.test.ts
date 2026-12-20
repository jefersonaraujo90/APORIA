import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APOSE_ARM_OFFSETS,
  classifyHumanoidBoneRole,
  COMBAT_STANCE_OFFSETS,
  computeDownwardArmAxis,
  computeModelFraming,
  evaluateBlinkWeight,
  evaluateSubtleLifeFrame,
  isEyeBlinkMorphName,
  NATURAL_POSE_ARM_OFFSETS,
  selectDefaultShowcaseClipIndex,
  validateGlbFile,
} from './characterGlbRig';
import {
  classifyMediaKind,
  getCharacterGlbMediaKey,
  getCharacterPhaseGlbMediaKey,
  getCharacterPhasePortraitMediaKey,
  getCharacterPortraitMediaKey,
} from './mediaVault';

test('validateGlbFile accepts valid .glb files and rejects wrong extensions or empty files', () => {
  assert.equal(validateGlbFile({ name: 'perola_rigged.glb', size: 1024 * 512 }).valid, true);
  assert.equal(validateGlbFile({ name: 'SAMIRA.GLB', size: 42000 }).valid, true);
  assert.equal(validateGlbFile({ name: 'portrait.png', size: 5000 }).valid, false);
  assert.equal(validateGlbFile({ name: 'empty.glb', size: 0 }).valid, false);
  assert.equal(validateGlbFile({ name: 'huge.glb', size: 200 * 1024 * 1024 }).valid, false);
});

test('mediaVault classifies .glb as model3d and separates portrait vs glb storage keys per character', () => {
  assert.equal(classifyMediaKind('model/gltf-binary', 'perola.glb'), 'model3d');
  assert.equal(classifyMediaKind('', 'samira_rig.GLB'), 'model3d');
  assert.equal(classifyMediaKind('image/png', 'samira.png'), 'image');
  assert.equal(classifyMediaKind('video/mp4', 'loop.mp4'), 'video');
  assert.notEqual(getCharacterPortraitMediaKey('perola'), getCharacterGlbMediaKey('perola'));
  assert.equal(getCharacterGlbMediaKey('perola'), 'char_glb:perola');
});

test('classifyHumanoidBoneRole maps Mixamo, Blender Rigify, VRM, and Unreal humanoid skeletons accurately', () => {
  // Mixamo
  assert.equal(classifyHumanoidBoneRole('mixamorig:Hips'), 'hips');
  assert.equal(classifyHumanoidBoneRole('mixamorig:Spine'), 'spine');
  assert.equal(classifyHumanoidBoneRole('mixamorig:Spine2'), 'chest');
  assert.equal(classifyHumanoidBoneRole('mixamorig:Neck'), 'neck');
  assert.equal(classifyHumanoidBoneRole('mixamorig:Head'), 'head');
  assert.equal(classifyHumanoidBoneRole('mixamorig:LeftShoulder'), 'leftShoulder');
  assert.equal(classifyHumanoidBoneRole('mixamorig:RightArm'), 'rightUpperArm');
  assert.equal(classifyHumanoidBoneRole('mixamorig:LeftForeArm'), 'leftForeArm');

  // Blender Rigify
  assert.equal(classifyHumanoidBoneRole('DEF-spine.003'), 'chest');
  assert.equal(classifyHumanoidBoneRole('upper_arm.L'), 'leftUpperArm');
  assert.equal(classifyHumanoidBoneRole('forearm.R'), 'rightForeArm');

  // VRM / Unity
  assert.equal(classifyHumanoidBoneRole('J_Bip_C_Chest'), 'chest');
  assert.equal(classifyHumanoidBoneRole('J_Bip_L_Shoulder'), 'leftShoulder');
  assert.equal(classifyHumanoidBoneRole('J_Bip_C_Head'), 'head');

  // Non-target helper/limb bones must return null
  assert.equal(classifyHumanoidBoneRole('mixamorig:LeftHandIndex1'), null);
  assert.equal(classifyHumanoidBoneRole('Hair_Back_02'), null);
  assert.equal(classifyHumanoidBoneRole('Weapon_Socket_R'), null);
});

test('isEyeBlinkMorphName identifies ARKit, VRM, and Blender blink morph targets cleanly', () => {
  assert.equal(isEyeBlinkMorphName('eyeBlinkLeft'), true);
  assert.equal(isEyeBlinkMorphName('eyeBlinkRight'), true);
  assert.equal(isEyeBlinkMorphName('Fcl_EYE_Close'), true);
  assert.equal(isEyeBlinkMorphName('Blink_L'), true);
  assert.equal(isEyeBlinkMorphName('eyesClosed'), true);

  assert.equal(isEyeBlinkMorphName('eyeWideLeft'), false);
  assert.equal(isEyeBlinkMorphName('eyeLookUpRight'), false);
  assert.equal(isEyeBlinkMorphName('mouthSmile'), false);
});

test('selectDefaultShowcaseClipIndex prioritizes calm idle/pose clips and avoids action loops', () => {
  assert.equal(selectDefaultShowcaseClipIndex(['Run', 'Attack_01', 'Breathing_Idle']), 2);
  assert.equal(selectDefaultShowcaseClipIndex(['Walk', 'Hero_Pose', 'Jump']), 1);
  assert.equal(selectDefaultShowcaseClipIndex(['Run', 'Walk', 'Slash', 'T_Pose']), -1);
  assert.equal(selectDefaultShowcaseClipIndex([]), -1);
});

test('computeModelFraming normalizes millimeter, centimeter, and meter models flush on floor y=0', () => {
  // Centimeter-scale model (170 cm tall, feet at y = -10)
  const cm = computeModelFraming(
    { x: 65, y: 170, z: 35 },
    { x: 2, y: 75, z: -4 },
    -10,
    2.05,
  );
  assert.ok(Math.abs(170 * cm.scale - 2.05) < 0.01);
  // Feet at minY * scale + offsetY === 0
  assert.ok(Math.abs(-10 * cm.scale + cm.offsetY) < 0.0001);
  assert.ok(cm.cameraDistance > cm.minDistance && cm.cameraDistance < cm.maxDistance);

  // Meter-scale model (1.65m tall)
  const m = computeModelFraming(
    { x: 0.6, y: 1.65, z: 0.32 },
    { x: 0, y: 0.825, z: 0 },
    0,
    2.05,
  );
  assert.ok(Math.abs(1.65 * m.scale - 2.05) < 0.01);
  assert.equal(m.offsetY, 0);

  // Full character height must fit comfortably inside the 34-degree vertical FOV with headroom
  const visibleHeightAtTarget = 2 * m.cameraDistance * Math.tan((17 * Math.PI) / 180);
  assert.ok(
    visibleHeightAtTarget >= 2.05 * 1.25,
    `expected visible height >= 2.56, got ${visibleHeightAtTarget}`,
  );
});

test('computeDownwardArmAxis rotates horizontal left (+X) and right (-X) arms strictly downward', () => {
  const leftAxis = computeDownwardArmAxis({ x: 1, y: 0, z: 0 });
  assert.ok(leftAxis, 'left horizontal arm should yield a valid axis');
  assert.ok(leftAxis.z < -0.99, 'left arm (+X) x (0,-1,0) must rotate around -Z to drop downward');

  const rightAxis = computeDownwardArmAxis({ x: -1, y: 0, z: 0 });
  assert.ok(rightAxis, 'right horizontal arm should yield a valid axis');
  assert.ok(rightAxis.z > 0.99, 'right arm (-X) x (0,-1,0) must rotate around +Z to drop downward');

  // Vertical vector already aligned with -Y returns null
  assert.equal(computeDownwardArmAxis({ x: 0, y: -1, z: 0 }), null);
});

test('evaluateSubtleLifeFrame produces smooth organic breathing and periodic natural eye blinks', () => {
  const rest = evaluateSubtleLifeFrame(0);
  const peakInhale = evaluateSubtleLifeFrame(1.95);
  assert.ok(peakInhale.breathCycle > 0.9, 'peak inhale should approach 1');
  assert.ok(rest.breathCycle < 0.05, 'start of breath cycle should be near exhale trough');
  assert.ok(Math.abs(peakInhale.chestPitchRad) > Math.abs(rest.chestPitchRad));
  assert.ok(peakInhale.rootBreathScaleY > 1.0 && peakInhale.rootBreathScaleY < 1.015);

  // Blink rests at 0 outside anchor windows and closes smoothly near anchor + 0.1s
  assert.equal(evaluateBlinkWeight(1.0), 0);
  assert.ok(evaluateBlinkWeight(2.7) > 0.85, 'eyelid should reach closed peak during blink');
  assert.equal(evaluateBlinkWeight(3.2), 0);
});

test('A-Pose and Combate stance offsets are calibrated and phase media keys stay unique', () => {
  assert.ok(APOSE_ARM_OFFSETS.upperArmDownRad > 0.7 && APOSE_ARM_OFFSETS.upperArmDownRad < 0.9);
  assert.ok(COMBAT_STANCE_OFFSETS.upperArmDownRad < NATURAL_POSE_ARM_OFFSETS.upperArmDownRad);
  assert.ok(COMBAT_STANCE_OFFSETS.spinePitchRad > 0);
  assert.notEqual(
    getCharacterPhaseGlbMediaKey('perola', 'livro2'),
    getCharacterPhaseGlbMediaKey('perola', 'livro4'),
  );
  assert.notEqual(
    getCharacterPhasePortraitMediaKey('perola', 'livro2'),
    getCharacterPhaseGlbMediaKey('perola', 'livro2'),
  );
});

