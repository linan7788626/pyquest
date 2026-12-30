// ============================================================
// Boss HP Bar: slides in during LairScene boss fights with name,
// live HP fill, and rune-shield status badge.
// ============================================================
import { cp } from '../core/state.js';
import { L, t } from '../core/i18n.js';

/** Pure state projection for BossBar (unit-testable without DOM). */
export function bossBarState(boss, ch, progress) {
  if (!boss || boss.dead || (progress && progress.done)) {
    return { visible: false, name: '', hp: 0, maxHp: 1, ratio: 0, shielded: false };
  }
  const maxHp = Math.max(1, boss.maxHp || boss.hp || 10);
  const hp = Math.max(0, Math.min(maxHp, boss.hp ?? 0));
  const loc = L(ch) || ch || {};
  const name = ch?.isBossRush
    ? t(ch.bossNameZh || ch.bossName || 'BOSS', ch.bossNameEn || ch.bossName || 'BOSS')
    : (loc.bossName || ch?.bossName || 'BOSS');
  return {
    visible: hp > 0,
    name,
    hp,
    maxHp,
    ratio: hp / maxHp,
    shielded: !!(progress && progress.bossShielded),
  };
}

export function emitBossHp() {
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:boss-hp'));
  }
}

export class BossBar {
  constructor(scene) {
    this.scene = scene;
    this.root = typeof document !== 'undefined' ? document.getElementById('boss-bar') : null;
    this.nameEl = typeof document !== 'undefined' ? document.getElementById('boss-bar-name') : null;
    this.fillEl = typeof document !== 'undefined' ? document.getElementById('boss-bar-fill') : null;
    this.hpTextEl = typeof document !== 'undefined' ? document.getElementById('boss-bar-hp') : null;
    this.shieldEl = typeof document !== 'undefined' ? document.getElementById('boss-bar-shield') : null;

    this._onUpdate = () => this.render();
    if (typeof document !== 'undefined') {
      document.addEventListener('pyquest:boss-hp', this._onUpdate);
      document.addEventListener('pyquest:hud', this._onUpdate);
      document.addEventListener('pyquest:lang', this._onUpdate);
    }
    this.render();
  }

  render() {
    if (!this.root) return;
    const boss = this.scene?.boss;
    const ch = this.scene?.ch;
    const progress = ch ? cp(ch.id) : null;
    const st = bossBarState(boss, ch, progress);

    if (!st.visible) {
      this.root.classList.remove('show');
      return;
    }
    this.root.classList.add('show');
    this.root.classList.toggle('shielded', st.shielded);
    if (this.nameEl) this.nameEl.textContent = st.name;
    if (this.fillEl) this.fillEl.style.width = `${Math.round(st.ratio * 100)}%`;
    if (this.hpTextEl) this.hpTextEl.textContent = `${st.hp} / ${st.maxHp}`;
    if (this.shieldEl) {
      this.shieldEl.textContent = st.shielded
        ? t('🛡 护盾防护中 · 解读 BOSS 符文破盾', '🛡 Shielded · Solve the Boss Rune')
        : '';
      this.shieldEl.style.display = st.shielded ? '' : 'none';
    }
  }

  destroy() {
    this.root?.classList.remove('show');
    if (typeof document !== 'undefined') {
      document.removeEventListener('pyquest:boss-hp', this._onUpdate);
      document.removeEventListener('pyquest:hud', this._onUpdate);
      document.removeEventListener('pyquest:lang', this._onUpdate);
    }
    if (this.root) this.root.classList.remove('show', 'shielded');
  }
}
