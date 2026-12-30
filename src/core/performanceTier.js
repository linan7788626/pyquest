// ============================================================
// Performance Tier Auto-Detector & Settings Resolver (Phase 0.5)
// Pure Node-testable module (zero Phaser / DOM dependency).
// Protects integrated-GPU classroom laptops by auto-detecting low FPS
// over the first 3 seconds of gameplay or letting students toggle manually.
// ============================================================

export const PERF_TIER_STORAGE_KEY = 'pyquest:perf-tier';
export const PERF_TIERS = Object.freeze(['auto', 'high', 'low']);

export function normalizePerfTier(val) {
  return PERF_TIERS.includes(val) ? val : 'auto';
}

export function loadPerfTierPref(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    return normalizePerfTier(storage?.getItem?.(PERF_TIER_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

export function savePerfTierPref(tier, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const clean = normalizePerfTier(tier);
  try {
    storage?.setItem?.(PERF_TIER_STORAGE_KEY, clean);
  } catch { /* ignore storage errors */ }
  return clean;
}

/**
 * Resolve concrete rendering & frame-budget knobs for a performance tier.
 * When tier === 'auto', `autoDetectedLow` determines whether low-power mode engages.
 */
export function resolvePerfSettings(tier = 'auto', { autoDetectedLow = false } = {}) {
  const norm = normalizePerfTier(tier);
  const lowPower = norm === 'low' || (norm === 'auto' && Boolean(autoDetectedLow));
  return Object.freeze({
    tier: norm,
    lowPower,
    resolutionScale: lowPower ? 0.5 : 1,
    enablePointLights: !lowPower,
    enableFilters: !lowPower,
    enableWeather: !lowPower,
    fpsLimit: lowPower ? 30 : 0,
  });
}

/**
 * Samples frame times over the first `sampleWindowMs` (default 3000 ms) of active gameplay
 * and returns a one-shot recommendation ('low' | 'high') once the window completes.
 */
export function createBootPerfDetector({
  sampleWindowMs = 3000,
  lowFpsThreshold = 32,
  minSamples = 18,
} = {}) {
  let startMs = null;
  let frameCount = 0;
  let totalDeltaMs = 0;
  let settled = false;
  let recommendedLow = false;

  return {
    pushFrame(deltaMs, nowMs = Date.now()) {
      if (settled) return { settled: true, recommendedLow, avgFps: null };
      const dt = Number(deltaMs);
      if (!Number.isFinite(dt) || dt <= 0 || dt > 500) {
        return { settled: false, recommendedLow: false, avgFps: null };
      }
      const ts = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
      if (startMs === null) startMs = ts;
      frameCount += 1;
      totalDeltaMs += dt;
      const elapsed = ts - startMs;
      if (elapsed >= sampleWindowMs && frameCount >= minSamples) {
        const avgDelta = totalDeltaMs / frameCount;
        const avgFps = Math.round(1000 / Math.max(1, avgDelta));
        settled = true;
        recommendedLow = avgFps < lowFpsThreshold;
        return { settled: true, recommendedLow, avgFps };
      }
      return { settled: false, recommendedLow: false, avgFps: null };
    },
    isSettled() { return settled; },
    isLowRecommended() { return recommendedLow; },
    reset() {
      startMs = null;
      frameCount = 0;
      totalDeltaMs = 0;
      settled = false;
      recommendedLow = false;
    },
  };
}
