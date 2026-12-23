import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PSX_ASSET_PATHS, type PsxWeaponOrientationKind } from '../data/psxAssets';
import {
  APORIA_MONSTER_PRESETS_MAP,
  type AporiaMonsterPresetId,
} from '../data/aporiaGithubPack';
import {
  ENGINE_PLACEABLE_PROPS_MAP,
  classifyCharacterMaterialSlot,
  heightMetersToWorldUnits,
  type Character3DRecipe,
  type PlacedMapProp,
  type WorldActorSpawn,
} from './aporiaEngine3d';
import { getEngineCharacterModelVaultKey, loadScopedCustomMedia, revokeMediaEntries } from './mediaVault';

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _moduleGlbCache = new Map<string, Promise<GLTF>>();

export interface SharedLoaderCaches {
  texLoader: THREE.TextureLoader;
  textureCache: Map<string, THREE.Texture>;
  fbxCache: Map<string, Promise<THREE.Group>>;
  glbCache?: Map<string, Promise<GLTF>>;
}

/**
 * Loads and caches a .GLB asset. When `remapDungeonTextures` is enabled, rewrites relative
 * Dimtorch texture URIs (e.g. `../../../Textures/128/wood_planks_floor.png`) to
 * `/assets/aporia3d/dungeon/textures/<basename>` so zero 404s occur.
 */
export function loadGlbCachedShared(
  caches: SharedLoaderCaches | null,
  url: string,
  remapDungeonTextures = false,
): Promise<GLTF> {
  const store = caches?.glbCache ?? _moduleGlbCache;
  const key = `${url}|${remapDungeonTextures ? 1 : 0}`;
  const existing = store.get(key);
  if (existing) return existing;

  const promise = new Promise<GLTF>((resolve, reject) => {
    const manager = new THREE.LoadingManager();
    if (remapDungeonTextures) {
      manager.setURLModifier((reqUrl) => {
        if (/Textures\/128\//i.test(reqUrl) || reqUrl.includes('../')) {
          const clean = reqUrl.split('?')[0];
          const baseName = clean.split('/').pop();
          if (baseName && /\.(png|jpg|jpeg|webp)$/i.test(baseName)) {
            return `/assets/aporia3d/dungeon/textures/${baseName}`;
          }
        }
        return reqUrl;
      });
    }
    const loader = new GLTFLoader(manager);
    loader.load(url, resolve, undefined, reject);
  });

  store.set(key, promise);
  return promise;
}

/**
 * Repairs rigged GLB characters exported with an unapplied Blender X-Mirror modifier
 * (e.g. knight.glb, whose vertices exist only on +X weighted to *.l bones while *.r bones are unused)
 * by generating a live mirrored sibling SkinnedMesh bound to the opposite *.r/*.l bones of the same skeleton.
 */
function repairHalfMirroredSkinnedMeshes(root: THREE.Object3D): void {
  const toAttach: { parent: THREE.Object3D; mirrored: THREE.SkinnedMesh }[] = [];

  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh || !skinned.geometry || !skinned.skeleton) return;
    if (skinned.userData.halfMirrorRepaired) return;

    const geo = skinned.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb || bb.isEmpty()) return;

    // Detect strictly +X half-mesh with seam along X = 0
    if (bb.min.x < -0.005 || bb.max.x < 0.15) return;

    const bones = skinned.skeleton.bones;
    const boneIndexByName = new Map<string, number>();
    bones.forEach((b, idx) => boneIndexByName.set(b.name.toLowerCase(), idx));

    const mirrorBoneMap = new Map<number, number>();
    let pairCount = 0;
    bones.forEach((b, idx) => {
      const lower = b.name.toLowerCase();
      let oppName: string | null = null;
      if (lower.endsWith('.l')) oppName = `${lower.slice(0, -2)}.r`;
      else if (lower.endsWith('_l')) oppName = `${lower.slice(0, -2)}_r`;
      else if (lower.length >= 4 && lower.endsWith('l')) oppName = `${lower.slice(0, -1)}r`;
      if (oppName) {
        const opp = boneIndexByName.get(oppName);
        if (opp !== undefined && opp !== idx) {
          mirrorBoneMap.set(idx, opp);
          mirrorBoneMap.set(opp, idx);
          pairCount++;
        }
      }
    });
    if (pairCount === 0 || !skinned.parent) return;

    skinned.userData.halfMirrorRepaired = true;

    const mirroredGeo = geo.clone();
    const pos = mirroredGeo.getAttribute('position');
    if (pos) {
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, -pos.getX(i));
      }
      pos.needsUpdate = true;
    }

    const norm = mirroredGeo.getAttribute('normal');
    if (norm) {
      for (let i = 0; i < norm.count; i++) {
        norm.setX(i, -norm.getX(i));
      }
      norm.needsUpdate = true;
    }

    const skinIndexAttr = mirroredGeo.getAttribute('skinIndex');
    if (skinIndexAttr) {
      for (let i = 0; i < skinIndexAttr.count; i++) {
        for (let c = 0; c < skinIndexAttr.itemSize; c++) {
          const origIdx = skinIndexAttr.getComponent(i, c);
          const mapped = mirrorBoneMap.get(origIdx);
          if (mapped !== undefined) {
            skinIndexAttr.setComponent(i, c, mapped);
          }
        }
      }
      skinIndexAttr.needsUpdate = true;
    }

    // Reverse triangle winding so outward normals remain correct after X mirror
    const index = mirroredGeo.getIndex();
    if (index) {
      for (let i = 0; i + 2 < index.count; i += 3) {
        const b = index.getX(i + 1);
        const c = index.getX(i + 2);
        index.setX(i + 1, c);
        index.setX(i + 2, b);
      }
      index.needsUpdate = true;
    } else if (pos) {
      for (const attr of Object.values(mirroredGeo.attributes)) {
        const bufAttr = attr as THREE.BufferAttribute;
        const itemSize = bufAttr.itemSize;
        for (let i = 0; i + 2 < bufAttr.count; i += 3) {
          for (let k = 0; k < itemSize; k++) {
            const tmp = bufAttr.getComponent(i + 1, k);
            bufAttr.setComponent(i + 1, k, bufAttr.getComponent(i + 2, k));
            bufAttr.setComponent(i + 2, k, tmp);
          }
        }
        bufAttr.needsUpdate = true;
      }
    }

    mirroredGeo.computeBoundingBox();
    mirroredGeo.computeBoundingSphere();

    const mirrored = new THREE.SkinnedMesh(mirroredGeo, skinned.material);
    mirrored.name = `${skinned.name}_mirrored`;
    mirrored.position.copy(skinned.position);
    mirrored.quaternion.copy(skinned.quaternion);
    mirrored.scale.copy(skinned.scale);
    mirrored.userData.ownsGeometry = true;
    mirrored.userData.halfMirrorRepaired = true;
    mirrored.bind(skinned.skeleton, skinned.bindMatrix.clone());

    toAttach.push({ parent: skinned.parent, mirrored });
  });

  for (const item of toAttach) {
    item.parent.add(item.mirrored);
  }
}

/**
 * Computes an accurate world-space bounding box for both static Meshes and rigged SkinnedMeshes.
 * For SkinnedMeshes, uses Three.js's bone-transformed `skinned.computeBoundingBox()` so parent
 * armature scale + inverseBindMatrix cancellation (e.g. simple-character-psx.glb) measures true rendered size.
 */
function computeSafeObjectBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const outBox = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;

    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.update();
      skinned.computeBoundingBox();
      if (skinned.boundingBox && !skinned.boundingBox.isEmpty()) {
        tmpBox.copy(skinned.boundingBox).applyMatrix4(skinned.matrixWorld);
        outBox.union(tmpBox);
        return;
      }
    }

    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
      tmpBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      outBox.union(tmpBox);
    }
  });
  if (outBox.isEmpty()) {
    outBox.setFromObject(root);
  }
  return outBox;
}

/**
 * Normalizes a rigged SkinnedMesh GLB instance (cloned via SkeletonUtils.clone)
 * to an exact Law 4 world-unit height while keeping its skeleton & AnimationMixer intact.
 */
function normalizeRiggedAnimatedRoot(
  clonedScene: THREE.Object3D,
  targetHeightU: number,
  widthScale = 1,
  depthScale = 1,
): THREE.Group {
  const wrapper = new THREE.Group();
  clonedScene.position.set(0, 0, 0);
  clonedScene.scale.set(1, 1, 1);
  clonedScene.updateMatrixWorld(true);

  repairHalfMirroredSkinnedMeshes(clonedScene);

  const bounds = computeSafeObjectBounds(clonedScene);
  bounds.getSize(_size);
  bounds.getCenter(_center);

  const safeH = Math.max(0.05, _size.y);
  const s = Math.max(0.01, Math.min(25, targetHeightU / safeH));
  clonedScene.scale.set(s * widthScale, s, s * depthScale);
  clonedScene.position.set(-_center.x * s * widthScale, -bounds.min.y * s, -_center.z * s * depthScale);

  clonedScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial | undefined;
      if (!std) continue;
      // Fix GLBs exported with their diffuse texture plugged into emissiveTexture (e.g. knight.glb)
      if (std.emissiveMap && !std.map) {
        std.map = std.emissiveMap;
        std.emissiveMap = null;
        std.emissive.setHex(0x000000);
        std.emissiveIntensity = 0;
        std.roughness = 0.74;
        std.metalness = 0.22;
      }
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.magFilter = THREE.NearestFilter;
        std.needsUpdate = true;
      }
    }
  });

  wrapper.add(clonedScene);
  return wrapper;
}

export function loadPsxTextureCached(
  caches: SharedLoaderCaches,
  url: string,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  const key = `${url}|${repeatX}|${repeatY}`;
  const existing = caches.textureCache.get(key);
  if (existing) return existing;
  const tex = caches.texLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  caches.textureCache.set(key, tex);
  return tex;
}

export function loadFbxCachedShared(
  caches: SharedLoaderCaches,
  url: string,
  resourcePath = '',
): Promise<THREE.Group> {
  const key = `${url}|${resourcePath}`;
  const cached = caches.fbxCache.get(key);
  if (cached) return cached;
  const promise = new Promise<THREE.Group>((resolve, reject) => {
    const loader = new FBXLoader();
    if (resourcePath) loader.setResourcePath(resourcePath);
    loader.load(url, resolve, undefined, reject);
  });
  caches.fbxCache.set(key, promise);
  return promise;
}

function normalizeGroundedGroup(source: THREE.Object3D, targetHeight: number): THREE.Group {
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
      staticMesh.userData.ownsGeometry = true;
      inner.add(staticMesh);
    });
  } else {
    const cloned = source.clone(true);
    cloned.position.set(0, 0, 0);
    inner.add(cloned);
  }
  inner.updateMatrixWorld(true);

  _box.setFromObject(inner);
  _box.getSize(_size);
  _box.getCenter(_center);
  const safeH = Math.max(0.01, _size.y);
  const s = targetHeight / safeH;
  inner.scale.setScalar(s);
  inner.position.set(-_center.x * s, -_box.min.y * s, -_center.z * s);
  wrapper.add(inner);
  return wrapper;
}

function normalizeWeaponProp(
  rawFbx: THREE.Group,
  kind: PsxWeaponOrientationKind,
  targetSize: number,
): THREE.Group {
  rawFbx.updateMatrixWorld(true);
  const targetObj =
    kind === 'revolver'
      ? rawFbx.getObjectByName('Cylinder001') ?? rawFbx
      : kind === 'sword'
        ? rawFbx.getObjectByName('Sword') ?? rawFbx
        : rawFbx;
  const wrapper = new THREE.Group();
  const orient = new THREE.Group();
  const cloned = targetObj.clone(true);
  cloned.position.set(0, 0, 0);
  orient.add(cloned);
  if (kind === 'revolver') orient.rotation.x = -Math.PI / 2;
  if (kind === 'sword') orient.rotation.z = Math.PI;
  orient.updateMatrixWorld(true);

  _box.setFromObject(orient);
  _box.getSize(_size);
  _box.getCenter(_center);
  const maxDim = Math.max(0.01, _size.x, _size.y, _size.z);
  const s = targetSize / maxDim;
  orient.scale.setScalar(s);
  orient.position.set(-_center.x * s, -_box.min.y * s, -_center.z * s);
  wrapper.add(orient);
  return wrapper;
}

function applySimpleStandardMat(
  root: THREE.Object3D,
  opts: {
    map?: THREE.Texture;
    tintHex?: string;
    roughness?: number;
    metalness?: number;
    alphaTest?: number;
    doubleSide?: boolean;
  },
): void {
  const tint = new THREE.Color(opts.tintHex && /^#[0-9a-f]{6}$/i.test(opts.tintHex) ? opts.tintHex : '#ffffff');
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const orig = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const origStd = orig as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | undefined;
    const map = opts.map ?? origStd?.map ?? null;
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.NearestFilter;
    }
    mesh.material = new THREE.MeshStandardMaterial({
      map: map ?? undefined,
      color: tint,
      roughness: opts.roughness ?? 0.8,
      metalness: opts.metalness ?? 0.12,
      alphaTest: opts.alphaTest ?? 0,
      side: opts.doubleSide || (opts.alphaTest ?? 0) > 0 ? THREE.DoubleSide : THREE.FrontSide,
    });
  });
}

function buildCompositeMedievalBuilding(
  caches: SharedLoaderCaches,
  variant: 'stone' | 'timber' | 'chapel',
  tintHex: string,
): THREE.Group {
  const grp = new THREE.Group();
  const base = PSX_ASSET_PATHS.medievalTexBase;
  const width = variant === 'chapel' ? 14 : 10;
  const depth = variant === 'chapel' ? 11 : 8.5;
  const height = variant === 'chapel' ? 11 : variant === 'stone' ? 10 : 8.5;

  const brickTex = loadPsxTextureCached(
    caches,
    `${base}${variant === 'chapel' ? 'Brick-Mossy.png' : 'Brick-Stone.png'}`,
    3,
    3,
  );
  const limeTex = loadPsxTextureCached(caches, `${base}Lime-Render.png`, 3, 2);
  const woodTex = loadPsxTextureCached(caches, `${base}Wood-Dark.png`, 2, 2);
  const roofTex = loadPsxTextureCached(caches, `${base}Roof-Tiles.png`, 4, 3);
  const glassTex = loadPsxTextureCached(caches, `${base}Glass.png`, 1, 1);

  const tint = new THREE.Color(tintHex || '#ffffff');
  const stoneMat = new THREE.MeshStandardMaterial({ map: brickTex, color: tint, roughness: 0.88 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: limeTex, color: tint, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: tint, roughness: 0.84 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: tint, roughness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    emissive: new THREE.Color(0x523c1e),
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  const lowerH = variant === 'timber' ? height * 0.45 : height;
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, depth), stoneMat);
  baseMesh.position.y = lowerH * 0.5;
  baseMesh.userData.ownsGeometry = true;
  grp.add(baseMesh);

  if (variant === 'timber') {
    const upperH = height * 0.55;
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.5, upperH, depth + 0.5),
      plasterMat,
    );
    upper.position.y = lowerH + upperH * 0.5;
    upper.userData.ownsGeometry = true;
    grp.add(upper);
  }

  const roofH = variant === 'chapel' ? height * 0.52 : height * 0.38;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(width, depth) * 0.56, roofH, 4),
    roofMat,
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + roofH * 0.5 - 0.1;
  roof.userData.ownsGeometry = true;
  grp.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.1, 0.25), woodMat);
  door.position.set(0, 1.55, depth * 0.5 + 0.08);
  door.userData.ownsGeometry = true;
  grp.add(door);

  const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.2), glassMat);
  win.position.set(0, height * 0.62, depth * 0.5 + 0.25);
  win.userData.ownsGeometry = true;
  grp.add(win);

  return grp;
}

function buildCompositeMachinery(caches: SharedLoaderCaches, tintHex: string): THREE.Group {
  const grp = new THREE.Group();
  const base = PSX_ASSET_PATHS.plumbingTexBase;
  const tint = new THREE.Color(tintHex || '#ffffff');
  const genMat = new THREE.MeshStandardMaterial({
    map: loadPsxTextureCached(caches, `${base}Generator-Texture.png`, 1, 1),
    color: tint,
    roughness: 0.5,
    metalness: 0.5,
  });
  const turbMat = new THREE.MeshStandardMaterial({
    map: loadPsxTextureCached(caches, `${base}Turbine-Texture.png`, 1, 1),
    color: tint,
    roughness: 0.42,
    metalness: 0.65,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    map: loadPsxTextureCached(caches, `${base}Pipe-Texture.png`, 2, 2),
    color: tint,
    roughness: 0.45,
    metalness: 0.62,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 2.6), genMat);
  body.position.y = 1.4;
  body.userData.ownsGeometry = true;
  grp.add(body);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.4, 12), turbMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, 3.3, 0);
  drum.userData.ownsGeometry = true;
  grp.add(drum);

  for (const px of [-1.4, 1.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4.8, 8), pipeMat);
    p.position.set(px, 2.4, -1.4);
    p.userData.ownsGeometry = true;
    grp.add(p);
  }
  return grp;
}

/**
 * Builds any placed map prop from APORIA Engine 3D using real GitHub PSX assets.
 */
export async function buildPlacedPropObject(
  prop: PlacedMapProp,
  caches: SharedLoaderCaches,
): Promise<THREE.Group> {
  const def = ENGINE_PLACEABLE_PROPS_MAP[prop.assetId];
  const root = new THREE.Group();
  root.userData.engineEntityType = 'prop';
  root.userData.engineEntityId = prop.id;

  if (!def) return root;

  try {
    let meshGrp: THREE.Group | null = null;
    if (def.assetKind === 'glb_dungeon') {
      const gltf = await loadGlbCachedShared(caches, def.sourcePath, true);
      meshGrp = normalizeGroundedGroup(gltf.scene, def.defaultHeightU);
      const hasCustomTint =
        prop.tintHex &&
        /^#[0-9a-f]{6}$/i.test(prop.tintHex) &&
        prop.tintHex.toLowerCase() !== '#ffffff';
      const tintColor = hasCustomTint ? new THREE.Color(prop.tintHex) : null;
      meshGrp.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const clonedMats = mats.map((m) => {
          if (!m) return m;
          const c = m.clone() as THREE.MeshStandardMaterial;
          if (c.map) {
            c.map.colorSpace = THREE.SRGBColorSpace;
            c.map.magFilter = THREE.NearestFilter;
          }
          if (tintColor && 'color' in c && c.color) {
            c.color.multiply(tintColor);
          }
          c.needsUpdate = true;
          return c;
        });
        mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
      });
    } else if (def.assetKind === 'medieval_house_stone') {
      meshGrp = buildCompositeMedievalBuilding(caches, 'stone', prop.tintHex);
    } else if (def.assetKind === 'medieval_house_timber') {
      meshGrp = buildCompositeMedievalBuilding(caches, 'timber', prop.tintHex);
    } else if (def.assetKind === 'medieval_chapel') {
      meshGrp = buildCompositeMedievalBuilding(caches, 'chapel', prop.tintHex);
    } else if (def.assetKind === 'plumbing_machinery') {
      meshGrp = buildCompositeMachinery(caches, prop.tintHex);
    } else if (def.assetKind === 'fbx_tree' || def.assetKind === 'fbx_rock') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.natureFbx, PSX_ASSET_PATHS.natureTexBase);
      const src =
        def.assetKind === 'fbx_tree'
          ? fbx.getObjectByName('Tree_01') ?? fbx.children[0]
          : fbx.getObjectByName('Rock_01') ?? fbx.children[0];
      if (src) {
        meshGrp = normalizeGroundedGroup(src, def.defaultHeightU);
        applySimpleStandardMat(meshGrp, {
          tintHex: prop.tintHex,
          doubleSide: def.assetKind === 'fbx_tree',
        });
      }
    } else if (
      def.assetKind === 'fbx_wall' ||
      def.assetKind === 'fbx_shrine' ||
      def.assetKind === 'fbx_obelisk'
    ) {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.palastFbx, PSX_ASSET_PATHS.palastTexBase);
      const targetName =
        def.assetKind === 'fbx_wall'
          ? 'Wall'
          : def.assetKind === 'fbx_shrine'
            ? 'Shrine'
            : 'Obelisk';
      const src = fbx.getObjectByName(targetName) ?? fbx.children[0];
      if (src) {
        meshGrp = normalizeGroundedGroup(src, def.defaultHeightU);
        applySimpleStandardMat(meshGrp, { tintHex: prop.tintHex });
      }
    } else if (def.assetKind === 'fbx_barrel' || def.assetKind === 'fbx_cargo') {
      const fbx = await loadFbxCachedShared(
        caches,
        PSX_ASSET_PATHS.industrialFbx,
        PSX_ASSET_PATHS.industrialTexBase,
      );
      const src =
        fbx.getObjectByName(def.assetKind === 'fbx_cargo' ? 'Cargo_1_close' : 'Barrel_1') ??
        fbx.children[0];
      if (src) {
        meshGrp = normalizeGroundedGroup(src, def.defaultHeightU);
        applySimpleStandardMat(meshGrp, { tintHex: prop.tintHex, metalness: 0.35, roughness: 0.6 });
      }
    } else if (def.assetKind === 'fbx_skull') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.skullFbx, '');
      meshGrp = normalizeGroundedGroup(fbx, def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.skullTex),
        tintHex: prop.tintHex,
      });
    } else if (def.assetKind === 'weapon_sword') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.swordFbx, '');
      meshGrp = normalizeWeaponProp(fbx, 'sword', def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.swordTex),
        tintHex: prop.tintHex,
        metalness: 0.65,
        roughness: 0.38,
      });
    } else if (def.assetKind === 'weapon_revolver') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.revolverFbx, '');
      meshGrp = normalizeWeaponProp(fbx, 'revolver', def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.revolverTex),
        tintHex: prop.tintHex,
        metalness: 0.55,
        roughness: 0.45,
      });
    } else if (def.assetKind === 'weapon_shotgun_double') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.shotgunDoubleFbx, '');
      meshGrp = normalizeWeaponProp(fbx, 'shotgun', def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.shotgunDoubleTex),
        tintHex: prop.tintHex,
        metalness: 0.55,
        roughness: 0.45,
        doubleSide: true,
      });
    } else if (def.assetKind === 'weapon_shotgun_pump') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.shotgunPumpFbx, '');
      meshGrp = normalizeWeaponProp(fbx, 'shotgun', def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.shotgunPumpTex),
        tintHex: prop.tintHex,
        metalness: 0.58,
        roughness: 0.42,
        doubleSide: true,
      });
    } else if (def.assetKind === 'weapon_knife') {
      const fbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.knife1Fbx, '');
      meshGrp = normalizeWeaponProp(fbx, 'knife', def.defaultHeightU);
      applySimpleStandardMat(meshGrp, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.knife1NormalTex),
        tintHex: prop.tintHex,
        metalness: 0.62,
        roughness: 0.36,
        doubleSide: true,
      });
    }

    if (meshGrp) {
      root.add(meshGrp);
    }
  } catch {
    // Fallback crisp stone plinth if an FBX fails to stream
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x6e8191, roughness: 0.85 }),
    );
    fallback.position.y = 1.1;
    fallback.userData.ownsGeometry = true;
    root.add(fallback);
  }

  root.position.set(prop.x, prop.y, prop.z);
  root.rotation.y = prop.rotY;
  root.scale.setScalar(Math.max(0.2, Math.min(4.0, prop.scale)));
  return root;
}

/**
 * Loads a custom character 3D recipe (.glb or .fbx from GitHub or IndexedDB) and applies
 * Law 4 height scaling and material channel color customization.
 */
export async function loadCustomCharacterRecipeMesh(
  recipe: Character3DRecipe,
): Promise<{
  root: THREE.Group;
  clips: THREE.AnimationClip[];
  cleanupBlobUrls: () => void;
} | null> {
  if (recipe.modelSource === 'none') return null;

  let resolvedUrl = '';
  let fileName = recipe.fileName;
  let cleanupBlobUrls = () => {};

  if (recipe.modelSource === 'github' && recipe.modelUrlOrKey.trim()) {
    resolvedUrl = recipe.modelUrlOrKey.trim();
    fileName = fileName || resolvedUrl;
  } else if (recipe.modelSource === 'local_vault') {
    const key = recipe.modelUrlOrKey || getEngineCharacterModelVaultKey(recipe.charId);
    const entries = await loadScopedCustomMedia([key]);
    const entry = entries[key];
    if (!entry?.url) {
      revokeMediaEntries(entries);
      return null;
    }
    resolvedUrl = entry.url;
    fileName = entry.fileName || fileName;
    cleanupBlobUrls = () => revokeMediaEntries(entries);
  } else {
    return null;
  }

  const isFbx = /\.fbx$/i.test(fileName);
  let loadedObj: THREE.Object3D;
  let clips: THREE.AnimationClip[] = [];

  if (isFbx) {
    const fbxLoader = new FBXLoader();
    const fbx = await fbxLoader.loadAsync(resolvedUrl);
    loadedObj = fbx;
    clips = fbx.animations ?? [];
  } else if (recipe.modelSource === 'github') {
    const gltf = await loadGlbCachedShared(null, resolvedUrl, false);
    loadedObj = SkeletonUtils.clone(gltf.scene);
    clips = gltf.animations ?? [];
  } else {
    const gltfLoader = new GLTFLoader();
    const gltf = await gltfLoader.loadAsync(resolvedUrl);
    loadedObj = gltf.scene;
    clips = gltf.animations ?? [];
  }

  // Clone materials per-instance so customizing Samira's outfit never mutates Ari's cached texture material
  loadedObj.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => (m ? m.clone() : m));
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
  });

  const targetH = heightMetersToWorldUnits(recipe.heightMeters);
  const wrapper = normalizeRiggedAnimatedRoot(
    loadedObj,
    targetH,
    recipe.shoulderScale || 1,
    recipe.torsoScale || 1,
  );

  applyCharacterRecipeMaterialsAndMorphs(wrapper, recipe);
  return { root: wrapper, clips, cleanupBlobUrls };
}

export function applyCharacterRecipeMaterialsAndMorphs(
  root: THREE.Object3D,
  recipe: Character3DRecipe,
): void {
  const skinColor = new THREE.Color(recipe.skinHex);
  const eyeColor = new THREE.Color(recipe.eyeHex);
  const hairColor = new THREE.Color(recipe.hairHex);
  const outfitColor = new THREE.Color(recipe.outfitPrimaryHex);
  const accentColor = new THREE.Color(recipe.outfitAccentHex);
  const white = new THREE.Color(0xffffff);

  // Detect whether this character uses a single baked PSX atlas texture (even alongside a glass lens material)
  const texturedMatNames = new Set<string>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial | undefined;
      if (std?.map) texturedMatNames.add(std.name || mesh.name);
    }
  });
  const isSingleAtlasCharacter = texturedMatNames.size === 1;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Apply morph targets (blend shapes) if present
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      for (const [morphName, idx] of Object.entries(mesh.morphTargetDictionary)) {
        if (morphName in recipe.morphWeights) {
          mesh.morphTargetInfluences[idx] = Math.max(0, Math.min(1, recipe.morphWeights[morphName]));
        }
      }
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial | undefined;
      if (!std || !('color' in std)) continue;

      if (std.transparent || /glass|lens/i.test(std.name)) {
        std.color.copy(white).lerp(accentColor, 0.35);
      } else if (isSingleAtlasCharacter && std.map) {
        // Keep baked PSX diffuse atlas crisp and readable while softly tinting toward outfitPrimaryHex
        std.color.copy(white).lerp(outfitColor, 0.32);
      } else {
        const slot = classifyCharacterMaterialSlot(`${mesh.name}_${std.name}`);
        if (slot === 'skin' || slot === 'face') {
          std.color.copy(skinColor);
        } else if (slot === 'eyes') {
          std.color.copy(eyeColor);
        } else if (slot === 'hair') {
          std.color.copy(hairColor);
        } else if (slot === 'accent') {
          std.color.copy(accentColor);
        } else {
          std.color.copy(outfitColor);
        }
      }
      std.needsUpdate = true;
    }
  });
}

export interface BuiltWorldActorMesh {
  root: THREE.Group;
  heightU: number;
  mixer?: THREE.AnimationMixer;
  clips?: THREE.AnimationClip[];
  idleClipName?: string;
  walkClipName?: string;
  attackClipName?: string;
  cleanup?: () => void;
}

/**
 * Builds a live 3D actor (Enemy or NPC) mesh using animated Dimtorch GLB monsters,
 * Cavaleiro Negro GLB, PSX skeleton/skull assets, or a custom character recipe.
 */
export async function buildWorldActorMesh(
  actor: WorldActorSpawn,
  caches: SharedLoaderCaches,
  recipe?: Character3DRecipe,
): Promise<BuiltWorldActorMesh> {
  const wrapper = new THREE.Group();
  wrapper.userData.engineEntityType = 'actor';
  wrapper.userData.engineEntityId = actor.id;

  if (actor.modelPresetId === 'character_recipe' && recipe && recipe.modelSource !== 'none') {
    try {
      const loaded = await loadCustomCharacterRecipeMesh(recipe);
      if (loaded) {
        wrapper.add(loaded.root);
        let mixer: THREE.AnimationMixer | undefined;
        if (loaded.clips.length > 0) {
          mixer = new THREE.AnimationMixer(loaded.root);
          const clip =
            loaded.clips.find((c) => c.name === recipe.activeClipName) ?? loaded.clips[0];
          mixer.clipAction(clip).play();
        }
        return {
          root: wrapper,
          heightU: heightMetersToWorldUnits(recipe.heightMeters),
          mixer,
          clips: loaded.clips,
          cleanup: loaded.cleanupBlobUrls,
        };
      }
    } catch {
      // fall through to preset asset
    }
  }

  // Animated Dimtorch 3D Monsters & Cavaleiro da Guarda (.glb with embedded textures & animations)
  const monsterSpec =
    APORIA_MONSTER_PRESETS_MAP[actor.modelPresetId as AporiaMonsterPresetId] ?? null;
  if (monsterSpec) {
    try {
      const gltf = await loadGlbCachedShared(caches, monsterSpec.modelUrl, false);
      const cloned = SkeletonUtils.clone(gltf.scene);
      const normalized = normalizeRiggedAnimatedRoot(cloned, monsterSpec.heightU);
      wrapper.add(normalized);

      let mixer: THREE.AnimationMixer | undefined;
      const clips = gltf.animations ?? [];
      if (clips.length > 0) {
        mixer = new THREE.AnimationMixer(cloned);
        const idleClip =
          clips.find((c) => c.name.toLowerCase() === monsterSpec.idleClip.toLowerCase()) ??
          clips[0];
        mixer.clipAction(idleClip).play();
      }

      return {
        root: wrapper,
        heightU: monsterSpec.heightU,
        mixer,
        clips,
        idleClipName: monsterSpec.idleClip,
        walkClipName: monsterSpec.walkClip,
        attackClipName: monsterSpec.attackClip,
      };
    } catch {
      // fall through to PSX skeleton fallback
    }
  }

  try {
    if (actor.modelPresetId === 'psx_skull_totem') {
      const skullFbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.skullFbx, '');
      const skull = normalizeGroundedGroup(skullFbx, 2.2);
      applySimpleStandardMat(skull, {
        map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.skullTex),
        tintHex: actor.kind === 'npc' ? '#ebd084' : '#e5b4b4',
      });
      skull.position.y = 1.9;
      wrapper.add(skull);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.78, 1.9, 8),
        new THREE.MeshStandardMaterial({
          map: loadPsxTextureCached(caches, `${PSX_ASSET_PATHS.medievalTexBase}Brick-Stone.png`, 2, 2),
          roughness: 0.88,
        }),
      );
      pillar.position.y = 0.95;
      pillar.userData.ownsGeometry = true;
      wrapper.add(pillar);
      return { root: wrapper, heightU: 4.1 };
    }

    // Default: real rigged PSX Skeleton mesh (4.3u Law 4 height)
    const skelFbx = await loadFbxCachedShared(caches, PSX_ASSET_PATHS.skeletonFbx, '');
    const skel = normalizeGroundedGroup(skelFbx, 4.3);
    applySimpleStandardMat(skel, {
      map: loadPsxTextureCached(caches, PSX_ASSET_PATHS.skeletonTex),
      tintHex: actor.kind === 'npc' ? '#d8e8f8' : '#f2d9d4',
      alphaTest: 0.35,
      doubleSide: true,
    });
    wrapper.add(skel);
    return { root: wrapper, heightU: 4.3 };
  } catch {
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.85, 4.3, 10),
      new THREE.MeshStandardMaterial({
        color: actor.kind === 'npc' ? 0x60a5fa : 0xb91c1c,
        roughness: 0.75,
      }),
    );
    plinth.position.y = 2.15;
    plinth.userData.ownsGeometry = true;
    wrapper.add(plinth);
    return { root: wrapper, heightU: 4.3 };
  }
}
