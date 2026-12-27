import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { resolveTouchButtonIcons } from '../src/core/touchControls.js';
import {
  isCampaignGraduated,
  buildGraduationFinaleSummary,
  buildExamReadinessPlan,
  resolveTownNpcDialogueLines,
} from '../src/core/graduationFinale.js';
import { computeCheckCode, buildCertificateData } from '../src/core/certificate.js';
import { PYQUEST_VERSION } from '../src/core/betaDiagnostics.js';
import { summarizeSavedSlot } from '../src/ui/modal.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import { TOWN_DIALOGUES } from '../src/data/cottageInteriors.js';

const ROOT = resolve('.');

function makeProgress(doneCount = 0) {
  const progress = {};
  for (const ch of CHAPTERS) {
    progress[ch.id] = {
      shards: ch.id <= doneCount ? ch.shardsNeeded : 0,
      shardsNeeded: ch.shardsNeeded,
      gateOpen: ch.id <= doneCount,
      bossShielded: ch.id > doneCount,
      bossDefeated: ch.id <= doneCount,
      done: ch.id <= doneCount,
    };
  }
  return progress;
}

// ---------- Pass 65 (M85): Painted Koholint Touch Virtual Gamepad & Minimap Docking ----------
test('Pass 65: resolveTouchButtonIcons maps all 8 touch actions to existing painted assets across gear tiers', () => {
  const t1 = resolveTouchButtonIcons({ swordTier: 1, shieldTier: 1, staffIcon: 'sf_item_staff_blue.webp' });
  assert.equal(t1.attack, 'anim/sf_ui_icon_sword.png');
  assert.equal(t1.shield, 'anim/sf_ui_icon_shield.png');
  assert.equal(t1.interact, 'anim/sf_ui_keycap_e.webp');
  assert.equal(t1.jump, 'anim/sf_item_rocs_feather.webp');
  assert.equal(t1.dash, 'anim/sf_item_pegasus_boots.webp');
  assert.equal(t1.bow, 'anim/sf_ui_icon_bow.png');
  assert.equal(t1.boomerang, 'anim/sf_ui_icon_boomerang.png');
  assert.equal(t1.skill, 'anim/sf_item_staff_blue.webp');

  const t3 = resolveTouchButtonIcons({ swordTier: 3, shieldTier: 2, staffIcon: 'sf_item_staff_gold.webp' });
  assert.equal(t3.attack, 'anim/sf_ui_icon_sword_3.png');
  assert.equal(t3.shield, 'anim/sf_ui_icon_shield_2.png');
  assert.equal(t3.skill, 'anim/sf_item_staff_gold.webp');

  for (const rel of [...Object.values(t1), ...Object.values(t3)]) {
    const file = join(ROOT, 'public', rel);
    assert.ok(statSync(file).size > 200, `Missing touch icon asset: ${file}`);
  }

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const css = readFileSync(join(ROOT, 'src/styles/main.css'), 'utf8');
  assert.ok(css.includes('body.touch-active #minimap-wrap'), 'src/styles/main.css missing zero-overlap mobile minimap docking CSS');
  assert.ok(html.includes('class="tc-icon"'), 'index.html touch buttons should render painted .tc-icon images');
});

// ---------- Pass 66 (M86): Campaign Grand Graduation Finale & Checksum Invariance ----------
test('Pass 66: isCampaignGraduated & buildGraduationFinaleSummary summarize 7-chapter graduation accurately', () => {
  const mid = { progress: makeProgress(4), chapterStats: { 1: { bestRank: 'S' } } };
  assert.equal(isCampaignGraduated(mid), false);

  const chapterStats = {};
  for (const ch of CHAPTERS) chapterStats[ch.id] = { bestRank: 'S' };
  const gradState = {
    progress: makeProgress(CHAPTERS.length),
    chapterStats,
    chestsOpened: new Set(['c2_chest', 'c4_chest', 'c6_chest', 'c8_chest', 'c10_chest']),
    heartPieces: new Set(['hp_c3', 'hp_c5', 'hp_c7', 'hp_c9']),
    relics: new Set(['solar_crest', 'lunar_astrolabe']),
    bounties: new Set(),
    hardcore: true,
  };
  assert.equal(isCampaignGraduated(gradState), true);
  const sumZh = buildGraduationFinaleSummary(gradState, { bestMs: 165000, bestRank: 'S+' }, 'zh');
  assert.equal(sumZh.graduated, true);
  assert.equal(sumZh.sRankCount, CHAPTERS.length);
  assert.equal(sumZh.allSRank, true);
  assert.equal(sumZh.bossRushCleared, true);
  assert.ok(sumZh.bannerText.includes('7 连殿堂已通关') && sumZh.bannerText.includes(`${CHAPTERS.length}/${CHAPTERS.length}`));

  const sumEn = buildGraduationFinaleSummary(gradState, null, 'en');
  assert.ok(sumEn.bannerText.includes('Koholint Explorer') && sumEn.bannerText.includes(`S-Rank ${CHAPTERS.length}/${CHAPTERS.length}`));
});

test('Pass 66: buildCertificateData adds islandPct ornament without altering deterministic P4A checkCode', () => {
  const state = {
    progress: makeProgress(5),
    answered: new Set(['v1', 'v2']),
    qAnswered: new Set(['v1', 'v2']),
    firstTrySolved: new Set(['v1', 'v2']),
    mistakes: {},
    chapterStats: { 1: { bestRank: 'S' } },
    startTime: Date.now() - 120000,
  };
  const certA = buildCertificateData(state, {
    studentName: 'Test Scholar',
    studentId: '20260001',
    chapters: CHAPTERS,
    questions: QUESTIONS,
    issuedDate: '2026-12-24',
    lang: 'en',
    islandPct: 25,
    bossRushLabel: '',
  });
  const certB = buildCertificateData(state, {
    studentName: 'Test Scholar',
    studentId: '20260001',
    chapters: CHAPTERS,
    questions: QUESTIONS,
    issuedDate: '2026-12-24',
    lang: 'en',
    islandPct: 100,
    bossRushLabel: 'S+ (02:10.0)',
  });
  assert.equal(certA.checkCode, certB.checkCode, 'Display-only islandPct/bossRushLabel must never change P4A checkCode');
  assert.equal(certA.checkCode, computeCheckCode(certA));
  assert.equal(certB.islandPct, 100);
});

// ---------- Pass 67 (M87): Smart Final-Exam Study Planner & Homecoming Salutes ----------
test('Pass 67: buildExamReadinessPlan prioritizes chapters with mistakes and recommends concrete drill qid', () => {
  const sampleCh3Qid = Object.keys(QUESTIONS).find((id) => id.startsWith('np'));
  assert.ok(sampleCh3Qid, 'Expected a Ch. 3 NumPy question id');
  const state = {
    progress: makeProgress(4),
    qAnswered: new Set(['v1', 'v2', 'v3']),
    firstTrySolved: new Set(['v1', 'v2', 'v3']),
    mistakes: { [sampleCh3Qid]: 2 },
    chapterStats: { 1: { bestRank: 'S' }, 2: { bestRank: 'A' }, 3: { bestRank: 'B' }, 4: { bestRank: 'S' } },
  };
  const plan = buildExamReadinessPlan(state, CHAPTERS, QUESTIONS, 'zh');
  assert.equal(plan.allMastered, false);
  assert.equal(plan.primaryChapterId, 3, 'Chapter with active mistakes should rank #1 in study plan');
  assert.equal(plan.recommendedQid, sampleCh3Qid);
  assert.ok(plan.focusChapters.length >= 1 && plan.focusChapters.length <= 3);
  assert.ok(plan.focusChapters[0].reason.includes('错题'));
  assert.ok(plan.readinessPct >= 0 && plan.readinessPct <= 100);

  // Fully mastered 11-week bank -> allMastered = true
  const allStats = {};
  for (const ch of CHAPTERS) allStats[ch.id] = { bestRank: 'S' };
  const allSolved = new Set(Object.keys(QUESTIONS));
  const masterPlan = buildExamReadinessPlan({
    progress: makeProgress(CHAPTERS.length),
    qAnswered: allSolved,
    firstTrySolved: allSolved,
    mistakes: {},
    chapterStats: allStats,
  }, CHAPTERS, QUESTIONS, 'en');
  assert.equal(masterPlan.allMastered, true);
  assert.equal(masterPlan.readinessPct, 100);
});

test('Pass 67: summarizeSavedSlot displays Crown Graduate badge and Town NPCs salute post-graduation', () => {
  const gradRaw = JSON.stringify({
    current: CHAPTERS.length,
    answered: ['v1', 'v2', 'v3'],
    coins: 99,
    hardcore: false,
    progress: makeProgress(CHAPTERS.length),
  });
  const zh = summarizeSavedSlot(gradRaw, 'zh');
  const en = summarizeSavedSlot(gradRaw, 'en');
  assert.equal(zh.graduated, true);
  assert.ok(zh.text.includes('👑 毕业存档') && zh.text.includes(`第 ${CHAPTERS.length} 章`));
  assert.ok(en.text.includes('👑 Graduate') && en.text.includes(`Ch. ${CHAPTERS.length}`));

  const preLines = resolveTownNpcDialogueLines(TOWN_DIALOGUES.village_guard, 'village_guard', { progress: makeProgress(2) }, 'en');
  assert.deepEqual(preLines, TOWN_DIALOGUES.village_guard.linesEn);

  const postLines = resolveTownNpcDialogueLines(TOWN_DIALOGUES.village_guard, 'village_guard', { progress: makeProgress(CHAPTERS.length) }, 'en');
  assert.equal(postLines.length, 2);
  assert.ok(postLines[0].toLowerCase().includes('champion'));
});

// ---------- Pass 68 (M88): v1.0.0 Official Gold Release Contracts & Strict Budgets ----------
test('Pass 68: Official release version, PauseMenu completionPct fix, and strict budgets hold', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, PYQUEST_VERSION);
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-rc\.[1-9]\d*)?$/);

  const pauseSrc = readFileSync(join(ROOT, 'src/ui/PauseMenu.js'), 'utf8');
  assert.ok(pauseSrc.includes('completion.completionPct'), 'PauseMenu must use completion.completionPct');

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes(`(v${pkg.version})`), `index.html title/OG tags must reflect v${pkg.version}`);
  assert.ok(html.includes('id="victory-graduation-bar"'), 'index.html missing #victory-graduation-bar');

  const animDir = join(ROOT, 'public/anim');
  let animBytes = 0;
  for (const f of readdirSync(animDir)) animBytes += statSync(join(animDir, f)).size;
  assert.ok(animBytes < 12 * 1024 * 1024, `public/anim/ exceeded 12 MB budget: ${animBytes}`);

  const wsLines = readFileSync(join(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(wsLines < 1280, `WorldScene.js exceeded 1,280 line budget: ${wsLines}`);
});
