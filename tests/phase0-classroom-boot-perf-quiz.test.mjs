import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  shuffleQuestionOptions,
  applyOptionOrder,
  rerollQuestion,
  pickQuestion,
} from '../src/core/quiz.js';
import { G, resetState } from '../src/core/state.js';
import { QUESTIONS, POOLS, SLOT_POOL } from '../src/data/quizBank.js';
import { loadTSAssets } from '../src/assets/ts.js';
import { loadTerrainAssets } from '../src/textures/nliGroundProfiles.js';
import { loadVfxAssets } from '../src/assets/vfx.js';
import { loadBootAnimSheets, loadDeferredAnimSheets, DEFERRED_ANIM_KEYS } from '../src/assets/animSheets.js';
import {
  PERF_TIERS,
  loadPerfTierPref,
  savePerfTierPref,
  resolvePerfSettings,
  createBootPerfDetector,
} from '../src/core/performanceTier.js';
import { resolveSceneCameraZoom } from '../src/display/phaser4Fx.js';
import { PYODIDE_CDN_URLS } from '../src/core/pyodideRunner.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMemoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

describe('Phase 0.1 — Quiz option shuffling & re-roll on wrong answer', () => {
  it('shuffles options across varied positions while preserving exact correct answer mapping', () => {
    const q = { id: 'sample', options: ['Right', 'Wrong B', 'Wrong C', 'Wrong D'], answer: 0 };
    const seenAnswerIndices = new Set();
    for (let seed = 0; seed < 40; seed++) {
      let s = (seed + 1) * 9301;
      const rng = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      const res = shuffleQuestionOptions(q, rng);
      assert.equal(res.options.length, 4);
      assert.equal(res.options[res.answer], 'Right');
      seenAnswerIndices.add(res.answer);

      // Applying the exact same permutation to a translated version maps answer identically
      const enQ = { id: 'sample', options: ['Right-EN', 'Wrong B-EN', 'Wrong C-EN', 'Wrong D-EN'], answer: 0 };
      const mapped = applyOptionOrder(enQ, res.order);
      assert.equal(mapped.answer, res.answer);
      assert.equal(mapped.options[mapped.answer], 'Right-EN');
    }
    assert.ok(seenAnswerIndices.size >= 3, `Expected shuffled answers to spread across positions, got ${[...seenAnswerIndices]}`);
  });

  it('rerollQuestion switches to a different same-pool question after a miss and updates G.runeRolls', () => {
    resetState();
    const slotId = 'v1';
    const first = pickQuestion(slotId);
    const pool = POOLS[SLOT_POOL[slotId]];
    assert.ok(pool.length >= 2);
    const next = rerollQuestion(slotId, first.id, () => 0.1);
    assert.ok(next && next.id);
    assert.ok(pool.includes(next.id), 'Rerolled question must stay in same difficulty pool');
    assert.notEqual(next.id, first.id, 'Rerolled question must differ from missed question');
    assert.equal(G.runeRolls[slotId], next.id);
  });

  it('eliminated extreme >=3.0x distractor length skew on the top 15 audited questions', () => {
    const balanced = ['sp1', 'sp3', 'sg10', 'sg4', 'dm10', 'dm15', 'dm3', 'dm5', 'st10', 'st21', 'vc2', 'vc4', 'pj1', 'pj5', 'pj9'];
    for (const id of balanced) {
      const q = QUESTIONS[id];
      const lens = q.options.map((o) => String(o).length);
      const ansLen = lens[q.answer];
      const otherMax = Math.max(...lens.filter((_, i) => i !== q.answer));
      const ratio = ansLen / Math.max(1, otherMax);
      assert.ok(ratio < 1.6, `${id} answer length ratio still skewed (${ratio.toFixed(2)}x)`);
    }
  });
});

describe('Phase 0.2 & 0.3 — Lighter lazy boot (< 8 MB), image cap (<= 500 KB) & Service Worker', () => {
  it('keeps initial Boot image payload strictly under 8 MB and defers Ch. 2–11 assets', () => {
    const bootUrls = [];
    const mockBoot = {
      load: {
        spritesheet: (_k, u) => bootUrls.push(u),
        image: (_k, u) => bootUrls.push(u),
        json: (_k, u) => bootUrls.push(u),
      },
    };
    loadTSAssets(mockBoot);
    loadTerrainAssets(mockBoot);
    loadVfxAssets(mockBoot);
    loadBootAnimSheets(mockBoot);

    let bootBytes = 0;
    for (const url of bootUrls) {
      const p = path.join(ROOT, 'public', url.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(p), `Missing boot asset on disk: ${p}`);
      bootBytes += fs.statSync(p).size;
    }
    const bootMb = bootBytes / (1024 * 1024);
    assert.ok(bootMb < 8.0, `Boot payload exceeded 8 MB budget: ${bootMb.toFixed(2)} MB`);

    const deferredUrls = [];
    const mockLazy = {
      textures: { exists: () => false },
      load: {
        spritesheet: (_k, u) => deferredUrls.push(u),
        image: (_k, u) => deferredUrls.push(u),
      },
    };
    const queued = loadDeferredAnimSheets(mockLazy);
    assert.equal(queued, DEFERRED_ANIM_KEYS.size);
    assert.ok(queued >= 100, `Expected substantial deferred Ch. 2–11 asset pool, got ${queued}`);
  });

  it('enforces <= 500 KB max single shipped image across public/{anim,nli-preview,vfx}', () => {
    const dirs = ['public/anim', 'public/nli-preview', 'public/vfx'];
    const walk = (dir) => {
      const out = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (/\.(?:png|webp|jpe?g)$/i.test(entry.name)) out.push(full);
      }
      return out;
    };
    for (const rel of dirs) {
      for (const file of walk(path.join(ROOT, rel))) {
        const kb = fs.statSync(file).size / 1024;
        assert.ok(kb <= 500, `Shipped image exceeds 500 KB budget: ${path.relative(ROOT, file)} (${kb.toFixed(1)} KB)`);
      }
    }
  });

  it('ships offline Service Worker (public/sw.js) and China-first Pyodide mirrors', () => {
    const swPath = path.join(ROOT, 'public/sw.js');
    assert.ok(fs.existsSync(swPath), 'Missing public/sw.js');
    const swSrc = fs.readFileSync(swPath, 'utf8');
    assert.match(swSrc, /caches\.open/);
    assert.ok(PYODIDE_CDN_URLS[0].includes('npmmirror.com'));
  });
});

describe('Phase 0.5 & Phase 1 Step 3–4 — Performance Tier, Art Guide & 2.5D Camera Reframe', () => {
  it('auto-detects low-FPS laptops in 3 seconds and resolves low/high performance knobs', () => {
    const store = makeMemoryStorage();
    assert.equal(loadPerfTierPref(store), 'auto');
    savePerfTierPref('low', store);
    assert.equal(loadPerfTierPref(store), 'low');
    assert.equal(PERF_TIERS.length, 3);

    const lowCfg = resolvePerfSettings('low');
    assert.equal(lowCfg.lowPower, true);
    assert.equal(lowCfg.resolutionScale, 0.5);
    assert.equal(lowCfg.enablePointLights, false);
    assert.equal(lowCfg.enableFilters, false);
    assert.equal(lowCfg.enableWeather, false);
    assert.equal(lowCfg.fpsLimit, 30);

    const highCfg = resolvePerfSettings('high');
    assert.equal(highCfg.lowPower, false);
    assert.equal(highCfg.fpsLimit, 0);

    const det = createBootPerfDetector({ sampleWindowMs: 3000, lowFpsThreshold: 32, minSamples: 10 });
    let last = null;
    for (let i = 0; i < 60; i++) {
      last = det.pushFrame(50, i * 60); // 20 FPS
    }
    assert.equal(last.settled, true);
    assert.equal(last.recommendedLow, true);
  });

  it('ships docs/art-direction.md and frames outdoor camera at 1.05x (dungeons 0.92x, cottages 1.0x)', () => {
    const guide = fs.readFileSync(path.join(ROOT, 'docs/art-direction.md'), 'utf8');
    assert.match(guide, /The Nine Core Rules/);
    assert.match(guide, /Option A/);
    assert.equal(resolveSceneCameraZoom({ isCottageInterior: false, isLair: false, isBossRush: false }), 1.05);
    assert.equal(resolveSceneCameraZoom({ isLair: true }), 0.92);
    assert.equal(resolveSceneCameraZoom({ isBossRush: true }), 0.92);
    assert.equal(resolveSceneCameraZoom({ isCottageInterior: true }), 1.0);
  });
});
