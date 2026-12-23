import test from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import {
  HERO_CLOAKS,
  SECRET_CHESTS,
  openSecretChest,
  getActiveCloak,
  equipCloak,
} from '../src/core/treasures.js';
import { BOUNTIES, unlockBounty, listBounties } from '../src/core/bounties.js';
import {
  BOSS_RUSH_STAGES,
  formatRushTime,
  computeBossRushRank,
  loadBossRushBest,
  saveBossRushRecord,
} from '../src/core/bossRush.js';
import { setSaveSuspended, beginNewGame, saveGame, clearSave } from '../src/core/save.js';

globalThis.document = new EventTarget();
globalThis.window = new EventTarget();

test('secret chests award permanent heart containers and unlockable cloaks idempotently', () => {
  resetState();
  assert.equal(G.maxHearts, 6);
  assert.equal(getActiveCloak(G).id, 'classic');
  assert.equal(Object.keys(SECRET_CHESTS).length, 5);
  assert.equal(Object.keys(HERO_CLOAKS).length, 4);

  // Ch.2 chest grants +1 maxHearts and full heal
  G.hearts = 3;
  const r1 = openSecretChest(G, 'chest_ch2');
  assert.equal(r1?.reward, 'heart');
  assert.equal(G.maxHearts, 7);
  assert.equal(G.hearts, 7);
  assert.equal(G.chestsOpened.has('chest_ch2'), true);

  // Opening same chest twice is a no-op
  assert.equal(openSecretChest(G, 'chest_ch2'), null);
  assert.equal(G.maxHearts, 7);

  // Ch.4 chest unlocks and equips Celestial Azure cloak
  const r2 = openSecretChest(G, 'chest_ch4');
  assert.equal(r2?.reward, 'cloak');
  assert.equal(r2?.cloakId, 'azure');
  assert.equal(G.unlockedCloaks.has('azure'), true);
  assert.equal(getActiveCloak(G).id, 'azure');

  // Cannot equip locked cloak
  assert.equal(equipCloak(G, 'gilded'), false);
  assert.equal(getActiveCloak(G).id, 'azure');

  // Can switch back to classic
  assert.equal(equipCloak(G, 'classic'), true);
  assert.equal(getActiveCloak(G).id, 'classic');
  resetState();
});

test('gameplay bounties unlock idempotently and dispatch pyquest:bounty toast event once', () => {
  resetState();
  assert.equal(BOUNTIES.length, 10);
  const events = [];
  const onBounty = (e) => events.push(e.detail?.bounty?.id);
  document.addEventListener('pyquest:bounty', onBounty);
  try {
    const b1 = unlockBounty(G, 'orb_parry');
    assert.equal(b1?.id, 'orb_parry');
    assert.equal(G.bounties.has('orb_parry'), true);
    assert.deepEqual(events, ['orb_parry']);

    // Repeat unlock is a no-op and does not fire another toast
    assert.equal(unlockBounty(G, 'orb_parry'), null);
    assert.deepEqual(events, ['orb_parry']);

    // Unknown id returns null
    assert.equal(unlockBounty(G, 'nonexistent'), null);

    const all = listBounties(G);
    assert.equal(all.filter((b) => b.unlocked).length, 1);
    assert.equal(all.find((b) => b.id === 'orb_parry')?.unlocked, true);
  } finally {
    document.removeEventListener('pyquest:bounty', onBounty);
    resetState();
  }
});

test('boss rush covers all 5 archetypes, computes ranks, persists best times independently, and suspends campaign saves', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };

  assert.equal(BOSS_RUSH_STAGES.length, 7);
  assert.deepEqual(BOSS_RUSH_STAGES.map((s) => s.type), ['slime', 'snake', 'crimson_knight', 'moss_guardian', 'caster', 'mirror', 'dragon']);
  assert.equal(formatRushTime(0), '00:00.0');
  assert.equal(formatRushTime(74350), '01:14.3');

  assert.equal(computeBossRushRank(85000, 1), 'S+');
  assert.equal(computeBossRushRank(85000, 4), 'S');
  assert.equal(computeBossRushRank(130000, 5), 'S');
  assert.equal(computeBossRushRank(180000, 8), 'A');
  assert.equal(computeBossRushRank(220000, 10), 'B');

  assert.equal(loadBossRushBest(), null);
  const first = saveBossRushRecord({ elapsedMs: 112400, rank: 'S' });
  assert.equal(first.isNewBest, true);
  assert.equal(first.record.clears, 1);
  assert.equal(first.record.bestRank, 'S');
  assert.equal(store.has('pyquest:bossrush'), true);
  assert.equal(store.has('pyquest:save:v2'), false);

  // Slower run does not overwrite bestMs
  const slower = saveBossRushRecord({ elapsedMs: 145000, rank: 'A' });
  assert.equal(slower.isNewBest, false);
  assert.equal(slower.record.bestMs, 112400);
  assert.equal(slower.record.clears, 2);

  // Faster run updates bestMs and bestRank
  const faster = saveBossRushRecord({ elapsedMs: 72100, rank: 'S+' });
  assert.equal(faster.isNewBest, true);
  assert.equal(faster.record.bestMs, 72100);
  assert.equal(faster.record.bestRank, 'S+');
  assert.equal(faster.record.clears, 3);

  // Campaign save suspension prevents Boss Rush from overwriting save v2
  beginNewGame();
  const savedBefore = store.get('pyquest:save:v2');
  setSaveSuspended(true);
  G.current = 11;
  assert.equal(saveGame(), false);
  assert.equal(store.get('pyquest:save:v2'), savedBefore);
  setSaveSuspended(false);
  clearSave();
  resetState();
});

test('boss rush persists hardcore-first and normal records independently without dropping hardcore-only saves', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };

  assert.equal(loadBossRushBest(), null);
  const hc = saveBossRushRecord({ elapsedMs: 91200, rank: 'S', hardcore: true });
  assert.equal(hc.isNewBest, true);
  assert.equal(hc.record.hardcoreBestMs, 91200);
  assert.equal(hc.record.hardcoreBestRank, 'S');
  assert.equal(hc.record.hardcoreClears, 1);
  assert.equal(hc.record.bestMs, null);

  const loaded = loadBossRushBest();
  assert.ok(loaded, 'Hardcore-only record must not be discarded by loadBossRushBest');
  assert.equal(loaded.hardcoreBestMs, 91200);
  assert.equal(loaded.bestMs, null);

  const norm = saveBossRushRecord({ elapsedMs: 118500, rank: 'S', hardcore: false });
  assert.equal(norm.isNewBest, true);
  assert.equal(norm.record.bestMs, 118500);
  assert.equal(norm.record.hardcoreBestMs, 91200);
  assert.equal(norm.record.hardcoreClears, 1);
  assert.equal(norm.record.clears, 1);

  for (const s of BOSS_RUSH_STAGES) {
    assert.equal(typeof s.moodTint, 'number');
    assert.equal(typeof s.particleTint, 'number');
    assert.ok(s.epithetZh && s.epithetEn);
  }
});
