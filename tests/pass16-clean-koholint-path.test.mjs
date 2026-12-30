import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHAPTERS } from '../src/data/chapters.js';
import { buildVillage } from '../src/data/maps.js';
import { drawSoftFantasyOutdoor } from '../src/textures/softTerrain.js';

const ROOT = resolve(import.meta.dirname, '..');

function makeMockCanvas(usedSources) {
  const ctx = {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    rect() {},
    clip() {},
    fill() {},
    fillRect() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    createPattern(img) {
      if (img?.__assetKey) usedSources.push(img.__assetKey);
      return { __patternOf: img?.__assetKey || 'canvas' };
    },
    drawImage(img) {
      if (img?.__assetKey) usedSources.push(img.__assetKey);
    },
  };
  return {
    width: 0,
    height: 0,
    getContext() {
      return ctx;
    },
  };
}

function makeFakeSoftAssets() {
  const mkImg = (key, w = 512, h = 512) => ({ __assetKey: key, width: w, height: h });
  return {
    meadow: mkImg('sf_meadow'),
    forest: mkImg('sf_forest'),
    dirt: mkImg('sf_dirt'),
    cobble: mkImg('sf_cobble'),
    water: mkImg('sf_water'),
    cliffBank: mkImg('sf_cliff_bank', 256, 128),
    autotilePath: mkImg('sf_autotile_path', 320, 320),
    autotileCliff: mkImg('sf_autotile_cliff', 320, 320),
    grassTuft: mkImg('sf_grass_tuft', 64, 64),
    mountainSlate: mkImg('sf_tile_mountain_slate'),
    beachSand: mkImg('sf_tile_beach_sand'),
    flowers: [],
    rockMoss: null,
    rockSmall: null,
    wangGrassDirt: mkImg('sf_wang_grass_dirt', 1024, 1024),
    wangGrassWater: mkImg('sf_wang_grass_water', 1024, 1024),
    wangSandWater: mkImg('sf_wang_sand_water', 1024, 1024),
    wangGrassSand: mkImg('sf_wang_grass_sand', 1024, 1024),
    wangGrassMoss: mkImg('sf_wang_grass_moss', 1024, 1024),
  };
}

test('Pass 16: clean Koholint packed-earth Wang sheet & dirt tile exist and stay compact', () => {
  const wangPath = resolve(ROOT, 'public/anim/sf_wang_grass_dirt.webp');
  const dirtPath = resolve(ROOT, 'public/vfx/terrain_dirt.jpg');
  assert.ok(existsSync(wangPath), 'missing public/anim/sf_wang_grass_dirt.webp');
  assert.ok(existsSync(dirtPath), 'missing public/vfx/terrain_dirt.jpg');

  const wangBytes = statSync(wangPath).size;
  const dirtBytes = statSync(dirtPath).size;
  assert.ok(wangBytes > 2000 && wangBytes < 550 * 1024, `expected compact storybook path Wang WebP (<550 KB), got ${wangBytes} bytes`);
  assert.ok(dirtBytes > 2000, `expected valid terrain_dirt.jpg, got ${dirtBytes} bytes`);
});

test('Pass 16: drawSoftFantasyOutdoor draws clean packed-earth roads with zero cobble or 9-slice stone clutter', () => {
  const prevDoc = globalThis.document;
  try {
    // 1. Wang Overworld (Nova Village)
    const villageUsed = [];
    globalThis.document = { createElement: () => makeMockCanvas(villageUsed) };
    const villageCtx = makeMockCanvas(villageUsed).getContext('2d');
    const villageDef = buildVillage(CHAPTERS[0]);
    drawSoftFantasyOutdoor(villageCtx, villageDef, { material: 'grass', base: '#6ca848' }, makeFakeSoftAssets());

    assert.ok(villageUsed.includes('sf_wang_grass_dirt'), 'Village should draw sf_wang_grass_dirt');
    assert.equal(villageUsed.filter((k) => k === 'sf_cobble').length, 0, 'Village roads must not overlay sf_cobble');
    assert.equal(villageUsed.filter((k) => k === 'sf_autotile_path').length, 0, 'Village roads must not draw sf_autotile_path');

    // 2. Alpine Highland (C4F) with full Wang assets uses clean sf_wang_grass_dirt + zero cobble clutter
    const alpineWangUsed = [];
    globalThis.document = { createElement: () => makeMockCanvas(alpineWangUsed) };
    const alpineWangCtx = makeMockCanvas(alpineWangUsed).getContext('2d');
    const c4Def = CHAPTERS[3].buildField(CHAPTERS[3]);
    drawSoftFantasyOutdoor(alpineWangCtx, c4Def, { material: 'grass', base: '#778d71' }, makeFakeSoftAssets());

    assert.ok(alpineWangUsed.includes('sf_wang_grass_dirt'), 'Alpine C4F should render clean P2.6 Wang packed-earth roads');
    assert.equal(alpineWangUsed.filter((k) => k === 'sf_cobble').length, 0, 'Alpine roads must not overlay sf_cobble');
    assert.equal(alpineWangUsed.filter((k) => k === 'sf_autotile_path').length, 0, 'Alpine roads must not stamp sf_autotile_path');

    // 3. Non-Wang fallback (wangGrassDirt absent) uses calm packed-earth sf_dirt with zero cobble clutter
    const fallbackUsed = [];
    globalThis.document = { createElement: () => makeMockCanvas(fallbackUsed) };
    const fallbackCtx = makeMockCanvas(fallbackUsed).getContext('2d');
    const fallbackSoft = { ...makeFakeSoftAssets(), wangGrassDirt: null };
    drawSoftFantasyOutdoor(fallbackCtx, c4Def, { material: 'stone', base: '#607080' }, fallbackSoft);

    assert.ok(fallbackUsed.includes('sf_dirt'), 'Non-Wang fallback should draw calm packed-earth sf_dirt');
    assert.equal(fallbackUsed.filter((k) => k === 'sf_cobble').length, 0, 'Fallback roads must not overlay sf_cobble');
    assert.equal(fallbackUsed.filter((k) => k === 'sf_autotile_path').length, 0, 'Fallback roads must not stamp sf_autotile_path');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});
