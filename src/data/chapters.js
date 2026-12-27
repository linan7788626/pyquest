// ============================================================
// 章节注册表：P4A@UCAS 十一周课程 → 7 座精制手工章节与多房迷宫（Step 10B）
// - 7 章 7 位完全不重复的首领（零复用！）：
//     1. 数据史莱姆王 (slime)     · W1
//     2. 巨蟒毕森 (snake)         · W2（迷宫秘宝：星辰反曲弓）
//     3. 语法骑士王 (crimson_knight) · W3（迷宫秘宝：疾风回旋镖）
//     4. 黑曜熔炉巨像 (titan)     · W4–W5（迷宫秘宝：洛克鸟之羽）
//     5. 古苔瀑灵神卫 (moss_guardian) · W6–W7（迷宫秘宝：飞马疾行靴）
//     6. 星穹引力幻龙 (dragon)    · W8–W9
//     7. 日食幻影镜主 (mirror)    · W10–W11 终章（专属终局 Boss & final_boss.ogg）
// - 完整保留全部 11 周 P4A@UCAS 题库（276 题 / 34 个单难度题池），
//   通过 pools + extraPools 全量映射至魔典、模拟考与 ?week=1..11 课堂跳转。
// ============================================================

import {
  buildVillage, buildDungeon, buildForest, buildCave,
  buildField, buildLair,
} from './maps.js';

export const CHAPTERS = [
  // ------------------------------------------------------------
  // 第一章 · Week 1：变量、运算符、字符串、列表、元组、集合
  // ------------------------------------------------------------
  {
    id: 1, week: 1, weeks: [1],
    title: '第一章 · 基础村',
    subtitle: 'Week 1 · Python 基础 I',
    shardLabel: '代码碎片',
    shardsNeeded: 5,
    fieldKey: 'Village', lairKey: 'Dungeon',
    fieldName: '诺瓦村庄', lairName: '数据地牢',
    buildField: buildVillage, buildLair: buildDungeon,
    boss: 'slime', bossName: '数据史莱姆王',
    npcKind: 'elder', npcName: '长老 賽璐',
    pools: { shard: 'w1field', heal: 'w1lair', lair: 'w1lair', boss: 'w1boss' },
    extraPools: [],
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return [
          '从变量到日食终章……七座迷宫与十一周天文课程你已全部走完！',
          '这片大陆的每一块符文石都记得你的名字，勇者。',
        ];
      }
      if (G.progress[2]?.done) {
        return [
          '函数、控制流……连巨蟒毕森都被你封印了！',
          '东侧的传送门通往科学计算高原——那里的一切由 NumPy 驱动。',
        ];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        '昨夜，北天第一颗星熄灭了。池边的星桥也跟着断了。用 Python 唤醒它，帮我找回星镜吧。',
        '用【方向键】或【WASD】移动，按【J】或【空格】挥剑，靠近发光的东西按【E】互动。',
        '村庄里散落着 5 块符文石，答对它们提出的 Python 问题，就能获得代码碎片。',
        `集齐 ${cp.shardsNeeded} 枚碎片，北边的石门就会打开。地牢深处住着数据史莱姆王……去吧！`,
      ],
      collecting: ({ cp }) => [
        `干得漂亮！已经拿到 ${cp.shards} / ${cp.shardsNeeded} 枚碎片了。`,
        '村庄里共有 5 块符文石，东边、池塘边和东北角还有没解读的。',
      ],
      ready: ({ cp }) => [
        `你已经收集了 ${cp.shards} 枚代码碎片！`,
        '去北边的石门那里吧，门会为你打开。',
        '地牢深处的符文石记载着列表与元组的咒语，读懂它们再挑战史莱姆王！',
      ],
      open: [
        '地牢就在北边。里面的符文石会教你列表、元组和集合的用法。',
        '数据史莱姆王的护盾，只有答对「数据结构」的谜题才能打破。',
        '记住：生命值见底时回村喘口气，被我打败的史莱姆还会再出现。',
      ],
      done: [
        '恭喜你击败了数据史莱姆王！',
        '村庄东边的传送门已经开启——穿过它，进入「函数之森」。',
        '森林的石碑会告诉你 def、参数和 return 的奥秘。',
      ],
    },
    victory: {
      title: '🎉 第一章 完成！',
      text: '史莱姆王化作一缕星光，飞回了北天。<br />诺瓦村的钟声再次响起。可遥远的函数之森，又一颗星正在熄灭……',
      next: '▶ 进入第二章 · 函数之森',
    },
  },

  // ------------------------------------------------------------
  // 第二章 · Week 2：字典、控制流、函数（迷宫秘宝：星辰反曲弓）
  // ------------------------------------------------------------
  {
    id: 2, week: 2, weeks: [2],
    title: '第二章 · 函数之森',
    subtitle: 'Week 2 · Python 基础 II',
    shardLabel: '函数碎片',
    shardsNeeded: 5,
    fieldKey: 'Forest', lairKey: 'Cave',
    fieldName: '函数之森', lairName: '控制流洞窟',
    buildField: buildForest, buildLair: buildCave,
    boss: 'snake', bossName: '巨蟒毕森',
    npcKind: 'tablet', npcName: '函数石碑',
    pools: { shard: 'w2field', heal: 'w2heal', lair: 'w2lair', boss: 'w2boss' },
    extraPools: [],
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return ['石碑上的符文已全部亮起——你完成了整段旅程。'];
      }
      if (G.progress[3]?.done) {
        return ['语法骑士王也败在你手下……东边的传送门通往星图熔炉峰。'];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        '旅行者……我是函数之森的引导石碑。',
        '「函数」是可以反复念的咒语卷轴：用 def 定义它，用参数传递材料，用 return 回传宝物。',
        '森林里发光的符文石在等你。答对它们的问题，就能收集函数碎片。',
        `集齐 ${cp.shardsNeeded} 枚碎片，北方的洞窟封印就会打开。洞窟西翼还藏着「星辰反曲弓」！`,
      ],
      collecting: ({ cp }) => [
        `已经拿到 ${cp.shards} / ${cp.shardsNeeded} 枚函数碎片了，加油。`,
        '森林里的符文石在湖畔、东部林地和南边林间，仔细找找。',
      ],
      ready: ({ cp }) => [
        `你已收集了 ${cp.shards} 枚函数碎片！`,
        '北方的封印已经松动，去洞窟之门那里吧。',
        '洞窟深处盘踞着巨蟒毕森——拿到星辰弓，射穿它的发光蛇尾核心！',
      ],
      done: [
        '巨蟒毕森被封印了……你用函数与控制流的知识看穿了一切。',
        '森林恢复了平静。东侧的传送门通往「科学计算高原」。',
      ],
    },
    victory: {
      title: '👑 第二章 完成！',
      text: '你封印了巨蟒「毕森」，<br />函数、字典与控制流的咒语也已尽收囊中！',
      next: '▶ 进入第三章 · 科学计算高原',
    },
  },

  // ------------------------------------------------------------
  // 第三章 · Week 3：NumPy / SciPy / Matplotlib（迷宫秘宝：疾风回旋镖）
  // ------------------------------------------------------------
  {
    id: 3, week: 3, weeks: [3],
    title: '第三章 · 科学计算高原',
    subtitle: 'Week 3 · NumPy 科学计算',
    shardLabel: '数值碎片',
    shardsNeeded: 5,
    fieldKey: 'SciField', lairKey: 'SciLair',
    fieldName: '科学计算高原', lairName: '向量尖塔',
    buildField, buildLair,
    boss: 'crimson_knight', bossName: '语法骑士王',
    npcKind: 'tablet', npcName: '科学石碑',
    pools: { shard: 'w3shard', heal: 'w3heal', lair: 'w3heal', boss: 'w3boss' },
    extraPools: [],
    theme: {
      palette: 'grass', layout: 'observatory', seed: 20260301, w: 34, h: 26,
      healRunes: 2, slimeVariant: 'boar', lairVariant: 'skeleton', slimes: 5,
      lairHealRunes: 3, lairAmbient: 0x1a1430,
    },
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return ['高原的风依旧——而你已把整门课程装进了行囊。'];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        '旅行者……欢迎来到科学计算高原。这里的魔法由 NumPy 驱动。',
        '「ndarray」是装满同种材料的魔法方阵：一次施法（向量化），整列数据同时变化，比 for 循环快上百倍。',
        '高原上的符文石记载着数组、索引、广播与绘图的咒语——答对它们，收集数值碎片。',
        `集齐 ${cp.shardsNeeded} 枚碎片，进入六室迷宫「向量尖塔」，取回疾风回旋镖并击败语法骑士王！`,
      ],
      collecting: ({ cp }) => [
        `已收集 ${cp.shards} / ${cp.shardsNeeded} 枚数值碎片。`,
        '提示：NumPy 数组的索引和切片规则，与列表一脉相承。',
      ],
      ready: ['数值碎片已集齐！北方的向量尖塔封印正在瓦解……'],
      done: ['语法骑士王已被你击败！东侧传送门通往「星图熔炉峰」。'],
    },
    victory: {
      title: '⚡ 第三章 完成！',
      text: '你击败了语法骑士王，<br />NumPy / SciPy / Matplotlib 的科学计算之门已为你敞开！',
      next: '▶ 进入第四章 · 星图熔炉峰',
    },
  },

  // ------------------------------------------------------------
  // 第四章 · Week 4–5：Astropy/FITS 与代码加速（迷宫秘宝：洛克鸟之羽）
  // ------------------------------------------------------------
  {
    id: 4, week: 4, weeks: [4, 5],
    title: '第四章 · 星图熔炉峰',
    subtitle: 'Week 4–5 · Astropy 与代码加速',
    shardLabel: '星图碎片',
    shardsNeeded: 4,
    fieldKey: 'C4F', lairKey: 'C4L',
    fieldName: '星图雪岭', lairName: 'FITS 熔炉神殿',
    buildField, buildLair,
    boss: 'titan', bossName: '黑曜熔炉巨像',
    npcKind: 'tablet', npcName: '星图石碑',
    pools: { shard: 'w4shard', heal: 'w5shard', lair: 'w5lair', boss: 'w5boss' },
    extraPools: ['w4lair', 'w4boss'],
    theme: {
      palette: 'grass', layout: 'forge', seed: 20260401, w: 32, h: 24,
      healRunes: 2, slimeVariant: 'goblin', lairVariant: 'boar', slimes: 5,
      lairHealRunes: 3, lairAmbient: 0x26160e,
    },
    npcLines: {
      new: ({ cp }) => [
        '这里是星图雪岭——天文学家与算力熔炉的交汇之地。',
        'FITS 头文件记录坐标与单位，Astropy 掌管 Quantity 与 SkyCoord；向量化与 numba @jit 则赋予代码极速算力。',
        '记住 KISS 法则：先写对，再加速！',
        `收集 ${cp.shardsNeeded} 枚星图碎片，深入 FITS 熔炉神殿，夺取「洛克鸟之羽」，跃过黑曜熔炉巨像的震荡波！`,
      ],
      collecting: ({ cp }) => [`已收集 ${cp.shards} / ${cp.shardsNeeded} 枚星图碎片。FITS 头文件存坐标与单位，向量化替代循环可提速百倍。`],
      ready: ['星图碎片集齐！北方 FITS 熔炉神殿的封印正在解开……'],
      done: ['黑曜熔炉巨像已被净化！东侧传送门通往「数值信号圣殿」。'],
    },
    victory: {
      title: '🔭 第四章 完成！',
      text: '你击碎了黑曜熔炉巨像，<br />FITS、Astropy 与向量化加速的秘诀已刻入卷轴！',
      next: '▶ 进入第五章 · 数值信号圣殿',
    },
  },

  // ------------------------------------------------------------
  // 第五章 · Week 6–7：数值方法与频域信号（迷宫秘宝：飞马疾行靴）
  // ------------------------------------------------------------
  {
    id: 5, week: 6, weeks: [6, 7],
    title: '第五章 · 数值信号圣殿',
    subtitle: 'Week 6–7 · SciPy 数值方法与 FFT',
    shardLabel: '频谱碎片',
    shardsNeeded: 4,
    fieldKey: 'C6F', lairKey: 'C6L',
    fieldName: '翡翠数值外庭', lairName: '古苔频域迷宫',
    buildField, buildLair,
    boss: 'moss_guardian', bossName: '古苔瀑灵神卫',
    npcKind: 'tablet', npcName: '圣殿石碑',
    pools: { shard: 'w6shard', heal: 'w7shard', lair: 'w7lair', boss: 'w7boss' },
    extraPools: ['w6lair', 'w6boss'],
    theme: {
      palette: 'dungeon', layout: 'sanctum', seed: 20260601, w: 30, h: 24,
      healRunes: 2, slimeVariant: 'skeleton', lairVariant: 'mage', slimes: 4,
      lairHealRunes: 3, lairAmbient: 0x101a12,
    },
    npcLines: {
      new: ({ cp }) => [
        '欢迎踏入数值信号圣殿——方程、曲线与频谱在此共鸣。',
        'scipy.integrate 解积分与 ODE，curve_fit 拟合星光曲线；np.linalg 与 np.fft 则将时间信号展开为频域星辉。',
        '古苔迷宫中藏有「飞马疾行靴」，能助你高速突越脆裂石板！',
        `收集 ${cp.shardsNeeded} 枚频谱碎片，步入古苔频域迷宫，直面古苔瀑灵神卫。`,
      ],
      collecting: ({ cp }) => [`已收集 ${cp.shards} / ${cp.shardsNeeded} 枚频谱碎片。任何周期信号都可由 FFT 拆解为正弦波的叠加。`],
      ready: ['频谱碎片集齐！古苔频域迷宫的大门正在开启……'],
      done: ['古苔瀑灵神卫已低头致意！东侧传送门通往「深空统计圣所」。'],
    },
    victory: {
      title: '🧮 第五章 完成！',
      text: '你通过了古苔瀑灵神卫的试炼，<br />积分、ODE、拟合与 FFT 频域分析的咒语全部到手！',
      next: '▶ 进入第六章 · 深空统计圣所',
    },
  },

  // ------------------------------------------------------------
  // 第六章 · Week 8–9：暗物质晕与天文统计（NFW + 贝叶斯 MCMC）
  // ------------------------------------------------------------
  {
    id: 6, week: 8, weeks: [8, 9],
    title: '第六章 · 深空统计圣所',
    subtitle: 'Week 8–9 · 暗物质晕与贝叶斯统计',
    shardLabel: '暗物质碎片',
    shardsNeeded: 4,
    fieldKey: 'C8F', lairKey: 'C8L',
    fieldName: '深空晕环', lairName: '暗物质后验核心',
    buildField, buildLair,
    boss: 'dragon', bossName: '星穹引力幻龙',
    npcKind: 'tablet', npcName: '深空石碑',
    pools: { shard: 'w8shard', heal: 'w9shard', lair: 'w9lair', boss: 'w9boss' },
    extraPools: ['w8lair', 'w8boss'],
    theme: {
      palette: 'dungeon', layout: 'sanctum', seed: 20280801, w: 32, h: 24,
      healRunes: 2, slimeVariant: 'mage', lairVariant: 'bat', slimes: 4,
      lairHealRunes: 3, lairAmbient: 0x0a0a1e,
    },
    npcLines: {
      new: ({ cp }) => [
        '欢迎来到宇宙的深渊边缘——暗物质晕与概率后验的圣所。',
        '引力将万亿粒子凝聚成 NFW 轮廓 ρ(r) ∝ 1/[r(1+r/rs)²]；泊松噪声 σ=√N、似然与贝叶斯 MCMC 则揭示观测背后的不确定度。',
        '以星辰弓打断幻龙的引力星焰咏唱，便是胜负关键！',
        `收集 ${cp.shardsNeeded} 枚暗物质碎片，深入核心，直面星穹引力幻龙！`,
      ],
      collecting: ({ cp }) => [`已收集 ${cp.shards} / ${cp.shardsNeeded} 枚暗物质碎片。记住：后验 ∝ 先验 × 似然。`],
      ready: ['暗物质碎片集齐！核心之门正在开启……星穹引力幻龙在等你。'],
      done: ['星穹引力幻龙已被封印！东侧传送门通往最终的第七章「毕业星辰殿」。'],
    },
    victory: {
      title: '🌌 第六章 完成！',
      text: '你制服了星穹引力幻龙，测出了暗物质晕轮廓与贝叶斯后验！<br />最终章「灵思验证 · 毕业星辰殿」的大门已为你敞开！',
      next: '▶ 进入终章 · 毕业星辰殿',
    },
  },

  // ------------------------------------------------------------
  // 第七章（终章）· Week 10–11：Vibe Coding 验证与独立科研课题
  // ------------------------------------------------------------
  {
    id: 7, week: 10, weeks: [10, 11],
    title: '第七章 · 毕业星辰殿',
    subtitle: 'Week 10–11 · Vibe Coding 与毕业试炼',
    shardLabel: '试炼碎片',
    shardsNeeded: 4,
    fieldKey: 'C11F', lairKey: 'C11L',
    fieldName: '三途星台', lairName: '王立日食圣殿',
    buildField, buildLair,
    boss: 'mirror', bossName: '日食幻影镜主',
    npcKind: 'tablet', npcName: '毕业石碑',
    pools: { shard: 'w10shard', heal: 'w11shard', lair: 'w11lair', boss: 'w11boss' },
    extraPools: ['w10lair', 'w10boss'],
    final: true,
    theme: {
      palette: 'grass', layout: 'sanctum', seed: 20311102, w: 32, h: 24,
      healRunes: 2, slimeVariant: 'skeleton', lairVariant: 'mage', slimes: 5,
      lairHealRunes: 3, lairAmbient: 0x0f1024,
    },
    npcLines: {
      new: ({ cp }) => [
        '欢迎登上三途星台——P4A@UCAS 十一周旅程的最终毕业试炼。',
        'Vibe Coding 讲究小步迭代、测试先行与回归验证；八个科研课题贯通同一条科学链：选题 → 数据 → 分析 → 验证 → 报告。',
        '王立日食圣殿的终极首领「日食幻影镜主」会制造似是而非的幻象分身——唯有用验证的眼光辨明真身，方能加冕！',
        `收集 ${cp.shardsNeeded} 枚试炼碎片，踏入王立日食圣殿，迎接终极决战！`,
      ],
      collecting: ({ cp }) => [`已收集 ${cp.shards} / ${cp.shardsNeeded} 枚试炼碎片。AI 产出候选代码，科研者负责验证与不确定度报告。`],
      ready: ['试炼碎片集齐！王立日食圣殿的封印已瓦解……日食幻影镜主在等你。'],
      done: ['日食幻影镜主已为你加冕！从基础语法到独立科研项目，七章十一周旅程全部圆满！'],
    },
    victory: {
      title: '🎓 全 部 通 关 ！',
      text: '你击败了日食幻影镜主，通过了毕业星辰殿的终极试炼！<br />从 Python 变量、NumPy、Astropy 到暗物质拟合、贝叶斯统计与 Vibe Coding 科研验证——<br />你已是真正的 Python 天文勇者！',
      next: '返回村庄 · 自由探索',
    },
  },
];

// ------------------------------------------------------------
// 附加相邻章节信息（地图传送门接线用；避免 maps→chapters 循环依赖）
// ------------------------------------------------------------
CHAPTERS.forEach((ch, i) => {
  ch.nextKey = i < CHAPTERS.length - 1 ? CHAPTERS[i + 1].fieldKey : null;
  ch.prevKey = i > 0 ? CHAPTERS[i - 1].fieldKey : null;
});

export function getChapter(id) {
  return CHAPTERS.find((c) => c.id === id) || CHAPTERS[0];
}
