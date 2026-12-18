#!/usr/bin/env python3
"""Export full-color 32-bit RGBA Soft-Fantasy actor animations, certified v0.17.0
overworld terrain tiles, 9-slice autotiles, painted VFX/HUD icons & diorama props.

Reads strictly read-only from the external `soft-fantasy-arpg-assets` repo
(override via PYQUEST_ASSET_ROOT env var) and optional M13 walk strips in
`scripts/m13-sources/`. Never writes outside this repo.
Keeps frozen TS / NLI_REQUIRED_KEYS contracts in public/nli-preview/ untouched.
"""

from __future__ import annotations

from collections import deque
import json
import math
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
ASSET_ROOT = Path(os.environ.get(
    "PYQUEST_ASSET_ROOT",
    str(REPO_ROOT.parent / "soft-fantasy-arpg-assets"),
))
KIT_ROOT = ASSET_ROOT / "Assets" / "NLI_Prototype_Kit"
SF_SPRITES = ASSET_ROOT / "Assets" / "NLI_SoftFantasy_ARPG" / "Sprites"
M13_SRC = REPO_ROOT / "scripts" / "m13-sources"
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
        dy = (cell_h - th) // 2
    else:
        px = round(pivot[0] * tw)
        py = round(pivot[1] * th)
        dx = anchor_x - px
        dy = anchor_y - py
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
) -> Image.Image:
    with Image.open(path) as im:
        return normalize_rgba_image(im, cell, target_h, foot_x, foot_y, center_vertical, flip_x)


def key_white_background_bfs(im: Image.Image, bg_tol: int = 34, fringe_tol: int = 62) -> Image.Image:
    """Remove exterior near-white background via border-connected BFS flood-fill.

    Preserves 100% of interior bright/white pixels (mushroom spots, eyes, bones,
    armor highlights) while softening 1.5px exterior anti-aliased fringe cleanly.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    pix = rgba.load()

    # Sample corner average as background color (near pure white)
    corners = [pix[0, 0], pix[w - 1, 0], pix[0, h - 1], pix[w - 1, h - 1]]
    br = sum(c[0] for c in corners) / 4.0
    bg = sum(c[1] for c in corners) / 4.0
    bb = sum(c[2] for c in corners) / 4.0

    def color_dist(r: int, g: int, b: int) -> float:
        return max(abs(r - br), abs(g - bg), abs(b - bb))

    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = pix[x, y]
        if a < 16 or color_dist(r, g, b) <= bg_tol:
            visited[idx] = 1
            bg_mask[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = pix[nx, ny]
                    if a < 16 or color_dist(r, g, b) <= bg_tol:
                        visited[idx] = 1
                        bg_mask[idx] = 1
                        q.append((nx, ny))

    # Clear background pixels & apply gentle anti-alias ramp on 2px exterior boundary
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg_mask[row + x]:
                pix[x, y] = (0, 0, 0, 0)

    # 1-pass fringe softening only on foreground pixels directly touching background
    fringe_updates: list[tuple[int, int, tuple[int, int, int, int]]] = []
    for y in range(1, h - 1):
        row = y * w
        for x in range(1, w - 1):
            if bg_mask[row + x]:
                continue
            if (
                bg_mask[row + x - 1]
                or bg_mask[row + x + 1]
                or bg_mask[row - w + x]
                or bg_mask[row + w + x]
            ):
                r, g, b, a = pix[x, y]
                d = color_dist(r, g, b)
                if d < fringe_tol:
                    new_a = int(a * max(0.0, min(1.0, (d - bg_tol * 0.65) / max(1.0, fringe_tol - bg_tol * 0.65))))
                    # Decontaminate white halo slightly
                    fringe_updates.append((x, y, (max(0, r - 18), max(0, g - 18), max(0, b - 18), new_a)))
    for x, y, val in fringe_updates:
        pix[x, y] = val

    return rgba


def segment_horizontal_strip(im: Image.Image, expected_frames: int = 4) -> list[Image.Image]:
    """Split a clean RGBA horizontal sprite strip into `expected_frames` cleanly isolated crops."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    alpha = rgba.getchannel("A")
    px = alpha.load()

    # Column alpha sum for valley detection & span splitting
    col_sum = [0] * w
    for x in range(w):
        s = 0
        for y in range(h):
            if px[x, y] > 28:
                s += 1
        col_sum[x] = s

    # Find contiguous non-empty horizontal spans (columns with >= 3 solid pixels)
    spans: list[tuple[int, int]] = []
    in_span = False
    start = 0
    for x, cnt in enumerate(col_sum):
        if cnt >= 3 and not in_span:
            start = x
            in_span = True
        elif cnt < 3 and in_span:
            if x - start >= max(12, w // (expected_frames * 8)):
                spans.append((start, x))
            in_span = False
    if in_span and w - start >= max(12, w // (expected_frames * 8)):
        spans.append((start, w))

    # Merge tiny sub-gaps until <= expected_frames
    while len(spans) > expected_frames:
        min_gap = 10**9
        merge_idx = 0
        for i in range(len(spans) - 1):
            gap = spans[i + 1][0] - spans[i][1]
            if gap < min_gap:
                min_gap = gap
                merge_idx = i
        spans[merge_idx] = (spans[merge_idx][0], spans[merge_idx + 1][1])
        spans.pop(merge_idx + 1)

    if len(spans) != expected_frames:
        # Valley-guided split: find lowest-occupancy cut column within +/-56px of each ideal divider
        cuts = [0]
        step = w / expected_frames
        for i in range(1, expected_frames):
            center = round(i * step)
            lo = max(cuts[-1] + 24, center - 56)
            hi = min(w - 24, center + 56)
            best_x = min(range(lo, hi + 1), key=lambda cx: col_sum[cx])
            cuts.append(best_x)
        cuts.append(w)
        spans = [(cuts[i], cuts[i + 1]) for i in range(expected_frames)]

    crops: list[Image.Image] = []
    for x0, x1 in spans:
        sub = rgba.crop((x0, 0, x1, h))
        solid = sub.getchannel("A").point(lambda a: 255 if a > 24 else 0)
        bb = solid.getbbox()
        crops.append(sub.crop(bb) if bb else sub)
    return crops


def load_m13_walk_frames(
    raw_name: str,
    cell: int,
    target_h: int,
    foot_x: int,
    foot_y: int,
    max_w_ratio: float = 0.86,
    lifts: list[int] | None = None,
) -> list[Image.Image] | None:
    p = M13_SRC / raw_name
    if not p.exists():
        return None
    with Image.open(p) as im:
        matted = key_white_background_bfs(im)
    crops = segment_horizontal_strip(matted, expected_frames=4)
    return [
        normalize_rgba_image(
            c, cell, target_h, foot_x, foot_y, False, False, max_w_ratio,
            y_lift=(lifts[i] if lifts and i < len(lifts) else 0),
        )
        for i, c in enumerate(crops)
    ]


def save_sheet(frames: list[Image.Image], dst_name: str, quantize_colors: int = 0) -> Path:
    fw, fh = frames[0].size
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for idx, fr in enumerate(frames):
        strip.paste(fr, (idx * fw, 0), fr)
    dst = OUT_DIR / dst_name
    if quantize_colors:
        q = strip.quantize(colors=quantize_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(dst, "PNG", optimize=True)
    else:
        strip.save(dst, "PNG", optimize=True)
    return dst


def export_catalog_prop(asset_entry: dict, dst_name: str, max_dim: int, square_pad: bool = False) -> Path:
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
        resized.save(dst, "PNG", optimize=True)
        return dst


def export_exact_rect_rgba(asset_entry: dict, dst_name: str, out_w: int, out_h: int) -> Path:
    src_path = ASSET_ROOT / asset_entry["file"]
    x, y, w, h = asset_entry["rect"]
    with Image.open(src_path) as im:
        crop = im.convert("RGBA").crop((x, y, x + w, y + h))
        resized = crop.resize((out_w, out_h), Image.Resampling.LANCZOS)
        dst = OUT_DIR / dst_name
        resized.save(dst, "PNG", optimize=True)
        return dst


def export_v017_overworld_vfx_tiles(assets_by_id: dict) -> list[Path]:
    """Upgrade public/vfx/ terrain tiles in-place from certified v0.17.0 kit tiles (keeps VFX_KEYS === 26)."""
    saved: list[Path] = []
    # 1. Certified seamless grass, dirt path, and sunlit turquoise water (512x512 crisp JPEG)
    tile_map = [
        ("floor_grass", "terrain_meadow.jpg", 512),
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

    breathe_sheet = sheets_by_id["hero_idle_breathe"]
    breathe_im = load_im(ASSET_ROOT / breathe_sheet["file"])
    breathe_by_dir = {fr["name"].split("_")[2]: fr for fr in breathe_sheet["frames"]}
    idle_frames: list[Image.Image] = []
    for direction in ("south", "north", "east", "west"):
        spec = manifest["idles"][direction]
        im = load_im(KIT_ROOT / spec["file"])
        fr = spec["frames"][0]
        base_frame = place_calibrated_frame(
            im, fr["rect"], fr["pivot"], spec["pixel_scale"] * HERO_SCALE_MULT,
            HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
        )
        idle_frames.append(base_frame)

        b_fr = breathe_by_dir[direction]
        base_bbox = base_frame.getchannel("A").getbbox()
        base_h = (base_bbox[3] - base_bbox[1]) if base_bbox else 92
        breathe_frame = place_catalog_frame(
            breathe_im, b_fr["rect"], b_fr["pivot"],
            HERO_CELL, HERO_CELL, base_h, HERO_FOOT_X, HERO_FOOT_Y,
        )
        idle_frames.append(breathe_frame)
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

    for im in cache.values():
        im.close()
    return saved


def export_enemy_boss_and_diorama_assets(assets_by_id: dict, sheets_by_id: dict) -> list[Path]:
    saved: list[Path] = []

    # --- 1. Slime (6 hand-painted frames from Soft-Fantasy Slimes) ---
    slime_paths = sorted((SF_SPRITES / "Enemies" / "Slimes").glob("Slime_Pose*.png"))
    slime_frames = [normalize_pose_frame(p, ENEMY_CELL, 78, ENEMY_FOOT_X, ENEMY_FOOT_Y) for p in slime_paths]
    saved.append(save_sheet(slime_frames, "enemy_slime.png"))

    # --- 2. Mushroom (9 frames: 0..1 idle, 2..5 4f hop walk w/ airborne apex lift, 6 lunge, 7..8 hurt) ---
    mp = sorted((SF_SPRITES / "Enemies" / "Mushrooms").glob("Mushroom_Pose*.png"))
    m_walk = load_m13_walk_frames(
        "mushroom_walk_4f_raw.png", ENEMY_CELL, 76, ENEMY_FOOT_X, ENEMY_FOOT_Y,
        lifts=[0, 4, 12, 0],
    )
    if m_walk:
        m_frames = [
            normalize_pose_frame(mp[0], ENEMY_CELL, 74, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(mp[1], ENEMY_CELL, 72, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            *m_walk,
            normalize_pose_frame(mp[2], ENEMY_CELL, 78, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(mp[3], ENEMY_CELL, 76, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(mp[4], ENEMY_CELL, 76, ENEMY_FOOT_X, ENEMY_FOOT_Y),
        ]
    else:
        m_frames = [normalize_pose_frame(p, ENEMY_CELL, 74, ENEMY_FOOT_X, ENEMY_FOOT_Y) for p in mp]
    saved.append(save_sheet(m_frames, "enemy_mushroom.png"))

    # --- 3. Goblin (8 frames: 0..1 alert idle [Pose04 mirrored RIGHT!], 2..5 4f run, 6..7 throw) ---
    gp = sorted((SF_SPRITES / "Enemies" / "Goblins").glob("Goblin_Pose*.png"))
    g_walk = load_m13_walk_frames("goblin_walk_4f_raw.png", ENEMY_CELL, 86, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    g_idle0 = normalize_pose_frame(gp[0], ENEMY_CELL, 86, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    g_idle1 = normalize_pose_frame(gp[3], ENEMY_CELL, 84, ENEMY_FOOT_X, ENEMY_FOOT_Y, flip_x=True)
    g_atk0 = normalize_pose_frame(gp[1], ENEMY_CELL, 86, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    g_atk1 = normalize_pose_frame(gp[2], ENEMY_CELL, 86, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    if g_walk:
        g_frames = [g_idle0, g_idle1, *g_walk, g_atk0, g_atk1]
    else:
        g_frames = [g_idle0, g_atk0, g_atk1, g_idle1]
    saved.append(save_sheet(g_frames, "enemy_goblin.png"))

    # --- 4. Boar (9 frames: 0..1 snort idle, 2..5 4f trot, 6 telegraph, 7 charge, 8 dust-skid hurt) ---
    bp = sorted((SF_SPRITES / "Enemies" / "Boars").glob("Boar_Pose*.png"))
    b_walk = load_m13_walk_frames("boar_walk_4f_raw.png", ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    if b_walk:
        b_frames = [
            normalize_pose_frame(bp[0], ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(bp[1], ENEMY_CELL, 78, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            *b_walk,
            normalize_pose_frame(bp[1], ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(bp[2], ENEMY_CELL, 82, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(bp[3], ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y),
        ]
    else:
        b_frames = [normalize_pose_frame(p, ENEMY_CELL, 80, ENEMY_FOOT_X, ENEMY_FOOT_Y) for p in bp]
    saved.append(save_sheet(b_frames, "enemy_boar.png"))

    # --- 5. Skeleton (9 frames: 0..1 guard idle [no cape], 2..5 4f march [no cape], 6 lunge cleave, 7..8 hurt) ---
    sp = sorted((SF_SPRITES / "Enemies" / "Skeletons").glob("Skeleton_Pose*.png"))
    s_walk = load_m13_walk_frames("skeleton_walk_4f_raw.png", ENEMY_CELL, 92, ENEMY_FOOT_X, ENEMY_FOOT_Y)
    if s_walk:
        s_frames = [
            normalize_pose_frame(sp[0], ENEMY_CELL, 92, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(sp[1], ENEMY_CELL, 90, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            *s_walk,
            normalize_pose_frame(sp[2], ENEMY_CELL, 94, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(sp[3], ENEMY_CELL, 92, ENEMY_FOOT_X, ENEMY_FOOT_Y),
            normalize_pose_frame(sp[4], ENEMY_CELL, 88, ENEMY_FOOT_X, ENEMY_FOOT_Y),
        ]
    else:
        s_frames = [normalize_pose_frame(p, ENEMY_CELL, 92, ENEMY_FOOT_X, ENEMY_FOOT_Y) for p in sp]
    saved.append(save_sheet(s_frames, "enemy_skeleton.png"))

    # --- 6. Cave Bat (4f calibrated wing-flap + hurt) ---
    bat_sheet = sheets_by_id["enemy_bat_flap"]
    with Image.open(ASSET_ROOT / bat_sheet["file"]) as bat_im:
        bat_frames = [
            place_catalog_frame(
                bat_im, fr["rect"], fr["pivot"],
                ENEMY_CELL, ENEMY_CELL, 84, ENEMY_FOOT_X, ENEMY_CELL // 2,
                max_w_ratio=0.62, center_vertical=True,
            )
            for fr in bat_sheet["frames"]
        ]
    bat_hurt_path = SF_SPRITES / "Enemies" / "Bats" / "Bat_Pose04.png"
    bat_frames.append(normalize_pose_frame(bat_hurt_path, ENEMY_CELL, 82, ENEMY_FOOT_X, ENEMY_FOOT_Y, True))
    saved.append(save_sheet(bat_frames, "enemy_bat.png"))

    # --- 7. Crimson Knight Boss (9 frames: 0..1 breathing idle, 2..5 4f armored stride, 6 guard, 7 slash, 8 stagger) ---
    knight_large = SF_SPRITES / "Boss" / "Crimson_Knight_Large_Pose.png"
    knight_guard = SF_SPRITES / "Boss" / "Crimson_Knight_Guard_Pose.png"
    knight_slash = SF_SPRITES / "Boss" / "Crimson_Knight_Slash_Pose.png"
    knight_stagger = SF_SPRITES / "Boss" / "Crimson_Knight_Small_Pose.png"
    k_walk = load_m13_walk_frames("crimson_knight_walk_4f_raw.png", BOSS_CELL, 174, BOSS_FOOT_X, BOSS_FOOT_Y, 0.90)
    if k_walk:
        k_idle0 = normalize_pose_frame(knight_large, BOSS_CELL, 176, BOSS_FOOT_X, BOSS_FOOT_Y)
        k_idle1 = k_walk[1].copy()
        knight_frames = [
            k_idle0,
            k_idle1,
            *k_walk,
            normalize_pose_frame(knight_guard, BOSS_CELL, 174, BOSS_FOOT_X, BOSS_FOOT_Y),
            normalize_pose_frame(knight_slash, BOSS_CELL, 186, BOSS_FOOT_X, BOSS_FOOT_Y),
            normalize_pose_frame(knight_stagger, BOSS_CELL, 166, BOSS_FOOT_X, BOSS_FOOT_Y),
        ]
    else:
        knight_frames = [
            normalize_pose_frame(p, BOSS_CELL, 176, BOSS_FOOT_X, BOSS_FOOT_Y)
            for p in (knight_large, knight_guard, knight_slash, knight_stagger)
        ]
    saved.append(save_sheet(knight_frames, "boss_knight.png"))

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
    saved.append(save_sheet(golem_frames, "boss_golem.png"))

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
        ("nature_stone_gate", "sf_stone_gate.png", 240),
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
    ]
    for aid, dst_name, max_dim in diorama_props:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim))

    # M13 9-Slice Autotiles (exact content-rect cropped to 320x320 -> crisp 2.5x supersampled curb detail!)
    saved.append(export_exact_rect_rgba(assets_by_id["autotile_path_9slice"], "sf_autotile_path.png", 320, 320))
    saved.append(export_exact_rect_rgba(assets_by_id["autotile_cliff_9slice"], "sf_autotile_cliff.png", 320, 320))

    saved.append(export_soft_training_dummy(assets_by_id))
    saved.extend(export_painted_motes_and_projectiles(assets_by_id))
    return saved


def main() -> None:
    manifest_path = KIT_ROOT / "Documentation" / "manifest.json"
    catalog_path = KIT_ROOT / "Documentation" / "sprite-catalog.json"
    for req in (manifest_path, catalog_path):
        if not req.exists():
            print(f"ERROR: Missing asset metadata: {req}", file=sys.stderr)
            sys.exit(1)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    assets_by_id = {a["id"]: a for a in catalog["assets"]}
    sheets_by_id = {s["id"]: s for s in catalog["animSheets"]}

    vfx_out = export_v017_overworld_vfx_tiles(assets_by_id)
    print(f"Upgraded {len(vfx_out)} certified v0.17.0 terrain tiles in {VFX_DIR}:")
    for p in vfx_out:
        with Image.open(p) as im:
            print(f"  {p.name:<28s} {im.size[0]:4d}x{im.size[1]:<4d} {im.mode:<4s} {p.stat().st_size/1024:6.1f} KB")

    outputs = export_hero_sheets(manifest, sheets_by_id) + export_enemy_boss_and_diorama_assets(assets_by_id, sheets_by_id)
    total = 0
    for p in outputs:
        sz = p.stat().st_size
        total += sz
        with Image.open(p) as im:
            print(f"  {p.name:<28s} {im.size[0]:4d}x{im.size[1]:<4d} {im.mode:<4s} {sz/1024:6.1f} KB")
    print(f"TOTAL exported to {OUT_DIR}: {total/1024:.1f} KB ({total/1024/1024:.2f} MB, {len(outputs)} files)")
    if total > 4.9 * 1024 * 1024:
        print(f"ERROR: anim bundle exceeds 4.9 MB budget ({total/1024/1024:.2f} MB)", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
