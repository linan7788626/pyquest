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

export function wipeTransition(mid, { closeMs = 420, openMs = 460, onFinish, onCancel, onError } = {}) {
  if (running) return false;
  const id = ++seq;
  running = true;
  activeId = id;
  phase = 'closing';
  const el = document.getElementById('wipe');
  activeEl = el;
  activeOnCancel = onCancel || null;

  const isCurrent = () => running && activeId === id;

  const finish = () => {
    if (!isCurrent()) return;
    clearState();
    resetMask(el, false);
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

  el.style.transition = `clip-path ${closeMs}ms ease-in`;
  void el.offsetWidth;
  el.style.clipPath = 'circle(78% at 50% 50%)';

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
    el.style.transition = `clip-path ${openMs}ms ease-out`;
    el.style.clipPath = 'circle(0% at 50% 50%)';
    activeTimer = setTimeout(finish, openMs);
  }, closeMs + 40);

  return true;
}
