# 项目变更记录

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
