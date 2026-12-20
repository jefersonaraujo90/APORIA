import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDoubleSpiralLaw,
  ARCANE_MAGICS_V58,
  ARCHIVED_DRAFTS_10,
  ARMOR_GRADES_V58,
  DOUBLE_SPIRAL_QUALITIES,
  RANKED_ITEMS_V58,
  RANKED_WEAPONS_V58,
  SHOP_CATEGORIES,
  WEAPONS_LIST,
} from '../data/widDatabase';
import {
  computeEnePhysiologyEffects,
  DEFAULT_ENE_PHYSIOLOGY_STATE,
  ENE_PHYSIOLOGY_MODES,
  FINGER_NERVES,
  HAND_SIGNS,
  LIGHT_CONDUCTORS,
} from './enePhysiology';
import { computeEquipmentLoad, SHOP_EQUIPMENT_TABLE } from './mechanicsV52';
import { computeCombat25DStats } from './combat25d';

describe('v5.8 — Nova Fisiologia Anatômica da ENE (6 Modos Reais & Condutores)', () => {
  it('registers all 4 body modes, 4 hand signs, 5 finger nerve triggers, and 6 conductors', () => {
    assert.equal(ENE_PHYSIOLOGY_MODES.length, 4);
    assert.equal(HAND_SIGNS.length, 4);
    assert.equal(FINGER_NERVES.length, 5);
    assert.equal(LIGHT_CONDUCTORS.length, 6);
  });

  it('Mode 1 (Músculos) increases AD and AR at the cost of rapid ENE drain', () => {
    const res = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'musculos',
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    assert.ok(res.adMult > 1.2, 'Muscles ENE should boost AD impact');
    assert.ok(res.arBonus >= 20, 'Muscles ENE should grant physical armor');
    assert.ok(res.eneDrainMult >= 2.0, 'Muscles ENE must rapidly drain ENE');
    assert.ok(res.warning && res.warning.includes('Dreno'));
  });

  it('Mode 2 (Pele) grants direct cut/bleed resistance without draining heavily', () => {
    const res = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'pele',
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    assert.ok(res.bleedResistPct >= 40);
    assert.ok(res.arBonus >= 15);
    assert.ok(res.eneDrainMult < 1.3);
  });

  it('Mode 3 (Pelos e Cabelos) grants low drain and biological bonus for dense hair/fur', () => {
    const base = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'pelos_cabelos',
      denseHairOrFurBonus: false,
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    const furry = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'pelos_cabelos',
      denseHairOrFurBonus: true,
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    assert.ok(base.eneDrainMult < 0.8);
    assert.ok(furry.arBonus > base.arBonus);
    assert.ok(furry.mrBonus > base.mrBonus);
  });

  it('Mode 4 (Paradoxo do Cérebro) stays blocked under 100% relaxation and unlocks at 100%', () => {
    const blocked = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'cerebro',
      relaxationPct: 95,
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    assert.equal(blocked.brainUnlocked, false);
    assert.equal(blocked.apMult, 1.0);
    assert.ok(blocked.warning && blocked.warning.includes('100%'));

    const unlocked = computeEnePhysiologyEffects({
      ...DEFAULT_ENE_PHYSIOLOGY_STATE,
      mode: 'cerebro',
      relaxationPct: 100,
      handSign: 'livre',
      activeFingers: [],
      conductor: 'nenhum',
    });
    assert.equal(unlocked.brainUnlocked, true);
    assert.ok(unlocked.apMult >= 1.35);
    assert.ok(unlocked.critBonusPct >= 20);
    assert.ok(unlocked.arBonus < 0, 'Total muscle relaxation leaves physical guard open');
  });

  it('Mode 5 & 6: Hand signs, 5 finger nerve triggers, and Light Conductors boost transfer/AP while heavy gauntlets penalize', () => {
    const light = computeEnePhysiologyEffects({
      mode: 'pele',
      relaxationPct: 50,
      handSign: 'sinais_cruzados',
      activeFingers: ['polegar', 'indicador', 'medio', 'anelar', 'minimo'],
      conductor: 'conjunto_condutor',
      denseHairOrFurBonus: false,
    });
    const heavyGauntlet = computeEnePhysiologyEffects({
      mode: 'pele',
      relaxationPct: 50,
      handSign: 'sinais_cruzados',
      activeFingers: ['polegar', 'indicador', 'medio', 'anelar', 'minimo'],
      conductor: 'manopla_grossa',
      denseHairOrFurBonus: false,
    });
    assert.ok(light.eneTransferSpeedPct >= 200);
    assert.equal(light.activeFingerCount, 5);
    assert.ok(light.apMult > heavyGauntlet.apMult);
    assert.ok(light.eneTransferSpeedPct > heavyGauntlet.eneTransferSpeedPct);
    assert.ok(heavyGauntlet.warning && heavyGauntlet.warning.includes('Manoplas grossas'));
  });
});

describe('v5.8 — Catálogo Completo Rankeado & Lei da Espiral Dupla', () => {
  it('enforces the Double Spiral Law (100% Original / 10% 1ª Réplica / 0% 2ª Réplica)', () => {
    assert.equal(DOUBLE_SPIRAL_QUALITIES.length, 3);
    assert.equal(applyDoubleSpiralLaw(50, 'original'), 50);
    assert.equal(applyDoubleSpiralLaw(50, 'replica_1'), 5);
    assert.equal(applyDoubleSpiralLaw(50, 'replica_2'), 0);
  });

  it('orders all 39 weapons vertically from 39º (basic) down to 1º (apex) with all 11 Chains', () => {
    assert.equal(RANKED_WEAPONS_V58.length, 39);
    assert.equal(WEAPONS_LIST.length, 39);
    for (let i = 0; i < RANKED_WEAPONS_V58.length; i++) {
      assert.equal(RANKED_WEAPONS_V58[i].rank, 39 - i);
    }
    assert.ok(RANKED_WEAPONS_V58[0].name.includes('Machado Pesado de Martinus'));
    assert.ok(RANKED_WEAPONS_V58[38].name.includes('Manopla da Alma'));

    const chains = RANKED_WEAPONS_V58.filter((w) => w.chainRank !== undefined);
    assert.equal(chains.length, 11);
    const chainRanks = chains.map((c) => c.chainRank).sort((a, b) => (a ?? 0) - (b ?? 0));
    assert.deepEqual(chainRanks, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('orders all 18 Arcane Magics (18º to 1º), 12 Ranked Items, 10 Archived Drafts, and 6 Armor Grades', () => {
    assert.equal(ARCANE_MAGICS_V58.length, 18);
    for (let i = 0; i < ARCANE_MAGICS_V58.length; i++) {
      assert.equal(ARCANE_MAGICS_V58[i].rank, 18 - i);
    }
    assert.ok(ARCANE_MAGICS_V58[0].name.includes('Saque Relâmpago'));
    assert.ok(ARCANE_MAGICS_V58[17].name.includes('616 Personalidades'));

    assert.equal(RANKED_ITEMS_V58.length, 12);
    assert.ok(RANKED_ITEMS_V58[0].name.includes('Anel do Pato'));
    assert.ok(RANKED_ITEMS_V58[11].name.includes('Travesseiro Original de Hadrya'));
    const hadryaReplica = RANKED_ITEMS_V58.find((i) => i.id === 'replica_calcinha_hadrya');
    assert.equal(hadryaReplica?.spiralQuality, 'replica_1');

    assert.equal(ARCHIVED_DRAFTS_10.length, 10);

    assert.equal(ARMOR_GRADES_V58.length, 6);
    assert.equal(ARMOR_GRADES_V58[3].weightKg, 95); // Chumbo Grau 4
    assert.equal(ARMOR_GRADES_V58[4].weightKg, 0); // Mithril Grau 5
    assert.equal(ARMOR_GRADES_V58[5].weightKg, 140); // Ossos de Metal Grau 6
  });

  it('wires all v5.8 weapons, armors, and ENE physiology into real combat math (zero decorative stats)', () => {
    const leadArmorName = ARMOR_GRADES_V58[3].name;
    const mithrilArmorName = ARMOR_GRADES_V58[4].name;
    assert.ok(SHOP_EQUIPMENT_TABLE[leadArmorName]);
    assert.ok(SHOP_EQUIPMENT_TABLE[mithrilArmorName]);

    const leadLoad = computeEquipmentLoad('faixas_lutador', [leadArmorName], 72);
    const mithrilLoad = computeEquipmentLoad('faixas_lutador', [mithrilArmorName], 72);
    assert.equal(leadLoad.loadLabel, 'Sobrepeso');
    assert.ok(mithrilLoad.msMultiplier > leadLoad.msMultiplier);

    const origStats = computeCombat25DStats({
      characterId: 'samira',
      weaponId: 'espada_fuso',
      equippedShopItems: [],
      eneFocus: 'bracos',
      dancePose: 'atlantico',
      clashStacks: 0,
      spiralQuality: 'original',
      enePhysiology: {
        ...DEFAULT_ENE_PHYSIOLOGY_STATE,
        mode: 'cerebro',
        relaxationPct: 100,
      },
    });
    const replica2Stats = computeCombat25DStats({
      characterId: 'samira',
      weaponId: 'espada_fuso',
      equippedShopItems: [],
      eneFocus: 'bracos',
      dancePose: 'atlantico',
      clashStacks: 0,
      spiralQuality: 'replica_2',
      enePhysiology: {
        ...DEFAULT_ENE_PHYSIOLOGY_STATE,
        mode: 'musculos',
      },
    });

    assert.ok(origStats.ap > replica2Stats.ap, 'Brain 100% + Original must beat Replica 2 in AP');
    assert.ok(replica2Stats.eneCostMult > origStats.eneCostMult, 'Muscle ENE drains more ENE');
    assert.equal(SHOP_CATEGORIES.find((c) => c.id === 'armas')?.items.length, 39);
    const arcaneShopItems = SHOP_CATEGORIES.find((c) => c.id === 'habilidades')?.items ?? [];
    assert.ok(arcaneShopItems.length >= 18);
  });
});
