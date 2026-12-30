// ============================================================
// Free-Form Browser Python & NumPy Astronomy Playground (Pass 71 / M91)
// Pure domain module (zero Phaser / DOM dependency; Node unit-testable).
// Reuses lazy-loaded multi-CDN Pyodide worker (0 KB bundle overhead).
// ============================================================

export const PYTHON_PLAYGROUND_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'astro_basics',
    labelZh: '星等与光通量 (纯Python)',
    labelEn: 'Pogson Magnitude (Pure Py)',
    needsNumpy: false,
    code: [
      '# Pogson magnitude-flux relation: F1 / F2 = 10 ** (-0.4 * (m1 - m2))',
      'stars = [("Sirius", -1.46), ("Vega", 0.03), ("Polaris", 1.98)]',
      'm_vega = 0.03',
      'for name, mag in stars:',
      '    ratio = 10 ** (-0.4 * (mag - m_vega))',
      '    print(f"{name:8s}  m={mag:+.2f}  flux/Vega = {ratio:.3f}")',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'numpy_snr',
    labelZh: 'NumPy 测光信噪比',
    labelEn: 'NumPy Photometry SNR',
    needsNumpy: true,
    code: [
      'import numpy as np',
      '',
      '# Synthetic CCD sky + star pixels with a cosmic-ray outlier',
      'pixels = np.array([102.0, 99.5, 101.2, 98.8, 100.4, 9999.0, 100.1])',
      'sky_med = np.median(pixels)',
      'clean = pixels[pixels < sky_med + 50]',
      'print(f"Sky median = {sky_med:.2f}, clean std = {np.std(clean):.2f}")',
      'signal = 1450.0',
      'snr = signal / np.sqrt(signal + sky_med)',
      'print(f"Estimated SNR = {snr:.2f}")',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'nfw_halo',
    labelZh: 'NFW 暗物质晕剖面',
    labelEn: 'NFW Dark Halo Profile',
    needsNumpy: true,
    code: [
      'import numpy as np',
      '',
      '# NFW density profile: rho(r) = rho0 / ((r/rs) * (1 + r/rs)^2)',
      'rs = 20.0  # kpc',
      'r = np.array([5.0, 10.0, 20.0, 40.0, 100.0])',
      'x = r / rs',
      'rho_norm = 1.0 / (x * (1.0 + x) ** 2)',
      'for ri, val in zip(r, rho_norm):',
      '    print(f"r = {ri:5.1f} kpc -> rho/rho0 = {val:.4f}")',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'bayes_chi2',
    labelZh: '约化卡方与加权均值',
    labelEn: 'Weighted Mean & Chi2',
    needsNumpy: true,
    code: [
      'import numpy as np',
      '',
      '# Independent radial-velocity measurements (km/s) & 1-sigma errors',
      'v = np.array([218.4, 222.1, 219.8, 221.0])',
      'err = np.array([2.5, 3.0, 1.8, 2.2])',
      'w = 1.0 / (err ** 2)',
      'v_best = np.sum(w * v) / np.sum(w)',
      'sigma_best = np.sqrt(1.0 / np.sum(w))',
      'chi2_red = np.sum(((v - v_best) / err) ** 2) / (len(v) - 1)',
      'print(f"v_best = {v_best:.2f} +/- {sigma_best:.2f} km/s, chi2/dof = {chi2_red:.2f}")',
    ].join('\n'),
  }),
]);

/** Auto-detect whether a student playground snippet needs NumPy loaded in Pyodide. */
export function detectPlaygroundPackages(code = '') {
  return /\b(?:import\s+numpy|from\s+numpy|np\.)/.test(String(code || ''))
    ? ['numpy']
    : [];
}

/** Lookup a template by id (falling back to the fast pure-Python starter). */
export function getPlaygroundTemplate(id) {
  return PYTHON_PLAYGROUND_TEMPLATES.find((t) => t.id === id) || PYTHON_PLAYGROUND_TEMPLATES[0];
}
