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

test('isDarkMaskChamber and attachChamberDarknessMask carve radial CanvasTexture holes and banish on all braziers lit', () => {
  assert.equal(isDarkMaskChamber({ key: 'Cave' }), true);
  assert.equal(isDarkMaskChamber({ key: 'C8L' }), true);
  assert.equal(isDarkMaskChamber({ key: 'C10L' }), true);
  assert.equal(isDarkMaskChamber({ key: 'Village' }), false);
  assert.equal(isDarkMaskChamber({ key: 'C11L' }), false);

  // Headless scene without createCanvas safely returns null
  assert.equal(attachChamberDarknessMask({ textures: {} }, { key: 'C8L', w: 30, h: 24 }), null);

  let holeCount = 0;
  let refreshed = 0;
  const createdKeys = new Set();
  const veilObj = {
    alpha: 1, visible: true, active: true, x: 0, y: 0, w: 0, h: 0,
    setOrigin() { return this; },
    setDepth() { return this; },
    setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
    setDisplaySize(nw, nh) { this.w = nw; this.h = nh; return this; },
    setAlpha(a) { this.alpha = a; return this; },
    setVisible(v) { this.visible = v; return this; },
    destroy() { this.active = false; },
  };
  const ctxMock = {
    globalCompositeOperation: 'source-over',
    clearRect() {},
    fillRect() {},
    createRadialGradient() {
      holeCount += 1;
      return { addColorStop() {} };
    },
  };
  const sceneMock = {
    scene: { key: 'C8L' },
    cameras: { main: { worldView: { x: 0, y: 0, width: 2000, height: 1400 } } },
    textures: {
      exists: (k) => createdKeys.has(k),
      remove: (k) => createdKeys.delete(k),
      createCanvas: (k) => {
        createdKeys.add(k);
        return { getContext: () => ctxMock, refresh: () => { refreshed += 1; } };
      },
    },
    player: { x: 800, y: 900, facing: 'up' },
    braziers: [{ id: 'b1', x: 600, y: 700, lit: true }],
    interactables: [{ kind: 'rune', x: 1000, y: 600, alive: true }],
    torches: [{ x: 400, y: 400, flameX: 400, flameY: 360 }],
    add: { image: () => veilObj },
  };
  const mask = attachChamberDarknessMask(sceneMock, { key: 'C8L', w: 30, h: 24 });
  assert.ok(mask);
  assert.equal(holeCount, 5, 'hero + forward cone + 1 rune + 1 torch + 1 lit brazier = 5 radial holes');
  assert.ok(refreshed >= 1);
  assert.equal(mask.isBanished(), false);

  mask.onAllBraziersLit();
  assert.equal(mask.isBanished(), true);
  assert.equal(veilObj.alpha, 0.10);

  mask.setEnabled(false);
  assert.equal(veilObj.visible, false);
  mask.setEnabled(true);
  assert.equal(veilObj.visible, true);

  mask.destroy();
  assert.equal(veilObj.active, false);
  assert.equal(createdKeys.has(mask.texKey), false);
});
