import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ANIM_SHEETS, ANIM_IMAGES, PORTRAIT_KEYS, portraitAssetUrl } from '../src/assets/animSheets.js';
import { inferSpeakerPortrait, resolveDialogueLinePortrait } from '../src/ui/DialogueBox.js';
import { resolveHeroCalloutPortrait, HERO_CALLOUT_PORTRAITS } from '../src/ui/HeroCallout.js';
import { compassIconForTarget } from '../src/ui/RuneCompass.js';
import { summarizeSavedSlot } from '../src/ui/modal.js';
import { FOLEY_SFX_KEYS, AMBIENT_LOOP_PRESETS, resolveSceneAmbience, foley } from '../src/audio/foley.js';
import { sfx } from '../src/audio/sfx.js';

const ROOT = process.cwd();

test('Pass 32 (M52): all 14 v1.3.0 living-world sheets, portraits & UI assets are registered and present as WebP', () => {
  const sheetSpecs = [
    ['sf_tree_wind_sway_3f', 'sf_tree_wind_sway_3f.webp', 256, 256],
    ['sf_flowers_sway_3f', 'sf_flowers_sway_3f.webp', 128, 128],
    ['sf_hearth_flame_smoke_4f', 'sf_hearth_flame_smoke_4f.webp', 160, 160],
    ['sf_chest_open_seq_3f', 'sf_chest_open_seq_3f.webp', 160, 160],
  ];
  for (const [key, file, fw, fh] of sheetSpecs) {
    assert.ok(ANIM_SHEETS[key], `Missing ANIM_SHEETS.${key}`);
    assert.equal(ANIM_SHEETS[key][1], fw);
    assert.equal(ANIM_SHEETS[key][2], fh);
    const full = join(ROOT, 'public', 'anim', file);
    assert.ok(existsSync(full), `Missing exported WebP sheet: ${file}`);
    assert.ok(statSync(full).size > 1000, `Empty WebP sheet: ${file}`);
  }

  const imageKeys = [
    'sf_portrait_hero_determined',
    'sf_portrait_hero_surprised',
    'sf_portrait_elder_happy',
    'sf_ui_keycap_e',
    'sf_ui_keycap_space',
    'sf_ui_gamepad_abxy',
    'sf_ui_icon_dungeon_map',
    'sf_ui_icon_compass',
    'sf_ui_icon_boss_key',
    'sf_ui_panel_save_slot',
  ];
  for (const key of imageKeys) {
    assert.ok(ANIM_IMAGES[key], `Missing ANIM_IMAGES.${key}`);
    const full = join(ROOT, 'public', 'anim', `${key}.webp`);
    assert.ok(existsSync(full), `Missing exported WebP image: ${key}.webp`);
    assert.ok(statSync(full).size > 500, `Empty WebP image: ${key}.webp`);
  }

  for (const pk of ['sf_portrait_hero_determined', 'sf_portrait_hero_surprised', 'sf_portrait_elder_happy']) {
    assert.ok(PORTRAIT_KEYS.includes(pk), `${pk} missing from PORTRAIT_KEYS`);
    assert.ok(portraitAssetUrl(pk)?.includes(`${pk}.webp`));
  }
});

test('Pass 33 (M53): resolveDialogueLinePortrait dynamically shifts Elder/Hero expressions without breaking base portraits', () => {
  assert.equal(inferSpeakerPortrait('长老 赛璐'), 'sf_portrait_elder');
  assert.equal(
    resolveDialogueLinePortrait({ name: '长老 赛璐', line: '祝贺你通关这一章，星辰为你闪耀！' }),
    'sf_portrait_elder_happy',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Astral Curate Elowen', line: 'Splendid work, young astronomer!' }),
    'sf_portrait_elder_happy',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Astral Curate Elowen', line: 'Read the star charts carefully.' }),
    'sf_portrait_elder',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '勇者', line: '？！小心，是伪装的宝箱怪！' }),
    'sf_portrait_hero_surprised',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: 'Hero', line: 'Shield broken — I’ll break through right now!' }),
    'sf_portrait_hero_determined',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '勇者', line: '今天的微风真舒服。' }),
    'sf_portrait_hero',
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '石碑', line: '祝贺你通关！', explicitPortrait: null }),
    null,
  );
  assert.equal(
    resolveDialogueLinePortrait({ name: '长老', line: '普通台词', mood: 'happy' }),
    'sf_portrait_elder_happy',
  );
  assert.ok(resolveHeroCalloutPortrait('determined').includes(HERO_CALLOUT_PORTRAITS.determined));
  assert.ok(resolveHeroCalloutPortrait('surprised').includes(HERO_CALLOUT_PORTRAITS.surprised));
});

test('Pass 34 (M54): compassIconForTarget switches to Boss Key on bossRune/gate and summarizeSavedSlot formats ZH/EN safely', () => {
  assert.equal(compassIconForTarget('bossRune'), 'sf_ui_icon_boss_key.webp');
  assert.equal(compassIconForTarget('gate'), 'sf_ui_icon_boss_key.webp');
  assert.equal(compassIconForTarget('rune'), 'sf_ui_icon_compass.webp');
  assert.equal(compassIconForTarget('portal'), 'sf_ui_icon_compass.webp');
  assert.equal(compassIconForTarget('next'), 'sf_ui_icon_compass.webp');

  const raw = JSON.stringify({ current: 6, answered: ['q1', 'q2', 'q3'], coins: 42, hardcore: true });
  const zh = summarizeSavedSlot(raw, 'zh');
  assert.equal(zh.chapter, 6);
  assert.equal(zh.solved, 3);
  assert.equal(zh.coins, 42);
  assert.equal(zh.hardcore, true);
  assert.ok(zh.text.includes('第 6 章') && zh.text.includes('42') && zh.text.includes('★ 极限'));

  const en = summarizeSavedSlot(raw, 'en');
  assert.ok(en.text.includes('Ch. 6') && en.text.includes('42') && en.text.includes('★ HC'));

  assert.equal(summarizeSavedSlot('not-json{', 'zh'), null);
  assert.equal(summarizeSavedSlot(null, 'en'), null);
});

test('Pass 35 (M55): all 20 Opus OGG audio files exist in public/audio and hybrid foley/ambience engine is Node-safe', () => {
  assert.equal(FOLEY_SFX_KEYS.length, 16);
  assert.equal(Object.keys(AMBIENT_LOOP_PRESETS).length, 4);

  for (const key of FOLEY_SFX_KEYS) {
    const p = join(ROOT, 'public', 'audio', `${key}.ogg`);
    assert.ok(existsSync(p), `Missing foley audio: ${key}.ogg`);
    assert.ok(statSync(p).size > 500, `Empty foley audio: ${key}.ogg`);
  }
  for (const stem of Object.values(AMBIENT_LOOP_PRESETS)) {
    const p = join(ROOT, 'public', 'audio', `${stem}.ogg`);
    assert.ok(existsSync(p), `Missing ambient loop: ${stem}.ogg`);
    assert.ok(statSync(p).size > 4000, `Empty ambient loop: ${stem}.ogg`);
  }
  assert.ok(existsSync(join(ROOT, 'public', 'audio', 'audio-manifest.json')));

  assert.equal(resolveSceneAmbience({ key: 'Village', chId: 1 }), 'village');
  assert.equal(resolveSceneAmbience({ key: 'VillageInn', isCottageInterior: true }), 'interior');
  assert.equal(resolveSceneAmbience({ key: 'VillageSmithy', isCottageInterior: true }), 'interior');
  assert.equal(resolveSceneAmbience({ key: 'VillageSanctum', isCottageInterior: true }), 'dungeon');
  assert.equal(resolveSceneAmbience({ key: 'C9F', chId: 9 }), 'coast');
  assert.equal(resolveSceneAmbience({ key: 'C11F', chId: 11 }), 'coast');
  assert.equal(resolveSceneAmbience({ key: 'C6L', isLair: true, chId: 6 }), 'dungeon');
  assert.equal(resolveSceneAmbience({ key: 'BossRush', isBossRush: true }), 'dungeon');
  assert.equal(resolveSceneAmbience({ key: 'Title' }), null);

  // Headless Node safety (no throw, graceful fallback false)
  assert.equal(foley.play('slash'), false);
  assert.equal(foley.setAmbience('village'), 'village');
  foley.stopAmbience();
  assert.equal(foley.getDesiredAmbience(), null);
  assert.doesNotThrow(() => {
    sfx.bombFuse();
    sfx.swimStroke();
    sfx.swing(1);
    sfx.potSmash();
  });
});
