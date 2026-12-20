import * as THREE from 'three';
import {
  bridgeDeckHeightAt,
  getTerrainHeight,
  WORLD_CONSTANTS,
  type DummySimState,
} from './combat';
import {
  applyGlbTransform,
  crossFadeGlbClip,
  type LoadedGlbInstance,
} from './glbImporter';
import {
  getContinentalBiomeWeights,
  getHydrologyAt,
  WATER_LEVEL,
} from './hydrography';
import type { ProceduralTexturePack } from './textures';
import type { AtmosphereId } from './types';
import {
  getWorldEnvironment,
  trailInfluenceAt,
  WORLD_LAYOUT_CONSTANTS,
} from './worldLayout';
import { createCoastalBeachRuins } from './coastalBeachRuins';
import { createContinentalBiomes } from './continentalBiomes';
import { createForestFloorDetails } from './forestFloorDetails';
import {
  applyHeightmapBrush,
  applySplatmapBrush,
  bakeOrganicWorldSplatmap,
  createTerrainGridData,
  resetHeightmapSculpt,
  sampleImportedHeightmapOffset,
  setActiveImportedHeightmap,
  setActiveTerrainGrid,
  type GlobalFoliageReplaceKind,
  type GroundOverrideLayerId,
  type ImportedHeightmapData,
  type ScatterKindId,
  type SculptToolId,
  type SplatLayerId,
} from './terrainBuilder';

export interface SunavestaWorld {
  terrainMesh: THREE.Mesh;
  setAtmosphere: (id: AtmosphereId, isSoftwareGl: boolean) => void;
  setFlashlight: (on: boolean) => void;
  updateFlashlight: (origin: THREE.Vector3, dir: THREE.Vector3, time: number) => void;
  spawnWaterRipple: (x: number, z: number, scale?: number) => void;
  setCustomEnemyGlb: (instance: LoadedGlbInstance | null, disposePrevious?: boolean) => void;
  updateCustomEnemyTransform: (scaleMultiplier: number, rotationDeg: number) => void;
  setCustomEnemySelectedClip: (clipName: string) => void;
  setTerrainDistanceBlending: (enabled: boolean) => void;
  setTerrainWireframe: (enabled: boolean) => void;
  updateBuildBrushPreview: (visible: boolean, x: number, z: number, radius: number, colorHex: number) => void;
  applySculptStroke: (
    x: number,
    z: number,
    tool: SculptToolId,
    radius: number,
    strength: number,
    flattenY?: number,
  ) => boolean;
  applySplatStroke: (
    x: number,
    z: number,
    layer: SplatLayerId,
    radius: number,
    opacity: number,
  ) => boolean;
  resetSculptedTerrain: () => void;
  scatterNatureProp: (x: number, z: number, kind: ScatterKindId) => void;
  // v5.4 Gaea Real Terrain, PBR Maps, 360° Sky & Global GLB Replacement
  applyImportedHeightmap: (map: ImportedHeightmapData | null) => void;
  applyTerrainPbrMaps: (maps: {
    color?: THREE.Texture | null;
    normal?: THREE.Texture | null;
    ao?: THREE.Texture | null;
    roughness?: THREE.Texture | null;
    normalScale?: number;
  }) => void;
  setTerrainNormalScale: (scale: number) => void;
  setGroundLayerTiling: (tiling: number) => void;
  setGroundLayerTexture: (
    layer: GroundOverrideLayerId,
    colorTex: THREE.Texture | null,
    normalTex?: THREE.Texture | null,
  ) => void;
  setCustomSky360: (tex: THREE.Texture | null, renderer: THREE.WebGLRenderer) => void;
  replaceGlobalAssetsWithGlb: (kind: GlobalFoliageReplaceKind, sourceModel: THREE.Object3D) => number;
  clearGlobalGlbReplacement: (kind: GlobalFoliageReplaceKind) => void;
  update: (
    time: number,
    dt: number,
    dummyState: DummySimState,
    renderer: THREE.WebGLRenderer,
    playerX?: number,
    playerY?: number,
    playerZ?: number,
    playerYaw?: number,
  ) => void;
  collidableMeshes: THREE.Object3D[];
  dispose: () => void;
}

interface AtmospherePreset {
  zenith: number;
  horizon: number;
  cloudLit: number;
  cloudDark: number;
  sunColor: number;
  sunDir: [number, number, number];
  sunSize: number;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  ambientIntensity: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  charRimColor: number;
  charRimIntensity: number;
  brazierIntensity: number;
  exposure: number;
  envIntensity: number;
  starVisibility: number;
}

// Calibrated Next-Gen Atmosphere Presets for the 1600x1600 Open World
const ATMOSPHERE_PRESETS: Record<AtmosphereId, AtmospherePreset> = {
  day: {
    zenith: 0x223834,
    horizon: 0x5d776c,
    cloudLit: 0xdce7d0,
    cloudDark: 0x243631,
    sunColor: 0xf4f7df,
    sunDir: [0.18, 0.44, -0.88],
    sunSize: 0.036,
    fogColor: 0x4b6359,
    fogDensity: 0.00088,
    ambientColor: 0x24302a,
    ambientIntensity: 0.18,
    keyColor: 0xeaf2e0,
    keyIntensity: 2.35,
    hemiSky: 0x93aea1,
    hemiGround: 0x222d24,
    hemiIntensity: 0.92,
    rimColor: 0xb2dacb,
    rimIntensity: 0.78,
    charRimColor: 0xbfe2d4,
    charRimIntensity: 0.0,
    brazierIntensity: 22.0,
    exposure: 1.1,
    envIntensity: 0.34,
    starVisibility: 0.0,
  },
  dusk: {
    zenith: 0x1d152c,
    horizon: 0xb86234,
    cloudLit: 0xffba70,
    cloudDark: 0x321c24,
    sunColor: 0xff943d,
    sunDir: [-0.25, 0.25, -0.93],
    sunSize: 0.048,
    fogColor: 0x4b2f26,
    fogDensity: 0.00105,
    ambientColor: 0x1e1318,
    ambientIntensity: 0.12,
    keyColor: 0xffa65c,
    keyIntensity: 2.25,
    hemiSky: 0xb97a63,
    hemiGround: 0x1e1316,
    hemiIntensity: 0.72,
    rimColor: 0xffc078,
    rimIntensity: 0.85,
    charRimColor: 0xffb36b,
    charRimIntensity: 1.6,
    brazierIntensity: 32.0,
    exposure: 1.1,
    envIntensity: 0.24,
    starVisibility: 0.25,
  },
  // REAL PITCH-BLACK NOCTURNAL DARKNESS (#000000 outside light + volumetric flashlight [F] + subtle character Rim-Light)
  violet_night: {
    zenith: 0x000000,
    horizon: 0x020408,
    cloudLit: 0x0b101b,
    cloudDark: 0x000000,
    sunColor: 0x8ea4cc,
    sunDir: [0.14, 0.38, -0.91],
    sunSize: 0.032,
    fogColor: 0x000000,
    fogDensity: 0.0112,
    ambientColor: 0x030508,
    ambientIntensity: 0.04,
    keyColor: 0x566c96,
    keyIntensity: 0.14,
    hemiSky: 0x121928,
    hemiGround: 0x020305,
    hemiIntensity: 0.06,
    rimColor: 0x4f76ad,
    rimIntensity: 0.24,
    charRimColor: 0x7cb0e6,
    charRimIntensity: 8.5,
    brazierIntensity: 54.0,
    exposure: 1.1,
    envIntensity: 0.03,
    starVisibility: 0.95,
  },
  blood_moon: {
    zenith: 0x110308,
    horizon: 0x58101a,
    cloudLit: 0xd0404c,
    cloudDark: 0x18050a,
    sunColor: 0xff2636,
    sunDir: [0.06, 0.32, -0.94],
    sunSize: 0.072,
    fogColor: 0x2b0a12,
    fogDensity: 0.0042,
    ambientColor: 0x1a060a,
    ambientIntensity: 0.1,
    keyColor: 0xff4e5c,
    keyIntensity: 1.75,
    hemiSky: 0x7d202e,
    hemiGround: 0x120508,
    hemiIntensity: 0.56,
    rimColor: 0xff6e7a,
    rimIntensity: 0.98,
    charRimColor: 0xff5e6e,
    charRimIntensity: 3.4,
    brazierIntensity: 44.0,
    exposure: 1.1,
    envIntensity: 0.15,
    starVisibility: 0.65,
  },
  misty_woods: {
    zenith: 0x35353e,
    horizon: 0x9996a0,
    cloudLit: 0xc4c1ca,
    cloudDark: 0x2b2a31,
    sunColor: 0xdad7df,
    sunDir: [0.08, 0.36, -0.92],
    sunSize: 0.03,
    fogColor: 0x84818a,
    fogDensity: 0.0056,
    ambientColor: 0x202026,
    ambientIntensity: 0.14,
    keyColor: 0xc2c0ca,
    keyIntensity: 1.0,
    hemiSky: 0x96939d,
    hemiGround: 0x0e0f12,
    hemiIntensity: 0.56,
    rimColor: 0xb5b2bc,
    rimIntensity: 0.52,
    charRimColor: 0xc8cad6,
    charRimIntensity: 2.8,
    brazierIntensity: 42.0,
    exposure: 1.1,
    envIntensity: 0.12,
    starVisibility: 0.0,
  },
};

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uFogColor;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudDark;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunSize;
  uniform float uStarVis;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(17.1, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));

    vec2 cloudUV = dir.xz / (max(dir.y, 0.08) + 0.16) * 1.45 + vec2(uTime * 0.005, -uTime * 0.003);
    float c1 = fbm(cloudUV);
    float c2 = fbm(cloudUV * 2.1 - vec2(uTime * 0.007, 0.0));
    float cloudMask = smoothstep(0.32, 0.78, c1 * 0.72 + c2 * 0.28) * smoothstep(0.06, 0.28, dir.y);

    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);

    float backlit = pow(sunDot, 3.0) * 0.85 + smoothstep(0.2, 0.85, c2) * 0.35;
    vec3 cloudCol = mix(uCloudDark, uCloudLit, clamp(backlit, 0.0, 1.0));
    col = mix(col, cloudCol, cloudMask * 0.82);

    float sunHalo = pow(sunDot, 10.0) * 0.38 + pow(sunDot, 3.0) * 0.12;
    float sunDisc = smoothstep(1.0 - uSunSize * 0.14, 1.0 - uSunSize * 0.04, sunDot);
    col += uSunColor * (sunHalo + sunDisc * 1.2);

    if (uStarVis > 0.01 && dir.y > 0.12) {
      vec2 starUV = dir.xz / (dir.y + 0.22) * 110.0;
      vec2 grid = floor(starUV);
      vec2 local = fract(starUV) - 0.5;
      float st = hash(grid);
      if (st > 0.978) {
        vec2 jitter = (vec2(hash(grid + 3.1), hash(grid + 7.7)) - 0.5) * 0.55;
        float dist = length(local - jitter);
        float pinpoint = smoothstep(0.14, 0.02, dist);
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + st * 90.0);
        col += vec3(0.92, 0.94, 1.0) * pinpoint * twinkle * uStarVis * (1.0 - cloudMask * 0.85) * smoothstep(0.12, 0.35, dir.y);
      }
    }

    // Seamless horizon blend directly into scene.fog.color / scene.background (zero horizon seam!)
    float fogHorizonBlend = smoothstep(0.15, -0.01, dir.y);
    col = mix(col, uFogColor, fogHorizonBlend);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Depth-Fade, Wave-Wash & Thalassophobia Water Surface Shader (Pacote 1B)
const WATER_VERT = /* glsl */ `
  attribute float aBedY;
  attribute float aSwamp;
  attribute float aSea;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vBedY;
  varying float vSwamp;
  varying float vSea;

  void main() {
    vBedY = aBedY;
    vSwamp = aSwamp;
    vSea = aSea;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // Subtle physical ocean/lake surface swell (damped cleanly to 0 right at the shoreline!)
    float approxDepth = max(0.0, wp.y - aBedY);
    float swellMask = smoothstep(0.6, 8.0, approxDepth);
    float swell = (sin(wp.x * 0.045 + uTime * 1.15) * 0.16 + cos(wp.z * 0.052 - uTime * 0.92) * 0.14) * swellMask;
    wp.y += swell * (0.45 + 0.55 * aSea);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uWaterLevel;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uLightScale;
  uniform float uFlashOn;
  uniform vec3 uFlashPos;
  uniform vec3 uFlashDir;
  uniform sampler2D uSky360Tex;
  uniform float uHasSky360;
  uniform float uSky360Intensity;

  varying vec3 vWorldPos;
  varying float vBedY;
  varying float vSwamp;
  varying float vSea;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float waveHeight(vec2 p, float t) {
    float w1 = sin(p.x * 0.24 + p.y * 0.15 + t * 1.45) * 0.09;
    float w2 = cos(p.x * 0.18 - p.y * 0.27 - t * 1.15) * 0.075;
    float w3 = sin((p.x - p.y) * 0.52 + t * 2.15) * 0.032;
    float w4 = (vnoise(p * 0.28 + vec2(t * 0.26, -t * 0.19)) - 0.5) * 0.09;
    return w1 + w2 + w3 + w4;
  }

  void main() {
    // Subtle organic shoreline wave-wash surge strictly inside carved riverbed/basin
    float shoreNoise = vnoise(vWorldPos.xz * 0.075 + vec2(uTime * 0.12, -uTime * 0.08));
    float washWave = sin(uTime * 1.25 + shoreNoise * 4.5 + vWorldPos.x * 0.035 + vWorldPos.z * 0.032) * 0.13
                   + sin(uTime * 0.68 - vWorldPos.z * 0.055) * 0.07;
    float effectiveDepth = (uWaterLevel + washWave) - vBedY;

    // Strictly discard dry-land overlap so water NEVER floats above grass or banks!
    if (effectiveDepth <= 0.04) discard;

    // Smooth Depth-Fade dissolution right at carved bank contact -> translucent shallows -> opaque abyss
    float edgeFade = smoothstep(0.04, 1.35, effectiveDepth);
    float midOpaque = smoothstep(0.7, 7.5, effectiveDepth);
    // Keep coastal shallow sand cove water clearer so sunlit sand bed & sunken pillar plinths shine through (Image 2)
    float coastShallowMask = vSea * (1.0 - smoothstep(0.35, 5.2, effectiveDepth));
    float alpha = clamp(mix(edgeFade * 0.72, 0.95, midOpaque) - coastShallowMask * 0.24, 0.08, 0.96);

    // Subtle animated surface ripples (roughness ~0.18 feel)
    float eps = 0.32;
    float hL = waveHeight(vWorldPos.xz - vec2(eps, 0.0), uTime);
    float hR = waveHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
    float hD = waveHeight(vWorldPos.xz - vec2(0.0, eps), uTime);
    float hU = waveHeight(vWorldPos.xz + vec2(0.0, eps), uTime);
    vec3 N = normalize(vec3((hL - hR) * 1.05, 2.0 * eps, (hD - hU) * 1.05));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);

    // Dark-Fantasy Abyssal Palette for rivers/lakes + Sunlit Coastal Cove Shallows transitioning into Deep Slate-Blue Sea (Images 1 & 2)
    vec3 shallowPetrol = vec3(0.035, 0.098, 0.122);
    vec3 midPetrol = vec3(0.020, 0.067, 0.090);
    vec3 abyssalDeep = vec3(0.012, 0.035, 0.051);
    vec3 swampMurk = vec3(0.030, 0.046, 0.028);

    // Coastal cove water: sunlit aqua-slate over bright sand shallows -> rich deep marine blue offshore
    vec3 coastShallowCol = vec3(0.11, 0.28, 0.31);
    vec3 coastDeepBlue = vec3(0.022, 0.055, 0.115);

    float shallowToMid = smoothstep(0.3, 4.2, effectiveDepth);
    float midToAbyss = smoothstep(4.5, 22.0, effectiveDepth);
    vec3 waterBody = mix(shallowPetrol, midPetrol, shallowToMid);
    waterBody = mix(waterBody, abyssalDeep, midToAbyss);

    vec3 coastWater = mix(coastShallowCol, coastDeepBlue, smoothstep(0.5, 6.2, effectiveDepth));
    // Soft sunlit caustic web shimmer across shallow sandy coastal water (Image 2)
    float causticA = sin(vWorldPos.x * 0.65 + uTime * 1.4 + sin(vWorldPos.z * 0.52)) * 0.5 + 0.5;
    float causticB = cos(vWorldPos.z * 0.72 - uTime * 1.15 + cos(vWorldPos.x * 0.48)) * 0.5 + 0.5;
    float caustic = pow(causticA * causticB, 2.4) * coastShallowMask * uLightScale;
    coastWater += vec3(0.12, 0.20, 0.17) * caustic;

    waterBody = mix(waterBody, coastWater, clamp(vSea, 0.0, 1.0));
    waterBody = mix(waterBody, swampMurk, clamp(vSwamp * 0.85, 0.0, 0.85));

    vec3 litBody = waterBody * (0.22 + 0.78 * uLightScale);

    // Realistic sky reflection (procedural gradient OR live 360° Equirectangular sky map with 1.25x env boost!)
    vec3 R = normalize(reflect(-V, N));
    float reflElev = clamp(R.y, 0.0, 1.0);
    vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(reflElev, 0.55));
    if (uHasSky360 > 0.5) {
      float eqU = atan(R.z, R.x) / (2.0 * 3.14159265) + 0.5;
      float eqV = asin(clamp(R.y, -1.0, 1.0)) / 3.14159265 + 0.5;
      vec3 envSample = texture2D(uSky360Tex, vec2(eqU, eqV)).rgb;
      skyRefl = envSample * uSky360Intensity;
    }
    float reflFactor = uHasSky360 > 0.5
      ? fresnel * (0.48 + 0.34 * midOpaque)
      : fresnel * (0.22 + 0.28 * midOpaque);
    vec3 col = mix(litBody, skyRefl * (uHasSky360 > 0.5 ? 0.85 : (0.38 + 0.34 * uLightScale)), clamp(reflFactor, 0.0, 0.92));

    // Subtle directional sun/moon glint on dark ripples
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 76.0) * (0.2 + 0.55 * uLightScale);
    col += uSunColor * spec * 0.52;

    // Clean Flashlight [F] beam reflection on dark water surface (matching 75u SpotLight cone)
    if (uFlashOn > 0.5) {
      vec3 toFrag = vWorldPos - uFlashPos;
      float fDist = length(toFrag);
      if (fDist < 78.0 && fDist > 0.2) {
        vec3 fDir = toFrag / fDist;
        float spotCos = dot(fDir, normalize(uFlashDir));
        float cone = smoothstep(0.62, 0.94, spotCos);
        float atten = max(0.0, 1.0 - fDist / 78.0);
        atten = atten * atten;
        vec3 fH = normalize(-fDir + V);
        float fSpec = pow(max(dot(N, fH), 0.0), 48.0) * 0.75;
        float fDiff = max(dot(N, -fDir), 0.0) * 0.32;
        vec3 flashCol = vec3(1.0, 0.92, 0.78);
        col += flashCol * (waterBody * fDiff * 1.8 + vec3(fSpec)) * cone * atten;
      }
    }

    // Ultra-subtle organic shoreline mist lace (NO thick white foam stripes!)
    float foamNoise = vnoise(vWorldPos.xz * 0.42 + vec2(uTime * 0.26, -uTime * 0.18)) * 0.65
                    + vnoise(vWorldPos.xz * 1.15 - vec2(uTime * 0.32, uTime * 0.22)) * 0.35;
    float shoreBand = smoothstep(0.04, 0.18, effectiveDepth) * (1.0 - smoothstep(0.24, 0.85, effectiveDepth));
    float crestLine = smoothstep(0.42, 0.78, foamNoise) * shoreBand * (1.0 - vSwamp * 0.85);
    vec3 foamColor = mix(vec3(0.16, 0.22, 0.24), vec3(0.36, 0.42, 0.44), uLightScale);
    col = mix(col, foamColor, crestLine * (0.20 + 0.16 * vSea));
    alpha = max(alpha, crestLine * 0.24);

    // Exact FogExp2 matching scene.fog & scene.background
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, alpha);
  }
`;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Builds a 3-blade crossed wild tall-grass/fern tuft geometry (3 tapered triangles = ultra-fast 26,400 instances!) */
function createWildGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const bladeConfigs = [
    { angle: 0, width: 0.24, height: 1.05, lean: 0.14 },
    { angle: (Math.PI * 2) / 3, width: 0.22, height: 0.92, lean: 0.18 },
    { angle: (Math.PI * 4) / 3, width: 0.23, height: 1.12, lean: 0.12 },
  ];

  for (const b of bladeConfigs) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const hw = b.width * 0.5;
    // Base left & right
    const lx = -cos * hw;
    const lz = -sin * hw;
    const rx = cos * hw;
    const rz = sin * hw;
    // Slight organic tip lean perpendicular to blade face
    const tx = -sin * b.lean;
    const ty = b.height;
    const tz = cos * b.lean;

    positions.push(lx, 0, lz, rx, 0, rz, tx, ty, tz);
    // Upward-biased normal so lighting & flashlight catch grass blades naturally from every angle
    const nx = -sin * 0.35;
    const ny = 0.92;
    const nz = cos * 0.35;
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uvs.push(0, 0, 1, 0, 0.5, 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Builds the Definitive Next-Gen 1600x1600 Sunavesta Open World:
 * - Modular Metric Table preserved (4.3u char, 33.0u bridge, 180.0u road, 26.0u arches, 85–115u towers, >= 24u bridge tree clearance)
 * - Zero Invisible Walls: open East/West bridge ramps (z in [31, 47]) & open South exit (z = 90) onto sinuous dirt trails
 * - 1024x1024 PBR organic textures with active bumpMap + roughnessMap
 * - 960+ mixed tall trees (35–70u), 360+ mossy boulders, 220+ broken stone walls, 26,400+ wind-swaying player-bending tall grass tufts
 * - Ancient Timber & Stone Manor along SE trail + 19 warm glowing forest lanterns
 * - Real pitch-black night darkness + Character Rim-Light + Camera-aimed Volumetric Flashlight [F] with Dust Motes
 */
export function createSunavestaWorld(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): SunavestaWorld {
  const disposables: { dispose: () => void }[] = [];
  const collidableMeshes: THREE.Object3D[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const env = getWorldEnvironment();
  const rand = seededRand(55109);
  const dummyObj = new THREE.Object3D();

  // --- 1. EXPANSIVE BACKLIT CLOUD SKY DOME (Radius 2800 enclosing the 4800x4800 3x Sunavesta horizon) ---
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x223834) },
    uHorizon: { value: new THREE.Color(0x5d776c) },
    uFogColor: { value: new THREE.Color(0x4b6359) },
    uCloudLit: { value: new THREE.Color(0xdce7d0) },
    uCloudDark: { value: new THREE.Color(0x243631) },
    uSunColor: { value: new THREE.Color(0xf4f7df) },
    uSunDir: { value: new THREE.Vector3(0.18, 0.44, -0.88).normalize() },
    uSunSize: { value: 0.036 },
    uStarVis: { value: 0.0 },
    uTime: { value: 0 },
  };
  const skyGeo = track(new THREE.SphereGeometry(4600, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  const fog = new THREE.FogExp2(0x4b6359, 0.00088);
  scene.fog = fog;
  scene.background = new THREE.Color(0x4b6359);

  // --- 2. PHYSICAL ATMOSPHERIC LIGHTING, CHARACTER RIM-LIGHT & SHADOW RIG ---
  const ambientLight = new THREE.AmbientLight(0x24302a, 0.18);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x93aea1, 0x222d24, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xeaf2e0, 2.35);
  keyLight.position.set(42, 115, -75);
  keyLight.target.position.set(0, 10, 45);
  scene.add(keyLight.target);
  if (!isSoftwareGl) {
    // Only the primary sky DirectionalLight casts shadows (1024x1024 PCFSoft) for locked 60 FPS Fullscreen!
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 380;
    keyLight.shadow.camera.left = -95;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 95;
    keyLight.shadow.camera.bottom = -95;
    keyLight.shadow.bias = -0.0005;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xb2dacb, 0.78);
  rimLight.position.set(-45, 42, 85);
  scene.add(rimLight);

  // Subtle Character Rim-Light hovering behind the hero to outline their silhouette in pitch-black darkness
  const charRimLight = new THREE.PointLight(0x7cb0e6, 0.0, 14.0, 1.8);
  charRimLight.castShadow = false;
  charRimLight.position.set(0, 6.0, 75.0);
  scene.add(charRimLight);

  // --- 3. SHARED 1024x1024 ORGANIC PBR MATERIALS (ACTIVE BUMP + ROUGHNESS MAPS) ---
  textures.stoneAlbedo.repeat.set(3.2, 4.0);
  textures.stoneBump.repeat.set(3.2, 4.0);
  textures.stoneRoughness.repeat.set(3.2, 4.0);
  textures.cobbleAlbedo.repeat.set(6.0, 2.0);
  textures.cobbleBump.repeat.set(6.0, 2.0);
  textures.cobbleRoughness.repeat.set(6.0, 2.0);

  const castleStoneMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.28,
      roughnessMap: textures.stoneRoughness,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const darkTrimStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b746d,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.22,
      roughnessMap: textures.stoneRoughness,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );
  const stairStoneMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.cobbleAlbedo,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.2,
      roughnessMap: textures.cobbleRoughness,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const barkMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.26,
      roughnessMap: textures.woodRoughness,
      roughness: 0.95,
      metalness: 0.02,
    }),
  );
  const deadTreeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x453b31,
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.3,
      roughnessMap: textures.woodRoughness,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  const pineNeedlesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b593c,
      map: textures.pineNeedlesAlbedo,
      roughness: 0.9,
      metalness: 0.01,
      side: THREE.DoubleSide,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c2226,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const brazierFlameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffc466,
    }),
  );

  // --- 4. EXPANSIVE 4800x4800 4-LAYER SPLATMAP + HEIGHTMAP SCULPTABLE TERRAIN (ANTI-TILING + MATTE MUD) ---
  const terrainGrid = createTerrainGridData(
    WORLD_CONSTANTS.TERRAIN_SIZE,
    WORLD_CONSTANTS.TERRAIN_SEGMENTS,
  );
  setActiveTerrainGrid(terrainGrid);
  bakeOrganicWorldSplatmap(terrainGrid, env.trees, getHydrologyAt, trailInfluenceAt);

  const splatTex = track(
    new THREE.DataTexture(
      terrainGrid.splatRgba,
      terrainGrid.vertsPerSide,
      terrainGrid.vertsPerSide,
      THREE.RGBAFormat,
    ),
  );
  splatTex.wrapS = THREE.ClampToEdgeWrapping;
  splatTex.wrapT = THREE.ClampToEdgeWrapping;
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.magFilter = THREE.LinearFilter;
  splatTex.flipY = false;
  splatTex.generateMipmaps = false;
  splatTex.needsUpdate = true;

  const terrainGeo = track(
    new THREE.PlaneGeometry(
      WORLD_CONSTANTS.TERRAIN_SIZE,
      WORLD_CONSTANTS.TERRAIN_SIZE,
      WORLD_CONSTANTS.TERRAIN_SEGMENTS,
      WORLD_CONSTANTS.TERRAIN_SEGMENTS,
    ),
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const baseTerrainY = new Float32Array(posAttr.count);
  const colors = new Float32Array(posAttr.count * 3);
  const trailAttr = new Float32Array(posAttr.count);
  const wetnessAttr = new Float32Array(posAttr.count);
  const sandAttr = new Float32Array(posAttr.count);
  const swampAttr = new Float32Array(posAttr.count);
  const aoAttr = new Float32Array(posAttr.count);
  const northAmberAttr = new Float32Array(posAttr.count);
  const southMeadowAttr = new Float32Array(posAttr.count);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const hydro = getHydrologyAt(vx, vz);
    const biomes = getContinentalBiomeWeights(vx, vz);
    const vy = hydro.rawY;
    baseTerrainY[i] = vy;
    posAttr.setY(i, vy);

    const trail = hydro.waterDepth > 0.05 || hydro.seaInfluence > 0.15 ? 0 : trailInfluenceAt(vx, vz);
    trailAttr[i] = trail;
    wetnessAttr[i] = hydro.wetnessFactor;
    sandAttr[i] = hydro.coastSandInfluence;
    swampAttr[i] = hydro.swampInfluence;
    aoAttr[i] = terrainGrid.aoFactor[i] ?? 1.0;
    northAmberAttr[i] = biomes.northAmber * (1.0 - biomes.northMountain * 0.72);
    southMeadowAttr[i] = biomes.southMeadow;

    if (vz < WORLD_CONSTANTS.GATE_Z && Math.abs(vx) <= 50) {
      tmpColor.setRGB(0.84, 0.85, 0.82);
    } else if (hydro.coastSandInfluence > 0.25) {
      tmpColor.setRGB(1.0, 0.98, 0.94);
    } else if (hydro.swampInfluence > 0.25) {
      tmpColor.setRGB(0.76, 0.78, 0.72);
    } else if (trail > 0.2) {
      tmpColor.setRGB(0.96, 0.94, 0.9);
    } else if (vy > 13.5) {
      tmpColor.setRGB(0.86, 0.89, 0.84);
    } else {
      tmpColor.setRGB(0.94, 0.96, 0.92);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aTrail', new THREE.BufferAttribute(trailAttr, 1));
  terrainGeo.setAttribute('aWetness', new THREE.BufferAttribute(wetnessAttr, 1));
  terrainGeo.setAttribute('aSand', new THREE.BufferAttribute(sandAttr, 1));
  terrainGeo.setAttribute('aSwamp', new THREE.BufferAttribute(swampAttr, 1));
  terrainGeo.setAttribute('aAo', new THREE.BufferAttribute(aoAttr, 1));
  terrainGeo.setAttribute('aNorthAmber', new THREE.BufferAttribute(northAmberAttr, 1));
  terrainGeo.setAttribute('aSouthMeadow', new THREE.BufferAttribute(southMeadowAttr, 1));
  terrainGeo.setAttribute('uv2', terrainGeo.attributes.uv);
  terrainGeo.computeVertexNormals();

  textures.mossyEarthBump.wrapS = textures.mossyEarthBump.wrapT = THREE.RepeatWrapping;
  textures.mossyEarthBump.repeat.set(380, 380);

  const terrainShaderUniforms: {
    uSplatMap: { value: THREE.DataTexture };
    uGrassTex: { value: THREE.Texture };
    uPineTex: { value: THREE.Texture };
    uRockTex: { value: THREE.Texture };
    uMudTex: { value: THREE.Texture };
    uSandTex: { value: THREE.Texture };
    uCustomTerrainColorTex: { value: THREE.Texture };
    uUseCustomTerrainColor: { value: number };
    uLayerTilingScale: { value: number };
    uDistBlend: { value: number };
    uTerrainSize: { value: number };
    uHalfTerrainSize: { value: number };
  } = {
    uSplatMap: { value: splatTex },
    uGrassTex: { value: textures.splatGrassAlbedo },
    uPineTex: { value: textures.splatPineNeedlesAlbedo },
    uRockTex: { value: textures.splatRockScreeAlbedo },
    uMudTex: { value: textures.splatMudDirtAlbedo },
    uSandTex: { value: textures.coastalSandAlbedo },
    uCustomTerrainColorTex: { value: textures.splatGrassAlbedo },
    uUseCustomTerrainColor: { value: 0.0 },
    uLayerTilingScale: { value: 1.0 },
    uDistBlend: { value: 1.0 },
    uTerrainSize: { value: WORLD_CONSTANTS.TERRAIN_SIZE },
    uHalfTerrainSize: { value: WORLD_CONSTANTS.TERRAIN_SIZE * 0.5 },
  };

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: textures.mossyEarthBump,
      bumpScale: 0.26,
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.08,
    }),
  );

  // 4-Layer RGBA Splatmap + Dual-Scale Distance Blending (Anti-Grid) + Continental Biome Tints + Gaea PBR Override
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatMap = terrainShaderUniforms.uSplatMap;
    shader.uniforms.uGrassTex = terrainShaderUniforms.uGrassTex;
    shader.uniforms.uPineTex = terrainShaderUniforms.uPineTex;
    shader.uniforms.uRockTex = terrainShaderUniforms.uRockTex;
    shader.uniforms.uMudTex = terrainShaderUniforms.uMudTex;
    shader.uniforms.uSandTex = terrainShaderUniforms.uSandTex;
    shader.uniforms.uCustomTerrainColorTex = terrainShaderUniforms.uCustomTerrainColorTex;
    shader.uniforms.uUseCustomTerrainColor = terrainShaderUniforms.uUseCustomTerrainColor;
    shader.uniforms.uLayerTilingScale = terrainShaderUniforms.uLayerTilingScale;
    shader.uniforms.uDistBlend = terrainShaderUniforms.uDistBlend;
    shader.uniforms.uTerrainSize = terrainShaderUniforms.uTerrainSize;
    shader.uniforms.uHalfTerrainSize = terrainShaderUniforms.uHalfTerrainSize;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aTrail;
         attribute float aWetness;
         attribute float aSand;
         attribute float aSwamp;
         attribute float aAo;
         attribute float aNorthAmber;
         attribute float aSouthMeadow;
         varying float vTrail;
         varying float vWetness;
         varying float vSand;
         varying float vSwamp;
         varying float vAo;
         varying float vNorthAmber;
         varying float vSouthMeadow;
         varying vec3 vWorldPosTerrain;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTrail = aTrail;
         vWetness = aWetness;
         vSand = aSand;
         vSwamp = aSwamp;
         vAo = aAo;
         vNorthAmber = aNorthAmber;
         vSouthMeadow = aSouthMeadow;
         vWorldPosTerrain = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uSplatMap;
         uniform sampler2D uGrassTex;
         uniform sampler2D uPineTex;
         uniform sampler2D uRockTex;
         uniform sampler2D uMudTex;
         uniform sampler2D uSandTex;
         uniform sampler2D uCustomTerrainColorTex;
         uniform float uUseCustomTerrainColor;
         uniform float uLayerTilingScale;
         uniform float uDistBlend;
         uniform float uTerrainSize;
         uniform float uHalfTerrainSize;
         varying float vTrail;
         varying float vWetness;
         varying float vSand;
         varying float vSwamp;
         varying float vAo;
         varying float vNorthAmber;
         varying float vSouthMeadow;
         varying vec3 vWorldPosTerrain;

         // Dual-scale rotated anti-tiling sampler (breaks distant grid repetition smoothly!)
         vec3 sampleAntiTile(sampler2D tex, vec2 wp, float nearScale, float farScale, float distMix) {
           vec3 nearCol = texture2D(tex, wp * nearScale).rgb;
           vec2 rotWp = vec2(wp.x * 0.809 - wp.y * 0.588, wp.x * 0.588 + wp.y * 0.809);
           vec3 farCol = texture2D(tex, rotWp * farScale + vec2(0.37, 0.71)).rgb;
           return mix(nearCol, farCol, distMix);
         }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec2 wpXZ = vWorldPosTerrain.xz;
         float camDistT = length(cameraPosition - vWorldPosTerrain);
         float distMix = uDistBlend * smoothstep(32.0, 210.0, camDistT) * 0.68;

         // Exact world-space lookup into 289x289 live 4-layer RGBA splatmap (dynamic terrain size!)
         vec2 splatUv = clamp((wpXZ + uHalfTerrainSize) / uTerrainSize, 0.0, 1.0);
         vec4 splatW = texture2D(uSplatMap, splatUv);

         // Break up soft splat edges organically with multi-frequency detail warp (no blurry airbrush blobs)
         float edgeWarp = sin(wpXZ.x * 0.19 + wpXZ.y * 0.14) * 0.075
                        + cos(wpXZ.y * 0.31 - wpXZ.x * 0.23) * 0.055;
         vec4 w = max(vec4(0.0), splatW + vec4(edgeWarp, -edgeWarp * 0.85, edgeWarp * 0.75, -edgeWarp * 0.65));
         float wSum = max(0.001, w.r + w.g + w.b + w.a);
         w /= wSum;

         // Sample all 4 organic matte layers with live Tiling scale (30x..200x) and anti-grid Distance Blending
         float ts = uLayerTilingScale;
         vec3 grassCol = sampleAntiTile(uGrassTex, wpXZ, 0.068 * ts, 0.017 * ts, distMix);
         vec3 pineCol  = sampleAntiTile(uPineTex,  wpXZ, 0.082 * ts, 0.021 * ts, distMix);
         vec3 rockCol  = sampleAntiTile(uRockTex,  wpXZ, 0.058 * ts, 0.015 * ts, distMix);
         vec3 mudCol   = sampleAntiTile(uMudTex,   wpXZ, 0.076 * ts, 0.019 * ts, distMix);

         // Continental Biome Modulation on Grass Layer:
         // 1) NORTH ("Terras Altas Âmbar"): rich burnt-orange / autumnal amber-terracotta highland grass!
         float grassLuma = dot(grassCol, vec3(0.3, 0.58, 0.12));
         vec3 northOrangeGrass = mix(vec3(0.48, 0.17, 0.04), vec3(0.88, 0.42, 0.10), clamp(grassLuma * 1.95, 0.0, 1.0));
         grassCol = mix(grassCol, northOrangeGrass, clamp(vNorthAmber, 0.0, 1.0));
         pineCol = mix(pineCol, pineCol * vec3(1.24, 0.68, 0.36), clamp(vNorthAmber * 0.85, 0.0, 1.0));

         // 2) SOUTH/SE ("Campo Florido"): warm sunlit lush wildflower meadow green!
         vec3 meadowGreen = mix(vec3(0.18, 0.29, 0.10), vec3(0.42, 0.56, 0.22), clamp(grassLuma * 1.9, 0.0, 1.0));
         grassCol = mix(grassCol, meadowGreen, clamp(vSouthMeadow * 0.88, 0.0, 1.0));

         // Low-frequency organic macro woodland mottling (sun-dappled soil depth across vast rolling hills)
         float macroVar = 0.87
                        + 0.09 * sin(wpXZ.x * 0.016 + wpXZ.y * 0.012) * cos(wpXZ.y * 0.014 - wpXZ.x * 0.011)
                        + 0.05 * sin(wpXZ.x * 0.041 - wpXZ.y * 0.036);

         vec3 blendedTerrain = (grassCol * w.r + pineCol * w.g + rockCol * w.b + mudCol * w.a) * macroVar;

         // Real Gaea / ambientCG full-terrain PBR Albedo map override when loaded by user
         if (uUseCustomTerrainColor > 0.5) {
           vec3 gaeaMacroCol = texture2D(uCustomTerrainColorTex, splatUv).rgb;
           vec3 gaeaDetailCol = sampleAntiTile(uCustomTerrainColorTex, wpXZ, 0.012 * ts, 0.004 * ts, distMix);
           blendedTerrain = mix(gaeaMacroCol * 0.82 + gaeaDetailCol * 0.24, blendedTerrain, clamp(vSand * 0.72, 0.0, 0.72));
         }

         // Apply subtle under-tree root Ambient Occlusion
         blendedTerrain *= mix(0.68, 1.0, clamp(vAo, 0.45, 1.0));

         // Real User Beach Sand Texture (Image 4) preserved seamlessly along West/SW Costa do Mar
         vec3 coastalSandCol = sampleAntiTile(uSandTex, wpXZ, 0.058 * ts, 0.019 * ts, max(0.32, distMix));
         float sandRippleShade = 0.91 + 0.09 * sin(wpXZ.x * 0.72 + wpXZ.y * 1.15);
         blendedTerrain = mix(blendedTerrain, coastalSandCol * sandRippleShade, clamp(vSand, 0.0, 1.0));

         // Swamp peat deepening (organic dark forest humus — zero plastic tint)
         vec3 swampPeatCol = mudCol * vec3(0.62, 0.66, 0.54);
         blendedTerrain = mix(blendedTerrain, swampPeatCol, clamp(vSwamp * 0.58, 0.0, 0.58));

         // Damp shoreline pigment darkening (rich wet soil & wet sand without metallic sheen)
         float shoreEdgeJitter = sin(wpXZ.x * 0.11 + wpXZ.y * 0.09) * 0.10
                               + cos(wpXZ.y * 0.17 - wpXZ.x * 0.07) * 0.07;
         float wetMask = clamp(vWetness + shoreEdgeJitter * smoothstep(0.05, 0.45, vWetness), 0.0, 1.0);
         float darkenTarget = mix(0.62, 0.54, clamp(vSand, 0.0, 1.0));
         diffuseColor.rgb *= blendedTerrain * mix(1.0, darkenTarget, wetMask);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         // ZERO ALUMINUM-FOIL / PLAY-DOH MUD:
         // Even damp soil/mud stays gritty & matte (0.72..0.95) with micro-broken specular variation!
         float shoreEdgeJitterR = sin(vWorldPosTerrain.x * 0.11 + vWorldPosTerrain.z * 0.09) * 0.10
                                + cos(vWorldPosTerrain.z * 0.17 - vWorldPosTerrain.x * 0.07) * 0.06;
         float wetMaskR = clamp(vWetness + shoreEdgeJitterR * smoothstep(0.06, 0.45, vWetness), 0.0, 1.0);
         float mudMicro = 0.5 + 0.5 * sin(vWorldPosTerrain.x * 3.7 + vWorldPosTerrain.z * 2.9)
                                    * cos(vWorldPosTerrain.z * 4.1 - vWorldPosTerrain.x * 3.3);
         roughnessFactor = mix(0.95, 0.72 + mudMicro * 0.16, wetMaskR);`,
      );
  };
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Optional BUILD Wireframe Overlay (shares live-sculpted terrainGeo so height deformations appear in real time!)
  const terrainWireMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xcea17a,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
      depthTest: true,
      depthWrite: false,
    }),
  );
  const terrainWireMesh = new THREE.Mesh(terrainGeo, terrainWireMat);
  terrainWireMesh.position.y = 0.14;
  terrainWireMesh.visible = false;
  terrainWireMesh.renderOrder = 4;
  scene.add(terrainWireMesh);

  // Live 3D Ground-Conforming BUILD Brush Ring Indicator
  const brushRingSegs = 48;
  const brushRingPos = new Float32Array((brushRingSegs + 1) * 3);
  const brushRingGeo = track(new THREE.BufferGeometry());
  brushRingGeo.setAttribute('position', new THREE.BufferAttribute(brushRingPos, 3));
  const brushRingMat = track(
    new THREE.LineBasicMaterial({
      color: 0xe2b878,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
    }),
  );
  const brushRingLine = new THREE.Line(brushRingGeo, brushRingMat);
  brushRingLine.visible = false;
  brushRingLine.frustumCulled = false;
  brushRingLine.renderOrder = 6;
  scene.add(brushRingLine);

  const setTerrainDistanceBlending = (enabled: boolean) => {
    terrainShaderUniforms.uDistBlend.value = enabled ? 1.0 : 0.0;
  };

  const setTerrainWireframe = (enabled: boolean) => {
    terrainWireMesh.visible = enabled;
  };

  const updateBuildBrushPreview = (
    visible: boolean,
    x: number,
    z: number,
    radius: number,
    colorHex: number,
  ) => {
    brushRingLine.visible = visible;
    if (!visible) return;
    brushRingMat.color.setHex(colorHex);
    const attr = brushRingGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= brushRingSegs; i++) {
      const ang = (i / brushRingSegs) * Math.PI * 2;
      const px = x + Math.cos(ang) * radius;
      const pz = z + Math.sin(ang) * radius;
      const py = getTerrainHeight(px, pz) + 0.35;
      attr.setXYZ(i, px, py, pz);
    }
    attr.needsUpdate = true;
  };

  const rawBaseHeight = (x: number, z: number) => getHydrologyAt(x, z).rawY;

  const applySculptStroke = (
    x: number,
    z: number,
    tool: SculptToolId,
    radius: number,
    strength: number,
    flattenY?: number,
  ): boolean => {
    const dirty = applyHeightmapBrush(
      terrainGrid,
      x,
      z,
      tool,
      radius,
      strength,
      rawBaseHeight,
      flattenY,
    );
    if (!dirty) return false;

    const stride = terrainGrid.vertsPerSide;
    for (let iz = dirty.minIz; iz <= dirty.maxIz; iz++) {
      for (let ix = dirty.minIx; ix <= dirty.maxIx; ix++) {
        const idx = iz * stride + ix;
        posAttr.setY(idx, baseTerrainY[idx] + terrainGrid.heightDelta[idx]);
      }
    }
    posAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();
    terrainGeo.computeBoundingSphere();
    splatTex.needsUpdate = true;
    return true;
  };

  const applySplatStroke = (
    x: number,
    z: number,
    layer: SplatLayerId,
    radius: number,
    opacity: number,
  ): boolean => {
    const dirty = applySplatmapBrush(terrainGrid, x, z, layer, radius, opacity);
    if (!dirty) return false;
    splatTex.needsUpdate = true;
    return true;
  };

  const resetSculptedTerrain = () => {
    resetHeightmapSculpt(terrainGrid);
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setY(i, baseTerrainY[i]);
    }
    posAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();
    terrainGeo.computeBoundingSphere();
  };

  // --- 4A. NATURAL WOODLAND FLOOR DETAILS & CONTINENTAL FRONTIER BIOMES ---
  const forestFloor = createForestFloorDetails(scene, textures, isSoftwareGl);
  const continentalBiomes = createContinentalBiomes(scene, textures, isSoftwareGl);

  const scatterNatureProp = (x: number, z: number, kind: ScatterKindId) => {
    forestFloor.scatterProp(x, z, kind);
  };

  // --- 4B. DEPTH-FADE & THALASSOPHOBIA WATER SURFACE (RIVER, DEEP LAKE, SWAMP & COASTAL SEA) ---
  const waterGeo = track(
    new THREE.PlaneGeometry(
      WORLD_CONSTANTS.TERRAIN_SIZE,
      WORLD_CONSTANTS.TERRAIN_SIZE,
      WORLD_CONSTANTS.TERRAIN_SEGMENTS,
      WORLD_CONSTANTS.TERRAIN_SEGMENTS,
    ),
  );
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
  const bedYAttr = new Float32Array(wPos.count);
  const wSwampAttr = new Float32Array(wPos.count);
  const wSeaAttr = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    const h = getHydrologyAt(wx, wz);
    bedYAttr[i] = h.rawY;
    wSwampAttr[i] = h.swampInfluence;
    wSeaAttr[i] = h.seaInfluence;
  }
  waterGeo.setAttribute('aBedY', new THREE.BufferAttribute(bedYAttr, 1));
  waterGeo.setAttribute('aSwamp', new THREE.BufferAttribute(wSwampAttr, 1));
  waterGeo.setAttribute('aSea', new THREE.BufferAttribute(wSeaAttr, 1));

  const waterUniforms = {
    uTime: { value: 0 },
    uWaterLevel: { value: WATER_LEVEL },
    uSkyHorizon: { value: new THREE.Color(0x5d776c) },
    uSkyZenith: { value: new THREE.Color(0x223834) },
    uSunDir: { value: new THREE.Vector3(0.18, 0.44, -0.88).normalize() },
    uSunColor: { value: new THREE.Color(0xf4f7df) },
    uFogColor: { value: new THREE.Color(0x4b6359) },
    uFogDensity: { value: 0.0028 },
    uLightScale: { value: 1.0 },
    uFlashOn: { value: 0.0 },
    uFlashPos: { value: new THREE.Vector3() },
    uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
    uSky360Tex: { value: textures.splatGrassAlbedo as THREE.Texture },
    uHasSky360: { value: 0.0 },
    uSky360Intensity: { value: 1.25 },
  };
  const waterMat = track(
    new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: waterUniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);

  // --- 4C. ULTRA-SUBTLE TRANSLUCENT WATER RIPPLE POOL (NO THICK WHITE HULA-HOOP RINGS!) ---
  const rippleCanvas = document.createElement('canvas');
  rippleCanvas.width = 128;
  rippleCanvas.height = 128;
  const rCtx = rippleCanvas.getContext('2d')!;
  rCtx.clearRect(0, 0, 128, 128);
  const drawSoftRing = (radius: number, width: number, alpha: number) => {
    const grad = rCtx.createRadialGradient(64, 64, Math.max(1, radius - width), 64, 64, radius + width);
    grad.addColorStop(0.0, 'rgba(110, 148, 156, 0.0)');
    grad.addColorStop(0.5, `rgba(128, 166, 174, ${alpha})`);
    grad.addColorStop(1.0, 'rgba(110, 148, 156, 0.0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(64, 64, radius + width, 0, Math.PI * 2);
    rCtx.fill();
  };
  drawSoftRing(52, 4, 0.42);
  const rippleTex = track(new THREE.CanvasTexture(rippleCanvas));
  rippleTex.colorSpace = THREE.SRGBColorSpace;

  const rippleGeo = track(new THREE.PlaneGeometry(1, 1));
  rippleGeo.rotateX(-Math.PI / 2);
  interface WaterRippleItem {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    active: boolean;
    age: number;
    duration: number;
    baseScale: number;
  }
  const ripplePool: WaterRippleItem[] = [];
  for (let i = 0; i < 32; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: rippleTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    );
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    ripplePool.push({ mesh, mat, active: false, age: 0, duration: 1.05, baseScale: 1 });
  }
  let nextRippleIdx = 0;
  const spawnWaterRipple = (x: number, z: number, scale = 1.0) => {
    const item = ripplePool[nextRippleIdx];
    nextRippleIdx = (nextRippleIdx + 1) % ripplePool.length;
    item.active = true;
    item.age = 0;
    item.duration = 0.95 + (nextRippleIdx % 4) * 0.08;
    item.baseScale = scale;
    item.mesh.position.set(x, WATER_LEVEL + 0.08, z);
    item.mesh.rotation.y = (nextRippleIdx * 1.37) % (Math.PI * 2);
    item.mesh.scale.setScalar(1.35 * scale);
    item.mat.opacity = 0.18;
    item.mesh.visible = true;
  };

  // --- 5. GRAND STONE BRIDGE / STAIRWAY (33.0u WIDE x 180.0u LONG) WITH OPEN FOREST RAMPS ---
  const stairwayGroup = new THREE.Group();
  scene.add(stairwayGroup);

  const bridgeW = WORLD_CONSTANTS.BRIDGE_WIDTH; // 33.0 exact
  const bridgeHalfW = WORLD_CONSTANTS.BRIDGE_HALF_WIDTH; // 16.5 exact
  const startZ = WORLD_CONSTANTS.BRIDGE_START_Z; // +90.0
  const endZ = WORLD_CONSTANTS.GATE_Z; // -90.0 (length = 180.0 exact)
  const segCount = 45;
  const segLen = (startZ - endZ) / segCount;

  const deckSlabGeo = track(new THREE.BoxGeometry(bridgeW, 1.4, segLen + 0.35));
  const subFoundationGeo = track(new THREE.BoxGeometry(bridgeW + 1.0, 12.0, segLen * 2 + 0.5));
  const riverPierGeo = track(new THREE.BoxGeometry(4.2, 22.0, segLen * 1.4));
  const parapetWallGeo = track(new THREE.BoxGeometry(1.5, 2.8, segLen + 0.35));
  const parapetCapGeo = track(new THREE.BoxGeometry(1.85, 0.42, segLen + 0.38));

  for (let i = 0; i < segCount; i++) {
    const zMid = startZ - (i + 0.5) * segLen;
    const yTop = bridgeDeckHeightAt(zMid);
    const yNext = bridgeDeckHeightAt(zMid - segLen * 0.5);
    const yPrev = bridgeDeckHeightAt(zMid + segLen * 0.5);
    const slopeAngle = Math.atan2(yNext - yPrev, segLen);

    const slab = new THREE.Mesh(deckSlabGeo, stairStoneMat);
    slab.position.set(0, yTop - 0.7, zMid);
    slab.rotation.x = slopeAngle;
    slab.receiveShadow = true;
    slab.castShadow = !isSoftwareGl;
    stairwayGroup.add(slab);

    if (i % 2 === 0) {
      // Leave an open river channel beneath the bridge at z in [-16, 26] framed by massive outer stone piers!
      const overRiverChannel = zMid >= -16 && zMid <= 26;
      if (overRiverChannel) {
        if (i % 4 === 0) {
          for (const side of [-1, 1]) {
            const rPier = new THREE.Mesh(riverPierGeo, castleStoneMat);
            rPier.position.set(side * (bridgeHalfW - 2.1), yTop - 11.4, zMid);
            rPier.receiveShadow = true;
            stairwayGroup.add(rPier);
          }
        }
      } else {
        const foundation = new THREE.Mesh(subFoundationGeo, castleStoneMat);
        foundation.position.set(0, yTop - 6.8, zMid);
        foundation.receiveShadow = true;
        stairwayGroup.add(foundation);
      }
    }

    // Leave open physical passages on both flanks at z in [31, 47] so player can walk straight off into the forest trails!
    const inSideRampOpening =
      zMid >= WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MIN &&
      zMid <= WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MAX;
    if (!inSideRampOpening) {
      for (const side of [-1, 1]) {
        const px = side * (bridgeHalfW - 0.75);
        const wall = new THREE.Mesh(parapetWallGeo, castleStoneMat);
        wall.position.set(px, yTop + 1.15, zMid);
        wall.rotation.x = slopeAngle;
        wall.castShadow = !isSoftwareGl;
        wall.receiveShadow = true;
        stairwayGroup.add(wall);

        const cap = new THREE.Mesh(parapetCapGeo, darkTrimStoneMat);
        cap.position.set(px, yTop + 2.65, zMid);
        cap.rotation.x = slopeAngle;
        cap.castShadow = !isSoftwareGl;
        cap.receiveShadow = true;
        stairwayGroup.add(cap);
      }
    }
  }

  // East & West Stone Access Ramps at z = 39 descending onto the Forest Dirt Spurs
  const sideRampStepGeo = track(new THREE.BoxGeometry(2.6, 1.1, 14.4));
  const rampZ = (WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MIN + WORLD_LAYOUT_CONSTANTS.BRIDGE_RAMP_Z_MAX) * 0.5;
  for (const side of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      const rx = side * (bridgeHalfW + 1.1 + s * 2.2);
      const ry = getTerrainHeight(rx, rampZ);
      const step = new THREE.Mesh(sideRampStepGeo, stairStoneMat);
      step.position.set(rx, ry - 0.48, rampZ);
      step.receiveShadow = true;
      stairwayGroup.add(step);
    }
  }

  // South Bridge Exit Apron at z = 90..98 transitioning cleanly onto the sinuous SE dirt trail!
  const southApronGeo = track(new THREE.BoxGeometry(bridgeW * 0.92, 1.0, 2.8));
  for (let s = 0; s < 4; s++) {
    const sz = startZ + 1.2 + s * 2.3;
    const sy = getTerrainHeight(0, sz);
    const apron = new THREE.Mesh(southApronGeo, stairStoneMat);
    apron.position.set(0, sy - 0.48, sz);
    apron.receiveShadow = true;
    stairwayGroup.add(apron);
  }

  // Monumental Parapet Pilasters & Iron Braziers spaced cleanly along the 180u stone causeway
  const pilasterGeo = track(new THREE.BoxGeometry(2.4, 4.6, 2.4));
  const pilasterCapGeo = track(new THREE.BoxGeometry(2.85, 0.55, 2.85));
  const brazierBowlGeo = track(new THREE.CylinderGeometry(0.85, 0.36, 0.75, 8));
  const flameGeo = track(new THREE.OctahedronGeometry(0.58, 1));
  const brazierLights: THREE.PointLight[] = [];
  const brazierFlames: THREE.Mesh[] = [];

  const pilasterZs = [86, 48, 30, -8, -36, -64, -81];
  for (let i = 0; i < pilasterZs.length; i++) {
    const pz = pilasterZs[i];
    const py = bridgeDeckHeightAt(pz);

    for (const side of [-1, 1]) {
      const px = side * (bridgeHalfW - 0.75);
      const pil = new THREE.Mesh(pilasterGeo, castleStoneMat);
      pil.position.set(px, py + 2.0, pz);
      pil.castShadow = !isSoftwareGl;
      pil.receiveShadow = true;
      stairwayGroup.add(pil);

      const pCap = new THREE.Mesh(pilasterCapGeo, darkTrimStoneMat);
      pCap.position.set(px, py + 4.45, pz);
      stairwayGroup.add(pCap);

      if (i % 2 === 0) {
        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(px, py + 5.05, pz);
        stairwayGroup.add(bowl);

        const flame = new THREE.Mesh(flameGeo, brazierFlameMat);
        flame.position.set(px, py + 5.75, pz);
        flame.scale.set(0.85, 1.45, 0.85);
        stairwayGroup.add(flame);
        brazierFlames.push(flame);

        if ((i === 0 && side === 1) || (i === 2 && side === -1) || i === 6) {
          const light = new THREE.PointLight(0xff9b40, 22.0, 56, 1.6);
          light.position.set(px, py + 6.8, pz);
          scene.add(light);
          brazierLights.push(light);
        }
      }
    }
  }

  // --- 6. INNER CASTLE COURTYARD PAVING BEHIND THE TRIPLE-ARCH GATE ---
  const gateBaseY = bridgeDeckHeightAt(WORLD_CONSTANTS.GATE_Z);
  const courtyardSlabGeo = track(new THREE.BoxGeometry(92.0, 1.5, 98.0));
  const courtyardSlab = new THREE.Mesh(courtyardSlabGeo, stairStoneMat);
  courtyardSlab.position.set(0, gateBaseY - 0.74, WORLD_CONSTANTS.GATE_Z - 49.0);
  courtyardSlab.receiveShadow = true;
  scene.add(courtyardSlab);

  // --- 7. MONUMENTAL TRIPLE-ARCH CASTLE GATE AT z = -90.0 (ARCHES = 26.0u, WALLS/TOWERS = 85.0u–115.0u) ---
  const castleGroup = new THREE.Group();
  scene.add(castleGroup);
  const gateZ = WORLD_CONSTANTS.GATE_Z;

  const archRadius = 3.9;
  const springY = WORLD_CONSTANTS.ARCH_HEIGHT - archRadius; // 26.0 - 3.9 = 22.1 exact
  const pierXs = [-16.5, -5.5, 5.5, 16.5];
  const pierGeo = track(new THREE.BoxGeometry(3.2, springY + 1.2, 11.4));
  const pierPlinthGeo = track(new THREE.BoxGeometry(4.1, 4.2, 12.6));
  const pierCapitalGeo = track(new THREE.BoxGeometry(3.9, 1.5, 12.2));

  for (const px of pierXs) {
    const plinth = new THREE.Mesh(pierPlinthGeo, darkTrimStoneMat);
    plinth.position.set(px, gateBaseY + 2.0, gateZ);
    plinth.castShadow = !isSoftwareGl;
    plinth.receiveShadow = true;
    castleGroup.add(plinth);

    const pier = new THREE.Mesh(pierGeo, castleStoneMat);
    pier.position.set(px, gateBaseY + (springY + 1.2) * 0.5, gateZ);
    pier.castShadow = !isSoftwareGl;
    pier.receiveShadow = true;
    castleGroup.add(pier);
    collidableMeshes.push(pier);

    const cap = new THREE.Mesh(pierCapitalGeo, darkTrimStoneMat);
    cap.position.set(px, gateBaseY + springY, gateZ);
    castleGroup.add(cap);
  }

  const archCenters = [-11.0, 0.0, 11.0];
  const gateWallTop = 46.0;
  for (const ax of archCenters) {
    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(ax - 5.5, springY);
    spandrelShape.lineTo(ax - archRadius, springY);
    spandrelShape.absarc(ax, springY, archRadius, Math.PI, 0, true);
    spandrelShape.lineTo(ax + 5.5, springY);
    spandrelShape.lineTo(ax + 5.5, gateWallTop);
    spandrelShape.lineTo(ax - 5.5, gateWallTop);
    spandrelShape.closePath();

    const spandrelGeo = track(
      new THREE.ExtrudeGeometry(spandrelShape, {
        depth: 11.4,
        bevelEnabled: false,
        curveSegments: 22,
      }),
    );
    spandrelGeo.translate(0, 0, -5.7);
    const uvAttr = spandrelGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * 0.06, uvAttr.getY(i) * 0.06);
    }
    const spandrelMesh = new THREE.Mesh(spandrelGeo, castleStoneMat);
    spandrelMesh.position.set(0, gateBaseY, gateZ);
    spandrelMesh.castShadow = !isSoftwareGl;
    spandrelMesh.receiveShadow = true;
    castleGroup.add(spandrelMesh);
    collidableMeshes.push(spandrelMesh);

    const voussoirGeo = track(
      new THREE.TorusGeometry(archRadius + 0.45, 0.62, 10, 24, Math.PI),
    );
    for (const faceZ of [-5.75, 5.75]) {
      const vMesh = new THREE.Mesh(voussoirGeo, darkTrimStoneMat);
      vMesh.position.set(ax, gateBaseY + springY, gateZ + faceZ);
      castleGroup.add(vMesh);
    }
  }

  const corniceGeo = track(new THREE.BoxGeometry(37.2, 2.2, 13.0));
  const cornice = new THREE.Mesh(corniceGeo, darkTrimStoneMat);
  cornice.position.set(0, gateBaseY + gateWallTop + 0.8, gateZ);
  castleGroup.add(cornice);

  const parapetBarGeo = track(new THREE.BoxGeometry(36.5, 3.2, 2.2));
  for (const pz of [-5.0, 5.0]) {
    const pb = new THREE.Mesh(parapetBarGeo, castleStoneMat);
    pb.position.set(0, gateBaseY + gateWallTop + 3.4, gateZ + pz);
    castleGroup.add(pb);
  }

  const gateMerlonGeo = track(new THREE.BoxGeometry(3.4, 3.8, 2.4));
  for (let mx = -15.5; mx <= 15.6; mx += 5.15) {
    for (const pz of [-5.0, 5.0]) {
      const m = new THREE.Mesh(gateMerlonGeo, castleStoneMat);
      m.position.set(mx, gateBaseY + gateWallTop + 6.5, gateZ + pz);
      castleGroup.add(m);
    }
  }

  // --- 8. MONUMENTAL CYLINDRICAL TOWERS & CURTAIN WALLS (85.0u to 115.0u TALL) ---
  const slitMat = track(new THREE.MeshBasicMaterial({ color: 0x0b0f0e }));
  const buildCylindricalTower = (
    tx: number,
    tz: number,
    baseY: number,
    radius: number,
    totalHeight: number,
    merlonCount: number,
  ) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, baseY, tz);
    castleGroup.add(tGroup);

    const crownH = 12.0;
    const shaftHeight = Math.max(20, totalHeight - crownH);

    const skirtGeo = track(
      new THREE.CylinderGeometry(radius * 1.05, radius * 1.26, 14.0, 22),
    );
    const skirt = new THREE.Mesh(skirtGeo, darkTrimStoneMat);
    skirt.position.y = 5.5;
    skirt.receiveShadow = true;
    tGroup.add(skirt);

    const shaftGeo = track(new THREE.CylinderGeometry(radius, radius * 1.05, shaftHeight, 22));
    const shaft = new THREE.Mesh(shaftGeo, castleStoneMat);
    shaft.position.y = shaftHeight * 0.5;
    shaft.castShadow = !isSoftwareGl;
    shaft.receiveShadow = true;
    tGroup.add(shaft);
    collidableMeshes.push(shaft);

    const slitGeo = track(new THREE.BoxGeometry(1.5, 7.2, 1.2));
    for (let s = 0; s < 3; s++) {
      const ang = -0.5 + s * 0.5;
      for (const yFrac of [0.46, 0.72]) {
        const slit = new THREE.Mesh(slitGeo, slitMat);
        slit.position.set(
          Math.sin(ang) * (radius - 0.12),
          shaftHeight * yFrac,
          Math.cos(ang) * (radius - 0.12),
        );
        slit.rotation.y = ang;
        tGroup.add(slit);
      }
    }

    const corbelGeo = track(
      new THREE.CylinderGeometry(radius * 1.18, radius * 1.01, 4.5, 22),
    );
    const corbel = new THREE.Mesh(corbelGeo, darkTrimStoneMat);
    corbel.position.y = shaftHeight + 2.0;
    tGroup.add(corbel);

    const crownDrumGeo = track(
      new THREE.CylinderGeometry(radius * 1.19, radius * 1.18, 4.2, 22),
    );
    const crownDrum = new THREE.Mesh(crownDrumGeo, castleStoneMat);
    crownDrum.position.y = shaftHeight + 6.2;
    tGroup.add(crownDrum);

    const tMerlonGeo = track(new THREE.BoxGeometry(3.2, 4.2, 2.2));
    for (let i = 0; i < merlonCount; i++) {
      const a = (i / merlonCount) * Math.PI * 2;
      const m = new THREE.Mesh(tMerlonGeo, castleStoneMat);
      m.position.set(
        Math.sin(a) * (radius * 1.09),
        shaftHeight + 10.0,
        Math.cos(a) * (radius * 1.09),
      );
      m.rotation.y = a;
      tGroup.add(m);
    }
  };

  buildCylindricalTower(-25.5, gateZ + 1.5, gateBaseY - 2.0, 8.8, 92.0, 12);
  buildCylindricalTower(25.5, gateZ + 1.5, gateBaseY - 2.0, 9.2, 96.0, 12);

  const curtainH = WORLD_CONSTANTS.CASTLE_WALL_HEIGHT;
  const flankWallGeo = track(new THREE.BoxGeometry(38.0, curtainH, 10.5));
  const flankMerlonGeo = track(new THREE.BoxGeometry(4.2, 4.5, 3.2));
  for (const side of [-1, 1]) {
    const fw = new THREE.Mesh(flankWallGeo, castleStoneMat);
    fw.position.set(side * 46.5, gateBaseY + curtainH * 0.5 - 3.0, gateZ + 4.5);
    fw.rotation.y = side * -0.18;
    fw.receiveShadow = true;
    castleGroup.add(fw);

    for (let k = -2; k <= 2; k++) {
      const fm = new THREE.Mesh(flankMerlonGeo, darkTrimStoneMat);
      fm.position.set(side * (46.5 + k * 6.8), gateBaseY + curtainH - 0.6, gateZ + 8.5);
      castleGroup.add(fm);
    }

    buildCylindricalTower(side * 66.0, gateZ + 9.5, gateBaseY - 4.0, 11.8, 106.0, 14);
  }

  const innerWallGeo = track(new THREE.BoxGeometry(9.0, curtainH, 92.0));
  for (const side of [-1, 1]) {
    const iw = new THREE.Mesh(innerWallGeo, castleStoneMat);
    iw.position.set(side * 48.0, gateBaseY + curtainH * 0.5 - 2.0, gateZ - 46.0);
    castleGroup.add(iw);
  }

  const keepWallGeo = track(new THREE.BoxGeometry(118.0, 94.0, 22.0));
  const keepWall = new THREE.Mesh(keepWallGeo, castleStoneMat);
  keepWall.position.set(0, gateBaseY + 45.0, gateZ - 98.0);
  castleGroup.add(keepWall);

  buildCylindricalTower(-46.0, gateZ - 90.0, gateBaseY - 2.0, 12.2, 112.0, 14);
  buildCylindricalTower(48.0, gateZ - 92.0, gateBaseY - 2.0, 12.8, 115.0, 14);

  const spireGeo = track(new THREE.ConeGeometry(5.5, 28.0, 10));
  for (const sx of [-28, 30, -68, 68]) {
    const spire = new THREE.Mesh(spireGeo, darkTrimStoneMat);
    spire.position.set(sx, gateBaseY + 105.0, gateZ - 98.0);
    castleGroup.add(spire);
  }

  // --- 9. COLOSSAL TWISTED DEAD TREE BEHIND THE TRIPLE ARCHES (0, y, -155) ---
  const deadTreeGroup = new THREE.Group();
  deadTreeGroup.position.set(0, gateBaseY - 1.5, -155.0);
  scene.add(deadTreeGroup);

  const addGnarledBranch = (
    pts: [number, number, number][],
    rStart: number,
    rEnd: number,
    radialSegs: number,
    tubularSegs: number,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = track(new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const center = curve.getPointAt(t);
      const radius = rStart + (rEnd - rStart) * Math.pow(t, 0.78);
      const flare = t < 0.14 ? 1 + (0.14 - t) * 3.2 : 1;
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        const rNoise = 1 + Math.sin(j * 2.5 + i * 0.7) * 0.12;
        const scale = radius * flare * rNoise;
        pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
      }
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, deadTreeMat);
    deadTreeGroup.add(mesh);
  };

  addGnarledBranch(
    [
      [1.2, 0, 1.5],
      [-2.0, 28, 0.5],
      [-7.0, 58, -1.5],
      [-14.5, 92, 2.5],
      [-21.0, 120, 4.5],
      [-26.0, 136, 6.0],
    ],
    7.8,
    0.85,
    10,
    24,
  );
  addGnarledBranch(
    [
      [-4.8, 52, -0.5],
      [12.0, 72, 4.0],
      [35.0, 88, 8.0],
      [58.0, 102, 5.5],
      [74.0, 114, 1.5],
    ],
    4.2,
    0.55,
    8,
    18,
  );
  addGnarledBranch(
    [
      [-11.0, 78, 1.0],
      [-28.0, 95, -4.5],
      [-48.0, 112, -1.5],
      [-64.0, 124, 3.5],
    ],
    3.0,
    0.45,
    7,
    14,
  );
  const subBranches: [number, number, number][][] = [
    [
      [24.0, 80, 6.0],
      [34.0, 96, 11.5],
      [42.0, 114, 13.0],
    ],
    [
      [42.0, 92, 6.8],
      [56.0, 86, 14.0],
      [70.0, 90, 18.5],
    ],
    [
      [-14.0, 90, 2.2],
      [-3.5, 110, 7.0],
      [11.0, 128, 6.2],
    ],
    [
      [-18.0, 106, 3.5],
      [-32.0, 116, 10.0],
      [-43.0, 130, 14.0],
    ],
  ];
  for (const pts of subBranches) {
    addGnarledBranch(pts, 1.75, 0.28, 6, 10);
  }

  // --- 10. 960+ MIXED TALL TREES (35–70u) + CONTACT SHADOWS (THREE.InstancedMesh) ---
  const pineTrees = env.trees.filter((t) => t.kind === 'pine');
  const broadleafTrees = env.trees.filter((t) => t.kind === 'broadleaf');

  // Shared Contact Shadow AO disc geometry & material for grounding trees and boulders seamlessly
  const contactDiscGeo = track(new THREE.PlaneGeometry(1, 1));
  contactDiscGeo.rotateX(-Math.PI / 2);
  const contactDiscMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );

  const treeColor = new THREE.Color();

  // 10A. ~580 Dark Dense Conifer Pines (35–70u tall)
  const pineCount = pineTrees.length;
  // Extend trunk -0.06 below origin so even on steep ravine slopes the base stays firmly rooted in the soil!
  const pineTrunkGeo = track(new THREE.CylinderGeometry(0.011, 0.036, 0.92, 7));
  pineTrunkGeo.translate(0, 0.4, 0);
  const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pineCount);

  const tierSpecs = [
    { y: 0.27, r: 0.195, h: 0.26 },
    { y: 0.42, r: 0.168, h: 0.24 },
    { y: 0.57, r: 0.14, h: 0.22 },
    { y: 0.72, r: 0.106, h: 0.2 },
    { y: 0.88, r: 0.064, h: 0.24 },
  ];

  const pineTierInsts: THREE.InstancedMesh[] = [];
  for (let t = 0; t < tierSpecs.length; t++) {
    const spec = tierSpecs[t];
    const coneGeo = track(new THREE.ConeGeometry(spec.r, spec.h, 8, 1, false));
    const cPos = coneGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < cPos.count; v++) {
      const cy = cPos.getY(v);
      if (cy < 0) {
        const cx = cPos.getX(v);
        const cz = cPos.getZ(v);
        const ang = Math.atan2(cz, cx);
        const boughFlare = 0.84 + 0.24 * Math.sin(ang * 5.0 + t * 1.9);
        cPos.setXYZ(v, cx * boughFlare, cy - Math.abs(Math.cos(ang * 3.0)) * 0.018, cz * boughFlare);
      }
    }
    coneGeo.computeVertexNormals();
    const inst = new THREE.InstancedMesh(coneGeo, pineNeedlesMat, pineCount);
    inst.castShadow = !isSoftwareGl;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    scene.add(inst);
    pineTierInsts.push(inst);
  }

  const _trunkEuler = new THREE.Euler();
  const _trunkUp = new THREE.Vector3();
  for (let i = 0; i < pineCount; i++) {
    const p = pineTrees[i];
    const py = getTerrainHeight(p.x, p.z) - 0.55;

    _trunkEuler.set(p.tiltX, p.rotY, p.tiltZ, 'XYZ');
    _trunkUp.set(0, 1, 0).applyEuler(_trunkEuler);

    dummyObj.position.set(p.x, py, p.z);
    dummyObj.rotation.copy(_trunkEuler);
    dummyObj.scale.setScalar(p.height);
    dummyObj.updateMatrix();
    pineTrunkInst.setMatrixAt(i, dummyObj.matrix);

    treeColor.setHSL(0.32 + (p.shade - 0.5) * 0.05, 0.24 + p.shade * 0.1, 0.2 + p.shade * 0.14);
    for (let t = 0; t < tierSpecs.length; t++) {
      const spec = tierSpecs[t];
      const distAlongTrunk = spec.y * p.height;
      // Place every foliage cone strictly centered along the tilted trunk axis (zero detached floating cones!)
      dummyObj.position.set(
        p.x + _trunkUp.x * distAlongTrunk,
        py + _trunkUp.y * distAlongTrunk,
        p.z + _trunkUp.z * distAlongTrunk,
      );
      dummyObj.rotation.set(p.tiltX, p.rotY + t * 0.62, p.tiltZ);
      dummyObj.scale.setScalar(p.height);
      dummyObj.updateMatrix();
      pineTierInsts[t].setMatrixAt(i, dummyObj.matrix);
      pineTierInsts[t].setColorAt(i, treeColor);
    }
  }
  pineTrunkInst.instanceMatrix.needsUpdate = true;
  pineTrunkInst.castShadow = !isSoftwareGl;
  pineTrunkInst.frustumCulled = false;
  scene.add(pineTrunkInst);
  for (const inst of pineTierInsts) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }

  // 10B. ~380 Tall Branched Gothic Woodland Trees (35–70u tall, dramatic dark silhouettes in mist & night!)
  const darkWoodlandBarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1716,
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.26,
      roughnessMap: textures.woodRoughness,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.1,
    }),
  );

  const gTreeCount = broadleafTrees.length;
  const gTrunkGeo = track(new THREE.CylinderGeometry(0.012, 0.032, 0.95, 7));
  gTrunkGeo.translate(0, 0.475, 0);
  const gBranchGeo = track(new THREE.CylinderGeometry(0.003, 0.013, 0.35, 5));
  gBranchGeo.translate(0, 0.175, 0);
  const gTwigGeo = track(new THREE.CylinderGeometry(0.0018, 0.006, 0.23, 4));
  gTwigGeo.translate(0, 0.115, 0);

  const gTrunkInst = new THREE.InstancedMesh(gTrunkGeo, darkWoodlandBarkMat, gTreeCount);
  const gBranchInst = new THREE.InstancedMesh(gBranchGeo, darkWoodlandBarkMat, gTreeCount * 4);
  const gTwigInst = new THREE.InstancedMesh(gTwigGeo, darkWoodlandBarkMat, gTreeCount * 4);

  const branchSpecs = [
    { y: 0.46, tiltZ: 0.64, yaw: 0.0, sc: 1.0 },
    { y: 0.57, tiltZ: 0.58, yaw: 2.1, sc: 0.92 },
    { y: 0.68, tiltZ: 0.52, yaw: 4.15, sc: 0.85 },
    { y: 0.79, tiltZ: 0.44, yaw: 1.05, sc: 0.72 },
  ];
  const _branchQuat = new THREE.Quaternion();
  const _branchEuler = new THREE.Euler();

  for (let i = 0; i < gTreeCount; i++) {
    const gt = broadleafTrees[i];
    const gy = getTerrainHeight(gt.x, gt.z) - 0.3;

    dummyObj.position.set(gt.x, gy, gt.z);
    dummyObj.rotation.set(gt.tiltX, gt.rotY, gt.tiltZ);
    dummyObj.scale.setScalar(gt.height);
    dummyObj.updateMatrix();
    gTrunkInst.setMatrixAt(i, dummyObj.matrix);

    for (let b = 0; b < 4; b++) {
      const sp = branchSpecs[b];
      const by = gy + sp.y * gt.height;
      const bYaw = gt.rotY + sp.yaw;
      _branchEuler.set(gt.tiltX, bYaw, sp.tiltZ + gt.tiltZ, 'YXZ');
      _branchQuat.setFromEuler(_branchEuler);
      dummyObj.position.set(gt.x, by, gt.z);
      dummyObj.quaternion.copy(_branchQuat);
      dummyObj.scale.setScalar(gt.height * sp.sc);
      dummyObj.updateMatrix();
      gBranchInst.setMatrixAt(i * 4 + b, dummyObj.matrix);

      const tipDist = 0.25 * gt.height * sp.sc;
      const tipX = gt.x - Math.sin(sp.tiltZ) * Math.cos(bYaw) * tipDist;
      const tipY = by + Math.cos(sp.tiltZ) * tipDist;
      const tipZ = gt.z + Math.sin(sp.tiltZ) * Math.sin(bYaw) * tipDist;
      _branchEuler.set(0.18, bYaw + 0.55, sp.tiltZ * 0.65, 'YXZ');
      _branchQuat.setFromEuler(_branchEuler);
      dummyObj.position.set(tipX, tipY, tipZ);
      dummyObj.quaternion.copy(_branchQuat);
      dummyObj.scale.setScalar(gt.height * sp.sc * 0.85);
      dummyObj.updateMatrix();
      gTwigInst.setMatrixAt(i * 4 + b, dummyObj.matrix);
    }
  }
  gTrunkInst.instanceMatrix.needsUpdate = true;
  gBranchInst.instanceMatrix.needsUpdate = true;
  gTwigInst.instanceMatrix.needsUpdate = true;
  gTrunkInst.castShadow = !isSoftwareGl;
  gTrunkInst.frustumCulled = false;
  gBranchInst.frustumCulled = false;
  gTwigInst.frustumCulled = false;
  scene.add(gTrunkInst, gBranchInst, gTwigInst);

  // Ground Contact Shadows under ALL 960 trees & 360 mossy boulders (eliminates floating look!)
  const totalContactCount = env.trees.length + env.rocks.length;
  const contactInst = new THREE.InstancedMesh(contactDiscGeo, contactDiscMat, totalContactCount);
  let cIdx = 0;
  for (let i = 0; i < env.trees.length; i++) {
    const t = env.trees[i];
    const ty = getTerrainHeight(t.x, t.z) + 0.08;
    const rad = t.trunkRadius * 6.8;
    dummyObj.position.set(t.x, ty, t.z);
    dummyObj.rotation.set(0, t.rotY, 0);
    dummyObj.scale.set(rad, 1, rad);
    dummyObj.updateMatrix();
    contactInst.setMatrixAt(cIdx++, dummyObj.matrix);
  }
  for (let i = 0; i < env.rocks.length; i++) {
    const r = env.rocks[i];
    const ry = getTerrainHeight(r.x, r.z) + 0.07;
    const rad = Math.max(r.scaleX, r.scaleZ) * 2.35;
    dummyObj.position.set(r.x, ry, r.z);
    dummyObj.rotation.set(0, r.rotY, 0);
    dummyObj.scale.set(rad, 1, rad);
    dummyObj.updateMatrix();
    contactInst.setMatrixAt(cIdx++, dummyObj.matrix);
  }
  contactInst.instanceMatrix.needsUpdate = true;
  contactInst.frustumCulled = false;
  scene.add(contactInst);

  // --- 11. 26,400+ WILD TALL GRASS & FERN TUFTS WITH PHYSICAL PLAYER PARTING ---
  const grassCount = WORLD_LAYOUT_CONSTANTS.GRASS_TARGET_COUNT; // 26,400!
  const tuftGeo = track(createWildGrassTuftGeometry());
  const grassUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, WORLD_CONSTANTS.SPAWN_Z) },
  };
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x546945,
      roughness: 0.92,
      metalness: 0.01,
      side: THREE.DoubleSide,
    }),
  );
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uPlayerPos = grassUniforms.uPlayerPos;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform vec3 uPlayerPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float hFrac = clamp(position.y, 0.0, 1.2);
         float bend = hFrac * hFrac;

         // Multi-frequency organic forest wind waves
         float windPhase = uTime * 1.85 + instOrigin.x * 0.11 + instOrigin.z * 0.09;
         transformed.x += (sin(windPhase) * 0.28 + sin(windPhase * 2.3) * 0.09) * bend;
         transformed.z += cos(uTime * 1.4 + instOrigin.z * 0.13) * 0.2 * bend;

         // Physical Player-Parting Displacement: blades push radially outward & down as player walks through!
         vec2 toGrass = instOrigin.xz - uPlayerPos.xz;
         float distToPlayer = length(toGrass);
         float interactRadius = 4.2;
         if (distToPlayer < interactRadius && distToPlayer > 0.001) {
           float push = (1.0 - distToPlayer / interactRadius);
           push = push * push * hFrac;
           vec2 pushDir = toGrass / distToPlayer;
           // Convert world push into instance local space approx (horizontal push dominates)
           transformed.x += pushDir.x * push * 1.65;
           transformed.z += pushDir.y * push * 1.65;
           transformed.y -= push * 0.55;
         }`,
      );
  };

  const grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, grassCount);
  const grassColor = new THREE.Color();
  let gIdx = 0;

  // Populate 26,400 dense tufts: 45% bordering sinuous dirt trails & Manor grounds, 55% lush forest floor!
  for (let attempt = 0; attempt < grassCount * 6 && gIdx < grassCount; attempt++) {
    let gx: number;
    let gz: number;
    const mode = rand();

    if (mode < 0.34) {
      // Concentrated lush tall grass lining the Manor trail, bridge flanks & broken stone walls!
      const ang = rand() * Math.PI * 2;
      const rad = 18 + Math.pow(rand(), 0.7) * 320;
      gx = Math.cos(ang) * rad + 45;
      gz = Math.sin(ang) * rad + 110;
    } else if (mode < 0.56) {
      // Dense meadow around the Manor clearing, Lake bank & Swamp edges
      gx = WORLD_LAYOUT_CONSTANTS.MANOR_X + (rand() - 0.5) * 260;
      gz = WORLD_LAYOUT_CONSTANTS.MANOR_Z + (rand() - 0.5) * 260;
    } else if (mode < 0.78) {
      // Mid-ring expansive forest floor (1800x1800)
      gx = (rand() - 0.5) * 1850;
      gz = (rand() - 0.5) * 1850;
    } else {
      // Outer frontier wilderness across the expanded 4800x4800 continent
      gx = (rand() - 0.5) * 3800;
      gz = (rand() - 0.5) * 3800;
    }

    if (Math.abs(gx) > 2240 || Math.abs(gz) > 2240) continue;
    // Never grow on the stone bridge deck or inner castle courtyard
    if (
      gz >= WORLD_CONSTANTS.GATE_Z - 4 &&
      gz <= WORLD_CONSTANTS.BRIDGE_START_Z + 2 &&
      Math.abs(gx) < WORLD_CONSTANTS.BRIDGE_HALF_WIDTH + 1.8
    ) {
      continue;
    }
    if (gz < WORLD_CONSTANTS.GATE_Z && gz > -205 && Math.abs(gx) < 55) continue;
    // Keep ALL packed dirt trails & roads 100% clean of grass!
    const tInf = trailInfluenceAt(gx, gz);
    if (tInf > 0.22) continue;
    // Skip inside Manor building footprint
    const dxM = gx - WORLD_LAYOUT_CONSTANTS.MANOR_X;
    const dzM = gz - WORLD_LAYOUT_CONSTANTS.MANOR_Z;
    if (Math.hypot(dxM, dzM) < 28) continue;

    // Never spawn woodland tall grass inside River/Lake/Sea, coastal beach sand, open SE flowering meadow, or Northern mountain peaks
    const gHydro = getHydrologyAt(gx, gz);
    if (gHydro.rawY < WATER_LEVEL + 0.55 || gHydro.coastSandInfluence > 0.34 || gHydro.seaInfluence > 0.08) {
      continue;
    }
    const gBiomes = getContinentalBiomeWeights(gx, gz);
    // Keep generic woodland grass out of the SE flowering meadow, Northern amber highlands & far Northern mountains
    if (gBiomes.southMeadow > 0.2 || gBiomes.northAmber > 0.25 || gBiomes.northMountain > 0.18) continue;

    const gy = gHydro.rawY;
    dummyObj.position.set(gx, gy - 0.06, gz);
    dummyObj.rotation.set(0, rand() * Math.PI * 2, 0);
    // Tall wild grass (1.3u to 2.8u tall compared to 4.3u character!)
    const scXZ = 0.85 + rand() * 1.15;
    const scY = (1.15 + rand() * 1.45) * (tInf > 0.08 ? 1.08 : 1.0);
    dummyObj.scale.set(scXZ, scY, scXZ);
    dummyObj.updateMatrix();
    grassInst.setMatrixAt(gIdx, dummyObj.matrix);

    if (gBiomes.northAmber > 0.4) {
      // Warm amber-orange highland wild grass tufts in the North!
      grassColor.setHSL(0.08 + (rand() - 0.5) * 0.03, 0.52 + rand() * 0.16, 0.26 + rand() * 0.12);
    } else {
      grassColor.setHSL(0.27 + (rand() - 0.5) * 0.07, 0.24 + rand() * 0.16, 0.16 + rand() * 0.15);
    }
    grassInst.setColorAt(gIdx, grassColor);
    gIdx++;
  }
  grassInst.count = gIdx;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.frustumCulled = false;
  scene.add(grassInst);

  // --- 12. 1,100+ MOSSY BOULDERS & 520+ BROKEN ANCIENT STONE WALLS (DRESSED WITH IMAGE 3 STONE TEXTURE!) ---
  const mossyBoulderMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.customStoneAlbedo,
      bumpMap: textures.customStoneBump,
      bumpScale: 0.44,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.1,
      color: 0x8f9a88,
    }),
  );
  const brokenRuinWallMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.customStoneAlbedo,
      bumpMap: textures.customStoneBump,
      bumpScale: 0.42,
      roughness: 0.91,
      metalness: 0.04,
      color: 0xa6a49a,
    }),
  );
  const boulderGeo = track(new THREE.SphereGeometry(1.0, 16, 12));
  const bPos = boulderGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const by = bPos.getY(i);
    const bz = bPos.getZ(i);
    const n =
      0.84 +
      0.16 * Math.sin(bx * 2.4 + by * 2.1) * Math.cos(bz * 2.3) +
      0.07 * Math.cos(bx * 4.5 - bz * 3.8);
    bPos.setXYZ(i, bx * n, by * n * 0.68, bz * n);
  }
  boulderGeo.computeVertexNormals();

  const boulderInst = new THREE.InstancedMesh(boulderGeo, mossyBoulderMat, env.rocks.length);
  const rockColor = new THREE.Color();
  for (let i = 0; i < env.rocks.length; i++) {
    const r = env.rocks[i];
    const ry = getTerrainHeight(r.x, r.z);
    dummyObj.position.set(r.x, ry + r.scaleY * 0.22, r.z);
    dummyObj.rotation.set(r.rotX, r.rotY, r.rotZ);
    dummyObj.scale.set(r.scaleX, r.scaleY, r.scaleZ);
    dummyObj.updateMatrix();
    boulderInst.setMatrixAt(i, dummyObj.matrix);
    rockColor.setHSL(0.24 + (r.shade - 0.5) * 0.06, 0.14 + r.shade * 0.1, 0.36 + r.shade * 0.22);
    boulderInst.setColorAt(i, rockColor);
  }
  boulderInst.instanceMatrix.needsUpdate = true;
  if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
  boulderInst.receiveShadow = true;
  boulderInst.castShadow = !isSoftwareGl;
  boulderInst.frustumCulled = false;
  scene.add(boulderInst);

  // 520+ Low Broken Stone Walls lining the sinuous dirt trails & Manor grounds (Image 3 masonry!)
  const wallUnitGeo = track(new THREE.BoxGeometry(1.0, 1.0, 1.0));
  const brokenWallInst = new THREE.InstancedMesh(wallUnitGeo, brokenRuinWallMat, env.stoneWalls.length);
  const brokenCapInst = new THREE.InstancedMesh(wallUnitGeo, darkTrimStoneMat, env.stoneWalls.length);
  for (let i = 0; i < env.stoneWalls.length; i++) {
    const w = env.stoneWalls[i];
    const wy = getTerrainHeight(w.x, w.z);
    dummyObj.position.set(w.x, wy + w.height * 0.42, w.z);
    dummyObj.rotation.set(0, w.yaw, (w.brokenFactor - 0.5) * 0.05);
    dummyObj.scale.set(w.length, w.height, w.thickness);
    dummyObj.updateMatrix();
    brokenWallInst.setMatrixAt(i, dummyObj.matrix);

    // Partial weathered jagged top stone course (broken medieval ruin look)
    const capLen = w.length * (0.45 + w.brokenFactor * 0.42);
    const capOff = (w.brokenFactor - 0.5) * w.length * 0.25;
    dummyObj.position.set(
      w.x + Math.cos(w.yaw) * capOff,
      wy + w.height * 0.94,
      w.z - Math.sin(w.yaw) * capOff,
    );
    dummyObj.rotation.set(0, w.yaw, (0.5 - w.brokenFactor) * 0.08);
    dummyObj.scale.set(capLen, 0.48, w.thickness * 1.12);
    dummyObj.updateMatrix();
    brokenCapInst.setMatrixAt(i, dummyObj.matrix);
  }
  brokenWallInst.instanceMatrix.needsUpdate = true;
  brokenCapInst.instanceMatrix.needsUpdate = true;
  brokenWallInst.receiveShadow = true;
  brokenWallInst.castShadow = !isSoftwareGl;
  brokenWallInst.frustumCulled = false;
  brokenCapInst.frustumCulled = false;
  scene.add(brokenWallInst, brokenCapInst);

  // --- 13. 19 WARM FOREST TRAIL & DISTANT WOODLAND LANTERNS (BLOOM TARGETS!) ---
  const lanternBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 3.4,
      roughness: 0.2,
    }),
  );
  const lanternHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const lanternPostGeo = track(new THREE.CylinderGeometry(0.12, 0.18, 5.2, 6));
  const lanternBulbGeo = track(new THREE.BoxGeometry(0.54, 0.72, 0.54));
  const lanternHaloGeo = track(new THREE.SphereGeometry(1.85, 10, 8));
  const forestLanternHalos: THREE.Mesh[] = [];
  const trailLanternLights: THREE.PointLight[] = [];

  for (let i = 0; i < env.lanterns.length; i++) {
    const l = env.lanterns[i];
    const ly = getTerrainHeight(l.x, l.z);
    if (l.isPost) {
      const post = new THREE.Mesh(lanternPostGeo, ironMat);
      post.position.set(l.x, ly + l.height * 0.5, l.z);
      scene.add(post);
    }

    const bulb = new THREE.Mesh(lanternBulbGeo, lanternBulbMat);
    bulb.position.set(l.x, ly + l.height, l.z);
    scene.add(bulb);

    const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
    halo.position.set(l.x, ly + l.height, l.z);
    scene.add(halo);
    forestLanternHalos.push(halo);

    // Add real dynamic PointLights to the first 3 key dirt-trail lanterns along the SE Manor road
    if (l.isPost && i < 3) {
      const pt = new THREE.PointLight(0xffad48, 28.0, 44.0, 1.7);
      pt.position.set(l.x, ly + l.height + 0.3, l.z);
      scene.add(pt);
      trailLanternLights.push(pt);
    }
  }

  // --- 14. ANCIENT 3-STORY TIMBER & STONE MANOR AT (132, y, 224) ALONG THE SE DIRT TRAIL ---
  const manorGroup = new THREE.Group();
  const manorBaseY = getTerrainHeight(WORLD_LAYOUT_CONSTANTS.MANOR_X, WORLD_LAYOUT_CONSTANTS.MANOR_Z);
  manorGroup.position.set(
    WORLD_LAYOUT_CONSTANTS.MANOR_X,
    manorBaseY - 0.4,
    WORLD_LAYOUT_CONSTANTS.MANOR_Z,
  );
  manorGroup.rotation.y = WORLD_LAYOUT_CONSTANTS.MANOR_YAW;
  scene.add(manorGroup);

  const manorTimberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f3126,
      map: textures.manorTimberAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.2,
      roughnessMap: textures.woodRoughness,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  const manorDarkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x221a14,
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );
  const manorStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x706e69,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.26,
      roughnessMap: textures.stoneRoughness,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const manorWindowLitMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.manorWindowLit,
      emissive: new THREE.Color(0xffaa44),
      emissiveMap: textures.manorWindowLit,
      emissiveIntensity: 2.2,
      roughness: 0.25,
      metalness: 0.08,
    }),
  );
  const manorWindowDimMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.manorWindowDim,
      roughness: 0.22,
      metalness: 0.18,
    }),
  );

  const mFound = new THREE.Mesh(track(new THREE.BoxGeometry(38.0, 9.0, 19.5)), manorStoneMat);
  mFound.position.set(0, -1.5, 0);
  mFound.receiveShadow = true;
  manorGroup.add(mFound);

  const mStoneFirst = new THREE.Mesh(track(new THREE.BoxGeometry(36.0, 6.4, 17.5)), manorStoneMat);
  mStoneFirst.position.set(0, 5.5, 0);
  mStoneFirst.castShadow = !isSoftwareGl;
  mStoneFirst.receiveShadow = true;
  manorGroup.add(mStoneFirst);
  collidableMeshes.push(mStoneFirst);

  const mUpperWings = new THREE.Mesh(track(new THREE.BoxGeometry(35.4, 13.8, 16.8)), manorTimberMat);
  mUpperWings.position.set(0, 15.4, 0);
  mUpperWings.castShadow = !isSoftwareGl;
  mUpperWings.receiveShadow = true;
  manorGroup.add(mUpperWings);
  collidableMeshes.push(mUpperWings);

  const mCenterBay = new THREE.Mesh(track(new THREE.BoxGeometry(12.6, 23.2, 4.8)), manorTimberMat);
  mCenterBay.position.set(0, 14.0, 9.2);
  mCenterBay.castShadow = !isSoftwareGl;
  mCenterBay.receiveShadow = true;
  manorGroup.add(mCenterBay);

  const mPierGeo = track(new THREE.BoxGeometry(2.1, 8.6, 2.2));
  for (const sx of [-6.0, 6.0]) {
    const pier = new THREE.Mesh(mPierGeo, manorStoneMat);
    pier.position.set(sx, 5.8, 10.7);
    manorGroup.add(pier);
  }

  const mCorniceWide = track(new THREE.BoxGeometry(36.8, 1.0, 18.0));
  for (const cy of [8.7, 15.5, 22.2]) {
    const c = new THREE.Mesh(mCorniceWide, manorDarkTrimMat);
    c.position.set(0, cy, 0);
    manorGroup.add(c);
  }
  const mCenterCornice = track(new THREE.BoxGeometry(14.2, 1.15, 6.0));
  for (const cy of [9.7, 17.2, 25.0]) {
    const cc = new THREE.Mesh(mCenterCornice, manorDarkTrimMat);
    cc.position.set(0, cy, 9.4);
    manorGroup.add(cc);
  }
  const mCenterPillarGeo = track(new THREE.BoxGeometry(0.9, 15.4, 1.0));
  for (const px of [-5.8, 5.8]) {
    const pil = new THREE.Mesh(mCenterPillarGeo, manorDarkTrimMat);
    pil.position.set(px, 17.4, 11.35);
    manorGroup.add(pil);
  }

  const mMainRoof = new THREE.Mesh(track(new THREE.ConeGeometry(26.2, 5.6, 4)), manorDarkTrimMat);
  mMainRoof.rotation.y = Math.PI / 4;
  mMainRoof.scale.set(1.06, 1.0, 0.56);
  mMainRoof.position.set(0, 25.0, 0);
  manorGroup.add(mMainRoof);

  const mPorticoRoof = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 1.4, 7.2)), manorDarkTrimMat);
  mPorticoRoof.position.set(0, 25.9, 9.4);
  manorGroup.add(mPorticoRoof);

  const mDoorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 5.4, 0.8)), manorDarkTrimMat);
  mDoorFrame.position.set(0, 5.2, 11.3);
  manorGroup.add(mDoorFrame);

  const mStairStepGeo = track(new THREE.BoxGeometry(7.8, 0.72, 1.25));
  for (let s = 0; s < 8; s++) {
    const step = new THREE.Mesh(mStairStepGeo, stairStoneMat);
    step.position.set(0, 2.75 - s * 0.55, 11.9 + s * 1.05);
    step.receiveShadow = true;
    manorGroup.add(step);
  }
  const mCheekGeo = track(new THREE.BoxGeometry(1.5, 4.4, 9.4));
  for (const sx of [-4.5, 4.5]) {
    const cheek = new THREE.Mesh(mCheekGeo, manorStoneMat);
    cheek.position.set(sx, 2.1, 15.5);
    cheek.rotation.x = 0.24;
    manorGroup.add(cheek);
  }

  const porchLanternGeo = track(new THREE.BoxGeometry(0.58, 0.98, 0.58));
  const porchLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe09c,
      emissive: new THREE.Color(0xffaa3c),
      emissiveIntensity: 3.6,
    }),
  );
  for (const sx of [-3.4, 3.4]) {
    const lamp = new THREE.Mesh(porchLanternGeo, porchLanternMat);
    lamp.position.set(sx, 6.2, 11.75);
    manorGroup.add(lamp);
  }
  const manorPorchLight = new THREE.PointLight(0xffa442, 65.0, 68.0, 1.45);
  manorPorchLight.position.set(0, 6.8, 14.5);
  manorGroup.add(manorPorchLight);

  const addManorWindow = (wx: number, wy: number, wz: number, w: number, h: number, lit: boolean) => {
    const winMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, h)),
      lit ? manorWindowLitMat : manorWindowDimMat,
    );
    winMesh.position.set(wx, wy, wz);
    manorGroup.add(winMesh);
  };
  for (const wx of [-3.6, -1.2, 1.2, 3.6]) {
    addManorWindow(wx, 21.0, 11.65, 1.75, 4.4, true);
  }
  addManorWindow(0, 13.5, 11.65, 4.2, 4.8, true);
  addManorWindow(-3.6, 13.5, 11.65, 2.1, 4.5, false);
  addManorWindow(3.6, 13.5, 11.65, 2.1, 4.5, false);

  const wingWindows: [number, number, boolean][] = [
    [-13.8, 19.3, false],
    [-10.0, 19.3, true],
    [-13.8, 12.5, true],
    [-10.0, 12.5, false],
    [-13.0, 5.5, true],
    [-9.0, 5.5, true],
    [10.0, 19.3, false],
    [13.8, 19.3, true],
    [10.0, 12.5, false],
    [13.8, 12.5, true],
    [9.4, 5.5, false],
    [13.4, 5.5, true],
  ];
  for (const [wx, wy, lit] of wingWindows) {
    addManorWindow(wx, wy, 8.82, 2.5, 3.8, lit);
  }

  // --- 14B. COSTA DO MAR: REDESIGNED BEACH, WATCHTOWER WITH PALM CROWN, SUNKEN VINE ARCHES & STONE GUARDIAN STATUES ---
  const coastalRuins = createCoastalBeachRuins(scene, textures, collidableMeshes, isSoftwareGl);

  // --- 15. CLEAN PHYSICAL FLASHLIGHT RIG [F]: PURE SpotLight ONLY (ZERO SOLID CONE / SPHERE MESH, castShadow = false!) ---
  const flashlightGroup = new THREE.Group();
  flashlightGroup.visible = false;
  scene.add(flashlightGroup);

  // Clean non-shadow-casting physical SpotLight calibrated for crisp dark-forest reach without glare
  const flashlightSpot = new THREE.SpotLight(0xfff1d4, 0, 75.0, Math.PI / 3.5, 0.9, 0.65);
  flashlightSpot.castShadow = false;
  flashlightSpot.position.set(0, 0, 0);
  flashlightSpot.target.position.set(0, 0, -28);
  flashlightGroup.add(flashlightSpot);
  flashlightGroup.add(flashlightSpot.target);

  let flashlightOn = false;
  const _flashLookTarget = new THREE.Vector3();

  const setFlashlight = (on: boolean) => {
    flashlightOn = on;
    flashlightGroup.visible = on;
    flashlightSpot.intensity = on ? 28.0 : 0.0;
    waterUniforms.uFlashOn.value = on ? 1.0 : 0.0;
  };

  const updateFlashlight = (origin: THREE.Vector3, dir: THREE.Vector3, _time: number) => {
    if (!flashlightOn) return;
    flashlightGroup.position.copy(origin);
    // Object3D.lookAt points +Z toward target; looking at (origin - dir*25) aligns -Z EXACTLY along +dir (preserving BOTH yaw & pitch!)
    _flashLookTarget.copy(origin).addScaledVector(dir, -25.0);
    flashlightGroup.lookAt(_flashLookTarget);
    flashlightGroup.updateMatrixWorld(true);

    waterUniforms.uFlashPos.value.copy(origin);
    waterUniforms.uFlashDir.value.copy(dir).normalize();
  };

  // --- 16. SCALED SPRING-MOUNTED TRAINING DUMMY (~4.6u TALL MATCHING 4.3u XBOT) + CUSTOM ENEMY/GANKI .GLB SLOT ---
  const dummyScale = WORLD_CONSTANTS.CHARACTER_HEIGHT / 1.8;
  const dummyBaseY = getTerrainHeight(WORLD_CONSTANTS.DUMMY_X, WORLD_CONSTANTS.DUMMY_Z);
  const dummyRoot = new THREE.Group();
  dummyRoot.position.set(WORLD_CONSTANTS.DUMMY_X, dummyBaseY, WORLD_CONSTANTS.DUMMY_Z);
  scene.add(dummyRoot);

  const defaultDummyGroup = new THREE.Group();
  defaultDummyGroup.name = 'DefaultTrainingDummyGroup';
  defaultDummyGroup.scale.setScalar(dummyScale);
  dummyRoot.add(defaultDummyGroup);

  const dummyPlinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.68, 0.82, 0.24, 12)),
    darkTrimStoneMat,
  );
  dummyPlinth.position.y = 0.12;
  dummyPlinth.receiveShadow = true;
  defaultDummyGroup.add(dummyPlinth);

  const dummyPivot = new THREE.Group();
  dummyPivot.position.y = 0.22;
  defaultDummyGroup.add(dummyPivot);

  // Imported Enemy / Ganki .GLB container (1:1 World Units, grounded at exact Y = 0)
  const customEnemyPivot = new THREE.Group();
  customEnemyPivot.name = 'CustomEnemyGLBPivot';
  customEnemyPivot.visible = false;
  dummyRoot.add(customEnemyPivot);

  const enemyShadowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(3.6, 3.6)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    ),
  );
  enemyShadowMesh.rotation.x = -Math.PI / 2;
  enemyShadowMesh.position.y = 0.05;
  customEnemyPivot.add(enemyShadowMesh);

  let customEnemyGlb: LoadedGlbInstance | null = null;

  const setCustomEnemyGlb = (instance: LoadedGlbInstance | null, disposePrevious: boolean = false) => {
    if (customEnemyGlb) {
      customEnemyPivot.remove(customEnemyGlb.pivotGroup);
      if (disposePrevious) {
        customEnemyGlb.dispose();
      }
      customEnemyGlb = null;
    }

    if (instance) {
      customEnemyGlb = instance;
      customEnemyPivot.add(instance.pivotGroup);
      customEnemyPivot.visible = true;
      defaultDummyGroup.visible = false;
      enemyShadowMesh.scale.setScalar(Math.min(2.4, instance.scaleMultiplier));
      if (typeof document !== 'undefined') {
        document.body.dataset.enemyModel = 'custom_glb';
      }
    } else {
      customEnemyPivot.visible = false;
      defaultDummyGroup.visible = true;
      if (typeof document !== 'undefined') {
        document.body.dataset.enemyModel = 'default_dummy';
      }
    }
  };

  const updateCustomEnemyTransform = (scaleMultiplier: number, rotationDeg: number) => {
    if (!customEnemyGlb) return;
    applyGlbTransform(customEnemyGlb, scaleMultiplier, rotationDeg);
    enemyShadowMesh.scale.setScalar(Math.min(2.4, customEnemyGlb.scaleMultiplier));
  };

  const setCustomEnemySelectedClip = (clipName: string) => {
    if (!customEnemyGlb) return;
    customEnemyGlb.selectedClip = clipName;
    if (clipName !== 'auto' && customEnemyGlb.mixer) {
      crossFadeGlbClip(customEnemyGlb, clipName, 0.2);
    }
  };

  const dummyTorsoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x765e46,
      roughness: 0.84,
      metalness: 0.06,
      emissive: new THREE.Color(0x000000),
    }),
  );
  const dummyTargetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8e1924,
      roughness: 0.55,
      metalness: 0.12,
      emissive: new THREE.Color(0x280408),
    }),
  );

  const postMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 1.72, 10)), barkMat);
  postMesh.position.y = 0.86;
  postMesh.castShadow = !isSoftwareGl;
  dummyPivot.add(postMesh);

  const torsoDummy = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.25, 0.82, 14)),
    dummyTorsoMat,
  );
  torsoDummy.position.y = 1.24;
  torsoDummy.castShadow = !isSoftwareGl;
  dummyPivot.add(torsoDummy);

  for (const bandY of [1.02, 1.46]) {
    const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.025, 8, 20)), ironMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = bandY;
    dummyPivot.add(band);
  }

  const bullseye = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16)),
    dummyTargetMat,
  );
  bullseye.rotation.x = Math.PI / 2;
  bullseye.position.set(0, 1.26, 0.31);
  dummyPivot.add(bullseye);

  const crossArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 1.22, 10)), barkMat);
  crossArm.rotation.z = Math.PI / 2;
  crossArm.position.y = 1.38;
  crossArm.castShadow = !isSoftwareGl;
  dummyPivot.add(crossArm);

  const headDummy = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 14, 12)), dummyTorsoMat);
  headDummy.position.y = 1.84;
  headDummy.castShadow = !isSoftwareGl;
  dummyPivot.add(headDummy);

  const helmBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.026, 8, 18)), ironMat);
  helmBand.rotation.x = Math.PI / 2;
  helmBand.position.y = 1.88;
  dummyPivot.add(helmBand);

  // --- ATMOSPHERE SWITCHER & v5.4 CUSTOM SKY/TERRAIN STATE ---
  let activePreset = ATMOSPHERE_PRESETS.day;
  let customSky360Tex: THREE.Texture | null = null;
  let customEnvRT: THREE.WebGLRenderTarget | null = null;
  const customTerrainTextures: THREE.Texture[] = [];
  const globalGlbReplacements: Record<GlobalFoliageReplaceKind, THREE.InstancedMesh[]> = {
    trees: [],
    palms: [],
    rocks: [],
  };

  const setAtmosphere = (id: AtmosphereId, _isSw: boolean) => {
    const preset = ATMOSPHERE_PRESETS[id];
    activePreset = preset;

    skyUniforms.uZenith.value.setHex(preset.zenith);
    skyUniforms.uHorizon.value.setHex(preset.horizon);
    skyUniforms.uFogColor.value.setHex(preset.fogColor);
    skyUniforms.uCloudLit.value.setHex(preset.cloudLit);
    skyUniforms.uCloudDark.value.setHex(preset.cloudDark);
    skyUniforms.uSunColor.value.setHex(preset.sunColor);
    skyUniforms.uSunDir.value.set(...preset.sunDir).normalize();
    skyUniforms.uSunSize.value = preset.sunSize;
    skyUniforms.uStarVis.value = preset.starVisibility;

    // Synchronize scene.fog.color and scene.background identically across all atmospheres (preserve custom 360° sky!)
    fog.color.setHex(preset.fogColor);
    fog.density = preset.fogDensity;
    if (!customSky360Tex) {
      if (scene.background instanceof THREE.Color) {
        scene.background.setHex(preset.fogColor);
      } else {
        scene.background = new THREE.Color(preset.fogColor);
      }
    }

    ambientLight.color.setHex(preset.ambientColor);
    ambientLight.intensity = preset.ambientIntensity;

    keyLight.color.setHex(preset.keyColor);
    keyLight.intensity = preset.keyIntensity;

    hemiLight.color.setHex(preset.hemiSky);
    hemiLight.groundColor.setHex(preset.hemiGround);
    hemiLight.intensity = preset.hemiIntensity;

    rimLight.color.setHex(preset.rimColor);
    rimLight.intensity = preset.rimIntensity;

    charRimLight.color.setHex(preset.charRimColor);
    charRimLight.intensity = preset.charRimIntensity;

    scene.environmentIntensity = preset.envIntensity;

    for (const light of brazierLights) {
      light.intensity = preset.brazierIntensity;
    }

    const isPitchNight = id === 'violet_night';
    const isNocturnal = isPitchNight || id === 'misty_woods' || id === 'blood_moon';
    manorWindowLitMat.emissiveIntensity = isPitchNight ? 2.8 : isNocturnal ? 2.1 : id === 'dusk' ? 1.55 : 0.95;
    manorPorchLight.intensity = isPitchNight ? 88.0 : isNocturnal ? 64.0 : id === 'dusk' ? 46.0 : 24.0;
    lanternHaloMat.opacity = isPitchNight ? 0.5 : isNocturnal ? 0.36 : id === 'dusk' ? 0.24 : 0.14;
    lanternBulbMat.emissiveIntensity = isPitchNight ? 4.4 : isNocturnal ? 3.2 : 1.8;
    for (const tl of trailLanternLights) {
      tl.intensity = isPitchNight ? 46.0 : isNocturnal ? 32.0 : 16.0;
    }

    // Sync Depth-Fade Water Shader uniforms with live Sky, Sun & Fog preset
    waterUniforms.uSkyHorizon.value.setHex(preset.horizon);
    waterUniforms.uSkyZenith.value.setHex(preset.zenith);
    waterUniforms.uSunDir.value.set(...preset.sunDir).normalize();
    waterUniforms.uSunColor.value.setHex(preset.sunColor);
    waterUniforms.uFogColor.value.setHex(preset.fogColor);
    waterUniforms.uFogDensity.value = preset.fogDensity;
    const lightSc = isPitchNight ? 0.14 : isNocturnal ? 0.48 : id === 'dusk' ? 0.78 : 1.0;
    waterUniforms.uLightScale.value = lightSc;
    continentalBiomes.setAtmosphereVisuals(preset.fogColor, lightSc);
  };

  setAtmosphere('day', isSoftwareGl);

  const update = (
    time: number,
    dt: number,
    dummyState: DummySimState,
    renderer: THREE.WebGLRenderer,
    playerX: number = 0,
    playerY: number = 0,
    playerZ: number = WORLD_CONSTANTS.SPAWN_Z,
    playerYaw: number = Math.PI,
  ) => {
    skyUniforms.uTime.value = time;
    grassUniforms.uTime.value = time;
    grassUniforms.uPlayerPos.value.set(playerX, playerY, playerZ);
    waterUniforms.uTime.value = time;
    renderer.toneMappingExposure = activePreset.exposure;

    // Update subtle translucent water ripples around character's legs / swimming torso (max opacity 0.18)
    for (let i = 0; i < ripplePool.length; i++) {
      const rp = ripplePool[i];
      if (!rp.active) continue;
      rp.age += dt;
      const t = rp.age / rp.duration;
      if (t >= 1) {
        rp.active = false;
        rp.mesh.visible = false;
      } else {
        const sc = (1.35 + t * 4.4) * rp.baseScale;
        rp.mesh.scale.setScalar(sc);
        rp.mat.opacity = Math.pow(1 - t, 1.45) * 0.18;
      }
    }

    // Keep shadow frustum & SkyDome centered around player across the 1600x1600 world
    skyDome.position.set(playerX, 0, playerZ);
    const groundY = getTerrainHeight(playerX, playerZ);
    keyLight.target.position.set(playerX, groundY, playerZ);
    keyLight.position.set(
      playerX + activePreset.sunDir[0] * 135,
      groundY + activePreset.sunDir[1] * 145 + 32,
      playerZ + activePreset.sunDir[2] * 135,
    );

    // Subtle Character Rim-Light follows behind the player's back to carve out silhouette in pitch darkness
    charRimLight.position.set(
      playerX - Math.sin(playerYaw) * 3.4,
      playerY + 4.8,
      playerZ - Math.cos(playerYaw) * 3.4,
    );

    for (let i = 0; i < brazierLights.length; i++) {
      brazierLights[i].intensity =
        activePreset.brazierIntensity * (0.9 + Math.sin(time * 7.2 + i * 2.1) * 0.12);
    }
    for (let i = 0; i < brazierFlames.length; i++) {
      const f = 0.9 + Math.sin(time * 9.5 + i * 1.7) * 0.16;
      brazierFlames[i].scale.set(0.85 * f, 1.45 * (1.08 - (f - 0.9)), 0.85 * f);
      brazierFlames[i].rotation.y = time * 2.5 + i;
    }
    for (let i = 0; i < forestLanternHalos.length; i++) {
      const pulse = 0.9 + Math.sin(time * 3.6 + i * 1.9) * 0.14;
      forestLanternHalos[i].scale.setScalar(pulse);
    }
    coastalRuins.update(time);
    forestFloor.update(time);
    continentalBiomes.update(time, playerX, playerY, playerZ);

    dummyRoot.position.set(dummyState.x, dummyState.y, dummyState.z);
    const flash = dummyState.hitFlash;
    const bleedPulse = dummyState.bleedTimer > 0 ? 0.14 + Math.sin(time * 7.5) * 0.08 : 0;
    const counterGlow = dummyState.counterTelegraph > 0 ? 0.35 + dummyState.counterTelegraph * 0.65 : 0;

    if (customEnemyGlb) {
      customEnemyPivot.rotation.x = dummyState.tiltX * 0.68;
      customEnemyPivot.rotation.z = dummyState.tiltZ * 0.68;
      customEnemyPivot.rotation.y = dummyState.spinY;

      if (customEnemyGlb.mixer) {
        const targetClip =
          customEnemyGlb.selectedClip !== 'auto' &&
          customEnemyGlb.actionsByName.has(customEnemyGlb.selectedClip)
            ? customEnemyGlb.selectedClip
            : customEnemyGlb.classification.idle ?? customEnemyGlb.clipNames[0];
        if (targetClip) {
          crossFadeGlbClip(customEnemyGlb, targetClip, 0.2);
        }
        customEnemyGlb.mixer.update(dt * (flash > 0.1 ? 1.45 : 1.0));
        customEnemyGlb.pivotGroup.scale.setScalar(customEnemyGlb.scaleMultiplier);
      } else {
        const s = customEnemyGlb.scaleMultiplier;
        const breath = Math.sin(time * 2.2) * 0.014;
        customEnemyGlb.pivotGroup.scale.set(s * (1 - breath * 0.4), s * (1 + breath), s * (1 - breath * 0.4));
      }

      const addR = Math.min(0.85, flash * 0.72 + bleedPulse * 0.8 + counterGlow * 0.65);
      const addG = flash * 0.22 + counterGlow * 0.1;
      const addB = flash * 0.04;
      for (let i = 0; i < customEnemyGlb.materials.length; i++) {
        const entry = customEnemyGlb.materials[i];
        entry.mat.emissive.setRGB(
          Math.min(1, entry.baseEmissive.r + addR),
          Math.min(1, entry.baseEmissive.g + addG),
          Math.min(1, entry.baseEmissive.b + addB),
        );
      }
    } else {
      dummyPivot.rotation.x = dummyState.tiltX;
      dummyPivot.rotation.z = dummyState.tiltZ;
      dummyPivot.rotation.y = dummyState.spinY;
      dummyTorsoMat.emissive.setRGB(
        Math.min(1, flash * 0.85 + bleedPulse + counterGlow),
        flash * 0.34 + counterGlow * 0.12,
        flash * 0.05,
      );
      dummyTargetMat.emissive.setRGB(
        Math.min(1, 0.16 + flash * 0.8 + bleedPulse * 1.4 + counterGlow),
        flash * 0.25,
        0.03,
      );
    }
  };

  // =========================================================================
  // v5.4 REAL TERRAIN (GAEA / AMBIENTCG), 360° SKY & GLOBAL .GLB REPLACER
  // =========================================================================

  const regroundWorldPropsAfterHeightChange = () => {
    // Update procedural forest pine trees, gothic broadleaf trees, boulders, and contact shadows!
    for (let i = 0; i < pineCount; i++) {
      const p = pineTrees[i];
      const py = getTerrainHeight(p.x, p.z) - 0.55;
      _trunkEuler.set(p.tiltX, p.rotY, p.tiltZ, 'YXZ');
      dummyObj.position.set(p.x, py, p.z);
      dummyObj.rotation.copy(_trunkEuler);
      dummyObj.scale.setScalar(p.height);
      dummyObj.updateMatrix();
      pineTrunkInst.setMatrixAt(i, dummyObj.matrix);
      _trunkUp.set(0, 1, 0).applyEuler(_trunkEuler);
      for (let t = 0; t < tierSpecs.length; t++) {
        const spec = tierSpecs[t];
        dummyObj.position.set(
          p.x + _trunkUp.x * spec.y * p.height,
          py + _trunkUp.y * spec.y * p.height,
          p.z + _trunkUp.z * spec.y * p.height,
        );
        dummyObj.rotation.copy(_trunkEuler);
        dummyObj.scale.setScalar(p.height);
        dummyObj.updateMatrix();
        pineTierInsts[t].setMatrixAt(i, dummyObj.matrix);
      }
    }
    pineTrunkInst.instanceMatrix.needsUpdate = true;
    for (let t = 0; t < pineTierInsts.length; t++) {
      pineTierInsts[t].instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < env.rocks.length; i++) {
      const r = env.rocks[i];
      const ry = getTerrainHeight(r.x, r.z) - 0.35;
      dummyObj.position.set(r.x, ry, r.z);
      dummyObj.rotation.set(r.rotY * 0.14, r.rotY, r.rotY * 0.09);
      dummyObj.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      dummyObj.updateMatrix();
      boulderInst.setMatrixAt(i, dummyObj.matrix);
    }
    boulderInst.instanceMatrix.needsUpdate = true;

    let ci = 0;
    for (let i = 0; i < env.trees.length; i++) {
      const t = env.trees[i];
      const ty = getTerrainHeight(t.x, t.z) + 0.08;
      const rad = t.trunkRadius * 6.8;
      dummyObj.position.set(t.x, ty, t.z);
      dummyObj.rotation.set(0, t.rotY, 0);
      dummyObj.scale.set(rad, 1, rad);
      dummyObj.updateMatrix();
      contactInst.setMatrixAt(ci++, dummyObj.matrix);
    }
    for (let i = 0; i < env.rocks.length; i++) {
      const r = env.rocks[i];
      const ry = getTerrainHeight(r.x, r.z) + 0.07;
      const rad = Math.max(r.scaleX, r.scaleZ) * 2.35;
      dummyObj.position.set(r.x, ry, r.z);
      dummyObj.rotation.set(0, r.rotY, 0);
      dummyObj.scale.set(rad, 1, rad);
      dummyObj.updateMatrix();
      contactInst.setMatrixAt(ci++, dummyObj.matrix);
    }
    contactInst.instanceMatrix.needsUpdate = true;
  };

  const applyImportedHeightmap = (map: ImportedHeightmapData | null) => {
    setActiveImportedHeightmap(map);
    const half = terrainGrid.halfSize;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const gaeaY = sampleImportedHeightmapOffset(vx, vz, map, half);
      posAttr.setY(i, baseTerrainY[i] + terrainGrid.heightDelta[i] + gaeaY);
    }
    posAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();
    terrainGeo.computeBoundingSphere();
    regroundWorldPropsAfterHeightChange();
  };

  const applyTerrainPbrMaps = (maps: {
    color?: THREE.Texture | null;
    normal?: THREE.Texture | null;
    ao?: THREE.Texture | null;
    roughness?: THREE.Texture | null;
    normalScale?: number;
  }) => {
    if (maps.color !== undefined) {
      if (maps.color) {
        maps.color.wrapS = maps.color.wrapT = THREE.RepeatWrapping;
        maps.color.colorSpace = THREE.SRGBColorSpace;
        customTerrainTextures.push(maps.color);
        terrainShaderUniforms.uCustomTerrainColorTex.value = maps.color;
        terrainShaderUniforms.uUseCustomTerrainColor.value = 1.0;
      } else {
        terrainShaderUniforms.uUseCustomTerrainColor.value = 0.0;
      }
    }
    if (maps.normal !== undefined) {
      if (maps.normal) {
        maps.normal.wrapS = maps.normal.wrapT = THREE.RepeatWrapping;
        maps.normal.repeat.set(95, 95);
        customTerrainTextures.push(maps.normal);
        terrainMat.normalMap = maps.normal;
        terrainMat.bumpMap = null;
        const ns = maps.normalScale ?? 1.3;
        terrainMat.normalScale.set(ns, ns);
      } else {
        terrainMat.normalMap = null;
        terrainMat.bumpMap = textures.mossyEarthBump;
      }
    }
    if (maps.ao !== undefined) {
      if (maps.ao) {
        maps.ao.wrapS = maps.ao.wrapT = THREE.RepeatWrapping;
        customTerrainTextures.push(maps.ao);
        terrainMat.aoMap = maps.ao;
        terrainMat.aoMapIntensity = 0.85;
      } else {
        terrainMat.aoMap = null;
      }
    }
    if (maps.roughness !== undefined) {
      if (maps.roughness) {
        maps.roughness.wrapS = maps.roughness.wrapT = THREE.RepeatWrapping;
        maps.roughness.repeat.set(95, 95);
        customTerrainTextures.push(maps.roughness);
        terrainMat.roughnessMap = maps.roughness;
      } else {
        terrainMat.roughnessMap = null;
      }
    }
    terrainMat.needsUpdate = true;
  };

  const setTerrainNormalScale = (scale: number) => {
    const s = Math.max(0, Math.min(3.5, scale));
    terrainMat.normalScale.set(s, s);
  };

  const setGroundLayerTiling = (tiling: number) => {
    const clamped = Math.max(30, Math.min(200, tiling));
    terrainShaderUniforms.uLayerTilingScale.value = clamped / 95.0;
    if (terrainMat.normalMap) {
      terrainMat.normalMap.repeat.set(clamped, clamped);
    }
    if (terrainMat.roughnessMap) {
      terrainMat.roughnessMap.repeat.set(clamped, clamped);
    }
  };

  const setGroundLayerTexture = (
    layer: GroundOverrideLayerId,
    colorTex: THREE.Texture | null,
    normalTex?: THREE.Texture | null,
  ) => {
    if (colorTex) {
      colorTex.wrapS = colorTex.wrapT = THREE.RepeatWrapping;
      colorTex.colorSpace = THREE.SRGBColorSpace;
      customTerrainTextures.push(colorTex);
      if (layer === 'sand') terrainShaderUniforms.uSandTex.value = colorTex;
      else if (layer === 'forest') {
        terrainShaderUniforms.uPineTex.value = colorTex;
        terrainShaderUniforms.uMudTex.value = colorTex;
      } else if (layer === 'grass') terrainShaderUniforms.uGrassTex.value = colorTex;
      else if (layer === 'rock') terrainShaderUniforms.uRockTex.value = colorTex;
    }
    if (normalTex) {
      normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.repeat.set(95, 95);
      customTerrainTextures.push(normalTex);
      terrainMat.normalMap = normalTex;
      terrainMat.bumpMap = null;
      terrainMat.needsUpdate = true;
    }
  };

  const setCustomSky360 = (tex: THREE.Texture | null, renderer: THREE.WebGLRenderer) => {
    if (customSky360Tex) {
      customSky360Tex.dispose();
      customSky360Tex = null;
    }
    if (customEnvRT) {
      customEnvRT.dispose();
      customEnvRT = null;
    }

    if (tex) {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      customSky360Tex = tex;

      scene.background = tex;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      customEnvRT = pmrem.fromEquirectangular(tex);
      scene.environment = customEnvRT.texture;
      pmrem.dispose();

      // Hide procedural sky dome & artificial gray geometric horizon mountain cones immediately!
      skyDome.visible = false;
      continentalBiomes.setHorizonMountainsVisible(false);

      // Enable real equirectangular sky reflections on Ocean & Deep Lake (envMapIntensity = 1.25)
      waterUniforms.uSky360Tex.value = tex;
      waterUniforms.uHasSky360.value = 1.0;
      waterUniforms.uSky360Intensity.value = 1.25;
      terrainMat.envMapIntensity = 0.25;
    } else {
      skyDome.visible = true;
      continentalBiomes.setHorizonMountainsVisible(true);
      scene.background = new THREE.Color(activePreset.fogColor);
      waterUniforms.uHasSky360.value = 0.0;
      terrainMat.envMapIntensity = 0.08;
    }
  };

  const clearGlobalGlbReplacement = (kind: GlobalFoliageReplaceKind) => {
    const existing = globalGlbReplacements[kind];
    for (let i = 0; i < existing.length; i++) {
      scene.remove(existing[i]);
      existing[i].geometry.dispose();
      const mat = existing[i].material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      existing[i].dispose();
    }
    globalGlbReplacements[kind] = [];

    if (kind === 'trees') {
      pineTrunkInst.visible = true;
      for (let t = 0; t < pineTierInsts.length; t++) pineTierInsts[t].visible = true;
      gTrunkInst.visible = true;
      gBranchInst.visible = true;
      gTwigInst.visible = true;
    } else if (kind === 'palms') {
      coastalRuins.setProceduralPalmsVisible(true);
    } else if (kind === 'rocks') {
      boulderInst.visible = true;
    }
  };

  const replaceGlobalAssetsWithGlb = (
    kind: GlobalFoliageReplaceKind,
    sourceModel: THREE.Object3D,
  ): number => {
    clearGlobalGlbReplacement(kind);
    sourceModel.updateMatrixWorld(true);

    // Measure source bounds so bottom sits flush at Y=0 and unit height = 1.0
    const srcBox = new THREE.Box3().setFromObject(sourceModel);
    const srcSize = new THREE.Vector3();
    const srcCenter = new THREE.Vector3();
    srcBox.getSize(srcSize);
    srcBox.getCenter(srcCenter);
    const normScale = 1.0 / Math.max(0.01, srcSize.y);
    const invRoot = sourceModel.matrixWorld.clone().invert();

    const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    sourceModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!mesh.geometry) return;
        const geo = mesh.geometry.clone();
        const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
        geo.applyMatrix4(relMat);
        // Shift bottom-center to origin and normalize height to 1.0
        geo.translate(-srcCenter.x, -srcBox.min.y, -srcCenter.z);
        geo.scale(normScale, normScale, normScale);
        const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const mat = rawMat ? rawMat.clone() : new THREE.MeshStandardMaterial({ color: 0x566452, roughness: 0.85 });
        parts.push({ geo, mat });
      }
    });

    if (parts.length === 0) return 0;

    type Spot = { x: number; y: number; z: number; sx: number; sy: number; sz: number; rotY: number };
    const spots: Spot[] = [];

    if (kind === 'trees') {
      for (let i = 0; i < env.trees.length; i++) {
        const t = env.trees[i];
        const y = getTerrainHeight(t.x, t.z) - 0.35;
        spots.push({ x: t.x, y, z: t.z, sx: t.height, sy: t.height, sz: t.height, rotY: t.rotY });
      }
      pineTrunkInst.visible = false;
      for (let t = 0; t < pineTierInsts.length; t++) pineTierInsts[t].visible = false;
      gTrunkInst.visible = false;
      gBranchInst.visible = false;
      gTwigInst.visible = false;
    } else if (kind === 'palms') {
      for (let i = 0; i < coastalRuins.palmSpots.length; i++) {
        const p = coastalRuins.palmSpots[i];
        const y = getTerrainHeight(p.x, p.z) - 0.2;
        spots.push({ x: p.x, y, z: p.z, sx: p.height, sy: p.height, sz: p.height, rotY: p.rotY });
      }
      coastalRuins.setProceduralPalmsVisible(false);
    } else if (kind === 'rocks') {
      for (let i = 0; i < env.rocks.length; i++) {
        const r = env.rocks[i];
        const y = getTerrainHeight(r.x, r.z) - 0.35;
        spots.push({
          x: r.x,
          y,
          z: r.z,
          sx: r.scaleX * 2.1,
          sy: r.scaleY * 2.1,
          sz: r.scaleZ * 2.1,
          rotY: r.rotY,
        });
      }
      boulderInst.visible = false;
    }

    const created: THREE.InstancedMesh[] = [];
    for (let p = 0; p < parts.length; p++) {
      const inst = new THREE.InstancedMesh(parts[p].geo, parts[p].mat, spots.length);
      inst.castShadow = !isSoftwareGl;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        dummyObj.position.set(s.x, s.y, s.z);
        dummyObj.rotation.set(0, s.rotY, 0);
        dummyObj.scale.set(s.sx, s.sy, s.sz);
        dummyObj.updateMatrix();
        inst.setMatrixAt(i, dummyObj.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
      created.push(inst);
    }
    globalGlbReplacements[kind] = created;
    return spots.length;
  };

  return {
    terrainMesh,
    setAtmosphere,
    setFlashlight,
    updateFlashlight,
    spawnWaterRipple,
    setCustomEnemyGlb,
    updateCustomEnemyTransform,
    setCustomEnemySelectedClip,
    setTerrainDistanceBlending,
    setTerrainWireframe,
    updateBuildBrushPreview,
    applySculptStroke,
    applySplatStroke,
    resetSculptedTerrain,
    scatterNatureProp,
    applyImportedHeightmap,
    applyTerrainPbrMaps,
    setTerrainNormalScale,
    setGroundLayerTiling,
    setGroundLayerTexture,
    setCustomSky360,
    replaceGlobalAssetsWithGlb,
    clearGlobalGlbReplacement,
    update,
    collidableMeshes,
    dispose: () => {
      setActiveTerrainGrid(null);
      setActiveImportedHeightmap(null);
      clearGlobalGlbReplacement('trees');
      clearGlobalGlbReplacement('palms');
      clearGlobalGlbReplacement('rocks');
      if (customSky360Tex) customSky360Tex.dispose();
      if (customEnvRT) customEnvRT.dispose();
      for (const tex of customTerrainTextures) tex.dispose();
      coastalRuins.dispose();
      forestFloor.dispose();
      continentalBiomes.dispose();
      scene.remove(terrainWireMesh);
      scene.remove(brushRingLine);
      if (customEnemyGlb) {
        customEnemyPivot.remove(customEnemyGlb.pivotGroup);
        customEnemyGlb.dispose();
        customEnemyGlb = null;
      }
      for (const d of disposables) d.dispose();
    },
  };
}
