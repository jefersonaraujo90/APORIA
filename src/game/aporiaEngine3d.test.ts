import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_CHARACTER_HEIGHT_M,
  BASE_CHARACTER_HEIGHT_U,
  WORLD_UNITS_PER_BLOCK,
  classifyCharacterMaterialSlot,
  classifyExtendedSocketBone,
  createDefaultEngineProject,
  evaluateEnemyAwareness,
  heightMetersToWorldUnits,
  parseEngineProjectJson,
  resolve3DAnatomicalHit,
  serializeEngineProject,
  worldUnitsToBlocks,
  ENGINE_PLACEABLE_PROPS,
} from './aporiaEngine3d';
import {
  APORIA_CHARACTER_BASE_PRESETS,
  APORIA_GITHUB_OST_CATALOG,
  APORIA_GITHUB_WEAPONS_3D,
  APORIA_MONSTER_PRESETS,
} from '../data/aporiaGithubPack';
import { WEAPONS_V4 } from '../data/widDatabase';
import { PSX_3D_RANKED_WEAPONS } from '../data/psxAssets';
import { RANKED_WEAPONS_V58 } from '../data/widCatalogV58';

test('Law 4 height scaling: 1.91m equals exactly 4.3 world units and 1 block equals 2.1u', () => {
  assert.equal(heightMetersToWorldUnits(BASE_CHARACTER_HEIGHT_M), BASE_CHARACTER_HEIGHT_U);
  assert.equal(worldUnitsToBlocks(WORLD_UNITS_PER_BLOCK * 5), 5);
  assert.ok(heightMetersToWorldUnits(2.1) > BASE_CHARACTER_HEIGHT_U);
  assert.ok(heightMetersToWorldUnits(1.65) < BASE_CHARACTER_HEIGHT_U);
});

test('Law 1(a): out-of-range attack cuts the air and deals 0 damage', () => {
  const res = resolve3DAnatomicalHit({
    attackerX: 0,
    attackerZ: 20,
    targetX: 0,
    targetZ: 0,
    targetFacingYaw: 0,
    hitHeightRatio: 0.55,
    weaponRangeBlocks: 4.2, // 8.82u, target is 20u (~9.52 Blocks) away
    rawAd: 50,
    rawAp: 20,
    targetAr: 10,
    targetMr: 10,
    critChancePct: 100,
    critDamagePct: 100,
    attackCount: 1,
  });
  assert.equal(res.hit, false);
  assert.equal(res.outOfRange, true);
  assert.equal(res.totalDamage, 0);
  assert.ok(res.distanceBlocks > 4.2);
});

test('Law 1(b/c/d): headshot applies +22% AD, +12% AP, +5% base, 5% stun, real AR/MR mitigation & deterministic crit', () => {
  // Distance = 4.2u = 2.0 Blocks (in range of 11.5 Blocks)
  const headNonCrit = resolve3DAnatomicalHit({
    attackerX: 0,
    attackerZ: 4.2,
    targetX: 0,
    targetZ: 0,
    targetFacingYaw: Math.PI, // target facing +Z (towards attacker)
    hitHeightRatio: 0.9,
    weaponRangeBlocks: 11.5,
    rawAd: 100,
    rawAp: 100,
    rawTrue: 10,
    targetAr: 100, // 50% mitigation
    targetMr: 100, // 50% mitigation
    critChancePct: 10, // crit on attack 10
    critDamagePct: 10, // +0.6x -> 1.6x
    attackCount: 1,
    stunRoll: 0.02, // < 0.05 -> stunned!
  });

  assert.equal(headNonCrit.hit, true);
  assert.equal(headNonCrit.zone, 'head');
  assert.equal(headNonCrit.isCrit, false);
  assert.equal(headNonCrit.stunned, true);
  // AD: 100 * 1.22 * 0.5 * 1.05 = 64.05 -> 64
  // AP: 100 * 1.12 * 0.5 * 1.05 = 58.8 -> 59
  // True: 10 * 1.05 = 10.5 -> 11 (ignores AR & MR!)
  assert.equal(headNonCrit.physDamage, 64);
  assert.equal(headNonCrit.magicDamage, 59);
  assert.equal(headNonCrit.trueDamage, 11);

  // 10th attack triggers deterministic crit with +0.6x per 10% critDamagePct
  const headCrit = resolve3DAnatomicalHit({
    attackerX: 0,
    attackerZ: 4.2,
    targetX: 0,
    targetZ: 0,
    targetFacingYaw: Math.PI,
    hitHeightRatio: 0.9,
    weaponRangeBlocks: 11.5,
    rawAd: 100,
    rawAp: 0,
    targetAr: 0,
    targetMr: 0,
    critChancePct: 10,
    critDamagePct: 20, // +1.2x -> 2.2x
    attackCount: 10,
    stunRoll: 0.9,
  });
  assert.equal(headCrit.isCrit, true);
  assert.equal(headCrit.critMultiplier, 2.2);
  assert.equal(headCrit.stunned, false);
});

test('Law 1(b): attacking from behind target facing classifies as Costas (backstab)', () => {
  // Target at (0,0) facing -Z (yaw = 0). Attacker at (0, +4) is directly BEHIND target!
  const backHit = resolve3DAnatomicalHit({
    attackerX: 0,
    attackerZ: 4,
    targetX: 0,
    targetZ: 0,
    targetFacingYaw: 0,
    hitHeightRatio: 0.55,
    weaponRangeBlocks: 4.5,
    rawAd: 40,
    rawAp: 0,
    targetAr: 0,
    targetMr: 0,
    critChancePct: 0,
    critDamagePct: 0,
    attackCount: 1,
  });
  assert.equal(backHit.zone, 'back');
  assert.equal(backHit.isBackstab, true);
  assert.equal(backHit.zoneLabel, 'Costas');
});

test('Enemy awareness reacts to vision range and weapon noise in Blocks', () => {
  // Silent dagger far away -> patrol
  assert.equal(
    evaluateEnemyAwareness({
      enemyX: 0,
      enemyZ: 0,
      playerX: 0,
      playerZ: 25, // ~11.9 Blocks
      visionRangeBlocks: 8,
      noiseThresholdBlocks: 10,
      playerNoiseBlocks: 0,
      wasDamagedRecently: false,
    }),
    'patrol',
  );

  // Loud shotgun (+18 Blocks noise) at 11.9 Blocks -> combat!
  assert.equal(
    evaluateEnemyAwareness({
      enemyX: 0,
      enemyZ: 0,
      playerX: 0,
      playerZ: 25,
      visionRangeBlocks: 8,
      noiseThresholdBlocks: 10,
      playerNoiseBlocks: 18,
      wasDamagedRecently: false,
    }),
    'combat',
  );
});

test('Humanoid bone & material classifiers map Mixamo/Blender/VRM names accurately', () => {
  assert.equal(classifyExtendedSocketBone('mixamorig:Head'), 'head');
  assert.equal(classifyExtendedSocketBone('mixamorig:RightHand'), 'rightHand');
  assert.equal(classifyExtendedSocketBone('hand.L'), 'leftHand');
  assert.equal(classifyExtendedSocketBone('Spine2'), 'torso');
  assert.equal(classifyExtendedSocketBone('Spine1'), 'back');

  assert.equal(classifyCharacterMaterialSlot('Char_Skin_Body'), 'skin');
  assert.equal(classifyCharacterMaterialSlot('Mat_Iris_Eyes'), 'eyes');
  assert.equal(classifyCharacterMaterialSlot('Hair_Long_01'), 'hair');
  assert.equal(classifyCharacterMaterialSlot('Armor_Gold_Trim'), 'accent');
  assert.equal(classifyCharacterMaterialSlot('Cloak_Wool'), 'outfit');
});

test('Engine JSON serialization round-trip preserves custom props, lights, actors, recipes and rejects malformed payloads', () => {
  const proj = createDefaultEngineProject();
  proj.cameraPerspective = 'third_person';
  proj.customProps.push({
    id: 'p1',
    zoneId: 'floresta_yavanna',
    assetId: 'prop_medieval_timber',
    label: 'Casarão Teste',
    x: 10,
    y: 0,
    z: -8,
    rotY: 1.2,
    scale: 1.1,
    tintHex: '#ffffff',
    hasCollision: true,
  });
  proj.customLights.push({
    id: 'l1',
    zoneId: 'floresta_yavanna',
    label: 'Tocha da Trilha',
    x: 4,
    y: 3.5,
    z: 6,
    colorHex: '#ffb84d',
    intensity: 4,
    distance: 22,
    flicker: true,
  });

  const raw = serializeEngineProject(proj);
  const parsed = parseEngineProjectJson(raw);
  assert.ok(parsed);
  assert.equal(parsed.cameraPerspective, 'third_person');
  assert.equal(parsed.customProps.length, 1);
  assert.equal(parsed.customProps[0].label, 'Casarão Teste');
  assert.equal(parsed.customLights.length, 1);
  assert.equal(parsed.customLights[0].flicker, true);
  assert.ok(parsed.worldActors.length >= 4);

  assert.equal(parseEngineProjectJson('{"schemaVersion": 999}'), null);
  assert.equal(parseEngineProjectJson('not-valid-json'), null);
});

test('GitHub 3D Pack integrates characters, 7 animated monsters, 18 dungeon/industrial GLBs, 16 weapons, 8 OSTs & real SFX without regressing core catalogs', () => {
  assert.equal(APORIA_CHARACTER_BASE_PRESETS.length, 2);
  assert.equal(APORIA_MONSTER_PRESETS.length, 7);
  assert.equal(APORIA_GITHUB_WEAPONS_3D.length, 16);
  assert.equal(APORIA_GITHUB_OST_CATALOG.length, 8);

  // Law 3 non-regression: core catalogs stay exact
  assert.equal(PSX_3D_RANKED_WEAPONS.length, 5);
  assert.equal(RANKED_WEAPONS_V58.length, 39);

  // All 16 new GitHub weapons exist in WEAPONS_V4 with valid numeric combat stats
  for (const w of APORIA_GITHUB_WEAPONS_3D) {
    const entry = WEAPONS_V4[w.weaponId];
    assert.ok(entry, `Missing weapon ${w.weaponId} in WEAPONS_V4`);
    assert.ok(entry.fixed.length >= 3 && entry.bars.length >= 2);
    assert.ok(Number.isFinite(w.item.adBonus) && w.item.adBonus >= 0);
    assert.ok(Number.isFinite(w.item.rangeBlocks) && w.item.rangeBlocks > 0);
    assert.ok(w.item.weightKg > 0);
  }

  // Default Engine project pre-links Alcyone to knight.glb and Samira to simple-character-psx.glb
  const proj = createDefaultEngineProject();
  assert.equal(proj.characterRecipes.alcyone.modelSource, 'github');
  assert.match(proj.characterRecipes.alcyone.modelUrlOrKey, /knight\.glb$/);
  assert.equal(proj.characterRecipes.samira.modelSource, 'github');
  assert.match(proj.characterRecipes.samira.modelUrlOrKey, /simple-character-psx\.glb$/);

  // Default world actors use real animated GLB monsters across zones
  const monsterIds = new Set(APORIA_MONSTER_PRESETS.map((m) => m.id));
  const animatedActors = proj.worldActors.filter((a) => monsterIds.has(a.modelPresetId as never));
  assert.ok(animatedActors.length >= 6);

  // Modular dungeon GLBs are registered cleanly
  const glbProps = ENGINE_PLACEABLE_PROPS.filter((p) => p.assetKind === 'glb_dungeon');
  assert.ok(glbProps.length >= 18);

  // Default audio slots bind real Dimtorch MP3 SFX files
  assert.equal(proj.audioSlots.bladeSlash.source, 'github');
  assert.match(proj.audioSlots.bladeSlash.urlOrKey, /\.mp3$/);
  assert.equal(proj.audioSlots.hitImpact.source, 'github');
  assert.match(proj.audioSlots.hitImpact.urlOrKey, /\.mp3$/);
});

