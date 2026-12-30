import test from 'node:test';
import assert from 'node:assert/strict';
import {
  projectWorldToScreenPct,
  computeIrisCoverRadiusPct,
  wipeTransition,
  transitionRunning,
} from '../src/ui/wipe.js';
import {
  getSceneParticlePool,
  destroySceneParticlePool,
  burstPooledSparks,
  spawnDarkMatterBurst,
} from '../src/display/softVfx.js';
import { inferSpeakerVoice, charCadenceDelayMs } from '../src/ui/DialogueBox.js';

test('projectWorldToScreenPct projects and clamps hero coordinates safely', () => {
  const view = { x: 100, y: 200, width: 1000, height: 500 };
  assert.deepEqual(projectWorldToScreenPct(600, 450, view), { x: 50, y: 50 });
  assert.deepEqual(projectWorldToScreenPct(350, 325, view), { x: 25, y: 25 });
  // Clamped to safe 12%..88% band near edges
  assert.deepEqual(projectWorldToScreenPct(50, 800, view), { x: 12, y: 88 });
  // Fallback when worldView is missing or invalid
  assert.deepEqual(projectWorldToScreenPct(300, 300, null), { x: 50, y: 50 });
  assert.deepEqual(projectWorldToScreenPct(300, 300, { x: 0, y: 0, width: 0, height: 0 }), { x: 50, y: 50 });
});

test('computeIrisCoverRadiusPct covers corners from off-center origins and preserves 78% at center', () => {
  assert.equal(computeIrisCoverRadiusPct(50, 50), 78);
  const edgeR = computeIrisCoverRadiusPct(12, 88);
  assert.ok(edgeR >= Math.hypot(88, 88));
});

test('wipeTransition honors custom close/open iris origins and resets cleanly to center idle state', async () => {
  const history = [];
  const el = {
    offsetWidth: 1,
    style: {
      _cp: '',
      set clipPath(v) { this._cp = v; history.push(v); },
      get clipPath() { return this._cp; },
    },
  };
  globalThis.document = { getElementById: () => el };

  const ok = wipeTransition(() => {}, {
    closeMs: 0,
    openMs: 0,
    originX: 25,
    originY: 30,
    getOpenOrigin: () => ({ x: 75, y: 70 }),
  });
  assert.equal(ok, true);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(transitionRunning(), false);
  assert.ok(history.some((cp) => cp.includes('at 25% 30%')));
  assert.ok(history.some((cp) => cp.includes('at 75% 70%')));
  assert.equal(el.style.clipPath, 'circle(0% at 50% 50%)');
});

test('softVfx pooled Phaser 4.3 ParticleEmitters reuse instances, move GravityWell, and destroy on shutdown', () => {
  const shutdownHandlers = [];
  const created = [];
  const scene = {
    def: { h: 24 },
    textures: { exists: (k) => k === 'vfx_star_sparks' || k === 'vfx_fire_burst' },
    events: { once: (ev, fn) => { if (ev === 'shutdown') shutdownHandlers.push(fn); } },
    add: {
      particles: (_x, _y, texKey, cfg) => {
        const exploded = [];
        let well = null;
        let destroyed = false;
        const em = {
          texKey,
          cfg,
          active: true,
          exploded,
          setDepth() { return this; },
          setParticleTint() { return this; },
          createGravityWell(spec) { well = { ...spec }; return well; },
          explode(count, x, y) { exploded.push({ count, x, y, well: well ? { ...well } : null }); },
          destroy() { destroyed = true; this.active = false; },
          get destroyed() { return destroyed; },
        };
        created.push(em);
        return em;
      },
    },
  };

  assert.equal(burstPooledSparks(scene, 100, 200, { count: 6 }), true);
  assert.equal(burstPooledSparks(scene, 140, 220, { count: 4 }), true);
  // Pooled: only 1 sparks emitter created for 2 bursts!
  assert.equal(created.length, 1);
  assert.equal(created[0].exploded.length, 2);
  assert.equal(created[0].cfg.emitting, false);

  assert.equal(spawnDarkMatterBurst(scene, 500, 600, 14), true);
  assert.equal(spawnDarkMatterBurst(scene, 720, 410, 12), true);
  assert.equal(created.length, 2);
  assert.deepEqual(created[1].exploded[1].well && { x: created[1].exploded[1].well.x, y: created[1].exploded[1].well.y }, { x: 720, y: 410 });
  assert.ok(getSceneParticlePool(scene));

  // Shutdown destroys all pooled emitters cleanly
  assert.equal(shutdownHandlers.length, 1);
  shutdownHandlers[0]();
  assert.equal(created[0].destroyed, true);
  assert.equal(created[1].destroyed, true);
  destroySceneParticlePool(scene);
});

test('DialogueBox infers speaker voices and applies natural punctuation cadence pauses', () => {
  assert.equal(inferSpeakerVoice('长老 · 帕伊'), 'elder');
  assert.equal(inferSpeakerVoice('Astral Scholar'), 'elder');
  assert.equal(inferSpeakerVoice('巨蟒毕森'), 'boss');
  assert.equal(inferSpeakerVoice('NFW Dark Matter Dragon'), 'boss');
  assert.equal(inferSpeakerVoice('封印石门'), 'tablet');
  assert.equal(inferSpeakerVoice('🎯 Village Training Post'), 'tablet');
  assert.equal(inferSpeakerVoice('铁匠大叔'), 'blacksmith');
  assert.equal(inferSpeakerVoice('村民阿星'), 'villager');
  assert.equal(inferSpeakerVoice('Unknown'), 'default');

  const normal = charCadenceDelayMs([{ key: false, s: '星' }]);
  const comma = charCadenceDelayMs([{ key: false, s: '，' }]);
  const period = charCadenceDelayMs([{ key: false, s: '。' }]);
  const excl = charCadenceDelayMs([{ key: false, s: '!' }]);
  assert.ok(normal < comma && comma < period && period === excl);
});
