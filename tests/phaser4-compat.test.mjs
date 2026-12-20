import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { groupMembers, eachGroupMember } from '../src/core/groupIter.js';
import {
  isWebGLScene, computeWaterRects, cameraPostFxPreset,
  attachCameraPostFx, attachRuneGpuGlow, attachChestGpuShine, retireObjectGpuFx, setActorRimGlow,
  computeAdventureCameraOffset, initAdventureCamera, updateAdventureCamera, focusCameraMoment,
  LIGHT_PRESETS, inferLightPreset, createDioramaPointLightRig,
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

test('attachCameraPostFx handle supports runtime setEnabled/isEnabled toggling', () => {
  const blurCtrl = { active: true, setActive(v) { this.active = v; } };
  const webglScene = {
    renderer: { type: 2 },
    cameras: {
      main: {
        zoom: 0.7,
        filters: {
          external: {
            addBlur: () => blurCtrl,
          },
        },
      },
    },
  };
  const fx = attachCameraPostFx(webglScene, { key: 'Village' }, null);
  assert.equal(fx.isEnabled(), true);
  assert.equal(fx.setEnabled(false), false);
  assert.equal(fx.isEnabled(), false);
  assert.equal(fx.setEnabled(true), true);
  assert.equal(fx.isEnabled(), true);
});

test('LIGHT_PRESETS, inferLightPreset, and createDioramaPointLightRig batch WebGL PointLights with frustum culling & Canvas no-op', () => {
  assert.ok(LIGHT_PRESETS.torch.radius >= 180 && LIGHT_PRESETS.portal.radius >= 240);
  assert.equal(inferLightPreset('sf_wall_torch'), 'torch');
  assert.equal(inferLightPreset('prop_forge_furnace'), 'torch');
  assert.equal(inferLightPreset('prop_inn_stove'), 'torch');
  assert.equal(inferLightPreset('prop_forge_anvil'), null);
  assert.equal(inferLightPreset('prop_lantern'), 'lantern');
  assert.equal(inferLightPreset('sf_mountain_cave_arch'), 'lantern');
  assert.equal(inferLightPreset('sf_crystal_cluster'), 'crystal_blue');
  assert.equal(inferLightPreset('sf_forest_glow_shrooms'), 'mushroom_glow');
  assert.equal(inferLightPreset('sf_forest_shrine'), 'shrine');
  assert.equal(inferLightPreset('rune_boss'), 'rune_boss');
  assert.equal(inferLightPreset('rune_heal'), 'rune_heal');
  assert.equal(inferLightPreset('plain_rock'), null);

  // Canvas fallback / headless Node stub must return safe no-op rig
  const disabled = createDioramaPointLightRig({ renderer: { type: 1 } });
  assert.equal(disabled.enabled, false);
  assert.equal(disabled.addLight({ x: 100, y: 100 }), null);
  assert.equal(disabled.setLightColor('a', 0xffffff), false);
  assert.equal(disabled.removeLight('a'), false);
  assert.equal(disabled.getCount(), 0);
  assert.doesNotThrow(() => { disabled.update(1.2, { x: 0, y: 0, width: 800, height: 600 }); disabled.destroy(); });

  // WebGL mock verifying exact (x, y, color, radius, intensity, attenuation) arg order, zero setOrigin calls,
  // single Layer batching, frustum culling, color updates, removal & clean destroy
  const calls = [];
  const layerChildren = [];
  let layerDepth = null;
  let layerDestroyed = false;
  let setOriginCalled = false;
  const webglScene = {
    renderer: { type: 2 },
    add: {
      layer: () => ({
        setDepth(d) { layerDepth = d; return this; },
        add(obj) { layerChildren.push(obj); return this; },
        destroy() { layerDestroyed = true; },
      }),
      pointlight: (x, y, color, radius, intensity, attenuation) => {
        calls.push({ x, y, color, radius, intensity, attenuation });
        const pl = {
          active: true,
          visible: true,
          radius,
          intensity,
          attenuation,
          color: {
            r: (color >> 16) & 255,
            g: (color >> 8) & 255,
            b: color & 255,
            setTo(r, g, b) { this.r = r; this.g = g; this.b = b; },
          },
          setOrigin() { setOriginCalled = true; },
          setVisible(v) { this.visible = v; return this; },
          destroy() { this.active = false; this._destroyed = true; },
        };
        return pl;
      },
    },
  };

  const rig = createDioramaPointLightRig(webglScene, { depth: 3200, intensityScale: 0.5 });
  assert.equal(rig.enabled, true);
  assert.equal(layerDepth, 3200);

  const lNear = rig.addLight({ id: 'rune:q1', x: 200, y: 200, preset: 'torch' });
  const lFar = rig.addLight({ id: 'cswitch:0', x: 4000, y: 4000, preset: 'crystal_blue' });
  assert.equal(setOriginCalled, false, 'PointLight must NEVER call setOrigin');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].color, LIGHT_PRESETS.torch.color, '3rd arg must be color (before radius)');
  assert.equal(calls[0].radius, LIGHT_PRESETS.torch.radius, '4th arg must be radius');
  assert.ok(Math.abs(calls[0].intensity - LIGHT_PRESETS.torch.intensity * 0.5) < 1e-6);
  assert.equal(layerChildren.length, 2);
  assert.equal(rig.getCount(), 2);

  // Frustum cull: lNear visible & flickers, lFar hidden
  rig.update(0.75, { x: 0, y: 0, width: 900, height: 700 });
  assert.equal(lNear.visible, true);
  assert.equal(lFar.visible, false);
  assert.equal(rig.getVisibleCount(), 1);
  assert.notEqual(lNear.radius, LIGHT_PRESETS.torch.radius);

  // Color swap on crystal switch & removal on rune solve
  assert.equal(rig.setLightColor('cswitch:0', 0xffe066), true);
  assert.deepEqual([lFar.color.r, lFar.color.g, lFar.color.b], [0xff, 0xe0, 0x66]);
  assert.equal(rig.removeLight('rune:q1'), true);
  assert.equal(lNear._destroyed, true);
  assert.equal(rig.getCount(), 1);

  rig.destroy();
  assert.equal(lFar._destroyed, true);
  assert.equal(layerDestroyed, true);
  assert.equal(rig.getCount(), 0);
});


