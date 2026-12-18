#!/usr/bin/env python3
"""Export full-color RGBA Soft-Fantasy actor animations, living water & diorama props into public/anim/.

Reads strictly read-only from the external `soft-fantasy-arpg-assets` repo
(override via PYQUEST_ASSET_ROOT env var). Never writes outside this repo.
Keeps frozen TS / NLI_REQUIRED_KEYS contracts in public/nli-preview/ untouched.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw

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


def export_catalog_prop(asset_entry: dict, dst_name: str, max_dim: int) -> Path:
    src_path = ASSET_ROOT / asset_entry["file"]
    x, y, w, h = asset_entry["rect"]
    with Image.open(src_path) as im:
        crop = im.convert("RGBA").crop((x, y, x + w, y + h))
        s = min(1.0, max_dim / max(1, w, h))
        tw = max(1, round(w * s))
        th = max(1, round(h * s))
        resized = crop.resize((tw, th), Image.Resampling.LANCZOS)
        dst = OUT_DIR / dst_name
        resized.save(dst, "PNG", optimize=True)
        return dst


def export_soft_training_dummy(assets_by_id: dict) -> Path:
    """Compose a painterly Soft-Fantasy wooden practice dummy matching NL-ARPG-SOFT-766DF2B7."""
    # Draw supersampled 2x (320x384) oak stand & crossbar, then mount native soft-painted
    # armor tunic, knight helmet, and round shield target -> downsample LANCZOS to 160x192!
    W, H = 320, 384
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    # Rounded oak base plinth with warm highlight & soft brown outline
    draw.rounded_rectangle([84, 326, 236, 362], radius=14, fill=(116, 66, 34, 255), outline=(66, 36, 18, 255), width=5)
    draw.rounded_rectangle([94, 330, 226, 344], radius=7, fill=(166, 102, 54, 255))

    # Center oak post
    draw.rounded_rectangle([140, 126, 180, 340], radius=10, fill=(138, 82, 42, 255), outline=(66, 36, 18, 255), width=5)
    draw.rounded_rectangle([147, 134, 159, 332], radius=5, fill=(182, 118, 66, 255))

    # Horizontal wooden crossbar arms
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

    # 1. 4-directional 2-frame breathing idle strip:
    #    [south_0, south_1, north_0, north_1, east_0, east_1, west_0, west_1]
    breathe_sheet = sheets_by_id["hero_idle_breathe"]
    breathe_im = load_im(ASSET_ROOT / breathe_sheet["file"])
    breathe_by_dir = {
        fr["name"].split("_")[2]: fr for fr in breathe_sheet["frames"]
    }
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

        # Calibrate breathing frame 1 to match the exact visual height of base_frame
        b_fr = breathe_by_dir[direction]
        base_bbox = base_frame.getchannel("A").getbbox()
        base_h = (base_bbox[3] - base_bbox[1]) if base_bbox else 92
        breathe_frame = place_catalog_frame(
            breathe_im, b_fr["rect"], b_fr["pivot"],
            HERO_CELL, HERO_CELL, base_h, HERO_FOOT_X, HERO_FOOT_Y,
        )
        idle_frames.append(breathe_frame)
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

    # 4. 3-frame Hero defeat collapse sequence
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

    # 5 enemy families from Soft-Fantasy pose folders (full-color RGBA)
    enemies = [
        ("enemy_mushroom.png", SF_SPRITES / "Enemies" / "Mushrooms", "Mushroom_Pose*.png", 86, False),
        ("enemy_slime.png", SF_SPRITES / "Enemies" / "Slimes", "Slime_Pose*.png", 78, False),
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

    # Cave Bat: 4-frame calibrated wing-flap from Dec 16 Prototype Kit + frame 4 hurt pose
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

    # 11-frame Animated Boss Golem sheet (0..3 idle/walk, 4..5 windup, 6..7 slam, 8..10 hurt/crumble)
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

    # Animated 3-frame Waterfall (160x224) & Rippling Shoreline (192x192)
    wf_sheet = sheets_by_id["vfx_waterfall"]
    with Image.open(ASSET_ROOT / wf_sheet["file"]) as wim:
        wf_frames = [
            place_catalog_frame(
                wim, fr["rect"], fr["pivot"],
                160, 224, 212, 80, 218, max_w_ratio=0.94,
            )
            for fr in wf_sheet["frames"]
        ]
    saved.append(save_sheet(wf_frames, "vfx_waterfall.png"))

    sh_sheet = sheets_by_id["water_shoreline"]
    with Image.open(ASSET_ROOT / sh_sheet["file"]) as sim:
        sh_frames = [
            place_catalog_frame(
                sim, fr["rect"], fr["pivot"],
                192, 192, 176, 96, 96, max_w_ratio=0.92, center_vertical=True,
            )
            for fr in sh_sheet["frames"]
        ]
    saved.append(save_sheet(sh_frames, "vfx_shoreline.png"))

    # Existing biome props & spin ring VFX (full-color RGBA)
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

    # Curated Soft-Painted Diorama Props & Village/Biome Landmarks (zero chunky pixel art!)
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
    ]
    for aid, dst_name, max_dim in diorama_props:
        saved.append(export_catalog_prop(assets_by_id[aid], dst_name, max_dim))

    saved.append(export_soft_training_dummy(assets_by_id))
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

    outputs = export_hero_sheets(manifest, sheets_by_id) + export_enemy_boss_and_diorama_assets(assets_by_id, sheets_by_id)
    total = 0
    for p in outputs:
        sz = p.stat().st_size
        total += sz
        with Image.open(p) as im:
            print(f"  {p.name:<28s} {im.size[0]:4d}x{im.size[1]:<4d} {im.mode:<4s} {sz/1024:6.1f} KB")
    print(f"TOTAL exported to {OUT_DIR}: {total/1024:.1f} KB ({total/1024/1024:.2f} MB, {len(outputs)} files)")
    if total > 3.8 * 1024 * 1024:
        print(f"ERROR: anim bundle exceeds 3.8 MB budget ({total/1024/1024:.2f} MB)", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
