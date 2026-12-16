# Milestone 10 — Link's Awakening Diorama Polish, Combat Spectacle & Hardcore Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a cohesive *Link's Awakening (Switch)*–inspired visual/audio polish pass, 3-hit rhythmic sword combo & dramatic boss spectacle, and full Hardcore Astronomer Mode across PyQuest's 2D Phaser 3 campaign and 5-stage Boss Rush.

**Architecture:** All new gameplay/math logic lives in zero-Phaser pure modules (`src/core/combat.js` plus additive extensions to `save.js`, `bossRush.js`, `certificate.js`), while all diorama VFX live in a dedicated helper (`src/display/dioramaVfx.js`) paired with a masked top/bottom CSS tilt-shift lens mounted between `#game` and `#ui` (`z-index: 2 < 10`). Every visual and audio upgrade is procedural or reuses existing Soft-Fantasy textures (0 KB asset download bloat).

**Tech Stack:** Phaser 3.90, Vite 7, Vanilla ES Modules, WebAudio API, Canvas 2D, Node `node:test`, Playwright Chromium.

**Spec:** [docs/superpowers/specs/2026-12-16-m10-links-awakening-polish-design.md](../specs/2026-12-16-m10-links-awakening-polish-design.md)

## Global Constraints

- `dist/` must stay `< 20 MB` with 0 errors and 0 404s on both `/` and `/pyquest/`.
- Save version remains `v: 2` (`v: 3` rejected); `hardcore` is optional boolean defaulting to `false`; legacy v1/v2 saves load cleanly.
- Pure modules in `src/core/` must not import `phaser` at top level (`npm test` runs in headless Node).
- Standard mode (`hardcore: false`) preserves 6 starting hearts, normal enemy/boss speeds, active heal runes, exact boss HP (`10`/`12`), frozen-clock hit-geometry probes, `pinBoss()` determinism, Village `monk_idle` elder, Village `cliffOverlay` depth, and identical `P4A-XXXX-XXXX` certificate codes.
- `#diorama-lens`, `#boot-loader`, and `#boss-intro` must all be `pointer-events: none` and never blur or block HUD/modals/clicks.
- Never commit `.scratch/` and never modify `/Users/uranus/Developer/GitHub/soft-fantasy-arpg-assets`.

## Review Focus

1. **Frozen-clock repeated `tryAttack()` probes (`check-nli-v02-hit-geometry.mjs`)** — calling `nextComboStep(step, now, now)` with `delta === 0` must always return Step `1` (`reachMult: 1.0`) instead of oscillating reach; pinned by unit test in Task 1.
2. **Hardcore-only Boss Rush clear before any Normal clear** — `loadBossRushBest()` must return the Hardcore record without discarding it when `bestMs` is `null`; pinned by unit test in Task 1.
3. **Boss Rush Retry preserving Hardcore mode** — restarting `BossRushScene` triggers `'shutdown'` before `create()`, so `hardcore` must flow through `init(data)` and `scene.restart(...)` without mutating `pyquest:save:v2`; pinned by Playwright showcase assertion in Task 5.
4. **BossSnake 2-damage Step-3 Finisher (`11 → 9`)** — tail segment drops must use `Math.floor(prevHp / 2) - Math.floor(hp / 2)` so a 2-dmg swing never skips a tail pop; pinned by unit test in Task 1 & verified in Task 3.
5. **Minimal headless scene stubs (`check-visual-invariants.mjs`)** — `Player` construction and `tryAttack()` must optional-chain `scene.events?.once` and `scene.tweens?.add` so fake scenes without `tweens`/`events` never throw; pinned in Task 3.

---

### Task 1: Pure Core Systems — Combat Combo, Hardcore Modifiers, Save v2, Dual-Track Boss Rush & Certificate Seal

**Files:**
- Create: `src/core/combat.js`
- Modify: `src/core/state.js:28-60`
- Modify: `src/core/save.js:12-45,56-96,143-200`
- Modify: `src/core/seam.js:25-37`
- Modify: `src/core/bossRush.js:1-110`
- Modify: `src/core/certificate.js:44-160`
- Test: `tests/m10-polish.test.mjs`, `tests/save.test.mjs`, `tests/certificate.test.mjs`, `tests/zelda-gameplay.test.mjs`

**Interfaces:**
- Produces `src/core/combat.js`:
  - `COMBO_SPECS` (`{ 1, 2, 3 }` with `{ step, dmgBonus, reachMult, knockMult, pitchMult, arcScale }`)
  - `CLOAK_TRAIL_TINTS` (`{ classic: 0x7ad8ff, azure: 0x4db8ff, cosmic: 0xb678ff, gilded: 0xffd966 }`)
  - `nextComboStep(lastStep: number, lastAttackAt: number, now: number, windowMs?: number) => 1 | 2 | 3`
  - `hardcoreModifiers(hardcore: boolean) => { maxHeartsBase, enemySpeedMult, bossEnrageRatio, healRunesSealed, rushStageHeal }`
  - `snakeTailDrops(prevHp: number, nextHp: number) => number`
- Produces `src/core/state.js`: `G.hardcore` boolean; `resetState({ hardcore = false } = {})`.
- Produces `src/core/save.js`: `beginNewGame({ hardcore = false } = {})`; optional `hardcore` boolean persisted/validated in Save `v: 2`.
- Produces `src/core/bossRush.js`: `BOSS_RUSH_STAGES` augmented with `{ moodTint, particleTint, epithetZh, epithetEn }`; dual-track `loadBossRushBest()` returning `null` only if both normal & hardcore tracks are empty; `saveBossRushRecord({ elapsedMs, rank, hardcore = false })`.
- Produces `src/core/certificate.js`: `buildCertificateData(G, opts)` populates `cert.hardcore = !!G?.hardcore`; `computeCheckCode(cert)` stays identical when `!cert.hardcore` and appends `|HARDCORE` when `cert.hardcore === true`; `renderCertificatePng(cert, lang)` stamps crimson-gold ribbon at `x: 560..950, y: 636..696` when `cert.hardcore`.

- [ ] **Step 1: Write failing unit tests in `tests/m10-polish.test.mjs`, `tests/save.test.mjs`, `tests/certificate.test.mjs`, and `tests/zelda-gameplay.test.mjs`**

  - In `tests/m10-polish.test.mjs`:
    - Assert `nextComboStep(0, 0, 1000) === 1`, `nextComboStep(1, 1000, 1400) === 2`, `nextComboStep(2, 1400, 1800) === 3`, `nextComboStep(3, 1800, 2200) === 1`, `nextComboStep(2, 1400, 2300) === 1` (timeout > 680ms), and **frozen-clock guard** `nextComboStep(1, 1000, 1000) === 1` and `nextComboStep(2, 1000, 950) === 1`.
    - Assert `COMBO_SPECS[3].dmgBonus === 1`, `COMBO_SPECS[3].reachMult === 1.32`, `COMBO_SPECS[3].knockMult === 1.45`, `COMBO_SPECS[1].reachMult === 1.0`.
    - Assert `hardcoreModifiers(false)` returns `{ maxHeartsBase: 6, enemySpeedMult: 1.0, bossEnrageRatio: 0.5, healRunesSealed: false, rushStageHeal: 2 }` and `hardcoreModifiers(true)` returns `{ maxHeartsBase: 4, enemySpeedMult: 1.22, bossEnrageRatio: 0.6, healRunesSealed: true, rushStageHeal: 1 }`.
    - Assert `snakeTailDrops(12, 11) === 0`, `snakeTailDrops(11, 10) === 1`, `snakeTailDrops(11, 9) === 1`, `snakeTailDrops(12, 10) === 1`, `snakeTailDrops(12, 8) === 2`.
  - In `tests/save.test.mjs`:
    - Assert `beginNewGame({ hardcore: true })` sets `G.hardcore === true`, `G.maxHearts === 4`, `G.hearts === 4`, survives `saveGame()` → `resetState()` → `loadGame()`.
    - Assert non-boolean `{ v: 2, hardcore: 'yes' }` is rejected without mutating active state, and `{ v: 2, hardcore: true }` without `maxHearts` defaults `maxHearts = 4, hearts = 4`.
  - In `tests/zelda-gameplay.test.mjs`:
    - Assert clearing Hardcore Boss Rush FIRST (`saveBossRushRecord({ elapsedMs: 91200, rank: 'S', hardcore: true })`) persists `hardcoreBestMs === 91200, hardcoreBestRank === 'S', hardcoreClears === 1, bestMs === null`, and is returned cleanly by `loadBossRushBest()`; subsequent Normal clear populates `bestMs` without overwriting `hardcoreBestMs`.
  - In `tests/certificate.test.mjs`:
    - Assert standard certificate (`hardcore: false`) produces identical `checkCode` as omitting `hardcore`; flipping `cert.hardcore = true` yields a distinct `checkCode` that fails `verifyCertificateData` if tampered back to `false` and includes `HARDCORE` in `checkInLine`.

- [ ] **Step 2: Run failing tests to confirm RED**

  Run: `node --test tests/m10-polish.test.mjs tests/save.test.mjs tests/certificate.test.mjs tests/zelda-gameplay.test.mjs`
  Expected: FAIL (`ERR_MODULE_NOT_FOUND` for `src/core/combat.js` and assertion failures in save/bossRush/certificate tests).

- [ ] **Step 3: Implement `src/core/combat.js` and update `state.js`, `save.js`, `seam.js`, `bossRush.js`, `certificate.js`**

  - Create `src/core/combat.js` with `COMBO_SPECS`, `CLOAK_TRAIL_TINTS`, `nextComboStep`, `hardcoreModifiers`, `snakeTailDrops`.
  - Update `src/core/state.js`: add `hardcore: false` on `G`; update `resetState({ hardcore = false } = {})` to initialize `G.hardcore = !!hardcore`, `G.maxHearts = hardcore ? 4 : 6`, `G.hearts = G.maxHearts`.
  - Update `src/core/save.js`: `beginNewGame({ hardcore = false } = {})` calls `resetState({ hardcore })`; include `hardcore: !!G.hardcore` in `buildSavePayload()`; validate optional boolean `d.hardcore` in `validateSaveData()` (using `d.hardcore ? 4 : 6` as fallback maxHearts check); restore `candidate.hardcore` in `loadGame()`.
  - Update `src/core/seam.js`: expose `hardcore: !!G.hardcore` inside `state()`.
  - Update `src/core/bossRush.js`: add `{ moodTint, particleTint, epithetZh, epithetEn }` to all 5 `BOSS_RUSH_STAGES`; support nullable Normal (`bestMs`, `bestRank`, `clears`) and Hardcore (`hardcoreBestMs`, `hardcoreBestRank`, `hardcoreClears`) fields in `loadBossRushBest()` and `saveBossRushRecord({ elapsedMs, rank, hardcore = false })`.
  - Update `src/core/certificate.js`: support `cert.hardcore = !!G?.hardcore` in `buildCertificateData`, `computeCheckCode` (append `|HARDCORE` only when `cert.hardcore === true`), `checkInLine`, and `renderCertificatePng` ribbon seal at `x: 560..950, y: 636..696`.

- [ ] **Step 4: Run tests to confirm GREEN**

  Run: `node --test tests/m10-polish.test.mjs tests/save.test.mjs tests/certificate.test.mjs tests/zelda-gameplay.test.mjs`
  Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 1**

  ```bash
  git add src/core/combat.js src/core/state.js src/core/save.js src/core/seam.js src/core/bossRush.js src/core/certificate.js tests/m10-polish.test.mjs tests/save.test.mjs tests/certificate.test.mjs tests/zelda-gameplay.test.mjs
  git commit -m "feat(m10): add combat combo, hardcore modifiers, dual-track boss rush records, and hardcore certificate seal"
  ```

---

### Task 2: Link's Awakening Miniature Diorama Atmosphere, Light Pools, Sunbeams & World `[E]` Prompt

**Files:**
- Create: `src/display/dioramaVfx.js`
- Modify: `src/textures/pixelArt.js:168-176,265-295`
- Modify: `src/scenes/WorldScene.js:100-135,200-220,264-335,416-455,515-560,894-925`
- Modify: `index.html:60-85,1460-1490`
- Test: `npm test` (`tests/*.test.mjs` + `scripts/smoke.mjs`)

**Interfaces:**
- Produces `src/textures/pixelArt.js`: procedural `fx_light_pool` (64×64 warm radial gradient) and `fx_sunbeam` (96×256 diagonal soft shaft) generated in both browser and `smokeStub` branches without `getImageData`.
- Produces `src/display/dioramaVfx.js`:
  - `attachSunbeams(scene, def)` — 3 slow-drifting outdoor additive sunlight shafts (`fixedFxDepth`)
  - `spawnOutdoorLife(scene, view, layout)` — miniature fluttering butterflies/fireflies & drifting sunlit petals
  - `attachFloorLightPool(scene, x, y, { tint, size, alpha })` — grounded flickering radial floor light pool (`depth: -4`, `ADD`)
  - `attachToySway(scene, sprite, { amp, dur })` — scale-preserving micro-sway tween (`sprite.scaleY * (1 + amp)`)
  - `WorldPromptBubble` class (`constructor(scene)`, `show(x, y, label)`, `hide()`, `destroy()`) — miniature parchment `[E]` prompt floating in world space (`fixedFxDepth`).
- Produces `index.html`: `#diorama-lens` mounted inside `#stage` between `#game` and `#ui` (`z-index: 2; pointer-events: none;`), with `.mood-outdoor`, `.mood-indoor`, and `.low-hp` CSS states + `prefers-reduced-motion` guard.

- [ ] **Step 1: Add procedural `fx_light_pool` and `fx_sunbeam` textures to `src/textures/pixelArt.js`**

  - Draw both using `createRadialGradient` / `createLinearGradient` (no `outline()`/`getImageData()`). Register both in the `!smokeStub` runtime block AND the `smokeStub` block.

- [ ] **Step 2: Create `src/display/dioramaVfx.js`**

  - Implement `attachSunbeams`, `spawnOutdoorLife`, `attachFloorLightPool`, `attachToySway`, and `WorldPromptBubble` (spring scale-in + gentle vertical bob, cleanly hidden on pause and destroyed on shutdown).

- [ ] **Step 3: Add `#diorama-lens` CSS & markup to `index.html`**

  - Insert `<div id="diorama-lens" aria-hidden="true"><div class="lens-blur lens-top"></div><div class="lens-blur lens-bot"></div></div>` inside `#stage` right after `<div id="game"></div>` and before `<div id="ui">`.
  - Style `#diorama-lens` at `position: absolute; inset: 0; z-index: 2; pointer-events: none;`, with `.lens-top` / `.lens-bot` masked to top/bottom `9%` (`backdrop-filter: blur(2.2px)`), `.mood-outdoor` warm sunlit golden-hour rim, `.mood-indoor` cozy torchlit vignette, and `.low-hp` rhythmic crimson inner pulse (`@media (prefers-reduced-motion: reduce)` disables animation).

- [ ] **Step 4: Wire diorama lens, floor light pools, sunbeams, toy sway, and `WorldPromptBubble` in `src/scenes/WorldScene.js`**

  - On `create()`: apply `.mood-outdoor` or `.mood-indoor` to `#diorama-lens`, attach a `pyquest:hud` listener toggling `.low-hp` when `G.hearts <= 1` (removed cleanly + classes cleared on `'shutdown'`).
  - In `startAmbient()` / `spawnAmbient()`: call `attachSunbeams(this, def)` and `spawnOutdoorLife(this, view, layout)` for outdoor scenes.
  - In `spawnProp()`: attach `attachFloorLightPool` to `torch` (`tint: 0xffc66e, size: 280, alpha: 0.30`) and `lantern` (`tint: 0xffe299, size: 240, alpha: 0.24`); attach `attachToySway` to `bush`, `shroom`, and unopened `chest` (store `it.swayTween` and stop/restore scale in `openChest()`).
  - Instantiate `this.worldPrompt = new WorldPromptBubble(this)`; update it in `updateInteractHint()` for the nearest active `npc`, `chest`, `rune`, `doorlink`, or `gate`; hide it on `this.events.on('pause', ...)` and destroy on `'shutdown'`.

- [ ] **Step 5: Run tests to verify no smoke/unit regressions and commit Task 2**

  Run: `npm test`
  Expected: PASS (all unit tests + `scripts/smoke.mjs` generating `fx_light_pool` & `fx_sunbeam` cleanly).

  ```bash
  git add src/textures/pixelArt.js src/display/dioramaVfx.js src/scenes/WorldScene.js index.html
  git commit -m "feat(m10): add Link's Awakening tilt-shift lens, sunbeams, torch floor pools, toy sway, and world [E] prompt"
  ```

---

### Task 3: 3-Hit Sword Combo, Cloak Dash Trails, Scale-Safe Toy Recoil & All-5-Boss Hardcore/Enrage Parity

**Files:**
- Modify: `src/display/softVfx.js:12-45`
- Modify: `src/entities/Player.js:40-90,185-235`
- Modify: `src/entities/Slime.js:45-65,110-248`
- Modify: `src/entities/BossSlime.js:18-55,64-140`
- Modify: `src/entities/BossSnake.js:25-175`
- Modify: `src/entities/BossCaster.js:20-165`
- Modify: `src/entities/BossTitan.js:25-155`
- Modify: `src/entities/BossMirror.js:20-160`
- Modify: `src/scenes/WorldScene.js:524-565,820-905`

**Interfaces:**
- Consumes from Task 1: `COMBO_SPECS`, `CLOAK_TRAIL_TINTS`, `nextComboStep`, `hardcoreModifiers`, `snakeTailDrops` from `src/core/combat.js`; `G.hardcore` from `src/core/state.js`.
- Produces `src/display/softVfx.js`: `spawnSwordSlash(scene, x, y, facing, depth, { step = 1, tint = null } = {})`.
- Produces `src/scenes/WorldScene.js`: `applyAttack(rect, dmg = 1, hitSet = null, opts = {})` forwarding `opts` (`{ knockMult }`) to `s.hurt(dmg, px, py, opts)`.

- [ ] **Step 1: Upgrade `spawnSwordSlash()` in `src/display/softVfx.js`**

  - Accept optional 6th param `{ step = 1, tint = null } = {}`.
  - Reverse swing arc rotation on `step === 2`, scale to `1.32×` with golden tint `0xffe985` on `step === 3`, and optionally apply cloak tint if provided.

- [ ] **Step 2: Upgrade `Player.js` for 3-Hit Combo, Cloak-Tinted Dash Ghosts, Attack Squash & Footsteps**

  - Track `this.comboStep = 0`, `this.lastAttackAt = 0`, `this.nextStepSfx = 0`, `this._squashTween = null`.
  - Optional-chain `scene.events?.once` in constructor and `scene.tweens?.add` on attack squash (anchored strictly to `SCALE` = `2`) for minimal test-stub safety.
  - In `_spawnDashGhost()`: use `CLOAK_TRAIL_TINTS[G.activeCloak] || 0x7ad8ff`.
  - In `tryAttack()`: compute `step = nextComboStep(this.comboStep, this.lastAttackAt, now)`, update `this.comboStep = step`, `this.lastAttackAt = now`; look up `spec = COMBO_SPECS[step]`; call `sfx.swing(step)`; scale attack box by `spec.reachMult`; compute `dmg = (empowered ? 2 : 1) + spec.dmgBonus`; pass `{ knockMult: spec.knockMult }` to `scene.applyAttack(...)`; on `step === 3` spawn extra golden `spawnHitSparks`.
  - In `update()`: when moving and `now > this.nextStepSfx`, set `this.nextStepSfx = now + 260` and call `sfx.step(!!this.scene.def?.ambient)`.

- [ ] **Step 3: Upgrade `Slime.js` & all 5 Boss classes for Scale-Safe Recoil, Pop Defeat, Enrage Sparks & Hardcore Speed/Threshold Parity**

  - Set explicit `this.baseScale` in `Slime`, `BossSlime`, `BossSnake`, `BossCaster`, `BossTitan`, and `BossMirror`.
  - In `Slime.hurt(dmg, fromX, fromY, { knockMult = 1 } = {})`:
    - Multiply knockback by `knockMult`.
    - Trigger 140ms scale-safe squash-and-stretch tween (`baseScale * 1.18, baseScale * 0.82` → `baseScale`, cancelling prior `_recoilTween`, and setting `this._recoiling = true` until complete so `Slime.update()` never fights it with `setScale(SCALE, SCALE)`).
  - In `Slime.die()` (regular minions): synchronously set `this.dead = true`, disable physics (`if (this.body) this.body.enable = false`), destroy `hpBar`/`shadow`, burst colorful sparks + smoke, run 65ms pop scale tween (`baseScale * 1.24`), and destroy cleanly if `this.active`.
  - In `Slime.checkPhaseTwoEnrage()`:
    - Read `bossEnrageRatio` from `hardcoreModifiers(G.hardcore)` (`this.hp <= Math.ceil(this.maxHp * bossEnrageRatio)`).
    - Start `this._enrageTimer = this.scene.time.addEvent({ delay: 260, loop: true, callback: ... })` emitting crackling fiery/starlight aura particles around the enraged Boss (cleaned up in `destroy()`/`shutdown`).
    - Call `bgm.setIntensity('enraged')`.
  - Apply `hardcoreModifiers(G.hardcore).enemySpeedMult` cleanly across `Slime` (including Boar charge `1080`), `BossSlime`, `BossSnake` (including lunge dash `1280`), `BossCaster` (orbital `240` / retreat `190`), `BossTitan`, and `BossMirror`.
  - Unify `BossCaster` & `BossTitan` Phase-2 checks from `this.hp <= 5` to `this.enraged`.
  - Update `BossSnake.hurt()` to drop `snakeTailDrops(prevHp, this.hp)` segments (looping cleanly if > 1) and forward `opts` to `super.hurt(dmg, fromX, fromY, opts)` in all 5 Boss classes.
  - In `WorldScene.js`: forward `opts` in `applyAttack(...)`, and in `openRuneQuiz(it)`: if `it.healRune && hardcoreModifiers(G.hardcore).healRunesSealed`, show `this.floatText(it.x, it.y - 260, t('★ 极限观星：祝福符文已封印', '★ Hardcore: Heal runes sealed'), '#ff8a9d')` + `sfx.wrong()` and return early.

- [ ] **Step 4: Run unit & smoke tests and commit Task 3**

  Run: `npm test`
  Expected: PASS (0 failures).

  ```bash
  git add src/display/softVfx.js src/entities/Player.js src/entities/Slime.js src/entities/BossSlime.js src/entities/BossSnake.js src/entities/BossCaster.js src/entities/BossTitan.js src/entities/BossMirror.js src/scenes/WorldScene.js
  git commit -m "feat(m10): add 3-hit sword combo, cloak trails, toy recoil, boss enrage sparks, and hardcore enemy parity"
  ```

---

### Task 4: Harmonic Toy-Box Audio, Zelda Boss Intro Title Cards, Boss Rush 5-Stage Moods, Boot Loader & Title Hardcore UI

**Files:**
- Create: `src/ui/BossIntro.js`
- Modify: `src/audio/bgm.js:1-139`
- Modify: `src/audio/sfx.js:95-185`
- Modify: `src/scenes/BootScene.js:20-85`
- Modify: `src/scenes/ChapterScene.js:65-115`
- Modify: `src/scenes/BossRushScene.js:40-310`
- Modify: `src/ui/AreaBanner.js:15-50`
- Modify: `src/ui/HUD.js:30-145,190-210`
- Modify: `src/ui/modal.js:15-100`
- Modify: `src/core/i18n.js:30-60`
- Modify: `index.html` (CSS & markup for `#boot-loader`, `#boss-intro`, `#btn-hardcore-toggle`, `#hardcore-badge`)
- Test: `tests/m10-polish.test.mjs`, `node scripts/check-i18n-parity.mjs`

**Interfaces:**
- Consumes from Task 1: `BOSS_RUSH_STAGES` (with `moodTint`, `particleTint`, `epithetZh`, `epithetEn`), `hardcoreModifiers`, `loadBossRushBest`, `saveBossRushRecord`.
- Produces `src/audio/bgm.js`: `bgm.setIntensity('normal' | 'enraged')`, `bgm.playVictoryFanfare()`.
- Produces `src/audio/sfx.js`: `sfx.swing(step = 1)`, `sfx.step(indoor = false)`.
- Produces `src/ui/BossIntro.js`: `BOSS_EPITHETS` (Ch. 1–11 bilingual epithets) and `showBossIntro({ nameZh, nameEn, subZh, subEn })` / `hideBossIntro()` (non-blocking 1.5s cinema bars + calligraphy plate, `pointer-events: none`).

- [ ] **Step 1: Add headless audio & BossIntro tests to `tests/m10-polish.test.mjs` and verify RED**

  - Assert `bgm.setIntensity('enraged')`, `bgm.setIntensity('normal')`, `bgm.playVictoryFanfare()`, `sfx.swing(1)`, `sfx.swing(3)`, and `sfx.step(true)` execute without throwing in headless Node (no AudioContext).
  - Assert `BOSS_EPITHETS` covers all 11 chapters (`1..11`) with non-empty bilingual `zh` & `en` strings.
  - Run: `node --test tests/m10-polish.test.mjs` → Expected: FAIL (`BossIntro.js` not found / `bgm.setIntensity` missing).

- [ ] **Step 2: Upgrade `src/audio/bgm.js` & `src/audio/sfx.js`**

  - In `bgm.js`: add warm `chords` dyad layer and soft harp/celesta grace notes to `title`, `field`, `lair`, `boss`; implement `setIntensity('normal' | 'enraged')` (accelerating `boss` stepMs `185 → 152` and raising cutoff when `'enraged'`, resetting in `setTrack()` and `stop()`); implement `playVictoryFanfare()` (6-note rising triumph arpeggio + 1.1s pause before resuming `'title'` loop).
  - In `sfx.js`: update `swing(step = 1)` with combo pitch scaling (`1.0 / 1.12 / 1.26`) + golden harmonic chime on Step 3; add whisper-soft `step(indoor = false)` footstep tick.

- [ ] **Step 3: Create `src/ui/BossIntro.js` and add `#boss-intro`, `#boot-loader`, `#btn-hardcore-toggle`, `#hardcore-badge` to `index.html` & `src/core/i18n.js`**

  - Create `src/ui/BossIntro.js` with `BOSS_EPITHETS` (Ch. 1–11) and `showBossIntro` / `hideBossIntro` (`pointer-events: none`, auto-hides after 1500ms, cancels previous timer cleanly on re-trigger or scene shutdown).
  - In `index.html`:
    - Add `#boot-loader` (`pointer-events: none`) on the starry backdrop with golden progress bar `#boot-bar-fill`.
    - Add `#boss-intro` (`pointer-events: none; z-index: 15`) with top/bottom `32px` translucent cinema bars and centered calligraphy nameplate.
    - Add `#btn-hardcore-toggle` pill beside `#btn-boss-rush` on Title Screen.
    - Add `#hardcore-badge` inside `.hud-badges` (`★ 极限 / ★ HARDCORE`).

- [ ] **Step 4: Wire Boot Loader, Title Hardcore Toggle, HUD Badge, Boss Intro & 5-Stage Boss Rush Moods**

  - `BootScene.js`: drive `#boot-bar-fill` via `this.load.on('progress', ...)`; synchronously hide `#boot-loader` at start of `create()` (covering both error and success paths); wire `onNew: ({ hardcore }) => beginNewGame({ hardcore })`, `onJumpWeek` staying Standard (`beginNewGame({ hardcore: false })`), and `onBossRush: ({ hardcore }) => this.scene.start('BossRush', { returnScene: null, hardcore })`.
  - `modal.js`: maintain local `hardcoreSelected = false` state for `#btn-hardcore-toggle` (never mutating `G.hardcore` beforehand so Continue preserves saved mode); refresh `#btn-hardcore-toggle` and `#btn-boss-rush` labels cleanly on toggle and `pyquest:lang` (checking `best?.bestMs != null` / `best?.hardcoreBestMs != null` safely!).
  - `HUD.js`: render `#hardcore-badge` (`★ 极限` / `★ HARDCORE`) when `G.hardcore` is true.
  - `AreaBanner.js`: skip showing when `this.scene.suppressAreaBanner` is true (set by live-boss `LairScene` and `BossRushScene` when `BossIntro` fires).
  - `ChapterScene.js`: when `LairScene` enters with a live boss (`!cp(this.ch.id).done`), set `this.suppressAreaBanner = true`, call `showBossIntro(...)`, and clear on `'shutdown'`; on `onBossDefeated()`, call `bgm.playVictoryFanfare()` before transitioning to `'title'` BGM.
  - `BossRushScene.js`:
    - Accept `{ returnScene, returnSpawn, hardcore }` in `init(data)` (`this.rushHardcore = !!data?.hardcore`), snapshot `G.hardcore` too, set `G.maxHearts = this.rushHardcore ? 4 : Math.max(G.maxHearts || 6, 6); G.hearts = G.maxHearts; G.hardcore = this.rushHardcore;`, and forward `hardcore: this.rushHardcore` in Retry `this.scene.restart(...)`.
    - Add low-alpha arena mood `Rectangle` (`depth: -5`) that tweens to each stage's `moodTint`, spawn matching `particleTint` sparks, reset `bgm.setIntensity('normal')` on stage transitions, fire `showBossIntro(...)` on every stage (replacing redundant entry `floatText`), heal `hardcoreModifiers(this.rushHardcore).rushStageHeal` (`+1` Hardcore / `+2` Normal) between stages, and call `saveBossRushRecord({ elapsedMs, rank, hardcore: this.rushHardcore })` + `bgm.playVictoryFanfare()` on Stage 5 clear!

- [ ] **Step 5: Run tests + i18n parity and commit Task 4**

  Run: `npm test && node scripts/check-i18n-parity.mjs`
  Expected: PASS (0 failures).

  ```bash
  git add src/audio/bgm.js src/audio/sfx.js src/ui/BossIntro.js src/ui/AreaBanner.js src/ui/HUD.js src/ui/modal.js src/scenes/BootScene.js src/scenes/ChapterScene.js src/scenes/BossRushScene.js src/core/i18n.js index.html tests/m10-polish.test.mjs
  git commit -m "feat(m10): add harmonic BGM, Zelda Boss Intro cards, 5-stage Boss Rush moods, boot loader, and Hardcore UI"
  ```

---

### Task 5: Docs, Showcase Verification, Screenshots, Full E2E/Regression Gate & Live GitHub Pages Deploy

**Files:**
- Modify: `CHANGELOG.md`, `README.md`
- Modify: `/Users/uranus/.gemini/antigravity-cli/brain/b71e7b95-a291-4675-8ab9-915620f56a88/scratch/verify-showcase.mjs`
- Update artifact: `/Users/uranus/.gemini/antigravity-cli/brain/b71e7b95-a291-4675-8ab9-915620f56a88/walkthrough.md`

- [ ] **Step 1: Update `CHANGELOG.md` & `README.md` for Milestone 10 and commit**

  ```bash
  git add CHANGELOG.md README.md docs/superpowers/specs/2026-12-16-m10-links-awakening-polish-design.md docs/superpowers/plans/2026-12-16-m10-links-awakening-polish.md
  git commit -m "docs(m10): document Link's Awakening diorama polish, combat spectacle, and Hardcore mode"
  ```

- [ ] **Step 2: Extend `verify-showcase.mjs` to assert all Milestone 10 behaviors & capture fresh screenshots**

  - Verify `#boot-loader` is hidden and `pointer-events: none`.
  - Verify `#diorama-lens` switches `.mood-outdoor` in Village and `.mood-indoor` in Dungeon/BossRush.
  - Verify 3-hit rapid sword combo reaches `comboStep === 3`.
  - Verify `#boss-intro` appears on entering Ch. 1 Dungeon and Boss Rush stages.
  - Verify Title `#btn-hardcore-toggle` launches 4-heart Hardcore Boss Rush (`maxHearts === 4`, `#hardcore-badge.show`), Retry keeps `maxHearts === 4` & `hardcore === true`, and `pyquest:save:v2` remains untouched.
  - Capture fresh screenshots: `shot-01-title.png`, `shot-02-village-hud.png` (outdoor sunlit diorama + sunbeams + `[E]` bubble), `shot-05-boss-bar.png` (indoor torchlight pools + Boss Intro), `shot-13-boss-rush.png` (Hardcore 4-heart Boss Rush + stage lighting mood).

- [ ] **Step 3: Run full verification suite on clean committed tree**

  Run:
  - `npm test && node scripts/check-i18n-parity.mjs && node scripts/verify-quiz.mjs && npm run build && node scripts/check-build.mjs`
  - `node /Users/uranus/.gemini/antigravity-cli/brain/b71e7b95-a291-4675-8ab9-915620f56a88/scratch/verify-showcase.mjs`
  - `node scripts/test-game.mjs --regression-only`
  - `e2e.mjs`, `e2e-ch2.mjs`, `e2e-ch10.mjs`, `e2e-lang-toggle.mjs` against local Vite servers
  Expected: 100% PASS, 0 console errors, `dist/ < 20 MB`, `/` & `/pyquest/` 0 404s.

- [ ] **Step 4: Visually inspect fresh screenshots with `read_file`**

  Confirm sunlit outdoor warmth, cozy indoor torchlight pools, crisp central focus (zero blurred UI), Boss Intro nameplate legibility, and Hardcore 4-heart Boss Rush layout.

- [ ] **Step 5: Push to `origin/main`, watch GitHub Pages deploy, verify live site, and update `walkthrough.md`**

  Run: `git push origin main` + `gh run watch` on `pages.yml` + live Playwright smoke check on `https://linan7788626.github.io/pyquest/`.
  Expected: HTTP 200, 0 404s, 0 console errors, `#btn-hardcore-toggle` live on production.
