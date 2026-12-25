// ============================================================
// 10-Question Graded Final Mock Exam Engine (Pass 70 / M90)
// Pure domain module (zero Phaser / DOM dependency; Node unit-testable).
// Persists personal best in independent localStorage key `pyquest:mockexam:v1`.
// ============================================================
import { questionChapterId } from './mastery.js';

export const MOCK_EXAM_DEFAULT_LEN = 10;
export const MOCK_EXAM_STORAGE_KEY = 'pyquest:mockexam:v1';

function shuffleCopy(arr, rng = Math.random) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** Compute letter grade (S+ / S / A / B / C) from first-try correct count. */
export function computeMockExamGrade(correctCount, total) {
  const n = Math.max(1, Number(total) || 1);
  const c = Math.max(0, Math.min(n, Number(correctCount) || 0));
  const pct = Math.round((c / n) * 100);
  if (pct === 100) return 'S+';
  if (pct >= 90) return 'S';
  if (pct >= 80) return 'A';
  if (pct >= 60) return 'B';
  return 'C';
}

/**
 * Build a balanced, duplicate-free 10-question mock exam deck.
 * - chapterId === 0: stratified across all 11 P4A@UCAS chapters (mistakes -> unseen -> review)
 * - chapterId >= 1: scoped strictly to that chapter
 */
export function buildMockExamDeck(
  questions = {},
  state = {},
  { chapterId = 0, count = MOCK_EXAM_DEFAULT_LEN, rng = Math.random } = {},
) {
  const targetCount = Math.max(1, Number(count) || MOCK_EXAM_DEFAULT_LEN);
  const mistakes = state?.mistakes || {};
  const solved = state?.qAnswered instanceof Set
    ? state.qAnswered
    : new Set(Array.isArray(state?.qAnswered) ? state.qAnswered : []);

  const candidates = [];
  for (const [id, question] of Object.entries(questions || {})) {
    if (!question) continue;
    const chId = questionChapterId(id, questions);
    if (chapterId && chId !== chapterId) continue;
    const bucket = (Number(mistakes[id]) > 0) ? 0 : (!solved.has(id) ? 1 : 2);
    candidates.push({ id, chapterId: chId, question, bucket });
  }
  if (!candidates.length) return [];

  // Single-chapter mock quiz: prioritize mistakes -> unseen -> review, shuffled within bucket
  if (chapterId) {
    const b0 = shuffleCopy(candidates.filter((c) => c.bucket === 0), rng);
    const b1 = shuffleCopy(candidates.filter((c) => c.bucket === 1), rng);
    const b2 = shuffleCopy(candidates.filter((c) => c.bucket === 2), rng);
    return [...b0, ...b1, ...b2]
      .slice(0, targetCount)
      .map(({ id, chapterId: cid, question }) => ({ id, chapterId: cid, question }));
  }

  // Full 11-chapter mock exam: stratify 1 question per chapter first for broad syllabus coverage
  const byCh = new Map();
  for (const item of candidates) {
    if (!byCh.has(item.chapterId)) byCh.set(item.chapterId, { 0: [], 1: [], 2: [] });
    byCh.get(item.chapterId)[item.bucket].push(item);
  }
  const perChQueue = new Map();
  for (const [cid, buckets] of byCh.entries()) {
    perChQueue.set(cid, [
      ...shuffleCopy(buckets[0], rng),
      ...shuffleCopy(buckets[1], rng),
      ...shuffleCopy(buckets[2], rng),
    ]);
  }

  // Prioritize chapters with active mistakes first, then shuffle remaining chapters
  const chIds = [...perChQueue.keys()];
  const chWithMistakes = shuffleCopy(chIds.filter((cid) => byCh.get(cid)[0].length > 0), rng);
  const chOthers = shuffleCopy(chIds.filter((cid) => byCh.get(cid)[0].length === 0), rng);
  const chOrder = [...chWithMistakes, ...chOthers];

  const picked = [];
  const used = new Set();
  let progressed = true;
  while (picked.length < targetCount && progressed) {
    progressed = false;
    for (const cid of chOrder) {
      if (picked.length >= targetCount) break;
      const q = perChQueue.get(cid);
      while (q && q.length) {
        const next = q.shift();
        if (!used.has(next.id)) {
          used.add(next.id);
          picked.push({ id: next.id, chapterId: next.chapterId, question: next.question });
          progressed = true;
          break;
        }
      }
    }
  }
  return picked;
}

/**
 * Stateful pure controller for stepping through a Mock Exam deck.
 */
export function createMockExamSession(deck = [], { chapterId = 0, startedAt = Date.now() } = {}) {
  const items = Array.isArray(deck) ? [...deck] : [];
  let index = 0;
  const results = [];

  return {
    get total() { return items.length; },
    get index() { return index; },
    current() {
      if (index < 0 || index >= items.length) return null;
      return { index, number: index + 1, total: items.length, item: items[index] };
    },
    recordResult({ firstTryCorrect = true } = {}) {
      if (index >= items.length) return false;
      const cur = items[index];
      results.push({
        qid: cur.id,
        chapterId: cur.chapterId,
        firstTryCorrect: Boolean(firstTryCorrect),
      });
      index += 1;
      return true;
    },
    isFinished() {
      return index >= items.length;
    },
    summarize(nowMs = Date.now()) {
      const total = items.length;
      const correctCount = results.filter((r) => r.firstTryCorrect).length;
      const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const grade = computeMockExamGrade(correctCount, total);
      const elapsedMs = Math.max(0, Math.round(Number(nowMs) - Number(startedAt)));
      const missedQids = results.filter((r) => !r.firstTryCorrect).map((r) => r.qid);
      return {
        chapterId: Number(chapterId) || 0,
        correctCount,
        total,
        scorePct,
        grade,
        elapsedMs,
        missedQids,
      };
    },
  };
}

/** Format milliseconds into MM:SS for Mock Exam scorecard display. */
export function formatExamDuration(ms = 0) {
  const sec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function loadMockExamBest(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(MOCK_EXAM_STORAGE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    return {
      bestPct: Number.isFinite(d.bestPct) ? d.bestPct : 0,
      bestGrade: typeof d.bestGrade === 'string' ? d.bestGrade : 'C',
      bestElapsedMs: Number.isFinite(d.bestElapsedMs) ? d.bestElapsedMs : null,
      attempts: Number.isInteger(d.attempts) ? d.attempts : 0,
    };
  } catch {
    return null;
  }
}

export function saveMockExamRecord(
  summary,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
) {
  if (!summary || !summary.total) return null;
  const prev = loadMockExamBest(storage);
  const betterPct = !prev || summary.scorePct > prev.bestPct;
  const samePctFaster = prev && summary.scorePct === prev.bestPct
    && (prev.bestElapsedMs == null || summary.elapsedMs < prev.bestElapsedMs);
  const next = {
    bestPct: betterPct ? summary.scorePct : prev.bestPct,
    bestGrade: betterPct ? summary.grade : prev.bestGrade,
    bestElapsedMs: (betterPct || samePctFaster) ? summary.elapsedMs : prev.bestElapsedMs,
    attempts: (prev?.attempts || 0) + 1,
  };
  try {
    storage?.setItem?.(MOCK_EXAM_STORAGE_KEY, JSON.stringify(next));
  } catch { /* ignore storage errors */ }
  return next;
}
