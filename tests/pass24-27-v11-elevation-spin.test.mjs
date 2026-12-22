// ============================================================
// Passes 24 -> 27 (Milestones 44-47) Unit Test Suite
// - M44: 10 new v1.1.0 WebP exports, 4-biome Wang terrain predicates
// - M45: 1-way jumpable south cliff ledges & bridged chasm rope bridges
// - M46: Hold-J Hurricane Spin-Charge state, 9th bounty & Live Code Lab
// - M47: .gitignore & vite.config.js bundle hygiene for public/assets/diorama/
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import {
  shouldPlaceAlpineSlate,
  isCottageStoneSuperCell,
  isSanctumMarbleSuperCell,
} from '../src/textures/softTerrain.js';
import {
  LEDGE_PUSH_HOLD_MS,
  evaluateSouthLedgeHop,
  stepLedgeHop,
} from '../src/core/elevationLedges.js';
import {
  SPIN_CHARGE_HOLD_MS,
  computeSpinChargeState,
} from '../src/core/zeldaActions.js';
import { BOUNTIES, unlockBounty } from '../src/core/bounties.js';
import { T, carveSafeAbyssChasms, buildForest, buildField } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ANIM_DIR = join(ROOT, 'public', 'anim');

test('M44-M45: all 10 official v1.1.0 WebP sprites exist on disk and are registered in ANIM_IMAGES', () => {
  const keys = [
    ['sf_wang_grass_slate', 'sf_wang_grass_slate.webp'],
    ['sf_wang_dirt_slate', 'sf_wang_dirt_slate.webp'],
    ['sf_wang_floor_marble', 'sf_wang_floor_marble.webp'],
    ['sf_wang_wood_stone', 'sf_wang_wood_stone.webp'],
    ['sf_cliff_ledge_south', 'sf_cliff_ledge_south.webp'],
    ['sf_cliff_face', 'sf_cliff_face.webp'],
    ['sf_cliff_corner_sw', 'sf_cliff_corner_sw.webp'],
    ['sf_cliff_waterfall', 'sf_cliff_waterfall.webp'],
    ['sf_bridge_rope_h', 'sf_bridge_rope_h.webp'],
    ['sf_bridge_rope_v', 'sf_bridge_rope_v.webp'],
  ];
  for (const [key, file] of keys) {
    assert.ok(Object.prototype.hasOwnProperty.call(ANIM_IMAGES, key), `Missing ANIM_IMAGES.${key}`);
    assert.ok(ANIM_IMAGES[key].endsWith(file));
    const fullPath = join(ANIM_DIR, file);
    assert.ok(existsSync(fullPath), `Missing exported file ${fullPath}`);
    assert.ok(statSync(fullPath).size > 2048, `${file} should be a non-empty lossless WebP`);
  }
});

test('M44: Alpine slate, Cottage Wood<->Stone, and Sanctum Marble Wang predicates stay boundary-safe', () => {
  const ch4 = CHAPTERS.find((c) => c.id === 4);
  const c4f = buildField(ch4);
  let slateHits = 0;
  for (let y = 0; y < c4f.h; y++) {
    for (let x = 0; x < c4f.w; x++) {
      if (shouldPlaceAlpineSlate(c4f, x, y)) {
        slateHits++;
        assert.notEqual(c4f.grid[y][x], T.PATH, 'Alpine slate must never overwrite T.PATH');
        assert.notEqual(c4f.grid[y][x], T.WATER, 'Alpine slate must never overwrite T.WATER');
      }
    }
  }
  assert.ok(slateHits > 0, 'C4F should have at least one Alpine slate outcrop cell');
  assert.equal(shouldPlaceAlpineSlate({ key: 'Village', w: 10, h: 10, grid: [[T.GRASS4]] }, 0, 0), false);

  assert.equal(isCottageStoneSuperCell('VillageInn', 3, 0), true);
  assert.equal(isCottageStoneSuperCell('VillageInn', 1, 2), false);
  assert.equal(isCottageStoneSuperCell('VillageSmithy', 2, 2), true);
  assert.equal(isCottageStoneSuperCell('VillageSmithy', 6, 2), false);

  assert.equal(isSanctumMarbleSuperCell('VillageSanctum', 7, 6, 3, 2), true);
  assert.equal(isSanctumMarbleSuperCell('VillageSanctum', 7, 6, 0, 2), false);
  assert.equal(isSanctumMarbleSuperCell('BossRush', 12, 9, 6, 4), true);
});

test('M45: 1-way south cliff ledges hop downward after hold threshold and reject northward climb-back', () => {
  const ledges = [{ id: 'l1', x: 500, y: 600, w: 256 }];

  // Approaching from South (heroY > ledge.y) must never trigger even when pushing North or South
  const fromSouth = evaluateSouthLedgeHop({ heroX: 500, heroY: 660, moveY: 1, ledges, prevHoldMs: 200, dtMs: 32 });
  assert.equal(fromSouth.triggered, false);
  assert.equal(fromSouth.holdMs, 0);

  // Pushing South from North rim accumulates holdMs then triggers parabolic hop
  const step1 = evaluateSouthLedgeHop({ heroX: 500, heroY: 560, moveY: 1, ledges, prevHoldMs: 0, dtMs: 60 });
  assert.equal(step1.triggered, false);
  assert.ok(step1.holdMs === 60 && step1.holdMs < LEDGE_PUSH_HOLD_MS);

  const step2 = evaluateSouthLedgeHop({ heroX: 500, heroY: 560, moveY: 1, ledges, prevHoldMs: step1.holdMs, dtMs: 60 });
  assert.equal(step2.triggered, false);
  assert.equal(step2.holdMs, 120);

  const step3 = evaluateSouthLedgeHop({ heroX: 500, heroY: 560, moveY: 1, ledges, prevHoldMs: step2.holdMs, dtMs: 40 });
  assert.equal(step3.triggered, true);
  assert.ok(step3.hop.targetY > ledges[0].y + 60);

  // Mid-hop lift > 40 after 4 frames (200ms); end of hop reaches targetY with done=true
  let mid;
  for (let i = 0; i < 4; i++) mid = stepLedgeHop(step3.hop, 50);
  assert.ok(mid.liftPx > 40 && mid.done === false);
  let end;
  for (let i = 0; i < 5; i++) end = stepLedgeHop(step3.hop, 50);
  assert.equal(end.done, true);
  assert.ok(Math.abs(end.y - step3.hop.targetY) < 1e-6);
});

test('M45: carveSafeAbyssChasms spans first safe chasm with walkable rope_bridge and buildForest adds waterfall + ledge', () => {
  const w = 24, h = 20;
  const grid = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? T.DWALL : T.DFLOOR)),
  );
  const def = { key: 'TestLair', w, h, grid, props: [], slimes: [], spawns: { fromField: { x: 12 * 128, y: 17 * 128 } } };
  const carved = carveSafeAbyssChasms(def);
  assert.ok(carved >= 1);
  assert.ok(def.props.some((p) => p.type === 'rope_bridge'), 'Should place walkable rope_bridge over bridged chasm');
  assert.ok(Array.isArray(def.bridgedVoidCells) && def.bridgedVoidCells.length === 2);
  // Bridged middle tiles remain walkable T.DFLOOR while N/S tiles are solid T.VOID
  const [bx, by] = def.bridgedVoidCells[0];
  assert.equal(def.grid[by][bx], T.DFLOOR);
  assert.equal(def.grid[by - 1][bx], T.VOID);
  assert.equal(def.grid[by + 1][bx], T.VOID);

  const forest = buildForest(CHAPTERS[1]);
  assert.ok(forest.props.some((p) => p.type === 'cliff_waterfall_mouth'));
  assert.ok(forest.props.some((p) => p.type === 'cliff_ledge_south'));
  assert.ok(forest.props.some((p) => p.type === 'rope_bridge'));
});

test('M46: Hold-J Hurricane Spin-Charge evaluates progress/ready cleanly and unlocks 9th bounty hurricane_spin', () => {
  const idle = computeSpinChargeState({ holdingAttack: false, chargeStartAt: 1000, nowMs: 1200 });
  assert.equal(idle.charging, false);
  assert.equal(idle.ready, false);

  const half = computeSpinChargeState({ holdingAttack: true, chargeStartAt: 1000, nowMs: 1000 + SPIN_CHARGE_HOLD_MS / 2 });
  assert.equal(half.charging, true);
  assert.equal(half.ready, false);
  assert.ok(half.progress > 0.45 && half.progress < 0.55);

  const ready = computeSpinChargeState({ holdingAttack: true, chargeStartAt: 1000, nowMs: 1000 + SPIN_CHARGE_HOLD_MS });
  assert.equal(ready.ready, true);
  assert.equal(ready.progress, 1);

  assert.equal(BOUNTIES.length, 9);
  const g = { bounties: new Set() };
  assert.ok(unlockBounty(g, 'hurricane_spin'));
  assert.equal(unlockBounty(g, 'hurricane_spin'), null);
});

test('M47: .gitignore and vite.config.js keep public/assets/diorama/ out of git and dist/', () => {
  const gi = readFileSync(join(ROOT, '.gitignore'), 'utf8');
  const vc = readFileSync(join(ROOT, 'vite.config.js'), 'utf8');
  assert.ok(gi.includes('/public/assets/diorama/'));
  assert.ok(vc.includes('prune-sdk-preview-pack'));
  const wsLines = readFileSync(join(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(wsLines < 1280, `WorldScene.js grew to ${wsLines} lines (>= 1280)`);
});
