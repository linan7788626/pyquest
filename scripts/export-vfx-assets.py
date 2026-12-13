#!/usr/bin/env python3
"""Export web-optimized Soft-Fantasy VFX & Diorama surface textures into public/vfx/.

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
KIT_DIR = ASSET_ROOT / "Assets" / "NLI_Prototype_Kit" / "Sprites"


def ensure_rgba(img: Image.Image) -> Image.Image:
    """Convert to RGBA; if opaque white background detected, soft-key it out cleanly."""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    corners = np.stack([arr[0, 0], arr[0, -1], arr[-1, 0], arr[-1, -1]])
    min_alpha = arr[:, :, 3].min()
    if min_alpha > 250 and corners[:, :3].mean() > 240:
        # Solid white background fallback (only if PNG lacked real transparency)
        dist = np.linalg.norm(255.0 - arr[:, :, :3], axis=2)
        alpha = np.clip((dist - 12.0) / 48.0, 0.0, 1.0) * 255.0
        arr[:, :, 3] = alpha
        rgba = Image.fromarray(arr.astype(np.uint8), "RGBA")
    return rgba


def trim_and_pad_square(img: Image.Image, size: int, pad_ratio: float = 0.05) -> Image.Image:
    """Crop tightly to non-transparent content, center in a square canvas, and resize."""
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
    """Extract the glowing swirling blue vortex from the interior of Arena_Portal.png."""
    if not src.exists():
        raise FileNotFoundError(f"Missing source asset: {src}")
    with Image.open(src) as img:
        rgba = img.convert("RGBA")
        w, h = rgba.size
        # Inner swirl sits roughly at x: [0.37, 0.65], y: [0.30, 0.68]
        crop = rgba.crop((int(w * 0.37), int(h * 0.32), int(w * 0.65), int(h * 0.66)))
        side = min(crop.size)
        cx, cy = crop.size[0] // 2, crop.size[1] // 2
        sq = crop.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
        sq = sq.resize((size, size), Image.Resampling.LANCZOS)

        arr = np.asarray(sq, dtype=np.float32)
        yy, xx = np.mgrid[0:size, 0:size]
        r = np.hypot((xx - size * 0.5) / (size * 0.5), (yy - size * 0.5) / (size * 0.5))
        # Smooth radial feather so it spins seamlessly as a circular magic vortex
        mask = np.clip((1.0 - r) / 0.28, 0.0, 1.0)
        mask = mask * mask * (3.0 - 2.0 * mask)
        arr[:, :, 3] = np.minimum(arr[:, :, 3], mask * 255.0)
        out = Image.fromarray(arr.astype(np.uint8), "RGBA")
        dst = OUT_DIR / dst_name
        out.save(dst, "PNG", optimize=True)
        return dst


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

    total = 0
    for p in outputs:
        sz = p.stat().st_size
        total += sz
        with Image.open(p) as im:
            a_info = ""
            if im.mode == "RGBA":
                mn, mx = im.getchannel("A").getextrema()
                a_info = f" alpha=[{mn},{mx}]"
            print(f"  {p.name:<20s} {im.size[0]}x{im.size[1]} {im.mode:<4s} {sz/1024:6.1f} KB{a_info}")
    print(f"TOTAL exported to {OUT_DIR}: {total/1024:.1f} KB ({len(outputs)} files)")


if __name__ == "__main__":
    main()
