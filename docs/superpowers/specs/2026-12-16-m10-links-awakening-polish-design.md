# Milestone 10 Design — Link's Awakening Diorama Polish, Combat Spectacle & Hardcore Mode

**Date:** 2026-12-16  
**Branch:** `main` (2D Phaser 3 + Soft-Fantasy)  
**Status:** Approved

---

## 1. Intent & Why

PyQuest is functionally complete through Milestone 9 (11 P4A@UCAS chapters, 276 bilingual questions, NumPy Pyodide Live Code + Ch. 10 Vibe-Coding workbench, Verifiable Certificate PNG, Secret Chests/Cloaks, Bounties, and 5-Stage Boss Rush). Now the goal is a focused **"last 10% Nintendo polish"** release that elevates PyQuest from a complete course RPG to something **unmistakably charming, tactile, and memorable**—inspired by *The Legend of Zelda: Link's Awakening* on Nintendo Switch.

Priority order set by the project owner:
1. **Audio/Visual Atmosphere & Visual Effects** — miniature sunlit/torchlit diorama feel, handcrafted lighting, lively foliage/particles, richer music.
2. **Moment-to-Moment Combat & Boss Spectacle** — rhythmic sword feel, juicy hit feedback, dramatic boss entrances, distinct Boss Rush stage moods.
3. **Hardcore Challenge for Strong Players** — opt-in challenge mode across campaign and Boss Rush, rewarded with a verifiable **★ HARDCORE** seal on the Completion Certificate PNG and Boss Rush record.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Give outdoor scenes a warm, sunlit miniature-diorama feel (subtle top/bottom tilt-shift lens rim, drifting diagonal golden sunbeams, floating butterflies/petals/fireflies, shimmering water sparkles, gently breathing foliage/chests).
- Give indoor dungeons & lairs cozy handcrafted lighting (flickering radial floor light pools under every torch and lantern, distinct per-stage atmosphere in all 5 Boss Rush stages).
- Upgrade melee combat from single identical swings into a snappy **3-hit Zelda sword combo** with rising audio pitch, cloak-matched dash trails, white hit-flash + scale-safe toy squash-and-stretch recoil, low-HP crimson tension pulse, and floating world-space `[E]` prompt bubbles.
- Add non-blocking **Zelda Boss Intro Title Cards** (1.5s cinema bars + bilingual epithet) on boss reveal, continuous Phase-2 Enrage aura sparks, richer harmonic WebAudio BGM with Phase-2 tempo boost + Victory Fanfare, and a starry `BootScene` loading bar.
- Add an opt-in **★ Hardcore Astronomer Mode (`★ 极限观星`)** across Title Screen & Boss Rush that stamps a tamper-evident **★ HARDCORE** seal on the P4A@UCAS Certificate PNG and Boss Rush Best Record.

### Non-Goals
- Rewriting terrain rendering into WebGL GLSL shaders or replacing the frozen NLI/Soft-Fantasy asset set.
- Changing any quiz content, rune coordinates, boss HP totals, or chapter progression rules in standard mode.
- Adding new binary PNG/audio downloads (0 KB asset bloat; all new VFX, lighting, audio, and UI are procedural/CSS/existing textures).

### Anti-Goals (Failure Conditions)
- **Blurry gameplay center or HUD:** Tilt-shift defocus must never blur the playable middle 82%, world-space damage numbers, or any DOM HUD/modal/title/victory screen.
- **FPS drop on student laptops:** Must stay smooth (~60 FPS) on integrated-GPU laptops and headless CI without WebGL pipeline instability.
- **E2E or Save v2 regressions:** Standard mode (`hardcore: false`) must keep 100% identical initial HP (6), speeds, heal runes, boss HP (`10` / `12`), frozen-clock hit geometry probes, `pinBoss()` determinism, and backward-compatible Save `v: 2` + Certificate check codes.
- **Stalling or click-blocking overlays:** `#boot-loader` and `#boss-intro` must never intercept pointer clicks or freeze physics/keyboard input.

---

## 3. Frozen Constraints

- `dist/` bundle stays `< 20 MB` (currently `15.18 MB`), `/` and `/pyquest/` zero 404s.
- Save version remains `v: 2` (`v: 3` rejected); `hardcore` is an optional boolean defaulting to `false`.
- Pure logic modules under `src/core/` must not import `phaser` at top level so `node --test` runs cleanly in Node.
- Village Elder stays `monk_idle`; Village `cliffOverlay` stays above player; all 15 regression checks, visual invariants, hit-geometry checks, i18n parity, quiz verification, and E2E suites must pass.
- External `soft-fantasy-arpg-assets` repo is strictly read-only.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Layered Diorama VFX + Masked CSS Tilt-Shift + Full Hardcore Toggle** | Masked top/bottom CSS tilt-shift rim mounted between `#game` and `#ui`, Phaser additive sunbeams & torch floor pools, 3-hit combo & squash-stretch, harmonic WebAudio BGM, Boss Intro cards, and campaign + Boss Rush Hardcore toggle with Certificate seal. | 0 KB new downloads, guaranteed 60 FPS on integrated GPUs & headless CI, razor-sharp center/UI, full Hardcore prestige loop across campaign & Boss Rush. | **Selected** |
| **B. Custom Phaser WebGL Post-FX GLSL Shader** | GPU fragment shader for Kawase bloom, depth-of-field blur, and color grading. | Slightly creamier optical bloom, but risks 30 FPS on integrated laptops at 1920×1280, inconsistent under Canvas/SwiftShader CI, and blurs world-space Phaser text unless split to a second camera. | Rejected |
| **C. Approach A Visuals/Combat + Boss-Rush-Only "Eclipse" Challenge** | Same visuals/audio/combat as A, but limits Hardcore strictly to a Boss Rush preset (no campaign Hardcore mode). | Simpler campaign surface, but denies strong students a Hardcore campaign seal on their course Completion Certificate. | Rejected |

---

## 5. Detailed Design (Approach A)

### Pillar 1 — Link's Awakening Miniature Diorama Atmosphere & VFX (`src/display/dioramaVfx.js`, `src/scenes/WorldScene.js`, `src/textures/pixelArt.js`, `index.html`)

1. **Tilt-Shift Miniature Lens & Mood Frame (`index.html` + `WorldScene.js`):**
   - Mount `#diorama-lens` directly inside `#stage` **between `#game` and `#ui`** (`position: absolute; inset: 0; z-index: 2; pointer-events: none;`), strictly beneath `#ui` (`z-index: 10`). Because `#stage` matches the exact Phaser canvas bounds in both landscape and `.portrait` letterbox modes, this guarantees zero defocus on `#hud-top`, `#hint`, `#dialogue`, `#title`, `#victory`, or any modal, and aligns automatically with the canvas in portrait mode.
   - Uses two ultra-subtle `backdrop-filter: blur(2.2px)` edge bands masked cleanly to the top 9% and bottom 9% via CSS `mask-image: linear-gradient(...)`, keeping the central 82% action zone 100% tack-sharp.
   - Mood classes applied on `WorldScene.create()` and cleared on `'shutdown'`:
     - `.mood-outdoor`: warm golden-hour sunlit top rim glow + soft airy edge vignette.
     - `.mood-indoor`: cozy deep-violet/amber torchlit diorama vignette.
     - `.low-hp`: toggled via a dedicated `pyquest:hud` listener (registered in `create()` and cleanly removed on `'shutdown'` to honor the 20-restart singleton invariant) whenever `G.hearts <= 1`, rendering a gentle rhythmic crimson inner edge pulse (`@keyframes lowHpPulse`).
   - Respects `@media (prefers-reduced-motion: reduce)` by disabling pulse animations.

2. **Procedural Soft Light & Sunbeam Textures (`src/textures/pixelArt.js`):**
   - Generate two tiny runtime canvas textures in **both** browser (`!smokeStub`) and headless `smokeStub` paths (0 KB bundle impact; no `outline()` / `getImageData()` calls so `scripts/smoke.mjs` `ctxStub` stays green):
     - `fx_light_pool` (64×64 warm radial golden-white falloff gradient) — grounded flickering floor light pools beneath every dungeon torch & lantern.
     - `fx_sunbeam` (96×256 soft diagonal white-gold light shaft) — angled drifting golden-hour sunlight shafts in outdoor scenes.

3. **Lively Miniature World Effects (`src/display/dioramaVfx.js` + `WorldScene.js`):**
   - **Outdoor Sunbeams & Drifting Life:** Outdoor scenes spawn 3 slow-drifting diagonal `fx_sunbeam` light shafts (`BlendModes.ADD`, `alpha: 0.08–0.14`, `fixedFxDepth`) plus enhanced ambient life: fluttering miniature pastel butterflies/fireflies & drifting golden petals alongside shimmering water sparkles.
   - **Indoor Cozy Torchlight & Lantern Pools:** Every `torch` and `lantern` prop gets a grounded warm `fx_light_pool` on the floor (`depth: -4`, `BlendModes.ADD`, `alpha: 0.24–0.34`, gently flickering in sync with the flame).
   - **Toy-Box Breathing Props:** Bushes, mushrooms, and unopened treasure chests receive a subtle phase-staggered scale micro-sway targeting `sprite.scaleY * 1.035` (preserving each sprite's display-size base scale, never calling `refreshBody()`, and stopped/restored cleanly in `openChest()`).
   - **World-Space Floating `[E]` Prompt Bubble:** A miniature parchment Phaser badge (`worldPrompt`, `fixedFxDepth`) pops gently above the nearest interactive rune, unopened chest, gate, doorlink, or NPC within interact radius. Hidden immediately on `scene.events.on('pause', ...)` as well as inside `updateInteractHint()` when no target is in range, and destroyed on `'shutdown'`.

---

### Pillar 2 — Snappy Combat Feel & Boss Spectacle (`src/core/combat.js`, `src/entities/Player.js`, `src/entities/Slime.js`, all 5 Boss classes, `src/ui/BossIntro.js`, `src/scenes/ChapterScene.js`, `src/scenes/BossRushScene.js`)

1. **Pure Combat Combo & Hardcore Modifiers (`src/core/combat.js`):**
   - Pure module (zero Phaser dependency, unit-tested in Node):
     - `nextComboStep(lastStep, lastAttackAt, now, windowMs = 680)`:
       - **Frozen-clock guard:** requires `now > lastAttackAt` (`delta > 0`) to advance; if `now <= lastAttackAt` or `now - lastAttackAt > windowMs`, returns `1`. (Preserves `scripts/check-nli-v02-hit-geometry.mjs`'s frozen-clock binary-search probes deterministically at Step 1!)
       - Cycles `1 → 2 → 3 → 1` during rapid consecutive swings (`340ms–680ms`).
     - `COMBO_SPECS`:
       | Step | Name | `dmgBonus` | `reachMult` | `knockMult` | `pitchMult` | Visual |
       | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
       | `1` | Right Slash | `0` | `1.00` | `1.00` | `1.00` | Standard gold arc |
       | `2` | Reverse Backhand | `0` | `1.05` | `1.05` | `1.12` | Flipped backhand sweep |
       | `3` | **Golden Finisher** | `+1` | `1.32` | `1.45` | `1.26` | Oversized radiant arc + crit star burst |
     - `hardcoreModifiers(hardcore)`:
       - Standard (`false`): `{ maxHeartsBase: 6, enemySpeedMult: 1.0, bossEnrageRatio: 0.5, healRunesSealed: false, rushStageHeal: 2 }`.
       - Hardcore (`true`): `{ maxHeartsBase: 4, enemySpeedMult: 1.22, bossEnrageRatio: 0.6, healRunesSealed: true, rushStageHeal: 1 }`.

2. **Cloak-Matched Dash Trails & Attack Juice (`Player.js`, `softVfx.js`, `WorldScene.js`):**
   - Map cloak id to numeric hex tints for `_spawnDashGhost()` (`classic: 0x7ad8ff`, `azure: 0x4db8ff`, `cosmic: 0xb678ff`, `gilded: 0xffd966`).
   - `spawnSwordSlash()` accepts `{ step, tint }` so Step 2 reverses the sweep direction and Step 3 launches a `1.32×` radiant finisher arc + extra hit sparks.
   - Visual attack squash-and-stretch on `Player` anchored to constant `SCALE` (`2`), cancelling any prior squash tween and guarded with `scene.tweens?.add(...)` (and optional-chaining `scene.events?.once` for headless visual-invariant stubs).
   - `WorldScene.applyAttack(rect, dmg, hitSet, { knockMult = 1 } = {})` forwards `knockMult` through all 5 Boss `hurt(dmg, fromX, fromY, opts)` overrides into `Slime.hurt(...)`.

3. **Scale-Safe Enemy Toy Recoil, Pop Defeat, Boss Enrage Sparks & Speed Scaling (`Slime.js` + all 5 Boss classes):**
   - Assign explicit `this.baseScale` in `Slime`, `BossSlime`, `BossSnake`, `BossCaster`, `BossTitan`, and `BossMirror` (preserving each boss's exact native scale).
   - `Slime.hurt()` triggers a 140ms scale-safe squash-and-stretch (`baseScale * 1.18, baseScale * 0.82` → `baseScale`, gated against per-frame `setScale` resets in `Slime.update()`).
   - `Slime.die()` (regular minions only — bosses already fire `spawnBossExplosion` and pause on `onBossDefeated()`) immediately sets `this.dead = true`, disables physics body (`body.enable = false`), runs a playful 65ms pop burst (`scale * 1.24`) + confetti star burst + smoke puff, and destroys cleanly if still active.
   - `BossSnake.hurt()` computes tail segments lost via `Math.floor(prevHp / 2) - Math.floor(this.hp / 2)` so a Step-3 2-damage hit (`11 → 9`) never skips a tail drop while keeping single-hit E2E assertions (`12 → 11 → 10`) identical.
   - **Hardcore speed & enrage parity across ALL 6 entity classes:**
     - Apply `hardcoreModifiers(G.hardcore).enemySpeedMult` consistently in `Slime`, `BossSlime`, `BossSnake` (including lunge dash), `BossCaster` (orbital/retreat speeds), `BossTitan`, and `BossMirror`.
     - Unify `BossCaster` and `BossTitan` Phase-2 checks from hardcoded `this.hp <= 5` to `this.enraged`, and check `this.hp <= Math.ceil(this.maxHp * bossEnrageRatio)` in `Slime.checkPhaseTwoEnrage()` (so `10 * 0.5 = 5` standard, `10 * 0.6 = 6` Hardcore; `12 * 0.5 = 6` standard, `12 * 0.6 = 8` Hardcore).
   - **Continuous Phase-2 Enrage Sparks:** Inside `checkPhaseTwoEnrage()`, start a `scene.time.addEvent({ delay: 260, loop: true })` (stopped on `die()` and `shutdown`) emitting crackling fiery/starlight aura particles around the enraged Boss — works identically across all 5 Boss classes without requiring `super.update()`. Also calls `bgm.setIntensity('enraged')`!

4. **Non-Blocking Zelda Boss Intro Title Card (`src/ui/BossIntro.js` + `index.html`):**
   - Shown on entering a `LairScene` with an active Boss and at the start of every `BossRushScene` stage.
   - Renders thin top/bottom cinema bars (`32px`) + centered golden calligraphy nameplate with bilingual boss title and custom epithet (stored cleanly inside `BossIntro.js` so `check-i18n-parity.mjs` stays clean).
   - Strictly `pointer-events: none`, auto-fades out after `1.5s`, **never pauses physics or blocks input**. When `BossIntro` fires, `AreaBanner` is suppressed on that entry (and redundant Boss Rush entry `floatText` is omitted) so banners never stack.

5. **5 Distinct Boss Rush Stage Arena Moods (`src/core/bossRush.js` + `src/scenes/BossRushScene.js`):**
   - Each stage in `BOSS_RUSH_STAGES` defines `{ moodTint, particleTint, epithetZh, epithetEn }` (Crimson Ember → Emerald Cavern → Spectral Violet → Cosmic Indigo → Royal Gold).
   - Rendered via a low-alpha tinted Phaser `Rectangle` (`depth: -5`, standard `NORMAL` blend for consistent WebGL & Canvas/SwiftShader output) that tweens smoothly between stages, paired with matching stage-tinted ambient sparks.
   - Explicitly resets `bgm.setIntensity('normal')` between stages so Phase-2 tempo never leaks into the next stage!

---

### Pillar 3 — Cozy Toy-Box Audio & Starry Boot Loading Bar (`src/audio/bgm.js`, `src/audio/sfx.js`, `src/scenes/BootScene.js`, `index.html`)

1. **Richer Link's Awakening Procedural BGM (`src/audio/bgm.js`):**
   - Layer warm low-pass harmonic chord pads (`chords` dyads) and light celesta/harp grace plucks onto `title`, `field`, `lair`, and `boss`.
   - Add `bgm.setIntensity('normal' | 'enraged')`: speeds up `boss` step cadence (`185ms → 152ms`) with brighter filter cutoff on Phase-2 Enrage; resets cleanly on `setTrack()` and `stop()`.
   - Add `bgm.playVictoryFanfare()`: rising 6-note brass-chime triumph arpeggio on boss defeat, delaying the return to the `'title'` BGM loop by ~1.1s so the fanfare rings cleanly without colliding with `title` celesta notes.

2. **Combo & Footstep Audio Polish (`src/audio/sfx.js`):**
   - `sfx.swing(step = 1)` scales filter & pitch across combo steps 1 → 2 → 3 and layers a bright golden chime accent on Step 3.
   - `sfx.step(indoor = false)` plays a whisper-soft (`vol: 0.035`) muffled grass/stone footstep tick throttled to every 260ms while walking.

3. **Starry Boot Loading Bar (`BootScene.js` + `index.html`):**
   - Lightweight `#boot-loader` bar rendered on the starry backdrop during `BootScene.preload()`, driven by Phaser's `this.load.on('progress', ...)`.
   - **Click-safety invariant:** `#boot-loader` has `pointer-events: none` permanently and hides synchronously on `BootScene.create()` (including on the asset-load error path) so immediate clicks on `#btn-start` are never intercepted.

---

### Pillar 4 — ★ Hardcore Astronomer Mode (`src/core/state.js`, `src/core/save.js`, `src/core/bossRush.js`, `src/core/certificate.js`, `src/core/seam.js`, `src/ui/modal.js`, `src/ui/HUD.js`, `src/scenes/BootScene.js`, `src/scenes/WorldScene.js`, `src/scenes/BossRushScene.js`)

1. **Rules (`hardcore: true`):**
   - **Campaign:** Starts at `4 / 4 ❤` (Heart Containers in Ch. 2 & Ch. 6 still grant `+1 maxHearts` up to `6`), enemies/bosses move `1.22×` faster, Boss Phase-2 Enrage activates at `60% HP`, and **Heal Runes are sealed** (interacting displays `"★ 极限观星模式：祝福符文已封印 / ★ Hardcore Mode: Heal runes are sealed"` without opening the heal quiz).
   - **Boss Rush:** Starts at `4 / 4 ❤`, bosses move `1.22×` faster & enrage at `60% HP`, and between-stage recovery is `+1 ❤` (instead of `+2 ❤`).
   - **Classroom Week Jump (`W1–W11`) — Builder Call:** Always launches in Standard mode (`hardcore: false`) so skipping ahead to Week 11 for classroom demos cannot grant a `★ HARDCORE` Campaign Completion Certificate; strong players wanting an immediate Hardcore test can jump into **Hardcore Boss Rush** in 1 click! *(Easy to flip if you prefer Week Jump to inherit the toggle.)*

2. **Entry UI & HUD (`index.html`, `src/ui/modal.js`, `src/ui/HUD.js`, `src/scenes/BootScene.js`):**
   - Compact pill toggle on Title Screen beside `⚔️ 5 连 BOSS 车轮战`: **`★ 极限观星：关 / 开`** (`★ Hardcore: OFF / ON`), kept in local Title UI state (never mutating `G.hardcore` before New Adventure / Boss Rush starts so "Continue Adventure" preserves the saved run's mode!).
   - Updates `#btn-boss-rush` label live on both Hardcore toggle and `pyquest:lang` switch to show either Normal or Hardcore personal best.
   - Displays a crisp crimson-gold `#hardcore-badge` (`★ 极限 / ★ HARDCORE`) in the top HUD badges row whenever `G.hardcore` is active.

3. **Persistence, Boss Rush Snapshot/Retry & Verifiable Certificate Seal:**
   - **Save `v: 2` (`src/core/save.js`):** Optional additive `hardcore: boolean` validated strictly in `validateSaveData()` (non-boolean rejected; omitted defaults to `false`; omitted `maxHearts` defaults to `d.hardcore ? 4 : 6`). Add `{ hardcore = false }` parameter to `resetState()` and `beginNewGame()`, and expose `hardcore: !!G.hardcore` in `seam.js:state()`.
   - **Boss Rush (`src/core/bossRush.js` + `src/scenes/BossRushScene.js`):**
     - `BossRushScene.init(data)` accepts `{ returnScene, returnSpawn, hardcore }` and passes `hardcore: this.rushHardcore` into `this.scene.restart(...)` so Retry preserves Hardcore cleanly!
     - `BossRushScene.create()` snapshots `G.hardcore` alongside `current/hearts/maxHearts/progress` and sets `G.maxHearts = this.rushHardcore ? 4 : Math.max(G.maxHearts || 6, 6); G.hearts = G.maxHearts; G.hardcore = this.rushHardcore;`, restoring all snapshot fields on `'shutdown'`.
     - `pyquest:bossrush` stores nullable normal fields (`bestMs`, `bestRank`, `clears`) and nullable hardcore fields (`hardcoreBestMs`, `hardcoreBestRank`, `hardcoreClears`) independently so clearing Hardcore first is never dropped by `loadBossRushBest()`, and `saveBossRushRecord({ elapsedMs, rank, hardcore })` updates only the matching track!
   - **Verifiable Certificate PNG (`src/core/certificate.js`):**
     - When `G.hardcore` is `false` (default): canonical hash string stays **100% identical** (`P4A@UCAS-v1|...`), preserving backward compatibility with existing verification codes and tests.
     - When `G.hardcore` is `true`: appends `|HARDCORE` to the canonical hash string, adds `[★ HARDCORE]` to `checkInLine`, and stamps a crimson-gold **`★ 极限观星认证 / HARDCORE`** ribbon seal cleanly in the bottom-center open band (`x: 560..950, y: 636..696`) clear of both the verification code (`x: 78`) and the bottom-right wax seal (`cx: 1050`).

---

## 6. Testing & Verification Plan

- **Unit Tests (`tests/m10-polish.test.mjs`, `tests/save.test.mjs`, `tests/certificate.test.mjs`, `tests/zelda-gameplay.test.mjs`):**
  - `nextComboStep` progression (`1 → 2 → 3 → 1`), timeout reset (`> 680ms`), and frozen-clock guard (`now <= lastAttackAt → 1`).
  - `hardcoreModifiers(false)` vs `hardcoreModifiers(true)`.
  - Save `v: 2` persistence of `hardcore: true`, rejection of non-boolean `hardcore`, and legacy v2 backward compatibility.
  - Boss Rush Normal vs Hardcore-first record persistence & independent best times inside `pyquest:bossrush`.
  - Certificate checksum invariance for `hardcore: false` vs distinct tamper-evident checksum for `hardcore: true`.
  - `bgm.setIntensity`, `bgm.playVictoryFanfare`, `sfx.swing(step)`, and `sfx.step()` headless Node safety.
- **Automated Regression & Live Browser Showcase:**
  - `npm test`, `node scripts/check-i18n-parity.mjs`, `node scripts/verify-quiz.mjs`, `npm run build && node scripts/check-build.mjs` (`dist/ < 20 MB`, `/` & `/pyquest/` 0 404s).
  - Extended `/Users/uranus/.gemini/antigravity-cli/brain/b71e7b95-a291-4675-8ab9-915620f56a88/scratch/verify-showcase.mjs` verifying `#diorama-lens` outdoor/indoor mood classes, `#boot-loader` hidden & click-safe, 3-hit sword combo, `#boss-intro` title card, Hardcore toggle + 4-heart Boss Rush launch + Retry preserving Hardcore, and visual inspection of fresh screenshots!
  - Full regression suite (`node scripts/test-game.mjs --regression-only`), `scripts/e2e-lang-toggle.mjs`, and Chapter E2E (`e2e.mjs`, `e2e-ch2.mjs`, `e2e-ch10.mjs`).

---

## 7. Left to the Builder

- Fine-tuning exact CSS blur/alpha values for `#diorama-lens`, sunbeam opacity/angles, and torch pool flicker speeds against live Playwright screenshots until the Link's Awakening miniature warmth feels just right.
- Exact harmonic chord voicings in `src/audio/bgm.js` so the marimba/harp layers stay gentle and classroom-friendly.
- Exact Title Screen row spacing so the Hardcore pill sits cleanly beside the Boss Rush pill on both 1024×768 landscape and portrait layouts.
