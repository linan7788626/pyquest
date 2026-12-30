import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SPEAKER_VOICES, sfx } from '../src/audio/sfx.js';
import { inferSpeakerVoice } from '../src/ui/DialogueBox.js';
import { buildSeam } from '../src/core/seam.js';
import { BOSS_EPITHETS, showCinemaBarsOnly, hideBossIntro } from '../src/ui/BossIntro.js';

test('AAA Roadmap: docs/aaa-roadmap.md documents all 6 AAA gaps and Tracks 1-3', () => {
  const md = fs.readFileSync(new URL('../docs/aaa-roadmap.md', import.meta.url), 'utf8');
  for (const tag of ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'Track 1', 'Track 2', 'Track 3']) {
    assert.ok(md.includes(tag), `docs/aaa-roadmap.md missing ${tag}`);
  }
});

test('AAA Track 1: 8 expressive Nintendo/Octopath speaker voices infer cleanly & play safely', () => {
  assert.equal(inferSpeakerVoice('长老艾尔登'), 'elder');
  assert.equal(inferSpeakerVoice('铁匠多兰'), 'blacksmith');
  assert.equal(inferSpeakerVoice('石门卫兵罗万'), 'guard');
  assert.equal(inferSpeakerVoice('店主莱拉'), 'shopkeeper');
  assert.equal(inferSpeakerVoice('勇者'), 'hero');
  assert.equal(inferSpeakerVoice('星穹引力幻龙'), 'boss');
  assert.equal(inferSpeakerVoice('远古石碑'), 'tablet');
  assert.equal(inferSpeakerVoice('村民小葵'), 'villager');

  for (const key of ['elder', 'blacksmith', 'guard', 'shopkeeper', 'hero', 'boss', 'tablet', 'villager']) {
    assert.ok(SPEAKER_VOICES[key], `Missing voice timbre ${key}`);
    assert.doesNotThrow(() => sfx.talk(key, 3));
  }
});

test('AAA Track 1: seam.active() ignores background titlePreview scenes until gameplay starts', () => {
  const previewVillage = { titlePreview: true, scene: { isActive: () => true, isPaused: () => false } };
  const liveForest = { titlePreview: false, scene: { isActive: () => true, isPaused: () => false } };
  const seam1 = buildSeam({ scene: { getScene: (k) => (k === 'Village' ? previewVillage : null) } }, ['Village']);
  assert.equal(seam1.active(), undefined, 'titlePreview must not appear as active gameplay scene');

  const seam2 = buildSeam({ scene: { getScene: (k) => (k === 'Forest' ? liveForest : previewVillage) } }, ['Village', 'Forest']);
  assert.equal(seam2.active(), liveForest);
});

test('AAA Track 1: BossIntro covers all 7 campaign bosses and exports cinema bars helper safely', () => {
  for (let id = 1; id <= 7; id++) {
    assert.ok(BOSS_EPITHETS[id]?.zh && BOSS_EPITHETS[id]?.en, `Missing epithet for Ch.${id}`);
  }
  assert.doesNotThrow(() => showCinemaBarsOnly(800));
  assert.doesNotThrow(() => hideBossIntro());
});
