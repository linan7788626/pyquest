import test from 'node:test';
import assert from 'node:assert/strict';
import { unlockedSkills, activeSkill, SKILLS } from '../src/core/skills.js';

test('skills unlock progressively as chapters 2 and 3 are cleared', () => {
  const g0 = { progress: { 1: { done: true }, 2: { done: false }, 3: { done: false } } };
  assert.deepEqual(unlockedSkills(g0), []);
  assert.equal(activeSkill(g0), null);

  const g2 = { progress: { 1: { done: true }, 2: { done: true }, 3: { done: false } } };
  assert.deepEqual(unlockedSkills(g2).map((s) => s.id), ['slice_wave']);
  assert.equal(activeSkill(g2).id, 'slice_wave');

  const g3 = { progress: { 1: { done: true }, 2: { done: true }, 3: { done: true } } };
  assert.deepEqual(unlockedSkills(g3).map((s) => s.id), ['slice_wave', 'vector_spin']);
  assert.equal(activeSkill(g3).id, 'vector_spin');
  assert.ok(SKILLS.vector_spin.cooldownMs >= 2000);
});
