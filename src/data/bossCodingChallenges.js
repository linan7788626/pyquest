// ============================================================
// Selective Boss Coding Challenges (Milestone 4 — Optional Pyodide Mode)
// Compact 2–5 line Python functions aligned with P4A@UCAS syllabus chapters.
// All challenges use Python standard library only (`math`) so Pyodide runs
// rapidly with zero heavy wheel downloads.
// ============================================================

export const BOSS_CODING_CHALLENGES = {
  1: {
    chapterId: 1,
    titleZh: '第一章实操 · 筛选亮星',
    titleEn: 'Ch. 1 Live Code · Bright Star Filter',
    promptZh: '编写函数 bright_count(mags, limit=6.0)，返回列表中星等严格小于 limit 的亮星颗数。',
    promptEn: 'Write bright_count(mags, limit=6.0) returning how many magnitudes in mags are strictly less than limit.',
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
    titleZh: '第二章实操 · 赤经转角度',
    titleEn: 'Ch. 2 Live Code · RA HMS to Degrees',
    promptZh: '编写函数 ra_to_deg(h, m, s)，将赤经（时、分、秒）换算成度数：15 × (h + m/60 + s/3600)。',
    promptEn: 'Write ra_to_deg(h, m, s) converting Right Ascension (hours, min, sec) to degrees: 15 * (h + m/60 + s/3600).',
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
    titleZh: '第三章实操 · 逐元素信噪比',
    titleEn: 'Ch. 3 Live Code · Element-Wise SNR',
    promptZh: '编写函数 snr_list(signals, noises)，返回每个通道的信噪比列表 [s / n, ...]。',
    promptEn: 'Write snr_list(signals, noises) returning a list of per-channel signal-to-noise ratios [s / n, ...].',
    starter: `def snr_list(signals, noises):\n    # 逐元素计算 signal / noise\n    pass\n`,
    solution: `def snr_list(signals, noises):\n    return [s / n for s, n in zip(signals, noises)]\n`,
    tests: [
      'res = snr_list([10.0, 25.0, 9.0], [2.0, 5.0, 3.0])',
      'assert len(res) == 3 and abs(res[0] - 5.0) < 1e-6 and abs(res[1] - 5.0) < 1e-6 and abs(res[2] - 3.0) < 1e-6',
      'assert snr_list([], []) == []',
    ].join('\n'),
  },
  6: {
    chapterId: 6,
    titleZh: '第六章实操 · 梯形数值积分',
    titleEn: 'Ch. 6 Live Code · Trapezoidal Integral',
    promptZh: '编写函数 trapz_area(xs, ys)，用梯形法则计算离散点 (xs, ys) 曲线下的积分面积。',
    promptEn: 'Write trapz_area(xs, ys) computing the integral under discrete points (xs, ys) via the trapezoidal rule.',
    starter: `def trapz_area(xs, ys):\n    # 累加 0.5 * (ys[i] + ys[i+1]) * (xs[i+1] - xs[i])\n    pass\n`,
    solution: `def trapz_area(xs, ys):\n    return sum(0.5 * (ys[i] + ys[i + 1]) * (xs[i + 1] - xs[i]) for i in range(len(xs) - 1))\n`,
    tests: [
      'assert abs(trapz_area([0, 1, 2], [0, 1, 2]) - 2.0) < 1e-6, "Triangle area should be 2.0"',
      'assert abs(trapz_area([0, 2, 5], [3, 3, 3]) - 15.0) < 1e-6, "Non-uniform constant height=3 over width=5 -> 15"',
    ].join('\n'),
  },
  7: {
    chapterId: 7,
    titleZh: '第七章实操 · 滑动平均滤波',
    titleEn: 'Ch. 7 Live Code · Moving Average Filter',
    promptZh: '编写函数 moving_avg(xs, k)，返回窗口大小为 k 的有效滑动平均列表（长度 len(xs) - k + 1）。',
    promptEn: 'Write moving_avg(xs, k) returning the valid moving average list of window size k (length len(xs) - k + 1).',
    starter: `def moving_avg(xs, k):\n    # 计算每个连续 k 点的均值\n    pass\n`,
    solution: `def moving_avg(xs, k):\n    return [sum(xs[i:i + k]) / k for i in range(len(xs) - k + 1)]\n`,
    tests: [
      'out = moving_avg([1, 2, 3, 4, 5], 2)',
      'assert out == [1.5, 2.5, 3.5, 4.5], f"Got {out}"',
      'assert moving_avg([3, 6, 9], 3) == [6.0]',
    ].join('\n'),
  },
  8: {
    chapterId: 8,
    titleZh: '第八章实操 · NFW 暗物质密度',
    titleEn: 'Ch. 8 Live Code · NFW Halo Density',
    promptZh: '编写函数 nfw_rho(r, rho0, rs)，返回 NFW 轮廓密度 ρ(r) = rho0 / ((r/rs) * (1 + r/rs)**2)。',
    promptEn: 'Write nfw_rho(r, rho0, rs) returning the NFW density rho0 / ((r/rs) * (1 + r/rs)**2).',
    starter: `def nfw_rho(r, rho0, rs):\n    # x = r / rs\n    pass\n`,
    solution: `def nfw_rho(r, rho0, rs):\n    x = r / rs\n    return rho0 / (x * (1.0 + x) ** 2)\n`,
    tests: [
      'assert abs(nfw_rho(10.0, 4.0, 10.0) - 1.0) < 1e-6, "At r=rs, rho should equal rho0 / 4"',
      'assert abs(nfw_rho(20.0, 9.0, 10.0) - 0.5) < 1e-6, "At r=2*rs, rho should equal rho0 / 18"',
    ].join('\n'),
  },
  9: {
    chapterId: 9,
    titleZh: '第九章实操 · 约化卡方 χ²/dof',
    titleEn: 'Ch. 9 Live Code · Reduced Chi-Squared',
    promptZh: '编写函数 reduced_chi2(obs, model, sigma, dof)，计算 sum(((o - m) / s)**2) / dof。',
    promptEn: 'Write reduced_chi2(obs, model, sigma, dof) computing sum(((o - m) / s)**2) / dof.',
    starter: `def reduced_chi2(obs, model, sigma, dof):\n    # 返回约化卡方值\n    pass\n`,
    solution: `def reduced_chi2(obs, model, sigma, dof):\n    return sum(((o - m) / s) ** 2 for o, m, s in zip(obs, model, sigma)) / dof\n`,
    tests: [
      'assert abs(reduced_chi2([11, 19], [10, 20], [1, 1], 2) - 1.0) < 1e-6',
      'assert abs(reduced_chi2([12, 20], [10, 20], [2, 1], 1) - 1.0) < 1e-6',
    ].join('\n'),
  },
  10: {
    chapterId: 10,
    titleZh: '第十章实操 · 边界防御验证',
    titleEn: 'Ch. 10 Live Code · Edge-Case Verification',
    promptZh: '编写 mag_to_flux(m, zp=25.0) 返回 10**(-0.4*(m-zp))；若 m 为 NaN 或无穷大，必须主动 raise ValueError。',
    promptEn: 'Write mag_to_flux(m, zp=25.0) returning 10**(-0.4*(m-zp)), raising ValueError if m is NaN or infinite.',
    starter: `import math\n\ndef mag_to_flux(m, zp=25.0):\n    # 先校验 math.isfinite(m)，再换算流量\n    pass\n`,
    solution: `import math\n\ndef mag_to_flux(m, zp=25.0):\n    if not math.isfinite(m):\n        raise ValueError("magnitude must be finite")\n    return 10.0 ** (-0.4 * (m - zp))\n`,
    tests: [
      'import math',
      'assert abs(mag_to_flux(25.0) - 1.0) < 1e-6, "At m=zp, flux must be 1.0"',
      'assert abs(mag_to_flux(20.0) - 100.0) < 1e-6, "5 mag brighter -> 100x flux"',
      'try:\n    mag_to_flux(float("nan"))\n    assert False, "NaN must raise ValueError"\nexcept ValueError:\n    pass',
      'try:\n    mag_to_flux(float("inf"))\n    assert False, "inf must raise ValueError"\nexcept ValueError:\n    pass',
    ].join('\n'),
  },
};

export function getBossChallenge(chapterId) {
  return BOSS_CODING_CHALLENGES[chapterId] || null;
}
