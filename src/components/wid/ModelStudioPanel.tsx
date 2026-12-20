import React, { useEffect, useRef, useState } from 'react';
import {
  ATTACH_SOCKETS,
  type AttachedAccessoryInfo,
  type AttachSocketId,
  type ModelImportMode,
} from '../../game/glbImporter';
import type { ModelStudioSnapshot } from '../../game/modelStudioManager';

export interface ModelStudioHandlers {
  onImportCharacters: (files: File[]) => void;
  onSelectCharacter: (id: string | null) => void;
  onUpdateCharacterTransform: (id: string, scale: number, rotationDeg: number) => void;
  onUpdateCharacterArmDrop: (id: string, armDropDeg: number) => void;
  onSelectCharacterClip: (id: string, clipName: string) => void;
  onRemoveCharacter: (id: string) => void;
  onImportAccessories: (files: File[], socket: AttachSocketId) => void;
  onSelectAccessory: (id: string | null) => void;
  onUpdateAccessory: (id: string, patch: Partial<AttachedAccessoryInfo>) => void;
  onRemoveAccessory: (id: string) => void;
  onImportWorldProps: (files: File[]) => void;
  onSelectWorldProp: (id: string | null) => void;
  onUpdateWorldProp: (
    id: string,
    patch: { x?: number; z?: number; dx?: number; dz?: number; scale?: number; rotationDeg?: number },
  ) => void;
  onBringWorldPropInFront: (id: string) => void;
  onDuplicateWorldProp: (id: string) => void;
  onSelectWorldPropClip: (id: string, clipName: string) => void;
  onRemoveWorldProp: (id: string) => void;
  onStartPropBrush: (id: string) => void;
  onStopPropBrush: () => void;
  onImportEnemies: (files: File[], mode: 'replace_main' | 'spawn_extra') => void;
  onSelectMainEnemy: (id: string | null) => void;
  onUpdateMainEnemyTransform: (id: string, scale: number, rotationDeg: number) => void;
  onUpdateMainEnemyArmDrop: (id: string, armDropDeg: number) => void;
  onSelectMainEnemyClip: (id: string, clipName: string) => void;
  onSpawnExtraFromMainEnemy: (id: string) => void;
  onRemoveExtraEnemy: (id: string) => void;
}

interface ModelStudioPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  studio: ModelStudioSnapshot;
  busyMode: ModelImportMode | null;
  errorMsg: string | null;
  handlers: ModelStudioHandlers;
}

const ACCEPT_FORMATS = '.glb,.gltf,.obj,.fbx';

export const ModelStudioPanel: React.FC<ModelStudioPanelProps> = ({
  open,
  onToggleOpen,
  studio,
  busyMode,
  errorMsg,
  handlers,
}) => {
  const [activeSection, setActiveSection] = useState<ModelImportMode>('character');
  const [defaultSocket, setDefaultSocket] = useState<AttachSocketId>('torso');
  const [enemyUploadMode, setEnemyUploadMode] = useState<'replace_main' | 'spawn_extra'>('replace_main');

  const charInputRef = useRef<HTMLInputElement | null>(null);
  const accInputRef = useRef<HTMLInputElement | null>(null);
  const propInputRef = useRef<HTMLInputElement | null>(null);
  const enemyInputRef = useRef<HTMLInputElement | null>(null);

  // Auto-focus "Cenário" section when user clicks a 3D prop directly in the viewport
  const prevSelectedPropRef = useRef<string | null>(studio.selectedPropId);
  useEffect(() => {
    if (studio.selectedPropId && studio.selectedPropId !== prevSelectedPropRef.current) {
      setActiveSection('prop');
    }
    prevSelectedPropRef.current = studio.selectedPropId;
  }, [studio.selectedPropId]);

  const handleFiles = (mode: ModelImportMode, e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (list.length === 0) return;
    setActiveSection(mode);
    if (mode === 'character') handlers.onImportCharacters(list);
    else if (mode === 'accessory') handlers.onImportAccessories(list, defaultSocket);
    else if (mode === 'prop') handlers.onImportWorldProps(list);
    else handlers.onImportEnemies(list, enemyUploadMode);
  };

  const activeChar =
    studio.activeCharacterId
      ? studio.characters.find((c) => c.id === studio.activeCharacterId) ?? null
      : null;

  const selectedAcc =
    studio.selectedAccessoryId
      ? studio.accessories.find((a) => a.id === studio.selectedAccessoryId) ?? null
      : studio.accessories[studio.accessories.length - 1] ?? null;

  const selectedProp =
    studio.selectedPropId
      ? studio.props.find((p) => p.id === studio.selectedPropId) ?? null
      : studio.props[studio.props.length - 1] ?? null;

  const activeEnemy =
    studio.activeEnemyId
      ? studio.enemies.find((e) => e.id === studio.activeEnemyId) ?? null
      : null;

  return (
    <>
      {/* 4 Hidden Multi-File Inputs (.glb, .gltf, .obj, .fbx) */}
      <input
        ref={charInputRef}
        data-testid="input-mode-character"
        type="file"
        accept={ACCEPT_FORMATS}
        multiple
        hidden
        onChange={(e) => handleFiles('character', e)}
      />
      <input
        ref={accInputRef}
        data-testid="input-mode-accessory"
        type="file"
        accept={ACCEPT_FORMATS}
        multiple
        hidden
        onChange={(e) => handleFiles('accessory', e)}
      />
      <input
        ref={propInputRef}
        data-testid="input-mode-prop"
        type="file"
        accept={ACCEPT_FORMATS}
        multiple
        hidden
        onChange={(e) => handleFiles('prop', e)}
      />
      <input
        ref={enemyInputRef}
        data-testid="input-mode-enemy"
        type="file"
        accept={ACCEPT_FORMATS}
        multiple
        hidden
        onChange={(e) => handleFiles('enemy', e)}
      />

      {!open ? null : (
        <aside
          data-testid="model-studio-panel"
          className="absolute top-12 right-3 bottom-14 w-[332px] z-[26] bg-[#091118]/96 border border-lux-gold/75 shadow-[0_12px_36px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#121c26] border-b border-lux-gold/55 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <svg
                className="w-3.5 h-3.5 text-lux-goldBright shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />
                <path d="M12 22V12m0 0 9-5m-9 5L3 7" />
              </svg>
              <span className="font-gothic text-[9.5px] font-bold text-lux-goldBright tracking-wide whitespace-nowrap">
                GERENCIADOR DE MODELOS 3D (.GLB)
              </span>
            </div>
            <button
              type="button"
              data-testid="btn-collapse-model-studio"
              onClick={onToggleOpen}
              className="px-1.5 py-0.5 bg-black/80 border border-lux-slate hover:border-lux-gold font-mono text-[9px] text-lux-parchment cursor-pointer shrink-0"
            >
              Recolher
            </button>
          </div>

          {/* 4 Direct Upload Buttons */}
          <div className="p-2 border-b border-lux-slate/80 bg-[#0d151d] space-y-1 shrink-0 font-mono text-[9px]">
            <button
              type="button"
              data-testid="btn-mode-character"
              disabled={busyMode !== null}
              onClick={() => charInputRef.current?.click()}
              className="w-full py-1.5 px-2 gothic-action-btn text-lux-goldBright font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="7" r="4" />
                <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
              </svg>
              <span className="truncate">
                {busyMode === 'character'
                  ? 'CARREGANDO PERSONAGEM...'
                  : 'IMPORTAR PERSONAGEM JOGÁVEL'}
              </span>
            </button>

            <button
              type="button"
              data-testid="btn-mode-accessory"
              disabled={busyMode !== null}
              onClick={() => accInputRef.current?.click()}
              className="w-full py-1.5 px-2 bg-[#16212c] border border-lux-gold/65 hover:bg-[#1e2d3b] text-amber-100 font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3z" />
              </svg>
              <span className="truncate">
                {busyMode === 'accessory'
                  ? 'ACOPLANDO ADEREÇO...'
                  : 'ACOPLAR ROUPA / ARMA / ADEREÇO NO CORPO'}
              </span>
            </button>

            <button
              type="button"
              data-testid="btn-mode-prop"
              disabled={busyMode !== null}
              onClick={() => propInputRef.current?.click()}
              className="w-full py-1.5 px-2 bg-[#14201c] border border-emerald-500/60 hover:bg-[#1b2e27] text-emerald-100 font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" />
              </svg>
              <span className="truncate">
                {busyMode === 'prop'
                  ? 'POSICIONANDO NO SOLO...'
                  : 'ESPALHAR ADEREÇO / OBJETO / NPC NO CENÁRIO'}
              </span>
            </button>

            <button
              type="button"
              data-testid="btn-mode-enemy"
              disabled={busyMode !== null}
              onClick={() => enemyInputRef.current?.click()}
              className="w-full py-1.5 px-2 bg-[#220c10] border border-lux-gold/65 hover:bg-lux-crimson text-rose-100 font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
              </svg>
              <span className="truncate">
                {busyMode === 'enemy'
                  ? 'INVOCANDO INIMIGO...'
                  : 'IMPORTAR INIMIGO / GANKI DE COMBATE'}
              </span>
            </button>

            <div className="text-[8px] text-gray-400 text-center">
              Aceita múltiplos arquivos: .GLB • .GLTF • .OBJ • .FBX
            </div>
            {errorMsg ? (
              <div className="bg-red-950/90 border border-red-500/70 px-1.5 py-1 text-[8.5px] text-rose-200">
                {errorMsg}
              </div>
            ) : null}
          </div>

          {/* 4 Inspector Section Tabs */}
          <div className="grid grid-cols-4 border-b border-lux-slate bg-black/90 font-mono text-[8.5px] shrink-0">
            {(
              [
                { id: 'character', label: `Hero (${studio.characters.length})` },
                { id: 'accessory', label: `Corpo (${studio.accessories.length})` },
                { id: 'prop', label: `Mapa (${studio.props.length})` },
                { id: 'enemy', label: `Ganki (${studio.enemies.length + studio.extraEnemies.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`studio-tab-${t.id}`}
                onClick={() => setActiveSection(t.id)}
                className={`py-1.5 border-r last:border-r-0 border-lux-slate/70 cursor-pointer transition-colors truncate px-1 ${
                  activeSection === t.id
                    ? 'bg-lux-gold text-black font-bold'
                    : 'text-gray-300 hover:text-lux-goldBright'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Active Inspector Scroll Body */}
          <div className="flex-1 overflow-y-auto p-2 space-y-2 font-mono text-[9px]">
            {/* ==================== MODE 1: CHARACTERS ==================== */}
            {activeSection === 'character' ? (
              <div data-testid="studio-section-character" className="space-y-2">
                <div className="space-y-1">
                  <div className="text-[8.5px] text-lux-gold uppercase font-bold">
                    Lista Rápida de Personagens Carregados (1 Clique)
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      data-testid="char-lib-default"
                      onClick={() => handlers.onSelectCharacter(null)}
                      className={`w-full text-left px-2 py-1 border cursor-pointer flex items-center justify-between ${
                        studio.activeCharacterId === null
                          ? 'bg-lux-gold/25 border-lux-gold text-lux-goldBright font-bold'
                          : 'bg-black/70 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                      }`}
                    >
                      <span className="truncate">Padrão (Samira / Alcyone)</span>
                      <span className="text-[8px] uppercase text-gray-400">4.3u</span>
                    </button>

                    {studio.characters.map((ch) => {
                      const isActive = studio.activeCharacterId === ch.id;
                      return (
                        <div
                          key={ch.id}
                          className={`flex items-center gap-1 border ${
                            isActive
                              ? 'bg-lux-crimson/45 border-lux-gold'
                              : 'bg-black/75 border-lux-slate'
                          }`}
                        >
                          <button
                            type="button"
                            data-testid={`char-lib-item-${ch.id}`}
                            onClick={() => handlers.onSelectCharacter(ch.id)}
                            className="flex-1 text-left px-2 py-1 truncate cursor-pointer text-white hover:text-lux-goldBright"
                            title={ch.fileName}
                          >
                            <span className="text-lux-gold uppercase mr-1">.{ch.format}</span>
                            {ch.fileName}
                          </button>
                          <button
                            type="button"
                            aria-label="Remover personagem"
                            onClick={() => handlers.onRemoveCharacter(ch.id)}
                            className="px-1.5 py-1 text-rose-300 hover:text-white hover:bg-lux-crimson cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {activeChar ? (
                  <div
                    data-testid="active-character-controls"
                    className="bg-black/75 border border-lux-gold/50 p-1.5 space-y-2"
                  >
                    <div className="flex justify-between items-center border-b border-lux-slate/70 pb-1">
                      <span className="text-lux-goldBright font-bold truncate" title={activeChar.fileName}>
                        {activeChar.fileName}
                      </span>
                      <span className="text-emerald-300 shrink-0 tabular-nums">
                        {activeChar.heightUnits.toFixed(1)}u
                      </span>
                    </div>

                    {/* Escala 0.2x a 4.0x */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[8.5px]">
                        <span className="text-gray-300">Escala (0.2x a 4.0x):</span>
                        <strong data-testid="char-scale-readout" className="text-lux-goldBright tabular-nums">
                          {activeChar.scaleMultiplier.toFixed(2)}x
                        </strong>
                      </div>
                      <input
                        type="range"
                        data-testid="char-scale-slider"
                        min={0.2}
                        max={4.0}
                        step={0.05}
                        value={activeChar.scaleMultiplier}
                        onChange={(e) =>
                          handlers.onUpdateCharacterTransform(
                            activeChar.id,
                            Number(e.target.value),
                            activeChar.rotationDeg,
                          )
                        }
                        className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                      />
                    </div>

                    {/* Girar Frente 90°/180° */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[8.5px]">
                        <span className="text-gray-300">Girar Frente:</span>
                        <strong data-testid="char-rot-readout" className="text-amber-300 tabular-nums">
                          {activeChar.rotationDeg}°
                        </strong>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[0, 90, 180, -90].map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            data-testid={`char-rot-${deg}`}
                            onClick={() =>
                              handlers.onUpdateCharacterTransform(
                                activeChar.id,
                                activeChar.scaleMultiplier,
                                deg,
                              )
                            }
                            className={`py-0.5 border text-[8.5px] cursor-pointer ${
                              activeChar.rotationDeg === deg
                                ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                                : 'bg-black border-lux-slate text-gray-300 hover:border-lux-gold/60'
                            }`}
                          >
                            {deg}°
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Correção Automática de T-Pose (Abaixar Braços: 0° a 80°) */}
                    <div className="space-y-1 pt-1 border-t border-lux-slate/60">
                      <div className="flex justify-between items-center text-[8.5px]">
                        <span className="text-emerald-200 font-bold">
                          Abaixar Braços (T-Pose Fix):
                        </span>
                        <strong
                          data-testid="char-armdrop-readout"
                          className="text-emerald-300 tabular-nums"
                        >
                          {activeChar.armDropDeg}°
                        </strong>
                      </div>
                      <input
                        type="range"
                        data-testid="char-armdrop-slider"
                        min={0}
                        max={85}
                        step={1}
                        value={activeChar.armDropDeg}
                        onChange={(e) =>
                          handlers.onUpdateCharacterArmDrop(activeChar.id, Number(e.target.value))
                        }
                        className="w-full accent-emerald-400 cursor-pointer h-1.5"
                      />
                      <div className="flex items-center justify-between gap-1 text-[8px]">
                        <span className="text-gray-400 truncate">
                          {activeChar.hasSkeleton
                            ? `Esqueleto: ${activeChar.boneCount} ossos`
                            : 'Malha Estática (Ombros)'}
                        </span>
                        <div className="flex gap-1 shrink-0">
                          {[0, 45, 68, 78].map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() => handlers.onUpdateCharacterArmDrop(activeChar.id, deg)}
                              className={`px-1 border cursor-pointer ${
                                activeChar.armDropDeg === deg
                                  ? 'bg-emerald-700 border-emerald-300 text-white font-bold'
                                  : 'bg-black border-lux-slate text-gray-300'
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Animações Embutidas / Esqueleto Procedural */}
                    <div className="space-y-1 pt-1 border-t border-lux-slate/60">
                      <div className="flex justify-between text-[8.5px]">
                        <span className="text-gray-300">Animações:</span>
                        <span className={activeChar.hasRig ? 'text-emerald-300 font-bold' : 'text-sky-300'}>
                          {activeChar.hasRig
                            ? `${activeChar.animations.length} clipes`
                            : activeChar.hasSkeleton
                              ? 'Ossos Procedurais'
                              : 'Procedural WASD'}
                        </span>
                      </div>
                      {activeChar.hasRig ? (
                        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => handlers.onSelectCharacterClip(activeChar.id, 'auto')}
                            className={`px-1.5 py-0.5 border text-[8px] cursor-pointer ${
                              activeChar.selectedClip === 'auto'
                                ? 'bg-emerald-700 border-emerald-300 text-white font-bold'
                                : 'bg-black border-lux-slate text-gray-300'
                            }`}
                          >
                            Auto (WASD)
                          </button>
                          {activeChar.hasSkeleton ? (
                            <button
                              type="button"
                              onClick={() => handlers.onSelectCharacterClip(activeChar.id, 'procedural')}
                              className={`px-1.5 py-0.5 border text-[8px] cursor-pointer ${
                                activeChar.selectedClip === 'procedural'
                                  ? 'bg-sky-700 border-sky-300 text-white font-bold'
                                  : 'bg-black border-lux-slate text-gray-300'
                              }`}
                            >
                              Ossos Proc.
                            </button>
                          ) : null}
                          {activeChar.animations.map((clip) => (
                            <button
                              key={clip}
                              type="button"
                              onClick={() => handlers.onSelectCharacterClip(activeChar.id, clip)}
                              className={`px-1.5 py-0.5 border text-[8px] cursor-pointer truncate max-w-[130px] ${
                                activeChar.selectedClip === clip
                                  ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                                  : 'bg-black border-lux-slate text-gray-300'
                              }`}
                              title={clip}
                            >
                              {clip}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[8px] text-gray-400">
                          Caminhada, corrida [Shift], furtividade [Ctrl], pulo [Espaço], rolamento [C], soco [J] e chute [K].
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-[8.5px] text-gray-400 bg-black/55 border border-lux-slate/60 p-2">
                    Importe um ou vários personagens (.GLB/.OBJ/.FBX) para alternar entre eles com 1 clique aqui.
                  </div>
                )}
              </div>
            ) : null}

            {/* ==================== MODE 2: BODY ACCESSORIES / CLOTHES ==================== */}
            {activeSection === 'accessory' ? (
              <div data-testid="studio-section-accessory" className="space-y-2">
                <div className="space-y-1">
                  <div className="text-[8.5px] text-lux-gold uppercase font-bold">
                    Ponto de Encaixe Padrão (Novo Upload)
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {ATTACH_SOCKETS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`default-socket-${s.id}`}
                        onClick={() => setDefaultSocket(s.id)}
                        className={`px-1.5 py-1 border text-[8px] text-left truncate cursor-pointer ${
                          defaultSocket === s.id
                            ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                            : 'bg-black/75 border-lux-slate text-gray-300 hover:border-lux-gold/60'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {studio.accessories.length > 0 ? (
                  <>
                    <div className="space-y-1">
                      <div className="text-[8.5px] text-gray-300">
                        Adereços / Roupas no Corpo ({studio.accessories.length}):
                      </div>
                      <div className="space-y-1 max-h-24 overflow-y-auto">
                        {studio.accessories.map((acc) => {
                          const isSel = selectedAcc?.id === acc.id;
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              data-testid={`acc-item-${acc.id}`}
                              onClick={() => handlers.onSelectAccessory(acc.id)}
                              className={`w-full text-left px-2 py-1 border flex justify-between items-center cursor-pointer ${
                                isSel
                                  ? 'bg-lux-crimson/45 border-lux-gold text-white font-bold'
                                  : 'bg-black/70 border-lux-slate text-gray-300'
                              }`}
                            >
                              <span className="truncate">{acc.fileName}</span>
                              <span className="text-[8px] text-lux-gold uppercase shrink-0 ml-1">
                                {ATTACH_SOCKETS.find((s) => s.id === acc.socket)?.shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedAcc ? (
                      <div
                        data-testid="selected-accessory-controls"
                        className="bg-black/80 border border-lux-gold/55 p-1.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1 border-b border-lux-slate/70 pb-1">
                          <span className="text-lux-goldBright font-bold truncate" title={selectedAcc.fileName}>
                            {selectedAcc.fileName}
                          </span>
                          <button
                            type="button"
                            data-testid="btn-remove-accessory"
                            onClick={() => handlers.onRemoveAccessory(selectedAcc.id)}
                            className="px-1.5 py-0.5 bg-lux-crimson border border-lux-gold/70 text-[8px] text-white cursor-pointer shrink-0"
                          >
                            Remover Adereço
                          </button>
                        </div>

                        {/* Change Socket Live */}
                        <div className="grid grid-cols-3 gap-1">
                          {ATTACH_SOCKETS.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              data-testid={`acc-socket-${s.id}`}
                              onClick={() =>
                                handlers.onUpdateAccessory(selectedAcc.id, { socket: s.id })
                              }
                              className={`py-0.5 px-1 border text-[8px] truncate cursor-pointer ${
                                selectedAcc.socket === s.id
                                  ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                                  : 'bg-black border-lux-slate text-gray-300'
                              }`}
                            >
                              {s.shortLabel}
                            </button>
                          ))}
                        </div>

                        {/* Escala */}
                        <div>
                          <div className="flex justify-between text-[8.5px]">
                            <span className="text-gray-300">Escala (Tamanho):</span>
                            <strong className="text-lux-goldBright tabular-nums">
                              {selectedAcc.scale.toFixed(2)}x
                            </strong>
                          </div>
                          <input
                            type="range"
                            data-testid="acc-scale-slider"
                            min={0.2}
                            max={4.0}
                            step={0.05}
                            value={selectedAcc.scale}
                            onChange={(e) =>
                              handlers.onUpdateAccessory(selectedAcc.id, {
                                scale: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                          />
                        </div>

                        {/* Altura (Y) */}
                        <div>
                          <div className="flex justify-between text-[8.5px]">
                            <span className="text-gray-300">Altura (Y):</span>
                            <strong className="text-emerald-300 tabular-nums">
                              {selectedAcc.offsetY.toFixed(2)}u
                            </strong>
                          </div>
                          <input
                            type="range"
                            data-testid="acc-offset-y"
                            min={-2.5}
                            max={2.5}
                            step={0.05}
                            value={selectedAcc.offsetY}
                            onChange={(e) =>
                              handlers.onUpdateAccessory(selectedAcc.id, {
                                offsetY: Number(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-400 cursor-pointer h-1.5"
                          />
                        </div>

                        {/* Frente/Trás (Z) */}
                        <div>
                          <div className="flex justify-between text-[8.5px]">
                            <span className="text-gray-300">Frente / Trás (Z):</span>
                            <strong className="text-sky-300 tabular-nums">
                              {selectedAcc.offsetZ.toFixed(2)}u
                            </strong>
                          </div>
                          <input
                            type="range"
                            data-testid="acc-offset-z"
                            min={-2.0}
                            max={2.0}
                            step={0.05}
                            value={selectedAcc.offsetZ}
                            onChange={(e) =>
                              handlers.onUpdateAccessory(selectedAcc.id, {
                                offsetZ: Number(e.target.value),
                              })
                            }
                            className="w-full accent-sky-400 cursor-pointer h-1.5"
                          />
                        </div>

                        {/* Lado (X) */}
                        <div>
                          <div className="flex justify-between text-[8.5px]">
                            <span className="text-gray-300">Lado (X):</span>
                            <strong className="text-rose-300 tabular-nums">
                              {selectedAcc.offsetX.toFixed(2)}u
                            </strong>
                          </div>
                          <input
                            type="range"
                            data-testid="acc-offset-x"
                            min={-2.0}
                            max={2.0}
                            step={0.05}
                            value={selectedAcc.offsetX}
                            onChange={(e) =>
                              handlers.onUpdateAccessory(selectedAcc.id, {
                                offsetX: Number(e.target.value),
                              })
                            }
                            className="w-full accent-rose-400 cursor-pointer h-1.5"
                          />
                        </div>

                        {/* Rotação (0° a 360°) */}
                        <div>
                          <div className="flex justify-between items-center text-[8.5px]">
                            <span className="text-gray-300">Rotação (0° a 360°):</span>
                            <div className="flex items-center gap-1">
                              <strong className="text-amber-300 tabular-nums">
                                {selectedAcc.rotationDeg}°
                              </strong>
                              <button
                                type="button"
                                onClick={() =>
                                  handlers.onUpdateAccessory(selectedAcc.id, {
                                    rotationDeg: (selectedAcc.rotationDeg + 90) % 360,
                                  })
                                }
                                className="px-1 bg-black border border-lux-slate hover:border-lux-gold text-[8px] text-amber-200 cursor-pointer"
                              >
                                +90°
                              </button>
                            </div>
                          </div>
                          <input
                            type="range"
                            data-testid="acc-rot-slider"
                            min={0}
                            max={360}
                            step={5}
                            value={selectedAcc.rotationDeg}
                            onChange={(e) =>
                              handlers.onUpdateAccessory(selectedAcc.id, {
                                rotationDeg: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                          />
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="text-[8.5px] text-gray-400 bg-black/55 border border-lux-slate/60 p-2">
                    Escolha o ponto de encaixe acima e clique em "ACOPLAR ROUPA / ARMA / ADEREÇO NO CORPO". Tudo acompanha o corpo nos movimentos!
                  </div>
                )}
              </div>
            ) : null}

            {/* ==================== MODE 3: WORLD PROPS / OBJECTS / NPCS ==================== */}
            {activeSection === 'prop' ? (
              <div data-testid="studio-section-prop" className="space-y-2">
                <div className="text-[8px] text-emerald-200 bg-emerald-950/50 border border-emerald-600/50 px-2 py-1">
                  Novos objetos surgem no solo a 3.0u à frente. Clique diretamente em qualquer objeto no palco 3D para selecionar!
                </div>

                {studio.props.length > 0 ? (
                  <>
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {studio.props.map((pr) => {
                        const isSel = selectedProp?.id === pr.id;
                        return (
                          <button
                            key={pr.id}
                            type="button"
                            data-testid={`prop-item-${pr.id}`}
                            onClick={() => handlers.onSelectWorldProp(pr.id)}
                            className={`w-full text-left px-2 py-1 border flex justify-between items-center cursor-pointer ${
                              isSel
                                ? 'bg-emerald-900/50 border-lux-gold text-white font-bold'
                                : 'bg-black/75 border-lux-slate text-gray-300'
                            }`}
                          >
                            <span className="truncate">{pr.fileName}</span>
                            <span className="text-[8px] text-gray-400 tabular-nums shrink-0 ml-1">
                              ({pr.x.toFixed(0)}, {pr.z.toFixed(0)})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedProp ? (
                      <div
                        data-testid="selected-prop-controls"
                        className="bg-black/80 border border-lux-gold/55 p-1.5 space-y-2"
                      >
                        <div className="flex justify-between items-center border-b border-lux-slate/70 pb-1 gap-1">
                          <span className="text-lux-goldBright font-bold truncate" title={selectedProp.fileName}>
                            {selectedProp.fileName}
                          </span>
                          <span className="text-[8px] text-emerald-300 tabular-nums shrink-0">
                            Y: {selectedProp.y.toFixed(1)}u
                          </span>
                        </div>

                        {/* v5.3 Editor Rápido no Mouse (Click-to-Place Ghost Mesh Raycaster) */}
                        <div className="space-y-1">
                          <button
                            type="button"
                            data-testid="btn-toggle-prop-brush"
                            onClick={() =>
                              studio.propBrush.active && studio.propBrush.sourcePropId === selectedProp.id
                                ? handlers.onStopPropBrush()
                                : handlers.onStartPropBrush(selectedProp.id)
                            }
                            className={`w-full py-1.5 px-2 border font-bold cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                              studio.propBrush.active && studio.propBrush.sourcePropId === selectedProp.id
                                ? 'bg-emerald-700 border-emerald-300 text-white'
                                : 'bg-[#12261e] border-emerald-500/80 text-emerald-200 hover:bg-emerald-900/70'
                            }`}
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M5 3l14 9-6 1.5L10.5 20 5 3z" />
                            </svg>
                            <span>
                              {studio.propBrush.active && studio.propBrush.sourcePropId === selectedProp.id
                                ? 'SAIR DO MODO POSICIONAR [ESC]'
                                : 'MODO POSICIONAR NO MOUSE'}
                            </span>
                          </button>
                          {studio.propBrush.active ? (
                            <div
                              data-testid="prop-brush-readout"
                              className="bg-emerald-950/60 border border-emerald-500/60 px-1.5 py-1 text-[8px] text-emerald-100 space-y-0.5 tabular-nums"
                            >
                              <div className="flex justify-between font-bold">
                                <span>Fantasma: {studio.propBrush.scale.toFixed(2)}x</span>
                                <span>Rot: {studio.propBrush.rotationDeg}°</span>
                              </div>
                              <div className="text-emerald-200/90">
                                Esq: Plantar • Scroll: ±15° • Shift+Scroll: Escala • Dir: Apagar
                              </div>
                            </div>
                          ) : null}
                        </div>

                        {/* Mover no Terreno */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[8.5px]">
                            <span className="text-gray-300">Mover no Mapa (Solo Auto):</span>
                            <button
                              type="button"
                              data-testid="btn-prop-bring-front"
                              onClick={() => handlers.onBringWorldPropInFront(selectedProp.id)}
                              className="px-1.5 py-0.5 bg-[#16241d] border border-emerald-500/70 text-[8px] text-emerald-200 hover:bg-emerald-800 cursor-pointer"
                            >
                              Trazer 3u à Frente
                            </button>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            <button
                              type="button"
                              data-testid="btn-prop-move-n"
                              onClick={() => handlers.onUpdateWorldProp(selectedProp.id, { dz: -1.5 })}
                              className="py-1 bg-black border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
                            >
                              Norte
                            </button>
                            <button
                              type="button"
                              data-testid="btn-prop-move-s"
                              onClick={() => handlers.onUpdateWorldProp(selectedProp.id, { dz: 1.5 })}
                              className="py-1 bg-black border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
                            >
                              Sul
                            </button>
                            <button
                              type="button"
                              data-testid="btn-prop-move-w"
                              onClick={() => handlers.onUpdateWorldProp(selectedProp.id, { dx: -1.5 })}
                              className="py-1 bg-black border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
                            >
                              Oeste
                            </button>
                            <button
                              type="button"
                              data-testid="btn-prop-move-e"
                              onClick={() => handlers.onUpdateWorldProp(selectedProp.id, { dx: 1.5 })}
                              className="py-1 bg-black border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
                            >
                              Leste
                            </button>
                          </div>
                        </div>

                        {/* Escala */}
                        <div>
                          <div className="flex justify-between text-[8.5px]">
                            <span className="text-gray-300">Tamanho (0.2x a 4.0x):</span>
                            <strong className="text-lux-goldBright tabular-nums">
                              {selectedProp.scale.toFixed(2)}x ({selectedProp.heightUnits.toFixed(1)}u)
                            </strong>
                          </div>
                          <input
                            type="range"
                            data-testid="prop-scale-slider"
                            min={0.2}
                            max={4.0}
                            step={0.05}
                            value={selectedProp.scale}
                            onChange={(e) =>
                              handlers.onUpdateWorldProp(selectedProp.id, {
                                scale: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                          />
                        </div>

                        {/* Rotação */}
                        <div>
                          <div className="flex justify-between items-center text-[8.5px]">
                            <span className="text-gray-300">Rotação:</span>
                            <div className="flex items-center gap-1">
                              <strong className="text-amber-300 tabular-nums">
                                {selectedProp.rotationDeg}°
                              </strong>
                              <button
                                type="button"
                                onClick={() =>
                                  handlers.onUpdateWorldProp(selectedProp.id, {
                                    rotationDeg: (selectedProp.rotationDeg + 90) % 360,
                                  })
                                }
                                className="px-1 bg-black border border-lux-slate hover:border-lux-gold text-[8px] text-amber-200 cursor-pointer"
                              >
                                +90°
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handlers.onUpdateWorldProp(selectedProp.id, {
                                    rotationDeg: (selectedProp.rotationDeg + 180) % 360,
                                  })
                                }
                                className="px-1 bg-black border border-lux-slate hover:border-lux-gold text-[8px] text-amber-200 cursor-pointer"
                              >
                                +180°
                              </button>
                            </div>
                          </div>
                          <input
                            type="range"
                            data-testid="prop-rot-slider"
                            min={0}
                            max={360}
                            step={5}
                            value={selectedProp.rotationDeg}
                            onChange={(e) =>
                              handlers.onUpdateWorldProp(selectedProp.id, {
                                rotationDeg: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                          />
                        </div>

                        {selectedProp.hasRig ? (
                          <div className="space-y-1 pt-1 border-t border-lux-slate/60">
                            <span className="text-[8px] text-emerald-300">Animação NPC / Prop:</span>
                            <div className="flex flex-wrap gap-1 max-h-14 overflow-y-auto">
                              {selectedProp.animations.map((clip) => (
                                <button
                                  key={clip}
                                  type="button"
                                  onClick={() => handlers.onSelectWorldPropClip(selectedProp.id, clip)}
                                  className={`px-1.5 py-0.5 border text-[8px] cursor-pointer truncate max-w-[120px] ${
                                    selectedProp.selectedClip === clip
                                      ? 'bg-lux-gold text-black font-bold border-lux-goldBright'
                                      : 'bg-black border-lux-slate text-gray-300'
                                  }`}
                                >
                                  {clip}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        <div className="grid grid-cols-2 gap-1 pt-1">
                          <button
                            type="button"
                            data-testid="btn-duplicate-prop"
                            onClick={() => handlers.onDuplicateWorldProp(selectedProp.id)}
                            className="py-1 bg-[#182532] border border-lux-gold/70 hover:bg-[#223548] text-lux-goldBright font-bold cursor-pointer"
                          >
                            Duplicar Objeto
                          </button>
                          <button
                            type="button"
                            data-testid="btn-remove-prop"
                            onClick={() => handlers.onRemoveWorldProp(selectedProp.id)}
                            className="py-1 bg-lux-crimson/85 border border-lux-gold/70 hover:bg-lux-crimson text-white font-bold cursor-pointer"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="text-[8.5px] text-gray-400 bg-black/55 border border-lux-slate/60 p-2">
                    Espalhe móveis, estruturas, árvores, armas no chão ou NPCs (.GLB/.OBJ/.FBX) pelo mapa de Sunavesta.
                  </div>
                )}
              </div>
            ) : null}

            {/* ==================== MODE 4: ENEMIES / GANKI ==================== */}
            {activeSection === 'enemy' ? (
              <div data-testid="studio-section-enemy" className="space-y-2">
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    data-testid="enemy-mode-replace"
                    onClick={() => setEnemyUploadMode('replace_main')}
                    className={`py-1 px-1 border text-[8px] cursor-pointer ${
                      enemyUploadMode === 'replace_main'
                        ? 'bg-lux-crimson border-lux-gold text-white font-bold'
                        : 'bg-black border-lux-slate text-gray-300'
                    }`}
                  >
                    Substituir Alvo Principal
                  </button>
                  <button
                    type="button"
                    data-testid="enemy-mode-extra"
                    onClick={() => setEnemyUploadMode('spawn_extra')}
                    className={`py-1 px-1 border text-[8px] cursor-pointer ${
                      enemyUploadMode === 'spawn_extra'
                        ? 'bg-lux-crimson border-lux-gold text-white font-bold'
                        : 'bg-black border-lux-slate text-gray-300'
                    }`}
                  >
                    + Novo Alvo Ganki
                  </button>
                </div>

                {/* Main Target List */}
                <div className="space-y-1">
                  <div className="text-[8.5px] text-lux-gold uppercase font-bold">
                    Alvo de Combate Principal
                  </div>
                  <button
                    type="button"
                    onClick={() => handlers.onSelectMainEnemy(null)}
                    className={`w-full text-left px-2 py-1 border cursor-pointer flex justify-between ${
                      studio.activeEnemyId === null
                        ? 'bg-lux-gold/25 border-lux-gold text-lux-goldBright font-bold'
                        : 'bg-black/70 border-lux-slate text-gray-300'
                    }`}
                  >
                    <span>Padrão (Alvo de Treino)</span>
                    <span className="text-[8px] text-gray-400">4.3u</span>
                  </button>
                  {studio.enemies.map((en) => (
                    <button
                      key={en.id}
                      type="button"
                      onClick={() => handlers.onSelectMainEnemy(en.id)}
                      className={`w-full text-left px-2 py-1 border truncate cursor-pointer ${
                        studio.activeEnemyId === en.id
                          ? 'bg-lux-crimson/50 border-lux-gold text-white font-bold'
                          : 'bg-black/70 border-lux-slate text-gray-300'
                      }`}
                    >
                      {en.fileName}
                    </button>
                  ))}
                </div>

                {activeEnemy ? (
                  <div className="bg-black/80 border border-lux-gold/55 p-1.5 space-y-1.5">
                    <div className="flex justify-between text-[8.5px]">
                      <span className="text-gray-300">Escala (0.2x a 4.0x):</span>
                      <strong className="text-lux-goldBright tabular-nums">
                        {activeEnemy.scaleMultiplier.toFixed(2)}x ({activeEnemy.heightUnits.toFixed(1)}u)
                      </strong>
                    </div>
                    <input
                      type="range"
                      data-testid="enemy-scale-slider"
                      min={0.2}
                      max={4.0}
                      step={0.05}
                      value={activeEnemy.scaleMultiplier}
                      onChange={(e) =>
                        handlers.onUpdateMainEnemyTransform(
                          activeEnemy.id,
                          Number(e.target.value),
                          activeEnemy.rotationDeg,
                        )
                      }
                      className="w-full accent-[#CEA17A] cursor-pointer h-1.5"
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[0, 90, 180, -90].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() =>
                            handlers.onUpdateMainEnemyTransform(
                              activeEnemy.id,
                              activeEnemy.scaleMultiplier,
                              deg,
                            )
                          }
                          className={`py-0.5 border text-[8.5px] cursor-pointer ${
                            activeEnemy.rotationDeg === deg
                              ? 'bg-lux-gold border-lux-goldBright text-black font-bold'
                              : 'bg-black border-lux-slate text-gray-300'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                    {/* T-Pose Fix para Inimigo/Ganki */}
                    <div className="space-y-0.5 pt-1 border-t border-lux-slate/60">
                      <div className="flex justify-between text-[8.5px]">
                        <span className="text-emerald-200 font-bold">Abaixar Braços (T-Pose):</span>
                        <strong className="text-emerald-300 tabular-nums">{activeEnemy.armDropDeg}°</strong>
                      </div>
                      <input
                        type="range"
                        data-testid="enemy-armdrop-slider"
                        min={0}
                        max={85}
                        step={1}
                        value={activeEnemy.armDropDeg}
                        onChange={(e) =>
                          handlers.onUpdateMainEnemyArmDrop(activeEnemy.id, Number(e.target.value))
                        }
                        className="w-full accent-emerald-400 cursor-pointer h-1.5"
                      />
                    </div>
                    {activeEnemy.hasRig ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {activeEnemy.animations.map((clip) => (
                          <button
                            key={clip}
                            type="button"
                            onClick={() => handlers.onSelectMainEnemyClip(activeEnemy.id, clip)}
                            className={`px-1.5 py-0.5 border text-[8px] cursor-pointer ${
                              activeEnemy.selectedClip === clip
                                ? 'bg-lux-gold text-black font-bold border-lux-goldBright'
                                : 'bg-black border-lux-slate text-gray-300'
                            }`}
                          >
                            {clip}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      data-testid="btn-spawn-extra-ganki"
                      onClick={() => handlers.onSpawnExtraFromMainEnemy(activeEnemy.id)}
                      className="w-full py-1 bg-[#220d11] border border-lux-gold/70 hover:bg-lux-crimson text-rose-100 font-bold cursor-pointer"
                    >
                      + Adicionar Cópia Extra na Arena
                    </button>
                  </div>
                ) : null}

                {/* Extra Ganki Combat Targets */}
                {studio.extraEnemies.length > 0 ? (
                  <div className="space-y-1 pt-1 border-t border-lux-slate/70">
                    <div className="text-[8.5px] text-rose-300 uppercase font-bold">
                      Alvos Ganki Extras na Arena ({studio.extraEnemies.length})
                    </div>
                    {studio.extraEnemies.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-1 bg-black/75 border border-rose-800/70 px-2 py-1"
                      >
                        <div className="min-w-0">
                          <div className="text-white truncate">{ex.fileName}</div>
                          <div className="text-[8px] text-rose-300 tabular-nums">
                            HP {ex.hp}/{ex.maxHp}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlers.onRemoveExtraEnemy(ex.id)}
                          className="px-1.5 py-0.5 bg-lux-crimson text-white text-[8px] cursor-pointer shrink-0"
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      )}
    </>
  );
};
