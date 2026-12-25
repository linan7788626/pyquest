// ============================================================
// Pause & Controls Menu (Esc key / HUD Pause button)
// Classroom-friendly audio controls (mute + volume sliders), full
// bilingual keyboard legend, World Map shortcut, and Return to Title.
// ============================================================
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { transitionRunning } from './wipe.js';
import { isConfirmOpen, showConfirm } from './confirmModal.js';
import { saveGame, exportSaveJson, importSaveJson } from '../core/save.js';
import { G } from '../core/state.js';
import { HERO_CLOAKS, equipCloak } from '../core/treasures.js';
import { getHeartPieceStatus } from '../core/heartPieces.js';
import { loadDioramaFxEnabled, saveDioramaFxEnabled } from '../core/dungeonPuzzles.js';
import { loadScreenShakeEnabled, saveScreenShakeEnabled } from '../core/gameFeel.js';
import { PERF_TIERS, loadPerfTierPref, savePerfTierPref } from '../core/performanceTier.js';
import { TIME_OF_DAY_MODES, loadTimeOfDayPref, saveTimeOfDayPref } from '../display/phaser4Fx.js';
import { assetUrl } from '../assets/urls.js';
import { computeIslandCompletion } from '../core/islandCompletion.js';
import { buildDiagnosticReport, buildGithubIssueUrl, PYQUEST_VERSION } from '../core/betaDiagnostics.js';
import { isTouchControlsActive } from './TouchControls.js';
import { getLang } from '../core/i18n.js';

export class PauseMenu {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.backdrop = document.getElementById('pause-backdrop');
    this.resumeBtn = document.getElementById('pause-resume');
    this.starpathBtn = document.getElementById('pause-starpath');
    this.bookBtn = document.getElementById('pause-book');
    this.mapBtn = document.getElementById('pause-map');
    this.rushBtn = document.getElementById('pause-bossrush');
    this.titleBtn = document.getElementById('pause-title-btn');
    this.muteBtn = document.getElementById('pause-mute');
    this.fxToggleBtn = document.getElementById('pause-fx-toggle');
    this.shakeToggleBtn = document.getElementById('pause-shake-toggle');
    this.todToggleBtn = document.getElementById('pause-tod-toggle');
    this.perfToggleBtn = document.getElementById('pause-perf-toggle');
    this.masterSlider = document.getElementById('vol-master');
    this.bgmSlider = document.getElementById('vol-bgm');
    this.sfxSlider = document.getElementById('vol-sfx');
    this.controlsEl = document.getElementById('pause-controls-list');
    this.exportBtn = document.getElementById('pause-export-save');
    this.importBtn = document.getElementById('pause-import-save');
    this.feedbackBtn = document.getElementById('pause-feedback-btn');
    this.importInput = document.getElementById('pause-import-file');
    this.saveStatusEl = document.getElementById('pause-save-status');
    this.cloakSection = document.getElementById('pause-cloak-section');
    this.cloakListEl = document.getElementById('pause-cloak-list');
    this.gearStripEl = document.getElementById('pause-gear-strip');

    this._onKey = (e) => {
      if (this.isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isConfirmOpen()) {
        const modal = document.getElementById('pause-modal');
        const controls = modal
          ? [...modal.querySelectorAll('button:not([disabled]), input[type="range"]:not([disabled])')]
            .filter((el) => el.offsetParent !== null)
          : [];
        if (controls.length) {
          e.preventDefault();
          const delta = e.key === 'ArrowDown' ? 1 : -1;
          const idx = controls.indexOf(document.activeElement);
          const next = idx < 0
            ? (delta > 0 ? 0 : controls.length - 1)
            : (idx + delta + controls.length) % controls.length;
          controls[next]?.focus?.();
          return;
        }
      }
      if (e.key !== 'Escape') return;
      if (isConfirmOpen()) return;
      if (this.scene.quiz?.isOpen) return;
      if (this.scene.worldmap?.isOpen) {
        e.preventDefault();
        this.scene.worldmap.close();
        return;
      }
      if (this.scene.spellbook?.isOpen) {
        e.preventDefault();
        this.scene.spellbook.close();
        return;
      }
      if (this.isOpen) {
        e.preventDefault();
        this.close();
      } else {
        e.preventDefault();
        this.open();
      }
    };
    this._onResume = () => this.close();
    this._onStarpath = () => {
      this.close();
      this.scene.spellbook?.open('starpath');
    };
    this._onBook = () => {
      this.close();
      this.scene.spellbook?.open();
    };
    this._onMap = () => {
      this.close();
      this.scene.worldmap?.open();
    };
    this._onBossRush = () => {
      const s = this.scene;
      this.close();
      if (s.isBossRush) {
        if (s.returnScene) s.scene.start(s.returnScene, { spawn: s.returnSpawn || 'start' });
        else location.reload();
        return;
      }
      saveGame();
      s.scene.start('BossRush', {
        returnScene: s.scene.key,
        returnSpawn: s.spawnKey || (s.ch?.id === 1 ? 'start' : 'fromPrev'),
      });
    };
    this._onTitle = async () => {
      const ok = await showConfirm({
        title: t('返回标题画面', 'Return to Title'),
        message: t('当前进度已自动保存，确定返回标题画面吗？', 'Your progress is auto-saved. Return to the title screen?'),
        confirmLabel: t('返回标题', 'Return'),
        cancelLabel: t('继续冒险', 'Stay'),
      });
      if (!ok) return;
      saveGame();
      this.close();
      location.reload();
    };
    this._onMute = () => {
      sfx.toggleMute();
      this.syncAudioUI();
    };
    this._onFxToggle = () => {
      const next = !loadDioramaFxEnabled();
      saveDioramaFxEnabled(next);
      this.scene?.applyDioramaFxPref?.(next);
      sfx.talk();
      this.syncAudioUI();
    };
    this._onShakeToggle = () => {
      const next = !loadScreenShakeEnabled();
      saveScreenShakeEnabled(next);
      if (!next) this.scene?._advCam?.shaker?.reset?.();
      sfx.talk();
      this.syncAudioUI();
    };
    this._onTodToggle = () => {
      const cur = loadTimeOfDayPref();
      const idx = TIME_OF_DAY_MODES.indexOf(cur);
      const next = TIME_OF_DAY_MODES[(idx + 1) % TIME_OF_DAY_MODES.length];
      saveTimeOfDayPref(next);
      this.scene?.applyTimeOfDayPref?.(next);
      sfx.talk();
      this.syncAudioUI();
    };
    this._onPerfToggle = () => {
      const cur = loadPerfTierPref();
      const idx = PERF_TIERS.indexOf(cur);
      const next = PERF_TIERS[(idx + 1) % PERF_TIERS.length];
      savePerfTierPref(next);
      if (typeof window !== 'undefined' && typeof window.__PYQUEST_APPLY_PERF_TIER__ === 'function') {
        window.__PYQUEST_APPLY_PERF_TIER__(next);
      } else {
        this.scene?.applyPerformanceTier?.(next);
      }
      sfx.talk();
      this.syncAudioUI();
    };
    this._onMaster = (e) => { sfx.setVolume('master', Number(e.target.value) / 100); this.syncAudioUI(); };
    this._onBgm = (e) => { sfx.setVolume('bgm', Number(e.target.value) / 100); this.syncAudioUI(); };
    this._onSfx = (e) => { sfx.setVolume('sfx', Number(e.target.value) / 100); this.syncAudioUI(); };
    this._onExportSave = async () => {
      saveGame();
      const json = exportSaveJson();
      try {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pyquest-save-v2.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch { /* fallback to clipboard below */ }
      try { await navigator.clipboard.writeText(json); } catch { /* noop */ }
      if (this.saveStatusEl) {
        this.saveStatusEl.className = 'ok';
        this.saveStatusEl.textContent = t('✓ 已下载 pyquest-save-v2.json（并已复制备份）', '✓ Downloaded pyquest-save-v2.json (and copied backup)');
      }
    };
    this._onImportClick = () => { this.importInput?.click(); };
    this._onFeedback = async () => {
      const s = this.scene;
      const curProg = G.progress?.[G.current];
      const completion = computeIslandCompletion(G);
      const rendererType = s?.sys?.game?.renderer?.type === 2 ? 'WebGL' : (s?.sys?.game?.renderer?.type === 1 ? 'Canvas' : 'WebGL');
      const report = buildDiagnosticReport({
        version: PYQUEST_VERSION,
        lang: getLang(),
        sceneKey: s?.scene?.key || 'World',
        chapterId: G.current || 1,
        hearts: G.hearts,
        maxHearts: G.maxHearts,
        shards: curProg ? `${curProg.shards}/${curProg.shardsNeeded}` : '0/0',
        completionPct: completion.completionPct,
        rendererType,
        fxEnabled: loadDioramaFxEnabled(),
        todMode: loadTimeOfDayPref(),
        viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '0x0',
        dpr: typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1,
        touchActive: isTouchControlsActive(),
        recentErrors: typeof window !== 'undefined' ? (window.__PYQUEST_DIAG_ERRORS__ || []) : [],
      });
      const issueUrl = buildGithubIssueUrl(report);
      let copied = false;
      try {
        await navigator.clipboard.writeText(report.markdown);
        copied = true;
      } catch { /* clipboard may be blocked in non-HTTPS contexts */ }
      if (this.saveStatusEl) {
        this.saveStatusEl.className = 'ok';
        const msg = copied
          ? t('✓ 诊断快照已复制！', '✓ Diagnostics copied!')
          : t('✓ 诊断快照已就绪：', '✓ Diagnostics ready:');
        this.saveStatusEl.innerHTML = `${msg} <a id="pause-feedback-issue-link" href="${issueUrl}" target="_blank" rel="noopener noreferrer">${t('提交 GitHub Issue ↗', 'Open GitHub Issue ↗')}</a>`;
      }
      sfx.talk();
    };
    this._onImportFile = async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      e.target.value = '';
      try {
        const text = await file.text();
        if (importSaveJson(text)) {
          if (this.saveStatusEl) {
            this.saveStatusEl.className = 'ok';
            this.saveStatusEl.textContent = t('✓ 存档已导入，正在载入进度…', '✓ Save imported! Reloading progress…');
          }
          setTimeout(() => location.reload(), 450);
        } else if (this.saveStatusEl) {
          this.saveStatusEl.className = 'bad';
          this.saveStatusEl.textContent = t('✗ 存档文件格式无效，未改动当前进度', '✗ Invalid save file — current progress untouched');
        }
      } catch {
        if (this.saveStatusEl) {
          this.saveStatusEl.className = 'bad';
          this.saveStatusEl.textContent = t('✗ 读取文件失败', '✗ Failed to read file');
        }
      }
    };
    this._onBackdrop = (e) => { if (e.target === this.backdrop) this.close(); };
    this._onLang = () => this.renderLabels();
    this._onAudio = () => this.syncAudioUI();

    document.addEventListener('keydown', this._onKey);
    document.addEventListener('pyquest:lang', this._onLang);
    document.addEventListener('pyquest:audio', this._onAudio);
    this.resumeBtn?.addEventListener('click', this._onResume);
    this.starpathBtn?.addEventListener('click', this._onStarpath);
    this.bookBtn?.addEventListener('click', this._onBook);
    this.mapBtn?.addEventListener('click', this._onMap);
    this.rushBtn?.addEventListener('click', this._onBossRush);
    this.titleBtn?.addEventListener('click', this._onTitle);
    this.muteBtn?.addEventListener('click', this._onMute);
    this.fxToggleBtn?.addEventListener('click', this._onFxToggle);
    this.shakeToggleBtn?.addEventListener('click', this._onShakeToggle);
    this.todToggleBtn?.addEventListener('click', this._onTodToggle);
    this.perfToggleBtn?.addEventListener('click', this._onPerfToggle);
    this.masterSlider?.addEventListener('input', this._onMaster);
    this.bgmSlider?.addEventListener('input', this._onBgm);
    this.sfxSlider?.addEventListener('input', this._onSfx);
    this.exportBtn?.addEventListener('click', this._onExportSave);
    this.importBtn?.addEventListener('click', this._onImportClick);
    this.feedbackBtn?.addEventListener('click', this._onFeedback);
    this.importInput?.addEventListener('change', this._onImportFile);
    this.backdrop?.addEventListener('click', this._onBackdrop);

    this.renderLabels();
    this.syncAudioUI();
  }

  renderLabels() {
    if (this.gearStripEl) {
      const hpSt = getHeartPieceStatus(G);
      const cards = [
        [assetUrl('anim/sf_item_rocs_feather.webp'), t('洛克鸟之羽', "Roc's Feather"), t('U / Z 跳跃', 'U / Z Jump')],
        [assetUrl('anim/sf_item_pegasus_boots.webp'), t('飞马疾行靴', 'Pegasus Boots'), t('Shift 冲刺', 'Shift Dash')],
        [assetUrl('anim/sf_item_heart_piece.webp'), t('心之碎片', 'Heart Pieces'), `${hpSt.count} / ${hpSt.total}`],
        [assetUrl('anim/sf_item_heart_container.webp'), t('心之容器', 'Heart Vessels'), `${G.hearts} / ${G.maxHearts} ❤`],
      ];
      this.gearStripEl.innerHTML = cards.map(([src, name, sub]) => (
        `<div class="pg-card"><img src="${src}" alt="" aria-hidden="true" /><div class="pg-meta"><div class="pg-name">${name}</div><div class="pg-sub">${sub}</div></div></div>`
      )).join('');
    }
    if (!this.controlsEl) return;
    const kcSpace = `<img class="ui-keycap-space-inline" src="${assetUrl('anim/sf_ui_keycap_space.webp')}" alt="" aria-hidden="true" />`;
    const kcE = `<img class="ui-keycap-inline" src="${assetUrl('anim/sf_ui_keycap_e.webp')}" alt="" aria-hidden="true" />`;
    const icFeather = `<img class="ui-gear-inline" src="${assetUrl('anim/sf_item_rocs_feather.webp')}" alt="" aria-hidden="true" />`;
    const icBoots = `<img class="ui-gear-inline" src="${assetUrl('anim/sf_item_pegasus_boots.webp')}" alt="" aria-hidden="true" />`;
    const rows = [
      ['WASD / ↑↓←→', t('移动角色', 'Move'), ''],
      ['J / Space', t('挥剑 / 蓄力旋风斩', 'Sword / Spin Slash'), kcSpace],
      ['L / C', t('举盾格挡 / 弹幕盾反', 'Shield Guard & Parry'), ''],
      ['U/Z · I/X · O/V', t('跳跃 · 星辰弓 · 疾风回旋镖', 'Jump · Bow · Boomerang'), icFeather],
      ['Shift / K', t('闪避冲刺（无敌帧）', 'Dash / Dodge (i-frames)'), icBoots],
      ['Q / R', t('Python 战技 / 切换 BP 增幅', 'Python Skill / Arm Boost (BP)'), ''],
      ['E / F', t('交互对话 / 举桶投掷', 'Interact / Lift & Throw'), kcE],
      ['B', t('Python 魔典 / 错题复习', 'Spellbook & Mistake Review'), ''],
      ['N / Tab', t('小地图 / 世界地图', 'Minimap / World Map'), ''],
      ['M / Esc', t('静音 / 暂停菜单', 'Mute & Pause Menu'), ''],
    ];
    const gpBadge = `<div class="pause-gamepad-row">`
      + `<img class="pause-gamepad-icon" src="${assetUrl('anim/sf_ui_gamepad_abxy.webp')}" alt="" aria-hidden="true" />`
      + `<span>${t('手柄即插即玩：A 交互 · X 挥剑 · B 冲刺 · Y 战技', 'Gamepad Ready: A Interact · X Attack · B Dash · Y Skill')}</span>`
      + `</div>`;
    this.controlsEl.innerHTML = rows.map(([k, desc, iconHtml]) => (
      `<div class="ctrl-row"><span class="ctrl-key-wrap">${iconHtml}<kbd>${k}</kbd></span><span>${desc}</span></div>`
    )).join('') + gpBadge;
    if (this.starpathBtn) {
      const lv = G.growth?.level || 1;
      this.starpathBtn.textContent = t(`✦ 星途 (Lv.${lv})`, `✦ Starpath (Lv.${lv})`);
    }
    if (this.rushBtn) {
      this.rushBtn.textContent = this.scene?.isBossRush
        ? t('退出车轮战', 'Exit Boss Rush')
        : t('⚔️ BOSS 车轮战', '⚔️ Boss Rush');
    }
    this.renderCloaks();
    this.syncAudioUI();
  }

  renderCloaks() {
    if (!this.cloakSection || !this.cloakListEl) return;
    const unlocked = [...(G.unlockedCloaks || ['classic'])];
    if (unlocked.length <= 1) {
      this.cloakSection.style.display = 'none';
      return;
    }
    this.cloakSection.style.display = '';
    this.cloakListEl.innerHTML = unlocked.map((id) => {
      const c = HERO_CLOAKS[id];
      if (!c) return '';
      const active = (G.activeCloak || 'classic') === id;
      return `<button type="button" class="cloak-pill${active ? ' active' : ''}" data-cloak="${id}">
        <span class="cloak-dot" style="background:${c.swatch}"></span>${t(c.nameZh, c.nameEn)}
      </button>`;
    }).join('');
    this.cloakListEl.querySelectorAll('.cloak-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (equipCloak(G, btn.dataset.cloak)) {
          saveGame();
          sfx.pickup();
          this.renderCloaks();
        }
      });
    });
  }

  syncAudioUI() {
    const p = sfx.getAudioPrefs();
    if (this.masterSlider) this.masterSlider.value = String(Math.round(p.master * 100));
    if (this.bgmSlider) this.bgmSlider.value = String(Math.round(p.bgm * 100));
    if (this.sfxSlider) this.sfxSlider.value = String(Math.round(p.sfx * 100));
    if (this.muteBtn) {
      this.muteBtn.textContent = p.muted
        ? t('🔇 声音：关', '🔇 Sound: OFF')
        : t('🔊 声音：开', '🔊 Sound: ON');
    }
    if (this.fxToggleBtn) {
      const fxOn = loadDioramaFxEnabled();
      this.fxToggleBtn.setAttribute('aria-pressed', String(fxOn));
      this.fxToggleBtn.textContent = fxOn
        ? t('✨ 微缩景深：开', '✨ Diorama FX: ON')
        : t('✨ 微缩景深：关', '✨ Diorama FX: OFF');
    }
    if (this.shakeToggleBtn) {
      const shakeOn = loadScreenShakeEnabled();
      this.shakeToggleBtn.setAttribute('aria-pressed', String(shakeOn));
      this.shakeToggleBtn.textContent = shakeOn
        ? t('📳 震屏：开', '📳 Shake: ON')
        : t('📳 震屏：关', '📳 Shake: OFF');
    }
    if (this.todToggleBtn) {
      const tod = loadTimeOfDayPref();
      this.todToggleBtn.dataset.tod = tod;
      const labels = {
        auto: t('🌅 光照：自动', '🌅 Light: Auto'),
        day: t('☀️ 光照：晴日', '☀️ Light: Day'),
        golden: t('🌇 光照：黄昏', '🌇 Light: Golden'),
        twilight: t('🌙 光照：星暮', '🌙 Light: Twilight'),
      };
      this.todToggleBtn.textContent = labels[tod] || labels.auto;
    }
    if (this.perfToggleBtn) {
      const tier = loadPerfTierPref();
      this.perfToggleBtn.dataset.perf = tier;
      const pLabels = {
        auto: t('⚡ 性能：自动', '⚡ Perf: Auto'),
        high: t('⚡ 性能：高清', '⚡ Perf: High'),
        low: t('⚡ 性能：省电', '⚡ Perf: Low'),
      };
      this.perfToggleBtn.textContent = pLabels[tier] || pLabels.auto;
    }
  }

  open() {
    if (this.isOpen || !this.backdrop) return;
    const s = this.scene;
    if (s.quiz?.isOpen || s.dialogue?.isOpen || s.worldmap?.isOpen || s.spellbook?.isOpen) return;
    if (isConfirmOpen() || s.transitioning || transitionRunning() || s.settling || s.player?.dying) return;
    this.isOpen = true;
    this._prevFocus = typeof document !== 'undefined' ? document.activeElement : null;
    bgm.setModalDucked('pause', true);
    s.hud?.setHint?.('');
    if (typeof document !== 'undefined') document.getElementById('hint')?.classList.add('hidden');
    s.scene.pause();
    this.renderLabels();
    this.backdrop.classList.add('show');
    const modal = document.getElementById('pause-modal');
    if (modal) modal.scrollTop = 0;
    this.resumeBtn?.focus?.({ preventScroll: true });
    sfx.talk();
  }

  close() {
    if (!this.isOpen || !this.backdrop) return;
    this.isOpen = false;
    bgm.setModalDucked('pause', false);
    this.backdrop.classList.remove('show');
    if (this._prevFocus && this._prevFocus !== document.body && this._prevFocus.isConnected && typeof this._prevFocus.focus === 'function') {
      try { this._prevFocus.focus({ preventScroll: true }); } catch {}
    }
    this._prevFocus = null;
    this.scene.scene.resume();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  destroy() {
    document.removeEventListener('keydown', this._onKey);
    document.removeEventListener('pyquest:lang', this._onLang);
    document.removeEventListener('pyquest:audio', this._onAudio);
    this.resumeBtn?.removeEventListener('click', this._onResume);
    this.starpathBtn?.removeEventListener('click', this._onStarpath);
    this.bookBtn?.removeEventListener('click', this._onBook);
    this.mapBtn?.removeEventListener('click', this._onMap);
    this.rushBtn?.removeEventListener('click', this._onBossRush);
    this.titleBtn?.removeEventListener('click', this._onTitle);
    this.muteBtn?.removeEventListener('click', this._onMute);
    this.fxToggleBtn?.removeEventListener('click', this._onFxToggle);
    this.shakeToggleBtn?.removeEventListener('click', this._onShakeToggle);
    this.todToggleBtn?.removeEventListener('click', this._onTodToggle);
    this.perfToggleBtn?.removeEventListener('click', this._onPerfToggle);
    this.masterSlider?.removeEventListener('input', this._onMaster);
    this.bgmSlider?.removeEventListener('input', this._onBgm);
    this.sfxSlider?.removeEventListener('input', this._onSfx);
    this.exportBtn?.removeEventListener('click', this._onExportSave);
    this.importBtn?.removeEventListener('click', this._onImportClick);
    this.feedbackBtn?.removeEventListener('click', this._onFeedback);
    this.importInput?.removeEventListener('change', this._onImportFile);
    this.backdrop?.removeEventListener('click', this._onBackdrop);
    if (this.backdrop) this.backdrop.classList.remove('show');
    bgm.setModalDucked('pause', false);
    this.isOpen = false;
  }
}
