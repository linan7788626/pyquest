import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  BOSS_CODING_CHALLENGES,
  getBossChallenge,
} from '../src/data/bossCodingChallenges.js';
import { buildVerificationScript } from '../src/core/pyodideRunner.js';

test('boss coding challenges cover all 11 chapters with bilingual prompts, hints, and starter code', () => {
  const expectedChapters = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (const chId of expectedChapters) {
    const ch = getBossChallenge(chId);
    assert.ok(ch, `missing coding challenge for chapter ${chId}`);
    assert.ok(ch.titleZh && ch.titleEn, `missing bilingual title for ch ${chId}`);
    assert.ok(ch.promptZh && ch.promptEn, `missing bilingual prompt for ch ${chId}`);
    assert.ok(ch.hintZh && ch.hintEn, `missing bilingual hint for ch ${chId}`);
    assert.ok(ch.starter.includes('def '), `starter should define a function for ch ${chId}`);
    assert.ok(ch.tests.includes('assert '), `tests should contain assertions for ch ${chId}`);
    assert.ok(ch.solution.includes('def '), `reference solution missing for ch ${chId}`);
  }
  assert.equal(Object.keys(BOSS_CODING_CHALLENGES).length, 11);
  assert.equal(getBossChallenge(99), null);
});

test('buildVerificationScript combines user code and hidden assertions cleanly', () => {
  const script = buildVerificationScript('def f(x):\n    return x + 1', 'assert f(2) == 3');
  assert.match(script, /def f\(x\):/);
  assert.match(script, /assert f\(2\) == 3/);
  assert.match(script, /__PYQUEST_PASS__/);
});

test('every boss coding challenge reference solution passes its own hidden assertions in python3', (t) => {
  const probe = spawnSync('python3', ['-c', 'print(1)'], { encoding: 'utf8', timeout: 5000 });
  if (probe.error && (probe.error.code === 'EPERM' || probe.error.code === 'ENOENT')) {
    t.skip(`python3 child spawn unavailable in this environment (${probe.error.code})`);
    return;
  }
  for (const [chId, ch] of Object.entries(BOSS_CODING_CHALLENGES)) {
    const script = buildVerificationScript(ch.solution, ch.tests);
    const res = spawnSync('python3', ['-c', script], { encoding: 'utf8', timeout: 5000 });
    assert.equal(res.status, 0, `Ch.${chId} reference solution failed: ${res.stderr}`);
    assert.match(res.stdout, /__PYQUEST_PASS__/);
  }
});
