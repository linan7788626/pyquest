# PyQuest 2.5D Diorama Art Direction Guide

> **North Star:** *Concise, quiet, tactile, and exquisite* — the picture clarity and miniature toy-box craft of Nintendo's *The Legend of Zelda: Link's Awakening* (Switch), realized in 2D Phaser 4.3 using `soft-fantasy-arpg-assets`. Not a visual copy — the same level of discipline, readability, and harmony.

---

## 1. The Nine Core Rules

Every visual asset, shader, map change, and UI tweak must pass all nine rules:

1. **Fewer, bigger, intentional:** Cut scattered decorative noise by ~50–60%. Group props into deliberate clusters (a fenced garden, a tree grove, a rocky overlook) with calm, open breathing room between them.
2. **One palette per biome:** 16–24 harmonious colors per biome. Grade through a single coherent mood rather than stacking conflicting tints, washes, and random ambient color shifts.
3. **Calm ground:** Soft, low-contrast grass and warm clay/cream roads with rounded edges. No pasted pebble-dot noise or high-frequency brick static. Visual detail lives on landmarks and actors, not the floor.
4. **Toy-like modular shapes:** Hedges, fences, cliffs, and dungeon walls read as crisp beveled modular diorama pieces on the tile grid, paired with organic curved shorelines (never hard rectangles).
5. **One soft light:** One warm upper-left key light (`-14°`), consistent ambient occlusion strips, and grounded contact shadows. Keep post-processing capped at **≤ 3 layers** (grade + soft lightmap + subtle vignette). Weather and time-of-day are restrained per-scene accents, not always-on clutter.
6. **Restrained VFX, zero world-text spam:** Clean, brief, readable hit flashes, knockback dust, and sound. Avoid floating damage-number noise across the battlefield; keep combat readable through silhouette flash, hit-stop, and impact dust.
7. **Minimal HUD & clean viewport:** Prioritize gameplay space (target: hearts, coins, and 2 active item slots; move secondary toggles/settings into Pause; shrink minimap and hide during boss fights).
8. **Consistent scale & crisp actor outline:** One uniform pixel density across all sprites, hero height at **~11–12% of viewport height** (~115–155 px on a 1280 px vertical frame), and a constant 1–2 px dark silhouette outline/rim so actors never blend into grass or sandstone floors.
9. **One camera, real height (Option A 2.5D Diorama):** Every object is viewed from a single 3/4 top-down projection, and every outdoor screen presents 2–3 distinct height tiers with automatic south-facing cliff faces.

---

## 2. Option A — 2.5D Diorama Technical Spec (in 2D Phaser 4.3)

| Layer / Element | Target Value / Spec | Rationale |
| :--- | :--- | :--- |
| **Camera Framing (Zoom)** | Outdoor fields **`1.05×`** (`~1829×1219` world view); Dungeons / Boss Rush **`0.92×`**; Cottages **`1.00×`** | Raises hero from ~6.5% → **~11% of screen height**, eliminates 0.7× downscale softness, and frames cozy toy-box vignettes. |
| **Camera Deadzone & Look-Ahead** | Deadzone `96×64` world px + exponential follow (`rate = 5.5`) + clamped directional look-ahead | Eliminates combat micro-jitter while keeping upcoming cliffs and bosses comfortably visible. |
| **3/4 Projection Angle** | Ground top-down + vertical south faces at uniform **~0.75:1** height-to-tile ratio (`1 tier ≈ 96 px`) | Buildings, cliffs, trees, and dungeon walls share one coherent miniature-camera perspective. |
| **Sun / Shadow Direction** | Single upper-left key light casting soft shadows toward lower-right (`-14°` cast angle, dark AO strip along cliff/wall bases) | Every actor, prop, and cliff tier points the same direction for instant spatial grounding. |
| **Tilt-Shift & Post-FX Cap** | Maximum **3 layers** (color grade + soft lightmap + vignette); depth blur grows smoothly from the hero's focus band (~40% center crisp) via downsampled 2-pass blur (zero diagonal ghosting) | Eliminates double-edged artifacts and keeps text/UI sharp on a non-graded layer. |
| **Foreground Parallax Edge** | Optional edge canopies / foreground cliff lips scrolling at **`1.08×`** camera speed, subtly darkened & softened | Delivers the "peering into a miniature diorama box" depth cue. |
| **Surface-Aware Lights** | Smooth radial-gradient light pools clipped at height-tier edges (no rectangular blobs) | Prevents lower-level torches from bleeding up onto upper cliff plateaus. |

---

## 3. Biome Color Palettes (16–24 Swatches per Biome)

| Biome | Primary Ground | Path / Stone | Water / Accent | Shadow / AO | Focal Accent |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Nova Meadow (Ch. 1)** | `#72b554` / `#5c9c46` | `#d8be92` / `#c2a475` | `#39a9c8` / `#8be8f5` | `#2b4738` | `#ffd45a` (runes), `#4b7bd6` (roofs) |
| **Function Woods (Ch. 2, 6)** | `#4f8f53` / `#3e7445` | `#b89f76` / `#8d7c60` | `#2e8c9e` / `#79e5d2` | `#1f3b2e` | `#6ef2b8` (moss runes) |
| **Alpine Star Crags (Ch. 4, 7)** | `#6e8e78` / `#7d8a96` | `#c8ced6` / `#eef5ff` | `#4688b5` / `#a6e2ff` | `#2a3648` | `#8cd8ff` (star crystals) |
| **Volcanic Forge (Ch. 5)** | `#63504c` / `#493937` | `#876e65` / `#342726` | `#ff7034` / `#ffd257` | `#1d1212` | `#ff9a3c` (forge embers) |
| **Coastal Lagoon (Ch. 9)** | `#69ab69` / `#e8d098` | `#d6b782` / `#c5a46d` | `#2f9cc4` / `#a8f2ff` | `#234552` | `#ffe184` (lanterns) |
| **Astral Sanctum / Abyss (Ch. 8, 10, 11)** | `#d9ceb8` / `#36334d` | `#efe7d8` / `#524c73` | `#6d5ce6` / `#9be7ff` | `#18142b` | `#ffd66b` (gilded marble) |

---

## 4. Phase 1 Visual Acceptance Checklist

Every outdoor reference screen (**Nova Village**, **Field**, **Dungeon Room**, **Boss Arena**) must satisfy:

- [ ] Hero occupies **~11–12%** of viewport height at native framing (no 0.7× downscale blur).
- [ ] At least **2 distinct height tiers** visible on outdoor screens (once baselines are unfrozen).
- [ ] **≤ 3** active post-processing layers; zero doubled/ghosted edges anywhere on screen.
- [ ] Every shadow (actors, cottages, trees, cliffs) points along the same upper-left → lower-right sun angle.
- [ ] Zero floating damage numbers or low-contrast world-space text over gameplay.
- [ ] Decorative scatter count reduced by **~50%** compared to v1.1.0, leaving calm open meadow/path margins.
- [ ] Side-by-side human sign-off on all 4 reference screenshots.
