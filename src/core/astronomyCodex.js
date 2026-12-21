// ============================================================
// P4A@UCAS 11-Chapter Python for Astronomy Reference Codex (Pass 14 / M34)
// Pure ESM module (zero Phaser / DOM dependencies) powering the Spellbook
// "🔭 Astro Guide" tab so students can look up formulas & pitfalls anytime.
// ============================================================

export const CHAPTER_CHEAT_SHEETS = Object.freeze([
  Object.freeze({
    id: 1,
    titleZh: 'W1 · Python 基础与数据类型',
    titleEn: 'W1 · Python Basics & Data Types',
    code: 'mag = -1.46\nbanner = "=" * 3          # "==="\nflux_ratio = 10 ** (-0.4 * (mag - 0.0))\nprint(f"Sirius: {flux_ratio:.2f}x")',
    formulaZh: '星等差与流量比：F₁/F₂ = 10^(-0.4 · (m₁ - m₂))',
    formulaEn: 'Magnitude-flux relation: F₁/F₂ = 10^(-0.4 · (m₁ - m₂))',
    tipZh: '注意 / 永远返回浮点数，// 为向下取整整除；字符串乘法 "=" * 3 输出三个等号 "==="。',
    tipEn: 'Remember / always returns float while // is floor division; "=" * 3 prints three ASCII "=" signs.',
  }),
  Object.freeze({
    id: 2,
    titleZh: 'W2 · 函数、控制流与星表列表',
    titleEn: 'W2 · Functions, Control Flow & Lists',
    code: 'def bright_stars(mags, limit=6.0):\n    return [m for m in mags if m < limit]\n\nslice_top3 = sorted(mags)[:3]',
    formulaZh: '列表切片 a[start:stop:step] 左闭右开；负索引 -1 访问末元素',
    formulaEn: 'List slices a[start:stop:step] are half-open; index -1 grabs the tail element',
    tipZh: '函数忘记写 return 会默认返回 None；遍历索引与元素同时需要时用 enumerate(arr)。',
    tipEn: 'Omitting return yields None; prefer enumerate(arr) when you need both index and value.',
  }),
  Object.freeze({
    id: 3,
    titleZh: 'W3 · NumPy 矢量化与掩码测光',
    titleEn: 'W3 · NumPy Vectorization & Masks',
    code: 'import numpy as np\nsky = np.median(img[img > 0])\nsnr = (flux - sky) / np.std(bg, ddof=1)',
    formulaZh: '数组掩码 arr[cond] 零循环过滤坏像素；axis=0 沿列聚合，axis=1 沿行聚合',
    formulaEn: 'Boolean masks arr[cond] filter pixels without loops; axis=0 reduces columns, axis=1 rows',
    tipZh: '测光天光背景优先用 np.median 抵抗宇宙线亮斑；注意切片返回视图，修改前必要时 .copy()。',
    tipEn: 'Use np.median for sky background to resist cosmic rays; slices return views — call .copy() before mutating.',
  }),
  Object.freeze({
    id: 4,
    titleZh: 'W4 · Astropy 物理单位与 FITS 图像',
    titleEn: 'W4 · Astropy Units, SkyCoord & FITS',
    code: 'from astropy import units as u\nfrom astropy.coordinates import SkyCoord\nsep = c1.separation(c2).to(u.arcsec)',
    formulaZh: '距离模数：m - M = 5·log₁₀(d / 10 pc)；球面角距必须用 SkyCoord.separation()',
    formulaEn: 'Distance modulus: m - M = 5·log₁₀(d / 10 pc); always compute angular separation on the sphere',
    tipZh: '切勿用 sqrt(dRA² + dDec²) 替代球面角距（缺少 cos(Dec) 因子）；读取 FITS 用 with fits.open(...) 自动关闭句柄。',
    tipEn: 'Never use Euclidean sqrt(dRA² + dDec²) without cos(Dec); always open FITS files with a context manager.',
  }),
  Object.freeze({
    id: 5,
    titleZh: 'W5 · 代码剖析与高性能计算',
    titleEn: 'W5 · Profiling & High-Performance Python',
    code: 'import numpy as np\n# 广播计算 N×N 距离矩阵替代双重循环\ndiff = pos[:, None, :] - pos[None, :, :]\ndist = np.linalg.norm(diff, axis=-1)',
    formulaZh: '先用 time.perf_counter() / %timeit 定位热点，再矢量化或 @numba.njit 加速',
    formulaEn: 'Profile hotspots first with time.perf_counter() / %timeit, then vectorize or apply @numba.njit',
    tipZh: '避免在循环中反复 np.append（O(N²) 拷贝）；预分配 np.empty(n) 或收集列表后一次性 np.array()。',
    tipEn: 'Never call np.append inside a loop (O(N²) copies); pre-allocate np.empty(n) or convert a list once.',
  }),
  Object.freeze({
    id: 6,
    titleZh: 'W6 · SciPy 数值积分、微分方程与拟合',
    titleEn: 'W6 · SciPy Optimization, Quadrature & ODEs',
    code: 'from scipy.optimize import curve_fit\npopt, pcov = curve_fit(model, x, y, p0=[1.0, 0.0], sigma=err)\nperr = np.sqrt(np.diag(pcov))',
    formulaZh: '参数 1σ 误差 = sqrt(diag(pcov))；轨道演化用 solve_ivp(..., rtol=1e-9)',
    formulaEn: 'Parameter 1σ uncertainties = sqrt(diag(pcov)); integrate orbits with solve_ivp(..., rtol=1e-9)',
    tipZh: '非线性拟合务必传入合理的初值 p0 与测量误差 sigma，并绘制残差 (y - model) 检查系统偏差。',
    tipEn: 'Always pass sensible p0 initial guesses and sigma error bars, and inspect fit residuals for bias.',
  }),
  Object.freeze({
    id: 7,
    titleZh: 'W7 · 傅里叶变换与 Lomb-Scargle 周期图',
    titleEn: 'W7 · FFT & Lomb-Scargle Periodograms',
    code: 'freqs = np.fft.rfftfreq(len(y), d=dt)\npower = np.abs(np.fft.rfft(y - np.mean(y))) ** 2',
    formulaZh: '奈奎斯特频率 f_Nyq = 1 / (2·Δt)；非均匀天文采样用 LombScargle(t, y).autopower()',
    formulaEn: 'Nyquist frequency f_Nyq = 1 / (2·Δt); uneven astronomical time series require Lomb-Scargle',
    tipZh: '做 FFT 前先减去均值消除 0 Hz 直流尖峰；存在昼夜/季节采样间隙时切勿直接硬插值做 FFT。',
    tipEn: 'Subtract the mean before FFT to avoid a huge DC spike; never force uniform FFT on gappy light curves.',
  }),
  Object.freeze({
    id: 8,
    titleZh: 'W8 · 星系旋转曲线与暗物质晕',
    titleEn: 'W8 · Galaxy Rotation Curves & Dark Halos',
    code: '# NFW 暗物质晕与可见盘速度平方叠加\nv_tot = np.sqrt(v_disk**2 + v_bulge**2 + v_nfw**2)',
    formulaZh: '开普勒速度 v(r) = sqrt(G·M(<r)/r)；平坦旋转曲线揭示 M(<r) ∝ r 的暗物质晕',
    formulaEn: 'Circular speed v(r) = sqrt(G·M(<r)/r); flat outer curves reveal M(<r) ∝ r dark matter halos',
    tipZh: '速度分量叠加是平方和开根号（引力势叠加），不是线性相加 v_disk + v_nfw！',
    tipEn: 'Combine component velocities in quadrature (potentials add linearly), never v_disk + v_nfw!',
  }),
  Object.freeze({
    id: 9,
    titleZh: 'W9 · 贝叶斯推断与 MCMC 采样',
    titleEn: 'W9 · Bayesian Inference & MCMC',
    code: 'log_like = -0.5 * np.sum(((y - model) / err) ** 2)\nq16, q50, q84 = np.percentile(chain, [16, 50, 84])',
    formulaZh: '后验 log P(θ|D) = log P(D|θ) + log P(θ) + C；以 16%/50%/84% 分位数报告中值与 1σ',
    formulaEn: 'Log-posterior = log-likelihood + log-prior + const; report 16th/50th/84th percentiles',
    tipZh: '对数似然避免浮点下溢；MCMC 后必须丢弃 burn-in 步数并用迹图/自相关时间检查收敛。',
    tipEn: 'Work in log-probability to avoid underflow; always discard burn-in and check chain convergence.',
  }),
  Object.freeze({
    id: 10,
    titleZh: 'W10 · Vibe Coding 与 AI 代码验证',
    titleEn: 'W10 · Vibe Coding & Verification Discipline',
    code: '# 先写可复现边界断言，再信任 AI 生成代码\nassert np.isclose(flux_to_mag(1.0), 0.0, atol=1e-9)\nassert np.all(np.isfinite(out))',
    formulaZh: '验证三板斧：已知解析解回测 + 物理单位量纲核查 + NaN/空数组边界测试',
    formulaEn: 'Three verification pillars: analytic test cases + unit checks + NaN/empty edge-case asserts',
    tipZh: 'AI 生成的看似优雅代码常隐藏下标偏移、角度/弧度混淆或除零幻觉——一切以实跑断言为准。',
    tipEn: 'Plausible AI code often hides off-by-one indices or rad/deg bugs — trust only passing assertions.',
  }),
  Object.freeze({
    id: 11,
    titleZh: 'W11 · 天文数据科学综合科研管线',
    titleEn: 'W11 · End-to-End Astronomy Data Pipeline',
    code: '# 清洗 -> 单位换算 -> 矢量化建模 -> 不确定度检验\ngood = np.isfinite(flux) & (err > 0)\nchi2_red = np.sum(((flux[good] - fit) / err[good])**2) / dof',
    formulaZh: '简约卡方 χ²_ν = χ² / (N - k) ≈ 1 表示模型与误差估计自洽',
    formulaEn: 'Reduced chi-square χ²_ν = χ² / (N - k) ≈ 1 confirms model and error bars are consistent',
    tipZh: '科研级脚本固定随机种子（np.random.default_rng(42)）并把原始数据与派生图表严格分离。',
    tipEn: 'Fix RNG seeds (np.random.default_rng(42)) and keep raw observations read-only & separate from outputs.',
  }),
]);

export function filterCheatSheets(query = '', chapterId = 0) {
  const q = String(query || '').trim().toLowerCase();
  return CHAPTER_CHEAT_SHEETS.filter((card) => {
    if (chapterId > 0 && card.id !== chapterId) return false;
    if (!q) return true;
    const blob = `${card.titleZh} ${card.titleEn} ${card.code} ${card.formulaZh} ${card.formulaEn} ${card.tipZh} ${card.tipEn}`.toLowerCase();
    return blob.includes(q);
  });
}
