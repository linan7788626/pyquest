import test from 'node:test';
import assert from 'node:assert/strict';
import { unlockedSkills, activeSkill, SKILLS } from '../src/core/skills.js';

test('skills unlock progressively across chapters 2, 3, 6, and 9', () => {
  const mk = (doneIds) => {
    const progress = {};
    for (let i = 1; i <= 11; i++) progress[i] = { done: doneIds.includes(i) };
    return { progress };
  };

  assert.deepEqual(unlockedSkills(mk([1])), []);
  assert.equal(activeSkill(mk([1])), null);

  assert.deepEqual(unlockedSkills(mk([1, 2])).map((s) => s.id), ['slice_wave']);
  assert.equal(activeSkill(mk([1, 2])).id, 'slice_wave');

  assert.deepEqual(unlockedSkills(mk([1, 2, 3])).map((s) => s.id), ['slice_wave', 'vector_spin']);
  assert.equal(activeSkill(mk([1, 2, 3])).id, 'vector_spin');

  assert.deepEqual(unlockedSkills(mk([1, 2, 3, 6])).map((s) => s.id), ['slice_wave', 'vector_spin', 'starfall_nova']);
  assert.equal(activeSkill(mk([1, 2, 3, 6])).id, 'starfall_nova');
  assert.equal(SKILLS.starfall_nova.damage, 3);

  assert.deepEqual(unlockedSkills(mk([1, 2, 3, 6, 9])).map((s) => s.id), ['slice_wave', 'vector_spin', 'starfall_nova', 'bayes_insight']);
  assert.equal(activeSkill(mk([1, 2, 3, 6, 9])).id, 'bayes_insight');
  assert.ok(SKILLS.bayes_insight.heals === 1);
});
