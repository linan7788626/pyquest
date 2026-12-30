import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/data/chapters.js';
import { resolveTownNpcDialogueLines } from '../src/core/graduationFinale.js';

// Walk floor cells without crossing the locked boss arch. Both wings must be
// reachable before spending a key, including on the single-entry routes.
test('Dungeon routes reach gear, key and shield rune before the boss lock', () => {
  const layouts = new Set();
  for (const ch of CHAPTERS.slice(2)) {
    const map = ch.buildLair(ch);
    const { grid, w, colliding } = map;
    const cell = ({ x, y }) => Math.floor(y / 128) * w + Math.floor(x / 128);
    const reachable = new Set([cell(map.spawns.fromField)]);
    for (const pos of reachable) {
      for (const next of [pos - 1, pos + 1, pos - w, pos + w]) {
        const y = Math.floor(next / w);
        if (y > 9 && !colliding.includes(grid[y][next % w])) reachable.add(next);
      }
    }
    for (const prop of map.props) {
      if (prop.bossRune || ['gear_chest', 'small_key_chest'].includes(prop.type)) {
        assert.ok(reachable.has(cell(prop)), `${map.key}: ${prop.type} unreachable`);
      }
    }
    for (const [x, y] of map.thresholds) {
      assert.ok(!colliding.includes(grid[Math.floor(y / 128)][Math.floor(x / 128)]), `${map.key}: false doorway`);
    }
    layouts.add(JSON.stringify(grid));
  }
  assert.equal(layouts.size, 5);
});

test('Nova residents remember restored stars in both languages before graduation', () => {
  const base = { linesEn: ['Hello'], linesZh: ['你好'] };
  for (const lang of ['zh', 'en']) {
    const lines = progress => resolveTownNpcDialogueLines(base, 'village_greeter', { progress }, lang);
    const first = { 1: { done: true } };
    assert.notDeepEqual(lines({}), lines(first));
    const late = lines({ ...first, 5: { done: true } });
    assert.notDeepEqual(late, lines(first));
    assert.match(late[0], lang === 'en' ? /echo/ : /回声/);
  }
});
