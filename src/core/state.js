// ============================================================
// 全局游戏状态（单例，跨场景共享；进度通过 core/save.js 持久化）
// 数据驱动的多章结构：G.progress[chapterId] 保存每一章的独立进度，
// 章节配置见 data/chapters.js（7 章覆盖 11 周课程）。
// ============================================================

import { CHAPTERS, getChapter } from '../data/chapters.js';
import { buildAllChapterStats } from './mastery.js';
import { createDefaultGrowth } from './growth.js';

/** 构造一章的初始进度 */
function freshChapterProgress(ch) {
  return {
    shards: 0,
    shardsNeeded: ch.shardsNeeded,
    gateOpen: false,      // 野外 → 本章 BOSS 巢穴 的封印门是否已开
    bossShielded: true,   // BOSS 是否处于护盾状态
    bossDefeated: false,
    done: false,          // 本章通关（击败 BOSS）
  };
}

function buildAllProgress() {
  const p = {};
  for (const ch of CHAPTERS) p[ch.id] = freshChapterProgress(ch);
  return p;
}

export const G = {
  hearts: 6,
  maxHearts: 6,
  hardcore: false,          // ★ 极限观星模式（4 血起步 / 敌人提速 / 封印祝福符文）
  answered: new Set(),      // 已答对的符文槽 id（符文石已破解）
  qAnswered: new Set(),     // 已答对的题目 id（随机抽题时避开）
  runeRolls: {},            // 符文槽 → 当前题目 id（重开沿用，答错后同难度重抽）
  mistakes: {},             // 题目 id → 错题次数（Spellbook 错题复习）
  firstTrySolved: new Set(),// 首次即答对的题目 id
  chapterStats: buildAllChapterStats(), // 每章学习统计与最佳评级 (S/A/B)
  streak: 0,                // 连续首次答对连击数（每满 3 连击奖励 +1 ❤）
  chestsOpened: new Set(),  // 已开启的隐藏宝箱 id
  unlockedCloaks: new Set(['classic']), // 已解锁的勇者披风色系
  activeCloak: 'classic',   // 当前穿戴的披风 id
  bounties: new Set(),      // 已达成的动作探索悬赏 id
  coins: 0,                 // 收集的星辰金币（可在杂货屋/锻坊兑换永久遗物护符与星光复苏瓶）
  relics: new Set(),        // 已解锁的永久观星遗物 id
  heartPieces: new Set(),   // 已收集的心之碎片 id（满 4 枚合成 +1 永久心之容器）
  fairyBottles: 0,          // 星光复苏瓶（0 或 1；非极限模式下致命伤自动复苏 +3 ❤）
  bushSlashCount: 0,        // 本次会话割草/破桶计数（悬赏判定用）
  current: 1,               // 玩家当前所在章节 id
  progress: buildAllProgress(),
  growth: createDefaultGrowth(),
  unlockedGear: new Set(),  // 已解锁的地牢专属道具（bow / boomerang / feather / boots）
  dungeonKeys: {},          // 地牢小钥匙计数（按地牢 key 记录）
  openedKeyDoors: new Set(),// 已用小钥匙开启的地牢锁门 id
  startTime: Date.now(),
};

export function resetState({ hardcore = false } = {}) {
  const hc = !!hardcore;
  G.hardcore = hc;
  G.maxHearts = hc ? 4 : 6;
  G.hearts = G.maxHearts;
  G.answered = new Set();
  G.qAnswered = new Set();
  G.runeRolls = {};
  G.mistakes = {};
  G.firstTrySolved = new Set();
  G.chapterStats = buildAllChapterStats();
  G.streak = 0;
  G.chestsOpened = new Set();
  G.unlockedCloaks = new Set(['classic']);
  G.activeCloak = 'classic';
  G.bounties = new Set();
  G.coins = 0;
  G.relics = new Set();
  G.heartPieces = new Set();
  G.fairyBottles = 0;
  G.bushSlashCount = 0;
  G.current = 1;
  G.progress = buildAllProgress();
  G.growth = createDefaultGrowth();
  G.unlockedGear = new Set();
  G.dungeonKeys = {};
  G.openedKeyDoors = new Set();
  G.startTime = Date.now();
}

/** 取某章进度（默认当前章） */
export function cp(id = G.current) {
  if (!G.progress[id]) G.progress[id] = freshChapterProgress(getChapter(id));
  return G.progress[id];
}

/** 当前章节的碎片进度（HUD / 各场景通用） */
export function chapterShards(id = G.current) {
  const p = cp(id);
  return { shards: p.shards, needed: p.shardsNeeded };
}

export function addShards(n = 1, id = G.current) {
  cp(id).shards += n;
  updateHud();
}

export function addCoins(n = 1) {
  G.coins = Math.max(0, (G.coins || 0) + (n | 0));
  updateHud();
}

/** 符文石答对收尾：槽位破解、题目记为已用、清掉抽题记录 */
export function markRuneSolved(slotId, questionId) {
  G.answered.add(slotId);
  G.qAnswered.add(questionId);
  delete G.runeRolls[slotId];
  updateHud();
}

export function damageHearts(n = 1) {
  G.hearts = Math.max(1, G.hearts - n); // 答题失误最多扣到 1，不会答死
  updateHud();
}

export function healHearts(n = 1) {
  G.hearts = Math.min(G.maxHearts, G.hearts + n);
  updateHud();
}

export function updateHud() {
  document.dispatchEvent(new CustomEvent('pyquest:hud'));
}

// ------------------------------------------------------------
// 传送门 / 封印门的解锁条件解析
// requires 形如 { ch: 1, flag: 'done' } → G.progress[1].done
// ------------------------------------------------------------
export function meetsRequires(req) {
  if (!req) return true;
  if (typeof req === 'function') return !!req(G);
  const p = cp(req.ch);
  return !!p[req.flag];
}

/** 玩家进度可推进到的最新章节（用于标题「继续冒险」落点） */
export function furthestChapter() {
  let n = 1;
  for (const ch of CHAPTERS) {
    if (cp(ch.id).done) n = Math.min(CHAPTERS.length, ch.id + 1);
  }
  // 若第一章都没通关，落在第一章
  return cp(1).done ? n : 1;
}
