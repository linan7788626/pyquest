// ============================================================
// Koholint-Style Adventure World Map (Tab / HUD Map Button — Pass 48 / M68)
// - Rich Switch Link's Awakening–inspired cartography: sculpted multi-biome
//   island coastline, Tal-Tal snowpeaks, mountain river & lake, golden lagoon,
//   10×6 coordinate grid, 22 painted diorama landmarks (preserving exact 7 map_*
//   + castle_medium baseline), interactive pin filters & live Chapter Dossier.
// - Preserves all 11 chapter nodes, keyboard navigation, and instant click travel.
// ============================================================
import { G, cp } from '../core/state.js';
import { phaseOf, PHASE } from '../core/phase.js';
import { CHAPTERS } from '../data/chapters.js';
import { CHAPTERS_EN } from '../data/chapters-en.js';
import { QUESTIONS } from '../data/quizBank.js';
import { buildChapterReport } from '../core/mastery.js';
import { getBossChallenge } from '../data/bossCodingChallenges.js';
import { loadBossRushBest, formatRushTime } from '../core/bossRush.js';
import { L, t, getLang } from '../core/i18n.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { wipeTransition, transitionRunning, currentTransitionId } from './wipe.js';
import { ICON } from './icons.js';
import { assetUrl } from '../assets/urls.js';
import { SECRET_CHESTS, chestForChapter } from '../core/treasures.js';
import { VALID_RELIC_IDS, hasRelic } from '../core/relics.js';
import { heartPieceForChapter, getHeartPieceStatus } from '../core/heartPieces.js';
import { computeIslandCompletion } from '../core/islandCompletion.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Pure explorer completion summary for WorldMap header & per-chapter chest pips (Pass 44 / M64) */
export function buildWorldMapExplorerStats(state) {
  const chestIds = Object.keys(SECRET_CHESTS);
  const openedSet = state?.chestsOpened ?? state?.chests;
  const hasChestId = (id) => Boolean(openedSet?.has?.(id) || (Array.isArray(openedSet) && openedSet.includes(id)));
  const chestsFound = chestIds.filter(hasChestId).length;
  const relicSet = state?.relics;
  const hasRelicId = (id) => Boolean(relicSet?.has?.(id) || (Array.isArray(relicSet) && relicSet.includes(id)));
  const relicsFound = VALID_RELIC_IDS.filter(hasRelicId).length;
  const hpStatus = getHeartPieceStatus(state);
  return {
    chestsFound,
    chestsTotal: chestIds.length,
    relicsFound,
    relicsTotal: VALID_RELIC_IDS.length,
    heartPiecesFound: hpStatus.count,
    heartPiecesTotal: hpStatus.total,
    chestStatusForChapter(chapterId) {
      const chest = chestForChapter(chapterId);
      if (!chest) return { hasChest: false, opened: false, chest: null };
      return { hasChest: true, opened: hasChestId(chest.id), chest };
    },
    heartPieceStatusForChapter(chapterId) {
      const piece = heartPieceForChapter(chapterId);
      if (!piece) return { hasHeartPiece: false, collected: false, piece: null };
      return { hasHeartPiece: true, collected: hpStatus.hasId(piece.id), piece };
    },
  };
}

/** Koholint geographic & POI metadata for all 11 P4A@UCAS chapters (Pass 48 / M68) */
export const KOHOLINT_CHAPTER_META = Object.freeze({
  1: Object.freeze({
    gridCoord: 'B5',
    biomeZh: '诺瓦湖畔村落 · 低语草原',
    biomeEn: 'Nova Lakeside Village · Whispering Meadow',
    artSrc: 'nli-preview/castle_medium.webp',
    facilitiesZh: '🏠 4座可进入建筑：杂货书屋 · 锻冶工坊 · 星光旅店 · 星辰圣殿',
    facilitiesEn: '🏠 4 Enterable Interiors: General Store · Forge · Starlight Inn · Sanctum',
  }),
  2: Object.freeze({
    gridCoord: 'C4',
    biomeZh: '迷雾函数古林 · 苔藓神龛',
    biomeEn: 'Mysterious Function Woods · Moss Shrine',
    artSrc: 'anim/sf_forest_shrine.webp',
    facilitiesZh: '🌿 单向跳崖台阶 · 荧光菌林 · 隐藏心之容器宝箱',
    facilitiesEn: '🌿 One-Way Cliff Ledges · Glow Shrooms · Hidden Heart Container',
  }),
  3: Object.freeze({
    gridCoord: 'D5',
    biomeZh: '风蚀阶梯台地 · 科学计算高原',
    biomeEn: 'Windworn Terraced Plateau · SciPy Highlands',
    artSrc: 'nli-preview/map_highland.png',
    facilitiesZh: '📐 向量化高原试炼 · ⛲ 石板星泉喷泉 · NumPy 实操破盾',
    facilitiesEn: '📐 Vectorized Highland Trial · ⛲ Plaza Fountain · Live NumPy Boss Lab',
  }),
  4: Object.freeze({
    gridCoord: 'E3',
    biomeZh: '塔尔塔尔雪岭 · 星图观星峰',
    biomeEn: 'Tal-Tal Snowpeaks · Star-Chart Summit',
    artSrc: 'nli-preview/map_tower.png',
    facilitiesZh: '❄️ 高山霜雪王氏雪冠 · 矿车铁轨 · 星枭石像 · 星海青披风宝箱',
    facilitiesEn: '❄️ Alpine Frost Snowcaps · Minecart Rails · Owl Statue · Azure Cloak Chest',
  }),
  5: Object.freeze({
    gridCoord: 'F5',
    biomeZh: '赤岩熔炉盆地 · 迟缓火口',
    biomeEn: 'Basalt Forge Caldera · Ember Basin',
    artSrc: 'nli-preview/map_forge.png',
    facilitiesZh: '🔥 熔岩星渊吊桥 · 高性能向量化加速试炼 · 震地巨像',
    facilitiesEn: '🔥 Magma Abyss Rope Bridges · High-Perf Vectorization · Titan Shockwaves',
  }),
  6: Object.freeze({
    gridCoord: 'G4',
    biomeZh: '翡翠双瀑涧 · 数值优化古庭',
    biomeEn: 'Mossfall Twin-Cascade · Optimization Temple',
    artSrc: 'nli-preview/map_temple.png',
    facilitiesZh: '🌊 崖瀑飞涧 · 古苔瀑灵神卫 · 星枭石像 · 隐藏心之容器宝箱',
    facilitiesEn: '🌊 Cliff Waterfalls · Ancient Moss Guardian · Owl Statue · Heart Container',
  }),
  7: Object.freeze({
    gridCoord: 'I5',
    biomeZh: '东海晶簇峭壁 · 频域回廊',
    biomeEn: 'Eastern Crystal Headland · Signal Cliffs',
    artSrc: 'nli-preview/map_signal.png',
    facilitiesZh: '❄️ 东境雪冠高地 · 傅里叶星辰大法师 · 星枭石像 · 实时 FFT 实操',
    facilitiesEn: '❄️ Eastern Frost Peaks · Fourier Archmage · Owl Statue · Live FFT Lab',
  }),
  8: Object.freeze({
    gridCoord: 'J3',
    biomeZh: '暗物质紫渊海角 · 深空晕环',
    biomeEn: 'Dark-Halo Twilight Cape · Abyssal Rim',
    artSrc: 'nli-preview/map_halo.png',
    facilitiesZh: '🌌 星曜黑曜祭坛 · 🐉 星穹引力幻龙 · 🦉 星枭石像 · 暗物质紫披风',
    facilitiesEn: '🌌 Astral Obsidian Altar · 🐉 Celestial Astral Dragon · 🦉 Owl Statue · Violet Cloak',
  }),
  9: Object.freeze({
    gridCoord: 'H2',
    biomeZh: '黄金统计海湾 · 后验古柱庭',
    biomeEn: 'Bayesian Golden Lagoon · Ancient Pillars',
    artSrc: 'anim/sf_stone_pillars.webp',
    facilitiesZh: '🏖️ 浅海涉水椰滩 · 星曜黑曜祭坛 · 贝叶斯星辰大法师 · 星枭石像',
    facilitiesEn: '🏖️ Shallow Lagoon Wade · Obsidian Altar · Bayesian Archmage · Owl Statue',
  }),
  10: Object.freeze({
    gridCoord: 'E1',
    biomeZh: '北境星象高塔 · 灵思验证回廊',
    biomeEn: 'Northern Astral Spire · Verification Maze',
    artSrc: 'anim/sf_astral_tower.webp',
    facilitiesZh: '🧪 AI 幻觉抓虫工作台 · 镜像验证首领 · 星枭石像 · 星金勇者披风',
    facilitiesEn: '🧪 AI Bug-Hunt Workbench · Mirage Sovereign · Owl Statue · Gilded Cloak',
  }),
  11: Object.freeze({
    gridCoord: 'B1',
    biomeZh: '王立白金圣城 · 毕业星辰殿',
    biomeEn: 'Royal Capstone Citadel · Astral Sanctum',
    artSrc: 'anim/sf_castle_large.webp',
    facilitiesZh: '⚔️ 星辰斗技场传送阵（7 连 BOSS 车轮战）· ⛲ 星泉广场 · 王立大理石毕业圣殿',
    facilitiesEn: '⚔️ Astral Arena Portal (7-Stage Boss Rush) · ⛲ Plaza Fountain · Royal Capstone Sanctum',
  }),
});

/**
 * Pure structured chapter dossier builder for the Koholint WorldMap Inspector (Pass 48 / M68).
 * Zero DOM/Phaser dependency; safe in Node unit tests.
 */
export function buildWorldMapChapterDossier(chapterId, state, { lang = 'zh' } = {}) {
  const id = Math.max(1, Math.min(CHAPTERS.length, Number(chapterId) || 1));
  const raw = CHAPTERS.find((c) => c.id === id) || CHAPTERS[0];
  const isEn = lang === 'en';
  const enOver = isEn ? (CHAPTERS_EN[id] || {}) : {};
  const loc = {
    title: enOver.title || raw.title,
    fieldName: enOver.fieldName || raw.fieldName,
    lairName: enOver.lairName || raw.lairName,
    bossName: enOver.bossName || raw.bossName,
  };
  const meta = KOHOLINT_CHAPTER_META[id] || KOHOLINT_CHAPTER_META[1];
  const prog = state?.progress?.[id] || { shards: 0, shardsNeeded: raw.shardsNeeded || 3, gateOpen: false, bossShielded: true, done: false };
  const prevDone = id === 1 || Boolean(state?.progress?.[id - 1]?.done);
  const done = Boolean(prog.done);
  const unlocked = prevDone || done;
  const rep = buildChapterReport(state || { progress: {}, qAnswered: new Set(), firstTrySolved: new Set(), mistakes: {}, chapterStats: {} }, CHAPTERS, QUESTIONS);
  const row = rep.rows.find((r) => r.id === id) || { solvedInChapter: 0, totalInChapter: 0, bestRank: null };
  const exp = buildWorldMapExplorerStats(state);
  const chestInfo = exp.chestStatusForChapter(id);
  const hpInfo = exp.heartPieceStatusForChapter(id);
  const bossCode = getBossChallenge(id);
  const shortName = loc.title.replace(/^(第[一二三四五六七八九十]+章|Chapter\s*\d+)\s*·\s*/, '');

  return {
    id,
    week: raw.week,
    gridCoord: meta.gridCoord,
    title: loc.title,
    shortName,
    biome: isEn ? meta.biomeEn : meta.biomeZh,
    artSrc: meta.artSrc,
    fieldName: loc.fieldName,
    lairName: loc.lairName,
    bossName: loc.bossName,
    unlocked,
    done,
    here: (state?.current || 1) === id,
    shards: prog.shards || 0,
    shardsNeeded: prog.shardsNeeded || raw.shardsNeeded || 3,
    gateOpen: Boolean(prog.gateOpen),
    bossShielded: prog.bossShielded !== false && !done,
    bestRank: done ? (state?.chapterStats?.[id]?.bestRank || row.bestRank || null) : null,
    solvedInChapter: row.solvedInChapter,
    totalInChapter: row.totalInChapter,
    liveCodeTitle: bossCode ? (isEn ? bossCode.titleEn : bossCode.titleZh) : '',
    chest: chestInfo.hasChest ? {
      hasChest: true,
      opened: chestInfo.opened,
      rewardName: isEn ? chestInfo.chest.nameEn : chestInfo.chest.nameZh,
    } : { hasChest: false, opened: false, rewardName: '' },
    heartPiece: hpInfo.hasHeartPiece ? {
      hasHeartPiece: true,
      collected: hpInfo.collected,
      name: isEn ? hpInfo.piece.nameEn : hpInfo.piece.nameZh,
    } : { hasHeartPiece: false, collected: false, name: '' },
    facilities: isEn ? meta.facilitiesEn : meta.facilitiesZh,
    hasSunRelic: hasRelic(state, 'solar_amulet'),
    hasMoonRelic: hasRelic(state, 'lunar_astrolabe'),
  };
}

const MAP_W = 1000;
const MAP_H = 600;
const NODE_POS = {
  1: [10, 82], 2: [20, 56], 3: [33, 82], 4: [44, 54],
  5: [57, 82], 6: [69, 56], 7: [83, 80], 8: [90, 48],
  9: [74, 22], 10: [48, 22], 11: [20, 22],
};

// Preserves castle_medium + exact 7 /nli-preview/map_* baseline + 14 soft-fantasy Koholint diorama landmarks (22 total)
export const WORLD_MAP_ILLUSTRATIONS = [
  ['castle_medium', 194, 412, 74, 74],
  ['map_forest', 274, 232, 76, 76],
  ['map_highland', 428, 424, 78, 78],
  ['map_tower', 524, 198, 76, 76],
  ['map_forge', 666, 434, 74, 74],
  ['map_temple', 776, 250, 78, 78],
  ['map_signal', 892, 376, 68, 68],
  ['map_halo', 862, 134, 72, 72],
  // Part II northern archipelago, observatory & royal graduation sanctum
  ['anim/sf_stone_pillars.webp', 606, 46, 74, 80],
  ['anim/sf_astral_tower.webp', 332, 34, 66, 102],
  ['anim/sf_castle_large.webp', 46, 46, 92, 98],
  // Pass 48 (M68): Koholint Island diorama villages, snowpeaks, cascades, lagoon & ruins
  ['anim/sf_cottage.webp', 44, 372, 58, 56],
  ['anim/sf_house_blue.webp', 124, 356, 56, 56],
  ['anim/sf_forest_shrine.webp', 70, 246, 62, 62],
  ['anim/sf_tree_large.webp', 356, 212, 62, 66],
  ['anim/sf_tree_snow.webp', 452, 152, 54, 62],
  ['anim/sf_mountain_cave_arch.webp', 562, 128, 56, 54],
  ['anim/sf_cliff_waterfall.webp', 612, 246, 56, 58],
  ['anim/sf_wood_bridge.webp', 318, 348, 56, 44],
  ['anim/sf_palm_tree.webp', 798, 56, 56, 66],
  ['anim/sf_crystal_cluster.webp', 916, 192, 48, 48],
  ['anim/sf_ruins_arch.webp', 274, 104, 58, 56],
];
const ILLUSTRATIONS = WORLD_MAP_ILLUSTRATIONS;

function resolveMapArtHref(src) {
  return src.includes('/') ? assetUrl(src) : assetUrl(`nli-preview/${src}.png`);
}

// Sculpted organic Koholint-style island coastline (coves, peninsulas, bays, northern mountain headlands)
const ISLAND_LAND_PATH =
  'M 42,144 C 34,82 72,32 154,28 C 232,24 282,42 356,30 C 436,18 524,22 612,32 ' +
  'C 694,40 738,24 818,32 C 892,40 946,72 958,142 C 970,214 952,270 960,348 ' +
  'C 966,422 962,504 904,548 C 846,580 762,566 688,572 C 622,578 564,562 496,568 ' +
  'C 424,574 374,554 316,566 C 246,580 158,576 92,554 C 38,536 28,476 34,408 ' +
  'C 40,342 52,298 44,234 C 38,194 46,168 42,144 Z';

const GRID_COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const GRID_ROWS = ['1', '2', '3', '4', '5', '6'];

const ART = () => {
  const vLines = Array.from({ length: 9 }, (_, i) => `<line x1="${(i + 1) * 100}" y1="18" x2="${(i + 1) * 100}" y2="582"/>`).join('');
  const hLines = Array.from({ length: 5 }, (_, i) => `<line x1="18" y1="${(i + 1) * 100}" x2="982" y2="${(i + 1) * 100}"/>`).join('');
  const colLabels = GRID_COLS.map((ch, i) => `<text x="${i * 100 + 50}" y="14" text-anchor="middle">${ch}</text>`).join('');
  const rowLabels = GRID_ROWS.map((r, i) => `<text x="11" y="${i * 100 + 54}" text-anchor="middle">${r}</text>`).join('');

  return `
  <defs>
    <radialGradient id="wm-sea" cx="50%" cy="46%" r="76%">
      <stop offset="0%" stop-color="#48b8c9"/>
      <stop offset="56%" stop-color="#2e8aa0"/>
      <stop offset="100%" stop-color="#1b596e"/>
    </radialGradient>
    <radialGradient id="wm-parchment" cx="46%" cy="50%" r="68%">
      <stop offset="0%" stop-color="#f7edd2"/>
      <stop offset="68%" stop-color="#ebd8ae"/>
      <stop offset="100%" stop-color="#d7bc87"/>
    </radialGradient>
    <linearGradient id="wm-meadow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#b7d983" stop-opacity=".72"/>
      <stop offset="100%" stop-color="#87b665" stop-opacity=".55"/>
    </linearGradient>
    <linearGradient id="wm-forest" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#699f58" stop-opacity=".68"/>
      <stop offset="100%" stop-color="#4c8149" stop-opacity=".48"/>
    </linearGradient>
    <linearGradient id="wm-alpine" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#8b9db0" stop-opacity=".70"/>
      <stop offset="100%" stop-color="#b9c3cb" stop-opacity=".30"/>
    </linearGradient>
    <radialGradient id="wm-caldera" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#c96b4d" stop-opacity=".62"/>
      <stop offset="65%" stop-color="#9e6d5d" stop-opacity=".40"/>
      <stop offset="100%" stop-color="#9e6d5d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wm-abyss" cx="55%" cy="45%" r="58%">
      <stop offset="0%" stop-color="#5d538e" stop-opacity=".60"/>
      <stop offset="70%" stop-color="#7c73aa" stop-opacity=".28"/>
      <stop offset="100%" stop-color="#7c73aa" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wm-beach" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f7e3ab" stop-opacity=".92"/>
      <stop offset="100%" stop-color="#e4c37b" stop-opacity=".78"/>
    </linearGradient>
    <linearGradient id="wm-river" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#72e0ea"/>
      <stop offset="100%" stop-color="#379eb8"/>
    </linearGradient>
    <clipPath id="wm-land-clip">
      <path d="${ISLAND_LAND_PATH}"/>
    </clipPath>
    <filter id="wm-shadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.4" flood-color="#473012" flood-opacity="0.28"/>
    </filter>
  </defs>

  <!-- Ocean & Koholint Shoals -->
  <rect width="1000" height="600" fill="url(#wm-sea)"/>
  <g fill="none" stroke="#9beaf2" stroke-width="1.6" stroke-linecap="round" opacity=".34">
    <path d="M 14 58 Q 28 51 42 58 M 946 58 Q 964 51 984 58"/>
    <path d="M 16 290 Q 26 284 36 290 M 966 306 Q 978 300 992 306"/>
    <path d="M 12 548 Q 28 541 44 548 M 942 558 Q 960 551 982 558"/>
    <path d="M 484 586 Q 502 580 520 586 M 320 14 Q 338 8 356 14"/>
  </g>
  <!-- Offshore Reefs & Sandbar Islets -->
  <g opacity=".82">
    <ellipse cx="964" cy="488" rx="18" ry="10" fill="#76cfd8" opacity=".5"/>
    <ellipse cx="964" cy="488" rx="11" ry="6" fill="#f3dfb0" stroke="#c59f5c" stroke-width="1.4"/>
    <ellipse cx="32" cy="518" rx="16" ry="9" fill="#76cfd8" opacity=".48"/>
    <ellipse cx="32" cy="518" rx="9" ry="5" fill="#f3dfb0" stroke="#c59f5c" stroke-width="1.3"/>
    <ellipse cx="878" cy="24" rx="22" ry="8" fill="#76cfd8" opacity=".45"/>
    <ellipse cx="878" cy="24" rx="13" ry="4.5" fill="#f5e6bf" stroke="#c59f5c" stroke-width="1.2"/>
  </g>

  <!-- Double Coastal Surf Foam & Island Silhouette -->
  <path d="${ISLAND_LAND_PATH}" fill="#6fd3de" stroke="#6fd3de" stroke-width="22" stroke-linejoin="round" opacity=".48"/>
  <path d="${ISLAND_LAND_PATH}" fill="#eef7eb" stroke="#f7f2df" stroke-width="10" stroke-linejoin="round" opacity=".88"/>
  <path class="wm-island-land" d="${ISLAND_LAND_PATH}" fill="url(#wm-parchment)" stroke="#b88f4c" stroke-width="2.6" stroke-linejoin="round"/>

  <!-- Clipped Multi-Biome Koholint Terrain Regions -->
  <g clip-path="url(#wm-land-clip)">
    <!-- SW Whispering Meadow & Nova Village -->
    <path d="M 18,350 Q 170,326 278,402 Q 334,474 282,588 L 18,588 Z" fill="url(#wm-meadow)"/>
    <!-- West Mysterious Function Woods -->
    <path d="M 24,200 Q 190,174 344,234 Q 392,316 322,388 Q 180,392 24,358 Z" fill="url(#wm-forest)"/>
    <!-- South-Central Terraced SciPy Plateau -->
    <path d="M 270,404 Q 400,368 518,412 Q 558,504 514,588 L 266,588 Z" fill="#e5ca8c" opacity=".55"/>
    <!-- NW Royal Sanctum Ivory Terrace -->
    <path d="M 18,16 L 296,16 Q 312,138 258,196 Q 146,214 18,198 Z" fill="#f6efe0" opacity=".82"/>
    <!-- Northern Tal-Tal Alpine Mountain Spine & Central Star-Chart Snowpeaks -->
    <path d="M 284,18 L 690,18 Q 664,174 596,246 Q 490,286 382,238 Q 316,172 284,18 Z" fill="url(#wm-alpine)"/>
    <!-- Sculpted Mountain Ridge Silhouettes & Glacier Snowcaps -->
    <g opacity=".72" stroke="#687a8c" stroke-width="1.3" stroke-linejoin="round">
      <polygon points="354,148 408,74 462,148" fill="#899bad"/>
      <polygon points="386,104 408,74 430,104 416,98 408,108 398,98" fill="#f3f9ff" stroke="none"/>
      <polygon points="444,178 504,96 566,178" fill="#7d8fa2"/>
      <polygon points="480,128 504,96 528,128 514,122 504,132 492,122" fill="#f5fbff" stroke="none"/>
      <polygon points="552,158 606,88 662,158" fill="#8a9caf"/>
      <polygon points="584,116 606,88 628,116 616,110 606,120 594,110" fill="#f3f9ff" stroke="none"/>
      <polygon points="818,364 872,298 928,364" fill="#8c9cae" opacity=".68"/>
      <polygon points="852,322 872,298 892,322 882,318 872,326 862,318" fill="#eef6ff" stroke="none" opacity=".88"/>
    </g>
    <!-- NE Bayesian Golden Lagoon & Sandy Peninsula -->
    <path d="M 658,18 L 920,18 L 920,184 Q 786,216 686,162 Q 642,102 658,18 Z" fill="url(#wm-beach)"/>
    <path d="M 744,24 Q 778,86 846,112 Q 896,126 958,92 L 958,20 Z" fill="#46b6c7" opacity=".46"/>
    <!-- NE Dark-Matter Halo Twilight Cape -->
    <ellipse cx="894" cy="242" rx="112" ry="102" fill="url(#wm-abyss)"/>
    <!-- East Mossfall Waterfall Basin -->
    <ellipse cx="732" cy="316" rx="124" ry="86" fill="#74b07c" opacity=".46"/>
    <!-- SE Forge Volcanic Caldera -->
    <ellipse cx="628" cy="486" rx="136" ry="96" fill="url(#wm-caldera)"/>

    <!-- Winding Koholint River, Twin Waterfall Basin & Central Lake -->
    <path d="M 618,224 C 602,262 562,282 512,302 C 446,328 386,330 344,366 C 304,400 296,472 346,574"
      fill="none" stroke="#c8ecdf" stroke-width="20" stroke-linecap="round" opacity=".55"/>
    <path d="M 618,224 C 602,262 562,282 512,302 C 446,328 386,330 344,366 C 304,400 296,472 346,574"
      fill="none" stroke="url(#wm-river)" stroke-width="11" stroke-linecap="round" opacity=".88"/>
    <ellipse cx="348" cy="368" rx="44" ry="26" fill="#53bfd0" stroke="#e4f4eb" stroke-width="3" opacity=".86"/>
    <ellipse cx="622" cy="286" rx="28" ry="18" fill="#59c8d6" stroke="#e6f7f2" stroke-width="2.5" opacity=".84"/>
    <!-- Nova Village Lakeside Pond -->
    <ellipse cx="144" cy="482" rx="34" ry="20" fill="#4cb8c9" stroke="#e8f5ec" stroke-width="2.5" opacity=".82"/>

    <!-- Subtle Elevation Contour Lines -->
    <g fill="none" stroke="#a6864f" stroke-width="1.2" opacity=".30">
      <path d="M 48,434 Q 214,394 420,428 T 948,412"/>
      <path d="M 46,232 Q 254,196 518,226 T 952,188"/>
      <path d="M 294,484 Q 400,456 502,486" stroke-dasharray="6 4"/>
      <path d="M 544,458 Q 630,432 718,464" stroke-dasharray="6 4"/>
    </g>
  </g>

  <!-- Switch Link's Awakening 10×6 Cartographic Grid & Bezel Ticks -->
  <g stroke="#7a5b2c" stroke-width="0.9" opacity=".16">${vLines}${hLines}</g>
  <g fill="#e6f5f2" font-family="ui-monospace, Menlo, monospace" font-size="10" font-weight="700" opacity=".76">${colLabels}${rowLabels}</g>

  <!-- 8-Point Gilded Compass Rose (SE Sea Corner) -->
  <g transform="translate(924,524)" opacity=".76" stroke="#6c4d20" fill="none">
    <circle cx="0" cy="0" r="34" fill="#fff7e1" fill-opacity=".22" stroke="#d8bc7e" stroke-width="1.6"/>
    <circle cx="0" cy="0" r="24" stroke="#8c6731" stroke-width="1" stroke-dasharray="3 3"/>
    <polygon points="0,-30 6,-6 0,-10 -6,-6" fill="#c94b3b" stroke="#6c2d20" stroke-width=".8"/>
    <polygon points="0,30 6,6 0,10 -6,6" fill="#f3dfb0" stroke="#6c4d20" stroke-width=".8"/>
    <polygon points="-30,0 -6,-6 -10,0 -6,6" fill="#f3dfb0" stroke="#6c4d20" stroke-width=".8"/>
    <polygon points="30,0 6,-6 10,0 6,6" fill="#f3dfb0" stroke="#6c4d20" stroke-width=".8"/>
    <polygon points="18,-18 5,-2 2,-5" fill="#d49b38" stroke="none"/>
    <polygon points="-18,-18 -5,-2 -2,-5" fill="#d49b38" stroke="none"/>
    <polygon points="18,18 5,2 2,5" fill="#d49b38" stroke="none"/>
    <polygon points="-18,18 -5,2 -2,5" fill="#d49b38" stroke="none"/>
    <circle cx="0" cy="0" r="3.5" fill="#ffd257" stroke="#6c4d20" stroke-width="1"/>
    <text x="0" y="-37" text-anchor="middle" font-size="11" font-weight="800" fill="#fff3cf" stroke="none">N</text>
  </g>

  <!-- Double Brass Cartographic Frame -->
  <rect x="20" y="18" width="962" height="564" rx="12" fill="none" stroke="#e4c686" stroke-width="2" opacity=".64"/>
  <rect x="25" y="23" width="952" height="554" rx="9" fill="none" stroke="#e4c686" stroke-width="1" stroke-dasharray="5 4" opacity=".42"/>

  <!-- 22 Painted Soft-Fantasy Diorama Landmarks -->
  <g opacity=".96" filter="url(#wm-shadow)">${ILLUSTRATIONS.map(([key, x, y, w, h]) =>
    `<image href="${resolveMapArtHref(key)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" style="image-rendering:auto"/>`).join('')}</g>

  <!-- Bilingual Koholint Cartographic Region Labels -->
  <g class="map-notes" fill="#5e411a" font-family="PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif" font-weight="700">
    <text x="52" y="440" font-size="11.5" letter-spacing="1" opacity=".78">${t('诺瓦村', 'Nova Village')}</text>
    <text x="148" y="232" font-size="11.5" letter-spacing="1" opacity=".74">${t('迷雾函数森', 'Function Woods')}</text>
    <text x="424" y="514" font-size="11" letter-spacing="1" opacity=".72">${t('科学计算台地', 'SciPy Plateau')}</text>
    <text x="352" y="196" font-size="11" letter-spacing="1" opacity=".76">${t('星图雪岭', 'Tal-Tal Peaks')}</text>
    <text x="664" y="518" font-size="11" letter-spacing="1" opacity=".72">${t('熔炉火山盆', 'Forge Caldera')}</text>
    <text x="720" y="348" font-size="11" letter-spacing="1" opacity=".74">${t('翡翠双瀑涧', 'Mossfall Gorge')}</text>
    <text x="802" y="128" font-size="11" letter-spacing="1" opacity=".76">${t('黄金统计湾', 'Bayesian Cove')}</text>
    <text x="588" y="182" font-size="11" letter-spacing="1" opacity=".72">${t('北境星象高地', 'Astral Highlands')}</text>
    <text x="54" y="160" font-size="11.5" letter-spacing="1" opacity=".78">${t('王立星辰圣城', 'Royal Sanctum')}</text>
  </g>`;
};

const FILTER_SPECS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'boss', zh: '🏰 首领未破', en: '🏰 Active Boss' },
  { id: 'chest', zh: '🗝️ 秘宝章节', en: '🗝️ Secret Chests' },
  { id: 'hub', zh: '🏠 城镇&斗技', en: '🏠 Hubs & Arena' },
];

export class WorldMap {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.selectedId = G.current || 1;
    this.activeFilter = 'all';
    this.backdrop = document.getElementById('map-backdrop');
    this.pathEl = document.getElementById('map-path');
    this.subEl = document.getElementById('map-sub');
    this.inspectorEl = document.getElementById('map-inspector');
    this.filtersEl = document.getElementById('map-filters');
    this._keyHandler = (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        this.toggle();
        return;
      }
      if (!this.isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const nodes = [...this.pathEl.querySelectorAll('.map-node:not(.locked)')];
        if (!nodes.length) return;
        e.preventDefault();
        const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
        const idx = nodes.indexOf(document.activeElement);
        const nextIdx = idx < 0
          ? (delta > 0 ? 0 : nodes.length - 1)
          : (idx + delta + nodes.length) % nodes.length;
        const targetBtn = nodes[nextIdx];
        targetBtn?.focus?.();
        const cid = Number(targetBtn?.dataset?.id);
        if (cid) this._selectChapter(cid);
        sfx.talk('default');
      }
    };
    document.addEventListener('keydown', this._keyHandler);
    this._onLang = () => {
      this._renderHead();
      if (this.isOpen) this.render();
    };
    document.addEventListener('pyquest:lang', this._onLang);
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this.pathEl);
    this._renderHead();
  }

  /** 地图头/脚静态文案（构造与语言切换共用） */
  _renderHead() {
    const mapIcon = `<img class="map-title-icon" src="${assetUrl('anim/sf_ui_icon_dungeon_map.webp')}" alt="" aria-hidden="true" />`;
    const titleEl = document.querySelector('.map-title');
    if (titleEl) titleEl.innerHTML = `${mapIcon}${t('冒险大地图 · 星海孤岛', 'Astral Isle Map')}`;
    const tipEl = document.querySelector('.map-tip');
    if (tipEl) tipEl.innerHTML = `${ICON.swirl}${t('悬停查看详情 · 点击点亮地标快速传送', 'Hover for intel · Click lit landmark to travel')}`;
    this.subEl && (this.subEl.innerHTML = this._subText());
    this._renderFilterPills();
  }

  _renderFilterPills() {
    if (!this.filtersEl) return;
    this.filtersEl.innerHTML = FILTER_SPECS.map((f) => (
      `<button type="button" class="map-flt-btn${this.activeFilter === f.id ? ' active' : ''}" data-filter="${f.id}">${t(f.zh, f.en)}</button>`
    )).join('');
    this.filtersEl.querySelectorAll('.map-flt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeFilter = btn.dataset.filter || 'all';
        this._renderFilterPills();
        this._applyFilterClasses();
        sfx.talk('default');
      });
    });
  }

  _nodeMatchesFilter(chId) {
    if (this.activeFilter === 'all') return true;
    if (this.activeFilter === 'boss') return this.unlocked(chId) && phaseOf(chId) !== PHASE.DONE;
    if (this.activeFilter === 'chest') return Boolean(chestForChapter(chId));
    if (this.activeFilter === 'hub') return chId === 1 || chId === 11;
    return true;
  }

  _applyFilterClasses() {
    if (!this.pathEl) return;
    this.pathEl.querySelectorAll('.map-node').forEach((btn) => {
      const cid = Number(btn.dataset.id);
      const match = this._nodeMatchesFilter(cid);
      btn.classList.toggle('map-filter-match', this.activeFilter !== 'all' && match);
      btn.classList.toggle('map-filter-dim', this.activeFilter !== 'all' && !match);
    });
  }

  _subText() {
    const doneCount = CHAPTERS.filter((c) => phaseOf(c.id) === PHASE.DONE).length;
    const exp = buildWorldMapExplorerStats(G);
    const comp = computeIslandCompletion(G, loadBossRushBest());
    return t(
      `P4A 两部旅程<span class="dot-sep"></span>已通关 <b>${doneCount} / ${CHAPTERS.length}</b><span class="dot-sep"></span>秘宝 <b>${exp.chestsFound} / ${exp.chestsTotal}</b> · 💗心片 <b>${exp.heartPiecesFound} / ${exp.heartPiecesTotal}</b> · 遗物 <b>${exp.relicsFound} / ${exp.relicsTotal}</b> · 🌟 <b>${comp.completionPct}%</b><span class="dot-sep"></span><kbd>Tab</kbd> 关闭`,
      `P4A Two-Part Journey<span class="dot-sep"></span>Cleared <b>${doneCount} / ${CHAPTERS.length}</b><span class="dot-sep"></span>Chests <b>${exp.chestsFound} / ${exp.chestsTotal}</b> · 💗Hearts <b>${exp.heartPiecesFound} / ${exp.heartPiecesTotal}</b> · Relics <b>${exp.relicsFound} / ${exp.relicsTotal}</b> · 🌟 <b>${comp.completionPct}%</b><span class="dot-sep"></span><kbd>Tab</kbd> to close`
    );
  }

  _selectChapter(chId) {
    this.selectedId = chId;
    if (this.pathEl) {
      this.pathEl.querySelectorAll('.map-node').forEach((btn) => {
        btn.classList.toggle('selected', Number(btn.dataset.id) === chId);
      });
    }
    this._renderInspector();
  }

  _renderInspector() {
    if (!this.inspectorEl) return;
    const lang = getLang();
    const d = buildWorldMapChapterDossier(this.selectedId, G, { lang });
    const bossStatus = d.done
      ? `<span class="mi-pill ok">✓ ${t('已封印', 'Cleared')}</span>`
      : !d.unlocked
        ? `<span class="mi-pill lock">🔒 ${t('未解锁', 'Locked')}</span>`
        : d.bossShielded
          ? `<span class="mi-pill shield">🛡️ ${t('护盾未破', 'Shielded')}</span>`
          : `<span class="mi-pill fight">⚔️ ${t('可讨伐', 'Vulnerable')}</span>`;

    const rankSeal = d.bestRank
      ? `${d.bestRank === 'S' ? `<img class="mi-gold-seal" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" />` : ''}<span class="mn-rank mn-rank--${esc(d.bestRank)}">${esc(d.bestRank)}</span>`
      : '';

    let specialHtml = '';
    if (d.id === 1) {
      const sunTxt = d.hasSunRelic ? t('日冕护符 ✓', 'Solar Amulet ✓') : t('日冕护符 (铁匠)', 'Solar Amulet (Forge)');
      const moonTxt = d.hasMoonRelic ? t('月影星盘 ✓', 'Lunar Astrolabe ✓') : t('月影星盘 (杂货)', 'Lunar Astrolabe (Shop)');
      specialHtml = `<div class="mi-poi-box"><div>${esc(d.facilities)}</div><div class="mi-sub-tags"><span>☀️ ${sunTxt}</span><span>🌙 ${moonTxt}</span></div></div>`;
    } else if (d.id === 11) {
      const rb = loadBossRushBest();
      const rushTxt = rb?.bestMs != null
        ? t(`最佳 ${rb.bestRank || 'B'} · ${formatRushTime(rb.bestMs)}`, `Best ${rb.bestRank || 'B'} · ${formatRushTime(rb.bestMs)}`)
        : t('尚未挑战 7 连车轮战', 'No 7-Stage Boss Rush clear yet');
      specialHtml = `<div class="mi-poi-box"><div>${esc(d.facilities)}</div><div class="mi-sub-tags"><span>🏆 ${rushTxt}</span></div></div>`;
    } else if (d.chest.hasChest) {
      const chestTxt = d.chest.opened
        ? t(`🗝️ 秘宝已开启：${d.chest.rewardName}`, `🗝️ Opened: ${d.chest.rewardName}`)
        : t(`🗝️ 隐藏秘宝：${d.chest.rewardName}`, `🗝️ Hidden Chest: ${d.chest.rewardName}`);
      specialHtml = `<div class="mi-poi-box"><div class="${d.chest.opened ? 'mi-ok-txt' : 'mi-warn-txt'}">${esc(chestTxt)}</div><div class="mi-poi-note">${esc(d.facilities)}</div></div>`;
    } else if (d.heartPiece?.hasHeartPiece) {
      const hpTxt = d.heartPiece.collected
        ? t(`💗 心之碎片已收集：${d.heartPiece.name}`, `💗 Collected: ${d.heartPiece.name}`)
        : t(`💗 隐藏心之碎片：${d.heartPiece.name}`, `💗 Hidden Piece of Heart: ${d.heartPiece.name}`);
      specialHtml = `<div class="mi-poi-box"><div class="${d.heartPiece.collected ? 'mi-ok-txt' : 'mi-warn-txt'}">${esc(hpTxt)}</div><div class="mi-poi-note">${esc(d.facilities)}</div></div>`;
    } else {
      specialHtml = `<div class="mi-poi-box"><div class="mi-poi-note">${esc(d.facilities)}</div></div>`;
    }

    const qPct = d.totalInChapter > 0 ? Math.round((d.solvedInChapter / d.totalInChapter) * 100) : 0;
    const rawCh = CHAPTERS.find((c) => c.id === d.id) || CHAPTERS[0];

    this.inspectorEl.innerHTML = `
      <div class="mi-top">
        <span class="mi-coord">${esc(d.gridCoord)}</span>
        <span class="mi-week">${t(`第 ${d.week} 周`, `Week ${d.week}`)}</span>
        <span class="mi-rank-wrap">${rankSeal}</span>
      </div>
      <div class="mi-hero-row">
        <img class="mi-thumb" src="${assetUrl(d.artSrc)}" alt="" aria-hidden="true" />
        <div class="mi-titles">
          <div class="mi-name">${esc(d.shortName)}</div>
          <div class="mi-biome">${esc(d.biome)}</div>
        </div>
      </div>
      <div class="mi-route-card">
        <div class="mi-row"><span class="mi-k">🏞️ ${t('野外', 'Field')}</span><span class="mi-v">${esc(d.fieldName)}</span></div>
        <div class="mi-row"><span class="mi-k">🏰 ${t('迷宫', 'Lair')}</span><span class="mi-v">${esc(d.lairName)}</span></div>
        <div class="mi-row"><span class="mi-k">👹 ${t('首领', 'Boss')}</span><span class="mi-v">${esc(d.bossName)} ${bossStatus}</span></div>
      </div>
      <div class="mi-stats">
        <div class="mi-stat"><span>💎 ${t('符文碎片', 'Shards')}</span><b>${d.shards} / ${d.shardsNeeded}</b></div>
        <div class="mi-stat"><span>📖 ${t('题库掌握', 'Mastery')}</span><b>${d.solvedInChapter}/${d.totalInChapter} (${qPct}%)</b></div>
      </div>
      ${d.liveCodeTitle ? `<div class="mi-code-tag">💻 ${esc(d.liveCodeTitle)}</div>` : ''}
      ${specialHtml}
      <div class="mi-actions">
        <button type="button" class="btn primary mi-btn" id="map-act-travel" ${d.unlocked ? '' : 'disabled'}>
          ${d.unlocked ? t('🚀 快速传送', '🚀 Fast Travel') : t('🔒 通关前章解锁', '🔒 Clear Prev Ch.')}
        </button>
        <button type="button" class="btn mi-btn" id="map-act-codex">📖 ${t('本章魔典', 'Codex')}</button>
      </div>`;

    this.inspectorEl.querySelector('#map-act-travel')?.addEventListener('click', () => {
      if (d.unlocked) this.travel(L(rawCh));
    });
    this.inspectorEl.querySelector('#map-act-codex')?.addEventListener('click', () => {
      const sb = this.scene?.spellbook;
      this.close();
      if (sb) {
        sb.filterChapter = d.id;
        sb.open('cheatsheet');
      }
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (this.isOpen) return;
    const s = this.scene;
    if (s.quiz && s.quiz.isOpen) return;
    if (s.dialogue && s.dialogue.isOpen) return;
    if (s.pauseMenu && s.pauseMenu.isOpen) return;
    if (s.spellbook && s.spellbook.isOpen) return;
    if (s.transitioning || transitionRunning() || s.settling) return;
    if (s.player && s.player.dying) return;
    this.isOpen = true;
    this.selectedId = G.current || 1;
    this._prevFocus = typeof document !== 'undefined' ? document.activeElement : null;
    bgm.setModalDucked('worldmap', true);
    s.hud?.setHint?.('');
    if (typeof document !== 'undefined') document.getElementById('hint')?.classList.add('hidden');
    s.scene.pause();
    this.render();
    this.backdrop.classList.add('show');
    this._fit();
    const initialNode = this.pathEl.querySelector('.map-node.here:not(.locked)')
      || this.pathEl.querySelector('.map-node:not(.locked)');
    initialNode?.focus?.();
    sfx.talk();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    bgm.setModalDucked('worldmap', false);
    this.backdrop.classList.remove('show');
    if (this._prevFocus && this._prevFocus !== document.body && this._prevFocus.isConnected && typeof this._prevFocus.focus === 'function') {
      try { this._prevFocus.focus({ preventScroll: true }); } catch {}
    }
    this._prevFocus = null;
    this.scene.scene.resume();
  }

  unlocked(id) {
    if (id === 1) return true;
    return phaseOf(id - 1) === PHASE.DONE;
  }

  _fit() {
    const w = this.pathEl.clientWidth;
    if (!w) return;
    this.pathEl.style.setProperty('--map-scale', (w / MAP_W).toFixed(4));
    // 温和缩放装饰避免压住名称牌，但保留 0.62 下限使每座地标保持盒景质感与可见边界
    const art = this.pathEl.querySelector('.map-art');
    const rect = art?.getBoundingClientRect();
    if (!rect?.width) return; // 竖屏列表模式隐藏插画层
    const unit = rect.width / MAP_W;
    const labels = [...this.pathEl.querySelectorAll('.mn-plate')].map((label) => {
      const b = label.getBoundingClientRect();
      return { left: (b.left - rect.left) / unit, right: (b.right - rect.left) / unit,
        top: (b.top - rect.top) / unit, bottom: (b.bottom - rect.top) / unit };
    });
    art.querySelectorAll('image').forEach((image, i) => {
      const spec = ILLUSTRATIONS[i];
      if (!spec) return;
      const [, x, y, width, height] = spec;
      const cx = x + width / 2, cy = y + height / 2;
      let scale = 1;
      for (const b of labels) {
        scale = Math.min(scale, Math.max(0,
          (b.left - 6 - cx) * 2 / width, (cx - b.right - 6) * 2 / width,
          (b.top - 6 - cy) * 2 / height, (cy - b.bottom - 6) * 2 / height));
      }
      scale = Math.max(0.62, Math.min(1, scale));
      image.setAttribute('x', (cx - width * scale / 2).toFixed(1));
      image.setAttribute('y', (cy - height * scale / 2).toFixed(1));
      image.setAttribute('width', (width * scale).toFixed(1));
      image.setAttribute('height', (height * scale).toFixed(1));
    });
  }

  _route(i) {
    const p = CHAPTERS.map((ch) => NODE_POS[ch.id]).map(([x, y]) => [x * 10, y * 6]);
    const a = p[i];
    const b = p[i + 1];
    const p0 = p[i - 1] || a;
    const p3 = p[i + 2] || b;
    const c1x = a[0] + (b[0] - p0[0]) / 6;
    const c1y = a[1] + (b[1] - p0[1]) / 6;
    const c2x = b[0] - (p3[0] - a[0]) / 6;
    const c2y = b[1] - (p3[1] - a[1]) / 6;
    return `M${a[0]} ${a[1]}C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${b[0]} ${b[1]}`;
  }

  render() {
    this.subEl.innerHTML = this._subText();
    this._renderFilterPills();
    const segs = CHAPTERS.slice(0, -1).map((ch, i) => {
      const target = CHAPTERS[i + 1];
      return { d: this._route(i), state: phaseOf(target.id) === PHASE.DONE ? 'done' : this.unlocked(target.id) ? 'open' : 'lock' };
    });
    const casings = segs.map((s) => `<path class="route-casing" d="${s.d}"/>`).join('');
    const routes = segs.map((s) => `<path class="route route--${s.state}" d="${s.d}"/>`).join('');
    // 外链PNG必须置于内联SVG；data:image/svg作为img时浏览器会禁取子图。
    this.pathEl.innerHTML = `
      <svg class="map-art" viewBox="0 0 ${MAP_W} ${MAP_H}" aria-hidden="true" style="pointer-events:none">${ART()}</svg>
      <svg class="route-layer" viewBox="0 0 1000 600" aria-hidden="true">${casings}${routes}</svg>
      <div class="map-nodes"></div>`;
    const layer = this.pathEl.querySelector('.map-nodes');
    const exp = buildWorldMapExplorerStats(G);
    CHAPTERS.forEach((chRaw) => {
      const ch = L(chRaw);
      const p = cp(ch.id);
      const unlocked = this.unlocked(ch.id);
      const here = G.current === ch.id;
      const done = phaseOf(ch.id) === PHASE.DONE;
      const classes = ['map-node'];
      if (!unlocked) classes.push('locked');
      if (done) classes.push('done');
      if (here) classes.push('here');
      if (this.selectedId === ch.id) classes.push('selected');
      const badge = !unlocked ? ICON.lock : (here ? ICON.pin : (done ? '✓' : ''));
      const status = !unlocked
        ? { cls: 'locked', text: t('未解锁', 'Locked') }
        : done
          ? { cls: 'done', text: t(`已通关 · ${p.shards}/${p.shardsNeeded}`, `Cleared · ${p.shards}/${p.shardsNeeded}`) }
          : { cls: '', text: t(`待挑战 · ${p.shards}/${p.shardsNeeded}`, `To challenge · ${p.shards}/${p.shardsNeeded}`) };
      const shortName = ch.title.replace(/^(第[一二三四五六七八九十]+章|Chapter\s*\d+)\s*·\s*/, '');
      const [x, y] = NODE_POS[ch.id];
      const btn = document.createElement('button');
      btn.className = classes.join(' ');
      btn.dataset.id = ch.id;
      btn.style.setProperty('--x', x);
      btn.style.setProperty('--y', y);
      btn.title = `${ch.title} · ${ch.fieldName} → ${ch.lairName}`;
      btn.setAttribute('aria-label', `${ch.title}，${!unlocked ? t('未解锁', 'Locked') : done ? t('已通关', 'Cleared') : t('可传送', 'Fast-travel available')}`);
      const bestRank = done ? G.chapterStats?.[ch.id]?.bestRank : null;
      const rankPill = bestRank ? `<span class="mn-rank mn-rank--${bestRank}">${bestRank}</span>` : '';
      const chestInfo = exp.chestStatusForChapter(ch.id);
      const chestPip = unlocked && chestInfo.hasChest
        ? `<span class="mn-chest-pip${chestInfo.opened ? ' opened' : ''}" title="${chestInfo.opened ? t(`已开启秘宝：${chestInfo.chest.nameZh}`, `Secret Chest Opened: ${chestInfo.chest.nameEn}`) : t(`本章藏有秘宝：${chestInfo.chest.nameZh}`, `Hidden Secret Chest: ${chestInfo.chest.nameEn}`)}">${chestInfo.opened ? '🗝️✓' : '🗝️'}</span>`
        : '';
      const heroBeacon = here
        ? `<img class="mn-hero-beacon" src="${assetUrl('anim/sf_portrait_hero.webp')}" alt="" aria-hidden="true" />`
        : '';
      btn.innerHTML = `
        <span class="mn-pin">
          ${heroBeacon}
          <span class="mn-disc">${ch.id}</span>
          <span class="mn-badge">${badge}</span>
        </span>
        <span class="mn-plate">
          <span class="mn-week"><span>${t(`第 ${ch.week} 周`, `Week ${ch.week}`)}</span>${chestPip}${rankPill}${here ? `<span class="mn-here-tag">${t('当前', 'Here')}</span>` : ''}</span>
          <span class="mn-name">${shortName}</span>
          <span class="mn-status ${status.cls}">${status.text}</span>
        </span>`;
      btn.addEventListener('mouseenter', () => this._selectChapter(ch.id));
      btn.addEventListener('focus', () => this._selectChapter(ch.id));
      if (unlocked) btn.addEventListener('click', () => this.travel(ch));
      else btn.disabled = true;
      layer.appendChild(btn);
    });
    this._applyFilterClasses();
    this._renderInspector();
  }

  travel(ch) {
    if (!this.isOpen) return;
    const s = this.scene;
    this.close();
    if (s.transitioning || transitionRunning() || s.settling || s.player.dying) return;
    s.transitioning = true;
    s.player.setVelocity(0, 0);

    sfx.openGate();
    const gen = s._sceneGen;
    const clearFlag = () => { if (s._sceneGen === gen) s.transitioning = false; };
    if (wipeTransition(() => s.scene.start(ch.fieldKey, { spawn: ch.id === 1 ? 'start' : 'fromPrev' }), {
      onFinish: clearFlag,
      onCancel: clearFlag,
    })) {
      s._wipeId = currentTransitionId();
    } else {
      s.transitioning = false;
    }
  }

  destroy() {
    document.removeEventListener('keydown', this._keyHandler);
    document.removeEventListener('pyquest:lang', this._onLang);
    this._ro.disconnect();
    bgm.setModalDucked('worldmap', false);
    this.isOpen = false;
  }
}
