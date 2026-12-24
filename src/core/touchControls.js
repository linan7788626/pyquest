// ============================================================
// Pure Touch Virtual Gamepad Geometry & Multi-Touch State
// Node-testable; feeds WorldScene & Player gamepadInput shape.
// ============================================================

export const TOUCH_ACTIONS = Object.freeze([
  'attack',
  'dash',
  'interact',
  'jump',
  'shield',
  'bow',
  'boomerang',
  'skill',
  'pause',
]);

/**
 * Resolve painted Koholint gear icon paths for all 8 touch virtual gamepad buttons,
 * evolving dynamically with the hero's sword, shield, and Python skill staff tiers.
 */
export function resolveTouchButtonIcons({
  swordTier = 1,
  shieldTier = 1,
  staffIcon = 'sf_item_staff_blue.webp',
} = {}) {
  const sw = Math.max(1, Math.min(3, Number(swordTier) || 1));
  const sh = Math.max(1, Math.min(3, Number(shieldTier) || 1));
  const swordFile = sw >= 3 ? 'sf_ui_icon_sword_3.png' : (sw === 2 ? 'sf_ui_icon_sword_2.png' : 'sf_ui_icon_sword.png');
  const shieldFile = sh >= 3 ? 'sf_ui_icon_shield_3.png' : (sh === 2 ? 'sf_ui_icon_shield_2.png' : 'sf_ui_icon_shield.png');
  const staffFile = (typeof staffIcon === 'string' && staffIcon.trim()) ? staffIcon.trim() : 'sf_item_staff_blue.webp';
  return {
    attack: `anim/${swordFile}`,
    shield: `anim/${shieldFile}`,
    interact: 'anim/sf_ui_keycap_e.webp',
    jump: 'anim/sf_item_rocs_feather.webp',
    dash: 'anim/sf_item_pegasus_boots.webp',
    bow: 'anim/sf_ui_icon_bow.png',
    boomerang: 'anim/sf_ui_icon_boomerang.png',
    skill: `anim/${staffFile}`,
  };
}

/**
 * Compute radial-deadzone analog stick output and clamped visual knob offset.
 */
export function computeVirtualStickVector(
  originX,
  originY,
  currentX,
  currentY,
  { maxRadius = 54, deadzone = 0.18 } = {},
) {
  const dx = Number(currentX) - Number(originX);
  const dy = Number(currentY) - Number(originY);
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist <= 0 || maxRadius <= 0) {
    return { moveX: 0, moveY: 0, clampedDx: 0, clampedDy: 0, distance: 0, normMag: 0, active: false };
  }
  const clampedDist = Math.min(dist, maxRadius);
  const ux = dx / dist;
  const uy = dy / dist;
  const clampedDx = ux * clampedDist;
  const clampedDy = uy * clampedDist;
  const rawNorm = Math.min(1, dist / maxRadius);
  if (rawNorm <= deadzone || deadzone >= 1) {
    return { moveX: 0, moveY: 0, clampedDx, clampedDy, distance: clampedDist, normMag: 0, active: false };
  }
  const scaled = Math.min(1, (rawNorm - deadzone) / (1 - deadzone));
  return {
    moveX: ux * scaled,
    moveY: uy * scaled,
    clampedDx,
    clampedDy,
    distance: clampedDist,
    normMag: scaled,
    active: true,
  };
}

/**
 * Decide whether virtual touch controls should be visible on screen.
 */
export function shouldShowTouchControls({
  touchDetected = false,
  hasActiveWorld = false,
  modalOpen = false,
} = {}) {
  return Boolean(touchDetected && hasActiveWorld && !modalOpen);
}

/**
 * Multi-touch virtual gamepad state machine.
 * Supports simultaneous thumbstick + held buttons (Spin Attack, Pegasus Charge, Shield)
 * plus latched rising-edge taps so sub-frame taps are never missed.
 */
export function createTouchInputController({ maxRadius = 54, deadzone = 0.18 } = {}) {
  let touchDetected = false;
  let stickId = null;
  let stickOriginX = 0;
  let stickOriginY = 0;
  let stickVec = { moveX: 0, moveY: 0, clampedDx: 0, clampedDy: 0, distance: 0, normMag: 0, active: false };

  const heldPointers = new Map();
  for (const act of TOUCH_ACTIONS) heldPointers.set(act, new Set());
  const pendingPresses = new Set();

  function setTouchDetected(val) {
    touchDetected = Boolean(val);
    if (!touchDetected) resetAll();
  }

  function startStick(id, x, y) {
    touchDetected = true;
    stickId = id;
    stickOriginX = Number(x) || 0;
    stickOriginY = Number(y) || 0;
    stickVec = { moveX: 0, moveY: 0, clampedDx: 0, clampedDy: 0, distance: 0, normMag: 0, active: false };
    return stickVec;
  }

  function moveStick(id, x, y) {
    if (stickId === null || id !== stickId) return stickVec;
    stickVec = computeVirtualStickVector(stickOriginX, stickOriginY, x, y, { maxRadius, deadzone });
    return stickVec;
  }

  function endStick(id) {
    if (id !== undefined && stickId !== null && id !== stickId) return stickVec;
    stickId = null;
    stickVec = { moveX: 0, moveY: 0, clampedDx: 0, clampedDy: 0, distance: 0, normMag: 0, active: false };
    return stickVec;
  }

  function pressButton(action, id = 0) {
    const set = heldPointers.get(action);
    if (!set) return false;
    touchDetected = true;
    const wasEmpty = set.size === 0;
    set.add(id);
    if (wasEmpty) pendingPresses.add(action);
    return true;
  }

  function releaseButton(action, id) {
    const set = heldPointers.get(action);
    if (!set) return false;
    if (id === undefined) set.clear();
    else set.delete(id);
    return true;
  }

  function isHeld(action) {
    const set = heldPointers.get(action);
    return Boolean(set && set.size > 0);
  }

  function resetAll() {
    stickId = null;
    stickVec = { moveX: 0, moveY: 0, clampedDx: 0, clampedDy: 0, distance: 0, normMag: 0, active: false };
    for (const set of heldPointers.values()) set.clear();
    pendingPresses.clear();
  }

  function poll() {
    const justPressed = {
      attack: pendingPresses.has('attack'),
      dash: pendingPresses.has('dash'),
      interact: pendingPresses.has('interact'),
      jump: pendingPresses.has('jump'),
      bow: pendingPresses.has('bow'),
      boomerang: pendingPresses.has('boomerang'),
      skill: pendingPresses.has('skill'),
      pause: pendingPresses.has('pause'),
    };
    pendingPresses.clear();
    return {
      active: touchDetected,
      moveX: stickVec.moveX,
      moveY: stickVec.moveY,
      held: {
        shield: isHeld('shield'),
        attack: isHeld('attack'),
        dash: isHeld('dash'),
      },
      justPressed,
    };
  }

  return {
    get touchDetected() { return touchDetected; },
    get stickId() { return stickId; },
    get stickVector() { return stickVec; },
    setTouchDetected,
    startStick,
    moveStick,
    endStick,
    pressButton,
    releaseButton,
    isHeld,
    resetAll,
    poll,
  };
}
