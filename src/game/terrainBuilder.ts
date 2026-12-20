/**
 * Pure Real-Time Heightmap Sculpting & 4-Layer Splatmap Terrain Builder for "Aenara (Wid)".
 *
 * Zero Three.js / DOM dependencies so it can be unit-tested directly with `node:test`
 * and queried identically by both the 3D WebGL renderer (`sunavestaWorld.ts`) and
 * real-time player physics (`getTerrainHeight` in `combat.ts`).
 *
 * 4 Splatmap Channels (normalized RGBA = 255):
 *   R (0): Grama Rasteira / Seca (base)
 *   G (1): Agulhas de Pinheiro & Folhas Secas (under trees & woodland floor)
 *   B (2): Rocha & Pedrisco Natural (steep slopes, ravines/barrancos & scree)
 *   A (3): Terra Batida & Lama Orgânica (trails, clearings & matte mudflats)
 */

export type BuildMainMode = 'sculpt' | 'splat' | 'scatter' | 'gaea';
export type SculptToolId = 'raise' | 'lower' | 'smooth' | 'flatten';
export type SplatLayerId = 'grass' | 'pine_needles' | 'rock' | 'mud_dirt';
export type GroundOverrideLayerId = 'sand' | 'forest' | 'grass' | 'rock';
export type GlobalFoliageReplaceKind = 'trees' | 'palms' | 'rocks';
export type ScatterKindId = 'fern' | 'rock_cluster' | 'fallen_log';

export interface TerrainBuildConfig {
  active: boolean;
  mode: BuildMainMode;
  sculptTool: SculptToolId;
  splatLayer: SplatLayerId;
  scatterKind: ScatterKindId;
  brushRadius: number; // World units (6..55)
  brushStrength: number; // 0.15..2.0
  distanceBlending: boolean; // Dual-scale anti-tiling shader toggle
  wireframeOverlay: boolean; // Split/wireframe mesh preview toggle
  // v5.4 Gaea / ambientCG Real Terrain, 360° Sky, Layer Tiling & Global .GLB Replacement
  gaeaScaleY: number; // 10..350 world units
  gaeaFlattenValleyPct: number; // 0..80%
  gaeaNormalScale: number; // 0..3.0
  layerTiling: number; // 30..200x
  gaeaHeightmapName: string | null;
  gaeaPbrStatus: string | null;
  customSkyName: string | null;
  customTreeGlbName: string | null;
  customPalmGlbName: string | null;
  customRockGlbName: string | null;
}

export const DEFAULT_TERRAIN_BUILD_CONFIG: TerrainBuildConfig = {
  active: false,
  mode: 'gaea',
  sculptTool: 'raise',
  splatLayer: 'pine_needles',
  scatterKind: 'fern',
  brushRadius: 22,
  brushStrength: 0.85,
  distanceBlending: true,
  wireframeOverlay: false,
  gaeaScaleY: 115,
  gaeaFlattenValleyPct: 38,
  gaeaNormalScale: 1.3,
  layerTiling: 95,
  gaeaHeightmapName: null,
  gaeaPbrStatus: null,
  customSkyName: null,
  customTreeGlbName: null,
  customPalmGlbName: null,
  customRockGlbName: null,
};

export interface ImportedHeightmapData {
  readonly width: number;
  readonly height: number;
  /** Luminance 0..1 per pixel (row-major, length = width * height) */
  readonly samples: Float32Array;
  maxPeakY: number; // 10..350
  flattenValleyPct: number; // 0..80
  readonly name: string;
}

export type AmbientCgMapKind = 'color' | 'normal' | 'ao' | 'roughness' | 'height' | 'unknown';

/** Pure filename classifier for multi-file ambientCG PBR selections */
export function classifyAmbientCgPbrFilename(fileName: string): AmbientCgMapKind {
  const n = fileName.toLowerCase();
  if (n.includes('displacement') || n.includes('height') || n.includes('_disp') || n.includes('_dem')) {
    return 'height';
  }
  if (n.includes('normal') || n.includes('_nor_') || n.includes('nrm') || n.includes('bump')) {
    return 'normal';
  }
  if (n.includes('ambientocclusion') || n.includes('_ao') || n.includes('occlusion')) {
    return 'ao';
  }
  if (n.includes('roughness') || n.includes('_rough') || n.includes('gloss')) {
    return 'roughness';
  }
  if (n.includes('color') || n.includes('albedo') || n.includes('diffuse') || n.includes('basecolor') || n.includes('_col')) {
    return 'color';
  }
  return 'unknown';
}

export interface DirtyGridBounds {
  minIx: number;
  maxIx: number;
  minIz: number;
  maxIz: number;
}

export interface TerrainGridData {
  readonly segments: number;
  readonly vertsPerSide: number;
  readonly terrainSize: number;
  readonly halfSize: number;
  readonly cellSize: number;
  /** Height offset in world units per vertex (length = vertsPerSide * vertsPerSide) */
  readonly heightDelta: Float32Array;
  /** Normalized 4-layer RGBA splatmap weights (length = vertsPerSide * vertsPerSide * 4) */
  readonly splatRgba: Uint8Array;
  /** Ambient-occlusion / root-shadow scalar (0.45..1.0) per vertex */
  readonly aoFactor: Float32Array;
}

export const SPLAT_LAYER_CHANNEL: Record<SplatLayerId, 0 | 1 | 2 | 3> = {
  grass: 0,
  pine_needles: 1,
  rock: 2,
  mud_dirt: 3,
};

let activeTerrainGrid: TerrainGridData | null = null;
let activeImportedHeightmap: ImportedHeightmapData | null = null;

export function setActiveImportedHeightmap(map: ImportedHeightmapData | null): void {
  activeImportedHeightmap = map;
}

export function getActiveImportedHeightmap(): ImportedHeightmapData | null {
  return activeImportedHeightmap;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure bilinear height displacement from an imported Gaea / ambientCG Heightmap.
 * Applies `maxPeakY` (10..350u) and `flattenValleyPct` (0..80%) while smoothly protecting
 * central combat roads, the Bridge/Plaza, Manor clearing, and the Western Beach surf zone.
 */
export function sampleImportedHeightmapOffset(
  x: number,
  z: number,
  map: ImportedHeightmapData | null = activeImportedHeightmap,
  terrainHalfSize = 3600,
): number {
  if (!map || map.width < 2 || map.height < 2) return 0;

  const u = Math.max(0, Math.min(1, (x + terrainHalfSize) / (terrainHalfSize * 2)));
  const v = Math.max(0, Math.min(1, (z + terrainHalfSize) / (terrainHalfSize * 2)));

  const px = u * (map.width - 1);
  const py = v * (map.height - 1);
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const x1 = Math.min(map.width - 1, x0 + 1);
  const y1 = Math.min(map.height - 1, y0 + 1);
  const fx = px - x0;
  const fy = py - y0;

  const s = map.samples;
  const w = map.width;
  const h00 = s[y0 * w + x0];
  const h10 = s[y0 * w + x1];
  const h01 = s[y1 * w + x0];
  const h11 = s[y1 * w + x1];
  const rawLuma = (h00 + (h10 - h00) * fx) * (1 - fy) + (h01 + (h11 - h01) * fx) * fy;

  const scaleY = Math.max(10, Math.min(350, map.maxPeakY));
  const flattenFrac = Math.max(0, Math.min(0.8, map.flattenValleyPct / 100));

  // 1. Valley floor flattening curve: low luminance valleys below flattenFrac ease gently toward 0
  const valleyNorm =
    rawLuma <= flattenFrac
      ? 0
      : Math.pow((rawLuma - flattenFrac) / Math.max(0.05, 1 - flattenFrac), 1.18);

  // 2. Smooth central road / bridge / beach combat sanctuary mask when flattenValleyPct > 0
  const distBridgeCenter = Math.hypot(x, z - 60);
  const centralRadius = 110 + flattenFrac * 240; // 110u..302u smooth walkable combat valley
  const centerProtect = smoothstep01(centralRadius * 0.45, centralRadius, distBridgeCenter);

  // Keep western coastal beach surf strip gently walkable
  const beachMask = x < -260 && z > 120 ? smoothstep01(-920, -260, x) * 0.65 + 0.35 : 1.0;

  // Blend protection strength smoothly by flattenValleyPct (0% = raw full displacement everywhere)
  const protectStrength = Math.min(1, flattenFrac * 1.45);
  const finalMask = (1 - protectStrength) + protectStrength * centerProtect * beachMask;

  return valleyNorm * scaleY * finalMask;
}

export function createTerrainGridData(terrainSize = 4800, segments = 288): TerrainGridData {
  const vertsPerSide = segments + 1;
  const count = vertsPerSide * vertsPerSide;
  const heightDelta = new Float32Array(count);
  const splatRgba = new Uint8Array(count * 4);
  const aoFactor = new Float32Array(count);

  // Default: 100% Base Grass (R=255), full AO=1.0
  for (let i = 0; i < count; i++) {
    splatRgba[i * 4] = 255;
    splatRgba[i * 4 + 1] = 0;
    splatRgba[i * 4 + 2] = 0;
    splatRgba[i * 4 + 3] = 0;
    aoFactor[i] = 1.0;
  }

  return {
    segments,
    vertsPerSide,
    terrainSize,
    halfSize: terrainSize * 0.5,
    cellSize: terrainSize / segments,
    heightDelta,
    splatRgba,
    aoFactor,
  };
}

export function setActiveTerrainGrid(grid: TerrainGridData | null): void {
  activeTerrainGrid = grid;
}

export function getActiveTerrainGrid(): TerrainGridData | null {
  return activeTerrainGrid;
}

export function worldToGridCoord(grid: TerrainGridData, x: number, z: number): { gx: number; gz: number } {
  const gx = ((x + grid.halfSize) / grid.terrainSize) * grid.segments;
  const gz = ((z + grid.halfSize) / grid.terrainSize) * grid.segments;
  return {
    gx: Math.max(0, Math.min(grid.segments, gx)),
    gz: Math.max(0, Math.min(grid.segments, gz)),
  };
}

/**
 * Fast bilinear sampling of live sculpted height delta + imported Gaea heightmap at any world (x, z).
 * Called by `getTerrainHeight(x, z)` so player locomotion, living AI & physics follow hills/ravines 1:1.
 */
export function sampleSculptedHeightDelta(
  x: number,
  z: number,
  grid: TerrainGridData | null = activeTerrainGrid,
): number {
  const halfSize = grid ? grid.halfSize : 3600;
  const importedDelta = sampleImportedHeightmapOffset(x, z, activeImportedHeightmap, halfSize);
  if (!grid) return importedDelta;
  const gx = ((x + grid.halfSize) / grid.terrainSize) * grid.segments;
  const gz = ((z + grid.halfSize) / grid.terrainSize) * grid.segments;
  if (gx < 0 || gx > grid.segments || gz < 0 || gz > grid.segments) return importedDelta;

  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const x1 = Math.min(grid.segments, x0 + 1);
  const z1 = Math.min(grid.segments, z0 + 1);
  const fx = gx - x0;
  const fz = gz - z0;

  const stride = grid.vertsPerSide;
  const h00 = grid.heightDelta[z0 * stride + x0];
  const h10 = grid.heightDelta[z0 * stride + x1];
  const h01 = grid.heightDelta[z1 * stride + x0];
  const h11 = grid.heightDelta[z1 * stride + x1];

  const a = h00 + (h10 - h00) * fx;
  const b = h01 + (h11 - h01) * fx;
  return a + (b - a) * fz + importedDelta;
}

/** Smooth cubic brush kernel (1 at center -> 0 at radius edge) */
export function brushFalloff(dist: number, radius: number): number {
  if (dist >= radius || radius <= 0.001) return 0;
  const t = 1 - dist / radius;
  return t * t * (3 - 2 * t);
}

function normalizeSplatPixel(splat: Uint8Array, offset: number, r: number, g: number, b: number, a: number): void {
  const cr = Math.max(0, r);
  const cg = Math.max(0, g);
  const cb = Math.max(0, b);
  const ca = Math.max(0, a);
  const sum = cr + cg + cb + ca;
  if (sum <= 1e-4) {
    splat[offset] = 255;
    splat[offset + 1] = 0;
    splat[offset + 2] = 0;
    splat[offset + 3] = 0;
    return;
  }
  const inv = 255 / sum;
  splat[offset] = Math.round(cr * inv);
  splat[offset + 1] = Math.round(cg * inv);
  splat[offset + 2] = Math.round(cb * inv);
  splat[offset + 3] = Math.max(0, 255 - splat[offset] - splat[offset + 1] - splat[offset + 2]);
}

/**
 * Applies a real-time Heightmap Sculpting stroke (`raise`, `lower`, `smooth`, `flatten`).
 * Also subtly reveals natural rock/scree on steep newly carved slopes/barrancos!
 */
export function applyHeightmapBrush(
  grid: TerrainGridData,
  worldX: number,
  worldZ: number,
  tool: SculptToolId,
  radius: number,
  strength: number,
  baseHeightFn: (x: number, z: number) => number,
  flattenTargetY?: number,
): DirtyGridBounds | null {
  const clampedRadius = Math.max(4, Math.min(80, radius));
  const clampedStrength = Math.max(0.05, Math.min(3.5, strength));
  const radCells = Math.ceil(clampedRadius / grid.cellSize) + 1;
  const { gx, gz } = worldToGridCoord(grid, worldX, worldZ);

  const minIx = Math.max(1, Math.floor(gx) - radCells);
  const maxIx = Math.min(grid.segments - 1, Math.ceil(gx) + radCells);
  const minIz = Math.max(1, Math.floor(gz) - radCells);
  const maxIz = Math.min(grid.segments - 1, Math.ceil(gz) + radCells);

  if (minIx > maxIx || minIz > maxIz) return null;

  const stride = grid.vertsPerSide;
  const targetY =
    flattenTargetY !== undefined
      ? flattenTargetY
      : baseHeightFn(worldX, worldZ) + sampleSculptedHeightDelta(worldX, worldZ, grid);

  // Snapshot for smooth brush so neighbor averaging is order-independent
  const smoothSnapshot = tool === 'smooth' ? new Float32Array(grid.heightDelta) : null;

  for (let iz = minIz; iz <= maxIz; iz++) {
    const vz = -grid.halfSize + iz * grid.cellSize;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const vx = -grid.halfSize + ix * grid.cellSize;
      const d = Math.hypot(vx - worldX, vz - worldZ);
      const w = brushFalloff(d, clampedRadius);
      if (w <= 0.0001) continue;

      const idx = iz * stride + ix;
      if (tool === 'raise') {
        grid.heightDelta[idx] = Math.max(-28, Math.min(48, grid.heightDelta[idx] + w * clampedStrength * 1.45));
      } else if (tool === 'lower') {
        grid.heightDelta[idx] = Math.max(-28, Math.min(48, grid.heightDelta[idx] - w * clampedStrength * 1.45));
      } else if (tool === 'flatten') {
        const curTotal = baseHeightFn(vx, vz) + grid.heightDelta[idx];
        const neededDelta = targetY - curTotal;
        grid.heightDelta[idx] = Math.max(
          -28,
          Math.min(48, grid.heightDelta[idx] + neededDelta * Math.min(1, w * clampedStrength * 0.65)),
        );
      } else if (tool === 'smooth' && smoothSnapshot) {
        const avg =
          (smoothSnapshot[idx - 1] +
            smoothSnapshot[idx + 1] +
            smoothSnapshot[idx - stride] +
            smoothSnapshot[idx + stride] +
            smoothSnapshot[idx]) *
          0.2;
        grid.heightDelta[idx] += (avg - smoothSnapshot[idx]) * Math.min(1, w * clampedStrength * 0.72);
      }

      // Auto-expose natural rocky scree (Channel B) along carved ravine walls or tall raised ridges
      if (tool === 'raise' || tool === 'lower') {
        const hL = grid.heightDelta[idx - 1];
        const hR = grid.heightDelta[idx + 1];
        const hU = grid.heightDelta[idx - stride];
        const hD = grid.heightDelta[idx + stride];
        const localSlope = Math.hypot(hR - hL, hD - hU) / (grid.cellSize * 2);
        if (localSlope > 0.16) {
          const rockAdd = Math.min(95, (localSlope - 0.16) * 240 * w);
          const off = idx * 4;
          normalizeSplatPixel(
            grid.splatRgba,
            off,
            grid.splatRgba[off],
            grid.splatRgba[off + 1],
            grid.splatRgba[off + 2] + rockAdd,
            grid.splatRgba[off + 3],
          );
        }
      }
    }
  }

  return { minIx, maxIx, minIz, maxIz };
}

/**
 * Paints one of the 4 Splatmap terrain layers smoothly onto the RGBA splatmap grid.
 */
export function applySplatmapBrush(
  grid: TerrainGridData,
  worldX: number,
  worldZ: number,
  layer: SplatLayerId,
  radius: number,
  opacity: number,
): DirtyGridBounds | null {
  const clampedRadius = Math.max(4, Math.min(90, radius));
  const clampedOpacity = Math.max(0.05, Math.min(1.0, opacity));
  const radCells = Math.ceil(clampedRadius / grid.cellSize) + 1;
  const { gx, gz } = worldToGridCoord(grid, worldX, worldZ);

  const minIx = Math.max(0, Math.floor(gx) - radCells);
  const maxIx = Math.min(grid.segments, Math.ceil(gx) + radCells);
  const minIz = Math.max(0, Math.floor(gz) - radCells);
  const maxIz = Math.min(grid.segments, Math.ceil(gz) + radCells);

  if (minIx > maxIx || minIz > maxIz) return null;

  const targetChan = SPLAT_LAYER_CHANNEL[layer];
  const stride = grid.vertsPerSide;

  for (let iz = minIz; iz <= maxIz; iz++) {
    const vz = -grid.halfSize + iz * grid.cellSize;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const vx = -grid.halfSize + ix * grid.cellSize;
      const d = Math.hypot(vx - worldX, vz - worldZ);
      const w = brushFalloff(d, clampedRadius) * clampedOpacity;
      if (w <= 0.001) continue;

      const off = (iz * stride + ix) * 4;
      const keep = 1 - w;
      const r = grid.splatRgba[off] * keep + (targetChan === 0 ? 255 * w : 0);
      const g = grid.splatRgba[off + 1] * keep + (targetChan === 1 ? 255 * w : 0);
      const b = grid.splatRgba[off + 2] * keep + (targetChan === 2 ? 255 * w : 0);
      const a = grid.splatRgba[off + 3] * keep + (targetChan === 3 ? 255 * w : 0);
      normalizeSplatPixel(grid.splatRgba, off, r, g, b, a);
    }
  }

  return { minIx, maxIx, minIz, maxIz };
}

/**
 * Resets all user-sculpted height deltas back to 0.
 */
export function resetHeightmapSculpt(grid: TerrainGridData): void {
  grid.heightDelta.fill(0);
}

/**
 * Pre-bakes the rich 4-layer organic Splatmap across the 4800x4800 Sunavesta world:
 *  - Base Grass (R) across dry meadows & clearings
 *  - Pine Needles & Fallen Leaves (G) clustered naturally beneath all forest trees + mossy woodland hollows
 *  - Natural Rock & Scree (B) on steep hillsides, riverbanks, embankments & rocky ridges
 *  - Organic Matte Dirt & Mud (A) on packed trails, Manor clearing & flooded swamp mudflats
 */
export function bakeOrganicWorldSplatmap(
  grid: TerrainGridData,
  trees: readonly { x: number; z: number; height: number }[],
  sampleHeight: (x: number, z: number) => {
    rawY: number;
    waterDepth: number;
    swampInfluence: number;
    coastSandInfluence: number;
    riverInfluence: number;
    lakeInfluence: number;
  },
  sampleTrail: (x: number, z: number) => number,
): void {
  const n = grid.vertsPerSide;
  const rawHeights = new Float32Array(n * n);
  const stride = n;

  // Pass 1: Sample heights & paint base Grass / Trail-Mud / Steep-Slope Rock / Woodland Hollows
  for (let iz = 0; iz < n; iz++) {
    const vz = -grid.halfSize + iz * grid.cellSize;
    for (let ix = 0; ix < n; ix++) {
      const vx = -grid.halfSize + ix * grid.cellSize;
      const idx = iz * stride + ix;
      const h = sampleHeight(vx, vz);
      rawHeights[idx] = h.rawY;

      const trail = h.waterDepth > 0.05 ? 0 : sampleTrail(vx, vz);
      // Organic low-frequency woodland floor variation (patches of dry pine litter vs wild grass)
      const litterWave =
        Math.sin(vx * 0.017 + vz * 0.013) * Math.cos(vz * 0.015 - vx * 0.011) * 0.5 + 0.5;
      const detailWave =
        Math.sin(vx * 0.043 - vz * 0.037) * 0.5 + 0.5;

      let grassW = 0.66 - litterWave * 0.24;
      let pineW = 0.24 + litterWave * 0.30 + detailWave * 0.08;
      let rockW = 0.04 + Math.max(0, detailWave - 0.65) * 0.35;
      let mudW = Math.max(trail * 1.15, h.swampInfluence * 1.2);

      // Damp riverbanks & lake margins get organic earthy mud + pebble scree
      if (h.riverInfluence > 0.25 || h.lakeInfluence > 0.22) {
        const bank = Math.max(h.riverInfluence, h.lakeInfluence);
        mudW += bank * 0.45;
        rockW += bank * 0.38;
        grassW *= 1 - bank * 0.55;
      }

      // Northern highlands & elevated ridges naturally show more pine litter & rocky scree
      if (h.rawY > 11.5) {
        const hi = Math.min(1, (h.rawY - 11.5) / 14.0);
        rockW += hi * 0.48;
        pineW += hi * 0.22;
      }

      normalizeSplatPixel(grid.splatRgba, idx * 4, grassW * 255, pineW * 255, rockW * 255, mudW * 255);
      grid.aoFactor[idx] = 1.0;
    }
  }

  // Pass 2: True Finite-Difference Slope Detection -> auto-paint Natural Rock & Scree on barrancos/slopes!
  const twoCell = grid.cellSize * 2;
  for (let iz = 1; iz < n - 1; iz++) {
    for (let ix = 1; ix < n - 1; ix++) {
      const idx = iz * stride + ix;
      const dx = (rawHeights[idx + 1] - rawHeights[idx - 1]) / twoCell;
      const dz = (rawHeights[idx + stride] - rawHeights[idx - stride]) / twoCell;
      const slope = Math.hypot(dx, dz); // ~0 flat, ~0.18 moderate bank, >0.32 steep barranco
      if (slope > 0.14) {
        const rockFactor = Math.min(1.0, (slope - 0.14) / 0.28);
        const off = idx * 4;
        normalizeSplatPixel(
          grid.splatRgba,
          off,
          grid.splatRgba[off] * (1 - rockFactor * 0.72),
          grid.splatRgba[off + 1] * (1 - rockFactor * 0.55),
          grid.splatRgba[off + 2] + rockFactor * 245,
          grid.splatRgba[off + 3] * (1 - rockFactor * 0.35),
        );
      }
    }
  }

  // Pass 3: Paint natural Pine Needles & Fallen Leaf Litter (Channel G) + Contact AO beneath every forest tree!
  for (let t = 0; t < trees.length; t++) {
    const tr = trees[t];
    const canopyRad = Math.max(14, tr.height * 0.34);
    const radCells = Math.ceil(canopyRad / grid.cellSize);
    const { gx, gz } = worldToGridCoord(grid, tr.x, tr.z);
    const minIx = Math.max(0, Math.floor(gx) - radCells);
    const maxIx = Math.min(grid.segments, Math.ceil(gx) + radCells);
    const minIz = Math.max(0, Math.floor(gz) - radCells);
    const maxIz = Math.min(grid.segments, Math.ceil(gz) + radCells);

    for (let iz = minIz; iz <= maxIz; iz++) {
      const vz = -grid.halfSize + iz * grid.cellSize;
      for (let ix = minIx; ix <= maxIx; ix++) {
        const vx = -grid.halfSize + ix * grid.cellSize;
        const d = Math.hypot(vx - tr.x, vz - tr.z);
        const w = brushFalloff(d, canopyRad);
        if (w <= 0.02) continue;

        const idx = iz * stride + ix;
        const off = idx * 4;
        // Don't overwrite pure dirt trails completely; blend fallen pine needles organically
        const addPine = w * 185;
        normalizeSplatPixel(
          grid.splatRgba,
          off,
          grid.splatRgba[off] * (1 - w * 0.62),
          grid.splatRgba[off + 1] + addPine,
          grid.splatRgba[off + 2],
          grid.splatRgba[off + 3],
        );
        // Subtle Ambient Occlusion root shadow directly beneath dense trees
        grid.aoFactor[idx] = Math.max(0.56, grid.aoFactor[idx] - w * 0.28);
      }
    }
  }
}
