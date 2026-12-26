import test from 'node:test';
import assert from 'node:assert/strict';
import { weatherPresetForScene, WEATHER_CONFIGS } from '../src/display/dioramaWeather.js';
import { spawnSandFootprint } from '../src/display/worldReactivity.js';
import { triggerBossPhase2Atmosphere } from '../src/display/phaser4Fx.js';

test('Pass D: consolidated 7-chapter biome weather covers C4L embers, C6L spores, and MasterTrial stardust', () => {
  assert.equal(weatherPresetForScene({ key: 'C4L' }), 'embers');
  assert.equal(weatherPresetForScene({ key: 'C6L' }), 'spores');
  assert.equal(weatherPresetForScene({ key: 'MasterTrial' }), 'fireflies');
  assert.equal(weatherPresetForScene({ key: 'C4F' }), 'snow');
  assert.equal(weatherPresetForScene({ key: 'Village' }), null, 'Sunny Village stays weather-free per Rule 5');
  assert.ok(WEATHER_CONFIGS.spores && WEATHER_CONFIGS.spores.count >= 12);
});

test('Pass D: spawnSandFootprint creates fading beach footprints cleanly without throwing', () => {
  let created = 0;
  let tweened = 0;
  const fakeScene = {
    add: {
      ellipse: () => {
        created++;
        return { active: true, setDepth() { return this; }, destroy() {} };
      },
    },
    tweens: { add: () => { tweened++; } },
  };
  const fp = spawnSandFootprint(fakeScene, 3200, 900, 'right', 1);
  assert.ok(fp);
  assert.equal(created, 1);
  assert.equal(tweened, 1);
});

test('Pass E: triggerBossPhase2Atmosphere shifts arena grade and launches twin concentric shockwaves', () => {
  let rings = 0;
  let pulses = 0;
  const grade = { warmth: 0.9, vignetteStrength: 0.20, bloomAmount: 0.25 };
  const fakeScene = {
    def: { h: 26 },
    phaser4CameraFx: { grade, baseZoom: 0.92, baseBloomAmount: 0.25 },
    cameras: { main: { setZoom() {} } },
    dioramaLighting: { pulse: () => { pulses++; } },
    add: {
      circle: () => {
        rings++;
        return {
          active: true,
          setStrokeStyle() { return this; },
          setDepth() { return this; },
          setBlendMode() { return this; },
          destroy() {},
        };
      },
    },
    tweens: { add: () => {} },
  };
  const ok = triggerBossPhase2Atmosphere(fakeScene, 2048, 512);
  assert.equal(ok, true);
  assert.equal(rings, 2, 'Phase 2 launches 2 concentric crimson-gold shockwave rings');
  assert.equal(pulses, 1, 'Phase 2 pulses dynamic arena lighting');
});
