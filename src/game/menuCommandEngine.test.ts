import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addCustomMenuCommand,
  createDefaultMenuConfig,
  createDefaultSwitches,
  createInitialMenuSession,
  evaluateVisibleCommands,
  getActiveCategory,
  getCategoryBreadcrumb,
  getCommandDisplay,
  parseMenuConfig,
  popMenuCategory,
  pushMenuCategory,
  removeCustomMenuCommand,
  reorderMenuCommand,
  serializeMenuConfig,
  toggleMenuCommandHidden,
  type MenuCommandRuntimeContext,
} from './menuCommandEngine';

function makeContext(overrides: Partial<MenuCommandRuntimeContext> = {}): MenuCommandRuntimeContext {
  return {
    switches: createDefaultSwitches(),
    ownedItems: [],
    collectedItems: [],
    gold: 540,
    canCraftAnyAmmo: true,
    visitedBookVols: ['vol1'],
    totalBookVols: 9,
    ...overrides,
  };
}

describe('CGMZ MenuCommandWindow Engine (APORIA)', () => {
  it('pushes subcategories onto stack and restores exact previous symbol on pop', () => {
    let session = createInitialMenuSession();
    assert.equal(getActiveCategory(session), '');
    assert.deepEqual(getCategoryBreadcrumb(session), ['Menu Principal']);

    session = pushMenuCategory(session, 'combate', 'cat_combate');
    assert.equal(getActiveCategory(session), 'combate');
    assert.deepEqual(getCategoryBreadcrumb(session), ['Menu Principal', 'Arsenal & Combate']);

    const popped = popMenuCategory(session);
    assert.equal(popped.closedMenu, false);
    assert.equal(popped.restoredSymbol, 'cat_combate');
    assert.equal(getActiveCategory(popped.nextSession), '');
    assert.equal(popped.nextSession.selectedSymbol, 'cat_combate');

    // Popping at root closes the menu
    const rootPop = popMenuCategory(popped.nextSession);
    assert.equal(rootPop.closedMenu, true);
    assert.equal(rootPop.restoredSymbol, null);
  });

  it('respects Show Switch, Enable Switch, and Required Item gates', () => {
    const config = createDefaultMenuConfig();
    const ctxAllOn = makeContext();

    // Switch 1 ON -> Arsenal & Combate visible at root
    const rootVisible = evaluateVisibleCommands(config, ctxAllOn, '');
    assert.ok(rootVisible.some((c) => c.entry.symbol === 'cat_combate'));

    // Switch 1 OFF -> Arsenal & Combate hidden at root
    const ctxSwitch1Off = makeContext({
      switches: { ...createDefaultSwitches(), 1: false },
    });
    const rootHidden = evaluateVisibleCommands(config, ctxSwitch1Off, '');
    assert.ok(!rootHidden.some((c) => c.entry.symbol === 'cat_combate'));

    // Switch 2 OFF -> Forja visible in 'combate', but disabled with reason
    const ctxSwitch2Off = makeContext({
      switches: { ...createDefaultSwitches(), 2: false },
    });
    const combateList = evaluateVisibleCommands(config, ctxSwitch2Off, 'combate');
    const forgeCmd = combateList.find((c) => c.entry.symbol === 'sub_forge');
    assert.ok(forgeCmd);
    assert.equal(forgeCmd.enabled, false);
    assert.ok(forgeCmd.disabledReason?.includes('Forja'));

    // Required item check
    const withRequiredItem = {
      ...config,
      commands: [
        ...config.commands,
        {
          symbol: 'secret_vault',
          name: 'Cofre de Estige',
          icon: 'shield' as const,
          subcategory: '',
          action: { type: 'open_save' as const },
          requiredItem: 'chave_estige',
          requiredItemLabel: 'Chave de Estige',
          isOriginal: false,
        },
      ],
    };
    const withoutKey = evaluateVisibleCommands(withRequiredItem, ctxAllOn, '').find(
      (c) => c.entry.symbol === 'secret_vault',
    );
    assert.equal(withoutKey?.enabled, false);
    assert.equal(withoutKey?.disabledReason, 'Requer item: Chave de Estige');

    const withKey = evaluateVisibleCommands(
      withRequiredItem,
      makeContext({ collectedItems: ['chave_estige'] }),
      '',
    ).find((c) => c.entry.symbol === 'secret_vault');
    assert.equal(withKey?.enabled, true);
    assert.equal(withKey?.disabledReason, null);
  });

  it('evaluates New! indicator rules and dynamic selectedName/selectedIcon', () => {
    const config = createDefaultMenuConfig();
    const ctx = makeContext({
      gold: 540,
      canCraftAnyAmmo: true,
      visitedBookVols: ['vol1'],
      totalBookVols: 9,
    });

    const rootList = evaluateVisibleCommands(config, ctx, '');
    const merchant = rootList.find((c) => c.entry.symbol === 'merchant');
    const cronicas = rootList.find((c) => c.entry.symbol === 'cat_cronicas');
    assert.equal(merchant?.hasNew, true);
    assert.equal(cronicas?.hasNew, true);

    // When all lore read and gold < 120, New! disappears
    const quietCtx = makeContext({
      gold: 40,
      canCraftAnyAmmo: false,
      visitedBookVols: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9'],
      totalBookVols: 9,
    });
    const quietRoot = evaluateVisibleCommands(config, quietCtx, '');
    assert.equal(quietRoot.find((c) => c.entry.symbol === 'merchant')?.hasNew, false);
    assert.equal(quietRoot.find((c) => c.entry.symbol === 'cat_cronicas')?.hasNew, false);

    // Dynamic selectedName & selectedIcon
    const charEntry = rootList.find((c) => c.entry.symbol === 'characters')!.entry;
    assert.deepEqual(getCommandDisplay(charEntry, false), {
      label: 'Personagens',
      icon: 'users',
    });
    assert.deepEqual(getCommandDisplay(charEntry, true), {
      label: 'Inspecionar Elenco',
      icon: 'star',
    });
  });

  it('supports Keep Original Commands toggle, reordering, hide toggle, and custom CRUD', () => {
    const config = createDefaultMenuConfig();
    const ctx = makeContext();

    // Add custom command at root
    const withCustom = addCustomMenuCommand(config.commands, {
      name: 'Rito de Sangue',
      selectedName: 'Invocar Rito',
      icon: 'flame',
      subcategory: '',
      action: { type: 'common_event', eventId: 'meditate_ene' },
      requireConfirm: true,
      newRule: 'always',
    });
    const added = withCustom.find((c) => c.name === 'Rito de Sangue');
    assert.ok(added);
    assert.equal(added.isOriginal, false);

    // When keepOriginalCommands = false, original commands are filtered out, custom remains
    const customOnlyConfig = {
      ...config,
      keepOriginalCommands: false,
      commands: withCustom,
    };
    const rootCustomOnly = evaluateVisibleCommands(customOnlyConfig, ctx, '');
    assert.equal(rootCustomOnly.length, 1);
    assert.equal(rootCustomOnly[0].entry.symbol, added.symbol);

    // Reorder within root category
    const rootBefore = withCustom.filter((c) => c.subcategory === '').map((c) => c.symbol);
    const reordered = reorderMenuCommand(withCustom, 'characters', -1);
    const rootAfter = reordered.filter((c) => c.subcategory === '').map((c) => c.symbol);
    assert.equal(rootAfter[0], 'characters');
    assert.equal(rootAfter[1], rootBefore[0]);

    // Toggle hide
    const hiddenList = toggleMenuCommandHidden(reordered, 'merchant');
    const visAfterHide = evaluateVisibleCommands(
      { ...config, commands: hiddenList },
      ctx,
      '',
    );
    assert.ok(!visAfterHide.some((c) => c.entry.symbol === 'merchant'));

    // Remove custom command (originals protected)
    const afterRemoveCustom = removeCustomMenuCommand(withCustom, added.symbol);
    assert.ok(!afterRemoveCustom.some((c) => c.symbol === added.symbol));
    const afterAttemptRemoveOrig = removeCustomMenuCommand(afterRemoveCustom, 'explore');
    assert.ok(afterAttemptRemoveOrig.some((c) => c.symbol === 'explore'));
  });

  it('serializes and parses MenuCommandConfig safely with fallback on malformed JSON', () => {
    const config = createDefaultMenuConfig();
    config.alignment = 'center';
    config.iconAlignment = 'right';
    config.newTextAlignment = 'left';
    config.newText = 'NOVO';
    config.commandPadding = 14;

    const raw = serializeMenuConfig(config);
    const restored = parseMenuConfig(raw);
    assert.equal(restored.alignment, 'center');
    assert.equal(restored.iconAlignment, 'right');
    assert.equal(restored.newTextAlignment, 'left');
    assert.equal(restored.newText, 'NOVO');
    assert.equal(restored.commandPadding, 14);
    assert.equal(restored.commands.length, config.commands.length);

    // Malformed JSON safely falls back to defaults
    const fallback = parseMenuConfig('{corrupt_json');
    assert.equal(fallback.alignment, 'left');
    assert.ok(fallback.commands.length >= 10);
  });
});
