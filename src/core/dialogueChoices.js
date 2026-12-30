// ============================================================
// Branching Astronomy Dialogues & Chapter Python Cheat-Sheets (Pass 6 / M26)
// Pure ESM module (zero Phaser / DOM dependencies; unit-tested in Node).
// ============================================================
import { ASTRAL_RELICS, hasRelic } from './relics.js';
import {
  FAIRY_BOTTLE_COST,
  STARFORGED_TEMPER_COST,
  canPurchaseFairyBottle,
} from './fairyBottle.js';

import { CHAPTERS } from '../data/chapters.js';

/** Bilingual Python for Astronomy cheat-sheets indexed by teaching week. */
export const CHAPTER_CHEATSHEETS = Object.freeze({
  2: Object.freeze({
    zh: [
      '📘 第2周锦囊：def 定义函数后记得 return 返回结果；列表切片 a[start:stop] 左闭右开，负索引 -1 取末尾。',
      '🔭 天文用法：用列表推导 [m for m in mags if m < 6] 一行筛出肉眼可见亮星！',
    ],
    en: [
      '📘 Week 2 Cheat-Sheet: Always return values from def functions; list slices a[start:stop] are half-open and -1 grabs the last item.',
      '🔭 Astro Tip: Filter naked-eye stars cleanly with [m for m in mags if m < 6]!',
    ],
  }),
  3: Object.freeze({
    zh: [
      '📘 第3周锦囊：NumPy 数组支持矢量化运算与布尔掩码 flux[flux > 0]，shape 查看维度，axis=0 沿列聚合。',
      '🔭 天文用法：np.median(img) 抗宇宙线异常像素干扰，比 np.mean 更适合测光天光背景！',
    ],
    en: [
      '📘 Week 3 Cheat-Sheet: NumPy arrays support vectorized math & boolean masks flux[flux > 0]; axis=0 reduces down columns.',
      '🔭 Astro Tip: np.median(img) resists cosmic-ray outliers far better than np.mean for sky background!',
    ],
  }),
  4: Object.freeze({
    zh: [
      '📘 第4周锦囊：Astropy Quantity 带物理单位（u.pc, u.km/u.s），.to() 安全换算；fits.open() 读取 HDU 头文件与图像数据。',
      '🔭 天文用法：SkyCoord(ra, dec, unit="deg") 用 .separation() 精确求球面角距，绝不把赤经赤纬当平面直角坐标！',
    ],
    en: [
      '📘 Week 4 Cheat-Sheet: Astropy Quantity carries physical units (.to() converts safely); fits.open() loads HDU headers & image arrays.',
      '🔭 Astro Tip: Use SkyCoord.separation() for true spherical angular distance instead of Euclidean RA/Dec differences!',
    ],
  }),
  5: Object.freeze({
    zh: [
      '📘 第5周锦囊：避免在百万星表上写纯 Python 双重循环，优先用 NumPy 广播向量化或 @numba.njit 编译加速。',
      '🔭 天文用法：用 %timeit 或 time.perf_counter() 先测热点再优化，向量化常带来 50–200× 提速！',
    ],
    en: [
      '📘 Week 5 Cheat-Sheet: Replace nested Python loops over million-star catalogs with NumPy broadcasting or @numba.njit.',
      '🔭 Astro Tip: Measure first with time.perf_counter() — vectorizing distance matrices often yields 50–200× speedups!',
    ],
  }),
  6: Object.freeze({
    zh: [
      '📘 第6周锦囊：SciPy scipy.optimize.curve_fit 拟合模型参数，scipy.integrate.quad / solve_ivp 解定积分与轨道微分方程。',
      '🔭 天文用法：拟合光变曲线或光谱发射线时，给 p0 合理初值并传入 sigma 误差权重可避免陷入局部极小！',
    ],
    en: [
      '📘 Week 6 Cheat-Sheet: Use scipy.optimize.curve_fit for model fitting and quad / solve_ivp for integrals & orbital ODEs.',
      '🔭 Astro Tip: Supply sensible p0 initial guesses and sigma error weights to avoid local minima in spectral fits!',
    ],
  }),
  7: Object.freeze({
    zh: [
      '📘 第7周锦囊：均匀采样信号用 np.fft.rfft / rfftfreq 看功率谱；天文非均匀采样光变曲线则用 Lomb-Scargle 周期图！',
      '🔭 天文用法：采样率至少要大于最高频率的 2 倍（奈奎斯特定理），否则高频信号会混叠成假周期。',
    ],
    en: [
      '📘 Week 7 Cheat-Sheet: Use np.fft.rfft / rfftfreq for uniform time series, and Lomb-Scargle periodograms for unevenly sampled light curves!',
      '🔭 Astro Tip: Sample faster than 2× the highest frequency (Nyquist theorem) to prevent aliasing artifacts.',
    ],
  }),
  8: Object.freeze({
    zh: [
      '📘 第8周锦囊：旋转曲线平坦意味着外围质量 M(r) ∝ r 持续增长，仅靠可见恒星盘无法解释——这正是暗物质晕的证据。',
      '🔭 天文用法：用 NFW 晕密度剖面与开普勒速度 v = sqrt(GM/r) 叠加建模，并在对数坐标下检验拟合残差！',
    ],
    en: [
      '📘 Week 8 Cheat-Sheet: Flat galaxy rotation curves imply enclosed mass M(r) ∝ r well beyond the visible disk — key dark matter halo evidence.',
      '🔭 Astro Tip: Combine stellar disk + NFW dark halo velocities in quadrature and inspect residuals!',
    ],
  }),
  9: Object.freeze({
    zh: [
      '📘 第9周锦囊：贝叶斯公式 P(θ|D) ∝ P(D|θ)·P(θ) 将似然函数与先验结合；MCMC 采样后记得丢弃 burn-in 阶段并检查收敛。',
      '🔭 天文用法：用后验分布的 16%/50%/84% 分位数报告中值与 1σ 不确定度，比单点估计更诚实！',
    ],
    en: [
      '📘 Week 9 Cheat-Sheet: Bayes’ rule P(θ|D) ∝ P(D|θ)·P(θ) joins likelihood & prior; discard MCMC burn-in and check chain convergence.',
      '🔭 Astro Tip: Report 16th/50th/84th posterior percentiles for robust median ± 1σ uncertainties!',
    ],
  }),
  10: Object.freeze({
    zh: [
      '📘 第10周锦囊：AI 辅助编程（Vibe Coding）最怕「看起来很对的幻觉 bug」：边界条件、单位换算和索引偏移必须靠断言实测！',
      '🔭 天文用法：先写最小可复现单元测试（assert np.isclose），通过测试再把 AI 生成函数接入科研管线。',
    ],
    en: [
      '📘 Week 10 Cheat-Sheet: AI Vibe Coding shines when paired with verification — always test edge cases, units, and off-by-one indices!',
      '🔭 Astro Tip: Write minimal assert np.isclose unit tests before trusting any generated function in a science pipeline.',
    ],
  }),
  11: Object.freeze({
    zh: [
      '📘 第11周锦囊：毕业综合试炼串联基础语法、NumPy/Astropy、数值优化、信号与贝叶斯统计——善用【B】魔典回顾全学期笔记！',
      '🔭 天文用法：清晰的可复现脚本 = 明确单位 + 矢量化运算 + 误差传递 + 自动化断言检验！',
    ],
    en: [
      '📘 Week 11 Cheat-Sheet: The Capstone blends Python fundamentals, NumPy/Astropy, optimization, spectra & Bayesian stats — check [B] Spellbook anytime!',
      '🔭 Astro Tip: Reproducible astronomy code = explicit units + vectorized math + error propagation + automated asserts!',
    ],
  }),
});

/** Optional bilingual branching dialogue choices for Town & Inn NPCs */
export const TOWN_DIALOGUE_CHOICES = Object.freeze({
  innkeeper_lyra: Object.freeze([
    Object.freeze({
      id: 'cider',
      labelZh: '🍵 品尝热星光苹果饮（回复生命 / 疾风赋能）',
      labelEn: '🍵 Sip warm Starlight Cider (Restore HP / Speed Surge)',
      effect: 'cider_heal',
      linesZh: [
        '莱拉微笑着递上一杯热气腾腾的星光苹果饮：「慢点喝，里面加了怀柔山野的肉桂与蜂蜜！」',
        '一股暖意涌遍全身，你的星辰剑意更加轻盈了！',
      ],
      linesEn: [
        'Lyra slides over a steaming mug of spiced Starlight Cider: "Fresh cinnamon and wildflower honey — on the house!"',
        'Cozy warmth restores your vigor and sharpens your focus for the stars ahead!',
      ],
    }),
    Object.freeze({
      id: 'lore',
      labelZh: '🔭 听听国科大观星台与暗夜选址秘闻',
      labelEn: '🔭 Hear dark-sky observatory & seeing lore',
      linesZh: [
        '「为什么天文学家总把大望远镜建在高原和荒漠？除了光污染少，更关键的是大气湍流弱、视宁度（FWHM）小、水汽含量低！」',
        '「就像写 Python 测光代码一样：信噪比高、背景干净，微弱星系才不会淹没在噪声里。」',
      ],
      linesEn: [
        '"Why do astronomers build observatories atop dry mountain peaks? Dark skies matter, and steady laminar air keeps seeing (FWHM) razor-sharp and water vapor low!"',
        '"Just like clean Python photometry: keep your background low and SNR high so faint galaxies shine through!"',
      ],
    }),
    Object.freeze({
      id: 'bye',
      labelZh: '👋 谢谢掌柜，我再逛逛',
      labelEn: '👋 Thanks Lyra, just looking around',
      linesZh: [],
      linesEn: [],
    }),
  ]),
  inn_astronomer: Object.freeze([
    Object.freeze({
      id: 'rules',
      labelZh: '🐍 请教 Python 天文脚本避坑口诀',
      labelEn: '🐍 Ask for Python astronomy debugging rules',
      linesZh: [
        '顾辰竖起三根手指：「一查数组 shape 与广播维度，二查 float64 精度与弧度/角度单位，三查 NaN 坏像素掩码！」',
        '「记住这三条，P4A 作业里八成以上的 bug 一分钟就能抓出来。」',
      ],
      linesEn: [
        'Chen ticks off three rules: "1) Check array shapes & broadcasting, 2) Verify radians vs degrees & physical units, 3) Mask NaN pixels!"',
        '"Follow those three habits and 80% of P4A bugs vanish in seconds."',
      ],
    }),
    Object.freeze({
      id: 'rush',
      labelZh: '⚔️ 请教 7 连 BOSS 车轮战 S 级速通秘诀',
      labelEn: '⚔️ Ask for 7-Stage Boss Rush S-rank tips',
      linesZh: [
        '「斗技场两侧各有一座蓝水晶信标！用剑先后敲亮两座信标就能触发『⚡ 双晶共鸣』全屏星光冲击，顺带白嫖 8 秒 +1 伤害赋能。」',
        '「面对飞弹时按住 L / C 举盾还能精准盾反——零伤 S+ 速通就靠这招！」',
      ],
      linesEn: [
        '"Strike both blue Crystal Beacons flanking the arena within 9 seconds to unleash ⚡ Dual Crystal Resonance plus 8 seconds of +1 DMG!"',
        '"And brace with [L] or [C] against boss orbs to shield-parry them right back for a clean S+ speedrun!"',
      ],
    }),
    Object.freeze({
      id: 'bye',
      labelZh: '👋 祝今晚晴空万里！',
      labelEn: '👋 Clear skies tonight!',
      linesZh: [],
      linesEn: [],
    }),
  ]),
  sanctum_curate: Object.freeze([
    Object.freeze({
      id: 'roadmap',
      labelZh: '🗺️ 聆听 11 周《Python 天文应用》全卷路线',
      labelEn: '🗺️ Hear the 11-Week Python for Astronomy roadmap',
      linesZh: [
        '「第一部（第 1–8 周）从基础语法、函数与 NumPy 出发，经 Astropy、加速、数值方法、FFT 信号一路抵达暗物质晕。」',
        '「第二部（第 9–11 周）直击天文统计与 MCMC、Vibe Coding 验证工程，最终在毕业圣殿完成独立科研试炼！」',
      ],
      linesEn: [
        '"Part I (Weeks 1–8) travels from Python basics, functions, and NumPy through Astropy, optimization, FFT spectra, and dark matter halos."',
        '"Part II (Weeks 9–11) masters Bayesian statistics & MCMC, Vibe Coding verification, and the final Capstone research trial!"',
      ],
    }),
    Object.freeze({
      id: 'blessing',
      labelZh: '✨ 请教圣殿赐福与极限观星试炼',
      labelEn: '✨ Ask about Shrine Blessings & Hardcore Trials',
      linesZh: [
        '「对着殿东的星辰女神像按【E】祈愿，可立即保存进度并恢复全部生命；在『★ 极限观星』下则会赐予 12 秒星光赋能。」',
        '「地牢中别忘了善用【L/C】盾反、【U/Z】羽毛跳跃与【I/X】星辰弓点燃火盆！」',
      ],
      linesEn: [
        '"Pray with [E] at the Winged Astral Statue to save and restore all hearts — or claim a 12s Starlight Blessing in ★ Hardcore Mode."',
        '"In dungeons, pair [L/C] shield parries with [U/Z] Feather Jumps and [I/X] Astral Bow shots to light distant braziers!"',
      ],
    }),
    Object.freeze({
      id: 'bye',
      labelZh: '🙏 感谢司祭指引',
      labelEn: '🙏 Thank you, Curate Elowen',
      linesZh: [],
      linesEn: [],
    }),
  ]),
});

/** Choice 0 closes immediately; the other covers every week taught in this chapter. */
export function buildScholarChoices(chapterId, lang = 'zh') {
  const chapter = CHAPTERS.find(ch => ch.id === chapterId);
  if (!chapter || chapterId === 1) return null;
  const isEn = lang === 'en';
  return [
    {
      id: 'explore',
      label: isEn ? '⚔️ Back to exploration' : '⚔️ 继续探索',
      lines: [],
    },
    {
      id: 'cheatsheet',
      label: isEn ? `📘 Review Ch. ${chapterId} Python Astronomy Cheat-Sheet` : `📘 温习第 ${chapterId} 章 Python 天文锦囊`,
      lines: chapter.weeks.flatMap(week => CHAPTER_CHEATSHEETS[week][isEn ? 'en' : 'zh']),
    },
  ];
}

/** Build localized choices for a Town NPC dialogId, or null if linear */
export function buildTownDialogueChoices(dialogId, lang = 'zh', state = null) {
  const isEn = lang === 'en';
  if (dialogId === 'shopkeeper_boli' || dialogId === 'blacksmith_doran') {
    const relicId = dialogId === 'shopkeeper_boli' ? 'lunar_astrolabe' : 'solar_amulet';
    const relic = ASTRAL_RELICS[relicId];
    const owned = hasRelic(state, relicId);
    const coins = state?.coins || 0;
    const priceTag = owned
      ? (isEn ? '✓ Equipped' : '✓ 已佩带')
      : (isEn ? `${relic.cost} 🪙 · You have ${coins}` : `${relic.cost} 🪙 · 当前持有 ${coins}`);
    const choices = [
      {
        id: `relic_${relicId}`,
        label: isEn
          ? `✨ ${owned ? 'Inspect' : 'Forge / Acquire'} ${relic.nameEn} (${priceTag})`
          : `✨ ${owned ? '查看' : '兑换 / 铸造'}${relic.nameZh}（${priceTag}）`,
        effect: owned ? null : `buy_relic:${relicId}`,
        lines: owned
          ? (isEn
            ? [`${relic.nameEn} is active: ${relic.descEn}.`]
            : [`「${relic.nameZh}」正在生效：${relic.descZh}。`])
          : (coins >= relic.cost
            ? (isEn
              ? [`Wonderful! ${relic.nameEn} is now yours — ${relic.descEn}!`]
              : [`成交！「${relic.nameZh}」已为你佩戴——${relic.descZh}！`])
            : (isEn
              ? [`You need ${relic.cost} Star Coins (currently ${coins}). Defeat monsters, solve runes on the first try, or open chests to collect more!`]
              : [`兑换「${relic.nameZh}」需要 ${relic.cost} 枚星辰金币（当前 ${coins} 枚）。击败怪物、首次答对符文或开启宝箱都能获得金币！`])),
      },
    ];
    if (dialogId === 'shopkeeper_boli') {
      const fb = canPurchaseFairyBottle(state);
      const fbTag = fb.reason === 'hardcore_sealed'
        ? (isEn ? 'Sealed in ★ HC' : '★ 极限模式封印')
        : fb.reason === 'full'
          ? (isEn ? '✓ Bottled 1/1' : '✓ 已携带 1/1')
          : (isEn ? `${FAIRY_BOTTLE_COST} 🪙 · Auto-Revive +3 ❤` : `${FAIRY_BOTTLE_COST} 🪙 · 致命伤复苏 +3 ❤`);
      const fbLines = fb.reason === 'hardcore_sealed'
        ? (isEn
          ? ['Starlight Fairy Bottles are sealed in ★ Hardcore Astronomer Mode — rely on your shield and Feather Jump!']
          : ['「★ 极限观星」模式下星光复苏瓶已被星穹封印，请凭借盾反与羽毛跳跃迎战！'])
        : fb.reason === 'full'
          ? (isEn
            ? ['Your Starlight Fairy Bottle is already shimmering at your belt — it will automatically revive you with +3 ❤ on a lethal hit!']
            : ['你腰间已经佩带着一瓶星光复苏瓶——遭遇致命伤害时它会自动绽放并为你恢复 3 ❤！'])
          : fb.canBuy
            ? (isEn
              ? ['Bottled fresh! Keep this Starlight Fairy close — if your hearts ever reach 0, it will revive you with +3 ❤ and Starlight Empowerment!']
              : ['装瓶完成！若冒险途中生命归零，星光复苏瓶会自动触发奇迹复苏（+3 ❤ 与 6 秒赋能）！'])
            : (isEn
              ? [`A Starlight Fairy Bottle costs ${FAIRY_BOTTLE_COST} Star Coins (you have ${coins}).`]
              : [`灌装一瓶「星光复苏瓶」需要 ${FAIRY_BOTTLE_COST} 枚星辰金币（当前 ${coins} 枚）。`]);
      choices.push({
        id: 'fairy_bottle',
        label: isEn ? `🧚 Bottle Starlight Fairy (${fbTag})` : `🧚 灌装星光复苏瓶（${fbTag}）`,
        effect: fb.canBuy ? 'buy_fairy_bottle' : null,
        lines: fbLines,
      });
    } else if (dialogId === 'blacksmith_doran') {
      const canTemper = coins >= STARFORGED_TEMPER_COST;
      choices.push({
        id: 'star_temper',
        label: isEn
          ? `⚒️ Starforged Blade Temper (${STARFORGED_TEMPER_COST} 🪙 · 25s Empower)`
          : `⚒️ 星铁精淬锋刃（${STARFORGED_TEMPER_COST} 🪙 · 25秒星光赋能）`,
        effect: canTemper ? 'buy_star_temper' : null,
        lines: canTemper
          ? (isEn
            ? ['Clang! Sparks fly off the anvil — your Starforged blade glows with +1 DMG and +22% haste for 25 seconds!']
            : ['叮当！星火四溅——你的长剑已获 25 秒星铁精淬（攻击 +1 · 移速 +22%）！'])
          : (isEn
            ? [`Starforged Blade Temper costs ${STARFORGED_TEMPER_COST} Star Coins (you have ${coins}).`]
            : [`星铁精淬需要 ${STARFORGED_TEMPER_COST} 枚星辰金币（当前 ${coins} 枚）。`]),
      });
    }
    choices.push({
      id: 'bye',
      label: isEn ? '👋 Thanks, see you soon!' : '👋 谢谢，我再看看',
      lines: [],
      effect: null,
    });
    return choices;
  }
  const specs = TOWN_DIALOGUE_CHOICES[dialogId];
  if (!specs) return null;
  return specs.map((c) => ({
    id: c.id,
    label: isEn ? c.labelEn : c.labelZh,
    lines: isEn ? c.linesEn : c.linesZh,
    effect: c.effect || null,
  }));
}

/** Pure keyboard navigation resolver for dialogue choice menus */
export function resolveChoiceKey(key, selectedIdx, count) {
  if (count <= 0) return { action: 'none', index: 0 };
  if (key === 'ArrowUp' || key === 'w' || key === 'W') {
    return { action: 'move', index: (selectedIdx - 1 + count) % count };
  }
  if (key === 'ArrowDown' || key === 's' || key === 'S') {
    return { action: 'move', index: (selectedIdx + 1) % count };
  }
  if (key === 'Enter' || key === 'e' || key === 'E' || key === ' ') {
    return { action: 'confirm', index: Math.max(0, Math.min(count - 1, selectedIdx)) };
  }
  if (key === 'Escape') {
    return { action: 'cancel', index: count - 1 };
  }
  if (/^[1-9]$/.test(key)) {
    const idx = Number(key) - 1;
    if (idx < count) return { action: 'confirm', index: idx };
  }
  return { action: 'none', index: selectedIdx };
}
