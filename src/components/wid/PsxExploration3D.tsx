import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sparkles } from 'lucide-react';
import {
  PSX_3D_WEAPON_MODELS,
  PSX_ASSET_PATHS,
  PSX_PALETTES_MAP,
  PSX_WEAPON_FINISHES,
  PSX_ZONES_MAP,
  type PsxLandmark3D,
  type PsxPaletteId,
  type PsxSkyModeId,
  type PsxWeapon3DId,
  type PsxWeapon3DModelSpec,
  type PsxWeaponFinishId,
  type PsxWeaponOrientationKind,
  type PsxZoneId,
  clampPsxPlayerPosition,
  computePsxFpsStep,
  findNearestPsxLandmark,
  getPsxSkyColors,
  psxTerrainHeightAt,
} from '../../data/psxAssets';
import {
  APORIA_GITHUB_WEAPONS_SPEC_MAP,
  type AporiaGithubWeapon3DSpec,
} from '../../data/aporiaGithubPack';
import type { ExplorationTimeOfDay } from '../../game/exploration2d';
import {
  ENGINE_PLACEABLE_PROPS_MAP,
  evaluateEnemyAwareness,
  resolve3DAnatomicalHit,
  type Anatomical3DHitResult,
  type AudioSlotId,
  type AudioSlotMapping,
  type CameraPerspective,
  type Character3DRecipe,
  type PlacedMapLight,
  type PlacedMapPortal,
  type PlacedMapProp,
  type WorldActorSpawn,
} from '../../game/aporiaEngine3d';
import {
  buildPlacedPropObject,
  buildWorldActorMesh,
  loadCustomCharacterRecipeMesh,
  loadGlbCachedShared,
  type SharedLoaderCaches,
} from '../../game/enginePropMeshBuilder';
import { playEngineAudioSlot } from '../../game/engineAudioPlayer';

type ResolvedWeapon3DEntry =
  | { kind: 'psx'; spec: PsxWeapon3DModelSpec }
  | { kind: 'github'; spec: AporiaGithubWeapon3DSpec };

function resolveAny3DWeaponSpec(wId: string): ResolvedWeapon3DEntry {
  if (wId in PSX_3D_WEAPON_MODELS) {
    return { kind: 'psx', spec: PSX_3D_WEAPON_MODELS[wId as PsxWeapon3DId] };
  }
  const gh = APORIA_GITHUB_WEAPONS_SPEC_MAP[wId];
  if (gh) {
    return { kind: 'github', spec: gh };
  }
  return { kind: 'psx', spec: PSX_3D_WEAPON_MODELS.revolver_psx_sunavesta };
}

function normalizeGenericWeaponRoot(source: THREE.Object3D, targetSize: number): THREE.Group {
  source.updateMatrixWorld(true);
  const wrapper = new THREE.Group();
  const inner = new THREE.Group();
  const cloned = source.clone(true);
  cloned.position.set(0, 0, 0);
  cloned.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.frustumCulled = false;
    }
  });
  inner.add(cloned);
  inner.updateMatrixWorld(true);
  _tmpBox.setFromObject(inner);
  _tmpBox.getSize(_tmpSize);
  _tmpBox.getCenter(_tmpCenter);
  const maxDim = Math.max(0.01, _tmpSize.x, _tmpSize.y, _tmpSize.z);
  const scale = targetSize / maxDim;
  inner.scale.setScalar(scale);
  inner.position.set(-_tmpCenter.x * scale, -_tmpCenter.y * scale, -_tmpCenter.z * scale);
  wrapper.add(inner);
  return wrapper;
}

export interface Combat3DHitReport {
  actorId: string;
  actorName: string;
  result: Anatomical3DHitResult;
  remainingHp: number;
  maxHp: number;
  defeated: boolean;
}

export interface PsxExploration3DProps {
  zoneId: PsxZoneId;
  timeOfDay: ExplorationTimeOfDay;
  paletteId: PsxPaletteId;
  skyMode: PsxSkyModeId;
  flashlightOn: boolean;
  cameraPerspective?: CameraPerspective;
  onToggleCameraPerspective?: () => void;
  activeCharRecipe?: Character3DRecipe;
  customProps?: readonly PlacedMapProp[];
  customLights?: readonly PlacedMapLight[];
  customPortals?: readonly PlacedMapPortal[];
  worldActors?: readonly WorldActorSpawn[];
  audioSlots?: Record<AudioSlotId, AudioSlotMapping>;
  muted?: boolean;
  equippedWeaponStats?: {
    ad: number;
    ap: number;
    trueDmg?: number;
    rangeBlocks: number;
    noiseModBlocks: number;
    critChancePct: number;
    critDamagePct: number;
    isFirearm: boolean;
  };
  equippedPsxWeaponId: string;
  weaponFinishId: PsxWeaponFinishId;
  attackSignal: number;
  warpTargetLandmarkId: string | null;
  onClearWarpTarget: () => void;
  onWeaponAttackTriggered?: () => void;
  onCombatHit3D?: (report: Combat3DHitReport) => void;
  onEnemyDefeated3D?: (actor: WorldActorSpawn) => void;
  onInteractWorldNpc?: (actor: WorldActorSpawn) => void;
  onTravelCustomPortal?: (targetZoneId: PsxZoneId, portalLabel: string) => void;
  onInteractLandmark: (landmark: PsxLandmark3D) => void;
  onPlayerMove?: (pos: { x: number; z: number; yaw: number; nearest: PsxLandmark3D | null }) => void;
}

type TintGroup = 'foliage' | 'stone' | 'ground' | 'industrial' | 'neutral';

interface TintedMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  group: TintGroup;
  baseColor: THREE.Color;
}

// Module-scope reusable scratch objects (zero per-frame GC allocations)
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();
const _tmpCenter = new THREE.Vector3();

const ATMOSPHERIC_SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMOSPHERIC_SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uNadir;
  uniform vec3 uCelestialColor;
  uniform vec3 uSunDir;
  uniform float uStarIntensity;
  uniform float uCloudOpacity;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * valueNoise(p);
      p = p * 2.03 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    // 100% seamless vertical atmospheric gradient (no UV poles or meridian seams!)
    vec3 col;
    if (h >= 0.0) {
      float tMid = smoothstep(0.0, 0.28, h);
      float tZen = smoothstep(0.22, 0.88, h);
      col = mix(uHorizon, uMid, tMid);
      col = mix(col, uZenith, tZen);
    } else {
      float tNad = smoothstep(0.0, -0.35, h);
      col = mix(uHorizon, uNadir, tNad);
    }

    // Celestial Sun / Moon disc + atmospheric scattering halo
    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float halo = pow(sunDot, 10.0) * 0.34 + pow(sunDot, 64.0) * 0.45;
    float disc = smoothstep(0.9968, 0.9992, sunDot);
    col += uCelestialColor * (halo + disc * 1.15) * smoothstep(-0.08, 0.08, h);

    // Seamless planar-projected drifting clouds above horizon
    if (h > 0.015 && uCloudOpacity > 0.01) {
      vec2 cloudUv = dir.xz / (h + 0.18) * 1.15 + vec2(uTime * 0.008, uTime * 0.004);
      float n = fbm(cloudUv);
      float cloudMask = smoothstep(0.46, 0.78, n) * smoothstep(0.015, 0.24, h) * uCloudOpacity;
      vec3 cloudColor = mix(uHorizon * 1.15, uCelestialColor * 0.92, 0.35 + 0.4 * pow(sunDot, 4.0));
      col = mix(col, cloudColor, cloudMask);
    }

    // Crisp twinkling stars in night / twilight upper dome
    if (h > 0.06 && uStarIntensity > 0.01) {
      vec2 starUv = dir.xz / (h + 0.42) * 58.0;
      vec2 cell = floor(starUv);
      vec2 local = fract(starUv) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.968) {
        float dist = length(local);
        float twinkle = 0.7 + 0.3 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 60.0);
        float star = smoothstep(0.22, 0.02, dist) * twinkle * uStarIntensity * smoothstep(0.06, 0.32, h);
        col += vec3(0.88, 0.93, 1.0) * star;
      }
    }

    // Subtle horizon mist tie-in so fog merges invisibly into sky
    float horizonBand = exp(-abs(h) * 14.0) * 0.22;
    col = mix(col, uHorizon, horizonBand);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function detectSoftwareWebGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function configurePsxTexture(
  tex: THREE.Texture,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.Texture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (tex.image) {
    tex.needsUpdate = true;
  }
  return tex;
}

function disposeObjectTree(root: THREE.Object3D, disposeSharedGeometries = false): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (disposeSharedGeometries || mesh.userData?.ownsGeometry) {
        mesh.geometry?.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        m.dispose();
      }
    }
  });
}

function cloneNormalizedMesh(source: THREE.Object3D, targetHeight: number): THREE.Group {
  source.updateMatrixWorld(true);
  const wrapper = new THREE.Group();
  const inner = new THREE.Group();

  let hasSkinned = false;
  source.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
  });

  if (hasSkinned) {
    source.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const geo = mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const staticMesh = new THREE.Mesh(geo, mesh.material);
      staticMesh.name = mesh.name;
      inner.add(staticMesh);
    });
  } else {
    const cloned = source.clone(true);
    cloned.position.set(0, 0, 0);
    inner.add(cloned);
  }
  inner.updateMatrixWorld(true);

  _tmpBox.setFromObject(inner);
  _tmpBox.getSize(_tmpSize);
  _tmpBox.getCenter(_tmpCenter);

  const safeH = Math.max(0.01, _tmpSize.y);
  const scale = targetHeight / safeH;
  inner.scale.setScalar(scale);
  inner.position.set(-_tmpCenter.x * scale, -_tmpBox.min.y * scale, -_tmpCenter.z * scale);
  wrapper.add(inner);
  return wrapper;
}

/**
 * Extracts and normalizes any of our 5 real PSX 3D weapons (.fbx):
 *  - revolver: selects ONLY Cylinder001 (avoiding duplicate gun Cylinder006), barrel along -Z
 *  - shotgun: DoubleBarrel / PumpAction FBX, preserves Blender orientation and scales cleanly
 *  - sword: ps1_Sword.fbx flipped 180deg Z so hilt is at bottom (-Y) and blade points UP (+Y)
 *  - knife: Knife_001.fbx normalized with blade pointing up/forward
 */
function cloneNormalizedWeaponMesh(
  rawFbx: THREE.Group,
  orientationKind: PsxWeaponOrientationKind,
  targetSize: number,
): THREE.Group {
  rawFbx.updateMatrixWorld(true);
  const targetObj =
    orientationKind === 'revolver'
      ? rawFbx.getObjectByName('Cylinder001') ?? rawFbx
      : orientationKind === 'sword'
        ? rawFbx.getObjectByName('Sword') ?? rawFbx
        : rawFbx;

  const wrapper = new THREE.Group();
  const orientGroup = new THREE.Group();
  const cloned = targetObj.clone(true);
  cloned.position.set(0, 0, 0);
  cloned.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.frustumCulled = false;
    }
  });
  orientGroup.add(cloned);

  if (orientationKind === 'revolver') {
    orientGroup.rotation.x = -Math.PI / 2;
  } else if (orientationKind === 'sword') {
    orientGroup.rotation.z = Math.PI;
  }
  orientGroup.updateMatrixWorld(true);

  _tmpBox.setFromObject(orientGroup);
  _tmpBox.getSize(_tmpSize);
  _tmpBox.getCenter(_tmpCenter);

  const maxDim = Math.max(0.01, _tmpSize.x, _tmpSize.y, _tmpSize.z);
  const refDim =
    orientationKind === 'revolver'
      ? Math.max(0.01, _tmpSize.y, _tmpSize.z)
      : orientationKind === 'sword'
        ? Math.max(0.01, _tmpSize.y)
        : maxDim;
  const scale = targetSize / refDim;
  orientGroup.scale.setScalar(scale);
  orientGroup.position.set(
    -_tmpCenter.x * scale,
    -_tmpCenter.y * scale,
    -_tmpCenter.z * scale,
  );
  wrapper.add(orientGroup);
  return wrapper;
}

function loadTextureSafe(
  loader: THREE.TextureLoader,
  url: string,
  cache: Map<string, THREE.Texture>,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.Texture {
  const key = `${url}|${repeatX}|${repeatY}|${isColor ? 1 : 0}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const tex = loader.load(url);
  configurePsxTexture(tex, repeatX, repeatY, isColor);
  cache.set(key, tex);
  return tex;
}

function convertObjectMaterials(
  obj: THREE.Object3D,
  group: TintGroup,
  registry: TintedMaterialEntry[],
  options?: {
    overrideMap?: THREE.Texture;
    normalMap?: THREE.Texture;
    alphaTest?: number;
    doubleSide?: boolean;
    roughness?: number;
    metalness?: number;
    fallbackByMatName?: (matName: string) => {
      map?: THREE.Texture;
      normalMap?: THREE.Texture;
      alphaTest?: number;
      tintGroup?: TintGroup;
    } | null;
  },
): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const origList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextList = origList.map((orig) => {
      const matName = orig?.name ?? '';
      const origAny = orig as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | undefined;
      let map: THREE.Texture | null = options?.overrideMap ?? origAny?.map ?? null;
      let normalMap: THREE.Texture | null = options?.normalMap ?? null;
      let alphaTest = options?.alphaTest ?? 0;
      let resolvedGroup: TintGroup = group;

      const fb = options?.fallbackByMatName?.(matName);
      if (fb) {
        if (fb.map) map = fb.map;
        if (fb.normalMap) normalMap = fb.normalMap;
        if (fb.alphaTest !== undefined) alphaTest = fb.alphaTest;
        if (fb.tintGroup) resolvedGroup = fb.tintGroup;
      }

      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
        map.magFilter = THREE.NearestFilter;
        if (map.image) map.needsUpdate = true;
      }

      const matParams: THREE.MeshStandardMaterialParameters = {
        name: matName,
        color: new THREE.Color(0xffffff),
        roughness: options?.roughness ?? (resolvedGroup === 'industrial' ? 0.58 : 0.84),
        metalness: options?.metalness ?? (resolvedGroup === 'industrial' ? 0.38 : 0.08),
        alphaTest,
        side: options?.doubleSide || alphaTest > 0 ? THREE.DoubleSide : THREE.FrontSide,
      };
      if (map) matParams.map = map;
      if (normalMap) matParams.normalMap = normalMap;

      const std = new THREE.MeshStandardMaterial(matParams);
      registry.push({
        mat: std,
        group: resolvedGroup,
        baseColor: new THREE.Color(0xffffff),
      });
      return std;
    });

    mesh.material = Array.isArray(mesh.material) ? nextList : nextList[0];
  });
}

/**
 * Builds composite medieval fantasy buildings using the newly uploaded
 * 3D Retro Medieval Fantasy Kit textures (brick, mossy brick, dark wood, roof tiles, glass).
 */
function buildMedievalHouseGroup(
  texLoader: THREE.TextureLoader,
  textureCache: Map<string, THREE.Texture>,
  tintedMaterials: TintedMaterialEntry[],
  width: number,
  depth: number,
  height: number,
  variant: 'stone' | 'timber' | 'chapel',
): THREE.Group {
  const grp = new THREE.Group();
  const base = PSX_ASSET_PATHS.medievalTexBase;

  const brickTex = loadTextureSafe(
    texLoader,
    `${base}${variant === 'chapel' ? 'Brick-Mossy.png' : 'Brick-Stone.png'}`,
    textureCache,
    Math.max(2, Math.round(width / 3.5)),
    Math.max(2, Math.round(height / 3.5)),
    true,
  );
  const limeTex = loadTextureSafe(
    texLoader,
    `${base}Lime-Render.png`,
    textureCache,
    Math.max(2, Math.round(width / 3)),
    2,
    true,
  );
  const woodDarkTex = loadTextureSafe(texLoader, `${base}Wood-Dark.png`, textureCache, 2, 2, true);
  const roofTex = loadTextureSafe(
    texLoader,
    `${base}Roof-Tiles.png`,
    textureCache,
    Math.max(3, Math.round(width / 2.2)),
    3,
    true,
  );
  const glassTex = loadTextureSafe(texLoader, `${base}Glass.png`, textureCache, 1, 1, true);

  const stoneMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.06 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: limeTex, roughness: 0.9, metalness: 0.02 });
  const timberMat = new THREE.MeshStandardMaterial({ map: woodDarkTex, roughness: 0.82, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.78, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    emissive: new THREE.Color(0x523c1e),
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.25,
  });

  tintedMaterials.push(
    { mat: stoneMat, group: 'stone', baseColor: new THREE.Color(0xd0d4d8) },
    { mat: plasterMat, group: 'stone', baseColor: new THREE.Color(0xcbc4b6) },
    { mat: timberMat, group: 'stone', baseColor: new THREE.Color(0xc4b8a8) },
    { mat: roofMat, group: 'stone', baseColor: new THREE.Color(0xc2b2aa) },
  );

  // Lower masonry foundation
  const lowerH = variant === 'timber' ? height * 0.45 : height;
  const baseBody = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, depth), stoneMat);
  baseBody.position.y = lowerH * 0.5;
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  grp.add(baseBody);

  // Upper timbered story for medieval houses
  if (variant === 'timber') {
    const upperH = height * 0.55;
    const upperBody = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.55, upperH, depth + 0.55),
      plasterMat,
    );
    upperBody.position.y = lowerH + upperH * 0.5;
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    grp.add(upperBody);

    // Timber corner & eaves beams (accent silhouette)
    const beamH = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.75, 0.35, depth + 0.75),
      timberMat,
    );
    beamH.position.y = lowerH;
    grp.add(beamH);
  }

  // Pitched medieval tiled roof (4-sided pyramid / gable)
  const roofH = variant === 'chapel' ? height * 0.58 : height * 0.42;
  const roofRadius = Math.hypot(width, depth) * 0.56;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(roofRadius, roofH, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + roofH * 0.5 - 0.1;
  roof.castShadow = true;
  grp.add(roof);

  // Timber doorway framed in stone jambs + glowing leaded glass windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.4, 0.25), timberMat);
  door.position.set(0, 1.7, depth * 0.5 + 0.08);
  grp.add(door);

  const winCount = variant === 'chapel' ? 3 : 2;
  for (let i = 0; i < winCount; i++) {
    const wx = winCount === 3 ? (i - 1) * (width * 0.28) : (i === 0 ? -1 : 1) * (width * 0.26);
    const winW = variant === 'chapel' ? 1.45 : 1.15;
    const winH = variant === 'chapel' ? 3.2 : 1.65;
    const win = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.22), glassMat);
    win.position.set(wx, variant === 'chapel' ? height * 0.58 : height * 0.7, depth * 0.5 + 0.28);
    grp.add(win);
  }

  return grp;
}

/**
 * Builds composite retro industrial machinery props textured with the newly uploaded
 * 3D Retro Plumbing & Wiring textures (Turbine, Generator, Pipes, Fuse Box).
 */
function buildPlumbingMachineryGroup(
  texLoader: THREE.TextureLoader,
  textureCache: Map<string, THREE.Texture>,
  tintedMaterials: TintedMaterialEntry[],
): THREE.Group {
  const grp = new THREE.Group();
  const base = PSX_ASSET_PATHS.plumbingTexBase;

  const pipeTex = loadTextureSafe(texLoader, `${base}Pipe-Texture.png`, textureCache, 2, 2, true);
  const genTex = loadTextureSafe(texLoader, `${base}Generator-Texture.png`, textureCache, 1, 1, true);
  const turbTex = loadTextureSafe(texLoader, `${base}Turbine-Texture.png`, textureCache, 1, 1, true);
  const fuseTex = loadTextureSafe(texLoader, `${base}Fuse-Box-Texture.png`, textureCache, 1, 1, true);

  const pipeMat = new THREE.MeshStandardMaterial({ map: pipeTex, roughness: 0.45, metalness: 0.65 });
  const genMat = new THREE.MeshStandardMaterial({ map: genTex, roughness: 0.52, metalness: 0.5 });
  const turbMat = new THREE.MeshStandardMaterial({ map: turbTex, roughness: 0.42, metalness: 0.68 });
  const fuseMat = new THREE.MeshStandardMaterial({ map: fuseTex, roughness: 0.55, metalness: 0.35 });

  tintedMaterials.push(
    { mat: pipeMat, group: 'industrial', baseColor: new THREE.Color(0xcfd6dc) },
    { mat: genMat, group: 'industrial', baseColor: new THREE.Color(0xd2d6da) },
    { mat: turbMat, group: 'industrial', baseColor: new THREE.Color(0xc8d0d8) },
    { mat: fuseMat, group: 'industrial', baseColor: new THREE.Color(0xd6d2c8) },
  );

  // Heavy generator housing
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 2.8), genMat);
  body.position.y = 1.5;
  grp.add(body);

  // Pressurized turbine drum
  const turbine = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.6, 14), turbMat);
  turbine.rotation.z = Math.PI / 2;
  turbine.position.set(0, 3.5, 0);
  grp.add(turbine);

  // Vertical & overhead exhaust pipes
  for (const px of [-1.6, 1.6]) {
    const vPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 5.4, 10), pipeMat);
    vPipe.position.set(px, 2.7, -1.55);
    grp.add(vPipe);
  }
  const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 3.8, 10), pipeMat);
  topPipe.rotation.z = Math.PI / 2;
  topPipe.position.set(0, 5.3, -1.55);
  grp.add(topPipe);

  // Fuse control box mounted on front
  const fuseBox = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.45), fuseMat);
  fuseBox.position.set(1.2, 1.65, 1.52);
  grp.add(fuseBox);

  return grp;
}

export const PsxExploration3D: React.FC<PsxExploration3DProps> = ({
  zoneId,
  timeOfDay,
  paletteId,
  skyMode,
  flashlightOn,
  cameraPerspective = 'first_person',
  onToggleCameraPerspective,
  activeCharRecipe,
  customProps = [],
  customLights = [],
  customPortals = [],
  worldActors = [],
  audioSlots,
  muted = false,
  equippedWeaponStats,
  equippedPsxWeaponId,
  weaponFinishId,
  attackSignal,
  warpTargetLandmarkId,
  onClearWarpTarget,
  onWeaponAttackTriggered,
  onCombatHit3D,
  onEnemyDefeated3D,
  onInteractWorldNpc,
  onTravelCustomPortal,
  onInteractLandmark,
  onPlayerMove,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Live prop refs so React updates never tear down the WebGLRenderer
  const zoneIdRef = useRef<PsxZoneId>(zoneId);
  const timeOfDayRef = useRef<ExplorationTimeOfDay>(timeOfDay);
  const paletteIdRef = useRef<PsxPaletteId>(paletteId);
  const skyModeRef = useRef<PsxSkyModeId>(skyMode);
  const flashlightOnRef = useRef<boolean>(flashlightOn);
  const cameraPerspectiveRef = useRef<CameraPerspective>(cameraPerspective);
  const activeCharRecipeRef = useRef<Character3DRecipe | undefined>(activeCharRecipe);
  const customPropsRef = useRef<readonly PlacedMapProp[]>(customProps);
  const customLightsRef = useRef<readonly PlacedMapLight[]>(customLights);
  const customPortalsRef = useRef<readonly PlacedMapPortal[]>(customPortals);
  const worldActorsRef = useRef<readonly WorldActorSpawn[]>(worldActors);
  const audioSlotsRef = useRef<Record<AudioSlotId, AudioSlotMapping> | undefined>(audioSlots);
  const mutedRef = useRef<boolean>(muted);
  const weaponStatsRef = useRef(equippedWeaponStats);
  const weaponIdRef = useRef<string>(equippedPsxWeaponId);
  const weaponFinishRef = useRef<PsxWeaponFinishId>(weaponFinishId);
  const onInteractRef = useRef(onInteractLandmark);
  const onPlayerMoveRef = useRef(onPlayerMove);
  const onWeaponAttackRef = useRef(onWeaponAttackTriggered);
  const onToggleCameraRef = useRef(onToggleCameraPerspective);
  const onCombatHitRef = useRef(onCombatHit3D);
  const onEnemyDefeatedRef = useRef(onEnemyDefeated3D);
  const onInteractNpcRef = useRef(onInteractWorldNpc);
  const onTravelPortalRef = useRef(onTravelCustomPortal);

  const [loadingLabel, setLoadingLabel] = useState<string>('Carregando cenário 3D PSX...');
  const [nearbyLandmark, setNearbyLandmark] = useState<PsxLandmark3D | null>(null);
  const [nearbyWorldNpc, setNearbyWorldNpc] = useState<WorldActorSpawn | null>(null);
  const [nearbyCustomPortal, setNearbyCustomPortal] = useState<PlacedMapPortal | null>(null);
  const [combatFeedback, setCombatFeedback] = useState<{
    text: string;
    tone: 'hit' | 'crit' | 'miss' | 'kill';
    hpPct?: number;
    targetName?: string;
  } | null>(null);
  const [crosshairRecoil, setCrosshairRecoil] = useState<boolean>(false);

  const sceneApiRef = useRef<{
    rebuildZone: (nextZone: PsxZoneId) => void;
    rebuildCustomLayer: () => void;
    rebuildActorsLayer: () => void;
    rebuildPlayerAvatar: () => void;
    applyAtmosphere: () => void;
    rebuildViewmodel: (wId: string, finishId: PsxWeaponFinishId) => void;
    triggerWeaponAction: () => void;
    warpNearLandmark: (landmarkId: string) => void;
    syncCameraPerspective: (mode: CameraPerspective) => void;
  } | null>(null);

  useEffect(() => {
    zoneIdRef.current = zoneId;
    sceneApiRef.current?.rebuildZone(zoneId);
  }, [zoneId]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
    paletteIdRef.current = paletteId;
    skyModeRef.current = skyMode;
    flashlightOnRef.current = flashlightOn;
    sceneApiRef.current?.applyAtmosphere();
  }, [timeOfDay, paletteId, skyMode, flashlightOn]);

  useEffect(() => {
    cameraPerspectiveRef.current = cameraPerspective;
    sceneApiRef.current?.syncCameraPerspective(cameraPerspective);
  }, [cameraPerspective]);

  useEffect(() => {
    activeCharRecipeRef.current = activeCharRecipe;
    sceneApiRef.current?.rebuildPlayerAvatar();
  }, [activeCharRecipe]);

  useEffect(() => {
    customPropsRef.current = customProps;
    customLightsRef.current = customLights;
    customPortalsRef.current = customPortals;
    sceneApiRef.current?.rebuildCustomLayer();
  }, [customProps, customLights, customPortals, zoneId]);

  useEffect(() => {
    worldActorsRef.current = worldActors;
    sceneApiRef.current?.rebuildActorsLayer();
  }, [worldActors, zoneId]);

  useEffect(() => {
    audioSlotsRef.current = audioSlots;
    mutedRef.current = muted;
    weaponStatsRef.current = equippedWeaponStats;
  }, [audioSlots, muted, equippedWeaponStats]);

  useEffect(() => {
    weaponIdRef.current = equippedPsxWeaponId;
    weaponFinishRef.current = weaponFinishId;
    sceneApiRef.current?.rebuildViewmodel(equippedPsxWeaponId, weaponFinishId);
  }, [equippedPsxWeaponId, weaponFinishId]);

  useEffect(() => {
    if (attackSignal > 0) {
      sceneApiRef.current?.triggerWeaponAction();
    }
  }, [attackSignal]);

  useEffect(() => {
    if (warpTargetLandmarkId) {
      sceneApiRef.current?.warpNearLandmark(warpTargetLandmarkId);
      onClearWarpTarget();
    }
  }, [warpTargetLandmarkId, onClearWarpTarget]);

  useEffect(() => {
    onInteractRef.current = onInteractLandmark;
  }, [onInteractLandmark]);

  useEffect(() => {
    onPlayerMoveRef.current = onPlayerMove;
  }, [onPlayerMove]);

  useEffect(() => {
    onWeaponAttackRef.current = onWeaponAttackTriggered;
  }, [onWeaponAttackTriggered]);

  useEffect(() => {
    onToggleCameraRef.current = onToggleCameraPerspective;
    onCombatHitRef.current = onCombatHit3D;
    onEnemyDefeatedRef.current = onEnemyDefeated3D;
    onInteractNpcRef.current = onInteractWorldNpc;
    onTravelPortalRef.current = onTravelCustomPortal;
  }, [
    onToggleCameraPerspective,
    onCombatHit3D,
    onEnemyDefeated3D,
    onInteractWorldNpc,
    onTravelCustomPortal,
  ]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let frameId = 0;
    let buildToken = 0;
    const isSoftwareGl = detectSoftwareWebGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, mount.clientWidth);
    const initH = Math.max(240, mount.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'crosshair';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x1d2633, 0.015);
    scene.fog = fog;

    // Studio ambient reflection map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(64, initW / initH, 0.15, 340);
    scene.add(camera);

    // Balanced warm/cool lighting rig + camera flashlight
    const hemiLight = new THREE.HemisphereLight(0x829bb8, 0x201d1c, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf4dec0, 1.55);
    keyLight.position.set(36, 54, 28);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 160;
      keyLight.shadow.camera.left = -65;
      keyLight.shadow.camera.right = 65;
      keyLight.shadow.camera.top = 65;
      keyLight.shadow.camera.bottom = -65;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const flashlight = new THREE.SpotLight(0xffe7b8, 0, 56, Math.PI * 0.25, 0.55, 1.35);
    flashlight.position.set(0.16, -0.1, 0);
    const flashlightTarget = new THREE.Object3D();
    flashlightTarget.position.set(0, -0.15, -14);
    camera.add(flashlight);
    camera.add(flashlightTarget);
    flashlight.target = flashlightTarget;

    // First-person 3D weapon viewmodel anchor attached to camera
    const viewmodelRoot = new THREE.Group();
    camera.add(viewmodelRoot);
    let viewmodelMeshGroup: THREE.Group | null = null;
    const muzzleFlashLight = new THREE.PointLight(0xffb84d, 0, 16, 2);
    muzzleFlashLight.position.set(0.32, -0.18, -1.1);
    camera.add(muzzleFlashLight);

    // =========================================================================
    // SEAMLESS ATMOSPHERIC GLSL SKY DOME + OPTIONAL REAL 2048x1024 HDRI PSX
    // =========================================================================
    const texLoader = new THREE.TextureLoader();
    const rgbeLoader = new RGBELoader();
    const textureCache = new Map<string, THREE.Texture>();
    const fbxCache = new Map<string, Promise<THREE.Group>>();
    let hdrDayTex: THREE.DataTexture | null = null;
    let hdrNightTex: THREE.DataTexture | null = null;
    let hdrLoadingStarted = false;

    const initSky = getPsxSkyColors(paletteIdRef.current, timeOfDayRef.current);
    const skyUniforms = {
      uZenith: { value: new THREE.Color(initSky.zenithHex) },
      uMid: { value: new THREE.Color(initSky.midHex) },
      uHorizon: { value: new THREE.Color(initSky.horizonHex) },
      uNadir: { value: new THREE.Color(initSky.nadirHex) },
      uCelestialColor: { value: new THREE.Color(initSky.celestialHex) },
      uSunDir: { value: new THREE.Vector3(...initSky.celestialDir) },
      uStarIntensity: { value: initSky.starIntensity },
      uCloudOpacity: { value: initSky.cloudOpacity },
      uTime: { value: 0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: ATMOSPHERIC_SKY_VERTEX,
      fragmentShader: ATMOSPHERIC_SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 24), skyMat);
    skyDome.renderOrder = -10;
    scene.add(skyDome);

    function ensureHdrSkiesLoaded() {
      if (hdrLoadingStarted) return;
      hdrLoadingStarted = true;
      rgbeLoader.load(
        PSX_ASSET_PATHS.skyDayHdr,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.mapping = THREE.EquirectangularReflectionMapping;
          hdrDayTex = tex;
          if (skyModeRef.current === 'hdri_psx') applyAtmosphere();
        },
        undefined,
        () => {},
      );
      rgbeLoader.load(
        PSX_ASSET_PATHS.skyNightHdr,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.mapping = THREE.EquirectangularReflectionMapping;
          hdrNightTex = tex;
          if (skyModeRef.current === 'hdri_psx') applyAtmosphere();
        },
        undefined,
        () => {},
      );
    }

    // Active zone container, custom Map Editor layer, live NPC/Enemy layer & 3rd-person player avatar
    let zoneGroup = new THREE.Group();
    scene.add(zoneGroup);
    let customLayerGroup = new THREE.Group();
    scene.add(customLayerGroup);
    let actorsLayerGroup = new THREE.Group();
    scene.add(actorsLayerGroup);
    const playerAvatarGroup = new THREE.Group();
    playerAvatarGroup.visible = false;
    scene.add(playerAvatarGroup);

    const sharedCaches: SharedLoaderCaches = {
      texLoader,
      textureCache,
      fbxCache,
      glbCache: new Map(),
    };

    let playerAvatarMesh: THREE.Group | null = null;
    let playerAvatarMixer: THREE.AnimationMixer | null = null;
    let playerAvatarClips: THREE.AnimationClip[] = [];
    let playerAvatarAnimState: 'idle' | 'walk' = 'idle';
    let playerAvatarCleanup: (() => void) | null = null;
    let avatarBuildToken = 0;

    let customFlickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];
    let customColliders: { x: number; z: number; radius: number }[] = [];
    let customLayerToken = 0;

    interface LiveActorRuntime {
      def: WorldActorSpawn;
      root: THREE.Group;
      hitboxMesh: THREE.Mesh;
      heightU: number;
      x: number;
      z: number;
      yaw: number;
      hp: number;
      maxHp: number;
      alive: boolean;
      patrolAngle: number;
      stunTimer: number;
      hitFlashTimer: number;
      damagedRecentlyTimer: number;
      mixer?: THREE.AnimationMixer;
      clips?: THREE.AnimationClip[];
      idleClipName?: string;
      walkClipName?: string;
      activeAnimState?: 'idle' | 'walk';
      cleanup?: () => void;
    }

    let liveActors: LiveActorRuntime[] = [];
    let actorsLayerToken = 0;
    let attackSequenceCount = 0;
    let recentWeaponNoiseBlocks = 0;
    let recentWeaponNoiseTimer = 0;
    let cameraSpringBlend = cameraPerspectiveRef.current === 'third_person' ? 1 : 0;
    let combatFeedbackTimeout = 0;
    let stepAudioAccum = 0;

    let tintedMaterials: TintedMaterialEntry[] = [];
    let animatedProps: { obj: THREE.Object3D; baseY: number; kind: 'float' | 'beacon' | 'sway' }[] =
      [];
    let accentLights: THREE.PointLight[] = [];

    function loadFbxCached(url: string, resourcePath: string): Promise<THREE.Group> {
      const key = `${url}|${resourcePath}`;
      const cached = fbxCache.get(key);
      if (cached) return cached;
      const promise = new Promise<THREE.Group>((resolve, reject) => {
        const loader = new FBXLoader();
        if (resourcePath) loader.setResourcePath(resourcePath);
        loader.load(url, resolve, undefined, reject);
      });
      fbxCache.set(key, promise);
      return promise;
    }

    // Player exploration state (true PC FPS WASD + velocity damping + Pointer Lock / drag look)
    const initialSpawn = PSX_ZONES_MAP[zoneIdRef.current].spawn;
    const player = {
      x: initialSpawn.x,
      z: initialSpawn.z,
      vx: 0,
      vz: 0,
      yaw: initialSpawn.yaw,
      pitch: -0.04,
      walkCycle: 0,
      weaponKick: 0,
      muzzleTimer: 0,
    };

    const keys = new Set<string>();
    let pointerDragging = false;
    let dragDistancePx = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;

    function applyAtmosphere() {
      const pal = PSX_PALETTES_MAP[paletteIdRef.current];
      const tod = timeOfDayRef.current;
      const isNight = tod === 'noite';
      const isTwilight = tod === 'crepusculo';

      const skySpec = getPsxSkyColors(paletteIdRef.current, tod);
      skyUniforms.uZenith.value.setHex(skySpec.zenithHex);
      skyUniforms.uMid.value.setHex(skySpec.midHex);
      skyUniforms.uHorizon.value.setHex(skySpec.horizonHex);
      skyUniforms.uNadir.value.setHex(skySpec.nadirHex);
      skyUniforms.uCelestialColor.value.setHex(skySpec.celestialHex);
      skyUniforms.uSunDir.value.set(...skySpec.celestialDir).normalize();
      skyUniforms.uStarIntensity.value = skySpec.starIntensity;
      skyUniforms.uCloudOpacity.value = skySpec.cloudOpacity;

      if (skyModeRef.current === 'hdri_psx') {
        ensureHdrSkiesLoaded();
        const hdrTex = isNight ? hdrNightTex : hdrDayTex;
        if (hdrTex) {
          skyDome.visible = false;
          scene.background = hdrTex;
          scene.backgroundIntensity = isNight ? 0.85 : isTwilight ? 0.65 : 1.0;
        } else {
          skyDome.visible = true;
          scene.background = new THREE.Color(skySpec.horizonHex);
        }
      } else {
        skyDome.visible = true;
        scene.background = new THREE.Color(skySpec.horizonHex);
      }

      const fogHex = isNight ? pal.fogNight : isTwilight ? pal.fogTwilight : pal.fogDay;
      fog.color.setHex(fogHex);
      fog.density = isNight ? 0.019 : isTwilight ? 0.0155 : 0.0105;

      keyLight.color.setHex(
        isNight ? pal.keyLightNight : isTwilight ? pal.keyLightTwilight : pal.keyLightDay,
      );
      keyLight.intensity = isNight ? 0.7 : isTwilight ? 1.2 : 1.65;
      keyLight.position.set(
        skySpec.celestialDir[0] * 80,
        Math.max(22, skySpec.celestialDir[1] * 85),
        skySpec.celestialDir[2] * 80,
      );

      hemiLight.color.setHex(pal.hemiSky);
      hemiLight.groundColor.setHex(pal.hemiGround);
      hemiLight.intensity = isNight ? 0.5 : isTwilight ? 0.78 : 1.02;

      flashlight.intensity = flashlightOnRef.current ? (isNight ? 5.6 : 2.8) : 0;

      for (const l of accentLights) {
        l.color.setHex(pal.accentGlow);
      }

      for (const entry of tintedMaterials) {
        const tintHex =
          entry.group === 'foliage'
            ? pal.foliageTint
            : entry.group === 'stone'
              ? pal.stoneTint
              : entry.group === 'ground'
                ? pal.groundTint
                : entry.group === 'industrial'
                  ? pal.industrialTint
                  : 0xffffff;
        entry.mat.color.copy(entry.baseColor).multiply(new THREE.Color(tintHex));
      }
    }

    function addLandmarkBeacon(lm: PsxLandmark3D, groundY: number, container: THREE.Group) {
      const pal = PSX_PALETTES_MAP[paletteIdRef.current];
      const beaconColor =
        lm.kind === 'weapon'
          ? 0xfbbf24
          : lm.kind === 'portal'
            ? 0x60a5fa
            : lm.kind === 'combat'
              ? 0xfb7185
              : lm.kind === 'shrine'
                ? 0x4ce0f5
                : pal.accentGlow;

      const ringTex = loadTextureSafe(
        texLoader,
        PSX_ASSET_PATHS.magicRunesTex,
        textureCache,
        1,
        1,
        true,
      );
      const runePlane = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 4.4),
        new THREE.MeshBasicMaterial({
          map: ringTex,
          color: beaconColor,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      runePlane.rotation.x = -Math.PI / 2;
      runePlane.position.set(lm.x, groundY + 0.08, lm.z);
      container.add(runePlane);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.4, 0),
        new THREE.MeshStandardMaterial({
          color: beaconColor,
          emissive: beaconColor,
          emissiveIntensity: 0.9,
          roughness: 0.25,
          metalness: 0.65,
        }),
      );
      crystal.position.set(lm.x, groundY + 2.6, lm.z);
      container.add(crystal);
      animatedProps.push({ obj: crystal, baseY: groundY + 2.6, kind: 'beacon' });

      const pt = new THREE.PointLight(beaconColor, 2.2, 18, 1.8);
      pt.position.set(lm.x, groundY + 2.4, lm.z);
      container.add(pt);
      accentLights.push(pt);
    }

    async function rebuildViewmodel(wId: string, finishId: PsxWeaponFinishId) {
      const resolved = resolveAny3DWeaponSpec(wId);
      const finish =
        PSX_WEAPON_FINISHES.find((f) => f.id === finishId) ?? PSX_WEAPON_FINISHES[0];

      if (viewmodelMeshGroup) {
        viewmodelRoot.remove(viewmodelMeshGroup);
        disposeObjectTree(viewmodelMeshGroup);
        viewmodelMeshGroup = null;
      }

      try {
        let clone: THREE.Group;
        if (resolved.kind === 'psx') {
          const spec = resolved.spec;
          const raw = await loadFbxCached(spec.fbxUrl, '');
          if (disposed || weaponIdRef.current !== wId) return;

          const texUrl =
            finishId === 'carmesim' && spec.bloodTextureUrl ? spec.bloodTextureUrl : spec.textureUrl;
          const wTex = loadTextureSafe(texLoader, texUrl, textureCache, 1, 1, true);
          clone = cloneNormalizedWeaponMesh(raw, spec.orientationKind, spec.viewmodelScale);
          clone.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const std = new THREE.MeshStandardMaterial({
              map: wTex,
              color: new THREE.Color(
                finishId === 'carmesim' && spec.bloodTextureUrl ? 0xffffff : finish.colorTint,
              ),
              metalness: finish.metalness,
              roughness: finish.roughness,
              emissive: new THREE.Color(finish.emissive),
              emissiveIntensity: finish.emissiveIntensity,
              side: THREE.DoubleSide,
            });
            mesh.material = std;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
          });
        } else if (resolved.spec.format === 'glb') {
          const spec = resolved.spec;
          const gltf = await loadGlbCachedShared(sharedCaches, spec.modelUrl, false);
          if (disposed || weaponIdRef.current !== wId) return;
          clone = normalizeGenericWeaponRoot(gltf.scene, spec.viewmodelScale);
          const white = new THREE.Color(0xffffff);
          const finishTint = new THREE.Color(finish.colorTint);
          const blendedTint = white.clone().lerp(finishTint, 0.35);
          clone.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const nextMats = mats.map((m) => {
              const std = m
                ? (m.clone() as THREE.MeshStandardMaterial)
                : new THREE.MeshStandardMaterial({ color: blendedTint });
              if (std.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                std.map.magFilter = THREE.NearestFilter;
              }
              if ('color' in std && std.color) {
                std.color.multiply(blendedTint);
              }
              std.side = THREE.DoubleSide;
              std.needsUpdate = true;
              return std;
            });
            mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
            mesh.castShadow = false;
            mesh.receiveShadow = false;
          });
        } else {
          // GitHub Pack FBX (e.g., Malorian.fbx)
          const spec = resolved.spec;
          const raw = await loadFbxCached(spec.modelUrl, '');
          if (disposed || weaponIdRef.current !== wId) return;
          clone = normalizeGenericWeaponRoot(raw, spec.viewmodelScale);
          const wTex = spec.textureUrl
            ? loadTextureSafe(texLoader, spec.textureUrl, textureCache, 1, 1, true)
            : null;
          clone.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const std = new THREE.MeshStandardMaterial({
              map: wTex ?? undefined,
              color: new THREE.Color(wTex ? 0xffffff : finish.colorTint),
              metalness: finish.metalness,
              roughness: finish.roughness,
              emissive: new THREE.Color(finish.emissive),
              emissiveIntensity: finish.emissiveIntensity,
              side: THREE.DoubleSide,
            });
            mesh.material = std;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
          });
        }

        const activeSpec = resolved.spec;
        clone.rotation.set(
          activeSpec.viewmodelRotation[0],
          activeSpec.viewmodelRotation[1],
          activeSpec.viewmodelRotation[2],
        );
        viewmodelRoot.position.set(
          activeSpec.viewmodelOffset[0],
          activeSpec.viewmodelOffset[1],
          activeSpec.viewmodelOffset[2],
        );
        viewmodelRoot.add(clone);
        viewmodelMeshGroup = clone;
      } catch {
        // Ignore transient unload race
      }
    }

    function syncViewportDataset() {
      const vp = viewportRef.current;
      if (!vp) return;
      vp.dataset.zoneId = zoneIdRef.current;
      vp.dataset.cameraMode = cameraPerspectiveRef.current;
      vp.dataset.playerX = player.x.toFixed(2);
      vp.dataset.playerZ = player.z.toFixed(2);
      vp.dataset.playerYaw = player.yaw.toFixed(3);
      vp.dataset.customPropCount = String(
        customPropsRef.current.filter((p) => p.zoneId === zoneIdRef.current).length,
      );
      vp.dataset.aliveEnemyCount = String(
        liveActors.filter((a) => a.def.kind === 'enemy' && a.alive).length,
      );
    }

    function applyCameraTransform(groundY: number, bobY: number) {
      const eyeY = groundY + 3.65 + bobY;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
      camera.rotation.z = 0;

      if (cameraSpringBlend <= 0.01) {
        camera.position.set(player.x, eyeY, player.z);
        viewmodelRoot.visible = true;
        playerAvatarGroup.visible = false;
      } else {
        // Smooth over-the-shoulder / Spring Arm 3rd-person camera (clamped inside zone bounds & above ground)
        const fwdX = -Math.sin(player.yaw);
        const fwdZ = -Math.cos(player.yaw);
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const armBack = 6.2 * cameraSpringBlend;
        const armRight = 1.15 * cameraSpringBlend;
        const armUp = (1.05 - Math.sin(player.pitch) * 1.4) * cameraSpringBlend;
        const rawCamX = player.x - fwdX * armBack + rightX * armRight;
        const rawCamZ = player.z - fwdZ * armBack + rightZ * armRight;
        const clampedCam = clampPsxPlayerPosition(zoneIdRef.current, rawCamX, rawCamZ);
        const camGround = psxTerrainHeightAt(zoneIdRef.current, clampedCam.x, clampedCam.z);
        const camY = Math.max(camGround + 1.2, eyeY + armUp);

        camera.position.set(clampedCam.x, camY, clampedCam.z);
        viewmodelRoot.visible =
          cameraPerspectiveRef.current === 'first_person' && cameraSpringBlend < 0.25;
        playerAvatarGroup.visible = true;
        playerAvatarGroup.position.set(player.x, groundY, player.z);
        playerAvatarGroup.rotation.y = player.yaw + Math.PI;
      }
      skyDome.position.copy(camera.position);
    }

    function syncCameraImmediate() {
      const groundY = psxTerrainHeightAt(zoneIdRef.current, player.x, player.z);
      applyCameraTransform(groundY, 0);
      syncViewportDataset();
      renderer.render(scene, camera);
    }

    async function rebuildPlayerAvatar() {
      const token = ++avatarBuildToken;
      if (playerAvatarMesh) {
        playerAvatarGroup.remove(playerAvatarMesh);
        disposeObjectTree(playerAvatarMesh, false);
        playerAvatarMesh = null;
      }
      if (playerAvatarMixer) {
        playerAvatarMixer.stopAllAction();
        playerAvatarMixer = null;
      }
      playerAvatarClips = [];
      playerAvatarAnimState = 'idle';
      if (playerAvatarCleanup) {
        playerAvatarCleanup();
        playerAvatarCleanup = null;
      }

      const recipe = activeCharRecipeRef.current;
      if (recipe && recipe.modelSource !== 'none') {
        try {
          const loaded = await loadCustomCharacterRecipeMesh(recipe);
          if (disposed || token !== avatarBuildToken) {
            loaded?.cleanupBlobUrls();
            return;
          }
          if (loaded) {
            playerAvatarGroup.add(loaded.root);
            playerAvatarMesh = loaded.root;
            playerAvatarClips = loaded.clips;
            playerAvatarCleanup = loaded.cleanupBlobUrls;
            if (loaded.clips.length > 0) {
              playerAvatarMixer = new THREE.AnimationMixer(loaded.root);
              const clip =
                loaded.clips.find((c) => c.name === recipe.activeClipName) ??
                loaded.clips.find((c) => /idle/i.test(c.name)) ??
                loaded.clips[0];
              playerAvatarMixer.clipAction(clip).play();
            }
            return;
          }
        } catch {
          // fall through to built-in gothic hooded silhouette
        }
      }

      // Clean Dark-Fantasy cloaked sentinel silhouette for 3rd-person exploration until user uploads GitHub hero .glb
      const cloakGrp = new THREE.Group();
      const cloakMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(recipe?.outfitPrimaryHex ?? '#1b2430'),
        roughness: 0.78,
        metalness: 0.14,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(recipe?.outfitAccentHex ?? '#cea17a'),
        roughness: 0.45,
        metalness: 0.55,
      });
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.76, 2.75, 10), cloakMat);
      coat.position.y = 1.4;
      coat.userData.ownsGeometry = true;
      cloakGrp.add(coat);

      const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.46, 0.62), trimMat);
      shoulders.position.y = 2.95;
      shoulders.userData.ownsGeometry = true;
      cloakGrp.add(shoulders);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.92, 8), cloakMat);
      hood.position.y = 3.65;
      hood.userData.ownsGeometry = true;
      cloakGrp.add(hood);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.24),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(recipe?.eyeHex ?? '#4ce0f5'),
          emissive: new THREE.Color(recipe?.eyeHex ?? '#4ce0f5'),
          emissiveIntensity: 0.9,
        }),
      );
      visor.position.set(0, 3.45, 0.28);
      visor.userData.ownsGeometry = true;
      cloakGrp.add(visor);

      if (disposed || token !== avatarBuildToken) return;
      playerAvatarGroup.add(cloakGrp);
      playerAvatarMesh = cloakGrp;
    }

    async function rebuildCustomLayer() {
      const token = ++customLayerToken;
      scene.remove(customLayerGroup);
      disposeObjectTree(customLayerGroup, false);
      customLayerGroup = new THREE.Group();
      scene.add(customLayerGroup);
      customFlickerLights = [];
      customColliders = [];

      const activeZone = zoneIdRef.current;
      const zoneProps = customPropsRef.current.filter((p) => p.zoneId === activeZone);
      const zoneLights = customLightsRef.current.filter((l) => l.zoneId === activeZone);
      const zonePortals = customPortalsRef.current.filter((pt) => pt.zoneId === activeZone);

      for (const lDef of zoneLights) {
        const gY = psxTerrainHeightAt(activeZone, lDef.x, lDef.z);
        const col = new THREE.Color(lDef.colorHex || '#ffb84d');
        const pt = new THREE.PointLight(col, lDef.intensity, lDef.distance, 1.6);
        pt.position.set(lDef.x, gY + lDef.y, lDef.z);
        customLayerGroup.add(pt);
        if (lDef.flicker) {
          customFlickerLights.push({
            light: pt,
            baseIntensity: lDef.intensity,
            phase: (lDef.x + lDef.z) * 0.7,
          });
        }

        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.26, 0),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        orb.position.set(lDef.x, gY + lDef.y, lDef.z);
        orb.userData.ownsGeometry = true;
        customLayerGroup.add(orb);
      }

      for (const pDef of zonePortals) {
        const gY = psxTerrainHeightAt(activeZone, pDef.x, pDef.z);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.6, 0.14, 8, 20),
          new THREE.MeshStandardMaterial({
            color: 0x60a5fa,
            emissive: 0x3b82f6,
            emissiveIntensity: 1.1,
          }),
        );
        ring.position.set(pDef.x, gY + 2.2, pDef.z);
        ring.userData.ownsGeometry = true;
        customLayerGroup.add(ring);
      }

      for (const prop of zoneProps) {
        const gY = psxTerrainHeightAt(activeZone, prop.x, prop.z);
        const built = await buildPlacedPropObject(
          { ...prop, y: gY + prop.y },
          sharedCaches,
        );
        if (disposed || token !== customLayerToken) return;
        customLayerGroup.add(built);
        if (prop.hasCollision) {
          const meta = ENGINE_PLACEABLE_PROPS_MAP[prop.assetId];
          customColliders.push({
            x: prop.x,
            z: prop.z,
            radius: (meta?.collisionRadius ?? 1.8) * Math.max(0.4, prop.scale),
          });
        }
      }

      syncViewportDataset();
    }

    async function rebuildActorsLayer() {
      const token = ++actorsLayerToken;
      for (const a of liveActors) {
        a.cleanup?.();
      }
      liveActors = [];
      scene.remove(actorsLayerGroup);
      disposeObjectTree(actorsLayerGroup, false);
      actorsLayerGroup = new THREE.Group();
      scene.add(actorsLayerGroup);

      const activeZone = zoneIdRef.current;
      const zoneActors = worldActorsRef.current.filter((a) => a.zoneId === activeZone);

      for (const def of zoneActors) {
        const built = await buildWorldActorMesh(def, sharedCaches, activeCharRecipeRef.current);
        if (disposed || token !== actorsLayerToken) {
          built.cleanup?.();
          return;
        }
        const gY = psxTerrainHeightAt(activeZone, def.x, def.z);
        built.root.position.set(def.x, gY, def.z);
        built.root.rotation.y = def.rotY;

        // Subtle overhead marker ring (cyan for friendly NPC, crimson for enemy)
        const ringColor = def.kind === 'npc' ? 0x4ce0f5 : 0xe11d48;
        const baseRing = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.25, 18),
          new THREE.MeshBasicMaterial({
            color: ringColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          }),
        );
        baseRing.rotation.x = -Math.PI / 2;
        baseRing.position.y = 0.08;
        baseRing.userData.ownsGeometry = true;
        built.root.add(baseRing);

        // Invisible accurate anatomical raycast hitbox aligned to Law 4 character height
        const hitbox = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, built.heightU, 2.1),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitbox.position.y = built.heightU * 0.5;
        hitbox.userData.actorId = def.id;
        hitbox.userData.ownsGeometry = true;
        built.root.add(hitbox);

        actorsLayerGroup.add(built.root);
        liveActors.push({
          def,
          root: built.root,
          hitboxMesh: hitbox,
          heightU: built.heightU,
          x: def.x,
          z: def.z,
          yaw: def.rotY,
          hp: def.maxHp,
          maxHp: def.maxHp,
          alive: true,
          patrolAngle: (def.x * 0.3 + def.z * 0.2) % (Math.PI * 2),
          stunTimer: 0,
          hitFlashTimer: 0,
          damagedRecentlyTimer: 0,
          mixer: built.mixer,
          clips: built.clips,
          idleClipName: built.idleClipName,
          walkClipName: built.walkClipName,
          activeAnimState: 'idle',
          cleanup: built.cleanup,
        });
      }

      syncViewportDataset();
    }

    async function rebuildZone(targetZone: PsxZoneId) {
      const myToken = ++buildToken;
      const zoneDef = PSX_ZONES_MAP[targetZone];
      setLoadingLabel(`Carregando ${zoneDef.name}...`);

      scene.remove(zoneGroup);
      disposeObjectTree(zoneGroup, false);
      zoneGroup = new THREE.Group();
      scene.add(zoneGroup);
      tintedMaterials = [];
      animatedProps = [];
      accentLights = [];

      player.x = zoneDef.spawn.x;
      player.z = zoneDef.spawn.z;
      player.vx = 0;
      player.vz = 0;
      player.yaw = zoneDef.spawn.yaw;
      player.pitch = -0.04;

      // Ground & roads added immediately so viewport is NEVER blank
      if (targetZone === 'floresta_yavanna') {
        const groundGeo = new THREE.PlaneGeometry(150, 150, 48, 48);
        groundGeo.rotateX(-Math.PI / 2);
        const posAttr = groundGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          posAttr.setY(i, psxTerrainHeightAt('floresta_yavanna', posAttr.getX(i), posAttr.getZ(i)));
        }
        groundGeo.computeVertexNormals();
        const grassTex = loadTextureSafe(
          texLoader,
          PSX_ASSET_PATHS.forestGroundTex.wildGrass,
          textureCache,
          28,
          28,
          true,
        );
        const groundMat = new THREE.MeshStandardMaterial({
          map: grassTex,
          roughness: 0.92,
          metalness: 0.04,
        });
        tintedMaterials.push({ mat: groundMat, group: 'ground', baseColor: new THREE.Color(0xffffff) });
        const groundMesh = new THREE.Mesh(groundGeo, groundMat);
        groundMesh.receiveShadow = true;
        zoneGroup.add(groundMesh);

        const gravelTex = loadTextureSafe(
          texLoader,
          PSX_ASSET_PATHS.forestGroundTex.gravel,
          textureCache,
          3,
          18,
          true,
        );
        const roadMat = new THREE.MeshStandardMaterial({
          map: gravelTex,
          roughness: 0.9,
          metalness: 0.05,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        tintedMaterials.push({ mat: roadMat, group: 'stone', baseColor: new THREE.Color(0xd2cfc6) });
        const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 92), roadMat);
        roadMesh.rotation.x = -Math.PI / 2;
        roadMesh.position.set(0, 0.04, 8);
        roadMesh.receiveShadow = true;
        zoneGroup.add(roadMesh);

        const earthTex = loadTextureSafe(
          texLoader,
          PSX_ASSET_PATHS.forestGroundTex.earth,
          textureCache,
          8,
          8,
          true,
        );
        const clearingMat = new THREE.MeshStandardMaterial({
          map: earthTex,
          roughness: 0.92,
          metalness: 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        tintedMaterials.push({ mat: clearingMat, group: 'ground', baseColor: new THREE.Color(0xcbc4b8) });
        const clearingMesh = new THREE.Mesh(new THREE.CircleGeometry(21, 24), clearingMat);
        clearingMesh.rotation.x = -Math.PI / 2;
        clearingMesh.position.set(0, 0.055, -14);
        zoneGroup.add(clearingMesh);
      } else if (targetZone === 'cidadela_sunavesta') {
        // Brand-new 4th Zone built with the uploaded 3D Retro Medieval Fantasy Kit textures!
        const cobbleTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.medievalTexBase}Paving-Cobble.png`,
          textureCache,
          28,
          28,
          true,
        );
        const floorMat = new THREE.MeshStandardMaterial({
          map: cobbleTex,
          roughness: 0.88,
          metalness: 0.06,
        });
        tintedMaterials.push({ mat: floorMat, group: 'stone', baseColor: new THREE.Color(0xcfd4da) });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        zoneGroup.add(floor);

        const sqTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.medievalTexBase}Floor-Tiles.png`,
          textureCache,
          4,
          16,
          true,
        );
        const roadMat = new THREE.MeshStandardMaterial({
          map: sqTex,
          roughness: 0.82,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        tintedMaterials.push({ mat: roadMat, group: 'stone', baseColor: new THREE.Color(0xbac2cb) });
        const mainAvenue = new THREE.Mesh(new THREE.PlaneGeometry(12, 82), roadMat);
        mainAvenue.rotation.x = -Math.PI / 2;
        mainAvenue.position.set(0, 0.04, 4);
        zoneGroup.add(mainAvenue);

        // Build medieval chapel, timbered houses & watchtowers immediately
        const chapel = buildMedievalHouseGroup(texLoader, textureCache, tintedMaterials, 18, 14, 13.5, 'chapel');
        chapel.position.set(0, 0, -28);
        zoneGroup.add(chapel);

        const housePlacements: [number, number, number, number, number, number, 'stone' | 'timber'][] = [
          [-22, 18, 12, 10, 9.5, Math.PI / 2, 'timber'],
          [22, 18, 12, 10, 9.0, -Math.PI / 2, 'timber'],
          [-24, -4, 13, 10, 10.5, Math.PI / 2, 'stone'],
          [24, -4, 13, 10, 10.0, -Math.PI / 2, 'timber'],
          [-22, -26, 9, 9, 15.0, 0.2, 'stone'],
          [22, -26, 9, 9, 15.0, -0.2, 'stone'],
        ];
        for (const [hx, hz, hw, hd, hh, rotY, kind] of housePlacements) {
          const bld = buildMedievalHouseGroup(texLoader, textureCache, tintedMaterials, hw, hd, hh, kind);
          bld.position.set(hx, 0, hz);
          bld.rotation.y = rotY;
          zoneGroup.add(bld);
        }
      } else if (targetZone === 'palacio_drakta') {
        const stoneTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.medievalTexBase}Paving-Square.png`,
          textureCache,
          24,
          24,
          true,
        );
        const floorMat = new THREE.MeshStandardMaterial({
          map: stoneTex,
          roughness: 0.86,
          metalness: 0.1,
        });
        tintedMaterials.push({ mat: floorMat, group: 'stone', baseColor: new THREE.Color(0xc7ccd1) });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        zoneGroup.add(floor);

        const stoneDarkTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.palastTexBase}SAM_9036.JPG`,
          textureCache,
          3,
          14,
          true,
        );
        const runnerMat = new THREE.MeshStandardMaterial({
          map: stoneDarkTex,
          roughness: 0.8,
          metalness: 0.15,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        tintedMaterials.push({ mat: runnerMat, group: 'stone', baseColor: new THREE.Color(0xa6aeb8) });
        const runner = new THREE.Mesh(new THREE.PlaneGeometry(11, 76), runnerMat);
        runner.rotation.x = -Math.PI / 2;
        runner.position.set(0, 0.04, 6);
        zoneGroup.add(runner);
      } else {
        // Distrito Industrial de Borineya
        const concreteTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.industrialTexBase}Concrete.png`,
          textureCache,
          26,
          26,
          true,
        );
        const concreteNorm = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.industrialTexBase}Concrete_n.png`,
          textureCache,
          26,
          26,
          false,
        );
        const groundMat = new THREE.MeshStandardMaterial({
          map: concreteTex,
          normalMap: concreteNorm,
          roughness: 0.86,
          metalness: 0.14,
        });
        tintedMaterials.push({ mat: groundMat, group: 'industrial', baseColor: new THREE.Color(0xbec6cc) });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        zoneGroup.add(ground);

        const roadTex = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.industrialTexBase}Road.png`,
          textureCache,
          1,
          12,
          true,
        );
        const roadNorm = loadTextureSafe(
          texLoader,
          `${PSX_ASSET_PATHS.industrialTexBase}Road_n.png`,
          textureCache,
          1,
          12,
          false,
        );
        const roadMat = new THREE.MeshStandardMaterial({
          map: roadTex,
          normalMap: roadNorm,
          roughness: 0.78,
          metalness: 0.18,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        tintedMaterials.push({ mat: roadMat, group: 'industrial', baseColor: new THREE.Color(0xd0d4d8) });
        const ave = new THREE.Mesh(new THREE.PlaneGeometry(15, 118), roadMat);
        ave.rotation.x = -Math.PI / 2;
        ave.position.set(0, 0.04, 0);
        zoneGroup.add(ave);

        // Add composite Plumbing & Wiring industrial turbines/generators right away!
        const mach1 = buildPlumbingMachineryGroup(texLoader, textureCache, tintedMaterials);
        mach1.position.set(-14, 0, -16);
        mach1.rotation.y = 0.4;
        zoneGroup.add(mach1);

        const mach2 = buildPlumbingMachineryGroup(texLoader, textureCache, tintedMaterials);
        mach2.position.set(14, 0, -10);
        mach2.rotation.y = -Math.PI * 0.65;
        zoneGroup.add(mach2);
      }

      for (const lm of zoneDef.landmarks) {
        const y = psxTerrainHeightAt(targetZone, lm.x, lm.z);
        addLandmarkBeacon(lm, y, zoneGroup);
      }
      applyAtmosphere();
      syncCameraImmediate();

      try {
        if (targetZone === 'floresta_yavanna') {
          const [forestFbx, natureFbx, palastFbx, skullFbx, skelFbx, swordFbx] = await Promise.all([
            loadFbxCached(PSX_ASSET_PATHS.forestCollectionFbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.natureFbx, PSX_ASSET_PATHS.natureTexBase),
            loadFbxCached(PSX_ASSET_PATHS.palastFbx, PSX_ASSET_PATHS.palastTexBase),
            loadFbxCached(PSX_ASSET_PATHS.skullFbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.skeletonFbx, '/assets/psx/skull/'),
            loadFbxCached(PSX_ASSET_PATHS.swordFbx, '/assets/psx/skull/'),
          ]);
          if (disposed || myToken !== buildToken) return;

          const barkTex = loadTextureSafe(texLoader, `${PSX_ASSET_PATHS.natureTexBase}wood.JPG`, textureCache, 1, 1, true);
          const leafTex = loadTextureSafe(texLoader, `${PSX_ASSET_PATHS.natureTexBase}treeleaf.jpg`, textureCache, 1, 1, true);
          const rockTex = loadTextureSafe(texLoader, `${PSX_ASSET_PATHS.natureTexBase}rock.jpg`, textureCache, 1, 1, true);
          const grassBladeTex = loadTextureSafe(texLoader, `${PSX_ASSET_PATHS.natureTexBase}grass.jpg`, textureCache, 1, 1, true);

          const findMesh = (root: THREE.Group, name: string) => root.getObjectByName(name) ?? null;

          const treeSources = [
            findMesh(forestFbx, 'PSX_Tree1'),
            findMesh(forestFbx, 'PSX_Tree2'),
            findMesh(forestFbx, 'PSX_Tree3'),
            findMesh(forestFbx, 'PSX_Tree4'),
            findMesh(natureFbx, 'Tree'),
            findMesh(natureFbx, 'lilTree'),
          ].filter(Boolean) as THREE.Object3D[];

          const treeSpots: [number, number, number, number][] = [
            [-14, 28, 12.5, 0], [15, 26, 13.5, 1], [-18, 16, 15.0, 2], [17, 15, 14.2, 3],
            [-15, 4, 13.0, 4], [16, 2, 14.8, 0], [-25, 22, 16.5, 2], [26, 20, 15.5, 3],
            [-28, 6, 15.0, 1], [27, 4, 16.0, 2], [-30, -14, 17.0, 3], [28, -12, 16.0, 0],
            [-16, -34, 15.5, 2], [15, -35, 14.5, 1], [-32, -32, 18.0, 3], [0, -42, 18.5, 2],
            [-36, 16, 16.0, 4], [35, 14, 16.5, 1], [-22, 38, 13.0, 5], [22, 36, 12.5, 5],
            [36, -24, 15.5, 4], [-38, -4, 17.5, 2], [20, -40, 16.0, 3], [-24, -42, 15.0, 0],
          ];

          for (const [tx, tz, th, idx] of treeSpots) {
            const src = treeSources[idx % treeSources.length];
            if (!src) continue;
            const inst = cloneNormalizedMesh(src, th);
            inst.position.set(tx, psxTerrainHeightAt('floresta_yavanna', tx, tz) - 0.15, tz);
            inst.rotation.y = (tx * 0.37 + tz * 0.51) % (Math.PI * 2);
            convertObjectMaterials(inst, 'foliage', tintedMaterials, {
              doubleSide: true,
              fallbackByMatName: (m) => {
                const lower = m.toLowerCase();
                if (lower.includes('crown') || lower.includes('leaf') || lower.includes('bush')) {
                  return { map: leafTex, tintGroup: 'foliage' };
                }
                if (lower.includes('tree') || lower.includes('bark') || lower.includes('wood')) {
                  return { map: barkTex, tintGroup: 'stone' };
                }
                return null;
              },
            });
            zoneGroup.add(inst);
          }

          const rockSrc = findMesh(forestFbx, 'PSX_Rock') ?? findMesh(natureFbx, 'Rock');
          const trunkSrc = findMesh(forestFbx, 'PSX_Treetrunk');
          const bushSrc = findMesh(natureFbx, 'Bush');
          const reedSrc = findMesh(forestFbx, 'PSX_Reed') ?? findMesh(forestFbx, 'PSX_Grass');
          const cliffSrc = findMesh(natureFbx, 'Cliff');
          const stonewallSrc = findMesh(natureFbx, 'Stonewall');

          if (rockSrc) {
            for (const [rx, rz, rh] of [
              [-9.5, 22, 2.2], [10.5, 18, 2.6], [-12, -2, 3.1], [12.5, -6, 2.4],
              [-26, -18, 3.6], [19, -22, 3.2], [-17, 32, 2.8], [21, 30, 2.5],
            ] as [number, number, number][]) {
              const inst = cloneNormalizedMesh(rockSrc, rh);
              inst.position.set(rx, psxTerrainHeightAt('floresta_yavanna', rx, rz) - 0.1, rz);
              inst.rotation.y = (rx + rz) * 0.4;
              convertObjectMaterials(inst, 'stone', tintedMaterials, {
                fallbackByMatName: () => ({ map: rockTex, tintGroup: 'stone' }),
              });
              zoneGroup.add(inst);
            }
          }

          if (trunkSrc) {
            const log = cloneNormalizedMesh(trunkSrc, 1.8);
            log.position.set(-10.5, psxTerrainHeightAt('floresta_yavanna', -10.5, 12), 12);
            log.rotation.y = 0.65;
            convertObjectMaterials(log, 'stone', tintedMaterials, {
              fallbackByMatName: () => ({ map: barkTex, tintGroup: 'stone' }),
            });
            zoneGroup.add(log);
          }

          if (bushSrc || reedSrc) {
            const foliageSpots: [number, number, number][] = [
              [-8.5, 27, 1.5], [8.8, 24, 1.4], [-9.2, 14, 1.7], [9.4, 11, 1.6],
              [-11.5, -14, 1.8], [11.5, -16, 1.7], [-16, -24, 1.9], [16, -24, 1.8],
            ];
            for (let i = 0; i < foliageSpots.length; i++) {
              const [fx, fz, fh] = foliageSpots[i];
              const src = i % 2 === 0 && bushSrc ? bushSrc : reedSrc ?? bushSrc!;
              const inst = cloneNormalizedMesh(src, fh);
              inst.position.set(fx, psxTerrainHeightAt('floresta_yavanna', fx, fz), fz);
              inst.rotation.y = i * 1.1;
              convertObjectMaterials(inst, 'foliage', tintedMaterials, {
                doubleSide: true,
                fallbackByMatName: () => ({ map: grassBladeTex, tintGroup: 'foliage' }),
              });
              zoneGroup.add(inst);
            }
          }

          if (cliffSrc) {
            for (const [cx, cz, rot] of [
              [-44, -26, 0.4], [44, -28, -0.5], [0, -52, 0],
            ] as [number, number, number][]) {
              const inst = cloneNormalizedMesh(cliffSrc, 14);
              inst.position.set(cx, psxTerrainHeightAt('floresta_yavanna', cx, cz) - 0.5, cz);
              inst.rotation.y = rot;
              convertObjectMaterials(inst, 'stone', tintedMaterials, {
                fallbackByMatName: () => ({ map: rockTex, tintGroup: 'stone' }),
              });
              zoneGroup.add(inst);
            }
          }

          if (stonewallSrc) {
            const wallTex = loadTextureSafe(texLoader, `${PSX_ASSET_PATHS.natureTexBase}stonewall.JPG`, textureCache, 1, 1, true);
            for (const [wx, wz, rot] of [
              [22, -26, 0.5], [30, -30, 0.5], [-11, -24, 0.15], [11, -24, -0.15],
            ] as [number, number, number][]) {
              const inst = cloneNormalizedMesh(stonewallSrc, 3.6);
              inst.position.set(wx, psxTerrainHeightAt('floresta_yavanna', wx, wz), wz);
              inst.rotation.y = rot;
              convertObjectMaterials(inst, 'stone', tintedMaterials, {
                fallbackByMatName: () => ({ map: wallTex, tintGroup: 'stone' }),
              });
              zoneGroup.add(inst);
            }
          }

          const shrineSrc = findMesh(palastFbx, 'shrine');
          const obeliskSrc = findMesh(palastFbx, 'obelisk');
          if (shrineSrc) {
            const shrine = cloneNormalizedMesh(shrineSrc, 10.5);
            shrine.position.set(0, psxTerrainHeightAt('floresta_yavanna', 0, -24), -24);
            convertObjectMaterials(shrine, 'stone', tintedMaterials);
            zoneGroup.add(shrine);
          }
          if (obeliskSrc) {
            for (const ox of [-9.5, 9.5]) {
              const ob = cloneNormalizedMesh(obeliskSrc, 7.2);
              ob.position.set(ox, psxTerrainHeightAt('floresta_yavanna', ox, -20), -20);
              convertObjectMaterials(ob, 'stone', tintedMaterials);
              zoneGroup.add(ob);
            }
          }

          const swordTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.swordTex, textureCache, 1, 1, true);
          const swordInst = cloneNormalizedWeaponMesh(swordFbx, 'sword', 3.0);
          swordInst.position.set(0, psxTerrainHeightAt('floresta_yavanna', 0, 4) + 2.1, 4);
          convertObjectMaterials(swordInst, 'neutral', tintedMaterials, {
            overrideMap: swordTex,
            metalness: 0.72,
            roughness: 0.34,
          });
          zoneGroup.add(swordInst);
          animatedProps.push({ obj: swordInst, baseY: swordInst.position.y, kind: 'float' });

          const skullTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.skullTex, textureCache, 1, 1, true);
          const skullInst = cloneNormalizedMesh(skullFbx, 2.4);
          skullInst.position.set(-22, psxTerrainHeightAt('floresta_yavanna', -22, -10) + 0.6, -10);
          skullInst.rotation.y = 0.6;
          convertObjectMaterials(skullInst, 'stone', tintedMaterials, { overrideMap: skullTex });
          zoneGroup.add(skullInst);

          const skelTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.skeletonTex, textureCache, 1, 1, true);
          const skelInst = cloneNormalizedMesh(skelFbx, 4.3);
          skelInst.position.set(-19.5, psxTerrainHeightAt('floresta_yavanna', -19.5, -8.5), -8.5);
          skelInst.rotation.y = 0.85;
          convertObjectMaterials(skelInst, 'stone', tintedMaterials, {
            overrideMap: skelTex,
            alphaTest: 0.35,
            doubleSide: true,
          });
          zoneGroup.add(skelInst);
          animatedProps.push({ obj: skelInst, baseY: skelInst.position.y, kind: 'sway' });
        } else if (targetZone === 'cidadela_sunavesta') {
          const [knifeFbx, dbShotgunFbx, natureFbx] = await Promise.all([
            loadFbxCached(PSX_ASSET_PATHS.knife1Fbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.shotgunDoubleFbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.natureFbx, PSX_ASSET_PATHS.natureTexBase),
          ]);
          if (disposed || myToken !== buildToken) return;

          // Floating 3D Knife landmark at (-10, 10)
          const knifeTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.knife1BloodTex, textureCache, 1, 1, true);
          const knifeInst = cloneNormalizedWeaponMesh(knifeFbx, 'knife', 1.65);
          knifeInst.position.set(-10, 2.1, 10);
          convertObjectMaterials(knifeInst, 'neutral', tintedMaterials, {
            overrideMap: knifeTex,
            metalness: 0.7,
            roughness: 0.32,
            doubleSide: true,
          });
          zoneGroup.add(knifeInst);
          animatedProps.push({ obj: knifeInst, baseY: 2.1, kind: 'float' });

          // Floating 3D Double-Barrel Shotgun landmark at (11, 4)
          const sgTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.shotgunDoubleTex, textureCache, 1, 1, true);
          const sgInst = cloneNormalizedWeaponMesh(dbShotgunFbx, 'shotgun', 2.4);
          sgInst.position.set(11, 2.2, 4);
          convertObjectMaterials(sgInst, 'neutral', tintedMaterials, {
            overrideMap: sgTex,
            metalness: 0.58,
            roughness: 0.42,
            doubleSide: true,
          });
          zoneGroup.add(sgInst);
          animatedProps.push({ obj: sgInst, baseY: 2.2, kind: 'float' });

          const treeSrc = natureFbx.getObjectByName('Tree');
          if (treeSrc) {
            for (const [tx, tz] of [
              [-36, 30], [36, 30], [-38, -28], [38, -28],
            ] as [number, number][]) {
              const inst = cloneNormalizedMesh(treeSrc, 14.5);
              inst.position.set(tx, 0, tz);
              convertObjectMaterials(inst, 'foliage', tintedMaterials, { doubleSide: true });
              zoneGroup.add(inst);
            }
          }
        } else if (targetZone === 'palacio_drakta') {
          const [palastFbx, natureFbx, skullFbx, skelFbx] = await Promise.all([
            loadFbxCached(PSX_ASSET_PATHS.palastFbx, PSX_ASSET_PATHS.palastTexBase),
            loadFbxCached(PSX_ASSET_PATHS.natureFbx, PSX_ASSET_PATHS.natureTexBase),
            loadFbxCached(PSX_ASSET_PATHS.skullFbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.skeletonFbx, '/assets/psx/skull/'),
          ]);
          if (disposed || myToken !== buildToken) return;

          const findMesh = (root: THREE.Group, name: string) => root.getObjectByName(name) ?? null;
          const angelWall = findMesh(palastFbx, 'AngelWall');
          const devilsFace = findMesh(palastFbx, 'Devilsface');
          const wall = findMesh(palastFbx, 'Wall');
          const shrine = findMesh(palastFbx, 'shrine');
          const obelisk = findMesh(palastFbx, 'obelisk');
          const tree = findMesh(natureFbx, 'Tree');

          if (angelWall) {
            const inst = cloneNormalizedMesh(angelWall, 18);
            inst.position.set(0, 0, -26);
            convertObjectMaterials(inst, 'stone', tintedMaterials);
            zoneGroup.add(inst);
          }
          if (devilsFace) {
            for (const dx of [-16, 16]) {
              const inst = cloneNormalizedMesh(devilsFace, 10);
              inst.position.set(dx, 0, -24);
              inst.rotation.y = dx < 0 ? 0.32 : -0.32;
              convertObjectMaterials(inst, 'stone', tintedMaterials);
              zoneGroup.add(inst);
            }
          }
          if (wall) {
            for (const [wx, wz, rot] of [
              [-28, -10, Math.PI / 2], [-28, 12, Math.PI / 2],
              [28, -10, -Math.PI / 2], [28, 12, -Math.PI / 2],
              [-20, 32, 0], [20, 32, 0],
            ] as [number, number, number][]) {
              const inst = cloneNormalizedMesh(wall, 15);
              inst.position.set(wx, 0, wz);
              inst.rotation.y = rot;
              convertObjectMaterials(inst, 'stone', tintedMaterials);
              zoneGroup.add(inst);
            }
          }
          if (shrine) {
            const inst = cloneNormalizedMesh(shrine, 9.5);
            inst.position.set(0, 0, -14);
            convertObjectMaterials(inst, 'stone', tintedMaterials);
            zoneGroup.add(inst);
          }
          if (obelisk) {
            for (const [ox, oz] of [[-18, 0], [18, 0], [-16, 20], [16, 20]] as [number, number][]) {
              const inst = cloneNormalizedMesh(obelisk, 8.8);
              inst.position.set(ox, 0, oz);
              convertObjectMaterials(inst, 'stone', tintedMaterials);
              zoneGroup.add(inst);
            }
          }
          if (tree) {
            for (const [tx, tz] of [[-36, -24], [36, -24], [-36, 26], [36, 26]] as [number, number][]) {
              const inst = cloneNormalizedMesh(tree, 15);
              inst.position.set(tx, 0, tz);
              convertObjectMaterials(inst, 'foliage', tintedMaterials, { doubleSide: true });
              zoneGroup.add(inst);
            }
          }

          const skullTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.skullTex, textureCache, 1, 1, true);
          const skelTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.skeletonTex, textureCache, 1, 1, true);
          const sk1 = cloneNormalizedMesh(skelFbx, 4.4);
          sk1.position.set(-10, 0, -16);
          sk1.rotation.y = 0.45;
          convertObjectMaterials(sk1, 'stone', tintedMaterials, {
            overrideMap: skelTex,
            alphaTest: 0.35,
            doubleSide: true,
          });
          zoneGroup.add(sk1);
          animatedProps.push({ obj: sk1, baseY: 0, kind: 'sway' });

          const skull = cloneNormalizedMesh(skullFbx, 2.8);
          skull.position.set(14, 0.5, -14);
          skull.rotation.y = -0.5;
          convertObjectMaterials(skull, 'stone', tintedMaterials, { overrideMap: skullTex });
          zoneGroup.add(skull);
        } else {
          // Distrito Industrial de Borineya
          const [indFbx, revFbx, pumpFbx] = await Promise.all([
            loadFbxCached(PSX_ASSET_PATHS.industrialFbx, PSX_ASSET_PATHS.industrialTexBase),
            loadFbxCached(PSX_ASSET_PATHS.revolverFbx, ''),
            loadFbxCached(PSX_ASSET_PATHS.shotgunPumpFbx, ''),
          ]);
          if (disposed || myToken !== buildToken) return;

          const findMesh = (root: THREE.Group, name: string) => root.getObjectByName(name) ?? null;

          const indPlacements: [string, number, number, number, number][] = [
            ['Building_2', -22, 16, 15.5, Math.PI / 2],
            ['Building_5', 22, 18, 12.5, -Math.PI / 2],
            ['Building_7', -22, -16, 13.0, Math.PI / 2],
            ['Building_8', 25, -18, 18.0, -Math.PI / 2],
            ['Cooling_tower', -30, -38, 22.0, 0.2],
            ['Liquid_reservoir_1', 26, -40, 11.5, 0],
            ['Pipes_horizontal_long', -15, 0, 7.5, Math.PI / 2],
            ['Pipes_vertical_short', 13, -4, 6.2, 0],
            ['Fence_long', -11, 28, 3.6, Math.PI / 2],
            ['Fence_long', 11, 28, 3.6, Math.PI / 2],
            ['Roadblock', -4.5, -32, 2.2, 0.15],
            ['Roadblock', 4.5, -32, 2.2, -0.15],
            ['Cargo_1_close', 14, 2, 5.2, 0.25],
            ['Palet_stack', 6, 10, 1.35, 0.15],
            ['Barrel_1', -9, 14, 1.7, 0],
            ['Barrel_3', -10.5, 12.6, 1.7, 0.5],
            ['Metal_cabinet_1', 9.5, 13, 2.8, -0.8],
          ];

          for (const [mName, mx, mz, mh, rotY] of indPlacements) {
            const src = findMesh(indFbx, mName);
            if (!src) continue;
            const inst = cloneNormalizedMesh(src, mh);
            inst.position.set(mx, 0, mz);
            inst.rotation.y = rotY;
            convertObjectMaterials(inst, 'industrial', tintedMaterials, {
              roughness: 0.62,
              metalness: 0.34,
            });
            zoneGroup.add(inst);
          }

          const revTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.revolverTex, textureCache, 1, 1, true);
          const revInst = cloneNormalizedWeaponMesh(revFbx, 'revolver', 1.45);
          revInst.position.set(6, 2.3, 10);
          convertObjectMaterials(revInst, 'neutral', tintedMaterials, {
            overrideMap: revTex,
            metalness: 0.55,
            roughness: 0.48,
          });
          zoneGroup.add(revInst);
          animatedProps.push({ obj: revInst, baseY: 2.3, kind: 'float' });

          const pumpTex = loadTextureSafe(texLoader, PSX_ASSET_PATHS.shotgunPumpTex, textureCache, 1, 1, true);
          const pumpInst = cloneNormalizedWeaponMesh(pumpFbx, 'shotgun', 2.4);
          pumpInst.position.set(-10, 2.2, -4);
          convertObjectMaterials(pumpInst, 'neutral', tintedMaterials, {
            overrideMap: pumpTex,
            metalness: 0.62,
            roughness: 0.4,
            doubleSide: true,
          });
          zoneGroup.add(pumpInst);
          animatedProps.push({ obj: pumpInst, baseY: 2.2, kind: 'float' });
        }
      } catch (err) {
        console.warn('PSX zone partial load warning:', err);
      }

      if (!disposed && myToken === buildToken) {
        applyAtmosphere();
        syncCameraImmediate();
        setLoadingLabel('');
      }
    }

    function warpNearLandmark(landmarkId: string) {
      const zoneDef = PSX_ZONES_MAP[zoneIdRef.current];
      const lm = zoneDef.landmarks.find((l) => l.id === landmarkId);
      if (!lm) return;
      const offsetDist = Math.min(6.5, lm.interactRadius * 0.65);
      const nextPos = clampPsxPlayerPosition(zoneIdRef.current, lm.x, lm.z + offsetDist);
      player.x = nextPos.x;
      player.z = nextPos.z;
      player.vx = 0;
      player.vz = 0;
      player.yaw = Math.atan2(-(lm.x - player.x), -(lm.z - player.z));
      player.pitch = -0.04;
    }

    const combatRaycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);

    function showTransientCombatBanner(
      text: string,
      tone: 'hit' | 'crit' | 'miss' | 'kill',
      hpPct?: number,
      targetName?: string,
    ) {
      setCombatFeedback({ text, tone, hpPct, targetName });
      window.clearTimeout(combatFeedbackTimeout);
      combatFeedbackTimeout = window.setTimeout(() => {
        setCombatFeedback(null);
      }, 2800);
    }

    function performAnatomical3DAttack() {
      const resolved = resolveAny3DWeaponSpec(weaponIdRef.current);
      const isFirearm = resolved.spec.category === 'firearm';
      const slots = audioSlotsRef.current;
      if (slots) {
        const audioSlotId: AudioSlotId =
          resolved.kind === 'psx'
            ? resolved.spec.orientationKind === 'revolver'
              ? 'shotRevolver'
              : resolved.spec.orientationKind === 'shotgun'
                ? 'shotShotgun'
                : 'bladeSlash'
            : isFirearm
              ? 'shotRevolver'
              : 'bladeSlash';
        void playEngineAudioSlot(slots[audioSlotId], mutedRef.current);
      }

      const wStats = weaponStatsRef.current ?? {
        ad: 38,
        ap: 8,
        trueDmg: 0,
        rangeBlocks: 11.5,
        noiseModBlocks: 14,
        critChancePct: 10,
        critDamagePct: 20,
        isFirearm,
      };

      // Emit real noise in Blocks so nearby enemies react!
      recentWeaponNoiseBlocks = Math.max(recentWeaponNoiseBlocks, wStats.noiseModBlocks);
      recentWeaponNoiseTimer = 2.6;

      const enemyHitboxes = liveActors
        .filter((a) => a.def.kind === 'enemy' && a.alive)
        .map((a) => a.hitboxMesh);

      if (enemyHitboxes.length === 0) return;

      camera.updateMatrixWorld(true);
      combatRaycaster.setFromCamera(centerNdc, camera);
      const hits = combatRaycaster.intersectObjects(enemyHitboxes, false);

      let targetActor: LiveActorRuntime | null = null;
      let hitHeightRatio = 0.58;
      let hitLateralRatio = 0;

      if (hits.length > 0) {
        const hit = hits[0];
        const hitId = hit.object.userData.actorId as string | undefined;
        targetActor = liveActors.find((a) => a.def.id === hitId) ?? null;
        if (targetActor) {
          const groundY = psxTerrainHeightAt(zoneIdRef.current, targetActor.x, targetActor.z);
          hitHeightRatio = Math.max(0, Math.min(1, (hit.point.y - groundY) / targetActor.heightU));
          const localDx = hit.point.x - targetActor.x;
          const localDz = hit.point.z - targetActor.z;
          hitLateralRatio = Math.min(1, Math.hypot(localDx, localDz) / 1.05);
        }
      } else {
        // Soft cone aim assist ONLY for close melee / center-aligned target (still checks strict rangeBlocks!)
        const fwdX = -Math.sin(player.yaw);
        const fwdZ = -Math.cos(player.yaw);
        let bestDot = 0.94;
        for (const a of liveActors) {
          if (a.def.kind !== 'enemy' || !a.alive) continue;
          const dx = a.x - player.x;
          const dz = a.z - player.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.01) continue;
          const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
          if (dot > bestDot) {
            bestDot = dot;
            targetActor = a;
            hitHeightRatio = Math.max(0.15, Math.min(0.95, 0.56 + player.pitch * 0.7));
          }
        }
      }

      if (!targetActor) return;

      attackSequenceCount += 1;
      const result = resolve3DAnatomicalHit({
        attackerX: player.x,
        attackerZ: player.z,
        targetX: targetActor.x,
        targetZ: targetActor.z,
        targetFacingYaw: targetActor.yaw,
        hitHeightRatio,
        hitLateralRatio,
        weaponRangeBlocks: wStats.rangeBlocks,
        rawAd: wStats.ad,
        rawAp: wStats.ap,
        rawTrue: wStats.trueDmg ?? 0,
        targetAr: targetActor.def.ar,
        targetMr: targetActor.def.mr,
        critChancePct: wStats.critChancePct,
        critDamagePct: wStats.critDamagePct,
        attackCount: attackSequenceCount,
        stunRoll: Math.random(),
      });

      if (result.outOfRange) {
        showTransientCombatBanner(
          `FORA DE ALCANCE (${result.distanceBlocks} / ${wStats.rangeBlocks} Bl) — ${targetActor.def.name}`,
          'miss',
        );
        onCombatHitRef.current?.({
          actorId: targetActor.def.id,
          actorName: targetActor.def.name,
          result,
          remainingHp: targetActor.hp,
          maxHp: targetActor.maxHp,
          defeated: false,
        });
        return;
      }

      if (slots) {
        void playEngineAudioSlot(slots.hitImpact, mutedRef.current);
      }

      targetActor.hp = Math.max(0, targetActor.hp - result.totalDamage);
      targetActor.hitFlashTimer = 0.22;
      targetActor.damagedRecentlyTimer = 8.0;
      if (result.stunned) {
        targetActor.stunTimer = 2.0;
      }

      const defeated = targetActor.hp <= 0;
      if (defeated) {
        targetActor.alive = false;
        targetActor.root.visible = false;
        syncViewportDataset();
        onEnemyDefeatedRef.current?.(targetActor.def);
        showTransientCombatBanner(
          `${targetActor.def.name} ABATIDO (${result.zoneLabel.toUpperCase()} · ${result.totalDamage} DANO) · +${targetActor.def.goldReward} Ouro`,
          'kill',
          0,
          targetActor.def.name,
        );
      } else {
        const flags = [
          result.isCrit ? `CRÍTICO ${result.critMultiplier}x` : '',
          result.isBackstab ? 'COSTAS' : '',
          result.stunned ? 'ATORDOADO!' : '',
        ]
          .filter(Boolean)
          .join(' · ');
        showTransientCombatBanner(
          `${result.zoneLabel.toUpperCase()} · -${result.totalDamage} HP (${result.distanceBlocks} Bl)${flags ? ` · ${flags}` : ''} — ${targetActor.hp}/${targetActor.maxHp} HP`,
          result.isCrit ? 'crit' : 'hit',
          Math.round((targetActor.hp / targetActor.maxHp) * 100),
          targetActor.def.name,
        );
      }

      onCombatHitRef.current?.({
        actorId: targetActor.def.id,
        actorName: targetActor.def.name,
        result,
        remainingHp: targetActor.hp,
        maxHp: targetActor.maxHp,
        defeated,
      });
    }

    function triggerWeaponAction() {
      player.weaponKick = 1.0;
      setCrosshairRecoil(true);
      window.setTimeout(() => setCrosshairRecoil(false), 120);
      if (resolveAny3DWeaponSpec(weaponIdRef.current).spec.category === 'firearm') {
        player.muzzleTimer = 0.09;
      }
      performAnatomical3DAttack();
    }

    sceneApiRef.current = {
      rebuildZone,
      rebuildCustomLayer,
      rebuildActorsLayer,
      rebuildPlayerAvatar,
      applyAtmosphere,
      rebuildViewmodel,
      triggerWeaponAction,
      warpNearLandmark,
      syncCameraPerspective: (mode) => {
        cameraSpringBlend = mode === 'third_person' ? 1 : 0;
        syncCameraImmediate();
      },
    };

    // =========================================================================
    // STANDARD PC FPS/TPS INPUT: WASD Strafe/Move + Pointer Lock & [V] Camera Toggle
    // =========================================================================
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'q', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)
      ) {
        keys.add(k);
      }
      if (k === 'v' && !e.repeat) {
        onToggleCameraRef.current?.();
      } else if (k === 'e' && !e.repeat) {
        // Priority: Nearby World NPC -> Custom Portal -> Zone Landmark
        const nearNpc = liveActors.find(
          (a) =>
            a.def.kind === 'npc' &&
            a.alive &&
            Math.hypot(a.x - player.x, a.z - player.z) <= 10.5,
        );
        if (nearNpc) {
          onInteractNpcRef.current?.(nearNpc.def);
          return;
        }
        const nearPortal = customPortalsRef.current.find(
          (pt) =>
            pt.zoneId === zoneIdRef.current &&
            Math.hypot(pt.x - player.x, pt.z - player.z) <= 9.5,
        );
        if (nearPortal) {
          onTravelPortalRef.current?.(nearPortal.targetZoneId, nearPortal.label);
          return;
        }
        const near = findNearestPsxLandmark(zoneIdRef.current, player.x, player.z);
        if (near) {
          onInteractRef.current(near.landmark);
        }
      } else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        triggerWeaponAction();
        onWeaponAttackRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    const clearInputs = () => {
      keys.clear();
      pointerDragging = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearInputs();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      const isLocked = document.pointerLockElement === renderer.domElement;
      if (isLocked && e.button === 0) {
        triggerWeaponAction();
        onWeaponAttackRef.current?.();
        return;
      }
      pointerDragging = true;
      dragDistancePx = 0;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onMouseMoveLocked = (e: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return;
      const sensitivity = 0.0024;
      player.yaw -= e.movementX * sensitivity;
      player.pitch = Math.max(-1.12, Math.min(1.05, player.pitch - e.movementY * sensitivity));
    };

    const onPointerMoveDrag = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) return;
      if (!pointerDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      dragDistancePx += Math.hypot(dx, dy);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      // Natural FPS drag look: moving mouse right turns right (decreases yaw), moving down looks down
      player.yaw -= dx * 0.0044;
      player.pitch = Math.max(-1.12, Math.min(1.05, player.pitch - dy * 0.0038));
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = pointerDragging && dragDistancePx < 5 && e.button === 0;
      pointerDragging = false;
      // Clean click on viewport engages Pointer Lock for effortless FPS mouse look (Esc releases)
      if (wasClick && document.pointerLockElement !== renderer.domElement) {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // Graceful fallback to drag-look if Pointer Lock is disallowed by iframe sandbox
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('mousemove', onMouseMoveLocked);
    window.addEventListener('pointermove', onPointerMoveDrag);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObs = new ResizeObserver(() => {
      if (disposed || !mount) return;
      const w = Math.max(320, mount.clientWidth);
      const h = Math.max(220, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(mount);

    void rebuildZone(zoneIdRef.current);
    void rebuildViewmodel(weaponIdRef.current, weaponFinishRef.current);
    void rebuildCustomLayer();
    void rebuildActorsLayer();
    void rebuildPlayerAvatar();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 24);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastTime = performance.now();
    let hudSyncAccum = 0;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = now * 0.001;

      skyUniforms.uTime.value = elapsed;

      const step = computePsxFpsStep({
        zoneId: zoneIdRef.current,
        x: player.x,
        z: player.z,
        vx: player.vx,
        vz: player.vz,
        yaw: player.yaw,
        dt,
        input: {
          forward: keys.has('w') || keys.has('arrowup'),
          backward: keys.has('s') || keys.has('arrowdown'),
          strafeLeft: keys.has('a'),
          strafeRight: keys.has('d'),
          turnLeft: keys.has('arrowleft') || keys.has('q'),
          turnRight: keys.has('arrowright'),
          sprint: keys.has('shift'),
        },
      });

      // Push player gently out of custom collidable props placed in Map Editor
      let nextX = step.x;
      let nextZ = step.z;
      for (const col of customColliders) {
        const dx = nextX - col.x;
        const dz = nextZ - col.z;
        const dist = Math.hypot(dx, dz);
        const minDist = col.radius + 0.9;
        if (dist > 0.001 && dist < minDist) {
          nextX = col.x + (dx / dist) * minDist;
          nextZ = col.z + (dz / dist) * minDist;
        }
      }

      player.x = nextX;
      player.z = nextZ;
      player.vx = step.vx;
      player.vz = step.vz;
      player.yaw = step.yaw;

      if (step.moving) {
        player.walkCycle += dt * (step.speed * 0.6);
        stepAudioAccum += dt * (keys.has('shift') ? 2.4 : 1.7);
        if (stepAudioAccum >= 1.0 && audioSlotsRef.current) {
          stepAudioAccum = 0;
          const footSlot: AudioSlotId =
            zoneIdRef.current === 'floresta_yavanna' ? 'footstepGrass' : 'footstepStone';
          void playEngineAudioSlot(audioSlotsRef.current[footSlot], mutedRef.current);
        }
      }

      if (recentWeaponNoiseTimer > 0) {
        recentWeaponNoiseTimer = Math.max(0, recentWeaponNoiseTimer - dt);
        if (recentWeaponNoiseTimer === 0) recentWeaponNoiseBlocks = 0;
      }

      // Smoothly damp between 1st-person (0) and 3rd-person Spring Arm (1)
      const targetBlend = cameraPerspectiveRef.current === 'third_person' ? 1 : 0;
      cameraSpringBlend = THREE.MathUtils.damp(cameraSpringBlend, targetBlend, 10, dt);

      // Grounded eye height (Law 4: 4.3u character height -> ~3.65u eye level)
      const groundY = psxTerrainHeightAt(zoneIdRef.current, player.x, player.z);
      const bobAmp = step.moving ? Math.min(0.14, step.speed * 0.009) : 0;
      const bobY = Math.sin(player.walkCycle) * bobAmp;

      applyCameraTransform(groundY, bobY);
      if (playerAvatarMixer && playerAvatarClips.length > 1) {
        const desiredAvatarAnim: 'idle' | 'walk' = step.moving ? 'walk' : 'idle';
        if (desiredAvatarAnim !== playerAvatarAnimState) {
          const targetClip =
            desiredAvatarAnim === 'walk'
              ? playerAvatarClips.find((c) => /walk|run/i.test(c.name))
              : playerAvatarClips.find((c) => /idle/i.test(c.name));
          if (targetClip) {
            playerAvatarMixer.stopAllAction();
            playerAvatarMixer.clipAction(targetClip).reset().fadeIn(0.15).play();
            playerAvatarAnimState = desiredAvatarAnim;
          }
        }
      }
      playerAvatarMixer?.update(dt);

      // Dynamic torch flicker for Map Editor point lights
      for (const fl of customFlickerLights) {
        const wave = 0.86 + 0.14 * Math.sin(elapsed * 8.5 + fl.phase) * Math.cos(elapsed * 5.1);
        fl.light.intensity = fl.baseIntensity * wave;
      }

      // Live NPC & Enemy patrol / awareness / combat pursuit loop
      const playerNoise = Math.max(
        recentWeaponNoiseBlocks,
        step.moving ? (keys.has('shift') ? 7 : 2.5) : 0,
      );
      for (const actor of liveActors) {
        if (!actor.alive) continue;
        actor.mixer?.update(dt);
        if (actor.stunTimer > 0) {
          actor.stunTimer = Math.max(0, actor.stunTimer - dt);
          actor.root.rotation.z = Math.sin(elapsed * 18) * 0.08;
          continue;
        }
        actor.root.rotation.z = 0;
        if (actor.damagedRecentlyTimer > 0) {
          actor.damagedRecentlyTimer = Math.max(0, actor.damagedRecentlyTimer - dt);
        }
        if (actor.hitFlashTimer > 0) {
          actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
          actor.root.scale.setScalar(1 + Math.sin(actor.hitFlashTimer * 25) * 0.06);
        } else {
          actor.root.scale.setScalar(1);
        }

        let actorMoved = false;
        if (actor.def.kind === 'enemy') {
          const awareness = evaluateEnemyAwareness({
            enemyX: actor.x,
            enemyZ: actor.z,
            playerX: player.x,
            playerZ: player.z,
            visionRangeBlocks: actor.def.visionRangeBlocks,
            noiseThresholdBlocks: actor.def.noiseThresholdBlocks,
            playerNoiseBlocks: playerNoise,
            wasDamagedRecently: actor.damagedRecentlyTimer > 0,
          });
          if (awareness === 'combat') {
            const dx = player.x - actor.x;
            const dz = player.z - actor.z;
            const dist = Math.hypot(dx, dz);
            const stopDist = Math.max(3.6, actor.def.attackRangeBlocks * 1.4);
            actor.yaw = Math.atan2(-dx, -dz);
            if (dist > stopDist) {
              const chaseSpeed = 4.6;
              actor.x += (dx / dist) * chaseSpeed * dt;
              actor.z += (dz / dist) * chaseSpeed * dt;
              actorMoved = true;
            }
          } else if (actor.def.patrolRadius > 0.5) {
            actor.patrolAngle += dt * 0.42;
            const targetX = actor.def.x + Math.cos(actor.patrolAngle) * actor.def.patrolRadius;
            const targetZ = actor.def.z + Math.sin(actor.patrolAngle) * actor.def.patrolRadius;
            const dx = targetX - actor.x;
            const dz = targetZ - actor.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05) {
              actor.yaw = Math.atan2(-dx, -dz);
              actor.x += (dx / dist) * Math.min(dist, 2.4 * dt);
              actor.z += (dz / dist) * Math.min(dist, 2.4 * dt);
              actorMoved = true;
            }
          }
          const aY = psxTerrainHeightAt(zoneIdRef.current, actor.x, actor.z);
          actor.root.position.set(actor.x, aY, actor.z);
          actor.root.rotation.y = actor.yaw;
        }

        if (actor.mixer && actor.clips && actor.clips.length > 1) {
          const desiredAnim: 'idle' | 'walk' = actorMoved ? 'walk' : 'idle';
          if (desiredAnim !== actor.activeAnimState) {
            const targetName = desiredAnim === 'walk' ? actor.walkClipName : actor.idleClipName;
            const targetClip =
              (targetName
                ? actor.clips.find((c) => c.name.toLowerCase() === targetName.toLowerCase())
                : undefined) ??
              actor.clips.find((c) =>
                desiredAnim === 'walk' ? /walk|run/i.test(c.name) : /idle/i.test(c.name),
              );
            if (targetClip) {
              actor.mixer.stopAllAction();
              actor.mixer.clipAction(targetClip).reset().fadeIn(0.18).play();
              actor.activeAnimState = desiredAnim;
            }
          }
        }
      }

      // First-person 3D weapon sway + recoil/slash animation (all 21 PSX & GitHub weapons)
      const resolvedWeapon = resolveAny3DWeaponSpec(weaponIdRef.current);
      const spec = resolvedWeapon.spec;
      player.weaponKick = Math.max(0, player.weaponKick - dt * 5.0);
      if (player.muzzleTimer > 0) {
        player.muzzleTimer = Math.max(0, player.muzzleTimer - dt);
        muzzleFlashLight.intensity = 7.0;
      } else {
        muzzleFlashLight.intensity = 0;
      }

      const swayX =
        Math.cos(elapsed * 1.5) * 0.01 + (step.moving ? Math.cos(player.walkCycle * 0.5) * 0.022 : 0);
      const swayY = Math.sin(elapsed * 2.0) * 0.008 + Math.abs(bobY) * 0.16;
      const kick = Math.sin(player.weaponKick * Math.PI);

      if (spec.category === 'firearm') {
        viewmodelRoot.position.set(
          spec.viewmodelOffset[0] + swayX,
          spec.viewmodelOffset[1] + swayY + kick * 0.055,
          spec.viewmodelOffset[2] + kick * 0.14,
        );
        viewmodelRoot.rotation.set(kick * 0.32, 0, -kick * 0.05);
      } else {
        viewmodelRoot.position.set(
          spec.viewmodelOffset[0] + swayX - kick * 0.28,
          spec.viewmodelOffset[1] + swayY - kick * 0.08,
          spec.viewmodelOffset[2] - kick * 0.12,
        );
        viewmodelRoot.rotation.set(-kick * 0.65, kick * 0.72, kick * 0.42);
      }

      for (const item of animatedProps) {
        if (item.kind === 'float') {
          item.obj.position.y = item.baseY + Math.sin(elapsed * 2.1) * 0.24;
          item.obj.rotation.y += dt * 0.9;
        } else if (item.kind === 'beacon') {
          item.obj.position.y = item.baseY + Math.sin(elapsed * 2.6) * 0.22;
          item.obj.rotation.y += dt * 1.4;
        } else if (item.kind === 'sway') {
          item.obj.rotation.z = Math.sin(elapsed * 1.4) * 0.035;
        }
      }

      renderer.render(scene, camera);
      syncViewportDataset();

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.14) {
        hudSyncAccum = 0;
        const near = findNearestPsxLandmark(zoneIdRef.current, player.x, player.z);
        setNearbyLandmark((prev) => (prev?.id === near?.landmark.id ? prev : near?.landmark ?? null));

        const nearNpc =
          liveActors.find(
            (a) =>
              a.def.kind === 'npc' &&
              a.alive &&
              Math.hypot(a.x - player.x, a.z - player.z) <= 10.5,
          )?.def ?? null;
        setNearbyWorldNpc((prev) => (prev?.id === nearNpc?.id ? prev : nearNpc));

        const nearPortal =
          customPortalsRef.current.find(
            (pt) =>
              pt.zoneId === zoneIdRef.current &&
              Math.hypot(pt.x - player.x, pt.z - player.z) <= 9.5,
          ) ?? null;
        setNearbyCustomPortal((prev) => (prev?.id === nearPortal?.id ? prev : nearPortal));

        onPlayerMoveRef.current?.({
          x: player.x,
          z: player.z,
          yaw: player.yaw,
          nearest: near ? near.landmark : null,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.clearTimeout(combatFeedbackTimeout);
      sceneApiRef.current = null;
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mousemove', onMouseMoveLocked);
      window.removeEventListener('pointermove', onPointerMoveDrag);
      window.removeEventListener('pointerup', onPointerUp);
      for (const a of liveActors) a.cleanup?.();
      playerAvatarCleanup?.();
      disposeObjectTree(zoneGroup);
      disposeObjectTree(customLayerGroup);
      disposeObjectTree(actorsLayerGroup);
      if (playerAvatarMesh) disposeObjectTree(playerAvatarMesh);
      if (viewmodelMeshGroup) disposeObjectTree(viewmodelMeshGroup);
      skyDome.geometry.dispose();
      skyMat.dispose();
      hdrDayTex?.dispose();
      hdrNightTex?.dispose();
      envTex.dispose();
      textureCache.forEach((t) => t.dispose());
      textureCache.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={viewportRef}
      data-testid="psx-exploration-3d-viewport"
      data-zone-id={zoneId}
      data-camera-mode={cameraPerspective}
      data-player-x={PSX_ZONES_MAP[zoneId].spawn.x.toFixed(2)}
      data-player-z={PSX_ZONES_MAP[zoneId].spawn.z.toFixed(2)}
      data-player-yaw={PSX_ZONES_MAP[zoneId].spawn.yaw.toFixed(3)}
      className="relative w-full h-full bg-[#090d14] overflow-hidden select-none"
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* ONLY the Weapon Crosshair (Mira da Arma) inside the 3D Playable Viewport */}
      <div
        data-testid="psx-weapon-crosshair"
        className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
      >
        <svg
          width={crosshairRecoil ? 34 : 26}
          height={crosshairRecoil ? 34 : 26}
          viewBox="0 0 32 32"
          className="transition-all duration-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          aria-hidden="true"
        >
          <g stroke="#000000" strokeWidth="3.2" strokeLinecap="square" opacity="0.85">
            <line x1="16" y1="3" x2="16" y2="10" />
            <line x1="16" y1="22" x2="16" y2="29" />
            <line x1="3" y1="16" x2="10" y2="16" />
            <line x1="22" y1="16" x2="29" y2="16" />
          </g>
          <g stroke="#ebd084" strokeWidth="1.6" strokeLinecap="square">
            <line x1="16" y1="4" x2="16" y2="10" />
            <line x1="16" y1="22" x2="16" y2="28" />
            <line x1="4" y1="16" x2="10" y2="16" />
            <line x1="22" y1="16" x2="28" y2="16" />
          </g>
          <circle cx="16" cy="16" r="1.4" fill="#ffffff" stroke="#000000" strokeWidth="0.8" />
        </svg>
      </div>

      {/* Transient Real Law 1 Anatomical 3D Combat Readout (ONLY appears briefly on hit/shot) */}
      {combatFeedback ? (
        <div
          data-testid="psx-combat-feedback"
          className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1"
        >
          <div
            className={`px-3.5 py-1 border-2 text-[13px] font-bold shadow-[0_6px_18px_rgba(0,0,0,0.9)] whitespace-nowrap ${
              combatFeedback.tone === 'kill'
                ? 'bg-[#2a0b10]/95 border-[#ebd084] text-[#fef08a]'
                : combatFeedback.tone === 'crit'
                  ? 'bg-[#3b0b12]/95 border-[#fb7185] text-[#ffe4e6]'
                  : combatFeedback.tone === 'miss'
                    ? 'bg-[#101824]/92 border-[#6e8191] text-[#c7d6e6]'
                    : 'bg-[#0c1420]/95 border-[#ebd084] text-white'
            }`}
          >
            {combatFeedback.text}
          </div>
          {combatFeedback.hpPct !== undefined && combatFeedback.hpPct > 0 ? (
            <div className="w-56 h-2 bg-[#0a0f18] border border-[#ebd084]/70 overflow-hidden">
              <div
                className="h-full bg-[#b91c1c] transition-all duration-150"
                style={{ width: `${combatFeedback.hpPct}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Loading Indicator while FBX packs stream in */}
      {loadingLabel ? (
        <div
          data-testid="psx-3d-loading"
          className="absolute inset-0 z-30 bg-[#080d14]/82 flex items-center justify-center"
        >
          <div className="rpg-window px-5 py-3 flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-[#ebd084]" />
            <span className="rpg-label text-[15px]">{loadingLabel}</span>
          </div>
        </div>
      ) : null}

      {/* Minimal Contextual Interact Prompt ONLY when standing right next to NPC, Portal, or Landmark */}
      {nearbyWorldNpc ? (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            data-testid="psx-interact-npc-prompt"
            onClick={() => onInteractWorldNpc?.(nearbyWorldNpc)}
            className="rpg-nav-btn active px-4 py-1.5 text-[14px] flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.9)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#4ce0f5]" />
            <span>[E] Falar com {nearbyWorldNpc.name}</span>
          </button>
        </div>
      ) : nearbyCustomPortal ? (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            data-testid="psx-interact-portal-prompt"
            onClick={() =>
              onTravelCustomPortal?.(nearbyCustomPortal.targetZoneId, nearbyCustomPortal.label)
            }
            className="rpg-nav-btn active px-4 py-1.5 text-[14px] flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.9)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#60a5fa]" />
            <span>[E] Portal: {nearbyCustomPortal.label}</span>
          </button>
        </div>
      ) : nearbyLandmark ? (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            data-testid="psx-interact-prompt"
            onClick={() => onInteractLandmark(nearbyLandmark)}
            className="rpg-nav-btn active px-4 py-1.5 text-[14px] flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.9)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#ebd084]" />
            <span>[E] {nearbyLandmark.label}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};
