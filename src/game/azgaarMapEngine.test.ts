import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAenaraAtlas,
  fractalizePolygon,
  pointInPolygon,
  pointsToSmoothSvgPath,
  sampleAtlasCell,
  getDangerScaleFill,
  getStateBiomeFill,
  measureAtlasDistance,
} from './azgaarMapEngine';
import { MAP_NODES } from '../data/widDatabase';

test('generateAenaraAtlas is deterministic and generates fractalized organic coastlines & borders', () => {
  const a = generateAenaraAtlas(26204);
  const b = generateAenaraAtlas(26204);

  assert.deepEqual(a.insulaCoast, b.insulaCoast);
  assert.ok(a.insulaCoast.length > 140, 'Fractalized coastline must have high vertex resolution');
  assert.equal(a.insulaShallowShelf.length, a.insulaCoast.length);
  assert.equal(a.insulaMidShelf.length, a.insulaCoast.length);
  assert.equal(a.insulaDeepShelf.length, a.insulaCoast.length);
  assert.ok(a.sunacraIcebergs.length >= 4, 'Sunacra must include northern & NE drift icebergs');
  assert.ok(a.geloVibranteBand.length > 20, 'Gelo Vibrante frontier band must be fractalized');
  assert.ok(a.elevationBands.length >= 7, 'Atlas must include mountain border elevation bands');
  assert.ok(a.starsInAbyss.length >= 30, 'Mar Estrelado must contain abyssal stars');
  assert.ok(a.marNegroSouthCoast.length > 15, 'Mar Negro must have a visible southern destination shore');

  const yavanna = a.states.find((s) => s.nodeId === 'yavanna');
  assert.ok(yavanna && yavanna.polygon.length > 20, 'Internal state borders must be fractalized');
});

test('Atlas includes every canonical MAP_NODES destination (12 regions) as a clickable settlement', () => {
  const atlas = generateAenaraAtlas(26204);
  const canonicalNodeIds = Object.keys(MAP_NODES);
  assert.equal(canonicalNodeIds.length, 12);

  for (const nodeId of canonicalNodeIds) {
    const found = atlas.settlements.find((s) => s.nodeId === nodeId && s.primary);
    assert.ok(found, `Primary atlas settlement missing for canonical map node: ${nodeId}`);
  }
});

test('5 Geographic Corrections: Nakrov crosses Mar Estrelado toward Sunacra, rivers start inland, Lacamatrias is isolated, Mar Negro has destination coast', () => {
  const atlas = generateAenaraAtlas(26204);

  // Correction 1: Ponte-Muralha Nakrov runs NE from Borineya across Mar Estrelado directly toward Sunacra
  const nakrov = atlas.routes.find((r) => r.id === 'ponte_nakrov_span');
  const projected = atlas.routes.find((r) => r.id === 'ponte_nakrov_projected');
  assert.ok(nakrov && projected, 'Nakrov span and projected Sunacra continuation must exist');
  const start = nakrov.points[0];
  const bite = nakrov.points[nakrov.points.length - 1];
  const target = projected.points[projected.points.length - 1];
  assert.ok(bite.x > start.x && bite.y < start.y, 'Nakrov must head Northeast from Borineya');
  assert.ok(target.y < bite.y && target.x > bite.x, 'Projected span must continue NE straight to Sunacra');
  assert.equal(
    pointInPolygon(bite.x, bite.y, atlas.marEstreladoPoly),
    true,
    'Nakrov bite rupture must lie inside the Mar Estrelado strait',
  );

  // Correction 2: Every river originates strictly inside Insula Terrena mountain ranges (never ocean-to-ocean)
  for (const river of atlas.rivers) {
    const source = river.points[0];
    assert.equal(
      pointInPolygon(source.x, source.y, atlas.insulaCoast),
      true,
      `River ${river.id} must originate inland, not in the ocean`,
    );
    assert.ok(river.deltas && river.deltas.length >= 1, `River ${river.id} must end in a coastal delta`);
  }

  // Correction 3 & 4: North-South climate order & Far-SE isolation of Lacamatrias
  const borineya = atlas.settlements.find((s) => s.id === 'imperio_norte')!;
  const torres = atlas.settlements.find((s) => s.id === 'torres_sangrentas')!;
  const yavanna = atlas.settlements.find((s) => s.id === 'yavanna')!;
  const flores = atlas.settlements.find((s) => s.id === 'campo_flores_mortas')!;
  const drakta = atlas.settlements.find((s) => s.id === 'drakoria')!;
  const lacamatrias = atlas.settlements.find((s) => s.id === 'onibaba_lacamatrias')!;
  const onibaba = atlas.settlements.find((s) => s.id === 'sub_onibaba_valley')!;
  assert.ok(
    borineya.y < torres.y && torres.y < yavanna.y && yavanna.y < flores.y && flores.y < drakta.y,
    'Canonical North-to-South climate & warzone order must hold',
  );
  assert.ok(
    lacamatrias.x > onibaba.x + 120 && lacamatrias.y > onibaba.y + 50,
    'Lacamatrias must lie isolated on the remote far-SE peninsula beyond the Onibaba mountain barrier',
  );

  // Correction 5: Mar Negro has a visible destination coastline across the water & Book 4 sea route reaches it
  const southShore = sampleAtlasCell(atlas, 538, 574);
  assert.equal(southShore.isLand, true);
  assert.equal(southShore.realmName, 'Costa Meridional (Livro 4)');
  const book4Route = atlas.routes.find((r) => r.id === 'rota_mar_negro');
  assert.ok(book4Route, 'Book 4 Mar Negro ship route must exist');
  const arrival = book4Route.points[book4Route.points.length - 1];
  assert.ok(arrival.y >= 550, 'Book 4 sea route must land on the visible southern destination shore');
});

test('sampleAtlasCell classifies Sunacra (5.0), Mar Estrelado (-9999), Sunavesta (0.8), and Mar Negro', () => {
  const atlas = generateAenaraAtlas(26204);

  const sunacra = sampleAtlasCell(atlas, 480, 42);
  assert.equal(sunacra.isLand, true);
  assert.equal(sunacra.realmName, 'Continente Sunacra');
  assert.equal(sunacra.dangerScale, 5.0);

  const starSea = sampleAtlasCell(atlas, 810, 175);
  assert.equal(starSea.isLand, false);
  assert.equal(starSea.elevationMeters, -9999);
  assert.equal(starSea.dangerScale, 5.0);

  const sunavesta = sampleAtlasCell(atlas, 218, 338);
  assert.equal(sunavesta.isLand, true);
  assert.equal(sunavesta.realmName, 'Sunavesta');
  assert.equal(sunavesta.dangerScale, 0.8);

  const marNegro = sampleAtlasCell(atlas, 480, 515);
  assert.equal(marNegro.isLand, false);
  assert.equal(marNegro.realmName, 'Mar Negro');
});

test('measureAtlasDistance computes canonical km, Blocks, and travel days accurately', () => {
  const dist = measureAtlasDistance({ x: 200, y: 300 }, { x: 380, y: 300 });
  assert.equal(dist.km, 1000);
  assert.ok(dist.blocks > 2_000_000);
  assert.ok(dist.carriageDays >= 28 && dist.carriageDays <= 31);
  assert.ok(dist.summary.includes('1000 km'));
});

test('SVG path and style color helpers produce valid non-empty outputs', () => {
  const poly = fractalizePolygon(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
    2,
    8,
    42,
  );
  const closedPath = pointsToSmoothSvgPath(poly, true);
  const openPath = pointsToSmoothSvgPath(poly.slice(0, 4), false);

  assert.ok(closedPath.startsWith('M ') && closedPath.endsWith(' Z'));
  assert.ok(openPath.startsWith('M ') && !openPath.endsWith(' Z'));
  assert.ok(getDangerScaleFill(5.0).includes('rgba('));
  assert.ok(getStateBiomeFill('yavanna').includes('rgba('));
});
