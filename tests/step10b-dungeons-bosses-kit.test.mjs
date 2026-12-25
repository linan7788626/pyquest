import test from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import { questionChapterId } from '../src/core/mastery.js';
import { parseClassroomWeek, weekToChapterId } from '../src/core/classroom.js';
import { getBossChallengeForChapter } from '../src/data/bossCodingChallenges.js';
import { T, buildLair, buildCave } from '../src/data/maps.js';
import {
  DUNGEON_ITEMS,
  hasDungeonItem,
  unlockDungeonItem,
  grantDungeonSmallKey,
  tryUnlockKeyDoor,
  syncDungeonGearFromProgress,
} from '../src/core/dungeonGear.js';
import { evaluateEnemyArchetypeHit } from '../src/core/enemyArchetypes.js';
import {
  BOSS_TUNING,
  BOSS_STAGGER_HITSTOP_MS,
  bossMaxHpFor,
  shouldTriggerPhase2Reshield,
  evaluateBossWeakpointHit,
} from '../src/core/bossGrammar.js';

test('Step 10B Dungeon Item Gating: Bow, Boomerang, Feather & Boots unlock via chests, Boss Rush, or chapter clear', () => {
  resetState({ hardcore: false });
  assert.equal(hasDungeonItem(G, 'bow'), false);
  assert.equal(hasDungeonItem(G, 'boomerang'), false);
  assert.equal(hasDungeonItem(G, 'feather'), false);
  assert.equal(hasDungeonItem(G, 'boots'), false);

  // Boss Rush always grants full kit
  assert.equal(hasDungeonItem(G, 'bow', { isBossRush: true }), true);
  assert.equal(hasDungeonItem(G, 'feather', { isBossRush: true }), true);

  // Opening Ch. 2 Bow chest unlocks Bow cleanly
  const res = unlockDungeonItem(G, 'bow');
  assert.equal(res.ok, true);
  assert.equal(res.newlyUnlocked, true);
  assert.equal(res.item.id, DUNGEON_ITEMS.bow.id);
  assert.equal(hasDungeonItem(G, 'bow'), true);

  // Advancing to Ch. 5 auto-syncs prior gear (bow, boomerang, feather)
  G.current = 5;
  syncDungeonGearFromProgress(G);
  assert.equal(hasDungeonItem(G, 'boomerang'), true);
  assert.equal(hasDungeonItem(G, 'feather'), true);
  assert.equal(hasDungeonItem(G, 'boots'), false);

  // Small Key Chest + Locked Key Door
  assert.equal(tryUnlockKeyDoor(G, 'SciLair', 'keydoor_SciLair').ok, false);
  assert.equal(grantDungeonSmallKey(G, 'SciLair', 'keychest_SciLair').ok, true);
  assert.equal(tryUnlockKeyDoor(G, 'SciLair', 'keydoor_SciLair').ok, true);
  assert.equal(G.dungeonKeys.SciLair, 0);
  // Idempotent once opened
  assert.equal(tryUnlockKeyDoor(G, 'SciLair', 'keydoor_SciLair').alreadyOpen, true);
});

test('Step 10B Hand-Built Multi-Room Dungeons replace generic 3-band template with 6-room graphs, Gear Chests & Key Doors', () => {
  const cave = buildCave(CHAPTERS[1]);
  assert.ok(cave.props.some((p) => p.type === 'gear_chest' && p.itemId === 'bow'), 'Ch.2 Cave must hold Astral Bow gear_chest');

  const sciLair = buildLair(CHAPTERS[2]);
  assert.equal(sciLair.multiRoom, true);
  assert.equal(sciLair.roomCount, 6);
  assert.ok(sciLair.props.some((p) => p.type === 'gear_chest' && p.itemId === 'boomerang'), 'Ch.3 dungeon holds Boomerang chest');
  assert.ok(sciLair.props.some((p) => p.type === 'small_key_chest'), 'Multi-room dungeon has Small Key chest');
  assert.ok(sciLair.props.some((p) => p.type === 'key_door'), 'Multi-room dungeon guards Boss Arena with Locked Key Door');

  // Verify interior West & East vertical room dividers exist (true multi-room layout!)
  assert.equal(sciLair.grid[12][10], T.DWALL, 'West Wing partition wall carved at x=10');
  assert.equal(sciLair.grid[14][10], T.DFLOOR, 'West Wing doorway open at y=14');
  assert.equal(sciLair.grid[12][21], T.DWALL, 'East Wing partition wall carved at x=21');
  assert.equal(sciLair.grid[14][21], T.DFLOOR, 'East Wing doorway open at y=14');
});

test('Step 10B Enemy Archetypes demand full Zelda kit (Armored Front, Air Crit, Aerial Counter, Reflected Counter)', () => {
  // Armored skeleton facing south blocks basic frontal sword swing from south
  const blocked = evaluateEnemyArchetypeHit({
    variant: 'skeleton', dmg: 1, enemyX: 100, enemyY: 100, enemyFacing: 'down', fromX: 100, fromY: 180, comboStep: 1,
  });
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.finalDmg, 0);

  // Flanking from behind (north) crits!
  const flank = evaluateEnemyArchetypeHit({
    variant: 'skeleton', dmg: 1, enemyX: 100, enemyY: 100, enemyFacing: 'down', fromX: 100, fromY: 20, comboStep: 1,
  });
  assert.equal(flank.blocked, false);
  assert.equal(flank.crit, true);
  assert.equal(flank.finalDmg, 2);

  // 3-hit finisher or Boomerang stun breaks frontal armor cleanly
  const stunHit = evaluateEnemyArchetypeHit({
    variant: 'skeleton', dmg: 1, enemyX: 100, enemyY: 100, enemyFacing: 'down', fromX: 100, fromY: 180, isStunned: true,
  });
  assert.equal(stunHit.blocked, false);

  // Bat takes 2x Air Crit from Bow arrow
  const airCrit = evaluateEnemyArchetypeHit({ variant: 'bat', dmg: 1, isArrow: true });
  assert.equal(airCrit.finalDmg, 2);
  assert.equal(airCrit.crit, true);

  // Boar takes 2x Aerial Crit from Roc's Feather jump-slash
  const aerialCrit = evaluateEnemyArchetypeHit({ variant: 'boar', dmg: 2, isAerial: true });
  assert.equal(aerialCrit.finalDmg, 4);
  assert.equal(aerialCrit.crit, true);
});

test('Step 10B Zelda Boss Grammar: 16-30 HP scale, Phase-2 Crystal Re-Shield, 150ms stagger & item weakpoints', () => {
  assert.equal(BOSS_STAGGER_HITSTOP_MS, 150);
  assert.equal(bossMaxHpFor('slime'), 16);
  assert.equal(bossMaxHpFor('mirror'), 30);
  assert.ok(bossMaxHpFor('mirror', { isBossRush: true }) < 30);
  assert.ok(BOSS_TUNING.dragon.maxHp >= 24);

  assert.equal(shouldTriggerPhase2Reshield({ hp: 10, maxHp: 20, alreadyTriggered: false, isBossRush: false }), true);
  assert.equal(shouldTriggerPhase2Reshield({ hp: 10, maxHp: 20, alreadyTriggered: true, isBossRush: false }), false);
  assert.equal(shouldTriggerPhase2Reshield({ hp: 10, maxHp: 20, alreadyTriggered: false, isBossRush: true }), false);
  assert.equal(shouldTriggerPhase2Reshield({ hp: 10, maxHp: 20, alreadyTriggered: false, pinned: true }), false);

  const knightBreak = evaluateBossWeakpointHit({ bossType: 'crimson_knight', isBoomerang: true, staggerMult: 1.35 });
  assert.equal(knightBreak.weakHit, true);
  assert.equal(knightBreak.bonusBp, 1);
  assert.ok(knightBreak.staggerMs > 1600);

  const dragInt = evaluateBossWeakpointHit({ bossType: 'dragon', isArrow: true, isTelegraphing: true });
  assert.equal(dragInt.weakHit, true);
  assert.equal(dragInt.bonusDmg, 2);
});

test('Step 10B-2 7-Chapter Consolidation: 7 unique bosses (zero reuse), all 276 questions mapped, ?week=1..11 intact', () => {
  assert.equal(CHAPTERS.length, 7, 'Campaign consolidated to 7 hand-built chapters');
  const bossTypes = CHAPTERS.map((c) => c.boss);
  assert.equal(new Set(bossTypes).size, 7, 'Zero boss reuse across all 7 chapters');
  assert.deepEqual(bossTypes, ['slime', 'snake', 'crimson_knight', 'titan', 'moss_guardian', 'dragon', 'mirror']);

  // Every single one of the 276 P4A@UCAS questions maps cleanly into chapters 1..7
  const qIds = Object.keys(QUESTIONS);
  assert.equal(qIds.length, 276);
  const perCh = new Map();
  for (const id of qIds) {
    const chId = questionChapterId(id);
    assert.ok(chId >= 1 && chId <= 7, `Question ${id} mapped out of range: ${chId}`);
    perCh.set(chId, (perCh.get(chId) || 0) + 1);
  }
  for (let chId = 1; chId <= 7; chId++) {
    assert.ok((perCh.get(chId) || 0) >= 20, `Chapter ${chId} should own >= 20 course questions, got ${perCh.get(chId)}`);
  }

  // All 11 classroom weeks ?week=1..11 remain valid and map cleanly to Chapters 1..7
  for (let w = 1; w <= 11; w++) {
    assert.equal(parseClassroomWeek(`?week=${w}`), w);
    const chId = weekToChapterId(w);
    assert.ok(chId >= 1 && chId <= 7, `Week ${w} must map into Ch. 1..7`);
  }
  assert.equal(weekToChapterId(11), 7);

  // Ch. 7 Finale Boss features the signature Vibe-Coding AI Bug-Hunt Live Code workbench
  const finaleLab = getBossChallengeForChapter(7);
  assert.equal(finaleLab?.mode, 'vibecoding');
});
