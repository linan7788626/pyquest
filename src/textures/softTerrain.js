// ============================================================
// Nintendo-Grade 1:1 Crisp Autotile Overworld Terrain Renderer
// Link's Awakening toy-diorama ground composition:
//   1. Certified P2.6 seamless Wang corner grass/moss/sand/water transitions
//   2. Concise, smooth Koholint packed-earth roads (zero boulder/cobble clutter!)
//      with crisp grass-blade overhangs, recessed soil bevels & subtle sunlit
//      center crowns on wide 2-tile avenues
//   3. Crisp rounded pond basins with dual seafoam contours & north cliff banks
// ============================================================
import { T } from '../data/maps.js';
import { buildOutdoorElevation, drawHeightTierCliffsAndShadows } from './elevationTiers.js';

const TILE = 128;

const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeScaledPattern(ctx, img, size) {
  const c = canvasOf(size, size);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, size, size);
  return ctx.createPattern(c, 'repeat');
}

/** Deterministic 2D hash in [0, 1) */
function hash2(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Pure dual-grid 4x4 Wang corner bitmask lookup (exportable for unit tests).
 * Dual cell (gx, gy) spans [(gx + 0.5)*TILE .. (gx + 1.5)*TILE], placing the
 * smooth phi=0 contour right along primal 128px tile boundaries!
 * Bit layout matches build_wang_autotiles.py: TL*8 + TR*4 + BR*2 + BL*1.
 */
export function computeDualWangMask(w, h, gx, gy, isTerrainB) {
  const clampX = (x) => Math.max(0, Math.min(w - 1, x));
  const clampY = (y) => Math.max(0, Math.min(h - 1, y));
  const b = (x, y) => (isTerrainB(clampX(x), clampY(y)) ? 1 : 0);
  const tl = b(gx, gy);
  const tr = b(gx + 1, gy);
  const br = b(gx + 1, gy + 1);
  const bl = b(gx, gy + 1);
  return (tl << 3) | (tr << 2) | (br << 1) | bl;
}

/** Source crop rect inside a 4x4 (1024x1024) P2.6 Wang sheet for mask 0..15 */
export function wangCellSourceRect(mask, cellPx = 256, gridN = 4) {
  const m = Math.max(0, Math.min(gridN * gridN - 1, mask | 0));
  return {
    sx: (m % gridN) * cellPx,
    sy: Math.floor(m / gridN) * cellPx,
    sw: cellPx,
    sh: cellPx,
  };
}

const _wangCellCache = new WeakMap();

/**
 * Slice a 4x4 Wang sheet into 16 standalone offscreen canvases at `outPx` BEFORE blitting.
 * Isolating each 256x256 cell prevents bilinear atlas-neighbor bleeding (0px grid seams!).
 */
export function sliceWangSheetCells(sheetImg, outPx = TILE) {
  if (!sheetImg || typeof document === 'undefined') return null;
  let bySize = _wangCellCache.get(sheetImg);
  if (bySize?.has(outPx)) return bySize.get(outPx);
  const sw = Math.floor((sheetImg.width || 1024) / 4);
  const sh = Math.floor((sheetImg.height || 1024) / 4);
  const cells = new Array(16);
  for (let mask = 0; mask < 16; mask++) {
    const col = mask % 4;
    const row = Math.floor(mask / 4);
    const crop = canvasOf(sw, sh);
    const cg = crop.getContext('2d');
    cg.imageSmoothingEnabled = false;
    cg.drawImage(sheetImg, col * sw, row * sh, sw, sh, 0, 0, sw, sh);

    const out = canvasOf(outPx, outPx);
    const og = out.getContext('2d');
    og.imageSmoothingEnabled = true;
    og.imageSmoothingQuality = 'high';
    og.drawImage(crop, 0, 0, sw, sh, 0, 0, outPx, outPx);
    cells[mask] = out;
  }
  if (!bySize) {
    bySize = new Map();
    _wangCellCache.set(sheetImg, bySize);
  }
  bySize.set(outPx, cells);
  return cells;
}

/**
 * Render a seamless P2.6 4x4 Wang corner layer aligned to primal tile boundaries
 * via dual-grid offsets (gx * TILE + TILE/2, gy * TILE + TILE/2).
 */
export function drawDualWangLayer(ctx, w, h, sheetImg, isTerrainB, { skipZero = false } = {}) {
  const cells = sliceWangSheetCells(sheetImg, TILE);
  if (!cells) return false;
  const half = TILE >> 1;
  for (let gy = -1; gy < h; gy++) {
    const dy = gy * TILE + half;
    for (let gx = -1; gx < w; gx++) {
      const mask = computeDualWangMask(w, h, gx, gy, isTerrainB);
      if (skipZero && mask === 0) continue;
      ctx.drawImage(cells[mask], gx * TILE + half, dy);
    }
  }
  return true;
}

/**
 * Render a native 1:1 256px (2x2 tile super-grid) Wang corner layer for indoor
 * Sanctum Marble aisles & Cottage Wood<->Stone hearth thresholds (zero miniature 32px bricks!).
 */
export function drawSuperDualWangLayer(ctx, w, h, sheetImg, isSuperB, { superTile = TILE * 2, skipZero = false } = {}) {
  const cells = sliceWangSheetCells(sheetImg, superTile);
  if (!cells) return false;
  const sw = Math.ceil(w / 2) + 1;
  const sh = Math.ceil(h / 2) + 1;
  const half = superTile >> 1;
  for (let gy = -1; gy < sh; gy++) {
    const dy = gy * superTile + half;
    for (let gx = -1; gx < sw; gx++) {
      const mask = computeDualWangMask(sw, sh, gx, gy, isSuperB);
      if (skipZero && mask === 0) continue;
      ctx.drawImage(cells[mask], gx * superTile + half, dy);
    }
  }
  return true;
}

const ALPINE_ROCK_PROPS = new Set(['mountain_cave_arch', 'mountain_minecart', 'ruins', 'astral_tower', 'stone_pillars', 'cliff_plateau']);

/**
 * Pure Alpine highland Mountain-Slate outcrop placement rule (C4F / C7F, Pass 24 / M44).
 * Strictly avoids roads (T.PATH) and water buffers so dual-grid Grass<->Slate Wang outcrops
 * never clip pond banks or packed-earth lanes.
 */
export function shouldPlaceAlpineSlate(def, tx, ty) {
  if (!def || (def.key !== 'C4F' && def.key !== 'C7F')) return false;
  if (tx <= 0 || ty <= 0 || tx >= def.w - 1 || ty >= def.h - 1) return false;
  const v = def.grid?.[ty]?.[tx];
  if (v === undefined || v === T.PATH || isWater(v)) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nv = def.grid?.[ty + dy]?.[tx + dx];
      if (isWater(nv)) return false;
    }
  }
  for (const pr of (def.props || [])) {
    if (!ALPINE_ROCK_PROPS.has(pr.type)) continue;
    const px = Math.floor(pr.x / TILE);
    const py = Math.floor(pr.y / TILE);
    if (Math.abs(tx - px) <= 1 && Math.abs(ty - py) <= 1) return true;
  }
  if (v === T.GRASS4) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (def.grid?.[ty + dy]?.[tx + dx] === T.PATH) return false;
      }
    }
    return true;
  }
  return false;
}

/** Pure Cottage Wood<->Stone 2x2 super-cell predicate (Pass 24 / M44) */
export function isCottageStoneSuperCell(defKey, sx, sy) {
  if (defKey === 'VillageShop') {
    return (sy === 0 && sx >= 3 && sx <= 4) || (sy === 4 && sx === 3);
  }
  if (defKey === 'VillageInn') {
    return (sy === 0 && sx >= 2 && sx <= 4) || (sy === 4 && sx === 3);
  }
  if (defKey === 'VillageSmithy') {
    return (sx <= 4 && sy <= 3) || (sy === 4 && sx === 3);
  }
  return false;
}

/** Pure Royal Sanctum / Arena Travertine<->Marble 2x2 super-cell predicate (Pass 24 / M44) */
export function isSanctumMarbleSuperCell(defKey, superW, superH, sx, sy) {
  if (defKey === 'VillageSanctum') {
    return sx >= 2 && sx <= 4 && sy >= 0 && sy <= 4;
  }
  if (defKey === 'C11L' || defKey === 'MasterTrial') {
    const mid = Math.floor(superW / 2);
    return (
      (sy >= 1 && sy <= 3 && sx >= 2 && sx <= superW - 3) ||
      (sx >= mid - 2 && sx <= mid + 2 && sy >= 1 && sy <= superH - 2)
    );
  }
  if (defKey === 'BossRush') {
    return sx >= 3 && sx <= superW - 4 && sy >= 1 && sy <= superH - 3;
  }
  return false;
}

const ALPINE_SUMMIT_PROPS = new Set(['mountain_cave_arch', 'astral_tower', 'cliff_plateau', 'ruins']);

/**
 * Pure Alpine Frost Snowcap placement rule (C4F / C7F, Pass 42 / M60).
 * Strictly requires all 9 cells in the 3x3 neighborhood [tx-1..tx+1]x[ty-1..ty+1]
 * to satisfy shouldPlaceAlpineSlate(), guaranteeing every dual-grid MountainSlate<->FrostSnow
 * Wang transition cell (masks 1..15) lands 100% atop pure Mountain Slate with 0px grass seams.
 */
export function shouldPlaceAlpineSnow(def, tx, ty) {
  if (!def || (def.key !== 'C4F' && def.key !== 'C7F')) return false;
  if (tx <= 1 || ty <= 1 || tx >= def.w - 2 || ty >= def.h - 2) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!shouldPlaceAlpineSlate(def, tx + dx, ty + dy)) return false;
    }
  }
  if (ty <= Math.floor(def.h * 0.62)) return true;
  for (const pr of (def.props || [])) {
    if (!ALPINE_SUMMIT_PROPS.has(pr.type)) continue;
    const px = Math.floor(pr.x / TILE);
    const py = Math.floor(pr.y / TILE);
    if (Math.abs(tx - px) <= 1 && Math.abs(ty - py) <= 1) return true;
  }
  return false;
}

/** Pure Late-Game Astral Obsidian 2x2 super-cell predicate for C8L / C9L / C10L (Pass 42 / M60) */
export function isAstralObsidianSuperCell(defKey, superW, superH, sx, sy) {
  if (defKey !== 'C8L' && defKey !== 'C9L' && defKey !== 'C10L') return false;
  const mid = Math.floor(superW / 2);
  return (
    (sy >= 1 && sy <= Math.max(2, superH - 3) && sx >= 2 && sx <= superW - 3) ||
    (sy >= Math.max(2, superH - 3) && sy <= superH - 2 && Math.abs(sx - mid) <= 1)
  );
}

/** Pure Volcanic Basalt Forge Lair 2x2 super-cell predicate for C4L / C5L (Pass 51 / Step 10B) */
export function isVolcanicBasaltSuperCell(defKey, superW, superH, sx, sy) {
  if (defKey !== 'C4L' && defKey !== 'C5L') return false;
  const mid = Math.floor(superW / 2);
  return (
    (sy >= 1 && sy <= Math.max(2, superH - 3) && sx >= 2 && sx <= superW - 3) ||
    (sy >= Math.max(2, superH - 3) && sy <= superH - 2 && Math.abs(sx - mid) <= 1)
  );
}

const COBBLE_PLAZA_PROPS = new Set([
  'well',
  'market_stall',
  'forest_shrine',
  'scholar_lectern',
  'sanctum_statue',
  'ruins_arch',
  'castle_tower',
  'plaza_fountain',
  'owl_statue',
]);

/**
 * Pure sunlit Town & Shrine Cobblestone Plaza predicate (Pass 51 / M71 + Pass 53 / M73).
 * Lays sculpted Grass<->CobblePlaza courtyards beneath village wells, market stalls,
 * enterable cottage doorsteps, and field shrines while keeping packed-earth roads,
 * water embankments, and Alpine slate outcrops clean and uncluttered.
 */
export function shouldPlaceCobblePlaza(def, tx, ty) {
  if (!def || def.ambient) return false;
  if (tx <= 0 || ty <= 0 || tx >= def.w - 1 || ty >= def.h - 1) return false;
  const v = def.grid?.[ty]?.[tx];
  if (v === undefined || v === T.PATH || isWater(v) || (def.colliding || []).includes(v)) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (isWater(def.grid?.[ty + dy]?.[tx + dx])) return false;
    }
  }
  if (shouldPlaceAlpineSlate(def, tx, ty)) return false;
  for (const pr of (def.props || [])) {
    if (COBBLE_PLAZA_PROPS.has(pr.type)) {
      const px = Math.floor(pr.x / TILE);
      const py = Math.floor(pr.y / TILE);
      if (Math.abs(tx - px) <= 1 && Math.abs(ty - py) <= 1) return true;
    } else if (def.key === 'Village' && pr.type === 'cottage' && pr.enterTo) {
      const doorOff = pr.doorOffsetX ?? (pr.variant === 'blue' ? -56 : pr.variant === 'orange' ? 56 : 0);
      const doorTx = Math.floor((pr.x + doorOff) / TILE);
      const doorTy = Math.floor((pr.y + 84) / TILE);
      if (Math.abs(tx - doorTx) <= 1 && ty === doorTy) return true;
    }
  }
  return false;
}

const _maskedWaterCellCache = new WeakMap();
const _featheredWangCellCache = new WeakMap();

/**
 * Pure C1-continuous alpha mask for dual-grid Wang transition cells (Terrain A = 0, Terrain B = 1).
 * Keeps 100% opacity across Terrain B and its painted border rim (bB >= hi), then smoothly feathers
 * the outer Terrain-A quadrant (bB <= lo -> 0) so the underlying 512px seamless meadow shines through
 * with ZERO 128px repeating grid seams and exact mathematical continuity across shared tile edges!
 */
export function computeWangGrassFeatherAlpha(u, v, mask, lo = 0.14, hi = 0.38) {
  if (mask === 0) return 0;
  if (mask === 15) return 1;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const tl = (mask >> 3) & 1;
  const tr = (mask >> 2) & 1;
  const br = (mask >> 1) & 1;
  const bl = mask & 1;
  const bB = (1 - su) * (1 - sv) * tl + su * (1 - sv) * tr + (1 - su) * sv * bl + su * sv * br;
  const t = Math.max(0, Math.min(1, (bB - lo) / Math.max(0.01, hi - lo)));
  return t * t * (3 - 2 * t);
}

function getFeatheredWangCells(sheetImg, outPx = TILE, lo = 0.14, hi = 0.38) {
  const cells = sliceWangSheetCells(sheetImg, outPx);
  if (!cells) return null;
  let bySpec = _featheredWangCellCache.get(sheetImg);
  const specKey = `${outPx}:${lo}:${hi}`;
  if (bySpec?.has(specKey)) return bySpec.get(specKey);
  const out = new Array(16);
  out[0] = null;
  out[15] = cells[15];
  const inv = 1 / (outPx - 1);
  for (let mask = 1; mask < 15; mask++) {
    const src = cells[mask];
    if (!src || typeof src.getContext !== 'function') { out[mask] = src; continue; }
    const c = canvasOf(outPx, outPx);
    const cg = c.getContext('2d');
    cg.drawImage(src, 0, 0);
    if (typeof cg.getImageData !== 'function' || typeof cg.putImageData !== 'function') {
      out[mask] = src;
      continue;
    }
    const imgData = cg.getImageData(0, 0, outPx, outPx);
    const data = imgData.data;
    for (let py = 0; py < outPx; py++) {
      const v = py * inv;
      for (let px = 0; px < outPx; px++) {
        const a = computeWangGrassFeatherAlpha(px * inv, v, mask, lo, hi);
        const idx = (py * outPx + px) * 4 + 3;
        data[idx] = Math.round(data[idx] * a);
      }
    }
    cg.putImageData(imgData, 0, 0);
    out[mask] = c;
  }
  if (!bySpec) {
    bySpec = new Map();
    _featheredWangCellCache.set(sheetImg, bySpec);
  }
  bySpec.set(specKey, out);
  return out;
}

/**
 * Draw a feathered dual-grid Wang overlay atop a continuous 512px seamless base texture,
 * eliminating 128px repeating grass seams and right-edge tile discontinuities.
 */
export function drawFeatheredDualWangLayer(ctx, w, h, sheetImg, isTerrainB, { lo = 0.14, hi = 0.38 } = {}) {
  const cells = getFeatheredWangCells(sheetImg, TILE, lo, hi);
  if (!cells) return false;
  const half = TILE >> 1;
  for (let gy = -1; gy < h; gy++) {
    const dy = gy * TILE + half;
    for (let gx = -1; gx < w; gx++) {
      const mask = computeDualWangMask(w, h, gx, gy, isTerrainB);
      if (mask === 0 || !cells[mask]) continue;
      ctx.drawImage(cells[mask], gx * TILE + half, dy);
    }
  }
  return true;
}

/**
 * Pure alpha mask for a dual-grid Grass<->Water Wang cell overlapping T.PATH corners.
 * Keeps water, seafoam, clay bank (bW >= 0.45) and non-path grass corners at alpha=1,
 * while smoothly fading the grass quadrant over T.PATH corners (bW <= 0.30, bP -> 1)
 * to alpha=0 so zero 90-degree square grass notches slice into lakeside packed-earth roads.
 */
export function computeWaterOverPathAlpha(u, v, waterMask, pathMask) {
  if (waterMask === 0) return 0;
  if (waterMask === 15 || pathMask === 0) return 1;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const wTL = (waterMask >> 3) & 1;
  const wTR = (waterMask >> 2) & 1;
  const wBR = (waterMask >> 1) & 1;
  const wBL = waterMask & 1;
  const pTL = (pathMask >> 3) & 1;
  const pTR = (pathMask >> 2) & 1;
  const pBR = (pathMask >> 1) & 1;
  const pBL = pathMask & 1;
  const bW = (1 - su) * (1 - sv) * wTL + su * (1 - sv) * wTR + (1 - su) * sv * wBL + su * sv * wBR;
  const bP = (1 - su) * (1 - sv) * pTL + su * (1 - sv) * pTR + (1 - su) * sv * pBL + su * sv * pBR;
  const t = Math.max(0, Math.min(1, (0.45 - bW) / (0.45 - 0.30)));
  const grassFactor = t * t * (3 - 2 * t);
  return Math.max(0, Math.min(1, 1 - bP * grassFactor));
}

function getPathAwareWaterCell(waterSheet, cells, waterMask, pathMask) {
  let byKey = _maskedWaterCellCache.get(waterSheet);
  const cacheKey = (waterMask << 4) | pathMask;
  if (byKey?.has(cacheKey)) return byKey.get(cacheKey);
  const src = cells[waterMask];
  if (!src || typeof src.getContext !== 'function') return src;
  const masked = canvasOf(TILE, TILE);
  const mg = masked.getContext('2d');
  mg.drawImage(src, 0, 0);
  if (typeof mg.getImageData !== 'function' || typeof mg.putImageData !== 'function') return src;
  const imgData = mg.getImageData(0, 0, TILE, TILE);
  if (!imgData?.data) return src;
  const data = imgData.data;
  const inv = 1 / (TILE - 1);
  for (let py = 0; py < TILE; py++) {
    const v = py * inv;
    for (let px = 0; px < TILE; px++) {
      const a = computeWaterOverPathAlpha(px * inv, v, waterMask, pathMask);
      const idx = (py * TILE + px) * 4 + 3;
      data[idx] = Math.round(data[idx] * a);
    }
  }
  mg.putImageData(imgData, 0, 0);
  if (!byKey) {
    byKey = new Map();
    _maskedWaterCellCache.set(waterSheet, byKey);
  }
  byKey.set(cacheKey, masked);
  return masked;
}

/**
 * Draw P2.6 Grass<->Water Wang layer while preserving lakeside T.PATH packed-earth roads
 * (zero opaque 128px green-grass square notches over roads meeting a pond!).
 */
function drawPathAwareWaterWangLayer(ctx, w, h, waterSheet, grid, { useCoastalSand = false } = {}) {
  const baseCells = sliceWangSheetCells(waterSheet, TILE);
  if (!baseCells) return false;
  if (useCoastalSand) {
    return drawFeatheredDualWangLayer(ctx, w, h, waterSheet, (tx, ty) => isWater(grid[ty]?.[tx]), { lo: 0.16, hi: 0.40 });
  }
  const cells = getFeatheredWangCells(waterSheet, TILE, 0.16, 0.40) || baseCells;
  const half = TILE >> 1;
  const isW = (x, y) => isWater(grid[y]?.[x]);
  const isP = (x, y) => grid[y]?.[x] === T.PATH;
  for (let gy = -1; gy < h; gy++) {
    const dy = gy * TILE + half;
    for (let gx = -1; gx < w; gx++) {
      const waterMask = computeDualWangMask(w, h, gx, gy, isW);
      if (waterMask === 0) continue;
      const pathMask = waterMask === 15 ? 0 : computeDualWangMask(w, h, gx, gy, isP);
      const cell = pathMask === 0
        ? cells[waterMask]
        : getPathAwareWaterCell(waterSheet, cells, waterMask, pathMask);
      if (cell) ctx.drawImage(cell, gx * TILE + half, dy);
    }
  }
  return true;
}

/**
 * Draw v1.5.0 Grass<->CobblePlaza Wang layer AFTER packed-earth roads while masking out
 * the green-grass half over adjacent T.PATH or woodland moss corners (zero 90° rectangular cutoffs!).
 */
export function drawPathAwareCobbleWangLayer(ctx, w, h, cobbleSheet, grid, isCobble, isMoss = () => false) {
  const cells = getFeatheredWangCells(cobbleSheet, TILE, 0.16, 0.40) || sliceWangSheetCells(cobbleSheet, TILE);
  if (!cells) return false;
  const half = TILE >> 1;
  const isPreserve = (x, y) => grid[y]?.[x] === T.PATH || isMoss(x, y);
  for (let gy = -1; gy < h; gy++) {
    const dy = gy * TILE + half;
    for (let gx = -1; gx < w; gx++) {
      const cobbleMask = computeDualWangMask(w, h, gx, gy, isCobble);
      if (cobbleMask === 0) continue;
      const preserveMask = cobbleMask === 15 ? 0 : computeDualWangMask(w, h, gx, gy, isPreserve);
      const cell = preserveMask === 0
        ? cells[cobbleMask]
        : getPathAwareWaterCell(cobbleSheet, cells, cobbleMask, preserveMask);
      if (cell) ctx.drawImage(cell, gx * TILE + half, dy);
    }
  }
  return true;
}

/**
 * Pure autotile neighbor classification for a grid cell (exportable for unit tests).
 * Returns exposed cardinal edges, convex outer corners, and concave inner elbows.
 */
export function classifyCellEdges(grid, tx, ty, pred) {
  const h = grid.length;
  const w = grid[0]?.length || 0;
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && pred(grid[y][x], x, y);
  const n = has(tx, ty - 1);
  const s = has(tx, ty + 1);
  const e = has(tx + 1, ty);
  const wSide = has(tx - 1, ty);
  const nw = has(tx - 1, ty - 1);
  const ne = has(tx + 1, ty - 1);
  const sw = has(tx - 1, ty + 1);
  const se = has(tx + 1, ty + 1);
  return {
    n, s, e, w: wSide,
    outerTL: !n && !wSide,
    outerTR: !n && !e,
    outerBL: !s && !wSide,
    outerBR: !s && !e,
    innerTL: n && wSide && !nw,
    innerTR: n && e && !ne,
    innerBL: s && wSide && !sw,
    innerBR: s && e && !se,
  };
}

/**
 * Add a single cell's crisp rounded rectangle segment to a Path2D/context path.
 * Connected edges extend flush to the tile boundary (0px inset); exposed edges
 * sit inset by `inset` px with `outerR` rounded convex corners.
 */
function traceRoundedCell(path, x0, y0, size, info, inset, outerR) {
  const l = x0 + (info.w ? 0 : inset);
  const r = x0 + size - (info.e ? 0 : inset);
  const t = y0 + (info.n ? 0 : inset);
  const b = y0 + size - (info.s ? 0 : inset);
  const maxR = Math.min(outerR, (r - l) * 0.45, (b - t) * 0.45);
  const rTL = info.outerTL ? maxR : 0;
  const rTR = info.outerTR ? maxR : 0;
  const rBR = info.outerBR ? maxR : 0;
  const rBL = info.outerBL ? maxR : 0;

  path.moveTo(l + rTL, t);
  path.lineTo(r - rTR, t);
  if (rTR) path.quadraticCurveTo(r, t, r, t + rTR);
  path.lineTo(r, b - rBR);
  if (rBR) path.quadraticCurveTo(r, b, r - rBR, b);
  path.lineTo(l + rBL, b);
  if (rBL) path.quadraticCurveTo(l, b, l, b - rBL);
  path.lineTo(l, t + rTL);
  if (rTL) path.quadraticCurveTo(l, t, l + rTL, t);
  path.closePath();
}

/**
 * Trace an exact 1:1 full-resolution rounded union of all cells matching `pred`,
 * including smooth concave fillets at L/T/+ inner bends.
 */
function buildUnionCanvasMask(w, h, grid, pred, inset, outerR, innerR) {
  const fullW = w * TILE;
  const fullH = h * TILE;
  const maskC = canvasOf(fullW, fullH);
  const g = maskC.getContext('2d');
  g.fillStyle = '#ffffff';

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!pred(grid[ty][tx], tx, ty)) continue;
      const info = classifyCellEdges(grid, tx, ty, pred);
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      g.beginPath();
      traceRoundedCell(g, x0, y0, TILE, info, inset, outerR);
      g.fill();

      // Add smooth concave inner fillets at L/T/+ elbows so turns feel organic & continuous
      if (innerR > 0) {
        const drawFillet = (cx, cy, sx, sy) => {
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + sx * innerR, cy);
          g.quadraticCurveTo(cx, cy, cx, cy + sy * innerR);
          g.closePath();
          g.fill();
        };
        if (info.innerTL) drawFillet(x0 + inset, y0 + inset, -1, -1);
        if (info.innerTR) drawFillet(x0 + TILE - inset, y0 + inset, 1, -1);
        if (info.innerBL) drawFillet(x0 + inset, y0 + TILE - inset, -1, 1);
        if (info.innerBR) drawFillet(x0 + TILE - inset, y0 + TILE - inset, 1, 1);
      }
    }
  }
  return maskC;
}

/**
 * Pure outdoor moss placement rule (exported for unit tests).
 * Excludes any cell on or within 1 tile of T.PATH or water on ALL outdoor maps
 * so opaque dual-grid Wang road/water cells never clip 128px square notches into moss.
 */
export function shouldPlaceOutdoorMoss(grid, treeCells, tx, ty, { isWoodland = false } = {}) {
  const v = grid?.[ty]?.[tx];
  if (v === undefined || v === T.PATH || isWater(v)) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nv = grid?.[ty + dy]?.[tx + dx];
      if (nv === T.PATH || isWater(nv)) return false;
    }
  }
  if (isWoodland) {
    // Organic Mysterious-Woods moss glades hugging tree canopies & woodland clearings (avoids flat bumpy wallpaper!)
    if (v === T.FLOWER) return false;
    if (v === T.GRASS3 || v === T.GRASS2 || treeCells?.has?.(`${tx},${ty}`)) return true;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (treeCells?.has?.(`${tx + dx},${ty + dy}`)) return true;
      }
    }
    return false;
  }
  return Boolean(treeCells?.has?.(`${tx},${ty}`)) || v === T.GRASS3;
}

/**
 * Multi-ring feathered union mask (deterministic across all browsers & headless Canvas).
 * Builds a smooth outer-to-inner alpha ramp over `featherPx` so plaza cobblestones
 * blend organically into the surrounding P2.6 DirtPath road curb.
 */
function buildFeatheredUnionMask(w, h, grid, pred, inset, outerR, innerR, featherPx = 12) {
  const fullW = w * TILE;
  const fullH = h * TILE;
  const out = canvasOf(fullW, fullH);
  const ctx = out.getContext('2d');
  const rings = 5;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1); // 0 = widest outer skirt, 1 = crisp inner core
    const curInset = Math.round(inset - featherPx * (1 - t));
    const curOuter = Math.max(8, Math.round(outerR + featherPx * (1 - t) * 0.5));
    const ringMask = buildUnionCanvasMask(w, h, grid, pred, curInset, curOuter, innerR);
    ctx.globalAlpha = i === rings - 1 ? 0.52 : 0.16;
    ctx.drawImage(ringMask, 0, 0);
  }
  ctx.globalAlpha = 1;
  return out;
}

/** Paint a 1:1 full-resolution pattern strictly inside an opaque binary/AA mask canvas */
function paintThroughMask(ctx, fullW, fullH, pattern, maskCanvas, alpha = 1) {
  const layer = canvasOf(fullW, fullH);
  const lg = layer.getContext('2d');
  lg.drawImage(maskCanvas, 0, 0);
  lg.globalCompositeOperation = 'source-in';
  lg.fillStyle = pattern;
  lg.fillRect(0, 0, fullW, fullH);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

/** Trace a smooth rounded sandstone paver centered at (cx, cy) */
function drawRoundedPaver(g, cx, cy, w, h, r) {
  const l = cx - w * 0.5;
  const t = cy - h * 0.5;
  const rr = Math.min(r, w * 0.45, h * 0.45);
  g.beginPath();
  g.moveTo(l + rr, t);
  g.lineTo(l + w - rr, t);
  g.quadraticCurveTo(l + w, t, l + w, t + rr);
  g.lineTo(l + w, t + h - rr);
  g.quadraticCurveTo(l + w, t + h, l + w - rr, t + h);
  g.lineTo(l + rr, t + h);
  g.quadraticCurveTo(l, t + h, l, t + h - rr);
  g.lineTo(l, t + rr);
  g.quadraticCurveTo(l, t, l + rr, t);
  g.closePath();
  g.fill();
}

/**
 * Paint Link's Awakening storybook road craft:
 *  - Soft worn avenue camber (warm sienna shoulder tracks + sunlit center crown on 2-tile avenues)
 *  - Spacious, softly-beveled warm sandstone stepping flagstones set flush into open packed earth
 *    (strictly clipped >=30px inside road edges and clear of pond banks; zero cobble mosaic noise!)
 */
function drawStorybookPathDetails(ctx, def, isPlaza, seedBase) {
  const fullW = def.w * TILE;
  const fullH = def.h * TILE;

  // 1. Walked-in avenue camber on wide 2-tile avenues & plazas
  const trackMask = buildFeatheredUnionMask(def.w, def.h, def.grid, isPlaza, 22, 28, 18, 10);
  paintThroughMask(ctx, fullW, fullH, 'rgba(146, 102, 58, 0.085)', trackMask, 1.0);
  const crownMask = buildFeatheredUnionMask(def.w, def.h, def.grid, isPlaza, 44, 24, 16, 12);
  paintThroughMask(ctx, fullW, fullH, 'rgba(255, 246, 218, 0.12)', crownMask, 1.0);

  // 1b. Switch Link's Awakening recessed road lip shadow (north/west grass overhang) + warm SE bevel
  ctx.save();
  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (def.grid[ty][tx] !== T.PATH) continue;
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      const nGrass = ty > 0 && def.grid[ty - 1][tx] !== T.PATH && !isWater(def.grid[ty - 1][tx]);
      const wGrass = tx > 0 && def.grid[ty][tx - 1] !== T.PATH && !isWater(def.grid[ty][tx - 1]);
      const sGrass = ty + 1 < def.h && def.grid[ty + 1][tx] !== T.PATH && !isWater(def.grid[ty + 1][tx]);
      const eGrass = tx + 1 < def.w && def.grid[ty][tx + 1] !== T.PATH && !isWater(def.grid[ty][tx + 1]);
      if (nGrass) {
        const g = ctx.createLinearGradient(0, y0 + 10, 0, y0 + 28);
        g.addColorStop(0, 'rgba(42, 36, 24, 0.24)');
        g.addColorStop(1, 'rgba(42, 36, 24, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x0 + (wGrass ? 18 : 0), y0 + 10, TILE - (wGrass ? 18 : 0) - (eGrass ? 18 : 0), 18);
      }
      if (wGrass) {
        const g = ctx.createLinearGradient(x0 + 10, 0, x0 + 26, 0);
        g.addColorStop(0, 'rgba(42, 36, 24, 0.20)');
        g.addColorStop(1, 'rgba(42, 36, 24, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x0 + 10, y0 + (nGrass ? 18 : 0), 16, TILE - (nGrass ? 18 : 0) - (sGrass ? 18 : 0));
      }
      if (sGrass) {
        ctx.fillStyle = 'rgba(255, 248, 224, 0.16)';
        ctx.fillRect(x0 + (wGrass ? 18 : 0), y0 + TILE - 18, TILE - (wGrass ? 18 : 0) - (eGrass ? 18 : 0), 5);
      }
      if (eGrass) {
        ctx.fillStyle = 'rgba(255, 248, 224, 0.12)';
        ctx.fillRect(x0 + TILE - 18, y0 + (nGrass ? 18 : 0), 5, TILE - (nGrass ? 18 : 0) - (sGrass ? 18 : 0));
      }
    }
  }
  ctx.restore();

  // 2. Spacious, hand-crafted rounded sandstone stepping flagstones strictly inside safe road interior
  const safeRoadMask = buildUnionCanvasMask(def.w, def.h, def.grid, (v) => v === T.PATH, 30, 22, 14);
  const smg = safeRoadMask.getContext('2d');
  smg.save();
  smg.globalCompositeOperation = 'destination-out';
  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (isWater(def.grid[ty][tx])) {
        smg.fillRect(tx * TILE - 18, ty * TILE - 18, TILE + 36, TILE + 36);
      }
    }
  }
  smg.restore();

  const stoneLayer = canvasOf(fullW, fullH);
  const sg = stoneLayer.getContext('2d');

  const paintFlagstone = (cx, cy, sw, sh, toneShift) => {
    const sr = Math.min(9, sh * 0.42);
    // Embedded SE soil contact shadow
    sg.fillStyle = 'rgba(116, 80, 44, 0.28)';
    drawRoundedPaver(sg, cx + 2, cy + 2.5, sw + 2, sh + 2, sr);
    // Soft warm-umber painterly rim (zero harsh ink outline)
    sg.fillStyle = 'rgba(148, 108, 68, 0.46)';
    drawRoundedPaver(sg, cx, cy, sw + 2, sh + 2, sr);
    // Warm cream-sandstone top slab with subtle NW->SE tonal gradient
    const grad = sg.createLinearGradient(cx - sw * 0.5, cy - sh * 0.5, cx + sw * 0.5, cy + sh * 0.5);
    grad.addColorStop(0, toneShift > 0.5 ? '#f2dab0' : '#ecd1a2');
    grad.addColorStop(1, toneShift > 0.5 ? '#dcba86' : '#d5ae78');
    sg.fillStyle = grad;
    drawRoundedPaver(sg, cx, cy, sw, sh, sr);
    // Crisp NW sunlit bevel catchlight
    sg.fillStyle = 'rgba(255, 248, 226, 0.52)';
    drawRoundedPaver(sg, cx - sw * 0.04, cy - sh * 0.28, sw * 0.70, 3.2, 1.6);
  };

  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (def.grid[ty][tx] !== T.PATH) continue;
      const plaza = isPlaza(T.PATH, tx, ty);
      const roll = hash2(tx, ty, seedBase + 301);
      // Concise Koholint roads (docs/art-direction.md Rule 3): calm clay lanes with rare plaza accents
      if (roll >= (plaza ? 0.20 : 0.07)) continue;

      const x0 = tx * TILE;
      const y0 = ty * TILE;
      const sx = x0 + 46 + hash2(tx, ty, seedBase + 307) * 36;
      const sy = y0 + 46 + hash2(tx, ty, seedBase + 311) * 36;
      const sw = (plaza ? 32 : 26) + hash2(tx, ty, seedBase + 313) * 8;
      const sh = (plaza ? 20 : 16) + hash2(tx, ty, seedBase + 319) * 5;
      paintFlagstone(sx, sy, sw, sh, hash2(tx, ty, seedBase + 323));
    }
  }

  sg.globalCompositeOperation = 'destination-in';
  sg.drawImage(safeRoadMask, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.62;
  ctx.drawImage(stoneLayer, 0, 0);
  ctx.restore();
}

/** Check if all required Soft-Fantasy terrain assets are loaded on the scene */
export function gatherSoftTerrainAssets(scene) {
  const get = (k) => (scene?.textures?.exists(k) ? scene.textures.get(k)?.getSourceImage?.() : null);
  const meadow = get('sf_meadow');
  const forest = get('sf_forest');
  const dirt = get('sf_dirt');
  const cobble = get('sf_cobble');
  const water = get('sf_water');
  const cliffBank = get('sf_cliff_bank');
  if (!(meadow && forest && dirt && cobble && water && cliffBank)) return null;
  return {
    meadow,
    forest,
    dirt,
    cobble,
    water,
    cliffBank,
    autotilePath: get('sf_autotile_path'),
    autotileCliff: get('sf_autotile_cliff'),
    cliffFace: get('sf_cliff_face'),
    cliffCorner: get('sf_cliff_corner_sw'),
    cliffLedge: get('sf_cliff_ledge_south'),
    cliffStairs: get('sf_cliff_stairs'),
    grassTuft: get('sf_grass_tuft'),
    mountainSlate: get('sf_tile_mountain_slate'),
    frostSnow: get('sf_tile_frost_snow'),
    beachSand: get('sf_tile_beach_sand'),
    cobblePlaza: get('sf_tile_cobble_plaza'),
    flowers: [get('sf_flower_yellow'), get('sf_flower_pink'), get('sf_flower_white'), get('sf_plants_field')].filter(Boolean),
    rockMoss: get('sf_rock_moss'),
    rockSmall: get('sf_rock_small'),
    wangGrassDirt: get('sf_wang_grass_dirt'),
    wangGrassWater: get('sf_wang_grass_water'),
    wangSandWater: get('sf_wang_sand_water'),
    wangGrassSand: get('sf_wang_grass_sand'),
    wangGrassMoss: get('sf_wang_grass_moss'),
    wangGrassSlate: get('sf_wang_grass_slate'),
    wangDirtSlate: get('sf_wang_dirt_slate'),
    wangSlateSnow: get('sf_wang_slate_snow'),
    wangGrassCobble: get('sf_wang_grass_cobble'),
  };
}

/**
 * Render Nintendo-grade 1:1 full-resolution Soft-Fantasy outdoor ground:
 * crisp grass/woodland, 100%-opaque physical curb-stoned roads with grass/daisy rims,
 * crisp sculpted water basins with dual seafoam contours & north cliff banks, and decals.
 */
export function drawSoftFantasyOutdoor(ctx, def, profile, soft) {
  const fullW = def.w * TILE;
  const fullH = def.h * TILE;
  const isWoodland = profile.material === 'forest';
  const isVillage = def.key === 'Village';
  const seedBase = def.key.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17);

  // ---------- 1. Crisp 1:1 Painterly Regional Base & P2.6 Dual-Grid Wang Corner Autotiles ----------
  const isAlpine = def.key === 'C4F' || def.key === 'C7F';
  const isCoastal = def.key === 'C9F' || def.key === 'C11F';
  const isPath = (v) => v === T.PATH;
  const hasPath = def.grid.some((row) => row.some(isPath));
  const hasWater = def.grid.some((row) => row.some(isWater));
  const useWangOverworld = Boolean(soft.wangGrassDirt && soft.wangGrassWater);

  if (useWangOverworld) {
    // 1a. Continuous 512px Seamless Velvety Meadow Base (calms noisy Forest bump grid into Switch LA woodland turf!)
    const meadowPat = makeScaledPattern(ctx, soft.meadow, 512);
    ctx.fillStyle = meadowPat;
    ctx.fillRect(0, 0, fullW, fullH);
    if (isWoodland && soft.forest) {
      const forestPat = makeScaledPattern(ctx, soft.forest, 512);
      ctx.save();
      ctx.globalAlpha = 0.44;
      ctx.fillStyle = forestPat;
      ctx.fillRect(0, 0, fullW, fullH);
      ctx.restore();
    }

    // Feathered P2.6 Woodland Moss Glades blended organically atop the seamless 512px meadow
    const treeCells = new Set();
    for (const pr of (def.props || [])) {
      if (pr.type !== 'tree') continue;
      const tx = Math.floor(pr.x / TILE);
      const ty = Math.floor(pr.y / TILE);
      treeCells.add(`${tx},${ty}`);
    }
    const isMoss = (tx, ty) => shouldPlaceOutdoorMoss(def.grid, treeCells, tx, ty, { isWoodland });
    if (soft.wangGrassMoss) {
      drawFeatheredDualWangLayer(ctx, def.w, def.h, soft.wangGrassMoss, isMoss, { lo: 0.16, hi: 0.42 });
    }

    // 1a-alpine. Official v1.1.0 Feathered Grass <-> MountainSlate Wang outcrops
    if (isAlpine && soft.wangGrassSlate) {
      drawFeatheredDualWangLayer(ctx, def.w, def.h, soft.wangGrassSlate, (tx, ty) => shouldPlaceAlpineSlate(def, tx, ty), { lo: 0.16, hi: 0.40 });
      // 1a-snow. Official v1.4.0 MountainSlate <-> FrostSnow alpine summit snowcaps (strictly inside 3x3 slate cores)
      if (soft.wangSlateSnow) {
        drawFeatheredDualWangLayer(ctx, def.w, def.h, soft.wangSlateSnow, (tx, ty) => shouldPlaceAlpineSnow(def, tx, ty), { lo: 0.16, hi: 0.40 });
      }
    } else if (isAlpine && soft.mountainSlate) {
      const slatePat = makeScaledPattern(ctx, soft.mountainSlate, 384);
      const nearWater = (wx, wy) => {
        const cx = Math.floor(wx / TILE);
        const cy = Math.floor(wy / TILE);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (isWater(def.grid[cy + dy]?.[cx + dx])) return true;
          }
        }
        return false;
      };
      for (const pr of (def.props || [])) {
        if (!ALPINE_ROCK_PROPS.has(pr.type) || nearWater(pr.x, pr.y)) continue;
        const padW = 320, padH = 240;
        const pad = canvasOf(padW, padH);
        const pg = pad.getContext('2d');
        const rg = pg.createRadialGradient(padW / 2, padH / 2, 24, padW / 2, padH / 2, padW / 2);
        rg.addColorStop(0, 'rgba(255, 255, 255, 0.50)');
        rg.addColorStop(0.62, 'rgba(255, 255, 255, 0.28)');
        rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        pg.fillStyle = rg;
        pg.fillRect(0, 0, padW, padH);
        pg.globalCompositeOperation = 'source-in';
        pg.fillStyle = slatePat;
        pg.fillRect(0, 0, padW, padH);
        ctx.drawImage(pad, Math.round(pr.x - padW / 2), Math.round(pr.y - padH / 2 + 12));
      }
    }

    // 1b. Coastal Sand Verges (C9F / C11F): Grass <-> Beach Sand apron around water coves
    const useCoastalSand = isCoastal && hasWater && Boolean(soft.wangGrassSand && soft.wangSandWater);
    if (useCoastalSand) {
      const isCoastalBasin = (tx, ty) => {
        const v = def.grid[ty]?.[tx];
        if (isWater(v)) return true;
        if (v === T.PATH) return false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (isWater(def.grid[ty + dy]?.[tx + dx])) return true;
          }
        }
        return false;
      };
      drawFeatheredDualWangLayer(ctx, def.w, def.h, soft.wangGrassSand, isCoastalBasin, { lo: 0.16, hi: 0.40 });
    }

    // 1c. Concise Feathered Grass <-> Koholint Packed-Earth Roads + Smooth Non-Repeating Dirt Interior
    if (hasPath) {
      drawFeatheredDualWangLayer(ctx, def.w, def.h, soft.wangGrassDirt, (tx, ty) => def.grid[ty]?.[tx] === T.PATH, { lo: 0.16, hi: 0.40 });
      // Calm velvety non-repeating packed-earth interior over road centers (eliminates cloned 128px pebble dots!)
      const calmRoadMask = buildFeatheredUnionMask(def.w, def.h, def.grid, isPath, 24, 24, 16, 12);
      const calmDirtPat = makeScaledPattern(ctx, soft.dirt, 512);
      paintThroughMask(ctx, fullW, fullH, calmDirtPat, calmRoadMask, 0.72);
      const isP = (x, y) => def.grid[y]?.[x] === T.PATH;
      const isPlaza = (v, tx, ty) => {
        if (v !== T.PATH) return false;
        return (
          (isP(tx + 1, ty) && isP(tx, ty + 1) && isP(tx + 1, ty + 1)) ||
          (isP(tx - 1, ty) && isP(tx, ty + 1) && isP(tx - 1, ty + 1)) ||
          (isP(tx + 1, ty) && isP(tx, ty - 1) && isP(tx + 1, ty - 1)) ||
          (isP(tx - 1, ty) && isP(tx, ty - 1) && isP(tx - 1, ty - 1))
        );
      };
      drawStorybookPathDetails(ctx, def, isPlaza, seedBase);
      // 1c-alpine. Subtle v1.1.0 DirtPath <-> MountainSlate gravel verges where Alpine roads touch slate ridges
      if (isAlpine && soft.wangDirtSlate) {
        const vergeLayer = canvasOf(fullW, fullH);
        const vg = vergeLayer.getContext('2d');
        drawDualWangLayer(vg, def.w, def.h, soft.wangDirtSlate, (tx, ty) => shouldPlaceAlpineSlate(def, tx, ty), { skipZero: true });
        const pathClip = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, 10, 26, 16);
        vg.globalCompositeOperation = 'destination-in';
        vg.drawImage(pathClip, 0, 0);
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(vergeLayer, 0, 0);
        ctx.restore();
      }
    }

    // 1c-plaza. Official v1.5.0 Path- & Moss-Aware Sculpted Cobblestone Plazas + Warm Sandstone Harmony & Mossy Edge
    if (soft.wangGrassCobble) {
      const isCobbleCell = (tx, ty) => shouldPlaceCobblePlaza(def, tx, ty);
      const hasCobble = def.grid.some((row, ty) => row.some((_, tx) => isCobbleCell(tx, ty)));
      if (hasCobble) {
        const curbOuter = buildUnionCanvasMask(def.w, def.h, def.grid, (_v, tx, ty) => isCobbleCell(tx, ty), 2, 26, 16);
        paintThroughMask(ctx, fullW, fullH, 'rgba(28, 34, 46, 0.24)', curbOuter, 1.0);
      }
      drawPathAwareCobbleWangLayer(
        ctx,
        def.w,
        def.h,
        soft.wangGrassCobble,
        def.grid,
        isCobbleCell,
        isMoss,
      );
      if (hasCobble) {
        // Warm sunlit sandstone glaze harmonizes pale cobble naturally into emerald meadows
        const plazaInner = buildFeatheredUnionMask(def.w, def.h, def.grid, (_v, tx, ty) => isCobbleCell(tx, ty), 10, 22, 14, 10);
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        paintThroughMask(ctx, fullW, fullH, 'rgba(222, 194, 142, 0.28)', plazaInner, 1.0);
        ctx.restore();
        // Tuck soft grass tufts organically around outer cobble corners
        if (soft.grassTuft) {
          for (let ty = 1; ty < def.h - 1; ty++) {
            for (let tx = 1; tx < def.w - 1; tx++) {
              if (!isCobbleCell(tx, ty)) continue;
              const info = classifyCellEdges(def.grid, tx, ty, (_v, x, y) => isCobbleCell(x, y));
              const x0 = tx * TILE;
              const y0 = ty * TILE;
              if (info.outerTL && def.grid[ty - 1]?.[tx] !== T.PATH && def.grid[ty]?.[tx - 1] !== T.PATH) {
                ctx.drawImage(soft.grassTuft, x0 - 4, y0 - 2, 34, 28);
              }
              if (info.outerTR && def.grid[ty - 1]?.[tx] !== T.PATH && def.grid[ty]?.[tx + 1] !== T.PATH) {
                ctx.drawImage(soft.grassTuft, x0 + TILE - 30, y0 - 2, 34, 28);
              }
              if (info.outerBL && def.grid[ty + 1]?.[tx] !== T.PATH && def.grid[ty]?.[tx - 1] !== T.PATH) {
                ctx.drawImage(soft.grassTuft, x0 - 2, y0 + TILE - 22, 34, 28);
              }
              if (info.outerBR && def.grid[ty + 1]?.[tx] !== T.PATH && def.grid[ty]?.[tx + 1] !== T.PATH) {
                ctx.drawImage(soft.grassTuft, x0 + TILE - 32, y0 + TILE - 22, 34, 28);
              }
            }
          }
        }
      }
    }

    // 1d. P2.6 Grass <-> Water / Beach Sand <-> Water Organic Embankments & Seafoam Basins (path-safe!)
    if (hasWater) {
      const waterSheet = useCoastalSand ? soft.wangSandWater : soft.wangGrassWater;
      drawPathAwareWaterWangLayer(ctx, def.w, def.h, waterSheet, def.grid, { useCoastalSand });
    }

    // Subtle chapter mood harmonization & golden-hour dapple (preserves Wang crispness!)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isVillage ? 0.05 : isAlpine ? 0.17 : isWoodland ? 0.11 : 0.13;
    ctx.fillStyle = isAlpine ? '#6f8e88' : profile.base;
    ctx.fillRect(0, 0, fullW, fullH);
    ctx.restore();

    for (let i = 0; i < Math.round(def.w * def.h * 0.08); i++) {
      const cx = hash2(i, 1, seedBase) * fullW;
      const cy = hash2(i, 2, seedBase) * fullH;
      const rad = 240 + hash2(i, 3, seedBase) * 320;
      const warm = i % 2 === 0;
      const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, rad);
      g.addColorStop(0, warm ? 'rgba(255, 252, 178, 0.075)' : 'rgba(36, 72, 34, 0.065)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    const sunGrade = ctx.createLinearGradient(0, 0, fullW, fullH);
    sunGrade.addColorStop(0, 'rgba(255, 246, 196, 0.065)');
    sunGrade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    sunGrade.addColorStop(1, 'rgba(20, 52, 40, 0.075)');
    ctx.fillStyle = sunGrade;
    ctx.fillRect(0, 0, fullW, fullH);
  } else {
  const baseImg = (isAlpine && soft.mountainSlate)
    ? soft.mountainSlate
    : isWoodland ? soft.forest : soft.meadow;
  const basePat = makeScaledPattern(ctx, baseImg, 512);
  ctx.fillStyle = basePat;
  ctx.fillRect(0, 0, fullW, fullH);

  // Subtle chapter mood harmonization (keeps Village grass & P5 certified tiles crisp & vibrant)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = isVillage ? 0.06 : isAlpine ? 0.10 : isWoodland ? 0.14 : 0.16;
  ctx.fillStyle = profile.base;
  ctx.fillRect(0, 0, fullW, fullH);
  ctx.restore();

  // Gentle large-scale sunlit dapple variation + golden-hour sunlight wash
  for (let i = 0; i < Math.round(def.w * def.h * 0.10); i++) {
    const cx = hash2(i, 1, seedBase) * fullW;
    const cy = hash2(i, 2, seedBase) * fullH;
    const rad = 240 + hash2(i, 3, seedBase) * 320;
    const warm = i % 2 === 0;
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, rad);
    g.addColorStop(0, warm ? 'rgba(255, 252, 178, 0.085)' : 'rgba(36, 72, 34, 0.075)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  const sunGrade = ctx.createLinearGradient(0, 0, fullW, fullH);
  sunGrade.addColorStop(0, 'rgba(255, 246, 196, 0.07)');
  sunGrade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  sunGrade.addColorStop(1, 'rgba(20, 52, 40, 0.08)');
  ctx.fillStyle = sunGrade;
  ctx.fillRect(0, 0, fullW, fullH);

  // ---------- 2. Concise 1:1 Smooth Packed-Earth Paths (Alpine / Non-Wang Maps) ----------
  if (hasPath) {
    const PATH_INSET = 12;
    const PATH_OUTER_R = 36;
    const PATH_INNER_R = 24;

    // 2a. Soft outer contact shadow + crisp recessed stone-earth curb rim
    const turfShadowMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET - 8, PATH_OUTER_R + 8, PATH_INNER_R);
    paintThroughMask(ctx, fullW, fullH, 'rgba(28, 36, 32, 0.18)', turfShadowMask, 1.0);

    const outerGrooveMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET - 3, PATH_OUTER_R + 3, PATH_INNER_R);
    paintThroughMask(ctx, fullW, fullH, 'rgba(92, 66, 40, 0.48)', outerGrooveMask, 1.0);

    // 2b. 100%-opaque calm Koholint packed-earth interior
    const pathMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET, PATH_OUTER_R, PATH_INNER_R);
    const dirtPat = makeScaledPattern(ctx, soft.dirt, 512);
    paintThroughMask(ctx, fullW, fullH, dirtPat, pathMask, 1.0);

    // 2c. Storybook stepping flagstones & worn avenue camber (zero cobble mosaic!)
    const isP = (x, y) => def.grid[y]?.[x] === T.PATH;
    const isPlaza = (v, tx, ty) => {
      if (v !== T.PATH) return false;
      return (
        (isP(tx + 1, ty) && isP(tx, ty + 1) && isP(tx + 1, ty + 1)) ||
        (isP(tx - 1, ty) && isP(tx, ty + 1) && isP(tx - 1, ty + 1)) ||
        (isP(tx + 1, ty) && isP(tx, ty - 1) && isP(tx + 1, ty - 1)) ||
        (isP(tx - 1, ty) && isP(tx, ty - 1) && isP(tx - 1, ty - 1))
      );
    };
    drawStorybookPathDetails(ctx, def, isPlaza, seedBase);
  }

  // ---------- 3. 1:1 Crisp Sculpted Water Basins, Dual Seafoam & North Cliff Banks ----------
  if (hasWater) {
    const W_INSET = 8;
    const W_OUTER_R = 44;
    const W_INNER_R = 26;

    // 3.0 Sunlit golden-ivory coastal sand shoreline apron on C9F / C11F coves (P5 Tile_Beach_Sand)
    if (isCoastal && soft.beachSand) {
      const beachMask = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, W_INSET - 44, W_OUTER_R + 34, W_INNER_R);
      const sandPat = makeScaledPattern(ctx, soft.beachSand, 384);
      paintThroughMask(ctx, fullW, fullH, sandPat, beachMask, 0.96);
    }

    // 3a. Crisp 8px sculpted stone-earth outer bank curb (replaces blurry 1/4-res brown halo)
    const bankOuter = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, W_INSET - 8, W_OUTER_R + 7, W_INNER_R);
    const bankCurb = canvasOf(fullW, fullH);
    const bcg = bankCurb.getContext('2d');
    bcg.drawImage(bankOuter, 0, 0);
    bcg.globalCompositeOperation = 'source-in';
    bcg.fillStyle = '#5c4b30';
    bcg.fillRect(0, 0, fullW, fullH);
    ctx.drawImage(bankCurb, 0, 0);

    const bankLip = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, W_INSET - 4, W_OUTER_R + 3, W_INNER_R);
    const lipLayer = canvasOf(fullW, fullH);
    const lpg = lipLayer.getContext('2d');
    lpg.drawImage(bankLip, 0, 0);
    lpg.globalCompositeOperation = 'source-in';
    lpg.fillStyle = '#927950';
    lpg.fillRect(0, 0, fullW, fullH);
    ctx.drawImage(lipLayer, 0, 0);

    // 3b. 100%-opaque sunlit turquoise water caustics inside crisp rounded pond contour
    const waterMask = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, W_INSET, W_OUTER_R, W_INNER_R);
    const waterPat = makeScaledPattern(ctx, soft.water, 384);
    paintThroughMask(ctx, fullW, fullH, waterPat, waterMask, 1.0);

    // 3c. Crisp layered depth shading: aqua shallow shelf + deep cerulean center + dual seafoam contour
    const deepMask = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, W_INSET + 26, Math.max(12, W_OUTER_R - 18), Math.max(10, W_INNER_R - 8));
    const deepLayer = canvasOf(fullW, fullH);
    const dg = deepLayer.getContext('2d');
    dg.drawImage(deepMask, 0, 0);
    dg.globalCompositeOperation = 'source-in';
    dg.fillStyle = 'rgba(12, 82, 144, 0.24)';
    dg.fillRect(0, 0, fullW, fullH);
    ctx.drawImage(deepLayer, 0, 0);

    // Crisp outer + inner hand-inked seafoam waterline contours (clipped strictly inside pond)
    const drawWaterRimRing = (insetPx, color) => {
      const outerM = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, insetPx, Math.max(8, W_OUTER_R - (insetPx - W_INSET)), Math.max(8, W_INNER_R - (insetPx - W_INSET)));
      const innerM = buildUnionCanvasMask(def.w, def.h, def.grid, isWater, insetPx + 4, Math.max(6, W_OUTER_R - (insetPx + 4 - W_INSET)), Math.max(6, W_INNER_R - (insetPx + 4 - W_INSET)));
      const ring = canvasOf(fullW, fullH);
      const rg = ring.getContext('2d');
      rg.drawImage(outerM, 0, 0);
      rg.globalCompositeOperation = 'destination-out';
      rg.drawImage(innerM, 0, 0);
      rg.globalCompositeOperation = 'source-in';
      rg.fillStyle = color;
      rg.fillRect(0, 0, fullW, fullH);
      ctx.drawImage(ring, 0, 0);
    };
    drawWaterRimRing(W_INSET + 2, 'rgba(224, 250, 244, 0.72)');
    drawWaterRimRing(W_INSET + 12, 'rgba(176, 240, 246, 0.36)');

    // 3d. Crisp 2.5D overhanging grassy-rock NORTH cliff bank along exposed north pond rims
    const bankImg = soft.cliffBank;
    const bankW = bankImg.width;
    const bankH = bankImg.height;
    const drawBankH = 104;
    for (let ty = 0; ty < def.h; ty++) {
      for (let tx = 0; tx < def.w; tx++) {
        if (!isWater(def.grid[ty][tx])) continue;
        const info = classifyCellEdges(def.grid, tx, ty, isWater);
        if (info.n) continue; // Only exposed north shoreline gets the front-facing cliff wall
        const x0 = tx * TILE;
        const y0 = ty * TILE;
        const leftTrim = info.outerTL ? 24 : 0;
        const rightTrim = info.outerTR ? 24 : 0;
        const segX = x0 + leftTrim;
        const segW = TILE - leftTrim - rightTrim;
        const topY = y0 - 22;

        ctx.save();
        // Clip cleanly inside rounded north bank width
        ctx.beginPath();
        ctx.rect(segX, topY, segW, drawBankH + 14);
        ctx.clip();
        const srcX = (segX % bankW + bankW) % bankW;
        const firstW = Math.min(segW, bankW - srcX);
        ctx.drawImage(bankImg, srcX, 0, firstW, bankH, segX, topY, firstW, drawBankH);
        if (firstW < segW) {
          ctx.drawImage(bankImg, 0, 0, segW - firstW, bankH, segX + firstW, topY, segW - firstW, drawBankH);
        }
        // Crisp foaming white splash line hugging the submerged cliff waterline
        const foamY = topY + drawBankH - 12;
        ctx.fillStyle = 'rgba(238, 253, 255, 0.72)';
        ctx.fillRect(segX, foamY, segW, 5);
        ctx.fillStyle = 'rgba(176, 242, 255, 0.42)';
        ctx.fillRect(segX, foamY + 5, segW, 6);
        ctx.restore();
      }
    }

    // 3e. Crisp overhanging turf tufts along East/West/South pond banks (from sf_grass_tuft)
    if (soft.grassTuft) {
      for (let ty = 0; ty < def.h; ty++) {
        for (let tx = 0; tx < def.w; tx++) {
          if (!isWater(def.grid[ty][tx])) continue;
          const info = classifyCellEdges(def.grid, tx, ty, isWater);
          const x0 = tx * TILE;
          const y0 = ty * TILE;
          if (!info.w && !isPath(def.grid[ty]?.[tx - 1])) {
            ctx.drawImage(soft.grassTuft, x0 - 16, y0 + 28, 38, 34);
          }
          if (!info.e && !isPath(def.grid[ty]?.[tx + 1])) {
            ctx.drawImage(soft.grassTuft, x0 + TILE - 22, y0 + 36, 38, 34);
          }
          if (!info.s && !isPath(def.grid[ty + 1]?.[tx])) {
            ctx.drawImage(soft.grassTuft, x0 + 38, y0 + TILE - 18, 44, 34);
          }
        }
      }
    }
  }
  }

  // ---------- 3.5. Option A 2.5D Multi-Tier Cliffs, Unified SE Shadows, Base AO & Stone Stairs ----------
  const elevation = def.elevation || buildOutdoorElevation(def);
  def.elevation = elevation;
  if (elevation) {
    drawHeightTierCliffsAndShadows(ctx, def, elevation, soft);
  }

  // ---------- 4. Hand-Painted Meadow Wildflowers & Shoreline Mossy Boulders ----------
  const keepClear = (def.props || []).map((p) => ({
    x: p.x,
    y: p.y,
    r: p.type === 'house' || p.type === 'cottage' || p.type === 'cliff_plateau' ? 280
      : p.type === 'gate' || p.type === 'door' || p.type === 'doorlink' ? 210 : 125,
  }));
  const isClearOfProps = (wx, wy) => !keepClear.some((k) => Math.hypot(wx - k.x, wy - k.y) < k.r);

  if (soft.flowers.length) {
    const stairTileSet = new Set();
    for (const st of (elevation?.stairs || [])) {
      stairTileSet.add(`${st.tx},${st.ty}`);
      stairTileSet.add(`${st.tx},${st.ty + 1}`);
      stairTileSet.add(`${st.tx},${st.ty - 1}`);
    }
    for (let ty = 1; ty < def.h - 1; ty++) {
      for (let tx = 1; tx < def.w - 1; tx++) {
        const v = def.grid[ty][tx];
        if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
        if (elevation?.cliffEdgeTileSet?.has?.(`${tx},${ty}`) || stairTileSet.has(`${tx},${ty}`)) continue;
        // Skip cells immediately hugging a path/water edge so curb daisies stay clean & uncluttered
        const adjRoadOrWater =
          def.grid[ty - 1]?.[tx] === T.PATH || def.grid[ty + 1]?.[tx] === T.PATH ||
          def.grid[ty]?.[tx - 1] === T.PATH || def.grid[ty]?.[tx + 1] === T.PATH ||
          isWater(def.grid[ty - 1]?.[tx]) || isWater(def.grid[ty + 1]?.[tx]);
        const isFlowerCell = v === T.FLOWER;
        const h = hash2(tx, ty, seedBase + 71);
        if (!isFlowerCell && (adjRoadOrWater || h > 0.05)) continue;

        const wx = tx * TILE + 30 + hash2(tx, ty, seedBase + 73) * 68;
        const wy = ty * TILE + 30 + hash2(tx, ty, seedBase + 79) * 68;
        if (!isClearOfProps(wx, wy)) continue;

        const img = soft.flowers[Math.floor(hash2(tx, ty, seedBase + 83) * soft.flowers.length)];
        const sz = (isFlowerCell ? 54 : 42) + hash2(tx, ty, seedBase + 89) * 16;
        ctx.save();
        ctx.globalAlpha = 0.96;
        ctx.drawImage(img, wx - sz / 2, wy - sz / 2, sz, sz);
        ctx.restore();
      }
    }
  }

  if (hasWater && (soft.rockMoss || soft.rockSmall)) {
    for (let ty = 1; ty < def.h - 1; ty++) {
      for (let tx = 1; tx < def.w - 1; tx++) {
        const v = def.grid[ty][tx];
        if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
        const adjW = isWater(def.grid[ty - 1]?.[tx]) || isWater(def.grid[ty + 1]?.[tx]) ||
          isWater(def.grid[ty]?.[tx - 1]) || isWater(def.grid[ty]?.[tx + 1]);
        if (!adjW || hash2(tx, ty, seedBase + 97) > 0.16) continue;

        const wx = tx * TILE + 64 + (hash2(tx, ty, seedBase + 101) - 0.5) * 38;
        const wy = ty * TILE + 64 + (hash2(tx, ty, seedBase + 103) - 0.5) * 38;
        if (!isClearOfProps(wx, wy)) continue;

        const useBig = hash2(tx, ty, seedBase + 107) > 0.45 && soft.rockMoss;
        const img = useBig ? soft.rockMoss : (soft.rockSmall || soft.rockMoss);
        const sz = useBig ? 72 : 52;
        ctx.save();
        ctx.globalAlpha = 0.96;
        ctx.drawImage(img, wx - sz / 2, wy - sz / 2, sz, sz);
        ctx.restore();
      }
    }
  }
}
