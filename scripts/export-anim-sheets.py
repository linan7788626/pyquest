#!/usr/bin/env python3
"""Export calibrated multi-frame Soft-Fantasy character, enemy, boss & biome prop sheets into public/anim/.

Reads strictly read-only from the external `soft-fantasy-arpg-assets` repo
(override via PYQUEST_ASSET_ROOT env var). Never writes outside this repo.
Keeps frozen TS / NLI_REQUIRED_KEYS contracts in public/nli-preview/ untouched.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
ASSET_ROOT = Path(os.environ.get(
    "PYQUEST_ASSET_ROOT",
    str(REPO_ROOT.parent / "soft-fantasy-arpg-assets"),
))
KIT_ROOT = ASSET_ROOT / "Assets" / "NLI_Prototype_Kit"
SF_SPRITES = ASSET_ROOT / "Assets" / "NLI_SoftFantasy_ARPG" / "Sprites"
OUT_DIR = REPO_ROOT / "public" / "anim"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HERO_CELL = 192
HERO_FOOT_X = 96
HERO_FOOT_Y = 136
# Manifest pixel_scale yields ~96-102px height; multiply by 0.94 so hero matches
# existing Player.js body ~89px tall inside the 192x192 cell (SCALE=2 in Phaser).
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


def normalize_pose_frame(
    path: Path,
    cell: int,
    target_h: int,
    foot_x: int,
    foot_y: int,
    center_vertical: bool = False,
) -> Image.Image:
    with Image.open(path) as im:
        rgba = im.convert("RGBA")
        bbox = rgba.getchannel("A").getbbox()
        if bbox:
            rgba = rgba.crop(bbox)
        w, h = rgba.size
        max_w = int(cell * 0.86)
        s = min(target_h / max(1, h), max_w / max(1, w))
        tw = max(1, round(w * s))
        th = max(1, round(h * s))
        resized = rgba.resize((tw, th), Image.Resampling.LANCZOS)
        frame = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
        dx = foot_x - tw // 2
        dy = (cell - th) // 2 if center_vertical else (foot_y - th)
        frame.paste(resized, (dx, dy), resized)
        return frame


def save_sheet(frames: list[Image.Image], dst_name: str, quantize_colors: int = 256) -> Path:
    fw, fh = frames[0].size
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for idx, fr in enumerate(frames):
        strip.paste(fr, (idx * fw, 0), fr)
    dst = OUT_DIR / dst_name
    if quantize_colors:
        # Quantize RGBA smoothly with FASTOCTREE so PNG stays tiny while preserving soft alpha
        q = strip.quantize(colors=quantize_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(dst, "PNG", optimize=True)
    else:
        strip.save(dst, "PNG", optimize=True)
    return dst


def export_hero_sheets(manifest: dict) -> list[Path]:
    saved: list[Path] = []
    asset_files = {a["id"]: KIT_ROOT / a["file"] for a in manifest["assets"]}
    cache: dict[Path, Image.Image] = {}

    def load_im(p: Path) -> Image.Image:
        if p not in cache:
            cache[p] = Image.open(p).convert("RGBA")
        return cache[p]

    # 1. 4-directional idle strip: [south, north, east, west]
    idle_frames: list[Image.Image] = []
    for direction in ("south", "north", "east", "west"):
        spec = manifest["idles"][direction]
        im = load_im(KIT_ROOT / spec["file"])
        fr = spec["frames"][0]
        idle_frames.append(
            place_calibrated_frame(
                im, fr["rect"], fr["pivot"], spec["pixel_scale"] * HERO_SCALE_MULT,
                HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
            )
        )
    saved.append(save_sheet(idle_frames, "hero_idle_4dir.png"))

    # 2. 4-directional 6-frame walk strips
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

    # 3. 4-directional 5-frame combat strips (0..2 attack, 3..4 hurt)
    hero_actions = manifest["combat"]["hero_actions"]
    for direction in ("south", "north", "east", "west"):
        act = hero_actions[direction]
        entries = list(act["attack"]) + list(act["hurt"])
        frames = []
        for entry in entries:
            im = load_im(asset_files[entry["id"]])
            frames.append(
                place_calibrated_frame(
                    im, entry["rect"], entry["pivot"], entry["scale"] * HERO_SCALE_MULT,
                    HERO_CELL, HERO_FOOT_X, HERO_FOOT_Y,
                )
            )
        saved.append(save_sheet(frames, f"hero_combat_{direction}.png"))

    for im in cache.values():
        im.close()
    return saved


def export_enemy_and_boss_sheets() -> list[Path]:
    saved: list[Path] = []
    enemies = [
        ("enemy_mushroom.png", SF_SPRITES / "Enemies" / "Mushrooms", "Mushroom_Pose*.png", 86, False),
        ("enemy_slime.png", SF_SPRITES / "Enemies" / "Slimes", "Slime_Pose*.png", 78, False),
        ("enemy_bat.png", SF_SPRITES / "Enemies" / "Bats", "Bat_Pose*.png", 80, True),
        ("enemy_goblin.png", SF_SPRITES / "Enemies" / "Goblins", "Goblin_Pose*.png", 92, False),
        ("enemy_boar.png", SF_SPRITES / "Enemies" / "Boars", "Boar_Pose*.png", 84, False),
        ("enemy_skeleton.png", SF_SPRITES / "Enemies" / "Skeletons", "Skeleton_Pose*.png", 98, False),
    ]
    for dst_name, folder, pattern, target_h, center_v in enemies:
        paths = sorted(folder.glob(pattern))
        if not paths:
            raise FileNotFoundError(f"No frames matching {folder / pattern}")
        frames = [
            normalize_pose_frame(p, ENEMY_CELL, target_h, ENEMY_FOOT_X, ENEMY_FOOT_Y, center_v)
            for p in paths
        ]
        saved.append(save_sheet(frames, dst_name))

    # Crimson Knight boss 4-pose sheet (Large, Guard, Slash, Small)
    knight_poses = [
        SF_SPRITES / "Boss" / "Crimson_Knight_Large_Pose.png",
        SF_SPRITES / "Boss" / "Crimson_Knight_Guard_Pose.png",
        SF_SPRITES / "Boss" / "Crimson_Knight_Slash_Pose.png",
        SF_SPRITES / "Boss" / "Crimson_Knight_Small_Pose.png",
    ]
    knight_frames = [
        normalize_pose_frame(p, BOSS_CELL, 198, BOSS_FOOT_X, BOSS_FOOT_Y, False)
        for p in knight_poses
    ]
    saved.append(save_sheet(knight_frames, "boss_knight.png"))

    # Stone Golem boss single frame
    golem_path = KIT_ROOT / "Sprites" / "Enemy_Boss_Golem.png"
    saved.append(save_sheet(
        [normalize_pose_frame(golem_path, BOSS_CELL, 206, BOSS_FOOT_X, BOSS_FOOT_Y, False)],
        "boss_golem.png",
    ))

    # Biome props & spin ring VFX
    props = [
        (KIT_ROOT / "Sprites" / "Prop_Lantern_Pillar.png", "prop_lantern.png", 192, 164, 96, 178, False),
        (KIT_ROOT / "Sprites" / "Prop_Banner_Red.png", "prop_banner_red.png", 192, 160, 96, 176, False),
        (KIT_ROOT / "Sprites" / "Prop_Barrel.png", "prop_barrel.png", 160, 124, 80, 144, False),
        (KIT_ROOT / "Sprites" / "Pillar_Connector_v2.png", "prop_pillar.png", 192, 164, 96, 176, False),
        (KIT_ROOT / "Sprites" / "Crystal_Switch_Blue.png", "prop_crystal_switch.png", 160, 130, 80, 146, False),
        (KIT_ROOT / "Sprites" / "VFX_Spin_Ring.png", "vfx_spin_ring.png", 256, 220, 128, 128, True),
    ]
    for src, dst_name, cell, th, fx, fy, center_v in props:
        saved.append(save_sheet([normalize_pose_frame(src, cell, th, fx, fy, center_v)], dst_name))

    return saved


def main() -> None:
    manifest_path = KIT_ROOT / "Documentation" / "manifest.json"
    if not manifest_path.exists():
        print(f"ERROR: Missing asset manifest: {manifest_path}", file=sys.stderr)
        sys.exit(1)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    outputs = export_hero_sheets(manifest) + export_enemy_and_boss_sheets()
    total = 0
    for p in outputs:
        sz = p.stat().st_size
        total += sz
        with Image.open(p) as im:
            print(f"  {p.name:<26s} {im.size[0]:4d}x{im.size[1]:<4d} {im.mode:<4s} {sz/1024:6.1f} KB")
    print(f"TOTAL exported to {OUT_DIR}: {total/1024:.1f} KB ({len(outputs)} files)")
    if total > 2.2 * 1024 * 1024:
        print(f"WARNING: anim bundle exceeds 2.2 MB budget ({total/1024/1024:.2f} MB)", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
