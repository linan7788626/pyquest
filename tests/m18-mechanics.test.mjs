import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERFECT_GUARD_WINDOW_MS,
  STEADY_GUARD_CD_MS,
  isWithinShieldArc,
  evaluateShieldGuard,
  stepPushCrate,
  loadDioramaFxEnabled,
  saveDioramaFxEnabled,
  FX_PREF_KEY,
} from '../src/core/dungeonPuzzles.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { T, buildDungeon, buildCave, buildLair } from '../src/data/maps.js';

test('isWithinShieldArc covers frontal cone and rejects attacks from directly behind', () => {
  assert.equal(isWithinShieldArc('right', 100, 100, 220, 100), true);
  assert.equal(isWithinShieldArc('right', 100, 100, 180, 180), true);
  assert.equal(isWithinShieldArc('right', 100, 100, 20, 100), false);
  assert.equal(isWithinShieldArc('up', 100, 100, 100, 10), true);
  assert.equal(isWithinShieldArc('up', 100, 100, 100, 240), false);
  // Missing/non-finite source defaults to guardable
  assert.equal(isWithinShieldArc('down', 100, 100, undefined, undefined), true);
});

test('evaluateShieldGuard distinguishes Perfect Guard, Steady Guard cooldown, and unguarded hits', () => {
  // Raising shield within 260ms -> Perfect Guard without imposing steady-guard cooldown
  const perf = evaluateShieldGuard({
    shielding: true,
    shieldRaisedAt: 1000,
    guardCdUntil: 0,
    now: 1000 + PERFECT_GUARD_WINDOW_MS - 40,
    facing: 'right',
    heroX: 100,
    heroY: 100,
    sourceX: 200,
    sourceY: 100,
  });
  assert.equal(perf.blocked, true);
  assert.equal(perf.perfect, true);
  assert.equal(perf.nextGuardCdUntil, 0);

  // Holding shield past Perfect Guard window -> Steady Guard with cooldown
  const steady = evaluateShieldGuard({
    shielding: true,
    shieldRaisedAt: 1000,
    guardCdUntil: 0,
    now: 1800,
    facing: 'down',
    heroX: 100,
    heroY: 100,
    sourceX: 100,
    sourceY: 220,
  });
  assert.equal(steady.blocked, true);
  assert.equal(steady.perfect, false);
  assert.equal(steady.nextGuardCdUntil, 1800 + STEADY_GUARD_CD_MS);

  // Hit during guard cooldown -> not blocked
  const tired = evaluateShieldGuard({
    shielding: true,
    shieldRaisedAt: 1000,
    guardCdUntil: steady.nextGuardCdUntil,
    now: 2000,
    facing: 'down',
    heroX: 100,
    heroY: 100,
    sourceX: 100,
    sourceY: 220,
  });
  assert.equal(tired.blocked, false);

  // Rear attack while shielding -> not blocked
  const rear = evaluateShieldGuard({
    shielding: true,
    shieldRaisedAt: 1000,
    guardCdUntil: 0,
    now: 1100,
    facing: 'down',
    heroX: 100,
    heroY: 100,
    sourceX: 100,
    sourceY: 10,
  });
  assert.equal(rear.blocked, false);
});

test('stepPushCrate slides crate along player push axis, respects walls/bounds, and snaps onto pressure plate', () => {
  const plate = { id: 'plate_test', x: 576, y: 2176, pressed: false };
  const crate = {
    id: 'crate_test',
    x: 620,
    y: 2176,
    minX: 400,
    maxX: 900,
    minY: 2000,
    maxY: 2300,
    locked: false,
  };

  // Player standing to the right pushing left -> slides & snaps onto plate within 46px
  const r1 = stepPushCrate(crate, {
    playerX: 720,
    playerY: 2176,
    intentX: -1,
    intentY: 0,
    dtSec: 0.05,
    plates: [plate],
    canOccupy: () => true,
  });
  assert.equal(r1.moved, true);
  assert.equal(r1.snappedPlate, plate);
  assert.equal(r1.x, plate.x);
  assert.equal(r1.y, plate.y);

  // Wall check blocks movement
  const rBlocked = stepPushCrate(crate, {
    playerX: 720,
    playerY: 2176,
    intentX: -1,
    intentY: 0,
    dtSec: 0.05,
    plates: [],
    canOccupy: () => false,
  });
  assert.equal(rBlocked.moved, false);
  assert.equal(rBlocked.x, crate.x);

  // Locked crate never moves
  const rLocked = stepPushCrate({ ...crate, locked: true }, {
    playerX: 720,
    playerY: 2176,
    intentX: -1,
    intentY: 0,
    dtSec: 0.05,
    plates: [],
  });
  assert.equal(rLocked.moved, false);
});

test('Diorama FX preference persists cleanly in independent pyquest:fx key', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  assert.equal(loadDioramaFxEnabled(mockStorage), true, 'defaults to enabled');
  assert.equal(saveDioramaFxEnabled(false, mockStorage), false);
  assert.equal(store.get(FX_PREF_KEY), 'off');
  assert.equal(loadDioramaFxEnabled(mockStorage), false);
  assert.equal(saveDioramaFxEnabled(true, mockStorage), true);
  assert.equal(store.get(FX_PREF_KEY), 'on');
  assert.equal(loadDioramaFxEnabled(mockStorage), true);
  assert.equal(store.has('pyquest:save:v2'), false, 'must never touch pyquest:save:v2');
});

test('Dungeon, Cave, and all Ch. 3-11 Lairs include clear Push-Crate, Pressure-Plate & Cracked-Wall puzzles', () => {
  const lairs = [
    buildDungeon(CHAPTERS[0]),
    buildCave(CHAPTERS[1]),
    ...CHAPTERS.slice(2).map((ch) => buildLair(ch)),
  ];
  for (const def of lairs) {
    const plate = def.props.find((p) => p.type === 'pressure_plate');
    const crate = def.props.find((p) => p.type === 'push_crate');
    const crack = def.props.find((p) => p.type === 'cracked_wall');
    assert.ok(plate, `${def.key} missing pressure_plate`);
    assert.ok(crate, `${def.key} missing push_crate`);
    assert.ok(crack, `${def.key} missing cracked_wall`);

    // Both plate and crate sit on walkable DFLOOR tiles
    for (const p of [plate, crate]) {
      const tx = Math.floor(p.x / 128);
      const ty = Math.floor(p.y / 128);
      assert.equal(def.grid[ty]?.[tx], T.DFLOOR, `${def.key} ${p.type} must sit on walkable DFLOOR`);
    }
    // Cracked wall mounts onto a south-facing DWALL above DFLOOR
    const ctx = Math.floor(crack.x / 128);
    const cty = Math.floor(crack.y / 128);
    assert.equal(def.grid[cty]?.[ctx], T.DWALL, `${def.key} cracked_wall must mount on DWALL`);
    assert.equal(def.grid[cty + 1]?.[ctx], T.DFLOOR, `${def.key} cracked_wall must face walkable DFLOOR`);

    // Never collide with spawn or runes
    const spawn = Object.values(def.spawns)[0];
    assert.ok(Math.hypot(crate.x - spawn.x, crate.y - spawn.y) >= 200, `${def.key} crate too close to spawn`);
    for (const rune of def.props.filter((p) => p.type === 'rune')) {
      assert.ok(Math.hypot(crack.x - rune.x, crack.y - rune.y) >= 280, `${def.key} cracked_wall too close to rune ${rune.qid}`);
      assert.ok(Math.hypot(crate.x - rune.x, crate.y - rune.y) >= 200, `${def.key} crate too close to rune ${rune.qid}`);
    }
  }
});
