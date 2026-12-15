import test from 'node:test';
import assert from 'node:assert/strict';
import { pickCompassTarget, computeEdgePointer } from '../src/ui/RuneCompass.js';
import { bossBarState } from '../src/ui/BossBar.js';

test('pickCompassTarget selects nearest unsolved shard rune, then gate, then lair portal', () => {
  const scene = {
    ch: { id: 1, lairKey: 'Dungeon', nextKey: 'Forest' },
    player: { x: 1000, y: 1000 },
    interactables: [
      { kind: 'rune', qid: 'v1', x: 3000, y: 1000, alive: true, healRune: false, bossRune: false },
      { kind: 'rune', qid: 'v2', x: 1400, y: 1100, alive: true, healRune: false, bossRune: false },
      { kind: 'rune', qid: 'h1', x: 1050, y: 1050, alive: true, healRune: true, bossRune: false },
    ],
    gate: { x: 1600, y: 200 },
    def: {
      portals: [
        { to: 'Dungeon', rect: { x: 1500, y: 0, w: 200, h: 160 } },
        { to: 'Forest', rect: { x: 4200, y: 1200, w: 200, h: 300 } },
      ],
    },
  };

  // Collecting shards: ignores healRune, picks closest alive shard rune (v2)
  let tgt = pickCompassTarget(scene, { shards: 1, shardsNeeded: 5, gateOpen: false, bossShielded: true, done: false });
  assert.equal(tgt.kind, 'rune');
  assert.equal(tgt.x, 1400);

  // Ready to open gate: points at gate
  tgt = pickCompassTarget(scene, { shards: 5, shardsNeeded: 5, gateOpen: false, bossShielded: true, done: false });
  assert.equal(tgt.kind, 'gate');
  assert.equal(tgt.x, 1600);

  // Gate open, not done: points at lair portal center
  tgt = pickCompassTarget(scene, { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: true, done: false });
  assert.equal(tgt.kind, 'portal');
  assert.equal(tgt.x, 1600);

  // Chapter done: points at next chapter portal
  tgt = pickCompassTarget(scene, { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: false, done: true });
  assert.equal(tgt.kind, 'next');
  assert.equal(tgt.x, 4300);
});

test('pickCompassTarget in lair points to boss rune only while shielded', () => {
  const lair = {
    ch: { id: 1, lairKey: 'Dungeon' },
    isLair: true,
    player: { x: 1000, y: 2000 },
    interactables: [
      { kind: 'rune', qid: 'boss', x: 1200, y: 700, alive: true, bossRune: true },
    ],
    def: { portals: [] },
  };
  const shielded = pickCompassTarget(lair, { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: true, done: false });
  assert.equal(shielded.kind, 'bossRune');
  assert.equal(shielded.x, 1200);

  const unshielded = pickCompassTarget(lair, { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: false, done: false });
  assert.equal(unshielded, null);
});

test('computeEdgePointer hides when on-screen and clamps cleanly to edge when off-screen', () => {
  const view = { x: 0, y: 0, width: 2000, height: 1400 };
  const inside = computeEdgePointer({ x: 800, y: 600 }, view);
  assert.equal(inside.visible, false);

  const rightOff = computeEdgePointer({ x: 3500, y: 700 }, view);
  assert.equal(rightOff.visible, true);
  assert.ok(rightOff.nx > 0.9 && rightOff.nx <= 0.96);
  assert.ok(Math.abs(rightOff.ny - 0.5) < 0.05);
  assert.ok(Math.abs(rightOff.angleDeg) < 2);
});

test('bossBarState formats HP ratio and shield state cleanly', () => {
  const active = bossBarState({ hp: 6, maxHp: 10, dead: false }, { bossName: '数据史莱姆王' }, { bossShielded: true, done: false });
  assert.equal(active.visible, true);
  assert.equal(active.name, '数据史莱姆王');
  assert.equal(active.ratio, 0.6);
  assert.equal(active.shielded, true);

  const dead = bossBarState({ hp: 0, maxHp: 10, dead: true }, { bossName: '数据史莱姆王' }, { bossShielded: false, done: true });
  assert.equal(dead.visible, false);
});
