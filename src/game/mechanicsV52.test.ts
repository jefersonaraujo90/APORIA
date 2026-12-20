import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEquipmentLoad,
  computeLockOnMovement,
  computeNoiseRadiusBlocks,
  computeOccultistClassProfile,
  cycleLockOnZone,
  INITIAL_CLASS_XP,
  INITIAL_FORGE_MATERIALS,
  isAttackerBehindTarget,
  LOCK_ON_ZONE_SPECS,
  parseSavePayload,
  resolveEffectiveLockZone,
  serializeSavePayload,
  WORLD_TELEPORT_LANDMARKS,
} from './mechanicsV52';
import { DEFAULT_SANDBOX_CONFIG } from './alcyoneKit';

test('Lock-On orbital strafe & backpedal keep facingYaw locked on target when pressing S or A/D', () => {
  // Player at (0, 20), Target at (0, 0) => target is in -Z direction (yaw = Math.PI)
  const backpedal = computeLockOnMovement(-1, 0, 0, 20, 0, 0);
  assert.equal(backpedal.hasMove, true);
  assert.equal(backpedal.isBackpedaling, true);
  assert.ok(Math.abs(backpedal.facingYaw - Math.PI) < 0.001, 'must keep facing target');
  assert.ok(backpedal.dirZ > 0.99, 'pressing S moves backward (+Z) while facing -Z');

  const strafeRight = computeLockOnMovement(0, 1, 0, 20, 0, 0);
  assert.equal(strafeRight.isStrafing, true);
  assert.ok(Math.abs(strafeRight.dirX - 1) < 0.001, 'pressing D orbits perpendicular (+X)');
  assert.ok(Math.abs(strafeRight.dirZ) < 0.001);
});

test('Anatomical Lock-On selector cycles head->torso->arms->legs and auto-switches to COSTAS when behind target', () => {
  assert.equal(cycleLockOnZone('head', 1), 'torso');
  assert.equal(cycleLockOnZone('torso', 1), 'arms');
  assert.equal(cycleLockOnZone('arms', 1), 'legs');
  assert.equal(cycleLockOnZone('legs', 1), 'head');
  assert.equal(cycleLockOnZone('head', -1), 'legs');

  // Target at (0,0) facing +Z (yaw=0): attacker at (0, 10) is in FRONT; attacker at (0, -10) is BEHIND
  assert.equal(isAttackerBehindTarget(0, 10, 0, 0, 0), false);
  assert.equal(isAttackerBehindTarget(0, -10, 0, 0, 0), true);

  const frontRes = resolveEffectiveLockZone('head', 0, 10, 0, 0, 0);
  assert.equal(frontRes.zone, 'head');
  assert.equal(frontRes.isBehind, false);
  assert.equal(frontRes.spec.adBonusPct, 22);
  assert.equal(frontRes.spec.stunChancePct, 5);

  const backRes = resolveEffectiveLockZone('head', 0, -10, 0, 0, 0);
  assert.equal(backRes.zone, 'back');
  assert.equal(backRes.isBehind, true);
  assert.equal(backRes.spec.ambushBackstabMult, 1.6);
  assert.equal(LOCK_ON_ZONE_SPECS.arms.reducesEnemyAsPct, 25);
  assert.equal(LOCK_ON_ZONE_SPECS.legs.reducesEnemyMsPct, 30);
});

test('Equipment weight alters MS and acoustic emission radius (1B idle, ~7B light, 15B-25B heavy/run)', () => {
  const light = computeEquipmentLoad('espada_fuso', [], 210);
  const heavy = computeEquipmentLoad(
    'adagas_perola',
    ['Couraça de Chumbo Grau 4 (Treino de Sobrepeso)'],
    210,
  );
  assert.ok(heavy.extraWeightKg > light.extraWeightKg + 90);
  assert.ok(heavy.msMultiplier < light.msMultiplier, 'heavy armor must reduce MS');
  assert.equal(heavy.loadLabel, 'Sobrepeso');

  const idleNoise = computeNoiseRadiusBlocks(0, heavy.extraWeightKg, heavy.noiseModBlocks, false, false, false);
  assert.equal(idleNoise.radiusBlocks, 1);

  const lightWalkNoise = computeNoiseRadiusBlocks(3.5, light.extraWeightKg, light.noiseModBlocks, false, false, false);
  assert.ok(lightWalkNoise.radiusBlocks >= 5 && lightWalkNoise.radiusBlocks <= 9);

  const heavyRunNoise = computeNoiseRadiusBlocks(13.5, heavy.extraWeightKg, heavy.noiseModBlocks, false, false, false);
  assert.ok(heavyRunNoise.radiusBlocks >= 15 && heavyRunNoise.radiusBlocks <= 25);
});

test('Organic Occultist Class progression responds to Shooter XP from throws/shots', () => {
  const base = computeOccultistClassProfile(INITIAL_CLASS_XP);
  assert.equal(base.shooterLevel, 1);

  const shooter = computeOccultistClassProfile({
    ...INITIAL_CLASS_XP,
    shooterXp: 95,
    anatomyXp: 30,
    tankXp: 15,
    stonesHit: 4,
    projectilesHit: 2,
  });
  assert.equal(shooter.shooterLevel, 3);
  assert.equal(shooter.dominantTitle, 'Atirador Ocultista');
  assert.equal(shooter.damagePct + shooter.tankPct + shooter.anatomyPct, 100);
});

test('Permanent Save JSON round-trips gold, equipment, ammo, materials, XP, and placed scenario props', () => {
  const payload = {
    version: 52 as const,
    savedAtIso: '2026-12-01T19:00:00.000Z',
    gold: 1230,
    weaponId: 'grilhoes_newton',
    ownedShopItems: ['Couraça de Chumbo Grau 4 (Treino de Sobrepeso)'],
    equippedShopItems: ['Couraça de Chumbo Grau 4 (Treino de Sobrepeso)'],
    activeAmmo: 'carmesim' as const,
    ammoStock: { azul: 6, branca: 3, carmesim: 9, purpura: 2, negra: 1, obsidiana: 12 },
    forgeMaterials: { ...INITIAL_FORGE_MATERIALS, lascaFerro: 11 },
    classXp: { ...INITIAL_CLASS_XP, shooterXp: 60, destructiblesBroken: 5 },
    atmosphere: 'blood_moon' as const,
    playerPos: { x: WORLD_TELEPORT_LANDMARKS.lake.x, z: WORLD_TELEPORT_LANDMARKS.lake.z },
    sandbox: { ...DEFAULT_SANDBOX_CONFIG },
    placedProps: [
      { id: 'prop_1', fileName: 'obelisk.glb', format: 'glb', x: 4.5, y: 4.2, z: 62.0, scale: 1.5, rotationDeg: 90 },
    ],
  };

  const json = serializeSavePayload(payload);
  const restored = parseSavePayload(json);
  assert.ok(restored !== null);
  assert.equal(restored.gold, 1230);
  assert.equal(restored.weaponId, 'grilhoes_newton');
  assert.equal(restored.equippedShopItems[0], 'Couraça de Chumbo Grau 4 (Treino de Sobrepeso)');
  assert.equal(restored.forgeMaterials.lascaFerro, 11);
  assert.equal(restored.classXp.shooterXp, 60);
  assert.equal(restored.placedProps.length, 1);
  assert.equal(restored.placedProps[0].rotationDeg, 90);
  assert.equal(parseSavePayload('{invalid json'), null);
});
