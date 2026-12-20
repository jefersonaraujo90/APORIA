import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALCYONE_CANONICAL_BASE,
  blocksToUnits,
  computeAlcyoneHit,
  computeAlcyoneStats,
  computeTtkMetrics,
  DEFAULT_SANDBOX_CONFIG,
  resolveAnatomicalZone,
  unitsToBlocks,
} from './alcyoneKit';

test('Block Scale helpers convert cleanly between Blocks and World Units (1 Bloco = 2.0u)', () => {
  assert.equal(blocksToUnits(8.5), 17.0);
  assert.equal(blocksToUnits(13.0), 26.0);
  assert.equal(blocksToUnits(15.0), 30.0);
  assert.equal(blocksToUnits(40.0), 80.0);
  assert.equal(unitsToBlocks(30.0), 15.0);
});

test('Alcyone base 15 attributes and [R] Manto da Condenação transformation math (+170kg -> +340 HP, AR +20/+20%, MR +45/+22%, Range 8-13B)', () => {
  const base = computeAlcyoneStats(DEFAULT_SANDBOX_CONFIG, false, 0, 0, false);
  assert.equal(base.maxHp, 340);
  assert.equal(base.maxEne, 1050);
  assert.equal(base.effectiveAd, 23);
  assert.equal(base.effectiveAp, 10);
  assert.equal(base.msPct, 100);
  assert.equal(base.asTotal, 1.0);
  assert.equal(base.ar, 13);
  assert.equal(base.mr, 11);
  assert.equal(base.weightKg, 210);
  assert.equal(base.rangeMinBlocks, 6.5);
  assert.equal(base.rangeMaxBlocks, 8.5);
  assert.equal(base.vampirismPct, 7);

  const tr = computeAlcyoneStats(DEFAULT_SANDBOX_CONFIG, true, 4, 1.0, true);
  assert.equal(tr.weightKg, 380); // 210 + 170 kg
  assert.equal(tr.maxHp, 680); // 340 + 340 HP exact (+20 HP / 10 kg)
  assert.equal(tr.ar, Math.round((13 + 20) * 1.2)); // 40
  assert.equal(tr.mr, Math.round((11 + 45) * 1.22)); // 68
  assert.equal(tr.rangeMinBlocks, 8.0);
  assert.equal(tr.rangeMaxBlocks, 13.0);
  assert.equal(tr.asBonusPct, 16);
  assert.equal(tr.asTotal, 1.16);
  // Blood trail max MS (+20%) converts 1% MS = +2% AD -> +40% AD while moving!
  assert.equal(tr.msBonusPct, 20);
  assert.equal(tr.msAdBonusPct, 40);
  assert.equal(tr.effectiveAd, Number((ALCYONE_CANONICAL_BASE.ad * 1.4).toFixed(1)));
});

test('Anatomical priority matches 0% Head, 45% Torso, 30% Back, 15% Legs, 10% Arms and honors manual override', () => {
  assert.equal(resolveAnatomicalZone('auto', 0.1).id, 'torso');
  assert.equal(resolveAnatomicalZone('auto', 0.55).id, 'back');
  assert.equal(resolveAnatomicalZone('auto', 0.82).id, 'legs');
  assert.equal(resolveAnatomicalZone('auto', 0.95).id, 'arms');
  const head = resolveAnatomicalZone('head', 0.1);
  assert.equal(head.id, 'head');
  assert.equal(head.adBonusPct, 22);
  assert.equal(head.stunChancePct, 5);
});

test('Alcyone AA Vampirism (7%), Q Presas na Jugular (18+75%AD + 25+90%AP + 24% Missing HP heal), E Backstab & Tr. AP Crit conversion', () => {
  const base = computeAlcyoneStats(DEFAULT_SANDBOX_CONFIG, false, 2, 0, false);

  // AA with 7% vampirism
  const aaHit = computeAlcyoneHit('aa', base, 25, 20, 'torso', 0, 200);
  assert.equal(aaHit.damageType, 'AD');
  assert.ok(aaHit.finalDamage > 0);
  assert.ok(aaHit.healAmount >= 1);

  // Q Presas na Jugular heals 24% of missing HP (340 - 140 = 200 missing -> +48 HP!)
  const qHit = computeAlcyoneHit('q', base, 0, 0, 'torso', 0, 140);
  assert.equal(qHit.damageType, 'MIXED');
  assert.equal(qHit.healAmount, 48);
  const expectedRawQ = (18 + 23 * 0.75) * 1.03 + (25 + 10 * 0.9);
  assert.equal(qHit.finalDamage, Math.round(expectedRawQ));

  // E Backstab defaults to Costas (+2% AD)
  const eBack = computeAlcyoneHit('e_backstab', base, 0, 0, 'auto', 0.05, 340);
  assert.equal(eBack.zone.id, 'back');

  // Transformation [R] converts ALL damage to AP Critical!
  const tr = computeAlcyoneStats(DEFAULT_SANDBOX_CONFIG, true, 0, 0, false);
  const trAa = computeAlcyoneHit('aa', tr, 25, 20, 'head', 0, 680);
  assert.equal(trAa.damageType, 'AP_CRIT');
  assert.equal(trAa.stunTriggered, true);
  assert.ok(trAa.finalDamage > aaHit.finalDamage);
});

test('TTK and DPS calculator computes accurate DPS and remaining kill time', () => {
  const m = computeTtkMetrics(300, 3.0, 900);
  assert.equal(m.dps, 100.0);
  assert.equal(m.estimatedSecToKill, 9.0);
  assert.equal(computeTtkMetrics(0, 0, 1200).estimatedSecToKill, null);
});
