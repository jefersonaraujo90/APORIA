import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  DoorOpen,
  Eye,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  MessageSquare,
  Moon,
  PackageCheck,
  RotateCcw,
  Sparkles,
  Sun,
  Sunset,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import {
  ROSTER_DB,
  type AmmoKey,
  type EneZoneId,
  type SpiralQuality,
  type WidTabId,
} from '../../data/widDatabase';
import {
  DOUBLE_SPIRAL_QUALITIES,
  RANKED_WEAPONS_MAP,
  RANKED_WEAPONS_V58,
} from '../../data/widCatalogV58';
import {
  PSX_3D_RANKED_WEAPONS,
  PSX_3D_WEAPONS_MAP,
  PSX_EXPLORATION_ZONES,
  PSX_ZONES_MAP,
  type PsxLandmark3D,
  type PsxPaletteId,
  type PsxSkyModeId,
  type PsxWeapon3DId,
  type PsxWeaponFinishId,
  type PsxZoneId,
  resolvePsx3DModelForWeapon,
} from '../../data/psxAssets';
import {
  APORIA_GITHUB_WEAPONS_MAP,
  APORIA_GITHUB_WEAPONS_SPEC_MAP,
} from '../../data/aporiaGithubPack';
import { AMMO_BALLISTICS } from '../../game/mechanicsV52';
import type { EnePhysiologyState } from '../../game/enePhysiology';
import {
  buildNpcContextTag,
  clampPanoramaPct,
  computePanoramaTranslatePct,
  EXPLORATION_ITEMS,
  EXPLORATION_NPCS,
  EXPLORATION_ROOMS_BY_REGION,
  getRoomById,
  isHotspotVisible,
  resolveRabbitDayChoice,
  TIME_OF_DAY_LABELS,
  type ExplorationHotspot,
  type ExplorationNpcDef,
  type ExplorationRegionId,
  type ExplorationTimeOfDay,
  type RabbitDayOutcome,
} from '../../game/exploration2d';
import {
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
  type ResolvedMediaEntry,
} from '../../game/mediaVault';
import {
  countBagItems,
  CRPG_PARTY_LEFT_IDS,
  CRPG_PARTY_RIGHT_IDS,
  getCharacterBagItems,
  type CharacterBagItem,
  type PartyBagsState,
} from '../../game/partyBags';
import { CharacterBagCenterPanel } from './CharacterBagCenterPanel';
import { PsxExploration3D, type Combat3DHitReport } from './PsxExploration3D';
import { TexturedRpgBar } from './TexturedRpgBar';
import { VisualNovelModal, type DialogueMessage } from './VisualNovelModal';
import { CHARACTER_PNG_PATHS, getCharacterPngPath } from './WidUiChrome';
import type {
  AporiaEngineProjectV1,
  WorldActorSpawn,
} from '../../game/aporiaEngine3d';

interface Exploration2DViewProps {
  visible: boolean;
  editMode?: boolean;
  explorationMode: '3d_psx' | '2d_classic';
  psxZoneId: PsxZoneId;
  onChangePsxZone: (zoneId: PsxZoneId) => void;
  psxPaletteId: PsxPaletteId;
  psxSkyMode: PsxSkyModeId;
  timeOfDay: ExplorationTimeOfDay;
  onChangeTimeOfDay: (time: ExplorationTimeOfDay) => void;
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  engineProject: AporiaEngineProjectV1;
  onToggleCameraPerspective: () => void;
  muted?: boolean;
  onCombatHit3D?: (report: Combat3DHitReport) => void;
  onEnemyDefeated3D?: (actor: WorldActorSpawn) => void;
  currentRoomId: string;
  onChangeRoom: (roomId: string) => void;
  collectedItemIds: string[];
  onCollectItem: (itemId: string) => void;
  activeCharId: string;
  onSelectChar: (charId: string) => void;
  activeCharacterName: string;
  partyBags: PartyBagsState;
  partyVitals: Record<string, { hp: number; maxHp: number; ene: number; maxEne: number }>;
  onUseBagItem: (charId: string, item: CharacterBagItem) => void;
  onTransferBagItem: (fromCharId: string, toCharId: string, item: CharacterBagItem) => void;
  gold: number;
  weaponId: string;
  onEquipWeapon?: (weaponId: string) => void;
  psxWeaponFinishId?: PsxWeaponFinishId;
  onRestorePartyVitals?: () => void;
  onCollectPsxRelic?: (relic: { id: string; name: string; weightKg: number; description: string }) => void;
  onOpenInventoryWeapons3D?: (weaponId?: string) => void;
  equippedShopItems: readonly string[];
  enePhysiology: EnePhysiologyState;
  eneZone: EneZoneId;
  spiralQuality: SpiralQuality;
  activeAmmo: AmmoKey;
  ammoStock: Record<AmmoKey, number>;
  activeAmmoStock: number;
  onSelectActiveAmmo: (key: AmmoKey) => void;
  onConsumeAmmo: (key: AmmoKey) => void;
  onOpenTab: (tab: WidTabId) => void;
  onOpenCombat25D: () => void;
}

interface InspectionOverlayState {
  title: string;
  body: string;
  isPeephole?: boolean;
  peepholeNpcId?: string;
}

type ContextualFocus =
  | { kind: 'hotspot'; hotspot: ExplorationHotspot }
  | { kind: 'npc'; npc: ExplorationNpcDef }
  | null;

const TIME_MODES: { id: ExplorationTimeOfDay; label: string }[] = [
  { id: 'manha', label: 'Manhã' },
  { id: 'crepusculo', label: 'Crepúsculo' },
  { id: 'noite', label: 'Noite' },
];

const QUICK_AMMO_KEYS: readonly { key: AmmoKey; short: string; color: string }[] = [
  { key: 'obsidiana', short: 'Obsid.', color: '#c084fc' },
  { key: 'azul', short: 'Azul', color: '#38bdf8' },
  { key: 'branca', short: 'Branca', color: '#e2e8f0' },
  { key: 'carmesim', short: 'Carm.', color: '#fb7185' },
  { key: 'purpura', short: 'Púrp.', color: '#a78bfa' },
  { key: 'negra', short: 'Negra', color: '#94a3b8' },
];

const QUICK_PSX_WEAPON_LABELS: Record<PsxWeapon3DId, string> = {
  revolver_psx_sunavesta: 'Revólver',
  espingarda_borineya_psx: 'Dupla',
  espingarda_pump_psx: 'Pump',
  espada_cripta_psx: 'Espada',
  adaga_caca_psx: 'Adaga',
};

function getHotspotActionLabel(hs: ExplorationHotspot, alreadyCollected: boolean): string {
  if (hs.kind === 'navigate') return 'Ir';
  if (hs.kind === 'collect') return alreadyCollected ? 'OK' : 'Coletar';
  if (hs.kind === 'open_tab') return 'Abrir';
  if (hs.kind === 'peephole') return 'Espiar';
  if (hs.kind === 'event_rabbit_day') return 'Observar';
  return 'Ver';
}

function resolveNpcCanonicalPortrait(npc: ExplorationNpcDef): string | null {
  if (CHARACTER_PNG_PATHS[npc.id]) return CHARACTER_PNG_PATHS[npc.id];
  const haystack = `${npc.id} ${npc.name}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  for (const [charKey, path] of Object.entries(CHARACTER_PNG_PATHS)) {
    const token = charKey.split('_')[0];
    if (token && token.length >= 3 && haystack.includes(token)) {
      return path;
    }
  }
  return null;
}

export const Exploration2DView: React.FC<Exploration2DViewProps> = ({
  visible,
  editMode = false,
  explorationMode,
  psxZoneId,
  onChangePsxZone,
  psxPaletteId,
  psxSkyMode,
  timeOfDay,
  onChangeTimeOfDay,
  flashlightOn,
  onToggleFlashlight,
  engineProject,
  onToggleCameraPerspective,
  muted = false,
  onCombatHit3D,
  onEnemyDefeated3D,
  currentRoomId,
  onChangeRoom,
  collectedItemIds,
  onCollectItem,
  activeCharId,
  onSelectChar,
  activeCharacterName,
  partyBags,
  partyVitals,
  onUseBagItem,
  onTransferBagItem,
  gold,
  weaponId,
  onEquipWeapon,
  psxWeaponFinishId = 'oxidado',
  onRestorePartyVitals,
  onCollectPsxRelic,
  onOpenInventoryWeapons3D,
  equippedShopItems,
  enePhysiology,
  eneZone,
  spiralQuality,
  activeAmmo,
  ammoStock,
  activeAmmoStock,
  onSelectActiveAmmo,
  onConsumeAmmo,
  onOpenTab,
  onOpenCombat25D,
}) => {
  const room = useMemo(() => getRoomById(currentRoomId), [currentRoomId]);
  const [psxWeaponId, setPsxWeaponId] = useState<string>(() => {
    if (APORIA_GITHUB_WEAPONS_SPEC_MAP[weaponId]) return weaponId;
    const spec = resolvePsx3DModelForWeapon(weaponId);
    return spec ? spec.weaponId : 'revolver_psx_sunavesta';
  });
  const [attackSignal, setAttackSignal] = useState<number>(0);
  const [warpLandmarkId, setWarpLandmarkId] = useState<string | null>(null);
  const [activePsxLandmark, setActivePsxLandmark] = useState<PsxLandmark3D | null>(null);
  const [activeWorldNpc, setActiveWorldNpc] = useState<WorldActorSpawn | null>(null);

  const [panPct, setPanPct] = useState<number>(room.defaultPanPct);
  const [cursorPct, setCursorPct] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [inspection, setInspection] = useState<InspectionOverlayState | null>(null);
  const [rabbitModalOpen, setRabbitModalOpen] = useState<boolean>(false);
  const [rabbitOutcome, setRabbitOutcome] = useState<RabbitDayOutcome | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [customMedia, setCustomMedia] = useState<Record<string, ResolvedMediaEntry>>({});
  const [dialogueMap, setDialogueMap] = useState<Record<string, DialogueMessage[]>>({});
  const [contextFocus, setContextFocus] = useState<ContextualFocus>(null);
  // Center viewport switches to Individual Bag view when a character's bag icon is clicked!
  const [openBagCharId, setOpenBagCharId] = useState<string | null>(null);

  const equippedWeaponData = useMemo(
    () =>
      APORIA_GITHUB_WEAPONS_MAP[weaponId] ??
      PSX_3D_WEAPONS_MAP[weaponId] ??
      RANKED_WEAPONS_MAP[weaponId] ??
      APORIA_GITHUB_WEAPONS_MAP[psxWeaponId] ??
      PSX_3D_WEAPONS_MAP[psxWeaponId] ??
      RANKED_WEAPONS_V58[0],
    [weaponId, psxWeaponId],
  );
  const activePsxWeaponSpec = useMemo(
    () => resolvePsx3DModelForWeapon(psxWeaponId),
    [psxWeaponId],
  );
  const activeGithubWeaponSpec = APORIA_GITHUB_WEAPONS_SPEC_MAP[psxWeaponId] ?? null;
  const isFirearmEquipped =
    activeGithubWeaponSpec?.category === 'firearm' ||
    activePsxWeaponSpec?.orientationKind === 'revolver' ||
    activePsxWeaponSpec?.orientationKind === 'shotgun';
  const spiralMeta =
    DOUBLE_SPIRAL_QUALITIES.find((s) => s.id === spiralQuality) ?? DOUBLE_SPIRAL_QUALITIES[0];
  const effectiveAd = Math.round(equippedWeaponData.adBonus * spiralMeta.multiplier);
  const effectiveAp = Math.round(equippedWeaponData.apBonus * spiralMeta.multiplier);
  const activeAmmoInfo = AMMO_BALLISTICS[activeAmmo];

  useEffect(() => {
    if (APORIA_GITHUB_WEAPONS_SPEC_MAP[weaponId]) {
      setPsxWeaponId(weaponId);
      return;
    }
    const spec = resolvePsx3DModelForWeapon(weaponId);
    if (spec) {
      setPsxWeaponId(spec.weaponId);
    }
  }, [weaponId]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const panVelocityRef = useRef<number>(0);
  const customMediaRef = useRef<Record<string, ResolvedMediaEntry>>({});
  const roomUploadInputRef = useRef<HTMLInputElement | null>(null);
  const npcQuickUploadInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadNpcIdRef = useRef<string | null>(null);

  const scopedRoomMediaKeys = useMemo(() => {
    const keys = [`room:${room.id}`, ...room.npcIds.map((id) => `npc:${id}`)];
    for (const hs of room.hotspots) {
      if (hs.peepholeNpcId) keys.push(`npc:${hs.peepholeNpcId}`);
    }
    return keys;
  }, [room.id, room.npcIds, room.hotspots]);

  useEffect(() => {
    let active = true;
    void loadScopedCustomMedia(scopedRoomMediaKeys)
      .then((entries) => {
        if (!active) {
          revokeMediaEntries(entries);
          return;
        }
        revokeMediaEntries(customMediaRef.current);
        customMediaRef.current = entries;
        setCustomMedia(entries);
      })
      .catch(() => {});
    return () => {
      active = false;
      revokeMediaEntries(customMediaRef.current);
      customMediaRef.current = {};
    };
  }, [scopedRoomMediaKeys]);

  // Reset panorama pan, focus & overlays when changing rooms
  useEffect(() => {
    setPanPct(room.defaultPanPct);
    setInspection(null);
    setRabbitModalOpen(false);
    setRabbitOutcome(null);
    setContextFocus(null);
    panVelocityRef.current = 0;
  }, [room.id, room.defaultPanPct]);

  // Smooth 180-degree edge-pan animation loop (paused while bag or dialog is open)
  useEffect(() => {
    if (
      !visible ||
      !room.isPanorama ||
      activeNpcId ||
      inspection ||
      rabbitModalOpen ||
      openBagCharId
    ) {
      panVelocityRef.current = 0;
      return;
    }
    let rafId = 0;
    let lastTime = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (Math.abs(panVelocityRef.current) > 0.01) {
        setPanPct((prev) => clampPanoramaPct(prev + panVelocityRef.current * dt));
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [visible, room.isPanorama, activeNpcId, inspection, rabbitModalOpen, openBagCharId]);

  // Keyboard shortcuts: [F] Flashlight, [A]/[D] pan
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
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
      if (e.code === 'KeyF' && !e.repeat) {
        e.preventDefault();
        onToggleFlashlight();
      } else if (
        explorationMode === '2d_classic' &&
        room.isPanorama &&
        !activeNpcId &&
        !openBagCharId
      ) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          setPanPct((p) => clampPanoramaPct(p - 12));
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          setPanPct((p) => clampPanoramaPct(p + 12));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, explorationMode, room.isPanorama, activeNpcId, openBagCharId, onToggleFlashlight]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    setCursorPct({
      x: Math.max(0, Math.min(100, relX * 100)),
      y: Math.max(0, Math.min(100, relY * 100)),
    });

    if (!room.isPanorama || activeNpcId || inspection || rabbitModalOpen || openBagCharId) {
      panVelocityRef.current = 0;
      return;
    }

    if (relX < 0.16) {
      const strength = (0.16 - relX) / 0.16;
      panVelocityRef.current = -46 * strength;
    } else if (relX > 0.84) {
      const strength = (relX - 0.84) / 0.16;
      panVelocityRef.current = 46 * strength;
    } else {
      panVelocityRef.current = 0;
    }
  };

  const handleStageMouseLeave = () => {
    panVelocityRef.current = 0;
  };

  const handleUploadMediaKey = async (mediaKey: string, file: File, label: string) => {
    try {
      const saved = await saveCustomMedia(mediaKey, file);
      setCustomMedia((prev) => {
        const old = prev[mediaKey];
        if (old?.url?.startsWith('blob:')) URL.revokeObjectURL(old.url);
        const next = { ...prev, [mediaKey]: saved };
        customMediaRef.current = next;
        return next;
      });
      showToast(`Arte salva (${label}): ${file.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar arte.');
    }
  };

  const handleResetMediaKey = async (mediaKey: string, label: string) => {
    try {
      await deleteCustomMedia(mediaKey);
      setCustomMedia((prev) => {
        const next = { ...prev };
        if (next[mediaKey]?.url?.startsWith('blob:')) URL.revokeObjectURL(next[mediaKey].url);
        delete next[mediaKey];
        customMediaRef.current = next;
        return next;
      });
      showToast(`Arte padrão restaurada (${label}).`);
    } catch {
      // ignore
    }
  };

  const handleHotspotClick = (hs: ExplorationHotspot) => {
    if (!isHotspotVisible(hs, flashlightOn)) return;
    setOpenBagCharId(null);
    setContextFocus({ kind: 'hotspot', hotspot: hs });

    if (hs.kind === 'navigate' && hs.targetRoomId) {
      onChangeRoom(hs.targetRoomId);
      return;
    }

    if (hs.kind === 'open_tab' && hs.tabId) {
      onOpenTab(hs.tabId);
      return;
    }

    if (hs.kind === 'collect' && hs.itemId) {
      const itemDef = EXPLORATION_ITEMS[hs.itemId];
      if (!itemDef) return;
      if (collectedItemIds.includes(hs.itemId)) {
        showToast(`${itemDef.name} já está guardado na bolsa.`);
        return;
      }
      onCollectItem(hs.itemId);
      showToast(`Coletado: ${itemDef.name} — guardado na bolsa de ${activeCharacterName}!`);
      return;
    }

    if (hs.kind === 'event_rabbit_day') {
      setRabbitOutcome(null);
      setRabbitModalOpen(true);
      return;
    }

    if (
      hs.kind === 'inspect' ||
      hs.kind === 'peephole' ||
      hs.kind === 'event_mirror' ||
      hs.kind === 'event_gehenna' ||
      hs.kind === 'event_vinicas_scale'
    ) {
      setInspection({
        title: hs.inspectTitle ?? hs.label,
        body: hs.inspectBody ?? room.description,
        isPeephole: hs.kind === 'peephole',
        peepholeNpcId: hs.peepholeNpcId,
      });
    }
  };

  const handleRabbitChoice = (choice: 'look_down_walk' | 'run_away' | 'stare_with_light') => {
    setRabbitOutcome(resolveRabbitDayChoice(choice));
  };

  const handleAppendNpcMessages = useCallback((npcId: string, messages: DialogueMessage[]) => {
    setDialogueMap((prev) => ({
      ...prev,
      [npcId]: [...(prev[npcId] ?? []), ...messages],
    }));
  }, []);

  const roomMediaKey = `room:${room.id}`;
  const customRoomMedia = customMedia[roomMediaKey];
  const translatePct = computePanoramaTranslatePct(panPct, room.isPanorama);
  const isPitchDark = Boolean(room.requiresFlashlight && !flashlightOn);
  const roomNpcs: ExplorationNpcDef[] = room.npcIds
    .map((id) => EXPLORATION_NPCS[id])
    .filter((n): n is ExplorationNpcDef => Boolean(n));

  const visibleHotspots = useMemo(
    () => room.hotspots.filter((hs) => isHotspotVisible(hs, flashlightOn)),
    [room.hotspots, flashlightOn],
  );
  const roomExits = useMemo(
    () => visibleHotspots.filter((hs) => hs.kind === 'navigate' && hs.targetRoomId),
    [visibleHotspots],
  );

  const collectedItemNames = useMemo(
    () =>
      collectedItemIds
        .map((id) => EXPLORATION_ITEMS[id]?.name)
        .filter((name): name is string => Boolean(name)),
    [collectedItemIds],
  );

  const liveContextTag = useMemo(
    () =>
      buildNpcContextTag({
        regionTitle: room.regionTitle,
        roomName: room.name,
        timeOfDay,
        flashlightOn,
        collectedItemNames,
        activeCharacterName,
      }),
    [room.regionTitle, room.name, timeOfDay, flashlightOn, collectedItemNames, activeCharacterName],
  );

  const timeOverlayStyle = useMemo<React.CSSProperties>(() => {
    if (timeOfDay === 'crepusculo') {
      return {
        background: 'linear-gradient(180deg, rgba(93,2,10,0.22) 0%, rgba(16,10,14,0.34) 100%)',
      };
    }
    if (timeOfDay === 'noite') {
      return {
        background: 'linear-gradient(180deg, rgba(5,10,20,0.48) 0%, rgba(3,6,12,0.58) 100%)',
      };
    }
    return {
      background: 'linear-gradient(180deg, rgba(219,208,192,0.05) 0%, rgba(9,17,24,0.16) 100%)',
    };
  }, [timeOfDay]);

  const activeNpc = activeNpcId ? EXPLORATION_NPCS[activeNpcId] ?? null : null;
  const regionRooms = EXPLORATION_ROOMS_BY_REGION[room.regionId];

  const switchRegion = (targetRegion: ExplorationRegionId) => {
    setOpenBagCharId(null);
    if (targetRegion === room.regionId) return;
    onChangeRoom(targetRegion === 'rosewood' ? 'rw_bedroom' : 'sv_gates');
  };

  /**
   * Renders one CRPG Party Member Card (Wizardry 8-inspired iron frame) with:
   * - Face portrait at TOP
   * - HP & ENE Textured Bars DIRECTLY BELOW the character's face (explicit user layout!)
   * - Individual Bag Icon Button with live per-character item count!
   */
  const renderPartyCard = (charId: string) => {
    const char = ROSTER_DB[charId];
    if (!char) return null;
    const isActive = activeCharId === char.id;
    const isBagOpen = openBagCharId === char.id;
    const bagItems = getCharacterBagItems(partyBags, char.id);
    const bagCount = countBagItems(bagItems);
    const vitals = partyVitals[char.id] ?? {
      hp: 220 + char.stats.vigor * 28,
      maxHp: 220 + char.stats.vigor * 28,
      ene: 450 + char.stats.ene * 120,
      maxEne: 450 + char.stats.ene * 120,
    };

    return (
      <div
        key={char.id}
        data-testid={`crpg-party-card-${char.id}`}
        className={`rpg-window p-2 flex flex-col gap-1.5 min-h-0 flex-1 justify-between ${
          isBagOpen
            ? 'ring-2 ring-[#ebd084]'
            : isActive
              ? 'border-[#ebd084]'
              : ''
        }`}
      >
        {/* TOPO: Rostinho do Personagem + Nome */}
        <button
          type="button"
          onClick={() => onSelectChar(char.id)}
          className="flex flex-col items-stretch text-left group cursor-pointer min-h-0 flex-1"
          title={`Selecionar ${char.name} como personagem ativo`}
        >
          <div className="relative w-full flex-1 min-h-[62px] bg-[#0b111b] border-2 border-[#6e8191] group-hover:border-[#ebd084] overflow-hidden">
            <img
              src={getCharacterPngPath(char.id)}
              alt={char.name}
              className="w-full h-full object-cover object-top"
            />
            <span className="absolute top-0.5 right-0.5 px-1.5 py-0.5 bg-[#0a1019]/90 border border-[#ebd084]/70 text-[11px] font-bold text-[#ebd084] leading-none">
              {char.tier.replace(/^Classe\s+/i, '')}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1 pt-1">
            <span className="rpg-value text-[14px] leading-none truncate">
              {char.name.split(' ')[0]}
            </span>
            {isActive ? (
              <span className="text-[11px] font-bold uppercase text-[#ebd084] leading-none shrink-0">
                ATIVO
              </span>
            ) : null}
          </div>
        </button>

        {/* EMBAIXO DO ROSTO: Barras Texturizadas de HP e ENE */}
        <div data-testid={`party-bars-below-${char.id}`} className="space-y-1 shrink-0">
          <TexturedRpgBar
            data-testid={`party-hp-bar-${char.id}`}
            value={vitals.hp}
            max={vitals.maxHp}
            variant="hp"
            heightPx={17}
            showCenterText
            label="HP"
            valueText={`${vitals.hp}`}
          />
          <TexturedRpgBar
            data-testid={`party-ene-bar-${char.id}`}
            value={vitals.ene}
            max={vitals.maxEne}
            variant="ene"
            heightPx={17}
            showCenterText
            label="ENE"
            valueText={`${vitals.ene}`}
          />
        </div>

        {/* RODAPÉ DO CARD: Ícone da Bolsa Individual do Personagem */}
        <button
          type="button"
          data-testid={`party-bag-btn-${char.id}`}
          onClick={() => {
            onSelectChar(char.id);
            setOpenBagCharId((curr) => (curr === char.id ? null : char.id));
          }}
          className={`w-full py-1 px-2 border-2 flex items-center justify-between gap-1 text-[14px] font-bold shrink-0 cursor-pointer ${
            isBagOpen
              ? 'bg-[#254473] border-[#ebd084] text-white'
              : 'bg-[#131c29] border-[#617588] text-[#dce6f0] hover:border-[#ebd084]'
          }`}
          title={`Abrir Bolsa Individual de ${char.name}`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Backpack className="w-4 h-4 text-[#ebd084] shrink-0" />
            <span>Bolsa</span>
          </span>
          <span
            data-testid={`party-bag-count-${char.id}`}
            className="text-[#ebd084] tabular-nums leading-none"
          >
            {bagCount}
          </span>
        </button>
      </div>
    );
  };

  if (!visible) return null;

  return (
    <section
      id="view-EXPLORE-2D"
      data-testid="exploration-2d-view"
      className="w-full h-full rpg-screen-backdrop flex flex-col gap-2 min-h-0 overflow-hidden view-transition"
    >
      {/* Hidden File Inputs for Room Media & Quick NPC Art/Video Upload */}
      <input
        ref={roomUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleUploadMediaKey(roomMediaKey, file, room.name);
          e.target.value = '';
        }}
      />
      <input
        ref={npcQuickUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const npcId = pendingUploadNpcIdRef.current;
          if (file && npcId) {
            const npcName = EXPLORATION_NPCS[npcId]?.name ?? npcId;
            void handleUploadMediaKey(`npc:${npcId}`, file, npcName);
          }
          pendingUploadNpcIdRef.current = null;
          e.target.value = '';
        }}
      />

      {/* =====================================================================
          LINHA SUPERIOR (CRPG 3 COLUNAS):
          ESQUERDA (3 Personagens) | CENTRO (Palco 2D ou Bolsa Individual) | DIREITA (3 Personagens)
      ====================================================================== */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[188px_1fr_188px] gap-2 overflow-hidden">
        {/* COLUNA ESQUERDA: Samira, Ari, Pérola */}
        <aside
          aria-label="Grupo Esquerdo"
          data-testid="crpg-left-party-column"
          className="hidden lg:flex flex-col gap-2 min-h-0 overflow-hidden"
        >
          {CRPG_PARTY_LEFT_IDS.map((id) => renderPartyCard(id))}
        </aside>

        {/* CENTRO: PALCO DE EXPLORAÇÃO OU BOLSA INDIVIDUAL DO PERSONAGEM */}
        <div className="rpg-window relative min-h-0 min-w-0 overflow-hidden flex flex-col">
          {openBagCharId ? (
            <CharacterBagCenterPanel
              charId={openBagCharId}
              partyBags={partyBags}
              partyVitals={partyVitals}
              gold={gold}
              weaponId={weaponId}
              equippedShopItems={equippedShopItems}
              enePhysiology={enePhysiology}
              eneZone={eneZone}
              spiralQuality={spiralQuality}
              activeAmmo={activeAmmo}
              activeAmmoStock={activeAmmoStock}
              onSelectBagChar={(id) => {
                onSelectChar(id);
                setOpenBagCharId(id);
              }}
              onUseBagItem={(cid, item) => {
                onUseBagItem(cid, item);
                showToast(
                  `${ROSTER_DB[cid]?.name ?? cid} usou ${item.name}${item.effectText ? ` (${item.effectText})` : ''}.`,
                );
              }}
              onTransferBagItem={(fromId, toId, item) => {
                onTransferBagItem(fromId, toId, item);
                showToast(
                  `${item.name} transferido para a bolsa de ${ROSTER_DB[toId]?.name ?? toId}.`,
                );
              }}
              onOpenTab={onOpenTab}
              onClose={() => setOpenBagCharId(null)}
            />
          ) : explorationMode === '3d_psx' ? (
            /* PALCO DE EXPLORAÇÃO 3D PSX (MAPAS 3D DO REPOSITÓRIO GITHUB) */
            <div className="relative w-full h-full min-h-0 overflow-hidden bg-[#060a10]">
              <PsxExploration3D
                zoneId={psxZoneId}
                timeOfDay={timeOfDay}
                paletteId={psxPaletteId}
                skyMode={psxSkyMode}
                flashlightOn={flashlightOn}
                cameraPerspective={engineProject.cameraPerspective}
                onToggleCameraPerspective={onToggleCameraPerspective}
                activeCharRecipe={engineProject.characterRecipes[activeCharId]}
                customProps={engineProject.customProps}
                customLights={engineProject.customLights}
                customPortals={engineProject.customPortals}
                worldActors={engineProject.worldActors}
                audioSlots={engineProject.audioSlots}
                muted={muted}
                equippedWeaponStats={{
                  ad: Math.max(
                    1,
                    (Number.isFinite(effectiveAd) ? effectiveAd : 20) +
                      (isFirearmEquipped ? activeAmmoInfo.baseAd : 0),
                  ),
                  ap: Math.max(
                    0,
                    (Number.isFinite(effectiveAp) ? effectiveAp : 0) +
                      (isFirearmEquipped ? activeAmmoInfo.baseAp : 0),
                  ),
                  trueDmg:
                    isFirearmEquipped && activeAmmo === 'obsidiana' ? 14 : 0,
                  rangeBlocks: equippedWeaponData.rangeBlocks || 8,
                  noiseModBlocks: equippedWeaponData.noiseModBlocks || 0,
                  critChancePct:
                    10 + Math.round((ROSTER_DB[activeCharId]?.stats.percepcao ?? 5) * 1.5),
                  critDamagePct: 20,
                  isFirearm: isFirearmEquipped,
                }}
                equippedPsxWeaponId={psxWeaponId}
                weaponFinishId={psxWeaponFinishId}
                attackSignal={attackSignal}
                warpTargetLandmarkId={warpLandmarkId}
                onClearWarpTarget={() => setWarpLandmarkId(null)}
                onWeaponAttackTriggered={() => {
                  if (isFirearmEquipped) {
                    if (activeAmmoStock > 0) {
                      onConsumeAmmo(activeAmmo);
                    } else {
                      showToast(`Sem munição (${activeAmmoInfo.label}) — forje na aba Munição.`);
                    }
                  }
                }}
                onCombatHit3D={onCombatHit3D}
                onEnemyDefeated3D={(actor) => {
                  onEnemyDefeated3D?.(actor);
                  showToast(`${actor.name} derrotado! +${actor.goldReward} Ouro & Maestria.`);
                }}
                onInteractWorldNpc={(actor) => {
                  setActiveWorldNpc(actor);
                }}
                onTravelCustomPortal={(targetZone, portalLabel) => {
                  onChangePsxZone(targetZone);
                  showToast(`Portal "${portalLabel}" → ${PSX_ZONES_MAP[targetZone].name}`);
                }}
                onInteractLandmark={(lm) => {
                  setActivePsxLandmark(lm);
                }}
              />

              {/* Modal de Diálogo para NPC 3D colocado pelo Editor da Engine */}
              {activeWorldNpc ? (
                <div
                  data-testid="psx-world-npc-modal"
                  className="absolute inset-0 z-35 bg-[#04070c]/88 flex items-center justify-center p-4"
                >
                  <div className="rpg-window w-full max-w-lg p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <div>
                        <h3 className="rpg-label text-[17px]">{activeWorldNpc.name}</h3>
                        <span className="text-[12px] font-bold text-[#4ce0f5]">
                          {activeWorldNpc.roleTitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Fechar Diálogo 3D"
                        onClick={() => setActiveWorldNpc(null)}
                        className="rpg-btn p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="rpg-text text-[15px] text-[#f0e6d2] leading-relaxed">
                      {activeWorldNpc.dialogueText ||
                        '"— Os ventos de Aenara mudam conforme você molda este mundo."'}
                    </p>
                    <div className="flex justify-end gap-2 pt-2 border-t border-white/15">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveWorldNpc(null);
                          onOpenTab('SHOP');
                        }}
                        className="rpg-btn px-3 py-1.5 text-[13px] cursor-pointer"
                      >
                        Ver Mercador
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveWorldNpc(null)}
                        className="rpg-nav-btn active px-3.5 py-1.5 text-[13px] cursor-pointer"
                      >
                        Continuar
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Toast discreto de ação dentro da Exploração 3D */}
              {toastMsg ? (
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 bg-[#0a1019]/95 border-2 border-[#ebd084] text-[14px] font-bold text-[#f8ecd0] shadow-[0_6px_18px_rgba(0,0,0,0.9)] pointer-events-none">
                  {toastMsg}
                </div>
              ) : null}

              {/* Modal opaco de Inspeção / Ação de Marco 3D PSX */}
              {activePsxLandmark ? (
                <div
                  data-testid="psx-landmark-modal"
                  className="absolute inset-0 z-35 bg-[#04070c]/88 flex items-center justify-center p-4"
                >
                  <div className="rpg-window w-full max-w-lg p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="w-4 h-4 text-[#ebd084] shrink-0" />
                        <h3 className="rpg-label text-[17px] truncate">{activePsxLandmark.label}</h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Fechar Marco 3D"
                        onClick={() => setActivePsxLandmark(null)}
                        className="rpg-btn p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="rpg-text text-[14px] text-[#ebd084] font-bold">
                      {activePsxLandmark.summary}
                    </p>
                    <p className="rpg-text text-[15px] text-[#e8dec8] leading-relaxed">
                      {activePsxLandmark.detailBody}
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/15">
                      {activePsxLandmark.kind === 'weapon' && activePsxLandmark.grantWeaponId ? (
                        <>
                          <button
                            type="button"
                            data-testid="psx-modal-equip-weapon"
                            onClick={() => {
                              const wId = activePsxLandmark.grantWeaponId!;
                              setPsxWeaponId(wId);
                              onEquipWeapon?.(wId);
                              onCollectPsxRelic?.(
                                activePsxLandmark.relicItem ?? {
                                  id: `psx_relic_${activePsxLandmark.id}`,
                                  name: activePsxLandmark.label,
                                  weightKg: wId === 'revolver_psx_sunavesta' ? 1.9 : 3.2,
                                  description: activePsxLandmark.detailBody,
                                },
                              );
                              showToast(`Equipado em 3D e registrado na Bolsa: ${activePsxLandmark.label}`);
                              setActivePsxLandmark(null);
                            }}
                            className="rpg-nav-btn active px-3.5 py-1.5 text-[14px] cursor-pointer"
                          >
                            Empunhar Arma 3D
                          </button>
                          <button
                            type="button"
                            data-testid="psx-modal-inspect-arsenal"
                            onClick={() => {
                              const wId = activePsxLandmark.grantWeaponId!;
                              setActivePsxLandmark(null);
                              onOpenInventoryWeapons3D?.(wId);
                            }}
                            className="rpg-btn px-3.5 py-1.5 text-[14px] cursor-pointer"
                          >
                            Inspecionar no Arsenal 3D
                          </button>
                        </>
                      ) : activePsxLandmark.kind === 'shrine' ? (
                        <button
                          type="button"
                          data-testid="psx-modal-shrine-heal"
                          onClick={() => {
                            onRestorePartyVitals?.();
                            showToast('O Santuário restaurou 100% do HP e ENE do grupo.');
                            setActivePsxLandmark(null);
                          }}
                          className="rpg-nav-btn active px-3.5 py-1.5 text-[14px] cursor-pointer"
                        >
                          Restaurar HP &amp; ENE do Grupo
                        </button>
                      ) : activePsxLandmark.kind === 'portal' && activePsxLandmark.targetZoneId ? (
                        <button
                          type="button"
                          data-testid="psx-modal-travel-zone"
                          onClick={() => {
                            const nextZone = activePsxLandmark.targetZoneId!;
                            onChangePsxZone(nextZone);
                            setActivePsxLandmark(null);
                            showToast(`Viajando para ${PSX_ZONES_MAP[nextZone].name}...`);
                          }}
                          className="rpg-nav-btn active px-3.5 py-1.5 text-[14px] cursor-pointer"
                        >
                          Viajar para {PSX_ZONES_MAP[activePsxLandmark.targetZoneId].name}
                        </button>
                      ) : activePsxLandmark.kind === 'combat' ? (
                        <button
                          type="button"
                          data-testid="psx-modal-start-combat"
                          onClick={() => {
                            setActivePsxLandmark(null);
                            onOpenCombat25D();
                          }}
                          className="rpg-nav-btn active px-3.5 py-1.5 text-[14px] cursor-pointer"
                        >
                          Iniciar Combate Tático
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onCollectPsxRelic?.(
                              activePsxLandmark.relicItem ?? {
                                id: `psx_note_${activePsxLandmark.id}`,
                                name: `Registro: ${activePsxLandmark.label}`,
                                weightKg: 0.1,
                                description: activePsxLandmark.detailBody,
                              },
                            );
                            showToast(`Anotação arquivada na Bolsa de ${activeCharacterName.split(' ')[0]}.`);
                            setActivePsxLandmark(null);
                          }}
                          className="rpg-nav-btn active px-3.5 py-1.5 text-[14px] cursor-pointer"
                        >
                          Registrar na Bolsa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActivePsxLandmark(null)}
                        className="rpg-btn px-3.5 py-1.5 text-[14px] cursor-pointer"
                      >
                        Continuar Exploração
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            /* PALCO DE EXPLORAÇÃO PANORÂMICA 2D (MODO CLÁSSICO OPCIONAL) */
            <div
              ref={stageRef}
              data-testid="exploration-2d-stage"
              onMouseMove={handleStageMouseMove}
              onMouseLeave={handleStageMouseLeave}
              className="relative w-full h-full bg-[#04070b] overflow-hidden select-none"
            >
              {/* Faixa Central de Localização (Estilo CRPG Topo da Viewport) */}
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 pointer-events-none max-w-[90%]">
                <div className="px-4 py-1 bg-[#0a1019]/90 border-2 border-[#8c9fae] flex items-center gap-2.5 shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
                  <Compass className="w-4 h-4 text-[#ebd084] shrink-0" />
                  <span
                    data-testid="crpg-room-banner"
                    className="rpg-label text-[15px] whitespace-nowrap truncate"
                  >
                    {room.name}
                  </span>
                  <span className="text-[#9eb4c7] text-[14px] font-semibold whitespace-nowrap hidden sm:inline">
                    · {TIME_OF_DAY_LABELS[timeOfDay]}
                  </span>
                </div>
              </div>

              {/* Sliding 180% Panoramic Layer (or 100% Static Room) */}
              <div
                data-testid="panorama-track"
                data-pan-pct={Math.round(panPct)}
                style={{
                  width: room.isPanorama ? '180%' : '100%',
                  transform: `translate3d(${translatePct.toFixed(3)}%, 0, 0)`,
                }}
                className="relative h-full will-change-transform transition-transform duration-150 ease-out"
              >
                {customRoomMedia?.kind === 'video' ? (
                  <video
                    src={customRoomMedia.url}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <img
                    src={customRoomMedia?.url ?? room.defaultBackdropUrl}
                    alt={room.name}
                    style={
                      room.backdropFilter && !customRoomMedia
                        ? { filter: room.backdropFilter }
                        : undefined
                    }
                    className="w-full h-full object-cover pointer-events-none"
                  />
                )}

                <div className="absolute inset-0 pointer-events-none" style={timeOverlayStyle} />

                {/* Flashlight Beam Cone */}
                {!isPitchDark && flashlightOn ? (
                  <div
                    className="absolute inset-0 z-10 pointer-events-none"
                    style={{
                      background: room.requiresFlashlight
                        ? `radial-gradient(circle 340px at ${cursorPct.x}% ${cursorPct.y}%, rgba(255,236,190,0.16) 0%, rgba(9,17,24,0.22) 55%, rgba(3,6,10,0.68) 100%)`
                        : `radial-gradient(circle 320px at ${cursorPct.x}% ${cursorPct.y}%, rgba(255,236,190,0.14) 0%, rgba(9,17,24,0.08) 55%, rgba(3,6,10,0.28) 100%)`,
                    }}
                  />
                ) : null}

                {/* Hotspots Interativos */}
                {visibleHotspots.map((hs) => {
                  const alreadyCollected = Boolean(hs.itemId && collectedItemIds.includes(hs.itemId));
                  const isFocused =
                    contextFocus?.kind === 'hotspot' && contextFocus.hotspot.id === hs.id;

                  const markerVars: React.CSSProperties =
                    hs.kind === 'collect'
                      ? alreadyCollected
                        ? ({
                            '--wid-marker-border': '#34d399',
                            '--wid-marker-glow': 'rgba(52, 211, 153, 0.65)',
                            '--wid-marker-ring': 'rgba(52, 211, 153, 0.22)',
                          } as React.CSSProperties)
                        : ({
                            '--wid-marker-border': '#f7c36a',
                            '--wid-marker-glow': 'rgba(247, 195, 106, 0.85)',
                            '--wid-marker-ring': 'rgba(247, 195, 106, 0.28)',
                          } as React.CSSProperties)
                      : hs.kind === 'peephole' || hs.kind === 'event_rabbit_day'
                        ? ({
                            '--wid-marker-border': '#fb7185',
                            '--wid-marker-glow': 'rgba(244, 63, 94, 0.78)',
                            '--wid-marker-ring': 'rgba(244, 63, 94, 0.25)',
                          } as React.CSSProperties)
                        : hs.kind === 'navigate'
                          ? ({
                              '--wid-marker-border': '#e59a38',
                              '--wid-marker-glow': 'rgba(229, 154, 56, 0.75)',
                              '--wid-marker-ring': 'rgba(229, 154, 56, 0.25)',
                            } as React.CSSProperties)
                          : ({
                              '--wid-marker-border': '#38bdf8',
                              '--wid-marker-glow': 'rgba(56, 189, 248, 0.72)',
                              '--wid-marker-ring': 'rgba(56, 189, 248, 0.24)',
                            } as React.CSSProperties);

                  return (
                    <button
                      key={hs.id}
                      type="button"
                      data-testid={`hotspot-${hs.id}`}
                      aria-label={`${hs.label}${hs.sublabel ? ` — ${hs.sublabel}` : ''}`}
                      title={hs.label}
                      onMouseEnter={() => setContextFocus({ kind: 'hotspot', hotspot: hs })}
                      onFocus={() => setContextFocus({ kind: 'hotspot', hotspot: hs })}
                      onClick={() => handleHotspotClick(hs)}
                      style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%`, ...markerVars }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 wid-diamond-marker ${
                        isFocused ? 'active' : ''
                      }`}
                    >
                      <span className="wid-diamond-marker-inner">
                        {hs.kind === 'navigate' ? (
                          <DoorOpen className="w-3.5 h-3.5 text-[#fde68a]" />
                        ) : hs.kind === 'collect' ? (
                          alreadyCollected ? (
                            <PackageCheck className="w-3.5 h-3.5 text-[#6ee7b7]" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#fde68a]" />
                          )
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-[#7dd3fc]" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Pitch Darkness Overlay (A Sala Escura) */}
              {isPitchDark ? (
                <div
                  data-testid="pitch-dark-overlay"
                  className="absolute inset-0 z-[22] flex items-center justify-center p-4"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 50%, rgba(4,7,11,0.88) 0%, rgba(2,4,7,0.98) 65%)',
                  }}
                >
                  <div className="rpg-window max-w-md p-5 text-center space-y-3">
                    <div className="rpg-label text-[16px] uppercase">
                      Escuridão Absoluta — A Sala Escura
                    </div>
                    <p className="rpg-text text-[14px] text-[#cbd7e6] leading-relaxed">
                      O breu engole a cela e a passagem oculta dos andares subterrâneos. Acenda a
                      Lanterna para revelar as pistas e a escadaria rumo a Gehenna.
                    </p>
                    <button
                      type="button"
                      data-testid="dark-overlay-turn-on-flashlight"
                      onClick={onToggleFlashlight}
                      className="rpg-nav-btn active px-4 py-1.5 inline-flex items-center gap-2"
                    >
                      <Flashlight className="w-4 h-4 text-[#ebd084]" />
                      <span>Acender Lanterna [F]</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Setas Laterais para Panorama 180° */}
              {room.isPanorama ? (
                <>
                  <button
                    type="button"
                    data-testid="pan-left-btn"
                    aria-label="Olhar para a Esquerda"
                    title="Olhar Esquerda [A]"
                    onClick={() => setPanPct((p) => clampPanoramaPct(p - 22))}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-25 rpg-btn w-8 h-12 flex items-center justify-center opacity-85 hover:opacity-100"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    data-testid="pan-right-btn"
                    aria-label="Olhar para a Direita"
                    title="Olhar Direita [D]"
                    onClick={() => setPanPct((p) => clampPanoramaPct(p + 22))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-25 rpg-btn w-8 h-12 flex items-center justify-center opacity-85 hover:opacity-100"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              ) : null}

              {/* Medalhões dos NPCs presentes na sala (canto inferior esquerdo da cena) */}
              {!isPitchDark && roomNpcs.length > 0 ? (
                <div className="absolute bottom-2.5 left-2.5 z-25 flex items-end gap-2">
                  {roomNpcs.map((npc) => {
                    const npcMedia = customMedia[`npc:${npc.id}`];
                    const canonicalPortrait = resolveNpcCanonicalPortrait(npc);
                    const isFocused = contextFocus?.kind === 'npc' && contextFocus.npc.id === npc.id;
                    return (
                      <div key={npc.id} className="group relative flex flex-col items-center gap-1">
                        {editMode ? (
                          <button
                            type="button"
                            title={`Trocar Arte / Vídeo de ${npc.name}`}
                            aria-label={`Trocar Arte ou Vídeo de ${npc.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              pendingUploadNpcIdRef.current = npc.id;
                              npcQuickUploadInputRef.current?.click();
                            }}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute -top-1 -right-1 z-30 w-5 h-5 bg-[#132030] border border-[#ebd084] text-[#ebd084] flex items-center justify-center cursor-pointer"
                          >
                            <ImagePlus className="w-3 h-3" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          data-testid={`scene-npc-${npc.id}`}
                          aria-label={`Conversar com ${npc.name}`}
                          onMouseEnter={() => setContextFocus({ kind: 'npc', npc })}
                          onClick={() => setActiveNpcId(npc.id)}
                          className={`w-[50px] h-[50px] border-2 bg-[#0b121c] overflow-hidden cursor-pointer ${
                            isFocused ? 'border-[#ebd084]' : 'border-[#8c9fae] hover:border-[#ebd084]'
                          }`}
                        >
                          {npcMedia ? (
                            npcMedia.kind === 'video' ? (
                              <video
                                src={npcMedia.url}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={npcMedia.url}
                                alt={npc.name}
                                className="w-full h-full object-cover object-top"
                              />
                            )
                          ) : canonicalPortrait ? (
                            <img
                              src={canonicalPortrait}
                              alt={npc.name}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="rpg-label text-[14px]">{npc.monogram}</span>
                          )}
                        </button>
                        <span
                          data-testid={`dock-npc-${npc.id}`}
                          className="px-1.5 py-0.5 bg-[#09101a]/90 border border-[#6e8191] text-[12px] font-bold text-white leading-none"
                        >
                          {npc.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Toast Notification */}
              {toastMsg ? (
                <div
                  data-testid="exploration-toast"
                  className="absolute top-12 left-1/2 -translate-x-1/2 z-35 rpg-window px-4 py-1.5 text-[14px] font-bold text-[#86efac]"
                >
                  {toastMsg}
                </div>
              ) : null}

              {/* Inspection / Peephole Overlay */}
              {inspection ? (
                <div
                  data-testid="inspection-overlay"
                  className="absolute inset-0 z-30 bg-[#04070c]/88 flex items-center justify-center p-4"
                >
                  <div className="rpg-window w-full max-w-lg p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-[#ebd084]" />
                        <h3 className="rpg-label text-[17px]">{inspection.title}</h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Fechar Inspeção"
                        onClick={() => setInspection(null)}
                        className="rpg-btn p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="rpg-text text-[15px] text-[#e8dec8] leading-relaxed">
                      {inspection.body}
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/15">
                      {inspection.peepholeNpcId && EXPLORATION_NPCS[inspection.peepholeNpcId] ? (
                        <button
                          type="button"
                          data-testid="peephole-talk-npc-btn"
                          onClick={() => {
                            const targetId = inspection.peepholeNpcId!;
                            setInspection(null);
                            setActiveNpcId(targetId);
                          }}
                          className="rpg-nav-btn active px-3.5 py-1.5 flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>
                            Sussurrar para {EXPLORATION_NPCS[inspection.peepholeNpcId].name}
                          </span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setInspection(null)}
                        className="rpg-btn px-3.5 py-1.5"
                      >
                        Afastar-se
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Interactive Survival Rule Encounter: Floresta Escura do "Dia do Coelho" */}
              {rabbitModalOpen ? (
                <div
                  data-testid="rabbit-day-modal"
                  className="absolute inset-0 z-30 bg-[#04060a]/90 flex items-center justify-center p-4"
                >
                  <div className="rpg-window w-full max-w-xl p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <h3 className="rpg-label text-[17px] text-[#fda4af] uppercase">
                        Floresta Escura — O &ldquo;Dia do Coelho&rdquo;
                      </h3>
                      <button
                        type="button"
                        aria-label="Fechar Evento"
                        onClick={() => setRabbitModalOpen(false)}
                        className="rpg-btn p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {!rabbitOutcome ? (
                      <>
                        <p className="rpg-text text-[15px] text-[#e8dec8] leading-relaxed">
                          Além da cerca arrebentada dos fundos de Rosewood, a névoa abre-se entre os
                          pinheiros altos. Uma figura alta e imóvel com uma máscara pálida de coelho
                          observa a partir da linha das árvores. Como você reage?
                        </p>
                        <div className="space-y-2">
                          <button
                            type="button"
                            data-testid="rabbit-choice-survive"
                            onClick={() => handleRabbitChoice('look_down_walk')}
                            className="w-full p-2.5 text-left bg-[#0f1f18] border-2 border-[#4ade80] text-white font-semibold text-[14px] cursor-pointer"
                          >
                            1. Baixar o olhar para o chão e retornar passo a passo sem correr.
                          </button>
                          <button
                            type="button"
                            data-testid="rabbit-choice-run"
                            onClick={() => handleRabbitChoice('run_away')}
                            className="w-full p-2.5 text-left bg-[#281016] border-2 border-[#fb7185] text-white font-semibold text-[14px] cursor-pointer"
                          >
                            2. Virar as costas e correr o mais rápido possível para dentro.
                          </button>
                          <button
                            type="button"
                            data-testid="rabbit-choice-stare"
                            onClick={() => handleRabbitChoice('stare_with_light')}
                            className="w-full p-2.5 text-left bg-[#141d2a] border-2 border-[#8c9fae] text-white font-semibold text-[14px] cursor-pointer"
                          >
                            3. Sustentar o olhar fixo na máscara e avançar um passo.
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div
                          className={`p-3 border-2 ${
                            rabbitOutcome.survived
                              ? 'bg-[#0f241b] border-[#4ade80] text-[#dcfce7]'
                              : 'bg-[#2a1016] border-[#fb7185] text-[#ffe4e6]'
                          }`}
                        >
                          <div className="rpg-label text-[16px] mb-1">{rabbitOutcome.title}</div>
                          <p className="rpg-text text-[14px] leading-relaxed">
                            {rabbitOutcome.narrative}
                          </p>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            data-testid="rabbit-outcome-continue"
                            onClick={() => {
                              const retreat = rabbitOutcome.retreatToRoomId;
                              setRabbitModalOpen(false);
                              setRabbitOutcome(null);
                              if (retreat) onChangeRoom(retreat);
                            }}
                            className="rpg-nav-btn active px-4 py-1.5"
                          >
                            {rabbitOutcome.retreatToRoomId ? 'Recuar ao Corredor' : 'Permanecer no Pátio'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* COLUNA DIREITA: Alcyone, Vicent, Atchia */}
        <aside
          aria-label="Grupo Direito"
          data-testid="crpg-right-party-column"
          className="hidden lg:flex flex-col gap-2 min-h-0 overflow-hidden"
        >
          {CRPG_PARTY_RIGHT_IDS.map((id) => renderPartyCard(id))}
        </aside>
      </div>

      {/* =====================================================================
          PAINEL INFERIOR CRPG LIMPO (ESTILO WIZARDRY 8):
          - EM MODO 3D: ESQUERDA (Arma Empunhada) | CENTRO (Atributos Reais & Munição) | DIREITA (Expedição)
          - EM MODO 2D: Locomoção Clássica Rosewood / Sunavesta
      ====================================================================== */}
      {explorationMode === '3d_psx' ? (
        <footer
          data-testid="crpg-bottom-deck"
          className="rpg-window shrink-0 px-2.5 py-2 grid grid-cols-1 lg:grid-cols-[312px_minmax(0,1fr)_268px] gap-2.5 items-stretch"
        >
          {/* MÓDULO ESQUERDO: ARMA EMPUNHADA NO MOMENTO */}
          <div
            data-testid="equipped-weapon-hud-panel"
            className="flex flex-col justify-between gap-1.5 min-w-0 lg:border-r lg:border-white/15 lg:pr-2.5"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#ebd084]">
                    Arma Empunhada
                  </span>
                  <span className="text-[11px] font-bold px-1 bg-[#131d2c] border border-[#6e8191] text-[#dce6f0]">
                    {equippedWeaponData.tier}
                  </span>
                  <span className="text-[11px] font-bold text-[#9eb4c7] truncate">
                    {spiralMeta.label}
                  </span>
                </div>
                <div
                  data-testid="equipped-weapon-hud-name"
                  className="rpg-value text-[15px] leading-tight truncate mt-0.5"
                >
                  {equippedWeaponData.name}
                </div>
              </div>
              <button
                type="button"
                data-testid="open-psx-weapon-3d-btn"
                onClick={() => onOpenInventoryWeapons3D?.(psxWeaponId)}
                title="Inspecionar Arma 3D no Inventário"
                className="rpg-btn px-2 py-1 text-[12px] shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5 text-[#ebd084]" />
                <span>3D</span>
              </button>
            </div>

            {/* Troca Rápida das 5 Armas 3D PSX na Mão */}
            <div className="grid grid-cols-5 gap-1">
              {PSX_3D_RANKED_WEAPONS.map((w) => {
                const wId = w.id as PsxWeapon3DId;
                const active = psxWeaponId === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    data-testid={`hud-quick-weapon-${wId}`}
                    onClick={() => {
                      setPsxWeaponId(wId);
                      onEquipWeapon?.(wId);
                    }}
                    className={`px-0.5 py-1 border text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#254473] border-[#ebd084] text-white'
                        : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                    }`}
                    title={w.name}
                  >
                    {QUICK_PSX_WEAPON_LABELS[wId]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* MÓDULO CENTRAL: ATRIBUTOS REAIS DA ARMA & MUNIÇÃO ATIVA */}
          <div
            data-testid="weapon-stats-ammo-deck"
            className="flex flex-col justify-between gap-1.5 min-w-0"
          >
            {/* Linha 1: Atributos Matemáticos Reais da Arma Empunhada */}
            <div className="grid grid-cols-5 gap-1.5 bg-[#0c131e] border border-white/15 px-2 py-1 text-center">
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#ebd084] leading-none">
                  Dano AD
                </span>
                <strong className="text-[14px] font-bold text-white tabular-nums">
                  +{effectiveAd}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#4ce0f5] leading-none">
                  Dano AP
                </span>
                <strong className="text-[14px] font-bold text-white tabular-nums">
                  +{effectiveAp}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#ebd084] leading-none">
                  Alcance
                </span>
                <strong className="text-[14px] font-bold text-white tabular-nums">
                  {equippedWeaponData.rangeBlocks} Bl
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#ebd084] leading-none">
                  Peso / ENE
                </span>
                <strong className="text-[14px] font-bold text-white tabular-nums">
                  {equippedWeaponData.weightKg}kg
                  {equippedWeaponData.eneWeightKg > 0 ? `/${equippedWeaponData.eneWeightKg}` : ''}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#ebd084] leading-none">
                  Ruído
                </span>
                <strong
                  data-testid="hud-weapon-noise-value"
                  className="text-[14px] font-bold text-white tabular-nums"
                >
                  {equippedWeaponData.noiseModBlocks > 0
                    ? `+${equippedWeaponData.noiseModBlocks} Bl`
                    : 'Silenc.'}
                </strong>
              </div>
            </div>

            {/* Linha 2: Munição Ativa, Estoque Real & Botão de Disparo/Golpe */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto">
                <span className="text-[11px] font-bold text-[#ebd084] uppercase shrink-0">
                  Munição:
                </span>
                <span
                  data-testid="hud-active-ammo-readout"
                  className="text-[12px] font-bold text-white whitespace-nowrap shrink-0 tabular-nums"
                >
                  {activeAmmoInfo.label.replace(/^Cartucho\s+/i, '')} (x{activeAmmoStock})
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {QUICK_AMMO_KEYS.map((item) => {
                    const selected = activeAmmo === item.key;
                    const count = ammoStock[item.key] ?? 0;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`hud-ammo-btn-${item.key}`}
                        onClick={() => onSelectActiveAmmo(item.key)}
                        title={`${AMMO_BALLISTICS[item.key].label}: ${count} disponíveis`}
                        className={`px-1.5 py-0.5 border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-[#254473] border-[#ebd084] text-white'
                            : 'bg-[#101824] border-[#526577] text-[#b8c7d6] hover:border-[#ebd084]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 inline-block shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.short}</span>
                        <span className="text-[#ebd084] tabular-nums">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="psx-fire-weapon-btn"
                onClick={() => {
                  if (isFirearmEquipped) {
                    if (activeAmmoStock > 0) {
                      onConsumeAmmo(activeAmmo);
                      setAttackSignal((n) => n + 1);
                    } else {
                      showToast(`Sem munição (${activeAmmoInfo.label}) — forje na aba Munição.`);
                    }
                  } else {
                    setAttackSignal((n) => n + 1);
                  }
                }}
                className="rpg-nav-btn active px-3 py-1 text-[13px] whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#ebd084]" />
                <span>{isFirearmEquipped ? 'Disparar' : 'Golpear'}</span>
              </button>
            </div>
          </div>

          {/* MÓDULO DIREITO: ZONA 3D, CÂMERA 1ª/3ª PESSOA & EXPEDIÇÃO */}
          <div className="flex flex-col justify-between gap-1.5 lg:border-l lg:border-white/15 lg:pl-2.5">
            <div className="flex items-center gap-1">
              <select
                data-testid="psx-zone-selector"
                aria-label="Selecionar Mapa 3D"
                value={psxZoneId}
                onChange={(e) => {
                  setOpenBagCharId(null);
                  setActivePsxLandmark(null);
                  setActiveWorldNpc(null);
                  onChangePsxZone(e.target.value as PsxZoneId);
                }}
                className="flex-1 min-w-0 bg-[#0d1420] border-2 border-[#6e8191] text-white font-bold text-[13px] px-1.5 py-1 cursor-pointer"
              >
                {PSX_EXPLORATION_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="toggle-camera-perspective-btn"
                onClick={onToggleCameraPerspective}
                title="Alternar Câmera 1ª / 3ª Pessoa [V]"
                className={`rpg-nav-btn px-2 py-1 text-[12px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  engineProject.cameraPerspective === 'third_person' ? 'active' : ''
                }`}
              >
                {engineProject.cameraPerspective === 'third_person' ? '3ª [V]' : '1ª [V]'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                data-testid="pocket-inventory-shortcut"
                onClick={() =>
                  setOpenBagCharId((curr) => (curr === activeCharId ? null : activeCharId))
                }
                title={openBagCharId ? 'Fechar Bolsa' : 'Abrir Bolsa'}
                className={`rpg-nav-btn py-1 px-1 text-[12px] flex items-center justify-center whitespace-nowrap cursor-pointer ${
                  openBagCharId ? 'active' : ''
                }`}
              >
                Bolsa
              </button>

              <button
                type="button"
                data-testid="open-combat-25d-btn"
                onClick={onOpenCombat25D}
                title="Combate Tático 2.5D"
                className="rpg-nav-btn py-1 px-1 text-[12px] flex items-center justify-center whitespace-nowrap border-[#d97706] cursor-pointer"
              >
                Luta
              </button>

              <button
                type="button"
                data-testid="toggle-flashlight-2d-btn"
                title={`Lanterna [F]: ${flashlightOn ? 'Ligada' : 'Desligada'}`}
                onClick={onToggleFlashlight}
                className={`rpg-btn py-1 px-1 text-[12px] flex items-center justify-center whitespace-nowrap cursor-pointer ${
                  flashlightOn ? 'active text-[#fef08a]' : ''
                }`}
              >
                Luz [F]
              </button>

              <button
                type="button"
                data-testid="explore-open-studio-btn"
                title="Abrir Oficina & Engine 3D (Personagens, Mapas, NPCs & JSON)"
                onClick={() => onOpenTab('STUDIO')}
                className="rpg-btn py-1 px-1 text-[12px] flex items-center justify-center whitespace-nowrap cursor-pointer"
              >
                Engine
              </button>
            </div>
          </div>
        </footer>
      ) : (
        /* PAINEL INFERIOR DO MODO 2D CLÁSSICO (ROSEWOOD / SUNAVESTA) */
        <footer
          data-testid="crpg-bottom-deck"
          className="rpg-window shrink-0 p-2 grid grid-cols-1 lg:grid-cols-[344px_minmax(0,1fr)_258px] gap-2.5 items-stretch"
        >
          <div className="flex flex-col justify-between gap-1.5 min-w-0 lg:border-r lg:border-white/15 lg:pr-2.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="region-btn-rosewood"
                  onClick={() => switchRegion('rosewood')}
                  className={`rpg-btn px-2 py-0.5 text-[12px] cursor-pointer ${
                    room.regionId === 'rosewood' ? 'active' : ''
                  }`}
                >
                  Rosewood
                </button>
                <button
                  type="button"
                  data-testid="region-btn-sunavesta"
                  onClick={() => switchRegion('sunavesta')}
                  className={`rpg-btn px-2 py-0.5 text-[12px] cursor-pointer ${
                    room.regionId === 'sunavesta' ? 'active' : ''
                  }`}
                >
                  Sunavesta
                </button>
              </div>
              <div className="flex items-center gap-1">
                {TIME_MODES.map((t) => {
                  const active = timeOfDay === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`time-btn-${t.id}`}
                      title={t.label}
                      aria-label={t.label}
                      aria-pressed={active}
                      onClick={() => onChangeTimeOfDay(t.id)}
                      className={`w-7 h-7 flex items-center justify-center border cursor-pointer ${
                        active
                          ? 'bg-[#254473] border-[#ebd084] text-[#ebd084]'
                          : 'bg-[#121a28] border-[#526577] text-[#b9cadb] hover:border-[#ebd084]'
                      }`}
                    >
                      {t.id === 'manha' ? (
                        <Sun className="w-3.5 h-3.5" />
                      ) : t.id === 'crepusculo' ? (
                        <Sunset className="w-3.5 h-3.5" />
                      ) : (
                        <Moon className="w-3.5 h-3.5" />
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-testid="toggle-flashlight-2d-btn"
                  title={`Lanterna [F]: ${flashlightOn ? 'Ligada' : 'Desligada'}`}
                  onClick={onToggleFlashlight}
                  className={`h-7 px-1.5 border text-[13px] font-bold flex items-center gap-0.5 cursor-pointer ${
                    flashlightOn
                      ? 'bg-[#b4731a] border-[#fef08a] text-white'
                      : 'bg-[#121a28] border-[#526577] text-[#dce6f0]'
                  }`}
                >
                  {flashlightOn ? (
                    <Flashlight className="w-3.5 h-3.5" />
                  ) : (
                    <FlashlightOff className="w-3.5 h-3.5" />
                  )}
                  <span>F</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                data-testid="room-selector"
                aria-label="Locomoção: Selecionar Cômodo"
                value={room.id}
                onChange={(e) => {
                  setOpenBagCharId(null);
                  onChangeRoom(e.target.value);
                }}
                className="flex-1 min-w-0 bg-[#0d1420] border-2 border-[#6e8191] text-white font-bold text-[13px] px-1.5 py-0.5 cursor-pointer"
              >
                {regionRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {roomExits[0] ? (
                <button
                  type="button"
                  onClick={() => handleHotspotClick(roomExits[0])}
                  className="rpg-btn px-2 py-0.5 text-[12px] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <DoorOpen className="w-3.5 h-3.5 text-[#ebd084]" />
                  <span>{roomExits[0].label.split('—')[0].trim()}</span>
                </button>
              ) : null}
            </div>
          </div>

          <div
            data-testid="exploration-context-box"
            className="flex flex-col justify-between gap-1.5 min-w-0"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1">
              <span className="rpg-label text-[15px] truncate">
                {openBagCharId
                  ? `BOLSA INDIVIDUAL · ${ROSTER_DB[openBagCharId]?.name.toUpperCase()}`
                  : contextFocus?.kind === 'hotspot'
                    ? contextFocus.hotspot.label
                    : contextFocus?.kind === 'npc'
                      ? `Conversar com ${contextFocus.npc.name}`
                      : `${room.name} — ${room.bookRef}`}
              </span>
              <span className="text-[13px] font-bold text-[#9eb4c7] shrink-0">
                Ativo: {activeCharacterName.split(' ')[0]}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 pt-0.5 max-h-[54px] overflow-y-auto">
              {visibleHotspots.map((hs) => {
                const collected = Boolean(hs.itemId && collectedItemIds.includes(hs.itemId));
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onMouseEnter={() => setContextFocus({ kind: 'hotspot', hotspot: hs })}
                    onClick={() => handleHotspotClick(hs)}
                    className="rpg-btn px-2 py-0.5 text-[13px] whitespace-nowrap flex items-center gap-1 cursor-pointer"
                  >
                    <span className="text-[#ebd084]">{getHotspotActionLabel(hs, collected)}:</span>
                    <span>{hs.label.split('—')[0].trim()}</span>
                  </button>
                );
              })}
              {!isPitchDark &&
                roomNpcs.map((npc) => (
                  <button
                    key={npc.id}
                    type="button"
                    onMouseEnter={() => setContextFocus({ kind: 'npc', npc })}
                    onClick={() => setActiveNpcId(npc.id)}
                    className="rpg-nav-btn px-2 py-0.5 text-[13px] whitespace-nowrap flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#ebd084]" />
                    <span>{npc.name}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 lg:border-l lg:border-white/15 lg:pl-2.5 content-center">
            <button
              type="button"
              data-testid="pocket-inventory-shortcut"
              onClick={() =>
                setOpenBagCharId((curr) => (curr === activeCharId ? null : activeCharId))
              }
              className={`rpg-nav-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 cursor-pointer ${
                openBagCharId ? 'active' : ''
              }`}
            >
              <Backpack className="w-4 h-4 text-[#ebd084] shrink-0" />
              <span className="truncate">{openBagCharId ? 'Fechar Bolsa' : 'Bolsa'}</span>
            </button>

            <button
              type="button"
              data-testid="open-combat-25d-btn"
              onClick={onOpenCombat25D}
              className="rpg-nav-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 border-[#d97706] cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[#fbbf24] shrink-0" />
              <span>Combate</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTab('STUDIO')}
              className="rpg-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-4 h-4 text-[#ebd084] shrink-0" />
              <span>Oficina</span>
            </button>

            {editMode ? (
              customRoomMedia ? (
                <button
                  type="button"
                  onClick={() => void handleResetMediaKey(roomMediaKey, room.name)}
                  className="rpg-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 text-[#fda4af] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Padrão</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="upload-room-media-btn"
                  onClick={() => roomUploadInputRef.current?.click()}
                  className="rpg-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#ebd084] shrink-0" />
                  <span>Arte</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => onOpenTab('MAP')}
                className="rpg-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#7dd3fc] shrink-0" />
                <span>Atlas</span>
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Visual Novel 2D NPC Dialogue Overlay */}
      {activeNpc ? (
        <VisualNovelModal
          npc={activeNpc}
          room={room}
          contextTag={liveContextTag}
          activeCharacterName={activeCharacterName}
          customNpcMedia={customMedia[`npc:${activeNpc.id}`]}
          customRoomMedia={customRoomMedia}
          history={dialogueMap[activeNpc.id] ?? []}
          onAppendMessages={handleAppendNpcMessages}
          onUploadNpcMedia={(npcId, file) =>
            void handleUploadMediaKey(`npc:${npcId}`, file, activeNpc.name)
          }
          onResetNpcMedia={(npcId) => void handleResetMediaKey(`npc:${npcId}`, activeNpc.name)}
          onClose={() => setActiveNpcId(null)}
        />
      ) : null}
    </section>
  );
};
