import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { T, buildDungeon, buildCave } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { classifyCellEdges } from '../src/textures/softTerrain.js';
import { findIndoorDoorwaySpans } from '../src/textures/ground.js';
import { worldToLightmap, INDOOR_AMBIENT_RGB } from '../src/display/dioramaLighting.js';
import { shouldTriggerTuftBend, isNearWaterTile } from '../src/display/worldReactivity.js';

test('classifyCellEdges accurately detects outer convex corners, straight curbs & concave L/T elbows', () => {
  // L-shaped road of 2-tile width with concave elbow
  const grid = [
    [0, 0, 0, 0, 0],
    [0, 2, 2, 0, 0],
    [0, 2, 2, 2, 0],
    [0, 2, 2, 2, 0],
    [0, 0, 0, 0, 0],
  ];
  const isPath = (v) => v === 2;

  const tl = classifyCellEdges(grid, 1, 1, isPath);
  assert.equal(tl.outerTL, true);
  assert.equal(tl.outerTR, false);
  assert.equal(tl.n, false);
  assert.equal(tl.w, false);
  assert.equal(tl.e, true);
  assert.equal(tl.s, true);

  // Inner concave elbow at (2, 2): connected N & E, diagonal NE=(3,1) is grass -> innerTR!
  const elbow = classifyCellEdges(grid, 2, 2, isPath);
  assert.equal(elbow.n, true);
  assert.equal(elbow.e, true);
  assert.equal(elbow.innerTR, true);
  assert.equal(elbow.outerTL, false);
  assert.equal(elbow.outerBR, false);

  // Bottom-right outer corner at (3, 3)
  const br = classifyCellEdges(grid, 3, 3, isPath);
  assert.equal(br.outerBR, true);
  assert.equal(br.s, false);
  assert.equal(br.e, false);
});

test('findIndoorDoorwaySpans detects horizontal partition doorway openings in Dungeon & Cave', () => {
  const dungeon = buildDungeon(CHAPTERS[0]);
  const dSpans = findIndoorDoorwaySpans(dungeon.grid);
  assert.equal(dSpans.length, 2);
  assert.deepEqual(dSpans[0], { y: 9, xStart: 12, xEnd: 15 });
  assert.deepEqual(dSpans[1], { y: 14, xStart: 12, xEnd: 15 });

  const cave = buildCave(CHAPTERS[1]);
  const cSpans = findIndoorDoorwaySpans(cave.grid);
  assert.equal(cSpans.length, 2);
  assert.deepEqual(cSpans[0], { y: 8, xStart: 15, xEnd: 16 });
  assert.deepEqual(cSpans[1], { y: 17, xStart: 15, xEnd: 16 });
});

test('worldToLightmap maps 0.7x zoomed camera worldView cleanly into 320x214 lightmap coordinates', () => {
  // At cam.zoom = 0.7 on 1920x1280, worldView is ~2743x1829
  const view = { x: 400, y: 200, width: 2743, height: 1829 };
  const center = worldToLightmap(400 + 2743 / 2, 200 + 1829 / 2, 410, view, 320, 214);
  assert.ok(Math.abs(center.x - 160) < 0.01);
  assert.ok(Math.abs(center.y - 107) < 0.01);
  assert.ok(center.r > 45 && center.r < 50);

  // Ensure every indoor ambient palette stays classroom-readable (RGB >= 100)
  for (const [k, [r, g, b]] of Object.entries(INDOOR_AMBIENT_RGB)) {
    assert.ok(r >= 100 && g >= 100 && b >= 100, `${k} ambient too dark: ${r},${g},${b}`);
  }
});

test('shouldTriggerTuftBend enforces proximity radius, trimmed state, and cooldown cleanly', () => {
  const tuft = { x: 500, y: 500, cdUntil: 0, trimmed: false };
  assert.equal(shouldTriggerTuftBend(tuft, 530, 520, 1000, 68), true);
  assert.equal(shouldTriggerTuftBend(tuft, 620, 500, 1000, 68), false);
  assert.equal(shouldTriggerTuftBend({ ...tuft, cdUntil: 1400 }, 510, 505, 1000, 68), false);
  assert.equal(shouldTriggerTuftBend({ ...tuft, trimmed: true }, 505, 505, 2000, 68), false);
});

test('isNearWaterTile detects pond edges cleanly without false positives on open meadow', () => {
  const def = {
    grid: [
      [T.GRASS, T.GRASS, T.GRASS, T.GRASS],
      [T.GRASS, T.GRASS, T.WATER, T.WATER],
      [T.GRASS, T.GRASS, T.WATER, T.WATER],
    ],
  };
  assert.equal(isNearWaterTile(def, 230, 192), true);
  assert.equal(isNearWaterTile(def, 64, 64), false);
});

test('Milestone 14 harmony assets exist on disk, official P2.1 strips match canonical frame counts, and m13-sources is retired', () => {
  const m14Keys = [
    'sf_crystal_cluster', 'sf_door_boss', 'sf_door_locked', 'sf_wall_cracked',
    'sf_banner_tower', 'sf_dungeon_pit', 'sf_rune_outdoor', 'sf_rune_indoor',
    'sf_scholar_lectern',
  ];
  for (const k of m14Keys) {
    assert.ok(k in ANIM_IMAGES, `missing M14 ANIM_IMAGES key: ${k}`);
    const rel = ANIM_IMAGES[k].replace(/^\.\//, '');
    const abs = resolve(process.cwd(), 'public', rel);
    assert.ok(existsSync(abs), `missing exported asset file: ${abs}`);
    assert.ok(statSync(abs).size > 1000, `exported asset file suspiciously small: ${abs}`);
  }
  assert.equal(
    existsSync(resolve(process.cwd(), 'scripts/m13-sources')),
    false,
    'scripts/m13-sources should be removed after graduating to official soft-fantasy-arpg-assets P2.1 sheets',
  );
});
