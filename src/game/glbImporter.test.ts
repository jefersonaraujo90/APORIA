import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD_CONSTANTS } from './combat';
import {
  ATTACH_SOCKETS,
  clampGlbScale,
  classifyAnimationClips,
  computeFrontSpawnPosition,
  computeGlbNormalization,
  computeProceduralStaticPose,
  detectModelFormat,
  getSocketPreset,
  normalizeRotationDeg,
  normalizeRotationDeg360,
} from './glbImporter';

test('computeGlbNormalization scales any raw Box3 to exact 4.3u height and anchors soles at Y=0', () => {
  const minX = 1.2;
  const maxX = 2.4;
  const minY = -0.85;
  const maxY = 1.15; // rawHeight = 2.0
  const minZ = -0.4;
  const maxZ = 0.8;

  const norm = computeGlbNormalization(minX, minY, minZ, maxX, maxY, maxZ);

  assert.equal(norm.rawHeight, 2.0);
  assert.ok(Math.abs(norm.baseScale - WORLD_CONSTANTS.CHARACTER_HEIGHT / 2.0) < 1e-6);

  const finalMinY = minY * norm.baseScale + norm.offsetY;
  const finalMaxY = maxY * norm.baseScale + norm.offsetY;
  const finalCenterX = ((minX + maxX) * 0.5) * norm.baseScale + norm.offsetX;
  const finalCenterZ = ((minZ + maxZ) * 0.5) * norm.baseScale + norm.offsetZ;

  assert.ok(Math.abs(finalMinY) < 1e-6, `Expected bottom at 0, got ${finalMinY}`);
  assert.ok(
    Math.abs(finalMaxY - WORLD_CONSTANTS.CHARACTER_HEIGHT) < 1e-6,
    `Expected top at 4.3, got ${finalMaxY}`,
  );
  assert.ok(Math.abs(finalCenterX) < 1e-6, `Expected centered X=0, got ${finalCenterX}`);
  assert.ok(Math.abs(finalCenterZ) < 1e-6, `Expected centered Z=0, got ${finalCenterZ}`);
});

test('computeGlbNormalization handles degenerate zero-height meshes safely without NaN/Infinity', () => {
  const norm = computeGlbNormalization(-1, 0, -1, 1, 0, 1);
  assert.ok(Number.isFinite(norm.baseScale) && norm.baseScale > 0);
  assert.ok(Number.isFinite(norm.offsetY));
});

test('clampGlbScale enforces 0.2x-4.0x bounds and format detector recognizes GLB/GLTF/OBJ/FBX', () => {
  assert.equal(clampGlbScale(0.05), 0.2);
  assert.equal(clampGlbScale(1.75), 1.75);
  assert.equal(clampGlbScale(9.5), 4.0);
  assert.equal(clampGlbScale(Number.NaN), 1.0);

  assert.equal(detectModelFormat('knight.GLB'), 'glb');
  assert.equal(detectModelFormat('armor.gltf'), 'gltf');
  assert.equal(detectModelFormat('sword.OBJ'), 'obj');
  assert.equal(detectModelFormat('boss_rig.fbx'), 'fbx');

  assert.equal(normalizeRotationDeg(270), -90);
  assert.equal(normalizeRotationDeg360(-90), 270);
  assert.equal(normalizeRotationDeg360(450), 90);
});

test('5 body attachment sockets cover torso, head, right_hand, left_hand, and back', () => {
  assert.equal(ATTACH_SOCKETS.length, 5);
  assert.equal(getSocketPreset('torso').id, 'torso');
  assert.equal(getSocketPreset('head').id, 'head');
  assert.equal(getSocketPreset('right_hand').id, 'right_hand');
  assert.equal(getSocketPreset('left_hand').id, 'left_hand');
  assert.equal(getSocketPreset('back').id, 'back');
  assert.ok(getSocketPreset('head').baseY > getSocketPreset('torso').baseY);
  assert.ok(getSocketPreset('back').baseZ < 0);
});

test('computeFrontSpawnPosition places first object exactly 3.0u ahead of player and spreads batch items', () => {
  // Player at (10, 20) facing -Z (yaw = PI)
  const first = computeFrontSpawnPosition(10, 20, Math.PI, 3.0, 0);
  assert.ok(Math.abs(first.x - 10) < 1e-6);
  assert.ok(Math.abs(first.z - 17) < 1e-6);

  const second = computeFrontSpawnPosition(10, 20, Math.PI, 3.0, 1);
  assert.ok(Math.hypot(second.x - first.x, second.z - first.z) > 2.0);
});

test('classifyAnimationClips detects Mixamo/Tripo3D locomotion & combat clips and provides safe fallbacks', () => {
  const rigged = classifyAnimationClips(['Armature|Idle_Loop', 'Walk_Forward', 'Sprint_Run', 'Sword_Attack']);
  assert.equal(rigged.idle, 'Armature|Idle_Loop');
  assert.equal(rigged.walk, 'Walk_Forward');
  assert.equal(rigged.run, 'Sprint_Run');
  assert.equal(rigged.attack, 'Sword_Attack');

  const single = classifyAnimationClips(['Take 001']);
  assert.equal(single.idle, 'Take 001');
  assert.equal(single.walk, 'Take 001');
  assert.equal(single.run, 'Take 001');

  const empty = classifyAnimationClips([]);
  assert.equal(empty.idle, null);
  assert.equal(empty.walk, null);
  assert.equal(empty.run, null);
});

test('computeProceduralStaticPose drives stride bob, 360° roll, punch lunge, and spinning kick for unrigged GLBs', () => {
  const base = {
    time: 1.0,
    action: 'idle',
    actionProgress: 0,
    punchStep: 0,
    grounded: true,
    isSwimming: false,
    groundSpeed: 0,
    speedNorm: 0,
    walkDistance: 0,
    leanPitch: 0,
    leanRoll: 0,
    vy: 0,
  };

  const runPose = computeProceduralStaticPose({
    ...base,
    action: 'run',
    groundSpeed: 12,
    speedNorm: 0.9,
    walkDistance: 1.0,
    leanPitch: 0.14,
  });
  assert.ok(runPose.tiltX > 0.14);
  assert.ok(runPose.offsetY >= 0);

  const rollMid = computeProceduralStaticPose({ ...base, action: 'roll', actionProgress: 0.5 });
  assert.ok(Math.abs(rollMid.tiltX - Math.PI) < 1e-6);

  const punchMid = computeProceduralStaticPose({ ...base, action: 'punch1', actionProgress: 0.35 });
  assert.ok(punchMid.tiltX > 0.15);
  assert.ok(Math.abs(punchMid.tiltY) > 0.3);

  const kickMid = computeProceduralStaticPose({ ...base, action: 'kick', actionProgress: 0.5 });
  assert.ok(Math.abs(kickMid.tiltY - Math.PI) < 1e-6);
  assert.ok(kickMid.tiltZ > 0.2);

  const jumpUp = computeProceduralStaticPose({ ...base, grounded: false, vy: 12 });
  assert.ok(jumpUp.scaleY > 1.0);
  assert.ok(jumpUp.tiltX < 0);
});
