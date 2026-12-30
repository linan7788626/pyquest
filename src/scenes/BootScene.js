// ============================================================
// BootScene：本地NLI新素材；缺图明确停止，不回退旧装饰美术。
// ============================================================
import Phaser from 'phaser';
import { generateAllTextures, createAnimations } from '../textures/pixelArt.js';
import { loadTSAssets, createTSAnimations, NLI_REQUIRED_KEYS, NLI_SOURCE_VERSION } from '../assets/ts.js';
import { loadTerrainAssets } from '../textures/nliGroundProfiles.js';
import { loadVfxAssets } from '../assets/vfx.js';
import { loadBootAnimSheets, createAnimSheetAnims } from '../assets/animSheets.js';
import { captureRuntimeError } from '../core/betaDiagnostics.js';

const CRITICAL_BOOT_KEYS = Object.freeze([
  'warrior_idle', 'warrior_run', 'warrior_attack', 'monk_idle', 'grass', 'path', 'water', 'floor', 'wall',
]);
const MAX_ASSET_RETRIES = 2;

function createFallbackTexture(scene, key) {
  if (!scene?.textures || scene.textures.exists(key)) return;
  try {
    const tex = scene.textures.createCanvas(key, 64, 64);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(138, 126, 152, 0.45)';
    ctx.fillRect(4, 4, 56, 56);
    ctx.strokeStyle = 'rgba(255, 226, 156, 0.7)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 52, 52);
    tex.refresh();
  } catch { /* ignore headless stubs */ }
}
import { initTitle } from '../ui/modal.js';
import { showNotice } from '../ui/confirmModal.js';
import { t } from '../core/i18n.js';
import { G, furthestChapter } from '../core/state.js';
import { getChapter } from '../data/chapters.js';
import { loadGame, beginNewGame, saveGame } from '../core/save.js';
import { applyClassroomWeekUnlock } from '../core/classroom.js';
import { isTaMode } from '../core/taGrader.js';
import { initTaConsole, openTaConsole } from '../ui/TaConsole.js';
import { bgm } from '../audio/bgm.js';

export default class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    this.nliLoadErrors = [];
    const retryCounts = new Map();
    this.load.on('loaderror', (file) => {
      const key = file?.key || 'unknown';
      const attempts = (retryCounts.get(key) || 0) + 1;
      retryCounts.set(key, attempts);
      if (attempts <= MAX_ASSET_RETRIES && file?.src) {
        const retryUrl = `${file.src}${file.src.includes('?') ? '&' : '?'}retry=${attempts}`;
        if (file.type === 'spritesheet' && file.config) {
          this.load.spritesheet(key, retryUrl, file.config);
        } else if (file.type === 'json') {
          this.load.json(key, retryUrl);
        } else if (file.type === 'image') {
          this.load.image(key, retryUrl);
        }
        return;
      }
      this.nliLoadErrors.push(key);
    });
    const fill = document.getElementById('boot-bar-fill');
    this.load.on('progress', (v) => {
      if (fill) fill.style.width = `${Math.max(8, Math.round(v * 100))}%`;
    });
    loadTSAssets(this);
    loadTerrainAssets(this);
    loadVfxAssets(this);
    loadBootAnimSheets(this);
  }

  create() {
    // Synchronously dismiss boot loader on create (both success and error paths)
    document.getElementById('boot-loader')?.classList.add('hidden');
    const missingCritical = CRITICAL_BOOT_KEYS.filter((key) => !this.textures.exists(key));
    const manifest = this.cache.json.get('nli_manifest');
    const criticalErrors = [...missingCritical];
    if (manifest?.source_version !== NLI_SOURCE_VERSION) criticalErrors.push('nli_manifest:source_version');
    if (criticalErrors.length) {
      const message = `游戏核心图像加载失败，请刷新重试。\n${[...new Set(criticalErrors)].join('、')}`;
      document.getElementById('title')?.classList.add('hidden');
      this.add.text(960, 640, message, {
        fontFamily: '"PingFang SC",sans-serif', fontSize: '32px', color: '#fff1cf',
        align: 'center', wordWrap: { width: 1400 },
      }).setOrigin(0.5);
      console.error('[NLI] critical assets unavailable', criticalErrors);
      return;
    }
    // Non-critical assets that still failed after 2 retries receive neutral fallback textures
    const missingOptional = [
      ...NLI_REQUIRED_KEYS.filter((key) => !this.textures.exists(key)),
      ...this.nliLoadErrors.filter((key) => !this.textures.exists(key)),
    ];
    if (missingOptional.length) {
      const uniq = [...new Set(missingOptional)];
      for (const k of uniq) createFallbackTexture(this, k);
      if (typeof window !== 'undefined' && Array.isArray(window.__PYQUEST_DIAG_ERRORS__)) {
        captureRuntimeError(window.__PYQUEST_DIAG_ERRORS__, {
          kind: 'asset-fallback',
          message: `Fallback placeholders used for ${uniq.length} asset(s): ${uniq.slice(0, 4).join(',')}`,
        });
      }
    }
    generateAllTextures(this);
    createAnimations(this);
    createTSAnimations(this);
    createAnimSheetAnims(this);
    bgm.setTrack('title');

    // AAA Track 1: Launch live sunlit Nova Village diorama behind the Title logo (Boot stays active for E2E)
    const launchTitleDiorama = () => {
      try {
        if (this.scene?.get?.('Village')) {
          this.scene.launch('Village', { titlePreview: true });
          this.scene.sendToBack('Village');
          document.getElementById('title')?.classList.add('title-live-diorama');
        }
      } catch { /* ignore headless stubs */ }
    };
    const stopTitleDiorama = () => {
      document.getElementById('title')?.classList.remove('title-live-diorama');
      try {
        const v = this.scene?.get?.('Village');
        if (v?.titlePreview) this.scene.stop('Village');
      } catch { /* ignore */ }
    };
    launchTitleDiorama();

    initTitle({
      onNew: ({ hardcore = false } = {}) => {
        stopTitleDiorama();
        beginNewGame({ hardcore });
        this.scene.start('VillageSanctum', { observatory: true });
      },
      onContinue: () => {
        if (!loadGame()) {
          showNotice({
            title: t('存档读取失败', 'Save Unavailable'),
            message: t('存档暂时无法读取，原始数据已保留。', 'Could not load save data; original data was preserved.'),
          });
          document.getElementById('title').classList.remove('hidden');
          return;
        }
        stopTitleDiorama();
        // 按存档进度决定落点：最新可推进章节的野外
        const ch = getChapter(furthestChapter());
        const spawn = ch.id === 1 ? 'start' : 'fromPrev';
        this.scene.start(ch.fieldKey, { spawn });
      },
      onJumpWeek: (week) => {
        stopTitleDiorama();
        // Classroom Week Jump stays Standard mode to protect ★ HARDCORE certificate integrity
        beginNewGame({ hardcore: false });
        const target = applyClassroomWeekUnlock(G, week);
        saveGame();
        const ch = getChapter(target);
        this.scene.start(ch.fieldKey, { spawn: target === 1 ? 'start' : 'fromPrev' });
      },
      onBossRush: ({ hardcore = false } = {}) => {
        stopTitleDiorama();
        this.scene.start('BossRush', { returnScene: null, hardcore });
      },
      onMasterTrial: ({ hardcore = false } = {}) => {
        stopTitleDiorama();
        this.scene.start('MasterTrial', { returnScene: null, hardcore });
      },
    });

    initTaConsole();
    if (typeof window !== 'undefined' && isTaMode(window.location?.search)) {
      openTaConsole();
    }
  }
}
