import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ASTRAL_RELICS,
  VALID_RELIC_IDS,
  canPurchaseRelic,
  purchaseRelic,
  getRelicModifiers,
} from '../src/core/relics.js';
import { isValidSavePayload } from '../src/core/save.js';
import { buildTownDialogueChoices } from '../src/core/dialogueChoices.js';
import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { buildField } from '../src/data/maps.js';

function readWebpDimensions(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    const w = 1 + buf.readUIntLE(24, 3);
    const h = 1 + buf.readUIntLE(27, 3);
    return { w, h };
  }
  throw new Error(`Unexpected WebP chunk ${chunk}`);
}

test('Pass 13: sf_item_arrow.webp is exported as horizontal 112x40 lossless WebP and registered in ANIM_IMAGES', () => {
  const arrowPath = join(process.cwd(), 'public', 'anim', 'sf_item_arrow.webp');
  const dims = readWebpDimensions(readFileSync(arrowPath));
  assert.deepEqual(dims, { w: 112, h: 40 });
  for (const key of [
    'sf_item_arrow',
    'sf_arena_portal',
    'sf_loot_coin',
    'sf_item_potion_blue',
    'sf_item_amulet_sun',
    'sf_item_amulet_moon',
    'sf_lamp_wall',
    'sf_daisy_clump',
  ]) {
    assert.ok(ANIM_IMAGES[key], `ANIM_IMAGES should register ${key}`);
  }
});

test('Pass 13: Astral Relics purchase flow, modifiers, and vendor dialogue choices work deterministically', () => {
  const state = { coins: 10, relics: new Set() };
  assert.equal(VALID_RELIC_IDS.length, 2);
  assert.equal(canPurchaseRelic(state, 'solar_amulet'), false);
  assert.deepEqual(getRelicModifiers(state), {
    arrowSpeedMult: 1,
    empowerBonusMs: 0,
    skillCooldownMult: 1,
    magnetRadius: 0,
  });

  state.coins = 25;
  assert.equal(canPurchaseRelic(state, 'solar_amulet'), true);
  const r1 = purchaseRelic(state, 'solar_amulet');
  assert.equal(r1.ok, true);
  assert.equal(state.coins, 25 - ASTRAL_RELICS.solar_amulet.cost);
  assert.equal(purchaseRelic(state, 'solar_amulet').ok, false); // idempotent

  const r2 = purchaseRelic(state, 'lunar_astrolabe');
  assert.equal(r2.ok, true);
  const mods = getRelicModifiers(state);
  assert.ok(mods.arrowSpeedMult > 1.15);
  assert.equal(mods.empowerBonusMs, 3000);
  assert.ok(mods.skillCooldownMult < 0.85);
  assert.equal(mods.magnetRadius, 155);

  const shopChoices = buildTownDialogueChoices('shopkeeper_boli', 'en', state);
  assert.ok(shopChoices.length >= 2);
  assert.ok(shopChoices[0].label.includes('Equipped'));
});

test('Pass 13: save v2 schema stays backward-compatible with legacy payloads and validates optional coins/relics', () => {
  const legacyV2 = { v: 2, current: 1, hearts: 6, maxHearts: 6, progress: {} };
  assert.equal(isValidSavePayload(legacyV2), true);

  const withRelics = { ...legacyV2, coins: 18, relics: ['solar_amulet', 'lunar_astrolabe'] };
  assert.equal(isValidSavePayload(withRelics), true);

  assert.equal(isValidSavePayload({ ...legacyV2, coins: -1 }), false);
  assert.equal(isValidSavePayload({ ...legacyV2, relics: ['unknown_relic'] }), false);
});

test('Pass 13: Finale Field (C11F) places an interactive arena_portal without touching buildVillage', () => {
  const chFinal = CHAPTERS.find((c) => c.fieldKey === 'C11F');
  const c11f = buildField(chFinal);
  const portal = c11f.props.find((p) => p.type === 'arena_portal');
  assert.ok(portal, 'C11F should expose an interactive arena_portal prop');
});
