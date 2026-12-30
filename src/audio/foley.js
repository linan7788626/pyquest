// ============================================================
// Hybrid Real Foley SFX & 4-Biome Seamless Ambient Audio Engine (Pass 35 / M55)
// Adapts soft-fantasy-arpg-assets/Prototypes/PhaserDungeon/sdk/audio-kit.js.
// Pure ESM leaf module (zero DOM/fetch calls in Node; zero circular imports;
// graceful automatic fallback to procedural WebAudio synth if Ogg Opus is
// unavailable or still decoding).
// ============================================================
import { assetUrl } from '../assets/urls.js';

export const FOLEY_SFX_KEYS = Object.freeze([
  'slash',
  'spin',
  'hit',
  'block',
  'bow',
  'boomerang',
  'fuse',
  'boom',
  'pot_smash',
  'chest',
  'gem',
  'key',
  'door',
  'swim',
  'floor_crumble',
  'mimic_chomp',
  'dash',
  'jump',
  'charge_ready',
  'boss_roar',
]);

export const FOLEY_STING_KEYS = Object.freeze([
  'sting_puzzle_secret',
  'sting_item_fanfare',
  'sting_boss_intro',
  'sting_inn_rest',
  'sting_victory_clear',
  'sting_game_over',
]);

export const AMBIENT_LOOP_PRESETS = Object.freeze({
  village: 'ambient_village_breeze',
  interior: 'ambient_inn_hearth',
  dungeon: 'ambient_dungeon_echo',
  coast: 'ambient_ocean_surf',
  alpine: 'ambient_alpine_wind',
  volcanic: 'ambient_volcanic_forge',
});

const INTERIOR_KEYS = new Set(['VillageShop', 'VillageSmithy', 'VillageInn']);
const ALPINE_KEYS = new Set(['C4F', 'C7F']);
const VOLCANIC_KEYS = new Set(['C5F', 'C5L']);
const COAST_KEYS = new Set(['C9F', 'C11F']);
const DUNGEON_KEYS = new Set(['VillageSanctum', 'BossRush', 'MasterTrial', 'Cave', 'C8F']);
const SILENT_KEYS = new Set(['Title', 'Boot', 'Victory']);

/**
 * Pure stereo panner calculation from world X offset relative to hero listener (Pass 39 / M59).
 * Clamped to [-0.75, 0.75] for comfortable headphone & laptop speaker stereo imaging.
 */
export function computeWorldStereoPan(sourceX, listenerX, halfSpanPx = 640) {
  if (!Number.isFinite(sourceX) || !Number.isFinite(listenerX)) return 0;
  const span = Math.max(1, Number(halfSpanPx) || 640);
  const raw = (sourceX - listenerX) / span;
  return Math.max(-0.75, Math.min(0.75, raw));
}

/**
 * Pure biome ambient loop resolver for any PyQuest scene (Node-testable).
 * Returns 'village' | 'interior' | 'dungeon' | 'coast' | null.
 */
export function resolveSceneAmbience({
  key = '',
  isLair = false,
  isBossRush = false,
  isCottageInterior = false,
  chId = 1,
} = {}) {
  const k = String(key || '').trim();
  if (SILENT_KEYS.has(k)) return null;
  if (INTERIOR_KEYS.has(k)) return 'interior';
  if (VOLCANIC_KEYS.has(k)) return 'volcanic';
  if (ALPINE_KEYS.has(k)) return 'alpine';
  if (isBossRush || isLair || DUNGEON_KEYS.has(k)) return 'dungeon';
  if (isCottageInterior) return 'interior';
  if (COAST_KEYS.has(k) || (!isLair && (chId === 9 || chId === 11) && k !== 'Village')) return 'coast';
  return 'village';
}

const buffers = new Map();
const pending = new Map();
let ctxGetter = null;
let prefsGetter = () => ({ muted: false, master: 0.55, bgm: 0.35, sfx: 0.7 });
let preloadStarted = false;
let modalDucked = false;
let tabHidden = false;
let stingHook = null;

let desiredPreset = null;
let activePreset = null;
let activeSource = null;
let activeGain = null;

function canFetchAudio() {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

function getCtx() {
  try {
    return ctxGetter ? ctxGetter() : null;
  } catch {
    return null;
  }
}

async function decodeFile(cacheKey, fileStem) {
  if (!canFetchAudio() || buffers.has(cacheKey) || pending.has(cacheKey)) return;
  const ctx = getCtx();
  if (!ctx || typeof ctx.decodeAudioData !== 'function') return;
  const url = assetUrl(`audio/${fileStem}.ogg`);
  const job = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      if (decoded) {
        buffers.set(cacheKey, decoded);
        if (desiredPreset && cacheKey === `amb:${desiredPreset}`) {
          tryStartAmbience();
        }
      }
    } catch {
      // Codec unsupported (e.g. legacy Safari without Ogg Opus) or offline: fall back silently to WebAudio synth
    } finally {
      pending.delete(cacheKey);
    }
  })();
  pending.set(cacheKey, job);
}

function ensurePreload() {
  if (preloadStarted || !canFetchAudio()) return;
  const ctx = getCtx();
  if (!ctx) return;
  preloadStarted = true;
  for (const key of FOLEY_SFX_KEYS) {
    decodeFile(key, key);
  }
  for (const key of FOLEY_STING_KEYS) {
    decodeFile(key, key);
  }
  for (const [preset, fileStem] of Object.entries(AMBIENT_LOOP_PRESETS)) {
    decodeFile(`amb:${preset}`, fileStem);
  }
}

function computeAmbientTargetGain() {
  const p = prefsGetter();
  if (p.muted || tabHidden || !desiredPreset) return 0;
  return 0.22 * p.master * p.bgm * (modalDucked ? 0.45 : 1);
}

function stopActiveLoop() {
  if (activeSource) {
    try { activeSource.stop(); } catch { /* ignore */ }
    try { activeSource.disconnect(); } catch { /* ignore */ }
    activeSource = null;
  }
  if (activeGain) {
    try { activeGain.disconnect(); } catch { /* ignore */ }
    activeGain = null;
  }
  activePreset = null;
}

function tryStartAmbience() {
  if (!desiredPreset || tabHidden) {
    stopActiveLoop();
    return false;
  }
  const p = prefsGetter();
  if (p.muted) {
    stopActiveLoop();
    return false;
  }
  const ctx = getCtx();
  if (!ctx || ctx.state !== 'running') return false;
  ensurePreload();
  const buf = buffers.get(`amb:${desiredPreset}`);
  if (!buf) {
    decodeFile(`amb:${desiredPreset}`, AMBIENT_LOOP_PRESETS[desiredPreset]);
    return false;
  }
  if (activePreset === desiredPreset && activeSource && activeGain) {
    syncGain();
    return true;
  }
  stopActiveLoop();
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    const target = Math.max(0.0001, computeAmbientTargetGain());
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(target, now + 0.35);
    src.connect(gain).connect(ctx.destination);
    src.start(now);
    activeSource = src;
    activeGain = gain;
    activePreset = desiredPreset;
    return true;
  } catch {
    stopActiveLoop();
    return false;
  }
}

function syncGain() {
  const target = computeAmbientTargetGain();
  if (target <= 0.0002) {
    if (activeGain) {
      const ctx = getCtx();
      if (ctx) {
        try {
          activeGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        } catch { /* ignore */ }
      }
    }
    if (prefsGetter().muted || tabHidden || !desiredPreset) stopActiveLoop();
    return;
  }
  if (!activeSource) {
    tryStartAmbience();
    return;
  }
  const ctx = getCtx();
  if (ctx && activeGain) {
    try {
      activeGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    } catch { /* ignore */ }
  }
}

if (typeof document !== 'undefined') {
  const onUnlock = () => {
    ensurePreload();
    tryStartAmbience();
  };
  document.addEventListener('pointerdown', onUnlock, { passive: true });
  document.addEventListener('keydown', onUnlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    tabHidden = document.visibilityState === 'hidden';
    if (tabHidden) stopActiveLoop();
    else tryStartAmbience();
  });
  document.addEventListener('pyquest:audio', () => syncGain());
}

export const foley = {
  attachContextProvider(getAudioContext, getAudioPrefs) {
    if (typeof getAudioContext === 'function') ctxGetter = getAudioContext;
    if (typeof getAudioPrefs === 'function') prefsGetter = getAudioPrefs;
  },
  setStingHook(fn) {
    stingHook = typeof fn === 'function' ? fn : null;
  },
  notifySting(durationMs = 1450) {
    if (typeof stingHook === 'function') {
      try { stingHook(durationMs); } catch { /* ignore */ }
    }
  },
  /** Play a decoded Opus .ogg foley one-shot if ready; returns true if played, false to fall back */
  play(cueKey, { vol = 0.5, rateJitter = 0.04, delay = 0, pan = 0 } = {}) {
    if (!cueKey || !FOLEY_SFX_KEYS.includes(cueKey)) return false;
    const p = prefsGetter();
    const g = vol * p.master * p.sfx;
    if (p.muted || g <= 0.0005) return false;
    const ctx = getCtx();
    if (!ctx) return false;
    ensurePreload();
    if (ctx.state !== 'running') return false;
    const buf = buffers.get(cueKey);
    if (!buf) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (rateJitter > 0) {
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter;
      }
      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, g);
      const clampedPan = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : 0;
      if (Math.abs(clampedPan) > 0.01 && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = clampedPan;
        src.connect(gain).connect(panner).connect(ctx.destination);
      } else {
        src.connect(gain).connect(ctx.destination);
      }
      src.start(ctx.currentTime + Math.max(0, delay));
      return true;
    } catch {
      return false;
    }
  },
  /** Play a decoded Zelda-style Opus .ogg musical sting with pure tuning (zero pitch jitter) */
  playSting(stingKey, { vol = 0.58, delay = 0, duckMs = 1450 } = {}) {
    if (!stingKey || !FOLEY_STING_KEYS.includes(stingKey)) return false;
    const p = prefsGetter();
    const g = vol * p.master * p.sfx;
    if (p.muted || g <= 0.0005) return false;
    const ctx = getCtx();
    if (!ctx) return false;
    ensurePreload();
    if (ctx.state !== 'running') return false;
    const buf = buffers.get(stingKey);
    if (!buf) return false;
    try {
      if (duckMs > 0) this.notifySting(duckMs);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, g);
      src.connect(gain).connect(ctx.destination);
      src.start(ctx.currentTime + Math.max(0, delay));
      return true;
    } catch {
      return false;
    }
  },
  setAmbience(preset) {
    if (!preset || !AMBIENT_LOOP_PRESETS[preset]) {
      desiredPreset = null;
      stopActiveLoop();
      return null;
    }
    desiredPreset = preset;
    tryStartAmbience();
    return desiredPreset;
  },
  stopAmbience() {
    desiredPreset = null;
    stopActiveLoop();
  },
  setDucked(active) {
    modalDucked = Boolean(active);
    syncGain();
  },
  syncGain,
  getDesiredAmbience() {
    return desiredPreset;
  },
  getActiveAmbience() {
    return activePreset;
  },
  loadedCount() {
    return buffers.size;
  },
};
