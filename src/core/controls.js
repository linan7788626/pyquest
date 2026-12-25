// ============================================================
// Streamlined Core Controls, Key Remapping & Text Scale (Step 12)
// Pure domain module (zero Phaser dependency; Node unit-testable).
// - Persists remapped keys in `pyquest:controls` (outside save v2)
// - Persists accessible text scale (`sm` | `md` | `lg`) in `pyquest:textscale`
// - Contextual E handles Interact + Lift/Throw cleanly
// ============================================================

export const CONTROLS_KEY = 'pyquest:controls';
export const TEXT_SCALE_KEY = 'pyquest:textscale';

export const TEXT_SCALES = Object.freeze(['sm', 'md', 'lg']);

export const CONTROL_SPECS = Object.freeze([
  Object.freeze({
    id: 'attack',
    defaultCode: 'KeyJ',
    aliases: Object.freeze(['Space']),
    nameZh: '挥剑 / 蓄力旋风斩',
    nameEn: 'Sword / Charged Spin',
  }),
  Object.freeze({
    id: 'shield',
    defaultCode: 'KeyL',
    aliases: Object.freeze(['KeyC']),
    nameZh: '举盾格挡 / 弹幕盾反',
    nameEn: 'Shield Guard & Parry',
  }),
  Object.freeze({
    id: 'dash',
    defaultCode: 'KeyK',
    aliases: Object.freeze(['ShiftLeft', 'ShiftRight']),
    nameZh: '闪避冲刺 / 飞马疾行靴',
    nameEn: 'Dash / Pegasus Boots',
  }),
  Object.freeze({
    id: 'interact',
    defaultCode: 'KeyE',
    aliases: Object.freeze(['KeyF']),
    nameZh: '交互对话 / 举桶投掷',
    nameEn: 'Interact / Lift & Throw',
  }),
  Object.freeze({
    id: 'bow',
    defaultCode: 'KeyI',
    aliases: Object.freeze(['KeyX']),
    nameZh: '装备 A · 星辰反曲弓',
    nameEn: 'Item A · Astral Bow',
  }),
  Object.freeze({
    id: 'jump',
    defaultCode: 'KeyU',
    aliases: Object.freeze(['KeyZ']),
    nameZh: '装备 B · 洛克鸟之羽（跳）',
    nameEn: 'Item B · Roc Feather (Jump)',
  }),
  Object.freeze({
    id: 'boomerang',
    defaultCode: 'KeyO',
    aliases: Object.freeze(['KeyV']),
    nameZh: '疾风回旋镖',
    nameEn: 'Gale Boomerang',
  }),
  Object.freeze({
    id: 'skill',
    defaultCode: 'KeyQ',
    aliases: Object.freeze([]),
    nameZh: 'Python 战技',
    nameEn: 'Python Skill',
  }),
  Object.freeze({
    id: 'boost',
    defaultCode: 'KeyR',
    aliases: Object.freeze([]),
    nameZh: 'BP 增幅蓄力',
    nameEn: 'Arm Boost (BP)',
  }),
]);

export const DEFAULT_KEYMAP = Object.freeze(
  Object.fromEntries(CONTROL_SPECS.map((s) => [s.id, s.defaultCode])),
);

const RESERVED_CODES = new Set([
  'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'MetaLeft', 'MetaRight',
]);

export function isValidRemapCode(code) {
  if (typeof code !== 'string' || !code.trim()) return false;
  if (RESERVED_CODES.has(code)) return false;
  return /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash)$/.test(code);
}

export function formatKeyCode(code) {
  if (!code || typeof code !== 'string') return '?';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  return code;
}

export function loadKeymap() {
  const base = { ...DEFAULT_KEYMAP };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CONTROLS_KEY) : null;
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    for (const spec of CONTROL_SPECS) {
      const c = parsed[spec.id];
      if (isValidRemapCode(c)) base[spec.id] = c;
    }
  } catch { /* ignore storage errors */ }
  return base;
}

export function saveKeymap(map) {
  const clean = { ...DEFAULT_KEYMAP };
  for (const spec of CONTROL_SPECS) {
    if (isValidRemapCode(map?.[spec.id])) clean[spec.id] = map[spec.id];
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CONTROLS_KEY, JSON.stringify(clean));
    }
  } catch { /* ignore */ }
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:controls', { detail: { keymap: clean } }));
  }
  return clean;
}

/** Rebind one action; if another action already uses `newCode`, swap cleanly so no key is lost! */
export function remapControlAction(actionId, newCode, currentMap = loadKeymap()) {
  if (!DEFAULT_KEYMAP[actionId] || !isValidRemapCode(newCode)) {
    return { ok: false, keymap: { ...currentMap } };
  }
  const next = { ...DEFAULT_KEYMAP, ...currentMap };
  const prevCode = next[actionId];
  for (const spec of CONTROL_SPECS) {
    if (spec.id !== actionId && next[spec.id] === newCode) {
      next[spec.id] = prevCode;
    }
  }
  next[actionId] = newCode;
  return { ok: true, keymap: saveKeymap(next) };
}

export function resetKeymap() {
  return saveKeymap({ ...DEFAULT_KEYMAP });
}

/** Check whether a KeyboardEvent `code` triggers a given action (primary binding OR default alias if not reassigned) */
export function matchesControlAction(keymap, actionId, code) {
  if (!code || !actionId) return false;
  const map = keymap || DEFAULT_KEYMAP;
  if (map[actionId] === code) return true;
  const spec = CONTROL_SPECS.find((s) => s.id === actionId);
  if (!spec || !spec.aliases.includes(code)) return false;
  // Don't fire legacy alias if user explicitly bound that code to a DIFFERENT action
  const reboundElsewhere = Object.entries(map).some(([id, c]) => id !== actionId && c === code);
  return !reboundElsewhere;
}

/** Accessible UI text-scale preference (`sm` = 100%, `md` = 112%, `lg` = 124%) */
export function loadTextScale() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(TEXT_SCALE_KEY) : null;
    if (TEXT_SCALES.includes(raw)) return raw;
  } catch { /* ignore */ }
  return 'sm';
}

export function saveTextScale(scale) {
  const safe = TEXT_SCALES.includes(scale) ? scale : 'sm';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TEXT_SCALE_KEY, safe);
    }
  } catch { /* ignore */ }
  applyTextScale(safe);
  return safe;
}

export function applyTextScale(scale = loadTextScale()) {
  const safe = TEXT_SCALES.includes(scale) ? scale : 'sm';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.textScale = safe;
  }
  return safe;
}
