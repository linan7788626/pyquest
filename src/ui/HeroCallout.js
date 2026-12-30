// ============================================================
// Non-Blocking Action Hero Reaction Callout (Pass 33 / M53)
// Displays a compact painted bust portrait (Hero_Determined / Hero_Surprised)
// with a brief bilingual battle callout pill (pointer-events: none; never
// pauses gameplay or intercepts keyboard/E2E inputs).
// ============================================================
import { assetUrl } from '../assets/urls.js';
import { t } from '../core/i18n.js';

export const HERO_CALLOUT_PORTRAITS = Object.freeze({
  determined: 'anim/sf_portrait_hero_determined.webp',
  surprised: 'anim/sf_portrait_hero_surprised.webp',
  neutral: 'anim/sf_portrait_hero.webp',
});

let hideTimer = null;

/** Resolve painted portrait asset URL for a Hero reaction mood (pure, Node-safe) */
export function resolveHeroCalloutPortrait(mood = 'determined') {
  const rel = HERO_CALLOUT_PORTRAITS[mood] || HERO_CALLOUT_PORTRAITS.determined;
  return assetUrl(rel);
}

/** Show a brief non-blocking Hero portrait reaction pill in the HUD */
export function showHeroCallout(mood = 'determined', textZh = '', textEn = '', durationMs = 1900) {
  if (typeof document === 'undefined') return false;
  const el = document.getElementById('hero-callout');
  const img = document.getElementById('hero-callout-img');
  const textEl = document.getElementById('hero-callout-text');
  if (!el || !img || !textEl) return false;
  // Never overlap an open Dialogue or Quiz overlay
  if (
    document.getElementById('dialogue')?.classList.contains('show')
    || document.getElementById('quiz-backdrop')?.classList.contains('show')
  ) {
    return false;
  }
  const url = resolveHeroCalloutPortrait(mood);
  if (img.getAttribute('src') !== url) img.setAttribute('src', url);
  textEl.textContent = t(textZh, textEn || textZh);
  el.dataset.mood = mood === 'surprised' ? 'surprised' : 'determined';
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    el.classList.remove('show');
    hideTimer = null;
  }, durationMs);
  return true;
}

export function hideHeroCallout() {
  clearTimeout(hideTimer);
  hideTimer = null;
  if (typeof document !== 'undefined') {
    document.getElementById('hero-callout')?.classList.remove('show');
  }
}
