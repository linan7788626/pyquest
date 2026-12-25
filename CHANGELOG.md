# Changelog

All notable changes to **PyQuest** (*Python for Astronomy*, P4A@UCAS) are documented here.
Earlier milestone history (v0.1 – v1.1.0 pre-diorama passes) is archived in [docs/CHANGELOG-archive.md](docs/CHANGELOG-archive.md).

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
