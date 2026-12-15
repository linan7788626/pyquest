import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadVfxAssets, VFX_ASSETS, VFX_KEYS } from '../src/assets/vfx.js';
import { TS_SHEETS, TS_IMAGES, TS_TILESETS } from '../src/assets/ts.js';
import { NLI_TERRAIN_ASSETS } from '../src/textures/nliGroundProfiles.js';

const MOUNTS = [
  { pageURL: 'https://game.test/', root: '/vfx/' },
  { pageURL: 'https://game.test/pyquest/', root: '/pyquest/vfx/' },
];

test('VFX asset keys do not collide with frozen TS or native terrain keys', () => {
  const existing = new Set([
    ...Object.keys(TS_SHEETS),
    ...Object.keys(TS_IMAGES),
    ...Object.keys(TS_TILESETS),
    ...Object.values(NLI_TERRAIN_ASSETS),
  ]);
  assert.equal(VFX_KEYS.length, 26);
  for (const k of VFX_KEYS) {
    assert.ok(!existing.has(k), `VFX key collides with existing asset: ${k}`);
  }
});

for (const { pageURL, root } of MOUNTS) {
  test(`every VFX URL resolves under ${root} (page ${pageURL})`, () => {
    const entries = [];
    loadVfxAssets({ load: { image: (key, url) => entries.push({ key, url }) } });
    assert.equal(entries.length, Object.keys(VFX_ASSETS).length);
    for (const { key, url } of entries) {
      const resolved = new URL(url, pageURL);
      assert.ok(
        resolved.pathname.startsWith(root),
        `${key}: URL "${url}" escaped ${root} (resolved ${resolved.href})`,
      );
    }
  });
}
