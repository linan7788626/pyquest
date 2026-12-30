import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { SKILLS, skillStaffIcon } from '../src/core/skills.js';
import { resolveCoinDropTier } from '../src/core/relics.js';
import { COTTAGE_INSPECTABLES, VILLAGE_COTTAGES } from '../src/data/cottageInteriors.js';
import { computeWorldStereoPan, foley } from '../src/audio/foley.js';
import { sfx } from '../src/audio/sfx.js';

const ROOT = process.cwd();

test('Pass 36 (M56): all 15 curated armory, treasure, parchment/mana UI & skill VFX WebP assets exist and are registered', () => {
  const keys = [
    'sf_item_staff_blue',
    'sf_item_staff_red',
    'sf_item_staff_gold',
    'sf_item_armor_white',
    'sf_item_armor_dark',
    'sf_loot_coins_stack_1',
    'sf_loot_coins_stack_2',
    'sf_item_gold_token',
    'sf_prop_banner_blue',
    'sf_tree_sapling',
    'sf_ruins_arch',
    'sf_ui_bar_mana',
    'sf_ui_panel_parchment',
    'sf_vfx_ice_burst',
    'sf_vfx_rock_impact',
  ];
  for (const key of keys) {
    assert.ok(ANIM_IMAGES[key], `Missing ANIM_IMAGES.${key}`);
    const full = join(ROOT, 'public', 'anim', `${key}.webp`);
    assert.ok(existsSync(full), `Missing exported WebP: ${key}.webp`);
    assert.ok(statSync(full).size > 500, `Empty WebP: ${key}.webp`);
  }
});

test('Pass 37 (M57): all 4 Python Chapter Skills map to evolving painted Astral Staff icons and mana bar colors', () => {
  assert.equal(skillStaffIcon(SKILLS.slice_wave), 'sf_item_staff_blue.webp');
  assert.equal(skillStaffIcon(SKILLS.vector_spin), 'sf_item_staff_red.webp');
  assert.equal(skillStaffIcon(SKILLS.starfall_nova), 'sf_item_staff_red.webp');
  assert.equal(skillStaffIcon(SKILLS.bayes_insight), 'sf_item_staff_gold.webp');
  assert.equal(skillStaffIcon(null), 'sf_item_staff_blue.webp');
  for (const sk of Object.values(SKILLS)) {
    assert.ok(typeof sk.barColor === 'string' && sk.barColor.startsWith('#'));
  }
});

test('Pass 38 (M58): resolveCoinDropTier extends cleanly to 8+ coin stacks & 10+ jackpots; new armory inspectables are bilingual', () => {
  assert.equal(resolveCoinDropTier(1).textureKey, 'sf_loot_coin');
  assert.equal(resolveCoinDropTier(2).textureKey, 'sf_loot_gem_green');
  assert.equal(resolveCoinDropTier(5).textureKey, 'sf_loot_gem_red');
  assert.equal(resolveCoinDropTier(8).textureKey, 'sf_loot_coins_stack_1');
  assert.equal(resolveCoinDropTier(10).textureKey, 'sf_loot_coins_stack_2');

  for (const id of ['smithy_astral_armor', 'sanctum_paladin_armor']) {
    const entry = COTTAGE_INSPECTABLES[id];
    assert.ok(entry, `Missing inspectable ${id}`);
    assert.ok(entry.nameZh && entry.nameEn);
    assert.ok(Array.isArray(entry.linesZh) && entry.linesZh.length >= 2);
    assert.ok(Array.isArray(entry.linesEn) && entry.linesEn.length >= 2);
  }
  const smithy = VILLAGE_COTTAGES.VillageSmithy.buildMap();
  const sanctum = VILLAGE_COTTAGES.VillageSanctum.buildMap();
  assert.ok(smithy.props.some((p) => p.type === 'armor_stand' && p.inspectId === 'smithy_astral_armor'));
  assert.ok(sanctum.props.some((p) => p.type === 'armor_stand' && p.inspectId === 'sanctum_paladin_armor'));
  assert.ok(sanctum.props.filter((p) => p.type === 'banner_blue').length >= 2);
});

test('Pass 39 (M59): computeWorldStereoPan clamps cleanly and spatial foley calls remain Node-safe', () => {
  assert.equal(computeWorldStereoPan(500, 500), 0);
  assert.equal(computeWorldStereoPan(820, 500, 640), 0.5);
  assert.equal(computeWorldStereoPan(180, 500, 640), -0.5);
  assert.equal(computeWorldStereoPan(5000, 500, 640), 0.75);
  assert.equal(computeWorldStereoPan(-5000, 500, 640), -0.75);
  assert.equal(computeWorldStereoPan(NaN, 500), 0);
  assert.equal(computeWorldStereoPan(500, undefined), 0);

  assert.equal(foley.play('hit', { pan: 0.4 }), false);
  assert.doesNotThrow(() => {
    sfx.hitEnemy(0.5);
    sfx.potSmash(-0.4);
    sfx.bombBlast(0.3);
    sfx.floorCrumble(-0.2);
    sfx.mimicChomp(0.6);
    sfx.boomerangThrow(-0.5);
  });
});
