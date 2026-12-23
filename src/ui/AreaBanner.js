// ============================================================
// Zelda-Style Area Title Banner (shown briefly on entering each zone)
// - Glides in at upper-center for 2.2s with localized area name + chapter label
// - Skips while title screen is covering the canvas
// - Cleans up timers & classes cleanly on scene shutdown
// ============================================================
import { L, t } from '../core/i18n.js';

export class AreaBanner {
  constructor(scene) {
    this.scene = scene;
    this.el = document.getElementById('area-banner');
    this.nameEl = document.getElementById('area-banner-name');
    this.subEl = document.getElementById('area-banner-sub');
    this._tShow = 0;
    this._tHide = 0;
    this._showForScene();
  }

  _showForScene() {
    if (!this.el || !this.scene?.ch || this.scene.suppressAreaBanner) return;
    const titleEl = document.getElementById('title');
    if (titleEl && !titleEl.classList.contains('hidden')) return;
    const ch = L(this.scene.ch);
    const isLair = !!this.scene.isLair;
    const custom = this.scene.customAreaBanner;
    const areaName = custom
      ? t(custom.nameZh, custom.nameEn)
      : this.scene.isBossRush
        ? t('⚔️ 星辰斗技场 · BOSS 车轮战', '⚔️ Astral Arena · Boss Rush')
        : (isLair ? ch.lairName : ch.fieldName);
    const sub = custom
      ? t(custom.subZh, custom.subEn)
      : this.scene.isBossRush
        ? t('连续挑战 7 位星辰首领 · 速通计时', '7-Stage Boss Gauntlet · Speedrun Timer')
        : isLair
          ? `${ch.title} · ${t('BOSS 巢穴', 'Boss Lair')}`
          : `${ch.title} · ${ch.subtitle || ''}`;

    if (this.nameEl) this.nameEl.textContent = areaName;
    if (this.subEl) this.subEl.textContent = sub;
    this.el.classList.toggle('lair', isLair && !custom);
    this.el.classList.remove('show');

    this._tShow = setTimeout(() => {
      if (!this.el) return;
      const tEl = document.getElementById('title');
      if (tEl && !tEl.classList.contains('hidden')) return;
      this.el.classList.add('show');
    }, 180);

    this._tHide = setTimeout(() => {
      this.el?.classList.remove('show');
    }, 2400);
  }

  destroy() {
    clearTimeout(this._tShow);
    clearTimeout(this._tHide);
    this.el?.classList.remove('show', 'lair');
  }
}
