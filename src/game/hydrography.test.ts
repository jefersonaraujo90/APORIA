import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialWorldState,
  getSurfaceTypeAt,
  getTerrainHeight,
  stepWorldSimulation,
} from './combat';
import {
  computeShorelineWetness,
  getContinentalBiomeWeights,
  getHydrologyAt,
  getRawTerrainHeight,
  HYDRO_LANDMARKS,
  SWAMP_MS_MULTIPLIER,
  SWIM_DEPTH_THRESHOLD,
  SWIM_SURFACE_FOOT_OFFSET,
  WATER_LEVEL,
} from './hydrography';
import type { InputFrame } from './types';

const IDLE_INPUT: InputFrame = {
  moveForward: 0,
  moveRight: 0,
  jumpPressed: false,
  jumpHeld: false,
  rollPressed: false,
  punchPressed: false,
  kickPressed: false,
  shieldPressed: false,
  skillQPressed: false,
  skillWPressed: false,
  skillEPressed: false,
  skillRPressed: false,
};

test('Hydrography: River flows deep underneath Monumental Bridge while deck stays dry', () => {
  assert.equal(WATER_LEVEL, -1.8);
  const underBridge = getHydrologyAt(0, HYDRO_LANDMARKS.RIVER_BRIDGE_Z);
  assert.ok(
    underBridge.rawY < WATER_LEVEL - 3.0,
    `Expected river channel beneath bridge to be submerged (< -4.8), got ${underBridge.rawY}`,
  );
  assert.ok(underBridge.waterDepth > 3.0, `Expected river water depth > 3u, got ${underBridge.waterDepth}`);

  const deckY = getTerrainHeight(0, HYDRO_LANDMARKS.RIVER_BRIDGE_Z);
  assert.ok(deckY > 8.0, `Expected stone bridge deck above river (> 8u), got ${deckY}`);
  assert.equal(getSurfaceTypeAt(0, HYDRO_LANDMARKS.RIVER_BRIDGE_Z), 'stone');
});

test('Hydrography: Deep Forest Lake has abyssal basin (>20u) and drains toward river/sea', () => {
  const lake = getHydrologyAt(HYDRO_LANDMARKS.LAKE_CENTER_X, HYDRO_LANDMARKS.LAKE_CENTER_Z);
  assert.ok(
    lake.waterDepth > 20.0,
    `Expected Deep Forest Lake depth > 20u for thalassophobia gradient, got ${lake.waterDepth}`,
  );
  assert.equal(getSurfaceTypeAt(HYDRO_LANDMARKS.LAKE_CENTER_X, HYDRO_LANDMARKS.LAKE_CENTER_Z), 'water');
});

test('Hydrography: Swamp & Mudflats sit within [WATER_LEVEL-0.45, WATER_LEVEL+0.65] and register as mud', () => {
  const swamp = getHydrologyAt(HYDRO_LANDMARKS.SWAMP_CENTER_X, HYDRO_LANDMARKS.SWAMP_CENTER_Z);
  assert.ok(swamp.isSwamp, 'Expected swamp center to flag isSwamp === true');
  assert.ok(
    swamp.rawY >= WATER_LEVEL - 0.5 && swamp.rawY <= WATER_LEVEL + 0.7,
    `Expected swamp terrain in flooded mud range [-2.3, -1.1], got ${swamp.rawY}`,
  );
  assert.equal(getSurfaceTypeAt(HYDRO_LANDMARKS.SWAMP_CENTER_X, HYDRO_LANDMARKS.SWAMP_CENTER_Z), 'mud');
});

test('Hydrography: Continental Geography — Ocean strictly on West/SW; North, East & South/SE are 100% dry non-island land', () => {
  // Continental Non-Island Proof: North, East, and South/Southeast have ZERO ocean!
  const farNorth = getHydrologyAt(-130, -1800);
  assert.equal(farNorth.seaInfluence, 0, 'North must be continental highlands/mountains, never ocean');
  assert.ok(farNorth.rawY > WATER_LEVEL + 2.0, `Expected dry Northern land, got rawY=${farNorth.rawY}`);

  const farEast = getHydrologyAt(2200, 0);
  assert.equal(farEast.seaInfluence, 0, 'East must be continental giant-tree forest, never ocean');
  assert.ok(farEast.rawY > WATER_LEVEL + 1.0, `Expected dry Eastern giant forest, got rawY=${farEast.rawY}`);

  const southMeadow = getHydrologyAt(460, 1020);
  const farSouthEast = getHydrologyAt(850, 2000);
  assert.equal(southMeadow.seaInfluence, 0, 'South/SE flowering meadow must have zero ocean');
  assert.equal(farSouthEast.seaInfluence, 0, 'Far Southeast must remain dry continental land');
  assert.ok(southMeadow.rawY > WATER_LEVEL + 1.0, `Expected dry SE meadow, got rawY=${southMeadow.rawY}`);

  // West/Southwest Ocean & Beach Cove check
  const deepWestSea = getHydrologyAt(-1480, 960);
  assert.ok(
    deepWestSea.waterDepth > 25.0,
    `Expected abyssal West/SW coastal sea depth > 25u at (-1480, 960), got ${deepWestSea.waterDepth}`,
  );
  assert.ok(deepWestSea.seaInfluence > 0.7, `Expected seaInfluence > 0.7 offshore West, got ${deepWestSea.seaInfluence}`);

  // Walk westward from dry inland across West/SW beach sand into ocean and verify smooth wetness transition
  let sawSand = false;
  let sawWetShore = false;
  for (let x = -940; x >= -1240; x -= 6) {
    const h = getHydrologyAt(x, 960);
    if (h.coastSandInfluence > 0.45 && h.rawY > WATER_LEVEL + 0.3) sawSand = true;
    if (h.wetnessFactor > 0.25 && h.wetnessFactor < 0.95) sawWetShore = true;
  }
  assert.ok(sawSand, 'Expected dry pale beach sand band along West/SW coastal shore');
  assert.ok(sawWetShore, 'Expected smooth intermediate wetness band along West/SW coastal shoreline');

  // Verify continental biome weights across the 4 cardinal frontiers
  assert.ok(getContinentalBiomeWeights(-130, -1100).northAmber > 0.65, 'Expected strong northAmber weight in North');
  assert.ok(getContinentalBiomeWeights(-130, -2400).northMountain > 0.55, 'Expected strong northMountain weight in far North');
  assert.ok(getContinentalBiomeWeights(460, 1020).southMeadow > 0.75, 'Expected strong southMeadow weight in South/SE');
  assert.ok(getContinentalBiomeWeights(1500, -100).eastGiants > 0.75, 'Expected strong eastGiants weight in East');

  // Verify exact shoreline wetness bounds
  assert.equal(computeShorelineWetness(WATER_LEVEL + 3.0, 0), 0);
  assert.ok(computeShorelineWetness(WATER_LEVEL + 0.8, 0) > 0.35);
  assert.ok(computeShorelineWetness(WATER_LEVEL - 0.6, 0) >= 0.95);
});

test('Simulation: Swamp mud applies exact -15% MS slow on both stats and real locomotion', () => {
  const drySim = createInitialWorldState();
  drySim.player.x = 0;
  drySim.player.z = 52;
  drySim.player.y = getTerrainHeight(0, 52);

  const swampSim = createInitialWorldState();
  swampSim.player.x = HYDRO_LANDMARKS.SWAMP_CENTER_X;
  swampSim.player.z = HYDRO_LANDMARKS.SWAMP_CENTER_Z;
  swampSim.player.y = getRawTerrainHeight(swampSim.player.x, swampSim.player.z);

  const moveFwd: InputFrame = { ...IDLE_INPUT, moveForward: 1 };
  let dryDist = 0;
  let swampDist = 0;
  const startDryZ = drySim.player.z;
  const startSwampZ = swampSim.player.z;
  let sawMudFootstep = false;

  for (let i = 0; i < 60; i++) {
    stepWorldSimulation(drySim, moveFwd, 0, 1 / 60);
    const evs = stepWorldSimulation(swampSim, moveFwd, 0, 1 / 60);
    for (const ev of evs) {
      if (ev.type === 'footstep' && ev.surface === 'mud') sawMudFootstep = true;
    }
  }
  dryDist = Math.abs(drySim.player.z - startDryZ);
  swampDist = Math.abs(swampSim.player.z - startSwampZ);

  assert.equal(swampSim.player.inSwamp, true);
  assert.equal(
    swampSim.alcyoneStats.msPct,
    Math.round(drySim.alcyoneStats.msPct * SWAMP_MS_MULTIPLIER),
    'Expected HUD MS% in swamp to be exactly 85% (-15%) of dry MS%',
  );
  assert.ok(
    swampDist < dryDist * 0.92 && swampDist > dryDist * 0.72,
    `Expected real swamp travel distance (~85% of dry ${dryDist.toFixed(2)}), got ${swampDist.toFixed(2)}`,
  );
  assert.ok(sawMudFootstep, 'Expected wet mud squelch footsteps while walking in swamp');
});

test('Simulation: Deep water triggers automatic 3D Swimming with ripples & strokes, and shallow ground exits cleanly', () => {
  const sim = createInitialWorldState();
  // Drop player into Deep Forest Lake
  sim.player.x = HYDRO_LANDMARKS.LAKE_CENTER_X + 18;
  sim.player.z = HYDRO_LANDMARKS.LAKE_CENTER_Z + 12;
  const lakeH = getHydrologyAt(sim.player.x, sim.player.z);
  assert.ok(lakeH.waterDepth > SWIM_DEPTH_THRESHOLD);
  sim.player.y = WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET;

  const moveFwd: InputFrame = { ...IDLE_INPUT, moveForward: 1 };
  let sawRipple = false;
  let sawStroke = false;
  for (let i = 0; i < 45; i++) {
    const evs = stepWorldSimulation(sim, moveFwd, 0, 1 / 60);
    for (const ev of evs) {
      if (ev.type === 'water_ripple') sawRipple = true;
      if (ev.type === 'swim_stroke') sawStroke = true;
    }
  }

  assert.equal(sim.player.isSwimming, true);
  assert.equal(sim.player.action, 'swim');
  assert.ok(
    Math.abs(sim.player.y - (WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET)) < 0.35,
    `Expected swimmer to float at water surface (${WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET}), got ${sim.player.y}`,
  );
  assert.ok(sawRipple, 'Expected concentric 3D water_ripple events while swimming');
  assert.ok(sawStroke, 'Expected rhythmic swim_stroke audio events while swimming');

  // Move player back onto dry forest ground and verify seamless exit from swimming
  sim.player.x = 0;
  sim.player.z = 72;
  stepWorldSimulation(sim, IDLE_INPUT, 0, 1 / 60);
  assert.equal(sim.player.isSwimming, false);
  assert.notEqual(sim.player.action, 'swim');
});
