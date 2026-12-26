import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  BOSS_CODING_CHALLENGES,
  getBossChallenge,
} from '../src/data/bossCodingChallenges.js';
import {
  buildVerificationScript,
  buildStructuredVerificationScript,
  parseStructuredOutput,
} from '../src/core/pyodideRunner.js';

const ANACONDA = '/Users/uranus/Applications/anaconda3/bin/python3';
const PYTHON = existsSync(ANACONDA) ? ANACONDA : 'python3';

test('boss coding challenges cover all 11 course weeks with NumPy tags and Week 10 Vibe-Coding bug-hunt', () => {
  const expectedWeeks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (const chId of expectedWeeks) {
    const ch = getBossChallenge(chId);
    assert.ok(ch, `missing coding challenge for week ${chId}`);
    assert.ok(ch.titleZh && ch.titleEn, `missing bilingual title for week ${chId}`);
    assert.ok(ch.promptZh && ch.promptEn, `missing bilingual prompt for week ${chId}`);
    assert.ok(ch.hintZh && ch.hintEn, `missing bilingual hint for week ${chId}`);
    assert.ok(ch.starter.includes('def '), `starter should define a function for week ${chId}`);
    assert.ok(ch.tests.includes('assert '), `tests should contain assertions for week ${chId}`);
    assert.ok(ch.solution.includes('def '), `reference solution missing for week ${chId}`);
  }
  for (const npCh of [3, 7, 8, 9]) {
    assert.ok(getBossChallenge(npCh).packages?.includes('numpy'), `Week ${npCh} should declare numpy package`);
  }
  const ch10 = getBossChallenge(10);
  assert.equal(ch10.mode, 'vibecoding');
  assert.equal(ch10.testCases.length, 4);
  assert.equal(Object.keys(BOSS_CODING_CHALLENGES).length, 11);
  assert.equal(getBossChallenge(99), null);
});

test('buildVerificationScript and parseStructuredOutput handle per-case PASS/FAIL lines cleanly', () => {
  const script = buildVerificationScript('def f(x):\n    return x + 1', 'assert f(2) == 3');
  assert.match(script, /__PYQUEST_PASS__/);

  const parsed = parseStructuredOutput([
    'hello user',
    '__PYQUEST_CASE__:0:PASS',
    '__PYQUEST_CASE__:1:FAIL:AssertionError: sign bug',
    '__PYQUEST_PASS__',
  ].join('\n'));
  assert.equal(parsed.cleanStdout, 'hello user');
  assert.equal(parsed.cases[0].passed, true);
  assert.equal(parsed.cases[1].passed, false);
  assert.match(parsed.cases[1].message, /sign bug/);
});

test('every boss coding challenge reference solution passes and Week 10 buggy AI starter fails structured checks in python3', (t) => {
  const probe = spawnSync(PYTHON, ['-c', 'import numpy; print(1)'], { encoding: 'utf8', timeout: 5000 });
  if (probe.error || probe.status !== 0) {
    t.skip(`python3 + numpy unavailable in this environment (${probe.error?.code || probe.status})`);
    return;
  }
  for (const [chId, ch] of Object.entries(BOSS_CODING_CHALLENGES)) {
    const script = ch.testCases
      ? buildStructuredVerificationScript(ch.solution, ch.testCases)
      : buildVerificationScript(ch.solution, ch.tests);
    const res = spawnSync(PYTHON, ['-c', script], { encoding: 'utf8', timeout: 5000 });
    assert.equal(res.status, 0, `Week ${chId} reference solution failed: ${res.stderr}`);
    assert.match(res.stdout, /__PYQUEST_PASS__/);
  }
  // Verify Week 10 AI starter really fails the 3 hallucination checks while passing anchor check!
  const ch10 = getBossChallenge(10);
  const buggyScript = buildStructuredVerificationScript(ch10.starter, ch10.testCases);
  const buggyRes = spawnSync(PYTHON, ['-c', buggyScript], { encoding: 'utf8', timeout: 5000 });
  assert.notEqual(buggyRes.status, 0);
  const parsed = parseStructuredOutput(buggyRes.stdout);
  assert.equal(parsed.cases[0].passed, true);  // m=25 anchor passes!
  assert.equal(parsed.cases[1].passed, false); // sign hallucination fails!
  assert.equal(parsed.cases[2].passed, false); // hardcoded zp=25 fails!
  assert.equal(parsed.cases[3].passed, false); // missing isfinite guard fails!
});
