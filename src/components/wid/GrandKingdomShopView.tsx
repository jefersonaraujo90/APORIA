import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Search, Shield, Sparkles, Swords } from 'lucide-react';
import { SHOP_CATEGORIES } from '../../data/widDatabase';
import { FORGE_SUPPLY_PACKS, SHOP_EQUIPMENT_TABLE } from '../../game/mechanicsV52';
import { RANKED_WEAPONS_V58 } from '../../data/widCatalogV58';
import {
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
  type ResolvedMediaEntry,
} from '../../game/mediaVault';
import { getWeaponPngPath } from './WeaponShowcaseArt';
import { ShopItemArtwork } from './ShopItemArtwork';

type RankedWeaponItem = (typeof RANKED_WEAPONS_V58)[number];
type SpiralTier = 'original' | 'replica1' | 'replica2';

const MERCHANT_MEDIA_KEY = 'merchant_counter_art';

export interface ShopViewProps {
  selectedCatId: string;
  onSelectCat: (id: string) => void;
  merchantDialogue: string;
  ownedShopItems: string[];
  equippedShopItems: string[];
  gold?: number;
  activeHeroName?: string;
  onBuyItem: (name: string, cost: number) => void;
  onToggleEquipItem: (name: string) => void;
  onShowTooltip: (e: React.MouseEvent, title: string, tag: string, body: string) => void;
  onMoveTooltip: (e: React.MouseEvent) => void;
  onHideTooltip: () => void;
  editMode?: boolean;
}

const SHORT_CAT_LABELS: Record<string, string> = {
  armas: 'Armas & Correntes',
  armaduras: 'Armaduras das Nações',
  roupas: 'Condutores & Joias',
  habilidades: 'Magias Arcanas',
  comida: 'Comida & Bebidas',
  pocoes: 'Poções & Alquimia',
  municao: 'Munição Estige',
  gerais: 'Itens & Relíquias',
};

const HEADER_CAT_TITLES: Record<string, string> = {
  armas: 'Armas & Correntes (39º ➔ 1º)',
  armaduras: 'Armaduras das Nações & Blindagens (G1–G6)',
  roupas: 'Condutores & Joias de ENE',
  habilidades: 'Manuais de Magias Arcanas',
  comida: 'Comida, Vinhos & Bebidas',
  pocoes: 'Poções & Alquimia de Campo',
  municao: 'Munição & Cápsulas de Estige',
  gerais: 'Itens Rankeados & Relíquias',
};

const SIX_NATIONS_REPUTATION = [
  { id: 'sunavesta', name: 'Sunavesta', color: '#ebd084', basePct: 72 },
  { id: 'drakta', name: 'Reino de Draktã', color: '#a78bfa', basePct: 50 },
  { id: 'yavanna', name: 'Reino de Yavanna', color: '#4ce0f5', basePct: 84 },
  { id: 'ziragot', name: 'Reino de Ziragot', color: '#60a5fa', basePct: 62 },
  { id: 'borineya', name: 'Borineya', color: '#f87171', basePct: 38 },
  { id: 'ganda_grabe', name: 'Ganda Grabê', color: '#34d399', basePct: 58 },
] as const;

const SPIRAL_MODES: readonly {
  id: SpiralTier;
  label: string;
  mult: number;
  note: string;
}[] = [
  {
    id: 'original',
    label: 'Original 100%',
    mult: 1,
    note: 'Peça autêntica com 100% do poder nominal e condutividade intacta.',
  },
  {
    id: 'replica1',
    label: '1ª Réplica 10%',
    mult: 0.1,
    note: 'Lei da Espiral Dupla: primeira cópia retém apenas 10% do poder original.',
  },
  {
    id: 'replica2',
    label: '2ª Réplica 0%',
    mult: 0,
    note: 'Lei da Espiral Dupla: segunda cópia em diante perde 100% do efeito especial.',
  },
];

const extractRankMeta = (
  itemName: string,
  catId: string,
): { badge: string; tierLabel: string; matchedWeapon?: RankedWeaponItem } => {
  if (catId === 'armas') {
    const matched = RANKED_WEAPONS_V58.find((w) => itemName.startsWith(`${w.rank}º. `));
    if (matched) {
      return {
        badge: `#${matched.rank}º`,
        tierLabel: `Tier ${matched.tier}`,
        matchedWeapon: matched,
      };
    }
  }
  const rankMatch = /^(\d+)º\.\s*/.exec(itemName);
  const tierMatch = /\[([^\]]+)\]/.exec(itemName);
  const rankNum = rankMatch ? Number(rankMatch[1]) : 0;
  return {
    badge: rankNum > 0 ? `#${rankNum}º` : 'Canônico',
    tierLabel: tierMatch ? tierMatch[1] : 'Original',
  };
};

const cleanDisplayTitle = (raw: string): string =>
  raw
    .replace(/^\d+º\.\s*/, '')
    .replace(/\s*\[[^\]]+\]\s*$/, '')
    .trim();

export const GrandKingdomShopView: React.FC<ShopViewProps> = ({
  selectedCatId,
  onSelectCat,
  merchantDialogue,
  ownedShopItems,
  equippedShopItems,
  gold = 540,
  activeHeroName = 'SAMIRA',
  onBuyItem,
  onToggleEquipItem,
  onHideTooltip,
  editMode = false,
}) => {
  const [shopQuery, setShopQuery] = useState<string>('');
  const [weaponFaixaFilter, setWeaponFaixaFilter] = useState<'ALL' | 1 | 2 | 3 | 4>('ALL');
  const [spiralTier, setSpiralTier] = useState<SpiralTier>('original');
  const [focusedItemName, setFocusedItemName] = useState<string | null>(null);
  const [merchantMedia, setMerchantMedia] = useState<ResolvedMediaEntry | null>(null);
  const merchantFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onHideTooltip();
    return () => onHideTooltip();
  }, [onHideTooltip]);

  useEffect(() => {
    let active = true;
    let loadedEntries: Record<string, ResolvedMediaEntry> = {};
    loadScopedCustomMedia([MERCHANT_MEDIA_KEY])
      .then((res) => {
        if (!active) {
          revokeMediaEntries(res);
          return;
        }
        loadedEntries = res;
        setMerchantMedia(res[MERCHANT_MEDIA_KEY] ?? null);
      })
      .catch(() => {
        /* fallback silently */
      });
    return () => {
      active = false;
      revokeMediaEntries(loadedEntries);
    };
  }, []);

  const currentCat = SHOP_CATEGORIES.find((c) => c.id === selectedCatId) ?? SHOP_CATEGORIES[0];

  const filteredItems = useMemo(() => {
    return currentCat.items.filter((it) => {
      if (currentCat.id === 'armas' && weaponFaixaFilter !== 'ALL') {
        const match = /^(\d+)º\./.exec(it.name);
        const rank = match ? Number(match[1]) : 0;
        if (weaponFaixaFilter === 1 && !(rank >= 33 && rank <= 39)) return false;
        if (weaponFaixaFilter === 2 && !(rank >= 18 && rank <= 32)) return false;
        if (weaponFaixaFilter === 3 && !(rank >= 4 && rank <= 17)) return false;
        if (weaponFaixaFilter === 4 && !(rank >= 1 && rank <= 3)) return false;
      }
      const q = shopQuery.trim().toLowerCase();
      if (!q) return true;
      return it.name.toLowerCase().includes(q) || it.tip.toLowerCase().includes(q);
    });
  }, [currentCat, weaponFaixaFilter, shopQuery]);

  const activeItem = useMemo(() => {
    if (focusedItemName) {
      const found = filteredItems.find((it) => it.name === focusedItemName);
      if (found) return found;
    }
    return filteredItems[0] ?? null;
  }, [focusedItemName, filteredItems]);

  const activeSpiral = SPIRAL_MODES.find((s) => s.id === spiralTier) ?? SPIRAL_MODES[0];

  const activeItemMeta = useMemo(() => {
    if (!activeItem) return null;
    const meta = extractRankMeta(activeItem.name, currentCat.id);
    const eq = SHOP_EQUIPMENT_TABLE[activeItem.name];
    const supplyPack = FORGE_SUPPLY_PACKS[activeItem.name];
    const isSupplyPack = Boolean(supplyPack);
    const owned = !isSupplyPack && ownedShopItems.includes(activeItem.name);
    const equipped = !isSupplyPack && equippedShopItems.includes(activeItem.name);
    return { meta, eq, supplyPack, isSupplyPack, owned, equipped };
  }, [activeItem, currentCat.id, ownedShopItems, equippedShopItems]);

  const handleUploadMerchantArt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const saved = await saveCustomMedia(MERCHANT_MEDIA_KEY, file);
      setMerchantMedia((prev) => {
        if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url);
        return saved;
      });
    } catch {
      /* ignore */
    }
    e.target.value = '';
  };

  const handleResetMerchantArt = async () => {
    await deleteCustomMedia(MERCHANT_MEDIA_KEY).catch(() => undefined);
    setMerchantMedia((prev) => {
      if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const scaleSpiralStat = (val: number): number => {
    if (val === 0) return 0;
    if (activeSpiral.mult === 1) return val;
    if (activeSpiral.mult === 0) return 0;
    return Math.max(1, Math.round(val * activeSpiral.mult));
  };

  return (
    <section
      id="view-SHOP"
      data-testid="shop-view"
      className="w-full h-full rpg-screen-backdrop flex flex-col gap-2.5 p-2.5 min-h-0 overflow-hidden view-transition"
    >
      <input
        ref={merchantFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleUploadMerchantArt}
      />

      {/* =================================================================== */}
      {/* 3 JANELAS PRINCIPAIS .rpg-window (26% | 46% | 28%)                  */}
      {/* =================================================================== */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[26fr_46fr_28fr] gap-2.5 overflow-hidden">
        {/* ----------------------------------------------------------------- */}
        {/* JANELA ESQUERDA (26%): RETRATO DO MERCADOR + 8 CATEGORIAS         */}
        {/* ----------------------------------------------------------------- */}
        <aside className="rpg-window p-3 flex flex-col gap-2 min-h-0 overflow-hidden">
          {/* Palco do Mercador no Balcão */}
          <div className="shrink-0 flex flex-col gap-1.5 pb-2 border-b border-white/15">
            <div className="flex items-center justify-between gap-2">
              <h2 className="rpg-label text-[16px] leading-tight">EMPÓRIO DE SUNAVESTA</h2>
              <strong
                data-testid="shop-gold-balance"
                className="rpg-title text-[16px] text-[#ebd084] tabular-nums shrink-0"
              >
                {gold} Ouro
              </strong>
            </div>

            <div className="h-[92px] xl:h-[124px] bg-[#0c121b] border-2 border-[#6e8191] relative flex items-center justify-center overflow-hidden">
              {merchantMedia ? (
                <img
                  src={merchantMedia.url}
                  alt="Arte do Mercador no Balcão"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-3 gap-0.5">
                  <Swords className="w-7 h-7 text-[#ebd084]" />
                  <span className="rpg-title text-[14px] text-white">Balcão do Mercador</span>
                  <span className="text-[13px] font-semibold text-[#b8c7d6] leading-tight">
                    {editMode ? 'Suba sua arte .PNG do vendedor' : 'Comércio Real · Lei da Espiral Dupla'}
                  </span>
                </div>
              )}
            </div>

            {editMode ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="shop-upload-merchant-btn"
                  onClick={() => merchantFileRef.current?.click()}
                  className="rpg-btn flex-1 px-2.5 py-1.5 inline-flex items-center justify-center gap-1.5"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  <span className="truncate">Subir Arte do Mercador .PNG</span>
                </button>
                {merchantMedia ? (
                  <button
                    type="button"
                    onClick={handleResetMerchantArt}
                    className="rpg-btn px-2 py-1.5 shrink-0"
                    title="Restaurar espaço padrão"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Caixa de Fala Viva do Mercador (Escura, Alto Contraste) */}
            <div
              data-testid="shop-merchant-dialogue"
              className="px-2.5 py-1.5 bg-[#0d1420] border-l-4 border-l-[#ebd084] border border-white/15"
            >
              <p className="rpg-text text-[14px] leading-snug text-[#f0f4f8] line-clamp-2">
                {merchantDialogue}
              </p>
            </div>
          </div>

          {/* 8 Categorias como Placas Biseladas Prateadas */}
          <div className="flex-1 min-h-0 flex flex-col gap-1 overflow-y-auto pr-1">
            {SHOP_CATEGORIES.map((cat) => {
              const active = currentCat.id === cat.id;
              const label = SHORT_CAT_LABELS[cat.id] ?? cat.name;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`shop-cat-${cat.id}`}
                  onClick={() => {
                    onSelectCat(cat.id);
                    setShopQuery('');
                    setWeaponFaixaFilter('ALL');
                    setFocusedItemName(null);
                  }}
                  className={`rpg-roster-plate px-3 py-1.5 text-left shrink-0 ${
                    active ? 'active' : ''
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <span className="text-[#ebd084] tabular-nums shrink-0">{cat.items.length}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* ----------------------------------------------------------------- */}
        {/* JANELA CENTRAL (46%): CATÁLOGO + FILTROS + LEI DA ESPIRAL DUPLA   */}
        {/* ----------------------------------------------------------------- */}
        <main className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          {/* Cabeçalho & Busca */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15 shrink-0">
            <div className="min-w-0">
              <h3 className="rpg-label text-[17px] leading-tight truncate">
                {HEADER_CAT_TITLES[currentCat.id] ?? currentCat.name}
              </h3>
              <span className="rpg-value text-[14px] text-[#c8d6e5]">
                {filteredItems.length}{' '}
                {filteredItems.length === 1 ? 'mercadoria disponível' : 'mercadorias disponíveis'} ·
                Portador: {activeHeroName}
              </span>
            </div>

            <div className="relative flex items-center shrink-0">
              <Search className="w-4 h-4 text-[#ebd084] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                data-testid="shop-search-input"
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="Buscar item..."
                className="w-48 bg-[#0b111b] border-2 border-[#6e8191] pl-8 pr-2.5 py-1.5 text-[14px] font-semibold text-white placeholder:text-[#8ea1b5] focus:border-[#ebd084] focus:outline-none"
              />
            </div>
          </div>

          {/* Barra da Lei da Espiral Dupla + Filtro de Faixa (para Armas) */}
          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>Lei da Espiral Dupla:</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SPIRAL_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={`shop-spiral-${mode.id}`}
                    onClick={() => setSpiralTier(mode.id)}
                    className={`rpg-btn px-2.5 py-1 ${spiralTier === mode.id ? 'active' : ''}`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {currentCat.id === 'armas' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['ALL', 'Todas (39º–1º)'],
                    [1, 'F1 Base'],
                    [2, 'F2 Interm.'],
                    [3, 'F3 Super.'],
                    [4, 'F4 Ápice'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={String(val)}
                    type="button"
                    data-testid={`shop-faixa-${val}`}
                    onClick={() => setWeaponFaixaFilter(val)}
                    className={`rpg-nav-btn px-2.5 py-1 ${weaponFaixaFilter === val ? 'active' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Lista Limpa de Mercadorias (Clique para inspecionar — nunca troca item ao mover o mouse!) */}
          <div
            data-testid="shop-items-list"
            className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1.5"
          >
            {filteredItems.map((it) => {
              const supplyPack = FORGE_SUPPLY_PACKS[it.name];
              const isSupplyPack = Boolean(supplyPack);
              const owned = !isSupplyPack && ownedShopItems.includes(it.name);
              const equipped = !isSupplyPack && equippedShopItems.includes(it.name);
              const eq = SHOP_EQUIPMENT_TABLE[it.name];
              const meta = extractRankMeta(it.name, currentCat.id);
              const isSelected = activeItem?.name === it.name;
              const displayName = cleanDisplayTitle(it.name);

              return (
                <div
                  key={it.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocusedItemName(it.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setFocusedItemName(it.name);
                    }
                  }}
                  className={`rpg-roster-plate px-3 py-2 text-left shrink-0 ${
                    isSelected ? 'active' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Miniatura Escura Limpa */}
                    <div className="w-11 h-11 bg-[#0c121b] border border-[#6e8191] flex items-center justify-center shrink-0 overflow-hidden p-1">
                      {meta.matchedWeapon ? (
                        <img
                          src={getWeaponPngPath(meta.matchedWeapon.id)}
                          alt={displayName}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="scale-[0.55] flex items-center justify-center">
                          <ShopItemArtwork catId={currentCat.id} itemName={it.name} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="rpg-title text-[15px] text-white truncate">
                          {displayName}
                        </span>
                        <span className="text-[14px] text-[#ebd084] shrink-0">
                          {isSupplyPack ? 'Forja' : meta.tierLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 text-[14px] font-semibold text-[#c8d6e5] tabular-nums">
                        {eq ? (
                          <>
                            {eq.adBonus > 0 ? <span>AD +{scaleSpiralStat(eq.adBonus)}</span> : null}
                            {eq.arBonus > 0 ? <span>AR +{scaleSpiralStat(eq.arBonus)}</span> : null}
                            {eq.mrBonus > 0 ? <span>MR +{scaleSpiralStat(eq.mrBonus)}</span> : null}
                            <span>{eq.weightKg} kg</span>
                          </>
                        ) : (
                          <span className="truncate">{it.tip}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Preço + Botão Rápido */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rpg-title text-[15px] text-[#ebd084] tabular-nums">
                      {it.cost} G
                    </span>
                    {owned ? (
                      <button
                        type="button"
                        data-testid={`shop-equip-${it.name.slice(0, 14)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedItemName(it.name);
                          onToggleEquipItem(it.name);
                        }}
                        className={`rpg-nav-btn px-2.5 py-1 ${equipped ? 'active' : ''}`}
                      >
                        {equipped ? 'Equipado' : 'Equipar'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`shop-buy-${it.name.slice(0, 14)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedItemName(it.name);
                          onBuyItem(it.name, it.cost);
                        }}
                        className="rpg-btn px-2.5 py-1"
                      >
                        Comprar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredItems.length === 0 ? (
              <div className="py-10 text-center rpg-text text-[15px] text-[#c8d6e5]">
                Nenhuma mercadoria encontrada para “{shopQuery}”.
              </div>
            ) : null}
          </div>
        </main>

        {/* ----------------------------------------------------------------- */}
        {/* JANELA DIREITA (28%): INSPEÇÃO DETALHADA + BOTÃO FIXO NO RODAPÉ   */}
        {/* ----------------------------------------------------------------- */}
        <aside className="rpg-window p-3.5 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          {activeItem && activeItemMeta ? (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-2.5">
                <div className="pb-2 border-b border-white/15 shrink-0">
                  <span className="rpg-label text-[14px] block">
                    {activeItemMeta.isSupplyPack
                      ? 'Suprimento Repetível de Forja'
                      : `${activeItemMeta.meta.badge} · ${activeItemMeta.meta.tierLabel}`}
                  </span>
                  <h3 className="rpg-title text-[18px] text-white leading-snug mt-0.5">
                    {cleanDisplayTitle(activeItem.name)}
                  </h3>
                </div>

                {/* Vitrine Limpa do Item Selecionado */}
                <div className="h-[108px] xl:h-[138px] bg-[#0c121b] border-2 border-[#6e8191] flex items-center justify-center p-2.5 overflow-hidden shrink-0">
                  {activeItemMeta.meta.matchedWeapon ? (
                    <img
                      src={getWeaponPngPath(activeItemMeta.meta.matchedWeapon.id)}
                      alt={cleanDisplayTitle(activeItem.name)}
                      className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                    />
                  ) : (
                    <ShopItemArtwork catId={currentCat.id} itemName={activeItem.name} />
                  )}
                </div>

                {/* Linhas Tabulares Limpas */}
                <div className="flex flex-col shrink-0">
                  <div className="rpg-stat-row">
                    <span className="rpg-label text-[15px]">Preço em Ouro</span>
                    <span className="rpg-value text-[15px]">{activeItem.cost} Ouro</span>
                  </div>
                  <div className="rpg-stat-row">
                    <span className="rpg-label text-[15px]">Dano (AD / AP)</span>
                    <span className="rpg-value text-[15px]">
                      {activeItemMeta.eq
                        ? `AD +${scaleSpiralStat(activeItemMeta.eq.adBonus)} / AP +${scaleSpiralStat(
                            activeItemMeta.meta.matchedWeapon?.apBonus ?? 0,
                          )}`
                        : 'Item / Utilitário'}
                    </span>
                  </div>
                  <div className="rpg-stat-row">
                    <span className="rpg-label text-[15px]">Defesa (AR / MR)</span>
                    <span className="rpg-value text-[15px]">
                      {activeItemMeta.eq
                        ? `AR +${scaleSpiralStat(activeItemMeta.eq.arBonus)} / MR +${scaleSpiralStat(
                            activeItemMeta.eq.mrBonus,
                          )}`
                        : 'AR +0 / MR +0'}
                    </span>
                  </div>
                  <div className="rpg-stat-row">
                    <span className="rpg-label text-[15px]">Peso Real</span>
                    <span className="rpg-value text-[15px]">
                      {activeItemMeta.eq ? `${activeItemMeta.eq.weightKg.toFixed(1)} kg` : 'Leve (0.2 kg)'}
                    </span>
                  </div>
                  <div className="rpg-stat-row">
                    <span className="rpg-label text-[15px]">Alcance / Ruído</span>
                    <span className="rpg-value text-[15px]">
                      {activeItemMeta.meta.matchedWeapon
                        ? `${activeItemMeta.meta.matchedWeapon.rangeBlocks} Blocos`
                        : activeItemMeta.eq
                          ? `Ruído ${
                              activeItemMeta.eq.noiseModBlocks >= 0
                                ? `+${activeItemMeta.eq.noiseModBlocks}`
                                : activeItemMeta.eq.noiseModBlocks
                            } Blocos`
                          : 'Uso Direto'}
                    </span>
                  </div>
                </div>

                {/* Descrição Canônica + Nota da Espiral Dupla */}
                <div className="space-y-1.5 pt-1">
                  <span className="rpg-label text-[14px] block">Descrição Canônica</span>
                  <p className="rpg-text text-[14px] leading-relaxed text-[#f0f4f8]">
                    {activeItem.tip}
                  </p>
                  <p className="text-[14px] font-semibold text-[#ebd084] leading-snug">
                    {activeSpiral.note}
                  </p>
                </div>
              </div>

              {/* Ação Principal de Compra / Equipar SEMPRE VISÍVEL NO RODAPÉ */}
              <div className="pt-2 border-t border-white/15 shrink-0">
                {activeItemMeta.owned ? (
                  <button
                    type="button"
                    data-testid="shop-inspector-equip-btn"
                    onClick={() => onToggleEquipItem(activeItem.name)}
                    className={`rpg-nav-btn w-full py-2.5 px-3 text-[15px] ${
                      activeItemMeta.equipped ? 'active' : ''
                    }`}
                  >
                    {activeItemMeta.equipped
                      ? 'Equipado (Clique p/ Desequipar)'
                      : `Equipar em ${activeHeroName}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="shop-inspector-buy-btn"
                    onClick={() => onBuyItem(activeItem.name, activeItem.cost)}
                    className="rpg-nav-btn active w-full py-2.5 px-3 text-[15px]"
                  >
                    Comprar por {activeItem.cost} Ouro
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-center rpg-text text-[15px] text-[#c8d6e5]">
              Selecione qualquer item do catálogo para inspecionar seus atributos reais.
            </div>
          )}
        </aside>
      </div>

      {/* =================================================================== */}
      {/* RODAPÉ: REPUTAÇÃO NAS 6 NAÇÕES CANÔNICAS                            */}
      {/* =================================================================== */}
      <footer
        data-testid="shop-nations-reputation"
        className="rpg-window px-3.5 py-2 shrink-0 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 shrink-0">
          <Shield className="w-4 h-4 text-[#ebd084]" />
          <span className="rpg-label text-[14px]">REPUTAÇÃO DAS 6 NAÇÕES</span>
        </div>

        <div className="flex-1 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-4 gap-y-1.5 min-w-0">
          {SIX_NATIONS_REPUTATION.map((nation) => {
            const pct = Math.min(100, nation.basePct + Math.min(14, ownedShopItems.length * 2));
            return (
              <div key={nation.id} className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center justify-between gap-1 text-[14px] leading-tight">
                  <span className="rpg-text truncate">{nation.name}</span>
                  <span className="rpg-label tabular-nums shrink-0">{pct}%</span>
                </div>
                <div className="rpg-bar-track h-2">
                  <div
                    className="h-full"
                    style={{ width: `${pct}%`, backgroundColor: nation.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </footer>
    </section>
  );
};
