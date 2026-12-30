// ============================================================
// Pass 6 (Milestone 26) Unit Tests:
//   - Branching Astronomy Dialogues & Chapter Cheat-Sheets
//   - Fair Tactical Enemy AI (Grid LOS, Aggro Hysteresis, Kite & Wall-Slide)
//   - Laptop-First UX & Input-Device Prompt Adaptation
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/data/maps.js';
import {
  CHAPTER_CHEATSHEETS,
  TOWN_DIALOGUE_CHOICES,
  buildScholarChoices,
  buildTownDialogueChoices,
  resolveChoiceKey,
} from '../src/core/dialogueChoices.js';
import {
  hasGridLineOfSight,
  stepAggroHysteresis,
  computeTacticalMove,
} from '../src/core/enemyAi.js';
import {
  PROMPT_BADGES,
  createInputModeTracker,
} from '../src/core/laptopUx.js';

test('Field scholars cover weeks 2–11 in both languages and keep the Village Elder linear', () => {
  assert.equal(CHAPTER_CHEATSHEETS[1], undefined);
  assert.equal(buildScholarChoices(1, 'zh'), null);
  for (let id = 2; id <= 11; id++) {
    const sheet = CHAPTER_CHEATSHEETS[id];
    assert.ok(sheet, `Week ${id} cheat-sheet missing`);
    assert.equal(sheet.zh.length, 2, `Week ${id} zh should have 2 lines`);
    assert.equal(sheet.en.length, 2, `Week ${id} en should have 2 lines`);
  }
  for (let id = 2; id <= 7; id++) {
    const zhChoices = buildScholarChoices(id, 'zh');
    const enChoices = buildScholarChoices(id, 'en');
    assert.equal(zhChoices.length, 2);
    assert.deepEqual(zhChoices[0].lines, [], 'Choice 0 must close immediately so E-tap flow stays crisp');
    const weeks = id <= 3 ? [id] : [[4, 5], [6, 7], [8, 9], [10, 11]][id - 4];
    assert.deepEqual(zhChoices[1].lines, weeks.flatMap(w => CHAPTER_CHEATSHEETS[w].zh));
    assert.deepEqual(enChoices[1].lines, weeks.flatMap(w => CHAPTER_CHEATSHEETS[w].en));
    assert.notEqual(zhChoices[1].label, enChoices[1].label);
  }
});

test('TOWN_DIALOGUE_CHOICES provides Starlight Tavern branching choices with cider_heal effect', () => {
  const lyraZh = buildTownDialogueChoices('innkeeper_lyra', 'zh');
  const lyraEn = buildTownDialogueChoices('innkeeper_lyra', 'en');
  assert.equal(lyraZh.length, 3);
  assert.equal(lyraZh[0].effect, 'cider_heal');
  assert.equal(lyraEn[0].effect, 'cider_heal');
  assert.ok(lyraZh[0].lines.length >= 2);
  assert.deepEqual(lyraZh[2].lines, []);

  const chen = buildTownDialogueChoices('inn_astronomer', 'en');
  assert.equal(chen.length, 3);
  assert.equal(chen[0].id, 'rules');
  assert.equal(chen[1].id, 'rush');
  assert.equal(buildTownDialogueChoices('village_greeter', 'zh'), null);
  assert.ok(TOWN_DIALOGUE_CHOICES.innkeeper_lyra.length === 3);
});

test('resolveChoiceKey handles arrows, WASD, digits 1-9, Enter/E/Space, and Escape', () => {
  assert.deepEqual(resolveChoiceKey('ArrowDown', 0, 3), { action: 'move', index: 1 });
  assert.deepEqual(resolveChoiceKey('ArrowUp', 0, 3), { action: 'move', index: 2 });
  assert.deepEqual(resolveChoiceKey('w', 1, 3), { action: 'move', index: 0 });
  assert.deepEqual(resolveChoiceKey('S', 2, 3), { action: 'move', index: 0 });
  assert.deepEqual(resolveChoiceKey('Enter', 1, 3), { action: 'confirm', index: 1 });
  assert.deepEqual(resolveChoiceKey('e', 2, 3), { action: 'confirm', index: 2 });
  assert.deepEqual(resolveChoiceKey(' ', 0, 3), { action: 'confirm', index: 0 });
  assert.deepEqual(resolveChoiceKey('2', 0, 3), { action: 'confirm', index: 1 });
  assert.deepEqual(resolveChoiceKey('9', 0, 3), { action: 'none', index: 0 });
  assert.deepEqual(resolveChoiceKey('Escape', 0, 3), { action: 'cancel', index: 2 });
});

test('hasGridLineOfSight blocks opaque dungeon walls while keeping ponds and chasms transparent', () => {
  const openGrid = [
    [T.DFLOOR, T.DFLOOR, T.DFLOOR, T.DFLOOR],
    [T.DFLOOR, T.WATER,  T.VOID,   T.DFLOOR],
    [T.DFLOOR, T.DFLOOR, T.DFLOOR, T.DFLOOR],
  ];
  assert.equal(hasGridLineOfSight(openGrid, 64, 192, 448, 192), true, 'Water and void must stay see-through');

  const walledGrid = [
    [T.DFLOOR, T.DFLOOR, T.DFLOOR, T.DFLOOR],
    [T.DFLOOR, T.DWALL,  T.DFLOOR, T.DFLOOR],
    [T.DFLOOR, T.DFLOOR, T.DFLOOR, T.DFLOOR],
  ];
  assert.equal(hasGridLineOfSight(walledGrid, 64, 192, 448, 192), false, 'DWALL must block line of sight');
  assert.equal(hasGridLineOfSight(walledGrid, 64, 64, 448, 64), true, 'Unobstructed corridor stays clear');
});

test('stepAggroHysteresis eliminates boundary jitter and retains short LOS memory', () => {
  // Out of sight -> will not start chasing even inside chaseRange
  let st = stepAggroHysteresis({ chasing: false, dist: 400, chaseRange: 800, hasLos: false, nowMs: 1000 });
  assert.equal(st.chasing, false);

  // Acquires sight inside chaseRange -> starts chasing & sets memory window
  st = stepAggroHysteresis({ chasing: false, dist: 500, chaseRange: 800, hasLos: true, nowMs: 1000, memoryMs: 1100 });
  assert.equal(st.chasing, true);
  assert.equal(st.memoryUntilMs, 2100);

  // Hysteresis: stays chasing slightly past chaseRange (dist 950 <= 800 * 1.28)
  st = stepAggroHysteresis({ chasing: true, dist: 950, chaseRange: 800, hasLos: true, nowMs: 1200, memoryUntilMs: st.memoryUntilMs });
  assert.equal(st.chasing, true);

  // Brief LOS break inside memory window -> stays chasing
  st = stepAggroHysteresis({ chasing: true, dist: 600, chaseRange: 800, hasLos: false, nowMs: 1800, memoryUntilMs: 2100 });
  assert.equal(st.chasing, true);

  // After memory expires with no LOS -> disengages cleanly
  st = stepAggroHysteresis({ chasing: true, dist: 600, chaseRange: 800, hasLos: false, nowMs: 2500, memoryUntilMs: 2100 });
  assert.equal(st.chasing, false);
});

test('computeTacticalMove kites for ranged Goblins and slides smoothly around blocked axes', () => {
  // Ranged Goblin too close (< 300px) backs away (vx < 0 when target is to the right)
  const backstep = computeTacticalMove({ x: 0, y: 0, targetX: 200, targetY: 0, speed: 400, ranged: true, flankSign: 1 });
  assert.ok(backstep.vx < -200, `Expected ranged backstep vx < -200, got ${backstep.vx}`);

  // Ranged Goblin at sweet spot (420px) orbits laterally (strong vy component)
  const strafe = computeTacticalMove({ x: 0, y: 0, targetX: 420, targetY: 0, speed: 400, ranged: true, flankSign: 1 });
  assert.ok(Math.abs(strafe.vy) > 220, `Expected ranged strafe |vy| > 220, got ${strafe.vy}`);

  // Wall-slide when blocked on X axis -> slides along Y toward target
  const slideY = computeTacticalMove({ x: 0, y: 0, targetX: 300, targetY: 120, speed: 400, blockedX: true, blockedY: false });
  assert.equal(slideY.vx, 0);
  assert.ok(slideY.vy > 300);

  // Wall-slide when blocked on Y axis -> slides along X toward target
  const slideX = computeTacticalMove({ x: 0, y: 0, targetX: -260, targetY: 200, speed: 400, blockedX: false, blockedY: true });
  assert.equal(slideX.vy, 0);
  assert.ok(slideX.vx < -300);
});

test('createInputModeTracker defaults to laptop keyboard and switches cleanly on gamepad input', () => {
  const tracker = createInputModeTracker();
  assert.equal(tracker.getMode(), 'keyboard');
  assert.equal(tracker.promptBadge('interact'), PROMPT_BADGES.keyboard.interact);
  assert.equal(tracker.promptBadge('lift'), 'F');

  tracker.recordGamepad(true);
  assert.equal(tracker.getMode(), 'gamepad');
  assert.equal(tracker.promptBadge('interact'), 'A');
  assert.equal(tracker.promptBadge('lift'), 'X');

  tracker.recordKeyboard();
  assert.equal(tracker.getMode(), 'keyboard');
  assert.equal(tracker.promptBadge('interact'), 'E');
});
