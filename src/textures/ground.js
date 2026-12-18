// NLI产品地面：只组合已导出的平面Q材质；最终grid是唯一边界依据。
import { T } from '../data/maps.js';
import { MATERIAL_ALPHA, NLI_GROUND_PROFILES, NLI_GROUND_RECIPE, NLI_TERRAIN_ASSETS, VILLAGE_GROUND_PADS } from './nliGroundProfiles.js';
import { gatherSoftTerrainAssets, drawSoftFantasyOutdoor } from './softTerrain.js';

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

// Rich per-biome atmospheric mood tints for carved 2.5D diorama interiors
// (keeps warm temple limestone in Ch. 1 Dungeon while making Forge, Cave,
// Signal Sanctum, Dark Matter Core, and Graduation Sanctum unmistakable)
const INDOOR_BIOME_TINT = Object.freeze({
  Dungeon: { floor: '#e2c9a2', floorAlpha: 0.24, wall: '#5e5870', wallAlpha: 0.26, faceAlpha: 0.14 },
  Cave:    { floor: '#6ca385', floorAlpha: 0.42, wall: '#315749', wallAlpha: 0.42, faceAlpha: 0.28 },
  SciLair: { floor: '#8e74b8', floorAlpha: 0.40, wall: '#4a356e', wallAlpha: 0.40, faceAlpha: 0.26 },
  C4L:     { floor: '#5f9bc9', floorAlpha: 0.44, wall: '#2a5178', wallAlpha: 0.44, faceAlpha: 0.30 },
  C5F:     { floor: '#bf6d43', floorAlpha: 0.46, wall: '#6e2e1d', wallAlpha: 0.48, faceAlpha: 0.34 },
  C5L:     { floor: '#b05d38', floorAlpha: 0.50, wall: '#5c2418', wallAlpha: 0.50, faceAlpha: 0.36 },
  C6F:     { floor: '#6ba382', floorAlpha: 0.40, wall: '#2f5741', wallAlpha: 0.40, faceAlpha: 0.28 },
  C6L:     { floor: '#589477', floorAlpha: 0.46, wall: '#244a3a', wallAlpha: 0.46, faceAlpha: 0.32 },
  C7L:     { floor: '#8669c4', floorAlpha: 0.48, wall: '#3e2c73', wallAlpha: 0.48, faceAlpha: 0.34 },
  C8F:     { floor: '#4f62b5', floorAlpha: 0.50, wall: '#222d66', wallAlpha: 0.52, faceAlpha: 0.38 },
  C8L:     { floor: '#4453a8', floorAlpha: 0.54, wall: '#1b2357', wallAlpha: 0.56, faceAlpha: 0.42 },
  C9L:     { floor: '#5d76b8', floorAlpha: 0.46, wall: '#2d3f73', wallAlpha: 0.46, faceAlpha: 0.32 },
  C10F:    { floor: '#7464b8', floorAlpha: 0.46, wall: '#382d6b', wallAlpha: 0.48, faceAlpha: 0.34 },
  C10L:    { floor: '#6554ad', floorAlpha: 0.50, wall: '#2c225c', wallAlpha: 0.52, faceAlpha: 0.36 },
  C11L:    { floor: '#c9b073', floorAlpha: 0.34, wall: '#4c4673', wallAlpha: 0.36, faceAlpha: 0.22 },
  BossRush:{ floor: '#8264bf', floorAlpha: 0.44, wall: '#31235c', wallAlpha: 0.48, faceAlpha: 0.30 },
});

function drawIndoor(ctx, def, patterns, profile, diorama) {
  if (diorama?.floor && diorama?.wallFace && diorama?.wallCap) {
    const mood = INDOOR_BIOME_TINT[def.key] || {
      floor: profile.base, floorAlpha: 0.36, wall: profile.wall, wallAlpha: 0.36, faceAlpha: 0.24,
    };
    const isWall = (tx, ty) => def.grid[ty]?.[tx] === T.DWALL;
    const isFloor = (tx, ty) => def.grid[ty]?.[tx] === T.DFLOOR;

    // 1. Crisp 4×4 carved diorama travertine slabs (512px repeat) + subtle per-cell tonal variation
    const floorTile = canvasOf(TILE * 4, TILE * 4);
    floorTile.getContext('2d').drawImage(diorama.floor, 0, 0, TILE * 4, TILE * 4);
    ctx.fillStyle = ctx.createPattern(floorTile, 'repeat');
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Rich chapter biome mood wash so each boss lair/forge/core has distinct atmosphere
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = mood.floorAlpha;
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
    const aoNorth = [[0, 'rgba(16, 10, 22, 0.48)'], [0.42, 'rgba(16, 10, 22, 0.18)'], [1, 'rgba(16, 10, 22, 0)']];
    const aoSide = [[0, 'rgba(16, 10, 22, 0.36)'], [0.48, 'rgba(16, 10, 22, 0.13)'], [1, 'rgba(16, 10, 22, 0)']];
    const aoSouth = [[0, 'rgba(16, 10, 22, 0.28)'], [1, 'rgba(16, 10, 22, 0)']];

    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (!isFloor(x, y)) continue;
        const dx = x * TILE, dy = y * TILE;
        const wN = isWall(x, y - 1), wS = isWall(x, y + 1);
        const wW = isWall(x - 1, y), wE = isWall(x + 1, y);
        if (wN) fillGrad(dx, dy, TILE, 58, 0, dy, 0, dy + 58, aoNorth);
        if (wW) fillGrad(dx, dy, 38, TILE, dx, 0, dx + 38, 0, aoSide);
        if (wE) fillGrad(dx + TILE - 38, dy, 38, TILE, dx + TILE, 0, dx + TILE - 38, 0, aoSide);
        if (wS) fillGrad(dx, dy + TILE - 28, TILE, 28, 0, dy + TILE, 0, dy + TILE - 28, aoSouth);
        // Arched partition doorway threshold shadow (passage tile flanked east or west by partition wall)
        if (!wN && !wS && (wW || wE) && (isWall(x - 1, y) || isWall(x + 1, y))) {
          ctx.fillStyle = 'rgba(20, 14, 28, 0.14)';
          ctx.fillRect(dx, dy, TILE, TILE);
        }
      }
    }

    // 3. Sculpted 2.5D Cutaway Diorama Walls (rounded beveled slate caps + full ashlar south faces)
    const capTile = canvasOf(TILE * 4, TILE * 4);
    capTile.getContext('2d').drawImage(diorama.wallCap, 0, 0, TILE * 4, TILE * 4);
    const capPat = ctx.createPattern(capTile, 'repeat');

    const faceTile = canvasOf(TILE * 2, Math.round(TILE * 0.68));
    const fCtx = faceTile.getContext('2d');
    fCtx.drawImage(diorama.wallFace, 0, 0, faceTile.width, faceTile.height);
    fCtx.save();
    fCtx.globalCompositeOperation = 'multiply';
    fCtx.globalAlpha = mood.faceAlpha;
    fCtx.fillStyle = mood.floor;
    fCtx.fillRect(0, 0, faceTile.width, faceTile.height);
    fCtx.restore();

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

    def.grid.forEach((row, y) => row.forEach((v, x) => {
      const dx = x * TILE, dy = y * TILE;
      if (v === T.VOID) {
        ctx.fillStyle = '#171426';
        ctx.fillRect(dx, dy, TILE, TILE);
        return;
      }
      if (v !== T.DWALL) return;
      const hasFrontFace = isFloor(x, y + 1);
      const wN = isWall(x, y - 1), wS = isWall(x, y + 1);
      const wW = isWall(x - 1, y), wE = isWall(x + 1, y);
      const capH = hasFrontFace ? Math.round(TILE * 0.36) : TILE;
      const rad = 16;
      const rTL = (!wN && !wW) ? rad : 0;
      const rTR = (!wN && !wE) ? rad : 0;
      const rBL = (!wS && !wW && !hasFrontFace) ? rad : 0;
      const rBR = (!wS && !wE && !hasFrontFace) ? rad : 0;

      // Wall cap (beveled rounded slate stone)
      ctx.save();
      roundPath(dx, dy, TILE, capH, rTL, rTR, rBR, rBL);
      ctx.clip();
      ctx.fillStyle = capPat;
      ctx.fillRect(dx, dy, TILE, TILE);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = mood.wallAlpha;
      ctx.fillStyle = mood.wall;
      ctx.fillRect(dx, dy, TILE, TILE);
      ctx.restore();

      // Dual-bevel cap rim strokes along exposed edges (PhaserDungeon Link's Awakening style)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (!wN && y > 0) {
        ctx.fillStyle = 'rgba(255, 246, 224, 0.34)';
        ctx.fillRect(dx, dy, TILE, 3);
      }
      if (!wW && x > 0) {
        ctx.fillStyle = 'rgba(255, 246, 224, 0.24)';
        ctx.fillRect(dx, dy, 3, capH);
      }
      if (!wE && x < def.w - 1) {
        ctx.fillStyle = 'rgba(18, 14, 24, 0.44)';
        ctx.fillRect(dx + TILE - 3, dy, 3, capH);
      }
      if (!wS && !hasFrontFace && y < def.h - 1) {
        ctx.fillStyle = 'rgba(18, 14, 24, 0.52)';
        ctx.fillRect(dx, dy + capH - 4, TILE, 4);
      }
      ctx.restore();

      if (hasFrontFace) {
        // Dentil-molded carved limestone wall face along the lower 64% of south-facing walls
        const faceY = dy + Math.round(TILE * 0.36);
        const faceH = TILE - Math.round(TILE * 0.36);
        const srcX = (x % 2) * TILE;
        ctx.drawImage(faceTile, srcX, 0, TILE, faceTile.height, dx, faceY, TILE, faceH);
        // Cornice top lip specular highlight + cornice drop overhang shadow
        ctx.fillStyle = 'rgba(255, 248, 228, 0.44)';
        ctx.fillRect(dx, faceY, TILE, 3);
        fillGrad(dx, faceY + 3, TILE, 18, 0, faceY + 3, 0, faceY + 21, [
          [0, 'rgba(22, 16, 18, 0.42)'],
          [1, 'rgba(22, 16, 18, 0)'],
        ]);
        // Base plinth grounding crease where stone wall meets the floor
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
    const diorama = indoor ? {
      floor: sourceImage(scene, 'diorama_floor'),
      wallFace: sourceImage(scene, 'diorama_wall_face'),
      wallCap: sourceImage(scene, 'diorama_wall_cap'),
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
  const wallCap = sourceImage(scene, 'diorama_wall_cap');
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

  const capTile = canvasOf(TILE * 4, TILE * 4);
  capTile.getContext('2d').drawImage(wallCap, 0, 0, TILE * 4, TILE * 4);
  const capPat = ctx.createPattern(capTile, 'repeat');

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

  // 1. Foreground wall caps for any wall row immediately south of a walkable floor tile
  for (let y = 1; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (!isWall(x, y) || !isFloor(x, y - 1)) continue;
      const dx = x * TILE;
      const dy = y * TILE;
      const hasFrontFace = isFloor(x, y + 1);
      const wW = isWall(x - 1, y);
      const wE = isWall(x + 1, y);
      const capH = hasFrontFace ? Math.round(TILE * 0.36) : Math.round(TILE * 0.44);
      const rad = 16;
      const rTL = !wW ? rad : 0;
      const rTR = !wE ? rad : 0;

      ctx.save();
      roundPath(dx, dy, TILE, capH, rTL, rTR, 0, 0);
      ctx.clip();
      ctx.fillStyle = capPat;
      ctx.fillRect(dx, dy, TILE, capH);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = mood.wallAlpha;
      ctx.fillStyle = mood.wall;
      ctx.fillRect(dx, dy, TILE, capH);
      ctx.restore();

      // Specular top-left bevel highlight + dark bottom lip
      ctx.fillStyle = 'rgba(255, 246, 224, 0.36)';
      ctx.fillRect(dx, dy, TILE, 3);
      ctx.fillStyle = 'rgba(18, 14, 24, 0.42)';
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
    ctx.globalAlpha = mood.wallAlpha + 0.06;
    ctx.fillStyle = mood.wall;
    ctx.fillRect(lx, ly, lw, lh);
    ctx.restore();

    // Carved lintel cornice highlight, underside soffit shadow & side stone corbels
    ctx.fillStyle = 'rgba(255, 248, 226, 0.46)';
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

  scene.textures.addCanvas(key, canvas);
  return key;
}
