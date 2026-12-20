import * as THREE from 'three';
import { getTerrainHeight, WORLD_CONSTANTS } from './combat';
import { getContinentalBiomeWeights, getHydrologyAt } from './hydrography';
import type { ScatterKindId } from './terrainBuilder';
import type { ProceduralTexturePack } from './textures';
import { getWorldEnvironment, trailInfluenceAt, WORLD_LAYOUT_CONSTANTS } from './worldLayout';

export interface ForestFloorDetailsHandle {
  scatterProp: (x: number, z: number, kind: ScatterKindId) => void;
  update: (time: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds an arched 6-frond woodland fern rosette geometry (low-poly, organic curve, high visual depth).
 */
function createWoodlandFernGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const frondCount = 6;
  const segs = 3;

  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.22;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const length = 1.05 + (f % 3) * 0.16;
    const archH = 0.52 + (f % 2) * 0.14;
    const maxW = 0.28 + (f % 2) * 0.05;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * length;
      // Graceful outward parabolic arch that droops slightly at the tip
      const y = Math.sin(t * Math.PI * 0.78) * archH + 0.04;
      const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * maxW;

      const cx = cos * dist;
      const cz = sin * dist;
      const perpX = -sin * halfW;
      const perpZ = cos * halfW;

      // Left and right edge vertices of the frond rib
      positions.push(cx + perpX, y, cz + perpZ);
      positions.push(cx - perpX, y, cz - perpZ);

      const nx = cos * 0.25;
      const ny = 0.94;
      const nz = sin * 0.25;
      normals.push(nx, ny, nz, nx, ny, nz);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const a = vertOffset + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    vertOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an angular, flat-bottomed natural fieldstone / scree rock geometry.
 */
function createScreeRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const facet =
      0.78 +
      0.24 * Math.sin(x * 3.1 + z * 2.4) * Math.cos(y * 2.9 - x * 1.7) +
      0.12 * Math.sin(z * 5.2 + y * 4.1);
    let ny = y * 0.68 * facet;
    // Flatten underside slightly so rocks nestle firmly into terrain slopes
    if (ny < -0.25) ny = -0.25 + (ny + 0.25) * 0.35;
    pos.setXYZ(i, x * facet, ny, z * facet);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds rich organic woodland floor depth across Sunavesta:
 * - Fallen mossy logs resting on forest soil & creek banks
 * - Lush multi-frond woodland ferns clustered beneath trees & trails
 * - Varied-size natural scree rocks & pebble clusters on embankments, slopes & trail borders
 * Plus live interactive BUILD scatter slots (`scatterProp`).
 */
export function createForestFloorDetails(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): ForestFloorDetailsHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const env = getWorldEnvironment();
  const rand = seededRand(88421);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const isClearOfStructures = (x: number, z: number): boolean => {
    // Keep bridge road, castle courtyard & Manor footprint clean
    if (Math.abs(x) < 22 && z > -220 && z < 115) return false;
    if (Math.hypot(x - 0, z - WORLD_CONSTANTS.SPAWN_Z) < 11) return false;
    if (Math.hypot(x - 0, z - WORLD_CONSTANTS.DUMMY_Z) < 10) return false;
    if (
      Math.hypot(x - WORLD_LAYOUT_CONSTANTS.MANOR_X, z - WORLD_LAYOUT_CONSTANTS.MANOR_Z) <
      WORLD_LAYOUT_CONSTANTS.MANOR_CLEARING_RADIUS
    ) {
      return false;
    }
    // Keep the open sunlit SE Flowering Meadow and distant Northern mountain cliffs clean of dense woodland logs/ferns
    const biomes = getContinentalBiomeWeights(x, z);
    if (biomes.southMeadow > 0.35 || biomes.northMountain > 0.25) return false;
    return true;
  };

  // --- 1. FALLEN MOSSY LOGS (180 baked + 64 live BUILD scatter slots) ---
  const logMax = 180 + 64;
  const logBarkGeo = track(new THREE.CylinderGeometry(0.42, 0.56, 6.4, 8, 3));
  logBarkGeo.rotateZ(Math.PI / 2);
  // Subtle organic crook along the trunk
  const lbPos = logBarkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lbPos.count; i++) {
    const lx = lbPos.getX(i);
    const ly = lbPos.getY(i);
    const lz = lbPos.getZ(i);
    const crook = Math.sin(lx * 0.45) * 0.16;
    const gnarl = 1 + Math.sin(lx * 1.9 + lz * 4.2) * 0.08;
    lbPos.setXYZ(i, lx, ly * gnarl + crook * 0.5, lz * gnarl + crook);
  }
  logBarkGeo.computeVertexNormals();

  const logMossGeo = track(new THREE.CylinderGeometry(0.36, 0.44, 5.1, 7, 2, false, 0, Math.PI));
  logMossGeo.rotateZ(Math.PI / 2);
  logMossGeo.translate(0, 0.16, 0);

  const logBarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b3c2d,
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.28,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.08,
    }),
  );
  const logMossMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b582c,
      map: textures.splatGrassAlbedo,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
  );

  const logBarkInst = new THREE.InstancedMesh(logBarkGeo, logBarkMat, logMax);
  const logMossInst = new THREE.InstancedMesh(logMossGeo, logMossMat, logMax);
  logBarkInst.castShadow = !isSoftwareGl;
  logBarkInst.receiveShadow = true;
  logMossInst.receiveShadow = true;
  logBarkInst.frustumCulled = false;
  logMossInst.frustumCulled = false;

  // Hide unused slots initially by zero scale
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = 0; i < logMax; i++) {
    logBarkInst.setMatrixAt(i, dummy.matrix);
    logMossInst.setMatrixAt(i, dummy.matrix);
  }

  const placeLogAt = (idx: number, x: number, z: number, yaw: number, lenScale: number, radScale: number) => {
    const hCenter = getTerrainHeight(x, z);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const hA = getTerrainHeight(x - cos * 2.6 * lenScale, z + sin * 2.6 * lenScale);
    const hB = getTerrainHeight(x + cos * 2.6 * lenScale, z - sin * 2.6 * lenScale);
    const slopeTilt = Math.atan2(hB - hA, 5.2 * lenScale);

    dummy.position.set(x, hCenter + 0.24 * radScale, z);
    dummy.rotation.set(0, yaw, Math.max(-0.38, Math.min(0.38, slopeTilt)));
    dummy.scale.set(lenScale, radScale, radScale);
    dummy.updateMatrix();
    logBarkInst.setMatrixAt(idx, dummy.matrix);
    logMossInst.setMatrixAt(idx, dummy.matrix);

    col.setHSL(0.08 + (rand() - 0.5) * 0.02, 0.24, 0.24 + rand() * 0.12);
    logBarkInst.setColorAt(idx, col);
    col.setHSL(0.26 + (rand() - 0.5) * 0.04, 0.34, 0.25 + rand() * 0.12);
    logMossInst.setColorAt(idx, col);
  };

  let logCount = 0;
  // Place logs organically near woodland trails, creek banks, and forest groves
  for (let attempt = 0; attempt < 950 && logCount < 180; attempt++) {
    // Bias 50% near inner playable trails/forests (within 650u), 50% across wider 1850u realm
    const nearZone = attempt < 420;
    const range = nearZone ? 620 : 1850;
    const x = (rand() - 0.5) * 2 * range;
    const z = (rand() - 0.5) * 2 * range;
    if (!isClearOfStructures(x, z)) continue;

    const hydro = getHydrologyAt(x, z);
    if (hydro.waterDepth > 0.12 || hydro.coastSandInfluence > 0.25) continue;
    const trail = trailInfluenceAt(x, z);
    // Avoid blocking center of packed dirt trail; rest along trail edges & woodland groves
    if (trail > 0.62) continue;

    placeLogAt(logCount, x, z, rand() * Math.PI * 2, 0.72 + rand() * 0.95, 0.75 + rand() * 0.85);
    logCount++;
  }
  logBarkInst.instanceMatrix.needsUpdate = true;
  logMossInst.instanceMatrix.needsUpdate = true;
  if (logBarkInst.instanceColor) logBarkInst.instanceColor.needsUpdate = true;
  if (logMossInst.instanceColor) logMossInst.instanceColor.needsUpdate = true;
  scene.add(logBarkInst);
  scene.add(logMossInst);

  // --- 2. LUSH WOODLAND FERNS (1800 baked + 320 live BUILD scatter slots) ---
  const fernMax = 1800 + 320;
  const fernGeo = track(createWoodlandFernGeometry());
  const fernUniforms = { uTime: { value: 0 } };
  const fernMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  fernMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = fernUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float tipFactor = clamp(position.y * 1.4, 0.0, 1.0);
         float sway = sin(uTime * 1.65 + instOrigin.x * 0.14 + instOrigin.z * 0.11) * 0.09 * tipFactor;
         transformed.x += sway;
         transformed.z += sway * 0.55;`,
      );
  };

  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernMax);
  fernInst.receiveShadow = true;
  fernInst.frustumCulled = false;

  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = 0; i < fernMax; i++) {
    fernInst.setMatrixAt(i, dummy.matrix);
  }

  const placeFernAt = (idx: number, x: number, z: number, sc: number) => {
    const y = getTerrainHeight(x, z) - 0.05;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.35), sc);
    dummy.updateMatrix();
    fernInst.setMatrixAt(idx, dummy.matrix);

    // Rich woodland olive / forest emerald / warm sun-dappled chartreuse variety
    const hue = 0.24 + (rand() - 0.5) * 0.06;
    const sat = 0.34 + rand() * 0.22;
    const light = 0.18 + rand() * 0.16;
    col.setHSL(hue, sat, light);
    fernInst.setColorAt(idx, col);
  };

  let fernCount = 0;
  // Cluster 65% of ferns organically around tree roots & edges of trails/streams
  const trees = env.trees;
  for (let t = 0; t < trees.length && fernCount < 1150; t++) {
    const tr = trees[t];
    if (Math.abs(tr.x) > 1250 || Math.abs(tr.z) > 1250) continue;
    const tuftCount = Math.hypot(tr.x, tr.z) < 480 ? 3 : 1;
    for (let k = 0; k < tuftCount && fernCount < 1150; k++) {
      const ang = rand() * Math.PI * 2;
      const dist = 3.2 + rand() * 11.5;
      const fx = tr.x + Math.cos(ang) * dist;
      const fz = tr.z + Math.sin(ang) * dist;
      if (!isClearOfStructures(fx, fz)) continue;
      const h = getHydrologyAt(fx, fz);
      if (h.waterDepth > 0.05 || h.coastSandInfluence > 0.2) continue;
      if (trailInfluenceAt(fx, fz) > 0.55) continue;
      placeFernAt(fernCount++, fx, fz, 1.05 + rand() * 1.15);
    }
  }
  // Fill remaining ferns along lush meadow hollows, bridge approaches & creek sides
  for (let attempt = 0; attempt < 2200 && fernCount < 1800; attempt++) {
    const range = attempt < 1000 ? 520 : 1450;
    const fx = (rand() - 0.5) * 2 * range;
    const fz = (rand() - 0.5) * 2 * range;
    if (!isClearOfStructures(fx, fz)) continue;
    const h = getHydrologyAt(fx, fz);
    if (h.waterDepth > 0.05 || h.coastSandInfluence > 0.2) continue;
    if (trailInfluenceAt(fx, fz) > 0.52) continue;
    placeFernAt(fernCount++, fx, fz, 0.9 + rand() * 1.25);
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  scene.add(fernInst);

  // --- 3. VARIED-SIZE NATURAL SCREE ROCKS & PEBBLE CLUSTERS (1100 baked + 240 live BUILD slots) ---
  const screeMax = 1100 + 240;
  const screeGeo = track(createScreeRockGeometry());
  const screeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.24,
      roughness: 0.93,
      metalness: 0.02,
      envMapIntensity: 0.06,
    }),
  );
  const screeInst = new THREE.InstancedMesh(screeGeo, screeMat, screeMax);
  screeInst.castShadow = false;
  screeInst.receiveShadow = true;
  screeInst.frustumCulled = false;

  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = 0; i < screeMax; i++) {
    screeInst.setMatrixAt(i, dummy.matrix);
  }

  const placeScreeRockAt = (idx: number, x: number, z: number, tier: 'pebble' | 'medium' | 'flat') => {
    const y = getTerrainHeight(x, z);
    let sx = 0.55;
    let sy = 0.38;
    let sz = 0.52;
    if (tier === 'pebble') {
      const s = 0.28 + rand() * 0.45;
      sx = s * (0.85 + rand() * 0.4);
      sy = s * (0.45 + rand() * 0.35);
      sz = s * (0.85 + rand() * 0.4);
    } else if (tier === 'medium') {
      const s = 0.85 + rand() * 1.25;
      sx = s * (0.85 + rand() * 0.45);
      sy = s * (0.55 + rand() * 0.4);
      sz = s * (0.8 + rand() * 0.45);
    } else {
      // Flat mossy stepping / embankment slab stone
      const s = 1.25 + rand() * 1.75;
      sx = s * (1.0 + rand() * 0.4);
      sy = s * (0.26 + rand() * 0.16);
      sz = s * (0.85 + rand() * 0.35);
    }

    dummy.position.set(x, y + sy * 0.18 - 0.06, z);
    dummy.rotation.set((rand() - 0.5) * 0.45, rand() * Math.PI * 2, (rand() - 0.5) * 0.45);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    screeInst.setMatrixAt(idx, dummy.matrix);

    // Varied slate, mossy granite & warm weathered sandstone hues
    const tintRoll = rand();
    if (tintRoll < 0.38) {
      col.setHSL(0.3, 0.12 + rand() * 0.08, 0.34 + rand() * 0.16); // mossy rock
    } else if (tintRoll < 0.75) {
      col.setHSL(0.58, 0.06 + rand() * 0.05, 0.38 + rand() * 0.18); // cool slate granite
    } else {
      col.setHSL(0.09, 0.12 + rand() * 0.08, 0.36 + rand() * 0.14); // warm weathered scree
    }
    screeInst.setColorAt(idx, col);
  };

  let screeCount = 0;
  for (let attempt = 0; attempt < 2600 && screeCount < 1100; attempt++) {
    const range = attempt < 1100 ? 580 : 1700;
    const rx = (rand() - 0.5) * 2 * range;
    const rz = (rand() - 0.5) * 2 * range;
    if (!isClearOfStructures(rx, rz)) continue;
    const h = getHydrologyAt(rx, rz);
    if (h.waterDepth > 0.35) continue;

    // Prefer slopes/embankments, riverbanks, and trail borders so pebbles feel geologically natural!
    const hL = getTerrainHeight(rx - 4, rz);
    const hR = getTerrainHeight(rx + 4, rz);
    const hU = getTerrainHeight(rx, rz - 4);
    const hD = getTerrainHeight(rx, rz + 4);
    const slope = Math.hypot(hR - hL, hD - hU) / 8;
    const trail = trailInfluenceAt(rx, rz);
    const nearBank = h.riverInfluence > 0.2 || h.lakeInfluence > 0.2 || h.coastSandInfluence > 0.15;
    const isTrailEdge = trail > 0.12 && trail < 0.65;

    if (slope < 0.09 && !nearBank && !isTrailEdge && rand() > 0.22) continue;

    // Spawn a tight natural cluster of 2..4 varied-size rocks (1 large/flat + 1..3 pebbles)
    const clusterSize = Math.min(1100 - screeCount, 2 + Math.floor(rand() * 3));
    for (let c = 0; c < clusterSize; c++) {
      const ang = rand() * Math.PI * 2;
      const dist = c === 0 ? 0 : 0.7 + rand() * 2.6;
      const tier: 'pebble' | 'medium' | 'flat' =
        c === 0 ? (rand() < 0.45 ? 'flat' : 'medium') : rand() < 0.72 ? 'pebble' : 'medium';
      placeScreeRockAt(screeCount++, rx + Math.cos(ang) * dist, rz + Math.sin(ang) * dist, tier);
    }
  }
  screeInst.instanceMatrix.needsUpdate = true;
  if (screeInst.instanceColor) screeInst.instanceColor.needsUpdate = true;
  scene.add(screeInst);

  // Live BUILD scatter ring-buffer cursors (uses reserved extra slots)
  let liveLogCursor = 180;
  let liveFernCursor = 1800;
  let liveScreeCursor = 1100;

  const scatterProp = (x: number, z: number, kind: ScatterKindId) => {
    if (kind === 'fallen_log') {
      const idx = 180 + ((liveLogCursor - 180) % 64);
      liveLogCursor++;
      placeLogAt(idx, x, z, rand() * Math.PI * 2, 0.8 + rand() * 0.75, 0.8 + rand() * 0.65);
      logBarkInst.instanceMatrix.needsUpdate = true;
      logMossInst.instanceMatrix.needsUpdate = true;
      if (logBarkInst.instanceColor) logBarkInst.instanceColor.needsUpdate = true;
      if (logMossInst.instanceColor) logMossInst.instanceColor.needsUpdate = true;
      return;
    }

    if (kind === 'fern') {
      for (let i = 0; i < 4; i++) {
        const idx = 1800 + ((liveFernCursor - 1800) % 320);
        liveFernCursor++;
        const ang = rand() * Math.PI * 2;
        const r = i === 0 ? 0 : 1.0 + rand() * 3.8;
        placeFernAt(idx, x + Math.cos(ang) * r, z + Math.sin(ang) * r, 1.05 + rand() * 1.15);
      }
      fernInst.instanceMatrix.needsUpdate = true;
      if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
      return;
    }

    // kind === 'rock_cluster' -> varied flat slab + medium fieldstone + 3 smaller pebbles
    const tiers: ('pebble' | 'medium' | 'flat')[] = ['flat', 'medium', 'pebble', 'pebble', 'pebble'];
    for (let i = 0; i < tiers.length; i++) {
      const idx = 1100 + ((liveScreeCursor - 1100) % 240);
      liveScreeCursor++;
      const ang = rand() * Math.PI * 2;
      const r = i === 0 ? 0 : 0.8 + rand() * 3.4;
      placeScreeRockAt(idx, x + Math.cos(ang) * r, z + Math.sin(ang) * r, tiers[i]);
    }
    screeInst.instanceMatrix.needsUpdate = true;
    if (screeInst.instanceColor) screeInst.instanceColor.needsUpdate = true;
  };

  return {
    scatterProp,
    update: (time: number) => {
      fernUniforms.uTime.value = time;
    },
    dispose: () => {
      scene.remove(logBarkInst);
      scene.remove(logMossInst);
      scene.remove(fernInst);
      scene.remove(screeInst);
      logBarkInst.dispose();
      logMossInst.dispose();
      fernInst.dispose();
      screeInst.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
