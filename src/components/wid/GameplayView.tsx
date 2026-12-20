import React from 'react';
import type {
  AnatomicalZoneId,
  PlayableHeroId,
  SandboxConfig,
} from '../../game/alcyoneKit';
import type { ModelImportMode } from '../../game/glbImporter';
import {
  AMMO_BALLISTICS,
  computeOccultistClassProfile,
  LOCK_ON_ZONES_ORDER,
  LOCK_ON_ZONE_SPECS,
  WORLD_TELEPORT_LIST,
  type ClassXpState,
  type LockOnSelectableZone,
  type WorldRegionId,
} from '../../game/mechanicsV52';
import type { ModelStudioSnapshot } from '../../game/modelStudioManager';
import type { TerrainBuildConfig } from '../../game/terrainBuilder';
import type { AtmosphereId, CameraMode, GameMode, HudSnapshot } from '../../game/types';
import type { AmmoKey, EneZoneId, RosterCharacter, WidTabId } from '../../data/widDatabase';
import { ModelStudioPanel } from './ModelStudioPanel';
import type { ModelStudioHandlers } from './ModelStudioPanel';
import { TerrainBuildPanel } from './TerrainBuildPanel';
import type { TerrainBuildHandlers } from './TerrainBuildPanel';

export interface CombatLogEntry {
  id: number;
  kind: 'ad' | 'ap' | 'true' | 'shield' | 'system' | 'clash';
  tag: string;
  message: string;
}

interface GameplayViewProps {
  visible: boolean;
  canvasMountRef: React.RefObject<HTMLDivElement | null>;
  character: RosterCharacter;
  playableHero: PlayableHeroId;
  onSelectPlayableHero: (hero: PlayableHeroId) => void;
  hud: HudSnapshot;
  sandbox: SandboxConfig;
  onUpdateSandbox: (patch: Partial<SandboxConfig>) => void;
  onResetFight: () => void;
  gameMode: GameMode;
  atmosphere: AtmosphereId;
  cameraMode: CameraMode;
  eneZone: EneZoneId;
  combatLogs: CombatLogEntry[];
  clashOpen: boolean;
  onOpenBladeClash: () => void;
  onResolveBladeClash: (choice: 'micro_step' | 'interrupt' | 'parry') => void;
  onSetAtmosphere: (id: AtmosphereId) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onCycleCameraMode: () => void;
  onToggleFlashlight: () => void;
  onTogglePause: () => void;
  onResetPosition: () => void;
  onOpenTab: (tab: WidTabId) => void;
  onTriggerAction: (
    action: 'punch' | 'kick' | 'roll' | 'jump' | 'shield' | 'skillQ' | 'skillW' | 'skillE' | 'skillR',
  ) => void;
  onTriggerAlcyoneSkill: (skill: 'aa' | 'q' | 'w' | 'e' | 'r') => void;
  onTriggerContextInteract: () => void;
  marxDialogOpen: boolean;
  onCloseMarxDialog: () => void;
  onAcceptMarxContract: (contractId: string) => void;
  onClaimMarxContract: (contractId: string) => void;
  studio: ModelStudioSnapshot;
  studioOpen: boolean;
  onToggleStudioOpen: () => void;
  studioBusyMode: ModelImportMode | null;
  studioError: string | null;
  studioHandlers: ModelStudioHandlers;
  classXp: ClassXpState;
  activeAmmo: AmmoKey;
  activeAmmoStock: number;
  onToggleLockOn: () => void;
  onSelectLockZone: (zone: LockOnSelectableZone) => void;
  onThrowStone: () => void;
  onFireActiveAmmo: () => void;
  onTeleportToRegion: (regionId: WorldRegionId) => void;
  terrainBuild: TerrainBuildConfig;
  terrainBuildHandlers: TerrainBuildHandlers;
  onUpdateTerrainBuild: (patch: Partial<TerrainBuildConfig>) => void;
  onResetTerrainSculpt: () => void;
  onOpenSaveModal: () => void;
  onDisableLab3D?: () => void;
}

const WEATHER_BUTTONS: readonly { id: AtmosphereId; label: string; idleColor: string }[] = [
  { id: 'violet_night', label: 'Noite', idleColor: 'text-sky-200' },
  { id: 'day', label: 'Dia', idleColor: 'text-gray-300' },
  { id: 'blood_moon', label: 'Eclipse', idleColor: 'text-rose-300' },
  { id: 'dusk', label: 'Crepúsculo', idleColor: 'text-amber-300' },
  { id: 'misty_woods', label: 'Névoa', idleColor: 'text-slate-200' },
];

const CAMERA_BUTTONS: readonly { id: CameraMode; label: string; short: string }[] = [
  { id: 'third_person', label: '1: 3ª Pessoa', short: '3ªP' },
  { id: 'duel', label: '2: Duelo', short: 'Duelo' },
  { id: 'first_person', label: '3: 1ª Pessoa', short: '1ªP' },
];

function logTagColor(kind: CombatLogEntry['kind']): string {
  switch (kind) {
    case 'ad':
      return 'text-orange-400';
    case 'ap':
      return 'text-purple-400';
    case 'true':
      return 'text-rose-300';
    case 'shield':
      return 'text-amber-300';
    case 'clash':
      return 'text-emerald-400';
    default:
      return 'text-lux-gold';
  }
}

export const GameplayView: React.FC<GameplayViewProps> = ({
  visible,
  canvasMountRef,
  character,
  playableHero,
  hud,
  sandbox,
  onUpdateSandbox,
  onResetFight,
  gameMode,
  atmosphere,
  cameraMode,
  combatLogs,
  clashOpen,
  onOpenBladeClash,
  onResolveBladeClash,
  onSetAtmosphere,
  onSetCameraMode,
  onCycleCameraMode,
  onToggleFlashlight,
  onTogglePause,
  onResetPosition,
  onOpenTab,
  onTriggerAction,
  onTriggerAlcyoneSkill,
  onTriggerContextInteract,
  marxDialogOpen,
  onCloseMarxDialog,
  onAcceptMarxContract,
  onClaimMarxContract,
  studio,
  studioOpen,
  onToggleStudioOpen,
  studioBusyMode,
  studioError,
  studioHandlers,
  classXp,
  activeAmmo,
  activeAmmoStock,
  onToggleLockOn,
  onSelectLockZone,
  onThrowStone,
  onFireActiveAmmo,
  onTeleportToRegion,
  terrainBuild,
  terrainBuildHandlers,
  onUpdateTerrainBuild,
  onResetTerrainSculpt,
  onOpenSaveModal,
  onDisableLab3D,
}) => {
  const [teleportOpen, setTeleportOpen] = React.useState(false);
  const [devDrawerOpen, setDevDrawerOpen] = React.useState(false);

  React.useEffect(() => {
    if (!visible || gameMode !== 'playing') {
      setTeleportOpen(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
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
      if (e.code === 'Tab' && !e.repeat) {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setDevDrawerOpen((v) => !v);
      } else if (e.code === 'KeyY' && !e.repeat) {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setTeleportOpen((v) => {
          const next = !v;
          if (next && terrainBuild.active) {
            onUpdateTerrainBuild({ active: false });
          }
          if (next && studioOpen) {
            onToggleStudioOpen();
          }
          return next;
        });
      } else if (e.code === 'KeyB' && !e.repeat) {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setTeleportOpen(false);
        if (studioOpen) onToggleStudioOpen();
        onUpdateTerrainBuild({ active: !terrainBuild.active });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, gameMode, terrainBuild.active, onUpdateTerrainBuild, studioOpen, onToggleStudioOpen]);

  const isAlcyone = playableHero === 'alcyone';
  const st = hud.alcyoneStats;
  const isPaused = gameMode === 'paused';
  const classProfile = computeOccultistClassProfile(classXp);
  const activeAmmoSpec = AMMO_BALLISTICS[activeAmmo];
  const currentCamShort = CAMERA_BUTTONS.find((c) => c.id === cameraMode)?.short ?? '3ªP';

  const displayMaxHp = isAlcyone ? st.maxHp : Math.max(120, hud.maxHp);
  const displayHp = Math.min(displayMaxHp, hud.hp);
  const hpPct = Math.max(0, Math.min(100, (displayHp / Math.max(1, displayMaxHp)) * 100));

  const displayMaxEne = isAlcyone ? st.maxEne : 100;
  const displayEne = isAlcyone ? hud.ene : hud.shieldEnergy;
  const enePct = Math.max(0, Math.min(100, (displayEne / Math.max(1, displayMaxEne)) * 100));

  const stmPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const showingLivingTarget = Boolean(hud.engagedLivingTargetName);
  const targetCurHp = showingLivingTarget ? hud.engagedLivingTargetHp : hud.dummyHp;
  const targetMaxHp = showingLivingTarget ? Math.max(1, hud.engagedLivingTargetMaxHp) : Math.max(1, hud.dummyMaxHp);
  const dummyHpPct = Math.max(0, Math.min(100, (targetCurHp / targetMaxHp) * 100));

  const samiraFocusLabel =
    hud.samiraEneFocus === 'legs'
      ? 'PERNAS'
      : hud.samiraEneFocus === 'arms'
        ? 'BRAÇOS'
        : 'OLHOS';
  const samiraDanceLabel = hud.samiraDanceMode === 'pacific' ? 'Pacífico' : 'Atlântico';

  const activeMainEnemy = studio.activeEnemyId
    ? studio.enemies.find((e) => e.id === studio.activeEnemyId) ?? null
    : null;

  const surfaceLabel =
    hud.surfaceType === 'stone'
      ? 'Pedra'
      : hud.surfaceType === 'dirt'
        ? 'Terra'
        : hud.surfaceType === 'mud'
          ? 'Lama'
          : hud.surfaceType === 'water'
            ? 'Água'
            : hud.surfaceType === 'sand'
              ? 'Areia'
              : 'Grama';

  return (
    <section
      id="view-GAME"
      className={`${visible ? 'flex' : 'hidden'} w-full h-full flex-col view-transition`}
    >
      {/* PALCO 3D EM 100% DA LARGURA (Sem coluna lateral fixa de debug!) */}
      <div className="relative flex-1 bg-black ornate-panel overflow-hidden">
        <div ref={canvasMountRef} id="webgl-stage" className="w-full h-full" />

        {/* Floating 3D-Projected Damage, AP Crit, Heal & Counter Popups */}
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {hud.popups.map((popup) => {
            const progress = Math.min(1, popup.age / popup.duration);
            const opacity = 1 - Math.pow(progress, 1.8);
            const colorClass =
              popup.kind === 'crit'
                ? 'text-fuchsia-300'
                : popup.kind === 'ap'
                  ? 'text-purple-300'
                  : popup.kind === 'heal'
                    ? 'text-emerald-300'
                    : popup.kind === 'enemy'
                      ? 'text-red-400'
                      : popup.kind === 'shield'
                        ? 'text-amber-300'
                        : popup.kind === 'air'
                          ? 'text-cyan-300'
                          : popup.kind === 'heavy'
                            ? 'text-amber-400'
                            : 'text-orange-400';
            return (
              <div
                key={popup.id}
                style={{
                  left: `${popup.screenX}px`,
                  top: `${popup.screenY}px`,
                  opacity,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute flex flex-col items-center whitespace-nowrap"
              >
                <span className={`font-gothic text-lg font-extrabold gothic-text-stroke ${colorClass}`}>
                  {popup.kind === 'shield'
                    ? popup.label
                    : popup.kind === 'heal'
                      ? `+${popup.amount}`
                      : popup.kind === 'enemy'
                        ? `-${popup.amount}`
                        : `${popup.amount}`}
                </span>
                {popup.kind !== 'shield' ? (
                  <span className="font-mono text-[9px] uppercase text-lux-parchment gothic-text-stroke">
                    {popup.label}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* ===================================================================== */}
        {/* 1. CANTO SUPERIOR ESQUERDO: UNIT FRAME COMPACTO DE JOGO REAL          */}
        {/* ===================================================================== */}
        {!devDrawerOpen ? (
          <div
            data-testid="unit-frame-hud"
            className="absolute top-3 left-3 z-20 w-[256px] bg-[#070d14]/88 border border-lux-gold/55 px-2.5 py-2 space-y-1.5 pointer-events-none"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 bg-lux-gold rotate-45 inline-block shrink-0" />
                <span className="dmc-title text-xs font-bold text-white truncate">
                  {isAlcyone ? 'ALCYONE' : character.name}
                </span>
              </div>
              <span
                className={`font-mono text-[8.5px] px-1 border font-bold shrink-0 ${
                  isAlcyone && hud.transformed
                    ? 'bg-red-700 border-amber-300 text-amber-100'
                    : 'bg-lux-crimson/90 border-lux-gold/75 text-lux-goldBright'
                }`}
              >
                {isAlcyone ? (hud.transformed ? 'TR. AP' : 'CAVALEIRO') : character.tier}
              </span>
            </div>

            {/* Barras Finas HP / ENE / EST */}
            <div className="space-y-1">
              <div>
                <div className="flex justify-between font-mono text-[8.5px] leading-none mb-0.5">
                  <span className="text-rose-400 font-bold">HP</span>
                  <span data-testid="player-hp-value" className="text-white tabular-nums font-bold">
                    {displayHp} / {displayMaxHp}
                  </span>
                </div>
                <div className="gothic-bar">
                  <div
                    className="gothic-bar-fill bg-gradient-to-r from-lux-crimson to-rose-500"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <div className="flex justify-between font-mono text-[8px] leading-none mb-0.5">
                    <span className="text-sky-400 font-bold">ENE</span>
                    <span className="text-sky-200 tabular-nums">
                      {displayEne}/{displayMaxEne}
                    </span>
                  </div>
                  <div className="gothic-bar">
                    <div
                      className="gothic-bar-fill bg-gradient-to-r from-sky-800 to-cyan-300"
                      style={{ width: `${enePct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-mono text-[8px] leading-none mb-0.5">
                    <span className="text-amber-400 font-bold">EST</span>
                    <span className="text-amber-200 tabular-nums">
                      {Math.round(hud.stamina)}/{hud.maxStamina}
                    </span>
                  </div>
                  <div className="gothic-bar">
                    <div
                      className="gothic-bar-fill bg-gradient-to-r from-amber-700 to-yellow-400"
                      style={{ width: `${stmPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Indicador Discreto de Som (Blocos), MS, Postura & Zona */}
            <div
              data-testid="acoustic-emission-indicator"
              className="pt-1 border-t border-lux-slate/70 flex items-center justify-between gap-1.5 font-mono text-[8.5px] tabular-nums"
            >
              <span
                className={`flex items-center gap-1 font-bold ${
                  hud.noiseTier === 'alto'
                    ? 'text-rose-300'
                    : hud.noiseTier === 'corrida_pesada'
                      ? 'text-amber-300'
                      : hud.noiseTier === 'passo_leve'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                }`}
              >
                <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 12h3m14 0h3M6.5 8.5a5 5 0 000 7m11-7a5 5 0 010 7M10 10.5a2 2 0 000 3m4-3a2 2 0 010 3" />
                </svg>
                <span>Som: {hud.noiseRadiusBlocks}B</span>
              </span>
              <span className="text-lux-gold">MS {hud.equipmentMsPct}%</span>
              {hud.isCrouching ? (
                <span
                  data-testid="stance-badge"
                  className="px-1 bg-emerald-950/90 border border-emerald-400/80 text-emerald-200 font-bold"
                >
                  AGACHADO
                </span>
              ) : hud.isSprinting ? (
                <span
                  data-testid="stance-badge"
                  className="px-1 bg-amber-950/90 border border-amber-400/80 text-amber-200 font-bold"
                >
                  CORRENDO
                </span>
              ) : null}
            </div>

            <div
              data-testid="world-zone-readout"
              className="flex items-center justify-between gap-2 font-mono text-[8.5px] text-gray-300"
            >
              <span className="truncate">{hud.worldZoneLabel}</span>
              <span className="text-lux-gold/90 uppercase shrink-0">{surfaceLabel}</span>
            </div>

            {hud.isSwimming ? (
              <div
                data-testid="hydro-status-badge"
                className="bg-[#061822]/90 border border-cyan-400/75 px-1.5 py-0.5 font-mono text-[8.5px] text-cyan-200 flex items-center justify-between"
              >
                <span className="font-bold tracking-wider">NADANDO</span>
                <span className="tabular-nums text-cyan-300">{hud.waterDepth.toFixed(1)}u</span>
              </div>
            ) : hud.inSwamp ? (
              <div
                data-testid="hydro-status-badge"
                className="bg-[#191c12]/90 border border-amber-500/70 px-1.5 py-0.5 font-mono text-[8.5px] text-amber-200 flex items-center justify-between"
              >
                <span className="font-bold tracking-wider">LAMAÇAL</span>
                <span className="tabular-nums text-amber-300">-15% MS</span>
              </div>
            ) : null}

            {/* Samira Authorial Kit & Aureole Moral Status Badges */}
            {!isAlcyone || hud.aureoleBlessed || hud.aureoleGuilt ? (
              <div
                data-testid="samira-passive-strip"
                className="pt-1 border-t border-lux-slate/70 flex flex-wrap items-center gap-1 font-mono text-[8px] tabular-nums"
              >
                {!isAlcyone ? (
                  <span
                    data-testid="samira-ene-focus-badge"
                    className={`px-1 py-0.5 border font-bold ${
                      hud.samiraEneFocus === 'eyes'
                        ? 'bg-sky-950/90 border-sky-400 text-sky-200'
                        : hud.samiraEneFocus === 'arms'
                          ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                          : 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    }`}
                  >
                    ENE: {samiraFocusLabel}
                  </span>
                ) : null}
                {!isAlcyone && hud.samiraFrictionStacks > 0 ? (
                  <span className="px-1 py-0.5 bg-lux-crimson/85 border border-lux-gold/75 text-amber-100 font-bold">
                    Fricção {hud.samiraFrictionStacks}/10 (+{hud.samiraFrictionStacks * 4}% AD)
                  </span>
                ) : null}
                {!isAlcyone && hud.samiraInDarkness ? (
                  <span className="px-1 py-0.5 bg-indigo-950/90 border border-indigo-400/80 text-indigo-200 font-bold">
                    Rãs Negras 3x HP+
                  </span>
                ) : null}
                {hud.aureoleBlessed ? (
                  <span className="px-1 py-0.5 bg-amber-950/90 border border-amber-300 text-amber-200 font-bold">
                    Bênção Aureole (-20% ENE)
                  </span>
                ) : hud.aureoleGuilt ? (
                  <span className="px-1 py-0.5 bg-rose-950/90 border border-rose-500 text-rose-200 font-bold">
                    Peso da Culpa
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ===================================================================== */}
        {/* 2. TOPO CENTRAL: BARRA DE VIDA DO INIMIGO / GANKI + LOCK-ON           */}
        {/* ===================================================================== */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[276px] xl:w-[320px] z-20 pointer-events-none flex flex-col gap-1.5">
          <div className="bg-[#05080c]/88 border border-lux-gold/45 px-2.5 py-1.5">
            <div className="flex justify-between items-center text-[10px] font-gothic tracking-wider text-lux-parchment mb-1 gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="w-2.5 h-2.5 bg-lux-crimson border border-lux-gold rotate-45 inline-block shrink-0" />
                <strong className="text-amber-200 truncate">
                  {showingLivingTarget
                    ? hud.engagedLivingTargetName
                    : activeMainEnemy
                      ? `GANKI • ${activeMainEnemy.fileName.replace(/\.(glb|gltf|obj|fbx)$/i, '')}`
                      : 'ALVO DE TREINO'}
                </strong>
                {hud.dummyBleeding && !showingLivingTarget ? (
                  <span className="font-mono text-[8.5px] px-1 bg-red-900 border border-red-400 text-red-100 shrink-0">
                    SANGUE {hud.bleedTimer}s
                  </span>
                ) : null}
              </span>
              <span className="font-mono text-[9.5px] text-lux-goldBright tabular-nums shrink-0">
                {showingLivingTarget ? 'VIVO' : `${hud.dummyDistanceBlocks.toFixed(1)}B`}
              </span>
            </div>
            <div className="w-full h-3.5 bg-black/95 border border-lux-gold/70 p-0.5 relative">
              <div
                data-testid="target-unit-hp"
                className="h-full bg-gradient-to-r from-lux-crimson via-red-600 to-amber-500 transition-all duration-200"
                style={{ width: `${dummyHpPct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-center font-mono text-[8.5px] leading-none font-bold text-white drop-shadow tabular-nums">
                {targetCurHp} / {targetMaxHp} HP
              </div>
            </div>

            {!isAlcyone && hud.samiraEneFocus === 'eyes' && hud.samiraEnemyIntent ? (
              <div
                data-testid="samira-eye-intent-banner"
                className="mt-1 px-1.5 py-0.5 bg-[#061d2e]/95 border border-sky-400/80 font-mono text-[8.5px] text-sky-200 text-center font-bold"
              >
                OLHOS ENE • {hud.samiraEnemyIntent}
              </div>
            ) : null}

            {hud.dummyCounterTelegraph > 0 ? (
              <div className="mt-1 h-1.5 bg-black border border-red-500/70">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.min(100, hud.dummyCounterTelegraph * 100)}%` }}
                />
              </div>
            ) : null}

            {(hud.dummyStunSec > 0 || hud.dummyAsDebuffSec > 0 || hud.dummyMsDebuffSec > 0) ? (
              <div className="mt-1 flex items-center justify-center gap-1 font-mono text-[8.5px] tabular-nums">
                {hud.dummyStunSec > 0 ? (
                  <span className="px-1.5 py-0.5 bg-rose-900/90 border border-rose-400 text-rose-100 font-bold">
                    STUN {hud.dummyStunSec}s
                  </span>
                ) : null}
                {hud.dummyAsDebuffSec > 0 ? (
                  <span className="px-1.5 py-0.5 bg-sky-950/90 border border-sky-400 text-sky-200">
                    AS -25% ({hud.dummyAsDebuffSec}s)
                  </span>
                ) : null}
                {hud.dummyMsDebuffSec > 0 ? (
                  <span className="px-1.5 py-0.5 bg-amber-950/90 border border-amber-400 text-amber-200">
                    MS -30% ({hud.dummyMsDebuffSec}s)
                  </span>
                ) : null}
              </div>
            ) : null}

            {hud.lockedOn ? (
              <div
                data-testid="lockon-hud-banner"
                className="mt-1.5 pt-1 border-t border-lux-gold/50 pointer-events-auto space-y-1"
              >
                <div className="flex items-center justify-between gap-1 font-mono text-[8.5px]">
                  <span className="text-lux-goldBright font-bold">
                    LOCK-ON • {hud.lockBehind ? 'COSTAS (1.6x)' : hud.lockZoneLabel}
                  </span>
                  <span className="text-gray-300 truncate">{hud.lockZoneBonus}</span>
                </div>
                <div className="grid grid-cols-4 gap-1 font-mono text-[8px]">
                  {LOCK_ON_ZONES_ORDER.map((z, idx) => {
                    const active = !hud.lockBehind && hud.lockSelectedZone === z;
                    return (
                      <button
                        key={z}
                        type="button"
                        data-testid={`lock-zone-btn-${z}`}
                        onClick={() => onSelectLockZone(z)}
                        className={`py-0.5 border cursor-pointer ${
                          active
                            ? 'bg-lux-crimson border-lux-gold text-white font-bold'
                            : 'bg-black/80 border-lux-slate text-gray-300 hover:border-lux-gold'
                        }`}
                      >
                        [{idx + 1}] {LOCK_ON_ZONE_SPECS[z].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* ALERTA DE PREDADOR NOTURNO / AUREOLE IMATURO */}
          {hud.activePredatorAlert ? (
            <div
              data-testid="predator-alert-banner"
              className="bg-[#21060b]/94 border border-rose-500/85 px-2.5 py-1 font-mono text-[9px] text-rose-100 text-center shadow-[0_8px_20px_rgba(0,0,0,0.85)]"
            >
              <strong className="text-rose-300 uppercase">AMEAÇA NOTURNA:</strong> {hud.activePredatorAlert}
              {hud.brincalhaoCountdown > 0 ? (
                <span className="ml-1.5 px-1 bg-rose-700 text-white font-bold tabular-nums">
                  {hud.brincalhaoCountdown.toFixed(1)}s
                </span>
              ) : null}
            </div>
          ) : null}

          {hud.aureoleCalmPct > 0 && !hud.aureoleBlessed && !hud.aureoleGuilt ? (
            <div
              data-testid="aureole-calm-banner"
              className="bg-[#1b160a]/94 border border-amber-400/85 px-2.5 py-1 font-mono text-[8.5px] text-amber-100 space-y-1"
            >
              <div className="flex justify-between">
                <span className="font-bold text-amber-300">ACALMANDO AUREOLE IMATURO (AGACHADO)</span>
                <span className="tabular-nums font-bold">{hud.aureoleCalmPct}%</span>
              </div>
              <div className="h-1.5 bg-black border border-amber-500/60">
                <div
                  className="h-full bg-gradient-to-r from-amber-600 to-yellow-200 transition-all"
                  style={{ width: `${Math.min(100, hud.aureoleCalmPct)}%` }}
                />
              </div>
            </div>
          ) : null}

          {/* BANNER ATIVO DO EDITOR RÁPIDO DE CENÁRIO NO MOUSE (CLICK-TO-PLACE) */}
          {studio.propBrush.active ? (
            <div
              data-testid="prop-brush-active-banner"
              className="pointer-events-auto bg-[#0b1f17]/95 border border-emerald-400/85 px-2.5 py-1 font-mono text-[8.5px] text-emerald-100 flex items-center justify-between gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
            >
              <span className="truncate">
                <strong className="text-emerald-300">POSICIONAR:</strong> Esq. Plantar • Scroll ±15° • Shift+Scroll Escala • Dir. Apagar
              </span>
              <button
                type="button"
                onClick={studioHandlers.onStopPropBrush}
                className="px-1.5 py-0.5 bg-black/80 border border-emerald-400/80 text-emerald-200 hover:bg-emerald-800 cursor-pointer shrink-0 font-bold"
              >
                ESC
              </button>
            </div>
          ) : null}
        </div>

        {/* ===================================================================== */}
        {/* 3. CANTO SUPERIOR DIREITO: BARRA DISCRETA DE FERRAMENTAS (SEM CLUTTER) */}
        {/* ===================================================================== */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 z-20 font-mono text-[9.5px]">
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              data-testid="quick-teleport-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                setTeleportOpen((v) => {
                  const next = !v;
                  if (next && terrainBuild.active) onUpdateTerrainBuild({ active: false });
                  if (next && studioOpen) onToggleStudioOpen();
                  return next;
                });
              }}
              className={`px-2 py-1 border cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1 font-bold ${
                teleportOpen
                  ? 'bg-lux-gold border-lux-goldBright text-black'
                  : 'bg-[#091118]/90 border-lux-slate hover:border-lux-gold text-lux-goldBright'
              }`}
            >
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2" />
                <circle cx="12" cy="12" r="2.2" />
              </svg>
              <span>Teleporte [Y]</span>
            </button>

            <button
              type="button"
              data-testid="terrain-build-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                setTeleportOpen(false);
                if (studioOpen) onToggleStudioOpen();
                onUpdateTerrainBuild({ active: !terrainBuild.active });
              }}
              className={`px-2 py-1 border font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                terrainBuild.active
                  ? 'bg-lux-crimson border-lux-gold text-white'
                  : 'bg-[#091118]/90 border-lux-slate hover:border-lux-gold text-lux-parchment'
              }`}
            >
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 19l5-10 5 6 3-4 5 8H3z" />
              </svg>
              <span>BUILD [B]</span>
            </button>

            <button
              type="button"
              data-testid="stage-toggle-model-studio"
              onClick={(e) => {
                e.currentTarget.blur();
                setTeleportOpen(false);
                if (terrainBuild.active) onUpdateTerrainBuild({ active: false });
                onToggleStudioOpen();
              }}
              className={`px-2 py-1 border font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                studioOpen
                  ? 'bg-lux-gold border-lux-goldBright text-black'
                  : 'bg-[#091118]/90 border-lux-gold/75 hover:bg-[#172432] text-lux-goldBright'
              }`}
            >
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />
                <path d="M12 22V12m0 0 9-5m-9 5L3 7" />
              </svg>
              <span>Modelos 3D</span>
            </button>

            <button
              type="button"
              data-testid="toggle-dev-drawer-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setDevDrawerOpen((v) => !v);
              }}
              className={`px-2 py-1 border font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                devDrawerOpen
                  ? 'bg-lux-gold border-lux-goldBright text-black'
                  : 'bg-[#091118]/90 border-lux-slate hover:border-lux-gold text-gray-200'
              }`}
            >
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
              </svg>
              <span>Painel Dev [Tab]</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="px-2 py-1 bg-lux-crimson border border-lux-gold text-white font-bold hover:bg-[#7b0914] cursor-pointer whitespace-nowrap"
            >
              PAUSA
            </button>

            {onDisableLab3D ? (
              <button
                type="button"
                data-testid="disable-lab-3d-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDisableLab3D();
                }}
                className="px-2 py-1 bg-[#121c27] border border-emerald-400/80 text-emerald-200 hover:bg-emerald-950 font-bold cursor-pointer whitespace-nowrap"
              >
                Desligar Lab 3D e Liberar RAM
              </button>
            ) : null}
          </div>

          {/* Popover Rápido de Teleporte [Y] */}
          {teleportOpen ? (
            <div
              data-testid="quick-teleport-popover"
              className="w-[318px] bg-[#091118]/96 border border-lux-gold/80 shadow-[0_14px_34px_rgba(0,0,0,0.85)] p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between border-b border-lux-slate/80 pb-1">
                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-lux-goldBright" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                    <polygon points="12 5 14.5 10.5 20 12 14.5 13.5 12 19 9.5 13.5 4 12 9.5 10.5 12 5" />
                  </svg>
                  <span className="dmc-title text-[10.5px] font-bold text-lux-goldBright tracking-wider uppercase">
                    Teleporte Rápido — Sunavesta
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTeleportOpen(false)}
                  className="px-1.5 py-0.5 text-[9px] border border-lux-slate text-gray-300 hover:border-lux-gold hover:text-white cursor-pointer"
                >
                  FECHAR
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1 max-h-[372px] overflow-y-auto pr-0.5">
                {WORLD_TELEPORT_LIST.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    data-testid={`quick-teleport-${lm.id}`}
                    onClick={() => {
                      onTeleportToRegion(lm.id);
                      setTeleportOpen(false);
                    }}
                    className="w-full text-left px-2 py-1.5 bg-[#0f1a24] border border-lux-slate/85 hover:border-lux-gold hover:bg-[#192836] transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-bold text-lux-parchment truncate">
                        {lm.label}
                      </div>
                      <div className="text-[8.5px] text-gray-400 truncate">{lm.subtitle}</div>
                    </div>
                    <span className="text-[8.5px] text-lux-gold shrink-0 tabular-nums border border-lux-slate/70 px-1 py-0.5 bg-black/50">
                      {Math.round(lm.x)}, {Math.round(lm.z)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* ===================================================================== */}
        {/* GAVETA LATERAL RETRÁTIL DE DESENVOLVEDOR / SANDBOX (OCULTA POR PADRÃO) */}
        {/* ===================================================================== */}
        {devDrawerOpen ? (
          <aside
            data-testid="dev-sandbox-drawer"
            className="absolute top-3 left-3 bottom-14 w-[336px] z-[26] bg-[#091118]/96 border border-lux-gold/75 shadow-[0_14px_40px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden"
          >
            {/* Header da Gaveta Dev */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#121c26] border-b border-lux-gold/55 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <svg className="w-3.5 h-3.5 text-lux-goldBright shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
                </svg>
                <span className="font-gothic text-[10px] font-bold text-lux-goldBright tracking-wider uppercase truncate">
                  Painel Dev / Sandbox
                </span>
              </div>
              <button
                type="button"
                data-testid="close-dev-drawer-btn"
                onClick={() => setDevDrawerOpen(false)}
                className="px-1.5 py-0.5 bg-black/80 border border-lux-slate hover:border-lux-gold font-mono text-[9px] text-lux-parchment cursor-pointer shrink-0"
              >
                Recolher [Tab]
              </button>
            </div>

            {/* Conteúdo Rolável Técnico */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 min-h-0">
              {/* Clima & Câmera */}
              <div className="bg-black/65 border border-lux-slate p-1.5 space-y-1.5 font-mono text-[9px]">
                <div>
                  <div className="text-[8.5px] text-lux-gold uppercase font-bold mb-1">
                    Clima &amp; Atmosfera
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {WEATHER_BUTTONS.map((btn) => {
                      const active = atmosphere === btn.id;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => onSetAtmosphere(btn.id)}
                          className={`py-1 px-0.5 border cursor-pointer transition-colors truncate ${
                            active
                              ? 'bg-lux-crimson border-lux-gold text-white font-bold'
                              : `bg-black/85 border-lux-slate ${btn.idleColor} hover:border-lux-gold/60`
                          }`}
                        >
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-[8.5px] mb-1">
                    <span className="text-lux-gold uppercase font-bold">Câmera [Z]</span>
                    <span className="text-gray-400">1-3 ou Tecla Z</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {CAMERA_BUTTONS.map((cam) => {
                      const active = cameraMode === cam.id;
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          data-testid={`camera-btn-${cam.id}`}
                          onClick={() => onSetCameraMode(cam.id)}
                          className={`py-1 px-1 border cursor-pointer transition-colors truncate ${
                            active
                              ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                              : 'bg-black/85 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                          }`}
                        >
                          {cam.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Símbolo Ocultista de Classe (Progressão Orgânica) */}
              <div
                data-testid="occultist-class-card"
                className="bg-black/65 border border-lux-gold/45 p-1.5 flex items-center gap-2"
              >
                <svg viewBox="0 0 64 64" className="w-11 h-11 shrink-0" aria-label="Símbolo Ocultista de Classe">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="#2b3744" strokeWidth="1.4" />
                  <polygon
                    points={`32,${Math.max(7, 32 - (classProfile.damagePct / 100) * 26)} ${Math.min(57, 32 + (classProfile.tankPct / 100) * 24)},${Math.min(56, 32 + (classProfile.tankPct / 100) * 20)} ${Math.max(7, 32 - (classProfile.anatomyPct / 100) * 24)},${Math.min(56, 32 + (classProfile.anatomyPct / 100) * 20)}`}
                    fill="rgba(93, 2, 10, 0.52)"
                    stroke="#CEA17A"
                    strokeWidth="1.6"
                  />
                  <circle cx="32" cy="32" r="2.2" fill="#E8C69E" />
                </svg>
                <div className="min-w-0 flex-1 font-mono text-[8.5px] space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-gothic text-[9.5px] font-bold text-lux-goldBright truncate">
                      {classProfile.dominantTitle}
                    </span>
                    <span data-testid="shooter-xp-badge" className="text-sky-300 shrink-0 tabular-nums">
                      Atirador Nv.{classProfile.shooterLevel} ({classXp.shooterXp} XP)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 tabular-nums text-[8px]">
                    <span className="text-rose-300">Dano {classProfile.damagePct}%</span>
                    <span className="text-amber-300">Tanque {classProfile.tankPct}%</span>
                    <span className="text-sky-300">Anat. {classProfile.anatomyPct}%</span>
                  </div>
                  <div className="text-[8px] text-gray-400 tabular-nums">
                    Pedras: {classXp.stonesHit} • Tiros: {classXp.projectilesHit} • Caixas: {classXp.destructiblesBroken}
                  </div>
                </div>
              </div>

              {/* 15 Atributos Reais */}
              <div
                data-testid="alcyone-15-stats"
                className="bg-black/65 border border-lux-slate p-1.5 space-y-1"
              >
                <div className="flex justify-between items-center border-b border-lux-slate/70 pb-0.5">
                  <span className="font-gothic text-[9.5px] font-bold text-lux-goldBright uppercase">
                    15 Atributos Reais ({isAlcyone ? 'Alcyone' : character.name})
                  </span>
                  <span className="font-mono text-[8.5px] text-rose-300">
                    {hud.transformed ? 'AP CRÍTICO' : 'ASSASSINO AD'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-x-1.5 gap-y-0.5 font-mono text-[9px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-gray-400">HP:</span>
                    <strong className={hud.transformed ? 'text-emerald-300' : 'text-white'}>{st.maxHp}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">ENE:</span>
                    <strong className="text-sky-300">{st.maxEne}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">AD:</span>
                    <strong className={st.msAdBonusPct > 0 ? 'text-amber-300' : 'text-orange-300'}>
                      {st.effectiveAd}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">AP:</span>
                    <strong className="text-purple-300">{st.effectiveAp}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">MS:</span>
                    <strong className={st.msBonusPct > 0 ? 'text-rose-300' : 'text-white'}>{st.msPct}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">AS:</span>
                    <strong className={st.asBonusPct > 0 ? 'text-emerald-300' : 'text-white'}>
                      {st.asTotal.toFixed(2)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">CD:</span>
                    <strong className="text-gray-200">{st.cdPct}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">HP+:</span>
                    <strong className="text-emerald-400">{st.hpRegenPctPerSec}%/s</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">AR:</span>
                    <strong className={hud.transformed ? 'text-amber-300' : 'text-gray-200'}>{st.ar}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">MR:</span>
                    <strong className={hud.transformed ? 'text-purple-300' : 'text-gray-200'}>{st.mr}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Crit:</span>
                    <strong className="text-amber-200">
                      {st.critPct}%({st.critMultiplier}x)
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Vamp:</span>
                    <strong className="text-rose-400">{st.vampirismPct}%</strong>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-0.5 pt-0.5 border-t border-lux-slate/50 font-mono text-[8.8px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Carga Fís. (+20HP/10kg):</span>
                    <strong className="text-gray-200">
                      {st.weightKg}/{st.maxWeightKg} kg
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Carga ENE:</span>
                    <strong className="text-sky-300">
                      {st.eneLoadKg}/{st.maxEneLoadKg} kg
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Range ({hud.transformed ? 'Capa Tr.' : 'Garras'}):</span>
                    <strong className="text-lux-goldBright">
                      {st.rangeMinBlocks}–{st.rangeMaxBlocks} Blocos
                    </strong>
                  </div>
                </div>
              </div>

              {/* Modo Treino / Sandbox */}
              <div
                data-testid="sandbox-panel"
                className="bg-lux-panelAlt/90 border border-lux-gold/45 p-1.5 space-y-1.5"
              >
                <div className="flex justify-between items-center border-b border-lux-slate pb-1">
                  <span className="font-gothic text-[9.5px] font-bold text-lux-goldBright uppercase">
                    Modo Treino / Sandbox
                  </span>
                  <button
                    type="button"
                    onClick={onResetFight}
                    className="px-1.5 py-0.5 bg-black border border-lux-gold/60 font-mono text-[8.5px] text-lux-goldBright hover:bg-lux-crimson cursor-pointer"
                  >
                    Resetar Luta
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1 bg-black/75 border border-lux-slate p-1 font-mono text-[9px] text-center tabular-nums">
                  <div>
                    <span className="text-gray-400 block text-[8px]">TTK (s)</span>
                    <strong data-testid="ttk-timer" className="text-white">
                      {hud.ttkSec.toFixed(1)}s
                    </strong>
                  </div>
                  <div className="border-x border-lux-slate/60">
                    <span className="text-gray-400 block text-[8px]">DPS REAL</span>
                    <strong data-testid="dps-counter" className="text-amber-300">
                      {hud.dps.toFixed(1)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[8px]">ABATE EST.</span>
                    <strong className="text-rose-300">
                      {hud.estKillSec !== null ? `${hud.estKillSec.toFixed(1)}s` : '--'}
                    </strong>
                  </div>
                </div>

                <div className="space-y-1 font-mono text-[9px]">
                  <div className="grid grid-cols-3 gap-1">
                    <label className="block">
                      <span className="text-gray-400">HP Base</span>
                      <input
                        type="number"
                        min={100}
                        max={2500}
                        step={20}
                        value={sandbox.playerBaseHp}
                        onChange={(e) =>
                          onUpdateSandbox({ playerBaseHp: Math.max(100, Number(e.target.value) || 340) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-white tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-gray-400">AD</span>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={sandbox.playerAd}
                        onChange={(e) =>
                          onUpdateSandbox({ playerAd: Math.max(1, Number(e.target.value) || 23) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-orange-300 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-gray-400">AP</span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={sandbox.playerAp}
                        onChange={(e) =>
                          onUpdateSandbox({ playerAp: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-purple-300 tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <label className="block">
                      <span className="text-gray-400">AR</span>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={sandbox.playerAr}
                        onChange={(e) =>
                          onUpdateSandbox({ playerAr: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-amber-200 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-gray-400">MR</span>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={sandbox.playerMr}
                        onChange={(e) =>
                          onUpdateSandbox({ playerMr: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-sky-200 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-gray-400">Peso kg</span>
                      <input
                        type="number"
                        min={50}
                        max={590}
                        step={10}
                        value={sandbox.playerWeightKg}
                        onChange={(e) =>
                          onUpdateSandbox({ playerWeightKg: Math.max(50, Number(e.target.value) || 210) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-emerald-300 tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1 pt-0.5 border-t border-lux-slate/50">
                    <label className="block">
                      <span className="text-rose-300">Dummy HP</span>
                      <input
                        type="number"
                        min={100}
                        max={10000}
                        step={100}
                        value={sandbox.dummyMaxHp}
                        onChange={(e) =>
                          onUpdateSandbox({ dummyMaxHp: Math.max(100, Number(e.target.value) || 1200) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-rose-200 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-amber-300">Dummy AR</span>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={sandbox.dummyAr}
                        onChange={(e) =>
                          onUpdateSandbox({ dummyAr: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-amber-300 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-purple-300">Dummy MR</span>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={sandbox.dummyMr}
                        onChange={(e) =>
                          onUpdateSandbox({ dummyMr: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-black border border-lux-slate px-1 py-0.5 text-purple-300 tabular-nums"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-1 pt-0.5 border-t border-lux-slate/60 font-mono text-[9.5px]">
                  <label className="flex items-center gap-1.5 cursor-pointer text-cyan-200 hover:text-white">
                    <input
                      type="checkbox"
                      checked={sandbox.showBlockRuler}
                      onChange={(e) => onUpdateSandbox({ showBlockRuler: e.target.checked })}
                      className="accent-cyan-400 cursor-pointer"
                    />
                    <span>Régua de Blocos no Chão (1 a 40 Blocos)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-rose-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={sandbox.forceBleedTrail}
                      onChange={(e) => onUpdateSandbox({ forceBleedTrail: e.target.checked })}
                      className="accent-rose-500 cursor-pointer"
                    />
                    <span>Forçar Sangramento &amp; Rastro de Caçador</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-amber-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={sandbox.dummyCounterAttack}
                      onChange={(e) => onUpdateSandbox({ dummyCounterAttack: e.target.checked })}
                      className="accent-amber-500 cursor-pointer"
                    />
                    <span>Alvo Contra-Ataca (Reset AS &amp; Defesa)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-emerald-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={sandbox.zeroCdInfiniteEne}
                      onChange={(e) => onUpdateSandbox({ zeroCdInfiniteEne: e.target.checked })}
                      className="accent-emerald-500 cursor-pointer"
                    />
                    <span>CD Zero &amp; ENE Infinita</span>
                  </label>

                  <div className="pt-0.5">
                    <label htmlFor="forced-zone-select" className="text-gray-400 block text-[8.8px] mb-0.5">
                      Zona Anatômica Forçada:
                    </label>
                    <select
                      id="forced-zone-select"
                      value={sandbox.forcedZone}
                      onChange={(e) =>
                        onUpdateSandbox({ forcedZone: e.target.value as AnatomicalZoneId })
                      }
                      className="w-full bg-black border border-lux-slate px-1.5 py-0.5 text-[9.5px] text-lux-goldBright"
                    >
                      <option value="auto">Auto (0% Cab / 45% Tor / 30% Cos / 15% Per / 10% Bra)</option>
                      <option value="head">Cabeça (+22% AD / +5% Stun)</option>
                      <option value="torso">Torso (+3% AD)</option>
                      <option value="back">Costas (+2% AD)</option>
                      <option value="legs">Pernas (0%)</option>
                      <option value="arms">Braços (0%)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Registro Empírico de Combate no rodapé da Gaveta Dev */}
            <div className="border-t border-lux-slate p-2 bg-[#070c12] shrink-0">
              <div className="flex justify-between items-center mb-1">
                <span className="font-mono text-[9px] uppercase text-lux-gold font-bold">
                  Registro Empírico:
                </span>
                <span className="font-mono text-[8.5px] text-gray-400">Zona: {hud.lastZoneLabel}</span>
              </div>
              <div
                data-testid="empirical-combat-log"
                className="h-24 bg-black/85 border border-lux-slate/70 p-1.5 font-mono text-[9px] space-y-1 overflow-y-auto"
              >
                {combatLogs.map((entry) => (
                  <div key={entry.id} className="text-gray-200 leading-snug">
                    <span className={`${logTagColor(entry.kind)} font-bold`}>{entry.tag}</span>{' '}
                    <span>{entry.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        ) : null}

        {/* Mira Sutil de 1ª Pessoa (Centro da Tela) */}
        {gameMode === 'playing' && cameraMode === 'first_person' ? (
          <div
            data-testid="first-person-reticle"
            className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
          >
            <svg className="w-6 h-6 text-lux-goldBright/85 drop-shadow-[0_0_4px_rgba(0,0,0,0.9)]" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="2" fill="currentColor" />
              <path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.72" />
            </svg>
          </div>
        ) : null}

        {/* MENU DE PAUSA */}
        {isPaused ? (
          <div className="absolute inset-0 bg-[#05080c]/90 z-40 flex flex-col items-center justify-center">
            <div className="ornate-panel p-6 w-96 text-center space-y-4 border-lux-gold">
              <h2 className="dmc-title text-2xl font-bold text-lux-goldBright">JOGO PAUSADO</h2>
              <p className="font-mono text-xs text-gray-400">
                Simulação 3D de Aenara v5.4 suspensa temporariamente
              </p>
              <div className="space-y-2 font-gothic text-xs">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="w-full py-2 gothic-action-btn text-white font-bold cursor-pointer"
                >
                  RETORNAR À GAMEPLAY [ESC]
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePause();
                    onOpenTab('BOOK');
                  }}
                  className="w-full py-2 list-item-gothic text-lux-parchment cursor-pointer"
                >
                  ABRIR LIVRO DIGITAL (CRÔNICA)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePause();
                    onOpenSaveModal();
                  }}
                  className="w-full py-2 list-item-gothic text-lux-goldBright font-bold cursor-pointer"
                >
                  OPÇÕES &amp; SAVE PERMANENTE (.JSON)
                </button>
                <button
                  type="button"
                  onClick={onResetPosition}
                  className="w-full py-2 list-item-gothic text-rose-300 cursor-pointer"
                >
                  REPOSICIONAR MANEQUIM NO CENTRO
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* PAINEL RETRÁTIL: BUILD (GAEA HEIGHTMAP + PBR + 360° + SCULPT + SPLATMAPS + NATUREZA) */}
        <TerrainBuildPanel
          config={terrainBuild}
          onUpdate={onUpdateTerrainBuild}
          onResetSculpt={onResetTerrainSculpt}
          onClose={() => onUpdateTerrainBuild({ active: false })}
          handlers={terrainBuildHandlers}
        />

        {/* PAINEL RETRÁTIL ÚNICO: GERENCIADOR DE MODELOS 3D (.GLB / .GLTF / .OBJ / .FBX) */}
        <ModelStudioPanel
          open={studioOpen}
          onToggleOpen={onToggleStudioOpen}
          studio={studio}
          busyMode={studioBusyMode}
          errorMsg={studioError}
          handlers={studioHandlers}
        />

        {/* MODAL DE REAÇÃO DE MICRO-ESPAÇAMENTO (SAMIRA) */}
        {clashOpen ? (
          <div className="absolute bottom-14 left-4 right-4 ornate-panel p-3 z-30 border-2 border-lux-gold">
            <div className="flex justify-between items-center mb-1.5 gap-2">
              <span className="font-gothic text-xs font-bold text-amber-300">
                ATRITO DE LÂMINAS: O INIMIGO DESLIZOU SUA ARMA PARA A ESQUERDA E CONTRA-ATACA!
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 bg-lux-crimson text-white shrink-0">
                Alcance Dele: 2.3m | Janela: 0.60s
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onResolveBladeClash('micro_step')}
                className="gothic-action-btn p-2 text-left cursor-pointer"
              >
                <div className="font-mono text-xs font-bold text-emerald-300">
                  1. Micro-Passo p/ Trás [S]
                </div>
                <div className="text-[10px] text-gray-300">
                  Sai do raio de 2.3m; faz o golpe cortar o vento (+1 Stack)
                </div>
              </button>
              <button
                type="button"
                onClick={() => onResolveBladeClash('interrupt')}
                className="gothic-action-btn p-2 text-left cursor-pointer"
              >
                <div className="font-mono text-xs font-bold text-amber-300">
                  2. Cortar o Tempo (Interromper)
                </div>
                <div className="text-[10px] text-gray-300">
                  Golpeia antes de 0.60s com velocidade superior
                </div>
              </button>
              <button
                type="button"
                onClick={() => onResolveBladeClash('parry')}
                className="gothic-action-btn p-2 text-left cursor-pointer"
              >
                <div className="font-mono text-xs font-bold text-sky-300">
                  3. Desvio de Eixo (Parry)
                </div>
                <div className="text-[10px] text-gray-300">
                  Gira o pulso no ângulo oposto e abre a guarda
                </div>
              </button>
            </div>
          </div>
        ) : null}

        {/* MODAL DE CONTRATOS DO MARX (CABANA DO CAÇADOR) */}
        {marxDialogOpen ? (
          <div
            data-testid="marx-contracts-modal"
            className="absolute inset-0 bg-[#05080c]/86 z-40 flex items-center justify-center p-4"
          >
            <div className="ornate-panel border-lux-gold w-full max-w-lg p-4 space-y-3 bg-[#091118]/98">
              <div className="flex items-center justify-between border-b border-lux-slate pb-2">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-lux-goldBright shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="14" y2="17" />
                  </svg>
                  <div>
                    <h2 className="dmc-title text-base font-bold text-lux-goldBright leading-tight">
                      MARX • CABANA DO CAÇADOR
                    </h2>
                    <span className="font-mono text-[9.5px] text-gray-400">
                      Contratos de Caça de Sunavesta (Ouro Real)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="close-marx-modal-btn"
                  onClick={onCloseMarxDialog}
                  className="px-2 py-0.5 border border-lux-slate font-mono text-[10px] text-gray-300 hover:border-lux-gold hover:text-white cursor-pointer"
                >
                  FECHAR
                </button>
              </div>

              <div className="p-2.5 bg-black/70 border border-lux-gold/40 font-serif italic text-xs text-lux-parchment leading-relaxed">
                &ldquo;— Hic... Mais um caçador metido a valente batendo na minha varanda? Se quer ouro de verdade, limpe esses Gankis tortos da estrada ou sobreviva aos malditos que saem no escuro. Traga prova e eu pago.&rdquo;
              </div>

              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-0.5">
                {hud.marxContracts.map((c) => (
                  <div
                    key={c.id}
                    data-testid={`marx-contract-${c.id}`}
                    className="p-2.5 bg-[#0e1822] border border-lux-slate flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-gothic text-xs font-bold text-lux-goldBright">
                        {c.title}
                      </div>
                      <div className="font-mono text-[9.5px] text-gray-300 leading-snug">
                        {c.description}
                      </div>
                      <div className="font-mono text-[9px] text-amber-300 tabular-nums">
                        Progresso: {c.progress}/{c.requiredCount} • Recompensa: +{c.rewardGold} Ouro
                      </div>
                    </div>
                    <div className="shrink-0">
                      {c.claimed ? (
                        <span className="px-2 py-1 border border-emerald-700 bg-emerald-950/60 font-mono text-[9.5px] text-emerald-300 font-bold">
                          PAGO
                        </span>
                      ) : c.completed ? (
                        <button
                          type="button"
                          data-testid={`claim-contract-${c.id}`}
                          onClick={() => onClaimMarxContract(c.id)}
                          className="px-2.5 py-1.5 bg-lux-gold border border-lux-goldBright text-black font-mono text-[10px] font-bold cursor-pointer hover:bg-amber-300"
                        >
                          Resgatar +{c.rewardGold}
                        </button>
                      ) : c.accepted ? (
                        <span className="px-2 py-1 border border-lux-gold/60 bg-black/80 font-mono text-[9.5px] text-lux-goldBright">
                          EM CURSO
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`accept-contract-${c.id}`}
                          onClick={() => onAcceptMarxContract(c.id)}
                          className="px-2.5 py-1.5 bg-lux-crimson border border-lux-gold text-white font-mono text-[10px] font-bold cursor-pointer hover:bg-[#7b0914]"
                        >
                          Aceitar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* PROMPT CONTEXTUAL DE INTERAÇÃO [E] (MARX / INTERNATO ROSEWOOD) */}
        {hud.contextPrompt && !marxDialogOpen ? (
          <button
            type="button"
            data-testid="context-interact-prompt"
            onClick={onTriggerContextInteract}
            className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-1.5 bg-[#091118]/94 border border-lux-gold shadow-[0_8px_24px_rgba(0,0,0,0.9)] hover:bg-[#162230] cursor-pointer transition-colors"
          >
            <span className="w-6 h-6 bg-lux-crimson border border-lux-gold text-lux-goldBright font-mono text-xs font-bold flex items-center justify-center shrink-0">
              {hud.contextPrompt.keyLabel}
            </span>
            <div className="text-left">
              <div className="dmc-title text-xs font-bold text-lux-goldBright leading-none">
                {hud.contextPrompt.title}
              </div>
              <div className="font-mono text-[9px] text-gray-300 mt-0.5">
                {hud.contextPrompt.subtitle}
              </div>
            </div>
          </button>
        ) : null}

        {/* ===================================================================== */}
        {/* 4. BASE CENTRAL: BARRA HORIZONTAL LIMPA DE ATALHOS DE COMBATE         */}
        {/* ===================================================================== */}
        <div
          data-testid="combat-action-bar"
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-[#070d14]/88 border border-lux-gold/50 px-2 py-1 font-mono text-[9.5px] whitespace-nowrap"
        >
          {isAlcyone ? (
            <>
              <button
                type="button"
                onClick={() => onTriggerAlcyoneSkill('aa')}
                className="px-2 py-1 bg-black/85 border border-orange-500/70 hover:border-lux-gold text-orange-200 cursor-pointer"
              >
                <strong className="text-orange-400">[J]</strong> Ataque
              </button>
              <button
                type="button"
                onClick={() => onTriggerAlcyoneSkill('q')}
                className="px-2 py-1 bg-black/85 border border-rose-500/70 hover:border-lux-gold text-rose-200 cursor-pointer"
              >
                <strong className="text-rose-400">[Q]</strong> Presas
                {hud.cooldowns.q > 0 ? ` ${hud.cooldowns.q}s` : ''}
              </button>
              <button
                type="button"
                onClick={() => onTriggerAlcyoneSkill('w')}
                className={`px-2 py-1 border cursor-pointer ${
                  hud.wallTimer > 0
                    ? 'bg-red-900/85 border-red-400 text-white font-bold'
                    : 'bg-black/85 border-red-600/75 text-red-200 hover:border-lux-gold'
                }`}
              >
                <strong className="text-red-400">[T]</strong> Muralha
                {hud.wallTimer > 0
                  ? ` ${hud.wallTimer}s`
                  : hud.cooldowns.w > 0
                    ? ` ${hud.cooldowns.w}s`
                    : ''}
              </button>
              <button
                type="button"
                onClick={() => onTriggerAlcyoneSkill('e')}
                className="px-2 py-1 bg-black/85 border border-purple-500/70 hover:border-lux-gold text-purple-200 cursor-pointer"
              >
                <strong className="text-purple-400">[E]</strong> Sombras
                {hud.cooldowns.e > 0 ? ` ${hud.cooldowns.e}s` : ''}
              </button>
              <button
                type="button"
                onClick={() => onTriggerAlcyoneSkill('r')}
                className={`px-2 py-1 border font-gothic text-[10px] font-bold cursor-pointer ${
                  hud.transformed
                    ? 'bg-red-700 border-amber-300 text-amber-100'
                    : 'gothic-action-btn text-lux-goldBright'
                }`}
              >
                [R] {hud.transformed ? 'Manto ON' : 'Manto'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onTriggerAction('punch')}
                className="px-2 py-1 bg-black/85 border border-lux-slate hover:border-lux-gold text-orange-300 cursor-pointer"
              >
                <strong>[J]</strong> Ataque
              </button>
              <button
                type="button"
                onClick={() => onTriggerAction('kick')}
                className="px-2 py-1 bg-black/85 border border-lux-slate hover:border-lux-gold text-amber-300 cursor-pointer"
              >
                <strong>[K]</strong> Chute
              </button>
              <button
                type="button"
                data-testid="hud-btn-samira-q"
                onClick={() => onTriggerAction('skillQ')}
                className="px-2 py-1 bg-black/85 border border-sky-500/75 hover:border-lux-gold text-sky-200 cursor-pointer"
                title="Deslocar ENE & Tatuagens 3D (Pernas +25% MS / Braços +30% AD / Olhos Cristal-Azul)"
              >
                <strong className="text-sky-400">[Q]</strong> ENE: {samiraFocusLabel}
              </button>
              <button
                type="button"
                data-testid="hud-btn-samira-e"
                onClick={() => onTriggerAction('skillE')}
                className="px-2 py-1 bg-black/85 border border-emerald-500/75 hover:border-lux-gold text-emerald-200 cursor-pointer"
                title="Passos da Dança: Polvo do Pacífico (Esquiva) / Atlântico (Onda 9B)"
              >
                <strong className="text-emerald-400">[E]</strong> Dança ({samiraDanceLabel})
              </button>
              <button
                type="button"
                data-testid="hud-btn-samira-r"
                onClick={() => onTriggerAction('skillR')}
                className="px-2 py-1 gothic-action-btn text-lux-goldBright font-bold cursor-pointer"
                title="Ponto Final: Disparo Arcano por Impulso Vetorial (14 Blocos)"
              >
                <strong>[R]</strong> Ponto Final
              </button>
              <button
                type="button"
                onClick={() => onTriggerAction('shield')}
                className={`px-2 py-1 border font-bold cursor-pointer ${
                  hud.shieldActive
                    ? 'bg-amber-600/35 border-amber-300 text-amber-200'
                    : 'bg-black/85 border-lux-gold/70 text-lux-goldBright hover:bg-lux-crimson/60'
                }`}
              >
                <strong>[T]</strong> Escudo
              </button>
              <button
                type="button"
                onClick={onOpenBladeClash}
                className="gothic-action-btn px-2 py-1 font-gothic text-[10px] font-bold text-lux-goldBright cursor-pointer"
              >
                Lâminas
              </button>
            </>
          )}

          <span className="h-4 w-px bg-lux-slate/80 mx-0.5" />

          <button
            type="button"
            onClick={() => onTriggerAction('roll')}
            className="px-1.5 py-1 bg-black/85 border border-lux-slate hover:border-lux-gold text-sky-300 cursor-pointer"
            title="Shift: Correr | Ctrl: Agachar (Furtividade 1B)"
          >
            [C] Rolar
          </button>

          <button
            type="button"
            data-testid="flashlight-toggle"
            onClick={onToggleFlashlight}
            className={`px-1.5 py-1 border cursor-pointer ${
              hud.flashlightOn
                ? 'bg-amber-400 border-amber-200 text-black font-bold'
                : 'bg-black/85 border-lux-slate text-amber-200 hover:border-lux-gold'
            }`}
          >
            [F] Lanterna
          </button>

          <button
            type="button"
            data-testid="hud-btn-lockon"
            onClick={onToggleLockOn}
            className={`px-1.5 py-1 border cursor-pointer ${
              hud.lockedOn
                ? 'bg-lux-crimson border-lux-gold text-white font-bold'
                : 'bg-black/85 border-lux-slate text-lux-goldBright hover:border-lux-gold'
            }`}
            title="Clique do Meio do Mouse ou [L]"
          >
            [L] {hud.lockedOn ? 'Travado' : 'Lock-On'}
          </button>

          <button
            type="button"
            data-testid="hud-btn-stone"
            onClick={onThrowStone}
            className="px-1.5 py-1 bg-black/85 border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
          >
            [G] Pedra
          </button>

          <button
            type="button"
            data-testid="hud-btn-fire-ammo"
            onClick={onFireActiveAmmo}
            className="px-1.5 py-1 bg-black/85 border border-sky-500/70 hover:border-lux-gold text-sky-200 cursor-pointer tabular-nums"
          >
            [X] {activeAmmoSpec.label.replace('Cápsula ', '').replace('Cartucho ', '')} ({activeAmmoStock})
          </button>

          <button
            type="button"
            data-testid="hud-btn-cycle-cam"
            onClick={onCycleCameraMode}
            className="px-1.5 py-1 bg-black/85 border border-lux-slate hover:border-lux-gold text-lux-parchment cursor-pointer"
            title="Alternar Câmera [Z] (3ªP / Duelo / 1ªP)"
          >
            [Z] {currentCamShort}
          </button>
        </div>
      </div>
    </section>
  );
};
