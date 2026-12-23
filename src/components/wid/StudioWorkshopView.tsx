import React, { useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  EyeOff,
  FileJson,
  Flashlight,
  FlashlightOff,
  FlaskConical,
  Layers,
  Map as MapIcon,
  Moon,
  Palette,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  UserRound,
  Wrench,
} from 'lucide-react';
import {
  PSX_3D_RANKED_WEAPONS,
  PSX_3D_WEAPON_MODELS,
  PSX_COLOR_PALETTES,
  PSX_EXPLORATION_ZONES,
  PSX_SKY_MODES,
  type PsxPaletteId,
  type PsxSkyModeId,
  type PsxWeapon3DId,
  type PsxWeaponFinishId,
  type PsxZoneId,
  resolvePsx3DModelForWeapon,
} from '../../data/psxAssets';
import {
  APORIA_GITHUB_WEAPONS_3D,
  APORIA_GITHUB_WEAPONS_SPEC_MAP,
  type AporiaWeapon3DCategory,
} from '../../data/aporiaGithubPack';
import type { ExplorationTimeOfDay } from '../../game/exploration2d';
import type { AporiaEngineProjectV1 } from '../../game/aporiaEngine3d';
import { CharacterCreator3DStudio } from './CharacterCreator3DStudio';
import { EngineAssetAudioBank } from './EngineAssetAudioBank';
import { MapAndNpcEditor3D } from './MapAndNpcEditor3D';
import { PsxWeaponViewer3D, type UnifiedWeapon3DViewerSpec } from './PsxWeaponViewer3D';

export type StudioSubTabId = 'geral' | 'characters' | 'maps' | 'actors' | 'assets';

export interface StudioWorkshopViewProps {
  editMode: boolean;
  onToggleEditMode: () => void;
  explorationMode: '3d_psx' | '2d_classic';
  onChangeExplorationMode: (mode: '3d_psx' | '2d_classic') => void;
  psxZoneId: PsxZoneId;
  onChangePsxZone: (zoneId: PsxZoneId) => void;
  psxPaletteId: PsxPaletteId;
  onChangePsxPalette: (paletteId: PsxPaletteId) => void;
  psxSkyMode: PsxSkyModeId;
  onChangePsxSkyMode: (mode: PsxSkyModeId) => void;
  timeOfDay: ExplorationTimeOfDay;
  onChangeTimeOfDay: (time: ExplorationTimeOfDay) => void;
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  weaponId: string;
  onEquipWeapon: (weaponId: string) => void;
  psxWeaponFinishId: PsxWeaponFinishId;
  onSelectPsxWeaponFinish: (id: PsxWeaponFinishId) => void;
  onEnableLab3D: () => void;
  onJumpToExploration: () => void;
  engineProject: AporiaEngineProjectV1;
  onUpdateEngineProject: (updater: (prev: AporiaEngineProjectV1) => AporiaEngineProjectV1) => void;
  onReplaceEngineProject: (next: AporiaEngineProjectV1) => void;
  activeCharId: string;
  onSelectChar: (charId: string) => void;
  muted: boolean;
  onJumpToExplorationThirdPerson: () => void;
}

const TIME_CHOICES: readonly { id: ExplorationTimeOfDay; label: string }[] = [
  { id: 'manha', label: 'Manhã' },
  { id: 'crepusculo', label: 'Crepúsculo' },
  { id: 'noite', label: 'Noite' },
];

export const StudioWorkshopView: React.FC<StudioWorkshopViewProps> = ({
  editMode,
  onToggleEditMode,
  explorationMode,
  onChangeExplorationMode,
  psxZoneId,
  onChangePsxZone,
  psxPaletteId,
  onChangePsxPalette,
  psxSkyMode,
  onChangePsxSkyMode,
  timeOfDay,
  onChangeTimeOfDay,
  flashlightOn,
  onToggleFlashlight,
  weaponId,
  onEquipWeapon,
  psxWeaponFinishId,
  onSelectPsxWeaponFinish,
  onEnableLab3D,
  onJumpToExploration,
  engineProject,
  onUpdateEngineProject,
  onReplaceEngineProject,
  activeCharId,
  onSelectChar,
  muted,
  onJumpToExplorationThirdPerson,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTabId>('geral');
  const [weaponCatFilter, setWeaponCatFilter] = useState<'todos' | AporiaWeapon3DCategory>('todos');
  const [previewWeaponId, setPreviewWeaponId] = useState<string>(() => {
    if (APORIA_GITHUB_WEAPONS_SPEC_MAP[weaponId]) return weaponId;
    const resolved = resolvePsx3DModelForWeapon(weaponId);
    return resolved ? resolved.weaponId : 'revolver_psx_sunavesta';
  });

  const allArsenal3D = React.useMemo(() => {
    const coreEntries = PSX_3D_RANKED_WEAPONS.map((w) => {
      const wId = w.id as PsxWeapon3DId;
      const spec = PSX_3D_WEAPON_MODELS[wId];
      const shortLabel =
        wId === 'revolver_psx_sunavesta'
          ? 'Revólver'
          : wId === 'espingarda_borineya_psx'
            ? 'Cano Duplo'
            : wId === 'espingarda_pump_psx'
              ? 'Pump'
              : wId === 'espada_cripta_psx'
                ? 'Espada PSX'
                : 'Adaga PSX';
      const cat: AporiaWeapon3DCategory = spec.category === 'firearm' ? 'firearm' : 'blade';
      return { id: w.id, shortLabel, category: cat, item: w, spec: spec as UnifiedWeapon3DViewerSpec };
    });
    const githubEntries = APORIA_GITHUB_WEAPONS_3D.map((g) => ({
      id: g.weaponId,
      shortLabel: g.shortLabel,
      category: g.category,
      item: g.item,
      spec: g as UnifiedWeapon3DViewerSpec,
    }));
    return [...coreEntries, ...githubEntries];
  }, []);

  const filteredArsenal3D = React.useMemo(() => {
    if (weaponCatFilter === 'todos') return allArsenal3D;
    return allArsenal3D.filter((entry) => entry.category === weaponCatFilter);
  }, [allArsenal3D, weaponCatFilter]);

  const activeEntry =
    allArsenal3D.find((e) => e.id === previewWeaponId) ?? allArsenal3D[0];
  const activeSpec = activeEntry.spec;
  const activeWeaponData = activeEntry.item;
  const isCurrentlyEquipped = weaponId === activeEntry.id;

  return (
    <section
      id="view-STUDIO"
      data-testid="studio-workshop-view"
      className="w-full h-full rpg-screen-backdrop p-2 flex flex-col gap-2 min-h-0 overflow-hidden view-transition"
    >
      {/* BARRA UNIFICADA DA APORIA ENGINE 3D (5 SUB-ABAS LIMPAS, ZERO POLUIÇÃO) */}
      <div className="rpg-window px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="studio-subtab-geral"
            onClick={() => setSubTab('geral')}
            className={`px-3 py-1.5 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'geral' ? 'rpg-nav-btn active' : 'rpg-btn'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-[#ebd084]" />
            <span>Geral &amp; Armas 3D</span>
          </button>

          <button
            type="button"
            data-testid="studio-subtab-characters"
            onClick={() => setSubTab('characters')}
            className={`px-3 py-1.5 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'characters' ? 'rpg-nav-btn active' : 'rpg-btn'
            }`}
          >
            <UserRound className="w-3.5 h-3.5 text-[#ebd084]" />
            <span>Personagens 3D</span>
          </button>

          <button
            type="button"
            data-testid="studio-subtab-maps"
            onClick={() => setSubTab('maps')}
            className={`px-3 py-1.5 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'maps' ? 'rpg-nav-btn active' : 'rpg-btn'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 text-[#ebd084]" />
            <span>Montador de Mapas</span>
          </button>

          <button
            type="button"
            data-testid="studio-subtab-actors"
            onClick={() => setSubTab('actors')}
            className={`px-3 py-1.5 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'actors' ? 'rpg-nav-btn active' : 'rpg-btn'
            }`}
          >
            <Skull className="w-3.5 h-3.5 text-[#fda4af]" />
            <span>NPCs &amp; Inimigos</span>
          </button>

          <button
            type="button"
            data-testid="studio-subtab-assets"
            onClick={() => setSubTab('assets')}
            className={`px-3 py-1.5 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'assets' ? 'rpg-nav-btn active' : 'rpg-btn'
            }`}
          >
            <FileJson className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Assets, Sons &amp; JSON</span>
          </button>
        </div>

        <div className="hidden xl:flex items-center gap-2 text-[12px] font-bold text-[#9eb4c7] shrink-0 whitespace-nowrap">
          <span>APORIA ENGINE 3D</span>
          <span className="text-[#ebd084]">·</span>
          <span className="tabular-nums">
            {engineProject.customProps.length} objetos · {engineProject.worldActors.length} atores
          </span>
        </div>
      </div>

      {subTab === 'characters' ? (
        <CharacterCreator3DStudio
          recipes={engineProject.characterRecipes}
          activeCharId={activeCharId}
          onSelectChar={onSelectChar}
          onUpdateRecipe={(charId, nextRecipe) => {
            onUpdateEngineProject((prev) => ({
              ...prev,
              characterRecipes: {
                ...prev.characterRecipes,
                [charId]: nextRecipe,
              },
            }));
          }}
          onJumpToExplorationThirdPerson={onJumpToExplorationThirdPerson}
        />
      ) : null}

      {subTab === 'maps' ? (
        <MapAndNpcEditor3D
          key="editor-maps"
          mode="maps"
          zoneId={psxZoneId}
          onChangeZone={onChangePsxZone}
          project={engineProject}
          onUpdateProject={onUpdateEngineProject}
          onTestInExploration={onJumpToExploration}
        />
      ) : null}

      {subTab === 'actors' ? (
        <MapAndNpcEditor3D
          key="editor-actors"
          mode="actors"
          zoneId={psxZoneId}
          onChangeZone={onChangePsxZone}
          project={engineProject}
          onUpdateProject={onUpdateEngineProject}
          onTestInExploration={onJumpToExploration}
        />
      ) : null}

      {subTab === 'assets' ? (
        <EngineAssetAudioBank
          project={engineProject}
          currentZoneId={psxZoneId}
          muted={muted}
          onUpdateProject={onUpdateEngineProject}
          onReplaceProject={onReplaceEngineProject}
        />
      ) : null}

      {subTab === 'geral' ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[29fr_38fr_33fr] gap-2.5 overflow-hidden">
      {/* =================================================================== */}
      {/* COLUNA 1: MODO EDIÇÃO GLOBAL, MODOS DE EXPLORAÇÃO & LAB 3D          */}
      {/* =================================================================== */}
      <div className="rpg-window p-3.5 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="pb-2 border-b border-white/15 shrink-0">
          <h2 className="rpg-label text-[17px] inline-flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#ebd084]" />
            <span>OFICINA &amp; CONSTRUÇÃO</span>
          </h2>
          <p className="rpg-text text-[14px] text-[#c8d6e5] mt-1 leading-snug">
            Central de edição de APORIA. Mantenha o jogo limpo ocultando botões de upload nas
            telas jogáveis.
          </p>
        </div>

        {/* Interruptor Principal: Modo Edição Global */}
        <div className="p-3 bg-[#0e1522] border-2 border-[#6e8191] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rpg-label text-[15px] inline-flex items-center gap-1.5">
              {editMode ? (
                <Eye className="w-4 h-4 text-[#ebd084]" />
              ) : (
                <EyeOff className="w-4 h-4 text-[#9eb4c7]" />
              )}
              <span>MODO EDIÇÃO GLOBAL</span>
            </span>
            <button
              type="button"
              data-testid="studio-toggle-edit-mode"
              aria-pressed={editMode}
              onClick={onToggleEditMode}
              className={`rpg-nav-btn px-3 py-1 text-[13px] cursor-pointer ${
                editMode ? 'active' : ''
              }`}
            >
              {editMode ? 'LIGADO' : 'DESLIGADO'}
            </button>
          </div>
          <p className="rpg-text text-[13px] text-[#b8c7d6] leading-relaxed">
            {editMode
              ? 'Visível: botões de envio de arte (.PNG, .GIF, .GLB e Mapa Krita) estão expostos em Personagens, Inventário, ENE, Mapa, Mercador e Exploração 2D.'
              : 'Limpo (Padrão): todos os botões de upload e edição de autor ficam ocultos para uma interface de RPG limpa e imersiva.'}
          </p>
        </div>

        {/* Alternador de Modo de Exploração */}
        <div className="space-y-2 pt-1 border-t border-white/15">
          <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#ebd084]" />
            <span>MOTOR DA ABA EXPLORAÇÃO</span>
          </span>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              data-testid="studio-mode-3d-btn"
              onClick={() => onChangeExplorationMode('3d_psx')}
              className={`rpg-roster-plate px-3 py-2.5 text-left flex-col items-start gap-0.5 cursor-pointer ${
                explorationMode === '3d_psx' ? 'active' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-bold text-[15px]">Exploração 3D PSX (Padrão)</span>
                <span className="text-[12px] text-[#ebd084] font-bold">FPS · WASD</span>
              </div>
              <span className="text-[13px] text-[#b8c7d6] font-normal">
                4 mapas 3D em primeira pessoa, armas 3D reais, mira na tela e céu atmosférico.
              </span>
            </button>

            <button
              type="button"
              data-testid="studio-mode-2d-btn"
              onClick={() => onChangeExplorationMode('2d_classic')}
              className={`rpg-roster-plate px-3 py-2.5 text-left flex-col items-start gap-0.5 cursor-pointer ${
                explorationMode === '2d_classic' ? 'active' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-bold text-[15px]">Exploração 2D Clássica</span>
                <span className="text-[12px] text-[#7dd3fc] font-bold">180° · VN</span>
              </div>
              <span className="text-[13px] text-[#b8c7d6] font-normal">
                Internato Rosewood &amp; Sunavesta em panoramas 180°, hotspots e diálogos de NPCs.
              </span>
            </button>
          </div>
        </div>

        {/* Laboratório 3D Experimental & Atalhos */}
        <div className="space-y-2 pt-2 border-t border-white/15 mt-auto">
          <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-[#38bdf8]" />
            <span>LABORATÓRIO 3D EXPERIMENTAL</span>
          </span>
          <p className="rpg-text text-[13px] text-[#b8c7d6] leading-snug">
            Abre o palco Sandbox com Model Studio (.GLB/.FBX), Escultor de Terreno e boneco de
            teste de dano anatômico.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="studio-open-lab3d-btn"
              onClick={onEnableLab3D}
              className="rpg-btn py-2 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FlaskConical className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <span>Abrir Lab 3D</span>
            </button>
            <button
              type="button"
              data-testid="studio-jump-explore-btn"
              onClick={onJumpToExploration}
              className="rpg-nav-btn active py-2 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#ebd084] shrink-0" />
              <span>Ir Jogar</span>
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* COLUNA 2: CENÁRIOS 3D PSX, CÉU, CICLO DIA/NOITE & PALETAS           */}
      {/* =================================================================== */}
      <div className="rpg-window p-3.5 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="pb-2 border-b border-white/15 shrink-0 flex items-center justify-between gap-2">
          <h2 className="rpg-label text-[17px] inline-flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#ebd084]" />
            <span>MAPAS 3D, CÉU &amp; ATMOSFERA</span>
          </h2>
          <span className="text-[13px] font-bold text-[#9eb4c7]">
            {PSX_EXPLORATION_ZONES.length} Zonas Ativas
          </span>
        </div>

        {/* 4 Mapas 3D Jogáveis */}
        <div className="space-y-1.5">
          <span className="rpg-label text-[14px] block">SELECIONAR ZONA DE EXPLORAÇÃO 3D</span>
          <div className="grid grid-cols-1 gap-1.5">
            {PSX_EXPLORATION_ZONES.map((z) => {
              const active = z.id === psxZoneId;
              return (
                <button
                  key={z.id}
                  type="button"
                  data-testid={`studio-zone-btn-${z.id}`}
                  onClick={() => {
                    onChangeExplorationMode('3d_psx');
                    onChangePsxZone(z.id);
                  }}
                  className={`rpg-roster-plate px-3 py-2 text-left flex-col items-start gap-0.5 cursor-pointer ${
                    active ? 'active' : ''
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-2">
                    <span className="font-bold text-[15px] text-white truncate">{z.name}</span>
                    <span className="text-[12px] text-[#ebd084] font-bold shrink-0">
                      {z.landmarks.length} marcos
                    </span>
                  </div>
                  <span className="text-[13px] text-[#b8c7d6] font-normal line-clamp-2">
                    {z.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Céu & Ciclo Dia / Noite */}
        <div className="space-y-2.5 pt-2 border-t border-white/15">
          <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-[#ebd084]" />
            <span>CÉU, HORÁRIO &amp; ILUMINAÇÃO</span>
          </span>

          <div className="grid grid-cols-2 gap-1.5">
            {PSX_SKY_MODES.map((m) => {
              const active = psxSkyMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`studio-sky-mode-${m.id}`}
                  onClick={() => onChangePsxSkyMode(m.id)}
                  className={`px-2.5 py-2 border-2 text-left cursor-pointer ${
                    active
                      ? 'bg-[#254473] border-[#ebd084] text-white'
                      : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                  }`}
                >
                  <div className="text-[14px] font-bold leading-tight">{m.label}</div>
                  <div className="text-[12px] text-[#b8c7d6] mt-0.5 leading-snug">
                    {m.description}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {TIME_CHOICES.map((t) => {
              const active = timeOfDay === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`studio-time-${t.id}`}
                  onClick={() => onChangeTimeOfDay(t.id)}
                  className={`rpg-nav-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1 cursor-pointer ${
                    active ? 'active' : ''
                  }`}
                >
                  {t.id === 'manha' ? (
                    <Sun className="w-3.5 h-3.5 text-[#ebd084]" />
                  ) : t.id === 'crepusculo' ? (
                    <Sunset className="w-3.5 h-3.5 text-[#f59e0b]" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#93c5fd]" />
                  )}
                  <span>{t.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              data-testid="studio-flashlight-btn"
              onClick={onToggleFlashlight}
              className={`rpg-btn py-1.5 px-2 text-[13px] flex items-center justify-center gap-1 cursor-pointer ${
                flashlightOn ? 'active' : ''
              }`}
            >
              {flashlightOn ? (
                <Flashlight className="w-3.5 h-3.5 text-[#fef08a]" />
              ) : (
                <FlashlightOff className="w-3.5 h-3.5 text-[#9eb4c7]" />
              )}
              <span>Lanterna</span>
            </button>
          </div>
        </div>

        {/* Paletas de Cor das Texturas 3D */}
        <div className="space-y-2 pt-2 border-t border-white/15">
          <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-[#ebd084]" />
            <span>PALETA DE COR DAS TEXTURAS 3D</span>
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {PSX_COLOR_PALETTES.map((pal) => {
              const active = pal.id === psxPaletteId;
              return (
                <button
                  key={pal.id}
                  type="button"
                  data-testid={`studio-palette-${pal.id}`}
                  onClick={() => onChangePsxPalette(pal.id)}
                  className={`px-2.5 py-2 border-2 text-left cursor-pointer ${
                    active
                      ? 'bg-[#254473] border-[#ebd084] text-white'
                      : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[14px] font-bold truncate">{pal.label}</span>
                    <span
                      className="w-3 h-3 border border-white/50 shrink-0"
                      style={{
                        backgroundColor: `#${pal.skyTintDay.toString(16).padStart(6, '0')}`,
                      }}
                    />
                  </div>
                  <div className="text-[12px] text-[#b8c7d6] mt-0.5 line-clamp-1">
                    {pal.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* COLUNA 3: ARSENAL 3D COMPLETO (21 MODELOS REAIS .FBX & .GLB)        */}
      {/* =================================================================== */}
      <div className="rpg-window p-3.5 flex flex-col gap-2 min-h-0 overflow-hidden">
        <div className="pb-1.5 border-b border-white/15 shrink-0 flex items-center justify-between gap-2">
          <h2 className="rpg-label text-[16px] inline-flex items-center gap-2">
            <Box className="w-4 h-4 text-[#ebd084]" />
            <span>ARSENAL 3D (GITHUB)</span>
          </h2>
          <span className="text-[12px] font-bold text-[#9eb4c7] tabular-nums">
            {allArsenal3D.length} Modelos
          </span>
        </div>

        {/* Filtros Limpos por Categoria de Arma */}
        <div className="grid grid-cols-5 gap-1 shrink-0">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'firearm', label: 'Fogo' },
              { id: 'blade', label: 'Lâminas' },
              { id: 'polearm', label: 'Hastes' },
              { id: 'blunt_arcane', label: 'Arcanas' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              data-testid={`studio-weapon-cat-${cat.id}`}
              onClick={() => setWeaponCatFilter(cat.id)}
              className={`py-1 px-1 border text-[11px] font-bold truncate cursor-pointer ${
                weaponCatFilter === cat.id
                  ? 'bg-[#254473] border-[#ebd084] text-white'
                  : 'bg-[#101824] border-[#526577] text-[#9eb4c7] hover:border-[#ebd084]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Grade Compacta & Rolável de Armas 3D */}
        <div className="grid grid-cols-3 gap-1 shrink-0 max-h-[112px] overflow-y-auto pr-0.5">
          {filteredArsenal3D.map((entry) => {
            const selected = previewWeaponId === entry.id;
            const equipped = weaponId === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                data-testid={`studio-weapon-${entry.id}`}
                onClick={() => setPreviewWeaponId(entry.id)}
                className={`px-1.5 py-1 border text-[12px] font-bold truncate cursor-pointer ${
                  selected
                    ? 'bg-[#254473] border-[#ebd084] text-white'
                    : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                }`}
              >
                {equipped ? '★ ' : ''}
                {entry.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Palco 3D Interativo da Arma Selecionada */}
        <div className="flex-1 min-h-[190px] border-2 border-[#8c9fae] bg-[#0b111b] overflow-hidden">
          <PsxWeaponViewer3D
            modelSpec={activeSpec}
            weaponName={activeWeaponData.name}
            finishId={psxWeaponFinishId}
            onSelectFinish={onSelectPsxWeaponFinish}
          />
        </div>

        {/* Ficha Real da Arma 3D & Botão Equipar */}
        <div className="shrink-0 space-y-2 pt-1 border-t border-white/15">
          <div className="flex items-baseline justify-between gap-2">
            <span className="rpg-label text-[15px] truncate">{activeWeaponData.name}</span>
            <span className="text-[13px] font-bold text-[#9eb4c7] shrink-0">
              Tier {activeWeaponData.tier}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center bg-[#0d1420] border border-white/15 p-1.5">
            <div>
              <div className="text-[11px] font-bold text-[#ebd084]">DANO AD</div>
              <div className="text-[14px] font-bold text-white tabular-nums">
                +{activeWeaponData.adBonus}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#4ce0f5]">DANO AP</div>
              <div className="text-[14px] font-bold text-white tabular-nums">
                +{activeWeaponData.apBonus}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#ebd084]">ALCANCE</div>
              <div className="text-[14px] font-bold text-white tabular-nums">
                {activeWeaponData.rangeBlocks} Bl
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#ebd084]">PESO</div>
              <div className="text-[14px] font-bold text-white tabular-nums">
                {activeWeaponData.weightKg} kg
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="studio-equip-weapon-btn"
            onClick={() => onEquipWeapon(previewWeaponId)}
            className={`w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-[14px] cursor-pointer ${
              isCurrentlyEquipped ? 'rpg-btn active' : 'rpg-nav-btn active'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#ebd084]" />
            <span>
              {isCurrentlyEquipped ? 'Equipada na Exploração 3D' : 'Equipar na Exploração 3D'}
            </span>
          </button>
        </div>
      </div>
      </div>
      ) : null}
    </section>
  );
};
