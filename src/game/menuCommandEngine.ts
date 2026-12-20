import type { WidTabId } from '../data/widDatabase';

export type MenuCommandAlignment = 'left' | 'center' | 'right';
export type MenuSideAlignment = 'left' | 'right';

export type MenuCommandIconId =
  | 'compass'
  | 'users'
  | 'swords'
  | 'backpack'
  | 'sparkles'
  | 'flame'
  | 'map'
  | 'store'
  | 'book'
  | 'settings'
  | 'save'
  | 'volume'
  | 'scroll'
  | 'rotate'
  | 'arrow_left'
  | 'star'
  | 'shield'
  | 'zap';

export type MenuCommonEventId =
  | 'meditate_ene'
  | 'rest_sunavesta'
  | 'campaign_report'
  | 'export_save'
  | 'reset_campaign';

export type MenuCommandAction =
  | { type: 'tab'; tab: WidTabId }
  | { type: 'push_category'; category: string }
  | { type: 'pop_category' }
  | { type: 'common_event'; eventId: MenuCommonEventId }
  | { type: 'open_save' }
  | { type: 'toggle_mute' };

export type MenuCommandNewRule =
  | 'none'
  | 'always'
  | 'can_craft_ammo'
  | 'can_afford_shop'
  | 'unread_lore'
  | 'has_relics';

export interface MenuCommandEntry {
  symbol: string;
  name: string;
  selectedName?: string;
  icon: MenuCommandIconId;
  selectedIcon?: MenuCommandIconId;
  /** '' = raiz do menu; ex: 'combate', 'cronicas', 'sistema' */
  subcategory: string;
  action: MenuCommandAction;
  showSwitch?: number;
  enableSwitch?: number;
  requiredItem?: string;
  requiredItemLabel?: string;
  newRule?: MenuCommandNewRule;
  actorSelect?: boolean;
  requireConfirm?: boolean;
  confirmText?: string;
  exitAfterCommonEvent?: boolean;
  isOriginal?: boolean;
  hidden?: boolean;
  description?: string;
}

export interface MenuCommandConfig {
  alignment: MenuCommandAlignment;
  iconAlignment: MenuSideAlignment;
  newTextAlignment: MenuSideAlignment;
  newText: string;
  commandPadding: number;
  keepOriginalCommands: boolean;
  confirmWindowText: string;
  confirmOptionText: string;
  cancelOptionText: string;
  confirmWidthPct: number;
  commands: MenuCommandEntry[];
}

export interface MenuCommandRuntimeContext {
  switches: Record<number, boolean>;
  ownedItems: readonly string[];
  collectedItems: readonly string[];
  gold: number;
  canCraftAnyAmmo: boolean;
  visitedBookVols: readonly string[];
  totalBookVols: number;
}

export interface MenuCommandSessionState {
  categoryStack: string[];
  lastSymbolStack: string[];
  selectedSymbol: string | null;
}

export interface EvaluatedMenuCommand {
  entry: MenuCommandEntry;
  enabled: boolean;
  disabledReason: string | null;
  hasNew: boolean;
}

export interface CustomMenuCommandDraft {
  name: string;
  selectedName?: string;
  icon: MenuCommandIconId;
  subcategory: string;
  action: MenuCommandAction;
  actorSelect?: boolean;
  requireConfirm?: boolean;
  newRule?: MenuCommandNewRule;
  showSwitch?: number;
  enableSwitch?: number;
  description?: string;
}

export const MENU_COMMAND_STORAGE_KEY = 'aporia_cgmz_menu_cmd_v62';

export const MENU_CATEGORY_LABELS: Record<string, string> = {
  '': 'Menu Principal',
  combate: 'Arsenal & Combate',
  cronicas: 'Mapa & Crônicas',
  sistema: 'Sistema & Eventos',
};

export interface MenuSwitchDefinition {
  id: number;
  label: string;
  description: string;
  defaultValue: boolean;
}

export const DEFAULT_MENU_SWITCH_DEFS: readonly MenuSwitchDefinition[] = [
  {
    id: 1,
    label: 'Switch #01 · Combate & Arsenal',
    description: 'Libera a subcategoria Arsenal & Combate no menu.',
    defaultValue: true,
  },
  {
    id: 2,
    label: 'Switch #02 · Acesso à Forja',
    description: 'Habilita a Bancada de Munição na subcategoria de Combate.',
    defaultValue: true,
  },
  {
    id: 3,
    label: 'Switch #03 · Crônicas de Aenara',
    description: 'Exibe o Livro Digital (9 Volumes) em Mapa & Crônicas.',
    defaultValue: true,
  },
  {
    id: 4,
    label: 'Switch #04 · Eventos Comuns',
    description: 'Habilita rituais de Meditação ENE e Descanso em Sunavesta.',
    defaultValue: true,
  },
];

export function createDefaultSwitches(): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  for (const def of DEFAULT_MENU_SWITCH_DEFS) {
    out[def.id] = def.defaultValue;
  }
  return out;
}

export const DEFAULT_MENU_COMMANDS: readonly MenuCommandEntry[] = [
  // === RAIZ ('') ===
  {
    symbol: 'explore',
    name: 'Exploração',
    selectedName: 'Retornar ao Mundo',
    icon: 'compass',
    selectedIcon: 'compass',
    subcategory: '',
    action: { type: 'tab', tab: 'GAME' },
    isOriginal: true,
    description: 'Retorna à exploração de Sunavesta e ao combate em tempo real.',
  },
  {
    symbol: 'characters',
    name: 'Personagens',
    selectedName: 'Inspecionar Elenco',
    icon: 'users',
    selectedIcon: 'star',
    subcategory: '',
    action: { type: 'tab', tab: 'CHAR' },
    actorSelect: true,
    isOriginal: true,
    description: 'Escolha um personagem do grupo para abrir seu Dossiê, Fase e Atributos.',
  },
  {
    symbol: 'cat_combate',
    name: 'Arsenal & Combate',
    selectedName: 'Arsenal & Combate ▸',
    icon: 'swords',
    selectedIcon: 'flame',
    subcategory: '',
    action: { type: 'push_category', category: 'combate' },
    showSwitch: 1,
    newRule: 'can_craft_ammo',
    isOriginal: true,
    description: 'Abre o submenu de Inventário, ENE & Dança, Forja de Munição e Meditação.',
  },
  {
    symbol: 'cat_cronicas',
    name: 'Mapa & Crônicas',
    selectedName: 'Mapa & Crônicas ▸',
    icon: 'map',
    selectedIcon: 'book',
    subcategory: '',
    action: { type: 'push_category', category: 'cronicas' },
    newRule: 'unread_lore',
    isOriginal: true,
    description: 'Abre o Atlas Cartográfico de Aenara, Livro Digital e Relatório de Campanha.',
  },
  {
    symbol: 'merchant',
    name: 'Mercador',
    selectedName: 'Negociar no Balcão',
    icon: 'store',
    selectedIcon: 'store',
    subcategory: '',
    action: { type: 'tab', tab: 'SHOP' },
    newRule: 'can_afford_shop',
    isOriginal: true,
    description: 'Visita o Mercador de Sunavesta para comprar armas, condutores e insumos.',
  },
  {
    symbol: 'cat_sistema',
    name: 'Sistema & Eventos',
    selectedName: 'Sistema & Eventos ▸',
    icon: 'settings',
    selectedIcon: 'settings',
    subcategory: '',
    action: { type: 'push_category', category: 'sistema' },
    isOriginal: true,
    description: 'Opções de Save .JSON, áudio, descanso em Sunavesta e reinício de campanha.',
  },
  {
    symbol: 'quick_save',
    name: 'Salvar Progresso',
    selectedName: 'Gravar Campanha',
    icon: 'save',
    selectedIcon: 'save',
    subcategory: '',
    action: { type: 'open_save' },
    requireConfirm: true,
    confirmText: 'Deseja abrir a Janela de Save Permanente e Opções?',
    isOriginal: true,
    description: 'Abre o gerenciador de salvamento local e exportação .JSON.',
  },

  // === SUBCATEGORIA: COMBATE ===
  {
    symbol: 'sub_inventory',
    name: 'Inventário',
    selectedName: 'Equipar Arsenal',
    icon: 'backpack',
    selectedIcon: 'shield',
    subcategory: 'combate',
    action: { type: 'tab', tab: 'INV' },
    actorSelect: true,
    isOriginal: true,
    description: 'Selecione o personagem para ajustar armas, armaduras, peso (kg) e carga ENE.',
  },
  {
    symbol: 'sub_ene',
    name: 'ENE & Dança',
    selectedName: 'Fisiologia ENE',
    icon: 'sparkles',
    selectedIcon: 'zap',
    subcategory: 'combate',
    action: { type: 'tab', tab: 'ENE' },
    actorSelect: true,
    isOriginal: true,
    description: 'Configure a concentração de ENE nos órgãos e o ritmo da Dança em combate.',
  },
  {
    symbol: 'sub_forge',
    name: 'Forja de Munição',
    selectedName: 'Bancada Balística',
    icon: 'flame',
    selectedIcon: 'flame',
    subcategory: 'combate',
    action: { type: 'tab', tab: 'FORGE' },
    enableSwitch: 2,
    newRule: 'can_craft_ammo',
    isOriginal: true,
    description: 'Forje cápsulas de Obsidiana, Estige, Prata e Veneno para disparos táticos.',
  },
  {
    symbol: 'evt_meditate_ene',
    name: 'Meditação ENE',
    selectedName: 'Executar Ritual ENE',
    icon: 'zap',
    selectedIcon: 'sparkles',
    subcategory: 'combate',
    action: { type: 'common_event', eventId: 'meditate_ene' },
    enableSwitch: 4,
    exitAfterCommonEvent: false,
    isOriginal: false,
    description: 'Evento Comum: acalma o fluxo interno e recalibra o estado fisiológico de ENE.',
  },
  {
    symbol: 'back_combate',
    name: 'Voltar',
    selectedName: '◂ Voltar à Raiz',
    icon: 'arrow_left',
    selectedIcon: 'arrow_left',
    subcategory: 'combate',
    action: { type: 'pop_category' },
    isOriginal: true,
    description: 'Retorna ao Menu Principal preservando a posição do cursor.',
  },

  // === SUBCATEGORIA: CRÔNICAS ===
  {
    symbol: 'sub_map',
    name: 'Atlas de Aenara',
    selectedName: 'Abrir Cartografia',
    icon: 'map',
    selectedIcon: 'compass',
    subcategory: 'cronicas',
    action: { type: 'tab', tab: 'MAP' },
    isOriginal: true,
    description: 'Consulta o mapa oficial da Insula Terrena, Mar Estrelado e Sunacra.',
  },
  {
    symbol: 'sub_book',
    name: 'Livro Digital (9 Vol.)',
    selectedName: 'Ler Crônicas',
    icon: 'book',
    selectedIcon: 'book',
    subcategory: 'cronicas',
    action: { type: 'tab', tab: 'BOOK' },
    showSwitch: 3,
    newRule: 'unread_lore',
    isOriginal: true,
    description: 'Abre os 9 volumes oficiais da lore de APORIA — Crônicas de Aenara.',
  },
  {
    symbol: 'evt_campaign_report',
    name: 'Relatório de Campanha',
    selectedName: 'Emitir Relatório',
    icon: 'scroll',
    selectedIcon: 'scroll',
    subcategory: 'cronicas',
    action: { type: 'common_event', eventId: 'campaign_report' },
    newRule: 'has_relics',
    exitAfterCommonEvent: false,
    isOriginal: false,
    description: 'Evento Comum: resume Ouro, relíquias coletadas, acervo e maestria atual.',
  },
  {
    symbol: 'back_cronicas',
    name: 'Voltar',
    selectedName: '◂ Voltar à Raiz',
    icon: 'arrow_left',
    selectedIcon: 'arrow_left',
    subcategory: 'cronicas',
    action: { type: 'pop_category' },
    isOriginal: true,
    description: 'Retorna ao Menu Principal preservando a posição do cursor.',
  },

  // === SUBCATEGORIA: SISTEMA ===
  {
    symbol: 'evt_rest_sunavesta',
    name: 'Descanso em Sunavesta',
    selectedName: 'Recuperar Fôlego',
    icon: 'sparkles',
    selectedIcon: 'star',
    subcategory: 'sistema',
    action: { type: 'common_event', eventId: 'rest_sunavesta' },
    enableSwitch: 4,
    exitAfterCommonEvent: false,
    isOriginal: false,
    description: 'Evento Comum: restaura estabilidade do grupo e grava um ponto de descanso.',
  },
  {
    symbol: 'sub_toggle_mute',
    name: 'Alternar Áudio [M]',
    selectedName: 'Som On / Off',
    icon: 'volume',
    selectedIcon: 'volume',
    subcategory: 'sistema',
    action: { type: 'toggle_mute' },
    isOriginal: true,
    description: 'Ativa ou silencia instantaneamente os efeitos sonoros do jogo.',
  },
  {
    symbol: 'evt_export_save',
    name: 'Exportar Save (.JSON)',
    selectedName: 'Baixar Backup .JSON',
    icon: 'save',
    selectedIcon: 'save',
    subcategory: 'sistema',
    action: { type: 'common_event', eventId: 'export_save' },
    requireConfirm: true,
    confirmText: 'Exportar uma cópia completa da campanha atual em arquivo .JSON?',
    exitAfterCommonEvent: true,
    isOriginal: false,
    description: 'Baixa um arquivo .JSON com todo o progresso de APORIA.',
  },
  {
    symbol: 'evt_reset_campaign',
    name: 'Reiniciar Campanha',
    selectedName: 'Limpar Save Local',
    icon: 'rotate',
    selectedIcon: 'rotate',
    subcategory: 'sistema',
    action: { type: 'common_event', eventId: 'reset_campaign' },
    requireConfirm: true,
    confirmText: 'Atenção: deseja limpar o Save Local e restaurar os valores iniciais?',
    exitAfterCommonEvent: true,
    isOriginal: false,
    description: 'Apaga o estado salvo localmente após confirmação explícita.',
  },
  {
    symbol: 'back_sistema',
    name: 'Voltar',
    selectedName: '◂ Voltar à Raiz',
    icon: 'arrow_left',
    selectedIcon: 'arrow_left',
    subcategory: 'sistema',
    action: { type: 'pop_category' },
    isOriginal: true,
    description: 'Retorna ao Menu Principal preservando a posição do cursor.',
  },
];

export function createDefaultMenuConfig(): MenuCommandConfig {
  return {
    alignment: 'left',
    iconAlignment: 'left',
    newTextAlignment: 'right',
    newText: '!',
    commandPadding: 8,
    keepOriginalCommands: true,
    confirmWindowText: 'Tem certeza que deseja executar este comando?',
    confirmOptionText: 'Confirmar',
    cancelOptionText: 'Cancelar',
    confirmWidthPct: 44,
    commands: DEFAULT_MENU_COMMANDS.map((c) => ({ ...c, action: { ...c.action } })),
  };
}

export function createInitialMenuSession(): MenuCommandSessionState {
  return {
    categoryStack: [''],
    lastSymbolStack: [],
    selectedSymbol: null,
  };
}

export function getActiveCategory(session: MenuCommandSessionState): string {
  if (session.categoryStack.length === 0) return '';
  return session.categoryStack[session.categoryStack.length - 1];
}

export function getCategoryBreadcrumb(session: MenuCommandSessionState): string[] {
  const stack = session.categoryStack.length > 0 ? session.categoryStack : [''];
  return stack.map((cat) => MENU_CATEGORY_LABELS[cat] ?? cat);
}

/**
 * CGMZ pushCategory parity: pushes a subcategory onto the stack and stores the
 * previous command symbol so popping restores the exact cursor position.
 */
export function pushMenuCategory(
  session: MenuCommandSessionState,
  newCategory: string,
  currentSymbol: string | null,
): MenuCommandSessionState {
  return {
    categoryStack: [...session.categoryStack, newCategory],
    lastSymbolStack: [...session.lastSymbolStack, currentSymbol ?? ''],
    selectedSymbol: null,
  };
}

/**
 * CGMZ popCategory parity: pops the current subcategory and restores the previous
 * cursor symbol. If already at root, signals `closedMenu: true`.
 */
export function popMenuCategory(session: MenuCommandSessionState): {
  nextSession: MenuCommandSessionState;
  closedMenu: boolean;
  restoredSymbol: string | null;
} {
  if (session.categoryStack.length <= 1) {
    return {
      nextSession: createInitialMenuSession(),
      closedMenu: true,
      restoredSymbol: null,
    };
  }
  const nextCategoryStack = session.categoryStack.slice(0, -1);
  const nextLastSymbolStack = session.lastSymbolStack.slice(0, -1);
  const poppedSymbol = session.lastSymbolStack[session.lastSymbolStack.length - 1] || null;
  return {
    nextSession: {
      categoryStack: nextCategoryStack,
      lastSymbolStack: nextLastSymbolStack,
      selectedSymbol: poppedSymbol,
    },
    closedMenu: false,
    restoredSymbol: poppedSymbol,
  };
}

function evaluateNewRule(
  rule: MenuCommandNewRule | undefined,
  ctx: MenuCommandRuntimeContext,
): boolean {
  switch (rule) {
    case 'always':
      return true;
    case 'can_craft_ammo':
      return ctx.canCraftAnyAmmo;
    case 'can_afford_shop':
      return ctx.gold >= 120;
    case 'unread_lore':
      return ctx.visitedBookVols.length < ctx.totalBookVols;
    case 'has_relics':
      return ctx.collectedItems.length > 0;
    case 'none':
    default:
      return false;
  }
}

export function evaluateVisibleCommands(
  config: MenuCommandConfig,
  ctx: MenuCommandRuntimeContext,
  activeCategory: string,
): EvaluatedMenuCommand[] {
  const results: EvaluatedMenuCommand[] = [];

  for (const entry of config.commands) {
    if (entry.subcategory !== activeCategory) continue;
    if (entry.hidden) continue;

    // CGMZ Keep Original Commands behavior: when false, only non-original custom entries + pop Back show
    if (
      !config.keepOriginalCommands &&
      entry.isOriginal &&
      entry.action.type !== 'pop_category'
    ) {
      continue;
    }

    // Show Switch gate
    if (entry.showSwitch && entry.showSwitch > 0) {
      if (!ctx.switches[entry.showSwitch]) continue;
    }

    // Enable Switch + Required Item gate
    let enabled = true;
    let disabledReason: string | null = null;

    if (entry.enableSwitch && entry.enableSwitch > 0 && !ctx.switches[entry.enableSwitch]) {
      enabled = false;
      const def = DEFAULT_MENU_SWITCH_DEFS.find((d) => d.id === entry.enableSwitch);
      disabledReason = def ? `Requer ${def.label}` : `Requer Switch #0${entry.enableSwitch}`;
    }

    if (enabled && entry.requiredItem) {
      const hasItem =
        ctx.ownedItems.includes(entry.requiredItem) ||
        ctx.collectedItems.includes(entry.requiredItem);
      if (!hasItem) {
        enabled = false;
        disabledReason = `Requer item: ${entry.requiredItemLabel ?? entry.requiredItem}`;
      }
    }

    const hasNew = enabled && evaluateNewRule(entry.newRule, ctx);

    results.push({
      entry,
      enabled,
      disabledReason,
      hasNew,
    });
  }

  return results;
}

export function getCommandDisplay(
  entry: MenuCommandEntry,
  isSelected: boolean,
): { label: string; icon: MenuCommandIconId } {
  return {
    label: isSelected && entry.selectedName ? entry.selectedName : entry.name,
    icon: isSelected && entry.selectedIcon ? entry.selectedIcon : entry.icon,
  };
}

export function reorderMenuCommand(
  commands: readonly MenuCommandEntry[],
  symbol: string,
  direction: -1 | 1,
): MenuCommandEntry[] {
  const target = commands.find((c) => c.symbol === symbol);
  if (!target) return [...commands];

  const indicesInSameCategory: number[] = [];
  commands.forEach((cmd, idx) => {
    if (cmd.subcategory === target.subcategory) {
      indicesInSameCategory.push(idx);
    }
  });

  const posInCategory = indicesInSameCategory.findIndex(
    (idx) => commands[idx].symbol === symbol,
  );
  if (posInCategory === -1) return [...commands];

  const swapPos = posInCategory + direction;
  if (swapPos < 0 || swapPos >= indicesInSameCategory.length) {
    return [...commands];
  }

  const fromIdx = indicesInSameCategory[posInCategory];
  const toIdx = indicesInSameCategory[swapPos];
  const copy = [...commands];
  const temp = copy[fromIdx];
  copy[fromIdx] = copy[toIdx];
  copy[toIdx] = temp;
  return copy;
}

export function toggleMenuCommandHidden(
  commands: readonly MenuCommandEntry[],
  symbol: string,
): MenuCommandEntry[] {
  return commands.map((cmd) =>
    cmd.symbol === symbol ? { ...cmd, hidden: !cmd.hidden } : cmd,
  );
}

export function addCustomMenuCommand(
  commands: readonly MenuCommandEntry[],
  draft: CustomMenuCommandDraft,
): MenuCommandEntry[] {
  const cleanName = draft.name.trim();
  if (!cleanName) return [...commands];

  const baseSlug = cleanName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  let symbol = `custom_${baseSlug || 'cmd'}`;
  let suffix = 2;
  const existing = new Set(commands.map((c) => c.symbol));
  while (existing.has(symbol)) {
    symbol = `custom_${baseSlug || 'cmd'}_${suffix}`;
    suffix += 1;
  }

  const newEntry: MenuCommandEntry = {
    symbol,
    name: cleanName,
    selectedName: draft.selectedName?.trim() || undefined,
    icon: draft.icon,
    selectedIcon: draft.icon,
    subcategory: draft.subcategory,
    action: { ...draft.action },
    actorSelect: Boolean(draft.actorSelect),
    requireConfirm: Boolean(draft.requireConfirm),
    newRule: draft.newRule ?? 'none',
    showSwitch: draft.showSwitch && draft.showSwitch > 0 ? draft.showSwitch : undefined,
    enableSwitch: draft.enableSwitch && draft.enableSwitch > 0 ? draft.enableSwitch : undefined,
    isOriginal: false,
    hidden: false,
    description: draft.description?.trim() || 'Comando customizado criado pelo jogador.',
  };

  // Insert right before a 'pop_category' Back command in that subcategory if present
  const copy = [...commands];
  const backIdx = copy.findIndex(
    (c) => c.subcategory === draft.subcategory && c.action.type === 'pop_category',
  );
  if (backIdx >= 0) {
    copy.splice(backIdx, 0, newEntry);
  } else {
    copy.push(newEntry);
  }
  return copy;
}

export function removeCustomMenuCommand(
  commands: readonly MenuCommandEntry[],
  symbol: string,
): MenuCommandEntry[] {
  return commands.filter((cmd) => !(cmd.symbol === symbol && !cmd.isOriginal));
}

export function serializeMenuConfig(config: MenuCommandConfig): string {
  return JSON.stringify(config);
}

const VALID_ALIGNMENTS = new Set<MenuCommandAlignment>(['left', 'center', 'right']);
const VALID_SIDE_ALIGNMENTS = new Set<MenuSideAlignment>(['left', 'right']);

export function parseMenuConfig(raw: string | null | undefined): MenuCommandConfig {
  const defaults = createDefaultMenuConfig();
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<MenuCommandConfig>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const alignment = VALID_ALIGNMENTS.has(parsed.alignment as MenuCommandAlignment)
      ? (parsed.alignment as MenuCommandAlignment)
      : defaults.alignment;
    const iconAlignment = VALID_SIDE_ALIGNMENTS.has(parsed.iconAlignment as MenuSideAlignment)
      ? (parsed.iconAlignment as MenuSideAlignment)
      : defaults.iconAlignment;
    const newTextAlignment = VALID_SIDE_ALIGNMENTS.has(
      parsed.newTextAlignment as MenuSideAlignment,
    )
      ? (parsed.newTextAlignment as MenuSideAlignment)
      : defaults.newTextAlignment;

    const commandPadding =
      typeof parsed.commandPadding === 'number' &&
      Number.isFinite(parsed.commandPadding) &&
      parsed.commandPadding >= 0 &&
      parsed.commandPadding <= 32
        ? Math.round(parsed.commandPadding)
        : defaults.commandPadding;

    const confirmWidthPct =
      typeof parsed.confirmWidthPct === 'number' &&
      Number.isFinite(parsed.confirmWidthPct) &&
      parsed.confirmWidthPct >= 28 &&
      parsed.confirmWidthPct <= 75
        ? Math.round(parsed.confirmWidthPct)
        : defaults.confirmWidthPct;

    const commands =
      Array.isArray(parsed.commands) && parsed.commands.length > 0
        ? parsed.commands.filter(
            (c): c is MenuCommandEntry =>
              Boolean(c) &&
              typeof c.symbol === 'string' &&
              typeof c.name === 'string' &&
              typeof c.subcategory === 'string' &&
              Boolean(c.action) &&
              typeof c.action.type === 'string',
          )
        : defaults.commands;

    return {
      alignment,
      iconAlignment,
      newTextAlignment,
      newText:
        typeof parsed.newText === 'string' && parsed.newText.trim().length > 0
          ? parsed.newText.slice(0, 8)
          : defaults.newText,
      commandPadding,
      keepOriginalCommands:
        typeof parsed.keepOriginalCommands === 'boolean'
          ? parsed.keepOriginalCommands
          : defaults.keepOriginalCommands,
      confirmWindowText:
        typeof parsed.confirmWindowText === 'string' && parsed.confirmWindowText.trim().length > 0
          ? parsed.confirmWindowText
          : defaults.confirmWindowText,
      confirmOptionText:
        typeof parsed.confirmOptionText === 'string' && parsed.confirmOptionText.trim().length > 0
          ? parsed.confirmOptionText
          : defaults.confirmOptionText,
      cancelOptionText:
        typeof parsed.cancelOptionText === 'string' && parsed.cancelOptionText.trim().length > 0
          ? parsed.cancelOptionText
          : defaults.cancelOptionText,
      confirmWidthPct,
      commands: commands.length > 0 ? commands : defaults.commands,
    };
  } catch {
    return defaults;
  }
}

export function loadMenuConfigFromLocalStorage(): MenuCommandConfig {
  if (typeof window === 'undefined') return createDefaultMenuConfig();
  try {
    return parseMenuConfig(window.localStorage.getItem(MENU_COMMAND_STORAGE_KEY));
  } catch {
    return createDefaultMenuConfig();
  }
}

export function saveMenuConfigToLocalStorage(config: MenuCommandConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MENU_COMMAND_STORAGE_KEY, serializeMenuConfig(config));
  } catch {
    // ignore storage quota errors
  }
}
