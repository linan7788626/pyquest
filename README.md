# PyQuest · Python 冒险记 ⚔️

一款**用塞尔达式（*织梦岛* Switch HD 2.5D 微缩盒景风格）动作冒险学习 Python 天文应用**的双语（中文 / English）网页 RPG。  
主线共 **7 章，每章都有一位不同的手绘首领**，完整覆盖 **P4A@UCAS（Python for Astronomy，64 学时 · 11 周课程 · 276 题双语题库 · 34 个同难度题池）**：从第 1 周 Python 变量一路冒险到第 8–9 周暗物质晕 NFW 轮廓与贝叶斯 MCMC，直达第 10–11 周 Vibe Coding 幻觉验证与王立日食圣殿毕业试炼。

基于 **Phaser `4.3.0`（MIT License）WebGL + `soft-fantasy-arpg-assets v1.6.0` 微缩盒景美术 + 7 首管弦芯片配乐、32 曲 Opus-in-OGG 立体声拟音与六生态音景**打造，包含**织梦岛式多室地牢分室镜锁与过门推镜**、**八方旅人式天文星途成长系统**（5 大 Python 副职业、自由顺序 JP 技能树、4 槽跨职业被动混搭与实时 `0–3 BP` 增幅）、**真·极限观星（双倍伤/答错重铸护盾/狂暴震波）**、**助教可核验车轮战排行榜 (`P4A-RUSH-XXXX`)**、**终局 6 室大师试炼殿**、**暂停菜单交互式改键与三档无障碍字号**以及校园网 `< 8 MB` 极速首屏启动。

![版本](https://img.shields.io/badge/Release-v1.2.1-gold) ![技术栈](https://img.shields.io/badge/Phaser%204-4.3.0-green) ![构建](https://img.shields.io/badge/Vite-7.x-purple) ![课程](https://img.shields.io/badge/P4A@UCAS-7%20Chapters%20%C2%B7%2011%20Weeks%20%C2%B7%20276%20Questions-gold) ![双语](https://img.shields.io/badge/i18n-ZH%20%2F%20EN-teal) ![许可证](https://img.shields.io/badge/License-MIT-blue)

🌐 **在线畅玩**：[https://linan7788626.github.io/pyquest/](https://linan7788626.github.io/pyquest/)  
🧪 **15 分钟课堂实测手册（可直接发给学生）**：[docs/playtest-guide.md](docs/playtest-guide.md)

## 🎮 快速开始

```bash
npm install
npm run dev        # 启动本地开发服务器 http://localhost:5173
npm run build      # 构建 dist/（~21 MiB < 64 MiB，首屏冷启动资源 < 8 MB，同时兼容 / 与 /pyquest/ 双挂载）
npm run preview    # 本地预览生产构建
```

> **🎓 课堂投影 / 按周直达 & 助教核验台**：在标题页点击 **`🎓 课堂按周直达 (Week 1–11)`** 或访问 `?week=7` 可直达当周授课关卡；助教/教师访问 **`?ta=1`**（或点击 **`📋 助教核验台`**），可批量校验学生提交的 **`P4A-XXXX-XXXX` 课程打卡码**、**`P4A-RUSH-XXXX` 车轮战速通码**与多份 `pyquest-save-v2.json` 存档，自动识别篡改并一键导出 UTF-8 BOM **UCAS 成绩单 CSV**。

## 🕹️ 操作说明（支持 `Esc` 交互改键、手柄即插即玩 & 触屏自动适配）

> **⌨️ 自定义键位 & 🔤 无障碍字号**：随时按 `Esc` 打开暂停菜单，点击任意动作键帽即可实时改键（冲突自动互换，保留 `Esc`/`Tab`/`Enter` 安全键，并可一键恢复默认），同时支持 **`小 / 标准 / 大` 三档 UI 与题库字号**切换。  
> **📱 iPad / 手机绘风触屏**：桌面端零干扰隐藏；在触屏设备轻触屏幕（或 URL 附带 `?touch=1`）自动浮现手绘装备图标虚拟摇杆与动作键群，弹窗开启时自动隐藏防误触。

| 默认按键 | 手柄 | 功能 |
| --- | --- | --- |
| `WASD` / `方向键` | 左摇杆 / 十字键 | 四向移动（南向长推可一跃而下单向悬崖台阶） |
| `J` / `空格` | `X` | 挥剑三连斩（反弹弹幕、劈碎草丛/陶罐/木桶）；**长按释放 360° 旋风斩**；**腾空挥剑发动飞羽跳劈** |
| `L` / `C` | `LB` / `LT` | **四向举盾格挡 & 弹幕盾反**（`260ms` 完美格挡获 4 秒星光赋能） |
| `Shift` / `K` | `B` | 短按闪避冲刺（`240ms` 无敌帧）；**长按发动飞马疾行冲刺**（冲碎木桶、跨过塌陷地板、撞击敌人） |
| `E` | `A` | **情境交互键**（对话 / 解读符文 / 开宝箱与钥匙门 / 进出建筑 / 贴近陶罐与木桶时直接举起与投掷） |
| `I` / `U` / `O` | `RT` / `RB` / `L3` | **地牢成长秘宝**（随迷宫「ITEM GET!」宝箱解锁）：`I` 星辰弓箭 / `U` 洛克鸟之羽跳跃 / `O` 疾风回旋镖 |
| `Q` / `R` | `Y` / `R3` | `Q` 释放 4 阶 Python 战技（受星途副职业赋能）；`R` 消耗 **`1–3 BP`** 发动 **八方旅人式增幅（Boost）** |
| `P` | — | 打开 **✨ 星途面板（Starpath）**（Lv. 1–20 成长、5 大天文 Python 副职业切换、自由 JP 技能树、4 槽跨职业被动） |
| `B` | `Select` | 打开 **Python 魔典**（咒语 / 错题本 / **🔭 11 周天文锦囊 + 🐍 Python & NumPy 自由演练台** / 📊 报告与 **📝 10 题模拟考**） |
| `N` / `Tab` | — | 切换全生态实时小地图 / 打开 **《织梦岛》级星海孤岛大地图**（含 7 生态、周次徽牌、完成度 `🌟 XX%` 与快速传送） |
| `M` / `Esc` | `Start` | 快速静音 / 暂停菜单（音量、性能档位、微缩景深 / 震屏 / 昼夜光照、改键、三档字号、存档导入导出与诊断反馈） |

## 🗺️ 7 章主线 · 11 周课程

第 1、2 章各有自己的地牢地图。第 3–7 章共用 [src/data/dungeons.js](src/data/dungeons.js) 中的 `32×26` 格布局：从入口前厅进入西翼、中央大厅和东翼，再经中央钥匙门进入首领殿。各章的首领、机关陷阱和场景美术有所不同。

| 章 | 对应周次 | 野外 + 地牢 | 章节首领 | 核心课程知识点 |
| --- | --- | --- | --- | --- |
| 第一章 | Week 1 | 诺瓦村庄（4 座室内） + 数据地牢 | **数据史莱姆王**（皇冠史莱姆王 · 召唤 + 震波） | 变量、运算符、字符串、print、列表、元组 |
| 第二章 | Week 2 | 函数之森 + 控制流洞窟 | **巨蟒毕森**（装甲断尾巨蟒 · 尾核暴击） | `def`/参数/`return`/作用域、字典、`if`/`while`/`for` |
| 第三章 | Week 3 | 科学计算高原 + 向量尖塔 | **语法骑士王**（深红骑士 · 召唤 + 冲锋） | `ndarray`、切片广播、向量化、Matplotlib、蒙特卡洛 |
| 第四章 | Week 4–5 | 星图雪岭 + FITS 熔炉神殿 | **黑曜熔炉巨像**（震地石像巨像 · 玄武岩熔炉） | FITS、Astropy 单位/坐标、`numba`、`multiprocessing`、性能加速 |
| 第五章 | Week 6–7 | 翡翠数值外庭 + 古苔频域迷宫 | **古苔瀑灵神卫**（翡翠根脉震波 + 孢子潮） | `quad`、`solve_ivp`、`curve_fit`、FFT、卷积、机器学习入门 |
| 第六章 | Week 8–9 | 深空晕环 + 暗物质后验核心 | **星穹引力幻龙**（引力井 + 三向星焰） | NFW 轮廓、N-body、误差传播、χ²、贝叶斯后验、MCMC、AIC |
| 第七章 | Week 10–11 | 三途星台 + 王立日食圣殿 | **日食幻影镜主**（分身验证幻镜主宰） | Vibe Coding 四步法、幻觉抓虫与回归验证、毕业科研全流程 |

> **旧版 11 章存档无损迁移**：已有 `v1.0`/`v1.1` 本地存档自动按周次无缝映射至 7 章进度，已答题记录、错题本、成就、披风与心之容器 100% 保留。

## ✨ v1.2.1 核心工艺与玩法亮点

- **HD 2.5D《织梦岛》微缩盒景与分室地牢镜锁**：
  - 户外采用多层 2.5D 台地悬崖、石阶、单向跳崖台、统一东南向高度投影、垂直正视《织梦岛》式城堡/民居/市集与无缝 512px 羽化王氏地貌；配单 Pass `FilterDioramaGrade` 深度驱动移轴景深、1.08× 前景树冠视差、WebGL 批处理点光与晴/昏/暮三态光照。
  - **多室地牢分室镜锁（`src/core/dungeonCamera.js`）**：第 3–7 章地牢与大师试炼殿在过门时以 `280ms` 缓动推镜切换房间，并用不透明暗幕遮蔽相邻房间。首领殿按主题铺设火山玄武岩、翡翠古苔、暗曜黑石或皇家大理石地面。
- **八方旅人式天文星途成长系统（`[P]`）**：
  - 答题、战斗与探索积累 EXP（Lv. 1–20 里程碑）与 JP；解锁并自由切换 **5 大天文 Python 副职业**（`Syntax Knight`、`Vector Ranger`、`Signal Sage`、`Bayesian Oracle`、`Vibe Architect`），披风色与战技特效即时联动；任意顺序解锁主动技、自由混搭 **4 槽跨职业被动技能**，并在战斗中蓄积 **`0–3 BP`** 按 `R` 触发高伤/多段/大范围增幅！
- **真·硬核极限挑战与终局内容**：
  - **★ 极限观星（Hardcore）**：双向 `2×` 伤害、4❤ 上限、禁用祝福符文与复苏瓶、答错立即重铸 BOSS 护盾、BOSS 半血二阶段狂暴额外震波与更短预警时间，通关结算专属速通勋章。
  - **🏛️ 大师试炼殿（Master Trial）**：标题页直达的终局 6 室皇家圣殿试炼，融合弓箭/回旋镖/飞羽/疾行靴全套机关与 W8–W11 高难综合题池，镇守 32 HP 巅峰日食镜主。
  - **⚔️ 7 连 BOSS 车轮战 & 助教核验排行榜**：通关可一键复制防篡改 **`P4A-RUSH-XXXX`** 速通校验码，粘贴至 `?ta=1` 助教台即自动校验并写入成绩单。
- **7 曲管弦芯片配乐 + 32 曲 Opus 拟音 & 六生态音景**：
  - `title`、`village`、`field`、`dungeon`、`boss`、`final_boss`、`victory` 7 首立体声 48 kHz Opus 循环曲目在首次交互后懒加载、平滑淡入淡出、弹窗与乐句自动压低（ducking）、BOSS 狂暴提速，并在 WebAudio 环境下零失败兜底。
- **校园网 `< 8 MB` 极速首屏与课堂零阻塞体验**：
  - 按章懒加载美术与音频、`sw.js` 离线预缓存、国内直连 npmmirror Pyodide 双镜像容错、自动硬件性能分档（`High / Balanced / Low`）、低帧率一键关景深轻提示、洗牌防蒙题与 139 题本机 `python3` 实跑校验。

## 🏗️ 项目结构

```text
src/
├── main.js                       # 入口 + 7 章/4 座室内/车轮战/大师试炼殿注册 + window.__PYQUEST__ 接缝
├── styles/main.css               # 独立抽离样式表（含三档字号变量与移动端触屏适配）
├── core/                         # 纯逻辑层（无 Phaser/DOM 依赖，可直接 Node 单元测试）
│   ├── state.js / save.js        # 全局状态、v2 存档、便携 JSON 导入导出与 11→7 章无损迁移
│   ├── growth.js / controls.js   # 八方星途成长（Lv/JP/副职业/被动/BP）与交互改键/字号偏好
│   ├── dungeonCamera.js          # 多室地牢分室镜锁、280ms 推镜与 4 边建筑暗幕纯算法
│   ├── combat.js / bossRush.js / masterTrial.js # 极限双倍伤、速通勋章、车轮战校验码与大师试炼
│   ├── mastery.js / taGrader.js  # 错题本、10 题模拟考、学习报告、助教批量核验（课程 + 车轮战）与 CSV 导出
│   └── skills.js / zeldaActions.js / dungeonPuzzles.js / gameFeel.js / pyodideRunner.js / ...
├── data/                         # 7 章配置（映射 11 周）、第 3–7 章共用地牢布局、276 道双语题、11 周 BOSS 实操题
├── assets/                       # ts.js / vfx.js / animSheets.js（按章懒加载）/ urls.js
├── display/                      # phaser4Fx.js（WebGL 移轴/点光/焦散/分室相机）、softVfx.js、dioramaVfx.js
├── textures/                     # ground.js / softTerrain.js / elevationTiers.js（2.5D 台地与王氏地貌）
├── audio/                        # bgm.js（7 曲 Opus 配乐）、foley.js（32 曲拟音与六生态循环）、sfx.js
├── entities/                     # Player / Slime（8 家族）/ 7 位独立零复用 BOSS
├── scenes/                       # BootScene / WorldScene / worldInput / worldProps / worldHazards / worldInteractions / MasterTrialScene / BossRushScene / CottageScene
└── ui/                           # HUD / StarpathPanel / DialogueBox / QuizOverlay / Spellbook / WorldMap / PauseMenu / BossBar / Minimap / TaConsole
```

## 🧪 测试与发布校验

- **自动检查**：[check.yml](.github/workflows/check.yml) 的 `logic` 作业在推送、拉取请求和手动触发时运行 `npm ci`、`npm test`、中英题库一致性检查和生产构建。
- **手动完整发布校验**：在 GitHub Actions 中手动运行 `PyQuest checks`，才会额外启动 `full-game` 作业。它在带 `pyquest-assets` 标签的自托管运行器上安装依赖和 Chromium，执行 `npm run check:release`（单元及冒烟测试 → Python 题目验证 → 构建 → 构建产物检查 → 端到端回归）。本地也可在备好 Python 科学计算环境和 Chromium 后运行该命令。

以下命令可按需单独运行；视觉不变量检查不在 `check:release` 内。

```bash
npm test                                 # 单元测试 + 7 章 14 图/276 题库冒烟测试
node scripts/check-visual-invariants.mjs # 视觉、碰撞体与 2.5D 台地基线不变量校验
node scripts/check-i18n-parity.mjs       # 276/276 中英双语齐备校验
node scripts/verify-quiz.mjs             # 本机 python3 实跑 139 道输出题 + 11 道 BOSS 实操题
npm run build                            # 生产构建 dist/
node scripts/check-build.mjs             # dist 体积 < 64 MiB + `/` 与 `/pyquest/` 双挂载零 404 校验
npm run test:e2e                         # Playwright 端到端回归测试
```

## 🚀 部署（GitHub Pages / 任意静态托管）

- **静态托管**：`npm run build` 产出的 `dist/` 约 **21 MiB**（首屏冷启动美术加载 `< 8 MB`），所有资源均按相对路径 `./` 解析，上传至根路径 `/` 或 `/pyquest/` 均零 404。
- **GitHub Pages**：推送到 `main` 或手动触发 [pages.yml](.github/workflows/pages.yml) 时，工作流独立运行 `npm ci`、`npm test`、中英题库一致性检查和生产构建，成功后部署 `dist/`。发布不依赖 `check.yml` 的手动完整校验。
