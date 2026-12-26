// ============================================================
// Full 11-Week Boss Coding Challenges (Optional Pyodide Mode)
// - Week 1, 2, 4, 5, 6, 10, 11: pure Python + math (instant run)
// - Week 3, 7, 8, 9: real NumPy scientific challenges (`packages: ['numpy']`)
// - Week 10: Interactive Vibe-Coding Bug-Hunt Workbench (`mode: 'vibecoding'`)
//   with AI-generated buggy code containing 3 realistic hallucinations and a
//   4-case live regression checklist!
// ============================================================

export const BOSS_CODING_CHALLENGES = {
  1: {
    chapterId: 1,
    titleZh: '第一周实操 · 筛选亮星',
    titleEn: 'Week 1 Live Code · Bright Star Filter',
    promptZh: '编写函数 bright_count(mags, limit=6.0)，返回列表中星等严格小于 limit 的亮星颗数。',
    promptEn: 'Write bright_count(mags, limit=6.0) returning how many magnitudes in mags are strictly less than limit.',
    hintZh: '遍历 mags，用计数器或生成器表达式 sum(1 for m in mags if m < limit) 统计满足 m < limit 的个数。',
    hintEn: 'Loop over mags or use sum(1 for m in mags if m < limit) to count values strictly below limit.',
    starter: `def bright_count(mags, limit=6.0):\n    # 返回星等 < limit 的数量\n    pass\n`,
    solution: `def bright_count(mags, limit=6.0):\n    return sum(1 for m in mags if m < limit)\n`,
    tests: [
      'assert bright_count([1.2, 6.0, 5.9, 8.4]) == 2, "Expected 2 stars brighter than 6.0"',
      'assert bright_count([7.0, 9.1], 6.0) == 0, "Expected 0 when all stars are faint"',
      'assert bright_count([-1.4, 0.0, 2.5], 1.0) == 2, "Should support negative magnitudes and custom limit"',
    ].join('\n'),
  },
  2: {
    chapterId: 2,
    titleZh: '第二周实操 · 赤经转角度',
    titleEn: 'Week 2 Live Code · RA HMS to Degrees',
    promptZh: '编写函数 ra_to_deg(h, m, s)，将赤经（时、分、秒）换算成度数：15 × (h + m/60 + s/3600)。',
    promptEn: 'Write ra_to_deg(h, m, s) converting Right Ascension (hours, min, sec) to degrees: 15 * (h + m/60 + s/3600).',
    hintZh: '先把 (h, m, s) 合并为总小时数 h + m / 60 + s / 3600，再乘以 15（24 小时 = 360°）。',
    hintEn: 'Convert to total hours (h + m/60 + s/3600) first, then multiply by 15 degrees/hour.',
    starter: `def ra_to_deg(h, m, s):\n    # 返回浮点角度值\n    pass\n`,
    solution: `def ra_to_deg(h, m, s):\n    return 15.0 * (h + m / 60.0 + s / 3600.0)\n`,
    tests: [
      'assert abs(ra_to_deg(6, 0, 0) - 90.0) < 1e-6, "6h0m0s should be 90 deg"',
      'assert abs(ra_to_deg(12, 30, 0) - 187.5) < 1e-6, "12h30m0s should be 187.5 deg"',
      'assert abs(ra_to_deg(0, 0, 240) - 1.0) < 1e-6, "240s should be 1 deg"',
    ].join('\n'),
  },
  3: {
    chapterId: 3,
    packages: ['numpy'],
    titleZh: '第三周实操 · NumPy 向量化信噪比筛选',
    titleEn: 'Week 3 Live Code · NumPy Vectorized SNR Mask',
    promptZh: '使用 NumPy 编写 high_snr_flux(signal, noise, thresh=3.0)：计算向量化信噪比 snr = signal / noise，返回满足 snr >= thresh 的 signal 子数组（ndarray）。',
    promptEn: 'Using NumPy, write high_snr_flux(signal, noise, thresh=3.0): compute vectorized snr = signal / noise and return the subset of signal where snr >= thresh.',
    hintZh: '先用 np.asarray 转数组，再做布尔掩膜筛选：s[s / n >= thresh]。',
    hintEn: 'Convert inputs with np.asarray, then boolean-mask: s[(s / n) >= thresh].',
    starter: `import numpy as np\n\ndef high_snr_flux(signal, noise, thresh=3.0):\n    # 返回信噪比 >= thresh 的 signal 子数组\n    pass\n`,
    solution: `import numpy as np\n\ndef high_snr_flux(signal, noise, thresh=3.0):\n    s = np.asarray(signal, dtype=float)\n    n = np.asarray(noise, dtype=float)\n    return s[(s / n) >= thresh]\n`,
    tests: [
      'import numpy as np',
      'out = high_snr_flux([10.0, 4.0, 15.0, 2.0], [2.0, 2.0, 5.0, 1.0], thresh=3.0)',
      'assert isinstance(out, np.ndarray), "Must return a NumPy ndarray"',
      'assert np.allclose(out, [10.0, 15.0]), f"Expected [10.0, 15.0], got {out}"',
    ].join('\n'),
  },
  4: {
    chapterId: 4,
    titleZh: '第四周实操 · 望远镜像元比例尺',
    titleEn: 'Week 4 Live Code · Telescope Plate Scale',
    promptZh: '编写函数 plate_scale(focal_mm, pixel_um)，按天文公式 206.265 × pixel_um / focal_mm 计算像元比例尺（角秒/像素）。',
    promptEn: 'Write plate_scale(focal_mm, pixel_um) computing angular scale in arcsec/pixel via 206.265 * pixel_um / focal_mm.',
    hintZh: '1 弧度 ≈ 206265 角秒，微米与毫米相差 10⁻³，因此直接返回 206.265 * pixel_um / focal_mm。',
    hintEn: '1 rad ≈ 206,265 arcsec and 1 µm / 1 mm = 1e-3, so return 206.265 * pixel_um / focal_mm.',
    starter: `def plate_scale(focal_mm, pixel_um):\n    # 返回角秒/像素\n    pass\n`,
    solution: `def plate_scale(focal_mm, pixel_um):\n    return 206.265 * pixel_um / focal_mm\n`,
    tests: [
      'assert abs(plate_scale(2062.65, 10.0) - 1.0) < 1e-6, "Expected 1.0 arcsec/px"',
      'assert abs(plate_scale(1000.0, 5.0) - 1.031325) < 1e-6, "Expected 1.031325 arcsec/px"',
    ].join('\n'),
  },
  5: {
    chapterId: 5,
    titleZh: '第五周实操 · 阿姆达尔加速比',
    titleEn: "Week 5 Live Code · Amdahl's Speedup",
    promptZh: '编写函数 amdahl_speedup(p, n)，计算可并行比例为 p（0≤p≤1）、使用 n 个核心时的理论加速比 1 / ((1 - p) + p / n)。',
    promptEn: 'Write amdahl_speedup(p, n) returning theoretical speedup 1 / ((1 - p) + p / n) for parallel fraction p and n cores.',
    hintZh: '串行部分耗时 (1 - p)，并行部分耗时 p / n，总加速比为其倒数。',
    hintEn: 'Serial fraction takes (1 - p), parallel fraction takes p / n; speedup is 1.0 / ((1.0 - p) + p / n).',
    starter: `def amdahl_speedup(p, n):\n    # 返回理论加速比\n    pass\n`,
    solution: `def amdahl_speedup(p, n):\n    return 1.0 / ((1.0 - p) + p / n)\n`,
    tests: [
      'assert abs(amdahl_speedup(0.8, 4) - 2.5) < 1e-6, "p=0.8, n=4 should yield 2.5x speedup"',
      'assert abs(amdahl_speedup(0.0, 16) - 1.0) < 1e-6, "Purely serial code has 1.0x speedup"',
      'assert abs(amdahl_speedup(1.0, 8) - 8.0) < 1e-6, "100% parallel code scales linearly"',
    ].join('\n'),
  },
  6: {
    chapterId: 6,
    titleZh: '第六周实操 · 梯形数值积分',
    titleEn: 'Week 6 Live Code · Trapezoidal Integral',
    promptZh: '编写函数 trapz_area(xs, ys)，用梯形法则计算离散点 (xs, ys) 曲线下的积分面积。',
    promptEn: 'Write trapz_area(xs, ys) computing the integral under discrete points (xs, ys) via the trapezoidal rule.',
    hintZh: '对每个相邻区间 i → i+1，梯形面积是 0.5 * (ys[i] + ys[i+1]) * (xs[i+1] - xs[i])，把全部区间求和。',
    hintEn: 'Sum 0.5 * (ys[i] + ys[i+1]) * (xs[i+1] - xs[i]) for i in range(len(xs) - 1).',
    starter: `def trapz_area(xs, ys):\n    # 累加 0.5 * (ys[i] + ys[i+1]) * (xs[i+1] - xs[i])\n    pass\n`,
    solution: `def trapz_area(xs, ys):\n    return sum(0.5 * (ys[i] + ys[i + 1]) * (xs[i + 1] - xs[i]) for i in range(len(xs) - 1))\n`,
    tests: [
      'assert abs(trapz_area([0, 1, 2], [0, 1, 2]) - 2.0) < 1e-6, "Triangle area should be 2.0"',
      'assert abs(trapz_area([0, 2, 5], [3, 3, 3]) - 15.0) < 1e-6, "Non-uniform constant height=3 over width=5 -> 15"',
    ].join('\n'),
  },
  7: {
    chapterId: 7,
    packages: ['numpy'],
    titleZh: '第七周实操 · NumPy FFT 主频检测',
    titleEn: 'Week 7 Live Code · NumPy FFT Dominant Frequency',
    promptZh: '使用 np.fft.rfft 和 np.fft.rfftfreq 编写 peak_freq(signal, dt)，返回时域信号正频谱幅值最大的频率（Hz）。',
    promptEn: 'Using np.fft.rfft and np.fft.rfftfreq, write peak_freq(signal, dt) returning the dominant frequency (Hz) of signal.',
    hintZh: 'spec = np.abs(np.fft.rfft(signal))，freqs = np.fft.rfftfreq(len(signal), d=dt)，返回 float(freqs[np.argmax(spec)])。',
    hintEn: 'Compute spec = np.abs(np.fft.rfft(signal)) and freqs = np.fft.rfftfreq(len(signal), d=dt), then return float(freqs[np.argmax(spec)]).',
    starter: `import numpy as np\n\ndef peak_freq(signal, dt):\n    # 返回正频谱峰值对应的频率 (Hz)\n    pass\n`,
    solution: `import numpy as np\n\ndef peak_freq(signal, dt):\n    spec = np.abs(np.fft.rfft(signal))\n    freqs = np.fft.rfftfreq(len(signal), d=dt)\n    return float(freqs[np.argmax(spec)])\n`,
    tests: [
      'import numpy as np',
      't = np.linspace(0, 1.0, 256, endpoint=False)',
      'y = np.sin(2 * np.pi * 12.0 * t)',
      'assert abs(peak_freq(y, t[1] - t[0]) - 12.0) < 1e-3, "Expected dominant frequency 12.0 Hz"',
    ].join('\n'),
  },
  8: {
    chapterId: 8,
    packages: ['numpy'],
    titleZh: '第八周实操 · NumPy 向量化 NFW 暗物质轮廓',
    titleEn: 'Week 8 Live Code · Vectorized NFW Halo Profile',
    promptZh: '使用 NumPy 编写向量化函数 nfw_rho(r, rho0, rs)，同时支持标量或半径数组 r，返回 ρ(r) = rho0 / ((r/rs) * (1 + r/rs)**2)。',
    promptEn: 'Write a vectorized NumPy function nfw_rho(r, rho0, rs) accepting a scalar or ndarray r and returning rho0 / ((r/rs) * (1 + r/rs)**2).',
    hintZh: '令 x = np.asarray(r, dtype=float) / rs，直接用向量化算术返回 rho0 / (x * (1.0 + x) ** 2)。',
    hintEn: 'Set x = np.asarray(r, dtype=float) / rs and return rho0 / (x * (1.0 + x) ** 2).',
    starter: `import numpy as np\n\ndef nfw_rho(r, rho0, rs):\n    # 支持半径数组 r 的向量化 NFW 密度\n    pass\n`,
    solution: `import numpy as np\n\ndef nfw_rho(r, rho0, rs):\n    x = np.asarray(r, dtype=float) / rs\n    return rho0 / (x * (1.0 + x) ** 2)\n`,
    tests: [
      'import numpy as np',
      'vals = nfw_rho(np.array([10.0, 20.0]), 4.0, 10.0)',
      'assert np.allclose(vals, [1.0, 4.0 / 18.0]), f"Got {vals}"',
    ].join('\n'),
  },
  9: {
    chapterId: 9,
    packages: ['numpy'],
    titleZh: '第九周实操 · NumPy 约化卡方 χ²/dof',
    titleEn: 'Week 9 Live Code · NumPy Reduced Chi-Squared',
    promptZh: '使用 NumPy 编写 reduced_chi2(obs, model, sigma, dof)，返回向量化计算的约化卡方 float(np.sum(((obs - model) / sigma)**2) / dof)。',
    promptEn: 'Using NumPy, write reduced_chi2(obs, model, sigma, dof) returning float(np.sum(((obs - model) / sigma)**2) / dof).',
    hintZh: '先将 obs, model, sigma 转为浮点 ndarray，再计算 np.sum(((o - m) / s) ** 2) / dof。',
    hintEn: 'Convert obs, model, sigma via np.asarray(..., float), then return float(np.sum(((o - m) / s) ** 2) / dof).',
    starter: `import numpy as np\n\ndef reduced_chi2(obs, model, sigma, dof):\n    # 返回约化卡方浮点值\n    pass\n`,
    solution: `import numpy as np\n\ndef reduced_chi2(obs, model, sigma, dof):\n    o = np.asarray(obs, dtype=float)\n    m = np.asarray(model, dtype=float)\n    s = np.asarray(sigma, dtype=float)\n    return float(np.sum(((o - m) / s) ** 2) / dof)\n`,
    tests: [
      'assert abs(reduced_chi2([11, 19], [10, 20], [1, 1], 2) - 1.0) < 1e-6',
      'assert abs(reduced_chi2([12, 20], [10, 20], [2, 1], 1) - 1.0) < 1e-6',
    ].join('\n'),
  },
  10: {
    chapterId: 10,
    mode: 'vibecoding',
    titleZh: '第十周 · Vibe Coding 幻觉审查工作台',
    titleEn: 'Week 10 · Vibe Coding Hallucination Audit',
    aiPromptZh: '科研需求：编写 mag_to_flux(m, zp=25.0)，按普格森公式 F = 10^(-0.4*(m - zp)) 换算流量；支持自定义零点 zp，且遇到 NaN / Inf 时抛出 ValueError。',
    aiPromptEn: 'Spec Prompt: Write mag_to_flux(m, zp=25.0) using F = 10^(-0.4*(m - zp)), honoring custom zp, and raising ValueError on NaN or Inf.',
    promptZh: '🤖 AI 助手生成了下方看似能跑的代码，但隐藏着 3 处典型幻觉（正负号、硬编码零点、缺失边界校验）。请审查修复并通过全部 4 项回归测试！',
    promptEn: '🤖 An AI assistant drafted the code below with 3 subtle hallucinations (sign bug, hardcoded zero-point, missing edge-case guard). Fix all 3 to pass the regression suite!',
    hintZh: '3 处幻觉：① 指数应为 -0.4（星等越小越亮）；② 减号后用参数 zp 而非写死 25.0；③ 开头加 if not math.isfinite(m): raise ValueError("...")。',
    hintEn: '3 hallucinations: (1) exponent must be -0.4; (2) subtract zp instead of hardcoded 25.0; (3) guard with if not math.isfinite(m): raise ValueError(...).',
    starter: `import math\n\n# 🤖 AI 生成候选代码（请找出并修复 3 处幻觉！）\ndef mag_to_flux(m, zp=25.0):\n    return 10.0 ** (0.4 * (m - 25.0))\n`,
    solution: `import math\n\ndef mag_to_flux(m, zp=25.0):\n    if not math.isfinite(m):\n        raise ValueError("magnitude must be finite")\n    return 10.0 ** (-0.4 * (m - zp))\n`,
    testCases: [
      {
        id: 'zp_anchor',
        labelZh: '零点锚点：m = 25.0 → flux = 1.0',
        labelEn: 'Zero-point anchor: m = 25.0 → flux = 1.0',
        code: 'assert abs(mag_to_flux(25.0) - 1.0) < 1e-6, "At m=zp, flux must be 1.0"',
      },
      {
        id: 'pogson_sign',
        labelZh: '普格森正负号：亮 5 等（m=20）流量应为 100×',
        labelEn: 'Pogson sign: 5 mag brighter (m=20) → 100× flux',
        code: 'assert abs(mag_to_flux(20.0) - 100.0) < 1e-6, "Sign hallucination: brighter star must have 100x flux"',
      },
      {
        id: 'custom_zp',
        labelZh: '自定义零点参数：mag_to_flux(22.0, zp=22.0) == 1.0',
        labelEn: 'Custom zero-point: mag_to_flux(22.0, zp=22.0) == 1.0',
        code: 'assert abs(mag_to_flux(22.0, zp=22.0) - 1.0) < 1e-6, "Hardcoded 25.0 ignores custom zp parameter"',
      },
      {
        id: 'edge_nan_inf',
        labelZh: '边缘防御：NaN / Inf 必须主动 raise ValueError',
        labelEn: 'Edge-case guard: NaN / Inf must raise ValueError',
        code: 'for bad in (float("nan"), float("inf")):\n    try:\n        mag_to_flux(bad)\n        assert False, f"{bad} must raise ValueError"\n    except ValueError:\n        pass',
      },
    ],
    tests: [
      'assert abs(mag_to_flux(25.0) - 1.0) < 1e-6',
      'assert abs(mag_to_flux(20.0) - 100.0) < 1e-6',
      'assert abs(mag_to_flux(22.0, zp=22.0) - 1.0) < 1e-6',
      'for bad in (float("nan"), float("inf")):\n    try:\n        mag_to_flux(bad)\n        assert False\n    except ValueError:\n        pass',
    ].join('\n'),
  },
  11: {
    chapterId: 11,
    titleZh: '第十一周实操 · 均值与不确定度报告',
    titleEn: 'Week 11 Live Code · Mean & Uncertainty Report',
    promptZh: '编写函数 mean_and_std(xs)，返回非空观测列表的 (均值, 总体标准差) 二元组；若列表为空须 raise ValueError。',
    promptEn: 'Write mean_and_std(xs) returning (mean, population_std) for a non-empty list, or raising ValueError if empty.',
    hintZh: '先判空 if not xs: raise ValueError(...)；mu = sum(xs)/len(xs)，var = sum((x-mu)**2 for x in xs)/len(xs)，返回 (mu, math.sqrt(var))。',
    hintEn: 'Check if not xs: raise ValueError(...); compute mu = sum(xs)/len(xs) and std = math.sqrt(sum((x-mu)**2 for x in xs)/len(xs)).',
    starter: `import math\n\ndef mean_and_std(xs):\n    # 返回 (mean, std)，空列表抛出 ValueError\n    pass\n`,
    solution: `import math\n\ndef mean_and_std(xs):\n    if not xs:\n        raise ValueError("empty sample")\n    mu = sum(xs) / len(xs)\n    var = sum((x - mu) ** 2 for x in xs) / len(xs)\n    return (mu, math.sqrt(var))\n`,
    tests: [
      'm, s = mean_and_std([2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0])',
      'assert abs(m - 5.0) < 1e-6 and abs(s - 2.0) < 1e-6, f"Expected (5.0, 2.0), got {(m, s)}"',
      'try:\n    mean_and_std([])\n    assert False, "Empty list must raise ValueError"\nexcept ValueError:\n    pass',
    ].join('\n'),
  },
};

export function getBossChallenge(chapterId) {
  return BOSS_CODING_CHALLENGES[chapterId] || null;
}

/** Map consolidated 7-chapter campaign IDs to their signature Live Code lab (all 11 remain accessible via getBossChallenge). */
const CHAPTER_TO_BOSS_LAB = Object.freeze({
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 7,
  6: 8,
  7: 10,
});

export function getBossChallengeForChapter(chapterId) {
  const labId = CHAPTER_TO_BOSS_LAB[Number(chapterId)] || Number(chapterId);
  return BOSS_CODING_CHALLENGES[labId] || null;
}
