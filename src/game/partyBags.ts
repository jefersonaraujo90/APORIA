export type BagCompartmentId = 'I' | 'II' | 'III';

export type BagItemCategory = 'reliquia' | 'arsenal' | 'consumivel' | 'documento' | 'insumo';

export interface CharacterBagItem {
  id: string;
  name: string;
  compartment: BagCompartmentId;
  category: BagItemCategory;
  quantity: number;
  weightKg: number;
  iconKind: 'potion' | 'blade' | 'scroll' | 'gem' | 'ammo' | 'key' | 'shield' | 'flower';
  description: string;
  effectText?: string;
  hpRestore?: number;
  eneRestore?: number;
}

export type PartyBagsState = Record<string, CharacterBagItem[]>;

export const PARTY_BAGS_STORAGE_KEY = 'aporia_party_bags_v63';

export const CRPG_PARTY_LEFT_IDS = ['samira', 'ari', 'perola'] as const;
export const CRPG_PARTY_RIGHT_IDS = ['alcyone', 'vicent', 'atchia'] as const;
export const CRPG_PARTY_ALL_IDS = [...CRPG_PARTY_LEFT_IDS, ...CRPG_PARTY_RIGHT_IDS] as const;

export const BAG_COMPARTMENT_META: Record<
  BagCompartmentId,
  { roman: BagCompartmentId; label: string; subtitle: string }
> = {
  I: { roman: 'I', label: 'Itens & Relíquias', subtitle: 'Objetos pessoais, pistas e relíquias' },
  II: { roman: 'II', label: 'Arsenal & Munição', subtitle: 'Lâminas reservas, condutores e cápsulas' },
  III: { roman: 'III', label: 'Provisões & ENE', subtitle: 'Ataduras, elixires e suprimentos de viagem' },
};

export const CHARACTER_BAG_QUOTES: Record<string, string> = {
  samira: '"Se vai mexer na minha bolsa, não derrube as flores secas da Ari."',
  ari: '"Guardei apenas o essencial... e tudo o que Rosewood tentou apagar."',
  perola: '"Cada corrente e cada lâmina aqui tem peso exato. Não toque sem avisar."',
  alcyone: '"Minhas placas já pesam o bastante. Só carrego o que corta ou sustenta."',
  vicent: '"Ordem na bolsa, ordem na guarda. Um Herculé não improvisa no escuro."',
  atchia: '"Cuidado com as cápsulas de Estige na aba II — não são brinquedo."',
};

export function createInitialPartyBags(): PartyBagsState {
  return {
    samira: [
      {
        id: 'samira_hibisco_seco',
        name: 'Hibisco Seco de Rosewood',
        compartment: 'I',
        category: 'reliquia',
        quantity: 1,
        weightKg: 0.1,
        iconKind: 'flower',
        description: 'Pétala preservada entre panos limpos. Lembra a promessa feita a Ari no Ano 242.',
        effectText: '+Estabilidade emocional durante a Dança',
      },
      {
        id: 'samira_adaga_reserva',
        name: 'Adaga Curta de Yavanna',
        compartment: 'II',
        category: 'arsenal',
        quantity: 1,
        weightKg: 1.4,
        iconKind: 'blade',
        description: 'Lâmina auxiliar de aço escuro para defesa rápida em corredores estreitos.',
        effectText: 'Alcance 1.4 Blocos · Corte rápido',
      },
      {
        id: 'samira_atadura_linho',
        name: 'Atadura de Linho Fino',
        compartment: 'III',
        category: 'consumivel',
        quantity: 3,
        weightKg: 0.3,
        iconKind: 'potion',
        description: 'Faixa estéril para estancar sangramento e recuperar vigor entre confrontos.',
        effectText: 'Restaura +450 HP',
        hpRestore: 450,
      },
      {
        id: 'samira_cha_relaxamento',
        name: 'Infusão de Erva-Calma',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.4,
        iconKind: 'gem',
        description: 'Acalma os nervos periféricos e acelera a regeneração da Bexiga de ENE.',
        effectText: 'Restaura +2200 ENE',
        eneRestore: 2200,
      },
    ],
    ari: [
      {
        id: 'ari_caderno_rosewood',
        name: 'Caderno de Anotações Ocultas',
        compartment: 'I',
        category: 'documento',
        quantity: 1,
        weightKg: 0.5,
        iconKind: 'scroll',
        description: 'Esboços dos andares subterrâneos de Rosewood e horários das rondas de Tyniot.',
        effectText: 'Registro tático do Internato',
      },
      {
        id: 'ari_anel_condutor',
        name: 'Anel de Prata Fina',
        compartment: 'II',
        category: 'arsenal',
        quantity: 1,
        weightKg: 0.1,
        iconKind: 'gem',
        description: 'Condutor leve usado nos dedos para direcionar ENE sem bloquear os nervos.',
        effectText: '+Velocidade de Transferência ENE',
      },
      {
        id: 'ari_cantil_agua',
        name: 'Cantil de Ferro Esmaltado',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.8,
        iconKind: 'potion',
        description: 'Água limpa de Sunavesta para recuperar o fôlego após marchas longas.',
        effectText: 'Restaura +380 HP',
        hpRestore: 380,
      },
    ],
    perola: [
      {
        id: 'perola_corrente_7m',
        name: 'Corrente de Aço Temperado (7m)',
        compartment: 'II',
        category: 'arsenal',
        quantity: 1,
        weightKg: 3.6,
        iconKind: 'blade',
        description: 'Elos leves de alta tração usados para arremesso e recolhimento das adagas.',
        effectText: 'Alcance estendido 7.0m',
      },
      {
        id: 'perola_broche_martinus',
        name: 'Fecho do Sobretudo de Martinus',
        compartment: 'I',
        category: 'reliquia',
        quantity: 1,
        weightKg: 0.2,
        iconKind: 'key',
        description: 'Fivela prateada gasta pela chuva; relíquia pessoal guardada desde Yavanna.',
      },
      {
        id: 'perola_ampola_estige',
        name: 'Ampola de Estige Pura',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.3,
        iconKind: 'gem',
        description: 'Recarrega rapidamente reservas de ENE antes de saltos espaciais.',
        effectText: 'Restaura +2800 ENE',
        eneRestore: 2800,
      },
    ],
    alcyone: [
      {
        id: 'alcyone_fragmento_placa',
        name: 'Placa Reserva #0d1117',
        compartment: 'II',
        category: 'arsenal',
        quantity: 1,
        weightKg: 6.2,
        iconKind: 'shield',
        description: 'Segmento metálico negro forjado para reforço emergencial de antebraço.',
        effectText: '+Blindagem física pesada',
      },
      {
        id: 'alcyone_pelucia_margarita',
        name: 'Retalho de Ursinhos Felizes',
        compartment: 'I',
        category: 'reliquia',
        quantity: 1,
        weightKg: 0.2,
        iconKind: 'flower',
        description: 'Lembrança costurada por Margarita, mantida seca sob o manto.',
      },
      {
        id: 'alcyone_unguento_negro',
        name: 'Unguento de Resina Boreal',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.5,
        iconKind: 'potion',
        description: 'Alivia dores de sobrecarga muscular após manter Enrijecimento prolongado.',
        effectText: 'Restaura +650 HP',
        hpRestore: 650,
      },
    ],
    vicent: [
      {
        id: 'vicent_luva_ziragot',
        name: 'Luva de Esgrima de Ziragot',
        compartment: 'II',
        category: 'arsenal',
        quantity: 1,
        weightKg: 0.4,
        iconKind: 'shield',
        description: 'Couro fino nobre da Casa Herculé que preserva sensibilidade total da lâmina.',
        effectText: 'Condutor Leve · +Precisão',
      },
      {
        id: 'vicent_selo_hercule',
        name: 'Selo de Cera da Casa Herculé',
        compartment: 'I',
        category: 'documento',
        quantity: 1,
        weightKg: 0.2,
        iconKind: 'scroll',
        description: 'Credencial diplomática de Ziragot usada em passagens fronteiriças.',
      },
      {
        id: 'vicent_tonico_real',
        name: 'Tônico de Alabastro',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.4,
        iconKind: 'potion',
        description: 'Preparo aristocrático para estabilizar pulsação e foco em duelos.',
        effectText: 'Restaura +420 HP / +1200 ENE',
        hpRestore: 420,
        eneRestore: 1200,
      },
    ],
    atchia: [
      {
        id: 'atchia_capsulas_obsidiana',
        name: 'Estojo de Cápsulas Obsidiana',
        compartment: 'II',
        category: 'insumo',
        quantity: 6,
        weightKg: 0.6,
        iconKind: 'ammo',
        description: 'Projéteis de alta perfuração calibrados para disparos de médio alcance.',
        effectText: 'Munição tática balística',
      },
      {
        id: 'atchia_carta_drakta',
        name: 'Carta de Rota de Draktã',
        compartment: 'I',
        category: 'documento',
        quantity: 1,
        weightKg: 0.1,
        iconKind: 'scroll',
        description: 'Mapa costeiro anotado com marés e grutas próximas ao território de Krakena.',
      },
      {
        id: 'atchia_frasco_azul',
        name: 'Frasco de Estige Azul',
        compartment: 'III',
        category: 'consumivel',
        quantity: 2,
        weightKg: 0.3,
        iconKind: 'gem',
        description: 'Condensado energético que reabastece ENE rapidamente durante flanqueios.',
        effectText: 'Restaura +2500 ENE',
        eneRestore: 2500,
      },
    ],
  };
}

export function getCharacterBagItems(bags: PartyBagsState, charId: string): CharacterBagItem[] {
  return bags[charId] ?? [];
}

export function computeBagWeightKg(items: readonly CharacterBagItem[]): number {
  const sum = items.reduce((acc, item) => acc + item.weightKg * Math.max(1, item.quantity), 0);
  return Math.round(sum * 10) / 10;
}

export function countBagItems(items: readonly CharacterBagItem[]): number {
  return items.reduce((acc, item) => acc + Math.max(1, item.quantity), 0);
}

export function addItemToCharacterBag(
  bags: PartyBagsState,
  charId: string,
  item: CharacterBagItem,
): PartyBagsState {
  const current = bags[charId] ?? [];
  const existingIdx = current.findIndex((x) => x.id === item.id);
  const nextList =
    existingIdx >= 0
      ? current.map((x, idx) =>
          idx === existingIdx ? { ...x, quantity: x.quantity + Math.max(1, item.quantity) } : x,
        )
      : [...current, { ...item, quantity: Math.max(1, item.quantity) }];

  return {
    ...bags,
    [charId]: nextList,
  };
}

export function consumeItemFromCharacterBag(
  bags: PartyBagsState,
  charId: string,
  itemId: string,
): { nextBags: PartyBagsState; consumed: CharacterBagItem | null } {
  const current = bags[charId] ?? [];
  const target = current.find((x) => x.id === itemId);
  if (!target) return { nextBags: bags, consumed: null };

  const nextList =
    target.quantity > 1
      ? current.map((x) => (x.id === itemId ? { ...x, quantity: x.quantity - 1 } : x))
      : current.filter((x) => x.id !== itemId);

  return {
    nextBags: {
      ...bags,
      [charId]: nextList,
    },
    consumed: target,
  };
}

export function transferItemBetweenBags(
  bags: PartyBagsState,
  fromCharId: string,
  toCharId: string,
  itemId: string,
): { nextBags: PartyBagsState; moved: boolean } {
  if (fromCharId === toCharId) return { nextBags: bags, moved: false };
  const fromList = bags[fromCharId] ?? [];
  const target = fromList.find((x) => x.id === itemId);
  if (!target) return { nextBags: bags, moved: false };

  const { nextBags: afterRemove } = consumeItemFromCharacterBag(bags, fromCharId, itemId);
  const nextBags = addItemToCharacterBag(afterRemove, toCharId, {
    ...target,
    quantity: 1,
  });
  return { nextBags, moved: true };
}

export function loadPartyBagsFromLocalStorage(): PartyBagsState {
  const defaults = createInitialPartyBags();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PARTY_BAGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as PartyBagsState;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      ...defaults,
      ...parsed,
    };
  } catch {
    return defaults;
  }
}

export function savePartyBagsToLocalStorage(bags: PartyBagsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PARTY_BAGS_STORAGE_KEY, JSON.stringify(bags));
  } catch {
    // ignore storage errors
  }
}
