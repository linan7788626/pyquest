// ============================================================
// Styled Parchment Confirmation / Notice Modal
// Replaces native window.confirm() and window.alert() so dialogs stay
// inside PyQuest's visual theme and intercept game keyboard shortcuts.
// ============================================================
import { t } from '../core/i18n.js';

let activeResolver = null;
let keyHandler = null;
let okHandler = null;
let cancelHandler = null;
let backdropHandler = null;
let prevFocusedEl = null;

export function isConfirmOpen() {
  return activeResolver !== null;
}

function cleanup(result) {
  const resolve = activeResolver;
  activeResolver = null;
  const restoreEl = prevFocusedEl;
  prevFocusedEl = null;
  const backdrop = typeof document !== 'undefined' ? document.getElementById('confirm-backdrop') : null;
  const okBtn = typeof document !== 'undefined' ? document.getElementById('confirm-ok') : null;
  const cancelBtn = typeof document !== 'undefined' ? document.getElementById('confirm-cancel') : null;
  if (keyHandler && typeof document !== 'undefined') document.removeEventListener('keydown', keyHandler, true);
  if (okHandler && okBtn) okBtn.removeEventListener('click', okHandler);
  if (cancelHandler && cancelBtn) cancelBtn.removeEventListener('click', cancelHandler);
  if (backdropHandler && backdrop) backdrop.removeEventListener('click', backdropHandler);
  keyHandler = okHandler = cancelHandler = backdropHandler = null;
  if (backdrop) backdrop.classList.remove('show');
  if (restoreEl && restoreEl !== document.body && restoreEl.isConnected && typeof restoreEl.focus === 'function') {
    try { restoreEl.focus({ preventScroll: true }); } catch {}
  }
  if (resolve) resolve(result);
}

/**
 * Show a parchment confirmation dialog.
 * @returns {Promise<boolean>}
 */
export function showConfirm({
  title = t('确认操作', 'Confirm'),
  message = '',
  confirmLabel = t('确定', 'Confirm'),
  cancelLabel = t('取消', 'Cancel'),
  danger = false,
} = {}) {
  const backdrop = typeof document !== 'undefined' ? document.getElementById('confirm-backdrop') : null;
  if (!backdrop) return Promise.resolve(false);
  if (activeResolver) cleanup(false);

  const titleEl = document.getElementById('confirm-title');
  const msgEl = document.getElementById('confirm-msg');
  const okBtn = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');

  titleEl.textContent = title;
  msgEl.textContent = message;
  okBtn.textContent = confirmLabel;
  cancelBtn.textContent = cancelLabel;
  cancelBtn.style.display = '';
  okBtn.classList.toggle('danger', !!danger);
  okBtn.classList.toggle('primary', !danger);

  backdrop.classList.add('show');
  prevFocusedEl = typeof document !== 'undefined' ? document.activeElement : null;

  return new Promise((resolve) => {
    activeResolver = resolve;
    okHandler = () => cleanup(true);
    cancelHandler = () => cleanup(false);
    backdropHandler = (e) => { if (e.target === backdrop) cleanup(false); };
    keyHandler = (e) => {
      if (!activeResolver) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cleanup(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); cleanup(true); }
      else if (!['Tab'].includes(e.key)) { e.stopPropagation(); }
    };
    okBtn.addEventListener('click', okHandler);
    cancelBtn.addEventListener('click', cancelHandler);
    backdrop.addEventListener('click', backdropHandler);
    document.addEventListener('keydown', keyHandler, true);
    okBtn.focus();
  });
}

/**
 * Show a single-button parchment notice dialog (replaces window.alert).
 * @returns {Promise<void>}
 */
export function showNotice({
  title = t('提示', 'Notice'),
  message = '',
  okLabel = t('知道了', 'OK'),
} = {}) {
  const backdrop = typeof document !== 'undefined' ? document.getElementById('confirm-backdrop') : null;
  if (!backdrop) return Promise.resolve();
  if (activeResolver) cleanup(false);

  const titleEl = document.getElementById('confirm-title');
  const msgEl = document.getElementById('confirm-msg');
  const okBtn = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');

  titleEl.textContent = title;
  msgEl.textContent = message;
  okBtn.textContent = okLabel;
  cancelBtn.style.display = 'none';
  okBtn.classList.remove('danger');
  okBtn.classList.add('primary');

  backdrop.classList.add('show');
  prevFocusedEl = typeof document !== 'undefined' ? document.activeElement : null;

  return new Promise((resolve) => {
    activeResolver = () => resolve();
    okHandler = () => cleanup(true);
    backdropHandler = (e) => { if (e.target === backdrop) cleanup(true); };
    keyHandler = (e) => {
      if (!activeResolver) return;
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); e.stopPropagation(); cleanup(true);
      } else if (e.key !== 'Tab') {
        e.stopPropagation();
      }
    };
    okBtn.addEventListener('click', okHandler);
    backdrop.addEventListener('click', backdropHandler);
    document.addEventListener('keydown', keyHandler, true);
    okBtn.focus();
  });
}
