// ============================================================
// Modular WorldScene Keyboard & Custom Remapping Input (Step 12)
// Extracted from WorldScene.js; reads live bindings from core/controls.js
// so remapping any key in PauseMenu takes effect immediately with zero restart.
// ============================================================
import { loadKeymap, matchesControlAction } from '../core/controls.js';
import { createInputModeTracker } from '../core/laptopUx.js';
import { isConfirmOpen } from '../ui/confirmModal.js';
import { isTaConsoleOpen } from '../ui/TaConsole.js';
import { transitionRunning } from '../ui/wipe.js';
import { sfx } from '../audio/sfx.js';
import { t } from '../core/i18n.js';

export function bindWorldKeyboard(scene) {
  scene.inputMode = createInputModeTracker('keyboard');
  scene.keys = scene.input.keyboard.addKeys({
    up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
    w: 'W', a: 'A', s: 'S', d: 'D', e: 'E', f: 'F', j: 'J', space: 'SPACE', m: 'M', l: 'L', c: 'C',
    k: 'K', shift: 'SHIFT',
  });

  let activeKeymap = loadKeymap();
  const heldCodes = new Set();
  scene._heldKeyCodes = heldCodes;
  scene._isControlDown = (actionId) => {
    for (const code of heldCodes) {
      if (matchesControlAction(activeKeymap, actionId, code)) return true;
    }
    return false;
  };

  const modalBlocked = () => (
    scene.quiz?.isOpen || scene.dialogue?.isOpen || scene.worldmap?.isOpen ||
    scene.pauseMenu?.isOpen || scene.spellbook?.isOpen || isConfirmOpen() || isTaConsoleOpen()
  );
  const nowPerf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const bufferOrRun = (action, runFn) => {
    if (modalBlocked() || scene.settling || transitionRunning()) return;
    if (!scene._hitstopActive && runFn()) return;
    scene.actionBuffer?.press(action, nowPerf());
  };

  const onControlsChanged = (ev) => {
    activeKeymap = ev?.detail?.keymap || loadKeymap();
    heldCodes.clear();
  };
  const onBlur = () => heldCodes.clear();

  scene.input.keyboard.on('keydown', (ev) => {
    scene.inputMode?.recordKeyboard();
    const code = ev?.code;
    if (!code) return;
    heldCodes.add(code);
    if (ev.repeat) return;

    if (matchesControlAction(activeKeymap, 'interact', code)) {
      if (code === 'KeyF' && !matchesControlAction({ interact: activeKeymap.interact }, 'interact', 'KeyF')) {
        bufferOrRun('lift', () => scene.tryLiftOrThrow());
      } else {
        scene.tryInteract();
      }
      return;
    }
    if (matchesControlAction(activeKeymap, 'attack', code)) {
      bufferOrRun('attack', () => scene.player.tryAttack());
      return;
    }
    if (matchesControlAction(activeKeymap, 'dash', code)) {
      bufferOrRun('dash', () => scene.player.tryDash());
      return;
    }
    if (matchesControlAction(activeKeymap, 'jump', code)) {
      bufferOrRun('jump', () => scene.player.tryJump());
      return;
    }
    if (matchesControlAction(activeKeymap, 'bow', code)) {
      bufferOrRun('bow', () => scene.player.tryBow());
      return;
    }
    if (matchesControlAction(activeKeymap, 'boomerang', code)) {
      bufferOrRun('boomerang', () => scene.player.tryBoomerang());
      return;
    }
    if (matchesControlAction(activeKeymap, 'skill', code)) {
      bufferOrRun('skill', () => scene.player.trySkill());
      return;
    }
    if (code === 'KeyH') {
      if (modalBlocked() || scene.settling || transitionRunning()) return;
      scene.pauseMenu?.toggle();
      return;
    }
    if (code === 'KeyM') {
      if (modalBlocked()) return;
      const muted = sfx.toggleMute();
      scene.hud.hint(muted ? t('🔇 已静音（按 M 恢复）', '🔇 Muted (press M to restore)') : t('🔊 声音已开启', '🔊 Sound on'));
      scene.time.delayedCall(1400, () => scene.hud.hint(null));
    }
  });

  scene.input.keyboard.on('keyup', (ev) => {
    if (ev?.code) heldCodes.delete(ev.code);
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('pyquest:controls', onControlsChanged);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('blur', onBlur);
  }
  scene.events?.once?.('shutdown', () => {
    heldCodes.clear();
    if (typeof document !== 'undefined') document.removeEventListener('pyquest:controls', onControlsChanged);
    if (typeof window !== 'undefined') window.removeEventListener('blur', onBlur);
  });
}
