import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHeightmapBrush,
  applySplatmapBrush,
  bakeOrganicWorldSplatmap,
  createTerrainGridData,
  resetHeightmapSculpt,
  sampleSculptedHeightDelta,
  setActiveTerrainGrid,
} from './terrainBuilder';

test('Heightmap sculpting raises hills, carves ravines, smooths/flattens, and updates live bilinear height queries', () => {
  const grid = createTerrainGridData(4800, 288);
  setActiveTerrainGrid(grid);

  const baseFn = () => 4.0;
  assert.equal(sampleSculptedHeightDelta(120, 140), 0);

  // Raise a hill at (120, 140)
  const boundsRaise = applyHeightmapBrush(grid, 120, 140, 'raise', 32, 1.5, baseFn);
  assert.ok(boundsRaise !== null);
  const raisedH = sampleSculptedHeightDelta(120, 140);
  assert.ok(raisedH > 1.2, `Expected hill raise > 1.2u, got ${raisedH}`);

  // Carve a ravine / depression at (-150, 200)
  const boundsLower = applyHeightmapBrush(grid, -150, 200, 'lower', 36, 1.6, baseFn);
  assert.ok(boundsLower !== null);
  const loweredH = sampleSculptedHeightDelta(-150, 200);
  assert.ok(loweredH < -1.2, `Expected ravine lower < -1.2u, got ${loweredH}`);

  // Flatten at (120, 140) toward 4.0 brings height delta smoothly back down
  applyHeightmapBrush(grid, 120, 140, 'flatten', 32, 1.2, baseFn, 4.0);
  const afterFlatten = sampleSculptedHeightDelta(120, 140);
  assert.ok(afterFlatten < raisedH, `Expected flatten to pull peak down: ${afterFlatten} < ${raisedH}`);

  // Reset restores exact 0 everywhere
  resetHeightmapSculpt(grid);
  assert.equal(sampleSculptedHeightDelta(120, 140), 0);
  assert.equal(sampleSculptedHeightDelta(-150, 200), 0);
  setActiveTerrainGrid(null);
});

test('4-Layer Splatmap brush paints normalized RGBA weights across Grass, Pine Needles, Rock, and Matte Mud/Dirt', () => {
  const grid = createTerrainGridData(4800, 288);

  // Paint pine needles at (0, 0)
  applySplatmapBrush(grid, 0, 0, 'pine_needles', 30, 0.9);
  const mid = 144 * grid.vertsPerSide + 144;
  const off = mid * 4;
  const sum =
    grid.splatRgba[off] +
    grid.splatRgba[off + 1] +
    grid.splatRgba[off + 2] +
    grid.splatRgba[off + 3];
  assert.equal(sum, 255, 'Expected splatmap RGBA weights to sum to exact 255');
  assert.ok(grid.splatRgba[off + 1] >= 200, `Expected strong pine needle weight G, got ${grid.splatRgba[off + 1]}`);

  // Paint rock & scree over same spot
  applySplatmapBrush(grid, 0, 0, 'rock', 30, 1.0);
  assert.ok(grid.splatRgba[off + 2] >= 240, `Expected strong rock weight B, got ${grid.splatRgba[off + 2]}`);
});

test('Organic splatmap baker auto-paints pine needles under trees and natural rock on steep slopes/barrancos', () => {
  const grid = createTerrainGridData(4800, 120);
  const trees = [{ x: 0, z: 0, height: 56 }];

  bakeOrganicWorldSplatmap(
    grid,
    trees,
    (x, _z) => ({
      // Continuous steep embankment ramp rising from x=360 to x=440
      rawY: x <= 360 ? 4.0 : x >= 440 ? 4.0 + 80 * 0.42 : 4.0 + (x - 360) * 0.42,
      waterDepth: 0,
      swampInfluence: 0,
      coastSandInfluence: 0,
      riverInfluence: 0,
      lakeInfluence: 0,
    }),
    () => 0,
  );

  // Under tree at (0, 0): strong pine needles (G) and darkened contact AO (< 0.9)
  const treeIdx = 60 * grid.vertsPerSide + 60;
  assert.ok(
    grid.splatRgba[treeIdx * 4 + 1] > grid.splatRgba[treeIdx * 4],
    'Expected pine needle litter (G) to dominate beneath dense tree canopy',
  );
  assert.ok(grid.aoFactor[treeIdx] < 0.9, `Expected tree contact AO < 0.9, got ${grid.aoFactor[treeIdx]}`);

  // Steep slope at x = 400 -> strong rock/scree channel (B)
  const slopeIx = Math.round(((400 + grid.halfSize) / grid.terrainSize) * grid.segments);
  const slopeIdx = 60 * grid.vertsPerSide + slopeIx;
  assert.ok(
    grid.splatRgba[slopeIdx * 4 + 2] > 100,
    `Expected steep slope auto-rock (B > 100), got ${grid.splatRgba[slopeIdx * 4 + 2]}`,
  );
});
