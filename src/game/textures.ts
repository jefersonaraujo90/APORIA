import * as THREE from 'three';

export interface ProceduralTexturePack {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneRoughness: THREE.CanvasTexture;
  cobbleAlbedo: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  grassGroundAlbedo: THREE.CanvasTexture;
  mossyEarthAlbedo: THREE.CanvasTexture;
  mossyEarthBump: THREE.CanvasTexture;
  mossyEarthRoughness: THREE.CanvasTexture;
  dirtTrailAlbedo: THREE.CanvasTexture;
  cliffRockAlbedo: THREE.CanvasTexture;
  cliffRockBump: THREE.CanvasTexture;
  pineNeedlesAlbedo: THREE.CanvasTexture;
  manorTimberAlbedo: THREE.CanvasTexture;
  manorWindowLit: THREE.CanvasTexture;
  manorWindowDim: THREE.CanvasTexture;
  runicCircle: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  customStoneAlbedo: THREE.CanvasTexture;
  customStoneBump: THREE.CanvasTexture;
  coastalSandAlbedo: THREE.CanvasTexture;
  coastalSandBump: THREE.CanvasTexture;
  splatGrassAlbedo: THREE.CanvasTexture;
  splatPineNeedlesAlbedo: THREE.CanvasTexture;
  splatRockScreeAlbedo: THREE.CanvasTexture;
  splatMudDirtAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Fast deterministic toroidal tileable value-noise grid (zero tiling seams!) */
function createPeriodicGrid(period: number, seed: number): Float32Array {
  const r = seededRand(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  return grid;
}

function samplePeriodic(grid: Float32Array, period: number, u: number, v: number): number {
  const x = ((u % 1) + 1) % 1 * period;
  const y = ((v % 1) + 1) % 1 * period;
  const x0 = Math.floor(x) % period;
  const y0 = Math.floor(y) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const v00 = grid[y0 * period + x0];
  const v10 = grid[y0 * period + x1];
  const v01 = grid[y1 * period + x0];
  const v11 = grid[y1 * period + x1];
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-resolution 1024x1024 multi-layer procedural PBR textures
 * (albedo + bumpMap + roughnessMap) with toroidal seamless noise — zero tiling artifacts,
 * zero plastic surfaces, zero external 404s.
 */
export function createProceduralTextures(maxAniso: number): ProceduralTexturePack {
  const rand = seededRand(83917);

  // =========================================================================
  // 1. 1024x1024 ORGANIC MOSSY ROCK, WET EARTH & FOREST FLOOR (Fiel à Imagem 6)
  //    Multi-octave toroidal fBm with Albedo + BumpMap + RoughnessMap
  // =========================================================================
  const G_SIZE = 1024;
  const [mossC, mossCtx] = makeCanvas(G_SIZE, G_SIZE);
  const [mossBC, mossBCtx] = makeCanvas(G_SIZE, G_SIZE);
  const [mossRC, mossRCtx] = makeCanvas(G_SIZE, G_SIZE);

  const mAlbImg = mossCtx.createImageData(G_SIZE, G_SIZE);
  const mBmpImg = mossBCtx.createImageData(G_SIZE, G_SIZE);
  const mRghImg = mossRCtx.createImageData(G_SIZE, G_SIZE);
  const mAlb = mAlbImg.data;
  const mBmp = mBmpImg.data;
  const mRgh = mRghImg.data;

  const g6 = createPeriodicGrid(6, 1011);
  const g14 = createPeriodicGrid(14, 2027);
  const g32 = createPeriodicGrid(32, 3037);
  const g72 = createPeriodicGrid(72, 4049);
  const gMoss = createPeriodicGrid(10, 5059);
  const gCrack = createPeriodicGrid(20, 6067);

  const invG = 1 / G_SIZE;
  for (let y = 0; y < G_SIZE; y++) {
    const v = y * invG;
    for (let x = 0; x < G_SIZE; x++) {
      const u = x * invG;
      const n1 = samplePeriodic(g6, 6, u, v);
      const n2 = samplePeriodic(g14, 14, u, v);
      const n3 = samplePeriodic(g32, 32, u, v);
      const n4 = samplePeriodic(g72, 72, u, v);

      // Multi-octave rock & earth relief
      const fbm = n1 * 0.45 + n2 * 0.28 + n3 * 0.17 + n4 * 0.1;

      // Craggy damp rock fracture seams (ridged noise)
      const cRaw = samplePeriodic(gCrack, 20, u + n2 * 0.08, v + n1 * 0.08);
      const ridge = 1.0 - Math.abs(cRaw * 2.0 - 1.0);
      const crackMask = ridge > 0.84 ? (ridge - 0.84) / 0.16 : 0.0;

      // Organic deep forest moss blanket (Image 6 olive-emerald patches over damp granite & dark loam)
      const mRaw = samplePeriodic(gMoss, 10, u + n3 * 0.06, v - n2 * 0.06) * 0.65 + n2 * 0.22 + n4 * 0.13;
      const mossMask = Math.max(0, Math.min(1, (mRaw - 0.42) * 3.1));

      // Wet dark earth & humus pockets
      const earthMask = Math.max(0, Math.min(1, (0.54 - fbm) * 2.9)) * (1 - mossMask * 0.65);

      // Rock base (cool damp slate/granite grey-brown)
      let r = 68 + fbm * 56 + (n4 - 0.5) * 24;
      let g = 66 + fbm * 54 + (n4 - 0.5) * 22;
      let b = 60 + fbm * 46 + (n4 - 0.5) * 20;

      // Blend rich dark forest earth/humus
      const er = 48 + n3 * 24 + n4 * 12;
      const eg = 39 + n3 * 20 + n4 * 10;
      const eb = 27 + n3 * 13 + n4 * 8;
      r = r * (1 - earthMask) + er * earthMask;
      g = g * (1 - earthMask) + eg * earthMask;
      b = b * (1 - earthMask) + eb * earthMask;

      // Blend deep velvet forest moss (Image 6 dark olive-moss tones)
      const mr = 38 + n3 * 26 + n4 * 18;
      const mg = 54 + n2 * 30 + n4 * 22;
      const mb = 22 + n3 * 14 + n4 * 10;
      r = r * (1 - mossMask) + mr * mossMask;
      g = g * (1 - mossMask) + mg * mossMask;
      b = b * (1 - mossMask) + mb * mossMask;

      // Darken damp crevices
      const dampDim = 1.0 - crackMask * 0.48;
      r *= dampDim;
      g *= dampDim;
      b *= dampDim;

      const idx = (y * G_SIZE + x) * 4;
      mAlb[idx] = clampByte(r);
      mAlb[idx + 1] = clampByte(g);
      mAlb[idx + 2] = clampByte(b);
      mAlb[idx + 3] = 255;

      // Bump height: rocky peaks bright, crevices dark, moss slightly velvety raised
      const bumpH = Math.max(
        0,
        Math.min(1, fbm * 0.72 + n4 * 0.24 + mossMask * 0.12 - crackMask * 0.52),
      );
      const bv = clampByte(bumpH * 255);
      mBmp[idx] = bv;
      mBmp[idx + 1] = bv;
      mBmp[idx + 2] = bv;
      mBmp[idx + 3] = 255;

      // Roughness: damp rock & wet crevices slightly shinier (0.58–0.74), moss & dry soil very matte (0.88–0.98)
      const rghVal = Math.max(
        0.48,
        Math.min(0.98, 0.78 - crackMask * 0.28 + mossMask * 0.18 + earthMask * 0.1 + (n4 - 0.5) * 0.08),
      );
      const rv = clampByte(rghVal * 255);
      mRgh[idx] = rv;
      mRgh[idx + 1] = rv;
      mRgh[idx + 2] = rv;
      mRgh[idx + 3] = 255;
    }
  }
  mossCtx.putImageData(mAlbImg, 0, 0);
  mossBCtx.putImageData(mBmpImg, 0, 0);
  mossRCtx.putImageData(mRghImg, 0, 0);

  // Subtle organic pebbles, twigs & pine needles painted on top of the 1024x1024 forest floor
  for (let i = 0; i < 3600; i++) {
    const px = rand() * G_SIZE;
    const py = rand() * G_SIZE;
    const rad = 1.0 + rand() * 3.2;
    const bright = rand() > 0.55;
    mossCtx.fillStyle = bright ? 'rgba(118,114,102,0.22)' : 'rgba(22,26,18,0.28)';
    mossCtx.beginPath();
    mossCtx.arc(px, py, rad, 0, Math.PI * 2);
    mossCtx.fill();
    mossBCtx.fillStyle = bright ? 'rgba(235,235,235,0.22)' : 'rgba(30,30,30,0.25)';
    mossBCtx.beginPath();
    mossBCtx.arc(px, py, rad, 0, Math.PI * 2);
    mossBCtx.fill();
  }

  // =========================================================================
  // 2. 512x512 PACKED DIRT & GRAVEL FOREST TRAIL (Sinuous Trail to Manor)
  // =========================================================================
  const [dirtC, dirtCtx] = makeCanvas(512, 512);
  const dImg = dirtCtx.createImageData(512, 512);
  const dData = dImg.data;
  const dg1 = createPeriodicGrid(8, 7103);
  const dg2 = createPeriodicGrid(24, 7207);
  const dg3 = createPeriodicGrid(64, 7309);
  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const n =
        samplePeriodic(dg1, 8, u, v) * 0.45 +
        samplePeriodic(dg2, 24, u, v) * 0.35 +
        samplePeriodic(dg3, 64, u, v) * 0.2;
      const grit = samplePeriodic(dg3, 64, u * 1.5, v * 1.5);
      const idx = (y * 512 + x) * 4;
      dData[idx] = clampByte(78 + n * 48 + (grit - 0.5) * 28);
      dData[idx + 1] = clampByte(66 + n * 40 + (grit - 0.5) * 22);
      dData[idx + 2] = clampByte(50 + n * 30 + (grit - 0.5) * 18);
      dData[idx + 3] = 255;
    }
  }
  dirtCtx.putImageData(dImg, 0, 0);

  // =========================================================================
  // 3. 1024x1024 AGED MOSSY STONE MASONRY (Castle Walls, Ruins & Broken Walls)
  //    Albedo + BumpMap + RoughnessMap
  // =========================================================================
  const S_SIZE = 1024;
  const [stoneC, sCtx] = makeCanvas(S_SIZE, S_SIZE);
  const [stoneBC, sbCtx] = makeCanvas(S_SIZE, S_SIZE);
  const [stoneRC, srCtx] = makeCanvas(S_SIZE, S_SIZE);

  sCtx.fillStyle = '#1d231f';
  sCtx.fillRect(0, 0, S_SIZE, S_SIZE);
  sbCtx.fillStyle = '#1e1e1e';
  sbCtx.fillRect(0, 0, S_SIZE, S_SIZE);
  srCtx.fillStyle = '#ebebeb';
  srCtx.fillRect(0, 0, S_SIZE, S_SIZE);

  const rows = 12;
  const rowH = S_SIZE / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4 + (r % 2);
    const offset = (r % 2) * 86;
    const blockW = S_SIZE / cols;
    for (let c = -1; c <= cols; c++) {
      const bx = c * blockW + offset;
      const by = r * rowH;
      const shade = Math.floor(rand() * 32);
      const mossTint = rand() > 0.48 ? Math.floor(rand() * 18) : 0;
      const cr = 70 + shade - Math.floor(mossTint * 0.45);
      const cg = 76 + shade + mossTint;
      const cb = 71 + shade - Math.floor(mossTint * 0.35);

      sCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      sCtx.fillRect(bx + 5, by + 5, blockW - 10, rowH - 10);

      // Chisel bevel & undercut
      sCtx.fillStyle = 'rgba(186,198,188,0.16)';
      sCtx.fillRect(bx + 5, by + 5, blockW - 10, 6);
      sCtx.fillStyle = 'rgba(10,14,12,0.38)';
      sCtx.fillRect(bx + 5, by + rowH - 11, blockW - 10, 6);

      const bVal = 148 + Math.floor(rand() * 68);
      sbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      sbCtx.fillRect(bx + 6, by + 6, blockW - 12, rowH - 12);

      const rVal = 185 + Math.floor(rand() * 52);
      srCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      srCtx.fillRect(bx + 6, by + 6, blockW - 12, rowH - 12);
    }
  }

  // Micro grain, damp streaks & moss blotches across 1024x1024 stone
  for (let i = 0; i < 12000; i++) {
    const x = rand() * S_SIZE;
    const y = rand() * S_SIZE;
    const a = rand() * 0.16;
    sCtx.fillStyle = rand() > 0.45 ? `rgba(18,24,20,${a})` : `rgba(148,158,144,${a * 0.8})`;
    sCtx.fillRect(x, y, 2 + rand() * 5, 2 + rand() * 6);
    sbCtx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a * 0.7})` : `rgba(0,0,0,${a * 0.85})`;
    sbCtx.fillRect(x, y, 3, 3);
  }
  for (let i = 0; i < 95; i++) {
    const mx = rand() * S_SIZE;
    const my = rand() * S_SIZE;
    const mr = 24 + rand() * 64;
    const grad = sCtx.createRadialGradient(mx, my, 4, mx, my, mr);
    grad.addColorStop(0, 'rgba(34,54,30,0.46)');
    grad.addColorStop(1, 'rgba(34,54,30,0)');
    sCtx.fillStyle = grad;
    sCtx.beginPath();
    sCtx.arc(mx, my, mr, 0, Math.PI * 2);
    sCtx.fill();

    // Moss patches are rougher than wet bare granite
    srCtx.fillStyle = 'rgba(245,245,245,0.35)';
    srCtx.beginPath();
    srCtx.arc(mx, my, mr * 0.85, 0, Math.PI * 2);
    srCtx.fill();
  }

  // =========================================================================
  // 4. 1024x1024 ROUGH VERTICAL TREE BARK (Trunks, Branches & Colossal Dead Tree)
  //    Albedo + BumpMap + RoughnessMap
  // =========================================================================
  const W_SIZE = 1024;
  const [woodC, wCtx] = makeCanvas(W_SIZE, W_SIZE);
  const [woodBC, wbCtx] = makeCanvas(W_SIZE, W_SIZE);
  const [woodRC, wrCtx] = makeCanvas(W_SIZE, W_SIZE);

  wCtx.fillStyle = '#251f1a';
  wCtx.fillRect(0, 0, W_SIZE, W_SIZE);
  wbCtx.fillStyle = '#555555';
  wbCtx.fillRect(0, 0, W_SIZE, W_SIZE);
  wrCtx.fillStyle = '#e0e0e0';
  wrCtx.fillRect(0, 0, W_SIZE, W_SIZE);

  // Vertical gnarled bark ridges
  for (let i = 0; i < 680; i++) {
    const x = rand() * W_SIZE;
    const w = 2 + rand() * 9;
    const tone = Math.floor(rand() * 28);
    wCtx.fillStyle = `rgb(${32 + tone},${27 + Math.floor(tone * 0.92)},${22 + Math.floor(tone * 0.78)})`;
    wCtx.fillRect(x, 0, w, W_SIZE);
    const bv = 64 + Math.floor(rand() * 165);
    wbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    wbCtx.fillRect(x, 0, w, W_SIZE);
    const rv = 195 + Math.floor(rand() * 55);
    wrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    wrCtx.fillRect(x, 0, w, W_SIZE);
  }
  // Deep vertical bark fissures & dark cracks
  for (let i = 0; i < 1800; i++) {
    const x = rand() * W_SIZE;
    const y = rand() * W_SIZE;
    const fh = 24 + rand() * 68;
    const fw = 1.5 + rand() * 4;
    wCtx.fillStyle = 'rgba(11,9,7,0.52)';
    wCtx.fillRect(x, y, fw, fh);
    wbCtx.fillStyle = 'rgba(12,12,12,0.72)';
    wbCtx.fillRect(x, y, fw + 1, fh);
    wrCtx.fillStyle = 'rgba(145,145,145,0.45)';
    wrCtx.fillRect(x, y, fw, fh);
  }
  // Subtle damp green-grey bark moss/lichen near trunk grooves
  for (let i = 0; i < 120; i++) {
    const lx = rand() * W_SIZE;
    const ly = rand() * W_SIZE;
    const lr = 12 + rand() * 34;
    const grad = wCtx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    grad.addColorStop(0, 'rgba(42,58,36,0.34)');
    grad.addColorStop(1, 'rgba(42,58,36,0)');
    wCtx.fillStyle = grad;
    wCtx.beginPath();
    wCtx.arc(lx, ly, lr, 0, Math.PI * 2);
    wCtx.fill();
  }

  // =========================================================================
  // 5. 512x512 ANCIENT STONE PAVING / BRIDGE COBBLESTONE (Albedo + Bump + Roughness)
  // =========================================================================
  const [cobC, cCtx] = makeCanvas(512, 512);
  const [cobBC, cbCtx] = makeCanvas(512, 512);
  const [cobRC, crCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#1B211E';
  cCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#202020';
  cbCtx.fillRect(0, 0, 512, 512);
  crCtx.fillStyle = '#e8e8e8';
  crCtx.fillRect(0, 0, 512, 512);

  const slabRows = 8;
  const slabH = 512 / slabRows;
  for (let r = 0; r < slabRows; r++) {
    const cols = 4;
    const w = 512 / cols;
    const off = (r % 2) * (w * 0.48);
    for (let c = -1; c <= cols; c++) {
      const sx = c * w + off;
      const sy = r * slabH;
      const v = Math.floor(rand() * 26);
      cCtx.fillStyle = `rgb(${68 + v},${74 + v + (rand() > 0.6 ? 6 : 0)},${70 + v})`;
      cCtx.fillRect(sx + 4, sy + 4, w - 8, slabH - 8);
      cCtx.fillStyle = 'rgba(185,196,188,0.16)';
      cCtx.fillRect(sx + 5, sy + 5, w - 10, 5);
      cCtx.fillStyle = 'rgba(10,14,12,0.36)';
      cCtx.fillRect(sx + 5, sy + slabH - 9, w - 10, 4);

      const bv = 165 + Math.floor(rand() * 55);
      cbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      cbCtx.fillRect(sx + 5, sy + 5, w - 10, slabH - 10);

      const rv = 165 + Math.floor(rand() * 65);
      crCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      crCtx.fillRect(sx + 5, sy + 5, w - 10, slabH - 10);
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    cCtx.fillStyle = rand() > 0.45 ? 'rgba(24,34,26,0.16)' : 'rgba(155,165,156,0.12)';
    cCtx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }

  // =========================================================================
  // 6. SECONDARY PROCEDURAL PACKS (Grass, Cliff Rock, Pine Needles, Manor, Runic, Contact Shadow)
  // =========================================================================
  const [grassC, gCtx] = makeCanvas(512, 512);
  gCtx.drawImage(mossC, 0, 0, 512, 512);

  const [rockC, rCtx] = makeCanvas(512, 512);
  const [rockBC, rbCtx] = makeCanvas(512, 512);
  rCtx.drawImage(mossC, 0, 0, 512, 512);
  rbCtx.drawImage(mossBC, 0, 0, 512, 512);

  // Dark Conifer Pine Needle Foliage
  const [pineC, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#152419';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 8 + rand() * 14;
    const ang = Math.PI * 0.5 + (rand() - 0.5) * 1.1;
    const shade = rand();
    pCtx.strokeStyle = shade < 0.38 ? '#0B170F' : shade < 0.74 ? '#1B3120' : '#2C462F';
    pCtx.lineWidth = 1.6;
    pCtx.beginPath();
    pCtx.moveTo(x, y);
    pCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    pCtx.stroke();
  }

  // Golden Occult Runic Circle Texture (512x512 Transparent CanvasTexture for Escudo ENE)
  const [runeC, ruCtx] = makeCanvas(512, 512);
  ruCtx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  const aura = ruCtx.createRadialGradient(cx, cy, 24, cx, cy, 246);
  aura.addColorStop(0, 'rgba(255, 224, 130, 0.24)');
  aura.addColorStop(0.55, 'rgba(240, 178, 62, 0.14)');
  aura.addColorStop(0.86, 'rgba(255, 196, 70, 0.22)');
  aura.addColorStop(1, 'rgba(255, 170, 30, 0.0)');
  ruCtx.fillStyle = aura;
  ruCtx.fillRect(0, 0, 512, 512);

  ruCtx.strokeStyle = '#FFE28A';
  ruCtx.shadowColor = '#FFAE2B';
  ruCtx.shadowBlur = 10;

  const ringRadii = [242, 232, 198, 190, 134, 92, 42];
  const ringWidths = [3.5, 1.8, 2.8, 1.5, 2.2, 1.8, 2.0];
  for (let i = 0; i < ringRadii.length; i++) {
    ruCtx.lineWidth = ringWidths[i];
    ruCtx.beginPath();
    ruCtx.arc(cx, cy, ringRadii[i], 0, Math.PI * 2);
    ruCtx.stroke();
  }

  const drawPolygon = (radius: number, sides: number, rot: number, lw: number) => {
    ruCtx.lineWidth = lw;
    ruCtx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) ruCtx.moveTo(px, py);
      else ruCtx.lineTo(px, py);
    }
    ruCtx.closePath();
    ruCtx.stroke();
  };
  drawPolygon(190, 6, 0, 2.2);
  drawPolygon(190, 3, -Math.PI / 2, 2.8);
  drawPolygon(190, 3, Math.PI / 2, 2.8);
  drawPolygon(134, 6, Math.PI / 6, 1.8);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const nx = cx + Math.cos(a) * 190;
    const ny = cy + Math.sin(a) * 190;
    ruCtx.lineWidth = 2.0;
    ruCtx.beginPath();
    ruCtx.arc(nx, ny, 14, 0, Math.PI * 2);
    ruCtx.stroke();
    ruCtx.fillStyle = '#FFF2C2';
    ruCtx.beginPath();
    ruCtx.arc(nx, ny, 4, 0, Math.PI * 2);
    ruCtx.fill();
  }

  ruCtx.lineWidth = 2.1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ruCtx.save();
    ruCtx.translate(cx + Math.cos(a) * 215, cy + Math.sin(a) * 215);
    ruCtx.rotate(a + Math.PI / 2);
    ruCtx.beginPath();
    ruCtx.moveTo(0, -10);
    ruCtx.lineTo(0, 10);
    if (i % 3 === 0) {
      ruCtx.moveTo(-6, -5);
      ruCtx.lineTo(0, -10);
      ruCtx.lineTo(6, -2);
      ruCtx.moveTo(-5, 4);
      ruCtx.lineTo(5, 4);
    } else if (i % 3 === 1) {
      ruCtx.moveTo(-6, -7);
      ruCtx.lineTo(6, 5);
      ruCtx.moveTo(6, -7);
      ruCtx.lineTo(0, 0);
    } else {
      ruCtx.moveTo(-5, -8);
      ruCtx.lineTo(5, -8);
      ruCtx.lineTo(-5, 8);
      ruCtx.lineTo(5, 8);
    }
    ruCtx.stroke();
    ruCtx.restore();
  }

  ruCtx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ruCtx.beginPath();
    ruCtx.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
    ruCtx.lineTo(cx + Math.cos(a) * 134, cy + Math.sin(a) * 134);
    ruCtx.stroke();
  }

  // Soft Contact Shadow Blob Texture (under feet, trees & boulders)
  const [shadC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(3, 5, 8, 0.82)');
  shGrad.addColorStop(0.52, 'rgba(3, 5, 8, 0.38)');
  shGrad.addColorStop(1, 'rgba(3, 5, 8, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);

  // Dark Weathered Gothic Manor Timber Planks (512x512)
  const [timberC, tCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#1b1510';
  tCtx.fillRect(0, 0, 512, 512);
  const plankRows = 10;
  const plankH = 512 / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const py = r * plankH;
    const tone = Math.floor(rand() * 18);
    tCtx.fillStyle = `rgb(${36 + tone},${27 + Math.floor(tone * 0.85)},${20 + Math.floor(tone * 0.65)})`;
    tCtx.fillRect(0, py + 3, 512, plankH - 6);
    tCtx.fillStyle = 'rgba(7,5,4,0.72)';
    tCtx.fillRect(0, py, 512, 3);
    tCtx.fillStyle = 'rgba(110,88,68,0.14)';
    tCtx.fillRect(0, py + 4, 512, 2);
    for (let g = 0; g < 48; g++) {
      tCtx.fillStyle = rand() > 0.5 ? 'rgba(10,8,6,0.38)' : 'rgba(86,66,48,0.18)';
      tCtx.fillRect(rand() * 512, py + 4 + rand() * (plankH - 8), 24 + rand() * 88, 2);
    }
  }

  // Warm Candlelit Mullioned Manor Windows (Lit & Dim variants matching Image 4)
  const buildWindowCanvas = (lit: boolean): HTMLCanvasElement => {
    const [wc, ctx] = makeCanvas(128, 192);
    if (lit) {
      const grad = ctx.createRadialGradient(64, 108, 8, 64, 96, 108);
      grad.addColorStop(0, '#fff4cc');
      grad.addColorStop(0.32, '#f5b456');
      grad.addColorStop(0.72, '#9e531d');
      grad.addColorStop(1, '#2b1307');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 192);
      ctx.fillStyle = 'rgba(255, 224, 150, 0.24)';
      ctx.fillRect(26, 24, 76, 144);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, 192);
      grad.addColorStop(0, '#0e1116');
      grad.addColorStop(0.55, '#17171c');
      grad.addColorStop(1, '#090b0f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 192);
      ctx.fillStyle = 'rgba(130, 145, 165, 0.07)';
      ctx.fillRect(14, 16, 44, 70);
    }
    ctx.strokeStyle = '#15100b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 182);
    ctx.lineWidth = 5;
    for (const x of [44, 84]) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x, 186);
      ctx.stroke();
    }
    for (const y of [52, 98, 144]) {
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(122, y);
      ctx.stroke();
    }
    return wc;
  };
  const winLitC = buildWindowCanvas(true);
  const winDimC = buildWindowCanvas(false);

  // Finalize all PBR maps with proper ColorSpace & Anisotropy
  const stoneAlbedo = finalizeTexture(stoneC, 2.5, 2.5, true, maxAniso);
  const stoneBump = finalizeTexture(stoneBC, 2.5, 2.5, false, maxAniso);
  const stoneRoughness = finalizeTexture(stoneRC, 2.5, 2.5, false, maxAniso);

  const cobbleAlbedo = finalizeTexture(cobC, 3.0, 6.0, true, maxAniso);
  const cobbleBump = finalizeTexture(cobBC, 3.0, 6.0, false, maxAniso);
  const cobbleRoughness = finalizeTexture(cobRC, 3.0, 6.0, false, maxAniso);

  const woodAlbedo = finalizeTexture(woodC, 2, 4, true, maxAniso);
  const woodBump = finalizeTexture(woodBC, 2, 4, false, maxAniso);
  const woodRoughness = finalizeTexture(woodRC, 2, 4, false, maxAniso);

  const mossyEarthAlbedo = finalizeTexture(mossC, 54, 54, true, maxAniso);
  const mossyEarthBump = finalizeTexture(mossBC, 54, 54, false, maxAniso);
  const mossyEarthRoughness = finalizeTexture(mossRC, 54, 54, false, maxAniso);

  const dirtTrailAlbedo = finalizeTexture(dirtC, 54, 54, true, maxAniso);
  const grassGroundAlbedo = finalizeTexture(grassC, 54, 54, true, maxAniso);
  const cliffRockAlbedo = finalizeTexture(rockC, 2, 2, true, maxAniso);
  const cliffRockBump = finalizeTexture(rockBC, 2, 2, false, maxAniso);
  const pineNeedlesAlbedo = finalizeTexture(pineC, 2, 2, true, maxAniso);
  const manorTimberAlbedo = finalizeTexture(timberC, 3, 2, true, maxAniso);

  const manorWindowLit = new THREE.CanvasTexture(winLitC);
  manorWindowLit.colorSpace = THREE.SRGBColorSpace;
  manorWindowLit.anisotropy = Math.min(8, maxAniso);
  manorWindowLit.needsUpdate = true;

  const manorWindowDim = new THREE.CanvasTexture(winDimC);
  manorWindowDim.colorSpace = THREE.SRGBColorSpace;
  manorWindowDim.anisotropy = Math.min(8, maxAniso);
  manorWindowDim.needsUpdate = true;

  const runicCircle = new THREE.CanvasTexture(runeC);
  runicCircle.colorSpace = THREE.SRGBColorSpace;
  runicCircle.anisotropy = Math.min(8, maxAniso);
  runicCircle.needsUpdate = true;

  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // =========================================================================
  // 10. USER REFERENCE TEXTURES (IMAGE 3: DARK STONE MASONRY & IMAGE 4: BEACH SAND)
  //     Immediate seamless procedural fallbacks upgraded live when images load,
  //     with watermark crop (Image 3), seamless mirror/cross-blend, dark-fantasy
  //     color grading, and real luminance-derived bump maps!
  // =========================================================================
  const CUSTOM_TEX_SIZE = 512;
  const [customStoneC, customStoneCtx] = makeCanvas(CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  const [customStoneBC, customStoneBCtx] = makeCanvas(CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  const [coastalSandC, coastalSandCtx] = makeCanvas(CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  const [coastalSandBC, coastalSandBCtx] = makeCanvas(CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);

  // Instant fallback fill (frame 1 is already rich before async image decode resolves)
  customStoneCtx.drawImage(stoneC, 0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  customStoneCtx.fillStyle = 'rgba(10, 14, 12, 0.36)';
  customStoneCtx.fillRect(0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  customStoneBCtx.drawImage(stoneBC, 0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);

  const sandGrad = coastalSandCtx.createLinearGradient(0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  sandGrad.addColorStop(0, '#a88c65');
  sandGrad.addColorStop(0.5, '#967954');
  sandGrad.addColorStop(1, '#a48760');
  coastalSandCtx.fillStyle = sandGrad;
  coastalSandCtx.fillRect(0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);
  coastalSandBCtx.fillStyle = '#808080';
  coastalSandBCtx.fillRect(0, 0, CUSTOM_TEX_SIZE, CUSTOM_TEX_SIZE);

  const customStoneAlbedo = finalizeTexture(customStoneC, 2.0, 2.0, true, maxAniso);
  const customStoneBump = finalizeTexture(customStoneBC, 2.0, 2.0, false, maxAniso);
  const coastalSandAlbedo = finalizeTexture(coastalSandC, 1.0, 1.0, true, maxAniso);
  const coastalSandBump = finalizeTexture(coastalSandBC, 1.0, 1.0, false, maxAniso);

  const buildProcessedPhotoTexture = (
    srcUrl: string,
    albCanvas: HTMLCanvasElement,
    bmpCanvas: HTMLCanvasElement,
    albTex: THREE.CanvasTexture,
    bmpTex: THREE.CanvasTexture,
    opts: {
      cropBottomFrac: number;
      cropSideFrac: number;
      squareCrop: boolean;
      rMult: number;
      gMult: number;
      bMult: number;
      contrast: number;
      bumpContrast: number;
      seamBlendPx: number;
    },
  ) => {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        if (iw < 16 || ih < 16) return;

        let sx = Math.floor(iw * opts.cropSideFrac);
        let sy = Math.floor(ih * opts.cropSideFrac);
        let sw = Math.floor(iw * (1 - opts.cropSideFrac * 2));
        let sh = Math.floor(ih * (1 - opts.cropSideFrac - opts.cropBottomFrac));

        if (opts.squareCrop) {
          const sq = Math.min(sw, sh);
          sx += Math.floor((sw - sq) * 0.5);
          sy += Math.floor((sh - sq) * 0.5);
          sw = sq;
          sh = sq;
        }

        const size = albCanvas.width;
        const [rawC, rawCtx] = makeCanvas(size, size);
        rawCtx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
        const rawData = rawCtx.getImageData(0, 0, size, size).data;

        const albCtx = albCanvas.getContext('2d');
        const bmpCtx = bmpCanvas.getContext('2d');
        if (!albCtx || !bmpCtx) return;

        const outAlb = albCtx.createImageData(size, size);
        const outBmp = bmpCtx.createImageData(size, size);
        const aBuf = outAlb.data;
        const bBuf = outBmp.data;
        const blend = opts.seamBlendPx;

        // Toroidal cross-fade along borders (eliminates tile seams completely) + dark-fantasy grading + luminance bump
        for (let y = 0; y < size; y++) {
          const wy =
            y < blend ? y / blend : y >= size - blend ? (size - 1 - y) / blend : 1.0;
          const syWrap = (y + (size >> 1)) % size;

          for (let x = 0; x < size; x++) {
            const wx =
              x < blend ? x / blend : x >= size - blend ? (size - 1 - x) / blend : 1.0;
            const sxWrap = (x + (size >> 1)) % size;

            const idx = (y * size + x) * 4;
            const idxW = (syWrap * size + sxWrap) * 4;
            const keep = Math.min(wx, wy);
            const t = keep * keep * (3 - 2 * keep);

            let r = rawData[idx] * t + rawData[idxW] * (1 - t);
            let g = rawData[idx + 1] * t + rawData[idxW + 1] * (1 - t);
            let b = rawData[idx + 2] * t + rawData[idxW + 2] * (1 - t);

            // Contrast & dark-fantasy color grading
            r = ((r - 128) * opts.contrast + 128) * opts.rMult;
            g = ((g - 128) * opts.contrast + 128) * opts.gMult;
            b = ((b - 128) * opts.contrast + 128) * opts.bMult;

            const cr = clampByte(r);
            const cg = clampByte(g);
            const cb = clampByte(b);

            aBuf[idx] = cr;
            aBuf[idx + 1] = cg;
            aBuf[idx + 2] = cb;
            aBuf[idx + 3] = 255;

            const lum = (rawData[idx] * 0.3 + rawData[idx + 1] * 0.59 + rawData[idx + 2] * 0.11) * t +
              (rawData[idxW] * 0.3 + rawData[idxW + 1] * 0.59 + rawData[idxW + 2] * 0.11) * (1 - t);
            const bv = clampByte((lum - 118) * opts.bumpContrast + 128);
            bBuf[idx] = bv;
            bBuf[idx + 1] = bv;
            bBuf[idx + 2] = bv;
            bBuf[idx + 3] = 255;
          }
        }

        albCtx.putImageData(outAlb, 0, 0);
        bmpCtx.putImageData(outBmp, 0, 0);
        albTex.needsUpdate = true;
        bmpTex.needsUpdate = true;
      } catch {
        // Keep clean procedural fallback on decode error
      }
    };
    img.src = srcUrl;
  };

  // Image 3: Dark irregular dry-stone masonry (crop bottom 9% to cleanly remove bottom-right watermark)
  buildProcessedPhotoTexture(
    '/assets/aistudio/f27ef1037096690dd3507b14155085b1_9a834dcb.jpg',
    customStoneC,
    customStoneBC,
    customStoneAlbedo,
    customStoneBump,
    {
      cropBottomFrac: 0.09,
      cropSideFrac: 0.02,
      squareCrop: true,
      rMult: 0.86,
      gMult: 0.88,
      bMult: 0.84,
      contrast: 1.14,
      bumpContrast: 1.65,
      seamBlendPx: 44,
    },
  );

  // Image 4: Natural rippled coastal beach sand (slightly darkened warm golden-ochre for dark-fantasy daylight)
  buildProcessedPhotoTexture(
    '/assets/aistudio/2d8972b471e492a5ec32076c504cf32d_43346eeb.jpg',
    coastalSandC,
    coastalSandBC,
    coastalSandAlbedo,
    coastalSandBump,
    {
      cropBottomFrac: 0.02,
      cropSideFrac: 0.02,
      squareCrop: true,
      rMult: 0.78,
      gMult: 0.74,
      bMult: 0.65,
      contrast: 1.12,
      bumpContrast: 1.45,
      seamBlendPx: 56,
    },
  );

  // =========================================================================
  // 11. 4-LAYER ORGANIC SPLATMAP TERRAIN TEXTURES (ZERO PLASTIC / ZERO ALUMINUM FOIL!)
  //     1) Grama Rasteira/Seca   2) Agulhas de Pinheiro & Folhas Secas
  //     3) Rocha/Pedrisco Natural (tamanhos variados)  4) Terra Batida / Lama Orgânica
  // =========================================================================
  const SP_SIZE = 512;
  const spRand = seededRand(49271);
  const drawWrapped = (
    ctx: CanvasRenderingContext2D,
    fn: (ox: number, oy: number) => void,
  ) => {
    for (const ox of [-SP_SIZE, 0, SP_SIZE]) {
      for (const oy of [-SP_SIZE, 0, SP_SIZE]) {
        fn(ox, oy);
      }
    }
  };

  // --- Layer R: Grama Rasteira / Seca (Base) ---
  const [spGrassC, spGrassCtx] = makeCanvas(SP_SIZE, SP_SIZE);
  const spGrassImg = spGrassCtx.createImageData(SP_SIZE, SP_SIZE);
  const spg6 = createPeriodicGrid(6, 5101);
  const spg16 = createPeriodicGrid(16, 5107);
  const spg36 = createPeriodicGrid(36, 5113);
  for (let y = 0; y < SP_SIZE; y++) {
    const v = y / SP_SIZE;
    for (let x = 0; x < SP_SIZE; x++) {
      const u = x / SP_SIZE;
      const n1 = samplePeriodic(spg6, 6, u, v);
      const n2 = samplePeriodic(spg16, 16, u, v);
      const n3 = samplePeriodic(spg36, 36, u, v);
      const dryMask = Math.max(0, Math.min(1, (n1 - 0.42) * 2.2));
      const idx = (y * SP_SIZE + x) * 4;
      // Rich dark-fantasy meadow olive-green mixed with dry golden-straw patches & dark earth humus
      const r = (54 + n2 * 30 + n3 * 16) * (1 - dryMask * 0.15) + dryMask * 38;
      const g = (72 + n2 * 34 + n3 * 18) * (1 - dryMask * 0.18) + dryMask * 26;
      const b = (36 + n2 * 16 + n3 * 10) * (1 - dryMask * 0.25) + dryMask * 10;
      spGrassImg.data[idx] = clampByte(r);
      spGrassImg.data[idx + 1] = clampByte(g);
      spGrassImg.data[idx + 2] = clampByte(b);
      spGrassImg.data[idx + 3] = 255;
    }
  }
  spGrassCtx.putImageData(spGrassImg, 0, 0);
  // Scatter crisp short dry/olive grass blades & dark soil tufts (toroidal wrapped)
  for (let i = 0; i < 4200; i++) {
    const bx = spRand() * SP_SIZE;
    const by = spRand() * SP_SIZE;
    const len = 4 + spRand() * 9;
    const ang = spRand() * Math.PI * 2;
    const isDry = spRand() < 0.34;
    spGrassCtx.strokeStyle = isDry
      ? `rgba(${132 + Math.floor(spRand() * 34)}, ${118 + Math.floor(spRand() * 26)}, ${64 + Math.floor(spRand() * 18)}, ${0.42 + spRand() * 0.32})`
      : `rgba(${46 + Math.floor(spRand() * 36)}, ${76 + Math.floor(spRand() * 42)}, ${30 + Math.floor(spRand() * 20)}, ${0.45 + spRand() * 0.35})`;
    spGrassCtx.lineWidth = 0.8 + spRand() * 1.1;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(spGrassCtx, (ox, oy) => {
      if (bx + ox < -14 || bx + ox > SP_SIZE + 14 || by + oy < -14 || by + oy > SP_SIZE + 14) return;
      spGrassCtx.beginPath();
      spGrassCtx.moveTo(bx + ox, by + oy);
      spGrassCtx.lineTo(bx + ox + dx, by + oy + dy);
      spGrassCtx.stroke();
    });
  }

  // --- Layer G: Agulhas de Pinheiro Secas & Folhas (Under Trees & Forest Floor) ---
  const [spPineC, spPineCtx] = makeCanvas(SP_SIZE, SP_SIZE);
  const spPineImg = spPineCtx.createImageData(SP_SIZE, SP_SIZE);
  const spp6 = createPeriodicGrid(6, 6203);
  const spp18 = createPeriodicGrid(18, 6211);
  for (let y = 0; y < SP_SIZE; y++) {
    const v = y / SP_SIZE;
    for (let x = 0; x < SP_SIZE; x++) {
      const u = x / SP_SIZE;
      const n1 = samplePeriodic(spp6, 6, u, v);
      const n2 = samplePeriodic(spp18, 18, u, v);
      const idx = (y * SP_SIZE + x) * 4;
      // Warm dark forest humus base (deep umber + russet soil)
      spPineImg.data[idx] = clampByte(56 + n1 * 28 + n2 * 18);
      spPineImg.data[idx + 1] = clampByte(40 + n1 * 20 + n2 * 12);
      spPineImg.data[idx + 2] = clampByte(24 + n1 * 12 + n2 * 8);
      spPineImg.data[idx + 3] = 255;
    }
  }
  spPineCtx.putImageData(spPineImg, 0, 0);
  // Dense criss-crossing fallen pine needles & russet autumn leaf litter
  for (let i = 0; i < 6200; i++) {
    const nx = spRand() * SP_SIZE;
    const ny = spRand() * SP_SIZE;
    const len = 5 + spRand() * 11;
    const ang = spRand() * Math.PI * 2;
    const tone = spRand();
    spPineCtx.strokeStyle =
      tone < 0.55
        ? `rgba(${128 + Math.floor(spRand() * 44)}, ${78 + Math.floor(spRand() * 28)}, ${38 + Math.floor(spRand() * 18)}, ${0.52 + spRand() * 0.34})`
        : tone < 0.85
          ? `rgba(${96 + Math.floor(spRand() * 32)}, ${56 + Math.floor(spRand() * 22)}, ${28 + Math.floor(spRand() * 14)}, ${0.55 + spRand() * 0.3})`
          : `rgba(${156 + Math.floor(spRand() * 30)}, ${114 + Math.floor(spRand() * 24)}, ${52 + Math.floor(spRand() * 18)}, ${0.46 + spRand() * 0.28})`;
    spPineCtx.lineWidth = 0.7 + spRand() * 0.9;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(spPineCtx, (ox, oy) => {
      if (nx + ox < -15 || nx + ox > SP_SIZE + 15 || ny + oy < -15 || ny + oy > SP_SIZE + 15) return;
      spPineCtx.beginPath();
      spPineCtx.moveTo(nx + ox, ny + oy);
      spPineCtx.lineTo(nx + ox + dx, ny + oy + dy);
      spPineCtx.stroke();
    });
  }
  // Scattered dry fallen oval leaves & small mossy twigs
  for (let i = 0; i < 420; i++) {
    const lx = spRand() * SP_SIZE;
    const ly = spRand() * SP_SIZE;
    const rx = 2.5 + spRand() * 4.2;
    const ry = 1.4 + spRand() * 2.2;
    const ang = spRand() * Math.PI * 2;
    spPineCtx.fillStyle =
      spRand() < 0.65
        ? `rgba(${114 + Math.floor(spRand() * 42)}, ${64 + Math.floor(spRand() * 28)}, ${30 + Math.floor(spRand() * 16)}, 0.78)`
        : `rgba(${78 + Math.floor(spRand() * 28)}, ${88 + Math.floor(spRand() * 26)}, ${42 + Math.floor(spRand() * 16)}, 0.62)`;
    drawWrapped(spPineCtx, (ox, oy) => {
      if (lx + ox < -12 || lx + ox > SP_SIZE + 12 || ly + oy < -12 || ly + oy > SP_SIZE + 12) return;
      spPineCtx.save();
      spPineCtx.translate(lx + ox, ly + oy);
      spPineCtx.rotate(ang);
      spPineCtx.beginPath();
      spPineCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      spPineCtx.fill();
      spPineCtx.restore();
    });
  }

  // --- Layer B: Rocha / Pedrisco Natural (Varied-size Scree Stones & Rock Strata) ---
  const [spRockC, spRockCtx] = makeCanvas(SP_SIZE, SP_SIZE);
  const spRockImg = spRockCtx.createImageData(SP_SIZE, SP_SIZE);
  const spr6 = createPeriodicGrid(6, 7307);
  const spr18 = createPeriodicGrid(18, 7321);
  const spr42 = createPeriodicGrid(42, 7331);
  for (let y = 0; y < SP_SIZE; y++) {
    const v = y / SP_SIZE;
    for (let x = 0; x < SP_SIZE; x++) {
      const u = x / SP_SIZE;
      const n1 = samplePeriodic(spr6, 6, u, v);
      const n2 = samplePeriodic(spr18, 18, u, v);
      const n3 = samplePeriodic(spr42, 42, u, v);
      const strata = Math.sin((v * 8.0 + n1 * 2.4) * Math.PI) * 0.5 + 0.5;
      const base = 54 + n1 * 26 + n2 * 22 + n3 * 14 + strata * 12;
      const idx = (y * SP_SIZE + x) * 4;
      spRockImg.data[idx] = clampByte(base * 0.96);
      spRockImg.data[idx + 1] = clampByte(base * 0.99);
      spRockImg.data[idx + 2] = clampByte(base * 0.95);
      spRockImg.data[idx + 3] = 255;
    }
  }
  spRockCtx.putImageData(spRockImg, 0, 0);
  // Scatter multi-size angular scree rocks & natural gravel pebbles (large, medium, small!)
  for (let i = 0; i < 1150; i++) {
    const px = spRand() * SP_SIZE;
    const py = spRand() * SP_SIZE;
    const tier = spRand();
    const rad = tier < 0.08 ? 9 + spRand() * 11 : tier < 0.35 ? 4 + spRand() * 5.5 : 1.5 + spRand() * 2.8;
    const shade = 64 + Math.floor(spRand() * 68);
    const warm = Math.floor((spRand() - 0.5) * 14);
    const verts = 5 + Math.floor(spRand() * 3);
    const ang0 = spRand() * Math.PI * 2;
    const radii: number[] = [];
    for (let k = 0; k < verts; k++) radii.push(rad * (0.72 + spRand() * 0.48));
    drawWrapped(spRockCtx, (ox, oy) => {
      if (px + ox < -24 || px + ox > SP_SIZE + 24 || py + oy < -24 || py + oy > SP_SIZE + 24) return;
      // Soft dark contact crevice shadow
      spRockCtx.fillStyle = 'rgba(18, 20, 18, 0.55)';
      spRockCtx.beginPath();
      for (let k = 0; k < verts; k++) {
        const a = ang0 + (k / verts) * Math.PI * 2;
        const vx = px + ox + 1.4 + Math.cos(a) * radii[k];
        const vy = py + oy + 1.6 + Math.sin(a) * radii[k];
        if (k === 0) spRockCtx.moveTo(vx, vy);
        else spRockCtx.lineTo(vx, vy);
      }
      spRockCtx.closePath();
      spRockCtx.fill();

      // Rock face
      spRockCtx.fillStyle = `rgb(${clampByte(shade + warm)}, ${clampByte(shade + 2)}, ${clampByte(shade - 2)})`;
      spRockCtx.beginPath();
      for (let k = 0; k < verts; k++) {
        const a = ang0 + (k / verts) * Math.PI * 2;
        const vx = px + ox + Math.cos(a) * radii[k];
        const vy = py + oy + Math.sin(a) * radii[k];
        if (k === 0) spRockCtx.moveTo(vx, vy);
        else spRockCtx.lineTo(vx, vy);
      }
      spRockCtx.closePath();
      spRockCtx.fill();
    });
  }

  // --- Layer A: Terra Batida / Lama Orgânica (ZERO Aluminum Foil / Play-Doh!) ---
  const [spMudC, spMudCtx] = makeCanvas(SP_SIZE, SP_SIZE);
  const spMudImg = spMudCtx.createImageData(SP_SIZE, SP_SIZE);
  const spm6 = createPeriodicGrid(6, 8419);
  const spm16 = createPeriodicGrid(16, 8429);
  const spm40 = createPeriodicGrid(40, 8443);
  for (let y = 0; y < SP_SIZE; y++) {
    const v = y / SP_SIZE;
    for (let x = 0; x < SP_SIZE; x++) {
      const u = x / SP_SIZE;
      const n1 = samplePeriodic(spm6, 6, u, v);
      const n2 = samplePeriodic(spm16, 16, u, v);
      const n3 = samplePeriodic(spm40, 40, u, v);
      // Organic gritty earth loam: deep warm brown soil + dark peat fissures + dusty ochre clay grains
      const clump = n1 * 0.48 + n2 * 0.34 + n3 * 0.18;
      const idx = (y * SP_SIZE + x) * 4;
      spMudImg.data[idx] = clampByte(42 + clump * 58 + (n3 - 0.5) * 18);
      spMudImg.data[idx + 1] = clampByte(34 + clump * 46 + (n3 - 0.5) * 14);
      spMudImg.data[idx + 2] = clampByte(24 + clump * 30 + (n3 - 0.5) * 10);
      spMudImg.data[idx + 3] = 255;
    }
  }
  spMudCtx.putImageData(spMudImg, 0, 0);
  // Embed organic grit, tiny trail pebbles, root fibers & dried mud crumbles
  for (let i = 0; i < 1600; i++) {
    const mx = spRand() * SP_SIZE;
    const my = spRand() * SP_SIZE;
    const rad = 1.0 + spRand() * 2.6;
    const isPebble = spRand() < 0.35;
    spMudCtx.fillStyle = isPebble
      ? `rgba(${96 + Math.floor(spRand() * 38)}, ${88 + Math.floor(spRand() * 30)}, ${74 + Math.floor(spRand() * 24)}, 0.72)`
      : `rgba(${34 + Math.floor(spRand() * 26)}, ${26 + Math.floor(spRand() * 20)}, ${18 + Math.floor(spRand() * 14)}, 0.55)`;
    drawWrapped(spMudCtx, (ox, oy) => {
      if (mx + ox < -6 || mx + ox > SP_SIZE + 6 || my + oy < -6 || my + oy > SP_SIZE + 6) return;
      spMudCtx.beginPath();
      spMudCtx.arc(mx + ox, my + oy, rad, 0, Math.PI * 2);
      spMudCtx.fill();
    });
  }
  for (let i = 0; i < 750; i++) {
    const fx = spRand() * SP_SIZE;
    const fy = spRand() * SP_SIZE;
    const len = 4 + spRand() * 10;
    const ang = spRand() * Math.PI * 2;
    spMudCtx.strokeStyle = `rgba(${78 + Math.floor(spRand() * 32)}, ${62 + Math.floor(spRand() * 22)}, ${38 + Math.floor(spRand() * 16)}, 0.42)`;
    spMudCtx.lineWidth = 0.8 + spRand() * 0.8;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(spMudCtx, (ox, oy) => {
      if (fx + ox < -14 || fx + ox > SP_SIZE + 14 || fy + oy < -14 || fy + oy > SP_SIZE + 14) return;
      spMudCtx.beginPath();
      spMudCtx.moveTo(fx + ox, fy + oy);
      spMudCtx.lineTo(fx + ox + dx, fy + oy + dy);
      spMudCtx.stroke();
    });
  }

  const splatGrassAlbedo = finalizeTexture(spGrassC, 1.0, 1.0, true, maxAniso);
  const splatPineNeedlesAlbedo = finalizeTexture(spPineC, 1.0, 1.0, true, maxAniso);
  const splatRockScreeAlbedo = finalizeTexture(spRockC, 1.0, 1.0, true, maxAniso);
  const splatMudDirtAlbedo = finalizeTexture(spMudC, 1.0, 1.0, true, maxAniso);

  return {
    stoneAlbedo,
    stoneBump,
    stoneRoughness,
    cobbleAlbedo,
    cobbleBump,
    cobbleRoughness,
    woodAlbedo,
    woodBump,
    woodRoughness,
    grassGroundAlbedo,
    mossyEarthAlbedo,
    mossyEarthBump,
    mossyEarthRoughness,
    dirtTrailAlbedo,
    cliffRockAlbedo,
    cliffRockBump,
    pineNeedlesAlbedo,
    manorTimberAlbedo,
    manorWindowLit,
    manorWindowDim,
    runicCircle,
    contactShadow,
    customStoneAlbedo,
    customStoneBump,
    coastalSandAlbedo,
    coastalSandBump,
    splatGrassAlbedo,
    splatPineNeedlesAlbedo,
    splatRockScreeAlbedo,
    splatMudDirtAlbedo,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      stoneRoughness.dispose();
      cobbleAlbedo.dispose();
      cobbleBump.dispose();
      cobbleRoughness.dispose();
      woodAlbedo.dispose();
      woodBump.dispose();
      woodRoughness.dispose();
      grassGroundAlbedo.dispose();
      mossyEarthAlbedo.dispose();
      mossyEarthBump.dispose();
      mossyEarthRoughness.dispose();
      dirtTrailAlbedo.dispose();
      cliffRockAlbedo.dispose();
      cliffRockBump.dispose();
      pineNeedlesAlbedo.dispose();
      manorTimberAlbedo.dispose();
      manorWindowLit.dispose();
      manorWindowDim.dispose();
      runicCircle.dispose();
      contactShadow.dispose();
      customStoneAlbedo.dispose();
      customStoneBump.dispose();
      coastalSandAlbedo.dispose();
      coastalSandBump.dispose();
      splatGrassAlbedo.dispose();
      splatPineNeedlesAlbedo.dispose();
      splatRockScreeAlbedo.dispose();
      splatMudDirtAlbedo.dispose();
    },
  };
}
