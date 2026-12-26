import test from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import { saveGame, loadGame, clearSave, beginNewGame } from '../src/core/save.js';
import {
  computeChapterRank,
  recordQuizMiss,
  recordQuizSolve,
  finalizeChapterRank,
  buildCodexEntries,
  buildMistakeEntries,
  buildChapterReport,
  computeAchievements,
  pickDrillQuestion,
  formatProgressSummary,
  questionChapterId,
} from '../src/core/mastery.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import { CHAPTERS } from '../src/data/chapters.js';

globalThis.document = new EventTarget();
globalThis.window = new EventTarget();
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};

test('computeChapterRank awards S, A, and B grades by accuracy and damage taken', () => {
  assert.equal(computeChapterRank({ attempts: 6, firstTry: 6, damageTaken: 0 }), 'S');
  assert.equal(computeChapterRank({ attempts: 6, firstTry: 5, damageTaken: 2 }), 'A'); // 5/6 = 0.833 < 0.85
  assert.equal(computeChapterRank({ attempts: 7, firstTry: 6, damageTaken: 2 }), 'S'); // 6/7 = 0.857 >= 0.85
  assert.equal(computeChapterRank({ attempts: 6, firstTry: 6, damageTaken: 4 }), 'A'); // high damage lowers S -> A
  assert.equal(computeChapterRank({ attempts: 6, firstTry: 3, damageTaken: 1 }), 'B'); // 50% accuracy -> B
  assert.equal(computeChapterRank({ attempts: 6, firstTry: 6, damageTaken: 9 }), 'B'); // excessive damage -> B
});

test('questionChapterId maps questions from all 11 course weeks into the 7 consolidated chapters accurately', () => {
  assert.equal(questionChapterId('v1'), 1);
  assert.equal(questionChapterId('f1'), 2);
  assert.equal(questionChapterId('np1'), 3);
  assert.equal(questionChapterId('ap1'), 4);
  assert.equal(questionChapterId('sp1'), 4);
  assert.equal(questionChapterId('nm1'), 5);
  assert.equal(questionChapterId('sg1'), 5);
  assert.equal(questionChapterId('dm6'), 6);
  assert.equal(questionChapterId('st1'), 6);
  assert.equal(questionChapterId('vc1'), 7);
  assert.equal(questionChapterId('pj1'), 7);
});

test('mastery tracking records mistakes, first-try solves, practice clears, and best rank', () => {
  resetState();
  recordQuizMiss(G, 'v1', 1);
  recordQuizMiss(G, 'v1', 1);
  assert.equal(G.mistakes.v1, 2);

  // Solving after a miss does not count as firstTry
  recordQuizSolve(G, 'v1', 1, { hadMiss: true });
  assert.equal(G.chapterStats[1].attempts, 1);
  assert.equal(G.chapterStats[1].firstTry, 0);
  assert.equal(G.firstTrySolved.has('v1'), false);

  // Clean first-try solve increments firstTry and firstTrySolved
  recordQuizSolve(G, 'v2', 1, { hadMiss: false });
  assert.equal(G.chapterStats[1].attempts, 2);
  assert.equal(G.chapterStats[1].firstTry, 1);
  assert.equal(G.firstTrySolved.has('v2'), true);

  // Practice retry clears the mistake without mutating chapterStats
  recordQuizSolve(G, 'v1', 1, { hadMiss: false, practice: true });
  assert.equal(G.mistakes.v1, undefined);
  assert.equal(G.chapterStats[1].attempts, 2);

  // Finalize chapter rank keeps the better rank across replays
  G.chapterStats[2] = { attempts: 5, firstTry: 5, damageTaken: 0, bestRank: null };
  const r1 = finalizeChapterRank(G, 2);
  assert.equal(r1.rank, 'S');
  assert.equal(r1.bestRank, 'S');
  G.chapterStats[2].damageTaken = 10;
  const r2 = finalizeChapterRank(G, 2);
  assert.equal(r2.rank, 'B');
  assert.equal(r2.bestRank, 'S');
});

test('codex and mistake lists build cleanly and filter by chapter', () => {
  resetState();
  G.qAnswered.add('v1');
  G.qAnswered.add('np1');
  recordQuizMiss(G, 'v1', 1);
  recordQuizMiss(G, 'np1', 3);
  recordQuizMiss(G, 'np1', 3);

  const allCodex = buildCodexEntries(G, QUESTIONS, { chapterId: 0 });
  assert.equal(allCodex.length, 2);
  const ch3Codex = buildCodexEntries(G, QUESTIONS, { chapterId: 3 });
  assert.equal(ch3Codex.length, 1);
  assert.equal(ch3Codex[0].id, 'np1');

  const queryHit = buildCodexEntries(G, QUESTIONS, { query: 'np1' });
  assert.equal(queryHit.length, 1);
  assert.equal(queryHit[0].id, 'np1');
  assert.equal(buildCodexEntries(G, QUESTIONS, { query: 'no_such_keyword_xyz' }).length, 0);

  const drill = pickDrillQuestion(QUESTIONS, { chapterId: 6, rand: () => 0 });
  assert.ok(drill && drill.chapterId === 6 && drill.question);
  const drillNext = pickDrillQuestion(QUESTIONS, { chapterId: 6, excludeIds: [drill.id], rand: () => 0 });
  assert.ok(drillNext && drillNext.id !== drill.id);

  const mistakes = buildMistakeEntries(G, QUESTIONS);
  assert.equal(mistakes.length, 2);
  assert.equal(mistakes[0].id, 'np1');
  assert.equal(mistakes[0].missCount, 2);
});

test('save v2 persists additive mastery fields and stays backward-compatible with legacy v2 saves', () => {
  clearSave();
  beginNewGame();
  recordQuizMiss(G, 'v1', 1);
  recordQuizSolve(G, 'v2', 1, { hadMiss: false });
  G.chapterStats[1].damageTaken = 1;
  finalizeChapterRank(G, 1);
  assert.equal(saveGame(), true);

  const raw = JSON.parse(store.get('pyquest:save:v2'));
  assert.equal(raw.v, 2);
  assert.equal(raw.mistakes.v1, 1);
  assert.ok(raw.firstTrySolved.includes('v2'));
  assert.equal(raw.chapterStats[1].bestRank, 'S');

  resetState();
  assert.equal(loadGame(), true);
  assert.equal(G.mistakes.v1, 1);
  assert.equal(G.firstTrySolved.has('v2'), true);
  assert.equal(G.chapterStats[1].bestRank, 'S');

  // Legacy v2 save without mastery fields still loads cleanly
  store.set('pyquest:save:v2', JSON.stringify({ v: 2, current: 3, hearts: 6, progress: {} }));
  assert.equal(loadGame(), true);
  assert.deepEqual(G.mistakes, {});
  assert.equal(G.firstTrySolved.size, 0);

  // Corrupt mastery field is rejected without clobbering active state
  G.current = 5;
  store.set('pyquest:save:v2', JSON.stringify({ v: 2, current: 2, mistakes: ['bad'] }));
  assert.equal(loadGame(), false);
  assert.equal(G.current, 5);
  resetState();
});

test('formatProgressSummary produces readable bilingual classroom report', () => {
  resetState();
  G.progress[1].done = true;
  G.chapterStats[1].bestRank = 'S';
  G.qAnswered.add('v1');
  const zh = formatProgressSummary(G, CHAPTERS, 'zh');
  const en = formatProgressSummary(G, CHAPTERS, 'en');
  assert.match(zh, /1 \/ 7/);
  assert.match(zh, /Ch\.1: S/);
  assert.match(en, /1 \/ 7/);
  assert.match(en, /Ch\.1: S/);

  const rep = buildChapterReport(G, CHAPTERS, QUESTIONS);
  assert.equal(rep.doneCount, 1);
  assert.equal(rep.totalChapters, 7);
  assert.equal(rep.solvedUnique, 1);
  assert.equal(rep.rows.length, 7);
  assert.equal(rep.rows[0].bestRank, 'S');
  assert.equal(rep.rows[0].solvedInChapter, 1);

  const medals = computeAchievements(G);
  assert.equal(medals.length, 6);
  assert.equal(medals.find((m) => m.id === 'first_chapter').unlocked, true);
  assert.equal(medals.find((m) => m.id === 's_rank').unlocked, true);
  assert.equal(medals.find((m) => m.id === 'ucas_grad').unlocked, false);

  const unlocked = (id) => computeAchievements(G).find((m) => m.id === id).unlocked;
  assert.equal(unlocked('part1_clear'), false);
  G.progress[6].done = true;
  assert.equal(unlocked('part1_clear'), true);
  G.progress[7].done = true;
  assert.equal(unlocked('ucas_grad'), false, 'Skipping earlier chapters is not graduation');
  for (const { id } of CHAPTERS) G.progress[id].done = true;
  assert.equal(unlocked('ucas_grad'), true);

  // Streak awards bonus heal every 3 consecutive first-try solves
  resetState();
  assert.equal(recordQuizSolve(G, 'v1', 1, { hadMiss: false }).bonusHeal, false);
  assert.equal(recordQuizSolve(G, 'v2', 1, { hadMiss: false }).bonusHeal, false);
  const third = recordQuizSolve(G, 'v3', 1, { hadMiss: false });
  assert.equal(third.streak, 3);
  assert.equal(third.bonusHeal, true);
  recordQuizMiss(G, 'v4', 1);
  assert.equal(G.streak, 0);
});
