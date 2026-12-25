# PyQuest · Python 冒险记 ⚔️

一款**用塞尔达式（*织梦岛*微缩盒景风格）动作冒险学习 Python 天文应用**的双语（中文 / English）网页 RPG。  
关卡体系完整对齐 **P4A@UCAS（Python for Astronomy，64 学时 · 两部 11 章）**课程：从第 1 周 Python 变量一路冒险到第 8 周暗物质晕 NFW 轮廓、第 9 周天文统计与 MCMC、第 10 周 Vibe Coding 与幻觉验证，直达第 11 周科研项目毕业试炼。

基于 **Phaser `4.3.0`（MIT License）WebGL + `soft-fantasy-arpg-assets v1.6.0` 全彩微缩盒景美术 + 32 曲 Opus-in-OGG 立体声拟音、6 首塞尔达风乐句与六生态音景**打造，包含四向多帧角色与城镇巡逻 NPC、8 类生态小怪（含远程奥术法师与伪装宝箱怪）、**7 大独立手绘 BOSS 原型**（皇冠史莱姆王、装甲断尾巨蟒、深红语法骑士、古苔瀑灵神卫、8 帧星辰大法师、幻言镜像魔像与 8 帧星穹引力幻龙）、4 座可进入诺瓦村室内建筑、4 枚隐藏心之碎片进阶系统、石板星泉喷泉与野营篝火、4 阶课程解锁 Python 战技、实时小地图与离屏罗盘、4 页签 Python 魔典（含全 11 周零扣血 Pyodide 实操代码演练与 100% 探索追踪卡）以及 **7 连 BOSS 殿堂车轮战**。

![版本](https://img.shields.io/badge/Release-v1.1.0-gold) ![技术栈](https://img.shields.io/badge/Phaser%204-4.3.0-green) ![构建](https://img.shields.io/badge/Vite-7.x-purple) ![课程](https://img.shields.io/badge/P4A@UCAS-11%20Chapters%20%C2%B7%20276%20Questions-gold) ![双语](https://img.shields.io/badge/i18n-ZH%20%2F%20EN-teal) ![许可证](https://img.shields.io/badge/License-MIT-blue)

🌐 **在线畅玩**：[https://linan7788626.github.io/pyquest/](https://linan7788626.github.io/pyquest/)

## 🎮 快速开始

```bash
npm install
npm run dev        # 启动本地开发服务器 http://localhost:5173
npm run build      # 构建 dist/（约 26.5 MiB < 64 MiB，同时兼容根路径 / 与 /pyquest/ 子目录部署）
npm run preview    # 本地预览生产构建
```

> **🎓 课堂投影 / 按周直达 & 助教核验台**：在标题页点击底部的 **`🎓 课堂按周直达 (Week 1–11)`** 或打开 `?week=7` 可直达当周授课关卡；助教/教师直接访问 **`?ta=1`**（或点击标题页 **`📋 助教核验台`** / 魔典学习报告 **`🔎 助教核验`**），即可批量校验学生提交的 `P4A-XXXX-XXXX` 核验码与多份 `pyquest-save-v2.json` 存档，自动识别篡改并一键导出 UTF-8 BOM **UCAS 成绩单 CSV**。

## 🕹️ 操作说明（笔记本键盘、手柄即插即玩 & 触屏自动适配）

> **📱 iPad / 手机绘风触屏自动适配**：桌面端零干扰隐藏；在触屏设备轻触屏幕（或 URL 附带 `?touch=1`）即自动浮现手绘装备图标虚拟摇杆与塞尔达动作键群（图标随剑/盾/法杖实时进化，小地图自动避让停靠零遮挡，完整支持长按旋风斩、长按飞马冲刺与空中跳劈），打开任意弹窗时自动隐藏防误触。

| 按键 | 手柄 | 功能 |
| --- | --- | --- |
| `WASD` / `方向键` | 左摇杆 / 十字键 | 四向移动（归一化斜向速度，南向长推可一跃而下单向悬崖台阶） |
| `J` / `空格` | `X` | 挥剑三连斩（反弹弹幕、劈碎草丛/陶罐/木桶）；**长按 `460ms` 释放 360° 蓄力旋风斩**；**腾空挥剑触发飞羽空中跳劈（`+1` 伤 + 金光斩弧 + 落地冲击波）** |
| `L` / `C` | `LB` / `LT` | **四向举盾格挡 & 弹幕盾反**（`260ms` 内迎击触发完美格挡获 4 秒星光赋能） |
| `U` / `Z` | `RB` | **洛克鸟之羽跳跃**（跃过 BOSS 震波环、踏塌裂纹地板与地面陷阱，空中按 `J`/`空格` 接飞羽跳劈） |
| `I` / `X` | `RT` | **星辰弓箭**（远程点燃地牢火盆、打断吟唱首领触发破防暴击） |
| `O` / `V` | `L3` / 辅键 | **疾风回旋镖**（跨渊眩晕敌人、隔空切水晶/时之沙漏开关、卷回远方星币与药水） |
| `Shift` / `K` | `B` | 短按闪避冲刺（`240ms` 无敌帧 + 披风色残影）；**长按 `320ms` 发动飞马疾行冲刺**（撞碎草丛木桶、对小怪造成 `2` 点冲撞伤害） |
| `Q` | `Y` | 4 阶 Python 战技（附进化法杖与手绘蓝宝石冷却条：`def` → `ndarray` → `scipy` → `Bayes`） |
| `E` | `A` | 交互（解读符文石 / 对话长老与村民 / 进出民居与圣殿 / 裂墙安放奥术炸弹 / 开宝箱） |
| `F` | `A`（空闲） | **举起 / 投掷陶罐与木桶**（4 向高举并抛物线砸出 3 点范围伤害、触发机关） |
| `B` | `Select` | 打开 **Python 魔典**（已掌握咒语 / 错题重练 / **🔭 11 周天文锦囊 + 🐍 Python & NumPy 自由演练台** / 📊 学习报告、**📝 10 题模拟考**与 **100% 星海孤岛全收集追踪卡**） |
| `N` / `Tab` | — | 显示/隐藏全生态实时小地图 / 打开 **Switch《织梦岛》级星海孤岛大地图**（含 7 生态地形、22 座盒景地标、全收集完成度 `🌟 XX%`、地图筛选、章节情报栏与快速传送） |
| `M` / `Esc` | `Start` | 快速静音 / 暂停菜单（音量滑块、微缩景深 / 震屏 / **🌅 户外昼夜光照切换**、披风换装、便携存档导入导出、**🐞 一键诊断反馈**） |

## 🗺️ 十一章课程冒险（P4A@UCAS 两部 64 学时）

| 章 | 周次 | 野外 + 巢穴 | BOSS / 7 大独立首领原型 | 核心知识点 |
| --- | --- | --- | --- | --- |
| 第一章 · 基础村 | Week 1 | 诺瓦村庄 + 数据地牢 | 数据史莱姆王（8 帧皇冠史莱姆王 · 召唤 + 震波） | 变量、运算符、字符串、print、列表、元组 |
| 第二章 · 函数之森 | Week 2 | 函数之森 + 控制流洞窟 | 巨蟒毕森（装甲断尾巨蟒 · 蛇尾核心暴击） | `def`/参数/`return`/作用域、字典、`if`/`while`/`for` |
| 第三章 · 科学计算高原 | Week 3 | 科学计算高原 + 混沌巢穴 | 混沌曲线魔君（10 帧深红骑士 · 召唤） | `ndarray`、索引切片、广播、向量化、Matplotlib、蒙特卡洛 |
| 第四章 · 天文包星图塔 | Week 4 | 星图塔平原 + FITS 神殿 | 单位术士（8 帧星辰大法师 · 瞬移弹幕） | FITS、Astropy 单位/坐标、`healpy`、`emcee`、`sklearn` |
| 第五章 · 加速熔炉 | Week 5 | 加速熔炉 + 迟缓深渊 | 迟缓巨魔（11 帧震地石像巨像） | 向量化、numba `@jit`、多进程、MPI、KISS 法则 |
| 第六章 · 数值方法神殿 | Week 6 | 数值神殿外庭 + 优化迷宫 | 古苔瀑灵神卫（8 帧翡翠根脉震波 + 孢子潮） | `quad`、`solve_ivp`、`curve_fit`、`brentq`、`interp1d` |
| 第七章 · 信号圣殿 | Week 7 | 信号圣殿平原 + 频域回廊 | 傅里叶魅影（8 帧星辰大法师 · 正弦波弹幕） | `eig`、`cov`、FFT、卷积、机器学习工作流 |
| 第八章 · 深空晕环 | Week 8 | 深空晕环 + 暗物质核心 | NFW 幻龙（8 帧星穹引力幻龙 · 引力井 + 三向星焰） | NFW 轮廓、M₂₀₀、N-body 模拟、密度积分拟合 |
| 第九章 · 统计圣所 | Week 9 | 统计圣所外庭 + 后验神殿 | 贝叶斯祭司（8 帧星辰大法师 · 径向弹幕） | 泊松/高斯分布、误差传播、χ²、贝叶斯后验、MCMC、AIC |
| 第十章 · 灵思之塔 | Week 10 | 灵思之塔外廊 + 幻言迷宫 | 幻言魔像（分身验证魔像） | Vibe Coding 四步流程、幻觉识别、测试先行与回归验证 |
| 第十一章 · 毕业试炼 | Week 11 | 三途星台 + 毕业圣殿 | 三途守门人（终章震地巨像） | 拟合/模拟/机器学习与自选科研项目全流程 |

## ✨ 核心玩法、视听工艺与课堂特性

- **276 道双语题库 · 139 题实跑校验 · 全 11 章浏览器内 Python 实操（Pyodide + NumPy）**：
  - 34 个同难度题池、106 个符文槽；`scripts/verify-quiz.mjs` 用真实 `python3` 校验 139 道输出题与全部 11 道 BOSS 实操编程题，禁用等宽连字防止 `===`/`!=`/`<=` 歧义。
  - BOSS 破盾符文支持随时切换 **「📝 选择题」** 与 **「⚡ 实操代码」**（Ch. 3/7/8/9 按需懒加载真实 **NumPy**，Ch. 10 独创 **Vibe Coding 幻觉抓虫工作台**）；魔典 **🔭 天文锦囊** 额外开放全 11 周 **💻 零扣血实操演练**。
- **`v1.1.0` 正式版工程稳健性、期末模拟考、自由 Python 演练台与星光复苏闭环**：
  - **10 题分级期末模拟考 & 浏览器 Python/NumPy 自由演练台**：魔典底栏新增 **`📝 10 题模拟考`**，跨 11 周（或按章）优先抽取薄弱错题，连续完成 `1/10 … 10/10` 生成羊皮纸评级成绩单（`S+`/`S`/`A`/`B`/`C`）并持久化个人最佳纪录；魔典 **`🔭 天文锦囊`** 内置可折叠 **`🐍 Python & NumPy 自由演练台`**（4 套 P4A 天文计算模板、支持 `Tab` 缩进与 `Ctrl/⌘+Enter` 免配置在线运行）。
  - **星光复苏瓶与星铁精淬金币闭环**：诺瓦村星象杂货铺新增经典《织梦岛》 **`🧚 星光复苏瓶`**（`18 🪙`，上限 1 瓶，遭遇致命伤害自动复苏 `+3 ❤` 并获 `6s` 赋能；`★ 极限观星` 模式下封印），铁匠铺新增 **`⚒️ 星铁精淬`**（`10 🪙`，`25s` 赋能）。
  - **校园网 / 弱网零阻塞加载与触屏优化**：外链字体异步非阻塞载入 + Pyodide 双镜像容错（`cdn.jsdelivr.net` → `fastly.jsdelivr.net`）+ `webglcontextlost` 自动存档恢复横幅 + 低帧率一键关闭微缩景深轻提示 + 移动端右上角 HUD 热区加大。
  - **毕业盛典与期末智能备考**：第 11 章通关触发毕业盛典封印页（5 枚统计印、一键下载含孤岛探索徽记的 1200×800 结业证书 PNG、直达 7 连殿堂车轮战）与诺瓦村全员凯旋礼赞；魔典学习报告内置 **🎯 期末备考智能规划**，按错题与掌握度自动推荐薄弱周次一键零扣血特训。
  - **零后端反馈与公网防作弊分级**：暂停菜单 **`🐞 问题反馈`** 与答题框 **`🐞 题目反馈`** 可一键复制零隐私诊断快照（含题号 `qid`）并直达 GitHub Issue；公网部署默认锁定 `window.__PYQUEST__` 作弊写指令，仅在 `localhost` 或 `?test=1` 下解锁供自动化测试使用。
- **学习闭环与零后端助教工具**：
  - 首次连击回复红心（`🔥 ×3`）、`S`/`A`/`B` 章节评级（`S` 级授予手绘金徽）、**10 项大师探索悬赏**、6 枚学术成就勋章、11 章海图 `秘宝/遗物` 探索追踪、错题本按章筛选、学习报告 **6 连车轮战殿堂纪录卡**与防篡改 `P4A-XXXX-XXXX` 结业证书 PNG。
  - **助教核验台（`?ta=1`）** 批量校验打卡码与学生 `pyquest-save-v2.json` 并一键导出 UTF-8 BOM 成绩单 CSV；暂停菜单支持跨机便携存档导出/导入。
- **Switch《织梦岛》级 Phaser 4.3 微缩盒景美术与动态生机世界**：
  - **无损双网格王氏地形与立体层次**：`4×4` 王氏自动拼接覆盖草地/泥路/城镇与神殿石板广场（`sf_wang_grass_cobble`）/高山青岩/高山霜雪雪冠（`C4F`/`C7F`）/沙滩/深渊/蜂蜜橡木/皇家大理石/火山熔岩玄武岩（`C5L`）与星曜黑曜仪式地砖（`C8L`/`C9L`/`C10L`）；全野外配备单向跳崖台阶（`cliff_ledge_south`）、石崖瀑布与深渊绳索吊桥，地牢配备 4 帧跃动墙壁火把、2.5D 前景墙帽与 Phaser 4.3 `SkyStars`/`NoiseSimplex2D` 深渊星空。
  - **Phaser 4.3 原生 WebGL 光影管线与动态昼夜气氛**：单 Pass `FilterDioramaGrade` 移轴景深、晴日/黄昏/星暮户外三态光照（支持暂停菜单 `🌅 光照` 实时切换）、单 Draw Call 批处理 `PointLight`（含装甲巨蟒红金尾核追踪点光与蓄力金琥珀预警环）、毛玻璃弹窗模糊、GLSL 池塘焦散、定向提灯扇形光锥与花窗 `fillLinearGradient` 丁达尔光柱。
  - **会呼吸的城镇与 4 座可进入室内**：微风错峰摇曳树冠与野花、民居烟囱袅袅炊烟、室内跳动炉火与 3 帧开箱动画；诺瓦村开放 **星象杂货与书屋（`VillageShop`）**、**铁砧锻冶工坊（`VillageSmithy`）**、**星光旅店（`VillageInn`）** 与 **星辰圣殿（`VillageSanctum`）**，陈设可交互书架、药水柜台、玄铁/白银星甲展架与四向巡逻 NPC。
  - **完整地牢机关、精雕星枭石像、星泉喷泉/野营篝火、4 枚心之碎片、7 连首领殿堂车轮战与 ★ 极限观星模式**：陶罐、塌陷裂纹地板、6.5 秒时之沙漏开关、可推且可按 `[E]` 解读破招与天文铭文的精雕星枭石像、裂墙奥术炸弹、三段节拍地刺、双晶共鸣与宝箱怪伏击；第 3/6/9/11 章石板星泉喷泉与第 2/4/7 章野营篝火提供 `[E]` 憩息回复；第 3/5/7/9 章隐藏 4 枚经典心之碎片（集齐 4/4 自动合成永久 `+1` 心之容器），顶部装备栏与暂停菜单同步展示洛克鸟之羽、飞马疾行靴与心之容器进度；小地图逐格同步全生态王氏地貌，通关、标题页或魔典报告可随时挑战 **7 连 BOSS 殿堂车轮战** 与 **★ 极限观星（4❤·+22%速）**。
- **13/13 全员情感立绘、手绘 UI 与 32 曲立体声混合真实拟音/乐句/六生态音景**：
  - 全部 6 位可对话角色配备 **`13/13`** 中性与情感手绘立绘（长老欢笑、勇者坚定/惊愕、店主/掌柜笑颜、铁匠得意、村民兴奋、卫兵警戒），对话逐句动态变脸，战斗中触发非阻塞左下角勇者立绘反应条；全量换装手绘实体键帽（`E`/`Space`/`ABXY`）、羊皮地图卷轴、罗盘/首领钥匙指示、标题存档卷轴与羊皮纸对话框。
  - `public/audio/` 内置 `180.5 KB` 的 **20 项 Opus-in-OGG 立体声空间拟音**（含冲刺、跳跃、蓄力就绪清鸣与首领二阶段狂暴怒吼）+ **6 首塞尔达风乐句音效**（机关揭秘 / 宝箱遗物高举 / 首领登场 / 旅店圣殿休憩 / 通关凯旋 / 战败重生，播放时自动瞬时压低 BGM）+ **6 套无缝生态环境循环**（微风鸟鸣 / 小屋炉火 / 海岸浪潮 / 地牢回响 / 高山雪峰朔风 / 火山熔炉轰鸣），自动联动音量滑块、弹窗压低（ducking）与 WebAudio 零失败回退。

## 🏗️ 项目结构

```text
src/
├── main.js                       # 游戏入口 + 11 章/4 座室内/车轮战场景注册 + window.__PYQUEST__ 接缝
├── core/                         # 纯逻辑层（无 Phaser 依赖，可直接 Node 单元测试）
│   ├── state.js / save.js        # 全局状态、v2 存档、便携 JSON 导入导出与 v1 迁移
│   ├── mastery.js / taGrader.js  # 错题本、连击、评级、报告、助教批量核验与 CSV 导出
│   ├── skills.js / zeldaActions.js # 4 阶 Python 战技（附进化法杖）、旋风斩与疾风回旋镖
│   ├── relics.js / treasures.js / heartPieces.js / bounties.js # 星币/宝箱堆、遗物、4 枚心之碎片、披风与 10 项悬赏
│   ├── dungeonPuzzles.js / elevationLedges.js # 推箱/炸墙/地刺/陶罐/裂纹地板/时之开关/单向跳崖
│   ├── gameFeel.js / bossPatterns.js / bossRush.js # 动作缓冲、帧停、创伤震屏、手柄与 6 连车轮战
│   ├── dialogueChoices.js / astronomyCodex.js / actionRibbons.js / pyodideRunner.js
├── data/                         # 11 章配置、地图与 4 座室内、276 双语题库、11 章 BOSS 实操题
├── assets/                       # ts.js / vfx.js / animSheets.js / urls.js（全相对路径双挂载解析）
├── display/                      # phaser4Fx.js（WebGL 滤镜/批处理点光/焦散/相机）、softVfx.js、dioramaVfx.js、dioramaWeather.js
├── textures/                     # ground.js / softTerrain.js（1024px 双网格王氏自动拼接与 2.5D 剖面墙）
├── audio/                        # foley.js（Opus 立体声拟音 + 4 生态循环）、sfx.js、bgm.js（自适应配乐）
├── entities/                     # Player / Slime（8 家族含法师与宝箱怪）/ 6 大独立 BOSS（含 BossMossGuardian）
├── scenes/                       # BootScene / WorldScene / worldProps / worldHazards / worldInteractions / ChapterScene / CottageScene / BossRushScene
└── ui/                           # HUD / DialogueBox / HeroCallout / QuizOverlay / Spellbook / WorldMap / PauseMenu / BossBar / RuneCompass / Minimap / TaConsole
public/
├── anim/                         # 260 项官方 Soft-Fantasy 无损 WebP/PNG 动画表、王氏地形与手绘 UI（< 12 MB）
├── audio/                        # 24 项 Opus-in-OGG 立体声拟音、4 首乐句与四生态无缝循环音景（127.6 KB）
├── vfx/                          # 26 项软绘战斗/环境 VFX 与认证地砖贴图
└── nli-preview/                  # 49 项冻结核心软绘基线贴图
```

## 🧪 测试与发布校验

```bash
npm test                               # 215+ 项单元测试 + 11 章地图/276 题库冒烟测试
node scripts/check-visual-invariants.mjs # 7/7 视觉与地形基线不变量校验
node scripts/check-i18n-parity.mjs     # 276/276 中英双语齐备校验
node scripts/verify-quiz.mjs           # 本机 python3 实跑 139 道输出题 + 11 道 BOSS 实操题
npm run build                          # 生产构建 dist/（自动剔除本地预览包）
node scripts/check-build.mjs           # dist 体积 < 64 MiB + `/` 与 `/pyquest/` 双挂载零 404 校验
npm run test:e2e                       # 15 项回归 + Playwright 端到端测试
```

## 🚀 部署（GitHub Pages / 任意静态托管）

- **静态托管**：`npm run build` 产出的 `dist/` 约 **26.5 MiB**，所有资源 URL 均经 `src/assets/urls.js` 按相对路径 `./` 解析，直接上传至根路径 `/` 或子路径 `/pyquest/` 均零 404。
- **GitHub Pages**：已内置 `.github/workflows/pages.yml` 与 `.github/workflows/check.yml`，每次推送到 `main` 自动完成全量校验并发布至 GitHub Pages。
