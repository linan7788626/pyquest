import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { groupMembers, eachGroupMember } from '../src/core/groupIter.js';
import {
  isWebGLScene, computeWaterRects, cameraPostFxPreset,
  attachCameraPostFx, attachRuneGpuGlow, attachChestGpuShine, retireObjectGpuFx, setActorRimGlow,
  computeAdventureCameraOffset, initAdventureCamera, updateAdventureCamera, focusCameraMoment,
} from '../src/display/phaser4Fx.js';
import { buildVillage, T } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';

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

test('computeWaterRects splits Village L-shaped pond into exact water-only rectangles with zero land overlap', () => {
  const def = buildVillage(CHAPTERS[0]);
  const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
  const rects = computeWaterRects(def.grid, def.w, def.h, isWater);
  assert.equal(rects.length, 2);
  for (const r of rects) {
    assert.ok(r.width >= 48 && r.height >= 48);
    // Every corner of each caustic rect must lie strictly inside water tiles
    for (const [cx, cy] of [
      [r.x - r.width / 2 + 2, r.y - r.height / 2 + 2],
      [r.x + r.width / 2 - 2, r.y - r.height / 2 + 2],
      [r.x - r.width / 2 + 2, r.y + r.height / 2 - 2],
      [r.x + r.width / 2 - 2, r.y + r.height / 2 - 2],
    ]) {
      const tx = Math.floor(cx / 128);
      const ty = Math.floor(cy / 128);
      assert.equal(isWater(def.grid[ty]?.[tx]), true, `corner (${tx},${ty}) must be water`);
    }
  }
});

test('phaser4Fx presets and WebGL guards stay subtle and no-op safely in Canvas/Node environments', () => {
  const outdoor = cameraPostFxPreset({ key: 'Village', ambient: null });
  const forge = cameraPostFxPreset({ key: 'C5L', ambient: '#1e1312' });
  const darkMatter = cameraPostFxPreset({ key: 'C8L', ambient: '#101224' });
  assert.ok(outdoor.bloomThreshold >= 0.78 && outdoor.bloomAmount <= 0.25);
  assert.ok(forge.bloomAmount > outdoor.bloomAmount && darkMatter.bloomAmount > outdoor.bloomAmount);
  assert.notEqual(forge.vignetteColor, darkMatter.vignetteColor);

  // Canvas fallback / headless stubs (renderer.type !== 2) must fail-safe cleanly
  const canvasScene = { renderer: { type: 1 } };
  assert.equal(isWebGLScene(canvasScene), false);
  assert.equal(isWebGLScene({ renderer: { type: 2 } }), true);
  assert.equal(attachCameraPostFx(canvasScene, { key: 'Village' }), null);
  assert.equal(attachRuneGpuGlow(canvasScene, { enableFilters() {} }), null);
  assert.equal(attachChestGpuShine(canvasScene, { enableFilters() {} }), null);
  assert.equal(setActorRimGlow(canvasScene, { active: true, enableFilters() {} }, { active: true }), null);
  assert.doesNotThrow(() => retireObjectGpuFx(null));
});

test('attachChestGpuShine and retireObjectGpuFx manage zero-DynamicTexture Glow handles cleanly', () => {
  let cleared = false;
  let stopped = false;
  let renderFilters = true;
  let paddingArg = 'unset';
  let addedGlowArgs = null;
  const mockSprite = {
    active: true,
    enableFilters() {
      this.filters = {
        internal: {
          addGlow: (...args) => {
            addedGlowArgs = args;
            return { setPaddingOverride: (v) => { paddingArg = v; } };
          },
          clear: () => { cleared = true; },
        },
      };
    },
    setRenderFilters: (v) => { renderFilters = v; },
  };
  const webglScene = {
    renderer: { type: 2 },
    tweens: { add: () => ({ stop: () => { stopped = true; } }) },
  };
  const handle = attachChestGpuShine(webglScene, mockSprite);
  assert.equal(handle?.kind, 'glow');
  assert.equal(addedGlowArgs?.[0], 0xffe27a);
  assert.equal(paddingArg, null);

  retireObjectGpuFx(handle);
  assert.equal(stopped, true);
  assert.equal(cleared, true);
  assert.equal(renderFilters, false);
  assert.equal(handle.tween, null);
});

test('cameraPostFxPreset exposes Link\'s Awakening tilt-shift DOF & warm/cool split-tone bounds', () => {
  const outdoor = cameraPostFxPreset({ key: 'Village', ambient: null });
  const forge = cameraPostFxPreset({ key: 'C5L', ambient: '#1e1312' });
  const astral = cameraPostFxPreset({ key: 'C8L', ambient: '#101224' });
  assert.ok(outdoor.tiltShift >= 0.65 && outdoor.tiltShift <= 0.85);
  assert.ok(forge.warmth > outdoor.warmth && astral.coolShadow > forge.coolShadow);
});

test('adventure camera deadzone, look-ahead, Boss POI magnetism, and frame-rate-independent smoothing', () => {
  const rest = computeAdventureCameraOffset({ vx: 0, vy: 0 });
  assert.equal(rest.dx, 0);
  assert.equal(rest.dy, -18);

  const comb = computeAdventureCameraOffset({
    vx: 1120, vy: 0, speed: 1120,
    playerX: 1000, playerY: 1000,
    poiX: 1400, poiY: 800, poiWeight: 0.24,
  });
  assert.ok(comb.dx > 120 && comb.dx <= 145);
  assert.ok(comb.dy < -50 && comb.dy >= -115);

  let dz = null;
  let lastOffset = null;
  const makeSimScene = () => ({
    time: { now: 0 },
    cameras: {
      main: {
        setDeadzone: (w, h) => { dz = [w, h]; },
        setFollowOffset: (x, y) => { lastOffset = [x, y]; },
      },
    },
    player: { active: true, x: 500, y: 500, speed: 1120, body: { velocity: { x: 1120, y: 0 } } },
    boss: { active: true, dead: false, x: 900, y: 500 },
  });

  const sim30 = makeSimScene();
  initAdventureCamera(sim30);
  assert.deepEqual(dz, [116, 80]);
  assert.deepEqual(lastOffset, [0, 18]);
  for (let i = 0; i < 15; i++) updateAdventureCamera(sim30, 1000 / 30);
  const dx30 = sim30._advCam.dx;

  const sim144 = makeSimScene();
  initAdventureCamera(sim144);
  for (let i = 0; i < 72; i++) updateAdventureCamera(sim144, 1000 / 144);
  const dx144 = sim144._advCam.dx;

  assert.ok(Math.abs(dx30 - dx144) < 3.5, `30fps (${dx30.toFixed(1)}) vs 144fps (${dx144.toFixed(1)}) must converge consistently`);
  assert.ok(lastOffset[0] < -100, 'positive rightward look-ahead sets negative Phaser followOffset.x');

  focusCameraMoment(sim144, 1200, 300, { weight: 0.34, durationMs: 800, zoomBump: 0 });
  assert.ok(sim144._advCam.impX > 0 && sim144._advCam.impY < 0);
});


