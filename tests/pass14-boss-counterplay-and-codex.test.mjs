import test from 'node:test';
import assert from 'node:assert/strict';
import { computeShockwaveRingHit, isChannelInterruptCrit } from '../src/core/bossPatterns.js';
import { CHAPTER_CHEAT_SHEETS, filterCheatSheets } from '../src/core/astronomyCodex.js';
import { BOUNTIES, unlockBounty } from '../src/core/bounties.js';

test('Pass 14: computeShockwaveRingHit resolves expanding band hits, safe eye, dash i-frames, and Feather Jump vaults', () => {
  // At 50% of 380ms -> currentRadius = 175px; hero at 180px on ground gets hit
  const hitRes = computeShockwaveRingHit({
    dist: 180, elapsedMs: 190, durationMs: 380, maxRadius: 350, bandHalfWidth: 54,
    isAirborne: false, isDashing: false,
  });
  assert.equal(hitRes.hit, true);
  assert.equal(hitRes.vaulted, false);

  // Inside the safe eye (dist=40 when ring is at 175) -> no hit
  const eyeRes = computeShockwaveRingHit({
    dist: 40, elapsedMs: 190, durationMs: 380, maxRadius: 350, bandHalfWidth: 54,
    isAirborne: false, isDashing: false,
  });
  assert.equal(eyeRes.hit, false);
  assert.equal(eyeRes.vaulted, false);

  // Airborne via Roc's Feather Jump -> cleanly vaults shockwave!
  const vaultRes = computeShockwaveRingHit({
    dist: 180, elapsedMs: 190, durationMs: 380, maxRadius: 350, bandHalfWidth: 54,
    isAirborne: true, isDashing: false,
  });
  assert.equal(vaultRes.hit, false);
  assert.equal(vaultRes.vaulted, true);

  // Dashing -> phases through safely without triggering jump vault
  const dashRes = computeShockwaveRingHit({
    dist: 180, elapsedMs: 190, durationMs: 380, maxRadius: 350, bandHalfWidth: 54,
    isAirborne: false, isDashing: true,
  });
  assert.equal(dashRes.hit, false);
  assert.equal(dashRes.vaulted, false);
});

test('Pass 14: isChannelInterruptCrit triggers only when an arrow strikes during channeling window', () => {
  assert.equal(isChannelInterruptCrit({ isArrow: true, teleUntil: 1500, now: 1200 }), true);
  assert.equal(isChannelInterruptCrit({ isArrow: true, teleUntil: 1500, now: 1600 }), false);
  assert.equal(isChannelInterruptCrit({ isArrow: false, teleUntil: 1500, now: 1200 }), false);
});

test('Pass 14: CHAPTER_CHEAT_SHEETS provides complete bilingual 11-week astronomy reference with search filtering', () => {
  assert.equal(CHAPTER_CHEAT_SHEETS.length, 11);
  for (let id = 1; id <= 11; id++) {
    const card = CHAPTER_CHEAT_SHEETS.find((c) => c.id === id);
    assert.ok(card, `Missing cheat-sheet card for week ${id}`);
    assert.ok(card.titleZh && card.titleEn && card.code && card.formulaZh && card.formulaEn && card.tipZh && card.tipEn);
  }
  assert.equal(filterCheatSheets('Lomb-Scargle').map((c) => c.id).includes(7), true);
  assert.equal(filterCheatSheets('NFW').map((c) => c.id).includes(8), true);
  assert.deepEqual(filterCheatSheets('', 3).map(c => c.id), [3]);
  assert.deepEqual(filterCheatSheets('', 4).map(c => c.id), [4, 5]);
  assert.deepEqual(filterCheatSheets('', 7).map(c => c.id), [10, 11]);
  assert.deepEqual(filterCheatSheets('NFW', 6).map(c => c.id), [8]);
  assert.deepEqual(filterCheatSheets('NFW', 7), []);
});

test('Pass 14: sky_vaulter and sharpshooter bounties are registered and unlock idempotently', () => {
  const ids = BOUNTIES.map((b) => b.id);
  assert.equal(ids.includes('sky_vaulter'), true);
  assert.equal(ids.includes('sharpshooter'), true);
  const g = { bounties: new Set() };
  assert.ok(unlockBounty(g, 'sky_vaulter'));
  assert.equal(unlockBounty(g, 'sky_vaulter'), null);
  assert.ok(unlockBounty(g, 'sharpshooter'));
});
