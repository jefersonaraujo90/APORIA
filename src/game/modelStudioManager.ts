import * as THREE from 'three';
import { getTerrainHeight, WORLD_CONSTANTS } from './combat';
import {
  applyGlbArmDrop,
  applyGlbTransform,
  clampArmDropDeg,
  clampGlbScale,
  cloneLoadedGlbInstance,
  computeFrontSpawnPosition,
  crossFadeGlbClip,
  degToRad,
  getSocketPreset,
  loadGlbFromFile,
  normalizeRotationDeg,
  normalizeRotationDeg360,
  type AttachedAccessoryInfo,
  type AttachSocketId,
  type ExtraEnemyInfo,
  type ImportedGlbInfo,
  type LoadedGlbInstance,
  type WorldPropInfo,
} from './glbImporter';
import type { SamiraRig } from './samiraModel';
import type { SunavestaWorld } from './sunavestaWorld';
import type { InteractiveHitTarget } from './interactiveWorld';
import type { SavedPlacedProp } from './mechanicsV52';

export interface PropBrushState {
  active: boolean;
  sourcePropId: string | null;
  fileName: string;
  scale: number;
  rotationDeg: number;
}

/** Pure helper: rotates Click-to-Place Ghost Mesh by ±15° per mouse wheel notch */
export function stepPropBrushRotation(currentDeg: number, deltaY: number): number {
  const step = deltaY >= 0 ? 15 : -15;
  return normalizeRotationDeg360(currentDeg + step);
}

/** Pure helper: scales Click-to-Place Ghost Mesh by ±0.1x (clamped 0.2..4.0) on Shift+Scroll */
export function stepPropBrushScale(currentScale: number, deltaY: number): number {
  const delta = deltaY > 0 ? -0.1 : 0.1;
  return clampGlbScale(currentScale + delta);
}

export interface ModelStudioSnapshot {
  characters: ImportedGlbInfo[];
  activeCharacterId: string | null; // null = default Samira/Alcyone
  accessories: AttachedAccessoryInfo[];
  selectedAccessoryId: string | null;
  props: WorldPropInfo[];
  selectedPropId: string | null;
  propBrush: PropBrushState;
  enemies: ImportedGlbInfo[];
  activeEnemyId: string | null; // null = default Training Dummy
  extraEnemies: ExtraEnemyInfo[];
}

interface PlacedPropRuntime {
  info: WorldPropInfo;
  instance: LoadedGlbInstance;
  rootGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
}

interface ExtraEnemyRuntime {
  info: ExtraEnemyInfo;
  instance: LoadedGlbInstance;
  rootGroup: THREE.Group;
  pivotGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  hitFlash: number;
  tiltX: number;
  tiltZ: number;
  velTiltX: number;
  velTiltZ: number;
}

const _pickNdc = new THREE.Vector2();
const _pickRaycaster = new THREE.Raycaster();

export class ModelStudioManager {
  private scene: THREE.Scene;
  private samiraRig: SamiraRig;
  private worldVisuals: SunavestaWorld;
  private contactShadowTex: THREE.CanvasTexture;
  private maxAnisotropy: number;

  // Mode 1: Quick-switch Character Library
  private characterLibrary = new Map<string, { instance: LoadedGlbInstance; info: ImportedGlbInfo }>();
  private activeCharacterId: string | null = null;

  // Mode 2: Body-attached Accessories (runtime owned by samiraRig, UI state mirrored here)
  private selectedAccessoryId: string | null = null;

  // Mode 3: Placed World Props / Objects / NPCs
  private placedProps = new Map<string, PlacedPropRuntime>();
  private selectedPropId: string | null = null;
  private selectionRing: THREE.Mesh;
  private selectionRingGeo: THREE.RingGeometry;
  private selectionRingMat: THREE.MeshBasicMaterial;
  private sharedShadowGeo: THREE.PlaneGeometry;
  private sharedShadowMat: THREE.MeshBasicMaterial;

  // Mode 4: Enemy Library (main target swap) + Extra Ganki Combat Targets
  private enemyLibrary = new Map<string, { instance: LoadedGlbInstance; info: ImportedGlbInfo }>();
  private activeEnemyId: string | null = null;
  private extraEnemies = new Map<string, ExtraEnemyRuntime>();

  // v5.3 Click-to-Place Raycaster Prop Brush (Ghost Mesh preview)
  private propBrush: PropBrushState = {
    active: false,
    sourcePropId: null,
    fileName: '',
    scale: 1.0,
    rotationDeg: 0,
  };
  private ghostRoot: THREE.Group | null = null;
  private ghostInstance: LoadedGlbInstance | null = null;
  private ghostRing: THREE.Mesh;
  private ghostRingGeo: THREE.RingGeometry;
  private ghostRingMat: THREE.MeshBasicMaterial;
  private ghostHoverValid = false;
  private ghostX = 0;
  private ghostZ = 0;

  private disposed = false;

  constructor(
    scene: THREE.Scene,
    samiraRig: SamiraRig,
    worldVisuals: SunavestaWorld,
    contactShadowTex: THREE.CanvasTexture,
    maxAnisotropy: number,
  ) {
    this.scene = scene;
    this.samiraRig = samiraRig;
    this.worldVisuals = worldVisuals;
    this.contactShadowTex = contactShadowTex;
    this.maxAnisotropy = maxAnisotropy;

    this.selectionRingGeo = new THREE.RingGeometry(1.45, 1.78, 36);
    this.selectionRingMat = new THREE.MeshBasicMaterial({
      color: 0xcea17a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(this.selectionRingGeo, this.selectionRingMat);
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.sharedShadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
    this.sharedShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    });

    this.ghostRingGeo = new THREE.RingGeometry(1.55, 1.92, 40);
    this.ghostRingMat = new THREE.MeshBasicMaterial({
      color: 0x6ce39a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.ghostRing = new THREE.Mesh(this.ghostRingGeo, this.ghostRingMat);
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.ghostRing.visible = false;
    this.scene.add(this.ghostRing);
  }

  public getSnapshot(): ModelStudioSnapshot {
    return {
      characters: Array.from(this.characterLibrary.values()).map((e) => ({ ...e.info })),
      activeCharacterId: this.activeCharacterId,
      accessories: this.samiraRig.accessories.map((a) => ({ ...a.info })),
      selectedAccessoryId: this.selectedAccessoryId,
      props: Array.from(this.placedProps.values()).map((p) => ({ ...p.info })),
      selectedPropId: this.selectedPropId,
      propBrush: { ...this.propBrush },
      enemies: Array.from(this.enemyLibrary.values()).map((e) => ({ ...e.info })),
      activeEnemyId: this.activeEnemyId,
      extraEnemies: Array.from(this.extraEnemies.values()).map((e) => ({ ...e.info })),
    };
  }

  // =========================================================================
  // MODE 1: PLAYABLE CHARACTER LIBRARY (MULTI-FILE + 1-CLICK SWITCH)
  // =========================================================================
  public async importCharacters(files: File[]): Promise<ImportedGlbInfo[]> {
    const loaded: ImportedGlbInfo[] = [];
    for (const file of files) {
      const { instance, info } = await loadGlbFromFile(
        file,
        this.maxAnisotropy,
        WORLD_CONSTANTS.CHARACTER_HEIGHT,
        'char',
      );
      if (this.disposed) {
        instance.dispose();
        return loaded;
      }
      this.characterLibrary.set(info.id, { instance, info });
      loaded.push(info);
    }
    if (loaded.length > 0) {
      this.selectCharacter(loaded[loaded.length - 1].id);
    }
    return loaded;
  }

  public selectCharacter(id: string | null): ImportedGlbInfo | null {
    if (id === null) {
      this.activeCharacterId = null;
      this.samiraRig.setCustomGlb(null, false);
      if (typeof document !== 'undefined') delete document.body.dataset.playerGlb;
      return null;
    }
    const entry = this.characterLibrary.get(id);
    if (!entry) return null;
    this.activeCharacterId = id;
    this.samiraRig.setCustomGlb(entry.instance, false);
    if (typeof document !== 'undefined') {
      document.body.dataset.playerGlb = entry.info.fileName;
    }
    return { ...entry.info };
  }

  public updateCharacterTransform(id: string, scaleMultiplier: number, rotationDeg: number): void {
    const entry = this.characterLibrary.get(id);
    if (!entry) return;
    const s = clampGlbScale(scaleMultiplier);
    const r = normalizeRotationDeg(rotationDeg);
    applyGlbTransform(entry.instance, s, r);
    entry.info.scaleMultiplier = s;
    entry.info.rotationDeg = r;
    entry.info.heightUnits = Number((WORLD_CONSTANTS.CHARACTER_HEIGHT * s).toFixed(2));
  }

  public updateCharacterArmDrop(id: string, armDropDeg: number): void {
    const entry = this.characterLibrary.get(id);
    if (!entry) return;
    const clamped = clampArmDropDeg(armDropDeg);
    applyGlbArmDrop(entry.instance, clamped);
    entry.info.armDropDeg = clamped;
  }

  public selectCharacterClip(id: string, clipName: string): void {
    const entry = this.characterLibrary.get(id);
    if (!entry) return;
    entry.instance.selectedClip = clipName;
    entry.info.selectedClip = clipName;
    entry.info.activeClipLabel =
      clipName === 'auto'
        ? 'Auto (WASD)'
        : clipName === 'procedural'
          ? 'Esqueleto Procedural'
          : clipName;
    if (clipName !== 'auto' && clipName !== 'procedural' && entry.instance.mixer) {
      crossFadeGlbClip(entry.instance, clipName, 0.2);
    }
  }

  public removeCharacter(id: string): void {
    const entry = this.characterLibrary.get(id);
    if (!entry) return;
    if (this.activeCharacterId === id) {
      this.samiraRig.setCustomGlb(null, false);
      this.activeCharacterId = null;
      if (typeof document !== 'undefined') delete document.body.dataset.playerGlb;
    }
    entry.instance.dispose();
    this.characterLibrary.delete(id);
  }

  // =========================================================================
  // MODE 2: BODY-ATTACHED CLOTHES / WEAPONS / ACCESSORIES (5 SOCKETS)
  // =========================================================================
  public async importAccessories(
    files: File[],
    socket: AttachSocketId,
  ): Promise<AttachedAccessoryInfo[]> {
    const preset = getSocketPreset(socket);
    const added: AttachedAccessoryInfo[] = [];
    for (const file of files) {
      const { instance, info } = await loadGlbFromFile(
        file,
        this.maxAnisotropy,
        preset.defaultTargetHeight,
        'acc',
      );
      if (this.disposed) {
        instance.dispose();
        return added;
      }
      const accInfo: AttachedAccessoryInfo = {
        id: info.id,
        fileName: file.name,
        socket,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
        offsetZ: 0,
        rotationDeg: 0,
      };
      this.samiraRig.attachAccessory(instance, accInfo);
      this.selectedAccessoryId = accInfo.id;
      added.push(accInfo);
    }
    return added;
  }

  public selectAccessory(id: string | null): void {
    this.selectedAccessoryId = id;
  }

  public updateAccessory(id: string, patch: Partial<AttachedAccessoryInfo>): void {
    this.samiraRig.updateAccessory(id, patch);
  }

  public removeAccessory(id: string): void {
    this.samiraRig.removeAccessory(id);
    if (this.selectedAccessoryId === id) {
      const remaining = this.samiraRig.accessories;
      this.selectedAccessoryId = remaining.length > 0 ? remaining[remaining.length - 1].info.id : null;
    }
  }

  // =========================================================================
  // MODE 3: WORLD PROPS / OBJECTS / NPCS (SPAWN 3u AHEAD, RAYCAST PICK, DUPLICATE)
  // =========================================================================
  private attachPlacedPropRuntime(
    instance: LoadedGlbInstance,
    x: number,
    z: number,
    scale: number,
    rotationDeg: number,
  ): PlacedPropRuntime {
    const y = getTerrainHeight(x, z);
    const rootGroup = new THREE.Group();
    rootGroup.name = `WorldProp_${instance.id}`;
    rootGroup.position.set(x, y, z);

    const s = clampGlbScale(scale);
    const r = normalizeRotationDeg360(rotationDeg);
    applyGlbTransform(instance, s, r);
    rootGroup.add(instance.pivotGroup);

    // Tag all descendant meshes for instant Raycaster click-to-select
    instance.pivotGroup.traverse((child) => {
      child.userData.worldPropId = instance.id;
    });

    const shadowMesh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.05;
    shadowMesh.scale.setScalar(Math.min(3.5, Math.max(0.5, s)));
    rootGroup.add(shadowMesh);

    this.scene.add(rootGroup);

    const info: WorldPropInfo = {
      id: instance.id,
      fileName: instance.fileName,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      z: Number(z.toFixed(2)),
      scale: s,
      rotationDeg: r,
      hasRig: instance.clips.length > 0,
      animations: instance.clipNames,
      selectedClip: instance.clips.length > 0 ? instance.activeClipName : 'auto',
      heightUnits: Number((instance.targetHeight * s).toFixed(2)),
    };

    const runtime: PlacedPropRuntime = { info, instance, rootGroup, shadowMesh };
    this.placedProps.set(info.id, runtime);
    this.selectedPropId = info.id;
    this.syncSelectionRing();
    if (typeof document !== 'undefined') {
      document.body.dataset.worldPropCount = String(this.placedProps.size);
    }
    return runtime;
  }

  public async importWorldProps(
    files: File[],
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ): Promise<WorldPropInfo[]> {
    const added: WorldPropInfo[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const { instance } = await loadGlbFromFile(
        file,
        this.maxAnisotropy,
        3.6, // Natural prop/NPC base scale (3.6u, adjustable 0.2x-4.0x)
        'prop',
      );
      if (this.disposed) {
        instance.dispose();
        return added;
      }
      const spawn = computeFrontSpawnPosition(playerX, playerZ, playerYaw, 3.0, i);
      const runtime = this.attachPlacedPropRuntime(
        instance,
        spawn.x,
        spawn.z,
        1.0,
        spawn.facingYawDeg,
      );
      added.push({ ...runtime.info });
    }
    return added;
  }

  public pickWorldProp(
    e: PointerEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
  ): WorldPropInfo | null {
    if (this.placedProps.size === 0) return null;
    const rect = canvas.getBoundingClientRect();
    _pickNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pickNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _pickRaycaster.setFromCamera(_pickNdc, camera);
    const roots: THREE.Object3D[] = [];
    this.placedProps.forEach((p) => roots.push(p.instance.pivotGroup));

    const hits = _pickRaycaster.intersectObjects(roots, true);
    if (hits.length === 0) return null;

    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      const propId = obj.userData?.worldPropId as string | undefined;
      if (propId && this.placedProps.has(propId)) {
        this.selectedPropId = propId;
        this.syncSelectionRing();
        return { ...this.placedProps.get(propId)!.info };
      }
      obj = obj.parent;
    }
    return null;
  }

  public selectWorldProp(id: string | null): void {
    this.selectedPropId = id && this.placedProps.has(id) ? id : null;
    this.syncSelectionRing();
  }

  public updateWorldProp(
    id: string,
    patch: { x?: number; z?: number; dx?: number; dz?: number; scale?: number; rotationDeg?: number },
  ): void {
    const prop = this.placedProps.get(id);
    if (!prop) return;

    const nx = patch.x !== undefined ? patch.x : prop.info.x + (patch.dx ?? 0);
    const nz = patch.z !== undefined ? patch.z : prop.info.z + (patch.dz ?? 0);
    const clampedX = Math.max(-3500, Math.min(3500, nx));
    const clampedZ = Math.max(-3500, Math.min(3500, nz));
    const ny = getTerrainHeight(clampedX, clampedZ);

    const s = patch.scale !== undefined ? clampGlbScale(patch.scale) : prop.info.scale;
    const r =
      patch.rotationDeg !== undefined
        ? normalizeRotationDeg360(patch.rotationDeg)
        : prop.info.rotationDeg;

    prop.info.x = Number(clampedX.toFixed(2));
    prop.info.y = Number(ny.toFixed(2));
    prop.info.z = Number(clampedZ.toFixed(2));
    prop.info.scale = s;
    prop.info.rotationDeg = r;
    prop.info.heightUnits = Number((prop.instance.targetHeight * s).toFixed(2));

    prop.rootGroup.position.set(clampedX, ny, clampedZ);
    applyGlbTransform(prop.instance, s, r);
    prop.shadowMesh.scale.setScalar(Math.min(3.5, Math.max(0.5, s)));
    this.syncSelectionRing();
  }

  public bringPropInFront(id: string, playerX: number, playerZ: number, playerYaw: number): void {
    const spawn = computeFrontSpawnPosition(playerX, playerZ, playerYaw, 3.0, 0);
    this.updateWorldProp(id, { x: spawn.x, z: spawn.z });
  }

  public duplicateWorldProp(id: string): WorldPropInfo | null {
    const src = this.placedProps.get(id);
    if (!src) return null;
    const cloned = cloneLoadedGlbInstance(src.instance, this.maxAnisotropy, 'prop');
    const offset = 2.6 * Math.max(0.7, Math.min(2.0, src.info.scale));
    const runtime = this.attachPlacedPropRuntime(
      cloned,
      src.info.x + offset,
      src.info.z,
      src.info.scale,
      src.info.rotationDeg,
    );
    return { ...runtime.info };
  }

  public selectWorldPropClip(id: string, clipName: string): void {
    const prop = this.placedProps.get(id);
    if (!prop || !prop.instance.mixer) return;
    prop.instance.selectedClip = clipName;
    prop.info.selectedClip = clipName;
    if (clipName !== 'auto') {
      crossFadeGlbClip(prop.instance, clipName, 0.2);
    }
  }

  public removeWorldProp(id: string): void {
    const prop = this.placedProps.get(id);
    if (!prop) return;
    if (this.propBrush.active && this.propBrush.sourcePropId === id) {
      this.stopPropBrush();
    }
    this.scene.remove(prop.rootGroup);
    prop.instance.dispose();
    this.placedProps.delete(id);
    if (this.selectedPropId === id) {
      const keys = Array.from(this.placedProps.keys());
      this.selectedPropId = keys.length > 0 ? keys[keys.length - 1] : null;
    }
    this.syncSelectionRing();
    if (typeof document !== 'undefined') {
      document.body.dataset.worldPropCount = String(this.placedProps.size);
    }
  }

  // =========================================================================
  // v5.3 CLICK-TO-PLACE MOUSE PROP BRUSH (GHOST MESH + SCROLL ROTATE/SCALE)
  // =========================================================================
  public isPropBrushActive(): boolean {
    return this.propBrush.active;
  }

  public startPropBrush(propId: string): boolean {
    const src = this.placedProps.get(propId);
    if (!src) return false;
    this.stopPropBrush();

    const ghostInst = cloneLoadedGlbInstance(src.instance, this.maxAnisotropy, 'ghost');
    // Apply translucent emerald/gold Ghost Mesh styling without mutating shared source materials
    ghostInst.pivotGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh && !(child as THREE.SkinnedMesh).isSkinnedMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      const ghostMat = new THREE.MeshStandardMaterial({
        color: 0x7ef2a6,
        emissive: 0x265c3a,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        roughness: 0.45,
        metalness: 0.1,
      });
      mesh.material = ghostMat;
    });

    const ghostRoot = new THREE.Group();
    ghostRoot.name = 'PropBrushGhostRoot';
    ghostRoot.visible = false;
    applyGlbTransform(ghostInst, src.info.scale, src.info.rotationDeg);
    ghostRoot.add(ghostInst.pivotGroup);
    this.scene.add(ghostRoot);

    this.ghostInstance = ghostInst;
    this.ghostRoot = ghostRoot;
    this.ghostHoverValid = false;
    this.propBrush = {
      active: true,
      sourcePropId: propId,
      fileName: src.info.fileName,
      scale: src.info.scale,
      rotationDeg: src.info.rotationDeg,
    };
    this.ghostRing.visible = false;
    return true;
  }

  public stopPropBrush(): void {
    if (this.ghostRoot) {
      this.ghostRoot.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      this.scene.remove(this.ghostRoot);
      this.ghostRoot = null;
    }
    if (this.ghostInstance) {
      this.ghostInstance.dispose();
      this.ghostInstance = null;
    }
    this.ghostRing.visible = false;
    this.ghostHoverValid = false;
    this.propBrush = {
      active: false,
      sourcePropId: null,
      fileName: '',
      scale: 1.0,
      rotationDeg: 0,
    };
  }

  public updatePropBrushHover(x: number, z: number): void {
    if (!this.propBrush.active || !this.ghostRoot) return;
    const cx = Math.max(-3500, Math.min(3500, x));
    const cz = Math.max(-3500, Math.min(3500, z));
    const cy = getTerrainHeight(cx, cz);
    this.ghostX = cx;
    this.ghostZ = cz;
    this.ghostHoverValid = true;
    this.ghostRoot.visible = true;
    this.ghostRoot.position.set(cx, cy, cz);
    this.ghostRing.visible = true;
    this.ghostRing.position.set(cx, cy + 0.1, cz);
    this.ghostRing.scale.setScalar(Math.max(0.6, Math.min(3.8, this.propBrush.scale)));
  }

  public hidePropBrushHover(): void {
    this.ghostHoverValid = false;
    if (this.ghostRoot) this.ghostRoot.visible = false;
    this.ghostRing.visible = false;
  }

  public rotatePropBrush(deltaY: number): number {
    if (!this.propBrush.active || !this.ghostInstance) return this.propBrush.rotationDeg;
    const nextDeg = stepPropBrushRotation(this.propBrush.rotationDeg, deltaY);
    this.propBrush.rotationDeg = nextDeg;
    applyGlbTransform(this.ghostInstance, this.propBrush.scale, nextDeg);
    return nextDeg;
  }

  public scalePropBrush(deltaY: number): number {
    if (!this.propBrush.active || !this.ghostInstance) return this.propBrush.scale;
    const nextScale = stepPropBrushScale(this.propBrush.scale, deltaY);
    this.propBrush.scale = nextScale;
    applyGlbTransform(this.ghostInstance, nextScale, this.propBrush.rotationDeg);
    this.ghostRing.scale.setScalar(Math.max(0.6, Math.min(3.8, nextScale)));
    return nextScale;
  }

  public stampPropBrush(): WorldPropInfo | null {
    if (!this.propBrush.active || !this.ghostHoverValid || !this.propBrush.sourcePropId) return null;
    const src = this.placedProps.get(this.propBrush.sourcePropId);
    if (!src) return null;
    const cloned = cloneLoadedGlbInstance(src.instance, this.maxAnisotropy, 'prop');
    const runtime = this.attachPlacedPropRuntime(
      cloned,
      this.ghostX,
      this.ghostZ,
      this.propBrush.scale,
      this.propBrush.rotationDeg,
    );
    return { ...runtime.info };
  }

  public removeWorldPropAtPointer(
    e: PointerEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
  ): WorldPropInfo | null {
    if (this.placedProps.size === 0) return null;
    const rect = canvas.getBoundingClientRect();
    _pickNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pickNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _pickRaycaster.setFromCamera(_pickNdc, camera);
    const roots: THREE.Object3D[] = [];
    this.placedProps.forEach((p) => roots.push(p.instance.pivotGroup));
    const hits = _pickRaycaster.intersectObjects(roots, true);
    if (hits.length === 0) return null;

    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      const propId = obj.userData?.worldPropId as string | undefined;
      if (propId && this.placedProps.has(propId)) {
        const removedInfo = { ...this.placedProps.get(propId)!.info };
        // If user deletes the active source prop while brushing, stop brush safely
        this.removeWorldProp(propId);
        return removedInfo;
      }
      obj = obj.parent;
    }
    return null;
  }

  private syncSelectionRing(): void {
    if (!this.selectedPropId) {
      this.selectionRing.visible = false;
      return;
    }
    const prop = this.placedProps.get(this.selectedPropId);
    if (!prop) {
      this.selectionRing.visible = false;
      return;
    }
    this.selectionRing.visible = true;
    this.selectionRing.position.set(prop.info.x, prop.info.y + 0.08, prop.info.z);
    this.selectionRing.scale.setScalar(Math.max(0.65, Math.min(3.5, prop.info.scale)));
  }

  // =========================================================================
  // MODE 4: COMBAT ENEMIES / GANKI (REPLACE MAIN TARGET OR SPAWN EXTRA TARGETS)
  // =========================================================================
  public async importEnemies(
    files: File[],
    mode: 'replace_main' | 'spawn_extra',
    playerX: number,
    playerZ: number,
    playerYaw: number,
    maxHp: number = 1200,
  ): Promise<ImportedGlbInfo[]> {
    const loaded: ImportedGlbInfo[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const { instance, info } = await loadGlbFromFile(
        file,
        this.maxAnisotropy,
        WORLD_CONSTANTS.CHARACTER_HEIGHT,
        'enemy',
      );
      if (this.disposed) {
        instance.dispose();
        return loaded;
      }

      if (mode === 'spawn_extra' || (mode === 'replace_main' && i > 0)) {
        const spawn = computeFrontSpawnPosition(playerX, playerZ, playerYaw, 5.5, i);
        this.spawnExtraEnemyFromInstance(instance, spawn.x, spawn.z, spawn.facingYawDeg, maxHp);
        loaded.push(info);
      } else {
        this.enemyLibrary.set(info.id, { instance, info });
        this.selectMainEnemy(info.id);
        loaded.push(info);
      }
    }
    return loaded;
  }

  public selectMainEnemy(id: string | null): ImportedGlbInfo | null {
    if (id === null) {
      this.activeEnemyId = null;
      this.worldVisuals.setCustomEnemyGlb(null, false);
      if (typeof document !== 'undefined') delete document.body.dataset.enemyGlb;
      return null;
    }
    const entry = this.enemyLibrary.get(id);
    if (!entry) return null;
    this.activeEnemyId = id;
    this.worldVisuals.setCustomEnemyGlb(entry.instance, false);
    if (typeof document !== 'undefined') {
      document.body.dataset.enemyGlb = entry.info.fileName;
    }
    return { ...entry.info };
  }

  public updateMainEnemyTransform(id: string, scaleMultiplier: number, rotationDeg: number): void {
    const entry = this.enemyLibrary.get(id);
    if (!entry) return;
    const s = clampGlbScale(scaleMultiplier);
    const r = normalizeRotationDeg(rotationDeg);
    applyGlbTransform(entry.instance, s, r);
    entry.info.scaleMultiplier = s;
    entry.info.rotationDeg = r;
    entry.info.heightUnits = Number((WORLD_CONSTANTS.CHARACTER_HEIGHT * s).toFixed(2));
    if (this.activeEnemyId === id) {
      this.worldVisuals.updateCustomEnemyTransform(s, r);
    }
  }

  public updateMainEnemyArmDrop(id: string, armDropDeg: number): void {
    const entry = this.enemyLibrary.get(id);
    if (!entry) return;
    const clamped = clampArmDropDeg(armDropDeg);
    applyGlbArmDrop(entry.instance, clamped);
    entry.info.armDropDeg = clamped;
  }

  public selectMainEnemyClip(id: string, clipName: string): void {
    const entry = this.enemyLibrary.get(id);
    if (!entry) return;
    entry.instance.selectedClip = clipName;
    entry.info.selectedClip = clipName;
    entry.info.activeClipLabel = clipName === 'auto' ? 'Auto' : clipName;
    if (this.activeEnemyId === id) {
      this.worldVisuals.setCustomEnemySelectedClip(clipName);
    }
  }

  public duplicateMainEnemyAsExtra(
    id: string,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    maxHp: number = 1200,
  ): ExtraEnemyInfo | null {
    const entry = this.enemyLibrary.get(id);
    if (!entry) return null;
    const cloned = cloneLoadedGlbInstance(entry.instance, this.maxAnisotropy, 'ganki');
    const spawn = computeFrontSpawnPosition(
      playerX,
      playerZ,
      playerYaw,
      5.2,
      this.extraEnemies.size,
    );
    return this.spawnExtraEnemyFromInstance(cloned, spawn.x, spawn.z, spawn.facingYawDeg, maxHp);
  }

  private spawnExtraEnemyFromInstance(
    instance: LoadedGlbInstance,
    x: number,
    z: number,
    rotationDeg: number,
    maxHp: number,
  ): ExtraEnemyInfo {
    const y = getTerrainHeight(x, z);
    const rootGroup = new THREE.Group();
    rootGroup.name = `ExtraGanki_${instance.id}`;
    rootGroup.position.set(x, y, z);

    const pivotGroup = new THREE.Group();
    applyGlbTransform(instance, instance.scaleMultiplier, rotationDeg);
    pivotGroup.add(instance.pivotGroup);
    rootGroup.add(pivotGroup);

    const shadowMesh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.05;
    shadowMesh.scale.setScalar(Math.min(3.0, Math.max(0.6, instance.scaleMultiplier)));
    rootGroup.add(shadowMesh);

    this.scene.add(rootGroup);

    const info: ExtraEnemyInfo = {
      id: instance.id,
      fileName: instance.fileName,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      z: Number(z.toFixed(2)),
      hp: maxHp,
      maxHp,
      scale: instance.scaleMultiplier,
      rotationDeg: normalizeRotationDeg360(rotationDeg),
      hasRig: instance.clips.length > 0,
      hasSkeleton: instance.hasSkeleton,
      boneCount: instance.skeletonRig.boneCount,
      armDropDeg: instance.armDropDeg,
      animations: instance.clipNames,
      selectedClip: instance.clips.length > 0 ? instance.activeClipName : 'auto',
    };

    this.extraEnemies.set(info.id, {
      info,
      instance,
      rootGroup,
      pivotGroup,
      shadowMesh,
      hitFlash: 0,
      tiltX: 0,
      tiltZ: 0,
      velTiltX: 0,
      velTiltZ: 0,
    });
    if (typeof document !== 'undefined') {
      document.body.dataset.extraEnemyCount = String(this.extraEnemies.size);
    }
    return { ...info };
  }

  public removeExtraEnemy(id: string): void {
    const enemy = this.extraEnemies.get(id);
    if (!enemy) return;
    this.scene.remove(enemy.rootGroup);
    enemy.instance.dispose();
    this.extraEnemies.delete(id);
    if (typeof document !== 'undefined') {
      document.body.dataset.extraEnemyCount = String(this.extraEnemies.size);
    }
  }

  /** Applies combat splash/melee hits to any extra Ganki enemies within attack range! */
  public hitExtraEnemiesNear(
    playerX: number,
    playerZ: number,
    rangeUnits: number,
    damage: number,
  ): Array<{ id: string; fileName: string; x: number; y: number; z: number; damage: number }> {
    const hits: Array<{ id: string; fileName: string; x: number; y: number; z: number; damage: number }> = [];
    this.extraEnemies.forEach((enemy) => {
      const dx = enemy.info.x - playerX;
      const dz = enemy.info.z - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= rangeUnits + 2.2) {
        enemy.info.hp = Math.max(0, enemy.info.hp - damage);
        if (enemy.info.hp === 0) enemy.info.hp = enemy.info.maxHp; // Auto-reset training combat target
        enemy.hitFlash = 1.0;
        const nx = dist > 0.01 ? dx / dist : 0;
        const nz = dist > 0.01 ? dz / dist : -1;
        enemy.velTiltX += nz * 7.5;
        enemy.velTiltZ -= nx * 7.5;
        hits.push({
          id: enemy.info.id,
          fileName: enemy.info.fileName,
          x: enemy.info.x,
          y: enemy.info.y + 3.2,
          z: enemy.info.z,
          damage,
        });
      }
    });
    return hits;
  }

  /** Returns placed world props metadata for permanent localStorage/.JSON scenario saving */
  public getSavedPlacedProps(): SavedPlacedProp[] {
    const out: SavedPlacedProp[] = [];
    this.placedProps.forEach((p) => {
      const ext = p.info.fileName.split('.').pop()?.toLowerCase() || 'glb';
      out.push({
        id: p.info.id,
        fileName: p.info.fileName,
        format: ext,
        x: p.info.x,
        y: p.info.y,
        z: p.info.z,
        scale: p.info.scale,
        rotationDeg: p.info.rotationDeg,
      });
    });
    return out;
  }

  /** Returns active extra Ganki combat targets for stones, active ammo projectiles, and Lock-On */
  public getExtraEnemyTargets(): InteractiveHitTarget[] {
    const out: InteractiveHitTarget[] = [];
    this.extraEnemies.forEach((e) => {
      out.push({
        id: e.info.id,
        x: e.info.x,
        y: e.info.y,
        z: e.info.z,
        radius: 1.65 * Math.max(0.7, Math.min(2.2, e.info.scale)),
        height: 4.3 * Math.max(0.7, Math.min(2.2, e.info.scale)),
      });
    });
    return out;
  }

  /** Hits a specific extra Ganki enemy by ID (for thrown stones and active ammo capsules) */
  public hitExtraEnemyById(
    id: string,
    damage: number,
  ): { id: string; fileName: string; x: number; y: number; z: number; damage: number } | null {
    const enemy = this.extraEnemies.get(id);
    if (!enemy) return null;
    enemy.info.hp = Math.max(0, enemy.info.hp - damage);
    if (enemy.info.hp === 0) enemy.info.hp = enemy.info.maxHp;
    enemy.hitFlash = 1.0;
    enemy.velTiltX += 7.0;
    return {
      id: enemy.info.id,
      fileName: enemy.info.fileName,
      x: enemy.info.x,
      y: enemy.info.y + 3.2,
      z: enemy.info.z,
      damage,
    };
  }

  /** Attracts any acoustic Ganki within an 18-Block thrown stone sound wave to turn and step toward the noise */
  public attractExtraEnemiesToSound(soundX: number, soundZ: number, radiusUnits: number): number {
    let attracted = 0;
    this.extraEnemies.forEach((enemy) => {
      const dx = soundX - enemy.info.x;
      const dz = soundZ - enemy.info.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radiusUnits && dist > 1.2) {
        const yawDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
        enemy.info.rotationDeg = normalizeRotationDeg360(yawDeg);
        applyGlbTransform(enemy.instance, enemy.instance.scaleMultiplier, enemy.info.rotationDeg);
        const step = Math.min(2.8, dist * 0.28);
        const nx = enemy.info.x + (dx / dist) * step;
        const nz = enemy.info.z + (dz / dist) * step;
        const ny = getTerrainHeight(nx, nz);
        enemy.info.x = Number(nx.toFixed(2));
        enemy.info.y = Number(ny.toFixed(2));
        enemy.info.z = Number(nz.toFixed(2));
        enemy.rootGroup.position.set(nx, ny, nz);
        attracted++;
      }
    });
    return attracted;
  }

  // =========================================================================
  // PER-FRAME ANIMATION & SPRING PHYSICS UPDATE (60 FPS ZERO-GC)
  // =========================================================================
  public update(time: number, dt: number): void {
    if (this.selectionRing.visible) {
      this.selectionRing.rotation.z = time * 1.1;
      this.selectionRingMat.opacity = 0.65 + Math.sin(time * 4.5) * 0.2;
    }
    if (this.ghostRing.visible) {
      this.ghostRing.rotation.z = -time * 1.6;
      this.ghostRingMat.opacity = 0.68 + Math.sin(time * 6.0) * 0.2;
    }

    this.placedProps.forEach((prop) => {
      if (prop.instance.mixer) {
        prop.instance.mixer.update(dt);
      }
    });

    this.extraEnemies.forEach((enemy) => {
      // Damped recoil spring
      const springK = 52;
      const dampC = 9.5;
      enemy.velTiltX += (-springK * enemy.tiltX - dampC * enemy.velTiltX) * dt;
      enemy.velTiltZ += (-springK * enemy.tiltZ - dampC * enemy.velTiltZ) * dt;
      enemy.tiltX += enemy.velTiltX * dt;
      enemy.tiltZ += enemy.velTiltZ * dt;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 3.8);

      enemy.pivotGroup.rotation.x = enemy.tiltX;
      enemy.pivotGroup.rotation.z = enemy.tiltZ;

      if (enemy.instance.mixer) {
        enemy.instance.mixer.update(dt * (enemy.hitFlash > 0.1 ? 1.45 : 1.0));
      } else {
        const s = enemy.instance.scaleMultiplier;
        const b = Math.sin(time * 2.2 + enemy.info.x) * 0.014;
        enemy.instance.pivotGroup.scale.set(s * (1 - b * 0.4), s * (1 + b), s * (1 - b * 0.4));
      }

      if (enemy.hitFlash > 0.001 || enemy.instance.materials.length > 0) {
        const addR = enemy.hitFlash * 0.72;
        const addG = enemy.hitFlash * 0.2;
        for (let i = 0; i < enemy.instance.materials.length; i++) {
          const entry = enemy.instance.materials[i];
          entry.mat.emissive.setRGB(
            Math.min(1, entry.baseEmissive.r + addR),
            Math.min(1, entry.baseEmissive.g + addG),
            entry.baseEmissive.b,
          );
        }
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopPropBrush();
    this.samiraRig.setCustomGlb(null, false);
    this.worldVisuals.setCustomEnemyGlb(null, false);

    this.characterLibrary.forEach((entry) => entry.instance.dispose());
    this.characterLibrary.clear();

    this.enemyLibrary.forEach((entry) => entry.instance.dispose());
    this.enemyLibrary.clear();

    this.placedProps.forEach((prop) => {
      this.scene.remove(prop.rootGroup);
      prop.instance.dispose();
    });
    this.placedProps.clear();

    this.extraEnemies.forEach((enemy) => {
      this.scene.remove(enemy.rootGroup);
      enemy.instance.dispose();
    });
    this.extraEnemies.clear();

    this.scene.remove(this.selectionRing);
    this.selectionRingGeo.dispose();
    this.selectionRingMat.dispose();
    this.scene.remove(this.ghostRing);
    this.ghostRingGeo.dispose();
    this.ghostRingMat.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedShadowMat.dispose();
  }
}
