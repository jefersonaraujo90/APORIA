import React from 'react';

interface TitleScreenProps {
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-8 md:p-12"
      style={{
        background:
          'linear-gradient(108deg, rgba(9,17,24,0.82) 0%, rgba(9,17,24,0.44) 36%, rgba(9,17,24,0.0) 64%)',
      }}
    >
      {/* Left-third negative-space bespoke Gothic SVG Title Lockup & CTA */}
      <div className="max-w-md pt-6 md:pt-12 flex flex-col items-start gap-6">
        <svg
          viewBox="0 0 420 156"
          className="w-[340px] md:w-[410px] h-auto overflow-visible"
          role="img"
          aria-label="APORIA — Crônicas de Aenara"
        >
          <defs>
            <linearGradient id="goldLeaf" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F5DCBA" />
              <stop offset="52%" stopColor="#CEA17A" />
              <stop offset="100%" stopColor="#8F633E" />
            </linearGradient>
          </defs>

          {/* Ornamental top filigree & crimson diamond */}
          <path
            d="M 12 22 L 158 22 L 172 14 L 186 22 L 332 22"
            fill="none"
            stroke="#CEA17A"
            strokeWidth="1.2"
            strokeOpacity="0.8"
          />
          <polygon
            points="172,5 181,14 172,23 163,14"
            fill="#5D020A"
            stroke="#CEA17A"
            strokeWidth="1.4"
          />

          {/* Main Display Title: A P O R I A */}
          <text
            x="8"
            y="84"
            fill="url(#goldLeaf)"
            stroke="#091118"
            strokeWidth="4"
            paintOrder="stroke fill"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontSize="60"
            letterSpacing="8"
          >
            APORIA
          </text>

          {/* Sub-lockup CRÔNICAS DE AENARA */}
          <text
            x="12"
            y="116"
            fill="#EFE5D8"
            stroke="#091118"
            strokeWidth="3"
            paintOrder="stroke fill"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="700"
            fontSize="16"
            letterSpacing="5"
          >
            CRÔNICAS DE AENARA
          </text>

          {/* Lower pointed gothic blade rule */}
          <path
            d="M 10 134 L 250 134 L 266 138 L 250 142 L 10 142 L 2 138 Z"
            fill="#091118"
            fillOpacity="0.88"
            stroke="#CEA17A"
            strokeWidth="1"
          />
          <path
            d="M 14 138 L 244 138"
            stroke="#5D020A"
            strokeWidth="2.2"
          />
        </svg>

        <p className="font-serif-body text-[#E7D8C5] text-lg md:text-xl leading-relaxed tracking-wide gothic-text-stroke max-w-sm">
          Protótipo de combate e exploração em Sunavesta com{' '}
          <span className="text-[#CEA17A] font-semibold">Samira</span>.
        </p>

        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="pointer-events-auto cursor-pointer group relative px-10 py-3.5 bg-[#091118] text-[#F4DEC0] border border-[#CEA17A] gothic-clip-btn font-cinzel text-sm md:text-base font-bold tracking-[0.22em] uppercase transition-colors duration-150 hover:bg-[#5D020A] hover:border-[#F4DEC0] focus:outline-none focus:ring-2 focus:ring-[#CEA17A]"
        >
          <span className="relative z-10">Entrar em Sunavesta</span>
        </button>
      </div>

      {/* Single flat borderless control-hint line at bottom safe margin */}
      <div className="w-full text-center pb-1">
        <p className="font-cinzel text-[11px] md:text-xs tracking-[0.18em] uppercase text-[#E7D8C5]/90 gothic-text-stroke">
          WASD Mover · Espaço Pular · Shift Rolar · E Escudo ENE · J / Esq Socar · K / Dir Chutar · Arrastar Mouse Câmera · P Pausar
        </p>
      </div>
    </div>
  );
};
