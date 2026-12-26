# Changelog

All notable changes to **PyQuest** (*Python for Astronomy*, P4A@UCAS) are documented here.
Earlier milestone history (v0.1 – v1.1.0 pre-diorama passes) is archived in [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md).

## v1.2.1 — Switch *Link's Awakening* Toy-Box Optics, Living Water & Combat Juice (Pass A–C) (2026-12)

### Pass D–E — Living Diorama Atmosphere, Harmonized Plazas & Boss Phase-2 Theatre
- **7-Chapter Biome Weather Revival (`src/display/dioramaWeather.js`):** Added rising Forge embers on `C4L`, bioluminescent emerald spores on `C6L`, and golden stardust on `MasterTrial`.
- **Golden-Sand Beach Footprints, Chimney Smoke, Wind Ribbons & Doorway Light Spills (`src/display/worldReactivity.js`, `src/entities/Player.js`, `src/display/dioramaVfx.js`, `src/scenes/WorldScene.js`, `src/scenes/worldProps.js`, `src/styles/main.css`):** Alternating fading footprints across coastal beach sand (`C9F`/`C11F`), billowing chimney smoke from Nova Village Castle and cottages, breezy meadow wind ribbons, inviting warm threshold spills at multi-room dungeon doorways, persistent cool-indigo hero running shadow (`0.32`), and midnight-radial iris wipe styling.
- **Warm Harmonized Cobble Plazas, Scalloped Cliff Crests & Boss Phase-2 Atmosphere (`src/textures/softTerrain.js`, `src/textures/elevationTiers.js`, `src/display/phaser4Fx.js`, `src/entities/Slime.js`):** Sunlit sandstone glaze & mossy corner tufts on cobblestone plazas, overhanging emerald grass crests & riser micro-shadows on 2.5D cliffs/stairs, and dramatic Boss Phase-2 crimson-amber arena grade surge + twin concentric shockwave rings (`309/309` unit tests).

### Pass A — Toy-Box Optics, Cohesive Grounding & Full-Bleed Canvas
- **Full-Bleed Landscape Viewport (`src/main.js`):** Responsive landscape sizing (`1.50–2.35` aspect ratio) removes dark side pillarboxes on 16:10 / 16:9 / ultrawide laptops (`sideGapPx: 0`) while keeping portrait mobile and `#ui-scale` pixel-aligned.
- **13-Tap Optical Tilt-Shift Bokeh & Porcelain Grade (`src/display/phaser4Fx.js`):** Upgraded `FilterDioramaGrade` to a 2-ring 13-tap macro bokeh with warm sunlit porcelain highlights and cool sky-bounce indigo shadows.
- **Cohesive Cool-Indigo Grounding & Carved-Box Dungeons (`src/display/nliDisplay.js`, `src/display/dioramaVfx.js`, `src/entities/Player.js`, `src/entities/Slime.js`, `src/textures/elevationTiers.js`, `src/textures/ground.js`):** Unified SE cast shadows and contact AO across Castle, props, cliffs, hero, and foes; deepened dungeon inner-wall AO and added walk-under West/East doorway stone arch lintels.

### Pass B — Living Water, Quiet Velvet Ground & Cozy Mabe-Style Village
- **3-Layer Glossy Water Shader & Pond Life (`src/display/phaser4Fx.js`, `src/display/dioramaVfx.js`):** Dual scrolling caustic light web + diagonal sky-reflection sheen + breathing shoreline foam, plus bobbing notched emerald lily pads with lotus buds and gliding underwater fish silhouettes.
- **Velvety Woodland Ground, Recessed Roads & Clean Stairs (`src/textures/softTerrain.js`, `src/data/maps.js`):** Switched Forest moss from full-map tiling to organic tree-canopy moss glades over velvety meadow turf, added recessed NW road overhang shadows and cobblestone plaza curb rims, excluded stair tiles from wildflower spawns, and kept Nova Village's Castle courtyard cozy and clear of patrolling slimes.

### Pass C — Nintendo Combat Juice, "ITEM GET!" Theatre & Floating Ruby-Heart HUD
- **Porcelain Sword Smear, Impact Flash & 5-Puff Cartoon Defeat Clouds (`src/display/softVfx.js`):** Added an additive porcelain-white core crescent along sword arcs, radial impact flash rings, and 5-puff billowing toy-cloud defeat pops.
- **"ITEM GET!" Golden Spotlight Theatre & Floating HUD (`src/scenes/worldInteractions.js`, `src/styles/main.css`):** Opening gear/relic chests dims the chamber briefly with a warm golden spotlight cone and camera micro-zoom; stripped heavy dark boxes from `.hearts` so glossy ruby hearts float cleanly over the world alongside frosted glass HUD pills (`306/306` unit tests).

## v1.2.0 — Room-Locked Dungeons, Biome Polish & Student-Ready Release (2026-12)

### Zelda Room-Locked Dungeons & Visual Polish
- **Room-Locked Multi-Chamber Camera (`src/core/dungeonCamera.js`, `src/display/phaser4Fx.js`):** All 6-room Zelda dungeons (`SciLair`, `C4L`, `C6L`, `C8L`, `C11L`, `MasterTrial`) now lock the viewport cleanly to each chamber's 4 enclosing stone walls, veil adjacent rooms in 100% opaque architectural shadow, and smoothly glide across doorways over `280ms` (`Cubic.easeOut`) with doorway hysteresis and Boss POI gating.
- **Full 7-Biome Visual Audit Fixes:**
  - Moved Ch. 7 (`C11F`) `arena_portal` onto sunlit dry meadow south of the NE coastal pond (`src/data/maps.js`).
  - Replaced the opaque rectangular coastal shoreline sprite stamp on `C9F`/`C11F` with translucent animated seafoam ripples so curved Wang sand beaches stay silky clean (`src/display/dioramaVfx.js`).
  - Restricted the cobalt astronomical `diorama_rug` strictly to Royal Sanctum / Shrine / Cottage interiors so Forge Titan (`C4L`), Moss Guardian (`C6L`), and Cosmic Dragon (`C8L`) showcase their bespoke volcanic basalt, mossy travertine, and dark obsidian floors (`src/display/softVfx.js`).
  - Docked `#fps-comfort-toast` cleanly below `#objective-pill` (`top: 108px; right: 14px`) so it never overlaps `#hero-callout`, `#objective-pill`, or `#minimap-wrap`, and ensured `BossBar.destroy()` clears `#boss-bar` immediately on dungeon exit.
- **Documentation & Classroom Handoff:** Synced `README.md`, `package.json`, `index.html`, `betaDiagnostics.js`, and refreshed `docs/playtest-guide.md` for immediate 5–10 student UCAS classroom playtests (`302/302` unit tests).

## v1.1.0 — HD 2.5D Diorama & Nintendo-Grade Polish Release (2026-12)

### Atmosphere, Visuals & Audio
- **HD 2.5D Toy-Diorama Presentation:** Multi-tier outdoor elevation terraces, stairs, one-way cliff ledges, height cast shadows, depth-driven concentric tilt-shift DOF, foreground parallax canopies (`1.08×`), crisp Phaser 4 actor outlines, and straight-front orthogonal *Link's Awakening* village/castle architecture with seamless ground tiling (`docs/art-direction.md`).
- **7-Track Orchestral-Chiptune Music Suite:** Stereo 48 kHz Opus `.ogg` loops (`title`, `village`, `field`, `dungeon`, `boss`, `final_boss`, `victory`) with lazy post-gesture streaming, smooth crossfades, modal/sting ducking, enraged tempo boost, and procedural WebAudio fallback.
- **Minimalist HUD:** Clean top-left hearts/gear/BP pips, top-center Boss HP bar, quiet bottom toast line, and reorganized Pause Menu with language pill and zero overflow.

### Gameplay, Growth & Hardcore Challenge
- **Octopath-Inspired Astronomer Growth System:** Lv. 1–20 milestones, 5 switchable Astronomy Python Sub-Jobs with cloak/VFX tint sync, free-order JP skill tree, 4 mix-and-match Cross-Job Support Skill slots, and real-time `0–3 BP` Boost gauge (`R`).
- **7 Hand-Built Multi-Room Zelda Dungeons (Zero Boss Reuse):** Consolidated into 7 bespoke chapters with 7 unique bosses while preserving all 11 P4A@UCAS weekly quiz pools (276 questions), Spellbook, Mock Exam, and `?week=1..11` classroom jumps. Features "ITEM GET!" progression chests (Bow, Boomerang, Feather, Boots), Small Keys & Locked Doors, enemy kit counters, and Phase-2 Boss Crystal Re-Shield stagger quizzes.
- **Hardcore Ruleset & Master Trial Dungeon:** True double-damage both ways, wrong-answer boss re-shielding, Phase-2 enrage shockwaves, speedrun medals, verifiable `P4A-RUSH-XXXX` Hardcore Boss Rush leaderboard codes for `?ta=1` TA Grader, and the post-game 6-room **Master Trial** gauntlet dungeon.

### Classroom Readiness & Code Hygiene
- **Fast Campus Boot (`< 8 MB`):** Lazy chapter asset loading, WebP texture optimization, offline Service Worker precache (`sw.js`), China-safe npmmirror Pyodide fallback, auto performance tiers, and shuffled anti-guessing quizzes.
- **Accessibility & Clean Architecture:** Contextual `E` interact/lift/throw, interactive key remapping + `sm/md/lg` text scale in Pause Menu, inline CSS extracted from `index.html` into `src/styles/main.css`, and dedicated input/props/hazards modules.
