import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIM_SHEETS, ANIM_IMAGES } from '../src/assets/animSheets.js';

const ROOT = resolve(import.meta.dirname, '..');

test('every registered ANIM_SHEETS and ANIM_IMAGES asset exists on disk in public/anim/', () => {
  const urls = [
    ...Object.entries(ANIM_SHEETS).map(([k, [url]]) => [k, url]),
    ...Object.entries(ANIM_IMAGES).map(([k, url]) => [k, url]),
  ];
  assert.ok(urls.length >= 170);
  let webpCount = 0;
  for (const [key, url] of urls) {
    const rel = url.replace(/^\.\//, '');
    const full = resolve(ROOT, 'public', rel);
    assert.ok(existsSync(full), `${key} missing on disk: ${full}`);
    if (rel.endsWith('.webp')) webpCount += 1;
  }
  assert.ok(webpCount >= 160, `expected >= 160 lossless/Q92 WebP assets, got ${webpCount}`);

  // No orphan JPGs remain in public/anim/
  const files = readdirSync(resolve(ROOT, 'public', 'anim'));
  const jpgs = files.filter((f) => /\.jpe?g$/i.test(f));
  assert.deepEqual(jpgs, [], `orphan JPGs left in public/anim: ${jpgs.join(', ')}`);
});

test('WorldScene stays modular and lean (< 1,280 lines) after Passes 8-11', () => {
  const lines = readFileSync(resolve(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(lines < 1280, `WorldScene.js grew too large: ${lines} lines`);
});
