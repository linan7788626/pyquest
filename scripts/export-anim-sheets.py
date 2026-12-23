#!/usr/bin/env python3
"""Export full-color 32-bit RGBA Soft-Fantasy actor animations (P1 + P2.1),
certified v0.17.0 overworld/dungeon terrain tiles, 9-slice autotiles, P0.3
dungeon extensions, painted VFX/HUD icons & harmonized diorama props.

Reads strictly read-only from the external `soft-fantasy-arpg-assets` repo
(override via PYQUEST_ASSET_ROOT env var). Never writes outside this repo.
Keeps frozen TS / NLI_REQUIRED_KEYS contracts in public/nli-preview/ untouched.
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
ASSET_ROOT = Path(os.environ.get(
    "PYQUEST_ASSET_ROOT",
    str(REPO_ROOT.parent / "soft-fantasy-arpg-assets"),
))
KIT_ROOT = ASSET_ROOT / "Assets" / "NLI_Prototype_Kit"
SF_SPRITES = ASSET_ROOT / "Assets" / "NLI_SoftFantasy_ARPG" / "Sprites"
OUT_DIR = REPO_ROOT / "public" / "anim"
VFX_DIR = REPO_ROOT / "public" / "vfx"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VFX_DIR.mkdir(parents=True, exist_ok=True)

HERO_CELL = 192
HERO_FOOT_X = 96
HERO_FOOT_Y = 136
HERO_SCALE_MULT = 0.94

ENEMY_CELL = 192
ENEMY_FOOT_X = 96
ENEMY_FOOT_Y = 134

BOSS_CELL = 256
BOSS_FOOT_X = 128
BOSS_FOOT_Y = 216


def place_calibrated_frame(
    src_img: Image.Image,
    rect: list[int],
    pivot: list[float],
    scale: float,
    cell: int,
    foot_x: int,
    foot_y: int,
) -> Image.Image:
    x, y, w, h = rect
    crop = src_img.convert("RGBA").crop((x, y, x + w, y + h))
    tw = max(1, round(w * scale))
    th = max(1, round(h * scale))
    resized = crop.resize((tw, th), Image.Resampling.LANCZOS)

    px = round(pivot[0] * tw)
    py = round(pivot[1] * th)
    dx = foot_x - px
    dy = foot_y - py

    frame = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
    frame.paste(resized, (dx, dy), resized)
    return frame


def synthesize_hero_breathe_frame(
    src_img: Image.Image,
    rect: list[int],
    pivot: list[float],
    scale: float,
    cell: int,
    foot_x: int,
    foot_y: int,
    breath: float,
) -> Image.Image:
    """Synthesize a 6x-supersampled anatomically-grounded chibi breathing pose from Hero_Idle_Four.

    - Boots & ankles (t_y >= 0.84) stay 100% locked on the ground (zero sideways sliding).
    - Torso, shoulders, cape & shield (0.43..0.84) gently rise and expand symmetrically around pivot_x.
    - Rigid metal helmet, visor & crescent crest (t_y < 0.43) translate cleanly with zero distortion.
    - Uniform padded canvas guarantees identical integer placement across all 4 breath poses.
    """
    x, y, w, h = rect
    pad = 24
    pw = w + 2 * pad
    ph = h + 2 * pad
    crop = src_img.convert("RGBA").crop((x, y, x + w, y + h))
    padded = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    padded.paste(crop, (pad, pad))
    piv_pad = [(pad + pivot[0] * w) / pw, (pad + pivot[1] * h) / ph]

    if breath <= 1e-6:
        return place_calibrated_frame(padded, [0, 0, pw, ph], piv_pad, scale, cell, foot_x, foot_y)

    arr = np.asarray(padded, dtype=np.float32)
    alpha = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * alpha, alpha], axis=2)

    yy = np.arange(ph, dtype=np.float32)[:, None]
    xx = np.arange(pw, dtype=np.float32)[None, :]
    t_y = (yy - pad) / max(1.0, float(h - 1))

    # C1 smoothstep vertical lift: 0 at boots (t_y >= 0.84), constant rigid lift for helmet (t_y <= 0.43)
    u = np.clip((0.84 - t_y) / (0.84 - 0.43), 0.0, 1.0)
    s_u = u * u * (3.0 - 2.0 * u)
    lift_y = (5.8 * breath) * s_u + (0.85 * breath) * np.sin(math.pi * u)

    # Gentle symmetric ribcage/cape swell centered on the chest band's alpha center of mass (zero horizontal drift!)
    v = np.clip((t_y - 0.42) / (0.82 - 0.42), 0.0, 1.0)
    in_chest = (t_y >= 0.42) & (t_y <= 0.82)
    expand_x = np.where(in_chest, (0.018 * breath) * 0.5 * (1.0 - np.cos(2.0 * math.pi * v)), 0.0)

    chest_a = alpha[:, :, 0] * in_chest
    cx = float((xx * chest_a).sum() / chest_a.sum()) if chest_a.sum() > 1e-3 else (pad + pivot[0] * w)
    src_y = np.broadcast_to(yy + lift_y, (ph, pw))
    src_x = cx + (xx - cx) / (1.0 + expand_x)

    x0 = np.floor(src_x).astype(np.int32)
    y0 = np.floor(src_y).astype(np.int32)
    fx = (src_x - x0)[:, :, None]
    fy = (src_y - y0)[:, :, None]

    def sample(ix: np.ndarray, iy: np.ndarray) -> np.ndarray:
        valid = (ix >= 0) & (ix < pw) & (iy >= 0) & (iy < ph)
        cx_i = np.clip(ix, 0, pw - 1)
        cy_i = np.clip(iy, 0, ph - 1)
        out = premul[cy_i, cx_i]
        return np.where(valid[:, :, None], out, 0.0)

    top = sample(x0, y0) * (1.0 - fx) + sample(x0 + 1, y0) * fx
    bot = sample(x0, y0 + 1) * (1.0 - fx) + sample(x0 + 1, y0 + 1) * fx
    res_premul = top * (1.0 - fy) + bot * fy

    res_a = res_premul[:, :, 3:4]
    safe_a = np.where(res_a > 1e-4, res_a, 1.0)
    res_rgb = np.where(res_a > 1e-4, res_premul[:, :, :3] / safe_a, 0.0)
    out_rgba = np.concatenate([
        np.clip(np.rint(res_rgb), 0, 255),
        np.clip(np.rint(res_a * 255.0), 0, 255),
    ], axis=2).astype(np.uint8)

    warped = Image.fromarray(out_rgba, mode="RGBA")
    return place_calibrated_frame(warped, [0, 0, pw, ph], piv_pad, scale, cell, foot_x, foot_y)


def place_catalog_frame(
    src_img: Image.Image,
    rect: list[int],
    pivot: list[float],
    cell_w: int,
    cell_h: int,
    target_h: int,
    anchor_x: int,
    anchor_y: int,
    max_w_ratio: float = 0.88,
    center_vertical: bool = False,
    y_lift: int = 0,
) -> Image.Image:
    x, y, w, h = rect
    crop = src_img.convert("RGBA").crop((x, y, x + w, y + h))
    max_w = int(cell_w * max_w_ratio)
    s = min(target_h / max(1, h), max_w / max(1, w))
    tw = max(1, round(w * s))
    th = max(1, round(h * s))
    resized = crop.resize((tw, th), Image.Resampling.LANCZOS)

    frame = Image.new("RGBA", (cell_w, cell_h), (0, 0, 0, 0))
    if center_vertical:
        dx = anchor_x - tw // 2
        dy = (cell_h - th) // 2 - y_lift
    else:
        px = round(pivot[0] * tw)
        py = round(pivot[1] * th)
        dx = anchor_x - px
        dy = anchor_y - py - y_lift
    frame.paste(resized, (dx, dy), resized)
    return frame


def normalize_rgba_image(
    rgba: Image.Image,
    cell: int,
    target_h: int,
    foot_x: int,
    foot_y: int,
    center_vertical: bool = False,
    flip_x: bool = False,
    max_w_ratio: float = 0.86,
    y_lift: int = 0,
) -> Image.Image:
    im = rgba.convert("RGBA")
    if flip_x:
        im = ImageOps.mirror(im)
    # Threshold alpha > 24 when measuring bbox so faint outer glow/shadow pixels never shrink legacy poses!
    solid_mask = im.getchannel("A").point(lambda a: 255 if a > 24 else 0)
    bbox = solid_mask.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    max_w = int(cell * max_w_ratio)
    s = min(target_h / max(1, h), max_w / max(1, w))
    tw = max(1, round(w * s))
    th = max(1, round(h * s))
    resized = im.resize((tw, th), Image.Resampling.LANCZOS)
    frame = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
    dx = foot_x - tw // 2
    dy = (cell - th) // 2 if center_vertical else (foot_y - th - y_lift)
    frame.paste(resized, (dx, dy), resized)
    return frame


def normalize_pose_frame(
    path: Path,
    cell: int,
    target_h: int,
    foot_x: int,
    foot_y: int,
    center_vertical: bool = False,
    flip_x: bool = False,
    max_w_ratio: float = 0.86,
    y_lift: int = 0,
) -> Image.Image:
    with Image.open(path) as im:
        return normalize_rgba_image(
            im, cell, target_h, foot_x, foot_y,
            center_vertical=center_vertical, flip_x=flip_x,
            max_w_ratio=max_w_ratio, y_lift=y_lift,
        )


def load_catalog_sheet_frames(
    sheets_by_id: dict,
    sheet_id: str,
    cell: int,
    target_h: int,
    foot_x: int,
    foot_y: int,
    max_w_ratio: float = 0.86,
    lifts: list[int] | None = None,
    center_vertical: bool = False,
    uniform_scale: float | None = None,
) -> list[Image.Image]:
    """Load calibrated RGBA frames directly from official soft-fantasy-arpg-assets animSheets.

    When `uniform_scale` is provided, every frame in the sheet uses that exact scale
    (derived from `sprite-catalog.json` `pixelScale`), preventing extended weapons/limbs
    from shrinking the character's head/body on attack frames!
    """
    sh = sheets_by_id[sheet_id]
    with Image.open(ASSET_ROOT / sh["file"]) as im:
        if uniform_scale is not None:
            out: list[Image.Image] = []
            for i, fr in enumerate(sh["frames"]):
                lift = lifts[i] if lifts and i < len(lifts) else 0
                out.append(place_calibrated_frame(
                    im, fr["rect"], fr["pivot"], uniform_scale,
                    cell, foot_x, foot_y - lift,
                ))
            return out
        return [
            place_catalog_frame(
                im, fr["rect"], fr["pivot"],
                cell, cell, target_h, foot_x, foot_y,
                max_w_ratio=max_w_ratio,
                center_vertical=center_vertical,
                y_lift=(lifts[i] if lifts and i < len(lifts) else 0),
            )
            for i, fr in enumerate(sh["frames"])
        ]


def save_sheet(frames: list[Image.Image], dst_name: str, quantize_colors: int = 0) -> Path:
    fw, fh = frames[0].size
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for idx, fr in enumerate(frames):
        strip.paste(fr, (idx * fw, 0), fr)
    dst = OUT_DIR / dst_name
    if quantize_colors:
        q = strip.quantize(colors=quantize_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(dst, "PNG", optimize=True, compress_level=9)
    else:
        strip.save(dst, "PNG", optimize=True, compress_level=9)
    return dst


def export_catalog_prop(
    asset_entry: dict,
    dst_name: str,
    max_dim: int,
    square_pad: bool = False,
    quantize_colors: int = 0,
) -> Path:
    src_path = ASSET_ROOT / asset_entry["file"]
    x, y, w, h = asset_entry["rect"]
    with Image.open(src_path) as im:
        crop = im.convert("RGBA").crop((x, y, x + w, y + h))
        s = min(1.0, max_dim / max(1, w, h))
        tw = max(1, round(w * s))
        th = max(1, round(h * s))
        resized = crop.resize((tw, th), Image.Resampling.LANCZOS)
        if square_pad:
            canvas = Image.new("RGBA", (max_dim, max_dim), (0, 0, 0, 0))
            canvas.paste(resized, ((max_dim - tw) // 2, (max_dim - th) // 2), resized)
            resized = canvas
        dst = OUT_DIR / dst_name
        if quantize_colors:
            q = resized.quantize(colors=quantize_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            q.save(dst, "PNG", optimize=True, compress_level=9)
        else:
            resized.save(dst, "PNG", optimize=True)
        return dst


def export_exact_rect_rgba(
    asset_entry: dict,
    dst_name: str,
    out_w: int,
    out_h: int,
    quantize_colors: int = 0,
) -> Path:
    src_path = ASSET_ROOT / asset_entry["file"]
    x, y, w, h = asset_entry["rect"]
    with Image.open(src_path) as im:
        crop = im.convert("RGBA").crop((x, y, x + w, y + h))
        resized = crop.resize((out_w, out_h), Image.Resampling.LANCZOS)
        dst = OUT_DIR / dst_name
        if quantize_colors:
            q = resized.quantize(colors=quantize_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            q.save(dst, "PNG", optimize=True, compress_level=9)
        else:
            resized.save(dst, "PNG", optimize=True)
        return dst


def export_v017_overworld_vfx_tiles(assets_by_id: dict) -> list[Path]:
    """Upgrade public/vfx/ terrain tiles in-place from certified v0.17.0 & P5 kit tiles (keeps VFX_KEYS === 26)."""
    saved: list[Path] = []
    # 1. Certified seamless grass, deep forest moss, dirt path, and sunlit turquoise water (512x512 crisp JPEG)
    tile_map = [
        ("floor_grass", "terrain_meadow.jpg", 512),
        ("tile_forest_moss", "terrain_forest.jpg", 512),
        ("tile_path_dirt", "terrain_dirt.jpg", 512),
        ("tile_water", "terrain_water.jpg", 512),
    ]
    for aid, dst_name, sz in tile_map:
        src = ASSET_ROOT / assets_by_id[aid]["file"]
        with Image.open(src) as im:
            rgb = im.convert("RGB").resize((sz, sz), Image.Resampling.LANCZOS)
            dst = VFX_DIR / dst_name
            rgb.save(dst, "JPEG", quality=88, subsampling=0, optimize=True)
            saved.append(dst)

    # 1b. Official calibrated Royal Floor Rug in-place upgrade (public/vfx/floor_rug.png)
    if "floor_rug" in assets_by_id:
        rug_entry = assets_by_id["floor_rug"]
        rx, ry, rw, rh = rug_entry["rect"]
        with Image.open(ASSET_ROOT / rug_entry["file"]) as rim:
            rug = rim.convert("RGBA").crop((rx, ry, rx + rw, ry + rh)).resize((180, 282), Image.Resampling.LANCZOS)
            dst_rug = VFX_DIR / "floor_rug.png"
            rug.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(
                dst_rug, "PNG", optimize=True, compress_level=9,
            )
            saved.append(dst_rug)

    # 2. Crisp seamless cobblestone tile: center cobblestone core from Autotile_Overworld_Path_9Slice
    #    blended cleanly across edges with seamless Tile_Overworld_DirtPath (zero double-exposure ghosting!)
    path9_entry = assets_by_id["autotile_path_9slice"]
    dirt_src = ASSET_ROOT / assets_by_id["tile_path_dirt"]["file"]
    with Image.open(ASSET_ROOT / path9_entry["file"]) as p9_im, Image.open(dirt_src) as d_im:
        px0, py0, pw, ph = path9_entry["rect"]
        p9 = p9_im.convert("RGB").crop((px0, py0, px0 + pw, py0 + ph))
        # Take the inner cobblestone body (avoiding the outer grass/daisy curb)
        m = int(min(pw, ph) * 0.16)
        inner_cobble = p9.crop((m, m, pw - m, ph - m)).resize((512, 512), Image.Resampling.LANCZOS)
        # Make seamlessly wrap-safe via half-shift diamond blend (crisp center stones, seamless wrap)
        shifted = Image.new("RGB", (512, 512))
        shifted.paste(inner_cobble.crop((256, 256, 512, 512)), (0, 0))
        shifted.paste(inner_cobble.crop((0, 256, 256, 512)), (256, 0))
        shifted.paste(inner_cobble.crop((256, 0, 512, 256)), (0, 256))
        shifted.paste(inner_cobble.crop((0, 0, 256, 256)), (256, 256))

        # Tight diamond edge mask so interior cobbles stay 100% crisp and edges wrap cleanly
        mask = Image.new("L", (512, 512), 0)
        mp = mask.load()
        for y in range(512):
            dy = abs(y - 255.5) / 255.5
            for x in range(512):
                dx = abs(x - 255.5) / 255.5
                edge = max(dx, dy)
                t = max(0.0, min(1.0, (edge - 0.72) / 0.24))
                mp[x, y] = int((t * t * (3 - 2 * t)) * 255)
        seamless_cobble = Image.composite(shifted, inner_cobble, mask)
        dst_cobble = VFX_DIR / "terrain_cobble.jpg"
        seamless_cobble.save(dst_cobble, "JPEG", quality=88, subsampling=0, optimize=True)
        saved.append(dst_cobble)

    # 3. Horizontal-seamless north pond cliff bank (384x216 RGBA with crisp wavy grass overhang top)
    cliff_src = ASSET_ROOT / assets_by_id["tile_cliff_wall"]["file"]
    with Image.open(cliff_src) as cim:
        bank = cim.convert("RGBA").resize((384, 216), Image.Resampling.LANCZOS)
        alpha = Image.new("L", (384, 216), 255)
        ap = alpha.load()
        for x in range(384):
            top_cut = 8 + int(4 * math.sin(x * math.tau / 48.0) + 3 * math.cos(x * math.tau / 19.2))
            for y in range(0, min(24, top_cut + 4)):
                if y < top_cut:
                    ap[x, y] = 0
                else:
                    ap[x, y] = min(255, int((y - top_cut + 1) * 64))
            for y in range(200, 216):
                ap[x, y] = int(255 * max(0.0, (216 - y) / 16.0))
        bank.putalpha(alpha)
        dst_bank = VFX_DIR / "terrain_cliff_bank.png"
        bank.save(dst_bank, "PNG", optimize=True)
        saved.append(dst_bank)

    return saved


def export_painted_motes_and_projectiles(assets_by_id: dict) -> list[Path]:
    """Export crisp painted leaf/petal/butterfly/ripple motes & Goblin/Caster projectiles into public/anim/."""
    saved: list[Path] = []

    # 1. Painted emerald leaf mote (48x48 supersampled 2x -> LANCZOS)
    leaf = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leaf)
    pts = [(16, 62), (28, 30), (58, 16), (82, 24), (72, 56), (44, 76)]
    ld.polygon(pts, fill=(92, 186, 74, 255), outline=(44, 98, 36, 255))
    ld.polygon([(28, 56), (40, 34), (66, 26), (56, 48)], fill=(158, 228, 108, 255))
    ld.line([(16, 64), (74, 28)], fill=(54, 118, 42, 255), width=4)
    dst_leaf = OUT_DIR / "sf_leaf_mote.png"
    leaf.resize((48, 48), Image.Resampling.LANCZOS).save(dst_leaf, "PNG", optimize=True)
    saved.append(dst_leaf)

    # 2. Painted warm blossom petal mote (48x48 supersampled 2x)
    petal = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    pd = ImageDraw.Draw(petal)
    pd.ellipse([20, 14, 76, 82], fill=(255, 224, 232, 255), outline=(196, 118, 136, 255), width=4)
    pd.ellipse([30, 22, 62, 54], fill=(255, 248, 246, 255))
    dst_petal = OUT_DIR / "sf_petal_mote.png"
    petal.resize((48, 48), Image.Resampling.LANCZOS).save(dst_petal, "PNG", optimize=True)
    saved.append(dst_petal)

    # 3. 2-frame miniature painted butterfly (64x64 x 2 = 128x64, tintable white/cream base)
    bf_frames: list[Image.Image] = []
    for open_wings in (True, False):
        bf = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bf)
        if open_wings:
            bd.ellipse([14, 22, 62, 72], fill=(255, 250, 238, 255), outline=(112, 82, 58, 255), width=5)
            bd.ellipse([66, 22, 114, 72], fill=(255, 250, 238, 255), outline=(112, 82, 58, 255), width=5)
            bd.ellipse([24, 62, 60, 102], fill=(246, 234, 214, 255), outline=(112, 82, 58, 255), width=5)
            bd.ellipse([68, 62, 104, 102], fill=(246, 234, 214, 255), outline=(112, 82, 58, 255), width=5)
            bd.ellipse([26, 34, 48, 54], fill=(255, 255, 255, 230))
            bd.ellipse([80, 34, 102, 54], fill=(255, 255, 255, 230))
        else:
            bd.ellipse([38, 24, 63, 86], fill=(255, 248, 234, 255), outline=(112, 82, 58, 255), width=5)
            bd.ellipse([65, 24, 90, 86], fill=(255, 248, 234, 255), outline=(112, 82, 58, 255), width=5)
        bd.rounded_rectangle([58, 36, 70, 96], radius=6, fill=(84, 56, 38, 255))
        bf_frames.append(bf.resize((64, 64), Image.Resampling.LANCZOS))
    saved.append(save_sheet(bf_frames, "sf_butterfly.png"))

    # 4. Crisp painted concentric water ripple ring (96x56)
    rip = Image.new("RGBA", (192, 112), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rip)
    rd.ellipse([10, 10, 182, 102], outline=(232, 252, 255, 235), width=7)
    rd.ellipse([36, 26, 156, 86], outline=(168, 240, 255, 175), width=5)
    dst_rip = OUT_DIR / "sf_water_ripple.png"
    rip.resize((96, 56), Image.Resampling.LANCZOS).save(dst_rip, "PNG", optimize=True)
    saved.append(dst_rip)

    # 5. Painted Arcane Spell Orb projectile (88x88 from loot_gem_blue + soft halo)
    orb_bg = Image.new("RGBA", (176, 176), (0, 0, 0, 0))
    od = ImageDraw.Draw(orb_bg)
    od.ellipse([14, 14, 162, 162], fill=(160, 236, 255, 110))
    orb_bg = orb_bg.filter(ImageFilter.GaussianBlur(10))
    gem_a = assets_by_id["loot_gem_blue"]
    gx, gy, gw, gh = gem_a["rect"]
    with Image.open(ASSET_ROOT / gem_a["file"]) as gim:
        gcrop = gim.convert("RGBA").crop((gx, gy, gx + gw, gy + gh))
        gcrop.thumbnail((116, 116), Image.Resampling.LANCZOS)
        orb_bg.paste(gcrop, ((176 - gcrop.width) // 2, (176 - gcrop.height) // 2), gcrop)
    dst_orb = OUT_DIR / "sf_proj_orb.png"
    orb_bg.resize((88, 88), Image.Resampling.LANCZOS).save(dst_orb, "PNG", optimize=True)
    saved.append(dst_orb)

    # 6. Painted Goblin Thrown Stone projectile (84x84 from prop_rock)
    saved.append(export_catalog_prop(assets_by_id["prop_rock"], "sf_proj_rock.png", 84, square_pad=True))

    # 7. Glossy ceramic HUD Hearts & Gold Shard (112x112 square-padded RGBA)
    saved.append(export_catalog_prop(assets_by_id["hud_heart_full"], "sf_hud_heart_full.png", 112, square_pad=True))
    saved.append(export_catalog_prop(assets_by_id["hud_heart_empty"], "sf_hud_heart_empty.png", 112, square_pad=True))
    saved.append(export_catalog_prop(assets_by_id["loot_gem_gold"], "sf_hud_shard.png", 112, square_pad=True))

    return saved


def export_soft_training_dummy(assets_by_id: dict) -> Path:
    """Compose a painterly Soft-Fantasy wooden practice dummy matching NL-ARPG-SOFT-766DF2B7."""
    W, H = 320, 384
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    draw.rounded_rectangle([84, 326, 236, 362], radius=14, fill=(116, 66, 34, 255), outline=(66, 36, 18, 255), width=5)
    draw.rounded_rectangle([94, 330, 226, 344], radius=7, fill=(166, 102, 54, 255))
    draw.rounded_rectangle([140, 126, 180, 340], radius=10, fill=(138, 82, 42, 255), outline=(66, 36, 18, 255), width=5)
    draw.rounded_rectangle([147, 134, 159, 332], radius=5, fill=(182, 118, 66, 255))
    draw.rounded_rectangle([32, 146, 288, 186], radius=14, fill=(150, 90, 46, 255), outline=(66, 36, 18, 255), width=5)
    draw.rounded_rectangle([42, 152, 278, 166], radius=7, fill=(196, 132, 74, 255))

    def load_crop(aid: str, target_h: int) -> Image.Image:
        a = assets_by_id[aid]
        x, y, w, h = a["rect"]
        with Image.open(ASSET_ROOT / a["file"]) as im:
            crop = im.convert("RGBA").crop((x, y, x + w, y + h))
            s = target_h / max(1, h)
            return crop.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.LANCZOS)

    armor = load_crop("item_armor_blue", 156)
    canvas.paste(armor, (W // 2 - armor.width // 2, 128), armor)
    helmet = load_crop("item_helmet", 116)
    canvas.paste(helmet, (W // 2 - helmet.width // 2, 34), helmet)
    shield = load_crop("item_shield_01", 98)
    canvas.paste(shield, (W // 2 - shield.width // 2, 174), shield)

    out = canvas.resize((160, 192), Image.Resampling.LANCZOS)
    dst = OUT_DIR / "sf_training_dummy.png"
    out.save(dst, "PNG", optimize=True)
    return dst


def export_hero_sheets(manifest: dict, sheets_by_id: dict) -> list[Path]:
    saved: list[Path] = []
    asset_files = {a["id"]: KIT_ROOT / a["file"] for a in manifest["assets"]}
    cache: dict[Path, Image.Image] = {}

    def load_im(p: Path) -> Image.Image:
        if p not in cache:
            cache[p] = Image.open(p).convert("RGBA")
        return cache[p]

    # 4-dir × 4-pose high-res supersampled breathing idle (south 0..3, north 4..7, east 8..11, west 12..15)
    idle_frames: list[Image.Image] = []
    for direction in ("south", "north", "east", "west"):
        spec = manifest["idles"][direction]
        im = load_im(KIT_ROOT / spec["file"])
        fr = spec["frames"][0]
        idle_scale = spec["pixel_scale"] * HERO_SCALE_MULT
        for breath in (0.0, 0.35, 0.72, 1.0):
            idle_frames.append(
                synthesize_hero_breathe_frame(
                    im, fr["rect"], fr["pivot"], idle_scale,
                    HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y, breath,
                )
            )
    saved.append(save_sheet(idle_frames, "hero_idle_4dir.png"))

    for direction in ("south", "north", "east", "west"):
        spec = manifest["walks"][direction]
        im = load_im(KIT_ROOT / spec["file"])
        frames = [
            place_calibrated_frame(
                im, fr["rect"], fr["pivot"], spec["pixel_scale"] * HERO_SCALE_MULT,
                HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
            )
            for fr in spec["frames"]
        ]
        saved.append(save_sheet(frames, f"hero_walk_{direction}.png"))

    hero_actions = manifest["combat"]["hero_actions"]
    for direction in ("south", "north", "east", "west"):
        act = hero_actions[direction]
        entries = list(act["attack"]) + list(act["hurt"])
        frames = [
            place_calibrated_frame(
                load_im(asset_files[entry["id"]]), entry["rect"], entry["pivot"],
                entry["scale"] * HERO_SCALE_MULT, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
            )
            for entry in entries
        ]
        saved.append(save_sheet(frames, f"hero_combat_{direction}.png"))

    defeat_sheet = sheets_by_id["hero_defeat"]
    defeat_im = load_im(ASSET_ROOT / defeat_sheet["file"])
    defeat_frames = [
        place_catalog_frame(
            defeat_im, fr["rect"], fr["pivot"],
            HERO_CELL, HERO_CELL, 92 if i < 2 else 66, HERO_FOOT_X, HERO_FOOT_Y + 4,
        )
        for i, fr in enumerate(defeat_sheet["frames"])
    ]
    saved.append(save_sheet(defeat_frames, "hero_defeat.png"))

    # M18: 4-dir Hero Shield Guard (map by direction name; catalog order is east, south, west, north)
    shield_sheet = sheets_by_id["hero_shield"]
    shield_im = load_im(ASSET_ROOT / shield_sheet["file"])
    shield_by_dir = {fr["name"].split("_")[2]: fr for fr in shield_sheet["frames"]}
    shield_scale = float(shield_sheet["pixelScale"]) * HERO_SCALE_MULT
    shield_frames = [
        place_calibrated_frame(
            shield_im, shield_by_dir[direction]["rect"], shield_by_dir[direction]["pivot"],
            shield_scale, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
        )
        for direction in ("south", "north", "east", "west")
    ]
    saved.append(save_sheet(shield_frames, "hero_shield_4dir.png", quantize_colors=256))

    # M18: 4-dir × 4-frame Hero Push strip (16 frames: south 0..3, north 4..7, east 8..11, west 12..15)
    push_frames: list[Image.Image] = []
    for direction in ("south", "north", "east", "west"):
        spec = manifest["pushes"][direction]
        im = load_im(KIT_ROOT / spec["file"])
        for fr in spec["frames"]:
            push_frames.append(
                place_calibrated_frame(
                    im, fr["rect"], fr["pivot"], spec["pixel_scale"] * HERO_SCALE_MULT,
                    HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
                )
            )
    saved.append(save_sheet(push_frames, "hero_push_4dir.png", quantize_colors=256))

    # M20: 4-dir Hero Lift/Carry (map by direction name; catalog order is east, south, west, north)
    lift_sheet = sheets_by_id["hero_lift"]
    lift_im = load_im(ASSET_ROOT / lift_sheet["file"])
    lift_by_dir = {fr["name"].split("_")[2]: fr for fr in lift_sheet["frames"]}
    lift_scale = float(lift_sheet["pixelScale"]) * HERO_SCALE_MULT
    lift_frames = [
        place_calibrated_frame(
            lift_im, lift_by_dir[direction]["rect"], lift_by_dir[direction]["pivot"],
            lift_scale, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
        )
        for direction in ("south", "north", "east", "west")
    ]
    saved.append(save_sheet(lift_frames, "hero_lift_4dir.png", quantize_colors=256))

    for im in cache.values():
        im.close()
    return saved


def export_m14_harmony_props(assets_by_id: dict) -> list[Path]:
    """Export M14 P0.3 & harmony environment props (crystal cluster, dungeon doors,
    cracked wall, abyssal pit, outdoor/indoor rune shrines, scholar lectern)."""
    saved: list[Path] = []

    def load_trimmed(path: Path, target_h: int, max_w: int = 9999) -> Image.Image:
        with Image.open(path) as im:
            rgba = im.convert("RGBA")
            solid = rgba.getchannel("A").point(lambda a: 255 if a > 24 else 0)
            bb = solid.getbbox()
            if bb:
                rgba = rgba.crop(bb)
            w, h = rgba.size
            s = min(target_h / max(1, h), max_w / max(1, w))
            return rgba.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.LANCZOS)

    def load_catalog_crop(aid: str, target_h: int, max_w: int = 9999) -> Image.Image:
        a = assets_by_id[aid]
        x, y, w, h = a["rect"]
        with Image.open(ASSET_ROOT / a["file"]) as im:
            crop = im.convert("RGBA").crop((x, y, x + w, y + h))
            s = min(target_h / max(1, h), max_w / max(1, w))
            return crop.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.LANCZOS)

    # 1. Grounded 3/4 crystal spire cluster (replaces blurry 40x45 tilted loot gem!)
    crys = load_trimmed(SF_SPRITES / "VFX" / "Static_Elements" / "Ice_Crystal_01.png", 176, 176)
    dst_crys = OUT_DIR / "sf_crystal_cluster.png"
    crys.save(dst_crys, "PNG", optimize=True, compress_level=9)
    saved.append(dst_crys)

    # 2. P0.3 Seamless Abyssal Dungeon Pit tile (256x256 crisp JPEG)
    pit_src = ASSET_ROOT / assets_by_id["tile_dungeon_pit"]["file"]
    with Image.open(pit_src) as pim:
        dst_pit = OUT_DIR / "sf_dungeon_pit.jpg"
        pim.convert("RGB").resize((256, 256), Image.Resampling.LANCZOS).save(
            dst_pit, "JPEG", quality=86, subsampling=0, optimize=True,
        )
        saved.append(dst_pit)

    # 3. Crisp Enlarged Outdoor Rune Shrine (full-res Standing_Rock + prominent inlaid golden rune gem)
    ro = Image.new("RGBA", (384, 512), (0, 0, 0, 0))
    rock = load_catalog_crop("nature_standing_rock", 420, 356)
    ro.paste(rock, ((384 - rock.width) // 2, 496 - rock.height), rock)
    glow_ro = Image.new("RGBA", (384, 512), (0, 0, 0, 0))
    ImageDraw.Draw(glow_ro).ellipse([96, 40, 288, 212], fill=(255, 228, 122, 148))
    glow_ro = glow_ro.filter(ImageFilter.GaussianBlur(22))
    ro = Image.alpha_composite(ro, glow_ro)
    gem = load_catalog_crop("loot_gem_gold", 142, 142)
    ro.paste(gem, ((384 - gem.width) // 2, 66), gem)
    dst_ro = OUT_DIR / "sf_rune_outdoor.png"
    ro.resize((192, 256), Image.Resampling.LANCZOS).save(dst_ro, "PNG", optimize=True, compress_level=9)
    saved.append(dst_ro)

    # 4. Crisp Enlarged Indoor Dungeon Rune Pedestal (wider Pillar_Connector_v2 + levitating golden rune crystal, ZERO ferns!)
    ri = Image.new("RGBA", (384, 496), (0, 0, 0, 0))
    ped = load_trimmed(KIT_ROOT / "Sprites" / "Pillar_Connector_v2.png", 326, 296)
    ri.paste(ped, ((384 - ped.width) // 2, 482 - ped.height), ped)
    glow_ri = Image.new("RGBA", (384, 496), (0, 0, 0, 0))
    ImageDraw.Draw(glow_ri).ellipse([92, 22, 292, 206], fill=(255, 226, 118, 156))
    glow_ri = glow_ri.filter(ImageFilter.GaussianBlur(22))
    ri = Image.alpha_composite(ri, glow_ri)
    gem_i = load_catalog_crop("loot_gem_gold", 152, 152)
    ri.paste(gem_i, ((384 - gem_i.width) // 2, 42), gem_i)
    dst_ri = OUT_DIR / "sf_rune_indoor.png"
    ri.resize((192, 248), Image.Resampling.LANCZOS).save(dst_ri, "PNG", optimize=True, compress_level=9)
    saved.append(dst_ri)

    # 5. Crisp Indoor Scholar Lectern (travertine Pillar_Connector_v2 + unfurled golden Scroll, ZERO ferns!)
    lec = Image.new("RGBA", (320, 416), (0, 0, 0, 0))
    lec_ped = load_trimmed(KIT_ROOT / "Sprites" / "Pillar_Connector_v2.png", 284, 240)
    lec.paste(lec_ped, ((320 - lec_ped.width) // 2, 406 - lec_ped.height), lec_ped)
    glow_l = Image.new("RGBA", (320, 416), (0, 0, 0, 0))
    ImageDraw.Draw(glow_l).ellipse([80, 36, 240, 172], fill=(138, 236, 255, 118))
    glow_l = glow_l.filter(ImageFilter.GaussianBlur(18))
    lec = Image.alpha_composite(lec, glow_l)
    scroll = load_trimmed(SF_SPRITES / "Items" / "Consumables" / "Scroll.png", 132, 156)
    lec.paste(scroll, ((320 - scroll.width) // 2, 46), scroll)
    dst_lec = OUT_DIR / "sf_scholar_lectern.png"
    lec.resize((160, 208), Image.Resampling.LANCZOS).save(dst_lec, "PNG", optimize=True, compress_level=9)
    saved.append(dst_lec)

    return saved


def export_m16_painted_ui_skins(assets_by_id: dict) -> list[Path]:
    """Export M16 calibrated painted diorama UI frames & half-heart HUD icon."""
    saved: list[Path] = []
    # 1. Official half-heart HUD icon completing full/half/empty painted heart trio
    saved.append(export_catalog_prop(assets_by_id["hud_heart_half"], "sf_hud_heart_half.png", 112, square_pad=True))
    # 2. Beveled lavender-slate stone plaque (HUD capsules, BossBar plaque, hint bar)
    saved.append(export_exact_rect_rgba(assets_by_id["ui_panel_stone_purple"], "sf_ui_panel_stone.png", 240, 140, quantize_colors=256))
    # 3. Sculpted golden-bronze & leather toolbar button frame
    saved.append(export_exact_rect_rgba(assets_by_id["ui_button_empty"], "sf_ui_btn_slot.png", 72, 72, quantize_colors=256))
    # 4. Ornate gilded filigree & 4 sapphire corner gem minimap plaque
    saved.append(export_exact_rect_rgba(assets_by_id["ui_panel_map_01"], "sf_ui_minimap_frame.png", 188, 136, quantize_colors=256))

    # 5. Clean empty metallic-gold Boss HP bar bezel (strip baked green fill while preserving gold rails/endcaps)
    bh = assets_by_id["ui_bar_health"]
    bx, by, bw, bh_h = bh["rect"]
    with Image.open(ASSET_ROOT / bh["file"]) as bim:
        crop = bim.convert("RGBA").crop((bx, by, bx + bw, by + bh_h))
        px = crop.load()
        for yy in range(48, min(164, bh_h)):
            for xx in range(52, min(830, bw)):
                r, g, b, a = px[xx, yy]
                if a <= 20:
                    continue
                is_inner_rect = xx >= 96 and 54 <= yy <= 156
                is_green_or_spec = (g > r + 4 and g > b + 4) or (r > 185 and g > 185 and b > 135)
                is_edge_shadow = 770 <= xx <= 830 and g >= r - 5 and r < 66
                if is_inner_rect or is_green_or_spec or is_edge_shadow:
                    px[xx, yy] = px[865 + ((xx - 52) % 115), yy]
        resized = crop.resize((360, 66), Image.Resampling.LANCZOS)
        dst_bar = OUT_DIR / "sf_ui_bar_track.png"
        resized.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(
            dst_bar, "PNG", optimize=True, compress_level=9,
        )
        saved.append(dst_bar)

    return saved


def export_m17_p23_interiors_and_npcs(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M17 P2.3 walkable cottage interior tiles, furniture props & 4f Town NPC sheets."""
    saved: list[Path] = []

    # 1. Three 4-frame animated Town NPC sheets (idle 0..1, talk 2..3; uniform pixelScale * 1.423 full 32-bit RGBA)
    for sid, dst_name in (
        ("npc_shopkeeper_anim", "npc_shopkeeper_4f.png"),
        ("npc_blacksmith_anim", "npc_blacksmith_4f.png"),
    ):
        ps = float(sheets_by_id[sid]["pixelScale"]) * 1.423
        frames = load_catalog_sheet_frames(
            sheets_by_id, sid, HERO_CELL, 96, HERO_FOOT_X, HERO_FOOT_Y, uniform_scale=ps,
        )
        saved.append(save_sheet(frames, dst_name, quantize_colors=0))

    sh_vil = sheets_by_id["npc_villager_anim"]
    with Image.open(ASSET_ROOT / sh_vil["file"]) as nim:
        v_frames = [
            place_catalog_frame(
                nim, fr["rect"], fr["pivot"],
                HERO_CELL, HERO_CELL, 94, HERO_FOOT_X, HERO_FOOT_Y,
                max_w_ratio=0.78,
            )
            for fr in sh_vil["frames"]
        ]
    saved.append(save_sheet(v_frames, "npc_villager_4f.png", quantize_colors=0))

    # 2. Three certified seamless honey-oak & half-timber cottage interior tiles (crisp JPEG)
    tile_specs = [
        ("tile_interior_wood", "sf_tile_interior_wood.jpg", (512, 512)),
        ("tile_interior_wall_face", "sf_tile_interior_wall_face.jpg", (512, 288)),
        ("tile_interior_wall_cap", "sf_tile_interior_wall_cap.jpg", (512, 512)),
    ]
    for aid, dst_name, sz in tile_specs:
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as tim:
            rgb = tim.convert("RGB").resize(sz, Image.Resampling.LANCZOS)
            dst_tile = OUT_DIR / dst_name
            rgb.save(dst_tile, "JPEG", quality=86, subsampling=0, optimize=True)
            saved.append(dst_tile)

    # 3. Six painted cottage furniture & welcome doormat props (256-color RGBA PNG)
    prop_specs = [
        ("prop_interior_hearth", "sf_interior_hearth.png", 208),
        ("prop_interior_bookshelf", "sf_interior_bookshelf.png", 196),
        ("prop_interior_counter", "sf_interior_counter.png", 216),
        ("prop_interior_bed", "sf_interior_bed.png", 196),
        ("prop_interior_table_set", "sf_interior_table_set.png", 184),
        ("prop_interior_doormat", "sf_interior_doormat.png", 152),
    ]
    for aid, dst_name, max_dim in prop_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=256))

    return saved


def export_m18_mechanics_and_ui(assets_by_id: dict) -> list[Path]:
    """Export M18 dungeon puzzle props (push crate, pressure plates, arcane bomb) & painted HUD button icons."""
    saved: list[Path] = []
    saved.append(export_catalog_prop(assets_by_id["crate"], "sf_crate_push.png", 138, quantize_colors=256))
    saved.append(export_catalog_prop(assets_by_id["plate"], "sf_pressure_plate.png", 116, quantize_colors=256))
    saved.append(export_catalog_prop(assets_by_id["plate_pressed"], "sf_pressure_plate_pressed.png", 116, quantize_colors=256))
    saved.append(export_catalog_prop(assets_by_id["item_bomb"], "sf_item_bomb.png", 132, quantize_colors=256))
    saved.append(export_exact_rect_rgba(assets_by_id["ui_button_settings"], "sf_ui_btn_settings.png", 72, 72, quantize_colors=256))
    saved.append(export_exact_rect_rgba(assets_by_id["ui_button_bag"], "sf_ui_btn_bag.png", 72, 72, quantize_colors=256))
    return saved


def export_m19_p24_forge_and_wandering_npcs(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M19 P2.4 4-way wandering Town NPC sheets, Blacksmith Forge floor tile & Forge/Inn props."""
    saved: list[Path] = []

    # 1. Five 4-frame Town NPC sheets calibrated at uniform pixelScale * 1.423 (exact 94px villager & 101-102px guard parity)
    npc_sheet_specs = [
        ("npc_guard_anim", "npc_guard_4f.png"),
        ("npc_guard_walk_side", "npc_guard_walk_side_4f.png"),
        ("npc_guard_walk_ns", "npc_guard_walk_ns_4f.png"),
        ("npc_villager_walk_side", "npc_villager_walk_side_4f.png"),
        ("npc_villager_walk_ns", "npc_villager_walk_ns_4f.png"),
    ]
    for sid, dst_name in npc_sheet_specs:
        ps = float(sheets_by_id[sid]["pixelScale"]) * 1.423
        frames = load_catalog_sheet_frames(
            sheets_by_id, sid, HERO_CELL, 94, HERO_FOOT_X, HERO_FOOT_Y, uniform_scale=ps,
        )
        saved.append(save_sheet(frames, dst_name, quantize_colors=256))

    # 2. Certified seamless Blacksmith Forge sandstone floor tile (512x512 crisp 4:4:4 JPEG)
    with Image.open(ASSET_ROOT / assets_by_id["tile_interior_stone"]["file"]) as tim:
        rgb = tim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
        dst_stone = OUT_DIR / "sf_tile_interior_stone.jpg"
        rgb.save(dst_stone, "JPEG", quality=86, subsampling=0, optimize=True)
        saved.append(dst_stone)

    # 3. Five hand-painted Blacksmith Forge & Inn interior props (256-color RGBA PNG)
    prop_specs = [
        ("prop_forge_furnace", "sf_forge_furnace.png", 216),
        ("prop_forge_anvil", "sf_forge_anvil.png", 156),
        ("prop_weapon_rack", "sf_weapon_rack.png", 164),
        ("prop_inn_stove", "sf_inn_stove.png", 164),
        ("prop_potted_plant", "sf_potted_plant.png", 128),
    ]
    for aid, dst_name, max_dim in prop_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=256))

    return saved


def export_frontal_dungeon_gate_trio() -> list[Path]:
    """Export 100% perspective-matched 3-layer frontal dungeon entrance archway trio
    from official Door_Open_v2.png & Door_Closed_v2.png in shared 240x240 canvas space:
      1. sf_gate_recess.png — dark shadowed dungeon passage inside the archway cavity (depth D)
      2. sf_gate_door.png   — exact fitted royal-blue & gilded iron double gate (depth D+1)
      3. sf_stone_gate.png  — frontal carved travertine & gold archway frame (depth D+2)
    """
    saved: list[Path] = []
    bbox = (118, 41, 1195, 1114)
    gate_sz = (240, 240)
    open_path = KIT_ROOT / "Sprites" / "Door_Open_v2.png"
    closed_path = KIT_ROOT / "Sprites" / "Door_Closed_v2.png"

    with Image.open(open_path) as oim, Image.open(closed_path) as cim:
        open_rgba = oim.convert("RGBA")
        closed_rgba = cim.convert("RGBA")
        w, h = open_rgba.size
        oa = np.array(open_rgba)[:, :, 3]
        ca = np.array(closed_rgba)

        # Build exact inner archway cavity mask (restricted strictly inside stone piers & sill)
        cav_region = np.zeros((h, w), dtype=bool)
        cav_region[528:1001, 436:875] = True
        cavity_open = cav_region & (oa < 245)

        # Dilate by 4px strictly inside cav_region so inner recess/door tucks cleanly behind stone arch edges
        cav_mask_img = Image.fromarray((cavity_open.astype(np.uint8) * 255), mode="L")
        dilated = cav_mask_img.filter(ImageFilter.MaxFilter(9))
        dil_arr = (np.array(dilated) > 128) & cav_region

        # 1. sf_stone_gate.png (outer frontal carved stone archway with transparent cavity)
        dst_frame = OUT_DIR / "sf_stone_gate.png"
        open_rgba.crop(bbox).resize(gate_sz, Image.Resampling.LANCZOS).quantize(
            colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE,
        ).save(dst_frame, "PNG", optimize=True, compress_level=9)
        saved.append(dst_frame)

        # 2. sf_gate_recess.png (deep shadowed dungeon interior passage strictly inside dilated cavity)
        rec_arr = np.zeros((h, w, 4), dtype=np.uint8)
        ys_idx = np.arange(h, dtype=np.float32)[:, None]
        t_y = np.clip((ys_idx - 528.0) / (1000.0 - 528.0), 0.0, 1.0)
        # Subtle obsidian-indigo vertical gradient + gentle stone-step shading near bottom threshold
        step_shade = np.where((ys_idx >= 928) & (ys_idx < 956), 0.86, np.where((ys_idx >= 956) & (ys_idx < 986), 1.10, 1.0))
        r_ch = np.clip((16.0 + 20.0 * t_y) * step_shade, 0, 255).astype(np.uint8)
        g_ch = np.clip((12.0 + 15.0 * t_y) * step_shade, 0, 255).astype(np.uint8)
        b_ch = np.clip((28.0 + 28.0 * t_y) * step_shade, 0, 255).astype(np.uint8)
        rec_arr[:, :, 0] = np.broadcast_to(r_ch, (h, w))
        rec_arr[:, :, 1] = np.broadcast_to(g_ch, (h, w))
        rec_arr[:, :, 2] = np.broadcast_to(b_ch, (h, w))
        rec_arr[:, :, 3] = np.where(dil_arr, 255, 0).astype(np.uint8)
        rec_img = Image.fromarray(rec_arr, mode="RGBA").crop(bbox).resize(gate_sz, Image.Resampling.LANCZOS)
        # Keep edges crisp inside archway cavity (zero bleed outside stone frame)
        dst_rec = OUT_DIR / "sf_gate_recess.png"
        rec_img.quantize(
            colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE,
        ).save(dst_rec, "PNG", optimize=True, compress_level=9)
        saved.append(dst_rec)

        # 3. sf_gate_door.png (matched royal-blue & gilded iron double gate extracted strictly inside cavity)
        door_arr = np.zeros((h, w, 4), dtype=np.uint8)
        door_arr[dil_arr] = ca[dil_arr]
        door_img = Image.fromarray(door_arr, mode="RGBA").crop(bbox).resize(gate_sz, Image.Resampling.LANCZOS)
        dst_door = OUT_DIR / "sf_gate_door.png"
        door_img.quantize(
            colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE,
        ).save(dst_door, "PNG", optimize=True, compress_level=9)
        saved.append(dst_door)

    return saved


def export_m24_p25_p26_inn_and_wang(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M24 P2.5 4-way Shopkeeper/Blacksmith walks, Village Inn tavern props,
    and P2.6 6 certified 4x4 Wang corner autotiles at full 32-bit RGBA / lossless PNG fidelity."""
    saved: list[Path] = []

    # 1. Four P2.5 4-way artisan walk sheets calibrated at uniform pixelScale * 1.423 (full 32-bit RGBA)
    artisan_walk_specs = [
        ("npc_shopkeeper_walk_side", "npc_shopkeeper_walk_side_4f.png"),
        ("npc_shopkeeper_walk_ns", "npc_shopkeeper_walk_ns_4f.png"),
        ("npc_blacksmith_walk_side", "npc_blacksmith_walk_side_4f.png"),
        ("npc_blacksmith_walk_ns", "npc_blacksmith_walk_ns_4f.png"),
    ]
    for sid, dst_name in artisan_walk_specs:
        ps = float(sheets_by_id[sid]["pixelScale"]) * 1.423
        frames = load_catalog_sheet_frames(
            sheets_by_id, sid, HERO_CELL, 96, HERO_FOOT_X, HERO_FOOT_Y, uniform_scale=ps,
        )
        saved.append(save_sheet(frames, dst_name, quantize_colors=0))

    # 2. Four P2.5 Village Inn / Tavern interior props (full 32-bit RGBA)
    inn_prop_specs = [
        ("prop_inn_bar", "sf_inn_bar.png", 248),
        ("prop_inn_banquet_table", "sf_inn_banquet_table.png", 256),
        ("prop_inn_cask_rack", "sf_inn_cask_rack.png", 196),
        ("prop_inn_chandelier", "sf_inn_chandelier.png", 216),
    ]
    for aid, dst_name, max_dim in inn_prop_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))

    # 3. Six P2.6 certified 4x4 Wang corner autotile sheets (1024x1024 lossless PNG)
    wang_specs = [
        ("autotile_wang_grass_dirt", "sf_wang_grass_dirt.png"),
        ("autotile_wang_grass_water", "sf_wang_grass_water.png"),
        ("autotile_wang_sand_water", "sf_wang_sand_water.png"),
        ("autotile_wang_grass_sand", "sf_wang_grass_sand.png"),
        ("autotile_wang_grass_moss", "sf_wang_grass_moss.png"),
        ("autotile_wang_floor_pit", "sf_wang_floor_pit.png"),
    ]
    for aid, dst_name in wang_specs:
        src_path = ASSET_ROOT / assets_by_id[aid]["file"]
        dst_path = OUT_DIR / dst_name
        with Image.open(src_path) as wim:
            wim.convert("RGB").save(dst_path, "PNG", optimize=True)
        saved.append(dst_path)

    return saved


def export_m28_p27_p28_sanctum_portraits_actions(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M28 P2.8 painted bust portraits + Royal Shrine Sanctum tiles/props,
    and P2.7 Hero bow/jump/swim, Elder 4-way walk, 7th enemy Mage, Dungeon Braziers & Arcane Orb."""
    saved: list[Path] = []

    # 1. Six P2.8 painted dialogue bust portraits (160x160 full 32-bit RGBA)
    portrait_specs = [
        ("ui_portrait_hero", "sf_portrait_hero.png"),
        ("ui_portrait_elder", "sf_portrait_elder.png"),
        ("ui_portrait_shopkeeper", "sf_portrait_shopkeeper.png"),
        ("ui_portrait_blacksmith", "sf_portrait_blacksmith.png"),
        ("ui_portrait_villager", "sf_portrait_villager.png"),
        ("ui_portrait_townguard", "sf_portrait_guard.png"),
    ]
    for aid, dst_name in portrait_specs:
        saved.append(export_exact_rect_rgba(assets_by_id[aid], dst_name, 160, 160, quantize_colors=0))

    # 2. P2.8 Certified seamless Royal Shrine Sanctum marble floor & gold-trimmed wall face
    sanctum_tiles = [
        ("tile_sanctum_marble", "sf_tile_sanctum_marble.jpg", (512, 512)),
        ("tile_sanctum_wall_face", "sf_tile_sanctum_wall_face.jpg", (512, 288)),
    ]
    for aid, dst_name, sz in sanctum_tiles:
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as tim:
            rgb = tim.convert("RGB").resize(sz, Image.Resampling.LANCZOS)
            dst_tile = OUT_DIR / dst_name
            rgb.save(dst_tile, "JPEG", quality=88, subsampling=0, optimize=True)
            saved.append(dst_tile)

    # 3. Four P2.8 Royal Shrine Sanctum props + P2.7 unlit brazier & bow item (32-bit RGBA)
    static_specs = [
        ("prop_sanctum_altar", "sf_sanctum_altar.png", 256),
        ("prop_sanctum_window", "sf_sanctum_window.png", 240),
        ("prop_sanctum_statue", "sf_sanctum_statue.png", 224),
        ("prop_sanctum_pillar", "sf_sanctum_pillar.png", 208),
        ("prop_brazier_unlit", "sf_brazier_unlit.png", 160),
        ("item_bow", "sf_item_bow.png", 112),
    ]
    for aid, dst_name, max_dim in static_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))

    # 4. P2.7 4-dir Hero Bow, Jump & Swim sheets (remap east/south/west/north -> south/north/east/west)
    for sid, dst_name in (
        ("hero_bow", "hero_bow_4dir.png"),
        ("hero_jump", "hero_jump_4dir.png"),
        ("hero_swim", "hero_swim_4dir.png"),
    ):
        sh = sheets_by_id[sid]
        with Image.open(ASSET_ROOT / sh["file"]) as him:
            him_rgba = him.convert("RGBA")
            by_dir = {fr["name"].split("_")[2]: fr for fr in sh["frames"]}
            sc = float(sh["pixelScale"]) * HERO_SCALE_MULT
            frames = [
                place_calibrated_frame(
                    him_rgba, by_dir[d]["rect"], by_dir[d]["pivot"],
                    sc, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
                )
                for d in ("south", "north", "east", "west")
            ]
        saved.append(save_sheet(frames, dst_name, quantize_colors=0))

    # 5. P2.7 4-way Field Scholar / Elder walk sheets (uniform pixelScale * 1.423)
    for sid, dst_name in (
        ("npc_elder_walk_side", "npc_elder_walk_side_4f.png"),
        ("npc_elder_walk_ns", "npc_elder_walk_ns_4f.png"),
    ):
        ps = float(sheets_by_id[sid]["pixelScale"]) * 1.423
        frames = load_catalog_sheet_frames(
            sheets_by_id, sid, HERO_CELL, 96, HERO_FOOT_X, HERO_FOOT_Y, uniform_scale=ps,
        )
        saved.append(save_sheet(frames, dst_name, quantize_colors=0))

    # 6. P2.7 7th Enemy Family: 4-way Ranged Arcane Mage (9f side + 4f N/S)
    mage_ps = float(sheets_by_id["enemy_mage_anim"]["pixelScale"]) * 1.08
    mage_raw = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mage_anim", ENEMY_CELL, 84, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=mage_ps,
    )
    mage_9f = [
        mage_raw[0],  # 0: idle A
        mage_raw[1],  # 1: idle B
        mage_raw[0],  # 2: float stride 0
        mage_raw[1],  # 3: float stride 1
        mage_raw[0],  # 4: float stride 2
        mage_raw[1],  # 5: float stride 3
        mage_raw[1],  # 6: wand cast windup
        mage_raw[2],  # 7: wand cast release
        mage_raw[3],  # 8: hurt
    ]
    saved.append(save_sheet(mage_9f, "enemy_mage.png", quantize_colors=0))

    mage_ns_ps = float(sheets_by_id["enemy_mage_ns"]["pixelScale"]) * 1.08
    mage_ns_frames = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mage_ns", ENEMY_CELL, 84, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=mage_ns_ps,
    )
    saved.append(save_sheet(mage_ns_frames, "enemy_mage_ns.png", quantize_colors=0))

    # 7. P2.7 Animated 3-frame Dungeon Brazier & 3-frame Arcane Orb VFX
    br_sh = sheets_by_id["prop_brazier_lit"]
    br_ps = float(br_sh["pixelScale"]) * 1.60
    br_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_brazier_lit", 192, 180, 96, 184, uniform_scale=br_ps,
    )
    saved.append(save_sheet(br_frames, "sf_brazier_lit_3f.png", quantize_colors=0))

    orb_sh = sheets_by_id["vfx_arcane_orb"]
    with Image.open(ASSET_ROOT / orb_sh["file"]) as oim:
        orb_frames = [
            place_catalog_frame(
                oim, fr["rect"], fr["pivot"], 128, 128, 100, 64, 64,
                max_w_ratio=0.92, center_vertical=True,
            )
            for fr in orb_sh["frames"]
        ]
    saved.append(save_sheet(orb_frames, "sf_vfx_arcane_orb_3f.png", quantize_colors=0))

    return saved


def export_m20_lift_spikes_and_potions(assets_by_id: dict) -> list[Path]:
    """Export M20 dungeon floor spikes, ruby healing potion & golden quest key (completing 35/35 animSheets!)."""
    saved: list[Path] = []
    saved.append(export_catalog_prop(assets_by_id["floor_spikes"], "sf_floor_spikes.png", 120, quantize_colors=256))
    saved.append(export_catalog_prop(assets_by_id["item_potion"], "sf_item_potion.png", 112, quantize_colors=256))
    saved.append(export_catalog_prop(assets_by_id["quest_key"], "sf_quest_key.png", 116, quantize_colors=256))
    return saved


def export_enemy_boss_and_diorama_assets(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    saved: list[Path] = []

    # --- 1. Slime (6 frames calibrated to canonical 66px width in 192px cell -> 1.03x tile) ---
    slime_paths = sorted((SF_SPRITES / "Enemies" / "Slimes").glob("Slime_Pose*.png"))
    slime_frames = [
        normalize_pose_frame(p, ENEMY_CELL, 60, ENEMY_FOOT_X, ENEMY_FOOT_Y, max_w_ratio=0.35)
        for p in slime_paths
    ]
    saved.append(save_sheet(slime_frames, "enemy_slime.png"))

    # --- 2. Mushroom (9 frames 100% from official P2.1 Enemy_Mushroom_Anim_4f, uniform pixelScale!) ---
    m_ps = float(sheets_by_id["enemy_mushroom_anim"]["pixelScale"]) * 1.04
    m_anim = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mushroom_anim", ENEMY_CELL, 60, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=m_ps,
    )
    m_hop_lo = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mushroom_anim", ENEMY_CELL, 60, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=m_ps,
        lifts=[0, 5, 0, 0],
    )[1]
    m_hop_hi = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mushroom_anim", ENEMY_CELL, 60, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=m_ps,
        lifts=[0, 10, 0, 0],
    )[1]
    m_frames = [
        m_anim[0],  # 0: plump idle A
        m_anim[1],  # 1: bouncy idle B
        m_anim[0],  # 2: 4f hop squash
        m_hop_lo,   # 3: 4f hop launch
        m_hop_hi,   # 4: 4f hop apex
        m_anim[0],  # 5: 4f hop land
        m_anim[2],  # 6: spore-puff cheek swell attack
        m_anim[3],  # 7: official hurt wince A
        m_anim[3],  # 8: official hurt wince B
    ]
    saved.append(save_sheet(m_frames, "enemy_mushroom.png"))

    # --- 3. Goblin (9 frames 100% from official P2.1 Enemy_Goblin_Anim_4f, uniform pixelScale!) ---
    g_ps = float(sheets_by_id["enemy_goblin_anim"]["pixelScale"]) * 1.08
    g_anim = load_catalog_sheet_frames(
        sheets_by_id, "enemy_goblin_anim", ENEMY_CELL, 74, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=g_ps,
    )
    g_bob = load_catalog_sheet_frames(
        sheets_by_id, "enemy_goblin_anim", ENEMY_CELL, 74, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=g_ps,
        lifts=[2, 0, 0, 0],
    )[0]
    g_frames = [
        g_anim[0],  # 0: alert idle A
        g_bob,      # 1: alert idle B
        g_anim[0],  # 2: patrol stride A
        g_anim[1],  # 3: patrol stride B
        g_bob,      # 4: patrol stride C
        g_anim[1],  # 5: patrol stride D
        g_anim[1],  # 6: windup / throw prep
        g_anim[2],  # 7: chipped-iron axe slash
        g_anim[3],  # 8: expressive official hurt wince
    ]
    saved.append(save_sheet(g_frames, "enemy_goblin.png"))

    # --- 4. Boar (9 frames from official P2.1 Enemy_Boar_Anim_4f, uniform pixelScale!) ---
    bp = sorted((SF_SPRITES / "Enemies" / "Boars").glob("Boar_Pose*.png"))
    b_ps = float(sheets_by_id["enemy_boar_anim"]["pixelScale"]) * 1.06
    b_anim = load_catalog_sheet_frames(
        sheets_by_id, "enemy_boar_anim", ENEMY_CELL, 70, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=b_ps,
    )
    b_trot_hi = load_catalog_sheet_frames(
        sheets_by_id, "enemy_boar_anim", ENEMY_CELL, 70, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=b_ps,
        lifts=[0, 3, 0, 0],
    )[1]
    b_frames = [
        b_anim[0],  # 0: idle A
        b_anim[1],  # 1: idle B
        b_anim[0],  # 2: trot A
        b_trot_hi,  # 3: trot B
        b_anim[0],  # 4: trot C
        b_anim[1],  # 5: trot D
        b_anim[2],  # 6: lowered-tusk snort charge windup
        b_anim[3],  # 7: upward tusk strike charge
        normalize_pose_frame(bp[3], ENEMY_CELL, 68, ENEMY_FOOT_X, ENEMY_FOOT_Y, max_w_ratio=0.44),
    ]
    saved.append(save_sheet(b_frames, "enemy_boar.png"))

    # --- 5. Skeleton (9 frames 100% from official P2.1 Enemy_Skeleton_Anim_4f, uniform pixelScale!) ---
    s_ps = float(sheets_by_id["enemy_skeleton_anim"]["pixelScale"]) * 1.12
    s_anim = load_catalog_sheet_frames(
        sheets_by_id, "enemy_skeleton_anim", ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=s_ps,
    )
    s_bob = load_catalog_sheet_frames(
        sheets_by_id, "enemy_skeleton_anim", ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=s_ps,
        lifts=[2, 0, 0, 0],
    )[0]
    s_frames = [
        s_anim[0],  # 0: guard idle A
        s_bob,      # 1: guard idle B
        s_anim[0],  # 2: rattle march A
        s_anim[1],  # 3: rattle march B
        s_bob,      # 4: rattle march C
        s_anim[1],  # 5: rattle march D
        s_anim[2],  # 6: forward blade slash (zero body shrink!)
        s_anim[3],  # 7: kneeling collapse hurt A
        s_anim[3],  # 8: kneeling collapse hurt B
    ]
    saved.append(save_sheet(s_frames, "enemy_skeleton.png"))

    # --- 6. Cave Bat (4f calibrated wing-flap + hurt, canonical 61px wingspan -> 0.95x tile) ---
    bat_sheet = sheets_by_id["enemy_bat_flap"]
    with Image.open(ASSET_ROOT / bat_sheet["file"]) as bat_im:
        bat_frames = [
            place_catalog_frame(
                bat_im, fr["rect"], fr["pivot"],
                ENEMY_CELL, ENEMY_CELL, 56, ENEMY_FOOT_X, ENEMY_CELL // 2,
                max_w_ratio=0.32, center_vertical=True,
            )
            for fr in bat_sheet["frames"]
        ]
    bat_hurt_path = SF_SPRITES / "Enemies" / "Bats" / "Bat_Pose04.png"
    bat_frames.append(normalize_pose_frame(bat_hurt_path, ENEMY_CELL, 54, ENEMY_FOOT_X, ENEMY_FOOT_Y, True, max_w_ratio=0.32))
    saved.append(save_sheet(bat_frames, "enemy_bat.png"))

    # --- 7. Crimson Knight Boss (10 frames 100% from official P2.1 Idle_4f + Attack_4f, uniform pixelScale!) ---
    k_idle_ps = float(sheets_by_id["boss_crimson_knight_idle"]["pixelScale"]) * 1.18
    k_atk_ps = float(sheets_by_id["boss_crimson_knight_attack"]["pixelScale"]) * 1.18
    k_idle = load_catalog_sheet_frames(
        sheets_by_id, "boss_crimson_knight_idle", BOSS_CELL, 172, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=k_idle_ps,
    )
    k_atk = load_catalog_sheet_frames(
        sheets_by_id, "boss_crimson_knight_attack", BOSS_CELL, 178, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=k_atk_ps,
    )
    knight_frames = [
        k_idle[0],  # 0: armored idle A
        k_idle[1],  # 1: armored idle B
        k_idle[0],  # 2: 4-frame stride A
        k_idle[1],  # 3: 4-frame stride B
        k_idle[2],  # 4: 4-frame stride C
        k_idle[1],  # 5: 4-frame stride D
        k_idle[3],  # 6: frontal kite-shield guard
        k_atk[0],   # 7: overhead windup (exact matching body scale!)
        k_atk[1],   # 8: wide sweeping cleave
        k_atk[3],   # 9: kneeling stagger / hurt
    ]
    saved.append(save_sheet(knight_frames, "boss_knight.png", quantize_colors=256))

    # --- 7b. P3 4-Way North/South Companion Sheets (Boar, Goblin, Skeleton, Crimson Knight) ---
    ns_specs = [
        ("enemy_boar_ns", "enemy_boar_ns.png", ENEMY_CELL, 68, ENEMY_FOOT_X, ENEMY_FOOT_Y, 1.12),
        ("enemy_goblin_ns", "enemy_goblin_ns.png", ENEMY_CELL, 76, ENEMY_FOOT_X, ENEMY_FOOT_Y, 1.10),
        ("enemy_skeleton_ns", "enemy_skeleton_ns.png", ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y, 1.12),
        ("boss_crimson_knight_ns", "boss_knight_ns.png", BOSS_CELL, 172, BOSS_FOOT_X, BOSS_FOOT_Y, 1.18),
    ]
    for sid, dst_name, cell, th, fx, fy, ps_mult in ns_specs:
        ps = float(sheets_by_id[sid]["pixelScale"]) * ps_mult
        ns_frames = load_catalog_sheet_frames(sheets_by_id, sid, cell, th, fx, fy, uniform_scale=ps)
        saved.append(save_sheet(ns_frames, dst_name, quantize_colors=256))

    # --- 8. 11-frame Animated Boss Golem ---
    golem_frames: list[Image.Image] = []
    for sid, th in (("boss_golem_idle", 202), ("boss_golem_attack", 214), ("boss_golem_hurt", 198)):
        sh = sheets_by_id[sid]
        with Image.open(ASSET_ROOT / sh["file"]) as gim:
            for fr in sh["frames"]:
                golem_frames.append(
                    place_catalog_frame(
                        gim, fr["rect"], fr["pivot"],
                        BOSS_CELL, BOSS_CELL, th, BOSS_FOOT_X, BOSS_FOOT_Y,
                        max_w_ratio=0.90,
                    )
                )
    saved.append(save_sheet(golem_frames, "boss_golem.png", quantize_colors=256))

    # --- 8b. P3 + P5 Multi-Frame Animated VFX Flipbooks & Coastal Wet-Shore Strip ---
    flipbook_specs = [
        ("vfx_slash_arc", "vfx_slash_arc_4f.png", 192, 168),
        ("vfx_bomb_explosion", "vfx_bomb_explosion_4f.png", 224, 198),
        ("vfx_bush_leaves", "vfx_bush_leaves_4f.png", 160, 138),
        ("vfx_water_splash", "vfx_water_splash_4f.png", 160, 132),
        ("vfx_pickup_sparkle", "vfx_pickup_sparkle_4f.png", 160, 138),
        ("beach_wet_shore", "vfx_beach_shore_3f.png", 160, 144),
    ]
    for sid, dst_name, cell, th in flipbook_specs:
        sh = sheets_by_id[sid]
        with Image.open(ASSET_ROOT / sh["file"]) as fim:
            fb_frames = [
                place_catalog_frame(
                    fim, fr["rect"], fr["pivot"],
                    cell, cell, th, cell // 2, cell // 2,
                    max_w_ratio=0.92, center_vertical=True,
                )
                for fr in sh["frames"]
            ]
        saved.append(save_sheet(fb_frames, dst_name, quantize_colors=256))

    # --- 9. 4-frame Animated Field Mentor Scholar (NPC_Elder_Anim_4f.png) ---
    elder_sheet = sheets_by_id["npc_elder_anim"]
    with Image.open(ASSET_ROOT / elder_sheet["file"]) as eim:
        elder_frames = [
            place_catalog_frame(
                eim, fr["rect"], fr["pivot"],
                HERO_CELL, HERO_CELL, 96, HERO_FOOT_X, HERO_FOOT_Y,
                max_w_ratio=0.78,
            )
            for fr in elder_sheet["frames"]
        ]
    saved.append(save_sheet(elder_frames, "npc_elder_4f.png"))

    # --- 10. Animated 3-frame Waterfall & Rippling Shoreline ---
    wf_sheet = sheets_by_id["vfx_waterfall"]
    with Image.open(ASSET_ROOT / wf_sheet["file"]) as wim:
        wf_frames = [
            place_catalog_frame(wim, fr["rect"], fr["pivot"], 160, 224, 212, 80, 218, max_w_ratio=0.94)
            for fr in wf_sheet["frames"]
        ]
    saved.append(save_sheet(wf_frames, "vfx_waterfall.png"))

    sh_sheet = sheets_by_id["water_shoreline"]
    with Image.open(ASSET_ROOT / sh_sheet["file"]) as sim:
        sh_frames = [
            place_catalog_frame(sim, fr["rect"], fr["pivot"], 128, 128, 118, 64, 64, max_w_ratio=0.92, center_vertical=True)
            for fr in sh_sheet["frames"]
        ]
    saved.append(save_sheet(sh_frames, "vfx_shoreline.png"))

    # --- 11. Biome Props & Spin Ring ---
    legacy_props = [
        (KIT_ROOT / "Sprites" / "Prop_Lantern_Pillar.png", "prop_lantern.png", 192, 164, 96, 178, False),
        (KIT_ROOT / "Sprites" / "Prop_Banner_Red.png", "prop_banner_red.png", 192, 160, 96, 176, False),
        (KIT_ROOT / "Sprites" / "Prop_Barrel.png", "prop_barrel.png", 160, 124, 80, 144, False),
        (KIT_ROOT / "Sprites" / "Pillar_Connector_v2.png", "prop_pillar.png", 192, 164, 96, 176, False),
        (KIT_ROOT / "Sprites" / "Crystal_Switch_Blue.png", "prop_crystal_switch.png", 160, 130, 80, 146, False),
        (KIT_ROOT / "Sprites" / "VFX_Spin_Ring.png", "vfx_spin_ring.png", 256, 220, 128, 128, True),
    ]
    for src, dst_name, cell, th, fx, fy, center_v in legacy_props:
        saved.append(save_sheet([normalize_pose_frame(src, cell, th, fx, fy, center_v)], dst_name))

    # --- 12. Curated Soft-Painted Diorama Props & M13 Autotile/Elevation Landmarks ---
    diorama_props = [
        ("chest_closed", "sf_chest_closed.png", 144),
        ("chest_open", "sf_chest_open.png", 144),
        ("nature_sign_wood", "sf_sign_wood.png", 144),
        ("door_closed", "sf_door_closed.png", 176),
        ("wall_torch", "sf_wall_torch.png", 144),
        ("prop_tree", "sf_tree_canopy.png", 224),
        ("nature_tree_large", "sf_tree_large.png", 240),
        ("nature_tree_autumn", "sf_tree_autumn.png", 224),
        ("nature_tree_snow", "sf_tree_snow.png", 224),
        ("prop_bush", "sf_moss_bush.png", 136),
        ("prop_rock", "sf_stone_cluster.png", 144),
        ("nature_stump", "sf_stump.png", 136),
        ("nature_wall_ruins_01", "sf_ruins.png", 192),
        ("prop_cottage", "sf_cottage.png", 240),
        ("building_house_blue", "sf_house_blue.png", 240),
        ("building_house_orange", "sf_house_orange.png", 240),
        ("building_market_stall", "sf_market_stall.png", 216),
        ("prop_village_well", "sf_well.png", 168),
        ("prop_wooden_bench", "sf_bench.png", 152),
        ("prop_wooden_fence", "sf_fence.png", 168),
        ("prop_flowers_and_crates", "sf_flowers_crates.png", 160),
        ("floor_grate", "sf_floor_grate.png", 144),
        ("stairs_down", "sf_stairs_down.png", 168),
        # M13 Elevation & Reactive Foliage Props
        ("prop_cliff_stairs", "sf_cliff_stairs.png", 192),
        ("nature_wood_bridge", "sf_wood_bridge.png", 264),
        ("nature_plant_small", "sf_grass_tuft.png", 112),
        # M14 P0.3 Modular Dungeon Doors, Cracked Wall & Outdoor Scholar Banner
        ("prop_door_boss", "sf_door_boss.png", 176),
        ("prop_door_locked", "sf_door_locked.png", 176),
        ("prop_wall_cracked", "sf_wall_cracked.png", 160),
        ("prop_banner_tower", "sf_banner_tower.png", 216),
        # M15 P5 Regional Biome Landmarks (Coastal Beach, Deep Forest, Alpine Mountain Crag)
        ("prop_palm_tree", "sf_palm_tree.png", 240),
        ("prop_beach_driftwood", "sf_beach_driftwood.png", 164),
        ("prop_forest_hollow_log", "sf_forest_hollow_log.png", 208),
        ("prop_forest_glow_mushrooms", "sf_forest_glow_shrooms.png", 144),
        ("prop_forest_shrine", "sf_forest_shrine.png", 208),
        ("prop_mountain_cave_arch", "sf_mountain_cave_arch.png", 240),
        ("prop_mountain_minecart", "sf_mountain_minecart.png", 184),
    ]
    for aid, dst_name, max_dim in diorama_props:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim))

    # M15 P5 Certified Seamless Regional Outdoor Floor Tiles (512x512 crisp JPEG)
    for aid, dst_name in (
        ("tile_mountain_slate", "sf_tile_mountain_slate.jpg"),
        ("tile_beach_sand", "sf_tile_beach_sand.jpg"),
    ):
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as tim:
            rgb = tim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
            dst_tile = OUT_DIR / dst_name
            rgb.save(dst_tile, "JPEG", quality=86, subsampling=0, optimize=True)
            saved.append(dst_tile)

    # M13 9-Slice Autotiles (exact content-rect cropped to 320x320, alpha-safe quantized for <20 MiB dist budget)
    saved.append(export_exact_rect_rgba(assets_by_id["autotile_path_9slice"], "sf_autotile_path.png", 320, 320, quantize_colors=256))
    saved.append(export_exact_rect_rgba(assets_by_id["autotile_cliff_9slice"], "sf_autotile_cliff.png", 320, 320, quantize_colors=256))

    saved.append(export_soft_training_dummy(assets_by_id))
    saved.extend(export_painted_motes_and_projectiles(assets_by_id))
    saved.extend(export_m14_harmony_props(assets_by_id))
    saved.extend(export_m16_painted_ui_skins(assets_by_id))
    saved.extend(export_m17_p23_interiors_and_npcs(assets_by_id, sheets_by_id))
    saved.extend(export_m18_mechanics_and_ui(assets_by_id))
    saved.extend(export_m19_p24_forge_and_wandering_npcs(assets_by_id, sheets_by_id))
    saved.extend(export_m20_lift_spikes_and_potions(assets_by_id))
    saved.extend(export_frontal_dungeon_gate_trio())
    saved.extend(export_m24_p25_p26_inn_and_wang(assets_by_id, sheets_by_id))
    saved.extend(export_m28_p27_p28_sanctum_portraits_actions(assets_by_id, sheets_by_id))
    saved.extend(export_m33_action_hud_and_loot(assets_by_id))
    return saved


def export_m33_action_hud_and_loot(assets_by_id: dict[str, dict]) -> list[Path]:
    """Export 14 official soft-fantasy-arpg-assets action, loot & painted HUD assets (Pass 13 / M33)."""
    saved: list[Path] = []

    # 1. Painted East-facing Arrow (Item_Arrow.png natively points 45° NE -> rotate -45° CW to +X East)
    arrow_meta = assets_by_id["item_arrow"]
    x, y, w, h = arrow_meta["rect"]
    with Image.open(ASSET_ROOT / arrow_meta["file"]) as aim:
        crop = aim.convert("RGBA").crop((x, y, x + w, y + h))
        rot = crop.rotate(-45, resample=Image.Resampling.BICUBIC, expand=True)
        bbox = rot.getbbox()
        if bbox:
            rot = rot.crop(bbox)
        # Verify broadhead is horizontal (width > 1.8 * height) and tip sits cleanly on +X East
        assert rot.width > rot.height * 1.8, f"Expected horizontal arrow after -45° rotation, got {rot.size}"
        target_w, target_h = 112, 40
        scale = min((target_w - 6) / rot.width, (target_h - 4) / rot.height)
        nw = max(1, round(rot.width * scale))
        nh = max(1, round(rot.height * scale))
        resized = rot.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2), resized)
        dst_arrow = OUT_DIR / "sf_item_arrow.png"
        canvas.save(dst_arrow, "PNG", optimize=True)
        saved.append(dst_arrow)

    # 2. World Props & Pickups (converted to lossless WebP by convert_anim_dir_to_webp)
    world_props = [
        ("arena_portal", "sf_arena_portal.png", 248),
        ("loot_coin", "sf_loot_coin.png", 88),
        ("item_potion_blue", "sf_item_potion_blue.png", 96),
        ("item_amulet_01", "sf_item_amulet_sun.png", 96),
        ("item_amulet_02", "sf_item_amulet_moon.png", 96),
        ("prop_lamp_wall", "sf_lamp_wall.png", 120),
        ("nature_daisy", "sf_daisy_clump.png", 104),
    ]
    for aid, dst_name, max_dim in world_props:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim))

    # 3. Compact CSS-referenced painted HUD equipment slot & icon PNGs (kept PNG via KEEP_PNG_NAMES)
    hud_icons = [
        ("ui_slot_swords", "sf_ui_slot_swords.png", 56),
        ("ui_slot_bow", "sf_ui_slot_bow.png", 56),
        ("item_sword_01", "sf_ui_icon_sword.png", 48),
        ("item_shield_01", "sf_ui_icon_shield.png", 48),
        ("item_bow", "sf_ui_icon_bow.png", 48),
        ("loot_coin", "sf_ui_coin.png", 40),
    ]
    for aid, dst_name, max_dim in hud_icons:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim))

    return saved


def _wang_smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _wang_bump(center: float, half_w: float, x: np.ndarray) -> np.ndarray:
    d = np.clip(np.abs(x - center) / half_w, 0.0, 1.0)
    return 0.5 * (1.0 + np.cos(np.pi * d))


def _make_exact_periodic(arr: np.ndarray, blend_px: int = 8) -> np.ndarray:
    """Raised-cosine border wrap matching build_wang_autotiles.py so edges match identically."""
    out = arr.astype(np.float32).copy()
    for i in range(blend_px):
        t = 0.5 * (1.0 + math.cos(math.pi * i / blend_px))
        delta_h = out[:, -1 - i, :] - out[:, i, :]
        out[:, i, :] += 0.5 * t * delta_h
        out[:, -1 - i, :] -= 0.5 * t * delta_h
    for i in range(blend_px):
        t = 0.5 * (1.0 + math.cos(math.pi * i / blend_px))
        delta_v = out[-1 - i, :, :] - out[i, :, :]
        out[i, :, :] += 0.5 * t * delta_v
        out[-1 - i, :, :] -= 0.5 * t * delta_v
    return out


def _periodic_harmonic_field(
    u: np.ndarray,
    v: np.ndarray,
    harmonics: list[tuple[int, int, float]],
    seed: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    cell_px = u.shape[1]
    field = np.zeros((cell_px, cell_px), dtype=np.float32)
    df_du = np.zeros_like(field)
    df_dv = np.zeros_like(field)
    two_pi = float(2.0 * math.pi)
    for mx, ny, amp in harmonics:
        phase = float(rng.uniform(0.0, two_pi))
        arg = two_pi * (mx * u + ny * v) + phase
        field += amp * np.cos(arg)
        sin_arg = np.sin(arg)
        df_du += -amp * two_pi * mx * sin_arg
        df_dv += -amp * two_pi * ny * sin_arg
    peak = float(np.max(np.abs(field))) or 1.0
    return field / peak, df_du / peak, df_dv / peak


def _measure_wang_sheet_seams(sheet_arr: np.ndarray, cell_px: int = 256, grid_n: int = 4) -> dict[str, float]:
    cells = []
    for mask in range(grid_n * grid_n):
        c = mask % grid_n
        r = mask // grid_n
        cells.append(
            sheet_arr[r * cell_px : (r + 1) * cell_px, c * cell_px : (c + 1) * cell_px].astype(np.float32)
        )
    max_h = 0.0
    max_v = 0.0
    for m1 in range(16):
        tr1 = (m1 >> 2) & 1
        br1 = (m1 >> 1) & 1
        bl1 = m1 & 1
        for m2 in range(16):
            tl2 = (m2 >> 3) & 1
            tr2 = (m2 >> 2) & 1
            bl2 = m2 & 1
            if tr1 == tl2 and br1 == bl2:
                mae_h = float(np.mean(np.abs(cells[m1][:, -1, :] - cells[m2][:, 0, :])))
                if mae_h > max_h:
                    max_h = mae_h
            if bl1 == tl2 and br1 == tr2:
                mae_v = float(np.mean(np.abs(cells[m1][-1, :, :] - cells[m2][0, :, :])))
                if mae_v > max_v:
                    max_v = mae_v
    return {"maxHorizontalMae": round(max_h, 3), "maxVerticalMae": round(max_v, 3)}


def export_m36_clean_koholint_path(assets_by_id: dict) -> list[Path]:
    """Synthesize a calm, smooth Switch Link's Awakening packed-earth tile (terrain_dirt.jpg)
    and 4x4 Wang corner autotile sheet (sf_wang_grass_dirt.png -> lossless WebP) using the exact
    read-only Floor_Overworld_Grass periodic master so grass borders match sf_wang_grass_moss."""
    cell_px = 256
    grid_n = 4
    sheet_px = cell_px * grid_n

    # 1. Exact periodic grass master (tile_a) matching sf_wang_grass_moss cell 0
    grass_src = ASSET_ROOT / assets_by_id["floor_grass"]["file"]
    with Image.open(grass_src) as gim:
        grass_resized = gim.convert("RGB").resize((cell_px, cell_px), Image.Resampling.LANCZOS)
        tile_a = _make_exact_periodic(np.asarray(grass_resized, dtype=np.float32), blend_px=8)

    # 2. Painterly gouache Koholint packed-earth master with sparse embedded sandstone pebbles (tile_b)
    u = np.linspace(0.0, 1.0, cell_px, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, cell_px, dtype=np.float32)[:, None]

    base = np.array([214.0, 176.0, 121.0], dtype=np.float32)
    wash, _, _ = _periodic_harmonic_field(
        u,
        v,
        [(1, 0, 0.34), (0, 1, 0.34), (1, 1, 0.26), (1, -1, 0.26), (2, 1, 0.16), (1, -2, 0.16)],
        seed=412,
    )
    mottle, _, _ = _periodic_harmonic_field(
        u,
        v,
        [(2, 2, 0.28), (2, -2, 0.28), (3, 1, 0.24), (1, 3, 0.24), (3, -2, 0.18), (4, 1, 0.15), (1, -4, 0.15)],
        seed=413,
    )
    grain, _, _ = _periodic_harmonic_field(
        u,
        v,
        [(5, 2, 0.24), (2, -5, 0.24), (6, 3, 0.20), (3, -6, 0.20), (7, 4, 0.16), (4, 7, 0.16), (8, -3, 0.14), (9, 2, 0.12)],
        seed=417,
    )
    tile_b = np.broadcast_to(base, (cell_px, cell_px, 3)).copy()
    tile_b += wash[:, :, None] * np.array([11.5, 10.0, 7.6], dtype=np.float32)
    tile_b += mottle[:, :, None] * np.array([6.6, 5.7, 4.3], dtype=np.float32)
    tile_b += grain[:, :, None] * np.array([3.4, 3.0, 2.3], dtype=np.float32)

    # 4 spacious, organically-shaped embedded sandstone pebbles (toroidally periodic, clear of 8px wrap border)
    pebble_specs = [
        (0.24, 0.28, 0.045, 0.032, 0.35, 0.4),
        (0.73, 0.65, 0.037, 0.027, -0.42, 1.7),
        (0.65, 0.22, 0.027, 0.020, 0.20, 2.9),
        (0.30, 0.76, 0.025, 0.019, -0.28, 4.1),
    ]
    stone_base = np.array([232.0, 201.0, 151.0], dtype=np.float32)
    stone_light_delta = np.array([14.0, 13.0, 11.0], dtype=np.float32)
    stone_rim_col = np.array([142.0, 103.0, 64.0], dtype=np.float32)
    for cx, cy, rx, ry, ang, lobe_phase in pebble_specs:
        ca = math.cos(ang)
        sa = math.sin(ang)

        # Embedded SE soil contact shadow
        dx_s = ((u - (cx + 0.007) + 0.5) % 1.0) - 0.5
        dy_s = ((v - (cy + 0.009) + 0.5) % 1.0) - 0.5
        rx_s = dx_s * ca + dy_s * sa
        ry_s = -dx_s * sa + dy_s * ca
        th_s = np.arctan2(ry_s, rx_s)
        wob_s = 1.0 + 0.08 * np.cos(3.0 * th_s + lobe_phase)
        r_sh = ((np.abs(rx_s) / (rx * wob_s)) ** 2.3 + (np.abs(ry_s) / (ry * wob_s)) ** 2.3) ** (1.0 / 2.3)
        sh_mask = _wang_smoothstep(1.22, 0.84, r_sh)
        tile_b *= (1.0 - 0.16 * sh_mask[:, :, None])

        # Organic rounded sandstone body + NW sunlit bevel + soft warm-umber painterly rim
        dx = ((u - cx + 0.5) % 1.0) - 0.5
        dy = ((v - cy + 0.5) % 1.0) - 0.5
        rx_p = dx * ca + dy * sa
        ry_p = -dx * sa + dy * ca
        theta = np.arctan2(ry_p, rx_p)
        wob = 1.0 + 0.08 * np.cos(3.0 * theta + lobe_phase)
        r_n = ((np.abs(rx_p) / (rx * wob)) ** 2.3 + (np.abs(ry_p) / (ry * wob)) ** 2.3) ** (1.0 / 2.3)
        st_mask = _wang_smoothstep(1.06, 0.84, r_n)
        light = np.clip((-rx_p / rx * 0.62 - ry_p / ry * 0.78), -1.0, 1.0)
        stone_rgb = (
            stone_base
            + light[:, :, None] * stone_light_delta
            + grain[:, :, None] * np.array([2.2, 1.9, 1.4], dtype=np.float32)
        )
        tile_b = tile_b * (1.0 - 0.90 * st_mask[:, :, None]) + stone_rgb * (0.90 * st_mask[:, :, None])
        rim_mask = _wang_bump(0.97, 0.13, r_n)
        tile_b = tile_b * (1.0 - 0.28 * rim_mask[:, :, None]) + stone_rim_col * (0.28 * rim_mask[:, :, None])

    # 10 fine periodically-wrapped mineral gravel specks for natural sandy-earth tactility
    fleck_rng = np.random.default_rng(419)
    r_fleck = 0.0085
    inv_2r2 = 1.0 / (2.0 * r_fleck * r_fleck)
    for _ in range(10):
        cx = float(fleck_rng.uniform(0.08, 0.92))
        cy = float(fleck_rng.uniform(0.08, 0.92))
        dx = ((u - cx + 0.5) % 1.0) - 0.5
        dy = ((v - cy + 0.5) % 1.0) - 0.5
        hi = np.exp(-(dx * dx + dy * dy) * inv_2r2).astype(np.float32)
        dx_s = ((u - (cx + 0.004) + 0.5) % 1.0) - 0.5
        dy_s = ((v - (cy + 0.004) + 0.5) % 1.0) - 0.5
        sh = np.exp(-(dx_s * dx_s + dy_s * dy_s) * inv_2r2).astype(np.float32)
        tile_b += hi[:, :, None] * np.array([11.5, 10.2, 7.8], dtype=np.float32)
        tile_b -= sh[:, :, None] * np.array([8.0, 7.2, 5.6], dtype=np.float32)

    tile_b = _make_exact_periodic(np.clip(tile_b, 0.0, 255.0), blend_px=6)

    # 3. Export seamless 512x512 public/vfx/terrain_dirt.jpg for non-Wang fallback roads
    period_tile = tile_b[:-1, :-1, :]
    tiled_2x2 = np.tile(period_tile, (2, 2, 1))
    tiled_img = Image.fromarray(np.clip(np.rint(tiled_2x2), 0, 255).astype(np.uint8), mode="RGB")
    dirt_512 = tiled_img.resize((512, 512), Image.Resampling.LANCZOS)
    dirt_512_arr = _make_exact_periodic(np.asarray(dirt_512, dtype=np.float32), blend_px=6)
    dirt_out = VFX_DIR / "terrain_dirt.jpg"
    Image.fromarray(np.clip(np.rint(dirt_512_arr), 0, 255).astype(np.uint8), mode="RGB").save(
        dirt_out, "JPEG", quality=93, subsampling=0, optimize=True
    )

    # 4. Synthesize 2.5D sculpted 4x4 Wang corner autotile sheet (Grass <-> Storybook Packed Earth)
    su = u * u * (3.0 - 2.0 * u)
    sv = v * v * (3.0 - 2.0 * v)
    dsu = 6.0 * u * (1.0 - u)
    dsv = 6.0 * v * (1.0 - v)
    iu = 4.0 * u * (1.0 - u)
    iv = 4.0 * v * (1.0 - v)
    saddle_env = (iu * iu) * (iv * iv)
    dsaddle_du = (2.0 * iu * 4.0 * (1.0 - 2.0 * u)) * (iv * iv)
    dsaddle_dv = (iu * iu) * (2.0 * iv * 4.0 * (1.0 - 2.0 * v))

    eta, deta_du, deta_dv = _periodic_harmonic_field(
        u,
        v,
        [
            (1, 0, 0.28),
            (0, 1, 0.28),
            (1, 1, 0.22),
            (1, -1, 0.22),
            (2, 1, 0.14),
            (1, -2, 0.14),
            (2, -2, 0.10),
            (3, 1, 0.08),
            (1, 3, 0.08),
        ],
        seed=101,
    )
    luma_a = (0.299 * tile_a[:, :, 0] + 0.587 * tile_a[:, :, 1] + 0.114 * tile_a[:, :, 2]) / 255.0
    dluma_grass = luma_a - 0.48
    amp = 0.045
    gamma = 0.092

    lip_tint = np.array([236.0, 242.0, 148.0], dtype=np.float32)
    bevel_tint = np.array([134.0, 94.0, 56.0], dtype=np.float32)
    shoulder_tint = np.array([15.0, 13.0, 9.0], dtype=np.float32)

    sheet_arr = np.zeros((sheet_px, sheet_px, 3), dtype=np.uint8)
    for mask in range(16):
        if mask == 0:
            cell = np.clip(np.rint(tile_a), 0, 255).astype(np.uint8)
        elif mask == 15:
            cell = np.clip(np.rint(tile_b), 0, 255).astype(np.uint8)
        else:
            tl = float((mask >> 3) & 1)
            tr = float((mask >> 2) & 1)
            br = float((mask >> 1) & 1)
            bl = float(mask & 1)

            b = (1.0 - su) * (1.0 - sv) * tl + su * (1.0 - sv) * tr + (1.0 - su) * sv * bl + su * sv * br
            db_du = dsu * ((1.0 - sv) * (tr - tl) + sv * (br - bl))
            db_dv = dsv * ((1.0 - su) * (bl - tl) + su * (br - tr))

            w = 4.0 * b * (1.0 - b)
            dw_du = 4.0 * (1.0 - 2.0 * b) * db_du
            dw_dv = 4.0 * (1.0 - 2.0 * b) * db_dv

            saddle_sign = 0.085 if mask == 5 else (-0.085 if mask == 10 else 0.0)
            phi_smooth = b + w * amp * eta + saddle_sign * saddle_env - 0.5
            phi = phi_smooth + w * gamma * dluma_grass

            gx = db_du + amp * (dw_du * eta + w * deta_du) + saddle_sign * dsaddle_du
            gy = db_dv + amp * (dw_dv * eta + w * deta_dv) + saddle_sign * dsaddle_dv
            gnorm = np.sqrt(gx * gx + gy * gy) + 1e-4
            nx = gx / gnorm
            ny = gy / gnorm
            sun = np.clip(nx * 0.58 + ny * 0.81, -1.0, 1.0)

            mix_b = _wang_smoothstep(-0.026, 0.020, phi)
            out = tile_a * (1.0 - mix_b[:, :, None]) + tile_b * mix_b[:, :, None]

            lip_band = _wang_bump(-0.036, 0.044, phi) * (0.38 + 0.62 * np.clip(sun, 0.0, 1.0))
            out = out * (1.0 - 0.24 * lip_band[:, :, None]) + lip_tint * (0.24 * lip_band[:, :, None])

            wall_vis = 0.55 + 0.45 * np.clip(ny * 0.80 + nx * 0.35, -0.4, 1.0)
            bevel_band = _wang_bump(0.010, 0.028, phi) * wall_vis
            out = out * (1.0 - 0.42 * bevel_band[:, :, None]) + bevel_tint * (0.42 * bevel_band[:, :, None])

            shadow_band = _wang_bump(0.048, 0.056, phi) * (0.42 + 0.58 * np.clip(ny * 0.80 + nx * 0.30, -0.3, 1.0))
            out = out * (1.0 - 0.25 * shadow_band[:, :, None])

            shoulder_hi = _wang_bump(0.098, 0.042, phi) * (0.40 + 0.60 * np.clip(-sun, 0.0, 1.0)) * (0.65 + 0.35 * grain)
            out = out + shoulder_tint * (0.65 * shoulder_hi[:, :, None])

            cell = np.clip(np.rint(out), 0, 255).astype(np.uint8)

        col = mask % grid_n
        row = mask // grid_n
        sheet_arr[row * cell_px : (row + 1) * cell_px, col * cell_px : (col + 1) * cell_px] = cell

    # 5. Export-time mathematical & visual quality assertions (Goldilocks texture range: neither flat nor cluttered!)
    seams = _measure_wang_sheet_seams(sheet_arr, cell_px=cell_px, grid_n=grid_n)
    assert seams["maxHorizontalMae"] <= 1.0 and seams["maxVerticalMae"] <= 1.0, (
        f"Clean Koholint Wang sheet exceeded 1.0 MAE seam budget: {seams}"
    )

    moss_path = OUT_DIR / "sf_wang_grass_moss.webp"
    if moss_path.exists():
        with Image.open(moss_path) as mim:
            moss_c0 = np.asarray(mim.convert("RGB"), dtype=np.float32)[:cell_px, :cell_px]
        c0_mae = float(np.mean(np.abs(sheet_arr[:cell_px, :cell_px].astype(np.float32) - moss_c0)))
        assert c0_mae <= 0.5, f"Grass cell-0 drifted from sf_wang_grass_moss.webp: MAE={c0_mae:.3f}"
    else:
        c0_mae = 0.0

    cell15 = sheet_arr[3 * cell_px :, 3 * cell_px :].astype(np.float32)
    cell15_luma = 0.299 * cell15[:, :, 0] + 0.587 * cell15[:, :, 1] + 0.114 * cell15[:, :, 2]
    luma_std = float(np.std(cell15_luma))
    mean_rgb = cell15.mean(axis=(0, 1))
    assert 4.8 <= luma_std <= 12.5, f"Path texture outside Goldilocks painterly range [4.8, 12.5]: luma_std={luma_std:.2f}"
    assert 204.0 <= mean_rgb[0] <= 226.0 and 168.0 <= mean_rgb[1] <= 190.0 and 112.0 <= mean_rgb[2] <= 136.0, (
        f"Clean path mean RGB outside warm Koholint clay target: {mean_rgb.round(1)}"
    )

    wang_png = OUT_DIR / "sf_wang_grass_dirt.png"
    Image.fromarray(sheet_arr, mode="RGB").save(wang_png, "PNG", optimize=True)
    print(
        f"M36 clean Koholint path exported: {wang_png.name} "
        f"(H_MAE={seams['maxHorizontalMae']:.3f}, V_MAE={seams['maxVerticalMae']:.3f}, "
        f"moss_c0_MAE={c0_mae:.3f}, luma_std={luma_std:.2f}, mean_RGB={mean_rgb.round(1).tolist()}) + {dirt_out.name}"
    )
    return [wang_png]


def export_m38_landmarks_gems_and_gear_tiers(assets_by_id: dict) -> list[Path]:
    """Export M38 official soft-fantasy-arpg-assets landmarks (Astral Watchtower,
    Ivy Stone Pillars), Emerald/Ruby Star Gems, and evolving HUD Sword/Shield tier icons."""
    saved: list[Path] = []
    world_loot_specs = [
        ("building_tower_small", "sf_astral_tower.png", 296),
        ("prop_stone_pillars", "sf_stone_pillars.png", 236),
        ("loot_gem_green", "sf_loot_gem_green.png", 72),
        ("loot_gem_red", "sf_loot_gem_red.png", 72),
    ]
    for aid, dst_name, max_dim in world_loot_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))

    gear_tier_icons = [
        ("item_sword_02", "sf_ui_icon_sword_2.png", 48),
        ("item_sword_03", "sf_ui_icon_sword_3.png", 48),
        ("item_shield_02", "sf_ui_icon_shield_2.png", 48),
        ("item_shield_03", "sf_ui_icon_shield_3.png", 48),
    ]
    for aid, dst_name, max_dim in gear_tier_icons:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))
    return saved


def export_m40_title_bossrush_and_elixirs(assets_by_id: dict) -> list[Path]:
    """Export M40-M42 official soft-fantasy-arpg-assets sprites for the Koholint Title Crest,
    11-Chapter Island World Map, Boss Rush Stage Banners/Supply Cache, and Emerald Gale Elixir."""
    saved: list[Path] = []
    specs = [
        ("building_castle_large", "sf_castle_large.png", 320),
        ("prop_pennant", "sf_pennant.png", 136),
        ("prop_supply_crates", "sf_supply_crates.png", 168),
        ("chest_red", "sf_chest_red.png", 148),
        ("item_potion_green", "sf_item_potion_green.png", 96),
    ]
    for aid, dst_name, max_dim in specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))
    return saved


def export_m44_v11_wang_and_elevation(assets_by_id: dict) -> list[Path]:
    """Export M44-M45 soft-fantasy-arpg-assets v1.1.0 assets:
    4 full-res 1024x1024 4x4 Wang corner autotile sets + 6 modular cliff/ledge/waterfall/rope-bridge props."""
    saved: list[Path] = []
    wang_specs = [
        ("autotile_wang_grass_slate", "sf_wang_grass_slate.png"),
        ("autotile_wang_dirt_slate", "sf_wang_dirt_slate.png"),
        ("autotile_wang_floor_marble", "sf_wang_floor_marble.png"),
        ("autotile_wang_wood_stone", "sf_wang_wood_stone.png"),
    ]
    for aid, dst_name in wang_specs:
        entry = assets_by_id[aid]
        src_path = ASSET_ROOT / entry["file"]
        with Image.open(src_path) as im:
            out_path = OUT_DIR / dst_name
            im.convert("RGB").save(out_path, "PNG", optimize=True)
            saved.append(out_path)

    elevation_specs = [
        ("prop_cliff_ledge_south", "sf_cliff_ledge_south.png", 268),
        ("prop_cliff_face_segment", "sf_cliff_face.png", 268),
        ("prop_cliff_corner_sw", "sf_cliff_corner_sw.png", 268),
        ("prop_cliff_waterfall_mouth", "sf_cliff_waterfall.png", 280),
        ("prop_bridge_rope_h", "sf_bridge_rope_h.png", 368),
        ("prop_bridge_rope_v", "sf_bridge_rope_v.png", 368),
    ]
    for aid, dst_name, max_dim in elevation_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))
    return saved


def export_m48_v12_gadgets_boss_and_hero(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M48-M51 soft-fantasy-arpg-assets v1.2 assets:
    - 8-frame 4-dir Hero Bow (draw+release) & Swim (glide+stroke) upgrades + 2f Hero Item-Get
    - 4-frame Terracotta Pot Shards VFX, 8-frame Ancient Moss Guardian Boss & 4-frame Mimic Chest
    - 7 dungeon gadgets/tracks/boomerang world sprites + compact HUD boomerang icon PNG."""
    saved: list[Path] = []

    # 1. Upgrade hero_bow_4dir & hero_swim_4dir to 8 frames (2 frames per dir: south, north, east, west)
    paired_hero_specs = [
        ("hero_bow", "hero_bow_release", "hero_bow_4dir.png"),
        ("hero_swim", "hero_swim_stroke", "hero_swim_4dir.png"),
    ]
    for sid0, sid1, dst_name in paired_hero_specs:
        sh0 = sheets_by_id[sid0]
        sh1 = sheets_by_id[sid1]
        sc0 = float(sh0["pixelScale"]) * HERO_SCALE_MULT
        sc1 = float(sh1["pixelScale"]) * HERO_SCALE_MULT
        by_dir0 = {fr["name"].split("_")[2]: fr for fr in sh0["frames"]}
        by_dir1 = {fr["name"].split("_")[2]: fr for fr in sh1["frames"]}
        with Image.open(ASSET_ROOT / sh0["file"]) as im0, Image.open(ASSET_ROOT / sh1["file"]) as im1:
            rgba0 = im0.convert("RGBA")
            rgba1 = im1.convert("RGBA")
            frames = []
            for d in ("south", "north", "east", "west"):
                frames.append(
                    place_calibrated_frame(
                        rgba0, by_dir0[d]["rect"], by_dir0[d]["pivot"],
                        sc0, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
                    )
                )
                frames.append(
                    place_calibrated_frame(
                        rgba1, by_dir1[d]["rect"], by_dir1[d]["pivot"],
                        sc1, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
                    )
                )
        saved.append(save_sheet(frames, dst_name, quantize_colors=0))

    # 2. 2-frame south-facing Hero Item-Get celebration pose
    ig_sh = sheets_by_id["hero_item_get"]
    ig_sc = float(ig_sh["pixelScale"]) * HERO_SCALE_MULT
    with Image.open(ASSET_ROOT / ig_sh["file"]) as iim:
        ig_rgba = iim.convert("RGBA")
        ig_frames = [
            place_calibrated_frame(
                ig_rgba, fr["rect"], fr["pivot"],
                ig_sc, HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
            )
            for fr in ig_sh["frames"]
        ]
    saved.append(save_sheet(ig_frames, "hero_item_get_2f.png", quantize_colors=0))

    # 3. 4-frame Terracotta Clay Pot Shards VFX flipbook (160x160)
    pot_sh = sheets_by_id["vfx_pot_shards"]
    with Image.open(ASSET_ROOT / pot_sh["file"]) as pim:
        pot_frames = [
            place_catalog_frame(
                pim, fr["rect"], fr["pivot"], 160, 160, 138, 80, 80,
                max_w_ratio=0.92, center_vertical=True,
            )
            for fr in pot_sh["frames"]
        ]
    saved.append(save_sheet(pot_frames, "vfx_pot_shards_4f.png", quantize_colors=0))

    # 4. 8-frame Ancient Moss Guardian Boss (4f idle + 4f attack at shared uniform scale)
    mg_ps = float(sheets_by_id["boss_moss_guardian_idle"]["pixelScale"]) * 1.52
    mg_idle = load_catalog_sheet_frames(
        sheets_by_id, "boss_moss_guardian_idle", BOSS_CELL, 196, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=mg_ps,
    )
    mg_atk = load_catalog_sheet_frames(
        sheets_by_id, "boss_moss_guardian_attack", BOSS_CELL, 196, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=mg_ps,
    )
    saved.append(save_sheet(mg_idle + mg_atk, "boss_moss_guardian.png", quantize_colors=0))

    # 5. 4-frame Mimic Chest Ambush Enemy (192x192)
    mm_ps = float(sheets_by_id["enemy_mimic_chest"]["pixelScale"]) * 1.48
    mm_frames = load_catalog_sheet_frames(
        sheets_by_id, "enemy_mimic_chest", ENEMY_CELL, 102, ENEMY_FOOT_X, ENEMY_FOOT_Y, uniform_scale=mm_ps,
    )
    saved.append(save_sheet(mm_frames, "enemy_mimic.png", quantize_colors=0))

    # 6. Seven world props/items (lossless WebP) + 1 compact HUD PNG icon (kept PNG via KEEP_PNG_NAMES)
    prop_specs = [
        ("item_boomerang", "sf_item_boomerang.png", 96),
        ("prop_clay_pot", "sf_clay_pot.png", 124),
        ("prop_cracked_floor", "sf_cracked_floor.png", 144),
        ("prop_timed_switch", "sf_timed_switch.png", 128),
        ("prop_movable_statue", "sf_movable_statue.png", 168),
        ("prop_minecart_track_h", "sf_minecart_track_h.png", 144),
        ("prop_minecart_track_curve", "sf_minecart_track_curve.png", 144),
        ("item_boomerang", "sf_ui_icon_boomerang.png", 48),
    ]
    for aid, dst_name, max_dim in prop_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))
    return saved


def export_m52_v13_living_world_and_ui(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M52-M54 soft-fantasy-arpg-assets v1.3.0 Living World & Painted UI assets:
    - 4 living environment animSheets (wind-swaying tree, meadow flowers, hearth flame/chimney smoke, 3f chest open)
    - 3 expressive dialogue portraits (Hero Determined, Hero Surprised, Elder Happy)
    - 7 painted keycap, gamepad, dungeon map, compass, boss key & save-slot UI sprites."""
    saved: list[Path] = []

    # 1. 4 Living Environment AnimSheets (uniform_scale locks roots/bases across frames)
    tree_frames = load_catalog_sheet_frames(
        sheets_by_id, "nature_tree_wind_sway", 256, 228, 128, 236, uniform_scale=0.54,
    )
    saved.append(save_sheet(tree_frames, "sf_tree_wind_sway_3f.png", quantize_colors=0))

    flower_frames = load_catalog_sheet_frames(
        sheets_by_id, "nature_flowers_sway", 128, 108, 64, 115, uniform_scale=0.34,
    )
    saved.append(save_sheet(flower_frames, "sf_flowers_sway_3f.png", quantize_colors=0))

    hearth_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_hearth_flame_smoke", 160, 140, 80, 146, uniform_scale=0.40,
    )
    saved.append(save_sheet(hearth_frames, "sf_hearth_flame_smoke_4f.png", quantize_colors=0))

    chest_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_chest_open_seq", 160, 138, 80, 144, uniform_scale=0.38,
    )
    saved.append(save_sheet(chest_frames, "sf_chest_open_seq_3f.png", quantize_colors=0))

    # 2. 3 Expressive Dialogue Portraits (160px square_pad matching existing sf_portrait_*.webp)
    portrait_specs = [
        ("ui_portrait_hero_determined", "sf_portrait_hero_determined.png"),
        ("ui_portrait_hero_surprised", "sf_portrait_hero_surprised.png"),
        ("ui_portrait_elder_happy", "sf_portrait_elder_happy.png"),
    ]
    for aid, dst_name in portrait_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, 160, square_pad=True, quantize_colors=0))

    # 3. 7 Painted Keycap / Gamepad / Dungeon Relic / Save-Slot UI sprites (lossless WebP)
    ui_specs = [
        ("ui_keycap_e", "sf_ui_keycap_e.png", 96),
        ("ui_keycap_space", "sf_ui_keycap_space.png", 120),
        ("ui_gamepad_abxy", "sf_ui_gamepad_abxy.png", 128),
        ("ui_icon_dungeon_map", "sf_ui_icon_dungeon_map.png", 96),
        ("ui_icon_compass", "sf_ui_icon_compass.png", 96),
        ("ui_icon_boss_key", "sf_ui_icon_boss_key.png", 112),
        ("ui_panel_save_slot", "sf_ui_panel_save_slot.png", 320),
    ]
    for aid, dst_name, max_dim in ui_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))
    return saved


def export_m60_v14_archmage_biomes_and_emotions(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M60 Passes 40-43 soft-fantasy-arpg-assets v1.4.0 assets (sized cleanly under 12.00 MB anim budget):
    - 8-frame dedicated Astral Archmage Caster Boss (4f idle/float + 4f ward/windup/cast/hurt)
    - Remaining 4 Town NPC emotion bust portraits (Shopkeeper Happy, Blacksmith Proud, Villager Excited, Guard Alert)
    - 2 certified seamless late-game base tiles (Frost Snow, Astral Obsidian)
    - 2 certified 4x4 Wang corner autotile sheets (MountainSlate<->FrostSnow at 512px 1:1 128px/cell;
      Floor<->AstralObsidian at 1024px Q94 WebP 1:1 256px/cell for super-grid indoor lairs)."""
    saved: list[Path] = []

    # 1. 8-frame Astral Archmage Boss (4f idle/float + 4f ward/windup/cast/hurt at shared uniform scale)
    am_ps = float(sheets_by_id["boss_astral_archmage_idle"]["pixelScale"]) * 1.52
    am_idle = load_catalog_sheet_frames(
        sheets_by_id, "boss_astral_archmage_idle", BOSS_CELL, 196, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=am_ps,
    )
    am_cast = load_catalog_sheet_frames(
        sheets_by_id, "boss_astral_archmage_cast", BOSS_CELL, 196, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=am_ps,
    )
    am_frames = am_idle + am_cast
    am_strip = Image.new("RGBA", (BOSS_CELL * len(am_frames), BOSS_CELL), (0, 0, 0, 0))
    for i, fr in enumerate(am_frames):
        am_strip.paste(fr, (i * BOSS_CELL, 0))
    out_archmage = OUT_DIR / "boss_archmage.webp"
    am_strip.save(out_archmage, "WEBP", quality=92, method=6)
    saved.append(out_archmage)

    # 2. Remaining 4 Town NPC Emotion Portraits (160px square_pad matching existing sf_portrait_*.webp)
    portrait_specs = [
        ("ui_portrait_shopkeeper_happy", "sf_portrait_shopkeeper_happy.png"),
        ("ui_portrait_blacksmith_proud", "sf_portrait_blacksmith_proud.png"),
        ("ui_portrait_villager_excited", "sf_portrait_villager_excited.png"),
        ("ui_portrait_townguard_alert", "sf_portrait_guard_alert.png"),
    ]
    for aid, dst_name in portrait_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, 160, square_pad=True, quantize_colors=0))

    # 3. 2 Seamless Late-Game Base Tiles (512x512 RGB JPG -> Q92 WebP via convert_anim_dir_to_webp)
    for aid, dst_name in (
        ("tile_frost_snow", "sf_tile_frost_snow.jpg"),
        ("tile_astral_obsidian", "sf_tile_astral_obsidian.jpg"),
    ):
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as tim:
            rgb = tim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
            dst_tile = OUT_DIR / dst_name
            rgb.save(dst_tile, "JPEG", quality=92, subsampling=0, optimize=True)
            saved.append(dst_tile)

    # 4. 2 Certified 4x4 Wang Corner Autotile Sheets (direct crisp WebP keeping public/anim/ < 12.00 MB):
    #    - Outdoor MountainSlate<->FrostSnow: 512x512 Q90 WebP (1:1 128px/cell for drawDualWangLayer)
    with Image.open(ASSET_ROOT / assets_by_id["autotile_wang_slate_snow"]["file"]) as wim:
        out_snow = OUT_DIR / "sf_wang_slate_snow.webp"
        wim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS).save(out_snow, "WEBP", quality=90, method=6)
        saved.append(out_snow)

    #    - Indoor DungeonFloor<->AstralObsidian: 768x768 Q88 WebP (crisp 192px/cell for drawSuperDualWangLayer)
    with Image.open(ASSET_ROOT / assets_by_id["autotile_wang_floor_obsidian"]["file"]) as wim:
        out_obs = OUT_DIR / "sf_wang_floor_obsidian.webp"
        wim.convert("RGB").resize((768, 768), Image.Resampling.LANCZOS).save(out_obs, "WEBP", quality=88, method=6)
        saved.append(out_obs)

    return saved


def export_m56_armory_treasure_parchment_and_skill_vfx(assets_by_id: dict) -> list[Path]:
    """Export M56-M59 curated armory, treasure piles, painted parchment/mana UI & elemental skill VFX
    from soft-fantasy-arpg-assets as compact lossless WebP sprites."""
    specs = [
        ("item_staff_blue", "sf_item_staff_blue.png", 88),
        ("item_staff_red", "sf_item_staff_red.png", 88),
        ("item_staff_gold", "sf_item_staff_gold.png", 88),
        ("item_armor_white", "sf_item_armor_white.png", 136),
        ("item_armor_dark", "sf_item_armor_dark.png", 136),
        ("loot_coins_stack_01", "sf_loot_coins_stack_1.png", 96),
        ("loot_coins_stack_02", "sf_loot_coins_stack_2.png", 108),
        ("item_gold_token", "sf_item_gold_token.png", 88),
        ("wall_banner", "sf_prop_banner_blue.png", 136),
        ("nature_tree_small", "sf_tree_sapling.png", 156),
        ("nature_wall_ruins_02", "sf_ruins_arch.png", 192),
        ("ui_bar_mana", "sf_ui_bar_mana.png", 220),
        ("ui_panel_parchment_01", "sf_ui_panel_parchment.png", 340),
        ("vfx_ice_burst_01", "sf_vfx_ice_burst.png", 168),
        ("vfx_rock_impact_01", "sf_vfx_rock_impact.png", 168),
    ]
    return [
        export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0)
        for aid, dst_name, max_dim in specs
    ]


def export_m69_v15_serpent_torches_plaza_basalt_and_relics(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M69 Passes 49-52 soft-fantasy-arpg-assets v1.5.0 assets:
    - 3 multi-frame animSheets: Armored Serpent Boss Head (4f), Serpent Body/Tail Core (4f), Animated Dungeon Wall Torch (4f)
    - 2 certified seamless base tiles (Cobble Plaza, Volcanic Basalt)
    - 2 certified 4x4 (1024x1024) Wang corner autotile sheets (Grass<->CobblePlaza, DungeonFloor<->VolcanicBasalt)
    - 4 Link's Awakening progression collectible icons (Heart Container, Heart Piece, Pegasus Boots, Roc's Feather)."""
    saved: list[Path] = []

    # 1. Armored Serpent Boss Head (4f: 0..1 idle, 1..2 windup, 2..3 roaring lunge, 3 hurt)
    sh_ps = float(sheets_by_id["boss_serpent_head"]["pixelScale"]) * 1.62
    sh_frames = load_catalog_sheet_frames(
        sheets_by_id, "boss_serpent_head", BOSS_CELL, 212, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=sh_ps,
    )
    sh_strip = Image.new("RGBA", (BOSS_CELL * len(sh_frames), BOSS_CELL), (0, 0, 0, 0))
    for i, fr in enumerate(sh_frames):
        sh_strip.paste(fr, (i * BOSS_CELL, 0))
    out_head = OUT_DIR / "boss_serpent_head_4f.webp"
    sh_strip.save(out_head, "WEBP", quality=92, method=6)
    saved.append(out_head)

    # 2. Armored Serpent Segments (4f: 0..1 emerald-brass armored body, 2..3 glowing ruby-amber Moldorm tail weakpoint core)
    seg_cell = 192
    sg_ps = float(sheets_by_id["boss_serpent_segments"]["pixelScale"]) * 1.55
    sg_frames = load_catalog_sheet_frames(
        sheets_by_id, "boss_serpent_segments", seg_cell, 152, seg_cell // 2, 160, uniform_scale=sg_ps,
    )
    sg_strip = Image.new("RGBA", (seg_cell * len(sg_frames), seg_cell), (0, 0, 0, 0))
    for i, fr in enumerate(sg_frames):
        sg_strip.paste(fr, (i * seg_cell, 0))
    out_seg = OUT_DIR / "boss_serpent_seg_4f.webp"
    sg_strip.save(out_seg, "WEBP", quality=92, method=6)
    saved.append(out_seg)

    # 3. Animated 4-Frame Dungeon Wall Torch (0..3 flickering flame sconce)
    torch_cell = 160
    tr_ps = float(sheets_by_id["prop_dungeon_torch_lit"]["pixelScale"]) * 1.65
    tr_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_dungeon_torch_lit", torch_cell, 144, torch_cell // 2, 148, uniform_scale=tr_ps,
    )
    saved.append(save_sheet(tr_frames, "sf_wall_torch_lit_4f.png", quantize_colors=0))

    # 4. 2 Seamless Base Tiles (512x512 RGB JPG -> Q92 WebP via convert_anim_dir_to_webp)
    for aid, dst_name in (
        ("tile_cobble_plaza", "sf_tile_cobble_plaza.jpg"),
        ("tile_volcanic_basalt", "sf_tile_volcanic_basalt.jpg"),
    ):
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as tim:
            rgb = tim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
            dst_tile = OUT_DIR / dst_name
            rgb.save(dst_tile, "JPEG", quality=92, subsampling=0, optimize=True)
            saved.append(dst_tile)

    # 5. 2 Certified 4x4 (1024x1024) Wang Corner Autotile Sheets (crisp Q92 RGB WebP, cell-0 MAE = 0.0!)
    for aid, dst_name in (
        ("autotile_wang_grass_cobble", "sf_wang_grass_cobble.webp"),
        ("autotile_wang_floor_volcanic", "sf_wang_floor_basalt.webp"),
    ):
        with Image.open(ASSET_ROOT / assets_by_id[aid]["file"]) as wim:
            out_w = OUT_DIR / dst_name
            wim.convert("RGB").save(out_w, "WEBP", quality=92, method=6)
            saved.append(out_w)

    # 6. 4 Link's Awakening Progression Collectibles (lossless RGBA WebP via convert_anim_dir_to_webp)
    item_specs = [
        ("item_heart_container", "sf_item_heart_container.png", 112),
        ("item_heart_piece", "sf_item_heart_piece.png", 96),
        ("item_pegasus_boots", "sf_item_pegasus_boots.png", 96),
        ("item_rocs_feather", "sf_item_rocs_feather.png", 96),
    ]
    for aid, dst_name, max_dim in item_specs:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0))

    return saved


def export_m73_curated_heart_tower_flora_and_vfx(assets_by_id: dict) -> list[Path]:
    """Export M73 curated diorama sprites from soft-fantasy-arpg-assets as compact lossless WebP:
    - 3D glossy world Recovery Heart pickup (sf_loot_heart)
    - Royal twin-turret gatehouse landmark for Part II vistas (sf_castle_tower)
    - Hand-painted daisy & coral bud meadow flora clump (sf_plants_field)
    - Fiery eruption burst & golden crescent sweep VFX (sf_vfx_fire_burst, sf_vfx_gold_sweep)."""
    specs = [
        ("loot_heart", "sf_loot_heart.png", 80),
        ("building_castle_tower", "sf_castle_tower.png", 264),
        ("nature_plants_field", "sf_plants_field.png", 96),
        ("vfx_fire_burst_01", "sf_vfx_fire_burst.png", 168),
        ("vfx_gold_sweep", "sf_vfx_gold_sweep.png", 176),
    ]
    return [
        export_catalog_prop(assets_by_id[aid], dst_name, max_dim, quantize_colors=0)
        for aid, dst_name, max_dim in specs
    ]


def export_m77_v16_bosses_fountain_campfire_and_owl(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    """Export M77 Passes 57-60 soft-fantasy-arpg-assets v1.6.0 assets cleanly under 12.00 MB:
    - 8-frame Royal Crowned Slime King Boss (4f idle/wobble + 4f windup/leap/slam/hurt)
    - 8-frame Celestial Astral Dragon Boss (4f idle/hover + 4f windup/breath/sweep/hurt)
    - 3-frame Animated Village Plaza Fountain (sf_plaza_fountain_3f.webp)
    - 4-frame Animated Adventure Campfire (sf_campfire_lit_4f.webp)
    - Sculpted Koholint Owl Hint Statue (sf_owl_statue.webp)."""
    saved: list[Path] = []

    # 1. 8-frame Royal Crowned Slime King Boss (2048x256 Q92 RGBA WebP)
    sk_ps = float(sheets_by_id["boss_slime_king_idle"]["pixelScale"]) * 1.56
    sk_idle = load_catalog_sheet_frames(
        sheets_by_id, "boss_slime_king_idle", BOSS_CELL, 200, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=sk_ps,
    )
    sk_jump = load_catalog_sheet_frames(
        sheets_by_id, "boss_slime_king_jump", BOSS_CELL, 200, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=sk_ps,
    )
    sk_frames = sk_idle + sk_jump
    sk_strip = Image.new("RGBA", (BOSS_CELL * len(sk_frames), BOSS_CELL), (0, 0, 0, 0))
    for i, fr in enumerate(sk_frames):
        sk_strip.paste(fr, (i * BOSS_CELL, 0))
    out_slime_king = OUT_DIR / "boss_slime_king.webp"
    sk_strip.save(out_slime_king, "WEBP", quality=92, method=6)
    saved.append(out_slime_king)

    # 2. 8-frame Celestial Astral Dragon Boss (2048x256 Q92 RGBA WebP)
    dr_ps = float(sheets_by_id["boss_astral_dragon_idle"]["pixelScale"]) * 1.50
    dr_idle = load_catalog_sheet_frames(
        sheets_by_id, "boss_astral_dragon_idle", BOSS_CELL, 208, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=dr_ps,
    )
    dr_atk = load_catalog_sheet_frames(
        sheets_by_id, "boss_astral_dragon_attack", BOSS_CELL, 208, BOSS_FOOT_X, BOSS_FOOT_Y, uniform_scale=dr_ps,
    )
    dr_frames = dr_idle + dr_atk
    dr_strip = Image.new("RGBA", (BOSS_CELL * len(dr_frames), BOSS_CELL), (0, 0, 0, 0))
    for i, fr in enumerate(dr_frames):
        dr_strip.paste(fr, (i * BOSS_CELL, 0))
    out_dragon = OUT_DIR / "boss_astral_dragon.webp"
    dr_strip.save(out_dragon, "WEBP", quality=92, method=6)
    saved.append(out_dragon)

    # 3. 3-frame Animated Village Plaza Fountain (576x192 Q92 RGBA WebP)
    fn_cell = 192
    fn_ps = float(sheets_by_id["prop_plaza_fountain"]["pixelScale"]) * 1.95
    fn_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_plaza_fountain", fn_cell, 170, fn_cell // 2, 176, uniform_scale=fn_ps,
    )
    fn_strip = Image.new("RGBA", (fn_cell * len(fn_frames), fn_cell), (0, 0, 0, 0))
    for i, fr in enumerate(fn_frames):
        fn_strip.paste(fr, (i * fn_cell, 0))
    out_fountain = OUT_DIR / "sf_plaza_fountain_3f.webp"
    fn_strip.save(out_fountain, "WEBP", quality=92, method=6)
    saved.append(out_fountain)

    # 4. 4-frame Animated Adventure Campfire (640x160 Q92 RGBA WebP)
    cf_cell = 160
    cf_ps = float(sheets_by_id["prop_campfire_lit"]["pixelScale"]) * 1.85
    cf_frames = load_catalog_sheet_frames(
        sheets_by_id, "prop_campfire_lit", cf_cell, 142, cf_cell // 2, 148, uniform_scale=cf_ps,
    )
    cf_strip = Image.new("RGBA", (cf_cell * len(cf_frames), cf_cell), (0, 0, 0, 0))
    for i, fr in enumerate(cf_frames):
        cf_strip.paste(fr, (i * cf_cell, 0))
    out_campfire = OUT_DIR / "sf_campfire_lit_4f.webp"
    cf_strip.save(out_campfire, "WEBP", quality=92, method=6)
    saved.append(out_campfire)

    # 5. Sculpted Koholint Owl Hint Statue (lossless RGBA WebP via convert_anim_dir_to_webp)
    saved.append(export_catalog_prop(assets_by_id["prop_owl_statue"], "sf_owl_statue.png", 168, quantize_colors=0))

    return saved


KEEP_PNG_NAMES = frozenset({
    # CSS url("./anim/sf_ui_*.png") in index.html
    "sf_ui_panel_stone.png",
    "sf_ui_minimap_frame.png",
    "sf_ui_btn_slot.png",
    "sf_ui_bar_track.png",
    "sf_ui_btn_bag.png",
    "sf_ui_btn_settings.png",
    "sf_ui_slot_swords.png",
    "sf_ui_slot_bow.png",
    "sf_ui_icon_sword.png",
    "sf_ui_icon_sword_2.png",
    "sf_ui_icon_sword_3.png",
    "sf_ui_icon_shield.png",
    "sf_ui_icon_shield_2.png",
    "sf_ui_icon_shield_3.png",
    "sf_ui_icon_bow.png",
    "sf_ui_icon_boomerang.png",
    "sf_ui_coin.png",
    # SVG <image href="./anim/sf_hud_*.png"/> in src/ui/HUD.js
    "sf_hud_heart_full.png",
    "sf_hud_heart_half.png",
    "sf_hud_heart_empty.png",
    "sf_hud_shard.png",
})

# Opaque RGB 1024x1024 Wang sheets encoded as high-fidelity Q92 RGB WebP (method=6) to keep public/anim/ < 10.5 MB.
# NOTE: sf_wang_grass_moss and sf_wang_grass_dirt stay 100% lossless so export_m36_clean_koholint_path c0_mae <= 0.5 holds.
Q92_OPAQUE_WANG_STEMS = frozenset({
    "sf_wang_grass_water",
    "sf_wang_sand_water",
    "sf_wang_grass_sand",
    "sf_wang_grass_slate",
    "sf_wang_dirt_slate",
    "sf_wang_floor_marble",
    "sf_wang_floor_pit",
    "sf_wang_wood_stone",
    "sf_wang_grass_cobble",
    "sf_wang_floor_basalt",
})


def convert_anim_dir_to_webp(out_dir: Path) -> tuple[int, int]:
    """Convert non-CSS/SVG PNGs to bit-exact lossless WebP (or Q92 RGB WebP for non-master opaque Wang sheets)
    and JPGs to Q92 WebP, removing replaced PNG/JPG files so zero orphan duplicates remain in public/anim/."""
    converted = 0
    saved_bytes = 0
    for p in sorted(out_dir.iterdir()):
        if not p.is_file():
            continue
        ext = p.suffix.lower()
        if ext == ".webp" and p.stem in Q92_OPAQUE_WANG_STEMS and p.stat().st_size > 210 * 1024:
            before = p.stat().st_size
            with Image.open(p) as im:
                im.convert("RGB").save(p, "WEBP", quality=92, method=6)
            after = p.stat().st_size
            converted += 1
            saved_bytes += max(0, before - after)
            continue
        if ext == ".png" and p.name in KEEP_PNG_NAMES:
            continue
        if ext not in (".png", ".jpg", ".jpeg"):
            continue
        dst = p.with_suffix(".webp")
        before = p.stat().st_size
        with Image.open(p) as im:
            if ext == ".png" and p.stem in Q92_OPAQUE_WANG_STEMS:
                im.convert("RGB").save(dst, "WEBP", quality=92, method=6)
            elif ext == ".png":
                # Lossless 32-bit RGBA/RGB WebP (MAE = 0.000, bit-exact pixel parity!)
                mode = "RGBA" if ("A" in im.getbands() or im.mode == "P") else "RGB"
                im.convert(mode).save(dst, "WEBP", lossless=True, quality=100, method=4)
            else:
                im.convert("RGB").save(dst, "WEBP", quality=92, method=4)
        after = dst.stat().st_size
        p.unlink()
        converted += 1
        saved_bytes += max(0, before - after)
    return converted, saved_bytes


def main() -> None:
    manifest_path = KIT_ROOT / "Documentation" / "manifest.json"
    catalog_path = KIT_ROOT / "Documentation" / "sprite-catalog.json"
    if not catalog_path.exists():
        print(f"ERROR: Missing asset metadata: {catalog_path}", file=sys.stderr)
        sys.exit(1)
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    assets_by_id = {a["id"]: a for a in catalog["assets"]}
    sheets_by_id = {s["id"]: s for s in catalog["animSheets"]}

    if manifest_path.exists() and (SF_SPRITES / "Enemies" / "Slimes").exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        vfx_out = export_v017_overworld_vfx_tiles(assets_by_id)
        print(f"Upgraded {len(vfx_out)} certified v0.17.0 terrain tiles in {VFX_DIR}:")
        for p in vfx_out:
            with Image.open(p) as im:
                print(f"  {p.name:<28s} {im.size[0]:4d}x{im.size[1]:<4d} {im.mode:<4s} {p.stat().st_size/1024:6.1f} KB")
        outputs = export_hero_sheets(manifest, sheets_by_id) + export_enemy_boss_and_diorama_assets(assets_by_id, sheets_by_id)
    else:
        print("NOTE: Legacy manifest.json pruned upstream; exporting M28 + M33 catalog assets incrementally.")
        outputs = (
            export_m28_p27_p28_sanctum_portraits_actions(assets_by_id, sheets_by_id)
            + export_m33_action_hud_and_loot(assets_by_id)
        )

    outputs += export_m36_clean_koholint_path(assets_by_id)
    outputs += export_m38_landmarks_gems_and_gear_tiers(assets_by_id)
    outputs += export_m40_title_bossrush_and_elixirs(assets_by_id)
    outputs += export_m44_v11_wang_and_elevation(assets_by_id)
    outputs += export_m48_v12_gadgets_boss_and_hero(assets_by_id, sheets_by_id)
    outputs += export_m52_v13_living_world_and_ui(assets_by_id, sheets_by_id)
    outputs += export_m60_v14_archmage_biomes_and_emotions(assets_by_id, sheets_by_id)
    outputs += export_m56_armory_treasure_parchment_and_skill_vfx(assets_by_id)
    outputs += export_m69_v15_serpent_torches_plaza_basalt_and_relics(assets_by_id, sheets_by_id)
    outputs += export_m73_curated_heart_tower_flora_and_vfx(assets_by_id)
    outputs += export_m77_v16_bosses_fountain_campfire_and_owl(assets_by_id, sheets_by_id)

    converted, saved_bytes = convert_anim_dir_to_webp(OUT_DIR)
    all_files = sorted(p for p in OUT_DIR.iterdir() if p.is_file() and p.suffix.lower() in (".webp", ".png", ".jpg"))
    total = sum(p.stat().st_size for p in all_files)
    print(f"WebP conversion: {converted} files converted, saved {saved_bytes/1024/1024:.2f} MB")
    print(f"TOTAL in {OUT_DIR}: {total/1024:.1f} KB ({total/1024/1024:.2f} MB, {len(all_files)} files; {len(outputs)} newly exported)")
    if total > 32.0 * 1024 * 1024:
        print(f"ERROR: anim bundle exceeds 32.0 MB safety cap ({total/1024/1024:.2f} MB)", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
