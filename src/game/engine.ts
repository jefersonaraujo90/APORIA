import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { AmmoKey } from '../data/widDatabase';
import {
  applyDefenseMitigation,
  blocksToUnits,
  computeTtkMetrics,
  unitsToBlocks,
} from './alcyoneKit';
import type { PlayableHeroId, SandboxConfig } from './alcyoneKit';
import { SoundEngine } from './audio';
import {
  applyAnatomicalDebuffToDummy,
  applyEquipmentLoadToWorld,
  applySandboxConfig,
  bridgeDeckHeightAt,
  createInitialWorldState,
  getSurfaceTypeAt,
  getTerrainHeight,
  resetFightMetrics,
  setWorldHero,
  stepWorldSimulation,
  WORLD_CONSTANTS,
} from './combat';
import type { WorldSimState } from './combat';
import {
  InteractiveWorldManager,
  type InteractiveHitTarget,
  type InteractiveStepCallbacks,
} from './interactiveWorld';
import {
  AMMO_BALLISTICS,
  cycleLockOnZone,
  LOCK_ON_ZONE_SPECS,
  WORLD_TELEPORT_LANDMARKS,
  type ClassXpState,
  type ForgeMaterials,
  type LockOnSelectableZone,
  type SavedPlacedProp,
  type WorldRegionId,
} from './mechanicsV52';
import type { AttachedAccessoryInfo, AttachSocketId } from './glbImporter';
import {
  ModelStudioManager,
  type ModelStudioSnapshot,
} from './modelStudioManager';
import {
  getHydrologyAt,
  HYDRO_LANDMARKS,
  SWIM_DEPTH_THRESHOLD,
  SWIM_SURFACE_FOOT_OFFSET,
  WATER_LEVEL,
} from './hydrography';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSamiraModel, updateSamiraPose } from './samiraModel';
import type { SamiraRig } from './samiraModel';
import { createSunavestaWorld } from './sunavestaWorld';
import type { SunavestaWorld } from './sunavestaWorld';
import {
  classifyAmbientCgPbrFilename,
  DEFAULT_TERRAIN_BUILD_CONFIG,
  type GlobalFoliageReplaceKind,
  type GroundOverrideLayerId,
  type ImportedHeightmapData,
  type TerrainBuildConfig,
} from './terrainBuilder';
import { createProceduralTextures } from './textures';
import type { ProceduralTexturePack } from './textures';
import {
  acceptMarxContract,
  applyPlayerHitToLivingWorld,
  claimMarxContract,
  createLivingWorldState,
  getContextInteractionPrompt,
  getRosewoodInteriorHeight,
  LIVING_WORLD_CONSTANTS,
  registerStoneDistraction,
  resolveRosewoodInteriorBounds,
  stepLivingWorld,
  type LivingWorldState,
} from './livingWorldSim';
import {
  createLivingWorldVisuals,
  type LivingWorldVisualsHandle,
} from './livingWorldVisuals';
import type {
  AtmosphereId,
  CameraMode,
  DamagePopup,
  GameMode,
  HudSnapshot,
  InputFrame,
} from './types';
import { CombatVfxPool } from './vfx';
import { worldZoneLabelAt } from './worldLayout';

interface WorldPopup {
  id: number;
  amount: number;
  kind: DamagePopup['kind'];
  label: string;
  wx: number;
  wy: number;
  wz: number;
  age: number;
  duration: number;
}

export interface CombatLogNotice {
  kind: 'ad' | 'ap' | 'true' | 'shield' | 'system' | 'clash';
  tag: string;
  message: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onModeChange: (mode: GameMode) => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onAtmosphereChange: (atm: AtmosphereId) => void;
  onMuteChange: (muted: boolean) => void;
  onCombatLog?: (notice: CombatLogNotice) => void;
  onStudioChange?: (snapshot: ModelStudioSnapshot) => void;
  onClassXpGain?: (delta: Partial<ClassXpState>) => void;
  onForgeMaterialDrop?: (drop: Partial<ForgeMaterials>) => void;
  onConsumeActiveAmmo?: (ammoKey: AmmoKey) => void;
  onMarxDialogOpen?: () => void;
  onGoldReward?: (amount: number, reason: string) => void;
}

const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _springAnchor = new THREE.Vector3(0, 7.2, 72.0);
const _currentLookAt = new THREE.Vector3(0, 12.0, -90.0);
const _projVec = new THREE.Vector3();
const _fistWorldPos = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _camForward = new THREE.Vector3();
const _flashOrigin = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SunavestaGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private worldVisuals: SunavestaWorld;
  private samiraRig: SamiraRig;
  private modelStudio: ModelStudioManager;
  private interactiveWorld: InteractiveWorldManager;
  private livingWorld: LivingWorldState;
  private livingVisuals: LivingWorldVisualsHandle;
  private pontoFinalOrbs: Array<{
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    traveled: number;
    maxRange: number;
    damageAp: number;
  }> = [];
  private vfx: CombatVfxPool;
  private audio: SoundEngine;

  private sim: WorldSimState;
  private gameMode: GameMode = 'playing';
  private cameraMode: CameraMode = 'third_person';
  private atmosphere: AtmosphereId = 'day';
  private tabActive = true;
  private flashlightOn = false;

  // v5.2 Tactical Lock-On, Active Ammo & Organic Progression runtime state
  private activeAmmoKey: AmmoKey = 'obsidiana';
  private activeAmmoStock = 12;
  private lockTargetId = 'dummy';
  private lastThrowMs = 0;
  private lastFireAmmoMs = 0;
  private tankXpAccum = 0;

  // 360° PC Mouse-Look + Over-the-Right-Shoulder Camera Spring Arm (v5.4 reference framing)
  private camYaw = 0.03;
  private camPitch = -0.025;
  private targetCamYaw = 0.03;
  private targetCamPitch = -0.025;
  private camDist = 5.6;
  private currentFov = 50;

  // PointerLock state
  private pointerLocked = false;
  private lastPointerUnlockMs = 0;

  // Input state
  private heldKeys = new Set<string>();
  private queuedJump = false;
  private queuedRoll = false;
  private queuedPunch = false;
  private queuedKick = false;
  private queuedShield = false;
  private queuedSkillQ = false;
  private queuedSkillW = false;
  private queuedSkillE = false;
  private queuedSkillR = false;

  // Mouse drag vs click combat tracking (when unlocked)
  private isPointerDown = false;
  private pointerButton = 0;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDragged = false;

  // Interactive Terrain BUILD mode (Heightmap Sculpt, 4-Layer Splatmap & Nature Scatter)
  private terrainBuildConfig: TerrainBuildConfig = { ...DEFAULT_TERRAIN_BUILD_CONFIG };
  private isBuildPainting = false;
  private buildFlattenTargetY: number | undefined = undefined;
  private lastBuildStrokeMs = 0;
  private readonly buildPointerNdc = new THREE.Vector2();

  // Popups & throttled HUD sync
  private popups: WorldPopup[] = [];
  private nextPopupId = 1;
  private lastHudPushTime = 0;
  private lastFrameMs = 0;
  private frameId = 0;
  private disposed = false;

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialMode: GameMode = 'title') {
    this.container = container;
    this.callbacks = callbacks;
    this.gameMode = initialMode;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new SoundEngine();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    // Lock PixelRatio to 1.0 for rock-solid 60 FPS even in 1920x1080 Fullscreen & 125% OS scaling
    this.renderer.setPixelRatio(1.0);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = this.container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const initH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    this.renderer.setSize(initW, initH);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'sunavesta-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Expanded far plane (5600u) to encompass the continental 7200x7200 world, 4600u SkyDome & distant Northern mountains
    this.camera = new THREE.PerspectiveCamera(50, initW / initH, 0.4, 5600);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.worldVisuals = createSunavestaWorld(this.scene, this.textures, this.isSoftwareGl);
    this.samiraRig = createSamiraModel(this.textures.contactShadow);
    this.scene.add(this.samiraRig.root);
    this.modelStudio = new ModelStudioManager(
      this.scene,
      this.samiraRig,
      this.worldVisuals,
      this.textures.contactShadow,
      maxAniso,
    );
    this.interactiveWorld = new InteractiveWorldManager(this.scene);
    this.livingWorld = createLivingWorldState();
    this.livingVisuals = createLivingWorldVisuals(this.livingWorld, (x, z) => getTerrainHeight(x, z));
    this.scene.add(this.livingVisuals.root);
    this.vfx = new CombatVfxPool(this.scene, this.textures.runicCircle);

    // Lightweight Post-Processing Pipeline (GPU): subtle Bloom on lanterns/windows + ACES OutputPass (NO dark vignette cutting edges!)
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(initW * 0.5), Math.floor(initH * 0.5)),
        0.26, // Subtle atmospheric bloom on distant lanterns & Manor windows only
        0.42,
        0.9,
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    }

    this.sim = createInitialWorldState();

    // Optional URL query presets (?loc=river|lake|swamp|coast|swim, ?atm=..., ?flash=1) for deterministic biome inspection
    const params = new URLSearchParams(window.location.search);
    const atmParam = params.get('atm') as AtmosphereId | null;
    if (
      atmParam === 'day' ||
      atmParam === 'dusk' ||
      atmParam === 'violet_night' ||
      atmParam === 'blood_moon' ||
      atmParam === 'misty_woods'
    ) {
      this.atmosphere = atmParam;
      this.callbacks.onAtmosphereChange(atmParam);
    }
    const locParam = params.get('loc');
    if (locParam) {
      const p = this.sim.player;
      if (locParam === 'river') {
        p.x = 58;
        p.z = 22;
        this.camYaw = 1.15;
        this.targetCamYaw = 1.15;
        this.camPitch = 0.08;
        this.targetCamPitch = 0.08;
      } else if (locParam === 'lake') {
        p.x = HYDRO_LANDMARKS.LAKE_CENTER_X + 122;
        p.z = HYDRO_LANDMARKS.LAKE_CENTER_Z + 68;
        this.camYaw = 0.85;
        this.targetCamYaw = 0.85;
        this.camPitch = 0.08;
        this.targetCamPitch = 0.08;
      } else if (locParam === 'swim') {
        p.x = HYDRO_LANDMARKS.LAKE_CENTER_X + 26;
        p.z = HYDRO_LANDMARKS.LAKE_CENTER_Z + 18;
        this.camYaw = 0.65;
        this.targetCamYaw = 0.65;
        this.camPitch = 0.14;
        this.targetCamPitch = 0.14;
      } else if (locParam === 'swamp') {
        p.x = HYDRO_LANDMARKS.SWAMP_CENTER_X;
        p.z = HYDRO_LANDMARKS.SWAMP_CENTER_Z;
        this.camYaw = -0.35;
        this.targetCamYaw = -0.35;
        this.camPitch = 0.12;
        this.targetCamPitch = 0.12;
      } else if (locParam === 'coast') {
        // Long dramatic coastal shore view on the expanded 3x coastline: pale sand -> glossy wet surf -> abyssal sea
        p.x = -48;
        p.z = 1276;
        this.camYaw = -2.35;
        this.targetCamYaw = -2.35;
        this.camPitch = 0.06;
        this.targetCamPitch = 0.06;
      }
      const hInit = getHydrologyAt(p.x, p.z);
      p.waterDepth = hInit.waterDepth;
      p.inSwamp = hInit.isSwamp;
      if (hInit.waterDepth > SWIM_DEPTH_THRESHOLD) {
        p.isSwimming = true;
        p.action = 'swim';
        p.y = WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET;
      } else {
        p.y = getTerrainHeight(p.x, p.z);
      }
      p.yaw = this.camYaw + Math.PI;
    }

    if (params.get('flash') === '1' || this.atmosphere === 'violet_night') {
      this.flashlightOn = true;
      this.worldVisuals.setFlashlight(true);
    }

    this.worldVisuals.setAtmosphere(this.atmosphere, this.isSoftwareGl);
    this.audio.setAtmosphereWind(this.atmosphere);
    updateSamiraPose(
      this.samiraRig,
      this.sim.player,
      0,
      0.016,
      getTerrainHeight(this.sim.player.x, this.sim.player.z),
    );

    this.updateCamera(0, 1.0, true);

    if (this.flashlightOn) {
      this.camera.getWorldDirection(_camForward);
      const p = this.sim.player;
      const flashY = p.isSwimming ? Math.max(p.y + 3.25, WATER_LEVEL + 0.95) : p.y + 3.25;
      // Place clean SpotLight 1.35u IN FRONT of the hero along camera gaze so it NEVER illuminates or blinds the hero's back!
      _flashOrigin.set(
        p.x + _camForward.x * 1.35,
        flashY,
        p.z + _camForward.z * 1.35,
      );
      this.worldVisuals.updateFlashlight(_flashOrigin, _camForward, 0);
    }
    if (this.sim.player.isSwimming) {
      this.worldVisuals.spawnWaterRipple(this.sim.player.x, this.sim.player.z, 1.25);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMoveLocked);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);

    this.pushHudSnapshot(true);
    this.lastFrameMs = performance.now();
    this.tick();
  }

  /** Instant real-time swap between Samira and Alcyone (Cavaleiro Negro) on the live 3D Xbot.glb */
  public setPlayableHero(heroId: PlayableHeroId): void {
    setWorldHero(this.sim, heroId);
    this.samiraRig.applyHeroAppearance(heroId);
    if (heroId === 'alcyone') {
      this.vfx.spawnTransformationBurst(
        this.sim.player.x,
        this.sim.player.y,
        this.sim.player.z,
        false,
      );
      this.audio.playAtmosphereChime();
    }
    const groundY = getTerrainHeight(this.sim.player.x, this.sim.player.z);
    updateSamiraPose(this.samiraRig, this.sim.player, this.sim.time, 0.016, groundY);
    this.pushHudSnapshot(true);
  }

  /** Live updates from Sandbox sliders & Dev Cheats */
  public setSandboxConfig(cfg: SandboxConfig): void {
    applySandboxConfig(this.sim, cfg);
    this.pushHudSnapshot(true);
  }

  /** Resets TTK stopwatch, DPS, dummy HP/position, and player HP/ENE */
  public resetFight(): void {
    resetFightMetrics(this.sim);
    this.popups = [];
    this.audio.playAtmosphereChime();
    this.pushHudSnapshot(true);
  }

  /** Direct zero-lag trigger for Alcyone's 5 combat buttons */
  public triggerAlcyoneSkill(skill: 'aa' | 'q' | 'w' | 'e' | 'r'): void {
    if (this.gameMode !== 'playing' || !this.tabActive) return;
    this.audio.unlockAmbience();
    if (skill === 'aa') this.queuedPunch = true;
    else if (skill === 'q') this.queuedSkillQ = true;
    else if (skill === 'w') this.queuedSkillW = true;
    else if (skill === 'e') this.queuedSkillE = true;
    else if (skill === 'r') this.queuedSkillR = true;
  }

  /** Toggles the Tactical Volumetric Flashlight [F] */
  public toggleFlashlight(): void {
    this.setFlashlight(!this.flashlightOn);
  }

  public setFlashlight(on: boolean): void {
    this.flashlightOn = on;
    this.worldVisuals.setFlashlight(on);
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[LANTERNA TÁTICA F]:',
      message: on
        ? 'Feixe volumétrico ativado — mova o mouse para iluminar a floresta e partículas no ar.'
        : 'Lanterna desligada.',
    });
    this.pushHudSnapshot(true);
  }

  // =========================================================================
  // v5.2 TACTICAL LOCK-ON, INTERACTIVE WORLD, MENU SYNC & REGIONAL TELEPORT
  // =========================================================================
  public toggleLockOn(): void {
    const p = this.sim.player;
    if (p.lockedOn) {
      p.lockedOn = false;
      this.interactiveWorld.updateLockOnReticle(
        false,
        0,
        0,
        0,
        'torso',
        this.camera.position,
        this.sim.time,
      );
      this.playUiSfx('slide');
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[LOCK-ON TAB]:',
        message: 'Trava de mira liberada (movimento livre 360°).',
      });
      this.pushHudSnapshot(true);
      return;
    }

    // Lock onto closest combat target (main Training Dummy or any spawned Extra Ganki!)
    const targets = this.collectInteractiveTargets();
    let best = targets[0];
    let bestDist = Infinity;
    for (const t of targets) {
      const dist = Math.hypot(t.x - p.x, t.z - p.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = t;
      }
    }
    this.lockTargetId = best.id;
    p.lockedOn = true;
    p.lockTargetX = best.x;
    p.lockTargetZ = best.z;
    const spec = LOCK_ON_ZONE_SPECS[p.lockSelectedZone];
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'clash',
      tag: '[LOCK-ON ATIVO • TAB]:',
      message: `Foco travado (${unitsToBlocks(bestDist).toFixed(1)}B) • Zona: ${spec.label} (${spec.bonusSummary}). Use [S] p/ recuar encarando, [A/D] Strafe e Scroll/[1-4] p/ trocar zona.`,
    });
    this.pushHudSnapshot(true);
  }

  public setLockOnZone(zone: LockOnSelectableZone): void {
    const p = this.sim.player;
    p.lockSelectedZone = zone;
    if (!p.lockedOn) {
      this.toggleLockOn();
      return;
    }
    const spec = LOCK_ON_ZONE_SPECS[zone];
    this.playUiSfx('slide');
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: `[MIRA ANATÔMICA • ${spec.label}]:`,
      message: spec.bonusSummary,
    });
    this.pushHudSnapshot(true);
  }

  public throwStoneAction(): void {
    if (this.gameMode !== 'playing' || !this.tabActive) return;
    const now = performance.now();
    if (now - this.lastThrowMs < 420) return;
    this.lastThrowMs = now;
    this.audio.unlockAmbience();

    const p = this.sim.player;
    const originX = p.x + Math.sin(p.yaw) * 0.9;
    const originY = p.y + 3.15;
    const originZ = p.z + Math.cos(p.yaw) * 0.9;

    let dx: number;
    let dy: number;
    let dz: number;
    if (p.lockedOn) {
      const t = this.getLockedTargetInfo();
      const spec = LOCK_ON_ZONE_SPECS[p.lockResolvedZone];
      dx = t.x - originX;
      dy = t.y + spec.bodyHeightOffset - originY;
      dz = t.z - originZ;
    } else {
      this.camera.getWorldDirection(_camForward);
      dx = _camForward.x;
      dy = _camForward.y;
      dz = _camForward.z;
    }

    const res = this.interactiveWorld.throwStone(originX, originY, originZ, dx, dy, dz);
    this.audio.playPunchSwing(false);
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[ARREMESSO DE PEDRA • G]:',
      message: res.pickedFromGround
        ? 'Pedra coletada da trilha e arremessada — emitirá Onda Sonora de 18 Blocos ao tocar o solo.'
        : 'Pedra arremessada em arco parabólico — emitirá Onda Sonora de 18 Blocos no impacto.',
    });
  }

  public fireActiveAmmoAction(): void {
    if (this.gameMode !== 'playing' || !this.tabActive) return;
    const now = performance.now();
    if (now - this.lastFireAmmoMs < 280) return;
    this.lastFireAmmoMs = now;
    this.audio.unlockAmbience();

    if (this.activeAmmoStock <= 0) {
      this.playUiSfx('slide');
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[SEM MUNIÇÃO ATIVA]:',
        message: `Estoque de ${AMMO_BALLISTICS[this.activeAmmoKey].label} zerado! Quebre caixas/barris ou forje novas cápsulas na aba MUNIÇÃO.`,
      });
      return;
    }

    this.activeAmmoStock = Math.max(0, this.activeAmmoStock - 1);
    this.callbacks.onConsumeActiveAmmo?.(this.activeAmmoKey);

    const p = this.sim.player;
    const originX = p.x + Math.sin(p.yaw) * 1.1;
    const originY = p.y + 3.05;
    const originZ = p.z + Math.cos(p.yaw) * 1.1;

    let dx: number;
    let dy: number;
    let dz: number;
    if (p.lockedOn) {
      const t = this.getLockedTargetInfo();
      const spec = LOCK_ON_ZONE_SPECS[p.lockResolvedZone];
      dx = t.x - originX;
      dy = t.y + spec.bodyHeightOffset - originY;
      dz = t.z - originZ;
      p.yaw = Math.atan2(dx, dz);
    } else {
      this.camera.getWorldDirection(_camForward);
      dx = _camForward.x;
      dy = _camForward.y;
      dz = _camForward.z;
    }

    this.interactiveWorld.fireAmmoProjectile(
      this.activeAmmoKey,
      originX,
      originY,
      originZ,
      dx,
      dy,
      dz,
    );
    this.audio.playKickSwing(true);
    this.sim.cameraTrauma = Math.min(0.6, this.sim.cameraTrauma + 0.14);
    this.callbacks.onCombatLog?.({
      kind: 'ap',
      tag: `[DISPARO • ${AMMO_BALLISTICS[this.activeAmmoKey].label}]:`,
      message: `Projétil disparado (${this.activeAmmoStock} restantes).`,
    });
    this.pushHudSnapshot(true);
  }

  public setEquipmentLoadout(weaponId: string, equippedShopItems: readonly string[]): void {
    applyEquipmentLoadToWorld(this.sim, weaponId, equippedShopItems);
    this.pushHudSnapshot(true);
  }

  public setActiveAmmoState(ammoKey: AmmoKey, stockCount: number): void {
    this.activeAmmoKey = ammoKey;
    this.activeAmmoStock = Math.max(0, stockCount);
  }

  public teleportToRegion(regionId: WorldRegionId): void {
    const lm = WORLD_TELEPORT_LANDMARKS[regionId];
    if (!lm) return;
    const p = this.sim.player;
    // Exit Rosewood Interior cleanly whenever teleporting to an exterior landmark
    const wasInInterior = this.livingWorld.inRosewoodInterior;
    this.livingWorld.inRosewoodInterior = false;
    this.livingWorld.inRosewoodBasement = false;
    if (wasInInterior) {
      this.worldVisuals.setAtmosphere(this.atmosphere, this.isSoftwareGl);
    }
    p.lockedOn = false;
    p.x = lm.x;
    p.z = lm.z;
    p.vx = 0;
    p.vz = 0;
    p.vy = 0;
    const hydro = getHydrologyAt(p.x, p.z);
    p.inSwamp = hydro.isSwamp;
    p.waterDepth = hydro.waterDepth;
    if (regionId !== 'bridge' && hydro.waterDepth > SWIM_DEPTH_THRESHOLD) {
      p.isSwimming = true;
      p.action = 'swim';
      p.y = WATER_LEVEL - SWIM_SURFACE_FOOT_OFFSET;
    } else {
      p.isSwimming = false;
      p.grounded = true;
      p.action = 'idle';
      p.y = getTerrainHeight(p.x, p.z);
    }
    this.camYaw = lm.camYaw;
    this.targetCamYaw = lm.camYaw;
    this.camPitch = -0.025;
    this.targetCamPitch = -0.025;
    p.yaw = lm.camYaw + Math.PI;
    this.setGameMode('playing');
    this.updateCamera(this.sim.time, 0.016, true);
    this.samiraRig.root.visible = this.cameraMode !== 'first_person';
    this.renderFrame();
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[VIAGEM REGIONAL 3D]:',
      message: `Teleportado para ${lm.label} (${lm.subtitle}).`,
    });
    this.pushHudSnapshot(true);
  }

  public setPlayerPosition(x: number, z: number): void {
    const p = this.sim.player;
    const maxCoord = WORLD_CONSTANTS.WORLD_HALF_EXTENT - 10;
    const cx = Math.max(-maxCoord, Math.min(maxCoord, x));
    const cz = Math.max(-maxCoord, Math.min(maxCoord, z));
    p.x = cx;
    p.z = cz;
    p.vx = 0;
    p.vz = 0;
    p.vy = 0;
    p.y = getTerrainHeight(cx, cz);
    this.updateCamera(this.sim.time, 0.016, true);
    this.pushHudSnapshot(true);
  }

  public getSavedPlacedProps(): SavedPlacedProp[] {
    return this.modelStudio.getSavedPlacedProps();
  }

  private collectInteractiveTargets(): InteractiveHitTarget[] {
    const d = this.sim.dummy;
    const list: InteractiveHitTarget[] = [
      {
        id: 'dummy',
        x: d.x,
        y: d.y,
        z: d.z,
        radius: WORLD_CONSTANTS.DUMMY_RADIUS,
        height: WORLD_CONSTANTS.CHARACTER_HEIGHT,
      },
      ...this.modelStudio.getExtraEnemyTargets(),
    ];
    return list;
  }

  private getLockedTargetInfo(): InteractiveHitTarget {
    const targets = this.collectInteractiveTargets();
    const found = targets.find((t) => t.id === this.lockTargetId);
    if (found) return found;
    this.lockTargetId = 'dummy';
    return targets[0];
  }

  private createInteractiveCallbacks(): InteractiveStepCallbacks {
    return {
      onStoneHitTarget: (targetId, hitX, hitY, hitZ) => {
        const dmg = 18;
        this.audio.playImpact('punch1', 1);
        this.vfx.spawnKineticImpact(hitX, hitY, hitZ, false);
        if (targetId === 'dummy') {
          this.sim.dummy.hp = Math.max(1, this.sim.dummy.hp - dmg);
          this.sim.dummy.totalDamage += dmg;
          this.sim.dummy.lastHitDamage = dmg;
          this.sim.dummy.hitCount += 1;
          this.sim.dummy.hitFlash = 1.0;
          this.sim.dummy.velTiltX += 5.5;
        } else {
          this.modelStudio.hitExtraEnemyById(targetId, dmg);
          this.emitStudioSnapshot();
        }
        this.callbacks.onClassXpGain?.({ shooterXp: 15, stonesHit: 1 });
        this.popups.push({
          id: this.nextPopupId++,
          amount: dmg,
          kind: 'ad',
          label: 'PEDRA (+15 XP ATIRADOR)',
          wx: hitX,
          wy: hitY + 0.5,
          wz: hitZ,
          age: 0,
          duration: 1.1,
        });
        this.callbacks.onCombatLog?.({
          kind: 'ad',
          tag: '[PEDRA NO ALVO • XP ATIRADOR]:',
          message: `Pedra atingiu o alvo (${dmg} dano) • +15 XP Orgânico de Atirador.`,
        });
        this.pushHudSnapshot(true);
      },
      onStoneLandSoundWave: (x, _y, z, radiusBlocks) => {
        this.audio.playLand('stone');
        const lwEvents: import('./livingWorldSim').LivingWorldEvent[] = [];
        registerStoneDistraction(this.livingWorld, x, z, lwEvents);
        this.processLivingWorldEvents(lwEvents);
        const radiusUnits = blocksToUnits(radiusBlocks);
        const d = this.sim.dummy;
        let attractedCount = 0;
        if (Math.hypot(x - d.x, z - d.z) <= radiusUnits) {
          d.distractTargetX = x;
          d.distractTargetZ = z;
          d.distractTimer = 4.2;
          attractedCount += 1;
        }
        attractedCount += this.modelStudio.attractExtraEnemiesToSound(x, z, radiusUnits);
        this.callbacks.onCombatLog?.({
          kind: 'system',
          tag: `[ONDA SONORA • ${radiusBlocks} BLOCOS]:`,
          message:
            attractedCount > 0
              ? `Impacto da pedra emitiu anel acústico de ${radiusBlocks}B e atraiu ${attractedCount} alvo(s) Ganki para o som!`
              : `Impacto da pedra emitiu anel acústico visível de ${radiusBlocks} Blocos (${radiusUnits}u).`,
        });
      },
      onAmmoHitTarget: (targetId, ammoKey, hitX, hitY, hitZ) => {
        const spec = AMMO_BALLISTICS[ammoKey];
        const p = this.sim.player;
        const zoneId = p.lockedOn ? p.lockResolvedZone : 'torso';
        const zoneSpec = LOCK_ON_ZONE_SPECS[zoneId];
        const rawAd = spec.baseAd * (1 + (zoneSpec.baseDamageBonusPct + zoneSpec.adBonusPct) / 100);
        const rawAp = spec.baseAp * (1 + (zoneSpec.baseDamageBonusPct + zoneSpec.apBonusPct) / 100);
        const sb = this.sim.sandbox;
        const mitigated = Math.max(
          4,
          Math.round(
            (applyDefenseMitigation(rawAd, sb.dummyAr) + applyDefenseMitigation(rawAp, sb.dummyMr)) *
              zoneSpec.ambushBackstabMult,
          ),
        );

        this.audio.playImpact('kick', 2);
        this.vfx.spawnKineticImpact(hitX, hitY, hitZ, true);
        this.interactiveWorld.spawnPersistentDecal('blood', hitX, hitZ, p.yaw, 1.1);

        let debuffNote = '';
        if (targetId === 'dummy') {
          const d = this.sim.dummy;
          if (!this.sim.combatActive) {
            this.sim.combatActive = true;
            this.sim.combatTimer = 0;
            this.sim.combatTotalDamage = 0;
          }
          this.sim.combatTotalDamage += mitigated;
          d.totalDamage += mitigated;
          d.lastHitDamage = mitigated;
          d.hitCount += 1;
          d.hitFlash = 1.0;
          d.hp = Math.max(0, d.hp - mitigated);
          if (d.hp === 0) d.hp = d.maxHp;
          d.velTiltX += 9.5;
          if (spec.appliesBleed) d.bleedTimer = 10.0;
          if (spec.drainsEnemyAs) d.asDebuffTimer = Math.max(d.asDebuffTimer, 6.0);
          const debuff = applyAnatomicalDebuffToDummy(this.sim, zoneId, Math.random());
          debuffNote = debuff.note;
        } else {
          this.modelStudio.hitExtraEnemyById(targetId, mitigated);
          this.emitStudioSnapshot();
        }

        this.callbacks.onClassXpGain?.({
          shooterXp: 20,
          projectilesHit: 1,
          anatomyXp: p.lockedOn ? 10 : 0,
        });
        this.popups.push({
          id: this.nextPopupId++,
          amount: mitigated,
          kind: 'ap',
          label: `${spec.label.toUpperCase()} • ${zoneSpec.label}`,
          wx: hitX,
          wy: hitY + 0.55,
          wz: hitZ,
          age: 0,
          duration: 1.15,
        });
        this.callbacks.onCombatLog?.({
          kind: 'ap',
          tag: `[IMPACTO BALÍSTICO • ${zoneSpec.label}]:`,
          message: `${spec.label} causou ${mitigated} dano (${spec.effectNote})${debuffNote ? ` • ${debuffNote}` : ''} • +20 XP Atirador.`,
        });
        this.pushHudSnapshot(true);
      },
      onDestructibleBroken: (kind, drop, dropLabel, x, y, z) => {
        const label =
          kind === 'crate' ? 'Caixa de Madeira' : kind === 'barrel' ? 'Barril Velho' : 'Cerca Podre';
        this.audio.playImpact('kick', 2);
        this.vfx.spawnDustPuff(x, y - 0.6, z);
        this.callbacks.onForgeMaterialDrop?.(drop);
        this.callbacks.onClassXpGain?.({ meleeXp: 6, destructiblesBroken: 1 });
        this.popups.push({
          id: this.nextPopupId++,
          amount: 0,
          kind: 'heal',
          label: dropLabel,
          wx: x,
          wy: y + 0.6,
          wz: z,
          age: 0,
          duration: 1.35,
        });
        this.callbacks.onCombatLog?.({
          kind: 'clash',
          tag: `[DESTRUTÍVEL QUEBRADO • ${label.toUpperCase()}]:`,
          message: `Estilhaçou ${label} e coletou ${dropLabel} para a aba MUNIÇÃO!`,
        });
      },
    };
  }

  private emitStudioSnapshot(): void {
    this.callbacks.onStudioChange?.(this.modelStudio.getSnapshot());
  }

  // --- MODE 1: PLAYABLE CHARACTER LIBRARY ---
  public async importCharacters(files: File[]): Promise<void> {
    const loaded = await this.modelStudio.importCharacters(files);
    if (this.disposed || loaded.length === 0) return;
    const groundY = getTerrainHeight(this.sim.player.x, this.sim.player.z);
    updateSamiraPose(this.samiraRig, this.sim.player, this.sim.time, 0.016, groundY);
    this.audio.playAtmosphereChime();
    const last = loaded[loaded.length - 1];
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[MODO 1 • PERSONAGEM 3D]:',
      message: `${loaded.length} personagem(ns) importado(s). Ativo: "${last.fileName}" (4.3u • ${
        last.hasRig ? `${last.animations.length} animações` : 'Procedural WASD'
      }).`,
    });
    this.emitStudioSnapshot();
    this.pushHudSnapshot(true);
    this.renderFrame();
  }

  public selectImportedCharacter(id: string | null): void {
    const info = this.modelStudio.selectCharacter(id);
    const groundY = getTerrainHeight(this.sim.player.x, this.sim.player.z);
    updateSamiraPose(this.samiraRig, this.sim.player, this.sim.time, 0.016, groundY);
    this.playUiSfx('slide');
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[PERSONAGEM ATIVO]:',
      message: info
        ? `"${info.fileName}" ativado na arena 3D.`
        : 'Modelo padrão (Samira / Alcyone) restaurado no palco 3D.',
    });
    this.emitStudioSnapshot();
    this.renderFrame();
  }

  public updateImportedCharacterTransform(id: string, scale: number, rotationDeg: number): void {
    this.modelStudio.updateCharacterTransform(id, scale, rotationDeg);
    this.emitStudioSnapshot();
    this.renderFrame();
  }

  public updateImportedCharacterArmDrop(id: string, armDropDeg: number): void {
    this.modelStudio.updateCharacterArmDrop(id, armDropDeg);
    const groundY = getTerrainHeight(this.sim.player.x, this.sim.player.z);
    updateSamiraPose(this.samiraRig, this.sim.player, this.sim.time, 0.016, groundY);
    this.emitStudioSnapshot();
    this.renderFrame();
  }

  public selectImportedCharacterClip(id: string, clipName: string): void {
    this.modelStudio.selectCharacterClip(id, clipName);
    this.emitStudioSnapshot();
    this.renderFrame();
  }

  public removeImportedCharacter(id: string): void {
    this.modelStudio.removeCharacter(id);
    const groundY = getTerrainHeight(this.sim.player.x, this.sim.player.z);
    updateSamiraPose(this.samiraRig, this.sim.player, this.sim.time, 0.016, groundY);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  // --- MODE 2: BODY-ATTACHED CLOTHES / WEAPONS / ACCESSORIES ---
  public async importBodyAccessories(files: File[], socket: AttachSocketId): Promise<void> {
    const added = await this.modelStudio.importAccessories(files, socket);
    if (this.disposed || added.length === 0) return;
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[MODO 2 • ADEREÇO / ROUPA]:',
      message: `${added.length} item(ns) acoplado(s) no corpo (${added[added.length - 1].fileName}). Ajuste Escala, X/Y/Z e Rotação no Gerenciador.`,
    });
    this.emitStudioSnapshot();
  }

  public selectBodyAccessory(id: string | null): void {
    this.modelStudio.selectAccessory(id);
    this.emitStudioSnapshot();
  }

  public updateBodyAccessory(id: string, patch: Partial<AttachedAccessoryInfo>): void {
    this.modelStudio.updateAccessory(id, patch);
    this.emitStudioSnapshot();
  }

  public removeBodyAccessory(id: string): void {
    this.modelStudio.removeAccessory(id);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  // --- MODE 3: WORLD PROPS / OBJECTS / NPCS ---
  public async importWorldProps(files: File[]): Promise<void> {
    const p = this.sim.player;
    const added = await this.modelStudio.importWorldProps(files, p.x, p.z, p.yaw);
    if (this.disposed || added.length === 0) return;
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[MODO 3 • CENÁRIO / NPC]:',
      message: `${added.length} objeto(s) posicionado(s) no solo a 3.0u à frente do jogador. Clique no objeto em 3D para mover, girar ou duplicar.`,
    });
    this.emitStudioSnapshot();
  }

  public selectWorldProp(id: string | null): void {
    this.modelStudio.selectWorldProp(id);
    this.emitStudioSnapshot();
  }

  public updateWorldProp(
    id: string,
    patch: { x?: number; z?: number; dx?: number; dz?: number; scale?: number; rotationDeg?: number },
  ): void {
    this.modelStudio.updateWorldProp(id, patch);
    this.emitStudioSnapshot();
  }

  public bringWorldPropInFront(id: string): void {
    const p = this.sim.player;
    this.modelStudio.bringPropInFront(id, p.x, p.z, p.yaw);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  public duplicateWorldProp(id: string): void {
    const dup = this.modelStudio.duplicateWorldProp(id);
    if (!dup) return;
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[DUPLICAR OBJETO]:',
      message: `Cópia de "${dup.fileName}" posicionada no terreno ao lado do original.`,
    });
    this.emitStudioSnapshot();
  }

  public selectWorldPropClip(id: string, clipName: string): void {
    this.modelStudio.selectWorldPropClip(id, clipName);
    this.emitStudioSnapshot();
  }

  public removeWorldProp(id: string): void {
    this.modelStudio.removeWorldProp(id);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  public startPropBrush(propId: string): void {
    if (this.terrainBuildConfig.active) {
      this.setTerrainBuildConfig({ active: false });
    }
    if (this.pointerLocked) {
      document.exitPointerLock?.();
    }
    const ok = this.modelStudio.startPropBrush(propId);
    if (ok) {
      this.playUiSfx('stack');
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[MODO POSICIONAR]:',
        message:
          'Passe o mouse no chão e Clique Esq. para plantar • Scroll gira 15° • Shift+Scroll escala • Clique Dir. apaga objeto • ESC sai.',
      });
    }
    this.emitStudioSnapshot();
  }

  public stopPropBrush(): void {
    if (!this.modelStudio.isPropBrushActive()) return;
    this.modelStudio.stopPropBrush();
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  public updateMainEnemyArmDrop(id: string, armDropDeg: number): void {
    this.modelStudio.updateMainEnemyArmDrop(id, armDropDeg);
    this.emitStudioSnapshot();
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['third_person', 'duel', 'first_person'];
    const idx = order.indexOf(this.cameraMode);
    const next = order[(idx + 1) % order.length];
    this.setCameraMode(next);
    return next;
  }

  // --- MODE 4: ENEMIES / GANKI DE COMBATE ---
  public async importEnemies(
    files: File[],
    mode: 'replace_main' | 'spawn_extra',
  ): Promise<void> {
    const p = this.sim.player;
    const loaded = await this.modelStudio.importEnemies(
      files,
      mode,
      p.x,
      p.z,
      p.yaw,
      this.sim.sandbox.dummyMaxHp,
    );
    if (this.disposed || loaded.length === 0) return;
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[MODO 4 • INIMIGO / GANKI]:',
      message:
        mode === 'spawn_extra'
          ? `${loaded.length} alvo(s) Ganki adicional(is) posicionado(s) em combate.`
          : `"${loaded[0].fileName}" assumiu como Alvo de Combate Principal (4.3u no solo).`,
    });
    this.emitStudioSnapshot();
    this.pushHudSnapshot(true);
  }

  public selectMainEnemy(id: string | null): void {
    this.modelStudio.selectMainEnemy(id);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  public updateMainEnemyTransform(id: string, scale: number, rotationDeg: number): void {
    this.modelStudio.updateMainEnemyTransform(id, scale, rotationDeg);
    this.emitStudioSnapshot();
  }

  public selectMainEnemyClip(id: string, clipName: string): void {
    this.modelStudio.selectMainEnemyClip(id, clipName);
    this.emitStudioSnapshot();
  }

  public spawnExtraFromMainEnemy(id: string): void {
    const p = this.sim.player;
    const spawned = this.modelStudio.duplicateMainEnemyAsExtra(
      id,
      p.x,
      p.z,
      p.yaw,
      this.sim.sandbox.dummyMaxHp,
    );
    if (!spawned) return;
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[GANKI EXTRA]:',
      message: `Novo alvo de combate "${spawned.fileName}" invocado na arena!`,
    });
    this.emitStudioSnapshot();
  }

  public removeExtraEnemy(id: string): void {
    this.modelStudio.removeExtraEnemy(id);
    this.playUiSfx('slide');
    this.emitStudioSnapshot();
  }

  public setGameMode(mode: GameMode): void {
    const prevMode = this.gameMode;
    this.gameMode = mode;
    this.heldKeys.clear();
    this.queuedJump = false;
    this.queuedRoll = false;
    this.queuedPunch = false;
    this.queuedKick = false;
    this.queuedShield = false;
    this.queuedSkillQ = false;
    this.queuedSkillW = false;
    this.queuedSkillE = false;
    this.queuedSkillR = false;
    if (mode !== 'playing' && this.pointerLocked) {
      document.exitPointerLock?.();
    }
    this.audio.setPaused(mode === 'paused');
    if (prevMode === 'title' && mode === 'playing') {
      this.sim.player.yaw = WORLD_CONSTANTS.SPAWN_YAW;
    }
    this.callbacks.onModeChange(mode);
    this.pushHudSnapshot(true);
  }

  public restartGame(): void {
    const currentHero = this.sim.player.heroId;
    const currentSandbox = { ...this.sim.sandbox };
    this.sim = createInitialWorldState();
    applySandboxConfig(this.sim, currentSandbox);
    setWorldHero(this.sim, currentHero);
    this.samiraRig.applyHeroAppearance(currentHero);
    this.popups = [];
    this.camYaw = 0.03;
    this.camPitch = -0.025;
    this.targetCamYaw = 0.03;
    this.targetCamPitch = -0.025;
    this.camDist = 5.6;
    this.cameraMode = 'third_person';
    this.callbacks.onCameraModeChange('third_person');
    this.setGameMode('playing');
    this.updateCamera(0, 1.0, true);
  }

  public setAtmosphere(id: AtmosphereId): void {
    this.atmosphere = id;
    this.worldVisuals.setAtmosphere(id, this.isSoftwareGl);
    this.audio.setAtmosphereWind(id);
    this.audio.playAtmosphereChime();
    // Auto-engage volumetric flashlight in Pitch-Black Night so the beam cuts dramatically through #000000 darkness!
    if (id === 'violet_night' && !this.flashlightOn) {
      this.flashlightOn = true;
      this.worldVisuals.setFlashlight(true);
    }
    this.callbacks.onAtmosphereChange(id);
    this.pushHudSnapshot(true);
  }

  public setCameraMode(mode: CameraMode | string): void {
    const safeMode: CameraMode =
      mode === 'duel' || mode === 'first_person' || mode === 'third_person'
        ? mode
        : 'third_person';
    this.cameraMode = safeMode;
    if (safeMode === 'first_person') {
      this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch, -0.95, 0.95);
    } else {
      this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch, -0.45, 1.05);
    }
    this.samiraRig.root.visible = safeMode !== 'first_person' || this.gameMode === 'title';
    this.updateCamera(this.sim.time, 0.016, true);
    this.renderFrame();
    this.callbacks.onCameraModeChange(safeMode);
  }

  public toggleMute(): void {
    const m = this.audio.toggleMute();
    this.callbacks.onMuteChange(m);
  }

  public setTerrainBuildConfig(patch: Partial<TerrainBuildConfig>): void {
    const wasActive = this.terrainBuildConfig.active;
    const prevScaleY = this.terrainBuildConfig.gaeaScaleY;
    const prevFlatten = this.terrainBuildConfig.gaeaFlattenValleyPct;
    const prevNorm = this.terrainBuildConfig.gaeaNormalScale;
    const prevTiling = this.terrainBuildConfig.layerTiling;

    this.terrainBuildConfig = { ...this.terrainBuildConfig, ...patch };
    this.worldVisuals.setTerrainDistanceBlending(this.terrainBuildConfig.distanceBlending);
    this.worldVisuals.setTerrainWireframe(this.terrainBuildConfig.wireframeOverlay);

    if (
      this.terrainBuildConfig.gaeaScaleY !== prevScaleY ||
      this.terrainBuildConfig.gaeaFlattenValleyPct !== prevFlatten
    ) {
      if (this.cachedGaeaHeightmap) {
        this.cachedGaeaHeightmap.maxPeakY = this.terrainBuildConfig.gaeaScaleY;
        this.cachedGaeaHeightmap.flattenValleyPct = this.terrainBuildConfig.gaeaFlattenValleyPct;
        this.worldVisuals.applyImportedHeightmap(this.cachedGaeaHeightmap);
        this.regroundWorldActors();
      }
    }
    if (this.terrainBuildConfig.gaeaNormalScale !== prevNorm) {
      this.worldVisuals.setTerrainNormalScale(this.terrainBuildConfig.gaeaNormalScale);
    }
    if (this.terrainBuildConfig.layerTiling !== prevTiling) {
      this.worldVisuals.setGroundLayerTiling(this.terrainBuildConfig.layerTiling);
    }

    if (this.terrainBuildConfig.active && !wasActive) {
      this.stopPropBrush();
      if (this.pointerLocked) {
        document.exitPointerLock?.();
      }
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[MODO BUILD v5.4]:',
        message:
          'Ferramentas Gaea/ambientCG (Heightmap + PBR + Céu 360° + .GLB Global), Escultura, Splatmap e Folhagem prontas.',
      });
    } else if (!this.terrainBuildConfig.active) {
      this.isBuildPainting = false;
      this.buildFlattenTargetY = undefined;
      this.worldVisuals.updateBuildBrushPreview(false, 0, 0, 10, 0xe2b878);
    }
    this.renderFrame();
  }

  private cachedGaeaHeightmap: ImportedHeightmapData | null = null;

  private regroundWorldActors(): void {
    if (!this.livingWorld.inRosewoodInterior) {
      const p = this.sim.player;
      if (!p.isSwimming && p.action !== 'jump' && p.action !== 'air_kick') {
        p.y = getTerrainHeight(p.x, p.z);
      }
      this.sim.dummy.y = getTerrainHeight(this.sim.dummy.x, this.sim.dummy.z);
      this.livingVisuals.regroundExterior((x, z) => getTerrainHeight(x, z));
    }
  }

  public async loadGaeaHeightmapFile(file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao decodificar imagem de Heightmap'));
        el.src = url;
      });
      const maxDim = 512;
      const w = Math.min(maxDim, Math.max(16, img.naturalWidth || 256));
      const h = Math.min(maxDim, Math.max(16, img.naturalHeight || 256));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const data = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const r = pixels[i * 4];
        const g = pixels[i * 4 + 1];
        const b = pixels[i * 4 + 2];
        data[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0;
      }
      this.cachedGaeaHeightmap = {
        width: w,
        height: h,
        samples: data,
        maxPeakY: this.terrainBuildConfig.gaeaScaleY,
        flattenValleyPct: this.terrainBuildConfig.gaeaFlattenValleyPct,
        name: file.name,
      };
      this.worldVisuals.applyImportedHeightmap(this.cachedGaeaHeightmap);
      this.regroundWorldActors();
      this.audio.playAtmosphereChime();
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[HEIGHTMAP GAEA APLICADO]:',
        message: `"${file.name}" (${w}x${h}) deformou fisicamente o terreno e sincronizou getTerrainHeight(x, z) com Scale Y ${this.terrainBuildConfig.gaeaScaleY}u!`,
      });
      this.renderFrame();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearGaeaHeightmap(): void {
    this.cachedGaeaHeightmap = null;
    this.worldVisuals.applyImportedHeightmap(null);
    this.regroundWorldActors();
    this.playUiSfx('slide');
    this.renderFrame();
  }

  public async loadTerrainPbrFiles(files: File[]): Promise<string[]> {
    const loader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maps: {
      color?: THREE.Texture;
      normal?: THREE.Texture;
      ao?: THREE.Texture;
      roughness?: THREE.Texture;
    } = {};
    const appliedLabels: string[] = [];

    for (const file of files) {
      const kind = classifyAmbientCgPbrFilename(file.name);
      if (kind === 'height') {
        await this.loadGaeaHeightmapFile(file);
        appliedLabels.push(`Height:${file.name}`);
        continue;
      }
      if (kind === 'unknown') continue;
      const url = URL.createObjectURL(file);
      try {
        const tex = await loader.loadAsync(url);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        if (kind === 'color') tex.colorSpace = THREE.SRGBColorSpace;
        maps[kind] = tex;
        appliedLabels.push(`${kind.toUpperCase()}:${file.name}`);
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    this.worldVisuals.applyTerrainPbrMaps({
      ...maps,
      normalScale: this.terrainBuildConfig.gaeaNormalScale,
    });
    this.audio.playAtmosphereChime();
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[PBR TERRENO AMBIENTCG]:',
      message: appliedLabels.length > 0
        ? `Mapas PBR aplicados: ${appliedLabels.join(' • ')}.`
        : 'Nenhum mapa Color/NormalGL/AO/Roughness reconhecido pelo nome.',
    });
    this.renderFrame();
    return appliedLabels;
  }

  public async loadCustomSky360File(file: File): Promise<void> {
    const loader = new THREE.TextureLoader();
    const url = URL.createObjectURL(file);
    try {
      const tex = await loader.loadAsync(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.worldVisuals.setCustomSky360(tex, this.renderer);
      this.audio.playAtmosphereChime();
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[CÉU PANORÂMICO 360°]:',
        message: `"${file.name}" aplicado como Equirectangular HDRI + reflexos reais no mar/lago (triângulos do horizonte removidos).`,
      });
      this.renderFrame();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearCustomSky360(): void {
    this.worldVisuals.setCustomSky360(null, this.renderer);
    this.worldVisuals.setAtmosphere(this.atmosphere, this.isSoftwareGl);
    this.playUiSfx('slide');
    this.renderFrame();
  }

  public async loadGroundLayerTextureFile(
    layer: GroundOverrideLayerId,
    file: File,
    isNormal = false,
  ): Promise<void> {
    const loader = new THREE.TextureLoader();
    const url = URL.createObjectURL(file);
    try {
      const tex = await loader.loadAsync(url);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      if (!isNormal) tex.colorSpace = THREE.SRGBColorSpace;
      this.worldVisuals.setGroundLayerTexture(layer, isNormal ? null : tex, isNormal ? tex : null);
      this.audio.playAtmosphereChime();
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: `[TEXTURA SOLO • ${layer.toUpperCase()}]:`,
        message: `"${file.name}" aplicada (${isNormal ? 'Normal Map' : 'Albedo'}) com tiling ${this.terrainBuildConfig.layerTiling}x.`,
      });
      this.renderFrame();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public async replaceGlobalAssetsWithGlbFile(
    kind: GlobalFoliageReplaceKind,
    file: File,
  ): Promise<number> {
    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(buffer, '', (parsed) => resolve(parsed as { scene: THREE.Group }), reject);
    });
    const count = this.worldVisuals.replaceGlobalAssetsWithGlb(kind, gltf.scene);
    this.audio.playAtmosphereChime();
    const label = kind === 'trees' ? 'Árvores da Floresta' : kind === 'palms' ? 'Palmeiras da Praia' : 'Rochas do Mapa';
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[SUBSTITUIÇÃO GLOBAL .GLB]:',
      message: `${count} instâncias de ${label} substituídas por "${file.name}" via InstancedMesh (60 FPS).`,
    });
    this.renderFrame();
    return count;
  }

  public clearGlobalGlbReplacement(kind: GlobalFoliageReplaceKind): void {
    this.worldVisuals.clearGlobalGlbReplacement(kind);
    this.playUiSfx('slide');
    this.renderFrame();
  }

  public triggerContextInteract(): boolean {
    const p = this.sim.player;
    const prompt = getContextInteractionPrompt(this.livingWorld, p.x, p.z);
    if (!prompt) return false;

    if (prompt.kind === 'marx_talk') {
      if (this.pointerLocked) document.exitPointerLock?.();
      this.playUiSfx('stack');
      this.callbacks.onMarxDialogOpen?.();
      return true;
    }

    if (prompt.kind === 'rosewood_enter') {
      this.livingWorld.inRosewoodInterior = true;
      this.livingWorld.inRosewoodBasement = false;
      p.x = LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_X;
      p.z = LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_Z - 9.0;
      p.y = 0;
      p.vx = 0;
      p.vz = 0;
      p.vy = 0;
      p.inSwamp = false;
      p.waterDepth = 0;
      p.isSwimming = false;
      p.yaw = Math.PI;
      this.camYaw = 0;
      this.targetCamYaw = 0;
      this.scene.background = new THREE.Color(0x050608);
      this.scene.fog = new THREE.FogExp2(0x050608, 0.014);
      this.updateCamera(this.sim.time, 0.016, true);
      this.audio.playAtmosphereChime();
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[INTERNATO ROSEWOOD]:',
        message:
          'Você entrou no Corredor Interno de Rosewood. Desça a escadaria ao fundo para alcançar o 1º Andar Subterrâneo (Lanterna [F] obrigatória!).',
      });
      this.pushHudSnapshot(true);
      return true;
    }

    if (prompt.kind === 'rosewood_exit') {
      this.livingWorld.inRosewoodInterior = false;
      this.livingWorld.inRosewoodBasement = false;
      p.x = LIVING_WORLD_CONSTANTS.ROSEWOOD_DOOR_X - 3.5;
      p.z = LIVING_WORLD_CONSTANTS.ROSEWOOD_DOOR_Z - 3.5;
      p.y = getTerrainHeight(p.x, p.z);
      p.vx = 0;
      p.vz = 0;
      p.vy = 0;
      this.worldVisuals.setAtmosphere(this.atmosphere, this.isSoftwareGl);
      this.updateCamera(this.sim.time, 0.016, true);
      this.audio.playAtmosphereChime();
      this.callbacks.onCombatLog?.({
        kind: 'system',
        tag: '[SUNAVESTA]:',
        message: 'Você saiu do Internato Rosewood de volta à floresta de Sunavesta.',
      });
      this.pushHudSnapshot(true);
      return true;
    }

    return false;
  }

  public acceptMarxContractAction(contractId: string): void {
    if (acceptMarxContract(this.livingWorld, contractId)) {
      this.playUiSfx('stack');
      const c = this.livingWorld.marxContracts.find((item) => item.id === contractId);
      if (c) {
        this.callbacks.onCombatLog?.({
          kind: 'system',
          tag: '[CONTRATO DO MARX]:',
          message: `Aceito: "${c.title}" (Recompensa: +${c.rewardGold} Ouro).`,
        });
      }
      this.pushHudSnapshot(true);
    }
  }

  public claimMarxContractAction(contractId: string): number {
    const gold = claimMarxContract(this.livingWorld, contractId);
    if (gold > 0) {
      this.audio.playAureoleBlessing();
      this.callbacks.onGoldReward?.(gold, 'Contrato de Caça do Marx');
      this.callbacks.onCombatLog?.({
        kind: 'clash',
        tag: '[OURO RECEBIDO • MARX]:',
        message: `Marx pagou +${gold} Ouro pelo contrato concluído!`,
      });
      this.pushHudSnapshot(true);
    }
    return gold;
  }

  public resetTerrainSculpt(): void {
    this.cachedGaeaHeightmap = null;
    this.worldVisuals.applyImportedHeightmap(null);
    this.worldVisuals.resetSculptedTerrain();
    this.regroundWorldActors();
    this.playUiSfx('stack');
    this.callbacks.onCombatLog?.({
      kind: 'system',
      tag: '[HEIGHTMAP RESETADO]:',
      message: 'Escultura e Heightmap Gaea restaurados ao relevo natural base de Sunavesta.',
    });
    this.renderFrame();
  }

  private raycastTerrainAtClient(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.buildPointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    _raycaster.setFromCamera(this.buildPointerNdc, this.camera);
    const hits = _raycaster.intersectObject(this.worldVisuals.terrainMesh, false);
    if (hits.length === 0) return null;
    return hits[0].point;
  }

  private getBuildRingColor(): number {
    if (this.terrainBuildConfig.mode === 'sculpt') {
      return this.terrainBuildConfig.sculptTool === 'lower' ? 0xe06050 : 0xe8bd76;
    }
    if (this.terrainBuildConfig.mode === 'splat') {
      if (this.terrainBuildConfig.splatLayer === 'grass') return 0x7cb85e;
      if (this.terrainBuildConfig.splatLayer === 'pine_needles') return 0xc28a46;
      if (this.terrainBuildConfig.splatLayer === 'rock') return 0xa7b3bd;
      return 0x8f6b4b;
    }
    return 0x58d486;
  }

  private applyBuildToolAtPoint(pt: THREE.Vector3, isInitialClick: boolean): void {
    const now = performance.now();
    const minInterval = this.terrainBuildConfig.mode === 'scatter' ? 140 : 32;
    if (!isInitialClick && now - this.lastBuildStrokeMs < minInterval) return;
    this.lastBuildStrokeMs = now;

    const cfg = this.terrainBuildConfig;
    if (cfg.mode === 'sculpt') {
      if (isInitialClick && cfg.sculptTool === 'flatten') {
        this.buildFlattenTargetY = pt.y;
      }
      const changed = this.worldVisuals.applySculptStroke(
        pt.x,
        pt.z,
        cfg.sculptTool,
        cfg.brushRadius,
        cfg.brushStrength,
        cfg.sculptTool === 'flatten' ? this.buildFlattenTargetY : undefined,
      );
      if (changed) {
        // Keep player & dummy feet firmly synced to sculpted relief in real time!
        const p = this.sim.player;
        const pGround = getTerrainHeight(p.x, p.z);
        if (!p.isSwimming && p.action !== 'jump' && p.action !== 'air_kick') {
          p.y = pGround;
        }
        this.sim.dummy.y = getTerrainHeight(this.sim.dummy.x, this.sim.dummy.z);
      }
    } else if (cfg.mode === 'splat') {
      const opacity = Math.max(0.08, Math.min(0.85, cfg.brushStrength * 0.42));
      this.worldVisuals.applySplatStroke(pt.x, pt.z, cfg.splatLayer, cfg.brushRadius, opacity);
    } else if (cfg.mode === 'scatter') {
      this.worldVisuals.scatterNatureProp(pt.x, pt.z, cfg.scatterKind);
      if (isInitialClick) this.playUiSfx('slide');
    }

    this.worldVisuals.updateBuildBrushPreview(
      true,
      pt.x,
      pt.z,
      cfg.mode === 'scatter' ? Math.min(12, cfg.brushRadius * 0.5) : cfg.brushRadius,
      this.getBuildRingColor(),
    );
  }

  public triggerAction(
    action: 'punch' | 'kick' | 'roll' | 'jump' | 'shield' | 'skillQ' | 'skillW' | 'skillE' | 'skillR',
  ): void {
    if (this.gameMode !== 'playing' || !this.tabActive) return;
    this.audio.unlockAmbience();
    if (action === 'punch') this.queuedPunch = true;
    else if (action === 'kick') this.queuedKick = true;
    else if (action === 'roll') this.queuedRoll = true;
    else if (action === 'jump') this.queuedJump = true;
    else if (action === 'shield') this.queuedShield = true;
    else if (action === 'skillQ') this.queuedSkillQ = true;
    else if (action === 'skillW') this.queuedSkillW = true;
    else if (action === 'skillE') this.queuedSkillE = true;
    else if (action === 'skillR') this.queuedSkillR = true;
  }

  public setTabActive(active: boolean): void {
    this.tabActive = active;
    if (!active) {
      this.heldKeys.clear();
      this.isPointerDown = false;
      if (this.pointerLocked) {
        document.exitPointerLock?.();
      }
      this.audio.setPaused(true);
    } else {
      this.audio.setPaused(this.gameMode === 'paused');
      window.setTimeout(() => this.handleResize(), 30);
    }
  }

  public triggerEmpiricalStrike(dmgType: 'AD' | 'AP' | 'TRUE'): void {
    const d = this.sim.dummy;
    d.hitFlash = 1.0;
    d.velTiltX += dmgType === 'TRUE' ? 12 : 8;
    d.velSpinY += dmgType === 'AP' ? 14 : -9;
    this.sim.cameraTrauma = Math.min(0.8, this.sim.cameraTrauma + 0.28);
    this.vfx.spawnKineticImpact(d.x, d.y + 3.2, d.z, dmgType !== 'AD');
    this.audio.playImpact(dmgType === 'TRUE' ? 'air_kick' : dmgType === 'AP' ? 'kick' : 'punch2', 3);
    this.pushHudSnapshot(true);
  }

  public triggerBladeClashReaction(choice: 'micro_step' | 'interrupt' | 'parry'): void {
    const p = this.sim.player;
    if (choice === 'micro_step') {
      p.z = Math.min(WORLD_CONSTANTS.WORLD_HALF_EXTENT - 4.0, p.z + 2.8);
      p.y = getTerrainHeight(p.x, p.z);
      this.vfx.spawnRollTrail(p.x, p.y, p.z, 0, 1);
      this.audio.playDodgeRoll();
    } else if (choice === 'interrupt') {
      this.queuedPunch = true;
      this.audio.playPunchSwing(true);
    } else {
      this.vfx.spawnShieldConjureBurst(p.x, p.y, p.z);
      this.audio.playShieldDeflect();
    }
    p.comboStacks = Math.min(p.maxStacks, p.comboStacks + 1);
    p.comboTimer = p.comboWindow;
    this.pushHudSnapshot(true);
  }

  public playUiSfx(kind: 'stack' | 'slide'): void {
    if (kind === 'stack') this.audio.playAtmosphereChime();
    else this.audio.playFootstep('stone');
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
    }
    if (this.tabActive) {
      this.renderFrame();
    }
  }

  private handlePointerLockChange = (): void => {
    const lockedNow = document.pointerLockElement === this.renderer.domElement;
    if (this.pointerLocked && !lockedNow) {
      this.lastPointerUnlockMs = performance.now();
    }
    this.pointerLocked = lockedNow;
    this.pushHudSnapshot(true);
  };

  private handleMouseMoveLocked = (e: MouseEvent): void => {
    if (!this.pointerLocked || this.gameMode !== 'playing' || !this.tabActive) return;
    if (this.cameraMode !== 'third_person' && this.cameraMode !== 'first_person') return;
    // Smooth 360° PC Mouse-Look (clamped delta guards against browser spike on lock entry)
    const mx = Math.max(-120, Math.min(120, e.movementX || 0));
    const my = Math.max(-120, Math.min(120, e.movementY || 0));
    const minPitch = this.cameraMode === 'first_person' ? -1.12 : -0.45;
    const maxPitch = this.cameraMode === 'first_person' ? 1.12 : 1.05;
    this.targetCamYaw -= mx * 0.0024;
    this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + my * 0.002, minPitch, maxPitch);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.tabActive) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    this.audio.unlockAmbience();
    const code = e.code;

    if (this.gameMode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.setGameMode('playing');
      }
      return;
    }

    // [ALT] releases PointerLock cursor immediately to click HUD menus without pausing
    if (code === 'AltLeft' || code === 'AltRight') {
      if (this.pointerLocked) {
        e.preventDefault();
        document.exitPointerLock?.();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (code === 'Escape' && this.modelStudio.isPropBrushActive()) {
        this.stopPropBrush();
        return;
      }
      if (code === 'Escape' && this.terrainBuildConfig.active) {
        this.setTerrainBuildConfig({ active: false });
        return;
      }
      if (code === 'Escape' && (this.pointerLocked || performance.now() - this.lastPointerUnlockMs < 220)) {
        if (this.pointerLocked) document.exitPointerLock?.();
        return;
      }
      this.setGameMode(this.gameMode === 'playing' ? 'paused' : 'playing');
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.gameMode !== 'playing') return;

    // Lock-On kept on Middle Mouse Click + [L] + HUD button so [Tab] cleanly toggles Dev Drawer!
    if (code === 'KeyL' && !e.repeat) {
      e.preventDefault();
      this.toggleLockOn();
      return;
    }

    if (code === 'KeyZ' && !e.repeat) {
      e.preventDefault();
      this.cycleCameraMode();
      return;
    }

    if (code === 'KeyG' && !e.repeat) {
      e.preventDefault();
      this.throwStoneAction();
      return;
    }

    if (code === 'KeyX' && !e.repeat) {
      e.preventDefault();
      this.fireActiveAmmoAction();
      return;
    }

    if (code === 'KeyF' && !e.repeat) {
      e.preventDefault();
      this.toggleFlashlight();
      return;
    }

    if (this.sim.player.lockedOn) {
      if (code === 'Digit1') {
        this.setLockOnZone('head');
        return;
      }
      if (code === 'Digit2') {
        this.setLockOnZone('torso');
        return;
      }
      if (code === 'Digit3') {
        this.setLockOnZone('arms');
        return;
      }
      if (code === 'Digit4') {
        this.setLockOnZone('legs');
        return;
      }
    } else {
      if (code === 'Digit1') {
        this.setCameraMode('third_person');
        return;
      }
      if (code === 'Digit2') {
        this.setCameraMode('duel');
        return;
      }
      if (code === 'Digit3') {
        this.setCameraMode('first_person');
        return;
      }
    }

    const isAlcyone = this.sim.player.heroId === 'alcyone';

    if (!e.repeat) {
      if (code === 'Space') {
        e.preventDefault();
        this.queuedJump = true;
      } else if (code === 'KeyC') {
        e.preventDefault();
        this.queuedRoll = true;
      } else if (code === 'KeyJ') {
        this.queuedPunch = true;
      } else if (code === 'KeyK') {
        this.queuedKick = true;
      } else if (code === 'KeyE') {
        e.preventDefault();
        // Priority: Context interaction ([E] Falar com Marx / Entrar ou Sair de Rosewood), else Hero [E] Skill!
        if (!this.triggerContextInteract()) {
          this.queuedSkillE = true;
        }
      } else if (code === 'KeyQ') {
        e.preventDefault();
        this.queuedSkillQ = true;
      } else if (code === 'KeyR') {
        e.preventDefault();
        this.queuedSkillR = true;
      } else if (code === 'KeyT') {
        e.preventDefault();
        if (isAlcyone) {
          this.queuedSkillW = true;
        } else {
          this.queuedShield = true;
        }
      }
    }

    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'ControlLeft' ||
      code === 'ControlRight'
    ) {
      if (e.ctrlKey || code === 'ControlLeft' || code === 'ControlRight' || code === 'Space') {
        e.preventDefault();
      }
      this.heldKeys.add(code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.heldKeys.clear();
    this.isPointerDown = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
      this.isPointerDown = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.gameMode !== 'playing' || !this.tabActive) return;
    this.audio.unlockAmbience();

    // v5.3 Click-to-Place Raycaster Prop Brush: Left-Click plants clone, Right-Click deletes prop (or orbits empty ground)
    if (this.modelStudio.isPropBrushActive()) {
      if (e.button === 0) {
        const pt = this.raycastTerrainAtClient(e.clientX, e.clientY);
        if (pt) {
          this.modelStudio.updatePropBrushHover(pt.x, pt.z);
          const planted = this.modelStudio.stampPropBrush();
          if (planted) {
            this.playUiSfx('stack');
            this.emitStudioSnapshot();
          }
        }
        return;
      }
      if (e.button === 2) {
        const deleted = this.modelStudio.removeWorldPropAtPointer(
          e,
          this.renderer.domElement,
          this.camera,
        );
        if (deleted) {
          this.playUiSfx('slide');
          this.callbacks.onCombatLog?.({
            kind: 'system',
            tag: '[OBJETO REMOVIDO]:',
            message: `"${deleted.fileName}" removido do cenário com Clique Direito.`,
          });
          this.emitStudioSnapshot();
          return;
        }
        // Right-drag on empty terrain orbits camera smoothly even while placing props
        this.isPointerDown = true;
        this.pointerButton = 2;
        this.pointerStartX = e.clientX;
        this.pointerStartY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.pointerDragged = true;
        return;
      }
    }

    // Interactive Terrain BUILD mode: Left-click sculpts/paints/scatters; Right-click orbits camera cleanly
    if (this.terrainBuildConfig.active) {
      if (e.button === 0) {
        this.isBuildPainting = true;
        this.buildFlattenTargetY = undefined;
        const pt = this.raycastTerrainAtClient(e.clientX, e.clientY);
        if (pt) {
          this.applyBuildToolAtPoint(pt, true);
        }
        return;
      }
      if (e.button === 2) {
        this.isPointerDown = true;
        this.pointerButton = 2;
        this.pointerStartX = e.clientX;
        this.pointerStartY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.pointerDragged = true;
        return;
      }
    }

    // Middle Mouse Click toggles Tactical Lock-On
    if (e.button === 1) {
      e.preventDefault();
      this.toggleLockOn();
      return;
    }

    // If PointerLock is already active, clicks immediately fire combat attacks!
    if (this.pointerLocked) {
      if (e.button === 0) this.queuedPunch = true;
      else if (e.button === 2) this.queuedKick = true;
      return;
    }

    // Mode 3 Raycast Selection: clicking directly on any placed 3D prop selects it without locking cursor
    if (e.button === 0) {
      const picked = this.modelStudio.pickWorldProp(e, this.renderer.domElement, this.camera);
      if (picked) {
        this.playUiSfx('slide');
        this.emitStudioSnapshot();
        return;
      }
    }

    // Clicking inside the 3D stage activates 360° PC Mouse-Look PointerLock
    if (e.button === 0 && (this.cameraMode === 'third_person' || this.cameraMode === 'first_person')) {
      try {
        const lockResult = this.renderer.domElement.requestPointerLock?.() as unknown as
          | Promise<void>
          | undefined;
        if (lockResult && typeof lockResult.catch === 'function') {
          lockResult.catch(() => {
            // Silently fall back to drag-orbit if browser blocks PointerLock
          });
        }
      } catch {
        // Fallback to drag-orbit seamlessly
      }
    }

    this.isPointerDown = true;
    this.pointerButton = e.button;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDragged = false;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.pointerLocked) return;

    // v5.3 Click-to-Place Raycaster Ghost Mesh tracking on terrain
    if (this.modelStudio.isPropBrushActive() && this.gameMode === 'playing' && this.tabActive) {
      if (this.isPointerDown && this.pointerButton === 2) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        if (this.cameraMode === 'third_person' || this.cameraMode === 'first_person') {
          const minPitch = this.cameraMode === 'first_person' ? -1.12 : -0.45;
          const maxPitch = this.cameraMode === 'first_person' ? 1.12 : 1.05;
          this.targetCamYaw -= dx * 0.0055;
          this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + dy * 0.0045, minPitch, maxPitch);
        }
        return;
      }
      const pt = this.raycastTerrainAtClient(e.clientX, e.clientY);
      if (pt) {
        this.modelStudio.updatePropBrushHover(pt.x, pt.z);
      } else {
        this.modelStudio.hidePropBrushHover();
      }
      return;
    }

    if (this.terrainBuildConfig.active && this.gameMode === 'playing' && this.tabActive) {
      // Right-drag orbits camera in BUILD mode
      if (this.isPointerDown && this.pointerButton === 2) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        if (this.cameraMode === 'third_person' || this.cameraMode === 'first_person') {
          const minPitch = this.cameraMode === 'first_person' ? -1.12 : -0.45;
          const maxPitch = this.cameraMode === 'first_person' ? 1.12 : 1.05;
          this.targetCamYaw -= dx * 0.0055;
          this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + dy * 0.0045, minPitch, maxPitch);
        }
        return;
      }

      const pt = this.raycastTerrainAtClient(e.clientX, e.clientY);
      if (pt) {
        const previewRad =
          this.terrainBuildConfig.mode === 'scatter'
            ? Math.min(12, this.terrainBuildConfig.brushRadius * 0.5)
            : this.terrainBuildConfig.brushRadius;
        this.worldVisuals.updateBuildBrushPreview(true, pt.x, pt.z, previewRad, this.getBuildRingColor());
        if (this.isBuildPainting) {
          this.applyBuildToolAtPoint(pt, false);
        }
      } else {
        this.worldVisuals.updateBuildBrushPreview(false, 0, 0, 10, this.getBuildRingColor());
      }
      return;
    }

    if (!this.isPointerDown || this.gameMode !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY) > 6) {
      this.pointerDragged = true;
    }

    if (this.cameraMode === 'third_person' || this.cameraMode === 'first_person') {
      const minPitch = this.cameraMode === 'first_person' ? -1.12 : -0.45;
      const maxPitch = this.cameraMode === 'first_person' ? 1.12 : 1.05;
      this.targetCamYaw -= dx * 0.0055;
      this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + dy * 0.0045, minPitch, maxPitch);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isBuildPainting) {
      this.isBuildPainting = false;
      this.buildFlattenTargetY = undefined;
    }
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    if (
      this.gameMode !== 'playing' ||
      this.pointerLocked ||
      this.terrainBuildConfig.active ||
      this.modelStudio.isPropBrushActive()
    ) {
      return;
    }

    if (!this.pointerDragged) {
      if (this.pointerButton === 0 && e.button === 0) {
        this.queuedPunch = true;
      } else if (this.pointerButton === 2 || e.button === 2) {
        this.queuedKick = true;
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.gameMode !== 'playing') return;
    if (this.modelStudio.isPropBrushActive()) {
      e.preventDefault();
      if (e.shiftKey) {
        this.modelStudio.scalePropBrush(e.deltaY);
      } else {
        this.modelStudio.rotatePropBrush(e.deltaY);
      }
      this.emitStudioSnapshot();
      return;
    }
    if (this.sim.player.lockedOn) {
      e.preventDefault();
      this.setLockOnZone(cycleLockOnZone(this.sim.player.lockSelectedZone, e.deltaY));
      return;
    }
    if (this.cameraMode !== 'third_person') return;
    e.preventDefault();
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 4.2, 26.0);
  };

  private buildInputFrame(): InputFrame {
    let moveForward = 0;
    let moveRight = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveForward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveForward -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveRight += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveRight -= 1;

    const isDarkEnvironment =
      this.livingWorld.inRosewoodBasement ||
      this.atmosphere === 'violet_night' ||
      this.atmosphere === 'blood_moon' ||
      this.atmosphere === 'misty_woods';

    const isSamira = this.sim.player.heroId === 'samira';
    const frame: InputFrame = {
      moveForward,
      moveRight,
      jumpPressed: this.queuedJump,
      jumpHeld: this.heldKeys.has('Space'),
      rollPressed: this.queuedRoll,
      punchPressed: this.queuedPunch,
      kickPressed: this.queuedKick,
      shieldPressed: this.queuedShield,
      sprintHeld: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight'),
      crouchHeld: this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight'),
      skillQPressed: !isSamira && this.queuedSkillQ,
      skillWPressed: !isSamira && this.queuedSkillW,
      skillEPressed: !isSamira && this.queuedSkillE,
      skillRPressed: !isSamira && this.queuedSkillR,
      samiraEneShiftPressed: isSamira && this.queuedSkillQ,
      samiraDancePressed: isSamira && this.queuedSkillE,
      samiraPontoFinalPressed: isSamira && this.queuedSkillR,
      isInDarkness: isDarkEnvironment,
      eneCostMultiplier: this.livingWorld.aureoleBlessed ? 0.8 : 1.0,
    };

    this.queuedJump = false;
    this.queuedRoll = false;
    this.queuedPunch = false;
    this.queuedKick = false;
    this.queuedShield = false;
    this.queuedSkillQ = false;
    this.queuedSkillW = false;
    this.queuedSkillE = false;
    this.queuedSkillR = false;
    return frame;
  }

  private updateCamera(time: number, dt: number, immediate = false): void {
    const p = this.sim.player;
    const d = this.sim.dummy;

    // Smooth Camera Spring Arm angular damping for silky PC Mouse-Look
    if (immediate) {
      this.camYaw = this.targetCamYaw;
      this.camPitch = this.targetCamPitch;
    } else {
      const angK = 1 - Math.exp(-16.0 * dt);
      this.camYaw += (this.targetCamYaw - this.camYaw) * angK;
      this.camPitch += (this.targetCamPitch - this.camPitch) * angK;
    }

    const baseFov = this.cameraMode === 'first_person' && this.gameMode !== 'title' ? 64 : 50;
    const targetFov =
      this.gameMode === 'title'
        ? 50
        : this.cameraMode === 'third_person' || this.cameraMode === 'first_person'
          ? baseFov +
            p.speedNorm * (this.cameraMode === 'first_person' ? 4.5 : 5.5) +
            (p.action === 'roll' || p.action === 'e_shadow_dash' ? 3.5 : 0) +
            p.transformExpand * 3.5
          : baseFov;
    if (immediate) {
      this.currentFov = targetFov;
    } else {
      this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-5.5 * dt));
    }
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.gameMode === 'title') {
      const sway = Math.sin(time * 0.25) * 0.65;
      _desiredCamPos.set(3.2 + sway, p.y + 4.4 + Math.sin(time * 0.2) * 0.2, p.z + 15.0);
      _desiredLookAt.set(0, p.y + 24.0, WORLD_CONSTANTS.GATE_Z);
    } else if (this.cameraMode === 'first_person') {
      if (p.lockedOn) {
        const toPlayerX = p.x - p.lockTargetX;
        const toPlayerZ = p.z - p.lockTargetZ;
        if (Math.hypot(toPlayerX, toPlayerZ) > 0.5) {
          const desiredLockYaw = Math.atan2(toPlayerX, toPlayerZ);
          let diff = desiredLockYaw - this.targetCamYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.targetCamYaw += diff * (1 - Math.exp(-7.5 * dt));
        }
      }

      // True eye-level placement (4.3u character height => ~3.83u eye line; lowers on crouch; lifted cleanly above surf when swimming)
      const eyeY = p.isSwimming
        ? Math.max(p.y + 3.45, WATER_LEVEL + 0.78)
        : p.y + WORLD_CONSTANTS.CHARACTER_HEIGHT * 0.89 - p.crouchBlend * 1.15;
      let bobV = 0;
      let bobH = 0;
      if (p.grounded && p.speedNorm > 0.08) {
        bobV = Math.sin(p.walkDistance * 1.25) * 0.11 * p.speedNorm;
        bobH = Math.cos(p.walkDistance * 0.625) * 0.055 * p.speedNorm;
      } else if (p.isSwimming) {
        bobV = Math.sin(time * 2.4) * 0.06;
      }

      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const cosP = Math.cos(this.camPitch);
      const fwdX = -Math.sin(this.camYaw) * cosP;
      const fwdY = -Math.sin(this.camPitch);
      const fwdZ = -Math.cos(this.camYaw) * cosP;

      _desiredCamPos.set(p.x + rightX * bobH, eyeY + bobV, p.z + rightZ * bobH);
      _desiredLookAt.set(
        _desiredCamPos.x + fwdX * 24.0,
        _desiredCamPos.y + fwdY * 24.0,
        _desiredCamPos.z + fwdZ * 24.0,
      );
    } else if (this.cameraMode === 'third_person') {
      if (p.lockedOn) {
        const toPlayerX = p.x - p.lockTargetX;
        const toPlayerZ = p.z - p.lockTargetZ;
        if (Math.hypot(toPlayerX, toPlayerZ) > 0.5) {
          const desiredLockYaw = Math.atan2(toPlayerX, toPlayerZ);
          let diff = desiredLockYaw - this.targetCamYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.targetCamYaw += diff * (1 - Math.exp(-5.2 * dt));
        }
      }

      // Over-the-Right-Shoulder Framing (Reference Match: character framed in LEFT THIRD from thighs to crown, right two-thirds wide open forward!)
      const anchorTargetX = p.x;
      const anchorTargetY = p.y + WORLD_CONSTANTS.CHARACTER_HEIGHT * 0.72 - p.crouchBlend * 0.85;
      const anchorTargetZ = p.z;
      if (immediate) {
        _springAnchor.set(anchorTargetX, anchorTargetY, anchorTargetZ);
      } else {
        const springK = 1 - Math.exp(-10.5 * dt);
        _springAnchor.x += (anchorTargetX - _springAnchor.x) * springK;
        _springAnchor.y += (anchorTargetY - _springAnchor.y) * springK;
        _springAnchor.z += (anchorTargetZ - _springAnchor.z) * springK;
      }

      const effectiveDist =
        this.camDist +
        p.transformExpand * 1.8 +
        (this.sim.sandbox.showBlockRuler ? 4.5 : 0);
      const effectivePitch =
        this.camPitch + (this.sim.sandbox.showBlockRuler ? 0.16 : 0);

      const horizDist = Math.cos(effectivePitch) * effectiveDist;
      const vertDist = Math.sin(effectivePitch) * effectiveDist;
      const unitRightX = Math.cos(this.camYaw);
      const unitRightZ = -Math.sin(this.camYaw);
      const shoulderOffset = 1.65;

      const pitchLookOffset = -Math.sin(effectivePitch) * 14.0;
      _desiredLookAt.set(
        _springAnchor.x + unitRightX * 1.48 - Math.sin(this.camYaw) * 18.0,
        _springAnchor.y + 0.35 + pitchLookOffset,
        _springAnchor.z + unitRightZ * 1.48 - Math.cos(this.camYaw) * 18.0,
      );
      _desiredCamPos.set(
        _springAnchor.x + Math.sin(this.camYaw) * horizDist + unitRightX * shoulderOffset,
        _springAnchor.y + 0.45 + vertDist,
        _springAnchor.z + Math.cos(this.camYaw) * horizDist + unitRightZ * shoulderOffset,
      );

      if (!this.livingWorld.inRosewoodInterior) {
        _rayOrigin.copy(_springAnchor);
        _rayDir.subVectors(_desiredCamPos, _rayOrigin);
        const maxLen = _rayDir.length();
        if (maxLen > 0.1) {
          _rayDir.divideScalar(maxLen);
          _raycaster.set(_rayOrigin, _rayDir);
          _raycaster.far = maxLen;
          const hits = _raycaster.intersectObjects(this.worldVisuals.collidableMeshes, false);
          if (hits.length > 0 && hits[0].distance < maxLen) {
            const pullDist = Math.max(2.8, hits[0].distance - 0.8);
            _desiredCamPos.copy(_rayOrigin).addScaledVector(_rayDir, pullDist);
          }
        }

        const camGround = Math.max(getTerrainHeight(_desiredCamPos.x, _desiredCamPos.z), WATER_LEVEL);
        if (_desiredCamPos.y < camGround + 1.1) {
          _desiredCamPos.y = camGround + 1.1;
        }
      } else {
        const floorY = getRosewoodInteriorHeight(_desiredCamPos.x, _desiredCamPos.z);
        const maxWallX =
          _desiredCamPos.z < LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_END_Z
            ? 20.0
            : _desiredCamPos.z < LIVING_WORLD_CONSTANTS.INTERIOR_STAIR_START_Z
              ? 4.8
              : 10.2;
        _desiredCamPos.x = Math.max(-maxWallX, Math.min(maxWallX, _desiredCamPos.x));
        _desiredCamPos.z = Math.max(
          LIVING_WORLD_CONSTANTS.INTERIOR_BASEMENT_MIN_Z + 1.0,
          Math.min(LIVING_WORLD_CONSTANTS.INTERIOR_EXIT_Z + 0.6, _desiredCamPos.z),
        );
        _desiredCamPos.y = Math.max(floorY + 1.2, Math.min(floorY + 9.2, _desiredCamPos.y));
      }

      if (p.grounded && p.speedNorm > 0.08) {
        const bobV = Math.sin(p.walkDistance * 1.18) * 0.08 * p.speedNorm;
        const bobH = Math.cos(p.walkDistance * 0.59) * 0.045 * p.speedNorm;
        _desiredCamPos.y += bobV;
        _desiredCamPos.x += unitRightX * bobH;
        _desiredCamPos.z += unitRightZ * bobH;
        _desiredLookAt.y += bobV * 0.45;
      }
    } else {
      const midX = (p.x + d.x) * 0.5;
      const midZ = (p.z + d.z) * 0.5;
      const dx = d.x - p.x;
      const dz = d.z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      const perpX = -dz / len;
      const perpZ = dx / len;
      const duelDist = Math.max(10.5, Math.min(20.5, len * 0.85 + 7.5));
      _desiredCamPos.set(
        midX + perpX * duelDist,
        Math.max(p.y, d.y) + 5.4,
        midZ + perpZ * duelDist,
      );
      _desiredLookAt.set(midX, Math.max(p.y, d.y) + 3.0, midZ);
    }

    if (immediate || (this.cameraMode === 'first_person' && this.gameMode !== 'title')) {
      this.camera.position.copy(_desiredCamPos);
      _currentLookAt.copy(_desiredLookAt);
    } else {
      const posK = 1 - Math.exp(-8.4 * dt);
      const lookK = 1 - Math.exp(-12.0 * dt);
      this.camera.position.lerp(_desiredCamPos, posK);
      _currentLookAt.lerp(_desiredLookAt, lookK);
    }

    // Impact Screen-Shake (active even during 50ms Hit-Stop!)
    const traumaSq = this.sim.cameraTrauma * this.sim.cameraTrauma;
    if (traumaSq > 0.001) {
      const shake = traumaSq * 0.48;
      this.camera.position.x += Math.sin(time * 58) * shake;
      this.camera.position.y += Math.cos(time * 67) * shake * 0.72;
    }

    this.camera.lookAt(_currentLookAt);
  }

  private renderFrame(): void {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private pushHudSnapshot(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushTime < 85) return;
    this.lastHudPushTime = now;

    const p = this.sim.player;
    const d = this.sim.dummy;
    const rect = this.container.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;

    const projectedPopups: DamagePopup[] = [];
    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      _projVec.set(pop.wx, pop.wy + pop.age * 1.35, pop.wz);
      _projVec.project(this.camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        projectedPopups.push({
          id: pop.id,
          amount: pop.amount,
          kind: pop.kind,
          label: pop.label,
          screenX: (_projVec.x * 0.5 + 0.5) * w,
          screenY: (-_projVec.y * 0.5 + 0.5) * h,
          age: pop.age,
          duration: pop.duration,
        });
      }
    }

    const dummyDistance = Math.hypot(p.x - d.x, p.z - d.z);
    const dummyDistanceBlocks = unitsToBlocks(dummyDistance);
    const ttk = computeTtkMetrics(this.sim.combatTotalDamage, this.sim.combatTimer, d.hp);

    this.callbacks.onHudUpdate({
      heroId: p.heroId,
      transformed: p.transformed,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      ene: Math.round(p.ene),
      maxEne: p.maxEne,
      stamina: Math.round(p.stamina),
      maxStamina: p.maxStamina,
      shieldActive: p.shieldActive,
      shieldEnergy: Math.round(p.shieldEnergy),
      comboCount: p.comboCount,
      comboStacks: p.comboStacks,
      maxStacks: p.maxStacks,
      comboTimerRatio: p.comboWindow > 0 ? p.comboTimer / p.comboWindow : 0,
      lastMoveLabel: p.lastMoveLabel,
      actionState: p.action,
      dummyHp: Math.round(d.hp),
      dummyMaxHp: d.maxHp,
      dummyTotalDamage: d.totalDamage,
      dummyLastHit: d.lastHitDamage,
      dummyHitCount: d.hitCount,
      dummyDistance: Number(dummyDistance.toFixed(1)),
      dummyDistanceBlocks: Number(dummyDistanceBlocks.toFixed(1)),
      dummyBleeding: d.bleedTimer > 0,
      bleedTimer: Number(d.bleedTimer.toFixed(1)),
      dummyCounterTelegraph: Number(d.counterTelegraph.toFixed(2)),
      alcyoneStats: { ...this.sim.alcyoneStats },
      asStacks: p.asStacks,
      wallTimer: Number(this.sim.crimsonWall.timer.toFixed(1)),
      cooldowns: {
        q: Number(p.cdQ.toFixed(1)),
        w: Number(p.cdW.toFixed(1)),
        e: Number(p.cdE.toFixed(1)),
        r: Number(p.cdR.toFixed(1)),
      },
      ttkSec: ttk.elapsedSec,
      dps: ttk.dps,
      estKillSec: ttk.estimatedSecToKill,
      lastZoneLabel: p.lastZoneLabel,
      worldZoneLabel: this.livingWorld.inRosewoodBasement
        ? 'Internato Rosewood • 1º Andar Subterrâneo'
        : this.livingWorld.inRosewoodInterior
          ? 'Internato Rosewood • Corredor Interno'
          : worldZoneLabelAt(p.x, p.z),
      surfaceType: this.livingWorld.inRosewoodInterior ? 'stone' : getSurfaceTypeAt(p.x, p.z),
      isSwimming: p.isSwimming,
      inSwamp: p.inSwamp,
      waterDepth: Number(p.waterDepth.toFixed(1)),
      flashlightOn: this.flashlightOn,
      pointerLocked: this.pointerLocked,
      playerX: Number(p.x.toFixed(1)),
      playerZ: Number(p.z.toFixed(1)),
      lockedOn: p.lockedOn,
      lockSelectedZone: p.lockSelectedZone,
      lockZone: p.lockResolvedZone,
      lockZoneLabel: LOCK_ON_ZONE_SPECS[p.lockResolvedZone].label,
      lockZoneBonus: LOCK_ON_ZONE_SPECS[p.lockResolvedZone].bonusSummary,
      lockBehind: p.lockBehind,
      noiseRadiusBlocks: p.noiseRadiusBlocks,
      noiseTier: p.noiseTier,
      equipmentWeightKg: p.equipmentWeightKg,
      equipmentLoadLabel: p.equipmentLoadLabel,
      equipmentMsPct: Math.round(p.equipmentMsMult * 100),
      equipmentArBonus: p.equipmentArBonus,
      equipmentAdBonus: p.equipmentAdBonus,
      dummyAsDebuffSec: Number(d.asDebuffTimer.toFixed(1)),
      dummyMsDebuffSec: Number(d.msDebuffTimer.toFixed(1)),
      dummyStunSec: Number(d.stunTimer.toFixed(1)),
      persistentDecalCount: this.interactiveWorld.getPersistentDecalCount(),
      isSprinting: p.isSprinting,
      isCrouching: p.isCrouching,
      // v5.4 Samira Authorial Kit + Living World + Marx/Rosewood HUD Fields
      samiraEneFocus: p.samiraEneFocus,
      samiraFrictionStacks: p.samiraFriccaoStacks,
      samiraInDarkness: p.samiraShadowRegenActive,
      samiraDanceMode: p.samiraDanceMode,
      samiraEnemyIntent:
        this.livingWorld.engagedTargetIntent ??
        (p.samiraEneFocus === 'eyes'
          ? d.counterTelegraph > 0
            ? 'Contra-Ataque Iminente (Recuar/Aparar)'
            : 'Guarda Estável (Alvo de Treino)'
          : null),
      contextPrompt: getContextInteractionPrompt(this.livingWorld, p.x, p.z),
      inRosewoodInterior: this.livingWorld.inRosewoodInterior,
      inRosewoodBasement: this.livingWorld.inRosewoodBasement,
      aureoleBlessed: this.livingWorld.aureoleBlessed,
      aureoleGuilt: this.livingWorld.aureoleGuilt,
      aureoleCalmPct: Math.round(
        (this.livingWorld.aureole.calmProgress / LIVING_WORLD_CONSTANTS.AUREOLE_CALM_DURATION) * 100,
      ),
      activePredatorAlert: this.livingWorld.activeAlertText,
      brincalhaoCountdown: Number(this.livingWorld.brincalhaoCountdown.toFixed(1)),
      engagedLivingTargetName: this.livingWorld.engagedTargetName,
      engagedLivingTargetHp: Math.round(this.livingWorld.engagedTargetHp),
      engagedLivingTargetMaxHp: this.livingWorld.engagedTargetMaxHp,
      marxContracts: this.livingWorld.marxContracts.map((c) => ({ ...c })),
      popups: projectedPopups,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 10);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 180);
      }
    };
    this.frameId = window.setTimeout(poll, 10);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.gameMode === 'playing') {
      const input = this.buildInputFrame();
      let controlYaw = this.camYaw;
      if (this.cameraMode !== 'third_person' && this.cameraMode !== 'first_person') {
        const dx = this.camera.position.x - _currentLookAt.x;
        const dz = this.camera.position.z - _currentLookAt.z;
        controlYaw = Math.atan2(dx, dz);
      }
      if (this.cameraMode === 'first_person' && !this.sim.player.lockedOn) {
        this.sim.player.yaw = this.camYaw + Math.PI;
      }

      // Sync Lock-On coordinates to active target before stepping simulation
      if (this.sim.player.lockedOn) {
        const lt = this.getLockedTargetInfo();
        this.sim.player.lockTargetX = lt.x;
        this.sim.player.lockTargetZ = lt.z;
      }

      const events = stepWorldSimulation(this.sim, input, controlYaw, dt);
      const interactiveCb = this.createInteractiveCallbacks();

      // Organic Tank XP when moving under Heavy/Overweight armor load (Law 5)
      if (this.sim.player.equipmentWeightKg >= 35 && this.sim.player.groundSpeed > 1.5) {
        this.tankXpAccum += dt;
        if (this.tankXpAccum >= 3.0) {
          this.tankXpAccum -= 3.0;
          this.callbacks.onClassXpGain?.({ tankXp: 5 });
        }
      }

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'jump') {
          this.audio.playJump();
          this.vfx.spawnDustPuff(ev.x, ev.y, ev.z);
        } else if (ev.type === 'land') {
          this.audio.playLand(ev.surface || 'stone');
          this.vfx.spawnDustPuff(ev.x, ev.y, ev.z);
        } else if (ev.type === 'footstep') {
          this.audio.playFootstep(ev.surface || 'stone');
          if (ev.wetFootprint) {
            this.interactiveWorld.spawnPersistentDecal('wet_footprint', ev.x, ev.z, this.sim.player.yaw, 1.0);
          }
        } else if (ev.type === 'water_ripple') {
          this.worldVisuals.spawnWaterRipple(ev.x, ev.z, ev.rippleScale ?? 1.0);
        } else if (ev.type === 'swim_stroke') {
          this.audio.playSwimStroke(Boolean(ev.swimMoving));
        } else if (ev.type === 'roll') {
          this.audio.playDodgeRoll();
          this.vfx.spawnRollTrail(ev.x, ev.y, ev.z, ev.dirX || 0, ev.dirZ || -1);
          this.interactiveWorld.checkBreakDestructibles(ev.x, ev.z, 2.3, interactiveCb);
        } else if (ev.type === 'shield_open') {
          this.audio.playShieldOpen();
          this.vfx.spawnShieldConjureBurst(ev.x, this.sim.player.y, ev.z);
          this.pushHudSnapshot(true);
        } else if (ev.type === 'shield_close') {
          this.audio.playShieldClose();
          this.pushHudSnapshot(true);
        } else if (ev.type === 'shield_deflect') {
          this.audio.playShieldDeflect();
          this.vfx.spawnShieldDeflection(
            this.sim.player.x,
            this.sim.player.y,
            this.sim.player.z,
            ev.x,
            ev.y,
            ev.z,
            ev.dirX || 0,
            ev.dirZ || -1,
          );
          this.callbacks.onCombatLog?.({
            kind: 'shield',
            tag: '[ESCUDO ENE]',
            message: 'Domo Rúnico Hexagonal defletiu projétil arcano com onda de choque!',
          });
          this.popups.push({
            id: this.nextPopupId++,
            amount: 0,
            kind: 'shield',
            label: 'DEFLETIDO · ENE',
            wx: ev.x,
            wy: ev.y + 0.35,
            wz: ev.z,
            age: 0,
            duration: 0.9,
          });
          this.callbacks.onClassXpGain?.({ tankXp: 8 });
          this.pushHudSnapshot(true);
        } else if (ev.type === 'swing_punch') {
          this.audio.playPunchSwing(ev.attackKind === 'punch2');
          const anchor =
            ev.attackKind === 'punch2'
              ? this.samiraRig.leftFistAnchor
              : this.samiraRig.rightFistAnchor;
          anchor.getWorldPosition(_fistWorldPos);
          this.vfx.spawnKineticImpact(_fistWorldPos.x, _fistWorldPos.y, _fistWorldPos.z, false);
          this.checkExtraEnemyHits(7.2, 42, false);
          this.interactiveWorld.checkBreakDestructibles(
            this.sim.player.x + Math.sin(this.sim.player.yaw) * 2.2,
            this.sim.player.z + Math.cos(this.sim.player.yaw) * 2.2,
            2.4,
            interactiveCb,
          );
        } else if (ev.type === 'swing_kick') {
          this.audio.playKickSwing(ev.attackKind === 'air_kick');
          this.vfx.spawnKickWindArc(
            this.sim.player.x,
            this.sim.player.y + 2.5,
            this.sim.player.z,
            this.sim.player.yaw,
            ev.attackKind === 'air_kick',
          );
          this.checkExtraEnemyHits(8.0, 68, true);
          this.interactiveWorld.checkBreakDestructibles(
            this.sim.player.x + Math.sin(this.sim.player.yaw) * 2.5,
            this.sim.player.z + Math.cos(this.sim.player.yaw) * 2.5,
            2.8,
            interactiveCb,
          );
        } else if (ev.type === 'hit_dummy' && ev.attackKind && ev.damage) {
          const heavy = ev.attackKind === 'kick' || ev.attackKind === 'air_kick';
          this.audio.playImpact(ev.attackKind, ev.comboCount || 1);
          this.vfx.spawnKineticImpact(ev.x, ev.y, ev.z, heavy);
          this.interactiveWorld.spawnPersistentDecal('blood', this.sim.dummy.x, this.sim.dummy.z, this.sim.player.yaw, heavy ? 1.25 : 0.95);
          this.callbacks.onClassXpGain?.({
            meleeXp: heavy ? 12 : 8,
            anatomyXp: this.sim.player.lockedOn || ev.zoneId === 'back' ? 10 : 0,
          });
          this.callbacks.onCombatLog?.({
            kind: heavy ? 'true' : 'ad',
            tag: heavy ? '[IMPACTO PESADO]' : '[GOLPE 3D AD]',
            message: `Causou ${ev.damage} (${ev.logMessage || ev.zoneLabel || 'Torso'}) no Alvo (Combo ${ev.comboCount || 1} • ${ev.stacks || 0} Stacks).`,
          });
          this.popups.push({
            id: this.nextPopupId++,
            amount: ev.damage,
            kind: ev.attackKind === 'air_kick' ? 'air' : heavy ? 'heavy' : 'ad',
            label: `${ev.zoneLabel || (ev.attackKind === 'air_kick' ? 'AÉREO' : heavy ? 'CHUTE' : 'AD')}${ev.stunned ? ' • STUN!' : ''}`,
            wx: this.sim.dummy.x + (Math.random() - 0.5) * 0.45,
            wy: ev.y + 0.45,
            wz: this.sim.dummy.z + (Math.random() - 0.5) * 0.45,
            age: 0,
            duration: 0.95,
          });
          this.pushHudSnapshot(true);
        } else if (
          ev.type === 'alcyone_aa' ||
          ev.type === 'alcyone_q_leap' ||
          ev.type === 'alcyone_q_pull' ||
          ev.type === 'alcyone_e_dash' ||
          ev.type === 'alcyone_e_backstab'
        ) {
          const isTr = this.sim.player.transformed;
          this.vfx.spawnAlcyoneSlash(ev.x, ev.y, ev.z, this.sim.player.yaw, isTr);
          this.interactiveWorld.checkBreakDestructibles(
            this.sim.player.x + Math.sin(this.sim.player.yaw) * 3.0,
            this.sim.player.z + Math.cos(this.sim.player.yaw) * 3.0,
            isTr ? 4.2 : 3.0,
            interactiveCb,
          );
          if (ev.damage && ev.damage > 0) {
            this.audio.playImpact(
              isTr || ev.type === 'alcyone_e_backstab' ? 'kick' : 'punch2',
              ev.comboCount || 2,
            );
            this.interactiveWorld.spawnPersistentDecal('blood', this.sim.dummy.x, this.sim.dummy.z, this.sim.player.yaw, isTr ? 1.35 : 1.0);
            this.callbacks.onClassXpGain?.({
              meleeXp: 11,
              anatomyXp: this.sim.player.lockedOn || ev.type === 'alcyone_e_backstab' ? 11 : 0,
            });
            this.popups.push({
              id: this.nextPopupId++,
              amount: ev.damage,
              kind:
                ev.damageType === 'AP_CRIT'
                  ? 'crit'
                  : ev.damageType === 'MIXED'
                    ? 'ap'
                    : 'ad',
              label: `${ev.damageType === 'AP_CRIT' ? 'AP CRÍTICO' : ev.zoneLabel || 'AD'}${ev.stunned ? ' • STUN!' : ''}`,
              wx: this.sim.dummy.x + (Math.random() - 0.5) * 0.65,
              wy: ev.y + 0.55,
              wz: this.sim.dummy.z + (Math.random() - 0.5) * 0.65,
              age: 0,
              duration: 1.05,
            });
          } else {
            this.audio.playPunchSwing(isTr);
          }
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind:
                ev.damageType === 'AP_CRIT'
                  ? 'ap'
                  : ev.damageType === 'MIXED'
                    ? 'true'
                    : 'ad',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'alcyone_w_wall') {
          this.audio.playShieldOpen();
          this.vfx.spawnTransformationBurst(ev.x, ev.y, ev.z, true);
          this.callbacks.onClassXpGain?.({ tankXp: 10 });
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: 'clash',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'alcyone_r_toggle') {
          this.audio.playShieldOpen();
          this.vfx.spawnTransformationBurst(ev.x, this.sim.player.y, ev.z, Boolean(ev.transformed));
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: ev.transformed ? 'ap' : 'system',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'alcyone_heal' && ev.healAmount) {
          this.vfx.spawnHealBurst(ev.x, this.sim.player.y, ev.z);
          this.popups.push({
            id: this.nextPopupId++,
            amount: ev.healAmount,
            kind: 'heal',
            label: '+HP',
            wx: ev.x,
            wy: ev.y,
            wz: ev.z,
            age: 0,
            duration: 0.9,
          });
        } else if (ev.type === 'dummy_counter_hit' && ev.damage) {
          this.audio.playImpact('kick', 1);
          this.vfx.spawnKineticImpact(ev.x, ev.y, ev.z, true);
          this.interactiveWorld.spawnPersistentDecal('blood', this.sim.player.x, this.sim.player.z, 0, 1.0);
          this.callbacks.onClassXpGain?.({ tankXp: 10 });
          this.popups.push({
            id: this.nextPopupId++,
            amount: ev.damage,
            kind: 'enemy',
            label: 'CONTRA-ATAQUE (AS 0%)',
            wx: ev.x,
            wy: ev.y + 0.4,
            wz: ev.z,
            age: 0,
            duration: 1.15,
          });
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: 'true',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'samira_ene_shift') {
          this.audio.playSamiraEneShift(ev.samiraFocus || this.sim.player.samiraEneFocus);
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: 'ap',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'samira_dance') {
          const isAtl = ev.samiraDanceMode === 'atlantic';
          this.audio.playSamiraDance(isAtl ? 'atlantic' : 'pacific');
          this.vfx.spawnKickWindArc(ev.x, ev.y + 1.8, ev.z, this.sim.player.yaw, isAtl);
          this.hitLivingWorldFromPlayer(
            isAtl ? 18.9 : 8.5,
            isAtl ? 44 : 38,
            isAtl ? 24 : 0,
            0,
            isAtl,
          );
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: isAtl ? 'true' : 'ad',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'samira_ponto_final') {
          this.audio.playSamiraPontoFinal();
          this.spawnPontoFinalOrb(ev.x, ev.y, ev.z, ev.dirX || 0, ev.dirZ || -1, ev.damage || 68);
          if (ev.logTag && ev.logMessage) {
            this.callbacks.onCombatLog?.({
              kind: 'ap',
              tag: ev.logTag,
              message: ev.logMessage,
            });
          }
          this.pushHudSnapshot(true);
        } else if (ev.type === 'dummy_defeated' && ev.logTag && ev.logMessage) {
          this.audio.playAtmosphereChime();
          this.callbacks.onCombatLog?.({
            kind: 'clash',
            tag: ev.logTag,
            message: ev.logMessage,
          });
          this.pushHudSnapshot(true);
        }
      }

      // Clamp player cleanly inside Internato Rosewood Interior + staircase + 1º Subterrâneo when indoors
      if (this.livingWorld.inRosewoodInterior) {
        const p = this.sim.player;
        const clamped = resolveRosewoodInteriorBounds(p.x, p.z);
        p.x = clamped.x;
        p.z = clamped.z;
        const floorY = getRosewoodInteriorHeight(p.x, p.z);
        if (p.y <= floorY + 0.25) {
          p.y = floorY;
          p.vy = Math.max(0, p.vy);
          p.grounded = true;
        }
        p.isSwimming = false;
        p.inSwamp = false;
        p.waterDepth = 0;
      }

      // Step Samira Ponto Final 3D Arcane Orbs (up to 14 Blocks / 29.4u)
      this.stepPontoFinalOrbs(dt);

      // Sync 3D HRTF Audio Listener & Step Living World AI (Gankis, Aureole, 5 Nocturnal Predators)
      this.camera.getWorldDirection(_camForward);
      this.audio.updateListener(
        this.sim.player.x,
        this.sim.player.y + 3.4,
        this.sim.player.z,
        _camForward.x,
        _camForward.z,
      );

      const pState = this.sim.player;
      const noisePct = Math.min(100, pState.noiseRadiusBlocks * 4.5);
      const livingEvents = stepLivingWorld(this.livingWorld, {
        dt,
        time: this.sim.time,
        playerX: pState.x,
        playerY: pState.y,
        playerZ: pState.z,
        playerYaw: pState.yaw,
        camFwdX: _camForward.x,
        camFwdZ: _camForward.z,
        playerNoiseLevel: noisePct,
        playerIsCrouching: pState.isCrouching,
        playerIsBlocking: pState.shieldActive,
        playerIsRolling: pState.action === 'roll' || pState.action === 'samira_dance',
        flashlightOn: this.flashlightOn,
        atmosphere: this.atmosphere,
        samiraEyesActive: pState.heroId === 'samira' && pState.samiraEneFocus === 'eyes',
        getGroundHeight: (x, z) =>
          this.livingWorld.inRosewoodInterior
            ? getRosewoodInteriorHeight(x, z)
            : getTerrainHeight(x, z),
      });
      this.processLivingWorldEvents(livingEvents);

      // Step v5.2 interactive stones, active ammo ballistics, 18B sound waves, shattering splinters & 90s persistent decals
      this.interactiveWorld.update(dt, this.collectInteractiveTargets(), interactiveCb);

      if (this.sim.player.action === 'roll' && Math.random() < 0.55) {
        this.vfx.spawnRollTrail(
          this.sim.player.x,
          this.sim.player.y,
          this.sim.player.z,
          this.sim.player.rollDirX,
          this.sim.player.rollDirZ,
        );
      }
      if (this.sim.player.shadowDash.active) {
        this.vfx.spawnShadowTrail(this.sim.player.x, this.sim.player.y, this.sim.player.z);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        this.popups[i].age += dt;
        if (this.popups[i].age >= this.popups[i].duration) {
          this.popups.splice(i, 1);
        }
      }
    } else if (this.gameMode === 'title') {
      this.sim.time += dt;
      this.sim.player.yaw = WORLD_CONSTANTS.SPAWN_YAW;
    }

    if (this.tabActive) {
      const p = this.sim.player;
      const groundY = this.livingWorld.inRosewoodInterior
        ? getRosewoodInteriorHeight(p.x, p.z)
        : getTerrainHeight(p.x, p.z);
      updateSamiraPose(this.samiraRig, p, this.sim.time, dt, groundY);
      this.livingVisuals.sync(this.livingWorld, this.sim.time, dt);
      // Hide the player's own 3D mesh & accessories in 1st-Person mode so head/hair never clips the lens
      this.samiraRig.root.visible = this.cameraMode !== 'first_person' || this.gameMode === 'title';
      this.worldVisuals.update(
        this.sim.time,
        dt,
        this.sim.dummy,
        this.renderer,
        p.x,
        p.y,
        p.z,
        p.yaw,
      );
      this.modelStudio.update(this.sim.time, dt);
      if (this.gameMode !== 'paused') {
        this.vfx.updateRunicShield(p.x, groundY, p.z, p.shieldExpand, dt);
        const slopePitch = Math.atan2(
          bridgeDeckHeightAt(p.z - 12) - bridgeDeckHeightAt(p.z + 12),
          24,
        );
        this.vfx.updateBlockRuler(p.x, groundY, p.z, this.sim.sandbox.showBlockRuler, slopePitch);
        this.vfx.updateBloodTrail(
          p.x,
          groundY,
          p.z,
          this.sim.dummy.x,
          this.sim.dummy.y,
          this.sim.dummy.z,
          this.sim.dummy.bleedTimer > 0,
        );
        this.vfx.updateCrimsonWall(this.sim.crimsonWall, dt);
        this.vfx.updateDummyCounterRing(
          this.sim.dummy.x,
          this.sim.dummy.y,
          this.sim.dummy.z,
          this.sim.dummy.counterTelegraph,
        );
        this.vfx.update(dt);
      }

      this.updateCamera(this.sim.time, dt, false);

      // Update 3D Anatomical Lock-On Reticle directly on target body
      if (p.lockedOn && this.gameMode === 'playing') {
        const lt = this.getLockedTargetInfo();
        this.interactiveWorld.updateLockOnReticle(
          true,
          lt.x,
          lt.y,
          lt.z,
          p.lockResolvedZone,
          this.camera.position,
          this.sim.time,
        );
      } else {
        this.interactiveWorld.updateLockOnReticle(
          false,
          0,
          0,
          0,
          'torso',
          this.camera.position,
          this.sim.time,
        );
      }

      // Aim clean physical SpotLight Flashlight [F] directly forward along Camera Look direction (1.35u ahead of hero so it NEVER lights their back!)
      if (this.flashlightOn) {
        this.camera.getWorldDirection(_camForward);
        const flashY = p.isSwimming ? Math.max(p.y + 3.25, WATER_LEVEL + 0.95) : p.y + 3.25;
        _flashOrigin.set(
          p.x + _camForward.x * 1.35,
          flashY,
          p.z + _camForward.z * 1.35,
        );
        this.worldVisuals.updateFlashlight(_flashOrigin, _camForward, this.sim.time);
      }

      this.renderFrame();

      if (this.gameMode === 'playing') {
        this.pushHudSnapshot(false);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (this.pointerLocked) {
      document.exitPointerLock?.();
    }

    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMoveLocked);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);

    this.audio.dispose();
    this.composer?.dispose();
    this.interactiveWorld.dispose();
    this.livingVisuals.dispose();
    this.modelStudio.dispose();
    this.samiraRig.dispose();
    this.worldVisuals.dispose();
    this.vfx.dispose();
    this.textures.dispose();

    const disposeMaterialTextures = (mat: THREE.Material) => {
      const m = mat as unknown as Record<string, unknown>;
      const texKeys = [
        'map',
        'normalMap',
        'roughnessMap',
        'metalnessMap',
        'aoMap',
        'emissiveMap',
        'alphaMap',
        'bumpMap',
        'displacementMap',
        'envMap',
        'lightMap',
      ];
      for (const k of texKeys) {
        const val = m[k];
        if (val && typeof (val as THREE.Texture).dispose === 'function') {
          (val as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    };

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const mat of mesh.material) {
            disposeMaterialTextures(mat);
          }
        } else {
          disposeMaterialTextures(mesh.material);
        }
      }
    });

    if (this.scene.background instanceof THREE.Texture) {
      this.scene.background.dispose();
    }
    if (this.scene.environment instanceof THREE.Texture) {
      this.scene.environment.dispose();
    }
    this.scene.background = null;
    this.scene.environment = null;
    this.scene.clear();

    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
  }

  private spawnPontoFinalOrb(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    damageAp: number,
  ): void {
    const geo = new THREE.SphereGeometry(0.62, 12, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 2.6,
      roughness: 0.15,
      metalness: 0.2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.pontoFinalOrbs.push({
      mesh,
      x,
      y,
      z,
      vx: dirX * 52.0,
      vz: dirZ * 52.0,
      traveled: 0,
      maxRange: 29.4, // 14 Blocos
      damageAp,
    });
  }

  private stepPontoFinalOrbs(dt: number): void {
    for (let i = this.pontoFinalOrbs.length - 1; i >= 0; i--) {
      const orb = this.pontoFinalOrbs[i];
      const stepDist = Math.hypot(orb.vx * dt, orb.vz * dt);
      orb.x += orb.vx * dt;
      orb.z += orb.vz * dt;
      orb.traveled += stepDist;
      orb.mesh.position.set(orb.x, orb.y, orb.z);
      orb.mesh.scale.setScalar(1 + Math.sin(orb.traveled * 0.8) * 0.16);

      const lwEvents: import('./livingWorldSim').LivingWorldEvent[] = [];
      const hitRes = applyPlayerHitToLivingWorld(
        this.livingWorld,
        {
          attackerX: orb.x,
          attackerZ: orb.z,
          attackerYaw: Math.atan2(orb.vx, orb.vz),
          rangeUnits: 3.4,
          rawPhysicalDamage: 0,
          rawSpiritualDamage: orb.damageAp,
          rawTrueDamage: 0,
          isRadialAoe: true,
        },
        lwEvents,
      );
      if (hitRes.hit) {
        this.processLivingWorldEvents(lwEvents);
        this.vfx.spawnKineticImpact(hitRes.targetX, hitRes.targetY, hitRes.targetZ, true);
        this.audio.playImpact('air_kick', 3);
        this.popups.push({
          id: this.nextPopupId++,
          amount: hitRes.damageApplied,
          kind: 'ap',
          label: 'PONTO FINAL [AP]',
          wx: hitRes.targetX,
          wy: hitRes.targetY + 0.6,
          wz: hitRes.targetZ,
          age: 0,
          duration: 1.1,
        });
      }

      if (hitRes.hit || orb.traveled >= orb.maxRange) {
        this.vfx.spawnKineticImpact(orb.x, orb.y, orb.z, true);
        this.scene.remove(orb.mesh);
        orb.mesh.geometry.dispose();
        (orb.mesh.material as THREE.Material).dispose();
        this.pontoFinalOrbs.splice(i, 1);
      }
    }
  }

  private hitLivingWorldFromPlayer(
    rangeUnits: number,
    ad: number,
    ap: number,
    trueDmg: number,
    isRadialAoe: boolean,
  ): void {
    const p = this.sim.player;
    const lwEvents: import('./livingWorldSim').LivingWorldEvent[] = [];
    const hitRes = applyPlayerHitToLivingWorld(
      this.livingWorld,
      {
        attackerX: p.x,
        attackerZ: p.z,
        attackerYaw: p.yaw,
        rangeUnits,
        rawPhysicalDamage: ad,
        rawSpiritualDamage: ap,
        rawTrueDamage: trueDmg,
        isRadialAoe,
      },
      lwEvents,
    );
    this.processLivingWorldEvents(lwEvents);
    if (hitRes.hit && !hitRes.parried) {
      this.vfx.spawnKineticImpact(hitRes.targetX, hitRes.targetY, hitRes.targetZ, isRadialAoe);
      this.audio.playImpact(isRadialAoe ? 'kick' : 'punch1', 2);
      this.popups.push({
        id: this.nextPopupId++,
        amount: hitRes.damageApplied,
        kind: isRadialAoe ? 'ap' : 'ad',
        label: hitRes.targetName.toUpperCase(),
        wx: hitRes.targetX,
        wy: hitRes.targetY + 0.5,
        wz: hitRes.targetZ,
        age: 0,
        duration: 1.0,
      });
    } else if (hitRes.parried) {
      this.audio.playShieldDeflect();
      if (p.heroId === 'samira') {
        p.samiraFriccaoStacks = Math.min(10, p.samiraFriccaoStacks + 1);
      }
      this.popups.push({
        id: this.nextPopupId++,
        amount: 0,
        kind: 'shield',
        label: 'APARADO • DESLIZE',
        wx: hitRes.targetX,
        wy: hitRes.targetY + 0.5,
        wz: hitRes.targetZ,
        age: 0,
        duration: 1.0,
      });
    }
  }

  private processLivingWorldEvents(
    events: import('./livingWorldSim').LivingWorldEvent[],
  ): void {
    const p = this.sim.player;
    for (const ev of events) {
      if (ev.type === 'spatial_audio' && ev.audioKind) {
        this.audio.playSpatialPredatorSound(ev.audioKind, ev.x ?? p.x, ev.y ?? p.y, ev.z ?? p.z);
      } else if (ev.type === 'player_damaged' && ev.damage) {
        p.hp = Math.max(1, p.hp - ev.damage);
        if (p.heroId === 'samira') {
          p.samiraFriccaoStacks = Math.min(10, p.samiraFriccaoStacks + 1);
        }
        this.sim.cameraTrauma = Math.min(0.85, this.sim.cameraTrauma + 0.34);
        this.audio.playImpact('kick', 1);
        this.popups.push({
          id: this.nextPopupId++,
          amount: ev.damage,
          kind: 'enemy',
          label: ev.sourceName || 'INIMIGO',
          wx: p.x,
          wy: p.y + 3.6,
          wz: p.z,
          age: 0,
          duration: 1.05,
        });
        if (ev.tag && ev.message) {
          this.callbacks.onCombatLog?.({ kind: 'true', tag: ev.tag, message: ev.message });
        }
        this.pushHudSnapshot(true);
      } else if (ev.type === 'aureole_blessed') {
        this.audio.playAureoleBlessing();
        if (ev.tag && ev.message) {
          this.callbacks.onCombatLog?.({ kind: 'shield', tag: ev.tag, message: ev.message });
        }
        this.pushHudSnapshot(true);
      } else if (ev.tag && ev.message) {
        this.callbacks.onCombatLog?.({
          kind: ev.type === 'ganki_parry' ? 'clash' : 'system',
          tag: ev.tag,
          message: ev.message,
        });
        this.pushHudSnapshot(true);
      }
    }
  }

  private checkExtraEnemyHits(rangeUnits: number, baseDamage: number, heavy: boolean): void {
    // Also apply directional frontal cone melee strike against Living World Wandering Gankis & Aureole!
    this.hitLivingWorldFromPlayer(rangeUnits, baseDamage, 0, 0, false);

    const p = this.sim.player;
    const hits = this.modelStudio.hitExtraEnemiesNear(p.x, p.z, rangeUnits, baseDamage);
    if (hits.length === 0) return;
    for (const h of hits) {
      this.vfx.spawnKineticImpact(h.x, h.y, h.z, heavy);
      this.audio.playImpact(heavy ? 'kick' : 'punch1', 1);
      this.popups.push({
        id: this.nextPopupId++,
        amount: h.damage,
        kind: heavy ? 'heavy' : 'ad',
        label: 'GANKI',
        wx: h.x,
        wy: h.y + 0.5,
        wz: h.z,
        age: 0,
        duration: 0.9,
      });
    }
    this.emitStudioSnapshot();
  }
}
