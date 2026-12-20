import * as THREE from 'three';
import { getTerrainHeight } from './combat';
import { WATER_LEVEL } from './hydrography';
import type { ProceduralTexturePack } from './textures';

import { WORLD_LAYOUT_CONSTANTS } from './worldLayout';

/**
 * Pure rigid -90° Y-rotation transforming original South-facing cove coordinates
 * onto the continental West / Southwest Coast anchored at (-1120, 960):
 *  - Dry golden beach dunes lie to the EAST (+X, x > -1120)
 *  - Sunlit shallow surf & Sunken Ruins lie to the WEST (-X, x < -1120)
 */
export function westCovePos(origX: number, origZ: number): [number, number] {
  const along = origX - -46;
  const seaward = origZ - 1352;
  return [
    WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_X - seaward,
    WORLD_LAYOUT_CONSTANTS.WEST_COVE_ANCHOR_Z + along,
  ];
}

const COVE_ROT_OFFSET = -Math.PI * 0.5;

/**
 * Canonical coordinates for the "Costa do Mar (Oeste/Sudoeste)" Beach & Sunken Ruins Cove
 * inspired by the user's two coastal reference artworks:
 *  - Image 1: Rippled sandy beach, ancient tapered cylindrical stone watchtower crowned by a palm,
 *    curved coastal palms, coastal pillar cacti, and dark mossy coastal headlands.
 *  - Image 2: Monumental weathered stone temple archways standing in sunlit shallow coastal water
 *    draped with long green moss vines, flanked by colossal weathered stone guardian bust statues.
 *
 * Uses the user's Image 3 stone masonry texture (darkened & watermark-cropped) + bump map
 * on all stone ruins, statues, and coastal rock headlands.
 */
const RAW_COVE_COLLIDERS: readonly [number, number, number][] = [
  // Watchtower base + ruined flanking annex (firmly perched on the golden sandy shore)
  [-69, 1344, 6.2],
  [-79, 1340, 4.0],
  // Grand Sunken Stone Archway #1 pillars (wading in shallow sunlit Western coastal water)
  [-34, 1372, 3.1],
  [-12, 1377, 3.1],
  // Secondary Sunken Stone Archway #2 pillars (deeper shallows)
  [-6, 1384, 2.7],
  [16, 1378, 2.7],
  // Colossal Stone Guardian Bust Statues wading in the shallows
  [-45, 1365, 3.1],
  [4, 1370, 2.5],
  [12, 1372, 2.5],
  // Coastal headland boulders
  [-57, 1358, 4.8],
  [-94, 1358, 9.5],
  [34, 1358, 8.5],
];

export const COASTAL_RUINS_COLLIDERS: readonly { x: number; z: number; radius: number }[] =
  RAW_COVE_COLLIDERS.map(([ox, oz, radius]) => {
    const [x, z] = westCovePos(ox, oz);
    return { x, z, radius };
  });

export interface CoastalPalmSpot {
  x: number;
  y: number;
  z: number;
  height: number;
  rotY: number;
}

export interface CoastalBeachRuinsHandle {
  group: THREE.Group;
  palmSpots: readonly CoastalPalmSpot[];
  setProceduralPalmsVisible: (visible: boolean) => void;
  update: (time: number) => void;
  dispose: () => void;
}

/** Builds a curved palm frond blade (tapered arched leaflet strip with central spine droop). */
function createPalmFrondGeometry(length: number, width: number): THREE.BufferGeometry {
  const segs = 7;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * length;
    // Graceful upward arch then drooping tip
    const y = Math.sin(t * Math.PI * 0.85) * length * 0.24 - t * t * length * 0.34;
    // Tapered silhouette (narrow stem -> full mid-frond -> pointed tip)
    const halfW = width * 0.5 * Math.sin(Math.pow(t, 0.72) * Math.PI);
    const vDrop = halfW * 0.26; // Subtle V-fold along frond midrib

    // Left, center spine, right
    positions.push(-halfW, y - vDrop, z);
    positions.push(0, y, z);
    positions.push(halfW, y - vDrop, z);

    normals.push(-0.25, 0.96, 0, 0, 1, 0, 0.25, 0.96, 0);
    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left half
    indices.push(row, next, row + 1, row + 1, next, next + 1);
    // Right half
    indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createCoastalBeachRuins(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  collidableMeshes: THREE.Object3D[],
  isSoftwareGl: boolean,
): CoastalBeachRuinsHandle {
  const group = new THREE.Group();
  group.name = 'CoastalBeachRuinsCove';
  scene.add(group);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Clone user's Image 3 stone masonry texture with crisp tiling scales for tower/arches/statues/rocks
  const towerStoneTex = track(textures.customStoneAlbedo.clone());
  towerStoneTex.needsUpdate = true;
  towerStoneTex.repeat.set(3.5, 4.8);
  const towerStoneBump = track(textures.customStoneBump.clone());
  towerStoneBump.needsUpdate = true;
  towerStoneBump.repeat.set(3.5, 4.8);

  const archStoneTex = track(textures.customStoneAlbedo.clone());
  archStoneTex.needsUpdate = true;
  archStoneTex.repeat.set(2.0, 3.2);
  const archStoneBump = track(textures.customStoneBump.clone());
  archStoneBump.needsUpdate = true;
  archStoneBump.repeat.set(2.0, 3.2);

  // Sync cloned textures automatically when the async photo finishes decoding on source canvas
  const syncClonedCanvases = () => {
    if (towerStoneTex.version !== textures.customStoneAlbedo.version) {
      towerStoneTex.needsUpdate = true;
      towerStoneBump.needsUpdate = true;
      archStoneTex.needsUpdate = true;
      archStoneBump.needsUpdate = true;
    }
  };

  const watchtowerStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6cfc0,
      map: towerStoneTex,
      bumpMap: towerStoneBump,
      bumpScale: 0.45,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );

  const sunkenArchStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2cbc0,
      map: archStoneTex,
      bumpMap: archStoneBump,
      bumpScale: 0.5,
      roughness: 0.89,
      metalness: 0.04,
    }),
  );

  const statueStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8cec2,
      map: textures.customStoneAlbedo,
      bumpMap: textures.customStoneBump,
      bumpScale: 0.48,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const coastalBoulderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8a9284,
      map: textures.customStoneAlbedo,
      bumpMap: textures.customStoneBump,
      bumpScale: 0.52,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const slitRecessMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090b0d,
      roughness: 0.98,
      metalness: 0.0,
    }),
  );

  const hangingVineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x265e2d,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const brightMossMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d6832,
      map: textures.mossyEarthAlbedo,
      bumpMap: textures.mossyEarthBump,
      bumpScale: 0.35,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const palmTrunkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c4734,
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.32,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const palmFrondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a5724,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const terracottaFrondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x984a32,
      roughness: 0.8,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const cactusMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x274d26,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const swayingCrowns: { node: THREE.Object3D; phase: number; amp: number }[] = [];
  const frondGeoMain = track(createPalmFrondGeometry(7.2, 2.35));
  const frondGeoSmall = track(createPalmFrondGeometry(5.2, 1.85));

  const proceduralPalmGroups: THREE.Group[] = [];
  const palmSpots: CoastalPalmSpot[] = [];

  // Helper: Build a curved multi-segment Coastal Palm Tree (Image 1 & Image 2)
  const buildPalmTree = (
    x: number,
    yBase: number,
    z: number,
    height: number,
    leanX: number,
    leanZ: number,
    phase: number,
    useTerracotta = false,
    smallCrown = false,
  ) => {
    const palmGroup = new THREE.Group();
    palmGroup.position.set(x, yBase, z);
    group.add(palmGroup);
    proceduralPalmGroups.push(palmGroup);
    palmSpots.push({ x, y: yBase, z, height, rotY: phase });

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.4, 0),
      new THREE.Vector3(leanX * 0.28, height * 0.34, leanZ * 0.28),
      new THREE.Vector3(leanX * 0.68, height * 0.7, leanZ * 0.68),
      new THREE.Vector3(leanX, height, leanZ),
    ]);
    const trunkGeo = track(new THREE.TubeGeometry(curve, 12, Math.max(0.32, height * 0.025), 7, false));
    // Taper trunk smoothly from thicker root flare to slender top
    const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
    const center = new THREE.Vector3();
    const pt = new THREE.Vector3();
    for (let i = 0; i < tPos.count; i++) {
      pt.fromBufferAttribute(tPos, i);
      const frac = THREE.MathUtils.clamp(pt.y / Math.max(1, height), 0, 1);
      curve.getPoint(frac, center);
      const scaleR = THREE.MathUtils.lerp(1.45, 0.56, frac);
      pt.sub(center).multiplyScalar(scaleR).add(center);
      tPos.setXYZ(i, pt.x, pt.y, pt.z);
    }
    trunkGeo.computeVertexNormals();
    const trunkMesh = new THREE.Mesh(trunkGeo, palmTrunkMat);
    trunkMesh.castShadow = !isSoftwareGl;
    trunkMesh.receiveShadow = true;
    palmGroup.add(trunkMesh);

    // Crown cluster + coconuts + arching fronds
    const crownPivot = new THREE.Group();
    crownPivot.position.set(leanX, height, leanZ);
    palmGroup.add(crownPivot);

    const crownBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.75, 8, 6)), palmTrunkMat);
    crownBulb.scale.set(1, 0.85, 1);
    crownPivot.add(crownBulb);

    const fGeo = smallCrown ? frondGeoSmall : frondGeoMain;
    const fMat = useTerracotta ? terracottaFrondMat : palmFrondMat;
    const frondCount = smallCrown ? 8 : 10;
    for (let i = 0; i < frondCount; i++) {
      const ang = (i / frondCount) * Math.PI * 2 + (phase * 0.37);
      const tier = i % 2;
      const frond = new THREE.Mesh(fGeo, fMat);
      frond.rotation.y = ang;
      frond.rotation.x = tier === 0 ? -0.22 : 0.16;
      const sc = (tier === 0 ? 0.92 : 1.12) * (smallCrown ? 0.85 : 1.0);
      frond.scale.set(sc, sc, sc);
      frond.castShadow = !isSoftwareGl;
      crownPivot.add(frond);
    }
    swayingCrowns.push({ node: crownPivot, phase, amp: 0.045 });
  };

  // =========================================================================
  // 1. ANCIENT TAPERED CYLINDRICAL STONE WATCHTOWER WITH PALM CROWN (IMAGE 1)
  // =========================================================================
  const [towerX, towerZ] = westCovePos(-69, 1344);
  const towerGroundY = getTerrainHeight(towerX, towerZ);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(towerX, towerGroundY, towerZ);
  towerGroup.rotation.y = COVE_ROT_OFFSET;
  group.add(towerGroup);

  // Heavy rocky foundation plinth
  const towerPlinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(5.6, 6.8, 4.6, 16)),
    watchtowerStoneMat,
  );
  towerPlinth.position.y = 1.4;
  towerPlinth.receiveShadow = true;
  towerPlinth.castShadow = !isSoftwareGl;
  towerGroup.add(towerPlinth);
  collidableMeshes.push(towerPlinth);

  // Main tapered cylindrical masonry shaft (24u tall -> entire silhouette + crowning palm framed cleanly in view!)
  const towerShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.15, 5.15, 24.0, 20, 4)),
    watchtowerStoneMat,
  );
  towerShaft.position.y = 13.8;
  towerShaft.receiveShadow = true;
  towerShaft.castShadow = !isSoftwareGl;
  towerGroup.add(towerShaft);
  collidableMeshes.push(towerShaft);

  // Corbel collar + flared battlement turret ring at top
  const towerCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.75, 3.2, 1.9, 18)),
    watchtowerStoneMat,
  );
  towerCollar.position.y = 26.2;
  towerGroup.add(towerCollar);

  const towerParapetCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.8, 3.75, 1.6, 18)),
    watchtowerStoneMat,
  );
  towerParapetCore.position.y = 27.7;
  towerGroup.add(towerParapetCore);

  // 10 Crenellated Stone Merlons crowning the watchtower rim
  const merlonGeo = track(new THREE.BoxGeometry(1.25, 1.35, 1.0));
  for (let m = 0; m < 10; m++) {
    const a = (m / 10) * Math.PI * 2;
    const merlon = new THREE.Mesh(merlonGeo, watchtowerStoneMat);
    merlon.position.set(Math.cos(a) * 3.3, 29.05, Math.sin(a) * 3.3);
    merlon.rotation.y = -a + Math.PI * 0.5;
    merlon.castShadow = !isSoftwareGl;
    towerGroup.add(merlon);
  }

  // Dark recessed arched arrow slits & doorway openings along tower face
  const slitGeo = track(new THREE.BoxGeometry(1.05, 2.15, 0.55));
  const slitSpecs: [number, number][] = [
    [7.4, -0.35],
    [7.4, 2.85],
    [14.8, 3.1],
    [14.8, 1.45],
    [20.8, 2.75],
  ];
  for (const [sy, sang] of slitSpecs) {
    const frac = (sy - 1.8) / 24;
    const rAtY = THREE.MathUtils.lerp(5.1, 3.2, frac) - 0.1;
    const slit = new THREE.Mesh(slitGeo, slitRecessMat);
    slit.position.set(Math.sin(sang) * rAtY, sy, Math.cos(sang) * rAtY);
    slit.rotation.y = sang;
    towerGroup.add(slit);
  }

  // Ruined stone annex wall hugging the outer flank of the watchtower (exact silhouette from Image 1)
  const annexWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.6, 6.8, 4.8)),
    watchtowerStoneMat,
  );
  annexWall.position.set(-7.8, 2.8, -2.6);
  annexWall.rotation.y = 0.28;
  annexWall.receiveShadow = true;
  annexWall.castShadow = !isSoftwareGl;
  towerGroup.add(annexWall);

  // Iconic Palm Tree sprouting directly out of the Watchtower crown (Image 1!)
  buildPalmTree(towerX, towerGroundY + 28.4, towerZ, 6.2, -0.25, 0.4, 0.9, false, false);

  // =========================================================================
  // 2. SUNKEN STONE TEMPLE ARCHWAYS WITH HANGING GREEN MOSS VINES (IMAGE 2)
  // =========================================================================
  const buildSunkenArchway = (
    origAx: number,
    origAz: number,
    origBx: number,
    origBz: number,
    pillarHeight: number,
    phaseOffset: number,
  ) => {
    const [ax, az] = westCovePos(origAx, origAz);
    const [bx, bz] = westCovePos(origBx, origBz);
    const dx = bx - ax;
    const dz = bz - az;
    const span = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const archGroup = new THREE.Group();
    archGroup.position.set((ax + bx) * 0.5, WATER_LEVEL, (az + bz) * 0.5);
    archGroup.rotation.y = yaw;
    group.add(archGroup);

    const halfSpan = span * 0.5;
    const pillarPlinthGeo = track(new THREE.BoxGeometry(5.6, 6.2, 5.6));
    const pillarShaftLowerGeo = track(new THREE.BoxGeometry(3.7, pillarHeight * 0.48, 3.7));
    const pillarMidCapitalGeo = track(new THREE.BoxGeometry(5.2, 2.4, 5.2));
    const pillarShaftUpperGeo = track(new THREE.BoxGeometry(3.4, pillarHeight * 0.42, 3.4));
    const pillarTopCapitalGeo = track(new THREE.BoxGeometry(5.4, 2.1, 5.4));

    for (const side of [-1, 1]) {
      const pz = side * halfSpan;
      // Stepped stone plinth extending deep into the shallow sandy seabed
      const plinth = new THREE.Mesh(pillarPlinthGeo, sunkenArchStoneMat);
      plinth.position.set(0, -1.6, pz);
      plinth.receiveShadow = true;
      plinth.castShadow = !isSoftwareGl;
      archGroup.add(plinth);
      collidableMeshes.push(plinth);

      // Lower stacked masonry column
      const lower = new THREE.Mesh(pillarShaftLowerGeo, sunkenArchStoneMat);
      lower.position.set(0, pillarHeight * 0.24 + 0.8, pz);
      lower.receiveShadow = true;
      lower.castShadow = !isSoftwareGl;
      archGroup.add(lower);
      collidableMeshes.push(lower);

      // Iconic mid-height protruding stepped stone corbel capital (exact silhouette from Image 2!)
      const midCap = new THREE.Mesh(pillarMidCapitalGeo, sunkenArchStoneMat);
      midCap.position.set(0, pillarHeight * 0.52 + 0.6, pz);
      midCap.castShadow = !isSoftwareGl;
      midCap.receiveShadow = true;
      archGroup.add(midCap);

      // Upper weathered shaft
      const upper = new THREE.Mesh(pillarShaftUpperGeo, sunkenArchStoneMat);
      upper.position.set(0, pillarHeight * 0.76 + 0.5, pz);
      upper.castShadow = !isSoftwareGl;
      upper.receiveShadow = true;
      archGroup.add(upper);

      // Top capital supporting the arch lintel
      const topCap = new THREE.Mesh(pillarTopCapitalGeo, sunkenArchStoneMat);
      topCap.position.set(0, pillarHeight + 0.4, pz);
      topCap.castShadow = !isSoftwareGl;
      archGroup.add(topCap);

      // Lush moss shoulder pads on top of corbels
      const mossCap = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.3, 0.55, 5.3)),
        brightMossMat,
      );
      mossCap.position.set(0, pillarHeight * 0.52 + 1.9, pz);
      archGroup.add(mossCap);

      // Hanging organic slender moss vine tendrils draping down from corbels toward the water (Image 2!)
      for (let v = 0; v < 7; v++) {
        const va = (v / 7) * Math.PI * 2 + phaseOffset;
        const vLen = pillarHeight * (0.45 + (v % 3) * 0.16);
        const vx = Math.cos(va) * 2.02;
        const vz = pz + Math.sin(va) * 2.02;
        const topY = pillarHeight + 0.6;
        const vineCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(vx, topY, vz),
          new THREE.Vector3(vx + Math.sin(v * 2.1) * 0.32, topY - vLen * 0.35, vz + Math.cos(v * 1.7) * 0.32),
          new THREE.Vector3(vx - Math.cos(v * 1.9) * 0.28, topY - vLen * 0.72, vz + Math.sin(v * 2.3) * 0.28),
          new THREE.Vector3(vx + Math.sin(v * 1.3) * 0.2, topY - vLen, vz - Math.cos(v * 1.5) * 0.2),
        ]);
        const vineTubeGeo = track(new THREE.TubeGeometry(vineCurve, 8, 0.16, 4, false));
        const vine = new THREE.Mesh(vineTubeGeo, hangingVineMat);
        archGroup.add(vine);
      }
    }

    // Thick Monumental Stone Arch Lintel bridging the two sunken columns
    const lintelTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.8, 3.1, span + 5.0)),
      sunkenArchStoneMat,
    );
    lintelTop.position.set(0, pillarHeight + 2.55, 0);
    lintelTop.castShadow = !isSoftwareGl;
    lintelTop.receiveShadow = true;
    archGroup.add(lintelTop);

    // Subtle arched underside haunches at each end of the lintel
    const haunchGeo = track(new THREE.BoxGeometry(3.5, 2.4, 4.4));
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(haunchGeo, sunkenArchStoneMat);
      haunch.position.set(0, pillarHeight + 0.3, side * (halfSpan - 2.6));
      haunch.rotation.x = side * 0.32;
      archGroup.add(haunch);
    }

    // Moss crown strip along top of lintel
    const lintelMoss = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.9, 0.55, span + 4.8)),
      brightMossMat,
    );
    lintelMoss.position.set(0, pillarHeight + 4.2, 0);
    archGroup.add(lintelMoss);
  };

  // Grand Foreground Sunken Archway + Secondary Deeper Sunken Archway standing in sunlit shallows (Image 2!)
  buildSunkenArchway(-34, 1372, -12, 1377, 21.5, 0.4);
  buildSunkenArchway(-6, 1384, 16, 1378, 17.5, 1.9);

  // =========================================================================
  // 3. COLOSSAL WEATHERED STONE GUARDIAN BUST STATUES IN SHALLOWS (IMAGE 2)
  // =========================================================================
  const buildStoneGuardianBust = (
    origSx: number,
    origSz: number,
    scale: number,
    origFacingYaw: number,
  ) => {
    const [sx, sz] = westCovePos(origSx, origSz);
    const bust = new THREE.Group();
    bust.position.set(sx, WATER_LEVEL - 0.65, sz);
    bust.rotation.y = origFacingYaw + COVE_ROT_OFFSET;
    bust.scale.setScalar(scale);
    group.add(bust);

    // Submerged pedestal base -> broad carved shoulders
    const basePlinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.75, 2.1, 3.6, 10)),
      statueStoneMat,
    );
    basePlinth.position.y = 0.8;
    basePlinth.castShadow = !isSoftwareGl;
    basePlinth.receiveShadow = true;
    bust.add(basePlinth);
    collidableMeshes.push(basePlinth);

    const chestTorso = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.1, 3.2, 2.1)),
      statueStoneMat,
    );
    chestTorso.position.y = 3.2;
    chestTorso.castShadow = !isSoftwareGl;
    chestTorso.receiveShadow = true;
    bust.add(chestTorso);

    // Thick carved stone neck
    const neck = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.95, 1.15, 1.35, 10)),
      statueStoneMat,
    );
    neck.position.y = 5.1;
    bust.add(neck);

    // Sculpted Head & Jaw (multi-part solemn ancient face!)
    const headCore = new THREE.Mesh(
      track(new THREE.SphereGeometry(1.38, 14, 12)),
      statueStoneMat,
    );
    headCore.scale.set(0.88, 1.24, 0.96);
    headCore.position.y = 6.75;
    headCore.castShadow = !isSoftwareGl;
    headCore.receiveShadow = true;
    bust.add(headCore);

    // Heavy brow ridge
    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.42, 0.68)), statueStoneMat);
    brow.position.set(0, 7.22, 1.12);
    bust.add(brow);

    // Deeply shadowed recessed eye sockets
    const eyeGeo = track(new THREE.BoxGeometry(0.46, 0.28, 0.25));
    for (const ex of [-0.46, 0.46]) {
      const eye = new THREE.Mesh(eyeGeo, slitRecessMat);
      eye.position.set(ex, 6.92, 1.22);
      bust.add(eye);
    }

    // Prominent carved nose bridge
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.85, 0.56)), statueStoneMat);
    nose.position.set(0, 6.62, 1.36);
    nose.rotation.x = -0.14;
    bust.add(nose);

    // Solemn carved lips & chin
    const mouth = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.14, 0.24)), slitRecessMat);
    mouth.position.set(0, 6.02, 1.24);
    bust.add(mouth);

    const chin = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.48, 0.7)), statueStoneMat);
    chin.position.set(0, 5.65, 1.02);
    bust.add(chin);

    // Carved stone diadem headband + Lush Moss-Draped Conical Crown (signature detail of Image 2!)
    const headband = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.38, 1.42, 0.52, 14)),
      statueStoneMat,
    );
    headband.position.y = 7.72;
    bust.add(headband);

    const mossCrown = new THREE.Mesh(
      track(new THREE.ConeGeometry(1.34, 2.35, 12)),
      brightMossMat,
    );
    mossCrown.position.y = 9.08;
    mossCrown.castShadow = !isSoftwareGl;
    bust.add(mossCrown);
  };

  // Primary foreground guardian bust on left of sunken arches + twin guardians wading on right (Image 2!)
  buildStoneGuardianBust(-45, 1365, 1.12, 2.75);
  buildStoneGuardianBust(4, 1370, 0.92, -2.05);
  buildStoneGuardianBust(12, 1372, 0.88, -2.15);

  // =========================================================================
  // 4. CURVED COASTAL PALMS, RED FAN PALM, PILLAR CACTI & COASTAL ROCKS (IMAGE 1)
  // =========================================================================
  const coastalPalms: [number, number, number, number, number, number, boolean][] = [
    // Foreground left & right dunes framing the Watchtower & Sunken Ruins cove (Image 1!)
    [-64, 1322, 18.5, 4.6, 2.8, 0.3, false],
    [-82, 1326, 22.0, 4.2, 2.5, 0.2, false],
    [-75, 1312, 24.0, 5.4, 3.2, 1.1, false],
    [-92, 1338, 19.5, 3.5, 1.8, 2.0, false],
    [-75, 1336, 16.5, -2.2, 2.4, 2.7, false],
    [-106, 1344, 21.0, 4.0, -1.2, 3.4, false],
    [-58, 1304, 22.0, -3.4, 2.8, 4.1, false],
    // Right sandy dunes & behind sunken arches
    [-24, 1326, 19.0, -4.4, 3.0, 0.8, false],
    [-12, 1336, 17.5, -3.2, 3.4, 1.6, false],
    [14, 1338, 22.5, -4.2, 2.6, 2.4, false],
    [28, 1342, 20.0, -3.0, 1.8, 3.1, false],
    [42, 1346, 24.5, -4.5, 2.2, 3.9, false],
    [-34, 1300, 21.0, 2.4, 3.4, 4.7, false],
    // Iconic warm terracotta-red fan palm peeking near the sunken arches (Image 2 accent!)
    [-18, 1358, 10.5, 0.6, 0.8, 5.2, true],
  ];
  for (const [origPx, origPz, ph, origLx, origLz, phase, isRed] of coastalPalms) {
    const [px, pz] = westCovePos(origPx, origPz);
    const py = getTerrainHeight(px, pz);
    // Rotate lean vector by -90° Y: (lx, lz) -> (-lz, lx)
    buildPalmTree(px, py - 0.2, pz, ph, -origLz, origLx, phase, isRed, isRed);
  }

  // Sculpted Coastal Pillar Cacti on upper dry golden dunes (matching Image 1 left dune!)
  const buildPillarCactus = (origCx: number, origCz: number, scale: number, rotY: number) => {
    const [cx, cz] = westCovePos(origCx, origCz);
    const cy = getTerrainHeight(cx, cz);
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy - 0.15, cz);
    cGroup.rotation.y = rotY + COVE_ROT_OFFSET;
    cGroup.scale.setScalar(scale);
    group.add(cGroup);

    const trunk = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.56, 3.4, 6, 10)), cactusMat);
    trunk.position.y = 2.15;
    trunk.castShadow = !isSoftwareGl;
    cGroup.add(trunk);

    const armL = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.38, 1.45, 5, 8)), cactusMat);
    armL.position.set(-0.76, 2.35, 0);
    armL.rotation.z = 0.22;
    cGroup.add(armL);

    const armR = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.34, 1.15, 5, 8)), cactusMat);
    armR.position.set(0.72, 1.95, 0.1);
    armR.rotation.z = -0.25;
    cGroup.add(armR);
  };
  buildPillarCactus(-57, 1330, 1.15, 0.45);
  buildPillarCactus(-74, 1322, 0.92, 1.8);
  buildPillarCactus(-26, 1334, 0.88, -0.7);

  // Dark Weathered Headland Boulders & Sea Outcrops (Image 1 shoreline rock masses dressed in Image 3 stone!)
  const coastalRockGeo = track(new THREE.DodecahedronGeometry(1.0, 2));
  const rPos = coastalRockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const ry = rPos.getY(i);
    const rz = rPos.getZ(i);
    const n = 0.82 + 0.22 * Math.sin(rx * 2.3 + ry * 1.9) * Math.cos(rz * 2.1);
    rPos.setXYZ(i, rx * n, ry * n * 0.72, rz * n);
  }
  coastalRockGeo.computeVertexNormals();

  const coastalHeadlands: [number, number, number, number, number, number][] = [
    // Shoreline rocky ledge directly beside the Watchtower (Image 1!)
    [-57, 1358, 5.8, 3.8, 4.8, 0.3],
    // Dark headland mountains framing left & right cove edges
    [-94, 1358, 12.5, 14.0, 10.5, 0.8],
    [-114, 1372, 15.0, 18.5, 12.0, 1.4],
    [34, 1358, 11.5, 13.0, 9.8, -0.6],
    [54, 1370, 14.5, 16.5, 11.5, -1.1],
    // Half-submerged sea rocks emerging from the surf (Image 1 foreground/water)
    [-39, 1384, 3.4, 2.2, 2.8, 0.5],
    [-74, 1368, 4.8, 3.0, 3.8, 1.2],
    [-54, 1304, 3.6, 1.8, 2.9, 0.9],
  ];
  for (const [origRx, origRz, sx, sy, sz, rot] of coastalHeadlands) {
    const [rx, rz] = westCovePos(origRx, origRz);
    const ry = getTerrainHeight(rx, rz);
    const rock = new THREE.Mesh(coastalRockGeo, coastalBoulderMat);
    rock.position.set(rx, Math.max(ry, WATER_LEVEL - 1.5) + sy * 0.28, rz);
    rock.rotation.set(0.08, rot + COVE_ROT_OFFSET, -0.05);
    rock.scale.set(sx, sy, sz);
    rock.receiveShadow = true;
    rock.castShadow = !isSoftwareGl;
    group.add(rock);
    collidableMeshes.push(rock);
  }

  // Coastal dune bushes hugging the Watchtower base (Image 1)
  const bushGeo = track(new THREE.DodecahedronGeometry(1.4, 1));
  const bushPositions: [number, number, number][] = [
    [-63.5, 1344, 1.3],
    [-66.0, 1339, 1.5],
    [-71.5, 1339, 1.4],
    [-75.5, 1344, 1.5],
    [-60.5, 1347, 1.2],
  ];
  for (const [origBx, origBz, bs] of bushPositions) {
    const [bx, bz] = westCovePos(origBx, origBz);
    const by = getTerrainHeight(bx, bz);
    const bush = new THREE.Mesh(bushGeo, brightMossMat);
    bush.position.set(bx, by + bs * 0.55, bz);
    bush.scale.set(bs * 1.2, bs * 0.85, bs * 1.1);
    group.add(bush);
  }

  return {
    group,
    palmSpots,
    setProceduralPalmsVisible: (visible: boolean) => {
      for (let i = 0; i < proceduralPalmGroups.length; i++) {
        proceduralPalmGroups[i].visible = visible;
      }
    },
    update: (time: number) => {
      syncClonedCanvases();
      for (let i = 0; i < swayingCrowns.length; i++) {
        const sc = swayingCrowns[i];
        sc.node.rotation.z = Math.sin(time * 1.35 + sc.phase) * sc.amp;
        sc.node.rotation.x = Math.cos(time * 1.05 + sc.phase * 1.3) * (sc.amp * 0.7);
      }
    },
    dispose: () => {
      scene.remove(group);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
