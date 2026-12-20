/**
 * Pure Physiological ENE Manipulation & Light Conductors Engine for "Aenara (Wid)" v5.8.
 *
 * Implements the 6 real anatomical modes of ENE manipulation with zero decorative numbers:
 *  1. Músculos (Enrijecimento): boosts physical armor & AD impact, rapidly drains ENE if sustained.
 *  2. Pele: direct surface cut/abrasion & bleed resistance.
 *  3. Pelos e Cabelos: durable defensive ENE storage (natural biological bonus for dense hair/fur).
 *  4. Paradoxo do Cérebro (Relaxamento Absoluto): requires 100% muscular relaxation via meditation;
 *     unlocks extraordinary Arcane Magic (AP), precision, and sensory calculation even for low-STR users.
 *  5. Sinais de Mão & 5 Dedos Nervosos: palm/fist/crossed hand seals accelerate ENE accumulation & routing;
 *     each of the 5 fingers links to a specific nerve terminal acting as an Arcane Magic micro-trigger.
 *  6. Condutores Leves (Anéis, Pulseiras, Luvas de Tecido/Couro Fino — NOT thick gauntlets):
 *     increase ENE transfer velocity between body points.
 */

export type EnePhysiologyModeId =
  | 'musculos'
  | 'pele'
  | 'pelos_cabelos'
  | 'cerebro';

export type HandSignId =
  | 'livre'
  | 'palmas_juntas'
  | 'punhos_fechados'
  | 'sinais_cruzados';

export type FingerNerveId =
  | 'polegar'
  | 'indicador'
  | 'medio'
  | 'anelar'
  | 'minimo';

export type LightConductorId =
  | 'nenhum'
  | 'anel_prata'
  | 'pulseira_cobre'
  | 'luvas_couro_fino'
  | 'conjunto_condutor'
  | 'manopla_grossa';

export interface EnePhysiologyModeSpec {
  id: EnePhysiologyModeId;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  adMult: number;
  apMult: number;
  arBonus: number;
  mrBonus: number;
  msMult: number;
  critBonusPct: number;
  cdReductionBonusPct: number;
  bleedResistPct: number;
  eneDrainMult: number;
  requiresFullRelaxation?: boolean;
  hairSpeciesBonusAr?: number;
  hairSpeciesBonusMr?: number;
  description: string;
  tradeoff: string;
  accentClass: string;
}

export interface HandSignSpec {
  id: HandSignId;
  label: string;
  accumulationSpeedPct: number;
  transferSpeedPct: number;
  apBonusPct: number;
  summary: string;
}

export interface FingerNerveSpec {
  id: FingerNerveId;
  label: string;
  nerveAxis: string;
  arcanePrepBonusPct: number;
  eneCostDiscountPct: number;
  critBonusPct: number;
  effectText: string;
}

export interface LightConductorSpec {
  id: LightConductorId;
  label: string;
  category: 'Condutor Leve' | 'Sem Condutor' | 'Bloqueador Pesado';
  transferSpeedPct: number;
  asMult: number;
  isHeavyGauntletPenalty?: boolean;
  weightKg: number;
  summary: string;
}

export interface EnePhysiologyState {
  mode: EnePhysiologyModeId;
  relaxationPct: number; // 0..100 (100% required to channel ENE into Cérebro)
  handSign: HandSignId;
  activeFingers: FingerNerveId[];
  conductor: LightConductorId;
  denseHairOrFurBonus: boolean;
}

export interface EnePhysiologyComputed {
  modeSpec: EnePhysiologyModeSpec;
  handSignSpec: HandSignSpec;
  conductorSpec: LightConductorSpec;
  brainUnlocked: boolean;
  adMult: number;
  apMult: number;
  arBonus: number;
  mrBonus: number;
  msMult: number;
  asMult: number;
  critBonusPct: number;
  cdReductionBonusPct: number;
  bleedResistPct: number;
  eneDrainMult: number;
  eneTransferSpeedPct: number;
  arcanePrepBonusPct: number;
  eneCostMult: number;
  activeFingerCount: number;
  statusHeadline: string;
  warning: string | null;
}

export const ENE_PHYSIOLOGY_MODES: readonly EnePhysiologyModeSpec[] = [
  {
    id: 'musculos',
    order: 1,
    title: '1. ENE nos Músculos (Enrijecimento)',
    shortTitle: 'Músculos (Enrijecimento)',
    subtitle: 'Blindagem muscular + impacto AD bruto',
    adMult: 1.24,
    apMult: 0.94,
    arBonus: 22,
    mrBonus: 4,
    msMult: 0.94,
    critBonusPct: 0,
    cdReductionBonusPct: 0,
    bleedResistPct: 10,
    eneDrainMult: 2.25,
    description:
      'Endurece as fibras musculares como placas de blindagem física e amplifica a força bruta (AD) dos impactos.',
    tradeoff: 'Drena a reserva de ENE rapidamente (2.25x) e enrijece a passada (-6% MS) se mantido sem controle.',
    accentClass: 'text-orange-300',
  },
  {
    id: 'pele',
    order: 2,
    title: '2. ENE na Pele (Camada Superficial)',
    shortTitle: 'Pele (Anti-Corte)',
    subtitle: 'Resistência superficial direta contra cortes e abrasão',
    adMult: 1.0,
    apMult: 1.0,
    arBonus: 18,
    mrBonus: 8,
    msMult: 1.0,
    critBonusPct: 0,
    cdReductionBonusPct: 0,
    bleedResistPct: 45,
    eneDrainMult: 1.15,
    description:
      'Distribui uma película tensa de ENE na epiderme, defletindo cortes rasos, abrasão e sangramentos sem travar os músculos.',
    tradeoff: 'Não amplifica ataque; proteção otimizada para lâminas e atrito superficial.',
    accentClass: 'text-amber-200',
  },
  {
    id: 'pelos_cabelos',
    order: 3,
    title: '3. ENE nos Pelos e Cabelos (Fibra Durável)',
    shortTitle: 'Pelos & Cabelos',
    subtitle: 'Reserva defensiva de altíssima durabilidade',
    adMult: 1.0,
    apMult: 1.04,
    arBonus: 14,
    mrBonus: 16,
    msMult: 1.0,
    critBonusPct: 0,
    cdReductionBonusPct: 5,
    bleedResistPct: 25,
    eneDrainMult: 0.72,
    hairSpeciesBonusAr: 12,
    hairSpeciesBonusMr: 12,
    description:
      'Acumula ENE defensiva de longa duração nos fios, concedendo vantagem biológica natural a raças/personagens com muito pelo ou cabeleira densa (como os Homens-Ursos de Ganda Grabê).',
    tradeoff: 'Menor impacto ofensivo imediato, mas custo de manutenção baixíssimo (0.72x dreno).',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'cerebro',
    order: 4,
    title: '4. Paradoxo do Cérebro (Relaxamento Absoluto)',
    shortTitle: 'Cérebro (100% Relaxado)',
    subtitle: 'Exige 100% de relaxamento muscular via meditação',
    adMult: 0.88,
    apMult: 1.38,
    arBonus: -12,
    mrBonus: 28,
    msMult: 1.02,
    critBonusPct: 20,
    cdReductionBonusPct: 20,
    bleedResistPct: 0,
    eneDrainMult: 1.35,
    requiresFullRelaxation: true,
    description:
      'Como a musculatura humana vive sob tensão constante, a ENE jamais sobe ao cérebro sozinha. Ao atingir 100% de relaxamento muscular, mesmo alguém fisicamente fraco executa cálculos, percepção e Magia Arcana absurdas.',
    tradeoff: 'Bloqueado abaixo de 100% de relaxamento; exige guarda muscular zero (-12 AR física).',
    accentClass: 'text-sky-300',
  },
] as const;

export const HAND_SIGNS: readonly HandSignSpec[] = [
  {
    id: 'livre',
    label: 'Mãos Livres (Sem Selo)',
    accumulationSpeedPct: 0,
    transferSpeedPct: 0,
    apBonusPct: 0,
    summary: 'Fluxo natural sem aceleração gestual.',
  },
  {
    id: 'palmas_juntas',
    label: 'Palmas Juntas (Acúmulo)',
    accumulationSpeedPct: 35,
    transferSpeedPct: 15,
    apBonusPct: 8,
    summary: 'Acelera o acúmulo de ENE nas mãos (+35% acúmulo, +8% Magia Arcana).',
  },
  {
    id: 'punhos_fechados',
    label: 'Punhos Fechados (Compressão)',
    accumulationSpeedPct: 40,
    transferSpeedPct: 10,
    apBonusPct: 5,
    summary: 'Comprime ENE rapidamente nas mãos para impacto ou disparo curto (+40% acúmulo).',
  },
  {
    id: 'sinais_cruzados',
    label: 'Sinais Cruzados (Transmutação)',
    accumulationSpeedPct: 20,
    transferSpeedPct: 55,
    apBonusPct: 14,
    summary: 'Transmuta e desloca ENE entre regiões do corpo com velocidade superior (+55% transferência).',
  },
] as const;

export const FINGER_NERVES: readonly FingerNerveSpec[] = [
  {
    id: 'polegar',
    label: '1. Polegar',
    nerveAxis: 'Âncora de Direção & Vetor',
    arcanePrepBonusPct: 5,
    eneCostDiscountPct: 4,
    critBonusPct: 2,
    effectText: 'Estabiliza o eixo do disparo de Magia Arcana (+5% AP, +2% Crítico).',
  },
  {
    id: 'indicador',
    label: '2. Indicador',
    nerveAxis: 'Foco Perfurante & Mira',
    arcanePrepBonusPct: 6,
    eneCostDiscountPct: 2,
    critBonusPct: 4,
    effectText: 'Concentra a terminação nervosa em ponto único (+6% AP, +4% Crítico).',
  },
  {
    id: 'medio',
    label: '3. Médio',
    nerveAxis: 'Descarga & Ruptura',
    arcanePrepBonusPct: 8,
    eneCostDiscountPct: 0,
    critBonusPct: 2,
    effectText: 'Nervura de descarga direta — maior potência bruta de preparação (+8% AP).',
  },
  {
    id: 'anelar',
    label: '4. Anelar',
    nerveAxis: 'Ressonância & Fluxo',
    arcanePrepBonusPct: 5,
    eneCostDiscountPct: 6,
    critBonusPct: 0,
    effectText: 'Reduz vazamento durante a preparação arcana (-6% custo de ENE).',
  },
  {
    id: 'minimo',
    label: '5. Mínimo',
    nerveAxis: 'Selo de Fechamento',
    arcanePrepBonusPct: 4,
    eneCostDiscountPct: 5,
    critBonusPct: 2,
    effectText: 'Fecha o circuito dos nervos manuais acelerando a liberação (-5% ENE, +2% Crítico).',
  },
] as const;

export const LIGHT_CONDUCTORS: readonly LightConductorSpec[] = [
  {
    id: 'nenhum',
    label: 'Sem Condutor',
    category: 'Sem Condutor',
    transferSpeedPct: 0,
    asMult: 1.0,
    weightKg: 0,
    summary: 'Circulação padrão apenas pela pele e nervos nus.',
  },
  {
    id: 'anel_prata',
    label: 'Anéis Condutores de Prata',
    category: 'Condutor Leve',
    transferSpeedPct: 22,
    asMult: 1.04,
    weightKg: 0.1,
    summary: 'Condutor leve nos dedos: +22% velocidade de transferência de ENE e +4% AS.',
  },
  {
    id: 'pulseira_cobre',
    label: 'Pulseiras Finas de Cobre/Ouro',
    category: 'Condutor Leve',
    transferSpeedPct: 28,
    asMult: 1.05,
    weightKg: 0.2,
    summary: 'Conduz ENE pelos pulsos com baixa inércia (+28% transferência, +5% AS).',
  },
  {
    id: 'luvas_couro_fino',
    label: 'Luvas de Tecido / Couro Fino',
    category: 'Condutor Leve',
    transferSpeedPct: 36,
    asMult: 1.07,
    weightKg: 0.25,
    summary: 'Distribui ENE por todos os 5 dedos sem travar as articulações (+36% transferência, +7% AS).',
  },
  {
    id: 'conjunto_condutor',
    label: 'Conjunto Completo (Anéis + Pulseiras + Luva Fina)',
    category: 'Condutor Leve',
    transferSpeedPct: 52,
    asMult: 1.1,
    weightKg: 0.45,
    summary: 'Máxima condutividade corporal leve: +52% transferência de ENE e +10% AS.',
  },
  {
    id: 'manopla_grossa',
    label: 'Manopla Metálica Grossa (ANTI-CONDUTOR)',
    category: 'Bloqueador Pesado',
    transferSpeedPct: -40,
    asMult: 0.84,
    isHeavyGauntletPenalty: true,
    weightKg: 4.8,
    summary:
      'ERRO FISIOLÓGICO: Manoplas grossas isolam os nervos das mãos e cortam a velocidade de transferência de ENE (-40% transferência, -16% AS)!',
  },
] as const;

export const DEFAULT_ENE_PHYSIOLOGY_STATE: EnePhysiologyState = {
  mode: 'pele',
  relaxationPct: 35,
  handSign: 'palmas_juntas',
  activeFingers: ['indicador', 'medio'],
  conductor: 'luvas_couro_fino',
  denseHairOrFurBonus: false,
};

/**
 * Checks whether a character has canonical dense hair/fur biological synergy for Mode 3.
 */
export function hasNaturalHairEneBonus(characterId: string): boolean {
  return (
    characterId === 'atchia' ||
    characterId === 'alyssa' ||
    characterId === 'helio' ||
    characterId === 'thorgar' ||
    characterId === 'martinus' ||
    characterId === 'imperatriz_norte'
  );
}

/**
 * Pure deterministic calculation of all real combat modifiers derived from the 6 Physiological ENE systems.
 */
export function computeEnePhysiologyEffects(
  state: EnePhysiologyState,
  characterId?: string,
): EnePhysiologyComputed {
  const modeSpec =
    ENE_PHYSIOLOGY_MODES.find((m) => m.id === state.mode) ?? ENE_PHYSIOLOGY_MODES[1];
  const handSignSpec = HAND_SIGNS.find((h) => h.id === state.handSign) ?? HAND_SIGNS[0];
  const conductorSpec =
    LIGHT_CONDUCTORS.find((c) => c.id === state.conductor) ?? LIGHT_CONDUCTORS[0];

  const clampedRelax = Math.max(0, Math.min(100, Math.round(state.relaxationPct)));
  const brainUnlocked = state.mode === 'cerebro' && clampedRelax >= 100;
  const brainBlocked = state.mode === 'cerebro' && clampedRelax < 100;

  const uniqueFingers = Array.from(new Set(state.activeFingers));
  let fingerApPct = 0;
  let fingerDiscountPct = 0;
  let fingerCritPct = 0;
  for (const fId of uniqueFingers) {
    const spec = FINGER_NERVES.find((f) => f.id === fId);
    if (!spec) continue;
    fingerApPct += spec.arcanePrepBonusPct;
    fingerDiscountPct += spec.eneCostDiscountPct;
    fingerCritPct += spec.critBonusPct;
  }

  // If Brain mode is selected without 100% relaxation, ENE fails to ascend past muscular tension!
  let adMult = brainBlocked ? 1.0 : modeSpec.adMult;
  let apMult = brainBlocked ? 1.0 : modeSpec.apMult;
  let arBonus = brainBlocked ? 0 : modeSpec.arBonus;
  let mrBonus = brainBlocked ? 0 : modeSpec.mrBonus;
  let msMult = brainBlocked ? 1.0 : modeSpec.msMult;
  let critBonusPct = (brainBlocked ? 0 : modeSpec.critBonusPct) + fingerCritPct;
  let cdReductionBonusPct = brainBlocked ? 0 : modeSpec.cdReductionBonusPct;
  const bleedResistPct = brainBlocked ? 0 : modeSpec.bleedResistPct;
  const eneDrainMult = brainBlocked ? 1.0 : modeSpec.eneDrainMult;

  // Mode 3 biological synergy (dense hair/fur, e.g., Homens-Ursos de Ganda Grabê)
  const hairBonusActive =
    state.mode === 'pelos_cabelos' &&
    (state.denseHairOrFurBonus || (characterId ? hasNaturalHairEneBonus(characterId) : false));
  if (hairBonusActive) {
    arBonus += modeSpec.hairSpeciesBonusAr ?? 0;
    mrBonus += modeSpec.hairSpeciesBonusMr ?? 0;
  }

  // Hand sign + 5 finger nerve triggers + conductor transfer speed
  const eneTransferSpeedPct = Math.max(
    25,
    100 + handSignSpec.transferSpeedPct + conductorSpec.transferSpeedPct,
  );
  const arcanePrepBonusPct = handSignSpec.apBonusPct + fingerApPct;

  // Heavy gauntlet penalizes arcane nerve triggering
  const conductorApFactor = conductorSpec.isHeavyGauntletPenalty ? 0.85 : 1.0;
  apMult = Number((apMult * (1 + arcanePrepBonusPct / 100) * conductorApFactor).toFixed(3));
  adMult = Number(adMult.toFixed(3));
  msMult = Number(msMult.toFixed(3));

  const asMult = Number(
    (
      conductorSpec.asMult *
      (1 + Math.max(0, eneTransferSpeedPct - 100) * 0.0012)
    ).toFixed(3),
  );

  const eneCostMult = Number(
    Math.max(
      0.55,
      eneDrainMult * (1 - Math.min(25, fingerDiscountPct) / 100),
    ).toFixed(2),
  );

  // Extra CD reduction from fast ENE routing
  if (eneTransferSpeedPct >= 140) {
    cdReductionBonusPct += 6;
  } else if (eneTransferSpeedPct >= 120) {
    cdReductionBonusPct += 3;
  }

  let warning: string | null = null;
  if (brainBlocked) {
    warning = `Tensão muscular em ${100 - clampedRelax}%: a ENE não consegue subir ao Cérebro! Medite até 100% de relaxamento absoluto.`;
  } else if (conductorSpec.isHeavyGauntletPenalty) {
    warning =
      'Manoplas grossas bloqueiam os 5 nervos manuais — use apenas Anéis, Pulseiras ou Luvas de Tecido/Couro Fino.';
  } else if (state.mode === 'musculos') {
    warning = 'Alerta de Dreno: Enrijecimento muscular consome 2.25x mais ENE se sustentado sem pausa.';
  }

  const statusHeadline = brainBlocked
    ? 'Cérebro Bloqueado (Tensão Muscular Ativa)'
    : brainUnlocked
      ? 'Paradoxo do Cérebro Ativo (100% Relaxado)'
      : hairBonusActive
        ? `${modeSpec.shortTitle} + Sinergia Biológica`
        : modeSpec.shortTitle;

  return {
    modeSpec,
    handSignSpec,
    conductorSpec,
    brainUnlocked,
    adMult,
    apMult,
    arBonus,
    mrBonus,
    msMult,
    asMult,
    critBonusPct,
    cdReductionBonusPct,
    bleedResistPct,
    eneDrainMult,
    eneTransferSpeedPct,
    arcanePrepBonusPct,
    eneCostMult,
    activeFingerCount: uniqueFingers.length,
    statusHeadline,
    warning,
  };
}
