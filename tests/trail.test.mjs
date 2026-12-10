import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pointAlongTrail, recordTrail, buildInitialSnakeTrail, isTrailPointSafe,
  SNAKE_SEG_COUNT, SNAKE_SEG_GAP, SNAKE_WALL_MARGIN,
} from '../src/core/trail.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { T } from '../src/data/maps.js';

test('body spacing follows distance across frame rates and storage stays bounded', () => {
  for (const fps of [30, 60, 120]) {
    const points = [{ x: 0, y: 0 }, { x: -1500, y: 0 }];
    for (let i = 1; i <= fps * 5; i++) recordTrail(points, { x: 350 * i / fps, y: 0 }, 1500);
    for (let i = 1; i <= SNAKE_SEG_COUNT; i++) {
      assert(Math.abs(pointAlongTrail(points, i * SNAKE_SEG_GAP).x - (1750 - i * SNAKE_SEG_GAP)) < 0.01);
    }
    const count = points.length;
    for (let i = 0; i < 100; i++) recordTrail(points, points[0], 1500);
    assert.equal(points.length, count);
  }
});

test('initial snake trail stays clear of walls, boss rune, and exit across all 5 snake lairs', () => {
  const snakeChapters = CHAPTERS.filter((ch) => ch.boss === 'snake');
  assert.deepEqual(snakeChapters.map((c) => c.id), [2, 4, 6, 8, 10]);

  for (const ch of snakeChapters) {
    const def = ch.buildLair(ch);
    const trail = buildInitialSnakeTrail(def, def.boss.x, def.boss.y);
    assert.ok(trail.length > 100, `${def.key}: expected full-length trail`);

    for (const pt of trail) {
      assert.equal(isTrailPointSafe(def, pt.x, pt.y, SNAKE_WALL_MARGIN), true,
        `${def.key}: trail point (${pt.x}, ${pt.y}) overlaps a wall or border`);
    }

    const segs = Array.from({ length: SNAKE_SEG_COUNT }, (_, i) => pointAlongTrail(trail, (i + 1) * SNAKE_SEG_GAP));
    // No two segments overlap
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const d = Math.hypot(segs[i].x - segs[j].x, segs[i].y - segs[j].y);
        assert.ok(d >= SNAKE_SEG_GAP * 0.9, `${def.key}: segments ${i} and ${j} too close (${d.toFixed(1)}px)`);
      }
    }

    // No segment overlaps the boss rune or exit portal
    const bossRune = def.props.find((p) => p.type === 'rune' && p.bossRune);
    for (const seg of segs) {
      assert.ok(Math.hypot(seg.x - bossRune.x, seg.y - bossRune.y) >= 260,
        `${def.key}: segment too close to boss rune`);
      for (const portal of def.portals || []) {
        const r = portal.rect;
        const inside = seg.x >= r.x && seg.x <= r.x + r.w && seg.y >= r.y && seg.y <= r.y + r.h;
        assert.equal(inside, false, `${def.key}: segment overlaps exit portal`);
      }
    }
  }
});

test('initial snake trail folds vertically when hitting a narrow chamber wall', () => {
  const w = 10, h = 10;
  const grid = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (
    x === 0 || x === w - 1 || y === 0 || y === h - 1 ? T.DWALL : T.DFLOOR
  )));
  const def = { key: 'Narrow', w, h, grid, colliding: [T.DWALL] };
  const trail = buildInitialSnakeTrail(def, 5 * 128, 3 * 128);
  for (const pt of trail) {
    assert.equal(isTrailPointSafe(def, pt.x, pt.y, SNAKE_WALL_MARGIN), true);
  }
  const ys = new Set(trail.map((p) => p.y));
  assert.ok(ys.size > 1, 'narrow chamber should trigger a vertical fold');
});
