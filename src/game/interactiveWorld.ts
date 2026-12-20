/**
 * Interactive 3D World Manager (v5.2):
 *  - 3D Anatomical Lock-On Reticle pinned directly to target body zones (Head/Torso/Arms/Legs/Back)
 *  - Ground Collectible Stones + Parabolic Stone Throw [G] + 18-Block (36u) Visible Sound Wave Rings
 *  - Destructible Crates, Barrels & Rotten Fences that shatter into physical splinters & drop Forge Materials
 *  - 90-Second Persistent Ground Decals (Combat Blood Splatters & Wet Mud/Water Footprints)
 *  - Active Ammunition 3D Ballistics [X] (Capsules forged in the Ammo tab)
 *
 * Strictly optimized for 60 FPS Lock: pooled meshes, shared geometries/materials, castShadow=false on ephemeral VFX.
 */
import * as THREE from 'three';
import type { AmmoKey } from '../data/widDatabase';
import { blocksToUnits, type ResolvedAnatomicalZone } from './alcyoneKit';
import { getTerrainHeight } from './combat';
import {
  AMMO_BALLISTICS,
  LOCK_ON_ZONE_SPECS,
  type ForgeMaterials,
} from './mechanicsV52';

export interface InteractiveHitTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface InteractiveStepCallbacks {
  onStoneHitTarget: (targetId: string, hitX: number, hitY: number, hitZ: number) => void;
  onStoneLandSoundWave: (x: number, y: number, z: number, radiusBlocks: number) => void;
  onAmmoHitTarget: (
    targetId: string,
    ammoKey: AmmoKey,
    hitX: number,
    hitY: number,
    hitZ: number,
  ) => void;
  onDestructibleBroken: (
    kind: 'crate' | 'barrel' | 'fence',
    drop: Partial<ForgeMaterials>,
    dropLabel: string,
    x: number,
    y: number,
    z: number,
  ) => void;
}

interface CollectibleStone {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  respawnTimer: number;
}

interface ThrownStone {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

interface SoundWaveRing {
  mesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface DestructibleProp {
  id: string;
  kind: 'crate' | 'barrel' | 'fence';
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  radius: number;
  broken: boolean;
  respawnTimer: number;
}

interface WoodSplinter {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  age: number;
  maxAge: number;
}

interface PersistentDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  kind: 'blood' | 'wet_footprint';
  age: number;
  maxAge: number; // >= 90s persistence!
  baseOpacity: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  ammoKey: AmmoKey;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

const DECAL_PERSISTENCE_SEC = 92.0; // Visible full 90s, fades gently over last 2s
const MAX_PERSISTENT_DECALS = 150;
const SOUND_WAVE_RADIUS_BLOCKS = 18;

export class InteractiveWorldManager {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();

  // Shared geometries & materials
  private readonly stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
  private readonly stoneMat = new THREE.MeshStandardMaterial({
    color: 0x8b867d,
    roughness: 0.9,
    metalness: 0.08,
  });
  private readonly woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e26,
    roughness: 0.88,
    metalness: 0.06,
  });
  private readonly darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3f2a1a,
    roughness: 0.92,
    metalness: 0.05,
  });
  private readonly ironBandMat = new THREE.MeshStandardMaterial({
    color: 0x2c3239,
    roughness: 0.55,
    metalness: 0.72,
  });
  private readonly splinterGeo = new THREE.BoxGeometry(0.52, 0.14, 0.16);
  private readonly waveGeo = new THREE.RingGeometry(0.86, 1.0, 48);
  private readonly decalGeo = new THREE.PlaneGeometry(1.0, 1.0);
  private readonly projGeo = new THREE.CapsuleGeometry(0.11, 0.55, 4, 8);

  // 3D Anatomical Lock-On Reticle
  private readonly reticleGroup = new THREE.Group();
  private readonly reticleOuterMat = new THREE.MeshBasicMaterial({
    color: 0xe8c69e,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  private readonly reticleInnerMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  private reticleOuterRing!: THREE.Mesh;
  private reticleDiamond!: THREE.Mesh;

  // Decal procedural textures
  private readonly bloodTex: THREE.CanvasTexture;
  private readonly footprintTex: THREE.CanvasTexture;

  // Collections
  private readonly groundStones: CollectibleStone[] = [];
  private readonly thrownStones: ThrownStone[] = [];
  private readonly soundWaves: SoundWaveRing[] = [];
  private readonly destructibles: DestructibleProp[] = [];
  private readonly splinters: WoodSplinter[] = [];
  private readonly decals: PersistentDecal[] = [];
  private readonly projectiles: ActiveProjectile[] = [];

  private nextDropCounter = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.name = 'InteractiveWorldV52';
    this.scene.add(this.root);

    this.bloodTex = this.createBloodTexture();
    this.footprintTex = this.createFootprintTexture();

    this.buildLockOnReticle();
    this.spawnTrailStones();
    this.spawnDestructibleProps();
  }

  private createBloodTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 52);
      g.addColorStop(0, 'rgba(92, 4, 11, 0.95)');
      g.addColorStop(0.55, 'rgba(128, 8, 18, 0.78)');
      g.addColorStop(0.85, 'rgba(72, 3, 9, 0.35)');
      g.addColorStop(1, 'rgba(40, 0, 4, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      // Splatter droplets
      const drops = [
        [28, 42, 9],
        [98, 48, 11],
        [45, 98, 8],
        [92, 94, 7],
        [62, 18, 6],
      ];
      ctx.fillStyle = 'rgba(110, 6, 15, 0.85)';
      for (const [x, y, r] of drops) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createFootprintTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 64, 128);
      ctx.fillStyle = 'rgba(26, 20, 15, 0.82)';
      // Boot sole front pad
      ctx.beginPath();
      ctx.ellipse(32, 42, 18, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      // Boot heel
      ctx.beginPath();
      ctx.ellipse(32, 96, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildLockOnReticle(): void {
    const outerGeo = new THREE.RingGeometry(0.58, 0.69, 4);
    this.reticleOuterRing = new THREE.Mesh(outerGeo, this.reticleOuterMat);
    this.reticleOuterRing.renderOrder = 999;

    const innerGeo = new THREE.RingGeometry(0.18, 0.28, 16);
    this.reticleDiamond = new THREE.Mesh(innerGeo, this.reticleInnerMat);
    this.reticleDiamond.renderOrder = 1000;

    this.reticleGroup.add(this.reticleOuterRing);
    this.reticleGroup.add(this.reticleDiamond);
    this.reticleGroup.visible = false;
    this.root.add(this.reticleGroup);
  }

  public updateLockOnReticle(
    visible: boolean,
    targetX: number,
    targetY: number,
    targetZ: number,
    zone: ResolvedAnatomicalZone,
    cameraPos: THREE.Vector3,
    time: number,
  ): void {
    this.reticleGroup.visible = visible;
    if (!visible) return;
    const spec = LOCK_ON_ZONE_SPECS[zone];
    // Offset slightly toward camera so reticle stands cleanly in front of target mesh
    const dx = cameraPos.x - targetX;
    const dz = cameraPos.z - targetZ;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const rightX = -nz;
    const rightZ = nx;

    this.reticleGroup.position.set(
      targetX + nx * 0.95 + rightX * spec.sideOffset,
      targetY + spec.bodyHeightOffset,
      targetZ + nz * 0.95 + rightZ * spec.sideOffset,
    );
    this.reticleGroup.lookAt(cameraPos);
    const pulse = 1.0 + Math.sin(time * 6.5) * 0.1;
    this.reticleGroup.scale.setScalar(pulse);
    this.reticleOuterRing.rotation.z = time * 1.4;
    this.reticleOuterMat.color.set(spec.accentHex);
    this.reticleInnerMat.color.set(zone === 'back' ? '#f43f5e' : spec.accentHex);
  }

  private spawnTrailStones(): void {
    // Ground pebbles along the bridge approach, side ramps, river/lake banks, swamp & manor trail
    const coords: [number, number][] = [
      [-6.5, 68], [5.8, 65], [-9.2, 58], [10.4, 54], [-11.5, 42], [11.0, 38],
      [-8.0, 26], [8.5, 18], [-7.5, -10], [7.2, -24], [-10.0, 82], [9.4, 86],
      [-26, 40], [28, 42], [-42, 55], [44, 52], [-66, 152], [-76, 162],
      [226, 118], [242, 128], [106, 198], [118, 206], [-42, 1244], [-56, 1258],
      [-132, -952], [-148, -968], [536, -138], [556, 670],
    ];
    for (const [x, z] of coords) {
      const y = getTerrainHeight(x, z);
      const mesh = new THREE.Mesh(this.stoneGeo, this.stoneMat);
      mesh.position.set(x, y + 0.18, z);
      mesh.rotation.set(x * 0.3, z * 0.5, (x + z) * 0.2);
      mesh.scale.set(1.15, 0.72, 1.0);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.groundStones.push({ mesh, x, y, z, respawnTimer: 0 });
    }
  }

  private buildCrateMesh(): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 1.75), this.woodMat);
    box.position.y = 0.88;
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);
    const brace1 = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 1.84), this.darkWoodMat);
    brace1.position.y = 0.22;
    const brace2 = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 1.84), this.darkWoodMat);
    brace2.position.y = 1.54;
    g.add(brace1, brace2);
    return g;
  }

  private buildBarrelMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.7, 2.05, 10), this.woodMat);
    body.position.y = 1.02;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.78, 0.16, 10), this.ironBandMat);
    band1.position.y = 0.45;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.78, 0.16, 10), this.ironBandMat);
    band2.position.y = 1.58;
    g.add(band1, band2);
    return g;
  }

  private buildRottenFenceMesh(): THREE.Group {
    const g = new THREE.Group();
    for (const px of [-1.25, 0, 1.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.85, 0.24), this.darkWoodMat);
      post.position.set(px, 0.92, 0);
      post.rotation.z = px * 0.04;
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);
    }
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.14), this.woodMat);
    rail1.position.set(0, 1.38, 0.06);
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.14), this.woodMat);
    rail2.position.set(0, 0.68, 0.06);
    g.add(rail1, rail2);
    return g;
  }

  private spawnDestructibleProps(): void {
    const specs: { kind: 'crate' | 'barrel' | 'fence'; x: number; z: number; rot: number }[] = [
      // Right on the bridge flanks near spawn & training dummy so players can smash them immediately!
      { kind: 'crate', x: -10.8, z: 62.5, rot: 0.2 },
      { kind: 'barrel', x: -12.2, z: 59.8, rot: 0 },
      { kind: 'crate', x: 11.4, z: 60.5, rot: -0.3 },
      { kind: 'barrel', x: 12.6, z: 57.5, rot: 0 },
      { kind: 'fence', x: -12.0, z: 48.0, rot: Math.PI * 0.5 },
      { kind: 'crate', x: 12.2, z: 44.0, rot: 0.5 },
      { kind: 'barrel', x: -11.8, z: 26.0, rot: 0 },
      { kind: 'crate', x: 11.8, z: 16.0, rot: -0.4 },
      { kind: 'fence', x: -11.5, z: -18.0, rot: Math.PI * 0.5 },
      { kind: 'barrel', x: 11.5, z: -36.0, rot: 0 },
      // Ruins, Manor outskirts, Swamp/Lake trail & expanded 3x frontier camps
      { kind: 'crate', x: -28.0, z: 43.0, rot: 0.4 },
      { kind: 'barrel', x: 30.0, z: 41.0, rot: 0 },
      { kind: 'fence', x: 108.0, z: 202.0, rot: 0.3 },
      { kind: 'crate', x: 112.0, z: 196.0, rot: -0.2 },
      { kind: 'barrel', x: -68.0, z: 158.0, rot: 0 },
      { kind: 'crate', x: 232.0, z: 122.0, rot: 0.6 },
      { kind: 'barrel', x: -55.0, z: 1242.0, rot: 0.2 },
      { kind: 'crate', x: -136.0, z: -954.0, rot: -0.3 },
    ];

    specs.forEach((s, idx) => {
      const y = getTerrainHeight(s.x, s.z);
      const group =
        s.kind === 'crate'
          ? this.buildCrateMesh()
          : s.kind === 'barrel'
            ? this.buildBarrelMesh()
            : this.buildRottenFenceMesh();
      group.position.set(s.x, y, s.z);
      group.rotation.y = s.rot;
      this.root.add(group);
      this.destructibles.push({
        id: `destr_${idx}`,
        kind: s.kind,
        group,
        x: s.x,
        y,
        z: s.z,
        radius: s.kind === 'fence' ? 1.85 : 1.45,
        broken: false,
        respawnTimer: 0,
      });
    });
  }

  /** Throws a stone with real parabolic arc [Key G] along the aim vector */
  public throwStone(
    originX: number,
    originY: number,
    originZ: number,
    dirX: number,
    dirY: number,
    dirZ: number,
  ): { pickedFromGround: boolean } {
    // Check if there's a nearby ground stone within 6u to consume/respawn
    let pickedFromGround = false;
    for (const st of this.groundStones) {
      if (st.respawnTimer <= 0 && Math.hypot(st.x - originX, st.z - originZ) < 7.0) {
        st.respawnTimer = 25.0;
        st.mesh.visible = false;
        pickedFromGround = true;
        break;
      }
    }

    const mesh = new THREE.Mesh(this.stoneGeo, this.stoneMat);
    mesh.position.set(originX, originY, originZ);
    mesh.scale.setScalar(1.1);
    this.root.add(mesh);

    const speed = 34.0;
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = Math.max(-0.2, Math.min(0.65, dirY / len + 0.24)); // Natural upward lob arc
    const nz = dirZ / len;

    this.thrownStones.push({
      mesh,
      x: originX,
      y: originY,
      z: originZ,
      vx: nx * speed,
      vy: ny * speed,
      vz: nz * speed,
      age: 0,
    });

    return { pickedFromGround };
  }

  /** Fires an active forged ammo capsule [Key X] along the exact aim vector */
  public fireAmmoProjectile(
    ammoKey: AmmoKey,
    originX: number,
    originY: number,
    originZ: number,
    dirX: number,
    dirY: number,
    dirZ: number,
  ): void {
    const spec = AMMO_BALLISTICS[ammoKey];
    const mat = new THREE.MeshBasicMaterial({
      color: spec.colorHex,
      transparent: true,
      opacity: 0.96,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.position.set(originX, originY, originZ);

    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    const nz = dirZ / len;
    const targetLook = new THREE.Vector3(originX + nx * 5, originY + ny * 5, originZ + nz * 5);
    mesh.lookAt(targetLook);
    mesh.rotateX(Math.PI * 0.5);

    this.root.add(mesh);
    this.projectiles.push({
      mesh,
      ammoKey,
      x: originX,
      y: originY,
      z: originZ,
      vx: nx * spec.speed,
      vy: ny * spec.speed,
      vz: nz * spec.speed,
      age: 0,
      maxAge: 2.2,
    });
  }

  /** Spawns an expanding 18-Block (36.0u radius) acoustic distraction wave ring on the ground */
  public spawnSoundWave(x: number, y: number, z: number, radiusBlocks = SOUND_WAVE_RADIUS_BLOCKS): void {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe8c69e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.waveGeo, ringMat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(x, y + 0.14, z);
    mesh.scale.setScalar(0.5);
    this.root.add(mesh);

    this.soundWaves.push({
      mesh,
      ringMat,
      age: 0,
      maxAge: 1.45,
      maxRadius: blocksToUnits(radiusBlocks),
    });
  }

  /** Spawns a 90-second persistent blood splatter or wet mud/water footprint decal on the terrain */
  public spawnPersistentDecal(
    kind: 'blood' | 'wet_footprint',
    x: number,
    z: number,
    yaw = 0,
    scale = 1.0,
  ): void {
    // Enforce cap cleanly by recycling oldest decal if needed
    if (this.decals.length >= MAX_PERSISTENT_DECALS) {
      const oldest = this.decals.shift();
      if (oldest) {
        this.root.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }

    const baseOpacity = kind === 'blood' ? 0.84 : 0.62;
    const mat = new THREE.MeshBasicMaterial({
      map: kind === 'blood' ? this.bloodTex : this.footprintTex,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    const y = getTerrainHeight(x, z);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.rotation.z = kind === 'blood' ? (x * 1.7 + z) % (Math.PI * 2) : -yaw;
    if (kind === 'blood') {
      const s = (1.35 + ((Math.abs(x * 7 + z * 3) % 10) / 10) * 0.85) * scale;
      mesh.scale.set(s, s, 1);
    } else {
      mesh.scale.set(0.42 * scale, 0.72 * scale, 1);
    }
    mesh.position.set(x, y + 0.055, z);
    this.root.add(mesh);

    this.decals.push({
      mesh,
      mat,
      kind,
      age: 0,
      maxAge: DECAL_PERSISTENCE_SEC,
      baseOpacity,
    });
  }

  /** Checks & shatters any destructible crates/barrels/fences hit by melee attack, roll, or projectile */
  public checkBreakDestructibles(
    centerX: number,
    centerZ: number,
    hitRadius: number,
    cb: InteractiveStepCallbacks,
  ): number {
    let brokenNow = 0;
    for (const d of this.destructibles) {
      if (d.broken) continue;
      const dist = Math.hypot(d.x - centerX, d.z - centerZ);
      if (dist <= hitRadius + d.radius) {
        d.broken = true;
        d.respawnTimer = 45.0;
        d.group.visible = false;
        brokenNow++;

        // Spawn 9 physical flying wooden splinters
        for (let i = 0; i < 9; i++) {
          const sm = new THREE.Mesh(
            this.splinterGeo,
            i % 3 === 0 ? this.darkWoodMat : this.woodMat,
          );
          const ang = (i / 9) * Math.PI * 2 + (d.x % 1);
          sm.position.set(
            d.x + Math.cos(ang) * 0.4,
            d.y + 0.7 + (i % 3) * 0.32,
            d.z + Math.sin(ang) * 0.4,
          );
          sm.rotation.set(i * 0.6, ang, i * 0.4);
          this.root.add(sm);
          const spd = 4.2 + (i % 4) * 1.9;
          this.splinters.push({
            mesh: sm,
            vx: Math.cos(ang) * spd,
            vy: 5.5 + (i % 3) * 2.4,
            vz: Math.sin(ang) * spd,
            rx: (i % 2 === 0 ? 1 : -1) * 7.5,
            ry: 5.2,
            rz: -6.1,
            age: 0,
            maxAge: 2.1,
          });
        }

        // Deterministic Forge Material drop rotation
        const cycle = this.nextDropCounter++ % 3;
        const drop: Partial<ForgeMaterials> =
          cycle === 0
            ? { lascaFerro: 2, chumbo: 1 }
            : cycle === 1
              ? { chumbo: 2, polvora: 1 }
              : { polvora: 2, lascaFerro: 1 };
        const dropLabel =
          cycle === 0
            ? '+2 Lasca de Ferro, +1 Chumbo'
            : cycle === 1
              ? '+2 Chumbo, +1 Pólvora'
              : '+2 Pólvora, +1 Lasca de Ferro';
        cb.onDestructibleBroken(d.kind, drop, dropLabel, d.x, d.y + 1.2, d.z);
      }
    }
    return brokenNow;
  }

  public getPersistentDecalCount(): number {
    return this.decals.length;
  }

  public update(dt: number, targets: readonly InteractiveHitTarget[], cb: InteractiveStepCallbacks): void {
    // 1. Respawn ground stones & destructibles over time
    for (const st of this.groundStones) {
      if (st.respawnTimer > 0) {
        st.respawnTimer -= dt;
        if (st.respawnTimer <= 0) st.mesh.visible = true;
      }
    }
    for (const d of this.destructibles) {
      if (d.broken && d.respawnTimer > 0) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.broken = false;
          d.group.visible = true;
        }
      }
    }

    // 2. Step parabolic thrown stones
    for (let i = this.thrownStones.length - 1; i >= 0; i--) {
      const s = this.thrownStones[i];
      s.age += dt;
      s.vy -= 36.0 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);
      s.mesh.rotation.x += dt * 11;
      s.mesh.rotation.y += dt * 8;

      let removed = false;
      // Check direct target hit in flight (awards Shooter XP!)
      for (const t of targets) {
        const horiz = Math.hypot(s.x - t.x, s.z - t.z);
        if (horiz <= t.radius + 0.55 && s.y >= t.y && s.y <= t.y + t.height + 0.4) {
          cb.onStoneHitTarget(t.id, s.x, s.y, s.z);
          this.spawnSoundWave(t.x, t.y, t.z, 10);
          this.root.remove(s.mesh);
          this.thrownStones.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (removed) continue;

      // Ground impact -> 18-Block (36u) visible acoustic distraction ring!
      const gy = getTerrainHeight(s.x, s.z);
      if (s.y <= gy + 0.16 || s.age > 3.5) {
        this.spawnSoundWave(s.x, gy, s.z, SOUND_WAVE_RADIUS_BLOCKS);
        cb.onStoneLandSoundWave(s.x, gy, s.z, SOUND_WAVE_RADIUS_BLOCKS);
        this.root.remove(s.mesh);
        this.thrownStones.splice(i, 1);
      }
    }

    // 3. Step active ammo projectiles [Key X]
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);

      let hit = false;
      for (const t of targets) {
        const horiz = Math.hypot(pr.x - t.x, pr.z - t.z);
        if (horiz <= t.radius + 0.65 && pr.y >= t.y - 0.3 && pr.y <= t.y + t.height + 0.6) {
          cb.onAmmoHitTarget(t.id, pr.ammoKey, pr.x, pr.y, pr.z);
          hit = true;
          break;
        }
      }

      if (!hit) {
        const broke = this.checkBreakDestructibles(pr.x, pr.z, 0.9, cb);
        if (broke > 0) hit = true;
      }

      const gy = getTerrainHeight(pr.x, pr.z);
      if (hit || pr.y <= gy + 0.1 || pr.age >= pr.maxAge) {
        this.root.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // 4. Step expanding 18-Block acoustic sound wave rings
    for (let i = this.soundWaves.length - 1; i >= 0; i--) {
      const w = this.soundWaves[i];
      w.age += dt;
      const t = Math.min(1, w.age / w.maxAge);
      const r = 0.8 + t * w.maxRadius;
      w.mesh.scale.setScalar(r);
      w.ringMat.opacity = (1 - t) * 0.68;
      if (w.age >= w.maxAge) {
        this.root.remove(w.mesh);
        w.ringMat.dispose();
        this.soundWaves.splice(i, 1);
      }
    }

    // 5. Step shattering wood splinters
    for (let i = this.splinters.length - 1; i >= 0; i--) {
      const sp = this.splinters[i];
      sp.age += dt;
      sp.vy -= 28.0 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.mesh.rotation.x += sp.rx * dt;
      sp.mesh.rotation.y += sp.ry * dt;
      sp.mesh.rotation.z += sp.rz * dt;
      const gy = getTerrainHeight(sp.mesh.position.x, sp.mesh.position.z);
      if (sp.mesh.position.y < gy + 0.1) {
        sp.mesh.position.y = gy + 0.1;
        sp.vy *= -0.32;
        sp.vx *= 0.68;
        sp.vz *= 0.68;
      }
      if (sp.age >= sp.maxAge) {
        this.root.remove(sp.mesh);
        this.splinters.splice(i, 1);
      }
    }

    // 6. Step 90-second persistent blood & wet mud/water footprint decals
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const dec = this.decals[i];
      dec.age += dt;
      // Full opacity for 90 full seconds, gentle fade-out during the final 2 seconds!
      if (dec.age > 90.0) {
        const fadeT = Math.max(0, 1 - (dec.age - 90.0) / Math.max(0.1, dec.maxAge - 90.0));
        dec.mat.opacity = dec.baseOpacity * fadeT;
      }
      if (dec.age >= dec.maxAge) {
        this.root.remove(dec.mesh);
        dec.mat.dispose();
        this.decals.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.stoneGeo.dispose();
    this.stoneMat.dispose();
    this.woodMat.dispose();
    this.darkWoodMat.dispose();
    this.ironBandMat.dispose();
    this.splinterGeo.dispose();
    this.waveGeo.dispose();
    this.decalGeo.dispose();
    this.projGeo.dispose();
    this.reticleOuterMat.dispose();
    this.reticleInnerMat.dispose();
    this.bloodTex.dispose();
    this.footprintTex.dispose();
    for (const d of this.decals) d.mat.dispose();
    for (const w of this.soundWaves) w.ringMat.dispose();
    for (const p of this.projectiles) (p.mesh.material as THREE.Material).dispose();
  }
}
