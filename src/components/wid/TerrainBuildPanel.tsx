import React, { useRef, useState } from 'react';
import type {
  BuildMainMode,
  GlobalFoliageReplaceKind,
  GroundOverrideLayerId,
  ScatterKindId,
  SculptToolId,
  SplatLayerId,
  TerrainBuildConfig,
} from '../../game/terrainBuilder';

export interface TerrainBuildHandlers {
  onLoadGaeaHeightmap: (file: File) => Promise<void>;
  onClearGaeaHeightmap: () => void;
  onLoadTerrainPbr: (files: File[]) => Promise<string[]>;
  onLoadSky360: (file: File) => Promise<void>;
  onClearSky360: () => void;
  onLoadGroundLayerTexture: (
    layer: GroundOverrideLayerId,
    file: File,
    isNormal: boolean,
  ) => Promise<void>;
  onReplaceGlobalGlb: (kind: GlobalFoliageReplaceKind, file: File) => Promise<number>;
  onClearGlobalGlb: (kind: GlobalFoliageReplaceKind) => void;
}

interface TerrainBuildPanelProps {
  config: TerrainBuildConfig;
  onUpdate: (patch: Partial<TerrainBuildConfig>) => void;
  onResetSculpt: () => void;
  onClose: () => void;
  handlers: TerrainBuildHandlers;
}

const MODE_TABS: readonly { id: BuildMainMode; label: string }[] = [
  { id: 'gaea', label: 'GAEA / 360°' },
  { id: 'sculpt', label: 'ESCULPIR' },
  { id: 'splat', label: 'SPLATMAPS' },
  { id: 'scatter', label: 'NATUREZA' },
];

const SCULPT_TOOLS: readonly { id: SculptToolId; label: string; hint: string }[] = [
  { id: 'raise', label: 'Elevar (Colina)', hint: 'Cria elevações suaves' },
  { id: 'lower', label: 'Rebaixar (Barranco)', hint: 'Escava depressões/valas' },
  { id: 'smooth', label: 'Suavizar Relevo', hint: 'Amortece encostas' },
  { id: 'flatten', label: 'Nivelar Platô', hint: 'Iguala à altura clicada' },
];

const SPLAT_LAYERS: readonly {
  id: SplatLayerId;
  label: string;
  desc: string;
  swatch: string;
}[] = [
  {
    id: 'grass',
    label: 'Grama Rasteira / Seca',
    desc: 'Camada base orgânica',
    swatch: 'linear-gradient(135deg, #4b5c34 0%, #6b7644 100%)',
  },
  {
    id: 'pine_needles',
    label: 'Agulhas & Folhas Secas',
    desc: 'Solo debaixo das árvores',
    swatch: 'linear-gradient(135deg, #4b3822 0%, #735431 100%)',
  },
  {
    id: 'rock',
    label: 'Rocha & Pedrisco',
    desc: 'Barrancos e encostas',
    swatch: 'linear-gradient(135deg, #4c4f4c 0%, #7a7e77 100%)',
  },
  {
    id: 'mud_dirt',
    label: 'Terra Batida / Lama',
    desc: 'Fosco orgânico (sem brilho)',
    swatch: 'linear-gradient(135deg, #3c2f23 0%, #5c4936 100%)',
  },
];

const SCATTER_KINDS: readonly { id: ScatterKindId; label: string; desc: string }[] = [
  { id: 'fern', label: 'Samambaias', desc: 'Tufos de sub-bosque (4x)' },
  { id: 'rock_cluster', label: 'Pedras & Pedrisco', desc: 'Rochas de tamanhos variados (5x)' },
  { id: 'fallen_log', label: 'Tronco Caído c/ Musgo', desc: 'Madeira coberta de musgo' },
];

const GROUND_OVERRIDE_LAYERS: readonly { id: GroundOverrideLayerId; label: string }[] = [
  { id: 'sand', label: 'Areia da Praia' },
  { id: 'forest', label: 'Solo de Floresta' },
  { id: 'grass', label: 'Grama' },
  { id: 'rock', label: 'Rocha' },
];

export const TerrainBuildPanel: React.FC<TerrainBuildPanelProps> = ({
  config,
  onUpdate,
  onResetSculpt,
  onClose,
  handlers,
}) => {
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const heightmapInputRef = useRef<HTMLInputElement | null>(null);
  const pbrInputRef = useRef<HTMLInputElement | null>(null);
  const sky360InputRef = useRef<HTMLInputElement | null>(null);
  const groundTexInputRef = useRef<HTMLInputElement | null>(null);
  const globalGlbInputRef = useRef<HTMLInputElement | null>(null);

  const pendingGroundTargetRef = useRef<{ layer: GroundOverrideLayerId; isNormal: boolean }>({
    layer: 'sand',
    isNormal: false,
  });
  const pendingGlbKindRef = useRef<GlobalFoliageReplaceKind>('trees');

  if (!config.active) return null;

  const runAsync = async (label: string, fn: () => Promise<string | void>) => {
    setBusyLabel(label);
    setStatusMsg(null);
    try {
      const msg = await fn();
      if (msg) setStatusMsg(msg);
    } catch (err) {
      setStatusMsg(err instanceof Error ? `Erro: ${err.message}` : 'Falha ao importar arquivo.');
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <div
      data-testid="terrain-build-panel"
      className="absolute top-12 right-3 z-30 w-[338px] max-h-[80vh] flex flex-col bg-[#091118]/96 border border-lux-gold/80 shadow-[0_14px_36px_rgba(0,0,0,0.9)] p-2.5 space-y-2 font-mono text-[10px]"
    >
      {/* Hidden File Inputs */}
      <input
        ref={heightmapInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void runAsync('Aplicando Heightmap Gaea...', async () => {
            await handlers.onLoadGaeaHeightmap(file);
            onUpdate({ gaeaHeightmapName: file.name });
            return `Heightmap "${file.name}" sincronizado com malha & física 3D.`;
          });
        }}
      />
      <input
        ref={pbrInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (files.length === 0) return;
          void runAsync('Carregando Mapas PBR...', async () => {
            const applied = await handlers.onLoadTerrainPbr(files);
            const summary = applied.length > 0 ? `${applied.length} mapas ativos` : 'Nenhum mapa reconhecido';
            onUpdate({ gaeaPbrStatus: summary });
            return applied.length > 0
              ? `PBR aplicado: ${applied.join(' • ')}`
              : 'Use arquivos contendo Color, NormalGL, AO ou Roughness no nome.';
          });
        }}
      />
      <input
        ref={sky360InputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void runAsync('Aplicando Céu 360° HDRI...', async () => {
            await handlers.onLoadSky360(file);
            onUpdate({ customSkyName: file.name });
            return `Céu 360° "${file.name}" ativo com reflexo real no mar e horizonte limpo.`;
          });
        }}
      />
      <input
        ref={groundTexInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const { layer, isNormal } = pendingGroundTargetRef.current;
          void runAsync(`Carregando textura ${layer}...`, async () => {
            await handlers.onLoadGroundLayerTexture(layer, file, isNormal);
            return `Camada ${layer.toUpperCase()} (${isNormal ? 'Normal' : 'Albedo'}) atualizada.`;
          });
        }}
      />
      <input
        ref={globalGlbInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const kind = pendingGlbKindRef.current;
          void runAsync('Substituindo instâncias .GLB...', async () => {
            const count = await handlers.onReplaceGlobalGlb(kind, file);
            if (kind === 'trees') onUpdate({ customTreeGlbName: file.name });
            else if (kind === 'palms') onUpdate({ customPalmGlbName: file.name });
            else onUpdate({ customRockGlbName: file.name });
            return `${count} instâncias substituídas via InstancedMesh por "${file.name}".`;
          });
        }}
      />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-lux-slate/85 pb-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <svg
            className="w-3.5 h-3.5 text-lux-goldBright shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M3 19l5-10 5 6 3-4 5 8H3z" />
          </svg>
          <span className="dmc-title text-[11px] font-bold text-lux-goldBright tracking-wider uppercase">
            BUILD • Terreno Real &amp; 360°
          </span>
        </div>
        <button
          type="button"
          data-testid="close-terrain-build-btn"
          onClick={onClose}
          className="px-1.5 py-0.5 text-[9px] border border-lux-slate text-gray-300 hover:border-lux-gold hover:text-white cursor-pointer"
        >
          FECHAR [B]
        </button>
      </div>

      {/* 4 Main Tabs: Gaea/360° | Sculpt | Splatmaps | Scatter */}
      <div className="grid grid-cols-4 gap-1 shrink-0">
        {MODE_TABS.map((tab) => {
          const selected = config.mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`build-mode-${tab.id}`}
              onClick={() => onUpdate({ mode: tab.id })}
              className={`py-1 px-0.5 border font-bold text-[9px] tracking-wide cursor-pointer transition-colors truncate ${
                selected
                  ? 'bg-lux-crimson border-lux-gold text-white'
                  : 'bg-[#0f1a24] border-lux-slate text-gray-300 hover:border-lux-gold/65'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
        {busyLabel ? (
          <div className="p-1.5 bg-[#1b2430] border border-lux-gold text-lux-goldBright text-[9.5px] font-bold">
            {busyLabel}
          </div>
        ) : null}

        {statusMsg ? (
          <div
            data-testid="build-status-msg"
            className="p-1.5 bg-[#0e1f19] border border-emerald-500/70 text-emerald-200 text-[9px] leading-snug"
          >
            {statusMsg}
          </div>
        ) : null}

        {/* ==================== TAB: GAEA / AMBIENTCG / 360° / GLOBAL GLB ==================== */}
        {config.mode === 'gaea' ? (
          <div data-testid="build-gaea-section" className="space-y-2.5">
            {/* 1. TERRENO REAL (GAEA / AMBIENTCG) */}
            <div className="bg-black/65 border border-lux-gold/55 p-2 space-y-1.5">
              <div className="flex items-center justify-between border-b border-lux-slate/70 pb-1">
                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-lux-goldBright shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M3 19l5.5-11 4.5 6 3-4.5L21 19H3z" />
                  </svg>
                  <span className="font-gothic text-[9.5px] font-bold text-lux-goldBright uppercase">
                    Terreno Real (Gaea / ambientCG)
                  </span>
                </div>
                {config.gaeaHeightmapName ? (
                  <button
                    type="button"
                    onClick={() => {
                      handlers.onClearGaeaHeightmap();
                      onUpdate({ gaeaHeightmapName: null });
                      setStatusMsg('Heightmap Gaea removido.');
                    }}
                    className="px-1 py-0.5 border border-rose-700 text-[8.5px] text-rose-200 hover:border-rose-400 cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                data-testid="btn-load-gaea-heightmap"
                onClick={() => heightmapInputRef.current?.click()}
                className="w-full py-1.5 px-2 bg-[#162230] border border-lux-gold/75 hover:bg-lux-crimson hover:text-white text-lux-goldBright font-bold text-[9.5px] text-left flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 20h20M4 17l5-9 4 5 3-4 4 8" />
                </svg>
                <span className="truncate">
                  {config.gaeaHeightmapName
                    ? `Heightmap: ${config.gaeaHeightmapName}`
                    : 'Carregar Mapa de Altura (Displacement / Height .jpg/.png)'}
                </span>
              </button>

              <label className="block">
                <div className="flex justify-between text-[9px] text-gray-300 mb-0.5 tabular-nums">
                  <span>Altura Máxima dos Picos (Scale Y)</span>
                  <strong className="text-lux-goldBright">{config.gaeaScaleY}u</strong>
                </div>
                <input
                  type="range"
                  data-testid="slider-gaea-scale-y"
                  min={10}
                  max={350}
                  step={5}
                  value={config.gaeaScaleY}
                  onChange={(e) => onUpdate({ gaeaScaleY: Number(e.target.value) })}
                  className="w-full accent-[#CEA17A] cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[9px] text-gray-300 mb-0.5 tabular-nums">
                  <span>Achatar Centro / Vales Caminháveis</span>
                  <strong className="text-lux-goldBright">{config.gaeaFlattenValleyPct}%</strong>
                </div>
                <input
                  type="range"
                  data-testid="slider-gaea-flatten"
                  min={0}
                  max={80}
                  step={2}
                  value={config.gaeaFlattenValleyPct}
                  onChange={(e) => onUpdate({ gaeaFlattenValleyPct: Number(e.target.value) })}
                  className="w-full accent-[#CEA17A] cursor-pointer"
                />
              </label>

              <button
                type="button"
                data-testid="btn-load-terrain-pbr"
                onClick={() => pbrInputRef.current?.click()}
                className="w-full py-1.5 px-2 bg-[#141d26] border border-lux-slate hover:border-lux-gold text-lux-parchment font-bold text-[9.5px] text-left flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-amber-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="8" height="8" />
                  <rect x="13" y="3" width="8" height="8" />
                  <rect x="3" y="13" width="8" height="8" />
                  <rect x="13" y="13" width="8" height="8" />
                </svg>
                <span className="truncate">
                  {config.gaeaPbrStatus
                    ? `PBR: ${config.gaeaPbrStatus}`
                    : 'Carregar Mapas PBR (Color + NormalGL + AO/Roughness)'}
                </span>
              </button>

              <label className="block">
                <div className="flex justify-between text-[9px] text-gray-300 mb-0.5 tabular-nums">
                  <span>Intensidade Normal Map (Normal Scale)</span>
                  <strong className="text-lux-goldBright">{config.gaeaNormalScale.toFixed(1)}x</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3.0}
                  step={0.1}
                  value={config.gaeaNormalScale}
                  onChange={(e) => onUpdate({ gaeaNormalScale: Number(e.target.value) })}
                  className="w-full accent-[#CEA17A] cursor-pointer"
                />
              </label>
            </div>

            {/* 2. CÉU PANORÂMICO 360° (HDRI / EQUIRRETANGULAR) */}
            <div className="bg-black/65 border border-sky-700/60 p-2 space-y-1.5">
              <div className="flex items-center justify-between border-b border-lux-slate/70 pb-1">
                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-sky-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <circle cx="12" cy="12" r="9" />
                    <ellipse cx="12" cy="12" rx="9" ry="3.5" />
                    <path d="M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
                  </svg>
                  <span className="font-gothic text-[9.5px] font-bold text-sky-200 uppercase">
                    Céu Panorâmico 360° &amp; Reflexo Mar
                  </span>
                </div>
                {config.customSkyName ? (
                  <button
                    type="button"
                    onClick={() => {
                      handlers.onClearSky360();
                      onUpdate({ customSkyName: null });
                      setStatusMsg('Céu 360° restaurado ao clima padrão.');
                    }}
                    className="px-1 py-0.5 border border-rose-700 text-[8.5px] text-rose-200 hover:border-rose-400 cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                data-testid="btn-load-sky360"
                onClick={() => sky360InputRef.current?.click()}
                className="w-full py-1.5 px-2 bg-[#0d1c2b] border border-sky-500/75 hover:bg-sky-900/60 text-sky-100 font-bold text-[9.5px] text-left flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-sky-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18" />
                </svg>
                <span className="truncate">
                  {config.customSkyName
                    ? `Céu 360°: ${config.customSkyName}`
                    : 'Carregar Céu / Horizonte 360° (.jpg/.png)'}
                </span>
              </button>
            </div>

            {/* 3. TEXTURAS DE SOLO + REPETIÇÃO / TILING */}
            <div className="bg-black/65 border border-lux-slate p-2 space-y-1.5">
              <div className="font-gothic text-[9.5px] font-bold text-lux-goldBright uppercase border-b border-lux-slate/70 pb-1">
                Camadas de Solo &amp; Tiling (30x–200x)
              </div>

              <label className="block">
                <div className="flex justify-between text-[9px] text-gray-300 mb-0.5 tabular-nums">
                  <span>Repetição / Tiling do Chão</span>
                  <strong className="text-lux-goldBright">{config.layerTiling}x</strong>
                </div>
                <input
                  type="range"
                  data-testid="slider-layer-tiling"
                  min={30}
                  max={200}
                  step={5}
                  value={config.layerTiling}
                  onChange={(e) => onUpdate({ layerTiling: Number(e.target.value) })}
                  className="w-full accent-[#CEA17A] cursor-pointer"
                />
              </label>

              <div className="space-y-1">
                {GROUND_OVERRIDE_LAYERS.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex items-center justify-between gap-1 bg-[#0d151e] border border-lux-slate/75 px-1.5 py-1"
                  >
                    <span className="text-[9px] text-lux-parchment font-bold truncate">
                      {layer.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          pendingGroundTargetRef.current = { layer: layer.id, isNormal: false };
                          groundTexInputRef.current?.click();
                        }}
                        className="px-1.5 py-0.5 bg-black/80 border border-lux-gold/65 text-lux-goldBright hover:bg-lux-crimson hover:text-white text-[8.5px] cursor-pointer"
                      >
                        Albedo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          pendingGroundTargetRef.current = { layer: layer.id, isNormal: true };
                          groundTexInputRef.current?.click();
                        }}
                        className="px-1.5 py-0.5 bg-black/80 border border-sky-600/70 text-sky-200 hover:border-sky-300 text-[8.5px] cursor-pointer"
                      >
                        Normal
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. SUBSTITUIÇÃO GLOBAL DE VEGETAÇÃO / ROCHAS (.GLB) EM 1 CLIQUE */}
            <div className="bg-black/65 border border-emerald-700/60 p-2 space-y-1.5">
              <div className="font-gothic text-[9.5px] font-bold text-emerald-300 uppercase border-b border-lux-slate/70 pb-1">
                Substituição Global por .GLB (InstancedMesh)
              </div>

              {(
                [
                  {
                    kind: 'trees' as const,
                    label: 'Substituir Todas as Árvores da Floresta (.GLB)',
                    activeName: config.customTreeGlbName,
                  },
                  {
                    kind: 'palms' as const,
                    label: 'Substituir Todas as Palmeiras da Praia (.GLB)',
                    activeName: config.customPalmGlbName,
                  },
                  {
                    kind: 'rocks' as const,
                    label: 'Substituir Todas as Rochas do Mapa (.GLB)',
                    activeName: config.customRockGlbName,
                  },
                ] as const
              ).map((row) => (
                <div key={row.kind} className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid={`btn-replace-glb-${row.kind}`}
                    onClick={() => {
                      pendingGlbKindRef.current = row.kind;
                      globalGlbInputRef.current?.click();
                    }}
                    className="flex-1 py-1.5 px-2 bg-[#0d1f16] border border-emerald-600/75 hover:border-lux-gold text-emerald-100 font-bold text-[9px] text-left flex items-center gap-1.5 cursor-pointer truncate"
                  >
                    <svg className="w-3 h-3 text-emerald-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2L4 7v10l8 5 8-5V7l-8-5z" />
                    </svg>
                    <span className="truncate">
                      {row.activeName ? `${row.kind.toUpperCase()}: ${row.activeName}` : row.label}
                    </span>
                  </button>
                  {row.activeName ? (
                    <button
                      type="button"
                      onClick={() => {
                        handlers.onClearGlobalGlb(row.kind);
                        if (row.kind === 'trees') onUpdate({ customTreeGlbName: null });
                        else if (row.kind === 'palms') onUpdate({ customPalmGlbName: null });
                        else onUpdate({ customRockGlbName: null });
                      }}
                      className="px-1.5 py-1.5 bg-black/80 border border-rose-700 text-rose-200 text-[8.5px] cursor-pointer shrink-0"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* ==================== TAB: SCULPT ==================== */}
        {config.mode === 'sculpt' ? (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1">
              {SCULPT_TOOLS.map((tool) => {
                const active = config.sculptTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    data-testid={`build-sculpt-${tool.id}`}
                    onClick={() => onUpdate({ sculptTool: tool.id })}
                    className={`p-1.5 border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2a1a12] border-lux-gold text-lux-goldBright'
                        : 'bg-black/65 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                    }`}
                  >
                    <div className="font-bold text-[10px] leading-tight">{tool.label}</div>
                    <div className="text-[8.5px] text-gray-400 leading-tight mt-0.5">{tool.hint}</div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              data-testid="build-reset-sculpt-btn"
              onClick={onResetSculpt}
              className="w-full py-1 border border-rose-700/80 bg-[#1a0b0e] text-rose-200 hover:border-rose-400 font-bold text-[9.5px] cursor-pointer"
            >
              RESETAR ESCULTURA &amp; HEIGHTMAP
            </button>
          </div>
        ) : null}

        {/* ==================== TAB: SPLATMAPS ==================== */}
        {config.mode === 'splat' ? (
          <div className="space-y-1">
            {SPLAT_LAYERS.map((layer) => {
              const active = config.splatLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  data-testid={`build-splat-${layer.id}`}
                  onClick={() => onUpdate({ splatLayer: layer.id })}
                  className={`w-full p-1.5 border text-left cursor-pointer transition-colors flex items-center gap-2 ${
                    active
                      ? 'bg-[#1c2834] border-lux-gold text-lux-goldBright'
                      : 'bg-black/65 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                  }`}
                >
                  <span
                    className="w-6 h-6 border border-lux-gold/60 shrink-0 block"
                    style={{ background: layer.swatch }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-[10px] truncate">{layer.label}</div>
                    <div className="text-[8.5px] text-gray-400 truncate">{layer.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* ==================== TAB: SCATTER ==================== */}
        {config.mode === 'scatter' ? (
          <div className="space-y-1">
            {SCATTER_KINDS.map((item) => {
              const active = config.scatterKind === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`build-scatter-${item.id}`}
                  onClick={() => onUpdate({ scatterKind: item.id })}
                  className={`w-full p-1.5 border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#15281c] border-emerald-400 text-emerald-200'
                      : 'bg-black/65 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                  }`}
                >
                  <div className="font-bold text-[10px]">{item.label}</div>
                  <div className="text-[8.5px] text-gray-400">{item.desc}</div>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Brush Sliders (shown for Sculpt / Splat / Scatter) */}
        {config.mode !== 'gaea' ? (
          <div className="pt-1.5 border-t border-lux-slate/80 space-y-1.5">
            <label className="block">
              <div className="flex justify-between text-[9.5px] text-gray-300 mb-0.5 tabular-nums">
                <span>Raio do Pincel</span>
                <strong className="text-lux-goldBright">{config.brushRadius.toFixed(0)}u</strong>
              </div>
              <input
                type="range"
                min={6}
                max={55}
                step={1}
                value={config.brushRadius}
                onChange={(e) => onUpdate({ brushRadius: Number(e.target.value) })}
                className="w-full accent-[#CEA17A] cursor-pointer"
              />
            </label>

            {config.mode !== 'scatter' ? (
              <label className="block">
                <div className="flex justify-between text-[9.5px] text-gray-300 mb-0.5 tabular-nums">
                  <span>{config.mode === 'sculpt' ? 'Força de Deformação' : 'Opacidade do Pincel'}</span>
                  <strong className="text-lux-goldBright">
                    {Math.round(config.brushStrength * 100)}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={2.0}
                  step={0.05}
                  value={config.brushStrength}
                  onChange={(e) => onUpdate({ brushStrength: Number(e.target.value) })}
                  className="w-full accent-[#CEA17A] cursor-pointer"
                />
              </label>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Shader & Mesh Toggles */}
      <div className="pt-1.5 border-t border-lux-slate/80 grid grid-cols-2 gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="build-toggle-distblend"
          onClick={() => onUpdate({ distanceBlending: !config.distanceBlending })}
          className={`px-1.5 py-1 border text-[9px] font-bold cursor-pointer transition-colors ${
            config.distanceBlending
              ? 'bg-[#172820] border-emerald-400/80 text-emerald-200'
              : 'bg-black/75 border-lux-slate text-gray-400'
          }`}
        >
          Anti-Grid: {config.distanceBlending ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          data-testid="build-toggle-wireframe"
          onClick={() => onUpdate({ wireframeOverlay: !config.wireframeOverlay })}
          className={`px-1.5 py-1 border text-[9px] font-bold cursor-pointer transition-colors ${
            config.wireframeOverlay
              ? 'bg-[#2a2216] border-lux-gold text-lux-goldBright'
              : 'bg-black/75 border-lux-slate text-gray-400'
          }`}
        >
          Wireframe: {config.wireframeOverlay ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};
