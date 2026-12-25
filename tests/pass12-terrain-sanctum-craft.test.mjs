import test from 'node:test';
import assert from 'node:assert/strict';
import { T, buildLair } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { shouldPlaceOutdoorMoss } from '../src/textures/softTerrain.js';
import { VILLAGE_COTTAGES } from '../src/data/cottageInteriors.js';
import { decorateDioramaDungeon } from '../src/display/softVfx.js';

test('Pass 12: shouldPlaceOutdoorMoss excludes cells adjacent to roads or water on all outdoor maps', () => {
  const grid = [
    [T.GRASS, T.GRASS3, T.GRASS3, T.GRASS, T.GRASS],
    [T.GRASS, T.GRASS3, T.GRASS3, T.PATH,  T.GRASS],
    [T.GRASS, T.GRASS3, T.GRASS,  T.PATH,  T.GRASS],
    [T.WATER, T.GRASS3, T.GRASS,  T.GRASS, T.GRASS3],
    [T.GRASS, T.GRASS,  T.GRASS,  T.GRASS, T.GRASS3],
  ];
  const trees = new Set(['2,1', '4,4']);
  // (2,1) is 1 tile west of T.PATH at (3,1) -> MUST be excluded on non-woodland AND woodland maps
  assert.equal(shouldPlaceOutdoorMoss(grid, trees, 2, 1, { isWoodland: false }), false);
  assert.equal(shouldPlaceOutdoorMoss(grid, trees, 2, 1, { isWoodland: true }), false);
  // (1,3) is 1 tile east of T.WATER at (0,3) -> MUST be excluded
  assert.equal(shouldPlaceOutdoorMoss(grid, trees, 1, 3, { isWoodland: false }), false);
  // (1,0) is clear of both path and water -> allowed on GRASS3
  assert.equal(shouldPlaceOutdoorMoss(grid, trees, 1, 0, { isWoodland: false }), true);
  // (4,4) is a tree cell clear of path and water -> allowed
  assert.equal(shouldPlaceOutdoorMoss(grid, trees, 4, 4, { isWoodland: false }), true);
});

test('Pass 12: VillageSanctum uses stone temple wall caps and C11L separates altar from BossTitan', () => {
  const sanctum = VILLAGE_COTTAGES.VillageSanctum.buildMap();
  assert.equal(sanctum.floorTexture, 'sf_tile_sanctum_marble');
  assert.equal(sanctum.wallFaceTexture, 'sf_tile_sanctum_wall_face');
  assert.equal(sanctum.wallCapTexture, 'diorama_wall_cap');

  const chFinal = CHAPTERS.find((c) => c.lairKey === 'C11L');
  const c11l = buildLair(chFinal);
  const altar = c11l.props.find((p) => p.type === 'sanctum_altar');
  const bossRune = c11l.props.find((p) => p.bossRune);
  assert.ok(altar, 'C11L should include sanctum_altar');
  assert.ok(bossRune, 'C11L should include bossRune');
  assert.ok(c11l.boss.y - altar.y >= 320, `Boss (${c11l.boss.y}) should clear north altar (${altar.y}) by >=320px`);
  assert.ok(bossRune.y - c11l.boss.y >= 500, `Boss rune (${bossRune.y}) should stay well south of Boss (${c11l.boss.y})`);
});

test('Pass 12: decorateDioramaDungeon skips sewer grates and cracked masonry on Royal Sanctum marble floors', () => {
  const chFinal = CHAPTERS.find((c) => c.lairKey === 'C11L');
  const c11l = buildLair(chFinal);
  const placedKeys = [];
  const fakeImg = () => ({
    setDisplaySize() { return this; },
    setTint() { return this; },
    setAlpha() { return this; },
    setDepth() { return this; },
    setTintMode() { return this; },
  });
  const fakeScene = {
    textures: { exists: () => true },
    add: {
      image: (_x, _y, key) => {
        placedKeys.push(key);
        return fakeImg();
      },
    },
  };
  decorateDioramaDungeon(fakeScene, c11l);
  assert.equal(placedKeys.includes('sf_floor_grate'), false, 'Sanctum marble should have no floor grates');
  assert.equal(placedKeys.includes('sf_wall_cracked'), false, 'Sanctum marble should have no cracked dungeon walls');
  assert.equal(placedKeys.includes('diorama_rug'), true, 'Sanctum keeps royal throne rug');
});
