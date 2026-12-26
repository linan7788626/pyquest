# Changelog

All notable changes to **PyQuest** (*Python for Astronomy*, P4A@UCAS) are documented here.
Earlier milestone history (v0.1 – v1.1.0 pre-diorama passes) is archived in [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md).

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
