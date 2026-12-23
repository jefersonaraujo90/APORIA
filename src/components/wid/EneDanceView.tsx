import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Eye,
  Flame,
  Hand,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ENE_ZONES,
  type EneZoneId,
  type RosterCharacter,
} from '../../data/widDatabase';
import {
  ARCANE_MAGICS_V58,
  type ArcaneMagicEntry,
} from '../../data/widCatalogV58';
import {
  ENE_PHYSIOLOGY_MODES,
  type EnePhysiologyModeId,
  type EnePhysiologyState,
  FINGER_NERVES,
  type FingerNerveId,
  HAND_SIGNS,
  LIGHT_CONDUCTORS,
  computeEnePhysiologyEffects,
  hasNaturalHairEneBonus,
} from '../../game/enePhysiology';
import {
  type ResolvedMediaEntry,
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
} from '../../game/mediaVault';
import { getCharacterPngPath } from './WidUiChrome';

interface EneDanceViewProps {
  character: RosterCharacter;
  eneZone: EneZoneId;
  onShiftBodyEne: (zone: EneZoneId) => void;
  enePhysiology: EnePhysiologyState;
  onUpdateEnePhysiology: (patch: Partial<EnePhysiologyState>) => void;
  onPlaySfx: (kind: 'confirm' | 'slide' | 'hit') => void;
  editMode?: boolean;
}

type EneSubTab = 'ARCANE' | 'DANCE' | 'KIT';
type AnatomyNodeId = 'cerebro' | 'olhos' | 'musculos' | 'pele' | 'pelos_cabelos' | 'maos_pernas';

const ANATOMY_LEFT_NODES: readonly { id: AnatomyNodeId; label: string; sub: string }[] = [
  { id: 'cerebro', label: 'Cérebro', sub: '100% Relax.' },
  { id: 'olhos', label: 'Olhos', sub: 'Espírito' },
  { id: 'musculos', label: 'Músculos', sub: '+AD / Dreno' },
];

const ANATOMY_RIGHT_NODES: readonly { id: AnatomyNodeId; label: string; sub: string }[] = [
  { id: 'pele', label: 'Pele', sub: 'Anti-Corte' },
  { id: 'pelos_cabelos', label: 'Pelos / Cabelos', sub: 'Durável' },
  { id: 'maos_pernas', label: 'Mãos / Pernas', sub: '5 Dedos' },
];

export const EneDanceView: React.FC<EneDanceViewProps> = ({
  character,
  eneZone,
  onShiftBodyEne,
  enePhysiology,
  onUpdateEnePhysiology,
  onPlaySfx,
  editMode = false,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<EneSubTab>('ARCANE');
  const [selectedArcaneId, setSelectedArcaneId] = useState<string>(ARCANE_MAGICS_V58[0].id);
  const [arcaneSearch, setArcaneSearch] = useState('');
  const [arcaneRankBand, setArcaneRankBand] = useState<'ALL' | 'LOW' | 'MID' | 'HIGH'>('ALL');
  const [danceSteps, setDanceSteps] = useState<string[]>([]);
  const [danceFeedback, setDanceFeedback] = useState<{
    kind: 'idle' | 'building' | 'done' | 'error';
    text: string;
  }>({
    kind: 'idle',
    text: 'Monte uma frase corporal completa: 1º Pose Inicial + 2º Passos/Adjetivos + 3º Ponto Final Obrigatório para puxar energia da Dimensão Arcana ("vento") até a bexiga de ENE.',
  });
  const [showMath, setShowMath] = useState(true);
  const [activeAnatomyNode, setActiveAnatomyNode] = useState<AnatomyNodeId>('pele');
  const [customDiagrams, setCustomDiagrams] = useState<Record<string, ResolvedMediaEntry>>({});
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const diagramInputRef = useRef<HTMLInputElement | null>(null);
  const diagramMediaKey = `ene_diagram:${character.id}`;

  useEffect(() => {
    let cancelled = false;
    let loaded: Record<string, ResolvedMediaEntry> = {};
    loadScopedCustomMedia([diagramMediaKey])
      .then((entries) => {
        if (cancelled) {
          revokeMediaEntries(entries);
          return;
        }
        loaded = entries;
        if (entries[diagramMediaKey]) {
          setCustomDiagrams((prev) => ({ ...prev, [diagramMediaKey]: entries[diagramMediaKey] }));
        }
      })
      .catch(() => {
        // IndexedDB unavailable
      });
    return () => {
      cancelled = true;
      revokeMediaEntries(loaded);
    };
  }, [diagramMediaKey]);

  const phys = useMemo(
    () => computeEnePhysiologyEffects(enePhysiology, character.id),
    [enePhysiology, character.id],
  );

  const naturalHairSynergy = hasNaturalHairEneBonus(character.id);
  const customDiagram = customDiagrams[diagramMediaKey];

  const selectedArcane: ArcaneMagicEntry =
    ARCANE_MAGICS_V58.find((m) => m.id === selectedArcaneId) ?? ARCANE_MAGICS_V58[0];

  const filteredArcanes = useMemo(() => {
    const q = arcaneSearch.trim().toLowerCase();
    return ARCANE_MAGICS_V58.filter((m) => {
      if (arcaneRankBand === 'LOW' && m.rank < 11) return false;
      if (arcaneRankBand === 'MID' && (m.rank > 10 || m.rank < 6)) return false;
      if (arcaneRankBand === 'HIGH' && m.rank > 5) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.tier.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q) ||
        m.desc.toLowerCase().includes(q)
      );
    });
  }, [arcaneSearch, arcaneRankBand]);

  const selectMode = (mode: EnePhysiologyModeId) => {
    onPlaySfx('slide');
    onUpdateEnePhysiology({ mode });
    if (mode === 'cerebro') setActiveAnatomyNode('cerebro');
    else if (mode === 'musculos') setActiveAnatomyNode('musculos');
    else if (mode === 'pelos_cabelos') setActiveAnatomyNode('pelos_cabelos');
    else setActiveAnatomyNode('pele');
  };

  const selectAnatomyNode = (nodeId: AnatomyNodeId) => {
    setActiveAnatomyNode(nodeId);
    if (nodeId === 'cerebro') {
      selectMode('cerebro');
    } else if (nodeId === 'olhos') {
      onPlaySfx('slide');
      onShiftBodyEne('OLHOS');
    } else if (nodeId === 'musculos') {
      selectMode('musculos');
    } else if (nodeId === 'pele') {
      selectMode('pele');
    } else if (nodeId === 'pelos_cabelos') {
      selectMode('pelos_cabelos');
    } else {
      onPlaySfx('slide');
      onShiftBodyEne('MAOS');
    }
  };

  const toggleFinger = (finger: FingerNerveId) => {
    onPlaySfx('confirm');
    const exists = enePhysiology.activeFingers.includes(finger);
    const next = exists
      ? enePhysiology.activeFingers.filter((f) => f !== finger)
      : [...enePhysiology.activeFingers, finger];
    onUpdateEnePhysiology({ activeFingers: next });
    setActiveAnatomyNode('maos_pernas');
  };

  const handleUploadDiagram = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    const isImage =
      file.type.startsWith('image/') || /\.(png|webp|jpe?g|gif)$/i.test(file.name);
    if (!isImage) {
      setUploadNotice('Envie .PNG, .WEBP ou .JPG.');
      return;
    }
    try {
      const saved = await saveCustomMedia(diagramMediaKey, file);
      setCustomDiagrams((prev) => {
        if (prev[diagramMediaKey]) URL.revokeObjectURL(prev[diagramMediaKey].url);
        return { ...prev, [diagramMediaKey]: saved };
      });
      setUploadNotice(`Diagrama "${file.name}" aplicado.`);
    } catch {
      setUploadNotice('Não foi possível salvar o diagrama.');
    }
  };

  const handleResetDiagram = async () => {
    await deleteCustomMedia(diagramMediaKey);
    setCustomDiagrams((prev) => {
      const copy = { ...prev };
      if (copy[diagramMediaKey]) {
        URL.revokeObjectURL(copy[diagramMediaKey].url);
        delete copy[diagramMediaKey];
      }
      return copy;
    });
    setUploadNotice('Retrato 2D padrão restaurado.');
  };

  const addDanceStep = (step: string) => {
    onPlaySfx('slide');
    const next = [...danceSteps, step];
    setDanceSteps(next);
    setDanceFeedback({
      kind: 'building',
      text: `Frase corporal em curso: [ ${next.join('  ➔  ')} ] — execute o 3º Ponto Final Obrigatório para fechar a conjuração e disparar o Impulso Vetorial.`,
    });
  };

  const finishDanceSentence = () => {
    if (danceSteps.length < 2) {
      onPlaySfx('hit');
      setDanceFeedback({
        kind: 'error',
        text: 'Erro de sintaxe corporal: A Dança exige ao menos 1º Pose Inicial e 2º Passo/Adjetivo antes do 3º Ponto Final Obrigatório!',
      });
      return;
    }
    onPlaySfx('confirm');
    const hasHeavy = danceSteps.some((s) => s.includes('Atlântico'));
    const windDraw = Math.round((18 + danceSteps.length * 9) * (hasHeavy ? 1.3 : 1.0));
    const vectorPower = Math.round(character.stats.ene * phys.apMult * (1 + danceSteps.length * 0.14));
    setDanceFeedback({
      kind: 'done',
      text: `Frase encerrada com Ponto Final Obrigatório: [ ${danceSteps.join(' ➔ ')} ➔ PONTO FINAL ]. Puxou ${windDraw} ENE da Dimensão Arcana ("vento") para a bexiga de ENE — Impulso Vetorial liberado com ${vectorPower} AP (${phys.activeFingerCount} dedo(s) nervoso(s), transferência ${phys.eneTransferSpeedPct}%).`,
    });
    setDanceSteps([]);
  };

  const clearDanceSentence = () => {
    onPlaySfx('slide');
    setDanceSteps([]);
    setDanceFeedback({
      kind: 'idle',
      text: 'Sequência limpa. Inicie pela 1º Pose Inicial para abrir o canal com a Dimensão Arcana ("vento").',
    });
  };

  const computedSkillAd = Math.round(character.stats.forca * 1.15 * phys.adMult);
  const computedSkillAp = Math.round(character.stats.ene * 1.35 * phys.apMult);
  const effectiveAr = Math.max(0, Math.round(character.stats.vigor * 0.08) + phys.arBonus);
  const effectiveMr = Math.max(0, Math.round(character.stats.ene * 0.04) + phys.mrBonus);
  const arMitPct = ((effectiveAr / (effectiveAr + 50)) * 100).toFixed(1);
  const mrMitPct = ((effectiveMr / (effectiveMr + 50)) * 100).toFixed(1);

  const anatomyNodeSummary: Record<AnatomyNodeId, string> = {
    cerebro: phys.brainUnlocked
      ? 'Paradoxo do Cérebro desbloqueado (100% relaxamento): +38% Magia Arcana, +20% Crítico e +20% Redução de Recarga.'
      : `Cérebro bloqueado (${enePhysiology.relaxationPct}% de relaxamento): a tensão muscular impede a subida da ENE. Medite até 100%.`,
    olhos:
      'ENE concentrada nos Olhos: a pupila assume a forma do espírito interior, expandindo leitura de distância em Blocos e antecipação.',
    musculos:
      'ENE nos Músculos (Enrijecimento): +24% AD e +22 AR física, porém drena ENE em 2.25x e reduz mobilidade em -6% MS.',
    pele:
      'ENE na Pele (Camada Superficial): +18 AR e 45% de resistência direta a cortes rasos e sangramento sem travar a passada.',
    pelos_cabelos:
      'ENE nos Pelos e Cabelos: blindagem de altíssima durabilidade (0.72x dreno), com sinergia biológica para cabeleiras/pelagens densas.',
    maos_pernas: `Sinais de Mão (${phys.handSignSpec.label}) + ${phys.activeFingerCount}/5 Dedos Nervosos: +${phys.arcanePrepBonusPct}% AP e ${phys.eneTransferSpeedPct}% de transferência corporal.`,
  };

  const isAnatomyNodeActive = (nodeId: AnatomyNodeId) => {
    if (nodeId === 'cerebro') return enePhysiology.mode === 'cerebro';
    if (nodeId === 'musculos') return enePhysiology.mode === 'musculos';
    if (nodeId === 'pele') return enePhysiology.mode === 'pele';
    if (nodeId === 'pelos_cabelos') return enePhysiology.mode === 'pelos_cabelos';
    if (nodeId === 'olhos') return eneZone === 'OLHOS' || activeAnatomyNode === 'olhos';
    return eneZone === 'MAOS' || eneZone === 'PERNAS' || activeAnatomyNode === 'maos_pernas';
  };

  return (
    <section
      data-testid="ene-dance-rpg-screen"
      className="rpg-screen-backdrop flex-1 min-h-0 h-full flex flex-col gap-3 p-3 overflow-hidden"
    >
      {/* =================================================================== */}
      {/* BARRA SUPERIOR DE SUB-ABAS BISELADAS PRATEADAS (LARGURA TOTAL)      */}
      {/* =================================================================== */}
      <div
        data-testid="ene-subtabs-bar"
        className="grid grid-cols-1 md:grid-cols-3 gap-2 shrink-0"
      >
        {(
          [
            { id: 'ARCANE', label: '1. FISIOLOGIA DE ENE & MAGIAS ARCANAS' },
            { id: 'DANCE', label: '2. A DANÇA (CONJURAÇÃO)' },
            { id: 'KIT', label: '3. KIT DE COMBATE & EQUAÇÕES' },
          ] as { id: EneSubTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`ene-subtab-${tab.id.toLowerCase()}`}
            onClick={() => {
              onPlaySfx('slide');
              setActiveSubTab(tab.id);
            }}
            className={`rpg-nav-btn py-2 px-3 text-[15px] text-center cursor-pointer ${
              activeSubTab === tab.id ? 'active' : ''
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* =================================================================== */}
      {/* VIEW 1: FISIOLOGIA DE ENE & MAGIAS ARCANAS (3 JANELAS .rpg-window)  */}
      {/* =================================================================== */}
      {activeSubTab === 'ARCANE' ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[32fr_34fr_34fr] gap-3 overflow-hidden">
          {/* --------------------------------------------------------------- */}
          {/* JANELA ESQUERDA: OS 6 MODOS FISIOLÓGICOS REAIS + CONDUTORES     */}
          {/* --------------------------------------------------------------- */}
          <div className="rpg-window p-3 flex flex-col min-h-0 overflow-y-auto gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/40 shrink-0">
              <h3 className="rpg-title text-[17px]">OS 6 MODOS FISIOLÓGICOS DE ENE</h3>
              <span className="text-[14px] font-bold text-[#7ee8fa] [text-shadow:2px_2px_0px_#000] shrink-0">
                {character.name}
              </span>
            </div>

            {/* Modos 1 a 4 (Músculos, Pele, Pelos/Cabelos, Paradoxo do Cérebro) */}
            <div className="space-y-1.5">
              {ENE_PHYSIOLOGY_MODES.map((m) => {
                const isActive = enePhysiology.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`ene-mode-${m.id}`}
                    onClick={() => selectMode(m.id)}
                    className={`rpg-roster-plate !flex-col !items-stretch w-full px-3 py-2 text-left cursor-pointer ${
                      isActive ? 'active' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-[15px] font-bold text-white [text-shadow:2px_2px_0px_#000]">
                        {m.title}
                      </span>
                      <span className="text-[14px] font-bold text-[#ebd084] tabular-nums shrink-0 [text-shadow:2px_2px_0px_#000]">
                        {m.requiresFullRelaxation
                          ? enePhysiology.relaxationPct >= 100
                            ? 'ATIVO'
                            : `${enePhysiology.relaxationPct}%`
                          : `${m.eneDrainMult.toFixed(2)}x ENE`}
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-[#c5d4e2] mt-0.5 [text-shadow:1px_1px_0px_#000]">
                      {m.subtitle}
                    </div>
                  </button>
                );
              })}

              {/* Controle de Sinergia Biológica de Pelos & Cabelos */}
              {enePhysiology.mode === 'pelos_cabelos' ? (
                <div className="px-3 py-2 bg-[#141e2c] border border-[#8c9fae]/60 flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[#d7e2ee] [text-shadow:1px_1px_0px_#000]">
                    Sinergia Biológica (Pelagem Densa / Homens-Ursos de Ganda Grabê)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEnePhysiology({
                        denseHairOrFurBonus: !enePhysiology.denseHairOrFurBonus,
                      })
                    }
                    className={`rpg-btn px-2.5 py-1 text-[14px] shrink-0 cursor-pointer ${
                      enePhysiology.denseHairOrFurBonus || naturalHairSynergy ? 'active' : ''
                    }`}
                  >
                    {enePhysiology.denseHairOrFurBonus || naturalHairSynergy ? 'ATIVA' : 'ATIVAR'}
                  </button>
                </div>
              ) : null}

              {/* Paradoxo do Cérebro: Controle de Meditação & Relaxamento Total (DARK, ZERO CREME) */}
              <div className="px-3 py-2 bg-[#121b28] border border-[#8c9fae]/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-[#7ee8fa]" />
                    Relaxamento Muscular (Cérebro)
                  </span>
                  <span
                    className={`text-[15px] font-bold tabular-nums [text-shadow:2px_2px_0px_#000] ${
                      enePhysiology.relaxationPct >= 100 ? 'text-[#7ef2a6]' : 'text-[#ebd084]'
                    }`}
                  >
                    {enePhysiology.relaxationPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={enePhysiology.relaxationPct}
                    onChange={(e) =>
                      onUpdateEnePhysiology({ relaxationPct: Number(e.target.value) })
                    }
                    className="flex-1 accent-[#ebd084] cursor-pointer"
                  />
                  <button
                    type="button"
                    data-testid="meditate-100-btn"
                    onClick={() => {
                      onPlaySfx('confirm');
                      onUpdateEnePhysiology({ mode: 'cerebro', relaxationPct: 100 });
                      setActiveAnatomyNode('cerebro');
                    }}
                    className="rpg-nav-btn px-2.5 py-1 text-[14px] shrink-0 cursor-pointer"
                  >
                    Meditar (100%)
                  </button>
                </div>
              </div>
            </div>

            {/* Modo 5: Sinais de Mão */}
            <div className="pt-2 border-t border-[#8c9fae]/40 space-y-1.5">
              <span className="rpg-label text-[14px] uppercase block">
                5. Sinais de Mão (Acúmulo &amp; Deslocamento)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {HAND_SIGNS.map((sign) => (
                  <button
                    key={sign.id}
                    type="button"
                    data-testid={`handsign-${sign.id}`}
                    onClick={() => {
                      onPlaySfx('slide');
                      onUpdateEnePhysiology({ handSign: sign.id });
                      setActiveAnatomyNode('maos_pernas');
                    }}
                    className={`rpg-btn px-2 py-1.5 text-[14px] text-left cursor-pointer ${
                      enePhysiology.handSign === sign.id ? 'active' : ''
                    }`}
                  >
                    <div className="truncate">{sign.label.split(' (')[0]}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Modo 6: Tatuagens Dinâmicas & Olhos */}
            <div className="pt-2 border-t border-[#8c9fae]/40 space-y-1.5">
              <span className="rpg-label text-[14px] uppercase block">
                6. Tatuagens Dinâmicas &amp; Olhos
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="ene-tattoos-btn"
                  onClick={() => {
                    onPlaySfx('confirm');
                    onShiftBodyEne('MARCA');
                  }}
                  className={`rpg-btn px-2.5 py-1.5 text-[14px] text-left inline-flex items-center gap-1.5 cursor-pointer ${
                    eneZone === 'MARCA' ? 'active' : ''
                  }`}
                >
                  <Flame className="w-4 h-4 text-[#ebd084] shrink-0" />
                  <span className="truncate">Tatuagem Ativa</span>
                </button>
                <button
                  type="button"
                  data-testid="ene-eyes-btn"
                  onClick={() => {
                    onPlaySfx('confirm');
                    onShiftBodyEne('OLHOS');
                    setActiveAnatomyNode('olhos');
                  }}
                  className={`rpg-btn px-2.5 py-1.5 text-[14px] text-left inline-flex items-center gap-1.5 cursor-pointer ${
                    eneZone === 'OLHOS' ? 'active' : ''
                  }`}
                >
                  <Eye className="w-4 h-4 text-[#7ee8fa] shrink-0" />
                  <span className="truncate">Olhos / Espírito</span>
                </button>
              </div>
              <p className="text-[14px] font-semibold text-[#c5d4e2] leading-snug [text-shadow:1px_1px_0px_#000]">
                Tatuagens acendem exatamente onde a ENE se concentra; nos olhos, a pupila assume a forma do espírito interior.
              </p>
            </div>

            {/* Condutores Leves */}
            <div className="pt-2 border-t border-[#8c9fae]/40 space-y-1.5">
              <span className="rpg-label text-[14px] uppercase block">
                Condutores Leves (Anéis, Pulseiras, Luvas Finas)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {LIGHT_CONDUCTORS.map((cond) => (
                  <button
                    key={cond.id}
                    type="button"
                    data-testid={`ene-conductor-${cond.id}`}
                    onClick={() => {
                      onPlaySfx('slide');
                      onUpdateEnePhysiology({ conductor: cond.id });
                    }}
                    className={`rpg-btn px-2 py-1.5 text-[14px] text-left cursor-pointer ${
                      enePhysiology.conductor === cond.id ? 'active' : ''
                    } ${cond.isHeavyGauntletPenalty ? '!border-[#ff8f9c]' : ''}`}
                  >
                    <div className="truncate">{cond.label.split(' (')[0]}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Impacto Fisiológico em Tempo Real (Linhas Tabulares Limpas — SEM 6 caixinhas) */}
            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Impacto Fisiológico em Tempo Real
              </span>
              <div className="rpg-stat-row">
                <span className="rpg-label">Modificador Físico (AD)</span>
                <span className="rpg-value">{Math.round(phys.adMult * 100)}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Magia Arcana (AP)</span>
                <span className="rpg-value !text-[#7ee8fa]">{Math.round(phys.apMult * 100)}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Bônus AR / MR</span>
                <span className="rpg-value">
                  {phys.arBonus >= 0 ? `+${phys.arBonus}` : phys.arBonus} AR / +{phys.mrBonus} MR
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Velocidade Transf. ENE</span>
                <span className="rpg-value">{phys.eneTransferSpeedPct}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Crítico / Custo ENE</span>
                <span className="rpg-value">
                  +{phys.critBonusPct}% Crit • {phys.eneCostMult.toFixed(2)}x ENE
                </span>
              </div>
            </div>

            {phys.warning ? (
              <div className="px-2.5 py-2 bg-[#3b121b] border border-[#ff8f9c] text-[14px] font-bold text-[#ffd6dc] flex items-start gap-2 [text-shadow:1px_1px_0px_#000]">
                <AlertTriangle className="w-4 h-4 text-[#ebd084] shrink-0 mt-0.5" />
                <span>{phys.warning}</span>
              </div>
            ) : null}
          </div>

          {/* --------------------------------------------------------------- */}
          {/* JANELA CENTRAL: FOCO ANATÔMICO & 5 DEDOS NERVOSOS (ZERO SVG!)   */}
          {/* --------------------------------------------------------------- */}
          <div
            data-testid="ene-anatomy-center-window"
            className="rpg-window p-3 flex flex-col min-h-0 gap-3 overflow-y-auto"
          >
            {/* Cabeçalho + Upload de Diagrama Krita (somente no Modo Edição) */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/40 shrink-0">
              <h3 className="rpg-title text-[17px]">FOCO ANATÔMICO &amp; 5 DEDOS</h3>
              {editMode ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={diagramInputRef}
                    type="file"
                    accept="image/png,image/webp,image/jpeg,image/gif"
                    onChange={handleUploadDiagram}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="upload-krita-diagram-btn"
                    onClick={() => diagramInputRef.current?.click()}
                    className="rpg-btn px-2 py-1 text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#ebd084]" />
                    Subir Diagrama Krita .PNG
                  </button>
                  {customDiagram ? (
                    <button
                      type="button"
                      onClick={handleResetDiagram}
                      title="Restaurar retrato padrão"
                      className="rpg-btn px-2 py-1 text-[14px] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#ebd084]" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Metade Superior: Retrato 2D do Personagem flanqueado por 6 seletores anatômicos limpos */}
            <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-2 items-center shrink-0">
              {/* 3 Seletores Esquerdos: Cérebro, Olhos, Músculos */}
              <div className="flex flex-col gap-2">
                {ANATOMY_LEFT_NODES.map((node) => {
                  const active = isAnatomyNodeActive(node.id);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      data-testid={`hotspot-${node.id}`}
                      onClick={() => selectAnatomyNode(node.id)}
                      className={`rpg-nav-btn px-2.5 py-2 text-left cursor-pointer ${
                        active ? 'active' : ''
                      }`}
                    >
                      <div className="text-[15px] font-bold text-white leading-tight [text-shadow:2px_2px_0px_#000]">
                        {node.label}
                      </div>
                      <div className="text-[14px] font-semibold text-[#ebd084] leading-tight mt-0.5 [text-shadow:1px_1px_0px_#000]">
                        {node.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Retrato 2D Autoral do Personagem (ou Diagrama Krita enviado) — ZERO boneco <svg> */}
              <div className="relative h-[240px] border-2 border-[#8c9fae] bg-gradient-to-b from-[#1a2638] to-[#0b1018] shadow-[inset_1px_1px_0px_#c5d4e0,inset_-1px_-1px_0px_#3a4654] overflow-hidden flex items-center justify-center">
                <img
                  data-testid="ene-character-portrait"
                  src={customDiagram ? customDiagram.url : getCharacterPngPath(character.id)}
                  alt={`Foco anatômico de ENE — ${character.name}`}
                  className="w-full h-full object-contain object-top drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] select-none"
                />
                <div className="absolute bottom-0 inset-x-0 bg-[#0b111b]/90 border-t border-[#8c9fae]/60 px-2 py-1 text-center">
                  <span className="text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                    {phys.statusHeadline}
                  </span>
                </div>
                {uploadNotice ? (
                  <div className="absolute top-1.5 right-1.5 bg-[#0e1623]/95 border border-[#ebd084] px-2 py-0.5 text-[14px] font-bold text-[#ebd084]">
                    {uploadNotice}
                  </div>
                ) : null}
              </div>

              {/* 3 Seletores Direitos: Pele, Pelos/Cabelos, Mãos/Pernas */}
              <div className="flex flex-col gap-2">
                {ANATOMY_RIGHT_NODES.map((node) => {
                  const active = isAnatomyNodeActive(node.id);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      data-testid={`hotspot-${node.id}`}
                      onClick={() => selectAnatomyNode(node.id)}
                      className={`rpg-nav-btn px-2.5 py-2 text-right cursor-pointer ${
                        active ? 'active' : ''
                      }`}
                    >
                      <div className="text-[15px] font-bold text-white leading-tight [text-shadow:2px_2px_0px_#000]">
                        {node.label}
                      </div>
                      <div className="text-[14px] font-semibold text-[#ebd084] leading-tight mt-0.5 [text-shadow:1px_1px_0px_#000]">
                        {node.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nota Ativa da Região Anatômica (DARK, ZERO CREME) */}
            <div className="px-3 py-2 bg-[#121b28] border border-[#8c9fae]/60 shrink-0">
              <p className="rpg-text text-[14px] leading-snug">
                {anatomyNodeSummary[activeAnatomyNode]}
              </p>
            </div>

            {/* Metade Inferior: 5 DEDOS NERVOSOS como 5 Barras Horizontais Biseladas de RPG (ZERO mão palito SVG) */}
            <div className="pt-2 border-t border-[#8c9fae]/40 flex-1 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rpg-label text-[14px] uppercase inline-flex items-center gap-1.5">
                  <Hand className="w-4 h-4 text-[#ebd084]" />
                  5 Dedos Nervosos (Micro-Gatilhos Arcanos)
                </span>
                <span className="text-[14px] font-bold text-[#7ee8fa] tabular-nums [text-shadow:2px_2px_0px_#000]">
                  {phys.activeFingerCount}/5 ATIVOS
                </span>
              </div>

              <div className="space-y-1.5">
                {FINGER_NERVES.map((finger) => {
                  const isActive = enePhysiology.activeFingers.includes(finger.id);
                  return (
                    <button
                      key={finger.id}
                      type="button"
                      data-testid={`finger-toggle-${finger.id}`}
                      onClick={() => toggleFinger(finger.id)}
                      className={`rpg-roster-plate w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                        isActive ? 'active' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-white [text-shadow:2px_2px_0px_#000]">
                          {finger.label}
                          <span className="text-[14px] font-semibold text-[#b8c7d8] ml-2">
                            • {finger.nerveAxis}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 text-[14px] font-bold text-[#ebd084] tabular-nums [text-shadow:2px_2px_0px_#000]">
                        +{finger.arcanePrepBonusPct}% AP
                        {finger.eneCostDiscountPct > 0 ? ` • -${finger.eneCostDiscountPct}% ENE` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* --------------------------------------------------------------- */}
          {/* JANELA DIREITA: CATÁLOGO DE MAGIAS ARCANAS & DETALHES (DARK)    */}
          {/* --------------------------------------------------------------- */}
          <div className="rpg-window p-3 flex flex-col min-h-0 gap-2.5 overflow-hidden">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/40 shrink-0">
              <h3 className="rpg-title text-[17px]">MAGIAS ARCANAS (18º ➔ 1º)</h3>
              <Sparkles className="w-4 h-4 text-[#7ee8fa] shrink-0" />
            </div>

            {/* Busca e Faixas de Rank */}
            <div className="shrink-0 space-y-1.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#ebd084] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={arcaneSearch}
                  onChange={(e) => setArcaneSearch(e.target.value)}
                  placeholder="Filtrar entre as 18 Magias Arcanas..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#0d141f] border-2 border-[#8c9fae] text-[14px] font-semibold text-white placeholder-[#7f93a8] focus:outline-none focus:border-[#ebd084]"
                />
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'ALL', label: 'Todas' },
                    { id: 'LOW', label: '18º–11º' },
                    { id: 'MID', label: '10º–6º' },
                    { id: 'HIGH', label: '5º–1º' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setArcaneRankBand(b.id)}
                    className={`rpg-btn py-1 text-[14px] text-center cursor-pointer ${
                      arcaneRankBand === b.id ? 'active' : ''
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista Rolável das 18 Magias Arcanas */}
            <div className="flex-1 min-h-[140px] overflow-y-auto space-y-1.5 pr-1">
              {filteredArcanes.map((magic) => {
                const isSelected = magic.id === selectedArcane.id;
                const realCost = Math.round(magic.eneCost * phys.eneCostMult);
                return (
                  <button
                    key={magic.id}
                    type="button"
                    data-testid={`arcane-row-${magic.id}`}
                    onClick={() => {
                      onPlaySfx('slide');
                      setSelectedArcaneId(magic.id);
                    }}
                    className={`rpg-roster-plate w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isSelected ? 'active' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate [text-shadow:2px_2px_0px_#000]">
                        {magic.rank}º • {magic.name}
                      </div>
                      <div className="text-[14px] font-semibold text-[#b8c7d8] truncate [text-shadow:1px_1px_0px_#000]">
                        {magic.group} • {magic.rangeBlocks.toFixed(1)}B
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                        [{magic.tier}]
                      </div>
                      <div className="text-[14px] font-bold text-[#7ee8fa] tabular-nums [text-shadow:1px_1px_0px_#000]">
                        {realCost} ENE
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detalhes da Magia Arcana Selecionada (DARK .rpg-window, ZERO bloco creme) */}
            <div
              data-testid="arcane-detail-panel"
              className="pt-2.5 border-t-2 border-[#8c9fae]/55 space-y-2 shrink-0 max-h-[48%] overflow-y-auto pr-1"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="rpg-label text-[14px] uppercase block">
                    Rank #{selectedArcane.rank}º • {selectedArcane.group}
                  </span>
                  <h4 className="rpg-title text-[20px] leading-tight mt-0.5">
                    {selectedArcane.name}
                  </h4>
                </div>
                <span className="text-[16px] font-bold text-[#ebd084] shrink-0 [text-shadow:2px_2px_0px_#000]">
                  [{selectedArcane.tier}]
                </span>
              </div>

              <div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Custo Real de ENE</span>
                  <span className="rpg-value !text-[#7ee8fa]">
                    {Math.round(selectedArcane.eneCost * phys.eneCostMult)} ENE
                  </span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Alcance em Blocos</span>
                  <span className="rpg-value">
                    {selectedArcane.rangeBlocks.toFixed(1)}B ({(selectedArcane.rangeBlocks * 0.45).toFixed(1)}m)
                  </span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Multiplicador Fisiológico</span>
                  <span className="rpg-value">{Math.round(phys.apMult * 100)}% AP</span>
                </div>
                <div className="rpg-stat-row">
                  <span className="rpg-label">Gatilho Nervoso / Condição</span>
                  <span className="rpg-value text-right max-w-[58%]">
                    {selectedArcane.condition}
                  </span>
                </div>
              </div>

              <p className="rpg-text text-[15px] leading-relaxed">{selectedArcane.desc}</p>

              <p className="text-[14px] font-semibold text-[#b8c7d8] pt-1 border-t border-[#8c9fae]/30 [text-shadow:1px_1px_0px_#000]">
                Lei dos 72 Ramos: Humanos suportam até 1/4 do poder de um Ganki (Exceção: Marx no Sanctus Espiritual).
              </p>
            </div>
          </div>
        </div>
      ) : activeSubTab === 'DANCE' ? (
        /* =================================================================== */
        /* VIEW 2: A DANÇA (CONJURAÇÃO CORPORAL) — 2 JANELAS .rpg-window       */
        /* =================================================================== */
        <div
          data-testid="ene-dance-conjuration-view"
          className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-hidden"
        >
          {/* Janela Esquerda: Foco Corporal de ENE & Lei da Dimensão Arcana */}
          <div className="rpg-window p-4 flex flex-col min-h-0 overflow-y-auto gap-3">
            <div className="pb-2 border-b border-[#8c9fae]/45">
              <h3 className="rpg-title text-[20px]">1. FOCO CORPORAL DE ENE</h3>
              <p className="text-[14px] font-semibold text-[#c5d4e2] mt-0.5 [text-shadow:1px_1px_0px_#000]">
                Sincronizado em tempo real com o combate 3D de {character.name}.
              </p>
            </div>

            <div className="space-y-2">
              {ENE_ZONES.map((z) => {
                const isActive = eneZone === z.id;
                const displayTitle =
                  z.id === 'MAOS' ? 'MÃOS (Sinais de Mão & 5 Dedos Nervosos)' : z.shortTitle;
                return (
                  <button
                    key={z.id}
                    type="button"
                    data-testid={`dance-zone-${z.id.toLowerCase()}`}
                    onClick={() => onShiftBodyEne(z.id)}
                    className={`rpg-roster-plate !flex-col !items-stretch w-full px-3.5 py-2.5 text-left cursor-pointer ${
                      isActive ? 'active' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-[16px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                        {displayTitle}
                      </span>
                      {isActive ? (
                        <span className="text-[14px] font-bold text-[#7ef2a6] inline-flex items-center gap-1 [text-shadow:2px_2px_0px_#000]">
                          <Check className="w-4 h-4" /> ATIVO
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[14px] font-semibold text-white mt-0.5 [text-shadow:1px_1px_0px_#000]">
                      {z.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#8c9fae]/40 space-y-2">
              <div className="flex items-center gap-2">
                <Wind className="w-5 h-5 text-[#7ee8fa]" />
                <span className="rpg-label text-[15px] uppercase">
                  Lei Canônica: Dimensão Arcana (&ldquo;Vento&rdquo;) &amp; Bexiga de ENE
                </span>
              </div>
              <p className="rpg-text text-[15px] leading-relaxed">
                Em Aenara, <strong className="text-[#ebd084]">A Dança</strong> não utiliza runas soltas nem verbos mágicos abstratos: ela é escrita corporal exata composta por <strong className="text-white">1º Pose Inicial + 2º Passos/Adjetivos + 3º Ponto Final Obrigatório</strong>.
              </p>
              <p className="rpg-text text-[15px] leading-relaxed">
                Cada passo arrastado puxa energia da <strong className="text-[#7ee8fa]">Dimensão Arcana (&ldquo;vento&rdquo;)</strong> diretamente para a <strong className="text-[#ebd084]">Bexiga de ENE</strong> do conjurador. Somente o Ponto Final Obrigatório fecha o circuito e dispara a <strong className="text-white">Magia Arcana</strong> com <strong className="text-[#7ee8fa]">Impulso Vetorial</strong> real.
              </p>
            </div>
          </div>

          {/* Janela Direita: Construtor Interativo d'A Dança */}
          <div className="rpg-window p-4 flex flex-col min-h-0 overflow-y-auto gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/45">
              <div>
                <h3 className="rpg-title text-[20px]">2. A DANÇA — CONJURAÇÃO CORPORAL</h3>
                <p className="text-[14px] font-semibold text-[#c5d4e2] mt-0.5 [text-shadow:1px_1px_0px_#000]">
                  1º Pose Inicial + 2º Passos/Adjetivos + 3º Ponto Final Obrigatório
                </p>
              </div>
              <button
                type="button"
                onClick={clearDanceSentence}
                className="rpg-btn px-3 py-1.5 text-[14px] cursor-pointer shrink-0"
              >
                Limpar
              </button>
            </div>

            {/* Passos Interativos da Dança */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="dance-step-pose"
                onClick={() => addDanceStep('1º Pose Inicial (Abertura do Vento)')}
                className="rpg-nav-btn py-2.5 px-3 text-[15px] text-center cursor-pointer"
              >
                1º Pose Inicial
              </button>
              <button
                type="button"
                data-testid="dance-step-soft"
                onClick={() => addDanceStep('2º Passo Suave — Polvo do Pacífico')}
                className="rpg-nav-btn py-2.5 px-3 text-[15px] text-center cursor-pointer"
              >
                2º Passo Suave
              </button>
              <button
                type="button"
                data-testid="dance-step-heavy"
                onClick={() => addDanceStep('2º Passo Pesado — Polvo do Atlântico')}
                className="rpg-nav-btn py-2.5 px-3 text-[15px] text-center cursor-pointer"
              >
                2º Passo Pesado
              </button>
            </div>

            <button
              type="button"
              data-testid="dance-finish-btn"
              onClick={finishDanceSentence}
              className="rpg-nav-btn active w-full py-3 px-4 text-[16px] text-center cursor-pointer"
            >
              3º EXECUTAR PONTO FINAL OBRIGATÓRIO (IMPULSO VETORIAL)
            </button>

            {/* Leitura da Sequência e Retorno Arcano */}
            <div className="p-3.5 bg-[#101824] border-2 border-[#8c9fae] space-y-2">
              <span className="rpg-label text-[14px] uppercase block">
                Fluxo da Bexiga de ENE &amp; Impulso Vetorial
              </span>
              <p
                data-testid="dance-feedback-text"
                className={`text-[15px] font-semibold leading-relaxed [text-shadow:2px_2px_0px_#000] ${
                  danceFeedback.kind === 'done'
                    ? 'text-[#7ef2a6]'
                    : danceFeedback.kind === 'error'
                      ? 'text-[#ff8f9c]'
                      : 'text-white'
                }`}
              >
                {danceFeedback.text}
              </p>
            </div>

            {/* Resumo Tabular da Conjuração Atual */}
            <div className="pt-2 border-t border-[#8c9fae]/40">
              <span className="rpg-label text-[14px] uppercase block mb-1">
                Parâmetros Reais da Conjuração ({character.name})
              </span>
              <div className="rpg-stat-row">
                <span className="rpg-label">Passos na Frase Atual</span>
                <span className="rpg-value">{danceSteps.length} passo(s)</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Bônus de Preparação (5 Dedos + Sinal)</span>
                <span className="rpg-value !text-[#7ee8fa]">+{phys.arcanePrepBonusPct}% AP</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Transferência Corporal de ENE</span>
                <span className="rpg-value">{phys.eneTransferSpeedPct}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Potência Base de Impulso Vetorial</span>
                <span className="rpg-value !text-[#ebd084]">{computedSkillAp} AP</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =================================================================== */
        /* VIEW 3: KIT DE COMBATE & EQUAÇÕES — 2 JANELAS .rpg-window           */
        /* =================================================================== */
        <div
          data-testid="ene-kit-equations-view"
          className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-hidden"
        >
          {/* Janela Esquerda: Kit Canônico de Combate do Personagem */}
          <div className="rpg-window p-4 flex flex-col min-h-0 overflow-y-auto gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8c9fae]/45">
              <div>
                <h3 className="rpg-title text-[20px]">KIT DE COMBATE — {character.name}</h3>
                <span className="text-[14px] font-semibold text-[#7ee8fa] [text-shadow:1px_1px_0px_#000]">
                  Fisiologia Ativa: {phys.statusHeadline}
                </span>
              </div>
              <button
                type="button"
                data-testid="toggle-kit-math-btn"
                onClick={() => setShowMath((v) => !v)}
                className="rpg-nav-btn active px-3 py-1.5 text-[14px] shrink-0 cursor-pointer"
              >
                [SHIFT]: {showMath ? 'DETALHADO' : 'RESUMIDO'}
              </button>
            </div>

            {/* Passiva de Identidade */}
            <div className="pb-3 border-b border-[#8c9fae]/35 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rpg-label text-[16px] inline-flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#ebd084]" />
                  PASSIVA DE IDENTIDADE — {character.name}
                </span>
                <span className="text-[14px] font-bold text-[#7ee8fa] [text-shadow:2px_2px_0px_#000]">
                  Foco: {eneZone === 'MAOS' ? 'MÃOS (5 Dedos)' : eneZone}
                </span>
              </div>
              <p className="rpg-text text-[15px]">{character.ref}.</p>
              {showMath ? (
                <p className="text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                  Escalonamento: 115% AD ({Math.round(character.stats.forca * phys.adMult)}) + 40%
                  Magia Arcana/ENE ({Math.round(character.stats.ene * phys.apMult)}) • Transferência{' '}
                  {phys.eneTransferSpeedPct}%.
                </p>
              ) : null}
            </div>

            {/* Habilidade 1 [Q] */}
            <div className="pb-3 border-b border-[#8c9fae]/35 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rpg-label text-[16px]">
                  HABILIDADE 1 [Q] — GOLPE DE ABERTURA &amp; ATRITO
                </span>
                <span className="text-[14px] font-bold text-[#c5d4e2] tabular-nums [text-shadow:2px_2px_0px_#000]">
                  15 EST • 0.45s
                </span>
              </div>
              <p className="rpg-text text-[15px]">
                Desfere um ataque direcional que força o cruzamento de lâminas, valida distância real em Blocos e quebra a guarda do oponente.
              </p>
              {showMath ? (
                <p className="text-[14px] font-bold text-[#ebd084] [text-shadow:2px_2px_0px_#000]">
                  Causa {computedSkillAd} AD ({Math.round(phys.adMult * 100)}% fisiologia). Com ENE em MÃOS (Sinais de Mão &amp; 5 Dedos Nervosos), ignora 25% da Armadura [AR].
                </p>
              ) : null}
            </div>

            {/* Habilidade 2 [E] — 100% Canônica (A Dança + Dimensão Arcana + Impulso Vetorial) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rpg-label text-[16px]">
                  HABILIDADE 2 [E] — A DANÇA &amp; IMPULSO VETORIAL ARCANO
                </span>
                <span className="text-[14px] font-bold text-[#7ee8fa] tabular-nums [text-shadow:2px_2px_0px_#000]">
                  {Math.round(25 * phys.eneCostMult)} ENE • 7.0m
                </span>
              </div>
              <p className="rpg-text text-[15px]">
                Executa a sequência completa d&apos;A Dança (1º Pose Inicial + 2º Passos/Adjetivos + 3º Ponto Final Obrigatório), puxando energia da Dimensão Arcana (&ldquo;vento&rdquo;) para a bexiga de ENE e liberando Magia Arcana com Impulso Vetorial.
              </p>
              {showMath ? (
                <p className="text-[14px] font-bold text-[#7ee8fa] [text-shadow:2px_2px_0px_#000]">
                  Causa {computedSkillAp} AP com {phys.activeFingerCount} dedo(s) nervoso(s) e selo{' '}
                  {phys.handSignSpec.label}. Após micro-espaçamento perfeito, converte 35% em Dano Verdadeiro [Real].
                </p>
              ) : null}
            </div>
          </div>

          {/* Janela Direita: Equações Reais de Combate (Lei 1 & Lei 2) */}
          <div className="rpg-window p-4 flex flex-col min-h-0 overflow-y-auto gap-3">
            <div className="pb-2 border-b border-[#8c9fae]/45">
              <h3 className="rpg-title text-[20px]">EQUAÇÕES REAIS DE COMBATE</h3>
              <p className="text-[14px] font-semibold text-[#c5d4e2] mt-0.5 [text-shadow:1px_1px_0px_#000]">
                Cálculo determinístico aplicado diretamente ao motor 3D (Zero números decorativos).
              </p>
            </div>

            <div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Ataque Físico [AD] Escalonado</span>
                <span className="rpg-value">{computedSkillAd} AD</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Magia Arcana [AP] Escalonada</span>
                <span className="rpg-value !text-[#7ee8fa]">{computedSkillAp} AP</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Mitigação Física [AR]</span>
                <span className="rpg-value">
                  {effectiveAr} AR ({arMitPct}% redução)
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Resistência Mágica [MR]</span>
                <span className="rpg-value">
                  {effectiveMr} MR ({mrMitPct}% redução)
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Velocidade de Transferência ENE</span>
                <span className="rpg-value">{phys.eneTransferSpeedPct}%</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Condutor Equipado</span>
                <span className="rpg-value">{phys.conductorSpec.label.split(' (')[0]}</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Selo Manual &amp; Dedos Ativos</span>
                <span className="rpg-value">
                  {phys.handSignSpec.label.split(' (')[0]} • {phys.activeFingerCount}/5
                </span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Multiplicador de Custo ENE</span>
                <span className="rpg-value">{phys.eneCostMult.toFixed(2)}x</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#8c9fae]/40 space-y-1.5">
              <span className="rpg-label text-[14px] uppercase block">
                Multiplicadores Anatômicos &amp; Crítico Determinístico
              </span>
              <div className="rpg-stat-row">
                <span className="rpg-label">Cabeça (Acerto Vital)</span>
                <span className="rpg-value">+5% Base (+22% AD / +12% AP) • 5% Stun</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Torso / Costas</span>
                <span className="rpg-value">+3% Dano Final / +2% + Emboscada</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Pernas / Braços</span>
                <span className="rpg-value">+1% Dano (Afeta MS / AS)</span>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label">Crítico Determinístico</span>
                <span className="rpg-value">+0.6x Dano a cada 10% (Contagem Exata)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
