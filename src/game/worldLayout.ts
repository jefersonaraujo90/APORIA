/**
 * Pure deterministic 1600x1600 Open-World Layout, Sinuous Dirt Trails,
 * Mixed Forest Tree Colliders (960+ trees, 35-70u tall), Mossy Rocks/Walls (580+ props),
 * Ancient Timber & Stone Manor, and O(1) Spatial Hash Collision Solver.
 *
 * Zero Three.js or DOM dependency so it can be unit-tested directly with `node:test`.
 */

import {
  getContinentalBiomeWeights,
  getHydrologyAt,
  getRawTerrainHeight,
  WATER_LEVEL,
} from './hydrography';

export type ForestTreeKind = 'pine' | 'broadleaf';

export interface ForestTreeSpec {
  x: number;
  z: number;
  height: number; // 35.0 to 70.0 World Units
  trunkRadius: number; // Real physical trunk collider radius
  kind: ForestTreeKind;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  shade: number; // 0..1 color variation
}

/** Colossal cathedral-scale Eastern border ancient trees (105u..205u tall with sprawling buttress roots) */
export interface EastGiantTreeSpec {
  x: number;
  z: number;
  height: number;
  trunkRadius: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  shade: number;
  buttressCount: number;
}

/** Sparse high-contrast dark trees dotting the warm amber-orange Northern highlands */
export interface NorthContrastTreeSpec {
  x: number;
  z: number;
  height: number;
  trunkRadius: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  shade: number;
  variant: 'obsidian_cypress' | 'pale_ash_crown';
}

export interface MossyRockSpec {
  x: number;
  z: number;
  radius: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
  rotX: number;
  rotZ: number;
  shade: number;
}

export interface StoneWallSpec {
  x: number;
  z: number;
  length: number;
  height: number;
  thickness: number;
  yaw: number;
  brokenFactor: number; // 0..1 weathering/height variance
}

export interface ForestLanternSpec {
  x: number;
  z: number;
  height: number;
  isPost: boolean;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
}

export const WORLD_LAYOUT_CONSTANTS = {
  TERRAIN_SIZE: 7200.0, // Expanded continental Sunavesta map (7200x7200 World Units!)
  TERRAIN_SEGMENTS: 288,
  WORLD_HALF_EXTENT: 3520.0,
  PLAYER_RADIUS: 0.95,

  // Monumental Castle & Stone Bridge Modular Metric Table (strictly preserved!)
  BRIDGE_WIDTH: 33.0,
  BRIDGE_HALF_WIDTH: 16.5,
  BRIDGE_START_Z: 90.0,
  GATE_Z: -90.0,
  PINE_MIN_EDGE_CLEARANCE: 24.0,
  PINE_MIN_ABS_X: 42.0,

  // Bridge side forest ramps (openings in the low stone parapet at z in [32, 46] so player can step straight onto forest trails!)
  BRIDGE_RAMP_Z_MIN: 31.0,
  BRIDGE_RAMP_Z_MAX: 47.0,

  // Ancient Timber & Stone Manor ("Antiga Mansão / Internato") along the winding SE forest trail
  MANOR_X: 132.0,
  MANOR_Z: 224.0,
  MANOR_YAW: -0.52,
  MANOR_WIDTH: 44.0,
  MANOR_DEPTH: 30.0,
  MANOR_CLEARING_RADIUS: 42.0,

  // Relocated West/Southwest Beach & Sunken Ruins Cove anchor
  WEST_COVE_ANCHOR_X: -1120.0,
  WEST_COVE_ANCHOR_Z: 960.0,

  TREE_HEIGHT_MIN: 35.0,
  TREE_HEIGHT_MAX: 70.0,
  GRASS_TARGET_COUNT: 24000,
} as const;

export interface TrailSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Sinuous dirt trail polylines cutting across continental Sunavesta toward all 4 cardinal frontiers */
const TRAIL_POLYLINES: { points: [number, number][]; halfWidth: number }[] = [
  // 1. Main South-East Winding Dirt Trail: Stone Bridge Exit -> Broken Stone Walls -> Ancient Manor -> SE Flowering Meadow
  {
    halfWidth: 6.8,
    points: [
      [0, 90],
      [6, 108],
      [22, 128],
      [48, 148],
      [76, 170],
      [98, 194],
      [112, 210],
      [148, 255],
      [196, 310],
      [268, 388],
      [365, 515],
      [440, 680],
    ],
  },
  // 2. East Bridge Ramp Forest Spur: branches right off the bridge at z=39 into the misty woods and joins the Manor Trail
  {
    halfWidth: 5.6,
    points: [
      [17, 39],
      [38, 42],
      [62, 58],
      [82, 92],
      [84, 130],
      [76, 170],
    ],
  },
  // 3. West Bridge Ramp & West Valley Trail: skirts past the Castle's western cliffs out into the deep western woods
  {
    halfWidth: 5.8,
    points: [
      [-17, 39],
      [-42, 46],
      [-74, 72],
      [-98, 118],
      [-136, 152],
      [-235, 196],
      [-370, 115],
      [-515, -45],
      [-690, -265],
      [-890, -480],
    ],
  },
  // 4. South-West Coastal Road: leads from Bridge South Exit smoothly SW toward the West/Southwest Beach Cove!
  {
    halfWidth: 5.8,
    points: [
      [6, 108],
      [-28, 126],
      [-64, 132],
      [-98, 118],
      [-165, 255],
      [-310, 420],
      [-520, 600],
      [-760, 780],
      [-980, 925],
    ],
  },
  // 5. North-East Outer Castle Flank Trail: circles around the Castle towers into the amber Northern Highlands
  {
    halfWidth: 5.4,
    points: [
      [62, 58],
      [118, 22],
      [162, -45],
      [182, -135],
      [154, -245],
      [82, -385],
      [-20, -560],
      [-115, -790],
      [-160, -1060],
    ],
  },
  // 6. Eastern Frontier Road: leads straight from Sunavesta toward the Colossal Eastern Giant Trees!
  {
    halfWidth: 5.6,
    points: [
      [162, -45],
      [340, -75],
      [560, -90],
      [810, -105],
      [965, -110],
    ],
  },
];

export const TRAIL_SEGMENTS: readonly TrailSegment[] = (() => {
  const segs: TrailSegment[] = [];
  for (const poly of TRAIL_POLYLINES) {
    for (let i = 0; i < poly.points.length - 1; i++) {
      segs.push({
        ax: poly.points[i][0],
        az: poly.points[i][1],
        bx: poly.points[i + 1][0],
        bz: poly.points[i + 1][1],
        halfWidth: poly.halfWidth,
      });
    }
  }
  return segs;
})();

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/**
 * Returns 0..1 packed-dirt trail influence at (x, z), with subtle organic wavy edges
 * so the dirt road never looks like a rigid geometric ribbon.
 */
export function trailInfluenceAt(x: number, z: number): number {
  // Subtle organic lateral edge jitter
  const edgeNoise = Math.sin(x * 0.085 + z * 0.065) * 1.15 + Math.cos(z * 0.13 - x * 0.05) * 0.65;
  let best = 0;

  for (let i = 0; i < TRAIL_SEGMENTS.length; i++) {
    const s = TRAIL_SEGMENTS[i];
    // Fast AABB reject before sqrt
    const pad = s.halfWidth + 7.5;
    if (
      x < Math.min(s.ax, s.bx) - pad ||
      x > Math.max(s.ax, s.bx) + pad ||
      z < Math.min(s.az, s.bz) - pad ||
      z > Math.max(s.az, s.bz) + pad
    ) {
      continue;
    }
    const d = Math.sqrt(distToSegmentSq(x, z, s.ax, s.az, s.bx, s.bz)) + edgeNoise;
    const inf = 1 - smoothstep(s.halfWidth * 0.58, s.halfWidth + 4.2, d);
    if (inf > best) best = inf;
  }

  // Manor forecourt gravel/dirt clearing
  const manorDist = Math.hypot(x - (WORLD_LAYOUT_CONSTANTS.MANOR_X - 16), z - (WORLD_LAYOUT_CONSTANTS.MANOR_Z - 14));
  const manorCourt = 1 - smoothstep(14.0, 29.0, manorDist);
  if (manorCourt > best) best = manorCourt;

  return best;
}

/** Human-readable region name for HUD orientation across the continental 7200x7200 Sunavesta realm */
export function worldZoneLabelAt(x: number, z: number): string {
  if (
    z >= WORLD_LAYOUT_CONSTANTS.GATE_Z &&
    z <= WORLD_LAYOUT_CONSTANTS.BRIDGE_START_Z &&
    Math.abs(x) <= WORLD_LAYOUT_CONSTANTS.BRIDGE_HALF_WIDTH + 1.5
  ) {
    return 'Ponte de Sunavesta';
  }
  if (z < WORLD_LAYOUT_CONSTANTS.GATE_Z && z > -210 && Math.abs(x) < 75) {
    return 'Pátio do Castelo';
  }
  const manorDist = Math.hypot(x - WORLD_LAYOUT_CONSTANTS.MANOR_X, z - WORLD_LAYOUT_CONSTANTS.MANOR_Z);
  if (manorDist < 54) {
    return 'Mansão Antiga (Internato)';
  }
  const hydro = getHydrologyAt(x, z);
  if (hydro.seaInfluence > 0.55 && hydro.waterDepth > 2.2) {
    return 'Mar Ocidental de Aenara';
  }
  if (hydro.isCoastBeach) {
    return hydro.waterDepth > 0.2 ? 'Costa Oeste & Mar de Aenara' : 'Praia Sudoeste de Aenara';
  }
  if (hydro.lakeInfluence > 0.42 && hydro.waterDepth > 0.25) {
    return 'Lago Profundo da Floresta';
  }
  if (hydro.lakeInfluence > 0.08) {
    return 'Margem do Lago Profundo';
  }
  if (hydro.riverInfluence > 0.42 && hydro.waterDepth > 0.25) {
    return 'Rio de Sunavesta';
  }
  if (hydro.isSwamp) {
    return 'Pântano & Lamaçal';
  }

  const biomes = getContinentalBiomeWeights(x, z);
  if (biomes.northMountain > 0.35) {
    return 'Cordilheira do Norte Distante';
  }
  if (biomes.eastGiants > 0.1 || (x > 920 && Math.abs(z) < 1600)) {
    return 'Floresta dos Gigantes (Leste)';
  }
  if (biomes.southMeadow > 0.34) {
    return 'Campo Florido (Sul/Sudeste)';
  }
  if (biomes.northAmber > 0.34) {
    return 'Terras Altas Âmbar (Norte)';
  }

  if (trailInfluenceAt(x, z) > 0.35) {
    return 'Trilha de Terra Batida';
  }
  if (z < -260) {
    return 'Bosque do Norte de Sunavesta';
  }
  return 'Floresta Densa de Sunavesta';
}

function isInRestrictedStructureZone(x: number, z: number, extraPad = 0): boolean {
  const absX = Math.abs(x);
  // Keep strictly >= 24u clear of bridge edges along bridge length (Modular Metric Table!)
  if (z >= WORLD_LAYOUT_CONSTANTS.GATE_Z - 18 && z <= WORLD_LAYOUT_CONSTANTS.BRIDGE_START_Z + 14) {
    if (absX < WORLD_LAYOUT_CONSTANTS.PINE_MIN_ABS_X + extraPad) return true;
  }
  // Keep Castle footprint, curtain walls, flank towers & inner courtyard strictly clear so zero foliage clips through masonry
  if (z <= WORLD_LAYOUT_CONSTANTS.GATE_Z + 28 && z >= -234 && absX < 96 + extraPad) {
    return true;
  }
  // Keep Ancient Manor footprint & forecourt clear
  const manorDist = Math.hypot(
    x - WORLD_LAYOUT_CONSTANTS.MANOR_X,
    z - WORLD_LAYOUT_CONSTANTS.MANOR_Z,
  );
  if (manorDist < WORLD_LAYOUT_CONSTANTS.MANOR_CLEARING_RADIUS + extraPad) {
    return true;
  }
  // Strictly keep ALL Dirt Trail & road corridors 100% clear of trees & pine boughs!
  if (trailInfluenceAt(x, z) > 0.04) {
    return true;
  }
  // Never spawn forest trees submerged inside the River, Deep Lake, Coastal Ocean, or wet surf strip
  const hydro = getHydrologyAt(x, z);
  if (hydro.seaInfluence > 0.14 || hydro.coastSandInfluence > 0.36) {
    return true;
  }
  // Keep the relocated West/SW "Costa do Mar" Beach & Sunken Ruins cove clear of generic inland pines
  if (
    x >= WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_X - 110 &&
    x <= WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_X + 125 &&
    z >= WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_Z - 125 &&
    z <= WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_Z + 125
  ) {
    return true;
  }
  // Keep generic Sunavesta woodland trees OUT of the open SE Flowering Meadow, Eastern Giant Wall, & Northern Amber Highlands!
  const biomes = getContinentalBiomeWeights(x, z);
  if (
    biomes.southMeadow > 0.16 ||
    biomes.eastGiants > 0.18 ||
    biomes.northAmber > 0.18 ||
    biomes.northMountain > 0.05
  ) {
    return true;
  }
  // Keep the central open muddy bog clear of dense opaque pine canopies; allow gnarled trees only on dry outer swamp rim
  if (hydro.isSwamp) {
    if (hydro.swampInfluence > 0.56 || hydro.rawY < WATER_LEVEL + 0.15) return true;
  } else if (hydro.rawY < WATER_LEVEL + 1.15) {
    return true;
  }
  return false;
}

export interface GeneratedWorldEnvironment {
  trees: ForestTreeSpec[];
  eastGiantTrees: EastGiantTreeSpec[];
  northContrastTrees: NorthContrastTreeSpec[];
  rocks: MossyRockSpec[];
  stoneWalls: StoneWallSpec[];
  lanterns: ForestLanternSpec[];
  manorBoxes: BoxCollider[];
  spatialHash: WorldSpatialHash;
}

export class WorldSpatialHash {
  private readonly cellSize: number;
  private readonly treeBuckets = new Map<string, CircleCollider[]>();
  private readonly wallBuckets = new Map<string, BoxCollider[]>();

  constructor(cellSize = 28) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  public addCircle(col: CircleCollider): void {
    const cx = Math.floor(col.x / this.cellSize);
    const cz = Math.floor(col.z / this.cellSize);
    const k = this.key(cx, cz);
    let arr = this.treeBuckets.get(k);
    if (!arr) {
      arr = [];
      this.treeBuckets.set(k, arr);
    }
    arr.push(col);
  }

  public addBox(box: BoxCollider): void {
    const reach = Math.hypot(box.halfW, box.halfD) + 2;
    const minCx = Math.floor((box.x - reach) / this.cellSize);
    const maxCx = Math.floor((box.x + reach) / this.cellSize);
    const minCz = Math.floor((box.z - reach) / this.cellSize);
    const maxCz = Math.floor((box.z + reach) / this.cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = this.key(cx, cz);
        let arr = this.wallBuckets.get(k);
        if (!arr) {
          arr = [];
          this.wallBuckets.set(k, arr);
        }
        arr.push(box);
      }
    }
  }

  public resolvePoint(
    x: number,
    z: number,
    playerRadius: number = WORLD_LAYOUT_CONSTANTS.PLAYER_RADIUS,
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const baseCx = Math.floor(rx / this.cellSize);
    const baseCz = Math.floor(rz / this.cellSize);

    // 1. Resolve real physical tree trunk & boulder circle colliders in 3x3 neighborhood
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = this.treeBuckets.get(this.key(baseCx + dx, baseCz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const c = bucket[i];
          const ox = rx - c.x;
          const oz = rz - c.z;
          const minDist = c.radius + playerRadius;
          const dSq = ox * ox + oz * oz;
          if (dSq < minDist * minDist) {
            const d = Math.sqrt(dSq);
            if (d < 0.0001) {
              rx = c.x + minDist;
            } else {
              const s = minDist / d;
              rx = c.x + ox * s;
              rz = c.z + oz * s;
            }
          }
        }
      }
    }

    // 2. Resolve oriented low broken stone wall & Manor wall boxes in 3x3 neighborhood
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = this.wallBuckets.get(this.key(baseCx + dx, baseCz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          const relX = rx - b.x;
          const relZ = rz - b.z;
          const cos = Math.cos(-b.yaw);
          const sin = Math.sin(-b.yaw);
          const lx = relX * cos - relZ * sin;
          const lz = relX * sin + relZ * cos;
          const hw = b.halfW + playerRadius;
          const hd = b.halfD + playerRadius;
          if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
            const penX = hw - Math.abs(lx);
            const penZ = hd - Math.abs(lz);
            let nlx = lx;
            let nlz = lz;
            if (penX < penZ) {
              nlx = lx >= 0 ? hw : -hw;
            } else {
              nlz = lz >= 0 ? hd : -hd;
            }
            const icos = Math.cos(b.yaw);
            const isin = Math.sin(b.yaw);
            rx = b.x + nlx * icos - nlz * isin;
            rz = b.z + nlx * isin + nlz * icos;
          }
        }
      }
    }

    return { x: rx, z: rz };
  }
}

let cachedEnvironment: GeneratedWorldEnvironment | null = null;

/**
 * Generates the complete deterministic continental 7200x7200 open-world environment:
 * - Core Sunavesta forest (~1,420 trees strictly within core valley — ZERO extra random trees in expanded outer zones!)
 * - East Cathedral Wall (~138 colossal ancient giant trees, 110u–205u tall with buttress roots & solid trunk colliders)
 * - North Amber Highlands (~74 sparse high-contrast dark trees dotting the orange plains toward the distant mountains)
 * - Relocated West/Southwest Beach & Sunken Ruins colliders
 * - South/Southeast Open Flowering Meadow (kept cleanly free of generic forest trees!)
 */
export function getWorldEnvironment(): GeneratedWorldEnvironment {
  if (cachedEnvironment) return cachedEnvironment;

  const rand = seededRand(914207);
  const trees: ForestTreeSpec[] = [];
  const eastGiantTrees: EastGiantTreeSpec[] = [];
  const northContrastTrees: NorthContrastTreeSpec[] = [];
  const rocks: MossyRockSpec[] = [];
  const stoneWalls: StoneWallSpec[] = [];
  const lanterns: ForestLanternSpec[] = [];
  const spatialHash = new WorldSpatialHash(28);

  // Generate Low Broken Stone Wall segments lining the winding dirt trails & Manor grounds FIRST
  for (let sIdx = 0; sIdx < TRAIL_SEGMENTS.length; sIdx++) {
    const seg = TRAIL_SEGMENTS[sIdx];
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 12) continue;
    const dirX = dx / len;
    const dirZ = dz / len;
    const perpX = -dirZ;
    const perpZ = dirX;
    const segYaw = Math.atan2(dirX, dirZ);

    const step = 11.5;
    for (let d = 5; d < len - 5; d += step) {
      for (const side of [-1, 1]) {
        const px = seg.ax + dirX * d + perpX * side * (seg.halfWidth + 2.6 + rand() * 1.4);
        const pz = seg.az + dirZ * d + perpZ * side * (seg.halfWidth + 2.6 + rand() * 1.4);

        const nearBridge =
          pz >= WORLD_LAYOUT_CONSTANTS.GATE_Z - 6 &&
          pz <= WORLD_LAYOUT_CONSTANTS.BRIDGE_START_Z + 6 &&
          Math.abs(px) < WORLD_LAYOUT_CONSTANTS.BRIDGE_HALF_WIDTH + 6;
        if (nearBridge) continue;
        if (trailInfluenceAt(px, pz) > 0.42) continue;
        if (getRawTerrainHeight(px, pz) < WATER_LEVEL + 0.65) continue;

        const manorDist = Math.hypot(
          px - WORLD_LAYOUT_CONSTANTS.MANOR_X,
          pz - WORLD_LAYOUT_CONSTANTS.MANOR_Z,
        );
        const keepProb = manorDist < 120 || sIdx <= 1 ? 0.56 : 0.22;
        if (rand() > keepProb) continue;
        if (stoneWalls.length >= 440) break;

        const wLen = 5.4 + rand() * 3.8;
        const wHeight = 1.65 + rand() * 1.55;
        const wThick = 1.15 + rand() * 0.45;
        const wYaw = segYaw + Math.PI * 0.5 + (rand() - 0.5) * 0.18;
        stoneWalls.push({
          x: px,
          z: pz,
          length: wLen,
          height: wHeight,
          thickness: wThick,
          yaw: wYaw,
          brokenFactor: rand(),
        });
        spatialHash.addBox({
          x: px,
          z: pz,
          halfW: wLen * 0.5,
          halfD: wThick * 0.5,
          yaw: wYaw,
        });
      }
    }
  }

  // Curated hero pines & tall forest trees framing the bridge flanks (>= 24u clear!) & Manor trail approach
  const curatedTrees: [number, number, number, ForestTreeKind][] = [
    [-46, 78, 42, 'pine'],
    [47, 74, 44, 'pine'],
    [-52, 46, 48, 'pine'],
    [54, 42, 46, 'broadleaf'],
    [-48, 12, 51, 'pine'],
    [50, 8, 49, 'pine'],
    [-56, -24, 55, 'pine'],
    [55, -28, 53, 'pine'],
    [-66, -54, 58, 'pine'],
    [68, -56, 56, 'pine'],
    [-102, -84, 60, 'pine'],
    [104, -86, 59, 'pine'],
    // Framing the sinuous dirt trail toward the Ancient Manor (well clear of packed dirt road!)
    [24, 102, 46, 'broadleaf'],
    [-22, 110, 52, 'pine'],
    [42, 116, 50, 'broadleaf'],
    [4, 144, 48, 'pine'],
    [68, 140, 56, 'broadleaf'],
    [32, 166, 54, 'pine'],
    [98, 162, 62, 'broadleaf'],
    [66, 196, 58, 'pine'],
    [126, 170, 52, 'broadleaf'],
    [172, 206, 64, 'pine'],
    [156, 270, 58, 'broadleaf'],
    [92, 252, 60, 'pine'],
  ];

  const pushTree = (x: number, z: number, height: number, kind: ForestTreeKind) => {
    const clampedH = Math.max(
      WORLD_LAYOUT_CONSTANTS.TREE_HEIGHT_MIN,
      Math.min(WORLD_LAYOUT_CONSTANTS.TREE_HEIGHT_MAX, height),
    );
    const trunkRadius = kind === 'pine' ? clampedH * 0.031 : clampedH * 0.036;
    const spec: ForestTreeSpec = {
      x,
      z,
      height: clampedH,
      trunkRadius,
      kind,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.045,
      tiltZ: (rand() - 0.5) * 0.045,
      shade: rand(),
    };
    trees.push(spec);
    spatialHash.addCircle({ x, z, radius: trunkRadius });
  };

  for (const [tx, tz, th, tk] of curatedTrees) {
    if (!isInRestrictedStructureZone(tx, tz, 1.0)) {
      const wallTest = spatialHash.resolvePoint(tx, tz, 3.6);
      if (Math.hypot(wallTest.x - tx, wallTest.z - tz) <= 0.2) {
        pushTree(tx, tz, th, tk);
      }
    }
  }

  // Core Sunavesta Woodland ONLY (~1,420 trees) — NO extra random trees scattered into newly expanded outer zones!
  const targetTrees = 1420;
  let attempts = 0;
  while (trees.length < targetTrees && attempts < targetTrees * 22) {
    attempts++;
    let tx: number;
    let tz: number;
    const band = rand();
    if (band < 0.52) {
      // Dense inner Sunavesta valley (preserving full starting forest richness!)
      const ang = rand() * Math.PI * 2;
      const rad = 46 + Math.pow(rand(), 0.78) * 440;
      tx = Math.cos(ang) * rad;
      tz = Math.sin(ang) * rad + 45;
    } else {
      // Mid-ring Sunavesta woodland transitioning toward the 4 continental frontiers (strictly bounded!)
      tx = -1080 + rand() * 2060; // [-1080, +980]
      tz = -560 + rand() * 1240;  // [-560, +680]
    }

    if (isInRestrictedStructureZone(tx, tz, 2.5)) continue;

    // Avoid overlapping existing tree trunks OR any stone wall via spatial hash
    const testPos = spatialHash.resolvePoint(tx, tz, 4.4);
    if (Math.hypot(testPos.x - tx, testPos.z - tz) > 0.3) continue;

    const kind: ForestTreeKind = rand() < 0.6 ? 'pine' : 'broadleaf';
    const height =
      WORLD_LAYOUT_CONSTANTS.TREE_HEIGHT_MIN +
      rand() * (WORLD_LAYOUT_CONSTANTS.TREE_HEIGHT_MAX - WORLD_LAYOUT_CONSTANTS.TREE_HEIGHT_MIN);
    pushTree(tx, tz, height, kind);
  }

  // =========================================================================
  // EAST FRONTIER: COLOSSAL CATHEDRAL-SCALE ANCIENT GIANT TREES WALL (LESTE)
  // Inspired by the user's two giant-tree reference images (fluted trunks + flared buttress roots)
  // =========================================================================
  const curatedEastGiants: [number, number, number, number][] = [
    // Hero framing giants right in front of the "Floresta dos Gigantes" East Teleport view (x ≈ 960, z ≈ -110 looking East!)
    [1045, -148, 148, 9.2],
    [1062, -72, 162, 10.4],
    [1098, -112, 178, 11.6],
    [1128, -22, 156, 9.8],
    [1112, -205, 166, 10.2],
    [1195, -162, 190, 12.2],
    [1205, -62, 184, 11.8],
    [1260, -118, 202, 13.0],
  ];
  for (const [gx, gz, gh, gr] of curatedEastGiants) {
    eastGiantTrees.push({
      x: gx,
      z: gz,
      height: gh,
      trunkRadius: gr,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.03,
      tiltZ: (rand() - 0.5) * 0.03,
      shade: rand(),
      buttressCount: 6,
    });
    spatialHash.addCircle({ x: gx, z: gz, radius: gr * 1.05 });
  }

  // Fill sweeping multi-depth colossal tree wall enclosing the ENTIRE Eastern horizon (x ∈ [1020..2850], z ∈ [-1950..+2150])
  const targetEastGiants = 138;
  let eastAttempts = 0;
  while (eastGiantTrees.length < targetEastGiants && eastAttempts < 2400) {
    eastAttempts++;
    const layer = rand();
    // 45% majestic walkable front edge (1020..1420), 55% deeper skyline cathedral backdrop (1420..2950)
    const gx = layer < 0.45 ? 1020 + rand() * 420 : 1420 + rand() * 1550;
    const gz = -2050 + rand() * 4300;

    // Keep Eastern teleport arrival clearing (955, -110) unobstructed
    if (Math.hypot(gx - 955, gz - -110) < 58) continue;

    // Keep River channel clear
    const hydro = getHydrologyAt(gx, gz);
    if (hydro.riverInfluence > 0.35 || hydro.waterDepth > 0.1) continue;

    // Space colossal trunks generously so players can walk between their giant buttress roots
    let tooClose = false;
    const minSep = layer < 0.45 ? 54 : 88;
    for (let i = 0; i < eastGiantTrees.length; i++) {
      const other = eastGiantTrees[i];
      if (Math.hypot(other.x - gx, other.z - gz) < minSep) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const depthBoost = Math.min(1, (gx - 1020) / 1600);
    const height = 112 + rand() * 56 + depthBoost * 42;
    const trunkRadius = 7.4 + rand() * 3.8 + depthBoost * 2.8;
    eastGiantTrees.push({
      x: gx,
      z: gz,
      height,
      trunkRadius,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.035,
      tiltZ: (rand() - 0.5) * 0.035,
      shade: rand(),
      buttressCount: 5 + Math.floor(rand() * 3),
    });
    if (gx < 1650) {
      spatialHash.addCircle({ x: gx, z: gz, radius: trunkRadius * 1.05 });
    }
  }

  // =========================================================================
  // NORTH AMBER HIGHLANDS: SPARSE HIGH-CONTRAST TREES TOWARD DISTANT MOUNTAINS
  // Deliberately sparse (~76 trees) so the warm orange grass & distant Northern mountains breathe!
  // =========================================================================
  const curatedNorthTrees: [number, number, number, 'obsidian_cypress' | 'pale_ash_crown'][] = [
    // Scenic foreground framing along the North Amber Highlands teleport (-130, -1080 looking North!)
    [-195, -1155, 52, 'obsidian_cypress'],
    [-72, -1178, 48, 'pale_ash_crown'],
    [-242, -1260, 58, 'obsidian_cypress'],
    [18, -1245, 55, 'obsidian_cypress'],
    [-138, -1340, 44, 'pale_ash_crown'],
    [-315, -1190, 50, 'pale_ash_crown'],
    [92, -1150, 54, 'obsidian_cypress'],
  ];
  for (const [nx, nz, nh, variant] of curatedNorthTrees) {
    const trunkRadius = nh * 0.032;
    northContrastTrees.push({
      x: nx,
      z: nz,
      height: nh,
      trunkRadius,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.04,
      tiltZ: (rand() - 0.5) * 0.04,
      shade: rand(),
      variant,
    });
    spatialHash.addCircle({ x: nx, z: nz, radius: trunkRadius });
  }

  const targetNorthTrees = 76;
  let northAttempts = 0;
  while (northContrastTrees.length < targetNorthTrees && northAttempts < 1400) {
    northAttempts++;
    const nx = -1120 + rand() * 2040;
    const nz = -680 - rand() * 1380; // [-680, -2060]
    if (Math.hypot(nx - -130, nz - -1080) < 42) continue;
    if (trailInfluenceAt(nx, nz) > 0.12) continue;
    const hydro = getHydrologyAt(nx, nz);
    if (hydro.waterDepth > 0.1 || hydro.coastSandInfluence > 0.25) continue;

    // Wide sparse spacing (minimum 75u apart!) so the amber highland plains stay open & dramatic
    let tooClose = false;
    for (let i = 0; i < northContrastTrees.length; i++) {
      if (Math.hypot(northContrastTrees[i].x - nx, northContrastTrees[i].z - nz) < 78) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const height = 38 + rand() * 28;
    const trunkRadius = height * 0.032;
    northContrastTrees.push({
      x: nx,
      z: nz,
      height,
      trunkRadius,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.05,
      tiltZ: (rand() - 0.5) * 0.05,
      shade: rand(),
      variant: rand() < 0.62 ? 'obsidian_cypress' : 'pale_ash_crown',
    });
    spatialHash.addCircle({ x: nx, z: nz, radius: trunkRadius });
  }

  // Generate 960 Mossy Boulders & Shoreline Outcrops across Sunavesta core, trails & Northern foothills
  const targetRocks = 960;
  let rockAttempts = 0;
  while (rocks.length < targetRocks && rockAttempts < targetRocks * 14) {
    rockAttempts++;
    const band = rand();
    const rx = band < 0.55 ? (rand() - 0.5) * 1100 : (rand() - 0.5) * 3200;
    const rz = band < 0.55 ? (rand() - 0.5) * 1100 + 60 : (rand() - 0.5) * 3200;

    if (
      rz >= WORLD_LAYOUT_CONSTANTS.GATE_Z - 6 &&
      rz <= WORLD_LAYOUT_CONSTANTS.BRIDGE_START_Z + 4 &&
      Math.abs(rx) < WORLD_LAYOUT_CONSTANTS.BRIDGE_HALF_WIDTH + 4
    ) {
      continue;
    }
    if (trailInfluenceAt(rx, rz) > 0.45) continue;
    const rockRawY = getRawTerrainHeight(rx, rz);
    if (rockRawY < WATER_LEVEL - 0.15) continue;
    const manorDist = Math.hypot(
      rx - WORLD_LAYOUT_CONSTANTS.MANOR_X,
      rz - WORLD_LAYOUT_CONSTANTS.MANOR_Z,
    );
    if (manorDist < 34) continue;
    // Keep the open SE Flowering Meadow mostly unobstructed by giant boulders
    const bWeights = getContinentalBiomeWeights(rx, rz);
    if (bWeights.southMeadow > 0.45 && rand() < 0.85) continue;

    const baseR = 1.1 + Math.pow(rand(), 1.45) * 4.4;
    const sx = baseR * (0.85 + rand() * 0.65);
    const sy = baseR * (0.55 + rand() * 0.55);
    const sz = baseR * (0.85 + rand() * 0.65);
    rocks.push({
      x: rx,
      z: rz,
      radius: Math.max(sx, sz) * 0.78,
      scaleX: sx,
      scaleY: sy,
      scaleZ: sz,
      rotY: rand() * Math.PI * 2,
      rotX: (rand() - 0.5) * 0.35,
      rotZ: (rand() - 0.5) * 0.35,
      shade: rand(),
    });
    if (baseR >= 1.8) {
      spatialHash.addCircle({ x: rx, z: rz, radius: Math.max(sx, sz) * 0.72 });
    }
  }

  // Ancient Timber & Stone Manor exterior solid collision shell
  const manorBoxes: BoxCollider[] = [
    {
      x: WORLD_LAYOUT_CONSTANTS.MANOR_X,
      z: WORLD_LAYOUT_CONSTANTS.MANOR_Z,
      halfW: WORLD_LAYOUT_CONSTANTS.MANOR_WIDTH * 0.5,
      halfD: WORLD_LAYOUT_CONSTANTS.MANOR_DEPTH * 0.5,
      yaw: WORLD_LAYOUT_CONSTANTS.MANOR_YAW,
    },
  ];
  for (const mb of manorBoxes) {
    spatialHash.addBox(mb);
  }

  // Relocated West/Southwest Beach & Sunken Ruins solid colliders (matches coastalBeachRuins.ts westCovePos!)
  const rawCoveCircles: [number, number, number][] = [
    [-69, 1344, 6.2],
    [-79, 1340, 4.0],
    [-34, 1372, 3.1],
    [-12, 1377, 3.1],
    [-6, 1384, 2.7],
    [16, 1378, 2.7],
    [-45, 1365, 3.1],
    [4, 1370, 2.5],
    [12, 1372, 2.5],
    [-57, 1358, 4.8],
    [-94, 1358, 9.5],
    [34, 1358, 8.5],
  ];
  for (const [ox, oz, cr] of rawCoveCircles) {
    const along = ox - -46;
    const seaward = oz - 1352;
    const cx = WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_X - seaward;
    const cz = WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_Z + along;
    spatialHash.addCircle({ x: cx, z: cz, radius: cr });
  }

  // Warm forest trail lanterns & atmospheric frontier light points across Sunavesta
  const curatedLanterns: [number, number, number, boolean][] = [
    [13, 102, 5.2, true],
    [35, 134, 5.4, true],
    [68, 162, 5.2, true],
    [98, 198, 5.6, true],
    [-26, 128, 5.2, true],
    [-86, 118, 5.4, true],
    [54, 52, 5.2, true],
    // Extended frontier trail posts toward West/SW Beach, North Highlands, East Giants & SE Meadow
    [-965, 920, 5.5, true],
    [-145, -1045, 5.5, true],
    [930, -108, 5.4, true],
    [420, 675, 5.4, true],
    // Distant mysterious yellow forest glimmers twinkling between dark tree silhouettes
    [-118, 65, 9.5, false],
    [142, 76, 10.5, false],
    [-165, 198, 11.0, false],
    [225, 164, 12.0, false],
    [-245, -40, 11.5, false],
    [210, -88, 12.5, false],
    [44, 280, 10.5, false],
    [-95, 290, 11.0, false],
    [340, 460, 12.0, false],
    [-420, 290, 11.5, false],
    [260, -320, 12.0, false],
    [-310, -360, 11.0, false],
    [890, -180, 12.0, false],
  ];
  for (const [lx, lz, lh, isPost] of curatedLanterns) {
    lanterns.push({ x: lx, z: lz, height: lh, isPost });
  }

  cachedEnvironment = {
    trees,
    eastGiantTrees,
    northContrastTrees,
    rocks,
    stoneWalls,
    lanterns,
    manorBoxes,
    spatialHash,
  };
  return cachedEnvironment;
}
