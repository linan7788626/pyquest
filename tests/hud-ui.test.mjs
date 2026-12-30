import test from 'node:test';
import assert from 'node:assert/strict';
import { pickCompassTarget, computeEdgePointer } from '../src/ui/RuneCompass.js';
import { bossBarState } from '../src/ui/BossBar.js';
import { computeMinimapMarkers } from '../src/ui/Minimap.js';
import { parseClassroomWeek, applyClassroomWeekUnlock } from '../src/core/classroom.js';
import { G, resetState } from '../src/core/state.js';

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

test('computeMinimapMarkers normalizes runes, unlocked portals, boss, and player coordinates', () => {
  const markers = computeMinimapMarkers({
    mapW: 30, mapH: 20,
    player: { x: 1920, y: 1280 },
    boss: { x: 1920, y: 512, dead: false },
    interactables: [
      { kind: 'rune', alive: true, x: 640, y: 640 },
      { kind: 'rune', alive: false, x: 1280, y: 640 },
      { kind: 'rune', alive: true, bossRune: true, x: 1920, y: 1024 },
    ],
    portals: [{ rect: { x: 0, y: 0, w: 256, h: 256 } }],
  });
  assert.ok(markers.some((m) => m.kind === 'player' && Math.abs(m.nx - 0.5) < 0.01));
  assert.ok(markers.some((m) => m.kind === 'boss'));
  assert.equal(markers.filter((m) => m.kind === 'shardRune').length, 1);
  assert.equal(markers.filter((m) => m.kind === 'bossRune').length, 1);
  assert.equal(markers.filter((m) => m.kind === 'portal').length, 1);
});

test('parseClassroomWeek and applyClassroomWeekUnlock handle instructor ?week=N cleanly', () => {
  assert.equal(parseClassroomWeek(''), null);
  assert.equal(parseClassroomWeek('?week=0'), null);
  assert.equal(parseClassroomWeek('?week=12'), null);
  assert.equal(parseClassroomWeek('?week=abc'), null);
  assert.equal(parseClassroomWeek('?week=7'), 7);
  assert.equal(parseClassroomWeek('?ch=11'), 11);

  resetState();
  applyClassroomWeekUnlock(G, 5);
  // Week 5 maps into consolidated Chapter 4 (W4-W5 FITS Obsidian Forge)
  assert.equal(G.current, 4);
  assert.equal(G.progress[3].done, true);
  assert.equal(G.progress[4].done, false);
  applyClassroomWeekUnlock(G, 11);
  assert.equal(G.current, 7);
  assert.equal(G.progress[6].done, true);
  assert.equal(G.progress[7].done, false);
  resetState();
});
