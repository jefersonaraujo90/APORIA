import {
  ARCANE_MAGICS_V58,
  ARCHIVED_DRAFTS_10,
  ARMOR_GRADES_V58,
  RANKED_ITEMS_V58,
  RANKED_WEAPONS_MAP,
  RANKED_WEAPONS_V58,
} from './widCatalogV58';
import { PSX_3D_WEAPONS_MAP } from './psxAssets';
import { APORIA_GITHUB_WEAPONS_MAP } from './aporiaGithubPack';
export * from './widCatalogV58';

export type WidTabId =
  | 'GAME'
  | 'CHAR'
  | 'INV'
  | 'ENE'
  | 'FORGE'
  | 'MAP'
  | 'SHOP'
  | 'BOOK'
  | 'STUDIO';
export type EneZoneId = 'OLHOS' | 'PERNAS' | 'MAOS' | 'MARCA';
export type CharDocView = 'full' | 'wanted' | 'official';
export type InvSubTab = 'BAG' | 'WEAPONS' | 'ARMORS' | 'ITEMS' | 'RUNES';
export type AmmoKey = 'azul' | 'branca' | 'carmesim' | 'purpura' | 'negra' | 'obsidiana';
export type EmpiricalDamageType = 'AD' | 'AP' | 'TRUE';

export interface TextRun {
  text: string;
  strong?: boolean;
  em?: boolean;
}

export type BookBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'p'; runs: TextRun[] }
  | { type: 'ul'; items: TextRun[][] }
  | { type: 'ol'; items: TextRun[][] };

export interface CanonVolume {
  id: string;
  tag: string;
  title: string;
  meta: string;
  blocks: BookBlock[];
}

export interface RosterCharacter {
  id: string;
  name: string;
  tier: string;
  role: string;
  diff: string;
  ref: string;
  age: string;
  height: string;
  stats: {
    forca: number;
    destreza: number;
    vigor: number;
    percepcao: number;
    ene: number;
  };
  phys: string;
  lore: string;
  wanted: {
    bounty: string;
    alias: string;
    rumor: string;
    reaction: string;
  };
  official: {
    title: string;
    est: string;
  };
}

export interface WeaponItem {
  id: string;
  name: string;
  tier: string;
  owner: string;
  fixed: { k: string; v: string }[];
  hex: { l: string; v: number }[];
  bars: { n: string; p: number }[];
  desc: string;
}

export interface ShopItem {
  name: string;
  cost: number;
  tip: string;
}

export interface ShopCategory {
  id: string;
  name: string;
  items: ShopItem[];
}

export interface MapNode {
  id: string;
  title: string;
  scale: string;
  desc: string;
  actions: string[];
}

export interface AmmoRecipe {
  key: AmmoKey;
  name: string;
  cost: string;
  desc: string;
}

export interface BarScaleTier {
  bg: string;
  txt: string;
  label: string;
}

export interface EmpiricalDamageResult {
  dmgType: EmpiricalDamageType;
  raw: number;
  finalDmg: number;
  mitigated: number;
  tag: string;
  message: string;
}

export const ENE_ZONES: readonly {
  id: EneZoneId;
  shortTitle: string;
  hudLabel: string;
  desc: string;
  colorClass: string;
}[] = [
  {
    id: 'OLHOS',
    shortTitle: 'OLHOS (Visão Interior)',
    hudLabel: 'OLHOS (Pupila Interior)',
    desc: 'Olhos ganham o formato real do espírito interior',
    colorClass: 'text-sky-300',
  },
  {
    id: 'PERNAS',
    shortTitle: 'PERNAS (A Dança)',
    hudLabel: 'PERNAS (A Dança)',
    desc: 'Habilita passos e adjetivos de escrita no chão',
    colorClass: 'text-emerald-300',
  },
  {
    id: 'MAOS',
    shortTitle: 'MÃOS (5 Dedos Nervosos & Sinais)',
    hudLabel: 'MÃOS (5 Dedos Nervosos & Sinais de Mão)',
    desc: 'Gatilhos dos 5 dedos nervosos, sinais cruzados e quebra de guarda',
    colorClass: 'text-amber-300',
  },
  {
    id: 'MARCA',
    shortTitle: 'TATUAGEM / MARCA',
    hudLabel: 'MARCA (Memória Desperta)',
    desc: 'Ativa memória implícita do poder despertado',
    colorClass: 'text-purple-300',
  },
] as const;

export const PAPERDOLL_SLOTS = [
  { slot: 'Cabeça / Olhos:', item: 'Óculos da Adinamia [A-]', color: 'text-sky-300' },
  { slot: 'Pescoço:', item: 'Gargantilha de Aço Negro', color: 'text-gray-300' },
  { slot: 'Torso / Armadura:', item: 'Aço Real (Grau 3)', color: 'text-lux-goldBright' },
  { slot: 'Esqueleto Interno:', item: 'Ossos de Metal (+15kg)', color: 'text-purple-300' },
  { slot: 'Mãos / Dedos:', item: 'Dedal da Costureira Cega [B-]', color: 'text-rose-300' },
  { slot: 'Utilitário / Bolsa:', item: 'Camundongo de Éter [B+]', color: 'text-emerald-300' },
] as const;

export const SAMIRA_RUNES = [
  {
    title: '1º Verbo / Runa Vampírica (Permanente)',
    color: 'text-sky-300',
    desc: 'Cristaliza as pupilas em azul-glacial. Aumenta força bruta, estamina e concede regeneração celular lenta mantendo a dor física.',
    active: true,
  },
  {
    title: '2º Verbo / Runa de Atrito (Escalonamento)',
    color: 'text-amber-300',
    desc: 'Ativa em combate prolongado. Cada golpe brutal recebido sem morrer eleva os atributos de Samira mantendo consciência total.',
    active: false,
  },
  {
    title: '3º Verbo / Metamorfose Noturna (4 Asas)',
    color: 'text-rose-400',
    desc: 'Exclusiva da noite. Pele cinza com artérias vermelhas, +8cm de altura e 4 asas. Agilidade avassaladora sob dor proporcional.',
    active: false,
  },
] as const;

export const AMMO_RECIPES: readonly AmmoRecipe[] = [
  {
    key: 'azul',
    name: 'Cápsula de Estige Azul (Alma Comum — Tier B)',
    cost: '1 Fragmento Astral + Chumbo',
    desc: 'Drena o fôlego e reduz a esquiva/AS do inimigo em -10%.',
  },
  {
    key: 'branca',
    name: 'Cápsula de Estige Branca (Ganki Hospedado — Tier B+)',
    cost: 'Essência da Coleira de Calibre',
    desc: 'Alimenta e infla o Ganki nas costas do inimigo para esmagá-lo.',
  },
  {
    key: 'carmesim',
    name: 'Cápsula de Estige Vermelha / Carmesim (Ganki Selvagem — Tier A-)',
    cost: 'Sangue Feral + Ferro Negro',
    desc: 'Persegue o cheiro de sangue fazendo curvas no ar e causa sangramento.',
  },
  {
    key: 'purpura',
    name: 'Cápsula de Estige Roxa / Púrpura (Alta Densidade Arcana — Tier A+)',
    cost: 'Essência Arcana + Prata',
    desc: 'Descarga concentrada de Magia Arcana [AP] com penetração espiritual.',
  },
  {
    key: 'negra',
    name: 'Cápsula de Estige Negra (Abissal — Tier SS)',
    cost: 'Núcleo de Ganki Arcaico + Obsidiana',
    desc: 'Ruptura abissal que acrescenta Dano Verdadeiro ignorando armadura.',
  },
  {
    key: 'obsidiana',
    name: 'Cartucho de Obsidiana Azul (Rifle Atchia)',
    cost: 'Lasca de Obsidiana + ENE',
    desc: 'Projétil de alta velocidade para tiros cirúrgicos a 450m.',
  },
];

export const INITIAL_AMMO_STOCK: Record<AmmoKey, number> = {
  azul: 4,
  branca: 3,
  carmesim: 5,
  purpura: 2,
  negra: 1,
  obsidiana: 10,
};

export const CANON_VOLUMES: readonly CanonVolume[] = [
  {
    id: 'vol1',
    tag: 'LIVRO 1',
    title: '1. Livro 1: Internato Rosewood, Mãos de Anjos & Lua Sangrenta',
    meta: 'Anos 230 a 249 • Sunavesta',
    blocks: [
      { type: 'h2', text: 'LIVRO 1 — DO INTERNATO ROSEWOOD À 3ª GUERRA DO ECLIPSE LUNAR' },
      {
        type: 'p',
        runs: [
          { text: 'Arco 01 — "O Lar das Bonecas de Cetim" (Internato Feminino Rosewood): ', strong: true },
          { text: 'Apresenta a infância opressora de ' },
          { text: 'Ari', strong: true },
          { text: ' e ' },
          { text: 'Samira', strong: true },
          { text: ' (Ano 242). No ' },
          { text: 'Cap. 01 ("Onde o Sol Não Aquece")', em: true },
          { text: ', Ari desperta apática, incomodada até com a luz do sol, e prende no cabelo o ' },
          { text: 'hibisco amarelo', strong: true },
          { text: ' dado por Samira. No banheiro, diante do espelho, suporta o toque falsamente maternal da inspetora ' },
          { text: 'Jhane (Jhona)', strong: true },
          { text: ' enquanto a amaldiçoa em silêncio. O arco retrata a brutalidade entre ' },
          { text: 'Cereza', strong: true },
          { text: ' e ' },
          { text: 'Sylpha', strong: true },
          { text: ' sob o coordenador ' },
          { text: 'Tyniot', strong: true },
          { text: ', Samira esquecida por dias na ' },
          { text: 'Sala Escura', strong: true },
          { text: ' (' },
          { text: 'Cap. 06: "Cheiro Podre"', em: true },
          { text: '), o suicídio da novata ' },
          { text: 'Vika', strong: true },
          { text: ', o passado de ' },
          { text: 'Marlona', strong: true },
          { text: ' com ' },
          { text: 'Tom', strong: true },
          { text: ' e o clímax em três partes: ' },
          { text: '"Dia do Coelho"', strong: true },
          { text: ' (onde a regra diante da entidade com máscara de coelho na floresta escura é fingir que não viu, não demonstrar medo e voltar olhando para o chão).' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'O Segredo Subterrâneo de Rosewood: ', strong: true },
          { text: 'O internato foi construído como fachada para esconder uma escavação fracassada rumo a ' },
          { text: 'Gehenna', em: true },
          { text: '. Possui centenas de andares abaixo do solo com corredores cada vez mais sujos e hostis. Anos depois, quando Samira e Ari tentam incendiar Rosewood, o fogo se apaga sozinho e o prédio permanece intacto.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Arco 02 — "Mãos de Anjos": ', strong: true },
          { text: 'Primeiro salto temporal sob a treinadora ' },
          { text: 'Khamala', strong: true },
          { text: ' e o aprendizado da Energia Vital (ENE). O vínculo entre Ari e Samira atinge o auge (' },
          { text: 'Cap. 28: "Minha Querida Hibisco"', em: true },
          { text: '), enquanto ' },
          { text: 'Cereza', strong: true },
          { text: ' desenvolve anorexia obsessiva (' },
          { text: 'Cap. 30: "Sob os Ossos"', em: true },
          { text: ') e cruza o caminho de ' },
          { text: 'Alcyone', strong: true },
          { text: '.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Arco 03 — "Lua Sangrenta" (A Guerra de 3 Frentes): ', strong: true },
          { text: 'No Outono de 249, um alinhamento forçado entre Lua e Sol provoca meses de chuva de sangue: Aliança das Nações (Sunavesta, Ganda Grabê, Yavanna, Ziragot e Draktã) vs. ' },
          { text: 'Borineya (Império Kalistrov)', strong: true },
          { text: ' vs. Gankis. Em ' },
          { text: '"Medo Arcaico"', em: true },
          { text: ', um ' },
          { text: 'Ganki Arcaico', strong: true },
          { text: ' rebelado fatia cavaleiros e vampiros como papel antes da chegada de ' },
          { text: 'Dario Brando', strong: true },
          { text: '. No desfecho, apenas Samira e ' },
          { text: 'Ekhgger', strong: true },
          { text: ' sobrevivem ao despertar na câmara, Alcyone destrói as mãos fundindo-se à armadura negra e as Torres Vampíricas se comprimem sob pressão brutal.' },
        ],
      },
    ],
  },
  {
    id: 'vol2',
    tag: 'LIVROS 2 E 3',
    title: '2. Livros 2 e 3: Yavanna, Campo das Flores-Mortas, Krakena & "O Rei dos Vermes"',
    meta: 'Anos 249 a 256+ • Reconstrução e Queda Moral',
    blocks: [
      { type: 'h2', text: 'LIVROS 2 E 3 — DE YAVANNA AO CAMPO DAS FLORES-MORTAS E AO REI DOS VERMES' },
      {
        type: 'p',
        runs: [
          { text: 'Livro 2 (Anos 249 a 252): ', strong: true },
          { text: 'O mensageiro Fhion relata o massacre dos Homens-Ursos do Príncipe Cronpa em ' },
          { text: 'Ganda Grabê', strong: true },
          { text: ' pelos Sahuagins de Aleaxtis e o sumiço do comandante Chi Yang. Samira salva ' },
          { text: 'Martinus', strong: true },
          { text: ' e a jovem ' },
          { text: 'Pérola Perona', strong: true },
          { text: ', financia a reconstrução da Muralha Leste de ' },
          { text: 'Reino de Yavanna', strong: true },
          { text: ' junto de ' },
          { text: 'Hélio', strong: true },
          { text: ', e acolhe ' },
          { text: 'Alcyone', strong: true },
          { text: ' e sua filha adotiva ' },
          { text: 'Margarita', strong: true },
          { text: ' (com o guardião demoníaco de pelúcia de ' },
          { text: 'Ursinhos Felizes!', em: true },
          { text: '). O grupo reúne ' },
          { text: 'Vicent Herculé, Atchia, Marx e Godra', strong: true },
          { text: ' sob a Honra Nobre da Rainha de Yavanna.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Travessia pelo Campo das Flores-Mortas (Entre Yavanna e Draktã): ', strong: true },
          { text: 'Entre as fronteiras de Yavanna e do ' },
          { text: 'Reino de Draktã', strong: true },
          { text: ' estende-se o ' },
          { text: 'Campo das Flores-Mortas', strong: true },
          { text: ', planície de pétalas secas, cinzas de antigas batalhas e emboscadas onde Pérola recebe o corte de prenúncio no bíceps esquerdo e a expedição testemunha o custo real da guerra pós-Eclipse.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Livro 3 — Krakena & "O Rei dos Vermes": ', strong: true },
          { text: 'Na costa do Reino de Draktã (Rainha Kayda e Príncipe Fredd), Pérola negocia na gruta submersa da cthuliana ' },
          { text: 'Krakena', strong: true },
          { text: ' contra as Larvas Quimera. Na segunda metade, explode o divisor de águas ' },
          { text: 'Cap. 123 — "O Rei dos Vermes"', strong: true },
          { text: ', protagonizado por ' },
          { text: 'Vicent Herculé', strong: true },
          { text: ' (que perde dois dedos) e ' },
          { text: 'Atchia', strong: true },
          { text: ', um arco visceral que mata dois personagens centrais e expõe todos os reis e governantes como vilões.' },
        ],
      },
    ],
  },
  {
    id: 'vol3',
    tag: 'LIVROS 4 A 6',
    title: '3. Livros 4 a 6: Queda do Palácio de Draktã, Ponte de Nakrov & Sunacra',
    meta: 'Guerra Continental, Era dos Dragões e Gelo Vibrante',
    blocks: [
      { type: 'h2', text: 'LIVROS 4 A 6 — QUEDA DE DRAKTÃ, PONTE DE NAKROV E O AVANÇO DE SUNACRA' },
      {
        type: 'p',
        runs: [
          { text: 'Livro 4 (A Queda do Palácio Real de Draktã): ', strong: true },
          { text: 'Com a crise dos governantes, ' },
          { text: 'Cereza', strong: true },
          { text: ' governa sob extrema instabilidade psicológica até ser assassinada pelo filho de Dario Brando. No Reino de Draktã, ' },
          { text: 'Pérola Perona', strong: true },
          { text: ' (~21 anos) ' },
          { text: 'perde o braço esquerdo', strong: true },
          { text: ', passa a vestir o sobretudo preto herdado de Martinus, massacra suas colegas na Academia Lacei e ' },
          { text: 'explode o Palácio Real de Draktã', strong: true },
          { text: ', combatendo com um único braço usando chutes, teleporte e adagas em correntes de 7 metros.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Livro 5 (Era dos Dragões & Guerra contra Borineya): ', strong: true },
          { text: 'Desperta o primeiro Dragão verdadeiro em ' },
          { text: '"O Sol da Meia-Noite"', em: true },
          { text: '. ' },
          { text: 'Alcyone', strong: true },
          { text: ' marcha contra ' },
          { text: 'Borineya (Império Kalistrov)', strong: true },
          { text: ' ao lado de ' },
          { text: 'Margarita', strong: true },
          { text: ', travando uma guerra psicológica implacável que leva a linhagem vampírica do Norte à extinção, enquanto ' },
          { text: 'Alexya Kalistrov', strong: true },
          { text: ' enverga sua Armadura Prateada e Branca de alta mobilidade.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Livro 6 (Ponte-Muralha de Nakrov & Continente Sunacra): ', strong: true },
          { text: 'A uma hora a leste de Borineya ergue-se a ' },
          { text: 'Ponte-Muralha de Nakrov', strong: true },
          { text: ', construída sobre o Mar Estrelado sem fundo e partida ao meio pela mordida de uma criatura abissal quando os engenheiros avistaram ' },
          { text: 'Sunacra', strong: true },
          { text: '. O avanço do ' },
          { text: 'Gelo Vibrante', strong: true },
          { text: ' inaugura a travessia para o verdadeiro continente exterior [Escala 5.0].' },
        ],
      },
    ],
  },
  {
    id: 'vol4',
    tag: 'O FINAL DEFINITIVO',
    title: '4. O Final Definitivo: Homo-Deus & "A Memória do que Nunca Existiu"',
    meta: 'Colapso da Teia Multiversal e a Dança de Marx em Gehenna',
    blocks: [
      { type: 'h2', text: 'O DESFECHO DA CRÔNICA — HOMO-DEUS E O COLAPSO DA TEIA' },
      {
        type: 'p',
        runs: [
          { text: 'Marx e o Primeiro Ganki "Homo-Deus": ', strong: true },
          { text: 'Sem mentir nem assassinar seu espírito no ' },
          { text: 'Sanctus Espiritual', em: true },
          { text: ', ' },
          { text: 'Marx', strong: true },
          { text: ' permitiu que seu Ganki evoluísse alimentando-se exclusivamente dele sem sair do Sanctus, quebrando a trava que arrasta os Arcaicos para ' },
          { text: 'Gehenna', em: true },
          { text: '. Nasceu ' },
          { text: 'Homo-Deus', strong: true },
          { text: ': o primeiro Ganki genuinamente bondoso e virtuoso, cujo objetivo — compartilhado por Marx — era abrir Gehenna e libertar trilhões de Gankis da escravidão humana.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'A Dança Silenciosa em Gehenna: ', strong: true },
          { text: 'Marx desce a Gehenna, onde os Gankis Arcaicos se ajoelham. Em silêncio absoluto, executa uma ' },
          { text: 'Dança de Gehenna', strong: true },
          { text: ' que relata tudo o que ocorreu na superfície. O ' },
          { text: 'Ponto Final Obrigatório', strong: true },
          { text: ' unifica as linhas da Teia 3D/4D em que seu plano triunfou e ' },
          { text: 'apaga todas as outras realidades', strong: true },
          { text: '.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: '"A Memória do que Nunca Existiu": ', strong: true },
          { text: 'Enquanto as estrelas do Elysium caem e as linhas alternativas da Teia se rasgam, memórias das vidas felizes que os protagonistas nunca viveram vazam para suas mentes nos instantes finais:' },
        ],
      },
      {
        type: 'ul',
        items: [
          [
            { text: 'Vicent Herculé', strong: true },
            { text: ', no alto do Castelo de Alabastro, chora diante das ardósias azuis ao reviver a memória onde vestia azul, beijava ' },
            { text: 'Atchia', strong: true },
            { text: ' e recebia o abraço orgulhoso do pai antes do sono rasgar sua alma.' },
          ],
          [
            { text: 'Samira', strong: true },
            { text: ', escorada em um muro de pedras, sente que não haverá outro sol; vê a realidade onde ' },
            { text: 'Ari', strong: true },
            { text: ' a aguardava para viverem juntas em paz, sem tempo sequer de preparar seu café da manhã favorito.' },
          ],
          [
            { text: 'Hélio', strong: true },
            { text: ' sente sua máscara fria desmoronar ao vislumbrar ' },
            { text: 'Pérola', strong: true },
            { text: ' puxando-o da rocha com uma risada travessa antes de se dispersar.' },
          ],
          [
            { text: 'Ari', strong: true },
            { text: ', abraçada pelo último sobrevivente dos Cães de Fálaris sob o peso da culpa, é envolvida pelo cheiro, toque e voz de Samira antes do silêncio final.' },
          ],
        ],
      },
    ],
  },
  {
    id: 'vol5',
    tag: 'COSMOLOGIA',
    title: '5. Cosmologia: Aenara, Os 7 Planos (0.1–5.0) & Os 7 Monumentos',
    meta: 'Física Cósmica, Elysium, Mar Estrelado e Estruturas Ancestrais',
    blocks: [
      { type: 'h2', text: 'OS 7 PLANOS DE AENARA (ESCALA 0.1–5.0) E OS 7 MONUMENTOS' },
      {
        type: 'p',
        runs: [
          { text: 'A escala cósmica de perigo de ' },
          { text: 'Aenara', strong: true },
          { text: ' vai de ' },
          { text: '0.1 (Mundo Real)', strong: true },
          { text: ' até ' },
          { text: '5.0', strong: true },
          { text: ' (com uma trincheira da 2ª Guerra Mundial equivalendo a 0.3):' },
        ],
      },
      {
        type: 'ol',
        items: [
          [
            { text: 'Insula Terrena [Escala 0.8]: ', strong: true },
            { text: 'Continente e mares conhecidos das 6 Nações (Sunavesta, Reino de Draktã, Reino de Yavanna, Reino de Ziragot, Borineya e Ganda Grabê).' },
          ],
          [
            { text: 'Gehenna [Escala 3.8]: ', strong: true },
            { text: 'Plano infernal localizado poucos metros abaixo do solo, inacessível por escavação física; prisão dos Gankis Arcaicos.' },
          ],
          [
            { text: 'Mar Estrelado [Escala 5.0]: ', strong: true },
            { text: 'Água cristalina e escura de gravidade sufocante que ' },
            { text: 'não possui fundo', strong: true },
            { text: '; único acesso marítimo ao continente Sunacra.' },
          ],
          [
            { text: 'Dimensão Arcana [Escala 2.1]: ', strong: true },
            { text: 'Contraparte 4D composta inteiramente de Magia Arcana ("vento"), fonte da energia puxada para a Bexiga de ENE durante A Dança e lar de Animais Arcanos 99,99% invisíveis.' },
          ],
          [
            { text: 'Elysium [Escala 3.5 a 5.0]: ', strong: true },
            { text: 'O próprio céu de Aenara, onde estrelas e Lua giram sob leis incompreensíveis e entidades acima das nuvens impedem qualquer máquina voadora.' },
          ],
          [
            { text: 'Sanctus Espiritual [Escala 3.0]: ', strong: true },
            { text: 'Plano interior onde ocorrem os duelos e pactos com espíritos.' },
          ],
          [
            { text: 'Continente Sunacra [Escala 5.0]: ', strong: true },
            { text: 'Território colossal além do Gelo Vibrante onde sempre existe um predador maior.' },
          ],
        ],
      },
      { type: 'h3', text: 'OS 7 GRANDES MONUMENTOS DA INSULA TERRENA' },
      {
        type: 'ul',
        items: [
          [{ text: '1. Ponte-Muralha de Nakrov: ', strong: true }, { text: 'Erguida sobre o Mar Estrelado e decepada ao meio por uma única mordida abissal.' }],
          [{ text: '2. Torre de Roi Casta: ', strong: true }, { text: 'A oeste do Reino de Draktã; esmagada por uma única pata do tamanho de uma cidade vinda das nuvens do Elysium.' }],
          [{ text: '3. Árvore Kairo ("Árvore de Gehenna"): ', strong: true }, { text: 'A 2 dias de Yavanna; conversa mentalmente com os nascidos locais e está ligada a Marx.' }],
          [{ text: "4. Mares D'Luma: ", strong: true }, { text: 'A sudeste de Sunavesta; lar submerso dos Íluns (Maré Primordial [Ágara], Lava, Sargasso e Coral) e pedras flutuantes que furam o limite do céu.' }],
          [{ text: '5. Vale de Onibaba (10 km): ', strong: true }, { text: 'Estátua petrificada colossal que esconde uma arma geradora de poder atrás das costas enquanto aponta acusadoramente para o horizonte.' }],
          [{ text: '6. Sr. God of the Jazz (9m) & 7. Subterrâneos de Rosewood / Cabana do Marx.', strong: true }],
        ],
      },
    ],
  },
  {
    id: 'vol6',
    tag: 'GEOPOLÍTICA & ARMADURAS',
    title: '6. As 6 Nações da Insula Terrena & Identidade das Armaduras',
    meta: 'Geografia Política e Design Canônico das Blindagens',
    blocks: [
      { type: 'h2', text: 'AS 6 NAÇÕES DA INSULA TERRENA E SUAS ARMADURAS CANÔNICAS' },
      {
        type: 'p',
        runs: [
          { text: 'Cada uma das 6 Nações soberanas da Insula Terrena possui identidade militar, cultural e estética própria, refletida diretamente na forja de suas armaduras:' },
        ],
      },
      {
        type: 'ol',
        items: [
          [
            { text: 'Reino de Yavanna — Armadura de Cavaleira (Padrão Samira): ', strong: true },
            { text: 'Aço preto brilhoso em formatos circulares e curvos, elmo-máscara que protege rosto e topo da cabeça, penas de corvo no cinto, 1 braço envolto apenas em tecido, detalhes cinza-escuro e capuz pequeno integrado.' },
          ],
          [
            { text: 'Sunavesta — Armadura Solar: ', strong: true },
            { text: 'Bronze e prata polida brilhante com formas arredondadas e capa 100% branca; usada culturalmente direto sobre a pele nua sem nenhuma roupa por baixo (com versão equipada com Elmo Esférico de Aço fechado como uma bola para guerreiros altos).' },
          ],
          [
            { text: 'Reino de Draktã — Armadura Real Dracônica: ', strong: true },
            { text: 'Prata polida e azul-celeste com detalhes dourados, formatos espirais com fissuras dracônicas e capa vermelha — usando Capas Duplas no topo da hierarquia real.' },
          ],
          [
            { text: 'Reino de Ziragot (Casa Herculé) — Armadura Nobre de Esgrima: ', strong: true },
            { text: 'Localizado a noroeste de Sunavesta; forja com geometria sofisticada em losangos, ombreira assimétrica desenhada para esgrima técnica e capa bordada de alta dignidade.' },
          ],
          [
            { text: 'Borineya (Império Kalistrov) — Armadura Imperial: ', strong: true },
            { text: 'Placas maciças em Vermelho-Carmesim Intenso da máquina militar de Dario Brando e Iviniki Kalistrov, além da variante de alta mobilidade — a ' },
            { text: 'Armadura Prateada e Branca de Alexya Kalistrov', strong: true },
            { text: ' (Livros 5–6).' },
          ],
          [
            { text: 'Ganda Grabê (Costa Leste — Homens-Ursos): ', strong: true },
            { text: 'Reino costeiro do Príncipe Cronpa, cuja pelagem densa concede vantagem biológica natural na retenção defensiva de ENE nos fios frente aos ataques marítimos de Aleaxtis.' },
          ],
        ],
      },
    ],
  },
  {
    id: 'vol7',
    tag: 'ENE & MAGIA ARCANA',
    title: '7. Fisiologia Real da ENE (6 Modos), 5 Dedos Nervosos & Magia Arcana (A Dança)',
    meta: 'Anatomia Energética, Condutores Leves e Lei da Espiral Dupla',
    blocks: [
      { type: 'h2', text: 'FISIOLOGIA ANATÔMICA DA ENE E CONJURAÇÃO POR A DANÇA' },
      {
        type: 'p',
        runs: [
          { text: 'Os 6 Modos Fisiológicos Reais da ENE: ', strong: true },
          { text: '(1) ' },
          { text: 'Músculos (Enrijecimento)', strong: true },
          { text: ': blindagem física e +AD com dreno acelerado de 2.25x ENE; (2) ' },
          { text: 'Pele', strong: true },
          { text: ': película superficial anti-corte e anti-sangramento; (3) ' },
          { text: 'Pelos e Cabelos', strong: true },
          { text: ': reserva defensiva de baixíssimo dreno (0.72x) com sinergia biológica para cabeleiras/pelagens densas; (4) ' },
          { text: 'O Paradoxo do Cérebro', strong: true },
          { text: ': exige 100% de relaxamento muscular via meditação para a ENE vencer a tensão corporal, subir ao cérebro e desbloquear cálculos e Magia Arcana extremos; (5) ' },
          { text: 'Sinais de Mão & 5 Dedos Nervosos', strong: true },
          { text: ': palmas juntas e punhos acumulam ENE, sinais cruzados aceleram a transferência e cada um dos 5 dedos atua como micro-gatilho nervoso; (6) ' },
          { text: 'Tatuagens Dinâmicas, Olhos & Condutores Leves', strong: true },
          { text: ': tatuagens acendem exatamente onde a ENE se concentra, a pupila assume a forma do espírito interior e anéis, pulseiras e luvas finas aceleram o fluxo (manoplas metálicas grossas bloqueiam o circuito nervoso).' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'A Dança (Escrita Corporal na Dimensão Arcana): ', strong: true },
          { text: 'A conjuração exige estrutura sintática rígida: ' },
          { text: '1º Pose Inicial + 2º Passos/Adjetivos', strong: true },
          { text: ' (onde a leveza ou peso definem o efeito, como Polvo do Pacífico vs. Polvo do Atlântico) ' },
          { text: '+ 3º Ponto Final Obrigatório', strong: true },
          { text: '. O movimento puxa energia da ' },
          { text: 'Dimensão Arcana ("vento")', strong: true },
          { text: ' para a ' },
          { text: 'Bexiga de ENE', strong: true },
          { text: ', convertendo-a em ' },
          { text: 'Magia Arcana', strong: true },
          { text: ' com ' },
          { text: 'Impulso Vetorial', strong: true },
          { text: '.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Lei da Espiral Dupla & Lei dos 72 Ramos: ', strong: true },
          { text: 'Em qualquer arma ou relíquia, o Original conserva 100% do poder, a 1ª Réplica apenas 10% e a 2ª Réplica 0%. Humanos suportam no máximo 1/4 do poder de um Ganki — com exceção única de Marx no Sanctus Espiritual.' },
        ],
      },
    ],
  },
  {
    id: 'vol8',
    tag: 'ECOLOGIA & ENTIDADES',
    title: '8. Ecologia: Os 4 Graus de Gankis, Aureoles Invertidos & A Raça Alada do Elysium',
    meta: 'Cadeia Trófica Espiritual e Predadores Celestes',
    blocks: [
      { type: 'h2', text: 'ECOLOGIA OCULTA DE AENARA — GANKIS, AUREOLES E O ELYSIUM' },
      {
        type: 'p',
        runs: [
          { text: 'Os 4 Graus Evolutivos dos Gankis: ', strong: true },
          { text: 'Espíritos que parasitam ou convivem com seres vivos e evoluem em quatro patamares — desde os ' },
          { text: 'Gankis Comuns/Hospedados', strong: true },
          { text: ' (alimentados por estresse ou cápsulas de Estige Branca), passando pelos ' },
          { text: 'Selvagens', strong: true },
          { text: ' e ' },
          { text: 'Superiores Conscientes', strong: true },
          { text: ' (que descobriram a armadilha evolutiva e se rebelaram contra a prisão em Gehenna), até os temíveis ' },
          { text: 'Gankis Arcaicos', strong: true },
          { text: ' — entidades capazes de dizimar exércitos inteiros em segundos.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Aureoles Invertidos: ', strong: true },
          { text: 'Anomalias biológicas e espirituais de polaridade revertida que distorcem a leitura convencional de ENE, geram pressão atmosférica anormal e sinalizam colapsos de fronteira entre a Insula Terrena, a Dimensão Arcana e Gehenna.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'A Raça Alada do Elysium: ', strong: true },
          { text: 'Acima do teto de nuvens habitam seres alados e colossos celestes que vigiam o limite vertical do céu. Por conhecerem o poder destrutivo dessas entidades — exemplificado pela pata colossal que pulverizou a Torre de Roi Casta — nenhuma das 6 Nações ousa construir máquinas voadoras, restando apenas as rochas flutuantes de Mares D’Luma como exceção inexplicada.' },
        ],
      },
    ],
  },
  {
    id: 'vol9',
    tag: 'BIOLOGIA VÍNICA',
    title: '9. Biologia Vínica, Lacamatrias, Sartryrie & Emaalov e Edyr',
    meta: 'Útero Universal, Taxonomia em Latim e a Metrópole Vazia',
    blocks: [
      { type: 'h2', text: 'A ESPÉCIE VÍNICA — BIOLOGIA, LACAMATRIAS E A FUGA DE EMAALOV' },
      {
        type: 'p',
        runs: [
          { text: 'O Segredo do "Útero Universal" ([Gene Vínico + ENE + Espécies]): ', strong: true },
          { text: 'As Vínicas envelhecem como vinho, refinando densidade carnal, beleza e controle biológico com a idade, e possuem o único sistema reprodutor capaz de gerar híbridos férteis com espécies incompatíveis. Suas linhagens usam taxonomia oculta em latim (como ' },
          { text: 'Vínica Versipellis do Meridies', em: true },
          { text: '), mantida sob sigilo em Sunavesta para esconder cruzamentos antigos feitos em zonas de catástrofe. É esse legado genético que permitiu a ' },
          { text: 'Ekhgger', strong: true },
          { text: ' sobreviver ao colapso de 249.' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Anatomia das Primordiais (2,90m–3,20m) vs. Descendentes (1,77m+): ', strong: true },
          { text: 'Porte monumental com gestação acelerada de ' },
          { text: '2 meses', strong: true },
          { text: ' — fator demográfico que moldou os 87% de população feminina e a economia de luxo de Sunavesta (onde utilizam joias de correntes douradas e a ' },
          { text: 'Balança Anatômica', strong: true },
          { text: ').' },
        ],
      },
      {
        type: 'p',
        runs: [
          { text: 'Lacamatrias, Rainha Sartryrie (140 Esposos) e Emaalov & Edyr: ', strong: true },
          { text: 'Na metrópole hoje completamente vazia de ' },
          { text: 'Lacamatrias', strong: true },
          { text: ', a Rainha ' },
          { text: 'Sartryrie', strong: true },
          { text: ' (3,60m–3,80m) mantinha 140 esposos de ' },
          { text: '140 espécies distintas', strong: true },
          { text: ' desconhecidas de todos os mapas humanos. Meses antes do desaparecimento total da cidade, a Primordial ' },
          { text: 'Emaalov (3,00m)', strong: true },
          { text: ' fugiu para uma mansão rural com seu marido humano ' },
          { text: 'Edyr (1,80m)', strong: true },
          { text: ' — com quem teve mais de 50 filhos cujos netos partiram em missão secreta — por ter percebido a tempo que o ritual final de Lacamatrias era uma armadilha dos governantes.' },
        ],
      },
    ],
  },
];

export const ROSTER_DB: Record<string, RosterCharacter> = {
  samira: {
    id: 'samira',
    name: 'SAMIRA',
    tier: 'Classe A',
    role: 'Lutadora AD • Média Distância',
    diff: '6.5 / 10',
    ref: 'Atributos Equilibrados • Leitura de Espaçamento & A Dança (Pose Inicial + Passos + Ponto Final)',
    age: '26 anos (Livro 3)',
    height: '1,63 m (Real)',
    stats: { forca: 245, destreza: 280, vigor: 310, percepcao: 220, ene: 290 },
    phys: 'Cabelo preto curto corte bob bagunçado com ahoge, olhos azul-cristal brilhantes com pálpebras naturalmente baixas (olhar felino/gentil), sardas no nariz/bochechas e pintinha perto do lábio. 1,63m, seios imensos (>104cm) com caimento natural em gota, cintura fina, quadris largos, nádegas em coração invertido e monte de Vênus saliente.',
    lore: 'Sobrevivente de Rosewood (onde passou dias esquecida na Sala Escura e matou uma inspetora nos dentes e cabeçadas) e da Guerra do Eclipse (onde absorveu 3 Runas/Verbos e matou Khamala). Reconstruiu a muralha leste de Yavanna. Ama Ari em segredo. Traje e arma de média distância em reformulação autoral.',
    wanted: {
      bounty: '850 Moedas de Ouro',
      alias: '"A Baixinha Peituda dos Olhos de Diamante"',
      rumor: 'Dizem nas tavernas que hipnotiza homens com o corpo para roubar moedas na cama.',
      reaction: '— "Baixinha?! Eu sou mais alta que o infeliz que desenhou isso! E nunca roubei ouro de ninguém na cama!"',
    },
    official: {
      title: 'Dama Samira de Yavanna • Cavaleira de Aço Real (Classe A)',
      est: 'Força Estimada: 210 a 340 pts (Sobe à noite na Runa 3)',
    },
  },
  ari: {
    id: 'ari',
    name: 'ARI',
    tier: 'Classe A',
    role: 'Tanque & Lutadora AD • Curta/Média',
    diff: '7.5 / 10',
    ref: 'Inspiração de Gameplay: Riven (LoL) — Cancelamento de Animação + Conjuração de 90kg',
    age: '26 anos',
    height: '1,77 m (70 kg)',
    stats: { forca: 340, destreza: 215, vigor: 330, percepcao: 190, ene: 250 },
    phys: 'Loira de olhos azul-gelo claros, 1,77m, físico escultural e pesado. Em Rosewood, a única cor viva em seu cabelo era o hibisco amarelo dado por Samira.',
    lore: 'Líder dos "Cães de Fálaris" (8 integrantes). Materializa e desmaterializa sua Montante de 90kg com corrente no meio do giro por preguiça de carregar peso. Visual e psicologia atualizados (menos focada em homens, refletindo seu trauma de infância e seu amor reprimido por Samira).',
    wanted: {
      bounty: '900 Moedas de Ouro',
      alias: '"A Filha de Afrodite / O Cão Loiro"',
      rumor: 'Demole tavernas inteiras conjurando uma viga de ferro de 90 quilos do ar.',
      reaction: '— "900 moedas? Quem foi o mão-de-vaca que me avaliou abaixo de mil?!"',
    },
    official: {
      title: 'Comandante Mercenária dos Cães de Fálaris',
      est: 'Força Estimada: 310 a 390 pts',
    },
  },
  perola: {
    id: 'perola',
    name: 'PÉROLA PERONA',
    tier: 'B ➔ A+',
    role: 'Assassina Híbrida • Curto/Médio/Longo',
    diff: '8.5 / 10',
    ref: 'Inspiração: Katarina (LoL) + Maeve (Paladins) — Adagas em Correntes de 7m + Teleporte c/ 1 Braço',
    age: '17 (L2) ➔ 19 (L3) ➔ 21 anos (L4)',
    height: '1,53 m a 1,59 m',
    stats: { forca: 155, destreza: 350, vigor: 200, percepcao: 320, ene: 285 },
    phys: 'Rosto diamante com sardas, olhos grandes com pupilas vermelhas, cabelos vermelhos vibrantes, seios muito pequenos, vulva volumosa. No Livro 4, NÃO possui o braço esquerdo e veste o sobretudo preto oversized do pai Martinus.',
    lore: 'Evolui da menina birrenta que carregava armas demais (Livro 2) e aluna da Academia Lacei que negocia nua com Krakena (Livro 3) para a assassina implacável de um braço só que massacra as colegas de Lacei e explode o Palácio Real de Draktã no Livro 4, carregando nas costas a Lança-Espada Dracônica de Runa Verde.',
    wanted: {
      bounty: '2.500 Moedas de Ouro (Livro 4)',
      alias: '"A Ruína de Um Braço de Draktã"',
      rumor: 'Explodiu o Palácio Real e luta com correntes de 7 metros e teleporte usando apenas o braço direito e chutes.',
      reaction: '— "..." (Pérola apenas puxa o capuz do sobretudo de seu pai Martinus).',
    },
    official: {
      title: 'Alvo Continental Prioritário • Ex-Academia Lacei',
      est: 'Letalidade Estimada: 280 a 430 pts',
    },
  },
  alcyone: {
    id: 'alcyone',
    name: 'ALCYONE',
    tier: 'Classe S',
    role: 'Assassino Híbrido • Curto Alcance (Avanço Longo)',
    diff: '8.0 / 10',
    ref: 'Inspiração: Briar (LoL) + Vora (Paladins) — Garras, Avanço Veloz & Frenesi Sanguinário',
    age: '37 anos',
    height: '1,91 m',
    stats: { forca: 390, destreza: 310, vigor: 460, percepcao: 300, ene: 420 },
    phys: '1,91m, esguio, 100% fundido à Armadura Real de Prata + Armadura Negra Vampírica com símbolo vermelho da runa no peito e manto vermelho rasgado como cachecol. Luta com as garras da própria armadura.',
    lore: 'Mantém um amor psicanalítico doentio com Cereza ("peças de encaixe com agulhas"). Quando o filho de Dario Brando mata Cereza no Livro 4, Alcyone marcha ao Norte com Margarita (sua âncora de consciência) para travar uma guerra psicológica que extermina os vampiros do Norte e aterroriza Mikaela.',
    wanted: {
      bounty: '1.200 Moedas de Ouro (Classe S)',
      alias: '"O Cavaleiro Negro Demônio"',
      rumor: 'Monstro sem rosto que estraçalha esquadrões na neblina e anda com uma menina loira.',
      reaction: '— "Fale baixo. A Margarita acabou de dormir."',
    },
    official: {
      title: 'Ex-Guarda Real de Sunavesta',
      est: 'Força Estimada: 380 a 700+ pts (No Livro 5)',
    },
  },
  atchia: {
    id: 'atchia',
    name: 'ATCHIA',
    tier: 'Classe B+',
    role: 'Flanco Atiradora AP • Longo Alcance',
    diff: '7.0 / 10',
    ref: 'Inspiração: Lian (Paladins) — Mobilidade Elegante & Precisão Cirúrgica com Rifle de Obsidiana',
    age: '33 anos',
    height: '1,80 m (100% Humana)',
    stats: { forca: 75, destreza: 240, vigor: 120, percepcao: 370, ene: 210 },
    phys: '100% Humana. 1,80m, longos cabelos loiros dourados ondulados, olhos verdes claros doces, busto farto mas proporcional (ajustado na Imagem 8), cintura fina e coxas grossas.',
    lore: 'Porta o Rifle Azul de Obsidiana que só funciona ao toque dela. Tímida no amor, demonstra afeto cozinhando, costurando roupas, ouvindo por horas e encostando a cabeça no ombro de Vicent. Co-protagonista trágica de "O Rei dos Vermes" (Cap. 123).',
    wanted: {
      bounty: '410 Moedas de Ouro',
      alias: '"O Clarão Azul do Horizonte"',
      rumor: 'Abate alvos a 450 metros com munição mágica de obsidiana.',
      reaction: '— "Será que o Vicent viu esse cartaz...?"',
    },
    official: {
      title: 'Franco-Atiradora do Grupo de Samira',
      est: 'Precisão Balística: 360+ pts',
    },
  },
  vicent: {
    id: 'vicent',
    name: 'VICENT',
    tier: 'Classe A',
    role: 'Espadachim AD • Curto/Médio Alcance',
    diff: '9.0 / 10 (Altíssima)',
    ref: 'Inspiração: Fiora (LoL) — Leitura Milimétrica de Pontos Vitais & Ripostar',
    age: '40 anos',
    height: '1,87 m',
    stats: { forca: 220, destreza: 380, vigor: 230, percepcao: 350, ene: 210 },
    phys: '1,87m, rosto bonito e risonho, físico trincado quase sem cicatrizes, armadura leve de couro e aço negro.',
    lore: 'O comediante mulherengo das tavernas (criador do boato do Travesseiro dos Seios de Hadrya), mas tecnicamente o duelista mais habilidoso da equipe. Protagonista trágico de "O Rei dos Vermes" (onde perde dois dedos) e do desfecho no Castelo de Alabastro.',
    wanted: {
      bounty: '600 Moedas de Ouro',
      alias: '"O Sorriso Cortante"',
      rumor: 'Desarma cavaleiros de elite enquanto conta piadas de taverna.',
      reaction: '— "Finalmente desenharam meu queixo no ângulo certo!"',
    },
    official: {
      title: 'Primeiro Duelista do Bando da Alvorada',
      est: 'Técnica de Lâmina: 350 a 410 pts',
    },
  },
  margarita: {
    id: 'margarita',
    name: 'MARGARITA',
    tier: 'Classe A (Com Guardião)',
    role: 'Conjuradora AP • Longo Alcance',
    diff: '7.5 / 10',
    ref: 'Inspiração: Annie (LoL) + V (Devil May Cry 5) — Comanda o Demônio do "Ursinho Feliz!" à Distância',
    age: '~14 anos (L2/3) ➔ Jovem Adulta (Pós-L5)',
    height: '1,48 m ➔ 1,64 m',
    stats: { forca: 25, destreza: 140, vigor: 90, percepcao: 260, ene: 440 },
    phys: 'Cabelo loiro/castanho claro em corte bob com franja, olhos verdes/azul-acinzentados melancólicos pós-Livro 5, pinta sob o olho esquerdo.',
    lore: 'Única pessoa capaz de tocar a armadura amaldiçoada de Alcyone sem ativar o reflexo assassino da runa. Luta posicionada à distância enquanto seu ursinho de pelúcia ("Ursinhos Felizes!") liberta o demônio aprisionado dentro dele (2,31m a 7m).',
    wanted: {
      bounty: '500 Moedas de Ouro',
      alias: '"A Menina do Urso Quebra-Crânios"',
      rumor: 'Parece uma criança indefesa até o brinquedo de pelúcia dela virar um demônio de quatro toneladas.',
      reaction: '— "O Jujuba só bate em quem tenta machucar o papai Alcyone."',
    },
    official: {
      title: 'Protegida do Cavaleiro Negro',
      est: 'Potência do Guardião: Classe S+',
    },
  },
  martinus: {
    id: 'martinus',
    name: 'MARTINUS PERONA',
    tier: 'Classe B+',
    role: 'Espadachim AD & Atirador • Médio Alcance',
    diff: '5.5 / 10',
    ref: 'Combate Híbrido: Escopeta de Curto/Médio Alcance + Espada Curta',
    age: '58 anos',
    height: '1,94 m',
    stats: { forca: 260, destreza: 170, vigor: 290, percepcao: 210, ene: 160 },
    phys: '1,94m, barba e cabelos ruivo-acobreados, cicatriz horizontal no nariz, físico largo de veterano.',
    lore: 'Pai protetor de Pérola e irmão de Hélio. Seu sobretudo preto será herdado por Pérola no Livro 4.',
    wanted: {
      bounty: '380 Moedas de Ouro',
      alias: '"O Velho Urso de Yavanna"',
      rumor: 'Corta na espada e limpa o caminho no chumbo da escopeta.',
      reaction: '— "Desde que deixem minha filha em paz, não gasto cartucho."',
    },
    official: {
      title: 'Veterano de Yavanna',
      est: 'Força Estimada: 220 a 280 pts',
    },
  },
  helio: {
    id: 'helio',
    name: 'HÉLIO',
    tier: 'Classe B+',
    role: 'Assassino AD • Curto Alcance',
    diff: '7.5 / 10',
    ref: 'Furtividade Letal, Leitura Fria & Adaga da Honra de Yavanna',
    age: '49 anos',
    height: '1,85 m',
    stats: { forca: 180, destreza: 310, vigor: 190, percepcao: 340, ene: 200 },
    phys: 'Cabelos e barba negros longos, grande cicatriz avermelhada no lado esquerdo do rosto, físico fibroso.',
    lore: 'Irmão ácido e rancoroso de Martinus, mas profundamente ligado à sobrinha Pérola. Único que vigia Marx em silêncio absoluto. Lidera um clã na transição do Livro 3/4.',
    wanted: {
      bounty: '490 Moedas de Ouro',
      alias: '"A Cicatriz Silenciosa"',
      rumor: 'Nunca dorme e corta gargantas antes da vela apagar.',
      reaction: '— "Queimem esse papel."',
    },
    official: {
      title: 'Assassino Condecorado de Yavanna',
      est: 'Letalidade: 290 a 350 pts',
    },
  },
  thorgar: {
    id: 'thorgar',
    name: 'TONY GRANDE',
    tier: 'Classe A',
    role: 'Tanque AD • Curto Alcance',
    diff: '6.0 / 10',
    ref: 'Golpes Carregados Posicionais & Avanço Colossal',
    age: '~35 anos',
    height: '2,25 m',
    stats: { forca: 480, destreza: 110, vigor: 510, percepcao: 160, ene: 190 },
    phys: 'Colosso mudo e o membro fisicamente mais forte dos "Cães de Fálaris".',
    lore: 'Comunica-se por gestos e murmúrios graves, sendo a consciência prudente do bando de Ari.',
    wanted: {
      bounty: '720 Moedas de Ouro',
      alias: '"A Muralha Muda de Fálaris"',
      rumor: 'Derruba portões de carvalho no ombro.',
      reaction: '— "..." (Tony Grande apenas balança a cabeça em silêncio).',
    },
    official: {
      title: 'Vanguarda dos Cães de Fálaris',
      est: 'Força Bruta: 450 a 520 pts',
    },
  },
  horseman: {
    id: 'horseman',
    name: 'HORSEMAN FIGUEIREDO',
    tier: 'Classe A',
    role: 'Lutador & Tanque AD • Curto/Médio',
    diff: '6.0 / 10',
    ref: 'Arma Base: Clava Pesada com Acúmulo Contínuo de Stacks',
    age: 'Em definição',
    height: '1,96 m',
    stats: { forca: 360, destreza: 160, vigor: 410, percepcao: 200, ene: 270 },
    phys: 'Porte imponente, empunha uma Clava maciça capaz de esmagar armaduras de Grau 4 e 5.',
    lore: 'Líder de seu grupo de combate (incluindo Gabriela), cuja pressão cresce exponencialmente a cada impacto acumulado na clava.',
    wanted: {
      bounty: '780 Moedas de Ouro',
      alias: '"O Juiz da Clava"',
      rumor: 'Quanto mais a luta dura, mais pesada a clava dele fica.',
      reaction: '— "Mais um golpe para a conta."',
    },
    official: {
      title: 'Líder do Grupo de Horseman Figueiredo',
      est: 'Escalonamento: Ilimitado em combate longo',
    },
  },
  gabriela: {
    id: 'gabriela',
    name: 'GABRIELA',
    tier: 'Classe B+',
    role: 'Lutadora Atlética • Combate Corpo a Corpo',
    diff: '7.0 / 10',
    ref: 'Combate Corpo a Corpo de Alta Cadência • ENE nos Músculos, Pele e 5 Dedos Nervosos',
    age: '23 anos',
    height: '1,70 m',
    stats: { forca: 240, destreza: 295, vigor: 255, percepcao: 230, ene: 215 },
    phys: '1,70 m, constituição atlética ágil, cabelo vinho/violeta preso em rabo de cavalo baixo, olhos roxos expressivos e mãos enfaixadas para impacto direto.',
    lore: 'Integrante do Grupo de Horseman Figueiredo e especialista em combate corpo a corpo de curta distância. Compensa a falta de armas longas com pressão implacável de joelhadas, socos carregados de ENE nos Músculos e leitura ágil de contra-ataque.',
    wanted: {
      bounty: '520 Moedas de Ouro',
      alias: '"O Punho Violeta de Figueiredo"',
      rumor: 'Quebra escudos de aço com sequências de socos e joelhadas sem sacar uma única lâmina.',
      reaction: '— "Se quiser distância, melhor correr antes que eu feche o passo."',
    },
    official: {
      title: 'Lutadora Corpo a Corpo • Grupo de Horseman Figueiredo',
      est: 'Pressão Corporal: 250 a 320 pts',
    },
  },
  alyssa: {
    id: 'alyssa',
    name: 'ALEXYA KALISTROV',
    tier: 'Classe S-',
    role: 'Conjuradora & Espadachim AP • Curto/Médio',
    diff: '8.0 / 10',
    ref: 'Ondas/Escudos de Sangue Fluido & Cortes de Espada',
    age: '26–27 anos aparentes',
    height: '1,74 m',
    stats: { forca: 290, destreza: 340, vigor: 350, percepcao: 310, ene: 470 },
    phys: 'Albina de olhos e batom vermelhos, cabelos brancos, unhas de 3cm, Armadura Negra do Norte.',
    lore: 'Filha mais velha da Casa Kalistrov e casada com a irmã Mikaela (sua única prioridade é salvar a vida de Mikaela).',
    wanted: {
      bounty: 'N/A (Nobreza Imperial)',
      alias: '"A Maré Rubra do Norte"',
      rumor: 'Luta cercada por ondas vivas de sangue que defendem e cortam junto com sua espada.',
      reaction: '— "Não encostem na Mikaela."',
    },
    official: {
      title: 'Cavaleira Real do Império do Norte',
      est: 'Poder Sanguíneo: 450+ pts',
    },
  },
  imperatriz_norte: {
    id: 'imperatriz_norte',
    name: 'IVINIKI KALISTROV',
    tier: 'Classe S+',
    role: 'Conjuradora AP • Médio/Longo Alcance',
    diff: '8.5 / 10',
    ref: 'Arma & Poder Principal: Conjuração do Dragão de Jade Feito de Sangue Cristalizado',
    age: '~45 anos aparentes',
    height: '1,82 m',
    stats: { forca: 240, destreza: 290, vigor: 380, percepcao: 420, ene: 640 },
    phys: 'Beleza imperial fria e imponente; único refúgio emocional onde Mikaela chora.',
    lore: 'Matriarca soberana do Norte. Seu poder de condensar sangue em um colossal Dragão de Jade translúcido é um dos marcos visuais e espirituais da campanha do Norte.',
    wanted: {
      bounty: 'Incalculável',
      alias: '"A Soberana do Dragão de Jade"',
      rumor: 'Seu sangue cristaliza em jade vivo capaz de engolir batalhões.',
      reaction: '— "O Norte não se curva."',
    },
    official: {
      title: 'Soberana Consorte do Norte (Casa Kalistrov)',
      est: 'Potência Espiritual: 600 a 750 pts',
    },
  },
  hadrya: {
    id: 'hadrya',
    name: 'RAINHA HADRYA',
    tier: 'Classe S+',
    role: 'Tanque & Conjuradora AP • Curto/Médio/Longo',
    diff: '7.5 / 10',
    ref: 'Combate Brutal de Asas, Agarrões & Magia Arcana Pesada',
    age: '~210 anos (Em Reforma Visual)',
    height: '2,30 m',
    stats: { forca: 580, destreza: 360, vigor: 610, percepcao: 400, ene: 680 },
    phys: 'Em reformulação profunda pelo autor para se adequar perfeitamente à nova estética séria do RPG.',
    lore: 'Governante de Sunavesta. Revela sua face cruel no final do Livro 3.',
    wanted: {
      bounty: 'Soberana Real',
      alias: '"A Rainha de Sunavesta"',
      rumor: 'Proibiu por lei qualquer réplica do lendário Travesseiro do Vicent.',
      reaction: '— "Tragam a cabeça de quem espalhou esse boato."',
    },
    official: {
      title: 'Soberana Suprema de Sunavesta',
      est: 'Poder Estimado: 650 a 820 pts',
    },
  },
  marx: {
    id: 'marx',
    name: 'MARX (VILÃO FINAL)',
    tier: 'Classe ??? ➔ Z',
    role: 'NPC do Acampamento ➔ Conjurador Cósmico Final',
    diff: '10 / 10 (Forma Final)',
    ref: 'Persuasão de Espíritos, Mudança de Nomes no Cosmos & A Dança de Gehenna (Homo-Deus)',
    age: 'Alterna entre 3 Idades',
    height: '1,79 m',
    stats: { forca: 110, destreza: 250, vigor: 300, percepcao: 999, ene: 999 },
    phys: 'Alterna entre velho bêbado de cabelo branco, adulto de barba preta/óculos e jovem ruivo boêmio.',
    lore: 'Finge ser um bêbado peso-morto no grupo de Samira (entregando missões no jogo), mas é o estrategista da 2ª Guerra, responsável pelo destino pior que a morte de Marlona, criador do Homo-Deus e o Vilão Final que unifica a Teia no último capítulo.',
    wanted: {
      bounty: '10 Moedas (Como Bêbado)',
      alias: '"O Homem Mais Inteligente do Mundo"',
      rumor: 'Deve cerveja em todas as tavernas a 40 minutos da capital.',
      reaction: '— "Hic... alguém tem uma moeda pra inteirar a caneca?"',
    },
    official: {
      title: 'Incógnita Cósmica (Único Alterador de Nomes)',
      est: 'Periculosidade Real: ABSOLUTA',
    },
  },
  cartola: {
    id: 'cartola',
    name: 'O CARTOLA',
    tier: 'Classe S-',
    role: 'Conjurador Tático de Portais-Réplica',
    diff: '8.5 / 10',
    ref: 'Clones que funcionam como Portais Dimensionais (Golpear o clone devolve o golpe pelas suas costas)',
    age: 'Desconhecida',
    height: '1,95 m',
    stats: { forca: 190, destreza: 360, vigor: 280, percepcao: 410, ene: 520 },
    phys: 'Smoking branco impecável, gravata-borboleta de caveira, luvas brancas com dedos extras e um coro de cabeças brancas sem olhos rasgadas apenas por bocas sorridentes.',
    lore: 'Líder enigmático da organização "Os Cartolas" em Aenara, especialista em armadilhas dimensionais de espelhamento.',
    wanted: {
      bounty: '1.400 Moedas de Ouro',
      alias: '"O Maestro sem Olhos"',
      rumor: 'Nunca ataque o sorriso dele de frente; sua espada sairá na sua própria nuca.',
      reaction: '— "HAHAHAHAHA!" (Todas as oito bocas riem em uníssono).',
    },
    official: {
      title: 'Chefe do Sindicato dos Cartolas',
      est: 'Controle Espacial: 500+ pts',
    },
  },
};

export const ROSTER_LIST: readonly RosterCharacter[] = Object.values(ROSTER_DB);

export const WEAPONS_V4: Record<string, WeaponItem> = {
  ...RANKED_WEAPONS_MAP,
  ...PSX_3D_WEAPONS_MAP,
  ...APORIA_GITHUB_WEAPONS_MAP,
  // Compatibilidade retroativa de save legado caso o jogador tivesse 'balanca_vinica' selecionada
  balanca_vinica: {
    id: 'balanca_vinica',
    name: 'Balança Anatômica das Vínicas (Item Utilitário)',
    tier: 'B+',
    owner: 'Linhagem Vínica (Sunavesta)',
    fixed: [
      { k: 'Distância Leitura', v: '2 cm da Pele' },
      { k: 'Busto Vínico', v: '109cm a 130cm+' },
      { k: 'Temperatura', v: '39,5 °C' },
      { k: 'Gestação', v: '2 Meses' },
    ],
    hex: [
      { l: 'Domínio Ouro', v: 100 },
      { l: 'Precisão', v: 100 },
      { l: 'Sedução', v: 98 },
      { l: 'Maturação', v: 96 },
      { l: 'Combate', v: 5 },
      { l: 'Status', v: 95 },
    ],
    bars: [
      { n: 'Multiplicador de Preço (Vulva / Monte de Vênus)', p: 940 },
      { n: 'Aferição de Densidade (Seios & Nádegas)', p: 760 },
      { n: 'Controle sobre o Cliente', p: 610 },
    ],
    desc: 'Calcula por aproximação a massa e a densidade de maturação dos seios, nádegas, mamilos e da vulva protuberante das Vínicas, precificando cada região em moedas de ouro.',
  },
};

export const WEAPONS_LIST: readonly WeaponItem[] = RANKED_WEAPONS_V58;

export const SHOP_CATEGORIES: readonly ShopCategory[] = [
  {
    id: 'armas',
    name: '1. Armas & Correntes (Ranking 39º ➔ 1º)',
    items: RANKED_WEAPONS_V58.map((w) => ({
      name: `${w.rank}º. ${w.name} [Tier ${w.tier}]`,
      cost: w.costGold,
      tip: `${w.conditionSummary} • Peso ${w.weightKg}kg • Alcance ${w.rangeBlocks}B • Lei da Espiral Dupla (Original 100% / 1ª Réplica 10% / 2ª Réplica 0%).`,
    })),
  },
  {
    id: 'armaduras',
    name: '2. Armaduras das Nações & Blindagens (G1–G6)',
    items: [
      {
        name: 'Armadura de Cavaleira de Yavanna (Padrão Samira)',
        cost: 340,
        tip: 'Aço preto brilhoso em formatos circulares e curvos, elmo-máscara que protege rosto e topo da cabeça, penas de corvo no cinto, 1 braço envolto apenas em tecido, detalhes cinza-escuro e capuz pequeno integrado. (16.5kg • +22 AR • +10 MR • +4 AD)',
      },
      {
        name: 'Armadura Solar de Sunavesta',
        cost: 380,
        tip: 'Bronze e prata polida brilhante com formas arredondadas e capa 100% branca; usada culturalmente direto sobre a pele nua sem nenhuma roupa por baixo (inclui versão com Elmo Esférico de Aço fechado como uma bola para guerreiros altos). (19.0kg • +24 AR • +14 MR • +3 AD)',
      },
      {
        name: 'Armadura Real de Draktã',
        cost: 460,
        tip: 'Prata polida e azul-celeste com detalhes dourados, formatos espirais com fissuras dracônicas e capa vermelha (Capas Duplas para o topo da hierarquia real). (21.5kg • +28 AR • +16 MR • +5 AD)',
      },
      {
        name: 'Armadura Nobre de Ziragot (Casa Herculé)',
        cost: 410,
        tip: 'Geometria sofisticada em losangos, ombreira assimétrica desenhada para esgrima técnica e capa bordada de alta dignidade da Casa Herculé. (14.0kg • +20 AR • +12 MR • +6 AD)',
      },
      {
        name: 'Armadura Imperial de Borineya (Kalistrov)',
        cost: 520,
        tip: 'Placas maciças em Vermelho-Carmesim Intenso da guarda imperial de Borineya sob Dario Brando e a Casa Kalistrov. (26.0kg • +34 AR • +14 MR • +7 AD)',
      },
      {
        name: 'Armadura Prateada e Branca de Alexya Kalistrov (Livros 5–6)',
        cost: 580,
        tip: 'Variante imperial de elite em placas prateadas e brancas de alta mobilidade envergada por Alexya Kalistrov nos Livros 5 e 6. (17.5kg • +29 AR • +20 MR • +6 AD)',
      },
      ...ARMOR_GRADES_V58.map((a) => ({
        name: a.name,
        cost: a.costGold,
        tip: `${a.materials} — ${a.specialRule}`,
      })),
      {
        name: 'Couraça de Chumbo Grau 4 (Treino de Sobrepeso)',
        cost: 310,
        tip: 'Reduz Destreza imediata pelo peso extremo (+95kg), mas acelera ganho permanente de Força e concede imunidade anímica.',
      },
      {
        name: 'Gargantilha & Braceletes de Aço Negro (Grau 3)',
        cost: 220,
        tip: 'Proteção vital leve sem comprometer mobilidade acrobática.',
      },
      {
        name: 'Faixas do Lutador [Tier C+]',
        cost: 120,
        tip: '0,2 kg — Protege os ossos das mãos e pulsos contra fraturas, removendo a trava inconsciente do cérebro.',
      },
    ],
  },
  {
    id: 'roupas',
    name: '3. Condutores Leves, Roupas & Joias Vínicas',
    items: [
      {
        name: 'Luvas de Couro Fino Condutoras de ENE',
        cost: 165,
        tip: 'Condutor leve (+36% velocidade de transferência de ENE entre regiões do corpo; nunca use manoplas grossas).',
      },
      {
        name: 'Anéis & Pulseiras Condutoras de Prata/Cobre',
        cost: 145,
        tip: 'Condutores leves de baixa inércia que aceleram sinais de mão e os 5 dedos nervosos.',
      },
      {
        name: 'Conjunto de Correntes Douradas Vínicas (Quadril & Busto)',
        cost: 350,
        tip: 'Moldura em V com pedrarias que destaca o corpo sem cobrir a pele.',
      },
      {
        name: 'Sobretudo Escuro de Viagem (Estilo Yavanna)',
        cost: 95,
        tip: 'Vestimenta civil resistente ao frio e à chuva.',
      },
    ],
  },
  {
    id: 'habilidades',
    name: '4. Manuais de Magia Arcana & Habilidades (18º ➔ 1º)',
    items: [
      ...ARCANE_MAGICS_V58.map((m) => ({
        name: `${m.rank}º. ${m.name} [${m.tier}]`,
        cost: m.costGold,
        tip: `${m.desc} (Custo ${m.eneCost} ENE • Condição: ${m.condition})`,
      })),
      {
        name: 'Tratado de Sinais de Mão & 5 Dedos Nervosos',
        cost: 400,
        tip: 'Ensina a sincronizar sinais de mão cruzados e os 5 dedos nervosos com A Dança (Pose Inicial + Passos + Ponto Final).',
      },
    ],
  },
  {
    id: 'comida',
    name: '5. Comida, Líquidos & Bebidas',
    items: [
      {
        name: 'Cerveja com Brinde "Ursinhos Felizes!"',
        cost: 15,
        tip: 'Bebida barata de taverna; acompanha pelúcia guardiã para menores de 18 anos.',
      },
      {
        name: 'Vinho de Maturação de Sunavesta',
        cost: 45,
        tip: 'Recupera fôlego e alivia tensão muscular (auxilia meditação rumo ao Paradoxo do Cérebro).',
      },
    ],
  },
  {
    id: 'pocoes',
    name: '6. Poções, Minérios & Alquimia',
    items: [
      {
        name: 'Extrato de Sangue Frio (Cachimbo de Vidro)',
        cost: 110,
        tip: 'Reduz assinatura térmica e cristaliza a fumaça exalada.',
      },
      {
        name: 'Sementes Lazuli (Exclusivas de Dia — Bela Dalma)',
        cost: 290,
        tip: 'Requer água arcana do Regador Carnívoro sob luz solar; gera plantas sugadoras de calor com óculos escuros.',
      },
    ],
  },
  {
    id: 'municao',
    name: '7. Munição & As 5 Cápsulas de Estige',
    items: [
      {
        name: 'Cápsula de Estige Azul (Alma Comum) [Tier B]',
        cost: 70,
        tip: 'Drena fôlego e reduz esquiva/AS do inimigo.',
      },
      {
        name: 'Cápsula de Estige Branca (Ganki Hospedado) [Tier B+]',
        cost: 110,
        tip: 'Alimenta e infla o Ganki nas costas do alvo.',
      },
      {
        name: 'Cápsula de Estige Vermelha (Ganki Selvagem) [Tier A-]',
        cost: 165,
        tip: 'Faz curvas no ar perseguindo cheiro de sangue.',
      },
      {
        name: 'Cápsula de Estige Roxa (Magia Arcana Pura) [Tier A+]',
        cost: 240,
        tip: 'Alto impacto espiritual [AP] concentrado.',
      },
      {
        name: 'Cápsula de Estige Negra (Abissal) [Tier SS]',
        cost: 490,
        tip: 'Ruptura abissal com Dano Verdadeiro.',
      },
      {
        name: 'Pente de Obsidiana Azul (5 Cartuchos)',
        cost: 85,
        tip: 'Munição de alta penetração espiritual para Rifle Atchia.',
      },
      {
        name: 'Moedas Polarizadas da Arma do Destino (x6)',
        cost: 130,
        tip: 'Cria cone magnético de 50cm no ar para ricochete crítico.',
      },
      {
        name: 'Caixa de Lascas de Ferro & Chumbo (Forja +3/+3)',
        cost: 65,
        tip: 'Suprimento de bancada: adiciona +3 Lasca de Ferro e +3 Chumbo ao estoque da Forja.',
      },
      {
        name: 'Barril Selado de Pólvora Estígia (Forja +4 Pólvora)',
        cost: 75,
        tip: 'Suprimento de bancada: adiciona +4 Pólvora refinada ao estoque da Forja.',
      },
      {
        name: 'Kit Completo do Armeiro (Forja +4 Ferro / +4 Chumbo / +4 Pólvora)',
        cost: 140,
        tip: 'Pacote completo de suprimentos: adiciona +4 Ferro, +4 Chumbo e +4 Pólvora imediatamente.',
      },
    ],
  },
  {
    id: 'gerais',
    name: '8. Itens Rankeados & 10 Rascunhos Arquivados',
    items: [
      ...RANKED_ITEMS_V58.map((it) => ({
        name: `${it.rank}º. ${it.name}`,
        cost: it.costGold,
        tip: it.desc,
      })),
      ...ARCHIVED_DRAFTS_10.map((d) => ({
        name: d.name,
        cost: d.costGold,
        tip: `Rascunho Histórico Arquivado — ${d.concept}`,
      })),
    ],
  },
];

export const MAP_NODES: Record<string, MapNode> = {
  imperio_norte: {
    id: 'imperio_norte',
    title: 'BORINEYA (IMPÉRIO KALISTROV)',
    scale: 'Norte Gelado • Escala 0.8 (Militarização Extrema)',
    desc: 'O maior e mais militarizado império da Insula Terrena, protegido ao sul por uma grande cordilheira alpina. Governado por Dario Brando, Iviniki Kalistrov (dona do Dragão de Jade de Sangue) e as irmãs Alexya Kalistrov e Mikaela.',
    actions: [
      'Inspecionar Cordilheira Sul de Borineya',
      'Consultar Dossiê da Casa Kalistrov',
      'Avaliar Fronteira do Gelo Vibrante',
    ],
  },
  nakrov: {
    id: 'nakrov',
    title: 'PONTE-MURALHA NAKROV (ESTREITO DO MAR ESTRELADO)',
    scale: '1h a Leste/NE de Borineya • Rumo a Sunacra [Escala 5.0]',
    desc: 'A estrutura mais resistente já construída na Insula Terrena, erguida sobre o estreito do Mar Estrelado diretamente na direção da costa de Sunacra. Quando avistaram o continente além do Gelo Vibrante, uma criatura abissal saltou do mar sem fundo e arrancou metade da ponte numa única mordida.',
    actions: ['Examinar Ruptura da Mordida Abissal', 'Avistar Gelo Vibrante & Costa de Sunacra'],
  },
  ziragot: {
    id: 'ziragot',
    title: 'REINO DE ZIRAGOT (CASA HERCULÉ)',
    scale: 'Península Montanhosa a Noroeste • Escola de Esgrima Nobre',
    desc: 'Reino aristocrático encravado na península montanhosa a noroeste de Sunavesta, berço de Vicent Herculé e da tradição de duelos de precisão com armaduras de losangos, ombreiras assimétricas e capas bordadas.',
    actions: ['Visitar Salão de Esgrima da Casa Herculé', 'Consultar Arquivos de Duelo de Ziragot'],
  },
  torres_sangrentas: {
    id: 'torres_sangrentas',
    title: 'RUÍNAS DAS TORRES SANGRENTAS (3ª GUERRA DO ECLIPSE)',
    scale: 'Terra Arrasada Centro-Norte • Palco do Ano 249',
    desc: 'Fortalezas carbonizadas e campos de cinzas na faixa centro-norte onde se travou a sangrenta 3ª Guerra do Eclipse Lunar de 249. Suas torres quebradas marcam a cicatriz entre o passo sul de Borineya e o planalto de Yavanna.',
    actions: [
      'Vistoriar Trincheiras da 3ª Guerra do Eclipse (249)',
      'Recuperar Relatórios da Queda das Torres',
    ],
  },
  yavanna: {
    id: 'yavanna',
    title: 'REINO DE YAVANNA & VILA CASCAVEL',
    scale: 'Planalto Central • Pós-Guerra do Eclipse',
    desc: 'Reino do planalto central empobrecido pela 3ª Guerra do Eclipse Lunar que teve sua Muralha Leste financiada por Samira. Ao norte fica a Vila Cascavel, onde Alcyone encontrou a pequena Margarita em Fevereiro de 251.',
    actions: ['Visitar Muralha Leste', 'Consultar Mural de Cartazes de Procurado'],
  },
  campo_flores_mortas: {
    id: 'campo_flores_mortas',
    title: 'CAMPO DAS FLORES-MORTAS',
    scale: '1 Mês de Travessia (Yavanna ➔ Draktã) • Zona de Emboscada',
    desc: 'Longa planície centro-sul de pétalas ressecadas e cinzas entre Yavanna e o Reino de Draktã (um mês inteiro de carruagem). Palco dos combates brutais da expedição dos Livros 2 e 3 e da cicatriz de prenúncio no bíceps esquerdo de Pérola Perona.',
    actions: ['Inspecionar Trilhas de Batalha', 'Rastrear Sinais de Emboscada'],
  },
  kairo: {
    id: 'kairo',
    title: 'ÁRVORE KAIRO ("A ÁRVORE DE GEHENNA")',
    scale: 'Mata a 2 Dias de Yavanna • Mistério Oculto',
    desc: 'Gera frutos, água e conversa mentalmente com os habitantes locais dando conforto sobre-humano. Chamada por forasteiros de Árvore de Gehenna — plantada por alguém tão desprezível que nem o inferno aceitaria sua alma (ligada a Marx).',
    actions: ['Ouvir Sussurros Botânicos', 'Investigar Raízes de Gehenna'],
  },
  sol_poente: {
    id: 'sol_poente',
    title: 'SUNAVESTA, INTERNATO ROSEWOOD & CABANA DO MARX',
    scale: 'Sudoeste Quente • 87% População Feminina',
    desc: 'Capital boêmia do sudoeste quente dominada pelo comércio das Vínicas e lar das Armaduras Solares. A 40 minutos na floresta fica a Cabana do Marx, e isolado na mata ergue-se o Internato Rosewood sobre centenas de andares subterrâneos.',
    actions: [
      'Explorar Subterrâneos de Rosewood',
      'Visitar Distrito das Vínicas',
      'Ir à Cabana do Marx na Floresta',
    ],
  },
  mares_dluma: {
    id: 'mares_dluma',
    title: "MARES D'LUMA (CIDADE DAS PEDRAS FLUTUANTES)",
    scale: 'Sudeste de Sunavesta • Habitat dos Íluns',
    desc: 'A cidade costeira mais bela da Insula Terrena, ao sudeste de Sunavesta. No fundo cristalino vivem as linhagens dos Íluns (Maré Primordial [Ágara], Lava, Sargasso e Coral). No alto, suas rochas flutuantes desafiam o limite do Elysium.',
    actions: ['Subir às Rochas Flutuantes', 'Contatar Ágara nas Estruturas Submersas'],
  },
  drakoria: {
    id: 'drakoria',
    title: 'REINO DE DRAKTÃ, ROI CASTA & GRUTA DA KRAKENA',
    scale: 'Costa Centro-Sul / Mar Negro • Travessia do Livro 4',
    desc: 'Governado pela Rainha Kayda e Príncipe Fredd, sede da Academia Lacei. A oeste ergue-se o Coliseu esmagado da Torre de Roi Casta e, na costa sul, a Gruta Submersa da Krakena — ponto de partida da rota marítima pelo Mar Negro no Livro 4 (Samira, Atchia, Hysolde e Osena).',
    actions: [
      'Entrar no Coliseu de Roi Casta',
      'Descer à Gruta Submersa da Krakena',
      'Traçar Rota de Navio pelo Mar Negro (Livro 4)',
    ],
  },
  garratlantis: {
    id: 'garratlantis',
    title: 'GANDA GRABÊ (HOMENS-URSOS) & FOSSA DE ALEAXTIS',
    scale: 'Litoral Rochoso Leste • Zona de Guerra Costeira',
    desc: 'Porto pesqueiro rochoso do Príncipe Cronpa no litoral leste, devastado pós-Eclipse pelo ataque marítimo dos Sahuagins da Fossa de Aleaxtis e pelo desaparecimento misterioso de Chi Yang e dos Cavaleiros de Ouro.',
    actions: ['Investigar Sumiço dos Cavaleiros de Ouro', 'Patrulhar Costa Rochosa Leste'],
  },
  onibaba_lacamatrias: {
    id: 'onibaba_lacamatrias',
    title: 'VALE DE ONIBABA & PENÍNSULA ISOLADA DE LACAMATRIAS',
    scale: 'Cordilheira Oriental & Extremo Sudeste Intransponível',
    desc: 'O Vale de Onibaba (com a estátua petrificada de 10 km) jaz trancado dentro da cordilheira oriental. Além da cadeia montanhosa intransponível, na remota península do Extremo Sudeste, escondem-se as ruínas vazias de Lacamatrias, o território oculto das 140 espécies de Sartryrie e a mansão de Emaalov & Edyr.',
    actions: [
      'Seguir a Direção do Dedo de Onibaba',
      'Cruzar a Fenda Rumo a Lacamatrias & Sartryrie',
      'Investigar Mansão de Emaalov & Edyr',
    ],
  },
};

export function getBarScale(pts: number): BarScaleTier {
  if (pts >= 900) return { bg: 'from-red-700 to-rose-400', txt: 'text-red-400', label: '900+ Abissal' };
  if (pts >= 600) return { bg: 'from-amber-600 to-yellow-400', txt: 'text-amber-400', label: '600+ Ouro' };
  if (pts >= 400) return { bg: 'from-purple-700 to-fuchsia-400', txt: 'text-purple-300', label: '400+ Roxo' };
  if (pts >= 200) return { bg: 'from-sky-700 to-cyan-300', txt: 'text-sky-300', label: '200+ Azul' };
  if (pts >= 100) return { bg: 'from-emerald-700 to-lime-400', txt: 'text-emerald-400', label: '100+ Verde' };
  return { bg: 'from-slate-600 to-slate-400', txt: 'text-slate-300', label: '0–99 Humana' };
}

export function computeEmpiricalDamage(
  character: RosterCharacter,
  dmgType: EmpiricalDamageType,
  armor: number,
  mres: number,
  stacks: number,
  eneZone: EneZoneId,
): EmpiricalDamageResult {
  const safeArmor = Math.max(0, Number.isFinite(armor) ? armor : 0);
  const safeMres = Math.max(0, Number.isFinite(mres) ? mres : 0);
  const safeStacks = Math.max(0, Math.floor(stacks));

  if (dmgType === 'AD') {
    const raw = Math.round(character.stats.forca * (1 + safeStacks * 0.08));
    const finalDmg = Math.round(raw * (100 / (100 + safeArmor)));
    const mitigated = raw - finalDmg;
    return {
      dmgType,
      raw,
      finalDmg,
      mitigated,
      tag: '[DANO FÍSICO AD]:',
      message: `Causou ${finalDmg} (${mitigated} mitigado por ${safeArmor} Armadura | Base: ${raw}).`,
    };
  }

  if (dmgType === 'AP') {
    const raw = Math.round(character.stats.ene * 1.15);
    const finalDmg = Math.round(raw * (100 / (100 + safeMres)));
    const mitigated = raw - finalDmg;
    return {
      dmgType,
      raw,
      finalDmg,
      mitigated,
      tag: '[DANO ESPIRITUAL AP]:',
      message: `Causou ${finalDmg} (${mitigated} mitigado por ${safeMres} Def. Espiritual | Foco ENE: ${eneZone}).`,
    };
  }

  const trueVal = 180 + safeStacks * 25;
  return {
    dmgType,
    raw: trueVal,
    finalDmg: trueVal,
    mitigated: 0,
    tag: '[DANO VERDADEIRO / REAL]:',
    message: `Causou exatos ${trueVal} (0 mitigado — Ignorou 100% das defesas!).`,
  };
}

export function formatCanonPlainText(): string {
  return CANON_VOLUMES.map((vol) => {
    const lines = vol.blocks.map((block) => {
      if (block.type === 'h2' || block.type === 'h3') return block.text;
      if (block.type === 'p') return block.runs.map((r) => r.text).join('');
      if (block.type === 'ul') {
        return block.items.map((item) => `- ${item.map((r) => r.text).join('')}`).join('\n');
      }
      return block.items
        .map((item, idx) => `${idx + 1}. ${item.map((r) => r.text).join('')}`)
        .join('\n');
    });
    return `=== ${vol.title.toUpperCase()} (${vol.meta}) ===\n${lines.join('\n\n')}`;
  }).join('\n\n');
}
