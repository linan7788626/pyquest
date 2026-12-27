// ============================================================
// 存档系统：localStorage 持久化冒险进度（数据驱动多章结构）
// - v2：G.progress[章] 独立进度 + G.current 当前章节
// - v1 → v2 自动迁移：旧两章字段映射到 progress[1] / progress[2]
// - saveGame()：HUD 更新 / 关页 / 切后台时自动写档
// ============================================================
import { G, resetState } from './state.js';
import { CHAPTERS } from '../data/chapters.js';
import { VALID_CLOAK_IDS } from './treasures.js';
import { VALID_RELIC_IDS } from './relics.js';
import { VALID_HEART_PIECE_IDS } from './heartPieces.js';
import { validateGrowthPayload, normalizeGrowth, serializeGrowth } from './growth.js';
import { isValidUnlockedGear, syncDungeonGearFromProgress } from './dungeonGear.js';

const KEY = 'pyquest:save:v2';
const OLD_KEY = 'pyquest:save:v1';
let writable = false;
let suspended = false;
export function setSaveSuspended(flag) { suspended = !!flag; }
export function beginNewGame({ hardcore = false } = {}) {
  clearSave(); resetState({ hardcore }); writable = true; saveGame();
}
function notifyFailure() {
  document.dispatchEvent(new CustomEvent('pyquest:save-error'));
}


export function hasSave() {
  try { return !!localStorage.getItem(KEY) || !!localStorage.getItem(OLD_KEY); } catch { return false; }
}

function buildSavePayload() {
  return {
    v: 2,
    savedAt: Date.now(),
    startTime: G.startTime,
    hearts: G.hearts,
    maxHearts: G.maxHearts,
    hardcore: !!G.hardcore,
    current: G.current,
    answered: [...G.answered],
    qAnswered: [...G.qAnswered],
    runeRolls: { ...G.runeRolls },
    mistakes: { ...G.mistakes },
    firstTrySolved: [...G.firstTrySolved],
    chapterStats: JSON.parse(JSON.stringify(G.chapterStats)),
    chestsOpened: [...(G.chestsOpened || [])],
    unlockedCloaks: [...(G.unlockedCloaks || ['classic'])],
    activeCloak: G.activeCloak || 'classic',
    bounties: [...(G.bounties || [])],
    coins: G.coins || 0,
    relics: [...(G.relics || [])],
    heartPieces: [...(G.heartPieces || [])],
    fairyBottles: G.fairyBottles || 0,
    unlockedGear: [...(G.unlockedGear || [])],
    growth: serializeGrowth(G.growth),
    progress: JSON.parse(JSON.stringify(G.progress)),
  };
}

export function saveGame() {
  if (!writable || suspended) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(buildSavePayload()));
    return true;
  } catch { notifyFailure(); return false; }
}

/** 导出当前进度为便携 JSON 备份（便于跨机房/宿舍电脑迁移） */
export function exportSaveJson() {
  return JSON.stringify(buildSavePayload(), null, 2);
}

function validateSaveData(d) {
  if (!d || ![1, 2].includes(d.v)) return false;
  if (d.answered != null && !Array.isArray(d.answered)) return false;
  if (d.qAnswered != null && !Array.isArray(d.qAnswered)) return false;
  if ([...(d.answered || []), ...(d.qAnswered || [])].some(id => typeof id !== 'string')) return false;
  if (d.runeRolls != null && (typeof d.runeRolls !== 'object' || Array.isArray(d.runeRolls))) return false;
  if (Object.values(d.runeRolls || {}).some(id => typeof id !== 'string')) return false;
  if (d.mistakes != null && (typeof d.mistakes !== 'object' || Array.isArray(d.mistakes))) return false;
  if (Object.values(d.mistakes || {}).some(n => !Number.isInteger(n) || n < 0)) return false;
  if (d.firstTrySolved != null && (!Array.isArray(d.firstTrySolved) || d.firstTrySolved.some(id => typeof id !== 'string'))) return false;
  if (d.chestsOpened != null && (!Array.isArray(d.chestsOpened) || d.chestsOpened.some(id => typeof id !== 'string'))) return false;
  if (d.unlockedCloaks != null && (!Array.isArray(d.unlockedCloaks) || d.unlockedCloaks.some(id => !VALID_CLOAK_IDS.includes(id)))) return false;
  if (d.activeCloak != null && !VALID_CLOAK_IDS.includes(d.activeCloak)) return false;
  if (d.hardcore != null && typeof d.hardcore !== 'boolean') return false;
  if (d.bounties != null && (!Array.isArray(d.bounties) || d.bounties.some(id => typeof id !== 'string'))) return false;
  if (d.coins != null && (!Number.isInteger(d.coins) || d.coins < 0)) return false;
  if (d.relics != null && (!Array.isArray(d.relics) || d.relics.some(id => !VALID_RELIC_IDS.includes(id)))) return false;
  if (d.heartPieces != null && (!Array.isArray(d.heartPieces) || d.heartPieces.some(id => !VALID_HEART_PIECE_IDS.includes(id)))) return false;
  if (d.fairyBottles != null && (!Number.isInteger(d.fairyBottles) || d.fairyBottles < 0 || d.fairyBottles > 1)) return false;
  if (!validateGrowthPayload(d.growth)) return false;
  if (!isValidUnlockedGear(d.unlockedGear)) return false;
  if (d.chapterStats != null && (typeof d.chapterStats !== 'object' || Array.isArray(d.chapterStats))) return false;
  for (const st of Object.values(d.chapterStats || {})) {
    if (!st || typeof st !== 'object' || Array.isArray(st)) return false;
    for (const k of ['attempts', 'firstTry', 'damageTaken']) {
      if (st[k] != null && (!Number.isInteger(st[k]) || st[k] < 0)) return false;
    }
    if (st.bestRank != null && !['S', 'A', 'B'].includes(st.bestRank)) return false;
  }
  for (const key of ['hearts','maxHearts','current','startTime','shards','ch2Shards']) {
    if (d[key] != null && (!Number.isFinite(d[key]) || d[key] < 0)) return false;
  }
  if (d.maxHearts != null && (d.maxHearts < 1 || d.maxHearts > 100)) return false;
  const fallbackMax = d.hardcore ? 4 : 6;
  if (d.hearts != null && d.hearts > (d.maxHearts ?? fallbackMax)) return false;
  if (d.current != null && !Number.isInteger(d.current)) return false;
  if (d.current != null && (d.current < 1 || d.current > Math.max(CHAPTERS.length, 11))) return false;
  if (d.progress != null && (typeof d.progress !== 'object' || Array.isArray(d.progress))) return false;
  for (const saved of Object.values(d.progress || {})) {
    if (!saved || typeof saved !== 'object' || (saved.shards != null && (!Number.isInteger(saved.shards) || saved.shards < 0))) return false;
    for (const flag of ['gateOpen','bossShielded','bossDefeated','done']) if (saved[flag] != null && typeof saved[flag] !== 'boolean') return false;
  }
  return true;
}

/** 纯存档结构校验（供助教批量评分台等只读工具复用，绝不触碰 localStorage 或全局 G） */
export function isValidSavePayload(d) {
  return validateSaveData(d);
}

/** 校验并导入便携 JSON 存档备份；非法数据绝不破坏当前进度或现有本地存档 */
export function importSaveJson(rawJson) {
  try {
    const d = JSON.parse(String(rawJson || ''));
    if (!validateSaveData(d) || d.v !== 2) return false;
    const prevRaw = localStorage.getItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(d));
    if (!loadGame()) {
      if (prevRaw != null) localStorage.setItem(KEY, prevRaw);
      else localStorage.removeItem(KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** 把 v1 存档迁移成 v2 结构（旧键删除） */
function migrateV1(d) {
  resetState();
  const p1 = G.progress[1], p2 = G.progress[2];
  p1.shards = d.shards ?? 0;
  p1.gateOpen = !!d.gateOpen;
  p1.bossShielded = d.bossShielded !== false;
  p1.bossDefeated = !!d.bossDefeated;
  p1.done = !!d.ch1Done;
  p2.shards = d.ch2Shards ?? 0;
  p2.gateOpen = !!d.ch2GateOpen;
  p2.bossShielded = d.boss2Shielded !== false;
  p2.done = !!d.ch2Done;
  p2.bossDefeated = p2.done;
  G.current = d.ch1Done && !d.ch2Done ? 2 : 1;
  G.answered = new Set(d.answered || []);
  G.qAnswered = new Set(d.qAnswered || []);
  G.runeRolls = d.runeRolls || {};
  G.startTime = d.startTime || Date.now();
  G.hearts = d.hearts ?? 6;
  G.maxHearts = d.maxHearts ?? 6;
  writable = true;
  if (saveGame()) { try { localStorage.removeItem(OLD_KEY); } catch { /* noop */ } }
}

/** 读取存档并应用到 G。成功返回 true，无档/版本不符返回 false */
export function loadGame() {
  writable = false;
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!validateSaveData(d)) return false;
    if (d.v === 1) { migrateV1(d); return true; }
    if (d.v !== 2) return false;

    // 先构造候选数据（提取+规范化全部完成，任何异常都在触碰 G 之前发生），
    // 再 resetState() 并串行应用——中途抛错时 G 不会停留在"半重置混旧值"状态。
    const hc = !!d.hardcore;
    const defaultHearts = hc ? 4 : 6;
    const candidate = {
      startTime: d.startTime || Date.now(),
      hardcore: hc,
      maxHearts: d.maxHearts ?? defaultHearts,
      hearts: d.hearts ?? (d.maxHearts ?? defaultHearts),
      current: d.current ?? 1,
      answered: new Set(d.answered || []),
      qAnswered: new Set(d.qAnswered || []),
      runeRolls: d.runeRolls || {},
      mistakes: { ...(d.mistakes || {}) },
      firstTrySolved: new Set(d.firstTrySolved || []),
      chestsOpened: new Set(d.chestsOpened || []),
      unlockedCloaks: new Set(['classic', ...(d.unlockedCloaks || [])]),
      activeCloak: d.activeCloak || 'classic',
      bounties: new Set(d.bounties || []),
      coins: d.coins ?? 0,
      relics: new Set((d.relics || []).filter((id) => VALID_RELIC_IDS.includes(id))),
      heartPieces: new Set((d.heartPieces || []).filter((id) => VALID_HEART_PIECE_IDS.includes(id))),
      fairyBottles: d.fairyBottles ?? 0,
      unlockedGear: new Set(Array.isArray(d.unlockedGear) ? d.unlockedGear : []),
      growth: d.growth ?? null,
      chapterStats: {},
      progress: {},
    };
    // 逐章提取候选进度（兼容旧 11 章存档：4|5->4, 6|7->5, 8|9->6, 10|11->7）
    const isLegacy11 = Boolean(
      (d.current > CHAPTERS.length)
      || (d.progress && (d.progress[8] || d.progress[9] || d.progress[10] || d.progress[11])),
    );
    if (isLegacy11) {
      const mappedCh = CHAPTERS.find((c) => Array.isArray(c.weeks) && c.weeks.includes(candidate.current));
      if (mappedCh) candidate.current = mappedCh.id;
    }
    for (const ch of CHAPTERS) {
      const legacyIds = isLegacy11 && Array.isArray(ch.weeks) ? ch.weeks : [ch.id];
      const saved = d.progress && (d.progress[ch.id] || legacyIds.map((lid) => d.progress[lid]).find(Boolean));
      if (saved) {
        const anyDone = legacyIds.some((lid) => d.progress?.[lid]?.done);
        candidate.progress[ch.id] = {
          shards: saved.shards ?? 0,
          shardsNeeded: ch.shardsNeeded,
          gateOpen: !!saved.gateOpen || anyDone,
          bossShielded: anyDone ? false : saved.bossShielded !== false,
          bossDefeated: !!saved.bossDefeated || anyDone,
          done: !!saved.done || anyDone,
          ...(ch.id === 1 && saved.bridgeBuilt === true ? { bridgeBuilt: true, lensFound: saved.lensFound === true } : {}),
        };
      }
      const savedStat = d.chapterStats && (d.chapterStats[ch.id] || legacyIds.map((lid) => d.chapterStats[lid]).find(Boolean));
      if (savedStat) {
        candidate.chapterStats[ch.id] = {
          attempts: savedStat.attempts ?? 0,
          firstTry: savedStat.firstTry ?? 0,
          damageTaken: savedStat.damageTaken ?? 0,
          bestRank: savedStat.bestRank ?? null,
        };
      }
    }
    resetState({ hardcore: candidate.hardcore });
    G.startTime = candidate.startTime;
    G.hardcore = candidate.hardcore;
    G.hearts = candidate.hearts;
    G.maxHearts = candidate.maxHearts;
    G.current = Math.min(Math.max(candidate.current, 1), CHAPTERS.length);
    G.answered = candidate.answered;
    G.qAnswered = candidate.qAnswered;
    G.runeRolls = candidate.runeRolls;
    G.mistakes = candidate.mistakes;
    G.firstTrySolved = candidate.firstTrySolved;
    G.chestsOpened = candidate.chestsOpened;
    G.unlockedCloaks = candidate.unlockedCloaks;
    G.activeCloak = candidate.unlockedCloaks.has(candidate.activeCloak) ? candidate.activeCloak : 'classic';
    G.bounties = candidate.bounties;
    G.coins = candidate.coins;
    G.relics = candidate.relics;
    G.heartPieces = candidate.heartPieces;
    G.fairyBottles = candidate.fairyBottles;
    for (const [id, p] of Object.entries(candidate.progress)) {
      Object.assign(G.progress[id], p);
    }
    for (const [id, st] of Object.entries(candidate.chapterStats)) {
      Object.assign(G.chapterStats[id], st);
    }
    G.growth = normalizeGrowth(candidate.growth, G.progress, G.current);
    G.unlockedGear = candidate.unlockedGear;
    syncDungeonGearFromProgress(G);
    writable = true;
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  writable = false;
  try { localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); } catch { /* noop */ }
}

/** 只读探测存档进度（不应用到 G）：返回玩家可推进到的最新章节号 */
export function saveChapter() {
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
    if (!raw) return 1;
    const d = JSON.parse(raw);
    if (d.v === 1) return d.ch1Done && !d.ch2Done ? 2 : 1;
    if (!d.progress) return 1;
    let n = 1;
    for (const ch of CHAPTERS) {
      if (d.progress[ch.id] && d.progress[ch.id].done) n = Math.min(CHAPTERS.length, ch.id + 1);
    }
    return d.progress[1] && d.progress[1].done ? n : 1;
  } catch {
    return 1;
  }
}

/** 绑定自动存档：任何 HUD 数据变化（碎片/爱心/开门等）都自动写档 */
export function initAutosave() {
  document.addEventListener('pyquest:hud', saveGame);
  // 关页/切后台时兜底保存
  window.addEventListener('beforeunload', saveGame);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGame();
  });
}
