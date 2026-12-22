// ============================================================
// Procedural Soft-Fantasy WebAudio BGM Engine (0 KB asset footprint)
// Link's Awakening–inspired warm pentatonic/modal themes with
// harmonic chord pads, dynamic Boss Phase-2 tempo boost, and
// a rising Boss Victory Fanfare arpeggio.
// ============================================================
import { sfx } from './sfx.js';
import { foley } from './foley.js';

const MIDI_HZ = (m) => 440 * (2 ** ((m - 69) / 12));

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
};

let currentTrack = null;
let intensity = 'normal';
let stepIdx = 0;
let timer = null;
let fanfareDelayTimer = null;
let hidden = false;
let unlocked = false;
const duckSources = new Set();
let stingDuckUntilMs = 0;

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
  const combatLive = (currentTrack === 'field' || currentTrack === 'lair')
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

function restartTimer() {
  if (timer) { clearInterval(timer); timer = null; }
  const spec = TRACKS[currentTrack];
  if (!spec || hidden || !unlocked) return;
  if (effectiveBgmGain() <= 0.0005) return;
  timer = setInterval(tick, currentStepMs(spec));
}

function unlockOnGesture() {
  if (unlocked) return;
  unlocked = true;
  sfx.getContext();
  restartTimer();
}

if (typeof document !== 'undefined') {
  const once = { passive: true };
  document.addEventListener('pointerdown', unlockOnGesture, once);
  document.addEventListener('keydown', unlockOnGesture, once);
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState === 'hidden';
    if (hidden && timer) { clearInterval(timer); timer = null; }
    else if (!hidden) restartTimer();
  });
  document.addEventListener('pyquest:audio', () => restartTimer());
}

export const bgm = {
  setTrack(name) {
    if (!TRACKS[name]) return;
    if (name === 'title') foley.stopAmbience();
    if (fanfareDelayTimer) { clearTimeout(fanfareDelayTimer); fanfareDelayTimer = null; }
    intensity = 'normal';
    if (currentTrack === name) { restartTimer(); return; }
    currentTrack = name;
    stepIdx = 0;
    adaptiveCombat.reset();
    restartTimer();
  },
  setIntensity(level = 'normal') {
    const next = level === 'enraged' ? 'enraged' : 'normal';
    if (intensity === next) return;
    intensity = next;
    restartTimer();
  },
  getIntensity() { return intensity; },
  playVictoryFanfare(resumeTrack = 'title') {
    foley.stopAmbience();
    if (timer) { clearInterval(timer); timer = null; }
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
        restartTimer();
      }, 1150);
    }
  },
  setModalDucked(source = 'modal', active = false) {
    const key = String(source || 'modal');
    if (active) duckSources.add(key);
    else duckSources.delete(key);
    foley.setDucked(isModalDucked());
    return isModalDucked();
  },
  isDucked() {
    return isModalDucked();
  },
  duckForSting(durationMs = 1450, nowMs = Date.now()) {
    const dur = Math.max(0, Number(durationMs) || 0);
    if (dur <= 0) return false;
    stingDuckUntilMs = Math.max(stingDuckUntilMs, nowMs + dur);
    return true;
  },
  isStingDucked(nowMs = Date.now()) {
    return isStingDuckedAt(nowMs);
  },
  clearModalDucking() {
    duckSources.clear();
    stingDuckUntilMs = 0;
    foley.setDucked(false);
  },
  setCombatActive(active, nowMs = Date.now()) {
    return adaptiveCombat.setActive(Boolean(active), nowMs);
  },
  isCombatLayerLive() {
    return adaptiveCombat.isLive();
  },
  resetCombatLayer() {
    adaptiveCombat.reset();
  },
  current() { return currentTrack; },
  stop() {
    currentTrack = null;
    intensity = 'normal';
    duckSources.clear();
    stingDuckUntilMs = 0;
    foley.setDucked(false);
    foley.stopAmbience();
    adaptiveCombat.reset();
    if (timer) { clearInterval(timer); timer = null; }
    if (fanfareDelayTimer) { clearTimeout(fanfareDelayTimer); fanfareDelayTimer = null; }
  },
};

foley.setStingHook((durationMs) => bgm.duckForSting(durationMs));
