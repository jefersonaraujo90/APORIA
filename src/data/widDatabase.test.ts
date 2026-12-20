import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AMMO_RECIPES,
  CANON_VOLUMES,
  computeEmpiricalDamage,
  formatCanonPlainText,
  getBarScale,
  MAP_NODES,
  ROSTER_DB,
  ROSTER_LIST,
  SHOP_CATEGORIES,
  WEAPONS_LIST,
} from './widDatabase';

describe('APORIA Database & Empirical Combat Math', () => {
  it('contains all canonical collections with full entries', () => {
    assert.equal(CANON_VOLUMES.length, 9);
    assert.equal(ROSTER_LIST.length, 17);
    assert.equal(ROSTER_DB.thorgar.name, 'TONY GRANDE');
    assert.equal(ROSTER_DB.alyssa.name, 'ALEXYA KALISTROV');
    assert.equal(ROSTER_DB.imperatriz_norte.name, 'IVINIKI KALISTROV');
    assert.equal(ROSTER_DB.gabriela.name, 'GABRIELA');
    assert.equal(/\bwid\b/i.test(ROSTER_DB.cartola.lore), false);
    assert.equal(WEAPONS_LIST.length, 39);
    assert.equal(SHOP_CATEGORIES.length, 8);
    assert.equal(Object.keys(MAP_NODES).length, 12);
    assert.ok(MAP_NODES.torres_sangrentas);
    assert.equal(AMMO_RECIPES.length, 6);
  });

  it('scales point-based bars across all 6 canonical tiers', () => {
    assert.equal(getBarScale(50).label, '0–99 Humana');
    assert.equal(getBarScale(150).label, '100+ Verde');
    assert.equal(getBarScale(280).label, '200+ Azul');
    assert.equal(getBarScale(450).label, '400+ Roxo');
    assert.equal(getBarScale(680).label, '600+ Ouro');
    assert.equal(getBarScale(960).label, '900+ Abissal');
  });

  it('computes AD, AP, and TRUE empirical damage accurately with mitigation and stacks', () => {
    const samira = ROSTER_DB.samira;

    const ad = computeEmpiricalDamage(samira, 'AD', 100, 60, 0, 'OLHOS');
    assert.equal(ad.raw, 245);
    assert.equal(ad.finalDmg, 123);
    assert.equal(ad.mitigated, 122);

    const adStacked = computeEmpiricalDamage(samira, 'AD', 0, 0, 2, 'MAOS');
    assert.equal(adStacked.raw, Math.round(245 * 1.16));
    assert.equal(adStacked.finalDmg, adStacked.raw);
    assert.equal(adStacked.mitigated, 0);

    const ap = computeEmpiricalDamage(samira, 'AP', 80, 100, 0, 'MARCA');
    assert.equal(ap.raw, Math.round(290 * 1.15));
    assert.equal(ap.finalDmg, Math.round(ap.raw * 0.5));

    const real = computeEmpiricalDamage(samira, 'TRUE', 500, 500, 3, 'PERNAS');
    assert.equal(real.finalDmg, 180 + 75);
    assert.equal(real.mitigated, 0);
  });

  it('exports clean plain text for all 9 chronicle volumes without HTML tags or banned meta/kingdom terms', () => {
    const text = formatCanonPlainText();
    assert.ok(text.includes('LIVRO 1'));
    assert.ok(text.includes('HOMO-DEUS'));
    assert.ok(text.includes('CAMPO DAS FLORES-MORTAS'));
    assert.ok(text.includes('AUREOLES'));
    assert.doesNotMatch(text, /AUDITORIA DA ELEN|Sol Poente|Drakória|Garratlantis/i);
    assert.equal(/<[^>]+>/.test(text), false);
  });

  it('ships a distinct, valid PNG artwork file for every one of the 39 ranked weapons', () => {
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(WEAPONS_LIST.length, 39);
    const seen = new Set<string>();
    for (const w of WEAPONS_LIST) {
      assert.equal(seen.has(w.id), false, `duplicate weapon id: ${w.id}`);
      seen.add(w.id);
      const filePath = path.resolve(process.cwd(), 'public/assets/weapons', `${w.id}.png`);
      assert.equal(fs.existsSync(filePath), true, `missing weapon PNG: ${filePath}`);
      const buf = fs.readFileSync(filePath);
      assert.ok(buf.length > 4000, `weapon PNG unexpectedly tiny: ${w.id}`);
      assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid PNG header: ${w.id}`);
    }
  });

  it('ships valid full-body transparent PNG portraits for all 17 characters, 16 stat icons, and 7 UI chrome assets', () => {
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    for (const c of ROSTER_LIST) {
      const charPath = path.resolve(process.cwd(), 'public/assets/characters', `${c.id}.png`);
      assert.equal(fs.existsSync(charPath), true, `missing character PNG: ${c.id}`);
      const buf = fs.readFileSync(charPath);
      assert.ok(buf.length > 5000, `character PNG unexpectedly tiny: ${c.id}`);
      assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid character PNG header: ${c.id}`);
    }

    const statIcons = [
      'hp',
      'ene',
      'intuicao',
      'ad',
      'ap',
      'as',
      'ar',
      'mr',
      'ms',
      'crit',
      'cd',
      'regen',
      'peso',
      'alcance',
      'ouro',
      'vamp',
    ];
    for (const icon of statIcons) {
      const iconPath = path.resolve(process.cwd(), 'public/assets/icons', `stat_${icon}.png`);
      assert.equal(fs.existsSync(iconPath), true, `missing stat icon PNG: ${icon}`);
      const buf = fs.readFileSync(iconPath);
      assert.ok(buf.length > 1000, `stat icon PNG unexpectedly tiny: ${icon}`);
      assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid stat icon PNG header: ${icon}`);
    }

    const uiFiles = [
      'menu_wallpaper.png',
      'char_stage_bg.png',
      'btn_idle.png',
      'btn_active.png',
      'cursor_hand.png',
      'medallion_frame.png',
      'plaque_frame.png',
    ];
    for (const file of uiFiles) {
      const uiPath = path.resolve(process.cwd(), 'public/assets/ui', file);
      assert.equal(fs.existsSync(uiPath), true, `missing UI chrome PNG: ${file}`);
      const buf = fs.readFileSync(uiPath);
      assert.ok(buf.length > 2000, `UI chrome PNG unexpectedly tiny: ${file}`);
      assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid UI chrome PNG header: ${file}`);
    }

    const psoneAssets = [
      'Final_Fantasy_VII.woff',
      'Play-Regular.woff',
      'pixcyr2.woff',
      'RationalTWDisplay.woff2',
      'psone.svg',
      'psone_hand_cursor.png',
    ];
    for (const file of psoneAssets) {
      const pPath = path.resolve(process.cwd(), 'public/assets/psone', file);
      assert.equal(fs.existsSync(pPath), true, `missing PSone.css asset: ${file}`);
      const buf = fs.readFileSync(pPath);
      assert.ok(buf.length > 500, `PSone.css asset unexpectedly tiny: ${file}`);
      if (file.endsWith('.png')) {
        assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid PSone PNG header: ${file}`);
      }
    }

    const rpguiAssets = [
      'border-image.png',
      'border-image-golden.png',
      'border-image-golden2.png',
      'border-image-grey.png',
      'button.png',
      'button-golden.png',
      'progress-bar-left.png',
      'progress-bar-right.png',
      'progress-bar-track.png',
      'progress-red.png',
      'progress-blue.png',
      'progress-green.png',
      'hr-golden.png',
      'slider-track-golden.png',
      'slider-thumb-golden.png',
      'icons/weapon-slot.png',
      'icons/armor-slot.png',
      'icons/magic-slot.png',
      'icons/potion-slot.png',
      'icons/sword.png',
      'cursor/default.png',
      'cursor/point.png',
    ];
    for (const file of rpguiAssets) {
      const rPath = path.resolve(process.cwd(), 'public/assets/rpgui', file);
      assert.equal(fs.existsSync(rPath), true, `missing RPGUI PNG asset: ${file}`);
      const buf = fs.readFileSync(rPath);
      assert.ok(buf.length > 100, `RPGUI PNG asset unexpectedly empty: ${file}`);
      assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `invalid RPGUI PNG header: ${file}`);
    }
  });
});

