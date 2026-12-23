import React from 'react';
import { Menu, Save, Volume2, VolumeX } from 'lucide-react';
import type { WidTabId } from '../../data/widDatabase';
import { StatIcon } from './WidUiChrome';

interface WidTopHeaderProps {
  activeTab: WidTabId;
  onSelectTab: (tab: WidTabId) => void;
  activeCharId: string;
  onSelectChar: (charId: string) => void;
  gold: number;
  muted: boolean;
  editMode?: boolean;
  onToggleMute: () => void;
  onOpenSaveModal: () => void;
  onOpenMenuCommand: () => void;
}

const TABS: readonly {
  id: WidTabId;
  label: string;
}[] = [
  { id: 'GAME', label: 'Exploração' },
  { id: 'CHAR', label: 'Personagens' },
  { id: 'INV', label: 'Inventário' },
  { id: 'ENE', label: 'ENE & Dança' },
  { id: 'FORGE', label: 'Munição' },
  { id: 'MAP', label: 'Mapa' },
  { id: 'SHOP', label: 'Mercador' },
  { id: 'BOOK', label: 'Livro Digital' },
  { id: 'STUDIO', label: 'Oficina' },
];

export const WidTopHeader: React.FC<WidTopHeaderProps> = ({
  activeTab,
  onSelectTab,
  gold,
  muted,
  editMode = false,
  onToggleMute,
  onOpenSaveModal,
  onOpenMenuCommand,
}) => {
  const activeIdx = TABS.findIndex((t) => t.id === activeTab);
  const handleCycleTab = (delta: number) => {
    const nextIdx = (activeIdx + delta + TABS.length) % TABS.length;
    onSelectTab(TABS[nextIdx].id);
  };

  return (
    <header
      data-testid="wid-top-header"
      className="rpg-window shrink-0 z-30 rounded-none border-x-0 border-t-0"
    >
      <div className="px-2 py-1.5 flex items-center justify-between gap-1.5">
        {/* Brasão Simétrico Oficial: A P O R I A (Pontas A em Compasso + O Central com Teia/Elysium) */}
        <div
          data-testid="global-brand-title"
          aria-label="APORIA — Crônicas de Aenara"
          className="pr-2 border-r border-white/15 shrink-0 flex items-center"
        >
          <svg
            viewBox="0 0 232 42"
            className="h-[31px] w-auto overflow-visible select-none"
            role="img"
            aria-label="APORIA — Crônicas de Aenara"
          >
            <defs>
              <linearGradient id="aporiaGold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff3c4" />
                <stop offset="52%" stopColor="#ebd084" />
                <stop offset="100%" stopColor="#b08446" />
              </linearGradient>
              <filter id="aporiaHardShadow" x="-10%" y="-10%" width="130%" height="130%">
                <feDropShadow dx="1.5" dy="1.8" stdDeviation="0" floodColor="#000000" floodOpacity="0.95" />
              </filter>
            </defs>

            <g filter="url(#aporiaHardShadow)">
              {/* Esquerda: 'A' como Compasso Cartográfico */}
              <g transform="translate(20, 15)">
                <circle cx="0" cy="-11.5" r="2.2" fill="#18202c" stroke="url(#aporiaGold)" strokeWidth="1.4" />
                <path
                  d="M 0,-9.5 L -11,11 M 0,-9.5 L 11,11"
                  fill="none"
                  stroke="url(#aporiaGold)"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                />
                {/* Agulhas finas das pontas do compasso */}
                <path d="M -11,11 L -12.6,13.6 M 11,11 L 12.6,13.6" stroke="#fff3c4" strokeWidth="1.2" />
                {/* Arco de medição cruzando o A */}
                <path
                  d="M -6.8,3.6 Q 0,6.6 6.8,3.6"
                  fill="none"
                  stroke="#ebd084"
                  strokeWidth="1.5"
                />
              </g>

              {/* 'P' */}
              <text
                x="62"
                y="26"
                textAnchor="middle"
                fill="url(#aporiaGold)"
                fontFamily="Chakra Petch, sans-serif"
                fontSize="24"
                fontWeight="700"
              >
                P
              </text>

              {/* Centro Simétrico: 'O' com Teia / Elysium */}
              <g transform="translate(112, 15.5)">
                {/* Anel externo do O */}
                <circle cx="0" cy="0" r="11.5" fill="#0d1522" stroke="url(#aporiaGold)" strokeWidth="2.3" />
                {/* 8 Raios da Teia / Estrela do Elysium */}
                <g stroke="#ebd084" strokeWidth="0.8" opacity="0.82">
                  <line x1="0" y1="-10.5" x2="0" y2="10.5" />
                  <line x1="-10.5" y1="0" x2="10.5" y2="0" />
                  <line x1="-7.4" y1="-7.4" x2="7.4" y2="7.4" />
                  <line x1="7.4" y1="-7.4" x2="-7.4" y2="7.4" />
                </g>
                {/* Teia octogonal concêntrica */}
                <polygon
                  points="0,-6.6 4.7,-4.7 6.6,0 4.7,4.7 0,6.6 -4.7,4.7 -6.6,0 -4.7,-4.7"
                  fill="none"
                  stroke="#4ce0f5"
                  strokeWidth="0.85"
                  opacity="0.9"
                />
                <circle cx="0" cy="0" r="2.1" fill="#fff3c4" />
              </g>

              {/* 'R' */}
              <text
                x="156"
                y="26"
                textAnchor="middle"
                fill="url(#aporiaGold)"
                fontFamily="Chakra Petch, sans-serif"
                fontSize="24"
                fontWeight="700"
              >
                R
              </text>

              {/* 'I' */}
              <text
                x="184"
                y="26"
                textAnchor="middle"
                fill="url(#aporiaGold)"
                fontFamily="Chakra Petch, sans-serif"
                fontSize="24"
                fontWeight="700"
              >
                I
              </text>

              {/* Direita: 'A' espelhado como Compasso Cartográfico */}
              <g transform="translate(212, 15)">
                <circle cx="0" cy="-11.5" r="2.2" fill="#18202c" stroke="url(#aporiaGold)" strokeWidth="1.4" />
                <path
                  d="M 0,-9.5 L -11,11 M 0,-9.5 L 11,11"
                  fill="none"
                  stroke="url(#aporiaGold)"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                />
                <path d="M -11,11 L -12.6,13.6 M 11,11 L 12.6,13.6" stroke="#fff3c4" strokeWidth="1.2" />
                <path
                  d="M -6.8,3.6 Q 0,6.6 6.8,3.6"
                  fill="none"
                  stroke="#ebd084"
                  strokeWidth="1.5"
                />
              </g>

              {/* Subtítulo Canônico Simétrico */}
              <line x1="12" y1="31.5" x2="50" y2="31.5" stroke="#8c9fae" strokeWidth="0.8" opacity="0.65" />
              <text
                x="116"
                y="39.5"
                textAnchor="middle"
                fill="#dce6f0"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="9.5"
                fontWeight="700"
                letterSpacing="1.6"
              >
                CRÔNICAS DE AENARA
              </text>
              <line x1="182" y1="31.5" x2="220" y2="31.5" stroke="#8c9fae" strokeWidth="0.8" opacity="0.65" />
            </g>
          </svg>
        </div>

        {/* 9 Botões Biselados de RPG Clássico */}
        <nav
          aria-label="Menu Principal APORIA"
          className="flex items-center gap-1 min-w-0 flex-1 justify-center overflow-x-auto py-0.5"
        >
          <button
            type="button"
            onClick={() => handleCycleTab(-1)}
            title="Aba Anterior (L1)"
            aria-label="Aba Anterior (L1)"
            className="rpg-btn px-1.5 py-1 text-[13px] leading-none shrink-0"
          >
            L1
          </button>

          <div className="flex items-center gap-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const showEditDot = tab.id === 'STUDIO' && editMode;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tab={tab.id}
                  data-testid={`nav-tab-${tab.id}`}
                  onClick={() => onSelectTab(tab.id)}
                  className={`rpg-nav-btn px-1.5 py-1 text-[13px] uppercase whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                    isActive ? 'active' : ''
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span>{tab.label}</span>
                  {showEditDot ? (
                    <span
                      title="Modo Edição Ativo"
                      className="w-1.5 h-1.5 bg-[#ebd084] inline-block shrink-0"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleCycleTab(1)}
            title="Próxima Aba (R1)"
            aria-label="Próxima Aba (R1)"
            className="rpg-btn px-1.5 py-1 text-[13px] leading-none shrink-0"
          >
            R1
          </button>
        </nav>

        {/* Bloco Utilitário: Ouro, Menu CGMZ, Save & Áudio */}
        <div className="flex items-center gap-1.5 pl-2.5 border-l border-white/15 shrink-0">
          <span
            data-testid="top-gold-display"
            className="rpg-label text-[15px] tabular-nums whitespace-nowrap flex items-center gap-1.5"
          >
            <StatIcon name="ouro" size="xs" />
            <span>{gold}</span>
          </span>

          <button
            type="button"
            data-testid="open-menu-command-btn"
            onClick={onOpenMenuCommand}
            title="Menu de Comandos Clássico (ESC)"
            aria-label="Abrir Menu de Comandos"
            className="rpg-nav-btn px-2.5 py-1 text-[14px] flex items-center gap-1.5 shrink-0"
          >
            <Menu className="w-4 h-4 shrink-0 text-[#ebd084]" />
            <span>MENU</span>
          </button>

          <button
            type="button"
            data-testid="open-save-modal-btn"
            onClick={onOpenSaveModal}
            title="Opções & Save Permanente (.JSON / Local)"
            aria-label="Opções e Save Permanente"
            className="rpg-btn p-1.5 flex items-center"
          >
            <Save className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Ativar Áudio [M]' : 'Silenciar Áudio [M]'}
            aria-label={muted ? 'Ativar Áudio' : 'Silenciar Áudio'}
            className="rpg-btn p-1.5 flex items-center"
          >
            {muted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
          </button>
        </div>
      </div>
    </header>
  );
};
