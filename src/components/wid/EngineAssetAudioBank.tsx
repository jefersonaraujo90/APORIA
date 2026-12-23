import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FolderGit2,
  Music,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { PSX_ZONES_MAP, type PsxZoneId } from '../../data/psxAssets';
import { APORIA_GITHUB_OST_CATALOG } from '../../data/aporiaGithubPack';
import {
  ENGINE_PLACEABLE_PROPS,
  createDefaultEngineProject,
  makeEngineEntityId,
  parseEngineProjectJson,
  serializeEngineProject,
  type AporiaEngineProjectV1,
  type AudioSlotId,
  type AudioSlotMapping,
  type RegisteredGithubAsset,
} from '../../game/aporiaEngine3d';
import { playEngineAudioSlot } from '../../game/engineAudioPlayer';
import {
  deleteCustomMedia,
  getEngineAudioSlotVaultKey,
  saveCustomMedia,
} from '../../game/mediaVault';

export interface EngineAssetAudioBankProps {
  project: AporiaEngineProjectV1;
  currentZoneId: PsxZoneId;
  muted: boolean;
  onUpdateProject: (updater: (prev: AporiaEngineProjectV1) => AporiaEngineProjectV1) => void;
  onReplaceProject: (next: AporiaEngineProjectV1) => void;
}

type AssetFilterId =
  | 'todos'
  | 'masmorra'
  | 'arquitetura'
  | 'natureza'
  | 'industrial'
  | 'armas'
  | 'reliquia'
  | 'github_custom';

const ASSET_FILTERS: readonly { id: AssetFilterId; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'masmorra', label: 'Masmorra' },
  { id: 'arquitetura', label: 'Arquitetura' },
  { id: 'natureza', label: 'Natureza' },
  { id: 'industrial', label: 'Industrial' },
  { id: 'armas', label: 'Armas' },
  { id: 'reliquia', label: 'Relíquias' },
  { id: 'github_custom', label: 'Registrados' },
];

const AUDIO_SLOT_ORDER: readonly AudioSlotId[] = [
  'shotRevolver',
  'shotShotgun',
  'bladeSlash',
  'hitImpact',
  'footstepStone',
  'footstepGrass',
  'ambientZone',
];

function triggerJsonDownload(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const EngineAssetAudioBank: React.FC<EngineAssetAudioBankProps> = ({
  project,
  currentZoneId,
  muted,
  onUpdateProject,
  onReplaceProject,
}) => {
  const [filter, setFilter] = useState<AssetFilterId>('todos');
  const [audioViewTab, setAudioViewTab] = useState<'sfx' | 'ost'>('sfx');
  const [playingOstId, setPlayingOstId] = useState<string | null>(null);
  const ostAudioRef = useRef<HTMLAudioElement | null>(null);
  const [newAssetLabel, setNewAssetLabel] = useState<string>('');
  const [newAssetCat, setNewAssetCat] =
    useState<RegisteredGithubAsset['category']>('character');
  const [newAssetPath, setNewAssetPath] = useState<string>(
    '/assets/aporia3d/characters/simple-character-psx.glb',
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [githubAudioDrafts, setGithubAudioDrafts] = useState<Record<string, string>>({});

  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    return () => {
      if (ostAudioRef.current) {
        ostAudioRef.current.pause();
        ostAudioRef.current = null;
      }
    };
  }, []);

  const handleToggleOst = (trackId: string, url: string, title: string) => {
    if (playingOstId === trackId && ostAudioRef.current) {
      ostAudioRef.current.pause();
      ostAudioRef.current = null;
      setPlayingOstId(null);
      setStatusMessage(`Trilha "${title}" pausada.`);
      return;
    }
    if (ostAudioRef.current) {
      ostAudioRef.current.pause();
      ostAudioRef.current = null;
    }
    const audio = new Audio(url);
    audio.volume = 0.55;
    audio.loop = true;
    audio.onended = () => setPlayingOstId(null);
    ostAudioRef.current = audio;
    setPlayingOstId(trackId);
    void audio.play().catch(() => {});
    setStatusMessage(`Reproduzindo Trilha OST: ${title}`);
  };

  const currentZoneName = PSX_ZONES_MAP[currentZoneId]?.name ?? currentZoneId;

  const filteredBuiltinProps = useMemo(() => {
    if (filter === 'github_custom') return [];
    if (filter === 'todos') return ENGINE_PLACEABLE_PROPS;
    return ENGINE_PLACEABLE_PROPS.filter((p) => p.category === filter);
  }, [filter]);

  const linkedCharacterCount = useMemo(
    () =>
      Object.values(project.characterRecipes).filter((r) => r.modelSource !== 'none').length,
    [project.characterRecipes],
  );

  const handleRegisterGithubAsset = () => {
    const cleanPath = newAssetPath.trim();
    const cleanLabel = newAssetLabel.trim() || cleanPath.split('/').pop() || 'Asset GitHub';
    if (!cleanPath) return;
    const entry: RegisteredGithubAsset = {
      id: makeEngineEntityId('gh_asset'),
      label: cleanLabel,
      category: newAssetCat,
      path: cleanPath,
      notes: 'Caminho pronto para sincronização via GitHub (/public/assets/...)',
    };
    onUpdateProject((prev) => ({
      ...prev,
      registeredGithubAssets: [entry, ...prev.registeredGithubAssets],
    }));
    setNewAssetLabel('');
    setStatusMessage(`Asset "${cleanLabel}" registrado no catálogo GitHub da Engine.`);
  };

  const handleRemoveGithubAsset = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      registeredGithubAssets: prev.registeredGithubAssets.filter((a) => a.id !== id),
    }));
  };

  const updateAudioSlot = (slotId: AudioSlotId, patch: Partial<AudioSlotMapping>) => {
    onUpdateProject((prev) => ({
      ...prev,
      audioSlots: {
        ...prev.audioSlots,
        [slotId]: {
          ...prev.audioSlots[slotId],
          ...patch,
          slotId,
        },
      },
    }));
  };

  const handleUploadLocalAudio = async (slotId: AudioSlotId, file: File) => {
    try {
      const key = getEngineAudioSlotVaultKey(slotId);
      await saveCustomMedia(key, file);
      updateAudioSlot(slotId, {
        source: 'local_vault',
        urlOrKey: key,
        fileName: file.name,
      });
      setStatusMessage(`Áudio "${file.name}" vinculado localmente ao slot ${slotId}.`);
    } catch {
      setStatusMessage('Falha ao salvar o arquivo de áudio no navegador (IndexedDB).');
    }
  };

  const handleBindGithubAudio = (slotId: AudioSlotId) => {
    const raw = (githubAudioDrafts[slotId] ?? '').trim();
    if (!raw) return;
    updateAudioSlot(slotId, {
      source: 'github',
      urlOrKey: raw,
      fileName: raw.split('/').pop() || raw,
    });
    setStatusMessage(`Slot ${slotId} apontado para o caminho GitHub "${raw}".`);
  };

  const handleResetAudioSlot = async (slotId: AudioSlotId) => {
    try {
      await deleteCustomMedia(getEngineAudioSlotVaultKey(slotId));
    } catch {
      // ignore if nothing stored
    }
    updateAudioSlot(slotId, {
      source: 'synth',
      urlOrKey: '',
      fileName: 'Síntese Web Audio (Padrão)',
    });
    setStatusMessage(`Slot ${slotId} restaurado para síntese Web Audio padrão.`);
  };

  const handleExportFullJson = () => {
    const json = serializeEngineProject(project);
    triggerJsonDownload('aporia-engine-project.json', json);
    setStatusMessage(
      `Projeto completo exportado (aporia-engine-project.json) — ${project.customProps.length} objetos, ${project.worldActors.length} NPCs/Inimigos.`,
    );
  };

  const handleExportZoneJson = () => {
    const zoneScoped: AporiaEngineProjectV1 = {
      ...project,
      customProps: project.customProps.filter((p) => p.zoneId === currentZoneId),
      customLights: project.customLights.filter((l) => l.zoneId === currentZoneId),
      customPortals: project.customPortals.filter((p) => p.zoneId === currentZoneId),
      worldActors: project.worldActors.filter((a) => a.zoneId === currentZoneId),
    };
    const json = serializeEngineProject(zoneScoped);
    triggerJsonDownload(`aporia-mapa-${currentZoneId}.json`, json);
    setStatusMessage(`Mapa "${currentZoneName}" exportado (aporia-mapa-${currentZoneId}.json).`);
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseEngineProjectJson(text);
      if (!parsed) {
        setStatusMessage('Arquivo JSON inválido ou incompatível com schemaVersion 1 da APORIA Engine.');
        return;
      }
      onReplaceProject(parsed);
      setStatusMessage(
        `Projeto importado com sucesso! ${parsed.customProps.length} objetos, ${parsed.customLights.length} luzes e ${parsed.worldActors.length} atores restaurados.`,
      );
    };
    reader.readAsText(file);
  };

  const handleConfirmResetProject = () => {
    const fresh = createDefaultEngineProject();
    onReplaceProject(fresh);
    setConfirmReset(false);
    setStatusMessage('Engine restaurada para o projeto padrão de fábrica.');
  };

  return (
    <div
      data-testid="engine-assets-audio-bank"
      className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[34fr_36fr_30fr] gap-2.5 overflow-hidden"
    >
      {/* ================================================================= */}
      {/* COLUNA 1: BANCO DE ASSETS DO GITHUB                               */}
      {/* ================================================================= */}
      <div className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
        <div className="pb-2 border-b border-white/15 shrink-0 flex items-center justify-between gap-2">
          <h2 className="rpg-label text-[16px] inline-flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[#ebd084]" />
            <span>BANCO DE ASSETS (GITHUB)</span>
          </h2>
          <span className="text-[12px] font-bold text-[#9eb4c7] tabular-nums">
            {ENGINE_PLACEABLE_PROPS.length + project.registeredGithubAssets.length} itens
          </span>
        </div>

        {/* Filtros de Categoria */}
        <div className="flex flex-wrap gap-1 shrink-0">
          {ASSET_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2 py-1 border text-[12px] font-bold whitespace-nowrap cursor-pointer ${
                filter === f.id
                  ? 'bg-[#254473] border-[#ebd084] text-white'
                  : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Registrar novo caminho de arquivo do GitHub */}
        <div className="p-2 bg-[#0d1420] border border-white/15 space-y-1.5 shrink-0">
          <span className="rpg-label text-[12px] block">
            REGISTRAR NOVO ASSET DO REPOSITÓRIO GITHUB
          </span>
          <div className="grid grid-cols-[1fr_auto] gap-1.5">
            <input
              type="text"
              data-testid="asset-bank-label-input"
              value={newAssetLabel}
              onChange={(e) => setNewAssetLabel(e.target.value)}
              placeholder="Nome (ex: Samira Base Rig)"
              className="bg-[#091118] border border-[#526577] px-2 py-1 text-[12px] text-white focus:outline-none focus:border-[#ebd084]"
            />
            <select
              value={newAssetCat}
              onChange={(e) =>
                setNewAssetCat(e.target.value as RegisteredGithubAsset['category'])
              }
              className="bg-[#091118] border border-[#526577] px-1.5 py-1 text-[12px] text-white focus:outline-none focus:border-[#ebd084]"
            >
              <option value="character">Personagem</option>
              <option value="prop">Objeto 3D</option>
              <option value="weapon">Arma 3D</option>
              <option value="texture">Textura</option>
              <option value="audio">Áudio</option>
            </select>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              data-testid="asset-bank-path-input"
              value={newAssetPath}
              onChange={(e) => setNewAssetPath(e.target.value)}
              placeholder="/assets/psx/..."
              className="flex-1 min-w-0 bg-[#091118] border border-[#526577] px-2 py-1 text-[12px] text-[#7dd3fc] font-mono focus:outline-none focus:border-[#ebd084]"
            />
            <button
              type="button"
              data-testid="asset-bank-register-btn"
              onClick={handleRegisterGithubAsset}
              className="rpg-nav-btn active px-2.5 py-1 text-[12px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar</span>
            </button>
          </div>
        </div>

        {/* Lista de Assets */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
          {project.registeredGithubAssets.map((asset) => (
            <div
              key={asset.id}
              className="p-2 bg-[#131d2d] border border-[#ebd084]/45 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase text-[#ebd084] border border-[#ebd084]/50 px-1">
                    {asset.category}
                  </span>
                  <span className="text-[13px] font-bold text-white truncate">{asset.label}</span>
                </div>
                <div className="text-[11px] text-[#7dd3fc] font-mono truncate mt-0.5">
                  {asset.path}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveGithubAsset(asset.id)}
                className="p-1 text-[#fda4af] hover:bg-[#5D020A]/50 border border-transparent hover:border-[#fda4af]/40 cursor-pointer shrink-0"
                title="Remover registro"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {filteredBuiltinProps.map((prop) => (
            <div
              key={prop.id}
              className="p-2 bg-[#0e1522] border border-[#445668] flex flex-col gap-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-white truncate">{prop.label}</span>
                <span className="text-[11px] uppercase font-bold text-[#9eb4c7] shrink-0">
                  {prop.category} · {prop.defaultHeightU}u
                </span>
              </div>
              <div className="text-[11px] text-[#9eb4c7] font-mono truncate">
                {prop.sourcePath}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ================================================================= */}
      {/* COLUNA 2: MAPEADOR DE SFX (7 SLOTS) & TRILHA SONORA OST (8 FAIXAS)*/}
      {/* ================================================================= */}
      <div className="rpg-window p-3 flex flex-col gap-2 min-h-0 overflow-hidden">
        <div className="pb-2 border-b border-white/15 shrink-0 flex items-center justify-between gap-2">
          <h2 className="rpg-label text-[15px] inline-flex items-center gap-2">
            <Music className="w-4 h-4 text-[#ebd084]" />
            <span>ÁUDIO &amp; TRILHA OST</span>
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="audio-bank-tab-sfx"
              onClick={() => setAudioViewTab('sfx')}
              className={`px-2 py-0.5 border text-[11px] font-bold cursor-pointer ${
                audioViewTab === 'sfx'
                  ? 'bg-[#254473] border-[#ebd084] text-white'
                  : 'bg-[#101824] border-[#526577] text-[#9eb4c7]'
              }`}
            >
              Efeitos (7)
            </button>
            <button
              type="button"
              data-testid="audio-bank-tab-ost"
              onClick={() => setAudioViewTab('ost')}
              className={`px-2 py-0.5 border text-[11px] font-bold cursor-pointer ${
                audioViewTab === 'ost'
                  ? 'bg-[#254473] border-[#ebd084] text-white'
                  : 'bg-[#101824] border-[#526577] text-[#9eb4c7]'
              }`}
            >
              OST ({APORIA_GITHUB_OST_CATALOG.length})
            </button>
          </div>
        </div>

        {audioViewTab === 'ost' ? (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            <p className="rpg-text text-[12px] text-[#b8c7d6] leading-snug pb-1">
              Trilha Sonora Dark Fantasy importada do seu repositório GitHub. Clique para ouvir ou
              vincular como ambiente da Exploração 3D.
            </p>
            {APORIA_GITHUB_OST_CATALOG.map((track) => {
              const isPlaying = playingOstId === track.id;
              return (
                <div
                  key={track.id}
                  data-testid={`ost-track-${track.id}`}
                  className={`p-2 border flex items-center justify-between gap-2 ${
                    isPlaying
                      ? 'bg-[#19283e] border-[#ebd084]'
                      : 'bg-[#0e1522] border-[#526577]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white truncate">{track.title}</div>
                    <div className="text-[11px] text-[#9eb4c7] truncate">{track.mood}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`ost-play-${track.id}`}
                      onClick={() => handleToggleOst(track.id, track.url, track.title)}
                      className={`px-2 py-1 border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                        isPlaying
                          ? 'bg-[#5d020a] border-[#fda4af] text-white'
                          : 'rpg-nav-btn active'
                      }`}
                    >
                      {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isPlaying ? 'Parar' : 'Ouvir'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateAudioSlot('ambientZone', {
                          source: 'github',
                          urlOrKey: track.url,
                          fileName: `${track.title}.m4a`,
                        });
                        setStatusMessage(`Trilha "${track.title}" definida como Ambiente da Zona.`);
                      }}
                      className="rpg-btn px-2 py-1 text-[11px] cursor-pointer"
                      title="Usar esta música no slot Ambiente da Zona"
                    >
                      Usar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
        <>
        <p className="rpg-text text-[12px] text-[#b8c7d6] shrink-0 leading-snug">
          Cada ação na Exploração 3D dispara o slot abaixo (áudios Dimtorch do GitHub pré-vinculados).{' '}
          {muted ? <strong className="text-[#fda4af]">Áudio silenciado [M]</strong> : null}
        </p>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
          {AUDIO_SLOT_ORDER.map((slotId) => {
            const slot = project.audioSlots[slotId];
            if (!slot) return null;
            const draft = githubAudioDrafts[slotId] ?? (slot.source === 'github' ? slot.urlOrKey : '');
            return (
              <div
                key={slotId}
                data-testid={`audio-slot-card-${slotId}`}
                className="p-2.5 bg-[#0e1522] border border-[#526577] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white truncate">{slot.label}</div>
                    <div className="text-[11px] text-[#9eb4c7] truncate">
                      Fonte:{' '}
                      <span className="text-[#ebd084] font-bold">
                        {slot.source === 'synth'
                          ? 'Síntese Web Audio'
                          : slot.source === 'local_vault'
                            ? `Local (${slot.fileName})`
                            : `GitHub (${slot.fileName})`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`audio-slot-play-${slotId}`}
                      onClick={() => {
                        void playEngineAudioSlot(slot, false);
                        setStatusMessage(`Prévia tocada: ${slot.label}.`);
                      }}
                      className="rpg-nav-btn active px-2 py-1 text-[12px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Ouvir</span>
                    </button>
                    {slot.source !== 'synth' ? (
                      <button
                        type="button"
                        onClick={() => void handleResetAudioSlot(slotId)}
                        className="rpg-btn px-1.5 py-1 text-[11px] cursor-pointer"
                        title="Voltar para Síntese Padrão"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-2">
                  <Volume2 className="w-3.5 h-3.5 text-[#9eb4c7] shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(slot.volume * 100)}
                    onChange={(e) =>
                      updateAudioSlot(slotId, { volume: Number(e.target.value) / 100 })
                    }
                    className="flex-1 accent-[#ebd084] cursor-pointer"
                  />
                  <span className="text-[11px] font-bold text-white tabular-nums w-9 text-right">
                    {Math.round(slot.volume * 100)}%
                  </span>
                </div>

                {/* Upload Local ou Caminho GitHub */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      setGithubAudioDrafts((prev) => ({ ...prev, [slotId]: e.target.value }))
                    }
                    placeholder="/assets/audio/som.ogg"
                    className="flex-1 min-w-0 bg-[#091118] border border-[#445668] px-2 py-1 text-[11px] text-[#7dd3fc] font-mono focus:outline-none focus:border-[#ebd084]"
                  />
                  <button
                    type="button"
                    onClick={() => handleBindGithubAudio(slotId)}
                    className="rpg-btn px-2 py-1 text-[11px] whitespace-nowrap cursor-pointer"
                  >
                    GitHub
                  </button>
                  <button
                    type="button"
                    onClick={() => audioFileInputRefs.current[slotId]?.click()}
                    className="rpg-btn px-2 py-1 text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3 h-3 text-[#ebd084]" />
                    <span>Áudio</span>
                  </button>
                  <input
                    ref={(el) => {
                      audioFileInputRefs.current[slotId] = el;
                    }}
                    type="file"
                    accept=".wav,.ogg,.mp3,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadLocalAudio(slotId, file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        </>
        )}
      </div>

      {/* ================================================================= */}
      {/* COLUNA 3: RESUMO DO PROJETO & EXPORTAÇÃO / IMPORTAÇÃO JSON        */}
      {/* ================================================================= */}
      <div className="rpg-window p-3 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="pb-2 border-b border-white/15 shrink-0">
          <h2 className="rpg-label text-[16px] inline-flex items-center gap-2">
            <FileJson className="w-4 h-4 text-[#ebd084]" />
            <span>PROJETO JSON &amp; GITHUB</span>
          </h2>
          <p className="rpg-text text-[12px] text-[#b8c7d6] mt-1 leading-snug">
            Tudo que você constrói na Engine é salvo automaticamente no navegador e pode ser
            exportado em <span className="text-[#ebd084] font-bold">.JSON</span> para subir no
            repositório <span className="font-mono text-[#7dd3fc]">jefersonaraujo90/APORIA</span>.
          </p>
        </div>

        {/* Sumário Vivo do Projeto */}
        <div className="bg-[#0d1420] border border-white/15 p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#ebd084] pb-1 border-b border-white/10">
            <Database className="w-3.5 h-3.5" />
            <span>INVENTÁRIO DO PROJETO ATUAL</span>
          </div>
          <div className="rpg-stat-row py-1">
            <span className="rpg-label text-[13px]">Modelos 3D de Personagens</span>
            <span className="rpg-value text-[13px] tabular-nums">
              {linkedCharacterCount} / {Object.keys(project.characterRecipes).length}
            </span>
          </div>
          <div className="rpg-stat-row py-1">
            <span className="rpg-label text-[13px]">Objetos no Mapa 3D</span>
            <span className="rpg-value text-[13px] tabular-nums">{project.customProps.length}</span>
          </div>
          <div className="rpg-stat-row py-1">
            <span className="rpg-label text-[13px]">Luzes &amp; Portais</span>
            <span className="rpg-value text-[13px] tabular-nums">
              {project.customLights.length} luzes · {project.customPortals.length} portais
            </span>
          </div>
          <div className="rpg-stat-row py-1">
            <span className="rpg-label text-[13px]">NPCs &amp; Inimigos 3D</span>
            <span className="rpg-value text-[13px] tabular-nums">{project.worldActors.length}</span>
          </div>
          <div className="rpg-stat-row py-1">
            <span className="rpg-label text-[13px]">Câmera Padrão</span>
            <span className="rpg-value text-[13px]">
              {project.cameraPerspective === 'third_person' ? '3ª Pessoa' : '1ª Pessoa'}
            </span>
          </div>
        </div>

        {/* Botões de Exportação e Importação */}
        <div className="space-y-2">
          <button
            type="button"
            data-testid="engine-export-full-json-btn"
            onClick={handleExportFullJson}
            className="w-full rpg-nav-btn active py-2.5 px-3 inline-flex items-center justify-center gap-2 text-[13px] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#ebd084]" />
            <span>Exportar Projeto Completo (.JSON)</span>
          </button>

          <button
            type="button"
            data-testid="engine-export-zone-json-btn"
            onClick={handleExportZoneJson}
            className="w-full rpg-btn py-2 px-3 inline-flex items-center justify-center gap-2 text-[13px] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#7dd3fc]" />
            <span>Exportar Apenas Mapa: {currentZoneName}</span>
          </button>

          <button
            type="button"
            data-testid="engine-import-json-btn"
            onClick={() => jsonImportRef.current?.click()}
            className="w-full rpg-btn py-2 px-3 inline-flex items-center justify-center gap-2 text-[13px] cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#ebd084]" />
            <span>Importar Projeto da Engine (.JSON)</span>
          </button>

          <input
            ref={jsonImportRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportJsonFile(file);
              e.target.value = '';
            }}
          />
        </div>

        {/* Status Feedback */}
        {statusMessage ? (
          <div
            data-testid="engine-assets-status"
            className="p-2.5 bg-[#0c1624] border-l-4 border-l-[#4ce0f5] border border-white/15 flex items-start gap-2 text-[12px] text-[#dbeafe]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#4ce0f5] shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {/* Guia rápido para sincronizar com GitHub */}
        <div className="p-2.5 bg-[#0b111b] border border-white/10 text-[12px] text-[#9eb4c7] space-y-1">
          <div className="font-bold text-[#ebd084]">Fluxo Recomendado com Itch.io + GitHub</div>
          <p className="leading-snug">
            1. Baixe modelos <span className="text-white font-bold">.GLB</span> ou áudios{' '}
            <span className="text-white font-bold">.OGG/.WAV</span> no Itch.io e envie para o seu
            repositório GitHub.
          </p>
          <p className="leading-snug">
            2. Exporte o <span className="text-white font-mono">aporia-engine-project.json</span>{' '}
            aqui para manter seus personagens, mapas e inimigos versionados.
          </p>
        </div>

        {/* Reset de Fábrica (Confirmação inline em 2 cliques, zero window.confirm) */}
        <div className="mt-auto pt-2 border-t border-white/15">
          {!confirmReset ? (
            <button
              type="button"
              data-testid="engine-reset-project-btn"
              onClick={() => setConfirmReset(true)}
              className="w-full rpg-btn py-2 px-3 text-[12px] text-[#fda4af] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão da Engine</span>
            </button>
          ) : (
            <div className="p-2 bg-[#2a0c12] border border-[#fda4af]/60 space-y-2">
              <div className="text-[12px] text-[#fecdd3] font-bold">
                Confirmar restauração? Objetos e receitas locais voltarão ao padrão.
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="engine-reset-confirm-btn"
                  onClick={handleConfirmResetProject}
                  className="bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#fda4af] py-1.5 text-[12px] font-bold text-white cursor-pointer"
                >
                  Sim, Restaurar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rpg-btn py-1.5 text-[12px] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
