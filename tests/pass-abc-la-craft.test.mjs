import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cameraPostFxPreset } from '../src/display/phaser4Fx.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { buildVillage } from '../src/data/maps.js';

test('Pass A: outdoor FilterDioramaGrade preset uses true Switch LA tilt-shift & warm/cool grade', () => {
  const outdoor = cameraPostFxPreset({ key: 'Village', ambient: null });
  assert.ok(outdoor.tiltShift >= 0.80 && outdoor.tiltShift <= 0.85, `Outdoor tiltShift should be in [0.80, 0.85], got ${outdoor.tiltShift}`);
  assert.ok(outdoor.bloomAmount >= 0.20, `Outdoor bloomAmount should lift porcelain highlights, got ${outdoor.bloomAmount}`);
  assert.ok(outdoor.coolShadow >= 0.85, `Cool sky-bounce shadows should be >= 0.85, got ${outdoor.coolShadow}`);
});

test('Pass A: main.js enables full-bleed landscape viewport without side pillarboxes', () => {
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /setGameSize\(gameW,\s*GAME_H\)/);
  assert.match(src, /uiScaleEl\.style\.width\s*=\s*`\$\{uiW\}px`/);
});

test('Pass B: Nova Village central Castle courtyard stays cozy and clear of patrolling enemies', () => {
  const village = buildVillage(CHAPTERS[0]);
  const castle = village.props.find((p) => p.type === 'house');
  assert.ok(castle, 'Village must include Castle landmark');
  for (const s of village.slimes) {
    const dist = Math.hypot(s.x - castle.x, s.y - castle.y);
    assert.ok(dist >= 540, `Village enemy at (${s.x},${s.y}) is too close to Castle porch (${Math.round(dist)}px)`);
  }
});

test('Pass C: floating glossy ruby-heart HUD drops heavy boxed background', () => {
  const css = fs.readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8');
  const m = css.match(/\.hearts\s*\{([^}]+)\}/);
  assert.ok(m, '.hearts CSS block must exist');
  assert.match(m[1], /background:\s*transparent/);
  assert.match(m[1], /border:\s*none/);
});
