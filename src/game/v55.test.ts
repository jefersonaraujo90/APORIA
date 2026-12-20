import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNpcContextTag,
  clampPanoramaPct,
  collectExplorationItem,
  computePanoramaTranslatePct,
  EXPLORATION_ITEMS,
  EXPLORATION_NPCS,
  EXPLORATION_ROOMS,
  EXPLORATION_ROOMS_BY_REGION,
  getRoomById,
  isHotspotVisible,
  resolveRabbitDayChoice,
} from './exploration2d.ts';
import { classifyMediaKind } from './mediaVault.ts';
import {
  INITIAL_CLASS_XP,
  INITIAL_FORGE_MATERIALS,
  parseSavePayload,
  serializeSavePayload,
  type AenaraSavePayload,
} from './mechanicsV52.ts';
import { DEFAULT_SANDBOX_CONFIG } from './alcyoneKit.ts';

test('v5.5 Rosewood (5 rooms) and Sunavesta (6 rooms) graph integrity', () => {
  assert.equal(EXPLORATION_ROOMS_BY_REGION.rosewood.length, 5);
  assert.equal(EXPLORATION_ROOMS_BY_REGION.sunavesta.length, 6);

  for (const room of Object.values(EXPLORATION_ROOMS)) {
    assert.ok(room.defaultBackdropUrl.length > 0, `${room.id} must have a real backdrop URL`);
    for (const hs of room.hotspots) {
      if (hs.kind === 'navigate') {
        assert.ok(hs.targetRoomId && EXPLORATION_ROOMS[hs.targetRoomId], `Invalid targetRoomId in ${room.id}`);
      }
      if (hs.kind === 'collect') {
        assert.ok(hs.itemId && EXPLORATION_ITEMS[hs.itemId], `Invalid itemId in ${room.id}`);
      }
      if (hs.peepholeNpcId) {
        assert.ok(EXPLORATION_NPCS[hs.peepholeNpcId], `Invalid peepholeNpcId in ${room.id}`);
      }
    }
    for (const npcId of room.npcIds) {
      assert.ok(EXPLORATION_NPCS[npcId], `Invalid NPC ${npcId} in ${room.id}`);
    }
  }
});

test('v5.5 180-degree panorama clamping and CSS translateX calculation', () => {
  assert.equal(clampPanoramaPct(-40), 0);
  assert.equal(clampPanoramaPct(145), 100);
  assert.equal(clampPanoramaPct(NaN), 50);

  assert.equal(computePanoramaTranslatePct(0, true), 0);
  assert.ok(Math.abs(computePanoramaTranslatePct(100, true) - -44.4444444) < 0.01);
  assert.equal(computePanoramaTranslatePct(75, false), 0);
});

test('v5.5 Flashlight [F] gating in A Sala Escura (Solitaria)', () => {
  const solitary = getRoomById('rw_solitary');
  assert.equal(solitary.requiresFlashlight, true);

  const stairs = solitary.hotspots.find((h) => h.id === 'hs_sol_gehenna_stairs');
  const exit = solitary.hotspots.find((h) => h.id === 'hs_sol_back');
  assert.ok(stairs);
  assert.ok(exit);

  assert.equal(isHotspotVisible(stairs, false), false, 'Gehenna stairs hidden without flashlight');
  assert.equal(isHotspotVisible(stairs, true), true, 'Gehenna stairs revealed with flashlight ON');
  assert.equal(isHotspotVisible(exit, false), true, 'Exit always visible so player cannot be softlocked');
});

test('v5.5 Gemini AI live context tag matches exact required format', () => {
  const tag = buildNpcContextTag({
    regionTitle: 'Internato Feminino Rosewood',
    roomName: 'Quarto de Ari & Samira',
    timeOfDay: 'manha',
    flashlightOn: true,
    collectedItemNames: ['Hibisco Amarelo', 'Chave Enferrujada da Solitária'],
    activeCharacterName: 'Samira',
  });
  assert.equal(
    tag,
    '[Região=Internato Feminino Rosewood | Cômodo=Quarto de Ari & Samira | Horário=Manhã Incômoda | Lanterna=Acesa | Itens no Bolso=Hibisco Amarelo, Chave Enferrujada da Solitária | Personagem Ativo=Samira]',
  );
});

test('v5.5 Exploration item collection deduplicates and syncs to inventory', () => {
  const first = collectExplorationItem([], 'hibisco_amarelo');
  assert.equal(first.added, true);
  assert.deepEqual(first.nextIds, ['hibisco_amarelo']);
  assert.equal(first.item?.name, 'Hibisco Amarelo');

  const duplicate = collectExplorationItem(first.nextIds, 'hibisco_amarelo');
  assert.equal(duplicate.added, false);
  assert.deepEqual(duplicate.nextIds, ['hibisco_amarelo']);

  const unknown = collectExplorationItem(first.nextIds, 'nonexistent_item');
  assert.equal(unknown.added, false);
  assert.equal(unknown.item, null);
});

test('v5.5 Rosewood Dia do Coelho survival rule choices', () => {
  const survive = resolveRabbitDayChoice('look_down_walk');
  assert.equal(survive.survived, true);
  assert.equal(survive.retreatToRoomId, undefined);

  const run = resolveRabbitDayChoice('run_away');
  assert.equal(run.survived, false);
  assert.equal(run.retreatToRoomId, 'rw_corridor');

  const stare = resolveRabbitDayChoice('stare_with_light');
  assert.equal(stare.survived, false);
  assert.equal(stare.retreatToRoomId, 'rw_corridor');
});

test('v5.5 IndexedDB media classifier handles images, gifs, and looping videos', () => {
  assert.equal(classifyMediaKind('image/png', 'room.png'), 'image');
  assert.equal(classifyMediaKind('image/gif', 'samira_idle.gif'), 'image');
  assert.equal(classifyMediaKind('video/mp4', 'corridor_loop.mp4'), 'video');
  assert.equal(classifyMediaKind('', 'marx_loop.webm'), 'video');
});

test('v5.5 Save payload preserves collectedExplorationItems and currentExplorationRoomId', () => {
  const payload: AenaraSavePayload = {
    version: 52,
    savedAtIso: '2026-12-04T12:00:00.000Z',
    gold: 620,
    weaponId: 'adagas_perola',
    ownedShopItems: [],
    equippedShopItems: [],
    activeAmmo: 'obsidiana',
    ammoStock: { azul: 2, branca: 2, carmesim: 2, purpura: 2, negra: 2, obsidiana: 4 },
    forgeMaterials: INITIAL_FORGE_MATERIALS,
    classXp: INITIAL_CLASS_XP,
    atmosphere: 'day',
    playerPos: { x: 0, z: 72 },
    sandbox: DEFAULT_SANDBOX_CONFIG,
    placedProps: [],
    collectedExplorationItems: ['hibisco_amarelo', 'chave_solitaria'],
    currentExplorationRoomId: 'rw_corridor',
  };

  const parsed = parseSavePayload(serializeSavePayload(payload));
  assert.ok(parsed);
  assert.deepEqual(parsed.collectedExplorationItems, ['hibisco_amarelo', 'chave_solitaria']);
  assert.equal(parsed.currentExplorationRoomId, 'rw_corridor');
});
