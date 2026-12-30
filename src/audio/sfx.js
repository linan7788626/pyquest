// ============================================================
// Soft-Fantasy WebAudio SFX Synthesizer + Hybrid Opus Foley Layer
// Warm filtered acoustic/fantasy timbres (harp, marimba, airy whoosh,
// crystalline chime) layered with decoded Opus-in-OGG foley one-shots
// + persistent classroom-friendly volume prefs.
// ============================================================
import { foley } from './foley.js';

const AUDIO_KEY = 'pyquest:audio';
const DEFAULT_PREFS = { muted: false, master: 0.55, bgm: 0.35, sfx: 0.7 };

let ctx = null;
const prefs = { ...DEFAULT_PREFS };
try {
  const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(AUDIO_KEY) : null;
  if (raw) {
    const parsed = JSON.parse(raw);
    if (typeof parsed.muted === 'boolean') prefs.muted = parsed.muted;
    for (const k of ['master', 'bgm', 'sfx']) {
      if (typeof parsed[k] === 'number' && Number.isFinite(parsed[k])) {
        prefs[k] = Math.max(0, Math.min(1, parsed[k]));
      }
    }
  }
} catch { /* ignore storage errors */ }

function savePrefs() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(AUDIO_KEY, JSON.stringify(prefs));
  } catch { /* ignore */ }
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:audio', { detail: { ...prefs } }));
  }
}

function sfxGain(vol) {
  return vol * prefs.master * prefs.sfx;
}

function ensure() {
  if (!ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Warm low-pass-filtered acoustic note (harp / marimba / bell envelope) */
function softTone(freq, dur = 0.14, { type = 'triangle', vol = 0.14, slide = 0, delay = 0, cutoff = 2400, attack = 0.008 } = {}) {
  const g = sfxGain(vol);
  if (prefs.muted || g <= 0.0005) return;
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.45), t0 + dur);
  gain.gain.setValueAtTime(0.0005, t0);
  gain.gain.linearRampToValueAtTime(g, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(filter).connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/** Filtered airy noise burst (sword whoosh, dash puff, stone rumble) */
function softNoise(dur = 0.1, { vol = 0.12, freq = 1400, q = 1.1, filterType = 'bandpass', delay = 0 } = {}) {
  const g = sfxGain(vol);
  if (prefs.muted || g <= 0.0005) return;
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.sin((i / len) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, t0);
  filter.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(g, t0);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t0);
}

/** Subtle pitch/cutoff micro-variation to prevent repetitive "machine-gun" SFX fatigue */
export function jitter(val, pct = 0.05) {
  return val * (1 + (Math.random() * 2 - 1) * pct);
}

/** 8 Distinct Nintendo/Octopath speaker voice timbre profiles with harmonic overtones */
export const SPEAKER_VOICES = Object.freeze({
  default:    Object.freeze({ freq: 540, type: 'sine',     vol: 0.064, cutoff: 1950, dur: 0.045, slide: 42,  overtone: 1.5 }),
  elder:      Object.freeze({ freq: 345, type: 'triangle', vol: 0.072, cutoff: 1350, dur: 0.062, slide: 28,  overtone: 2.0 }),
  villager:   Object.freeze({ freq: 660, type: 'sine',     vol: 0.064, cutoff: 2400, dur: 0.040, slide: 68,  overtone: 1.5 }),
  shopkeeper: Object.freeze({ freq: 720, type: 'triangle', vol: 0.062, cutoff: 2650, dur: 0.042, slide: 80,  overtone: 2.0 }),
  blacksmith: Object.freeze({ freq: 290, type: 'triangle', vol: 0.075, cutoff: 1180, dur: 0.056, slide: -18, overtone: 1.5 }),
  guard:      Object.freeze({ freq: 440, type: 'triangle', vol: 0.068, cutoff: 1750, dur: 0.048, slide: 22,  overtone: 1.5 }),
  hero:       Object.freeze({ freq: 585, type: 'sine',     vol: 0.066, cutoff: 2200, dur: 0.042, slide: 54,  overtone: 2.0 }),
  boss:       Object.freeze({ freq: 210, type: 'sawtooth', vol: 0.056, cutoff: 780,  dur: 0.072, slide: -42, overtone: 0.5 }),
  tablet:     Object.freeze({ freq: 840, type: 'sine',     vol: 0.058, cutoff: 3300, dur: 0.052, slide: 110, overtone: 2.0 }),
});

export const sfx = {
  swing: (step = 1) => {
    const pitch = (step === 3 ? 1.26 : step === 2 ? 1.12 : 1.0) * jitter(1, 0.045);
    if (!foley.play('slash', { vol: step === 3 ? 0.56 : 0.46, rateJitter: 0.06 })) {
      softNoise(step === 3 ? 0.14 : 0.11, { vol: step === 3 ? 0.18 : 0.16, freq: Math.round(1550 * pitch), q: 1.4 });
    }
    softTone(Math.round(420 * pitch), 0.08, { type: 'sine', vol: 0.065, slide: -180, cutoff: 1600 });
    if (step === 3) {
      softTone(Math.round(jitter(880, 0.03)), 0.16, { type: 'triangle', vol: 0.09, delay: 0.03, cutoff: 3400 });
    }
  },
  step: (indoor = false) => {
    softNoise(0.035, {
      vol: jitter(0.032, 0.12),
      freq: Math.round(jitter(indoor ? 620 : 1080, 0.06)),
      q: 0.9,
      filterType: 'bandpass',
    });
  },
  dash: () => {
    if (!foley.play('dash', { vol: 0.48, rateJitter: 0.05 })) {
      softNoise(0.15, { vol: 0.15, freq: Math.round(jitter(950, 0.05)), q: 0.9 });
    }
    softTone(Math.round(jitter(310, 0.04)), 0.11, { type: 'triangle', vol: 0.08, slide: 180, cutoff: 1500 });
  },
  chargeReady: () => {
    if (!foley.play('charge_ready', { vol: 0.50, rateJitter: 0.03 })) {
      softTone(1174.66, 0.12, { type: 'sine', vol: 0.09, cutoff: 3600 });
      softTone(1567.98, 0.15, { type: 'triangle', vol: 0.08, delay: 0.05, cutoff: 4000 });
    }
  },
  bossRoar: (pan = 0) => {
    if (!foley.play('boss_roar', { vol: 0.56, rateJitter: 0.04, pan })) {
      softNoise(0.30, { vol: 0.13, freq: 180, filterType: 'lowpass' });
      softTone(135, 0.34, { type: 'sawtooth', vol: 0.11, slide: -65, cutoff: 640 });
    }
  },
  skillCast: () => {
    softNoise(0.16, { vol: 0.14, freq: 1800, q: 1.5 });
    softTone(523.25, 0.18, { type: 'triangle', vol: 0.13, cutoff: 2800 });
    softTone(783.99, 0.22, { type: 'sine', vol: 0.12, delay: 0.06, cutoff: 3200 });
    softTone(1046.5, 0.28, { type: 'triangle', vol: 0.1, delay: 0.11, cutoff: 3600 });
  },
  hitEnemy: (pan = 0) => {
    if (!foley.play('hit', { vol: 0.52, rateJitter: 0.06, pan })) {
      softNoise(0.05, { vol: 0.12, freq: Math.round(jitter(2200, 0.06)), q: 1.0 });
    }
    softTone(Math.round(jitter(190, 0.06)), 0.09, { type: 'triangle', vol: 0.14, slide: -100, cutoff: Math.round(jitter(950, 0.06)) });
  },
  enemyDie: () => {
    softTone(320, 0.16, { type: 'triangle', vol: 0.14, slide: -180, cutoff: 1400 });
    softNoise(0.12, { vol: 0.09, freq: 1100, delay: 0.03 });
  },
  hurt: () => {
    softTone(165, 0.22, { type: 'triangle', vol: 0.19, slide: -70, cutoff: 750 });
    softTone(124, 0.2, { type: 'sawtooth', vol: 0.07, slide: -45, cutoff: 520 });
  },
  die: () => {
    foley.notifySting(1500);
    if (!foley.playSting('sting_game_over', { vol: 0.50, duckMs: 1500 })) {
      softTone(349.2, 0.22, { type: 'triangle', vol: 0.14, cutoff: 1400 });
      softTone(293.7, 0.26, { type: 'triangle', vol: 0.13, delay: 0.18, cutoff: 1100 });
      softTone(220.0, 0.48, { type: 'sine', vol: 0.14, delay: 0.38, cutoff: 900 });
    }
  },
  gameOver: () => {
    foley.notifySting(1500);
    foley.playSting('sting_game_over', { vol: 0.54, duckMs: 1500 });
  },
  victoryClear: () => {
    foley.notifySting(1650);
    if (!foley.playSting('sting_victory_clear', { vol: 0.58, duckMs: 1650 })) {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        softTone(f, i === 4 ? 0.45 : 0.13, { type: 'triangle', vol: 0.12, delay: i * 0.09, cutoff: 3800 });
      });
    }
  },
  pickup: () => {
    foley.play('gem', { vol: 0.44, rateJitter: 0.04 });
    softTone(659.25, 0.14, { type: 'triangle', vol: 0.11, cutoff: 3200 });
    softTone(987.77, 0.22, { type: 'sine', vol: 0.11, delay: 0.07, cutoff: 3600 });
  },
  heal: () => {
    softTone(523.25, 0.16, { type: 'sine', vol: 0.13, cutoff: 2600 });
    softTone(659.25, 0.18, { type: 'sine', vol: 0.12, delay: 0.07, cutoff: 2800 });
    softTone(783.99, 0.26, { type: 'triangle', vol: 0.12, delay: 0.14, cutoff: 3000 });
  },
  correct: () => {
    softTone(523.25, 0.16, { type: 'triangle', vol: 0.14, cutoff: 2600 });
    softTone(659.25, 0.16, { type: 'triangle', vol: 0.14, delay: 0.09, cutoff: 2800 });
    softTone(783.99, 0.2, { type: 'triangle', vol: 0.14, delay: 0.18, cutoff: 3200 });
    softTone(1046.5, 0.34, { type: 'sine', vol: 0.12, delay: 0.27, cutoff: 3600 });
  },
  wrong: () => {
    softTone(233, 0.16, { type: 'triangle', vol: 0.14, slide: -25, cutoff: 900 });
    softTone(185, 0.28, { type: 'triangle', vol: 0.14, slide: -30, delay: 0.14, cutoff: 760 });
  },
  talk: (profile = 'default', syllableIdx = 0) => {
    const spec = SPEAKER_VOICES[profile] || SPEAKER_VOICES.default;
    // Expressive melodic syllable inflection contour (avoids robotic flat monotone!)
    const contour = [1.0, 1.05, 0.97, 1.08, 1.01, 0.95][Math.abs(syllableIdx | 0) % 6];
    const baseFreq = Math.round(jitter(spec.freq * contour, 0.038));
    softTone(baseFreq, spec.dur, {
      type: spec.type,
      vol: spec.vol,
      slide: spec.slide,
      cutoff: spec.cutoff,
      attack: 0.004,
    });
    if (spec.overtone) {
      softTone(Math.round(baseFreq * spec.overtone), spec.dur * 0.72, {
        type: 'sine',
        vol: spec.vol * 0.28,
        cutoff: Math.min(4200, spec.cutoff * 1.4),
        attack: 0.004,
      });
    }
  },
  doorStep: () => {
    if (!foley.play('door', { vol: 0.44, rateJitter: 0.03 })) {
      softNoise(0.06, { vol: 0.07, freq: 720, q: 1.0 });
    }
    softTone(330, 0.09, { type: 'triangle', vol: 0.09, slide: 90, cutoff: 1800 });
  },
  openGate: () => {
    foley.play('door', { vol: 0.56, rateJitter: 0.02 });
    softNoise(0.42, { vol: 0.12, freq: 240, q: 0.8, filterType: 'lowpass' });
    softTone(130.8, 0.45, { type: 'triangle', vol: 0.13, slide: 40, cutoff: 620 });
    softTone(392.0, 0.3, { type: 'sine', vol: 0.09, delay: 0.18, cutoff: 2000 });
  },
  shieldBreak: () => {
    softNoise(0.24, { vol: 0.15, freq: 2800, q: 1.6 });
    [1318.5, 1046.5, 880, 659.25].forEach((f, i) => {
      softTone(f, 0.24, { type: 'sine', vol: 0.12, delay: i * 0.045, cutoff: 4200 });
    });
  },
  bossDie: () => {
    softNoise(0.32, { vol: 0.15, freq: 380, filterType: 'lowpass' });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      softTone(f, 0.38, { type: 'triangle', vol: 0.14, delay: i * 0.11, cutoff: 3400 });
    });
  },
  chestOpen: () => {
    foley.notifySting(1500);
    foley.play('chest', { vol: 0.32, rateJitter: 0.02 });
    if (!foley.playSting('sting_item_fanfare', { vol: 0.54, duckMs: 1500 })) {
      // Classic Zelda rising treasure fanfare fallback
      const notes = [440, 493.88, 554.37, 587.33, 880];
      notes.forEach((f, i) => {
        softTone(f, i === 4 ? 0.45 : 0.13, { type: 'triangle', vol: 0.12, delay: i * 0.085, cutoff: 3600 });
      });
      softTone(1108.73, 0.42, { type: 'sine', vol: 0.09, delay: 0.36, cutoff: 4000 });
    }
  },
  resonance: () => {
    softNoise(0.2, { vol: 0.13, freq: 2400, q: 1.3 });
    [587.33, 880, 1174.66, 1479.98].forEach((f, i) => {
      softTone(f, 0.34, { type: 'sine', vol: 0.12, delay: i * 0.045, cutoff: 4200 });
    });
  },
  shieldRaise: () => {
    softTone(420, 0.07, { type: 'triangle', vol: 0.1, slide: 75, cutoff: 1900 });
  },
  shieldBlock: () => {
    if (!foley.play('block', { vol: 0.54, rateJitter: 0.04 })) {
      softNoise(0.08, { vol: 0.12, freq: 2400, q: 1.5 });
    }
    softTone(784, 0.14, { type: 'triangle', vol: 0.11, slide: 120, cutoff: 3400 });
    softTone(1174.66, 0.12, { type: 'sine', vol: 0.08, delay: 0.03, cutoff: 3800 });
  },
  pushScrape: () => {
    softNoise(0.09, { vol: jitter(0.07, 0.1), freq: Math.round(jitter(420, 0.06)), q: 0.9, filterType: 'lowpass' });
  },
  bombFuse: () => {
    if (!foley.play('fuse', { vol: 0.46, rateJitter: 0.03 })) {
      softNoise(0.24, { vol: 0.09, freq: 3200, q: 1.8 });
      softTone(980, 0.18, { type: 'sine', vol: 0.06, slide: 420, cutoff: 3800 });
    }
  },
  bombBlast: (pan = 0) => {
    if (!foley.play('boom', { vol: 0.62, rateJitter: 0.04, pan })) {
      softNoise(0.3, { vol: 0.16, freq: 220, q: 0.8, filterType: 'lowpass' });
    }
    softTone(110, 0.28, { type: 'triangle', vol: 0.14, slide: -55, cutoff: 540 });
    softTone(310, 0.16, { type: 'sine', vol: 0.07, delay: 0.05, slide: -140, cutoff: 1600 });
  },
  liftBarrel: () => {
    softNoise(0.06, { vol: 0.06, freq: 520, q: 0.9, filterType: 'lowpass' });
    softTone(240, 0.12, { type: 'triangle', vol: 0.12, slide: 130, cutoff: 1400 });
  },
  throwBarrel: () => {
    softNoise(0.1, { vol: 0.1, freq: 1200, q: 1.1 });
    softTone(380, 0.12, { type: 'triangle', vol: 0.11, slide: -150, cutoff: 1700 });
  },
  spikeSnap: () => {
    softNoise(0.05, { vol: 0.075, freq: 3100, q: 1.8 });
    softTone(920, 0.06, { type: 'triangle', vol: 0.07, slide: 160, cutoff: 3400 });
  },
  potionDrink: () => {
    [587.33, 783.99, 1174.66].forEach((f, i) => {
      softTone(f, 0.18, { type: 'sine', vol: 0.12, delay: i * 0.055, cutoff: 3600 });
    });
  },
  secretDiscover: () => {
    foley.notifySting(1250);
    if (!foley.playSting('sting_puzzle_secret', { vol: 0.56, duckMs: 1250 })) {
      foley.play('key', { vol: 0.48, rateJitter: 0.02 });
      // Classic 5-note warm celesta/harp secret-discovery stinger fallback
      const notes = [783.99, 880.0, 987.77, 1244.51, 1318.51];
      notes.forEach((f, i) => {
        const last = i === notes.length - 1;
        softTone(f, last ? 0.42 : 0.14, { type: last ? 'sine' : 'triangle', vol: 0.10, delay: i * 0.072, cutoff: 3800 });
      });
    }
  },
  puzzleSecret: () => {
    foley.notifySting(1250);
    if (!foley.playSting('sting_puzzle_secret', { vol: 0.56, duckMs: 1250 })) {
      const notes = [783.99, 739.99, 622.25, 440.0, 415.3, 659.25, 830.61, 1046.5];
      notes.forEach((f, i) => {
        const last = i === notes.length - 1;
        softTone(f, last ? 0.38 : 0.12, { type: last ? 'sine' : 'triangle', vol: 0.10, delay: i * 0.085, cutoff: 3800 });
      });
    }
  },
  bossIntro: () => {
    foley.notifySting(1450);
    if (!foley.playSting('sting_boss_intro', { vol: 0.60, duckMs: 1450 })) {
      softTone(146.83, 0.36, { type: 'sawtooth', vol: 0.10, cutoff: 820 });
      softTone(220.0, 0.36, { type: 'triangle', vol: 0.10, delay: 0.04, cutoff: 1200 });
      softTone(116.54, 0.58, { type: 'sawtooth', vol: 0.12, delay: 0.38, cutoff: 760 });
      softTone(277.18, 0.52, { type: 'triangle', vol: 0.10, delay: 0.40, cutoff: 1800 });
    }
  },
  innRest: () => {
    foley.notifySting(1550);
    if (!foley.playSting('sting_inn_rest', { vol: 0.56, duckMs: 1550 })) {
      const notes = [349.23, 440.0, 523.25, 659.25, 698.46];
      notes.forEach((f, i) => {
        const last = i === notes.length - 1;
        softTone(f, last ? 0.52 : 0.20, { type: 'sine', vol: 0.11, delay: i * 0.12, cutoff: 3200 });
      });
    }
  },
  jumpFeather: () => {
    if (!foley.play('jump', { vol: 0.48, rateJitter: 0.05 })) {
      softTone(360, 0.11, { type: 'triangle', vol: 0.10, slide: 760, cutoff: 3200 });
    }
    softTone(720, 0.08, { type: 'sine', vol: 0.06, slide: 1080, delay: 0.03, cutoff: 3600 });
  },
  swimStroke: () => {
    if (!foley.play('swim', { vol: 0.40, rateJitter: 0.06 })) {
      softNoise(0.11, { vol: 0.07, freq: Math.round(jitter(920, 0.08)), q: 0.8, filterType: 'bandpass' });
    }
  },
  bowShoot: () => {
    if (!foley.play('bow', { vol: 0.50, rateJitter: 0.05 })) {
      softNoise(0.035, { vol: 0.06, freq: 2600, q: 1.5 });
      softTone(240, 0.07, { type: 'triangle', vol: 0.10, slide: 120, cutoff: 2600 });
    }
    softTone(920, 0.10, { type: 'sine', vol: 0.06, slide: 1480, delay: 0.02, cutoff: 4200 });
  },
  brazierIgnite: () => {
    softNoise(0.11, { vol: 0.09, freq: 1400, q: 0.9 });
    softTone(220, 0.16, { type: 'triangle', vol: 0.09, slide: 460, cutoff: 2800 });
    softTone(587.33, 0.15, { type: 'sine', vol: 0.08, delay: 0.06, cutoff: 3600 });
    softTone(880.0, 0.22, { type: 'sine', vol: 0.07, delay: 0.12, cutoff: 3800 });
  },
  spinReady: () => {
    softTone(880, 0.09, { type: 'sine', vol: 0.09, slide: 1318.5, cutoff: 4200 });
    softTone(1318.5, 0.14, { type: 'triangle', vol: 0.08, delay: 0.045, cutoff: 4400 });
  },
  spinSlash: () => {
    if (!foley.play('spin', { vol: 0.56, rateJitter: 0.04 })) {
      softNoise(0.18, { vol: 0.14, freq: 1950, q: 1.2 });
    }
    softTone(320, 0.20, { type: 'triangle', vol: 0.12, slide: 580, cutoff: 3600 });
    softTone(660, 0.16, { type: 'sine', vol: 0.09, delay: 0.04, slide: -220, cutoff: 3800 });
  },
  boomerangThrow: (pan = 0) => {
    if (!foley.play('boomerang', { vol: 0.52, rateJitter: 0.05, pan })) {
      softTone(Math.round(jitter(420, 0.05)), 0.07, { type: 'triangle', vol: 0.09, slide: 200, cutoff: 2800 });
      softTone(Math.round(jitter(620, 0.05)), 0.07, { type: 'triangle', vol: 0.09, delay: 0.06, slide: -220, cutoff: 2800 });
    }
    softTone(Math.round(jitter(440, 0.05)), 0.08, { type: 'sine', vol: 0.06, delay: 0.12, slide: 220, cutoff: 3200 });
  },
  potSmash: (pan = 0) => {
    if (!foley.play('pot_smash', { vol: 0.55, rateJitter: 0.06, pan })) {
      softNoise(0.08, { vol: 0.11, freq: Math.round(jitter(2600, 0.06)), q: 1.4 });
      softTone(Math.round(jitter(620, 0.05)), 0.07, { type: 'square', vol: 0.07, slide: -400, cutoff: 2400 });
    }
    softTone(Math.round(jitter(980, 0.05)), 0.09, { type: 'triangle', vol: 0.08, delay: 0.02, slide: -600, cutoff: 3200 });
  },
  floorCrumble: (pan = 0) => {
    if (!foley.play('floor_crumble', { vol: 0.56, rateJitter: 0.04, pan })) {
      softNoise(0.18, { vol: 0.11, freq: 420, q: 0.9, filterType: 'lowpass' });
      softTone(165, 0.16, { type: 'sawtooth', vol: 0.08, slide: -93, cutoff: 680 });
    }
    softTone(120, 0.20, { type: 'triangle', vol: 0.09, delay: 0.04, slide: -72, cutoff: 520 });
  },
  switchTick: () => {
    softTone(880, 0.06, { type: 'triangle', vol: 0.09, slide: 295, cutoff: 3400 });
    softTone(1319, 0.08, { type: 'sine', vol: 0.08, delay: 0.05, cutoff: 3800 });
  },
  mimicChomp: (pan = 0) => {
    if (!foley.play('mimic_chomp', { vol: 0.56, rateJitter: 0.05, pan })) {
      softNoise(0.08, { vol: 0.10, freq: 1100, q: 1.0 });
      softTone(320, 0.09, { type: 'sawtooth', vol: 0.10, slide: -180, cutoff: 1500 });
    }
    softTone(540, 0.11, { type: 'square', vol: 0.07, delay: 0.05, slide: -330, cutoff: 1800 });
  },
  toggleMute: () => { prefs.muted = !prefs.muted; savePrefs(); return prefs.muted; },
  isMuted: () => prefs.muted,
  setMuted: (m) => { prefs.muted = !!m; savePrefs(); return prefs.muted; },
  setVolume: (channel, val) => {
    if (!['master', 'bgm', 'sfx'].includes(channel)) return;
    prefs[channel] = Math.max(0, Math.min(1, Number(val) || 0));
    if (prefs[channel] > 0 && channel === 'master') prefs.muted = false;
    savePrefs();
  },
  getAudioPrefs: () => ({ ...prefs }),
  getContext: () => ensure(),
};

foley.attachContextProvider(() => ensure(), () => ({ ...prefs }));
