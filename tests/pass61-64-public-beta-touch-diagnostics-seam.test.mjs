import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  PYQUEST_VERSION,
  createFpsComfortMonitor,
  captureRuntimeError,
  buildDiagnosticReport,
  buildGithubIssueUrl,
} from '../src/core/betaDiagnostics.js';
import {
  PYODIDE_CDN_URLS,
  resolvePyodideMirrors,
} from '../src/core/pyodideRunner.js';
import {
  computeVirtualStickVector,
  shouldShowTouchControls,
  createTouchInputController,
} from '../src/core/touchControls.js';
import { isTestSeamAllowed, buildSeam } from '../src/core/seam.js';

const ROOT = resolve('.');

// ---------- Pass 61 (M81): Network Resilience, Pyodide Mirrors & FPS Comfort ----------
test('Pass 61: index.html loads external web fonts non-blocking via media="print" + onload', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const fontLinks = [...html.matchAll(/<link\b[^>]*href="https:\/\/(?:fonts\.googleapis\.com|cdn\.jsdelivr\.net)[^"]*"[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => !tag.includes('rel="preconnect"'));
  assert.ok(fontLinks.length >= 4, `Expected >= 4 external font links, got ${fontLinks.length}`);
  const headWithoutNoscript = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
  const activeFontLinks = [...headWithoutNoscript.matchAll(/<link\b[^>]*href="https:\/\/(?:fonts\.googleapis\.com|cdn\.jsdelivr\.net)[^"]*"[^>]*>/g)]
    .map((m) => m[0]);
  assert.equal(activeFontLinks.length, 4, 'Expected exactly 4 async font stylesheets outside <noscript>');
  for (const tag of activeFontLinks) {
    assert.ok(tag.includes('media="print"'), `Font stylesheet must be non-blocking: ${tag}`);
    assert.ok(tag.includes("onload=\"this.media='all'\""), `Font stylesheet missing onload media swap: ${tag}`);
  }
});

test('Pass 61: Pyodide runner exposes ordered CDN mirror failover list', () => {
  assert.ok(Array.isArray(PYODIDE_CDN_URLS) && PYODIDE_CDN_URLS.length >= 3);
  assert.ok(PYODIDE_CDN_URLS[0].includes('npmmirror.com'), 'China-accessible npmmirror should lead the mirror list');
  assert.ok(PYODIDE_CDN_URLS.some((u) => u.includes('cdn.jsdelivr.net')));
  assert.ok(PYODIDE_CDN_URLS.some((u) => u.includes('fastly.jsdelivr.net')));

  const custom = resolvePyodideMirrors('https://mirror.example/pyodide.js');
  assert.equal(custom[0], 'https://mirror.example/pyodide.js');
  assert.equal(custom[1], PYODIDE_CDN_URLS[0]);
  assert.equal(custom[2], PYODIDE_CDN_URLS[1]);

  const dedup = resolvePyodideMirrors(PYODIDE_CDN_URLS[0]);
  assert.deepEqual(dedup, [...PYODIDE_CDN_URLS]);
});

test('Pass 61: createFpsComfortMonitor prompts once after sustained low FPS with FX enabled', () => {
  const mon = createFpsComfortMonitor({ thresholdFps: 28, windowSamples: 5, minSampleSpanMs: 4000 });
  // High FPS does not prompt
  assert.equal(mon.pushSample(60, 1000, true).shouldPrompt, false);
  // FX disabled never prompts
  for (let i = 0; i < 6; i++) {
    assert.equal(mon.pushSample(18, 2000 + i * 1000, false).shouldPrompt, false);
  }
  // Sustained low FPS over 4s+ prompts exactly once
  let triggered = 0;
  for (let i = 0; i < 8; i++) {
    const res = mon.pushSample(22, 10000 + i * 1000, true);
    if (res.shouldPrompt) triggered++;
  }
  assert.equal(triggered, 1, 'FPS comfort monitor should trigger at most once per session');
  assert.equal(mon.isPrompted(), true);
});

test('Pass 61: captureRuntimeError sanitizes local paths and bounds buffer length', () => {
  const buf = [];
  for (let i = 0; i < 12; i++) {
    captureRuntimeError(buf, { kind: 'error', message: `Boom at /Users/alice/secret.js #${i}` }, 8);
  }
  assert.equal(buf.length, 8);
  assert.ok(!buf[buf.length - 1].message.includes('alice'), 'Local username must be redacted');
  assert.ok(buf[buf.length - 1].message.includes('/[user]'));
});

// ---------- Pass 62 (M82): Pure Touch Virtual Gamepad ----------
test('Pass 62: computeVirtualStickVector applies radial deadzone and maxRadius clamping', () => {
  const dead = computeVirtualStickVector(100, 100, 104, 103, { maxRadius: 50, deadzone: 0.2 });
  assert.equal(dead.active, false);
  assert.equal(dead.moveX, 0);
  assert.equal(dead.moveY, 0);

  const diag = computeVirtualStickVector(100, 100, 220, 220, { maxRadius: 50, deadzone: 0.2 });
  assert.equal(diag.active, true);
  assert.ok(Math.abs(Math.hypot(diag.clampedDx, diag.clampedDy) - 50) < 1e-6);
  assert.ok(Math.abs(Math.hypot(diag.moveX, diag.moveY) - 1) < 1e-6);
  assert.ok(diag.moveX > 0.65 && diag.moveY > 0.65);
});

test('Pass 62: createTouchInputController supports simultaneous stick + held Spin/Pegasus + rising-edge taps + resetAll', () => {
  const ctrl = createTouchInputController({ maxRadius: 50, deadzone: 0.15 });
  assert.equal(ctrl.touchDetected, false);
  ctrl.startStick('t:1', 100, 100);
  ctrl.moveStick('t:1', 150, 100);
  ctrl.pressButton('attack', 't:2');
  ctrl.pressButton('dash', 't:3');
  ctrl.pressButton('interact', 't:4');
  ctrl.releaseButton('interact', 't:4'); // sub-frame tap still latched!

  const frame1 = ctrl.poll();
  assert.equal(frame1.active, true);
  assert.ok(frame1.moveX > 0.95 && Math.abs(frame1.moveY) < 1e-6);
  assert.equal(frame1.held.attack, true);
  assert.equal(frame1.held.dash, true);
  assert.equal(frame1.justPressed.attack, true);
  assert.equal(frame1.justPressed.dash, true);
  assert.equal(frame1.justPressed.interact, true);

  const frame2 = ctrl.poll();
  assert.equal(frame2.held.attack, true);
  assert.equal(frame2.justPressed.attack, false, 'justPressed must be edge-triggered');
  assert.equal(frame2.justPressed.interact, false);

  ctrl.resetAll();
  const frame3 = ctrl.poll();
  assert.equal(frame3.moveX, 0);
  assert.equal(frame3.held.attack, false);
  assert.equal(frame3.held.dash, false);
});

test('Pass 62: shouldShowTouchControls strictly hides on desktop and whenever any modal is open', () => {
  assert.equal(shouldShowTouchControls({ touchDetected: false, hasActiveWorld: true, modalOpen: false }), false);
  assert.equal(shouldShowTouchControls({ touchDetected: true, hasActiveWorld: false, modalOpen: false }), false);
  assert.equal(shouldShowTouchControls({ touchDetected: true, hasActiveWorld: true, modalOpen: true }), false);
  assert.equal(shouldShowTouchControls({ touchDetected: true, hasActiveWorld: true, modalOpen: false }), true);
});

// ---------- Pass 63 (M83): v0.9.0-beta Identity & Zero-Backend Diagnostics ----------
test('Pass 63: package.json version matches PYQUEST_VERSION and UI feedback selectors exist', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, PYQUEST_VERSION);
  assert.match(PYQUEST_VERSION, /^\d+\.\d+\.\d+/);

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const id of ['btn-beta-notes', 'pause-feedback-btn', 'quiz-flag-btn', 'webgl-lost-banner', 'fps-comfort-toast', 'touch-controls']) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing id="${id}"`);
  }
  const i18nSrc = readFileSync(join(ROOT, 'src/core/i18n.js'), 'utf8');
  assert.ok(i18nSrc.includes("'pause-feedback-btn'"), 'i18n.js missing pause-feedback-btn EN translation');
});

test('Pass 63: buildDiagnosticReport includes qid with zero PII and buildGithubIssueUrl stays < 1800 chars', () => {
  const rep = buildDiagnosticReport({
    lang: 'en',
    sceneKey: 'C4F',
    chapterId: 4,
    activeQuizId: 'c4_fits_header',
    quizMode: 'quiz',
    completionPct: 47,
    recentErrors: [{ kind: 'error', message: 'Test warning' }],
  });
  assert.equal(rep.payload.version, PYQUEST_VERSION);
  assert.equal(rep.payload.activeQuizId, 'c4_fits_header');
  assert.ok(rep.markdown.includes('c4_fits_header'));
  assert.ok(rep.summaryLine.includes('Q#c4_fits_header'));

  const url = buildGithubIssueUrl(rep);
  assert.ok(url.startsWith('https://github.com/linan7788626/pyquest/issues/new?'));
  assert.ok(url.length < 1800, `Issue URL too long: ${url.length}`);
  assert.ok(url.includes('c4_fits_header'));
});

// ---------- Pass 64 (M84): Option 1 Cheat-Seam Gating, Share Card, Manifest & Budgets ----------
test('Pass 64: isTestSeamAllowed and buildSeam enforce Option 1 policy across hosts', () => {
  assert.equal(isTestSeamAllowed({ hostname: 'localhost', search: '' }), true);
  assert.equal(isTestSeamAllowed({ hostname: '127.0.0.1', search: '' }), true);
  assert.equal(isTestSeamAllowed({ hostname: '[::1]', search: '' }), true);
  assert.equal(isTestSeamAllowed({ hostname: 'linan7788626.github.io', search: '' }), false);
  assert.equal(isTestSeamAllowed({ hostname: 'linan7788626.github.io', search: '?v=m84' }), false);
  assert.equal(isTestSeamAllowed({ hostname: 'linan7788626.github.io', search: '?test=1&v=m84' }), true);

  let invulSet = false;
  const mockPlayer = {
    invulUntil: 0,
    setPosition() { invulSet = true; },
    body: { reset() {} },
  };
  const mockScene = {
    player: mockPlayer,
    scene: { isActive: () => true, isPaused: () => false, start() {} },
  };
  const mockGame = { scene: { getScene: () => mockScene } };

  const publicSeam = buildSeam(mockGame, ['Village'], '4.3.0', {
    location: { hostname: 'linan7788626.github.io', search: '?v=m84' },
  });
  assert.equal(publicSeam.testMode, false);
  assert.equal(publicSeam.phaserVersion, '4.3.0');
  assert.equal(typeof publicSeam.state().current, 'number');
  assert.deepEqual(publicSeam.godmode(), { blocked: true });
  assert.deepEqual(publicSeam.teleport(100, 100), { blocked: true });
  assert.deepEqual(publicSeam.gotoChapter(5), { blocked: true });
  assert.deepEqual(publicSeam.setShards(1, 99), { blocked: true });
  assert.deepEqual(publicSeam.slayBoss('Dungeon'), { blocked: true });
  assert.equal(mockPlayer.invulUntil, 0, 'Public seam must never mutate player invulUntil');
  assert.equal(invulSet, false, 'Public seam must never teleport player');

  const testParamSeam = buildSeam(mockGame, ['Village'], '4.3.0', {
    location: { hostname: 'linan7788626.github.io', search: '?test=1' },
  });
  assert.equal(testParamSeam.testMode, true);
  testParamSeam.godmode();
  assert.equal(mockPlayer.invulUntil, 1e12, '?test=1 seam must unlock godmode');
});

test('Pass 64: public/og-banner.png (1200x630), public/manifest.json, OpenGraph tags & strict budgets hold', () => {
  const ogPath = join(ROOT, 'public/og-banner.png');
  assert.ok(existsSync(ogPath), 'public/og-banner.png must exist');
  const buf = readFileSync(ogPath);
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'og-banner.png must be a valid PNG');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.equal(width, 1200);
  assert.equal(height, 630);
  assert.ok(buf.length < 400 * 1024, `og-banner.png should stay lightweight (<400 KB), got ${buf.length}`);

  const manifest = JSON.parse(readFileSync(join(ROOT, 'public/manifest.json'), 'utf8'));
  assert.equal(manifest.short_name, 'PyQuest');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('property="og:image" content="https://linan7788626.github.io/pyquest/og-banner.png"'));
  assert.ok(html.includes('rel="manifest" href="./manifest.json"'));

  // Budget checks: public/anim/ < 12.00 MB & WorldScene.js < 1,280 lines
  const animDir = join(ROOT, 'public/anim');
  let animBytes = 0;
  for (const f of readdirSync(animDir)) animBytes += statSync(join(animDir, f)).size;
  assert.ok(animBytes < 12 * 1024 * 1024, `public/anim/ exceeded 12 MB budget: ${animBytes}`);

  const wsLines = readFileSync(join(ROOT, 'src/scenes/WorldScene.js'), 'utf8').split('\n').length;
  assert.ok(wsLines < 1280, `WorldScene.js exceeded 1,280 line budget: ${wsLines}`);
});
