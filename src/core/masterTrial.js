// ============================================================
// Post-Game "Master Trial" Gauntlet Dungeon (Step 11)
// Pure domain module (zero Phaser / DOM dependency; Node unit-testable).
// - Combines ALL 4 Zelda dungeon items (Bow, Boomerang, Feather, Boots)
// - Pulls from the hardest P4A@UCAS quiz pool (tier >= 25: W8-W11 NFW/MCMC/Vibe/Capstone)
// - Persists independent Normal & ★ Hardcore Master Trial best time + medal in `pyquest:mastertrial`
// ============================================================
import { QUESTIONS } from '../data/quizBank.js';
import { formatRushTime } from './bossRush.js';

export const MASTER_TRIAL_KEY = 'pyquest:mastertrial';
export const MASTER_TRIAL_MIN_TIER = 25;

/** Collect all hardest-tier question IDs (tier >= 25: NFW, Bayesian MCMC, Vibe Coding, Capstone) */
export function getMasterTrialQuestionIds(questions = QUESTIONS, minTier = MASTER_TRIAL_MIN_TIER) {
  return Object.entries(questions || {})
    .filter(([, q]) => Number(q?.tier) >= minTier)
    .map(([id]) => id);
}

/** Pick a deterministic or seeded question from the Master Trial hardest pool */
export function pickMasterTrialQuestion(questions = QUESTIONS, { excludeIds = [], rng = Math.random } = {}) {
  const excl = new Set(excludeIds || []);
  const all = getMasterTrialQuestionIds(questions);
  const avail = all.filter((id) => !excl.has(id));
  const pool = avail.length ? avail : all;
  if (!pool.length) return null;
  const idx = Math.min(pool.length - 1, Math.floor((Number(rng()) || 0) * pool.length));
  const id = pool[idx];
  return { id, question: questions[id] };
}

/** Rank & medal for clearing the Master Trial dungeon */
export function computeMasterTrialRank(elapsedMs, damageTaken = 0) {
  const ms = Math.max(0, Number(elapsedMs) || 0);
  const dmg = Math.max(0, Number(damageTaken) || 0);
  if (ms <= 120000 && dmg <= 1) return 'S+';
  if (ms <= 180000 && dmg <= 3) return 'S';
  if (ms <= 260000) return 'A';
  return 'B';
}

const RANK_VAL = { B: 1, A: 2, S: 3, 'S+': 4 };

export function loadMasterTrialBest() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(MASTER_TRIAL_KEY) : null;
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const hasNorm = Number.isFinite(d.bestMs) && d.bestMs >= 0;
    const hasHc = Number.isFinite(d.hardcoreBestMs) && d.hardcoreBestMs >= 0;
    if (!hasNorm && !hasHc) return null;
    return {
      bestMs: hasNorm ? Math.floor(d.bestMs) : null,
      bestRank: hasNorm ? (RANK_VAL[d.bestRank] ? d.bestRank : 'B') : null,
      clears: hasNorm ? Math.max(1, Number(d.clears) || 1) : 0,
      hardcoreBestMs: hasHc ? Math.floor(d.hardcoreBestMs) : null,
      hardcoreBestRank: hasHc ? (RANK_VAL[d.hardcoreBestRank] ? d.hardcoreBestRank : 'B') : null,
      hardcoreClears: hasHc ? Math.max(1, Number(d.hardcoreClears) || 1) : 0,
    };
  } catch {
    return null;
  }
}

export function saveMasterTrialRecord({ elapsedMs, rank, hardcore = false }) {
  const ms = Math.max(0, Math.floor(Number(elapsedMs) || 0));
  const safeRank = RANK_VAL[rank] ? rank : computeMasterTrialRank(ms, 0);
  const prev = loadMasterTrialBest() || {
    bestMs: null, bestRank: null, clears: 0,
    hardcoreBestMs: null, hardcoreBestRank: null, hardcoreClears: 0,
  };
  const record = { ...prev };
  let isNewBest = false;
  if (hardcore) {
    isNewBest = prev.hardcoreBestMs == null || ms < prev.hardcoreBestMs;
    record.hardcoreBestMs = isNewBest ? ms : prev.hardcoreBestMs;
    record.hardcoreBestRank = !prev.hardcoreBestRank
      ? safeRank
      : (RANK_VAL[safeRank] > RANK_VAL[prev.hardcoreBestRank] ? safeRank : prev.hardcoreBestRank);
    record.hardcoreClears = (prev.hardcoreClears || 0) + 1;
  } else {
    isNewBest = prev.bestMs == null || ms < prev.bestMs;
    record.bestMs = isNewBest ? ms : prev.bestMs;
    record.bestRank = !prev.bestRank
      ? safeRank
      : (RANK_VAL[safeRank] > RANK_VAL[prev.bestRank] ? safeRank : prev.bestRank);
    record.clears = (prev.clears || 0) + 1;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MASTER_TRIAL_KEY, JSON.stringify(record));
    }
  } catch { /* ignore quota */ }
  return { record, isNewBest, formattedTime: formatRushTime(ms) };
}
