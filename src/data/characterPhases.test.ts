import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPhaseStatsOverlay,
  getCharacterDossierProfile,
  stepCharacterPhaseIndex,
} from './characterPhases';
import { ROSTER_DB, ROSTER_LIST } from './widDatabase';
import { computeCombat25DStats } from '../game/combat25d';

test('Every roster character has a complete dossier profile with phases, bonds, symbolisms, combatRating, and 100% zonePriorities', () => {
  assert.equal(ROSTER_LIST.length, 17);
  for (const c of ROSTER_LIST) {
    const profile = getCharacterDossierProfile(c);
    assert.equal(profile.characterId, c.id);
    assert.ok(profile.combatRating.length > 5, `${c.id} must have canonical combatRating`);
    const zoneSum = Object.values(profile.zonePriorities).reduce((acc, v) => acc + v, 0);
    assert.equal(zoneSum, 100, `${c.id} zonePriorities must sum to 100`);
    assert.ok(profile.phases.length >= 1, `${c.id} must have >=1 phase`);
    assert.ok(profile.bonds.length >= 1, `${c.id} must have >=1 bond`);
    assert.ok(profile.symbolisms.length >= 1, `${c.id} must have >=1 symbolism`);
    for (const phase of profile.phases) {
      assert.notEqual(
        phase.anatomicalState.trim(),
        phase.enePhysiologySummary.trim(),
        `${c.id}/${phase.id} anatomicalState must not repeat enePhysiologySummary`,
      );
      assert.doesNotMatch(
        phase.anatomicalState,
        /ENE Fisiológica|5 Dedos Nervosos/i,
        `${c.id}/${phase.id} anatomicalState must describe body integrity only`,
      );
    }
    for (const bond of profile.bonds) {
      if (bond.targetCharId !== null) {
        assert.ok(
          ROSTER_DB[bond.targetCharId],
          `Bond target ${bond.targetCharId} on ${c.id} must exist in ROSTER_DB`,
        );
      }
    }
  }
});

test('Pérola Perona has exact canonical 3 phases, 5 hidden outfit symbolisms, and 3 bonds', () => {
  const perola = ROSTER_DB.perola;
  assert.ok(perola);
  const profile = getCharacterDossierProfile(perola);
  assert.equal(profile.phases.length, 3);

  const [l2, l3, l4] = profile.phases;
  // Fase 1: Livro 2
  assert.equal(l2.bookTag, 'LIVRO 2');
  assert.equal(l2.age, '17 anos');
  assert.equal(l2.height, '1,55 m');
  assert.equal(l2.weaponRangeBlocks, 4.5);
  assert.equal(l2.tier, 'Classe B+');
  assert.match(l2.enePhysiologySummary, /5 Dedos Nervosos/i);

  // Fase 2: Livro 3
  assert.equal(l3.bookTag, 'LIVRO 3');
  assert.equal(l3.age, '19 anos');
  assert.equal(l3.height, '1,58 m');
  assert.equal(l3.weaponRangeBlocks, 6.0);
  assert.equal(l3.tier, 'Classe A');
  assert.match(l3.origin, /Academia Lacei/i);

  // Fase 3: Livro 4
  assert.equal(l4.bookTag, 'LIVRO 4');
  assert.equal(l4.age, '21 anos');
  assert.equal(l4.height, '1,59 m');
  assert.equal(l4.weaponRangeBlocks, 15.5);
  assert.equal(l4.tier, 'Classe S-');
  assert.match(l4.anatomicalState, /Braço esquerdo amputado/i);
  assert.match(l4.anatomicalState, /Martinus/i);
  assert.match(l4.canonicalFeat ?? '', /Palácio Real de Draktã/i);

  // 5 Hidden Outfit Symbolisms
  assert.equal(profile.symbolisms.length, 5);
  assert.match(profile.symbolisms[0].title, /Foreshadowing/i);
  assert.match(profile.symbolisms[1].title, /Luto Triplo/i);
  assert.match(profile.symbolisms[2].title, /Contradição Psicológica/i);
  assert.match(profile.symbolisms[3].title, /Ostra Negra/i);
  assert.match(profile.symbolisms[4].title, /Botas com Lâminas de Chumbo/i);

  // Clickable Bond Network: Martinus, Hélio, Krakena
  const bondLabels = profile.bonds.map((b) => b.label);
  assert.deepEqual(bondLabels, ['Martinus', 'Hélio', 'Krakena']);
  assert.equal(profile.bonds[0].targetCharId, 'martinus');
  assert.equal(profile.bonds[1].targetCharId, 'helio');
  assert.equal(profile.bonds[2].targetCharId, null);
});

test('Horizontal phase stepping wraps cleanly in both directions', () => {
  assert.equal(stepCharacterPhaseIndex(0, 3, 1), 1);
  assert.equal(stepCharacterPhaseIndex(2, 3, 1), 0);
  assert.equal(stepCharacterPhaseIndex(0, 3, -1), 2);
  assert.equal(stepCharacterPhaseIndex(0, 1, 1), 0);
});

test('Law 1: switching Pérola from Livro 2 to Livro 4 recalculates real combat stats and range in Blocks', () => {
  const perola = ROSTER_DB.perola;
  const profile = getCharacterDossierProfile(perola);
  const base = computeCombat25DStats({
    characterId: 'perola',
    weaponId: 'adagas_perola',
    equippedShopItems: [],
    eneFocus: 'olhos',
    dancePose: 'pacifico',
    clashStacks: 0,
  });

  const statsL2 = applyPhaseStatsOverlay(base, perola, profile.phases[0]);
  const statsL4 = applyPhaseStatsOverlay(base, perola, profile.phases[2]);

  assert.equal(statsL2.weaponRangeBlocks, 4.5);
  assert.equal(statsL4.weaponRangeBlocks, 15.5);
  assert.ok(statsL4.ad > statsL2.ad, 'Livro 4 AD should exceed Livro 2 AD');
  assert.ok(statsL4.ap > statsL2.ap, 'Livro 4 AP should exceed Livro 2 AP');
  assert.ok(statsL4.maxHp > statsL2.maxHp, 'Livro 4 maxHp should exceed Livro 2 maxHp');
  assert.ok(statsL4.maxEne > statsL2.maxEne, 'Livro 4 maxEne should exceed Livro 2 maxEne');
});

test('Samira and Gabriela canonical dossiers separate ENE physiology from body integrity and purge banned lore terms', () => {
  const samira = ROSTER_DB.samira;
  const profile = getCharacterDossierProfile(samira);
  const mainPhase = profile.phases[profile.defaultPhaseIndex];

  assert.match(mainPhase.origin, /Sunavesta/i);
  assert.match(mainPhase.origin, /Reino de Yavanna/i);
  assert.equal(mainPhase.affiliation, 'Rãs Negras (Cavaleira de Yavanna)');
  assert.equal(mainPhase.anatomicalState, 'Corpo Íntegro (Sem amputações)');
  assert.match(mainPhase.enePhysiologySummary, /Músculos.*Pele.*5 Dedos Nervosos.*A Dança/i);
  assert.equal(mainPhase.combatRating, '6.5 / 10 • Lutadora AD de Média Distância');

  const gabriela = ROSTER_DB.gabriela;
  assert.ok(gabriela);
  const gProfile = getCharacterDossierProfile(gabriela);
  assert.match(gProfile.phases[0].affiliation, /Horseman Figueiredo/i);
  assert.match(gProfile.phases[0].role, /Corpo a Corpo/i);

  for (const c of ROSTER_LIST) {
    const p = getCharacterDossierProfile(c);
    for (const phase of p.phases) {
      const joined = `${phase.origin} ${phase.affiliation} ${phase.anatomicalState} ${phase.enePhysiologySummary} ${phase.lore}`;
      assert.doesNotMatch(joined, /Reino do Sol Poente|Sol Poente/i);
      assert.doesNotMatch(joined, /Drakória/i);
      assert.doesNotMatch(joined, /Garratlantis/i);
      assert.doesNotMatch(joined, /Traço Futhark|Futhark|3 Verbos/i);
    }
  }
});

