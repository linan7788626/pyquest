# PyQuest · Python 冒险记 ⚔️

一款**用塞尔达式动作冒险学习 Python 天文应用**的双语（中文 / English）网页 RPG。
关卡体系完整对齐 **P4A@UCAS（Python for Astronomy，64 学时 · 两部 11 章）**课程：从第 1 周 Python 变量一路冒险到第 8 周暗物质晕 NFW 轮廓、第 9 周天文统计与 MCMC、第 10 周 Vibe Coding 与验证，直达第 11 周科研项目毕业试炼。

画风采用 **Phaser 4 + Soft-Fantasy 软绘美术 + 2.5D 剖面盒景地牢**，包含四向多帧角色动画、6 类生态小怪、5 类机制各异的 BOSS、4 阶课程解锁战技、实时小地图、Python 魔典与错题重练、以及 11 章全覆盖的可选浏览器内实操 Python 编程模式（懒加载 Pyodide）。

![技术栈](https://img.shields.io/badge/Phaser%204-4.3.x-green) ![构建](https://img.shields.io/badge/Vite-7.x-purple) ![课程](https://img.shields.io/badge/P4A@UCAS-11%20Chapters%20%C2%B7%20276%20Questions-gold) ![双语](https://img.shields.io/badge/i18n-ZH%20%2F%20EN-teal) ![许可证](https://img.shields.io/badge/License-MIT-blue)

## 🎮 快速开始

```bash
npm install
npm run dev        # 启动本地开发服务器 http://localhost:5173
npm run build      # 构建 dist/（约 18.8 MiB，同时兼容根路径 / 与 /pyquest/ 子目录部署）
npm run preview    # 本地预览生产构建
```

> **🎓 课堂投影 / 按周直达 & 助教核验台**：在标题页点击底部的 **`🎓 课堂按周直达 (Week 1–11)`** 或打开 `?week=7` 可直达当周授课关卡；助教/教师直接访问 **`?ta=1`**（或点击标题页 **`📋 助教核验台`** / 魔典学习报告 **`🔎 助教核验`**），即可批量校验学生提交的 `P4A-XXXX-XXXX` 核验码与多份 `pyquest-save-v2.json` 存档，自动识别篡改并一键导出 UTF-8 BOM **UCAS 成绩单 CSV**。

## 🕹️ 操作说明（笔记本键盘优化）

| 按键 | 功能 |
| --- | --- |
| `WASD` / `方向键` | 四向移动（归一化斜向速度） |
| `J` / `空格` | 挥剑攻击（可劈碎草丛/木桶、激活星光水晶柱、**反弹敌方弹幕**，三连终结斩可震裂暗格裂墙） |
| `L` / `C` | **四向举盾格挡 & 弹幕盾反**（260ms 内举盾触发**完美格挡**获 4 秒星光赋能；格挡正面弹幕直接反弹） |
| `Shift` / `K` | 闪避冲刺（240ms 无敌帧 + 残影） |
| `Q` | Python 章节战技（Ch.2 `def 剑气波` → Ch.3 `ndarray 向量旋斩` → Ch.6 `scipy 星陨冲击` → Ch.9 `Bayes 洞察圣光`） |
| `E` | 交互（解读符文石 / 对话长老与村民 / 进出民居 / **裂墙安放奥术炸弹** / 开启封印门） |
| `F` | **举起 / 投掷木桶**（4 向高举木桶并抛物线砸出 3 点范围伤害、触发机关并掉落星芒红药水） |
| `B` | 打开 **Python 魔典**（已掌握咒语检索 / 错题无损重练 / 随机刷题 / 11 周学习报告与成就勋章） |
| `N` | 显示 / 隐藏右下角实时小地图 |
| `Tab` | 打开 / 关闭 11 章世界地图（查看 `S`/`A`/`B` 章节评级与快速传送） |
| `M` | 快速静音 / 恢复声音 |
| `Esc` | 暂停菜单（总音量/音乐/音效滑块、**✨ 微缩景深开关**、全键位表、**便携存档导出/导入**） |

## 🗺️ 十一章课程冒险（P4A@UCAS 两部 64 学时）

| 章 | 周次 | 野外 + 巢穴 | BOSS / 机制原型 | 核心知识点 |
| --- | --- | --- | --- | --- |
| 第一章 · 基础村 | Week 1 | 诺瓦村庄 + 数据地牢 | 数据史莱姆王（深红骑士 · 召唤） | 变量、运算符、字符串、print、列表、元组 |
| 第二章 · 函数之森 | Week 2 | 函数之森 + 控制流洞窟 | 巨蟒毕森（断尾巨蟒 · 突咬） | `def`/参数/`return`/作用域、字典、`if`/`while`/`for` |
| 第三章 · 科学计算高原 | Week 3 | 科学计算高原 + 混沌巢穴 | 混沌曲线魔君（深红骑士 · 召唤） | `ndarray`、索引切片、广播、向量化、Matplotlib、蒙特卡洛 |
| 第四章 · 天文包星图塔 | Week 4 | 星图塔平原 + FITS 神殿 | 单位术士（瞬移弹幕术士） | FITS、Astropy 单位/坐标、`healpy`、`emcee`、`sklearn` |
| 第五章 · 加速熔炉 | Week 5 | 加速熔炉 + 迟缓深渊 | 迟缓巨魔（震地巨像） | 向量化、numba `@jit`、多进程、MPI、KISS 法则 |
| 第六章 · 数值方法神殿 | Week 6 | 数值神殿外庭 + 优化迷宫 | 优化牛头怪（断尾巨蟒） | `quad`、`solve_ivp`、`curve_fit`、`brentq`、`interp1d` |
| 第七章 · 信号圣殿 | Week 7 | 信号圣殿平原 + 频域回廊 | 傅里叶魅影（正弦波弹幕术士） | `eig`、`cov`、FFT、卷积、机器学习工作流 |
| 第八章 · 深空晕环 | Week 8 | 深空晕环 + 暗物质核心 | NFW 幻龙（引力井震地巨像） | NFW 轮廓、M₂₀₀、N-body 模拟、密度积分拟合 |
| 第九章 · 统计圣所 | Week 9 | 统计圣所外庭 + 后验神殿 | 贝叶斯祭司（径向弹幕术士） | 泊松/高斯分布、误差传播、χ²、贝叶斯后验、MCMC、AIC |
| 第十章 · 灵思之塔 | Week 10 | 灵思之塔外廊 + 幻言迷宫 | 幻言魔像（分身验证魔像） | Vibe Coding 四步流程、幻觉识别、测试先行与回归验证 |
| 第十一章 · 毕业试炼 | Week 11 | 三途星台 + 毕业圣殿 | 三途守门人（终章震地巨像） | 拟合/模拟/机器学习与自选科研项目全流程 |

## ✨ 核心玩法与课堂特性

- **276 道双语题库 · 34 个同难度题池 · 106 个符文槽**：同池随机抽题且答对前锁定不变，78 道确定输出题 + 全部 11 道实操编程题参考解均由 `scripts/verify-quiz.mjs` 用真实 `python3` 自动校验。
- **全 11 章可选 BOSS 实操编程模式（⚡ Live Code + NumPy + Ch. 10 抓虫工作台）**：在 BOSS 破盾符文面板可自由切换 **「📝 选择题」** 与 **「⚡ 实操代码」**，Ch. 3/7/8/9 按需懒加载真实 **NumPy**，Ch. 10 独创 **Vibe Coding AI 幻觉抓虫工作台**（含 4 项实时红绿回归清单）；全部通过独立 Blob Web Worker 执行（5 秒超时保护、0 KB 打包增量、离线零扣血提示）。
- **学习闭环与课堂工具**：
  - 首次连续答对触发 `🔥 ×N` 连击徽章，每满 3 连击自动回复 `+1 ❤`；答错触发 1 秒读提示冷静期并自动记入错题本。
  - **Python 魔典（`B` 键）**：支持按章筛选与关键词搜索已学咒语、无损重练错题、一键发起 `⚡ 题库随机刷题`，以及包含 6 枚学术勋章、6 项动作探索悬赏与 **🎓 可核验 P4A@UCAS 结业证书 PNG（含 `P4A-XXXX-XXXX` 防篡改核验码及极限模式绯金认证绶带）** 的 **📊 学习报告**。
  - **S / A / B 章节评级 & 进度摘要**：结算页与世界地图展示章节评级，支持一键复制中/英文学习进度摘要用于课堂打卡。
  - **零后端助教核验与班级 CSV 评分台（`?ta=1`）**：支持粘贴多行中/英文 `P4A-XXXX-XXXX` 核验码（含 `★ HARDCORE` 认证与防篡改红标检测），支持多选或拖入学生 `pyquest-save-v2.json`（自动从 `学号_姓名.json` 提取身份，零改动运行状态），一键导出 Excel 友好（UTF-8 BOM + 防公式注入）的 **UCAS 成绩单 CSV**。
  - **跨机便携存档**：自动保存至 `localStorage`（`pyquest:save:v2`，兼容旧 `v1` 与旧 8 章 `v2` 存档），并在暂停菜单提供严格的 JSON 文件 **导出 / 导入**，方便在机房与宿舍电脑间迁移进度。
- **织梦岛微缩盒景氛围、100% 官方动画图集覆盖（四向举桶投掷与节拍地刺）、可进入民居与锻冶工坊、四向巡逻城镇 NPC、四向举盾/地牢推箱炸墙机关、Phaser 4 原生 WebGL 批处理点光与手绘 UI 框架、官方 P3/P5 软绘生态与 ★ 极限观星挑战**：
  - **100% 官方动画图集覆盖（35/35）：四向举桶投掷、星钥高举庆典、地牢节拍地刺与星芒红药水（Milestone 20）**：
    - **4 向力量手镯举桶与抛物线投掷（`F`）& 庆典高举**：导出最后 1 组官方 `animSheets`（`hero_lift_4dir.png`，达成 **35/35 = 100%** 全覆盖）及 `sf_floor_spikes`、`sf_item_potion`、`sf_quest_key`（合计仅 `+29.8 KB`）；靠近诺瓦村或全 11 章地牢木桶按 `F`（或无其他优先目标时按 `E`）高举过顶，再按 `F`/`J`/`空格` 沿抛物线砸向敌人/裂墙/水晶开关造成 **3 点范围伤害**；集齐章节碎片或开启隐藏宝箱时触发非阻塞黄金星钥/心之容器高举庆典。
    - **全 11 章地牢三段式节拍地刺 & 星芒红药水（`+2 ❤`）**：全 11 章巢穴侧翼增设错相三段式地刺（收回 → 金光预警 → 钢刺弹出，支持 `Shift`/`K` 无敌帧冲刺掠过）；投桶命中敌人掉落**星芒红药水**（标准模式 `+2 ❤`，极限模式 5 秒疾风赋能），`VillageShop` 柜台右角亦陈设可按 `E` 品尝的星芒红药水柜台；`public/anim/` 达 `134` 项（`4.45 MB`），`dist/` 仅 **`19.39 MiB < 20.00 MiB`**。
  - **P2.4 四向巡逻城镇 NPC 与铁匠锻冶工坊 / 旅店灶具室内（Milestone 19）**：
    - **4 向路径巡逻城镇 NPC（`TownGuard` & `Villager`）**：导出 `soft-fantasy-arpg-assets@ab0bfcd` 全部 11 项官方 P2.4 素材（合计 `+171.4 KB`），在诺瓦村新增 4 向巡逻的**石门卫兵罗万**与集市散步的**花篮村民小葵**（以及书屋内踱步的研习生阿星与锻坊内巡逻的**巡锻卫兵铁卫**）；靠近 NPC 时自动礼貌停步面向玩家并切回待机帧，按 `E` 触发双语对话与动作切换（完全不改动冻结的 `buildVillage` 网格/符文/传送门快照与 `monk_idle` 长老）。
    - **铁匠锻冶工坊（`VillageSmithy`）& 旅店灶具绿植升级（`VillageShop`）**：`VillageSmithy` 升级为认证暖砂岩地砖（`sf_tile_interior_stone`）锻冶工坊，陈设熊熊燃烧的铁箍石砌锻炉（`sf_forge_furnace` + 炽热 `PointLight`）、可按 `E` 为长剑淬火获得 **12 秒星光赋能** 的精锻星铁砧（`sf_forge_anvil`）、铭刻盾反秘诀的橡木兵刃盾架（`sf_weapon_rack`）与赤陶盆栽绿植；`VillageShop` 新增红砖铜锅浓汤炉（`sf_inn_stove`）与窗畔绿植，`public/anim/` 达 `130` 项（`4.42 MB`），`dist/` 仅 **`19.35 MiB < 20.00 MiB`**。
  - **四向举盾格挡/弹幕盾反、地牢推箱踩板与裂墙奥术炸弹机关、暂停景深开关与手绘工具图标（Milestone 18）**：
    - **4 向举盾格挡 & 弹幕盾反（`L` / `C`）**：从 `soft-fantasy-arpg-assets` 导出官方 `Hero_Shield_Four`（4 向护盾姿势）与 16 帧 4 向推箱条带 `hero_push_4dir.png`；按住 `L`/`C` 举起金纹星盾，正面弹幕自动**盾反**并解锁悬赏，260ms 内迎击触发**完美格挡**（0 伤 + 4 秒星光赋能），持续举盾提供 1.1s 冷却稳定格挡。
    - **全 11 章地牢推箱踩板 & 裂墙奥术炸弹暗格**：为全部 11 章巢穴（`Dungeon` / `Cave` / `C3L`–`C11L`）入口侧翼增设可选的铁铆木箱（`sf_crate_push`）+ 符文压力板（`sf_pressure_plate` → 青蓝发光 `sf_pressure_plate_pressed`）与裂墙暗格（`sf_wall_cracked` + 按 `E` 或三连终结斩安放 `sf_item_bomb` 触发 4 帧爆炸翻页 `sf_fx_bomb_explosion`），触发机关即获星光赋能与生命红心掉落（严守极限模式不掉落红心规则）。
    - **暂停菜单 `✨ 微缩景深` 实时开关 & 手绘工具栏图标**：在暂停菜单音频行同行新增 `✨ 微缩景深：开/关`（零弹窗高度增量，独立持久化 `pyquest:fx` 不改动 `save v2`），即时切换 Phaser 4 WebGL `FilterDioramaGrade` 与 `#diorama-lens`；HUD 魔典与暂停按钮换装官方手绘 `Button_Bag`（`sf_ui_btn_bag.png`）与 `Button_Settings`（`sf_ui_btn_settings.png`），`public/anim/` 达 `119` 项（`4.25 MB`），`dist/` 仅 **`19.17 MiB < 20.00 MiB`**。
  - **P2.3 可进入诺瓦村民居室内与 4 帧城镇 NPC（Milestone 17）**：
    - **2 座可进入的 2.5D 织梦岛风格室内小屋（`VillageShop` / `VillageSmithy`）**：在不改动任何冻结村庄网格基线与 `monk_idle` 长老契约的前提下，为诺瓦村蓝顶民居（**星象杂货与书屋**）与橙顶民居（**铁砧锻冶小屋**）铺设门口红边麻绳迎宾垫与 `[E]` 进门交互；室内采用 P2.3 认证蜂蜜橡木地板、奶白半木筋灰泥墙面、胡桃木圆角倒角剖面墙与 `0.92×` 居中室内微缩镜头，陈设壁炉暖火（附批处理 `PointLight` 暖光）、天文藏书柜、药水天平柜台、拼布木床与茶点圆桌，踩踏或按 `E` 门垫即可无缝回到对应门前。
    - **3 组 4 帧城镇 NPC（待机 + 对话切换）**：接入店主波利（`sf_npc_shopkeeper_4f`，分享魔典复习法并奉上星光花茶回血）、铁匠铁锤大叔（`sf_npc_blacksmith_4f`，传授三连斩/弹反/双晶共鸣技巧）与花篮村民小葵 / 研习生阿星（`sf_npc_villager_4f`），书架可翻阅 Python 切片 / Astropy / NumPy 笔记，铁匠小屋拼布床支持标准模式炉火小憩回满生命（极限模式严守不回血规则）；`public/anim/` 扩展至 `111` 项（`4.16 MB`），`dist/` 仅 **`19.07 MiB < 20.00 MiB`**。
  - **Phaser 4 批处理 WebGL `PointLight` 灯光系统与手绘盒景 UI 框架（Milestone 16）**：
    - **单 Draw Call 批处理 WebGL 点光源（`createDioramaPointLightRig`）**：适配 `soft-fantasy-arpg-assets@47c49c9` `sdk/fx-kit.js` 架构，通过独立 `Layer` 将全场景 `PointLight` 合并为单次 `BatchHandlerPointLight` WebGL 绘制调用，按 `128px` 世界比例校准 10 组自然摇曳预设（火把、灯柱、冰/熔炉水晶、传送门、荧光蘑菇、神龛、金/红/绿符文），内置相机视锥自动剔除与动态生命周期联动（符文破解/宝箱开启自动熄灯、水晶开关激活由蓝切金、石门/封印门解锁实时点亮），并新增 `phaser4CameraFx.setEnabled` 运行期开关与 Canvas/Node 无损回退。
    - **官方手绘盒景 HUD、鎏金 BOSS 血条与蓝宝石金框小地图**：导出 5 项轻量化手绘 UI 贴图（`sf_ui_panel_stone` 倒角紫石铭牌、`sf_ui_btn_slot` 铜金皮革工具按钮、`sf_ui_bar_track` 净化空槽鎏金铁矛 BOSS 血条外框、`sf_ui_minimap_frame` 四角蓝宝石金丝小地图框与 `sf_hud_heart_half` 半心补全，共 `47.3 KB`），完整保留原有 DOM 结构与双挂载零 404（`public/anim/` 共 `99` 项 `3.94 MB`，`dist/` 为 `18.83 MiB < 20.00 MiB`）。
  - **Phaser 4 原生 WebGL 视效、桌游相机与 P3/P5 区域生态升级（Milestone 15）**：
    - **单 Pass 自定义 WebGL 盒景着色彩（`FilterDioramaGrade`）与微缩移轴景深**：基于 Phaser `4.3.0` `BaseFilterShader` 在单次 GPU Pass 中融合高光泛光（Bloom）、微缩移轴上下边缘虚化（中央 75% 战斗区 100% 锐利）、暖日光高光 / 冷陶瓷阴影分色调色、顺滑圆形暗角，以及暂停/魔典/地图开启时零开销切换的毛玻璃景深模糊（`Blur`）与室外池塘原生 GLSL 水波焦散着色器（`PyQuestWaterCaustics`）；未解符文、未开宝箱与护盾/狂暴 BOSS 挂载防裁切 `Glow` 轮廓光晕（破盾/破解即释放零消耗）。
    - **桌面级探索相机（`camera-systems`）与角色双重日光投影（`game-visuals`）**：新增 `116×80` 防抖死区、帧率无关指数平滑（`1 - exp(-5.5 * dt)`）方向前瞻、BOSS/长老/石门兴趣点构图磁吸与非阻塞登场/开门微推镜头；为主角与地面怪物补齐与建筑一致的接触 AO + 斜向日光双层投影。
    - **官方 `soft-fantasy-arpg-assets` P3 + P5 资产全量接入**：新增野猪/哥布林/骷髅/深红骑士王 **四向南北动画表**、5 组 4 帧手绘战斗/交互 VFX 序列帧（剑弧斩击、炸弹烟爆、割草飞叶、踏水溅花、拾取星芒），以及 **深林苔原（Ch. 2/3）、高山蓝灰岩崖（Ch. 4/7）、金色海岸沙岸（Ch. 9/11）** 无缝认证地砖与空心树洞、荧光蘑菇、青苔石灯龛、矿洞木拱、晶石矿车、椰树、海岸浮木和皇家地毯（`public/anim/` 扩展至 `94` 项仅 `3.89 MB`，`dist/` 降至 `18.77 MiB < 20.00 MiB`）。
  - **全场景视觉和谐升级（Milestone 14）**：
    - **官方 P0.3 / P2.1 软绘资产全量入库与比例校准**：基于 `soft-fantasy-arpg-assets`（`P0.3` 扩展集 + `P2.1` 全新多帧角色表）与统一 `pixelScale` 校准重新导出全部 6 类小怪与深红骑士王（`10f` 迈步/举盾/蓄力/劈斩/跪地硬直），消除所有动作帧头身缩放跳变并移除临时生成源图（`public/anim/` 共 `75` 项仅 `4.42 MB`，构建总包反而缩减至 `18.97 MiB`）。
    - **室内/室外道具、符文与传送门 100% 风格统一**：全量以高精立面 `sf_crystal_cluster` 替换倾斜模糊宝石贴图；室内符文石升级为无丛林蕨叶的石灰岩柱座 `sf_rune_indoor`、室内石碑升级为卷轴石讲台 `sf_scholar_lectern`、室外符文升级为嵌金立石 `sf_rune_outdoor`；接入 P0.3 雕刻 BOSS 封印门（`sf_door_boss`）、锁门（`sf_door_locked`）、风化裂墙（`sf_wall_cracked`）与深渊石坑（`sf_dungeon_pit`），并以 `sf_stairs_down` / `portal_blue_gold` 与手绘野花替换残余低清传送门/蘑菇贴图。
    - **无缝 2.5D 地牢墙帽与暖调平衡光影**：重写 `buildUnifiedWallCapMask()` 消除水平隔墙 `128px` 内部竖缝并统一内外圆角倒角；抬升室内环境光并柔化各章地牢洗色，升级火把光晕为平滑径向光池、修复透明云影为程序化柔云 `fx_cloud_dapple`、补齐灯柱/水晶/石柱接触投影、修正诺瓦村湖畔木栈桥位置，并为 11 章世界地图增添羊皮纸等高线与罗盘水印。
  - **任天堂级 2D 视觉工艺全面升级（Milestone 13）**：
    - **1:1 物理石缘自动拼接与 2.5D 景深**：彻底告别 1/4 分辨率高斯羽化模糊边缘，启用全分辨率 1:1 物理路缘 9-slice 贴图与凹角野花/草簇点缀、清晰双层水沫池岸与木栈桥、高台崖壁，以及室内地牢 2.5D 前景墙帽与石拱门过梁遮挡（角色穿门时自然被石拱与南墙帽遮挡）。
    - **实时动态乘算光照与微交互生态**：新增独立 `DioramaLighting` 实时世界空间乘算光图（火把、灯柱、符文、传送门、水晶柱、主角光环与技能/挥剑瞬时闪光动态照亮昏暗地牢）、室外柔云树影与收紧的顶部微缩景深（`5.5%`）；新增 `WorldReactivity` 交互草丛（踩踏弯折、挥剑割草与敲树落叶、步态同步脚步尘/水纹）；全量以手绘精灵替换所有残余方块粒子、敌方血条、投石/星弹与陶瓷红心/碎片 HUD。
    - **全怪物与 BOSS 多帧动画齐备**：补齐蘑菇、哥布林、野猪、骷髅与深红骑士王全部 5 大家族的 4 帧行走/奔跑动画与完整攻击/受击帧序列，巨蟒 BOSS 升级为多帧游动蛇头 + 6 节相位起伏蛇身，Ch. 2–11 石碑旁新增 4 帧动态野外学者导师。
  - **2D 织梦岛高画质全彩重制（Milestone 12）**：从 `soft-fantasy-arpg-assets` (`v0.17.0-curated-diorama-pack`) 无损导出 **51 组 32 位全彩 RGBA 动画表与场景素材**（零 256 色量化色带），全量替换低像素箱子/木牌/石门/草人/火把；为诺瓦村庄与野外群落布置蓝顶/暖橙民居、村口石井、集市摊位、木栅栏、长椅与古迹，配备接触 AO + 斜向日光双重投影及树冠/屋顶遮挡淡出；地牢升级为 **2.5D 圆角倒角石墙 + 房间四周深色盒景环境光遮蔽（AO）+ 地面石格栅**；并接入 4 向主角呼吸待机、3 帧倒地、11 帧动画石像鬼 BOSS（蓄力/震地/受击）及 3 帧动态瀑布/水波。
  - **诺瓦村 60 秒新手演武场（可选实操引导）**：第 1 章出生点北侧设「演武草人」与「演武木牌」，零阻断引导学生亲手完成 **黄金三连斩（`J×3`）**、**幻影闪避（`Shift`/`K`）** 与 **打开 Python 魔典（`B`）** 三项实操热身，进度独立存至 `pyquest:dojo:v1`。
  - 户外移轴微缩镜头边缘、斜照金色阳光光束、翩飞彩蝶/花瓣、草丛/宝箱轻摇与头顶 `[E]` 交互气泡；室内火把/灯柱地面暖光晕、非阻塞宽银幕 BOSS 登场名牌与全 5 关差异化光效的 **⚔️ 5 连 BOSS 车轮战**。
  - 连续挥剑触发 **3 段塞尔达连斩**（第 3 击宽幅金色终结技 `+1` 伤害与强击退）、披风色系冲刺残影、弹性受击回弹、全 5 类 BOSS 二阶段星火狂暴与提速和声配乐 + 胜利号角。
  - **5 座秘境隐藏宝箱**：Ch. 2/6 奖励永久 **💖 心之容器（最大生命 +1）**，Ch. 4/8/10 解锁 **星海青 / 暗物质紫 / 星金勇者披风**（可在暂停菜单切换）；达成 6 项探索动作悬赏实时弹出金色浮窗。
  - **★ 极限观星模式（Hardcore）**：标题页一键开启 4 ❤ 起步、敌人/BOSS 提速 `+22%`、祝福符文封印的高难挑战，通关主线或极限车轮战分别获得独立极限纪录与证书 **★ 极限观星挑战认证**。

## 🏗️ 项目结构

```text
src/
├── main.js                       # 游戏入口 + 11 章场景注册 + window.__PYQUEST__ 测试接缝
├── core/                         # 纯逻辑层（无 Phaser 依赖，可直接 Node 单元测试）
│   ├── state.js / save.js        # 全局状态、v2 存档、便携 JSON 导出/导入与 v1 迁移
│   ├── mastery.js                # 错题本、连击奖励、S/A/B 评级、学习报告、成就勋章、随机刷题
│   ├── skills.js / classroom.js  # 4 阶 Python 战技 & 课堂 ?week=N 快捷直达
│   ├── combat.js                 # 3 连斩判定、披风残影色与 ★ 极限观星模式规则表
│   ├── treasures.js / bounties.js# 隐藏宝箱（心之容器/披风色系）& 6 项探索动作悬赏
│   ├── bossRush.js / certificate.js # 5 连 BOSS 车轮战计时评级 & 可核验结业证书 PNG
│   ├── taGrader.js / trainingDojo.js # 助教批量核验与 CSV 导出（?ta=1）& 诺瓦村新手演武场
│   ├── pyodideRunner.js          # 懒加载 Pyodide + NumPy Web Worker（5s 超时 + 离线回退）
│   ├── i18n.js / phase.js / quiz.js / trail.js
├── data/                         # 关卡与题库权威数据
│   ├── chapters.js / chapters-en.js
│   ├── maps.js / cottageInteriors.js # 手工地图（W1-2）、可进入诺瓦村民居室内与 biome 驱动生成器（W3-11）
│   ├── quizBank.js / quizBank-en.js  # 276 题双语题库 · 34 池 · 106 槽
│   └── bossCodingChallenges.js   # 11 章 BOSS 实操编程题与隐藏断言
├── assets/                       # 运行时资源清单（全部经 urls.js 相对基座解析）
│   ├── ts.js / vfx.js / animSheets.js / urls.js
├── display/                      # Phaser 4 WebGL 后处理/批处理点光/焦散/相机（phaser4Fx）、软绘/翻页 VFX、实时动态乘算光图与交互生态草丛
├── textures/                     # 1:1 物理路缘自动拼接、P5 区域生态地貌、2.5D 剖面地牢与蜂蜜橡木民居室内
├── audio/                        # Soft-Fantasy 拟音 SFX + 零字节程序化 BGM
├── entities/                     # Player / Slime（6 家族，四向南北/东西）/ BossSlime / BossSnake / BossCaster / BossTitan / BossMirror
├── scenes/                       # BootScene / WorldScene / ChapterScene / CottageScene / BossRushScene
└── ui/                           # HUD / DialogueBox / QuizOverlay / Spellbook / WorldMap / PauseMenu / BossBar / RuneCompass / AreaBanner / Minimap / BossIntro / TaConsole / confirmModal
public/
├── nli-preview/                  # 已入库的软绘静态与地形运行时贴图
├── vfx/                          # 26 项软绘战斗/环境 VFX 与认证地砖贴图（含 P5 森林苔原与皇家地毯）
└── anim/                         # 111 组官方 P0.3/P2.1/P2.3/P3/P5 角色/城镇 NPC/室内家具/四向怪物/BOSS/翻页 VFX/手绘 UI/地形与区域地标素材（4.16 MB）
```

## 🧪 测试与发布校验

```bash
npm test                               # 115 项单元测试 + 11 章地图/276 题库冒烟测试
node scripts/check-i18n-parity.mjs     # 276/276 中英双语齐备校验
node scripts/verify-quiz.mjs           # 本机 python3 实跑 78 道确定输出题 + 11 道 BOSS 实操题
npm run build                          # 生产构建 dist/
node scripts/check-build.mjs           # dist 体积 <20 MB + `/` 与 `/pyquest/` 双挂载零 404 校验
npm run test:e2e                       # 15 项回归 + 全部 11 章 Playwright 端到端测试
npm run check:release                  # 一键运行完整发布门禁
```

## 🚀 部署（GitHub Pages / 任意静态托管）

- **静态托管**：`npm run build` 产出的 `dist/` 约 **18.8 MiB**（`< 20 MB` 门禁），所有资源 URL 均经 `src/assets/urls.js` 按相对路径 `./` 解析，直接上传至根路径 `/` 或子路径 `/pyquest/` 均零 404。
- **GitHub Pages**：已内置 `.github/workflows/pages.yml`。在 GitHub 仓库 `Settings → Pages → Build and deployment → Source` 选择 **GitHub Actions**，每次推送到 `main` 即可自动构建并发布。

## 🎨 素材来源与许可证

- **项目代码**：[MIT License](LICENSE)。
- **运行时素材**：`public/nli-preview/`、`public/vfx/`、`public/anim/` 均已随仓库入库，`npm run dev / build / test / test:e2e` 完全不依赖外部素材仓；仅重新导出原始素材时需要外部只读仓 `soft-fantasy-arpg-assets`（环境变量 `PYQUEST_ASSET_ROOT`）。
