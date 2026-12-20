import React, { useState } from 'react';
import {
  ATMOSPHERES,
  CAMERA_MODES,
  type AtmosphereId,
  type CameraMode,
  type HudSnapshot,
} from '../game/types';

interface GothicHudProps {
  hud: HudSnapshot;
  atmosphere: AtmosphereId;
  cameraMode: CameraMode;
  muted: boolean;
  onSelectAtmosphere: (id: AtmosphereId) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onTriggerAction: (action: 'punch' | 'kick' | 'roll' | 'jump' | 'shield') => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GothicHud: React.FC<GothicHudProps> = ({
  hud,
  atmosphere,
  cameraMode,
  muted,
  onSelectAtmosphere,
  onSelectCamera,
  onTriggerAction,
  onToggleMute,
  onPause,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const shieldPct = Math.max(0, Math.min(100, hud.shieldEnergy));
  const comboPct = Math.max(0, Math.min(100, hud.comboTimerRatio * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Floating 3D-Projected Damage & Deflection Popups */}
      {hud.popups.map((pop) => {
        const progress = Math.min(1, pop.age / pop.duration);
        const opacity = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
        const scale = progress < 0.14 ? 0.8 + (progress / 0.14) * 0.38 : 1.05 - progress * 0.12;
        const accentColor =
          pop.kind === 'shield'
            ? '#FFE078'
            : pop.kind === 'air'
              ? '#6CE8FF'
              : pop.kind === 'heavy'
                ? '#F7C97E'
                : '#FF8C36';

        return (
          <div
            key={pop.id}
            style={{
              left: `${pop.screenX}px`,
              top: `${pop.screenY}px`,
              opacity,
              transform: `translate(-50%, -50%) scale(${scale})`,
            }}
            className="fixed pointer-events-none flex flex-col items-center leading-none"
          >
            {pop.kind !== 'shield' && (
              <span
                style={{ color: accentColor }}
                className="font-cinzel font-extrabold text-2xl md:text-3xl tabular-nums gothic-text-stroke"
              >
                -{pop.amount}
              </span>
            )}
            <span
              style={pop.kind === 'shield' ? { color: accentColor } : undefined}
              className={`font-cinzel tracking-[0.22em] font-bold uppercase gothic-text-stroke ${
                pop.kind === 'shield' ? 'text-xs md:text-sm' : 'text-[10px] text-[#EFE5D8]'
              }`}
            >
              [{pop.label}]
            </span>
          </div>
        );
      })}

      {/* TOP BAR: Left Vitality | Center Atmosphere Switcher | Right Camera & Utility */}
      <div className="w-full flex items-start justify-between gap-3 px-4 pt-3.5 md:px-6 md:pt-4">
        {/* TOP-LEFT: Samira Pointed Gothic Vitality & Stamina Bars (Anti-Mobile PC RPG Style) */}
        <div className="flex items-start gap-2.5">
          {/* Bespoke Samira Crest Socket */}
          <div className="w-11 h-11 bg-[#091118]/92 border border-[#CEA17A]/80 gothic-clip-panel flex items-center justify-center shrink-0">
            <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
              <polygon
                points="16,2 28,16 16,30 4,16"
                fill="#111C28"
                stroke="#CEA17A"
                strokeWidth="1.5"
              />
              <polygon points="16,7 22,16 16,25 10,16" fill="#5D020A" />
              <circle cx="16" cy="16" r="3" fill="#20DFFF" />
            </svg>
          </div>

          <div className="flex flex-col gap-1.5 min-w-[205px] md:min-w-[235px]">
            <div className="flex items-baseline justify-between px-1">
              <span className="font-cinzel text-xs font-bold tracking-[0.2em] uppercase text-[#CEA17A] gothic-text-stroke">
                Samira
              </span>
              <span className="font-cinzel text-[11px] tabular-nums text-[#EFE5D8]/90 gothic-text-stroke">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>

            {/* Pointed Crimson HP Bar */}
            <div className="relative h-3.5 bg-[#091118]/92 p-[2px] border border-[#CEA17A]/70 gothic-clip-bar">
              <div
                className="h-full gothic-clip-bar transition-transform duration-100 origin-left"
                style={{
                  width: `${hpPct}%`,
                  background: 'linear-gradient(90deg, #5D020A 0%, #9E1420 75%, #C83636 100%)',
                }}
              />
            </div>

            {/* Pointed Old-Gold Stamina Bar */}
            <div className="relative h-2 bg-[#091118]/90 p-[1.5px] border border-[#CEA17A]/50 gothic-clip-bar w-[86%]">
              <div
                className="h-full gothic-clip-bar transition-transform duration-75 origin-left"
                style={{
                  width: `${stamPct}%`,
                  background: 'linear-gradient(90deg, #7A5434 0%, #CEA17A 80%, #F0D4AE 100%)',
                }}
              />
            </div>

            {/* Golden ENE Runic Shield Energy Gauge */}
            <div className="flex items-center gap-2 w-[78%]">
              <div className="relative h-1.5 flex-1 bg-[#091118]/90 p-[1px] border border-[#E5B85C]/55 gothic-clip-bar">
                <div
                  className="h-full gothic-clip-bar transition-all duration-75"
                  style={{
                    width: `${shieldPct}%`,
                    background: hud.shieldActive
                      ? 'linear-gradient(90deg, #D98A1C 0%, #FFE175 100%)'
                      : 'linear-gradient(90deg, #6E521C 0%, #CFA349 100%)',
                  }}
                />
              </div>
              <span className="font-cinzel text-[9px] tracking-[0.14em] uppercase text-[#F5D68E] gothic-text-stroke">
                ENE {hud.shieldEnergy}
              </span>
            </div>
          </div>
        </div>

        {/* TOP-CENTER: Unified Responsive Atmosphere Shader & Lighting Selector */}
        <nav
          aria-label="Seletor de Atmosfera de Sunavesta"
          className="pointer-events-auto flex flex-wrap justify-center items-center gap-1 bg-[#091118]/92 border border-[#CEA17A]/65 px-2 py-1 gothic-clip-panel"
        >
          {ATMOSPHERES.map((atm) => {
            const active = atmosphere === atm.id;
            return (
              <button
                key={atm.id}
                type="button"
                tabIndex={-1}
                aria-pressed={active}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectAtmosphere(atm.id);
                }}
                className={`cursor-pointer px-2.5 py-1.5 font-cinzel text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors duration-150 flex items-center gap-1.5 gothic-clip-btn ${
                  active
                    ? 'bg-[#5D020A] text-[#F6E4CA] border border-[#CEA17A]'
                    : 'bg-transparent text-[#D6C5B0] border border-transparent hover:bg-[#132230] hover:text-[#F6E4CA]'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rotate-45 shrink-0 border border-[#091118]"
                  style={{ backgroundColor: atm.accent }}
                />
                <span>{atm.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TOP-RIGHT: Camera Perspective Switcher + Audio/Pause Utility Icons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div
            role="group"
            aria-label="Modo de Câmera"
            className="flex items-center gap-1 bg-[#091118]/92 border border-[#CEA17A]/65 px-1.5 py-1 gothic-clip-panel"
          >
            {CAMERA_MODES.map((cam) => {
              const active = cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  tabIndex={-1}
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectCamera(cam.id);
                  }}
                  className={`cursor-pointer px-2 py-1 font-cinzel text-[10px] md:text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors duration-150 gothic-clip-btn ${
                    active
                      ? 'bg-[#CEA17A] text-[#091118] font-bold'
                      : 'text-[#D6C5B0] hover:bg-[#132230] hover:text-[#F6E4CA]'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Ativar Som' : 'Silenciar Som'}
            title="Som [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="cursor-pointer w-9 h-9 bg-[#091118]/92 border border-[#CEA17A]/70 text-[#CEA17A] hover:bg-[#5D020A] hover:text-[#F6E4CA] flex items-center justify-center transition-colors"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar Jogo"
            title="Pausar [P / Esc]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="cursor-pointer w-9 h-9 bg-[#091118]/92 border border-[#CEA17A]/70 text-[#CEA17A] hover:bg-[#5D020A] hover:text-[#F6E4CA] flex items-center justify-center transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          </button>
        </div>
      </div>

      {/* UPPER-RIGHT PERIMETER: Combo & Stacks Meter + Training Dummy Damage Tally */}
      <div className="fixed right-5 top-20 flex flex-col items-end gap-2">
        <div
          data-testid="combo-panel"
          className="bg-[#091118]/90 border-r-2 border-y border-l border-[#CEA17A]/65 px-4 py-2.5 min-w-[178px] text-right gothic-clip-panel"
        >
          <div className="flex items-baseline justify-end gap-2">
            <span className="font-cinzel text-[10px] tracking-[0.22em] uppercase text-[#CEA17A]">
              Combo
            </span>
            <span
              data-testid="combo-count"
              className="font-cinzel text-3xl font-extrabold tabular-nums text-[#F6E4CA] gothic-text-stroke leading-none"
            >
              {hud.comboCount}
            </span>
          </div>

          {/* Combo decay bar */}
          <div className="mt-1.5 h-1.5 w-full bg-[#14202C] overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${comboPct}%`,
                background: 'linear-gradient(90deg, #5D020A 0%, #E87D2F 60%, #F7D49A 100%)',
              }}
            />
          </div>

          {/* Stacks diamonds (0..10) */}
          <div className="mt-2 flex items-center justify-end gap-1">
            <span className="font-cinzel text-[9px] tracking-[0.18em] uppercase text-[#CEA17A]/90 mr-1.5">
              Stacks {hud.comboStacks}/{hud.maxStacks}
            </span>
            {Array.from({ length: hud.maxStacks }).map((_, idx) => {
              const filled = idx < hud.comboStacks;
              return (
                <span
                  key={idx}
                  className="inline-block w-2 h-2 rotate-45 border"
                  style={{
                    borderColor: filled ? '#F5D8AE' : '#4C3D31',
                    backgroundColor: filled ? '#B8212C' : '#0D1722',
                  }}
                />
              );
            })}
          </div>

          {hud.lastMoveLabel && (
            <div className="mt-1.5 font-cinzel text-[10px] tracking-[0.14em] uppercase text-[#F0C28A]">
              {hud.lastMoveLabel}
            </div>
          )}
        </div>

        {/* Training Dummy Ledger */}
        <div
          data-testid="dummy-tally"
          className="bg-[#091118]/86 border border-[#CEA17A]/45 px-3.5 py-1.5 text-right flex items-center gap-3"
        >
          <span className="font-cinzel text-[10px] tracking-[0.16em] uppercase text-[#CEA17A]/90">
            Alvo · Dano
          </span>
          <span
            data-testid="dummy-total-damage"
            className="font-cinzel text-sm font-bold tabular-nums text-[#F6E4CA]"
          >
            {hud.dummyTotalDamage}
          </span>
        </div>
      </div>

      {/* BOTTOM CENTER: Unified Collapsible PC Dark Fantasy Action Hotbar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[95vw]">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setDockCollapsed((v) => !v);
          }}
          className="pointer-events-auto cursor-pointer px-3 py-0.5 bg-[#091118]/90 border border-[#CEA17A]/55 text-[#CEA17A] font-cinzel text-[10px] tracking-[0.18em] uppercase hover:bg-[#132230] gothic-clip-btn"
        >
          {dockCollapsed ? '▴ Ações' : '▾ Ocultar Barra'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 bg-[#091118]/94 border border-[#CEA17A]/75 px-3 py-2 gothic-clip-panel">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction('punch');
              }}
              className="cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 bg-[#121D28] border border-[#CEA17A]/70 hover:bg-[#5D020A] hover:border-[#F5D8AE] transition-colors gothic-clip-btn"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FF943D]" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 11V6a2 2 0 0 0-4 0v2M14 8V5a2 2 0 0 0-4 0v3M10 8V6a2 2 0 0 0-4 0v7a6 6 0 0 0 12 0v-2z" />
              </svg>
              <div className="flex flex-col items-start leading-tight">
                <span className="font-cinzel text-xs font-bold tracking-[0.14em] uppercase text-[#F5E6D3]">
                  Socar
                </span>
                <span className="font-cinzel text-[9px] tracking-[0.12em] text-[#CEA17A]">
                  [J · LMB]
                </span>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction('kick');
              }}
              className="cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 bg-[#121D28] border border-[#CEA17A]/70 hover:bg-[#5D020A] hover:border-[#F5D8AE] transition-colors gothic-clip-btn"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#6CE8FF]" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 18c5-1 10-5 15-12M14 6h5v5" />
                <path d="M7 20c4-1 8-4 12-9" strokeOpacity="0.55" />
              </svg>
              <div className="flex flex-col items-start leading-tight">
                <span className="font-cinzel text-xs font-bold tracking-[0.14em] uppercase text-[#F5E6D3]">
                  Chutar
                </span>
                <span className="font-cinzel text-[9px] tracking-[0.12em] text-[#CEA17A]">
                  [K · RMB]
                </span>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction('roll');
              }}
              className="cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 bg-[#121D28] border border-[#CEA17A]/70 hover:bg-[#5D020A] hover:border-[#F5D8AE] transition-colors gothic-clip-btn"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#CEA17A]" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                <polyline points="21 3 21 8 16 8" />
              </svg>
              <div className="flex flex-col items-start leading-tight">
                <span className="font-cinzel text-xs font-bold tracking-[0.14em] uppercase text-[#F5E6D3]">
                  Rolar
                </span>
                <span className="font-cinzel text-[9px] tracking-[0.12em] text-[#CEA17A]">
                  [Shift]
                </span>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction('jump');
              }}
              className="cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 bg-[#121D28] border border-[#CEA17A]/70 hover:bg-[#5D020A] hover:border-[#F5D8AE] transition-colors gothic-clip-btn"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#EFE5D8]" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 19V5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
              <div className="flex flex-col items-start leading-tight">
                <span className="font-cinzel text-xs font-bold tracking-[0.14em] uppercase text-[#F5E6D3]">
                  Pular
                </span>
                <span className="font-cinzel text-[9px] tracking-[0.12em] text-[#CEA17A]">
                  [Espaço]
                </span>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-pressed={hud.shieldActive}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction('shield');
              }}
              className={`cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 border transition-colors gothic-clip-btn ${
                hud.shieldActive
                  ? 'bg-[#4E340E] border-[#FFE078] text-[#FFF4CC]'
                  : 'bg-[#121D28] border-[#E5B85C]/75 hover:bg-[#3A280D] hover:border-[#FFE078]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FFD666]" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 20 7 20 17 12 22 4 17 4 7" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <div className="flex flex-col items-start leading-tight">
                <span className="font-cinzel text-xs font-bold tracking-[0.14em] uppercase text-[#FFF0C2]">
                  Escudo ENE
                </span>
                <span className="font-cinzel text-[9px] tracking-[0.12em] text-[#FFE078]">
                  {hud.shieldActive ? '[E · ATIVO]' : '[E]'}
                </span>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
