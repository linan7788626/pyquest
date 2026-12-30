#!/usr/bin/env python3
"""Export web-optimized Soft-Fantasy VFX, Diorama & Overworld Terrain textures into public/vfx/.

Reads strictly read-only from the external `soft-fantasy-arpg-assets` repo
(override via PYQUEST_ASSET_ROOT env var). Never writes outside this repo.
"""

from pathlib import Path
import os
import sys
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
ASSET_ROOT = Path(os.environ.get(
    "PYQUEST_ASSET_ROOT",
    str(REPO_ROOT.parent / "soft-fantasy-arpg-assets"),
))
OUT_DIR = REPO_ROOT / "public" / "vfx"
OUT_DIR.mkdir(parents=True, exist_ok=True)

VFX_DIR = ASSET_ROOT / "Assets" / "NLI_SoftFantasy_ARPG" / "Sprites" / "VFX" / "Static_Elements"
ENV_DIR = ASSET_ROOT / "Assets" / "NLI_SoftFantasy_ARPG" / "Sprites" / "Environment"
TERRAIN_DIR = ENV_DIR / "Terrain_Samples"
NATURE_DIR = ENV_DIR / "Nature_And_Props"
KIT_DIR = ASSET_ROOT / "Assets" / "NLI_Prototype_Kit" / "Sprites"


def ensure_rgba(img: Image.Image) -> Image.Image:
    """Convert to RGBA; if opaque white background detected, soft-key it out cleanly."""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    corners = np.stack([arr[0, 0], arr[0, -1], arr[-1, 0], arr[-1, -1]])
    min_alpha = arr[:, :, 3].min()
    if min_alpha > 250 and corners[:, :3].mean() > 240:
        dist = np.linalg.norm(255.0 - arr[:, :, :3], axis=2)
        alpha = np.clip((dist - 12.0) / 48.0, 0.0, 1.0) * 255.0
        arr[:, :, 3] = alpha
        rgba = Image.fromarray(arr.astype(np.uint8), "RGBA")
    return rgba


def trim_and_pad_square(img: Image.Image, size: int, pad_ratio: float = 0.05) -> Image.Image:
    rgba = ensure_rgba(img)
    alpha = rgba.getchannel("A")
    bbox = alpha.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    w, h = rgba.size
    side = int(max(w, h) * (1.0 + pad_ratio * 2))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(rgba, ((side - w) // 2, (side - h) // 2))
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def make_seamless_quilt(strip: Image.Image, size: int = 512, seed: int = 42, patch_r: int = 116, count: int = 64) -> Image.Image:
    """Synthesize a 100% seamless organic 2D tile from a flat painterly strip via toroidal feathered stamps."""
    rng = np.random.default_rng(seed)
    src = np.asarray(strip.convert("RGB"), dtype=np.float32)
    sh, sw, _ = src.shape
    pr = min(patch_r, sh // 2 - 2, sw // 2 - 2)
    diam = pr * 2

    # Smooth circular raised-cosine stamp mask (1 in center, 0 at radius pr)
    yy, xx = np.mgrid[-pr:pr, -pr:pr]
    rr = np.hypot(xx, yy) / pr
    mask = np.clip(1.0 - rr, 0.0, 1.0)
    mask = (mask * mask * (3.0 - 2.0 * mask))[:, :, None]

    # Seed canvas with smooth toroidal average color so no pixel ever has zero weight
    mean_rgb = src.mean(axis=(0, 1), keepdims=True)
    acc = np.broadcast_to(mean_rgb * 0.05, (size, size, 3)).copy()
    wsum = np.full((size, size, 1), 0.05, dtype=np.float32)

    # Stratified grid + jitter ensures full even coverage across the entire 512x512 torus
    grid_n = int(np.ceil(np.sqrt(count)))
    step = size / grid_n
    for gy in range(grid_n):
        for gx in range(grid_n):
            cx = int((gx + 0.5) * step + rng.uniform(-step * 0.35, step * 0.35)) % size
            cy = int((gy + 0.5) * step + rng.uniform(-step * 0.35, step * 0.35)) % size
            sx = int(rng.integers(0, sw - diam))
            sy = int(rng.integers(0, sh - diam))
            patch = src[sy:sy + diam, sx:sx + diam]
            if rng.random() < 0.5:
                patch = patch[:, ::-1, :]

            # Stamp onto torus (wrapping cleanly across 0/size boundaries)
            ys = (np.arange(diam) + cy - pr) % size
            xs = (np.arange(diam) + cx - pr) % size
            acc[np.ix_(ys, xs)] += patch * mask
            wsum[np.ix_(ys, xs)] += mask

    out = np.clip(acc / wsum, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGB")


def make_seamless_horizontal_rgba(img: Image.Image, width: int = 512, height: int = 256, blend_frac: float = 0.24) -> Image.Image:
    """Make an RGBA horizontal strip (e.g., grassy cliff bank) seamlessly tileable left-to-right."""
    im = img.convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32)

    x = np.linspace(0, 1, width, endpoint=False)
    wx = np.minimum(np.clip(x / blend_frac, 0, 1), np.clip((1 - x) / blend_frac, 0, 1))
    wx = (0.5 - 0.5 * np.cos(np.pi * wx))[None, :, None]

    rolled = np.roll(arr, width // 2, axis=1)
    w_r = np.roll(wx, width // 2, axis=1)
    out = np.clip((arr * wx + rolled * w_r) / (wx + w_r + 1e-6), 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def export_rgba(src: Path, dst_name: str, size: int = 256, crop_tight: bool = True) -> Path:
    if not src.exists():
        raise FileNotFoundError(f"Missing source asset: {src}")
    with Image.open(src) as img:
        out = trim_and_pad_square(img, size) if crop_tight else ensure_rgba(img).resize((size, size), Image.Resampling.LANCZOS)
        dst = OUT_DIR / dst_name
        out.save(dst, "PNG", optimize=True)
        return dst


def export_jpg(src: Path, dst_name: str, size: tuple[int, int], quality: int = 86) -> Path:
    if not src.exists():
        raise FileNotFoundError(f"Missing source asset: {src}")
    with Image.open(src) as img:
        out = img.convert("RGB").resize(size, Image.Resampling.LANCZOS)
        dst = OUT_DIR / dst_name
        out.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)
        return dst


def export_portal_vortex(src: Path, dst_name: str, size: int = 256) -> Path:
    if not src.exists():
        raise FileNotFoundError(f"Missing source asset: {src}")
    with Image.open(src) as img:
        rgba = img.convert("RGBA")
        w, h = rgba.size
        crop = rgba.crop((int(w * 0.37), int(h * 0.32), int(w * 0.65), int(h * 0.66)))
        side = min(crop.size)
        cx, cy = crop.size[0] // 2, crop.size[1] // 2
        sq = crop.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
        sq = sq.resize((size, size), Image.Resampling.LANCZOS)

        arr = np.asarray(sq, dtype=np.float32)
        yy, xx = np.mgrid[0:size, 0:size]
        r = np.hypot((xx - size * 0.5) / (size * 0.5), (yy - size * 0.5) / (size * 0.5))
        mask = np.clip((1.0 - r) / 0.28, 0.0, 1.0)
        mask = mask * mask * (3.0 - 2.0 * mask)
        arr[:, :, 3] = np.minimum(arr[:, :, 3], mask * 255.0)
        out = Image.fromarray(arr.astype(np.uint8), "RGBA")
        dst = OUT_DIR / dst_name
        out.save(dst, "PNG", optimize=True)
        return dst


def make_seamless_tile(img: Image.Image, size: int = 512, blend_frac: float = 0.24) -> Image.Image:
    """Turn an already-square painterly texture into a seamless 2D wrap-tile via toroidal cosine crossfade."""
    sq = img.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    arr = np.asarray(sq, dtype=np.float32)
    y = np.linspace(0, 1, size, endpoint=False)
    x = np.linspace(0, 1, size, endpoint=False)
    wx = np.minimum(np.clip(x / blend_frac, 0, 1), np.clip((1 - x) / blend_frac, 0, 1))
    wy = np.minimum(np.clip(y / blend_frac, 0, 1), np.clip((1 - y) / blend_frac, 0, 1))
    wx = 0.5 - 0.5 * np.cos(np.pi * wx)
    wy = 0.5 - 0.5 * np.cos(np.pi * wy)
    w = (wy[:, None] * wx[None, :])[:, :, None]
    rolled = np.roll(np.roll(arr, size // 2, axis=0), size // 2, axis=1)
    w_rolled = np.roll(np.roll(w, size // 2, axis=0), size // 2, axis=1)
    roll_x = np.roll(arr, size // 2, axis=1)
    w_rx = np.roll(w, size // 2, axis=1)
    roll_y = np.roll(arr, size // 2, axis=0)
    w_ry = np.roll(w, size // 2, axis=0)
    out = np.clip((arr * w + rolled * w_rolled + roll_x * w_rx + roll_y * w_ry) / (w + w_rolled + w_rx + w_ry + 1e-6), 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGB")


def export_overworld_terrains() -> list[Path]:
    """Synthesize seamless painterly grass, forest, dirt, cobble, water & shoreline cliff bank."""
    saved: list[Path] = []

    # 1. Sunlit painterly meadow grass (toroidal quilt from Terrain_R1_C1 top grass + R3_C5 blade foliage)
    with Image.open(TERRAIN_DIR / "Terrain_R1_C1.png") as g1, Image.open(TERRAIN_DIR / "Terrain_R3_C5.png") as g2:
        w, h = g1.size
        strip = g1.convert("RGB").crop((int(w * 0.04), int(h * 0.04), int(w * 0.96), int(h * 0.42)))
        base_meadow = make_seamless_quilt(strip, size=512, seed=101, patch_r=112, count=64)
        foliage = make_seamless_tile(g2.convert("RGB").crop((32, 32, g2.width - 32, g2.height - 32)), 512, 0.25)
        m_arr = (0.76 * np.asarray(base_meadow, np.float32) + 0.24 * np.asarray(foliage, np.float32)).astype(np.uint8)
        dst = OUT_DIR / "terrain_meadow.jpg"
        Image.fromarray(m_arr, "RGB").save(dst, "JPEG", quality=86, optimize=True, progressive=True)
        saved.append(dst)

    # 2. Woodland forest moss-grass (toroidal quilt from Terrain_R1_C3 upper meadow)
    with Image.open(TERRAIN_DIR / "Terrain_R1_C3.png") as f1:
        w, h = f1.size
        strip = f1.convert("RGB").crop((int(w * 0.04), int(h * 0.04), int(w * 0.96), int(h * 0.46)))
        out = make_seamless_quilt(strip, size=512, seed=202, patch_r=118, count=64)
        dst = OUT_DIR / "terrain_forest.jpg"
        out.save(dst, "JPEG", quality=86, optimize=True, progressive=True)
        saved.append(dst)

    # 3. Warm pebble-dappled sandy dirt path (toroidal quilt from Terrain_R1_C2 upper dirt)
    with Image.open(TERRAIN_DIR / "Terrain_R1_C2.png") as d1:
        w, h = d1.size
        strip = d1.convert("RGB").crop((int(w * 0.04), int(h * 0.04), int(w * 0.96), int(h * 0.48)))
        out = make_seamless_quilt(strip, size=512, seed=303, patch_r=118, count=64)
        dst = OUT_DIR / "terrain_dirt.jpg"
        out.save(dst, "JPEG", quality=86, optimize=True, progressive=True)
        saved.append(dst)

    # 4. Warm rounded flagstones / cobblestones (Terrain_R2_C1)
    with Image.open(TERRAIN_DIR / "Terrain_R2_C1.png") as c1:
        out = make_seamless_tile(c1.convert("RGB").crop((16, 16, c1.width - 16, c1.height - 16)), 512, 0.24)
        dst = OUT_DIR / "terrain_cobble.jpg"
        out.save(dst, "JPEG", quality=85, optimize=True, progressive=True)
        saved.append(dst)

    # 5. Sparkling turquoise hand-painted water caustics (Terrain_R2_C2)
    with Image.open(TERRAIN_DIR / "Terrain_R2_C2.png") as w1:
        out = make_seamless_tile(w1.convert("RGB").crop((16, 16, w1.width - 16, w1.height - 16)), 512, 0.24)
        dst = OUT_DIR / "terrain_water.jpg"
        out.save(dst, "JPEG", quality=86, optimize=True, progressive=True)
        saved.append(dst)

    # 6. Seamless horizontal overhanging grassy-rock cliff bank (from Terrain_R1_C1 y: [36%, 98%])
    # Top 22% fades alpha smoothly into meadow grass so it NEVER forms a harsh rectangular top line;
    # bottom 12% softens gently into pond water foam.
    with Image.open(TERRAIN_DIR / "Terrain_R1_C1.png") as b1:
        w, h = b1.size
        crop = b1.convert("RGBA").crop((0, int(h * 0.36), w, int(h * 0.98)))
        bank = make_seamless_horizontal_rgba(crop, 512, 224, 0.24)
        arr = np.asarray(bank, dtype=np.float32)
        bh = arr.shape[0]
        yy = np.linspace(0, 1, bh)
        # Smooth alpha ramp on top 22% and bottom 10%
        top_a = np.clip(yy / 0.22, 0.0, 1.0)
        top_a = top_a * top_a * (3.0 - 2.0 * top_a)
        bot_a = np.clip((1.0 - yy) / 0.10, 0.0, 1.0)
        bot_a = bot_a * bot_a * (3.0 - 2.0 * bot_a)
        arr[:, :, 3] = arr[:, :, 3] * (top_a * bot_a)[:, None]
        dst = OUT_DIR / "terrain_cliff_bank.png"
        Image.fromarray(arr.astype(np.uint8), "RGBA").save(dst, "PNG", optimize=True)
        saved.append(dst)

    # 7. Hand-painted meadow flower & mossy boulder ground decals (128x128 RGBA)
    saved.append(export_rgba(NATURE_DIR / "Flowers_Yellow.png", "decal_flower_yellow.png", 128))
    saved.append(export_rgba(NATURE_DIR / "Flowers_Pink.png", "decal_flower_pink.png", 128))
    saved.append(export_rgba(NATURE_DIR / "White_Flowers.png", "decal_flower_white.png", 128))
    saved.append(export_rgba(NATURE_DIR / "Rocks_02.png", "decal_rock_moss.png", 160))
    saved.append(export_rgba(NATURE_DIR / "Rock_01.png", "decal_rock_small.png", 128))

    return saved


def main() -> None:
    if not ASSET_ROOT.exists():
        print(f"ERROR: Asset root not found: {ASSET_ROOT}", file=sys.stderr)
        sys.exit(1)

    outputs: list[Path] = []
    # 1. Painterly VFX sprites (256x256 RGBA)
    outputs.append(export_rgba(VFX_DIR / "Gold_Sweep.png", "gold_sweep.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Blue_Sweep.png", "blue_sweep.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Gold_Ring.png", "gold_ring.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Dust_Cloud.png", "dust_cloud.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Smoke_Small.png", "smoke_small.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Star_Sparks_02.png", "star_sparks.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Ice_Splash.png", "ice_splash.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Fire_Burst_01.png", "fire_burst.png", 256))
    outputs.append(export_rgba(VFX_DIR / "Ground_Impact.png", "ground_impact.png", 256))
    outputs.append(export_portal_vortex(KIT_DIR / "Arena_Portal.png", "portal_vortex.png", 256))

    # 2. Diorama Dungeon Surface & Decor Textures
    outputs.append(export_jpg(KIT_DIR / "Floor_Diorama_v6.jpg", "floor_diorama.jpg", (512, 512), 86))
    outputs.append(export_jpg(KIT_DIR / "Wall_Face_Diorama_v6.jpg", "wall_face.jpg", (512, 288), 86))
    outputs.append(export_jpg(KIT_DIR / "Wall_Cap_Diorama_v6.jpg", "wall_cap.jpg", (512, 512), 86))
    outputs.append(export_rgba(KIT_DIR / "Floor_Rug_Royal.png", "floor_rug.png", 384, crop_tight=True))
    outputs.append(export_rgba(KIT_DIR / "Wall_Banner_Blue.png", "wall_banner.png", 256, crop_tight=True))

    # 3. Seamless Overworld Terrain Materials, Cliff Bank & Ground Decals
    outputs.extend(export_overworld_terrains())

    total = 0
    for p in outputs:
        sz = p.stat().st_size
        total += sz
        with Image.open(p) as im:
            a_info = ""
            if im.mode == "RGBA":
                mn, mx = im.getchannel("A").getextrema()
                a_info = f" alpha=[{mn},{mx}]"
            print(f"  {p.name:<24s} {im.size[0]}x{im.size[1]} {im.mode:<4s} {sz/1024:6.1f} KB{a_info}")
    print(f"TOTAL exported to {OUT_DIR}: {total/1024:.1f} KB ({len(outputs)} files)")


if __name__ == "__main__":
    main()
