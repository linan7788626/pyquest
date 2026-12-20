import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUMP_DURATION_MS,
  JUMP_APEX_PX,
  computeJumpState,
  computeArrowSpec,
  doesTileBlockArrow,
  isShallowSwimTile,
  igniteBrazierState,
} from '../src/core/zeldaActions.js';
import { T, buildVillage, buildDungeon, buildCave, buildField, buildLair } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';

test('computeJumpState produces smooth parabolic arc and hazard clearance window', () => {
  const pre = computeJumpState(999, 1000);
  assert.equal(pre.airborne, false);
  assert.equal(pre.zPx, 0);

  const apex = computeJumpState(1000 + JUMP_DURATION_MS / 2, 1000);
  assert.equal(apex.airborne, true);
  assert.ok(Math.abs(apex.zPx - JUMP_APEX_PX) < 0.01);
  assert.equal(apex.clearsGroundHazards, true);
  assert.ok(apex.shadowScale < 0.75);

  const landed = computeJumpState(1000 + JUMP_DURATION_MS, 1000);
  assert.equal(landed.airborne, false);
  assert.equal(landed.zPx, 0);
  assert.equal(landed.shadowScale, 1);
  assert.equal(landed.clearsGroundHazards, false);
});

test('computeArrowSpec and doesTileBlockArrow allow chasm/water crossing and stop on walls', () => {
  const east = computeArrowSpec('right', false);
  assert.ok(east.vx > 0 && east.vy === 0 && east.dmg === 1);
  const northEmp = computeArrowSpec('up', true);
  assert.ok(northEmp.vy < 0 && northEmp.vx === 0 && northEmp.dmg === 2);

  const lairDef = { colliding: [T.DWALL, T.VOID] };
  assert.equal(doesTileBlockArrow(lairDef, T.VOID), false, 'arrow must cross abyssal chasms');
  assert.equal(doesTileBlockArrow(lairDef, T.WATER), false, 'arrow must cross water');
  assert.equal(doesTileBlockArrow(lairDef, T.WATER2), false, 'arrow must cross shallow water');
  assert.equal(doesTileBlockArrow(lairDef, T.DFLOOR), false);
  assert.equal(doesTileBlockArrow(lairDef, T.DWALL), true);
  assert.equal(doesTileBlockArrow(lairDef, undefined), true);
});

test('isShallowSwimTile enables coastal wading strictly on C9F and C11F without altering Village', () => {
  const village = buildVillage(CHAPTERS[0]);
  assert.equal(village.allowShallowSwim, undefined);
  assert.equal(isShallowSwimTile(village, T.WATER2), false);

  const c9f = buildField(CHAPTERS.find((c) => c.id === 9));
  const c11f = buildField(CHAPTERS.find((c) => c.id === 11));
  for (const def of [c9f, c11f]) {
    assert.equal(def.allowShallowSwim, true);
    assert.deepEqual(def.colliding, [T.WATER]);
    assert.equal(isShallowSwimTile(def, T.WATER2), true);
    assert.equal(isShallowSwimTile(def, T.WATER), false);
    const hasShallow = def.grid.some((row) => row.includes(T.WATER2));
    assert.ok(hasShallow, `${def.key} must expose coastal T.WATER2 wading tiles`);
  }
});

test('igniteBrazierState tracks partial and full chamber ignition idempotently', () => {
  const braziers = [
    { id: 'b1', lit: false, litAt: 0 },
    { id: 'b2', lit: false, litAt: 0 },
  ];
  const r1 = igniteBrazierState(braziers, 'b1', 100);
  assert.deepEqual(r1, { ignited: true, allLit: false, litCount: 1, totalCount: 2 });

  const dup = igniteBrazierState(braziers, 'b1', 200);
  assert.equal(dup.ignited, false);
  assert.equal(dup.allLit, false);

  const r2 = igniteBrazierState(braziers, 'b2', 300);
  assert.deepEqual(r2, { ignited: true, allLit: true, litCount: 2, totalCount: 2 });
});

test('Dungeon, Cave, and Ch.7-11 Lairs wire twin Braziers and 7th enemy family mage', () => {
  const dungeon = buildDungeon(CHAPTERS[0]);
  const cave = buildCave(CHAPTERS[1]);
  const c7l = buildLair(CHAPTERS.find((c) => c.id === 7));
  const c11l = buildLair(CHAPTERS.find((c) => c.id === 11));

  for (const def of [dungeon, cave, c7l, c11l]) {
    const count = def.props.filter((p) => p.type === 'brazier').length;
    assert.equal(count, 2, `${def.key} should contain twin unlit dungeon braziers`);
  }
  assert.ok(c7l.slimes.some((s) => s.variant === 'mage'));
  assert.ok(c11l.slimes.some((s) => s.variant === 'mage'));
  const c8f = buildField(CHAPTERS.find((c) => c.id === 8));
  assert.ok(c8f.slimes.some((s) => s.variant === 'mage'));
});
