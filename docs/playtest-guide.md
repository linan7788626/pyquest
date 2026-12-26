# PyQuest 课堂实测指南 · Classroom Playtest Guide (5–10 Students · 15 Minutes)

> **Live URL:** https://linan7788626.github.io/pyquest/  
> **Release:** `v1.2.1` (7 Hand-Built Multi-Room Chapters · 11 P4A@UCAS Weeks · 276 Bilingual Quizzes · Octopath Starpath · Room-Locked Dungeons)  
> **Target:** 5–10 UCAS students on personal or lab laptops (Chrome / Edge / Safari), playing fresh in a normal or incognito browser window.

---

## 1. 快速开始 · Quick Setup (2 Minutes)
1. Ask students to open **https://linan7788626.github.io/pyquest/** on campus Wi-Fi (no VPN needed; Pyodide uses China-safe mirrors automatically).
2. Ask them to **note roughly how many seconds** it takes from opening the URL to seeing the Title Screen (`PyQuest`).
3. Click **`开始冒险 / Start Adventure`** (Standard mode, default language). Do **not** lecture the controls first — watch whether the title line, on-screen prompts, and Nova Village teach controls naturally.
4. *(Optional for students who already know Week 1 Python)*: They can also open **`?week=3`** (`https://linan7788626.github.io/pyquest/?week=3`) to jump straight into a **6-room Link's Awakening dungeon** (*Vector Spire*) with Room-Locked Camera transitions, Item Chest, Small Key Door, and Boss Phase 2!

## 2. 引导实测 · Guided Play Session (10 Minutes)
Ask each student to:
1. **Explore Nova Village (Ch. 1):** Walk around the village, talk to the Elder, enter a cottage (Shop / Smithy / Inn), test sword combos (`J`), shield (`L`), dash (`Shift`), and lifting pots/barrels with `E`.
2. **Solve the 5 Code Shard Runes:** Answer honestly — note if any question feels unclear, unfair, or if getting one wrong triggers a helpful re-roll from the same difficulty pool.
3. **Clear the Data Dungeon & Boss:** Open the northern Stone Gate, enter the dungeon, break the **Data Slime King** shield via the Boss Rune (try both **📝 Quiz** and **⚡ Live Code** mode if curious), and watch the Phase-2 fight.
4. **Check Starpath (`P`) & Pause Menu (`Esc`):**
   - Press **`P`** to glance at the **Octopath Starpath** panel (Sub-Jobs, JP skills, `R` Boost gauge).
   - Press **`Esc`** to check **Key Remapping** (try clicking one key to remap), **🔤 Text Scale (`小 / 标准 / 大`)**, and **⚡ Performance Tier (`高效 / 均衡 / 省电`)**.
5. *(Optional for strong players)*: Return to Title and try **`★ 极限观星 (Hardcore 2×)`**, **`⚔️ 7 连 BOSS 车轮战`** (copy the `P4A-RUSH-XXXX` leaderboard code!), or **`🏛️ 大师试炼殿 (Master Trial)`**.

## 3. 课后收集 5 个问题 · Five Questions to Collect (3 Minutes)
Collect short 1-sentence answers (or paste students' feedback into `.scratch/playtest-notes.md`):

| # | Question | What it measures |
| :--- | :--- | :--- |
| 1 | **Campus load & smoothness:** How many seconds did it take to reach the Title Screen on campus Wi-Fi, and did your laptop stay smooth (did you need `⚡ 性能：省电`)? | `< 8 MB` cold boot, SW cache, auto performance tiers |
| 2 | **Clarity & controls:** Where did you hesitate or get stuck? Did `E` interact/lift, `P` Starpath, and `Esc` Key Remapping / Text Scale make sense? | HUD clarity, key remapping, onboarding friction |
| 3 | **Visuals, room transitions & music:** How did the 2.5D diorama look, the room-locked dungeons, and the 7-track music feel? Anything that felt off or repetitive? | HD 2.5D diorama craft, room-locked camera, audio mix |
| 4 | **Combat, Boss & Starpath growth:** Did combat, `R` Boost, and the Boss fight feel exciting and readable (or too easy/hard)? | Combat game-feel, Phase-2 re-shield, Starpath loop |
| 5 | **Python learning value:** Did the quizzes and **⚡ Live Code** sandbox load cleanly and help reinforce Python concepts? Any question wording to fix? | Anti-guessing shuffle, Pyodide China mirror, quiz accuracy |

---

### Instructor & TA Quick Links
- **Direct Week Jump (Projector / Demo):** `https://linan7788626.github.io/pyquest/?week=1` … `?week=11`
- **TA Batch Grader & Boss Rush Verifier (No Backend):** `https://linan7788626.github.io/pyquest/?ta=1`
- **One-Click Student Bug Report:** Inside Pause Menu (`Esc` → `🐞 问题反馈`) or Quiz Overlay (`🐞 题目反馈`), students can copy a zero-PII diagnostic snapshot with the exact question ID (`qid`).
