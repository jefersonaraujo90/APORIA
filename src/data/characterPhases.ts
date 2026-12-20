import { ROSTER_DB, type RosterCharacter } from './widDatabase';
import type { Combat25DPlayerStats, CombatAnatomicalZone } from '../game/combat25d';

export interface CharacterBond {
  id: string;
  label: string;
  /** Roster character ID if playable/selectable in the right roster rail; null for external canonical entities (e.g., Krakena) */
  targetCharId: string | null;
  relationTag: string;
  relationDetail: string;
}

export interface OutfitSymbolismItem {
  index: number;
  title: string;
  detail: string;
}

export interface CharacterPhaseData {
  id: string;
  bookTag: string;
  shortLabel: string;
  title: string;
  age: string;
  height: string;
  origin: string;
  affiliation: string;
  tier: string;
  role: string;
  combatRating?: string;
  anatomicalState: string;
  enePhysiologySummary: string;
  weaponId: string;
  weaponDisplayName: string;
  weaponRangeBlocks: number;
  canonicalFeat?: string;
  stats: {
    forca: number;
    destreza: number;
    vigor: number;
    percepcao: number;
    ene: number;
  };
  phys: string;
  lore: string;
  wantedOverride?: Partial<RosterCharacter['wanted']>;
  officialOverride?: Partial<RosterCharacter['official']>;
}

export interface CharacterDossierProfile {
  characterId: string;
  defaultPhaseIndex: number;
  combatRating: string;
  zonePriorities: Readonly<Record<CombatAnatomicalZone, number>>;
  phases: readonly CharacterPhaseData[];
  bonds: readonly CharacterBond[];
  symbolisms: readonly OutfitSymbolismItem[];
  psychologyNote: string;
}

export const CHARACTER_ZONE_PRIORITIES: Readonly<
  Record<string, Readonly<Record<CombatAnatomicalZone, number>>>
> = {
  samira: { head: 22, torso: 36, back: 12, arms: 16, legs: 14 },
  ari: { head: 20, torso: 38, back: 10, arms: 18, legs: 14 },
  perola: { head: 24, torso: 14, back: 30, arms: 12, legs: 20 },
  alcyone: { head: 32, torso: 26, back: 20, arms: 12, legs: 10 },
  atchia: { head: 48, torso: 28, back: 8, arms: 10, legs: 6 },
  vicent: { head: 34, torso: 20, back: 10, arms: 24, legs: 12 },
  margarita: { head: 26, torso: 36, back: 14, arms: 12, legs: 12 },
  martinus: { head: 22, torso: 38, back: 10, arms: 18, legs: 12 },
  helio: { head: 28, torso: 12, back: 38, arms: 12, legs: 10 },
  thorgar: { head: 18, torso: 46, back: 6, arms: 18, legs: 12 },
  horseman: { head: 28, torso: 40, back: 8, arms: 14, legs: 10 },
  gabriela: { head: 26, torso: 32, back: 10, arms: 16, legs: 16 },
  alyssa: { head: 26, torso: 28, back: 16, arms: 18, legs: 12 },
  imperatriz_norte: { head: 30, torso: 34, back: 14, arms: 12, legs: 10 },
  hadrya: { head: 24, torso: 36, back: 12, arms: 16, legs: 12 },
  marx: { head: 36, torso: 22, back: 20, arms: 12, legs: 10 },
  cartola: { head: 22, torso: 18, back: 40, arms: 10, legs: 10 },
};

export const CHARACTER_COMBAT_RATINGS: Readonly<Record<string, string>> = {
  samira: '6.5 / 10 • Lutadora AD de Média Distância',
  ari: '7.5 / 10 • Comandante Tanque AD (Montante 90kg)',
  perola: '8.5 / 10 • Assassina Híbrida de Correntes & Teleporte',
  alcyone: '8.5 / 10 • Caçador Implacável',
  atchia: '7.0 / 10 • Franco-Atiradora AP de Precisão (450m)',
  vicent: '9.0 / 10 • Duelista de Precisão (Ziragot)',
  margarita: '7.5 / 10 • Conjuradora AP (Guardião S+)',
  martinus: '5.5 / 10 • Veterano Híbrido (Espada & Escopeta)',
  helio: '7.5 / 10 • Assassino Furtivo de Contra-Inteligência',
  thorgar: '6.0 / 10 • Vanguarda Colossal dos Cães de Fálaris',
  horseman: '6.0 / 10 • Lutador de Clava em Escalonamento Contínuo',
  gabriela: '7.0 / 10 • Lutadora Atlética de Combate Corpo a Corpo',
  alyssa: '8.0 / 10 • Espadachim & Conjuradora Sanguínea (Norte)',
  imperatriz_norte: '8.5 / 10 • Soberana Conjuradora do Dragão de Jade',
  hadrya: '7.5 / 10 • Soberana Tanque & Magia Arcana Pesada',
  marx: '10 / 10 • Estrategista Cósmico & Dança de Gehenna',
  cartola: '8.5 / 10 • Conjurador Tático de Portais-Réplica',
};

const PEROLA_SYMBOLISMS: readonly OutfitSymbolismItem[] = [
  {
    index: 1,
    title: 'Foreshadowing no Braço Esquerdo',
    detail:
      'Atadura e linha de costura cirúrgica na altura exata do bíceps esquerdo onde perderá o braço no Livro 4.',
  },
  {
    index: 2,
    title: 'Luto Triplo no Cinto',
    detail:
      '3 fivelas/adagas laterais, sendo 2 partidas ao meio (suas duas irmãs mortas) e 1 inteira.',
  },
  {
    index: 3,
    title: 'Contradição Psicológica',
    detail:
      'Gargantilha escura com cadeado e espinhos trancando o peito/pescoço em contraste direto com o zíper aberto do shortinho (veste-se de forma provocante, mas quebra a cara de quem tenta tocá-la).',
  },
  {
    index: 4,
    title: 'Broche da Ostra Negra com Pérola de Sangue',
    detail:
      'Símbolo de seu próprio nome e do pacto abissal firmado na Gruta Submersa da Krakena.',
  },
  {
    index: 5,
    title: 'Anéis de Fio e Botas com Lâminas de Chumbo',
    detail:
      'Peso visual concentrado nas extremidades inferiores como compensação física e psicológica de sua baixa estatura e insegurança oculta.',
  },
];

const PEROLA_BONDS: readonly CharacterBond[] = [
  {
    id: 'perola_martinus',
    label: 'Martinus',
    targetCharId: 'martinus',
    relationTag: 'Figura Paterna · Herança do Sobretudo',
    relationDetail:
      'Figura paterna adotiva que a protegeu em Yavanna; no Livro 4, após perder o braço esquerdo, Pérola veste o sobretudo pesado herdado de Martinus sobre os ombros como armadura afetiva e promessa silenciosa.',
  },
  {
    id: 'perola_helio',
    label: 'Hélio',
    targetCharId: 'helio',
    relationTag: 'Parceiro de Jornada & Contraponto',
    relationDetail:
      'Irmão de Martinus, parceiro de jornada e contraponto direto de temperamento. Mesmo sob a máscara ácida e fria de Hélio, Pérola é sua última âncora emocional até o colapso da Teia.',
  },
  {
    id: 'perola_krakena',
    label: 'Krakena',
    targetCharId: null,
    relationTag: 'Entidade Abissal · Pacto da Pérola de Sangue',
    relationDetail:
      'Entidade cthuliana da Gruta Submersa na costa do Reino de Draktã. Origem do pacto da Pérola de Sangue firmado por Pérola no Livro 3 contra as Larvas Quimera, selando sua ascensão abissal.',
  },
];

export const CHARACTER_DOSSIER_PROFILES: Record<string, CharacterDossierProfile> = {
  perola: {
    characterId: 'perola',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.perola,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.perola,
    phases: [
      {
        id: 'livro2',
        bookTag: 'LIVRO 2',
        shortLabel: 'LIVRO 2 • Despertar',
        title: 'FASE 1: LIVRO 2 — Despertar & Fuga',
        age: '17 anos',
        height: '1,55 m',
        origin: 'Reino de Draktã',
        affiliation: 'Sobrevivente · Grupo de Samira & Martinus',
        tier: 'Classe B+',
        role: 'Assassina de Controle & Micro-Espaçamento',
        combatRating: '7.0 / 10 • Assassina de Micro-Espaçamento (L2)',
        anatomicalState: 'Corpo Íntegro (Cicatriz de prenúncio no bíceps esquerdo)',
        enePhysiologySummary:
          '5 Dedos Nervosos e condutores leves (anéis de fio) para micro-gatilhos rápidos',
        weaponId: 'adagas_perola',
        weaponDisplayName: 'Fios de Corte & Correntes Curtas',
        weaponRangeBlocks: 4.5,
        canonicalFeat:
          'Sobrevive à fuga pós-Eclipse ao lado de Martinus e domina micro-espaçamento com fios de aço e anéis condutores.',
        stats: { forca: 135, destreza: 310, vigor: 175, percepcao: 290, ene: 235 },
        phys: '1,55 m, rosto diamante com sardas, pupilas vermelhas vivas e cabelos ruivos vibrantes. Usa atadura e costura cirúrgica na altura exata do bíceps esquerdo, gargantilha com cadeado e espinhos em contraste com o zíper aberto do shortinho, anéis de fio condutores nos cinco dedos e botas com lâminas de chumbo.',
        lore: 'No Livro 2, Pérola é a garota arredia e explosiva resgatada por Samira junto de Martinus. Carrega lâminas demais para compensar sua baixa estatura, esconde o luto pelas duas irmãs mortas nas fivelas partidas do cinto e transforma a desconfiança constante em reflexos cirúrgicos de controle espacial.',
        wantedOverride: {
          bounty: '340 Moedas de Ouro (Livro 2)',
          alias: '"A Pirralha dos Fios de Sangue"',
          rumor: 'Corta tendões em becos estreitos com fios quase invisíveis presos aos dedos.',
          reaction: '— "Chama de baixinha de novo e eu arranco seus dentes no chute!"',
        },
        officialOverride: {
          title: 'Observação de Fronteira • Assassina Classe B+',
          est: 'Letalidade Estimada (L2): 215 a 265 pts • Micro-Espaçamento 4.5B',
        },
      },
      {
        id: 'livro3',
        bookTag: 'LIVRO 3',
        shortLabel: 'LIVRO 3 • Lacei',
        title: 'FASE 2: LIVRO 3 — Academia de Assassinos Lacei',
        age: '19 anos',
        height: '1,58 m',
        origin: 'Reino de Draktã (Academia Lacei)',
        affiliation: 'Academia de Assassinos Lacei · Pacto Abissal',
        tier: 'Classe A',
        role: 'Assassina Tática · Correntes de Calibre & Pacto',
        combatRating: '8.0 / 10 • Assassina Tática da Academia Lacei (L3)',
        anatomicalState: 'Corpo Íntegro (Cicatriz de prenúncio no bíceps esquerdo)',
        enePhysiologySummary:
          'Pele (Anti-Corte), 5 Dedos Nervosos e Sinais de Mão cruzados',
        weaponId: 'corrente_luto_viuva',
        weaponDisplayName: 'Correntes de Calibre & Pacto da Krakena',
        weaponRangeBlocks: 6.0,
        canonicalFeat:
          'Desce nua à Gruta Submersa da Krakena contra as Larvas Quimera e firma o pacto abissal da Pérola de Sangue.',
        stats: { forca: 165, destreza: 365, vigor: 215, percepcao: 345, ene: 325 },
        phys: '1,58 m, musculatura seca refinada pelo treinamento brutal da Academia Lacei. Mantém o Broche da Ostra Negra com a Pérola de Sangue pulsando no colarinho, Sinais de Mão cruzados marcados por calos de corrente e olhar vermelho mais frio e calculista.',
        lore: 'Matriculada na implacável Academia de Assassinos Lacei em Draktã, Pérola converte sua raiva adolescente em letalidade metódica. Quando negocia cara a cara com a entidade cthuliana Krakena na Gruta Submersa, abandona a inocência de vez e passa a combinar ENE na Pele com Sinais de Mão cruzados em alcance médio de 6.0 Blocos.',
        wantedOverride: {
          bounty: '1.150 Moedas de Ouro (Livro 3)',
          alias: '"A Ostra Negra da Academia Lacei"',
          rumor: 'Sobreviveu à Gruta Submersa da Krakena e voltou com correntes capazes de rasgar armaduras.',
          reaction: '— "Me olha desse jeito de novo que o próximo pacto vai ser com a tua cabeça."',
        },
        officialOverride: {
          title: 'Aluna de Elite da Academia Lacei • Classe A',
          est: 'Letalidade Estimada (L3): 310 a 385 pts • Alcance 6.0B',
        },
      },
      {
        id: 'livro4',
        bookTag: 'LIVRO 4',
        shortLabel: 'LIVRO 4 • Palácio',
        title: 'FASE 3: LIVRO 4 — A Queda do Palácio de Draktã',
        age: '21 anos',
        height: '1,59 m',
        origin: 'Reino de Draktã (Foragida Continental)',
        affiliation: 'Ex-Academia Lacei · Alvo Continental Prioritário',
        tier: 'Classe S-',
        role: 'Assassina Unilateral · Correntes 7m & Teleporte',
        combatRating: '9.0 / 10 • Assassina Unilateral de Correntes 7m & Teleporte (L4)',
        anatomicalState: 'Braço Esquerdo Amputado (Veste o sobretudo de Martinus)',
        enePhysiologySummary:
          'Pele (Anti-Corte), 5 Dedos Nervosos e Sinais de Mão unilaterais no braço direito',
        weaponId: 'adagas_perola',
        weaponDisplayName: 'Correntes de 7 Metros (~15.5B) + Teleporte de Deslocamento Espacial',
        weaponRangeBlocks: 15.5,
        canonicalFeat: 'Explode o Palácio Real de Draktã em retaliação histórica.',
        stats: { forca: 205, destreza: 435, vigor: 270, percepcao: 420, ene: 430 },
        phys: '1,59 m, sem o braço esquerdo (cumprindo o presságio da costura cirúrgica no bíceps desde o Livro 2). Veste sobre os ombros o sobretudo pesado e escuro herdado de seu pai adotivo Martinus, sob o qual oculta correntes de 7 metros e as botas de lâminas de chumbo que sustentam seu estilo unilateral.',
        lore: 'No divisor político do Livro 4, após a amputação do braço esquerdo e a espiral de traições da coroa, Pérola veste o sobretudo de Martinus, massacra suas antigas colegas na Academia Lacei e explode o Palácio Real de Draktã em retaliação histórica. Luta com apenas o braço direito, chutes letais de chumbo, correntes de 7 metros (~15.5 Blocos) e Teleporte de Deslocamento Espacial.',
        wantedOverride: {
          bounty: '2.500 Moedas de Ouro (Livro 4)',
          alias: '"A Ruína de Um Braço de Draktã"',
          rumor: 'Explodiu o Palácio Real de Draktã e luta com correntes de 7 metros e teleporte usando apenas o braço direito e chutes.',
          reaction: '— "..." (Pérola apenas puxa a gola do sobretudo pesado de Martinus sobre o ombro esquerdo vazio).',
        },
        officialOverride: {
          title: 'Alvo Continental Prioritário • Destruidora do Palácio de Draktã',
          est: 'Letalidade Estimada (L4): 420 a 510 pts • Alcance 15.5B (Classe S-)',
        },
      },
    ],
    bonds: PEROLA_BONDS,
    symbolisms: PEROLA_SYMBOLISMS,
    psychologyNote:
      'Orgulho ferido blindado por agressividade imediata: Pérola projeta provocação estética como teste de limite e armadilha territorial, mas carrega um luto triplo silencioso e lealdade feroz a Martinus e Hélio.',
  },

  samira: {
    characterId: 'samira',
    defaultPhaseIndex: 1,
    combatRating: CHARACTER_COMBAT_RATINGS.samira,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.samira,
    phases: [
      {
        id: 'livro1',
        bookTag: 'LIVRO 1',
        shortLabel: 'Livro 1',
        title: 'Livro 1 — Rosewood & Despertar',
        age: '18 anos',
        height: '1,63 m',
        origin: 'Sunavesta (Rosewood)',
        affiliation: 'Internato Rosewood · Aluna de Khamala',
        tier: 'Classe B+',
        role: 'Sobrevivente · ENE Fisiológica & Combate Urbano',
        combatRating: '5.5 / 10 • Sobrevivente de Rosewood (L1)',
        anatomicalState: 'Corpo Íntegro (Sem amputações; marcas da Sala Escura)',
        enePhysiologySummary:
          'Músculos (Enrijecimento), Pele (Anti-Corte) e fundamentos de 5 Dedos Nervosos',
        weaponId: 'faixas_lutador',
        weaponDisplayName: 'Faixas de Combate & Improviso',
        weaponRangeBlocks: 2.5,
        canonicalFeat:
          'Sobrevive dias na Sala Escura de Rosewood, derrota Khamala e escapa da queda de Sunavesta.',
        stats: { forca: 185, destreza: 225, vigor: 265, percepcao: 180, ene: 230 },
        phys: 'Cabelo preto curto corte bob bagunçado com ahoge, olhos azul-cristal com pálpebras baixas, sardas no nariz e marcas recentes da Sala Escura em Rosewood.',
        lore: 'Forjada no rigor claustrofóbico do Internato Feminino Rosewood em Sunavesta e no laço silencioso com Ari (a quem entregou o hibisco amarelo), Samira emerge do Livro 1 dominando ENE Fisiológica sob dor extrema.',
      },
      {
        id: 'livro3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'Livro 2–3',
        title: 'Livros 2 e 3 — Rãs Negras & Reino de Yavanna',
        age: '26 anos',
        height: '1,63 m',
        origin: 'Sunavesta · Reino de Yavanna',
        affiliation: 'Rãs Negras (Cavaleira de Yavanna)',
        tier: 'Classe A',
        role: 'Lutadora AD · Média Distância & A Dança',
        combatRating: '6.5 / 10 • Lutadora AD de Média Distância',
        anatomicalState: 'Corpo Íntegro (Sem amputações)',
        enePhysiologySummary:
          'Músculos (Enrijecimento), Pele (Anti-Corte) e 5 Dedos Nervosos + A Dança',
        weaponId: 'corrente_partilha_dor',
        weaponDisplayName: 'Arsenal de Média Distância & Aço Real',
        weaponRangeBlocks: 6.2,
        canonicalFeat:
          'Financia e reconstrói a Muralha Leste do Reino de Yavanna, resgata Martinus e Pérola e acolhe Alcyone e Margarita.',
        stats: { forca: 245, destreza: 280, vigor: 310, percepcao: 220, ene: 290 },
        phys: '1,63 m, cabelos pretos curtos em corte bob com ahoge, olhos azul-cristal serenos e postura atlética esculpida pelo domínio da ENE Fisiológica e de A Dança.',
        lore: 'Cavaleira do Reino de Yavanna e pilar das Rãs Negras, Samira combina força física brutal, ENE nos Músculos, Pele e 5 Dedos Nervosos com o ritmo arcano de A Dança em combate de média distância.',
      },
    ],
    bonds: [
      {
        id: 'samira_ari',
        label: 'Ari',
        targetCharId: 'ari',
        relationTag: 'Amor Reprimido · Companheira de Rosewood',
        relationDetail:
          'Laço central de toda a crônica: cresceu com Ari em Rosewood (Sunavesta), deu-lhe o hibisco amarelo e manteve quatro anos de rivalidade de rua mascarando o amor entre as duas.',
      },
      {
        id: 'samira_alcyone',
        label: 'Alcyone',
        targetCharId: 'alcyone',
        relationTag: 'Aliado Acolhido em Yavanna',
        relationDetail:
          'Acolheu o Cavaleiro Negro e sua filha adotiva Margarita no Reino de Yavanna ao lado das Rãs Negras.',
      },
      {
        id: 'samira_perola',
        label: 'Pérola Perona',
        targetCharId: 'perola',
        relationTag: 'Resgatada com Martinus no Livro 2',
        relationDetail:
          'Salvou Pérola e Martinus após a queda, integrando-os à reconstrução da muralha leste de Yavanna.',
      },
      {
        id: 'samira_vicent',
        label: 'Vicent',
        targetCharId: 'vicent',
        relationTag: 'Primeiro Duelista das Rãs Negras',
        relationDetail:
          'Companheiro de armas e principal espadachim das Rãs Negras a partir do Livro 2.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'Olhos Azul-Cristal de Pálpebras Baixas',
        detail:
          'Olhar felino e sereno que contrasta com a resistência física forjada na Sala Escura de Rosewood e no domínio da ENE Fisiológica.',
      },
      {
        index: 2,
        title: 'O Hibisco Amarelo',
        detail:
          'Memória cromática de Rosewood entregue a Ari — único ponto de calor vivo em meio à opressão cinzenta do internato em Sunavesta.',
      },
    ],
    psychologyNote:
      'Empatia prática mascarada por ironia seca: Samira suporta dor extrema sem desligar a consciência e protege as Rãs Negras como família enquanto adia o confronto com seus sentimentos por Ari.',
  },

  alcyone: {
    characterId: 'alcyone',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.alcyone,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.alcyone,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Yavanna',
        title: 'FASE 1: LIVROS 2 E 3 — O Cavaleiro Negro de Yavanna',
        age: '37 anos',
        height: '1,91 m',
        origin: 'Sunavesta · Reino de Yavanna',
        affiliation: 'Rãs Negras · Protetor de Margarita',
        tier: 'Classe S',
        role: 'Assassino Híbrido • Garras & Frenesi Controlado',
        combatRating: '8.5 / 10 • Caçador Implacável',
        anatomicalState:
          'Mãos destruídas e fundidas permanentemente à Armadura Negra',
        enePhysiologySummary:
          'Músculos (Enrijecimento) e canalização sanguínea na liga viva da armadura',
        weaponId: 'manopla_alma',
        weaponDisplayName: 'Garras da Armadura Negra Fundida',
        weaponRangeBlocks: 5.0,
        canonicalFeat:
          'Encontra Margarita na Vila Cascavel (Fev. 251) e atua como vanguarda letal ao lado de Samira.',
        stats: { forca: 390, destreza: 310, vigor: 460, percepcao: 300, ene: 420 },
        phys: ROSTER_DB.alcyone.phys,
        lore: ROSTER_DB.alcyone.lore,
      },
      {
        id: 'livro5',
        bookTag: 'LIVRO 5',
        shortLabel: 'LIVRO 5 • Norte',
        title: 'FASE 2: LIVRO 5 — Marcha de Vingança no Império do Norte',
        age: '39 anos',
        height: '1,91 m',
        origin: 'Fronteira Gelada do Império do Norte',
        affiliation: 'Cruzada Solitária com Margarita',
        tier: 'Classe S+',
        role: 'Predador Assimétrico · Guerra Psicológica Total',
        combatRating: '9.5 / 10 • Caçador Implacável em Frenesi Total (L5)',
        anatomicalState:
          'Corpo totalmente fundido à Armadura Negra (Mãos irreversivelmente perdidas)',
        enePhysiologySummary:
          'Músculos (Sobrecarga Sanguínea) + aura de terror em combate assimétrico',
        weaponId: 'manopla_alma',
        weaponDisplayName: 'Garras Negras em Frenesi Total',
        weaponRangeBlocks: 6.4,
        canonicalFeat:
          'Após o assassinato de Cereza, marcha ao Norte com Margarita e conduz a raça vampira do Norte à extinção, tornando-se o pesadelo vivo de Mikaela Brando.',
        stats: { forca: 480, destreza: 375, vigor: 540, percepcao: 350, ene: 520 },
        phys: '1,91 m, silhueta espectral coberta de neve e fuligem de sangue seco; manto carmesim dilacerado ao redor do elmo como cachecol de luto por Cereza.',
        lore: 'Movido pelo amor psicanalítico quebrado por Cereza ("peças de encaixe com agulhas"), Alcyone atravessa o Norte ao lado de Margarita e do demônio do ursinho de pelúcia, desmantelando guarnições inteiras em guerra psicológica e assimétrica.',
      },
    ],
    bonds: [
      {
        id: 'alcyone_margarita',
        label: 'Margarita',
        targetCharId: 'margarita',
        relationTag: 'Filha Adotiva & Âncora de Consciência',
        relationDetail:
          'Única pessoa capaz de tocar a armadura amaldiçoada de Alcyone sem disparar o reflexo assassino da runa; mantém sua sanidade intacta na campanha do Norte.',
      },
      {
        id: 'alcyone_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Aliada que o Acolheu em 251',
        relationDetail:
          'Recebeu Alcyone e Margarita no grupo de Yavanna quando todos temiam o Cavaleiro Negro.',
      },
      {
        id: 'alcyone_alyssa',
        label: 'Alexya Kalistrov',
        targetCharId: 'alyssa',
        relationTag: 'Inimiga no Império do Norte',
        relationDetail:
          'Alvo da guerra de extermínio no Norte durante o Livro 5 em defesa de Mikaela.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'Mãos Fundidas ao Metal Negro',
        detail:
          'Sacrifício irreversível no Eclipse de 249: incapaz de tocar o mundo sem ferir, exceto quando Margarita segura sua armadura.',
      },
      {
        index: 2,
        title: 'Manto Vermelho Rasgado como Cachecol',
        detail:
          'Vestígio da antiga Guarda Real de Sunavesta convertido em estandarte de luto.',
      },
    ],
    psychologyNote:
      'Monstro controlado por uma única ternura: Alcyone aceita a própria condenação, mas equilibra o frenesi da armadura através do cuidado absoluto com Margarita.',
  },

  martinus: {
    characterId: 'martinus',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.martinus,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.martinus,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Yavanna',
        title: 'FASE ÚNICA: LIVROS 2 E 3 — Veterano de Yavanna',
        age: '58 anos',
        height: '1,94 m',
        origin: 'Reino Yavanna',
        affiliation: 'Família Perona · Grupo de Samira',
        tier: 'Classe B+',
        role: 'Espadachim AD & Atirador • Médio Alcance',
        anatomicalState: 'Corpo Íntegro (Cicatriz horizontal antiga no nariz)',
        enePhysiologySummary: 'Músculos (Enrijecimento) para empunhadura de impacto e controle de recuo',
        weaponId: 'machado_martinus',
        weaponDisplayName: 'Machado Pesado / Espada Curta & Escopeta',
        weaponRangeBlocks: 5.5,
        canonicalFeat:
          'Protege Pérola na fuga pós-Eclipse; seu sobretudo preto será herdado por ela no Livro 4.',
        stats: ROSTER_DB.martinus.stats,
        phys: ROSTER_DB.martinus.phys,
        lore: ROSTER_DB.martinus.lore,
      },
    ],
    bonds: [
      {
        id: 'martinus_perola',
        label: 'Pérola Perona',
        targetCharId: 'perola',
        relationTag: 'Filha Adotiva · Herdeira do Sobretudo',
        relationDetail:
          'Razão de sua disciplina em combate; no Livro 4, Pérola carrega seu sobretudo pesado sobre os ombros após perder o braço esquerdo.',
      },
      {
        id: 'martinus_helio',
        label: 'Hélio',
        targetCharId: 'helio',
        relationTag: 'Irmão de Sangue',
        relationDetail:
          'Irmão mais novo, mais ácido e desconfiado, com quem divide a vigilância sobre Pérola.',
      },
      {
        id: 'martinus_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Salvadora em Yavanna',
        relationDetail: 'Resgatou Martinus e Pérola após a Guerra do Eclipse Lunar.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'O Sobretudo Pesado de Viagem',
        detail:
          'Símbolo de abrigo paterno que atravessa os livros até se tornar o manto icônico da Pérola de um braço no Livro 4.',
      },
    ],
    psychologyNote:
      'Pragmatismo protetor de veterano: evita violência desnecessária, mas responde com força terminal diante de qualquer ameaça à filha.',
  },

  helio: {
    characterId: 'helio',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.helio,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.helio,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Yavanna',
        title: 'FASE 1: LIVROS 2 E 3 — A Cicatriz Silenciosa',
        age: '49 anos',
        height: '1,85 m',
        origin: 'Reino Yavanna',
        affiliation: 'Família Perona · Observador Silencioso',
        tier: 'Classe B+',
        role: 'Assassino AD • Furtividade & Leitura Fria',
        anatomicalState: 'Corpo Íntegro (Cicatriz avermelhada no lado esquerdo do rosto)',
        enePhysiologySummary: 'Olhos (Leitura Fria) e Pele (Supressão Silenciosa)',
        weaponId: 'laminas_sombra_paralaxe',
        weaponDisplayName: 'Adaga da Honra de Yavanna',
        weaponRangeBlocks: 3.8,
        canonicalFeat:
          'Único integrante do grupo que vigia Marx em silêncio absoluto e desconfia de sua farsa de bêbado.',
        stats: ROSTER_DB.helio.stats,
        phys: ROSTER_DB.helio.phys,
        lore: ROSTER_DB.helio.lore,
      },
      {
        id: 'livro4_final',
        bookTag: 'LIVRO 4+',
        shortLabel: 'LIVRO 4+ • Líder de Clã',
        title: 'FASE 2: TRANSIÇÃO LIVRO 3/4 — Líder de Clã',
        age: '51 anos',
        height: '1,85 m',
        origin: 'Reino Yavanna',
        affiliation: 'Líder de Clã Independente',
        tier: 'Classe A-',
        role: 'Assassino Estrategista • Contra-Inteligência',
        combatRating: '8.0 / 10 • Líder de Clã & Contra-Inteligência (L4+)',
        anatomicalState: 'Corpo Íntegro (Cicatriz rubra facial acentuada pelo luto)',
        enePhysiologySummary: 'Sinais de Mão discretos + supressão total de assinatura de ENE',
        weaponId: 'laminas_sombra_paralaxe',
        weaponDisplayName: 'Adagas Curtas de Contra-Espionagem',
        weaponRangeBlocks: 4.2,
        canonicalFeat:
          'Lidera seu próprio clã na transição do Livro 3/4; no colapso da Teia, sua última memória feliz é a risada travessa de Pérola puxando-o da rocha.',
        stats: { forca: 195, destreza: 345, vigor: 210, percepcao: 385, ene: 235 },
        phys: '1,85 m, cabelos e barba negros presos atrás, cicatriz rubra acentuada pela insônia perpétua.',
        lore: 'Assume a liderança de um clã na virada política do Livro 3/4 sem nunca baixar a guarda diante de Marx. Sob o rancor aparente, guarda afeto profundo e silencioso por sua sobrinha Pérola.',
      },
    ],
    bonds: [
      {
        id: 'helio_perola',
        label: 'Pérola Perona',
        targetCharId: 'perola',
        relationTag: 'Sobrinha & Contraponto Emocional',
        relationDetail:
          'Mesmo sob a máscara ácida de Hélio, Pérola é a última lembrança que rompe sua frieza no final da obra.',
      },
      {
        id: 'helio_martinus',
        label: 'Martinus',
        targetCharId: 'martinus',
        relationTag: 'Irmão Mais Velho',
        relationDetail: 'Parceiro de sangue em Yavanna e pilar da família Perona.',
      },
      {
        id: 'helio_marx',
        label: 'Marx',
        targetCharId: 'marx',
        relationTag: 'Alvo de Vigilância Silenciosa',
        relationDetail:
          'Hélio é o único membro do bando que observa Marx sem comprar sua fachada de bêbado inofensivo.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'A Cicatriz Vermelha no Lado Esquerdo',
        detail: 'Marca permanente que espelha a desconfiança crônica de quem nunca dorme de costas para a porta.',
      },
    ],
    psychologyNote:
      'Vigilância paranoica a serviço de um afeto que nunca admite em voz alta.',
  },

  vicent: {
    characterId: 'vicent',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.vicent,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.vicent,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Duelista',
        title: 'FASE 1: LIVROS 2 E 3 — O Sorriso Cortante',
        age: '40 anos',
        height: '1,87 m',
        origin: 'Sunavesta · Reino de Yavanna',
        affiliation: 'Rãs Negras (Primeiro Duelista)',
        tier: 'Classe A',
        role: 'Espadachim AD • Leitura de Pontos Vitais',
        combatRating: '9.0 / 10 • Duelista de Precisão (Ziragot)',
        anatomicalState: 'Corpo Íntegro (Físico trincado quase sem cicatrizes)',
        enePhysiologySummary: 'Olhos (Leitura de Pontos Vitais) e 5 Dedos Nervosos para precisão de estocada',
        weaponId: 'espada_espelhada',
        weaponDisplayName: 'Espada de Duelo (Aço Negro)',
        weaponRangeBlocks: 5.2,
        stats: ROSTER_DB.vicent.stats,
        phys: ROSTER_DB.vicent.phys,
        lore: ROSTER_DB.vicent.lore,
      },
      {
        id: 'cap123',
        bookTag: 'CAP. 123+',
        shortLabel: 'Cap. 123',
        title: 'Pós-Cap. 123 — Sobrevivente de "O Rei dos Vermes"',
        age: '41 anos',
        height: '1,87 m',
        origin: 'Sunavesta · Reino de Yavanna',
        affiliation: 'Rãs Negras',
        tier: 'Classe A+',
        role: 'Duelista Veterano • Ripostar Implacável',
        combatRating: '9.2 / 10 • Duelista Veterano de Precisão (Pós-Cap. 123)',
        anatomicalState: 'Dois dedos amputados na mão (Arco "O Rei dos Vermes", Cap. 123)',
        enePhysiologySummary: 'Olhos (Leitura de Pontos Vitais) e Dedos Nervosos restantes com condutores leves',
        weaponId: 'espada_espelhada',
        weaponDisplayName: 'Espada de Duelo Readaptada',
        weaponRangeBlocks: 5.2,
        canonicalFeat:
          'Sobrevive ao arco brutal "O Rei dos Vermes" ao lado de Atchia, perdendo dois dedos e descobrindo a corrupção de todos os reis.',
        stats: { forca: 235, destreza: 405, vigor: 255, percepcao: 385, ene: 235 },
        phys: '1,87 m, o sorriso de taverna cede espaço a olheiras fundas e enfaixamento na mão onde perdeu dois dedos no Cap. 123.',
        lore: 'Marcado para sempre pelo massacre de "O Rei dos Vermes", Vicent perde a leveza boêmia mas aprofunda sua devoção silenciosa por Atchia até o último instante no Castelo de Alabastro.',
      },
    ],
    bonds: [
      {
        id: 'vicent_atchia',
        label: 'Atchia',
        targetCharId: 'atchia',
        relationTag: 'Amor Verdadeiro · Co-protagonista do Cap. 123',
        relationDetail:
          'Parceira de vida e do arco trágico "O Rei dos Vermes"; na memória do que nunca existiu, Vicent a beija em um vestido deslumbrante no Castelo de Alabastro.',
      },
      {
        id: 'vicent_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Líder do Bando',
        relationDetail: 'Comandante em campo desde a campanha de Yavanna.',
      },
      {
        id: 'vicent_hadrya',
        label: 'Rainha Hadrya',
        targetCharId: 'hadrya',
        relationTag: 'Rivalidade / Boato do Travesseiro',
        relationDetail: 'Vicent é o criador infame do boato de taverna sobre o Travesseiro dos Seios de Hadrya.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'A Máscara do Comediante de Taverna',
        detail: 'Usa humor leviano para ocultar disciplina técnica cirúrgica e lealdade trágica.',
      },
    ],
    psychologyNote:
      'Brincalhão por escolha, cirúrgico por ofício: esconde sob piadas o peso de enxergar cada falha estrutural dos homens e dos reis.',
  },

  atchia: {
    characterId: 'atchia',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.atchia,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.atchia,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Atiradora',
        title: 'FASE 1: LIVROS 2 E 3 — O Clarão Azul do Horizonte',
        age: '33 anos',
        height: '1,80 m',
        origin: 'Insula Terrena (100% Humana)',
        affiliation: 'Grupo de Samira',
        tier: 'Classe B+',
        role: 'Flanco Atiradora AP • Longo Alcance (450m)',
        anatomicalState: 'Corpo Íntegro (Sem amputações; 100% Humana)',
        enePhysiologySummary: 'Paradoxo do Cérebro (Respiração Calma) e condutor de gatilho no Rifle de Obsidiana',
        weaponId: 'rifle_viuvez_atchia',
        weaponDisplayName: 'Rifle Azul de Obsidiana (Toque Exclusivo)',
        weaponRangeBlocks: 22.0,
        canonicalFeat: 'Dispara cartuchos de obsidiana azul a 450m e co-protagoniza "O Rei dos Vermes" com Vicent.',
        stats: ROSTER_DB.atchia.stats,
        phys: ROSTER_DB.atchia.phys,
        lore: ROSTER_DB.atchia.lore,
      },
    ],
    bonds: [
      {
        id: 'atchia_vicent',
        label: 'Vicent',
        targetCharId: 'vicent',
        relationTag: 'Parceiro Afetivo & Escudo de Linha de Frente',
        relationDetail:
          'Demonstra seu amor tímido cozinhando, costurando roupas, ouvindo por horas e encostando a cabeça no ombro de Vicent.',
      },
      {
        id: 'atchia_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Comandante do Grupo',
        relationDetail: 'Integra a equipe de Samira desde o Livro 2.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'O Rifle que Só Responde ao Seu Toque',
        detail: 'Contrasta sua doçura doméstica com a precisão balística fria a 450 metros.',
      },
    ],
    psychologyNote:
      'Afeto silencioso em atos concretos de cuidado, combinado a sangue-frio absoluto na linha de tiro.',
  },

  ari: {
    characterId: 'ari',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.ari,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.ari,
    phases: [
      {
        id: 'livro1_3',
        bookTag: 'LIVRO 1–3',
        shortLabel: 'LIVRO 1–3 • Fálaris',
        title: 'FASE ÚNICA: COMANDANTE DOS CÃES DE FÁLARIS',
        age: '26 anos',
        height: '1,77 m',
        origin: 'Sunavesta (Rosewood)',
        affiliation: 'Cães de Prata · Cães de Fálaris',
        tier: 'Classe A',
        role: 'Tanque & Lutadora AD • Conjuração de 90kg',
        anatomicalState: 'Corpo Íntegro (Sem amputações; 70 kg de densidade muscular)',
        enePhysiologySummary: 'Músculos (Enrijecimento) + materialização instantânea de 90kg no giro',
        weaponId: 'espada_conjurada_ari',
        weaponDisplayName: 'Montante Conjurada de 90kg com Corrente',
        weaponRangeBlocks: 5.8,
        canonicalFeat: 'Lidera os Cães de Fálaris e cancela animações de montante conjurando 90kg no ápice do giro.',
        stats: ROSTER_DB.ari.stats,
        phys: ROSTER_DB.ari.phys,
        lore: ROSTER_DB.ari.lore,
      },
    ],
    bonds: [
      {
        id: 'ari_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Amor Reprimido · Hibisco Amarelo',
        relationDetail: 'Cresceram juntas em Rosewood; mantiveram quatro anos de rivalidade de rua antes da noite de amor no Livro 5.',
      },
      {
        id: 'ari_thorgar',
        label: 'Tony Grande',
        targetCharId: 'thorgar',
        relationTag: 'Vanguarda dos Cães de Fálaris',
        relationDetail: 'Membro mais forte fisicamente e consciência prudente do bando de Ari.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'O Hibisco Amarelo de Rosewood',
        detail: 'Única cor viva que Ari prendia no cabelo na infância apática do internato.',
      },
    ],
    psychologyNote:
      'Apatia defensiva moldada em Rosewood, quebrada apenas pela lealdade feroz ao bando e pelo amor que teme perder.',
  },

  margarita: {
    characterId: 'margarita',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.margarita,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.margarita,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Vila Cascavel',
        title: 'FASE 1: LIVROS 2 E 3 — A Menina do Ursinho Feliz',
        age: '~14 anos',
        height: '1,48 m',
        origin: 'Vila Cascavel (Reino Yavanna)',
        affiliation: 'Filha Adotiva de Alcyone · Bando de Samira',
        tier: 'Classe A (Com Guardião)',
        role: 'Conjuradora AP • Comando à Distância',
        anatomicalState: 'Corpo Íntegro (Sem amputações; pinta sob o olho esquerdo)',
        enePhysiologySummary: 'Canalização de vínculo demoníaco via pelúcia "Ursinhos Felizes!" (2,31m a 7m)',
        weaponId: 'regador_bela_dalma',
        weaponDisplayName: 'Pelúcia "Ursinhos Felizes!" (Guardião S+)',
        weaponRangeBlocks: 12.0,
        stats: ROSTER_DB.margarita.stats,
        phys: ROSTER_DB.margarita.phys,
        lore: ROSTER_DB.margarita.lore,
      },
      {
        id: 'pos_livro5',
        bookTag: 'PÓS-L5',
        shortLabel: 'PÓS-L5 • Norte',
        title: 'FASE 2: PÓS-LIVRO 5 — Jovem Adulta da Campanha do Norte',
        age: 'Jovem Adulta (~18 anos)',
        height: '1,64 m',
        origin: 'Campanha do Norte',
        affiliation: 'Âncora de Consciência do Cavaleiro Negro',
        tier: 'Classe S (Com Guardião)',
        role: 'Conjuradora de Guerra Psicológica',
        combatRating: '8.5 / 10 • Conjuradora de Guerra Psicológica (Pós-L5)',
        anatomicalState: 'Corpo Íntegro (Sem amputações; estatura adulta 1,64 m)',
        enePhysiologySummary: 'Domínio pleno da libertação controlada do guardião de 7 metros',
        weaponId: 'regador_bela_dalma',
        weaponDisplayName: 'Guardião Demoníaco Desperto (7m)',
        weaponRangeBlocks: 14.0,
        stats: { forca: 45, destreza: 175, vigor: 140, percepcao: 325, ene: 540 },
        phys: '1,64 m, cabelo loiro-castanho em corte bob com franja e olhar melancólico moldado pela guerra no Império do Norte.',
        lore: 'Acompanha Alcyone na campanha que leva os vampiros do Norte à extinção, permanecendo a única voz capaz de trazê-lo de volta da armadura.',
      },
    ],
    bonds: [
      {
        id: 'margarita_alcyone',
        label: 'Alcyone',
        targetCharId: 'alcyone',
        relationTag: 'Pai Adotivo · Cavaleiro Negro',
        relationDetail: 'Única pessoa capaz de tocar a armadura negra de Alcyone sem ser atacada pela runa.',
      },
      {
        id: 'margarita_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Anfitriã em Yavanna',
        relationDetail: 'Acolheu Margarita e Alcyone em Fevereiro de 251.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'Pelúcia "Ursinhos Felizes!"',
        detail: 'Brinde inocente de taverna que abriga um guardião demoníaco de quatro toneladas.',
      },
    ],
    psychologyNote:
      'Inocência silenciosa cercada por horrores continentais: protege quem ama com devoção absoluta.',
  },

  gabriela: {
    characterId: 'gabriela',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.gabriela,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.gabriela,
    phases: [
      {
        id: 'livro2_3',
        bookTag: 'LIVRO 2–3',
        shortLabel: 'LIVRO 2–3 • Figueiredo',
        title: 'FASE CANÔNICA — Lutadora do Grupo de Horseman Figueiredo',
        age: '23 anos',
        height: '1,70 m',
        origin: 'Insula Terrena · Sunavesta',
        affiliation: 'Grupo de Horseman Figueiredo',
        tier: 'Classe B+',
        role: 'Lutadora Atlética • Combate Corpo a Corpo',
        combatRating: '7.0 / 10 • Lutadora Atlética de Combate Corpo a Corpo',
        anatomicalState: 'Corpo Íntegro (Sem amputações; mãos e pulsos enfaixados)',
        enePhysiologySummary:
          'Músculos (Enrijecimento), Pele (Anti-Corte) e 5 Dedos Nervosos em sequência corpo a corpo',
        weaponId: 'faixas_lutador',
        weaponDisplayName: 'Faixas de Impacto & Combate Desarmado',
        weaponRangeBlocks: 2.8,
        canonicalFeat:
          'Mantém a linha de pressão do Grupo de Horseman Figueiredo desarticulando guardas pesadas apenas com combate corpo a corpo.',
        stats: ROSTER_DB.gabriela.stats,
        phys: ROSTER_DB.gabriela.phys,
        lore: ROSTER_DB.gabriela.lore,
      },
    ],
    bonds: [
      {
        id: 'gabriela_horseman',
        label: 'Horseman Figueiredo',
        targetCharId: 'horseman',
        relationTag: 'Líder do Grupo & Vanguarda de Clava',
        relationDetail:
          'Luta em sintonia direta com a pressão crescente da clava de Horseman Figueiredo, punindo qualquer abertura criada por ele.',
      },
      {
        id: 'gabriela_thorgar',
        label: 'Tony Grande',
        targetCharId: 'thorgar',
        relationTag: 'Rivalidade de Treino Físico',
        relationDetail:
          'Testa sua resistência corporal contra a força bruta de Tony Grande nos encontros entre grupos.',
      },
      {
        id: 'gabriela_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Respeito em Combate AD',
        relationDetail:
          'Reconhece a disciplina de ENE Fisiológica de Samira em confrontos de curta e média distância.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'Rabo de Cavalo Baixo Vinho/Violeta',
        detail:
          'Praticidade atlética de quem nunca permite que o cabelo atrapalhe a visão em trocas corpo a corpo.',
      },
      {
        index: 2,
        title: 'Faixas de Impacto nos Punhos',
        detail:
          'Confiança absoluta na própria estrutura corporal reforçada por ENE nos Músculos e na Pele.',
      },
    ],
    psychologyNote:
      'Objetiva, intensa e confiante na própria técnica corporal: prefere encurtar distância imediatamente a desperdiçar tempo com rodeios.',
  },

  marx: {
    characterId: 'marx',
    defaultPhaseIndex: 0,
    combatRating: CHARACTER_COMBAT_RATINGS.marx,
    zonePriorities: CHARACTER_ZONE_PRIORITIES.marx,
    phases: [
      {
        id: 'acampamento',
        bookTag: 'LIVRO 2–4',
        shortLabel: 'LIVRO 2–4 • Bêbado',
        title: 'FASE 1: DISFARCE — O Bêbado do Acampamento',
        age: 'Alterna entre 3 Idades',
        height: '1,79 m',
        origin: 'Cabana na Floresta (Sunavesta) · Árvore Kairo',
        affiliation: 'NPC do Acampamento (Bando de Samira)',
        tier: 'Classe ???',
        role: 'Estrategista Oculto · Contrato de Taverna',
        combatRating: '??? / 10 • Estrategista Oculto (Disfarce)',
        anatomicalState: 'Corpo Íntegro (Alterna fisicamente entre 3 idades)',
        enePhysiologySummary: 'Ocultação completa no Sanctus Espiritual (zero vazamento perceptível)',
        weaponId: 'cachimbo_pulmao_vidro',
        weaponDisplayName: 'Caneca & Contratos Ocultos',
        weaponRangeBlocks: 8.0,
        stats: { forca: 110, destreza: 250, vigor: 300, percepcao: 999, ene: 999 },
        phys: ROSTER_DB.marx.phys,
        lore: ROSTER_DB.marx.lore,
      },
      {
        id: 'gehenna_final',
        bookTag: 'FINAL',
        shortLabel: 'FINAL • Homo-Deus',
        title: 'FASE 2: O FINAL DEFINITIVO — A Dança de Gehenna',
        age: 'Atemporal (3 Idades Unificadas)',
        height: '1,79 m',
        origin: 'Gehenna / Teia 3D–4D',
        affiliation: 'Arquiteto do Homo-Deus',
        tier: 'Classe Z',
        role: 'Conjurador Cósmico · Alterador de Nomes',
        combatRating: '10 / 10 • Arquiteto da Dança de Gehenna',
        anatomicalState: 'Corpo Íntegro em Transcendência do Sanctus Espiritual',
        enePhysiologySummary: 'A Dança (Pose Inicial + Passos + Ponto Final) em escala de Teia 3D/4D',
        weaponId: 'arma_destino_axiomaticas',
        weaponDisplayName: 'A Dança Silenciosa & Homo-Deus',
        weaponRangeBlocks: 25.0,
        canonicalFeat:
          'Cria o primeiro Ganki virtuoso ("Homo-Deus"), dança em silêncio diante dos Arcaicos em Gehenna e deleta todas as realidades alternativas da Teia.',
        stats: { forca: 110, destreza: 250, vigor: 300, percepcao: 999, ene: 999 },
        phys: 'Figura calma diante dos Gankis Arcaicos ajoelhados em Gehenna; cada passo de sua dança reescreve a memória do cosmos.',
        lore: 'Sem mentir nem sacrificar seu espírito no Sanctus, permitiu que seu Ganki evoluísse alimentando-se apenas dele até nascer o Homo-Deus. Seu Ponto Final inicia a orquestra melancólica de "A Memória do que Nunca Existiu".',
      },
    ],
    bonds: [
      {
        id: 'marx_helio',
        label: 'Hélio',
        targetCharId: 'helio',
        relationTag: 'Único Vigia Desconfiado',
        relationDetail: 'Hélio vigia Marx em silêncio absoluto durante a jornada.',
      },
      {
        id: 'marx_samira',
        label: 'Samira',
        targetCharId: 'samira',
        relationTag: 'Grupo Infiltrado',
        relationDetail: 'Finge ser um peso-morto bêbado no bando de Samira enquanto observa a Teia.',
      },
    ],
    symbolisms: [
      {
        index: 1,
        title: 'As Três Idades Alternantes',
        detail: 'Dissolve qualquer expectativa de identidade fixa, refletindo seu domínio sobre Nomes e linhas da Teia.',
      },
    ],
    psychologyNote:
      'Lucidez fria levada às últimas consequências éticas em prol da libertação de trilhões de Gankis.',
  },
};

const DEFAULT_CHARACTER_BONDS: Record<string, readonly CharacterBond[]> = {
  thorgar: [
    {
      id: 'thorgar_ari',
      label: 'Ari',
      targetCharId: 'ari',
      relationTag: 'Comandante dos Cães de Fálaris',
      relationDetail: 'Vanguarda silenciosa e consciência prudente do bando liderado por Ari.',
    },
  ],
  horseman: [
    {
      id: 'horseman_gabriela',
      label: 'Gabriela',
      targetCharId: 'gabriela',
      relationTag: 'Integrante do Grupo de Horseman Figueiredo',
      relationDetail: 'Lutadora atlética corpo a corpo que fecha o cerco junto aos golpes de clava de Horseman.',
    },
    {
      id: 'horseman_thorgar',
      label: 'Tony Grande',
      targetCharId: 'thorgar',
      relationTag: 'Contraponto de Força Bruta',
      relationDetail: 'Rivais em escala de impacto físico contra armaduras de Grau 4 e 5.',
    },
  ],
  alyssa: [
    {
      id: 'alyssa_imperatriz',
      label: 'Iviniki Kalistrov',
      targetCharId: 'imperatriz_norte',
      relationTag: 'Mãe & Soberana do Norte',
      relationDetail: 'Família imperial da Casa Kalistrov no Império do Norte.',
    },
    {
      id: 'alyssa_alcyone',
      label: 'Alcyone',
      targetCharId: 'alcyone',
      relationTag: 'Ameaça no Livro 5',
      relationDetail: 'Enfrenta a campanha de vingança de Alcyone para proteger Mikaela.',
    },
  ],
  imperatriz_norte: [
    {
      id: 'imp_alyssa',
      label: 'Alexya Kalistrov',
      targetCharId: 'alyssa',
      relationTag: 'Filha Primogênita',
      relationDetail: 'Cavaleira Real do Império do Norte sob o trono da Casa Kalistrov.',
    },
  ],
  hadrya: [
    {
      id: 'hadrya_vicent',
      label: 'Vicent',
      targetCharId: 'vicent',
      relationTag: 'Criador do Boato Proibido',
      relationDetail: 'Proibiu por lei réplicas do lendário travesseiro popularizado por Vicent.',
    },
    {
      id: 'hadrya_samira',
      label: 'Samira',
      targetCharId: 'samira',
      relationTag: 'Súdito / Conflito no Livro 3',
      relationDetail: 'Soberana de Sunavesta que revela sua crueldade no final do Livro 3.',
    },
  ],
  cartola: [
    {
      id: 'cartola_marx',
      label: 'Marx',
      targetCharId: 'marx',
      relationTag: 'Tabuleiro Oculto',
      relationDetail: 'Chefia o Sindicato dos Cartolas com portais-réplica no xadrez continental.',
    },
  ],
};

function inferDefaultOrigin(char: RosterCharacter): string {
  const hay = `${char.lore} ${char.official.title}`.toLowerCase();
  if (hay.includes('norte') || hay.includes('kalistrov')) return 'Império do Norte';
  if (hay.includes('yavanna')) return 'Reino de Yavanna';
  if (hay.includes('draktã')) return 'Reino de Draktã';
  if (hay.includes('fálaris') || hay.includes('sunavesta')) return 'Sunavesta';
  return 'Insula Terrena (Aenara)';
}

function inferDefaultWeaponId(charId: string): string {
  switch (charId) {
    case 'perola':
      return 'adagas_perola';
    case 'alcyone':
      return 'manopla_alma';
    case 'ari':
      return 'espada_conjurada_ari';
    case 'atchia':
      return 'rifle_viuvez_atchia';
    case 'vicent':
      return 'espada_espelhada';
    case 'martinus':
      return 'machado_martinus';
    case 'helio':
      return 'laminas_sombra_paralaxe';
    case 'gabriela':
      return 'faixas_lutador';
    default:
      return 'corrente_partilha_dor';
  }
}

export function getCharacterDossierProfile(char: RosterCharacter): CharacterDossierProfile {
  const existing = CHARACTER_DOSSIER_PROFILES[char.id];
  if (existing) return existing;

  const fallbackPriorities = CHARACTER_ZONE_PRIORITIES[char.id] ?? {
    head: 24,
    torso: 34,
    back: 14,
    arms: 14,
    legs: 14,
  };
  const fallbackRating = CHARACTER_COMBAT_RATINGS[char.id] ?? `${char.diff} • ${char.role}`;

  return {
    characterId: char.id,
    defaultPhaseIndex: 0,
    combatRating: fallbackRating,
    zonePriorities: fallbackPriorities,
    phases: [
      {
        id: 'canon',
        bookTag: 'CRÔNICA ATUAL',
        shortLabel: 'FASE CANÔNICA',
        title: `FASE CANÔNICA — ${char.official.title}`,
        age: char.age,
        height: char.height,
        origin: inferDefaultOrigin(char),
        affiliation: char.official.title,
        tier: char.tier,
        role: char.role,
        combatRating: fallbackRating,
        anatomicalState: 'Corpo Íntegro (Sem amputações)',
        enePhysiologySummary: char.ref,
        weaponId: inferDefaultWeaponId(char.id),
        weaponDisplayName: char.ref.split('—')[0]?.trim() || 'Armamento Canônico',
        weaponRangeBlocks: char.role.toLowerCase().includes('longo') ? 14.0 : 5.5,
        stats: { ...char.stats },
        phys: char.phys,
        lore: char.lore,
      },
    ],
    bonds: DEFAULT_CHARACTER_BONDS[char.id] ?? [],
    symbolisms: [
      {
        index: 1,
        title: 'Assinatura Visual & Combate',
        detail: char.phys,
      },
    ],
    psychologyNote: char.lore,
  };
}

export function stepCharacterPhaseIndex(
  currentIndex: number,
  phaseCount: number,
  delta: -1 | 1,
): number {
  if (phaseCount <= 1) return 0;
  return (currentIndex + delta + phaseCount) % phaseCount;
}

/**
 * Applies Law 1 (Zero Decorative Numbers): scales the 15 real combat attributes honestly
 * when switching a character's horizontal Book/Phase (e.g., Pérola Book 2 -> Book 3 -> Book 4).
 */
export function applyPhaseStatsOverlay(
  baseCombatStats: Combat25DPlayerStats,
  baseCharacter: RosterCharacter,
  phase: CharacterPhaseData,
): Combat25DPlayerStats {
  const forcaRatio = phase.stats.forca / Math.max(1, baseCharacter.stats.forca);
  const destrezaRatio = phase.stats.destreza / Math.max(1, baseCharacter.stats.destreza);
  const vigorRatio = phase.stats.vigor / Math.max(1, baseCharacter.stats.vigor);
  const percepcaoRatio = phase.stats.percepcao / Math.max(1, baseCharacter.stats.percepcao);
  const eneRatio = phase.stats.ene / Math.max(1, baseCharacter.stats.ene);

  const critChancePct = Math.min(
    100,
    Math.max(5, Math.round(baseCombatStats.critChancePct * (0.65 + 0.35 * percepcaoRatio))),
  );
  const critInterval = Math.max(1, Math.round(100 / Math.max(5, critChancePct)));

  return {
    ...baseCombatStats,
    maxHp: Math.max(80, Math.round(baseCombatStats.maxHp * (0.45 + 0.55 * vigorRatio))),
    maxEne: Math.max(120, Math.round(baseCombatStats.maxEne * (0.4 + 0.6 * eneRatio))),
    ad: Math.max(12, Math.round(baseCombatStats.ad * (0.35 + 0.65 * forcaRatio))),
    ap: Math.max(10, Math.round(baseCombatStats.ap * (0.35 + 0.65 * eneRatio))),
    as: Number(Math.max(0.55, baseCombatStats.as * (0.55 + 0.45 * destrezaRatio)).toFixed(2)),
    msPct: Math.max(55, Math.round(baseCombatStats.msPct * (0.75 + 0.25 * destrezaRatio))),
    critChancePct,
    critInterval,
    weaponRangeBlocks: phase.weaponRangeBlocks,
  };
}
