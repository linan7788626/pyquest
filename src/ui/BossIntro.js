// ============================================================
// Zelda-Style Non-Blocking Boss Intro Title Card
// - Displays subtle cinema letterbox bars + golden calligraphy nameplate
// - Strictly pointer-events: none; never pauses physics or blocks input
// - Holds Ch. 1-11 bilingual boss epithets locally (keeps chapters i18n clean)
// ============================================================
import { t } from '../core/i18n.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';

export const BOSS_EPITHETS = Object.freeze({
  1: { zh: '第一章 · 数据地牢守望者', en: 'Chapter 1 · Warden of the Data Dungeon' },
  2: { zh: '第二章 · 控制流洞窟古蟒', en: 'Chapter 2 · Serpent of Control Flow' },
  3: { zh: '第三章 · 向量尖塔骑士王', en: 'Chapter 3 · Sovereign of Array Chaos' },
  4: { zh: '第四章 · 黑曜熔炉加速巨像', en: 'Chapter 4 · Colossus of the Obsidian Forge' },
  5: { zh: '第五章 · 古苔频域瀑灵神卫', en: 'Chapter 5 · Ancient Mossfall Sentinel' },
  6: { zh: '第六章 · 暗物质后验引力龙', en: 'Chapter 6 · Gravity Halo Leviathan' },
  7: { zh: '终章 · 王立日食幻影镜主', en: 'Finale · Eclipse Arch-Mirror Sovereign' },
});

let hideTimer = 0;

export function showBossIntro({ nameZh, nameEn, subZh = '', subEn = '', durationMs = 1750 } = {}) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('boss-intro');
  const titleEl = document.getElementById('boss-intro-name');
  const subEl = document.getElementById('boss-intro-sub');
  if (!el) return;
  if (titleEl) titleEl.textContent = t(nameZh || 'BOSS', nameEn || nameZh || 'BOSS');
  if (subEl) subEl.textContent = t(subZh, subEn);
  sfx.bossIntro?.();
  bgm.duckForSting(durationMs);
  document.addEventListener('keydown', hideBossIntro);
  document.addEventListener('pointerdown', hideBossIntro);
  clearTimeout(hideTimer);
  el.classList.remove('show', 'bars-only');
  void el.offsetWidth;
  el.classList.add('show');
  hideTimer = setTimeout(hideBossIntro, Math.max(900, durationMs));
}

/** Dramatic cinema letterbox bars without nameplate (for slow-motion Boss Defeat purification) */
export function showCinemaBarsOnly(durationMs = 1050) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('boss-intro');
  if (!el) return;
  hideBossIntro();
  el.classList.remove('show');
  el.classList.add('bars-only');
  void el.offsetWidth;
  el.classList.add('show');
  hideTimer = setTimeout(() => {
    el.classList.remove('show', 'bars-only');
    hideTimer = 0;
  }, Math.max(400, durationMs));
}

export function hideBossIntro() {
  clearTimeout(hideTimer);
  hideTimer = 0;
  if (typeof document !== 'undefined') {
    document.removeEventListener('keydown', hideBossIntro);
    document.removeEventListener('pointerdown', hideBossIntro);
    document.getElementById('boss-intro')?.classList.remove('show', 'bars-only');
  }
}
