# 项目变更记录

## `v1.1.0` 正式版更新：星光复苏瓶与星铁精淬经济、10 题期末分级模拟考、浏览器 Python & NumPy 自由演练台与触屏热区优化（Milestone 89–92，2026-12-25）

- **Pass 69 · 《织梦岛》星光复苏瓶与铁匠铺星铁精淬金币闭环（Milestone 89）**（`src/core/fairyBottle.js`、`src/core/state.js`、`src/core/save.js`、`src/core/dialogueChoices.js`、`src/scenes/worldInteractions.js`、`src/entities/Player.js`、`src/ui/HUD.js`）：
  - 新增零依赖纯模块 `src/core/fairyBottle.js`，在诺瓦村星象杂货铺（`shopkeeper_boli`）开放 **`🧚 星光复苏瓶`**（`18 🪙`，上限 1 瓶，Save `v2` 可选字段 `fairyBottles` 向后兼容；`★ 极限观星` 模式下自动封印，严格维持 `VALID_RELIC_IDS.length === 2` 与默认新档死亡契约）：携带时在 HUD 遗物条实时亮起手绘星光瓶徽记（`#hud-fairy-pip`），遭遇致命伤害（`0 ❤`）自动触发奇迹复苏（回复 `3 ❤` + `1.6s` 无敌帧 + `6s` 星光赋能 + 音效与金星爆发）。
  - 在铁砧锻冶工坊（`blacksmith_doran`）新增 **`⚒️ 星铁精淬锋刃`**（`10 🪙`，获得 `25s` 星光赋能），赋予中后期星辰金币长期战术消耗价值。
- **Pass 70 · 魔典 10 题期末分级模拟考（`S+`/`S`/`A`/`B`/`C` 成绩单与个人最佳纪录）（Milestone 90）**（`src/core/mockExam.js`、`src/ui/QuizOverlay.js`、`src/ui/Spellbook.js`、`index.html`）：
  - 新增纯模块 `src/core/mockExam.js`（`buildMockExamDeck` / `createMockExamSession` / `computeMockExamGrade` / `pyquest:mockexam:v1` 独立持久化），在魔典底栏新增 **`📝 10 题模拟考 / 10-Quiz Mock`** 按钮：按全 11 章分层抽题（或按当前筛选章定向抽题），优先纳入未掌握错题，零扣血连续推进 `1/10 … 10/10`（答题框章节标签实时标注进度并在同步连题时无缝衔接）。
  - 完卷后自动回到魔典 `📊 学习报告` 展示羊皮纸成绩单（`#sb-mock-result`：首次答对率、耗时 `MM:SS`、`S+`/`S`/`A`/`B`/`C` 评级、历史最佳纪录与一键 `🔄 再测一套`）。
- **Pass 71 · 魔典浏览器内 Python & NumPy 天文自由演练台与触屏顶栏热区优化（Milestone 91）**（`src/core/pythonPlayground.js`、`src/ui/Spellbook.js`、`index.html`）：
  - 在魔典 `🔭 天文锦囊` 顶部嵌入可折叠 **`🐍 Python & NumPy 自由演练台`**（`#sb-playground-card`），内置 4 套 P4A@UCAS 天文计算模板（波格森星等与光通量、NumPy 测光信噪比、NFW 暗物质晕剖面、约化卡方与加权均值），支持 `Tab` 缩进、`Ctrl/⌘+Enter` 一键运行、自动按需加载 `numpy` 并复用多镜像 Pyodide Worker（`0 KB` 主包增重）且与魔典快捷键完全隔离。
  - 优化 `body.touch-active` 下右上角 HUD 工具按钮与语言胶囊点击热区，提升手机/平板单手操作手感。
- **Pass 72 · `v1.1.0` 定版、CJK 清晰社交封面与全门禁上线（Milestone 92）**（`package.json`、`src/core/betaDiagnostics.js`、`public/og-banner.png`、`tests/pass69-72-v110-fairy-mockexam-playground.test.mjs`、`README.md`）：
  - 升级版本号至 **`1.1.0`**，刷新带高清中文字体与星光复苏瓶展示的 **`v1.1.0 · OFFICIAL RELEASE`** `1200×630` 社交分享封面，全量通过 `266/266` 单元测试、视觉不变量、i18n、题库实跑、回归、E2E 与 `v1.1.0` Playwright 视觉验收并部署上线。

## `v1.0.0` 正式版发布：手绘触屏手柄与零遮挡小地图、第 11 章毕业盛典与一键领证、期末智能备考规划与城镇凯旋礼赞（Milestone 85–88，2026-12-24）

- **Pass 65 · 手绘《织梦岛》触屏虚拟手柄图标与移动端零遮挡小地图停靠（Milestone 85）**（`src/core/touchControls.js`、`src/ui/TouchControls.js`、`index.html`）：
  - 新增纯逻辑 `resolveTouchButtonIcons`，将 8 枚触屏虚拟手柄按键全面换装 `public/anim/` 既有手绘精灵（零增重 `public/anim/` 仍严控于 `11.56 MB < 12.00 MB`），其中剑、盾与 Python 法杖图标随装备进阶与解锁章节实时同步进化。
  - 在触屏激活时自动为 `<body>` 挂载 `.touch-active`，将小地图优雅停靠至左上装备栏下方（横竖屏自动适配），彻底消除横屏手机上 `#tc-actions` 与 `#minimap-wrap` 的重叠。
- **Pass 66 · 第 11 章星海毕业盛典、一键下载结业证书 PNG 与 7 连殿堂直达（Milestone 86）**（`src/core/graduationFinale.js`、`src/core/certificate.js`、`src/scenes/ChapterScene.js`、`src/ui/modal.js`、`index.html`）：
  - 新增纯模块 `src/core/graduationFinale.js`（`isCampaignGraduated` / `buildGraduationFinaleSummary`），在通关第 11 章毕业圣殿（`!hasNext`）时激活 **`#victory.graduation-finale` 毕业盛典样式**：追加第 5 枚鎏金「🌟 孤岛收集 %」统计印与毕业横幅，支持在通关界面 **一键下载 1200×800 结业证书 PNG（`#btn-victory-cert`）** 或 **直接挑战 7 连首领殿堂车轮战（`#btn-victory-rush`）**（第 1–10 章保持原样零破坏）。
  - 在 `renderCertificatePng` 底部安全区增绘星海孤岛探索完成度与 7 连车轮战纪录饰纹，严格保持 `computeCheckCode` 与既有 `P4A-XXXX-XXXX` 核验码 100% 比特兼容。
- **Pass 67 · 魔典期末智能备考规划（`🎯 薄弱章节特训`）与全章凯旋归乡礼赞（Milestone 87）**（`src/core/graduationFinale.js`、`src/ui/Spellbook.js`、`src/ui/modal.js`、`src/scenes/worldInteractions.js`、`index.html`）：
  - 新增 `buildExamReadinessPlan` 智能备考算法并在魔典 `📊 学习报告` 嵌入 **`#sb-exam-planner` 期末备考智能规划卡**：综合 11 周通关度、题库覆盖率、错题分布与评级计算备考就绪度，自动标出最需巩固的前 3 周并提供一键 **`🎯 特训薄弱题`** 与 **`💻 本周实操演练`** 零扣血直达。
  - 全 11 章通关后，标题页存档卷轴自动晋升 **`👑 毕业存档 / 👑 Graduate`** 徽记；归返诺瓦村与小葵、卫兵罗万、波利、铁匠、莱拉及星辰司祭艾琳对话触发专属双语凯旋礼赞（严格保留第 1 章长老 `monk_idle` 原有基线）。
- **Pass 68 · `v1.0.0` 正式版定版、诊断进度修复与全门禁上线（Milestone 88）**（`package.json`、`src/core/betaDiagnostics.js`、`src/ui/PauseMenu.js`、`public/og-banner.png`、`tests/pass65-68-v100-gold-touch-graduation-planner.test.mjs`、`README.md`）：
  - 正式升级版本号至 **`1.0.0`**，修复 `PauseMenu` 诊断快照中 `completion.completionPct` 字段读取，刷新鎏金 **`v1.0.0 · OFFICIAL RELEASE`** `1200×630` 社交分享封面，全量通过单元测试、E2E、手机触屏/毕业盛典/备考规划实机验收并部署上线。

## `v0.9.0-beta` 公开测试版就绪四轮发布：中国大陆/校园网零阻塞加载、触屏虚拟手柄、零后端诊断反馈与作弊接缝分级管控（Milestone 81–84，2026-12-23）

- **Pass 61 · 中国大陆/校园网零阻塞启动、Pyodide 多镜像容错、WebGL 恢复与低帧率护航（Milestone 81）**（`index.html`、`src/core/pyodideRunner.js`、`src/core/betaDiagnostics.js`、`src/main.js`）：
  - 将 4 项外链字体样式表全面改为非渲染阻塞异步加载（`media="print" onload="this.media='all'"` + `<noscript>` 回退）并完善等宽字体回退栈，实测在 `fonts.googleapis.com` 与 `cdn.jsdelivr.net` 完全阻断/超时环境下首屏仍可 **`< 2s`** 极速进入标题页。
  - 在 `pyodideRunner.js` 导出有序镜像表 `PYODIDE_CDN_URLS`（`cdn.jsdelivr.net` → `fastly.jsdelivr.net`）及 `resolvePyodideMirrors`，在 Web Worker 内部自动故障转移，提升高校网络下 NumPy / 实操沙盒成功率。
  - 新增纯模块 `src/core/betaDiagnostics.js` 与 `src/main.js` 运行时护航：监听 `webglcontextlost` 自动保存进度并弹出无损恢复横幅（`#webgl-lost-banner`）；1Hz 滚动帧率守护（`createFpsComfortMonitor`）在持续 `< 28 FPS` 且开启景深特效时每会话最多轻提示一次，支持一键关闭微缩景深提速。
- **Pass 62 · 手机 / iPad 自动感应半透明触屏虚拟手柄（Milestone 82）**（`src/core/touchControls.js`、`src/ui/TouchControls.js`、`src/entities/Player.js`、`src/scenes/WorldScene.js`、`index.html`）：
  - 新增纯逻辑径向死区摇杆与多指并发状态机 `src/core/touchControls.js` 与半透明鎏金玻璃浮层 `#touch-controls`（左下虚拟摇杆 + 右下塞尔达环形按键群：挥剑/长按旋风斩、上下文高亮 `E` 交互、跳跃、冲刺/长按飞马冲撞、举盾、星辰弓、疾风回旋镖、Python 战技）。
  - 桌面端默认严格隐藏（`display: none`），仅在真实 `touchstart` 事件（或 `?touch=1`）时激活；按下实体键盘游戏键自动收起；通过 `#ui-scale` `MutationObserver` 在暂停、答题、对话、魔典、大地图等任意弹窗开启的瞬间自动隐藏并清空按键防卡键。
- **Pass 63 · `v0.9.0-beta` 版本身份、零后端一键诊断反馈与题号纠错（Milestone 83）**（`package.json`、`src/ui/modal.js`、`src/ui/PauseMenu.js`、`src/ui/QuizOverlay.js`、`src/core/i18n.js`、`index.html`）：
  - 升级版本号至 **`0.9.0-beta`**，在标题页课堂栏新增双语 **`✦ v0.9.0-beta 测试说明`** 入口（保持 `#btn-start` 与既有按钮契约不变）。
  - 在暂停菜单存档行单排内联新增 **`🐞 问题反馈 / Feedback`**（严格保持单行不换行、`pauseScrollOverflow === 0`）与答题面板左下 **`🐞 题目反馈 / Flag Question`**，零追踪零 PII 一键复制带版本/章节/渲染器/题号 `qid` 的 Markdown 诊断快照并提供预填 `GitHub Issue ↗` 链接。
- **Pass 64 · 方案一作弊接缝分级管控（`?test=1`）、社交分享封面与 PWA 清单上线（Milestone 84）**（`src/core/seam.js`、`public/og-banner.png`、`public/manifest.json`、`tests/pass61-64-public-beta-touch-diagnostics-seam.test.mjs`、`README.md`）：
  - 在 `seam.js` 导出 `isTestSeamAllowed`：公网域名（如 `linan7788626.github.io`）默认锁定 `window.__PYQUEST__` 全部 8 项写操作作弊指令（返回 `{ blocked: true }`），仅在 `localhost`/`127.0.0.1`/`[::1]` 或显式附带 `?test=1` 时解锁，同时保留 `phaserVersion`/`testMode`/`state()` 只读诊断入口。
  - 新增 `1200×630` 官方盒景社交预览封面 `public/og-banner.png`（置于 `public/` 根目录，保持 `public/anim/` 严控于 `11.56 MB < 12.00 MB`）、OpenGraph / Twitter Card 分享元标签与 `public/manifest.json`（支持桌面/iPad 主屏安装）。

## 四轮 `soft-fantasy-arpg-assets v1.6.0` 全量接入：皇家史莱姆王、星穹引力幻龙、7 连首领车轮战、石板星泉喷泉/野营篝火与 32 曲 Opus 音效全集（Milestone 77–80，2026-12-23）

- **Pass 57 · 全部 5 项 `v1.6.0` 盒景精灵与完整 32 曲 Opus `.ogg` 音效全集（Milestone 77）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`public/audio/`、`src/audio/foley.js`、`src/audio/sfx.js`、`src/entities/Player.js`、`src/entities/Slime.js`、`src/ui/modal.js`、`tests/pass57-60-v16-pantheon-fountains-32audio.test.mjs`）：
  - 导出全部 5 项 `v1.6.0` 官方精灵（8 帧皇冠史莱姆王 `boss_slime_king.webp`、8 帧星穹引力幻龙 `boss_astral_dragon.webp`、3 帧石板星泉喷泉 `sf_plaza_fountain_3f.webp`、4 帧野营篝火 `sf_campfire_lit_4f.webp` 与雕像级织梦岛星枭石像 `sf_owl_statue.webp`），`public/anim/` 共 `281` 项仅 **`11.56 MB < 12.00 MB`**（`0` 孤立 PNG/JPG）。
  - 完整扩充 `public/audio/` 至 **`32` 曲 Opus `.ogg` 全集**（`20` 项立体声拟音 + `6` 首塞尔达乐句 + `6` 套无缝生态环境循环，`180.5 KB`）：新增高山雪峰朔风（`C4F`/`C7F` `ambient_alpine_wind.ogg`）与火山熔炉轰鸣（`C5F`/`C5L` `ambient_volcanic_forge.ogg`），接入 `dash.ogg`、`jump.ogg`、蓄力就绪清鸣 `charge_ready.ogg`（旋风斩/飞马靴蓄满）、首领狂暴怒吼 `boss_roar.ogg`（二阶段立体声触发）及通关凯旋/战败乐句 `sting_victory_clear.ogg`、`sting_game_over.ogg`。
- **Pass 58 · 第 1 章皇冠「数据史莱姆王」、第 8 章「星穹引力幻龙」与 7 连首领殿堂车轮战（Milestone 78）**（`src/entities/BossSlime.js`、`src/entities/BossTitan.js`、`src/core/bossRush.js`、`src/scenes/BossRushScene.js`、`src/scenes/WorldScene.js`）：
  - 第 1 章「数据史莱姆王」独立换装 8 帧皇家皇冠史莱姆王（跃起砸地翠青震波，第 3 章混沌曲线魔君保留 10 帧深红骑士，彻底消除前后章首领撞脸）；第 8 章「NFW 幻龙」升级为 8 帧真彩「星穹引力幻龙」，在暗物质引力井震波爆发时同步喷吐可剑反/盾反的三向星焰弹幕扇。
  - 将首领车轮战升级为 **7 连星辰殿堂车轮战**（`slime` 皇冠史莱姆王 → `snake` 装甲巨蟒 → `crimson_knight` 深红骑士 → `moss_guardian` 古苔瀑灵 → `caster` 星辰大法师 → `mirror` 幻言镜像魔像 → `dragon` 星穹引力幻龙），全部 7 套手绘首领精灵零重复连战。
- **Pass 59 · 3 帧石板星泉喷泉、4 帧野营篝火与精雕星枭石像（Milestone 79）**（`src/textures/softTerrain.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/data/maps.js`）：
  - 在第 3/6/9/11 章布置 3 帧流水 **石板星泉喷泉（`plaza_fountain`）**（自动铺设无缝石板广场并挂载蓝晶水光点光，按 `[E]` 掬饮星泉回复 `+2 ❤` / 极限模式 `10s` 赋能），在第 2/4/7 章野外林地与雪岭步道旁布置 4 帧跳动 **观星野营篝火（`campfire`）**（按 `[E]` 暖火小憩并获天文编程锦囊），并将第 4、6–11 章迷宫可推星枭石像全面换装精雕 `sf_owl_statue`（零改动冻结 `buildVillage` 与既有随机种子）。
- **Pass 60 · 7 连殿堂 UI 与海图情报同步及全门禁上线（Milestone 80）**（`src/ui/AreaBanner.js`、`src/ui/Spellbook.js`、`src/ui/WorldMap.js`、`src/ui/modal.js`、`src/core/dialogueChoices.js`、`src/data/cottageInteriors.js`、`README.md`）：
  - 全面同步标题页、区域横幅、魔典学习报告、星海孤岛大地图情报栏与 NPC 对话中的 7 连殿堂车轮战及星泉/幻龙地标介绍，全量通过 `240/240` 单元测试、E2E 与 4 视口实机视觉验收并发布上线。

## 四轮无缝石板广场、飞马冲刺与飞羽跳劈、动态户外昼夜光照及 100% 星海孤岛探索追踪（Milestone 73–76，2026-12-23）

- **Pass 53 · 路径感知无缝石板广场与 5 项精选官方盒景精灵（Milestone 73）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/textures/softTerrain.js`、`src/scenes/worldInteractions.js`、`src/scenes/worldProps.js`、`src/scenes/worldHazards.js`、`src/data/maps.js`、`tests/pass53-56-plaza-pegasus-tod-completion.test.mjs`）：
  - 导出 5 项高频官方精选精灵并继续将 `public/anim/` 严控在 **`11.37 MB < 12.00 MB`**（`276` 项，`0` 孤立 PNG/JPG）：立体红心掉落（`sf_loot_heart`）、王立白金塔楼（`sf_castle_tower`，替换第 11 章重复石柱）、田野野花簇（`sf_plants_field`）、爆燃火花爆发（`sf_vfx_fire_burst`，用于火桶与地牢火盆点燃）与金光半月斩弧（`sf_vfx_gold_sweep`）。
  - 新增 `drawPathAwareCobbleWangLayer` 并将石板广场绘制次序调整至 `sf_wang_grass_dirt` 之后，按路径与苔藓角点遮罩透明化非石板草地区域，彻底消除诺瓦村古井与集市广场紧邻泥土大道处的 90° 直角裁切；同步将 `shouldPlaceCobblePlaza` 扩展至诺瓦村可进入小屋门廊与 `castle_tower` 塔基（零改动 `buildVillage`）。
- **Pass 54 · 经典《织梦岛》飞马疾行靴冲撞与洛克之羽空中跳劈（Milestone 74）**（`src/core/zeldaActions.js`、`src/entities/Player.js`、`index.html`）：
  - 新增纯逻辑 `computePegasusChargeState` 与 `evaluateAerialJumpSlash`：长按 `Shift` / `K`（`320ms` 蓄力）发动 **`520ms` 飞马疾行冲刺**（`2.05×` 高速冲锋，撞碎沿途草丛/陶罐/木桶，对小怪造成 `2` 点冲撞伤害并触发顿帧与星花，撞击墙壁或首领时弹回火花，同时保留短按 `Shift`/`K` 瞬闪无敌帧手感）。
  - 在洛克鸟之羽（`U`/`Z`）腾空期间按 `J`/`空格` 触发 **飞羽空中跳劈**（`+1` 伤害、`≥ 1.24×` 挥剑覆盖、`sf_vfx_gold_sweep` 金光斩弧 + 落地冲击波环），顶部装备栏对应槽位实时点亮 `.gear-active` 金辉。
- **Pass 55 · 户外昼夜光影气氛切换与装甲巨蟒预警光环 / 尾核动态点光（Milestone 75）**（`src/display/phaser4Fx.js`、`src/scenes/WorldScene.js`、`src/ui/PauseMenu.js`、`src/entities/BossSnake.js`、`index.html`）：
  - 在 `phaser4Fx.js` 新增 `TIME_OF_DAY_MODES` / `TIME_OF_DAY_PRESETS` / `resolveOutdoorTimeOfDay`（自动按章节呈现晴日 / 黄昏 / 星暮三态，或手动切换），并在 `attachCameraPostFx` 暴露实时 `setTimeOfDay`、在 `createDioramaPointLightRig` 扩展 `setLightPosition` 与 `setIntensityMultiplier`；暂停菜单单行内联新增 **`🌅 光照`（`#pause-tod-toggle`）** 开关（`pyquest:tod` 独立持久化，严格保持 `pauseScrollOverflow === 0` 且四按钮同排不换行）。
  - 为第 2 章与车轮战 `BossSnake` 增设蓄力突咬期脉冲 **金琥珀预警光环**（`0xf3a83b` / `0xffdd78`）及逐帧追踪末端发光尾核的 **红金动态 `PointLight`**（`boss:serpent_tail`，断尾或击败时干净销毁）。
- **Pass 56 · 星海孤岛 100% 探索完成度追踪器与全门禁上线（Milestone 76）**（`src/core/islandCompletion.js`、`src/ui/Spellbook.js`、`src/ui/WorldMap.js`、`index.html`、`README.md`）：
  - 新增零依赖纯模块 `computeIslandCompletion`，汇总 5 大孤岛探索支柱（`11` 章节通关 + `5` 隐藏秘宝 + `4` 心之碎片 + `2` 星辰遗物 + `10` 探索悬赏 = **`32` 项里程碑**）及 6 连车轮战状态，并动态生成指向下一未收集宝箱/心之碎片/遗物的中英双语探索线索。
  - 在魔典 `📊 学习报告` 嵌入带手绘徽记与进度条的 **🌟 星海孤岛全收集进度卡（`#sb-island-completion`）**，并在星海孤岛大地图顶栏 `#map-sub` 实时追加 `🌟 XX%` 完成度。

## 四轮 `soft-fantasy-arpg-assets v1.5.0` 装甲巨蟒与蛇尾核心暴击、4 帧墙炬、火山玄武岩/城镇石板广场与 4 枚心之碎片收集（Milestone 69–72，2026-12-22）

- **Pass 49 · 全部 11 项 `v1.5.0` 官方资产导出与 `public/anim/` WebP 体积瘦身（Milestone 69）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`tests/pass49-52-v15-serpent-torches-plaza-basalt-heartpieces.test.mjs`）：
  - 导出全部 11 项 `v1.5.0-curated-diorama-pack` 资产：3 套 4 帧动态精灵表（装甲巨蟒首领头 `boss_serpent_head_4f.webp`、翡翠铜甲体节与红金发光蛇尾核心 `boss_serpent_seg_4f.webp`、4 帧跃动地牢墙炬 `sf_wall_torch_lit_4f.webp`）、2 组无缝地砖 + `1024×1024` `4×4` 王氏拼接图（`sf_tile_cobble_plaza` / `sf_wang_grass_cobble` 与 `sf_tile_volcanic_basalt` / `sf_wang_floor_basalt`，cell-0 `MAE = 0.0`）以及 4 枚经典《织梦岛》进度道具图标（`sf_item_heart_container`、`sf_item_heart_piece`、`sf_item_pegasus_boots`、`sf_item_rocs_feather`）。
  - 为 10 张非草地主控的不透明 RGB 王氏图启用高保真 `Q92`（`method=6`）编码（严格保留 `sf_wang_grass_moss` 与 `sf_wang_grass_dirt` 无损 `c0_mae=0.000`），在新增全部 11 项高精资产的同时将 `public/anim/` 反而由 `11.86 MB` 瘦身至 **`11.24 MB < 12.00 MB`**（`271` 项，`0` 孤立 PNG/JPG）。
- **Pass 50 · 装甲巨蟒首领（`BossSnake`）重塑、经典蛇尾核心暴击与全地牢 4 帧跃动墙炬（Milestone 70）**（`src/core/combat.js`、`src/entities/BossSnake.js`、`src/scenes/WorldScene.js`、`src/scenes/worldHazards.js`、`src/scenes/worldProps.js`）：
  - 将第 2 章「巨蟒毕森」与 6 连车轮战第 2 关从史莱姆替身全面升级为独立 4 帧装甲巨蟒（闲置、蓄力、张口突咬、受击 4 段动画；破盾后 `clearTint()` 全彩本色呈现翡翠鳞甲、古铜护板与红金发光尾核）。
  - 接入纯逻辑 `evaluateSerpentTailHit` 与《织梦岛》经典 **Moldorm 蛇尾核心弱点暴击**：挥剑、星辰弓或疾风回旋镖命中末端发光尾节触发 `+1` 暴击伤害（`⚡ 蛇尾核心暴击！ / ⚡ Tail Core Crit!`），每掉 2 点 HP 断尾并自动将新的末端体节晋升为发光核心。
  - 全 11 章地牢巢穴与车轮战墙壁火把升级为 `sf_wall_torch_lit_4f`（`8 fps` 坐标错峰摇曳动画），与光晕及动态点光严格对齐。
- **Pass 51 · 第 5 章熔炉火山玄武岩王氏地板（`C5L`）与阳光城镇/神殿石板广场（Milestone 71）**（`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/ui/Minimap.js`）：
  - 新增纯逻辑 `isVolcanicBasaltSuperCell` 与 `shouldPlaceCobblePlaza`：为第 5 章迟缓深渊（`C5L`）核心战区铺设熔岩脉络闪耀的 `sf_wang_floor_basalt` 超网格王氏地板（小地图同步区分 `#4a241e` 熔岩核心与 `#6e4e47` 外缘石阶），并为诺瓦村古井/集市/屋前及野外神殿、书台铺设 `sf_wang_grass_cobble` 暖色石板广场（`0.0` 草地接缝，严守 `buildVillage` 冻结与纯净泥土大道）。
- **Pass 52 · 4 枚心之碎片进阶收集与手绘洛克之羽/飞马之靴 HUD 及暂停装备栏（Milestone 72）**（`src/core/heartPieces.js`、`src/core/state.js`、`src/core/save.js`、`src/data/maps.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/scenes/worldHazards.js`、`src/ui/HUD.js`、`src/ui/PauseMenu.js`、`src/ui/WorldMap.js`、`index.html`）：
  - 新增零依赖 `src/core/heartPieces.js` 与 Save `v2` 向后兼容可选字段 `heartPieces`（保持 `VALID_RELIC_IDS.length === 2` 与既有存档 100% 兼容），在第 3、5、7、9 章随机种子之后独立放置 4 枚浮空发光 **心之碎片**（支持走近拾取、`[E]` 交互与疾风回旋镖隔空卷取）；集齐 4/4 自动合成永久 **心之容器（`+1` 最大生命并全满）** 并播放高举动画与乐句；同步升级宝箱心之容器高举为 `sf_item_heart_container`。
  - 在顶部 `#hud-equip-strip` 新增手绘 **洛克鸟之羽（`U`）** 与 **飞马疾行靴（`⇧`）** 装备槽（移动端 `<= 560px` 自动精简零溢出）及心之碎片 `X/4` 徽记；在暂停菜单顶部新增 **四格核心装备与心之容器状态条（`#pause-gear-strip`）** 并紧凑校准排版至 **`0px` 纵向滚动溢出**；海图顶栏、情报栏与小地图同步追踪心之碎片进度。

## 五轮《织梦岛》星海孤岛大地图、全生态小地图、星枭石像铭文、魔典车轮战殿堂榜与题库长效分包（Milestone 64–68，2026-12-22）

- **Pass 48 · Switch《织梦岛》级星海孤岛大地图与交互式章节情报栏（Milestone 68）**（`src/ui/WorldMap.js`、`index.html`、`tests/pass44-47-minimap-statues-spellbook-chunks.test.mjs`）：
  - 重绘有机弯曲海岸线、双层海浪白沫、近海礁滩小岛、7 大生态水彩地貌（诺瓦低语草原、迷雾函数古林、风蚀阶梯台地、塔尔塔尔星图雪岭、熔炉火山盆地、翡翠双瀑河湖、黄金统计海湾与暗物质紫渊海角）、`10×6` 制图坐标网格（`A–J` / `1–6`）、8 向鎏金罗盘玫瑰、9 处双语地理注记与 **22 座手绘盒景地标**（严格保留全部 7 枚 `map_*` + `castle_medium` 既有基线与 `0.62` 缩放保护），并在当前所在章节徽章顶挂载勇者动态立绘信标。
  - 升级为左右双栏地图子界面（移动端竖屏自动上下堆叠），右侧新增实时 **星海孤岛情报栏（`#map-inspector` / `buildWorldMapChapterDossier`）**：鼠标悬停或方向键切换任意章节即实时预览网格坐标、生态画片、野外→迷宫→首领与护盾/封印状态、符文碎片与题库掌握度、BOSS 实操题、隐藏秘宝 / 诺瓦村 4 室内设施 / 车轮战纪录，并支持一键 `🚀 快速传送` 与直达该章 `📖 本章魔典`；底栏新增交互式地图筛选胶囊（`全部` / `🏰 首领未破` / `🗝️ 秘宝章节` / `🏠 城镇&斗技`）。
- **Pass 44 · 全生态同步小地图与 11 章海图秘宝/遗物追踪（Milestone 64）**（`src/ui/Minimap.js`、`src/ui/WorldMap.js`、`index.html`、`tests/pass44-47-minimap-statues-spellbook-chunks.test.mjs`）：
  - 在 `Minimap.js` 新增纯逻辑 `resolveMinimapCellColor`，直接复用高山霜雪/青岩、海岸金沙、星曜黑曜、皇家大理石、小屋木石与熔炉玄武岩地形判定，使右下角蓝金小地图逐格同步展示当前生态地貌；同步在 `computeMinimapMarkers` 中增补裂墙暗格与斗技场传送阵标记。
  - 在 `WorldMap.js` 新增 `buildWorldMapExplorerStats`，于海图顶栏实时显示 `秘宝 X/5 · 遗物 Y/2` 探索进度，并在第 2/4/6/8/10 章已解锁地标显示 `🗝️` / `🗝️✓` 隐藏宝箱徽章。
- **Pass 45 · 经典《织梦岛》星枭石像铭文交互与盾牌进阶修复（Milestone 65）**（`src/core/astronomyCodex.js`、`src/scenes/worldInteractions.js`、`src/core/relics.js`）：
  - 为第 4、6–11 章天文塔与圣殿巢穴内的可推星枭石像（`movable_statue`）接入 `[E]` 键铭文解读（`OWL_STATUE_INSCRIPTIONS` / `findNearestOwlStatue`，推箱移位后依然精准跟随），每座石像均给出对应 BOSS 的破招技巧与 P4A 天文编程锦囊。
  - 修复 `resolveHeroGearTier` 读取实时 `G.chestsOpened`，开启首个隐藏宝箱后 HUD 盾牌图标即刻进阶至 2 阶蓝晶星盾。
- **Pass 46 · 魔典学习报告 6 连车轮战殿堂纪录卡与错题本分章筛选（Milestone 66）**（`src/ui/Spellbook.js`、`index.html`）：
  - 在魔典 `📊 学习报告` 增设 `🏆 6 连首领车轮战 · 殿堂最佳纪录` 卡片，双轨展示普通与 `★ 极限观星` 最佳速通时间、评级徽章（`S`/`S+` 镶嵌黄金大师徽章）与一键直达 `⚔️ 挑战 6 连车轮战` 按钮。
  - 为 `错题复习` 页签接入按章筛选条（`全部` / `Ch.1`–`Ch.11`），便于学生考前按周次定向清零错题。
- **Pass 47 · 课程题库长效缓存分包与零警告生产构建（Milestone 67）**（`vite.config.js`、`README.md`）：
  - 在 `vite.config.js` 将 276 题双语题库、11 章实操题与天文速查拆分为独立 `quiz-data` 分包（`phaser` + `quiz-data` + `index` 三分包并行缓存），并将 `chunkSizeWarningLimit` 校准至 `1700`，实现 `npm run build` **0 警告**产出。

## 四轮 `soft-fantasy-arpg-assets v1.4.0` 星辰大法师首领、全员 13/13 情感立绘、高山雪冠/星曜黑曜王氏地砖与 4 首塞尔达乐句音效（Milestone 60–63，2026-12-22）

- **Pass 40 · 独立 8 帧「星辰大法师」法系首领与 6 段完整施法动画（Milestone 60）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/entities/BossCaster.js`、`tests/pass40-43-v14-archmage-emotions-stings.test.mjs`）：
  - 导出官方 `v1.4.0` 独立 8 帧 256×256 `sf_boss_archmage`（`boss_archmage.webp`）并注册 6 段完整动作（`idle` / `float` / `ward` / `windup` / `cast` / `stagger`），覆盖第 4 章「单位术士」、第 7 章「傅里叶魅影」、第 9 章「贝叶斯祭司」与 6 连车轮战第 4 关。
  - 保留星辰大法师深紫与古金手绘本色（仅护盾期叠加秘蓝晶光、按章节色调渲染光环/预警射线/法球），并在 420ms 咏唱预警窗播放高举法杖 `windup`、释放弹幕后接 `cast` 爆发帧，让弓箭「⚡ 破咏暴击」时机清晰直观。
- **Pass 41 · 补齐全部 4 枚城镇 NPC 情感立绘（13/13 完整立绘库）与实机逐句神情切换（Milestone 61）**（`src/assets/animSheets.js`、`src/ui/DialogueBox.js`、`src/data/cottageInteriors.js`）：
  - 导出 `sf_portrait_shopkeeper_happy`、`sf_portrait_blacksmith_proud`、`sf_portrait_villager_excited`、`sf_portrait_guard_alert`，至此全部 6 位可对话角色共 **`13/13`** 枚中性 + 情感手绘立绘全部实装。
  - 润色 7 位诺瓦村与室内 NPC 的中英双语台词，使对话第 1 句自然呈现中性问候、第 2 句动态切换至笑颜/得意/兴奋/警戒情感立绘，按 `E` 推进即可直观看到神情变化。
- **Pass 42 · 高山霜雪王氏雪冠、星曜黑曜仪式地砖与终盘星海微尘（Milestone 62）**（`scripts/export-anim-sheets.py`、`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/display/dioramaWeather.js`）：
  - 导出 `sf_tile_frost_snow` / `sf_wang_slate_snow` 与 `sf_tile_astral_obsidian` / `sf_wang_floor_obsidian`（`public/anim/` 共 `260` 项仅 **`11.86 MiB < 12 MiB`**）。
  - `shouldPlaceAlpineSnow` 严格限定雪冠落于 `C4F` / `C7F` 的 `3×3` 高山青岩核心区（`0px` 草雪接缝、零改动 `buildVillage`）；`isAstralObsidianSuperCell` 为 `C8L` / `C9L` / `C10L` 终盘巢穴铺设星曜黑曜石仪式地板，并在 `dioramaWeather.js` 中为三座星曜巢穴接入飘浮星辉微尘。
- **Pass 43 · 4 首塞尔达风 Opus `.ogg` 乐句音效、零环依赖 BGM 瞬时压低与全门禁发布（Milestone 63）**（`public/audio/`、`src/audio/foley.js`、`src/audio/bgm.js`、`src/audio/sfx.js`、`src/ui/BossIntro.js`、`src/scenes/worldInteractions.js`、`src/scenes/worldHazards.js`、`README.md`）：
  - 接入 `sting_puzzle_secret.ogg`（压力板/火盆全燃/时之机关/暗墙揭秘）、`sting_item_fanfare.ogg`（宝箱开启 + 遗物兑换高举，叠加轻脆箱扣拟音）、`sting_boss_intro.ogg`（首领横幅登场）与 `sting_inn_rest.ogg`（旅店星光苹果饮 / 铁匠炉火小憩 / 星辰女神像赐福），`public/audio/` 24 项总计仅 **`127.6 KB`**。
  - 通过叶子模块 `foley.setStingHook` 与 `bgm.duckForSting()` 实现零循环依赖的 1.25s–1.55s BGM 瞬时自动压低（不干扰弹窗压低状态 `bgm.isDucked()`），确保每次乐句与背景配乐和声分离、清澈动听。

## 四轮典藏兵甲宝藏与法杖冷却槽、羊皮纸对话框、立体声空间拟音及 `README.md` 全面焕新（Milestone 56–59，2026-12-22）

- **Pass 36 · 15 项官方软绘兵甲、金币宝藏堆、羊皮纸/蓝条 UI 与元素战技特效无损接入（Milestone 56）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`tests/pass36-39-armory-staves-spatial-audio.test.mjs`）：
  - 从只读 `soft-fantasy-arpg-assets` 导出最后 15 项精选高频资产为无损 WebP：3 阶星辰法杖（`sf_item_staff_blue`/`red`/`gold`）、白银/玄铁星甲展架（`sf_item_armor_white`/`dark`）、8+/10+ 枚金币堆与宝箱宝藏堆（`sf_loot_coins_stack_1`/`2`）、S 级黄金大师徽章（`sf_item_gold_token`）、王立星蓝挂旗（`sf_prop_banner_blue`）、幼树与石拱遗迹变体（`sf_tree_sapling`/`sf_ruins_arch`）、手绘蓝宝石冷却槽与羊皮纸面板（`sf_ui_bar_mana`/`sf_ui_panel_parchment`）及元素爆发特效（`sf_vfx_ice_burst`/`sf_vfx_rock_impact`）；`public/anim/` 共 `251` 项仅 **`11.40 MB < 12 MB`**。
- **Pass 37 · 四阶进化 Python 战技法杖、动态蓝宝石冷却槽与专属元素战技演出（Milestone 57）**（`src/core/skills.js`、`src/ui/HUD.js`、`index.html`）：
  - 为全部 4 阶课程战技（`def` → `ndarray` → `scipy` → `Bayes`）匹配进化星辰法杖图标（`skillStaffIcon`）与专属手绘元素演出：蓝金双月剑气波、四向冰晶向量爆发、星陨碎岩与紫焰冲击波、四向金光洞察十字斩。
  - HUD `#skill-badge` 升级为带法杖图标与 `sf_ui_bar_mana.webp` 边框的动态蓝宝石冷却条，释放战技后平滑回充并兼容蓝晶澄明药水瞬时清零。
- **Pass 38 · 羊皮纸卷轴对话框、星甲展架/星蓝挂旗陈设、首领首胜 10 金币宝藏与 S 级金徽（Milestone 58）**（`index.html`、`src/ui/modal.js`、`src/core/relics.js`、`src/scenes/ChapterScene.js`、`src/scenes/BossRushScene.js`、`src/scenes/worldProps.js`、`src/data/cottageInteriors.js`、`src/data/maps.js`）：
  - `#dialogue` 换装 `sf_ui_panel_parchment.webp` 暖调高对比度手绘羊皮纸底板；胜利封印页与 6 连车轮战 `S`/`S+` 评级镶嵌 `sf_item_gold_token.webp` 金徽。
  - 扩展 `resolveCoinDropTier` 支持 `8–9` 金币堆与 `10+` 黄金宝藏堆（完全兼容 `1/2/5` 既往契约），首次击败各章 BOSS 额外奖励 `+10 🪙` 宝藏堆；在 `VillageSmithy`、`VillageSanctum`、`VillageShop`、`BossRush` 及第 4/7/9/10/11 章星象/圣殿巢穴增设可交互玄铁/白银星甲展架（附 Python 防御式断言与纯函数架构格言）、王立星蓝挂旗与交错石拱遗迹，零改动冻结 `buildVillage`。
- **Pass 39 · 立体声世界空间拟音、`README.md` 里程碑 59 全量更新与全门禁验收（Milestone 59）**（`src/audio/foley.js`、`src/audio/sfx.js`、`src/entities/Slime.js`、`src/scenes/worldInteractions.js`、`src/scenes/worldHazards.js`、`README.md`）：
  - 新增纯函数 `computeWorldStereoPan`（限幅 `[-0.75, 0.75]`）与 `StereoPannerNode` 支持，受击、陶罐碎裂、炸墙爆破、裂纹塌陷与宝箱怪伏击音效按目标相对主角的左右方位自然呈现立体声定位。
  - 全面重写更新 `README.md`（从 Milestone 20 同步至 Milestone 59：完整键鼠/手柄操作表、6 大首领与 8 类敌人、4 座室内、双网格王氏地形、地牢机关、情感立绘与 Opus 混合音频架构）。
  - **全量门禁绿灯**：`216/216` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`276+139+11` 题库实跑、`WorldScene.js = 1,217 < 1,280` 行、`dist/` = **`26.58 MiB`**、`15/15` 回归、`e2e.mjs` + `e2e-lang-toggle.mjs` 及 4 档分辨率 + `20×` 重启实机验收 `0` 报错。

## 四轮 `soft-fantasy-arpg-assets v1.3.0` 生机世界、情感立绘、手绘键帽遗物 UI 与真实拟音生态音景接入（Milestone 52–55，2026-12-22）

- **Pass 32 · 14 项 `v1.3.0` 资产无损导出与会呼吸的微缩生机世界（Milestone 52）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`tests/pass32-35-v13-living-world-foley.test.mjs`）：
  - **全部 14 项 `v1.3.0-living-world-ui` 官方资产无损 WebP 导出**：新增 4 套生态动态精灵表（3 帧微风摇曳树冠 `sf_tree_wind_sway_3f.webp`、3 帧摇曳野花丛 `sf_flowers_sway_3f.webp`、4 帧炉火/烟囱袅烟 `sf_hearth_flame_smoke_4f.webp`、3 帧开箱动画序列 `sf_chest_open_seq_3f.webp`）、3 枚角色情感立绘（`sf_portrait_hero_determined.webp`、`sf_portrait_hero_surprised.webp`、`sf_portrait_elder_happy.webp`）及 7 枚手绘键帽/手柄/地牢地图/罗盘/首领钥匙/存档横幅 UI 精灵；`public/anim/` 共 `236` 项仅 **`11.08 MB < 12 MB`**，零新增非白名单 PNG。
  - **动态环境微风与开箱序列**：在零改动冻结 `buildVillage` 的前提下，为野外阔叶树冠与草地野花接入坐标错峰摇曳动画（`staggerSpriteAnim`），为诺瓦村庄屋外屋顶添加袅袅炊烟（`sf_chimney_smoke_puff`），为草药铺壁炉、铁匠铺熔炉与星光旅店炉灶点亮跳动炉火（`sf_hearth_flame_flicker`），并让世界宝箱开启播放 3 帧开盖序列后再稳落 `sf_chest_open`。
- **Pass 33 · 动态情感对话立绘与非阻塞战斗反应弹幕（Milestone 53）**（`src/ui/DialogueBox.js`、`src/ui/HeroCallout.js`、`src/entities/Slime.js`、`src/scenes/ChapterScene.js`、`src/scenes/BossRushScene.js`、`index.html`）：
  - **逐句情感立绘切换**：新增纯函数 `resolveDialogueLinePortrait`（完全兼容既有 `inferSpeakerPortrait` 契约），按台词情感与 `mood` 实时在长老慈祥欢笑（`sf_portrait_elder_happy`）及勇者坚定/惊愕立绘间自然切换。
  - **非阻塞战斗立绘反应条（`#hero-callout`）**：新增 `pointer-events: none` 左下角迷你立绘气泡，遭遇宝箱怪伏击时弹出勇者惊愕警示（`sf_portrait_hero_surprised`），击碎首领符文护盾或开启 6 连车轮战时弹出勇者坚定宣言（`sf_portrait_hero_determined`），绝不暂停战斗或干扰 E2E 流程。
- **Pass 34 · 手绘实体键帽、地牢地图/罗盘/首领钥匙遗物与存档横幅（Milestone 54）**（`src/display/dioramaVfx.js`、`src/ui/RuneCompass.js`、`src/ui/WorldMap.js`、`src/ui/PauseMenu.js`、`src/ui/modal.js`、`index.html`）：
  - **世界气泡与菜单手绘键帽**：升级头顶悬浮 `WorldPromptBubble` 以手绘 `sf_ui_keycap_e` / `sf_ui_gamepad_abxy` 呈现 `[E]`/`[A]` 提示；对话框 `#dlg-next`、暂停菜单键位表同步点缀 `E`/`Space` 手绘键帽与手柄即插即用行（并补齐 `O/V` 疾风回旋镖说明，保持 `960×640` 零溢出）。
  - **地牢遗物图标与标题存档卷轴**：HUD 地图按钮 `#btn-hud-map` 与世界地图标题升级为手绘羊皮地图卷轴 `sf_ui_icon_dungeon_map`；`RuneCompass` 新增 `compassIconForTarget`（指向破盾符文/封印门时切换为金绘 `sf_ui_icon_boss_key`，其余显示 `sf_ui_icon_compass`），击碎首领护盾时同步升起金色首领钥匙徽记；标题页与暂停存档区接入 `sf_ui_panel_save_slot` 卷轴横幅（`#title-save-slot` 独立于 `#btn-start`，严格保留按钮原文契约）。
- **Pass 35 · 20 项 Opus-in-OGG 真实拟音与四生态无缝环境音景（Milestone 55）**（`public/audio/*`、`src/audio/foley.js`、`src/audio/sfx.js`、`src/audio/bgm.js`、`src/entities/Player.js`、`src/scenes/WorldScene.js`）：
  - **零启动阻塞混合拟音层**：将 `140 KB` 的 16 项真实动作拟音与 4 套无缝生态循环音景放入独立 `public/audio/`，由纯 ESM 叶子模块 `src/audio/foley.js` 在 WebAudio 解锁后后台异步解码并无缝叠加至 `sfx.js`（新增 `bombFuse` 与 `swimStroke`，不支持 Ogg Opus 时静默回退 WebAudio 合成，零 `BootScene` 加载失败风险）。
  - **四生态自动环境音景**：新增 `resolveSceneAmbience`，自动为野外草地/森林/高山播放微风鸟鸣（`village`）、小屋室内播放壁炉噼啪（`interior`）、第 9/11 章海岸播放浪潮（`coast`）、地牢/圣殿/车轮战播放洞窟回响（`dungeon`），完整联动静音、音量滑块、弹窗压低（ducking）与切后台休眠。
  - **全量门禁绿灯**：`212/212` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`276+139+11` 题库实跑、`WorldScene.js = 1,217 < 1,280` 行、`dist/` = **`26.24 MiB`**（`dist/audio/*.ogg` 已打包、`dist/assets/diorama` 已剔除）、`15/15` 回归、`e2e.mjs` + `e2e-lang-toggle.mjs` 及 4 档分辨率 + `20×` 重启实机验收 `0` 报错。

## 四轮 `soft-fantasy-arpg-assets v1.2` 全量接入：多帧动作与疾风回旋镖、塞尔达地牢机关与矿车铁轨、古苔瀑灵神卫与宝箱怪及 6 连车轮战（Milestone 48–51，2026-12-22）

- **Pass 28 · 14 项 `v1.2` 资产无损导出、多帧主角动作、5 项官方音效与疾风回旋镖（`O`/`V`）（Milestone 48）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/audio/sfx.js`、`src/core/zeldaActions.js`、`src/core/bounties.js`、`src/entities/Player.js`、`src/scenes/worldHazards.js`、`index.html`、`tests/pass28-31-v12-gadgets-moss-boomerang.test.mjs`）：
  - **全部 14 项 `v1.2` 官方资产无损 WebP/PNG 导出**：将四向星辰弓（`hero_bow_4dir.webp`）与涉水游泳（`hero_swim_4dir.webp`）原地升级为每向 2 帧完整拉弓放箭/划水动作（8 帧表），新增 2 帧高举庆祝姿势（`hero_item_get_2f.webp`）、4 帧陶罐碎片特效（`vfx_pot_shards_4f.webp`）、8 帧远古苔木守护者 BOSS（`boss_moss_guardian.webp`）、4 帧宝箱怪（`enemy_mimic.webp`）、7 项地牢机关/铁轨/回旋镖世界精灵及紧凑 HUD 图标 `sf_ui_icon_boomerang.png`；`public/anim/` 共 `222` 项仅 **`10.59 MB < 12 MB`**，零多余非白名单 PNG/JPG。
  - **经典织梦岛疾风回旋镖（`O` / `V`）与第 10 枚大师悬赏**：新增纯函数 `computeBoomerangPose`、5 项 WebAudio 音效（`boomerangThrow`/`potSmash`/`floorCrumble`/`switchTick`/`mimicChomp`）与左上角装备条回旋镖槽位（绝不改动 `#hearts`）；回旋镖可跨渊眩晕小怪（`1.9s`）、削血未护盾 BOSS、隔空切水晶/时之开关、击碎陶罐与草丛并卷回远方星币/宝石/药水，解锁第 10 枚悬赏 `gale_boomerang`（`🪃 疾风回旋客 / Gale Boomerang Ace`）。
- **Pass 29 · 经典塞尔达地牢机关（陶罐、塌陷裂纹地板、时之沙漏开关、可推猫头鹰骑士雕像）与高山矿车铁轨（Milestone 49）**（`src/core/dungeonPuzzles.js`、`src/display/softVfx.js`、`src/scenes/worldProps.js`、`src/scenes/worldHazards.js`、`src/data/maps.js`）：
  - **可举可摔陶罐与裂纹塌陷地板**：扩展 `findNearestLiftableBarrel` 同时支持木桶与陶罐（`clay_pot`），击碎触发 `sf_fx_pot_shards` 与清脆陶片音效；新增纯状态机 `stepCrackedFloorTile`（`intact → shaking 420ms → collapsed 3600ms → intact`），踩塌后形成临时陷阱，可用羽毛跳跃或冲刺凌空越过且 3.6 秒后自动复原防卡关。
  - **时之沙漏开关、可推石像与矿车铁轨**：新增 `evaluateTimedSwitch`（`6.5s` 倒计时与末 2 秒急促滴答），触发后于限时内抵达中厅符文或联动机关即可开启时之星光秘藏（`+3 🪙` 与 10 秒赋能）；第 4、6–11 章神殿/观星台巢穴将推箱升级为雕花猫头鹰骑士石像（`sf_movable_statue`）；`C4F`/`C7F` 高山矿车下方铺设三段弯直相连的铁轨（`sf_minecart_track_curve` + `sf_minecart_track_h`）。所有新机关通过 `findSafeIndoorSpot` 在深渊切割之后落位，零改动冻结 `buildVillage` 与全 11 章既定随机序列。
- **Pass 30 · 第 6 位全新 BOSS「古苔瀑灵神卫」与第 8 类敌人「宝箱怪」伏击（Milestone 50）**（`src/entities/BossMossGuardian.js`、`src/entities/Slime.js`、`src/data/chapters.js`、`src/scenes/WorldScene.js`、`src/data/maps.js`）：
  - **`BossMossGuardian` 实装第六章翡翠优化迷宫（`C6L`）**：8 帧 256×256 全动画首领交替施展 Phaser 4.3 径向渐变预警的「翡翠根脉震波」（可用羽毛跳跃跃过触发 `sky_vaulter`）与 3/5 联发可弹反「瀑灵孢子潮」，保持 `hp=10` 与 `e2e-ch6.mjs` 全兼容。
  - **`Mimic` 宝箱怪伏击**：第 6–11 章巢穴偏角新增伪装为普通宝箱的宝箱怪，主角靠近 `<= 210px` 或先手攻击即张口咬击苏醒（`mimicChomp`），击败必掉 5 枚红宝石星币与药水/红心。
- **Pass 31 · 6 连星辰首领车轮战、`WorldScene.js` 瘦身与全门禁/线上验收（Milestone 51）**（`src/core/bossRush.js`、`src/scenes/BossRushScene.js`、`src/ui/AreaBanner.js`、`src/ui/modal.js`、`src/core/dialogueChoices.js`、`src/data/cottageInteriors.js`、`src/core/actionRibbons.js`、`src/scenes/worldInteractions.js`、`src/scenes/WorldScene.js`、`tests/*.test.mjs`）：
  - **6 连完整首领谱系车轮战与动作锦囊**：在车轮战第 3 关加入「古苔瀑灵神卫」凑齐全部 6 大独立首领，同步升级 6 生态舞台主题与双语文案；新增第 5 条回旋镖首遇动作锦囊；提取 `triggerWorldHeroHoist` 与 `shatterWorldBreakable` 将 `WorldScene.js` 进一步精简至 **`1,215 < 1,280`** 行。
  - **全量门禁绿灯**：`208/208` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`276+139+11` 题库实跑、`dist/` = **`25.64 MiB`**（`dist/assets/diorama` 已剔除）、`15/15` 回归、`e2e.mjs` + `e2e-ch6.mjs`（`34/34`）+ `e2e-lang-toggle.mjs` 及 4 档分辨率 + `20×` 重启实机验收 `0` 报错。

## 四轮 `soft-fantasy-arpg-assets v1.1.0` 地形与立体层次、经典塞尔达回旋斩及实操演练升级：四生态原比例王氏地板、单向跳崖与深渊吊桥、蓄力 360° 旋风斩、11 周魔典实操演练与构筑去重（Milestone 44–47，2026-12-22）

- **Pass 24 · 4 张 `v1.1.0` 1024×1024 双网格王氏地形全量接入（Milestone 44）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/textures/softTerrain.js`、`src/textures/ground.js`、`tests/pass24-27-v11-elevation-spin.test.mjs`）：
  - **10 项 `v1.1.0` 官方无损 WebP 资产导出**：新增 4 张 `1024×1024` 4×4 王氏角点自动拼接表（`sf_wang_grass_slate`、`sf_wang_dirt_slate`、`sf_wang_floor_marble`、`sf_wang_wood_stone`）与 6 枚 2.5D 高差/吊桥/瀑布摆件（`sf_cliff_ledge_south`、`sf_cliff_face`、`sf_cliff_corner_sw`、`sf_cliff_waterfall`、`sf_bridge_rope_h`、`sf_bridge_rope_v`）；`public/anim/` 共 `210` 项仅 **`10.00 MB < 12 MB`**，无任何冗余 PNG/JPG。
  - **原生比例超网格王氏地板与高山青岩衔接**：新增 `drawSuperDualWangLayer`（以 `256×256` 2×2 超网格绘制，保留原版 4×4 大理石方砖与木纹地板尺寸而不微缩），为 `VillageShop` / `VillageSmithy` / `VillageInn` 铺设蜂蜜橡木↔石壁炉过渡地面（`sf_wang_wood_stone`），为 `VillageSanctum` / `C11L` / `BossRush` 铺设皇家金嵌象牙大理石中殿与旅石柱廊过渡（`sf_wang_floor_marble`）；为 `C4F` / `C7F` 高山高原接入与 `sf_wang_grass_moss` 0 号格逐像素一致（`MAE = 0.0`）的草地↔高山青岩王氏露头（`sf_wang_grass_slate`）与路缘衔接（`sf_wang_dirt_slate`）。
- **Pass 25 · 2.5D 单向跳崖台阶、石崖瀑布与可通行深渊绳索吊桥（Milestone 45）**（`src/core/elevationLedges.js`、`src/scenes/worldProps.js`、`src/scenes/worldHazards.js`、`src/textures/ground.js`、`src/data/maps.js`、`tests/pass4-wang-and-inn.test.mjs`）：
  - **经典织梦岛南向单向跳崖**：新增零 Phaser 依赖 `src/core/elevationLedges.js`（`evaluateSouthLedgeHop` 135ms 推崖判定 + `stepLedgeHop` 380ms 抛物线越崖动画与落地尘雾），向北阻挡、向南长推一跃而下，接入 `buildForest` 与 `buildField` 开阔草坪且严格位于 `rand()` 序列之后（零改动冻结的 `buildVillage` 与全 11 章既定坐标）。
  - **石崖瀑布与深渊绳索吊桥**：为全野外水塘接入带青绿柔光与水雾涟漪的石崖瀑布口 `cliff_waterfall_mouth`；升级地牢 `carveSafeAbyssChasms` 与 `buildVoidUnionMask` 支持 `bridgedVoidCells`，在星海/熔岩深渊上架设可稳步行走的双绳木板吊桥 `rope_bridge`（`h`/`v`）。
- **Pass 26 · 长按 `J`/`Space` 360° 旋风回旋斩与魔典 11 周 BOSS 实操演练（Milestone 46）**（`src/core/zeldaActions.js`、`src/core/bounties.js`、`src/audio/sfx.js`、`src/entities/Player.js`、`src/scenes/worldInteractions.js`、`src/scenes/WorldScene.js`、`src/ui/QuizOverlay.js`、`src/ui/Spellbook.js`、`index.html`、`tests/zelda-gameplay.test.mjs`）：
  - **经典塞尔达蓄力 360° 旋风斩**：长按 `J` 或 `Space` 满 `460ms` 进入星辉蓄力漫步状态（`0.64×` 移动速度、`#hud-eq-sword-slot.spin-ready` 金辉脉冲与剑刃蓄力音），松手释放 360° 旋风剑环（`sf_vfx_spin_ring`，范围 `236px`、`+1` 伤害、强击退、可弹反敌方法球并一次清割周身灌木/木桶/水晶开关），新增第 9 枚大师悬赏 `hurricane_spin`（`🌪️ 旋风剑圣 / Hurricane Blademaster`）。
  - **魔典 11 周《天文锦囊》零惩罚实操演练**：为 `QuizOverlay.open` 新增 `liveCodePractice` 模式，并在魔典《天文锦囊》全部 11 张章节卡片底部加入 `💻 实操演练 / Live Code Lab` 按钮，随时在 Pyodide + NumPy 沙盒中免费重练任意章节的 BOSS 真题代码而不扣血、不覆盖通关进度。
- **Pass 27 · 构筑体积去重、发布审计与全门禁验收（Milestone 47）**（`.gitignore`、`vite.config.js`、`tests/pass15-release-audit.test.mjs`、`tests/pass24-27-v11-elevation-spin.test.mjs`）：
  - **零损去重外部预览包**：将外部资产同步产生的 `public/assets/diorama/` 加入 `.gitignore` 并在 `vite.config.js` 增加 `prune-sdk-preview-pack` 打包后清理钩子（保留本地磁盘文件不删除，`dist/` 精简至 **`25.02 MiB`** 且不含 `dist/assets/diorama`）；`WorldScene.js` 保持 **`1,228 < 1,280`** 行。
  - **全量门禁与四分辨率实机通过**：`204/204` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` 题库实跑、`15/15` 回归、`e2e.mjs` + `e2e-lang-toggle.mjs`、`4` 档分辨率 + `20×` 场景重启与单向跳崖/深渊吊桥/蓄力旋风斩/魔典实操演练全流程实机验收 `0` 报错。

## 四轮终极织梦岛视效、Phaser 4.3 光影与游戏手感打磨：绘本标题页与 11 章群岛海图、定向提灯/花窗光柱与 SDF 震波、翠风灵药/5 生态车轮战及首遇动作锦囊（Milestone 40–43，2026-12-21）

- **Pass 20 · 织梦岛微缩模型标题页与 11 章完整手绘群岛海图（Milestone 40）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`index.html`、`src/ui/modal.js`、`src/ui/WorldMap.js`、`tests/pass20-23-final-polish.test.mjs`）：
  - **5 项官方 `soft-fantasy-arpg-assets` 无损 WebP 资产导出**：新增 `sf_castle_large`、`sf_pennant`、`sf_supply_crates`、`sf_chest_red` 与 `sf_item_potion_green`（`public/anim/` `200` 文件仅 **`7.89 MB < 10 MB`**）。
  - **金色暮光绘本标题页与首开焦点规则**：以手绘城堡徽章 `sf_castle_large.webp`、暖金暮光径向星海、羊皮玻璃操作卡与浮雕金红主按钮重塑 `#title`（兼容 `1024×600`、`1440×900`、`1920×1080` 与 `390×844` 零裁切，保留全部 DOM ID 与 `data-i18n`），并在打开时自动聚焦 `#btn-start`（无 `?ta=1` 时）。
  - **11 章全绘本群岛冒险地图**：为 `WorldMap.js` 绘制碧蓝星海、浅滩白沫与羊皮群岛海岸线，补全第二部第 9–11 章三座手绘地标（常春藤古石柱、星图哨塔、王立城堡，共 `11` 枚插画且自动避让标签）。
- **Pass 21 · Phaser 4.3 定向提灯光束、彩绘花窗渐变光柱、SDF 径向渐变预警与低显存 `AddEffectShine`（Milestone 41）**（`src/display/phaser4Fx.js`、`src/scenes/worldProps.js`、`src/entities/BossTitan.js`、`src/entities/BossSlime.js`）：
  - **暗殿定向提灯扇形光束**：新增纯逻辑 `computeLanternConeGeometry` 并在 `attachChamberDarknessMask` 中沿主角四向朝向绘制柔边扇形透光光束（`Cave`/`C8L`/`C10L`，零额外 WebGL FBO 开销）。
  - **Phaser 4.3 渐变图形与宝箱光泽**：为皇家圣殿 `sanctum_window` 接入 `Graphics#fillLinearGradient` 彩绘斜射光柱；为 `BossTitan` 重击预警与 `BossSlime` 跃击震波接入 `fillRadialGradient` 径向渐变危险区；为隐藏宝箱接入单场景限额 1 个的 `Phaser.Actions.AddEffectShine` 扫光并在开启/销毁时彻底释放显存。
- **Pass 22 · 跳跃弹性挤压、金币弹跳反馈、错峰循环动画、翠风灵药与 5 生态演进 BOSS 车轮战（Milestone 42）**（`src/entities/Player.js`、`src/ui/HUD.js`、`src/scenes/worldInteractions.js`、`src/scenes/worldProps.js`、`src/entities/Slime.js`、`src/data/maps.js`、`src/core/bossRush.js`、`src/scenes/BossRushScene.js`）：
  - **视觉挤压弹性与同步金币反馈**：为羽毛跳跃起跳与落地加入 `t=0` 同步锚定 `SCALE`、绝不触碰碰撞体的轻弹挤压（`7/7` 不变量零漂移）；为 `#hud-coins` 加入金币入袋弹跳反馈；为多实例火把、敌人与火盆加入坐标错峰初始帧 `staggerSpriteAnim`。
  - **翠风灵药（`sf_item_potion_green`）与 5 生态演进斗技场**：野猪/哥布林概率掉落翠风灵药（`+15%` 疾风步速、冲刺冷却 `-32%` 并回 `+1 ❤`）；新增 `getBossRushStageTheme`，为 5 关车轮战争场配备 4 面飘扬三角旗 `sf_pennant`、补给箱 `sf_supply_crates`、随关卡递进点燃的 4 座角火盆（`1→2→3→4`），并在第 2→3 与第 4→5 关中场开启猩红补给箱 `sf_chest_red` 掉落翠风灵药与星币。
- **Pass 23 · 首遇语境动作锦囊、模态弹窗焦点栈还原与全分辨率 `web-game-playtest` 验收（Milestone 43）**（`src/core/actionRibbons.js`、`src/scenes/worldInteractions.js`、`src/scenes/WorldScene.js`、`src/ui/confirmModal.js`、`src/ui/PauseMenu.js`、`src/ui/Spellbook.js`、`src/ui/WorldMap.js`、`tests/pass20-23-final-polish.test.mjs`）：
  - **非阻塞首遇动作锦囊**：新增零 Phaser 依赖 `actionRibbons.js`（持久化至独立 `pyquest:ribbons:v1`，绝不改动存档 `v2`），在首次接近地刺/震波（`U`/`Z`）、未燃火盆/法师（`I`/`X`）、敌方法球（`L`/`C`）或可举木桶（`F`）时各轻提示一次；`WorldScene.js` 仅增 2 行维持 **`1,223 < 1,280`** 行。
  - **键盘焦点栈还原与全门禁通过**：为 `confirmModal`、`PauseMenu`、`Spellbook` 与 `WorldMap` 补齐关闭时焦点还原；全量门禁绿灯（`197/197` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` 题库实跑、`15/15` 回归、`e2e.mjs` + `e2e-lang-toggle.mjs`、`4` 档分辨率 + `20×` 场景重启 `0` 报错）。

## 三轮织梦岛画面和谐与官方地标/装备成长精修：水路无痕衔接与高山王氏地形、等比深渊与象牙圣殿墙帽、星图哨塔/翡翠红晶掉落/HUD 装备三阶进化及绘本步石道路（Milestone 37–39，2026-12-21）

- **Pass 17 · 野外水路接缝消除、高山高原 Wang 地形统一、道路/水塘树木清理、等比 2.5D 深渊与皇家圣殿象牙金大理石墙帽（Milestone 37）**（`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/data/maps.js`、`index.html`、`tests/pass17-18-harmony-landmarks-gear.test.mjs`）：
  - **水岸与道路无痕融合**：新增纯逻辑 `computeWaterOverPathAlpha` 与路径感知水体 Wang 绘制 `drawPathAwareWaterWangLayer`，在保留水波/白沫/泥岸的同时透明化覆盖在 `T.PATH` 上的不透明草块，彻底消除诺瓦村池塘上方道路的 90° 方形草地缺口。
  - **高山高原（`C4F`/`C7F`）融入 P2.6 Wang 生态与全野外树/灌木清理**：取消 `C4F`/`C7F` 全屏高噪点灰石铺装，改用清冷高地 Wang 草地/苔原并仅在矿车/遗迹/哨塔下方羽化点缀山岩；在不改变任何 `rand()` 与 `forbidden` 序列（确保全 11 章符文/宝箱/敌人坐标 100% 不变、冻结 `buildVillage` 零改动）前提下，过滤所有落在道路广场或水塘内的随机树丛与灌木，并将第 2 章池塘内 2 株荧光蘑菇移至岸边草地。
  - **等比 2.5D 深渊切缘与皇家圣殿象牙金墙帽**：以全比例圆角石缘与 50° 斜切崖壁 `drawTrueScaleAbyssChasms` 替代旧 1/4 比例微型砖格 `wangFloorPit` 光环；为 `VillageSanctum` 与 `C11L` 的雕刻墙帽及门楣引入暖象牙香槟大理石提亮分级；将 `#boss-intro` 标题条移至上方宽屏留白区（`padding-top: 104px`），不再遮挡 BOSS 战中央区域。
- **Pass 18 · 8 项官方 `soft-fantasy-arpg-assets` 地标、翡翠/红晶多档战利品与三阶进化 HUD 装备栏（Milestone 38）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/core/relics.js`、`src/data/maps.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/ui/HUD.js`、`index.html`、`tests/pass15-release-audit.test.mjs`）：
  - **星图哨塔、常春藤古石柱与经典塞尔达多档晶币**：新增官方 `sf_astral_tower`（蓝瓦发光窗哨塔，装点第 4/7/11 章野外）与 `sf_stone_pillars`（常春藤古石柱，装点第 2/3/9/11 章）；新增纯逻辑 `resolveCoinDropTier`，让精英怪掉落翠绿翡翠晶石（`sf_loot_gem_green`，`+2 🪙`）、炸开暗格墙壁掉落璀璨红宝石（`sf_loot_gem_red`，`+5 🪙`）。
  - **HUD 剑盾三阶外观进化**：新增 `resolveHeroGearTier` 与 4 枚官方高阶剑盾图标（`sf_ui_icon_sword_2/3.png`、`sf_ui_icon_shield_2/3.png`），随章节推进、隐藏宝箱与日冕/月影遗物自动进化为「银辉星剑 → 曜金星铸剑」与「星纹坚盾 → 湛金星辉镜盾」。
- **Pass 19 · 织梦岛绘本级步石夯土道路精修（Milestone 39）**（`scripts/export-anim-sheets.py`、`public/anim/sf_wang_grass_dirt.webp`、`public/vfx/terrain_dirt.jpg`、`src/textures/softTerrain.js`、`tests/pass16-clean-koholint-path.test.mjs`）：
  - **平衡「简洁不杂乱」与「手绘不单调」的黄金甜点**：将道路夯土材质升级为多尺度水粉笔触土壤 + 稀疏温润嵌入式小卵石（`luma_std = 4.93`，`H_MAE = 0.000`，`V_MAE = 0.000`，`moss_c0_MAE = 0.000`），雕刻 2.5D 下沉暖陶土坎与草叶投影，并在主干道与小径安全内缩区（距路缘 ≥30px）以 `drawStorybookPathDetails` 点缀疏朗圆润的暖砂岩步石与柔和行道日照脊线。

## 简洁织梦岛风格野外夯土道路精修（Milestone 36，2026-12-21）

- **Pass 16 · 织梦岛（Link's Awakening）极简暖陶夯土道路与零碎石/零马赛克路面重构（Milestone 36）**（`scripts/export-anim-sheets.py`、`public/anim/sf_wang_grass_dirt.webp`、`public/vfx/terrain_dirt.jpg`、`src/textures/softTerrain.js`、`tests/pass16-clean-koholint-path.test.mjs`）：
  - **高噪点碎石路面全面替换为简洁暖陶夯土**：在 `scripts/export-anim-sheets.py` 新增 `export_m36_clean_koholint_path`，基于只读官方草地 `Floor_Overworld_Grass.jpg` 完全一致的周期边缘（与 `sf_wang_grass_moss.webp` 0 号草格 `MAE = 0.000` 零接缝）合成 4×4 双网格 Wang 道路表 `sf_wang_grass_dirt.webp`（`H_MAE = 0.000`、`V_MAE = 0.000`、路面亮度标准差由 `23.79` 降至 **`1.89`**、体积缩减 `41%` 至 `325 KB`）与 `512×512` 无缝夯土地砖 `terrain_dirt.jpg`（供 `C4F`/`C7F` 高山板岩地图使用），呈现干净流畅的草叶悬垂边、暖陶凹陷路缘与柔和日照微起伏。
  - **移除重叠鹅卵石马赛克与 9 宫格碎石路缘**：在 `src/textures/softTerrain.js` 中彻底移除主干道 `soft.cobble` 半透明同心圆马赛克叠层与高山地图的 `stampPathCurbBorders` 碎石路缘，改以极淡暖光路面脊线突出宽大道层次；全量门禁通过（`187/187` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`dist/` = **`22.51 MiB`**、`15/15` 回归、实机截图 0 报错）。

## 四轮视效、装备与 BOSS 博弈升级：地形与圣殿精修、手绘箭矢/金币/蓝药/永久遗物与织梦岛装备栏、BOSS 跃空震波反制及 11 周天文锦囊（Milestone 32–35，2026-12-21）

- **Pass 12 · 野外双网格 Wang 苔原/石板路无痕过渡、皇家圣殿石帽建筑统一与弹窗瞬隐提示条（Milestone 32）**（`src/textures/softTerrain.js`、`src/data/cottageInteriors.js`、`src/textures/ground.js`、`src/display/softVfx.js`、`src/data/maps.js`、`src/ui/DialogueBox.js`、`src/ui/QuizOverlay.js`、`src/ui/PauseMenu.js`、`src/ui/Spellbook.js`、`src/ui/WorldMap.js`、`tests/pass12-terrain-sanctum-craft.test.mjs`）：
  - **消除野外 Wang 苔原 128px 方形裁切与石板路生硬台阶**：新增纯逻辑 `shouldPlaceOutdoorMoss`（全野外地图统一避让道路与水岸 1 格范围，消除诺瓦村等地图的方形草地切角）与多环羽化遮罩 `buildFeatheredUnionMask`（将双格大道核心石板以 `224px` 和谐比例柔和过渡至 `Grass↔Dirt` 边缘）。
  - **皇家圣殿建筑一致性与第 11 章毕业圣殿精修**：`VillageSanctum` 切换为雕刻石质墙帽（`wallCapTexture: 'diorama_wall_cap'`，并同步在 `makeIndoorForegroundTexture` 生效）取代原木墙帽；`decorateDioramaDungeon` 对圣殿大理石地面跳过地牢排水格栅与墙裂；第 11 章 `C11L` 拉开北侧祭坛与 BOSS 出生点间距避免叠压；所有模态弹窗与对话打开瞬间（暂停场景前）立即隐藏底部 `#hint` 提示条。
- **Pass 13 · 14 项官方动作/战利品/UI 资产全量接入：手绘羽箭、星辰金币、蓝晶澄明药水、永久观星遗物、斗技场传送门与织梦岛装备栏（Milestone 33）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/core/relics.js`、`src/core/state.js`、`src/core/save.js`、`src/core/dialogueChoices.js`、`src/entities/Player.js`、`src/entities/Slime.js`、`src/scenes/worldHazards.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/scenes/WorldScene.js`、`src/scenes/BossRushScene.js`、`src/data/cottageInteriors.js`、`src/data/maps.js`、`index.html`、`src/ui/HUD.js`、`tests/pass13-arrows-coins-relics-hud.test.mjs`）：
  - **14 项官方 `soft-fantasy-arpg-assets` 资产无损导出**：将 `Item_Arrow.png` 精准顺时针旋转 `-45°` 导出为水平朝东 `112×40` 无损 WebP（`sf_item_arrow.webp` 仅 `1.2 KB`），配合 2.5D 地面投影让星辰弓箭矢跃过深渊立体可辨；同步导出 `sf_arena_portal`、`sf_loot_coin`、`sf_item_potion_blue`、`sf_item_amulet_sun`、`sf_item_amulet_moon`、`sf_lamp_wall`、`sf_daisy_clump` 及 6 枚紧凑手绘 HUD 装备槽图标（`public/anim/` `187` 项仅 `7.75 MB`）。
  - **星辰金币、蓝晶澄明药水与双永久观星遗物**：新增零 Phaser 依赖 `src/core/relics.js` 与向后兼容的存档 `v2` 可选字段 `coins`/`relics`；击杀怪物/破桶/首次答对符文/机关/宝箱掉落星辰金币，可在诺瓦村杂货书屋与铁匠锻坊兑换永久遗物「☀️ 日冕护符」（箭速 `+20%`、赋能 `+3s`）与「🌙 月影星盘」（战技冷却 `-20%`、`155px` 掉落磁吸）；法师与双晶共鸣掉落「💧 蓝晶澄明药水」瞬间重置战技冷却并赐 8 秒澄明加速；左上角新增独立于 `#hearts` 的精致织梦岛手绘装备栏与金币/遗物徽标；第 11 章野外与车轮战争场实装手绘蓝金 `sf_arena_portal`。
- **Pass 14 · 多阶段 BOSS 跃空/破咏反制博弈与魔典 11 周《天文锦囊》速查标签页（Milestone 34）**（`src/core/bossPatterns.js`、`src/core/astronomyCodex.js`、`src/core/bounties.js`、`src/entities/BossTitan.js`、`src/entities/BossSlime.js`、`src/entities/BossSnake.js`、`src/entities/BossCaster.js`、`src/entities/BossMirror.js`、`src/scenes/worldHazards.js`、`index.html`、`src/ui/Spellbook.js`、`tests/pass14-boss-counterplay-and-codex.test.mjs`）：
  - **BOSS 立体动作反制**：新增纯逻辑 `bossPatterns.js`；`BossTitan` 重击与狂暴 `BossSlime` 跃击释放扩散中空震波环，玩家可用 `U`/`Z` 羽毛跳跃帅气跃过震波（触发 `🪶 飞羽跃震波！` 与新悬赏「🪶 飞羽踏空者」）；修复 `BossSnake` 蓄力缩放跳变并加入地面冲刺虚线预警与断尾金币掉落；星辰弓命中施法中的 `BossCaster` 或真身 `BossMirror` 触发 `+1`「⚡ 破咏暴击！」并解锁「🏹 星弓神射手」（悬赏增至 8 项）。
  - **魔典第 4 标签页「🔭 天文锦囊（Astro Guide）」**：新增纯逻辑 `astronomyCodex.js` 涵盖 P4A@UCAS 全部 11 周核心公式、示例代码与常见避坑要点，支持 `[`/`]` 切页与 `/` 实时关键词检索。
- **Pass 15 · 手绘遗物 HUD 徽标、资产与架构审计及全门禁实机发布验证（Milestone 35）**（`src/ui/HUD.js`、`index.html`、`tests/pass15-release-audit.test.mjs`）：
  - **全量门禁与 5 档笔记本分辨率实机绿灯**：将 HUD 遗物徽标升级为官方手绘 `sf_item_amulet_sun.webp` / `sf_item_amulet_moon.webp`；`185/185` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` 题库 Python 实跑、`dist/` = **`22.80 MiB`**（`/` 与 `/pyquest/` 双挂载 0 报错 0 404）、`15/15` 回归、全部 4 组完整 E2E 及 `1024×600`–`1920×1080` + `20×` 场景重启零报错通过。

## `v1.0` 四轮收官演进：手绘对话半身像与皇家星辰圣殿、羽毛跳跃/星辰弓/浅水游泳/奥术法师与火盆解谜、生态天气与暗殿光罩及无损 WebP 极速加载管线（Milestone 28–31，2026-12-21）

- **Pass 8 · 6 组手绘对话半身像框、诺瓦村可进入「星辰圣殿（`VillageSanctum`）」与第 11 章象牙金大理石毕业圣殿（Milestone 28）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`index.html`、`src/ui/DialogueBox.js`、`src/data/cottageInteriors.js`、`src/core/dialogueChoices.js`、`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/data/maps.js`、`src/textures/ground.js`、`src/textures/nliGroundProfiles.js`、`src/display/dioramaLighting.js`、`src/ui/Minimap.js`、`tests/pass8-portraits-and-sanctum.test.mjs`）：
  - **23 项官方 P2.7 + P2.8 美术资产增量导出**：从 `soft-fantasy-arpg-assets` `sprite-catalog.json` 全彩导出 6 组 `160×160` 对话半身像（勇者、长老/司祭、掌柜、铁匠、村民、卫兵）、皇家圣殿无缝大理石地砖与金饰墙面、圣坛/彩绘花窗/女神像/大理石柱、主角 4 向拉弓/跳跃/游泳条带（按方向键名重排为 `south/north/east/west`）、长老 4 向行走、第 7 族敌人奥术法师（侧向 9 帧 + 南北 4 帧）、未燃/3 帧燃烧地牢火盆与 3 帧奥术法球。
  - **手绘对话半身像系统**：在 `#dialogue` 左侧新增羊皮金框半身像与逐行说话轻弹动效，`inferSpeakerPortrait` 自动依据中英说话人名称匹配角色头像并在石碑/石门/家具等静物旁自动隐藏头像框。
  - **诺瓦村第 4 座可进入建筑 `VillageSanctum` 与第 11 章 `C11L` 皇家圣殿升级**：在不改动冻结 `buildVillage` 基线前提下，于诺瓦村北侧修道院台阶处接入 `[E]` 门垫通往象牙金大理石「星辰圣殿」，内设彩绘光束花窗、星辉圣坛、可随时存档并全满回血（极限模式赐 12 秒星光赋能）的「星辰女神像」及 4 向巡逻分支对话司祭艾琳；同步为第 11 章毕业圣殿 `C11L` 全面换装圣殿大理石地砖、金饰墙面、光束花窗与柱廊。
- **Pass 9 · 羽毛跳跃（`U`/`Z`）、星辰弓（`I`/`X`）、海岸浅水游泳、第 7 族敌人奥术法师、4 向巡逻野外学者与地牢火盆机关（Milestone 29）**（`src/core/zeldaActions.js`、`src/entities/Player.js`、`src/entities/Slime.js`、`src/scenes/worldHazards.js`、`src/scenes/worldProps.js`、`src/scenes/WorldScene.js`、`src/audio/sfx.js`、`src/data/maps.js`、`src/data/chapters.js`、`src/ui/PauseMenu.js`、`index.html`、`src/core/i18n.js`、`tests/pass9-actions-mage-braziers.test.mjs`）：
  - **经典塞尔达双拓展动作（保留 `J`/`Space` 挥剑肌肉记忆）**：新增零 Phaser 依赖纯逻辑 `src/core/zeldaActions.js`；按 `U`/`Z` 触发 `420ms` 抛物线「羽毛跳跃」（通过等距同步补偿 `originY` 与 `body.offset.y` 实现物理零漂移视觉升空 `54px`，可丝滑跃过地牢节拍地刺与小型地面史莱姆，落回精确恢复 `(66, 132)` 碰撞体基线）；按 `I`/`X` 拉动「星辰弓」射出可越过 `T.VOID` 深渊与水面的星光箭矢，支持远程击敌、触发水晶信标与跨谷点燃地牢火盆；在 `C9F`/`C11F` 海岸浅滩开放 `T.WATER2` 游泳涉水（`0.74×` 步速 + `sf_hero_swim_*` + 水波纹，第 1 章诺瓦村保持原状）。
  - **第 7 族敌人奥术法师（`mage`）、4 向散步野外学者与地牢火盆解谜**：在 `Slime.js` 接入 4 向悬浮施法奥术法师（施放可盾反/剑弹的 3 帧旋转 `sf_vfx_arcane_orb_3f` 奥术球，出没于第 7–11 章）；第 2–11 章野外引导学者启用短程 4 向巡逻；全 11 章地牢/洞窟/巢穴布设双座未燃火盆，以星辰弓/挥剑/战技/木桶点燃全部火盆触发 5 音钢片琴秘藏奖励、10 秒赋能与红药水并驱散暗殿阴影。
- **Pass 10 · 零分配池化生态微缩天气与低显存暗殿动态光罩（Milestone 30）**（`src/display/dioramaWeather.js`、`src/display/phaser4Fx.js`、`src/scenes/WorldScene.js`、`tests/pass10-weather-and-masks.test.mjs`）：
  - **5 类生态池化微缩天气**：新增 `dioramaWeather.js`，按章节自动挂载零每帧 GC 分配的视口循环精灵池（村庄/高原 `sunmotes`、森林/神殿 `leaves`、星图/信号高原 `snow`、熔炉 `embers`、第 8–11 章深空/圣殿 `fireflies`），实时响应暂停菜单 `✨ 微缩景深` 开关。
  - **低显存动态暗殿光罩（`Cave` / `C8L` / `C10L`）**：以紧凑 `320×214` `CanvasTexture`（仅 ~`0.27 MB` 显存，彻底杜绝大尺寸 Filter FBO 在集显/笔记本上 OOM，并在 `0.7×` 缩放下 100% 覆盖视口零接缝）绘制柔边径向 `destination-out` 提灯、符文、火把与已燃火盆透光孔，全火盆点燃后平滑驱散暗雾。
- **Pass 11 · 无损/Q92 WebP 极速加载管线、架构自检与全分辨率实机发布验证（Milestone 31）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`scripts/check-build.mjs`、`tests/quiz-and-gate-polish.test.mjs`、`tests/pass11-webp-and-audit.test.mjs`）：
  - **163 项资产无损/Q92 WebP 化（立省 `3.59 MB`、`dist/` 降至 `23.67 MB`）**：保留 10 项由 CSS/SVG 直接引用的 `sf_ui_*.png` / `sf_hud_*.png`（~65 KB），其余 163 项角色/道具/半身像/Wang 地形全部无损 32-bit WebP（`MAE = 0.000`）与 Q92 无缝地砖 WebP 导出，显著加快 UCAS 课堂 Wi-Fi 首屏加载。
  - **全门禁与多分辨率绿灯**：`172/172` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` Python 题库实跑、`check-build`（`/` 与 `/pyquest/` 双挂载 0 错）、`15/15` 回归、4 组完整 E2E 与 `1024×600`–`1920×1080` 实机按键 playtest 全部 0 报错通过。

## 四轮全栈演进：P2.6 全图双网格 Wang 地形与星光旅店、Phaser 4.3 星空深渊与自适应战斗音乐、分支对话/战术 AI/笔记本全键盘体验及深模块架构拆分（Milestone 24–27，2026-12-20）

- **Pass 4 · 无损 32-bit P2.5/P2.6 美术资产、全 11 章（含第 1 章诺瓦村）双网格 Wang 自动地砖与可进入「星光旅店」（Milestone 24）**（`scripts/check-build.mjs`、`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/data/maps.js`、`src/data/cottageInteriors.js`、`src/display/dioramaLighting.js`、`src/display/phaser4Fx.js`、`src/ui/Minimap.js`、`src/scenes/WorldScene.js`、`tests/cottage-interiors.test.mjs`、`tests/pass4-wang-and-inn.test.mjs`）：
  - **解除 20 MiB 人为预算限制并全量无损导出 P2.5 & P2.6 资产**：`scripts/check-build.mjs` 上限提升至 `64 MiB`，全量无损 32-bit RGBA 导出 6 张 `1024×1024` 官方 4×4 Wang 角点自动地砖（`sf_wang_grass_dirt`、`sf_wang_grass_water`、`sf_wang_sand_water`、`sf_wang_grass_sand`、`sf_wang_grass_moss`、`sf_wang_floor_pit`）、4 向行走店主/铁匠条带（统一 `pixelScale × 1.423`）与 4 项星光旅店室内家具（吧台、宴饮长桌、酒桶架、悬垂烛台吊灯），`public/anim/` 共 `150` 项 `10.09 MB`。
  - **第 1 章诺瓦村 + 第 2–11 章无缝双网格 Wang 自动地砖与室内 50° 倒角深渊裂谷**：在 `softTerrain.js` 新增零 Phaser 依赖纯逻辑 `computeDualWangMask`/`wangCellSourceRect` 与独立离屏单元格切分 `sliceWangSheetCells`（彻底消除图集双线性采样 1px 接缝），为第 1 章诺瓦村及全部野外草地/林地/海岸应用草↔土路、草↔水岸、草↔林苔、草↔沙滩与沙↔水岸双网格 Wang 地砖，同时 100% 保持全部 7 项冻结视觉不变量与 `buildVillage` 基线快照；在 `maps.js` 新增安全避让后处理 `carveSafeAbyssChasms` 与 `ground.js` 室内 `sf_wang_floor_pit` 50° 倒角深渊边缘。
  - **第三座可进入诺瓦村民居 `VillageInn`（「星光旅店」）与 4 向巡逻工匠**：在诺瓦村新增暖暮氛围（`moodPreset: 'evening'`、`INDOOR_AMBIENT_RGB.VillageInn = [212, 182, 168]`）的星光旅店，配备悬垂烛台吊灯、吧台、橡木酒桶架、长餐桌、4 向行走掌柜莱拉与观星旅人顾辰，并同步为 `VillageShop` 店主波利与 `VillageSmithy` 铁匠铁锤大叔启用 4 向巡逻。
- **Pass 5 · Phaser 4.3 原生 WebGL 星空/星云深渊、定向地牢提灯、BOSS 地面弹道预警与小节量化自适应战斗音乐（Milestone 25）**（`src/display/phaser4Fx.js`、`src/display/dioramaLighting.js`、`src/entities/BossCaster.js`、`src/entities/BossMirror.js`、`src/audio/bgm.js`、`src/audio/sfx.js`、`src/scenes/WorldScene.js`、`src/scenes/worldHazards.js`、`tests/pass5-astronomy-fx-audio.test.mjs`）：
  - **Phaser 4.3 WebGL `Sky`/`SkyStars` & `NoiseSimplex2D` 深渊星海背景**：在每个 `2×2` `T.VOID` 室内深渊内嵌 WebGL 守卫的深空星场/飘动星云（第 5 章熔炉为炽热岩浆噪波），支持暂停菜单景深开关实时切换与切场景完整销毁。
  - **主角定向地牢暖光提灯与 BOSS 地面弹道/分身预警**：`dioramaLighting.js` 新增 `heroLanternOffset` 平滑朝向投影，使地牢探险时暖光自然照亮前方视野；为 `BossCaster` 与 `BossMirror` 增加半透明地面射线与分身光环蓄力预警并在施法/死亡/切场景时清理。
  - **小节边界量化自适应战斗鼓点与 5 音钢片琴秘藏发现音效**：`bgm.js` 新增纯逻辑 `createAdaptiveCombatController`（`barSteps = 4`、`holdMs = 3400`），仅在 4 拍小节边界平滑切入/退出额外战斗打击层；`sfx.js` 新增 `secretDiscover()` 5 音钢片琴旋律并接入压力板机关与炸裂暗格。
- **Pass 6 · 双语分支对话与章节 Python 锦囊、公平战术敌人 AI 与笔记本键盘极致打磨（Milestone 26）**（`src/core/dialogueChoices.js`、`src/core/enemyAi.js`、`src/core/laptopUx.js`、`src/ui/DialogueBox.js`、`src/entities/Slime.js`、`src/scenes/ChapterScene.js`、`src/scenes/WorldScene.js`、`src/scenes/BossRushScene.js`、`src/ui/modal.js`、`index.html`、`tests/pass6-dialogue-ai-laptop.test.mjs`）：
  - **双语分支对话与第 2–11 章 Python 天文锦囊**：为星光旅店莱拉（热星光苹果饮回血/疾风赋能、观星选址秘闻）与顾辰（Python 调试避坑口诀、车轮战速通秘诀）以及第 2–11 章野外引导石碑接入可选分支菜单（保留第 1 章长老线性对话以兼容全部回归/E2E）；`DialogueBox` 支持 `↑`/`↓`/`W`/`S`、`1–3`、`Enter`/`E`/`Space`、`Esc`（`stopImmediatePropagation` 防误触暂停）及 `160ms` 选项初现防误触保护，抬升 `#dialogue` 层级至 `z-index: 22` 避免被小地图遮挡并在弹窗打开时自动隐藏底部 `#hint` 提示条。
  - **公平战术敌人 AI（网格视线 DDA + 仇恨迟滞 + 远程放风筝 + 贴墙滑移）**：在 `src/core/enemyAi.js` 实现零 Phaser 依赖纯逻辑并接入 `Slime.js`，使地牢实体墙体阻挡仇恨视线（水池/深渊保持通透）、消除仇恨边界抖动、赋予哥布林后撤/侧移放风筝走位与贴柱滑移防卡墙。
  - **UCAS 笔记本键盘人体工学优化**：全局新增 `H` 键快速呼出操控说明面板，`BossRush` 结算弹窗支持 `Enter`/`R` 再战与 `Esc` 返回，`Victory` 胜利封印页支持 `350ms` 稳定延迟后 `Enter`/`Space` 续关；实时追踪键盘/手柄设备并在世界 `[E]`/`[F]` 与 `[A]`/`[X]` 提示气泡间无缝切换；`worldInteractions.js` 优先响应相邻城镇 NPC 便于隔柜台/吧台直接对话。
- **Pass 7 · 深模块架构拆解、Vite Phaser Vendor 分包与全量多分辨率发布验证（Milestone 27）**（`src/scenes/worldProps.js`、`src/scenes/worldInteractions.js`、`src/scenes/WorldScene.js`、`vite.config.js`、`tests/pass7-architecture-perf.test.mjs`）：
  - **`WorldScene.js` 瘦身至 `1,205` 行与 `phaser` 独立 Vendor Chunk**：将全部 34+ 道具生成与交互/宝箱/炸墙/城镇巡逻逻辑分别抽离至 `src/scenes/worldProps.js` 与 `src/scenes/worldInteractions.js`（保持 `applyAttack` 直挂 `WorldScene.prototype` 守住冻结不变量），在 `vite.config.js` 启用 `manualChunks` 将 `phaser` 独立分包（`index` `845.6 kB` + `phaser` `1,573.1 kB`，显著提升课堂浏览器二次缓存命中率）。
  - **全门禁绿灯**：`159/159` 单元测试 + `smoke.mjs`、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` 题库实跑审计、`15/15` 回归、全部 4 组 E2E、四档笔记本分辨率（`1280×800` / `1440×900` / `1512×982` / `1920×1080`）零报错实测与截图审查通过。

## 三轮深度打磨：任天堂级操控与音频、Phaser 4 GPU 粒子/虹膜转场与免触控板键盘体验（Milestone 21–23，2026-12-20）

- **Pass 1 · 任天堂级操控手感与音频氛围（Milestone 21）**（`src/core/gameFeel.js`、`src/audio/sfx.js`、`src/audio/bgm.js`、`src/display/phaser4Fx.js`、`src/entities/Player.js`、`src/entities/Slime.js`、`src/scenes/WorldScene.js`、`src/ui/PauseMenu.js`、`src/ui/QuizOverlay.js`、`src/ui/DialogueBox.js`、`src/ui/Spellbook.js`、`src/ui/WorldMap.js`、`index.html`、`tests/pass1-control-audio.test.mjs`）：
  - **115ms 动作输入缓冲、真实时钟顿帧合并与标准手柄支持**：新增纯 ESM 零 Phaser 依赖模块 `src/core/gameFeel.js`（`createActionBuffer`、`createTraumaShaker`、`createHitstopClock`、`loadScreenShakeEnabled`/`saveScreenShakeEnabled`、`applyRadialDeadzone`、`pollStandardGamepad`）；挥剑/冲刺/战技/举桶在顿帧或收招末期按键自动缓存 115ms 并在首合法帧按固定优先级（冲刺 > 战技 > 挥剑 > 举桶）顺滑触发，重叠命中安全延展顿帧截止时间并在切场景时彻底清理，同时支持即插即用 HTML5 标准游戏手柄（径向死区 + 边沿按键检测）。
  - **二次衰减 Trauma 镜头震屏与舒适度开关（`#pause-shake-toggle`）**：在 `phaser4Fx.js` 相机偏移层接入基于真实时钟衰减的 `trauma²` 镜头微震，并在 `#pause-modal` 与静音/景深开关同行加入 `📳 震屏：开/关`（`0px` 弹窗增高、独立持久化 `pyquest:shake`、首次未设时尊重 `prefers-reduced-motion`）。
  - **重复音效微音高抖动与弹窗平滑 BGM Ducking**：为 `step`/`swing`/`hitEnemy`/`pushScrape`/`talk` 注入 `±4–6%` 音高与滤波微扰消除机械重复感，并新增 5 组角色音色画像（`elder`/`villager`/`boss`/`tablet`/`default`）；在 `bgm.js` 实现多来源引用计数安全的 `setModalDucked`（弹窗打开时自动衰减至 `0.42×` 音量与 `0.72×` 柔和低通滤波，关闭全部弹窗后自然回升）。
- **Pass 2 · 主角中心虹膜转场、Phaser 4 池化粒子发射器与章节/对话打磨（Milestone 22）**（`src/ui/wipe.js`、`src/display/softVfx.js`、`src/entities/Slime.js`、`src/entities/BossTitan.js`、`src/core/skills.js`、`src/data/maps.js`、`src/ui/DialogueBox.js`、`src/scenes/WorldScene.js`、`tests/pass2-gpu-and-dialogue.test.mjs`）：
  - **主角屏幕投影中心圆形虹膜转场**：`wipe.js` 新增 `projectWorldToScreenPct` 与 `computeIrisCoverRadiusPct`，传送门切换时以主角所在屏幕位置为中心收拢并在目标场景出生位置展开，结束后恒定复位为 `circle(0% at 50% 50%)`。
  - **Phaser 4.3 场景级池化 `ParticleEmitter` 与 `GravityWell` 暗物质爆发**：`softVfx.js` 移除顶层 Phaser 依赖实现纯 Node 可测，并在场景内通过 `WeakMap` 复用于命中星芒（`sparks`）、BOSS 爆炎（`embers`）及第 8 章暗物质 BOSS / `scipy` 星陨冲击专属的 `GravityWell` 向心引力粒子爆发（`spawnDarkMatterBurst`），切场景自动 `destroy`。
  - **敌人攻击前摇闪光预警、第 3–11 章北门视线引导与标点节奏对话**：为哥布林投石（`200ms`）与近战挥击（`160ms`）添加金橙预警微闪与蓄力挤压；在第 3–11 章野外北侧地牢拱门两侧增加对称灯柱/火把视线引导（不改动冻结 `buildVillage` 与既有符文/宝箱随机坐标）；`DialogueBox` 依据说话者自动匹配音色并在标点处加入自然停顿（按键/点击随时 `0ms` 瞬跳）。
- **Pass 3 · 免触控板全键盘模态交互、竖屏画布锚定优化与 `worldHazards` 深模块拆解（Milestone 23）**（`index.html`、`src/ui/QuizOverlay.js`、`src/ui/WorldMap.js`、`src/ui/PauseMenu.js`、`src/ui/Spellbook.js`、`src/scenes/worldHazards.js`、`src/scenes/WorldScene.js`、`tests/pass3-ui-and-hazards.test.mjs`）：
  - **全弹窗纯键盘导航与统一金色 `:focus-visible` 焦点环**：`QuizOverlay` 支持 `↑`/`↓`/`W`/`S` 切换选项与 `Esc` 取消（`stopImmediatePropagation` 防误开暂停菜单），`PauseMenu` 打开即聚焦继续按钮并支持 `↑`/`↓` 导航，`WorldMap` 自动聚焦当前章并支持方向键切换已解锁章节，`Spellbook` 支持 `[`/`]` 切页与 `/` 聚焦搜索；同步补齐 `.portrait` 竖屏下 `#area-banner`、`#bounty-toast`、`#bossrush-hud`、`#minimap-wrap`、`#boss-bar` 的 `--cam-pad` 画布边缘锚定。
  - **`src/scenes/worldHazards.js` 深模块拆解与零分配热循环优化**：将弹幕更新（以零分配数值 `pointInBody` 取代每帧 `new Phaser.Geom.Rectangle`）、木桶举起/投掷/爆裂、地刺节拍与推箱踩板从 `WorldScene.js` 抽离为纯 ESM 单元测试覆盖的独立模块，`WorldScene.js` 精简 `341` 行；全套门禁绿灯（`141/141` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`139+11+276` 题库实跑审计、`15/15` 回归、全部 4 组 E2E、`84/84` 演示校验、`1024×600`/`1366×768`/`1920×1080`/`390×844` 四分辨率键盘实测 0 报错、`dist/` = **`19.46 MiB < 20.00 MiB`**）。

## 地牢入口门框对齐、符文石放大显眼化与全 276 题代码显示/连字修复（2026-12-20）

- **修复三项视觉与题库显示问题**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/display/nliDisplay.js`、`src/scenes/WorldScene.js`、`src/scenes/ChapterScene.js`、`src/display/softVfx.js`、`src/display/phaser4Fx.js`、`index.html`、`src/data/quizBank.js`、`src/data/quizBank-en.js`、`scripts/verify-quiz.mjs`、`tests/quiz-and-gate-polish.test.mjs`）：
  - **全 11 章地牢入口门板与石拱外框 100% 正面视角对齐**：以官方正面 3/4 顶视素材 `Door_Open_v2.png` + `Door_Closed_v2.png` 在统一 `240×240` 画布空间导出三层夹心组件（`sf_gate_recess.png` 暗色地牢通道内腔 + `sf_gate_door.png` 精准贴合的蓝金铁栅双门 + `sf_stone_gate.png` 正面石拱外框），彻底取代旧版倾斜 22° 的等距门框与错位门板；同步接入第 1 章诺瓦村北门（`case 'gate':`）与第 2–11 章野外巢穴入口（`case 'doorlink':` 且 `unlockOnShards`），保留诺瓦村东侧 `480×480` 冻结地标传送门不动；解锁时铁栅门在盾徽拱石后平滑上收并点亮腔内传送漩涡。
  - **野外与室内符文石显著放大增强辨识度**：将 `sf_rune_outdoor.png`（`192×256`）与 `sf_rune_indoor.png`（`192×248`）升级为高清 32-bit RGBA 贴图并加宽石座与鎏金符文宝石；场景显示尺寸放大约 `1.45×`（野外 `184×246`、室内 `176×228`、BOSS 护盾符文 `192×248`），同步放大落地投影、未破解地面光池（答对后随光环自动熄灭）、魔法光环（`252×154`）、顶部星芒（`166×166`）与 WebGL `PointLight` 半径，并上移 `[E]` 气泡至 `it.y - 268` 防遮挡。
  - **彻底修复 `print("=" * 3)` 显示恒等号 `≡` 等连字误导并完成全 276 题审计**：在 `index.html` 全局及所有代码/选项/实操编辑器样式中禁用 OpenType 编程连字（`font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;`）并微调字距（`letter-spacing: 0.025em`），确保 `===`、`==`、`!=`、`<=`、`>=`、`//`、`**` 等 Python 运算符与输出（覆盖 51 题代码块与 5 题选项，含 `v9`）始终逐字符显示标准 ASCII 符号；为 `.opt code` 补齐 `white-space: pre-wrap` 修复 `v8` 选项 `'星\n图'` 被 HTML 折叠成与 `'星 图'` 完全相同的显示缺陷；修正 `vc14` 题干与解析中 Python 表达式的 Unicode 减号 `−` 为标准 ASCII `-`；将 `scripts/verify-quiz.mjs` 实跑覆盖从 78 题扩至 **139 题 Python 实跑 + 11 章 BOSS 实操代码 + 276 题全量结构与符号安全审计**。

## 主角四向静止呼吸动画平滑重制（2026-12-20）

- **修复主角静止呼吸动画不协调问题**（`scripts/export-anim-sheets.py`、`public/anim/hero_idle_4dir.png`、`src/assets/animSheets.js`、`tests/anim-sheets.test.mjs`）：
  - **根因定位**：旧版 2 帧呼吸条带将 `Hero_Idle_Four.png` 与另一版 AI 重绘的 `Hero_Idle_Breathe_Four.png` 硬切拼接（全身体素差 `MAE=15.6`、面甲缝/腰带/靴子细节每 0.45 秒闪烁跳变），且因裁切宽度差异导致 `round(pivot*tw)` 在 `south`/`west` 朝向产生 `±0.55–0.65px` 横向鞋靴漂移，同时强制拉平高度抵消了真正的纵向呼吸起伏。
  - **6× 超采样解剖级四姿态合成（16 帧 `3072×192`）**：在 `export-anim-sheets.py` 新增 `synthesize_hero_breathe_frame`，基于高清母图 `Hero_Idle_Four.png`（~554px 高度）使用统一填充画布与预乘 Alpha 双线性插值合成 4 阶渐进呼吸姿态（`0.00 / 0.35 / 0.72 / 1.00`）：**脚踝与靴底（`t_y >= 0.84`）100% 锁地静止（`legs_dx = 0.0000px`、`legs_diff ≤ 0.002`）**，胸甲/披风/护盾（`0.43..0.84`）以胸部质心对称柔和起伏扩张（`+1.8%`），金属头盔与面甲（`t_y < 0.43`）随肩部刚性平顺上浮（零拉伸形变、零线条闪烁）。
  - **6 步自然往复呼吸节律（Phaser 4 逐帧时长）**：在 `animSheets.js` 将四向 `sf_hero_idle_*` 升级为 `0 → 1 → 2 → 3 → 2 → 1` 的 6 步自然呼吸周期（`760ms` 平稳待机停顿 → 3 步平缓吸气 → `420ms` 吸气顶峰微停 → 2 步柔和回落，总周期 `~2.02s`）。

## 100% 官方动画图集覆盖：四向举桶投掷、星钥高举庆典、地牢节拍地刺与星芒红药水（Milestone 20，2026-12-20）

- **Milestone 20 · 完成 `soft-fantasy-arpg-assets` `35/35`（100%）官方 `animSheets` 覆盖：4 向力量手镯举桶投掷（`F`）、星钥/宝箱高举庆典、全 11 章地牢三段式节拍地刺与星芒红药水（`+2 ❤`）**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/core/dungeonPuzzles.js`、`src/audio/sfx.js`、`src/entities/Player.js`、`src/scenes/WorldScene.js`、`src/data/cottageInteriors.js`、`src/data/maps.js`、`src/ui/PauseMenu.js`、`src/core/i18n.js`、`index.html`、`tests/anim-sheets.test.mjs`、`tests/m18-mechanics.test.mjs`、`tests/cottage-interiors.test.mjs`）：
  - **4 项官方 `prototype_kit` 资产轻量导出（合计仅 `+29.8 KB`）**：从只读外部仓导出 4 向高举姿态条带 `hero_lift_4dir.png`（按方向键名重排为标准 `south/north/east/west`，补齐最后 1 组官方 `animSheets` 至 **35/35 = 100%**）、地牢钢刺石板 `sf_floor_spikes.png`、星芒红药水瓶 `sf_item_potion.png` 与星纹黄金钥匙 `sf_quest_key.png`（`public/anim/` 达 `134` 项 `4.45 MB`）。
  - **4 向举桶/负重行走/抛物线投掷（`F` 或低优先级 `E`）& 庆典高举**：在 `src/core/dungeonPuzzles.js` 新增零 Phaser 依赖纯逻辑 `findNearestLiftableBarrel`、`computeThrownArc` 与 `evaluateSpikeTrap`；按 `F` 举起木桶时以 `0.86×` 步速切入 4 向 `sf_hero_lift_*` 姿态并将木桶高举于掌心上方（`y - 186`，自动清除地面残留投影），按 `F` / `J` / `Space` 沿抛物线投出造成 **3 点范围砸伤**（同步可震碎裂墙、触发星光水晶开关与诺瓦村演武草人）并掉落星芒红药水；集齐章节全部必需代码碎片或开启隐藏宝箱时触发非阻塞 `sf_hero_lift_south` + `sf_quest_key` / 心之容器高举庆典（任意移动即时取消）。
  - **全 11 章地牢三段式节拍地刺 & 星芒红药水（`+2 ❤` / 极限模式疾风赋能）**：在 `buildDungeon` / `buildCave` / `buildLair` 侧翼通道布设错相 `floor_spikes`（收回安全 → 金色反光预警 → 钢刺弹出，可用 `Shift`/`K` 幻影冲刺无敌帧丝滑掠过）及战术木桶，并在诺瓦村演武场与集市旁增添可举木桶（零改动冻结 `buildVillage` 基线）；红药水掉落标准模式瞬回 `+2 ❤`、极限模式化作 5 秒星光疾风赋能；`VillageShop` 店主波利柜台右角陈设可按 `E` 品尝的**星芒红药水柜台**；暂停菜单快捷键表合并为 `E / F`（`0px` 高度增量）；全门禁绿灯（`124/124` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 4 组 E2E、`84/84` 演示校验 0 报错、`dist/` = **`19.39 MiB < 20.00 MiB`**）。

## P2.4 四向巡逻城镇 NPC 与铁匠锻冶工坊 / 旅店室内升级（Milestone 19，2026-12-20）

- **Milestone 19 · 官方 `soft-fantasy-arpg-assets@ab0bfcd` P2.4 全部 11 项资产接入：4 向路径巡逻城镇 NPC（卫兵 + 村民）与砂岩地砖铁匠锻冶工坊**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/data/cottageInteriors.js`、`src/textures/ground.js`、`src/ui/Minimap.js`、`src/display/phaser4Fx.js`、`src/scenes/WorldScene.js`、`src/data/maps.js`、`tests/cottage-interiors.test.mjs`、`tests/anim-sheets.test.mjs`、`tests/phaser4-compat.test.mjs`）：
  - **11 项官方 P2.4 资产统一比例导出（合计仅 `+171.4 KB`）**：按统一 `pixelScale × 1.423` 校准导出 5 组 4 帧 NPC 动画条带（`npc_guard_4f`、`npc_guard_walk_side_4f`、`npc_guard_walk_ns_4f`、`npc_villager_walk_side_4f`、`npc_villager_walk_ns_4f`，彻底消除待机/对话与 4 向行走切换时的身形跳变）、1 张认证无缝暖砂岩工坊地砖（`sf_tile_interior_stone.jpg`）与 5 项手绘锻冶/旅店道具（`sf_forge_furnace`、`sf_forge_anvil`、`sf_weapon_rack`、`sf_inn_stove`、`sf_potted_plant`），`public/anim/` 扩展至 `130` 项（`4.42 MB`）。
  - **纯逻辑 4 向巡逻 NPC 系统（`stepTownNpc` / `resolveTownNpcAnim`）**：在 `src/data/cottageInteriors.js` 新增零 Phaser 依赖的路径点巡逻步进器，支持东/西（自动 `flipX`）/南/北 4 向行走、到点停顿、靠近玩家礼貌停步转向待机、对话锁定及双层接触/日光阴影同步跟随；在诺瓦村新增 4 向巡逻的**石门卫兵罗万**与集市散步的**花篮村民小葵**（零改动冻结 `buildVillage` 基线与 `monk_idle` 长老）。
  - **铁匠锻冶工坊（`VillageSmithy`）& 星象书屋灶具绿植升级（`VillageShop`）**：`ground.js` 与 `Minimap.js` 支持按 `floorTexture` 渲染砂岩锻坊地砖；`VillageSmithy` 配备铁箍锻炉（炽热 `PointLight` + 地面暖光池）、精锻星铁砧（按 `E` 淬火获 **12 秒星光赋能**）、橡木兵刃盾架（讲解 `L`/`C` 完美格挡与盾反）、赤陶盆栽与巡逻**巡锻卫兵铁卫**；`VillageShop` 新增红砖铜锅浓汤炉、盆栽绿植与踱步研习生阿星；同步对齐 `phaser4Fx.js#inferLightPreset`（识别 `furnace`/`stove`/`forge` 排除 `anvil`）；全门禁绿灯（`121/121` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 4 组 E2E、`82/82` 演示校验 0 报错、`dist/` = **`19.35 MiB < 20.00 MiB`**）。

## 四向举盾格挡/盾反、地牢推箱踩板/裂墙炸弹机关与景深开关（Milestone 18，2026-12-20）

- **Milestone 18 · 官方 `soft-fantasy-arpg-assets` 四向举盾/推箱动作、全 11 章地牢解谜机关、暂停菜单微缩景深开关与手绘 HUD 工具图标**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/core/dungeonPuzzles.js`、`src/audio/sfx.js`、`src/entities/Player.js`、`src/scenes/WorldScene.js`、`src/data/maps.js`、`src/ui/PauseMenu.js`、`src/core/i18n.js`、`index.html`、`tests/m18-mechanics.test.mjs`、`tests/anim-sheets.test.mjs`）：
  - **8 项官方动作与机关/UI 资产轻量导出（合计仅 `+88.3 KB`）**：从只读外部仓按统一 `HERO_SCALE_MULT` 导出 4 向持盾条带 `hero_shield_4dir.png`（修正图集 `east/south/west/north` 序为规范 `south/north/east/west`）、16 帧 4 向推箱条带 `hero_push_4dir.png`、铁铆木箱 `sf_crate_push.png`、未踩/发光压力板 `sf_pressure_plate.png` / `sf_pressure_plate_pressed.png`、奥术炸弹 `sf_item_bomb.png` 及手绘 HUD 工具按钮 `sf_ui_btn_settings.png` / `sf_ui_btn_bag.png`（`public/anim/` 共 `119` 项 `4.25 MB`）。
  - **4 向举盾格挡 & 弹幕盾反（`L` / `C`）**：新增零 Phaser 依赖纯逻辑模块 `src/core/dungeonPuzzles.js`（`isWithinShieldArc`、`evaluateShieldGuard`、`stepPushCrate`、`loadDioramaFxEnabled`/`saveDioramaFxEnabled`）；按住 `L`/`C` 举盾进入 `0.52×` 稳步姿态并点亮青蓝外发光，正面弹幕自动盾反（`🛡️ 盾反！` + `orb_parry` 悬赏），260ms 内迎击触发 **完美格挡**（0 伤 + 4 秒星光赋能），持续举盾提供 1.1s 冷却稳定格挡，同时 100% 保留 `Player.body (60×26)` 与 `250×170` 攻击矩形冻结不变量。
  - **全 11 章地牢推箱踩板 & 裂墙炸弹暗格**：在 `buildDungeon` / `buildCave` / `buildLair` 入口侧翼放置无阻挡的 `push_crate` + `pressure_plate` 与 `cracked_wall`（零改动 `buildVillage`）；推动木箱自动播放 4 向 `sf_hero_push_*` 动作并吸附触发 `sf_pressure_plate_pressed` 青蓝 `PointLight`、星光赋能与红心掉落（解锁 `crystal_spark`）；按 `E` 或三连终结斩在裂墙安放 `sf_item_bomb` 触发 4 帧 `sf_fx_bomb_explosion` 爆破暗格并掉落祝福红心（严守极限模式不掉落红心规则）。
  - **暂停菜单 `✨ 微缩景深` 开关 & 手绘 HUD 图标**：在 `#pause-modal` 与静音按钮同行加入 `#pause-fx-toggle`（0px 高度增量，独立持久化 `pyquest:fx`，不改动 `pyquest:save:v2`），实时联动 `phaser4CameraFx.setEnabled()` 与 `#diorama-lens`；HUD `#btn-hud-book` / `#btn-hud-pause` 换装官方 `Button_Bag` / `Button_Settings` 手绘按钮并保留 `#book-mistake-dot` 红点；全门禁绿灯（`120/120` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 4 组 E2E、`79/79` 演示校验 0 报错、`dist/` = **`19.17 MiB < 20.00 MiB`**）。

## P2.3 可进入诺瓦村民居室内与 4 帧城镇 NPC（Milestone 17，2026-12-19）

- **Milestone 17 · 官方 `soft-fantasy-arpg-assets` P2.3 可进入 2.5D 木屋室内（`VillageShop` / `VillageSmithy`）+ 4 帧动画城镇 NPC**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/data/cottageInteriors.js`、`src/scenes/CottageScene.js`、`src/scenes/WorldScene.js`、`src/scenes/ChapterScene.js`、`src/main.js`、`src/data/maps.js`、`src/textures/ground.js`、`src/textures/nliGroundProfiles.js`、`src/display/softVfx.js`、`src/display/dioramaLighting.js`、`src/display/phaser4Fx.js`、`src/ui/AreaBanner.js`、`src/ui/Minimap.js`、`src/ui/RuneCompass.js`、`src/audio/sfx.js`、`tests/cottage-interiors.test.mjs`、`tests/anim-sheets.test.mjs`）：
  - **12 项官方 P2.3 素材轻量导出（合计仅 `232.1 KB`）**：从只读外部仓导出 3 组 4 帧城镇 NPC 动画表（`npc_shopkeeper_4f`、`npc_blacksmith_4f`、`npc_villager_4f`，含待机 `0..1` 与对话 `2..3` 帧）、3 张认证无缝木屋室内贴图（蜂蜜橡木地板、奶白半木筋灰泥墙面、胡桃木剖面墙帽）与 6 项手绘室内家具道具（壁炉、天文书柜、药水天平柜台、拼布木床、茶点圆桌、红边麻绳迎宾垫）。
  - **2.5D 织梦岛风格室内渲染与 `0.92×` 居中微缩镜头**：在 `ground.js` 与 `makeIndoorForegroundTexture` 扩展 `interiorStyle: 'cottage'` 分支（零地牢格栅/裂墙杂物、柔和暖炉光照与 `PointLight` 暖光），于 `CottageScene` 启用 `0.92×` 居中室内构图与暖橡木小地图配色，并保持 `buildVillage` 冻结快照（`w/h/grid/colliding/spawns/portals/qid`）与 `monk_idle` 长老契约 100% 零改动。
  - **双语课堂交互与全门禁绿灯**：诺瓦村集市新增户外 4 帧花篮村民小葵，蓝顶民居可按 `E` 进入 **星象杂货与书屋**（店主波利赠茶回血、研习生阿星、2 座可翻阅 Python/Astropy 书柜），橙顶民居可按 `E` 进入 **铁砧锻冶小屋**（铁匠铁锤大叔传授战斗技巧、NumPy 锻造书柜、标准模式炉火拼布床小憩回满生命）；全套校验绿灯（`115/115` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 4 组 E2E、`73/73` 演示校验 0 报错、`dist/` = **`19.07 MiB < 20.00 MiB`**）。

## Phaser 4 批处理 WebGL 点光系统与手绘盒景 UI 框架升级（Milestone 16，2026-12-19）

- **Milestone 16 · `soft-fantasy-arpg-assets@47c49c9` 单 Draw Call WebGL `PointLight` 灯光系统 + 官方手绘 HUD / 鎏金 BOSS 血条 / 蓝宝石金框小地图**（`src/display/phaser4Fx.js`、`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/scenes/WorldScene.js`、`src/scenes/ChapterScene.js`、`src/ui/HUD.js`、`index.html`、`tests/phaser4-compat.test.mjs`、`tests/anim-sheets.test.mjs`）：
  - **单 Draw Call 批处理 WebGL `PointLight` 灯光系统（`src/display/phaser4Fx.js`）**：
    - 适配 `soft-fantasy-arpg-assets@47c49c9` `sdk/fx-kit.js` 架构，新增 `LIGHT_PRESETS`（按 `128px` 世界比例与 Phaser `4.3.0` `BatchHandlerPointLight` 衰减公式精准校准 `torch`、`lantern`、`crystal_blue`、`crystal_warm`、`portal`、`mushroom_glow`、`shrine`、`rune_gold`、`rune_boss`、`rune_heal` 10 组预设）、`inferLightPreset` 与 `createDioramaPointLightRig`；所有点光挂载于单个 `Layer` 实现 1 次 WebGL 绘制调用，内置 `worldView` 视锥剔除与双谐波自然摇曳，严格遵守 `(x, y, color, radius, intensity, attenuation)` 签名且零 `setOrigin` 调用，在 Canvas/Node 环境无损降级为 no-op，并为 `attachCameraPostFx` 补齐运行期 `setEnabled` / `isEnabled` 开关。
    - 接入 `WorldScene` 与 `ChapterScene`（自动覆盖 `BossRushScene`）：自动为火把、灯柱、石碑、未解符文、未开宝箱、水晶柱、水晶开关、荧光蘑菇、传送门、神龛、矿洞拱门与矿车点亮实时点光，并在符文破解 / 宝箱开启时即时熄灭、水晶开关激活时动态切换金光（`0xffe066`）、石门与封印门解锁时即时点亮，在 `shutdown` 时完整销毁零泄漏（通过 `20× scene.restart()` 回归）。
  - **官方手绘盒景 UI 框架与半心补全（`scripts/export-anim-sheets.py`、`index.html`、`src/ui/HUD.js`）**：
    - 从 `soft-fantasy-arpg-assets`（只读）导出 5 项轻量手绘贴图（`sf_ui_panel_stone.png`、`sf_ui_btn_slot.png`、`sf_ui_minimap_frame.png`、去绿净空内槽的 `sf_ui_bar_track.png` 及 `sf_hud_heart_half.png`，合计仅 `47.3 KB`），通过相对路径 `./anim/sf_ui_*.png` 装帧 HUD 生命/碎片铭牌、顶部 4 枚工具按钮、底部提示条、BOSS 鎏金血条与右下角四角蓝宝石金丝小地图框，100% 保留既有 DOM 契约、`#hearts svg` 计数与 `/`、`/pyquest/` 双挂载零 404（`public/anim/` `99` 项 `3.94 MB`，`dist/` `18.83 MiB < 20.00 MiB`）。
  - **完整门禁绿灯**：`112/112` 单元测试 + 冒烟、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 4 组 E2E 与 `69/69` 演示校验（0 报错）全部通过。

## Phaser 4 原生 WebGL 盒景视效、桌游相机与官方 P3/P5 区域生态升级（Milestone 15，2026-12-19）

- **Milestone 15 · 单 Pass WebGL 微缩移轴/泛光/分色调色着色器、水波焦散、桌面探索相机与 `soft-fantasy-arpg-assets` P3/P5 全量接入**（`src/display/phaser4Fx.js`、`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/display/softVfx.js`、`src/display/worldReactivity.js`、`src/display/dioramaVfx.js`、`src/textures/softTerrain.js`、`src/scenes/WorldScene.js`、`src/scenes/ChapterScene.js`、`src/entities/Player.js`、`src/entities/Slime.js`、`src/entities/BossSlime.js`、`src/data/maps.js`、`tests/phaser4-compat.test.mjs`、`tests/anim-sheets.test.mjs`）：
  - **Phaser 4 原生 WebGL GPU 后处理与水波焦散（`src/display/phaser4Fx.js`）**：
    - 基于 Phaser `4.3.0` `BaseFilterShader` 实现单 Pass 自定义相机滤镜 `FilterDioramaGrade`：复用 5 点采样零额外纹理读取，同时完成高光泛光（Bloom）、上下 12.5% 微缩移轴景深虚化（中央 75% 玩法区域 100% 锐利）、暖金日光高光 / 冷陶瓷阴影分色调色、微瓷质感 S 曲线与顺滑圆形暗角（严格 `isWebGLScene` 守卫，兼容 Canvas 与无头 Node 单测）。
    - 预分配休眠态毛玻璃 `Blur` 滤镜（`syncModalCameraBlur`），仅在打开暂停/魔典/世界地图时瞬切激活；室外池塘精确分解为无陆地重叠的矩形区域并挂载原生 GLSL 水波焦散着色器 `PyQuestWaterCaustics`；未解符文与未开宝箱采用视锥剔除 + 破解即释放的零 `DynamicTexture` `Glow` 光晕；护盾 BOSS、狂暴 BOSS 与星光赋能主角挂载防裁切外发光轮廓（`setPaddingOverride(null)`）；连斩终结技/弹反/双晶共鸣/破盾触发防叠加微缩放 + 泛光脉冲（`pulseCameraImpact`）。
  - **桌面探索相机（`camera-systems`）与角色双层日光投影（`game-visuals`）**：
    - 接入 `initAdventureCamera` / `updateAdventureCamera` / `focusCameraMoment`：`116×80` 舒适死区消除微调抖动、帧率无关 `1 - exp(-5.5 * dt)` 方向前瞻（单测实证 30fps vs 144fps 收敛一致）、BOSS/长老/石门构图磁吸与非阻塞 BOSS 登场 / 开门微推镜头。
    - 为 `Player` 与地面 `Slime` / `BossSlime` 补齐暖深色接触 AO + 室外斜向日光投影（与建筑/树木日光角 `-14°` 统一，严守 `check-visual-invariants.mjs` 桩兼容）。
  - **官方 `soft-fantasy-arpg-assets` P3 + P5 资产全量接入（只读外部仓，严守 `dist/ < 20 MiB`）**：
    - 导出并接入 19 项新官方资产 + 2 项原地认证升级（`public/vfx/terrain_forest.jpg` → 认证 `Tile_Forest_MossFloor.jpg`，`public/vfx/floor_rug.png` → 官方 `Floor_Rug_Royal.png`）：野猪/哥布林/骷髅/深红骑士王 **4 向南北动画表**；5 组 4 帧手绘翻页 VFX（`sf_fx_slash_arc`、`sf_fx_bomb_explosion`、`sf_fx_bush_leaves`、`sf_fx_water_splash`、`sf_fx_pickup_sparkle`）与 3 帧动态海浪岸线（`sf_beach_shore`）；以及 **深林苔原（Ch. 2/3）、高山岩崖（Ch. 4/7）、金色海岸沙岸（Ch. 9/11）** 无缝地砖与空心树洞、荧光蘑菇、青苔石灯龛、矿洞木拱、晶石矿车、椰树、海岸浮木等区域地标。
    - 通过大条带 8-bit Alpha 调色优化，`public/anim/` 扩充至 `94` 项反降至 `3.89 MB`，生产构建 `dist/` 缩减至 `18.77 MiB`（`19,686,006` bytes `< 20.00 MiB`）；全部门禁绿灯（`110/110` 单元测试、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 E2E 与 `67/67` 演示校验）。

## Phaser 4（`4.3.0`，MIT）引擎升级（2026-12-19）

- **Phaser `3.90.0` → `4.3.0`（Giedi，MIT 免费开源协议）全面迁移**（`package.json`、`src/core/groupIter.js`、`src/scenes/WorldScene.js`、`src/scenes/BossRushScene.js`、`src/core/seam.js`、`src/main.js`、`src/display/softVfx.js`、`src/display/worldReactivity.js`、`src/display/dioramaLighting.js`、`src/entities/Slime.js`、`src/entities/BossTitan.js`、`src/entities/BossCaster.js`、`src/entities/BossMirror.js`、`scripts/regression.mjs`、`scripts/e2e.mjs`、`tests/phaser4-compat.test.mjs`）：
  - **依赖升级至最新稳定版 Phaser 4**：更新 `phaser` 至 `^4.3.0`（全新 RenderNode/Beam WebGL 渲染架构），并在 `window.__PYQUEST__.phaserVersion` 暴露只读版本号便于运行期与发布门禁校验。
  - **着色模式迁移（`TintModes`）**：将 Phaser 4 移除的 `setTintFill(color)` 迁移至 `setTint(color)` + `setTintMode(Phaser.TintModes.FILL)`（覆盖皇家地毯轮廓投影与受击闪白），并在 BOSS 受击色还原回调中显式重置 `Phaser.TintModes.MULTIPLY`，防止填充着色残留。
  - **原生 `Set` 群组遍历适配**：针对 Phaser 4 将 `Group#children` 由 `Phaser.Structs.Set` 替换为原生 JS `Set` 的破坏性变更，新增纯逻辑适配器 `src/core/groupIter.js`（`groupMembers` / `eachGroupMember`），在保证迭代中安全销毁的同时 100% 兼容既有冻结不变量桩（`check-visual-invariants.mjs` 零改动），同步迁移全部运行期群组遍历及 `regression.mjs` / `e2e.mjs`。
  - **完整门禁与画面验证**：新增 `tests/phaser4-compat.test.mjs` 回归单测（`105/105` 单元测试、`7/7` 视觉不变量、`276/276` i18n、`78+11` Python 实跑、`15/15` 回归、全部 E2E、`62/62` 演示校验与 `dist/ = 19.31 MiB < 20.00 MiB` 全部绿灯，Phaser 4 Beam WebGL 渲染截图 100% 视觉一致）。

## 全场景视觉和谐与官方 P0.3/P2.1 资产升级（Milestone 14，2026-12-18）

- **Milestone 14 · 官方 P0.3/P2.1 多帧精灵与比例校准、无缝 2.5D 地牢墙帽、室内/室外全道具风格统一与平衡光影**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/textures/ground.js`、`src/textures/softTerrain.js`、`src/textures/pixelArt.js`、`src/display/dioramaLighting.js`、`src/display/softVfx.js`、`src/display/nliDisplay.js`、`src/scenes/WorldScene.js`、`src/scenes/ChapterScene.js`、`src/scenes/BossRushScene.js`、`src/entities/`、`src/data/maps.js`、`src/ui/WorldMap.js`、`tests/m13-nintendo-craft.test.mjs`）：
  - **官方 P2.1 多帧精灵与 `pixelScale` 统一比例校准**：移除 `scripts/m13-sources/` 临时图源，改由 `soft-fantasy-arpg-assets` 官方 `sprite-catalog.json` 直接按统一 `pixelScale` 导出 `enemy_mushroom`（紧凑小于主角）、`enemy_goblin`（9f，含官方受击帧）、`enemy_boar`（9f）、`enemy_skeleton`（9f，攻击伸剑头身零缩小）、`enemy_slime`（6f）、`enemy_bat`（5f）与 `boss_knight`（10f，官方深红骑士王迈步/持盾/蓄力/劈斩/跪地硬直）；同步校准 `BossSnake` 蛇头与 6 节蛇身缩放、收紧主角与小怪接触阴影、将 `BossTitan` 冠冕与 `BossRushScene` 环境微粒升级为手绘精灵。
  - **P0.3 地牢扩展与无缝 2.5D 墙帽轮廓**：新增 `buildUnifiedWallCapMask()` 单通道连续绘制连通 `T.DWALL` 墙帽（彻底消除水平隔墙 `128px` 竖向接缝，外角 `r=16`、内凹 L/T 角 `r=12`）；`T.VOID` 接入 P0.3 无缝深渊石坑 `sf_dungeon_pit`；南向墙面点缀风化裂墙 `sf_wall_cracked`；抬升室内基础环境光（`INDOOR_AMBIENT_RGB`）并柔化生物群落洗色，火把光晕升级为平滑径向 `fx_light_pool`。
  - **室内/室外道具、符文、封印门与世界地图 100% 和谐统一**：新增 9 项 P0.3/和谐道具（`sf_crystal_cluster`、`sf_door_boss`、`sf_door_locked`、`sf_wall_cracked`、`sf_banner_tower`、`sf_dungeon_pit`、`sf_rune_outdoor`、`sf_rune_indoor`、`sf_scholar_lectern`），彻底替换低清倾斜水晶、带丛林蕨叶的室内符文与石碑、模糊 `72×72` 传送门与透明 `cloud1..5`/`fire` 贴图；为灯柱/水晶/石柱补齐接地阴影，微调诺瓦村湖畔木栈桥脱离池塘 L 拐角，为 11 章世界地图增添羊皮纸渐变、等高线与罗盘水印；全量保留 `monk_idle` 长老、`7/7` 视觉不变量、`102/102` 单元测试、`62/62` 演示校验与 `dist/ = 18.97 MiB < 20.00 MiB`（`public/anim/` `75` 项仅 `4.42 MB`）。

## 任天堂级 2D 视觉工艺全面升级（Milestone 13，2026-12-18）

- **Milestone 13 · Phase 1–3 全序列：1:1 物理路缘自动拼接、2.5D 地牢前景遮挡、实时动态乘算光照、交互生态与全敌人多帧动画**（`scripts/export-anim-sheets.py`、`scripts/m13-sources/`、`src/assets/animSheets.js`、`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/display/dioramaLighting.js`、`src/display/worldReactivity.js`、`src/display/dioramaVfx.js`、`src/display/softVfx.js`、`src/ui/HUD.js`、`src/entities/`、`src/scenes/WorldScene.js`、`index.html`、`tests/m13-nintendo-craft.test.mjs`）：
  - **Phase 1 · 零模糊 1:1 物理路缘自动拼接与 2.5D 景深**：彻底移除 1/4 分辨率高斯羽化路径掩码，改用 1:1 全分辨率圆角并集掩码与 `Autotile_Overworld_Path_9Slice` 物理石缘贴边（L/T/十字路口内部自动剔除接缝、凹角点缀野花草簇），同步升级 `v0.17.0` 认证草地/泥地/水体/石板/悬崖贴图（严格保留 `VFX_KEYS.length === 26`）、清晰的 1:1 池岸双层水沫与木栈桥、高台崖壁与建筑/树木落地草簇；新增 `makeIndoorForegroundTexture` 渲染 2.5D 地牢南墙帽前景遮挡与水平隔墙门洞雕刻石拱过梁。
  - **Phase 2 · 实时乘算动态光图、触感微交互与 100% 手绘 VFX/UI**：新增 `DioramaLighting` 实时世界空间乘算光照画布（覆盖 `zoom = 0.7` 全视野，综合主角光环、摇曳火把、灯柱、符文、传送门、水晶柱、弹幕、狂暴 BOSS 与挥剑/施法瞬时脉冲照亮昏暗地牢）；室外新增柔云树影与收紧的移轴边缘（`5.5%` 顶部保留城堡尖顶清晰）；新增 `WorldReactivity`（踩踏草丛弯折、挥剑割草与敲树落叶、步态同步脚步尘/水纹）；全量以 32 位手绘精灵替换所有残余 `'particle'` 方块、珐琅金边小怪血条、哥布林飞石/术士星弹、世界红心掉落与陶瓷 HUD 红心/碎片图标。
  - **Phase 3 · 全 5 大敌人/BOSS 家族多帧动画齐备与动态学者导师**：生成并校准 5 组 4 帧行走/奔跑精灵表（蘑菇弹跳、全向右哥布林快跑、野猪冲刺、无披风闪烁骷髅行军、深红骑士王铠甲迈步），组装为完整的 `enemy_mushroom`（9f）、`enemy_goblin`（8f）、`enemy_boar`（9f）、`enemy_skeleton`（9f）与 `boss_knight`（9f）动画表；`BossSnake` 升级为多帧动画蛇头 + 6 节相位起伏蛇身与逐节投影；Ch. 2–11 石碑旁新增 4 帧动态野外学者导师（`npc_elder_4f`），同时严守 `Village` 长老 `monk_idle`、7/7 视觉不变量、`101/101` 单元测试、`62/62` 演示校验与 `dist/ = 19.15 MiB < 20.00 MiB`。

## 2D 织梦岛微缩盒景高画质全彩重制（Milestone 12，2026-12-18）

- **Milestone 12 · 全彩 32-bit RGBA 软绘素材重制、圆角盒景地牢、双重投影与动态水体/BOSS 动画**（`scripts/export-anim-sheets.py`、`src/assets/animSheets.js`、`src/textures/ground.js`、`src/textures/softTerrain.js`、`src/display/dioramaVfx.js`、`src/display/softVfx.js`、`src/scenes/WorldScene.js`、`src/entities/BossTitan.js`、`src/entities/BossMirror.js`、`src/entities/Player.js`、`src/data/maps.js`、`index.html`）：
  - **51 组全彩 32-bit RGBA 素材无损导出（零 256 色量化色带）**：直接基于 `soft-fantasy-arpg-assets` (`v0.17.0-curated-diorama-pack`) `sprite-catalog.json` 导出全彩角色/怪物/BOSS 精灵表与 25 项高分辨率软绘场景道具，全面替换旧 `32×40` 像素风宝箱、木牌、石门、火把与演武草人，同时严守 `dist/ < 20 MB`（实测 `17.57 MiB`）。
  - **2.5D 圆角盒景地牢（Shadow-Box Cutaway）**：升级 `drawIndoor()` 为 4×4 精细浮雕石板 + 逐格微色调变化、四周墙壁深色环境光遮蔽（AO）渐变与门洞门槛投影、圆角倒角顶盖高光/暗边与完整石墙立面，并在地牢空隙铺设软绘地面石格栅与带投影的皇家地毯。
  - **梅贝村式诺瓦村造景 & 全 11 章生物群落树种/遗迹**：在不改动冻结村庄网格基线与 `monk_idle` 长老契约的前提下，为诺瓦村添置蓝顶/橙顶民居、村口石井、集市摊位、花箱、木长椅与花园木栅栏，为 Ch. 2–11 室外群落按章节搭配盛夏/金秋/雪松乔木与古迹石簇；所有建筑与树木配备 **接触 AO + 斜向日光双重投影** 与角色走至屋后/树后的平滑遮挡半透明。
  - **更鲜活的动态世界与实体动画**：升级主角为 **4 向 2 帧呼吸待机 + 3 帧战败倒地**，洞穴蝙蝠升级为 4 帧振翅循环，Ch. 5/8/10/11 石像鬼 BOSS（`BossTitan` / `BossMirror`）升级为 **11 帧全套动画**（待机/迈步/蓄力/震地/受击/崩解），室外水潭新增 3 帧动态水波纹与非村庄池塘 3 帧动态瀑布，并微调移轴镜头 `#diorama-lens` 呈现暖金日光微缩景深。

## 零后端助教核验台（?ta=1）与诺瓦村 60 秒新手演武场（Milestone 11，2026-12-17）

- **Milestone 11 · 助教批量核验 / 成绩单 CSV 导出台 + 诺瓦村实操演武场**（`src/core/taGrader.js`、`src/ui/TaConsole.js`、`src/core/trainingDojo.js`、`src/textures/pixelArt.js`、`src/data/maps.js`、`src/scenes/WorldScene.js`、`tests/ta-grader.test.mjs`、`tests/training-dojo.test.mjs`）：
  - **零后端助教核验与班级成绩导出台（`?ta=1`）**：支持直接通过 URL `?ta=1` / `?grader=1` 自动打开，也可从标题页 `📋 助教核验台` 或魔典学习报告 `🔎 助教核验` 唤出；支持批量粘贴中/英文 `P4A-XXXX-XXXX` 核验码（兼容标准模式与 `★ 极限观星认证` / `★ HARDCORE`，自动重算校验码并以红标拦截篡改项）、多选/拖入学生 `pyquest-save-v2.json` 存档（零改动当前运行状态，自动识别 `学号_姓名.json`），以及一键导出带 UTF-8 BOM 且防公式注入的 **UCAS 成绩单 CSV**。
  - **诺瓦村 60 秒新手演武场（可选实操引导）**：在第 1 章诺瓦村出生点北侧新增程序化软绘 **演武草人（`training_dummy`）** 与 **演武木牌（`training_sign`）**，不触碰任何冻结村庄地图基线、不替换长老 NPC，零阻断引导新生亲手体验 **黄金三连斩（`J×3`）**、**幻影闪避（`Shift`/`K`）** 与 **开启 Python 魔典（`B`）**；草人受击呈现弹性摇摆与火花反馈，木牌实时显示 `⬜ / ✅` 演武清单与战斗秘诀，独立持久化于 `pyquest:dojo:v1`。
  - **细节收口**：补齐 `Slime.js` 狂暴计时器可选链与 `BossSnake.js` 蓄力抖动/受击回弹互斥护栏，同步更新 `README.md` 单元测试计数（96 项）与课堂工具说明。

## 织梦岛微缩盒景氛围打磨、连斩手感与极限观星模式（Milestone 10，2026-12-16）

- **Milestone 10 · Link's Awakening 风格光影氛围、三连斩手感、BOSS 登场演出与 ★ 极限观星模式**（`src/display/dioramaVfx.js`、`src/core/combat.js`、`src/ui/BossIntro.js`、`src/audio/bgm.js`、`src/audio/sfx.js`、`src/entities/`、`src/scenes/`、`src/core/certificate.js`）：
  - **织梦岛微缩盒景视效**：在画布与 UI 之间独立挂载 `#diorama-lens` 移轴景深微虚化边缘（仅虚化上下 9% 边缘，中央 82% 与全部 HUD/弹窗 100% 锐利），户外新增缓动斜照金色阳光光束、翩飞彩蝶/花瓣与草丛/蘑菇/宝箱轻摇微动，室内火把与灯柱投下暖金地面光晕，并在可交互符文/宝箱/石碑/NPC 头顶弹出世界坐标 `[E]` 气泡；残血 `1 ❤` 时边缘柔和红光脉动提示。
  - **三连斩节奏与玩具感打击反馈**：连续挥剑触发 3 段塞尔达连斩（正斩 → 反手斩 → 宽幅金色终结技，终结技伤害 `+1`、范围 `1.32×`、击退 `1.45×` 且音效升调清鸣）；冲刺残影随当前勇者披风色系变色；敌人受击增加防变形弹性挤压回弹、击败弹跳彩星消散，全 5 大 BOSS 狂暴阶段持续喷发星火并提速配乐。
  - **BOSS 登场名牌、车轮战 5 幕氛围与启动加载条**：进入巢穴与 BOSS 车轮战各关滑出非阻塞宽银幕 BOSS 登场名牌（附 11 章双语称号），车轮战 5 关分别切换熔金/翡翠/频域紫/深空蓝/星金斗技场光效，配乐新增和声垫音与胜利号角，启动阶段呈现星空加载进度条。
  - **★ 极限观星模式（Hardcore Mode）**：标题页新增 `★ 极限观星：关 / 开` 开关，支持主线（4 ❤ 起步、敌人/BOSS 移速 `+22%`、60% 血量提前狂暴、封印祝福符文）与极限车轮战（独立纪录存于 `pyquest:bossrush`）；极限模式下导出 P4A@UCAS 结业证书 PNG 将自动加盖防篡改 **★ 极限观星挑战认证** 绯金绶带印记。

## 课堂实操深化与塞尔达探索/BOSS 车轮战升级（Milestone 8–9，2026-12-16）

- **Milestone 9 · 隐藏宝箱、双晶共鸣、悬赏系统与 5 连 BOSS 车轮战**（`src/core/treasures.js`、`src/core/bounties.js`、`src/core/bossRush.js`、`src/scenes/BossRushScene.js`、`src/scenes/WorldScene.js`、`src/textures/pixelArt.js`、`src/ui/PauseMenu.js`、`src/ui/HUD.js`、`src/ui/Spellbook.js`）：
  - **5 座秘境隐藏宝箱（心之容器 + 勇者披风）**：分布于 Ch. 2/4/6/8/10 野外秘境，按 `E` 或挥剑开启并伴随经典上升宝箱号角音效；Ch. 2/6 奖励永久 **💖 心之容器（最大生命 +1 并满血）**，Ch. 4/8/10 解锁 **星海青 / 暗物质紫 / 星金勇者披风**，暂停菜单支持自由切换已解锁披风色系（向后兼容存档 `v2` 新增字段）。
  - **巢穴双晶共鸣（Dual Crystal Resonance）**：Ch. 3–11 熔炉、观测台与圣殿巢穴均配置双星光水晶柱；9 秒内先后击亮两柱触发全屏金色星光共鸣脉冲，对小怪造成 2 点伤害并对已破盾 BOSS 造成 1 点共鸣伤害。
  - **6 项动作探索悬赏 & 非阻塞金色浮窗**：覆盖割草/破桶、弹幕反弹、星光信标、3 连击、无伤讨伐 BOSS 与秘境寻宝，首次达成时顶部弹出不阻挡操作的金色悬赏浮窗并汇入魔典「📊 学习报告」；Ch. 2–11 野外引导石碑新增环绕星灵微光。
  - **5 连 BOSS 车轮战（速通模式）**：标题页与暂停菜单一键进入星辰斗技场（`BossRushScene`），连续迎战全部 5 种 BOSS 原型（深红骑士 → 递归巨蛇 → 傅里叶幻影 → 暗物质泰坦 → 幻觉镜像王），自带 `MM:SS.d` 速通计时、关间 `+2 ❤` 回复、`S+`/`S`/`A`/`B` 速通评级与独立个人最佳纪录（`pyquest:bossrush`），并自动快照还原主线进度、绝不覆写主线存档。

- **Milestone 8 · NumPy 浏览器实操引擎、Ch. 10 Vibe Coding 抓虫工作台与可核验结业证书 PNG**（`src/core/pyodideRunner.js`、`src/data/bossCodingChallenges.js`、`src/core/certificate.js`、`src/ui/QuizOverlay.js`、`src/ui/Spellbook.js`）：
  - **按需懒加载 NumPy Pyodide**：Web Worker 自动检测 `packages: ['numpy']` 按需加载真实 `numpy`（0 KB 打包体积增量），Ch. 3（向量化 SNR 掩码）、Ch. 7（`np.fft.rfft` 主频检测）、Ch. 8（向量化 NFW 暗物质轮廓）与 Ch. 9（向量化约化 $\chi^2$）全面升级为真实 NumPy 实战题。
  - **第 10 章 Vibe Coding 抓虫工作台**：预置含 3 处典型 LLM 幻觉（星等符号反号、硬编码零点 `25.0`、缺 `NaN/inf` 防护）的 AI 生成代码、需求规格条与 4 项实时红绿回归测试清单，让学生亲手修 bug 并跑通全部断言。
  - **免后端可核验 P4A@UCAS 结业证书 PNG**：魔典「📊 学习报告」新增姓名/学号选填与一键导出 1200×800 羊皮纸高清结业证书 PNG，内嵌确定性防篡改核验码（`P4A-XXXX-XXXX`），便于助教抽检与课程打卡。

## 完整课程向 2D 动作 RPG 成熟化升级（Milestone 1–7，2026-12-15）

- **Milestone 7 · 星光水晶机关、生态粒子、魔典搜索/随机刷题与 GitHub Pages 部署**（`src/scenes/WorldScene.js`、`src/entities/Player.js`、`src/scenes/ChapterScene.js`、`src/ui/Spellbook.js`、`src/core/mastery.js`、`README.md`、`.github/workflows/`）：
  - **可交互星光水晶柱（Crystal Beacon）**：挥剑敲击巢穴水晶柱激活 8 秒「✨ 星光赋能」（移速 +22%、近战伤害 +1、金色微光，14 秒充能复用）；Ch. 3–11 全部巢穴均已配置。
  - **生物群落专属氛围粒子 & BOSS 击败清弹**：熔炉上升火星、深空圣殿极光星尘、星图平原星光微粒；击败 BOSS 即刻清除残留弹幕并绽放金色胜利光环。
  - **魔典实时检索 & 一键「⚡ 题库随机刷题」**：概念词典支持按关键词即时过滤，底部新增零惩罚「随机刷题」模式助力考前复习。
  - **文档与自动部署**：全面更新 `README.md` 对齐 11 章 276 题现况；扩展 `check.yml` 自动校验 i18n 与构建，并新增 `pages.yml` 支持 GitHub Pages 一键发布。

- **Milestone 6 · 塞尔达式交互探索、连击奖励、实时小地图与课堂按周直达**（`src/scenes/WorldScene.js`、`src/ui/Minimap.js`、`src/core/classroom.js`、`src/core/mastery.js`、`src/ui/Spellbook.js`、`src/ui/modal.js`）：
  - **可挥剑破坏草丛与木桶 + 弹幕反弹（Parry）**：野外灌木与地牢木桶挥剑可劈碎并按受伤状态提高红心掉落率；挥剑命中敌方弹幕可触发「⚡ 反弹！」金色回击（对敌人造成 2 点伤害 + 顿帧震屏）。
  - **首次答对连击奖励与 6 枚成就徽章**：连续首次答对触发 HUD 金焰连击徽章（`🔥 ×N`），每满 3 连击自动回复 `+1 ❤`；魔典「📊 学习报告」新增 6 枚课程里程碑勋章（初出茅庐 / 一发入魂 / 符文收藏家 / 完美 S 评级 / 暗物质观测者 / P4A 毕业勇者）。
  - **塞尔达式右下角实时小地图（`N` 键开关）**：渲染地形轮廓与实时符文/传送门/BOSS/玩家标点（`src/ui/Minimap.js`）。
  - **教师/课堂按周直达**：标题页新增折叠式 `🎓 课堂按周直达 (Week 1–11)` 选周器，并支持 URL 参数 `?week=N` 便捷演示当周课程关卡。

- **Milestone 5 · 生物群落氛围调色、Zelda 区域横幅、战斗深化与跨机存档迁移**（`src/textures/ground.js`、`src/ui/AreaBanner.js`、`src/entities/Slime.js`、`src/core/skills.js`、`src/data/bossCodingChallenges.js`、`src/core/save.js`、`src/ui/Spellbook.js`、`src/ui/PauseMenu.js`）：
  - **15 座室内地牢/熔炉/圣殿专属生物群落氛围洗色**：为 Ch. 1–11 室内剖面地砖与南向立面施加差异化氛围着调（暖砂岩地牢、苔绿洞窟、熔岩黑曜石熔炉、深空靛蓝暗物质核心、星辉紫罗兰频域回廊与鎏金毕业圣殿）。
  - **Zelda 风格区域进入横幅与 HUD 清晰度**：切图自动滑出 2.2 秒双语区域横幅（`AreaBanner`）；左上角爱心栏增加深色皮革胶囊底衬；调整巨像 BOSS 缩放比例避免顶部裁切。
  - **战斗可读性与全学期成长**：受损小怪显示紧凑头顶血条；五大 BOSS 在半血触发 **二阶段狂暴（Phase 2 Enrage）** 震屏冲击与加速；`Q` 战技拓展至 4 阶（Ch. 2 `def 剑气波` → Ch. 3 `ndarray 向量旋斩` → Ch. 6 `scipy 星陨冲击` + 护盾无敌帧 → Ch. 9 `Bayes 洞察圣光` + 回血）。
  - **11 章全覆盖 BOSS 实操编程与思路提示**：补齐 Ch. 4 像元比例尺、Ch. 5 阿姆达尔定律、Ch. 11 均值与标准差，全部 11 章提供双语 `💡 思路提示` 并通过本地 `python3` 实跑校验。
  - **跨机便携存档与魔典「学习报告」仪表盘**：暂停菜单新增 `💾 导出存档` / `📂 导入存档`（严格 `v2` 校验，换电脑零丢进度）；魔典新增第 3 页签「📊 学习报告」，一屏纵览 11 周通关进度、题库掌握率、首次答对率与每章评级。

- **Milestone 1 · 课堂基线清理与 HUD 完备化**（`src/ui/confirmModal.js`、`BossBar.js`、`RuneCompass.js`、`PauseMenu.js`、`tests/hud-ui.test.mjs`）：
  - 彻底清除遗留的「NLI 素材预览 · 静态姿态」原型标语与静态页面标题，修正全部硬编码中文战斗浮字（含奇数章误报「循环之王」的 bug）与过时「八周」文案，替换为统一的羊皮纸模态确认窗（替代原生 `window.confirm`）。
  - 新增 HUD 顶部快捷工具栏（`🔊`/`📖`/`🗺`/`⚙`）、`Esc` 暂停与音频/键位说明菜单、巢穴底部悬浮 **BOSS 血条与破盾徽章**，以及离屏目标边缘指南针 `RuneCompass`。
- **Milestone 2 · 多帧软绘角色动画、动作手感与程序化配乐**（`scripts/export-anim-sheets.py`、`public/anim/`、`src/assets/animSheets.js`、`src/core/skills.js`、`src/audio/bgm.js`、`src/audio/sfx.js`）：
  - 从外部 `soft-fantasy-arpg-assets` 导出 23 组调色板量化 PNG 精灵表（总计仅 **261.7 KB**，全构建 `dist/` 维持在 **15.1 MB < 20 MB** 预算内），主角升级为真四向 6 帧行走 / 3 帧挥剑 / 2 帧受击动画。
  - 新增 **闪避冲刺（`Shift`/`K`，240ms 无敌帧 + 青色残影）**、45ms 命中顿帧与伤害浮字，以及通关第 2/3 章解锁的 **Python 章节战技（`Q`：`def 切片斩` / `ndarray 向量旋斩`）**。
  - 音效升级为柔和滤波 Soft-Fantasy 拟音，新增零字节 WebAudio 场景配乐（`title`/`field`/`lair`/`boss`）并持久化独立偏好键 `pyquest:audio`。
- **Milestone 3 · 六大敌人家族、五大 BOSS 原型与生物群落关卡**（`src/entities/Slime.js`、`BossSlime.js`、`BossCaster.js`、`BossTitan.js`、`BossMirror.js`、`src/data/chapters.js`、`src/data/maps.js`、`tests/boss-biomes.test.mjs`）：
  - 6 类多帧动画与差异化 AI 敌人：`red` 蘑菇、`slime` 史莱姆、`goblin`/`crimson` 远程投石哥布林、`bat` 俯冲蝙蝠、`boar` 预警冲锋野猪、`skeleton` 稳健守卫。
  - 5 类 BOSS 战斗机制覆盖 11 章：深红骑士（Ch. 1/3）、断尾巨蟒（Ch. 2/6）、瞬移弹幕术士 `BossCaster`（Ch. 4/7/9，含傅里叶正弦波弹幕）、震地巨像 `BossTitan`（Ch. 5/8/11，含 Ch. 8 NFW 引力井牵引）、幻觉分身魔像 `BossMirror`（Ch. 10，用金色验证环辨识真身）。
  - 野外与巢穴按 `observatory` / `forge` / `sanctum` 生物群落布置水庭、灯柱、红旗、木桶与可挡弹幕的石柱掩体。
- **Milestone 4 · 魔典、错题重练、章节评级与可选 Pyodide 实操编程模式**（`src/core/mastery.js`、`src/ui/Spellbook.js`、`src/data/bossCodingChallenges.js`、`src/core/pyodideRunner.js`、`tests/spellbook.test.mjs`、`tests/boss-coding.test.mjs`）：
  - 存档 `v2` 向后兼容新增 `mistakes` / `firstTrySolved` / `chapterStats` 字段；答错新增 1 秒读提示冷静期并自动收入错题本。
  - 新增 **Python 魔典（`B` 键 / HUD 书本图标 + 错题红点）**：支持按 1–11 章浏览「已掌握咒语」代码与解析，以及不扣生命的「错题复习」重练模式。
  - 通关自动评定 **S / A / B 章节评级** 展示于世界地图节点与胜利封印页，并支持一键 **「复制进度摘要」** 用于课程打卡。
  - 为 8 章（Ch. 1/2/3/6/7/8/9/10）BOSS 破盾符文新增可选 **「⚡ 实操代码」** 模式：按需在独立 Blob Web Worker 中懒加载 Pyodide 执行学生函数与隐藏断言（5 秒死循环超时保护、0 KB 打包增量、离线自动提示切回选择题）。

## Phaser 3 软绘 VFX 与 2.5D 剖面地牢视觉升级（2026-12-13）

- **分支策略明确**：`main` 保持为 **Phaser 3 + Soft-Fantasy 软绘** 2D 动作 RPG 主线；3D 探索（Three.js 微缩盒景原型 / Godot 3D 原型）独立在 `dev/3d` 开发分支演进。
- **Soft-Fantasy 软绘 VFX 资产导出与独立加载器**（`scripts/export-vfx-assets.py`、`public/vfx/`、`src/assets/vfx.js`、`tests/vfx-assets.test.mjs`、`src/scenes/BootScene.js`）：
  - 从只读外部素材仓 `soft-fantasy-arpg-assets` 导出 15 项 Web 优化贴图（总计 815.5 KB），全部经 `assetUrl()` 解析，完全不改动冻结的 `TS_*` / `NLI_TERRAIN_ASSETS` 纹理键契约；`dist/` 总计 **14.39 MB**（< 20 MB 预算），`/` 与 `/pyquest/` 双挂载零 404。
- **Phaser 3 战斗、符文、传送门与环境特效升级**（`src/display/softVfx.js`、`src/entities/Player.js`、`Slime.js`、`BossSlime.js`、`BossSnake.js`、`src/scenes/WorldScene.js`、`ChapterScene.js`）：
  - 挥剑金色弧光（`vfx_gold_sweep`）、奔跑与受击扬尘（`vfx_dust_cloud`）、命中/回血/解谜星芒（`vfx_star_sparks`）、小怪消散烟团（`vfx_smoke_small`）、BOSS 护盾碎冰爆裂（`vfx_ice_splash`）、石门与封印解开冲击波（`vfx_ground_impact` + `vfx_gold_ring`）、巨蟒蓄力突进蓝光横扫（`vfx_blue_sweep`）、BOSS 击败与断尾火焰爆炸（`vfx_fire_burst`）、符文旋转光环、火把摇曳火晕及传送门青蓝漩涡（`vfx_portal_vortex`）。
- **室外地面平铺与水岸连接全面升级（Soft-Fantasy 软绘材质）**（`scripts/export-vfx-assets.py`、`src/textures/softTerrain.js`、`src/textures/ground.js`、`src/textures/nliCliffs.js`）：
  - 基于 `soft-fantasy-arpg-assets` 地形样本经环形羽化拼贴生成 512×512 无缝手绘草地（`terrain_meadow`）、密林苔草（`terrain_forest`）、砾石土路（`terrain_dirt`）、圆润石板路（`terrain_cobble`）、透亮波光水面（`terrain_water`）、水平无缝草檐岩岸（`terrain_cliff_bank`）与野花/苔石地贴（`decal_*`）。
  - 用形态学平滑轮廓场取代 128px 机械直角裁切：主干道自动铺设圆角石板并自然过渡到窄土路肩，草地叠加柔和光影与野花点缀；彻底修复原池塘 `cliff_ew_strip` 条码重复与 L 形拐角错位问题，实现圆润水湾、深浅水色渐变、水沫岸缘与沿曲岸贴合渐隐的 2.5D 草岩北岸。
- **全部 11 座室内地牢升级为 2.5D 剖面盒景风格**（`src/textures/ground.js`、`src/display/softVfx.js`）：
  - 启用 6×6 浮雕石灰岩地砖（`diorama_floor`，按章柔和着调）、2.5D 灰蓝石墙帽 + 齿饰石墙南立面与接地投影（`diorama_wall_cap` / `diorama_wall_face`）、BOSS 王座避墙钴蓝金月地毯（`diorama_rug`）与北墙双挂旗（`diorama_banner`）。

## 第二部三章落地（Ch. 9–11）与 Village 无缝平铺草地/土路贴图（2026-12-10）

- **第二部三章完整上线（共 11 章 · 64 学时两部结构）**（`src/data/chapters.js`、`src/data/chapters-en.js`、`src/textures/nliGroundProfiles.js`、`src/ui/WorldMap.js`、`src/ui/QuizOverlay.js`、`index.html`、`src/core/i18n.js`）：
  - **第九章 · 统计圣所**（`C9F`/`C9L`，BOSS 贝叶斯祭司）：覆盖偏态/泊松/高斯/误差传播/中心极限定理/似然/χ²/贝叶斯先验与后验/p 值/置信区间/MCMC 收敛诊断/AIC 模型比较/5σ 多重检验（`w9shard`×11 / `w9lair`×7 / `w9boss`×3，tier 26–28）。
  - **第十章 · 灵思之塔**（`C10F`/`C10L`，BOSS 幻言魔像）：覆盖 Vibe Coding 四步流程、prompt 具体性、LLM 幻觉识别、小步迭代、测试用例先行、边缘情况与回归验证（`w10shard`×10 / `w10lair`×7 / `w10boss`×3，tier 29–31）。
  - **第十一章 · 毕业试炼**（`C11F`/`C11L`，BOSS 三途守门人，新终章）：覆盖八个课程 Project 汇成的拟合类/模拟类/机器学习类与自选课题标准科研链（`w11shard`×10 / `w11lair`×7 / `w11boss`×3，tier 32–34）。
  - 第八章衔接至第九章，旧 8 章 `v2` 存档向后兼容（`tests/save.test.mjs` 已加回归）；世界地图重排 11 节点 S 形路径（上排天际脊线呈现第二部 9–11 章）。
  - 全题库扩充至 **276 题 / 34 池 / 106 符文槽**，英文 sidecar 276/276 全覆盖（`scripts/check-i18n-parity.mjs`），Python 实跑校验扩充至 **78 题**（`scripts/verify-quiz.mjs`），补齐 `e2e-ch9.mjs` / `e2e-ch10.mjs` / `e2e-ch11.mjs` 并纳入 `scripts/test-game.mjs`。
- **Village 平整无缝草地/土路贴图**（`scripts/build-flat-village-ground.py`、`public/nli-preview/run/ground/terrain_grass.png`、`terrain_path.png`、`public/nli-preview/manifest.json`）：
  - 修复原 `terrain_grass.png` 与 `terrain_path.png` 因裁自岛屿悬崖源图导致草地与道路中间横贯棕色岩崖带的画面杂乱问题。
  - 从 `public/nli-preview/grass.png` 与 `path.png` 的无镜像纯平面象限出发，经固定种子环面余弦羽化合成 1024×1024 无缝平铺贴图（左右/上下边缘平均差 < 0.9/255），无岩崖带、无万花筒对称缝，与村庄树冠/城堡/岸崖色调协调；`dist` 体积同步降至 ~13.5 MB。

## 玩法加固（#14/#15）、地形接缝柔化与 W4-W8 题库二期扩充（2026-12-10）

- **Issue #14 转场取消与请求标识**（`src/ui/wipe.js`、`src/scenes/WorldScene.js`、`src/ui/WorldMap.js`、`src/entities/Player.js`）：
  - 为每次 `wipeTransition` 分配递增请求 ID 与阶段标记（`idle`/`closing`/`opening`），新增 `cancelTransition(expectedId)` 与 `currentTransitionId()` / `transitionPhase()`；过期请求或错误 ID 不再生效。
  - `mid` 抛错不再直接执行 `onFinish` 揭幕暴露半初始化场景，改为执行 `onError` 后走统一取消清理（释放锁、复位遮罩、触发 `onCancel`）。
  - 场景引入代次 `_sceneGen` 与 `shutdown` 清理，同场景重启/重入时旧回调不会改写新场景状态，且关闭阶段被中断的转场会被安全取消。
  - 回归覆盖：`tests/transition.test.mjs` 新增异常统一取消、错误 ID 忽略与重入隔离测试。
- **Issue #15 蛇形 BOSS 初始折叠轨迹墙体检查与参数具名**（`src/core/trail.js`、`src/entities/BossSnake.js`）：
  - 抽离纯函数 `buildInitialSnakeTrail` / `isTrailPointSafe` 及具名常量（`SNAKE_SEG_COUNT`、`SNAKE_SEG_GAP`、`SNAKE_TRAIL_HEAD_OFFSET_Y`、`SNAKE_TRAIL_STEP`、`SNAKE_TRAIL_LENGTH`、`SNAKE_WALL_MARGIN`）。
  - 改为在上层 BOSS 室水平优先、遇墙自动竖向折返的碰撞感知折叠，修复旧向下折叠直接穿透内墙、压过 BOSS 符文石与门洞的问题；覆盖全部 4 个蛇章巢穴（Cave/C4L/C6L/C8L）与窄室折返的单元测试见 `tests/trail.test.mjs`。
- **地形柔化与接缝消除**（`src/textures/ground.js`、`src/textures/nliCliffs.js`）：
  - Village 原生分支 `FLOWER` 格不再填充干裂黏土贴图 `terrain_flower.png`，保持基础草地清爽；同时为 `PATH` 邻接草地增加柔化路肩过渡（18px α0.34），消除直切硬边。
  - 崖面 S-band 改用乒乓镜像周期（`[0..n-1, (n-1)m..0m]`，`sBandSegmentSpec`），所有相邻格与回卷边界逐像素衔接，消除每 `n` 格换行时的竖向硬缝；新增 `tests/cliffs.test.mjs` 契约校验。
- **W4-W8 题库二期扩充（190 → 215 题，每章 20 → 25 题）**（`src/data/quizBank.js`、`src/data/quizBank-en.js`、`scripts/verify-quiz.mjs`）：
  - 严格对齐 2026 春课程讲义（ADR-0001），W4-W8 每章新增 5 题（`+2 shard / +2 lair / +1 boss`，全 5 章升级至 12/9/4 三池配比），答案索引均匀分布（不再全部落于选项 0）。
  - 同步补齐全部 25 题英文 sidecar（`scripts/check-i18n-parity.mjs` 215/215 通过），并将其中 22 道确定输出题接入 `scripts/verify-quiz.mjs`（60/60 Python 实跑通过）。

## 地形接缝修正与旧注释清理（2026-11-24）

- 崖面 S-band 段窗改为非重叠（`SEG_STEP` 64→128）并按 `x % n` 顺序平移，取代旧的
  `(x*3+y*5)%n` 乱序 + 50% 重叠取窗：消除同一岩石特征在相邻两格重复出现的鬼影/万花筒感，
  以及乱序造成的相邻崖面竖向断层。`src/textures/nliCliffs.js`。
- 原生水面（Village）水格新增淡青岸缘渐变（`#1f4d57` α0.30），取代整格硬裁剪边，
  使水陆过渡不再读作硬缝。`src/textures/ground.js`。
- 清理误导性旧注释（英文）：`Player/Slime/BossSlime/BossSnake` 头注释与 `WorldScene` 长老注释
  不再把运行时美术标为「Tiny Swords 蓝军勇士/单位/紫军勇士/黑勇士」，改为实际 NLI 资产
  （Hero_Poses、蘑菇/史莱姆、深红骑士、NPC 长老）；地面/树/修道院/塔/灌木/云影/尘土/火焰/
  阴影/石门/火炬注释去除「TS」前缀。纹理键与动画键名一律未动（`ts_warrior_*` 等为冻结 API）。
- 已知剩余接缝（美术边界，非代码 bug，需重生成无缝素材才能根除）：崖面源图
  `cliff_s_band.png`(550×510)、`cliff_ew_strip.png`(54×515)、`cliff_n_lip.png`(450×40)
  均为从整幅插画切出的非无缝贴片，故 S-band 每 n 格换行仍有一次硬接缝、EW 侧壁条逐格重复；
  另 FLOWER 格用 `terrain_flower.png`（实为干裂黏土纹理）整格硬裁剪铺成，边缘硬直未柔化。
  这些属后续 asset generation / 美术柔化范围。

## 子目录部署 404 修复：运行时 URL 部署基座化（2026-11-01）

- 新增共享解析器 `src/assets/urls.js`（`assetUrl(path, base?)`）：缺省基座取 Vite 注入的
  `import.meta.env.BASE_URL`（本仓 `base:'./'` → 相对 URL），纯 Node 导入安全回落 `'./'`，
  不依赖 window/document；`''`/`'./'` 保持相对，`'/'`、`'/pyquest/'`、`'/nested/game/'`
  等绝对基座保留前缀且不产生重复斜杠，资源前导 `/` 被归一化以不逃出所选基座。
- `src/assets/ts.js`（清单 JSON/精灵表/贴图）与 `src/textures/nliGroundProfiles.js`（原生地形）
  改经该解析器发 URL；Phaser 纹理键、帧尺寸、动画与 fail-closed Boot 行为不变。
  证据：`scripts/check-build.mjs`（未改动）两种挂载 `/` 与 `/pyquest/` 均通过、
  errors/failures 均为空（`.scratch/subdirectory-assets/verification/check-build.log`）；
  回归测试 `tests/asset-urls.test.mjs` 用最小 scene.load 记录器钉住挂载点内解析与键契约。
- 顺带必要扩展（超出初版文件清单、由验收门槛驱动）：HUD/世界地图/图标的内联 SVG
  `<image href>` 原同样按 `/nli-preview/*` 绝对路径请求，会在 `/pyquest/` 挂载下 404
  （`.scratch/subdirectory-assets/verification/check-build-attempt1.log`），已一并接入同一
  解析器；SVG 外壳与布局不变。
- 未运行完整 `check:release`（属父任务评估范围）；本条不宣称全链路发布验证。

## 外部素材源迁移：运行时入库与 CI 简化（2026-10-30）

- 运行时 NLI 贴图从根 `assets/nli-preview/` 迁移到已入库的 `public/nli-preview/`（70 张 PNG 字节不变），
  浏览器 URL 保持 `/nli-preview/*`；Vite `publicDir` 改为 `public`。
- 根 `assets/` 目录移出本仓库；原始 NLI 素材包位于外部素材仓库（默认同级 `soft-fantasy-arpg-assets`，
  根目录下直接是 `Assets/NLI_SoftFantasy_ARPG/Sprites`，无额外 `NLI_SoftFantasy_ARPG_v0.2` 包装目录，
  可用 `PYQUEST_ASSET_ROOT` 覆盖），仅导出器与素材质量检查需要。旧 Tiny Swords / CC0 包**不在该外部素材仓库**，
  随旧根 `assets/` 保留在外部迁移备份中。开发、构建、游玩与 `check:release` 只消费已入库运行时，不再要求本地完整素材。
- `dist/` 不再把整个 `assets/`（约 1.9 GB 源包/ZIP/Unity 包）复制进构建产物，只含 `public/` 运行时贴图
  （实测约 18 MB）；`check-build.mjs` 原有的 dist <20 MB 与 ZIP/Unity 包排除断言已恢复。
  注意：子目录部署 404（贴图绝对路径 `/nli-preview/*`）仍未修复，check-build 仍不全绿，见 issue 13——
  本次只消除全量打包成因，不改子目录路径模型。
- CI 完整游戏工作流不再把 TinySwords / NLI 包复制进 `assets/`，也不校验 `PYQUEST_ASSET_ROOT`；
  自托管 runner 只需可跑原题校验的 Python 科学计算环境与浏览器。逻辑 CI 不依赖任何私有素材。
- 导出器默认 `--before` 指向 `scripts/inputs/nli/` 的固定技术种子（`ts_shadow.png`，SHA256 固定），
  不再依赖临时快照目录。
- 地形 v4（悬崖切片 + 地表细分）为**迭代版本**：细节更丰富但整体仍偏杂乱，视觉梳理继续迭代，非最终视觉验收。

## 稳定性修复与 NPC 长老试点（2026-10-29）

- 标题页自动保存增加会话保护；重新开始后关页不会把旧进度写回。
- 旧存档先验证再应用；v1 迁移写入失败时保留旧键，并提示保存失败。
- 转场锁覆盖场景切换和揭幕，快速折返不会锁死；结算期间暂停世界并保护玩家。
- Python 题面改为单次分词生成高亮；长题可滚动，奖励按钮可达。
- 玩家直行与斜行速度统一；蛇形 BOSS 改用空间距离跟随轨迹。
- 场景退出清理按钮监听、对话定时器、碎片动画和胜利界面。
- 构建暂以 `publicDir: 'assets'` 打包整个 `assets/`（约 1.9 GB，含 NLI 源包、ZIP、Unity 包）；运行时只加载 `/nli-preview` 清单贴图，且贴图为绝对路径、子目录部署暂不可用——收窄 dist、体积预算与子目录支持待 runtime-assets 管线适配 NLI 路径模型后恢复。
- 长老（及当前全部运行美术）使用 NLI 软绘贴图（`assets/nli-preview/`，长者为 `monk_idle`）；没有 `?art` 外观切换参数。
- 增加逻辑测试、隔离浏览器回归、自动测试服务、生产构建检查与持续检查配置。

运行素材与当前存档格式保持兼容。NLI 原图和素材包位置保持不变；主角动画、地形换肤仍属后续美术接入范围。
