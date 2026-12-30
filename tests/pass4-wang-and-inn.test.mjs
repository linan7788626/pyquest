import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIM_SHEETS, ANIM_IMAGES, createAnimSheetAnims } from '../src/assets/animSheets.js';
import { computeDualWangMask, wangCellSourceRect } from '../src/textures/softTerrain.js';
import { VILLAGE_COTTAGES, TOWN_NPC_SPECS, stepTownNpc } from '../src/data/cottageInteriors.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { T, buildVillage, carveSafeAbyssChasms } from '../src/data/maps.js';
import { NLI_GROUND_PROFILES } from '../src/textures/nliGroundProfiles.js';
import { INDOOR_AMBIENT_RGB } from '../src/display/dioramaLighting.js';
import { cameraPostFxPreset, inferLightPreset } from '../src/display/phaser4Fx.js';

test('Pass 4 exports all 14 P2.5 & P2.6 assets on disk and registers animations', () => {
  const expectedSheets = [
    'sf_npc_shopkeeper_walk_side_4f',
    'sf_npc_shopkeeper_walk_ns_4f',
    'sf_npc_blacksmith_walk_side_4f',
    'sf_npc_blacksmith_walk_ns_4f',
  ];
  const expectedImages = [
    'sf_inn_bar',
    'sf_inn_banquet_table',
    'sf_inn_cask_rack',
    'sf_inn_chandelier',
    'sf_wang_grass_dirt',
    'sf_wang_grass_water',
    'sf_wang_sand_water',
    'sf_wang_grass_sand',
    'sf_wang_grass_moss',
    'sf_wang_floor_pit',
  ];

  for (const k of expectedSheets) {
    assert.ok(k in ANIM_SHEETS, `missing ANIM_SHEETS key ${k}`);
    const rel = ANIM_SHEETS[k][0].replace(/^\.\//, '');
    const abs = resolve(process.cwd(), 'public', rel);
    assert.ok(existsSync(abs) && statSync(abs).size > 2000, `missing sheet file ${abs}`);
  }
  for (const k of expectedImages) {
    assert.ok(k in ANIM_IMAGES, `missing ANIM_IMAGES key ${k}`);
    const rel = ANIM_IMAGES[k].replace(/^\.\//, '');
    const abs = resolve(process.cwd(), 'public', rel);
    assert.ok(existsSync(abs) && statSync(abs).size > 2000, `missing image file ${abs}`);
  }

  const created = new Set();
  const scene = {
    textures: { exists: () => true },
    anims: {
      exists: (k) => created.has(k),
      generateFrameNumbers: (sheet, cfg) => ({ sheet, ...cfg }),
      create: (cfg) => created.add(cfg.key),
    },
  };
  createAnimSheetAnims(scene);
  for (const animKey of [
    'sf_shopkeeper_walk_side', 'sf_shopkeeper_walk_south', 'sf_shopkeeper_walk_north',
    'sf_blacksmith_walk_side', 'sf_blacksmith_walk_south', 'sf_blacksmith_walk_north',
  ]) {
    assert.ok(created.has(animKey), `missing animation ${animKey}`);
  }
});

test('computeDualWangMask & wangCellSourceRect produce exact TL*8+TR*4+BR*2+BL*1 bitmasks aligned to primal boundaries', () => {
  // 4x4 grid with a 2x2 water pond at (1..2, 1..2)
  const isB = (x, y) => x >= 1 && x <= 2 && y >= 1 && y <= 2;
  // Dual cell (0,0) has TL=(0,0)=0, TR=(1,0)=0, BR=(1,1)=1, BL=(0,1)=0 -> mask 2 (SE corner)
  assert.equal(computeDualWangMask(4, 4, 0, 0, isB), 2);
  // Dual cell (1,0) has TL=(1,0)=0, TR=(2,0)=0, BR=(2,1)=1, BL=(1,1)=1 -> mask 3 (South half)
  assert.equal(computeDualWangMask(4, 4, 1, 0, isB), 3);
  // Dual cell (1,1) is pure interior water -> mask 15
  assert.equal(computeDualWangMask(4, 4, 1, 1, isB), 15);
  // Out-of-bounds clamping at (-1,-1) clamps to (0,0)=0 -> mask 0
  assert.equal(computeDualWangMask(4, 4, -1, -1, isB), 0);

  assert.deepEqual(wangCellSourceRect(0), { sx: 0, sy: 0, sw: 256, sh: 256 });
  assert.deepEqual(wangCellSourceRect(3), { sx: 768, sy: 0, sw: 256, sh: 256 });
  assert.deepEqual(wangCellSourceRect(15), { sx: 768, sy: 768, sw: 256, sh: 256 });
});

test('VillageInn evening interior & 4-way walking artisans are wired cleanly', () => {
  assert.equal(TOWN_NPC_SPECS.shopkeeper.walkPrefix, 'sf_shopkeeper_walk');
  assert.equal(TOWN_NPC_SPECS.blacksmith.walkPrefix, 'sf_blacksmith_walk');

  const inn = VILLAGE_COTTAGES.VillageInn.buildMap();
  assert.equal(inn.interiorStyle, 'cottage');
  assert.equal(inn.moodPreset, 'evening');
  assert.ok(inn.props.some((p) => p.type === 'inn_bar'));
  assert.ok(inn.props.some((p) => p.type === 'inn_banquet_table'));
  assert.ok(inn.props.some((p) => p.type === 'inn_cask_rack'));
  assert.ok(inn.props.some((p) => p.type === 'inn_chandelier'));
  assert.ok(NLI_GROUND_PROFILES.VillageInn);
  assert.ok(INDOOR_AMBIENT_RGB.VillageInn.every((c) => c >= 100));

  const eveningPost = cameraPostFxPreset(inn);
  const dayCottage = cameraPostFxPreset(VILLAGE_COTTAGES.VillageShop.buildMap());
  assert.ok(eveningPost.warmth > dayCottage.warmth);
  assert.ok(eveningPost.vignetteStrength > dayCottage.vignetteStrength);
  assert.equal(inferLightPreset('sf_inn_chandelier'), 'lantern');

  // Verify Shopkeeper walks with 4-way walk animation
  const shop = VILLAGE_COTTAGES.VillageShop.buildMap();
  const boli = shop.props.find((p) => p.dialogId === 'shopkeeper_boli');
  assert.ok(Array.isArray(boli.waypoints) && boli.waypoints.length >= 2);
  const npcState = {
    x: boli.x,
    y: boli.y,
    facing: 'south',
    moving: false,
    idleAnim: TOWN_NPC_SPECS.shopkeeper.idleAnim,
    talkAnim: TOWN_NPC_SPECS.shopkeeper.talkAnim,
    walkPrefix: TOWN_NPC_SPECS.shopkeeper.walkPrefix,
    waypoints: boli.waypoints,
    waypointIdx: 1,
    pauseTimer: 0,
    speed: boli.speed,
  };
  const step = stepTownNpc(npcState, { heroX: 2000, heroY: 2000, dtSec: 0.05 });
  assert.equal(step.moved, true);
  assert.equal(step.animKey, 'sf_shopkeeper_walk_side');
});

test('carveSafeAbyssChasms carves conflict-free 2x2 T.VOID chasms in all 11 Lairs without touching Village', () => {
  const village = buildVillage(CHAPTERS[0]);
  assert.equal(carveSafeAbyssChasms(village), 0);
  assert.equal(village.grid.flat().filter((v) => v === T.VOID).length, 0);

  for (const ch of CHAPTERS) {
    const lair = ch.buildLair(ch);
    const voidCount = lair.grid.flat().filter((v) => v === T.VOID).length;
    assert.ok(voidCount >= 4 && voidCount % 4 === 0, `${lair.key} should have >=1 safe 2x2 T.VOID chasm (got ${voidCount})`);
    // Every spawn/rune/prop/slime/boss must sit >= 2.0 tiles clear of any T.VOID cell
    for (let y = 0; y < lair.h; y++) {
      for (let x = 0; x < lair.w; x++) {
        if (lair.grid[y][x] !== T.VOID) continue;
        for (const pr of lair.props) {
          if (pr.type === 'rope_bridge') continue;
          assert.ok(Math.hypot(pr.x / 128 - (x + 0.5), pr.y / 128 - (y + 0.5)) >= 2.0, `${lair.key} prop ${pr.type} too close to VOID`);
        }
        for (const sp of Object.values(lair.spawns)) {
          assert.ok(Math.hypot(sp.x / 128 - (x + 0.5), sp.y / 128 - (y + 0.5)) >= 2.0, `${lair.key} spawn too close to VOID`);
        }
      }
    }
  }
});
