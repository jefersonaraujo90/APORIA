import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Backpack,
  Crosshair,
  FlaskConical,
  Flower2,
  KeyRound,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  RANKED_WEAPONS_MAP,
  ROSTER_DB,
  type AmmoKey,
  type EneZoneId,
  type SpiralQuality,
  type WidTabId,
} from '../../data/widDatabase';
import { computeCombat25DStats } from '../../game/combat25d';
import type { EnePhysiologyState } from '../../game/enePhysiology';
import {
  BAG_COMPARTMENT_META,
  CHARACTER_BAG_QUOTES,
  computeBagWeightKg,
  CRPG_PARTY_ALL_IDS,
  getCharacterBagItems,
  type BagCompartmentId,
  type CharacterBagItem,
  type PartyBagsState,
} from '../../game/partyBags';
import { TexturedRpgBar } from './TexturedRpgBar';
import { getWeaponPngPath } from './WeaponShowcaseArt';
import { getCharacterPngPath } from './WidUiChrome';

interface CharacterBagCenterPanelProps {
  charId: string;
  partyBags: PartyBagsState;
  partyVitals: Record<string, { hp: number; maxHp: number; ene: number; maxEne: number }>;
  gold: number;
  weaponId: string;
  equippedShopItems: readonly string[];
  enePhysiology: EnePhysiologyState;
  eneZone: EneZoneId;
  spiralQuality: SpiralQuality;
  activeAmmo: AmmoKey;
  activeAmmoStock: number;
  onSelectBagChar: (charId: string) => void;
  onUseBagItem: (charId: string, item: CharacterBagItem) => void;
  onTransferBagItem: (fromCharId: string, toCharId: string, item: CharacterBagItem) => void;
  onOpenTab: (tab: WidTabId) => void;
  onClose: () => void;
}

const COMPARTMENTS: readonly BagCompartmentId[] = ['I', 'II', 'III'];
const GRID_SLOTS_COUNT = 18; // 6 x 3 gothic RPG grid

function renderBagItemIcon(kind: CharacterBagItem['iconKind'], className = 'w-5 h-5') {
  switch (kind) {
    case 'blade':
      return <Swords className={`${className} text-[#f87171]`} />;
    case 'potion':
      return <FlaskConical className={`${className} text-[#4ade80]`} />;
    case 'scroll':
      return <ScrollText className={`${className} text-[#ebd084]`} />;
    case 'gem':
      return <Sparkles className={`${className} text-[#38bdf8]`} />;
    case 'ammo':
      return <Crosshair className={`${className} text-[#fbbf24]`} />;
    case 'key':
      return <KeyRound className={`${className} text-[#e2e8f0]`} />;
    case 'shield':
      return <Shield className={`${className} text-[#93c5fd]`} />;
    case 'flower':
    default:
      return <Flower2 className={`${className} text-[#fde047]`} />;
  }
}

export const CharacterBagCenterPanel: React.FC<CharacterBagCenterPanelProps> = ({
  charId,
  partyBags,
  partyVitals,
  gold,
  weaponId,
  equippedShopItems,
  enePhysiology,
  eneZone,
  spiralQuality,
  activeAmmo,
  activeAmmoStock,
  onSelectBagChar,
  onUseBagItem,
  onTransferBagItem,
  onOpenTab,
  onClose,
}) => {
  const [compartment, setCompartment] = useState<BagCompartmentId>('I');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>(() => {
    const other = CRPG_PARTY_ALL_IDS.find((id) => id !== charId);
    return other ?? 'samira';
  });

  const character = ROSTER_DB[charId] ?? ROSTER_DB.samira;
  const allCharItems = getCharacterBagItems(partyBags, character.id);
  const compItems = useMemo(
    () => allCharItems.filter((item) => item.compartment === compartment),
    [allCharItems, compartment],
  );

  const selectedItem =
    compItems.find((i) => i.id === selectedItemId) ??
    allCharItems.find((i) => i.id === selectedItemId) ??
    compItems[0] ??
    allCharItems[0] ??
    null;

  const liveStats = useMemo(
    () =>
      computeCombat25DStats({
        characterId: character.id,
        weaponId,
        equippedShopItems,
        eneFocus: 'olhos',
        dancePose: 'pacifico',
        clashStacks: 0,
        enePhysiology,
        spiralQuality,
      }),
    [character.id, weaponId, equippedShopItems, enePhysiology, spiralQuality],
  );

  const vitals = partyVitals[character.id] ?? {
    hp: liveStats.maxHp,
    maxHp: liveStats.maxHp,
    ene: liveStats.maxEne,
    maxEne: liveStats.maxEne,
  };

  const bagWeightKg = computeBagWeightKg(allCharItems);
  const totalWeightKg = Math.round((liveStats.physicalWeightKg + bagWeightKg) * 10) / 10;
  const weapon = RANKED_WEAPONS_MAP[weaponId];
  const quote =
    CHARACTER_BAG_QUOTES[character.id] ?? '"Verifique seus suprimentos antes de avançar."';

  const otherMembers = CRPG_PARTY_ALL_IDS.filter((id) => id !== character.id);
  const effectiveTransferTarget = otherMembers.includes(
    transferTargetId as (typeof otherMembers)[number],
  )
    ? transferTargetId
    : otherMembers[0] ?? 'samira';

  return (
    <div
      data-testid="character-bag-center-panel"
      className="w-full h-full bg-[#090e16] grid grid-cols-1 xl:grid-cols-[46fr_54fr] gap-2 p-2 min-h-0 overflow-hidden"
    >
      {/* ====================================================================
          METADE ESQUERDA: RETRATO + FALA + ABAS I/II/III + GRADE DE SLOTS + DETALHE
          (Inspirado no layout gótico split-pane enviado pelo usuário)
      ==================================================================== */}
      <div className="rpg-window flex flex-col min-h-0 overflow-hidden">
        {/* Cabeçalho da Bolsa Individual (acima do retrato para não cobrir a arte) */}
        <div className="px-2.5 py-1.5 bg-[#121a28] border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Backpack className="w-4 h-4 text-[#ebd084] shrink-0" />
            <span className="rpg-label text-[14px] truncate">
              BOLSA DE {character.name.toUpperCase()}
            </span>
          </div>
          <button
            type="button"
            data-testid="bag-panel-close-btn"
            onClick={onClose}
            className="rpg-btn px-2.5 py-0.5 text-[14px] flex items-center gap-1 shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Sair</span>
          </button>
        </div>

        {/* Retrato em Destaque + Faixa de Fala do Personagem */}
        <div className="relative h-[34%] min-h-[130px] bg-gradient-to-b from-[#172130] to-[#0a0f18] border-b border-white/15 overflow-hidden shrink-0">
          <img
            src={getCharacterPngPath(character.id)}
            alt={character.name}
            className="w-full h-full object-contain object-top pt-1 drop-shadow-[0_10px_18px_rgba(0,0,0,0.9)]"
          />
          <div className="absolute inset-x-0 bottom-0 px-3 py-1 bg-[#090f19]/92 border-t border-white/20">
            <p className="rpg-text text-[14px] text-[#f3ead8] truncate">{quote}</p>
          </div>
        </div>

        {/* Abas Romanas I / II / III da Bolsa Individual */}
        <div className="px-2.5 pt-2 pb-1.5 flex items-center justify-between gap-2 border-b border-white/15 shrink-0 bg-[#121a28]">
          <div className="flex items-center gap-1" role="tablist" aria-label="Compartimentos da Bolsa">
            {COMPARTMENTS.map((cid) => {
              const count = allCharItems.filter((i) => i.compartment === cid).length;
              const active = compartment === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`bag-compartment-${cid}`}
                  onClick={() => setCompartment(cid)}
                  className={`rpg-nav-btn px-3 py-1 text-[14px] flex items-center gap-1.5 ${
                    active ? 'active' : ''
                  }`}
                >
                  <span>{cid}</span>
                  <span className="text-[#ebd084] tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
          <span className="rpg-label text-[14px] truncate">
            {BAG_COMPARTMENT_META[compartment].label}
          </span>
        </div>

        {/* Grade 6x3 de Slots + Caixa de Detalhe do Item */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2.5">
          <div
            data-testid="bag-slot-grid"
            className="grid grid-cols-6 gap-1.5 shrink-0"
          >
            {Array.from({ length: GRID_SLOTS_COUNT }).map((_, slotIdx) => {
              const item = compItems[slotIdx] ?? null;
              const isSelected = Boolean(item && selectedItem?.id === item.id);
              return (
                <button
                  key={slotIdx}
                  type="button"
                  disabled={!item}
                  data-testid={item ? `bag-item-slot-${item.id}` : `bag-empty-slot-${slotIdx}`}
                  onClick={() => {
                    if (item) setSelectedItemId(item.id);
                  }}
                  title={item ? `${item.name} (${item.weightKg} kg)` : 'Slot vazio'}
                  className={`relative aspect-square border-2 flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#254473] border-[#ebd084]'
                      : item
                        ? 'bg-[#141d2b] border-[#6b7f93] hover:border-[#ebd084] cursor-pointer'
                        : 'bg-[#0c1119] border-[#2c3846] cursor-default'
                  }`}
                >
                  {item ? (
                    <>
                      {renderBagItemIcon(item.iconKind, 'w-5 h-5')}
                      <span className="absolute bottom-0.5 right-1 text-[12px] font-bold text-white tabular-nums [text-shadow:1px_1px_0px_#000000]">
                        {item.quantity}
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Painel do Item Selecionado (Usar / Transferir entre Bolsas) */}
          <div className="flex-1 bg-[#101723] border border-[#6e8191]/60 p-2.5 flex flex-col justify-between gap-2 min-h-[118px]">
            {selectedItem ? (
              <>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      data-testid="bag-selected-item-name"
                      className="rpg-label text-[15px] truncate"
                    >
                      {selectedItem.name}
                    </span>
                    <span className="rpg-value text-[14px] tabular-nums shrink-0">
                      x{selectedItem.quantity} · {(selectedItem.weightKg * selectedItem.quantity).toFixed(1)} kg
                    </span>
                  </div>
                  <p className="rpg-text text-[14px] text-[#d5e1ec] leading-snug">
                    {selectedItem.description}
                  </p>
                  {selectedItem.effectText ? (
                    <div className="text-[14px] font-bold text-[#86efac]">
                      Efeito: {selectedItem.effectText}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/15">
                  <div className="flex items-center gap-1.5">
                    {selectedItem.category === 'consumivel' ? (
                      <button
                        type="button"
                        data-testid="bag-use-item-btn"
                        onClick={() => onUseBagItem(character.id, selectedItem)}
                        className="rpg-nav-btn active px-3 py-1 text-[14px]"
                      >
                        Usar Item
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Destinatário da transferência"
                      value={effectiveTransferTarget}
                      onChange={(e) => setTransferTargetId(e.target.value)}
                      className="bg-[#0b121c] border border-[#8c9fae] text-white font-semibold text-[14px] px-2 py-1"
                    >
                      {otherMembers.map((id) => (
                        <option key={id} value={id}>
                          Para: {ROSTER_DB[id]?.name ?? id}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid="bag-transfer-item-btn"
                      onClick={() =>
                        onTransferBagItem(character.id, effectiveTransferTarget, selectedItem)
                      }
                      className="rpg-btn px-2.5 py-1 text-[14px] flex items-center gap-1"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5 text-[#ebd084]" />
                      <span>Mover</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="m-auto text-center rpg-text text-[14px] text-[#9eb4c7]">
                Nenhum item neste compartimento ({compartment}). Explore Rosewood e Sunavesta para
                coletar relíquias.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ====================================================================
          METADE DIREITA: STATUS COMPLETO DO PERSONAGEM + BARRAS TEXTURIZADAS + EQUIPAMENTOS
      ==================================================================== */}
      <div className="rpg-window flex flex-col min-h-0 overflow-hidden">
        {/* Cabeçalho de Status + Troca Rápida de Bolsa do Grupo */}
        <div className="px-3 py-2 border-b border-white/15 bg-[#121a28] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <div className="flex items-baseline gap-2">
              <h2 data-testid="bag-status-char-name" className="rpg-title text-[18px] uppercase">
                {character.name}
              </h2>
              <span className="rpg-label text-[14px]">{character.tier}</span>
            </div>
            <div className="rpg-text text-[14px] text-[#b9cadb]">{character.role}</div>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {CRPG_PARTY_ALL_IDS.map((id) => {
              const member = ROSTER_DB[id];
              if (!member) return null;
              const isCurrent = id === character.id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`bag-switch-char-${id}`}
                  onClick={() => onSelectBagChar(id)}
                  className={`rpg-nav-btn px-2 py-0.5 text-[14px] ${isCurrent ? 'active' : ''}`}
                >
                  {member.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Corpo de Status & Atributos Reais com Barras Texturizadas */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
          {/* HP & ENE Texturizados + Ouro & Peso */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2.5 border-b border-white/15">
            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="rpg-label">HP</span>
                <span data-testid="bag-char-hp-text" className="rpg-value tabular-nums">
                  {vitals.hp} / {vitals.maxHp}
                </span>
              </div>
              <TexturedRpgBar value={vitals.hp} max={vitals.maxHp} variant="hp" heightPx={22} />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="rpg-label">ENE</span>
                <span data-testid="bag-char-ene-text" className="rpg-value tabular-nums">
                  {vitals.ene} / {vitals.maxEne}
                </span>
              </div>
              <TexturedRpgBar value={vitals.ene} max={vitals.maxEne} variant="ene" heightPx={22} />
            </div>
          </div>

          {/* 2 Colunas: Atributos Base (FOR/DES/VIG/PER/ENE) + Combate Real (Barras Coloridas) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <h3 className="rpg-label text-[14px] border-b border-white/15 pb-1">
                ATRIBUTOS BASE &amp; CARGA
              </h3>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[14px]">FORÇA</span>
                <span className="rpg-value text-[15px]">{character.stats.forca}</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[14px]">DESTREZA</span>
                <span className="rpg-value text-[15px]">{character.stats.destreza}</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[14px]">VIGOR</span>
                <span className="rpg-value text-[15px]">{character.stats.vigor}</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[14px]">PERCEPÇÃO</span>
                <span className="rpg-value text-[15px]">{character.stats.percepcao}</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[14px]">BASE ENE</span>
                <span className="rpg-value text-[15px]">{character.stats.ene}</span>
              </div>
              <div className="pt-1 space-y-1">
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">Peso Bolsa + Equip.</span>
                  <span className="rpg-value tabular-nums">
                    {totalWeightKg} / {liveStats.maxPhysicalWeightKg} kg
                  </span>
                </div>
                <TexturedRpgBar
                  value={totalWeightKg}
                  max={Math.max(1, liveStats.maxPhysicalWeightKg)}
                  variant="load"
                  heightPx={13}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="rpg-label text-[14px] border-b border-white/15 pb-1">
                COMBATE REAL
              </h3>
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">AD / AP</span>
                  <span className="rpg-value tabular-nums">
                    {liveStats.ad} AD · {liveStats.ap} AP
                  </span>
                </div>
                <TexturedRpgBar value={liveStats.ad} max={320} variant="ad" heightPx={13} />
              </div>
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">Defesa (AR)</span>
                  <span className="rpg-value tabular-nums">{liveStats.ar}</span>
                </div>
                <TexturedRpgBar value={liveStats.ar} max={240} variant="ar" heightPx={13} />
              </div>
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">Resist. Mágica (MR)</span>
                  <span className="rpg-value tabular-nums">{liveStats.mr}</span>
                </div>
                <TexturedRpgBar value={liveStats.mr} max={240} variant="mr" heightPx={13} />
              </div>
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">Letalidade / Crítico</span>
                  <span className="rpg-value tabular-nums">
                    {liveStats.critChancePct}% · {liveStats.critDamageMult.toFixed(1)}x
                  </span>
                </div>
                <TexturedRpgBar
                  value={liveStats.critChancePct}
                  max={100}
                  variant="lethality"
                  heightPx={13}
                />
              </div>
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="rpg-label">Alcance / Vel. (MS)</span>
                  <span className="rpg-value tabular-nums">
                    {liveStats.weaponRangeBlocks.toFixed(1)} bl · {liveStats.msPct}%
                  </span>
                </div>
                <TexturedRpgBar
                  value={liveStats.weaponRangeBlocks}
                  max={18}
                  variant="range"
                  heightPx={13}
                />
              </div>
            </div>
          </div>

          {/* 4 Slots Equipados Ativos + Atalhos */}
          <div className="pt-2 border-t border-white/15 space-y-2">
            <div className="flex items-center justify-between">
              <span className="rpg-label text-[14px]">EQUIPAMENTO ATIVO &amp; OURO</span>
              <span className="rpg-label text-[14px] tabular-nums">
                Ouro: <span className="text-white">{gold}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <div className="px-2 py-1.5 bg-[#121a28] border border-[#5b7188] flex items-center gap-1.5 min-w-0">
                {weapon ? (
                  <img
                    src={getWeaponPngPath(weapon.id)}
                    alt={weapon.name}
                    className="w-6 h-6 object-contain shrink-0"
                  />
                ) : null}
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-[#ebd084] leading-none">ARMA</div>
                  <div className="text-[13px] font-bold text-white truncate">
                    {weapon?.name ?? weaponId}
                  </div>
                </div>
              </div>
              <div className="px-2 py-1.5 bg-[#121a28] border border-[#5b7188] min-w-0">
                <div className="text-[12px] font-bold text-[#ebd084] leading-none">ZONA ENE</div>
                <div className="text-[13px] font-bold text-white truncate">{eneZone}</div>
              </div>
              <div className="px-2 py-1.5 bg-[#121a28] border border-[#5b7188] min-w-0">
                <div className="text-[12px] font-bold text-[#ebd084] leading-none">MUNIÇÃO</div>
                <div className="text-[13px] font-bold text-white truncate capitalize">
                  {activeAmmo} ({activeAmmoStock})
                </div>
              </div>
              <div className="px-2 py-1.5 bg-[#121a28] border border-[#5b7188] min-w-0">
                <div className="text-[12px] font-bold text-[#ebd084] leading-none">ESPIRAL</div>
                <div className="text-[13px] font-bold text-white truncate uppercase">
                  {spiralQuality}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenTab('INV')}
                  className="rpg-btn px-3 py-1 text-[14px]"
                >
                  Arsenal Completo
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTab('CHAR')}
                  className="rpg-btn px-3 py-1 text-[14px]"
                >
                  Dossiê &amp; Fases
                </button>
              </div>
              <button
                type="button"
                data-testid="bag-panel-exit-footer-btn"
                onClick={onClose}
                className="rpg-nav-btn active px-4 py-1 text-[14px]"
              >
                Voltar à Exploração
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
