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
  sf_hero_idle_4dir: [anim('hero_idle_4dir.webp'), 192, 192],
  sf_hero_walk_south: [anim('hero_walk_south.webp'), 192, 192],
  sf_hero_walk_north: [anim('hero_walk_north.webp'), 192, 192],
  sf_hero_walk_east: [anim('hero_walk_east.webp'), 192, 192],
  sf_hero_walk_west: [anim('hero_walk_west.webp'), 192, 192],
  sf_hero_combat_south: [anim('hero_combat_south.webp'), 192, 192],
  sf_hero_combat_north: [anim('hero_combat_north.webp'), 192, 192],
  sf_hero_combat_east: [anim('hero_combat_east.webp'), 192, 192],
  sf_hero_combat_west: [anim('hero_combat_west.webp'), 192, 192],
  sf_hero_defeat: [anim('hero_defeat.webp'), 192, 192],
  // M18 4-Dir Hero Shield Guard & Push Sheets
  sf_hero_shield_4dir: [anim('hero_shield_4dir.webp'), 192, 192],
  sf_hero_push_4dir: [anim('hero_push_4dir.webp'), 192, 192],
  // M20 4-Dir Hero Power-Bracelet Lift & Carry Sheet (completes 35/35 official animSheets!)
  sf_hero_lift_4dir: [anim('hero_lift_4dir.webp'), 192, 192],
  // M28 P2.7 4-Dir Hero Bow, Jump & Swim Sheets
  sf_hero_bow_4dir: [anim('hero_bow_4dir.webp'), 192, 192],
  sf_hero_jump_4dir: [anim('hero_jump_4dir.webp'), 192, 192],
  sf_hero_swim_4dir: [anim('hero_swim_4dir.webp'), 192, 192],
  // M48 v1.2 2-Frame Hero Item-Get Pose, Pot Shards VFX, Ancient Moss Guardian Boss & Mimic Chest
  sf_hero_item_get: [anim('hero_item_get_2f.webp'), 192, 192],
  sf_vfx_pot_shards: [anim('vfx_pot_shards_4f.webp'), 160, 160],
  sf_boss_moss_guardian: [anim('boss_moss_guardian.webp'), 256, 256],
  sf_enemy_mimic: [anim('enemy_mimic.webp'), 192, 192],
  sf_enemy_mushroom: [anim('enemy_mushroom.webp'), 192, 192],
  sf_enemy_slime: [anim('enemy_slime.webp'), 192, 192],
  sf_enemy_bat: [anim('enemy_bat.webp'), 192, 192],
  sf_enemy_goblin: [anim('enemy_goblin.webp'), 192, 192],
  sf_enemy_boar: [anim('enemy_boar.webp'), 192, 192],
  sf_enemy_skeleton: [anim('enemy_skeleton.webp'), 192, 192],
  sf_enemy_mage: [anim('enemy_mage.webp'), 192, 192],
  sf_enemy_boar_ns: [anim('enemy_boar_ns.webp'), 192, 192],
  sf_enemy_goblin_ns: [anim('enemy_goblin_ns.webp'), 192, 192],
  sf_enemy_skeleton_ns: [anim('enemy_skeleton_ns.webp'), 192, 192],
  sf_enemy_mage_ns: [anim('enemy_mage_ns.webp'), 192, 192],
  sf_boss_knight: [anim('boss_knight.webp'), 256, 256],
  sf_boss_knight_ns: [anim('boss_knight_ns.webp'), 256, 256],
  sf_boss_golem: [anim('boss_golem.webp'), 256, 256],
  sf_npc_elder_4f: [anim('npc_elder_4f.webp'), 192, 192],
  // M17 P2.3 4-Frame Animated Town NPCs
  sf_npc_shopkeeper_4f: [anim('npc_shopkeeper_4f.webp'), 192, 192],
  sf_npc_blacksmith_4f: [anim('npc_blacksmith_4f.webp'), 192, 192],
  sf_npc_villager_4f: [anim('npc_villager_4f.webp'), 192, 192],
  // M19 P2.4 4-Way Wandering Town NPCs (Town Guard & Villager Walk Sheets)
  sf_npc_guard_4f: [anim('npc_guard_4f.webp'), 192, 192],
  sf_npc_guard_walk_side_4f: [anim('npc_guard_walk_side_4f.webp'), 192, 192],
  sf_npc_guard_walk_ns_4f: [anim('npc_guard_walk_ns_4f.webp'), 192, 192],
  sf_npc_villager_walk_side_4f: [anim('npc_villager_walk_side_4f.webp'), 192, 192],
  sf_npc_villager_walk_ns_4f: [anim('npc_villager_walk_ns_4f.webp'), 192, 192],
  // M24 P2.5 4-Way Walking Shopkeeper & Blacksmith Sheets
  sf_npc_shopkeeper_walk_side_4f: [anim('npc_shopkeeper_walk_side_4f.webp'), 192, 192],
  sf_npc_shopkeeper_walk_ns_4f: [anim('npc_shopkeeper_walk_ns_4f.webp'), 192, 192],
  sf_npc_blacksmith_walk_side_4f: [anim('npc_blacksmith_walk_side_4f.webp'), 192, 192],
  sf_npc_blacksmith_walk_ns_4f: [anim('npc_blacksmith_walk_ns_4f.webp'), 192, 192],
  // M28 P2.7 4-Way Elder / Scholar Walk, Lit Dungeon Brazier & Arcane Orb VFX
  sf_npc_elder_walk_side_4f: [anim('npc_elder_walk_side_4f.webp'), 192, 192],
  sf_npc_elder_walk_ns_4f: [anim('npc_elder_walk_ns_4f.webp'), 192, 192],
  sf_brazier_lit_3f: [anim('sf_brazier_lit_3f.webp'), 192, 192],
  sf_vfx_arcane_orb_3f: [anim('sf_vfx_arcane_orb_3f.webp'), 128, 128],
  sf_vfx_waterfall: [anim('vfx_waterfall.webp'), 160, 224],
  sf_vfx_shoreline: [anim('vfx_shoreline.webp'), 128, 128],
  sf_vfx_butterfly: [anim('sf_butterfly.webp'), 64, 64],
  // M15 P3 + P5 Multi-Frame Animated VFX Flipbooks & Coastal Wet-Shore Strip
  sf_vfx_slash_arc: [anim('vfx_slash_arc_4f.webp'), 192, 192],
  sf_vfx_bomb_explosion: [anim('vfx_bomb_explosion_4f.webp'), 224, 224],
  sf_vfx_bush_leaves: [anim('vfx_bush_leaves_4f.webp'), 160, 160],
  sf_vfx_water_splash: [anim('vfx_water_splash_4f.webp'), 160, 160],
  sf_vfx_pickup_sparkle: [anim('vfx_pickup_sparkle_4f.webp'), 160, 160],
  sf_vfx_beach_shore: [anim('vfx_beach_shore_3f.webp'), 160, 160],
  // M52 Pass 32 soft-fantasy-arpg-assets v1.3.0 Living Environment AnimSheets
  sf_tree_wind_sway_3f: [anim('sf_tree_wind_sway_3f.webp'), 256, 256],
  sf_flowers_sway_3f: [anim('sf_flowers_sway_3f.webp'), 128, 128],
  sf_hearth_flame_smoke_4f: [anim('sf_hearth_flame_smoke_4f.webp'), 160, 160],
  sf_chest_open_seq_3f: [anim('sf_chest_open_seq_3f.webp'), 160, 160],
  // M60 Pass 40 soft-fantasy-arpg-assets v1.4.0 Dedicated Astral Archmage Caster Boss (8f)
  sf_boss_archmage: [anim('boss_archmage.webp'), 256, 256],
  // M69 Passes 49-52 soft-fantasy-arpg-assets v1.5.0 Armored Serpent Boss (Head + Segments) & Lit 4f Wall Torch
  sf_boss_serpent_head: [anim('boss_serpent_head_4f.webp'), 256, 256],
  sf_boss_serpent_seg: [anim('boss_serpent_seg_4f.webp'), 192, 192],
  sf_wall_torch_lit_4f: [anim('sf_wall_torch_lit_4f.webp'), 160, 160],
  // M77 Passes 57-60 soft-fantasy-arpg-assets v1.6.0 Slime King & Astral Dragon Bosses + Plaza Fountain & Campfire
  sf_boss_slime_king: [anim('boss_slime_king.webp'), 256, 256],
  sf_boss_astral_dragon: [anim('boss_astral_dragon.webp'), 256, 256],
  sf_plaza_fountain_3f: [anim('sf_plaza_fountain_3f.webp'), 192, 192],
  sf_campfire_lit_4f: [anim('sf_campfire_lit_4f.webp'), 160, 160],
});

export const ANIM_IMAGES = Object.freeze({
  sf_prop_lantern: anim('prop_lantern.webp'),
  sf_prop_banner_red: anim('prop_banner_red.webp'),
  sf_prop_barrel: anim('prop_barrel.webp'),
  sf_prop_pillar: anim('prop_pillar.webp'),
  sf_prop_crystal_switch: anim('prop_crystal_switch.webp'),
  sf_vfx_spin_ring: anim('vfx_spin_ring.webp'),
  // Soft-painted diorama prop upgrades (replacing low-res pixel canvases)
  sf_chest_closed: anim('sf_chest_closed.webp'),
  sf_chest_open: anim('sf_chest_open.webp'),
  sf_sign_wood: anim('sf_sign_wood.webp'),
  sf_training_dummy: anim('sf_training_dummy.webp'),
  sf_stone_gate: anim('sf_stone_gate.webp'),
  sf_gate_door: anim('sf_gate_door.webp'),
  sf_gate_recess: anim('sf_gate_recess.webp'),
  sf_door_closed: anim('sf_door_closed.webp'),
  sf_wall_torch: anim('sf_wall_torch.webp'),
  sf_tree_canopy: anim('sf_tree_canopy.webp'),
  sf_tree_large: anim('sf_tree_large.webp'),
  sf_tree_autumn: anim('sf_tree_autumn.webp'),
  sf_tree_snow: anim('sf_tree_snow.webp'),
  sf_moss_bush: anim('sf_moss_bush.webp'),
  sf_stone_cluster: anim('sf_stone_cluster.webp'),
  sf_stump: anim('sf_stump.webp'),
  sf_ruins: anim('sf_ruins.webp'),
  // Mabe-style Village & Dungeon set-dressing landmarks
  sf_cottage: anim('sf_cottage.webp'),
  sf_house_blue: anim('sf_house_blue.webp'),
  sf_house_orange: anim('sf_house_orange.webp'),
  sf_market_stall: anim('sf_market_stall.webp'),
  sf_well: anim('sf_well.webp'),
  sf_bench: anim('sf_bench.webp'),
  sf_fence: anim('sf_fence.webp'),
  sf_flowers_crates: anim('sf_flowers_crates.webp'),
  sf_floor_grate: anim('sf_floor_grate.webp'),
  sf_stairs_down: anim('sf_stairs_down.webp'),
  // M13: 1:1 Crisp Overworld Autotiles, Elevation Landmarks & Painted VFX/HUD Icons
  sf_autotile_path: anim('sf_autotile_path.webp'),
  sf_autotile_cliff: anim('sf_autotile_cliff.webp'),
  sf_cliff_stairs: anim('sf_cliff_stairs.webp'),
  sf_wood_bridge: anim('sf_wood_bridge.webp'),
  sf_grass_tuft: anim('sf_grass_tuft.webp'),
  sf_leaf_mote: anim('sf_leaf_mote.webp'),
  sf_petal_mote: anim('sf_petal_mote.webp'),
  sf_water_ripple: anim('sf_water_ripple.webp'),
  sf_proj_orb: anim('sf_proj_orb.webp'),
  sf_proj_rock: anim('sf_proj_rock.webp'),
  // Kept as PNG for direct SVG <image href="..."> in src/ui/HUD.js
  sf_hud_heart_full: anim('sf_hud_heart_full.png'),
  sf_hud_heart_empty: anim('sf_hud_heart_empty.png'),
  sf_hud_shard: anim('sf_hud_shard.png'),
  // M14: Official P0.3 Dungeon Doors, Cracked Wall, Abyssal Pit & Environment-Harmonized Runes/Crystals
  sf_crystal_cluster: anim('sf_crystal_cluster.webp'),
  sf_door_boss: anim('sf_door_boss.webp'),
  sf_door_locked: anim('sf_door_locked.webp'),
  sf_wall_cracked: anim('sf_wall_cracked.webp'),
  sf_banner_tower: anim('sf_banner_tower.webp'),
  sf_dungeon_pit: anim('sf_dungeon_pit.webp'),
  sf_rune_outdoor: anim('sf_rune_outdoor.webp'),
  sf_rune_indoor: anim('sf_rune_indoor.webp'),
  sf_scholar_lectern: anim('sf_scholar_lectern.webp'),
  // M15 P5 Regional Biome Certified Floor Tiles & Diorama Landmarks
  sf_tile_mountain_slate: anim('sf_tile_mountain_slate.webp'),
  sf_tile_beach_sand: anim('sf_tile_beach_sand.webp'),
  sf_palm_tree: anim('sf_palm_tree.webp'),
  sf_beach_driftwood: anim('sf_beach_driftwood.webp'),
  sf_forest_hollow_log: anim('sf_forest_hollow_log.webp'),
  sf_forest_glow_shrooms: anim('sf_forest_glow_shrooms.webp'),
  sf_forest_shrine: anim('sf_forest_shrine.webp'),
  sf_mountain_cave_arch: anim('sf_mountain_cave_arch.webp'),
  sf_mountain_minecart: anim('sf_mountain_minecart.webp'),
  // M16 Painted Diorama UI Skins & Half-Heart HUD Trio (kept PNG for index.html CSS & HUD SVG)
  sf_hud_heart_half: anim('sf_hud_heart_half.png'),
  sf_ui_panel_stone: anim('sf_ui_panel_stone.png'),
  sf_ui_btn_slot: anim('sf_ui_btn_slot.png'),
  sf_ui_minimap_frame: anim('sf_ui_minimap_frame.png'),
  sf_ui_bar_track: anim('sf_ui_bar_track.png'),
  // M17 P2.3 Walkable Cottage Interior Tiles & Furniture Props
  sf_tile_interior_wood: anim('sf_tile_interior_wood.webp'),
  sf_tile_interior_wall_face: anim('sf_tile_interior_wall_face.webp'),
  sf_tile_interior_wall_cap: anim('sf_tile_interior_wall_cap.webp'),
  sf_interior_hearth: anim('sf_interior_hearth.webp'),
  sf_interior_bookshelf: anim('sf_interior_bookshelf.webp'),
  sf_interior_counter: anim('sf_interior_counter.webp'),
  sf_interior_bed: anim('sf_interior_bed.webp'),
  sf_interior_table_set: anim('sf_interior_table_set.webp'),
  sf_interior_doormat: anim('sf_interior_doormat.webp'),
  // M18 Dungeon Puzzle Props & Painted HUD Button Icons
  sf_crate_push: anim('sf_crate_push.webp'),
  sf_pressure_plate: anim('sf_pressure_plate.webp'),
  sf_pressure_plate_pressed: anim('sf_pressure_plate_pressed.webp'),
  sf_item_bomb: anim('sf_item_bomb.webp'),
  sf_ui_btn_settings: anim('sf_ui_btn_settings.png'),
  sf_ui_btn_bag: anim('sf_ui_btn_bag.png'),
  // M19 P2.4 Blacksmith Forge Floor Tile & Forge/Inn Interior Props
  sf_tile_interior_stone: anim('sf_tile_interior_stone.webp'),
  sf_forge_furnace: anim('sf_forge_furnace.webp'),
  sf_forge_anvil: anim('sf_forge_anvil.webp'),
  sf_weapon_rack: anim('sf_weapon_rack.webp'),
  sf_inn_stove: anim('sf_inn_stove.webp'),
  sf_potted_plant: anim('sf_potted_plant.webp'),
  // M20 Rhythmic Dungeon Spikes, Ruby Healing Potion & Quest Key
  sf_floor_spikes: anim('sf_floor_spikes.webp'),
  sf_item_potion: anim('sf_item_potion.webp'),
  sf_quest_key: anim('sf_quest_key.webp'),
  // M24 P2.5 Village Inn Interior Props & P2.6 4x4 Wang Corner Autotiles
  sf_inn_bar: anim('sf_inn_bar.webp'),
  sf_inn_banquet_table: anim('sf_inn_banquet_table.webp'),
  sf_inn_cask_rack: anim('sf_inn_cask_rack.webp'),
  sf_inn_chandelier: anim('sf_inn_chandelier.webp'),
  sf_wang_grass_dirt: anim('sf_wang_grass_dirt.webp'),
  sf_wang_grass_water: anim('sf_wang_grass_water.webp'),
  sf_wang_sand_water: anim('sf_wang_sand_water.webp'),
  sf_wang_grass_sand: anim('sf_wang_grass_sand.webp'),
  sf_wang_grass_moss: anim('sf_wang_grass_moss.webp'),
  sf_wang_floor_pit: anim('sf_wang_floor_pit.webp'),
  // M28 P2.8 Painted Bust Portraits, Royal Shrine Sanctum Tiles/Props & P2.7 Brazier/Bow
  sf_portrait_hero: anim('sf_portrait_hero.webp'),
  sf_portrait_elder: anim('sf_portrait_elder.webp'),
  sf_portrait_shopkeeper: anim('sf_portrait_shopkeeper.webp'),
  sf_portrait_blacksmith: anim('sf_portrait_blacksmith.webp'),
  sf_portrait_villager: anim('sf_portrait_villager.webp'),
  sf_portrait_guard: anim('sf_portrait_guard.webp'),
  sf_tile_sanctum_marble: anim('sf_tile_sanctum_marble.webp'),
  sf_tile_sanctum_wall_face: anim('sf_tile_sanctum_wall_face.webp'),
  sf_sanctum_altar: anim('sf_sanctum_altar.webp'),
  sf_sanctum_window: anim('sf_sanctum_window.webp'),
  sf_sanctum_statue: anim('sf_sanctum_statue.webp'),
  sf_sanctum_pillar: anim('sf_sanctum_pillar.webp'),
  sf_brazier_unlit: anim('sf_brazier_unlit.webp'),
  sf_item_bow: anim('sf_item_bow.webp'),
  // M33 Pass 13 Official Action, Loot, Relic & Arena Portal Sprites
  sf_item_arrow: anim('sf_item_arrow.webp'),
  sf_arena_portal: anim('sf_arena_portal.webp'),
  sf_loot_coin: anim('sf_loot_coin.webp'),
  sf_item_potion_blue: anim('sf_item_potion_blue.webp'),
  sf_item_amulet_sun: anim('sf_item_amulet_sun.webp'),
  sf_item_amulet_moon: anim('sf_item_amulet_moon.webp'),
  sf_lamp_wall: anim('sf_lamp_wall.webp'),
  sf_daisy_clump: anim('sf_daisy_clump.webp'),
  // M38 Pass 18 Official Astral Landmarks & Emerald/Ruby Star Gem Drops
  sf_astral_tower: anim('sf_astral_tower.webp'),
  sf_stone_pillars: anim('sf_stone_pillars.webp'),
  sf_loot_gem_green: anim('sf_loot_gem_green.webp'),
  sf_loot_gem_red: anim('sf_loot_gem_red.webp'),
  // M40-M42 Passes 20-22 Koholint Title Crest, Boss Rush Cache/Banners & Emerald Gale Elixir
  sf_castle_large: anim('sf_castle_large.webp'),
  sf_pennant: anim('sf_pennant.webp'),
  sf_supply_crates: anim('sf_supply_crates.webp'),
  sf_chest_red: anim('sf_chest_red.webp'),
  sf_item_potion_green: anim('sf_item_potion_green.webp'),
  // M44-M45 Passes 24-25 soft-fantasy-arpg-assets v1.1.0 Wang Sets & Modular Elevation/Bridges
  sf_wang_grass_slate: anim('sf_wang_grass_slate.webp'),
  sf_wang_dirt_slate: anim('sf_wang_dirt_slate.webp'),
  sf_wang_floor_marble: anim('sf_wang_floor_marble.webp'),
  sf_wang_wood_stone: anim('sf_wang_wood_stone.webp'),
  sf_cliff_ledge_south: anim('sf_cliff_ledge_south.webp'),
  sf_cliff_face: anim('sf_cliff_face.webp'),
  sf_cliff_corner_sw: anim('sf_cliff_corner_sw.webp'),
  sf_cliff_waterfall: anim('sf_cliff_waterfall.webp'),
  sf_bridge_rope_h: anim('sf_bridge_rope_h.webp'),
  sf_bridge_rope_v: anim('sf_bridge_rope_v.webp'),
  // M48-M49 Passes 28-29 soft-fantasy-arpg-assets v1.2 Boomerang, Dungeon Gadgets & Minecart Tracks
  sf_item_boomerang: anim('sf_item_boomerang.webp'),
  sf_clay_pot: anim('sf_clay_pot.webp'),
  sf_cracked_floor: anim('sf_cracked_floor.webp'),
  sf_timed_switch: anim('sf_timed_switch.webp'),
  sf_movable_statue: anim('sf_movable_statue.webp'),
  sf_minecart_track_h: anim('sf_minecart_track_h.webp'),
  sf_minecart_track_curve: anim('sf_minecart_track_curve.webp'),
  // M53-M54 Passes 33-34 soft-fantasy-arpg-assets v1.3.0 Emotional Portraits & Painted Keycap/Relic/Save-Slot UI
  sf_portrait_hero_determined: anim('sf_portrait_hero_determined.webp'),
  sf_portrait_hero_surprised: anim('sf_portrait_hero_surprised.webp'),
  sf_portrait_elder_happy: anim('sf_portrait_elder_happy.webp'),
  sf_ui_keycap_e: anim('sf_ui_keycap_e.webp'),
  sf_ui_keycap_space: anim('sf_ui_keycap_space.webp'),
  sf_ui_gamepad_abxy: anim('sf_ui_gamepad_abxy.webp'),
  sf_ui_icon_dungeon_map: anim('sf_ui_icon_dungeon_map.webp'),
  sf_ui_icon_compass: anim('sf_ui_icon_compass.webp'),
  sf_ui_icon_boss_key: anim('sf_ui_icon_boss_key.webp'),
  sf_ui_panel_save_slot: anim('sf_ui_panel_save_slot.webp'),
  // M56-M59 Passes 36-39 Curated Armory, Treasure Piles, Parchment/Mana UI & Elemental Skill VFX
  sf_item_staff_blue: anim('sf_item_staff_blue.webp'),
  sf_item_staff_red: anim('sf_item_staff_red.webp'),
  sf_item_staff_gold: anim('sf_item_staff_gold.webp'),
  sf_item_armor_white: anim('sf_item_armor_white.webp'),
  sf_item_armor_dark: anim('sf_item_armor_dark.webp'),
  sf_loot_coins_stack_1: anim('sf_loot_coins_stack_1.webp'),
  sf_loot_coins_stack_2: anim('sf_loot_coins_stack_2.webp'),
  sf_item_gold_token: anim('sf_item_gold_token.webp'),
  sf_prop_banner_blue: anim('sf_prop_banner_blue.webp'),
  sf_tree_sapling: anim('sf_tree_sapling.webp'),
  sf_ruins_arch: anim('sf_ruins_arch.webp'),
  sf_ui_bar_mana: anim('sf_ui_bar_mana.webp'),
  sf_ui_panel_parchment: anim('sf_ui_panel_parchment.webp'),
  sf_vfx_ice_burst: anim('sf_vfx_ice_burst.webp'),
  sf_vfx_rock_impact: anim('sf_vfx_rock_impact.webp'),
  // M60 Passes 40-43 soft-fantasy-arpg-assets v1.4.0 Remaining Town NPC Emotions & Frost/Obsidian Biomes
  sf_portrait_shopkeeper_happy: anim('sf_portrait_shopkeeper_happy.webp'),
  sf_portrait_blacksmith_proud: anim('sf_portrait_blacksmith_proud.webp'),
  sf_portrait_villager_excited: anim('sf_portrait_villager_excited.webp'),
  sf_portrait_guard_alert: anim('sf_portrait_guard_alert.webp'),
  sf_tile_frost_snow: anim('sf_tile_frost_snow.webp'),
  sf_tile_astral_obsidian: anim('sf_tile_astral_obsidian.webp'),
  sf_wang_slate_snow: anim('sf_wang_slate_snow.webp'),
  sf_wang_floor_obsidian: anim('sf_wang_floor_obsidian.webp'),
  // M69 Passes 49-52 soft-fantasy-arpg-assets v1.5.0 Plaza/Volcanic Biomes & Link's Awakening Collectibles
  sf_tile_cobble_plaza: anim('sf_tile_cobble_plaza.webp'),
  sf_tile_volcanic_basalt: anim('sf_tile_volcanic_basalt.webp'),
  sf_wang_grass_cobble: anim('sf_wang_grass_cobble.webp'),
  sf_wang_floor_basalt: anim('sf_wang_floor_basalt.webp'),
  sf_item_heart_container: anim('sf_item_heart_container.webp'),
  sf_item_heart_piece: anim('sf_item_heart_piece.webp'),
  sf_item_pegasus_boots: anim('sf_item_pegasus_boots.webp'),
  sf_item_rocs_feather: anim('sf_item_rocs_feather.webp'),
  // M73 Passes 53-56 Curated World Heart Drop, Royal Citadel Tower, Meadow Flora & Combat VFX
  sf_loot_heart: anim('sf_loot_heart.webp'),
  sf_castle_tower: anim('sf_castle_tower.webp'),
  sf_plants_field: anim('sf_plants_field.webp'),
  sf_vfx_fire_burst: anim('sf_vfx_fire_burst.webp'),
  sf_vfx_gold_sweep: anim('sf_vfx_gold_sweep.webp'),
  // M77 Passes 57-60 soft-fantasy-arpg-assets v1.6.0 Sculpted Koholint Owl Hint Statue
  sf_owl_statue: anim('sf_owl_statue.webp'),
});

export const PORTRAIT_KEYS = Object.freeze([
  'sf_portrait_hero',
  'sf_portrait_hero_determined',
  'sf_portrait_hero_surprised',
  'sf_portrait_elder',
  'sf_portrait_elder_happy',
  'sf_portrait_shopkeeper',
  'sf_portrait_shopkeeper_happy',
  'sf_portrait_blacksmith',
  'sf_portrait_blacksmith_proud',
  'sf_portrait_villager',
  'sf_portrait_villager_excited',
  'sf_portrait_guard',
  'sf_portrait_guard_alert',
]);

export function portraitAssetUrl(key) {
  return key && Object.prototype.hasOwnProperty.call(ANIM_IMAGES, key) ? ANIM_IMAGES[key] : null;
}

export const ANIM_KEYS = Object.freeze([
  ...Object.keys(ANIM_SHEETS),
  ...Object.keys(ANIM_IMAGES),
]);

/**
 * Keys not needed on the Title Screen or Ch. 1 Nova Village overworld.
 * Lazy-loaded on demand in WorldScene.preload() when entering cottages, dungeons,
 * Chapters 2–11, or Boss Rush — cutting initial campus boot payload under 8 MB.
 */
export const DEFERRED_ANIM_KEYS = Object.freeze(new Set([
  // Ch. 2–11 Bosses & Boss Rush
  'sf_boss_moss_guardian',
  'sf_boss_golem',
  'sf_boss_archmage',
  'sf_boss_astral_dragon',
  'sf_boss_knight',
  'sf_boss_knight_ns',
  'sf_boss_serpent_head',
  'sf_boss_serpent_seg',
  'sf_boss_slime_king',
  // Ch. 2–11 Enemies & Field Scholars
  'sf_enemy_mimic',
  'sf_enemy_bat',
  'sf_enemy_goblin',
  'sf_enemy_goblin_ns',
  'sf_enemy_boar',
  'sf_enemy_boar_ns',
  'sf_enemy_skeleton',
  'sf_enemy_skeleton_ns',
  'sf_enemy_mage',
  'sf_enemy_mage_ns',
  'sf_npc_elder_4f',
  'sf_npc_elder_walk_side_4f',
  'sf_npc_elder_walk_ns_4f',
  // Cottage-interior-only NPCs & late-chapter Hero sheets (lazy-loaded on entering cottages/dungeons)
  'sf_npc_shopkeeper_4f',
  'sf_npc_shopkeeper_walk_side_4f',
  'sf_npc_shopkeeper_walk_ns_4f',
  'sf_npc_blacksmith_4f',
  'sf_npc_blacksmith_walk_side_4f',
  'sf_npc_blacksmith_walk_ns_4f',
  'sf_hero_swim_4dir',
  'sf_hero_push_4dir',
  'sf_hero_item_get',
  // Ch. 2–11 & Indoor Animated Props/FX
  'sf_plaza_fountain_3f',
  'sf_campfire_lit_4f',
  'sf_vfx_beach_shore',
  'sf_wall_torch_lit_4f',
  'sf_brazier_lit_3f',
  'sf_vfx_arcane_orb_3f',
  'sf_vfx_pot_shards',
  'sf_chest_open_seq_3f',
  'sf_vfx_bomb_explosion',
  // Ch. 2–11 & Interior Wang / Biome Tiles
  'sf_wang_grass_slate',
  'sf_wang_dirt_slate',
  'sf_wang_floor_basalt',
  'sf_wang_wood_stone',
  'sf_wang_grass_sand',
  'sf_wang_floor_marble',
  'sf_wang_sand_water',
  'sf_wang_floor_obsidian',
  'sf_wang_slate_snow',
  'sf_wang_floor_pit',
  'sf_tile_mountain_slate',
  'sf_tile_beach_sand',
  'sf_tile_frost_snow',
  'sf_tile_astral_obsidian',
  'sf_tile_volcanic_basalt',
  'sf_tile_sanctum_marble',
  'sf_tile_sanctum_wall_face',
  'sf_tile_interior_wood',
  'sf_tile_interior_stone',
  'sf_tile_interior_wall_face',
  'sf_tile_interior_wall_cap',
  // Cottage, Sanctum & Dungeon Interior Props
  'sf_interior_hearth',
  'sf_interior_bookshelf',
  'sf_interior_counter',
  'sf_interior_bed',
  'sf_interior_table_set',
  'sf_forge_furnace',
  'sf_forge_anvil',
  'sf_weapon_rack',
  'sf_inn_stove',
  'sf_potted_plant',
  'sf_inn_bar',
  'sf_inn_banquet_table',
  'sf_inn_cask_rack',
  'sf_inn_chandelier',
  'sf_sanctum_altar',
  'sf_sanctum_window',
  'sf_sanctum_statue',
  'sf_sanctum_pillar',
  'sf_brazier_unlit',
  'sf_crate_push',
  'sf_pressure_plate',
  'sf_pressure_plate_pressed',
  'sf_floor_spikes',
  'sf_clay_pot',
  'sf_cracked_floor',
  'sf_timed_switch',
  'sf_movable_statue',
  'sf_owl_statue',
  'sf_wall_cracked',
  'sf_door_boss',
  'sf_door_locked',
  'sf_door_closed',
  'sf_dungeon_pit',
  'sf_floor_grate',
  'sf_stairs_down',
  'sf_rune_indoor',
  'sf_prop_pillar',
  'sf_prop_banner_red',
  'sf_prop_banner_blue',
  'sf_prop_crystal_switch',
  'sf_crystal_cluster',
  'sf_wall_torch',
  'sf_lamp_wall',
  'sf_item_armor_white',
  'sf_item_armor_dark',
  // Ch. 2–11 Outdoor Biome Props & Elevation
  'sf_cliff_ledge_south',
  'sf_cliff_face',
  'sf_cliff_corner_sw',
  'sf_cliff_waterfall',
  'sf_bridge_rope_h',
  'sf_bridge_rope_v',
  'sf_palm_tree',
  'sf_beach_driftwood',
  'sf_forest_hollow_log',
  'sf_forest_glow_shrooms',
  'sf_forest_shrine',
  'sf_mountain_cave_arch',
  'sf_mountain_minecart',
  'sf_minecart_track_h',
  'sf_minecart_track_curve',
  'sf_tree_autumn',
  'sf_tree_snow',
  'sf_astral_tower',
  'sf_castle_tower',
  'sf_stone_pillars',
  'sf_ruins_arch',
  'sf_ruins',
  'sf_banner_tower',
  'sf_scholar_lectern',
  'sf_arena_portal',
  'sf_pennant',
  'sf_supply_crates',
  'sf_chest_red',
  'sf_chest_closed',
  'sf_chest_open',
  'sf_castle_large',
  'sf_autotile_cliff',
  'sf_cliff_stairs',
  'sf_wood_bridge',
  'sf_item_heart_piece',
  'sf_item_heart_container',
  'sf_item_bomb',
  'sf_item_potion_blue',
  'sf_item_potion_green',
  'sf_item_amulet_sun',
  'sf_item_amulet_moon',
  'sf_item_staff_blue',
  'sf_item_staff_red',
  'sf_item_staff_gold',
  'sf_item_pegasus_boots',
  'sf_item_rocs_feather',
  'sf_item_gold_token',
  'sf_loot_gem_green',
  'sf_loot_gem_red',
  'sf_loot_coins_stack_1',
  'sf_loot_coins_stack_2',
  // DOM-only Portraits & UI Skins (loaded directly by <img>/CSS on demand, not needed in Phaser boot)
  ...PORTRAIT_KEYS,
  'sf_ui_keycap_e',
  'sf_ui_keycap_space',
  'sf_ui_gamepad_abxy',
  'sf_ui_icon_dungeon_map',
  'sf_ui_icon_compass',
  'sf_ui_panel_save_slot',
  'sf_ui_panel_stone',
  'sf_ui_panel_parchment',
  'sf_ui_btn_slot',
  'sf_ui_minimap_frame',
  'sf_ui_bar_track',
  'sf_ui_bar_mana',
  'sf_ui_btn_settings',
  'sf_ui_btn_bag',
  'sf_hud_heart_full',
  'sf_hud_heart_half',
  'sf_hud_heart_empty',
  'sf_hud_shard',
]));

export function loadAnimSheets(scene) {
  for (const [key, [url, fw, fh]] of Object.entries(ANIM_SHEETS)) {
    scene.load.spritesheet(key, url, { frameWidth: fw, frameHeight: fh });
  }
  for (const [key, url] of Object.entries(ANIM_IMAGES)) {
    scene.load.image(key, url);
  }
}

/** Boot-time loader: queues ONLY Title + Ch. 1 Village core sheets/images for fast campus startup. */
export function loadBootAnimSheets(scene) {
  for (const [key, [url, fw, fh]] of Object.entries(ANIM_SHEETS)) {
    if (DEFERRED_ANIM_KEYS.has(key)) continue;
    scene.load.spritesheet(key, url, { frameWidth: fw, frameHeight: fh });
  }
  for (const [key, url] of Object.entries(ANIM_IMAGES)) {
    if (DEFERRED_ANIM_KEYS.has(key)) continue;
    scene.load.image(key, url);
  }
}

/** Lazy scene loader: queues any deferred textures not yet present in scene.textures. */
export function loadDeferredAnimSheets(scene) {
  let queued = 0;
  for (const [key, [url, fw, fh]] of Object.entries(ANIM_SHEETS)) {
    if (!DEFERRED_ANIM_KEYS.has(key) || scene.textures?.exists?.(key)) continue;
    scene.load.spritesheet(key, url, { frameWidth: fw, frameHeight: fh });
    queued++;
  }
  for (const [key, url] of Object.entries(ANIM_IMAGES)) {
    if (!DEFERRED_ANIM_KEYS.has(key) || scene.textures?.exists?.(key)) continue;
    scene.load.image(key, url);
    queued++;
  }
  return queued;
}

export function createAnimSheetAnims(scene) {
  const frameCount = (sheet) => {
    const tex = scene.textures?.get?.(sheet);
    if (!tex) return 99;
    // Phaser Texture.frameTotal includes __BASE (+1)
    if (typeof tex.frameTotal === 'number' && tex.frameTotal > 1) return tex.frameTotal - 1;
    return 99;
  };

  const reg = (key, sheet, frames, frameRate, repeat) => {
    if (scene.anims.exists(key) || !scene.textures.exists(sheet)) return;
    const total = frameCount(sheet);
    let frameList;
    if (Array.isArray(frames)) {
      frameList = frames.map((item) => {
        if (item && typeof item === 'object') {
          const frame = Math.min(item.frame, Math.max(0, total - 1));
          return item.duration ? { key: sheet, frame, duration: item.duration } : { key: sheet, frame };
        }
        const frame = Math.min(item, Math.max(0, total - 1));
        return { key: sheet, frame };
      });
    } else {
      frameList = scene.anims.generateFrameNumbers(sheet, frames);
    }
    scene.anims.create({ key, frames: frameList, frameRate, repeat });
  };

  // 4-directional 6-step ping-pong breathing idle (~2.02s calm cycle), 6-frame walk, 3-frame attack, 2-frame hurt, 3-frame defeat
  const dirs = ['south', 'north', 'east', 'west'];
  dirs.forEach((dir, idx) => {
    const idleBase = idx * 4;
    reg(`sf_hero_idle_${dir}`, 'sf_hero_idle_4dir', [
      { frame: idleBase, duration: 760 },
      { frame: idleBase + 1, duration: 210 },
      { frame: idleBase + 2, duration: 195 },
      { frame: idleBase + 3, duration: 420 },
      { frame: idleBase + 2, duration: 205 },
      { frame: idleBase + 1, duration: 230 },
    ], 5, -1);
    reg(`sf_hero_walk_${dir}`, `sf_hero_walk_${dir}`, { start: 0, end: 5 }, 11, -1);
    reg(`sf_hero_attack_${dir}`, `sf_hero_combat_${dir}`, [0, 1, 2], 14, 0);
    reg(`sf_hero_hurt_${dir}`, `sf_hero_combat_${dir}`, [3, 4], 10, 0);
    reg(`sf_hero_shield_${dir}`, 'sf_hero_shield_4dir', [idx], 4, -1);
    reg(`sf_hero_push_${dir}`, 'sf_hero_push_4dir', [idx * 4, idx * 4 + 1, idx * 4 + 2, idx * 4 + 3], 9, -1);
    reg(`sf_hero_lift_${dir}`, 'sf_hero_lift_4dir', [idx], 4, -1);
    const bowN = frameCount('sf_hero_bow_4dir');
    reg(`sf_hero_bow_${dir}`, 'sf_hero_bow_4dir', bowN >= 8 ? [idx * 2, idx * 2 + 1] : [idx], bowN >= 8 ? 9 : 4, bowN >= 8 ? 0 : -1);
    reg(`sf_hero_jump_${dir}`, 'sf_hero_jump_4dir', [idx], 4, -1);
    const swimN = frameCount('sf_hero_swim_4dir');
    reg(`sf_hero_swim_${dir}`, 'sf_hero_swim_4dir', swimN >= 8 ? [idx * 2, idx * 2 + 1] : [idx], swimN >= 8 ? 5.5 : 4, -1);
  });
  reg('sf_hero_defeat', 'sf_hero_defeat', [0, 1, 2], 5, 0);
  reg('sf_hero_item_get', 'sf_hero_item_get', [0, 1], 4.5, -1);

  // 6 enemy families (upgraded in M13 with true 4-frame walk cycles + dedicated attack/telegraph states)
  const mushN = frameCount('sf_enemy_mushroom');
  reg('sf_enemy_mushroom_idle', 'sf_enemy_mushroom', [0, 1], 3, -1);
  reg('sf_enemy_mushroom_move', 'sf_enemy_mushroom', mushN >= 9 ? [2, 3, 4, 5] : [0, 1, 2, 1], 8, -1);
  reg('sf_enemy_mushroom_attack', 'sf_enemy_mushroom', mushN >= 9 ? [1, 6, 0] : [1, 2, 0], 10, 0);
  reg('sf_enemy_mushroom_hurt', 'sf_enemy_mushroom', mushN >= 9 ? [7, 8] : [3, 4], 10, 0);

  reg('sf_enemy_slime_idle', 'sf_enemy_slime', [0, 2, 3, 2], 4, -1);
  reg('sf_enemy_slime_move', 'sf_enemy_slime', [0, 1, 2, 3], 8, -1);
  reg('sf_enemy_slime_hurt', 'sf_enemy_slime', [4, 5], 10, 0);

  reg('sf_enemy_bat_idle', 'sf_enemy_bat', [0, 1, 2, 3], 9, -1);
  reg('sf_enemy_bat_move', 'sf_enemy_bat', [0, 1, 2, 3], 12, -1);
  reg('sf_enemy_bat_hurt', 'sf_enemy_bat', [4], 8, 0);

  const gobN = frameCount('sf_enemy_goblin');
  reg('sf_enemy_goblin_idle', 'sf_enemy_goblin', gobN >= 8 ? [0, 1] : [0, 3], 3, -1);
  reg('sf_enemy_goblin_move', 'sf_enemy_goblin', gobN >= 8 ? [2, 3, 4, 5] : [0, 1, 2, 1], 9, -1);
  reg('sf_enemy_goblin_attack', 'sf_enemy_goblin', gobN >= 8 ? [6, 7, 0] : [1, 2, 0], 10, 0);
  reg('sf_enemy_goblin_hurt', 'sf_enemy_goblin', gobN >= 9 ? [8] : (gobN >= 8 ? [1] : [3]), 8, 0);

  const boarN = frameCount('sf_enemy_boar');
  reg('sf_enemy_boar_idle', 'sf_enemy_boar', [0, 1], 3, -1);
  reg('sf_enemy_boar_move', 'sf_enemy_boar', boarN >= 9 ? [2, 3, 4, 5] : [0, 1, 2, 1], 9, -1);
  reg('sf_enemy_boar_telegraph', 'sf_enemy_boar', boarN >= 9 ? [6] : [1], 6, -1);
  reg('sf_enemy_boar_charge', 'sf_enemy_boar', boarN >= 9 ? [7, 3, 4] : [2, 1], 14, -1);
  reg('sf_enemy_boar_hurt', 'sf_enemy_boar', boarN >= 9 ? [8] : [3], 8, 0);

  const skelN = frameCount('sf_enemy_skeleton');
  reg('sf_enemy_skeleton_idle', 'sf_enemy_skeleton', [0, 1], 3, -1);
  reg('sf_enemy_skeleton_move', 'sf_enemy_skeleton', skelN >= 9 ? [2, 3, 4, 5] : [0, 1], 8, -1);
  reg('sf_enemy_skeleton_attack', 'sf_enemy_skeleton', skelN >= 9 ? [1, 6, 0] : [1, 2, 0], 10, 0);
  reg('sf_enemy_skeleton_hurt', 'sf_enemy_skeleton', skelN >= 9 ? [7, 8] : [3, 4], 8, 0);

  // 7th Enemy Family: 4-way Ranged Arcane Mage (9f side + 4f N/S)
  const mageN = frameCount('sf_enemy_mage');
  reg('sf_enemy_mage_idle', 'sf_enemy_mage', [0, 1], 3, -1);
  reg('sf_enemy_mage_move', 'sf_enemy_mage', mageN >= 9 ? [2, 3, 4, 5] : [0, 1], 7, -1);
  reg('sf_enemy_mage_attack', 'sf_enemy_mage', mageN >= 9 ? [6, 7, 0] : [1, 2, 0], 9, 0);
  reg('sf_enemy_mage_hurt', 'sf_enemy_mage', mageN >= 9 ? [8] : [3], 8, 0);

  // Boss Crimson Knight (10 frames from official P2.1 Idle_4f + Attack_4f: 0..1 idle, 2..5 4f stride, 6 guard, 7..8 windup/cleave, 9 stagger)
  const knN = frameCount('sf_boss_knight');
  reg('sf_boss_knight_idle', 'sf_boss_knight', knN >= 9 ? [0, 1] : [0], 2.5, -1);
  reg('sf_boss_knight_walk', 'sf_boss_knight', knN >= 9 ? [2, 3, 4, 5] : [0], 7, -1);
  reg('sf_boss_knight_guard', 'sf_boss_knight', knN >= 9 ? [6] : [1], 2, -1);
  reg('sf_boss_knight_slash', 'sf_boss_knight', knN >= 10 ? [7, 8, 0] : (knN >= 9 ? [6, 7, 0] : [0, 2, 0]), 9, 0);
  reg('sf_boss_knight_stagger', 'sf_boss_knight', knN >= 10 ? [9] : (knN >= 9 ? [8] : [3]), 4, 0);

  // 11-frame Animated Boss Golem (0..3 idle/walk, 4..5 windup, 6..7 slam, 8..10 hurt/crumble)
  reg('sf_boss_golem_idle', 'sf_boss_golem', [0, 1, 2, 3], 4, -1);
  reg('sf_boss_golem_walk', 'sf_boss_golem', [0, 1, 2, 3], 6, -1);
  reg('sf_boss_golem_windup', 'sf_boss_golem', [4, 5], 4, 0);
  reg('sf_boss_golem_slam', 'sf_boss_golem', [6, 7], 6, 0);
  reg('sf_boss_golem_hurt', 'sf_boss_golem', [8, 9], 7, 0);
  reg('sf_boss_golem_crumble', 'sf_boss_golem', [8, 9, 10], 5, 0);

  // 4-frame Animated Field Mentor Scholar & M17 P2.3 Town NPCs
  reg('sf_elder_idle', 'sf_npc_elder_4f', [0, 1], 2.2, -1);
  reg('sf_elder_talk', 'sf_npc_elder_4f', [2, 3], 4.5, -1);
  reg('sf_shopkeeper_idle', 'sf_npc_shopkeeper_4f', [0, 1], 2.3, -1);
  reg('sf_shopkeeper_talk', 'sf_npc_shopkeeper_4f', [2, 3], 4.5, -1);
  reg('sf_blacksmith_idle', 'sf_npc_blacksmith_4f', [0, 1], 2.3, -1);
  reg('sf_blacksmith_talk', 'sf_npc_blacksmith_4f', [2, 3], 4.5, -1);
  reg('sf_villager_idle', 'sf_npc_villager_4f', [0, 1], 2.4, -1);
  reg('sf_villager_talk', 'sf_npc_villager_4f', [2, 3], 4.6, -1);
  // M19 P2.4 Town Guard & 4-Way Wandering NPC Walk Animations
  reg('sf_guard_idle', 'sf_npc_guard_4f', [0, 1], 2.3, -1);
  reg('sf_guard_talk', 'sf_npc_guard_4f', [2, 3], 4.5, -1);
  reg('sf_guard_walk_side', 'sf_npc_guard_walk_side_4f', [0, 1, 2, 3], 7.5, -1);
  reg('sf_guard_walk_south', 'sf_npc_guard_walk_ns_4f', [0, 1], 6.5, -1);
  reg('sf_guard_walk_north', 'sf_npc_guard_walk_ns_4f', [2, 3], 6.5, -1);
  reg('sf_villager_walk_side', 'sf_npc_villager_walk_side_4f', [0, 1, 2, 3], 7.5, -1);
  reg('sf_villager_walk_south', 'sf_npc_villager_walk_ns_4f', [0, 1], 6.5, -1);
  reg('sf_villager_walk_north', 'sf_npc_villager_walk_ns_4f', [2, 3], 6.5, -1);
  // M24 P2.5 4-Way Shopkeeper & Blacksmith Walk Animations
  reg('sf_shopkeeper_walk_side', 'sf_npc_shopkeeper_walk_side_4f', [0, 1, 2, 3], 7.5, -1);
  reg('sf_shopkeeper_walk_south', 'sf_npc_shopkeeper_walk_ns_4f', [0, 1], 6.5, -1);
  reg('sf_shopkeeper_walk_north', 'sf_npc_shopkeeper_walk_ns_4f', [2, 3], 6.5, -1);
  reg('sf_blacksmith_walk_side', 'sf_npc_blacksmith_walk_side_4f', [0, 1, 2, 3], 7.2, -1);
  reg('sf_blacksmith_walk_south', 'sf_npc_blacksmith_walk_ns_4f', [0, 1], 6.2, -1);
  reg('sf_blacksmith_walk_north', 'sf_npc_blacksmith_walk_ns_4f', [2, 3], 6.2, -1);
  // M28 P2.7 4-Way Elder / Field Scholar Walk Animations
  reg('sf_elder_walk_side', 'sf_npc_elder_walk_side_4f', [0, 1, 2, 3], 7.0, -1);
  reg('sf_elder_walk_south', 'sf_npc_elder_walk_ns_4f', [0, 1], 6.2, -1);
  reg('sf_elder_walk_north', 'sf_npc_elder_walk_ns_4f', [2, 3], 6.2, -1);

  // Living Overworld Water & Butterfly Animations
  reg('sf_waterfall', 'sf_vfx_waterfall', [0, 1, 2], 7, -1);
  reg('sf_shoreline', 'sf_vfx_shoreline', [0, 1, 2], 4, -1);
  reg('sf_butterfly_flap', 'sf_vfx_butterfly', [0, 1], 11, -1);

  // M15 P3 4-Way North/South Enemy & Boss Crimson Knight Animations
  reg('sf_enemy_boar_move_south', 'sf_enemy_boar_ns', [0, 1, 0, 1], 9, -1);
  reg('sf_enemy_boar_charge_south', 'sf_enemy_boar_ns', [1], 10, -1);
  reg('sf_enemy_boar_move_north', 'sf_enemy_boar_ns', [2, 3, 2, 3], 9, -1);
  reg('sf_enemy_boar_charge_north', 'sf_enemy_boar_ns', [3], 10, -1);

  reg('sf_enemy_goblin_move_south', 'sf_enemy_goblin_ns', [0, 1, 0, 1], 9, -1);
  reg('sf_enemy_goblin_attack_south', 'sf_enemy_goblin_ns', [1, 0], 10, 0);
  reg('sf_enemy_goblin_move_north', 'sf_enemy_goblin_ns', [2, 3, 2, 3], 9, -1);
  reg('sf_enemy_goblin_attack_north', 'sf_enemy_goblin_ns', [3, 2], 10, 0);

  reg('sf_enemy_skeleton_move_south', 'sf_enemy_skeleton_ns', [0, 1, 0, 1], 8, -1);
  reg('sf_enemy_skeleton_attack_south', 'sf_enemy_skeleton_ns', [1, 0], 10, 0);
  reg('sf_enemy_skeleton_move_north', 'sf_enemy_skeleton_ns', [2, 3, 2, 3], 8, -1);
  reg('sf_enemy_skeleton_attack_north', 'sf_enemy_skeleton_ns', [3, 2], 10, 0);

  reg('sf_enemy_mage_move_south', 'sf_enemy_mage_ns', [0, 0], 6, -1);
  reg('sf_enemy_mage_attack_south', 'sf_enemy_mage_ns', [1, 0], 9, 0);
  reg('sf_enemy_mage_move_north', 'sf_enemy_mage_ns', [2, 2], 6, -1);
  reg('sf_enemy_mage_attack_north', 'sf_enemy_mage_ns', [3, 2], 9, 0);

  reg('sf_boss_knight_walk_south', 'sf_boss_knight_ns', [0, 1, 0, 1], 7, -1);
  reg('sf_boss_knight_slash_south', 'sf_boss_knight_ns', [1, 0], 9, 0);
  reg('sf_boss_knight_walk_north', 'sf_boss_knight_ns', [2, 3, 2, 3], 7, -1);
  reg('sf_boss_knight_slash_north', 'sf_boss_knight_ns', [3, 2], 9, 0);

  // M15 P3 + P5 Multi-Frame Animated VFX & Coastal Surf Flipbooks
  reg('sf_fx_slash_arc', 'sf_vfx_slash_arc', [0, 1, 2, 3], 18, 0);
  reg('sf_fx_bomb_explosion', 'sf_vfx_bomb_explosion', [0, 1, 2, 3], 13, 0);
  reg('sf_fx_bush_leaves', 'sf_vfx_bush_leaves', [0, 1, 2, 3], 14, 0);
  reg('sf_fx_water_splash', 'sf_vfx_water_splash', [0, 1, 2, 3], 14, 0);
  reg('sf_fx_pickup_sparkle', 'sf_vfx_pickup_sparkle', [0, 1, 2, 3], 14, 0);
  reg('sf_beach_shore', 'sf_vfx_beach_shore', [0, 1, 2, 1], 4.5, -1);
  // M28 P2.7 Lit Dungeon Brazier Flame & Arcane Orb VFX
  reg('sf_brazier_flame', 'sf_brazier_lit_3f', [0, 1, 2], 7.5, -1);
  reg('sf_fx_arcane_orb', 'sf_vfx_arcane_orb_3f', [0, 1, 2], 11, -1);
  // M48-M50 v1.2 Pot Shards VFX, Ancient Moss Guardian Boss & Mimic Chest Ambush
  reg('sf_fx_pot_shards', 'sf_vfx_pot_shards', [0, 1, 2, 3], 16, 0);
  reg('sf_boss_moss_idle', 'sf_boss_moss_guardian', [0, 1], 3, -1);
  reg('sf_boss_moss_walk', 'sf_boss_moss_guardian', [1, 2, 3, 2], 5.5, -1);
  reg('sf_boss_moss_windup', 'sf_boss_moss_guardian', [4], 5, 0);
  reg('sf_boss_moss_slam', 'sf_boss_moss_guardian', [5, 6], 8, 0);
  reg('sf_boss_moss_hurt', 'sf_boss_moss_guardian', [7], 6, 0);
  reg('sf_enemy_mimic_idle', 'sf_enemy_mimic', [0], 2, -1);
  reg('sf_enemy_mimic_move', 'sf_enemy_mimic', [1, 2], 8.5, -1);
  reg('sf_enemy_mimic_attack', 'sf_enemy_mimic', [1, 2, 1], 11, 0);
  reg('sf_enemy_mimic_hurt', 'sf_enemy_mimic', [3], 7, 0);
  // M52 v1.3.0 Living Environment Wind-Sway, Hearth Flame / Chimney Smoke & 3f Chest Open Sequence
  reg('sf_tree_wind_sway', 'sf_tree_wind_sway_3f', [0, 1, 2, 1], 3.5, -1);
  reg('sf_flowers_wind_sway', 'sf_flowers_sway_3f', [0, 1, 2, 1], 4.2, -1);
  reg('sf_hearth_flame_flicker', 'sf_hearth_flame_smoke_4f', [0, 1], 6.5, -1);
  reg('sf_chimney_smoke_puff', 'sf_hearth_flame_smoke_4f', [2, 3], 3.0, -1);
  reg('sf_chest_open_seq', 'sf_chest_open_seq_3f', [0, 1, 2], 9, 0);
  // M60 v1.4.0 Dedicated Astral Archmage Caster Boss (0..1 idle, 2..3 float, 4 ward, 5 windup, 5..6 cast, 7 stagger)
  reg('sf_boss_archmage_idle', 'sf_boss_archmage', [0, 1], 4, -1);
  reg('sf_boss_archmage_float', 'sf_boss_archmage', [2, 3, 0, 1], 6, -1);
  reg('sf_boss_archmage_ward', 'sf_boss_archmage', [4], 4, -1);
  reg('sf_boss_archmage_windup', 'sf_boss_archmage', [5], 6, -1);
  reg('sf_boss_archmage_cast', 'sf_boss_archmage', [5, 6], 9, -1);
  reg('sf_boss_archmage_stagger', 'sf_boss_archmage', [7], 6, 0);
  // M69 v1.5.0 Armored Moldorm Serpent Boss (head + armored body + glowing tail weakpoint) & 4f Wall Torch
  reg('sf_boss_serpent_idle', 'sf_boss_serpent_head', [0, 1], 5, -1);
  reg('sf_boss_serpent_windup', 'sf_boss_serpent_head', [1, 2], 8, -1);
  reg('sf_boss_serpent_lunge', 'sf_boss_serpent_head', [2, 3], 12, -1);
  reg('sf_boss_serpent_hurt', 'sf_boss_serpent_head', [3], 10, 0);
  reg('sf_boss_serpent_body', 'sf_boss_serpent_seg', [0, 1], 5, -1);
  reg('sf_boss_serpent_tail', 'sf_boss_serpent_seg', [2, 3], 8, -1);
  reg('sf_wall_torch_flicker', 'sf_wall_torch_lit_4f', [0, 1, 2, 3], 8, -1);
  // M77 v1.6.0 Royal Slime King (8f), Celestial Astral Dragon (8f), Plaza Fountain (3f) & Campfire (4f)
  reg('sf_boss_slime_king_idle', 'sf_boss_slime_king', [0, 1, 2, 1], 5, -1);
  reg('sf_boss_slime_king_wobble', 'sf_boss_slime_king', [1, 2, 3, 2], 8, -1);
  reg('sf_boss_slime_king_windup', 'sf_boss_slime_king', [4], 6, 0);
  reg('sf_boss_slime_king_leap', 'sf_boss_slime_king', [5], 8, 0);
  reg('sf_boss_slime_king_slam', 'sf_boss_slime_king', [6, 5], 9, 0);
  reg('sf_boss_slime_king_hurt', 'sf_boss_slime_king', [7], 6, 0);
  reg('sf_boss_dragon_idle', 'sf_boss_astral_dragon', [0, 1, 2, 1], 6, -1);
  reg('sf_boss_dragon_hover', 'sf_boss_astral_dragon', [1, 2, 3, 2], 8, -1);
  reg('sf_boss_dragon_windup', 'sf_boss_astral_dragon', [4], 6, 0);
  reg('sf_boss_dragon_breath', 'sf_boss_astral_dragon', [4, 5], 9, -1);
  reg('sf_boss_dragon_sweep', 'sf_boss_astral_dragon', [6], 8, 0);
  reg('sf_boss_dragon_hurt', 'sf_boss_astral_dragon', [7], 6, 0);
  reg('sf_plaza_fountain_flow', 'sf_plaza_fountain_3f', [0, 1, 2, 1], 6, -1);
  reg('sf_campfire_flicker', 'sf_campfire_lit_4f', [0, 1, 2, 3], 8, -1);
}
