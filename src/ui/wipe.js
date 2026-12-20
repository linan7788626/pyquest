// One transition lock spans both scenes and the complete reveal animation.
// Every request gets a monotonically increasing ID so stale timers or
// cancellations from an earlier scene run cannot mutate a newer transition.
let running = false;
let seq = 0;
let activeId = 0;
let phase = 'idle'; // 'idle' | 'closing' | 'opening'
let activeTimer = null;
let activeEl = null;
let activeOnCancel = null;

export const transitionRunning = () => running;
export const transitionPhase = () => phase;
export const currentTransitionId = () => activeId;

const clampPct = (v, lo = 12, hi = 88) => Math.max(lo, Math.min(hi, v));

/**
 * Project a world point into clamped viewport percentage coordinates (12%..88%)
 * for hero-centered circular iris wipes. Falls back to { x: 50, y: 50 }.
 */
export function projectWorldToScreenPct(worldX, worldY, worldView) {
  if (
    !worldView ||
    !Number.isFinite(worldX) ||
    !Number.isFinite(worldY) ||
    !Number.isFinite(worldView.width) ||
    !Number.isFinite(worldView.height) ||
    worldView.width <= 0 ||
    worldView.height <= 0
  ) {
    return { x: 50, y: 50 };
  }
  const rx = ((worldX - worldView.x) / worldView.width) * 100;
  const ry = ((worldY - worldView.y) / worldView.height) * 100;
  return {
    x: Math.round(clampPct(rx) * 10) / 10,
    y: Math.round(clampPct(ry) * 10) / 10,
  };
}

/** Minimum circle() radius percentage guaranteed to cover all four corners from (ox%, oy%) */
export function computeIrisCoverRadiusPct(ox = 50, oy = 50) {
  if (ox === 50 && oy === 50) return 78;
  const dx = Math.max(ox, 100 - ox);
  const dy = Math.max(oy, 100 - oy);
  return Math.ceil(Math.hypot(dx, dy) + 8);
}

function resetMask(el, instant) {
  if (!el) return;
  if (instant) el.style.transition = 'none';
  el.style.clipPath = 'circle(0% at 50% 50%)';
}

function clearState() {
  if (activeTimer !== null) { clearTimeout(activeTimer); activeTimer = null; }
  running = false;
  activeId = 0;
  phase = 'idle';
  activeEl = null;
  activeOnCancel = null;
}

/**
 * Cancel the active transition (or a specific request when expectedId is given).
 * Returns true if the transition was cancelled, false if idle or ID did not match.
 */
export function cancelTransition(expectedId, reason) {
  if (!running) return false;
  if (expectedId !== undefined && expectedId !== activeId) return false;
  const el = activeEl;
  const onCancel = activeOnCancel;
  clearState();
  resetMask(el, true);
  onCancel?.(reason);
  return true;
}

export function wipeTransition(
  mid,
  {
    closeMs = 420,
    openMs = 460,
    originX = 50,
    originY = 50,
    getOpenOrigin = null,
    onFinish,
    onCancel,
    onError,
  } = {},
) {
  if (running) return false;
  const id = ++seq;
  running = true;
  activeId = id;
  phase = 'closing';
  const el = document.getElementById('wipe');
  activeEl = el;
  activeOnCancel = onCancel || null;

  const ox = Number.isFinite(originX) ? clampPct(originX, 0, 100) : 50;
  const oy = Number.isFinite(originY) ? clampPct(originY, 0, 100) : 50;
  const coverR = computeIrisCoverRadiusPct(ox, oy);

  const isCurrent = () => running && activeId === id;

  const finish = () => {
    if (!isCurrent()) return;
    clearState();
    resetMask(el, true);
    onFinish?.();
  };

  if (!el) {
    phase = 'opening';
    try {
      mid?.();
    } catch (error) {
      if (isCurrent()) {
        try { onError?.(error); } catch { /* keep original error */ }
        cancelTransition(id, error);
      }
      throw error;
    }
    finish();
    return true;
  }

  if (ox !== 50 || oy !== 50) {
    el.style.transition = 'none';
    el.style.clipPath = `circle(0% at ${ox}% ${oy}%)`;
    void el.offsetWidth;
  }
  el.style.transition = `clip-path ${closeMs}ms ease-in`;
  void el.offsetWidth;
  el.style.clipPath = `circle(${coverR}% at ${ox}% ${oy}%)`;

  activeTimer = setTimeout(() => {
    if (!isCurrent()) return;
    activeTimer = null;
    phase = 'opening';
    try {
      mid?.();
    } catch (error) {
      console.error('Scene transition failed', error);
      if (!isCurrent()) return;
      try { onError?.(error); } catch (recoverErr) { console.error('Transition recovery failed', recoverErr); }
      cancelTransition(id, error);
      return;
    }
    if (!isCurrent()) return;
    let openOx = ox;
    let openOy = oy;
    if (typeof getOpenOrigin === 'function') {
      try {
        const pt = getOpenOrigin();
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
          openOx = clampPct(pt.x, 0, 100);
          openOy = clampPct(pt.y, 0, 100);
        }
      } catch { /* fallback to close origin */ }
    }
    if (openOx !== ox || openOy !== oy) {
      const openCoverR = computeIrisCoverRadiusPct(openOx, openOy);
      el.style.transition = 'none';
      el.style.clipPath = `circle(${openCoverR}% at ${openOx}% ${openOy}%)`;
      void el.offsetWidth;
    }
    el.style.transition = `clip-path ${openMs}ms ease-out`;
    el.style.clipPath = `circle(0% at ${openOx}% ${openOy}%)`;
    activeTimer = setTimeout(finish, openMs);
  }, closeMs + 40);

  return true;
}
