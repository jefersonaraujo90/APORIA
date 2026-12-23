/**
 * APORIA — Pacote Curado de Assets 3D & Áudio do Repositório GitHub
 * Organiza de forma limpa, categorizada e pronta para uso em runtime:
 *  - 2 Modelos-Base de Personagens 3D Rigged (.glb): Humanoide PSX e Cavaleiro Negro
 *  - 7 Presets de Monstros/NPCs 3D Animados (.glb Dimtorch + Cavaleiro)
 *  - 18 Peças Modulares de Masmorra, Props & Galpão Industrial v2 (.glb)
 *  - 16 Armas 3D Reais (.glb Fantasy + Dimtorch + Pistola Pesada Malorian .fbx)
 *  - 15 Efeitos Sonoros de Combate/Masmorra (.mp3) & 8 Trilhas Sonoras Dark Fantasy (.m4a)
 */

import type { PsxZoneId, PsxWeaponFinishId } from './psxAssets';
import type { RankedWeaponItem } from './widCatalogV58';

export type AporiaWeapon3DCategory = 'firearm' | 'blade' | 'polearm' | 'blunt_arcane';

export interface AporiaCharacterBasePreset {
  id: 'simple_psx_humanoid' | 'knight_psx';
  label: string;
  subtitle: string;
  modelUrl: string;
  fileName: string;
  defaultClip: string;
  recommendedFor: string;
}

export const APORIA_CHARACTER_BASE_PRESETS: readonly AporiaCharacterBasePreset[] = [
  {
    id: 'simple_psx_humanoid',
    label: 'Humanoide Base PSX',
    subtitle: 'Malha humanoide articulada leve (169 KB) com UV pronta para customização de cor',
    modelUrl: '/assets/aporia3d/characters/simple-character-psx.glb',
    fileName: 'simple-character-psx.glb',
    defaultClip: '',
    recommendedFor: 'Samira, Ari, Pérola, Alyssa, Jonas e NPCs civis',
  },
  {
    id: 'knight_psx',
    label: 'Cavaleiro Negro 3D',
    subtitle: 'Armadura gótica articulada (138 KB) com animações k_idle e k_walk embutidas',
    modelUrl: '/assets/aporia3d/characters/knight.glb',
    fileName: 'knight.glb',
    defaultClip: 'k_idle',
    recommendedFor: 'Alcyone (Cavaleiro Negro) e Guardas de Elite',
  },
] as const;

export type AporiaMonsterPresetId =
  | 'skeleton_warrior_grave'
  | 'skeleton_warrior_bone'
  | 'goblin_cave'
  | 'goblin_green'
  | 'giant_rat_brown'
  | 'giant_rat_plague'
  | 'knight_guard';

export interface AporiaMonsterPresetSpec {
  id: AporiaMonsterPresetId;
  label: string;
  roleTitle: string;
  modelUrl: string;
  heightU: number;
  idleClip: string;
  walkClip: string;
  attackClip: string;
  defaultHp: number;
  defaultAd: number;
  defaultAp: number;
  defaultAr: number;
  defaultMr: number;
  defaultGold: number;
}

export const APORIA_MONSTER_PRESETS: readonly AporiaMonsterPresetSpec[] = [
  {
    id: 'skeleton_warrior_grave',
    label: 'Guardião da Cripta (3D)',
    roleTitle: 'Esqueleto Armado · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/skeleton_warrior_grave.glb',
    heightU: 4.3,
    idleClip: 'Idle',
    walkClip: 'Walk',
    attackClip: 'Attack',
    defaultHp: 230,
    defaultAd: 28,
    defaultAp: 14,
    defaultAr: 20,
    defaultMr: 14,
    defaultGold: 75,
  },
  {
    id: 'skeleton_warrior_bone',
    label: 'Guerreiro Esqueleto (3D)',
    roleTitle: 'Sentinela Ósseo · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/skeleton_warrior_bone.glb',
    heightU: 4.2,
    idleClip: 'Idle',
    walkClip: 'Walk',
    attackClip: 'Attack',
    defaultHp: 195,
    defaultAd: 24,
    defaultAp: 8,
    defaultAr: 16,
    defaultMr: 10,
    defaultGold: 60,
  },
  {
    id: 'goblin_cave',
    label: 'Goblin das Cavernas (3D)',
    roleTitle: 'Emboscador · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/goblin_cave.glb',
    heightU: 2.7,
    idleClip: 'Idle',
    walkClip: 'Run',
    attackClip: 'Attack',
    defaultHp: 145,
    defaultAd: 22,
    defaultAp: 6,
    defaultAr: 10,
    defaultMr: 8,
    defaultGold: 45,
  },
  {
    id: 'goblin_green',
    label: 'Goblin Saqueador (3D)',
    roleTitle: 'Invasor Ágil · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/goblin_green.glb',
    heightU: 2.75,
    idleClip: 'Idle',
    walkClip: 'Run',
    attackClip: 'Attack',
    defaultHp: 160,
    defaultAd: 25,
    defaultAp: 6,
    defaultAr: 12,
    defaultMr: 8,
    defaultGold: 52,
  },
  {
    id: 'giant_rat_brown',
    label: 'Rato Gigante de Esgoto (3D)',
    roleTitle: 'Fera Subterrânea · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/giant_rat_brown.glb',
    heightU: 1.5,
    idleClip: 'Idle',
    walkClip: 'Run',
    attackClip: 'Attack',
    defaultHp: 110,
    defaultAd: 18,
    defaultAp: 4,
    defaultAr: 6,
    defaultMr: 6,
    defaultGold: 30,
  },
  {
    id: 'giant_rat_plague',
    label: 'Rato da Peste (3D)',
    roleTitle: 'Vetor Tóxico · Dimtorch',
    modelUrl: '/assets/aporia3d/monsters/giant_rat_plague.glb',
    heightU: 1.6,
    idleClip: 'Idle',
    walkClip: 'Run',
    attackClip: 'Attack',
    defaultHp: 135,
    defaultAd: 20,
    defaultAp: 16,
    defaultAr: 8,
    defaultMr: 12,
    defaultGold: 42,
  },
  {
    id: 'knight_guard',
    label: 'Cavaleiro da Guarda (3D)',
    roleTitle: 'Sentinela de Armadura · PSX',
    modelUrl: '/assets/aporia3d/characters/knight.glb',
    heightU: 4.4,
    idleClip: 'k_idle',
    walkClip: 'k_walk',
    attackClip: 'k_walk',
    defaultHp: 340,
    defaultAd: 36,
    defaultAp: 16,
    defaultAr: 32,
    defaultMr: 20,
    defaultGold: 120,
  },
] as const;

export const APORIA_MONSTER_PRESETS_MAP: Record<AporiaMonsterPresetId, AporiaMonsterPresetSpec> =
  Object.fromEntries(APORIA_MONSTER_PRESETS.map((m) => [m.id, m])) as Record<
    AporiaMonsterPresetId,
    AporiaMonsterPresetSpec
  >;

export interface AporiaGithubWeapon3DSpec {
  weaponId: string;
  shortLabel: string;
  category: AporiaWeapon3DCategory;
  modelUrl: string;
  format: 'glb' | 'fbx';
  textureUrl?: string;
  defaultFinish: PsxWeaponFinishId;
  viewmodelRotation: [number, number, number];
  viewmodelOffset: [number, number, number];
  viewmodelScale: number;
  showcaseRotation: [number, number, number];
  showcaseScale: number;
  item: RankedWeaponItem;
}

function makeWeaponItem(opts: {
  id: string;
  name: string;
  tier: string;
  owner: string;
  weightKg: number;
  eneWeightKg: number;
  rangeBlocks: number;
  adBonus: number;
  apBonus: number;
  arBonus: number;
  noiseModBlocks: number;
  costGold: number;
  modelNote: string;
  conditionSummary: string;
  desc: string;
}): RankedWeaponItem {
  return {
    id: opts.id,
    rank: 0,
    faixa: 2,
    faixaTitle: 'Arsenal 3D GitHub — Peça Real Importada',
    name: opts.name,
    tier: opts.tier,
    owner: opts.owner,
    weightKg: opts.weightKg,
    eneWeightKg: opts.eneWeightKg,
    rangeBlocks: opts.rangeBlocks,
    adBonus: opts.adBonus,
    apBonus: opts.apBonus,
    arBonus: opts.arBonus,
    noiseModBlocks: opts.noiseModBlocks,
    costGold: opts.costGold,
    conditionSummary: opts.conditionSummary,
    fixed: [
      { k: 'Modelo 3D Real', v: opts.modelNote },
      { k: 'Alcance Real', v: `${opts.rangeBlocks} Blocos` },
      { k: 'Peso / ENE', v: `${opts.weightKg} kg Físico • ${opts.eneWeightKg} ENE` },
      { k: 'Bônus de Combate', v: `+${opts.adBonus} AD • +${opts.apBonus} AP • +${opts.arBonus} AR` },
    ],
    hex: [
      { l: 'Letalidade', v: Math.min(98, 42 + opts.adBonus) },
      { l: 'Alcance', v: Math.min(96, Math.round(opts.rangeBlocks * 7)) },
      { l: 'Técnica', v: Math.min(95, 65 + Math.round(opts.apBonus * 0.6)) },
      { l: 'Controle', v: Math.max(40, 88 - Math.round(opts.weightKg * 5)) },
      { l: 'Furtividade', v: Math.max(18, 92 - opts.noiseModBlocks * 4) },
      { l: 'Defesa', v: Math.min(95, 32 + opts.arBonus * 4) },
    ],
    bars: [
      { n: 'Dano Físico (AD)', p: Math.min(1000, opts.adBonus * 16) },
      { n: 'Condução ENE (AP)', p: Math.min(1000, 260 + opts.apBonus * 16) },
      { n: 'Guarda & Aparo (AR)', p: Math.min(1000, 320 + opts.arBonus * 45) },
    ],
    desc: opts.desc,
  };
}

export const APORIA_GITHUB_WEAPONS_3D: readonly AporiaGithubWeapon3DSpec[] = [
  {
    weaponId: 'malorian_heavy_pistol',
    shortLabel: 'Malorian',
    category: 'firearm',
    modelUrl: '/assets/aporia3d/weapons/malorian/Malorian.fbx',
    format: 'fbx',
    textureUrl: '/assets/aporia3d/weapons/malorian/Malorian_Base.png',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [0.04, Math.PI * 0.5 - 0.08, 0.02],
    viewmodelOffset: [0.32, -0.26, -0.66],
    viewmodelScale: 0.42,
    showcaseRotation: [0.06, 0.35, 0],
    showcaseScale: 2.35,
    item: makeWeaponItem({
      id: 'malorian_heavy_pistol',
      name: 'Pistola Pesada Malorian (3D)',
      tier: 'S-',
      owner: 'Arsenal 3D GitHub · Borineya Elite',
      weightKg: 2.3,
      eneWeightKg: 4,
      rangeBlocks: 13.0,
      adBonus: 44,
      apBonus: 14,
      arBonus: 1,
      noiseModBlocks: 15,
      costGold: 520,
      modelNote: 'Malorian.fbx + Textura PBR',
      conditionSummary: 'Calibre pesado de precisão longa · Alto impacto perfurante',
      desc: 'Pistola pesada de engenharia avançada trazida da fronteira de Borineya. Combina cadência firme com perfuração de armadura.',
    }),
  },
  {
    weaponId: 'katana_aenara_3d',
    shortLabel: 'Katana',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/katana_low.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.34, -0.22, 0.18],
    viewmodelOffset: [0.36, -0.4, -0.74],
    viewmodelScale: 0.82,
    showcaseRotation: [0.08, 0.35, -0.32],
    showcaseScale: 2.6,
    item: makeWeaponItem({
      id: 'katana_aenara_3d',
      name: 'Katana de Corte Rápido (3D)',
      tier: 'A+',
      owner: 'Arsenal 3D GitHub · Lâminas',
      weightKg: 1.6,
      eneWeightKg: 5,
      rangeBlocks: 4.1,
      adBonus: 40,
      apBonus: 16,
      arBonus: 3,
      noiseModBlocks: 1,
      costGold: 360,
      modelNote: 'katana_low.glb (Textura Embutida)',
      conditionSummary: 'Saque veloz · Baixo peso e precisão cirúrgica em pontos anatômicos',
      desc: 'Lâmina curva forjada para micro-espaçamento e cortes limpos na velocidade da Dança de ENE.',
    }),
  },
  {
    weaponId: 'montante_cavaleiro_3d',
    shortLabel: 'Montante',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/knights_longsword_low.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.36, -0.24, 0.2],
    viewmodelOffset: [0.38, -0.42, -0.76],
    viewmodelScale: 0.86,
    showcaseRotation: [0.06, 0.35, -0.28],
    showcaseScale: 2.6,
    item: makeWeaponItem({
      id: 'montante_cavaleiro_3d',
      name: 'Espada Longa do Cavaleiro (3D)',
      tier: 'A',
      owner: 'Arsenal 3D GitHub · Cidadela',
      weightKg: 3.1,
      eneWeightKg: 6,
      rangeBlocks: 4.4,
      adBonus: 45,
      apBonus: 12,
      arBonus: 6,
      noiseModBlocks: 3,
      costGold: 340,
      modelNote: 'knights_longsword_low.glb',
      conditionSummary: 'Equilíbrio entre dano cortante e guarda defensiva de cavaleiro',
      desc: 'Espada longa medieval de aço temperado com guarda larga para aparo de eixo contra golpes pesados.',
    }),
  },
  {
    weaponId: 'espada_cristal_ene_3d',
    shortLabel: 'Cristal ENE',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/crystal_greatsword_low.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.38, -0.24, 0.22],
    viewmodelOffset: [0.4, -0.46, -0.78],
    viewmodelScale: 0.92,
    showcaseRotation: [0.06, 0.35, -0.25],
    showcaseScale: 2.65,
    item: makeWeaponItem({
      id: 'espada_cristal_ene_3d',
      name: 'Montante de Cristal ENE (3D)',
      tier: 'S',
      owner: 'Arsenal 3D GitHub · Dimensão Arcana',
      weightKg: 4.8,
      eneWeightKg: 14,
      rangeBlocks: 5.0,
      adBonus: 42,
      apBonus: 36,
      arBonus: 5,
      noiseModBlocks: 4,
      costGold: 590,
      modelNote: 'crystal_greatsword_low.glb',
      conditionSummary: 'Condutor cristalino de altíssimo AP · Exige 14 kg de carga em ENE',
      desc: 'Espada monumental esculpida em cristal condutor que amplifica dano espiritual [AP] a cada golpe.',
    }),
  },
  {
    weaponId: 'florete_duelista_3d',
    shortLabel: 'Florete',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/duelists_rapier_low.glb',
    format: 'glb',
    defaultFinish: 'ouro_velho',
    viewmodelRotation: [-0.28, -0.18, 0.16],
    viewmodelOffset: [0.34, -0.34, -0.72],
    viewmodelScale: 0.8,
    showcaseRotation: [0.06, 0.35, -0.3],
    showcaseScale: 2.55,
    item: makeWeaponItem({
      id: 'florete_duelista_3d',
      name: 'Florete do Duelista (3D)',
      tier: 'A',
      owner: 'Arsenal 3D GitHub · Sunavesta',
      weightKg: 1.2,
      eneWeightKg: 3,
      rangeBlocks: 4.0,
      adBonus: 34,
      apBonus: 14,
      arBonus: 4,
      noiseModBlocks: 1,
      costGold: 310,
      modelNote: 'duelists_rapier_low.glb',
      conditionSummary: 'Estocadas de altíssima precisão na Cabeça e Braços',
      desc: 'Lâmina esguia de cesto ornamentado feita para perfurar frestas de armadura com leveza total.',
    }),
  },
  {
    weaponId: 'adaga_sombras_3d',
    shortLabel: 'Adaga Sombria',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/rogues_dagger_low.glb',
    format: 'glb',
    defaultFinish: 'oxidado',
    viewmodelRotation: [-0.4, -0.28, 0.22],
    viewmodelOffset: [0.32, -0.32, -0.62],
    viewmodelScale: 0.56,
    showcaseRotation: [0.08, 0.35, -0.35],
    showcaseScale: 2.35,
    item: makeWeaponItem({
      id: 'adaga_sombras_3d',
      name: 'Adaga do Ladino (3D)',
      tier: 'A-',
      owner: 'Arsenal 3D GitHub · Furtividade',
      weightKg: 0.6,
      eneWeightKg: 2,
      rangeBlocks: 2.3,
      adBonus: 31,
      apBonus: 14,
      arBonus: 1,
      noiseModBlocks: 0,
      costGold: 260,
      modelNote: 'rogues_dagger_low.glb',
      conditionSummary: '0 Ruído · Bônus natural de emboscada pelas Costas',
      desc: 'Adaga leve de aço fosco projetada para aproximação silenciosa e golpes críticos pelas costas.',
    }),
  },
  {
    weaponId: 'espada_dimtorch_3d',
    shortLabel: 'Espada Dimtorch',
    category: 'blade',
    modelUrl: '/assets/aporia3d/weapons/fp_sword_arming_pickup.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.36, -0.22, 0.2],
    viewmodelOffset: [0.36, -0.4, -0.74],
    viewmodelScale: 0.82,
    showcaseRotation: [0.06, 0.35, -0.28],
    showcaseScale: 2.5,
    item: makeWeaponItem({
      id: 'espada_dimtorch_3d',
      name: 'Espada de Masmorra Dimtorch (3D)',
      tier: 'B+',
      owner: 'Arsenal 3D GitHub · Catacumbas',
      weightKg: 2.4,
      eneWeightKg: 4,
      rangeBlocks: 3.8,
      adBonus: 36,
      apBonus: 10,
      arBonus: 4,
      noiseModBlocks: 2,
      costGold: 240,
      modelNote: 'fp_sword_arming_pickup.glb (PSX)',
      conditionSummary: 'Espada de uma mão confiável para combates em corredores estreitos',
      desc: 'Espada clássica de masmorra em estilo PSX, ideal para combinar com tocha ou escudo.',
    }),
  },
  {
    weaponId: 'foice_ceifeiro_3d',
    shortLabel: 'Foice',
    category: 'polearm',
    modelUrl: '/assets/aporia3d/weapons/reapers_scythe_low.glb',
    format: 'glb',
    defaultFinish: 'carmesim',
    viewmodelRotation: [-0.32, -0.22, 0.22],
    viewmodelOffset: [0.42, -0.48, -0.82],
    viewmodelScale: 0.96,
    showcaseRotation: [0.06, 0.35, -0.22],
    showcaseScale: 2.7,
    item: makeWeaponItem({
      id: 'foice_ceifeiro_3d',
      name: 'Foice do Ceifeiro (3D)',
      tier: 'S-',
      owner: 'Arsenal 3D GitHub · Ocultismo',
      weightKg: 4.2,
      eneWeightKg: 10,
      rangeBlocks: 5.6,
      adBonus: 48,
      apBonus: 26,
      arBonus: 2,
      noiseModBlocks: 4,
      costGold: 540,
      modelNote: 'reapers_scythe_low.glb',
      conditionSummary: 'Alcance estendido (5.6 Bl) · Ceifa física e espiritual combinada',
      desc: 'Foice gótica de haste longa capaz de atingir inimigos além do alcance de espadas comuns.',
    }),
  },
  {
    weaponId: 'machado_lua_gemea_3d',
    shortLabel: 'Machado Duplo',
    category: 'polearm',
    modelUrl: '/assets/aporia3d/weapons/twin_moon_battle_axe_low.glb',
    format: 'glb',
    defaultFinish: 'oxidado',
    viewmodelRotation: [-0.34, -0.24, 0.2],
    viewmodelOffset: [0.42, -0.46, -0.8],
    viewmodelScale: 0.94,
    showcaseRotation: [0.06, 0.35, -0.22],
    showcaseScale: 2.65,
    item: makeWeaponItem({
      id: 'machado_lua_gemea_3d',
      name: 'Machado Lua Gêmea (3D)',
      tier: 'A+',
      owner: 'Arsenal 3D GitHub · Draktã',
      weightKg: 5.4,
      eneWeightKg: 8,
      rangeBlocks: 4.8,
      adBonus: 56,
      apBonus: 10,
      arBonus: 4,
      noiseModBlocks: 5,
      costGold: 460,
      modelNote: 'twin_moon_battle_axe_low.glb',
      conditionSummary: 'Dano físico brutal (+56 AD) · Peso elevado exige vigor alto',
      desc: 'Machado de batalha de lâmina dupla forjado para estilhaçar escudos e armaduras pesadas.',
    }),
  },
  {
    weaponId: 'alabarda_imperial_3d',
    shortLabel: 'Alabarda',
    category: 'polearm',
    modelUrl: '/assets/aporia3d/weapons/halberd_low.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.3, -0.2, 0.18],
    viewmodelOffset: [0.42, -0.48, -0.84],
    viewmodelScale: 0.98,
    showcaseRotation: [0.06, 0.35, -0.2],
    showcaseScale: 2.75,
    item: makeWeaponItem({
      id: 'alabarda_imperial_3d',
      name: 'Alabarda Imperial de Draktã (3D)',
      tier: 'A+',
      owner: 'Arsenal 3D GitHub · Guarda Real',
      weightKg: 4.9,
      eneWeightKg: 6,
      rangeBlocks: 6.0,
      adBonus: 49,
      apBonus: 12,
      arBonus: 6,
      noiseModBlocks: 4,
      costGold: 440,
      modelNote: 'halberd_low.glb',
      conditionSummary: 'Maior alcance corpo a corpo (6.0 Bl) · Controle de distância',
      desc: 'Arma de haste da guarda de Draktã combinando ponta de lança e machado de corte.',
    }),
  },
  {
    weaponId: 'tridente_mares_3d',
    shortLabel: 'Tridente',
    category: 'polearm',
    modelUrl: '/assets/aporia3d/weapons/tidal_trident_low.glb',
    format: 'glb',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.3, -0.2, 0.18],
    viewmodelOffset: [0.4, -0.46, -0.82],
    viewmodelScale: 0.94,
    showcaseRotation: [0.06, 0.35, -0.22],
    showcaseScale: 2.7,
    item: makeWeaponItem({
      id: 'tridente_mares_3d',
      name: 'Tridente das Marés (3D)',
      tier: 'A',
      owner: 'Arsenal 3D GitHub · Costa de Aenara',
      weightKg: 3.7,
      eneWeightKg: 9,
      rangeBlocks: 5.4,
      adBonus: 41,
      apBonus: 24,
      arBonus: 5,
      noiseModBlocks: 3,
      costGold: 420,
      modelNote: 'tidal_trident_low.glb',
      conditionSummary: 'Alcance de haste + condução elementar de ENE',
      desc: 'Tridente ritualístico usado por vigias costeiros para canalizar rajadas de ENE.',
    }),
  },
  {
    weaponId: 'martelo_guerra_3d',
    shortLabel: 'Martelo',
    category: 'blunt_arcane',
    modelUrl: '/assets/aporia3d/weapons/warhammer_low.glb',
    format: 'glb',
    defaultFinish: 'oxidado',
    viewmodelRotation: [-0.34, -0.24, 0.2],
    viewmodelOffset: [0.4, -0.44, -0.78],
    viewmodelScale: 0.9,
    showcaseRotation: [0.06, 0.35, -0.24],
    showcaseScale: 2.6,
    item: makeWeaponItem({
      id: 'martelo_guerra_3d',
      name: 'Martelo de Guerra Pesado (3D)',
      tier: 'A+',
      owner: 'Arsenal 3D GitHub · Forja',
      weightKg: 5.8,
      eneWeightKg: 6,
      rangeBlocks: 4.2,
      adBonus: 58,
      apBonus: 8,
      arBonus: 5,
      noiseModBlocks: 6,
      costGold: 450,
      modelNote: 'warhammer_low.glb',
      conditionSummary: 'Esmagamento máximo contra armaduras (+58 AD)',
      desc: 'Cabeça maciça de ferro forjado feita para quebrar postura e esmagar blindagens.',
    }),
  },
  {
    weaponId: 'estrela_manha_3d',
    shortLabel: 'Estrela Manhã',
    category: 'blunt_arcane',
    modelUrl: '/assets/aporia3d/weapons/morning_star_low.glb',
    format: 'glb',
    defaultFinish: 'oxidado',
    viewmodelRotation: [-0.36, -0.24, 0.22],
    viewmodelOffset: [0.36, -0.4, -0.74],
    viewmodelScale: 0.82,
    showcaseRotation: [0.06, 0.35, -0.26],
    showcaseScale: 2.55,
    item: makeWeaponItem({
      id: 'estrela_manha_3d',
      name: 'Estrela da Manhã (3D)',
      tier: 'A-',
      owner: 'Arsenal 3D GitHub · Inquisição',
      weightKg: 3.6,
      eneWeightKg: 4,
      rangeBlocks: 3.6,
      adBonus: 46,
      apBonus: 10,
      arBonus: 3,
      noiseModBlocks: 4,
      costGold: 330,
      modelNote: 'morning_star_low.glb',
      conditionSummary: 'Espinhos perfurantes de impacto médio-curto',
      desc: 'Maça com cravos de ferro usada em combates cerrados dentro de criptas.',
    }),
  },
  {
    weaponId: 'cajado_arcano_3d',
    shortLabel: 'Cajado ENE',
    category: 'blunt_arcane',
    modelUrl: '/assets/aporia3d/weapons/wizards_staff_low.glb',
    format: 'glb',
    defaultFinish: 'ouro_velho',
    viewmodelRotation: [-0.28, -0.2, 0.16],
    viewmodelOffset: [0.38, -0.46, -0.8],
    viewmodelScale: 0.94,
    showcaseRotation: [0.06, 0.35, -0.22],
    showcaseScale: 2.7,
    item: makeWeaponItem({
      id: 'cajado_arcano_3d',
      name: 'Cajado Arcano de Aenara (3D)',
      tier: 'S-',
      owner: 'Arsenal 3D GitHub · Condução ENE',
      weightKg: 2.1,
      eneWeightKg: 12,
      rangeBlocks: 10.5,
      adBonus: 18,
      apBonus: 54,
      arBonus: 4,
      noiseModBlocks: 4,
      costGold: 510,
      modelNote: 'wizards_staff_low.glb',
      conditionSummary: 'Disparo espiritual de longo alcance (10.5 Bl) · +54 AP',
      desc: 'Cajado entalhado com núcleo canalizador capaz de projetar descargas de ENE à distância.',
    }),
  },
  {
    weaponId: 'escudo_redondo_3d',
    shortLabel: 'Escudo',
    category: 'blunt_arcane',
    modelUrl: '/assets/aporia3d/weapons/fp_shield_round_pickup.glb',
    format: 'glb',
    defaultFinish: 'oxidado',
    viewmodelRotation: [0.08, -0.45, 0.06],
    viewmodelOffset: [0.34, -0.34, -0.68],
    viewmodelScale: 0.72,
    showcaseRotation: [0.08, 0.35, 0],
    showcaseScale: 2.4,
    item: makeWeaponItem({
      id: 'escudo_redondo_3d',
      name: 'Escudo Redondo de Masmorra (3D)',
      tier: 'B+',
      owner: 'Arsenal 3D GitHub · Defesa',
      weightKg: 3.9,
      eneWeightKg: 2,
      rangeBlocks: 2.4,
      adBonus: 22,
      apBonus: 4,
      arBonus: 18,
      noiseModBlocks: 2,
      costGold: 230,
      modelNote: 'fp_shield_round_pickup.glb (Dimtorch)',
      conditionSummary: 'Máxima proteção física (+18 AR) · Golpe de encontro com escudo',
      desc: 'Escudo redondo reforçado com aros de ferro enferrujado, ideal para bloquear emboscadas.',
    }),
  },
  {
    weaponId: 'tocha_masmorra_3d',
    shortLabel: 'Tocha',
    category: 'blunt_arcane',
    modelUrl: '/assets/aporia3d/weapons/fp_torch_pickup.glb',
    format: 'glb',
    defaultFinish: 'ouro_velho',
    viewmodelRotation: [-0.26, -0.18, 0.14],
    viewmodelOffset: [0.34, -0.34, -0.64],
    viewmodelScale: 0.68,
    showcaseRotation: [0.08, 0.35, -0.22],
    showcaseScale: 2.4,
    item: makeWeaponItem({
      id: 'tocha_masmorra_3d',
      name: 'Tocha de Masmorra (3D)',
      tier: 'B',
      owner: 'Arsenal 3D GitHub · Exploração',
      weightKg: 1.1,
      eneWeightKg: 0,
      rangeBlocks: 2.6,
      adBonus: 18,
      apBonus: 20,
      arBonus: 1,
      noiseModBlocks: 1,
      costGold: 120,
      modelNote: 'fp_torch_pickup.glb (Dimtorch)',
      conditionSummary: 'Ilumina masmorras escuras e causa dano ígneo espiritual (+20 AP)',
      desc: 'Tocha de madeira resinada das catacumbas Dimtorch para iluminar corredores e afastar criaturas.',
    }),
  },
] as const;

export const APORIA_GITHUB_WEAPONS_SPEC_MAP: Record<string, AporiaGithubWeapon3DSpec> =
  Object.fromEntries(APORIA_GITHUB_WEAPONS_3D.map((w) => [w.weaponId, w]));

export const APORIA_GITHUB_WEAPONS_MAP: Record<string, RankedWeaponItem> = Object.fromEntries(
  APORIA_GITHUB_WEAPONS_3D.map((w) => [w.weaponId, w.item]),
);

export interface AporiaGithubOstTrack {
  id: string;
  title: string;
  mood: string;
  url: string;
  recommendedZone?: PsxZoneId;
}

export const APORIA_GITHUB_OST_CATALOG: readonly AporiaGithubOstTrack[] = [
  {
    id: 'ost_dark_forest',
    title: 'Dark Forest',
    mood: 'Exploração · Floresta de Yavanna',
    url: '/assets/aporia3d/audio/ost/Dark Forest.m4a',
    recommendedZone: 'floresta_yavanna',
  },
  {
    id: 'ost_gates',
    title: 'Gates',
    mood: 'Cidadela · Portões de Sunavesta',
    url: '/assets/aporia3d/audio/ost/Gates.m4a',
    recommendedZone: 'cidadela_sunavesta',
  },
  {
    id: 'ost_deep',
    title: 'Deep',
    mood: 'Ruínas · Palácio de Draktã',
    url: '/assets/aporia3d/audio/ost/Deep.m4a',
    recommendedZone: 'palacio_drakta',
  },
  {
    id: 'ost_powerbox',
    title: 'Powerbox',
    mood: 'Industrial · Distrito de Borineya',
    url: '/assets/aporia3d/audio/ost/Powerbox.m4a',
    recommendedZone: 'distrito_borineya',
  },
  {
    id: 'ost_doom',
    title: 'Doom Approaches',
    mood: 'Tensão · Combate & Emboscada',
    url: '/assets/aporia3d/audio/ost/Doom Approaches.m4a',
  },
  {
    id: 'ost_mystery',
    title: 'Mystery',
    mood: 'Investigação · Noite & Segredos',
    url: '/assets/aporia3d/audio/ost/Mystery.m4a',
  },
  {
    id: 'ost_prayers',
    title: 'Say Your Prayers',
    mood: 'Chefe · Criptas & Rituais',
    url: '/assets/aporia3d/audio/ost/Say Your Prayers.m4a',
  },
  {
    id: 'ost_nostalgic',
    title: 'Nostalgic',
    mood: 'Memória · Internato Rosewood',
    url: '/assets/aporia3d/audio/ost/Nostalgic.m4a',
  },
] as const;

export const APORIA_GITHUB_SFX_FILES = {
  bladeSlash: '/assets/aporia3d/audio/sfx/sfx_combat_sword_swing_light_01.mp3',
  hitImpact: '/assets/aporia3d/audio/sfx/sfx_combat_blade_flesh_slice_01.mp3',
  shieldBlock: '/assets/aporia3d/audio/sfx/sfx_combat_shield_wood_block_thud_01.mp3',
  monsterAggro: '/assets/aporia3d/audio/sfx/sfx_monster_ghoul_snarl_aggro_01.mp3',
  skeletonRattle: '/assets/aporia3d/audio/sfx/sfx_monster_skeleton_bone_rattle_foley_01.mp3',
  magicFireball: '/assets/aporia3d/audio/sfx/sfx_magic_fireball_cast_whoosh_01.mp3',
  magicHeal: '/assets/aporia3d/audio/sfx/sfx_magic_heal_sanctuary_chime_01.mp3',
  magicIce: '/assets/aporia3d/audio/sfx/sfx_magic_ice_shatter_crystal_01.mp3',
  ambientCatacomb: '/assets/aporia3d/audio/sfx/amb_dungeon_hollow_catacomb_loop.mp3',
  ironGate: '/assets/aporia3d/audio/sfx/sfx_env_heavy_iron_gate_creak_01.mp3',
  secretChime: '/assets/aporia3d/audio/sfx/stinger_secret_discovered_chime_01.mp3',
  goldCoins: '/assets/aporia3d/audio/sfx/sfx_ui_gold_coins_clink_single_01.mp3',
  menuAffirm: '/assets/aporia3d/audio/sfx/sfx_ui_menu_select_affirm_01.mp3',
  potionDrink: '/assets/aporia3d/audio/sfx/sfx_ui_potion_cork_pop_gulp_01.mp3',
} as const;
