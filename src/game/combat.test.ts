import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySandboxConfig,
  bridgeDeckHeightAt,
  createInitialWorldState,
  getSurfaceTypeAt,
  getTerrainHeight,
  groundHeightAt,
  lowFrequencyTerrainWave,
  resolveWorldCollisions,
  setWorldHero,
  stepWorldSimulation,
  WORLD_CONSTANTS,
} from './combat';
import type { InputFrame } from './types';
import { getWorldEnvironment } from './worldLayout';

const idleInput: InputFrame = {
  moveForward: 0,
  moveRight: 0,
  jumpPressed: false,
  jumpHeld: false,
  rollPressed: false,
  punchPressed: false,
  kickPressed: false,
  shieldPressed: false,
};

test('Modular Metric Table enforces exact proportions (4.3u character, 33.0u bridge, 180.0u road, 26.0u arches, 85-115u towers, >=24u pine clearance)', () => {
  assert.equal(WORLD_CONSTANTS.CHARACTER_HEIGHT, 4.3);
  assert.equal(WORLD_CONSTANTS.BRIDGE_WIDTH, 33.0);
  assert.equal(WORLD_CONSTANTS.BRIDGE_START_Z - WORLD_CONSTANTS.GATE_Z, 180.0);
  assert.equal(WORLD_CONSTANTS.ARCH_HEIGHT, 26.0);
  assert.ok(WORLD_CONSTANTS.CASTLE_WALL_HEIGHT >= 85.0 && WORLD_CONSTANTS.CASTLE_WALL_HEIGHT <= 115.0);
  assert.ok(WORLD_CONSTANTS.CASTLE_TOWER_MAX_HEIGHT >= 85.0 && WORLD_CONSTANTS.CASTLE_TOWER_MAX_HEIGHT <= 115.0);
  assert.ok(
    WORLD_CONSTANTS.PINE_MIN_ABS_X - WORLD_CONSTANTS.BRIDGE_HALF_WIDTH >= 24.0,
    'Pines must be strictly >= 24.0 units from the 33.0u bridge edges',
  );
  assert.equal(WORLD_CONSTANTS.TERRAIN_SIZE, 7200.0);
  assert.equal(WORLD_CONSTANTS.TERRAIN_SEGMENTS, 288);
  assert.equal(WORLD_CONSTANTS.WORLD_HALF_EXTENT, 3520.0);
});

test('Open-world 7200x7200 Continental Sunavesta has zero invisible walls, exact getTerrainHeight, sliding tree collision, and frontier biomes', () => {
  const world = createInitialWorldState();
  // Walk freely past the southern bridge exit (z > 90) onto the winding dirt trail toward the Manor
  world.player.x = 6;
  world.player.z = 108;
  world.player.y = groundHeightAt(6, 108);
  const resolvedTrail = resolveWorldCollisions(6, 108, world.dummy.x, world.dummy.z);
  assert.ok(resolvedTrail.z > 100, `Expected open passage past bridge exit z=90, got z=${resolvedTrail.z}`);

  // Walk deep into the expanded continental 7200x7200 South/SE flowering meadow (e.g., x=460, z=1020) with zero invisible walls
  const resolvedDeep = resolveWorldCollisions(460, 1020, world.dummy.x, world.dummy.z);
  assert.ok(Math.hypot(resolvedDeep.x - 460, resolvedDeep.z - 1020) < 12, 'Expected free exploration in continental SE meadow');

  // Verify surface detection: bridge -> stone, sinuous trail -> dirt, deep woods -> grass
  assert.equal(getSurfaceTypeAt(0, 60), 'stone');
  assert.equal(getSurfaceTypeAt(48, 148), 'dirt');
  assert.equal(getSurfaceTypeAt(-180, -40), 'grass');

  // Verify bounded core woodland trees (no extra generic trees in expanded outer frontiers) + East Giant Wall + North Contrast Trees
  const env = getWorldEnvironment();
  assert.ok(env.trees.length >= 1350 && env.trees.length <= 1650, `Expected bounded core forest trees (1350..1650), got ${env.trees.length}`);
  assert.ok(env.eastGiantTrees.length >= 100, `Expected 100+ colossal Eastern giant trees, got ${env.eastGiantTrees.length}`);
  assert.ok(env.northContrastTrees.length >= 60, `Expected 60+ sparse Northern contrasting trees, got ${env.northContrastTrees.length}`);
  assert.ok(env.rocks.length + env.stoneWalls.length >= 650, `Expected 650+ rocks/walls in Sunavesta`);
  const t0 = env.trees[0];
  const pushed = resolveWorldCollisions(t0.x + 0.1, t0.z, world.dummy.x, world.dummy.z);
  assert.ok(
    Math.hypot(pushed.x - t0.x, pushed.z - t0.z) >= t0.trunkRadius + 0.9,
    'Expected smooth sliding push-out from physical tree trunk',
  );

  // Verify getTerrainHeight matches groundHeightAt identically
  assert.equal(getTerrainHeight(132, 224), groundHeightAt(132, 224));
});

test('Low-frequency topography produces smooth rolling waves with zero abrupt crumpled-paper spikes and gentle bridge rise', () => {
  const expectedWave =
    Math.sin(80 * 0.012) * 3.5 + Math.cos(40 * 0.01) * 3.0 + Math.sin((80 + 40) * 0.025) * 1.2;
  assert.ok(Math.abs(lowFrequencyTerrainWave(80, 40) - expectedWave) < 1e-9);

  for (let x = 55; x <= 220; x += 15) {
    const h1 = groundHeightAt(x, 10);
    const h2 = groundHeightAt(x + 5, 10);
    assert.ok(
      Math.abs(h2 - h1) < 1.2,
      `Expected smooth low-frequency hillside slope at x=${x}, got delta=${Math.abs(h2 - h1)}`,
    );
  }

  const bridgeStart = bridgeDeckHeightAt(90);
  const bridgeMid = bridgeDeckHeightAt(0);
  const bridgeGate = bridgeDeckHeightAt(-90);
  assert.ok(bridgeMid > bridgeStart + 4.0, `Expected gentle rise mid=${bridgeMid} > start=${bridgeStart}`);
  assert.ok(bridgeGate > bridgeMid + 4.0, `Expected gentle rise gate=${bridgeGate} > mid=${bridgeMid}`);
});

test('Locomotion applies Momentum Lean on acceleration, Braking Step on stop, and distance-locked Zero Foot-Sliding', () => {
  const world = createInitialWorldState();
  const startZ = world.player.z;

  for (let i = 0; i < 36; i++) {
    stepWorldSimulation(world, { ...idleInput, moveForward: 1 }, 0, 1 / 60);
  }
  const actualTravel = Math.abs(world.player.z - startZ);
  assert.ok(world.player.leanPitch > 0.08, `Expected positive forward momentum lean, got ${world.player.leanPitch}`);
  assert.ok(world.player.groundSpeed > WORLD_CONSTANTS.RUN_CLIP_THRESHOLD, 'Expected player to reach run clip speed');
  assert.ok(
    Math.abs(world.player.walkDistance - actualTravel) < 0.25,
    `Zero foot-sliding: walkDistance (${world.player.walkDistance}) must match ground travel (${actualTravel})`,
  );

  stepWorldSimulation(world, idleInput, 0, 1 / 60);
  assert.equal(world.player.action, 'brake');
  assert.ok(world.player.brakingTimer > 0);
});

test('Runic Hexagonal Shield [E] conjures dome, expands smoothly, and triggers arcane deflection events', () => {
  const world = createInitialWorldState();
  const openEvents = stepWorldSimulation(world, { ...idleInput, shieldPressed: true }, 0, 1 / 60);
  assert.equal(world.player.shieldActive, true);
  assert.equal(openEvents.some((e) => e.type === 'shield_open'), true);

  let deflected = false;
  for (let i = 0; i < 90; i++) {
    const ev = stepWorldSimulation(world, idleInput, 0, 1 / 60);
    if (ev.some((e) => e.type === 'shield_deflect')) deflected = true;
  }
  assert.ok(world.player.shieldExpand > 0.9, `Expected shield dome expanded, got ${world.player.shieldExpand}`);
  assert.equal(deflected, true, 'Expected active Runic Dome to deflect arcane bolts with shockwaves');

  const closeEvents = stepWorldSimulation(world, { ...idleInput, shieldPressed: true }, 0, 1 / 60);
  assert.equal(world.player.shieldActive, false);
  assert.equal(closeEvents.some((e) => e.type === 'shield_close'), true);
});

test('Combo chain Punch -> Punch -> Kick -> Dodge Roll hits scaled dummy and raises Combo & Stacks', () => {
  const world = createInitialWorldState();
  world.player.x = WORLD_CONSTANTS.DUMMY_X;
  world.player.z = WORLD_CONSTANTS.DUMMY_Z + 3.6;
  world.player.y = groundHeightAt(world.player.x, world.player.z);
  world.player.yaw = Math.PI;

  stepWorldSimulation(world, { ...idleInput, punchPressed: true }, 0, 1 / 60);
  assert.equal(world.player.action, 'punch1');

  let hit1 = false;
  for (let i = 0; i < 12; i++) {
    const ev = stepWorldSimulation(world, idleInput, 0, 1 / 60);
    if (ev.some((e) => e.type === 'hit_dummy')) hit1 = true;
  }
  assert.equal(hit1, true);
  assert.equal(world.player.comboCount, 1);

  for (let i = 0; i < 6; i++) stepWorldSimulation(world, idleInput, 0, 1 / 60);
  stepWorldSimulation(world, { ...idleInput, punchPressed: true }, 0, 1 / 60);
  assert.equal(world.player.action, 'punch2');

  for (let i = 0; i < 14; i++) stepWorldSimulation(world, idleInput, 0, 1 / 60);
  assert.equal(world.player.comboCount, 2);

  stepWorldSimulation(world, { ...idleInput, kickPressed: true }, 0, 1 / 60);
  assert.equal(world.player.action, 'kick');

  for (let i = 0; i < 18; i++) stepWorldSimulation(world, idleInput, 0, 1 / 60);
  assert.equal(world.player.comboCount, 3);

  const evRoll = stepWorldSimulation(
    world,
    { ...idleInput, rollPressed: true, moveForward: 1 },
    0,
    1 / 60,
  );
  assert.equal(world.player.action, 'roll');
  assert.equal(evRoll.some((e) => e.type === 'roll'), true);
});

test('Alcyone v5.0 kit: [R] Manto (+340 HP), [W] 6s Crimson Wall, [Q] Leap + Bleed, [E] Shadow Dash behind dummy, and Counter-Attack resets AS stacks', () => {
  const world = createInitialWorldState();
  setWorldHero(world, 'alcyone');
  assert.equal(world.player.heroId, 'alcyone');
  assert.equal(world.player.maxHp, 340);

  // [R] Transformation -> +340 HP (340 -> 680), AR 40, MR 68, Range 8..13B
  const evR = stepWorldSimulation(world, { ...idleInput, skillRPressed: true }, 0, 1 / 60);
  assert.equal(world.player.transformed, true);
  assert.equal(world.player.maxHp, 680);
  assert.equal(world.alcyoneStats.ar, 40);
  assert.equal(world.alcyoneStats.mr, 68);
  assert.equal(evR.some((e) => e.type === 'alcyone_r_toggle'), true);

  // [W] Muralha Carmesim -> 6.0s physical wall behind target
  const evW = stepWorldSimulation(world, { ...idleInput, skillWPressed: true }, 0, 1 / 60);
  assert.equal(world.crimsonWall.active, true);
  assert.ok(world.crimsonWall.timer > 5.8);
  assert.equal(evW.some((e) => e.type === 'alcyone_w_wall'), true);

  // [Q] Presas na Jugular (in Tr. pulls dummy closer + applies 10s Bleed!)
  const dummyStartZ = world.dummy.z;
  const evQ = stepWorldSimulation(world, { ...idleInput, skillQPressed: true }, 0, 1 / 60);
  assert.equal(evQ.some((e) => e.type === 'alcyone_q_pull'), true);
  assert.ok(world.dummy.bleedTimer >= 9.5);
  for (let i = 0; i < 20; i++) stepWorldSimulation(world, idleInput, 0, 1 / 60);
  assert.ok(world.dummy.z > dummyStartZ, 'Expected Tr. Cape Pull to drag dummy closer toward Alcyone');

  // [AA] Stacks +4% AS and hits in 13B cape range
  const evAA = stepWorldSimulation(world, { ...idleInput, punchPressed: true }, 0, 1 / 60);
  assert.equal(evAA.some((e) => e.type === 'alcyone_aa'), true);
  assert.equal(world.player.asStacks, 1);

  // [E] Avanço das Sombras dashes around target and finishes behind dummy's back (z < dummy.z)
  stepWorldSimulation(world, { ...idleInput, skillEPressed: true }, 0, 1 / 60);
  let backstabFired = false;
  for (let i = 0; i < 35; i++) {
    const ev = stepWorldSimulation(world, idleInput, 0, 1 / 60);
    if (ev.some((e) => e.type === 'alcyone_e_backstab')) backstabFired = true;
  }
  assert.equal(backstabFired, true);
  assert.ok(world.player.z < world.dummy.z, 'Expected [E] Avanço das Sombras to arrive behind dummy back');

  // Sandbox Cheat: Dummy Counter-Attack resets Alcyone's AS stacks back to 0%!
  applySandboxConfig(world, { ...world.sandbox, dummyCounterAttack: true });
  world.player.asStacks = 3;
  world.dummy.counterCooldown = 0.05;
  let counterHit = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepWorldSimulation(world, idleInput, 0, 1 / 60);
    if (ev.some((e) => e.type === 'dummy_counter_hit')) counterHit = true;
  }
  assert.equal(counterHit, true);
  assert.equal(world.player.asStacks, 0, 'Dummy counter-attack must reset Alcyone AS stacks to 0%');
});

