import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CHAPTERS } from '../src/data/chapters.js';
import { buildVillage, buildField } from '../src/data/maps.js';
import { buildOutdoorElevation, buildTierColliderRects } from '../src/textures/elevationTiers.js';
import { DEFERRED_ANIM_KEYS } from '../src/assets/animSheets.js';
import {
  attachForegroundParallax,
  applyActorOutline,
  setActorRimGlow,
} from '../src/display/phaser4Fx.js';
import { computeEdgePointer } from '../src/ui/RuneCompass.js';
import { weatherPresetForScene } from '../src/display/dioramaWeather.js';

const ROOT = process.cwd();

test('Step 5: Nova Village & outdoor fields build 2.5D multi-tier elevation with stairs, ledges & safe colliders', () => {
  const village = buildVillage(CHAPTERS[0]);
  const elev = buildOutdoorElevation(village);
  assert.ok(elev, 'Village should build 2.5D elevation');
  assert.equal(elev.maxTier, 2, 'Village should feature 3 levels (0, 1, 2)');
  assert.ok(elev.stairs.length >= 10, `Expected >= 10 stair segments, got ${elev.stairs.length}`);
  assert.ok(elev.southEdges.length >= 12, `Expected >= 12 cliff walls, got ${elev.southEdges.length}`);
  assert.ok(elev.ledges.length >= 4, `Expected >= 4 1-way jumpable ledges, got ${elev.ledges.length}`);

  const colliders = buildTierColliderRects(elev);
  assert.equal(colliders.length, elev.southEdges.filter((e) => !e.jumpable).length);

  // Sculpted cliff assets must be loaded at Boot for Village frame 1
  for (const k of ['sf_cliff_face', 'sf_cliff_corner_sw', 'sf_cliff_ledge_south', 'sf_cliff_stairs']) {
    assert.equal(DEFERRED_ANIM_KEYS.has(k), false, `${k} must stay in Boot for Village 2.5D tiers`);
  }

  // Outdoor fields also get multi-tier elevation
  const field3 = buildField(CHAPTERS[2]);
  const elev3 = buildOutdoorElevation(field3);
  assert.ok(elev3 && elev3.maxTier >= 2 && elev3.stairs.length >= 2);
});

test('Step 6: 9-tap circular Gaussian tilt-shift replaces 4-tap ghost bloom + 1.08x foreground parallax + circular lightmap', () => {
  const fxSrc = fs.readFileSync(path.join(ROOT, 'src/display/phaser4Fx.js'), 'utf8');
  assert.ok(fxSrc.includes('uniform float uFocusY;'), 'DIORAMA_GRADE_FRAG should accept dynamic uFocusY');
  assert.ok(!fxSrc.includes('uBloom.y * 1.6 + edgeDof * 3.8'), 'Old 4-tap diagonal ghost bloom must be removed');
  assert.ok(fxSrc.includes('FilterActorOutline'), 'WebGL actor ink outline shader must be defined');

  const lmSrc = fs.readFileSync(path.join(ROOT, 'src/display/dioramaLighting.js'), 'utf8');
  assert.ok(lmSrc.includes('ctx.arc(p.x, p.y, p.r'), 'DioramaLighting should draw circular glow pools');
  assert.ok(!lmSrc.includes('ctx.clip()'), 'DioramaLighting must not hard-clip torches into a dark rectangle box');

  // Calm sunny scenes have weather OFF by default (Rule 5)
  assert.equal(weatherPresetForScene({ key: 'Village' }), null);
  assert.equal(weatherPresetForScene({ key: 'SciField' }), null);
  assert.equal(weatherPresetForScene({ key: 'C4F' }), 'snow');
  assert.equal(weatherPresetForScene({ key: 'C5L' }), 'embers');

  // Foreground parallax scrolls at 1.08x and destroys cleanly
  const made = [];
  const scene = {
    textures: { exists: (k) => k === 'sf_tree_canopy' },
    add: {
      image(x, y, key) {
        const sp = {
          x, y, key, visible: true, active: true, scrollX: 1, scrollY: 1,
          setDisplaySize() { return this; },
          setTint() { return this; },
          setAlpha() { return this; },
          setScrollFactor(sx, sy) { this.scrollX = sx; this.scrollY = sy; return this; },
          setDepth() { return this; },
          setVisible(v) { this.visible = v; return this; },
          destroy() { this.active = false; },
        };
        made.push(sp);
        return sp;
      },
    },
  };
  const fg = attachForegroundParallax(scene, { key: 'Village', w: 35, h: 23, ambient: null });
  assert.ok(fg && fg.enabled && fg.scrollFactor === 1.08);
  assert.ok(made.length >= 4 && made.every((s) => s.scrollX === 1.08 && s.scrollY === 1.08));
  fg.setEnabled(false);
  assert.ok(made.every((s) => s.visible === false));
  fg.destroy();
  assert.ok(made.every((s) => s.active === false));
});

test('Step 7: Actor outline coexists safely with rim glow & bosses scale commandingly', () => {
  // Stub sprite with existing outline: disabling rim glow must NOT turn off sprite render filters!
  let renderFiltersOn = true;
  const fakeOutline = { active: true, setActive(v) { this.active = v; } };
  const fakeGlow = { active: true, setActive(v) { this.active = v; } };
  const sprite = {
    active: true,
    _p4Outline: fakeOutline,
    _p4RimGlow: fakeGlow,
    enableFilters() {},
    setRenderFilters(v) { renderFiltersOn = v; },
  };
  const fakeScene = { renderer: { type: 2 } };
  setActorRimGlow(fakeScene, sprite, { active: false });
  assert.equal(fakeGlow.active, false, 'Rim glow should deactivate cleanly');
  assert.equal(renderFiltersOn, true, 'Disabling rim glow must preserve active actor outline');
  assert.equal(applyActorOutline({ renderer: { type: 1 } }, sprite), null, 'Canvas renderer safely skips WebGL outline');

  // Verify upgraded commanding Boss scales
  const slimeBossSrc = fs.readFileSync(path.join(ROOT, 'src/entities/BossSlime.js'), 'utf8');
  const titanSrc = fs.readFileSync(path.join(ROOT, 'src/entities/BossTitan.js'), 'utf8');
  const casterSrc = fs.readFileSync(path.join(ROOT, 'src/entities/BossCaster.js'), 'utf8');
  const mossSrc = fs.readFileSync(path.join(ROOT, 'src/entities/BossMossGuardian.js'), 'utf8');
  const snakeSrc = fs.readFileSync(path.join(ROOT, 'src/entities/BossSnake.js'), 'utf8');
  assert.ok(slimeBossSrc.includes('this.baseScale = 2.48'));
  assert.ok(titanSrc.includes('this.baseScale = 2.55'));
  assert.ok(casterSrc.includes('this.baseScale = 2.42'));
  assert.ok(mossSrc.includes('this.baseScale = 2.44'));
  assert.ok(snakeSrc.includes('this.baseScale = 1.32'));
});

test('Step 8: Minimal HUD (A/B slots, top BossBar, DOM toast, Pause language pill, safe compass, Boss minimap auto-hide)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/main.css'), 'utf8');
  assert.ok(html.includes('id="hud-toast"'), 'index.html must include quiet #hud-toast line');
  assert.ok(html.includes('hud-eq-extra'), 'Extra toy slots should be hidden from gameplay HUD');
  assert.ok(html.includes('hud-tool-secondary'), 'Secondary HUD buttons should be hidden behind Pause/hotkeys');
  assert.ok(html.includes('width="100" height="72"'), 'Minimap canvas should be shrunk by ~35%');
  assert.ok(css.includes('top: 10px; bottom: auto; left: 50%'), 'BossBar should dock as a thin top-center strip');
  assert.ok(html.includes('class="pause-head-row"'), 'Language pill should live cleanly in Pause Menu header');
  assert.ok(css.includes('webgl-grade-active'), 'CSS lens blur must auto-disable when WebGL grade is active');

  const wsSrc = fs.readFileSync(path.join(ROOT, 'src/scenes/WorldScene.js'), 'utf8');
  assert.ok(wsSrc.includes('floatDamage() {}'), 'Rule 6: floating damage numbers must be removed');
  assert.ok(wsSrc.includes("getElementById('hud-toast')"), 'Rule 7: floatText must route to quiet DOM #hud-toast');
  const wsLines = wsSrc.split('\n').length;
  assert.ok(wsLines < 1280, `WorldScene.js must stay < 1,280 lines (got ${wsLines})`);

  const mmSrc = fs.readFileSync(path.join(ROOT, 'src/ui/Minimap.js'), 'utf8');
  assert.ok(mmSrc.includes('_isBossRoom()'), 'Minimap must auto-hide in Boss rooms');

  // RuneCompass keeps wide top/bottom safe margin so it never collides with HUD or BossBar
  const topPtr = computeEdgePointer({ x: 960, y: -500 }, { x: 0, y: 0, width: 1920, height: 1280 });
  assert.equal(topPtr.visible, true);
  assert.ok(topPtr.ny >= 0.16, `Expected top compass ny >= 0.16, got ${topPtr.ny}`);
});
