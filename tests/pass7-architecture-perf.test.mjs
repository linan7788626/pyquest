// ============================================================
// Pass 7 (Milestone 27) Architecture & Build Split Tests:
//   - Deep-module extraction keeps WorldScene.js concise (< 1,350 lines)
//   - worldProps.js & worldInteractions.js expose clean delegates
//   - vite.config.js splits phaser vendor chunk while keeping base: './'
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('WorldScene.js is slimmed below 1,350 lines while keeping applyAttack on prototype', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/scenes/WorldScene.js'), 'utf8');
  const lines = src.split('\n').length;
  assert.ok(lines < 1350, `Expected WorldScene.js < 1350 lines, got ${lines}`);
  assert.match(src, /applyAttack\s*\(/, 'applyAttack must remain directly on WorldScene.prototype for invariants');
  assert.match(src, /spawnWorldProp\(this,\s*p\)/);
  assert.match(src, /tryWorldInteract\(this\)/);
  assert.match(src, /updateWorldInteractHint\(this\)/);
});

test('worldProps.js and worldInteractions.js deep modules exist with expected exports', () => {
  const propsSrc = fs.readFileSync(path.join(ROOT, 'src/scenes/worldProps.js'), 'utf8');
  const intSrc = fs.readFileSync(path.join(ROOT, 'src/scenes/worldInteractions.js'), 'utf8');
  assert.match(propsSrc, /export function spawnWorldProp\s*\(/);
  assert.match(intSrc, /export function tryWorldInteract\s*\(/);
  assert.match(intSrc, /export function openWorldChest\s*\(/);
  assert.match(intSrc, /export function plantWorldBombOnCrackedWall\s*\(/);
  assert.match(intSrc, /export function stepWorldTownNpcs\s*\(/);
  assert.match(intSrc, /export function updateWorldInteractHint\s*\(/);
});

test('vite.config.js configures Phaser vendor manualChunks and preserves relative base', () => {
  const cfg = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf8');
  assert.match(cfg, /base:\s*['"]\.\/['"]/);
  assert.match(cfg, /manualChunks/);
  assert.match(cfg, /node_modules\/phaser/);
});
