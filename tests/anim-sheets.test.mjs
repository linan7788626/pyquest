import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIM_SHEETS, ANIM_IMAGES, ANIM_KEYS,
  loadAnimSheets, createAnimSheetAnims, HERO_DIR_MAP,
} from '../src/assets/animSheets.js';
import { TS_SHEETS, TS_IMAGES, TS_TILESETS } from '../src/assets/ts.js';
import { VFX_KEYS } from '../src/assets/vfx.js';
import { NLI_TERRAIN_ASSETS } from '../src/textures/nliGroundProfiles.js';

const MOUNTS = [
  { pageURL: 'https://game.test/', root: '/anim/' },
  { pageURL: 'https://game.test/pyquest/', root: '/pyquest/anim/' },
];

test('animated sheet keys do not collide with frozen TS, VFX, or native terrain keys', () => {
  const existing = new Set([
    ...Object.keys(TS_SHEETS),
    ...Object.keys(TS_IMAGES),
    ...Object.keys(TS_TILESETS),
    ...VFX_KEYS,
    ...Object.values(NLI_TERRAIN_ASSETS),
  ]);
  assert.equal(ANIM_KEYS.length, Object.keys(ANIM_SHEETS).length + Object.keys(ANIM_IMAGES).length);
  assert.ok(ANIM_KEYS.length >= 23);
  for (const k of ANIM_KEYS) {
    assert.ok(!existing.has(k), `Anim key collides with existing asset: ${k}`);
  }
});

for (const { pageURL, root } of MOUNTS) {
  test(`every anim URL resolves under ${root} (page ${pageURL})`, () => {
    const entries = [];
    loadAnimSheets({
      load: {
        spritesheet: (key, url) => entries.push({ key, url }),
        image: (key, url) => entries.push({ key, url }),
      },
    });
    assert.equal(entries.length, ANIM_KEYS.length);
    for (const { key, url } of entries) {
      const resolved = new URL(url, pageURL);
      assert.ok(
        resolved.pathname.startsWith(root),
        `${key}: URL "${url}" escaped ${root} (resolved ${resolved.href})`,
      );
    }
  });
}

test('createAnimSheetAnims registers 4-dir hero and 6 enemy animations when textures exist', () => {
  const created = new Map();
  const scene = {
    textures: { exists: () => true },
    anims: {
      exists: (k) => created.has(k),
      generateFrameNumbers: (sheet, cfg) => ({ sheet, ...cfg }),
      create: (cfg) => created.set(cfg.key, cfg),
    },
  };
  createAnimSheetAnims(scene);
  Object.values(HERO_DIR_MAP).forEach((dir, idx) => {
    assert.ok(created.has(`sf_hero_idle_${dir}`), `missing idle ${dir}`);
    const idleFrames = created.get(`sf_hero_idle_${dir}`).frames;
    assert.equal(idleFrames.length, 6, `idle ${dir} should be 6-step ping-pong breathing`);
    assert.deepEqual(
      idleFrames.map((f) => f.frame),
      [idx * 4, idx * 4 + 1, idx * 4 + 2, idx * 4 + 3, idx * 4 + 2, idx * 4 + 1],
      `idle ${dir} should ping-pong across 4 calibrated breath poses`,
    );
    assert.equal(idleFrames[0].duration, 760, `idle ${dir} rest hold duration`);
    assert.equal(idleFrames[3].duration, 420, `idle ${dir} crest hold duration`);
    assert.ok(created.has(`sf_hero_walk_${dir}`), `missing walk ${dir}`);
    assert.ok(created.has(`sf_hero_attack_${dir}`), `missing attack ${dir}`);
    assert.ok(created.has(`sf_hero_hurt_${dir}`), `missing hurt ${dir}`);
    assert.ok(created.has(`sf_hero_shield_${dir}`), `missing shield ${dir}`);
    assert.ok(created.has(`sf_hero_push_${dir}`), `missing push ${dir}`);
    assert.equal(created.get(`sf_hero_push_${dir}`).frames.length, 4, `push ${dir} should be 4 frames`);
    assert.ok(created.has(`sf_hero_lift_${dir}`), `missing lift ${dir}`);
    assert.ok(created.has(`sf_hero_bow_${dir}`), `missing bow ${dir}`);
    assert.ok(created.has(`sf_hero_jump_${dir}`), `missing jump ${dir}`);
    assert.ok(created.has(`sf_hero_swim_${dir}`), `missing swim ${dir}`);
  });
  assert.ok(created.has('sf_hero_defeat'), 'missing hero defeat anim');
  for (const enemy of ['mushroom', 'slime', 'bat', 'goblin', 'boar', 'skeleton', 'mage']) {
    assert.ok(created.has(`sf_enemy_${enemy}_idle`), `missing ${enemy} idle`);
    assert.ok(created.has(`sf_enemy_${enemy}_move`), `missing ${enemy} move`);
    assert.ok(created.has(`sf_enemy_${enemy}_hurt`), `missing ${enemy} hurt`);
  }
  assert.ok(created.has('sf_boss_knight_idle'));
  assert.ok(created.has('sf_boss_knight_walk'));
  assert.equal(created.get('sf_boss_knight_walk').frames.length, 4, 'boss knight walk should be 4-frame stride');
  assert.ok(created.has('sf_boss_knight_guard'));
  assert.ok(created.has('sf_boss_knight_slash'));
  assert.ok(created.has('sf_boss_knight_stagger'));
  for (const k of [
    'sf_enemy_mushroom_attack', 'sf_enemy_goblin_attack',
    'sf_enemy_boar_telegraph', 'sf_enemy_boar_charge',
    'sf_enemy_skeleton_attack',
    'sf_boss_golem_idle', 'sf_boss_golem_walk', 'sf_boss_golem_windup',
    'sf_boss_golem_slam', 'sf_boss_golem_hurt', 'sf_boss_golem_crumble',
    'sf_elder_idle', 'sf_elder_talk',
    'sf_waterfall', 'sf_shoreline', 'sf_butterfly_flap',
    'sf_enemy_boar_move_south', 'sf_enemy_boar_move_north',
    'sf_enemy_goblin_move_south', 'sf_enemy_goblin_attack_north',
    'sf_enemy_skeleton_move_south', 'sf_enemy_skeleton_attack_north',
    'sf_boss_knight_walk_south', 'sf_boss_knight_slash_north',
    'sf_fx_slash_arc', 'sf_fx_bomb_explosion', 'sf_fx_bush_leaves',
    'sf_fx_water_splash', 'sf_fx_pickup_sparkle', 'sf_beach_shore',
    'sf_shopkeeper_idle', 'sf_shopkeeper_talk',
    'sf_blacksmith_idle', 'sf_blacksmith_talk',
    'sf_villager_idle', 'sf_villager_talk',
    'sf_villager_walk_side', 'sf_villager_walk_south', 'sf_villager_walk_north',
    'sf_guard_idle', 'sf_guard_talk',
    'sf_guard_walk_side', 'sf_guard_walk_south', 'sf_guard_walk_north',
    'sf_elder_walk_side', 'sf_elder_walk_south', 'sf_elder_walk_north',
    'sf_enemy_mage_attack', 'sf_enemy_mage_move_south', 'sf_enemy_mage_attack_north',
    'sf_brazier_flame', 'sf_fx_arcane_orb',
  ]) {
    assert.ok(created.has(k), `missing anim ${k}`);
  }
  for (const k of [
    'sf_tile_mountain_slate', 'sf_tile_beach_sand',
    'sf_palm_tree', 'sf_beach_driftwood',
    'sf_forest_hollow_log', 'sf_forest_glow_shrooms', 'sf_forest_shrine',
    'sf_mountain_cave_arch', 'sf_mountain_minecart',
    'sf_hud_heart_half', 'sf_ui_panel_stone', 'sf_ui_btn_slot',
    'sf_ui_minimap_frame', 'sf_ui_bar_track',
    'sf_npc_shopkeeper_4f', 'sf_npc_blacksmith_4f', 'sf_npc_villager_4f',
    'sf_tile_interior_wood', 'sf_tile_interior_wall_face', 'sf_tile_interior_wall_cap',
    'sf_interior_hearth', 'sf_interior_bookshelf', 'sf_interior_counter',
    'sf_interior_bed', 'sf_interior_table_set', 'sf_interior_doormat',
    'sf_hero_shield_4dir', 'sf_hero_push_4dir',
    'sf_crate_push', 'sf_pressure_plate', 'sf_pressure_plate_pressed', 'sf_item_bomb',
    'sf_ui_btn_settings', 'sf_ui_btn_bag',
    'sf_npc_guard_4f', 'sf_npc_guard_walk_side_4f', 'sf_npc_guard_walk_ns_4f',
    'sf_npc_villager_walk_side_4f', 'sf_npc_villager_walk_ns_4f',
    'sf_tile_interior_stone', 'sf_forge_furnace', 'sf_forge_anvil',
    'sf_weapon_rack', 'sf_inn_stove', 'sf_potted_plant',
    'sf_hero_lift_4dir', 'sf_floor_spikes', 'sf_item_potion', 'sf_quest_key',
    'sf_hero_bow_4dir', 'sf_hero_jump_4dir', 'sf_hero_swim_4dir',
    'sf_npc_elder_walk_side_4f', 'sf_npc_elder_walk_ns_4f',
    'sf_enemy_mage', 'sf_enemy_mage_ns', 'sf_brazier_lit_3f', 'sf_vfx_arcane_orb_3f',
    'sf_portrait_hero', 'sf_portrait_elder', 'sf_portrait_shopkeeper',
    'sf_portrait_blacksmith', 'sf_portrait_villager', 'sf_portrait_guard',
    'sf_tile_sanctum_marble', 'sf_tile_sanctum_wall_face',
    'sf_sanctum_altar', 'sf_sanctum_window', 'sf_sanctum_statue', 'sf_sanctum_pillar',
    'sf_brazier_unlit', 'sf_item_bow',
  ]) {
    assert.ok(ANIM_KEYS.includes(k), `missing P5/M16/M17/M18/M19/M20 asset key ${k}`);
  }
});
