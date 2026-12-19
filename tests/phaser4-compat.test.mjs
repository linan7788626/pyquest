import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { groupMembers, eachGroupMember } from '../src/core/groupIter.js';

function walkJs(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkJs(full, out);
    else if (full.endsWith('.js')) out.push(full);
  }
  return out;
}

test('package.json and installed phaser package target Phaser 4.3+ (MIT)', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.match(pkg.dependencies.phaser, /^\^?4\./);
  const installed = JSON.parse(readFileSync('node_modules/phaser/package.json', 'utf8'));
  assert.match(installed.version, /^4\.3\./);
  assert.equal(installed.license, 'MIT');
});

test('groupMembers and eachGroupMember handle Phaser 4 getChildren/Set, Phaser 3 entries, and invariant iterate stubs', () => {
  assert.deepEqual(groupMembers(null), []);
  assert.deepEqual(groupMembers({}), []);

  // Phaser 4 real Group (getChildren + native Set)
  const nativeSet = new Set(['a', 'b', 'c']);
  const p4Group = { children: nativeSet, getChildren: () => Array.from(nativeSet) };
  assert.deepEqual(groupMembers(p4Group), ['a', 'b', 'c']);
  const visitedP4 = [];
  eachGroupMember(p4Group, (item) => {
    visitedP4.push(item);
    if (item === 'a') nativeSet.delete('b'); // mid-loop mutation must not break snapshot iteration
  });
  assert.deepEqual(visitedP4, ['a', 'b', 'c']);

  // Native Set directly on children without getChildren
  assert.deepEqual(groupMembers({ children: new Set([1, 2]) }), [1, 2]);

  // Phaser 3 Structs.Set style (.entries array)
  assert.deepEqual(groupMembers({ children: { entries: ['x', 'y'] } }), ['x', 'y']);

  // Frozen check-visual-invariants.mjs stub (.children.iterate)
  const stub = { children: { iterate: (fn) => ['A', 'B', 'C'].forEach(fn) } };
  const visitedStub = [];
  eachGroupMember(stub, (item) => visitedStub.push(item));
  assert.deepEqual(visitedStub, ['A', 'B', 'C']);
});

test('src/ contains zero removed Phaser 3 setTintFill or Group.children.iterate/entries calls', () => {
  const files = walkJs('src');
  const offenders = [];
  const patterns = [
    /\.setTintFill\s*\(/,
    /\.children\??\.iterate\s*\(/,
    /\.children\??\.entries\b/,
  ];
  for (const file of files) {
    if (file.endsWith('src/core/groupIter.js')) continue;
    const text = readFileSync(file, 'utf8');
    for (const rx of patterns) {
      if (rx.test(text)) offenders.push(`${file}: ${rx}`);
    }
  }
  assert.deepEqual(offenders, []);
});
