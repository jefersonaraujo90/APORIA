import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Backpack,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Star,
  Store,
  Swords,
  Trash2,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { ROSTER_DB, type AmmoKey, type EneZoneId, type WidTabId } from '../../data/widDatabase';
import {
  addCustomMenuCommand,
  createDefaultMenuConfig,
  createInitialMenuSession,
  DEFAULT_MENU_SWITCH_DEFS,
  evaluateVisibleCommands,
  getActiveCategory,
  getCategoryBreadcrumb,
  getCommandDisplay,
  MENU_CATEGORY_LABELS,
  popMenuCategory,
  pushMenuCategory,
  removeCustomMenuCommand,
  reorderMenuCommand,
  toggleMenuCommandHidden,
  type EvaluatedMenuCommand,
  type MenuCommandAction,
  type MenuCommandAlignment,
  type MenuCommandConfig,
  type MenuCommandEntry,
  type MenuCommandIconId,
  type MenuCommandRuntimeContext,
  type MenuCommandSessionState,
  type MenuCommonEventId,
  type MenuSideAlignment,
} from '../../game/menuCommandEngine';
import { getCharacterCarryLimits } from '../../game/mechanicsV52';
import type { UiSfxKind } from '../../game/uiAudio';

interface MenuCommandWindowModalProps {
  open: boolean;
  onClose: () => void;
  config: MenuCommandConfig;
  onUpdateConfig: (next: MenuCommandConfig) => void;
  switches: Record<number, boolean>;
  onToggleSwitch: (switchId: number) => void;
  activeCharId: string;
  onSelectChar: (charId: string) => void;
  onNavigateTab: (tab: WidTabId, charId?: string) => void;
  onOpenSaveModal: () => void;
  onToggleMute: () => void;
  onRunCommonEvent: (eventId: MenuCommonEventId) => string;
  onPlaySfx: (kind: UiSfxKind) => void;
  gold: number;
  eneZone: EneZoneId;
  activeAmmo: AmmoKey;
  activeAmmoStock: number;
  ownedShopItems: readonly string[];
  collectedExplorationItems: readonly string[];
  canCraftAnyAmmo: boolean;
  visitedBookVols: readonly string[];
  totalBookVols: number;
  muted: boolean;
  eventNotice: string | null;
}

const FEATURED_PARTY_IDS = ['samira', 'perola', 'alcyone', 'ari', 'vicent', 'atchia'] as const;

function renderCommandIcon(icon: MenuCommandIconId, className = 'w-4 h-4 shrink-0') {
  switch (icon) {
    case 'compass':
      return <Compass className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'swords':
      return <Swords className={className} />;
    case 'backpack':
      return <Backpack className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'map':
      return <MapIcon className={className} />;
    case 'store':
      return <Store className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'save':
      return <Save className={className} />;
    case 'volume':
      return <Volume2 className={className} />;
    case 'scroll':
      return <ScrollText className={className} />;
    case 'rotate':
      return <RotateCcw className={className} />;
    case 'arrow_left':
      return <ArrowLeft className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'zap':
    default:
      return <Zap className={className} />;
  }
}

export const MenuCommandWindowModal: React.FC<MenuCommandWindowModalProps> = ({
  open,
  onClose,
  config,
  onUpdateConfig,
  switches,
  onToggleSwitch,
  activeCharId,
  onSelectChar,
  onNavigateTab,
  onOpenSaveModal,
  onToggleMute,
  onRunCommonEvent,
  onPlaySfx,
  gold,
  eneZone,
  activeAmmo,
  activeAmmoStock,
  ownedShopItems,
  collectedExplorationItems,
  canCraftAnyAmmo,
  visitedBookVols,
  totalBookVols,
  muted,
  eventNotice,
}) => {
  const [session, setSession] = useState<MenuCommandSessionState>(() => createInitialMenuSession());
  const [rightSubTab, setRightSubTab] = useState<'status' | 'config'>('status');
  const [pendingActorCmd, setPendingActorCmd] = useState<MenuCommandEntry | null>(null);
  const [actorCursorIdx, setActorCursorIdx] = useState<number>(0);
  const [pendingConfirmCmd, setPendingConfirmCmd] = useState<{
    entry: MenuCommandEntry;
    actorId?: string;
  } | null>(null);
  const [confirmCursor, setConfirmCursor] = useState<0 | 1>(0);
  const [localFeedback, setLocalFeedback] = useState<string | null>(null);

  // Custom command form state
  const [draftName, setDraftName] = useState<string>('');
  const [draftSelectedName, setDraftSelectedName] = useState<string>('');
  const [draftSubcat, setDraftSubcat] = useState<string>('');
  const [draftTarget, setDraftTarget] = useState<string>('tab:GAME');
  const [draftIcon, setDraftIcon] = useState<MenuCommandIconId>('star');
  const [draftActorSelect, setDraftActorSelect] = useState<boolean>(false);
  const [draftConfirm, setDraftConfirm] = useState<boolean>(false);

  // Reset transient modal session every time menu opens
  useEffect(() => {
    if (open) {
      setSession(createInitialMenuSession());
      setPendingActorCmd(null);
      setPendingConfirmCmd(null);
      setConfirmCursor(0);
      setLocalFeedback(null);
    }
  }, [open]);

  const partyRoster = useMemo(() => {
    const picked = FEATURED_PARTY_IDS.map((id) => ROSTER_DB[id]).filter(
      (c): c is (typeof ROSTER_DB)[string] => Boolean(c),
    );
    if (picked.length > 0) return picked;
    return Object.values(ROSTER_DB).slice(0, 6);
  }, []);

  const runtimeCtx: MenuCommandRuntimeContext = useMemo(
    () => ({
      switches,
      ownedItems: ownedShopItems,
      collectedItems: collectedExplorationItems,
      gold,
      canCraftAnyAmmo,
      visitedBookVols,
      totalBookVols,
    }),
    [
      switches,
      ownedShopItems,
      collectedExplorationItems,
      gold,
      canCraftAnyAmmo,
      visitedBookVols,
      totalBookVols,
    ],
  );

  const activeCategory = getActiveCategory(session);
  const breadcrumb = getCategoryBreadcrumb(session);

  const visibleCommands: EvaluatedMenuCommand[] = useMemo(
    () => evaluateVisibleCommands(config, runtimeCtx, activeCategory),
    [config, runtimeCtx, activeCategory],
  );

  // Keep selectedSymbol synced with currently visible commands
  const selectedIndex = useMemo(() => {
    if (visibleCommands.length === 0) return -1;
    if (session.selectedSymbol) {
      const found = visibleCommands.findIndex((c) => c.entry.symbol === session.selectedSymbol);
      if (found >= 0) return found;
    }
    return 0;
  }, [visibleCommands, session.selectedSymbol]);

  const activeEvaluated = selectedIndex >= 0 ? visibleCommands[selectedIndex] : null;

  const commitExecuteCommand = useCallback(
    (entry: MenuCommandEntry, chosenActorId?: string) => {
      if (chosenActorId) {
        onSelectChar(chosenActorId);
      }

      const act = entry.action;
      switch (act.type) {
        case 'push_category': {
          onPlaySfx('confirm');
          setSession((prev) => pushMenuCategory(prev, act.category, entry.symbol));
          setLocalFeedback(null);
          return;
        }
        case 'pop_category': {
          onPlaySfx('slide');
          setSession((prev) => {
            const { nextSession, closedMenu } = popMenuCategory(prev);
            if (closedMenu) {
              onClose();
            }
            return nextSession;
          });
          setLocalFeedback(null);
          return;
        }
        case 'tab': {
          onPlaySfx('confirm');
          onClose();
          onNavigateTab(act.tab, chosenActorId);
          return;
        }
        case 'open_save': {
          onPlaySfx('confirm');
          onClose();
          onOpenSaveModal();
          return;
        }
        case 'toggle_mute': {
          onToggleMute();
          setLocalFeedback(
            muted
              ? '[SISTEMA]: Áudio reativado com sucesso.'
              : '[SISTEMA]: Áudio silenciado.',
          );
          return;
        }
        case 'common_event': {
          onPlaySfx('confirm');
          const resultMsg = onRunCommonEvent(act.eventId);
          setLocalFeedback(resultMsg);
          if (entry.exitAfterCommonEvent) {
            onClose();
          }
          return;
        }
      }
    },
    [
      muted,
      onClose,
      onNavigateTab,
      onOpenSaveModal,
      onPlaySfx,
      onRunCommonEvent,
      onSelectChar,
      onToggleMute,
    ],
  );

  const handleActivateCommand = useCallback(
    (evaluated: EvaluatedMenuCommand) => {
      if (!evaluated.enabled) {
        onPlaySfx('error');
        setLocalFeedback(
          evaluated.disabledReason ?? 'Este comando está bloqueado no momento.',
        );
        return;
      }

      const { entry } = evaluated;
      // Step 1: Actor selection gate (CGMZ Actor Select)
      if (entry.actorSelect) {
        onPlaySfx('confirm');
        const currentIdx = Math.max(
          0,
          partyRoster.findIndex((c) => c.id === activeCharId),
        );
        setActorCursorIdx(currentIdx);
        setPendingActorCmd(entry);
        setLocalFeedback(`Selecione um personagem para executar "${entry.name}".`);
        return;
      }

      // Step 2: Confirm window gate (CGMZ Require Confirm)
      if (entry.requireConfirm) {
        onPlaySfx('slide');
        setConfirmCursor(0);
        setPendingConfirmCmd({ entry });
        return;
      }

      commitExecuteCommand(entry);
    },
    [activeCharId, commitExecuteCommand, onPlaySfx, partyRoster],
  );

  const handleChooseActor = useCallback(
    (charId: string) => {
      if (!pendingActorCmd) return;
      const cmd = pendingActorCmd;
      setPendingActorCmd(null);

      if (cmd.requireConfirm) {
        onPlaySfx('slide');
        setConfirmCursor(0);
        setPendingConfirmCmd({ entry: cmd, actorId: charId });
        return;
      }
      commitExecuteCommand(cmd, charId);
    },
    [commitExecuteCommand, onPlaySfx, pendingActorCmd],
  );

  const handlePopOrClose = useCallback(() => {
    if (pendingConfirmCmd) {
      onPlaySfx('slide');
      setPendingConfirmCmd(null);
      return;
    }
    if (pendingActorCmd) {
      onPlaySfx('slide');
      setPendingActorCmd(null);
      setLocalFeedback(null);
      return;
    }
    onPlaySfx('slide');
    const { nextSession, closedMenu } = popMenuCategory(session);
    if (closedMenu) {
      onClose();
    } else {
      setSession(nextSession);
    }
  }, [onClose, onPlaySfx, pendingActorCmd, pendingConfirmCmd, session]);

  // Full JRPG keyboard navigation inside the Menu Command Window
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handlePopOrClose();
        return;
      }

      if (isEditable) return;

      // 1) Confirmation Window has top priority
      if (pendingConfirmCmd) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab') {
          e.preventDefault();
          onPlaySfx('slide');
          setConfirmCursor((c) => (c === 0 ? 1 : 0));
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (confirmCursor === 0) {
            const { entry, actorId } = pendingConfirmCmd;
            setPendingConfirmCmd(null);
            commitExecuteCommand(entry, actorId);
          } else {
            onPlaySfx('slide');
            setPendingConfirmCmd(null);
          }
          return;
        }
        return;
      }

      // 2) Actor Select Mode has second priority
      if (pendingActorCmd) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'd') {
          e.preventDefault();
          onPlaySfx('slide');
          setActorCursorIdx((i) => (i + 1) % partyRoster.length);
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'a') {
          e.preventDefault();
          onPlaySfx('slide');
          setActorCursorIdx((i) => (i - 1 + partyRoster.length) % partyRoster.length);
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const chosen = partyRoster[actorCursorIdx];
          if (chosen) handleChooseActor(chosen.id);
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          handlePopOrClose();
          return;
        }
        return;
      }

      // 3) Standard Command Window navigation
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (visibleCommands.length === 0) return;
        e.preventDefault();
        onPlaySfx('slide');
        const nextIdx = (selectedIndex + 1) % visibleCommands.length;
        setSession((prev) => ({
          ...prev,
          selectedSymbol: visibleCommands[nextIdx].entry.symbol,
        }));
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (visibleCommands.length === 0) return;
        e.preventDefault();
        onPlaySfx('slide');
        const nextIdx = (selectedIndex - 1 + visibleCommands.length) % visibleCommands.length;
        setSession((prev) => ({
          ...prev,
          selectedSymbol: visibleCommands[nextIdx].entry.symbol,
        }));
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (!activeEvaluated) return;
        e.preventDefault();
        handleActivateCommand(activeEvaluated);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handlePopOrClose();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    open,
    activeEvaluated,
    actorCursorIdx,
    commitExecuteCommand,
    confirmCursor,
    handleActivateCommand,
    handleChooseActor,
    handlePopOrClose,
    onPlaySfx,
    partyRoster,
    pendingActorCmd,
    pendingConfirmCmd,
    selectedIndex,
    visibleCommands,
  ]);

  if (!open) return null;

  const commandsInCurrentCategory = config.commands.filter(
    (c) => c.subcategory === activeCategory,
  );

  const handleAddCustomCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;

    let action: MenuCommandAction;
    if (draftTarget.startsWith('tab:')) {
      action = { type: 'tab', tab: draftTarget.slice(4) as WidTabId };
    } else if (draftTarget.startsWith('evt:')) {
      action = { type: 'common_event', eventId: draftTarget.slice(4) as MenuCommonEventId };
    } else if (draftTarget === 'open_save') {
      action = { type: 'open_save' };
    } else {
      action = { type: 'toggle_mute' };
    }

    const nextCommands = addCustomMenuCommand(config.commands, {
      name: draftName,
      selectedName: draftSelectedName || undefined,
      icon: draftIcon,
      subcategory: draftSubcat,
      action,
      actorSelect: draftActorSelect,
      requireConfirm: draftConfirm,
      newRule: 'always',
    });

    onPlaySfx('confirm');
    onUpdateConfig({ ...config, commands: nextCommands });
    setDraftName('');
    setDraftSelectedName('');
    setLocalFeedback(`[CGMZ]: Comando customizado "${draftName.trim()}" adicionado ao menu.`);
  };

  const alignmentClass =
    config.alignment === 'center'
      ? 'justify-center text-center'
      : config.alignment === 'right'
        ? 'justify-end text-right'
        : 'justify-start text-left';

  const activeCharRecord = ROSTER_DB[activeCharId] ?? ROSTER_DB.samira ?? Object.values(ROSTER_DB)[0];
  const displayNotice = localFeedback ?? eventNotice;

  return (
    <div
      data-testid="cgmz-menu-overlay"
      className="fixed inset-0 z-50 bg-[#04070d]/88 flex items-center justify-center p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !pendingConfirmCmd) {
          onPlaySfx('slide');
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[1280px] h-[min(88vh,780px)] grid grid-cols-1 lg:grid-cols-[395px_1fr] gap-3 min-h-0">
        {/* ============================================================
            JANELA 1 (ESQUERDA): JANELA DE COMANDOS CGMZ
           ============================================================ */}
        <section
          data-testid="cgmz-command-window"
          aria-label="Janela de Comandos do Menu"
          className="rpg-window flex flex-col min-h-0 overflow-hidden"
        >
          {/* Cabeçalho com Breadcrumb da Subcategoria */}
          <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between gap-2 shrink-0 bg-[#121a28]">
            <div className="min-w-0">
              <div
                data-testid="cgmz-category-breadcrumb"
                className="rpg-label text-[16px] leading-tight truncate"
              >
                {breadcrumb.join(' › ')}
              </div>
              <div className="rpg-text text-[14px] text-[#b9cadb] leading-tight mt-0.5">
                Menu de Comandos · {visibleCommands.length} opções
              </div>
            </div>
            <button
              type="button"
              data-testid="cgmz-close-btn"
              onClick={() => {
                onPlaySfx('slide');
                onClose();
              }}
              className="rpg-btn px-2.5 py-1.5 text-[14px] flex items-center gap-1 shrink-0"
              title="Fechar Menu [ESC]"
            >
              <X className="w-4 h-4" />
              <span>ESC</span>
            </button>
          </div>

          {/* Lista Vertical de Comandos (Respeitando Alignment, Icon Alignment, New! Alignment & Padding) */}
          <div
            role="listbox"
            aria-label="Comandos do Menu"
            className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5"
          >
            {visibleCommands.length === 0 ? (
              <div className="p-4 text-center rpg-text text-[15px] text-[#c8d6e5]">
                Nenhum comando visível nesta categoria. Ative "Manter Comandos Originais" ou crie um
                comando customizado em Configurar CGMZ.
              </div>
            ) : (
              visibleCommands.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                const display = getCommandDisplay(item.entry, isSelected);
                const iconNode = (
                  <span
                    className={
                      isSelected
                        ? 'text-[#ebd084]'
                        : item.enabled
                          ? 'text-[#9cb6cc]'
                          : 'text-[#6c7b8a]'
                    }
                  >
                    {item.enabled ? (
                      renderCommandIcon(display.icon, 'w-4 h-4 shrink-0')
                    ) : (
                      <Lock className="w-4 h-4 shrink-0" />
                    )}
                  </span>
                );

                const newBadgeNode = item.hasNew ? (
                  <span
                    data-testid={`cgmz-new-badge-${item.entry.symbol}`}
                    className="px-1.5 py-0.5 text-[14px] leading-none font-bold text-[#111722] bg-[#ebd084] border border-[#fff3c4] shrink-0"
                    style={{ textShadow: 'none' }}
                  >
                    {config.newText}
                  </span>
                ) : null;

                return (
                  <button
                    key={item.entry.symbol}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={!item.enabled}
                    data-testid={`cgmz-cmd-${item.entry.symbol}`}
                    onMouseEnter={() => {
                      if (session.selectedSymbol !== item.entry.symbol) {
                        setSession((prev) => ({ ...prev, selectedSymbol: item.entry.symbol }));
                      }
                    }}
                    onClick={() => {
                      setSession((prev) => ({ ...prev, selectedSymbol: item.entry.symbol }));
                      handleActivateCommand(item);
                    }}
                    style={{
                      paddingLeft: `${12 + config.commandPadding}px`,
                      paddingRight: `${12 + config.commandPadding}px`,
                    }}
                    className={`w-full py-2.5 border-2 flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-[#254473] border-[#ebd084] text-white'
                        : 'bg-[#161f2e] border-[#526577] text-[#dce6f0] hover:border-[#8c9fae]'
                    } ${!item.enabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {/* Left New! badge slot */}
                    {config.newTextAlignment === 'left' && newBadgeNode}

                    {/* Left Icon slot */}
                    {config.iconAlignment === 'left' && iconNode}

                    {/* Label area respecting text alignment */}
                    <span
                      className={`flex-1 min-w-0 flex items-center gap-1.5 truncate font-bold text-[15px] ${alignmentClass}`}
                    >
                      {isSelected ? (
                        <span className="text-[#ebd084] shrink-0" aria-hidden="true">
                          ▸
                        </span>
                      ) : null}
                      <span className="truncate">{display.label}</span>
                    </span>

                    {/* Right Icon slot */}
                    {config.iconAlignment === 'right' && iconNode}

                    {/* Right New! badge slot */}
                    {config.newTextAlignment === 'right' && newBadgeNode}
                  </button>
                );
              })
            )}
          </div>

          {/* Rodapé descritivo do comando selecionado */}
          <div className="px-4 py-3 border-t border-white/15 bg-[#101723] shrink-0 space-y-1.5">
            {activeEvaluated ? (
              <p
                data-testid="cgmz-cmd-description"
                className={`rpg-text text-[14px] leading-snug ${
                  activeEvaluated.enabled ? 'text-[#dce6f0]' : 'text-[#fda4af]'
                }`}
              >
                {activeEvaluated.enabled
                  ? activeEvaluated.entry.description ?? 'Selecione para executar este comando.'
                  : activeEvaluated.disabledReason}
              </p>
            ) : null}
            <div className="flex items-center justify-between text-[14px] text-[#9eb4c7] font-semibold">
              <span>↑↓ Mover · Enter Confirmar</span>
              <span>
                {session.categoryStack.length > 1 ? 'ESC Voltar Submenu' : 'ESC Fechar'}
              </span>
            </div>
          </div>
        </section>

        {/* ============================================================
            COLUNA DIREITA: GRUPO (ACTOR SELECT) + STATUS / CONFIGURADOR CGMZ
           ============================================================ */}
        <div className="grid grid-rows-[auto_1fr] gap-3 min-h-0">
          {/* JANELA 2 (DIREITA TOPO): GRUPO & SELEÇÃO DE PERSONAGEM */}
          <section
            data-testid="cgmz-party-window"
            className={`rpg-window p-3.5 shrink-0 ${
              pendingActorCmd ? 'ring-2 ring-[#ebd084]' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/15">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-[#ebd084] shrink-0" />
                <h2
                  data-testid="cgmz-party-heading"
                  className="rpg-label text-[16px] truncate"
                >
                  {pendingActorCmd
                    ? `SELECIONE O PERSONAGEM PARA: ${pendingActorCmd.name.toUpperCase()}`
                    : 'GRUPO DE AENARA · PERSONAGEM ATIVO'}
                </h2>
              </div>
              {pendingActorCmd ? (
                <button
                  type="button"
                  data-testid="cgmz-cancel-actor-btn"
                  onClick={() => {
                    onPlaySfx('slide');
                    setPendingActorCmd(null);
                    setLocalFeedback(null);
                  }}
                  className="rpg-btn px-2.5 py-1 text-[14px] shrink-0"
                >
                  Cancelar Seleção
                </button>
              ) : (
                <span className="rpg-text text-[14px] text-[#b9cadb] shrink-0">
                  Ativo: <strong className="text-white">{activeCharRecord.name}</strong>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {partyRoster.map((char, idx) => {
                const isActiveChar = char.id === activeCharId;
                const isActorCursor = Boolean(pendingActorCmd) && idx === actorCursorIdx;
                const carry = getCharacterCarryLimits(char.id);
                const maxHp = 220 + char.stats.vigor * 28;
                const maxEne = 450 + char.stats.ene * 120;

                return (
                  <button
                    key={char.id}
                    type="button"
                    data-testid={`cgmz-actor-card-${char.id}`}
                    onMouseEnter={() => {
                      if (pendingActorCmd) setActorCursorIdx(idx);
                    }}
                    onClick={() => {
                      if (pendingActorCmd) {
                        handleChooseActor(char.id);
                      } else {
                        onPlaySfx('slide');
                        onSelectChar(char.id);
                      }
                    }}
                    className={`text-left px-3 py-2 border-2 transition-colors ${
                      isActorCursor
                        ? 'bg-[#2a4e82] border-[#ebd084]'
                        : isActiveChar
                          ? 'bg-[#1c3254] border-[#8cb5df]'
                          : 'bg-[#141d2b] border-[#4b5d6f] hover:border-[#8c9fae]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="rpg-value text-[15px] truncate">{char.name}</span>
                      <span className="rpg-label text-[14px] shrink-0">{char.tier}</span>
                    </div>
                    <div className="flex items-center justify-between text-[14px] mt-1 tabular-nums">
                      <span className="text-[#86efac] font-bold">HP {maxHp}</span>
                      <span className="text-[#67e8f9] font-bold">ENE {maxEne}</span>
                    </div>
                    <div className="text-[14px] text-[#b9cadb] truncate mt-0.5 tabular-nums">
                      Carga: {carry.maxPhysicalWeightKg} kg · {char.role.split('/')[0].trim()}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* JANELA 3 (DIREITA BASE): STATUS/SWITCHES & GERENCIADOR CGMZ */}
          <section
            data-testid="cgmz-manager-window"
            className="rpg-window flex flex-col min-h-0 overflow-hidden"
          >
            {/* Sub-abas da Janela Direita */}
            <div className="px-3.5 py-2.5 border-b border-white/15 bg-[#121a28] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="cgmz-tab-status"
                  onClick={() => {
                    onPlaySfx('slide');
                    setRightSubTab('status');
                  }}
                  className={`rpg-nav-btn px-3 py-1.5 ${rightSubTab === 'status' ? 'active' : ''}`}
                >
                  Status &amp; Switches
                </button>
                <button
                  type="button"
                  data-testid="cgmz-tab-config"
                  onClick={() => {
                    onPlaySfx('slide');
                    setRightSubTab('config');
                  }}
                  className={`rpg-nav-btn px-3 py-1.5 ${rightSubTab === 'config' ? 'active' : ''}`}
                >
                  Configurar CGMZ
                </button>
              </div>

              <span className="rpg-label text-[14px] tabular-nums">
                Ouro: <span className="text-white">{gold}</span>
              </span>
            </div>

            {/* Corpo Rolável */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
              {displayNotice ? (
                <div
                  data-testid="cgmz-event-notice"
                  className="px-3 py-2 bg-[#0e1929] border-l-4 border-l-[#ebd084] border border-white/15 rpg-text text-[14px] text-[#fef08a]"
                >
                  {displayNotice}
                </div>
              ) : null}

              {rightSubTab === 'status' ? (
                <div className="space-y-3.5">
                  {/* Resumo Tabular da Campanha */}
                  <div>
                    <h3 className="rpg-label text-[15px] mb-1.5">ESTADO DA CAMPANHA</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      <div className="rpg-stat-row">
                        <span className="rpg-label text-[14px]">Zona ENE Ativa</span>
                        <span className="rpg-value text-[14px]">{eneZone}</span>
                      </div>
                      <div className="rpg-stat-row">
                        <span className="rpg-label text-[14px]">Munição Ativa</span>
                        <span className="rpg-value text-[14px] capitalize">
                          {activeAmmo} ({activeAmmoStock})
                        </span>
                      </div>
                      <div className="rpg-stat-row">
                        <span className="rpg-label text-[14px]">Acervo / Relíquias</span>
                        <span className="rpg-value text-[14px] tabular-nums">
                          {ownedShopItems.length} itens · {collectedExplorationItems.length} relíquias
                        </span>
                      </div>
                      <div className="rpg-stat-row">
                        <span className="rpg-label text-[14px]">Crônicas Lidas</span>
                        <span className="rpg-value text-[14px] tabular-nums">
                          {visitedBookVols.length} / {totalBookVols} volumes
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Switches CGMZ (Show Switch / Enable Switch em tempo real) */}
                  <div>
                    <h3 className="rpg-label text-[15px] mb-1.5">
                      SWITCHES DO MENU (SHOW / ENABLE)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {DEFAULT_MENU_SWITCH_DEFS.map((sw) => {
                        const isOn = Boolean(switches[sw.id]);
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            data-testid={`cgmz-switch-${sw.id}`}
                            onClick={() => {
                              onPlaySfx('slide');
                              onToggleSwitch(sw.id);
                            }}
                            className={`px-3 py-2 border-2 text-left flex items-center justify-between gap-2 ${
                              isOn
                                ? 'bg-[#172c47] border-[#6ea8df]'
                                : 'bg-[#141a24] border-[#4b5563]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="rpg-value text-[14px] truncate">{sw.label}</div>
                              <div className="rpg-text text-[14px] text-[#b9cadb] truncate">
                                {sw.description}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 text-[14px] font-bold shrink-0 border ${
                                isOn
                                  ? 'bg-[#1f5c3a] border-[#86efac] text-white'
                                  : 'bg-[#4c1d24] border-[#fda4af] text-[#fecdd3]'
                              }`}
                            >
                              {isOn ? 'ON' : 'OFF'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                /* ABA CONFIGURAR CGMZ */
                <div className="space-y-4">
                  {/* Parâmetros Visuais do Plugin CGMZ */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-label text-[14px]">Alinhamento Texto</span>
                        <div className="flex gap-1">
                          {(['left', 'center', 'right'] as MenuCommandAlignment[]).map((al) => (
                            <button
                              key={al}
                              type="button"
                              data-testid={`cgmz-align-${al}`}
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({ ...config, alignment: al });
                              }}
                              className={`rpg-nav-btn px-2 py-1 text-[14px] ${
                                config.alignment === al ? 'active' : ''
                              }`}
                            >
                              {al === 'left' ? 'Esq' : al === 'center' ? 'Centro' : 'Dir'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-label text-[14px]">Posição do Ícone</span>
                        <div className="flex gap-1">
                          {(['left', 'right'] as MenuSideAlignment[]).map((side) => (
                            <button
                              key={side}
                              type="button"
                              data-testid={`cgmz-icon-align-${side}`}
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({ ...config, iconAlignment: side });
                              }}
                              className={`rpg-nav-btn px-2.5 py-1 text-[14px] ${
                                config.iconAlignment === side ? 'active' : ''
                              }`}
                            >
                              {side === 'left' ? 'Esquerda' : 'Direita'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-label text-[14px]">Selo Novo ({config.newText})</span>
                        <div className="flex gap-1 items-center">
                          <input
                            type="text"
                            maxLength={6}
                            value={config.newText}
                            aria-label="Texto do selo Novo"
                            onChange={(e) =>
                              onUpdateConfig({ ...config, newText: e.target.value || '!' })
                            }
                            className="w-16 px-2 py-1 bg-[#0d1420] border border-[#8c9fae] text-white font-bold text-[14px] text-center"
                          />
                          {(['left', 'right'] as MenuSideAlignment[]).map((side) => (
                            <button
                              key={side}
                              type="button"
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({ ...config, newTextAlignment: side });
                              }}
                              className={`rpg-nav-btn px-2 py-1 text-[14px] ${
                                config.newTextAlignment === side ? 'active' : ''
                              }`}
                            >
                              {side === 'left' ? 'Esq' : 'Dir'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-label text-[14px]">
                          Padding ({config.commandPadding}px)
                        </span>
                        <div className="flex gap-1">
                          {[0, 8, 16, 24].map((pad) => (
                            <button
                              key={pad}
                              type="button"
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({ ...config, commandPadding: pad });
                              }}
                              className={`rpg-nav-btn px-2 py-1 text-[14px] ${
                                config.commandPadding === pad ? 'active' : ''
                              }`}
                            >
                              {pad}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-label text-[14px]">Comandos Originais</span>
                        <button
                          type="button"
                          data-testid="cgmz-keep-originals-toggle"
                          onClick={() => {
                            onPlaySfx('slide');
                            onUpdateConfig({
                              ...config,
                              keepOriginalCommands: !config.keepOriginalCommands,
                            });
                          }}
                          className={`rpg-nav-btn px-3 py-1 text-[14px] ${
                            config.keepOriginalCommands ? 'active' : ''
                          }`}
                        >
                          {config.keepOriginalCommands ? 'Manter Originais' : 'Somente Custom'}
                        </button>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          data-testid="cgmz-reset-defaults-btn"
                          onClick={() => {
                            onPlaySfx('slide');
                            onUpdateConfig(createDefaultMenuConfig());
                            setLocalFeedback('[CGMZ]: Padrões oficiais do menu restaurados.');
                          }}
                          className="rpg-btn px-3 py-1 text-[14px] flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurar Padrão</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Ordem e Visibilidade na Categoria Atual */}
                  <div className="border-t border-white/15 pt-3">
                    <h3 className="rpg-label text-[15px] mb-2">
                      ORDEM NA CATEGORIA: {MENU_CATEGORY_LABELS[activeCategory] ?? activeCategory}
                    </h3>
                    <div className="space-y-1">
                      {commandsInCurrentCategory.map((cmd, idx) => (
                        <div
                          key={cmd.symbol}
                          className="px-2.5 py-1.5 bg-[#121a28] border border-white/15 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {renderCommandIcon(cmd.icon, 'w-4 h-4 text-[#ebd084] shrink-0')}
                            <span
                              className={`rpg-value text-[14px] truncate ${
                                cmd.hidden ? 'line-through opacity-50' : ''
                              }`}
                            >
                              {cmd.name}
                            </span>
                            {!cmd.isOriginal ? (
                              <span className="text-[14px] text-[#67e8f9] font-bold shrink-0">
                                [Custom]
                              </span>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              aria-label={`Subir ${cmd.name}`}
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({
                                  ...config,
                                  commands: reorderMenuCommand(config.commands, cmd.symbol, -1),
                                });
                              }}
                              className="rpg-btn p-1 disabled:opacity-35"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === commandsInCurrentCategory.length - 1}
                              aria-label={`Descer ${cmd.name}`}
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({
                                  ...config,
                                  commands: reorderMenuCommand(config.commands, cmd.symbol, 1),
                                });
                              }}
                              className="rpg-btn p-1 disabled:opacity-35"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={cmd.hidden ? `Mostrar ${cmd.name}` : `Ocultar ${cmd.name}`}
                              onClick={() => {
                                onPlaySfx('slide');
                                onUpdateConfig({
                                  ...config,
                                  commands: toggleMenuCommandHidden(config.commands, cmd.symbol),
                                });
                              }}
                              className="rpg-btn p-1"
                            >
                              {cmd.hidden ? (
                                <EyeOff className="w-3.5 h-3.5 text-[#fda4af]" />
                              ) : (
                                <Eye className="w-3.5 h-3.5 text-[#86efac]" />
                              )}
                            </button>
                            {!cmd.isOriginal ? (
                              <button
                                type="button"
                                aria-label={`Remover ${cmd.name}`}
                                onClick={() => {
                                  onPlaySfx('slide');
                                  onUpdateConfig({
                                    ...config,
                                    commands: removeCustomMenuCommand(config.commands, cmd.symbol),
                                  });
                                }}
                                className="rpg-btn p-1 text-[#fda4af]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Criador Seguro de Comando Customizado */}
                  <form
                    onSubmit={handleAddCustomCommand}
                    className="border-t border-white/15 pt-3 space-y-2"
                  >
                    <h3 className="rpg-label text-[15px]">+ NOVO COMANDO CUSTOMIZADO</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input
                        type="text"
                        data-testid="cgmz-custom-name-input"
                        placeholder="Nome do Comando (ex: Ritual Rápido)"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#0d1420] border border-[#8c9fae] text-white font-semibold text-[14px]"
                      />
                      <input
                        type="text"
                        placeholder="Nome ao Selecionar (opcional)"
                        value={draftSelectedName}
                        onChange={(e) => setDraftSelectedName(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#0d1420] border border-[#8c9fae] text-white font-semibold text-[14px]"
                      />
                      <select
                        value={draftSubcat}
                        aria-label="Subcategoria"
                        onChange={(e) => setDraftSubcat(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#0d1420] border border-[#8c9fae] text-white font-semibold text-[14px]"
                      >
                        <option value="">Categoria: Menu Principal (Raiz)</option>
                        <option value="combate">Subcategoria: Arsenal &amp; Combate</option>
                        <option value="cronicas">Subcategoria: Mapa &amp; Crônicas</option>
                        <option value="sistema">Subcategoria: Sistema &amp; Eventos</option>
                      </select>
                      <select
                        value={draftTarget}
                        aria-label="Ação do Comando"
                        onChange={(e) => setDraftTarget(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#0d1420] border border-[#8c9fae] text-white font-semibold text-[14px]"
                      >
                        <option value="tab:GAME">Abrir Aba: Exploração</option>
                        <option value="tab:CHAR">Abrir Aba: Personagens</option>
                        <option value="tab:INV">Abrir Aba: Inventário</option>
                        <option value="tab:ENE">Abrir Aba: ENE &amp; Dança</option>
                        <option value="tab:FORGE">Abrir Aba: Forja de Munição</option>
                        <option value="tab:MAP">Abrir Aba: Mapa de Aenara</option>
                        <option value="tab:SHOP">Abrir Aba: Mercador</option>
                        <option value="tab:BOOK">Abrir Aba: Livro Digital</option>
                        <option value="evt:meditate_ene">Evento Comum: Meditação ENE</option>
                        <option value="evt:rest_sunavesta">Evento Comum: Descanso Sunavesta</option>
                        <option value="evt:campaign_report">Evento Comum: Relatório Campanha</option>
                        <option value="open_save">Abrir Janela de Save</option>
                        <option value="toggle_mute">Alternar Áudio</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          value={draftIcon}
                          aria-label="Ícone"
                          onChange={(e) => setDraftIcon(e.target.value as MenuCommandIconId)}
                          className="px-2 py-1 bg-[#0d1420] border border-[#8c9fae] text-white font-semibold text-[14px]"
                        >
                          <option value="star">Ícone: Estrela</option>
                          <option value="swords">Ícone: Espadas</option>
                          <option value="flame">Ícone: Chama</option>
                          <option value="sparkles">Ícone: ENE</option>
                          <option value="shield">Ícone: Escudo</option>
                          <option value="scroll">Ícone: Pergaminho</option>
                          <option value="compass">Ícone: Bússola</option>
                        </select>
                        <label className="flex items-center gap-1.5 text-[14px] text-[#dce6f0] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftActorSelect}
                            onChange={(e) => setDraftActorSelect(e.target.checked)}
                          />
                          <span>Escolher Personagem</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-[14px] text-[#dce6f0] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftConfirm}
                            onChange={(e) => setDraftConfirm(e.target.checked)}
                          />
                          <span>Exigir Confirmação</span>
                        </label>
                      </div>
                      <button
                        type="submit"
                        data-testid="cgmz-add-custom-btn"
                        className="rpg-nav-btn active px-3 py-1.5 flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Adicionar</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ============================================================
          JANELA DE CONFIRMAÇÃO (CGMZ_Window_MenuCommandConfirm)
         ============================================================ */}
      {pendingConfirmCmd ? (
        <div
          data-testid="cgmz-confirm-backdrop"
          className="fixed inset-0 z-60 bg-[#03050a]/75 flex items-center justify-center p-4"
        >
          <div
            data-testid="cgmz-confirm-window"
            role="alertdialog"
            aria-modal="true"
            style={{
              width: `${config.confirmWidthPct}%`,
              minWidth: '340px',
              maxWidth: '620px',
            }}
            className="rpg-window p-5 space-y-4"
          >
            <div className="border-b border-white/15 pb-2.5 flex items-center justify-between gap-2">
              <h3 className="rpg-label text-[17px]">
                CONFIRMAR COMANDO · {pendingConfirmCmd.entry.name.toUpperCase()}
              </h3>
            </div>
            <p className="rpg-value text-[16px] leading-relaxed">
              {pendingConfirmCmd.entry.confirmText ?? config.confirmWindowText}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                data-testid="cgmz-confirm-ok"
                onMouseEnter={() => setConfirmCursor(0)}
                onClick={() => {
                  const { entry, actorId } = pendingConfirmCmd;
                  setPendingConfirmCmd(null);
                  commitExecuteCommand(entry, actorId);
                }}
                className={`py-2.5 px-4 border-2 font-bold text-[15px] flex items-center justify-center gap-2 ${
                  confirmCursor === 0
                    ? 'bg-[#254473] border-[#ebd084] text-white'
                    : 'bg-[#161f2e] border-[#526577] text-[#dce6f0]'
                }`}
              >
                <Check className="w-4 h-4 text-[#ebd084]" />
                <span>{config.confirmOptionText}</span>
              </button>
              <button
                type="button"
                data-testid="cgmz-confirm-cancel"
                onMouseEnter={() => setConfirmCursor(1)}
                onClick={() => {
                  onPlaySfx('slide');
                  setPendingConfirmCmd(null);
                }}
                className={`py-2.5 px-4 border-2 font-bold text-[15px] flex items-center justify-center gap-2 ${
                  confirmCursor === 1
                    ? 'bg-[#4c1d24] border-[#ebd084] text-white'
                    : 'bg-[#161f2e] border-[#526577] text-[#dce6f0]'
                }`}
              >
                <X className="w-4 h-4 text-[#fda4af]" />
                <span>{config.cancelOptionText}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
