import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeWaterOverPathAlpha } from '../src/textures/softTerrain.js';
import { T, buildForest, buildField } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { resolveCoinDropTier, resolveHeroGearTier } from '../src/core/relics.js';

const ROOT = resolve(import.meta.dirname, '..');
const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

test('Pass 17: computeWaterOverPathAlpha preserves pond/seafoam/bank and clears grass over T.PATH corners', () => {
  // Dual cell with water at BL (mask=1) and path at TR+BR (pathMask=6):
  // - Inside water at BL corner (u=0, v=1): bW=1 -> alpha=1
  assert.equal(computeWaterOverPathAlpha(0, 1, 1, 6), 1);
  // - Along water/bank lip (bW >= 0.45): alpha=1
  assert.equal(computeWaterOverPathAlpha(0.2, 0.85, 1, 6), 1);
  // - On pure T.PATH corner (u=1, v=0 -> bW=0, bP=1): alpha=0 (no green grass block over road!)
  assert.equal(computeWaterOverPathAlpha(1, 0, 1, 6), 0);
  // - On non-path grass corner (u=0, v=0 -> bW=0, bP=0): alpha=1 (grass stays opaque!)
  assert.equal(computeWaterOverPathAlpha(0, 0, 1, 6), 1);
  // - Pure interior water (mask=15): always 1
  assert.equal(computeWaterOverPathAlpha(0.5, 0.5, 15, 0), 1);
});

test('Pass 17: zero interior trees, bushes, or mushrooms sit on T.PATH or water tiles across Ch. 2-11 outdoor maps', () => {
  for (const ch of CHAPTERS) {
    if (ch.id === 1) continue; // Ch. 1 Village is frozen by check-visual-invariants.mjs
    const def = ch.id === 2 ? buildForest(ch) : buildField(ch);
    const isOutdoor = !def.grid.some((row) => row.includes(T.DFLOOR) || row.includes(T.DWALL));
    if (!isOutdoor) continue;

    for (const pr of def.props) {
      if (pr.type !== 'tree' && pr.type !== 'bush' && pr.type !== 'shroom') continue;
      const tx = Math.floor(pr.x / 128);
      const ty = Math.floor(pr.y / 128);
      // Skip perimeter border trees
      if (pr.type === 'tree' && (tx <= 0 || ty <= 0 || tx >= def.w - 1 || ty >= def.h - 1)) continue;
      const cell = def.grid[ty]?.[tx];
      assert.notEqual(cell, T.PATH, `${def.key}: ${pr.type} at (${tx},${ty}) should not sit on T.PATH`);
      assert.equal(isWater(cell), false, `${def.key}: ${pr.type} at (${tx},${ty}) should not sit in water`);
    }
  }
});

test('Pass 18: all 8 official landmark, gem, and HUD gear tier assets exist on disk and are registered', () => {
  for (const key of ['sf_astral_tower', 'sf_stone_pillars', 'sf_loot_gem_green', 'sf_loot_gem_red']) {
    assert.ok(ANIM_IMAGES[key], `missing ANIM_IMAGES.${key}`);
    const rel = ANIM_IMAGES[key].replace(/^\.\//, '');
    const full = resolve(ROOT, 'public', rel);
    assert.ok(existsSync(full) && statSync(full).size > 1000, `missing exported WebP ${full}`);
  }
  for (const png of [
    'sf_ui_icon_sword_2.png',
    'sf_ui_icon_sword_3.png',
    'sf_ui_icon_shield_2.png',
    'sf_ui_icon_shield_3.png',
  ]) {
    const full = resolve(ROOT, 'public/anim', png);
    assert.ok(existsSync(full) && statSync(full).size > 500, `missing HUD gear icon ${full}`);
  }

  // Verify Ch. 4 Star-Chart Tower Plateau places the new painted astral_tower landmark
  const c4f = buildField(CHAPTERS.find((c) => c.id === 4));
  assert.ok(c4f.props.some((p) => p.type === 'astral_tower'), 'C4F should place an astral_tower landmark');
  const forest = buildForest(CHAPTERS.find((c) => c.id === 2));
  assert.ok(forest.props.some((p) => p.type === 'stone_pillars'), 'Forest should place a stone_pillars landmark');
});

test('Pass 18: resolveCoinDropTier & resolveHeroGearTier scale deterministically', () => {
  assert.equal(resolveCoinDropTier(1).textureKey, 'sf_loot_coin');
  assert.equal(resolveCoinDropTier(2).textureKey, 'sf_loot_gem_green');
  assert.equal(resolveCoinDropTier(3).textureKey, 'sf_loot_gem_green');
  assert.equal(resolveCoinDropTier(5).textureKey, 'sf_loot_gem_red');

  const early = resolveHeroGearTier({ current: 1, progress: {}, relics: new Set(), chests: new Set() });
  assert.deepEqual(early, {
    swordTier: 1,
    shieldTier: 1,
    swordIcon: 'sf_ui_icon_sword.png',
    shieldIcon: 'sf_ui_icon_shield.png',
  });

  const mid = resolveHeroGearTier({ current: 4, progress: {}, relics: new Set(), chests: new Set(['chest_ch2']) });
  assert.equal(mid.swordTier, 2);
  assert.equal(mid.shieldTier, 2);
  assert.equal(mid.swordIcon, 'sf_ui_icon_sword_2.png');
  assert.equal(mid.shieldIcon, 'sf_ui_icon_shield_2.png');

  const endgame = resolveHeroGearTier({
    current: 1,
    progress: {},
    relics: new Set(['solar_amulet', 'lunar_astrolabe']),
    chests: new Set(),
  });
  assert.equal(endgame.swordTier, 3);
  assert.equal(endgame.shieldTier, 3);
  assert.equal(endgame.swordIcon, 'sf_ui_icon_sword_3.png');
  assert.equal(endgame.shieldIcon, 'sf_ui_icon_shield_3.png');
});
