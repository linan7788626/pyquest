import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};
globalThis.document = new EventTarget();

const { sfx } = await import('../src/audio/sfx.js');
const { bgm } = await import('../src/audio/bgm.js');

test('audio preferences clamp volumes and persist in pyquest:audio without touching save v2', () => {
  sfx.setMuted(false);
  sfx.setVolume('master', 1.8);
  sfx.setVolume('bgm', -0.4);
  sfx.setVolume('sfx', 0.42);
  const p = sfx.getAudioPrefs();
  assert.equal(p.master, 1);
  assert.equal(p.bgm, 0);
  assert.equal(p.sfx, 0.42);
  assert.equal(store.has('pyquest:audio'), true);
  assert.equal(store.has('pyquest:save:v2'), false);
});

test('sfx and bgm fail-safe silently when AudioContext is absent in headless Node', () => {
  assert.doesNotThrow(() => {
    sfx.swing();
    sfx.dash();
    sfx.skillCast();
    sfx.correct();
    sfx.bossDie();
    bgm.setTrack('field');
    bgm.setTrack('boss');
    bgm.stop();
  });
});
