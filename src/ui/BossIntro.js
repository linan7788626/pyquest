// ============================================================
// Zelda-Style Non-Blocking Boss Intro Title Card
// - Displays subtle cinema letterbox bars + golden calligraphy nameplate
// - Strictly pointer-events: none; never pauses physics or blocks input
// - Holds Ch. 1-11 bilingual boss epithets locally (keeps chapters i18n clean)
// ============================================================
import { t } from '../core/i18n.js';
import { sfx } from '../audio/sfx.js';

export const BOSS_EPITHETS = Object.freeze({
  1: { zh: '第一章 · 数据地牢守望者', en: 'Chapter 1 · Warden of the Data Dungeon' },
  2: { zh: '第二章 · 递归洞窟古蟒', en: 'Chapter 2 · Serpent of Control Flow' },
  3: { zh: '第三章 · 向量荒原魔君', en: 'Chapter 3 · Sovereign of Array Chaos' },
  4: { zh: '第四章 · 星图神殿术士', en: 'Chapter 4 · Archmage of FITS & Units' },
  5: { zh: '第五章 · 迟缓深渊巨像', en: 'Chapter 5 · Colossus of the Slow Abyss' },
  6: { zh: '第六章 · 优化迷宫巨兽', en: 'Chapter 6 · Leviathan of Optimization' },
  7: { zh: '第七章 · 频域回廊幻影', en: 'Chapter 7 · Phantom of the Frequency Hall' },
  8: { zh: '第八章 · 暗物质核心引力龙', en: 'Chapter 8 · Gravity Halo Leviathan' },
  9: { zh: '第九章 · 后验神殿大祭司', en: 'Chapter 9 · High Priest of Inference' },
  10: { zh: '第十章 · 幻言迷宫验证魔像', en: 'Chapter 10 · Golem of Hallucinations' },
  11: { zh: '终章 · 毕业圣殿三途守门人', en: 'Finale · Gatekeeper of the Three Paths' },
});

let hideTimer = 0;

export function showBossIntro({ nameZh, nameEn, subZh = '', subEn = '' } = {}) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('boss-intro');
  const titleEl = document.getElementById('boss-intro-name');
  const subEl = document.getElementById('boss-intro-sub');
  if (!el) return;
  if (titleEl) titleEl.textContent = t(nameZh || 'BOSS', nameEn || nameZh || 'BOSS');
  if (subEl) subEl.textContent = t(subZh, subEn);
  sfx.bossIntro?.();
  clearTimeout(hideTimer);
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  hideTimer = setTimeout(() => {
    el.classList.remove('show');
    hideTimer = 0;
  }, 1500);
}

export function hideBossIntro() {
  clearTimeout(hideTimer);
  hideTimer = 0;
  if (typeof document !== 'undefined') {
    document.getElementById('boss-intro')?.classList.remove('show');
  }
}
