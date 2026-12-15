// 自动校验：用本机 python3 执行题库中「输出确定」的题目 code，比对 stdout。
// 机制：内置 { 题id: 期望stdout } 校验表——只收无填空占位符（___）、
// 输出确定的题；期望值先在本机 python 跑过确认后写死。
// 比对规则：stdout 去尾随空白后与期望全等；执行超时 10s；任一失败 exit 1。
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { QUESTIONS } from '../src/data/quizData.js';
import { BOSS_CODING_CHALLENGES } from '../src/data/bossCodingChallenges.js';
import { buildVerificationScript } from '../src/core/pyodideRunner.js';

// python3 优先用 anaconda（astropy 7.2 / numpy 1.26 / scipy 1.15 / sklearn 1.9 齐备），
// 找不到则退回 PATH 中的 python3。
const ANACONDA = '/Users/uranus/Applications/anaconda3/bin/python3';
const PYTHON = existsSync(ANACONDA) ? ANACONDA : 'python3';

// { 题id: 期望 stdout }（尾随空白在比对时会被剥掉）
const CASES = {
  // ---- W1-W3 既有确定输出题（抽查）----
  v2: '10',
  v5: '3 2',
  d8: '3\n2\n1',
  f12: '7',
  np1: '4',
  np2: '[2 4 6]',
  nb1: '10',
  mp7: '2.0',
  // ---- W4-W8 本批次（结构改造 + 补空池）涉及的确定输出题 ----
  ap10: '3 (2, 2)',                       // HDUList append/insert 索引推理
  ap11: '4.0',                            // IMSEP*(ZLENS+1) 透镜几何
  ap20: '0.0 -inf',                       // log_prior 均匀先验界内/界外
  ap22: '8 2',                            // train_test_split 80/20
  sp6: '1',                               // N 奇偶陷阱
  sp7: '3',                               // mpi 任务分配 Task 7 → rank 3
  sp16: '1.0',                            // Simpson 1-4-1：f=1 [0,1] N=2 → 1.0
  sp20: '25000000 1',                     // divmod 分块 ave/res
  nm6: '[3.0, 1.8, 0.6, -0.6, -1.8, -3.0]', // N-body 成对差广播+矩阵乘
  nm7: '0.6667',                          // dblquad x·y² → 2/3
  nm8: '100.0 10.0',                      // np.gradient 二维双轴
  nm9: '1.0 True',                        // quad 返回 (值, 误差) 元组
  nm13: '[1.0, 2.0, 4.0, 6.0, 7.0]',      // np.gradient 一维：中心+单侧差分
  nm15: '2.0',                            // quad args= 传参 ∫(2x+1)=2.0
  nm16: '1.0',                            // root_scalar secant 两初值 → sol.root
  nm17: '[3.02, 1.86]',                   // curve_fit bounds= 约束拟合
  nm19: '[1.0, 2.0, 3.0]',                // np.triu 上三角成对距离（i<j 各一次）
  nm20: '4.0 0.8',                        // softening：r=0 处 1/ε² 有限
  sg6: '3000 1000 500',                   // FFT 峰值幅度 A·N/2
  sg7: '[ 5.  3. -2.]',                   // solve 手算
  sg8: '80\n[ 0  6 14 24 36]',            // inner=80 vs 逐元素积
  sg11: 'True',                           // ifft 往返还原时域信号
  sg16: '1.0 4.0 7.0 1000.0',             // 频率轴 k/T + Nyquist sr/2
  sg17: '-16 0 16',                       // Scharr 核边缘响应（暗→亮/平坦/亮→暗）
  sg19: '[1.569 1.882 2.196 2.51  2.824]\nTrue', // 向量投影 80/255·b + 残差垂直
  sg20: '[1. 3.]\n[-6.  8.]',             // 讲义 bug：np.dot(B, inv(A)) 顺序反
  dm6: '2.5257',                          // NFW 质量积分公式
  dm7: '8512',                            // chain shape discard/thin/flat
  dm8: '1.25',                            // NFW 特征半径处 ρ(Rₛ)=ρ₀/4
  dm9: '0.0012',                          // 外翼 r⁻³：半径×10→密度×1/1000
  // ---- W4-W8 第二阶段扩充题（22 道可执行确定输出题）----
  ap23: '49152',                          // HEALPix 12*NSIDE²
  ap25: '1.25',                           // BinTableHDU 四像红移均值
  ap26: '-2.0',                           // emcee 高斯对数似然
  ap27: '(480, 2)',                       // chain[50::5].reshape(-1, 2).shape
  sp21: '21.3333',                        // NumPy 切片复合 Simpson ∫₀⁴ x² dx
  sp23: '[0, 26, 51, 76]',                // Scatterv displ 偏移数组
  sp25: '2.5',                            // 阿姆达尔定律加速比
  nm21: '2.5 2.25',                       // interp1d 线性 vs 三次样条
  nm22: '[0.2, 0.5]',                     // sqrt(diag(pcov)) 1σ 误差
  nm23: '1.0',                            // quad 无穷区间 ∫₀^∞ e⁻ˣ dx
  nm24: '0.3679',                         // solve_ivp 指数衰减 e⁻¹
  nm25: '-1.0 True',                      // solve_ivp 二阶振子半周期
  sg21: '[[4.0, 4.0], [4.0, 4.0]]',       // np.cov 同步测量样本协方差
  sg22: '[1.0, 3.0]',                     // scipy.linalg.eigvalsh 对称阵特征值
  sg23: 'True',                           // FFT 频域低通滤波还原信号
  sg24: '[1.5, 2.5, 3.5, 4.5]',           // np.convolve 滑动平均 mode='valid'
  sg25: '[1.0, 3.0, 2.0, 0.0]',           // 卷积定理 ifft(fft(a)*fft(b))
  dm22: '10.18',                          // NFW 内核尖峰 r⁻¹
  dm23: '[0.01, 0.1, 1.0]',               // np.logspace 对数分箱
  dm24: '3.4105',                         // 球壳体积反推粒子密度
  dm25: '1.0 True',                       // 球坐标转直角坐标保长度
  dm26: '2.2364',                         // NFW 自相似累积质量比 M(<2Rs)/M(<Rs)
  // ---- 第二部 W9-W11 可执行确定输出题（18 道）----
  st12: '31.6',                           // 泊松计数涨落 √1000
  st13: '5.0',                            // 误差传播 3-4-5 正交合成
  st14: '2.0',                            // 均值标准误 10/√25
  st15: '1.96',                           // 标准正态 97.5% 分位点
  st16: '1.04',                           // 约化卡方 52/50
  st17: '0.6827',                         // 高斯 ±1σ 覆盖概率
  st18: '0.6',                            // 均匀先验 + 3正2反后验众数
  st20: '44 47',                          // AIC 模型比较
  st21: '5.7e-07',                        // 双侧 5σ 显著性概率
  vc11: '0.1995',                         // 高斯 PDF 归一化峰值
  vc12: '0.5',                            // sin(radians(30))
  vc13: '10',                             // 直方图 11 边界 → 10 bins
  vc14: '1.0',                            // mag2flux 零点锚点 m=25
  vc15: 'True',                           // 除零污染 inf 检测
  vc16: 'TypeError',                      // math.sin(ndarray) 异常类型
  pj11: '[0.1, 0.3]',                     // pcov 提取 1σ 不确定度
  pj13: '1.0',                            // fftconvolve 归一化 PSF 流量守恒
  pj15: '4 True',                         // train_test_split 复现性
};

let errors = 0;
const fail = (msg) => { errors++; console.error('  ✗', msg); };
const ok = (msg) => console.log('  ✓', msg);

console.log(`[verify-quiz] python3 = ${PYTHON}`);
const trimEnd = (s) => s.replace(/\s+$/, '');

for (const [id, expected] of Object.entries(CASES)) {
  const q = QUESTIONS[id];
  if (!q) { fail(`${id} 不在题库中`); continue; }
  if (q.fill || q.code.includes('___')) { fail(`${id} 含填空占位符，不应进校验表`); continue; }
  let res;
  try {
    res = spawnSync(PYTHON, ['-c', q.code], { timeout: 10000, encoding: 'utf8' });
  } catch (e) {
    fail(`${id} 启动 python3 异常: ${e.message}`);
    continue;
  }
  if (res.error) { fail(`${id} 执行异常: ${res.error.message}`); continue; }
  const actual = trimEnd(res.stdout || '');
  if (res.status !== 0) {
    const errLine = (res.stderr || '').trim().split('\n').pop();
    fail(`${id} 执行失败（exit ${res.status}）: ${errLine}`);
  } else if (actual !== trimEnd(expected)) {
    fail(`${id} 输出不符\n    期望: ${JSON.stringify(trimEnd(expected))}\n    实际: ${JSON.stringify(actual)}`);
  } else {
    ok(`${id} → ${trimEnd(expected).replace(/\n/g, ' ⏎ ')}`);
  }
}

for (const [chId, ch] of Object.entries(BOSS_CODING_CHALLENGES)) {
  const script = buildVerificationScript(ch.solution, ch.tests);
  const res = spawnSync(PYTHON, ['-c', script], { timeout: 10000, encoding: 'utf8' });
  if (res.error) { fail(`bossCode ch.${chId} 执行异常: ${res.error.message}`); continue; }
  if (res.status !== 0 || !(res.stdout || '').includes('__PYQUEST_PASS__')) {
    fail(`bossCode ch.${chId} 校验失败: ${(res.stderr || res.stdout || '').trim()}`);
  } else {
    ok(`bossCode ch.${chId} (${ch.titleEn}) → __PYQUEST_PASS__`);
  }
}

console.log(errors === 0 ? '\n全部通过 ✔' : `\n${errors} 个错误 ✘`);
process.exit(errors === 0 ? 0 : 1);
