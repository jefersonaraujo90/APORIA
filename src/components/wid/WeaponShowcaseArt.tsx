import React from 'react';
import type { RankedWeaponItem } from '../../data/widDatabase';

/**
 * Direct mapping from every one of the 39 canonical Aenara weapons to its bespoke,
 * hand-painted transparent PNG illustration in /public/assets/weapons/<id>.png.
 */
export const WEAPON_PNG_PATHS: Readonly<Record<string, string>> = {
  machado_martinus: '/assets/weapons/machado_martinus.png',
  faixas_lutador: '/assets/weapons/faixas_lutador.png',
  unhas_atiradoras: '/assets/weapons/unhas_atiradoras.png',
  corrente_luto_viuva: '/assets/weapons/corrente_luto_viuva.png',
  elos_salmoura: '/assets/weapons/elos_salmoura.png',
  chicote_termico: '/assets/weapons/chicote_termico.png',
  lanterna_sebo: '/assets/weapons/lanterna_sebo.png',
  grilhao_peso_morto: '/assets/weapons/grilhao_peso_morto.png',
  get_over_here: '/assets/weapons/get_over_here.png',
  coleira_calibre: '/assets/weapons/coleira_calibre.png',
  bainha_queda_livre: '/assets/weapons/bainha_queda_livre.png',
  dedal_costureira: '/assets/weapons/dedal_costureira.png',
  arco_esguio: '/assets/weapons/arco_esguio.png',
  cachimbo_remanso: '/assets/weapons/cachimbo_remanso.png',
  cachimbo_pulmao_vidro: '/assets/weapons/cachimbo_pulmao_vidro.png',
  cabo_motor: '/assets/weapons/cabo_motor.png',
  rosario_dentes_cinza: '/assets/weapons/rosario_dentes_cinza.png',
  guarda_chuva_barometrico: '/assets/weapons/guarda_chuva_barometrico.png',
  rifle_viuvez_atchia: '/assets/weapons/rifle_viuvez_atchia.png',
  agulhao_chakram: '/assets/weapons/agulhao_chakram.png',
  adagas_yin_yang: '/assets/weapons/adagas_yin_yang.png',
  adagas_tear_cinetico: '/assets/weapons/adagas_tear_cinetico.png',
  corrente_partilha_dor: '/assets/weapons/corrente_partilha_dor.png',
  pendulo_culpa: '/assets/weapons/pendulo_culpa.png',
  regador_bela_dalma: '/assets/weapons/regador_bela_dalma.png',
  montante_pendulo_vivo: '/assets/weapons/montante_pendulo_vivo.png',
  espada_conjurada_ari: '/assets/weapons/espada_conjurada_ari.png',
  adagas_perola: '/assets/weapons/adagas_perola.png',
  espada_espelhada: '/assets/weapons/espada_espelhada.png',
  lamparina_hela: '/assets/weapons/lamparina_hela.png',
  fio_costura_cadaverica: '/assets/weapons/fio_costura_cadaverica.png',
  espada_hemorragia_suspensa: '/assets/weapons/espada_hemorragia_suspensa.png',
  laminas_sombra_paralaxe: '/assets/weapons/laminas_sombra_paralaxe.png',
  espada_fuso: '/assets/weapons/espada_fuso.png',
  samurai_jian: '/assets/weapons/samurai_jian.png',
  corrente_catraca_temporal: '/assets/weapons/corrente_catraca_temporal.png',
  arma_destino_axiomaticas: '/assets/weapons/arma_destino_axiomaticas.png',
  grilhoes_newton: '/assets/weapons/grilhoes_newton.png',
  manopla_alma: '/assets/weapons/manopla_alma.png',
};

export function getWeaponPngPath(weaponId: string): string {
  return WEAPON_PNG_PATHS[weaponId] ?? '/assets/weapons/espada_conjurada_ari.png';
}

export function getTierColorClasses(tier: string): { bg: string; text: string; border: string } {
  const t = tier.toUpperCase();
  if (t.includes('Z') || t.includes('SS') || t.includes('000')) {
    return { bg: 'bg-[#421520]', text: 'text-[#ebd084]', border: 'border-[#ebd084]' };
  }
  if (t.includes('S')) {
    return { bg: 'bg-[#2a273e]', text: 'text-[#ebd084]', border: 'border-[#c9a962]' };
  }
  if (t.includes('A')) {
    return { bg: 'bg-[#193048]', text: 'text-[#cde7ff]', border: 'border-[#8c9fae]' };
  }
  if (t.includes('B')) {
    return { bg: 'bg-[#222938]', text: 'text-[#e2e9f2]', border: 'border-[#7a8fa3]' };
  }
  return { bg: 'bg-[#1b222e]', text: 'text-[#cfd9e4]', border: 'border-[#647687]' };
}

/**
 * Compact hand-painted PNG miniature for Weapon selection rows (Classic RPG Bevel).
 */
export const WeaponCardThumbnail: React.FC<{
  weapon: Pick<RankedWeaponItem, 'id' | 'name' | 'chainRank' | 'faixa'>;
}> = ({ weapon }) => {
  return (
    <div className="w-11 h-11 shrink-0 bg-gradient-to-b from-[#233145] to-[#0e1520] border-2 border-[#8c9fae] shadow-[inset_1px_1px_0px_#c5d4e0,inset_-1px_-1px_0px_#3a4654,2px_2px_0px_#000] flex items-center justify-center overflow-hidden p-0.5">
      <img
        src={getWeaponPngPath(weapon.id)}
        alt={weapon.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)] select-none"
      />
    </div>
  );
};

/**
 * Large hand-painted PNG Showcase Stage for the Center Window of Inventory.
 * Harmonized with the classic RPG slate-steel window skin (zero neon-orange borders).
 */
export const WeaponShowcaseArt: React.FC<{
  weapon: RankedWeaponItem;
  spiralMultiplier: number;
}> = ({ weapon, spiralMultiplier }) => {
  const spiralFilterClass =
    spiralMultiplier === 0
      ? 'grayscale opacity-45 contrast-75'
      : spiralMultiplier < 1
        ? 'saturate-50 opacity-75'
        : 'opacity-100';

  return (
    <div
      data-testid="weapon-showcase-stage"
      className="relative w-full h-full bg-gradient-to-b from-[#162030] via-[#0f1724] to-[#0a0f18] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Subtle Silver-Gold Pedestal Spotlight Halo */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(235,208,132,0.16) 0%, rgba(140,159,174,0.10) 38%, rgba(9,14,22,0.72) 100%)',
        }}
      />

      {/* Crisp Steel Corner Framing Marks */}
      <div className="pointer-events-none absolute inset-2.5 border border-[#8c9fae]/25" />
      <div className="pointer-events-none absolute top-2 left-2 w-3.5 h-3.5 border-t-2 border-l-2 border-[#ebd084]/70" />
      <div className="pointer-events-none absolute bottom-2 left-2 w-3.5 h-3.5 border-b-2 border-l-2 border-[#ebd084]/70" />
      <div className="pointer-events-none absolute top-2 right-2 w-3.5 h-3.5 border-t-2 border-r-2 border-[#ebd084]/70" />
      <div className="pointer-events-none absolute bottom-2 right-2 w-3.5 h-3.5 border-b-2 border-r-2 border-[#ebd084]/70" />

      {/* Bespoke Hand-Painted Transparent PNG Weapon Artwork */}
      <div className="relative z-10 w-full h-full px-8 pt-6 pb-9 flex items-center justify-center">
        <img
          data-testid={`weapon-png-${weapon.id}`}
          src={getWeaponPngPath(weapon.id)}
          alt={`Ilustração artesanal de ${weapon.name}`}
          referrerPolicy="no-referrer"
          className={`max-w-[84%] max-h-[96%] object-contain transition-all duration-300 drop-shadow-[0_14px_18px_rgba(0,0,0,0.88)] ${spiralFilterClass}`}
        />
      </div>

      {/* Bottom-Left Technical Plate Signature */}
      <div className="pointer-events-none absolute bottom-2 left-3 z-20 bg-[#0d141f]/90 border border-[#8c9fae] px-2.5 py-0.5 text-[14px] font-bold text-[#ebd084] tabular-nums [text-shadow:2px_2px_0px_#000]">
        #{weapon.rank}º • {weapon.weightKg} kg • {weapon.rangeBlocks} Blocos
      </div>
    </div>
  );
};
