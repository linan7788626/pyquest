#!/usr/bin/env python3
"""Generate flat, rock-free, seamlessly tileable Village terrain_grass.png and
terrain_path.png (1024x1024) from the clean flat NLI ground assets
(public/nli-preview/grass.png and public/nli-preview/path.png).

Why:
  The original run/ground/terrain_grass.png and terrain_path.png were cropped
  from island/cliff tiles (Terrain_R1_C1 / R1_C2 [200:1050]) whose lower halves
  contained rocky cliff faces, causing horizontal brown cliff bands across open
  Village meadows and roads. Meanwhile public/nli-preview/grass.png and path.png
  already hold clean, flat NLI meadow grass and warm sandy dirt textures.

Method:
  1. Extract clean un-mirrored quadrants from grass.png and path.png so no
     2x2 kaleidoscope symmetry survives.
  2. Color-grade each source to match Village's soft sage-olive grass and warm
     sandy-path palette (matching the cliff grass lip, trees, castle, and elder).
  3. Toroidally synthesize a 1024x1024 tile via smooth raised-cosine overlapping
     patches at deterministic seeds (fixed RNG) so left/right and top/bottom
     edges wrap seamlessly with zero cliff bands and zero visible repeat grid.
  4. Update terrain_grass.png and terrain_path.png entries in manifest.json.
"""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
NLI_DIR = ROOT / "public" / "nli-preview"
GROUND_DIR = NLI_DIR / "run" / "ground"
MANIFEST = NLI_DIR / "manifest.json"


def grade_image(img: Image.Image, *, color: float, brightness: float,
                blend: tuple[int, int, int], blend_a: float) -> Image.Image:
    rgb = img.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(color)
    rgb = ImageEnhance.Brightness(rgb).enhance(brightness)
    arr = np.asarray(rgb, dtype=np.float32)
    tint = np.array(blend, dtype=np.float32)[None, None, :]
    arr = arr * (1.0 - blend_a) + tint * blend_a
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")


def cosine_window(size: int) -> np.ndarray:
    """Smooth 2-D raised-cosine window (zero at border, 1 at center)."""
    t = np.linspace(0.0, np.pi, size, dtype=np.float32)
    w1d = np.sin(t) ** 2
    return np.outer(w1d, w1d)


def synthesize_seamless(source_rgb: np.ndarray, out_size: int, patch_size: int,
                        n_patches: int, seed: int,
                        rotations: tuple[int, ...] = (0, 1, 2, 3)) -> np.ndarray:
    """Toroidally blend randomly sampled patches from source_rgb into a seamless
    out_size x out_size texture with normalized raised-cosine weights."""
    rng = np.random.default_rng(seed)
    sh, sw, _ = source_rgb.shape
    ps = min(patch_size, sh, sw)
    win = cosine_window(ps)[:, :, None]

    # Seed base with a gentle tile average so every pixel has non-zero support.
    mean_col = source_rgb.mean(axis=(0, 1), keepdims=True)
    accum = np.broadcast_to(mean_col, (out_size, out_size, 3)).astype(np.float64) * 1e-4
    weights = np.full((out_size, out_size, 1), 1e-4, dtype=np.float64)

    # Regular jittered grid first (guarantees uniform coverage across entire canvas),
    # followed by random organic overlays to break any residual grid rhythm.
    grid_n = max(4, int(round(out_size / (ps * 0.45))))
    step = out_size / grid_n
    placements = []
    for gy in range(grid_n):
        for gx in range(grid_n):
            ox = int(round((gx + rng.uniform(-0.35, 0.35)) * step)) % out_size
            oy = int(round((gy + rng.uniform(-0.35, 0.35)) * step)) % out_size
            placements.append((ox, oy))
    for _ in range(n_patches):
        placements.append((int(rng.integers(0, out_size)), int(rng.integers(0, out_size))))

    idx_y = np.arange(ps)
    idx_x = np.arange(ps)
    for ox, oy in placements:
        sy = int(rng.integers(0, sh - ps + 1))
        sx = int(rng.integers(0, sw - ps + 1))
        patch = source_rgb[sy:sy + ps, sx:sx + ps]
        k = int(rng.choice(rotations))
        if k:
            patch = np.rot90(patch, k)
        if rng.random() < 0.5:
            patch = patch[:, ::-1]
        yy = (oy + idx_y) % out_size
        xx = (ox + idx_x) % out_size
        accum[np.ix_(yy, xx)] += patch * win
        weights[np.ix_(yy, xx)] += win

    out = accum / weights
    return np.clip(np.round(out), 0, 255).astype(np.uint8)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_seamless(arr: np.ndarray, label: str) -> None:
    lr_diff = float(np.abs(arr[:, 0, :].astype(np.float32) - arr[:, -1, :].astype(np.float32)).mean())
    tb_diff = float(np.abs(arr[0, :, :].astype(np.float32) - arr[-1, :, :].astype(np.float32)).mean())
    print(f"[{label}] shape={arr.shape} mean_rgb={arr.mean(axis=(0, 1)).round(1).tolist()} "
          f"edge_diff(LR={lr_diff:.2f}, TB={tb_diff:.2f})")


def main() -> None:
    # 1. Flat seamless Village grass:
    #    Use the clean upper-left un-mirrored quadrant of grass.png (248x248, zero mirror axis)
    #    graded to match Village's muted sage-olive meadow (#7d9258 / cliff grass lip harmony).
    grass_src = Image.open(NLI_DIR / "grass.png").convert("RGB").crop((0, 0, 248, 248))
    grass_graded = grade_image(
        grass_src,
        color=0.68,
        brightness=0.88,
        blend=(125, 146, 88),
        blend_a=0.22,
    )
    grass_arr = synthesize_seamless(
        np.asarray(grass_graded, dtype=np.float32),
        out_size=1024,
        patch_size=192,
        n_patches=120,
        seed=20261210,
    )
    verify_seamless(grass_arr, "terrain_grass")
    grass_out = GROUND_DIR / "terrain_grass.png"
    Image.fromarray(grass_arr, mode="RGB").save(grass_out, optimize=True)

    # 2. Flat seamless Village sandy path:
    #    Use the clean upper-left un-mirrored quadrant of path.png (240x240, avoiding the
    #    centerline doubled pebbles), graded to warm Village sand (#baa374).
    path_src = Image.open(NLI_DIR / "path.png").convert("RGB").crop((0, 0, 240, 240))
    path_graded = grade_image(
        path_src,
        color=0.78,
        brightness=0.95,
        blend=(194, 166, 118),
        blend_a=0.14,
    )
    path_arr = synthesize_seamless(
        np.asarray(path_graded, dtype=np.float32),
        out_size=1024,
        patch_size=184,
        n_patches=120,
        seed=20261211,
    )
    verify_seamless(path_arr, "terrain_path")
    path_out = GROUND_DIR / "terrain_path.png"
    Image.fromarray(path_arr, mode="RGB").save(path_out, optimize=True)

    # 3. Update manifest.json hashes and provenance notes.
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    files = manifest["terrain_cliffs"]["files"]
    files["terrain_grass.png"]["sha256"] = sha256_file(grass_out)
    files["terrain_grass.png"]["size"] = [1024, 1024]
    files["terrain_grass.png"]["source"] = "public/nli-preview/grass.png flat quadrant [0, 0, 248, 248]"
    files["terrain_grass.png"]["transform"] = (
        "flat seamless 1024x1024 toroidal patch synthesis (seed=20261210) + "
        "grade(color=0.68, brightness=0.88, blend=(125,146,88), blend_a=0.22); "
        "removes cliff-band artifact from Terrain_R1_C1"
    )
    files["terrain_path.png"]["sha256"] = sha256_file(path_out)
    files["terrain_path.png"]["size"] = [1024, 1024]
    files["terrain_path.png"]["source"] = "public/nli-preview/path.png flat quadrant [0, 0, 240, 240]"
    files["terrain_path.png"]["transform"] = (
        "flat seamless 1024x1024 toroidal patch synthesis (seed=20261211) + "
        "grade(color=0.78, brightness=0.95, blend=(194,166,118), blend_a=0.14); "
        "removes cliff-band artifact from Terrain_R1_C2"
    )
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Updated manifest.json successfully.")


if __name__ == "__main__":
    main()
