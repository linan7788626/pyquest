// ============================================================
// Multi-Frame Soft-Fantasy Sprite Sheets & Diorama Props Loader
// Separate from src/assets/ts.js so frozen TS/NLI key contracts stay untouched.
// All URLs route through assetUrl() for `/` and `/pyquest/` dual-mount parity.
// ============================================================
import { assetUrl } from './urls.js';

const anim = (file) => assetUrl(`anim/${file}`);

/** Map Player.facing ('down'|'up'|'right'|'left') -> sheet direction suffix */
export const HERO_DIR_MAP = Object.freeze({
  down: 'south',
  up: 'north',
  right: 'east',
  left: 'west',
});

export const ANIM_SHEETS = Object.freeze({
  sf_hero_idle_4dir: [anim('hero_idle_4dir.png'), 192, 192],
  sf_hero_walk_south: [anim('hero_walk_south.png'), 192, 192],
  sf_hero_walk_north: [anim('hero_walk_north.png'), 192, 192],
  sf_hero_walk_east: [anim('hero_walk_east.png'), 192, 192],
  sf_hero_walk_west: [anim('hero_walk_west.png'), 192, 192],
  sf_hero_combat_south: [anim('hero_combat_south.png'), 192, 192],
  sf_hero_combat_north: [anim('hero_combat_north.png'), 192, 192],
  sf_hero_combat_east: [anim('hero_combat_east.png'), 192, 192],
  sf_hero_combat_west: [anim('hero_combat_west.png'), 192, 192],
  sf_hero_defeat: [anim('hero_defeat.png'), 192, 192],
  sf_enemy_mushroom: [anim('enemy_mushroom.png'), 192, 192],
  sf_enemy_slime: [anim('enemy_slime.png'), 192, 192],
  sf_enemy_bat: [anim('enemy_bat.png'), 192, 192],
  sf_enemy_goblin: [anim('enemy_goblin.png'), 192, 192],
  sf_enemy_boar: [anim('enemy_boar.png'), 192, 192],
  sf_enemy_skeleton: [anim('enemy_skeleton.png'), 192, 192],
  sf_boss_knight: [anim('boss_knight.png'), 256, 256],
  sf_boss_golem: [anim('boss_golem.png'), 256, 256],
  sf_vfx_waterfall: [anim('vfx_waterfall.png'), 160, 224],
  sf_vfx_shoreline: [anim('vfx_shoreline.png'), 192, 192],
});

export const ANIM_IMAGES = Object.freeze({
  sf_prop_lantern: anim('prop_lantern.png'),
  sf_prop_banner_red: anim('prop_banner_red.png'),
  sf_prop_barrel: anim('prop_barrel.png'),
  sf_prop_pillar: anim('prop_pillar.png'),
  sf_prop_crystal_switch: anim('prop_crystal_switch.png'),
  sf_vfx_spin_ring: anim('vfx_spin_ring.png'),
  // Soft-painted diorama prop upgrades (replacing low-res pixel canvases)
  sf_chest_closed: anim('sf_chest_closed.png'),
  sf_chest_open: anim('sf_chest_open.png'),
  sf_sign_wood: anim('sf_sign_wood.png'),
  sf_training_dummy: anim('sf_training_dummy.png'),
  sf_stone_gate: anim('sf_stone_gate.png'),
  sf_door_closed: anim('sf_door_closed.png'),
  sf_wall_torch: anim('sf_wall_torch.png'),
  sf_tree_canopy: anim('sf_tree_canopy.png'),
  sf_tree_large: anim('sf_tree_large.png'),
  sf_tree_autumn: anim('sf_tree_autumn.png'),
  sf_tree_snow: anim('sf_tree_snow.png'),
  sf_moss_bush: anim('sf_moss_bush.png'),
  sf_stone_cluster: anim('sf_stone_cluster.png'),
  sf_stump: anim('sf_stump.png'),
  sf_ruins: anim('sf_ruins.png'),
  // Mabe-style Village & Dungeon set-dressing landmarks
  sf_cottage: anim('sf_cottage.png'),
  sf_house_blue: anim('sf_house_blue.png'),
  sf_house_orange: anim('sf_house_orange.png'),
  sf_market_stall: anim('sf_market_stall.png'),
  sf_well: anim('sf_well.png'),
  sf_bench: anim('sf_bench.png'),
  sf_fence: anim('sf_fence.png'),
  sf_flowers_crates: anim('sf_flowers_crates.png'),
  sf_floor_grate: anim('sf_floor_grate.png'),
  sf_stairs_down: anim('sf_stairs_down.png'),
});

export const ANIM_KEYS = Object.freeze([
  ...Object.keys(ANIM_SHEETS),
  ...Object.keys(ANIM_IMAGES),
]);

export function loadAnimSheets(scene) {
  for (const [key, [url, fw, fh]] of Object.entries(ANIM_SHEETS)) {
    scene.load.spritesheet(key, url, { frameWidth: fw, frameHeight: fh });
  }
  for (const [key, url] of Object.entries(ANIM_IMAGES)) {
    scene.load.image(key, url);
  }
}

export function createAnimSheetAnims(scene) {
  const reg = (key, sheet, frames, frameRate, repeat) => {
    if (scene.anims.exists(key) || !scene.textures.exists(sheet)) return;
    const frameList = Array.isArray(frames)
      ? frames.map((frame) => ({ key: sheet, frame }))
      : scene.anims.generateFrameNumbers(sheet, frames);
    scene.anims.create({ key, frames: frameList, frameRate, repeat });
  };

  // 4-directional 2-frame breathing idle, 6-frame walk, 3-frame attack, 2-frame hurt, 3-frame defeat
  const dirs = ['south', 'north', 'east', 'west'];
  dirs.forEach((dir, idx) => {
    reg(`sf_hero_idle_${dir}`, 'sf_hero_idle_4dir', [idx * 2, idx * 2 + 1], 2.2, -1);
    reg(`sf_hero_walk_${dir}`, `sf_hero_walk_${dir}`, { start: 0, end: 5 }, 11, -1);
    reg(`sf_hero_attack_${dir}`, `sf_hero_combat_${dir}`, [0, 1, 2], 14, 0);
    reg(`sf_hero_hurt_${dir}`, `sf_hero_combat_${dir}`, [3, 4], 10, 0);
  });
  reg('sf_hero_defeat', 'sf_hero_defeat', [0, 1, 2], 5, 0);

  // 6 enemy families (Cave Bat upgraded to 4-frame wing-flap loop + hurt frame 4)
  reg('sf_enemy_mushroom_idle', 'sf_enemy_mushroom', [0, 1], 3, -1);
  reg('sf_enemy_mushroom_move', 'sf_enemy_mushroom', [0, 1, 2, 1], 7, -1);
  reg('sf_enemy_mushroom_hurt', 'sf_enemy_mushroom', [3, 4], 10, 0);

  reg('sf_enemy_slime_idle', 'sf_enemy_slime', [0, 2, 3, 2], 4, -1);
  reg('sf_enemy_slime_move', 'sf_enemy_slime', [0, 1, 2, 3], 8, -1);
  reg('sf_enemy_slime_hurt', 'sf_enemy_slime', [4, 5], 10, 0);

  reg('sf_enemy_bat_idle', 'sf_enemy_bat', [0, 1, 2, 3], 9, -1);
  reg('sf_enemy_bat_move', 'sf_enemy_bat', [0, 1, 2, 3], 12, -1);
  reg('sf_enemy_bat_hurt', 'sf_enemy_bat', [4], 8, 0);

  reg('sf_enemy_goblin_idle', 'sf_enemy_goblin', [0, 3], 3, -1);
  reg('sf_enemy_goblin_move', 'sf_enemy_goblin', [0, 1, 2, 1], 8, -1);
  reg('sf_enemy_goblin_hurt', 'sf_enemy_goblin', [3], 8, 0);

  reg('sf_enemy_boar_idle', 'sf_enemy_boar', [0, 1], 3, -1);
  reg('sf_enemy_boar_move', 'sf_enemy_boar', [0, 1, 2, 1], 9, -1);
  reg('sf_enemy_boar_hurt', 'sf_enemy_boar', [3], 8, 0);

  reg('sf_enemy_skeleton_idle', 'sf_enemy_skeleton', [0, 1], 3, -1);
  reg('sf_enemy_skeleton_move', 'sf_enemy_skeleton', [0, 1, 2, 1], 8, -1);
  reg('sf_enemy_skeleton_hurt', 'sf_enemy_skeleton', [3, 4], 8, 0);

  // Boss Crimson Knight (0=idle, 1=guard, 2=slash, 3=stagger)
  reg('sf_boss_knight_idle', 'sf_boss_knight', [0], 2, -1);
  reg('sf_boss_knight_guard', 'sf_boss_knight', [1], 2, -1);
  reg('sf_boss_knight_slash', 'sf_boss_knight', [0, 2, 0], 8, 0);
  reg('sf_boss_knight_stagger', 'sf_boss_knight', [3], 4, 0);

  // 11-frame Animated Boss Golem (0..3 idle/walk, 4..5 windup, 6..7 slam, 8..10 hurt/crumble)
  reg('sf_boss_golem_idle', 'sf_boss_golem', [0, 1, 2, 3], 4, -1);
  reg('sf_boss_golem_walk', 'sf_boss_golem', [0, 1, 2, 3], 6, -1);
  reg('sf_boss_golem_windup', 'sf_boss_golem', [4, 5], 4, 0);
  reg('sf_boss_golem_slam', 'sf_boss_golem', [6, 7], 6, 0);
  reg('sf_boss_golem_hurt', 'sf_boss_golem', [8, 9], 7, 0);
  reg('sf_boss_golem_crumble', 'sf_boss_golem', [8, 9, 10], 5, 0);

  // Living Overworld Water Animations
  reg('sf_waterfall', 'sf_vfx_waterfall', [0, 1, 2], 7, -1);
  reg('sf_shoreline', 'sf_vfx_shoreline', [0, 1, 2], 4, -1);
}
