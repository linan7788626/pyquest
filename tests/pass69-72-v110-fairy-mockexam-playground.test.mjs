import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import {
  FAIRY_BOTTLE_COST,
  MAX_FAIRY_BOTTLES,
  FAIRY_REVIVE_HEARTS,
  STARFORGED_TEMPER_COST,
  STARFORGED_TEMPER_MS,
  canPurchaseFairyBottle,
  purchaseFairyBottle,
  tryConsumeFairyRevival,
  purchaseStarforgedTemper,
} from '../src/core/fairyBottle.js';
import {
  MOCK_EXAM_DEFAULT_LEN,
  MOCK_EXAM_STORAGE_KEY,
  computeMockExamGrade,
  buildMockExamDeck,
  createMockExamSession,
  formatExamDuration,
  loadMockExamBest,
  saveMockExamRecord,
} from '../src/core/mockExam.js';
import {
  PYTHON_PLAYGROUND_TEMPLATES,
  detectPlaygroundPackages,
  getPlaygroundTemplate,
} from '../src/core/pythonPlayground.js';
import { isValidSavePayload } from '../src/core/save.js';
import { VALID_RELIC_IDS } from '../src/core/relics.js';
import { PYQUEST_VERSION } from '../src/core/betaDiagnostics.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import { buildTownDialogueChoices } from '../src/core/dialogueChoices.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

describe('Pass 69 (M89) — Starlight Fairy Bottle & Starforged Temper economy', () => {
  it('enforces cost, 1-bottle cap, and ★ Hardcore seal on Fairy Bottle purchase', () => {
    const poor = { coins: 12, fairyBottles: 0, hardcore: false };
    assert.deepEqual(canPurchaseFairyBottle(poor), { canBuy: false, reason: 'insufficient' });
    assert.equal(purchaseFairyBottle(poor).ok, false);

    const rich = { coins: 25, fairyBottles: 0, hardcore: false };
    const buy1 = purchaseFairyBottle(rich);
    assert.equal(buy1.ok, true);
    assert.equal(buy1.iconKey, 'sf_item_potion_blue');
    assert.equal(rich.coins, 25 - FAIRY_BOTTLE_COST);
    assert.equal(rich.fairyBottles, MAX_FAIRY_BOTTLES);

    rich.coins = 50;
    assert.deepEqual(canPurchaseFairyBottle(rich), { canBuy: false, reason: 'full' });

    const hc = { coins: 99, fairyBottles: 0, hardcore: true };
    assert.deepEqual(canPurchaseFairyBottle(hc), { canBuy: false, reason: 'hardcore_sealed' });
    assert.equal(purchaseFairyBottle(hc).ok, false);
  });

  it('auto-revives hero from 0 hearts to 3 hearts once, never revives with 0 bottles or in Hardcore', () => {
    const hero = { hearts: 0, maxHearts: 6, fairyBottles: 1, hardcore: false };
    const rev = tryConsumeFairyRevival(hero);
    assert.deepEqual(rev, { revived: true, restoredHearts: FAIRY_REVIVE_HEARTS });
    assert.equal(hero.hearts, 3);
    assert.equal(hero.fairyBottles, 0);

    hero.hearts = 0;
    assert.deepEqual(tryConsumeFairyRevival(hero), { revived: false, restoredHearts: 0 });
    assert.equal(hero.hearts, 0);

    const hcHero = { hearts: 0, maxHearts: 4, fairyBottles: 1, hardcore: true };
    assert.deepEqual(tryConsumeFairyRevival(hcHero), { revived: false, restoredHearts: 0 });
    assert.equal(hcHero.fairyBottles, 1);
  });

  it('supports Starforged Blade Temper at Blacksmith Doran and exposes shop/smithy dialogue actions', () => {
    const s = { coins: 15 };
    const ok = purchaseStarforgedTemper(s);
    assert.deepEqual(ok, { ok: true, reason: 'tempered', durationMs: STARFORGED_TEMPER_MS });
    assert.equal(s.coins, 15 - STARFORGED_TEMPER_COST);
    assert.equal(purchaseStarforgedTemper(s).ok, false);

    const shopChoices = buildTownDialogueChoices('shopkeeper_boli', 'en', { coins: 30, fairyBottles: 0 });
    assert.ok(shopChoices.some((c) => c.effect === 'buy_fairy_bottle'));
    const smithChoices = buildTownDialogueChoices('blacksmith_doran', 'en', { coins: 30 });
    assert.ok(smithChoices.some((c) => c.effect === 'buy_star_temper'));
  });

  it('keeps VALID_RELIC_IDS.length === 2 and validates optional fairyBottles in Save v2', () => {
    assert.equal(VALID_RELIC_IDS.length, 2);
    assert.equal(isValidSavePayload({ v: 2 }), true);
    assert.equal(isValidSavePayload({ v: 2, fairyBottles: 0 }), true);
    assert.equal(isValidSavePayload({ v: 2, fairyBottles: 1 }), true);
    assert.equal(isValidSavePayload({ v: 2, fairyBottles: 2 }), false);
    assert.equal(isValidSavePayload({ v: 2, fairyBottles: -1 }), false);
  });
});

describe('Pass 70 (M90) — 10-Question Graded Final Mock Exam', () => {
  it('builds a duplicate-free 10-question deck prioritizing mistakes across chapters', () => {
    const qIds = Object.keys(QUESTIONS);
    const mistakeId = qIds[0];
    const deck = buildMockExamDeck(QUESTIONS, { mistakes: { [mistakeId]: 2 }, qAnswered: new Set() }, {
      chapterId: 0,
      count: MOCK_EXAM_DEFAULT_LEN,
      rng: () => 0.25,
    });
    assert.equal(deck.length, 10);
    const uniqueIds = new Set(deck.map((d) => d.id));
    assert.equal(uniqueIds.size, 10);
    assert.ok(uniqueIds.has(mistakeId), 'mistake question must be prioritized');
    const coveredChapters = new Set(deck.map((d) => d.chapterId));
    assert.ok(coveredChapters.size >= 7, `expected full 7-chapter coverage, got ${coveredChapters.size}`);

    const ch3Deck = buildMockExamDeck(QUESTIONS, {}, { chapterId: 3, count: 10, rng: () => 0.5 });
    assert.ok(ch3Deck.length > 0 && ch3Deck.every((d) => d.chapterId === 3));
  });

  it('computes grades, tracks session summary, and persists personal best', () => {
    assert.equal(computeMockExamGrade(10, 10), 'S+');
    assert.equal(computeMockExamGrade(9, 10), 'S');
    assert.equal(computeMockExamGrade(8, 10), 'A');
    assert.equal(computeMockExamGrade(6, 10), 'B');
    assert.equal(computeMockExamGrade(5, 10), 'C');
    assert.equal(formatExamDuration(65_000), '1:05');

    const deck = buildMockExamDeck(QUESTIONS, {}, { count: 4, rng: () => 0.1 });
    const session = createMockExamSession(deck, { chapterId: 0, startedAt: 1000 });
    assert.equal(session.current().number, 1);
    session.recordResult({ firstTryCorrect: true });
    session.recordResult({ firstTryCorrect: false });
    session.recordResult({ firstTryCorrect: true });
    session.recordResult({ firstTryCorrect: true });
    assert.equal(session.isFinished(), true);

    const summary = session.summarize(46_000);
    assert.equal(summary.correctCount, 3);
    assert.equal(summary.total, 4);
    assert.equal(summary.scorePct, 75);
    assert.equal(summary.grade, 'B');
    assert.equal(summary.elapsedMs, 45_000);
    assert.equal(summary.missedQids.length, 1);

    const store = makeMemoryStorage();
    assert.equal(loadMockExamBest(store), null);
    const saved1 = saveMockExamRecord(summary, store);
    assert.equal(saved1.bestPct, 75);
    assert.equal(saved1.attempts, 1);
    assert.ok(store.getItem(MOCK_EXAM_STORAGE_KEY));

    const saved2 = saveMockExamRecord({ ...summary, scorePct: 100, grade: 'S+', elapsedMs: 30_000 }, store);
    assert.equal(saved2.bestPct, 100);
    assert.equal(saved2.bestGrade, 'S+');
    assert.equal(saved2.attempts, 2);
  });
});

describe('Pass 71 (M91) — Free-Form Python & NumPy Astronomy Playground', () => {
  it('provides 4 astronomy templates with accurate package detection and runnable starter code', () => {
    assert.equal(PYTHON_PLAYGROUND_TEMPLATES.length, 4);
    const basics = getPlaygroundTemplate('astro_basics');
    const snr = getPlaygroundTemplate('numpy_snr');
    assert.deepEqual(detectPlaygroundPackages(basics.code), []);
    assert.deepEqual(detectPlaygroundPackages(snr.code), ['numpy']);
    assert.equal(getPlaygroundTemplate('unknown_id').id, 'astro_basics');

    const stdout = execFileSync('python3', ['-c', basics.code], { encoding: 'utf8' });
    assert.match(stdout, /Sirius/);
    assert.match(stdout, /Vega/);
    assert.match(stdout, /Polaris/);
  });
});

describe('Pass 72 (M92) — release metadata hygiene & structural budgets', () => {
  it('keeps release metadata and the service worker cache in sync with package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    assert.equal(lock.version, pkg.version);
    assert.equal(lock.packages[''].version, pkg.version);
    assert.equal(PYQUEST_VERSION, pkg.version);
    assert.ok(html.includes(`v${pkg.version} 版本说明`));
    assert.equal(sw.match(/const CACHE_NAME\s*=\s*['"]([^'"]+)['"]/)?.[1], `pyquest-cache-v${pkg.version}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'public/og-banner.png')));
  });

  it('keeps WorldScene.js < 1,280 lines and public/anim/ < 12.00 MB', () => {
    const wsLines = fs.readFileSync(path.join(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
    assert.ok(wsLines < 1280, `WorldScene.js exceeded budget: ${wsLines} lines`);

    const animDir = path.join(ROOT, 'public/anim');
    let totalBytes = 0;
    for (const f of fs.readdirSync(animDir)) {
      const st = fs.statSync(path.join(animDir, f));
      if (st.isFile()) totalBytes += st.size;
    }
    assert.ok(totalBytes < 12 * 1024 * 1024, `public/anim exceeded 12 MB: ${(totalBytes / 1048576).toFixed(3)} MB`);
  });
});
