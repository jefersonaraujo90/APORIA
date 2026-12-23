import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ImagePlus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  RANKED_WEAPONS_MAP,
  RANKED_WEAPONS_V58,
  ROSTER_LIST,
  type CharDocView,
  type RosterCharacter,
  type SpiralQuality,
} from '../../data/widDatabase';
import {
  applyPhaseStatsOverlay,
  getCharacterDossierProfile,
  stepCharacterPhaseIndex,
  type CharacterBond,
} from '../../data/characterPhases';
import { computeCombat25DStats, type CombatAnatomicalZone } from '../../game/combat25d';
import { validateGlbFile } from '../../game/characterGlbRig';
import { DEFAULT_ENE_PHYSIOLOGY_STATE, type EnePhysiologyState } from '../../game/enePhysiology';
import type { ClassXpState } from '../../game/mechanicsV52';
import {
  deleteCustomMedia,
  getCharacterGlbMediaKey,
  getCharacterPhaseGlbMediaKey,
  getCharacterPhasePortraitMediaKey,
  getCharacterPortraitMediaKey,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
  type ResolvedMediaEntry,
} from '../../game/mediaVault';
import { CharacterGlbStage } from './CharacterGlbStage';
import { TexturedRpgBar } from './TexturedRpgBar';
import { getWeaponPngPath } from './WeaponShowcaseArt';
import { getCharacterPngPath } from './WidUiChrome';

interface CharactersViewProps {
  character: RosterCharacter;
  onSelectChar: (charId: string) => void;
  docView: CharDocView;
  onSelectDocView: (view: CharDocView) => void;
  weaponId?: string;
  equippedShopItems?: readonly string[];
  enePhysiology?: EnePhysiologyState;
  spiralQuality?: SpiralQuality;
  classXp?: ClassXpState;
  editMode?: boolean;
}

interface PriorityZoneInfo {
  id: CombatAnatomicalZone;
  label: string;
  summary: string;
}

const ANATOMICAL_ZONES: readonly PriorityZoneInfo[] = [
  { id: 'head', label: 'Cabeça', summary: '+5% Base (+22% AD / +12% AP) · +5% Stun' },
  { id: 'torso', label: 'Torso', summary: '+3% Dano Final · Eixo central estável' },
  { id: 'back', label: 'Costas', summary: '+2% Dano Final · Bônus de Emboscada' },
  { id: 'arms', label: 'Braços', summary: '+1% Dano Final · Reduz Vel. de Ataque (AS)' },
  { id: 'legs', label: 'Pernas', summary: '+1% Dano Final · Reduz Mobilidade (MS)' },
];

type MainSubTab = 'STATUS' | 'STORY' | 'WANTED';

export const CharactersView: React.FC<CharactersViewProps> = ({
  character,
  onSelectChar,
  docView,
  onSelectDocView,
  weaponId = 'adagas_perola',
  equippedShopItems = [],
  enePhysiology = DEFAULT_ENE_PHYSIOLOGY_STATE,
  spiralQuality = 'original',
  editMode = false,
}) => {
  const [selectedZone, setSelectedZone] = useState<CombatAnatomicalZone>('head');
  const [localTab, setLocalTab] = useState<'STATUS' | 'STORY'>('STATUS');
  const [phaseIndexByChar, setPhaseIndexByChar] = useState<Record<string, number>>({});
  const [selectedBondDetail, setSelectedBondDetail] = useState<CharacterBond | null>(null);
  const [customPortraits, setCustomPortraits] = useState<Record<string, ResolvedMediaEntry>>({});
  const [stageModeByChar, setStageModeByChar] = useState<Record<string, '2d' | '3d'>>({});
  const [glbUploadError, setGlbUploadError] = useState<string | null>(null);
  const portraitInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const profile = useMemo(() => getCharacterDossierProfile(character), [character]);
  const rawPhaseIdx = phaseIndexByChar[character.id] ?? profile.defaultPhaseIndex;
  const activePhaseIdx = Math.max(0, Math.min(profile.phases.length - 1, rawPhaseIdx));
  const activePhase = profile.phases[activePhaseIdx] ?? profile.phases[0];
  const hasMultiplePhases = profile.phases.length > 1;

  useEffect(() => {
    setSelectedBondDetail(null);
  }, [character.id]);

  // Phase-scoped custom media keys with character-level fallback
  const charPortraitKey = getCharacterPortraitMediaKey(character.id);
  const charGlbKey = getCharacterGlbMediaKey(character.id);
  const phasePortraitKey = getCharacterPhasePortraitMediaKey(character.id, activePhase.id);
  const phaseGlbKey = getCharacterPhaseGlbMediaKey(character.id, activePhase.id);
  const activePortraitWriteKey = hasMultiplePhases ? phasePortraitKey : charPortraitKey;
  const activeGlbWriteKey = hasMultiplePhases ? phaseGlbKey : charGlbKey;

  useEffect(() => {
    let active = true;
    let loaded: Record<string, ResolvedMediaEntry> = {};
    setGlbUploadError(null);
    const keysToLoad = Array.from(
      new Set([phasePortraitKey, charPortraitKey, phaseGlbKey, charGlbKey]),
    );
    void loadScopedCustomMedia(keysToLoad)
      .then((entries) => {
        if (!active) {
          revokeMediaEntries(entries);
          return;
        }
        loaded = entries;
        setCustomPortraits(entries);
      })
      .catch(() => {
        // IndexedDB unavailable in restricted environment
      });
    return () => {
      active = false;
      revokeMediaEntries(loaded);
    };
  }, [phasePortraitKey, charPortraitKey, phaseGlbKey, charGlbKey]);

  const handleUploadPortrait = async (file: File) => {
    const entry = await saveCustomMedia(activePortraitWriteKey, file);
    setCustomPortraits((prev) => {
      if (prev[activePortraitWriteKey]?.url) URL.revokeObjectURL(prev[activePortraitWriteKey].url);
      return { ...prev, [activePortraitWriteKey]: entry };
    });
    setStageModeByChar((prev) => ({ ...prev, [character.id]: '2d' }));
  };

  const handleResetPortrait = async () => {
    const keys = [phasePortraitKey, charPortraitKey];
    for (const k of keys) {
      await deleteCustomMedia(k).catch(() => {});
    }
    setCustomPortraits((prev) => {
      const next = { ...prev };
      for (const k of keys) {
        if (next[k]?.url) URL.revokeObjectURL(next[k].url);
        delete next[k];
      }
      return next;
    });
  };

  const handleUploadGlb = async (file: File) => {
    const check = validateGlbFile(file);
    if (!check.valid) {
      setGlbUploadError(check.error ?? 'Arquivo .glb inválido.');
      return;
    }
    setGlbUploadError(null);
    try {
      const entry = await saveCustomMedia(activeGlbWriteKey, file);
      setCustomPortraits((prev) => {
        if (prev[activeGlbWriteKey]?.url) URL.revokeObjectURL(prev[activeGlbWriteKey].url);
        return { ...prev, [activeGlbWriteKey]: entry };
      });
      setStageModeByChar((prev) => ({ ...prev, [character.id]: '3d' }));
    } catch {
      setGlbUploadError('Não foi possível salvar o arquivo .glb no armazenamento local.');
    }
  };

  const handleRemoveGlb = async () => {
    const keys =
      hasMultiplePhases && customPortraits[phaseGlbKey] ? [phaseGlbKey] : [phaseGlbKey, charGlbKey];
    for (const k of keys) {
      await deleteCustomMedia(k).catch(() => {});
    }
    setCustomPortraits((prev) => {
      const next = { ...prev };
      for (const k of keys) {
        if (next[k]?.url) URL.revokeObjectURL(next[k].url);
        delete next[k];
      }
      return next;
    });
    setStageModeByChar((prev) => ({ ...prev, [character.id]: '2d' }));
    setGlbUploadError(null);
  };

  // Real combat math synced dynamically to active phase (Law 1: zero decorative stats)
  const effectiveWeaponId = activePhase.weaponId || weaponId;
  const baseLiveStats = useMemo(
    () =>
      computeCombat25DStats({
        characterId: character.id,
        weaponId: effectiveWeaponId,
        equippedShopItems,
        eneFocus: 'olhos',
        dancePose: 'pacifico',
        clashStacks: 0,
        enePhysiology,
        spiralQuality,
      }),
    [character.id, effectiveWeaponId, equippedShopItems, enePhysiology, spiralQuality],
  );

  const liveStats = useMemo(
    () => applyPhaseStatsOverlay(baseLiveStats, character, activePhase),
    [baseLiveStats, character, activePhase],
  );

  const equippedWeapon =
    RANKED_WEAPONS_MAP[effectiveWeaponId] ??
    RANKED_WEAPONS_MAP[weaponId] ??
    RANKED_WEAPONS_V58[0];

  const activeWanted = useMemo(
    () => ({
      ...character.wanted,
      ...(activePhase.wantedOverride ?? {}),
    }),
    [character.wanted, activePhase.wantedOverride],
  );

  const activeOfficial = useMemo(
    () => ({
      ...character.official,
      ...(activePhase.officialOverride ?? {}),
    }),
    [character.official, activePhase.officialOverride],
  );

  const activeCombatRating = activePhase.combatRating ?? profile.combatRating;
  const activeZonePriorityPct = profile.zonePriorities[selectedZone] ?? 20;

  const activeZoneInfo =
    ANATOMICAL_ZONES.find((z) => z.id === selectedZone) ?? ANATOMICAL_ZONES[0];

  const customPortraitUrl =
    customPortraits[phasePortraitKey]?.url ?? customPortraits[charPortraitKey]?.url ?? null;
  const customGlbEntry = customPortraits[phaseGlbKey] ?? customPortraits[charGlbKey] ?? null;
  const activePortraitSrc = customPortraitUrl ?? getCharacterPngPath(character.id);
  const preferredStageMode = stageModeByChar[character.id] ?? (customGlbEntry ? '3d' : '2d');
  const is3dStageSelected = preferredStageMode === '3d';
  const showLoadedGlb = Boolean(customGlbEntry) && is3dStageSelected;

  const activeSubTab: MainSubTab = docView === 'wanted' ? 'WANTED' : localTab;

  const selectSubTab = (tab: MainSubTab) => {
    if (tab === 'WANTED') {
      onSelectDocView('wanted');
    } else {
      setLocalTab(tab);
      if (docView !== 'full') onSelectDocView('full');
    }
  };

  const handleStepPhase = (delta: -1 | 1) => {
    if (!hasMultiplePhases) return;
    const nextIdx = stepCharacterPhaseIndex(activePhaseIdx, profile.phases.length, delta);
    setPhaseIndexByChar((prev) => ({ ...prev, [character.id]: nextIdx }));
  };

  const handleBondClick = (bond: CharacterBond) => {
    if (bond.targetCharId) {
      setSelectedBondDetail(null);
      onSelectChar(bond.targetCharId);
    } else {
      setSelectedBondDetail((prev) => (prev?.id === bond.id ? null : bond));
    }
  };

  // Current / Max HP & ENE bars are 100% full in the status showcase (FF9 / Disgaea 5 convention)
  const hpPct = 100;
  const enePct = 100;

  const formatRosterShortName = (c: RosterCharacter): string => {
    if (c.id === 'thorgar') return 'TONY GRANDE';
    if (c.id === 'alyssa') return 'ALEXYA';
    if (c.id === 'imperatriz_norte') return 'IVINIKI';
    if (c.id === 'cartola') return 'CARTOLA';
    if (c.id === 'hadrya') return 'HADRYA';
    if (c.id === 'horseman') return 'HORSEMAN';
    if (c.id === 'gabriela') return 'GABRIELA';
    return c.name.split(' ')[0];
  };

  const formatShortTierBadge = (tier: string): string => {
    if (tier.includes('Z')) return 'Z';
    if (tier.includes('S+')) return 'S+';
    if (tier.includes('S-')) return 'S-';
    if (tier.includes('A+')) return 'A+';
    if (tier.includes('B+')) return 'B+';
    if (tier.includes('Classe S')) return 'S';
    if (tier.includes('Classe A')) return 'A';
    return tier.replace(/^Classe\s+/i, '').slice(0, 3);
  };

  return (
    <div
      data-testid="characters-view"
      className="rpg-screen-backdrop relative h-full w-full overflow-hidden flex flex-col lg:flex-row gap-3 p-3"
    >
      {/* Inputs ocultos de upload autoral (2D .PNG e 3D .GLB) */}
      <input
        ref={portraitInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadPortrait(f);
          e.target.value = '';
        }}
      />
      <input
        ref={glbInputRef}
        data-testid="char-glb-file-input"
        type="file"
        accept=".glb,model/gltf-binary"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadGlb(f);
          e.target.value = '';
        }}
      />

      {/* =====================================================================
          JANELA 1 (Esquerda — 32% largura, 100% altura): PALCO LIMPO DO PERSONAGEM
          Sem faixas cobrindo pernas/botas, sem radares Sci-Fi ao fundo.
      ====================================================================== */}
      <section
        aria-label="Palco do Personagem"
        className="rpg-window relative w-full lg:w-[30%] h-[360px] lg:h-full shrink-0 flex flex-col overflow-hidden"
      >
        {/* Barra Superior de Edição (visível apenas no Modo Edição ou com modelo .GLB carregado) */}
        {editMode || customGlbEntry ? (
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
            <div className="flex items-center gap-1.5" role="group" aria-label="Modo 2D ou 3D">
              <button
                type="button"
                data-testid={showLoadedGlb ? 'char-top-mode-2d' : 'char-stage-mode-2d'}
                aria-pressed={!is3dStageSelected}
                onClick={() => setStageModeByChar((prev) => ({ ...prev, [character.id]: '2d' }))}
                className={`rpg-btn px-3 py-1 flex items-center gap-1.5 ${
                  !is3dStageSelected ? 'active' : ''
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>2D</span>
              </button>
              <button
                type="button"
                data-testid={showLoadedGlb ? 'char-top-mode-3d' : 'char-stage-mode-3d'}
                aria-pressed={is3dStageSelected}
                onClick={() => setStageModeByChar((prev) => ({ ...prev, [character.id]: '3d' }))}
                className={`rpg-btn px-3 py-1 flex items-center gap-1.5 ${
                  is3dStageSelected ? 'active' : ''
                }`}
              >
                <Box className="w-4 h-4" />
                <span>3D .GLB</span>
              </button>
            </div>

            {editMode ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="char-upload-glb-btn"
                  onClick={() => glbInputRef.current?.click()}
                  title="Carregar modelo 3D (.glb) do Tripo3D Studio"
                  aria-label="Carregar arquivo .GLB"
                  className="rpg-btn p-1.5"
                >
                  <Upload className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => portraitInputRef.current?.click()}
                  title="Trocar arte 2D (.png)"
                  aria-label="Trocar arte 2D"
                  className="rpg-btn p-1.5"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                {customPortraitUrl ? (
                  <button
                    type="button"
                    onClick={() => void handleResetPortrait()}
                    title="Restaurar arte 2D original"
                    aria-label="Restaurar arte 2D original"
                    className="rpg-btn p-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                ) : null}
                {customGlbEntry ? (
                  <button
                    type="button"
                    data-testid="char-remove-glb-btn"
                    onClick={() => void handleRemoveGlb()}
                    title="Remover modelo .glb salvo"
                    aria-label="Remover modelo .glb salvo"
                    className="rpg-btn p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Erro de upload .GLB */}
        {glbUploadError ? (
          <div
            data-testid="char-glb-upload-error"
            role="alert"
            className="mx-3 mt-2 px-3 py-2 border-b border-white/15 flex items-center justify-between gap-2 text-[14px] rpg-label"
          >
            <span>{glbUploadError}</span>
            <button
              type="button"
              onClick={() => setGlbUploadError(null)}
              className="rpg-btn px-2 py-0.5"
            >
              OK
            </button>
          </div>
        ) : null}

        {/* Área do Personagem 100% Livre da Cabeça às Botas */}
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
          {showLoadedGlb && customGlbEntry ? (
            <CharacterGlbStage
              glbUrl={customGlbEntry.url}
              characterName={`${character.name} (${activePhase.bookTag})`}
              fileName={customGlbEntry.fileName}
              onSwitchTo2D={() =>
                setStageModeByChar((prev) => ({ ...prev, [character.id]: '2d' }))
              }
              onRequestUploadGlb={() => glbInputRef.current?.click()}
            />
          ) : is3dStageSelected ? (
            <div
              data-testid="char-glb-empty-stage"
              className="flex flex-col items-center justify-center text-center px-6 py-4 gap-4 max-w-sm"
            >
              <Box className="w-12 h-12 text-[#ebd084]" />
              <div className="space-y-1">
                <div className="rpg-label text-[15px]">{activePhase.bookTag} · Modelo 3D</div>
                <h3 className="rpg-title text-[22px] uppercase">{character.name}</h3>
              </div>
              <p className="rpg-text text-[15px] leading-relaxed">
                Carregue um arquivo .glb do Tripo3D Studio para inspecionar o esqueleto isolado com
                rotação 360° e poses Idle, A-Pose e Combate.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="char-stage-upload-glb-btn"
                  onClick={() => glbInputRef.current?.click()}
                  className="rpg-btn active px-4 py-2 flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Carregar .GLB</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStageModeByChar((prev) => ({ ...prev, [character.id]: '2d' }))}
                  className="rpg-btn px-4 py-2"
                >
                  Voltar para 2D
                </button>
              </div>
              <p className="rpg-label text-[14px] leading-snug">
                Carregamento único · Mapa 3D 7200×7200 hibernado (0 MB RAM).
              </p>
            </div>
          ) : (
            <div
              data-testid="char-tilted-portrait"
              className="w-full h-full flex items-end justify-center px-2 pt-2 pb-0"
            >
              <img
                key={`${character.id}-${activePhase.id}-${activePortraitSrc}`}
                data-testid={`char-hero-png-${character.id}`}
                src={activePortraitSrc}
                alt={`${character.name} — ${activePhase.title}`}
                className="h-full max-h-full max-w-full w-auto object-contain object-bottom drop-shadow-[0_14px_22px_rgba(0,0,0,0.88)]"
              />
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          JANELA 2 (Centro — 53% largura, 100% altura): STATUS & HISTÓRIA
          Estilo Final Fantasy IX / Disgaea 5 — ZERO sub-caixas aninhadas.
      ====================================================================== */}
      <section
        aria-label="Janela de Status e História"
        className="rpg-window flex-1 min-w-0 h-full flex flex-col overflow-hidden"
      >
        {/* Cabeçalho Único no Topo: Nome (26px Bold) + Classe à esquerda | Fases na mesma linha à direita */}
        <header className="shrink-0 px-5 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3 min-w-0">
            <h2
              data-testid="char-active-name"
              className="rpg-title text-[26px] leading-none uppercase"
            >
              {character.name}
            </h2>
            <span
              data-testid="char-active-tier"
              className="rpg-label text-[16px] uppercase"
            >
              {activePhase.tier}
            </span>
          </div>

          {/* Seletor Horizontal de Fase integrado diretamente na faixa de cabeçalho */}
          <div
            data-testid="char-phase-navigator"
            className="flex items-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Fases do Personagem"
          >
            <button
              type="button"
              data-testid="char-phase-prev"
              disabled={!hasMultiplePhases}
              onClick={() => handleStepPhase(-1)}
              aria-label="Fase Anterior"
              className="rpg-btn px-2 py-1"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {profile.phases.map((phase, idx) => {
              const isCurrent = idx === activePhaseIdx;
              return (
                <button
                  key={phase.id}
                  type="button"
                  data-testid={`char-phase-btn-${phase.id}`}
                  aria-pressed={isCurrent}
                  onClick={() =>
                    setPhaseIndexByChar((prev) => ({ ...prev, [character.id]: idx }))
                  }
                  className={`rpg-btn px-2.5 py-1 ${isCurrent ? 'active' : ''}`}
                >
                  {phase.bookTag}
                </button>
              );
            })}

            <button
              type="button"
              data-testid="char-phase-next"
              disabled={!hasMultiplePhases}
              onClick={() => handleStepPhase(1)}
              aria-label="Próxima Fase"
              className="rpg-btn px-2 py-1"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Barra de Sub-Abas Limpa (EXATAMENTE 3 ABAS) */}
        <nav
          aria-label="Abas do Personagem"
          className="shrink-0 grid grid-cols-3 border-b border-white/15"
        >
          <button
            type="button"
            data-testid="char-tab-status"
            onClick={() => selectSubTab('STATUS')}
            className={`rpg-tab py-2.5 px-3 text-center uppercase ${
              activeSubTab === 'STATUS' ? 'active' : ''
            }`}
          >
            Status &amp; Combate
          </button>
          <button
            type="button"
            data-testid="char-tab-story"
            onClick={() => selectSubTab('STORY')}
            className={`rpg-tab py-2.5 px-3 text-center uppercase border-x border-white/10 ${
              activeSubTab === 'STORY' ? 'active' : ''
            }`}
          >
            História &amp; Laços
          </button>
          <button
            type="button"
            data-testid="char-tab-wanted"
            onClick={() => selectSubTab('WANTED')}
            className={`rpg-tab py-2.5 px-3 text-center uppercase ${
              activeSubTab === 'WANTED' ? 'active' : ''
            }`}
          >
            Cartaz de Procurado
          </button>
        </nav>

        {/* Corpo Principal com Rolagem Limpa */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5">
          {/* ================================================================
              VISÃO 1 (PADRÃO): STATUS & COMBATE (Barras HP/ENE + 2 Colunas Limpas)
          ================================================================ */}
          {activeSubTab === 'STATUS' ? (
            <div data-testid="char-status-combat-view" className="space-y-4">
              {/* Barras Texturizadas Góticas de HP e ENE no Topo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-white/15">
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="rpg-label text-[16px]">HP</span>
                    <span data-testid="stat-hp-value" className="rpg-value text-[17px]">
                      {liveStats.maxHp} / {liveStats.maxHp}
                    </span>
                  </div>
                  <TexturedRpgBar
                    data-testid="char-textured-hp-bar"
                    value={hpPct}
                    max={100}
                    variant="hp"
                    heightPx={26}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="rpg-label text-[16px]">ENE</span>
                    <span data-testid="stat-ene-value" className="rpg-value text-[17px]">
                      {liveStats.maxEne} / {liveStats.maxEne}
                    </span>
                  </div>
                  <TexturedRpgBar
                    data-testid="char-textured-ene-bar"
                    value={enePct}
                    max={100}
                    variant="ene"
                    heightPx={26}
                  />
                </div>
              </div>

              {/* 2 Colunas Tabulares Limpas com Barras Texturizadas por Atributo */}
              <div
                data-testid="char-15-real-attributes"
                className="grid grid-cols-1 xl:grid-cols-2 gap-x-7 gap-y-4"
              >
                {/* Coluna Esquerda: Atributos Reais de Combate (Texturas Coloridas por Atributo) */}
                <div className="space-y-1.5">
                  <h3 className="rpg-label text-[15px] uppercase pb-1.5 border-b border-white/20 mb-1">
                    Atributos de Combate
                  </h3>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">AD Base (Físico)</span>
                      <span className="rpg-value text-[16px]">{liveStats.ad}</span>
                    </div>
                    <TexturedRpgBar value={liveStats.ad} max={320} variant="ad" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">AP Base (Arcano)</span>
                      <span className="rpg-value text-[16px]">{liveStats.ap}</span>
                    </div>
                    <TexturedRpgBar value={liveStats.ap} max={320} variant="ap" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Defesa / Armadura (AR)</span>
                      <span className="rpg-value text-[16px]">{liveStats.ar}</span>
                    </div>
                    <TexturedRpgBar value={liveStats.ar} max={240} variant="ar" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Resist. Mágica (MR)</span>
                      <span className="rpg-value text-[16px]">{liveStats.mr}</span>
                    </div>
                    <TexturedRpgBar value={liveStats.mr} max={240} variant="mr" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Velocidade (MS)</span>
                      <span className="rpg-value text-[16px]">{liveStats.msPct}%</span>
                    </div>
                    <TexturedRpgBar value={liveStats.msPct} max={160} variant="ms" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Vel. de Ataque (AS)</span>
                      <span className="rpg-value text-[16px]">{liveStats.as.toFixed(2)} / s</span>
                    </div>
                    <TexturedRpgBar value={liveStats.as * 100} max={250} variant="as" heightPx={14} />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Letalidade / Crítico</span>
                      <span className="rpg-value text-[15px]">
                        {liveStats.critChancePct}% (1/{liveStats.critInterval}) ·{' '}
                        {liveStats.critDamageMult.toFixed(2)}x
                      </span>
                    </div>
                    <TexturedRpgBar
                      value={liveStats.critChancePct}
                      max={100}
                      variant="lethality"
                      heightPx={14}
                    />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Alcance (Blocos)</span>
                      <span data-testid="stat-range-value" className="rpg-value text-[16px]">
                        {liveStats.weaponRangeBlocks.toFixed(1)} Blocos
                      </span>
                    </div>
                    <TexturedRpgBar
                      value={liveStats.weaponRangeBlocks}
                      max={18}
                      variant="range"
                      heightPx={14}
                    />
                  </div>

                  <div className="space-y-0.5 pb-1 border-b border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px]">Vampirismo &amp; Regen</span>
                      <span className="rpg-value text-[15px]">
                        {liveStats.vampirismPct}% · +{liveStats.hpRegen}/s · -{liveStats.cdReductionPct}% CD
                      </span>
                    </div>
                    <TexturedRpgBar
                      value={Math.max(8, liveStats.vampirismPct + liveStats.cdReductionPct)}
                      max={100}
                      variant="vampirism"
                      heightPx={14}
                    />
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="rpg-label text-[15px] shrink-0">Carga Fís. / ENE</span>
                      <span className="rpg-value text-[15px] text-right">
                        {liveStats.physicalWeightKg.toFixed(1)}/{liveStats.maxPhysicalWeightKg} kg ·{' '}
                        {liveStats.eneWeightKg}/{liveStats.maxEneWeightKg} ENE
                      </span>
                    </div>
                    <TexturedRpgBar
                      value={liveStats.physicalWeightKg}
                      max={Math.max(1, liveStats.maxPhysicalWeightKg)}
                      variant="load"
                      heightPx={14}
                    />
                  </div>
                </div>

                {/* Coluna Direita: Biometria, Arma & Fisiologia */}
                <div className="space-y-4">
                  <div>
                    <h3 className="rpg-label text-[15px] uppercase pb-1.5 border-b border-white/20 mb-1">
                      Biometria, Arma &amp; Fisiologia
                    </h3>

                    <div className="rpg-stat-row">
                      <span className="rpg-label text-[15px] shrink-0">Idade / Altura</span>
                      <span data-testid="bio-age-height" className="rpg-value text-[15px] text-right">
                        {activePhase.age} · {activePhase.height}
                      </span>
                    </div>
                    <div className="rpg-stat-row">
                      <span className="rpg-label text-[15px] shrink-0">Nação</span>
                      <span data-testid="bio-origin" className="rpg-value text-[15px] text-right">
                        {activePhase.origin}
                      </span>
                    </div>
                    <div className="rpg-stat-row">
                      <span className="rpg-label text-[15px] shrink-0">Grupo</span>
                      <span
                        data-testid="bio-affiliation"
                        className="rpg-value text-[15px] text-right"
                      >
                        {activePhase.affiliation}
                      </span>
                    </div>
                    <div className="rpg-stat-row items-center">
                      <span className="rpg-label text-[15px] shrink-0">Arma Equipada</span>
                      <span
                        data-testid="char-phase-weapon"
                        className="rpg-value text-[15px] text-right inline-flex items-center justify-end gap-2"
                      >
                        <img
                          src={getWeaponPngPath(equippedWeapon.id)}
                          alt={activePhase.weaponDisplayName}
                          className="w-6 h-6 object-contain shrink-0"
                        />
                        <span>{activePhase.weaponDisplayName}</span>
                      </span>
                    </div>

                    <div className="py-1.5 border-b border-white/10 space-y-0.5">
                      <div className="rpg-label text-[15px]">Modo Fisiológico de ENE</div>
                      <p
                        data-testid="bio-ene-physiology"
                        className="rpg-text text-[14px] leading-snug"
                      >
                        {activePhase.enePhysiologySummary}
                      </p>
                    </div>

                    <div className="py-1.5 border-b border-white/10 space-y-0.5">
                      <div className="rpg-label text-[15px]">Estado Físico</div>
                      <p
                        data-testid="bio-anatomical-state"
                        className="rpg-text text-[14px] leading-snug"
                      >
                        {activePhase.anatomicalState}
                      </p>
                    </div>

                    <div
                      data-testid="char-canonical-combat-rating"
                      className="py-1.5 border-b border-white/10 space-y-0.5"
                    >
                      <div className="rpg-label text-[15px]">Nível de Combate Canônico</div>
                      <div className="rpg-value text-[14px] leading-snug">
                        {activeCombatRating}
                      </div>
                    </div>

                    {/* Zonas Anatômicas de Hitbox & Prioridade */}
                    <div className="pt-1.5 space-y-1.5">
                      <div className="rpg-label text-[15px]">
                        Zonas Anatômicas de Hitbox &amp; Prioridade
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {ANATOMICAL_ZONES.map((z) => (
                          <button
                            key={z.id}
                            type="button"
                            data-testid={`char-zone-${z.id}`}
                            onClick={() => setSelectedZone(z.id)}
                            className={`rpg-btn px-1 py-0.5 text-center whitespace-nowrap ${
                              selectedZone === z.id ? 'active' : ''
                            }`}
                          >
                            {z.label}
                          </button>
                        ))}
                      </div>
                      <div className="rpg-text text-[14px] leading-snug">
                        <span className="rpg-label">
                          {activeZoneInfo.label} (Prioridade{' '}
                          <span data-testid="char-zone-priority-pct">{activeZonePriorityPct}%</span>
                          ):
                        </span>{' '}
                        {activeZoneInfo.summary}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              VISÃO 2: HISTÓRIA & LAÇOS (Texto corrido 16px limpo + Laços + Simbolismos)
          ================================================================ */}
          {activeSubTab === 'STORY' ? (
            <div data-testid="char-story-bonds-view" className="space-y-6">
              {/* Fase e Crônica */}
              <div className="space-y-2.5 pb-4 border-b border-white/15">
                <h3
                  data-testid="char-phase-current"
                  className="rpg-label text-[18px] uppercase"
                >
                  {activePhase.title}
                </h3>
                {activePhase.canonicalFeat ? (
                  <p data-testid="char-canonical-feat" className="rpg-text text-[16px] leading-relaxed">
                    <span className="rpg-label">Feito Canônico:</span> {activePhase.canonicalFeat}
                  </p>
                ) : null}
                <p data-testid="char-phase-lore" className="rpg-text text-[16px] leading-relaxed">
                  {activePhase.lore}
                </p>
                <p className="rpg-text text-[15px] leading-relaxed">
                  <span className="rpg-label">Psicologia:</span> {profile.psychologyNote}
                </p>
                <p className="rpg-text text-[15px] leading-relaxed">
                  <span className="rpg-label">Descrição Física:</span> {activePhase.phys}
                </p>
              </div>

              {/* Rede de Laços Clicável (sem caixas aninhadas) */}
              <div className="space-y-3 pb-4 border-b border-white/15">
                <h3 className="rpg-label text-[17px] uppercase">Laços &amp; Relações</h3>

                <div className="flex flex-wrap gap-2">
                  {profile.bonds.map((bond) => {
                    const isSelected = selectedBondDetail?.id === bond.id;
                    return (
                      <button
                        key={bond.id}
                        type="button"
                        data-testid={`char-bond-${bond.id}`}
                        onClick={() => handleBondClick(bond)}
                        className={`rpg-btn px-3 py-1.5 flex items-center gap-2 ${
                          isSelected ? 'active' : ''
                        }`}
                      >
                        <span>{bond.label}</span>
                        {bond.targetCharId ? <ArrowRight className="w-4 h-4" /> : null}
                      </button>
                    );
                  })}
                </div>

                {selectedBondDetail ? (
                  <div data-testid="char-bond-detail" className="pt-1 space-y-1">
                    <div className="rpg-label text-[15px]">
                      {selectedBondDetail.label} — {selectedBondDetail.relationTag}
                    </div>
                    <p className="rpg-text text-[15px] leading-relaxed">
                      {selectedBondDetail.relationDetail}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    {profile.bonds.map((bond) => (
                      <p key={`${bond.id}-text`} className="rpg-text text-[15px] leading-relaxed">
                        <span className="rpg-label">{bond.label} ({bond.relationTag}):</span>{' '}
                        {bond.relationDetail}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Simbolismos Visuais do Traje */}
              <div className="space-y-2.5">
                <h3 className="rpg-label text-[17px] uppercase">Simbolismos Visuais</h3>
                <ol data-testid="char-symbolisms-list" className="space-y-2.5">
                  {profile.symbolisms.map((sym) => (
                    <li
                      key={sym.index}
                      className="pb-2 border-b border-white/10 rpg-text text-[15px] leading-relaxed"
                    >
                      <span className="rpg-label">
                        {sym.index}. {sym.title}:
                      </span>{' '}
                      {sym.detail}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              VISÃO 3: CARTAZ DE PROCURADO & REGISTRO OFICIAL
          ================================================================ */}
          {activeSubTab === 'WANTED' ? (
            <div data-testid="char-wanted-poster" className="space-y-5">
              <div className="pb-3 border-b border-white/15 flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <div className="rpg-label text-[15px] uppercase">
                    Procurado · {activePhase.bookTag}
                  </div>
                  <h3 className="rpg-title text-[24px] mt-0.5">{activeWanted.alias}</h3>
                </div>
                <div className="text-right">
                  <div className="rpg-label text-[14px] uppercase">Recompensa</div>
                  <div className="rpg-title text-[22px] text-[#f5c242]">{activeWanted.bounty}</div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rpg-stat-row">
                  <span className="rpg-label text-[15px] shrink-0">Alvo</span>
                  <span className="rpg-value text-[15px] text-right">
                    {character.name} · {activePhase.age} · {activePhase.height}
                  </span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label text-[15px] shrink-0">Estado Físico</span>
                  <span className="rpg-value text-[15px] text-right">
                    {activePhase.anatomicalState}
                  </span>
                </div>
                <div className="py-2.5 border-b border-white/10 space-y-1">
                  <div className="rpg-label text-[15px]">Rumor das Tavernas &amp; Fronteiras</div>
                  <p className="rpg-text text-[16px] leading-relaxed">{activeWanted.rumor}</p>
                </div>
                <div className="py-2.5 border-b border-white/10 space-y-1">
                  <div className="rpg-label text-[15px]">Reação do Alvo</div>
                  <p className="rpg-text text-[16px] leading-relaxed">{activeWanted.reaction}</p>
                </div>
                <div className="py-2.5 space-y-1">
                  <div className="rpg-label text-[15px]">Registro Oficial dos Observadores</div>
                  <p className="rpg-value text-[15px]">{activeOfficial.title}</p>
                  <p className="rpg-text text-[15px]">{activeOfficial.est}</p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* =====================================================================
          JANELA 3 (Direita — 17% largura): LISTA DE ELENCO VERTICAL EM PLACAS BISELADAS
      ====================================================================== */}
      <aside
        aria-label="Lista de Elenco"
        className="rpg-window shrink-0 w-full lg:w-[17%] lg:min-w-[228px] h-[96px] lg:h-full flex flex-col overflow-hidden"
      >
        <div className="hidden lg:flex items-center justify-between px-3 py-2 border-b border-white/15 shrink-0">
          <span className="rpg-label text-[14px] uppercase">Elenco</span>
          <span className="rpg-value text-[14px]">{ROSTER_LIST.length}</span>
        </div>

        <div className="flex-1 min-h-0 flex lg:flex-col gap-1.5 p-1.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto">
          {ROSTER_LIST.map((c) => {
            const isSelected = c.id === character.id;
            const shortName = formatRosterShortName(c);
            const tierBadge = formatShortTierBadge(c.tier);
            return (
              <button
                key={c.id}
                type="button"
                data-testid={`char-card-${c.id}`}
                aria-pressed={isSelected}
                onClick={() => onSelectChar(c.id)}
                className={`rpg-roster-plate shrink-0 ${isSelected ? 'active' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <img
                    src={getCharacterPngPath(c.id)}
                    alt={c.name}
                    className="w-9 h-9 rounded-[2px] object-cover object-top border-2 border-[#8c9fae] bg-[#0a0f18] shrink-0"
                  />
                  <span className="truncate text-left uppercase">{shortName}</span>
                </div>
                <span className="shrink-0 text-[14px] font-bold text-[#ebd084] pl-1">
                  {tierBadge}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
