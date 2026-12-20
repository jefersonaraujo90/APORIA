import React, { useEffect, useRef, useState } from 'react';
import {
  History,
  ImagePlus,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { ExplorationNpcDef, ExplorationRoomDef } from '../../game/exploration2d';
import type { ResolvedMediaEntry } from '../../game/mediaVault';
import { resolveCanonicalCharacterPortrait } from './WidUiChrome';

export interface DialogueMessage {
  id: string;
  role: 'player' | 'npc';
  speaker: string;
  text: string;
  timestamp: string;
}

interface VisualNovelModalProps {
  npc: ExplorationNpcDef;
  room: ExplorationRoomDef;
  contextTag: string;
  activeCharacterName: string;
  customNpcMedia?: ResolvedMediaEntry;
  customRoomMedia?: ResolvedMediaEntry;
  history: DialogueMessage[];
  onAppendMessages: (npcId: string, messages: DialogueMessage[]) => void;
  onUploadNpcMedia: (npcId: string, file: File) => void;
  onResetNpcMedia: (npcId: string) => void;
  onClose: () => void;
}

function renderFormattedLine(text: string): React.ReactNode {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="text-lux-gold/90 not-italic italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const VisualNovelModal: React.FC<VisualNovelModalProps> = ({
  npc,
  room,
  contextTag,
  activeCharacterName,
  customNpcMedia,
  customRoomMedia,
  history,
  onAppendMessages,
  onUploadNpcMedia,
  onResetNpcMedia,
  onClose,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const npcFileInputRef = useRef<HTMLInputElement | null>(null);
  const historyEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveHistory: DialogueMessage[] = [
    {
      id: `greet_${npc.id}`,
      role: 'npc',
      speaker: npc.name,
      text: npc.greeting,
      timestamp: 'Início',
    },
    ...history,
  ];

  const latestNpcTurn =
    [...effectiveHistory].reverse().find((m) => m.role === 'npc') ?? effectiveHistory[0];
  const canonicalPortraitSrc = resolveCanonicalCharacterPortrait(npc.id, npc.name);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [effectiveHistory.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sendMessage = async (rawMessage: string) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    setInputText('');

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const playerMsg: DialogueMessage = {
      id: `p_${Date.now()}`,
      role: 'player',
      speaker: activeCharacterName,
      text: trimmed,
      timestamp: nowLabel,
    };

    const payloadHistory = effectiveHistory.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onAppendMessages(npc.id, [playerMsg]);
    setLoading(true);

    try {
      const res = await fetch('/api/npc-dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId: npc.id,
          npcName: npc.name,
          npcRole: `${npc.title} — ${npc.affiliation}`,
          npcPersona: npc.persona,
          contextTag,
          roomName: room.name,
          roomDesc: room.description,
          userMessage: trimmed,
          history: payloadHistory,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setErrorMsg(data.error ?? `Erro HTTP ${res.status} ao obter resposta do NPC.`);
        return;
      }

      const npcReply: DialogueMessage = {
        id: `n_${Date.now()}`,
        role: 'npc',
        speaker: npc.name,
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onAppendMessages(npc.id, [npcReply]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Falha de rede no diálogo IA: ${err.message}`
          : 'Falha de conexão com o servidor de diálogo.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="visual-novel-modal"
      className="fixed inset-0 z-50 bg-[#05090e]/95 flex flex-col overflow-hidden"
    >
      {/* Dimmed Atmospheric Room Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {customRoomMedia?.kind === 'video' ? (
          <video
            src={customRoomMedia.url}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover opacity-28 scale-105"
          />
        ) : (
          <img
            src={customRoomMedia?.url ?? room.defaultBackdropUrl}
            alt={room.name}
            style={room.backdropFilter && !customRoomMedia ? { filter: room.backdropFilter } : undefined}
            className="w-full h-full object-cover opacity-28 scale-105"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 58% 42%, rgba(9,17,24,0.28) 0%, rgba(5,9,14,0.92) 78%)',
          }}
        />
      </div>

      {/* Top Dialogue Bar (PS2/PSP Sculpted Bevel) */}
      <div className="relative z-10 px-3 pt-2 shrink-0">
        <div className="wid-bevel-shell-sm">
          <div className="wid-panel-bevel-sm flex items-center justify-between gap-2 px-4 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                data-testid="vn-toggle-history-btn"
                onClick={() => setDrawerOpen((v) => !v)}
                className={`wid-tab-sculpted px-2.5 py-1 font-mono text-[10px] whitespace-nowrap ${
                  drawerOpen ? 'active-warm' : ''
                }`}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>{drawerOpen ? 'Ocultar Histórico' : 'Histórico de Chat'}</span>
              </button>
              <div className="min-w-0">
                <div className="dmc-title text-sm font-bold text-[#fff3da] truncate">
                  {npc.name} <span className="text-[#9fb7cc] font-normal">• {npc.title}</span>
                </div>
                <div
                  data-testid="vn-context-tag"
                  className="font-mono text-[9.5px] text-[#8ecae6]/90 truncate"
                  title={contextTag}
                >
                  {room.name} · {npc.affiliation}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="vn-upload-npc-media-btn"
                onClick={() => npcFileInputRef.current?.click()}
                className="wid-tab-sculpted px-2.5 py-1 font-mono text-[10px] whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5 shrink-0 text-[#f7c36a]" />
                <span>Trocar Arte / Vídeo Loop</span>
              </button>
              {customNpcMedia ? (
                <button
                  type="button"
                  onClick={() => onResetNpcMedia(npc.id)}
                  title="Restaurar retrato padrão"
                  className="wid-tab-sculpted px-2 py-1 font-mono text-[10px] whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Padrão</span>
                </button>
              ) : null}
              <button
                type="button"
                data-testid="vn-close-btn"
                onClick={onClose}
                className="wid-tab-sculpted active-warm px-3 py-1 font-mono text-[10px] whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Encerrar [ESC]</span>
              </button>
              <input
                ref={npcFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadNpcMedia(npc.id, file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Stage: Left History Drawer + Center 2D Portrait Showcase */}
      <div className="relative z-10 flex-1 min-h-0 flex gap-3 p-3 overflow-hidden">
        {drawerOpen ? (
          <aside
            data-testid="vn-history-drawer"
            className="w-[330px] wid-bevel-shell flex shrink-0 min-h-0"
          >
            <div className="wid-panel-bevel w-full h-full flex flex-col min-h-0">
              <div className="px-3.5 py-2 border-b border-[#6e87a6]/35 flex items-center justify-between shrink-0">
                <span className="font-gothic text-[11px] font-black uppercase tracking-wider text-[#f7c36a]">
                  Registro de Diálogo
                </span>
                <span className="font-mono text-[9.5px] text-[#9fb7cc] tabular-nums">
                  {effectiveHistory.length} falas
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {effectiveHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 border text-xs leading-relaxed ${
                    msg.role === 'player'
                      ? 'bg-[#121c27]/90 border-lux-slate text-lux-parchment'
                      : 'bg-[#19090d]/85 border-lux-gold/45 text-gray-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px] mb-1">
                    <strong
                      className={msg.role === 'player' ? 'text-sky-300' : 'text-lux-goldBright'}
                    >
                      {msg.speaker}
                    </strong>
                    <span className="text-gray-500 tabular-nums">{msg.timestamp}</span>
                  </div>
                  <p>{renderFormattedLine(msg.text)}</p>
                </div>
              ))}
              <div ref={historyEndRef} />
            </div>
            </div>
          </aside>
        ) : null}

        {/* Right / Center: Character Visual Stage & PS2/PSP Gothic Dialogue Box */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3 overflow-hidden">
          {/* Portrait / Looping Video Display (Canonical PNG Priority -> Monogram Fallback) */}
          <div className="flex-1 min-h-0 flex items-end justify-center relative">
            {customNpcMedia ? (
              <div className="relative h-full max-h-[440px] aspect-[3/4] border border-[#f7c36a]/80 bg-black/80 shadow-[0_18px_48px_rgba(0,0,0,0.88)] overflow-hidden">
                {customNpcMedia.kind === 'video' ? (
                  <video
                    src={customNpcMedia.url}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={customNpcMedia.url}
                    alt={npc.name}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent px-3 py-2 flex items-center justify-between">
                  <span className="font-gothic text-xs font-bold text-[#f7c36a]">
                    {npc.name}
                  </span>
                  <span className="font-mono text-[9px] text-gray-300 truncate max-w-[140px]">
                    {customNpcMedia.fileName}
                  </span>
                </div>
              </div>
            ) : canonicalPortraitSrc ? (
              <div
                data-testid="vn-canonical-portrait"
                className="relative h-full max-h-[460px] flex items-end justify-center select-none"
              >
                <div
                  aria-hidden="true"
                  className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[260px] h-12 rounded-full blur-xl opacity-55"
                  style={{
                    background: `radial-gradient(ellipse at center, ${npc.accentHex}66 0%, transparent 75%)`,
                  }}
                />
                <img
                  src={canonicalPortraitSrc}
                  alt={`Retrato canônico de ${npc.name}`}
                  referrerPolicy="no-referrer"
                  className="relative h-full max-h-[450px] w-auto object-contain object-bottom drop-shadow-[0_20px_36px_rgba(0,0,0,0.95)]"
                />
              </div>
            ) : (
              <div
                data-testid="vn-portrait-plaque"
                className="wid-bevel-shell w-[290px] h-[350px] max-h-full"
              >
                <div className="wid-panel-bevel w-full h-full flex flex-col items-center justify-between p-5 text-center">
                  <div className="w-full border-b border-[#5b7391]/45 pb-2">
                    <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#f7c36a]">
                      {npc.affiliation}
                    </div>
                  </div>

                  {/* Pure Typographic Monogram Medallion (Fallback when no canonical PNG exists) */}
                  <div className="flex flex-col items-center gap-3">
                    <div
                      className="w-24 h-24 border-2 flex items-center justify-center bg-[#070d14] shadow-inner"
                      style={{ borderColor: npc.accentHex }}
                    >
                      <span
                        className="dmc-title text-4xl font-black tracking-widest"
                        style={{ color: npc.accentHex }}
                      >
                        {npc.monogram}
                      </span>
                    </div>
                    <div>
                      <h3 className="dmc-title text-xl font-bold text-white">{npc.name}</h3>
                      <p className="font-mono text-[10.5px] text-[#f7c36a] mt-0.5">{npc.title}</p>
                    </div>
                  </div>

                  <div className="w-full pt-2 border-t border-[#5b7391]/45">
                    <button
                      type="button"
                      onClick={() => npcFileInputRef.current?.click()}
                      className="wid-tab-sculpted w-full py-1.5 px-2 font-mono text-[10px]"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#f7c36a] shrink-0" />
                      <span>Carregar Retrato ou Vídeo (.mp4/.gif)</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* PS2/PSP Beveled Bottom Dialogue Box */}
          <div className="wid-bevel-shell shrink-0">
            <div className="wid-panel-bevel p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#6e87a6]/35">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rotate-45 inline-block shrink-0"
                    style={{ backgroundColor: npc.accentHex }}
                  />
                  <span className="dmc-title text-sm font-black text-[#f7c36a] tracking-wider uppercase">
                    {npc.name}
                  </span>
                  <span className="font-mono text-[10px] text-[#9fb7cc]">— {npc.affiliation}</span>
                </div>
                {loading ? (
                  <span className="font-mono text-[10px] text-[#fde68a]">
                    Ouvindo {npc.name}...
                  </span>
                ) : null}
              </div>

              <div
                data-testid="vn-latest-speech"
                className="min-h-[56px] text-sm md:text-[15px] leading-relaxed text-[#f1f5f9] font-serif"
              >
                {renderFormattedLine(latestNpcTurn.text)}
              </div>

              {errorMsg ? (
                <div
                  data-testid="vn-error-banner"
                  className="p-2 bg-[#450a12]/90 border border-[#fb7185] font-mono text-[10.5px] text-[#fecdd3]"
                >
                  {errorMsg}
                </div>
              ) : null}

              {/* Quick Contextual Dialogue Prompts */}
              <div className="flex flex-wrap gap-1.5">
                {npc.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(prompt)}
                    className="wid-attr-cell px-2.5 py-1 hover:border-[#f7c36a] text-[10.5px] font-mono text-[#e2ecf5] hover:text-[#fde68a] disabled:opacity-50 cursor-pointer text-left transition-colors"
                  >
                    &ldquo;{prompt}&rdquo;
                  </button>
                ))}
              </div>

              {/* Free-Text Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(inputText);
                }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  data-testid="vn-dialogue-input"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={loading}
                  placeholder={`Falar com ${npc.name} como ${activeCharacterName}...`}
                  className="flex-1 bg-[#070d16]/95 border border-[#5b7391]/70 focus:border-[#f7c36a] px-3 py-2 text-xs font-mono text-white placeholder:text-[#6f869f] focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="vn-send-btn"
                  disabled={loading || !inputText.trim()}
                  className="wid-tab-sculpted active-warm px-4 py-2 font-gothic text-xs uppercase tracking-wider whitespace-nowrap disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Responder</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
