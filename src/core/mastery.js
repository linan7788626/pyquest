// ============================================================
// Mastery & Classroom Learning Analytics (pure logic, save v2 additive)
// - Tracks per-question mistakes, first-try accuracy, chapter ranks (S/A/B)
// - Builds Concept Codex & Mistake Practice lists for the Spellbook (B)
// - Formats copy-pasteable bilingual classroom progress summaries
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { POOLS } from '../data/quizBank.js';

const RANK_WEIGHT = { S: 3, A: 2, B: 1 };

export function freshChapterStats() {
  return { attempts: 0, firstTry: 0, damageTaken: 0, bestRank: null };
}

export function buildAllChapterStats() {
  const stats = {};
  for (const ch of CHAPTERS) stats[ch.id] = freshChapterStats();
  return stats;
}

export function ensureChapterStats(G, chId) {
  if (!G.chapterStats) G.chapterStats = buildAllChapterStats();
  if (!G.chapterStats[chId]) G.chapterStats[chId] = freshChapterStats();
  return G.chapterStats[chId];
}

// Lazily built map: questionId -> chapterId (1..7) covering ALL 11 P4A@UCAS weekly pools
let _qChapterMap = null;
function buildQuestionChapterMap() {
  if (_qChapterMap) return _qChapterMap;
  const map = new Map();
  for (const ch of CHAPTERS) {
    const poolNames = new Set([...Object.values(ch.pools || {}), ...(ch.extraPools || [])]);
    for (const pName of poolNames) {
      for (const qid of (POOLS[pName] || [])) {
        if (!map.has(qid)) map.set(qid, ch.id);
      }
    }
  }
  _qChapterMap = map;
  return map;
}

export function questionChapterId(qid) {
  return buildQuestionChapterMap().get(qid) || 1;
}

export function computeChapterRank({ attempts = 0, firstTry = 0, damageTaken = 0 } = {}) {
  const acc = attempts > 0 ? firstTry / attempts : 1;
  if (acc >= 0.85 && damageTaken <= 2) return 'S';
  if (acc >= 0.65 && damageTaken <= 6) return 'A';
  return 'B';
}

export function betterRank(prev, next) {
  if (!prev) return next;
  if (!next) return prev;
  return (RANK_WEIGHT[next] || 0) > (RANK_WEIGHT[prev] || 0) ? next : prev;
}

export function recordQuizMiss(G, qid, chId = null) {
  if (!qid) return;
  if (!G.mistakes) G.mistakes = {};
  G.mistakes[qid] = (G.mistakes[qid] || 0) + 1;
  G.streak = 0;
  if (chId != null) ensureChapterStats(G, chId);
}

export function recordQuizSolve(G, qid, chId = null, { hadMiss = false, practice = false } = {}) {
  if (!qid) return { streak: G.streak || 0, bonusHeal: false };
  if (practice) {
    if (G.mistakes && G.mistakes[qid]) delete G.mistakes[qid];
    return { streak: G.streak || 0, bonusHeal: false };
  }
  const cid = chId || questionChapterId(qid);
  const st = ensureChapterStats(G, cid);
  st.attempts += 1;
  if (!hadMiss) {
    st.firstTry += 1;
    if (G.firstTrySolved) G.firstTrySolved.add(qid);
    G.streak = (G.streak || 0) + 1;
    return { streak: G.streak, bonusHeal: G.streak > 0 && G.streak % 3 === 0 };
  }
  G.streak = 0;
  return { streak: 0, bonusHeal: false };
}

export function finalizeChapterRank(G, chId) {
  const st = ensureChapterStats(G, chId);
  const rank = computeChapterRank(st);
  st.bestRank = betterRank(st.bestRank, rank);
  const accuracy = st.attempts > 0 ? st.firstTry / st.attempts : 1;
  return { rank, bestRank: st.bestRank, accuracy, damageTaken: st.damageTaken };
}

export function buildCodexEntries(G, QUESTIONS, { chapterId = 0, query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  const entries = [];
  for (const qid of (G.qAnswered || [])) {
    const q = QUESTIONS[qid];
    if (!q) continue;
    const chId = questionChapterId(qid);
    if (chapterId && chId !== chapterId) continue;
    if (needle) {
      const hay = `${qid} ${q.chapter || ''} ${q.prompt || ''} ${q.code || ''} ${q.explain || ''}`.toLowerCase();
      if (!hay.includes(needle)) continue;
    }
    entries.push({
      id: qid,
      chapterId: chId,
      question: q,
      firstTry: !!G.firstTrySolved?.has(qid),
      missCount: G.mistakes?.[qid] || 0,
    });
  }
  entries.sort((a, b) => a.chapterId - b.chapterId || a.id.localeCompare(b.id));
  return entries;
}

/** Pick a random exam-prep drill question from the 276-question bank */
export function pickDrillQuestion(QUESTIONS, { chapterId = 0, excludeIds = [], rand = Math.random } = {}) {
  const excluded = new Set(excludeIds);
  const all = [];
  for (const [qid, q] of Object.entries(QUESTIONS || {})) {
    if (!q) continue;
    const cid = questionChapterId(qid);
    if (chapterId && cid !== chapterId) continue;
    all.push({ id: qid, chapterId: cid, question: q });
  }
  if (!all.length) return null;
  const fresh = all.filter((e) => !excluded.has(e.id));
  const pool = fresh.length ? fresh : all;
  const idx = Math.floor(rand() * pool.length);
  return pool[Math.min(pool.length - 1, Math.max(0, idx))];
}

export function buildMistakeEntries(G, QUESTIONS) {
  const entries = [];
  for (const [qid, count] of Object.entries(G.mistakes || {})) {
    if (!count || count <= 0) continue;
    const q = QUESTIONS[qid];
    if (!q) continue;
    entries.push({
      id: qid,
      chapterId: questionChapterId(qid),
      question: q,
      missCount: count,
    });
  }
  entries.sort((a, b) => b.missCount - a.missCount || a.chapterId - b.chapterId || a.id.localeCompare(b.id));
  return entries;
}

export function formatProgressSummary(G, chapters = CHAPTERS, lang = 'zh') {
  const doneChapters = chapters.filter((c) => G.progress?.[c.id]?.done);
  const ranks = doneChapters
    .map((c) => `Ch.${c.id}: ${G.chapterStats?.[c.id]?.bestRank || '—'}`)
    .join(', ');
  let totalAttempts = 0;
  let totalFirst = 0;
  for (const st of Object.values(G.chapterStats || {})) {
    totalAttempts += st.attempts || 0;
    totalFirst += st.firstTry || 0;
  }
  const accPct = totalAttempts > 0 ? Math.round((totalFirst / totalAttempts) * 100) : 100;
  const elapsedSec = Math.max(0, Math.round((Date.now() - (G.startTime || Date.now())) / 1000));
  const mm = Math.floor(elapsedSec / 60);
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const mistakeCount = Object.values(G.mistakes || {}).filter((n) => n > 0).length;
  const solvedCount = G.qAnswered ? G.qAnswered.size : 0;

  if (lang === 'en') {
    return [
      `PyQuest (P4A@UCAS) Progress Summary`,
      `Chapters Cleared: ${doneChapters.length} / ${chapters.length}`,
      `Chapter Ranks: ${ranks || 'None yet'}`,
      `Unique Puzzles Mastered: ${solvedCount} | First-Try Accuracy: ${accPct}% | Mistakes to Review: ${mistakeCount}`,
      `Time Spent: ${mm}:${ss}`,
    ].join('\n');
  }
  return [
    `PyQuest（P4A@UCAS）学习进度摘要`,
    `通关章节：${doneChapters.length} / ${chapters.length}`,
    `章节评级：${ranks || '暂无'}`,
    `已掌握题目：${solvedCount} 题 ｜ 首次答对率：${accPct}% ｜ 待复习错题：${mistakeCount} 题`,
    `冒险用时：${mm}:${ss}`,
  ].join('\n');
}

/** Build the campaign study report for the Spellbook dashboard. */
export function buildChapterReport(G, chapters = CHAPTERS, QUESTIONS = {}) {
  const totalQuestions = Object.keys(QUESTIONS).length;
  const solvedUnique = G.qAnswered ? G.qAnswered.size : 0;
  let totalAttempts = 0;
  let totalFirst = 0;
  for (const st of Object.values(G.chapterStats || {})) {
    totalAttempts += st.attempts || 0;
    totalFirst += st.firstTry || 0;
  }
  const accuracyPct = totalAttempts > 0 ? Math.round((totalFirst / totalAttempts) * 100) : 100;
  const mistakeCount = Object.values(G.mistakes || {}).filter((n) => n > 0).length;

  const byChapterTotal = {};
  const byChapterSolved = {};
  for (const qid of Object.keys(QUESTIONS)) {
    const cid = questionChapterId(qid);
    byChapterTotal[cid] = (byChapterTotal[cid] || 0) + 1;
    if (G.qAnswered?.has(qid)) byChapterSolved[cid] = (byChapterSolved[cid] || 0) + 1;
  }

  const rows = chapters.map((ch) => {
    const p = G.progress?.[ch.id] || {};
    const st = G.chapterStats?.[ch.id] || {};
    return {
      id: ch.id,
      week: ch.week,
      title: ch.title,
      done: !!p.done,
      shards: p.shards || 0,
      shardsNeeded: p.shardsNeeded || ch.shardsNeeded,
      bestRank: st.bestRank || null,
      solvedInChapter: byChapterSolved[ch.id] || 0,
      totalInChapter: byChapterTotal[ch.id] || 0,
    };
  });

  const doneCount = rows.filter((r) => r.done).length;
  return {
    doneCount,
    totalChapters: chapters.length,
    solvedUnique,
    totalQuestions,
    accuracyPct,
    mistakeCount,
    rows,
  };
}

/** Derived milestone medals for Spellbook Study Report (zero extra save keys) */
export function computeAchievements(G) {
  const prog = G.progress || {};
  const stats = Object.values(G.chapterStats || {});
  const solved = G.qAnswered ? G.qAnswered.size : 0;
  const firstTry = G.firstTrySolved ? G.firstTrySolved.size : 0;
  return [
    {
      id: 'first_chapter', icon: '🗡️',
      nameZh: '初出茅庐', nameEn: 'First Trial',
      descZh: '击败第一章 BOSS', descEn: 'Clear Chapter 1',
      unlocked: !!prog[1]?.done,
    },
    {
      id: 'combo_scholar', icon: '🔥',
      nameZh: '一发入魂', nameEn: 'Sharp Mind',
      descZh: '累计 5 题首次即答对', descEn: '5 first-try solves',
      unlocked: firstTry >= 5,
    },
    {
      id: 'spell_collector', icon: '📚',
      nameZh: '符文收藏家', nameEn: 'Spell Collector',
      descZh: '掌握 20 道不同题目', descEn: 'Master 20 unique puzzles',
      unlocked: solved >= 20,
    },
    {
      id: 's_rank', icon: '🌟',
      nameZh: '完美 S 评级', nameEn: 'S-Rank Virtuoso',
      descZh: '任意章节获得 S 级评价', descEn: 'Earn an S rank in any chapter',
      unlocked: stats.some((s) => s.bestRank === 'S'),
    },
    {
      id: 'part1_clear', icon: '🌌',
      nameZh: '暗物质观测者', nameEn: 'Part I Champion',
      descZh: '通关第六章 · 深空晕环', descEn: 'Clear Chapter 6 (Dark Matter Halo)',
      unlocked: !!prog[6]?.done,
    },
    {
      id: 'ucas_grad', icon: '🎓',
      nameZh: 'P4A 毕业勇者', nameEn: 'UCAS Astronomer',
      descZh: '通关全部七章课程', descEn: 'Clear all seven chapters',
      unlocked: CHAPTERS.every(({ id }) => prog[id]?.done),
    },
  ];
}
