import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeVoidChasmRects,
  astronomyBackdropPreset,
  attachAstronomyBackdrop,
} from '../src/display/phaser4Fx.js';
import { heroLanternOffset } from '../src/display/dioramaLighting.js';
import { createAdaptiveCombatController, bgm } from '../src/audio/bgm.js';
import { sfx } from '../src/audio/sfx.js';
import { CHAPTERS } from '../src/data/chapters.js';

test('computeVoidChasmRects locates 2x2 T.VOID chasms in lairs and astronomyBackdropPreset classifies biomes', () => {
  const chCosmic = CHAPTERS.find((c) => c.lairKey === 'C8L');
  const c8l = chCosmic.buildLair(chCosmic);
  const rects = computeVoidChasmRects(c8l.grid, c8l.w, c8l.h);
  assert.ok(rects.length >= 1, 'C8L should contain at least one 2x2 T.VOID chasm rect');
  for (const r of rects) {
    assert.ok(r.width >= 180 && r.height >= 180);
  }

  assert.equal(astronomyBackdropPreset({ key: 'Village', ambient: null }), null);
  assert.equal(astronomyBackdropPreset({ key: 'VillageInn', ambient: 0x24152e, interiorStyle: 'cottage' }), null);
  assert.equal(astronomyBackdropPreset(c8l).kind, 'cosmic');
  assert.equal(astronomyBackdropPreset(c8l).overlayAlpha, 0);
  assert.equal(astronomyBackdropPreset({ key: 'C5L', ambient: 0x2a1412 }).kind, 'forge');
  assert.equal(astronomyBackdropPreset({ key: 'Dungeon', ambient: 0x2c2438 }).kind, 'abyss');
});

test('attachAstronomyBackdrop guards Canvas/Node cleanly and mounts Sky + NoiseSimplex2D in WebGL', () => {
  const chCosmic = CHAPTERS.find((c) => c.lairKey === 'C8L');
  const c8l = chCosmic.buildLair(chCosmic);

  const canvasHandle = attachAstronomyBackdrop({ renderer: { type: 1 } }, c8l);
  assert.equal(canvasHandle.enabled, false);
  assert.doesNotThrow(() => { canvasHandle.setEnabled(false); canvasHandle.update(0.016); canvasHandle.destroy(); });

  const skies = [];
  const noises = [];
  const mkObj = (arr) => {
    const o = {
      visible: true,
      active: true,
      noiseFlow: 0,
      starsAdded: 0,
      destroyed: false,
      setOrigin() { return this; },
      setScrollFactor() { return this; },
      setDepth() { return this; },
      setBlendMode() { return this; },
      setAlpha() { return this; },
      setVisible(v) { this.visible = v; return this; },
      addStars() { this.starsAdded++; return {}; },
      destroy() { this.destroyed = true; this.active = false; },
    };
    arr.push(o);
    return o;
  };
  const webglScene = {
    renderer: { type: 2 },
    cameras: { main: { width: 1920, height: 1280 } },
    add: {
      sky: () => mkObj(skies),
      noisesimplex2d: () => mkObj(noises),
    },
  };
  const handle = attachAstronomyBackdrop(webglScene, c8l);
  assert.equal(handle.enabled, true);
  assert.ok(skies.length >= 1, 'cosmic lair mounts chasm Sky + SkyStars');
  assert.ok(noises.length >= 1, 'cosmic lair mounts drifting NoiseSimplex2D nebula inside chasms');
  assert.ok(skies.every((s) => s.starsAdded === 1));

  handle.update(0.05);
  assert.ok(noises[0].noiseFlow > 0);
  handle.setEnabled(false);
  assert.ok(skies.every((s) => s.visible === false));
  handle.destroy();
  assert.ok(skies.every((s) => s.destroyed === true));
  assert.equal(noises[0].destroyed, true);
});

test('heroLanternOffset projects warm dungeon light along hero facing direction', () => {
  assert.deepEqual(heroLanternOffset('right', 90), { dx: 90, dy: -16 });
  assert.deepEqual(heroLanternOffset('left', 90), { dx: -90, dy: -16 });
  assert.deepEqual(heroLanternOffset('up', 90), { dx: 0, dy: -98 });
  assert.ok(heroLanternOffset('down', 90).dy > 40);
});

test('bar-quantized adaptive combat controller switches strictly on bar boundaries with disengage hold', () => {
  const ctrl = createAdaptiveCombatController({ barSteps: 4, holdMs: 3000 });
  assert.equal(ctrl.isLive(), false);

  ctrl.setActive(true, 1000);
  // Mid-bar steps (1, 2, 3) do NOT toggle prematurely
  assert.equal(ctrl.onStep(1, 1100), false);
  assert.equal(ctrl.onStep(2, 1200), false);
  assert.equal(ctrl.onStep(3, 1300), false);
  // Bar boundary (step 4 % 4 === 0) engages cleanly!
  assert.equal(ctrl.onStep(4, 1400), true);

  // Disengage holds through holdMs (1000 + 3000 = 4000)
  ctrl.setActive(false, 2000);
  assert.equal(ctrl.onStep(8, 3500), true);
  // After hold expires, deactivates cleanly on next bar boundary (step 12)
  assert.equal(ctrl.onStep(11, 4500), true);
  assert.equal(ctrl.onStep(12, 4600), false);

  assert.doesNotThrow(() => {
    bgm.setCombatActive(true, 1000);
    bgm.resetCombatLayer();
    sfx.secretDiscover();
  });
});
