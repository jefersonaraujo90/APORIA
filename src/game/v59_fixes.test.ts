import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addForgeMaterials,
  canCraftAmmoRecipe,
  computeEquipmentLoad,
  computeOccultistClassProfile,
  consumeForgeMaterialsForRecipe,
  FORGE_AMMO_COSTS,
  FORGE_SUPPLY_PACKS,
  getCharacterCarryLimits,
  INITIAL_CLASS_XP,
  INITIAL_FORGE_MATERIALS,
  parseSavePayload,
  serializeSavePayload,
  WORLD_TELEPORT_LANDMARKS,
} from './mechanicsV52';
import {
  compareWeaponsForCharacter,
  getEnemyForgeDrop,
  resolveEnemyTurnBleedTick,
} from './combat25d';
import { DEFAULT_SANDBOX_CONFIG } from './alcyoneKit';
import { DEFAULT_ENE_PHYSIOLOGY_STATE } from './enePhysiology';
import { uiAudio } from './uiAudio';

test('Bug 1: Standalone UI audio toggles mute cleanly without 3D engine or DOM AudioContext', () => {
  uiAudio.setMuted(false);
  assert.equal(uiAudio.isMuted(), false);
  assert.equal(uiAudio.toggleMute(), true);
  assert.equal(uiAudio.isMuted(), true);
  assert.doesNotThrow(() => uiAudio.play('slide'));
  assert.equal(uiAudio.toggleMute(), false);
  assert.doesNotThrow(() => uiAudio.play('confirm'));
});

test('Bug 2: Forge ammo crafting enforces real material costs and blocks free crafting at 0 materials', () => {
  const empty = { lascaFerro: 0, chumbo: 0, polvora: 0 };
  const blocked = canCraftAmmoRecipe('negra', empty);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.missingSummary.includes('Ferro'));
  assert.equal(consumeForgeMaterialsForRecipe('negra', empty), null);

  const exactCost = FORGE_AMMO_COSTS.obsidiana;
  const afterCraft = consumeForgeMaterialsForRecipe('obsidiana', { ...exactCost });
  assert.deepEqual(afterCraft, { lascaFerro: 0, chumbo: 0, polvora: 0 });

  // Merchant supply packs & 2.5D enemy drops restore forge materials cleanly
  const pack = FORGE_SUPPLY_PACKS['Kit Completo do Armeiro (Forja +4 Ferro / +4 Chumbo / +4 Pólvora)'];
  assert.ok(pack);
  const restocked = addForgeMaterials(empty, pack);
  assert.deepEqual(restocked, { lascaFerro: 4, chumbo: 4, polvora: 4 });
  assert.equal(canCraftAmmoRecipe('negra', restocked).ok, true);

  const bossDrop = getEnemyForgeDrop('chefe_gehenna');
  assert.ok(bossDrop.lascaFerro >= 3 && bossDrop.chumbo >= 2 && bossDrop.polvora >= 2);
});

test('Bug 3: Extended permanent save round-trips activeCharId, enePhysiology, eneZone, and spiralQuality while staying backward compatible', () => {
  const fullPayload = {
    version: 52 as const,
    savedAtIso: '2026-12-11T03:00:00.000Z',
    gold: 880,
    weaponId: 'corrente_samira',
    ownedShopItems: [],
    equippedShopItems: [],
    activeAmmo: 'purpura' as const,
    ammoStock: { azul: 2, branca: 2, carmesim: 2, purpura: 6, negra: 1, obsidiana: 4 },
    forgeMaterials: { ...INITIAL_FORGE_MATERIALS },
    classXp: { ...INITIAL_CLASS_XP, meleeXp: 40, anatomyXp: 30 },
    atmosphere: 'violet_night' as const,
    playerPos: { x: WORLD_TELEPORT_LANDMARKS.bridge.x, z: WORLD_TELEPORT_LANDMARKS.bridge.z },
    sandbox: { ...DEFAULT_SANDBOX_CONFIG },
    placedProps: [],
    activeCharId: 'perola',
    playableHero: 'samira' as const,
    spiralQuality: 'replica_1' as const,
    eneZone: 'MAOS' as const,
    enePhysiology: {
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'cerebro' as const,
      relaxationPct: 100,
      handSign: 'sinais_cruzados' as const,
      activeFingers: ['polegar', 'indicador', 'medio'] as Array<'polegar' | 'indicador' | 'medio'>,
      conductor: 'conjunto_condutor' as const,
      denseHairOrFurBonus: true,
    },
  };

  const restored = parseSavePayload(serializeSavePayload(fullPayload));
  assert.ok(restored !== null);
  assert.equal(restored.activeCharId, 'perola');
  assert.equal(restored.spiralQuality, 'replica_1');
  assert.equal(restored.eneZone, 'MAOS');
  assert.equal(restored.enePhysiology?.mode, 'cerebro');
  assert.equal(restored.enePhysiology?.relaxationPct, 100);
  assert.equal(restored.enePhysiology?.handSign, 'sinais_cruzados');
  assert.equal(restored.enePhysiology?.conductor, 'conjunto_condutor');
  assert.deepEqual(restored.enePhysiology?.activeFingers, ['polegar', 'indicador', 'medio']);

  // Legacy v52 payload without new fields must still parse safely with defaults
  const legacyJson = JSON.stringify({
    version: 52,
    savedAtIso: '2026-11-01T00:00:00.000Z',
    gold: 540,
    weaponId: 'adagas_perola',
    ownedShopItems: [],
    equippedShopItems: [],
    activeAmmo: 'obsidiana',
    ammoStock: { azul: 1, branca: 1, carmesim: 1, purpura: 1, negra: 1, obsidiana: 5 },
    forgeMaterials: INITIAL_FORGE_MATERIALS,
    classXp: INITIAL_CLASS_XP,
    atmosphere: 'day',
    playerPos: { x: 0, z: 72 },
    sandbox: DEFAULT_SANDBOX_CONFIG,
    placedProps: [],
  });
  const restoredLegacy = parseSavePayload(legacyJson);
  assert.ok(restoredLegacy !== null);
  assert.equal(restoredLegacy.activeCharId, 'samira');
  assert.equal(restoredLegacy.spiralQuality, 'original');
  assert.equal(restoredLegacy.eneZone, 'OLHOS');
  assert.equal(restoredLegacy.enePhysiology?.mode, DEFAULT_ENE_PHYSIOLOGY_STATE.mode);
});

test('Bug 4 & Enhancement: Character carry limits scale truthfully across roster and weapon comparator detects deltas and ENE overload', () => {
  const samiraLimits = getCharacterCarryLimits('samira');
  const alcyoneLimits = getCharacterCarryLimits('alcyone');
  const thorgarLimits = getCharacterCarryLimits('thorgar');

  assert.ok(alcyoneLimits.maxPhysicalWeightKg > samiraLimits.maxPhysicalWeightKg);
  assert.ok(thorgarLimits.maxPhysicalWeightKg > samiraLimits.maxPhysicalWeightKg);
  assert.ok(alcyoneLimits.maxEneWeightKg > samiraLimits.maxEneWeightKg);

  const loadSamira = computeEquipmentLoad(
    'adagas_perola',
    ['Couraça de Chumbo Grau 4 (Treino de Sobrepeso)'],
    samiraLimits.baseBodyWeightKg,
    samiraLimits.maxPhysicalWeightKg,
  );
  const loadAlcyone = computeEquipmentLoad(
    'adagas_perola',
    ['Couraça de Chumbo Grau 4 (Treino de Sobrepeso)'],
    alcyoneLimits.baseBodyWeightKg,
    alcyoneLimits.maxPhysicalWeightKg,
  );
  assert.ok(loadAlcyone.msMultiplier > loadSamira.msMultiplier, 'Stronger character carries heavy armor faster');

  const cmp = compareWeaponsForCharacter({
    characterId: 'samira',
    currentWeaponId: 'adagas_perola',
    candidateWeaponId: 'manopla_alma',
    equippedShopItems: [],
    spiralQuality: 'original',
  });
  assert.equal(cmp.isSameWeapon, false);
  assert.ok(cmp.deltaAd !== 0 || cmp.deltaAp !== 0);
  assert.equal(cmp.causesEneOverload, cmp.candidate.eneOverloaded);
});

test('Bug 5: Combat 2.5D Bleed tick detects lethal kill cleanly and halts enemy retaliation', () => {
  const nonLethal = resolveEnemyTurnBleedTick(200, 520, 3);
  assert.equal(nonLethal.killedByBleed, false);
  assert.equal(nonLethal.bleedDmg, 18);
  assert.equal(nonLethal.nextEnemyHp, 182);
  assert.equal(nonLethal.nextBleedTurns, 2);

  const lethal = resolveEnemyTurnBleedTick(12, 520, 2);
  assert.equal(lethal.killedByBleed, true);
  assert.equal(lethal.nextEnemyHp, 0);
  assert.equal(lethal.nextBleedTurns, 1);

  const noBleed = resolveEnemyTurnBleedTick(12, 520, 0);
  assert.equal(noBleed.killedByBleed, false);
  assert.equal(noBleed.bleedDmg, 0);
});

test('Enhancement: Occultist Mastery profile dynamically sums to 100% and reflects combat actions', () => {
  const tankHeavy = computeOccultistClassProfile({
    ...INITIAL_CLASS_XP,
    meleeXp: 20,
    tankXp: 90,
    anatomyXp: 10,
  });
  assert.equal(tankHeavy.damagePct + tankHeavy.tankPct + tankHeavy.anatomyPct, 100);
  assert.equal(tankHeavy.dominantTitle, 'Colosso de Sobrepeso');
});
