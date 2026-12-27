// ============================================================
// PyQuest Orchestral-Chiptune BGM Engine (Step 9)
// - Lazy-streams 7 cohesive composed OGG/Opus looping themes
//   (title, village, field, dungeon, boss, final_boss, victory)
//   with smooth 450ms crossfades, modal/sting ducking, and
//   Phase-2 enraged tempo lift — adding 0 bytes to Boot payload.
// - Falls back silently to the built-in procedural WebAudio
//   engine when offline, in headless Node, or on browsers
//   without Ogg/Opus support.
// ============================================================
import { sfx } from './sfx.js';
import { foley } from './foley.js';
import { assetUrl } from '../assets/urls.js';

const MIDI_HZ = (m) => 440 * (2 ** ((m - 69) / 12));

/** Canonical public paths for all 7 composed OGG loops (+ legacy 'lair' alias). */
export const BGM_TRACK_FILES = Object.freeze({
  title: 'audio/music/title.ogg',
  village: 'audio/music/village.ogg',
  field: 'audio/music/field.ogg',
  dungeon: 'audio/music/dungeon.ogg',
  lair: 'audio/music/dungeon.ogg',
  boss: 'audio/music/boss.ogg',
  final_boss: 'audio/music/final_boss.ogg',
  victory: 'audio/music/victory.ogg',
});

export const BGM_CANONICAL_TRACKS = Object.freeze([
  'title',
  'village',
  'field',
  'dungeon',
  'boss',
  'final_boss',
  'victory',
]);

export function resolveBgmTrackUrl(name, base) {
  const rel = BGM_TRACK_FILES[name];
  if (!rel) return null;
  return base === undefined ? assetUrl(rel) : assetUrl(rel, base);
}

const TRACKS = {
  title: {
    stepMs: 360,
    melody: [72, 76, 79, 84, 79, 76, 74, 79, 72, 76, 81, 84, 79, 74, 72, 0],
    harmony: [60, 0, 64, 0, 64, 0, 67, 0, 65, 0, 69, 0, 67, 0, 64, 0],
    bass: [48, 0, 0, 0, 52, 0, 0, 0, 53, 0, 0, 0, 55, 0, 0, 0],
    melType: 'sine',
    melCutoff: 2500,
    melGain: 0.08,
    harmGain: 0.042,
    bassGain: 0.07,
  },
  village: {
    stepMs: 285,
    melody: [69, 73, 76, 74, 73, 71, 69, 0, 71, 74, 78, 76, 74, 73, 71, 0],
    harmony: [61, 0, 64, 0, 62, 0, 64, 0, 62, 0, 66, 0, 64, 0, 61, 0],
    bass: [45, 0, 52, 0, 50, 0, 52, 0, 47, 0, 54, 0, 52, 0, 49, 0],
    melType: 'sine',
    melCutoff: 2250,
    melGain: 0.08,
    harmGain: 0.044,
    bassGain: 0.068,
  },
  field: {
    stepMs: 260,
    melody: [67, 72, 74, 76, 79, 76, 74, 72, 69, 72, 74, 72, 67, 0, 69, 72],
    harmony: [60, 0, 64, 0, 65, 0, 67, 0, 60, 0, 64, 0, 59, 0, 62, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 45, 0, 52, 0, 43, 0, 47, 0],
    melType: 'triangle',
    melCutoff: 2050,
    melGain: 0.085,
    harmGain: 0.045,
    bassGain: 0.075,
  },
  lair: {
    stepMs: 340,
    melody: [64, 0, 67, 69, 64, 0, 62, 0, 60, 0, 64, 67, 62, 0, 59, 0],
    harmony: [52, 0, 0, 55, 57, 0, 0, 55, 48, 0, 0, 52, 50, 0, 47, 0],
    bass: [40, 0, 0, 43, 45, 0, 0, 43, 36, 0, 0, 40, 38, 0, 35, 0],
    melType: 'sine',
    melCutoff: 1250,
    melGain: 0.075,
    harmGain: 0.038,
    bassGain: 0.085,
  },
  boss: {
    stepMs: 185,
    enragedStepMs: 152,
    melody: [69, 72, 76, 72, 79, 76, 74, 72, 69, 72, 74, 76, 81, 79, 76, 74],
    harmony: [57, 0, 64, 0, 60, 0, 67, 0, 53, 0, 60, 0, 55, 0, 62, 0],
    bass: [45, 45, 52, 45, 48, 48, 55, 48, 41, 41, 48, 41, 43, 43, 50, 43],
    melType: 'triangle',
    melCutoff: 2300,
    melGain: 0.095,
    harmGain: 0.048,
    bassGain: 0.095,
  },
  final_boss: {
    stepMs: 172,
    enragedStepMs: 144,
    melody: [74, 77, 81, 86, 84, 81, 79, 77, 74, 77, 81, 82, 81, 79, 76, 74],
    harmony: [62, 0, 69, 0, 65, 0, 72, 0, 58, 0, 65, 0, 60, 0, 67, 0],
    bass: [50, 50, 57, 50, 46, 46, 53, 46, 48, 48, 55, 48, 45, 45, 52, 45],
    melType: 'triangle',
    melCutoff: 2550,
    melGain: 0.1,
    harmGain: 0.052,
    bassGain: 0.1,
  },
  victory: {
    stepMs: 255,
    melody: [72, 76, 79, 84, 83, 79, 76, 0, 74, 77, 81, 86, 84, 79, 76, 72],
    harmony: [60, 0, 64, 0, 67, 0, 64, 0, 65, 0, 69, 0, 67, 0, 64, 0],
    bass: [48, 0, 55, 0, 52, 0, 55, 0, 53, 0, 57, 0, 55, 0, 48, 0],
    melType: 'triangle',
    melCutoff: 2600,
    melGain: 0.088,
    harmGain: 0.048,
    bassGain: 0.072,
  },
};
TRACKS.dungeon = TRACKS.lair;

let currentTrack = null;
let intensity = 'normal';
let stepIdx = 0;
let timer = null;
let fanfareDelayTimer = null;
let stingRestoreTimer = null;
let fadeTimer = null;
let hidden = false;
let unlocked = false;
const duckSources = new Set();
let stingDuckUntilMs = 0;

// Lazy-pooled HTMLAudioElement stream engine (0 bytes at Boot, smooth crossfade)
const STREAM_MIX_GAIN = 0.72;
const FADE_DURATION_MS = 450;
const FADE_STEP_MS = 30;
const audioPool = new Map();
const streamFailed = new Set();
let activeAudio = null;
let activeFileKey = null;
let activeFadeGain = 1;
let fadingOut = [];
let oggSupportCache = null;

export const BGM_DUCK_GAIN_MULT = 0.42;
export const BGM_DUCK_CUTOFF_MULT = 0.72;

/**
 * Pure bar-quantized adaptive combat music layer controller (unit-tested in Node):
 * - Enters combat layer immediately at the next musical bar boundary (stepIdx % barSteps === 0)
 * - Holds active for `holdMs` after combat ends so brief enemy knockbacks never pump audio
 */
export function createAdaptiveCombatController({ barSteps = 4, holdMs = 3400 } = {}) {
  let targetActive = false;
  let holdUntilMs = 0;
  let live = false;

  return {
    setActive(active, nowMs = Date.now()) {
      if (active) {
        targetActive = true;
        holdUntilMs = nowMs + holdMs;
      } else {
        targetActive = false;
      }
      return this.isWanted(nowMs);
    },
    isWanted(nowMs = Date.now()) {
      return targetActive || nowMs < holdUntilMs;
    },
    onStep(stepIndex, nowMs = Date.now()) {
      if (stepIndex % barSteps === 0) {
        live = this.isWanted(nowMs);
      }
      return live;
    },
    isLive() {
      return live;
    },
    reset() {
      targetActive = false;
      holdUntilMs = 0;
      live = false;
    },
  };
}

const adaptiveCombat = createAdaptiveCombatController({ barSteps: 4, holdMs: 3400 });

function isModalDucked() {
  return duckSources.size > 0;
}

function isStingDuckedAt(nowMs = Date.now()) {
  return nowMs < stingDuckUntilMs;
}

function isBgmDucked(nowMs = Date.now()) {
  return isModalDucked() || isStingDuckedAt(nowMs);
}

function effectiveBgmGain() {
  const p = sfx.getAudioPrefs();
  if (p.muted || hidden) return 0;
  return p.master * p.bgm * (isBgmDucked() ? BGM_DUCK_GAIN_MULT : 1);
}

function supportsOggStream() {
  if (oggSupportCache !== null) return oggSupportCache;
  if (typeof Audio !== 'function' || typeof window === 'undefined') {
    oggSupportCache = false;
    return false;
  }
  try {
    const probe = new Audio();
    const canOpus = probe.canPlayType?.('audio/ogg; codecs="opus"') || '';
    const canOgg = probe.canPlayType?.('audio/ogg') || '';
    oggSupportCache = Boolean(canOpus || canOgg);
  } catch {
    oggSupportCache = false;
  }
  return oggSupportCache;
}

function targetStreamVolume() {
  const g = effectiveBgmGain() * STREAM_MIX_GAIN;
  return Math.max(0, Math.min(1, g));
}

function stopProceduralTimer() {
  if (timer) { clearInterval(timer); timer = null; }
}

function stopFadeTimer() {
  if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
}

function clearFadingOut() {
  for (const item of fadingOut) {
    try {
      item.el.volume = 0;
      item.el.pause();
    } catch { /* ignore */ }
  }
  fadingOut = [];
}

function stepFades() {
  const stepFrac = FADE_STEP_MS / FADE_DURATION_MS;
  const maxVol = targetStreamVolume();
  let stillRunning = false;

  if (activeAudio) {
    if (activeFadeGain < 1) {
      activeFadeGain = Math.min(1, activeFadeGain + stepFrac);
      stillRunning = stillRunning || activeFadeGain < 1;
    }
    try {
      activeAudio.volume = Math.max(0, Math.min(1, maxVol * activeFadeGain));
    } catch { /* ignore */ }
  }

  const nextFading = [];
  for (const item of fadingOut) {
    item.gain = Math.max(0, item.gain - stepFrac);
    try {
      item.el.volume = Math.max(0, Math.min(1, item.baseVol * item.gain));
    } catch { /* ignore */ }
    if (item.gain <= 0.01) {
      try { item.el.pause(); } catch { /* ignore */ }
    } else {
      stillRunning = true;
      nextFading.push(item);
    }
  }
  fadingOut = nextFading;
  if (!stillRunning) stopFadeTimer();
}

function ensureFadeLoop() {
  if (fadeTimer) return;
  fadeTimer = setInterval(stepFades, FADE_STEP_MS);
}

function applyStreamPlaybackRate(el) {
  if (!el) return;
  const battle = currentTrack === 'boss' || currentTrack === 'final_boss';
  const rate = battle && intensity === 'enraged' ? 1.07
    : !battle && adaptiveCombat.isLive() && !isModalDucked() ? 1.035 : 1;
  try {
    if (Math.abs((el.playbackRate || 1) - rate) > 0.005) el.playbackRate = rate;
  } catch { /* ignore */ }
}

function getOrCreateAudio(fileKey) {
  let el = audioPool.get(fileKey);
  if (el) return el;
  el = new Audio(assetUrl(fileKey));
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  el.addEventListener('error', () => {
    streamFailed.add(fileKey);
    if (activeFileKey === fileKey) {
      activeAudio = null;
      activeFileKey = null;
      restartProceduralTimer();
    }
  });
  audioPool.set(fileKey, el);
  return el;
}

function startStreamForTrack(name) {
  const fileKey = BGM_TRACK_FILES[name];
  if (!fileKey || !supportsOggStream() || streamFailed.has(fileKey)) return false;

  const vol = targetStreamVolume();
  if (hidden || !unlocked || vol <= 0.0005) {
    if (activeAudio) {
      try { activeAudio.pause(); } catch { /* ignore */ }
    }
    return true;
  }

  // Same canonical OGG loop already active (e.g. 'lair' <-> 'dungeon'): sync volume/rate smoothly
  if (activeAudio && activeFileKey === fileKey) {
    applyStreamPlaybackRate(activeAudio);
    if (activeAudio.paused) {
      const p = activeAudio.play?.();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          streamFailed.add(fileKey);
          activeAudio = null;
          activeFileKey = null;
          restartProceduralTimer();
        });
      }
    }
    try { activeAudio.volume = vol * activeFadeGain; } catch { /* ignore */ }
    stopProceduralTimer();
    return true;
  }

  // Crossfade out the previous stream element
  if (activeAudio) {
    const prevEl = activeAudio;
    const prevVol = Number.isFinite(prevEl.volume) ? prevEl.volume : vol;
    fadingOut = fadingOut.filter((f) => f.el !== prevEl);
    fadingOut.push({ el: prevEl, gain: 1, baseVol: Math.max(0.01, prevVol) });
  }

  const nextEl = getOrCreateAudio(fileKey);
  fadingOut = fadingOut.filter((f) => f.el !== nextEl);
  activeAudio = nextEl;
  activeFileKey = fileKey;
  activeFadeGain = 0.05;
  applyStreamPlaybackRate(nextEl);
  try {
    nextEl.currentTime = 0;
    nextEl.volume = vol * activeFadeGain;
  } catch { /* ignore */ }

  stopProceduralTimer();
  const playPromise = nextEl.play?.();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      if (activeFileKey === fileKey) {
        streamFailed.add(fileKey);
        activeAudio = null;
        activeFileKey = null;
        restartProceduralTimer();
      }
    });
  }
  ensureFadeLoop();
  return true;
}

function syncStreamState() {
  if (!currentTrack || !TRACKS[currentTrack]) return;
  if (!unlocked) return;
  if (hidden || targetStreamVolume() <= 0.0005) {
    stopProceduralTimer();
    if (activeAudio) {
      try { activeAudio.pause(); } catch { /* ignore */ }
    }
    return;
  }
  if (!startStreamForTrack(currentTrack)) {
    restartProceduralTimer();
  }
}

function playNote(ctx, freq, dur, type, vol, cutoff, delay = 0) {
  if (!ctx || freq <= 0 || vol <= 0.0005) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, now);
  gain.gain.setValueAtTime(0.0005, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0006, now + dur);
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

function currentStepMs(spec) {
  if (intensity === 'enraged' && spec.enragedStepMs) return spec.enragedStepMs;
  return spec.stepMs;
}

function tick() {
  const spec = TRACKS[currentTrack];
  if (!spec || !unlocked) return;
  const volScale = effectiveBgmGain();
  if (volScale <= 0.0005) return;
  const ctx = sfx.getContext();
  if (!ctx || ctx.state !== 'running') return;

  const idx = stepIdx % spec.melody.length;
  const combatLive = (currentTrack === 'field' || currentTrack === 'lair' || currentTrack === 'dungeon')
    ? adaptiveCombat.onStep(idx, Date.now())
    : false;
  const m = spec.melody[idx];
  const h = spec.harmony?.[idx] || 0;
  const b = spec.bass[idx];
  const stepMs = currentStepMs(spec);
  const dur = (stepMs / 1000) * 0.92;
  const baseCutoff = intensity === 'enraged' ? spec.melCutoff * 1.25 : spec.melCutoff;
  const bgmDucked = isBgmDucked();
  const cutoff = bgmDucked ? Math.round(baseCutoff * BGM_DUCK_CUTOFF_MULT) : baseCutoff;
  if (m) playNote(ctx, MIDI_HZ(m), dur, spec.melType, spec.melGain * volScale, cutoff);
  if (h) playNote(ctx, MIDI_HZ(h), dur * 1.65, 'sine', (spec.harmGain || 0.04) * volScale, bgmDucked ? 1120 : 1550);
  if (b) playNote(ctx, MIDI_HZ(b), dur * 1.35, 'sine', spec.bassGain * volScale, 680);
  // Bar-quantized adaptive combat percussion/octave pulse (zero tempo jolt, suppressed when ducked)
  if (combatLive && !bgmDucked) {
    if (b && idx % 2 === 0) {
      playNote(ctx, MIDI_HZ(b + 12), dur * 0.52, 'triangle', 0.042 * volScale, 1450);
    }
    if (idx % 2 === 1 && m) {
      playNote(ctx, MIDI_HZ(m - 12), dur * 0.45, 'triangle', 0.032 * volScale, 1280);
    }
  }
  stepIdx = (stepIdx + 1) % spec.melody.length;
}

function restartProceduralTimer() {
  stopProceduralTimer();
  const spec = TRACKS[currentTrack];
  if (!spec || hidden || !unlocked) return;
  if (effectiveBgmGain() <= 0.0005) return;
  timer = setInterval(tick, currentStepMs(spec));
}

function restartPlayback() {
  if (!currentTrack || !TRACKS[currentTrack]) {
    stopProceduralTimer();
    return;
  }
  if (!unlocked) return;
  if (hidden || effectiveBgmGain() <= 0.0005) {
    stopProceduralTimer();
    if (activeAudio) {
      try { activeAudio.pause(); } catch { /* ignore */ }
    }
    return;
  }
  if (!startStreamForTrack(currentTrack)) {
    restartProceduralTimer();
  }
}

function unlockOnGesture() {
  if (unlocked) return;
  unlocked = true;
  sfx.getContext();
  restartPlayback();
}

if (typeof document !== 'undefined') {
  const once = { passive: true };
  document.addEventListener('pointerdown', unlockOnGesture, once);
  document.addEventListener('keydown', unlockOnGesture, once);
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState === 'hidden';
    if (hidden) {
      stopProceduralTimer();
      if (activeAudio) {
        try { activeAudio.pause(); } catch { /* ignore */ }
      }
    } else {
      restartPlayback();
    }
  });
  document.addEventListener('pyquest:audio', () => restartPlayback());
}

export const bgm = {
  setTrack(name) {
    if (!TRACKS[name]) return;
    if (name === 'title') foley.stopAmbience();
    if (fanfareDelayTimer) { clearTimeout(fanfareDelayTimer); fanfareDelayTimer = null; }
    intensity = 'normal';
    if (currentTrack === name) { restartPlayback(); return; }
    currentTrack = name;
    stepIdx = 0;
    adaptiveCombat.reset();
    restartPlayback();
  },
  setIntensity(level = 'normal') {
    const next = level === 'enraged' ? 'enraged' : 'normal';
    if (intensity === next) return;
    intensity = next;
    applyStreamPlaybackRate(activeAudio);
    if (!activeAudio) restartProceduralTimer();
  },
  getIntensity() { return intensity; },
  playVictoryFanfare(resumeTrack = 'victory') {
    foley.stopAmbience();
    stopProceduralTimer();
    if (activeAudio) {
      try { activeAudio.pause(); } catch { /* ignore */ }
      activeAudio = null;
      activeFileKey = null;
    }
    clearFadingOut();
    if (fanfareDelayTimer) { clearTimeout(fanfareDelayTimer); fanfareDelayTimer = null; }
    intensity = 'normal';
    const volScale = effectiveBgmGain();
    const ctx = sfx.getContext();
    if (ctx && ctx.state === 'running' && volScale > 0.0005) {
      // Rising 6-note Link's Awakening–style triumph brass-chime arpeggio
      const notes = [60, 64, 67, 72, 76, 79];
      notes.forEach((midi, i) => {
        const last = i === notes.length - 1;
        playNote(ctx, MIDI_HZ(midi), last ? 0.65 : 0.16, 'triangle', 0.12 * volScale, 3200, i * 0.11);
        if (last) playNote(ctx, MIDI_HZ(72), 0.65, 'sine', 0.08 * volScale, 2400, i * 0.11);
      });
    }
    if (resumeTrack && TRACKS[resumeTrack]) {
      currentTrack = resumeTrack;
      stepIdx = 0;
      fanfareDelayTimer = setTimeout(() => {
        fanfareDelayTimer = null;
        restartPlayback();
      }, 1050);
    }
  },
  setModalDucked(source = 'modal', active = false) {
    const key = String(source || 'modal');
    if (active) duckSources.add(key);
    else duckSources.delete(key);
    foley.setDucked(isModalDucked());
    syncStreamState();
    return isModalDucked();
  },
  isDucked() {
    return isModalDucked();
  },
  duckForSting(durationMs = 1450, nowMs = Date.now()) {
    const dur = Math.max(0, Number(durationMs) || 0);
    if (dur <= 0) return false;
    stingDuckUntilMs = Math.max(stingDuckUntilMs, nowMs + dur);
    syncStreamState();
    if (stingRestoreTimer) clearTimeout(stingRestoreTimer);
    if (typeof setTimeout === 'function' && activeAudio) {
      stingRestoreTimer = setTimeout(() => {
        stingRestoreTimer = null;
        syncStreamState();
      }, dur + 25);
    }
    return true;
  },
  isStingDucked(nowMs = Date.now()) {
    return isStingDuckedAt(nowMs);
  },
  clearModalDucking() {
    duckSources.clear();
    stingDuckUntilMs = 0;
    if (stingRestoreTimer) { clearTimeout(stingRestoreTimer); stingRestoreTimer = null; }
    foley.setDucked(false);
    syncStreamState();
  },
  setCombatActive(active, nowMs = Date.now()) {
    const wanted = adaptiveCombat.setActive(Boolean(active), nowMs);
    if (activeAudio && wanted !== adaptiveCombat.isLive() && (currentTrack === 'field' || currentTrack === 'dungeon')) {
      // Match the rendered 4/4 tracks, not the procedural fallback's step duration.
      const bpm = currentTrack === 'field' ? 120 : 94;
      const step = Math.floor(activeAudio.currentTime * bpm / 60);
      if (adaptiveCombat.onStep(step, nowMs) === wanted) applyStreamPlaybackRate(activeAudio);
    }
    return wanted;
  },
  isCombatLayerLive() {
    return adaptiveCombat.isLive();
  },
  resetCombatLayer() {
    adaptiveCombat.reset();
  },
  current() { return currentTrack; },
  currentTrackFile() { return currentTrack ? (BGM_TRACK_FILES[currentTrack] || null) : null; },
  isStreamActive() { return Boolean(activeAudio && !activeAudio.paused); },
  stop() {
    currentTrack = null;
    intensity = 'normal';
    duckSources.clear();
    stingDuckUntilMs = 0;
    foley.setDucked(false);
    foley.stopAmbience();
    adaptiveCombat.reset();
    stopProceduralTimer();
    stopFadeTimer();
    clearFadingOut();
    if (activeAudio) {
      try {
        activeAudio.volume = 0;
        activeAudio.pause();
      } catch { /* ignore */ }
      activeAudio = null;
      activeFileKey = null;
    }
    if (fanfareDelayTimer) { clearTimeout(fanfareDelayTimer); fanfareDelayTimer = null; }
    if (stingRestoreTimer) { clearTimeout(stingRestoreTimer); stingRestoreTimer = null; }
  },
};

foley.setStingHook((durationMs) => bgm.duckForSting(durationMs));
