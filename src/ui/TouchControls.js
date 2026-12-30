// ============================================================
// Auto-Detecting Touch / iPad / Mobile Virtual Gamepad Overlay
// Hidden on desktop until a real touchstart event fires (or ?touch=1).
// Auto-hides and resets all held inputs whenever any UI modal is open.
// ============================================================
import { createTouchInputController, shouldShowTouchControls, resolveTouchButtonIcons } from '../core/touchControls.js';
import { activeSkill, skillStaffIcon } from '../core/skills.js';
import { resolveHeroGearTier } from '../core/relics.js';
import { assetUrl } from '../assets/urls.js';
import { G } from '../core/state.js';

const BLOCKING_SELECTORS = [
  '#title:not(.hidden)',
  '#victory:not(.hidden)',
  '#quiz-backdrop.show',
  '#dialogue.show',
  '#pause-backdrop.show',
  '#spellbook-backdrop.show',
  '#map-backdrop.show',
  '#bossrush-backdrop.show',
  '#ta-backdrop.show',
  '#confirm-backdrop.show',
  '#webgl-lost-banner.show',
];

const GAMEPLAY_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyI', 'KeyO', 'KeyE', 'KeyF', 'KeyQ', 'Space',
]);

let controller = null;
let initialized = false;
let lastHasActiveWorld = false;
let rootEl = null;
let stickZoneEl = null;
let stickKnobEl = null;
let interactBtnEl = null;
let skillBtnEl = null;
let buttonEls = [];
let buttonIconMap = new Map();
let lastGearSig = '';

function isAnyOverlayBlocking() {
  if (typeof document === 'undefined') return true;
  for (const sel of BLOCKING_SELECTORS) {
    if (document.querySelector(sel)) return true;
  }
  return false;
}

function updateKnobVisual() {
  if (!stickKnobEl || !controller) return;
  const v = controller.stickVector;
  stickKnobEl.style.transform = `translate3d(${v.clampedDx.toFixed(1)}px, ${v.clampedDy.toFixed(1)}px, 0)`;
  stickZoneEl?.classList.toggle('active', controller.stickId !== null);
}

function clearButtonVisuals() {
  for (const btn of buttonEls) btn.classList.remove('pressed');
}

function syncButtonIcons() {
  if (!buttonIconMap.size) return;
  const tier = resolveHeroGearTier(G);
  const sk = activeSkill(G);
  const staffFile = skillStaffIcon(sk);
  const sig = `${tier.swordTier}:${tier.shieldTier}:${staffFile}`;
  if (sig === lastGearSig) return;
  lastGearSig = sig;
  const icons = resolveTouchButtonIcons({
    swordTier: tier.swordTier,
    shieldTier: tier.shieldTier,
    staffIcon: staffFile,
  });
  for (const [act, img] of buttonIconMap.entries()) {
    const rel = icons[act];
    if (rel && img) img.src = assetUrl(rel);
  }
}

function syncDomVisibility({ hasActiveWorld = false, modalOpen = false } = {}) {
  if (!rootEl || !controller) return false;
  const blocked = modalOpen || isAnyOverlayBlocking();
  const visible = shouldShowTouchControls({
    touchDetected: controller.touchDetected,
    hasActiveWorld,
    modalOpen: blocked,
  });
  document.body?.classList?.toggle('touch-active', visible);
  if (!visible) {
    if (rootEl.classList.contains('show')) {
      rootEl.classList.remove('show');
      rootEl.setAttribute('aria-hidden', 'true');
      controller.resetAll();
      updateKnobVisual();
      clearButtonVisuals();
    }
    return false;
  }
  if (!rootEl.classList.contains('show')) {
    rootEl.classList.add('show');
    rootEl.setAttribute('aria-hidden', 'false');
  }
  syncButtonIcons();
  if (interactBtnEl) {
    const hintVisible = !!document.querySelector('#hint:not(.hidden)');
    interactBtnEl.classList.toggle('contextual', hintVisible);
  }
  if (skillBtnEl) {
    const hasSkill = Boolean(activeSkill(G));
    skillBtnEl.style.display = hasSkill ? '' : 'none';
  }
  return true;
}

export function initTouchControls() {
  if (initialized || typeof document === 'undefined' || typeof window === 'undefined') return;
  initialized = true;
  controller = createTouchInputController({ maxRadius: 48, deadzone: 0.16 });
  rootEl = document.getElementById('touch-controls');
  stickZoneEl = document.getElementById('tc-stick-zone');
  stickKnobEl = document.getElementById('tc-stick-knob');
  interactBtnEl = document.getElementById('tc-btn-interact');
  skillBtnEl = document.getElementById('tc-btn-skill');
  buttonEls = rootEl ? [...rootEl.querySelectorAll('[data-tc-action]')] : [];
  buttonIconMap = new Map();
  for (const btn of buttonEls) {
    const act = btn.dataset.tcAction;
    const img = btn.querySelector('img.tc-icon');
    if (act && img) buttonIconMap.set(act, img);
  }
  lastGearSig = '';
  syncButtonIcons();

  try {
    if (new URLSearchParams(window.location?.search || '').get('touch') === '1') {
      controller.setTouchDetected(true);
    }
  } catch { /* ignore URL parse issues */ }

  // Activate only on real touchstart (never on mouse/laptop touchpoints alone)
  window.addEventListener('touchstart', () => {
    if (!controller.touchDetected) controller.setTouchDetected(true);
  }, { passive: true });

  // Hybrid touchscreen laptops: switch back cleanly when user types gameplay keys
  window.addEventListener('keydown', (e) => {
    if (controller.touchDetected && GAMEPLAY_KEYS.has(e.code)) {
      controller.setTouchDetected(false);
      syncDomVisibility({ hasActiveWorld: false, modalOpen: true });
    }
  }, { passive: true });

  window.addEventListener('blur', () => {
    controller.resetAll();
    updateKnobVisual();
    clearButtonVisuals();
  });

  // Immediately hide/reset touch controls whenever any modal opens (even when Phaser pauses WorldScene.update)
  if (typeof MutationObserver !== 'undefined') {
    const uiScale = document.getElementById('ui-scale') || document.getElementById('ui');
    if (uiScale) {
      const mo = new MutationObserver(() => {
        if (!controller?.touchDetected) return;
        if (isAnyOverlayBlocking()) {
          syncDomVisibility({ hasActiveWorld: lastHasActiveWorld, modalOpen: true });
        } else if (lastHasActiveWorld) {
          syncDomVisibility({ hasActiveWorld: true, modalOpen: false });
        }
      });
      mo.observe(uiScale, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  if (stickZoneEl) {
    const getStickOrigin = () => {
      const r = stickZoneEl.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    };

    stickZoneEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (controller.stickId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      const { cx, cy } = getStickOrigin();
      controller.startStick(`t:${t.identifier}`, cx, cy);
      controller.moveStick(`t:${t.identifier}`, t.clientX, t.clientY);
      updateKnobVisual();
    }, { passive: false });

    stickZoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (controller.stickId === `t:${t.identifier}`) {
          controller.moveStick(`t:${t.identifier}`, t.clientX, t.clientY);
          updateKnobVisual();
          break;
        }
      }
    }, { passive: false });

    const onStickTouchEnd = (e) => {
      for (const t of e.changedTouches) {
        if (controller.stickId === `t:${t.identifier}`) {
          e.preventDefault();
          controller.endStick(`t:${t.identifier}`);
          updateKnobVisual();
          break;
        }
      }
    };
    stickZoneEl.addEventListener('touchend', onStickTouchEnd, { passive: false });
    stickZoneEl.addEventListener('touchcancel', onStickTouchEnd, { passive: false });

    // Pointer fallback when explicitly previewing with ?touch=1 on desktop/Playwright
    stickZoneEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // handled by touchstart above
      e.preventDefault();
      stickZoneEl.setPointerCapture?.(e.pointerId);
      const { cx, cy } = getStickOrigin();
      controller.startStick(`p:${e.pointerId}`, cx, cy);
      controller.moveStick(`p:${e.pointerId}`, e.clientX, e.clientY);
      updateKnobVisual();
    });
    stickZoneEl.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || controller.stickId !== `p:${e.pointerId}`) return;
      controller.moveStick(`p:${e.pointerId}`, e.clientX, e.clientY);
      updateKnobVisual();
    });
    const onStickPointerEnd = (e) => {
      if (controller.stickId === `p:${e.pointerId}`) {
        controller.endStick(`p:${e.pointerId}`);
        updateKnobVisual();
      }
    };
    stickZoneEl.addEventListener('pointerup', onStickPointerEnd);
    stickZoneEl.addEventListener('pointercancel', onStickPointerEnd);
  }

  for (const btn of buttonEls) {
    const action = btn.dataset.tcAction;
    if (!action) continue;

    btn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        controller.pressButton(action, `t:${t.identifier}`);
      }
      btn.classList.add('pressed');
    }, { passive: false });

    const onBtnTouchEnd = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        controller.releaseButton(action, `t:${t.identifier}`);
      }
      if (!controller.isHeld(action)) btn.classList.remove('pressed');
    };
    btn.addEventListener('touchend', onBtnTouchEnd, { passive: false });
    btn.addEventListener('touchcancel', onBtnTouchEnd, { passive: false });

    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      controller.pressButton(action, `p:${e.pointerId}`);
      btn.classList.add('pressed');
    });
    const onBtnPointerEnd = (e) => {
      if (e.pointerType === 'touch') return;
      controller.releaseButton(action, `p:${e.pointerId}`);
      if (!controller.isHeld(action)) btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerup', onBtnPointerEnd);
    btn.addEventListener('pointercancel', onBtnPointerEnd);
  }
}

export function isTouchControlsActive() {
  return Boolean(controller?.touchDetected);
}

export function pollTouchControls({ hasActiveWorld = true, modalOpen = false } = {}) {
  if (!controller) {
    return {
      active: false,
      moveX: 0,
      moveY: 0,
      held: { shield: false, attack: false, dash: false },
      justPressed: {
        attack: false,
        dash: false,
        interact: false,
        jump: false,
        bow: false,
        boomerang: false,
        skill: false,
        pause: false,
      },
    };
  }
  lastHasActiveWorld = Boolean(hasActiveWorld);
  syncDomVisibility({ hasActiveWorld, modalOpen });
  return controller.poll();
}
