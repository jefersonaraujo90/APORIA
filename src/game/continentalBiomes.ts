import * as THREE from 'three';
import { getTerrainHeight } from './combat';
import { getContinentalBiomeWeights, getHydrologyAt, WATER_LEVEL } from './hydrography';
import type { ProceduralTexturePack } from './textures';
import { getWorldEnvironment, trailInfluenceAt, WORLD_LAYOUT_CONSTANTS } from './worldLayout';

export interface ContinentalBiomesHandle {
  update: (time: number, playerX: number, playerY: number, playerZ: number) => void;
  setAtmosphereVisuals: (fogColorHex: number, lightScale: number) => void;
  setHorizonMountainsVisible: (visible: boolean) => void;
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
 * Generates an ultra-lightweight 128x128 alpha-cutout stylized grass-blade card texture.
 * Using `alphaTest: 0.45` gives crisp swaying grass blades with ZERO transparent overdraw
 * and ONLY 6 triangles per dense tuft!
 */
function createShinGrassBladeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const blades: [number, number, number, number, number, string, string][] = [
      // [baseX, baseW, tipX, tipY, ctrlX, baseCol, tipCol]
      [14, 9, 4, 26, 7, '#2f4e1c', '#98c24e'],
      [25, 10, 16, 12, 18, '#385c21', '#a8d157'],
      [36, 10, 34, 20, 31, '#2b4719', '#8bb544'],
      [48, 11, 40, 8, 43, '#3c6123', '#b4db60'],
      [58, 10, 62, 14, 59, '#31521d', '#99c44f'],
      [68, 11, 76, 6, 73, '#3d6324', '#b8df64'],
      [79, 10, 90, 18, 86, '#2d4b1b', '#8fb846'],
      [91, 10, 104, 12, 99, '#3a5f22', '#add55a'],
      [103, 9, 118, 24, 112, '#2f4f1d', '#94be4b'],
      [113, 8, 124, 38, 119, '#2b461a', '#85ad40'],
      // Shorter foreground accent blades for dense organic base
      [20, 9, 10, 52, 14, '#264016', '#7ba43a'],
      [44, 10, 52, 42, 49, '#284318', '#83ad3f'],
      [74, 10, 66, 44, 69, '#264117', '#7fa93c'],
      [98, 9, 108, 48, 104, '#294418', '#86b041'],
    ];

    for (let i = 0; i < blades.length; i++) {
      const [bx, bw, tx, ty, cx, baseCol, tipCol] = blades[i];
      const grad = ctx.createLinearGradient(bx, size, tx, ty);
      grad.addColorStop(0, baseCol);
      grad.addColorStop(0.55, tipCol);
      grad.addColorStop(1, '#d2ef7a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, size + 2);
      ctx.quadraticCurveTo(cx - bw * 0.24, (size + ty) * 0.52, tx, ty);
      ctx.quadraticCurveTo(cx + bw * 0.26, (size + ty) * 0.56, bx + bw * 0.5, size + 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ultra-lightweight 128x128 alpha-cutout wildflower stem & multi-petal blossom card.
 * Neutral bright white blossoms are tinted per-instance into vibrant natural flower drifts!
 */
function createWildflowerCardTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const drawFlower = (bx: number, fx: number, fy: number, r: number, petals: number) => {
      // Slender curved meadow stem
      ctx.strokeStyle = '#537e32';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, size + 2);
      ctx.quadraticCurveTo((bx + fx) * 0.5 + (fx - bx) * 0.25, (size + fy) * 0.55, fx, fy + r * 0.25);
      ctx.stroke();

      // Tiny twin leaves along stem
      ctx.fillStyle = '#5e8f38';
      ctx.beginPath();
      ctx.ellipse((bx + fx) * 0.5 - 6, (size + fy) * 0.64, 7, 3, -0.5, 0, Math.PI * 2);
      ctx.ellipse((bx + fx) * 0.5 + 6, (size + fy) * 0.72, 6.5, 2.8, 0.55, 0, Math.PI * 2);
      ctx.fill();

      // Multi-petal blossom head (pure white so per-instance color tints it crisply!)
      ctx.fillStyle = '#ffffff';
      for (let p = 0; p < petals; p++) {
        const ang = (p / petals) * Math.PI * 2;
        const px = fx + Math.cos(ang) * r * 0.68;
        const py = fy + Math.sin(ang) * r * 0.62;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.56, r * 0.34, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      // Warm sunlit pollen center
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    };

    drawFlower(34, 26, 36, 15, 6);
    drawFlower(64, 62, 22, 17, 7);
    drawFlower(94, 102, 40, 14, 6);
    drawFlower(52, 46, 58, 12, 5);
    drawFlower(82, 84, 62, 12, 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a cathedral-scale fluted ancient tree trunk geometry (unit height 1.0, radius ~1.0 at base)
 * with deep vertical bark grooves and natural flared root taper, inspired by the user's giant-tree references.
 */
function createFlutedGiantTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.46, 1.08, 1.0, 14, 7, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const flute = 1.0 + Math.sin(ang * 7.0 + y * 1.4) * 0.14 + Math.cos(ang * 4.0) * 0.08;
    const baseFlare = 1.0 + Math.pow(Math.max(0, 1.0 - y * 3.8), 2.2) * 0.58;
    pos.setXYZ(i, x * flute * baseFlare, y, z * flute * baseFlare);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an arched giant buttress root slab radiating outward from the trunk base into the forest soil.
 */
function createButtressRootGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1.0, 1.0, 1.0, 3, 2, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = x + 0.5;
    const heightEnvelope = Math.pow(1.0 - t * 0.86, 1.45);
    const ny = (y + 0.5) * heightEnvelope - 0.06;
    const thickScale = (1.0 - (y + 0.5) * 0.42) * (1.0 - t * 0.52);
    pos.setXYZ(i, t, ny, z * thickScale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic irregular cathedral canopy cluster (low-poly faceted sphere with leafy silhouette).
 */
function createCanopyClusterGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 0.86 + 0.22 * Math.sin(x * 3.2 + z * 2.7) * Math.cos(y * 3.1 - x * 2.1);
    pos.setXYZ(i, x * bump * 1.18, y * bump * 0.66, z * bump * 1.18);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ultra-lightweight shin-high meadow grass tuft (ONLY 6 TRIANGLES = 3 crossed UV-mapped alpha-cutout cards!):
 * Height ~0.72u (right at mid-shin of the 4.3u character!) with soft upward normals for seamless sunlit carpet lighting.
 */
function createLightweightShinGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const planes = 3;
  const halfW = 1.05;
  const height = 0.72; // Half-shin height of the 4.3u (1.91m) character!

  for (let p = 0; p < planes; p++) {
    const yaw = (p / planes) * Math.PI + p * 0.12;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const offX = (p - 1) * 0.18 * sin;
    const offZ = (p - 1) * 0.18 * cos;
    const hVar = height * (0.92 + (p % 2) * 0.14);

    const base = p * 4;
    positions.push(
      offX - cos * halfW,
      -0.05,
      offZ - sin * halfW,
      offX + cos * halfW,
      -0.05,
      offZ + sin * halfW,
      offX - cos * halfW,
      hVar,
      offZ - sin * halfW,
      offX + cos * halfW,
      hVar,
      offZ + sin * halfW,
    );

    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Ultra-lightweight wildflower cluster (ONLY 4 TRIANGLES = 2 crossed UV-mapped alpha-cutout wildflower cards!).
 */
function createLightweightWildflowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const planes = 2;
  const halfW = 0.88;
  const height = 0.88; // Blossoms rise delicately right out of the 0.72u shin-high grass!

  for (let p = 0; p < planes; p++) {
    const yaw = p * (Math.PI * 0.5) + 0.35;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const base = p * 4;

    positions.push(
      -cos * halfW,
      -0.04,
      -sin * halfW,
      cos * halfW,
      -0.04,
      sin * halfW,
      -cos * halfW,
      height,
      -sin * halfW,
      cos * halfW,
      height,
      sin * halfW,
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a broad, sculptural distant alpine mountain massif geometry with natural sweeping shoulders
 * and gentle pale misty alpine ridge coloration so the far Northern horizon feels truly monumental & distant.
 */
function createAlpinePeakGeometry(seedOffset: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(1.0, 1.0, 12, 6, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const ang = Math.atan2(z, x);

    // Broad alpine arête ridges with natural mountain shoulders (never sharp pyramid spikes!)
    const ridge =
      0.92 +
      0.22 * Math.sin(ang * 3.0 + seedOffset) +
      0.14 * Math.cos(ang * 5.0 - y * 2.1 + seedOffset * 1.7);
    const broadShoulder = 1.0 + Math.sin(y * Math.PI) * 0.34;
    const softPeakY = Math.pow(y, 0.88);
    x *= ridge * broadShoulder;
    z *= ridge * broadShoulder * 0.72;
    x += Math.sin(y * 1.9 + seedOffset) * 0.14 * y;
    pos.setXYZ(i, x, softPeakY, z);

    // Soft distant alpine stone palette: cool slate foothills -> blue-granite flanks -> sunlit pale frosted ridge
    if (y < 0.34) {
      c.setRGB(0.32, 0.34, 0.38);
    } else if (y < 0.72) {
      const t = (y - 0.34) / 0.38;
      c.setRGB(0.32 + t * 0.16, 0.34 + t * 0.18, 0.38 + t * 0.21);
    } else {
      const t = (y - 0.72) / 0.28;
      c.setRGB(0.48 + t * 0.34, 0.52 + t * 0.34, 0.59 + t * 0.31);
    }
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Constructs Sunavesta's 3 Continental Frontier Biomes (60 FPS GPU-instanced):
 *  1. EAST ("Floresta dos Gigantes"): Colossal ancient trees with fluted trunks, flared buttress roots & sunlit canopies
 *  2. NORTH ("Cordilheira Distante & Terras Altas Âmbar"): Very distant alpine mountain range + sparse contrasting trees
 *  3. SOUTH / SOUTHEAST ("Campo Florido"): Sunlit wildflower meadow with ultra-lightweight alpha-cutout shin-high (~0.72u) grass
 */
export function createContinentalBiomes(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): ContinentalBiomesHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const env = getWorldEnvironment();
  const rand = seededRand(509117);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();

  // =========================================================================
  // 1. EAST FRONTIER: COLOSSAL CATHEDRAL-SCALE ANCIENT GIANT TREES (LESTE)
  // =========================================================================
  const giants = env.eastGiantTrees;
  const giantCount = giants.length;

  const giantTrunkGeo = track(createFlutedGiantTrunkGeometry());
  const buttressGeo = track(createButtressRootGeometry());
  const giantLimbGeo = track(new THREE.CylinderGeometry(0.18, 0.42, 1.0, 6));
  giantLimbGeo.translate(0, 0.5, 0);
  const giantCanopyGeo = track(createCanopyClusterGeometry());

  const giantBarkTex = track(textures.woodAlbedo.clone());
  giantBarkTex.needsUpdate = true;
  giantBarkTex.repeat.set(3.5, 6.5);
  const giantBarkBump = track(textures.woodBump.clone());
  giantBarkBump.needsUpdate = true;
  giantBarkBump.repeat.set(3.5, 6.5);

  const giantBarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2a282, // Warm sunlit redwood/ancient oak base so fluted bark & roots read clearly in daylight!
      map: giantBarkTex,
      bumpMap: giantBarkBump,
      bumpScale: 0.48,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
  );

  const giantCanopyMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
    }),
  );

  const giantTrunkInst = new THREE.InstancedMesh(giantTrunkGeo, giantBarkMat, giantCount);
  const giantButtressInst = new THREE.InstancedMesh(buttressGeo, giantBarkMat, giantCount * 6);
  const giantLimbInst = new THREE.InstancedMesh(giantLimbGeo, giantBarkMat, giantCount * 4);
  const giantCanopyInst = new THREE.InstancedMesh(giantCanopyGeo, giantCanopyMat, giantCount * 5);

  let bIdx = 0;
  let lIdx = 0;
  let cIdx = 0;

  for (let i = 0; i < giantCount; i++) {
    const g = giants[i];
    const gy = getTerrainHeight(g.x, g.z) - 2.2;

    // Towering fluted main trunk
    dummy.position.set(g.x, gy, g.z);
    dummy.rotation.set(g.tiltX, g.rotY, g.tiltZ);
    dummy.scale.set(g.trunkRadius, g.height * 0.78, g.trunkRadius);
    dummy.updateMatrix();
    giantTrunkInst.setMatrixAt(i, dummy.matrix);
    // Warm sunlit cedar/oak bark variation (readable fluted crevices!)
    col.setHSL(0.08 + (g.shade - 0.5) * 0.03, 0.3, 0.44 + g.shade * 0.14);
    giantTrunkInst.setColorAt(i, col);

    // 6 Sprawling Flared Buttress Roots gripping the forest floor
    for (let b = 0; b < 6; b++) {
      const ang = g.rotY + (b / 6) * Math.PI * 2 + (rand() - 0.5) * 0.26;
      const rootReach = g.trunkRadius * (1.85 + rand() * 0.95);
      const rootH = g.height * (0.14 + rand() * 0.06);
      const rootThick = g.trunkRadius * (0.3 + rand() * 0.12);

      dummy.position.set(g.x, gy + 0.6, g.z);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(rootReach, rootH, rootThick);
      dummy.updateMatrix();
      giantButtressInst.setMatrixAt(bIdx, dummy.matrix);
      giantButtressInst.setColorAt(bIdx, col);
      bIdx++;
    }

    // 4 Colossal Upper Boughs branching outward beneath the cathedral canopy
    for (let l = 0; l < 4; l++) {
      const bYaw = g.rotY + (l / 4) * Math.PI * 2 + 0.35;
      const attachY = gy + g.height * (0.52 + l * 0.06);
      const limbLen = g.height * (0.24 + (l % 2) * 0.06);
      const limbRad = g.trunkRadius * (0.34 - l * 0.03);
      euler.set(0, bYaw, 0.62 + (l % 2) * 0.14, 'YXZ');
      quat.setFromEuler(euler);
      dummy.position.set(g.x, attachY, g.z);
      dummy.quaternion.copy(quat);
      dummy.scale.set(limbRad, limbLen, limbRad);
      dummy.updateMatrix();
      giantLimbInst.setMatrixAt(lIdx, dummy.matrix);
      giantLimbInst.setColorAt(lIdx, col);
      lIdx++;
    }

    // 5 Sun-Dappled Lush Cathedral Canopy Crowns soaring overhead
    const crownSpecs: [number, number, number, number][] = [
      [0, 0.88, 0, 1.0],
      [0.24, 0.76, 0.14, 0.86],
      [-0.22, 0.78, 0.18, 0.82],
      [0.14, 0.74, -0.24, 0.84],
      [-0.18, 0.82, -0.18, 0.78],
    ];
    for (let k = 0; k < crownSpecs.length; k++) {
      const [ox, oyFrac, oz, rScale] = crownSpecs[k];
      const cosR = Math.cos(g.rotY);
      const sinR = Math.sin(g.rotY);
      const spread = g.height * 0.56;
      const wx = g.x + (ox * cosR - oz * sinR) * spread;
      const wz = g.z + (ox * sinR + oz * cosR) * spread;
      const wy = gy + g.height * oyFrac;
      const rad = g.height * 0.25 * rScale;

      dummy.position.set(wx, wy, wz);
      dummy.rotation.set(0, g.rotY + k * 1.1, 0);
      dummy.scale.set(rad, rad * 0.72, rad);
      dummy.updateMatrix();
      giantCanopyInst.setMatrixAt(cIdx, dummy.matrix);

      const isTop = k === 0;
      col.setHSL(
        0.26 + (g.shade - 0.5) * 0.05 + (isTop ? -0.02 : 0.02),
        0.44 + rand() * 0.14,
        (isTop ? 0.3 : 0.21) + g.shade * 0.09,
      );
      giantCanopyInst.setColorAt(cIdx, col);
      cIdx++;
    }
  }

  giantTrunkInst.instanceMatrix.needsUpdate = true;
  giantButtressInst.instanceMatrix.needsUpdate = true;
  giantLimbInst.instanceMatrix.needsUpdate = true;
  giantCanopyInst.instanceMatrix.needsUpdate = true;
  if (giantTrunkInst.instanceColor) giantTrunkInst.instanceColor.needsUpdate = true;
  if (giantButtressInst.instanceColor) giantButtressInst.instanceColor.needsUpdate = true;
  if (giantLimbInst.instanceColor) giantLimbInst.instanceColor.needsUpdate = true;
  if (giantCanopyInst.instanceColor) giantCanopyInst.instanceColor.needsUpdate = true;

  giantTrunkInst.castShadow = !isSoftwareGl;
  giantTrunkInst.receiveShadow = true;
  giantButtressInst.receiveShadow = true;
  giantTrunkInst.frustumCulled = false;
  giantButtressInst.frustumCulled = false;
  giantLimbInst.frustumCulled = false;
  giantCanopyInst.frustumCulled = false;

  scene.add(giantTrunkInst, giantButtressInst, giantLimbInst, giantCanopyInst);

  // =========================================================================
  // 2. NORTH FRONTIER: SPARSE HIGH-CONTRAST TREES + VERY DISTANT MOUNTAINS
  // =========================================================================
  const northTrees = env.northContrastTrees;
  const nCount = northTrees.length;

  const nTrunkGeo = track(new THREE.CylinderGeometry(0.014, 0.036, 0.92, 6));
  nTrunkGeo.translate(0, 0.46, 0);
  const nSpireGeo = track(new THREE.ConeGeometry(0.18, 0.44, 7));
  nSpireGeo.translate(0, 0.22, 0);

  const nTrunkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
  );
  const nCrownMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
    }),
  );

  const nTrunkInst = new THREE.InstancedMesh(nTrunkGeo, nTrunkMat, nCount);
  const nCrownInst = new THREE.InstancedMesh(nSpireGeo, nCrownMat, nCount * 3);

  let ncIdx = 0;
  for (let i = 0; i < nCount; i++) {
    const nt = northTrees[i];
    const ny = getTerrainHeight(nt.x, nt.z) - 0.5;
    dummy.position.set(nt.x, ny, nt.z);
    dummy.rotation.set(nt.tiltX, nt.rotY, nt.tiltZ);
    dummy.scale.setScalar(nt.height);
    dummy.updateMatrix();
    nTrunkInst.setMatrixAt(i, dummy.matrix);

    if (nt.variant === 'obsidian_cypress') {
      col.setRGB(0.09, 0.1, 0.12);
    } else {
      col.setRGB(0.68, 0.66, 0.62);
    }
    nTrunkInst.setColorAt(i, col);

    const tiers: [number, number, number][] = [
      [0.34, 1.05, 0.95],
      [0.54, 0.82, 0.85],
      [0.72, 0.56, 0.72],
    ];
    for (let t = 0; t < tiers.length; t++) {
      const [yFrac, rSc, hSc] = tiers[t];
      dummy.position.set(nt.x, ny + nt.height * yFrac, nt.z);
      dummy.rotation.set(nt.tiltX, nt.rotY + t * 0.9, nt.tiltZ);
      dummy.scale.set(nt.height * rSc, nt.height * hSc, nt.height * rSc);
      dummy.updateMatrix();
      nCrownInst.setMatrixAt(ncIdx, dummy.matrix);

      if (nt.variant === 'obsidian_cypress') {
        col.setHSL(0.53 + (nt.shade - 0.5) * 0.04, 0.44, 0.14 + t * 0.025 + nt.shade * 0.03);
      } else {
        col.setHSL(0.47 + (nt.shade - 0.5) * 0.04, 0.38, 0.17 + t * 0.025 + nt.shade * 0.03);
      }
      nCrownInst.setColorAt(ncIdx, col);
      ncIdx++;
    }
  }
  nTrunkInst.instanceMatrix.needsUpdate = true;
  nCrownInst.instanceMatrix.needsUpdate = true;
  if (nTrunkInst.instanceColor) nTrunkInst.instanceColor.needsUpdate = true;
  if (nCrownInst.instanceColor) nCrownInst.instanceColor.needsUpdate = true;
  nTrunkInst.castShadow = !isSoftwareGl;
  nTrunkInst.frustumCulled = false;
  nCrownInst.frustumCulled = false;
  scene.add(nTrunkInst, nCrownInst);

  // --- VERY DISTANT MONUMENTAL NORTHERN MOUNTAIN RANGE (z ∈ [-2700, -3520]) ---
  const mountainUniforms = {
    uFogColor: { value: new THREE.Color(0x4b6359) },
    uLightScale: { value: 1.0 },
  };
  const mountainMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.customStoneAlbedo,
      fog: false,
    }),
  );
  mountainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFogColor = mountainUniforms.uFogColor;
    shader.uniforms.uLightScale = mountainUniforms.uLightScale;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMtnWorldPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMtnWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uFogColor;\nuniform float uLightScale;\nvarying vec3 vMtnWorldPos;',
      )
      .replace(
        '#include <dithering_fragment>',
        `float mtnDist = length(cameraPosition - vMtnWorldPos);
         // Authentic far-horizon alpine aerial perspective: soft cool slate-blue atmospheric veil!
         float aerialHaze = clamp(1.0 - exp(-0.00062 * 0.00062 * mtnDist * mtnDist), 0.25, 0.72);
         float baseMist = (1.0 - smoothstep(35.0, 260.0, vMtnWorldPos.y)) * 0.24;
         vec3 distantSkyBlue = mix(uFogColor, vec3(0.46, 0.56, 0.62) * max(0.28, uLightScale), 0.58);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, distantSkyBlue, clamp(aerialHaze + baseMist, 0.0, 0.82));
         #include <dithering_fragment>`,
      );
  };

  const mountainGroup = new THREE.Group();
  mountainGroup.name = 'DistantNorthernMountainRange';
  const peakGeos = [
    track(createAlpinePeakGeometry(0.4)),
    track(createAlpinePeakGeometry(1.9)),
    track(createAlpinePeakGeometry(3.7)),
  ];

  // Sweeping far-horizon two-row alpine cordillera (broad sculpted ridges pushed far North!)
  const peakSpecs: [number, number, number, number, number, number][] = [
    // Front distant ridge (z ≈ -2720..-2940)
    [-2720, -2800, 620, 390, 440, 0],
    [-2080, -2740, 580, 430, 420, 1],
    [-1460, -2780, 640, 465, 460, 2],
    [-860, -2700, 560, 440, 420, 0],
    [-310, -2760, 680, 510, 480, 1],
    [280, -2720, 620, 475, 450, 2],
    [880, -2780, 650, 445, 460, 0],
    [1520, -2760, 620, 420, 440, 1],
    [2160, -2820, 680, 395, 470, 2],
    [2760, -2860, 700, 370, 480, 0],
    // Far towering alpine backdrop massif (z ≈ -3240..-3480)
    [-2380, -3320, 820, 560, 560, 2],
    [-1740, -3280, 840, 620, 580, 0],
    [-1080, -3360, 880, 690, 600, 1],
    [-420, -3300, 920, 740, 620, 2],
    [220, -3380, 860, 700, 590, 0],
    [860, -3320, 840, 640, 580, 1],
    [1520, -3360, 850, 600, 580, 2],
    [2220, -3340, 840, 550, 560, 0],
  ];

  for (let i = 0; i < peakSpecs.length; i++) {
    const [mx, mz, rx, hy, rz, gIdx] = peakSpecs[i];
    const baseGround = Math.max(-10, getTerrainHeight(mx, mz) - 48);
    const mMesh = new THREE.Mesh(peakGeos[gIdx], mountainMat);
    mMesh.position.set(mx, baseGround, mz);
    mMesh.rotation.y = (i * 1.13) % (Math.PI * 2);
    mMesh.scale.set(rx, hy, rz);
    mMesh.frustumCulled = false;
    mountainGroup.add(mMesh);
  }
  scene.add(mountainGroup);

  // =========================================================================
  // 3. SOUTH / SOUTHEAST: SUNLIT WILDFLOWER MEADOW + ULTRA-LIGHTWEIGHT SHIN-HIGH GRASS
  // =========================================================================
  const meadowUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 72) },
  };

  const patchMeadowShader = (mat: THREE.MeshLambertMaterial, maxDist: number, fadeStart: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = meadowUniforms.uTime;
      shader.uniforms.uPlayerPos = meadowUniforms.uPlayerPos;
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
           vec4 instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float camD = length(cameraPosition - instW.xyz);
           // Ultra-light GPU LOD: smoothly collapse blades beyond ${maxDist.toFixed(0)}u -> ZERO distant fragments!
           float lodScale = 1.0 - smoothstep(${fadeStart.toFixed(1)}, ${maxDist.toFixed(1)}, camD);
           transformed *= lodScale;

           float tipH = clamp(position.y / 0.76, 0.0, 1.0);
           float swayW = tipH * tipH * lodScale;
           float wind = sin(uTime * 2.0 + instW.x * 0.085 + instW.z * 0.07) * 0.17
                      + cos(uTime * 1.4 - instW.z * 0.095) * 0.07;
           transformed.x += wind * swayW;
           transformed.z += wind * 0.55 * swayW;

           // Soft shin-high grass parting around the character's boots
           vec2 toBlade = instW.xz - uPlayerPos.xz;
           float pDist = length(toBlade);
           if (pDist < 3.4 && pDist > 0.001 && lodScale > 0.01) {
             float push = (1.0 - pDist / 3.4);
             push = push * push * tipH;
             vec2 dir = toBlade / pDist;
             transformed.x += dir.x * push * 0.92;
             transformed.z += dir.y * push * 0.92;
             transformed.y -= push * 0.25;
           }`,
        );
    };
  };

  // 3A. Ultra-Lightweight Alpha-Cutout Shin-High Meadow Grass (6 tris/tuft, 1 single draw call!)
  const shinGrassMax = isSoftwareGl ? 6200 : 14000;
  const shinGrassGeo = track(createLightweightShinGrassGeometry());
  const shinGrassTex = track(createShinGrassBladeTexture());
  const shinGrassMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: shinGrassTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  patchMeadowShader(shinGrassMat, 340.0, 230.0);

  const shinGrassInst = new THREE.InstancedMesh(shinGrassGeo, shinGrassMat, shinGrassMax);
  shinGrassInst.castShadow = false;
  shinGrassInst.receiveShadow = false;
  shinGrassInst.frustumCulled = false;

  let sgIdx = 0;
  for (let attempt = 0; attempt < shinGrassMax * 4 && sgIdx < shinGrassMax; attempt++) {
    let gx: number;
    let gz: number;
    const zoneRoll = rand();
    if (zoneRoll < 0.44) {
      // Rich, continuous shin-high grass carpet right around the Campo Florido heart (460, 1020)
      const ang = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 0.56) * 145;
      gx = 460 + Math.cos(ang) * rad;
      gz = 1020 + Math.sin(ang) * rad;
    } else if (zoneRoll < 0.74) {
      // Surrounding sunlit South/SE rolling flower field
      const ang = rand() * Math.PI * 2;
      const rad = 120 + Math.pow(rand(), 0.65) * 320;
      gx = 440 + Math.cos(ang) * rad;
      gz = 1060 + Math.sin(ang) * rad;
    } else {
      // Broad sweeping South / Southeast pastoral frontier (x ∈ [-260, +1060], z ∈ [620, 2350])
      gx = -260 + rand() * 1320;
      gz = 620 + rand() * 1730;
    }

    if (Math.abs(gx) > WORLD_LAYOUT_CONSTANTS.WORLD_HALF_EXTENT - 40) continue;
    if (Math.abs(gz) > WORLD_LAYOUT_CONSTANTS.WORLD_HALF_EXTENT - 40) continue;

    const biomes = getContinentalBiomeWeights(gx, gz);
    if (biomes.southMeadow < 0.28) continue;
    if (trailInfluenceAt(gx, gz) > 0.25) continue;

    const hydro = getHydrologyAt(gx, gz);
    if (hydro.rawY < WATER_LEVEL + 0.6 || hydro.coastSandInfluence > 0.2) continue;

    dummy.position.set(gx, hydro.rawY - 0.03, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    // Exact mid-shin height (~0.64u..0.88u for 4.3u character!) with lush overlapping blade spread
    const scXZ = 1.05 + rand() * 0.75;
    const scY = 0.9 + rand() * 0.34;
    dummy.scale.set(scXZ, scY, scXZ);
    dummy.updateMatrix();
    shinGrassInst.setMatrixAt(sgIdx, dummy.matrix);

    // Subtle warm spring-meadow tonal drift
    col.setHSL(0.24 + (rand() - 0.5) * 0.045, 0.22 + rand() * 0.14, 0.82 + rand() * 0.16);
    shinGrassInst.setColorAt(sgIdx, col);
    sgIdx++;
  }
  shinGrassInst.count = sgIdx;
  shinGrassInst.instanceMatrix.needsUpdate = true;
  if (shinGrassInst.instanceColor) shinGrassInst.instanceColor.needsUpdate = true;
  scene.add(shinGrassInst);

  // 3B. Ultra-Lightweight Alpha-Cutout Sunlit Wildflowers (4 tris/clump, 1 single draw call!)
  const flowerMax = isSoftwareGl ? 2800 : 5400;
  const flowerGeo = track(createLightweightWildflowerGeometry());
  const flowerTex = track(createWildflowerCardTexture());
  const flowerMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: flowerTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  patchMeadowShader(flowerMat, 300.0, 200.0);

  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerMax);
  flowerInst.castShadow = false;
  flowerInst.receiveShadow = false;
  flowerInst.frustumCulled = false;

  // Natural sweeping wildflower palette (ivory daisy, golden buttercup, lavender, rose poppy, sky cornflower, warm marigold)
  const flowerPalette = [
    new THREE.Color(0xfff7e4), // Ivory daisy
    new THREE.Color(0xf7c53b), // Golden buttercup
    new THREE.Color(0xc59be8), // Meadow lavender
    new THREE.Color(0xeb7882), // Wild meadow rose
    new THREE.Color(0x7eb4f0), // Sky cornflower blue
    new THREE.Color(0xf5a44c), // Warm sunlit marigold
  ];

  let flIdx = 0;
  for (let attempt = 0; attempt < flowerMax * 4 && flIdx < flowerMax; attempt++) {
    let fx: number;
    let fz: number;
    const fRoll = rand();
    if (fRoll < 0.48) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 0.55) * 140;
      fx = 460 + Math.cos(ang) * rad;
      fz = 1020 + Math.sin(ang) * rad;
    } else if (fRoll < 0.78) {
      const ang = rand() * Math.PI * 2;
      const rad = 110 + Math.pow(rand(), 0.65) * 300;
      fx = 440 + Math.cos(ang) * rad;
      fz = 1060 + Math.sin(ang) * rad;
    } else {
      fx = -240 + rand() * 1280;
      fz = 630 + rand() * 1550;
    }

    const biomes = getContinentalBiomeWeights(fx, fz);
    if (biomes.southMeadow < 0.34) continue;
    if (trailInfluenceAt(fx, fz) > 0.22) continue;
    const hydro = getHydrologyAt(fx, fz);
    if (hydro.rawY < WATER_LEVEL + 0.65 || hydro.coastSandInfluence > 0.18) continue;

    dummy.position.set(fx, hydro.rawY - 0.02, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const fSc = 0.92 + rand() * 0.58;
    dummy.scale.set(fSc, 0.92 + rand() * 0.3, fSc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(flIdx, dummy.matrix);

    // Organic flower-drift grouping via spatial wave so wildflowers bloom in natural meadow patches!
    const patchWave =
      Math.sin(fx * 0.028 + fz * 0.02) * 0.5 +
      Math.cos(fx * 0.016 - fz * 0.029) * 0.5;
    const pick =
      rand() < 0.72
        ? Math.floor(((patchWave + 1.0) * 0.5) * flowerPalette.length) % flowerPalette.length
        : Math.floor(rand() * flowerPalette.length);
    col.copy(flowerPalette[Math.max(0, pick)]).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
    flowerInst.setColorAt(flIdx, col);
    flIdx++;
  }
  flowerInst.count = flIdx;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  scene.add(flowerInst);

  return {
    update: (time: number, playerX: number, playerY: number, playerZ: number) => {
      meadowUniforms.uTime.value = time;
      meadowUniforms.uPlayerPos.value.set(playerX, playerY, playerZ);
      // Zero-cost spatial zone culling: skip meadow draw calls completely when player is far outside South/SE!
      const nearMeadow = playerZ > 220 && playerX > -680;
      shinGrassInst.visible = nearMeadow;
      flowerInst.visible = nearMeadow;
    },
    setAtmosphereVisuals: (fogColorHex: number, lightScale: number) => {
      mountainUniforms.uFogColor.value.setHex(fogColorHex);
      mountainUniforms.uLightScale.value = lightScale;
    },
    setHorizonMountainsVisible: (visible: boolean) => {
      mountainGroup.visible = visible;
    },
    dispose: () => {
      scene.remove(giantTrunkInst, giantButtressInst, giantLimbInst, giantCanopyInst);
      scene.remove(nTrunkInst, nCrownInst);
      scene.remove(mountainGroup);
      scene.remove(shinGrassInst, flowerInst);
      giantTrunkInst.dispose();
      giantButtressInst.dispose();
      giantLimbInst.dispose();
      giantCanopyInst.dispose();
      nTrunkInst.dispose();
      nCrownInst.dispose();
      shinGrassInst.dispose();
      flowerInst.dispose();
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
