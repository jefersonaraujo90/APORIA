/**
 * APORIA — Crônicas de Aenara
 * Catálogo centralizado e física pura dos pacotes 3D PSX importados do repositório oficial:
 *  - 4 Zonas 3D jogáveis de Exploração:
 *      1) Floresta de Yavanna & Altar das Runas
 *      2) Cidadela Medieval de Sunavesta (Texturas do 3D Retro Medieval Fantasy Kit)
 *      3) Ruínas do Palácio de Draktã
 *      4) Distrito Industrial de Borineya (Enriquecido com 3D Retro Plumbing & Wiring)
 *  - 5 Armas 3D PSX reais (.fbx + texturas) integradas à matemática de combate real (Lei 1 & Lei 2):
 *      Revólver, Espingarda Cano Duplo, Escopeta Pump, Espada Longa da Cripta e Adaga de Caça
 *  - 4 Paletas de color grading / harmonização de texturas + Modo de Céu (Atmosférico Sem Emenda / HDRI PSX)
 *  - 4 Acabamentos metálicos/cromáticos (incluindo lâmina ensanguentada real na Adaga PSX)
 *  - Física pura de movimentação FPS em 1ª pessoa (WASD verdadeiro + diagonal normalizada + câmera)
 */

import type { RankedWeaponItem } from './widCatalogV58';

export type PsxZoneId =
  | 'floresta_yavanna'
  | 'cidadela_sunavesta'
  | 'palacio_drakta'
  | 'distrito_borineya';

export type PsxPaletteId =
  | 'gotico_aenara'
  | 'original_psx'
  | 'nevoa_carmesim'
  | 'abismo_noturno';

export type PsxSkyModeId = 'atmospheric' | 'hdri_psx';

export const PSX_SKY_MODES: readonly {
  id: PsxSkyModeId;
  label: string;
  description: string;
}[] = [
  {
    id: 'atmospheric',
    label: 'Atmosférico Sem Emenda',
    description: 'Céu procedural 360° sem costuras, com sol/lua, nuvens e estrelas reais.',
  },
  {
    id: 'hdri_psx',
    label: 'HDRI PSX 360°',
    description: 'Usa os arquivos DAYSKY.hdr / PSX_NIGHTSKY.hdr reais do repositório.',
  },
];

export type PsxWeaponFinishId = 'oxidado' | 'aco_gotico' | 'ouro_velho' | 'carmesim';

export type PsxWeapon3DId =
  | 'revolver_psx_sunavesta'
  | 'espingarda_borineya_psx'
  | 'espingarda_pump_psx'
  | 'espada_cripta_psx'
  | 'adaga_caca_psx';

export interface PsxPaletteSpec {
  id: PsxPaletteId;
  label: string;
  shortLabel: string;
  description: string;
  foliageTint: number;
  stoneTint: number;
  groundTint: number;
  industrialTint: number;
  fogDay: number;
  fogTwilight: number;
  fogNight: number;
  skyTintDay: number;
  skyTintTwilight: number;
  skyTintNight: number;
  keyLightDay: number;
  keyLightTwilight: number;
  keyLightNight: number;
  hemiSky: number;
  hemiGround: number;
  accentGlow: number;
}

export const PSX_COLOR_PALETTES: readonly PsxPaletteSpec[] = [
  {
    id: 'gotico_aenara',
    label: 'Gótico Aenara (Harmonizado)',
    shortLabel: 'Gótico Aenara',
    description:
      'Harmoniza vegetação, pedra e ferro em tons ardósia, pinho sombrio e ouro velho para coesão Dark Fantasy.',
    foliageTint: 0x8ea39a,
    stoneTint: 0xbac3cd,
    groundTint: 0x9aa49e,
    industrialTint: 0xb4bec7,
    fogDay: 0x3b4856,
    fogTwilight: 0x261f2d,
    fogNight: 0x0c131e,
    skyTintDay: 0xc9d4df,
    skyTintTwilight: 0x9c766e,
    skyTintNight: 0x5c7394,
    keyLightDay: 0xf4dec0,
    keyLightTwilight: 0xe6966b,
    keyLightNight: 0x87a9d4,
    hemiSky: 0x829bb8,
    hemiGround: 0x201d1c,
    accentGlow: 0xebd084,
  },
  {
    id: 'original_psx',
    label: 'Original PSX (Natural)',
    shortLabel: 'Original PSX',
    description: 'Mantém as cores originais cruas das texturas PS1/PSX sem filtragem cromática.',
    foliageTint: 0xffffff,
    stoneTint: 0xffffff,
    groundTint: 0xffffff,
    industrialTint: 0xffffff,
    fogDay: 0x7b96ad,
    fogTwilight: 0x4c3745,
    fogNight: 0x101828,
    skyTintDay: 0xffffff,
    skyTintTwilight: 0xd9a88f,
    skyTintNight: 0x9bb2d4,
    keyLightDay: 0xfff5e4,
    keyLightTwilight: 0xffa873,
    keyLightNight: 0x9cb8e6,
    hemiSky: 0xa8c6e0,
    hemiGround: 0x3b352c,
    accentGlow: 0xffd27d,
  },
  {
    id: 'nevoa_carmesim',
    label: 'Lua Sangrenta (Carmesim)',
    shortLabel: 'Lua Sangrenta',
    description: 'Atmosfera do Livro 1 com névoa vinho, brasa âmbar nas árvores e pedra envelhecida.',
    foliageTint: 0x9f7470,
    stoneTint: 0xc2a8a4,
    groundTint: 0x9c7e76,
    industrialTint: 0xb59592,
    fogDay: 0x47262d,
    fogTwilight: 0x36141d,
    fogNight: 0x19090e,
    skyTintDay: 0xd99b96,
    skyTintTwilight: 0xb85959,
    skyTintNight: 0x7a3441,
    keyLightDay: 0xffbfa3,
    keyLightTwilight: 0xf06d5e,
    keyLightNight: 0xc95f70,
    hemiSky: 0xa6636d,
    hemiGround: 0x261214,
    accentGlow: 0xff7c5c,
  },
  {
    id: 'abismo_noturno',
    label: 'Abismo Arcano (Ciano)',
    shortLabel: 'Abismo ENE',
    description: 'Tons noturnos frios com brilho rúnico ciano da Dimensão Arcana sobre ruínas e aço.',
    foliageTint: 0x7498a6,
    stoneTint: 0x9fb8cc,
    groundTint: 0x7a93a1,
    industrialTint: 0x99b3c4,
    fogDay: 0x23384a,
    fogTwilight: 0x172638,
    fogNight: 0x07101c,
    skyTintDay: 0x9ac6de,
    skyTintTwilight: 0x628fb0,
    skyTintNight: 0x497ca3,
    keyLightDay: 0xc7ecff,
    keyLightTwilight: 0x7dc6e8,
    keyLightNight: 0x61b2db,
    hemiSky: 0x67a7c9,
    hemiGround: 0x101c26,
    accentGlow: 0x4ce0f5,
  },
] as const;

export const PSX_PALETTES_MAP: Record<PsxPaletteId, PsxPaletteSpec> = Object.fromEntries(
  PSX_COLOR_PALETTES.map((p) => [p.id, p]),
) as Record<PsxPaletteId, PsxPaletteSpec>;

export interface PsxSkyGradientSpec {
  zenithHex: number;
  midHex: number;
  horizonHex: number;
  nadirHex: number;
  celestialHex: number;
  celestialDir: [number, number, number];
  starIntensity: number;
  cloudOpacity: number;
}

/**
 * Pure sky gradient resolver for the seamless GLSL atmospheric sky dome
 * (zero seams, zero polar distortion, crisp Sun/Moon/Stars for Manhã / Crepúsculo / Noite).
 */
export function getPsxSkyColors(
  paletteId: PsxPaletteId,
  timeOfDay: 'manha' | 'crepusculo' | 'noite',
): PsxSkyGradientSpec {
  if (timeOfDay === 'noite') {
    if (paletteId === 'nevoa_carmesim') {
      return {
        zenithHex: 0x09040a,
        midHex: 0x1e0c18,
        horizonHex: 0x3b1522,
        nadirHex: 0x12060a,
        celestialHex: 0xff8a8a,
        celestialDir: [-0.35, 0.56, -0.75],
        starIntensity: 0.92,
        cloudOpacity: 0.24,
      };
    }
    if (paletteId === 'abismo_noturno') {
      return {
        zenithHex: 0x030812,
        midHex: 0x0b1c2e,
        horizonHex: 0x15354d,
        nadirHex: 0x050d16,
        celestialHex: 0x8ef3ff,
        celestialDir: [0.32, 0.62, -0.71],
        starIntensity: 1.0,
        cloudOpacity: 0.28,
      };
    }
    return {
      zenithHex: 0x050914,
      midHex: 0x101c30,
      horizonHex: 0x20324a,
      nadirHex: 0x0a1019,
      celestialHex: 0xdce8ff,
      celestialDir: [0.34, 0.58, -0.74],
      starIntensity: 0.95,
      cloudOpacity: 0.22,
    };
  }

  if (timeOfDay === 'crepusculo') {
    if (paletteId === 'abismo_noturno') {
      return {
        zenithHex: 0x0c1a2e,
        midHex: 0x213d59,
        horizonHex: 0x45708f,
        nadirHex: 0x122233,
        celestialHex: 0xa6e4ff,
        celestialDir: [-0.62, 0.22, -0.75],
        starIntensity: 0.35,
        cloudOpacity: 0.36,
      };
    }
    return {
      zenithHex: 0x181529,
      midHex: 0x4d2a3d,
      horizonHex: 0xb85d46,
      nadirHex: 0x231620,
      celestialHex: 0xffba78,
      celestialDir: [-0.64, 0.19, -0.74],
      starIntensity: 0.25,
      cloudOpacity: 0.4,
    };
  }

  // Manhã (Dia)
  if (paletteId === 'nevoa_carmesim') {
    return {
      zenithHex: 0x2e1e2c,
      midHex: 0x633b44,
      horizonHex: 0x99655c,
      nadirHex: 0x3b2228,
      celestialHex: 0xffd2b3,
      celestialDir: [0.42, 0.68, -0.6],
      starIntensity: 0.0,
      cloudOpacity: 0.34,
    };
  }
  if (paletteId === 'abismo_noturno') {
    return {
      zenithHex: 0x152b42,
      midHex: 0x2c526e,
      horizonHex: 0x568299,
      nadirHex: 0x1c3142,
      celestialHex: 0xd8f3ff,
      celestialDir: [0.44, 0.72, -0.54],
      starIntensity: 0.0,
      cloudOpacity: 0.32,
    };
  }
  if (paletteId === 'original_psx') {
    return {
      zenithHex: 0x2b5d94,
      midHex: 0x5f94c4,
      horizonHex: 0xb4cde0,
      nadirHex: 0x5e768a,
      celestialHex: 0xfff6d6,
      celestialDir: [0.45, 0.74, -0.5],
      starIntensity: 0.0,
      cloudOpacity: 0.38,
    };
  }
  // Gótico Aenara (Dia) — overcast noble slate & pale parchment horizon
  return {
    zenithHex: 0x1d2b3e,
    midHex: 0x3d546b,
    horizonHex: 0x8998a6,
    nadirHex: 0x2b3642,
    celestialHex: 0xf7e7c4,
    celestialDir: [0.42, 0.7, -0.58],
    starIntensity: 0.0,
    cloudOpacity: 0.36,
  };
}

export interface PsxWeaponFinishSpec {
  id: PsxWeaponFinishId;
  label: string;
  swatchHex: string;
  colorTint: number;
  metalness: number;
  roughness: number;
  emissive: number;
  emissiveIntensity: number;
}

export const PSX_WEAPON_FINISHES: readonly PsxWeaponFinishSpec[] = [
  {
    id: 'oxidado',
    label: 'Original PSX',
    swatchHex: '#7d6b5d',
    colorTint: 0xffffff,
    metalness: 0.42,
    roughness: 0.62,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  {
    id: 'aco_gotico',
    label: 'Aço Gótico',
    swatchHex: '#9bb3c7',
    colorTint: 0xc2d5e8,
    metalness: 0.72,
    roughness: 0.36,
    emissive: 0x0d1b2a,
    emissiveIntensity: 0.14,
  },
  {
    id: 'ouro_velho',
    label: 'Ouro Velho',
    swatchHex: '#d9ae68',
    colorTint: 0xeed09a,
    metalness: 0.78,
    roughness: 0.34,
    emissive: 0x261a08,
    emissiveIntensity: 0.16,
  },
  {
    id: 'carmesim',
    label: 'Obsidiana Carmesim',
    swatchHex: '#9e2634',
    colorTint: 0xd98a92,
    metalness: 0.62,
    roughness: 0.42,
    emissive: 0x3b070f,
    emissiveIntensity: 0.25,
  },
] as const;

export interface PsxLandmark3D {
  id: string;
  label: string;
  kind: 'lore' | 'weapon' | 'shrine' | 'portal' | 'combat';
  x: number;
  z: number;
  interactRadius: number;
  summary: string;
  detailBody: string;
  targetZoneId?: PsxZoneId;
  grantWeaponId?: PsxWeapon3DId;
  relicItem?: {
    id: string;
    name: string;
    weightKg: number;
    description: string;
  };
}

export interface PsxZoneDef {
  id: PsxZoneId;
  name: string;
  regionTag: string;
  bookRef: string;
  description: string;
  spawn: { x: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  landmarks: readonly PsxLandmark3D[];
}

export const PSX_ASSET_PATHS = {
  skyDayPreview: '/assets/psx/sky/DAYSKY_Preview.jpg',
  skyNightPreview: '/assets/psx/sky/PSX_NIGHTSKY_PREview.jpg',
  skyDayHdr: '/assets/psx/sky/DAYSKY.hdr',
  skyNightHdr: '/assets/psx/sky/PSX_NIGHTSKY.hdr',

  forestCollectionFbx: '/assets/psx/forest_level/PSX_Forest_AssetCollection_byStarkCrafts.fbx',
  forestGroundTex: {
    wildGrass: '/assets/psx/forest_level/tex/PSX_Seamless_WildForestGrass_128px.png',
    shortGrass: '/assets/psx/forest_level/tex/PSX_Seamless_ShortForestGrass_128px.png',
    earth: '/assets/psx/forest_level/tex/PSX_Seamless_ForestEarthGround_128px.png',
    gravel: '/assets/psx/forest_level/tex/PSX_Seamless_ForestGravel_Ground_128px.png',
    dry: '/assets/psx/forest_level/tex/PSX_Seamless_ForestDryGround_128px.png',
    clover: '/assets/psx/forest_level/tex/PSX_Seamless_WildForestClover_128px.png',
    wild: '/assets/psx/forest_level/tex/PSX_Seamless_ForestWildGround_128px.png',
  },

  natureFbx: '/assets/psx/nature/PS1_NaturAssetCollection.fbx',
  natureTexBase: '/assets/psx/nature/',

  palastFbx: '/assets/psx/palast/PS1_PalastAssetCollection.fbx',
  palastTexBase: '/assets/psx/palast/',

  skullFbx: '/assets/psx/skull/PS1_Skull.fbx',
  skullTex: '/assets/psx/skull/ps1_skull_256x256.png',
  skeletonFbx: '/assets/psx/skull/PS1_Skeleton.fbx',
  skeletonTex: '/assets/psx/skull/ps1_skeleton_256x256_transp.png',
  swordFbx: '/assets/psx/skull/ps1_Sword.fbx',
  swordTex: '/assets/psx/skull/ps1_sword_128x128.jpg',
  magicRunesTex: '/assets/psx/skull/MagicRunes_Emission.png',

  revolverFbx: '/assets/psx/weapon_demo/demo.fbx',
  revolverTex: '/assets/psx/weapon_demo/Baked_Texture.png',

  // Newly imported GitHub Packs: PSXShotgunPack, PsxKnives, 3D Retro Medieval Fantasy Kit, 3D Retro Plumbing & Wiring
  shotgunDoubleFbx: '/assets/psx/shotguns/DoubleBarrelShotgun.fbx',
  shotgunDoubleTex: '/assets/psx/shotguns/DBShotgunText.png',
  shotgunPumpFbx: '/assets/psx/shotguns/PumpActionShotgun.fbx',
  shotgunPumpTex: '/assets/psx/shotguns/PAShotgunText.png',
  shotgunShellTex: '/assets/psx/shotguns/shotgunShellTexture.jpg',

  knife1Fbx: '/assets/psx/knives/Knife_001.fbx',
  knife1NormalTex: '/assets/psx/knives/Knife_1_Normal.png',
  knife1BloodTex: '/assets/psx/knives/Knife_1_Blood.png',

  medievalTexBase: '/assets/psx/medieval_tex/',
  plumbingTexBase: '/assets/psx/plumbing_tex/',

  industrialFbx: '/assets/psx/industrial/IndustrialHorror_PS_like.fbx',
  industrialTexBase: '/assets/psx/industrial/tex/',
} as const;

export const PSX_EXPLORATION_ZONES: readonly PsxZoneDef[] = [
  {
    id: 'floresta_yavanna',
    name: 'Floresta de Yavanna & Altar das Runas',
    regionTag: 'Reino de Yavanna · Exploração 3D PSX',
    bookRef: 'Livro 2 — Campo das Flores-Mortas',
    description:
      'Trilha de cascalho cercada por pinheiros retorcidos, rochedos musgosos e um santuário arcaico onde o Sentinela Esquelético vigia a Espada Longa da Cripta.',
    spawn: { x: 0, z: 34, yaw: 0 },
    bounds: { minX: -56, maxX: 56, minZ: -56, maxZ: 56 },
    landmarks: [
      {
        id: 'espada_pedestal',
        label: 'Espada da Cripta (3D)',
        kind: 'weapon',
        x: 0,
        z: 4,
        interactRadius: 11,
        summary: 'Empunhar e catalogar a Espada Longa da Cripta (PSX 3D)',
        detailBody:
          'Cravada sobre o selo rúnico diante do Santuário de Yavanna, a Espada Longa da Cripta conserva o fio de aço prateado intacto. Ao tocá-la, a arma é equipada no grupo e adicionada ao seu Arsenal 3D.',
        grantWeaponId: 'espada_cripta_psx',
        relicItem: {
          id: 'psx_selo_runico',
          name: 'Fragmento de Runa de Yavanna',
          weightKg: 0.3,
          description: 'Pedra gravada com selo brilhante coletada no altar da Floresta PSX.',
        },
      },
      {
        id: 'shrine_yavanna',
        label: 'Santuário Antigo',
        kind: 'shrine',
        x: 0,
        z: -24,
        interactRadius: 13,
        summary: 'Restaurar HP e ENE do grupo diante do Santuário',
        detailBody:
          'As pedras antigas de Yavanna reverberam um vento silencioso vindo da Dimensão Arcana. O grupo recupera o fôlego e realinha a Bexiga de ENE antes de prosseguir.',
      },
      {
        id: 'altar_cranio',
        label: 'Sentinela & Crânio',
        kind: 'combat',
        x: -22,
        z: -10,
        interactRadius: 12,
        summary: 'Desafiar o Sentinela Esquelético no Combate Tático',
        detailBody:
          'Um esqueleto erguido por resíduo arcano vigia o altar do crânio entre as árvores retorcidas. Você pode inspecionar suas marcas ou abrir a arena de Combate agora.',
      },
      {
        id: 'portal_cidadela',
        label: 'Cidadela de Sunavesta',
        kind: 'portal',
        x: 26,
        z: -28,
        interactRadius: 13,
        summary: 'Seguir pela estrada de pedra rumo à Cidadela Medieval de Sunavesta',
        detailBody:
          'A trilha calçada conduz aos portões de pedra musgosa e telhados antigos da Cidadela de Sunavesta.',
        targetZoneId: 'cidadela_sunavesta',
      },
    ],
  },
  {
    id: 'cidadela_sunavesta',
    name: 'Cidadela Medieval de Sunavesta',
    regionTag: 'Capital Sunavesta · Kit Medieval Retro 3D',
    bookRef: 'Livro 1 — Portões de Sunavesta',
    description:
      'Praça medieval de paralelepípedos cercada por torres de pedra musgosa, casarões enxaimel com telhados de barro, vitrais sombrios e um arsenal de caça.',
    spawn: { x: 0, z: 34, yaw: 0 },
    bounds: { minX: -48, maxX: 48, minZ: -48, maxZ: 48 },
    landmarks: [
      {
        id: 'banco_adaga',
        label: 'Adaga de Caça Carmesim (3D)',
        kind: 'weapon',
        x: -10,
        z: 10,
        interactRadius: 11,
        summary: 'Coletar e empunhar a Adaga de Caça PSX (Leve & Silenciosa)',
        detailBody:
          'Cravada sobre a mesa de carvalho da guarda, a Adaga de Caça pesa apenas 0.7 kg e não gera ruído algum em emboscadas. Suporta acabamento Carmesim ensanguentado real.',
        grantWeaponId: 'adaga_caca_psx',
        relicItem: {
          id: 'psx_bainha_caca',
          name: 'Bainha de Couro de Sunavesta',
          weightKg: 0.2,
          description: 'Bainha reforçada coletada na Cidadela Medieval.',
        },
      },
      {
        id: 'caixa_espingarda',
        label: 'Espingarda Cano Duplo (3D)',
        kind: 'weapon',
        x: 11,
        z: 4,
        interactRadius: 11,
        summary: 'Coletar a Espingarda Cano Duplo de Borineya (+52 AD)',
        detailBody:
          'Guardada no posto avançado da cidadela, a Espingarda Cano Duplo dispara carga dupla de alto impacto físico a curta e média distância.',
        grantWeaponId: 'espingarda_borineya_psx',
        relicItem: {
          id: 'psx_cartucheira_dupla',
          name: 'Cartucheira Calibre 12',
          weightKg: 0.5,
          description: 'Cartuchos vermelhos encontrados junto à Espingarda Cano Duplo.',
        },
      },
      {
        id: 'capela_vitral',
        label: 'Capela dos Vitrais',
        kind: 'shrine',
        x: 0,
        z: -24,
        interactRadius: 14,
        summary: 'Descansar sob os vitrais e restaurar HP/ENE do grupo',
        detailBody:
          'Os vitrais antigos filtram a luz sobre as lajes de pedra da capela. O grupo recompõe fôlego e reserva de ENE em silêncio.',
      },
      {
        id: 'portal_palacio_sunavesta',
        label: 'Ruínas de Draktã',
        kind: 'portal',
        x: 24,
        z: -26,
        interactRadius: 13,
        summary: 'Seguir pelo arco leste rumo às Ruínas do Palácio de Draktã',
        detailBody: 'A passagem fortificada liga a Cidadela ao pátio monumental de Draktã.',
        targetZoneId: 'palacio_drakta',
      },
    ],
  },
  {
    id: 'palacio_drakta',
    name: 'Ruínas do Palácio de Draktã',
    regionTag: 'Reino de Draktã · Exploração 3D PSX',
    bookRef: 'Livro 4 — A Queda do Palácio Real',
    description:
      'Pátio monumental de muralhas góticas, relevos de anjos e demônios, obeliscos antigos e selos luminosos de ENE sob a névoa de Draktã.',
    spawn: { x: 0, z: 30, yaw: 0 },
    bounds: { minX: -48, maxX: 48, minZ: -48, maxZ: 48 },
    landmarks: [
      {
        id: 'mural_anjo',
        label: 'Muralha do Anjo & Demônio',
        kind: 'lore',
        x: 0,
        z: -22,
        interactRadius: 14,
        summary: 'Inspecionar os relevos proféticos do Livro 4',
        detailBody:
          'As faces esculpidas na pedra do palácio registram a ruptura entre os governantes de Draktã e o despertar do Elysium. Cicatrizes de impacto de ENE cortam o granito.',
      },
      {
        id: 'obelisco_runico',
        label: 'Obelisco das Runas',
        kind: 'shrine',
        x: -18,
        z: 0,
        interactRadius: 12,
        summary: 'Canalizar o Obelisco para restaurar HP/ENE do grupo',
        detailBody:
          'Um monólito antigo cercado por runas emissivas pulsa no centro do pátio oeste, recarregando a reserva espiritual de todos os 6 membros da expedição.',
      },
      {
        id: 'portal_borineya',
        label: 'Distrito de Borineya',
        kind: 'portal',
        x: 24,
        z: -16,
        interactRadius: 13,
        summary: 'Avançar pela estrada de ferro rumo ao Distrito Industrial',
        detailBody:
          'Além do arco quebrado do palácio, o cheiro de ozônio, ferrugem e vapor anuncia o distrito industrial na fronteira de Borineya.',
        targetZoneId: 'distrito_borineya',
      },
      {
        id: 'portal_volta_floresta',
        label: 'Voltar à Floresta',
        kind: 'portal',
        x: 0,
        z: 40,
        interactRadius: 11,
        summary: 'Retornar à Floresta de Yavanna',
        detailBody: 'A trilha de pedra conduz de volta às árvores antigas de Yavanna.',
        targetZoneId: 'floresta_yavanna',
      },
    ],
  },
  {
    id: 'distrito_borineya',
    name: 'Distrito Industrial de Borineya',
    regionTag: 'Fronteira de Borineya · Industrial & Tubulações 3D',
    bookRef: 'Livro 5 — Guerra contra Borineya',
    description:
      'Avenida de asfalto rachado entre galpões de concreto, turbinas, tubulações de vapor e barricadas militares onde repousam o Revólver e a Escopeta Tática 3D.',
    spawn: { x: 0, z: 38, yaw: 0 },
    bounds: { minX: -46, maxX: 46, minZ: -52, maxZ: 50 },
    landmarks: [
      {
        id: 'caixa_revolver',
        label: 'Revólver "Cão de Sunavesta" (3D)',
        kind: 'weapon',
        x: 6,
        z: 10,
        interactRadius: 11,
        summary: 'Coletar e equipar o Revólver 3D PSX (6 câmaras)',
        detailBody:
          'Sobre uma caixa de suprimentos junto à barricada industrial repousa o Revólver "Cão de Sunavesta", com tambor de 6 câmaras e coronha gasta.',
        grantWeaponId: 'revolver_psx_sunavesta',
        relicItem: {
          id: 'psx_cartucho_borineya',
          name: 'Tambor de Pólvora Seca (6x)',
          weightKg: 0.4,
          description: 'Cartuchos de ferro escuro encontrados junto ao Revólver PSX em Borineya.',
        },
      },
      {
        id: 'caixa_escopeta',
        label: 'Escopeta Tática Pump (3D)',
        kind: 'weapon',
        x: -10,
        z: -4,
        interactRadius: 11,
        summary: 'Coletar a Escopeta de Repetição de Borineya (+46 AD)',
        detailBody:
          'Equipada com guarda-mão tático de repetição, a Escopeta de Borineya entrega cadência estável contra alvos blindados no corredor industrial.',
        grantWeaponId: 'espingarda_pump_psx',
        relicItem: {
          id: 'psx_mola_pump',
          name: 'Cano Raiado de Reposição',
          weightKg: 0.6,
          description: 'Peça industrial recuperada no galpão de Borineya.',
        },
      },
      {
        id: 'gerador_borineya',
        label: 'Turbina & Geradores',
        kind: 'lore',
        x: -14,
        z: -16,
        interactRadius: 13,
        summary: 'Examinar a infraestrutura de turbinas e tubulações de Borineya',
        detailBody:
          'Turbinas, bombas pressurizadas e painéis elétricos abasteciam as linhas de artilharia do norte antes do bloqueio das estradas.',
      },
      {
        id: 'portal_floresta',
        label: 'Estrada para Yavanna',
        kind: 'portal',
        x: 0,
        z: -42,
        interactRadius: 14,
        summary: 'Retornar à Floresta de Yavanna pelo acesso norte',
        detailBody:
          'Contornando as barricadas de concreto, a estrada retorna à mata fechada do Reino de Yavanna.',
        targetZoneId: 'floresta_yavanna',
      },
    ],
  },
] as const;

export const PSX_ZONES_MAP: Record<PsxZoneId, PsxZoneDef> = Object.fromEntries(
  PSX_EXPLORATION_ZONES.map((z) => [z.id, z]),
) as Record<PsxZoneId, PsxZoneDef>;

// =========================================================================
// ARMAS 3D PSX REAIS (INTEGRADAS À LEI 1 & LEI 2 — ZERO NÚMEROS DECORATIVOS)
// =========================================================================

export type PsxWeaponOrientationKind = 'revolver' | 'shotgun' | 'sword' | 'knife';

export interface PsxWeapon3DModelSpec {
  weaponId: PsxWeapon3DId;
  fbxUrl: string;
  textureUrl: string;
  /** Optional alternate texture applied when finish is 'carmesim' (e.g. KnivesBlood) */
  bloodTextureUrl?: string;
  category: 'firearm' | 'sword';
  orientationKind: PsxWeaponOrientationKind;
  defaultFinish: PsxWeaponFinishId;
  /** Calibrated viewmodel orientation when held in first-person 3D exploration */
  viewmodelRotation: [number, number, number];
  viewmodelOffset: [number, number, number];
  viewmodelScale: number;
  /** Showcase turntable base orientation */
  showcaseRotation: [number, number, number];
  showcaseScale: number;
}

export const PSX_3D_WEAPON_MODELS: Record<PsxWeapon3DId, PsxWeapon3DModelSpec> = {
  revolver_psx_sunavesta: {
    weaponId: 'revolver_psx_sunavesta',
    fbxUrl: PSX_ASSET_PATHS.revolverFbx,
    textureUrl: PSX_ASSET_PATHS.revolverTex,
    category: 'firearm',
    orientationKind: 'revolver',
    defaultFinish: 'oxidado',
    viewmodelRotation: [0.04, -0.08, 0.02],
    viewmodelOffset: [0.34, -0.28, -0.68],
    viewmodelScale: 0.28,
    showcaseRotation: [0.06, Math.PI * 0.44, 0],
    showcaseScale: 2.35,
  },
  espingarda_borineya_psx: {
    weaponId: 'espingarda_borineya_psx',
    fbxUrl: PSX_ASSET_PATHS.shotgunDoubleFbx,
    textureUrl: PSX_ASSET_PATHS.shotgunDoubleTex,
    category: 'firearm',
    orientationKind: 'shotgun',
    defaultFinish: 'oxidado',
    viewmodelRotation: [0.04, Math.PI * 0.5 - 0.06, 0.02],
    viewmodelOffset: [0.34, -0.3, -0.78],
    viewmodelScale: 0.85,
    showcaseRotation: [0.08, 0.25, 0],
    showcaseScale: 2.65,
  },
  espingarda_pump_psx: {
    weaponId: 'espingarda_pump_psx',
    fbxUrl: PSX_ASSET_PATHS.shotgunPumpFbx,
    textureUrl: PSX_ASSET_PATHS.shotgunPumpTex,
    category: 'firearm',
    orientationKind: 'shotgun',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [0.04, Math.PI * 0.5 - 0.06, 0.02],
    viewmodelOffset: [0.34, -0.3, -0.78],
    viewmodelScale: 0.85,
    showcaseRotation: [0.08, 0.25, 0],
    showcaseScale: 2.65,
  },
  espada_cripta_psx: {
    weaponId: 'espada_cripta_psx',
    fbxUrl: PSX_ASSET_PATHS.swordFbx,
    textureUrl: PSX_ASSET_PATHS.swordTex,
    category: 'sword',
    orientationKind: 'sword',
    defaultFinish: 'aco_gotico',
    viewmodelRotation: [-0.36, -0.24, 0.22],
    viewmodelOffset: [0.38, -0.44, -0.74],
    viewmodelScale: 0.82,
    showcaseRotation: [0.06, 0.35, -0.26],
    showcaseScale: 2.55,
  },
  adaga_caca_psx: {
    weaponId: 'adaga_caca_psx',
    fbxUrl: PSX_ASSET_PATHS.knife1Fbx,
    textureUrl: PSX_ASSET_PATHS.knife1NormalTex,
    bloodTextureUrl: PSX_ASSET_PATHS.knife1BloodTex,
    category: 'sword',
    orientationKind: 'knife',
    defaultFinish: 'oxidado',
    viewmodelRotation: [-0.42, -0.3, 0.24],
    viewmodelOffset: [0.34, -0.32, -0.62],
    viewmodelScale: 0.5,
    showcaseRotation: [0.08, 0.4, -0.35],
    showcaseScale: 2.25,
  },
};

export const PSX_3D_RANKED_WEAPONS: readonly RankedWeaponItem[] = [
  {
    id: 'revolver_psx_sunavesta',
    rank: 0,
    faixa: 2,
    faixaTitle: 'Arsenal 3D PSX — Peça Real Importada',
    name: 'Revólver "Cão de Sunavesta" (3D PSX)',
    tier: 'A',
    owner: 'Arsenal 3D PSX · Expedição',
    weightKg: 1.9,
    eneWeightKg: 0,
    rangeBlocks: 11.5,
    adBonus: 38,
    apBonus: 8,
    arBonus: 0,
    noiseModBlocks: 14,
    costGold: 320,
    conditionSummary: '6 câmaras · Disparo balístico direto de médio/longo alcance · Zero carga de ENE',
    fixed: [
      { k: 'Modelo 3D Real', v: 'Revólver PSX (.FBX + UV Baked)' },
      { k: 'Alcance Real', v: '11.5 Blocos (5,2m) · Balístico' },
      { k: 'Peso / ENE', v: '1.9 kg Físico • 0 ENE' },
      { k: 'Bônus de Combate', v: '+38 AD • +8 AP • Tambor 6x' },
    ],
    hex: [
      { l: 'Letalidade', v: 78 },
      { l: 'Alcance', v: 84 },
      { l: 'Técnica', v: 72 },
      { l: 'Controle', v: 70 },
      { l: 'Furtividade', v: 58 },
      { l: 'Defesa', v: 34 },
    ],
    bars: [
      { n: 'Perfuração Balística (AD)', p: 760 },
      { n: 'Precisão de Tambor (Crítico)', p: 720 },
      { n: 'Leveza de Saque (MS)', p: 860 },
    ],
    desc: 'Revólver 3D PSX de ferro oxidado com tambor de 6 câmaras e coronha de madeira envelhecida. Exige zero ENE e mantém mobilidade total.',
  },
  {
    id: 'espingarda_borineya_psx',
    rank: 0,
    faixa: 2,
    faixaTitle: 'Arsenal 3D PSX — Peça Real Importada',
    name: 'Espingarda Cano Duplo (3D PSX)',
    tier: 'A+',
    owner: 'Arsenal 3D PSX · Cidadela de Sunavesta',
    weightKg: 3.8,
    eneWeightKg: 0,
    rangeBlocks: 6.5,
    adBonus: 52,
    apBonus: 6,
    arBonus: 0,
    noiseModBlocks: 18,
    costGold: 380,
    conditionSummary: 'Cano duplo calibre 12 · Rajada física devastadora a curta/média distância',
    fixed: [
      { k: 'Modelo 3D Real', v: 'DoubleBarrelShotgun.fbx + Textura PSX' },
      { k: 'Alcance Real', v: '6.5 Blocos (2,9m) · Dispersão Pesada' },
      { k: 'Peso / ENE', v: '3.8 kg Físico • 0 ENE' },
      { k: 'Bônus de Combate', v: '+52 AD • +6 AP • Impacto Duplo' },
    ],
    hex: [
      { l: 'Letalidade', v: 90 },
      { l: 'Alcance', v: 56 },
      { l: 'Técnica', v: 64 },
      { l: 'Controle', v: 62 },
      { l: 'Furtividade', v: 26 },
      { l: 'Defesa', v: 32 },
    ],
    bars: [
      { n: 'Impacto Balístico Duplo (AD)', p: 910 },
      { n: 'Quebra de Postura', p: 840 },
      { n: 'Estabilidade de Coronha', p: 650 },
    ],
    desc: 'Espingarda de cano duplo importada do pacote PSX. Exige controle firme pelo recuo, mas dilacera alvos sem armadura pesada a curta distância.',
  },
  {
    id: 'espingarda_pump_psx',
    rank: 0,
    faixa: 2,
    faixaTitle: 'Arsenal 3D PSX — Peça Real Importada',
    name: 'Escopeta Tática Pump (3D PSX)',
    tier: 'A+',
    owner: 'Arsenal 3D PSX · Distrito de Borineya',
    weightKg: 3.5,
    eneWeightKg: 0,
    rangeBlocks: 7.5,
    adBonus: 46,
    apBonus: 10,
    arBonus: 0,
    noiseModBlocks: 16,
    costGold: 410,
    conditionSummary: 'Ação de bombeamento (Pump) · Cadência contínua e alcance tático estendido',
    fixed: [
      { k: 'Modelo 3D Real', v: 'PumpActionShotgun.fbx + Textura PSX' },
      { k: 'Alcance Real', v: '7.5 Blocos (3,4m) · Tático' },
      { k: 'Peso / ENE', v: '3.5 kg Físico • 0 ENE' },
      { k: 'Bônus de Combate', v: '+46 AD • +10 AP • Repetição' },
    ],
    hex: [
      { l: 'Letalidade', v: 84 },
      { l: 'Alcance', v: 66 },
      { l: 'Técnica', v: 76 },
      { l: 'Controle', v: 74 },
      { l: 'Furtividade', v: 34 },
      { l: 'Defesa', v: 38 },
    ],
    bars: [
      { n: 'Perfuração Contínua (AD)', p: 840 },
      { n: 'Cadência de Repetição (AS)', p: 780 },
      { n: 'Precisão de Cano Longo', p: 740 },
    ],
    desc: 'Escopeta tática de ação pump recuperada das linhas de Borineya. Combina poder de parada com recarga ágil entre disparos.',
  },
  {
    id: 'espada_cripta_psx',
    rank: 0,
    faixa: 2,
    faixaTitle: 'Arsenal 3D PSX — Peça Real Importada',
    name: 'Espada Longa da Cripta (3D PSX)',
    tier: 'A-',
    owner: 'Arsenal 3D PSX · Santuário de Yavanna',
    weightKg: 3.4,
    eneWeightKg: 6,
    rangeBlocks: 4.2,
    adBonus: 42,
    apBonus: 14,
    arBonus: 4,
    noiseModBlocks: 3,
    costGold: 290,
    conditionSummary: 'Lâmina longa de guarda em cruz · Corte pesado + condução moderada de ENE',
    fixed: [
      { k: 'Modelo 3D Real', v: 'Espada PSX (.FBX + Textura 128px)' },
      { k: 'Alcance Real', v: '4.2 Blocos (1,9m) · Corte Médio' },
      { k: 'Peso / ENE', v: '3.4 kg Físico • 6 kg ENE' },
      { k: 'Bônus de Combate', v: '+42 AD • +14 AP • +4 AR' },
    ],
    hex: [
      { l: 'Letalidade', v: 82 },
      { l: 'Alcance', v: 46 },
      { l: 'Técnica', v: 76 },
      { l: 'Controle', v: 68 },
      { l: 'Furtividade', v: 66 },
      { l: 'Defesa', v: 64 },
    ],
    bars: [
      { n: 'Corte de Aço Prateado (AD)', p: 810 },
      { n: 'Condução Rúnica (AP)', p: 540 },
      { n: 'Aparo de Guarda em Cruz (AR)', p: 660 },
    ],
    desc: 'Espada longa gótica de empunhadura em couro trançado e guarda gravada em aço prateado, encontrada no altar da Floresta de Yavanna.',
  },
  {
    id: 'adaga_caca_psx',
    rank: 0,
    faixa: 3,
    faixaTitle: 'Arsenal 3D PSX — Peça Real Importada',
    name: 'Adaga de Caça Carmesim (3D PSX)',
    tier: 'B+',
    owner: 'Arsenal 3D PSX · Cidadela de Sunavesta',
    weightKg: 0.7,
    eneWeightKg: 2,
    rangeBlocks: 2.2,
    adBonus: 28,
    apBonus: 12,
    arBonus: 1,
    noiseModBlocks: 0,
    costGold: 220,
    conditionSummary: 'Zero ruído (0 Blocos) · Ultra-leve para ataques pelas Costas e velocidade máxima',
    fixed: [
      { k: 'Modelo 3D Real', v: 'Knife_001.fbx (Normal & Sangue PNG)' },
      { k: 'Alcance Real', v: '2.2 Blocos (1,0m) · Emboscada' },
      { k: 'Peso / ENE', v: '0.7 kg Físico • 2 kg ENE' },
      { k: 'Bônus de Combate', v: '+28 AD • +12 AP • 0 Ruído' },
    ],
    hex: [
      { l: 'Letalidade', v: 74 },
      { l: 'Alcance', v: 26 },
      { l: 'Técnica', v: 88 },
      { l: 'Controle', v: 84 },
      { l: 'Furtividade', v: 98 },
      { l: 'Defesa', v: 42 },
    ],
    bars: [
      { n: 'Velocidade de Corte (AS)', p: 940 },
      { n: 'Silêncio de Emboscada', p: 980 },
      { n: 'Precisão Anatômica', p: 860 },
    ],
    desc: 'Faca tática PSX ultraleve com textura normal e variante ensanguentada (ativada no acabamento Carmesim). Ideal para furtividade total.',
  },
] as const;

export const PSX_3D_WEAPONS_MAP: Record<string, RankedWeaponItem> = Object.fromEntries(
  PSX_3D_RANKED_WEAPONS.map((w) => [w.id, w]),
);

/**
 * Resolves which 3D PSX model (if any) can preview a given weaponId in the 3D Showcase or 3D Exploration viewmodel.
 */
export function resolvePsx3DModelForWeapon(weaponId: string): PsxWeapon3DModelSpec | null {
  if (weaponId in PSX_3D_WEAPON_MODELS) {
    return PSX_3D_WEAPON_MODELS[weaponId as PsxWeapon3DId];
  }
  if (weaponId.includes('espingarda') || weaponId.includes('escopeta') || weaponId.includes('shotgun')) {
    return PSX_3D_WEAPON_MODELS.espingarda_borineya_psx;
  }
  if (weaponId.includes('rifle') || weaponId.includes('revolver') || weaponId.includes('pistola')) {
    return PSX_3D_WEAPON_MODELS.revolver_psx_sunavesta;
  }
  if (weaponId.includes('adaga') || weaponId.includes('faca') || weaponId.includes('punhal') || weaponId.includes('garras')) {
    return PSX_3D_WEAPON_MODELS.adaga_caca_psx;
  }
  if (
    weaponId.includes('espada') ||
    weaponId.includes('montante') ||
    weaponId.includes('samurai_jian') ||
    weaponId.includes('lamina')
  ) {
    return PSX_3D_WEAPON_MODELS.espada_cripta_psx;
  }
  return null;
}

/**
 * Pure first-person FPS movement math (Standard PC WASD + diagonal normalization + velocity damping).
 * Camera convention (Three.js rotation.order = 'YXZ'):
 *   yaw = 0 faces -Z; positive yaw turns LEFT (+CCW around +Y).
 *   forward = (-sin(yaw), -cos(yaw))
 *   right   = ( cos(yaw), -sin(yaw))
 *   W = +forward, S = -forward, D = +right (strafe right), A = -right (strafe left).
 */
export interface PsxFpsInputState {
  forward: boolean;
  backward: boolean;
  strafeLeft: boolean;
  strafeRight: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  sprint: boolean;
}

export interface PsxFpsStepResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  moving: boolean;
  speed: number;
}

export function computePsxFpsStep(params: {
  zoneId: PsxZoneId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  dt: number;
  input: PsxFpsInputState;
  baseSpeed?: number;
}): PsxFpsStepResult {
  const { zoneId, dt, input } = params;
  const safeDt = Math.max(0, Math.min(0.05, dt));

  const turnSpeed = 2.1;
  let yaw = params.yaw;
  if (input.turnLeft) yaw += turnSpeed * safeDt;
  if (input.turnRight) yaw -= turnSpeed * safeDt;

  let moveFwd = 0;
  let moveStrafe = 0;
  if (input.forward) moveFwd += 1;
  if (input.backward) moveFwd -= 1;
  if (input.strafeRight) moveStrafe += 1;
  if (input.strafeLeft) moveStrafe -= 1;

  // Normalize diagonal input so W+D isn't sqrt(2)x faster than W
  const mag = Math.hypot(moveFwd, moveStrafe);
  if (mag > 1e-4) {
    moveFwd /= mag;
    moveStrafe /= mag;
  }

  const maxSpeed = (params.baseSpeed ?? 14.0) * (input.sprint ? 1.48 : 1.0);
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const targetVx = (fwdX * moveFwd + rightX * moveStrafe) * maxSpeed;
  const targetVz = (fwdZ * moveFwd + rightZ * moveStrafe) * maxSpeed;

  // Frame-rate independent exponential smoothing (crisp acceleration & smooth stop)
  const smoothK = mag > 1e-4 ? 14.0 : 12.0;
  const alpha = 1 - Math.exp(-smoothK * safeDt);
  let vx = params.vx + (targetVx - params.vx) * alpha;
  let vz = params.vz + (targetVz - params.vz) * alpha;

  if (Math.hypot(vx, vz) < 0.04 && mag === 0) {
    vx = 0;
    vz = 0;
  }

  const clamped = clampPsxPlayerPosition(zoneId, params.x + vx * safeDt, params.z + vz * safeDt);
  const speed = Math.hypot(vx, vz);

  return {
    x: clamped.x,
    z: clamped.z,
    vx,
    vz,
    yaw,
    moving: speed > 0.35,
    speed,
  };
}

/**
 * Law 4: Smooth low-frequency organic terrain elevation (NEVER sharp crumpled-paper triangles).
 */
export function psxTerrainHeightAt(zoneId: PsxZoneId, x: number, z: number): number {
  if (
    zoneId === 'palacio_drakta' ||
    zoneId === 'distrito_borineya' ||
    zoneId === 'cidadela_sunavesta'
  ) {
    return 0;
  }
  const roadFlatten = Math.min(1, Math.max(0, (Math.abs(x) - 8) / 14));
  const clearingFlatten = Math.min(1, Math.max(0, (Math.hypot(x, z + 10) - 18) / 16));
  const mask = Math.min(roadFlatten, clearingFlatten);
  const wave =
    Math.sin(x * 0.055) * 1.15 +
    Math.cos(z * 0.048) * 1.05 +
    Math.sin((x + z) * 0.032) * 0.7;
  return Number((wave * mask).toFixed(4));
}

export function clampPsxPlayerPosition(
  zoneId: PsxZoneId,
  x: number,
  z: number,
): { x: number; z: number } {
  const b = PSX_ZONES_MAP[zoneId].bounds;
  return {
    x: Math.max(b.minX, Math.min(b.maxX, x)),
    z: Math.max(b.minZ, Math.min(b.maxZ, z)),
  };
}

export function findNearestPsxLandmark(
  zoneId: PsxZoneId,
  x: number,
  z: number,
): { landmark: PsxLandmark3D; distance: number } | null {
  const zone = PSX_ZONES_MAP[zoneId];
  let best: { landmark: PsxLandmark3D; distance: number } | null = null;
  for (const lm of zone.landmarks) {
    const dist = Math.hypot(x - lm.x, z - lm.z);
    if (dist <= lm.interactRadius && (!best || dist < best.distance)) {
      best = { landmark: lm, distance: dist };
    }
  }
  return best;
}
