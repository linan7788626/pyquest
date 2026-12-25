import test from 'node:test';
import assert from 'node:assert/strict';
import { hardcoreModifiers, computeSpeedrunMedal } from '../src/core/combat.js';
import {
  buildBossRushCheckInLine,
  parseBossRushCheckInLine,
  computeBossRushCheckCode,
} from '../src/core/bossRush.js';
import { parseCheckInLine, gradeBatchInputs } from '../src/core/taGrader.js';
import {
  getMasterTrialQuestionIds,
  pickMasterTrialQuestion,
  computeMasterTrialRank,
  saveMasterTrialRecord,
  loadMasterTrialBest,
} from '../src/core/masterTrial.js';
import { buildMasterTrialDungeon } from '../src/data/dungeons.js';
import { T } from '../src/data/maps.js';
import { QUESTIONS } from '../src/data/quizBank.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, v),
  removeItem: (k) => mem.delete(k),
};

test('Step 11 Hardcore Ruleset: double damage both ways, wrong-answer boss re-shield, enrage wave & speedrun medals', () => {
  const std = hardcoreModifiers(false);
  assert.equal(std.playerDamageMult, 1);
  assert.equal(std.enemyDamageMult, 1);
  assert.equal(std.wrongAnswerReshieldsBoss, false);
  assert.equal(std.enrageExtraWave, false);

  const hc = hardcoreModifiers(true);
  assert.equal(hc.maxHeartsBase, 4);
  assert.equal(hc.playerDamageMult, 2);
  assert.equal(hc.enemyDamageMult, 2);
  assert.equal(hc.wrongAnswerReshieldsBoss, true);
  assert.equal(hc.enrageExtraWave, true);
  assert.ok(hc.enrageTelegraphMult < 1);

  assert.equal(computeSpeedrunMedal(12 * 60_000, true).id, 'gold');
  assert.ok(computeSpeedrunMedal(12 * 60_000, true).labelEn.includes('★HC'));
  assert.equal(computeSpeedrunMedal(25 * 60_000, false).id, 'silver');
  assert.equal(computeSpeedrunMedal(40 * 60_000, false).id, 'bronze');
  assert.equal(computeSpeedrunMedal(70 * 60_000, false).id, 'clear');
});

test('Step 11 Hardcore Boss Rush Leaderboard export & ?ta=1 cryptographic verification catches tampering', () => {
  const zhEntry = buildBossRushCheckInLine({
    studentName: '苏诺瓦',
    studentId: '2026180008',
    elapsedMs: 98_400,
    hits: 1,
    rank: 'S+',
    hardcore: true,
    issuedDate: '2026-12-26',
    lang: 'zh',
  });
  assert.match(zhEntry.checkCode, /^P4A-RUSH-[A-Z0-9]{4}$/);
  assert.equal(
    zhEntry.checkCode,
    computeBossRushCheckCode({
      studentName: '苏诺瓦',
      studentId: '2026180008',
      timeLabel: '01:38.4',
      hits: 1,
      rank: 'S+',
      hardcore: true,
      issuedDate: '2026-12-26',
    }),
  );

  // Valid ZH Boss Rush line passes through both direct parser and taGrader.parseCheckInLine
  const parsedZh = parseCheckInLine(zhEntry.line);
  assert.equal(parsedZh.valid, true);
  assert.equal(parsedZh.status, 'valid');
  assert.equal(parsedZh.source, 'bossrush');
  assert.equal(parsedZh.hardcore, true);
  assert.equal(parsedZh.timeLabel, '01:38.4');
  assert.equal(parsedZh.hits, 1);
  assert.equal(parsedZh.rank, 'S+');

  // Valid EN Standard Boss Rush line
  const enEntry = buildBossRushCheckInLine({
    studentName: 'Lin Xing',
    studentId: '2026180009',
    elapsedMs: 142_000,
    hits: 3,
    rank: 'S',
    hardcore: false,
    issuedDate: '2026-12-26',
    lang: 'en',
  });
  const parsedEn = parseBossRushCheckInLine(enEntry.line);
  assert.equal(parsedEn.valid, true);
  assert.equal(parsedEn.hardcore, false);

  // Tampering time (01:38.4 -> 00:58.4) is flagged immediately
  const tamperedTime = zhEntry.line.replace('01:38.4', '00:58.4');
  const rTampered = parseCheckInLine(tamperedTime);
  assert.equal(rTampered.valid, false);
  assert.equal(rTampered.status, 'tampered');

  // Forging HARDCORE on Standard line is flagged immediately
  const forgedHc = enEntry.line.replace('STANDARD 7/7', '★ HARDCORE 7/7');
  assert.equal(parseCheckInLine(forgedHc).status, 'tampered');

  const batch = gradeBatchInputs({ text: `${zhEntry.line}\n${tamperedTime}\n${enEntry.line}` });
  assert.equal(batch.summary.total, 3);
  assert.equal(batch.summary.validCount, 2);
  assert.equal(batch.summary.invalidCount, 1);
  assert.equal(batch.summary.hardcoreCount, 1);
});

test('Step 11 Post-Game Master Trial Dungeon combines all 4 Zelda items, hardest W8-W11 pool & independent persistence', () => {
  const mt = buildMasterTrialDungeon(T);
  assert.equal(mt.key, 'MasterTrial');
  assert.equal(mt.multiRoom, true);
  assert.equal(mt.roomCount, 6);
  assert.equal(mt.floorTexture, 'sf_tile_sanctum_marble');
  assert.equal(mt.boss.type, 'mirror');

  // Must combine every Zelda dungeon mechanic: crystal switches (Bow/Boomerang), timed switch, push statue, spikes (Feather), cracked floors (Boots), Small Key Chest & Key Door
  for (const needed of ['crystal_switch', 'timed_switch', 'push_crate', 'pressure_plate', 'floor_spikes', 'cracked_floor', 'small_key_chest', 'key_door', 'rune']) {
    assert.ok(mt.props.some((p) => p.type === needed), `MasterTrial missing required mechanic prop: ${needed}`);
  }
  // Full enemy kit roster
  for (const v of ['skeleton', 'boar', 'bat', 'mage', 'mimic']) {
    assert.ok(mt.slimes.some((s) => s.variant === v), `MasterTrial missing enemy archetype: ${v}`);
  }

  // Hardest P4A@UCAS quiz pool (tier >= 25)
  const hardIds = getMasterTrialQuestionIds(QUESTIONS);
  assert.ok(hardIds.length >= 40, `Expected >= 40 hardest-tier questions, got ${hardIds.length}`);
  const picked = pickMasterTrialQuestion(QUESTIONS, { rng: () => 0.2 });
  assert.ok(picked && picked.question.tier >= 25);

  // Rank & Normal/Hardcore persistence
  mem.clear();
  assert.equal(computeMasterTrialRank(100_000, 1), 'S+');
  assert.equal(computeMasterTrialRank(160_000, 2), 'S');
  saveMasterTrialRecord({ elapsedMs: 145_000, rank: 'S', hardcore: false });
  saveMasterTrialRecord({ elapsedMs: 118_000, rank: 'S+', hardcore: true });
  const best = loadMasterTrialBest();
  assert.equal(best.bestMs, 145_000);
  assert.equal(best.bestRank, 'S');
  assert.equal(best.hardcoreBestMs, 118_000);
  assert.equal(best.hardcoreBestRank, 'S+');
});
