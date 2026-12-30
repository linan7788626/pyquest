// ============================================================
// RuneCompass: subtle screen-edge directional pointer toward the
// nearest unsolved shard rune, sealed gate, boss rune, or open portal
// whenever the current objective lies outside the camera viewport.
// ============================================================
import { cp } from '../core/state.js';
import { t } from '../core/i18n.js';
import { assetUrl } from '../assets/urls.js';

/** Pure icon selector for the screen-edge RuneCompass (Pass 34 / M54) */
export function compassIconForTarget(kind) {
  return (kind === 'bossRune' || kind === 'gate')
    ? 'sf_ui_icon_boss_key.webp'
    : 'sf_ui_icon_compass.webp';
}

/**
 * Pick the highest-priority objective target in the current scene.
 * Pure function (no DOM/Phaser runtime dependency).
 */
export function pickCompassTarget(scene, progress) {
  if (!scene || !scene.player || !progress) return null;
  const px = scene.player.x;
  const py = scene.player.y;
  const dist = (x, y) => Math.hypot(x - px, y - py);
  const items = scene.interactables || [];
  const portals = scene.def?.portals || [];

  // Lair: guide to Boss Rune while boss shield is up; once broken, boss is obvious
  if (scene.isLair) {
    if (!progress.bossShielded || progress.done) return null;
    const bossRune = items.find((it) => it.kind === 'rune' && it.bossRune && it.alive);
    return bossRune ? { kind: 'bossRune', x: bossRune.x, y: bossRune.y } : null;
  }

  // Field: 1) collecting shards -> nearest alive shard rune
  if (progress.shards < progress.shardsNeeded) {
    let best = null;
    let bestD = Infinity;
    for (const it of items) {
      if (it.kind !== 'rune' || !it.alive || it.healRune || it.bossRune) continue;
      const d = dist(it.x, it.y);
      if (d < bestD) { bestD = d; best = it; }
    }
    return best ? { kind: 'rune', x: best.x, y: best.y } : null;
  }

  // Field: 2) shards ready, gate not open -> sealed gate or doorlink
  if (!progress.gateOpen) {
    if (scene.gate) return { kind: 'gate', x: scene.gate.x, y: scene.gate.y };
    const door = items.find((it) => it.kind === 'doorlink' && it.locked && it.prop?.unlockOnShards);
    if (door) return { kind: 'gate', x: door.x, y: door.y };
  }

  // Field: 3) gate open, chapter not done -> lair portal
  if (!progress.done && scene.ch?.lairKey) {
    const p = portals.find((pt) => pt.to === scene.ch.lairKey);
    if (p?.rect) {
      return { kind: 'portal', x: p.rect.x + p.rect.w / 2, y: p.rect.y + p.rect.h / 2 };
    }
  }

  // Field: 4) chapter done -> next chapter portal
  if (progress.done && scene.ch?.nextKey) {
    const p = portals.find((pt) => pt.to === scene.ch.nextKey);
    if (p?.rect) {
      return { kind: 'next', x: p.rect.x + p.rect.w / 2, y: p.rect.y + p.rect.h / 2 };
    }
  }

  return null;
}

/**
 * Project a world target onto normalized [0..1] viewport coordinates.
 * Returns { visible: false } if the target is already visible inside worldView.
 */
export function computeEdgePointer(target, viewRect, marginFrac = 0.055) {
  if (!target || !viewRect || viewRect.width <= 0 || viewRect.height <= 0) {
    return { visible: false, nx: 0.5, ny: 0.5, angleDeg: 0 };
  }
  const padX = viewRect.width * 0.04;
  const padY = viewRect.height * 0.04;
  const inside =
    target.x >= viewRect.x + padX &&
    target.x <= viewRect.x + viewRect.width - padX &&
    target.y >= viewRect.y + padY &&
    target.y <= viewRect.y + viewRect.height - padY;
  if (inside) return { visible: false, nx: 0.5, ny: 0.5, angleDeg: 0 };

  const cx = viewRect.x + viewRect.width / 2;
  const cy = viewRect.y + viewRect.height / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;

  const halfW = 0.5 - marginFrac;
  const halfH = 0.5 - marginFrac - 0.11; // keep clear of top HUD, BossBar & bottom hint/toast bar
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const tx = Math.abs(cos) > 1e-5 ? halfW / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 1e-5 ? halfH / Math.abs(sin) : Infinity;
  const scale = Math.min(tx, ty);

  return {
    visible: true,
    nx: 0.5 + cos * scale,
    ny: 0.5 + sin * scale,
    angleDeg,
  };
}

const LABELS = {
  rune: () => t('符文', 'Rune'),
  bossRune: () => t('破盾符文', 'Boss Rune'),
  gate: () => t('封印门', 'Gate'),
  portal: () => t('巢穴', 'Lair'),
  next: () => t('下一章', 'Next'),
};

export class RuneCompass {
  constructor(scene) {
    this.scene = scene;
    this.el = typeof document !== 'undefined' ? document.getElementById('rune-compass') : null;
    this.iconEl = typeof document !== 'undefined' ? document.getElementById('rune-compass-icon') : null;
    this.arrowEl = typeof document !== 'undefined' ? document.getElementById('rune-compass-arrow') : null;
    this.labelEl = typeof document !== 'undefined' ? document.getElementById('rune-compass-label') : null;
    this._lastIcon = null;
  }

  update() {
    if (!this.el || !this.scene?.cameras?.main || !this.scene.ch) return;
    if (
      this.scene.isBossRush ||
      this.scene.isCottageInterior ||
      this.scene.quiz?.isOpen ||
      this.scene.dialogue?.isOpen ||
      this.scene.worldmap?.isOpen ||
      this.scene.pauseMenu?.isOpen ||
      this.scene.settling ||
      this.scene.transitioning
    ) {
      this.el.classList.remove('show');
      return;
    }

    const target = pickCompassTarget(this.scene, cp(this.scene.ch.id));
    const ptr = computeEdgePointer(target, this.scene.cameras.main.worldView);
    if (!ptr.visible) {
      this.el.classList.remove('show');
      return;
    }

    // Position inside #ui-scale's 960×640 design coordinate system
    this.el.style.left = `${(ptr.nx * 960).toFixed(1)}px`;
    this.el.style.top = `${(ptr.ny * 640).toFixed(1)}px`;
    this.el.dataset.kind = target.kind;
    if (this.iconEl) {
      const iconName = compassIconForTarget(target.kind);
      if (this._lastIcon !== iconName) {
        this._lastIcon = iconName;
        this.iconEl.setAttribute('src', assetUrl(`anim/${iconName}`));
      }
    }
    if (this.arrowEl) this.arrowEl.style.transform = `rotate(${ptr.angleDeg.toFixed(1)}deg)`;
    if (this.labelEl) this.labelEl.textContent = (LABELS[target.kind] || LABELS.rune)();
    this.el.classList.add('show');
  }

  destroy() {
    if (this.el) this.el.classList.remove('show');
  }
}
