import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, MapPin, RotateCcw, Ruler } from 'lucide-react';
import {
  generateAenaraAtlas,
  pointsToSmoothSvgPath,
  sampleAtlasCell,
  getDangerScaleFill,
  getStateBiomeFill,
  measureAtlasDistance,
  type AzgaarMapStyle,
  type AzgaarLayerFlags,
  type AenaraCellSample,
  type AenaraReliefFeature,
  type AenaraStateTerritory,
  type MapPoint,
} from '../../game/azgaarMapEngine';
import {
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
  type ResolvedMediaEntry,
} from '../../game/mediaVault';

interface AzgaarAtlasMapProps {
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  editMode?: boolean;
}

const KRITA_MAP_MEDIA_KEY = 'aenara_krita_world_map';

const DEFAULT_LAYERS: AzgaarLayerFlags = {
  relief: true,
  rivers: true,
  routes: true,
  borders: true,
  crests: true,
  grid: true,
  labels: true,
  monuments: true,
};

const STYLE_OPTIONS: readonly { id: AzgaarMapStyle; label: string }[] = [
  { id: 'political', label: 'Político' },
  { id: 'biomes', label: 'Biomas' },
  { id: 'elevation', label: 'Altitude' },
  { id: 'danger', label: 'Escala 0.8–5.0' },
];

const renderReliefStamp = (feat: AenaraReliefFeature) => {
  const s = feat.scale;
  const ink = '#c5d4e0';
  switch (feat.kind) {
    case 'peak':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.86">
          <polygon points="0,-16 14,8 -14,8" fill="#2c3a47" stroke={ink} strokeWidth="1" />
          <polygon points="0,-16 5,-5 -2,-6 -5,-4" fill="#e2ecf2" opacity="0.9" />
          <line x1="0" y1="-15" x2="2" y2="8" stroke="#111a22" strokeWidth="0.9" opacity="0.65" />
        </g>
      );
    case 'mountain':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.78">
          <polygon points="-10,6 0,-11 10,6" fill="#24313d" stroke="#a6b8c8" strokeWidth="0.9" />
          <polygon points="4,7 12,-5 20,7" fill="#1e2933" stroke="#8c9fae" strokeWidth="0.8" />
        </g>
      );
    case 'hill':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.66">
          <path
            d="M -13 4 Q -5 -6 3 4 M -2 6 Q 6 -4 14 6"
            fill="none"
            stroke="#9eb4be"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      );
    case 'glacier':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.85">
          <polygon points="0,-14 13,7 -13,7" fill="#1e3a52" stroke="#7dd3fc" strokeWidth="1" />
          <polygon points="0,-14 6,-2 -4,-3" fill="#e0f2fe" opacity="0.92" />
        </g>
      );
    case 'forest':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.82">
          <circle cx="-8" cy="2" r="5.5" fill="#1b4332" stroke="#52b788" strokeWidth="0.7" />
          <circle cx="0" cy="-4" r="6.5" fill="#235340" stroke="#74c69d" strokeWidth="0.75" />
          <circle cx="8" cy="2" r="5.5" fill="#1b4332" stroke="#52b788" strokeWidth="0.7" />
          <circle cx="2" cy="5" r="5" fill="#153528" />
        </g>
      );
    case 'pine':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.82">
          <polygon points="-7,6 -3,-5 1,6" fill="#1b4332" stroke="#52b788" strokeWidth="0.65" />
          <polygon points="1,7 5,-7 9,7" fill="#143829" stroke="#74c69d" strokeWidth="0.65" />
        </g>
      );
    case 'swamp':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.75">
          <line x1="-11" y1="3" x2="11" y2="3" stroke="#2dd4bf" strokeWidth="1" />
          <line x1="-7" y1="7" x2="7" y2="7" stroke="#2dd4bf" strokeWidth="0.8" opacity="0.7" />
          <path d="M -5,3 L -7,-4 M 0,3 L 0,-6 M 5,3 L 7,-4" stroke="#6ee7b7" strokeWidth="1" />
        </g>
      );
    case 'crater':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.88">
          <ellipse
            cx="0"
            cy="0"
            rx="15"
            ry="9"
            fill="rgba(76, 29, 149, 0.35)"
            stroke="#d8b4fe"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="8"
            ry="4.5"
            fill="rgba(12, 8, 22, 0.72)"
            stroke="#ebd084"
            strokeWidth="0.9"
          />
        </g>
      );
    case 'floating_rock':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.9">
          <ellipse cx="0" cy="9" rx="7" ry="2.2" fill="rgba(56, 189, 248, 0.35)" />
          <polygon points="-6,-1 0,-8 6,-1 3,5 -3,5" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1" />
        </g>
      );
    case 'ruin_ash':
      return (
        <g key={feat.id} transform={`translate(${feat.x}, ${feat.y}) scale(${s})`} opacity="0.88">
          <path
            d="M -9,6 L -9,-6 L -4,-3 L -4,6 M 1,6 L 1,-9 L 6,-5 L 8,-7 L 8,6"
            fill="#2b141a"
            stroke="#fb7185"
            strokeWidth="1"
          />
          <line x1="-13" y1="7" x2="13" y2="7" stroke="#f43f5e" strokeWidth="0.9" opacity="0.7" />
        </g>
      );
  }
};

const renderStateCrest = (st: AenaraStateTerritory) => {
  const { x, y } = st.crestPos;
  return (
    <g key={`crest-${st.id}`} transform={`translate(${x}, ${y})`} opacity="0.88" pointerEvents="none">
      <path
        d="M -7,-8 L 7,-8 L 7,1 C 7,6 0,10 0,10 C 0,10 -7,6 -7,1 Z"
        fill="#101822"
        stroke={st.crestColor}
        strokeWidth="1.25"
      />
      {st.crestSymbol === 'crown' ? (
        <path d="M -4,2 L -4,-3 L -1.5,0 L 0,-4 L 1.5,0 L 4,-3 L 4,2 Z" fill={st.crestColor} />
      ) : st.crestSymbol === 'sun' ? (
        <circle cx="0" cy="0" r="3.4" fill={st.crestColor} />
      ) : st.crestSymbol === 'tower' ? (
        <path d="M -3,4 L -3,-4 L -1,-4 L -1,-2 L 1,-2 L 1,-4 L 3,-4 L 3,4 Z" fill={st.crestColor} />
      ) : st.crestSymbol === 'anchor' ? (
        <path
          d="M 0,-4 L 0,4 M -3,-1 L 3,-1 M -3.5,2 Q 0,6 3.5,2"
          fill="none"
          stroke={st.crestColor}
          strokeWidth="1.3"
        />
      ) : st.crestSymbol === 'dragon' ? (
        <path d="M -3,3 L 0,-4 L 3,3 L 0,1 Z" fill={st.crestColor} />
      ) : st.crestSymbol === 'blade' ? (
        <path
          d="M -3.5,3.5 L 3.5,-3.5 M 3.5,3.5 L -3.5,-3.5"
          stroke={st.crestColor}
          strokeWidth="1.4"
        />
      ) : st.crestSymbol === 'shield' ? (
        <polygon points="0,-4.5 4,0 0,4.5 -4,0" fill={st.crestColor} />
      ) : st.crestSymbol === 'flame' ? (
        <path d="M 0,-4.5 C 3,-1 3.5,2 0,4.5 C -3.5,2 -3,-1 0,-4.5 Z" fill={st.crestColor} />
      ) : (
        <path
          d="M -4,0 Q -2,-3 0,0 T 4,0"
          fill="none"
          stroke={st.crestColor}
          strokeWidth="1.35"
        />
      )}
    </g>
  );
};

export const AzgaarAtlasMap: React.FC<AzgaarAtlasMapProps> = ({
  selectedNodeId,
  onSelectNode,
  editMode = false,
}) => {
  const atlas = useMemo(() => generateAenaraAtlas(26204), []);
  const [mapStyle, setMapStyle] = useState<AzgaarMapStyle>('political');
  const [layers, setLayers] = useState<AzgaarLayerFlags>(DEFAULT_LAYERS);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoverCell, setHoverCell] = useState<AenaraCellSample | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const [rulerActive, setRulerActive] = useState<boolean>(false);
  const [rulerPoints, setRulerPoints] = useState<MapPoint[]>([]);
  const [kritaMap, setKritaMap] = useState<ResolvedMediaEntry | null>(null);
  const dragOriginRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const kritaFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    let loadedEntries: Record<string, ResolvedMediaEntry> = {};
    loadScopedCustomMedia([KRITA_MAP_MEDIA_KEY])
      .then((res) => {
        if (!active) {
          revokeMediaEntries(res);
          return;
        }
        loadedEntries = res;
        setKritaMap(res[KRITA_MAP_MEDIA_KEY] ?? null);
      })
      .catch(() => {
        /* fallback silently */
      });
    return () => {
      active = false;
      revokeMediaEntries(loadedEntries);
    };
  }, []);

  const insulaPath = useMemo(() => pointsToSmoothSvgPath(atlas.insulaCoast, true), [atlas]);
  const insulaShallowPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.insulaShallowShelf, true),
    [atlas],
  );
  const insulaMidPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.insulaMidShelf, true),
    [atlas],
  );
  const insulaDeepPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.insulaDeepShelf, true),
    [atlas],
  );
  const sunacraPath = useMemo(() => pointsToSmoothSvgPath(atlas.sunacraCoast, true), [atlas]);
  const sunacraShelfPath = useMemo(() => pointsToSmoothSvgPath(atlas.sunacraShelf, true), [atlas]);
  const geloVibrantePath = useMemo(
    () => pointsToSmoothSvgPath(atlas.geloVibranteBand, true),
    [atlas],
  );
  const sunacraIcebergPaths = useMemo(
    () => atlas.sunacraIcebergs.map((ib) => pointsToSmoothSvgPath(ib, true)),
    [atlas],
  );
  const marEstreladoPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.marEstreladoPoly, true),
    [atlas],
  );
  const dlumaIslandPaths = useMemo(
    () => atlas.maresDlumaIslands.map((isl) => pointsToSmoothSvgPath(isl, true)),
    [atlas],
  );
  const marNegroSouthPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.marNegroSouthCoast, true),
    [atlas],
  );
  const marNegroSouthShelfPath = useMemo(
    () => pointsToSmoothSvgPath(atlas.marNegroSouthShelf, true),
    [atlas],
  );
  const statePaths = useMemo(
    () =>
      atlas.states.map((st) => ({
        state: st,
        d: pointsToSmoothSvgPath(st.polygon, true),
      })),
    [atlas],
  );
  const elevationBandPaths = useMemo(
    () =>
      atlas.elevationBands.map((b) => ({
        band: b,
        d: pointsToSmoothSvgPath(b.polygon, true),
      })),
    [atlas],
  );

  const rulerMeasurement = useMemo(() => {
    if (rulerPoints.length < 2) return null;
    return measureAtlasDistance(rulerPoints[0], rulerPoints[1]);
  }, [rulerPoints]);

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxOffsetX = (atlas.width * (z - 1)) / 2 + 40;
    const maxOffsetY = (atlas.height * (z - 1)) / 2 + 30;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
    };
  };

  const applyZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.0, Number((prev + delta).toFixed(2))));
      setPan((p) => (next === 1 ? { x: 0, y: 0 } : clampPan(p.x, p.y, next)));
      return next;
    });
  };

  const resetCamera = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleUploadKritaMap = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const saved = await saveCustomMedia(KRITA_MAP_MEDIA_KEY, file);
      setKritaMap((prev) => {
        if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url);
        return saved;
      });
      resetCamera();
    } catch {
      /* ignore */
    }
    e.target.value = '';
  };

  const handleClearKritaMap = async () => {
    await deleteCustomMedia(KRITA_MAP_MEDIA_KEY).catch(() => undefined);
    setKritaMap((prev) => {
      if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url);
      return null;
    });
    resetCamera();
  };

  const clientToWorld = (clientX: number, clientY: number): MapPoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const rawX = ((clientX - rect.left) / rect.width) * atlas.width;
    const rawY = ((clientY - rect.top) / rect.height) * atlas.height;
    return {
      x: (rawX - atlas.width / 2 - pan.x) / zoom + atlas.width / 2,
      y: (rawY - atlas.height / 2 - pan.y) / zoom + atlas.height / 2,
    };
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (dragging && dragOriginRef.current) {
      const dx = ((e.clientX - dragOriginRef.current.mx) / rect.width) * atlas.width;
      const dy = ((e.clientY - dragOriginRef.current.my) / rect.height) * atlas.height;
      setPan(clampPan(dragOriginRef.current.px + dx, dragOriginRef.current.py + dy, zoom));
      return;
    }

    const pt = clientToWorld(e.clientX, e.clientY);
    if (pt) setHoverCell(sampleAtlasCell(atlas, pt.x, pt.y));
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (rulerActive) {
      const pt = clientToWorld(e.clientX, e.clientY);
      if (!pt) return;
      setRulerPoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
      return;
    }
    if ((e.target as HTMLElement).closest('[data-map-node]')) return;
    setDragging(true);
    dragOriginRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
  };

  const handleMouseUp = () => {
    setDragging(false);
    dragOriginRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    applyZoom(e.deltaY < 0 ? 0.2 : -0.2);
  };

  const getTerritoryFill = (state: AenaraStateTerritory) => {
    if (mapStyle === 'danger') return getDangerScaleFill(state.dangerScale);
    if (mapStyle === 'biomes') return getStateBiomeFill(state.nodeId);
    if (mapStyle === 'elevation') return 'rgba(42, 92, 74, 0.36)';
    return state.politicalFill;
  };

  const getElevBandFill = (level: 1 | 2 | 3) => {
    if (mapStyle === 'elevation') {
      if (level === 3) return 'rgba(218, 178, 128, 0.72)';
      if (level === 2) return 'rgba(176, 144, 88, 0.56)';
      return 'rgba(98, 142, 82, 0.44)';
    }
    if (level === 3) return 'rgba(255, 255, 255, 0.08)';
    if (level === 2) return 'rgba(255, 255, 255, 0.045)';
    return 'rgba(255, 255, 255, 0.025)';
  };

  return (
    <div
      data-testid="azgaar-atlas-container"
      className="rpg-window p-3 flex flex-col gap-2 min-h-0 overflow-hidden"
    >
      <input
        ref={kritaFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleUploadKritaMap}
      />

      {/* Barra Superior: Título + Upload Mapa Krita + Zoom / Pan / Régua */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="rpg-label text-[17px] leading-tight">ATLAS DE AENARA · APORIA</h2>
          {editMode ? (
            <>
              <button
                type="button"
                data-testid="map-upload-krita-btn"
                onClick={() => kritaFileRef.current?.click()}
                className="rpg-nav-btn active px-2.5 py-1 inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-4 h-4 shrink-0" />
                <span>Subir Mapa Autoral Krita (.PNG/.JPG)</span>
              </button>
              {kritaMap ? (
                <button
                  type="button"
                  data-testid="map-reset-krita-btn"
                  onClick={handleClearKritaMap}
                  className="rpg-btn px-2.5 py-1 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Restaurar Atlas</span>
                </button>
              ) : null}
            </>
          ) : null}
        </div>

        {/* Controles de Zoom, Régua & Marcadores */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="azgaar-layer-monuments"
            onClick={() => setLayers((prev) => ({ ...prev, monuments: !prev.monuments }))}
            className={`rpg-btn px-2.5 py-1 inline-flex items-center gap-1 ${
              layers.monuments ? 'active' : ''
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Marcadores</span>
          </button>

          <button
            type="button"
            data-testid="azgaar-ruler-toggle"
            onClick={() => {
              setRulerActive((v) => {
                if (v) setRulerPoints([]);
                return !v;
              });
            }}
            className={`rpg-btn px-2.5 py-1 inline-flex items-center gap-1 ${
              rulerActive ? 'active' : ''
            }`}
          >
            <Ruler className="w-4 h-4 shrink-0" />
            <span>{rulerActive ? 'Régua ON' : 'Medir'}</span>
          </button>

          <button
            type="button"
            data-testid="azgaar-zoom-out"
            onClick={() => applyZoom(-0.25)}
            className="rpg-btn px-2.5 py-1"
            title="Afastar Zoom"
          >
            -
          </button>
          <span className="rpg-title text-[14px] px-2 py-1 bg-[#0b111b] border-2 border-[#6e8191] text-[#ebd084] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            data-testid="azgaar-zoom-in"
            onClick={() => applyZoom(0.25)}
            className="rpg-btn px-2.5 py-1"
            title="Aproximar Zoom"
          >
            +
          </button>
          <button
            type="button"
            data-testid="azgaar-zoom-reset"
            onClick={resetCamera}
            className="rpg-btn px-2.5 py-1"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Sub-barra: Estilos do Atlas Base + Leitura de Coordenada / Régua */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        {!kritaMap ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`azgaar-style-${opt.id}`}
                onClick={() => setMapStyle(opt.id)}
                className={`rpg-nav-btn px-2.5 py-1 ${mapStyle === opt.id ? 'active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="rpg-label text-[14px]">
            Mapa Autoral Ativo: <strong className="text-white">{kritaMap.fileName}</strong>
          </span>
        )}

        <div
          data-testid="azgaar-cell-readout"
          className="rpg-text text-[14px] text-[#dce6f0] tabular-nums truncate"
        >
          {rulerMeasurement ? (
            <span data-testid="azgaar-ruler-readout" className="text-[#ebd084]">
              Régua: {rulerMeasurement.summary}
            </span>
          ) : rulerActive ? (
            <span className="text-[#4ce0f5]">
              {rulerPoints.length === 0
                ? 'Clique no ponto de partida no mapa...'
                : 'Clique no destino para medir distância em km...'}
            </span>
          ) : hoverCell ? (
            <>
              <strong className="text-[#ebd084]">{hoverCell.realmName}</strong>
              {' · '}
              <span>{hoverCell.biome}</span>
              {' · '}
              <span>
                {hoverCell.elevationMeters === -9999
                  ? 'Sem Fundo'
                  : `${hoverCell.elevationMeters}m`}
              </span>
              {' · '}
              <span className="text-[#fda4af]">Escala {hoverCell.dangerScale.toFixed(1)}</span>
            </>
          ) : (
            <span>Arraste para mover · Roda do mouse para Zoom · Clique nos marcos</span>
          )}
        </div>
      </div>

      {/* Palco Cartográfico Interativo (Atlas Vetorial ou Mapa Autoral Krita .PNG/.JPG) */}
      <div className="flex-1 min-h-0 bg-[#081019] border-2 border-[#8c9fae] relative overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] select-none">
        <svg
          ref={svgRef}
          id="aenara-map-svg"
          viewBox={`0 0 ${atlas.width} ${atlas.height}`}
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full ${
            rulerActive ? 'cursor-crosshair' : dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          role="img"
          aria-label="Atlas Cartográfico de Aenara — Insula Terrena, Mar Estrelado e Sunacra"
          onMouseMove={handleSvgMouseMove}
          onMouseLeave={() => {
            setHoverCell(null);
            handleMouseUp();
          }}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onWheel={handleWheel}
        >
          <defs>
            <radialGradient id="azgaarOcean" cx="46%" cy="54%" r="65%">
              <stop offset="0%" stopColor="#163a4f" />
              <stop offset="65%" stopColor="#0c2231" />
              <stop offset="100%" stopColor="#061018" />
            </radialGradient>

            <linearGradient id="azgaarLandBase" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#28313a" />
              <stop offset="50%" stopColor="#1f2931" />
              <stop offset="100%" stopColor="#172027" />
            </linearGradient>

            <linearGradient id="sunacraIce" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#213f59" />
              <stop offset="100%" stopColor="#102436" />
            </linearGradient>

            <radialGradient id="abyssalStarSea" cx="55%" cy="48%" r="62%">
              <stop offset="0%" stopColor="#03040a" />
              <stop offset="72%" stopColor="#070b1a" />
              <stop offset="100%" stopColor="#0f1b30" />
            </radialGradient>

            <pattern id="azgaarOceanHatch" width="24" height="12" patternUnits="userSpaceOnUse">
              <path
                d="M 2 6 Q 6 3, 10 6 T 18 6"
                fill="none"
                stroke="#254c61"
                strokeWidth="0.75"
                opacity="0.32"
              />
            </pattern>

            <clipPath id="insulaCoastClip">
              <path d={insulaPath} />
            </clipPath>

            <filter id="atlasNodeGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Grupo de Câmera (Zoom + Pan) */}
          <g
            transform={`translate(${atlas.width / 2 + pan.x}, ${atlas.height / 2 + pan.y}) scale(${zoom}) translate(${-atlas.width / 2}, ${-atlas.height / 2})`}
          >
            {kritaMap ? (
              /* Mapa Autoral Krita (.PNG/.JPG) com Suporte Direto a Zoom/Pan + Marcadores Clicáveis */
              <image
                href={kritaMap.url}
                x="0"
                y="0"
                width={atlas.width}
                height={atlas.height}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : (
              <>
                {/* 1. Oceano Base + Grade */}
                <rect width={atlas.width} height={atlas.height} fill="url(#azgaarOcean)" />
                <rect width={atlas.width} height={atlas.height} fill="url(#azgaarOceanHatch)" />

                {layers.grid ? (
                  <g stroke="#24485c" strokeWidth="0.8" strokeDasharray="3 6" opacity="0.55">
                    {[120, 240, 360, 480].map((gy) => (
                      <line key={`lat-${gy}`} x1="0" y1={gy} x2={atlas.width} y2={gy} />
                    ))}
                    {[166, 333, 500, 666, 833].map((gx) => (
                      <line key={`lon-${gx}`} x1={gx} y1="0" x2={gx} y2={atlas.height} />
                    ))}
                  </g>
                ) : null}

                {/* 2. Mar Estrelado (Sem Fundo · Estreito NE entre Borineya e Sunacra) */}
                <g>
                  <path
                    d={marEstreladoPath}
                    fill="url(#abyssalStarSea)"
                    stroke="#ebd084"
                    strokeWidth="1.35"
                    strokeDasharray="5 3"
                  />
                  <ellipse
                    cx="824"
                    cy="176"
                    rx="116"
                    ry="40"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="0.7"
                    strokeDasharray="4 4"
                    opacity="0.34"
                  />
                  <ellipse
                    cx="824"
                    cy="176"
                    rx="66"
                    ry="22"
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="0.8"
                    strokeDasharray="2 3"
                    opacity="0.48"
                  />
                  {atlas.starsInAbyss.map((st, idx) => (
                    <circle
                      key={`star-${idx}`}
                      cx={st.x}
                      cy={st.y}
                      r={st.r}
                      fill="#fde68a"
                      opacity={st.opacity}
                    />
                  ))}
                  <text
                    x="828"
                    y="174"
                    textAnchor="middle"
                    fill="#ebd084"
                    stroke="#03040a"
                    strokeWidth="2.4"
                    paintOrder="stroke"
                    fontFamily="Chakra Petch, sans-serif"
                    fontSize="12.5"
                    fontWeight="700"
                  >
                    MAR ESTRELADO
                  </text>
                  <text
                    x="828"
                    y="189"
                    textAnchor="middle"
                    fill="#fda4af"
                    stroke="#03040a"
                    strokeWidth="2"
                    paintOrder="stroke"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    SEM FUNDO · ESCALA 5.0
                  </text>
                </g>

                {/* 3. Batimetria (Insula Terrena, Sunacra & Costa Meridional do Mar Negro) */}
                <path
                  d={insulaDeepPath}
                  fill="rgba(26, 78, 102, 0.22)"
                  stroke="#255a70"
                  strokeWidth="0.8"
                  strokeDasharray="6 4"
                />
                <path
                  d={insulaMidPath}
                  fill="rgba(42, 112, 138, 0.22)"
                  stroke="#3a88a3"
                  strokeWidth="0.85"
                  opacity="0.72"
                />
                <path
                  d={insulaShallowPath}
                  fill="rgba(72, 160, 186, 0.26)"
                  stroke="#67c8e0"
                  strokeWidth="1.05"
                  opacity="0.78"
                />
                <path
                  d={sunacraShelfPath}
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke="#38bdf8"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />
                <path
                  d={marNegroSouthShelfPath}
                  fill="rgba(30, 68, 92, 0.26)"
                  stroke="#3a88a3"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />

                {/* 4. Continente Sunacra & Faixa do Gelo Vibrante (Norte/NE) */}
                <path
                  d={geloVibrantePath}
                  fill="rgba(125, 211, 252, 0.18)"
                  stroke="#7dd3fc"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <path
                  d={sunacraPath}
                  fill={mapStyle === 'danger' ? 'rgba(185, 28, 28, 0.65)' : 'url(#sunacraIce)'}
                  stroke="#7dd3fc"
                  strokeWidth="1.8"
                />
                {sunacraIcebergPaths.map((d, i) => (
                  <path
                    key={`iceberg-${i}`}
                    d={d}
                    fill="#1e3a52"
                    stroke="#7dd3fc"
                    strokeWidth="1"
                  />
                ))}
                <text
                  x="430"
                  y="28"
                  textAnchor="middle"
                  fill="#bae6fd"
                  stroke="#07121e"
                  strokeWidth="2.8"
                  paintOrder="stroke"
                  fontFamily="Chakra Petch, sans-serif"
                  fontSize="13.5"
                  fontWeight="700"
                >
                  CONTINENTE SUNACRA &amp; GELO VIBRANTE [ESCALA 5.0]
                </text>
                <text
                  x="832"
                  y="113"
                  textAnchor="middle"
                  fill="#e0f2fe"
                  stroke="#07121e"
                  strokeWidth="2.2"
                  paintOrder="stroke"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontSize="9"
                  fontWeight="700"
                >
                  FRONTEIRA DO GELO VIBRANTE
                </text>

                {/* 5. Insula Terrena (Massa Continental Orgânica) */}
                <path
                  d={insulaPath}
                  fill="url(#azgaarLandBase)"
                  stroke="#12181f"
                  strokeWidth="3.8"
                />

                <g clipPath="url(#insulaCoastClip)">
                  {statePaths
                    .filter(({ state }) => state.id !== 'state_mares_dluma')
                    .map(({ state, d }) => (
                      <path
                        key={state.id}
                        d={d}
                        fill={getTerritoryFill(state)}
                        stroke={layers.borders ? state.politicalStroke : 'none'}
                        strokeWidth={
                          layers.borders ? (selectedNodeId === state.nodeId ? 2.6 : 1.35) : 0
                        }
                        strokeDasharray={selectedNodeId === state.nodeId ? undefined : '5 3'}
                      />
                    ))}

                  {elevationBandPaths.map(({ band, d }) => (
                    <path
                      key={band.id}
                      d={d}
                      fill={getElevBandFill(band.level)}
                      stroke={
                        mapStyle === 'elevation' ? '#ebd084' : 'rgba(197, 212, 224, 0.22)'
                      }
                      strokeWidth={mapStyle === 'elevation' ? '1.1' : '0.65'}
                      strokeDasharray={mapStyle === 'elevation' ? undefined : '2 3'}
                    />
                  ))}
                </g>

                <path d={insulaPath} fill="none" stroke="#c5d4e0" strokeWidth="2" />

                {/* 5b. Costa Meridional (Além do Mar Negro — Destino Livro 4) */}
                <g>
                  <path
                    d={marNegroSouthPath}
                    fill={mapStyle === 'danger' ? getDangerScaleFill(2.4) : '#1d2732'}
                    stroke="#9eb4c4"
                    strokeWidth="1.8"
                  />
                  <text
                    x="336"
                    y="584"
                    textAnchor="middle"
                    fill="#cbd5e1"
                    stroke="#060d14"
                    strokeWidth="2.4"
                    paintOrder="stroke"
                    fontFamily="Chakra Petch, sans-serif"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    COSTA ALÉM DO MAR NEGRO
                  </text>
                </g>

                {/* Arquipélago Mares D'Luma (Sudeste de Sunavesta) */}
                <g>
                  <ellipse
                    cx="304"
                    cy="446"
                    rx="74"
                    ry="34"
                    fill="rgba(14, 165, 233, 0.16)"
                    stroke="#38bdf8"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  {dlumaIslandPaths.map((d, idx) => (
                    <path
                      key={`dluma-${idx}`}
                      d={d}
                      fill={mapStyle === 'danger' ? getDangerScaleFill(1.8) : '#1a495c'}
                      stroke="#7dd3fc"
                      strokeWidth="1.4"
                    />
                  ))}
                </g>

                {/* 6. Rios Nascendo nas Cordilheiras e Desaguando em Deltas Costeiros */}
                {layers.rivers ? (
                  <g fill="none" strokeLinecap="round">
                    {atlas.rivers.map((riv) => (
                      <g key={riv.id}>
                        <path
                          d={pointsToSmoothSvgPath(riv.points, false)}
                          stroke="#0a1f2e"
                          strokeWidth={riv.width + 1.8}
                          opacity="0.58"
                        />
                        <path
                          d={pointsToSmoothSvgPath(riv.points, false)}
                          stroke="#38bdf8"
                          strokeWidth={riv.width}
                          opacity="0.9"
                        />
                        {riv.deltas?.map((branch, bi) => (
                          <path
                            key={`${riv.id}-delta-${bi}`}
                            d={pointsToSmoothSvgPath(branch, false)}
                            stroke="#38bdf8"
                            strokeWidth={Math.max(1.2, riv.width * 0.62)}
                            opacity="0.82"
                          />
                        ))}
                      </g>
                    ))}
                  </g>
                ) : null}

                {/* 7. Relevo (Cordilheiras de Fronteira, Florestas, Barreira Intransponível de Lacamatrias) */}
                {layers.relief ? (
                  <g>{atlas.relief.map((feat) => renderReliefStamp(feat))}</g>
                ) : null}

                {/* 8. Estradas, Rotas Marítimas e Ponte-Muralha Nakrov (Rumo a Sunacra) */}
                {layers.routes ? (
                  <g fill="none">
                    {atlas.routes.map((rt) => {
                      const d = pointsToSmoothSvgPath(rt.points, false);
                      if (rt.kind === 'bridge') {
                        const bx = atlas.nakrovBitePos.x;
                        const by = atlas.nakrovBitePos.y;
                        return (
                          <g key={rt.id}>
                            <path d={d} stroke="#111827" strokeWidth="7.5" strokeLinecap="butt" />
                            <path
                              d={d}
                              stroke="#f43f5e"
                              strokeWidth="3.4"
                              strokeDasharray="8 3"
                            />
                            {/* Ruptura da Mordida Abissal sobre o Mar Estrelado */}
                            <path
                              d={`M ${bx - 6},${by - 10} L ${bx + 7},${by - 5} L ${bx - 1},${by + 1} L ${bx + 9},${by + 6} L ${bx - 4},${by + 11}`}
                              stroke="#fef08a"
                              strokeWidth="2.1"
                              fill="none"
                            />
                            <circle
                              cx={bx + 4}
                              cy={by}
                              r="11"
                              fill="none"
                              stroke="#fb7185"
                              strokeWidth="1.2"
                              strokeDasharray="3 2"
                              opacity="0.85"
                            />
                          </g>
                        );
                      }
                      if (rt.kind === 'bridge_projected') {
                        return (
                          <path
                            key={rt.id}
                            d={d}
                            stroke="#fda4af"
                            strokeWidth="1.6"
                            strokeDasharray="3 4"
                            opacity="0.65"
                          />
                        );
                      }
                      if (rt.kind === 'sea') {
                        return (
                          <path
                            key={rt.id}
                            d={d}
                            stroke="#7dd3fc"
                            strokeWidth="1.9"
                            strokeDasharray="6 5"
                            opacity="0.85"
                          />
                        );
                      }
                      return (
                        <path
                          key={rt.id}
                          d={d}
                          stroke="#ebd084"
                          strokeWidth="1.75"
                          strokeDasharray="5 4"
                          opacity="0.82"
                        />
                      );
                    })}
                  </g>
                ) : null}

                {/* 9. Brasões */}
                {layers.crests ? (
                  <g>{atlas.states.map((st) => renderStateCrest(st))}</g>
                ) : null}

                {/* 10. Rótulos dos Reinos & Mares (Chakra Petch Bold — Zero Serif) */}
                {layers.labels ? (
                  <g pointerEvents="none">
                    {atlas.states
                      .filter((st) => st.id !== 'state_mares_dluma')
                      .map((st) => (
                        <text
                          key={`lbl-${st.id}`}
                          x={st.labelPos.x}
                          y={st.labelPos.y}
                          transform={`rotate(${st.labelAngle}, ${st.labelPos.x}, ${st.labelPos.y})`}
                          textAnchor="middle"
                          fill="#ebd084"
                          stroke="#071018"
                          strokeWidth="2.8"
                          paintOrder="stroke"
                          fontFamily="Chakra Petch, sans-serif"
                          fontSize="10.5"
                          fontWeight="700"
                          opacity="0.72"
                        >
                          {st.shortLabel}
                        </text>
                      ))}
                    <text
                      x="388"
                      y="522"
                      textAnchor="middle"
                      fill="#94a3b8"
                      stroke="#050b12"
                      strokeWidth="2.4"
                      paintOrder="stroke"
                      fontFamily="Chakra Petch, sans-serif"
                      fontSize="12"
                      fontWeight="700"
                      opacity="0.9"
                    >
                      MAR NEGRO (ROTA LIVRO 4)
                    </text>
                  </g>
                ) : null}
              </>
            )}

            {/* 11. Marcadores Clicáveis das Regiões Canônicas (Sempre sobrepostos ao Atlas ou ao Mapa Krita!) */}
            {layers.monuments ? (
              <g>
                {atlas.settlements.map((st) => {
                  const isSelected = selectedNodeId === st.nodeId && st.primary;
                  const labelAbove =
                    st.id === 'sub_emaalov_mansion' ||
                    st.id === 'sub_vila_cascavel' ||
                    st.id === 'sub_roi_casta';
                  const labelOffsetY = labelAbove ? -12 : st.primary ? 20 : 15;
                  return (
                    <g
                      key={st.id}
                      data-map-node={st.nodeId}
                      data-testid={`atlas-node-${st.id}`}
                      onClick={(e) => {
                        if (rulerActive) return;
                        e.stopPropagation();
                        onSelectNode(st.nodeId);
                      }}
                      className="cursor-pointer focus:outline-none"
                      role="button"
                      tabIndex={0}
                      aria-label={st.name}
                    >
                      {isSelected ? (
                        <circle
                          cx={st.x}
                          cy={st.y}
                          r={st.primary ? 16 : 11}
                          fill="rgba(235, 208, 132, 0.22)"
                          stroke="#ebd084"
                          strokeWidth="2.4"
                          filter="url(#atlasNodeGlow)"
                        />
                      ) : null}

                      {st.kind === 'capital' ? (
                        <g>
                          <circle
                            cx={st.x}
                            cy={st.y}
                            r={st.primary ? 8 : 5.5}
                            fill="#0d1720"
                            stroke={st.color}
                            strokeWidth="2.4"
                          />
                          <circle cx={st.x} cy={st.y} r="3.2" fill="#ebd084" />
                        </g>
                      ) : st.kind === 'abyss' ? (
                        <rect
                          x={st.x - 6.5}
                          y={st.y - 6.5}
                          width="13"
                          height="13"
                          transform={`rotate(45, ${st.x}, ${st.y})`}
                          fill="#1c0810"
                          stroke={st.color}
                          strokeWidth="2.1"
                        />
                      ) : st.kind === 'monument' ? (
                        <polygon
                          points={`${st.x},${st.y - 8.5} ${st.x + 7.5},${st.y + 5.5} ${st.x - 7.5},${st.y + 5.5}`}
                          fill="#10291e"
                          stroke={st.color}
                          strokeWidth="2"
                        />
                      ) : st.kind === 'port' ? (
                        <g>
                          <circle
                            cx={st.x}
                            cy={st.y}
                            r="6.5"
                            fill="#0b1f33"
                            stroke={st.color}
                            strokeWidth="2"
                          />
                          <circle cx={st.x} cy={st.y} r="2.2" fill="#ffffff" />
                        </g>
                      ) : (
                        <circle
                          cx={st.x}
                          cy={st.y}
                          r={st.primary ? 7 : 4.5}
                          fill="#171024"
                          stroke={st.color}
                          strokeWidth="2"
                        />
                      )}

                      <text
                        x={st.x}
                        y={st.y + labelOffsetY}
                        textAnchor="middle"
                        fill={isSelected ? '#ebd084' : st.primary ? '#ffffff' : '#cbd5e1'}
                        stroke="#000000"
                        strokeWidth="3.5"
                        paintOrder="stroke"
                        fontFamily="Chakra Petch, sans-serif"
                        fontSize={st.primary ? '11' : '9.2'}
                        fontWeight="700"
                      >
                        {st.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : null}

            {/* 12. Régua de Distância Ativa */}
            {rulerPoints.length > 0 ? (
              <g pointerEvents="none">
                {rulerPoints.map((pt, idx) => (
                  <g key={`rp-${idx}`} transform={`translate(${pt.x}, ${pt.y})`}>
                    <circle r="6" fill="#254473" stroke="#ebd084" strokeWidth="2.2" />
                    <circle r="2" fill="#ffffff" />
                  </g>
                ))}
                {rulerPoints.length === 2 && rulerMeasurement ? (
                  <>
                    <line
                      x1={rulerPoints[0].x}
                      y1={rulerPoints[0].y}
                      x2={rulerPoints[1].x}
                      y2={rulerPoints[1].y}
                      stroke="#ebd084"
                      strokeWidth="2.4"
                      strokeDasharray="6 4"
                    />
                    <g
                      transform={`translate(${(rulerPoints[0].x + rulerPoints[1].x) / 2}, ${
                        (rulerPoints[0].y + rulerPoints[1].y) / 2 - 14
                      })`}
                    >
                      <rect
                        x="-86"
                        y="-13"
                        width="172"
                        height="24"
                        fill="rgba(17, 23, 34, 0.94)"
                        stroke="#8c9fae"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill="#ebd084"
                        fontFamily="Chakra Petch, sans-serif"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {rulerMeasurement.km} km · ~{rulerMeasurement.carriageDays}d
                      </text>
                    </g>
                  </>
                ) : null}
              </g>
            ) : null}
          </g>

          {/* Rosa dos Ventos Prateada/Ouro-Pálido */}
          <g transform="translate(52, 536)" opacity="0.92" pointerEvents="none">
            <circle cx="0" cy="0" r="30" fill="rgba(17,23,34,0.88)" stroke="#8c9fae" strokeWidth="1.5" />
            <polygon points="0,-28 5,-5 0,0 -5,-5" fill="#ebd084" />
            <polygon points="0,28 5,5 0,0 -5,5" fill="#475569" />
            <polygon points="28,0 5,5 0,0 5,-5" fill="#4ce0f5" />
            <polygon points="-28,0 -5,5 0,0 -5,-5" fill="#cbd5e1" />
            <text
              x="0"
              y="-33"
              textAnchor="middle"
              fill="#ebd084"
              fontFamily="Chakra Petch, sans-serif"
              fontSize="11"
              fontWeight="700"
            >
              N
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};
