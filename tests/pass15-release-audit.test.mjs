import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NLI_REQUIRED_KEYS } from '../src/assets/ts.js';
import { VFX_KEYS } from '../src/assets/vfx.js';

const ALLOWED_PNGS = new Set([
  'sf_ui_panel_stone.png',
  'sf_ui_minimap_frame.png',
  'sf_ui_btn_slot.png',
  'sf_ui_bar_track.png',
  'sf_ui_btn_bag.png',
  'sf_ui_btn_settings.png',
  'sf_ui_slot_swords.png',
  'sf_ui_slot_bow.png',
  'sf_ui_icon_sword.png',
  'sf_ui_icon_sword_2.png',
  'sf_ui_icon_sword_3.png',
  'sf_ui_icon_shield.png',
  'sf_ui_icon_shield_2.png',
  'sf_ui_icon_shield_3.png',
  'sf_ui_icon_bow.png',
  'sf_ui_icon_boomerang.png',
  'sf_ui_coin.png',
  'sf_hud_heart_full.png',
  'sf_hud_heart_half.png',
  'sf_hud_heart_empty.png',
  'sf_hud_shard.png',
]);

test('Pass 15: public/anim/ keeps zero orphan PNG/JPG duplicates and stays compact (< 12 MB)', () => {
  const animDir = join(process.cwd(), 'public', 'anim');
  const files = readdirSync(animDir).filter((f) => !f.startsWith('.'));
  let totalBytes = 0;
  const badFiles = [];
  for (const f of files) {
    totalBytes += statSync(join(animDir, f)).size;
    if (f.endsWith('.jpg') || f.endsWith('.jpeg')) badFiles.push(f);
    if (f.endsWith('.png') && !ALLOWED_PNGS.has(f)) badFiles.push(f);
  }
  assert.deepEqual(badFiles, [], `Unexpected non-WebP files in public/anim/: ${badFiles.join(', ')}`);
  assert.ok(totalBytes < 12 * 1024 * 1024, `public/anim/ exceeded 12 MB: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
});

test('Pass 15: frozen NLI_REQUIRED_KEYS (49), VFX_KEYS (26), and lean WorldScene (< 1,280 lines) remain intact', () => {
  assert.equal(NLI_REQUIRED_KEYS.length, 49);
  assert.equal(VFX_KEYS.length, 26);
  const wsLines = readFileSync(join(process.cwd(), 'src', 'scenes', 'WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(wsLines < 1280, `WorldScene.js grew to ${wsLines} lines (>= 1280)`);
});
