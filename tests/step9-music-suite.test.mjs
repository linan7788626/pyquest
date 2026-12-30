import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  bgm,
  BGM_TRACK_FILES,
  BGM_CANONICAL_TRACKS,
  resolveBgmTrackUrl,
} from '../src/audio/bgm.js';

test('Step 9 music suite ships all 7 compact OGG/Opus loops under public/audio/music/', () => {
  assert.deepEqual([...BGM_CANONICAL_TRACKS], [
    'title',
    'village',
    'field',
    'dungeon',
    'boss',
    'final_boss',
    'victory',
  ]);
  let totalBytes = 0;
  for (const name of BGM_CANONICAL_TRACKS) {
    const rel = BGM_TRACK_FILES[name];
    assert.ok(rel && rel.endsWith('.ogg'), `Track ${name} must map to an .ogg asset`);
    const abs = resolve('public', rel);
    const st = statSync(abs);
    assert.ok(st.size > 100_000, `${rel} should be a full composed loop (> 100 KB), got ${st.size}`);
    assert.ok(st.size < 500_000, `${rel} should stay compact (< 500 KB), got ${st.size}`);
    totalBytes += st.size;
  }
  assert.ok(totalBytes < 3_500_000, `Total 7-track suite should stay compact (< 3.5 MB), got ${totalBytes}`);
});

test('Step 9 BGM URL resolver preserves both root / and subdirectory /pyquest/ mounts', () => {
  assert.equal(resolveBgmTrackUrl('village', '/'), '/audio/music/village.ogg');
  assert.equal(resolveBgmTrackUrl('final_boss', '/pyquest/'), '/pyquest/audio/music/final_boss.ogg');
  assert.equal(resolveBgmTrackUrl('lair', './'), './audio/music/dungeon.ogg');
  assert.equal(resolveBgmTrackUrl('nonexistent', '/'), null);
});

test('Step 9 BGM supports all 7 tracks + legacy lair alias cleanly in headless Node', () => {
  for (const name of [...BGM_CANONICAL_TRACKS, 'lair']) {
    bgm.setTrack(name);
    assert.equal(bgm.current(), name);
    assert.equal(bgm.currentTrackFile(), BGM_TRACK_FILES[name]);
  }
  bgm.setTrack('final_boss');
  bgm.setIntensity('enraged');
  assert.equal(bgm.getIntensity(), 'enraged');
  bgm.playVictoryFanfare('victory');
  assert.equal(bgm.current(), 'victory');
  assert.equal(bgm.getIntensity(), 'normal');
  bgm.stop();
  assert.equal(bgm.current(), null);
});
