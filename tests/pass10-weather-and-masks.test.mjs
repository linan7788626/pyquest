import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEATHER_CONFIGS,
  weatherPresetForScene,
  attachBiomeWeather,
} from '../src/display/dioramaWeather.js';
import {
  isDarkMaskChamber,
  attachChamberDarknessMask,
} from '../src/display/phaser4Fx.js';

test('weatherPresetForScene maps outdoor/forge/sanctum biomes and skips cottages', () => {
  assert.equal(weatherPresetForScene({ key: 'Village' }), 'sunmotes');
  assert.equal(weatherPresetForScene({ key: 'Forest' }), 'leaves');
  assert.equal(weatherPresetForScene({ key: 'C4F' }), 'snow');
  assert.equal(weatherPresetForScene({ key: 'C7F' }), 'snow');
  assert.equal(weatherPresetForScene({ key: 'C5F' }), 'embers');
  assert.equal(weatherPresetForScene({ key: 'C5L' }), 'embers');
  assert.equal(weatherPresetForScene({ key: 'C9F' }), 'fireflies');
  assert.equal(weatherPresetForScene({ key: 'C11L' }), 'fireflies');
  assert.equal(weatherPresetForScene({ key: 'VillageSanctum', interiorStyle: 'cottage' }), null);
  assert.equal(weatherPresetForScene({ key: 'Dungeon' }), null);

  for (const [k, cfg] of Object.entries(WEATHER_CONFIGS)) {
    assert.ok(cfg.count >= 16 && cfg.count <= 28, `${k} pool count should be bounded`);
    assert.ok(cfg.tints.length >= 2, `${k} should define palette tints`);
  }
});

test('attachBiomeWeather allocates fixed pool once, toggles visibility, wraps, and destroys cleanly', () => {
  const sprites = [];
  const makeSprite = (x, y) => {
    const sp = {
      x, y, angle: 0, alpha: 1, visible: true, active: true,
      setDisplaySize() { return this; },
      setTint() { return this; },
      setAlpha(a) { this.alpha = a; return this; },
      setDepth() { return this; },
      setBlendMode() { return this; },
      setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
      setVisible(v) { this.visible = v; return this; },
      destroy() { this.active = false; },
    };
    sprites.push(sp);
    return sp;
  };
  const scene = {
    textures: { exists: (k) => k === 'vfx_star_sparks' },
    cameras: { main: { worldView: { x: 0, y: 0, width: 1200, height: 800 } } },
    add: { image: (x, y) => makeSprite(x, y) },
  };
  const weather = attachBiomeWeather(scene, { key: 'C4F', w: 32, h: 24 });
  assert.equal(weather.preset, 'snow');
  assert.equal(sprites.length, WEATHER_CONFIGS.snow.count);

  const yBefore = sprites[0].y;
  weather.update(0.05);
  assert.notEqual(sprites[0].y, yBefore, 'snowflakes should drift on update without allocating new sprites');
  assert.equal(sprites.length, WEATHER_CONFIGS.snow.count);

  weather.setEnabled(false);
  assert.ok(sprites.every((s) => s.visible === false));
  weather.setEnabled(true);
  assert.ok(sprites.every((s) => s.visible === true));

  weather.destroy();
  assert.ok(sprites.every((s) => s.active === false));
});

test('isDarkMaskChamber and attachChamberDarknessMask guard WebGL and handle brazier banish', () => {
  assert.equal(isDarkMaskChamber({ key: 'Cave' }), true);
  assert.equal(isDarkMaskChamber({ key: 'C8L' }), true);
  assert.equal(isDarkMaskChamber({ key: 'C10L' }), true);
  assert.equal(isDarkMaskChamber({ key: 'Village' }), false);
  assert.equal(isDarkMaskChamber({ key: 'C11L' }), false);

  // Canvas renderer safely skips WebGL mask
  const canvasScene = { game: { renderer: { type: 1 } } };
  assert.equal(attachChamberDarknessMask(canvasScene, { key: 'C8L', w: 30, h: 24 }, { WEBGL: 2 }), null);

  // WebGL renderer mounts world-space inverted mask and banishes on all braziers lit
  let maskArgs = null;
  let circleCount = 0;
  const veilObj = {
    alpha: 0.44, visible: true, active: true,
    setDepth() { return this; },
    setAlpha(a) { this.alpha = a; return this; },
    setVisible(v) { this.visible = v; return this; },
    enableFilters() {
      this.filters = {
        internal: {
          addMask(gfx, invert) { maskArgs = { gfx, invert }; },
          clear() {},
        },
      };
    },
    destroy() { this.active = false; },
  };
  const gfxObj = {
    destroyed: false,
    clear() { circleCount = 0; },
    fillStyle() {},
    fillCircle() { circleCount += 1; },
    destroy() { this.destroyed = true; },
  };
  const webglScene = {
    game: { renderer: { type: 2 } },
    player: { x: 800, y: 900, facing: 'up' },
    braziers: [{ id: 'b1', x: 600, y: 700, lit: true }],
    interactables: [{ kind: 'rune', x: 1000, y: 600, alive: true }],
    torches: [{ x: 400, y: 400, flameX: 400, flameY: 360 }],
    add: { rectangle: () => veilObj },
    make: { graphics: () => gfxObj },
  };
  const mask = attachChamberDarknessMask(webglScene, { key: 'C8L', w: 30, h: 24 }, { WEBGL: 2 });
  assert.ok(mask);
  assert.equal(maskArgs.invert, true);
  assert.equal(circleCount, 12, '4 light sources x 3 concentric soft rings = 12 circles');
  assert.equal(mask.isBanished(), false);
  mask.onAllBraziersLit();
  assert.equal(mask.isBanished(), true);
  assert.equal(veilObj.alpha, 0.08);
  mask.destroy();
  assert.equal(veilObj.active, false);
  assert.equal(gfxObj.destroyed, true);
});
