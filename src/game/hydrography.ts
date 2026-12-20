/**
 * Pure deterministic Hydrography, Sculpted Relief & Water-Land Physics for "Aenara (Wid)".
 *
 * Implements Pacote 1B:
 *  - WATER_LEVEL = -1.8 World Units
 *  - Sinuous River ("Rio de Sunavesta") flowing beneath the 33.0u Monumental Stone Bridge
 *  - Deep Forest Lake ("Lago Profundo da Floresta", depth > 25u) fed by the River
 *  - Flooded Swamp & Mudflats ("Pântano e Lamaçal", terrain in [WATER_LEVEL - 0.4, WATER_LEVEL + 0.6])
 *  - Coastal Sea Boundary ("Praia & Mar de Aenara", pale beach -> glossy wet shore -> abyssal ocean > 35u deep)
 *  - Shoreline Wetness Gradient (band [WATER_LEVEL - 0.5, WATER_LEVEL + 2.2] + Swamp)
 *  - Tactical Swamp Slow (-15% MS) & 3D Swimming Threshold (waterDepth > 2.6u)
 *
 * Zero Three.js or DOM dependency so it can be unit-tested directly with `node:test`.
 */

export const WATER_LEVEL = -1.8;
export const SWIM_DEPTH_THRESHOLD = 2.6; // Chest-deep trigger: rawY < WATER_LEVEL - 2.6 -> automatic 3D swim!
export const SWIM_EXIT_DEPTH_THRESHOLD = 2.22; // Hysteresis to prevent flicker when wading back onto shore
export const SWIM_SURFACE_FOOT_OFFSET = 2.75; // Player feet sit 2.75u below WATER_LEVEL so head/shoulders float above water (4.3u char)
export const SWAMP_MS_MULTIPLIER = 0.85; // Exact -15% MS tactical slow in swamp mud

export const SHORELINE_WET_MIN_Y = WATER_LEVEL - 0.5;
export const SHORELINE_WET_MAX_Y = WATER_LEVEL + 1.35;

export const HYDRO_LANDMARKS = {
  RIVER_BRIDGE_Z: 6.0,
  LAKE_CENTER_X: -185.0,
  LAKE_CENTER_Z: 88.0,
  LAKE_BASE_RADIUS: 118.0,
  SWAMP_CENTER_X: 255.0,
  SWAMP_CENTER_Z: 105.0,
  SWAMP_BASE_RADIUS: 145.0,
  MANOR_X: 132.0,
  MANOR_Z: 224.0,
  BRIDGE_HALF_WIDTH: 16.5,
  BRIDGE_START_Z: 90.0,
  GATE_Z: -90.0,
} as const;

export interface HydrologySample {
  rawY: number;
  waterDepth: number; // Positive when submerged (WATER_LEVEL - rawY), 0 when dry
  riverInfluence: number; // 0..1
  lakeInfluence: number; // 0..1
  swampInfluence: number; // 0..1
  coastSandInfluence: number; // 0..1 pale coastal beach sand mask
  seaInfluence: number; // 0..1 deep coastal ocean mask
  wetnessFactor: number; // 0..1 (1.0 = wet glossy darkened ground roughness 0.12; 0.0 = dry matte roughness 0.88)
  isSwamp: boolean;
  isCoastBeach: boolean;
  isSubmerged: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Sinuous River ("Rio de Sunavesta") centerline spanning the continental 7200x7200 realm:
 *  Far NE Highland Springs -> passes directly under the Monumental Bridge at z = 6 ->
 *  feeds into the Deep Forest Lake at (-185, 88) -> winds West-Southwest into the Western/SW Coastal Sea estuary.
 */
const RIVER_POINTS: readonly [number, number, number][] = [
  // [x, z, channelHalfWidth]
  [1120, -520, 17.5],
  [760, -330, 17.5],
  [440, -185, 17.0],
  [220, -82, 17.5],
  [80, -18, 17.5],
  [0, 6, 18.0], // Directly under the Monumental Stone Bridge!
  [-68, 28, 19.5],
  [-135, 58, 26.0],
  [-185, 88, 38.0], // Enters Deep Forest Lake
  [-320, 185, 26.0],
  [-560, 320, 30.0],
  [-840, 470, 38.0],
  [-1160, 600, 52.0],
  [-1540, 690, 76.0], // Grand River Estuary opening cleanly into the West/SW Coastal Sea
];

function riverDistanceAndWidth(x: number, z: number): { dist: number; halfWidth: number } {
  let minDist = 1e9;
  let bestHalfW = 18.0;

  // Low-frequency organic meander offset so banks never appear straight
  const meander =
    Math.sin(x * 0.024 + z * 0.019) * 3.8 + Math.cos(z * 0.031 - x * 0.015) * 2.1;

  for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
    const [ax, az, aw] = RIVER_POINTS[i];
    const [bx, bz, bw] = RIVER_POINTS[i + 1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-5 ? clamp01(((x - ax) * abx + (z - az) * abz) / lenSq) : 0;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d < minDist) {
      minDist = d;
      bestHalfW = lerp(aw, bw, t);
    }
  }

  return { dist: Math.max(0, minDist + meander * 0.45), halfWidth: bestHalfW };
}

/**
 * Computes the West / Southwest Coastal Shoreline X coordinate for any given Z.
 * Sunavesta is a CONTINENTAL region (NOT an island!):
 *  - West & Southwest (x < shorelineX(z)): golden beach -> translucent shallows -> deep Western ocean
 *  - North (z < -560): dry amber-orange highland plains leading to distant Northern mountains
 *  - East (x > +960): dry monumental forest frontier walled by colossal ancient giant trees
 *  - South / Southeast (x > -420, z > 580): dry sunlit flowering meadow with shin-high grass
 */
export function getWestCoastShorelineX(z: number): number {
  // Smooth organic sweep from West (-1460) inward to the Southwest Cove (-1120 at z≈980),
  // staying firmly west of x = -960 in the far South so the entire South/SE meadow stays 100% continental dry land!
  const swBayShift = smoothstep(-280.0, 1180.0, z) * 340.0;
  const farSwCurve = smoothstep(1180.0, 2600.0, z) * 110.0;
  const organicWave =
    Math.sin(z * 0.0026 + 0.45) * 68.0 +
    Math.cos(z * 0.0058 - 0.85) * 28.0 +
    Math.sin(z * 0.0013 - 0.3) * 42.0;

  // Gentle local cove flattening right around the Southwest Beach Ruins Cove (z ≈ 960)
  // so the Watchtower stands cleanly on dry rippled sand and the Sunken Arches wade in calm shallows
  const coveInfluence = 1.0 - smoothstep(120.0, 340.0, Math.abs(z - 960.0));
  const rawShoreX = -1460.0 + swBayShift + farSwCurve + organicWave;
  return lerp(rawShoreX, -1120.0, coveInfluence * 0.82);
}

/**
 * Computes continental coastal signed distance along the West / Southwest Ocean front ONLY:
 *  < 0 => continental dry inland (North, East, Central, South/SE are ALL strictly < 0!)
 *  = 0 => shoreline (y ≈ WATER_LEVEL)
 *  > 0 => open Western/SW sea deepening smoothly to abyssal depths
 */
export function getCoastalSignedDistance(x: number, z: number): number {
  const shorelineX = getWestCoastShorelineX(z);
  return shorelineX - x;
}

export interface ContinentalBiomeWeights {
  northAmber: number; // 0..1 warm burnt-orange/amber Northern highland grass
  northMountain: number; // 0..1 far Northern mountain foothills & alpine ridges
  southMeadow: number; // 0..1 sunlit South/Southeast wildflower flowering meadow
  eastGiants: number; // 0..1 monumental Eastern giant tree forest border
}

/**
 * Pure deterministic regional biome mask for Sunavesta's 4 continental frontiers.
 * Shared by terrain shader, heightmap foothills, world layout, and HUD region labels.
 */
export function getContinentalBiomeWeights(x: number, z: number): ContinentalBiomeWeights {
  const waveA = Math.sin(x * 0.0038 + z * 0.0031) * 95.0;
  const waveB = Math.cos(x * 0.0024 - z * 0.0042) * 75.0;

  // NORTH: Amber-orange highland plains starting past z ≈ -540, kept clear of the Western coast & Eastern giant wall
  const northAmberRaw = smoothstep(-480.0, -760.0, z + waveA * 0.55);
  const notFarWest = smoothstep(-1320.0, -960.0, x);
  const notFarEast = 1.0 - smoothstep(920.0, 1280.0, x);
  const northAmber = clamp01(northAmberRaw * notFarWest * notFarEast);

  // FAR NORTH: Distant monumental Northern mountain foothills rising past z ≈ -1760
  const northMountain = clamp01(smoothstep(-1720.0, -2450.0, z + waveB * 0.85));

  // SOUTH / SOUTHEAST: Sunlit flowering meadow with shin-high grass (x > -340, z > 580, clear of Manor/Swamp/East wall)
  const southZ = smoothstep(500.0, 740.0, z + waveA * 0.5);
  const southWestBound = smoothstep(-520.0, -220.0, x + waveB * 0.45);
  const southEastBound = 1.0 - smoothstep(1060.0, 1380.0, x + waveA * 0.4);
  const manorClear = smoothstep(75.0, 165.0, Math.hypot(x - HYDRO_LANDMARKS.MANOR_X, z - HYDRO_LANDMARKS.MANOR_Z));
  const swampClear = smoothstep(155.0, 245.0, Math.hypot(x - HYDRO_LANDMARKS.SWAMP_CENTER_X, z - HYDRO_LANDMARKS.SWAMP_CENTER_Z));
  const southMeadow = clamp01(southZ * southWestBound * southEastBound * manorClear * swampClear);

  // EAST: Colossal ancient giant trees cathedral border (x > 920)
  const eastGiants = clamp01(smoothstep(880.0, 1180.0, x + waveB * 0.65));

  return {
    northAmber,
    northMountain,
    southMeadow,
    eastGiants,
  };
}

/**
 * Computes the Shoreline Wetness Factor (0..1):
 *  - Full wetness (1.0) inside [WATER_LEVEL - 0.5, WATER_LEVEL + 0.4] and across the Swamp mudflats
 *  - Smooth organic fade from 1.0 down to 0.0 across [WATER_LEVEL + 0.4, WATER_LEVEL + 2.2]
 *  - Used by the terrain PBR shader to darken albedo and drop roughness naturally along water margins.
 */
export function computeShorelineWetness(rawY: number, swampInfluence: number): number {
  let shoreWet = 0;
  if (rawY <= WATER_LEVEL + 0.42) {
    shoreWet = smoothstep(WATER_LEVEL - 2.6, WATER_LEVEL - 0.35, rawY);
    // Keep underwater bed dark & glossy too
    shoreWet = Math.max(shoreWet, rawY <= WATER_LEVEL ? 0.95 : 0);
  } else if (rawY < SHORELINE_WET_MAX_Y) {
    shoreWet = 1.0 - smoothstep(WATER_LEVEL + 0.38, SHORELINE_WET_MAX_Y, rawY);
  }
  const swampWet = smoothstep(0.18, 0.58, swampInfluence) * 0.96;
  return clamp01(Math.max(shoreWet, swampWet));
}

/**
 * Canonical bridge deck elevation along Z (kept here too so terrain apron blending matches seamlessly).
 */
export function canonicalBridgeDeckY(z: number): number {
  const t = clamp01((HYDRO_LANDMARKS.BRIDGE_START_Z - z) / 180.0);
  return 3.8 + t * 12.0 + Math.sin(t * Math.PI) * 0.72;
}

/**
 * Evaluates full sculpted terrain bed elevation AND hydrographic zone weights at (x, z).
 * NOTE: `rawY` is the true underlying ground / riverbed / seabed height EVERYWHERE (including
 * directly underneath the Monumental Stone Bridge where the sinuous River flows!).
 */
export function getHydrologyAt(x: number, z: number): HydrologySample {
  // 1. Rich multi-octave low-frequency natural woodland topography:
  //    gentle rolling hills, subtle forest depressions/hollows & organic ridges (zero jagged spikes!)
  const macroHills =
    Math.sin(x * 0.0052 + 0.4) * Math.cos(z * 0.0048 - 0.3) * 6.8 +
    Math.sin(x * 0.0031 - z * 0.0034) * 5.2;
  const rollingHills =
    Math.sin(x * 0.0145) * Math.cos(z * 0.0135) * 3.4 +
    Math.sin(x * 0.0062 + z * 0.0054) * 4.2 +
    Math.cos((x - z) * 0.0044) * 2.4;
  // Subtle organic forest hollows & mossy knolls (kept smooth around bridge/spawns)
  const forestReliefMask = smoothstep(58, 165, Math.hypot(x, z - 30));
  const subtleHollows =
    (Math.sin(x * 0.026 + z * 0.019) * Math.cos(z * 0.024 - x * 0.017) * 2.1 -
      Math.pow(Math.max(0, Math.sin(x * 0.011 - z * 0.014 + 1.2)), 2.0) * 3.2) *
    forestReliefMask;

  // Base woodland elevation sits comfortably above WATER_LEVEL with natural undulating relief
  let baseY = 5.4 + rollingHills + macroHills * forestReliefMask + subtleHollows;
  // Dry woodland depressions never flood randomly outside carved rivers/lakes/swamps/sea
  baseY = Math.max(0.85, baseY);

  // Gently rise toward the Castle highlands in the North (z < -60)
  const northRise = smoothstep(-20, -140, z) * 10.2;
  baseY += northRise;

  // Continental Biome Topography Modulators (low-frequency smooth continental relief!)
  const biomes = getContinentalBiomeWeights(x, z);

  // South/SE Flowering Meadow: calm, sunlit gently rolling pastoral slopes (easy traversal & sweeping sightlines)
  if (biomes.southMeadow > 0.01) {
    const gentleMeadowY =
      5.8 +
      Math.sin(x * 0.0045 + 0.6) * Math.cos(z * 0.0042 - 0.2) * 5.2 +
      Math.sin((x + z) * 0.0085) * 2.1;
    baseY = lerp(baseY, gentleMeadowY, biomes.southMeadow * 0.72);
  }

  // Far Northern Mountain Foothills: sweeping alpine ascent beyond z < -1720 (smooth low-frequency ridges!)
  if (biomes.northMountain > 0.001) {
    const ridgeWave =
      0.55 +
      0.28 * Math.sin(x * 0.0024 + 0.7) +
      0.22 * Math.cos(x * 0.0049 - z * 0.0019) +
      0.16 * Math.sin(x * 0.0076 + z * 0.0031);
    const northDistFactor = smoothstep(-1720.0, -3450.0, z);
    baseY += Math.pow(northDistFactor, 1.45) * (155.0 + ridgeWave * 165.0) * biomes.northMountain;
  }

  // Preserve elevated flat plateau for the Ancient Timber & Stone Manor at (132, 224)
  const manorDist = Math.hypot(x - HYDRO_LANDMARKS.MANOR_X, z - HYDRO_LANDMARKS.MANOR_Z);
  if (manorDist < 72) {
    const mBlend = 1.0 - smoothstep(26, 72, manorDist);
    baseY = lerp(baseY, 6.4, mBlend);
  }

  // Preserve smooth dry bridge South exit ramp (z = 86..126, |x| < 36) & East/West Bridge Side Ramps (z = 31..47)
  let dryApproachBlend = 0;
  let dryApproachTargetY = 4.0;
  if (z >= 82 && z <= 128 && Math.abs(x) < 42) {
    const zB = 1.0 - smoothstep(94, 128, z);
    const xB = 1.0 - smoothstep(16, 42, Math.abs(x));
    dryApproachBlend = Math.max(dryApproachBlend, zB * xB);
    dryApproachTargetY = 3.6;
  }
  if (z >= 25 && z <= 55 && Math.abs(x) >= 14 && Math.abs(x) <= 44) {
    const zB = 1.0 - smoothstep(8, 15, Math.abs(z - 39));
    const xB = 1.0 - smoothstep(16, 44, Math.abs(x));
    const b = zB * xB;
    if (b > dryApproachBlend) {
      dryApproachBlend = b;
      dryApproachTargetY = canonicalBridgeDeckY(39) - 1.4;
    }
  }

  // Castle inner courtyard plateau protection (z < -85, |x| < 88)
  const castleProtect =
    smoothstep(-74, -96, z) * (1.0 - smoothstep(68, 108, Math.abs(x)));
  if (castleProtect > 0.001) {
    baseY = lerp(baseY, canonicalBridgeDeckY(HYDRO_LANDMARKS.GATE_Z), castleProtect);
  }

  // 2. Sinuous River ("Rio de Sunavesta") flowing under the Bridge (z ≈ 6) into Deep Forest Lake
  const rv = riverDistanceAndWidth(x, z);
  const riverOuter = rv.halfWidth + 46.0;
  const riverInfluence = 1.0 - smoothstep(rv.halfWidth * 0.4, riverOuter, rv.dist);
  const riverChannelCore = 1.0 - smoothstep(0, rv.halfWidth * 1.2, rv.dist);
  // River bed drops cleanly inside carved trough to -7.0u (depth 5.2u below WATER_LEVEL = -1.8)
  const riverTargetY = lerp(WATER_LEVEL + 1.8, -7.0, riverChannelCore);

  // 3. Deep Forest Lake ("Lago Profundo da Floresta") centered at (-185, 88)
  const ldx = x - HYDRO_LANDMARKS.LAKE_CENTER_X;
  const ldz = z - HYDRO_LANDMARKS.LAKE_CENTER_Z;
  const lAng = Math.atan2(ldz, ldx);
  const lakeRadius =
    HYDRO_LANDMARKS.LAKE_BASE_RADIUS +
    Math.sin(lAng * 3.0 + 0.5) * 14.0 +
    Math.cos(lAng * 2.0 - 0.8) * 10.0 +
    Math.sin(lAng * 5.0) * 5.5;
  const lakeDist = Math.hypot(ldx, ldz);
  const lakeNorm = lakeDist / lakeRadius;
  const lakeInfluence = 1.0 - smoothstep(0.68, 1.32, lakeNorm);
  const lakeDeepCurve = 1.0 - smoothstep(0.0, 1.02, lakeNorm);
  // Shelves smoothly from shallow crystal shore down to abyssal -28.0u (26.2u deep!)
  const lakeTargetY = lerp(WATER_LEVEL + 2.0, -28.0, Math.pow(lakeDeepCurve, 1.35));

  // 4. Swamp & Mudflats ("Pântano e Lamaçal") at East/SE forest margin (255, 105)
  const sdx = x - HYDRO_LANDMARKS.SWAMP_CENTER_X;
  const sdz = z - HYDRO_LANDMARKS.SWAMP_CENTER_Z;
  const sAng = Math.atan2(sdz, sdx);
  const swampRadius =
    HYDRO_LANDMARKS.SWAMP_BASE_RADIUS +
    Math.sin(sAng * 3.0 - 1.1) * 15.0 +
    Math.cos(sAng * 4.0 + 0.4) * 9.0;
  const swampDist = Math.hypot(sdx, sdz);
  const swampNorm = swampDist / swampRadius;
  // Keep swamp away from Manor plateau & East bridge ramp
  const manorSafe = smoothstep(38, 68, manorDist);
  const bridgeSafe = smoothstep(36, 62, Math.abs(x));
  const swampInfluence = (1.0 - smoothstep(0.42, 1.72, swampNorm)) * manorSafe * bridgeSafe;
  // Flooded mudflats strictly hovering in [WATER_LEVEL - 0.4, WATER_LEVEL + 0.6] = [-2.2, -1.2]!
  const bogRipple =
    Math.sin(x * 0.068 + z * 0.052) * 0.28 +
    Math.cos(x * 0.041 - z * 0.075) * 0.19;
  const swampTargetY = WATER_LEVEL + 0.08 + bogRipple; // Ranges cleanly in [-2.19, -1.25]!

  // 5. West / Southwest Coastal Sea Boundary ("Praia & Mar de Aenara" — strictly on West/SW coast!)
  const coastSD = getCoastalSignedDistance(x, z);
  // Beach sand starts ~140u inland from waterline and extends smoothly underwater into shallow surf
  const coastSandInfluence =
    smoothstep(-140.0, -30.0, coastSD) * (1.0 - smoothstep(58.0, 175.0, coastSD));
  const seaInfluence = smoothstep(-85.0, 26.0, coastSD);
  // Smooth beach slope: dry sand at -120 -> WATER_LEVEL (-1.8) at 0 -> -8.6u at +48 -> -40u abyssal sea at +240!
  let coastTargetY: number;
  if (coastSD < 0) {
    const beachFrac = smoothstep(-120.0, 0.0, coastSD);
    coastTargetY = lerp(baseY, WATER_LEVEL, beachFrac);
  } else {
    const shallowSlope = smoothstep(0.0, 48.0, coastSD) * 6.8;
    const abyssDrop = smoothstep(32.0, 240.0, coastSD) * 31.4;
    coastTargetY = WATER_LEVEL - shallowSlope - abyssDrop;
  }

  // Combine sculpted hydrographic basins with smooth organic precedence (never creating jagged seams!)
  let rawY = baseY;

  // Apply Swamp first (shallow flooded plain)
  if (swampInfluence > 0.001) {
    rawY = lerp(rawY, swampTargetY, swampInfluence);
  }

  // Carve Sinuous River smoothly
  if (riverInfluence > 0.001) {
    rawY = lerp(rawY, Math.min(rawY, riverTargetY), riverInfluence);
  }

  // Carve Deep Forest Lake smoothly
  if (lakeInfluence > 0.001) {
    rawY = lerp(rawY, Math.min(rawY, lakeTargetY), lakeInfluence);
  }

  // Apply West/SW Coastal Beach & Deep Ocean smoothly
  if (coastSD > -120.0) {
    const cBlend = smoothstep(-120.0, -10.0, coastSD);
    rawY = lerp(rawY, Math.min(rawY, coastTargetY), cBlend);
  }

  // Gently blend dry bridge approaches (South apron & East/West side ramps) so walking off the bridge stays smooth
  if (dryApproachBlend > 0.001) {
    rawY = lerp(rawY, dryApproachTargetY, dryApproachBlend * (1.0 - riverChannelCore));
  }

  // Strictly cradle raw terrain cleanly BELOW the Stone Bridge masonry deck so dirt hills NEVER poke through the stone bridge!
  if (z >= HYDRO_LANDMARKS.GATE_Z - 4 && z <= HYDRO_LANDMARKS.BRIDGE_START_Z + 12 && Math.abs(x) < 28) {
    const xUnder = 1.0 - smoothstep(HYDRO_LANDMARKS.BRIDGE_HALF_WIDTH + 1.5, 28.0, Math.abs(x));
    const zUnder =
      smoothstep(HYDRO_LANDMARKS.GATE_Z - 4, HYDRO_LANDMARKS.GATE_Z + 4, z) *
      (1.0 - smoothstep(HYDRO_LANDMARKS.BRIDGE_START_Z - 2, HYDRO_LANDMARKS.BRIDGE_START_Z + 12, z));
    const deckClearanceY = canonicalBridgeDeckY(Math.max(HYDRO_LANDMARKS.GATE_Z, Math.min(HYDRO_LANDMARKS.BRIDGE_START_Z, z))) - 1.15;
    if (rawY > deckClearanceY) {
      rawY = lerp(rawY, deckClearanceY, xUnder * zUnder);
    }
  }

  // Re-assert Castle inner courtyard plateau protection
  if (castleProtect > 0.001) {
    rawY = lerp(rawY, canonicalBridgeDeckY(HYDRO_LANDMARKS.GATE_Z), castleProtect);
  }

  const waterDepth = Math.max(0, WATER_LEVEL - rawY);
  const wetnessFactor = computeShorelineWetness(rawY, swampInfluence);
  const isSwamp = swampInfluence > 0.34 && waterDepth < SWIM_DEPTH_THRESHOLD;
  const isCoastBeach = coastSandInfluence > 0.35;

  return {
    rawY,
    waterDepth,
    riverInfluence,
    lakeInfluence,
    swampInfluence,
    coastSandInfluence,
    seaInfluence,
    wetnessFactor,
    isSwamp,
    isCoastBeach,
    isSubmerged: waterDepth > 0.02,
  };
}

/**
 * Pure underlying terrain/riverbed/seabed elevation at (x, z) everywhere in the 1600x1600 world.
 */
export function getRawTerrainHeight(x: number, z: number): number {
  return getHydrologyAt(x, z).rawY;
}
