import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  ANIM_IMAGES,
  ANIM_SHEETS,
  PORTRAIT_KEYS,
  createAnimSheetAnims,
  portraitAssetUrl,
} from '../src/assets/animSheets.js';
import { resolveDialogueLinePortrait } from '../src/ui/DialogueBox.js';
import {
  shouldPlaceAlpineSlate,
  shouldPlaceAlpineSnow,
  isAstralObsidianSuperCell,
} from '../src/textures/softTerrain.js';
import { FOLEY_STING_KEYS, foley } from '../src/audio/foley.js';
import { bgm } from '../src/audio/bgm.js';
import { sfx } from '../src/audio/sfx.js';
import { TOWN_DIALOGUES } from '../src/data/cottageInteriors.js';
import { weatherPresetForScene } from '../src/display/dioramaWeather.js';
import { T, buildField, buildVillage } from '../src/data/maps.js';
import { getChapter } from '../src/data/chapters.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

test('Pass 40 (M60): Astral Archmage boss spritesheet & 6 animations register cleanly without key collisions', () => {
  assert.ok(ANIM_SHEETS.sf_boss_archmage, 'sf_boss_archmage must be declared in ANIM_SHEETS');
  assert.deepEqual(ANIM_SHEETS.sf_boss_archmage.slice(1), [256, 256]);
  const diskPath = path.join(ROOT, 'public/anim/boss_archmage.webp');
  assert.ok(fs.existsSync(diskPath) && fs.statSync(diskPath).size > 10_000, 'boss_archmage.webp must exist on disk');

  const created = new Map();
  const mockScene = {
    textures: {
      exists: (k) => k === 'sf_boss_archmage',
      get: () => ({ frameTotal: 9 }), // 8 frames + __BASE
    },
    anims: {
      exists: (k) => created.has(k),
      create: (cfg) => created.set(cfg.key, cfg),
      generateFrameNumbers: (sheet, { start, end }) =>
        Array.from({ length: end - start + 1 }, (_, i) => ({ key: sheet, frame: start + i })),
    },
  };
  createAnimSheetAnims(mockScene);
  for (const key of [
    'sf_boss_archmage_idle',
    'sf_boss_archmage_float',
    'sf_boss_archmage_ward',
    'sf_boss_archmage_windup',
    'sf_boss_archmage_cast',
    'sf_boss_archmage_stagger',
  ]) {
    assert.ok(created.has(key), `Missing Archmage anim: ${key}`);
  }
});

test('Pass 41 (M60): All 6 playable speakers resolve across all 13 neutral + emotional portraits (ZH/EN + mood hints)', () => {
  assert.equal(PORTRAIT_KEYS.length, 13, 'Expected 13 total painted portraits (6 neutral + 7 emotions)');
  for (const pk of PORTRAIT_KEYS) {
    assert.ok(ANIM_IMAGES[pk], `Portrait key missing from ANIM_IMAGES: ${pk}`);
    assert.ok(portraitAssetUrl(pk)?.includes('/anim/'), `portraitAssetUrl(${pk}) must resolve under /anim/`);
    const fname = ANIM_IMAGES[pk].split('/anim/')[1];
    assert.ok(fs.existsSync(path.join(ROOT, 'public/anim', fname)), `Missing portrait file on disk: ${fname}`);
  }

  // Shopkeeper / Innkeeper happy (ZH, EN & mood)
  assert.equal(
    resolveDialogueLinePortrait({ name: '老板娘莱拉', line: '莱拉微笑着递上一杯热气腾腾的星光苹果饮！' }),
    'sf_portrait_shopkeeper_happy',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Shopkeeper Boli', line: 'Fresh supplies on the house — enjoy!' }),
    'sf_portrait_shopkeeper_happy',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '波利掌柜', line: '你好', mood: 'happy' }),
    'sf_portrait_shopkeeper_happy',
  );

  // Blacksmith proud (ZH, EN & mood)
  assert.equal(
    resolveDialogueLinePortrait({ name: '铁匠多兰', line: '这柄千锤百炼的精钢好剑正是我的得意杰作！' }),
    'sf_portrait_blacksmith_proud',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Blacksmith Doran', line: 'Fine steel — a razor-sharp masterpiece!' }),
    'sf_portrait_blacksmith_proud',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '铁匠多兰', line: '看看吧', mood: 'proud' }),
    'sf_portrait_blacksmith_proud',
  );

  // Villager excited (ZH, EN & mood)
  assert.equal(
    resolveDialogueLinePortrait({ name: '村民阿星', line: '哇！快看那道星光，真是太神奇了！' }),
    'sf_portrait_villager_excited',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Villager Chen', line: 'Whoa, that is incredible — a legendary hero!' }),
    'sf_portrait_villager_excited',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '村民阿星', line: '嗯', mood: 'excited' }),
    'sf_portrait_villager_excited',
  );

  // Town Guard alert (ZH, EN & mood)
  assert.equal(
    resolveDialogueLinePortrait({ name: '石门卫兵罗万', line: '站住！前方封印出现异动，魔物正在逼近！' }),
    'sf_portrait_guard_alert',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Gate Guard Rowan', line: 'Halt! Stay alert — monsters spotted near the seal!' }),
    'sf_portrait_guard_alert',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '石门卫兵罗万', line: '收到', mood: 'alert' }),
    'sf_portrait_guard_alert',
  );
});

test('Pass 42 (M60): Alpine Frost Snow strictly nests inside 3x3 Mountain Slate cores & Astral Obsidian lights C8L/C9L/C10L', () => {
  for (const fname of [
    'sf_tile_frost_snow.webp',
    'sf_tile_astral_obsidian.webp',
    'sf_wang_slate_snow.webp',
    'sf_wang_floor_obsidian.webp',
  ]) {
    const fp = path.join(ROOT, 'public/anim', fname);
    assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 5_000, `Missing v1.4 terrain WebP: ${fname}`);
  }

  // Verify every snow cell on C4F & C7F sits inside a full 3x3 slate core (0px grass-snow seam invariant)
  const c4f = buildField(getChapter(4));
  const c7f = buildField(getChapter(7));
  const village = buildVillage(getChapter(1));
  for (const def of [c4f, c7f]) {
    const mapKey = def.key;
    assert.ok(def, `Missing map ${mapKey}`);
    let snowCount = 0;
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (!shouldPlaceAlpineSnow(def, x, y)) continue;
        snowCount++;
        const v = def.grid[y][x];
        assert.notEqual(v, T.PATH, `${mapKey} snow cell (${x},${y}) must never overlap PATH`);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            assert.equal(
              shouldPlaceAlpineSlate(def, x + dx, y + dy),
              true,
              `${mapKey} snow cell (${x},${y}) neighbor (${x + dx},${y + dy}) must be Mountain Slate`,
            );
          }
        }
      }
    }
    assert.ok(snowCount >= 1, `Expected >= 1 alpine snowcap cell on ${mapKey}, got ${snowCount}`);
  }
  assert.equal(shouldPlaceAlpineSnow(village, 5, 5), false, 'Village must never place alpine snow');

  // Verify Astral Obsidian super-cell predicate activates on C8L/C9L/C10L and stays off on Dungeon/VillageSanctum
  for (const key of ['C8L', 'C9L', 'C10L']) {
    let obsCount = 0;
    for (let sy = 0; sy < 7; sy++) {
      for (let sx = 0; sx < 10; sx++) {
        if (isAstralObsidianSuperCell(key, 10, 7, sx, sy)) obsCount++;
      }
    }
    assert.ok(obsCount >= 10, `Expected Astral Obsidian ritual floor super-cells in ${key}, got ${obsCount}`);
  }
  assert.equal(isAstralObsidianSuperCell('Dungeon', 10, 7, 5, 3), false);
  assert.equal(isAstralObsidianSuperCell('VillageSanctum', 7, 6, 3, 2), false);
});

test('Pass 43 (M60): all 6 Zelda-style .ogg musical stings exist on disk, appear in audio-manifest.json & fail-safe in Node', () => {
  assert.deepEqual([...FOLEY_STING_KEYS], [
    'sting_puzzle_secret',
    'sting_item_fanfare',
    'sting_boss_intro',
    'sting_inn_rest',
    'sting_victory_clear',
    'sting_game_over',
  ]);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/audio-manifest.json'), 'utf8'));
  assert.equal(manifest.version, '1.6.0-curated-diorama-pack');
  for (const key of FOLEY_STING_KEYS) {
    assert.ok(manifest.stings?.[key], `audio-manifest.json missing sting entry: ${key}`);
    const fp = path.join(ROOT, 'public/audio', `${key}.ogg`);
    assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 2_000, `Missing or tiny sting .ogg: ${fp}`);
  }
  // Headless Node safety (no AudioContext)
  assert.equal(foley.playSting('sting_boss_intro'), false);
  assert.equal(foley.playSting('unknown_sting'), false);
  assert.doesNotThrow(() => {
    sfx.puzzleSecret();
    sfx.bossIntro();
    sfx.innRest();
    sfx.chestOpen();
    sfx.secretDiscover();
  });
});

test('Pass 41 (M61): Real in-game Town NPC dialogues transition cleanly from neutral (Line 0) to emotion (Line 1) in ZH & EN', () => {
  const cases = [
    ['village_greeter', 'sf_portrait_villager', 'sf_portrait_villager_excited'],
    ['shopkeeper_boli', 'sf_portrait_shopkeeper', 'sf_portrait_shopkeeper_happy'],
    ['shop_student', 'sf_portrait_villager', 'sf_portrait_villager_excited'],
    ['blacksmith_doran', 'sf_portrait_blacksmith', 'sf_portrait_blacksmith_proud'],
    ['village_guard', 'sf_portrait_guard', 'sf_portrait_guard_alert'],
    ['forge_guard', 'sf_portrait_guard', 'sf_portrait_guard_alert'],
    ['innkeeper_lyra', 'sf_portrait_shopkeeper', 'sf_portrait_shopkeeper_happy'],
  ];
  for (const [id, neutralKey, emotionKey] of cases) {
    const dlg = TOWN_DIALOGUES[id];
    assert.ok(dlg, `Missing TOWN_DIALOGUES.${id}`);
    assert.equal(
      resolveDialogueLinePortrait({ name: dlg.nameZh, line: dlg.linesZh[0] }),
      neutralKey,
      `${id} ZH line 0 should show neutral ${neutralKey}`,
    );
    assert.equal(
      resolveDialogueLinePortrait({ name: dlg.nameZh, line: dlg.linesZh[1] }),
      emotionKey,
      `${id} ZH line 1 should shift to ${emotionKey}`,
    );
    assert.equal(
      resolveDialogueLinePortrait({ name: dlg.nameEn, line: dlg.linesEn[0] }),
      neutralKey,
      `${id} EN line 0 should show neutral ${neutralKey}`,
    );
    assert.equal(
      resolveDialogueLinePortrait({ name: dlg.nameEn, line: dlg.linesEn[1] }),
      emotionKey,
      `${id} EN line 1 should shift to ${emotionKey}`,
    );
  }
});

test('Pass 42 & 43 (M62-M63): Cosmic lair starlight motes light C8L/C9L/C10L & musical stings duck BGM temporarily without altering modal state', () => {
  for (const key of ['C8L', 'C9L', 'C10L', 'C11L']) {
    assert.equal(weatherPresetForScene({ key }), 'fireflies', `${key} should use cosmic starlight motes`);
  }
  assert.equal(weatherPresetForScene({ key: 'Dungeon' }), null);

  bgm.clearModalDucking();
  assert.equal(bgm.isDucked(), false);
  assert.equal(bgm.isStingDucked(1000), false);
  assert.equal(bgm.duckForSting(1400, 1000), true);
  assert.equal(bgm.isStingDucked(1500), true);
  assert.equal(bgm.isDucked(), false, 'Temporary sting ducking must not alter modal ducking state');
  assert.equal(bgm.isStingDucked(2500), false, 'Temporary sting ducking must auto-expire cleanly');
  bgm.clearModalDucking();
});
