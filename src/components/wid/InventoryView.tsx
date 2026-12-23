import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Box,
  Check,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Upload,
  Zap,
} from 'lucide-react';
import {
  type InvSubTab,
  PAPERDOLL_SLOTS,
  type RosterCharacter,
  SHOP_CATEGORIES,
  WEAPONS_V4,
  getBarScale,
} from '../../data/widDatabase';
import {
  ARCHIVED_DRAFTS_10,
  ARMOR_GRADES_V58,
  DOUBLE_SPIRAL_QUALITIES,
  RANKED_ITEMS_V58,
  RANKED_WEAPONS_MAP,
  RANKED_WEAPONS_V58,
  type RankedWeaponItem,
  type SpiralQuality,
  WEAPON_FAIXA_LABELS,
  type WeaponFaixaId,
} from '../../data/widCatalogV58';
import {
  PSX_3D_RANKED_WEAPONS,
  PSX_3D_WEAPONS_MAP,
  type PsxWeaponFinishId,
  resolvePsx3DModelForWeapon,
} from '../../data/psxAssets';
import {
  type EnePhysiologyState,
  LIGHT_CONDUCTORS,
  type LightConductorId,
  computeEnePhysiologyEffects,
} from '../../game/enePhysiology';
import {
  type CharacterCarryLimits,
  type EquipmentLoadSummary,
} from '../../game/mechanicsV52';
import {
  type WeaponComparisonResult,
  compareWeaponsForCharacter,
} from '../../game/combat25d';
import {
  type ResolvedMediaEntry,
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
} from '../../game/mediaVault';
import { PsxWeaponViewer3D } from './PsxWeaponViewer3D';
import { WeaponCardThumbnail, WeaponShowcaseArt } from './WeaponShowcaseArt';
import {
  APORIA_GITHUB_WEAPONS_MAP,
  APORIA_GITHUB_WEAPONS_SPEC_MAP,
} from '../../data/aporiaGithubPack';

interface InventoryViewProps {
  activeCharacter: RosterCharacter;
  invSub: InvSubTab;
  onSelectInvSub: (sub: InvSubTab) => void;
  weaponId: string;
  onSelectWeapon: (id: string) => void;
  psxWeaponFinishId?: PsxWeaponFinishId;
  onSelectPsxWeaponFinish?: (id: PsxWeaponFinishId) => void;
  spiralQuality: SpiralQuality;
  onSelectSpiralQuality: (q: SpiralQuality) => void;
  enePhysiology: EnePhysiologyState;
  onUpdateEnePhysiology?: (patch: Partial<EnePhysiologyState>) => void;
  ownedShopItems: string[];
  equippedShopItems: string[];
  onToggleEquipShopItem: (itemId: string) => void;
  equipmentLoad: EquipmentLoadSummary;
  carryLimits: CharacterCarryLimits;
  collectedExplorationItems?: readonly string[];
  editMode?: boolean;
}

type WeaponListFilter = 'ALL' | 'PSX3D' | 'CHAINS' | WeaponFaixaId;

const ALL_INVENTORY_WEAPONS: readonly RankedWeaponItem[] = [
  ...PSX_3D_RANKED_WEAPONS,
  ...RANKED_WEAPONS_V58,
];

const ALL_SHOP_ITEMS = SHOP_CATEGORIES.flatMap((c) => c.items);

const INVENTORY_TABS: readonly { id: InvSubTab; label: string }[] = [
  { id: 'WEAPONS', label: 'ARMAS' },
  { id: 'ARMORS', label: 'ARMADURAS' },
  { id: 'RUNES', label: 'CONDUTORES' },
  { id: 'ITEMS', label: 'ITENS' },
  { id: 'BAG', label: 'BOLSA' },
];

function formatSignedDelta(value: number, suffix = '', decimals = 0): string {
  const rounded = decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);
  if (rounded === 0) return `0${suffix}`;
  return `${rounded > 0 ? '+' : ''}${decimals > 0 ? rounded.toFixed(decimals) : rounded}${suffix}`;
}

function deltaToneClass(value: number, lowerIsBetter = false): string {
  if (Math.abs(value) < 0.001) return 'text-[#b6c5d4]';
  const isGood = lowerIsBetter ? value < 0 : value > 0;
  return isGood ? 'text-[#7ef2a6]' : 'text-[#ff8f9c]';
}

function computeWeaponRadarMetrics(weapon: RankedWeaponItem, spiralFactor: number) {
  const clamp = (v: number) => Math.max(8, Math.min(100, Math.round(v)));
  const scaled = (raw: number) =>
    spiralFactor <= 0 ? 12 : clamp(raw * (0.45 + 0.55 * spiralFactor));

  const letalidade = scaled(30 + (weapon.adBonus + weapon.apBonus) * 2.1 + weapon.faixa * 8);
  const alcance = clamp(16 + Math.min(18, weapon.rangeBlocks) * 4.6);
  const tecnica = scaled(40 + weapon.faixa * 11 + (weapon.eneWeightKg > 0 ? 14 : 4));
  const controle = scaled(
    28 +
      (weapon.chainRank !== undefined ? 32 : 0) +
      (weapon.rangeBlocks >= 5 ? 18 : 6) +
      weapon.faixa * 5,
  );
  const furtividade = clamp(92 - weapon.weightKg * 5.2 - (weapon.eneWeightKg > 10 ? 12 : 0));
  const defesa = scaled(22 + weapon.weightKg * 4.4 + (weapon.rangeBlocks >= 3 ? 14 : 4));

  return [
    { label: 'LETALIDADE', val: letalidade },
    { label: 'ALCANCE', val: alcance },
    { label: 'TÉCNICA', val: tecnica },
    { label: 'CONTROLE', val: controle },
    { label: 'FURTIVIDADE', val: furtividade },
    { label: 'DEFESA', val: defesa },
  ];
}

function computeArmorRadarMetrics(grade: number, ar: number, mr: number, weight: number) {
  const clamp = (v: number) => Math.max(10, Math.min(100, Math.round(v)));
  return [
    { label: 'LETALIDADE', val: clamp(18 + grade * 9) },
    { label: 'ALCANCE', val: 25 },
    { label: 'TÉCNICA', val: clamp(32 + grade * 10) },
    { label: 'CONTROLE', val: clamp(30 + grade * 9) },
    { label: 'FURTIVIDADE', val: clamp(92 - weight * 1.4) },
    { label: 'DEFESA', val: clamp(24 + ar * 1.6 + mr * 1.1) },
  ];
}

function computeConductorRadarMetrics(transferPct: number, asMult: number, isHeavy: boolean) {
  const clamp = (v: number) => Math.max(10, Math.min(100, Math.round(v)));
  return [
    { label: 'LETALIDADE', val: isHeavy ? 32 : clamp(46 + transferPct * 0.7) },
    { label: 'ALCANCE', val: isHeavy ? 20 : clamp(48 + transferPct * 0.6) },
    { label: 'TÉCNICA', val: isHeavy ? 18 : clamp(52 + transferPct * 0.9) },
    { label: 'CONTROLE', val: isHeavy ? 22 : clamp(50 + transferPct * 0.85) },
    { label: 'FURTIVIDADE', val: isHeavy ? 24 : clamp(94 - Math.max(0, transferPct * 0.1)) },
    { label: 'DEFESA', val: isHeavy ? 72 : clamp(38 + (asMult - 1) * 280) },
  ];
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  activeCharacter,
  invSub,
  onSelectInvSub,
  weaponId,
  onSelectWeapon,
  psxWeaponFinishId,
  onSelectPsxWeaponFinish,
  spiralQuality,
  onSelectSpiralQuality,
  enePhysiology,
  onUpdateEnePhysiology,
  ownedShopItems,
  equippedShopItems,
  onToggleEquipShopItem,
  equipmentLoad,
  carryLimits,
  collectedExplorationItems = [],
  editMode = false,
}) => {
  const [weaponFilter, setWeaponFilter] = useState<WeaponListFilter>('ALL');
  const [weaponSearch, setWeaponSearch] = useState('');
  const [inspectedWeaponId, setInspectedWeaponId] = useState<string>(weaponId);
  const [localPsxFinishId, setLocalPsxFinishId] = useState<PsxWeaponFinishId>('oxidado');
  const [prefer3DWeaponShowcase, setPrefer3DWeaponShowcase] = useState<boolean>(true);
  const [selectedArmorGrade, setSelectedArmorGrade] = useState<number>(3);
  const [selectedConductorId, setSelectedConductorId] = useState<LightConductorId>(
    enePhysiology.conductor,
  );
  const [selectedItemTab, setSelectedItemTab] = useState<'RANKED' | 'DRAFTS'>('RANKED');
  const [selectedRankedItemId, setSelectedRankedItemId] = useState<string>(RANKED_ITEMS_V58[0].id);
  const [selectedDraftOrder, setSelectedDraftOrder] = useState<number>(1);
  const [customArtMap, setCustomArtMap] = useState<Record<string, ResolvedMediaEntry>>({});
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePsxFinishId = psxWeaponFinishId ?? localPsxFinishId;
  const handleSelectPsxFinish = (id: PsxWeaponFinishId) => {
    setLocalPsxFinishId(id);
    onSelectPsxWeaponFinish?.(id);
  };

  useEffect(() => {
    setInspectedWeaponId(weaponId);
  }, [weaponId]);

  useEffect(() => {
    setSelectedConductorId(enePhysiology.conductor);
  }, [enePhysiology.conductor]);

  const rankedWeapon = useMemo(
    () =>
      APORIA_GITHUB_WEAPONS_MAP[inspectedWeaponId] ??
      PSX_3D_WEAPONS_MAP[inspectedWeaponId] ??
      RANKED_WEAPONS_MAP[inspectedWeaponId] ??
      RANKED_WEAPONS_V58[0],
    [inspectedWeaponId],
  );
  const equippedRankedWeapon = useMemo(
    () =>
      APORIA_GITHUB_WEAPONS_MAP[weaponId] ??
      PSX_3D_WEAPONS_MAP[weaponId] ??
      RANKED_WEAPONS_MAP[weaponId] ??
      RANKED_WEAPONS_V58[0],
    [weaponId],
  );
  const activePsx3DModel = useMemo(
    () => APORIA_GITHUB_WEAPONS_SPEC_MAP[rankedWeapon.id] ?? resolvePsx3DModelForWeapon(rankedWeapon.id),
    [rankedWeapon.id],
  );
  const weapon = WEAPONS_V4[rankedWeapon.id] ?? rankedWeapon;
  const spiralMeta =
    DOUBLE_SPIRAL_QUALITIES.find((s) => s.id === spiralQuality) ?? DOUBLE_SPIRAL_QUALITIES[0];
  const spiralFactor = spiralMeta.multiplier;
  const phys = useMemo(
    () => computeEnePhysiologyEffects(enePhysiology, activeCharacter.id),
    [enePhysiology, activeCharacter.id],
  );

  const selectedArmor =
    ARMOR_GRADES_V58.find((a) => a.grade === selectedArmorGrade) ?? ARMOR_GRADES_V58[2];
  const selectedConductor =
    LIGHT_CONDUCTORS.find((c) => c.id === selectedConductorId) ?? LIGHT_CONDUCTORS[0];
  const selectedRankedItem =
    RANKED_ITEMS_V58.find((it) => it.id === selectedRankedItemId) ?? RANKED_ITEMS_V58[0];
  const selectedDraft =
    ARCHIVED_DRAFTS_10.find((d) => d.order === selectedDraftOrder) ?? ARCHIVED_DRAFTS_10[0];

  const weaponComparison: WeaponComparisonResult = useMemo(
    () =>
      compareWeaponsForCharacter({
        characterId: activeCharacter.id,
        currentWeaponId: weaponId,
        candidateWeaponId: rankedWeapon.id,
        spiralQuality,
        equippedShopItems,
        enePhysiology,
      }),
    [activeCharacter.id, weaponId, rankedWeapon.id, spiralQuality, equippedShopItems, enePhysiology],
  );

  const filteredWeapons = useMemo(() => {
    const q = weaponSearch.trim().toLowerCase();
    return ALL_INVENTORY_WEAPONS.filter((w) => {
      if (weaponFilter === 'PSX3D' && !PSX_3D_WEAPONS_MAP[w.id]) return false;
      if (weaponFilter === 'CHAINS' && w.chainRank === undefined) return false;
      if (typeof weaponFilter === 'number' && w.faixa !== weaponFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.owner.toLowerCase().includes(q) ||
        w.tier.toLowerCase().includes(q)
      );
    });
  }, [weaponFilter, weaponSearch]);

  const activeMediaKey =
    invSub === 'ARMORS'
      ? `inv:armor_${selectedArmor.grade}`
      : invSub === 'RUNES'
        ? `inv:conductor_${selectedConductor.id}`
        : invSub === 'ITEMS'
          ? selectedItemTab === 'RANKED'
            ? `inv:item_${selectedRankedItem.id}`
            : `inv:draft_${selectedDraft.order}`
          : `inv:weapon_${rankedWeapon.id}`;

  useEffect(() => {
    let cancelled = false;
    let loaded: Record<string, ResolvedMediaEntry> = {};
    loadScopedCustomMedia([activeMediaKey])
      .then((entries) => {
        if (cancelled) {
          revokeMediaEntries(entries);
          return;
        }
        loaded = entries;
        if (entries[activeMediaKey]) {
          setCustomArtMap((prev) => ({ ...prev, [activeMediaKey]: entries[activeMediaKey] }));
        }
      })
      .catch(() => {
        // IndexedDB unavailable in restricted environments
      });
    return () => {
      cancelled = true;
      revokeMediaEntries(loaded);
    };
  }, [activeMediaKey]);

  const customMedia = customArtMap[activeMediaKey];

  const handleUploadCustomArt = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    const isImage =
      file.type.startsWith('image/') || /\.(png|gif|webp|jpe?g)$/i.test(file.name);
    if (!isImage) {
      setUploadNotice('Envie .PNG, .GIF, .WEBP ou .JPG.');
      return;
    }
    try {
      const saved = await saveCustomMedia(activeMediaKey, file);
      setCustomArtMap((prev) => {
        if (prev[activeMediaKey]) URL.revokeObjectURL(prev[activeMediaKey].url);
        return { ...prev, [activeMediaKey]: saved };
      });
      setUploadNotice(`Arte "${file.name}" salva localmente.`);
    } catch {
      setUploadNotice('Erro ao salvar imagem no armazenamento local.');
    }
  };

  const handleResetCustomArt = async () => {
    await deleteCustomMedia(activeMediaKey);
    setCustomArtMap((prev) => {
      const copy = { ...prev };
      if (copy[activeMediaKey]) {
        URL.revokeObjectURL(copy[activeMediaKey].url);
        delete copy[activeMediaKey];
      }
      return copy;
    });
    setUploadNotice('Ilustração padrão restaurada.');
  };

  // Real Law 1 Mitigation Math for Left Window Load Summary (derived from Vigor/ENE + Equipment + ENE Physiology)
  const baseCharAr = Math.round(activeCharacter.stats.vigor * 0.08);
  const baseCharMr = Math.round(activeCharacter.stats.ene * 0.04);
  const totalAr = Math.max(0, baseCharAr + equipmentLoad.arBonus + phys.arBonus);
  const totalMr = Math.max(0, baseCharMr + equipmentLoad.mrBonus + phys.mrBonus);
  const arMitPct = ((totalAr / (totalAr + 50)) * 100).toFixed(1);
  const currentEneWeightKg = weaponComparison.current.eneWeightKg;
  const currentMsPct = Math.round(equipmentLoad.msMultiplier * phys.msMult * 100);

  // Hexagonal Vector Radar geometry
  const radarMetrics = useMemo(() => {
    if (invSub === 'ARMORS') {
      return computeArmorRadarMetrics(
        selectedArmor.grade,
        selectedArmor.arBonus,
        selectedArmor.mrBonus,
        selectedArmor.weightKg,
      );
    }
    if (invSub === 'RUNES') {
      return computeConductorRadarMetrics(
        selectedConductor.transferSpeedPct,
        selectedConductor.asMult,
        Boolean(selectedConductor.isHeavyGauntletPenalty),
      );
    }
    return computeWeaponRadarMetrics(rankedWeapon, spiralFactor);
  }, [invSub, selectedArmor, selectedConductor, rankedWeapon, spiralFactor]);

  const cx = 135;
  const cy = 112;
  const maxR = 72;
  const ringPolys = [0.33, 0.66, 1.0].map((frac) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      return `${(cx + Math.cos(angle) * maxR * frac).toFixed(1)},${(
        cy +
        Math.sin(angle) * maxR * frac
      ).toFixed(1)}`;
    }).join(' '),
  );

  const statPoints = radarMetrics.map((m, i) => {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const r = (m.val / 100) * maxR;
    return {
      ...m,
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      axisX: cx + Math.cos(angle) * maxR,
      axisY: cy + Math.sin(angle) * maxR,
      labelX: cx + Math.cos(angle) * (maxR + 24),
      labelY: cy + Math.sin(angle) * (maxR + 18),
    };
  });
  const statPoly = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const rangeMeters = rankedWeapon.rangeBlocks * 0.45;
  const worldUnits = rankedWeapon.rangeBlocks * 2.1;

  const isPhysicalAlert =
    equipmentLoad.loadLabel === 'Sobrepeso' ||
    equipmentLoad.totalWeightKg > carryLimits.maxPhysicalWeightKg * 0.78;
  const isEneAlert = currentEneWeightKg > carryLimits.maxEneWeightKg;

  return (
    <section
      data-testid="inventory-rpg-screen"
      className="rpg-screen-backdrop flex-1 min-h-0 h-full grid grid-cols-1 lg:grid-cols-[3fr_4fr_3fr] gap-3 p-3 overflow-hidden"
    >
      {/* =================================================================== */}
      {/* JANELA ESQUERDA (30%): CATEGORIAS, CARGA & LISTA DE EQUIPAMENTOS    */}
      {/* =================================================================== */}
      <div className="rpg-window p-3 flex flex-col min-h-0 gap-2.5 overflow-hidden">
        {/* 5 Abas Biseladas Prateadas Limpas (SEM hexágonos, SEM "RUNAS", SEM cortes) */}
        <div
          data-testid="inventory-category-tabs"
          className="space-y-1.5 pb-2 border-b border-[#8c9fae]/40 shrink-0"
        >
          <div className="grid grid-cols-3 gap-1.5">
            {INVENTORY_TABS.slice(0, 3).map((tab) => {
              const isActive = invSub === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`inv-tab-${tab.id.toLowerCase()}`}
                  onClick={() => onSelectInvSub(tab.id)}
                  className={`rpg-nav-btn px-2 py-1.5 text-[14px] text-center whitespace-nowrap cursor-pointer ${
                    isActive ? 'active' : ''
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {INVENTORY_TABS.slice(3).map((tab) => {
              const isActive = invSub === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`inv-tab-${tab.id.toLowerCase()}`}
                  onClick={() => onSelectInvSub(tab.id)}
                  className={`rpg-nav-btn px-2 py-1.5 text-[14px] text-center whitespace-nowrap cursor-pointer ${
                    isActive ? 'active' : ''
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Resumo Real de Carga em 4 Linhas Tabulares Limpas (SEM 4 caixinhas) */}
        <div className="shrink-0 pb-2 border-b border-[#8c9fae]/40">
          <div className="flex items-center justify-between mb-1">
            <span className="rpg-label text-[14px] uppercase">
              Carga — {activeCharacter.name}
            </span>
            <span className="text-[14px] font-bold text-[#9fb2c5] [text-shadow:2px_2px_0px_#000]">
              {equipmentLoad.loadLabel}
            </span>
          </div>
          <div className="rpg-stat-row">
            <span className="rpg-label">Peso Físico Atual / Máx.</span>
            <span className={`rpg-value ${isPhysicalAlert ? '!text-[#ff8f9c]' : ''}`}>
              {equipmentLoad.totalWeightKg.toFixed(1)} / {carryLimits.maxPhysicalWeightKg} kg
            </span>
          </div>
          <div className="rpg-stat-row">
            <span className="rpg-label">Carga em ENE</span>
            <span className={`rpg-value ${isEneAlert ? '!text-[#ff8f9c]' : '!text-[#7ee8fa]'}`}>
              {currentEneWeightKg} / {carryLimits.maxEneWeightKg} kg ENE
            </span>
          </div>
          <div className="rpg-stat-row">
            <span className="rpg-label">Mobilidade (MS)</span>
            <span className={`rpg-value ${currentMsPct < 100 ? '!text-[#fbbf24]' : '!text-[#7ef2a6]'}`}>
              {currentMsPct}%
            </span>
          </div>
          <div className="rpg-stat-row">
            <span className="rpg-label">Mitigação (AR / MR)</span>
            <span className="rpg-value">
              AR {totalAr} ({arMitPct}%) • MR {totalMr}
            </span>
          </div>
        </div>

        {/* Filtros Compactos por Categoria */}
        {invSub === 'WEAPONS' ? (
          <div className="shrink-0 space-y-1.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#ebd084] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={weaponSearch}
                onChange={(e) => setWeaponSearch(e.target.value)}
                placeholder="Buscar entre 39 armas e correntes..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#0d141f] border-2 border-[#8c9fae] text-[14px] font-semibold text-white placeholder-[#7f93a8] focus:outline-none focus:border-[#ebd084]"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'ALL', label: `Todas (${ALL_INVENTORY_WEAPONS.length})` },
                  { id: 'PSX3D', label: `3D PSX (${PSX_3D_RANKED_WEAPONS.length})` },
                  { id: 'CHAINS', label: 'Correntes' },
                  { id: 1, label: 'F1' },
                  { id: 2, label: 'F2' },
                  { id: 3, label: 'F3' },
                  { id: 4, label: 'F4' },
                ] as { id: WeaponListFilter; label: string }[]
              ).map((f) => (
                <button
                  key={String(f.id)}
                  type="button"
                  data-testid={`weapon-filter-${String(f.id)}`}
                  onClick={() => setWeaponFilter(f.id)}
                  className={`rpg-btn px-2 py-0.5 text-[14px] cursor-pointer ${
                    weaponFilter === f.id ? 'active' : ''
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        ) : invSub === 'ITEMS' ? (
          <div className="shrink-0 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedItemTab('RANKED')}
              className={`rpg-btn py-1.5 text-[14px] cursor-pointer ${
                selectedItemTab === 'RANKED' ? 'active' : ''
              }`}
            >
              12 Relíquias
            </button>
            <button
              type="button"
              onClick={() => setSelectedItemTab('DRAFTS')}
              className={`rpg-btn py-1.5 text-[14px] cursor-pointer ${
                selectedItemTab === 'DRAFTS' ? 'active' : ''
              }`}
            >
              10 Rascunhos
            </button>
          </div>
        ) : null}

        {/* Lista Rolável Direta de Peças da Categoria Ativa */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
          {invSub === 'WEAPONS' ? (
            filteredWeapons.map((w) => {
              const isInspected = w.id === rankedWeapon.id;
              const isEquipped = w.id === weaponId;
              const isPsx3D = Boolean(PSX_3D_WEAPONS_MAP[w.id]);
              return (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`weapon-row-${w.id}`}
                  onClick={() => setInspectedWeaponId(w.id)}
                  onDoubleClick={() => onSelectWeapon(w.id)}
                  className={`rpg-roster-plate w-full px-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer ${
                    isInspected ? 'active' : ''
                  }`}
                >
                  <WeaponCardThumbnail weapon={w} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                      {w.name}
                    </div>
                    <div className="text-[14px] font-semibold text-[#b8c7d8] truncate [text-shadow:1px_1px_0px_#000]">
                      {isPsx3D ? 'MODELO 3D' : `#${w.rank}º`} • {w.weightKg}kg • {w.rangeBlocks}B
                      {isEquipped ? ' • EQUIPADA' : ''}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[14px] font-bold tabular-nums [text-shadow:2px_2px_0px_#000] ${
                      isPsx3D ? 'text-[#7ee8fa]' : 'text-[#ebd084]'
                    }`}
                  >
                    {isPsx3D ? '[3D]' : `[${w.tier}]`}
                  </span>
                </button>
              );
            })
          ) : invSub === 'ARMORS' ? (
            ARMOR_GRADES_V58.map((armor) => {
              const isSelected = armor.grade === selectedArmor.grade;
              return (
                <button
                  key={armor.grade}
                  type="button"
                  data-testid={`armor-row-${armor.grade}`}
                  onClick={() => setSelectedArmorGrade(armor.grade)}
                  className={`rpg-roster-plate w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                    isSelected ? 'active' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                      {armor.name}
                    </div>
                    <div className="text-[14px] font-semibold text-[#b8c7d8] tabular-nums [text-shadow:1px_1px_0px_#000]">
                      +{armor.arBonus} AR • +{armor.mrBonus} MR • {armor.weightKg} kg
                    </div>
                  </div>
                  <span className="shrink-0 text-[15px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                    [G{armor.grade}]
                  </span>
                </button>
              );
            })
          ) : invSub === 'RUNES' ? (
            /* ABA CONDUTORES (Anéis, Pulseiras e Luvas Finas + Slots Anatômicos) */
            <div className="space-y-2">
              <div className="text-[14px] font-bold text-[#ebd084] uppercase px-1 [text-shadow:2px_2px_0px_#000]">
                Condutores Leves de ENE ({LIGHT_CONDUCTORS.length})
              </div>
              {LIGHT_CONDUCTORS.map((cond) => {
                const isInspected = cond.id === selectedConductor.id;
                const isEquipped = cond.id === enePhysiology.conductor;
                return (
                  <button
                    key={cond.id}
                    type="button"
                    data-testid={`conductor-row-${cond.id}`}
                    onClick={() => {
                      setSelectedConductorId(cond.id);
                      onUpdateEnePhysiology?.({ conductor: cond.id });
                    }}
                    className={`rpg-roster-plate w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isInspected ? 'active' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                        {cond.label}
                      </div>
                      <div className="text-[14px] font-semibold text-[#b8c7d8] tabular-nums [text-shadow:1px_1px_0px_#000]">
                        Transf. {cond.transferSpeedPct >= 0 ? `+${cond.transferSpeedPct}%` : `${cond.transferSpeedPct}%`} • {cond.weightKg} kg
                        {isEquipped ? ' • ATIVO' : ''}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[14px] font-bold [text-shadow:2px_2px_0px_#000] ${
                        cond.isHeavyGauntletPenalty ? 'text-[#ff8f9c]' : 'text-[#ebd084]'
                      }`}
                    >
                      {cond.isHeavyGauntletPenalty ? '[PENAL.]' : isEquipped ? '[EQ]' : '[LEVE]'}
                    </span>
                  </button>
                );
              })}

              <div className="pt-2 border-t border-[#8c9fae]/40">
                <div className="text-[14px] font-bold text-[#ebd084] uppercase px-1 mb-1 [text-shadow:2px_2px_0px_#000]">
                  Slots Anatômicos do Personagem
                </div>
                {PAPERDOLL_SLOTS.map((slot) => (
                  <div key={slot.slot} className="rpg-stat-row px-1">
                    <span className="rpg-label text-[14px]">{slot.slot}</span>
                    <span className="rpg-value text-[14px] truncate max-w-[58%] text-right">
                      {slot.item}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : invSub === 'ITEMS' ? (
            selectedItemTab === 'RANKED' ? (
              RANKED_ITEMS_V58.map((it) => {
                const isSelected = it.id === selectedRankedItem.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    data-testid={`ranked-item-row-${it.id}`}
                    onClick={() => setSelectedRankedItemId(it.id)}
                    className={`rpg-roster-plate w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isSelected ? 'active' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                        {it.name}
                      </div>
                      <div className="text-[14px] font-semibold text-[#b8c7d8] tabular-nums [text-shadow:1px_1px_0px_#000]">
                        #{it.rank}º • {it.weightKg} kg • {it.costGold} Ouro
                      </div>
                    </div>
                    <span className="shrink-0 text-[15px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                      [{it.tier}]
                    </span>
                  </button>
                );
              })
            ) : (
              ARCHIVED_DRAFTS_10.map((d) => {
                const isSelected = d.order === selectedDraft.order;
                return (
                  <button
                    key={d.order}
                    type="button"
                    data-testid={`draft-row-${d.order}`}
                    onClick={() => setSelectedDraftOrder(d.order)}
                    className={`rpg-roster-plate w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isSelected ? 'active' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                        {d.name}
                      </div>
                      <div className="text-[14px] font-semibold text-[#b8c7d8] [text-shadow:1px_1px_0px_#000]">
                        Rascunho #{String(d.order).padStart(2, '0')}
                      </div>
                    </div>
                    <span className="shrink-0 text-[15px] font-bold text-[#ebd084] tabular-nums [text-shadow:2px_2px_0px_#000]">
                      {d.costGold}g
                    </span>
                  </button>
                );
              })
            )
          ) : (
            /* ABA BOLSA: Equipamento ativo + Itens comprados + Relíquias de exploração */
            <div className="space-y-2.5">
              <div>
                <div className="text-[14px] font-bold text-[#ebd084] uppercase px-1 mb-1 [text-shadow:2px_2px_0px_#000]">
                  Equipada em Combate
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedWeaponId(equippedRankedWeapon.id)}
                  className="rpg-roster-plate active w-full px-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <WeaponCardThumbnail weapon={equippedRankedWeapon} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                      {equippedRankedWeapon.name}
                    </div>
                    <div className="text-[14px] font-semibold text-[#cde7ff] [text-shadow:1px_1px_0px_#000]">
                      {equippedRankedWeapon.weightKg} kg • {equippedRankedWeapon.rangeBlocks} Blocos
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                    [{equippedRankedWeapon.tier}]
                  </span>
                </button>
              </div>

              <div>
                <div className="text-[14px] font-bold text-[#ebd084] uppercase px-1 mb-1 [text-shadow:2px_2px_0px_#000]">
                  Itens Adquiridos ({ownedShopItems.length})
                </div>
                {ownedShopItems.length === 0 ? (
                  <p className="text-[14px] font-semibold text-[#a9bacb] px-1 [text-shadow:1px_1px_0px_#000]">
                    Nenhum item comprado no Mercador ainda. Visite a aba MERCADOR para adquirir armaduras e equipamentos.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {ALL_SHOP_ITEMS.filter((s) => ownedShopItems.includes(s.name)).map((item) => {
                      const isEq = equippedShopItems.includes(item.name);
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => onToggleEquipShopItem(item.name)}
                          className={`rpg-roster-plate w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                            isEq ? 'active' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                              {item.name}
                            </div>
                            <div className="text-[14px] font-semibold text-[#b8c7d8] truncate [text-shadow:1px_1px_0px_#000]">
                              {item.tip}
                            </div>
                          </div>
                          <span className="shrink-0 text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                            {isEq ? '[EQUIPADO]' : '[GUARDADO]'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {collectedExplorationItems.length > 0 ? (
                <div>
                  <div className="text-[14px] font-bold text-[#ebd084] uppercase px-1 mb-1 [text-shadow:2px_2px_0px_#000]">
                    Relíquias de Exploração ({collectedExplorationItems.length})
                  </div>
                  <div className="space-y-1.5">
                    {collectedExplorationItems.map((relName) => (
                      <div
                        key={relName}
                        className="rpg-roster-plate px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                            {relName}
                          </div>
                          <div className="text-[14px] font-semibold text-[#b8c7d8] truncate [text-shadow:1px_1px_0px_#000]">
                            Coletado em Exploração
                          </div>
                        </div>
                        <span className="shrink-0 text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                          [ITEM]
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* JANELA CENTRAL (40%): PALCO DE EXIBIÇÃO & RADAR TÁTICO              */}
      {/* =================================================================== */}
      <div className="rpg-window p-3 flex flex-col min-h-0 gap-3 overflow-hidden">
        {/* Cabeçalho do Palco + Botão Discreto [Subir Arte .PNG/.GIF] */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/40 shrink-0">
          <div className="min-w-0">
            <span className="rpg-label text-[14px] uppercase block">
              {invSub === 'ARMORS'
                ? `Armadura • Grau ${selectedArmor.grade} de 6`
                : invSub === 'RUNES'
                  ? `Condutor de ENE • ${selectedConductor.category}`
                  : invSub === 'ITEMS'
                    ? selectedItemTab === 'RANKED'
                      ? `Relíquia Canônica • #${selectedRankedItem.rank}º`
                      : `Arquivo Histórico • #${String(selectedDraft.order).padStart(2, '0')}`
                    : `Palco de Exibição • ${WEAPON_FAIXA_LABELS[rankedWeapon.faixa].short}`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activePsx3DModel && (invSub === 'WEAPONS' || invSub === 'BAG') && !customMedia ? (
              <button
                type="button"
                data-testid="toggle-weapon-3d-2d-btn"
                onClick={() => setPrefer3DWeaponShowcase((v) => !v)}
                className={`rpg-nav-btn px-2.5 py-1 text-[14px] inline-flex items-center gap-1.5 cursor-pointer ${
                  prefer3DWeaponShowcase ? 'active' : ''
                }`}
              >
                <Box className="w-3.5 h-3.5 text-[#ebd084]" />
                {prefer3DWeaponShowcase ? '3D Ativo' : 'Ver 3D'}
              </button>
            ) : null}
            {editMode ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/gif,image/webp,image/jpeg"
                  onChange={handleUploadCustomArt}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rpg-btn px-2.5 py-1 text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#ebd084]" />
                  Subir Arte .PNG/.GIF
                </button>
                {customMedia ? (
                  <button
                    type="button"
                    onClick={handleResetCustomArt}
                    title="Restaurar ilustração padrão"
                    className="rpg-btn px-2 py-1 text-[14px] inline-flex items-center cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#ebd084]" />
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>

        {/* Metade Superior: Arte / Modelo 3D PSX em Destaque + Barra da Lei da Espiral Dupla */}
        <div className="flex flex-col gap-2 flex-[1.08] min-h-0">
          <div className="relative flex-1 min-h-[210px] border-2 border-[#8c9fae] bg-[#0b111b] shadow-[inset_1px_1px_0px_#c5d4e0,inset_-1px_-1px_0px_#3a4654] overflow-hidden">
            {customMedia ? (
              <div className="w-full h-full flex items-center justify-center p-4 bg-gradient-to-b from-[#162030] to-[#0a0f18]">
                <img
                  src={customMedia.url}
                  alt={customMedia.fileName}
                  className="max-w-full max-h-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.85)]"
                />
              </div>
            ) : invSub === 'ARMORS' ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#172334] to-[#0b1018]">
                <Shield className="w-16 h-16 text-[#ebd084] drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] mb-3" />
                <div className="rpg-title text-[22px]">{selectedArmor.name}</div>
                <div className="text-[15px] font-bold text-[#c7d4e2] mt-1 tabular-nums [text-shadow:2px_2px_0px_#000]">
                  Grau {selectedArmor.grade} • +{selectedArmor.arBonus} AR • +{selectedArmor.mrBonus} MR • {selectedArmor.weightKg} kg
                </div>
              </div>
            ) : invSub === 'RUNES' ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#172334] to-[#0b1018]">
                <Zap
                  className={`w-16 h-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] mb-3 ${
                    selectedConductor.isHeavyGauntletPenalty ? 'text-[#ff8f9c]' : 'text-[#7ee8fa]'
                  }`}
                />
                <div className="rpg-title text-[22px]">{selectedConductor.label}</div>
                <div className="text-[15px] font-bold text-[#c7d4e2] mt-1 tabular-nums [text-shadow:2px_2px_0px_#000]">
                  Velocidade de Transferência ENE:{' '}
                  {selectedConductor.transferSpeedPct >= 0
                    ? `+${selectedConductor.transferSpeedPct}%`
                    : `${selectedConductor.transferSpeedPct}%`}{' '}
                  • Peso {selectedConductor.weightKg} kg
                </div>
              </div>
            ) : invSub === 'ITEMS' ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#172334] to-[#0b1018]">
                <Sparkles className="w-16 h-16 text-[#ebd084] drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] mb-3" />
                <div className="rpg-title text-[22px]">
                  {selectedItemTab === 'RANKED' ? selectedRankedItem.name : selectedDraft.name}
                </div>
                <div className="text-[15px] font-bold text-[#c7d4e2] mt-1 tabular-nums [text-shadow:2px_2px_0px_#000]">
                  {selectedItemTab === 'RANKED'
                    ? `Tier [${selectedRankedItem.tier}] • ${selectedRankedItem.weightKg} kg • ${selectedRankedItem.costGold} Ouro`
                    : `Rascunho #${String(selectedDraft.order).padStart(2, '0')} • ${selectedDraft.costGold} Ouro`}
                </div>
              </div>
            ) : activePsx3DModel && prefer3DWeaponShowcase ? (
              <PsxWeaponViewer3D
                key={activePsx3DModel.weaponId}
                modelSpec={activePsx3DModel}
                weaponName={rankedWeapon.name}
                finishId={activePsxFinishId}
                onSelectFinish={handleSelectPsxFinish}
              />
            ) : (
              <WeaponShowcaseArt weapon={rankedWeapon} spiralMultiplier={spiralFactor} />
            )}

            {uploadNotice ? (
              <div className="absolute top-2 right-2 z-20 bg-[#121a26]/95 border border-[#ebd084] px-2.5 py-1 text-[14px] font-bold text-[#ebd084] [text-shadow:1px_1px_0px_#000]">
                {uploadNotice}
              </div>
            ) : null}
          </div>

          {/* Barra Seletora Interativa: Lei da Espiral Dupla */}
          <div className="shrink-0">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'original', label: 'Original: 100% Poder' },
                  { id: 'replica_1', label: '1ª Réplica: 10%' },
                  { id: 'replica_2', label: '2ª Réplica: 0%' },
                ] as const
              ).map((sq) => (
                <button
                  key={sq.id}
                  type="button"
                  data-testid={`spiral-btn-${sq.id}`}
                  onClick={() => onSelectSpiralQuality(sq.id)}
                  className={`rpg-nav-btn py-1.5 px-2 text-[14px] text-center cursor-pointer ${
                    spiralQuality === sq.id ? 'active' : ''
                  }`}
                >
                  {sq.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Metade Inferior: Radar Hexagonal Vetorial + Tabela Limpa de Espaçamento & Delta (ZERO boneco palito) */}
        <div className="flex-1 min-h-0 pt-2 border-t border-[#8c9fae]/40 grid grid-cols-1 xl:grid-cols-[1.05fr_1fr] gap-3 items-center overflow-y-auto">
          {/* Radar Hexagonal Vetorial Limpo */}
          <div className="flex flex-col items-center justify-center min-w-0">
            <svg
              viewBox="0 0 270 226"
              className="w-full max-w-[260px] h-auto select-none"
              aria-label="Radar Hexagonal de Atributos da Arma"
            >
              <defs>
                <radialGradient id="rpgRadarFill" cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#7ee8fa" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#254473" stopOpacity="0.28" />
                </radialGradient>
              </defs>
              {ringPolys.map((pts, idx) => (
                <polygon
                  key={idx}
                  points={pts}
                  fill={idx === 2 ? 'rgba(14, 22, 34, 0.72)' : 'none'}
                  stroke="#8c9fae"
                  strokeWidth={idx === 2 ? '1.5' : '0.9'}
                  opacity={idx === 2 ? '0.8' : '0.45'}
                />
              ))}
              {statPoints.map((pt) => (
                <line
                  key={`ax-${pt.label}`}
                  x1={cx}
                  y1={cy}
                  x2={pt.axisX.toFixed(1)}
                  y2={pt.axisY.toFixed(1)}
                  stroke="#8c9fae"
                  strokeWidth="0.9"
                  opacity="0.45"
                />
              ))}
              <polygon
                points={statPoly}
                fill="url(#rpgRadarFill)"
                stroke="#7ee8fa"
                strokeWidth="2.2"
              />
              <circle cx={cx} cy={cy} r="3" fill="#ebd084" />
              {statPoints.map((pt) => (
                <g key={pt.label}>
                  <circle cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r="3.4" fill="#ebd084" stroke="#000" strokeWidth="1" />
                  <text
                    x={pt.labelX.toFixed(1)}
                    y={(pt.labelY - 2).toFixed(1)}
                    textAnchor="middle"
                    fill="#ebd084"
                    fontFamily="Chakra Petch, sans-serif"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    {pt.label}
                  </text>
                  <text
                    x={pt.labelX.toFixed(1)}
                    y={(pt.labelY + 9).toFixed(1)}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontFamily="Chakra Petch, sans-serif"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {pt.val}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Coluna Tabular Limpa de Espaçamento Físico Real & Comparador */}
          <div data-testid="weapon-comparator-panel" className="flex flex-col justify-center min-w-0">
            <div className="rpg-label text-[14px] uppercase mb-1">
              Espaçamento Físico &amp; Comparação
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">Alcance Real</span>
              <span className="rpg-value">
                {rankedWeapon.rangeBlocks.toFixed(1)}B ({rangeMeters.toFixed(1)}m)
              </span>
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">Escala 3D (1,91m)</span>
              <span className="rpg-value">{worldUnits.toFixed(1)}u</span>
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">AD / Delta</span>
              <span className="rpg-value">
                {weaponComparison.candidate.ad}{' '}
                <span className={deltaToneClass(weaponComparison.deltaAd)}>
                  ({formatSignedDelta(weaponComparison.deltaAd)})
                </span>
              </span>
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">AP / Delta</span>
              <span className="rpg-value">
                {weaponComparison.candidate.ap}{' '}
                <span className={deltaToneClass(weaponComparison.deltaAp)}>
                  ({formatSignedDelta(weaponComparison.deltaAp)})
                </span>
              </span>
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">Peso / ENE</span>
              <span className="rpg-value">
                {weaponComparison.candidate.physicalWeightKg.toFixed(1)}kg •{' '}
                {weaponComparison.candidate.eneWeightKg} ENE
              </span>
            </div>
            <div className="rpg-stat-row">
              <span className="rpg-label">MS / Veloc. (AS)</span>
              <span className="rpg-value">
                {weaponComparison.candidate.msPct}% • {weaponComparison.candidate.as.toFixed(2)}/s
              </span>
            </div>

            {weaponComparison.causesPhysicalOverload || weaponComparison.causesEneOverload ? (
              <div
                data-testid="weapon-overload-alert"
                className="mt-2 px-2.5 py-1.5 bg-[#3b121b] border border-[#ff8f9c] text-[14px] font-bold text-[#ffd6dc] flex items-start gap-2 [text-shadow:1px_1px_0px_#000]"
              >
                <AlertTriangle className="w-4 h-4 text-[#ebd084] shrink-0 mt-0.5" />
                <span>
                  {weaponComparison.causesEneOverload
                    ? `Sobrecarga ENE (${weaponComparison.candidate.eneWeightKg}/${carryLimits.maxEneWeightKg}): -38% AS.`
                    : `Sobrepeso físico (${weaponComparison.candidate.physicalWeightKg.toFixed(1)} kg): MS cai para ${weaponComparison.candidate.msPct}%.`}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* JANELA DIREITA (30%): ESPECIFICAÇÕES TÉCNICAS & CRÔNICA (ZERO CREME) */}
      {/* =================================================================== */}
      <aside
        data-testid={
          invSub === 'ARMORS'
            ? 'armor-inspector'
            : invSub === 'RUNES'
              ? 'conductor-inspector'
              : invSub === 'ITEMS'
                ? selectedItemTab === 'RANKED'
                  ? 'ranked-item-inspector'
                  : 'archived-draft-inspector'
                : 'weapon-inspector'
        }
        className="rpg-window p-3.5 flex flex-col min-h-0 overflow-y-auto gap-3"
      >
        {invSub === 'ARMORS' ? (
          <>
            <div className="pb-2.5 border-b border-[#8c9fae]/45">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rpg-label text-[14px] uppercase block">
                    Armadura • Grau {selectedArmor.grade} de 6
                  </span>
                  <h3 className="rpg-title text-[22px] leading-tight mt-0.5">
                    {selectedArmor.name}
                  </h3>
                </div>
                <span className="text-[18px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000] shrink-0">
                  [G{selectedArmor.grade}]
                </span>
              </div>
            </div>

            <div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Peso Real</span>
                <span className="rpg-value">{selectedArmor.weightKg} kg</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Armadura / Res. Mág.</span>
                <span className="rpg-value">
                  +{selectedArmor.arBonus} AR / +{selectedArmor.mrBonus} MR
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Bônus Impacto AD</span>
                <span className="rpg-value">+{selectedArmor.adBonus} AD</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Modificador de Ruído</span>
                <span className="rpg-value">
                  {selectedArmor.noiseModBlocks >= 0
                    ? `+${selectedArmor.noiseModBlocks} Blocos`
                    : `${selectedArmor.noiseModBlocks} Blocos`}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Lei Física do Grau {selectedArmor.grade}
              </span>
              <p className="rpg-text text-[15px]">{selectedArmor.specialRule}</p>
            </div>

            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Crônica &amp; Manufatura
              </span>
              <p className="rpg-text text-[15px]">{selectedArmor.desc}</p>
            </div>
          </>
        ) : invSub === 'RUNES' ? (
          <>
            <div className="pb-2.5 border-b border-[#8c9fae]/45 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rpg-label text-[14px] uppercase block">
                    {selectedConductor.category}
                  </span>
                  <h3 className="rpg-title text-[22px] leading-tight mt-0.5">
                    {selectedConductor.label}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                data-testid="equip-conductor-btn"
                onClick={() => onUpdateEnePhysiology?.({ conductor: selectedConductor.id })}
                className={`rpg-nav-btn w-full py-2 text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer ${
                  enePhysiology.conductor === selectedConductor.id ? 'active' : ''
                }`}
              >
                {enePhysiology.conductor === selectedConductor.id ? (
                  <>
                    <Check className="w-4 h-4 text-[#ebd084]" />
                    CONDUTOR EQUIPADO
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 text-[#ebd084]" />
                    EQUIPAR CONDUTOR
                  </>
                )}
              </button>
            </div>

            <div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Transferência de ENE</span>
                <span
                  className={`rpg-value ${
                    selectedConductor.isHeavyGauntletPenalty ? '!text-[#ff8f9c]' : '!text-[#7ee8fa]'
                  }`}
                >
                  {selectedConductor.transferSpeedPct >= 0
                    ? `+${selectedConductor.transferSpeedPct}%`
                    : `${selectedConductor.transferSpeedPct}%`}
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Velocidade de Ataque (AS)</span>
                <span className="rpg-value">{Math.round(selectedConductor.asMult * 100)}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Peso Real</span>
                <span className="rpg-value">{selectedConductor.weightKg} kg</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Transf. Corporal Total</span>
                <span className="rpg-value">{phys.eneTransferSpeedPct}%</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Regra Fisiológica dos Condutores
              </span>
              <p className="rpg-text text-[15px]">{selectedConductor.summary}</p>
              <p className="rpg-text text-[15px] mt-2 text-[#c8d6e5]">
                Anéis, pulseiras e luvas de tecido ou couro fino aceleram a passagem de ENE entre os 5 dedos nervosos e os pulsos sem travar as articulações. Manoplas metálicas grossas bloqueiam o circuito nervoso.
              </p>
            </div>
          </>
        ) : invSub === 'ITEMS' ? (
          selectedItemTab === 'RANKED' ? (
            <>
              <div className="pb-2.5 border-b border-[#8c9fae]/45">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rpg-label text-[14px] uppercase block">
                      Relíquia • #{selectedRankedItem.rank}º de 12
                    </span>
                    <h3 className="rpg-title text-[22px] leading-tight mt-0.5">
                      {selectedRankedItem.name}
                    </h3>
                  </div>
                  <span className="text-[18px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000] shrink-0">
                    [{selectedRankedItem.tier}]
                  </span>
                </div>
              </div>

              <div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Lei da Espiral</span>
                  <span className="rpg-value">
                    {selectedRankedItem.spiralQuality === 'replica_1'
                      ? '1ª Réplica (10%)'
                      : 'Original (100%)'}
                  </span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Peso Real</span>
                  <span className="rpg-value">{selectedRankedItem.weightKg} kg</span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Valor de Mercado</span>
                  <span className="rpg-value">{selectedRankedItem.costGold} Ouro</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#8c9fae]/40">
                <span className="rpg-label text-[14px] uppercase block mb-1">
                  Descrição &amp; Mecânica Canônica
                </span>
                <p className="rpg-text text-[15px]">{selectedRankedItem.desc}</p>
              </div>
            </>
          ) : (
            <>
              <div className="pb-2.5 border-b border-[#8c9fae]/45">
                <span className="rpg-label text-[14px] uppercase block">
                  Arquivo Histórico • Rascunho #{String(selectedDraft.order).padStart(2, '0')}
                </span>
                <h3 className="rpg-title text-[22px] leading-tight mt-0.5">
                  {selectedDraft.name}
                </h3>
              </div>

              <div className="rpg-stat-row">
                <span className="rpg-label">Custo Estimado</span>
                <span className="rpg-value">{selectedDraft.costGold} Ouro</span>
              </div>

              <div className="pt-2 border-t border-[#8c9fae]/40">
                <span className="rpg-label text-[14px] uppercase block mb-1">
                  Conceito Registrado
                </span>
                <p className="rpg-text text-[15px]">{selectedDraft.concept}</p>
              </div>
            </>
          )
        ) : (
          /* ESPECIFICAÇÕES TÉCNICAS & CRÔNICA DA ARMA (ARMAS / BOLSA) */
          <>
            <div className="pb-2.5 border-b border-[#8c9fae]/45 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="rpg-label text-[14px] uppercase block">
                    Tier [{weapon.tier}] • {weapon.owner}
                  </span>
                  <h3 className="rpg-title text-[22px] leading-tight mt-0.5">
                    {weapon.name}
                  </h3>
                </div>
                <Swords className="w-5 h-5 text-[#ebd084] shrink-0 mt-1" />
              </div>

              {weaponComparison.isSameWeapon ? (
                <div className="rpg-nav-btn active w-full py-2 text-[15px] inline-flex items-center justify-center gap-2">
                  <Check className="w-4 h-4 text-[#ebd084]" />
                  EQUIPADA EM {activeCharacter.name.toUpperCase()}
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="equip-inspected-weapon-btn"
                  onClick={() => onSelectWeapon(rankedWeapon.id)}
                  className="rpg-nav-btn w-full py-2 text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[#ebd084]"
                >
                  <Backpack className="w-4 h-4 text-[#ebd084]" />
                  EQUIPAR ARMA
                </button>
              )}
            </div>

            {/* Especificações Técnicas em Linhas Tabulares Limpas (SEM caixinhas) */}
            <div>
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Especificações Técnicas
              </span>
              <div className="rpg-stat-row">
                <span className="rpg-label">Dano Base (AD / AP)</span>
                <span className="rpg-value">
                  +{Math.round(rankedWeapon.adBonus * spiralFactor)} AD • +
                  {Math.round(rankedWeapon.apBonus * spiralFactor)} AP
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Alcance Real</span>
                <span className="rpg-value">
                  {rankedWeapon.rangeBlocks.toFixed(1)} Blocos ({rangeMeters.toFixed(1)}m)
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Peso Real / ENE</span>
                <span className="rpg-value">
                  {rankedWeapon.weightKg} kg • {rankedWeapon.eneWeightKg} kg ENE
                </span>
              </div>
              {weapon.fixed.map((f) => (
                <div key={f.k} className="rpg-stat-row">
                  <span className="rpg-label">{f.k}</span>
                  <span className="rpg-value text-right max-w-[60%]">{f.v}</span>
                </div>
              ))}
            </div>

            {/* Barras de Escala de Maestria (100 -> 200 -> 400 -> 600 -> 900+ pts) */}
            <div className="pt-2 border-t border-[#8c9fae]/40 space-y-2">
              <span className="rpg-label text-[14px] uppercase block">
                Escala de Maestria ({spiralMeta.shortLabel})
              </span>
              {weapon.bars.map((b) => {
                const scaledP = Math.round(b.p * spiralFactor);
                const s = getBarScale(scaledP);
                const pct = Math.min(100, Math.max(2, (scaledP / 980) * 100));
                return (
                  <div key={b.n} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[14px] font-bold [text-shadow:2px_2px_0px_#000]">
                      <span className="text-white truncate">{b.n}</span>
                      <span className="text-[#ebd084] tabular-nums shrink-0">
                        {scaledP} pts [{s.label}]
                      </span>
                    </div>
                    <div className="rpg-bar-track">
                      <div className="rpg-bar-hp" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Descrição Literária e Mecânicas Canônicas (Plus Jakarta Sans Semi-Bold Branca, SEM Times New Roman) */}
            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1.5">
                Crônica &amp; Mecânica Exclusiva
              </span>
              <p className="rpg-text text-[15px] leading-relaxed">{weapon.desc}</p>
            </div>
          </>
        )}
      </aside>
    </section>
  );
};
