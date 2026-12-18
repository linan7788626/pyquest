// ============================================================
// Soft-Fantasy Overworld Ground, Rounded Paths & Smooth Shoreline Renderer
// Replaces blocky 128px grid clips and rigid cliff strips with:
//   1. Seamless painterly grass/forest/dirt/cobble/water materials
//   2. Morphological smooth rounded paths (with cobblestone plazas)
//   3. Smooth curved water basins with pixel-accurate 2.5D grassy-rock
//      north cliff banks, mossy embankments, depth gradient & seafoam
//   4. Deterministic meadow wildflower & shoreline mossy boulder decals
// ============================================================
import { T } from '../data/maps.js';

const TILE = 128;
const SUB = 4; // 1/4 resolution field (32px per tile) -> fast (<10ms) & silky smooth
const SUB_TILE = TILE / SUB; // 32

const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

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

/** Smooth 2D value noise in [-1, 1] for subtle organic edge wobble */
function valueNoise2D(x, y, seed = 7) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return ((a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 2 - 1;
}

/** Fast separable 1D box blur (O(W*H) independent of radius) */
function boxBlurH(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = src[row] * (r + 1);
    for (let i = 1; i <= r; i++) sum += src[row + Math.min(w - 1, i)];
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum * inv;
      const addIdx = Math.min(w - 1, x + r + 1);
      const subIdx = Math.max(0, x - r);
      sum += src[row + addIdx] - src[row + subIdx];
    }
  }
}

function boxBlurV(src, dst, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let sum = src[x] * (r + 1);
    for (let i = 1; i <= r; i++) sum += src[Math.min(h - 1, i) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      const addY = Math.min(h - 1, y + r + 1);
      const subY = Math.max(0, y - r);
      sum += src[addY * w + x] - src[subY * w + x];
    }
  }
}

/** 3-pass separable box blur ≈ Gaussian blur (smooth morphological rounding!) */
function smoothField(field, w, h, radius) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(field);
  for (let pass = 0; pass < 3; pass++) {
    boxBlurH(out, tmp, w, h, radius);
    boxBlurV(tmp, out, w, h, radius);
  }
  return out;
}

/** Build a binary occupancy field at 1/4 resolution from `def.grid` */
function buildOccupancy(def, predicate) {
  const sw = def.w * SUB_TILE;
  const sh = def.h * SUB_TILE;
  const field = new Float32Array(sw * sh);
  for (let ty = 0; ty < def.h; ty++) {
    const row = def.grid[ty];
    for (let tx = 0; tx < def.w; tx++) {
      if (!predicate(row[tx])) continue;
      const y0 = ty * SUB_TILE;
      const x0 = tx * SUB_TILE;
      for (let py = 0; py < SUB_TILE; py++) {
        field.fill(1, (y0 + py) * sw + x0, (y0 + py) * sw + x0 + SUB_TILE);
      }
    }
  }
  return { field, sw, sh };
}

/** Paint a masked pattern layer cleanly from a 1/4-res alpha canvas */
function compositeMaskedPattern(ctx, fullW, fullH, pattern, maskSmallCanvas, alpha = 1) {
  const layer = canvasOf(fullW, fullH);
  const lg = layer.getContext('2d');
  lg.imageSmoothingEnabled = true;
  lg.imageSmoothingQuality = 'high';
  lg.drawImage(maskSmallCanvas, 0, 0, fullW, fullH);
  lg.globalCompositeOperation = 'source-in';
  lg.fillStyle = pattern;
  lg.fillRect(0, 0, fullW, fullH);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer, 0, 0);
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
    flowers: [get('sf_flower_yellow'), get('sf_flower_pink'), get('sf_flower_white')].filter(Boolean),
    rockMoss: get('sf_rock_moss'),
    rockSmall: get('sf_rock_small'),
  };
}

/**
 * Render rich Soft-Fantasy outdoor ground, organic rounded dirt/cobble paths,
 * smoothly rounded ponds with curved 2.5D grassy-rock cliff banks, seafoam, and decals.
 */
export function drawSoftFantasyOutdoor(ctx, def, profile, soft) {
  const fullW = def.w * TILE;
  const fullH = def.h * TILE;
  const isWoodland = profile.material === 'forest';
  const isVillage = def.key === 'Village';

  // ---------- 1. Rich Painterly Meadow / Woodland Base ----------
  const baseImg = isWoodland ? soft.forest : soft.meadow;
  const basePat = makeScaledPattern(ctx, baseImg, 384);
  ctx.fillStyle = basePat;
  ctx.fillRect(0, 0, fullW, fullH);

  // Subtle chapter biome harmonization (Village stays sunlit lush green; later chapters get mood tint)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = isVillage ? 0.14 : isWoodland ? 0.24 : 0.28;
  ctx.fillStyle = profile.base;
  ctx.fillRect(0, 0, fullW, fullH);
  ctx.restore();

  // Large-scale organic sunlit meadow patches & cool dappled shade (eliminates any tile rhythm)
  const seedBase = def.key.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17);
  for (let i = 0; i < Math.round(def.w * def.h * 0.14); i++) {
    const cx = hash2(i, 1, seedBase) * fullW;
    const cy = hash2(i, 2, seedBase) * fullH;
    const rad = 220 + hash2(i, 3, seedBase) * 320;
    const warm = i % 2 === 0;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
    g.addColorStop(0, warm ? 'rgba(244, 250, 152, 0.12)' : 'rgba(42, 76, 36, 0.10)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // Whole-map golden-hour directional sunlight wash (warm upper-left -> cool lower-right)
  const sunGrade = ctx.createLinearGradient(0, 0, fullW, fullH);
  sunGrade.addColorStop(0, 'rgba(255, 246, 188, 0.085)');
  sunGrade.addColorStop(0.52, 'rgba(255, 255, 255, 0)');
  sunGrade.addColorStop(1, 'rgba(22, 54, 42, 0.095)');
  ctx.fillStyle = sunGrade;
  ctx.fillRect(0, 0, fullW, fullH);

  // ---------- 2. Build Smooth Morphological Water & Path Fields (1/4 Res) ----------
  const { field: waterRaw, sw, sh } = buildOccupancy(def, isWater);
  const hasWater = waterRaw.some((v) => v > 0);
  const waterBlur = hasWater ? smoothField(waterRaw, sw, sh, 9) : waterRaw;

  const { field: pathRaw } = buildOccupancy(def, (v) => v === T.PATH);
  const hasPath = pathRaw.some((v) => v > 0);
  const pathBlur = hasPath ? smoothField(pathRaw, sw, sh, 7) : pathRaw;

  // Main avenues (2-tile-wide roads & plazas, detected by any 2x2 PATH quad) get continuous
  // hand-painted cobblestones including outer bends; narrow 1-tile footpaths stay warm sandy dirt!
  const { field: plazaRaw } = buildOccupancy(def, () => false);
  if (hasPath) {
    const isP = (x, y) => def.grid[y]?.[x] === T.PATH;
    for (let ty = 0; ty < def.h; ty++) {
      for (let tx = 0; tx < def.w; tx++) {
        if (!isP(tx, ty)) continue;
        const in2x2 =
          (isP(tx + 1, ty) && isP(tx, ty + 1) && isP(tx + 1, ty + 1)) ||
          (isP(tx - 1, ty) && isP(tx, ty + 1) && isP(tx - 1, ty + 1)) ||
          (isP(tx + 1, ty) && isP(tx, ty - 1) && isP(tx + 1, ty - 1)) ||
          (isP(tx - 1, ty) && isP(tx, ty - 1) && isP(tx - 1, ty - 1));
        if (in2x2) {
          const y0 = ty * SUB_TILE, x0 = tx * SUB_TILE;
          for (let py = 0; py < SUB_TILE; py++) {
            plazaRaw.fill(1, (y0 + py) * sw + x0, (y0 + py) * sw + x0 + SUB_TILE);
          }
        }
      }
    }
  }
  const plazaBlur = hasPath ? smoothField(plazaRaw, sw, sh, 7) : plazaRaw;

  // ---------- 3. Organic Rounded Sandy-Dirt Paths & Cobblestone Plazas ----------
  if (hasPath) {
    const pathMaskC = canvasOf(sw, sh);
    const pmCtx = pathMaskC.getContext('2d');
    const pmImg = pmCtx.createImageData(sw, sh);

    const shoulderC = canvasOf(sw, sh);
    const shCtx = shoulderC.getContext('2d');
    const shImg = shCtx.createImageData(sw, sh);

    const cobbleC = canvasOf(sw, sh);
    const cbCtx = cobbleC.getContext('2d');
    const cbImg = cbCtx.createImageData(sw, sh);

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = y * sw + x;
        const wb = waterBlur[idx];
        // Keep path cleanly away from recessed pond & shoreline
        const dryKeep = 1 - smoothstep(0.24, 0.42, wb);
        if (dryKeep <= 0.001) continue;

        const wobble = valueNoise2D(x * 0.08, y * 0.08, seedBase + 11) * 0.065;
        const pv = pathBlur[idx] + wobble;
        const pAlpha = smoothstep(0.42, 0.56, pv) * dryKeep;
        const sAlpha = smoothstep(0.26, 0.46, pv) * (1 - pAlpha * 0.85) * dryKeep;
        const pi = idx * 4;

        if (pAlpha > 0.004) {
          pmImg.data[pi] = 255;
          pmImg.data[pi + 1] = 255;
          pmImg.data[pi + 2] = 255;
          pmImg.data[pi + 3] = Math.round(pAlpha * 255);

          const cv = smoothstep(0.32, 0.62, plazaBlur[idx]) * pAlpha;
          if (cv > 0.01) {
            cbImg.data[pi] = 255;
            cbImg.data[pi + 1] = 255;
            cbImg.data[pi + 2] = 255;
            cbImg.data[pi + 3] = Math.round(cv * 255);
          }
        }
        if (sAlpha > 0.004) {
          // Warm recessed grass-to-cobble rim bevel shadow
          shImg.data[pi] = 68;
          shImg.data[pi + 1] = 62;
          shImg.data[pi + 2] = 32;
          shImg.data[pi + 3] = Math.round(sAlpha * 138);
        }
      }
    }
    pmCtx.putImageData(pmImg, 0, 0);
    shCtx.putImageData(shImg, 0, 0);
    cbCtx.putImageData(cbImg, 0, 0);

    // Draw warm path shoulder first, then seamless pebble dirt, then subtle flagstone plazas
    ctx.drawImage(shoulderC, 0, 0, fullW, fullH);
    const dirtPat = makeScaledPattern(ctx, soft.dirt, 360);
    compositeMaskedPattern(ctx, fullW, fullH, dirtPat, pathMaskC, 0.96);

    const cobblePat = makeScaledPattern(ctx, soft.cobble, 320);
    compositeMaskedPattern(ctx, fullW, fullH, cobblePat, cobbleC, 0.74);
  }

  // ---------- 4. Recessed Smooth Water Basin + Multi-Layer Shoreline ----------
  if (hasWater) {
    const waterMaskC = canvasOf(sw, sh);
    const wmCtx = waterMaskC.getContext('2d');
    const wmImg = wmCtx.createImageData(sw, sh);

    const shoreFxC = canvasOf(sw, sh);
    const sfCtx = shoreFxC.getContext('2d');
    const sfImg = sfCtx.createImageData(sw, sh);

    const bankRimC = canvasOf(sw, sh);
    const brCtx = bankRimC.getContext('2d');
    const brImg = brCtx.createImageData(sw, sh);

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = y * sw + x;
        const wob = valueNoise2D(x * 0.065, y * 0.065, seedBase + 29) * 0.045;
        const v = waterBlur[idx] + wob;
        const pi = idx * 4;

        // Outer grassy-earth bank lip just outside water (0.28..0.52)
        if (v > 0.24 && v < 0.56) {
          const outer = smoothstep(0.24, 0.44, v) * (1 - smoothstep(0.47, 0.54, v));
          const innerEdge = smoothstep(0.44, 0.50, v) * (1 - smoothstep(0.50, 0.55, v));
          // Rich warm earth-moss bevel + soft hand-inked shoreline contour
          const r = Math.round(98 * (1 - innerEdge) + 52 * innerEdge);
          const g = Math.round(86 * (1 - innerEdge) + 64 * innerEdge);
          const b = Math.round(52 * (1 - innerEdge) + 46 * innerEdge);
          const a = Math.min(1, outer * 0.58 + innerEdge * 0.65);
          brImg.data[pi] = r;
          brImg.data[pi + 1] = g;
          brImg.data[pi + 2] = b;
          brImg.data[pi + 3] = Math.round(a * 255);
        }

        // Smooth rounded water basin mask
        const wAlpha = smoothstep(0.46, 0.53, v);
        if (wAlpha > 0.004) {
          wmImg.data[pi] = 255;
          wmImg.data[pi + 1] = 255;
          wmImg.data[pi + 2] = 255;
          wmImg.data[pi + 3] = Math.round(wAlpha * 255);

          // Water depth shading (bright aqua shallows -> rich deep cerulean center) + white seafoam rim
          const deep = smoothstep(0.60, 0.96, v);
          const ripple = valueNoise2D(x * 0.18, y * 0.18, seedBase + 43) * 0.04;
          const foam = smoothstep(0.47, 0.53, v) * (1 - smoothstep(0.58 + ripple, 0.70 + ripple, v));
          const shallow = (1 - deep) * wAlpha;

          if (foam > 0.05) {
            sfImg.data[pi] = 236;
            sfImg.data[pi + 1] = 252;
            sfImg.data[pi + 2] = 255;
            sfImg.data[pi + 3] = Math.round(foam * 165);
          } else if (deep > 0.02) {
            sfImg.data[pi] = 16;
            sfImg.data[pi + 1] = 88;
            sfImg.data[pi + 2] = 148;
            sfImg.data[pi + 3] = Math.round(deep * 68);
          } else if (shallow > 0.02) {
            sfImg.data[pi] = 142;
            sfImg.data[pi + 1] = 242;
            sfImg.data[pi + 2] = 255;
            sfImg.data[pi + 3] = Math.round(shallow * 42);
          }
        }
      }
    }
    wmCtx.putImageData(wmImg, 0, 0);
    sfCtx.putImageData(sfImg, 0, 0);
    brCtx.putImageData(brImg, 0, 0);

    // 4a. Recessed water fill using seamless sparkling turquoise Soft-Fantasy water caustics
    const waterPat = makeScaledPattern(ctx, soft.water, 384);
    compositeMaskedPattern(ctx, fullW, fullH, waterPat, waterMaskC, 1.0);
    // 4b. Depth gradient, turquoise shallows & foaming shoreline rim
    ctx.drawImage(shoreFxC, 0, 0, fullW, fullH);
    // 4c. Outer mossy-earth bank lip around all sides of the rounded pond
    ctx.drawImage(bankRimC, 0, 0, fullW, fullH);

    // 4d. Pixel-accurate curved 2.5D overhanging grassy-rock NORTH cliff bank!
    // Scans every 4px column for smooth land->water crossings; follows every curve & L-bend
    // cleanly and tapers gracefully into the side banks with ZERO rectangular corners!
    const bankImg = soft.cliffBank;
    const bankW = bankImg.width;
    const bankH = bankImg.height;
    const drawBankH = 108; // Lush grass overhang (~30px) + warm rock ledge (~78px into pond)

    for (let sx = 0; sx < sw; sx++) {
      for (let sy = 2; sy < sh - 2; sy++) {
        const prev = waterBlur[(sy - 1) * sw + sx];
        const cur = waterBlur[sy * sw + sx];
        if (!(prev < 0.50 && cur >= 0.50)) continue;

        // Local gradient for bank orientation (1.0 on flat north shore, tapers to 0 around E/W bends)
        const gx = waterBlur[sy * sw + Math.min(sw - 1, sx + 2)] - waterBlur[sy * sw + Math.max(0, sx - 2)];
        const gy = waterBlur[Math.min(sh - 1, sy + 2) * sw + sx] - waterBlur[Math.max(0, sy - 2) * sw + sx];
        const gLen = Math.hypot(gx, gy) + 1e-5;
        const horiz = clamp01(gy / gLen);
        const weight = smoothstep(0.28, 0.78, horiz);
        if (weight <= 0.02) continue;

        const frac = (0.50 - prev) / Math.max(1e-4, cur - prev);
        const shoreY = (sy - 1 + frac) * SUB;
        const worldX = sx * SUB;
        const hScaled = drawBankH * (0.56 + 0.44 * weight);
        const topY = shoreY - hScaled * 0.28;

        ctx.save();
        ctx.globalAlpha = weight * 0.98;
        ctx.drawImage(
          bankImg,
          worldX % bankW, 0, SUB, bankH,
          worldX, topY, SUB + 0.8, hScaled,
        );
        // Foaming white splash line hugging the submerged rock waterline
        const foamY = topY + hScaled * 0.88;
        ctx.fillStyle = `rgba(232, 252, 255, ${(weight * 0.58).toFixed(3)})`;
        ctx.fillRect(worldX, foamY, SUB + 0.8, 7);
        ctx.fillStyle = `rgba(175, 240, 255, ${(weight * 0.34).toFixed(3)})`;
        ctx.fillRect(worldX, foamY + 7, SUB + 0.8, 9);
        ctx.restore();
      }
    }
  }

  // ---------- 5. Hand-Painted Meadow Wildflowers & Shoreline Mossy Boulders ----------
  // Build keep-clear list from props (houses, runes, NPCs, gates, portals) so decals never clash
  const keepClear = (def.props || []).map((p) => ({
    x: p.x,
    y: p.y,
    r: p.type === 'house' ? 300 : p.type === 'gate' || p.type === 'door' || p.type === 'doorlink' ? 210 : 125,
  }));
  const isClearOfProps = (wx, wy) => !keepClear.some((k) => Math.hypot(wx - k.x, wy - k.y) < k.r);

  // 5a. Meadow wildflowers on T.FLOWER tiles & sparse open grass tiles
  if (soft.flowers.length) {
    for (let ty = 1; ty < def.h - 1; ty++) {
      for (let tx = 1; tx < def.w - 1; tx++) {
        const v = def.grid[ty][tx];
        if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
        const isFlowerCell = v === T.FLOWER;
        const h = hash2(tx, ty, seedBase + 71);
        if (!isFlowerCell && h > 0.14) continue;

        const wx = tx * TILE + 26 + hash2(tx, ty, seedBase + 73) * 76;
        const wy = ty * TILE + 26 + hash2(tx, ty, seedBase + 79) * 76;
        const sx = Math.min(sw - 1, Math.floor(wx / SUB));
        const sy = Math.min(sh - 1, Math.floor(wy / SUB));
        if (waterBlur[sy * sw + sx] > 0.15 || pathBlur[sy * sw + sx] > 0.18) continue;
        if (!isClearOfProps(wx, wy)) continue;

        const img = soft.flowers[Math.floor(hash2(tx, ty, seedBase + 83) * soft.flowers.length)];
        const sz = (isFlowerCell ? 56 : 44) + hash2(tx, ty, seedBase + 89) * 18;
        ctx.save();
        ctx.globalAlpha = 0.94;
        ctx.drawImage(img, wx - sz / 2, wy - sz / 2, sz, sz);
        ctx.restore();
      }
    }
  }

  // 5b. Shoreline mossy boulders & accent reeds tucked organically along pond banks
  if (hasWater && (soft.rockMoss || soft.rockSmall)) {
    for (let ty = 1; ty < def.h - 1; ty++) {
      for (let tx = 1; tx < def.w - 1; tx++) {
        const v = def.grid[ty][tx];
        if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
        const adjW = isWater(def.grid[ty - 1]?.[tx]) || isWater(def.grid[ty + 1]?.[tx]) ||
          isWater(def.grid[ty]?.[tx - 1]) || isWater(def.grid[ty]?.[tx + 1]);
        if (!adjW) continue;
        if (hash2(tx, ty, seedBase + 97) > 0.28) continue;

        const wx = tx * TILE + 64 + (hash2(tx, ty, seedBase + 101) - 0.5) * 44;
        const wy = ty * TILE + 64 + (hash2(tx, ty, seedBase + 103) - 0.5) * 44;
        const sx = Math.min(sw - 1, Math.floor(wx / SUB));
        const sy = Math.min(sh - 1, Math.floor(wy / SUB));
        if (pathBlur[sy * sw + sx] > 0.12) continue;
        if (!isClearOfProps(wx, wy)) continue;

        const useBig = hash2(tx, ty, seedBase + 107) > 0.45 && soft.rockMoss;
        const img = useBig ? soft.rockMoss : (soft.rockSmall || soft.rockMoss);
        const sz = useBig ? 74 : 54;
        ctx.save();
        ctx.globalAlpha = 0.94;
        ctx.drawImage(img, wx - sz / 2, wy - sz / 2, sz, sz);
        ctx.restore();
      }
    }
  }
}
