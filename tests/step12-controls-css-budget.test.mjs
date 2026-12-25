import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  DEFAULT_KEYMAP,
  TEXT_SCALES,
  loadKeymap,
  remapControlAction,
  resetKeymap,
  matchesControlAction,
  formatKeyCode,
  isValidRemapCode,
  loadTextScale,
  saveTextScale,
} from '../src/core/controls.js';
import { loadBootAnimSheets } from '../src/assets/animSheets.js';
import { loadTerrainAssets } from '../src/textures/nliGroundProfiles.js';

const ROOT = resolve(import.meta.dirname, '..');
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, v),
  removeItem: (k) => mem.delete(k),
};

test('Step 12 Controls: key remapping swaps conflicts cleanly, guards reserved keys & persists', () => {
  mem.clear();
  assert.deepEqual(loadKeymap(), DEFAULT_KEYMAP);
  assert.equal(formatKeyCode('KeyJ'), 'J');
  assert.equal(formatKeyCode('ShiftLeft'), 'Shift');
  assert.equal(isValidRemapCode('Escape'), false);
  assert.equal(isValidRemapCode('KeyW'), false);
  assert.equal(isValidRemapCode('KeyG'), true);

  // Remap attack -> KeyG
  const r1 = remapControlAction('attack', 'KeyG');
  assert.equal(r1.ok, true);
  assert.equal(r1.keymap.attack, 'KeyG');
  assert.equal(matchesControlAction(r1.keymap, 'attack', 'KeyG'), true);
  assert.equal(matchesControlAction(r1.keymap, 'attack', 'Space'), true);

  // Remap shield -> KeyG swaps cleanly with attack (no lost key!)
  const r2 = remapControlAction('shield', 'KeyG');
  assert.equal(r2.ok, true);
  assert.equal(r2.keymap.shield, 'KeyG');
  assert.equal(r2.keymap.attack, 'KeyL');

  // Reset restores defaults
  const reset = resetKeymap();
  assert.deepEqual(reset, DEFAULT_KEYMAP);

  // Accessible Text Scale cycles cleanly across sm / md / lg
  assert.deepEqual([...TEXT_SCALES], ['sm', 'md', 'lg']);
  assert.equal(loadTextScale(), 'sm');
  assert.equal(saveTextScale('lg'), 'lg');
  assert.equal(loadTextScale(), 'lg');
  assert.equal(saveTextScale('invalid'), 'sm');
});

test('Step 12 Code Hygiene: inline CSS extracted to src/styles/main.css, index.html slim & changelog archived', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const htmlLines = html.split('\n').length;
  assert.ok(htmlLines < 450, `Expected slim index.html (< 450 lines), got ${htmlLines}`);
  assert.ok(html.includes('src/styles/main.css'), 'index.html must link src/styles/main.css');
  assert.ok(!html.includes('<style>'), 'index.html should not contain massive inline <style> block');

  const cssPath = join(ROOT, 'src/styles/main.css');
  assert.ok(existsSync(cssPath), 'src/styles/main.css must exist');
  const css = readFileSync(cssPath, 'utf8');
  assert.ok(css.includes("html[data-text-scale='lg']"), 'src/styles/main.css must define accessible text-scale rules');
  assert.ok(css.includes('.ctrl-remap-btn'), 'src/styles/main.css must define key-remapping button rules');

  // Changelog archived cleanly
  assert.ok(existsSync(join(ROOT, 'docs/CHANGELOG-archive.md')), 'Historical changelog archived to docs/CHANGELOG-archive.md');
  const activeChangelogBytes = statSync(join(ROOT, 'CHANGELOG.md')).size;
  assert.ok(activeChangelogBytes < 12_000, `Active CHANGELOG.md should stay concise (< 12 KB), got ${activeChangelogBytes}`);
});

test('Step 12 Boot-Payload Budget: cold-boot BootScene anim + terrain payload stays strictly under 8 MB', () => {
  const urls = new Set();
  const stubScene = {
    load: {
      image: (_k, url) => urls.add(url),
      spritesheet: (_k, url) => urls.add(url),
    },
  };
  loadBootAnimSheets(stubScene);
  loadTerrainAssets(stubScene);
  let bootBytes = 0;
  for (const url of urls) {
    const rel = String(url).replace(/^\.\//, '');
    const disk = join(ROOT, 'public', rel);
    if (existsSync(disk)) bootBytes += statSync(disk).size;
  }
  const budget = 8 * 1024 * 1024;
  assert.ok(bootBytes > 0, 'Boot payload must measure real files on disk');
  assert.ok(
    bootBytes < budget,
    `Cold-boot anim+terrain assets exceeded 8 MB classroom budget: ${(bootBytes / 1024 / 1024).toFixed(2)} MB`,
  );
});
