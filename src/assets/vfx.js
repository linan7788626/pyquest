// ============================================================
// Soft-Fantasy VFX, Diorama Dungeon & Overworld Terrain Loader (Phaser 3)
// Separate from src/assets/ts.js so frozen TS/NLI key contracts stay untouched.
// All URLs route through assetUrl() for `/` and `/pyquest/` dual-mount parity.
// ============================================================
import { assetUrl } from './urls.js';

export const VFX_ASSETS = {
  // Painterly combat & magic VFX
  vfx_gold_sweep: assetUrl('vfx/gold_sweep.png'),
  vfx_blue_sweep: assetUrl('vfx/blue_sweep.png'),
  vfx_gold_ring: assetUrl('vfx/gold_ring.png'),
  vfx_dust_cloud: assetUrl('vfx/dust_cloud.png'),
  vfx_smoke_small: assetUrl('vfx/smoke_small.png'),
  vfx_star_sparks: assetUrl('vfx/star_sparks.png'),
  vfx_ice_splash: assetUrl('vfx/ice_splash.png'),
  vfx_fire_burst: assetUrl('vfx/fire_burst.png'),
  vfx_ground_impact: assetUrl('vfx/ground_impact.png'),
  vfx_portal_vortex: assetUrl('vfx/portal_vortex.png'),
  // Diorama indoor dungeon surfaces & decor
  diorama_floor: assetUrl('vfx/floor_diorama.jpg'),
  diorama_wall_face: assetUrl('vfx/wall_face.jpg'),
  diorama_wall_cap: assetUrl('vfx/wall_cap.jpg'),
  diorama_rug: assetUrl('vfx/floor_rug.png'),
  diorama_banner: assetUrl('vfx/wall_banner.png'),
  // Seamless Soft-Fantasy overworld terrain, shoreline cliff bank & decals
  sf_meadow: assetUrl('vfx/terrain_meadow.jpg'),
  sf_forest: assetUrl('vfx/terrain_forest.jpg'),
  sf_dirt: assetUrl('vfx/terrain_dirt.jpg'),
  sf_cobble: assetUrl('vfx/terrain_cobble.jpg'),
  sf_water: assetUrl('vfx/terrain_water.jpg'),
  sf_cliff_bank: assetUrl('vfx/terrain_cliff_bank.png'),
  sf_flower_yellow: assetUrl('vfx/decal_flower_yellow.png'),
  sf_flower_pink: assetUrl('vfx/decal_flower_pink.png'),
  sf_flower_white: assetUrl('vfx/decal_flower_white.png'),
  sf_rock_moss: assetUrl('vfx/decal_rock_moss.png'),
  sf_rock_small: assetUrl('vfx/decal_rock_small.png'),
};

export const VFX_KEYS = Object.keys(VFX_ASSETS);

export function loadVfxAssets(scene) {
  for (const [key, url] of Object.entries(VFX_ASSETS)) {
    scene.load.image(key, url);
  }
}
