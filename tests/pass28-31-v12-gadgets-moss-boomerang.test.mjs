import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIM_SHEETS, ANIM_IMAGES, createAnimSheetAnims } from '../src/assets/animSheets.js';
import {
  BOOMERANG_FLIGHT_MS,
  BOOMERANG_RANGE,
  computeBoomerangPose,
} from '../src/core/zeldaActions.js';
import {
  CRACKED_SHAKE_MS,
  CRACKED_RESPAWN_MS,
  TIMED_SWITCH_WINDOW_MS,
  findNearestLiftableBarrel,
  stepCrackedFloorTile,
  evaluateTimedSwitch,
} from '../src/core/dungeonPuzzles.js';
import { BOUNTIES } from '../src/core/bounties.js';
import { BOSS_RUSH_STAGES, BOSS_RUSH_STAGE_THEMES } from '../src/core/bossRush.js';
import { ACTION_RIBBONS, evaluateContextualRibbon } from '../src/core/actionRibbons.js';
import { CHAPTERS } from '../src/data/chapters.js';

const ANIM_DIR = resolve(process.cwd(), 'public/anim');

test('Pass 28 (M48): all v1.2 sprite sheets, props, and HUD boomerang icon exist and register animations', () => {
  const expectedFiles = [
    'hero_bow_4dir.webp',
    'hero_swim_4dir.webp',
    'hero_item_get_2f.webp',
    'vfx_pot_shards_4f.webp',
    'boss_moss_guardian.webp',
    'enemy_mimic.webp',
    'sf_item_boomerang.webp',
    'sf_clay_pot.webp',
    'sf_cracked_floor.webp',
    'sf_timed_switch.webp',
    'sf_movable_statue.webp',
    'sf_minecart_track_h.webp',
    'sf_minecart_track_curve.webp',
    'sf_ui_icon_boomerang.png',
  ];
  for (const f of expectedFiles) {
    const p = resolve(ANIM_DIR, f);
    assert.ok(existsSync(p) && statSync(p).size > 500, `missing exported v1.2 asset ${f}`);
  }

  for (const k of ['sf_hero_item_get', 'sf_vfx_pot_shards', 'sf_boss_moss_guardian', 'sf_enemy_mimic']) {
    assert.ok(k in ANIM_SHEETS, `missing ANIM_SHEETS key ${k}`);
  }
  for (const k of [
    'sf_item_boomerang', 'sf_clay_pot', 'sf_cracked_floor', 'sf_timed_switch',
    'sf_movable_statue', 'sf_minecart_track_h', 'sf_minecart_track_curve',
  ]) {
    assert.ok(k in ANIM_IMAGES, `missing ANIM_IMAGES key ${k}`);
  }

  const created = new Map();
  const mockScene = {
    textures: {
      exists: () => true,
      get: (k) => ({
        frameTotal: (k === 'sf_hero_bow_4dir' || k === 'sf_hero_swim_4dir') ? 9 : 17,
      }),
    },
    anims: {
      exists: (k) => created.has(k),
      generateFrameNumbers: (sheet, cfg) => ({ sheet, ...cfg }),
      create: (cfg) => created.set(cfg.key, cfg),
    },
  };
  createAnimSheetAnims(mockScene);

  assert.equal(created.get('sf_hero_bow_south')?.frames?.length, 2);
  assert.equal(created.get('sf_hero_swim_east')?.frames?.length, 2);
  for (const key of [
    'sf_hero_item_get',
    'sf_fx_pot_shards',
    'sf_boss_moss_idle',
    'sf_boss_moss_walk',
    'sf_boss_moss_windup',
    'sf_boss_moss_slam',
    'sf_boss_moss_hurt',
    'sf_enemy_mimic_idle',
    'sf_enemy_mimic_move',
    'sf_enemy_mimic_hurt',
  ]) {
    assert.ok(created.has(key), `missing v1.2 animation ${key}`);
  }
});

test('Pass 28 (M48): computeBoomerangPose flies to apex, homes back to moving hero, and unlocks 10th bounty', () => {
  const start = computeBoomerangPose({ originX: 100, originY: 200, heroX: 100, heroY: 200, dirX: 1, dirY: 0, elapsedMs: 0 });
  assert.equal(start.returning, false);
  assert.equal(start.done, false);
  assert.ok(Math.abs(start.x - 100) < 1e-6);

  const apex = computeBoomerangPose({
    originX: 100, originY: 200, heroX: 180, heroY: 240, dirX: 1, dirY: 0,
    elapsedMs: BOOMERANG_FLIGHT_MS / 2,
  });
  assert.equal(apex.returning, false);
  assert.ok(Math.abs(apex.x - (100 + BOOMERANG_RANGE)) < 1e-3);

  const midRet = computeBoomerangPose({
    originX: 100, originY: 200, heroX: 180, heroY: 240, dirX: 1, dirY: 0,
    elapsedMs: BOOMERANG_FLIGHT_MS * 0.75,
  });
  assert.equal(midRet.returning, true);
  assert.equal(midRet.done, false);

  const end = computeBoomerangPose({
    originX: 100, originY: 200, heroX: 180, heroY: 240, dirX: 1, dirY: 0,
    elapsedMs: BOOMERANG_FLIGHT_MS,
  });
  assert.equal(end.done, true);
  assert.ok(Math.abs(end.x - 180) < 1e-3 && Math.abs(end.y - 240) < 1e-3);
  assert.ok(BOUNTIES.some((b) => b.id === 'gale_boomerang'));
});

test('Pass 29 (M49): clay pots are liftable, cracked floor tiles collapse & reform, and timed switches pulse urgently', () => {
  const pot = { kind: 'clay_pot', x: 520, y: 500, broken: false };
  assert.equal(findNearestLiftableBarrel([pot], 500, 500), pot);

  const tile = { phase: 'intact', timerMs: 0 };
  const r0 = stepCrackedFloorTile(tile, { heroDist: 20, heroAirborne: true, dtMs: 16 });
  assert.equal(r0.phase, 'intact');

  const r1 = stepCrackedFloorTile(tile, { heroDist: 20, heroAirborne: false, dtMs: 16 });
  assert.equal(r1.justCracked, true);
  assert.equal(r1.phase, 'shaking');

  let r2 = r1;
  for (let ms = 0; ms < CRACKED_SHAKE_MS + 60; ms += 60) {
    r2 = stepCrackedFloorTile(tile, { heroDist: 200, dtMs: 60 });
    if (r2.phase === 'collapsed') break;
  }
  assert.equal(r2.phase, 'collapsed');

  const hazardGrounded = stepCrackedFloorTile(tile, { heroDist: 24, heroAirborne: false, heroDashing: false, dtMs: 16 });
  assert.equal(hazardGrounded.pitHazard, true);
  const safeAir = stepCrackedFloorTile(tile, { heroDist: 24, heroAirborne: true, heroDashing: false, dtMs: 16 });
  assert.equal(safeAir.pitHazard, false);

  for (let ms = 0; ms < CRACKED_RESPAWN_MS + 120; ms += 60) {
    const r = stepCrackedFloorTile(tile, { heroDist: 300, dtMs: 60 });
    if (r.phase === 'intact') break;
  }
  assert.equal(tile.phase, 'intact');

  const swActive = evaluateTimedSwitch({ activatedAt: 1000, nowMs: 2500 });
  assert.equal(swActive.active, true);
  assert.equal(swActive.urgent, false);
  const swUrgent = evaluateTimedSwitch({ activatedAt: 1000, nowMs: 1000 + TIMED_SWITCH_WINDOW_MS - 900 });
  assert.equal(swUrgent.active, true);
  assert.equal(swUrgent.urgent, true);
  const swExpired = evaluateTimedSwitch({ activatedAt: 1000, nowMs: 1000 + TIMED_SWITCH_WINDOW_MS + 10 });
  assert.equal(swExpired.active, false);
});

test('Pass 30–31 (M50–M51): Ch. 5 C6L hosts BossMossGuardian + Mimic + gadgets, Alpine maps have minecarts, and Boss Rush has 7 unique stages', () => {
  const chMoss = CHAPTERS.find((c) => c.lairKey === 'C6L');
  assert.equal(chMoss.boss, 'moss_guardian');
  const c6l = chMoss.buildLair(chMoss);
  assert.equal(c6l.boss.type, 'moss_guardian');
  assert.ok(c6l.props.some((p) => p.type === 'clay_pot'), 'C6L should have clay_pot breakables');
  assert.ok(c6l.props.some((p) => p.type === 'cracked_floor'), 'C6L should have cracked_floor tiles');
  assert.ok(c6l.props.some((p) => p.type === 'timed_switch'), 'C6L should have a timed_switch');
  assert.ok(c6l.props.some((p) => p.type === 'push_crate' && p.variant === 'statue'), 'C6L sanctum should use movable Owl-Knight Statue');
  assert.ok(c6l.slimes.some((s) => s.variant === 'mimic'), 'C6L should include a Mimic Chest ambush');

  const ch4 = CHAPTERS.find((c) => c.id === 4);
  const c4f = ch4.buildField(ch4);
  assert.ok(c4f.props.some((p) => p.type === 'mountain_minecart'), 'C4F Alpine Highlands should include a mountain_minecart with tracks');

  assert.equal(BOSS_RUSH_STAGES.length, 7);
  assert.equal(BOSS_RUSH_STAGE_THEMES.length, 7);
  assert.equal(new Set(BOSS_RUSH_STAGES.map((s) => s.type)).size, 7);

  const ribbon = evaluateContextualRibbon({
    playerX: 400,
    playerY: 400,
    timedSwitches: [{ x: 480, y: 400, completed: false }],
    seenSet: new Set(['feather_jump', 'astral_bow', 'shield_parry', 'barrel_lift']),
  });
  assert.equal(ribbon?.id, ACTION_RIBBONS.boomerang.id);
});
