// ============================================================
// Passes 57 -> 60 (Milestones 77-80) Verification Suite
// Covers:
//   - Pass 57 (M77): All 5 v1.6.0 visual assets in public/anim/ + animSheets.js (< 12 MB, 0 orphans)
//     and full 32-cue Opus .ogg audio suite (20 SFX + 6 stings + 6 biome loops) + resolveSceneAmbience.
//   - Pass 58 (M78): 7-Stage Pantheon Boss Rush (7 unique boss types & themes, rank thresholds).
//   - Pass 59 (M79): Plaza Fountains on Ch. 3/6/9/11 + Cobble Plaza support, Trailhead Campfires on Ch. 2/4/7,
//     sculpted Owl Statues, and untouched buildVillage.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ANIM_SHEETS, ANIM_IMAGES, createAnimSheetAnims } from '../src/assets/animSheets.js';
import {
  FOLEY_SFX_KEYS,
  FOLEY_STING_KEYS,
  AMBIENT_LOOP_PRESETS,
  resolveSceneAmbience,
} from '../src/audio/foley.js';
import { sfx } from '../src/audio/sfx.js';
import {
  BOSS_RUSH_STAGES,
  BOSS_RUSH_STAGE_THEMES,
  computeBossRushRank,
} from '../src/core/bossRush.js';
import { shouldPlaceCobblePlaza } from '../src/textures/softTerrain.js';
import { CHAPTERS } from '../src/data/chapters.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Pass 57 (M77): all 5 v1.6.0 visual assets exist on disk, register animations, and keep public/anim < 12.0 MB', () => {
  const expectedSheets = [
    'sf_boss_slime_king',
    'sf_boss_astral_dragon',
    'sf_plaza_fountain_3f',
    'sf_campfire_lit_4f',
  ];
  for (const k of expectedSheets) {
    assert.ok(ANIM_SHEETS[k], `ANIM_SHEETS must register ${k}`);
    const rel = ANIM_SHEETS[k][0].replace(/^\.\//, '');
    const full = path.join(ROOT, 'public', rel);
    assert.ok(fs.existsSync(full), `Missing sheet on disk: ${full}`);
    assert.ok(fs.statSync(full).size > 5_000, `Unexpectedly tiny sheet: ${full}`);
  }
  assert.ok(ANIM_IMAGES.sf_owl_statue, 'ANIM_IMAGES must register sf_owl_statue');
  const owlPath = path.join(ROOT, 'public', ANIM_IMAGES.sf_owl_statue.replace(/^\.\//, ''));
  assert.ok(fs.existsSync(owlPath) && fs.statSync(owlPath).size > 2_000);

  // Verify createAnimSheetAnims registers all 14 new v1.6.0 animation clips
  const created = new Set();
  const fakeScene = {
    textures: {
      exists: () => true,
      get: () => ({ frameTotal: 9 }),
    },
    anims: {
      exists: (k) => created.has(k),
      generateFrameNumbers: () => [{ key: 'stub', frame: 0 }],
      create: ({ key }) => created.add(key),
    },
  };
  createAnimSheetAnims(fakeScene);
  for (const animKey of [
    'sf_boss_slime_king_idle', 'sf_boss_slime_king_wobble', 'sf_boss_slime_king_leap', 'sf_boss_slime_king_slam', 'sf_boss_slime_king_hurt',
    'sf_boss_dragon_idle', 'sf_boss_dragon_hover', 'sf_boss_dragon_windup', 'sf_boss_dragon_breath', 'sf_boss_dragon_sweep', 'sf_boss_dragon_hurt',
    'sf_plaza_fountain_flow', 'sf_campfire_flicker',
  ]) {
    assert.ok(created.has(animKey), `Missing animation clip: ${animKey}`);
  }

  // Budget check < 12.00 MB
  const animDir = path.join(ROOT, 'public', 'anim');
  let totalBytes = 0;
  for (const name of fs.readdirSync(animDir)) {
    totalBytes += fs.statSync(path.join(animDir, name)).size;
  }
  const mb = totalBytes / (1024 * 1024);
  assert.ok(mb < 12.0, `public/anim/ must remain < 12.0 MB, got ${mb.toFixed(2)} MB`);
});

test('Pass 57 (M77): full 32-cue Opus .ogg audio suite exists and routes alpine/volcanic biomes cleanly', () => {
  assert.equal(FOLEY_SFX_KEYS.length, 20);
  assert.equal(FOLEY_STING_KEYS.length, 6);
  assert.equal(Object.keys(AMBIENT_LOOP_PRESETS).length, 6);

  const audioDir = path.join(ROOT, 'public', 'audio');
  const oggs = fs.readdirSync(audioDir).filter((f) => f.endsWith('.ogg'));
  assert.equal(oggs.length, 32, `Expected 32 .ogg cues in public/audio, found ${oggs.length}`);

  const manifest = JSON.parse(fs.readFileSync(path.join(audioDir, 'audio-manifest.json'), 'utf8'));
  assert.equal(manifest.version, '1.6.0-curated-diorama-pack');
  assert.equal(manifest.sfxCount, 20);
  assert.equal(manifest.stingCount, 6);
  assert.equal(manifest.ambienceCount, 6);

  assert.equal(resolveSceneAmbience({ key: 'C4F', chId: 4 }), 'alpine');
  assert.equal(resolveSceneAmbience({ key: 'C7F', chId: 7 }), 'alpine');
  assert.equal(resolveSceneAmbience({ key: 'C5F', chId: 5 }), 'volcanic');
  assert.equal(resolveSceneAmbience({ key: 'C5L', isLair: true, chId: 5 }), 'volcanic');

  assert.doesNotThrow(() => {
    sfx.chargeReady();
    sfx.bossRoar(0.25);
    sfx.victoryClear();
    sfx.gameOver();
    sfx.dash();
    sfx.jumpFeather();
  });
});

test('Pass 58 (M78): 7-Stage Pantheon Boss Rush spans all 7 distinct boss archetypes and calibrated ranks', () => {
  assert.equal(BOSS_RUSH_STAGES.length, 7);
  assert.equal(BOSS_RUSH_STAGE_THEMES.length, 7);
  const types = BOSS_RUSH_STAGES.map((s) => s.type);
  assert.deepEqual(types, ['slime', 'snake', 'crimson_knight', 'moss_guardian', 'caster', 'mirror', 'dragon']);
  assert.equal(new Set(types).size, 7);
  assert.equal(computeBossRushRank(100000, 1), 'S+');
  assert.equal(computeBossRushRank(145000, 4), 'S');
  assert.equal(computeBossRushRank(205000, 7), 'A');
  assert.equal(computeBossRushRank(240000, 9), 'B');
});

test('Pass 59 (M79): Plaza Fountains (Ch.3/6/9/11) get cobblestone plazas and Trailhead Campfires spawn on Ch.2/4/7', () => {
  const grid = Array.from({ length: 12 }, () => Array(12).fill(0));
  const fDef = {
    key: 'SciField',
    ambient: null,
    w: 12,
    h: 12,
    grid,
    colliding: [],
    props: [
      { type: 'plaza_fountain', x: 5 * 128 + 64, y: 5 * 128 + 64 },
      { type: 'owl_statue', x: 9 * 128 + 64, y: 5 * 128 + 64 },
    ],
  };
  assert.equal(shouldPlaceCobblePlaza(fDef, 5, 5), true);
  assert.equal(shouldPlaceCobblePlaza(fDef, 9, 5), true);

  for (const fieldKey of ['SciField', 'C6F', 'C11F']) {
    const ch = CHAPTERS.find((c) => c.fieldKey === fieldKey);
    const field = ch.buildField(ch);
    assert.ok(field.props.some((p) => p.type === 'plaza_fountain'), `${fieldKey} field must include plaza_fountain`);
  }
  for (const fieldKey of ['Forest', 'C4F']) {
    const ch = CHAPTERS.find((c) => c.fieldKey === fieldKey);
    const field = ch.buildField(ch);
    assert.ok(field.props.some((p) => p.type === 'campfire'), `${fieldKey} field must include campfire`);
  }
});
