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
  2: { zh: '第二章 · 控制流洞窟古蟒', en: 'Chapter 2 · Serpent of Control Flow' },
  3: { zh: '第三章 · 向量尖塔骑士王', en: 'Chapter 3 · Sovereign of Array Chaos' },
  4: { zh: '第四章 · 黑曜熔炉加速巨像', en: 'Chapter 4 · Colossus of the Obsidian Forge' },
  5: { zh: '第五章 · 古苔频域瀑灵神卫', en: 'Chapter 5 · Ancient Mossfall Sentinel' },
  6: { zh: '第六章 · 暗物质后验引力龙', en: 'Chapter 6 · Gravity Halo Leviathan' },
  7: { zh: '终章 · 王立日食幻影镜主', en: 'Finale · Eclipse Arch-Mirror Sovereign' },
  // Legacy 8-11 aliases retained for backwards compatibility with older callers/tests
  8: { zh: '暗物质核心引力龙', en: 'Gravity Halo Leviathan' },
  9: { zh: '后验神殿大祭司', en: 'High Priest of Inference' },
  10: { zh: '幻言迷宫验证魔像', en: 'Golem of Hallucinations' },
  11: { zh: '毕业圣殿日食镜主', en: 'Eclipse Arch-Mirror Sovereign' },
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
