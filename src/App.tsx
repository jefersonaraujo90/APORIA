import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharactersView } from './components/wid/CharactersView';
import { Combat25DView } from './components/wid/Combat25DView';
import { EneDanceView } from './components/wid/EneDanceView';
import { Exploration2DView } from './components/wid/Exploration2DView';
import { BookView, ForgeView, MapView, ShopView } from './components/wid/ForgeMapShopBookViews';
import { GameplayView } from './components/wid/GameplayView';
import type { CombatLogEntry } from './components/wid/GameplayView';
import { GlobalTooltip } from './components/wid/GlobalTooltip';
import type { TooltipState } from './components/wid/GlobalTooltip';
import { InventoryView } from './components/wid/InventoryView';
import { MenuCommandWindowModal } from './components/wid/MenuCommandWindowModal';
import { StudioWorkshopView } from './components/wid/StudioWorkshopView';
import { WidTopHeader } from './components/wid/WidTopHeader';
import { INITIAL_AMMO_STOCK, ROSTER_DB } from './data/widDatabase';
import type {
  AmmoKey,
  CharDocView,
  EneZoneId,
  InvSubTab,
  SpiralQuality,
  WidTabId,
} from './data/widDatabase';
import type {
  PsxPaletteId,
  PsxSkyModeId,
  PsxWeapon3DId,
  PsxWeaponFinishId,
  PsxZoneId,
} from './data/psxAssets';
import { computeAlcyoneStats, DEFAULT_SANDBOX_CONFIG } from './game/alcyoneKit';
import type { PlayableHeroId, SandboxConfig } from './game/alcyoneKit';
import {
  DEFAULT_ENE_PHYSIOLOGY_STATE,
  type EnePhysiologyState,
} from './game/enePhysiology';
import { SunavestaGameEngine } from './game/engine';
import {
  loadEngineProjectFromStorage,
  saveEngineProjectToStorage,
  type AporiaEngineProjectV1,
  type WorldActorSpawn,
} from './game/aporiaEngine3d';
import type { Combat3DHitReport } from './components/wid/PsxExploration3D';
import {
  collectExplorationItem,
  EXPLORATION_ITEMS,
  type ExplorationTimeOfDay,
} from './game/exploration2d';
import {
  addItemToCharacterBag,
  consumeItemFromCharacterBag,
  CRPG_PARTY_ALL_IDS,
  loadPartyBagsFromLocalStorage,
  savePartyBagsToLocalStorage,
  transferItemBetweenBags,
  type CharacterBagItem,
  type PartyBagsState,
} from './game/partyBags';
import type {
  AttachedAccessoryInfo,
  AttachSocketId,
  ModelImportMode,
} from './game/glbImporter';
import {
  AENARA_SAVE_STORAGE_KEY,
  addForgeMaterials,
  AMMO_BALLISTICS,
  canCraftAmmoRecipe,
  computeEquipmentLoad,
  consumeForgeMaterialsForRecipe,
  FORGE_SUPPLY_PACKS,
  getCharacterCarryLimits,
  INITIAL_CLASS_XP,
  INITIAL_FORGE_MATERIALS,
  loadSaveFromLocalStorage,
  parseSavePayload,
  saveToLocalStorage,
  serializeSavePayload,
  WORLD_TELEPORT_LANDMARKS,
  type AenaraSavePayload,
  type ClassXpState,
  type ForgeMaterials,
  type SavedPlacedProp,
  type WorldRegionId,
} from './game/mechanicsV52';
import { uiAudio, type UiSfxKind } from './game/uiAudio';
import {
  createDefaultSwitches,
  loadMenuConfigFromLocalStorage,
  saveMenuConfigToLocalStorage,
  type MenuCommandConfig,
  type MenuCommonEventId,
} from './game/menuCommandEngine';
import type { ModelStudioSnapshot } from './game/modelStudioManager';
import type { ModelStudioHandlers } from './components/wid/ModelStudioPanel';
import type { TerrainBuildHandlers } from './components/wid/TerrainBuildPanel';
import {
  DEFAULT_TERRAIN_BUILD_CONFIG,
  type TerrainBuildConfig,
} from './game/terrainBuilder';
import type { AtmosphereId, CameraMode, GameMode, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  heroId: 'samira',
  transformed: false,
  hp: 320,
  maxHp: 320,
  ene: 1050,
  maxEne: 1050,
  stamina: 100,
  maxStamina: 100,
  shieldActive: false,
  shieldEnergy: 100,
  comboCount: 0,
  comboStacks: 0,
  maxStacks: 5,
  comboTimerRatio: 0,
  lastMoveLabel: '',
  actionState: 'idle',
  dummyHp: DEFAULT_SANDBOX_CONFIG.dummyMaxHp,
  dummyMaxHp: DEFAULT_SANDBOX_CONFIG.dummyMaxHp,
  dummyTotalDamage: 0,
  dummyLastHit: 0,
  dummyHitCount: 0,
  dummyDistance: 21.0,
  dummyDistanceBlocks: 10.5,
  dummyBleeding: false,
  bleedTimer: 0,
  dummyCounterTelegraph: 0,
  alcyoneStats: computeAlcyoneStats(DEFAULT_SANDBOX_CONFIG, false, 0, 0, false),
  asStacks: 0,
  wallTimer: 0,
  cooldowns: { q: 0, w: 0, e: 0, r: 0 },
  ttkSec: 0,
  dps: 0,
  estKillSec: null,
  lastZoneLabel: 'Auto',
  worldZoneLabel: 'Ponte de Sunavesta',
  surfaceType: 'stone',
  isSwimming: false,
  inSwamp: false,
  waterDepth: 0,
  flashlightOn: false,
  pointerLocked: false,
  playerX: 0,
  playerZ: 72.0,
  lockedOn: false,
  lockSelectedZone: 'torso',
  lockZone: 'torso',
  lockZoneLabel: 'TORSO',
  lockZoneBonus: '+3% Dano Final',
  lockBehind: false,
  noiseRadiusBlocks: 1,
  noiseTier: 'silencioso',
  equipmentWeightKg: 12.3,
  equipmentLoadLabel: 'Equilibrado',
  equipmentMsPct: 100,
  equipmentArBonus: 0,
  equipmentAdBonus: 14,
  dummyAsDebuffSec: 0,
  dummyMsDebuffSec: 0,
  dummyStunSec: 0,
  persistentDecalCount: 0,
  isSprinting: false,
  isCrouching: false,
  samiraEneFocus: 'legs',
  samiraFrictionStacks: 0,
  samiraInDarkness: false,
  samiraDanceMode: 'pacific',
  samiraEnemyIntent: null,
  contextPrompt: null,
  inRosewoodInterior: false,
  inRosewoodBasement: false,
  aureoleBlessed: false,
  aureoleGuilt: false,
  aureoleCalmPct: 0,
  activePredatorAlert: null,
  brincalhaoCountdown: 0,
  engagedLivingTargetName: null,
  engagedLivingTargetHp: 0,
  engagedLivingTargetMaxHp: 1,
  marxContracts: [],
  popups: [],
};

const INITIAL_LOG: CombatLogEntry = {
  id: 1,
  kind: 'system',
  tag: '[ENGINE v5.9]:',
  message:
    'Nova Direção de Arte Tátil (Petróleo, Terracota & Papel Quente), Diagrama Anatômico de ENE, Vitrine Ilustrada das 39 Armas e 15 Atributos Reais sincronizados.',
};

const EMPTY_TOOLTIP: TooltipState = {
  visible: false,
  x: 0,
  y: 0,
  title: '',
  tag: '',
  body: '',
};

const INITIAL_STUDIO: ModelStudioSnapshot = {
  characters: [],
  activeCharacterId: null,
  accessories: [],
  selectedAccessoryId: null,
  props: [],
  selectedPropId: null,
  propBrush: {
    active: false,
    sourcePropId: null,
    fileName: '',
    scale: 1.0,
    rotationDeg: 0,
  },
  enemies: [],
  activeEnemyId: null,
  extraEnemies: [],
};

export default function App() {
  const initialSave = useMemo(() => loadSaveFromLocalStorage(), []);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SunavestaGameEngine | null>(null);
  const saveFileInputRef = useRef<HTMLInputElement | null>(null);
  const nextLogIdRef = useRef<number>(2);

  // Core WID navigation & cross-tab state (ALL 8 TABS INTACT + hydrated from localStorage!)
  const [activeTab, setActiveTab] = useState<WidTabId>('GAME');
  const [activeCharId, setActiveCharId] = useState<string>(initialSave?.activeCharId ?? 'samira');
  const [playableHero, setPlayableHero] = useState<PlayableHeroId>(
    initialSave?.playableHero ?? (initialSave?.activeCharId === 'alcyone' ? 'alcyone' : 'samira'),
  );
  const [charDocView, setCharDocView] = useState<CharDocView>('full');
  const [invSub, setInvSub] = useState<InvSubTab>('WEAPONS');
  const [weaponId, setWeaponId] = useState<string>(
    initialSave?.weaponId ?? 'revolver_psx_sunavesta',
  );
  const [spiralQuality, setSpiralQuality] = useState<SpiralQuality>(
    initialSave?.spiralQuality ?? 'original',
  );
  const [eneZone, setEneZone] = useState<EneZoneId>(initialSave?.eneZone ?? 'OLHOS');
  const [enePhysiology, setEnePhysiology] = useState<EnePhysiologyState>(
    initialSave?.enePhysiology ?? DEFAULT_ENE_PHYSIOLOGY_STATE,
  );
  const [gold, setGold] = useState<number>(initialSave?.gold ?? 540);
  const [ownedShopItems, setOwnedShopItems] = useState<string[]>(initialSave?.ownedShopItems ?? []);
  const [equippedShopItems, setEquippedShopItems] = useState<string[]>(
    initialSave?.equippedShopItems ?? [],
  );
  const [ammoStock, setAmmoStock] = useState<Record<AmmoKey, number>>(
    initialSave?.ammoStock ?? INITIAL_AMMO_STOCK,
  );
  const [activeAmmo, setActiveAmmo] = useState<AmmoKey>(initialSave?.activeAmmo ?? 'obsidiana');
  const [forgeMaterials, setForgeMaterials] = useState<ForgeMaterials>(
    initialSave?.forgeMaterials ?? INITIAL_FORGE_MATERIALS,
  );
  const [classXp, setClassXp] = useState<ClassXpState>(initialSave?.classXp ?? INITIAL_CLASS_XP);
  const [savedPropsCache, setSavedPropsCache] = useState<SavedPlacedProp[]>(
    initialSave?.placedProps ?? [],
  );
  const [forgeLog, setForgeLog] = useState<string>(
    '[BANCADA PRONTA]: Selecione uma cápsula como Munição Ativa para disparar no Combate Tático 2.5D [X].',
  );
  const [selectedMapNode, setSelectedMapNode] = useState<string>('sol_poente');
  const [regionalNotice, setRegionalNotice] = useState<string | null>(null);
  const [selectedShopCat, setSelectedShopCat] = useState<string>('armas');
  const [merchantDialogue, setMerchantDialogue] = useState<string>(
    '"— Olhe com calma. Nenhuma peça original aqui tem réplica que preste."',
  );
  const [selectedBookVol, setSelectedBookVol] = useState<string>('livro_1');

  // Gameplay 3D & Sandbox v5.2 state
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [sandbox, setSandbox] = useState<SandboxConfig>(
    initialSave?.sandbox ? { ...DEFAULT_SANDBOX_CONFIG, ...initialSave.sandbox } : DEFAULT_SANDBOX_CONFIG,
  );
  const [terrainBuild, setTerrainBuild] = useState<TerrainBuildConfig>(DEFAULT_TERRAIN_BUILD_CONFIG);
  const [gameMode, setGameMode] = useState<GameMode>('playing');
  const [atmosphere, setAtmosphere] = useState<AtmosphereId>(initialSave?.atmosphere ?? 'day');
  const [cameraMode, setCameraMode] = useState<CameraMode>('third_person');
  const [muted, setMuted] = useState<boolean>(false);
  const [combatLogs, setCombatLogs] = useState<CombatLogEntry[]>([INITIAL_LOG]);
  const [clashOpen, setClashOpen] = useState<boolean>(false);
  const [tooltip, setTooltip] = useState<TooltipState>(EMPTY_TOOLTIP);
  const [studio, setStudio] = useState<ModelStudioSnapshot>(INITIAL_STUDIO);
  const [studioOpen, setStudioOpen] = useState<boolean>(false);
  const [studioBusyMode, setStudioBusyMode] = useState<ModelImportMode | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  // Save & Options Modal + Marx Cabin Contracts Modal + CGMZ Menu Command Window state
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false);
  const [marxDialogOpen, setMarxDialogOpen] = useState<boolean>(false);
  const [menuCommandOpen, setMenuCommandOpen] = useState<boolean>(false);
  const [menuCommandConfig, setMenuCommandConfig] = useState<MenuCommandConfig>(() =>
    loadMenuConfigFromLocalStorage(),
  );
  const [menuSwitches, setMenuSwitches] = useState<Record<number, boolean>>(() =>
    createDefaultSwitches(),
  );
  const [menuEventNotice, setMenuEventNotice] = useState<string | null>(null);
  const [visitedBookVols, setVisitedBookVols] = useState<string[]>(['livro_1']);
  const [partyBags, setPartyBags] = useState<PartyBagsState>(() => loadPartyBagsFromLocalStorage());
  const [partyVitals, setPartyVitals] = useState<
    Record<string, { hp: number; maxHp: number; ene: number; maxEne: number }>
  >(() => {
    const map: Record<string, { hp: number; maxHp: number; ene: number; maxEne: number }> = {};
    for (const id of CRPG_PARTY_ALL_IDS) {
      const ch = ROSTER_DB[id];
      if (!ch) continue;
      const maxHp = 220 + ch.stats.vigor * 28;
      const maxEne = 450 + ch.stats.ene * 120;
      map[id] = { hp: maxHp, maxHp, ene: maxEne, maxEne };
    }
    return map;
  });
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initialSave?.savedAtIso ?? null);
  const [saveStatusNote, setSaveStatusNote] = useState<string | null>(null);
  const [psxWeaponFinishId, setPsxWeaponFinishId] = useState<PsxWeaponFinishId>('oxidado');
  const [editMode, setEditMode] = useState<boolean>(false);
  const [explorationMode, setExplorationMode] = useState<'3d_psx' | '2d_classic'>('3d_psx');
  const [psxZoneId, setPsxZoneId] = useState<PsxZoneId>('floresta_yavanna');
  const [psxPaletteId, setPsxPaletteId] = useState<PsxPaletteId>('gotico_aenara');
  const [psxSkyMode, setPsxSkyMode] = useState<PsxSkyModeId>('atmospheric');
  const [explorationTimeOfDay, setExplorationTimeOfDay] = useState<ExplorationTimeOfDay>('manha');
  const [explorationFlashlightOn, setExplorationFlashlightOn] = useState<boolean>(false);
  const [engineProject, setEngineProject] = useState<AporiaEngineProjectV1>(() =>
    loadEngineProjectFromStorage(),
  );

  // v5.5: Complete 3D WebGL RAM Hibernation (OFF by default = 0 MB WebGL!) + 2D Exploration State
  const [lab3dEnabled, setLab3dEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('lab3d') === '1';
  });
  const [currentExplorationRoomId, setCurrentExplorationRoomId] = useState<string>(
    initialSave?.currentExplorationRoomId ?? 'rw_bedroom',
  );
  const [collectedExplorationItems, setCollectedExplorationItems] = useState<string[]>(
    initialSave?.collectedExplorationItems ?? [],
  );
  const [combat25dOpen, setCombat25dOpen] = useState<boolean>(false);
  const pendingTeleportRef = useRef<WorldRegionId | null>(null);

  const activeCharacter = ROSTER_DB[activeCharId] ?? ROSTER_DB.samira;
  const carryLimits = useMemo(() => getCharacterCarryLimits(activeCharacter.id), [activeCharacter.id]);
  const equipmentLoad = useMemo(
    () =>
      computeEquipmentLoad(
        weaponId,
        equippedShopItems,
        carryLimits.baseBodyWeightKg,
        carryLimits.maxPhysicalWeightKg,
      ),
    [weaponId, equippedShopItems, carryLimits.baseBodyWeightKg, carryLimits.maxPhysicalWeightKg],
  );

  const playGlobalSfx = useCallback((kind: UiSfxKind) => {
    uiAudio.play(kind);
  }, []);

  const handleToggleGlobalMute = useCallback(() => {
    const nextMuted = uiAudio.toggleMute();
    setMuted(nextMuted);
    if (engineRef.current) {
      // Sync 3D engine mute state only when Lab 3D happens to be mounted
      if (nextMuted !== muted) {
        engineRef.current.toggleMute();
      }
    }
  }, [muted]);

  const prependCombatLog = useCallback(
    (kind: CombatLogEntry['kind'], tag: string, message: string) => {
      const id = nextLogIdRef.current++;
      setCombatLogs((prev) => [{ id, kind, tag, message }, ...prev].slice(0, 36));
    },
    [],
  );

  // v5.5: Mount Three.js 3D Engine ONLY when Lab 3D Experimental is explicitly enabled (0 MB RAM by default!)
  useEffect(() => {
    if (!lab3dEnabled) {
      document.body.dataset.state = 'playing';
      document.body.dataset.engine3d = 'hibernated';
      return;
    }

    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SunavestaGameEngine(
      mount,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onModeChange: (mode) => {
          setGameMode(mode);
          document.body.dataset.state = mode;
        },
        onCameraModeChange: (mode) => setCameraMode(mode),
        onAtmosphereChange: (atm) => setAtmosphere(atm),
        onMuteChange: (isMuted) => setMuted(isMuted),
        onCombatLog: (notice) => {
          prependCombatLog(notice.kind, notice.tag, notice.message);
        },
        onStudioChange: (snapshot) => {
          setStudio(snapshot);
          setSavedPropsCache(engine.getSavedPlacedProps());
        },
        onClassXpGain: (delta) => {
          setClassXp((prev) => ({
            shooterXp: prev.shooterXp + (delta.shooterXp ?? 0),
            meleeXp: prev.meleeXp + (delta.meleeXp ?? 0),
            tankXp: prev.tankXp + (delta.tankXp ?? 0),
            anatomyXp: prev.anatomyXp + (delta.anatomyXp ?? 0),
            stonesHit: prev.stonesHit + (delta.stonesHit ?? 0),
            projectilesHit: prev.projectilesHit + (delta.projectilesHit ?? 0),
            destructiblesBroken: prev.destructiblesBroken + (delta.destructiblesBroken ?? 0),
          }));
        },
        onForgeMaterialDrop: (drop) => {
          setForgeMaterials((prev) => ({
            lascaFerro: prev.lascaFerro + (drop.lascaFerro ?? 0),
            chumbo: prev.chumbo + (drop.chumbo ?? 0),
            polvora: prev.polvora + (drop.polvora ?? 0),
          }));
        },
        onConsumeActiveAmmo: (key) => {
          setAmmoStock((prev) => ({
            ...prev,
            [key]: Math.max(0, (prev[key] ?? 0) - 1),
          }));
        },
        onMarxDialogOpen: () => {
          setMarxDialogOpen(true);
        },
        onGoldReward: (amount) => {
          setGold((g) => g + amount);
        },
      },
      'playing',
    );
    engineRef.current = engine;
    document.body.dataset.state = 'playing';
    document.body.dataset.engine3d = 'active';

    // Hydrate saved state cleanly onto engine right after mount
    const params = new URLSearchParams(window.location.search);
    if (initialSave) {
      if (initialSave.sandbox) engine.setSandboxConfig({ ...DEFAULT_SANDBOX_CONFIG, ...initialSave.sandbox });
      if (!params.get('atm') && initialSave.atmosphere) engine.setAtmosphere(initialSave.atmosphere);
      if (!params.get('loc') && initialSave.playerPos) {
        engine.setPlayerPosition(initialSave.playerPos.x, initialSave.playerPos.z);
      }
      engine.setEquipmentLoadout(initialSave.weaponId, initialSave.equippedShopItems);
      engine.setActiveAmmoState(
        initialSave.activeAmmo,
        initialSave.ammoStock[initialSave.activeAmmo] ?? 0,
      );
    }

    if (pendingTeleportRef.current) {
      engine.teleportToRegion(pendingTeleportRef.current);
      pendingTeleportRef.current = null;
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
      mount.innerHTML = '';
      document.body.dataset.engine3d = 'hibernated';
    };
  }, [lab3dEnabled, prependCombatLog, initialSave]);

  // Sync equipment load (weapon + equipped shop armor/gear) to 3D engine immediately!
  useEffect(() => {
    engineRef.current?.setEquipmentLoadout(weaponId, equippedShopItems);
  }, [weaponId, equippedShopItems, playableHero]);

  // Sync active ammo selection & stock count to 3D engine immediately!
  useEffect(() => {
    engineRef.current?.setActiveAmmoState(activeAmmo, ammoStock[activeAmmo] ?? 0);
  }, [activeAmmo, ammoStock]);

  // Build full permanent save payload (including activeCharId, ENE physiology, zone & spiral quality)
  const buildSavePayload = useCallback((): AenaraSavePayload => {
    const liveProps = engineRef.current?.getSavedPlacedProps() ?? savedPropsCache;
    return {
      version: 52,
      savedAtIso: new Date().toISOString(),
      gold,
      weaponId,
      ownedShopItems,
      equippedShopItems,
      activeAmmo,
      ammoStock,
      forgeMaterials,
      classXp,
      atmosphere,
      playerPos: { x: hud.playerX, z: hud.playerZ },
      sandbox,
      placedProps: liveProps.length > 0 ? liveProps : savedPropsCache,
      collectedExplorationItems,
      currentExplorationRoomId,
      activeCharId,
      playableHero,
      spiralQuality,
      eneZone,
      enePhysiology,
    };
  }, [
    gold,
    weaponId,
    ownedShopItems,
    equippedShopItems,
    activeAmmo,
    ammoStock,
    forgeMaterials,
    classXp,
    atmosphere,
    hud.playerX,
    hud.playerZ,
    sandbox,
    savedPropsCache,
    collectedExplorationItems,
    currentExplorationRoomId,
    activeCharId,
    playableHero,
    spiralQuality,
    eneZone,
    enePhysiology,
  ]);

  // Automatic debounced persistence to localStorage whenever core state changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const payload = buildSavePayload();
      if (saveToLocalStorage(payload)) {
        setLastSavedAt(payload.savedAtIso);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [buildSavePayload]);

  // Auto-save APORIA Engine 3D project (characters, custom maps, lights, portals, actors, audio)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveEngineProjectToStorage(engineProject);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [engineProject]);

  const handleUpdateEngineProject = useCallback(
    (updater: (prev: AporiaEngineProjectV1) => AporiaEngineProjectV1) => {
      setEngineProject((prev) => ({
        ...updater(prev),
        updatedAtIso: new Date().toISOString(),
      }));
    },
    [],
  );

  const handleReplaceEngineProject = useCallback(
    (next: AporiaEngineProjectV1) => {
      setEngineProject(next);
      saveEngineProjectToStorage(next);
      playGlobalSfx('confirm');
    },
    [playGlobalSfx],
  );

  const handleToggleCameraPerspective = useCallback(() => {
    playGlobalSfx('slide');
    setEngineProject((prev) => ({
      ...prev,
      cameraPerspective:
        prev.cameraPerspective === 'first_person' ? 'third_person' : 'first_person',
      updatedAtIso: new Date().toISOString(),
    }));
  }, [playGlobalSfx]);

  const handleCombatHit3D = useCallback((report: Combat3DHitReport) => {
    const res = report.result;
    if (!res.hit) return;
    setClassXp((prev) => ({
      ...prev,
      shooterXp: prev.shooterXp + (res.distanceBlocks > 3 ? 6 : 0),
      meleeXp: prev.meleeXp + (res.distanceBlocks <= 3 ? 6 : 0),
      anatomyXp:
        prev.anatomyXp +
        (res.zone === 'head' ? 10 : res.zone === 'back' ? 7 : 3),
      projectilesHit: prev.projectilesHit + (res.distanceBlocks > 3 ? 1 : 0),
    }));
  }, []);

  const handleEnemyDefeated3D = useCallback(
    (actor: WorldActorSpawn) => {
      playGlobalSfx('confirm');
      if (actor.goldReward > 0) {
        setGold((g) => g + actor.goldReward);
      }
      setForgeMaterials((prev) =>
        addForgeMaterials(prev, { lascaFerro: 2, chumbo: 1, polvora: 1 }),
      );
      prependCombatLog(
        'clash',
        '[ABATE 3D]:',
        `${actor.name} derrotado no mapa 3D (+${actor.goldReward} Ouro, +2 Ferro, +1 Chumbo, +1 Pólvora).`,
      );
    },
    [playGlobalSfx, prependCombatLog],
  );

  // Sync tab visibility with WebGL engine loop
  useEffect(() => {
    document.body.dataset.tab = activeTab;
    engineRef.current?.setTabActive(activeTab === 'GAME');
    if (activeTab !== 'SHOP') {
      setTooltip(EMPTY_TOOLTIP);
    }
  }, [activeTab]);

  const handleSelectTab = useCallback(
    (tab: WidTabId) => {
      setTooltip(EMPTY_TOOLTIP);
      setActiveTab(tab);
      playGlobalSfx('slide');
    },
    [playGlobalSfx],
  );

  // Global Console Keyboard Shortcuts: [ / ] (L1/R1), 1–9 (Direct Tabs), M (Global Mute), ESC (Close Modals)
  useEffect(() => {
    const TAB_ORDER: readonly WidTabId[] = [
      'GAME',
      'CHAR',
      'INV',
      'ENE',
      'FORGE',
      'MAP',
      'SHOP',
      'BOOK',
      'STUDIO',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (menuCommandOpen) {
          // Handled inside MenuCommandWindowModal (pop subcategory or close)
          return;
        }
        if (saveModalOpen) {
          e.preventDefault();
          setSaveModalOpen(false);
          playGlobalSfx('slide');
          return;
        }
        if (marxDialogOpen) {
          e.preventDefault();
          setMarxDialogOpen(false);
          playGlobalSfx('slide');
          return;
        }
        if (!isEditable && !clashOpen) {
          e.preventDefault();
          playGlobalSfx('confirm');
          setMenuCommandOpen(true);
        }
        return;
      }

      if (isEditable || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleGlobalMute();
        return;
      }

      if (menuCommandOpen || saveModalOpen || marxDialogOpen || clashOpen) return;

      // Avoid hijacking 1/2/3 inside Combat 2.5D Blade Clash
      if (e.key === '[') {
        e.preventDefault();
        const idx = TAB_ORDER.indexOf(activeTab);
        const next = TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
        handleSelectTab(next);
        return;
      }
      if (e.key === ']') {
        e.preventDefault();
        const idx = TAB_ORDER.indexOf(activeTab);
        const next = TAB_ORDER[(idx + 1) % TAB_ORDER.length];
        handleSelectTab(next);
        return;
      }

      if (!(activeTab === 'GAME' && combat25dOpen) && e.key >= '1' && e.key <= '9') {
        const targetTab = TAB_ORDER[Number(e.key) - 1];
        if (targetTab) {
          e.preventDefault();
          handleSelectTab(targetTab);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    combat25dOpen,
    menuCommandOpen,
    saveModalOpen,
    marxDialogOpen,
    clashOpen,
    handleSelectTab,
    handleToggleGlobalMute,
    playGlobalSfx,
  ]);

  const handleSelectPlayableHero = useCallback(
    (hero: PlayableHeroId) => {
      setPlayableHero(hero);
      setActiveCharId(hero);
      engineRef.current?.setPlayableHero(hero);
      prependCombatLog(
        hero === 'alcyone' ? 'ap' : 'system',
        hero === 'alcyone' ? '[ALCYONE 3D]:' : '[SAMIRA 3D]:',
        hero === 'alcyone'
          ? 'Cavaleiro Negro ativado! Armadura #0d1117, Runa Carmesim e Capa 3D articulada. Use [J/Q/T/E/R].'
          : 'Samira restaurada no palco 3D. Use [J/K/C], [Shift] Correr, [Ctrl] Agachar e [E] Escudo ENE.',
      );
    },
    [prependCombatLog],
  );

  const handleSelectChar = useCallback(
    (charId: string) => {
      if (!ROSTER_DB[charId]) return;
      setActiveCharId(charId);
      playGlobalSfx('slide');
      if (charId === 'alcyone') {
        setPlayableHero('alcyone');
        engineRef.current?.setPlayableHero('alcyone');
        prependCombatLog(
          'ap',
          '[ALCYONE 3D]:',
          'Cavaleiro Negro ativado no palco 3D! Use [J] Garras, [Q] Presas, [T] Muralha, [E] Sombras e [R] Manto (Tr.).',
        );
      } else if (charId === 'samira') {
        setPlayableHero('samira');
        engineRef.current?.setPlayableHero('samira');
      }
    },
    [prependCombatLog, playGlobalSfx],
  );

  const handleUpdateSandbox = useCallback((patch: Partial<SandboxConfig>) => {
    setSandbox((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setSandboxConfig(next);
      return next;
    });
  }, []);

  const handleResetFight = useCallback(() => {
    engineRef.current?.resetFight();
    prependCombatLog('system', '[SANDBOX]:', 'Cronômetro TTK, DPS, HP do Alvo e Stacks de AS reiniciados.');
  }, [prependCombatLog]);

  const handleOpenBladeClash = useCallback(() => {
    engineRef.current?.playUiSfx('slide');
    engineRef.current?.setCameraMode('duel');
    setClashOpen(true);
  }, []);

  const handleResolveBladeClash = useCallback(
    (choice: 'micro_step' | 'interrupt' | 'parry') => {
      setClashOpen(false);
      engineRef.current?.triggerBladeClashReaction(choice);
      if (choice === 'micro_step') {
        prependCombatLog(
          'clash',
          '[MICRO-ESPAÇAMENTO]:',
          'Recuou +1.1m para fora da lâmina de 2.3m! Golpe inimigo cortou o vento (+1 Stack Permanente).',
        );
      } else if (choice === 'interrupt') {
        prependCombatLog(
          'clash',
          '[CORTE DE TEMPO]:',
          'Interrompeu o giro inimigo antes de 0.60s com velocidade superior (+1 Stack Permanente).',
        );
      } else {
        prependCombatLog(
          'clash',
          '[PARRY DE EIXO]:',
          'Desviou o deslize da lâmina e abriu a guarda do alvo (+1 Stack Permanente).',
        );
      }
    },
    [prependCombatLog],
  );

  const handleShiftBodyEne = useCallback(
    (zone: EneZoneId) => {
      setEneZone(zone);
      playGlobalSfx('slide');
    },
    [playGlobalSfx],
  );

  const handleUpdateEnePhysiology = useCallback((patch: Partial<EnePhysiologyState>) => {
    setEnePhysiology((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCraftAmmo = useCallback(
    (key: AmmoKey, name: string) => {
      const check = canCraftAmmoRecipe(key, forgeMaterials);
      const nextMaterials = consumeForgeMaterialsForRecipe(key, forgeMaterials);
      if (!check.ok || !nextMaterials) {
        playGlobalSfx('error');
        setForgeLog(
          `[INSUMOS INSUFICIENTES — ${name}]: ${check.missingSummary}. Obtenha materiais vencendo duelos no Combate 2.5D ou comprando pacotes na aba MERCADOR.`,
        );
        return;
      }
      playGlobalSfx('stack');
      setForgeMaterials(nextMaterials);
      setAmmoStock((prev) => ({ ...prev, [key]: prev[key] + 2 }));
      setForgeLog(
        `[SÍNTESE CONCLUÍDA]: +2 unidades de ${name} forjadas (-${check.cost.lascaFerro} Ferro, -${check.cost.chumbo} Chumbo, -${check.cost.polvora} Pólvora).`,
      );
    },
    [forgeMaterials, playGlobalSfx],
  );

  const handleSelectActiveAmmo = useCallback(
    (key: AmmoKey) => {
      setActiveAmmo(key);
      playGlobalSfx('slide');
      setForgeLog(
        `[MUNIÇÃO ATIVA]: ${AMMO_BALLISTICS[key].label} equipada para disparo no Combate 2.5D e Palco [X].`,
      );
      prependCombatLog(
        'ap',
        '[MUNIÇÃO ATIVA X]:',
        `${AMMO_BALLISTICS[key].label} selecionada para disparo balístico.`,
      );
    },
    [prependCombatLog, playGlobalSfx],
  );

  const handleTeleportToRegion = useCallback(
    (regionId: WorldRegionId) => {
      const lm = WORLD_TELEPORT_LANDMARKS[regionId];
      playGlobalSfx('slide');
      if (lab3dEnabled && engineRef.current) {
        engineRef.current.teleportToRegion(regionId);
        setRegionalNotice(`[VIAGEM 3D CONCLUÍDA]: Posicionado em ${lm.label}.`);
      } else {
        const roomByRegion: Record<WorldRegionId, string> = {
          bridge: 'sv_gates',
          marx_cabin: 'sv_marx_cabin',
          lake: 'sv_coast',
          swamp: 'sv_forest_trail',
          manor: 'rw_courtyard',
          coast: 'sv_coast',
          north_woods: 'sv_forest_trail',
          east_giants: 'sv_tavern',
          south_meadow: 'sv_vinicas',
        };
        setCombat25dOpen(false);
        setCurrentExplorationRoomId(roomByRegion[regionId] ?? 'sv_gates');
        setRegionalNotice(`[VIAGEM CONCLUÍDA]: Posicionado em ${lm.label} na Exploração 2D.`);
      }
      setActiveTab('GAME');
    },
    [lab3dEnabled, playGlobalSfx],
  );

  const handleCollectExplorationItem = useCallback(
    (itemId: string) => {
      setCollectedExplorationItems((prev) => {
        const res = collectExplorationItem(prev, itemId);
        return res.added ? res.nextIds : prev;
      });
      const def = EXPLORATION_ITEMS[itemId];
      if (def) {
        const ownerId = CRPG_PARTY_ALL_IDS.includes(
          activeCharId as (typeof CRPG_PARTY_ALL_IDS)[number],
        )
          ? activeCharId
          : 'samira';
        setPartyBags((prev) => {
          const next = addItemToCharacterBag(prev, ownerId, {
            id: `relic_${def.id}`,
            name: def.name,
            compartment: 'I',
            category: 'reliquia',
            quantity: 1,
            weightKg: 0.2,
            iconKind: 'flower',
            description: def.description,
          });
          savePartyBagsToLocalStorage(next);
          return next;
        });
      }
    },
    [activeCharId],
  );

  const handleUseBagItem = useCallback(
    (charId: string, item: CharacterBagItem) => {
      const { nextBags, consumed } = consumeItemFromCharacterBag(partyBags, charId, item.id);
      if (!consumed) return;
      setPartyBags(nextBags);
      savePartyBagsToLocalStorage(nextBags);
      playGlobalSfx('stack');
      if (consumed.hpRestore || consumed.eneRestore) {
        setPartyVitals((prev) => {
          const cur = prev[charId];
          if (!cur) return prev;
          return {
            ...prev,
            [charId]: {
              ...cur,
              hp: Math.min(cur.maxHp, cur.hp + (consumed.hpRestore ?? 0)),
              ene: Math.min(cur.maxEne, cur.ene + (consumed.eneRestore ?? 0)),
            },
          };
        });
      }
    },
    [partyBags, playGlobalSfx],
  );

  const handleTransferBagItem = useCallback(
    (fromCharId: string, toCharId: string, item: CharacterBagItem) => {
      const { nextBags, moved } = transferItemBetweenBags(partyBags, fromCharId, toCharId, item.id);
      if (!moved) return;
      setPartyBags(nextBags);
      savePartyBagsToLocalStorage(nextBags);
      playGlobalSfx('slide');
    },
    [partyBags, playGlobalSfx],
  );

  const handleRestorePartyVitals = useCallback(() => {
    setPartyVitals((prev) => {
      const next: typeof prev = {};
      for (const [id, v] of Object.entries(prev)) {
        next[id] = { ...v, hp: v.maxHp, ene: v.maxEne };
      }
      return next;
    });
    playGlobalSfx('confirm');
  }, [playGlobalSfx]);

  const handleCollectPsxRelic = useCallback(
    (relic: { id: string; name: string; weightKg: number; description: string }) => {
      const ownerId = CRPG_PARTY_ALL_IDS.includes(
        activeCharId as (typeof CRPG_PARTY_ALL_IDS)[number],
      )
        ? activeCharId
        : 'samira';
      setPartyBags((prev) => {
        const next = addItemToCharacterBag(prev, ownerId, {
          id: relic.id,
          name: relic.name,
          compartment: 'I',
          category: 'reliquia',
          quantity: 1,
          weightKg: relic.weightKg,
          iconKind: 'blade',
          description: relic.description,
        });
        savePartyBagsToLocalStorage(next);
        return next;
      });
      playGlobalSfx('stack');
    },
    [activeCharId, playGlobalSfx],
  );

  const handleOpenInventoryWeapons3D = useCallback(
    (targetWeaponId?: string) => {
      const nextId = targetWeaponId ?? 'revolver_psx_sunavesta';
      setWeaponId(nextId);
      setInvSub('WEAPONS');
      setActiveTab('INV');
      playGlobalSfx('confirm');
    },
    [playGlobalSfx],
  );

  const handleRegionalAction = useCallback(
    (nodeId: string, actionLabel: string) => {
      playGlobalSfx('slide');
      if (actionLabel.includes('Aurora Boreal')) {
        engineRef.current?.setAtmosphere('violet_night');
        setActiveTab('GAME');
        prependCombatLog(
          'system',
          '[MAPA DE AENARA]:',
          'Clima Aurora Boreal (Noite Violeta) ativado.',
        );
        return;
      }
      if (actionLabel.includes('Família Brando')) {
        setActiveCharId('alyssa');
        setCharDocView('full');
        setActiveTab('CHAR');
        return;
      }
      if (actionLabel.includes('Cartazes de Procurado')) {
        setCharDocView('wanted');
        setActiveTab('CHAR');
        return;
      }
      setRegionalNotice(`[AÇÃO REGIONAL REGISTRADA — ${nodeId.toUpperCase()}]: ${actionLabel}`);
    },
    [prependCombatLog, playGlobalSfx],
  );

  const handleToggleEquipShopItem = useCallback(
    (name: string) => {
      playGlobalSfx('slide');
      setEquippedShopItems((prev) => {
        const already = prev.includes(name);
        const next = already ? prev.filter((item) => item !== name) : [...prev, name];
        prependCombatLog(
          'system',
          already ? '[DESEQUIPADO]:' : '[EQUIPADO]:',
          already
            ? `${name} removido — peso, MS e raio acústico recalculados.`
            : `${name} equipado! Peso real, velocidade (MS), AR/AD e emissão sonora atualizados em tempo real.`,
        );
        return next;
      });
    },
    [prependCombatLog, playGlobalSfx],
  );

  const handleBuyShopItem = useCallback(
    (name: string, cost: number) => {
      // Repeatable Forge Material Supply Packs grant materials directly without consuming an equipment slot
      const supplyPack = FORGE_SUPPLY_PACKS[name];
      if (supplyPack) {
        if (gold < cost) {
          playGlobalSfx('error');
          setMerchantDialogue(
            '"— Ouro insuficiente para os suprimentos de forja. Vença duelos ou contratos primeiro."',
          );
          return;
        }
        playGlobalSfx('stack');
        setGold((g) => g - cost);
        setForgeMaterials((prev) => addForgeMaterials(prev, supplyPack));
        const parts: string[] = [];
        if (supplyPack.lascaFerro > 0) parts.push(`+${supplyPack.lascaFerro} Ferro`);
        if (supplyPack.chumbo > 0) parts.push(`+${supplyPack.chumbo} Chumbo`);
        if (supplyPack.polvora > 0) parts.push(`+${supplyPack.polvora} Pólvora`);
        setMerchantDialogue(
          `"— Suprimentos entregues à bancada de forja: ${parts.join(', ')}."`,
        );
        setForgeLog(
          `[SUPRIMENTOS ADQUIRIDOS]: ${parts.join(' • ')} entregues pelo Mercador (-${cost} Ouro).`,
        );
        return;
      }

      if (ownedShopItems.includes(name)) {
        handleToggleEquipShopItem(name);
        return;
      }
      if (gold < cost) {
        playGlobalSfx('error');
        setMerchantDialogue(
          '"— Ouro insuficiente. Volte quando tiver cumprido algum contrato."',
        );
        return;
      }
      playGlobalSfx('stack');
      setGold((g) => g - cost);
      setOwnedShopItems((prev) => (prev.includes(name) ? prev : [...prev, name]));
      setEquippedShopItems((prev) => (prev.includes(name) ? prev : [...prev, name]));
      setMerchantDialogue(
        `"— Fechado. ${name} agora pertence a você e já foi equipado."`,
      );
      prependCombatLog(
        'clash',
        '[MERCADOR]:',
        `Comprou e equipou ${name} (-${cost} Ouro). Peso físico, MS, AR e ruído sincronizados!`,
      );
    },
    [gold, ownedShopItems, handleToggleEquipShopItem, prependCombatLog, playGlobalSfx],
  );

  const handleManualSaveLocal = useCallback(() => {
    const payload = buildSavePayload();
    if (saveToLocalStorage(payload)) {
      setLastSavedAt(payload.savedAtIso);
      setSaveStatusNote('Progresso, personagem ativo, fisiologia ENE e inventário salvos localmente.');
      playGlobalSfx('stack');
      prependCombatLog('system', '[SAVE LOCAL]:', 'Estado completo gravado no localStorage.');
    }
  }, [buildSavePayload, prependCombatLog, playGlobalSfx]);

  const handleExportSaveJson = useCallback(() => {
    const payload = buildSavePayload();
    saveToLocalStorage(payload);
    setLastSavedAt(payload.savedAtIso);
    const json = serializeSavePayload(payload);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aporia_aenara_save_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playGlobalSfx('stack');
    setSaveStatusNote('Arquivo aporia_aenara_save.json exportado com sucesso!');
    prependCombatLog('system', '[EXPORTAR SAVE .JSON]:', 'Save permanente baixado em formato .JSON.');
  }, [buildSavePayload, prependCombatLog, playGlobalSfx]);

  const handleImportSaveJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseSavePayload(text);
        if (!parsed) {
          setSaveStatusNote('Arquivo .JSON inválido ou corrompido.');
          return;
        }
        setGold(parsed.gold);
        setWeaponId(parsed.weaponId);
        setOwnedShopItems(parsed.ownedShopItems);
        setEquippedShopItems(parsed.equippedShopItems);
        setActiveAmmo(parsed.activeAmmo);
        setAmmoStock(parsed.ammoStock);
        setForgeMaterials(parsed.forgeMaterials);
        setClassXp(parsed.classXp);
        setAtmosphere(parsed.atmosphere);
        setSavedPropsCache(parsed.placedProps);
        setCollectedExplorationItems(parsed.collectedExplorationItems ?? []);
        setCurrentExplorationRoomId(parsed.currentExplorationRoomId ?? 'rw_bedroom');
        if (parsed.activeCharId && ROSTER_DB[parsed.activeCharId]) {
          setActiveCharId(parsed.activeCharId);
        }
        if (parsed.playableHero) {
          setPlayableHero(parsed.playableHero);
        }
        if (parsed.spiralQuality) {
          setSpiralQuality(parsed.spiralQuality);
        }
        if (parsed.eneZone) {
          setEneZone(parsed.eneZone);
        }
        if (parsed.enePhysiology) {
          setEnePhysiology(parsed.enePhysiology);
        }
        if (parsed.sandbox) {
          const mergedSb = { ...DEFAULT_SANDBOX_CONFIG, ...parsed.sandbox };
          setSandbox(mergedSb);
          engineRef.current?.setSandboxConfig(mergedSb);
        }
        engineRef.current?.setAtmosphere(parsed.atmosphere);
        engineRef.current?.setPlayerPosition(parsed.playerPos.x, parsed.playerPos.z);
        engineRef.current?.setEquipmentLoadout(parsed.weaponId, parsed.equippedShopItems);
        engineRef.current?.setActiveAmmoState(
          parsed.activeAmmo,
          parsed.ammoStock[parsed.activeAmmo] ?? 0,
        );
        saveToLocalStorage(parsed);
        setLastSavedAt(parsed.savedAtIso);
        setSaveStatusNote(
          `Save carregado: ${parsed.gold} Ouro, ${parsed.ownedShopItems.length} itens, personagem ${ROSTER_DB[parsed.activeCharId ?? 'samira']?.name ?? 'Samira'}.`,
        );
        playGlobalSfx('stack');
        prependCombatLog(
          'clash',
          '[CARREGAR SAVE .JSON]:',
          `Progresso restaurado (${parsed.gold} Ouro • Personagem ${ROSTER_DB[parsed.activeCharId ?? 'samira']?.name ?? 'Samira'}).`,
        );
      };
      reader.readAsText(file);
    },
    [prependCombatLog, playGlobalSfx],
  );

  const handleResetSave = useCallback(() => {
    try {
      window.localStorage.removeItem(AENARA_SAVE_STORAGE_KEY);
    } catch {
      // ignore storage restriction
    }
    setGold(540);
    setActiveCharId('samira');
    setPlayableHero('samira');
    setWeaponId('adagas_perola');
    setSpiralQuality('original');
    setEneZone('OLHOS');
    setEnePhysiology(DEFAULT_ENE_PHYSIOLOGY_STATE);
    setOwnedShopItems([]);
    setEquippedShopItems([]);
    setActiveAmmo('obsidiana');
    setAmmoStock(INITIAL_AMMO_STOCK);
    setForgeMaterials(INITIAL_FORGE_MATERIALS);
    setClassXp(INITIAL_CLASS_XP);
    setSavedPropsCache([]);
    setCollectedExplorationItems([]);
    setCurrentExplorationRoomId('rw_bedroom');
    setSandbox(DEFAULT_SANDBOX_CONFIG);
    engineRef.current?.setSandboxConfig(DEFAULT_SANDBOX_CONFIG);
    engineRef.current?.setAtmosphere('day');
    engineRef.current?.restartGame();
    playGlobalSfx('alert');
    setLastSavedAt(null);
    setSaveStatusNote('Save local limpo e campanha reiniciada para o estado padrão.');
  }, [playGlobalSfx]);

  const canCraftAnyAmmo = useMemo(() => {
    const keys: AmmoKey[] = ['azul', 'branca', 'carmesim', 'purpura', 'negra', 'obsidiana'];
    return keys.some((k) => canCraftAmmoRecipe(k, forgeMaterials).ok);
  }, [forgeMaterials]);

  const handleUpdateMenuConfig = useCallback((next: MenuCommandConfig) => {
    setMenuCommandConfig(next);
    saveMenuConfigToLocalStorage(next);
  }, []);

  const handleToggleMenuSwitch = useCallback((switchId: number) => {
    setMenuSwitches((prev) => ({
      ...prev,
      [switchId]: !prev[switchId],
    }));
  }, []);

  const handleRunMenuCommonEvent = useCallback(
    (eventId: MenuCommonEventId): string => {
      switch (eventId) {
        case 'meditate_ene': {
          setEneZone('OLHOS');
          setEnePhysiology((prev) => ({
            ...prev,
            relaxationPct: 100,
          }));
          playGlobalSfx('stack');
          const msg = `[MEDITAÇÃO ENE]: ${activeCharacter.name} atingiu 100% de Relaxamento Muscular (Paradoxo do Cérebro liberado) e focou nos OLHOS.`;
          setMenuEventNotice(msg);
          prependCombatLog('ap', '[EVENTO COMUM]:', msg);
          return msg;
        }
        case 'rest_sunavesta': {
          handleManualSaveLocal();
          playGlobalSfx('stack');
          const msg = `[DESCANSO EM SUNAVESTA]: Grupo estabilizado e ponto de progresso gravado (${gold} Ouro).`;
          setMenuEventNotice(msg);
          return msg;
        }
        case 'campaign_report': {
          const totalXp =
            classXp.shooterXp + classXp.meleeXp + classXp.tankXp + classXp.anatomyXp;
          const msg = `[RELATÓRIO]: ${activeCharacter.name} · ${gold} Ouro · ${ownedShopItems.length} itens · ${collectedExplorationItems.length} relíquias · ${visitedBookVols.length}/9 volumes · ${totalXp} XP Maestria.`;
          setMenuEventNotice(msg);
          return msg;
        }
        case 'export_save': {
          handleExportSaveJson();
          const msg = '[EXPORTAR SAVE]: Arquivo .JSON gerado para backup da campanha.';
          setMenuEventNotice(msg);
          return msg;
        }
        case 'reset_campaign': {
          handleResetSave();
          const msg = '[REINÍCIO]: Campanha restaurada para os parâmetros iniciais.';
          setMenuEventNotice(msg);
          return msg;
        }
      }
    },
    [
      activeCharacter.name,
      classXp,
      collectedExplorationItems.length,
      gold,
      handleExportSaveJson,
      handleManualSaveLocal,
      handleResetSave,
      ownedShopItems.length,
      playGlobalSfx,
      prependCombatLog,
      visitedBookVols.length,
    ],
  );

  const handleShowTooltip = useCallback(
    (e: React.MouseEvent, title: string, tag: string, body: string) => {
      setTooltip({ visible: true, x: e.clientX, y: e.clientY, title, tag, body });
    },
    [],
  );

  const handleMoveTooltip = useCallback((e: React.MouseEvent) => {
    setTooltip((prev) => (prev.visible ? { ...prev, x: e.clientX, y: e.clientY } : prev));
  }, []);

  const handleHideTooltip = useCallback(() => {
    setTooltip(EMPTY_TOOLTIP);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.setGameMode(gameMode === 'paused' ? 'playing' : 'paused');
  }, [gameMode]);

  const handleResetPosition = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleUpdateTerrainBuild = useCallback((patch: Partial<TerrainBuildConfig>) => {
    setTerrainBuild((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setTerrainBuildConfig(next);
      return next;
    });
    if (patch.active) {
      setStudioOpen(false);
    }
  }, []);

  const handleResetTerrainSculpt = useCallback(() => {
    engineRef.current?.resetTerrainSculpt();
    setTerrainBuild((prev) => ({ ...prev, gaeaHeightmapName: null }));
  }, []);

  const terrainBuildHandlers: TerrainBuildHandlers = useMemo(
    () => ({
      onLoadGaeaHeightmap: async (file) => {
        await engineRef.current?.loadGaeaHeightmapFile(file);
      },
      onClearGaeaHeightmap: () => {
        engineRef.current?.clearGaeaHeightmap();
      },
      onLoadTerrainPbr: async (files) => {
        return (await engineRef.current?.loadTerrainPbrFiles(files)) ?? [];
      },
      onLoadSky360: async (file) => {
        await engineRef.current?.loadCustomSky360File(file);
      },
      onClearSky360: () => {
        engineRef.current?.clearCustomSky360();
      },
      onLoadGroundLayerTexture: async (layer, file, isNormal) => {
        await engineRef.current?.loadGroundLayerTextureFile(layer, file, isNormal);
      },
      onReplaceGlobalGlb: async (kind, file) => {
        return (await engineRef.current?.replaceGlobalAssetsWithGlbFile(kind, file)) ?? 0;
      },
      onClearGlobalGlb: (kind) => {
        engineRef.current?.clearGlobalGlbReplacement(kind);
      },
    }),
    [],
  );

  const runStudioImport = useCallback(
    async (mode: ModelImportMode, task: (engine: SunavestaGameEngine) => Promise<void>) => {
      const engine = engineRef.current;
      if (!engine) return;
      setStudioBusyMode(mode);
      setStudioError(null);
      try {
        await task(engine);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erro ao importar arquivo 3D (.GLB/.GLTF/.OBJ/.FBX).';
        setStudioError(msg);
        prependCombatLog('system', '[ERRO 3D STUDIO]:', msg);
      } finally {
        setStudioBusyMode(null);
      }
    },
    [prependCombatLog],
  );

  const studioHandlers: ModelStudioHandlers = {
    onImportCharacters: (files) => {
      void runStudioImport('character', (engine) => engine.importCharacters(files));
    },
    onSelectCharacter: (id) => engineRef.current?.selectImportedCharacter(id),
    onUpdateCharacterTransform: (id, scale, rotDeg) =>
      engineRef.current?.updateImportedCharacterTransform(id, scale, rotDeg),
    onUpdateCharacterArmDrop: (id, armDropDeg) =>
      engineRef.current?.updateImportedCharacterArmDrop(id, armDropDeg),
    onSelectCharacterClip: (id, clipName) =>
      engineRef.current?.selectImportedCharacterClip(id, clipName),
    onRemoveCharacter: (id) => engineRef.current?.removeImportedCharacter(id),

    onImportAccessories: (files, socket: AttachSocketId) => {
      void runStudioImport('accessory', (engine) => engine.importBodyAccessories(files, socket));
    },
    onSelectAccessory: (id) => engineRef.current?.selectBodyAccessory(id),
    onUpdateAccessory: (id, patch: Partial<AttachedAccessoryInfo>) =>
      engineRef.current?.updateBodyAccessory(id, patch),
    onRemoveAccessory: (id) => engineRef.current?.removeBodyAccessory(id),

    onImportWorldProps: (files) => {
      void runStudioImport('prop', (engine) => engine.importWorldProps(files));
    },
    onSelectWorldProp: (id) => engineRef.current?.selectWorldProp(id),
    onUpdateWorldProp: (id, patch) => engineRef.current?.updateWorldProp(id, patch),
    onBringWorldPropInFront: (id) => engineRef.current?.bringWorldPropInFront(id),
    onDuplicateWorldProp: (id) => engineRef.current?.duplicateWorldProp(id),
    onSelectWorldPropClip: (id, clipName) => engineRef.current?.selectWorldPropClip(id, clipName),
    onRemoveWorldProp: (id) => engineRef.current?.removeWorldProp(id),
    onStartPropBrush: (id) => engineRef.current?.startPropBrush(id),
    onStopPropBrush: () => engineRef.current?.stopPropBrush(),

    onImportEnemies: (files, mode) => {
      void runStudioImport('enemy', (engine) => engine.importEnemies(files, mode));
    },
    onSelectMainEnemy: (id) => engineRef.current?.selectMainEnemy(id),
    onUpdateMainEnemyTransform: (id, scale, rotDeg) =>
      engineRef.current?.updateMainEnemyTransform(id, scale, rotDeg),
    onUpdateMainEnemyArmDrop: (id, armDropDeg) =>
      engineRef.current?.updateMainEnemyArmDrop(id, armDropDeg),
    onSelectMainEnemyClip: (id, clipName) => engineRef.current?.selectMainEnemyClip(id, clipName),
    onSpawnExtraFromMainEnemy: (id) => engineRef.current?.spawnExtraFromMainEnemy(id),
    onRemoveExtraEnemy: (id) => engineRef.current?.removeExtraEnemy(id),
  };

  return (
    <div className="w-screen h-screen bg-lux-bg text-lux-parchment overflow-hidden select-none flex flex-col">
      <GlobalTooltip tooltip={tooltip} />

      {/* MODAL GLOBAL: OPÇÕES & SAVE PERMANENTE (.rpg-window CLÁSSICO) */}
      {saveModalOpen ? (
        <div
          data-testid="save-options-modal"
          className="fixed inset-0 bg-[#04070d]/88 z-50 flex items-center justify-center p-4"
        >
          <div className="rpg-window w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3 gap-3">
              <div>
                <h2 className="rpg-label text-[18px] leading-tight">
                  OPÇÕES &amp; SAVE PERMANENTE
                </h2>
                <span className="rpg-text text-[14px] text-[#c8d6e5] block mt-0.5">
                  Atalhos: [ / ] Abas · 1–8 Salto · M Áudio · ESC Fechar
                </span>
              </div>
              <button
                type="button"
                data-testid="close-save-modal-btn"
                onClick={() => {
                  playGlobalSfx('slide');
                  setSaveModalOpen(false);
                }}
                className="rpg-nav-btn active px-3.5 py-1.5 shrink-0"
              >
                Fechar [ESC]
              </button>
            </div>

            <div className="flex flex-col">
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Ouro &amp; Acervo</span>
                <span className="rpg-value text-[15px]">
                  {gold} Ouro · {ownedShopItems.length} itens possuídos
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Personagem &amp; Zona ENE</span>
                <span className="rpg-value text-[15px]">
                  {activeCharacter.name} · {eneZone}
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Insumos de Forja (Ferro / Chumbo / Pólvora)</span>
                <span className="rpg-value text-[15px]">
                  {forgeMaterials.lascaFerro} / {forgeMaterials.chumbo} / {forgeMaterials.polvora}
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Auto-Save Local &amp; Áudio</span>
                <span className="rpg-value text-[15px]">
                  {lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString() : 'Ativo'} ·{' '}
                  {muted ? 'Áudio Silenciado [M]' : 'Áudio Ativo [M]'}
                </span>
              </div>
            </div>

            <p className="rpg-text text-[14px] text-[#c8d6e5] leading-relaxed">
              Persiste automaticamente personagem ativo, Fisiologia ENE completa, zona ENE,
              qualidade de Espiral Dupla, Ouro, equipamentos, munições, insumos de forja, XP de
              Maestria e relíquias exploradas.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="btn-manual-save-local"
                onClick={handleManualSaveLocal}
                className="rpg-nav-btn active py-2.5 px-3"
              >
                Salvar Agora (Local)
              </button>
              <button
                type="button"
                data-testid="btn-export-save-json"
                onClick={handleExportSaveJson}
                className="rpg-btn py-2.5 px-3"
              >
                Exportar Save (.JSON)
              </button>
              <button
                type="button"
                data-testid="btn-import-save-json"
                onClick={() => saveFileInputRef.current?.click()}
                className="rpg-btn py-2.5 px-3"
              >
                Carregar Save (.JSON)
              </button>
              <button
                type="button"
                data-testid="btn-reset-save"
                onClick={handleResetSave}
                className="rpg-btn py-2.5 px-3 text-[#fda4af]"
              >
                Limpar Save Local
              </button>
            </div>

            <input
              ref={saveFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportSaveJson(file);
                e.target.value = '';
              }}
            />

            {saveStatusNote ? (
              <div
                data-testid="save-status-note"
                className="px-3 py-2 bg-[#0d1420] border-l-4 border-l-[#4ce0f5] border border-white/15 rpg-text text-[14px] text-[#4ce0f5]"
              >
                {saveStatusNote}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* MODAL GLOBAL: MENU DE COMANDOS CLÁSSICO (CGMZ_MenuCommandWindow) */}
      <MenuCommandWindowModal
        open={menuCommandOpen}
        onClose={() => setMenuCommandOpen(false)}
        config={menuCommandConfig}
        onUpdateConfig={handleUpdateMenuConfig}
        switches={menuSwitches}
        onToggleSwitch={handleToggleMenuSwitch}
        activeCharId={activeCharId}
        onSelectChar={handleSelectChar}
        onNavigateTab={(tab, chosenCharId) => {
          if (chosenCharId) {
            handleSelectChar(chosenCharId);
          }
          handleSelectTab(tab);
        }}
        onOpenSaveModal={() => {
          setSaveStatusNote(null);
          setSaveModalOpen(true);
        }}
        onToggleMute={handleToggleGlobalMute}
        onRunCommonEvent={handleRunMenuCommonEvent}
        onPlaySfx={playGlobalSfx}
        gold={gold}
        eneZone={eneZone}
        activeAmmo={activeAmmo}
        activeAmmoStock={ammoStock[activeAmmo] ?? 0}
        ownedShopItems={ownedShopItems}
        collectedExplorationItems={collectedExplorationItems}
        canCraftAnyAmmo={canCraftAnyAmmo}
        visitedBookVols={visitedBookVols}
        totalBookVols={9}
        muted={muted}
        eventNotice={menuEventNotice}
      />

      <div className="w-full h-full flex flex-col p-1.5 sm:p-2 gap-2 overflow-hidden">
        <WidTopHeader
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          activeCharId={activeCharId}
          onSelectChar={handleSelectChar}
          gold={gold}
          muted={muted}
          editMode={editMode}
          onToggleMute={handleToggleGlobalMute}
          onOpenMenuCommand={() => {
            playGlobalSfx('confirm');
            setMenuCommandOpen(true);
          }}
          onOpenSaveModal={() => {
            playGlobalSfx('slide');
            setSaveStatusNote(null);
            setSaveModalOpen(true);
          }}
        />

        <main className="flex-1 min-h-0 relative overflow-hidden">
          {/* Tab 1 (Modo Padrão — 0 MB WebGL): Exploração 2D Panorâmica 180° ou Palco de Combate Tático 2.5D */}
          {!lab3dEnabled ? (
            combat25dOpen ? (
              <Combat25DView
                visible={activeTab === 'GAME'}
                roomId={currentExplorationRoomId}
                activeCharacter={activeCharacter}
                weaponId={weaponId}
                spiralQuality={spiralQuality}
                enePhysiology={enePhysiology}
                equippedShopItems={equippedShopItems}
                activeAmmo={activeAmmo}
                activeAmmoStock={ammoStock[activeAmmo] ?? 0}
                onConsumeAmmo={(key) => {
                  setAmmoStock((prev) => ({
                    ...prev,
                    [key]: Math.max(0, (prev[key] ?? 0) - 1),
                  }));
                }}
                onGoldReward={(amount) => setGold((g) => g + amount)}
                onForgeMaterialDrop={(drop) => {
                  setForgeMaterials((prev) => addForgeMaterials(prev, drop));
                }}
                onPlaySfx={playGlobalSfx}
                onClassXpGain={(delta) => {
                  setClassXp((prev) => ({
                    shooterXp: prev.shooterXp + (delta.shooterXp ?? 0),
                    meleeXp: prev.meleeXp + (delta.meleeXp ?? 0),
                    tankXp: prev.tankXp + (delta.tankXp ?? 0),
                    anatomyXp: prev.anatomyXp + (delta.anatomyXp ?? 0),
                    stonesHit: prev.stonesHit + (delta.stonesHit ?? 0),
                    projectilesHit: prev.projectilesHit + (delta.projectilesHit ?? 0),
                    destructiblesBroken: prev.destructiblesBroken + (delta.destructiblesBroken ?? 0),
                  }));
                }}
                onExitCombat={() => {
                  playGlobalSfx('slide');
                  setCombat25dOpen(false);
                }}
              />
            ) : (
              <Exploration2DView
                visible={activeTab === 'GAME'}
                editMode={editMode}
                explorationMode={explorationMode}
                psxZoneId={psxZoneId}
                onChangePsxZone={setPsxZoneId}
                psxPaletteId={psxPaletteId}
                psxSkyMode={psxSkyMode}
                timeOfDay={explorationTimeOfDay}
                onChangeTimeOfDay={setExplorationTimeOfDay}
                flashlightOn={explorationFlashlightOn}
                onToggleFlashlight={() => setExplorationFlashlightOn((v) => !v)}
                engineProject={engineProject}
                onToggleCameraPerspective={handleToggleCameraPerspective}
                muted={muted}
                onCombatHit3D={handleCombatHit3D}
                onEnemyDefeated3D={handleEnemyDefeated3D}
                currentRoomId={currentExplorationRoomId}
                onChangeRoom={setCurrentExplorationRoomId}
                collectedItemIds={collectedExplorationItems}
                onCollectItem={handleCollectExplorationItem}
                activeCharId={activeCharId}
                onSelectChar={handleSelectChar}
                activeCharacterName={activeCharacter.name}
                partyBags={partyBags}
                partyVitals={partyVitals}
                onUseBagItem={handleUseBagItem}
                onTransferBagItem={handleTransferBagItem}
                gold={gold}
                weaponId={weaponId}
                onEquipWeapon={(id) => {
                  setWeaponId(id);
                  playGlobalSfx('stack');
                }}
                psxWeaponFinishId={psxWeaponFinishId}
                onRestorePartyVitals={handleRestorePartyVitals}
                onCollectPsxRelic={handleCollectPsxRelic}
                onOpenInventoryWeapons3D={handleOpenInventoryWeapons3D}
                equippedShopItems={equippedShopItems}
                enePhysiology={enePhysiology}
                eneZone={eneZone}
                spiralQuality={spiralQuality}
                activeAmmo={activeAmmo}
                ammoStock={ammoStock}
                activeAmmoStock={ammoStock[activeAmmo] ?? 0}
                onSelectActiveAmmo={handleSelectActiveAmmo}
                onConsumeAmmo={(key) => {
                  setAmmoStock((prev) => ({
                    ...prev,
                    [key]: Math.max(0, (prev[key] ?? 0) - 1),
                  }));
                }}
                onOpenTab={handleSelectTab}
                onOpenCombat25D={() => setCombat25dOpen(true)}
              />
            )
          ) : (
            /* Tab 1 (Modo Opcional Sob Demanda): Lab 3D Experimental (WebGL montado somente quando ligado!) */
            <GameplayView
              visible={activeTab === 'GAME'}
              canvasMountRef={canvasMountRef}
              character={activeCharacter}
              playableHero={playableHero}
              onSelectPlayableHero={handleSelectPlayableHero}
              hud={hud}
              sandbox={sandbox}
              onUpdateSandbox={handleUpdateSandbox}
              onResetFight={handleResetFight}
              gameMode={gameMode}
              atmosphere={atmosphere}
              cameraMode={cameraMode}
              eneZone={eneZone}
              combatLogs={combatLogs}
              clashOpen={clashOpen}
              onOpenBladeClash={handleOpenBladeClash}
              onResolveBladeClash={handleResolveBladeClash}
              onSetAtmosphere={(id) => engineRef.current?.setAtmosphere(id)}
              onSetCameraMode={(mode) => engineRef.current?.setCameraMode(mode)}
              onCycleCameraMode={() => engineRef.current?.cycleCameraMode()}
              onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
              onTogglePause={handleTogglePause}
              onResetPosition={handleResetPosition}
              onOpenTab={handleSelectTab}
              onTriggerAction={(action) => engineRef.current?.triggerAction(action)}
              onTriggerAlcyoneSkill={(skill) => engineRef.current?.triggerAlcyoneSkill(skill)}
              onTriggerContextInteract={() => {
                engineRef.current?.triggerContextInteract();
              }}
              marxDialogOpen={marxDialogOpen}
              onCloseMarxDialog={() => setMarxDialogOpen(false)}
              onAcceptMarxContract={(contractId) => {
                engineRef.current?.acceptMarxContractAction(contractId);
              }}
              onClaimMarxContract={(contractId) => {
                engineRef.current?.claimMarxContractAction(contractId);
              }}
              studio={studio}
              studioOpen={studioOpen}
              onToggleStudioOpen={() => setStudioOpen((v) => !v)}
              studioBusyMode={studioBusyMode}
              studioError={studioError}
              studioHandlers={studioHandlers}
              classXp={classXp}
              activeAmmo={activeAmmo}
              activeAmmoStock={ammoStock[activeAmmo] ?? 0}
              onToggleLockOn={() => engineRef.current?.toggleLockOn()}
              onSelectLockZone={(zone) => engineRef.current?.setLockOnZone(zone)}
              onThrowStone={() => engineRef.current?.throwStoneAction()}
              onFireActiveAmmo={() => engineRef.current?.fireActiveAmmoAction()}
              onTeleportToRegion={handleTeleportToRegion}
              terrainBuild={terrainBuild}
              terrainBuildHandlers={terrainBuildHandlers}
              onUpdateTerrainBuild={handleUpdateTerrainBuild}
              onResetTerrainSculpt={handleResetTerrainSculpt}
              onOpenSaveModal={() => {
                setSaveStatusNote(null);
                setSaveModalOpen(true);
              }}
              onDisableLab3D={() => {
                setStudioOpen(false);
                setTerrainBuild((prev) => ({ ...prev, active: false }));
                setLab3dEnabled(false);
              }}
            />
          )}

          {/* Tab 2: Personagens & Os 2 Cartazes */}
          {activeTab === 'CHAR' ? (
            <CharactersView
              character={activeCharacter}
              onSelectChar={handleSelectChar}
              docView={charDocView}
              onSelectDocView={setCharDocView}
              weaponId={weaponId}
              equippedShopItems={equippedShopItems}
              enePhysiology={enePhysiology}
              spiralQuality={spiralQuality}
              classXp={classXp}
              editMode={editMode}
            />
          ) : null}

          {/* Tab 3: Inventário */}
          {activeTab === 'INV' ? (
            <InventoryView
              activeCharacter={activeCharacter}
              invSub={invSub}
              onSelectInvSub={(sub) => {
                playGlobalSfx('slide');
                setInvSub(sub);
              }}
              weaponId={weaponId}
              onSelectWeapon={(id) => {
                playGlobalSfx('confirm');
                setWeaponId(id);
              }}
              psxWeaponFinishId={psxWeaponFinishId}
              onSelectPsxWeaponFinish={(id) => {
                playGlobalSfx('slide');
                setPsxWeaponFinishId(id);
              }}
              spiralQuality={spiralQuality}
              onSelectSpiralQuality={(q) => {
                playGlobalSfx('slide');
                setSpiralQuality(q);
              }}
              enePhysiology={enePhysiology}
              onUpdateEnePhysiology={handleUpdateEnePhysiology}
              ownedShopItems={ownedShopItems}
              equippedShopItems={equippedShopItems}
              onToggleEquipShopItem={handleToggleEquipShopItem}
              equipmentLoad={equipmentLoad}
              carryLimits={carryLimits}
              collectedExplorationItems={collectedExplorationItems}
              editMode={editMode}
            />
          ) : null}

          {/* Tab 4: ENE, Fisiologia Anatômica, Magia Arcana & A Dança */}
          {activeTab === 'ENE' ? (
            <EneDanceView
              character={activeCharacter}
              eneZone={eneZone}
              onShiftBodyEne={handleShiftBodyEne}
              enePhysiology={enePhysiology}
              onUpdateEnePhysiology={handleUpdateEnePhysiology}
              onPlaySfx={playGlobalSfx}
              editMode={editMode}
            />
          ) : null}

          {/* Tab 5: Forja de Munição */}
          {activeTab === 'FORGE' ? (
            <ForgeView
              ammoStock={ammoStock}
              activeAmmo={activeAmmo}
              onSelectActiveAmmo={handleSelectActiveAmmo}
              forgeMaterials={forgeMaterials}
              onCraftAmmo={handleCraftAmmo}
              forgeLog={forgeLog}
              onOpenMerchantSupplies={() => {
                setSelectedShopCat('municao');
                handleSelectTab('SHOP');
              }}
            />
          ) : null}

          {/* Tab 6: Mapa de Aenara */}
          {activeTab === 'MAP' ? (
            <MapView
              selectedNodeId={selectedMapNode}
              onSelectNode={(id) => {
                setSelectedMapNode(id);
                setRegionalNotice(null);
              }}
              onRegionalAction={handleRegionalAction}
              onTeleportToRegion={handleTeleportToRegion}
              regionalNotice={regionalNotice}
              editMode={editMode}
            />
          ) : null}

          {/* Tab 7: Mercador / Loja */}
          {activeTab === 'SHOP' ? (
            <ShopView
              selectedCatId={selectedShopCat}
              onSelectCat={setSelectedShopCat}
              merchantDialogue={merchantDialogue}
              ownedShopItems={ownedShopItems}
              equippedShopItems={equippedShopItems}
              gold={gold}
              activeHeroName={activeCharacter.name}
              onBuyItem={handleBuyShopItem}
              onToggleEquipItem={handleToggleEquipShopItem}
              onShowTooltip={handleShowTooltip}
              onMoveTooltip={handleMoveTooltip}
              onHideTooltip={handleHideTooltip}
              editMode={editMode}
            />
          ) : null}

          {/* Tab 8: Livro Digital */}
          {activeTab === 'BOOK' ? (
            <BookView
              selectedVolId={selectedBookVol}
              onSelectVol={(volId) => {
                setSelectedBookVol(volId);
                setVisitedBookVols((prev) => (prev.includes(volId) ? prev : [...prev, volId]));
              }}
            />
          ) : null}

          {/* Tab 9: Oficina & Construção (Paletas, Céu, Armas 3D, Modo 2D/3D, Lab 3D & Modo Edição) */}
          {activeTab === 'STUDIO' ? (
            <StudioWorkshopView
              editMode={editMode}
              onToggleEditMode={() => {
                playGlobalSfx('confirm');
                setEditMode((v) => !v);
              }}
              explorationMode={explorationMode}
              onChangeExplorationMode={(mode) => {
                playGlobalSfx('slide');
                setExplorationMode(mode);
              }}
              psxZoneId={psxZoneId}
              onChangePsxZone={(z) => {
                playGlobalSfx('slide');
                setPsxZoneId(z);
              }}
              psxPaletteId={psxPaletteId}
              onChangePsxPalette={(p) => {
                playGlobalSfx('slide');
                setPsxPaletteId(p);
              }}
              psxSkyMode={psxSkyMode}
              onChangePsxSkyMode={(m) => {
                playGlobalSfx('slide');
                setPsxSkyMode(m);
              }}
              timeOfDay={explorationTimeOfDay}
              onChangeTimeOfDay={(t) => {
                playGlobalSfx('slide');
                setExplorationTimeOfDay(t);
              }}
              flashlightOn={explorationFlashlightOn}
              onToggleFlashlight={() => {
                playGlobalSfx('slide');
                setExplorationFlashlightOn((v) => !v);
              }}
              weaponId={weaponId}
              onEquipWeapon={(id) => {
                setWeaponId(id);
                playGlobalSfx('stack');
              }}
              psxWeaponFinishId={psxWeaponFinishId}
              onSelectPsxWeaponFinish={(id) => {
                playGlobalSfx('slide');
                setPsxWeaponFinishId(id);
              }}
              onEnableLab3D={() => {
                playGlobalSfx('confirm');
                setLab3dEnabled(true);
                setActiveTab('GAME');
              }}
              onJumpToExploration={() => {
                setLab3dEnabled(false);
                setExplorationMode('3d_psx');
                handleSelectTab('GAME');
              }}
              engineProject={engineProject}
              onUpdateEngineProject={handleUpdateEngineProject}
              onReplaceEngineProject={handleReplaceEngineProject}
              activeCharId={activeCharId}
              onSelectChar={handleSelectChar}
              muted={muted}
              onJumpToExplorationThirdPerson={() => {
                setEngineProject((prev) => ({
                  ...prev,
                  cameraPerspective: 'third_person',
                  updatedAtIso: new Date().toISOString(),
                }));
                setLab3dEnabled(false);
                setExplorationMode('3d_psx');
                handleSelectTab('GAME');
              }}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}
