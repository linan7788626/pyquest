// NLI产品地面：只组合已导出的平面Q材质；最终grid是唯一边界依据。
import { T } from '../data/maps.js';
import { MATERIAL_ALPHA, NLI_GROUND_PROFILES, NLI_GROUND_RECIPE, NLI_TERRAIN_ASSETS, VILLAGE_GROUND_PADS } from './nliGroundProfiles.js';
import {
  gatherSoftTerrainAssets,
  drawSoftFantasyOutdoor,
  classifyCellEdges,
  drawSuperDualWangLayer,
  isCottageStoneSuperCell,
  isSanctumMarbleSuperCell,
  isAstralObsidianSuperCell,
  isVolcanicBasaltSuperCell,
} from './softTerrain.js';

const TILE = 128;
const KEYS = ['grass', 'forest', 'path', 'water', 'floor', 'wall', 'ground_flowers'];
const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const masks = new Map(); // 最多3×15张128²边缘模板，不是全图距离场。

function canvasOf(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function sourceImage(scene, key) {
  if (!scene.textures.exists(key)) return null;
  return scene.textures.get(key)?.getSourceImage?.() || null;
}

function adjacentMask(def, x, y, predicate) {
  return SIDES.reduce((mask, [dx, dy], bit) => {
    const value = def.grid[y + dy]?.[x + dx];
    return value !== undefined && predicate(value) ? mask | (1 << bit) : mask;
  }, 0);
}

function clipRegion(ctx, def, predicate) {
  ctx.beginPath();
  def.grid.forEach((row, y) => row.forEach((v, x) => {
    if (predicate(v)) ctx.rect(x * TILE, y * TILE, TILE, TILE);
  }));
  ctx.clip();
}

function paint(ctx, pattern, base, alpha) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalAlpha = 1;
}

// 原生分支（profile.native，Phase 1 仅 Village）：整片铺原生调色材质（alpha 1.0），
// 不画底色、不画旧合成细节（路肩/水缘掩码/波线）。崖面由后续 cliff overlay 呈现。
// path/water 区域复用 clipRegion 裁剪铺对应材质；网格 PATH 本就是通往门口的铺路，
// 用 path 材质近似原生石铺路（无原生对应物，manifest 已如实声明该近似）。
function drawNativeOutdoor(ctx, def, nativePatterns, profile) {
  ctx.fillStyle = nativePatterns[profile.material];
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // FLOWER cells stay as base grass: terrain_flower.png is cracked dry clay, and its
  // scattered salmon squares read as clutter, so the native branch no longer fills them.
  for (const [predicate, key] of [
    [(v) => v === T.PATH, 'path'], [isWater, 'water'],
  ]) {
    ctx.save();
    clipRegion(ctx, def, predicate);
    ctx.fillStyle = nativePatterns[key];
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
  // Soft shore + soft path shoulder: fade water toward land and feather path
  // edges onto adjacent grass so neither hard clip reads as a boxy seam.
  const scratch = canvasOf(TILE, TILE);
  def.grid.forEach((row, y) => row.forEach((v, x) => {
    const dx = x * TILE, dy = y * TILE;
    if (isWater(v)) {
      const edges = adjacentMask(def, x, y, (w) => !isWater(w));
      if (edges) ctx.drawImage(edgeMask(edges, 16, 0.30, '#1f4d57'), dx, dy);
    } else if (v !== T.PATH && !def.colliding.includes(v)) {
      const shoulders = adjacentMask(def, x, y, (w) => w === T.PATH);
      if (shoulders) maskedPattern(ctx, scratch, nativePatterns.path, edgeMask(shoulders, 18, 0.34), dx, dy);
    }
  }));
}

// 以最近边距离取alpha，同一格拐角不重复叠加、不会突破指定最高alpha。
function edgeMask(bits, width, alpha, color = '#ffffff') {
  const key = `${bits}:${width}:${alpha}:${color}`;
  if (masks.has(key)) return masks.get(key);
  const canvas = canvasOf(TILE, TILE), ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(TILE, TILE);
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const distances = [x + 0.5, TILE - x - 0.5, y + 0.5, TILE - y - 0.5];
    const distance = Math.min(...distances.filter((_, i) => bits & (1 << i)));
    const i = (y * TILE + x) * 4;
    pixels.data.set(rgb, i);
    pixels.data[i + 3] = Math.round(255 * alpha * Math.max(0, 1 - distance / width));
  }
  ctx.putImageData(pixels, 0, 0);
  masks.set(key, canvas);
  return canvas;
}

function maskedPattern(ctx, scratch, pattern, mask, x, y) {
  const s = scratch.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, scratch.width, scratch.height);
  s.setTransform(1, 0, 0, 1, -x, -y);
  s.fillStyle = pattern;
  s.fillRect(x, y, scratch.width, scratch.height); // 同世界原点相位。
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'destination-in';
  s.drawImage(mask, 0, 0);
  ctx.drawImage(scratch, x, y);
}

function waterLines(ctx, bits, x, y) {
  ctx.strokeStyle = 'rgba(194,217,188,0.45)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (let side = 0; side < 4; side++) {
    if (!(bits & (1 << side))) continue;
    ctx.beginPath();
    for (let along = 0; along <= TILE; along += 2) {
      const phase = (side < 2 ? y : x) + along;
      const inset = 4 + 2 * Math.sin(2 * Math.PI * phase / 96);
      const px = side === 0 ? x + inset : side === 1 ? x + TILE - inset : x + along;
      const py = side === 2 ? y + inset : side === 3 ? y + TILE - inset : y + along;
      if (along === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

function drawOutdoor(ctx, def, patterns, profile, images, nativePatterns) {
  if (profile.native) { drawNativeOutdoor(ctx, def, nativePatterns, profile); return; }
  paint(ctx, patterns[profile.material], profile.base, MATERIAL_ALPHA[profile.material]);
  for (const [predicate, key, base] of [
    [(v) => v === T.PATH, 'path', profile.path], [isWater, 'water', profile.water],
  ]) {
    ctx.save();
    clipRegion(ctx, def, predicate);
    paint(ctx, patterns[key], base, MATERIAL_ALPHA[key]);
    ctx.restore();
  }
  const scratch = canvasOf(TILE, TILE);
  def.grid.forEach((row, y) => row.forEach((tile, x) => {
    const dx = x * TILE, dy = y * TILE;
    if (isWater(tile)) {
      const edges = adjacentMask(def, x, y, (v) => !isWater(v));
      if (edges) {
        ctx.drawImage(edgeMask(edges, 14, 0.22, '#92b6a5'), dx, dy);
        // 波线严格裁在该水格内，含拐角，绝不向陆地泄漏。
        ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, TILE, TILE); ctx.clip();
        waterLines(ctx, edges, dx, dy);
        ctx.restore();
      }
    } else {
      if (tile !== T.PATH && !def.colliding.includes(tile)) {
        const shoulders = adjacentMask(def, x, y, (v) => v === T.PATH);
        if (shoulders) maskedPattern(ctx, scratch, patterns.path, edgeMask(shoulders, 24, 0.30), dx, dy);
      }
      const wet = adjacentMask(def, x, y, isWater);
      if (wet) ctx.drawImage(edgeMask(wet, 12, 0.22, '#54674a'), dx, dy);
      if (tile === T.FLOWER) {
        const fx = dx + 16 + (x * 19 + y * 7) % 25, fy = dy + 22;
        const clear = def.key === 'Village' && fx < 2048 && fx + 76 > 1408 && fy < 2752 && fy + 76 > 1856;
        if (!clear) ctx.drawImage(images.ground_flowers, fx, fy, 76, 76);
      }
    }
  }));
}

// Harmonized per-biome atmospheric mood tints for carved 2.5D diorama interiors:
// preserves warm NL-ARPG-SOFT-766DF2B7 travertine grain & character readability
// while giving every dungeon, cave, forge, core & sanctum a cohesive palette.
const INDOOR_BIOME_TINT = Object.freeze({
  Dungeon: { floor: '#ead6b4', floorAlpha: 0.16, wall: '#6e6884', wallAlpha: 0.20, faceAlpha: 0.10 },
  Cave:    { floor: '#8cc0a4', floorAlpha: 0.26, wall: '#4a7264', wallAlpha: 0.28, faceAlpha: 0.18 },
  SciLair: { floor: '#a892cc', floorAlpha: 0.24, wall: '#634f88', wallAlpha: 0.26, faceAlpha: 0.16 },
  C4L:     { floor: '#c87e5a', floorAlpha: 0.30, wall: '#783c2c', wallAlpha: 0.32, faceAlpha: 0.22 },
  C5F:     { floor: '#d48d66', floorAlpha: 0.28, wall: '#864836', wallAlpha: 0.30, faceAlpha: 0.20 },
  C5L:     { floor: '#c87e5a', floorAlpha: 0.30, wall: '#783c2c', wallAlpha: 0.32, faceAlpha: 0.22 },
  C6F:     { floor: '#8abf9e', floorAlpha: 0.24, wall: '#486e58', wallAlpha: 0.26, faceAlpha: 0.16 },
  C6L:     { floor: '#7bb296', floorAlpha: 0.28, wall: '#3e6252', wallAlpha: 0.30, faceAlpha: 0.18 },
  C7L:     { floor: '#a28bd6', floorAlpha: 0.28, wall: '#59488c', wallAlpha: 0.30, faceAlpha: 0.20 },
  C8F:     { floor: '#7a8cd0', floorAlpha: 0.28, wall: '#3c4884', wallAlpha: 0.30, faceAlpha: 0.20 },
  C8L:     { floor: '#6e7ec8', floorAlpha: 0.30, wall: '#344078', wallAlpha: 0.32, faceAlpha: 0.22 },
  C9L:     { floor: '#8298d0', floorAlpha: 0.26, wall: '#485a8c', wallAlpha: 0.28, faceAlpha: 0.18 },
  C10F:    { floor: '#9486cc', floorAlpha: 0.26, wall: '#524784', wallAlpha: 0.28, faceAlpha: 0.18 },
  C10L:    { floor: '#8678c4', floorAlpha: 0.28, wall: '#463b78', wallAlpha: 0.30, faceAlpha: 0.20 },
  C11L:           { floor: '#ede3ce', floorAlpha: 0.08, wall: '#d8cbb4', wallAlpha: 0.14, faceAlpha: 0.06 },
  MasterTrial:    { floor: '#e4dff2', floorAlpha: 0.14, wall: '#8f84b8', wallAlpha: 0.22, faceAlpha: 0.10 },
  BossRush:       { floor: '#9c86cc', floorAlpha: 0.26, wall: '#4d3e78', wallAlpha: 0.28, faceAlpha: 0.18 },
  VillageShop:    { floor: '#fff3dc', floorAlpha: 0.06, wall: '#d8a878', wallAlpha: 0.08, faceAlpha: 0.04 },
  VillageSmithy:  { floor: '#ffe8cc', floorAlpha: 0.08, wall: '#cf9868', wallAlpha: 0.10, faceAlpha: 0.05 },
  VillageInn:     { floor: '#ffdcb8', floorAlpha: 0.12, wall: '#b87e68', wallAlpha: 0.16, faceAlpha: 0.08 },
  VillageSanctum: { floor: '#f6eedc', floorAlpha: 0.07, wall: '#d8cbb4', wallAlpha: 0.14, faceAlpha: 0.06 },
});

/**
 * Trace a unified, zero-seam wall-cap mask canvas for connected T.DWALL cells,
 * rounding exposed convex outer corners (r=16) and adding concave inner fillets (r=12)
 * where horizontal partitions meet East/West perimeter walls.
 */
function buildUnifiedWallCapMask(def, isWall, isFloor, { foregroundOnly = false } = {}) {
  const maskC = canvasOf(def.w * TILE, def.h * TILE);
  const g = maskC.getContext('2d');
  g.fillStyle = '#ffffff';

  const roundRect = (x, y, w, h, rTL, rTR, rBR, rBL) => {
    g.beginPath();
    g.moveTo(x + rTL, y);
    g.lineTo(x + w - rTR, y);
    if (rTR) g.quadraticCurveTo(x + w, y, x + w, y + rTR);
    g.lineTo(x + w, y + h - rBR);
    if (rBR) g.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
    g.lineTo(x + rBL, y + h);
    if (rBL) g.quadraticCurveTo(x, y + h, x, y + h - rBL);
    g.lineTo(x, y + rTL);
    if (rTL) g.quadraticCurveTo(x, y, x + rTL, y);
    g.closePath();
    g.fill();
  };

  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (!isWall(x, y)) continue;
      if (foregroundOnly && (y === 0 || !isFloor(x, y - 1))) continue;
      const dx = x * TILE, dy = y * TILE;
      const hasFrontFace = isFloor(x, y + 1);
      const info = classifyCellEdges(def.grid, x, y, (v) => v === T.DWALL);
      const capH = foregroundOnly
        ? (hasFrontFace ? Math.round(TILE * 0.36) : Math.round(TILE * 0.44))
        : (hasFrontFace ? Math.round(TILE * 0.36) : TILE);
      const rad = 16;
      const rTL = (!info.n && !info.w) ? rad : 0;
      const rTR = (!info.n && !info.e) ? rad : 0;
      const rBL = (!foregroundOnly && !info.s && !info.w && !hasFrontFace) ? rad : 0;
      const rBR = (!foregroundOnly && !info.s && !info.e && !hasFrontFace) ? rad : 0;
      roundRect(dx, dy, TILE, capH, rTL, rTR, rBR, rBL);

      // Concave inner fillets at L/T wall junctions (smooth continuous stone cap joins)
      if (!foregroundOnly) {
        const fr = 12;
        const fillet = (cx, cy, sx, sy) => {
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + sx * fr, cy);
          g.quadraticCurveTo(cx, cy, cx, cy + sy * fr);
          g.closePath();
          g.fill();
        };
        if (info.innerTL && !isFloor(x - 1, y - 1)) fillet(dx, dy, -1, -1);
        if (info.innerTR && !isFloor(x + 1, y - 1)) fillet(dx + TILE, dy, 1, -1);
        if (!hasFrontFace && info.innerBL && !isFloor(x - 1, y + 1)) fillet(dx, dy + capH, -1, 1);
        if (!hasFrontFace && info.innerBR && !isFloor(x + 1, y + 1)) fillet(dx + TILE, dy + capH, 1, 1);
      }
    }
  }
  return maskC;
}

/**
 * Prepare a 512×512 seamless wall-cap pattern; on Royal Sanctums (VillageSanctum & C11L)
 * lifts the carved stone cap into warm ivory-champagne marble matching sf_tile_sanctum_wall_face.
 */
function prepareWallCapPattern(ctx, wallCapImg, isSanctum) {
  const capTile = canvasOf(TILE * 4, TILE * 4);
  const ctg = capTile.getContext('2d');
  ctg.drawImage(wallCapImg, 0, 0, TILE * 4, TILE * 4);
  if (isSanctum) {
    ctg.save();
    ctg.globalCompositeOperation = 'screen';
    ctg.globalAlpha = 0.60;
    ctg.fillStyle = '#cfc1a6';
    ctg.fillRect(0, 0, TILE * 4, TILE * 4);
    ctg.restore();
    ctg.save();
    ctg.globalCompositeOperation = 'multiply';
    ctg.globalAlpha = 0.16;
    ctg.fillStyle = '#f2e6ce';
    ctg.fillRect(0, 0, TILE * 4, TILE * 4);
    ctg.restore();
  }
  return ctx.createPattern(capTile, 'repeat');
}

/**
 * Build a crisp 1:1 rounded union mask of T.VOID abyssal chasm cells with smooth concave fillets.
 */
function buildVoidUnionMask(def, inset, outerR, innerR, bridgedSet = null) {
  const maskC = canvasOf(def.w * TILE, def.h * TILE);
  const g = maskC.getContext('2d');
  g.fillStyle = '#ffffff';
  const isVoid = (v, x, y) => v === T.VOID || Boolean(bridgedSet?.has(`${x},${y}`));
  for (let ty = 0; ty < def.h; ty++) {
    for (let tx = 0; tx < def.w; tx++) {
      if (!isVoid(def.grid[ty][tx], tx, ty)) continue;
      const info = classifyCellEdges(def.grid, tx, ty, isVoid);
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      const l = x0 + (info.w ? 0 : inset);
      const r = x0 + TILE - (info.e ? 0 : inset);
      const t = y0 + (info.n ? 0 : inset);
      const b = y0 + TILE - (info.s ? 0 : inset);
      const maxR = Math.min(outerR, (r - l) * 0.45, (b - t) * 0.45);
      const rTL = info.outerTL ? maxR : 0;
      const rTR = info.outerTR ? maxR : 0;
      const rBR = info.outerBR ? maxR : 0;
      const rBL = info.outerBL ? maxR : 0;
      g.beginPath();
      g.moveTo(l + rTL, t);
      g.lineTo(r - rTR, t);
      if (rTR) g.quadraticCurveTo(r, t, r, t + rTR);
      g.lineTo(r, b - rBR);
      if (rBR) g.quadraticCurveTo(r, b, r - rBR, b);
      g.lineTo(l + rBL, b);
      if (rBL) g.quadraticCurveTo(l, b, l, b - rBL);
      g.lineTo(l, t + rTL);
      if (rTL) g.quadraticCurveTo(l, t, l + rTL, t);
      g.closePath();
      g.fill();

      if (innerR > 0) {
        const fillet = (cx, cy, sx, sy) => {
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + sx * innerR, cy);
          g.quadraticCurveTo(cx, cy, cx, cy + sy * innerR);
          g.closePath();
          g.fill();
        };
        if (info.innerTL) fillet(x0 + inset, y0 + inset, -1, -1);
        if (info.innerTR) fillet(x0 + TILE - inset, y0 + inset, 1, -1);
        if (info.innerBL) fillet(x0 + inset, y0 + TILE - inset, -1, 1);
        if (info.innerBR) fillet(x0 + TILE - inset, y0 + TILE - inset, 1, 1);
      }
    }
  }
  return maskC;
}

/**
 * Carve true-scale 2.5D beveled abyssal chasms directly into the 512px dungeon / Sanctum marble floor
 * (eliminates the 1/4-scale miniature-grid halo of opaque 128px floor_pit Wang tiles!).
 */
function drawTrueScaleAbyssChasms(ctx, def, mood, pitPat, isSanctum) {
  const fullW = def.w * TILE;
  const fullH = def.h * TILE;
  const bridgedSet = def.bridgedVoidCells?.length
    ? new Set(def.bridgedVoidCells.map(([bx, by]) => `${bx},${by}`))
    : null;
  const isVisVoid = (x, y) => def.grid[y]?.[x] === T.VOID || Boolean(bridgedSet?.has(`${x},${y}`));
  const outerMask = buildVoidUnionMask(def, 2, 28, 16, bridgedSet);
  const creaseMask = buildVoidUnionMask(def, 6, 24, 15, bridgedSet);
  const coreMask = buildVoidUnionMask(def, 9, 22, 14, bridgedSet);

  // 1. Sunlit outer carved stone bevel ring (outerMask - coreMask)
  const bevelRing = canvasOf(fullW, fullH);
  const bg = bevelRing.getContext('2d');
  bg.drawImage(outerMask, 0, 0);
  bg.globalCompositeOperation = 'destination-out';
  bg.drawImage(coreMask, 0, 0);
  bg.globalCompositeOperation = 'source-in';
  bg.fillStyle = isSanctum ? 'rgba(255, 246, 214, 0.58)' : 'rgba(255, 244, 218, 0.36)';
  bg.fillRect(0, 0, fullW, fullH);
  ctx.drawImage(bevelRing, 0, 0);

  // 2. Dark carved inner brink crease (creaseMask - coreMask)
  const creaseRing = canvasOf(fullW, fullH);
  const rg = creaseRing.getContext('2d');
  rg.drawImage(creaseMask, 0, 0);
  rg.globalCompositeOperation = 'destination-out';
  rg.drawImage(coreMask, 0, 0);
  rg.globalCompositeOperation = 'source-in';
  rg.fillStyle = 'rgba(14, 10, 22, 0.64)';
  rg.fillRect(0, 0, fullW, fullH);
  ctx.drawImage(creaseRing, 0, 0);

  // 3. Recessed 50-deg cliff drop-off walls & deep abyss base clipped strictly inside coreMask
  const chasmLayer = canvasOf(fullW, fullH);
  const cg = chasmLayer.getContext('2d');
  cg.fillStyle = pitPat || '#0b0a16';
  cg.fillRect(0, 0, fullW, fullH);

  const cliffTop = isSanctum ? '#9e9078' : (mood.wall || '#3e3852');
  const fillG = (gx, gy, gw, gh, x1, y1, x2, y2, stops) => {
    const grad = cg.createLinearGradient(x1, y1, x2, y2);
    for (const [s, col] of stops) grad.addColorStop(s, col);
    cg.fillStyle = grad;
    cg.fillRect(gx, gy, gw, gh);
  };
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (!isVisVoid(x, y)) continue;
      const dx = x * TILE;
      const dy = y * TILE;
      if (!isVisVoid(x, y - 1)) {
        fillG(dx, dy, TILE, 52, 0, dy + 6, 0, dy + 52, [
          [0, cliffTop],
          [0.68, 'rgba(20, 16, 32, 0.92)'],
          [1, 'rgba(7, 6, 15, 0)'],
        ]);
      }
      if (!isVisVoid(x - 1, y)) {
        fillG(dx, dy, 24, TILE, dx + 6, 0, dx + 26, 0, [
          [0, 'rgba(6, 5, 14, 0.68)'],
          [1, 'rgba(6, 5, 14, 0)'],
        ]);
      }
      if (!isVisVoid(x + 1, y)) {
        fillG(dx + TILE - 24, dy, 24, TILE, dx + TILE - 6, 0, dx + TILE - 26, 0, [
          [0, 'rgba(6, 5, 14, 0.68)'],
          [1, 'rgba(6, 5, 14, 0)'],
        ]);
      }
      if (!isVisVoid(x, y + 1)) {
        fillG(dx, dy + TILE - 22, TILE, 22, 0, dy + TILE - 6, 0, dy + TILE - 24, [
          [0, 'rgba(6, 5, 14, 0.68)'],
          [1, 'rgba(6, 5, 14, 0)'],
        ]);
      }
    }
  }
  cg.globalCompositeOperation = 'destination-in';
  cg.drawImage(coreMask, 0, 0);
  ctx.drawImage(chasmLayer, 0, 0);
}

function drawIndoor(ctx, def, patterns, profile, diorama) {
  if (diorama?.floor && diorama?.wallFace && diorama?.wallCap) {
    const mood = INDOOR_BIOME_TINT[def.key] || {
      floor: profile.base, floorAlpha: 0.36, wall: profile.wall, wallAlpha: 0.36, faceAlpha: 0.24,
    };
    const isWall = (tx, ty) => def.grid[ty]?.[tx] === T.DWALL;
    const isFloor = (tx, ty) => def.grid[ty]?.[tx] === T.DFLOOR;

    // 1. Crisp floor base: v1.1.0 / v1.4.0 / v1.5.0 native 256px super-grid Wang floors for Cottages, Sanctums, Astral & Forge Lairs
    const isWoodStoneCottage = (def.key === 'VillageShop' || def.key === 'VillageInn' || def.key === 'VillageSmithy') && Boolean(diorama.wangWoodStone);
    const isMarbleSanctum = (def.key === 'VillageSanctum' || def.key === 'C11L' || def.key === 'MasterTrial' || def.key === 'BossRush') && Boolean(diorama.wangFloorMarble);
    const isAstralObsidianLair = (def.key === 'C8L' || def.key === 'C9L' || def.key === 'C10L') && Boolean(diorama.wangFloorObsidian);
    const isVolcanicForgeLair = (def.key === 'C4L' || def.key === 'C5L') && Boolean(diorama.wangFloorBasalt);
    if (isWoodStoneCottage) {
      drawSuperDualWangLayer(ctx, def.w, def.h, diorama.wangWoodStone, (sx, sy) => isCottageStoneSuperCell(def.key, sx, sy));
    } else if (isMarbleSanctum) {
      const superW = Math.ceil(def.w / 2);
      const superH = Math.ceil(def.h / 2);
      drawSuperDualWangLayer(ctx, def.w, def.h, diorama.wangFloorMarble, (sx, sy) => isSanctumMarbleSuperCell(def.key, superW, superH, sx, sy));
    } else if (isAstralObsidianLair) {
      const superW = Math.ceil(def.w / 2);
      const superH = Math.ceil(def.h / 2);
      drawSuperDualWangLayer(ctx, def.w, def.h, diorama.wangFloorObsidian, (sx, sy) => isAstralObsidianSuperCell(def.key, superW, superH, sx, sy));
    } else if (isVolcanicForgeLair) {
      const superW = Math.ceil(def.w / 2);
      const superH = Math.ceil(def.h / 2);
      drawSuperDualWangLayer(ctx, def.w, def.h, diorama.wangFloorBasalt, (sx, sy) => isVolcanicBasaltSuperCell(def.key, superW, superH, sx, sy));
    } else {
      const floorTile = canvasOf(TILE * 4, TILE * 4);
      floorTile.getContext('2d').drawImage(diorama.floor, 0, 0, TILE * 4, TILE * 4);
      ctx.fillStyle = ctx.createPattern(floorTile, 'repeat');
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }

    // Rich chapter biome mood wash so each boss lair/forge/core has distinct atmosphere
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isVolcanicForgeLair ? 0.10 : mood.floorAlpha;
    ctx.fillStyle = mood.floor;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();

    // Subtle deterministic warm/cool stone micro-variation so large rooms never look like flat wallpaper
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (!isFloor(x, y)) continue;
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const m = h % 7;
        if (m === 0) {
          ctx.fillStyle = 'rgba(255, 246, 224, 0.055)';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        } else if (m === 1) {
          ctx.fillStyle = 'rgba(26, 18, 34, 0.065)';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }

    // 2. Shadow-Box Room Perimeter Ambient Occlusion + Doorway Threshold Shading
    const fillGrad = (gx, gy, gw, gh, x1, y1, x2, y2, stops) => {
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      for (const [stop, color] of stops) grad.addColorStop(stop, color);
      ctx.fillStyle = grad;
      ctx.fillRect(gx, gy, gw, gh);
    };
    const aoNorth = [[0, 'rgba(14, 10, 26, 0.58)'], [0.38, 'rgba(14, 10, 26, 0.24)'], [1, 'rgba(14, 10, 26, 0)']];
    const aoSide = [[0, 'rgba(14, 10, 26, 0.44)'], [0.46, 'rgba(14, 10, 26, 0.16)'], [1, 'rgba(14, 10, 26, 0)']];
    const aoSouth = [[0, 'rgba(14, 10, 26, 0.36)'], [0.5, 'rgba(14, 10, 26, 0.12)'], [1, 'rgba(14, 10, 26, 0)']];

    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (!isFloor(x, y)) continue;
        const dx = x * TILE, dy = y * TILE;
        const wN = isWall(x, y - 1), wS = isWall(x, y + 1);
        const wW = isWall(x - 1, y), wE = isWall(x + 1, y);
        if (wN) fillGrad(dx, dy, TILE, 72, 0, dy, 0, dy + 72, aoNorth);
        if (wW) fillGrad(dx, dy, 48, TILE, dx, 0, dx + 48, 0, aoSide);
        if (wE) fillGrad(dx + TILE - 48, dy, 48, TILE, dx + TILE, 0, dx + TILE - 48, 0, aoSide);
        if (wS) fillGrad(dx, dy + TILE - 36, TILE, 36, 0, dy + TILE, 0, dy + TILE - 36, aoSouth);
        // Arched partition doorway threshold shadow (passage tile flanked east or west by partition wall)
        if (!wN && !wS && (wW || wE) && (isWall(x - 1, y) || isWall(x + 1, y))) {
          ctx.fillStyle = 'rgba(20, 14, 28, 0.14)';
          ctx.fillRect(dx, dy, TILE, TILE);
        }
      }
    }

    // 3. Sculpted 2.5D Cutaway Diorama Walls (single-pass unified stone/marble caps + ashlar south faces + true-scale chasms)
    const isSanctum = def.floorTexture === 'sf_tile_sanctum_marble';
    const capPat = prepareWallCapPattern(ctx, diorama.wallCap, isSanctum);

    const pitPat = diorama.pit ? (() => {
      const pt = canvasOf(TILE * 2, TILE * 2);
      pt.getContext('2d').drawImage(diorama.pit, 0, 0, TILE * 2, TILE * 2);
      return ctx.createPattern(pt, 'repeat');
    })() : null;

    const faceTile = canvasOf(TILE * 2, Math.round(TILE * 0.68));
    const fCtx = faceTile.getContext('2d');
    fCtx.drawImage(diorama.wallFace, 0, 0, faceTile.width, faceTile.height);
    fCtx.save();
    fCtx.globalCompositeOperation = 'multiply';
    fCtx.globalAlpha = mood.faceAlpha;
    fCtx.fillStyle = mood.floor;
    fCtx.fillRect(0, 0, faceTile.width, faceTile.height);
    fCtx.restore();

    // 3a. Carve true-scale 2.5D beveled VOID abyssal chasms directly into the 512px floor (zero miniature-grid halo!)
    const hasVoid = def.grid.some((row) => row.includes(T.VOID)) || Boolean(def.bridgedVoidCells?.length);
    if (hasVoid) {
      drawTrueScaleAbyssChasms(ctx, def, mood, pitPat, isSanctum);
    }

    // 3b. Fill ALL connected wall caps in ONE continuous masked pass (zero 128px internal seams!)
    const capMask = buildUnifiedWallCapMask(def, isWall, isFloor, { foregroundOnly: false });
    const capLayer = canvasOf(ctx.canvas.width, ctx.canvas.height);
    const cg = capLayer.getContext('2d');
    cg.drawImage(capMask, 0, 0);
    cg.globalCompositeOperation = 'source-in';
    cg.fillStyle = capPat;
    cg.fillRect(0, 0, capLayer.width, capLayer.height);
    cg.globalCompositeOperation = 'source-atop';
    cg.save();
    cg.globalCompositeOperation = 'multiply';
    cg.globalAlpha = isSanctum ? mood.wallAlpha * 0.35 : mood.wallAlpha;
    cg.fillStyle = mood.wall;
    cg.fillRect(0, 0, capLayer.width, capLayer.height);
    cg.restore();
    // Re-mask alpha cleanly after multiply so exterior stays 100% transparent
    cg.globalCompositeOperation = 'destination-in';
    cg.drawImage(capMask, 0, 0);
    ctx.drawImage(capLayer, 0, 0);

    // 3c. Continuous beveled rim strokes on exposed edges + sculpted dentil-molded ashlar south faces
    const capHiColor = isSanctum ? 'rgba(255, 244, 204, 0.62)' : 'rgba(255, 248, 228, 0.42)';
    const capSideHiColor = isSanctum ? 'rgba(255, 244, 204, 0.44)' : 'rgba(255, 248, 228, 0.26)';
    def.grid.forEach((row, y) => row.forEach((v, x) => {
      if (v !== T.DWALL) return;
      const dx = x * TILE, dy = y * TILE;
      const hasFrontFace = isFloor(x, y + 1);
      const wN = isWall(x, y - 1), wS = isWall(x, y + 1);
      const wW = isWall(x - 1, y), wE = isWall(x + 1, y);
      const capH = hasFrontFace ? Math.round(TILE * 0.36) : TILE;

      // Dual-bevel cap rim strokes strictly on exposed boundaries (Link's Awakening diorama style)
      if (!wN && y > 0) {
        const lPad = !wW ? 12 : 0;
        const rPad = !wE ? 12 : 0;
        ctx.fillStyle = capHiColor;
        ctx.fillRect(dx + lPad, dy, TILE - lPad - rPad, 3);
      }
      if (!wW && x > 0) {
        const tPad = !wN ? 12 : 0;
        const bPad = (!wS && !hasFrontFace) ? 12 : 0;
        ctx.fillStyle = capSideHiColor;
        ctx.fillRect(dx, dy + tPad, 3, Math.max(0, capH - tPad - bPad));
      }
      if (!wE && x < def.w - 1) {
        const tPad = !wN ? 12 : 0;
        const bPad = (!wS && !hasFrontFace) ? 12 : 0;
        ctx.fillStyle = 'rgba(20, 14, 24, 0.46)';
        ctx.fillRect(dx + TILE - 3, dy + tPad, 3, Math.max(0, capH - tPad - bPad));
      }
      if (!wS && !hasFrontFace && y < def.h - 1) {
        const lPad = !wW ? 12 : 0;
        const rPad = !wE ? 12 : 0;
        ctx.fillStyle = 'rgba(20, 14, 24, 0.52)';
        ctx.fillRect(dx + lPad, dy + capH - 4, TILE - lPad - rPad, 4);
      }

      if (hasFrontFace) {
        const faceY = dy + Math.round(TILE * 0.36);
        const faceH = TILE - Math.round(TILE * 0.36);
        const srcX = (x % 2) * TILE;
        ctx.drawImage(faceTile, srcX, 0, TILE, faceTile.height, dx, faceY, TILE, faceH);
        ctx.fillStyle = 'rgba(255, 248, 228, 0.44)';
        ctx.fillRect(dx, faceY, TILE, 3);
        fillGrad(dx, faceY + 3, TILE, 18, 0, faceY + 3, 0, faceY + 21, [
          [0, 'rgba(22, 16, 18, 0.42)'],
          [1, 'rgba(22, 16, 18, 0)'],
        ]);
        fillGrad(dx, dy + TILE - 11, TILE, 11, 0, dy + TILE - 11, 0, dy + TILE, [
          [0, 'rgba(20, 14, 14, 0)'],
          [1, 'rgba(20, 14, 14, 0.32)'],
        ]);
      }
    }));
    return;
  }

  paint(ctx, patterns.floor, profile.base, MATERIAL_ALPHA.floor);
  ctx.save(); clipRegion(ctx, def, (v) => v === T.DWALL);
  paint(ctx, patterns.wall, profile.wall, MATERIAL_ALPHA.wall);
  ctx.restore();
  ctx.save(); clipRegion(ctx, def, (v) => v === T.VOID);
  ctx.fillStyle = '#242833'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

// 只在两个局部土垫求边缘距离（8次有界Newton，包含两轴端点候选）。
function ellipseEdgeDistance(x, y, rx, ry) {
  let angle = Math.atan2(y * rx, x * ry);
  for (let i = 0; i < 8; i++) {
    const s = Math.sin(angle), c = Math.cos(angle), d = ry * ry - rx * rx;
    const f = d * s * c + rx * x * s - ry * y * c;
    const df = d * (c * c - s * s) + rx * x * c + ry * y * s;
    if (Math.abs(df) < 1e-9) break;
    angle = Math.max(0, Math.min(Math.PI / 2, angle - f / df));
  }
  return Math.min(Math.hypot(x - rx * Math.cos(angle), y - ry * Math.sin(angle)),
    Math.hypot(x - rx, y), Math.hypot(x, y - ry));
}

function drawVillagePads(ctx, def, pattern) {
  ctx.save(); clipRegion(ctx, def, (v) => !isWater(v));
  for (const { x, y, rx, ry } of VILLAGE_GROUND_PADS) {
    const mask = canvasOf(rx * 2, ry * 2), m = mask.getContext('2d');
    const pixels = m.createImageData(mask.width, mask.height);
    for (let py = 0; py < mask.height; py++) for (let px = 0; px < mask.width; px++) {
      const ax = Math.abs(px + 0.5 - rx), ay = Math.abs(py + 0.5 - ry);
      if ((ax / rx) ** 2 + (ay / ry) ** 2 >= 1) continue;
      const i = (py * mask.width + px) * 4;
      pixels.data.set([255, 255, 255, Math.round(255 * 0.18 * Math.min(1, ellipseEdgeDistance(ax, ay, rx, ry) / 16))], i);
    }
    m.putImageData(pixels, 0, 0);
    maskedPattern(ctx, canvasOf(mask.width, mask.height), pattern, mask, x - rx, y - ry);
  }
  ctx.restore();
}

// 供 regression 断言的缓存 key 构造（与 makeGroundTexture 内部一致）；revision 省略时
// 取无 manifest 段的 'stub'（与 makeGroundTexture 的占位分支同语义），仅用于结构断言。
export function groundCacheKey(def, revision = 'stub') {
  return `ground_${def.key}_${NLI_GROUND_RECIPE}_${revision}`;
}

export function makeGroundTexture(scene, def) {
  const manifest = scene.cache?.json?.get('nli_manifest');
  const revision = manifest ? KEYS.map((key) => manifest.entries.find((e) => e.key === key).sha256.slice(0, 8)).join('-') : 'stub';
  const key = groundCacheKey(def, revision);
  if (scene.textures.exists(key)) return key;
  const canvas = canvasOf(def.w * TILE, def.h * TILE), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const images = Object.fromEntries(KEYS.map((k) => [k, sourceImage(scene, k)]));
  const indoor = def.grid.some((row) => row.includes(T.DFLOOR) || row.includes(T.DWALL));
  const profile = NLI_GROUND_PROFILES[def.key];
  // 原生材质（Phase 1 仅 native 野外场景需要；纹理 key 即 NLI_TERRAIN_ASSETS 的路径值）。
  const nativeKeys = profile?.native && !indoor ? ['grass', 'path', 'water', 'flower'] : [];
  const nativeImages = Object.fromEntries(nativeKeys.map((k) => [k, sourceImage(scene, NLI_TERRAIN_ASSETS[k])]));
  const missing = KEYS.filter((k) => !images[k]);
  if (missing.length) {
    if (typeof window !== 'undefined' || scene.sys || scene.game) throw new Error(`NLI ground missing: ${missing.join(',')}`);
    // 仅现有无浏览器smoke桩占位；真实产品不会进入此分支。
    ctx.fillStyle = indoor ? '#777583' : '#7d9258';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    if (!profile) throw new Error(`NLI ground profile missing: ${def.key}`);
    const nativeMissing = nativeKeys.filter((k) => !nativeImages[k]);
    if (nativeMissing.length) throw new Error(`NLI ground missing: ${nativeMissing.join(',')}`);
    const patterns = Object.fromEntries(KEYS.filter((k) => k !== 'ground_flowers').map((k) => [k, ctx.createPattern(images[k], 'repeat')]));
    const nativePatterns = Object.fromEntries(nativeKeys.map((k) => [k, ctx.createPattern(nativeImages[k], 'repeat')]));
    const isCottage = def.interiorStyle === 'cottage';
    const floorOverride = def.floorTexture && sourceImage(scene, def.floorTexture);
    const wallFaceOverride = def.wallFaceTexture && sourceImage(scene, def.wallFaceTexture);
    const wallCapOverride = def.wallCapTexture && sourceImage(scene, def.wallCapTexture);
    const diorama = indoor ? {
      floor: floorOverride || (isCottage && sourceImage(scene, 'sf_tile_interior_wood')) || sourceImage(scene, 'diorama_floor'),
      wallFace: wallFaceOverride || (isCottage && sourceImage(scene, 'sf_tile_interior_wall_face')) || sourceImage(scene, 'diorama_wall_face'),
      wallCap: wallCapOverride || (isCottage && sourceImage(scene, 'sf_tile_interior_wall_cap')) || sourceImage(scene, 'diorama_wall_cap'),
      pit: sourceImage(scene, 'sf_dungeon_pit'),
      wangFloorPit: sourceImage(scene, 'sf_wang_floor_pit'),
      wangFloorMarble: sourceImage(scene, 'sf_wang_floor_marble'),
      wangFloorObsidian: sourceImage(scene, 'sf_wang_floor_obsidian'),
      wangFloorBasalt: sourceImage(scene, 'sf_wang_floor_basalt'),
      wangWoodStone: sourceImage(scene, 'sf_wang_wood_stone'),
    } : null;
    if (indoor) {
      drawIndoor(ctx, def, patterns, profile, diorama);
    } else {
      const soft = gatherSoftTerrainAssets(scene);
      if (soft) drawSoftFantasyOutdoor(ctx, def, profile, soft);
      else drawOutdoor(ctx, def, patterns, profile, images, nativePatterns);
    }
    // native / soft-fantasy 分支不画旧土垫
    if (def.key === 'Village' && !profile.native && !gatherSoftTerrainAssets(scene)) drawVillagePads(ctx, def, patterns.path);
  }
  scene.textures.addCanvas(key, canvas);
  return key;
}

/**
 * Pure helper identifying horizontal partition doorway spans flanked by T.DWALL
 * (exported for unit tests). Returns [{ y, xStart, xEnd }].
 */
export function findIndoorDoorwaySpans(grid) {
  const h = grid.length;
  const w = grid[0]?.length || 0;
  const spans = [];
  for (let y = 1; y < h - 1; y++) {
    let x = 1;
    while (x < w - 1) {
      if (grid[y][x] === T.DFLOOR && grid[y][x - 1] === T.DWALL) {
        const xStart = x;
        while (x < w - 1 && grid[y][x] === T.DFLOOR) x++;
        const xEnd = x - 1;
        const len = xEnd - xStart + 1;
        if (len >= 1 && len <= 4 && grid[y][xEnd + 1] === T.DWALL) {
          spans.push({ y, xStart, xEnd });
        }
      } else {
        x++;
      }
    }
  }
  return spans;
}

/**
 * Build a 2.5D foreground occlusion overlay for indoor dungeons:
 *   1. South-facing & bottom-perimeter wall caps so actors walking directly
 *      north of a partition or south wall tuck cleanly BEHIND the beveled stone cap.
 *   2. Overhead carved stone archway lintel beams across horizontal partition
 *      doorways so the hero genuinely walks UNDERNEATH dungeon archways!
 * Returns null for outdoor maps or headless smoke stubs.
 */
export function makeIndoorForegroundTexture(scene, def) {
  if (!scene?.textures || typeof document === 'undefined') return null;
  const indoor = def.grid.some((row) => row.includes(T.DFLOOR) || row.includes(T.DWALL));
  if (!indoor) return null;
  const isCottage = def.interiorStyle === 'cottage';
  const wallCap = (def.wallCapTexture && sourceImage(scene, def.wallCapTexture))
    || (isCottage && sourceImage(scene, 'sf_tile_interior_wall_cap'))
    || sourceImage(scene, 'diorama_wall_cap');
  if (!wallCap) return null;

  const manifest = scene.cache?.json?.get('nli_manifest');
  const revision = manifest ? KEYS.map((key) => manifest.entries.find((e) => e.key === key).sha256.slice(0, 8)).join('-') : 'stub';
  const key = `ground_fg_${def.key}_${NLI_GROUND_RECIPE}_${revision}`;
  if (scene.textures.exists(key)) return key;

  const canvas = canvasOf(def.w * TILE, def.h * TILE);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const profile = NLI_GROUND_PROFILES[def.key] || { base: '#77717d', wall: '#42404b' };
  const mood = INDOOR_BIOME_TINT[def.key] || {
    floor: profile.base, floorAlpha: 0.36, wall: profile.wall, wallAlpha: 0.36, faceAlpha: 0.24,
  };
  const isWall = (tx, ty) => def.grid[ty]?.[tx] === T.DWALL;
  const isFloor = (tx, ty) => def.grid[ty]?.[tx] === T.DFLOOR;
  const isSanctum = def.floorTexture === 'sf_tile_sanctum_marble';
  const capPat = prepareWallCapPattern(ctx, wallCap, isSanctum);

  const roundPath = (x, y, w, h, rTL, rTR, rBR, rBL) => {
    ctx.beginPath();
    ctx.moveTo(x + rTL, y);
    ctx.lineTo(x + w - rTR, y);
    if (rTR) ctx.quadraticCurveTo(x + w, y, x + w, y + rTR);
    ctx.lineTo(x + w, y + h - rBR);
    if (rBR) ctx.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
    ctx.lineTo(x + rBL, y + h);
    if (rBL) ctx.quadraticCurveTo(x, y + h, x, y + h - rBL);
    ctx.lineTo(x, y + rTL);
    if (rTL) ctx.quadraticCurveTo(x, y, x + rTL, y);
    ctx.closePath();
  };

  // 1. Unified seamless foreground wall caps for any wall row immediately south of a walkable floor tile
  const fgMask = buildUnifiedWallCapMask(def, isWall, isFloor, { foregroundOnly: true });
  const fgLayer = canvasOf(canvas.width, canvas.height);
  const fgCtx = fgLayer.getContext('2d');
  fgCtx.drawImage(fgMask, 0, 0);
  fgCtx.globalCompositeOperation = 'source-in';
  fgCtx.fillStyle = capPat;
  fgCtx.fillRect(0, 0, fgLayer.width, fgLayer.height);
  fgCtx.save();
  fgCtx.globalCompositeOperation = 'multiply';
  fgCtx.globalAlpha = isSanctum ? mood.wallAlpha * 0.35 : mood.wallAlpha;
  fgCtx.fillStyle = mood.wall;
  fgCtx.fillRect(0, 0, fgLayer.width, fgLayer.height);
  fgCtx.restore();
  fgCtx.globalCompositeOperation = 'destination-in';
  fgCtx.drawImage(fgMask, 0, 0);
  ctx.drawImage(fgLayer, 0, 0);

  for (let y = 1; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (!isWall(x, y) || !isFloor(x, y - 1)) continue;
      const dx = x * TILE;
      const dy = y * TILE;
      const hasFrontFace = isFloor(x, y + 1);
      const wW = isWall(x - 1, y);
      const wE = isWall(x + 1, y);
      const capH = hasFrontFace ? Math.round(TILE * 0.36) : Math.round(TILE * 0.44);
      const lPad = !wW ? 12 : 0;
      const rPad = !wE ? 12 : 0;
      ctx.fillStyle = isSanctum ? 'rgba(255, 244, 204, 0.62)' : 'rgba(255, 248, 228, 0.40)';
      ctx.fillRect(dx + lPad, dy, TILE - lPad - rPad, 3);
      ctx.fillStyle = 'rgba(20, 14, 24, 0.42)';
      ctx.fillRect(dx, dy + capH - 3, TILE, 3);
    }
  }

  // 2. Overhead carved stone archway lintel beams across horizontal partition doorways
  const doorways = findIndoorDoorwaySpans(def.grid);
  for (const { y, xStart, xEnd } of doorways) {
    const lx = xStart * TILE - 10;
    const ly = y * TILE;
    const lw = (xEnd - xStart + 1) * TILE + 20;
    const lh = 34;

    ctx.save();
    roundPath(lx, ly, lw, lh, 6, 6, 8, 8);
    ctx.clip();
    ctx.fillStyle = capPat;
    ctx.fillRect(lx, ly, lw, lh);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isSanctum ? mood.wallAlpha * 0.35 : mood.wallAlpha + 0.06;
    ctx.fillStyle = mood.wall;
    ctx.fillRect(lx, ly, lw, lh);
    ctx.restore();

    // Carved lintel cornice highlight, underside soffit shadow & side stone corbels
    ctx.fillStyle = isSanctum ? 'rgba(255, 244, 204, 0.66)' : 'rgba(255, 248, 226, 0.46)';
    ctx.fillRect(lx + 4, ly, lw - 8, 3);
    ctx.fillStyle = 'rgba(16, 10, 22, 0.56)';
    ctx.fillRect(lx + 2, ly + lh - 5, lw - 4, 5);
    // Decorative keystone accent at archway center
    const midX = lx + lw / 2;
    ctx.fillStyle = 'rgba(255, 236, 186, 0.28)';
    ctx.fillRect(midX - 18, ly + 4, 36, lh - 10);
    ctx.strokeStyle = 'rgba(24, 18, 30, 0.50)';
    ctx.lineWidth = 2;
    ctx.strokeRect(midX - 18, ly + 4, 36, lh - 10);
  }

  // 2b. Walk-under vertical doorway stone arch lintels (West <-> Center <-> East partition arches!)
  for (let x = 2; x < def.w - 2; x++) {
    let y = 2;
    while (y < def.h - 2) {
      if (isFloor(x, y) && isWall(x, y - 1) && isFloor(x - 1, y) && isFloor(x + 1, y)) {
        let yEnd = y;
        while (yEnd + 1 < def.h - 2 && isFloor(x, yEnd + 1) && isFloor(x - 1, yEnd + 1) && isFloor(x + 1, yEnd + 1)) {
          yEnd++;
        }
        if (yEnd - y + 1 <= 4 && isWall(x, yEnd + 1)) {
          const lx = x * TILE + 8;
          const ly = y * TILE - 10;
          const lw = TILE - 16;
          const lh = 34;
          ctx.save();
          roundPath(lx, ly, lw, lh, 6, 6, 8, 8);
          ctx.clip();
          ctx.fillStyle = capPat;
          ctx.fillRect(lx, ly, lw, lh);
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = isSanctum ? mood.wallAlpha * 0.35 : mood.wallAlpha + 0.06;
          ctx.fillStyle = mood.wall;
          ctx.fillRect(lx, ly, lw, lh);
          ctx.restore();
          ctx.fillStyle = isSanctum ? 'rgba(255, 244, 204, 0.62)' : 'rgba(255, 248, 226, 0.44)';
          ctx.fillRect(lx + 4, ly, lw - 8, 3);
          ctx.fillStyle = 'rgba(14, 10, 26, 0.56)';
          ctx.fillRect(lx + 2, ly + lh - 5, lw - 4, 5);
        }
        y = yEnd + 1;
      } else {
        y++;
      }
    }
  }

  scene.textures.addCanvas(key, canvas);
  return key;
}
