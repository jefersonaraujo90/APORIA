export type ExplorationRegionId = 'rosewood' | 'sunavesta';

export type ExplorationTimeOfDay = 'manha' | 'crepusculo' | 'noite';

export type ExplorationHotspotKind =
  | 'navigate'
  | 'collect'
  | 'inspect'
  | 'peephole'
  | 'event_rabbit_day'
  | 'event_mirror'
  | 'event_gehenna'
  | 'event_vinicas_scale'
  | 'open_tab';

export interface ExplorationItemDef {
  id: string;
  name: string;
  regionLabel: string;
  foundAt: string;
  category: 'Relíquia' | 'Pista' | 'Chave' | 'Provisão';
  description: string;
}

export interface ExplorationHotspot {
  id: string;
  label: string;
  sublabel?: string;
  kind: ExplorationHotspotKind;
  /** Horizontal position across the room canvas (0..100%). In 180% panoramas, spans full scene width. */
  xPct: number;
  /** Vertical position across the room canvas (0..100%). */
  yPct: number;
  targetRoomId?: string;
  itemId?: string;
  tabId?: 'CHAR' | 'SHOP' | 'INV' | 'BOOK';
  requiresFlashlight?: boolean;
  inspectTitle?: string;
  inspectBody?: string;
  peepholeNpcId?: string;
}

export interface ExplorationNpcDef {
  id: string;
  name: string;
  title: string;
  affiliation: string;
  monogram: string;
  accentHex: string;
  regionId: ExplorationRegionId;
  /** Horizontal anchor in room (0..100%). */
  xPct: number;
  yPct: number;
  greeting: string;
  persona: string;
  quickPrompts: string[];
  defaultImageUrl?: string;
}

export interface ExplorationRoomDef {
  id: string;
  regionId: ExplorationRegionId;
  regionTitle: string;
  bookRef: string;
  name: string;
  subtitle: string;
  description: string;
  isPanorama: boolean;
  /** Initial horizontal pan in percent (0 = far left, 50 = center, 100 = far right). */
  defaultPanPct: number;
  requiresFlashlight?: boolean;
  defaultBackdropUrl: string;
  /** Optional subtle CSS visual filter tint to distinguish interior moods while keeping photography real. */
  backdropFilter?: string;
  hotspots: ExplorationHotspot[];
  npcIds: string[];
}

export interface ExplorationLiveContext {
  regionTitle: string;
  roomName: string;
  timeOfDay: ExplorationTimeOfDay;
  flashlightOn: boolean;
  collectedItemNames: string[];
  activeCharacterName: string;
}

export interface RabbitDayOutcome {
  survived: boolean;
  title: string;
  narrative: string;
  retreatToRoomId?: string;
}

export const TIME_OF_DAY_LABELS: Record<ExplorationTimeOfDay, string> = {
  manha: 'Manhã Incômoda',
  crepusculo: 'Crepúsculo',
  noite: 'Noite Fechada',
};

export const EXPLORATION_ITEMS: Record<string, ExplorationItemDef> = {
  hibisco_amarelo: {
    id: 'hibisco_amarelo',
    name: 'Hibisco Amarelo',
    regionLabel: 'Internato Rosewood',
    foundAt: 'Criado-mudo do Quarto de Ari & Samira',
    category: 'Relíquia',
    description:
      'Uma flor amarela rara conservada num frasco escuro ao lado da cama. O único ponto de cor quente contra a luz fria da manhã em Rosewood.',
  },
  chave_solitaria: {
    id: 'chave_solitaria',
    name: 'Chave Enferrujada da Solitária',
    regionLabel: 'Internato Rosewood',
    foundAt: 'Corredor Principal Xadrez (próximo à Diretoria)',
    category: 'Chave',
    description:
      'Ferro pesado e frio ao toque, com ranhuras antigas que abrem a tranca da Sala Escura e o acesso ao alçapão dos andares subterrâneos.',
  },
  frasco_eter: {
    id: 'frasco_eter',
    name: 'Frasco de Éter Frio',
    regionLabel: 'Internato Rosewood',
    foundAt: 'Armário do Banheiro dos Espelhos',
    category: 'Provisão',
    description:
      'Vidro fosco com rótulo gasto da enfermaria do internato. Cheira a álcool cirúrgico e silêncio forçado.',
  },
  bilhete_rosewood: {
    id: 'bilhete_rosewood',
    name: 'Bilhete Rasgado do Dia do Coelho',
    regionLabel: 'Internato Rosewood',
    foundAt: 'Lixeira de Ferro dos Fundos',
    category: 'Pista',
    description:
      'Rabiscado às pressas com tinta tremida: "Se vir a máscara entre os pinheiros, abaixe a cabeça, olhe para os sapatos e volte devagar. Nunca corra."',
  },
  medalhao_bonecas: {
    id: 'medalhao_bonecas',
    name: 'Medalhão Quebrado das Bonecas de Cetim',
    regionLabel: 'Subterrâneo de Rosewood',
    foundAt: 'A Sala Escura (Solitária)',
    category: 'Relíquia',
    description:
      'Encontrado sob o feixe da lanterna junto à grade da escadaria escavada. Traz gravado o brasão gasto de Rosewood e arranhões no verso.',
  },
  cartaz_procurado: {
    id: 'cartaz_procurado',
    name: 'Cartaz de Procurado de Sunavesta',
    regionLabel: 'Capital Sunavesta',
    foundAt: 'Mural dos Portões & Ruas de Sunavesta',
    category: 'Pista',
    description:
      'Pergaminho pregado com cravo de ferro anunciando recompensas altas por membros dos Rãs Negras e incidentes na fronteira.',
  },
  moeda_caes_prata: {
    id: 'moeda_caes_prata',
    name: 'Moeda Cunhada dos Cães de Prata',
    regionLabel: 'Capital Sunavesta',
    foundAt: 'Balcão da Taverna de Sunavesta',
    category: 'Relíquia',
    description:
      'Prata escurecida com a marca discreta da guilda de Ari. Serve tanto para pagar uma bebida quanto para abrir portas sem fazer perguntas.',
  },
  elo_corrente_dourada: {
    id: 'elo_corrente_dourada',
    name: 'Elo de Corrente Dourada das Vínicas',
    regionLabel: 'Distrito Boêmio das Vínicas',
    foundAt: 'Salão da Balança Anatômica',
    category: 'Relíquia',
    description:
      'Ouro polido de peso cirúrgico, usado nos trajes cerimoniais das Vínicas e calibrado nos pratos de latão da Balança Anatômica.',
  },
  cerveja_marx: {
    id: 'cerveja_marx',
    name: 'Frasco de Cerveja Barata do Marx',
    regionLabel: 'Floresta de Sunavesta',
    foundAt: 'Cabana do Marx (40 min pela trilha)',
    category: 'Provisão',
    description:
      'Garrafa de vidro grosso cheirando a cevada amarga e madeira mofada. Marx jura que aquece o sangue antes de caçar criaturas noturnas.',
  },
  pedra_flutuante_dluma: {
    id: 'pedra_flutuante_dluma',
    name: 'Fragmento de Pedra Flutuante',
    regionLabel: 'Costa Sudoeste & Mares D\'Luma',
    foundAt: 'Orla Sudoeste dos Mares D\'Luma',
    category: 'Relíquia',
    description:
      'Lasca mineral leve como cinza que vibra suavemente contra a gravidade — vestígio das rochas suspensas jamais tocadas por Elysium.',
  },
};

export const EXPLORATION_NPCS: Record<string, ExplorationNpcDef> = {
  samira_rw: {
    id: 'samira_rw',
    name: 'Samira',
    title: 'Interna de Rosewood',
    affiliation: 'Quarto de Ari & Samira (Livro 1)',
    monogram: 'SM',
    accentHex: '#CEA17A',
    regionId: 'rosewood',
    xPct: 30,
    yPct: 58,
    greeting:
      '*Ajeita a gola do uniforme escuro enquanto evita olhar direto para a claridade da janela.* — Essa luz da manhã corta os olhos. Não faça barulho se a Jhona estiver passando pelo corredor xadrez.',
    persona:
      'Samira ainda jovem no Internato Feminino Rosewood (Livro 1 — O Lar das Bonecas de Cetim). Observadora, silenciosa, protetora com Ari, sensível à claridade excessiva e sempre atenta aos passos da Inspetora Jhona e aos segredos dos andares subterrâneos.',
    quickPrompts: [
      'Você pegou o Hibisco Amarelo do criado-mudo?',
      'O que está acontecendo no corredor xadrez hoje?',
      'Você ouviu algum barulho vindo da Sala Escura?',
    ],
  },
  ari_rw: {
    id: 'ari_rw',
    name: 'Ari',
    title: 'Interna de Rosewood',
    affiliation: 'Quarto de Ari & Samira (Livro 1)',
    monogram: 'AR',
    accentHex: '#DBD0C0',
    regionId: 'rosewood',
    xPct: 72,
    yPct: 58,
    greeting:
      '*Passa os dedos pela borda fria da cama de ferro, o olhar atento à fresta da porta.* — Se for ao Banheiro dos Espelhos, olhe para o reflexo antes de abaixar a cabeça na pia. Ela aparece sem fazer som.',
    persona:
      'Ari no Internato Feminino Rosewood (Livro 1). Perspicaz, corajosa apesar do medo constante da disciplina do internato, muito ligada a Samira. Lembra-se vivamente dos encontros tensos no Banheiro dos Espelhos e das regras não ditas da Floresta Escura.',
    quickPrompts: [
      'O que aconteceu no Banheiro dos Espelhos?',
      'Como devemos agir se chegarmos perto da cerca quebrada?',
      'Você sabe o que existe debaixo da Sala Escura?',
    ],
  },
  jhona: {
    id: 'jhona',
    name: 'Inspetora Jhona (Jhane)',
    title: 'Vigilante Disciplinar de Rosewood',
    affiliation: 'Diretoria de Rosewood',
    monogram: 'JH',
    accentHex: '#5D020A',
    regionId: 'rosewood',
    xPct: 54,
    yPct: 52,
    greeting:
      '*Permanece perfeitamente ereta sobre os ladrilhos pretos e brancos, o molho de chaves imóvel contra o tecido escuro.* — Fora do quarto sem autorização? Postura reta, mãos visíveis. Rosewood não tolera curiosidade pelos corredores.',
    persona:
      'Inspetora Jhona (também chamada de Jhane) do Internato Feminino Rosewood. Severa, fria, metódica, voz controlada e ameaçadora. Vigia os corredores xadrez e surge silenciosamente nos reflexos do Banheiro dos Espelhos. Protege os segredos da Diretoria e aplica a punição da Sala Escura.',
    quickPrompts: [
      'Estou apenas indo ao banheiro, Inspetora.',
      'Por que a porta da Sala Escura fica sempre trancada?',
      'Quem conserta a cerca quebrada nos fundos do pátio?',
    ],
  },
  mircca: {
    id: 'mircca',
    name: 'Mircca',
    title: 'Interna Observadora',
    affiliation: 'Corredores & Pátio de Rosewood',
    monogram: 'MC',
    accentHex: '#94A3B8',
    regionId: 'rosewood',
    xPct: 24,
    yPct: 56,
    greeting:
      '*Encostada na sombra de uma pilastra, fala num sussurro seco.* — Não pise nos ladrilhos soltos perto da diretoria. A Jhona reconhece o ritmo de cada par de sapatos só pelo eco.',
    persona:
      'Mircca, interna de Rosewood que conhece os pontos cegos do corredor xadrez e do pátio dos fundos. Desconfiada, prática, fala baixo e sabe de boatos sobre as outras internas (Marlona, Vika, Cereza, Sylpha, Ekhgger) e a floresta além da lixeira.',
    quickPrompts: [
      'O que você ouviu atrás das portas das outras internas?',
      'O que há na lixeira dos fundos?',
      'Você já viu a escadaria abaixo da Solitária?',
    ],
  },
  marlona: {
    id: 'marlona',
    name: 'Marlona',
    title: 'Interna — Ala Leste',
    affiliation: 'Internato Rosewood',
    monogram: 'ML',
    accentHex: '#CEA17A',
    regionId: 'rosewood',
    xPct: 22,
    yPct: 54,
    greeting:
      '*Fala através da fresta estreita da porta de carvalho, sem acender a lamparina.* — Abaixe a voz. A Vika acabou de dormir e as paredes desse corredor escutam tudo.',
    persona:
      'Marlona, uma das internas de Rosewood. Tensa, defensiva, sempre atenta às rondas noturnas. Guarda segredos sobre as punições do internato e sobre o desaparecimento de garotas levadas para baixo.',
    quickPrompts: [
      'O que a diretoria está escondendo no final do corredor?',
      'Você sabe sobre o Dia do Coelho na floresta?',
    ],
  },
  vika: {
    id: 'vika',
    name: 'Vika',
    title: 'Interna — Ala Leste',
    affiliation: 'Internato Rosewood',
    monogram: 'VK',
    accentHex: '#A78BFA',
    regionId: 'rosewood',
    xPct: 34,
    yPct: 54,
    greeting:
      '*Segura o trinco por dentro, os olhos arregalados na penumbra.* — Você tem uma lanterna? Não desça na Sala Escura sem luz. O ar lá embaixo fica quente demais depois do décimo lance.',
    persona:
      'Vika, interna de Rosewood. Inquieta e sensível a ruídos subterrâneos, afirma ouvir ecos metálicos e calor vindo de centenas de andares abaixo do prédio.',
    quickPrompts: [
      'O que você ouviu vindo debaixo do chão?',
      'A Inspetora Jhona esteve aqui hoje?',
    ],
  },
  cereza: {
    id: 'cereza',
    name: 'Cereza',
    title: 'Interna — Ala Oeste',
    affiliation: 'Internato Rosewood',
    monogram: 'CZ',
    accentHex: '#DC2626',
    regionId: 'rosewood',
    xPct: 68,
    yPct: 54,
    greeting:
      '*Sussurra rente à fechadura de latão com um riso nervoso.* — Se você está espiando pela fresta, pelo menos traga alguma novidade do pátio. A Sylpha disse que o céu ficou cor de ferrugem outra vez.',
    persona:
      'Cereza, interna de Rosewood com humor ácido para mascarar o medo. Observa a rotina das inspetoras e comenta sobre o contraste entre o luxo macabro do "Lar das Bonecas de Cetim" e a brutalidade escondida.',
    quickPrompts: [
      'Por que chamam este lugar de Lar das Bonecas de Cetim?',
      'Você viu alguém ir até a lixeira dos fundos?',
    ],
  },
  sylpha: {
    id: 'sylpha',
    name: 'Sylpha',
    title: 'Interna — Ala Oeste',
    affiliation: 'Internato Rosewood',
    monogram: 'SY',
    accentHex: '#38BDF8',
    regionId: 'rosewood',
    xPct: 76,
    yPct: 54,
    greeting:
      '*A voz suave ecoa do outro lado da madeira pesada.* — Se você encontrar uma flor amarela intacta, guarde longe da diretoria. Aqui dentro, qualquer coisa viva fora do padrão vira motivo de castigo.',
    persona:
      'Sylpha, interna serena e melancólica de Rosewood. Fala por metáforas sutis e conhece bem as regras silenciosas de sobrevivência no internato.',
    quickPrompts: [
      'O que você acha do Hibisco Amarelo?',
      'Como sobreviver às rondas da Inspetora?',
    ],
  },
  ekhgger: {
    id: 'ekhgger',
    name: 'Ekhgger',
    title: 'Interna — Quarto do Fim do Corredor',
    affiliation: 'Internato Rosewood',
    monogram: 'EK',
    accentHex: '#E8C69E',
    regionId: 'rosewood',
    xPct: 84,
    yPct: 54,
    greeting:
      '*Encosta a testa na porta trancada.* — Meu quarto fica bem acima das vigas da Solitária. À noite dá para contar os degraus que descem... ninguém nunca chegou ao fundo e voltou igual.',
    persona:
      'Ekhgger, interna do quarto mais próximo da Sala Escura. Sombria, introspectiva e fascinada pelo abismo escavado em direção a Gehenna sob Rosewood.',
    quickPrompts: [
      'Quantos andares existem sob Rosewood?',
      'O que é Gehenna?',
    ],
  },
  samira_sv: {
    id: 'samira_sv',
    name: 'Samira',
    title: 'Lâmina dos Rãs Negras',
    affiliation: 'Rãs Negras • Sunavesta (Livro 3)',
    monogram: 'SM',
    accentHex: '#CEA17A',
    regionId: 'sunavesta',
    xPct: 42,
    yPct: 78,
    greeting:
      '*Ajusta a alça das lâminas sob o manto escuro, analisando os becos de pedra molhada.* — Sunavesta nunca dorme de verdade. Mantenha o ENE circulando e não dê as costas para o mural de procurados.',
    persona:
      'Samira no Livro 3 / Presente em Sunavesta, integrante dos Rãs Negras. Experiente, letal, pragmática, carregando as cicatrizes emocionais de Rosewood e dominando o fluxo de ENE nos olhos, braços e pernas.',
    quickPrompts: [
      'Como estão os Rãs Negras hoje na Taverna?',
      'O que você acha dos cartazes de procurado no mural?',
      'Devemos visitar o Marx na trilha da floresta?',
    ],
  },
  ari_sv: {
    id: 'ari_sv',
    name: 'Ari',
    title: 'Operativa dos Cães de Prata',
    affiliation: 'Cães de Prata • Sunavesta',
    monogram: 'AR',
    accentHex: '#E2E8F0',
    regionId: 'sunavesta',
    xPct: 26,
    yPct: 54,
    greeting:
      '*Gira uma moeda de prata entre os dedos junto à mesa de madeira marcada de facas.* — Olha só quem resolveu aparecer sob a luz das lanternas. Os Cães de Prata ouviram rumores na costa sudoeste... quer ouvir o preço da informação?',
    persona:
      'Ari no presente (Livro 3) em Sunavesta, vinculada aos Cães de Prata. Mais dura, sarcástica e estratégica do que nos dias de Rosewood, mas ainda carrega um laço profundo e complexo com Samira.',
    quickPrompts: [
      'O que os Cães de Prata descobriram na Costa Sudoeste?',
      'Você ainda se lembra do nosso quarto em Rosewood?',
      'Como está a trégua com os Rãs Negras?',
    ],
  },
  vicent: {
    id: 'vicent',
    name: 'Vicent',
    title: 'Estrategista dos Rãs Negras',
    affiliation: 'Rãs Negras • Taverna de Sunavesta',
    monogram: 'VC',
    accentHex: '#60A5FA',
    regionId: 'sunavesta',
    xPct: 44,
    yPct: 56,
    greeting:
      '*Tamborila os dedos sobre um mapa dobrado da capital.* — A guarda redobrou a patrulha nos portões triplos. Quem circular pelo Distrito das Vínicas hoje precisa de sangue frio e bolsos fundos.',
    persona:
      'Vicent dos Rãs Negras. Calculista, sereno, lê movimentações políticas e rotas de fuga de Sunavesta como um tabuleiro.',
    quickPrompts: [
      'Qual rota está segura fora dos portões?',
      'O que sabemos sobre o Distrito das Vínicas?',
    ],
  },
  atchia: {
    id: 'atchia',
    name: 'Atchia',
    title: 'Batedora dos Rãs Negras',
    affiliation: 'Rãs Negras • Taverna de Sunavesta',
    monogram: 'AT',
    accentHex: '#F59E0B',
    regionId: 'sunavesta',
    xPct: 55,
    yPct: 56,
    greeting:
      '*Abre um sorriso afiado apoiando a caneca na mesa.* — Quarenta minutos de lama até a cabana do Marx e o velho ainda reclama que a cerveja acabou. Vai encarar a trilha ou ficar no calor da taverna?',
    persona:
      'Atchia dos Rãs Negras. Impulsiva, espirituosa, direta, especialista em reconhecimento pela floresta e subúrbios de Sunavesta.',
    quickPrompts: [
      'A trilha para a cabana do Marx está perigosa?',
      'Qual é o boato mais quente na taverna?',
    ],
  },
  martinus: {
    id: 'martinus',
    name: 'Martinus',
    title: 'Veterano dos Rãs Negras',
    affiliation: 'Rãs Negras • Taverna de Sunavesta',
    monogram: 'MT',
    accentHex: '#9CA3AF',
    regionId: 'sunavesta',
    xPct: 65,
    yPct: 56,
    greeting:
      '*Mantém o olhar pesado sobre a porta da taverna.* — Lâmina cega mata quem segura, não quem ataca. Se vai enfrentar algo na mata à noite, cheque a carga de ENE e leve luz.',
    persona:
      'Martinus dos Rãs Negras. Veterano lacônico, realista, respeita disciplina marcial e desconfia de acordos fáceis.',
    quickPrompts: [
      'Algum conselho antes de enfrentar predadores noturnos?',
      'O que você acha dos contratos do Marx?',
    ],
  },
  perola: {
    id: 'perola',
    name: 'Pérola',
    title: 'Artesã de Lâminas dos Rãs Negras',
    affiliation: 'Rãs Negras • Taverna de Sunavesta',
    monogram: 'PR',
    accentHex: '#F472B6',
    regionId: 'sunavesta',
    xPct: 75,
    yPct: 56,
    greeting:
      '*Passa um pano embebido em óleo fino sobre uma lâmina curta.* — O fio segura, mas o peso no pulso entrega se você está carregando tralha demais. Quer que eu olhe o que tem no bolso?',
    persona:
      'Pérola dos Rãs Negras. Precisa, refinada e obcecada pelo equilíbrio entre peso físico, velocidade e corte limpo (associada às Adagas de Pérola).',
    quickPrompts: [
      'Como equilibrar peso e velocidade em combate?',
      'O que acha das pedras flutuantes de D\'Luma?',
    ],
  },
  helio: {
    id: 'helio',
    name: 'Hélio',
    title: 'Observador dos Rãs Negras',
    affiliation: 'Rãs Negras • Taverna de Sunavesta',
    monogram: 'HL',
    accentHex: '#34D399',
    regionId: 'sunavesta',
    xPct: 84,
    yPct: 56,
    greeting:
      '*Fita a fumaça subir das velas da taverna.* — Nos Mares D\'Luma as rochas continuam flutuando como se o céu tivesse esquecido de soltá-las. Nem Elysium conseguiu dobrar aquela costa.',
    persona:
      'Hélio dos Rãs Negras. Reflexivo, curioso sobre anomalias de Aenara, os Mares D\'Luma e a influência distante de Elysium.',
    quickPrompts: [
      'Por que Elysium nunca tocou as pedras dos Mares D\'Luma?',
      'O que você observou nos portões hoje?',
    ],
  },
  vinica_anfitria: {
    id: 'vinica_anfitria',
    name: 'Anfitriã Vínica',
    title: 'Regente do Salão Boêmio',
    affiliation: 'Distrito Boêmio das Vínicas',
    monogram: 'VN',
    accentHex: '#CEA17A',
    regionId: 'sunavesta',
    xPct: 62,
    yPct: 56,
    greeting:
      '*As correntes douradas tilintam suavemente sob a luz das velas carmesim quando ela indica o pedestal de mármore.* — Bem-vindo ao Distrito das Vínicas. Aqui não medimos nobreza por títulos, mas pelo equilíbrio exato na Balança Anatômica.',
    persona:
      'Anfitriã de luxo do Distrito Boêmio das Vínicas em Sunavesta. Culta, sedutora, enigmática e cirurgicamente perspicaz. Conhece os segredos dos nobres, dos mercadores e o ritual da Balança Anatômica e dos trajes de correntes douradas.',
    quickPrompts: [
      'Como funciona a Balança Anatômica deste salão?',
      'Por que as Vínicas usam correntes douradas?',
      'Que segredos da capital passam por estas mesas?',
    ],
  },
  marx: {
    id: 'marx',
    name: 'Marx "O Bêbado"',
    title: 'Caçador Aposentado & Contratante',
    affiliation: 'Cabana da Floresta (40 min de Sunavesta)',
    monogram: 'MX',
    accentHex: '#D97706',
    regionId: 'sunavesta',
    xPct: 52,
    yPct: 55,
    greeting:
      '*Limpa a boca com as costas da mão perto da mesa que cheira a mofo e cerveja barata.* — Caminhou quarenta minutos nessa mata úmida pra olhar a minha cara ou veio pegar um contrato de verdade? Feche a porta, o vento traz coisa ruim.',
    persona:
      'Marx "O Bêbado", caçador veterano recluso numa cabana mofada a 40 minutos de trilha saindo de Sunavesta. Rabugento, cínico, bebe cerveja barata o dia inteiro, mas sabe mais sobre criaturas noturnas, contratos de caça e sobrevivência brutal do que qualquer guarda da capital.',
    quickPrompts: [
      'Quais contratos de caça você tem abertos agora?',
      'O que anda rondando a trilha da floresta à noite?',
      'Por que você escolheu morar tão longe dos portões?',
    ],
  },
};

export const EXPLORATION_ROOMS: Record<string, ExplorationRoomDef> = {
  rw_bedroom: {
    id: 'rw_bedroom',
    regionId: 'rosewood',
    regionTitle: 'Internato Feminino Rosewood',
    bookRef: 'Livro 1 — O Lar das Bonecas de Cetim',
    name: 'Quarto de Ari & Samira',
    subtitle: 'Dormitório das Internas • Ala Superior',
    description:
      'A luz pálida e incômoda da manhã corta a poeira suspensa diante da janela ogival. Duas camas de ferro escuro guardam o silêncio tenso do despertar em Rosewood, enquanto um único Hibisco Amarelo resiste sobre o criado-mudo.',
    isPanorama: false,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/rosewood_bedroom_morning_1796404688687.jpg',
    hotspots: [
      {
        id: 'hs_rw_window',
        label: 'Janela Gótica',
        sublabel: 'Luz da manhã incômoda',
        kind: 'inspect',
        xPct: 50,
        yPct: 36,
        inspectTitle: 'Claridade Cortante sobre Rosewood',
        inspectBody:
          'Os vidros altos filtram um brilho branco e frio que fere os olhos recém-abertos. Lá fora, os muros cinzentos escondem a orla escura dos pinheiros.',
      },
      {
        id: 'hs_rw_hibiscus',
        label: 'Hibisco Amarelo',
        sublabel: 'Coletar do criado-mudo',
        kind: 'collect',
        xPct: 11,
        yPct: 62,
        itemId: 'hibisco_amarelo',
      },
      {
        id: 'hs_rw_beds',
        label: 'Camas de Ferro',
        sublabel: 'Ari & Samira',
        kind: 'inspect',
        xPct: 37,
        yPct: 72,
        inspectTitle: 'Lençóis Frios & Disciplina',
        inspectBody:
          'Cada dobra precisa estar impecável antes da inspeção matinal. Sob o colchão de Ari, pequenas marcas riscadas no ferro contam os dias em Rosewood.',
      },
      {
        id: 'hs_rw_to_corridor',
        label: 'Porta do Corredor Xadrez',
        sublabel: 'Sair para o Panorama 180°',
        kind: 'navigate',
        xPct: 88,
        yPct: 62,
        targetRoomId: 'rw_corridor',
      },
    ],
    npcIds: ['samira_rw', 'ari_rw'],
  },

  rw_corridor: {
    id: 'rw_corridor',
    regionId: 'rosewood',
    regionTitle: 'Internato Feminino Rosewood',
    bookRef: 'Livro 1 — O Lar das Bonecas de Cetim',
    name: 'Corredor Principal Xadrez',
    subtitle: 'Panorama 180° • Quartos, Diretoria & Acessos',
    description:
      'Ladrilhos pretos e brancos estendem-se sob arcos de pedra húmida e arandelas oscilantes. Portas pesadas de carvalho escondem as internas — cada fresta revela um sussurro, enquanto os passos da Inspetora ecoam à distância.',
    isPanorama: true,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/rosewood_corridor_pano_1796404688593.jpg',
    hotspots: [
      {
        id: 'hs_cor_bedroom',
        label: 'Quarto de Ari & Samira',
        sublabel: 'Retornar ao dormitório',
        kind: 'navigate',
        xPct: 10,
        yPct: 64,
        targetRoomId: 'rw_bedroom',
      },
      {
        id: 'hs_peep_marlona_vika',
        label: 'Espiar pela Fresta',
        sublabel: 'Quarto de Marlona & Vika',
        kind: 'peephole',
        xPct: 21,
        yPct: 48,
        peepholeNpcId: 'marlona',
        inspectTitle: 'Fresta da Porta — Quarto de Marlona & Vika',
        inspectBody:
          'Pela fechadura de latão você vê duas silhuetas despertas no escuro. Marlona vigia a porta enquanto Vika encosta o ouvido no assoalho, tentando ouvir o zumbido metálico dos andares subterrâneos.',
      },
      {
        id: 'hs_cor_bathroom',
        label: 'Banheiro dos Espelhos',
        sublabel: 'Entrar na sala de lavatórios',
        kind: 'navigate',
        xPct: 33,
        yPct: 62,
        targetRoomId: 'rw_bathroom',
      },
      {
        id: 'hs_peep_director',
        label: 'Espiar pela Fresta',
        sublabel: 'Sala da Diretoria',
        kind: 'peephole',
        xPct: 46,
        yPct: 44,
        peepholeNpcId: 'jhona',
        inspectTitle: 'Fresta da Porta — Sala da Diretoria',
        inspectBody:
          'Livros de registro de couro negro empilhados sob um abajur âmbar. Há fichas com nomes riscados em carmesim e o desenho técnico de dezenas de níveis escavados abaixo da fundação.',
      },
      {
        id: 'hs_cor_key',
        label: 'Chave da Solitária',
        sublabel: 'Coletar junto ao rodapé',
        kind: 'collect',
        xPct: 53,
        yPct: 79,
        itemId: 'chave_solitaria',
      },
      {
        id: 'hs_peep_cereza_sylpha',
        label: 'Espiar pela Fresta',
        sublabel: 'Quarto de Cereza & Sylpha',
        kind: 'peephole',
        xPct: 66,
        yPct: 48,
        peepholeNpcId: 'cereza',
        inspectTitle: 'Fresta da Porta — Quarto de Cereza & Sylpha',
        inspectBody:
          'Cereza segura um pequeno caco de espelho para vigiar o corredor por baixo da fresta, enquanto Sylpha dobra cuidadosamente fitas de cetim cinzentas sobre a cama.',
      },
      {
        id: 'hs_peep_ekhgger',
        label: 'Espiar pela Fresta',
        sublabel: 'Quarto de Ekhgger',
        kind: 'peephole',
        xPct: 77,
        yPct: 46,
        peepholeNpcId: 'ekhgger',
        inspectTitle: 'Fresta da Porta — Quarto de Ekhgger',
        inspectBody:
          'O quarto no extremo do corredor cheira a pedra aquecida e fuligem seca. Ekhgger desenha espirais descendentes nas margens de um caderno gasto.',
      },
      {
        id: 'hs_cor_courtyard',
        label: 'Pátio Externo & Lixeira',
        sublabel: 'Saída dos fundos',
        kind: 'navigate',
        xPct: 84,
        yPct: 68,
        targetRoomId: 'rw_courtyard',
      },
      {
        id: 'hs_cor_solitary',
        label: 'A Sala Escura (Solitária)',
        sublabel: 'Acesso ao Subterrâneo',
        kind: 'navigate',
        xPct: 92,
        yPct: 58,
        targetRoomId: 'rw_solitary',
      },
    ],
    npcIds: ['jhona', 'mircca', 'marlona', 'vika', 'cereza', 'sylpha', 'ekhgger'],
  },

  rw_bathroom: {
    id: 'rw_bathroom',
    regionId: 'rosewood',
    regionTitle: 'Internato Feminino Rosewood',
    bookRef: 'Livro 1 — O Lar das Bonecas de Cetim',
    name: 'Banheiro dos Espelhos',
    subtitle: 'Lavatórios de Porcelana & Reflexos Frios',
    description:
      'O ar cheira a sabão cáustico e água gelada. Espelhos manchados pelo tempo refletem a porta entreaberta atrás de quem inclina o rosto sobre a pia.',
    isPanorama: false,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/rosewood_bedroom_morning_1796404688687.jpg',
    backdropFilter: 'saturate(0.45) contrast(1.12) brightness(0.76) hue-rotate(165deg)',
    hotspots: [
      {
        id: 'hs_bath_mirror',
        label: 'Espelho da Pia',
        sublabel: 'Cena: Ari escovando os dentes',
        kind: 'event_mirror',
        xPct: 68,
        yPct: 42,
        inspectTitle: 'Reflexo no Espelho Manchado',
        inspectBody:
          'Ari inclina-se sobre a pia escovando os dentes sob o gotejar lento da torneira. Ao erguer os olhos para o vidro embaçado, o corredor atrás dela não está mais vazio: a silhueta imóvel da Inspetora Jhona aproxima-se passo a passo no reflexo, sem emitir um único ruído sobre o piso.',
      },
      {
        id: 'hs_bath_ether',
        label: 'Frasco de Éter Frio',
        sublabel: 'Coletar do armário',
        kind: 'collect',
        xPct: 26,
        yPct: 50,
        itemId: 'frasco_eter',
      },
      {
        id: 'hs_bath_back',
        label: 'Corredor Principal Xadrez',
        sublabel: 'Retornar ao corredor',
        kind: 'navigate',
        xPct: 14,
        yPct: 76,
        targetRoomId: 'rw_corridor',
      },
    ],
    npcIds: ['ari_rw', 'jhona'],
  },

  rw_courtyard: {
    id: 'rw_courtyard',
    regionId: 'rosewood',
    regionTitle: 'Internato Feminino Rosewood',
    bookRef: 'Livro 1 — O Lar das Bonecas de Cetim',
    name: 'Pátio Externo & Lixeira dos Fundos',
    subtitle: 'Panorama 180° • Orla da Floresta Escura',
    description:
      'Sob um crepúsculo cor de ferrugem, o pátio de pedras úmidas termina junto à lixeira de ferro enferrujada e à cerca retorcida que se abre diretamente para a Floresta Escura.',
    isPanorama: true,
    defaultPanPct: 54,
    defaultBackdropUrl: '/src/assets/images/rosewood_courtyard_forest_1796404689513.jpg',
    hotspots: [
      {
        id: 'hs_court_back',
        label: 'Porta do Corredor Xadrez',
        sublabel: 'Voltar para dentro de Rosewood',
        kind: 'navigate',
        xPct: 14,
        yPct: 62,
        targetRoomId: 'rw_corridor',
      },
      {
        id: 'hs_court_dumpster',
        label: 'Lixeira dos Fundos',
        sublabel: 'Coletar bilhete rasgado',
        kind: 'collect',
        xPct: 37,
        yPct: 72,
        itemId: 'bilhete_rosewood',
      },
      {
        id: 'hs_court_rabbit_forest',
        label: 'Cerca Quebrada ➔ Floresta Escura',
        sublabel: 'Encontro: "Dia do Coelho"',
        kind: 'event_rabbit_day',
        xPct: 68,
        yPct: 58,
      },
      {
        id: 'hs_court_to_sunavesta',
        label: 'Estrada de Pedra ➔ Sunavesta',
        sublabel: 'Avançar para a Capital (Livro 3)',
        kind: 'navigate',
        xPct: 89,
        yPct: 72,
        targetRoomId: 'sv_gates',
      },
    ],
    npcIds: ['mircca'],
  },

  rw_solitary: {
    id: 'rw_solitary',
    regionId: 'rosewood',
    regionTitle: 'Internato Feminino Rosewood',
    bookRef: 'Livro 1 — Subterrâneo de Rosewood',
    name: 'A Sala Escura (Solitária) & Escadaria Subterrânea',
    subtitle: 'Exige Lanterna [F] Acesa • Descida rumo a Gehenna',
    description:
      'Uma cela sufocante de pedra negra onde o silêncio pesa nos tímpanos. Quando o feixe da lanterna rasga o breu, uma grade de ferro deslocada revela a escadaria estreita que desce por centenas de andares escavados em direção a Gehenna.',
    isPanorama: false,
    defaultPanPct: 50,
    requiresFlashlight: true,
    defaultBackdropUrl: '/src/assets/images/rosewood_solitary_stairs_1796404690624.jpg',
    hotspots: [
      {
        id: 'hs_sol_scratches',
        label: 'Marcas na Parede de Obsidiana',
        sublabel: 'Inspecionar sob a lanterna',
        kind: 'inspect',
        xPct: 22,
        yPct: 48,
        requiresFlashlight: true,
        inspectTitle: 'Contagem dos Andares na Pedra',
        inspectBody:
          'Riscos fundos feitos com ferro e unhas enumeram níveis impossíveis: "-40... -118... -300... o ar queima lá embaixo."',
      },
      {
        id: 'hs_sol_medallion',
        label: 'Medalhão Quebrado',
        sublabel: 'Coletar junto à grade aberta',
        kind: 'collect',
        xPct: 42,
        yPct: 76,
        requiresFlashlight: true,
        itemId: 'medalhao_bonecas',
      },
      {
        id: 'hs_sol_gehenna_stairs',
        label: 'Escadaria dos Andares Subterrâneos',
        sublabel: 'Passagem secreta rumo a Gehenna',
        kind: 'event_gehenna',
        xPct: 68,
        yPct: 44,
        requiresFlashlight: true,
        inspectTitle: 'Abismo Escavado — Rumo a Gehenna',
        inspectBody:
          'O feixe da lanterna não alcança o fim dos degraus. Uma corrente de ar seco e quente sobe de centenas de andares subterrâneos escavados sob o internato, trazendo o eco distante de correntes e a pressão opressiva das fronteiras de Gehenna.',
      },
      {
        id: 'hs_sol_back',
        label: 'Subir ao Corredor Xadrez',
        sublabel: 'Sair da Solitária',
        kind: 'navigate',
        xPct: 86,
        yPct: 78,
        targetRoomId: 'rw_corridor',
      },
    ],
    npcIds: [],
  },

  sv_gates: {
    id: 'sv_gates',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Presente em Aenara',
    name: 'Portões & Ruas de Sunavesta',
    subtitle: 'Panorama 180° • Mural, Taverna, Vínicas & Estradas',
    description:
      'Sob o céu crepuscular da capital, os portões triplos de pedra dominam a avenida molhada. Lampiões de ferro forjado iluminam o mural de cartazes de procurado, o calor das janelas da taverna e as saídas para a floresta e o litoral.',
    isPanorama: true,
    defaultPanPct: 46,
    defaultBackdropUrl: '/src/assets/images/sunavesta_gates_street_1796404690594.jpg',
    hotspots: [
      {
        id: 'hs_sv_wanted_collect',
        label: 'Mural de Cartazes de Procurado',
        sublabel: 'Coletar Cartaz & Ver Fichas',
        kind: 'collect',
        xPct: 16,
        yPct: 50,
        itemId: 'cartaz_procurado',
      },
      {
        id: 'hs_sv_tavern',
        label: 'Taverna de Sunavesta',
        sublabel: 'Cães de Prata & Rãs Negras',
        kind: 'navigate',
        xPct: 35,
        yPct: 58,
        targetRoomId: 'sv_tavern',
      },
      {
        id: 'hs_sv_merchant',
        label: 'Tenda do Mercador',
        sublabel: 'Abrir Loja & Equipamentos',
        kind: 'open_tab',
        xPct: 49,
        yPct: 68,
        tabId: 'SHOP',
      },
      {
        id: 'hs_sv_vinicas',
        label: 'Distrito Boêmio das Vínicas',
        sublabel: 'Salões de Luxo & Balança',
        kind: 'navigate',
        xPct: 63,
        yPct: 56,
        targetRoomId: 'sv_vinicas',
      },
      {
        id: 'hs_sv_forest_trail',
        label: 'Trilha da Floresta (40 min)',
        sublabel: 'Rumo à Cabana do Marx',
        kind: 'navigate',
        xPct: 77,
        yPct: 60,
        targetRoomId: 'sv_forest_trail',
      },
      {
        id: 'hs_sv_coast',
        label: 'Costa Sudoeste & Mares D\'Luma',
        sublabel: 'Praia & Pedras Flutuantes',
        kind: 'navigate',
        xPct: 88,
        yPct: 66,
        targetRoomId: 'sv_coast',
      },
      {
        id: 'hs_sv_to_rosewood',
        label: 'Memória de Rosewood',
        sublabel: 'Retornar ao Internato (Livro 1)',
        kind: 'navigate',
        xPct: 94,
        yPct: 42,
        targetRoomId: 'rw_courtyard',
      },
    ],
    npcIds: ['samira_sv'],
  },

  sv_tavern: {
    id: 'sv_tavern',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Taverna dos Portões',
    name: 'Taverna de Sunavesta',
    subtitle: 'Panorama 180° • Ari (Cães de Prata) & Rãs Negras',
    description:
      'Madeira enegrecida, copos de estanho e velas derretidas abrigam alianças instáveis. De um lado, Ari observa o salão pelos Cães de Prata; ao fundo, os Rãs Negras — Samira, Vicent, Atchia, Martinus, Pérola e Hélio — discutem o próximo golpe.',
    isPanorama: true,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/sunavesta_gates_street_1796404690594.jpg',
    backdropFilter: 'sepia(0.28) saturate(1.18) brightness(0.84) contrast(1.06)',
    hotspots: [
      {
        id: 'hs_tav_exit',
        label: 'Portões & Ruas de Sunavesta',
        sublabel: 'Sair para a avenida principal',
        kind: 'navigate',
        xPct: 12,
        yPct: 70,
        targetRoomId: 'sv_gates',
      },
      {
        id: 'hs_tav_coin',
        label: 'Moeda dos Cães de Prata',
        sublabel: 'Coletar do balcão',
        kind: 'collect',
        xPct: 38,
        yPct: 74,
        itemId: 'moeda_caes_prata',
      },
      {
        id: 'hs_tav_wanted_tab',
        label: 'Dossiês & Cartazes',
        sublabel: 'Abrir aba Personagens',
        kind: 'open_tab',
        xPct: 68,
        yPct: 38,
        tabId: 'CHAR',
      },
    ],
    npcIds: ['ari_sv', 'samira_sv', 'vicent', 'atchia', 'martinus', 'perola', 'helio'],
  },

  sv_vinicas: {
    id: 'sv_vinicas',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Distrito Boêmio',
    name: 'Distrito Boêmio das Vínicas',
    subtitle: 'Panorama 180° • Salões de Luxo & Balança Anatômica',
    description:
      'Veludo carmesim, arcos de mogno entalhado e o tilintar suave de correntes douradas. No centro do salão, a Balança Anatômica de latão antigo reflete a chama das velas sobre mármore escuro.',
    isPanorama: true,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/sunavesta_vinicas_salon_1796404691196.jpg',
    hotspots: [
      {
        id: 'hs_vin_scale',
        label: 'A Balança Anatômica',
        sublabel: 'Inspecionar mecânica & lore',
        kind: 'event_vinicas_scale',
        xPct: 50,
        yPct: 54,
        inspectTitle: 'A Balança Anatômica & Trajes de Correntes Douradas',
        inspectBody:
          'Nos salões das Vínicas, a Balança Anatômica afere simetria, peso corporal e densidade de ENE. Cada elo das correntes douradas vestidas pelas anfitriãs representa contratos de influência selados com a alta aristocracia de Sunavesta — luxo que cobra exatamente o que pesa.',
      },
      {
        id: 'hs_vin_chain',
        label: 'Elo de Corrente Dourada',
        sublabel: 'Coletar junto ao pedestal',
        kind: 'collect',
        xPct: 44,
        yPct: 74,
        itemId: 'elo_corrente_dourada',
      },
      {
        id: 'hs_vin_back',
        label: 'Ruas de Sunavesta',
        sublabel: 'Sair do Distrito Boêmio',
        kind: 'navigate',
        xPct: 16,
        yPct: 72,
        targetRoomId: 'sv_gates',
      },
    ],
    npcIds: ['vinica_anfitria'],
  },

  sv_forest_trail: {
    id: 'sv_forest_trail',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Arredores Leste',
    name: 'Trilha da Floresta (40 min)',
    subtitle: 'Panorama 180° • Caminho sob Árvores Gigantescas',
    description:
      'A estrada de terra úmida mergulha sob troncos colossais a leste de Sunavesta. São quarenta minutos de marcha constante entre névoa rasteira e estalos na mata até o cheiro de fumaça da cabana isolada.',
    isPanorama: true,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/rosewood_courtyard_forest_1796404689513.jpg',
    backdropFilter: 'hue-rotate(18deg) saturate(0.85) brightness(0.9)',
    hotspots: [
      {
        id: 'hs_trail_back',
        label: 'Portões de Sunavesta',
        sublabel: 'Voltar para a capital (40 min)',
        kind: 'navigate',
        xPct: 16,
        yPct: 68,
        targetRoomId: 'sv_gates',
      },
      {
        id: 'hs_trail_markers',
        label: 'Entalhes de Caçador',
        sublabel: 'Inspecionar rota do Marx',
        kind: 'inspect',
        xPct: 48,
        yPct: 54,
        inspectTitle: 'Marcas de Lâmina na Casca',
        inspectBody:
          'Cortes oblíquos marcados por Marx indicam o trecho seguro fora das tocas de predadores noturnos. Daqui em diante, o cheiro de madeira úmida e cerveja velha já se mistura à neblina.',
      },
      {
        id: 'hs_trail_cabin',
        label: 'Cabana do Marx',
        sublabel: 'Entrar no refúgio do caçador',
        kind: 'navigate',
        xPct: 82,
        yPct: 62,
        targetRoomId: 'sv_marx_cabin',
      },
    ],
    npcIds: [],
  },

  sv_marx_cabin: {
    id: 'sv_marx_cabin',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Floresta Leste',
    name: 'Cabana do Marx',
    subtitle: 'Mofo, Cerveja Barata & Contratos de Caça',
    description:
      'Tábuas gastas, cheiro persistente de mofo e garrafas vazias empilhadas perto da lareira baixa. Marx "O Bêbado" mantém o mapa de caçadas pregado com facas na parede e dispensa qualquer formalidade.',
    isPanorama: false,
    defaultPanPct: 50,
    defaultBackdropUrl: '/src/assets/images/rosewood_solitary_stairs_1796404690624.jpg',
    backdropFilter: 'sepia(0.55) saturate(1.1) brightness(0.88) hue-rotate(-14deg)',
    hotspots: [
      {
        id: 'hs_marx_beer',
        label: 'Frasco de Cerveja do Marx',
        sublabel: 'Coletar da mesa mofada',
        kind: 'collect',
        xPct: 26,
        yPct: 68,
        itemId: 'cerveja_marx',
      },
      {
        id: 'hs_marx_contracts',
        label: 'Quadro de Contratos de Caça',
        sublabel: 'Inspecionar missões ativas',
        kind: 'inspect',
        xPct: 72,
        yPct: 44,
        inspectTitle: 'Contratos Pregados com Ferro',
        inspectBody:
          '1) Rastrear o Ganki da Fronteira Norte (180 Ouro). 2) Recuperar relíquias submersas na Costa Sudoeste (240 Ouro). 3) Evitar o Brincalhão após o anoitecer — converse com Marx para negociar detalhes.',
      },
      {
        id: 'hs_marx_back',
        label: 'Trilha da Floresta',
        sublabel: 'Sair da cabana',
        kind: 'navigate',
        xPct: 16,
        yPct: 78,
        targetRoomId: 'sv_forest_trail',
      },
    ],
    npcIds: ['marx'],
  },

  sv_coast: {
    id: 'sv_coast',
    regionId: 'sunavesta',
    regionTitle: 'Capital Sunavesta & Arredores',
    bookRef: 'Livro 3 — Litoral Sudoeste',
    name: 'Costa Sudoeste & Mares D\'Luma',
    subtitle: 'Panorama 180° • Pedras Flutuantes Intocadas por Elysium',
    description:
      'A maresia fria varre a praia sudoeste diante dos Mares D\'Luma. No horizonte aberto, blocos de rocha escura flutuam silenciosamente acima das ondas — um fenômeno ancestral que nem o poder de Elysium ousou dobrar.',
    isPanorama: true,
    defaultPanPct: 50,
    defaultBackdropUrl: '/assets/aistudio/d1ea8f3e7bb857d7f416c5b79ce66724_c7f8b0ba.jpg',
    hotspots: [
      {
        id: 'hs_coast_back',
        label: 'Estrada para Sunavesta',
        sublabel: 'Retornar aos Portões',
        kind: 'navigate',
        xPct: 16,
        yPct: 68,
        targetRoomId: 'sv_gates',
      },
      {
        id: 'hs_coast_floating_stones',
        label: 'Pedras Flutuantes de D\'Luma',
        sublabel: 'Contemplar anomalia intocada',
        kind: 'inspect',
        xPct: 54,
        yPct: 38,
        inspectTitle: 'Rochas Suspensas nos Mares D\'Luma',
        inspectBody:
          'Monólitos escuros pairam sobre a espuma sem cair, respondendo a correntes de ENE anteriores aos impérios modernos. Crônicas de Aenara registram que Elysium jamais conseguiu reivindicar ou ancorar esta costa.',
      },
      {
        id: 'hs_coast_shard',
        label: 'Fragmento de Pedra Flutuante',
        sublabel: 'Coletar na areia úmida',
        kind: 'collect',
        xPct: 74,
        yPct: 74,
        itemId: 'pedra_flutuante_dluma',
      },
    ],
    npcIds: ['helio'],
  },
};

export const EXPLORATION_ROOMS_BY_REGION: Record<ExplorationRegionId, ExplorationRoomDef[]> = {
  rosewood: [
    EXPLORATION_ROOMS.rw_bedroom,
    EXPLORATION_ROOMS.rw_corridor,
    EXPLORATION_ROOMS.rw_bathroom,
    EXPLORATION_ROOMS.rw_courtyard,
    EXPLORATION_ROOMS.rw_solitary,
  ],
  sunavesta: [
    EXPLORATION_ROOMS.sv_gates,
    EXPLORATION_ROOMS.sv_tavern,
    EXPLORATION_ROOMS.sv_vinicas,
    EXPLORATION_ROOMS.sv_forest_trail,
    EXPLORATION_ROOMS.sv_marx_cabin,
    EXPLORATION_ROOMS.sv_coast,
  ],
};

export function getRoomById(roomId: string): ExplorationRoomDef {
  return EXPLORATION_ROOMS[roomId] ?? EXPLORATION_ROOMS.rw_bedroom;
}

export function clampPanoramaPct(panPct: number): number {
  if (!Number.isFinite(panPct)) return 50;
  return Math.max(0, Math.min(100, panPct));
}

/**
 * Converts a 0..100 pan percentage into CSS translateX percentage for a 180%-wide panoramic stage.
 * At panPct=0 -> translateX(0%). At panPct=100 -> translateX(-44.444%) so the right edge aligns flush (80/180).
 */
export function computePanoramaTranslatePct(panPct: number, isPanorama: boolean): number {
  if (!isPanorama) return 0;
  const clamped = clampPanoramaPct(panPct);
  if (clamped === 0) return 0;
  const maxShiftPct = ((180 - 100) / 180) * 100; // 44.4444%
  return -(clamped / 100) * maxShiftPct;
}

/**
 * Determines whether a hotspot is currently visible and clickable.
 * Hotspots marked requiresFlashlight in dark rooms remain hidden until flashlightOn === true.
 */
export function isHotspotVisible(hotspot: ExplorationHotspot, flashlightOn: boolean): boolean {
  if (hotspot.requiresFlashlight && !flashlightOn) {
    return false;
  }
  return true;
}

/**
 * Builds the exact structured live-state tag injected into every Gemini AI NPC dialogue request.
 */
export function buildNpcContextTag(ctx: ExplorationLiveContext): string {
  const horario = TIME_OF_DAY_LABELS[ctx.timeOfDay] ?? ctx.timeOfDay;
  const lanterna = ctx.flashlightOn ? 'Acesa' : 'Apagada';
  const itens =
    ctx.collectedItemNames.length > 0 ? ctx.collectedItemNames.join(', ') : 'Nenhum item coletado';
  return `[Região=${ctx.regionTitle} | Cômodo=${ctx.roomName} | Horário=${horario} | Lanterna=${lanterna} | Itens no Bolso=${itens} | Personagem Ativo=${ctx.activeCharacterName}]`;
}

/**
 * Pure helper to add an exploration item ID without duplicates.
 */
export function collectExplorationItem(
  currentItemIds: readonly string[],
  itemId: string,
): { nextIds: string[]; added: boolean; item: ExplorationItemDef | null } {
  const def = EXPLORATION_ITEMS[itemId] ?? null;
  if (!def) {
    return { nextIds: [...currentItemIds], added: false, item: null };
  }
  if (currentItemIds.includes(itemId)) {
    return { nextIds: [...currentItemIds], added: false, item: def };
  }
  return { nextIds: [...currentItemIds, itemId], added: true, item: def };
}

/**
 * Resolves the canonical Rosewood "Dia do Coelho" survival rule encounter at the broken fence.
 */
export function resolveRabbitDayChoice(
  choice: 'look_down_walk' | 'run_away' | 'stare_with_light',
): RabbitDayOutcome {
  if (choice === 'look_down_walk') {
    return {
      survived: true,
      title: 'Regra do Dia do Coelho Cumprida',
      narrative:
        'Você baixa imediatamente o olhar para a ponta dos sapatos e dá passos curtos, regulares, de costas para a mata sem jamais correr. O rangido seco dos galhos cessa. Quando alcança a parede de pedra de Rosewood, a figura de máscara de coelho já se dissolveu na névoa.',
    };
  }
  if (choice === 'run_away') {
    return {
      survived: false,
      title: 'Quebra da Regra — Perseguição na Névoa',
      narrative:
        'No instante em que seus pés aceleram sobre as pedras molhadas, algo salta a cerca arrebentada atrás de você com passadas desumanas. Você arromba a porta dos fundos por um fio de segundo e recua ofegante para o Corredor Xadrez!',
      retreatToRoomId: 'rw_corridor',
    };
  }
  return {
    survived: false,
    title: 'Olhar Direto — Frio Paralisante',
    narrative:
      'A cabeça mascarada inclina-se num ângulo impossível quando você sustenta o olhar. O ar congela nos pulmões e a escuridão avança dois passos além da cerca, forçando seu recuo imediato para o interior do internato!',
    retreatToRoomId: 'rw_corridor',
  };
}
