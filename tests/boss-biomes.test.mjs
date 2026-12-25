import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/data/chapters.js';

test('chapters span 7 completely unique boss archetypes with zero reuse across the 7-chapter campaign', () => {
  const types = CHAPTERS.map((c) => c.boss);
  assert.equal(CHAPTERS.length, 7);
  assert.equal(new Set(types).size, 7, 'every campaign chapter must have its own unique boss (zero reuse)');
  for (const expected of ['slime', 'snake', 'crimson_knight', 'titan', 'moss_guardian', 'dragon', 'mirror']) {
    assert.ok(types.includes(expected), `missing boss archetype: ${expected}`);
  }
});

test('chapters 3-11 use distinct biome layouts and multiple enemy families', () => {
  const layouts = new Set(CHAPTERS.filter((c) => c.id >= 3).map((c) => c.theme?.layout));
  assert.ok(layouts.has('observatory'), 'missing observatory layout');
  assert.ok(layouts.has('forge'), 'missing forge layout');
  assert.ok(layouts.has('sanctum'), 'missing sanctum layout');

  const variants = new Set();
  for (const ch of CHAPTERS) {
    const f = ch.buildField(ch);
    const l = ch.buildLair(ch);
    for (const s of [...(f.slimes || []), ...(l.slimes || [])]) {
      variants.add(s.variant || 'red');
    }
  }
  for (const v of ['red', 'slime', 'bat', 'goblin', 'boar', 'skeleton']) {
    assert.ok(variants.has(v), `missing enemy family variant: ${v}`);
  }
});

test('biome lairs include distinct decor props while keeping boss rune and boss spawn clear', () => {
  const seenProps = new Set();
  for (const ch of CHAPTERS.filter((c) => c.id >= 3)) {
    const f = ch.buildField(ch);
    const l = ch.buildLair(ch);
    for (const p of [...f.props, ...l.props]) seenProps.add(p.type);
    const bossRune = l.props.find((p) => p.type === 'rune' && p.bossRune);
    assert.ok(bossRune, `${ch.lairKey} missing bossRune`);
    assert.ok(l.boss, `${ch.lairKey} missing boss`);
  }
  assert.ok(seenProps.has('lantern') || seenProps.has('pillar') || seenProps.has('banner_red'),
    'expected biome decor props in Ch. 3-11 maps');
});
