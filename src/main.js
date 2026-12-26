// ============================================================
// PyQuest · Python 冒险记 —— 游戏入口
// P4A@UCAS 11 周课程映射到 7 章主线（data/chapters.js 注册表驱动）
// ============================================================
import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import BossRushScene from './scenes/BossRushScene.js';
import MasterTrialScene from './scenes/MasterTrialScene.js';
import { makeFieldScene, makeLairScene } from './scenes/ChapterScene.js';
import { makeCottageScene } from './scenes/CottageScene.js';
import { CHAPTERS } from './data/chapters.js';
import { VILLAGE_COTTAGES } from './data/cottageInteriors.js';
import { initAutosave, saveGame } from './core/save.js';
import { applyTextScale } from './core/controls.js';
import { initTouchControls } from './ui/TouchControls.js';
import { captureRuntimeError, createFpsComfortMonitor } from './core/betaDiagnostics.js';
import { loadDioramaFxEnabled, saveDioramaFxEnabled } from './core/dungeonPuzzles.js';
import {
  createBootPerfDetector,
  loadPerfTierPref,
  savePerfTierPref,
  resolvePerfSettings,
} from './core/performanceTier.js';
import { t } from './core/i18n.js';

const GAME_W = 1920;
const GAME_H = 1280;

// 每章注册 野外(field) + 巢穴(lair) 两个场景
const scenes = [BootScene];
const sceneKeys = [];
for (const ch of CHAPTERS) {
  scenes.push(makeFieldScene(ch));
  scenes.push(makeLairScene(ch));
  sceneKeys.push(ch.fieldKey, ch.lairKey);
}
scenes.push(BossRushScene, MasterTrialScene);
sceneKeys.push('BossRush', 'MasterTrial');
for (const cottageDef of Object.values(VILLAGE_COTTAGES)) {
  scenes.push(makeCottageScene(cottageDef));
  sceneKeys.push(cottageDef.key);
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  // NLI 风格卡：平滑软绘，使用线性采样；场景镜头/缩放与玩法保持原值。
  pixelArt: false,
  antialias: true,
  roundPixels: false,
  backgroundColor: '#2c2438',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: scenes,
};

// eslint-disable-next-line no-new
const game = new Phaser.Game(config);

// ---------- 自动存档（HUD 更新 / 关页时写入 localStorage） ----------
initAutosave();
applyTextScale();

// ---------- 测试接缝（window.__PYQUEST__）：只读查询 + 语义化作弊指令 ----------
// 面向 E2E 脚本的稳定入口（见 src/core/seam.js）；正常游戏路径不经过它
import { buildSeam } from './core/seam.js';
window.__PYQUEST__ = buildSeam(game, sceneKeys, Phaser.VERSION);

// ---------- 舞台自适应（保持 3:2，让 DOM UI 与画布重合） ----------
// #12 移动端断裂修复：DOM UI 的字号 / 间距是绝对像素，stage 被压到手机上的
// 374×249 时浮层必然溢出截断（design-m1/m3/m4）。结构性修法：
// #ui-scale 固定按 960×640 设计尺寸布局（= canvas 1920×1280 内部尺寸的一半），
// 由这里以「stage 宽 / 960」的系数统一 transform: scale——与画布同系数、
// 同原点（stage 左上角），所有浮层 / 字号 / 间距随画布等比缩放且与画面像素对齐。
// #ui 本身保持不缩放（恒等于 stage 矩形）：碎片飞行等用 getBoundingClientRect
// 计算视觉坐标的 JS 特效挂在 #ui 上，视觉像素即布局像素，不受缩放影响。
// 竖屏（innerHeight > innerWidth）时再把设计画布向上下扩展铺满整块视口：
// 全屏浮层（quiz / 地图 / 标题 / 胜利）得以占满屏幕；HUD / 提示 / 对话通过
// --cam-pad（画布区域外的设计边距）仍锚定画布边缘（.portrait 断点见 index.html）。
const stage = document.getElementById('stage');
const uiScaleEl = document.getElementById('ui-scale');
const UI_W = 960;
const UI_H = 640;
function fitStage() {
  const vw = Math.max(320, window.innerWidth || 1280);
  const vh = Math.max(240, window.innerHeight || 800);
  const portrait = vh > vw;
  document.body.classList.toggle('portrait', portrait);
  if (portrait) {
    const s = Math.min(vw / GAME_W, vh / GAME_H);
    const w = Math.round(GAME_W * s);
    const h = Math.round(GAME_H * s);
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    const k = w / UI_W;
    document.documentElement.style.setProperty('--quiz-height', `${Math.max(100, (vh - 32) / k)}px`);
    const bar = Math.max(0, (vh - h) / 2);
    const pad = bar / k;
    uiScaleEl.style.width = `${UI_W}px`;
    uiScaleEl.style.top = `${-bar}px`;
    uiScaleEl.style.height = `${UI_H + pad * 2}px`;
    document.documentElement.style.setProperty('--cam-pad', `${pad}px`);
    uiScaleEl.style.transform = `scale(${k})`;
    if (game.scale) {
      if (game.scale.width !== GAME_W || game.scale.height !== GAME_H) {
        game.scale.setGameSize(GAME_W, GAME_H);
      }
      game.scale.getParentBounds();
      if (game.scale.canvas) game.scale.refresh();
    }
    return;
  }

  // Landscape full-bleed framing (zero dark side pillarboxes on 16:10 / 16:9 / ultrawide laptops!)
  const aspect = Math.min(2.35, Math.max(GAME_W / GAME_H, vw / vh));
  const gameW = Math.round(GAME_H * aspect);
  const uiW = Math.round(UI_H * aspect);
  const s = Math.min(vw / gameW, vh / GAME_H);
  const w = Math.round(gameW * s);
  const h = Math.round(GAME_H * s);
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  const k = h / UI_H;
  document.documentElement.style.setProperty('--quiz-height', `${Math.max(100, (vh - 32) / k)}px`);
  uiScaleEl.style.width = `${uiW}px`;
  uiScaleEl.style.top = '0px';
  uiScaleEl.style.height = `${UI_H}px`;
  document.documentElement.style.setProperty('--cam-pad', '0px');
  uiScaleEl.style.transform = `scale(${k})`;
  if (game.scale) {
    if (game.scale.width !== gameW || game.scale.height !== GAME_H) {
      game.scale.setGameSize(gameW, GAME_H);
    }
    game.scale.getParentBounds();
    if (game.scale.canvas) game.scale.refresh();
  }
}
window.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', fitStage);
fitStage();

document.addEventListener('pyquest:save-error', () => {
  let notice = document.getElementById('save-error');
  if (!notice) { notice = document.createElement('div'); notice.id = 'save-error'; notice.setAttribute('role', 'status'); notice.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:9999;background:#fff0cf;color:#653711;padding:8px;border-radius:6px'; document.body.append(notice); }
  notice.textContent = '当前进度未能保存，请检查浏览器存储空间或隐私设置。';
});

// ---------- Pass 61–62: 运行时诊断环缓、WebGL 恢复、低帧率提示与触控手柄 ----------
const diagErrors = [];
window.__PYQUEST_DIAG_ERRORS__ = diagErrors;
window.addEventListener('error', (ev) => {
  captureRuntimeError(diagErrors, { kind: 'error', message: ev?.message || 'Runtime error' });
});
window.addEventListener('unhandledrejection', (ev) => {
  captureRuntimeError(diagErrors, { kind: 'rejection', reason: ev?.reason });
});

initTouchControls();

function bindWebglContextRecovery(canvas) {
  if (!canvas || canvas.__pyquestWebglBound) return;
  canvas.__pyquestWebglBound = true;
  const banner = document.getElementById('webgl-lost-banner');
  const msgEl = document.getElementById('webgl-lost-msg');
  const reloadBtn = document.getElementById('webgl-lost-reload');
  if (reloadBtn && !reloadBtn.__bound) {
    reloadBtn.__bound = true;
    reloadBtn.addEventListener('click', () => location.reload());
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    try { saveGame(); } catch { /* ignore */ }
    captureRuntimeError(diagErrors, { kind: 'webgl', message: 'webglcontextlost' });
    if (msgEl) {
      msgEl.textContent = t(
        '显卡渲染上下文暂时中断，冒险进度已自动保存。点击下方即可安全恢复画面。',
        'Graphics context was interrupted. Your progress is auto-saved — reload below to continue safely.',
      );
    }
    if (reloadBtn) reloadBtn.textContent = t('🔄 重新载入画面', '🔄 Reload Graphics');
    banner?.classList.add('show');
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    banner?.classList.remove('show');
  }, false);
}

if (game.canvas) bindWebglContextRecovery(game.canvas);
game.events?.once?.('ready', () => bindWebglContextRecovery(game.canvas));

const fpsMonitor = createFpsComfortMonitor({ thresholdFps: 28, windowSamples: 6, minSampleSpanMs: 4500 });
const bootPerfDetector = createBootPerfDetector({ sampleWindowMs: 3000, lowFpsThreshold: 32, minSamples: 18 });
window.__PYQUEST_AUTO_LOW_PERF__ = false;

// Phase 0.3: Base-path-safe Service Worker precache for instant week 2+ campus loads
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

// Phase 0.5: Apply saved Low-Power canvas resolution scale cleanly & run 3s boot auto-detector
function applyCanvasPerfScale(lowPower) {
  const c = game.canvas;
  if (!c) return;
  const targetW = lowPower ? Math.round(GAME_W * 0.5) : GAME_W;
  const targetH = lowPower ? Math.round(GAME_H * 0.5) : GAME_H;
  if (game.scale && (game.scale.width !== targetW || game.scale.height !== targetH)) {
    // Keep logical camera/world coordinates at 1920x1280; scale internal WebGL drawing buffer cleanly via CSS/renderer
    c.style.imageRendering = lowPower ? 'auto' : '';
  }
}
window.__PYQUEST_APPLY_PERF_TIER__ = (tier = loadPerfTierPref()) => {
  const perf = resolvePerfSettings(tier, { autoDetectedLow: !!window.__PYQUEST_AUTO_LOW_PERF__ });
  applyCanvasPerfScale(perf.lowPower);
  window.__PYQUEST__?.active?.()?.applyPerformanceTier?.(tier, { autoDetectedLow: !!window.__PYQUEST_AUTO_LOW_PERF__ });
  return perf;
};

game.events?.on?.('step', (_time, delta) => {
  if (bootPerfDetector.isSettled() || document.hidden) return;
  const activeScene = window.__PYQUEST__?.active?.();
  if (!activeScene?.scene?.isActive?.() || activeScene.scene.isPaused() || activeScene.settling) return;
  const res = bootPerfDetector.pushFrame(delta, performance.now());
  if (res.settled && res.recommendedLow && loadPerfTierPref() === 'auto') {
    window.__PYQUEST_AUTO_LOW_PERF__ = true;
    window.__PYQUEST_APPLY_PERF_TIER__('auto');
  }
});

const fpsToastEl = document.getElementById('fps-comfort-toast');
const fpsTextEl = document.getElementById('fps-comfort-text');
const fpsDisableBtn = document.getElementById('fps-comfort-disable');
const fpsDismissBtn = document.getElementById('fps-comfort-dismiss');
if (fpsDisableBtn) {
  fpsDisableBtn.addEventListener('click', () => {
    savePerfTierPref('low');
    saveDioramaFxEnabled(false);
    window.__PYQUEST_APPLY_PERF_TIER__('low');
    fpsMonitor.dismiss();
    fpsToastEl?.classList.remove('show');
  });
}
if (fpsDismissBtn) {
  fpsDismissBtn.addEventListener('click', () => {
    fpsMonitor.dismiss();
    fpsToastEl?.classList.remove('show');
  });
}
setInterval(() => {
  if (document.hidden || fpsMonitor.isPrompted()) return;
  const activeScene = window.__PYQUEST__?.active?.();
  if (!activeScene?.scene?.isActive?.() || activeScene.scene.isPaused() || activeScene.settling) return;
  const fxOn = loadDioramaFxEnabled();
  const fps = game.loop?.actualFps || 0;
  const res = fpsMonitor.pushSample(fps, performance.now(), fxOn);
  if (res.shouldPrompt && fpsToastEl) {
    if (fpsTextEl) {
      fpsTextEl.textContent = t(
        `检测到当前帧率偏低（约 ${res.avgFps} FPS），可关闭微缩景深特效提升流畅度。`,
        `Low FPS detected (~${res.avgFps} FPS). Disable Diorama FX for smoother play?`,
      );
    }
    if (fpsDisableBtn) fpsDisableBtn.textContent = t('✨ 关闭景深提速', '✨ Turn Off FX');
    fpsToastEl.classList.add('show');
  }
}, 1000);
