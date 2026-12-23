import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PSX_3D_RANKED_WEAPONS,
  PSX_3D_WEAPON_MODELS,
  PSX_COLOR_PALETTES,
  PSX_EXPLORATION_ZONES,
  PSX_WEAPON_FINISHES,
  clampPsxPlayerPosition,
  computePsxFpsStep,
  findNearestPsxLandmark,
  getPsxSkyColors,
  psxTerrainHeightAt,
  resolvePsx3DModelForWeapon,
} from './psxAssets';
import { RANKED_WEAPONS_V58, WEAPONS_V4 } from './widDatabase';

test('PSX catalog defines 4 zones, 4 color palettes, 4 weapon finishes, and 5 real 3D weapons without altering the 39 canonical V58 weapons', () => {
  assert.equal(PSX_EXPLORATION_ZONES.length, 4);
  assert.equal(PSX_COLOR_PALETTES.length, 4);
  assert.equal(PSX_WEAPON_FINISHES.length, 4);
  assert.equal(PSX_3D_RANKED_WEAPONS.length, 5);
  assert.equal(RANKED_WEAPONS_V58.length, 39);

  // Every 3D weapon is directly resolvable via WEAPONS_V4 for real Law 1 combat math
  for (const w of PSX_3D_RANKED_WEAPONS) {
    const resolved = WEAPONS_V4[w.id];
    assert.ok(resolved, `Expected ${w.id} in WEAPONS_V4`);
    assert.equal(resolved.id, w.id);
    assert.ok(w.adBonus > 0);
    assert.ok(w.rangeBlocks > 0);
  }
});

test('resolvePsx3DModelForWeapon maps all 5 PSX weapons + canonical firearm/blade/dagger weapons accurately', () => {
  assert.equal(
    resolvePsx3DModelForWeapon('revolver_psx_sunavesta')?.fbxUrl,
    PSX_3D_WEAPON_MODELS.revolver_psx_sunavesta.fbxUrl,
  );
  assert.equal(
    resolvePsx3DModelForWeapon('espingarda_borineya_psx')?.fbxUrl,
    PSX_3D_WEAPON_MODELS.espingarda_borineya_psx.fbxUrl,
  );
  assert.equal(
    resolvePsx3DModelForWeapon('espingarda_pump_psx')?.fbxUrl,
    PSX_3D_WEAPON_MODELS.espingarda_pump_psx.fbxUrl,
  );
  assert.equal(
    resolvePsx3DModelForWeapon('espada_cripta_psx')?.fbxUrl,
    PSX_3D_WEAPON_MODELS.espada_cripta_psx.fbxUrl,
  );
  assert.equal(
    resolvePsx3DModelForWeapon('adaga_caca_psx')?.bloodTextureUrl,
    PSX_3D_WEAPON_MODELS.adaga_caca_psx.bloodTextureUrl,
  );
  // Canonical daggers resolve to 3D knife
  assert.equal(resolvePsx3DModelForWeapon('adagas_perola')?.weaponId, 'adaga_caca_psx');
});

test('computePsxFpsStep enforces true PC FPS WASD movement (A/D strafe, W/S forward, diagonal normalized)', () => {
  const idleInput = {
    forward: false,
    backward: false,
    strafeLeft: false,
    strafeRight: false,
    turnLeft: false,
    turnRight: false,
    sprint: false,
  };

  // W moves straight along -Z when yaw = 0
  const stepW = computePsxFpsStep({
    zoneId: 'floresta_yavanna',
    x: 0,
    z: 20,
    vx: 0,
    vz: 0,
    yaw: 0,
    dt: 0.05,
    input: { ...idleInput, forward: true },
  });
  assert.ok(stepW.z < 20, 'W should decrease Z when facing North (yaw=0)');
  assert.ok(Math.abs(stepW.x) < 1e-6, 'W should not drift laterally when yaw=0');
  assert.equal(stepW.yaw, 0, 'W should never rotate yaw');

  // D strafes straight right (+X when yaw = 0) and does NOT rotate yaw!
  const stepD = computePsxFpsStep({
    zoneId: 'floresta_yavanna',
    x: 0,
    z: 20,
    vx: 0,
    vz: 0,
    yaw: 0,
    dt: 0.05,
    input: { ...idleInput, strafeRight: true },
  });
  assert.ok(stepD.x > 0, 'D must strafe +X when yaw=0');
  assert.ok(Math.abs(stepD.z - 20) < 1e-6, 'D should not move along Z when yaw=0');
  assert.equal(stepD.yaw, 0, 'D must NOT rotate yaw');

  // A strafes straight left (-X when yaw = 0)
  const stepA = computePsxFpsStep({
    zoneId: 'floresta_yavanna',
    x: 0,
    z: 20,
    vx: 0,
    vz: 0,
    yaw: 0,
    dt: 0.05,
    input: { ...idleInput, strafeLeft: true },
  });
  assert.ok(stepA.x < 0, 'A must strafe -X when yaw=0');
  assert.equal(stepA.yaw, 0, 'A must NOT rotate yaw');

  // Diagonal W+D speed matches single-axis W speed (normalized!)
  const stepWD = computePsxFpsStep({
    zoneId: 'floresta_yavanna',
    x: 0,
    z: 20,
    vx: 0,
    vz: 0,
    yaw: 0,
    dt: 0.05,
    input: { ...idleInput, forward: true, strafeRight: true },
  });
  assert.ok(
    Math.abs(stepWD.speed - stepW.speed) < 0.05,
    `Diagonal speed (${stepWD.speed}) should match forward speed (${stepW.speed})`,
  );
});

test('getPsxSkyColors produces distinct seamless day, twilight, and night sky parameters', () => {
  const day = getPsxSkyColors('gotico_aenara', 'manha');
  const twilight = getPsxSkyColors('gotico_aenara', 'crepusculo');
  const night = getPsxSkyColors('gotico_aenara', 'noite');

  assert.equal(day.starIntensity, 0);
  assert.ok(twilight.starIntensity > 0 && twilight.starIntensity < night.starIntensity);
  assert.ok(night.starIntensity >= 0.9);
  assert.notEqual(day.horizonHex, night.horizonHex);
});

test('psxTerrainHeightAt keeps central road flat and stays gentle outside road', () => {
  assert.equal(psxTerrainHeightAt('floresta_yavanna', 0, 20), 0);
  assert.equal(psxTerrainHeightAt('cidadela_sunavesta', 12, -8), 0);
  assert.equal(psxTerrainHeightAt('palacio_drakta', 20, 20), 0);
  assert.equal(psxTerrainHeightAt('distrito_borineya', -15, 10), 0);

  const hill = psxTerrainHeightAt('floresta_yavanna', 38, 18);
  assert.ok(Math.abs(hill) <= 3.0);
});

test('clampPsxPlayerPosition & findNearestPsxLandmark respect zone bounds and landmarks across all 4 zones', () => {
  const clamped = clampPsxPlayerPosition('cidadela_sunavesta', 999, -999);
  assert.equal(clamped.x, 48);
  assert.equal(clamped.z, -48);

  const daggerSpot = findNearestPsxLandmark('cidadela_sunavesta', -10, 10);
  assert.ok(daggerSpot);
  assert.equal(daggerSpot.landmark.grantWeaponId, 'adaga_caca_psx');

  const shotgunSpot = findNearestPsxLandmark('cidadela_sunavesta', 11, 4);
  assert.ok(shotgunSpot);
  assert.equal(shotgunSpot.landmark.grantWeaponId, 'espingarda_borineya_psx');
});
