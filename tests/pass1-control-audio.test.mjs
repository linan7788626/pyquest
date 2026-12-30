import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTION_BUFFER_MS,
  TRAUMA_TIERS,
  createActionBuffer,
  createTraumaShaker,
  createHitstopClock,
  loadScreenShakeEnabled,
  saveScreenShakeEnabled,
  applyRadialDeadzone,
  pollStandardGamepad,
} from '../src/core/gameFeel.js';
import { sfx, SPEAKER_VOICES, jitter } from '../src/audio/sfx.js';
import { bgm, BGM_DUCK_GAIN_MULT, BGM_DUCK_CUTOFF_MULT } from '../src/audio/bgm.js';

test('ActionBuffer holds presses up to 115ms, drains once on first legal frame, and expires cleanly', () => {
  const buf = createActionBuffer(ACTION_BUFFER_MS);
  buf.press('attack', 1000);
  assert.equal(buf.has('attack', 1080), true);
  // Not legal yet (e.g., still in cooldown) -> kept buffered
  assert.equal(buf.consumeIf('attack', 1090, () => false), false);
  assert.equal(buf.has('attack', 1105), true);
  // Becomes legal within window -> consumed once
  assert.equal(buf.consumeIf('attack', 1110, () => true), true);
  assert.equal(buf.consume('attack', 1112), false);

  // Expiry after windowMs
  buf.press('dash', 2000);
  assert.equal(buf.has('dash', 2000 + ACTION_BUFFER_MS + 1), false);
  assert.equal(buf.consume('dash', 2000 + ACTION_BUFFER_MS + 1), false);

  // Clear wipes all buffered actions (pause / death / transition)
  buf.press('skill', 3000);
  buf.clear();
  assert.equal(buf.size(), 0);
  assert.equal(buf.has('skill', 3010), false);
});

test('TraumaShaker scales quadratically, decays monotonically, and mutes cleanly at scale=0', () => {
  const shaker = createTraumaShaker({ decayPerSec: 2.0, maxOffsetX: 12, maxOffsetY: 9 });
  assert.ok(TRAUMA_TIERS.small < TRAUMA_TIERS.medium && TRAUMA_TIERS.medium < TRAUMA_TIERS.large);

  shaker.add('large');
  const startTrauma = shaker.trauma;
  assert.ok(startTrauma >= 0.7 && startTrauma <= 1);

  const s1 = shaker.step(0.05, 1);
  assert.ok(shaker.trauma < startTrauma);
  assert.ok(Math.abs(s1.ox) <= 12 && Math.abs(s1.oy) <= 9);

  // Comfort scale=0 produces zero displacement while still decaying
  shaker.add(1);
  const muted = shaker.step(0.05, 0);
  assert.equal(muted.ox, 0);
  assert.equal(muted.oy, 0);

  // Full decay reaches 0 cleanly
  for (let i = 0; i < 40; i++) shaker.step(0.05, 1);
  assert.equal(shaker.trauma, 0);
  const settled = shaker.step(0.016, 1);
  assert.equal(settled.ox, 0);
  assert.equal(settled.oy, 0);
});

test('HitstopClock merges overlapping hits without shortening active freeze', () => {
  const clk = createHitstopClock();
  const r1 = clk.trigger(50, 1000);
  assert.equal(r1.until, 1050);
  assert.equal(clk.isActive(1030), true);
  // Shorter overlapping trigger must not shrink deadline
  const r2 = clk.trigger(10, 1020);
  assert.equal(r2.until, 1050);
  // Longer overlapping trigger extends deadline
  const r3 = clk.trigger(45, 1030);
  assert.equal(r3.until, 1075);
  assert.equal(clk.isActive(1076), false);
  clk.reset();
  assert.equal(clk.isActive(1000), false);
});

test('Screen shake preference persists in storage and honors prefers-reduced-motion when unset', () => {
  const map = new Map();
  const mem = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
  assert.equal(loadScreenShakeEnabled(mem, () => ({ matches: false })), true);
  assert.equal(loadScreenShakeEnabled(mem, () => ({ matches: true })), false);
  saveScreenShakeEnabled(false, mem);
  assert.equal(loadScreenShakeEnabled(mem, () => ({ matches: false })), false);
  saveScreenShakeEnabled(true, mem);
  assert.equal(loadScreenShakeEnabled(mem, () => ({ matches: true })), true);
});

test('Radial deadzone and standard Gamepad poller handle analog sticks, edges, and missing API safely', () => {
  assert.deepEqual(applyRadialDeadzone(0.1, 0.1, 0.24), { x: 0, y: 0 });
  const diag = applyRadialDeadzone(0.8, 0.8, 0.24);
  assert.ok(Math.hypot(diag.x, diag.y) <= 1.0001 && diag.x > 0 && diag.y > 0);

  // No navigator -> safe empty object
  const empty = pollStandardGamepad(null, 0);
  assert.equal(empty.connected, false);
  assert.equal(empty.moveX, 0);

  // Mock connected gamepad pressing A (0) and holding LB (4)
  const mkBtns = (pressedIdxs) => Array.from({ length: 16 }, (_, i) => ({ pressed: pressedIdxs.includes(i), value: pressedIdxs.includes(i) ? 1 : 0 }));
  const nav = {
    getGamepads: () => [{ connected: true, axes: [0.9, 0], buttons: mkBtns([0, 4]) }],
  };
  const f1 = pollStandardGamepad(nav, 0);
  assert.equal(f1.connected, true);
  assert.ok(f1.moveX > 0.8);
  assert.equal(f1.justPressed.attack, true);
  assert.equal(f1.held.shield, true);

  // Holding A on next frame does not re-fire edge trigger
  const f2 = pollStandardGamepad(nav, f1.mask);
  assert.equal(f2.justPressed.attack, false);
  assert.equal(f2.held.shield, true);
});

test('SFX speaker voices, pitch jitter, and multi-source BGM modal ducking work cleanly', () => {
  assert.ok(SPEAKER_VOICES.elder && SPEAKER_VOICES.villager && SPEAKER_VOICES.boss && SPEAKER_VOICES.tablet);
  const sample = jitter(1000, 0.05);
  assert.ok(sample >= 950 && sample <= 1050);
  assert.doesNotThrow(() => {
    sfx.talk('elder');
    sfx.talk('boss');
    sfx.step(true);
    sfx.swing(3);
  });

  assert.ok(BGM_DUCK_GAIN_MULT > 0 && BGM_DUCK_GAIN_MULT < 0.6);
  assert.ok(BGM_DUCK_CUTOFF_MULT > 0 && BGM_DUCK_CUTOFF_MULT < 1);
  bgm.clearModalDucking();
  assert.equal(bgm.isDucked(), false);
  bgm.setModalDucked('pause', true);
  bgm.setModalDucked('spellbook', true);
  assert.equal(bgm.isDucked(), true);
  // Closing one overlapping modal keeps ducking active until all close
  bgm.setModalDucked('pause', false);
  assert.equal(bgm.isDucked(), true);
  bgm.setModalDucked('spellbook', false);
  assert.equal(bgm.isDucked(), false);
  bgm.setModalDucked('quiz', true);
  bgm.stop();
  assert.equal(bgm.isDucked(), false);
});
