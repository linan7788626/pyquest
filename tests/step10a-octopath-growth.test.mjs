import test from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import { isValidSavePayload, exportSaveJson, importSaveJson } from '../src/core/save.js';
import { evaluateSaveJsonForTa } from '../src/core/taGrader.js';
import {
  MAX_LEVEL,
  MAX_BP,
  MAX_SUPPORT_SLOTS,
  JP_SKILL_COSTS,
  SUB_JOBS,
  createDefaultGrowth,
  xpThresholdForLevel,
  levelFromXp,
  grantGrowthReward,
  syncUnlockedJobs,
  switchActiveJob,
  nextJobSkillCost,
  unlockJobSkill,
  listUnlockedSupportIds,
  equipSupportSkill,
  unequipSupportSkill,
  addBoostPoints,
  cycleBoostArmed,
  consumeArmedBoost,
  computeGrowthModifiers,
  summarizeGrowth,
} from '../src/core/growth.js';

test('Step 10A Octopath Growth: XP curve, learning-first rewards, and Lv.5/10/15 Heart milestones', () => {
  resetState({ hardcore: false });
  assert.equal(G.growth.level, 1);
  assert.equal(G.maxHearts, 6);
  assert.equal(levelFromXp(0), 1);
  assert.ok(xpThresholdForLevel(5) > xpThresholdForLevel(2));
  assert.equal(levelFromXp(999_999), MAX_LEVEL);

  // First-try quiz grants XP, JP, and +1 BP
  const r1 = grantGrowthReward(G, 'quiz_first_try');
  assert.equal(r1.gainedXp, 45);
  assert.equal(r1.gainedJp, 30);
  assert.equal(G.growth.bp, 2);

  // Reach Lv. 5 -> exactly +1 Heart Container milestone (idempotent!)
  const xpToLv5 = xpThresholdForLevel(5) - G.growth.xp;
  const rLv5 = grantGrowthReward(G, 'boss_clear', { bonusXp: xpToLv5 });
  assert.equal(rLv5.leveledUp, true);
  assert.ok(G.growth.level >= 5);
  assert.equal(rLv5.gainedHearts, 1);
  assert.equal(G.maxHearts, 7);

  // Further XP below Lv. 10 never re-grants Lv. 5 heart
  const rAgain = grantGrowthReward(G, 'quiz_solve');
  assert.equal(rAgain.gainedHearts, 0);
  assert.equal(G.maxHearts, 7);
});

test('Step 10A Octopath Growth: 5 Sub-Jobs, free-order JP skill unlocking, and 4 Cross-Job Support slots', () => {
  resetState({ hardcore: false });
  assert.equal(SUB_JOBS.length, 5);
  assert.deepEqual(G.growth.unlockedJobs, ['swordsman']);

  // Clear Ch. 1 and Ch. 2 -> Scholar & Hunter unlock cleanly
  G.progress[1].done = true;
  G.progress[2].done = true;
  const unlocked = syncUnlockedJobs(G);
  assert.deepEqual(unlocked.map((j) => j.id), ['scholar', 'hunter']);

  // Free-order JP skill unlock: pick the 4th skill FIRST at cost 20, then 2nd skill at cost 45!
  G.growth.jp = 350;
  assert.equal(nextJobSkillCost(G.growth, 'swordsman'), JP_SKILL_COSTS[0]);
  const s1 = unlockJobSkill(G, 'swordsman', 'nova_finisher');
  assert.equal(s1.ok, true);
  assert.equal(s1.cost, 20);
  assert.equal(listUnlockedSupportIds(G.growth).length, 0);

  const s2 = unlockJobSkill(G, 'swordsman', 'wide_cleave');
  assert.equal(s2.ok, true);
  assert.equal(s2.cost, 45);
  // 2 skills in Swordsman -> unlocks permanent Support Skill `vigorous_blade` and auto-equips it!
  assert.ok(listUnlockedSupportIds(G.growth).includes('vigorous_blade'));
  assert.ok(G.growth.equippedSupports.includes('vigorous_blade'));

  // Switch active job to Scholar: permanent Cross-Job Support `vigorous_blade` STAYS active!
  assert.equal(switchActiveJob(G, 'scholar'), true);
  assert.equal(G.growth.activeJob, 'scholar');
  const mods = computeGrowthModifiers(G);
  assert.equal(mods.finisherBonusDmg, 1, 'Cross-job support vigorous_blade persists after switching to Scholar');
  assert.equal(mods.jobCloakTint, 0xe8dcff, 'Scholar shifts hero cloak visual tint');

  // Learn 2 Scholar skills -> unlocks `first_sight` (Analyze Weakness)
  assert.equal(unlockJobSkill(G, 'scholar', 'spectral_surge').ok, true);
  assert.equal(unlockJobSkill(G, 'scholar', 'fits_focus').ok, true);
  assert.ok(listUnlockedSupportIds(G.growth).includes('first_sight'));
  assert.equal(computeGrowthModifiers(G).analyzeWeakness, true);

  // Unequip & re-equip support skills cleanly with 4-slot cap
  assert.equal(unequipSupportSkill(G, 'vigorous_blade'), true);
  assert.equal(G.growth.equippedSupports.includes('vigorous_blade'), false);
  assert.equal(equipSupportSkill(G, 'vigorous_blade').ok, true);
  assert.ok(G.growth.equippedSupports.length <= MAX_SUPPORT_SLOTS);
});

test('Step 10A Octopath Growth: Real-Time Boost Points (0-3 BP) cycle, consume, and stack with BP Eater', () => {
  resetState({ hardcore: false });
  G.growth.bp = 0;
  addBoostPoints(G, 5);
  assert.equal(G.growth.bp, MAX_BP);

  assert.equal(cycleBoostArmed(G), 1);
  assert.equal(cycleBoostArmed(G), 2);
  assert.equal(cycleBoostArmed(G), 3);
  assert.equal(cycleBoostArmed(G), 0);

  cycleBoostArmed(G);
  cycleBoostArmed(G); // arm 2 BP
  const spent = consumeArmedBoost(G);
  assert.equal(spent.spent, 2);
  assert.equal(spent.bonusDmg, 2);
  assert.equal(G.growth.bp, 1);
  assert.equal(G.growth.boostArmed, 0);
});

test('Step 10A Save v2 lossless round-trip, legacy backwards compatibility, and TA Grader growth summary', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
  globalThis.document = new EventTarget();

  // Legacy save v2 without `growth` stays 100% valid
  assert.equal(isValidSavePayload({ v: 2, hearts: 6, maxHearts: 6 }), true);
  // Corrupt growth payload rejected
  assert.equal(isValidSavePayload({ v: 2, growth: { activeJob: 'hacked_job' } }), false);
  assert.equal(isValidSavePayload({ v: 2, growth: { bp: 99 } }), false);
  assert.equal(isValidSavePayload({ v: 2, growth: { equippedSupports: ['a', 'b', 'c', 'd', 'e'] } }), false);

  resetState({ hardcore: false });
  G.progress[1].done = true;
  grantGrowthReward(G, 'boss_clear');
  unlockJobSkill(G, 'swordsman', 'swift_edge');
  switchActiveJob(G, 'scholar');
  const rawJson = exportSaveJson();
  const taRow = evaluateSaveJsonForTa(rawJson, '2026180088_张天文.json');
  assert.equal(taRow.valid, true);
  assert.equal(taRow.growth.activeJob, 'scholar');
  assert.equal(taRow.growth.level, G.growth.level);
  assert.equal(taRow.growth.skillsMastered, 1);

  // Import into fresh state restores exact growth state
  resetState({ hardcore: false });
  assert.equal(importSaveJson(rawJson), true);
  assert.equal(G.growth.activeJob, 'scholar');
  assert.equal(G.growth.jobSkills.swordsman.includes('swift_edge'), true);
  assert.equal(summarizeGrowth(G.growth).skillsMastered, 1);
  assert.equal(createDefaultGrowth().level, 1);
});
