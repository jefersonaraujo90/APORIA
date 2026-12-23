/**
 * APORIA Engine 3D — Núcleo Puro de Dados, Combate Anatômico 3D, Criador de Personagens,
 * Montador de Mapas, Editor de NPCs/Inimigos, Banco de Áudio e Exportação JSON.
 *
 * Sem dependências de DOM/WebGL para testes unitários determinísticos via node:test.
 * Obedece rigorosamente às Leis 1, 2, 4 e 5 de Aenara (Wid):
 *  - Altura base 1.91m = 4.3 Unidades de Mundo; 1 Bloco = 2.1 Unidades (~0.45m)
 *  - Zonas anatômicas reais: Cabeça (+5% base, +22% AD, +12% AP, 5% stun), Torso (+3%),
 *    Costas (+2% + bônus emboscada), Pernas (+1%), Braços (+1%)
 *  - Mitigação real: AD vs AR, AP vs MR, Real ignora 100%
 *  - Crítico determinístico por contagem exata (+0.6x a cada 10% de crítico, 0%..200%)
 */

import type { PsxZoneId } from '../data/psxAssets';
import {
  APORIA_CHARACTER_BASE_PRESETS,
  APORIA_GITHUB_SFX_FILES,
  type AporiaMonsterPresetId,
} from '../data/aporiaGithubPack';

export const WORLD_UNITS_PER_BLOCK = 2.1;
export const BASE_CHARACTER_HEIGHT_M = 1.91;
export const BASE_CHARACTER_HEIGHT_U = 4.3;
export const APORIA_ENGINE_STORAGE_KEY = 'aporia_engine_3d_project_v1';

export type CameraPerspective = 'first_person' | 'third_person';

export type CharacterSocketId =
  | 'head'
  | 'hair'
  | 'torso'
  | 'back'
  | 'rightHand'
  | 'leftHand'
  | 'legs';

export type CharacterMaterialSlot =
  | 'skin'
  | 'eyes'
  | 'hair'
  | 'face'
  | 'outfit'
  | 'accent';

export type AnatomicalHitZone = 'head' | 'torso' | 'back' | 'arms' | 'legs';

export interface CharacterSocketAttachment {
  id: string;
  socket: CharacterSocketId;
  assetId: string;
  label: string;
  offset: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  tintHex: string;
}

export interface Character3DRecipe {
  charId: string;
  displayName: string;
  modelSource: 'github' | 'local_vault' | 'none';
  modelUrlOrKey: string;
  fileName: string;
  heightMeters: number;
  shoulderScale: number;
  torsoScale: number;
  headScale: number;
  skinHex: string;
  eyeHex: string;
  hairHex: string;
  outfitPrimaryHex: string;
  outfitAccentHex: string;
  morphWeights: Record<string, number>;
  attachments: CharacterSocketAttachment[];
  activeClipName: string;
}

export interface PlacedMapProp {
  id: string;
  zoneId: PsxZoneId;
  assetId: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tintHex: string;
  hasCollision: boolean;
}

export interface PlacedMapLight {
  id: string;
  zoneId: PsxZoneId;
  label: string;
  x: number;
  y: number;
  z: number;
  colorHex: string;
  intensity: number;
  distance: number;
  flicker: boolean;
}

export interface PlacedMapPortal {
  id: string;
  zoneId: PsxZoneId;
  label: string;
  x: number;
  z: number;
  targetZoneId: PsxZoneId;
}

export type WorldActorModelPresetId =
  | AporiaMonsterPresetId
  | 'psx_skeleton'
  | 'psx_skull_totem'
  | 'character_recipe';

export interface WorldActorSpawn {
  id: string;
  zoneId: PsxZoneId;
  kind: 'npc' | 'enemy';
  name: string;
  roleTitle: string;
  modelPresetId: WorldActorModelPresetId;
  recipeCharId?: string;
  x: number;
  z: number;
  rotY: number;
  patrolRadius: number;
  visionRangeBlocks: number;
  noiseThresholdBlocks: number;
  maxHp: number;
  ad: number;
  ap: number;
  ar: number;
  mr: number;
  attackRangeBlocks: number;
  goldReward: number;
  dialogueText: string;
}

export type AudioSlotId =
  | 'footstepStone'
  | 'footstepGrass'
  | 'shotRevolver'
  | 'shotShotgun'
  | 'bladeSlash'
  | 'hitImpact'
  | 'ambientZone';

export interface AudioSlotMapping {
  slotId: AudioSlotId;
  label: string;
  source: 'synth' | 'github' | 'local_vault';
  urlOrKey: string;
  fileName: string;
  volume: number;
}

export interface RegisteredGithubAsset {
  id: string;
  label: string;
  category: 'character' | 'prop' | 'weapon' | 'texture' | 'audio';
  path: string;
  notes: string;
}

export interface AporiaEngineProjectV1 {
  schemaVersion: 1;
  updatedAtIso: string;
  cameraPerspective: CameraPerspective;
  characterRecipes: Record<string, Character3DRecipe>;
  customProps: PlacedMapProp[];
  customLights: PlacedMapLight[];
  customPortals: PlacedMapPortal[];
  worldActors: WorldActorSpawn[];
  audioSlots: Record<AudioSlotId, AudioSlotMapping>;
  registeredGithubAssets: RegisteredGithubAsset[];
}

export interface EnginePlaceablePropDef {
  id: string;
  label: string;
  category: 'masmorra' | 'arquitetura' | 'natureza' | 'industrial' | 'armas' | 'reliquia';
  defaultScale: number;
  defaultHeightU: number;
  defaultCollision: boolean;
  collisionRadius: number;
  assetKind:
    | 'glb_dungeon'
    | 'medieval_house_stone'
    | 'medieval_house_timber'
    | 'medieval_chapel'
    | 'plumbing_machinery'
    | 'fbx_tree'
    | 'fbx_rock'
    | 'fbx_wall'
    | 'fbx_shrine'
    | 'fbx_obelisk'
    | 'fbx_barrel'
    | 'fbx_cargo'
    | 'fbx_skull'
    | 'weapon_revolver'
    | 'weapon_shotgun_double'
    | 'weapon_shotgun_pump'
    | 'weapon_sword'
    | 'weapon_knife';
  sourcePath: string;
}

export const ENGINE_PLACEABLE_PROPS: readonly EnginePlaceablePropDef[] = [
  {
    id: 'prop_medieval_timber',
    label: 'Casarão Enxaimel (Medieval)',
    category: 'arquitetura',
    defaultScale: 1,
    defaultHeightU: 9.5,
    defaultCollision: true,
    collisionRadius: 5.5,
    assetKind: 'medieval_house_timber',
    sourcePath: '/assets/psx/medieval_tex/Lime-Render.png',
  },
  {
    id: 'prop_medieval_stone',
    label: 'Torre de Pedra (Medieval)',
    category: 'arquitetura',
    defaultScale: 1,
    defaultHeightU: 11.5,
    defaultCollision: true,
    collisionRadius: 4.8,
    assetKind: 'medieval_house_stone',
    sourcePath: '/assets/psx/medieval_tex/Brick-Stone.png',
  },
  {
    id: 'prop_medieval_chapel',
    label: 'Capela com Vitrais',
    category: 'arquitetura',
    defaultScale: 1,
    defaultHeightU: 13.5,
    defaultCollision: true,
    collisionRadius: 7.2,
    assetKind: 'medieval_chapel',
    sourcePath: '/assets/psx/medieval_tex/Brick-Mossy.png',
  },
  {
    id: 'prop_palast_wall',
    label: 'Muralha Gótica de Draktã',
    category: 'arquitetura',
    defaultScale: 1,
    defaultHeightU: 14,
    defaultCollision: true,
    collisionRadius: 4.5,
    assetKind: 'fbx_wall',
    sourcePath: '/assets/psx/palast/PS1_PalastAssetCollection.fbx',
  },
  {
    id: 'prop_palast_shrine',
    label: 'Santuário Antigo',
    category: 'reliquia',
    defaultScale: 1,
    defaultHeightU: 9.5,
    defaultCollision: true,
    collisionRadius: 3.6,
    assetKind: 'fbx_shrine',
    sourcePath: '/assets/psx/palast/PS1_PalastAssetCollection.fbx',
  },
  {
    id: 'prop_palast_obelisk',
    label: 'Obelisco das Runas',
    category: 'reliquia',
    defaultScale: 1,
    defaultHeightU: 8.8,
    defaultCollision: true,
    collisionRadius: 2.2,
    assetKind: 'fbx_obelisk',
    sourcePath: '/assets/psx/palast/PS1_PalastAssetCollection.fbx',
  },
  {
    id: 'prop_forest_tree',
    label: 'Pinheiro Retorcido PSX',
    category: 'natureza',
    defaultScale: 1,
    defaultHeightU: 14.5,
    defaultCollision: true,
    collisionRadius: 1.8,
    assetKind: 'fbx_tree',
    sourcePath: '/assets/psx/nature/PS1_NaturAssetCollection.fbx',
  },
  {
    id: 'prop_forest_rock',
    label: 'Rochedo Musgoso PSX',
    category: 'natureza',
    defaultScale: 1,
    defaultHeightU: 4.2,
    defaultCollision: true,
    collisionRadius: 2.5,
    assetKind: 'fbx_rock',
    sourcePath: '/assets/psx/nature/PS1_NaturAssetCollection.fbx',
  },
  {
    id: 'prop_plumbing_machinery',
    label: 'Turbina & Tubulação Borineya',
    category: 'industrial',
    defaultScale: 1,
    defaultHeightU: 5.5,
    defaultCollision: true,
    collisionRadius: 2.8,
    assetKind: 'plumbing_machinery',
    sourcePath: '/assets/psx/plumbing_tex/Turbine-Texture.png',
  },
  {
    id: 'prop_ind_cargo',
    label: 'Contêiner Industrial PSX',
    category: 'industrial',
    defaultScale: 1,
    defaultHeightU: 5.2,
    defaultCollision: true,
    collisionRadius: 3.2,
    assetKind: 'fbx_cargo',
    sourcePath: '/assets/psx/industrial/IndustrialHorror_PS_like.fbx',
  },
  {
    id: 'prop_ind_barrel',
    label: 'Barril Metálico PSX',
    category: 'industrial',
    defaultScale: 1,
    defaultHeightU: 1.8,
    defaultCollision: true,
    collisionRadius: 1.0,
    assetKind: 'fbx_barrel',
    sourcePath: '/assets/psx/industrial/IndustrialHorror_PS_like.fbx',
  },
  {
    id: 'prop_altar_skull',
    label: 'Crânio Ritualístico PSX',
    category: 'reliquia',
    defaultScale: 1,
    defaultHeightU: 2.4,
    defaultCollision: false,
    collisionRadius: 1.1,
    assetKind: 'fbx_skull',
    sourcePath: '/assets/psx/skull/PS1_Skull.fbx',
  },
  {
    id: 'prop_weapon_sword',
    label: 'Espada Longa da Cripta (3D)',
    category: 'armas',
    defaultScale: 1,
    defaultHeightU: 2.6,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'weapon_sword',
    sourcePath: '/assets/psx/skull/ps1_Sword.fbx',
  },
  {
    id: 'prop_weapon_revolver',
    label: 'Revólver Sunavesta (3D)',
    category: 'armas',
    defaultScale: 1,
    defaultHeightU: 1.5,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'weapon_revolver',
    sourcePath: '/assets/psx/weapon_demo/demo.fbx',
  },
  {
    id: 'prop_weapon_shotgun_double',
    label: 'Espingarda Cano Duplo (3D)',
    category: 'armas',
    defaultScale: 1,
    defaultHeightU: 2.2,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'weapon_shotgun_double',
    sourcePath: '/assets/psx/shotguns/DoubleBarrelShotgun.fbx',
  },
  {
    id: 'prop_weapon_shotgun_pump',
    label: 'Escopeta Pump (3D)',
    category: 'armas',
    defaultScale: 1,
    defaultHeightU: 2.2,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'weapon_shotgun_pump',
    sourcePath: '/assets/psx/shotguns/PumpActionShotgun.fbx',
  },
  {
    id: 'prop_weapon_knife',
    label: 'Adaga de Caça (3D)',
    category: 'armas',
    defaultScale: 1,
    defaultHeightU: 1.2,
    defaultCollision: false,
    collisionRadius: 0.6,
    assetKind: 'weapon_knife',
    sourcePath: '/assets/psx/knives/Knife_001.fbx',
  },
  // =========================================================================
  // KIT MODULAR DE MASMORRA DIMTORCH & EXTERIOR INDUSTRIAL V2 (.GLB)
  // =========================================================================
  {
    id: 'dng_wall_blocks',
    label: 'Parede de Pedra (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 6.4,
    defaultCollision: true,
    collisionRadius: 2.6,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_wall_blocks.glb',
  },
  {
    id: 'dng_wall_arch_open',
    label: 'Arco de Pedra Aberto (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 6.4,
    defaultCollision: false,
    collisionRadius: 2.2,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_wall_arch_open.glb',
  },
  {
    id: 'dng_wall_door',
    label: 'Portal com Moldura (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 6.4,
    defaultCollision: true,
    collisionRadius: 2.4,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_wall_door.glb',
  },
  {
    id: 'dng_wall_rubble',
    label: 'Ruína & Escombros (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 5.2,
    defaultCollision: true,
    collisionRadius: 2.4,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_wall_rubble.glb',
  },
  {
    id: 'dng_pillar_corner',
    label: 'Pilar de Canto (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 6.5,
    defaultCollision: true,
    collisionRadius: 1.4,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_pillar_corner.glb',
  },
  {
    id: 'dng_door_oak',
    label: 'Porta de Carvalho Reforçada',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 4.8,
    defaultCollision: true,
    collisionRadius: 1.6,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_door_oak.glb',
  },
  {
    id: 'dng_stairs',
    label: 'Escadaria de Cripta (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 4.2,
    defaultCollision: false,
    collisionRadius: 2.4,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_stairs.glb',
  },
  {
    id: 'dng_torch_sconce',
    label: 'Arandela de Tocha de Parede',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 2.4,
    defaultCollision: false,
    collisionRadius: 0.6,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/dng_torch_sconce.glb',
  },
  {
    id: 'prop_chest_wood',
    label: 'Baú de Tesouro (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 2.1,
    defaultCollision: true,
    collisionRadius: 1.3,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_chest_wood.glb',
  },
  {
    id: 'prop_dng_barrel',
    label: 'Barril de Madeira (Masmorra)',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 2.0,
    defaultCollision: true,
    collisionRadius: 1.0,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_barrel.glb',
  },
  {
    id: 'prop_dng_crate',
    label: 'Caixote de Suprimentos',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 2.0,
    defaultCollision: true,
    collisionRadius: 1.2,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_crate_medium.glb',
  },
  {
    id: 'prop_dng_urn',
    label: 'Urna Funerária de Cripta',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 1.9,
    defaultCollision: true,
    collisionRadius: 0.9,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_urn.glb',
  },
  {
    id: 'prop_banner_red',
    label: 'Estandarte Carmesim Gótico',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 4.5,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_banner_red.glb',
  },
  {
    id: 'prop_table_small',
    label: 'Mesa de Madeira Antiga',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 2.1,
    defaultCollision: true,
    collisionRadius: 1.4,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_table_small.glb',
  },
  {
    id: 'prop_coins_small',
    label: 'Pilha de Moedas de Ouro',
    category: 'reliquia',
    defaultScale: 1,
    defaultHeightU: 0.75,
    defaultCollision: false,
    collisionRadius: 0.5,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_coins_small.glb',
  },
  {
    id: 'prop_potion_round',
    label: 'Frasco de Poção Carmesim',
    category: 'reliquia',
    defaultScale: 1,
    defaultHeightU: 0.95,
    defaultCollision: false,
    collisionRadius: 0.5,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_potion_round.glb',
  },
  {
    id: 'prop_lever_wall',
    label: 'Alavanca de Mecanismo',
    category: 'masmorra',
    defaultScale: 1,
    defaultHeightU: 1.8,
    defaultCollision: false,
    collisionRadius: 0.7,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/prop_lever_wall.glb',
  },
  {
    id: 'prop_industrial_exterior_v2',
    label: 'Complexo Industrial Exterior v2',
    category: 'industrial',
    defaultScale: 1,
    defaultHeightU: 15.0,
    defaultCollision: true,
    collisionRadius: 8.0,
    assetKind: 'glb_dungeon',
    sourcePath: '/assets/aporia3d/dungeon/Industrial_exterior_v2.glb',
  },
] as const;

export const ENGINE_PLACEABLE_PROPS_MAP: Record<string, EnginePlaceablePropDef> =
  Object.fromEntries(ENGINE_PLACEABLE_PROPS.map((p) => [p.id, p]));

export const CHARACTER_SOCKET_LABELS: Record<CharacterSocketId, string> = {
  head: 'Cabeça / Chapéu / Elmo',
  hair: 'Cabelo / Coroa',
  torso: 'Torso / Peitoral / Sobretudo',
  back: 'Costas / Capa / Bainha',
  rightHand: 'Mão Direita (Arma Principal)',
  leftHand: 'Mão Esquerda (Secundária)',
  legs: 'Pernas / Botas',
};

export const CHARACTER_SKIN_SWATCHES = [
  { label: 'Porcelana', hex: '#f1d9c6' },
  { label: 'Claro Quente', hex: '#e2bc9d' },
  { label: 'Oliva', hex: '#c79772' },
  { label: 'Bronze', hex: '#9e6b47' },
  { label: 'Ébano', hex: '#5f3b28' },
  { label: 'Pálido Arcano', hex: '#cfd4dc' },
] as const;

export const CHARACTER_EYE_SWATCHES = [
  { label: 'Âmbar', hex: '#d49a45' },
  { label: 'Ciano ENE', hex: '#4ce0f5' },
  { label: 'Carmesim', hex: '#b82436' },
  { label: 'Esmeralda', hex: '#3ca374' },
  { label: 'Ardósia', hex: '#738ca6' },
  { label: 'Obsidiana', hex: '#1d222b' },
] as const;

export const CHARACTER_HAIR_SWATCHES = [
  { label: 'Ébano', hex: '#181a20' },
  { label: 'Castanho', hex: '#4c3224' },
  { label: 'Ruivo Sangue', hex: '#7e2822' },
  { label: 'Loiro Antigo', hex: '#cbb079' },
  { label: 'Prata Lunar', hex: '#c8d1dc' },
  { label: 'Vinho', hex: '#4e1828' },
] as const;

export const CHARACTER_OUTFIT_SWATCHES = [
  { label: 'Obsidiana', hex: '#131a24' },
  { label: 'Ardósia', hex: '#2b3744' },
  { label: 'Carmesim', hex: '#5d020a' },
  { label: 'Ouro Velho', hex: '#cea17a' },
  { label: 'Pergaminho', hex: '#dbd0c0' },
  { label: 'Musgo Yavanna', hex: '#283d34' },
] as const;

/**
 * Law 4 scaling: converts physical height in meters to APORIA 3D world units.
 * 1.91m === 4.3 world units.
 */
export function heightMetersToWorldUnits(heightMeters: number): number {
  const clamped = Math.max(1.2, Math.min(2.6, heightMeters));
  return Number(((clamped / BASE_CHARACTER_HEIGHT_M) * BASE_CHARACTER_HEIGHT_U).toFixed(3));
}

export function worldUnitsToBlocks(worldDist: number): number {
  return Number((Math.max(0, worldDist) / WORLD_UNITS_PER_BLOCK).toFixed(2));
}

/**
 * Extended humanoid bone classifier for Mixamo, Rigify/Blender, VRM, Unity Humanoid, Unreal.
 */
export function classifyExtendedSocketBone(boneName: string): CharacterSocketId | 'hips' | null {
  const n = boneName.toLowerCase();
  if (/head|cabe[cç]a|skull|cranio/.test(n)) return 'head';
  if (/hair|cabelo|ponytail/.test(n)) return 'hair';
  if (/(right|r_|_r|\.r|dir).*?(hand|wrist|palm|weapon|mao|mão)|(hand|wrist|palm).*?(right|_r|\.r)/.test(n)) {
    return 'rightHand';
  }
  if (/(left|l_|_l|\.l|esq).*?(hand|wrist|palm|shield|mao|mão)|(hand|wrist|palm).*?(left|_l|\.l)/.test(n)) {
    return 'leftHand';
  }
  if (/spine2|spine_02|upperchest|chest|peito|torso/.test(n)) return 'torso';
  if (/spine1|spine_01|spine|costas|back/.test(n)) return 'back';
  if (/upleg|thigh|calf|shin|leg|perna|foot|ankle/.test(n)) return 'legs';
  if (/hips|pelvis|root|quadril/.test(n)) return 'hips';
  return null;
}

/**
 * Automatically maps mesh/material names from uploaded GitHub .glb/.fbx character models
 * into logical APORIA Character Creator color channels (skin, eyes, hair, face, outfit, accent).
 */
export function classifyCharacterMaterialSlot(name: string): CharacterMaterialSlot {
  const n = name.toLowerCase();
  if (/eye|iris|pupil|cornea|olho/.test(n)) return 'eyes';
  if (/hair|bangs|brow|lash|beard|cabelo|franja|sobrancelha/.test(n)) return 'hair';
  if (/face|lip|mouth|rosto|boca/.test(n)) return 'face';
  if (/gold|metal|buckle|trim|button|gem|rune|ouro|fivela|broche|detalhe/.test(n)) return 'accent';
  if (/(^|[_\-\s.])(skin|body|head|hand|arm|arms|neck|pele|corpo)($|[_\-\s.0-9])/.test(n)) {
    return 'skin';
  }
  return 'outfit';
}

export function createDefaultCharacterRecipe(
  charId: string,
  displayName: string,
  heightMeters = 1.91,
): Character3DRecipe {
  return {
    charId,
    displayName,
    modelSource: 'none',
    modelUrlOrKey: '',
    fileName: '',
    heightMeters,
    shoulderScale: 1.0,
    torsoScale: 1.0,
    headScale: 1.0,
    skinHex: '#e2bc9d',
    eyeHex: '#4ce0f5',
    hairHex: '#181a20',
    outfitPrimaryHex: '#1d2733',
    outfitAccentHex: '#cea17a',
    morphWeights: {},
    attachments: [],
    activeClipName: '',
  };
}

export function createDefaultAudioSlots(): Record<AudioSlotId, AudioSlotMapping> {
  return {
    footstepStone: {
      slotId: 'footstepStone',
      label: 'Passos / Escudo & Pedra',
      source: 'github',
      urlOrKey: APORIA_GITHUB_SFX_FILES.shieldBlock,
      fileName: 'sfx_combat_shield_wood_block_thud_01.mp3',
      volume: 0.45,
    },
    footstepGrass: {
      slotId: 'footstepGrass',
      label: 'Passos em Grama / Terra',
      source: 'synth',
      urlOrKey: '',
      fileName: 'Sintetizador APORIA (Terra)',
      volume: 0.55,
    },
    shotRevolver: {
      slotId: 'shotRevolver',
      label: 'Disparo de Revólver / Malorian',
      source: 'synth',
      urlOrKey: '',
      fileName: 'Sintetizador APORIA (Revólver)',
      volume: 0.85,
    },
    shotShotgun: {
      slotId: 'shotShotgun',
      label: 'Disparo de Espingarda / Pump',
      source: 'synth',
      urlOrKey: '',
      fileName: 'Sintetizador APORIA (Calibre 12)',
      volume: 0.9,
    },
    bladeSlash: {
      slotId: 'bladeSlash',
      label: 'Corte de Espada / Katana / Adaga',
      source: 'github',
      urlOrKey: APORIA_GITHUB_SFX_FILES.bladeSlash,
      fileName: 'sfx_combat_sword_swing_light_01.mp3',
      volume: 0.82,
    },
    hitImpact: {
      slotId: 'hitImpact',
      label: 'Impacto Anatômico / Crítico',
      source: 'github',
      urlOrKey: APORIA_GITHUB_SFX_FILES.hitImpact,
      fileName: 'sfx_combat_blade_flesh_slice_01.mp3',
      volume: 0.85,
    },
    ambientZone: {
      slotId: 'ambientZone',
      label: 'Ambiente Catacumba / Vento',
      source: 'github',
      urlOrKey: APORIA_GITHUB_SFX_FILES.ambientCatacomb,
      fileName: 'amb_dungeon_hollow_catacomb_loop.mp3',
      volume: 0.42,
    },
  };
}

export function createDefaultWorldActors(): WorldActorSpawn[] {
  return [
    {
      id: 'enemy_yavanna_sentinel',
      zoneId: 'floresta_yavanna',
      kind: 'enemy',
      name: 'Guardião da Cripta de Yavanna',
      roleTitle: 'Esqueleto Armado · Dimtorch',
      modelPresetId: 'skeleton_warrior_grave',
      x: 0,
      z: 14,
      rotY: 0,
      patrolRadius: 6,
      visionRangeBlocks: 9,
      noiseThresholdBlocks: 10,
      maxHp: 230,
      ad: 28,
      ap: 14,
      ar: 20,
      mr: 14,
      attackRangeBlocks: 3.4,
      goldReward: 75,
      dialogueText: '',
    },
    {
      id: 'enemy_yavanna_stalker',
      zoneId: 'floresta_yavanna',
      kind: 'enemy',
      name: 'Goblin Emboscador de Yavanna',
      roleTitle: 'Batedor das Cavernas · Dimtorch',
      modelPresetId: 'goblin_cave',
      x: -14,
      z: -4,
      rotY: 0.6,
      patrolRadius: 7,
      visionRangeBlocks: 8,
      noiseThresholdBlocks: 9,
      maxHp: 145,
      ad: 22,
      ap: 6,
      ar: 10,
      mr: 8,
      attackRangeBlocks: 2.8,
      goldReward: 48,
      dialogueText: '',
    },
    {
      id: 'npc_sunavesta_watchman',
      zoneId: 'cidadela_sunavesta',
      kind: 'npc',
      name: 'Cavaleiro Sentinela de Sunavesta',
      roleTitle: 'Guarda Real da Cidadela',
      modelPresetId: 'knight_guard',
      x: -8,
      z: 16,
      rotY: 0.4,
      patrolRadius: 0,
      visionRangeBlocks: 10,
      noiseThresholdBlocks: 12,
      maxHp: 500,
      ad: 0,
      ap: 0,
      ar: 50,
      mr: 50,
      attackRangeBlocks: 2,
      goldReward: 0,
      dialogueText:
        '"— A cidadela aguarda novos reforços. Criaturas das catacumbas subiram até a praça leste — mantenha sua arma preparada e observe a sombra das muralhas."',
    },
    {
      id: 'enemy_sunavesta_prowler',
      zoneId: 'cidadela_sunavesta',
      kind: 'enemy',
      name: 'Goblin Saqueador da Cidadela',
      roleTitle: 'Invasor Ágil · Dimtorch',
      modelPresetId: 'goblin_green',
      x: 6,
      z: -6,
      rotY: -0.3,
      patrolRadius: 6,
      visionRangeBlocks: 9,
      noiseThresholdBlocks: 11,
      maxHp: 165,
      ad: 25,
      ap: 6,
      ar: 12,
      mr: 8,
      attackRangeBlocks: 3.1,
      goldReward: 58,
      dialogueText: '',
    },
    {
      id: 'enemy_sunavesta_rat',
      zoneId: 'cidadela_sunavesta',
      kind: 'enemy',
      name: 'Rato Gigante dos Becos',
      roleTitle: 'Fera Subterrânea · Dimtorch',
      modelPresetId: 'giant_rat_brown',
      x: -12,
      z: -12,
      rotY: 0.8,
      patrolRadius: 5,
      visionRangeBlocks: 7,
      noiseThresholdBlocks: 8,
      maxHp: 115,
      ad: 18,
      ap: 4,
      ar: 6,
      mr: 6,
      attackRangeBlocks: 2.4,
      goldReward: 34,
      dialogueText: '',
    },
    {
      id: 'enemy_drakta_warden',
      zoneId: 'palacio_drakta',
      kind: 'enemy',
      name: 'Guerreiro Ósseo de Draktã',
      roleTitle: 'Sentinela das Ruínas · Dimtorch',
      modelPresetId: 'skeleton_warrior_bone',
      x: 0,
      z: 4,
      rotY: 0,
      patrolRadius: 8,
      visionRangeBlocks: 10,
      noiseThresholdBlocks: 10,
      maxHp: 280,
      ad: 34,
      ap: 14,
      ar: 24,
      mr: 16,
      attackRangeBlocks: 3.8,
      goldReward: 105,
      dialogueText: '',
    },
    {
      id: 'enemy_borineya_sentry',
      zoneId: 'distrito_borineya',
      kind: 'enemy',
      name: 'Rato da Peste de Borineya',
      roleTitle: 'Vetor Tóxico Industrial · Dimtorch',
      modelPresetId: 'giant_rat_plague',
      x: 0,
      z: 14,
      rotY: 0,
      patrolRadius: 7,
      visionRangeBlocks: 11,
      noiseThresholdBlocks: 8,
      maxHp: 160,
      ad: 22,
      ap: 18,
      ar: 10,
      mr: 14,
      attackRangeBlocks: 3.0,
      goldReward: 65,
      dialogueText: '',
    },
    {
      id: 'enemy_borineya_knight',
      zoneId: 'distrito_borineya',
      kind: 'enemy',
      name: 'Cavaleiro Renegado de Borineya',
      roleTitle: 'Guarda Blindado · PSX',
      modelPresetId: 'knight_guard',
      x: 10,
      z: -6,
      rotY: -0.6,
      patrolRadius: 5,
      visionRangeBlocks: 10,
      noiseThresholdBlocks: 10,
      maxHp: 340,
      ad: 36,
      ap: 16,
      ar: 32,
      mr: 20,
      attackRangeBlocks: 3.8,
      goldReward: 125,
      dialogueText: '',
    },
  ];
}

export function createDefaultEngineProject(): AporiaEngineProjectV1 {
  const baseHumanoid = APORIA_CHARACTER_BASE_PRESETS[0];
  const baseKnight = APORIA_CHARACTER_BASE_PRESETS[1];

  const defaultRosterSpecs: {
    id: string;
    name: string;
    h: number;
    useKnight: boolean;
    outfitHex: string;
    accentHex: string;
  }[] = [
    {
      id: 'samira',
      name: 'Samira (A Dançarina)',
      h: 1.72,
      useKnight: false,
      outfitHex: '#e6d7d9',
      accentHex: '#cea17a',
    },
    {
      id: 'ari',
      name: 'Ari',
      h: 1.84,
      useKnight: false,
      outfitHex: '#d4dce6',
      accentHex: '#4ce0f5',
    },
    {
      id: 'perola',
      name: 'Pérola',
      h: 1.66,
      useKnight: false,
      outfitHex: '#ece4d8',
      accentHex: '#ebd084',
    },
    {
      id: 'alcyone',
      name: 'Alcyone (Cavaleiro Negro)',
      h: 1.98,
      useKnight: true,
      outfitHex: '#d8dee8',
      accentHex: '#cea17a',
    },
    {
      id: 'alyssa',
      name: 'Alyssa Brando',
      h: 1.74,
      useKnight: false,
      outfitHex: '#dfd3d8',
      accentHex: '#fb7185',
    },
    {
      id: 'jonas',
      name: 'Jonas',
      h: 1.88,
      useKnight: false,
      outfitHex: '#cfd8d4',
      accentHex: '#cea17a',
    },
  ];

  const characterRecipes: Record<string, Character3DRecipe> = {};
  for (const spec of defaultRosterSpecs) {
    const preset = spec.useKnight ? baseKnight : baseHumanoid;
    characterRecipes[spec.id] = {
      ...createDefaultCharacterRecipe(spec.id, spec.name, spec.h),
      modelSource: 'github',
      modelUrlOrKey: preset.modelUrl,
      fileName: preset.fileName,
      activeClipName: preset.defaultClip,
      outfitPrimaryHex: spec.outfitHex,
      outfitAccentHex: spec.accentHex,
    };
  }

  return {
    schemaVersion: 1,
    updatedAtIso: new Date().toISOString(),
    cameraPerspective: 'first_person',
    characterRecipes,
    customProps: [],
    customLights: [],
    customPortals: [],
    worldActors: createDefaultWorldActors(),
    audioSlots: createDefaultAudioSlots(),
    registeredGithubAssets: [],
  };
}

// ============================================================================
// LEI 1 — COMBATE ANATÔMICO 3D REAL (DISTÂNCIA EM BLOCOS, AR/MR/REAL & CRÍTICO)
// ============================================================================

export interface Anatomical3DHitInput {
  attackerX: number;
  attackerZ: number;
  targetX: number;
  targetZ: number;
  targetFacingYaw: number;
  /** Normalized vertical hit coordinate on target hitbox [0 = feet, 1 = crown of head] */
  hitHeightRatio: number;
  /** Optional lateral offset [-1..1] where abs > 0.62 indicates arms */
  hitLateralRatio?: number;
  weaponRangeBlocks: number;
  rawAd: number;
  rawAp: number;
  rawTrue?: number;
  targetAr: number;
  targetMr: number;
  /** Crit chance in percent (0..100). Deterministic counter: 10% = 1 crit every 10 hits */
  critChancePct: number;
  /** Crit attribute in percent (0..200). Law 1: +0.6x damage per 10% crit attribute */
  critDamagePct: number;
  /** 1-based attack sequence counter for deterministic crit evaluation */
  attackCount: number;
  /** Deterministic roll [0..1) for 5% headshot stun check */
  stunRoll?: number;
}

export interface Anatomical3DHitResult {
  hit: boolean;
  outOfRange: boolean;
  distanceUnits: number;
  distanceBlocks: number;
  zone: AnatomicalHitZone;
  zoneLabel: string;
  isBackstab: boolean;
  isCrit: boolean;
  critMultiplier: number;
  stunned: boolean;
  physDamage: number;
  magicDamage: number;
  trueDamage: number;
  totalDamage: number;
}

const ZONE_LABELS_PT: Record<AnatomicalHitZone, string> = {
  head: 'Cabeça',
  torso: 'Torso',
  back: 'Costas',
  arms: 'Braços',
  legs: 'Pernas',
};

/**
 * Pure Law 1 anatomical combat resolution in 3D space.
 */
export function resolve3DAnatomicalHit(input: Anatomical3DHitInput): Anatomical3DHitResult {
  const dx = input.targetX - input.attackerX;
  const dz = input.targetZ - input.attackerZ;
  const distanceUnits = Math.hypot(dx, dz);
  const distanceBlocks = worldUnitsToBlocks(distanceUnits);

  // Facing dot product: target forward is (-sin(yaw), -cos(yaw))
  // Vector from target to attacker is (-dx, -dz). If dot < -0.35, attacker is BEHIND target!
  const targetFwdX = -Math.sin(input.targetFacingYaw);
  const targetFwdZ = -Math.cos(input.targetFacingYaw);
  const invLen = distanceUnits > 1e-5 ? 1 / distanceUnits : 0;
  const toAttackerX = -dx * invLen;
  const toAttackerZ = -dz * invLen;
  const facingDot = targetFwdX * toAttackerX + targetFwdZ * toAttackerZ;
  const isBackstab = facingDot < -0.35;

  const h = Math.max(0, Math.min(1, input.hitHeightRatio));
  const lat = Math.abs(input.hitLateralRatio ?? 0);

  let zone: AnatomicalHitZone = 'torso';
  if (h >= 0.8) {
    zone = 'head';
  } else if (h <= 0.36) {
    zone = 'legs';
  } else if (isBackstab) {
    zone = 'back';
  } else if (lat >= 0.62) {
    zone = 'arms';
  } else {
    zone = 'torso';
  }

  // Law 1(a): Out of range -> slashes air, 0 damage!
  if (distanceBlocks > input.weaponRangeBlocks) {
    return {
      hit: false,
      outOfRange: true,
      distanceUnits: Number(distanceUnits.toFixed(2)),
      distanceBlocks,
      zone,
      zoneLabel: ZONE_LABELS_PT[zone],
      isBackstab,
      isCrit: false,
      critMultiplier: 1,
      stunned: false,
      physDamage: 0,
      magicDamage: 0,
      trueDamage: 0,
      totalDamage: 0,
    };
  }

  // Law 1(b): Exact anatomical multipliers
  let adPool = Math.max(0, input.rawAd);
  let apPool = Math.max(0, input.rawAp);
  const truePool = Math.max(0, input.rawTrue ?? 0);
  let finalZoneMult = 1.0;

  if (zone === 'head') {
    adPool *= 1.22;
    apPool *= 1.12;
    finalZoneMult = 1.05;
  } else if (zone === 'torso') {
    finalZoneMult = 1.03;
  } else if (zone === 'back') {
    finalZoneMult = 1.02;
  } else if (zone === 'legs' || zone === 'arms') {
    finalZoneMult = 1.01;
  }

  // Law 1(c): Real defense mitigation (AD mitigated by AR, AP mitigated by MR, True ignores 100%)
  const arMit = 100 / (100 + Math.max(0, input.targetAr));
  const mrMit = 100 / (100 + Math.max(0, input.targetMr));
  let physDmg = adPool * arMit * finalZoneMult;
  let magicDmg = apPool * mrMit * finalZoneMult;
  let trueDmg = truePool * finalZoneMult;

  // Law 1(d): Deterministic crit by exact hit count (+0.6x per 10% crit attribute, 0..200%)
  const clampedCritChance = Math.max(0, Math.min(100, input.critChancePct));
  const critInterval = clampedCritChance > 0 ? Math.max(1, Math.round(100 / clampedCritChance)) : 0;
  const safeCount = Math.max(1, Math.floor(input.attackCount));
  const isCrit = critInterval > 0 && safeCount % critInterval === 0;
  const clampedCritAttr = Math.max(0, Math.min(200, input.critDamagePct));
  const critMultiplier = isCrit ? Number((1 + (clampedCritAttr / 10) * 0.6).toFixed(2)) : 1;

  physDmg *= critMultiplier;
  magicDmg *= critMultiplier;
  trueDmg *= critMultiplier;

  const roundedPhys = Math.round(physDmg);
  const roundedMagic = Math.round(magicDmg);
  const roundedTrue = Math.round(trueDmg);
  const totalDamage = Math.max(1, roundedPhys + roundedMagic + roundedTrue);

  // Law 1(b): Headshot 5% real stun chance
  const stunRoll = input.stunRoll ?? 0.5;
  const stunned = zone === 'head' && stunRoll < 0.05;

  return {
    hit: true,
    outOfRange: false,
    distanceUnits: Number(distanceUnits.toFixed(2)),
    distanceBlocks,
    zone,
    zoneLabel: ZONE_LABELS_PT[zone],
    isBackstab,
    isCrit,
    critMultiplier,
    stunned,
    physDamage: roundedPhys,
    magicDamage: roundedMagic,
    trueDamage: roundedTrue,
    totalDamage,
  };
}

export type EnemyAwarenessState = 'patrol' | 'alert' | 'combat';

/**
 * Evaluates whether a 3D enemy spots the player or hears weapon/sprint noise in Blocks.
 */
export function evaluateEnemyAwareness(params: {
  enemyX: number;
  enemyZ: number;
  playerX: number;
  playerZ: number;
  visionRangeBlocks: number;
  noiseThresholdBlocks: number;
  playerNoiseBlocks: number;
  wasDamagedRecently: boolean;
}): EnemyAwarenessState {
  if (params.wasDamagedRecently) return 'combat';
  const distBlocks = worldUnitsToBlocks(
    Math.hypot(params.playerX - params.enemyX, params.playerZ - params.enemyZ),
  );
  if (distBlocks <= params.visionRangeBlocks) {
    return 'combat';
  }
  const effectiveNoiseRange = Math.max(0, params.playerNoiseBlocks);
  if (effectiveNoiseRange > 0 && distBlocks <= Math.max(effectiveNoiseRange, params.noiseThresholdBlocks)) {
    return distBlocks <= effectiveNoiseRange ? 'combat' : 'alert';
  }
  return 'patrol';
}

// ============================================================================
// PERSISTÊNCIA LOCAL & EXPORTAÇÃO / IMPORTAÇÃO JSON PARA GITHUB
// ============================================================================

export function serializeEngineProject(project: AporiaEngineProjectV1): string {
  const stamped: AporiaEngineProjectV1 = {
    ...project,
    schemaVersion: 1,
    updatedAtIso: new Date().toISOString(),
  };
  return JSON.stringify(stamped, null, 2);
}

export function parseEngineProjectJson(raw: string): AporiaEngineProjectV1 | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AporiaEngineProjectV1> | null;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
      return null;
    }
    const defaults = createDefaultEngineProject();
    const cameraPerspective: CameraPerspective =
      parsed.cameraPerspective === 'third_person' ? 'third_person' : 'first_person';

    const mergedRecipes: Record<string, Character3DRecipe> = { ...defaults.characterRecipes };
    if (parsed.characterRecipes && typeof parsed.characterRecipes === 'object') {
      for (const [k, rec] of Object.entries(parsed.characterRecipes)) {
        if (!rec || typeof rec !== 'object') continue;
        mergedRecipes[k] = {
          ...createDefaultCharacterRecipe(k, rec.displayName ?? k, rec.heightMeters ?? 1.91),
          ...rec,
          charId: k,
          morphWeights: rec.morphWeights && typeof rec.morphWeights === 'object' ? rec.morphWeights : {},
          attachments: Array.isArray(rec.attachments) ? rec.attachments : [],
        };
      }
    }

    const mergedAudio = { ...defaults.audioSlots };
    if (parsed.audioSlots && typeof parsed.audioSlots === 'object') {
      for (const slotId of Object.keys(mergedAudio) as AudioSlotId[]) {
        const entry = parsed.audioSlots[slotId];
        if (entry && typeof entry === 'object') {
          mergedAudio[slotId] = {
            ...mergedAudio[slotId],
            ...entry,
            slotId,
          };
        }
      }
    }

    return {
      schemaVersion: 1,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : defaults.updatedAtIso,
      cameraPerspective,
      characterRecipes: mergedRecipes,
      customProps: Array.isArray(parsed.customProps) ? parsed.customProps : [],
      customLights: Array.isArray(parsed.customLights) ? parsed.customLights : [],
      customPortals: Array.isArray(parsed.customPortals) ? parsed.customPortals : [],
      worldActors: Array.isArray(parsed.worldActors) ? parsed.worldActors : defaults.worldActors,
      audioSlots: mergedAudio,
      registeredGithubAssets: Array.isArray(parsed.registeredGithubAssets)
        ? parsed.registeredGithubAssets
        : [],
    };
  } catch {
    return null;
  }
}

export function loadEngineProjectFromStorage(): AporiaEngineProjectV1 {
  if (typeof window === 'undefined') return createDefaultEngineProject();
  try {
    const raw = window.localStorage.getItem(APORIA_ENGINE_STORAGE_KEY);
    if (!raw) return createDefaultEngineProject();
    return parseEngineProjectJson(raw) ?? createDefaultEngineProject();
  } catch {
    return createDefaultEngineProject();
  }
}

export function saveEngineProjectToStorage(project: AporiaEngineProjectV1): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(APORIA_ENGINE_STORAGE_KEY, serializeEngineProject(project));
    return true;
  } catch {
    return false;
  }
}

/**
 * Helper to generate short unique IDs for editor props/lights/actors.
 */
export function makeEngineEntityId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
