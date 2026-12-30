import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBO_SPECS,
  CLOAK_TRAIL_TINTS,
  nextComboStep,
  hardcoreModifiers,
  snakeTailDrops,
  recoilTweenConfig,
} from '../src/core/combat.js';
import { bgm } from '../src/audio/bgm.js';
import { sfx } from '../src/audio/sfx.js';
import { BOSS_EPITHETS, showBossIntro, hideBossIntro } from '../src/ui/BossIntro.js';
import { CHAPTERS } from '../src/data/chapters.js';

test('nextComboStep advances 1->2->3->1 within window and guards against timeout and frozen clocks', () => {
  assert.equal(nextComboStep(0, 0, 1000), 1);
  assert.equal(nextComboStep(1, 1000, 1400), 2);
  assert.equal(nextComboStep(2, 1400, 1800), 3);
  assert.equal(nextComboStep(3, 1800, 2200), 1);
  assert.equal(nextComboStep(2, 1400, 2300), 1); // exceeds 680ms combo window
  // Frozen-clock guard (hit-geometry binary search probes with delta <= 0)
  assert.equal(nextComboStep(1, 1000, 1000), 1);
  assert.equal(nextComboStep(2, 1000, 950), 1);
});

test('COMBO_SPECS and CLOAK_TRAIL_TINTS pin exact step scaling and numeric tint colors', () => {
  assert.equal(COMBO_SPECS[1].reachMult, 1.0);
  assert.equal(COMBO_SPECS[1].dmgBonus, 0);
  assert.equal(COMBO_SPECS[2].reachMult, 1.05);
  assert.equal(COMBO_SPECS[2].dmgBonus, 0);
  assert.equal(COMBO_SPECS[3].dmgBonus, 1);
  assert.equal(COMBO_SPECS[3].reachMult, 1.32);
  assert.equal(COMBO_SPECS[3].knockMult, 1.45);
  for (const id of ['classic', 'azure', 'cosmic', 'gilded']) {
    assert.equal(typeof CLOAK_TRAIL_TINTS[id], 'number');
  }
});

test('hardcoreModifiers returns pinned standard vs hardcore rule tables', () => {
  assert.deepEqual(hardcoreModifiers(false), {
    maxHeartsBase: 6,
    enemySpeedMult: 1.0,
    bossEnrageRatio: 0.5,
    healRunesSealed: false,
    rushStageHeal: 2,
    playerDamageMult: 1,
    enemyDamageMult: 1,
    wrongAnswerReshieldsBoss: false,
    enrageExtraWave: false,
    enrageTelegraphMult: 1.0,
  });
  assert.deepEqual(hardcoreModifiers(true), {
    maxHeartsBase: 4,
    enemySpeedMult: 1.22,
    bossEnrageRatio: 0.6,
    healRunesSealed: true,
    rushStageHeal: 1,
    playerDamageMult: 2,
    enemyDamageMult: 2,
    wrongAnswerReshieldsBoss: true,
    enrageExtraWave: true,
    enrageTelegraphMult: 0.82,
  });
});

test('snakeTailDrops counts crossed even-HP thresholds cleanly for 1-dmg and 2-dmg swings', () => {
  assert.equal(snakeTailDrops(12, 11), 0);
  assert.equal(snakeTailDrops(11, 10), 1);
  assert.equal(snakeTailDrops(11, 9), 1);
  assert.equal(snakeTailDrops(12, 10), 1);
  assert.equal(snakeTailDrops(12, 8), 2);
  assert.equal(snakeTailDrops(1, 0), 0);
});

test('audio polish methods (bgm intensity/fanfare, combo swing, footsteps) fail-safe in headless Node', () => {
  assert.doesNotThrow(() => {
    bgm.setTrack('boss');
    bgm.setIntensity('enraged');
    bgm.setIntensity('normal');
    bgm.playVictoryFanfare();
    bgm.stop();
    sfx.swing(1);
    sfx.swing(2);
    sfx.swing(3);
    sfx.step(false);
    sfx.step(true);
  });
});

test('Each campaign boss has a bilingual epithet and BossIntro works without DOM', () => {
  assert.deepEqual(Object.keys(BOSS_EPITHETS).map(Number), CHAPTERS.map(ch => ch.id));
  for (const { id: ch } of CHAPTERS) {
    assert.ok(BOSS_EPITHETS[ch]?.zh?.length > 2, `Missing ZH epithet for Ch.${ch}`);
    assert.ok(BOSS_EPITHETS[ch]?.en?.length > 2, `Missing EN epithet for Ch.${ch}`);
  }
  assert.doesNotThrow(() => {
    showBossIntro({ nameZh: '测试首领', nameEn: 'Test Boss', subZh: '副标', subEn: 'Sub' });
    hideBossIntro();
  });
});

test('bgm.setTrack resets enraged intensity even when restarting the same boss track', () => {
  bgm.setTrack('boss');
  bgm.setIntensity('enraged');
  assert.equal(bgm.getIntensity(), 'enraged');
  bgm.setTrack('boss');
  assert.equal(bgm.getIntensity(), 'normal');
  bgm.stop();
});

test('recoilTweenConfig preserves resting scale synchronously at t=0 and yoyos back to baseScale', () => {
  const cfg = recoilTweenConfig(2.15);
  assert.equal(cfg.scaleX.from, 2.15);
  assert.equal(cfg.scaleY.from, 2.15);
  assert.ok(cfg.scaleX.to > 2.15 && cfg.scaleY.to < 2.15);
  assert.equal(cfg.yoyo, true);
});
