import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIM_IMAGES } from '../src/assets/animSheets.js';
import { QUESTIONS } from '../src/data/quizBank.js';

function readImageDimensions(absPath) {
  const buf = readFileSync(absPath);
  if (buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Not PNG or WebP: ${absPath}`);
  assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `Not WebP: ${absPath}`);
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return {
      width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
      height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
    };
  }
  if (chunk === 'VP8 ') {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  throw new Error(`Unsupported WebP chunk ${chunk} in ${absPath}`);
}

test('main.css disables programming font ligatures and preserves whitespace in quiz code options', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles/main.css'), 'utf8');
  assert.match(css, /font-variant-ligatures:\s*none\s*;/, 'font-variant-ligatures: none must be set');
  assert.match(css, /font-feature-settings:\s*"liga"\s*0,\s*"calt"\s*0\s*;/, 'OpenType liga/calt must be disabled');
  assert.match(css, /\.opt\s+code\s*\{[^}]*white-space:\s*pre-wrap\s*;/s, '.opt code must preserve newlines/spaces');
});

test('v9 prints literal ASCII "===" and vc14 uses ASCII minus in its Python expression', () => {
  assert.equal(QUESTIONS.v9.code, 'print("=" * 3)');
  assert.equal(QUESTIONS.v9.options[QUESTIONS.v9.answer], '===');
  assert.ok(!QUESTIONS.v9.options[QUESTIONS.v9.answer].includes('≡'));
  assert.ok(QUESTIONS.vc14.prompt.includes('10**(-0.4*(m - 25))'));
});

test('frontal dungeon gate trio shares exact 240x240 canvas space and enlarged rune shrines are 192x256 / 192x248', () => {
  for (const key of ['sf_stone_gate', 'sf_gate_door', 'sf_gate_recess']) {
    assert.ok(key in ANIM_IMAGES, `missing ${key} in ANIM_IMAGES`);
    const abs = resolve(process.cwd(), 'public', ANIM_IMAGES[key].replace(/^\.\//, ''));
    assert.ok(existsSync(abs), `missing file on disk: ${abs}`);
    assert.deepEqual(readImageDimensions(abs), { width: 240, height: 240 }, `${key} must be 240x240`);
  }
  const roAbs = resolve(process.cwd(), 'public', ANIM_IMAGES.sf_rune_outdoor.replace(/^\.\//, ''));
  const riAbs = resolve(process.cwd(), 'public', ANIM_IMAGES.sf_rune_indoor.replace(/^\.\//, ''));
  assert.deepEqual(readImageDimensions(roAbs), { width: 192, height: 256 });
  assert.deepEqual(readImageDimensions(riAbs), { width: 192, height: 248 });
});
