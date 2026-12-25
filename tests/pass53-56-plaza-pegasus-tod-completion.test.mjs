// ============================================================
// Passes 53 -> 56 (Milestones 73-76) Verification Suite
// Covers:
//   - Pass 53 (M73): 5 curated official sprites in public/anim/ + ANIM_IMAGES (<12 MB),
//     shouldPlaceCobblePlaza (including Nova Village cottage doorsteps & castle_tower),
//     drawPathAwareCobbleWangLayer & computeWaterOverPathAlpha path preservation.
//   - Pass 54 (M74): computePegasusChargeState & evaluateAerialJumpSlash.
//   - Pass 55 (M75): Time-of-Day outdoor grading (resolveOutdoorTimeOfDay,
//     cameraPostFxPreset, createDioramaPointLightRig setLightPosition / setIntensityMultiplier).
//   - Pass 56 (M76): computeIslandCompletion (0% -> partial -> 100% + nextDiscoveryHint ZH/EN).
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import {
  shouldPlaceCobblePlaza,
  drawPathAwareCobbleWangLayer,
  computeWaterOverPathAlpha,
} from '../src/textures/softTerrain.js';
import {
  PEGASUS_CHARGE_HOLD_MS,
  PEGASUS_SPRINT_MS,
  PEGASUS_SPRINT_SPEED_MULT,
  PEGASUS_IMPACT_DMG,
  computePegasusChargeState,
  evaluateAerialJumpSlash,
} from '../src/core/zeldaActions.js';
import {
  TIME_OF_DAY_MODES,
  TIME_OF_DAY_PRESETS,
  resolveOutdoorTimeOfDay,
  cameraPostFxPreset,
  createDioramaPointLightRig,
} from '../src/display/phaser4Fx.js';
import { computeIslandCompletion } from '../src/core/islandCompletion.js';
import { SECRET_CHESTS } from '../src/core/treasures.js';
import { HEART_PIECES } from '../src/core/heartPieces.js';
import { VALID_RELIC_IDS } from '../src/core/relics.js';
import { BOUNTIES } from '../src/core/bounties.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Pass 53 (M73): 5 curated sprites exist in public/anim/ + ANIM_IMAGES and anim stays < 12 MB', () => {
  const expectedKeys = [
    'sf_loot_heart',
    'sf_castle_tower',
    'sf_plants_field',
    'sf_vfx_fire_burst',
    'sf_vfx_gold_sweep',
  ];
  for (const k of expectedKeys) {
    assert.ok(ANIM_IMAGES[k], `ANIM_IMAGES must register ${k}`);
    const full = path.join(ROOT, 'public', ANIM_IMAGES[k]);
    assert.ok(fs.existsSync(full), `${full} must exist on disk`);
    assert.ok(fs.statSync(full).size > 200, `${k} webp must be non-empty`);
  }
  const animDir = path.join(ROOT, 'public', 'anim');
  let totalBytes = 0;
  for (const name of fs.readdirSync(animDir)) {
    totalBytes += fs.statSync(path.join(animDir, name)).size;
  }
  const mb = totalBytes / (1024 * 1024);
  assert.ok(mb < 12.0, `public/anim/ must remain < 12.0 MB, got ${mb.toFixed(2)} MB`);
});

test('Pass 53 (M73): shouldPlaceCobblePlaza includes Village cottage doorsteps & castle_tower, and drawPathAwareCobbleWangLayer is exported', () => {
  assert.equal(typeof drawPathAwareCobbleWangLayer, 'function');
  const grid = Array.from({ length: 12 }, () => Array(12).fill(0));
  const villageDef = {
    key: 'Village',
    ambient: null,
    w: 12,
    h: 12,
    grid,
    colliding: [],
    props: [
      { type: 'cottage', enterTo: 'Shop', variant: 'blue', x: 5 * 128 + 64, y: 5 * 128 + 64 },
      { type: 'cottage', x: 9 * 128 + 64, y: 5 * 128 + 64 },
    ],
  };
  // Enterable blue cottage doorstep (doorOffsetX = -88 -> tx=4, ty=6) gets cobble plaza
  assert.equal(shouldPlaceCobblePlaza(villageDef, 4, 6), true);
  // Non-enterable cottage doorstep does NOT get cobble plaza
  assert.equal(shouldPlaceCobblePlaza(villageDef, 9, 6), false);

  const towerDef = {
    key: 'C11F',
    ambient: null,
    w: 12,
    h: 12,
    grid,
    colliding: [],
    props: [{ type: 'castle_tower', x: 6 * 128 + 64, y: 6 * 128 + 64 }],
  };
  assert.equal(shouldPlaceCobblePlaza(towerDef, 6, 6), true);
  assert.equal(shouldPlaceCobblePlaza({ ...towerDef, ambient: '#12101e' }, 6, 6), false);

  // Path-aware masking drops non-cobble green quadrant over adjacent path corners (u=0.05,v=0.05 -> NW path corner while SW is cobble)
  const alphaOnPathCorner = computeWaterOverPathAlpha(0.05, 0.05, 1, 8);
  assert.ok(alphaOnPathCorner < 0.05, `non-cobble path corner must be transparent, got ${alphaOnPathCorner}`);
});

test('Pass 54 (M74): computePegasusChargeState & evaluateAerialJumpSlash pure contracts', () => {
  assert.equal(PEGASUS_CHARGE_HOLD_MS, 320);
  assert.equal(PEGASUS_SPRINT_MS, 520);
  assert.ok(PEGASUS_SPRINT_SPEED_MULT >= 2.0);
  assert.equal(PEGASUS_IMPACT_DMG, 2);

  const idle = computePegasusChargeState({ holdingDash: false, chargeStartAt: 0, nowMs: 1000, blocked: false });
  assert.equal(idle.charging, false);
  assert.equal(idle.progress, 0);
  assert.equal(idle.ready, false);

  const mid = computePegasusChargeState({ holdingDash: true, chargeStartAt: 1000, nowMs: 1160, blocked: false });
  assert.equal(mid.charging, true);
  assert.ok(mid.progress >= 0.45 && mid.progress <= 0.55);
  assert.equal(mid.ready, false);

  const ready = computePegasusChargeState({ holdingDash: true, chargeStartAt: 1000, nowMs: 1350, blocked: false });
  assert.equal(ready.charging, true);
  assert.equal(ready.progress, 1);
  assert.equal(ready.ready, true);

  const blocked = computePegasusChargeState({ holdingDash: true, chargeStartAt: 1000, nowMs: 1350, blocked: true });
  assert.equal(blocked.charging, false);
  assert.equal(blocked.ready, false);

  const ground = evaluateAerialJumpSlash({ isAirborne: false, baseDmg: 2 });
  assert.equal(ground.isAerial, false);
  assert.equal(ground.dmgBonus, 0);
  assert.equal(ground.totalDmg, 2);
  assert.equal(ground.reachMult, 1);

  const aerial = evaluateAerialJumpSlash({ isAirborne: true, baseDmg: 2 });
  assert.equal(aerial.isAerial, true);
  assert.equal(aerial.dmgBonus, 1);
  assert.equal(aerial.totalDmg, 3);
  assert.ok(aerial.reachMult >= 1.24);
});

test('Pass 55 (M75): Time-of-Day presets, cameraPostFxPreset compatibility, and PointLight rig dynamic position & scale', () => {
  assert.deepEqual([...TIME_OF_DAY_MODES], ['auto', 'day', 'golden', 'twilight']);
  assert.equal(resolveOutdoorTimeOfDay('Village', 'auto'), 'day');
  assert.equal(resolveOutdoorTimeOfDay('C4F', 'auto'), 'golden');
  assert.equal(resolveOutdoorTimeOfDay('C5F', 'auto'), 'golden');
  assert.equal(resolveOutdoorTimeOfDay('C6F', 'auto'), 'golden');
  assert.equal(resolveOutdoorTimeOfDay('C7F', 'auto'), 'twilight');
  assert.equal(resolveOutdoorTimeOfDay('C8F', 'auto'), 'twilight');
  assert.equal(resolveOutdoorTimeOfDay('C10F', 'auto'), 'twilight');
  assert.equal(resolveOutdoorTimeOfDay('C11F', 'auto'), 'day');
  assert.equal(resolveOutdoorTimeOfDay('Village', 'golden'), 'golden');
  assert.equal(resolveOutdoorTimeOfDay('Village', 'twilight'), 'twilight');

  // Default Village cameraPostFxPreset contract stays unchanged
  const defVillage = cameraPostFxPreset({ key: 'Village', ambient: null });
  assert.equal(defVillage.warmth, 1.0);
  assert.equal(defVillage.coolShadow, 0.85);
  assert.equal(defVillage.bloomAmount, 0.20);

  const golden = cameraPostFxPreset({ key: 'Village', ambient: null }, { todMode: 'golden' });
  assert.equal(golden.warmth, TIME_OF_DAY_PRESETS.golden.warmth);
  assert.ok(golden.warmth > defVillage.warmth);

  const twilight = cameraPostFxPreset({ key: 'Village', ambient: null }, { todMode: 'twilight' });
  assert.equal(twilight.coolShadow, TIME_OF_DAY_PRESETS.twilight.coolShadow);
  assert.ok(twilight.coolShadow > defVillage.coolShadow);

  // WebGL stub PointLight rig supports setLightPosition and setIntensityMultiplier
  const created = [];
  const fakeScene = {
    renderer: { type: 2 },
    add: {
      layer: () => ({ setDepth() {}, add() {}, destroy() {} }),
      pointlight: (x, y, color, radius, intensity, attenuation) => {
        const obj = {
          x, y, color, radius, intensity, attenuation, active: true, visible: true,
          setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
          setVisible(v) { this.visible = v; return this; },
          destroy() { this.active = false; },
        };
        created.push(obj);
        return obj;
      },
    },
  };
  const rig = createDioramaPointLightRig(fakeScene, { intensityScale: 1.0 });
  assert.equal(rig.enabled, true);
  rig.addLight({ id: 'boss:serpent_tail', x: 100, y: 200, color: 0xff6e48, radius: 195, intensity: 0.24 });
  assert.equal(rig.setLightPosition('boss:serpent_tail', 420, 560), true);
  assert.equal(created[0].x, 420);
  assert.equal(created[0].y, 560);
  assert.equal(rig.setLightPosition('missing', 0, 0), false);
  const scaled = rig.setIntensityMultiplier(1.42);
  assert.equal(scaled, 1.42);
  assert.ok(Math.abs(created[0].intensity - 0.24 * 1.42) < 1e-6);

  // Canvas fallback stub safely exposes no-ops
  const canvasRig = createDioramaPointLightRig({ renderer: { type: 1 } });
  assert.equal(canvasRig.enabled, false);
  assert.equal(canvasRig.setLightPosition('x', 1, 2), false);
  assert.equal(canvasRig.setIntensityMultiplier(1.5), 1.0);
});

test('Pass 56 (M76): computeIslandCompletion computes 0% -> partial -> 100% and bilingual nextDiscoveryHint', () => {
  const empty = computeIslandCompletion({});
  assert.equal(empty.chaptersCleared, 0);
  assert.equal(empty.chaptersTotal, 7);
  assert.equal(empty.chestsFound, 0);
  assert.equal(empty.chestsTotal, 5);
  assert.equal(empty.heartPiecesFound, 0);
  assert.equal(empty.heartPiecesTotal, 4);
  assert.equal(empty.relicsFound, 0);
  assert.equal(empty.relicsTotal, 2);
  assert.equal(empty.bountiesUnlocked, 0);
  assert.equal(empty.bountiesTotal, 10);
  assert.equal(empty.earned, 0);
  assert.equal(empty.total, 28);
  assert.equal(empty.completionPct, 0);
  assert.equal(empty.bossRushCleared, false);
  assert.match(empty.nextDiscoveryHint('zh'), /第 2 章/);
  assert.match(empty.nextDiscoveryHint('en'), /Ch\.2/);

  // Partial state: Ch.2 chest opened -> next hint points to Ch.3 Piece of Heart!
  const partial = computeIslandCompletion({
    progress: { 1: { done: true }, 2: { done: true } },
    chestsOpened: new Set(['chest_ch2']),
    heartPieces: new Set(),
    relics: new Set(['solar_amulet']),
    bounties: new Set(['bush_harvester', 'orb_parry']),
  }, { bestMs: 120000, bestRank: 'A' });
  assert.equal(partial.earned, 2 + 1 + 0 + 1 + 2);
  assert.equal(partial.completionPct, Math.round((6 / 28) * 100));
  assert.equal(partial.bossRushCleared, true);
  assert.match(partial.nextDiscoveryHint('zh'), /第 3 章.*心之碎片/);
  assert.match(partial.nextDiscoveryHint('en'), /Ch\.3 Piece of Heart/);

  // 100% state: all 28 milestones earned across 7 hand-built chapters
  const fullProgress = {};
  for (let i = 1; i <= 7; i++) fullProgress[i] = { done: true };
  const full = computeIslandCompletion({
    progress: fullProgress,
    chestsOpened: new Set(Object.keys(SECRET_CHESTS)),
    heartPieces: new Set(HEART_PIECES.map((p) => p.id)),
    relics: new Set(VALID_RELIC_IDS),
    bounties: new Set(BOUNTIES.map((b) => b.id)),
  }, { bestMs: 88000, bestRank: 'S' });
  assert.equal(full.earned, 28);
  assert.equal(full.completionPct, 100);
  assert.match(full.nextDiscoveryHint('zh'), /100%/);
  assert.match(full.nextDiscoveryHint('en'), /100%/);
});
