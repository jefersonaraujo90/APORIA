import type { BookBlock } from './widDatabase';

export interface BookChapterEntry {
  id: string;
  numberLabel: string;
  title: string;
  pagesLabel: string;
  status: 'canonico' | 'em_expansao';
  summary: string;
  blocks: BookBlock[];
}

export interface BookArcEntry {
  id: string;
  code: string;
  title: string;
  period: string;
  summary: string;
  chapters: BookChapterEntry[];
}

export interface StructuredBookVolume {
  id: string;
  bookNumber: number;
  tag: string;
  title: string;
  subtitle: string;
  period: string;
  totalPagesLabel: string;
  summary: string;
  arcs: BookArcEntry[];
}

export type LoreDocumentCategory = 'cosmologia' | 'geopolitica' | 'sistemas' | 'ecologia' | 'biologia';

export interface LoreDocumentEntry {
  id: string;
  code: string;
  category: LoreDocumentCategory;
  categoryLabel: string;
  title: string;
  meta: string;
  blocks: BookBlock[];
}

/**
 * Catálogo Estruturado Oficial do Livro Digital de APORIA — Crônicas de Aenara.
 * - Livros 1, 2, 3, 4, 5 e 6 são 100% SEPARADOS em entradas próprias + Epílogo Canônico.
 * - Cada Livro organiza Arcos -> Capítulos (com marcação de páginas pronta para expansão).
 * - Documentos técnicos/enciclopédicos ficam separados dos Livros narrativos.
 */
export const APORIA_BOOKS: readonly StructuredBookVolume[] = [
  {
    id: 'livro_1',
    bookNumber: 1,
    tag: 'LIVRO 1',
    title: 'Livro 1 — Internato Rosewood, Mãos de Anjos & Lua Sangrenta',
    subtitle: 'Da infância opressora em Rosewood à 3ª Guerra do Eclipse Lunar',
    period: 'Anos 230 a 249 · Sunavesta',
    totalPagesLabel: 'Arcos 01–03 · Páginas em catalogação',
    summary:
      'Estabelece o vínculo entre Ari e Samira, os horrores do Internato Feminino Rosewood, o despertar da ENE com Khamala e o cataclismo da Lua Sangrenta no Outono de 249.',
    arcs: [
      {
        id: 'l1_arco_01',
        code: 'ARCO 01',
        title: 'O Lar das Bonecas de Cetim',
        period: 'Ano 242 · Internato Feminino Rosewood',
        summary:
          'Infância sob o coordenador Tyniot e a inspetora Jhane, a Sala Escura, o segredo subterrâneo rumo a Gehenna e o clímax do Dia do Coelho.',
        chapters: [
          {
            id: 'l1_a1_cap01',
            numberLabel: 'Cap. 01',
            title: 'Onde o Sol Não Aquece',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Despertar apático de Ari, o hibisco amarelo de Samira e o espelho do banheiro com Jhane.',
            blocks: [
              { type: 'h2', text: 'ARCO 01 · CAP. 01 — ONDE O SOL NÃO AQUECE' },
              {
                type: 'p',
                runs: [
                  { text: 'No Ano 242, dentro do Internato Feminino Rosewood, ' },
                  { text: 'Ari', strong: true },
                  { text: ' desperta apática, incomodada até com a luz da manhã, e prende no cabelo o ' },
                  { text: 'hibisco amarelo', strong: true },
                  { text: ' dado por ' },
                  { text: 'Samira', strong: true },
                  { text: '. No banheiro, diante do espelho, suporta o toque falsamente maternal da inspetora ' },
                  { text: 'Jhane (Jhona)', strong: true },
                  { text: ' enquanto a amaldiçoa em silêncio.' },
                ],
              },
            ],
          },
          {
            id: 'l1_a1_cap06',
            numberLabel: 'Cap. 06',
            title: 'Cheiro Podre & A Sala Escura',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'A brutalidade sob Tyniot, Samira esquecida na solitária e os segredos subterrâneos.',
            blocks: [
              { type: 'h2', text: 'ARCO 01 · CAP. 06 — CHEIRO PODRE & O SEGREDO DE ROSEWOOD' },
              {
                type: 'p',
                runs: [
                  { text: 'O arco retrata a brutalidade entre ' },
                  { text: 'Cereza', strong: true },
                  { text: ' e ' },
                  { text: 'Sylpha', strong: true },
                  { text: ' sob o coordenador ' },
                  { text: 'Tyniot', strong: true },
                  { text: ', ' },
                  { text: 'Samira', strong: true },
                  { text: ' esquecida por dias na ' },
                  { text: 'Sala Escura', strong: true },
                  { text: ', o suicídio da novata ' },
                  { text: 'Vika', strong: true },
                  { text: ' e o passado de ' },
                  { text: 'Marlona', strong: true },
                  { text: ' com ' },
                  { text: 'Tom', strong: true },
                  { text: '.' },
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
            ],
          },
          {
            id: 'l1_a1_coelho',
            numberLabel: 'Clímax (3 Partes)',
            title: 'Dia do Coelho',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'A regra de sobrevivência diante da entidade de máscara de coelho na floresta escura.',
            blocks: [
              { type: 'h2', text: 'ARCO 01 · CLÍMAX — DIA DO COELHO' },
              {
                type: 'p',
                runs: [
                  { text: 'O clímax em três partes apresenta o encontro na floresta escura além dos fundos de Rosewood: diante da entidade alta com máscara de coelho, a única regra de sobrevivência é ' },
                  { text: 'fingir que não viu, não demonstrar medo e voltar olhando para o chão', strong: true },
                  { text: '.' },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'l1_arco_02',
        code: 'ARCO 02',
        title: 'Mãos de Anjos',
        period: '1º Salto Temporal · Treinamento de ENE',
        summary: 'Treinamento sob Khamala, auge do vínculo Ari–Samira e o declínio obsessivo de Cereza.',
        chapters: [
          {
            id: 'l1_a2_cap28',
            numberLabel: 'Cap. 28',
            title: 'Minha Querida Hibisco',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Aprendizado de Energia Vital (ENE) com Khamala e o auge emocional entre Ari e Samira.',
            blocks: [
              { type: 'h2', text: 'ARCO 02 · CAP. 28 — MINHA QUERIDA HIBISCO' },
              {
                type: 'p',
                runs: [
                  { text: 'Após o primeiro salto temporal sob a treinadora ' },
                  { text: 'Khamala', strong: true },
                  { text: ', inicia-se o aprendizado rigoroso da Energia Vital (ENE). O vínculo entre ' },
                  { text: 'Ari', strong: true },
                  { text: ' e ' },
                  { text: 'Samira', strong: true },
                  { text: ' atinge o auge neste capítulo.' },
                ],
              },
            ],
          },
          {
            id: 'l1_a2_cap30',
            numberLabel: 'Cap. 30',
            title: 'Sob os Ossos',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'A anorexia obsessiva de Cereza e seu cruzamento com Alcyone.',
            blocks: [
              { type: 'h2', text: 'ARCO 02 · CAP. 30 — SOB OS OSSOS' },
              {
                type: 'p',
                runs: [
                  { text: 'Enquanto o treinamento avança, ' },
                  { text: 'Cereza', strong: true },
                  { text: ' desenvolve anorexia obsessiva e cruza o caminho sombrio de ' },
                  { text: 'Alcyone', strong: true },
                  { text: '.' },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'l1_arco_03',
        code: 'ARCO 03',
        title: 'Lua Sangrenta (A Guerra de 3 Frentes)',
        period: 'Outono do Ano 249',
        summary: 'Chuva de sangue por meses, Ganki Arcaico rebelado, Dario Brando e o colapso das Torres Vampíricas.',
        chapters: [
          {
            id: 'l1_a3_medo',
            numberLabel: 'Cap. Destaque',
            title: 'Medo Arcaico & O Despertar na Câmara',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Aliança das Nações vs. Borineya vs. Gankis; apenas Samira e Ekhgger sobrevivem na câmara.',
            blocks: [
              { type: 'h2', text: 'ARCO 03 · LUA SANGRENTA — MEDO ARCAICO' },
              {
                type: 'p',
                runs: [
                  { text: 'No Outono de 249, um alinhamento forçado entre Lua e Sol provoca meses de chuva de sangue: Aliança das Nações (Sunavesta, Ganda Grabê, Yavanna, Ziragot e Draktã) vs. ' },
                  { text: 'Borineya (Império Kalistrov)', strong: true },
                  { text: ' vs. Gankis.' },
                ],
              },
              {
                type: 'p',
                runs: [
                  { text: 'Em ' },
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
        ],
      },
    ],
  },

  // =========================================================================
  // LIVRO 2 — SEPARADO!
  // =========================================================================
  {
    id: 'livro_2',
    bookNumber: 2,
    tag: 'LIVRO 2',
    title: 'Livro 2 — Reconstrução de Yavanna & Campo das Flores-Mortas',
    subtitle: 'Resgate de Pérola Perona, Muralha Leste e a travessia pós-Eclipse',
    period: 'Anos 249 a 252 · Ganda Grabê, Yavanna & Fronteira de Draktã',
    totalPagesLabel: 'Arcos 01–02 · Páginas em catalogação',
    summary:
      'Volume dedicado exclusivamente ao pós-guerra imediato: o relato de Fhion sobre Ganda Grabê, o encontro com Martinus e Pérola Perona, a reunião do grupo em Yavanna e a travessia do Campo das Flores-Mortas.',
    arcs: [
      {
        id: 'l2_arco_01',
        code: 'ARCO 01',
        title: 'Cinzas de Ganda Grabê & Muralha Leste de Yavanna',
        period: 'Anos 249–251 · Reino de Yavanna',
        summary: 'Massacre dos Homens-Ursos, resgate de Martinus e Pérola, acolhimento de Alcyone e Margarita.',
        chapters: [
          {
            id: 'l2_a1_cap01',
            numberLabel: 'Cap. Inicial',
            title: 'O Relato de Fhion & A Honra da Rainha',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'O ataque dos Sahuagins de Aleaxtis, a reconstrução com Hélio e a formação do novo grupo.',
            blocks: [
              { type: 'h2', text: 'LIVRO 2 · ARCO 01 — RECONSTRUÇÃO DE YAVANNA' },
              {
                type: 'p',
                runs: [
                  { text: 'O mensageiro Fhion relata o massacre dos Homens-Ursos do Príncipe Cronpa em ' },
                  { text: 'Ganda Grabê', strong: true },
                  { text: ' pelos Sahuagins de Aleaxtis e o sumiço do comandante Chi Yang. ' },
                  { text: 'Samira', strong: true },
                  { text: ' salva ' },
                  { text: 'Martinus', strong: true },
                  { text: ' e a jovem ' },
                  { text: 'Pérola Perona', strong: true },
                  { text: ', financia a reconstrução da Muralha Leste do ' },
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
            ],
          },
        ],
      },
      {
        id: 'l2_arco_02',
        code: 'ARCO 02',
        title: 'Travessia pelo Campo das Flores-Mortas',
        period: 'Ano 252 · Fronteira entre Yavanna e Draktã',
        summary: 'Emboscadas na planície de cinzas e o corte de prenúncio no bíceps esquerdo de Pérola.',
        chapters: [
          {
            id: 'l2_a2_campo',
            numberLabel: 'Cap. Fronteira',
            title: 'Pétalas Secas & O Corte de Prenúncio',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'A marcha rumo a Draktã e o preço visível da guerra pós-Eclipse.',
            blocks: [
              { type: 'h2', text: 'LIVRO 2 · ARCO 02 — CAMPO DAS FLORES-MORTAS' },
              {
                type: 'p',
                runs: [
                  { text: 'Entre as fronteiras de Yavanna e do ' },
                  { text: 'Reino de Draktã', strong: true },
                  { text: ' estende-se o ' },
                  { text: 'Campo das Flores-Mortas', strong: true },
                  { text: ', planície de pétalas secas, cinzas de antigas batalhas e emboscadas onde ' },
                  { text: 'Pérola Perona', strong: true },
                  { text: ' recebe o corte de prenúncio no bíceps esquerdo e a expedição testemunha o custo real da guerra pós-Eclipse.' },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // LIVRO 3 — SEPARADO!
  // =========================================================================
  {
    id: 'livro_3',
    bookNumber: 3,
    tag: 'LIVRO 3',
    title: 'Livro 3 — Krakena & "O Rei dos Vermes"',
    subtitle: 'A costa de Draktã, as Larvas Quimera e a queda moral dos governantes',
    period: 'Anos 253 a 256+ · Reino de Draktã',
    totalPagesLabel: 'Arcos 01–02 · Páginas em catalogação',
    summary:
      'Volume separado dedicado à expedição costeira de Draktã, ao pacto com a cthuliana Krakena e ao arco visceral "O Rei dos Vermes", ponto de virada trágico da saga.',
    arcs: [
      {
        id: 'l3_arco_01',
        code: 'ARCO 01',
        title: 'A Gruta Submersa de Krakena',
        period: 'Costa do Reino de Draktã',
        summary: 'Rainha Kayda, Príncipe Fredd e a negociação de Pérola com Krakena contra as Larvas Quimera.',
        chapters: [
          {
            id: 'l3_a1_krakena',
            numberLabel: 'Cap. Costeiro',
            title: 'Pacto das Profundezas',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Pérola enfrenta o abismo marinho para negociar com Krakena.',
            blocks: [
              { type: 'h2', text: 'LIVRO 3 · ARCO 01 — KRAKENA & AS LARVAS QUIMERA' },
              {
                type: 'p',
                runs: [
                  { text: 'Na costa do Reino de Draktã (sob a ' },
                  { text: 'Rainha Kayda', strong: true },
                  { text: ' e o ' },
                  { text: 'Príncipe Fredd', strong: true },
                  { text: '), ' },
                  { text: 'Pérola Perona', strong: true },
                  { text: ' negocia na gruta submersa da cthuliana ' },
                  { text: 'Krakena', strong: true },
                  { text: ' contra a infestação das Larvas Quimera.' },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'l3_arco_02',
        code: 'ARCO 02',
        title: 'O Rei dos Vermes',
        period: 'Divisor de Águas · Queda Moral',
        summary: 'Arco visceral protagonizado por Vicent Herculé e Atchia que expõe todos os reis como vilões.',
        chapters: [
          {
            id: 'l3_a2_cap123',
            numberLabel: 'Cap. 123',
            title: 'O Rei dos Vermes',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Vicent perde dois dedos; duas mortes centrais redefinem toda a obra.',
            blocks: [
              { type: 'h2', text: 'LIVRO 3 · CAP. 123 — "O REI DOS VERMES"' },
              {
                type: 'p',
                runs: [
                  { text: 'Na segunda metade do Livro 3 explode o divisor de águas ' },
                  { text: 'Cap. 123 — "O Rei dos Vermes"', strong: true },
                  { text: ', protagonizado por ' },
                  { text: 'Vicent Herculé', strong: true },
                  { text: ' (que perde dois dedos) e ' },
                  { text: 'Atchia', strong: true },
                  { text: ': um arco visceral que mata dois personagens centrais e expõe todos os reis e governantes da Insula Terrena como vilões.' },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // LIVRO 4 — SEPARADO!
  // =========================================================================
  {
    id: 'livro_4',
    bookNumber: 4,
    tag: 'LIVRO 4',
    title: 'Livro 4 — A Queda do Palácio Real de Draktã',
    subtitle: 'Instabilidade de Cereza, a mutilação de Pérola e a ruína de Draktã',
    period: 'Crise dos Governantes · Reino de Draktã',
    totalPagesLabel: 'Arcos 01–02 · Páginas em catalogação',
    summary:
      'Volume separado focado no colapso político de Cereza, na perda do braço esquerdo de Pérola Perona (~21 anos), no massacre da Academia Lacei e na explosão do Palácio Real de Draktã.',
    arcs: [
      {
        id: 'l4_arco_01',
        code: 'ARCO 01',
        title: 'Reinado Fraturado & Academia Lacei',
        period: 'Colapso Político',
        summary: 'O governo instável de Cereza, seu assassinato e a transformação definitiva de Pérola.',
        chapters: [
          {
            id: 'l4_a1_queda',
            numberLabel: 'Cap. Central',
            title: 'O Sobretudo de Martinus & Um Único Braço',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'Pérola perde o braço esquerdo, veste o sobretudo preto e enfrenta a Academia Lacei.',
            blocks: [
              { type: 'h2', text: 'LIVRO 4 · A QUEDA DO PALÁCIO REAL DE DRAKTÃ' },
              {
                type: 'p',
                runs: [
                  { text: 'Com a crise dos governantes, ' },
                  { text: 'Cereza', strong: true },
                  { text: ' governa sob extrema instabilidade psicológica até ser assassinada pelo filho de Dario Brando.' },
                ],
              },
              {
                type: 'p',
                runs: [
                  { text: 'No Reino de Draktã, ' },
                  { text: 'Pérola Perona', strong: true },
                  { text: ' (~21 anos) ' },
                  { text: 'perde o braço esquerdo', strong: true },
                  { text: ', passa a vestir o sobretudo preto herdado de Martinus, massacra suas colegas na Academia Lacei e ' },
                  { text: 'explode o Palácio Real de Draktã', strong: true },
                  { text: ', combatendo com um único braço usando chutes, teleporte e adagas em correntes de 7 metros.' },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // LIVRO 5 — SEPARADO!
  // =========================================================================
  {
    id: 'livro_5',
    bookNumber: 5,
    tag: 'LIVRO 5',
    title: 'Livro 5 — Era dos Dragões & Guerra contra Borineya',
    subtitle: 'O Sol da Meia-Noite e a extinção do Império Kalistrov',
    period: 'Guerra Continental · Norte de Aenara',
    totalPagesLabel: 'Arcos 01–02 · Páginas em catalogação',
    summary:
      'Volume separado narrando o despertar do primeiro Dragão verdadeiro, a marcha psicológica de Alcyone e Margarita sobre Borineya e a ascensão marcial de Alexya Kalistrov.',
    arcs: [
      {
        id: 'l5_arco_01',
        code: 'ARCO 01',
        title: 'O Sol da Meia-Noite & Marcha contra Borineya',
        period: 'Império Kalistrov',
        summary: 'Despertar dracônico e o cerco implacável de Alcyone contra a linhagem vampírica do Norte.',
        chapters: [
          {
            id: 'l5_a1_sol',
            numberLabel: 'Cap. Destaque',
            title: 'O Sol da Meia-Noite',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'O primeiro Dragão verdadeiro e a campanha de Alcyone, Margarita e Alexya Kalistrov.',
            blocks: [
              { type: 'h2', text: 'LIVRO 5 · ERA DOS DRAGÕES & GUERRA CONTRA BORINEYA' },
              {
                type: 'p',
                runs: [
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
            ],
          },
        ],
      },
    ],
  },

  // =========================================================================
  // LIVRO 6 — SEPARADO!
  // =========================================================================
  {
    id: 'livro_6',
    bookNumber: 6,
    tag: 'LIVRO 6',
    title: 'Livro 6 — Ponte-Muralha de Nakrov & Continente Sunacra',
    subtitle: 'A travessia sobre o Mar Estrelado e o avanço do Gelo Vibrante [Escala 5.0]',
    period: 'Fronteira Nordeste · Além da Insula Terrena',
    totalPagesLabel: 'Arco 01 · Páginas em catalogação',
    summary:
      'Volume separado dedicado à colossal Ponte-Muralha de Nakrov, à mordida abissal sobre o Mar Estrelado e à abertura da rota para o verdadeiro continente exterior: Sunacra.',
    arcs: [
      {
        id: 'l6_arco_01',
        code: 'ARCO 01',
        title: 'A Mordida Abissal & O Gelo Vibrante',
        period: '1h a Leste de Borineya · Mar Estrelado',
        summary: 'A ponte partida ao meio e a chegada ao território de Escala 5.0.',
        chapters: [
          {
            id: 'l6_a1_nakrov',
            numberLabel: 'Cap. Expedição',
            title: 'Ponte-Muralha de Nakrov',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'O primeiro avistamento de Sunacra e o avanço do Gelo Vibrante.',
            blocks: [
              { type: 'h2', text: 'LIVRO 6 · PONTE-MURALHA DE NAKROV & SUNACRA' },
              {
                type: 'p',
                runs: [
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
        ],
      },
    ],
  },

  // =========================================================================
  // EPÍLOGO / FINAL DEFINITIVO
  // =========================================================================
  {
    id: 'final_definitivo',
    bookNumber: 7,
    tag: 'O FINAL DEFINITIVO',
    title: 'Epílogo — Homo-Deus & "A Memória do que Nunca Existiu"',
    subtitle: 'Colapso da Teia Multiversal e a Dança Silenciosa de Marx em Gehenna',
    period: 'Desfecho Canônico da Obra',
    totalPagesLabel: 'Arco Final · Epílogo Canônico',
    summary:
      'O plano de Marx no Sanctus Espiritual, o nascimento de Homo-Deus, a Dança em Gehenna e as memórias das vidas felizes que os protagonistas nunca viveram.',
    arcs: [
      {
        id: 'final_arco_01',
        code: 'ARCO FINAL',
        title: 'Homo-Deus & O Colapso da Teia',
        period: 'Gehenna & Elysium',
        summary: 'A libertação dos Gankis e o apagamento das realidades alternativas.',
        chapters: [
          {
            id: 'final_cap_memoria',
            numberLabel: 'Cap. Final',
            title: 'A Memória do que Nunca Existiu',
            pagesLabel: 'Págs. a definir',
            status: 'canonico',
            summary: 'As últimas visões de Vicent, Samira, Hélio e Ari sob as estrelas cadentes do Elysium.',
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
        ],
      },
    ],
  },
];

/**
 * Documentos Canônicos, Códices de Mundo & Enciclopédia — separados dos Livros narrativos!
 */
export const APORIA_DOCUMENTS: readonly LoreDocumentEntry[] = [
  {
    id: 'doc_cosmologia',
    code: 'DOC 01',
    category: 'cosmologia',
    categoryLabel: 'Cosmologia & Planos',
    title: 'Os 7 Planos de Aenara (Escala 0.1–5.0) & Os 7 Monumentos',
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
    id: 'doc_geopolitica',
    code: 'DOC 02',
    category: 'geopolitica',
    categoryLabel: 'Geopolítica & Armaduras',
    title: 'As 6 Nações da Insula Terrena & Identidade das Armaduras',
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
    id: 'doc_ene_danca',
    code: 'DOC 03',
    category: 'sistemas',
    categoryLabel: 'ENE & Magia Arcana',
    title: 'Fisiologia Real da ENE (6 Modos), 5 Dedos Nervosos & A Dança',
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
    id: 'doc_ecologia',
    code: 'DOC 04',
    category: 'ecologia',
    categoryLabel: 'Ecologia & Entidades',
    title: 'Os 4 Graus de Gankis, Aureoles Invertidos & A Raça Alada do Elysium',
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
    id: 'doc_biologia_vinica',
    code: 'DOC 05',
    category: 'biologia',
    categoryLabel: 'Biologia Vínica',
    title: 'Biologia Vínica, Lacamatrias, Sartryrie & Emaalov e Edyr',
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

export function countTotalBookChapters(book: StructuredBookVolume): number {
  return book.arcs.reduce((sum, arc) => sum + arc.chapters.length, 0);
}
