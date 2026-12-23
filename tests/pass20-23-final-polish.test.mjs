// ============================================================
// Passes 20 -> 23 (Milestones 40-43) Final Polish Unit Tests
// - M40: 5 new WebP exports, ANIM_IMAGES registration, 11-landmark Island WorldMap
// - M41: Directional hero lantern cone geometry across all 4 facings
// - M42: 5-Biome Boss Rush arena themes (progressive braziers + Crimson Supply Cache)
// - M43: Pure contextual first-encounter action ribbons & Save v2 isolation
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { computeLanternConeGeometry } from '../src/display/phaser4Fx.js';
import { BOSS_RUSH_STAGE_THEMES, getBossRushStageTheme } from '../src/core/bossRush.js';
import {
  ACTION_RIBBON_STORAGE_KEY,
  ACTION_RIBBONS,
  evaluateContextualRibbon,
  loadSeenRibbons,
  markRibbonSeen,
} from '../src/core/actionRibbons.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ANIM_DIR = join(ROOT, 'public', 'anim');

// 1. M40-M42 Official WebP exports & ANIM_IMAGES registration
test('all 5 M40-M42 official WebP sprites exist on disk and are registered in ANIM_IMAGES', () => {
  const keys = [
    ['sf_castle_large', 'sf_castle_large.webp'],
    ['sf_pennant', 'sf_pennant.webp'],
    ['sf_supply_crates', 'sf_supply_crates.webp'],
    ['sf_chest_red', 'sf_chest_red.webp'],
    ['sf_item_potion_green', 'sf_item_potion_green.webp'],
  ];
  for (const [key, file] of keys) {
    assert.ok(Object.prototype.hasOwnProperty.call(ANIM_IMAGES, key), `Missing ANIM_IMAGES.${key}`);
    assert.ok(ANIM_IMAGES[key].endsWith(file), `ANIM_IMAGES.${key} should end with ${file}`);
    const fullPath = join(ANIM_DIR, file);
    assert.ok(existsSync(fullPath), `Missing file ${fullPath}`);
    assert.ok(statSync(fullPath).size > 2048, `${file} should be a non-trivial lossless WebP`);
  }
});

// 2. M40 Title Screen & 11-Chapter Island WorldMap source contracts
test('Title screen preserves all core IDs and wires sf_castle_large crest', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const id of ['title', 'title-crest-img', 'btn-start', 'btn-new', 'btn-boss-rush', 'btn-hardcore-toggle', 'btn-classroom-toggle', 'btn-ta-open', 'classroom-drawer']) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing id="${id}"`);
  }
  assert.ok(html.includes('sf_castle_large.webp'), 'Title crest should reference sf_castle_large.webp');
});

test('WorldMap covers all 11 chapters with painted island sea coastline and Part II landmarks', () => {
  const wmSrc = readFileSync(join(ROOT, 'src/ui/WorldMap.js'), 'utf8');
  assert.ok(wmSrc.includes('wm-island-land'), 'WorldMap should render sculpted island coastline');
  assert.ok(wmSrc.includes('url(#wm-sea)'), 'WorldMap should render Koholint sea backdrop');
  assert.ok(wmSrc.includes('anim/sf_stone_pillars.webp'), 'WorldMap missing Ch.9-10 pillars art');
  assert.ok(wmSrc.includes('anim/sf_astral_tower.webp'), 'WorldMap missing Ch.10 observatory art');
  assert.ok(wmSrc.includes('anim/sf_castle_large.webp'), 'WorldMap missing Ch.11 royal sanctum art');
  const match = wmSrc.match(/WORLD_MAP_ILLUSTRATIONS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(match, 'WORLD_MAP_ILLUSTRATIONS export missing');
  const entryCount = (match[1].match(/\['/g) || []).length;
  assert.ok(entryCount >= 11, `Expected >= 11 map illustrations, got ${entryCount}`);
});

// 3. M41 Directional Hero Lantern Cone Geometry
test('computeLanternConeGeometry aligns tip vector accurately across all 4 facings', () => {
  const r = computeLanternConeGeometry(500, 400, 'right', 300, 0.5);
  assert.ok(r.tipX > 790 && Math.abs(r.tipY - 400) < 1e-6);

  const l = computeLanternConeGeometry(500, 400, 'left', 300, 0.5);
  assert.ok(l.tipX < 210 && Math.abs(l.tipY - 400) < 1e-6);

  const u = computeLanternConeGeometry(500, 400, 'up', 300, 0.5);
  assert.ok(Math.abs(u.tipX - 500) < 1e-6 && u.tipY < 110);

  const d = computeLanternConeGeometry(500, 400, 'down', 300, 0.5);
  assert.ok(Math.abs(d.tipX - 500) < 1e-6 && d.tipY > 690);
});

// 4. M42 / M51 / M78 7-Biome Pantheon Boss Rush Arena Themes
test('getBossRushStageTheme covers stages 1..7 with progressive braziers and intermission caches', () => {
  assert.equal(BOSS_RUSH_STAGE_THEMES.length, 7);
  assert.equal(getBossRushStageTheme(1).brazierLitCount, 1);
  assert.equal(getBossRushStageTheme(2).brazierLitCount, 2);
  assert.equal(getBossRushStageTheme(3).brazierLitCount, 2);
  assert.equal(getBossRushStageTheme(3).spawnsSupplyCache, true);
  assert.equal(getBossRushStageTheme(4).brazierLitCount, 3);
  assert.equal(getBossRushStageTheme(5).brazierLitCount, 3);
  assert.equal(getBossRushStageTheme(5).spawnsSupplyCache, true);
  assert.equal(getBossRushStageTheme(6).brazierLitCount, 4);
  assert.equal(getBossRushStageTheme(7).brazierLitCount, 4);
  // Clamping safety
  assert.equal(getBossRushStageTheme(0).stage, 1);
  assert.equal(getBossRushStageTheme(99).stage, 7);
});

// 5. M43 Contextual First-Encounter Action Ribbons & Save v2 Isolation
test('evaluateContextualRibbon fires each of the 4 tips once and persists outside Save v2', () => {
  const storeMap = new Map();
  const mockStorage = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => { storeMap.set(k, String(v)); },
  };
  const seen = loadSeenRibbons(mockStorage);
  assert.equal(seen.size, 0);

  // Spike trap -> feather_jump
  const r1 = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    spikeTraps: [{ x: 250, y: 100 }],
    seenSet: seen,
  });
  assert.equal(r1?.id, 'feather_jump');
  assert.equal(markRibbonSeen(r1.id, seen, mockStorage), true);
  assert.equal(markRibbonSeen(r1.id, seen, mockStorage), false);

  // Unlit brazier -> astral_bow
  const r2 = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    spikeTraps: [{ x: 250, y: 100 }],
    braziers: [{ x: 400, y: 120, lit: false }],
    seenSet: seen,
  });
  assert.equal(r2?.id, 'astral_bow');
  markRibbonSeen(r2.id, seen, mockStorage);

  // Incoming projectile -> shield_parry (only when not already shielding)
  const blockedWhenShielding = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    shielding: true,
    projectiles: [{ x: 240, y: 100, reflected: false }],
    seenSet: seen,
  });
  assert.equal(blockedWhenShielding, null);

  const r3 = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    shielding: false,
    projectiles: [{ x: 240, y: 100, reflected: false }],
    seenSet: seen,
  });
  assert.equal(r3?.id, 'shield_parry');
  markRibbonSeen(r3.id, seen, mockStorage);

  // Nearby barrel -> barrel_lift
  const r4 = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    breakables: [{ kind: 'barrel', broken: false, x: 220, y: 100 }],
    seenSet: seen,
  });
  assert.equal(r4?.id, 'barrel_lift');
  markRibbonSeen(r4.id, seen, mockStorage);

  // Nearby timed switch -> boomerang
  const r5 = evaluateContextualRibbon({
    playerX: 100,
    playerY: 100,
    timedSwitches: [{ x: 220, y: 100, completed: false }],
    seenSet: seen,
  });
  assert.equal(r5?.id, 'boomerang');
  markRibbonSeen(r5.id, seen, mockStorage);

  // Reload from mockStorage -> all persisted under pyquest:ribbons:v1, zero Save v2 keys written
  const reloaded = loadSeenRibbons(mockStorage);
  assert.equal(reloaded.size, Object.keys(ACTION_RIBBONS).length);
  assert.ok(storeMap.has(ACTION_RIBBON_STORAGE_KEY));
  assert.equal(storeMap.has('pyquest:save:v2'), false);
});

// 6. WorldScene line-count discipline (< 1280 lines)
test('WorldScene.js stays safely under the 1280-line architecture cap', () => {
  const lines = readFileSync(join(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(lines < 1280, `WorldScene.js grew to ${lines} lines (>= 1280 cap)`);
});
