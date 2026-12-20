/**
 * APORIA — Crônicas de Aenara (v6.2)
 * Deterministic Cartography Engine — Insula Terrena, Mar Estrelado, Sunacra & Mar Negro
 * ============================================================================
 * Implements the 5 canonical geographic corrections:
 *  1. Mar Estrelado (Sem Fundo · Escala 5.0) & Gelo Vibrante in the NE/North,
 *     directly separating Borineya's NE coast from Continente Sunacra, with
 *     Ponte-Muralha Nakrov driving NE across the strait toward Sunacra before
 *     being severed mid-strait by the abyssal bite.
 *  2. Organic continental landmass with real peninsulas, bays, gulfs, natural
 *     mountain borders, and physically coherent rivers originating in interior
 *     mountain chains and emptying into coastal deltas (never ocean-to-ocean).
 *  3. Climate & North-South realism: Frozen North Borineya (+ southern range),
 *     NW mountainous peninsula Ziragot, North-Central Ruínas das Torres Sangrentas
 *     (3rd War of the Eclipse, 249), Central Yavanna + Vila Cascavel + Árvore Kairo,
 *     Rocky East Coast Ganda Grabê & Fossa de Aleaxtis, Warm SW Sunavesta +
 *     Internato Rosewood + Cabana do Marx + Mares D'Luma SE, South-Central
 *     Campo das Flores-Mortas (1 month) -> Draktã + Torre de Roi Casta (west) +
 *     Gruta Submersa da Krakena (coast).
 *  4. Real isolation of Vale de Onibaba (10 km statue locked in eastern range)
 *     and the empty metropolis of Lacamatrias (140 Sartryrie species & mansion
 *     of Emaalov & Edyr) on a remote far-SE peninsula sealed behind an impassable
 *     mountain chain.
 *  5. Mar Negro as a deep southern inland sea / grand gulf with a visible
 *     destination coastline across the water showing the real Book 4 ship route
 *     of Samira, Atchia, Hysolde & Osena.
 *
 * Pure TypeScript, zero DOM dependencies, 100% deterministic & unit-testable.
 */

export type AzgaarMapStyle = 'political' | 'biomes' | 'elevation' | 'danger' | 'parchment';

export interface AzgaarLayerFlags {
  relief: boolean;
  rivers: boolean;
  routes: boolean;
  borders: boolean;
  crests: boolean;
  grid: boolean;
  labels: boolean;
  monuments: boolean;
}

export interface MapPoint {
  x: number;
  y: number;
}

export interface AenaraStateTerritory {
  id: string;
  nodeId: string;
  name: string;
  shortLabel: string;
  ruler: string;
  dangerScale: number;
  politicalFill: string;
  politicalStroke: string;
  parchmentFill: string;
  biomePrimary: string;
  polygon: MapPoint[];
  labelPos: MapPoint;
  labelAngle: number;
  capitalPos: MapPoint;
  crestPos: MapPoint;
  crestSymbol: 'crown' | 'sun' | 'tower' | 'anchor' | 'dragon' | 'blade' | 'wave' | 'shield' | 'flame';
  crestColor: string;
  populationLabel: string;
}

export interface AenaraRiver {
  id: string;
  name: string;
  points: MapPoint[];
  width: number;
  deltas?: MapPoint[][];
}

export interface AenaraRoute {
  id: string;
  name: string;
  kind: 'road' | 'sea' | 'bridge' | 'bridge_projected';
  travelTime: string;
  points: MapPoint[];
}

export interface AenaraReliefFeature {
  id: string;
  kind:
    | 'mountain'
    | 'peak'
    | 'hill'
    | 'forest'
    | 'pine'
    | 'swamp'
    | 'glacier'
    | 'crater'
    | 'floating_rock'
    | 'ruin_ash';
  x: number;
  y: number;
  scale: number;
}

export interface AenaraElevationBand {
  id: string;
  level: 1 | 2 | 3;
  polygon: MapPoint[];
}

export interface AenaraSettlement {
  id: string;
  nodeId: string;
  name: string;
  subtitle: string;
  kind: 'capital' | 'monument' | 'town' | 'ruin' | 'abyss' | 'port';
  x: number;
  y: number;
  dangerScale: number;
  color: string;
  primary: boolean;
}

export interface AenaraCellSample {
  x: number;
  y: number;
  elevationMeters: number;
  isLand: boolean;
  seaName: string | null;
  biome: string;
  realmName: string;
  dangerScale: number;
}

export interface AtlasDistanceMeasurement {
  pixelDist: number;
  km: number;
  blocks: number;
  footDays: number;
  carriageDays: number;
  summary: string;
}

export interface AenaraAtlasData {
  width: number;
  height: number;
  seed: number;
  insulaCoast: MapPoint[];
  insulaShallowShelf: MapPoint[];
  insulaMidShelf: MapPoint[];
  insulaDeepShelf: MapPoint[];
  sunacraCoast: MapPoint[];
  sunacraShelf: MapPoint[];
  sunacraIcebergs: MapPoint[][];
  geloVibranteBand: MapPoint[];
  marEstreladoPoly: MapPoint[];
  nakrovBitePos: MapPoint;
  maresDlumaIslands: MapPoint[][];
  marNegroSouthCoast: MapPoint[];
  marNegroSouthShelf: MapPoint[];
  elevationBands: AenaraElevationBand[];
  states: AenaraStateTerritory[];
  rivers: AenaraRiver[];
  routes: AenaraRoute[];
  relief: AenaraReliefFeature[];
  settlements: AenaraSettlement[];
  starsInAbyss: { x: number; y: number; r: number; opacity: number }[];
}

export const ATLAS_WIDTH = 1000;
export const ATLAS_HEIGHT = 600;

/** Canonical scale: 180 map units ≈ 1000 km (~1 month carriage across Campo das Flores-Mortas) */
export const KM_PER_ATLAS_UNIT = 1000 / 180;

/** Mulberry32 deterministic PRNG */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fractal midpoint displacement along a closed polygon to produce organic
 * coastlines, peninsulas, bays, fjords, and natural relief borders.
 */
export function fractalizePolygon(
  base: readonly MapPoint[],
  iterations: number,
  roughness: number,
  seed: number,
): MapPoint[] {
  const rng = createSeededRng(seed);
  let pts: MapPoint[] = base.map((p) => ({ x: p.x, y: p.y }));
  let amp = roughness;

  for (let iter = 0; iter < iterations; iter++) {
    const next: MapPoint[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push(a);

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 6) continue;

      const nx = -dy / len;
      const ny = dx / len;
      const offset = (rng() - 0.5) * 2 * amp * Math.min(1, len / 42);
      next.push({
        x: Number(((a.x + b.x) * 0.5 + nx * offset).toFixed(1)),
        y: Number(((a.y + b.y) * 0.5 + ny * offset).toFixed(1)),
      });
    }
    pts = next;
    amp *= 0.54;
  }
  return pts;
}

/** Scale a polygon outward/inward from its centroid to generate ocean bathymetry contours */
export function expandPolygonFromCentroid(
  poly: readonly MapPoint[],
  marginPx: number,
): MapPoint[] {
  if (poly.length === 0) return [];
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    cx += p.x;
    cy += p.y;
  }
  cx /= poly.length;
  cy /= poly.length;

  return poly.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy) || 1;
    return {
      x: Number((p.x + (dx / dist) * marginPx).toFixed(1)),
      y: Number((p.y + (dy / dist) * marginPx).toFixed(1)),
    };
  });
}

/** Convert polygon points into a smooth SVG quadratic/closed path string */
export function pointsToSmoothSvgPath(points: readonly MapPoint[], closed = true): string {
  if (points.length < 2) return '';
  if (!closed) {
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
      const xc = ((points[i].x + points[i + 1].x) * 0.5).toFixed(1);
      const yc = ((points[i].y + points[i + 1].y) * 0.5).toFixed(1);
      d += ` Q ${points[i].x} ${points[i].y}, ${xc} ${yc}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }

  const n = points.length;
  const startX = ((points[n - 1].x + points[0].x) * 0.5).toFixed(1);
  const startY = ((points[n - 1].y + points[0].y) * 0.5).toFixed(1);
  let d = `M ${startX} ${startY}`;
  for (let i = 0; i < n; i++) {
    const curr = points[i];
    const next = points[(i + 1) % n];
    const mx = ((curr.x + next.x) * 0.5).toFixed(1);
    const my = ((curr.y + next.y) * 0.5).toFixed(1);
    d += ` Q ${curr.x} ${curr.y}, ${mx} ${my}`;
  }
  return `${d} Z`;
}

/** Point-in-polygon ray casting for live coordinate cell inspection */
export function pointInPolygon(x: number, y: number, poly: readonly MapPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Distance & Canonical Travel-Time Ruler between two points on Aenara.
 * Converts map units to km, canonical Blocks (0.45m), foot days (~28 km/day),
 * and carriage days (~34 km/day, matching ~1 month across Campo das Flores-Mortas).
 */
export function measureAtlasDistance(a: MapPoint, b: MapPoint): AtlasDistanceMeasurement {
  const pixelDist = Number(Math.hypot(b.x - a.x, b.y - a.y).toFixed(1));
  const km = Math.round(pixelDist * KM_PER_ATLAS_UNIT);
  const blocks = Math.round((km * 1000) / 0.45);
  const footDays = Math.max(1, Math.round(km / 28));
  const carriageDays = Math.max(1, Math.round(km / 34));
  const months = carriageDays >= 26 ? ` (~${(carriageDays / 30).toFixed(1)} mês)` : '';
  return {
    pixelDist,
    km,
    blocks,
    footDays,
    carriageDays,
    summary: `${km} km · ~${carriageDays}d carruagem${months} / ${footDays}d a pé`,
  };
}

/**
 * CORRECTION 2 & 4: Authentic continental silhouette for Insula Terrena
 * - NW Mountainous Peninsula of Ziragot (jutting NW with deep Western Bay below)
 * - Northern Frozen Shield of Borineya with NE Cape Nakrov facing Mar Estrelado
 * - Jagged Rocky East Coast of Ganda Grabê facing Fossa de Aleaxtis
 * - Deep East-Central Gulf pinching the neck of the Remote Far-SE Lacamatrias Peninsula
 * - Warm SW Coast of Sunavesta opening onto Mares D'Luma bay
 * - Sweeping Southern Embayment cradling the Mar Negro along Draktã's coast
 */
const INSULA_BASE_COAST: MapPoint[] = [
  // NW Peninsula of Ziragot
  { x: 92, y: 186 },
  { x: 128, y: 156 },
  { x: 182, y: 158 },
  { x: 222, y: 184 },
  // Northern Boreal Bay & Borineya Shield
  { x: 266, y: 146 },
  { x: 334, y: 124 },
  { x: 416, y: 118 },
  { x: 498, y: 128 },
  // NE Cape Nakrov (facing Mar Estrelado & Sunacra)
  { x: 564, y: 158 },
  { x: 572, y: 196 },
  { x: 618, y: 226 },
  // Rocky East Coast of Ganda Grabê
  { x: 702, y: 238 },
  { x: 774, y: 256 },
  { x: 794, y: 296 },
  { x: 760, y: 334 },
  // Narrow Isthmus & Eastern Cordillera pinch toward Remote SE Lacamatrias Peninsula
  { x: 734, y: 362 },
  { x: 806, y: 382 },
  { x: 886, y: 406 },
  { x: 924, y: 454 },
  { x: 884, y: 504 },
  { x: 808, y: 516 },
  { x: 742, y: 486 },
  // Interior Gulf of Mar Negro & Draktã Southern Coast
  { x: 696, y: 446 },
  { x: 636, y: 462 },
  { x: 586, y: 472 },
  { x: 518, y: 466 },
  { x: 456, y: 472 },
  { x: 394, y: 458 },
  // Bay of Mares D'Luma (SE of Sunavesta)
  { x: 344, y: 414 },
  { x: 288, y: 410 },
  { x: 242, y: 432 },
  // Warm SW Coast of Sunavesta
  { x: 174, y: 422 },
  { x: 124, y: 382 },
  { x: 108, y: 326 },
  { x: 132, y: 286 },
  // Deep Western Bay separating Sunavesta from Ziragot Peninsula
  { x: 186, y: 264 },
  { x: 148, y: 242 },
  { x: 104, y: 224 },
];

/**
 * CORRECTION 1: Continente Sunacra across the North & dipping South in the Northeast
 * so its glacial coast directly faces Borineya across the Mar Estrelado strait.
 */
const SUNACRA_BASE_COAST: MapPoint[] = [
  { x: 4, y: 4 },
  { x: 996, y: 4 },
  { x: 994, y: 122 },
  { x: 928, y: 112 },
  { x: 856, y: 126 },
  { x: 786, y: 98 },
  { x: 724, y: 106 },
  { x: 656, y: 82 },
  { x: 582, y: 90 },
  { x: 504, y: 74 },
  { x: 420, y: 84 },
  { x: 332, y: 66 },
  { x: 242, y: 82 },
  { x: 154, y: 64 },
  { x: 74, y: 78 },
  { x: 8, y: 60 },
];

/** Gelo Vibrante frontier hugging Sunacra's southern & NE rim bordering Mar Estrelado */
const GELO_VIBRANTE_BASE: MapPoint[] = [
  { x: 452, y: 74 },
  { x: 544, y: 82 },
  { x: 632, y: 78 },
  { x: 726, y: 98 },
  { x: 822, y: 112 },
  { x: 936, y: 108 },
  { x: 986, y: 124 },
  { x: 980, y: 146 },
  { x: 888, y: 138 },
  { x: 788, y: 126 },
  { x: 696, y: 118 },
  { x: 602, y: 108 },
  { x: 508, y: 98 },
  { x: 446, y: 90 },
];

const SUNACRA_ICEBERG_BASES: MapPoint[][] = [
  [
    { x: 168, y: 86 },
    { x: 194, y: 82 },
    { x: 198, y: 94 },
    { x: 172, y: 96 },
  ],
  [
    { x: 364, y: 84 },
    { x: 390, y: 80 },
    { x: 396, y: 92 },
    { x: 370, y: 94 },
  ],
  [
    { x: 758, y: 118 },
    { x: 784, y: 114 },
    { x: 790, y: 126 },
    { x: 764, y: 128 },
  ],
  [
    { x: 874, y: 132 },
    { x: 902, y: 128 },
    { x: 906, y: 140 },
    { x: 878, y: 142 },
  ],
];

/**
 * CORRECTION 1: Mar Estrelado (Sem Fundo · Escala 5.0)
 * Positioned directly in the North/Northeast strait separating Borineya's coast
 * from Continente Sunacra & the Gelo Vibrante frontier.
 */
const MAR_ESTRELADO_POLY: MapPoint[] = [
  { x: 468, y: 82 },
  { x: 618, y: 88 },
  { x: 742, y: 106 },
  { x: 876, y: 122 },
  { x: 986, y: 134 },
  { x: 988, y: 230 },
  { x: 842, y: 236 },
  { x: 710, y: 228 },
  { x: 590, y: 210 },
  { x: 556, y: 162 },
  { x: 492, y: 128 },
];

/** Mares D'Luma turquoise archipelago & floating-stone islets SE of Sunavesta */
const MARES_DLUMA_BASE_ISLANDS: MapPoint[][] = [
  [
    { x: 274, y: 424 },
    { x: 318, y: 420 },
    { x: 332, y: 444 },
    { x: 304, y: 460 },
    { x: 268, y: 448 },
  ],
  [
    { x: 336, y: 448 },
    { x: 364, y: 446 },
    { x: 370, y: 468 },
    { x: 342, y: 472 },
  ],
  [
    { x: 238, y: 454 },
    { x: 264, y: 452 },
    { x: 268, y: 472 },
    { x: 242, y: 474 },
  ],
];

/**
 * CORRECTION 5: Visible southern destination coastline across the Mar Negro
 * (Livro 4 naval crossing destination of Samira, Atchia, Hysolde & Osena).
 */
const MAR_NEGRO_SOUTH_BASE_COAST: MapPoint[] = [
  { x: 214, y: 598 },
  { x: 238, y: 564 },
  { x: 306, y: 552 },
  { x: 382, y: 562 },
  { x: 458, y: 548 },
  { x: 542, y: 556 },
  { x: 626, y: 544 },
  { x: 714, y: 554 },
  { x: 786, y: 568 },
  { x: 822, y: 598 },
];

/**
 * Generates the complete, geographically coherent Atlas of Aenara (v6.2).
 */
export function generateAenaraAtlas(seed = 26204): AenaraAtlasData {
  const insulaCoast = fractalizePolygon(INSULA_BASE_COAST, 3, 10.5, seed + 11);
  const insulaShallowShelf = expandPolygonFromCentroid(insulaCoast, 10);
  const insulaMidShelf = expandPolygonFromCentroid(insulaCoast, 22);
  const insulaDeepShelf = expandPolygonFromCentroid(insulaCoast, 36);

  const sunacraCoast = fractalizePolygon(SUNACRA_BASE_COAST, 2, 7.5, seed + 29);
  const sunacraShelf = expandPolygonFromCentroid(sunacraCoast, 11);
  const geloVibranteBand = fractalizePolygon(GELO_VIBRANTE_BASE, 2, 5.0, seed + 41);
  const sunacraIcebergs = SUNACRA_ICEBERG_BASES.map((ib, idx) =>
    fractalizePolygon(ib, 1, 2.5, seed + 50 + idx * 13),
  );

  const maresDlumaIslands = MARES_DLUMA_BASE_ISLANDS.map((isl, idx) =>
    fractalizePolygon(isl, 2, 3.5, seed + 70 + idx * 17),
  );

  const marNegroSouthCoast = fractalizePolygon(MAR_NEGRO_SOUTH_BASE_COAST, 2, 6.5, seed + 88);
  const marNegroSouthShelf = expandPolygonFromCentroid(marNegroSouthCoast, 10);

  // Hypsometric elevation contour rings matching the natural mountain borders
  const elevationBands: AenaraElevationBand[] = [
    // Cordilheira Boreal (shields Frozen Borineya to the south)
    {
      id: 'elev_cordilheira_boreal',
      level: 2,
      polygon: fractalizePolygon(
        [
          { x: 248, y: 184 },
          { x: 392, y: 176 },
          { x: 546, y: 186 },
          { x: 556, y: 224 },
          { x: 404, y: 220 },
          { x: 256, y: 218 },
        ],
        2,
        8,
        seed + 201,
      ),
    },
    {
      id: 'elev_alpine_boreal',
      level: 3,
      polygon: fractalizePolygon(
        [
          { x: 278, y: 192 },
          { x: 408, y: 186 },
          { x: 522, y: 194 },
          { x: 514, y: 212 },
          { x: 398, y: 210 },
          { x: 282, y: 208 },
        ],
        2,
        5.5,
        seed + 205,
      ),
    },
    // Picos de Ziragot (NW Mountainous Peninsula)
    {
      id: 'elev_ziragot_ridge',
      level: 2,
      polygon: fractalizePolygon(
        [
          { x: 118, y: 176 },
          { x: 204, y: 182 },
          { x: 234, y: 248 },
          { x: 172, y: 252 },
          { x: 114, y: 216 },
        ],
        2,
        7,
        seed + 209,
      ),
    },
    // Planalto Central de Yavanna
    {
      id: 'elev_plateau_yavanna',
      level: 1,
      polygon: fractalizePolygon(
        [
          { x: 344, y: 242 },
          { x: 584, y: 244 },
          { x: 616, y: 318 },
          { x: 526, y: 336 },
          { x: 356, y: 326 },
        ],
        2,
        9,
        seed + 211,
      ),
    },
    // Cordilheira Oriental Intransponível (Onibaba & Barreira de Lacamatrias)
    {
      id: 'elev_cordilheira_oriental',
      level: 2,
      polygon: fractalizePolygon(
        [
          { x: 604, y: 326 },
          { x: 706, y: 338 },
          { x: 774, y: 416 },
          { x: 742, y: 468 },
          { x: 642, y: 438 },
          { x: 598, y: 382 },
        ],
        2,
        8,
        seed + 219,
      ),
    },
    {
      id: 'elev_peaks_onibaba_wall',
      level: 3,
      polygon: fractalizePolygon(
        [
          { x: 626, y: 344 },
          { x: 702, y: 364 },
          { x: 748, y: 432 },
          { x: 716, y: 454 },
          { x: 648, y: 418 },
          { x: 622, y: 374 },
        ],
        2,
        5.5,
        seed + 225,
      ),
    },
    // Colinas quentes de Sunavesta
    {
      id: 'elev_hills_sunavesta',
      level: 1,
      polygon: fractalizePolygon(
        [
          { x: 138, y: 292 },
          { x: 274, y: 298 },
          { x: 288, y: 388 },
          { x: 174, y: 404 },
          { x: 124, y: 344 },
        ],
        2,
        8,
        seed + 233,
      ),
    },
  ];

  // Organic fractalized political territories bounded by mountain chains, rivers, and coasts
  const rawStates: (Omit<AenaraStateTerritory, 'polygon'> & { rawPoly: MapPoint[] })[] = [
    {
      id: 'state_imperio_norte',
      nodeId: 'imperio_norte',
      name: 'Borineya (Império Kalistrov)',
      shortLabel: 'BORINEYA (IMPÉRIO KALISTROV)',
      ruler: 'Dario Brando & Iviniki Kalistrov',
      dangerScale: 1.4,
      politicalFill: 'rgba(148, 34, 42, 0.44)',
      politicalStroke: '#f0867d',
      parchmentFill: 'rgba(154, 72, 58, 0.24)',
      biomePrimary: 'Tundra Boreal & Cordilheira Norte',
      rawPoly: [
        { x: 232, y: 172 },
        { x: 288, y: 126 },
        { x: 418, y: 112 },
        { x: 544, y: 134 },
        { x: 580, y: 172 },
        { x: 558, y: 212 },
        { x: 444, y: 204 },
        { x: 332, y: 208 },
        { x: 244, y: 210 },
      ],
      labelPos: { x: 406, y: 144 },
      labelAngle: -1,
      capitalPos: { x: 438, y: 164 },
      crestPos: { x: 312, y: 162 },
      crestSymbol: 'crown',
      crestColor: '#e06c64',
      populationLabel: 'Norte Gelado · Militarização Extrema',
    },
    {
      id: 'state_ziragot',
      nodeId: 'ziragot',
      name: 'Reino de Ziragot',
      shortLabel: 'REINO DE ZIRAGOT',
      ruler: 'Casa Herculé (Vicent Herculé)',
      dangerScale: 1.1,
      politicalFill: 'rgba(37, 99, 178, 0.42)',
      politicalStroke: '#60a5fa',
      parchmentFill: 'rgba(72, 108, 152, 0.22)',
      biomePrimary: 'Península Montanhosa & Fiordes do Noroeste',
      rawPoly: [
        { x: 82, y: 184 },
        { x: 146, y: 146 },
        { x: 228, y: 162 },
        { x: 248, y: 214 },
        { x: 240, y: 262 },
        { x: 172, y: 266 },
        { x: 96, y: 232 },
      ],
      labelPos: { x: 158, y: 180 },
      labelAngle: -7,
      capitalPos: { x: 152, y: 202 },
      crestPos: { x: 206, y: 214 },
      crestSymbol: 'shield',
      crestColor: '#60a5fa',
      populationLabel: 'Noroeste · Escola de Esgrima Nobre',
    },
    {
      id: 'state_torres_sangrentas',
      nodeId: 'torres_sangrentas',
      name: 'Ruínas das Torres Sangrentas',
      shortLabel: 'TORRES SANGRENTAS (249)',
      ruler: 'Terra Arrasada da 3ª Guerra do Eclipse',
      dangerScale: 2.0,
      politicalFill: 'rgba(122, 30, 30, 0.42)',
      politicalStroke: '#fb7185',
      parchmentFill: 'rgba(110, 56, 54, 0.24)',
      biomePrimary: 'Cinzas & Fortalezas Carbonizadas',
      rawPoly: [
        { x: 246, y: 208 },
        { x: 374, y: 204 },
        { x: 438, y: 206 },
        { x: 422, y: 256 },
        { x: 344, y: 266 },
        { x: 242, y: 264 },
      ],
      labelPos: { x: 332, y: 222 },
      labelAngle: 0,
      capitalPos: { x: 368, y: 236 },
      crestPos: { x: 288, y: 238 },
      crestSymbol: 'flame',
      crestColor: '#fb7185',
      populationLabel: 'Zona da 3ª Guerra do Eclipse (249)',
    },
    {
      id: 'state_sol_poente',
      nodeId: 'sol_poente',
      name: 'Sunavesta',
      shortLabel: 'SUNAVESTA',
      ruler: 'Casas Boêmias & Vínicas',
      dangerScale: 0.8,
      politicalFill: 'rgba(208, 134, 40, 0.39)',
      politicalStroke: '#f7c36a',
      parchmentFill: 'rgba(196, 146, 74, 0.22)',
      biomePrimary: 'Bosques Quentes & Floresta do Marx',
      rawPoly: [
        { x: 120, y: 266 },
        { x: 246, y: 262 },
        { x: 332, y: 274 },
        { x: 362, y: 316 },
        { x: 334, y: 368 },
        { x: 346, y: 416 },
        { x: 242, y: 438 },
        { x: 162, y: 428 },
        { x: 102, y: 360 },
        { x: 104, y: 300 },
      ],
      labelPos: { x: 276, y: 320 },
      labelAngle: 4,
      capitalPos: { x: 218, y: 338 },
      crestPos: { x: 286, y: 288 },
      crestSymbol: 'sun',
      crestColor: '#f7c36a',
      populationLabel: 'Sudoeste Quente · 87% Feminina',
    },
    {
      id: 'state_yavanna',
      nodeId: 'yavanna',
      name: 'Reino Yavanna',
      shortLabel: 'REINO YAVANNA',
      ruler: 'Rainha de Yavanna',
      dangerScale: 0.9,
      politicalFill: 'rgba(58, 128, 122, 0.39)',
      politicalStroke: '#6ee7b7',
      parchmentFill: 'rgba(108, 142, 102, 0.22)',
      biomePrimary: 'Planalto Central & Mata da Árvore Kairo',
      rawPoly: [
        { x: 422, y: 206 },
        { x: 564, y: 208 },
        { x: 632, y: 230 },
        { x: 626, y: 326 },
        { x: 534, y: 338 },
        { x: 432, y: 326 },
        { x: 356, y: 322 },
        { x: 332, y: 274 },
      ],
      labelPos: { x: 506, y: 256 },
      labelAngle: -1,
      capitalPos: { x: 468, y: 286 },
      crestPos: { x: 404, y: 298 },
      crestSymbol: 'tower',
      crestColor: '#6ee7b7',
      populationLabel: 'Planalto Central · Muralha Leste',
    },
    {
      id: 'state_garratlantis',
      nodeId: 'garratlantis',
      name: 'Ganda Grabê & Aleaxtis',
      shortLabel: 'GANDA GRABÊ',
      ruler: 'Príncipe Cronpa (Homens-Ursos)',
      dangerScale: 1.5,
      politicalFill: 'rgba(18, 138, 132, 0.39)',
      politicalStroke: '#2dd4bf',
      parchmentFill: 'rgba(72, 132, 134, 0.22)',
      biomePrimary: 'Litoral Rochoso Leste & Fiordes Sahuagins',
      rawPoly: [
        { x: 624, y: 224 },
        { x: 778, y: 248 },
        { x: 804, y: 302 },
        { x: 758, y: 354 },
        { x: 668, y: 346 },
        { x: 622, y: 324 },
      ],
      labelPos: { x: 702, y: 266 },
      labelAngle: 6,
      capitalPos: { x: 726, y: 292 },
      crestPos: { x: 658, y: 278 },
      crestSymbol: 'anchor',
      crestColor: '#2dd4bf',
      populationLabel: 'Litoral Rochoso Leste',
    },
    {
      id: 'state_drakoria',
      nodeId: 'drakoria',
      name: 'Reino de Draktã',
      shortLabel: 'REINO DE DRAKTÃ',
      ruler: 'Rainha Kayda & Príncipe Fredd',
      dangerScale: 1.2,
      politicalFill: 'rgba(114, 52, 158, 0.39)',
      politicalStroke: '#c084fc',
      parchmentFill: 'rgba(132, 92, 138, 0.22)',
      biomePrimary: 'Campo das Flores-Mortas & Costa da Krakena',
      rawPoly: [
        { x: 356, y: 322 },
        { x: 534, y: 338 },
        { x: 616, y: 328 },
        { x: 624, y: 392 },
        { x: 670, y: 454 },
        { x: 580, y: 482 },
        { x: 454, y: 480 },
        { x: 382, y: 460 },
        { x: 346, y: 416 },
        { x: 334, y: 368 },
      ],
      labelPos: { x: 496, y: 398 },
      labelAngle: -1,
      capitalPos: { x: 526, y: 432 },
      crestPos: { x: 572, y: 398 },
      crestSymbol: 'dragon',
      crestColor: '#c084fc',
      populationLabel: '1 Mês por Flores-Mortas · Roi Casta',
    },
    {
      id: 'state_onibaba',
      nodeId: 'onibaba_lacamatrias',
      name: 'Vale de Onibaba & Península de Lacamatrias',
      shortLabel: 'LACAMATRIAS & SARTRYRIE',
      ruler: 'Isolado por Cordilheira Intransponível',
      dangerScale: 2.3,
      politicalFill: 'rgba(138, 36, 102, 0.42)',
      politicalStroke: '#f0abfc',
      parchmentFill: 'rgba(138, 76, 86, 0.25)',
      biomePrimary: 'Cordilheira de Onibaba & Península Isolada (140 Espécies)',
      rawPoly: [
        { x: 614, y: 328 },
        { x: 742, y: 352 },
        { x: 896, y: 398 },
        { x: 932, y: 456 },
        { x: 884, y: 516 },
        { x: 794, y: 524 },
        { x: 726, y: 486 },
        { x: 664, y: 442 },
        { x: 618, y: 388 },
      ],
      labelPos: { x: 830, y: 496 },
      labelAngle: -4,
      capitalPos: { x: 816, y: 446 },
      crestPos: { x: 758, y: 458 },
      crestSymbol: 'blade',
      crestColor: '#f0abfc',
      populationLabel: 'Península Remota · 140 Espécies',
    },
    {
      id: 'state_mares_dluma',
      nodeId: 'mares_dluma',
      name: "Mares D'Luma",
      shortLabel: "MARES D'LUMA",
      ruler: 'Linhagens dos Íluns (Ágara)',
      dangerScale: 1.8,
      politicalFill: 'rgba(14, 144, 198, 0.34)',
      politicalStroke: '#38bdf8',
      parchmentFill: 'rgba(54, 134, 158, 0.2)',
      biomePrimary: 'Baía Cristalina & Pedras Flutuantes',
      rawPoly: [
        { x: 230, y: 412 },
        { x: 374, y: 418 },
        { x: 378, y: 484 },
        { x: 228, y: 480 },
      ],
      labelPos: { x: 304, y: 486 },
      labelAngle: 1,
      capitalPos: { x: 300, y: 438 },
      crestPos: { x: 248, y: 436 },
      crestSymbol: 'wave',
      crestColor: '#38bdf8',
      populationLabel: 'Sudeste de Sunavesta · Íluns',
    },
  ];

  const states: AenaraStateTerritory[] = rawStates.map((st, idx) => {
    const { rawPoly, ...rest } = st;
    return {
      ...rest,
      polygon:
        st.id === 'state_mares_dluma'
          ? rawPoly
          : fractalizePolygon(rawPoly, 2, 6.5, seed + 300 + idx * 31),
    };
  });

  /**
   * CORRECTION 2: Physically coherent rivers.
   * EVERY river originates in an interior mountain chain (highland/alpine) and
   * flows strictly downhill to a coastal bay/delta. NEVER ocean-to-ocean!
   */
  const rivers: AenaraRiver[] = [
    {
      id: 'rio_yavanna',
      name: 'Rio das Cinzas de Yavanna',
      width: 2.6,
      points: [
        { x: 462, y: 204 }, // Nascente na Cordilheira Boreal
        { x: 492, y: 232 },
        { x: 476, y: 266 },
        { x: 516, y: 304 },
        { x: 504, y: 348 },
        { x: 548, y: 386 },
        { x: 542, y: 426 },
        { x: 582, y: 466 }, // Foz em delta no Mar Negro
      ],
      deltas: [
        [
          { x: 556, y: 440 },
          { x: 562, y: 468 },
        ],
        [
          { x: 568, y: 448 },
          { x: 598, y: 468 },
        ],
      ],
    },
    {
      id: 'rio_sol_poente',
      name: 'Rio Âmbar de Sunavesta',
      width: 2.3,
      points: [
        { x: 216, y: 248 }, // Nascente nos Picos de Ziragot
        { x: 240, y: 280 },
        { x: 214, y: 314 },
        { x: 242, y: 352 },
        { x: 222, y: 388 },
        { x: 244, y: 428 }, // Foz na Baía de Mares D'Luma
      ],
      deltas: [
        [
          { x: 232, y: 404 },
          { x: 222, y: 426 },
        ],
      ],
    },
    {
      id: 'rio_drakoria',
      name: 'Rio das Flores-Mortas',
      width: 2.1,
      points: [
        { x: 388, y: 292 }, // Nascente no Planalto Central
        { x: 422, y: 322 },
        { x: 398, y: 362 },
        { x: 444, y: 396 },
        { x: 432, y: 432 },
        { x: 462, y: 466 }, // Foz em delta no Mar Negro
      ],
      deltas: [
        [
          { x: 444, y: 444 },
          { x: 440, y: 468 },
        ],
        [
          { x: 454, y: 448 },
          { x: 478, y: 468 },
        ],
      ],
    },
    {
      id: 'rio_garratlantis',
      name: 'Rio Gelo-Salmão',
      width: 2.0,
      points: [
        { x: 534, y: 210 }, // Nascente no Esporão Leste da Cordilheira Boreal
        { x: 584, y: 228 },
        { x: 618, y: 256 },
        { x: 672, y: 254 },
        { x: 716, y: 284 },
        { x: 766, y: 298 }, // Foz nos Fiordes de Ganda Grabê
      ],
      deltas: [
        [
          { x: 736, y: 290 },
          { x: 764, y: 282 },
        ],
      ],
    },
  ];

  // Exact bite rupture coordinates of Ponte-Muralha Nakrov mid-strait over Mar Estrelado
  const nakrovBitePos: MapPoint = { x: 662, y: 126 };

  const routes: AenaraRoute[] = [
    {
      id: 'rota_campos_floridos',
      name: 'Travessia do Campo das Flores-Mortas (1 Mês)',
      kind: 'road',
      travelTime: '1 mês de carruagem (Yavanna ➔ Draktã)',
      points: [
        { x: 468, y: 286 },
        { x: 458, y: 342 },
        { x: 472, y: 394 },
        { x: 526, y: 432 },
      ],
    },
    {
      id: 'rota_muralha_leste',
      name: 'Estrada Real (Sunavesta ➔ Yavanna ➔ Ganda Grabê)',
      kind: 'road',
      travelTime: '8 dias a cavalo',
      points: [
        { x: 218, y: 338 },
        { x: 336, y: 312 },
        { x: 468, y: 286 },
        { x: 568, y: 274 },
        { x: 726, y: 292 },
      ],
    },
    {
      id: 'rota_ziragot',
      name: 'Passo Montanhoso de Ziragot',
      kind: 'road',
      travelTime: '5 dias pelas montanhas',
      points: [
        { x: 152, y: 202 },
        { x: 196, y: 256 },
        { x: 218, y: 338 },
      ],
    },
    {
      id: 'rota_norte_imperial',
      name: 'Marcha do Império & Torres Sangrentas',
      kind: 'road',
      travelTime: '9 dias em marcha',
      points: [
        { x: 438, y: 164 },
        { x: 404, y: 206 },
        { x: 368, y: 236 },
        { x: 452, y: 244 },
        { x: 468, y: 286 },
      ],
    },
    {
      id: 'rota_roi_casta',
      name: 'Estrada de Roi Casta & Sunavesta',
      kind: 'road',
      travelTime: '4 dias a oeste de Draktã',
      points: [
        { x: 526, y: 432 },
        { x: 424, y: 436 },
        { x: 300, y: 438 },
      ],
    },
    // CORRECTION 1: Ponte-Muralha Nakrov leaves NE Borineya aiming directly across Mar Estrelado toward Sunacra
    {
      id: 'ponte_nakrov_span',
      name: 'Ponte-Muralha Nakrov (Rumo a Sunacra — Rompida pela Mordida)',
      kind: 'bridge',
      travelTime: '1h a NE de Borineya · Mordida Abissal',
      points: [
        { x: 556, y: 168 },
        { x: 610, y: 147 },
        nakrovBitePos,
      ],
    },
    // Ghost dotted projection showing the original unfinished alignment toward Continente Sunacra
    {
      id: 'ponte_nakrov_projected',
      name: 'Alinhamento Interrompido Rumo a Sunacra',
      kind: 'bridge_projected',
      travelTime: 'Trecho destruído sobre o Mar Estrelado',
      points: [
        { x: 676, y: 120 },
        { x: 726, y: 98 },
      ],
    },
    // CORRECTION 5: Book 4 real ship crossing across the Mar Negro to the visible Southern Destination Coast!
    {
      id: 'rota_mar_negro',
      name: 'Travessia Naval do Livro 4 (Samira, Atchia, Hysolde & Osena)',
      kind: 'sea',
      travelTime: 'Travessia de navio pelo Mar Negro',
      points: [
        { x: 526, y: 464 },
        { x: 514, y: 504 },
        { x: 524, y: 536 },
        { x: 538, y: 558 },
      ],
    },
    {
      id: 'rota_dluma_mar_negro',
      name: 'Rota Costeira (Mares D\'Luma ➔ Mar Negro)',
      kind: 'sea',
      travelTime: 'Escala costeira',
      points: [
        { x: 300, y: 446 },
        { x: 382, y: 498 },
        { x: 514, y: 504 },
      ],
    },
    {
      id: 'rota_sahuagin',
      name: 'Incursão Sahuagin da Fossa de Aleaxtis',
      kind: 'sea',
      travelTime: 'Ataque costeiro',
      points: [
        { x: 864, y: 304 },
        { x: 804, y: 298 },
        { x: 726, y: 292 },
      ],
    },
  ];

  // Hand-curated relief clusters forming natural mountain borders, alpine ranges, woods & isolated passes
  const relief: AenaraReliefFeature[] = [
    // Continente Sunacra Glaciers
    { id: 'gl1', kind: 'glacier', x: 96, y: 54, scale: 0.92 },
    { id: 'gl2', kind: 'glacier', x: 224, y: 58, scale: 1.04 },
    { id: 'gl3', kind: 'glacier', x: 368, y: 52, scale: 0.95 },
    { id: 'gl4', kind: 'glacier', x: 526, y: 56, scale: 1.04 },
    { id: 'gl5', kind: 'glacier', x: 688, y: 66, scale: 1.05 },
    { id: 'gl6', kind: 'glacier', x: 842, y: 84, scale: 1.05 },
    { id: 'gl7', kind: 'glacier', x: 944, y: 88, scale: 0.96 },

    // Cordilheira Boreal (Great Mountain Chain protecting Borineya to the South)
    { id: 'mt_n1', kind: 'peak', x: 274, y: 198, scale: 1.12 },
    { id: 'mt_n2', kind: 'mountain', x: 312, y: 196, scale: 1.02 },
    { id: 'mt_n3', kind: 'peak', x: 356, y: 194, scale: 1.18 },
    { id: 'mt_n4', kind: 'mountain', x: 404, y: 196, scale: 1.0 },
    { id: 'mt_n5', kind: 'peak', x: 452, y: 196, scale: 1.18 },
    { id: 'mt_n6', kind: 'mountain', x: 496, y: 198, scale: 1.05 },
    { id: 'mt_n7', kind: 'peak', x: 534, y: 204, scale: 1.1 },
    { id: 'pn_n1', kind: 'pine', x: 350, y: 158, scale: 0.9 },
    { id: 'pn_n2', kind: 'pine', x: 504, y: 162, scale: 0.9 },

    // Picos de Ziragot (NW Mountainous Peninsula)
    { id: 'mt_z1', kind: 'peak', x: 126, y: 206, scale: 1.02 },
    { id: 'mt_z2', kind: 'mountain', x: 178, y: 234, scale: 1.0 },
    { id: 'mt_z3', kind: 'peak', x: 214, y: 244, scale: 1.08 },
    { id: 'pn_z1', kind: 'pine', x: 186, y: 182, scale: 0.88 },

    // Scorched Warzone of the 3rd War of the Eclipse (Torres Sangrentas)
    { id: 'ash_1', kind: 'ruin_ash', x: 334, y: 242, scale: 1.0 },
    { id: 'ash_2', kind: 'ruin_ash', x: 392, y: 246, scale: 0.88 },

    // Central Plateau Hills & Woods (Yavanna, Kairo, Campo das Flores-Mortas)
    { id: 'hl1', kind: 'hill', x: 392, y: 294, scale: 0.95 },
    { id: 'hl2', kind: 'hill', x: 402, y: 368, scale: 1.0 },
    { id: 'hl3', kind: 'hill', x: 512, y: 376, scale: 0.95 },
    { id: 'fr4', kind: 'forest', x: 534, y: 266, scale: 1.08 },
    { id: 'fr5', kind: 'forest', x: 594, y: 288, scale: 1.02 },
    { id: 'fr6', kind: 'pine', x: 626, y: 254, scale: 0.92 },

    // CORRECTION 4: Impassable Eastern Cordillera sealing Vale de Onibaba & Lacamatrias Peninsula!
    { id: 'mt_o1', kind: 'peak', x: 632, y: 344, scale: 1.18 },
    { id: 'mt_o2', kind: 'peak', x: 676, y: 348, scale: 1.22 },
    { id: 'mt_o3', kind: 'mountain', x: 622, y: 382, scale: 1.1 },
    { id: 'mt_o4', kind: 'peak', x: 716, y: 374, scale: 1.24 },
    { id: 'mt_o5', kind: 'peak', x: 688, y: 414, scale: 1.22 },
    { id: 'mt_o6', kind: 'peak', x: 734, y: 416, scale: 1.26 },
    { id: 'mt_o7', kind: 'mountain', x: 758, y: 446, scale: 1.12 },
    { id: 'mt_o8', kind: 'peak', x: 722, y: 454, scale: 1.14 },
    // Wild hidden forests of Sartryrie inside the isolated SE peninsula
    { id: 'fr_s1', kind: 'forest', x: 844, y: 422, scale: 0.96 },
    { id: 'fr_s2', kind: 'pine', x: 882, y: 458, scale: 0.92 },

    // Warm Southwest Forests of Sunavesta, Rosewood & Marx
    { id: 'fr1', kind: 'forest', x: 162, y: 306, scale: 1.08 },
    { id: 'fr2', kind: 'forest', x: 152, y: 368, scale: 1.05 },
    { id: 'fr3', kind: 'forest', x: 268, y: 368, scale: 0.98 },
    { id: 'sw1', kind: 'swamp', x: 196, y: 406, scale: 0.92 },

    // Rocky Coast of Ganda Grabê
    { id: 'mt_g1', kind: 'mountain', x: 704, y: 262, scale: 0.88 },
    { id: 'sw2', kind: 'swamp', x: 744, y: 320, scale: 0.9 },

    // Crushed Coliseum Crater of Torre de Roi Casta (West of Draktã)
    { id: 'cr1', kind: 'crater', x: 406, y: 436, scale: 1.08 },

    // Floating Rocks of Mares D'Luma (SE of Sunavesta)
    { id: 'fl1', kind: 'floating_rock', x: 282, y: 430, scale: 1.0 },
    { id: 'fl2', kind: 'floating_rock', x: 332, y: 456, scale: 0.86 },

    // Coastal Hills on the Southern Destination Shore across the Mar Negro (Book 4)
    { id: 'hl_s1', kind: 'hill', x: 348, y: 576, scale: 0.92 },
    { id: 'hl_s2', kind: 'hill', x: 646, y: 570, scale: 0.95 },
    { id: 'fr_s3', kind: 'forest', x: 448, y: 578, scale: 0.9 },
  ];

  // All 12 canonical clickable MAP_NODES + secondary canon landmarks
  const settlements: AenaraSettlement[] = [
    {
      id: 'imperio_norte',
      nodeId: 'imperio_norte',
      name: 'Borineya (Império Kalistrov)',
      subtitle: 'Norte Gelado · Protegida pela Cordilheira Boreal',
      kind: 'capital',
      x: 438,
      y: 164,
      dangerScale: 1.4,
      color: '#e06c64',
      primary: true,
    },
    {
      id: 'nakrov',
      nodeId: 'nakrov',
      name: 'Ponte-Muralha Nakrov',
      subtitle: 'Sobre o Mar Estrelado rumo a Sunacra · Rompida',
      kind: 'abyss',
      x: 616,
      y: 145,
      dangerScale: 5.0,
      color: '#fb7185',
      primary: true,
    },
    {
      id: 'ziragot',
      nodeId: 'ziragot',
      name: 'Reino de Ziragot',
      subtitle: 'Península Montanhosa NW · Casa Herculé',
      kind: 'capital',
      x: 152,
      y: 202,
      dangerScale: 1.1,
      color: '#60a5fa',
      primary: true,
    },
    {
      id: 'torres_sangrentas',
      nodeId: 'torres_sangrentas',
      name: 'Ruínas das Torres Sangrentas',
      subtitle: 'Palco da 3ª Guerra do Eclipse (249)',
      kind: 'ruin',
      x: 338,
      y: 236,
      dangerScale: 2.0,
      color: '#fb7185',
      primary: true,
    },
    {
      id: 'yavanna',
      nodeId: 'yavanna',
      name: 'Reino Yavanna',
      subtitle: 'Planalto Central · Muralha Leste',
      kind: 'capital',
      x: 468,
      y: 286,
      dangerScale: 0.9,
      color: '#e5c07b',
      primary: true,
    },
    {
      id: 'kairo',
      nodeId: 'kairo',
      name: 'Árvore Kairo',
      subtitle: 'Mata a 2 Dias de Yavanna (Gehenna)',
      kind: 'monument',
      x: 568,
      y: 274,
      dangerScale: 3.8,
      color: '#4ade80',
      primary: true,
    },
    {
      id: 'campo_flores_mortas',
      nodeId: 'campo_flores_mortas',
      name: 'Campo das Flores-Mortas',
      subtitle: '1 Mês de Travessia (Yavanna ➔ Draktã)',
      kind: 'ruin',
      x: 462,
      y: 358,
      dangerScale: 2.2,
      color: '#a78bfa',
      primary: true,
    },
    {
      id: 'sol_poente',
      nodeId: 'sol_poente',
      name: 'Sunavesta',
      subtitle: 'Sudoeste Quente · Vínicas & Rosewood',
      kind: 'capital',
      x: 218,
      y: 338,
      dangerScale: 0.8,
      color: '#fde047',
      primary: true,
    },
    {
      id: 'mares_dluma',
      nodeId: 'mares_dluma',
      name: "Mares D'Luma",
      subtitle: 'SE de Sunavesta · Pedras Flutuantes & Íluns',
      kind: 'monument',
      x: 300,
      y: 438,
      dangerScale: 1.8,
      color: '#38bdf8',
      primary: true,
    },
    {
      id: 'drakoria',
      nodeId: 'drakoria',
      name: 'Reino de Draktã',
      subtitle: 'Academia Lacei · Costa do Mar Negro',
      kind: 'capital',
      x: 526,
      y: 432,
      dangerScale: 1.2,
      color: '#c084fc',
      primary: true,
    },
    {
      id: 'garratlantis',
      nodeId: 'garratlantis',
      name: 'Ganda Grabê',
      subtitle: 'Litoral Rochoso Leste · Porto de Cronpa',
      kind: 'capital',
      x: 726,
      y: 292,
      dangerScale: 1.5,
      color: '#2dd4bf',
      primary: true,
    },
    {
      id: 'onibaba_lacamatrias',
      nodeId: 'onibaba_lacamatrias',
      name: 'Lacamatrias (Isolada)',
      subtitle: 'Extremo SE · 140 Espécies Sartryrie',
      kind: 'ruin',
      x: 816,
      y: 446,
      dangerScale: 2.3,
      color: '#f0abfc',
      primary: true,
    },
    // Secondary Canon Landmarks
    {
      id: 'sub_onibaba_valley',
      nodeId: 'onibaba_lacamatrias',
      name: 'Vale de Onibaba (10 km)',
      subtitle: 'Trancado na Cordilheira Oriental',
      kind: 'monument',
      x: 668,
      y: 378,
      dangerScale: 2.5,
      color: '#f0abfc',
      primary: false,
    },
    {
      id: 'sub_emaalov_mansion',
      nodeId: 'onibaba_lacamatrias',
      name: 'Mansão Emaalov & Edyr',
      subtitle: 'Território Oculto de Sartryrie',
      kind: 'town',
      x: 874,
      y: 422,
      dangerScale: 2.6,
      color: '#e879f9',
      primary: false,
    },
    {
      id: 'sub_rosewood',
      nodeId: 'sol_poente',
      name: 'Internato Rosewood',
      subtitle: 'Isolado na Mata · Subterrâneos',
      kind: 'town',
      x: 146,
      y: 308,
      dangerScale: 1.6,
      color: '#f7c36a',
      primary: false,
    },
    {
      id: 'sub_cabana_marx',
      nodeId: 'sol_poente',
      name: 'Cabana do Marx',
      subtitle: '40 min de Sunavesta',
      kind: 'ruin',
      x: 196,
      y: 386,
      dangerScale: 2.5,
      color: '#f59e0b',
      primary: false,
    },
    {
      id: 'sub_vila_cascavel',
      nodeId: 'yavanna',
      name: 'Vila Cascavel',
      subtitle: 'Norte de Yavanna (Fev 251)',
      kind: 'town',
      x: 452,
      y: 244,
      dangerScale: 0.9,
      color: '#cbd7dc',
      primary: false,
    },
    {
      id: 'sub_roi_casta',
      nodeId: 'drakoria',
      name: 'Torre de Roi Casta',
      subtitle: 'Coliseu Esmagado a Oeste de Draktã',
      kind: 'monument',
      x: 406,
      y: 436,
      dangerScale: 3.5,
      color: '#d8b4fe',
      primary: false,
    },
    {
      id: 'sub_gruta_krakena',
      nodeId: 'drakoria',
      name: 'Gruta da Krakena',
      subtitle: 'Costa Submersa de Draktã',
      kind: 'abyss',
      x: 576,
      y: 472,
      dangerScale: 2.8,
      color: '#a855f7',
      primary: false,
    },
    {
      id: 'sub_aleaxtis',
      nodeId: 'garratlantis',
      name: 'Fossa de Aleaxtis',
      subtitle: 'Domínio Sahuagin Leste',
      kind: 'abyss',
      x: 864,
      y: 304,
      dangerScale: 2.6,
      color: '#5eead4',
      primary: false,
    },
    {
      id: 'sub_costa_livro4',
      nodeId: 'drakoria',
      name: 'Costa Meridional (Destino Livro 4)',
      subtitle: 'Rota Naval: Samira, Atchia, Hysolde & Osena',
      kind: 'port',
      x: 538,
      y: 562,
      dangerScale: 2.4,
      color: '#38bdf8',
      primary: false,
    },
  ];

  // Deterministic stars shimmering inside the bottomless Mar Estrelado strait
  const starRng = createSeededRng(seed + 909);
  const starsInAbyss: { x: number; y: number; r: number; opacity: number }[] = [];
  for (let i = 0; i < 96; i++) {
    const sx = 472 + starRng() * 512;
    const sy = 84 + starRng() * 150;
    if (pointInPolygon(sx, sy, MAR_ESTRELADO_POLY)) {
      starsInAbyss.push({
        x: Number(sx.toFixed(1)),
        y: Number(sy.toFixed(1)),
        r: Number((0.7 + starRng() * 1.45).toFixed(2)),
        opacity: Number((0.35 + starRng() * 0.65).toFixed(2)),
      });
    }
  }

  return {
    width: ATLAS_WIDTH,
    height: ATLAS_HEIGHT,
    seed,
    insulaCoast,
    insulaShallowShelf,
    insulaMidShelf,
    insulaDeepShelf,
    sunacraCoast,
    sunacraShelf,
    sunacraIcebergs,
    geloVibranteBand,
    marEstreladoPoly: MAR_ESTRELADO_POLY,
    nakrovBitePos,
    maresDlumaIslands,
    marNegroSouthCoast,
    marNegroSouthShelf,
    elevationBands,
    states,
    rivers,
    routes,
    relief,
    settlements,
    starsInAbyss,
  };
}

/**
 * Samples any (x, y) point on the Atlas canvas and returns its canonical
 * elevation (m), biome, kingdom/sea name, and Cosmic Danger Scale (0.8–5.0).
 */
export function sampleAtlasCell(atlas: AenaraAtlasData, x: number, y: number): AenaraCellSample {
  const cx = Math.max(0, Math.min(atlas.width, x));
  const cy = Math.max(0, Math.min(atlas.height, y));

  if (pointInPolygon(cx, cy, atlas.sunacraCoast)) {
    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: Math.round(940 + Math.sin(cx * 0.04) * 260),
      isLand: true,
      seaName: null,
      biome: 'Gelo Vibrante & Cordilheira Polar',
      realmName: 'Continente Sunacra',
      dangerScale: 5.0,
    };
  }

  if (pointInPolygon(cx, cy, atlas.marNegroSouthCoast)) {
    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: Math.round(140 + Math.sin(cx * 0.03) * 65),
      isLand: true,
      seaName: null,
      biome: 'Costa Além do Mar Negro (Destino Livro 4)',
      realmName: 'Costa Meridional (Livro 4)',
      dangerScale: 2.4,
    };
  }

  const onInsula =
    pointInPolygon(cx, cy, atlas.insulaCoast) ||
    atlas.maresDlumaIslands.some((isl) => pointInPolygon(cx, cy, isl));

  if (onInsula) {
    const matchedState = atlas.states.find((st) => pointInPolygon(cx, cy, st.polygon));
    const ridgeBoost =
      Math.max(0, 1 - Math.hypot(cx - 410, cy - 198) / 145) * 740 +
      Math.max(0, 1 - Math.hypot(cx - 695, cy - 398) / 120) * 680 +
      Math.max(0, 1 - Math.hypot(cx - 172, cy - 220) / 95) * 420;
    const baseElev = 90 + Math.sin(cx * 0.025) * 42 + Math.cos(cy * 0.03) * 32 + ridgeBoost;

    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: Math.max(12, Math.round(baseElev)),
      isLand: true,
      seaName: null,
      biome: matchedState?.biomePrimary ?? 'Terras Interiores da Insula Terrena',
      realmName: matchedState?.name ?? 'Insula Terrena',
      dangerScale: matchedState?.dangerScale ?? 0.8,
    };
  }

  if (pointInPolygon(cx, cy, atlas.marEstreladoPoly)) {
    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: -9999,
      isLand: false,
      seaName: 'Mar Estrelado (Sem Fundo)',
      biome: 'Estreito Abissal Borineya–Sunacra',
      realmName: 'Mar Estrelado',
      dangerScale: 5.0,
    };
  }

  if (cy > 410 && cy < 488 && cx > 225 && cx < 385) {
    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: -135,
      isLand: false,
      seaName: "Mares D'Luma",
      biome: 'Baía Cristalina dos Íluns',
      realmName: "Mares D'Luma",
      dangerScale: 1.8,
    };
  }

  if (cy > 454 && cx > 280 && cx < 790) {
    return {
      x: Math.round(cx),
      y: Math.round(cy),
      elevationMeters: -1880,
      isLand: false,
      seaName: 'Mar Negro (Travessia Livro 4)',
      biome: 'Mar Interior Profundo Meridional',
      realmName: 'Mar Negro',
      dangerScale: 2.2,
    };
  }

  return {
    x: Math.round(cx),
    y: Math.round(cy),
    elevationMeters: -920,
    isLand: false,
    seaName: cx > 700 ? 'Mar Oriental de Aleaxtis' : 'Oceano Ocidental de Aenara',
    biome: 'Plataforma Oceânica',
    realmName: cx > 700 ? 'Águas Sahuagins' : 'Oceano Ocidental',
    dangerScale: cx > 700 ? 2.4 : 1.1,
  };
}

/** Danger scale choropleth color helper */
export function getDangerScaleFill(scale: number): string {
  if (scale >= 4.5) return 'rgba(185, 28, 28, 0.72)';
  if (scale >= 2.0) return 'rgba(194, 65, 12, 0.56)';
  if (scale >= 1.4) return 'rgba(202, 138, 4, 0.46)';
  return 'rgba(20, 124, 108, 0.42)';
}

/** Biome color helper for Biomes & Relief mode (North-South climate gradient) */
export function getStateBiomeFill(nodeId: string): string {
  switch (nodeId) {
    case 'imperio_norte':
      return 'rgba(148, 184, 212, 0.52)'; // Norte gelado
    case 'ziragot':
      return 'rgba(104, 136, 168, 0.48)'; // Península montanhosa fria NW
    case 'torres_sangrentas':
      return 'rgba(108, 72, 68, 0.52)'; // Terra arrasada pós-Eclipse
    case 'sol_poente':
      return 'rgba(192, 136, 64, 0.52)'; // Sudoeste quente
    case 'yavanna':
      return 'rgba(92, 134, 86, 0.5)'; // Planalto central temperado
    case 'garratlantis':
      return 'rgba(42, 126, 118, 0.5)'; // Litoral rochoso leste
    case 'drakoria':
      return 'rgba(126, 146, 86, 0.5)'; // Planície flores-mortas & costa sul
    case 'onibaba_lacamatrias':
      return 'rgba(116, 76, 98, 0.56)'; // Cordilheira fechada & península oculta
    case 'mares_dluma':
      return 'rgba(34, 168, 198, 0.46)'; // Águas turquesa dos Íluns
    default:
      return 'rgba(72, 104, 88, 0.46)';
  }
}
