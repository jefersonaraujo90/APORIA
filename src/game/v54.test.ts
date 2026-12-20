import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialWorldState,
  stepWorldSimulation,
} from './combat';
import {
  acceptMarxContract,
  applyPlayerHitToLivingWorld,
  claimMarxContract,
  createLivingWorldState,
  getContextInteractionPrompt,
  getRosewoodInteriorHeight,
  LIVING_WORLD_CONSTANTS,
  registerStoneDistraction,
  resolveRosewoodInteriorBounds,
  stepLivingWorld,
} from './livingWorldSim';
import {
  checkFrontalAttackCone,
  chooseSamiraDanceStep,
  computeSamiraPassiveBonuses,
  cycleSamiraEneFocus,
  SAMIRA_ATLANTIC_RANGE_UNITS,
  SAMIRA_ENE_FOCUS_SPECS,
  SAMIRA_PONTO_FINAL_RANGE_UNITS,
} from './samiraKit';
import {
  classifyAmbientCgPbrFilename,
  sampleImportedHeightmapOffset,
  type ImportedHeightmapData,
} from './terrainBuilder';
import type { InputFrame } from './types';

function neutralInput(overrides: Partial<InputFrame> = {}): InputFrame {
  return {
    moveForward: 0,
    moveRight: 0,
    jumpPressed: false,
    jumpHeld: false,
    rollPressed: false,
    punchPressed: false,
    kickPressed: false,
    shieldPressed: false,
    ...overrides,
  };
}

test('Gaea / ambientCG PBR filename classifier & heightmap Scale Y / Flatten Valley sampling', () => {
  assert.equal(classifyAmbientCgPbrFilename('Terrain004_2K-JPG_Displacement.jpg'), 'height');
  assert.equal(classifyAmbientCgPbrFilename('Terrain004_2K-JPG_Color.jpg'), 'color');
  assert.equal(classifyAmbientCgPbrFilename('Terrain004_2K-JPG_NormalGL.jpg'), 'normal');
  assert.equal(classifyAmbientCgPbrFilename('Terrain004_2K-JPG_AmbientOcclusion.jpg'), 'ao');
  assert.equal(classifyAmbientCgPbrFilename('Terrain004_2K-JPG_Roughness.jpg'), 'roughness');
  assert.equal(classifyAmbientCgPbrFilename('readme.txt'), 'unknown');

  const samples = new Float32Array(16).fill(1.0); // Uniform peak ridge
  const map: ImportedHeightmapData = {
    width: 4,
    height: 4,
    samples,
    maxPeakY: 200,
    flattenValleyPct: 50,
    name: 'Terrain004_Displacement.jpg',
  };

  // Far ridge outside central combat sanctuary should rise to ~200u
  const farPeak = sampleImportedHeightmapOffset(1800, -1800, map, 3600);
  assert.ok(farPeak > 190 && farPeak <= 200.5, `Expected ~200u peak, got ${farPeak}`);

  // Bridge/central combat valley with 50% flattenValleyPct should be smoothly flattened near 0
  const centerValley = sampleImportedHeightmapOffset(0, 60, map, 3600);
  assert.ok(centerValley < 70, `Expected flattened central valley, got ${centerValley}`);

  // With 0% flatten, even center gets full peak height
  const rawMap: ImportedHeightmapData = { ...map, flattenValleyPct: 0 };
  const rawCenter = sampleImportedHeightmapOffset(0, 60, rawMap, 3600);
  assert.ok(rawCenter > 195, `Expected raw full height at 0% flatten, got ${rawCenter}`);
});

test('Directional Frontal Cone Hitbox prevents hitting enemies behind or sideways without Lock-On', () => {
  // Target at (0, -4) relative to attacker at (0, 0)
  // Attacker facing -Z (yaw = PI) -> direct hit (dot = 1)
  const facingTarget = checkFrontalAttackCone(0, 0, Math.PI, 0, -4, 6.0, 0.35);
  assert.equal(facingTarget.inCone, true);
  assert.ok(facingTarget.dot > 0.95);

  // Attacker facing +Z (yaw = 0, facing completely away!) -> MUST miss
  const facingAway = checkFrontalAttackCone(0, 0, 0, 0, -4, 6.0, 0.35);
  assert.equal(facingAway.inCone, false);
  assert.ok(facingAway.dot < -0.95);

  // Attacker facing sideways +X (yaw = PI/2) -> dot = 0 -> MUST miss
  const facingSideways = checkFrontalAttackCone(0, 0, Math.PI / 2, 0, -4, 6.0, 0.35);
  assert.equal(facingSideways.inCone, false);

  // Verify live combat simulation respects frontal cone (no 180° auto-snap!)
  const sim = createInitialWorldState();
  sim.player.x = sim.dummy.x;
  sim.player.z = sim.dummy.z + 3.2; // 3.2u south of dummy
  sim.player.yaw = 0; // Facing SOUTH (+Z), directly AWAY from dummy!
  const hpBefore = sim.dummy.hp;
  stepWorldSimulation(sim, neutralInput({ punchPressed: true }), 0, 0.016);
  for (let i = 0; i < 20; i++) {
    stepWorldSimulation(sim, neutralInput(), 0, 0.016);
  }
  assert.equal(sim.dummy.hp, hpBefore, 'Punching while facing away must deal 0 damage');

  // Now turn toward dummy (yaw = PI, facing NORTH -Z) -> punch MUST connect
  sim.player.yaw = Math.PI;
  stepWorldSimulation(sim, neutralInput({ punchPressed: true }), Math.PI, 0.016);
  for (let i = 0; i < 25; i++) {
    stepWorldSimulation(sim, neutralInput(), Math.PI, 0.016);
  }
  assert.ok(sim.dummy.hp < hpBefore, 'Punching while facing target within frontal cone must deal damage');
});

test('Samira Authorial 3D Kit: Passive (3x dark regen & Fricção), [Q] ENE shift, [E] Dance (9B), [R] Ponto Final (14B)', () => {
  assert.equal(cycleSamiraEneFocus('legs'), 'arms');
  assert.equal(cycleSamiraEneFocus('arms'), 'eyes');
  assert.equal(cycleSamiraEneFocus('eyes'), 'legs');

  assert.equal(SAMIRA_ENE_FOCUS_SPECS.legs.msMultiplier, 1.25);
  assert.equal(SAMIRA_ENE_FOCUS_SPECS.arms.adMultiplier, 1.3);
  assert.equal(SAMIRA_ENE_FOCUS_SPECS.eyes.revealsEnemyIntent, true);

  const darkBonus = computeSamiraPassiveBonuses(true, 5);
  assert.equal(darkBonus.hpRegenMultiplier, 3.0);
  assert.ok(Math.abs(darkBonus.friccaoAdMultiplier - 1.2) < 1e-6);

  const dayBonus = computeSamiraPassiveBonuses(false, 15); // Clamps at 10
  assert.equal(dayBonus.hpRegenMultiplier, 1.0);
  assert.equal(dayBonus.clampedStacks, 10);
  assert.ok(Math.abs(dayBonus.friccaoAdMultiplier - 1.4) < 1e-6);

  assert.equal(chooseSamiraDanceStep(false, 'pacific'), 'atlantic');
  assert.equal(chooseSamiraDanceStep(true, 'atlantic'), 'pacific');
  assert.ok(Math.abs(SAMIRA_ATLANTIC_RANGE_UNITS - 18.9) < 0.05);
  assert.ok(Math.abs(SAMIRA_PONTO_FINAL_RANGE_UNITS - 29.4) < 0.05);

  // Live simulation check for Samira [Q], [E], [R] & 3x dark HP regen
  const sim = createInitialWorldState();
  sim.player.hp = 100;
  sim.player.maxHp = 320;
  stepWorldSimulation(sim, neutralInput({ isInDarkness: true, samiraEneShiftPressed: true }), 0, 1.0);
  assert.equal(sim.player.samiraEneFocus, 'arms', '[Q] cycles ENE focus legs -> arms');
  assert.ok(sim.player.hp > 100, 'Darkness passive Rãs Negras regenerates HP');

  // Ponto Final [R] triggers projectile event
  const evs = stepWorldSimulation(sim, neutralInput({ samiraPontoFinalPressed: true }), 0, 0.016);
  assert.ok(
    evs.some((e) => e.type === 'samira_ponto_final'),
    '[R] Ponto Final emits arcane orb launch event',
  );
});

test('Living World: 6 Wandering Gankis, Aureole Mercy (5s crouch -> Blessed -20% ENE), 5 Nocturnal Predators, Marx Contracts & Rosewood Interior', () => {
  const lw = createLivingWorldState();
  assert.equal(lw.gankis.length, 6, 'Should spawn 6 wandering Gankis across Sunavesta');
  assert.equal(lw.predators.length, 5, 'Should register all 5 nocturnal predators');

  // 1. Moral Encounter: Aureole Mercy (crouched 5s without attacking -> Blessed)
  for (let i = 0; i < 110; i++) {
    stepLivingWorld(lw, {
      dt: 0.05,
      time: i * 0.05,
      playerX: LIVING_WORLD_CONSTANTS.AUREOLE_X + 4,
      playerY: 0,
      playerZ: LIVING_WORLD_CONSTANTS.AUREOLE_Z,
      playerYaw: 0,
      camFwdX: 0,
      camFwdZ: -1,
      playerNoiseLevel: 5,
      playerIsCrouching: true,
      playerIsBlocking: false,
      playerIsRolling: false,
      flashlightOn: false,
      atmosphere: 'day',
      samiraEyesActive: false,
      getGroundHeight: () => 0,
    });
  }
  assert.equal(lw.aureoleBlessed, true, 'Crouching calmly near Aureole for 5s grants Bênção do Aureole');
  assert.equal(lw.aureoleGuilt, false);

  // 2. Marx Context Prompt + Contract Acceptance & Gold Claim
  const marxPrompt = getContextInteractionPrompt(
    lw,
    LIVING_WORLD_CONSTANTS.MARX_NPC_X + 2,
    LIVING_WORLD_CONSTANTS.MARX_NPC_Z,
  );
  assert.equal(marxPrompt?.kind, 'marx_talk');
  assert.equal(acceptMarxContract(lw, 'contract_ganki_roads'), true);

  // Kill 2 wandering Gankis using directional hits
  for (let k = 0; k < 2; k++) {
    const g = lw.gankis[k];
    g.parryWindow = 0;
    const evs: import('./livingWorldSim').LivingWorldEvent[] = [];
    applyPlayerHitToLivingWorld(
      lw,
      {
        attackerX: g.x,
        attackerZ: g.z + 3,
        attackerYaw: Math.PI, // Facing North toward Ganki
        rangeUnits: 8,
        rawPhysicalDamage: 1200,
        rawSpiritualDamage: 0,
        rawTrueDamage: 0,
      },
      evs,
    );
  }
  const paidGold = claimMarxContract(lw, 'contract_ganki_roads');
  assert.equal(paidGold, 140, 'Claiming completed Ganki contract pays 140 real Gold');

  // 3. Nocturnal Predators: Stone [G] distracts Ouvinte Cego + Meathead spawns after > 7s walking in pitch dark
  const nightLw = createLivingWorldState();
  // First step once at night so Ouvinte Cego activates
  stepLivingWorld(nightLw, {
    dt: 0.05,
    time: 1,
    playerX: 40,
    playerY: 0,
    playerZ: 140,
    playerYaw: 0,
    camFwdX: 0,
    camFwdZ: -1,
    playerNoiseLevel: 10,
    playerIsCrouching: false,
    playerIsBlocking: false,
    playerIsRolling: false,
    flashlightOn: false,
    atmosphere: 'violet_night',
    samiraEyesActive: false,
    getGroundHeight: () => 0,
  });
  const distEvs: import('./livingWorldSim').LivingWorldEvent[] = [];
  registerStoneDistraction(nightLw, 55, 140, distEvs);
  const ouvinte = nightLw.predators.find((pr) => pr.kind === 'ouvinte_cego')!;
  assert.equal(ouvinte.state, 'investigate', 'Stone throw [G] lures Ouvinte Cego to investigate');

  // Walk > 7.5s in pitch dark without flashlight -> Meathead activates
  for (let i = 0; i < 160; i++) {
    stepLivingWorld(nightLw, {
      dt: 0.05,
      time: 2 + i * 0.05,
      playerX: 15,
      playerY: 0,
      playerZ: 15,
      playerYaw: 0,
      camFwdX: 0,
      camFwdZ: -1,
      playerNoiseLevel: 15,
      playerIsCrouching: false,
      playerIsBlocking: false,
      playerIsRolling: false,
      flashlightOn: false,
      atmosphere: 'violet_night',
      samiraEyesActive: false,
      getGroundHeight: () => 0,
    });
  }
  const meathead = nightLw.predators.find((pr) => pr.kind === 'meathead')!;
  assert.equal(meathead.active, true, 'Walking > 7s in pitch dark without Flashlight summons Meathead');

  // 4. Rosewood Interior Staircase & Underground Basement Physics
  const topY = getRosewoodInteriorHeight(0, LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_START_Z + 5);
  const midY = getRosewoodInteriorHeight(
    0,
    (LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_START_Z + LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_END_Z) * 0.5,
  );
  const baseY = getRosewoodInteriorHeight(0, LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_END_Z - 10);
  assert.equal(topY, 0);
  assert.ok(midY < -5 && midY > -9, `Expected mid-staircase depth ~-7, got ${midY}`);
  assert.equal(baseY, LIVING_WORLD_CONSTANTS.INTERIOR_BASEMENT_Y);

  const clamped = resolveRosewoodInteriorBounds(999, -9999);
  assert.ok(clamped.x <= 24 && clamped.z >= LIVING_WORLD_CONSTANTS.INTERIOR_BASEMENT_MIN_Z);
  assert.ok(
    LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_Z < -4000,
    'Rosewood Interior must lie outside the 7200x7200 exterior terrain to prevent wall/tree clipping',
  );
});

test('Cabana do Marx sits on dry forest ground outside swamp mudflats and river', async () => {
  const { getHydrologyAt } = await import('./hydrography');
  const { WORLD_TELEPORT_LANDMARKS } = await import('./mechanicsV52');
  const cabinHydro = getHydrologyAt(
    LIVING_WORLD_CONSTANTS.MARX_CABIN_X,
    LIVING_WORLD_CONSTANTS.MARX_CABIN_Z,
  );
  const tpHydro = getHydrologyAt(
    WORLD_TELEPORT_LANDMARKS.marx_cabin.x,
    WORLD_TELEPORT_LANDMARKS.marx_cabin.z,
  );
  assert.equal(cabinHydro.isSwamp, false, 'Marx Cabin must not sit in swamp');
  assert.equal(cabinHydro.waterDepth, 0, 'Marx Cabin must sit on dry ground');
  assert.equal(tpHydro.isSwamp, false, 'Marx Cabin teleport point must not sit in swamp');
  assert.equal(tpHydro.waterDepth, 0, 'Marx Cabin teleport point must sit on dry ground');
});

