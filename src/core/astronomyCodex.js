// ============================================================
// P4A@UCAS 11-Week Python for Astronomy Reference Codex (Pass 14 / M34)
// Pure ESM module (zero Phaser / DOM dependencies) powering the Spellbook
// "🔭 Astro Guide" tab so students can look up formulas & pitfalls anytime.
// ============================================================

import { CHAPTERS } from '../data/chapters.js';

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
  const weeks = chapterId ? CHAPTERS.find(ch => ch.id === chapterId)?.weeks : null;
  return CHAPTER_CHEAT_SHEETS.filter((card) => {
    if (chapterId && !weeks?.includes(card.id)) return false;
    if (!q) return true;
    const blob = `${card.titleZh} ${card.titleEn} ${card.code} ${card.formulaZh} ${card.formulaEn} ${card.tipZh} ${card.tipEn}`.toLowerCase();
    return blob.includes(q);
  });
}

/**
 * Link's Awakening–style Owl-Knight Statue inscriptions for observatory & sanctum lairs (Pass 45 / M65).
 * Keys are teaching weeks. Each dungeon uses its chapter's opening week.
 */
export const OWL_STATUE_INSCRIPTIONS = Object.freeze({
  4: Object.freeze({
    zh: [
      '「黑曜熔炉巨像重击地面时，看准时机用飞羽跃过熔岩震荡环！」',
      '「星图箴言：用 Astropy Quantity 携带物理单位并调用 SkyCoord.separation()，切莫把球面天区当作平面直角坐标。」',
    ],
    en: [
      '"When the Forge Titan slams the ground, time a Feather jump to clear the expanding lava ring!"',
      '"Star-Chart Lore: Keep physical units attached with Astropy Quantity and measure spherical angles via SkyCoord.separation()."',
    ],
  }),
  6: Object.freeze({
    zh: [
      '「古苔瀑灵神卫捶地扩散翡翠根脉震波时，看准波环按下【U / Z】飞羽跳跃，腾空越环即可毫发无伤！」',
      '「拟合箴言：调用 scipy.optimize.curve_fit 时别忘了传入合理初值 p0 与观测误差 sigma，并用残差图检验系统偏差。」',
    ],
    en: [
      '"When the Ancient Moss Guardian slams the floor, leap clean over its expanding emerald root shockwave with Roc’s Feather Jump [U / Z]!"',
      '"Fitting Lore: Pass sensible p0 guesses and sigma error bars into scipy.optimize.curve_fit, then always inspect residuals for bias."',
    ],
  }),
  7: Object.freeze({
    zh: [
      '「面对傅里叶魅影的紫光正弦弹幕，既可按住【L / C】举盾反弹，也可趁它高举法杖吟唱时用【I / X】星辰弓破咏暴击！」',
      '「信号箴言：均匀采样用 rfft 前先去均值消零频；存在昼夜采样间隙的天文光变曲线，务必改用 Lomb-Scargle 周期图。」',
    ],
    en: [
      '"Deflect the Fourier Phantom’s sinusoidal orbs with Shield Parry [L / C], or shoot its overhead windup with [I / X] for an Interrupt Crit!"',
      '"Signal Lore: Subtract the mean before rfft on uniform series, and always switch to Lomb-Scargle for gappy astronomical light curves."',
    ],
  }),
  8: Object.freeze({
    zh: [
      '「星穹引力幻龙掀动引力井与震地环时，善用【Shift / K】幻影冲刺挣脱吸力，再以【U / Z】飞羽跳跃跨过冲击波！」',
      '「晕环箴言：可见星盘与 NFW 暗物质晕的速度贡献按平方和开根号叠加（v² = v_disk² + v_nfw²），而非线性相加。」',
    ],
    en: [
      '"Break free of the Gravity Dragon’s pull with Phantom Dash [Shift / K], and vault its ground shockwaves with [U / Z]!"',
      '"Halo Lore: Add stellar disk and NFW dark-matter circular velocities in quadrature (v² = v_disk² + v_nfw²), never linearly."',
    ],
  }),
  9: Object.freeze({
    zh: [
      '「贝叶斯祭司在星曜黑曜祭坛上吟唱径向弹幕时，用【I / X】星辰弓打断吟唱或挥剑【J】弹反金光法球最为高效！」',
      '「后验箴言：MCMC 采样后务必丢弃 burn-in 阶段，以 16% / 50% / 84% 分位数报告稳健中值与 1σ 可信区间。」',
    ],
    en: [
      '"Interrupt the Bayesian Priest’s radial volley over the Astral Obsidian altar with [I / X] arrows, or sword-parry [J] its golden orbs right back!"',
      '"Posterior Lore: Discard MCMC burn-in steps first, then report 16th / 50th / 84th percentiles for robust median and 1σ bounds."',
    ],
  }),
  10: Object.freeze({
    zh: [
      '「日食幻影镜主分化三道身影时切勿盲目挥剑——仔细观察脚下泛起金色验证光环的那一尊，才是真正能扣血的本体！」',
      '「验证箴言：面对 AI 生成的优雅代码，先用已知解析解与边界条件写 assert np.isclose 单元测试，通过验证再接入管线。」',
    ],
    en: [
      '"When the Mirror Sovereign splits into three, inspect their feet — only the real boss bears the glowing golden verification ring!"',
      '"Verification Lore: Never trust plausible AI code by eye alone; lock down analytic cases and edge bounds with assert np.isclose tests."',
    ],
  }),
  11: Object.freeze({
    zh: [
      '「先先后敲亮圣殿两侧蓝水晶柱引发『⚡ 双晶共鸣』，再借助飞羽跳跃与 360° 蓄力旋风斩（长按 J）迎战三途守门人！」',
      '「毕业箴言：优秀的天文科研脚本 = 显式物理单位 + 矢量化建模 + 诚实误差传播 + 固定随机种子的可复现断言！」',
    ],
    en: [
      '"Strike both flanking Crystal Beacons to unleash Dual Crystal Resonance, then combine Feather Vaults and Hold-[J] Hurricane Spin against the Gatekeeper!"',
      '"Capstone Lore: Publication-grade astronomy code pairs explicit units, vectorized models, honest error propagation, and reproducible assertions!"',
    ],
  }),
  default: Object.freeze({
    zh: [
      '「推动星枭石像可压下符文机关，而细读每座巢穴的铭文则能揭示守殿首领的破绽。」',
      '「随时按【B】打开 Python 魔典，查阅全 11 周天文公式速查卡并免费演练 BOSS 实操代码！」',
    ],
    en: [
      '"Push Owl-Knight Statues onto pressure plates to reveal secrets, and read their inscriptions for boss counterplay wisdom."',
      '"Press [B] anytime to open your Python Spellbook for 11-week astronomy cheat-sheets and zero-penalty Live Code practice!"',
    ],
  }),
});

export function getOwlStatueLines(chapterId, lang = 'zh') {
  const week = CHAPTERS.find(ch => ch.id === Number(chapterId))?.week;
  const entry = OWL_STATUE_INSCRIPTIONS[week] || OWL_STATUE_INSCRIPTIONS.default;
  return lang === 'en' ? entry.en : entry.zh;
}

/** Pure nearest inspectable Owl-Knight Statue finder (Pass 45 / M65; tracks live pushed x/y) */
export function findNearestOwlStatue(pushCrates, px, py, maxDist = 195) {
  if (!Array.isArray(pushCrates) || !Number.isFinite(px) || !Number.isFinite(py)) return null;
  let best = null;
  let bestD = maxDist;
  for (const c of pushCrates) {
    if (!c || c.variant !== 'statue') continue;
    if (c.sprite && !c.sprite.active) continue;
    const d = Math.hypot(c.x - px, c.y - py);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
