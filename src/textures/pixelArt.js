// ============================================================
// NLI 预览优先使用 Boot 已加载的同尺寸 PNG。
// 下方旧绘图仅供无浏览器、无Phaser Scene的smoke桩；产品缺图不回退。
// 仍在正常运行时生成的只有技术用途的 8×8 光点 particle。
// ============================================================

export const S = 1;
const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// 兼容导出（光效用）
export function rg(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

// ---------- Kenney 风格调色板 ----------
const P = {
  line: '#3f2631',        // Kenney 通用描边
  stone: '#b4b0c4', stoneL: '#d0ccdc', stoneD: '#84809a', stoneDD: '#5d5970',
  gold: '#ffd257', goldD: '#d99a28',
  glow: '#3ddad7', red: '#f25670', pink: '#ff8a9d',
  crystal: '#57d9d0', crystalL: '#bdf7ef', crystalD: '#1f8494',
};

// ---------- 像素原语 ----------
const px = (ctx, x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
const rect = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };
const hline = (ctx, x0, x1, y, c) => rect(ctx, x0, y, x1 - x0 + 1, 1, c);
function edisc(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.15) ctx.fillRect((cx + x) | 0, (cy + y) | 0, 1, 1);
  }
}
/** 自动外描边（深紫 1px） */
function outline(ctx, w, h, color = P.line) {
  const data = ctx.getImageData(0, 0, w, h).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 40;
  const marks = [];
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (solid(x, y)) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
      if (x >= 0 && y >= 0 && x < w && y < h) marks.push([x, y]);
    }
  }
  ctx.fillStyle = color;
  marks.forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
}

function makePx(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  scene.textures.addCanvas(key, canvas);
}

// ============================================================
// 代码碎片 / 爱心
// ============================================================
function drawShard(ctx) {
  const cx = 10;
  for (let i = 0; i < 10; i++) rect(ctx, cx - i * 0.9 | 0, 2 + i, (i * 1.8 | 0) + 1, 1, P.gold);
  for (let i = 0; i < 10; i++) rect(ctx, cx - (9 - i) * 0.9 | 0, 12 + i, ((9 - i) * 1.8 | 0) + 1, 1, P.goldD);
  rect(ctx, cx - 1, 4, 2, 4, '#fff3b0');
  px(ctx, cx + 2, 8, '#ffffff');
  outline(ctx, 20, 24);
}

function drawHeart(ctx, mode) {
  const c = mode === 'empty' ? P.stone : P.red;
  const cD = mode === 'empty' ? P.stoneD : '#d63a56';
  rect(ctx, 2, 2, 4, 2, c); rect(ctx, 10, 2, 4, 2, c);
  rect(ctx, 1, 4, 13, 3, c);
  rect(ctx, 2, 7, 11, 2, c);
  rect(ctx, 4, 9, 7, 2, c);
  rect(ctx, 6, 11, 3, 1, c);
  hline(ctx, 1, 13, 6, cD);
  if (mode === 'half') {
    rect(ctx, 8, 2, 6, 2, P.stone); rect(ctx, 8, 4, 6, 3, P.stone);
    rect(ctx, 8, 7, 5, 2, P.stone); rect(ctx, 8, 9, 3, 2, P.stone);
    hline(ctx, 8, 13, 6, P.stoneD);
  }
  px(ctx, 3, 3, '#ffffff'); px(ctx, 4, 2, '#ffffff');
  outline(ctx, 15, 13);
}

// ============================================================
// 传送门 / 水晶 / 蘑菇
// ============================================================
function drawPortal(ctx) {
  const w = 48, cx = 24;
  for (let i = 0; i < 4; i++) rect(ctx, 4 + i, 44 - i, 2, i + 1, P.stone);
  rect(ctx, 4, 12, 5, 33, P.stone);
  rect(ctx, 39, 12, 5, 33, P.stone);
  rect(ctx, 4, 6, 40, 8, P.stone);
  rect(ctx, 4, 6, 40, 2, P.stoneL);
  rect(ctx, 9, 12, 30, 33, '#191525');
  for (let i = 0; i < 30; i++) {
    const a = i * 0.55;
    const r = 2 + i * 0.32;
    px(ctx, cx + Math.cos(a) * r | 0, 28 + Math.sin(a) * r * 0.8 | 0, i % 3 ? 'rgba(61,218,215,0.5)' : 'rgba(160,245,240,0.8)');
  }
  rect(ctx, 8, 44, 32, 3, P.stoneD);
  outline(ctx, w, 48);
}

function drawCrystal(ctx) {
  const w = 32, h = 36, cx = 16;
  edisc(ctx, cx, 31, 10, 3, P.stoneD);
  for (let i = 0; i < 8; i++) rect(ctx, 6 - (i * 0.3 | 0), 22 + i, (i * 0.6 | 0) + 1, 1, P.crystalD);
  for (let i = 0; i < 8; i++) rect(ctx, 26 - (i * 0.3 | 0), 20 + i, (i * 0.6 | 0) + 1, 1, P.crystalD);
  for (let i = 0; i < 20; i++) {
    const half = i < 10 ? i * 0.7 : (19 - i) * 0.7;
    rect(ctx, cx - half | 0, 4 + i, (half * 2 | 0) + 1, 1, i < 5 ? P.crystalL : P.crystal);
  }
  rect(ctx, cx - 2, 8, 2, 12, P.crystalL);
  px(ctx, cx + 1, 6, '#ffffff');
  outline(ctx, w, h);
}

function drawShroom(ctx) {
  const w = 20, cx = 10;
  ctx.fillStyle = 'rgba(120,255,235,0.18)';
  ctx.fillRect(0, 0, w, w);
  rect(ctx, cx - 2, 10, 4, 8, '#f2ead2');
  rect(ctx, cx - 2, 10, 1, 8, '#d8ceb0');
  for (let i = 0; i < 8; i++) {
    const half = i < 4 ? i + 3 : (7 - i) + 3;
    rect(ctx, cx - half, 2 + i, half * 2 + 1, 1, i < 3 ? '#8ff5e4' : '#35c8c0');
  }
  hline(ctx, cx - 6, cx + 6, 9, '#1d9aa0');
  px(ctx, cx - 3, 4, '#e8fffc'); px(ctx, cx + 2, 3, '#e8fffc'); px(ctx, cx, 6, '#e8fffc');
  outline(ctx, w, w);
}

// ============================================================
// 特效
// ============================================================
function makeSlash(scene) {
  for (let f = 0; f < 3; f++) {
    const sz = 28;
    makePx(scene, `slash_${f}`, sz, sz, (ctx) => {
      const cx = sz / 2;
      const spread = 0.5 + f * 0.45;
      ctx.globalAlpha = 0.95 - f * 0.3;
      for (let a = -spread; a <= spread; a += 0.09) {
        const x0 = cx + Math.cos(a - Math.PI / 4) * 11 | 0;
        const y0 = cx + Math.sin(a - Math.PI / 4) * 11 | 0;
        ctx.fillStyle = a > -spread * 0.4 && a < spread * 0.4 ? P.gold : '#ffffff';
        ctx.fillRect(x0, y0, 2, 2);
      }
      ctx.globalAlpha = 1;
    });
  }
}

function makeParticle(scene) {
  makePx(scene, 'particle', 8, 8, (ctx) => {
    ctx.fillStyle = rg(ctx, 4, 4, 4, [
      [0, 'rgba(255,255,255,1)'], [0.55, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, 8, 8);
  });
}

function makeDioramaLights(scene) {
  makePx(scene, 'fx_light_pool', 64, 64, (ctx) => {
    ctx.fillStyle = rg(ctx, 32, 32, 32, [
      [0, 'rgba(255,248,214,0.95)'],
      [0.35, 'rgba(255,214,132,0.52)'],
      [0.72, 'rgba(255,176,84,0.16)'],
      [1, 'rgba(255,160,64,0)'],
    ]);
    ctx.fillRect(0, 0, 64, 64);
  });
  makePx(scene, 'fx_sunbeam', 96, 256, (ctx) => {
    const hg = ctx.createLinearGradient(0, 0, 96, 0);
    hg.addColorStop(0, 'rgba(255,248,212,0)');
    hg.addColorStop(0.5, 'rgba(255,248,212,0.85)');
    hg.addColorStop(1, 'rgba(255,248,212,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, 96, 256);
    const vg = ctx.createLinearGradient(0, 0, 0, 256);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.2, 'rgba(255,255,255,1)');
    vg.addColorStop(0.75, 'rgba(255,255,255,0.65)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 96, 256);
    ctx.globalCompositeOperation = 'source-over';
  });
}

// ============================================================
// Stone gate (closed/open) and torch (legacy scale template, displayed ×3 / ×3.5)
// ============================================================
function drawGate(ctx, open) {
  const w = 64, h = 64;
  // 门洞
  rect(ctx, 12, 10, 40, 50, '#1c1830');
  if (!open) {
    // 木栅栏
    for (const bx of [16, 26, 36, 46]) {
      rect(ctx, bx, 10, 4, 50, '#8a5a33');
      px(ctx, bx, 16, '#6e4426'); px(ctx, bx + 2, 30, '#6e4426');
    }
    hline(ctx, 12, 52, 22, '#6e4426');
    hline(ctx, 12, 52, 44, '#6e4426');
  } else {
    rect(ctx, 12, 10, 40, 14, 'rgba(61,218,215,0.15)');
  }
  // 石柱
  for (const pxx of [4, 48]) {
    rect(ctx, pxx, 8, 12, 52, P.stone);
    rect(ctx, pxx, 8, 12, 3, P.stoneL);
    rect(ctx, pxx, 56, 12, 4, P.stoneD);
    hline(ctx, pxx + 1, pxx + 10, 20, P.stoneD);
    hline(ctx, pxx + 1, pxx + 10, 36, P.stoneD);
    px(ctx, pxx + 2, 50, '#6aaa5a');
  }
  // 顶梁
  rect(ctx, 0, 2, 64, 8, P.stone);
  rect(ctx, 0, 2, 64, 3, P.stoneL);
  rect(ctx, 0, 8, 64, 2, P.stoneDD);
  for (let i = 0; i < 8; i++) px(ctx, 18, 10 + i * 2, '#6fbf5e');
  for (let i = 0; i < 6; i++) px(ctx, 44, 10 + i * 3, '#6fbf5e');
  outline(ctx, w, h);
}

function drawTorch(ctx) {
  const cx = 8;
  // 木杆
  rect(ctx, cx - 1, 12, 3, 18, '#8a5a33');
  px(ctx, cx - 1, 16, '#6e4426'); px(ctx, cx + 1, 20, '#6e4426');
  rect(ctx, cx - 2, 12, 5, 2, '#6e4426');
  edisc(ctx, cx, 11, 5, 2, P.stoneD);
  // Flame (static pillar; animated flame overlaid by the fire animation)
  px(ctx, cx, 2, '#fff3b0');
  rect(ctx, cx - 1, 3, 3, 2, '#ffc35c');
  rect(ctx, cx - 2, 5, 5, 3, '#f07830');
  rect(ctx, cx - 1, 8, 3, 2, '#ffc35c');
  px(ctx, cx + 1, 4, '#fff3b0');
  outline(ctx, 16, 32);
}

/** Zelda-style golden-trimmed oak treasure chest (32×28, closed / open) */
function drawChest(ctx, open) {
  const w = 32, h = 28;
  // Chest lower body (warm oak + shadow bottom)
  rect(ctx, 4, 13, 24, 12, '#8b4e24');
  rect(ctx, 4, 22, 24, 3, '#633417');
  // Gold side bands & base trim
  rect(ctx, 4, 13, 3, 12, P.goldD);
  rect(ctx, 25, 13, 3, 12, P.goldD);
  hline(ctx, 4, 27, 24, P.goldD);
  hline(ctx, 4, 27, 13, P.gold);
  if (!open) {
    // Arched closed lid
    rect(ctx, 5, 6, 22, 7, '#a8612f');
    hline(ctx, 6, 25, 5, '#c4793c');
    rect(ctx, 5, 6, 3, 7, P.gold);
    rect(ctx, 24, 6, 3, 7, P.gold);
    hline(ctx, 5, 26, 6, P.gold);
    // Center golden clasp + specular highlight
    rect(ctx, 14, 11, 4, 5, P.gold);
    rect(ctx, 15, 12, 2, 2, '#fff4b8');
    px(ctx, 9, 8, '#ffdca8');
    px(ctx, 10, 8, '#ffdca8');
  } else {
    // Tilted open lid & golden interior glow
    rect(ctx, 5, 3, 22, 6, '#753f1c');
    rect(ctx, 5, 3, 3, 6, P.goldD);
    rect(ctx, 24, 3, 3, 6, P.goldD);
    hline(ctx, 5, 26, 3, P.gold);
    // Radiant golden treasure glow inside open cavity
    rect(ctx, 6, 9, 20, 5, '#3b1e10');
    rect(ctx, 8, 10, 16, 3, '#ffd257');
    rect(ctx, 11, 9, 10, 2, '#fff7c2');
    rect(ctx, 14, 13, 4, 3, P.goldD);
  }
  outline(ctx, w, h);
}

// ============================================================
// 入口：生成全部程序化贴图
// ============================================================
export function generateAllTextures(scene) {
  // 不按“缺了几个key”判断模式，避免真实加载失败时混入旧图。
  const smokeStub = typeof window === 'undefined' && !scene.sys && !scene.game;
  if (!smokeStub) {
    makeParticle(scene);
    makeDioramaLights(scene);
    makePx(scene, 'chest_closed', 32, 28, (ctx) => drawChest(ctx, false));
    makePx(scene, 'chest_open', 32, 28, (ctx) => drawChest(ctx, true));
    return;
  }
  makePx(scene, 'shard', 20, 24, drawShard);
  makePx(scene, 'heart_full', 15, 13, (ctx) => drawHeart(ctx, 'full'));
  makePx(scene, 'portal_door', 48, 48, drawPortal);
  makePx(scene, 'crystal', 32, 36, drawCrystal);
  makePx(scene, 'shroom', 20, 20, drawShroom);
  makePx(scene, 'gate_closed', 64, 64, (ctx) => drawGate(ctx, false));
  makePx(scene, 'gate_open', 64, 64, (ctx) => drawGate(ctx, true));
  makePx(scene, 'torch_0', 16, 32, drawTorch);
  makePx(scene, 'chest_closed', 32, 28, (ctx) => drawChest(ctx, false));
  makePx(scene, 'chest_open', 32, 28, (ctx) => drawChest(ctx, true));

  makeSlash(scene);
  makeParticle(scene);
  makeDioramaLights(scene);
}

// ---------- 动画 ----------
export function createAnimations(scene) {
  const frame = (key) => ({ key });
  const mk = (key, textures, frameRate, repeat) =>
    scene.anims.exists(key) || scene.anims.create({
      key, frames: textures.map(frame), frameRate, repeat,
    });
  mk('slash', ['slash_0', 'slash_1', 'slash_2'], 18, 0);
}
