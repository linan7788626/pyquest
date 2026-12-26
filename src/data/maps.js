// ============================================================
// 地图数据：全部由代码程序化生成（瓦片索引 + 道具标记）
// 瓦片索引见 textures/pixelArt.js 的 drawGroundTile：
// 0草地 1草地2 2土路 3水 4水2 5花草地 6地牢地板 7地牢墙 8虚空
//
// 所有构建器接收 chapter 配置 ch（见 data/chapters.js），并统一使用
// 标准 spawn 键：
//   野外 field：'start'(仅第1章) / 'fromLair' / 'fromPrev' / 'fromNext'
//   巢穴 lair ：'fromField'
// 标准传送门：
//   field → lair      spawn 'fromField'（需 ch.gateOpen）
//   lair  → field     spawn 'fromLair'
//   field → nextField spawn 'fromPrev'（需 ch.done）
//   field → prevField spawn 'fromNext'（常开）
// ============================================================

import { chestForChapter } from '../core/treasures.js';
import { heartPieceForChapter } from '../core/heartPieces.js';
import { buildMultiRoomDungeon } from './dungeons.js';

export const T = { GRASS: 0, GRASS2: 1, PATH: 2, WATER: 3, WATER2: 4, FLOWER: 5, DFLOOR: 6, DWALL: 7, VOID: 8, WATER3: 9, GRASS3: 10, GRASS4: 11 };

// 确定性伪随机（保证每次进入地图布局一致）
function lcg(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const px = (t) => t * 128;      // 瓦片 → 像素（tile 64px ×2 = 128px）
const pc = (t) => t * 128 + 64; // 瓦片 → 像素（格子中心）

/**
 * Deterministic post-pass that carves 2x2 scenic abyssal chasms (T.VOID) in indoor
 * dungeon/lair side alcoves strictly AFTER all seeded rolls, verifying >= 2.2-tile
 * clearance from every prop, rune, slime, boss, spawn, and push-crate rail.
 */
export function carveSafeAbyssChasms(def, candidateOrigins = null) {
  if (!def?.grid || def.key === 'Village') return 0;
  const w = def.w;
  const h = def.h;
  const origins = candidateOrigins || [
    [2, 14],
    [w - 4, 14],
    [2, 4],
    [w - 4, 4],
  ];
  const occ = [
    ...(def.props || []).map((p) => ({ x: p.x / 128, y: p.y / 128 })),
    ...(def.slimes || []).map((s) => ({ x: s.x / 128, y: s.y / 128 })),
    ...(def.boss ? [{ x: def.boss.x / 128, y: def.boss.y / 128 }] : []),
    ...Object.values(def.spawns || {}).map((s) => ({ x: s.x / 128, y: s.y / 128 })),
  ];
  const crateBoxes = (def.props || [])
    .filter((p) => p.type === 'push_crate')
    .map((p) => ({
      minX: ((p.minX ?? p.x) / 128) - 1.5,
      maxX: ((p.maxX ?? p.x) / 128) + 1.5,
      minY: ((p.minY ?? p.y) / 128) - 1.5,
      maxY: ((p.maxY ?? p.y) / 128) + 1.5,
    }));

  let carved = 0;
  for (const [ox, oy] of origins) {
    if (ox < 2 || oy < 2 || ox + 2 > w - 2 || oy + 2 > h - 2) continue;
    const cells = [[ox, oy], [ox + 1, oy], [ox, oy + 1], [ox + 1, oy + 1]];
    const ok = cells.every(([cx, cy]) => {
      if (def.grid[cy]?.[cx] !== T.DFLOOR) return false;
      if (occ.some((o) => Math.hypot(o.x - (cx + 0.5), o.y - (cy + 0.5)) < 2.2)) return false;
      if (crateBoxes.some((b) => cx + 0.5 >= b.minX && cx + 0.5 <= b.maxX && cy + 0.5 >= b.minY && cy + 0.5 <= b.maxY)) return false;
      return true;
    });
    if (!ok) continue;
    // Pass 25 (M45): On the first carved chasm, if north row & side landings are safe DFLOOR,
    // span the middle row with a walkable v1.1.0 Rope Suspension Bridge over a 2x3 abyssal chasm!
    const canBridge = carved === 0 && oy - 1 >= 2
      && def.grid[oy]?.[ox - 1] === T.DFLOOR
      && def.grid[oy]?.[ox + 2] === T.DFLOOR
      && [[ox, oy - 1], [ox + 1, oy - 1]].every(([cx, cy]) => (
        def.grid[cy]?.[cx] === T.DFLOOR
        && !occ.some((o) => Math.hypot(o.x - (cx + 0.5), o.y - (cy + 0.5)) < 2.2)
        && !crateBoxes.some((b) => cx + 0.5 >= b.minX && cx + 0.5 <= b.maxX && cy + 0.5 >= b.minY && cy + 0.5 <= b.maxY)
      ));
    if (canBridge) {
      def.grid[oy - 1][ox] = T.VOID;
      def.grid[oy - 1][ox + 1] = T.VOID;
      def.grid[oy + 1][ox] = T.VOID;
      def.grid[oy + 1][ox + 1] = T.VOID;
      if (!def.bridgedVoidCells) def.bridgedVoidCells = [];
      def.bridgedVoidCells.push([ox, oy], [ox + 1, oy]);
      def.props.push({ type: 'rope_bridge', x: px(ox + 1), y: pc(oy), w: 336, h: 156 });
    } else {
      for (const [cx, cy] of cells) def.grid[cy][cx] = T.VOID;
    }
    carved += 1;
    if (carved >= 2) break;
  }
  return carved;
}

/**
 * Deterministic post-chasm indoor spot finder (Pass 29 / M49):
 * picks the first candidate tile that is walkable DFLOOR, >= minVoidDist tiles clear
 * of every T.VOID chasm cell, and >= minEntityDist tiles clear of all props/spawns/slimes/boss.
 */
function findSafeIndoorSpot(def, candidates, { minVoidDist = 2.25, minEntityDist = 1.55 } = {}) {
  if (!def?.grid) return null;
  const voids = [];
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (def.grid[y][x] === T.VOID) voids.push([x + 0.5, y + 0.5]);
    }
  }
  const entities = [
    ...(def.props || []).map((p) => [p.x / 128, p.y / 128]),
    ...(def.slimes || []).map((s) => [s.x / 128, s.y / 128]),
    ...(def.boss ? [[def.boss.x / 128, def.boss.y / 128]] : []),
    ...Object.values(def.spawns || {}).map((s) => [s.x / 128, s.y / 128]),
  ];
  for (const [tx, ty] of candidates) {
    if (tx < 2 || ty < 2 || tx >= def.w - 2 || ty >= def.h - 2) continue;
    if (def.grid[ty]?.[tx] !== T.DFLOOR) continue;
    const cx = tx + 0.5;
    const cy = ty + 0.5;
    if (voids.some(([vx, vy]) => Math.hypot(cx - vx, cy - vy) < minVoidDist)) continue;
    if (entities.some(([ex, ey]) => Math.hypot(cx - ex, cy - ey) < minEntityDist)) continue;
    return { tx, ty };
  }
  return null;
}

// ------------------------------------------------------------
// 第1章野外 · 诺瓦村庄（36 × 24）
// ------------------------------------------------------------
export function buildVillage(ch) {
  const w = 36, h = 24;
  const rand = lcg(20260916);
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => {
    const r = rand();
    if (r < 0.05) return T.GRASS3;
    if (r < 0.14) return T.GRASS2;
    if (r < 0.19) return T.GRASS4;
    return T.GRASS;
  }));

  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand() * w), y = Math.floor(rand() * h);
    grid[y][x] = T.FLOWER;
  }

  const trees = [];
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      if (y === 0 && (x === 12 || x === 13)) continue;
      trees.push({ tx: x, ty: y });
      grid[y][x] = T.GRASS;
    }
  }
  for (let y = 0; y < h; y++) {
    for (const x of [0, w - 1]) {
      if (x === w - 1 && y >= 9 && y <= 11) continue;
      trees.push({ tx: x, ty: y }); grid[y][x] = T.GRASS;
    }
  }
  [
    [3, 3], [16, 8], [5, 3], [27, 3], [28, 4], [29, 3], [30, 5],
    [3, 12], [4, 13], [30, 13], [31, 12], [24, 19], [25, 20], [26, 19],
    [16, 21], [20, 3], [21, 4], [22, 3], [33, 8], [31, 8], [17, 12], [18, 13],
  ].forEach(([tx, ty]) => trees.push({ tx, ty }));

  for (let y = 18; y <= 21; y++) {
    for (let x = 3; x <= 10; x++) {
      const edge = x === 3 || x === 10 || y === 18 || y === 21;
      grid[y][x] = edge && rand() < 0.5 ? T.WATER2 : T.WATER;
    }
  }
  [[2, 17], [11, 17], [2, 19], [11, 20], [5, 17], [8, 17]].forEach(([x, y]) => { grid[y][x] = T.FLOWER; });

  for (let y = 0; y <= 17; y++) { grid[y][12] = T.PATH; grid[y][13] = T.PATH; }
  for (let x = 6; x <= 33; x++) { grid[17][x] = T.PATH; grid[18][x] = T.PATH; }
  for (let y = 11; y <= 17; y++) grid[y][8] = T.PATH;
  for (let y = 10; y <= 17; y++) grid[y][33] = T.PATH;

  const house = { x: px(8), y: px(10.5) };

  return {
    key: ch.fieldKey,
    name: ch.fieldName,
    w, h,
    grid,
    colliding: [T.WATER, T.WATER2],
    ambient: null,
    spawns: {
      start: { x: pc(13.5), y: px(20.5) },
      fromLair: { x: pc(13), y: px(2.8) },
      fromNext: { x: px(31.5), y: pc(10) },
    },
    props: [
      { type: 'house', x: house.x, y: house.y },
      { type: 'npc', x: pc(11), y: pc(13), id: ch.npcKind },
      { type: 'rune', x: pc(17), y: pc(5), qid: 'v1' },
      { type: 'rune', x: pc(6), y: pc(15.5), qid: 'v2' },
      { type: 'rune', x: pc(28), y: pc(9), qid: 'v3' },
      { type: 'rune', x: pc(24), y: pc(12.5), qid: 'v4' },
      { type: 'rune', x: pc(4), y: pc(6), qid: 'v5' },
      { type: 'gate', x: pc(12.5), y: px(2.2) },
      ...(ch.nextKey ? [{ type: 'doorlink', x: pc(33), y: pc(10), to: ch.nextKey, spawn: 'fromPrev',
        label: ch.nextDoorLabel || '前方传送门', requires: { ch: ch.id, flag: 'done' },
        lockLines: ch.nextLockLines || ['传送门上凝着一层薄薄的迷雾。', '（似乎要先完成本章试炼，迷雾才会散去）'] }] : []),
      { type: 'training_sign', x: pc(11.8), y: pc(19.1) },
      { type: 'training_dummy', x: pc(14.6), y: pc(19.1) },
      // Mabe-style Village diorama set-dressing (zero rand/grid/spawn/rune changes; clear of all walk lanes)
      { type: 'cottage', variant: 'blue', x: pc(19.5), y: pc(14.6), enterTo: 'VillageShop', doorLabelZh: '星象杂货与书屋', doorLabelEn: 'Astral General Store & Study' },
      { type: 'cottage', variant: 'orange', x: pc(27.5), y: pc(14.4), enterTo: 'VillageSmithy', doorLabelZh: '铁砧锻冶工坊', doorLabelEn: 'Anvil & Forge Workshop' },
      { type: 'cottage', variant: 'inn', x: pc(30.5), y: pc(20.5), doorOffsetX: 0, enterTo: 'VillageInn', doorLabelZh: '星光旅店', doorLabelEn: 'Starlight Tavern & Inn' },
      { type: 'lantern', x: pc(29.1), y: pc(20.9) },
      {
        type: 'town_npc',
        npcType: 'villager',
        dialogId: 'village_greeter',
        x: pc(14.4),
        y: pc(11.3),
        waypoints: [[pc(14.4), pc(11.3)], [pc(15.6), pc(11.3)], [pc(14.4), pc(12.6)]],
        speed: 124,
        pauseDuration: 1.35,
        initialPause: 0.4,
      },
      {
        type: 'town_npc',
        npcType: 'guard',
        dialogId: 'village_guard',
        x: pc(10.8),
        y: pc(4.4),
        waypoints: [[pc(10.8), pc(4.4)], [pc(8.6), pc(4.4)], [pc(8.6), pc(6.2)], [pc(10.8), pc(6.2)]],
        speed: 144,
        pauseDuration: 1.0,
      },
      { type: 'market_stall', x: pc(15.3), y: pc(10.2) },
      { type: 'barrel', x: pc(16.8), y: pc(10.4) },
      { type: 'barrel', x: pc(17.2), y: pc(19.1) },
      { type: 'well', x: pc(10.1), y: pc(15.9) },
      { type: 'flowers_crates', x: pc(10.1), y: pc(10.6) },
      { type: 'flowers_crates', x: pc(21.3), y: pc(15.0) },
      { type: 'bench', x: pc(21.5), y: pc(21.1) },
      { type: 'fence', x: pc(18.5), y: pc(21.3) },
      { type: 'fence', x: pc(24.0), y: pc(15.1) },
      // Mabe-style cozy garden rail framing the village Well plaza (clear of Market Stall awning & paths)
      { type: 'fence', x: pc(10.0), y: pc(14.5) },
      // M13/M14 2.5D sculptural elevation & lakeside wooden dock (zero rand/grid/spawn/rune changes)
      { type: 'wood_bridge', x: pc(8.2), y: pc(18.92), w: 196, h: 98 },
      { type: 'cliff_plateau', x: pc(2.4), y: pc(8.5), w: 280, h: 224, stairs: true },
      ...[[16, 19], [19, 20], [15, 14], [22, 16], [10, 8], [26, 5]]
        .map(([tx, ty]) => ({ type: 'bush', x: pc(tx), y: pc(ty) })),
      ...trees.map((t) => ({ type: 'tree', x: pc(t.tx), y: pc(t.ty) })),
    ],
    slimes: [
      { x: pc(21), y: pc(8) },
      { x: pc(29), y: pc(16) },
      // Keep Castle front courtyard cozy & safe (Mabe Village feel); patrol wild western meadow instead
      { x: pc(3.5), y: pc(13.5) },
    ],
    portals: [
      { rect: { x: px(12), y: 0, w: 256, h: 160 }, to: ch.lairKey, spawn: 'fromField', label: ch.lairName },
      ...(ch.nextKey ? [{ rect: { x: px(34.2), y: px(9.2), w: 208, h: 320 }, to: ch.nextKey, spawn: 'fromPrev',
        label: ch.nextDoorLabel || '前方传送门', requires: { ch: ch.id, flag: 'done' }, lockHint: ch.nextLockHint || '迷雾封锁着传送门……' }] : []),
    ],
  };
}

// ------------------------------------------------------------
// 第1章巢穴 · 循环地牢（28 × 20）
// ------------------------------------------------------------
export function buildDungeon(ch) {
  const w = 28, h = 20;
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));

  for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }
  for (let x = 1; x < w - 1; x++) { grid[9][x] = T.DWALL; grid[14][x] = T.DWALL; }
  for (const x of [12, 13, 14, 15]) { grid[9][x] = T.DFLOOR; grid[14][x] = T.DFLOOR; }

  const torches = [
    [4, 1], [10, 1], [17, 1], [23, 1],
    [4, 10], [23, 10], [9, 15], [18, 15],
  ].map(([tx, ty]) => ({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));

  const dungeonDef = {
    key: ch.lairKey,
    name: ch.lairName,
    w, h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: 0x2c2438,
    spawns: { fromField: { x: pc(13.5), y: px(17.5) } },
    props: [
      ...torches,
      { type: 'rune', x: pc(5), y: pc(12), qid: 'd1', healRune: true },
      { type: 'rune', x: pc(22), y: pc(12), qid: 'd2', healRune: true },
      { type: 'rune', x: pc(9), y: pc(13), qid: 'd4', healRune: true },
      { type: 'rune', x: pc(22), y: pc(16), qid: 'd5', healRune: true },
      { type: 'rune', x: pc(9), y: pc(6), qid: 'boss', bossRune: true },
      { type: 'pressure_plate', id: 'plate_d1', x: pc(4), y: pc(16.5) },
      { type: 'push_crate', id: 'crate_d1', x: pc(6), y: pc(16.5), minX: pc(2.5), maxX: pc(10.5), minY: pc(15.5), maxY: pc(17.5) },
      { type: 'cracked_wall', id: 'crack_d1', x: pc(3), y: Math.round(14.68 * 128) },
      { type: 'barrel', x: pc(18.5), y: pc(16.5) },
      { type: 'barrel', x: pc(16.5), y: pc(11.5) },
      { type: 'floor_spikes', id: 'spikes_d1_a', x: pc(7), y: pc(11), phaseOffsetMs: 0 },
      { type: 'floor_spikes', id: 'spikes_d1_b', x: pc(19.5), y: pc(13.2), phaseOffsetMs: 1600 },
      { type: 'brazier', id: 'brazier_d1_w', x: pc(11), y: pc(10.5) },
      { type: 'brazier', id: 'brazier_d1_e', x: pc(16), y: pc(10.5) },
      { type: 'door', x: pc(13.5), y: px(18.6) },
    ],
    slimes: [
      { x: pc(8), y: pc(12.5), variant: 'slime' },
      { x: pc(19), y: pc(12), variant: 'slime' },
      { x: pc(14), y: pc(5), variant: 'slime' },
    ],
    boss: { type: ch.boss, x: pc(13.5), y: pc(5.5) },
    portals: [
      { rect: { x: pc(13.5) - 112, y: px(18), w: 224, h: 256 }, to: ch.fieldKey, spawn: 'fromLair', label: ch.fieldName },
    ],
  };
  carveSafeAbyssChasms(dungeonDef);
  // Pass 29 (M49): Terracotta Clay Pots in safe entrance/mid-hall alcoves
  for (const cand of [
    [[11, 16], [10, 16], [12, 16]],
    [[16, 16], [17, 16], [15, 16]],
  ]) {
    const spot = findSafeIndoorSpot(dungeonDef, cand);
    if (spot) dungeonDef.props.push({ type: 'clay_pot', x: pc(spot.tx), y: pc(spot.ty) });
  }
  return dungeonDef;
}

// ------------------------------------------------------------
// 第2章野外 · 函数之森（38 × 28）
// ------------------------------------------------------------
export function buildForest(ch) {
  const w = 38, h = 28;
  const rand = lcg(20261001);
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => {
    const r = rand();
    if (r < 0.09) return T.GRASS3;
    if (r < 0.26) return T.GRASS2;
    if (r < 0.31) return T.GRASS4;
    return T.GRASS;
  }));

  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rand() * w), y = Math.floor(rand() * h);
    grid[y][x] = T.FLOWER;
  }

  const trees = [];
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      if (y === h - 1 && (x === 8 || x === 9)) continue;
      trees.push({ tx: x, ty: y });
      grid[y][x] = T.GRASS;
    }
  }
  for (let y = 0; y < h; y++) {
    for (const x of [0, w - 1]) {
      // 东侧留出通往下一章的门洞
      if (x === w - 1 && ch.nextKey && y >= 13 && y <= 15) continue;
      trees.push({ tx: x, ty: y }); grid[y][x] = T.GRASS;
    }
  }

  for (let y = 3; y <= 7; y++) {
    for (let x = 2; x <= 7; x++) {
      const edge = x === 2 || x === 7 || y === 3 || y === 7;
      grid[y][x] = edge && rand() < 0.5 ? T.WATER2 : T.WATER;
    }
  }

  for (let y = 19; y <= 26; y++) { grid[y][8] = T.PATH; grid[y][9] = T.PATH; }
  for (let x = 8; x <= 28; x++) { grid[19][x] = T.PATH; grid[20][x] = T.PATH; }
  for (let y = 3; y <= 19; y++) { grid[y][27] = T.PATH; grid[y][28] = T.PATH; }

  [
    [10, 3], [12, 2], [14, 3], [17, 2], [20, 3], [23, 2], [25, 3],
    [3, 9], [6, 10], [11, 6], [15, 8], [19, 6], [23, 7], [31, 6], [33, 10],
    [2, 13], [3, 15], [11, 14], [14, 12], [17, 15], [21, 13], [25, 16], [31, 12], [34, 14],
    [2, 22], [4, 24], [6, 22], [12, 24], [16, 23], [20, 24], [24, 22], [28, 24], [32, 23], [35, 25],
  ].forEach(([tx, ty]) => trees.push({ tx, ty }));

  const bushes = [
    [7, 12], [13, 16], [22, 11], [29, 18], [10, 21], [26, 8], [33, 16], [5, 17],
  ].map(([tx, ty]) => ({ type: 'bush', x: pc(tx), y: pc(ty) + 24 }));

  const shrooms = [
    [8, 5], [9, 6], [3, 20], [30, 10], [21, 21],
  ].map(([tx, ty]) => ({ type: 'shroom', x: pc(tx), y: pc(ty) + 32 }));

  return {
    key: ch.fieldKey,
    name: ch.fieldName,
    w, h,
    grid,
    colliding: [T.WATER, T.WATER2],
    ambient: null,
    spawns: {
      fromPrev: { x: px(8.5), y: px(25.2) },
      fromLair: { x: pc(27.5), y: px(5) },
    },
    props: [
      { type: 'npc', x: pc(11), y: pc(22.5), id: ch.npcKind, tex: 'tablet' },
      { type: 'rune', x: pc(5), y: pc(12.5), qid: 'f1' },
      { type: 'rune', x: pc(31), y: pc(15.5), qid: 'f2' },
      { type: 'rune', x: pc(12), y: pc(7), qid: 'f3' },
      { type: 'rune', x: pc(34), y: pc(6), qid: 'f4' },
      { type: 'rune', x: pc(22), y: pc(16), qid: 'f5' },
      { type: 'rune', x: pc(3), y: pc(19), qid: 'f6', healRune: true },
      { type: 'doorlink', x: pc(27.5), y: px(3.9), to: ch.lairKey, spawn: 'fromField',
        label: ch.lairDoorLabel || '洞窟封印', requires: { ch: ch.id, flag: 'gateOpen' }, unlockOnShards: true,
        lockLines: [ch.lairLockLine1 || '巢穴之门被一道封印锁住了。', `石碑低语：「收集 ${ch.shardsNeeded} 枚${ch.shardLabel}，封印自会瓦解。」`] },
      { type: 'door', x: px(8.5), y: px(26.9) },
      { type: 'chest', id: 'chest_ch2', x: pc(34), y: pc(23) },
      { type: 'stump', x: pc(15), y: pc(21.5) },
      { type: 'campfire', x: pc(13.2), y: pc(21.6) },
      { type: 'forest_hollow_log', x: pc(24), y: pc(12) },
      { type: 'stone_pillars', x: pc(18.5), y: pc(10.5) },
      { type: 'forest_shrine', x: pc(9), y: pc(10.5) },
      { type: 'rock_cluster', x: pc(30.5), y: pc(22) },
      { type: 'rope_bridge', x: pc(4.5), y: pc(7.05), w: 268, h: 128 },
      { type: 'cliff_waterfall_mouth', x: pc(4.5), y: pc(2.65) },
      { type: 'cliff_ledge_south', x: pc(20.5), y: pc(10.2) },
      { type: 'cliff_plateau', x: pc(33), y: pc(2.6), w: 290, h: 230, stairs: true },
      ...bushes,
      ...shrooms,
      ...trees.map((t) => ({ type: 'tree', x: pc(t.tx), y: pc(t.ty) })),
    ],
    slimes: [
      { x: pc(14), y: pc(15), variant: 'crimson' },
      { x: pc(24), y: pc(9), variant: 'crimson' },
      { x: pc(33), y: pc(21), variant: 'crimson' },
      { x: pc(5), y: pc(19), variant: 'crimson' },
      { x: pc(20), y: pc(23.5) },
      { x: pc(30), y: pc(5) },
    ],
    portals: [
      ...(ch.prevKey ? [{ rect: { x: px(8), y: px(26.1), w: 256, h: 240 }, to: ch.prevKey, spawn: 'fromNext', label: '返回上一章' }] : []),
      { rect: { x: pc(27.5) - 128, y: px(1.2), w: 256, h: 240 }, to: ch.lairKey, spawn: 'fromField',
        label: ch.lairDoorLabel || '洞窟封印', requires: { ch: ch.id, flag: 'gateOpen' }, lockHint: '巢穴之门纹丝不动……' },
      ...(ch.nextKey ? [{ rect: { x: px(36.4), y: px(13), w: 200, h: 320 }, to: ch.nextKey, spawn: 'fromPrev',
        label: ch.nextDoorLabel || '前方传送门', requires: { ch: ch.id, flag: 'done' }, lockHint: '迷雾封锁着前方……' }] : []),
    ],
  };
}

// ------------------------------------------------------------
// 第2章巢穴 · 列表洞窟（32 × 26）
// ------------------------------------------------------------
export function buildCave(ch) {
  const w = 32, h = 26;
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));

  for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }
  for (let x = 1; x < w - 1; x++) { grid[8][x] = T.DWALL; grid[17][x] = T.DWALL; }
  for (const x of [15, 16]) { grid[8][x] = T.DFLOOR; grid[17][x] = T.DFLOOR; }
  grid[12][10] = T.DWALL;
  grid[13][21] = T.DWALL;

  const torches = [
    [4, 9], [11, 9], [20, 9], [27, 9],
    [4, 16], [27, 16], [8, 24], [23, 24],
  ].map(([tx, ty]) => ({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));

  const crystals = [
    [12, 10], [19, 14], [6, 15], [25, 10], [10, 3], [21, 4], [13, 5],
  ].map(([tx, ty]) => ({ type: 'crystal', x: pc(tx), y: pc(ty) }));

  const shrooms = [
    [9, 14], [23, 11], [13, 20], [18, 22], [7, 4], [26, 5],
  ].map(([tx, ty]) => ({ type: 'shroom', x: pc(tx), y: pc(ty) + 32 }));

  const caveDef = {
    key: ch.lairKey,
    name: ch.lairName,
    w, h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: 0x1c1730,
    spawns: { fromField: { x: pc(15.5), y: px(22.8) } },
    props: [
      ...torches,
      ...crystals,
      ...shrooms,
      { type: 'rune', x: pc(6), y: pc(12), qid: 'l1', healRune: true },
      { type: 'rune', x: pc(25), y: pc(12), qid: 'l2', healRune: true },
      { type: 'rune', x: pc(8), y: pc(20), qid: 'l3', healRune: true },
      { type: 'rune', x: pc(20), y: pc(20), qid: 'l4', healRune: true },
      { type: 'rune', x: pc(11), y: pc(15), qid: 'l5', healRune: true },
      { type: 'rune', x: pc(26), y: pc(21), qid: 'l6', healRune: true },
      { type: 'rune', x: pc(15.5), y: pc(10.5), qid: 'boss2', bossRune: true },
      { type: 'pressure_plate', id: 'plate_c2', x: pc(3), y: pc(21) },
      { type: 'push_crate', id: 'crate_c2', x: pc(5), y: pc(21), minX: pc(2.2), maxX: pc(6.4), minY: pc(19), maxY: pc(23) },
      { type: 'cracked_wall', id: 'crack_c2', x: pc(4), y: Math.round(17.68 * 128) },
      { type: 'barrel', x: pc(23), y: pc(22.5) },
      { type: 'barrel', x: pc(14), y: pc(14.5) },
      { type: 'floor_spikes', id: 'spikes_c2_a', x: pc(8.5), y: pc(10.5), phaseOffsetMs: 0 },
      { type: 'floor_spikes', id: 'spikes_c2_b', x: pc(22.5), y: pc(15), phaseOffsetMs: 1600 },
      { type: 'brazier', id: 'brazier_c2_w', x: pc(13), y: pc(12.2) },
      { type: 'brazier', id: 'brazier_c2_e', x: pc(18), y: pc(12.2) },
      { type: 'gear_chest', id: 'gear_Cave_bow', itemId: 'bow', x: pc(4), y: pc(13.5) },
      { type: 'door', x: pc(15.5), y: px(24.3) },
    ],
    slimes: [
      { x: pc(12), y: pc(13.5), variant: 'bat' },
      { x: pc(20), y: pc(11), variant: 'bat' },
      { x: pc(10), y: pc(22), variant: 'slime' },
    ],
    boss: { type: ch.boss, x: pc(15.5), y: pc(4) },
    portals: [
      { rect: { x: pc(15.5) - 112, y: px(24), w: 224, h: 256 }, to: ch.fieldKey, spawn: 'fromLair', label: ch.fieldName },
    ],
  };
  carveSafeAbyssChasms(caveDef);
  // Pass 29 (M49): Terracotta Clay Pots & Collapsing Cracked Floor Slabs in Cave side lanes
  for (const cand of [
    [[12, 22], [11, 22], [13, 22]],
    [[19, 22], [18, 22], [20, 22]],
  ]) {
    const spot = findSafeIndoorSpot(caveDef, cand);
    if (spot) caveDef.props.push({ type: 'clay_pot', x: pc(spot.tx), y: pc(spot.ty) });
  }
  for (const [idx, cand] of [
    [[12, 16], [13, 16], [11, 16]],
    [[19, 16], [18, 16], [20, 16]],
  ].entries()) {
    const spot = findSafeIndoorSpot(caveDef, cand);
    if (spot) caveDef.props.push({ type: 'cracked_floor', id: `cracked_c2_${idx}`, x: pc(spot.tx), y: pc(spot.ty) });
  }
  return caveDef;
}

// ============================================================
// 通用野外 / 巢穴生成器（W3-W8 数据驱动关卡）
// 依据 ch.theme 决定地貌调色板、尺寸、装饰密度；依据 ch.shardsNeeded
// 自动铺设碎片符文，qid 采用 c{章}s{n} / c{章}h{n} / c{章}boss / c{章}l{n}
// ============================================================

// 在一片网格上按伪随机散布符文，保证彼此与出生点有间距
function scatterSlots(rand, w, h, count, margin, forbidden) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < 4000) {
    guard++;
    const tx = margin + Math.floor(rand() * (w - margin * 2));
    const ty = margin + Math.floor(rand() * (h - margin * 2));
    const key = `${tx},${ty}`;
    if (forbidden.has(key)) continue;
    if (spots.some((s) => Math.abs(s.tx - tx) <= 2 && Math.abs(s.ty - ty) <= 2)) continue;
    spots.push({ tx, ty });
    forbidden.add(key);
  }
  return spots;
}

export function buildField(ch) {
  const th = ch.theme || {};
  const w = th.w || 34, h = th.h || 26;
  const rand = lcg(th.seed || 1000 + ch.id * 77);
  const dungeonStyle = th.palette === 'dungeon';
  const cx = Math.floor(w / 2);
  const midY = Math.floor(h / 2);

  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => {
    if (dungeonStyle) return T.DFLOOR;
    const r = rand();
    if (r < 0.07) return T.GRASS3;
    if (r < 0.2) return T.GRASS2;
    if (r < 0.25) return T.GRASS4;
    return T.GRASS;
  }));

  const trees = [];
  const forbidden = new Set(); // 不放符文/怪物的瓦片（树/水/出生点/门口）
  const blockTile = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) forbidden.add(`${x},${y}`); };

  if (dungeonStyle) {
    for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
    for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }
  } else {
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(rand() * w), y = Math.floor(rand() * h);
      grid[y][x] = T.FLOWER;
    }
    // 边界树林（南边留出回上一章的口子，北边留出通往巢穴的门洞）
    for (let x = 0; x < w; x++) {
      for (const y of [0, h - 1]) {
        if (y === 0 && (x === cx || x === cx + 1)) continue;            // 北门洞
        if (y === h - 1 && ch.prevKey && (x === 4 || x === 5)) continue; // 南回口
        trees.push({ tx: x, ty: y }); grid[y][x] = T.GRASS;
      }
    }
    for (let y = 0; y < h; y++) {
      for (const x of [0, w - 1]) {
        if (x === w - 1 && ch.nextKey && y >= midY - 1 && y <= midY + 1) continue; // 东门洞
        trees.push({ tx: x, ty: y }); grid[y][x] = T.GRASS;
      }
    }
    // 内部树丛（标记 interior，保持原有 26 次 rand() 与 blockTile 顺序零漂移，渲染阶段再过滤路/水格）
    for (let i = 0; i < 26; i++) {
      const tx = 2 + Math.floor(rand() * (w - 4));
      const ty = 2 + Math.floor(rand() * (h - 4));
      trees.push({ tx, ty, interior: true });
    }
    // 道路与水景随 biome layout 变化（避免 Ch.3-11 野外千篇一律）
    const layout = th.layout || 'crossroad';
    for (let y = 1; y < h - 1; y++) { grid[y][cx] = T.PATH; grid[y][cx + 1] = T.PATH; }
    for (let x = 2; x < w - 2; x++) { grid[midY][x] = T.PATH; }
    if (layout === 'observatory') {
      // 中央星台石板广场 + 右下对称双水池
      for (let y = midY - 2; y <= midY + 2; y++) {
        for (let x = cx - 2; x <= cx + 3; x++) grid[y][x] = T.PATH;
      }
      for (let y = 3; y <= 6; y++) for (let x = 3; x <= 7; x++) grid[y][x] = T.WATER;
      for (let y = h - 7; y <= h - 4; y++) for (let x = w - 8; x <= w - 4; x++) grid[y][x] = T.WATER;
    } else if (layout === 'sanctum') {
      // 圣殿双环步道 + 顶部双水庭
      for (let x = 5; x <= w - 6; x++) { grid[4][x] = T.PATH; grid[h - 5][x] = T.PATH; }
      for (let y = 3; y <= 6; y++) for (let x = w - 8; x <= w - 4; x++) grid[y][x] = T.WATER;
    } else {
      for (let y = 3; y <= 6; y++) {
        for (let x = 3; x <= 7; x++) {
          const edge = x === 3 || x === 7 || y === 3 || y === 6;
          grid[y][x] = edge && rand() < 0.5 ? T.WATER2 : T.WATER;
        }
      }
    }
  }

  // 树木 / 水面瓦片不放符文与史莱姆
  trees.forEach((t) => blockTile(t.tx, t.ty));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] === T.WATER || grid[y][x] === T.WATER2) blockTile(x, y);
    }
  }

  // 出生点
  const spawns = { fromLair: { x: pc(cx + 0.5), y: px(2.6) } };
  if (ch.id === 1) spawns.start = { x: pc(cx + 0.5), y: px(h - 4) };
  if (ch.prevKey) spawns.fromPrev = { x: px(4.5), y: px(h - 2.6) };
  if (ch.nextKey) spawns.fromNext = { x: px(w - 3.5), y: pc(midY) };

  // 出生点 / 石碑 / 门口附近不放符文
  Object.values(spawns).forEach((s) => {
    const tx = Math.floor(s.x / 128), ty = Math.floor(s.y / 128);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) blockTile(tx + dx, ty + dy);
  });
  blockTile(cx, 1); blockTile(cx + 1, 1);
  // 引导石碑周边半径 2 格（5×5 区域）不放符文/史莱姆：保证与石碑保持 ≥3 格间距，
  // 避免玩家站在符文旁按 E 却先触发石碑对话（W6 野外 c6s3 曾落在石碑正东 1 格）
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) blockTile(cx - 3 + dx, midY + 3 + dy);
  if (ch.prevKey) { blockTile(4, h - 1); blockTile(5, h - 1); blockTile(4, h - 2); blockTile(5, h - 2); }
  if (ch.nextKey) { blockTile(w - 2, midY); blockTile(w - 2, midY - 1); blockTile(w - 2, midY + 1); }

  const shardSpots = scatterSlots(rand, w, h, ch.shardsNeeded, 3, forbidden);
  const healSpots = scatterSlots(rand, w, h, th.healRunes ?? 2, 3, forbidden);
  const slimeForbidden = new Set(forbidden);
  if (spawns.fromPrev) {
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (Math.hypot(pc(tx) - spawns.fromPrev.x, pc(ty) - spawns.fromPrev.y) < 760) {
          slimeForbidden.add(`${tx},${ty}`);
        }
      }
    }
  }
  const slimeSpots = scatterSlots(rand, w, h, th.slimes ?? 4, 4, slimeForbidden);

  const props = [];
  // 引导石碑（十字路口旁）
  props.push({ type: 'npc', x: pc(cx - 3), y: pc(midY + 3), id: ch.npcKind, tex: 'tablet' });
  // 碎片符文
  shardSpots.forEach((s, i) => props.push({ type: 'rune', x: pc(s.tx), y: pc(s.ty), qid: `c${ch.id}s${i + 1}` }));
  // 祝福符文
  healSpots.forEach((s, i) => props.push({ type: 'rune', x: pc(s.tx), y: pc(s.ty), qid: `c${ch.id}h${i + 1}`, healRune: true }));
  // 通往巢穴的封印门（北）
  const lairDoorX = pc(cx + 0.5);
  props.push({ type: 'doorlink', x: lairDoorX, y: px(1.4), to: ch.lairKey, spawn: 'fromField',
    label: ch.lairDoorLabel || '巢穴封印', requires: { ch: ch.id, flag: 'gateOpen' }, unlockOnShards: true,
    lockLines: [ch.lairLockLine1 || `${ch.lairName}之门被一道封印锁住了。`, `石碑低语：「收集 ${ch.shardsNeeded} 枚${ch.shardLabel}，封印自会瓦解。」`] });
  if (ch.prevKey) props.push({ type: 'door', x: px(4.5), y: px(h - 1.4) });
  if (ch.nextKey) props.push({ type: 'door', x: px(w - 2.6), y: pc(midY) });

  // 装饰（按 biome layout 搭配灯柱、红旗、木桶、石柱、水晶）
  const layout = th.layout || 'crossroad';
  const isWaterCell = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
  if (!dungeonStyle) {
    for (let i = 0; i < 8; i++) {
      const tx = 2 + Math.floor(rand() * (w - 4)), ty = 2 + Math.floor(rand() * (h - 4));
      if (i % 2 === 1) continue; // Rule 1 (docs/art-direction.md): cut decorative scatter ~50% while preserving rand()
      const cell = grid[ty]?.[tx];
      if (cell === T.PATH || isWaterCell(cell) || isWaterCell(grid[ty + 1]?.[tx]) || forbidden.has(`${tx},${ty}`)) continue;
      props.push({ type: 'bush', x: pc(tx), y: pc(ty) + 24 });
    }
    if (layout === 'observatory' || layout === 'sanctum') {
      [[cx - 3, midY - 3], [cx + 4, midY - 3], [cx - 3, midY + 2], [cx + 4, midY + 2]].forEach(([tx, ty]) => {
        if (!forbidden.has(`${tx},${ty}`)) { props.push({ type: 'lantern', x: pc(tx), y: pc(ty) }); blockTile(tx, ty); }
      });
    }
    const spawnTiles = Object.values(spawns).map((s) => [Math.floor(s.x / 128), Math.floor(s.y / 128)]);
    let interiorIdx = 0;
    trees.forEach((t) => {
      if (t.interior) {
        if ((interiorIdx++) % 2 === 1) return; // Rule 1: calmer open meadows with deliberate clusters
        const cell = grid[t.ty]?.[t.tx];
        if (cell === T.PATH || isWaterCell(cell) || isWaterCell(grid[t.ty + 1]?.[t.tx])) return;
        if (Math.hypot(t.tx - (cx - 3), t.ty - (midY + 3)) <= 1.5) return;
        if (spawnTiles.some(([sx, sy]) => Math.abs(t.tx - sx) <= 1 && Math.abs(t.ty - sy) <= 1)) return;
      }
      props.push({ type: 'tree', x: pc(t.tx), y: pc(t.ty) });
    });
  } else {
    [[3, 3], [w - 4, 3], [3, h - 4], [w - 4, h - 4], [cx, 3]].forEach(([tx, ty]) =>
      props.push({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));
    if (layout === 'forge') {
      [[cx - 4, 1], [cx + 5, 1]].forEach(([tx, ty]) => props.push({ type: 'banner_red', x: pc(tx), y: pc(ty) + 42 }));
      [[4, 5], [w - 5, 5], [4, h - 6], [w - 5, h - 6]].forEach(([tx, ty]) => {
        if (!forbidden.has(`${tx},${ty}`)) { props.push({ type: 'barrel', x: pc(tx), y: pc(ty) }); blockTile(tx, ty); }
      });
    } else if (layout === 'sanctum') {
      [[cx - 5, midY - 3], [cx + 5, midY - 3], [cx - 5, midY + 3], [cx + 5, midY + 3]].forEach(([tx, ty]) => {
        if (!forbidden.has(`${tx},${ty}`)) { props.push({ type: 'pillar', x: pc(tx), y: pc(ty) }); blockTile(tx, ty); }
      });
    }
    for (let i = 0; i < 6; i++) {
      const tx = 3 + Math.floor(rand() * (w - 6)), ty = 3 + Math.floor(rand() * (h - 6));
      if (forbidden.has(`${tx},${ty}`)) continue;
      props.push({ type: 'crystal', x: pc(tx), y: pc(ty) });
      blockTile(tx, ty);
    }
  }

  // 隐藏宝箱（第 4/6/8/10 章野外，独立随机种子确保不改变既有符文与史莱姆坐标）
  const secretChest = chestForChapter(ch.id);
  if (secretChest) {
    const chestRand = lcg((th.seed || 1000 + ch.id * 77) + 991);
    const chestSpot = scatterSlots(chestRand, w, h, 1, 4, new Set(forbidden))[0];
    if (chestSpot) {
      props.push({ type: 'chest', id: secretChest.id, x: pc(chestSpot.tx), y: pc(chestSpot.ty) });
      forbidden.add(`${chestSpot.tx},${chestSpot.ty}`);
    }
  }

  // Sightline-framing twin beacons flanking the northern Lair Archway (placed after seeded rolls so rune/chest coords never shift)
  const gateFlankCols = [[cx - 1, 2], [cx + 2, 2]];
  for (const [tx, ty] of gateFlankCols) {
    const tile = grid[ty]?.[tx];
    if (tile === undefined || forbidden.has(`${tx},${ty}`)) continue;
    if (tile === T.PATH || tile === T.WATER || tile === T.WATER2 || tile === T.WALL || tile === T.WALL_TOP) continue;
    props.push({
      type: dungeonStyle ? 'torch' : 'lantern',
      x: pc(tx),
      y: pc(ty) + (dungeonStyle ? 24 : 0),
    });
    blockTile(tx, ty);
  }
  // Pass 22 (M42): Painted adventure pennants framing outer lair approach (non-blocking, placed after all seeded rolls)
  if (!dungeonStyle) {
    const pennantCols = [[cx - 2, 2, false], [cx + 3, 2, true]];
    for (const [tx, ty, flipX] of pennantCols) {
      const tile = grid[ty]?.[tx];
      if (tile === undefined || forbidden.has(`${tx},${ty}`)) continue;
      if (tile === T.PATH || tile === T.WATER || tile === T.WATER2 || tile === T.WALL || tile === T.WALL_TOP) continue;
      props.push({ type: 'pennant', x: pc(tx), y: pc(ty), flipX });
    }
  }

  // Independent seeded outdoor biome landmarks (ruins, mossy boulders, stumps, wells)
  if (!dungeonStyle) {
    const decorRand = lcg((th.seed || 1000 + ch.id * 77) + 2027);
    const decorForbidden = new Set(forbidden);
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (grid[ty][tx] === T.PATH || isWaterCell(grid[ty + 1]?.[tx])) decorForbidden.add(`${tx},${ty}`);
      }
    }
    for (const s of slimeSpots) decorForbidden.add(`${s.tx},${s.ty}`);
    const decorSpots = scatterSlots(decorRand, w, h, 3, 4, decorForbidden);
    const landmarkCycle = ch.id === 3
      ? ['forest_shrine', 'plaza_fountain', 'forest_hollow_log']
      : (ch.fieldKey === 'C4F' || ch.fieldKey === 'C7F')
        ? ['astral_tower', 'mountain_cave_arch', 'mountain_minecart']
        : ch.fieldKey === 'C6F'
          ? ['plaza_fountain', 'stone_pillars', 'bench']
          : ch.fieldKey === 'C9F'
            ? ['beach_driftwood', 'plaza_fountain', 'stone_pillars']
            : (ch.final || ch.fieldKey === 'C11F')
              ? ['castle_tower', 'plaza_fountain', 'astral_tower']
              : layout === 'observatory'
                ? ['astral_tower', 'stone_pillars', 'well']
                : layout === 'sanctum'
                  ? ['stone_pillars', 'bench', 'rock_cluster']
                  : ['rock_cluster', 'stump', 'ruins'];
    decorSpots.forEach((s, idx) => {
      props.push({ type: landmarkCycle[idx % landmarkCycle.length], x: pc(s.tx), y: pc(s.ty) });
    });
    // Pass 25 (M45): Carved waterfall spillway feeding NW pond + 1-way jumpable south cliff shortcut ledge
    if (layout !== 'sanctum' && isWaterCell(grid[3]?.[5]) && !forbidden.has('5,2')) {
      props.push({ type: 'cliff_waterfall_mouth', x: pc(5), y: pc(2.65) });
    }
    const entityTiles = [
      ...Object.values(spawns).map((s) => [s.x / 128, s.y / 128]),
      ...props.filter((pr) => pr.type !== 'tree' && pr.type !== 'bush').map((pr) => [pr.x / 128, pr.y / 128]),
      ...slimeSpots.map((s) => [s.tx + 0.5, s.ty + 0.5]),
    ];
    let placedLedge = false;
    for (let ty = 7; ty <= h - 8 && !placedLedge; ty++) {
      for (let tx = 6; tx <= w - 7 && !placedLedge; tx++) {
        let clear = true;
        for (let dy = -1; dy <= 1 && clear; dy++) {
          for (let dx = -1; dx <= 1 && clear; dx++) {
            const c = grid[ty + dy]?.[tx + dx];
            if (c === undefined || c === T.PATH || isWaterCell(c) || decorForbidden.has(`${tx + dx},${ty + dy}`)) clear = false;
          }
        }
        if (clear && entityTiles.every(([ex, ey]) => Math.hypot(ex - (tx + 0.5), ey - (ty + 0.5)) >= 3.0)) {
          props.push({ type: 'cliff_ledge_south', x: pc(tx), y: pc(ty) });
          entityTiles.push([tx + 0.5, ty + 0.5]);
          placedLedge = true;
        }
      }
    }
    // Pass 59 (M79): Crackling Trailhead Campfire on Alpine chapters (C4F — strictly post-rand())
    if (ch.fieldKey === 'C4F' || ch.fieldKey === 'C7F') {
      let placedCampfire = false;
      for (let ty = 6; ty <= h - 7 && !placedCampfire; ty++) {
        for (let tx = 6; tx <= w - 7 && !placedCampfire; tx++) {
          const c = grid[ty]?.[tx];
          if (c === undefined || c === T.PATH || isWaterCell(c) || decorForbidden.has(`${tx},${ty}`)) continue;
          if (entityTiles.every(([ex, ey]) => Math.hypot(ex - (tx + 0.5), ey - (ty + 0.5)) >= 2.6)) {
            props.push({ type: 'campfire', x: pc(tx), y: pc(ty) });
            entityTiles.push([tx + 0.5, ty + 0.5]);
            placedCampfire = true;
          }
        }
      }
    }
    if (ch.final || ch.fieldKey === 'C11F') {
      // Place Boss Rush Arena Portal on dry meadow south of the NE coastal pond (y=3..6 is water)
      props.push({ type: 'arena_portal', x: pc(w - 5), y: pc(9) });
    }
  } else if (ch.fieldKey === 'C6F') {
    // Pass 59 (M79): Starlight Plaza Fountain centerpiece in Ch. 6 Optimization Temple Courtyard (post-rand())
    const fnRand = lcg((th.seed || 1000 + ch.id * 77) + 5113);
    const fnForbidden = new Set(forbidden);
    for (const s of slimeSpots) fnForbidden.add(`${s.tx},${s.ty}`);
    const fnSpot = scatterSlots(fnRand, w, h, 1, 4, fnForbidden)[0];
    if (fnSpot) props.push({ type: 'plaza_fountain', x: pc(fnSpot.tx), y: pc(fnSpot.ty) });
  }

  // Pass 52 (M72): 4 collectible Link's Awakening Pieces of Heart (Ch. 3, 5, 7, 9 — strictly post-rand())
  const hpSpec = heartPieceForChapter(ch.id);
  if (hpSpec) {
    const hpRand = lcg((th.seed || 1000 + ch.id * 77) + 4099);
    const hpForbidden = new Set(forbidden);
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (grid[ty][tx] === T.PATH || isWaterCell(grid[ty + 1]?.[tx])) hpForbidden.add(`${tx},${ty}`);
      }
    }
    for (const s of slimeSpots) hpForbidden.add(`${s.tx},${s.ty}`);
    const hpSpot = scatterSlots(hpRand, w, h, 1, 4, hpForbidden)[0];
    if (hpSpot) {
      props.push({ type: 'heart_piece', id: hpSpec.id, x: pc(hpSpot.tx), y: pc(hpSpot.ty) });
    }
  }

  const slimes = slimeSpots.map((s) => ({ x: pc(s.tx), y: pc(s.ty), variant: th.slimeVariant }));

  const portals = [
    { rect: { x: lairDoorX - 128, y: 0, w: 256, h: 200 }, to: ch.lairKey, spawn: 'fromField',
      label: ch.lairDoorLabel || '巢穴封印', requires: { ch: ch.id, flag: 'gateOpen' }, lockHint: '巢穴之门纹丝不动……' },
  ];
  if (ch.prevKey) {
    portals.push({ rect: { x: px(3.6), y: px(h) - 200, w: 256, h: 200 }, to: ch.prevKey, spawn: 'fromNext', label: '返回上一章' });
  }
  if (ch.nextKey) {
    portals.push({ rect: { x: px(w) - 200, y: px(midY - 1), w: 200, h: 384 }, to: ch.nextKey, spawn: 'fromPrev',
      label: ch.nextDoorLabel || '前往下一章', requires: { ch: ch.id, flag: 'done' }, lockHint: '迷雾封锁着前方……' });
  }

  const allowShallowSwim = !dungeonStyle && (ch.fieldKey === 'C9F' || ch.fieldKey === 'C11F');
  if (allowShallowSwim) {
    // Convert shore-bordering water cells to swimmable shallow T.WATER2 while keeping deep interior T.WATER solid
    const toShallow = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (grid[y][x] !== T.WATER) continue;
        const touchesLand = [grid[y - 1][x], grid[y + 1][x], grid[y][x - 1], grid[y][x + 1]]
          .some((nb) => nb !== T.WATER && nb !== T.WATER2 && nb !== T.WATER3);
        if (touchesLand) toShallow.push([x, y]);
      }
    }
    for (const [sx, sy] of toShallow) grid[sy][sx] = T.WATER2;
  }

  const fieldDef = {
    key: ch.fieldKey,
    name: ch.fieldName,
    w, h,
    grid,
    colliding: dungeonStyle ? [T.DWALL, T.VOID] : (allowShallowSwim ? [T.WATER] : [T.WATER, T.WATER2]),
    allowShallowSwim,
    ambient: dungeonStyle ? (th.ambient ?? 0x241f33) : null,
    spawns,
    props,
    slimes,
    portals,
  };
  if (dungeonStyle && (ch.fieldKey === 'C8F' || ch.fieldKey === 'C10F')) {
    carveSafeAbyssChasms(fieldDef, [[2, 7], [w - 4, 7], [2, h - 9], [w - 4, h - 9]]);
  }
  return fieldDef;
}

export function buildLair(ch) {
  return buildMultiRoomDungeon(ch, T);
}

// Legacy 3-band reference retained only as helper archive if ever needed
export function _legacyBuildLairArchive(ch) {
  const th = ch.theme || {};
  const w = th.lairW || 30, h = th.lairH || 24;
  const rand = lcg((th.seed || 1000 + ch.id * 77) + 13);
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));

  for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }
  // BOSS 巢穴（上）/ 大厅（中）/ 入口（下），中央开门洞
  const midX = Math.floor(w / 2);
  for (let x = 1; x < w - 1; x++) { grid[7][x] = T.DWALL; grid[h - 6][x] = T.DWALL; }
  for (const x of [midX, midX + 1]) { grid[7][x] = T.DFLOOR; grid[h - 6][x] = T.DFLOOR; }

  const torches = [[3, 2], [w - 4, 2], [3, h - 3], [w - 4, h - 3], [midX, 2], [4, 11], [w - 5, 11]]
    .map(([tx, ty]) => ({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));

  // 大厅水晶（避开中央门洞与符文位、机关、火盆与地刺位）
  const used = new Set([
    '5,11', `${w - 6},11`, `6,${h - 4}`, `${w - 7},${h - 4}`,
    `${midX},8`, `${midX + 1},8`, `${midX},9`, `${midX + 1},9`,
    `${midX - 3},9`, `${midX + 4},9`,
    '8,15', `${midX - 5},13`, `${midX + 6},13`,
  ]);
  const crystals = [];
  for (let i = 0; i < 7; i++) {
    const tx = 3 + Math.floor(rand() * (w - 6)), ty = 8 + Math.floor(rand() * (h - 14));
    const key = `${tx},${ty}`;
    if (used.has(key)) continue;
    used.add(key);
    crystals.push({ type: 'crystal', x: pc(tx), y: pc(ty) });
  }

  // 祝福符文（大厅与入口，避开中央通道）
  const healSpots = [[5, 11], [w - 6, 11], [6, h - 4], [w - 7, h - 4]];
  const heal = [];
  for (let i = 0; i < (th.lairHealRunes ?? 3); i++) {
    const [tx, ty] = healSpots[i % healSpots.length];
    heal.push({ type: 'rune', x: pc(tx), y: pc(ty), qid: `c${ch.id}l${i + 1}`, healRune: true });
  }

  // 巢穴按 biome layout 增加差异化掩体石柱 / 熔炉旗帜 / 星台灯柱（避开蛇尾与 BOSS 出生区）
  const layout = th.layout || 'crossroad';
  const biomeProps = [];
  if (layout === 'forge') {
    biomeProps.push(
      { type: 'banner_red', x: pc(midX - 5), y: pc(1) + 42 },
      { type: 'banner_red', x: pc(midX + 6), y: pc(1) + 42 },
      { type: 'barrel', x: pc(3), y: pc(h - 4) },
      { type: 'barrel', x: pc(w - 4), y: pc(h - 4) },
      { type: 'crystal_switch', x: pc(midX - 5), y: pc(h - 3) },
      { type: 'crystal_switch', x: pc(midX + 6), y: pc(h - 3) },
    );
  } else if (layout === 'observatory') {
    biomeProps.push(
      { type: 'lantern', x: pc(4), y: pc(4) },
      { type: 'lantern', x: pc(w - 5), y: pc(4) },
      { type: 'crystal_switch', x: pc(midX - 5), y: pc(h - 3) },
      { type: 'crystal_switch', x: pc(midX + 6), y: pc(h - 3) },
    );
  } else if (layout === 'sanctum') {
    // 两侧战术掩体石柱（仅非蛇章放 BOSS 室两侧，蛇章放中厅两侧避免干扰蛇尾）
    const py = ch.boss === 'snake' ? 12 : 5;
    const isCapstoneSanctum = ch.lairKey === 'C11L';
    const pillarType = isCapstoneSanctum ? 'sanctum_pillar' : 'pillar';
    biomeProps.push(
      { type: pillarType, x: pc(5), y: pc(py) },
      { type: pillarType, x: pc(w - 6), y: pc(py) },
      { type: 'lantern', x: pc(midX - 4), y: pc(h - 3) },
      { type: 'lantern', x: pc(midX + 5), y: pc(h - 3) },
      { type: 'crystal_switch', x: pc(midX - 6), y: pc(h - 3) },
      { type: 'crystal_switch', x: pc(midX + 7), y: pc(h - 3) },
    );
    if (isCapstoneSanctum) {
      biomeProps.push(
        { type: 'sanctum_window', x: pc(midX - 4), y: px(1.02) },
        { type: 'sanctum_window', x: pc(midX + 5), y: px(1.02) },
        { type: 'sanctum_altar', x: pc(midX + 0.5), y: px(1.55), solid: false },
        { type: 'sanctum_pillar', x: pc(5), y: pc(12) },
        { type: 'sanctum_pillar', x: pc(w - 6), y: pc(12) },
      );
    }
  }

  const lairVariant = th.lairVariant || th.slimeVariant || 'red';
  const lairDef = {
    key: ch.lairKey,
    name: ch.lairName,
    ...(ch.lairKey === 'C11L' ? {
      floorTexture: 'sf_tile_sanctum_marble',
      wallFaceTexture: 'sf_tile_sanctum_wall_face',
    } : {}),
    w, h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: th.lairAmbient ?? 0x1c1730,
    spawns: { fromField: { x: pc(midX + 0.5), y: px(h - 3.2) } },
    props: [
      ...torches,
      ...crystals,
      ...biomeProps,
      ...heal,
      { type: 'rune', x: pc(midX + 0.5), y: pc(ch.lairKey === 'C11L' ? 9.2 : 9), qid: `c${ch.id}boss`, bossRune: true },
      { type: 'pressure_plate', id: `plate_c${ch.id}`, x: pc(midX + 6), y: pc(h - 4.7) },
      { type: 'push_crate', variant: (ch.id >= 4 && layout !== 'forge') ? 'statue' : 'crate', id: `crate_c${ch.id}`, x: pc(midX + 4), y: pc(h - 4.7), minX: pc(midX + 2.5), maxX: pc(w - 3.2), minY: pc(h - 5), maxY: pc(h - 2.3) },
      { type: 'cracked_wall', id: `crack_c${ch.id}`, x: pc(9), y: Math.round((h - 6 + 0.68) * 128) },
      { type: 'barrel', x: pc(8), y: pc(15) },
      ...(layout !== 'forge' ? [{ type: 'barrel', x: pc(3), y: pc(h - 4) }] : []),
      { type: 'floor_spikes', id: `spikes_c${ch.id}_a`, x: pc(midX - 5), y: pc(13), phaseOffsetMs: 0 },
      { type: 'floor_spikes', id: `spikes_c${ch.id}_b`, x: pc(midX + 6), y: pc(13), phaseOffsetMs: 1600 },
      { type: 'brazier', id: `brazier_c${ch.id}_w`, x: pc(midX - 3), y: pc(9) },
      { type: 'brazier', id: `brazier_c${ch.id}_e`, x: pc(midX + 4), y: pc(9) },
      { type: 'door', x: pc(midX + 0.5), y: px(h - 1.6) },
    ],
    slimes: [
      { x: pc(midX - 4), y: pc(11), variant: lairVariant },
      { x: pc(midX + 4), y: pc(11), variant: lairVariant },
      { x: pc(midX), y: pc(h - 8), variant: lairVariant },
    ],
    boss: { type: ch.boss, x: pc(midX + 0.5), y: pc(ch.lairKey === 'C11L' ? 4.45 : 4) },
    portals: [
      { rect: { x: pc(midX + 0.5) - 112, y: px(h) - 220, w: 224, h: 220 }, to: ch.fieldKey, spawn: 'fromLair', label: ch.fieldName },
    ],
  };
  carveSafeAbyssChasms(lairDef);
  // Pass 29–30 (M49–M50): Post-chasm Zelda Dungeon Gadgets (Clay Pots, Cracked Floors, Timed Switch) & Mimic Chest Ambush
  for (const cand of [
    [[midX - 2, h - 5], [midX - 3, h - 5], [midX - 2, h - 4]],
    [[midX + 3, h - 5], [midX + 2, h - 5], [midX + 3, h - 4]],
  ]) {
    const spot = findSafeIndoorSpot(lairDef, cand);
    if (spot) lairDef.props.push({ type: 'clay_pot', x: pc(spot.tx), y: pc(spot.ty) });
  }
  if (ch.id >= 4) {
    const tsSpot = findSafeIndoorSpot(lairDef, [
      [midX - 5, h - 5], [midX - 4, h - 5], [midX - 6, h - 5], [midX - 5, h - 4],
    ]);
    if (tsSpot) {
      lairDef.props.push({ type: 'timed_switch', id: `tswitch_c${ch.id}`, x: pc(tsSpot.tx), y: pc(tsSpot.ty) });
    }
    for (const [idx, cand] of [
      [[midX - 3, 13], [midX - 2, 13], [midX - 3, 14]],
      [[midX + 4, 13], [midX + 3, 13], [midX + 4, 14]],
    ].entries()) {
      const cfSpot = findSafeIndoorSpot(lairDef, cand);
      if (cfSpot) {
        lairDef.props.push({ type: 'cracked_floor', id: `cracked_c${ch.id}_${idx}`, x: pc(cfSpot.tx), y: pc(cfSpot.ty) });
      }
    }
  }
  if (ch.id >= 6) {
    const mimicSpot = findSafeIndoorSpot(
      lairDef,
      [[w - 6, 15], [w - 7, 15], [6, 15], [w - 6, 16], [7, 15], [midX + 6, 15]],
      { minVoidDist: 2.25, minEntityDist: 1.8 },
    );
    if (mimicSpot) {
      lairDef.slimes.push({ x: pc(mimicSpot.tx), y: pc(mimicSpot.ty), variant: 'mimic' });
    }
  }
  if ([4, 7, 9, 10, 11].includes(ch.id)) {
    lairDef.props.push(
      { type: 'banner_blue', x: pc(midX - 5), y: px(1.45) },
      { type: 'banner_blue', x: pc(midX + 6), y: px(1.45) },
    );
  }
  return lairDef;
}
