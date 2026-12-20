/**
 * AENARA (WID) v5.4 — Living World 3D Visuals
 *
 * Builds & animates:
 * - 6 Crooked Asymmetric Wandering Gankis
 * - O Aureole Imaturo (grotesque trembling shell -> radiant golden-ivory serene form)
 * - 5 Distinct Nocturnal Predators (Ouvinte Cego, Tec-Tec, Meathead + blood trail, O Brincalhão, Hunger)
 * - Cabana do Marx (weathered Gothic timber porch, beer barrels, warm lantern, NPC Marx)
 * - Internato Rosewood Interior (worn checkerboard tile corridor, dorm doors, descending staircase, pitch-dark 1º Subterrâneo)
 */

import * as THREE from 'three';
import {
  LIVING_WORLD_CONSTANTS,
  type LivingWorldState,
  type PredatorKind,
} from './livingWorldSim';

export interface LivingWorldVisualsHandle {
  root: THREE.Group;
  sync: (state: LivingWorldState, time: number, dt: number) => void;
  regroundExterior: (getGroundHeight: (x: number, z: number) => number) => void;
  dispose: () => void;
}

function buildCheckerboardTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const tiles = 8;
  const sz = 512 / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 0;
      const grime = ((x * 37 + y * 53) % 19) - 9;
      const base = dark ? 24 + grime : 126 + grime;
      ctx.fillStyle = dark
        ? `rgb(${Math.max(12, base)}, ${Math.max(14, base + 2)}, ${Math.max(18, base + 6)})`
        : `rgb(${base}, ${base - 8}, ${base - 18})`;
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.strokeStyle = 'rgba(8, 10, 14, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * sz + 1, y * sz + 1, sz - 2, sz - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLivingWorldVisuals(
  initialState: LivingWorldState,
  getGroundHeight: (x: number, z: number) => number,
): LivingWorldVisualsHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.name = 'LivingWorldRoot';

  // --- SHARED MATERIALS ---
  const gankiSkinMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.86, metalness: 0.08 }),
  );
  const gankiRagMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e2329, roughness: 0.92, metalness: 0.04 }),
  );
  const gankiBladeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.28, metalness: 0.88 }),
  );
  const gankiEyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe68b44,
      emissive: new THREE.Color(0xc2410c),
      emissiveIntensity: 1.4,
    }),
  );

  // --- 1. 6 WANDERING GANKIS (Crooked Asymmetric 3D Humanoids) ---
  interface GankiRigNode {
    id: string;
    group: THREE.Group;
    torso: THREE.Group;
    rightArm: THREE.Group;
    leftArm: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    blade: THREE.Mesh;
    parryGlowMat: THREE.MeshStandardMaterial;
  }

  const gankiRigs: GankiRigNode[] = [];
  const gankiTorsoGeo = track(new THREE.CylinderGeometry(0.42, 0.34, 1.45, 9));
  const gankiHeadGeo = track(new THREE.DodecahedronGeometry(0.36, 0));
  const gankiLimbGeo = track(new THREE.CylinderGeometry(0.12, 0.09, 1.35, 7));
  const gankiBladeGeo = track(new THREE.BoxGeometry(0.08, 1.65, 0.2));

  for (const g of initialState.gankis) {
    const group = new THREE.Group();
    group.name = `Ganki_${g.id}`;
    group.scale.setScalar(g.scale);

    const torso = new THREE.Group();
    torso.position.y = 1.95;
    torso.rotation.x = g.hunchFactor;
    torso.rotation.z = (g.armAsymmetry - 1.0) * 0.25;
    group.add(torso);

    const torsoMesh = new THREE.Mesh(gankiTorsoGeo, gankiRagMat);
    torsoMesh.position.y = 0.72;
    torsoMesh.castShadow = true;
    torso.add(torsoMesh);

    const head = new THREE.Mesh(gankiHeadGeo, gankiSkinMat);
    head.position.set(0.05, 1.72, 0.18);
    head.scale.set(0.92, 1.15, 0.95);
    head.castShadow = true;
    torso.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.05, 6, 6)), gankiEyeMat);
      eye.position.set(side * 0.12, 1.74, 0.45);
      torso.add(eye);
    }

    // Asymmetric arms + crooked rust blade on right hand
    const rightArm = new THREE.Group();
    rightArm.position.set(0.55, 1.32, 0);
    const rArmMesh = new THREE.Mesh(gankiLimbGeo, gankiSkinMat);
    rArmMesh.position.y = -0.68 * g.armAsymmetry;
    rArmMesh.scale.y = g.armAsymmetry;
    rArmMesh.castShadow = true;
    rightArm.add(rArmMesh);

    const parryGlowMat = track(gankiBladeMat.clone());
    const blade = new THREE.Mesh(gankiBladeGeo, parryGlowMat);
    blade.position.set(0, -1.35 * g.armAsymmetry, 0.45);
    blade.rotation.x = Math.PI * 0.42;
    blade.castShadow = true;
    rightArm.add(blade);
    torso.add(rightArm);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.55, 1.25, 0.08);
    const lArmMesh = new THREE.Mesh(gankiLimbGeo, gankiSkinMat);
    lArmMesh.position.y = -0.64 / g.armAsymmetry;
    lArmMesh.scale.y = 1.0 / g.armAsymmetry;
    lArmMesh.castShadow = true;
    leftArm.add(lArmMesh);
    torso.add(leftArm);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.24, 1.9, 0);
    const lLegMesh = new THREE.Mesh(gankiLimbGeo, gankiRagMat);
    lLegMesh.position.y = -0.95;
    lLegMesh.scale.y = 1.4;
    lLegMesh.castShadow = true;
    leftLeg.add(lLegMesh);
    group.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.24, 1.9, 0);
    const rLegMesh = new THREE.Mesh(gankiLimbGeo, gankiRagMat);
    rLegMesh.position.y = -0.95;
    rLegMesh.scale.y = 1.4;
    rLegMesh.castShadow = true;
    rightLeg.add(rLegMesh);
    group.add(rightLeg);

    group.position.set(g.x, getGroundHeight(g.x, g.z), g.z);
    root.add(group);
    gankiRigs.push({ id: g.id, group, torso, rightArm, leftArm, leftLeg, rightLeg, blade, parryGlowMat });
  }

  // --- 2. O AUREOLE IMATURO (Grotesque Shell <-> Serene Golden-Ivory Luminous Evolution) ---
  const aureoleGroup = new THREE.Group();
  aureoleGroup.name = 'AureoleImaturo';
  const aureoleShellMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b423c, roughness: 0.9, metalness: 0.05 }),
  );
  const aureoleLuminousMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: new THREE.Color(0xcea17a),
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );

  const aureoleGrotesque = new THREE.Group();
  const auBody = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.95, 1)), aureoleShellMat);
  auBody.position.y = 1.65;
  auBody.scale.set(0.92, 1.25, 0.85);
  auBody.castShadow = true;
  aureoleGrotesque.add(auBody);
  const auHead = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.55, 0)), aureoleShellMat);
  auHead.position.set(0, 2.75, 0.22);
  aureoleGrotesque.add(auHead);
  const auArmL = new THREE.Mesh(gankiLimbGeo, aureoleShellMat);
  auArmL.position.set(-0.68, 2.15, 0.42);
  auArmL.rotation.set(-0.9, 0, -0.35);
  aureoleGrotesque.add(auArmL);
  const auArmR = new THREE.Mesh(gankiLimbGeo, aureoleShellMat);
  auArmR.position.set(0.68, 2.15, 0.42);
  auArmR.rotation.set(-0.9, 0, 0.35);
  aureoleGrotesque.add(auArmR);
  aureoleGroup.add(aureoleGrotesque);

  const aureoleSerene = new THREE.Group();
  aureoleSerene.visible = false;
  const sereneCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 2)), aureoleLuminousMat);
  sereneCore.position.y = 2.4;
  sereneCore.scale.set(0.75, 1.55, 0.75);
  aureoleSerene.add(sereneCore);
  const sereneHalo = new THREE.Mesh(track(new THREE.TorusGeometry(1.15, 0.06, 8, 28)), aureoleLuminousMat);
  sereneHalo.position.y = 3.95;
  sereneHalo.rotation.x = Math.PI * 0.42;
  aureoleSerene.add(sereneHalo);
  const aureoleLight = new THREE.PointLight(0xf6c98e, 0, 24, 1.6);
  aureoleLight.position.y = 3.2;
  aureoleGroup.add(aureoleLight);
  aureoleGroup.add(aureoleSerene);

  aureoleGroup.position.set(
    initialState.aureole.x,
    getGroundHeight(initialState.aureole.x, initialState.aureole.z),
    initialState.aureole.z,
  );
  root.add(aureoleGroup);

  // --- 3. 5 NOCTURNAL PREDATORS ---
  const predatorGroups = new Map<PredatorKind, { group: THREE.Group; arms: THREE.Group }>();
  const darkFleshMat = track(new THREE.MeshStandardMaterial({ color: 0x19171a, roughness: 0.84, metalness: 0.1 }));
  const boneMat = track(new THREE.MeshStandardMaterial({ color: 0xc9beae, roughness: 0.65, metalness: 0.08 }));
  const crimsonBloodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5d020a,
      emissive: new THREE.Color(0x3a0206),
      emissiveIntensity: 0.45,
      roughness: 0.35,
    }),
  );

  for (const pred of initialState.predators) {
    const g = new THREE.Group();
    g.name = `Predator_${pred.kind}`;
    const arms = new THREE.Group();
    arms.position.y = 3.0;
    g.add(arms);

    if (pred.kind === 'ouvinte_cego') {
      // Tall eyeless hound-like figure with gaping clicking jaw
      const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.35, 2.8, 8)), darkFleshMat);
      torso.position.y = 2.0;
      g.add(torso);
      const jaw = new THREE.Mesh(track(new THREE.ConeGeometry(0.55, 1.1, 7)), boneMat);
      jaw.position.set(0, 3.65, 0.35);
      jaw.rotation.x = Math.PI * 0.5;
      g.add(jaw);
    } else if (pred.kind === 'tec_tec') {
      // Hunched razor-limbed stalker with bright bone grin
      const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.35, 0.28, 2.5, 8)), darkFleshMat);
      torso.position.y = 1.9;
      torso.rotation.x = 0.42;
      g.add(torso);
      const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.48, 10, 8)), boneMat);
      skull.position.set(0, 3.25, 0.55);
      g.add(skull);
    } else if (pred.kind === 'meathead') {
      // Colossal hulking skull/torso giant (8.2u tall!)
      const hulk = new THREE.Mesh(track(new THREE.DodecahedronGeometry(2.4, 1)), crimsonBloodMat);
      hulk.position.y = 3.8;
      hulk.scale.set(1.1, 1.35, 0.95);
      g.add(hulk);
      const giantSkull = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.45, 0)), boneMat);
      giantSkull.position.set(0, 6.8, 0.45);
      g.add(giantSkull);
    } else if (pred.kind === 'brincalhao') {
      // Lanky figure whose long arms cover its eyes during countdown, then open wide!
      const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.45, 3.4, 8)), darkFleshMat);
      body.position.y = 2.1;
      g.add(body);
      const mask = new THREE.Mesh(track(new THREE.SphereGeometry(0.44, 10, 10)), boneMat);
      mask.position.set(0, 4.05, 0.08);
      g.add(mask);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.08, 2.2, 7)), darkFleshMat);
        arm.position.set(side * 0.72, 0.25, 0.45);
        arm.rotation.z = side * 0.4;
        arms.add(arm);
      }
    } else {
      // Hunger: impossibly tall thin shadow figure peeking around trees
      const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.3, 5.2, 8)), darkFleshMat);
      stalk.position.y = 2.6;
      g.add(stalk);
      const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 8, 8)), darkFleshMat);
      head.position.y = 5.45;
      g.add(head);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.06, 6, 6)),
          track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 })),
        );
        eye.position.set(side * 0.14, 5.5, 0.36);
        g.add(eye);
      }
    }

    g.visible = false;
    root.add(g);
    predatorGroups.set(pred.kind, { group: g, arms });
  }

  // Blood puddle pool trail left by Meathead
  const bloodPuddles: THREE.Mesh[] = [];
  const puddleGeo = track(new THREE.CircleGeometry(1.9, 10));
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(puddleGeo, crimsonBloodMat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    root.add(m);
    bloodPuddles.push(m);
  }
  let bloodPuddleIdx = 0;
  let lastBloodTick = 0;

  // --- 4. CABANA DO MARX (Weathered Timber Cabin + Porch + Beer Barrels + NPC Marx) ---
  const marxCabinGroup = new THREE.Group();
  marxCabinGroup.name = 'CabanaDoMarx';
  const cabinWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9, metalness: 0.05 }));
  const cabinRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x201c1a, roughness: 0.88, metalness: 0.08 }));
  const barrelMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.82, metalness: 0.12 }));
  const ironBandMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.42, metalness: 0.8 }));

  const cabinWalls = new THREE.Mesh(track(new THREE.BoxGeometry(14, 8.2, 11)), cabinWoodMat);
  cabinWalls.position.y = 4.1;
  cabinWalls.castShadow = true;
  cabinWalls.receiveShadow = true;
  marxCabinGroup.add(cabinWalls);

  const cabinRoof = new THREE.Mesh(track(new THREE.ConeGeometry(11.6, 5.4, 4)), cabinRoofMat);
  cabinRoof.position.y = 10.6;
  cabinRoof.rotation.y = Math.PI / 4;
  cabinRoof.castShadow = true;
  marxCabinGroup.add(cabinRoof);

  const porchDeck = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 0.8, 5.2)), cabinWoodMat);
  porchDeck.position.set(0, 0.4, -7.8);
  porchDeck.receiveShadow = true;
  marxCabinGroup.add(porchDeck);

  // Beer barrels stacked by porch
  const barrelGeo = track(new THREE.CylinderGeometry(0.9, 1.0, 2.2, 12));
  const barrelPositions: [number, number, number][] = [
    [-5.4, 1.9, -7.2],
    [-3.4, 1.9, -7.6],
    [5.2, 1.9, -7.4],
  ];
  for (const [bx, by, bz] of barrelPositions) {
    const b = new THREE.Mesh(barrelGeo, barrelMat);
    b.position.set(bx, by, bz);
    b.castShadow = true;
    marxCabinGroup.add(b);
    const hoop = new THREE.Mesh(track(new THREE.TorusGeometry(0.96, 0.06, 6, 14)), ironBandMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(bx, by + 0.45, bz);
    marxCabinGroup.add(hoop);
  }

  // Warm porch lantern
  const porchLanternBulb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.28, 8, 8)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xffd28a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 2.2,
      }),
    ),
  );
  porchLanternBulb.position.set(-2.5, 5.2, -9.8);
  marxCabinGroup.add(porchLanternBulb);
  const marxLanternLight = new THREE.PointLight(0xf5a642, 18, 30, 1.6);
  marxLanternLight.position.set(-2.5, 5.0, -10.0);
  marxCabinGroup.add(marxLanternLight);

  // NPC Marx articulated seated/leaning silhouette on porch
  const marxNpcGroup = new THREE.Group();
  marxNpcGroup.position.set(-4.2, 0.85, -8.2);
  const marxCoatMat = track(new THREE.MeshStandardMaterial({ color: 0x2c241f, roughness: 0.85 }));
  const marxBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.65, 2.1, 10)), marxCoatMat);
  marxBody.position.y = 1.45;
  marxBody.castShadow = true;
  marxNpcGroup.add(marxBody);
  const marxHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 10, 10)), gankiSkinMat);
  marxHead.position.y = 2.85;
  marxNpcGroup.add(marxHead);
  const marxMug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.16, 0.42, 8)), barrelMat);
  marxMug.position.set(0.62, 1.85, -0.45);
  marxNpcGroup.add(marxMug);
  marxCabinGroup.add(marxNpcGroup);

  const cabinGroundY = getGroundHeight(LIVING_WORLD_CONSTANTS.MARX_CABIN_X, LIVING_WORLD_CONSTANTS.MARX_CABIN_Z);
  marxCabinGroup.position.set(LIVING_WORLD_CONSTANTS.MARX_CABIN_X, cabinGroundY, LIVING_WORLD_CONSTANTS.MARX_CABIN_Z);
  marxCabinGroup.rotation.y = 0.65;
  root.add(marxCabinGroup);

  // --- 5. INTERNATO ROSEWOOD INTERIOR (Checkerboard Hall + Dorm Doors + Stairs + Pitch-Dark 1º Subterrâneo) ---
  const rosewoodInterior = new THREE.Group();
  rosewoodInterior.name = 'InternatoRosewoodInterior';
  rosewoodInterior.position.set(0, 0, -1500);
  const checkerTex = track(buildCheckerboardTileTexture());
  const hallFloorMat = track(
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.62, metalness: 0.08 }),
  );
  const hallWallMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.88, metalness: 0.08 }));
  const dormDoorMat = track(new THREE.MeshStandardMaterial({ color: 0x35241b, roughness: 0.82, metalness: 0.1 }));
  const basementStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.94, metalness: 0.04 }));

  // Upper Gothic Checkerboard Corridor (z: -3262 to -3332, width 24u, height 12u)
  const hallFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 70)), hallFloorMat);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(0, 0, -3297);
  hallFloor.receiveShadow = true;
  rosewoodInterior.add(hallFloor);

  const hallCeiling = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 70)), hallWallMat);
  hallCeiling.rotation.x = Math.PI / 2;
  hallCeiling.position.set(0, 12, -3297);
  rosewoodInterior.add(hallCeiling);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 12.5, 72)), hallWallMat);
    wall.position.set(side * 12, 6.2, -3297);
    rosewoodInterior.add(wall);

    // Closed Dormitory Doors along both walls
    for (let z = -3274; z >= -3322; z -= 12) {
      const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 6.8, 3.8)), dormDoorMat);
      door.position.set(side * 11.3, 3.4, z);
      rosewoodInterior.add(door);
    }
  }

  // Exit front door wall at z = -3262
  const entryWall = new THREE.Mesh(track(new THREE.BoxGeometry(25, 12.5, 1.2)), hallWallMat);
  entryWall.position.set(0, 6.2, -3262);
  rosewoodInterior.add(entryWall);
  const exitDoor = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 8.0, 0.5)), dormDoorMat);
  exitDoor.position.set(0, 4.0, -3262.8);
  rosewoodInterior.add(exitDoor);

  // Flickering Gothic sconces along upper corridor (zero lights in 1º Subterrâneo!)
  const corridorLights: THREE.PointLight[] = [];
  for (const z of [-3274, -3298, -3322]) {
    const l = new THREE.PointLight(0xe8a85c, 26, 42, 1.45);
    l.position.set(0, 8.8, z);
    rosewoodInterior.add(l);
    corridorLights.push(l);
  }
  const upperHallAmbientFill = new THREE.PointLight(0x8899b5, 10, 52, 1.5);
  upperHallAmbientFill.position.set(0, 10.6, -3296);
  rosewoodInterior.add(upperHallAmbientFill);

  // Descending Staircase Tunnel (z: -3330 to -3360, drops y: 0 -> -14)
  const stairLen = Math.hypot(30, 14);
  const stairAngle = Math.atan2(14, 30);
  const stairRamp = new THREE.Mesh(track(new THREE.BoxGeometry(12.5, 0.8, stairLen)), basementStoneMat);
  stairRamp.position.set(0, -7.2, -3345);
  stairRamp.rotation.x = stairAngle;
  rosewoodInterior.add(stairRamp);

  const stairCeil = new THREE.Mesh(track(new THREE.BoxGeometry(13, 0.8, stairLen)), basementStoneMat);
  stairCeil.position.set(0, 3.2, -3345);
  stairCeil.rotation.x = stairAngle;
  rosewoodInterior.add(stairCeil);

  for (const side of [-1, 1]) {
    const sWall = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 24, 32)), basementStoneMat);
    sWall.position.set(side * 6.4, -3, -3345);
    rosewoodInterior.add(sWall);
  }

  // Pitch-Dark 1º Andar Subterrâneo (z: -3360 to -3434, y: -14, width 44u — Flashlight [F] mandatory!)
  const baseY = LIVING_WORLD_CONSTANTS.INTERIOR_BASEMENT_Y;
  const baseFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(44, 76)), basementStoneMat);
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(0, baseY, -3397);
  rosewoodInterior.add(baseFloor);

  const baseCeil = new THREE.Mesh(track(new THREE.PlaneGeometry(44, 76)), basementStoneMat);
  baseCeil.rotation.x = Math.PI / 2;
  baseCeil.position.set(0, baseY + 11.5, -3397);
  rosewoodInterior.add(baseCeil);

  for (const side of [-1, 1]) {
    const bw = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 12.5, 76)), basementStoneMat);
    bw.position.set(side * 22, baseY + 6.0, -3397);
    rosewoodInterior.add(bw);
  }
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(45, 12.5, 1.4)), basementStoneMat);
  backWall.position.set(0, baseY + 6.0, -3435);
  rosewoodInterior.add(backWall);

  // Stone pillars inside 1º Subterrâneo (cover against O Brincalhão!)
  const pillarGeo = track(new THREE.BoxGeometry(2.6, 11.5, 2.6));
  for (const px of [-10, 10]) {
    for (const pz of [-3376, -3398, -3420]) {
      const p = new THREE.Mesh(pillarGeo, hallWallMat);
      p.position.set(px, baseY + 5.75, pz);
      rosewoodInterior.add(p);
    }
  }

  root.add(rosewoodInterior);

  const sync = (state: LivingWorldState, time: number, _dt: number) => {
    // 1. Sync Gankis
    for (let i = 0; i < state.gankis.length; i++) {
      const g = state.gankis[i];
      const rig = gankiRigs[i];
      if (!rig) continue;
      rig.group.visible = !state.inRosewoodInterior && g.state !== 'dead';
      if (!rig.group.visible) continue;

      rig.group.position.set(g.x, g.y, g.z);
      rig.group.rotation.y = g.yaw;

      const stride = g.state === 'patrol' ? Math.sin(time * 4.5 + i) * 0.42 : Math.sin(time * 9.5 + i) * 0.72;
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;

      if (g.state === 'parry') {
        rig.rightArm.rotation.set(-1.15, 0.3, -0.55);
        rig.parryGlowMat.emissive.setHex(0xcea17a);
        rig.parryGlowMat.emissiveIntensity = 1.6;
      } else if (g.state === 'windup') {
        rig.rightArm.rotation.set(-2.35, 0, -0.35);
        rig.parryGlowMat.emissive.setHex(0x991b1b);
        rig.parryGlowMat.emissiveIntensity = 1.2;
      } else if (g.state === 'attack') {
        rig.rightArm.rotation.set(0.55, 0, 0.2);
        rig.parryGlowMat.emissiveIntensity = 0.2;
      } else {
        rig.rightArm.rotation.set(-0.35 - stride * 0.4, 0, -0.15);
        rig.leftArm.rotation.set(stride * 0.5, 0, 0.15);
        rig.parryGlowMat.emissiveIntensity = g.hitFlash > 0.1 ? 1.5 : 0;
      }
    }

    // 2. Sync Aureole Imaturo
    const au = state.aureole;
    aureoleGroup.visible = !state.inRosewoodInterior && au.status !== 'slain';
    if (aureoleGroup.visible) {
      aureoleGroup.position.set(au.x, au.y, au.z);
      aureoleGroup.rotation.y = au.yaw;
      const isBlessed = au.status === 'blessed';
      aureoleGrotesque.visible = !isBlessed;
      aureoleSerene.visible = isBlessed;
      if (isBlessed) {
        aureoleSerene.position.y = Math.sin(time * 2.4) * 0.25;
        aureoleSerene.rotation.y = time * 0.9;
        aureoleLight.intensity = 18 + Math.sin(time * 3.5) * 4;
      } else {
        // Grotesque trembling shudder
        const jitter = au.cowerAmount * 0.08;
        aureoleGrotesque.position.set(
          Math.sin(time * 32) * jitter,
          0,
          Math.cos(time * 28) * jitter,
        );
        aureoleLight.intensity = au.status === 'calming' ? (au.calmProgress / 5.0) * 14 : 0;
      }
    }

    // 3. Sync 5 Nocturnal Predators
    for (const pred of state.predators) {
      const entry = predatorGroups.get(pred.kind);
      if (!entry) continue;
      entry.group.visible = pred.active;
      if (!pred.active) continue;
      entry.group.position.set(pred.x, pred.y, pred.z);
      entry.group.rotation.y = pred.yaw;

      if (pred.kind === 'brincalhao') {
        if (pred.state === 'countdown') {
          // Covering eyes
          entry.arms.rotation.x = -1.35;
          entry.arms.scale.x = 0.48;
        } else if (pred.state === 'hunt') {
          // Wide-open arms charging!
          entry.arms.rotation.x = -0.3;
          entry.arms.scale.x = 1.65;
        } else {
          entry.arms.rotation.x = 0;
          entry.arms.scale.x = 1.0;
        }
      }

      if (pred.kind === 'meathead' && pred.bloodTrailTick - lastBloodTick >= 0.7) {
        lastBloodTick = pred.bloodTrailTick;
        const puddle = bloodPuddles[bloodPuddleIdx % bloodPuddles.length];
        bloodPuddleIdx++;
        puddle.position.set(pred.x, pred.y + 0.08, pred.z);
        puddle.visible = true;
      }
    }

    // Flicker upper corridor lights subtly
    for (let i = 0; i < corridorLights.length; i++) {
      corridorLights[i].intensity = 24.5 + Math.sin(time * 6.5 + i * 2.1) * 3.0;
    }
    marxLanternLight.intensity = 16.5 + Math.sin(time * 5.2) * 2.2;
  };

  const regroundExterior = (sampleGround: (x: number, z: number) => number) => {
    const cy = sampleGround(LIVING_WORLD_CONSTANTS.MARX_CABIN_X, LIVING_WORLD_CONSTANTS.MARX_CABIN_Z);
    marxCabinGroup.position.y = cy;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { root, sync, regroundExterior, dispose };
}
