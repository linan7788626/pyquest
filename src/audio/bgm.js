// ============================================================
// Procedural Soft-Fantasy WebAudio BGM Engine (0 KB asset footprint)
// Four gentle loopable pentatonic/modal themes:
//   - title : starry celesta & harp arpeggio
//   - field : warm Link's Awakening pastoral flute + harp pluck
//   - lair  : muted mysterious cavern pad + low pizzicato pulse
//   - boss  : energetic rhythmic timpani + bright melody
// Auto-pauses when tab is hidden; respects pyquest:audio prefs.
// ============================================================
import { sfx } from './sfx.js';

const MIDI_HZ = (m) => 440 * (2 ** ((m - 69) / 12));

const TRACKS = {
  title: {
    stepMs: 360,
    melody: [72, 76, 79, 84, 79, 76, 74, 79, 72, 76, 81, 84, 79, 74, 72, 0],
    bass: [48, 0, 0, 0, 52, 0, 0, 0, 53, 0, 0, 0, 55, 0, 0, 0],
    melType: 'sine',
    melCutoff: 2400,
    melGain: 0.08,
    bassGain: 0.07,
  },
  field: {
    stepMs: 260,
    melody: [67, 72, 74, 76, 79, 76, 74, 72, 69, 72, 74, 72, 67, 0, 69, 72],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 45, 0, 52, 0, 43, 0, 47, 0],
    melType: 'triangle',
    melCutoff: 1900,
    melGain: 0.085,
    bassGain: 0.075,
  },
  lair: {
    stepMs: 340,
    melody: [64, 0, 67, 69, 64, 0, 62, 0, 60, 0, 64, 67, 62, 0, 59, 0],
    bass: [40, 0, 0, 43, 45, 0, 0, 43, 36, 0, 0, 40, 38, 0, 35, 0],
    melType: 'sine',
    melCutoff: 1200,
    melGain: 0.075,
    bassGain: 0.085,
  },
  boss: {
    stepMs: 185,
    melody: [69, 72, 76, 72, 79, 76, 74, 72, 69, 72, 74, 76, 81, 79, 76, 74],
    bass: [45, 45, 52, 45, 48, 48, 55, 48, 41, 41, 48, 41, 43, 43, 50, 43],
    melType: 'triangle',
    melCutoff: 2300,
    melGain: 0.095,
    bassGain: 0.095,
  },
};

let currentTrack = null;
let stepIdx = 0;
let timer = null;
let hidden = false;
let unlocked = false;

function effectiveBgmGain() {
  const p = sfx.getAudioPrefs();
  if (p.muted || hidden) return 0;
  return p.master * p.bgm;
}

function playNote(ctx, freq, dur, type, vol, cutoff) {
  if (!ctx || freq <= 0 || vol <= 0.0005) return;
  const now = ctx.currentTime;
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

function tick() {
  const spec = TRACKS[currentTrack];
  if (!spec || !unlocked) return;
  const volScale = effectiveBgmGain();
  if (volScale <= 0.0005) return;
  const ctx = sfx.getContext();
  if (!ctx || ctx.state !== 'running') return;

  const m = spec.melody[stepIdx % spec.melody.length];
  const b = spec.bass[stepIdx % spec.bass.length];
  const dur = (spec.stepMs / 1000) * 0.92;
  if (m) playNote(ctx, MIDI_HZ(m), dur, spec.melType, spec.melGain * volScale, spec.melCutoff);
  if (b) playNote(ctx, MIDI_HZ(b), dur * 1.35, 'sine', spec.bassGain * volScale, 680);
  stepIdx = (stepIdx + 1) % spec.melody.length;
}

function restartTimer() {
  if (timer) { clearInterval(timer); timer = null; }
  const spec = TRACKS[currentTrack];
  if (!spec || hidden || !unlocked) return;
  if (effectiveBgmGain() <= 0.0005) return;
  timer = setInterval(tick, spec.stepMs);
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
    if (currentTrack === name) { restartTimer(); return; }
    currentTrack = name;
    stepIdx = 0;
    restartTimer();
  },
  current() { return currentTrack; },
  stop() {
    currentTrack = null;
    if (timer) { clearInterval(timer); timer = null; }
  },
};
