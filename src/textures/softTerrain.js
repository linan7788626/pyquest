// ============================================================
// Nintendo-Grade 1:1 Crisp Autotile Overworld Terrain Renderer
// Replaces 1/4-res alpha-feathered blurs with full-resolution physical curbs:
//   1. Certified v0.17.0 seamless grass/woodland/dirt/cobble/water at 1:1 res
//   2. Sharp rounded-union Path2D road shapes (alpha=1.0, zero ghost stones!)
//   3. 1:1 9-slice curb stones, recessed soil groove & overlapping grass/daisy
//      tufts stamped strictly along exposed road edges & corners (never across
//      L/T/+ intersections!)
//   4. 1:1 crisp rounded pond basins with dual vector seafoam contours,
//      north grassy-rock cliff walls & sculpted east/west/south turf rims
// ============================================================
import { T } from '../data/maps.js';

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
  if (isWoodland) return v !== T.FLOWER;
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

/**
 * Stamp 1:1 crisp hand-painted 9-slice curb stones & overlapping grass/daisy tufts
 * strictly along exposed perimeter edges & corners (never across T/+ road intersections!).
 */
function stampPathCurbBorders(ctx, def, isPath, autotilePath, grassTuft, rockSmall, seedBase) {
  if (!autotilePath) return;
  const sw = autotilePath.width;   // 384
  const sh = autotilePath.height;  // 384
  // Calibrated outer rim slices of Autotile_Overworld_Path_9Slice (cropped to exact content rect):
  // Outer 66px holds the crisp grass/daisy tufts + soil rim + outer border curb stones.
  const CORNER_SRC = Math.round(sw * 0.25); // 96
  const EDGE_SRC_D = Math.round(sw * 0.20); // 77 (depth from outer edge into border stones)
  const EDGE_SRC_L = sw - CORNER_SRC * 2;   // 192 (middle straight span)

  // World dimensions for stamped curb pieces:
  // Path interior edge sits at `INSET = 10px` from tile boundary.
  // Curb straddles the boundary: extends 14px outside into grass (daisy tufts) and 38px inward (curb stones).
  const INSET = 10;
  const OUT_EXT = 14;
  const IN_EXT = 36;
  const BAND = OUT_EXT + IN_EXT; // 50px crisp curb band
  const CORNER_W = 84;           // 84x84 crisp rounded corner patch
  const CORNER_TRIM = 46;

  // Build an offscreen curb-only canvas so we can punch out adjacent road interiors cleanly
  // (guarantees zero curb overlap across any L/T/+ junction!).
  const fullW = def.w * TILE;
  const fullH = def.h * TILE;
  const curbC = canvasOf(fullW, fullH);
  const cg = curbC.getContext('2d');
  cg.imageSmoothingEnabled = true;
  cg.imageSmoothingQuality = 'high';

  const drawEdgeStrip = (srcX, srcY, srcW, srcH, dx, dy, dw, dh) => {
    if (dw <= 2 || dh <= 2) return;
    cg.drawImage(autotilePath, srcX, srcY, srcW, srcH, dx, dy, dw, dh);
  };

  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (!isPath(def.grid[ty][tx], tx, ty)) continue;
      const info = classifyCellEdges(def.grid, tx, ty, isPath);
      const x0 = tx * TILE;
      const y0 = ty * TILE;

      // 1. Straight exposed perimeter curbs (trimmed where convex corners take over)
      if (!info.n) {
        const sx0 = x0 + (info.outerTL ? CORNER_TRIM : 0);
        const sx1 = x0 + TILE - (info.outerTR ? CORNER_TRIM : 0);
        drawEdgeStrip(CORNER_SRC, 0, EDGE_SRC_L, EDGE_SRC_D, sx0, y0 + INSET - OUT_EXT, sx1 - sx0, BAND);
      }
      if (!info.s) {
        const sx0 = x0 + (info.outerBL ? CORNER_TRIM : 0);
        const sx1 = x0 + TILE - (info.outerBR ? CORNER_TRIM : 0);
        drawEdgeStrip(CORNER_SRC, sh - EDGE_SRC_D, EDGE_SRC_L, EDGE_SRC_D, sx0, y0 + TILE - INSET - IN_EXT, sx1 - sx0, BAND);
      }
      if (!info.w) {
        const sy0 = y0 + (info.outerTL ? CORNER_TRIM : 0);
        const sy1 = y0 + TILE - (info.outerBL ? CORNER_TRIM : 0);
        drawEdgeStrip(0, CORNER_SRC, EDGE_SRC_D, EDGE_SRC_L, x0 + INSET - OUT_EXT, sy0, BAND, sy1 - sy0);
      }
      if (!info.e) {
        const sy0 = y0 + (info.outerTR ? CORNER_TRIM : 0);
        const sy1 = y0 + TILE - (info.outerBR ? CORNER_TRIM : 0);
        drawEdgeStrip(sw - EDGE_SRC_D, CORNER_SRC, EDGE_SRC_D, EDGE_SRC_L, x0 + TILE - INSET - IN_EXT, sy0, BAND, sy1 - sy0);
      }

      // 2. Convex outer rounded corners (96x96 hand-inked corner stones + daisy tufts)
      if (info.outerTL) {
        cg.drawImage(autotilePath, 0, 0, CORNER_SRC, CORNER_SRC, x0 + INSET - OUT_EXT, y0 + INSET - OUT_EXT, CORNER_W, CORNER_W);
      }
      if (info.outerTR) {
        cg.drawImage(autotilePath, sw - CORNER_SRC, 0, CORNER_SRC, CORNER_SRC, x0 + TILE - INSET + OUT_EXT - CORNER_W, y0 + INSET - OUT_EXT, CORNER_W, CORNER_W);
      }
      if (info.outerBL) {
        cg.drawImage(autotilePath, 0, sh - CORNER_SRC, CORNER_SRC, CORNER_SRC, x0 + INSET - OUT_EXT, y0 + TILE - INSET + OUT_EXT - CORNER_W, CORNER_W, CORNER_W);
      }
      if (info.outerBR) {
        cg.drawImage(autotilePath, sw - CORNER_SRC, sh - CORNER_SRC, CORNER_SRC, CORNER_SRC, x0 + TILE - INSET + OUT_EXT - CORNER_W, y0 + TILE - INSET + OUT_EXT - CORNER_W, CORNER_W, CORNER_W);
      }
    }
  }

  // Punch out the deep interior core of connected roads so inner road junctions stay 100% seamless
  // (leaves the outer 34px curb ring untouched while guaranteeing zero curb bars across T/+ roads!)
  cg.save();
  cg.globalCompositeOperation = 'destination-out';
  const coreMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, INSET + 32, 22, 16);
  cg.drawImage(coreMask, 0, 0);
  // Also clip away any curb pixels that would spill into water cells
  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (isWater(def.grid[ty][tx])) cg.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    }
  }
  cg.restore();

  ctx.drawImage(curbC, 0, 0);

  // 3. Concave inner-bend keystones (crisp grass tuft + accent pebble tucked right into L/T/+ elbows)
  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (!isPath(def.grid[ty][tx], tx, ty)) continue;
      const info = classifyCellEdges(def.grid, tx, ty, isPath);
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      const elbows = [
        [info.innerTL, x0 - 4, y0 - 4],
        [info.innerTR, x0 + TILE + 4, y0 - 4],
        [info.innerBL, x0 - 4, y0 + TILE + 4],
        [info.innerBR, x0 + TILE + 4, y0 + TILE + 4],
      ];
      for (const [hasElbow, ex, ey] of elbows) {
        if (!hasElbow) continue;
        const gtx = Math.floor(ex / TILE);
        const gty = Math.floor(ey / TILE);
        if (isWater(def.grid[gty]?.[gtx])) continue;
        if (rockSmall && hash2(tx, ty, seedBase + 19) < 0.65) {
          ctx.drawImage(rockSmall, ex - 22, ey - 18, 44, 36);
        }
        if (grassTuft) {
          ctx.drawImage(grassTuft, ex - 28, ey - 26, 56, 48);
        }
      }
    }
  }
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
    grassTuft: get('sf_grass_tuft'),
    mountainSlate: get('sf_tile_mountain_slate'),
    beachSand: get('sf_tile_beach_sand'),
    flowers: [get('sf_flower_yellow'), get('sf_flower_pink'), get('sf_flower_white')].filter(Boolean),
    rockMoss: get('sf_rock_moss'),
    rockSmall: get('sf_rock_small'),
    wangGrassDirt: get('sf_wang_grass_dirt'),
    wangGrassWater: get('sf_wang_grass_water'),
    wangSandWater: get('sf_wang_sand_water'),
    wangGrassSand: get('sf_wang_grass_sand'),
    wangGrassMoss: get('sf_wang_grass_moss'),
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
  const useWangOverworld = !isAlpine && Boolean(soft.wangGrassDirt && soft.wangGrassWater);

  if (useWangOverworld) {
    // 1a. Seamless P2.6 Grass Base + Organic Woodland Moss Glades (applies to Ch. 1 Village & Ch. 2-11!)
    const treeCells = new Set();
    for (const pr of (def.props || [])) {
      if (pr.type !== 'tree') continue;
      const tx = Math.floor(pr.x / TILE);
      const ty = Math.floor(pr.y / TILE);
      treeCells.add(`${tx},${ty}`);
    }
    const isMoss = (tx, ty) => shouldPlaceOutdoorMoss(def.grid, treeCells, tx, ty, { isWoodland });
    if (soft.wangGrassMoss) {
      drawDualWangLayer(ctx, def.w, def.h, soft.wangGrassMoss, isMoss, { skipZero: false });
    } else {
      drawDualWangLayer(ctx, def.w, def.h, soft.wangGrassDirt, () => false, { skipZero: false });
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
      drawDualWangLayer(ctx, def.w, def.h, soft.wangGrassSand, isCoastalBasin, { skipZero: true });
    }

    // 1c. P2.6 Grass <-> DirtPath Curbed Roads + Harmonized Feathered Cobblestone Avenue Cores
    if (hasPath) {
      drawDualWangLayer(ctx, def.w, def.h, soft.wangGrassDirt, (tx, ty) => def.grid[ty]?.[tx] === T.PATH, { skipZero: true });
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
      const plazaMask = buildFeatheredUnionMask(def.w, def.h, def.grid, isPlaza, 30, 26, 18, 12);
      const cobblePat = makeScaledPattern(ctx, soft.cobble, 224);
      paintThroughMask(ctx, fullW, fullH, cobblePat, plazaMask, 0.56);
    }

    // 1d. P2.6 Grass <-> Water / Beach Sand <-> Water Organic Embankments & Seafoam Basins
    if (hasWater) {
      const waterSheet = useCoastalSand ? soft.wangSandWater : soft.wangGrassWater;
      drawDualWangLayer(ctx, def.w, def.h, waterSheet, (tx, ty) => isWater(def.grid[ty]?.[tx]), { skipZero: true });
    }

    // Subtle chapter mood harmonization & golden-hour dapple (preserves Wang crispness!)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isVillage ? 0.05 : isWoodland ? 0.11 : 0.13;
    ctx.fillStyle = profile.base;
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

  // ---------- 2. 1:1 Crisp Physical Dirt Paths & Cobblestone Avenues (ZERO Blur!) ----------
  if (hasPath) {
    const PATH_INSET = 10;
    const PATH_OUTER_R = 34;
    const PATH_INNER_R = 22;

    // 2a. Soft outer turf contact shadow + recessed earth lip (seats 9-slice curb organically into meadow)
    const turfShadowMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET - 11, PATH_OUTER_R + 10, PATH_INNER_R);
    ctx.save();
    const turfLayer = canvasOf(fullW, fullH);
    const tg = turfLayer.getContext('2d');
    tg.drawImage(turfShadowMask, 0, 0);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = 'rgba(32, 54, 24, 0.14)';
    tg.fillRect(0, 0, fullW, fullH);
    ctx.drawImage(turfLayer, 0, 0);
    ctx.restore();

    const outerGrooveMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET - 4, PATH_OUTER_R + 4, PATH_INNER_R);
    ctx.save();
    const grooveLayer = canvasOf(fullW, fullH);
    const gg = grooveLayer.getContext('2d');
    gg.drawImage(outerGrooveMask, 0, 0);
    gg.globalCompositeOperation = 'source-in';
    gg.fillStyle = 'rgba(58, 38, 18, 0.42)';
    gg.fillRect(0, 0, fullW, fullH);
    ctx.drawImage(grooveLayer, 0, 0);
    ctx.restore();

    // 2b. 100%-opaque crisp stepping-stone dirt road interior (narrow footpaths & plaza underlay)
    const pathMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPath, PATH_INSET, PATH_OUTER_R, PATH_INNER_R);
    const dirtPat = makeScaledPattern(ctx, soft.dirt, 384);
    paintThroughMask(ctx, fullW, fullH, dirtPat, pathMask, 1.0);

    // 2c. 100%-opaque crisp cobblestones on 2-tile-wide main avenues & plazas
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
    const plazaMask = buildUnionCanvasMask(def.w, def.h, def.grid, isPlaza, PATH_INSET + 2, PATH_OUTER_R - 2, PATH_INNER_R);
    const cobblePat = makeScaledPattern(ctx, soft.cobble, 384);
    paintThroughMask(ctx, fullW, fullH, cobblePat, plazaMask, 1.0);

    // 2d. 1:1 Hand-inked 9-slice curb stones & overlapping grass/daisy tufts along ONLY exposed edges!
    stampPathCurbBorders(ctx, def, isPath, soft.autotilePath, soft.grassTuft, soft.rockSmall, seedBase);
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

  // ---------- 4. Hand-Painted Meadow Wildflowers & Shoreline Mossy Boulders ----------
  const keepClear = (def.props || []).map((p) => ({
    x: p.x,
    y: p.y,
    r: p.type === 'house' || p.type === 'cottage' || p.type === 'cliff_plateau' ? 280
      : p.type === 'gate' || p.type === 'door' || p.type === 'doorlink' ? 210 : 125,
  }));
  const isClearOfProps = (wx, wy) => !keepClear.some((k) => Math.hypot(wx - k.x, wy - k.y) < k.r);

  if (soft.flowers.length) {
    for (let ty = 1; ty < def.h - 1; ty++) {
      for (let tx = 1; tx < def.w - 1; tx++) {
        const v = def.grid[ty][tx];
        if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
        // Skip cells immediately hugging a path/water edge so curb daisies stay clean & uncluttered
        const adjRoadOrWater =
          def.grid[ty - 1]?.[tx] === T.PATH || def.grid[ty + 1]?.[tx] === T.PATH ||
          def.grid[ty]?.[tx - 1] === T.PATH || def.grid[ty]?.[tx + 1] === T.PATH ||
          isWater(def.grid[ty - 1]?.[tx]) || isWater(def.grid[ty + 1]?.[tx]);
        const isFlowerCell = v === T.FLOWER;
        const h = hash2(tx, ty, seedBase + 71);
        if (!isFlowerCell && (adjRoadOrWater || h > 0.12)) continue;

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
        if (!adjW || hash2(tx, ty, seedBase + 97) > 0.28) continue;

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
