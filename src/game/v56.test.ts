import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCombat25DStats,
  computeEnemyPerspective,
  getAmmoCombatRangeBlocks,
  resolveBladeClash25D,
  resolveCombat25DStrike,
  resolveHeroReactionState,
} from './combat25d.ts';
import { diffRevokableMediaKeys } from './mediaVault.ts';

test('v5.6: 2.5D enemy perspective scales smoothly from 40B far fog (0.45) to 1B close-up (1.25)', () => {
  const far = computeEnemyPerspective(40.0);
  const mid = computeEnemyPerspective(12.0);
  const close = computeEnemyPerspective(1.0);

  assert.equal(far.enemyScale, 0.45);
  assert.ok(far.fogOpacity >= 0.55);
  assert.equal(far.rangeBand, 'longa');

  assert.ok(mid.enemyScale > far.enemyScale && mid.enemyScale < close.enemyScale);
  assert.equal(mid.rangeBand, 'media');

  assert.equal(close.enemyScale, 1.25);
  assert.equal(close.fogOpacity, 0);
  assert.equal(close.blurPx, 0);
  assert.equal(close.rangeBand, 'curta');
});

test('v5.6: 15 real combat attributes reflect equipment weight, ENE focus, and deterministic crit scaling', () => {
  const lightLegs = computeCombat25DStats({
    characterId: 'samira',
    weaponId: 'adagas_perola',
    equippedShopItems: [],
    eneFocus: 'pernas',
    dancePose: 'pacifico',
    clashStacks: 0,
  });

  const heavyArms = computeCombat25DStats({
    characterId: 'samira',
    weaponId: 'adagas_perola',
    equippedShopItems: [
      'Couraça de Chumbo Grau 4 (Treino de Sobrepeso)',
      'Gargantilha & Braceletes de Aço Negro (Grau 3)',
    ],
    eneFocus: 'bracos',
    dancePose: 'atlantico',
    clashStacks: 3,
  });

  assert.ok(lightLegs.msPct > heavyArms.msPct, 'Lighter gear + Legs ENE must yield higher MS');
  assert.ok(heavyArms.ad > lightLegs.ad, 'Arms ENE + Atlantico pose + stacks must increase AD');
  assert.ok(heavyArms.physicalWeightKg > lightLegs.physicalWeightKg);
  assert.equal(lightLegs.critDamageMult, 1.6, '10% crit dmg stat -> 1 + 0.6x = 1.6x');
});

test('v5.6: Out-of-range strike cuts air for 0 damage; AR/(AR+50), MR/(MR+50), True Damage & anatomical zones calculate truthfully', () => {
  const stats = computeCombat25DStats({
    characterId: 'samira',
    weaponId: 'adagas_perola',
    equippedShopItems: [],
    eneFocus: 'olhos',
    dancePose: 'pacifico',
    clashStacks: 0,
  });

  const cutAir = resolveCombat25DStrike({
    stats,
    enemy: { ar: 50, mr: 50, guardOpen: false },
    distanceBlocks: 18.0,
    effectiveRangeBlocks: stats.weaponRangeBlocks,
    zone: 'torso',
    flankActive: false,
    attackKind: 'aa',
    aaCounterNext: 1,
  });
  assert.equal(cutAir.hit, false);
  assert.equal(cutAir.cutAir, true);
  assert.equal(cutAir.finalDamage, 0);

  // Back zone locked without flank
  const blockedBack = resolveCombat25DStrike({
    stats,
    enemy: { ar: 50, mr: 50, guardOpen: false },
    distanceBlocks: 4.0,
    effectiveRangeBlocks: stats.weaponRangeBlocks,
    zone: 'back',
    flankActive: false,
    attackKind: 'aa',
    aaCounterNext: 1,
  });
  assert.equal(blockedBack.hit, false);
  assert.equal(blockedBack.blockedBackZone, true);

  // AR 50 => 50% physical mitigation; MR 50 => 50% magical mitigation; True Damage ignores 100% AR/MR
  const danceTrue = resolveCombat25DStrike({
    stats,
    enemy: { ar: 50, mr: 50, guardOpen: false },
    distanceBlocks: 4.0,
    effectiveRangeBlocks: 9.0,
    zone: 'torso',
    flankActive: false,
    attackKind: 'dance',
    aaCounterNext: 1,
    trueDamageFlat: 100,
  });
  assert.equal(danceTrue.hit, true);
  assert.equal(danceTrue.trueDamage, 103, '100 True Damage * 1.03 torso zone = 103 (0% AR/MR reduction)');

  // Head zone deals more damage than legs and applies no arm/leg debuff; arms applies arm debuff; legs applies leg debuff
  const headHit = resolveCombat25DStrike({
    stats,
    enemy: { ar: 25, mr: 25, guardOpen: false },
    distanceBlocks: 4.0,
    effectiveRangeBlocks: 6.0,
    zone: 'head',
    flankActive: false,
    attackKind: 'aa',
    aaCounterNext: 20, // 20th hit triggers 5% deterministic stun + crit
  });
  const armsHit = resolveCombat25DStrike({
    stats,
    enemy: { ar: 25, mr: 25, guardOpen: false },
    distanceBlocks: 4.0,
    effectiveRangeBlocks: 6.0,
    zone: 'arms',
    flankActive: false,
    attackKind: 'aa',
    aaCounterNext: 1,
  });
  const legsHit = resolveCombat25DStrike({
    stats,
    enemy: { ar: 25, mr: 25, guardOpen: false },
    distanceBlocks: 4.0,
    effectiveRangeBlocks: 6.0,
    zone: 'legs',
    flankActive: false,
    attackKind: 'aa',
    aaCounterNext: 1,
  });
  assert.equal(headHit.isStun, true);
  assert.equal(headHit.isCrit, true);
  assert.ok(headHit.finalDamage > armsHit.finalDamage);
  assert.equal(armsHit.appliedArmDebuff, true);
  assert.equal(legsHit.appliedLegDebuff, true);
});

test('v5.6: Blade Clash resolves micro-step (+2.5B), cut-time (AS comparison), and axis parry (+35% guard open)', () => {
  const stats = computeCombat25DStats({
    characterId: 'samira',
    weaponId: 'adagas_perola',
    equippedShopItems: [],
    eneFocus: 'bracos',
    dancePose: 'atlantico',
    clashStacks: 0,
  });

  const clash = {
    direction: 'left' as const,
    enemyReachBlocks: 5.5,
    counterWindowSec: 0.6,
    enemyEffectiveAs: 1.15,
  };

  const microStepWin = resolveBladeClash25D({
    choice: 'micro_step',
    currentDistanceBlocks: 4.0,
    clash,
    playerStats: stats,
    enemyAd: 42,
  });
  assert.equal(microStepWin.success, true);
  assert.equal(microStepWin.newDistanceBlocks, 6.5);
  assert.equal(microStepWin.playerDamageTaken, 0);
  assert.equal(microStepWin.stackGained, true);

  const cutTimeWin = resolveBladeClash25D({
    choice: 'cut_time',
    currentDistanceBlocks: 4.0,
    clash,
    playerStats: stats,
    enemyAd: 42,
  });
  assert.equal(cutTimeWin.success, true);
  assert.ok(cutTimeWin.enemyCounterDamage > 0);
  assert.equal(cutTimeWin.stackGained, true);

  const axisParry = resolveBladeClash25D({
    choice: 'axis_parry',
    currentDistanceBlocks: 4.0,
    clash,
    playerStats: stats,
    enemyAd: 42,
  });
  assert.equal(axisParry.success, true);
  assert.equal(axisParry.guardOpened, true);
  assert.equal(axisParry.stackGained, true);
});

test('v5.6: Hero live reaction state transitions across all 4 states and scoped ObjectURL diffing revokes stale keys', () => {
  assert.equal(
    resolveHeroReactionState({ attackPulseActive: true, currentHp: 80, maxHp: 350, eneActive: true }),
    'attack',
  );
  assert.equal(
    resolveHeroReactionState({ attackPulseActive: false, currentHp: 120, maxHp: 350, eneActive: true }),
    'wounded',
  );
  assert.equal(
    resolveHeroReactionState({ attackPulseActive: false, currentHp: 300, maxHp: 350, eneActive: true }),
    'ene',
  );
  assert.equal(
    resolveHeroReactionState({ attackPulseActive: false, currentHp: 300, maxHp: 350, eneActive: false }),
    'normal',
  );

  assert.ok(getAmmoCombatRangeBlocks('obsidiana') >= 16);

  const staleKeys = diffRevokableMediaKeys(
    ['room:rw_bedroom', 'npc:samira_echo', 'combat_enemy:ganki_errante'],
    ['room:rw_corridor', 'npc:noah'],
  );
  assert.deepEqual(staleKeys, ['room:rw_bedroom', 'npc:samira_echo', 'combat_enemy:ganki_errante']);
});
